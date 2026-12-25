"""Master headless Blender 5.3 build script for Ember Meridian."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from build_ships import build_all_ships
from build_aliens import build_giant_dreadnought
from build_creatures import build_all_creatures
from build_structures import build_all_structures
from build_planets import build_all_planets
from build_props import build_all_props
from build_vfx import build_all_vfx
from build_extras import build_all_extras
from render_icons import render_icons


def main():
    game_dir = os.path.dirname(HERE)
    models_dir = os.path.join(game_dir, "assets", "models")
    icons_dir = os.path.join(game_dir, "icons")
    thumbs_dir = os.path.join(game_dir, "assets", "thumbs")

    build_all_ships(models_dir)
    build_all_creatures()
    build_giant_dreadnought(models_dir)
    build_all_structures(models_dir)
    build_all_planets(models_dir)
    build_all_props(models_dir)
    build_all_vfx(models_dir)
    build_all_extras(models_dir)
    render_icons(icons_dir, thumbs_dir)
    print("[blender] All Ember Meridian assets & icons built successfully.")


if __name__ == "__main__":
    main()
