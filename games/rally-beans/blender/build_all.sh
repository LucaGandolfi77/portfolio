#!/usr/bin/env bash
# Rebuilds every model in ../models. Uses the Blender binary when there is one, otherwise the `bpy` Python module
# (pip install bpy). Run from anywhere.
set -euo pipefail
cd "$(dirname "$0")"
run() {
  if command -v blender >/dev/null 2>&1; then blender -b -noaudio -P "$1" -- "${@:2}"; else python3 "$1" "${@:2}"; fi
}
run make_bean.py
run make_gear.py
run make_court.py --court hard
run make_court.py --court clay
run make_court.py --court beach
run make_court.py --court neon
run make_court.py --court chalet
run make_court.py --court moon
rm -rf __pycache__
ls -la ../models
