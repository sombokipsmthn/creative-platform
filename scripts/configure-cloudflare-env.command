#!/bin/zsh
cd "$(dirname "$0")/.." || exit 1
python3 scripts/configure-cloudflare-env.py
printf '\nPress Return to close this window. '
read -r
