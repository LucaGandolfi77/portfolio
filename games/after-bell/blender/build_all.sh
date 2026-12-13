#!/usr/bin/env bash
# Regenerates every model and portrait of After Bell with headless Blender (needs Blender on PATH or BLENDER=...).
set -euo pipefail
cd "$(dirname "$0")"
B="${BLENDER:-blender}"
for s in make_chars make_echoes make_kits make_portraits; do echo "== $s"; "$B" -b -P "$s.py" >/dev/null; done
echo "done: ../models and ../art/portraits"
