#!/usr/bin/env bash
# Convert the Blender PNG renders to the WebP assets used by the app.
# Requires cwebp: brew install webp
set -euo pipefail
cd "$(dirname "$0")/.."

for f in public/art/areas/*.png; do
  cwebp -quiet -q 90 "$f" -o "${f%.png}.webp"
done
cwebp -quiet -q 90 public/art/ui/title.png -o public/art/ui/title.webp
echo "WebP art updated"
