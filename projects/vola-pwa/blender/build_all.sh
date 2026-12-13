#!/usr/bin/env bash
# Rebuilds every model headlessly with the Blender app (no add-ons, no downloads) and then checks the budgets.
#   BLENDER=/opt/homebrew/bin/blender projects/vola-pwa/blender/build_all.sh
set -euo pipefail
cd "$(dirname "$0")"
B="${BLENDER:-/opt/homebrew/bin/blender}"
for s in make_bird.py make_props.py; do "$B" -b -P "$s" 2>&1 | grep -E "EXPORTED|Error|Traceback" || true; done
rm -rf __pycache__
node ../scripts/check-models.mjs
