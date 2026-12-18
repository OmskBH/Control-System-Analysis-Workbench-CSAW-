#!/usr/bin/env python3
"""Regenerate interface/ui.png from the normal app + template.css."""

import base64
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import export_ui


def main() -> int:
    with export_ui.StaticServer() as server:
        url = f"http://127.0.0.1:{server.port}/index.html"
        with export_ui.Browser(
            export_ui.STAGE_W, export_ui.STAGE_H, 2,
            url=url, target_needle="/index.html",
        ) as browser:
            cdp = browser.cdp
            cdp.eval_js("""
                (function(){
                  var l=document.createElement('link');
                  l.rel='stylesheet';
                  l.href='interface/template.css';
                  document.head.appendChild(l);
                  document.body.classList.add('template-mode');
                  return true;
                })()
            """)
            time.sleep(0.8)
            shot = cdp.call("Page.captureScreenshot", {
                "format": "png",
                "captureBeyondViewport": False,
                "clip": {
                    "x": 0, "y": 0,
                    "width": export_ui.STAGE_W,
                    "height": export_ui.STAGE_H,
                    "scale": 1,
                },
            })
            output = export_ui.INTERFACE / "ui.png"
            output.write_bytes(base64.b64decode(shot["data"]))
            print("saved", output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
