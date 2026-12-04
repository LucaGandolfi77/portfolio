#!/usr/bin/env bash
# Rebuilds every model of the game headlessly (needs `pip install bpy`).
set -euo pipefail
cd "$(dirname "$0")"
python3 make_cat.py
