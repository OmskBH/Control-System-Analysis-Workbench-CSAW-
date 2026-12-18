"""Build a self-contained desktop HTML for the native Windows EXE.

All CSS and JavaScript is inlined so the app never has to extract files to disk.
"""
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
web = here / "native" / "web"
web.mkdir(parents=True, exist_ok=True)

html = (root / "index.html").read_text(encoding="utf-8").lstrip("\ufeff")
styles = (root / "styles.css").read_text(encoding="utf-8").lstrip("\ufeff")
core = (root / "rootlocus-core.js").read_text(encoding="utf-8").lstrip("\ufeff")
app = (root / "app.js").read_text(encoding="utf-8").lstrip("\ufeff")

html = html.replace(
    '<link rel="stylesheet" href="styles.css">',
    "<style>\n" + styles + "\n</style>",
)
html = html.replace(
    '<script src="rootlocus-core.js"></script>',
    "<script>\n" + core + "\n</script>",
)
html = html.replace(
    '<script src="app.js"></script>',
    "<script>\n" + app + "\n</script>",
)

if "<style>" not in html or "<script>" not in html:
    raise SystemExit("failed to inline assets")

(web / "inlined.html").write_text(html, encoding="utf-8")
print(f"wrote {web / 'inlined.html'} ({len(html.encode('utf-8'))} bytes)")
