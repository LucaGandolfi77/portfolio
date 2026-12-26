#!/bin/sh
# pack.sh <render dir>: atlases to WebP. Normals stay lossless, light is lossy.
set -e; cd "$(dirname "$0")"; blender -b --factory-startup -P pack.py -- "$1" | grep normal
cwebp -quiet -exact -near_lossless 40 -m 6 "$1/_maps.png" -o ../assets/maps.webp
cwebp -quiet -exact -q 86 -m 6 -sharp_yuv "$1/_light.png" -o ../assets/light.webp
