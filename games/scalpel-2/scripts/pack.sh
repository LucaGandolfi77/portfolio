#!/bin/bash
# Turns the raw renders in $S2_TMP/render into the shipped assets/.
set -e
cd "$(dirname "$0")/.."
R=${S2_TMP:-/Volumes/PortableSSD/portfolio-scalpel-2-tmp}/render
mkdir -p assets/tex assets/models assets/art
for f in "$R"/*_c.png; do n=$(basename "$f" .png); cwebp -quiet -q 80 "$f" -o "assets/tex/$n.webp"; done
for f in "$R"/*_n.png; do n=$(basename "$f" .png); cwebp -quiet -q 84 -sharp_yuv "$f" -o "assets/tex/$n.webp"; done
cp "$R"/*_h.bin assets/tex/
cp "$R"/*.glb assets/models/
for f in "$R"/art_*.png; do [ -e "$f" ] || continue; n=$(basename "$f" .png); cwebp -quiet -q 82 -alpha_q 90 "$f" -o "assets/art/${n#art_}.webp"; done
du -sh assets/*
