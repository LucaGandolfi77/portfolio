#!/usr/bin/env bash
# Export the Blender cover render to the WebP/PNG assets used by the game.
# Requires cwebp (`brew install webp`) and macOS sips.
set -euo pipefail
cd "$(dirname "$0")/.."

cwebp -quiet -q 90 blender/renders/cover-portrait.png -o art/cover-portrait.webp
cwebp -quiet -q 90 blender/renders/cover-wide.png -o art/cover-wide.webp

# 1200x630 Open Graph crop from the wide cover
sips -c 630 1200 blender/renders/cover-wide.png --out blender/renders/og.png >/dev/null
cwebp -quiet -q 90 blender/renders/og.png -o art/og.webp

# square PWA icon from the palette still life
sips -c 1200 1200 blender/renders/cover-portrait.png --out blender/renders/icon-square.png >/dev/null
for size in 72 96 128 144 152 180 192 256 384 512; do
  sips -z "$size" "$size" blender/renders/icon-square.png --out "icons/icon-$size.png" >/dev/null
done
cp icons/icon-180.png icons/apple-touch-icon-180.png
cp icons/icon-192.png icons/maskable-192.png
cp icons/icon-512.png icons/maskable-512.png

echo "art exported"
