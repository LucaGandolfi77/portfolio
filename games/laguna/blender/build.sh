#!/bin/sh
# Rebuilds every model: blender/build.sh <temp dir>. Needs Blender 5.x and gltfpack (GLTFPACK=path to its cli.js).
set -e
T="$1"; D="$(cd "$(dirname "$0")" && pwd)"
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
"$B" -b --factory-startup -P "$D/people.py" -- "$T/raw" &
for s in mondo oggetti stanza; do "$B" -b --factory-startup -P "$D/world.py" -- "$T/raw" $s & done
wait
"$B" -b --factory-startup -P "$D/fauna.py" -- "$T/raw"
node "$D/../scripts/pack.mjs" "$T/raw"
