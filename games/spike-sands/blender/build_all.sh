#!/usr/bin/env bash
# Rebuilds every model of the game headlessly (needs Blender on the PATH, or BLENDER=/path/to/blender).
set -euo pipefail
cd "$(dirname "$0")"
B="${BLENDER:-blender}"   # or: pip install bpy and run each script with python3
"$B" -b -P make_players.py
"$B" -b -P make_ball.py
for b in day sunset night; do "$B" -b -P make_court.py -- --beach "$b"; done
