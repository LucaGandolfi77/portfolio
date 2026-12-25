#!/bin/sh
# Rebuilds every model: blender/build.sh <temp dir> [creature ids...]
# Needs Blender 5.x; GLTFPACK may point at an installed gltfpack cli.js.
set -e
T="$1"; shift
B="${BLENDER:-blender}"
command -v "$B" >/dev/null 2>&1 || B=/Applications/Blender.app/Contents/MacOS/Blender
D="$(cd "$(dirname "$0")" && pwd)"
if [ $# -eq 0 ]; then
  "$B" -b --factory-startup -P "$D/props.py" -- "$T/raw" | grep -E "tris|Error|error" || true
  "$B" -b --factory-startup -P "$D/people.py" -- "$T/raw" | grep -E "tris|Error|error" || true
fi
"$B" -b --factory-startup -P "$D/creatures.py" -- "$T/raw" "$@" | grep -E "tris|Error|error" || true
node "$D/../scripts/pack.mjs" "$T/raw" "$@"
