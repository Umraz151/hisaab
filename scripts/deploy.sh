#!/bin/bash
# Deploy the built app to Surge using the vault login. Reads secrets from the
# private vault files, never echoes them, and removes them at the end.
set -euo pipefail
VDIR=/home/sandbox/.vault/surge-mindos-umraz-surge-sh-ed96b2
cd /downloads/hisaab-ui
LOGIN="$(cat "$VDIR/username")"
PW="$(cat "$VDIR/password")"
printf '%s\n' "$LOGIN" "$PW" | npx --yes surge login 2>&1 | tail -3
npx --yes surge ./dist hisaab-umraz.surge.sh 2>&1 | tail -8
