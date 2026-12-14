"""Syntax-check the inline JavaScript in the built FN Wrapped page with `node --check`.

The scripts are written to a temporary file, so nothing is left in the repository.
"""
from pathlib import Path
import re
import subprocess
import sys
import tempfile

PAGE = Path(__file__).resolve().parents[1] / "dist" / "wrapped" / "index.html"

if __name__ == "__main__":
    scripts = re.findall(r"<script>(.*?)</script>", PAGE.read_text(encoding="utf-8"), re.S)
    if not scripts:
        sys.exit(f"No inline scripts found in {PAGE}")
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / "wrapped-inline.js"
        target.write_text("\n;\n".join(scripts), encoding="utf-8")
        result = subprocess.run(["node", "--check", str(target)])
    if result.returncode:
        sys.exit(result.returncode)
    print(f"FN Wrapped: {len(scripts)} inline script(s) parse.")
