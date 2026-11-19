#!/usr/bin/env bash
# Installs Noto Sans Devanagari (SIL OFL) and copies it into the composition assets.
# Needed for Hindi captions, thumbnails and burned-in subtitles. Run on Kaggle/Linux.
set -euo pipefail
DEST="composition/ink-theater/assets/NotoSansDevanagari-Regular.ttf"
if [ -f "$DEST" ]; then echo "Font already present: $DEST"; exit 0; fi
SUDO=""; if command -v sudo >/dev/null 2>&1; then SUDO="sudo"; fi
$SUDO apt-get update -qq
$SUDO apt-get install -y -qq fonts-noto-core
SRC="$(find /usr/share/fonts -name 'NotoSansDevanagari-Regular.ttf' | head -n 1 || true)"
if [ -z "$SRC" ]; then echo "NotoSansDevanagari-Regular.ttf not found after install"; exit 1; fi
mkdir -p "$(dirname "$DEST")"
cp "$SRC" "$DEST"
fc-cache -f >/dev/null 2>&1 || true
echo "Copied $SRC -> $DEST"
