"""Build one HTML file containing the Three.js lessons and original workbook.

Usage: python tools/pack.py [--vendor FOLDER] [--output PATH]
The optional folder must contain the pinned scripts by their URL basenames,
plus three-LICENSE.txt from the same upstream revision.
"""
import argparse
import base64
import re
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
LICENSE = "https://cdn.jsdelivr.net/npm/three@0.128.0/LICENSE"


def build(vendor, target):
    def get(src):
        parsed = urlparse(src)
        if not parsed.scheme:
            return (ROOT / src).read_text(encoding="utf-8")
        if parsed.scheme != "https" or parsed.hostname != "cdn.jsdelivr.net":
            raise ValueError("Unexpected asset URL " + src)
        if vendor:
            name = "three-LICENSE.txt" if src == LICENSE else Path(parsed.path).name
            return (vendor / name).read_text(encoding="utf-8")
        with urlopen(src, timeout=45) as response:
            return response.read().decode("utf-8")

    def embed(match):
        data = get(match[1]).replace("</script>", r"<\/script>")
        if not data.strip() or data.lstrip().startswith("<"):
            raise ValueError("Expected JavaScript for " + match[1])
        return "<script>\n" + data + "\n</script>"

    html = re.sub(r'<script src="([^"]+)"></script>', embed, get("index.html"))
    html = html.replace('<link rel="stylesheet" href="harbor/style.css">',
                        "<style>\n" + get("harbor/style.css") + "\n</style>")
    html = html.replace("<head>", "<head>\n<!--\n" + get(LICENSE) + "\n-->\n")
    book = base64.b64encode((ROOT / "docs/Net-to-Harbor.html").read_bytes()).decode("ascii")
    # The workbook needs its own window context and hash routing.
    inline = """<script>
document.getElementById('book').href=URL.createObjectURL(new Blob([Uint8Array.from(atob('""" + book + """'),c=>c.charCodeAt(0))],{type:'text/html;charset=utf-8'}));
</script>
"""
    html = html.replace("<!-- Version-pinned", inline + "<!-- Version-pinned")
    if book not in html or '<script src=' in html or 'rel="stylesheet"' in html:
        raise ValueError("Expected a self-contained HTML document")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(html.encode("utf-8"))
    print(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vendor", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "dist/Harbor-3D.html")
    options = parser.parse_args()
    build(options.vendor, options.output)
