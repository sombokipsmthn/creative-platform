#!/usr/bin/env python3
"""Prompt locally for Cloudflare credentials and safely update .env.local."""

import json
import os
import re
import tempfile
from getpass import getpass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env.local"
FIELDS = [
    ("CLOUDFLARE_API_TOKEN", True),
    ("R2_ACCOUNT_ID", False),
    ("R2_BUCKET", False),
    ("R2_ENDPOINT", False),
    ("R2_ACCESS_KEY_ID", True),
    ("R2_SECRET_ACCESS_KEY", True),
]


def main():
    lines = ENV_FILE.read_text().splitlines() if ENV_FILE.exists() else []
    updates = {}

    print("Cloudflare credentials are entered locally; secret values are not echoed.")
    print("Press Enter on a blank prompt to leave that setting unchanged.\n")
    for key, secret in FIELDS:
        prompt = f"{key}: "
        value = getpass(prompt) if secret else input(prompt)
        if value:
            updates[key] = value

    if not updates:
        print("No settings changed.")
        return

    for key, value in updates.items():
        replacement = f"{key}={json.dumps(value)}"
        pattern = re.compile(rf"^\s*{re.escape(key)}\s*=")
        found = False
        new_lines = []
        for line in lines:
            if pattern.match(line):
                if not found:
                    new_lines.append(replacement)
                    found = True
            else:
                new_lines.append(line)
        if not found:
            new_lines.append(replacement)
        lines = new_lines

    content = "\n".join(lines).rstrip("\n") + "\n"
    fd, temporary_name = tempfile.mkstemp(prefix=".env.local.", dir=ROOT, text=True)
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "w") as output:
            output.write(content)
        os.replace(temporary_name, ENV_FILE)
        os.chmod(ENV_FILE, 0o600)
    except Exception:
        try:
            os.unlink(temporary_name)
        except FileNotFoundError:
            pass
        raise

    print(f"Updated {ENV_FILE.name} with {len(updates)} setting(s); file permissions set to 600.")


if __name__ == "__main__":
    main()
