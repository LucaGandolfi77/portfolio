#!/bin/sh
# Rebuilds every model and picture. BUILD_TMP receives the heavy intermediate files.
set -e
cd "$(dirname "$0")/.."
export BUILD_TMP="${BUILD_TMP:-/tmp/quota-quattro}"; mkdir -p "$BUILD_TMP"
for s in board figures room icons; do blender -b --factory-startup -P "blender/$s.py"; done
node tools/pack-glb.mjs assets/board.glb assets/pieces.glb assets/table.glb assets/figures.glb
