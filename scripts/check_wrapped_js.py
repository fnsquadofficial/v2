"""Syntax-check the inline JavaScript in every built FN Wrapped page with `node --check`.

The scripts are written to a temporary file, so nothing is left in the repository.
"""
from pathlib import Path
import re
import subprocess
import sys
import tempfile

WRAPPED = Path(__file__).resolve().parents[1] / "dist" / "wrapped"


def check(page):
    name = page.relative_to(WRAPPED.parent)
    scripts = re.findall(r"<script>(.*?)</script>", page.read_text(encoding="utf-8"), re.S)
    if not scripts:
        sys.exit(f"No inline scripts found in {name}")
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / "wrapped-inline.js"
        target.write_text("\n;\n".join(scripts), encoding="utf-8")
        result = subprocess.run(["node", "--check", str(target)])
    if result.returncode:
        sys.exit(f"{name}: inline JavaScript does not parse")
    print(f"{name}: {len(scripts)} inline script(s) parse.")


if __name__ == "__main__":
    pages = sorted(WRAPPED.rglob("index.html"))
    if not pages:
        sys.exit(f"No FN Wrapped pages found in {WRAPPED}")
    for page in pages:
        check(page)
