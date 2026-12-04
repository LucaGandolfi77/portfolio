#!/usr/bin/env bash
# Peso Massimo — esporta i render Blender negli asset WebP/PNG pubblicati.
# Richiede cwebp, sips e ffmpeg (brew install webp ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."

mkdir -p art/sprites icons

cwebp -quiet -q 90 blender/renders/booth-portrait.png -o art/booth-portrait.webp
cwebp -quiet -q 90 blender/renders/booth-wide.png -o art/booth-wide.webp

# OG 1200×630: la fascia alta del fondale con insegna e bilancia
ffmpeg -hide_banner -loglevel error -y -i blender/renders/booth-wide.png \
  -vf "crop=1200:630:360:90" blender/renders/og.png
cwebp -quiet -q 90 blender/renders/og.png -o art/og.webp

# sprite trasparenti
for file in blender/renders/sprites/*.png; do
  name="$(basename "$file" .png)"
  cwebp -quiet -q 92 -alpha_q 100 "$file" -o "art/sprites/$name.webp"
done

# icone PWA dal render quadrato
for size in 72 96 128 144 152 180 192 256 384 512; do
  sips -z "$size" "$size" blender/renders/icon.png --out "icons/icon-$size.png" >/dev/null
done
cp icons/icon-180.png icons/apple-touch-icon-180.png

# maskable: icona all'80% su fondo scuro, così il sistema può ritagliarla
ffmpeg -hide_banner -loglevel error -y -i blender/renders/icon.png \
  -vf "scale=410:410,pad=512:512:51:51:color=0x21100f" icons/maskable-512.png
ffmpeg -hide_banner -loglevel error -y -i blender/renders/icon.png \
  -vf "scale=154:154,pad=192:192:19:19:color=0x21100f" icons/maskable-192.png

# screenshot manifest
sips -z 960 540 blender/renders/booth-portrait.png --out icons/screenshot-narrow.png >/dev/null
sips -z 720 1280 blender/renders/booth-wide.png --out icons/screenshot-wide.png >/dev/null

cp icons/icon-512.png art/icon.png
echo "Peso Massimo: art exported"
ls -lh art/booth-portrait.webp art/booth-wide.webp art/og.webp | sed 's/^/  /'
