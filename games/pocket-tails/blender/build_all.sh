#!/bin/sh
# Rebuilds every model.  Needs Blender 4.2+ (tested with 5.3) on PATH as `blender`, or set BLENDER=/path/to/blender.
set -e
cd "$(dirname "$0")/.."
B="${BLENDER:-blender}"
node scripts/bake-clips.mjs
for s in dog cat; do "$B" -b -P blender/pets.py -- --species $s | grep EXPORTED; done
"$B" -b -P blender/items.py | grep EXPORTED
node scripts/check-models.mjs
