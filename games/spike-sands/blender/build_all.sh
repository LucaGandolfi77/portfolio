#!/usr/bin/env bash
# Rebuilds every model of the game headlessly (needs `pip install bpy`).
set -euo pipefail
cd "$(dirname "$0")"
python3 make_players.py
python3 make_ball.py
for b in day sunset night; do python3 make_court.py --beach "$b"; done
