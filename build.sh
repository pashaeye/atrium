#!/bin/sh
# Makes dist/atrium-<version>.zip for the Chrome Web Store: only what the extension needs at run time.
set -e
cd "$(dirname "$0")"
VERSION=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json)
OUT="dist/atrium-$VERSION.zip"
mkdir -p dist
# Feedback goes nowhere without the relay URL (see store/feedback-relay.gs): say so, but still build.
grep -q "^const FEEDBACK_URL = '';" feedback.js && echo "⚠️  FEEDBACK_URL in feedback.js is empty: Send feedback will say it isn't set up."
rm -f "$OUT"
zip -qr "$OUT" . \
  -x 'dist/*' 'docs/*' 'store/*' '.*' '*/.*' \
     'README.md' 'CHANGELOG.md' 'RELEASE_CHECKLIST.md' 'build.sh' 'build-demo.sh' 'demo-setup.js' 'LICENSE' '.gitignore' \
     'icons/icon.svg' 'icons/icon-twin.svg' 'icons/render-icons.swift' 'icons/ph/*.svg' \
     'proxy.html' 'proxy.js' 'proxy-popup.html' 'proxy-popup.js' 'serp.js'
echo "$OUT"
unzip -l "$OUT" | tail -1
