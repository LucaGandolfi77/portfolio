"""Builds the other seventeen cats, each with its own palette and signature prop.

Exports one GLB per flower id (models/cats/<id>.glb), all sharing the same rig
and the core clips: idle, purr, blink, happy, curious, sleep, sit.
La Gatta Filosofa is built separately by build_gatta.py because she also has
stretch, walk, wave and reading.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from cat_common import CATS, build_cat  # noqa: E402


if __name__ == "__main__":
    for cat in CATS:
        build_cat(cat, cat["id"] + ".glb", full=False)
