#!/bin/bash
# planche d'images fixes : sheet.sh "t,t,t" [échelle] [colonnes]
cd "$(dirname "$0")/.." && rm -f stills/still_*.png
CHROME_PATH=$PWD/tools/chrome-gpu.sh node ~/.claude/skills/motionmaxxing/scripts/render.mjs index.html --scale ${2:-0.5} --still "$1" stills 2>&1 | grep -vE "^/|events:"
magick montage $(command ls -v stills/still_*.png) -tile ${3:-3}x -geometry +8+8 -quality 88 stills/sheet.jpg
