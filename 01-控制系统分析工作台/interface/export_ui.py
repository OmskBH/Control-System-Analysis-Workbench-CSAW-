#!/usr/bin/env python3
"""
External interface for the image-skinned root-locus UI.

It renders interface/index.html in a local headless Edge/Chrome window and
writes a PNG into interface/exports/.  The UI image lives at interface/ui.png;
replace that file to change the static UI shell.

Usage
-----
One-shot:
    python export_ui.py --expression "1/(s*(s+1))" --K 1 --filename demo.png

Local HTTP API:
    python export_ui.py --serve --port 8788

    POST http://127.0.0.1:8788/export
    {"expression":"1/(s*(s+1)*(s+2))","K":6.2,"scale":2}

Only the Python standard library is required.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INTERFACE = ROOT / "interface"
EXPORTS = INTERFACE / "exports"
STAGE_W = 1660
STAGE_H = 1220
DEFAULT_SCALE = 2
EXPORT_LOCK = threading.Lock()


# ---------------------------------------------------------------------------
# Tiny CDP client (stdlib WebSocket)
# ---------------------------------------------------------------------------

def _recv_exact(sock: socket.socket, n: int) -> bytes:
    data = b""
    while len(data) < n:
        chunk = sock.recv(n - len(data))
        if not chunk:
            raise ConnectionError("socket closed")
        data += chunk
    return data


class WS:
    def __init__(self, url: str, timeout: float = 30):
        rest = url.split("://", 1)[1]
        hostport, _, path = rest.partition("/")
        path = "/" + path
        host, _, port = hostport.partition(":")
        self.sock = socket.create_connection((host, int(port or 80)), timeout=timeout)
        self.sock.settimeout(timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        request = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {hostport}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n"
            "\r\n"
        )
        self.sock.sendall(request.encode())
        response = b""
        while b"\r\n\r\n" not in response:
            response += self.sock.recv(4096)
        if b"101" not in response.split(b"\r\n")[0]:
            raise ConnectionError("websocket handshake failed")

    def send(self, text: str) -> None:
        payload = text.encode()
        header = bytearray([0x81])
        n = len(payload)
        if n < 126:
            header.append(0x80 | n)
        elif n < 65536:
            header.append(0x80 | 126)
            header += struct.pack(">H", n)
        else:
            header.append(0x80 | 127)
            header += struct.pack(">Q", n)
        mask = os.urandom(4)
        header += mask
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(bytes(header) + masked)

    def recv(self) -> str:
        while True:
            b1, b2 = _recv_exact(self.sock, 2)
            opcode = b1 & 0x0F
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", _recv_exact(self.sock, 2))[0]
            elif n == 127:
                n = struct.unpack(">Q", _recv_exact(self.sock, 8))[0]
            payload = _recv_exact(self.sock, n) if n else b""
            if opcode == 0x9:
                continue
            if opcode == 0x8:
                raise ConnectionError("websocket closed")
            if opcode in (0x1, 0x2):
                return payload.decode("utf-8", "replace")

    def close(self) -> None:
        try:
            self.sock.close()
        except OSError:
            pass


class CDP:
    def __init__(self, port: int):
        self.port = port
        self._id = 0
        self.ws: WS | None = None

    def _json(self, path: str):
        with urllib.request.urlopen(f"http://127.0.0.1:{self.port}{path}", timeout=5) as r:
            return json.loads(r.read().decode("utf-8"))

    def targets(self):
        return self._json("/json/list")

    def pick_target(self, needle: str | None = None):
        for target in self.targets():
            if target.get("type") != "page":
                continue
            if needle is None or needle in (target.get("url") or "") + (target.get("title") or ""):
                self.ws = WS(target["webSocketDebuggerUrl"])
                return target
        raise RuntimeError("no matching browser page target")

    def call(self, method: str, params: dict | None = None, timeout: float = 60):
        if not self.ws:
            raise RuntimeError("no websocket target")
        self._id += 1
        mid = self._id
        self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == mid:
                if "error" in msg:
                    raise RuntimeError(f"{method}: {msg['error']}")
                return msg.get("result", {})

    def eval_js(self, expression: str):
        result = self.call("Runtime.evaluate", {
            "expression": expression,
            "awaitPromise": True,
            "returnByValue": True,
            "userGesture": True,
        })
        if result.get("exceptionDetails"):
            raise RuntimeError(json.dumps(result["exceptionDetails"], ensure_ascii=False)[:1000])
        return result.get("result", {}).get("value")

    def close(self):
        if self.ws:
            self.ws.close()
            self.ws = None


# ---------------------------------------------------------------------------
# Static server + browser lifecycle
# ---------------------------------------------------------------------------

class QuietStaticHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, directory=None, **kwargs):
        super().__init__(*args, directory=str(directory or ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass


class QuietThreadingHTTPServer(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # Browser shutdown often closes a keep-alive socket; do not dump a
        # traceback for that harmless condition.
        pass


class StaticServer:
    def __init__(self):
        self.httpd = QuietThreadingHTTPServer(("127.0.0.1", 0), self._handler())
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def _handler(self):
        root = ROOT

        class Handler(QuietStaticHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=root, **kwargs)

        return Handler

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, exc_type, exc, tb):
        self.httpd.shutdown()
        self.httpd.server_close()


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def find_browser() -> str:
    candidates = [
        os.environ.get("EDGE_PATH"),
        os.environ.get("CHROME_PATH"),
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        shutil.which("msedge"),
        shutil.which("chrome"),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return candidate
    raise RuntimeError("未找到 Edge/Chrome，请设置 EDGE_PATH 环境变量")


def _wait_http(url: str, timeout: float = 15) -> None:
    end = time.time() + timeout
    last = None
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status < 500:
                    return
        except Exception as exc:  # noqa: BLE001
            last = exc
        time.sleep(0.2)
    raise RuntimeError(f"浏览器调试端口未就绪：{last}")


class Browser:
    def __init__(self, width: int, height: int, scale: int, url: str | None = None,
                 target_needle: str = "interface/index.html"):
        self.width = width
        self.height = height
        self.scale = scale
        self.url = url or "about:blank"
        self.target_needle = target_needle
        self.port = _free_port()
        self.profile = Path(tempfile.mkdtemp(prefix="rls-ui-"))
        self.proc: subprocess.Popen | None = None
        self.cdp: CDP | None = None

    def __enter__(self):
        executable = find_browser()
        flags = {
            "creationflags": subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
        }
        self.proc = subprocess.Popen([
            executable,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--disable-crash-reporter",
            "--hide-scrollbars",
            "--no-first-run",
            "--no-default-browser-check",
            "--remote-allow-origins=*",
            f"--remote-debugging-port={self.port}",
            f"--user-data-dir={self.profile}",
            f"--window-size={self.width},{self.height}",
            self.url,
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **flags)
        _wait_http(f"http://127.0.0.1:{self.port}/json/version")
        self.cdp = CDP(self.port)

        # Edge may open a first-run sync page in the initial tab.  Create a
        # dedicated target for our URL instead of stealing whatever page the
        # browser happened to open first.
        try:
            request = urllib.request.Request(
                f"http://127.0.0.1:{self.port}/json/new?{urllib.parse.quote(self.url, safe='')}",
                method="PUT",
            )
            with urllib.request.urlopen(request, timeout=5) as response:
                response.read()
        except Exception:  # noqa: BLE001
            pass

        deadline = time.time() + 12
        while time.time() < deadline:
            try:
                self.cdp.pick_target(self.target_needle)
                break
            except RuntimeError:
                time.sleep(0.15)
        else:
            self.cdp.pick_target()
        self.cdp.call("Page.enable")
        self.cdp.call("Runtime.enable")
        self.cdp.call("Page.bringToFront")
        self.cdp.call("Emulation.setDeviceMetricsOverride", {
            "width": self.width,
            "height": self.height,
            "deviceScaleFactor": self.scale,
            "mobile": False,
        })
        self.cdp.call("Page.navigate", {"url": self.url})
        deadline = time.time() + 12
        while time.time() < deadline:
            try:
                href = self.cdp.eval_js("location.href")
                state = self.cdp.eval_js("document.readyState")
            except Exception:  # noqa: BLE001
                href, state = "", ""
            if href.startswith("http") and state in ("interactive", "complete"):
                break
            time.sleep(0.1)
        return self

    def __exit__(self, exc_type, exc, tb):
        if self.cdp:
            self.cdp.close()
        if self.proc:
            try:
                self.proc.terminate()
                self.proc.wait(timeout=5)
            except Exception:  # noqa: BLE001
                try:
                    subprocess.run(
                        ["taskkill", "/PID", str(self.proc.pid), "/T", "/F"],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        check=False,
                    )
                except Exception:  # noqa: BLE001
                    pass
        shutil.rmtree(self.profile, ignore_errors=True)


# ---------------------------------------------------------------------------
# Screenshot
# ---------------------------------------------------------------------------

def _safe_name(name: str | None, expression: str | None) -> str:
    if not name:
        stamp = time.strftime("%Y%m%d-%H%M%S")
        return f"root-locus-ui-{stamp}.png"
    base = Path(name).name
    base = re.sub(r"[^\w.\-]+", "_", base, flags=re.UNICODE)
    if not base.lower().endswith(".png"):
        base += ".png"
    return base or "root-locus-ui.png"


def screenshot(
    expression: str | None = None,
    K: float | None = None,
    kMax: float | None = None,
    scale: int = DEFAULT_SCALE,
    filename: str | None = None,
) -> dict:
    EXPORTS.mkdir(parents=True, exist_ok=True)
    scale = max(1, min(int(scale or DEFAULT_SCALE), 3))

    with EXPORT_LOCK, StaticServer() as server:
        params = {"export": "1"}
        if expression:
            params["expression"] = expression
        if K is not None:
            params["K"] = str(K)
        if kMax is not None:
            params["kMax"] = str(kMax)
        url = f"http://127.0.0.1:{server.port}/interface/index.html?{urllib.parse.urlencode(params)}"

        with Browser(STAGE_W, STAGE_H, scale, url=url) as browser:
            cdp = browser.cdp
            deadline = time.time() + 15
            ready = False
            while time.time() < deadline:
                try:
                    ready = bool(cdp.eval_js(
                        "(function(){try{"
                        "var f=document.getElementById('appFrame');"
                        "var w=f&&f.contentWindow;"
                        "var s=w&&w.__RLS__&&w.__RLS__.snapshot;"
                        "return !!(window.__SKIN__&&window.__SKIN__.ready&&s&&s.system);"
                        "}catch(e){return false}})()"
                    ))
                except Exception:  # noqa: BLE001
                    ready = False
                if ready:
                    break
                time.sleep(0.15)
            if not ready:
                try:
                    debug = {
                        "url": cdp.eval_js("location.href"),
                        "title": cdp.eval_js("document.title"),
                        "skin": cdp.eval_js("!!window.__SKIN__"),
                        "frame": cdp.eval_js("document.getElementById('appFrame') && document.getElementById('appFrame').src"),
                    }
                except Exception as debug_exc:  # noqa: BLE001
                    debug = {"debug_error": str(debug_exc)}
                raise RuntimeError("UI 渲染超时：" + json.dumps(debug, ensure_ascii=False))

            try:
                app_error = cdp.eval_js(
                    "(function(){try{var d=document.getElementById('appFrame').contentDocument;"
                    "var e=d.getElementById('errorBox');return e&&!e.hidden?e.textContent:'';}catch(x){return '';}})()"
                )
            except Exception:  # noqa: BLE001
                app_error = ""
            if app_error:
                raise RuntimeError("根轨迹输入错误：" + str(app_error))

            time.sleep(0.45)

            shot = cdp.call("Page.captureScreenshot", {
                "format": "png",
                "captureBeyondViewport": False,
                "clip": {
                    "x": 0,
                    "y": 0,
                    "width": STAGE_W,
                    "height": STAGE_H,
                    "scale": 1,
                },
            })
            data = base64.b64decode(shot["data"])

    name = _safe_name(filename, expression)
    output = EXPORTS / name
    if output.exists():
        stem, suffix = output.stem, output.suffix
        output = EXPORTS / f"{stem}-{int(time.time())}{suffix}"
    output.write_bytes(data)
    return {
        "ok": True,
        "file": str(output),
        "relative": str(output.relative_to(INTERFACE)),
        "bytes": len(data),
        "width": STAGE_W * scale,
        "height": STAGE_H * scale,
    }


# ---------------------------------------------------------------------------
# HTTP API
# ---------------------------------------------------------------------------

class ApiHandler(BaseHTTPRequestHandler):
    server_version = "RootLocusUISkin/1.0"

    def log_message(self, fmt, *args):
        pass

    def _send_json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/health":
            self._send_json(200, {
                "ok": True,
                "service": "root-locus-image-ui",
                "stage": {"width": STAGE_W, "height": STAGE_H},
                "skin": str(INTERFACE / "ui.png"),
                "exports": str(EXPORTS),
            })
            return
        if parsed.path.startswith("/files/"):
            name = Path(urllib.parse.unquote(parsed.path[len("/files/"):])).name
            file = EXPORTS / name
            if not file.is_file():
                self._send_json(404, {"ok": False, "error": "not found"})
                return
            data = file.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(data)
            return
        self._send_json(200, {
            "ok": True,
            "usage": "POST /export with JSON {expression, K, kMax, scale, filename}",
            "health": "/health",
            "files": "/files/<name>.png",
        })

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/export":
            self._send_json(404, {"ok": False, "error": "use POST /export"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length else b"{}"
            payload = json.loads(raw.decode("utf-8") or "{}")
            expression = payload.get("expression")
            K = payload.get("K")
            kMax = payload.get("kMax")
            scale = payload.get("scale", DEFAULT_SCALE)
            filename = payload.get("filename")
            if K is not None:
                K = float(K)
            if kMax is not None:
                kMax = float(kMax)
            result = screenshot(
                expression=str(expression) if expression else None,
                K=K,
                kMax=kMax,
                scale=int(scale),
                filename=filename,
            )
            result["url"] = f"http://127.0.0.1:{self.server.server_address[1]}/files/{Path(result['file']).name}"
            self._send_json(200, result)
        except Exception as exc:  # noqa: BLE001
            self._send_json(500, {"ok": False, "error": str(exc)})


def serve(port: int):
    EXPORTS.mkdir(parents=True, exist_ok=True)
    httpd = QuietThreadingHTTPServer(("127.0.0.1", port), ApiHandler)
    print(f"Root Locus image UI API: http://127.0.0.1:{port}")
    print(f"Skin image: {INTERFACE / 'ui.png'}")
    print(f"Exports:    {EXPORTS}")
    print("POST /export  {expression, K, kMax, scale, filename}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Export the image-skinned root-locus UI to PNG")
    parser.add_argument("--serve", action="store_true", help="run the local HTTP API")
    parser.add_argument("--port", type=int, default=8788, help="API port (default 8788)")
    parser.add_argument("--expression", default=None, help="G(s) expression")
    parser.add_argument("--K", type=float, default=None, help="gain K")
    parser.add_argument("--kMax", type=float, default=None, help="manual K upper limit")
    parser.add_argument("--scale", type=int, default=DEFAULT_SCALE, help="pixel scale 1-3 (default 2)")
    parser.add_argument("--filename", default=None, help="output PNG filename")
    args = parser.parse_args()

    if args.serve:
        serve(args.port)
        return 0

    result = screenshot(
        expression=args.expression,
        K=args.K,
        kMax=args.kMax,
        scale=args.scale,
        filename=args.filename,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
