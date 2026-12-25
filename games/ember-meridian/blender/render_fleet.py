"""Refresh UI portraits and 2D sprites for ships only.

Run:  blender -b --python blender/render_fleet.py -- phoenix liberator ...
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_ships_expansion import render_portrait  # noqa: E402
from build_sprites_2d import render_sprite  # noqa: E402

for ship in sys.argv[sys.argv.index("--") + 1:]:
    render_portrait(ship)
    render_sprite(ship, f"ships/{ship}.glb", 192 if ship in ("goliath", "aegis", "citadel") else 160)
