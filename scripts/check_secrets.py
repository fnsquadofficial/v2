"""Fail if a webhook, token or private key appears in the repository's files.

Everything in this repository is public, and much of it is published on the website,
so a secret committed here is a leaked secret. Revoke any secret this finds with the
service that issued it; deleting it from the file is not enough.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SKIP = {".git", "dist", "__pycache__", ".preview"}
PATTERNS = {
    "Discord webhook": r"discord(?:app)?\.com/api/webhooks/\d+/[\w-]+",
    "GitHub token": r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,})",
    "AWS access key": r"\bAKIA[0-9A-Z]{16}\b",
    "Google API key": r"\bAIza[0-9A-Za-z_-]{35}\b",
    "Slack token": r"\bxox[abprs]-[A-Za-z0-9-]{10,}",
    "Private key": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
}
# The leaderboard's Firebase web key is public by design: docs/fngp-leaderboard.rules decides who can write what.
PUBLIC = ("static/fngp/board.js", "Google API key", "const BOARD_CONFIG=")
FOUND = re.compile("|".join(f"(?P<g{i}>{p})" for i, p in enumerate(PATTERNS.values())))


def scan():
    hits = []
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file() or SKIP & set(path.relative_to(ROOT).parts):
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue  # images, fonts and other binary files
        for number, line in enumerate(text.splitlines(), 1):
            match = FOUND.search(line)
            if match:
                kind = list(PATTERNS)[int(match.lastgroup[1:])]
                if (path.relative_to(ROOT).as_posix(), kind) == PUBLIC[:2] and line.startswith(PUBLIC[2]):
                    continue
                hits.append(f"{path.relative_to(ROOT)}:{number}: {kind}")
    return hits


if __name__ == "__main__":
    hits = scan()
    if hits:
        print("Possible secrets found. Remove them and revoke them with the service that issued them:", *hits, sep="\n  ", file=sys.stderr)
        sys.exit(1)
    print("No secrets found.")
