#!/usr/bin/env bash
# Regenerates every model and image of Nebbia e Reperti with headless Blender (BLENDER=... to pick a binary).
# Starts from factory settings each time: it never opens or changes a .blend you have open.
set -euo pipefail
cd "$(dirname "$0")"
B="${BLENDER:-blender}"
for s in make_chars make_scenes make_art; do echo "== $s"; "$B" -b --factory-startup -P "$s.py" 2>&1 | grep -E "exported|portrait|art |Error|Traceback" || true; done
echo "done: ../models ../art ../icons"
