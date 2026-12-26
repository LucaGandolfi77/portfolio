#!/usr/bin/env bash
# Rebuilds every model, light map and shared texture of the game (needs Blender 4.2+ on the PATH, numpy, cwebp and, for the sign atlas, Playwright).
#   ./build_all.sh            everything        ./build_all.sh alley market     only these chapters
set -euo pipefail
cd "$(dirname "$0")"
B="blender -b --factory-startup -P"
if [ $# -eq 0 ]; then
  python3 make_textures.py "${NP_TMP:-/tmp}"
  node make_signs.mjs "${NP_QA:-../../../tools/quality}" "${NP_TMP:-/tmp}"
  for s in make_cat make_dot make_robots make_mites; do $B $s.py; done
  set -- rooftop alley market undercroft tower garden cafe bakery library canal
fi
for c in "$@"; do $B make_level.py -- --chapter "$c"; done
