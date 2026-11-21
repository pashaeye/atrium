#!/bin/sh
# Screenshot build: dist/atrium-demo/, a copy of the extension that lays out a demo sidebar on install.
# Load it unpacked in a NEW, empty Chrome profile (it does nothing in a profile that already has tabs).
set -e
cd "$(dirname "$0")"
OUT=dist/atrium-demo
rm -rf "$OUT"
mkdir -p "$OUT"
rsync -a ./ "$OUT"/ \
  --exclude dist --exclude docs --exclude store --exclude '.*' \
  --exclude README.md --exclude CHANGELOG.md --exclude RELEASE_CHECKLIST.md --exclude LICENSE \
  --exclude 'build*.sh' --exclude demo-setup.js \
  --exclude icons/icon.svg --exclude icons/icon-twin.svg --exclude icons/render-icons.swift --exclude 'icons/ph/*.svg' \
  --exclude 'proxy*.html' --exclude 'proxy*.js' --exclude serp.js
cat demo-setup.js >> "$OUT/background.js"
python3 - "$OUT/manifest.json" <<'PY'
import json, sys
p = sys.argv[1]
m = json.load(open(p))  # same name as the store build, so screenshots show “Atrium”
json.dump(m, open(p, 'w'), indent=2, ensure_ascii=False)
PY
echo "$OUT"
