#!/bin/sh
# Rebuilds every model. LM (light picture size) and SAMPLES can be lowered for a quick look.
set -e; cd "$(dirname "$0")/.."
export BUILD_TMP="${BUILD_TMP:-/tmp/wait-for-rider}"; mkdir -p "$BUILD_TMP"
for s in ${*:-home stairs street people}; do blender -b --factory-startup --python-exit-code 1 -P "blender/$s.py" | grep -E "BAKE|LM |WROTE|Error|line " ; done
