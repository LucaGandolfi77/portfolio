#!/usr/bin/env bash
# Rebuilds every model of the game headlessly (needs `pip install bpy`).
set -euo pipefail
cd "$(dirname "$0")"
python3 make_cat.py
python3 make_dot.py
for c in rooftop alley market undercroft tower garden cafe bakery library canal; do python3 make_level.py --chapter "$c"; done
python3 make_robots.py
python3 make_mites.py
