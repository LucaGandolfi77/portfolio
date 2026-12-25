"""Refresh the 2D sprites of aliens.  Run:  blender -b --python blender/render_creatures.py -- streuner ..."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_sprites_2d import render_sprite  # noqa: E402

BIG = ("cubikon", "singularitas", "emperor_kristallon", "umbral_colossus", "ice_meteoroid", "annihilator", "battleray", "sibelon")
for key in sys.argv[sys.argv.index("--") + 1:]:
    render_sprite(key, f"aliens/{key}.glb", 192 if key in BIG else 160)
