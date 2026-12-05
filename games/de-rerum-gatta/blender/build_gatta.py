"""Builds La Gatta Filosofa: the narrator, host and emotional anchor of the garden.

Exports models/gatta.glb with the full acting set:
idle, purr, blink, happy, curious, sleep, sit, stretch, walk, wave, reading.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from cat_common import GATTA, build_cat  # noqa: E402


if __name__ == "__main__":
    build_cat(GATTA, "gatta.glb", full=True)
