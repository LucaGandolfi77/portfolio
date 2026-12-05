"""Four pantheon shrine interiors for the mythic card portal."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, reset, rot  # noqa: E402

MARBLE = "#e6ddc8"
MARBLE_DARK = "#b9ab90"
GOLD = "#e0b35a"
BRASS = "#c9974a"
CYAN = "#a8d8e8"
NIGHT = "#1e3446"
SAND = "#c9975a"
SAND_DARK = "#8a5a36"
AMBER = "#e0a24a"
OBSIDIAN = "#2a1e1a"
JADE = "#4f8a72"
JADE_LIGHT = "#8fd0b0"
ROSE = "#c97a86"
RED = "#8a3a32"
GREEN = "#3e6a4c"
CREAM = "#f1e0bb"


def shrine(name, accent, wall, floor, detail):
    root = empty(name)
    p = Piece(name + "_mesh", "stone")
    # Floor and back wall
    p.box((0, 0.1, -0.48), (1.3, 1.25, 0.1), floor, bevel=0.01)
    p.box((0, 0.62, 0.02), (1.3, 0.1, 1.15), wall, bevel=0.01)
    p.box((-0.62, 0.1, 0.02), (0.1, 1.1, 1.15), wall, bevel=0.01)
    p.box((0.62, 0.1, 0.02), (0.1, 1.1, 1.15), wall, bevel=0.01)
    # Ceiling and arch
    p.box((0, 0.52, 0.56), (1.3, 0.3, 0.1), floor, bevel=0.008)
    p.torus((0, 0.56, 0.28), 0.4, 0.05, accent, seg=18, sides=6,
            r=rot(0, math.pi / 2, 0), mat="stone")
    # Columns
    for sx in (-1, 1):
        p.tube((sx * 0.48, 0.42, -0.43), (sx * 0.48, 0.42, 0.48), 0.08, wall, sides=10)
        p.box((sx * 0.48, 0.42, -0.44), (0.22, 0.22, 0.08), accent, bevel=0.01)
        p.box((sx * 0.48, 0.42, 0.48), (0.22, 0.22, 0.08), accent, bevel=0.01)
    # Steps
    p.box((0, 0.1, -0.42), (1.0, 0.7, 0.05), accent, bevel=0.008)
    p.box((0, 0.1, -0.38), (0.82, 0.6, 0.05), floor, bevel=0.008)

    if name == "shrine_olympus":
        # Marble columns, laurel wreath, tiny clouds
        for i in range(5):
            a = i * math.tau / 5
            p.petal((math.cos(a) * 0.16, 0.58, 0.18 + math.sin(a) * 0.13), (0.07, 0.02, 0.14),
                    GREEN, r=rot(0.4, 0, a), mat="plant")
        p.torus((0, 0.52, 0.2), 0.2, 0.025, GOLD, seg=18, sides=5,
                r=rot(math.pi / 2, 0, 0), mat="metal")
        p.tube((0, 0.35, 0.12), (0, 0.35, 0.45), 0.03, GOLD, sides=6, mat="metal")
        p.tube((-0.12, 0.35, 0.26), (0.12, 0.35, 0.26), 0.025, GOLD, sides=6, mat="metal")
        for sx in (-1, 1):
            p.ball((sx * 0.24, 0.3, 0.38), (0.12, 0.06, 0.08), "#e8f4ff", seg=12, rings=7)
        p.ball((0, 0.28, 0.52), (0.1, 0.08, 0.1), CYAN, seg=12, rings=7, mat="glow")
    elif name == "shrine_asgard":
        # Rune stones, shields, evergreen boughs
        for i in range(4):
            p.box((-0.36 + i * 0.24, 0.5, 0.12), (0.1, 0.05, 0.5), NIGHT, bevel=0.006)
            p.star((-0.36 + i * 0.24, 0.46, 0.2), 0.04, 0.012, CYAN, points=4, mat="glow")
        for sx in (-1, 1):
            p.ball((sx * 0.42, 0.35, 0.18), (0.15, 0.05, 0.15), BRASS, seg=16, rings=8, mat="metal")
            p.ball((sx * 0.42, 0.32, 0.18), (0.07, 0.03, 0.07), CYAN, seg=10, rings=5, mat="glow")
        for i in range(5):
            a = -0.8 + i * 0.4
            p.blade((0.0, 0.5, -0.3), (math.sin(a) * 0.32, 0.45, 0.25), 0.06, GREEN, thick=0.015, mat="plant")
        p.tube((0, 0.3, -0.3), (0, 0.3, 0.3), 0.04, "#3a2a1c", sides=6)
        p.torus((0, 0.3, 0.3), 0.14, 0.02, CYAN, seg=18, sides=5,
                r=rot(math.pi / 2, 0, 0), mat="glow")
    elif name == "shrine_duat":
        # Obelisk, sun disc, ankh
        p.box((0, 0.45, 0.1), (0.18, 0.18, 0.75), SAND, bevel=0.01)
        p.tube((0, 0.45, 0.48), (0, 0.45, 0.62), 0.1, SAND, r2=0.02, sides=4)
        p.ball((0, 0.3, 0.42), (0.16, 0.05, 0.16), AMBER, seg=16, rings=8, mat="glow")
        p.torus((0, 0.3, 0.32), 0.09, 0.025, GOLD, seg=16, sides=5,
                r=rot(math.pi / 2, 0, 0), mat="metal")
        p.tube((0, 0.3, 0.2), (0, 0.3, 0.32), 0.03, GOLD, sides=6, mat="metal")
        p.tube((-0.08, 0.3, 0.26), (0.08, 0.3, 0.26), 0.025, GOLD, sides=6, mat="metal")
        for sx in (-1, 1):
            p.tube((sx * 0.42, 0.35, -0.4), (sx * 0.46, 0.35, 0.4), 0.06, SAND_DARK, sides=8)
            p.ball((sx * 0.42, 0.3, 0.42), (0.05, 0.05, 0.05), AMBER, seg=8, rings=5, mat="glow")
        for i in range(3):
            p.box((-0.24 + i * 0.24, 0.3, -0.3), (0.18, 0.3, 0.04), SAND_DARK, bevel=0.006)
    else:
        # Jade moon gate, lotus lanterns, red pillars
        p.torus((0, 0.5, 0.18), 0.3, 0.045, JADE_LIGHT, seg=22, sides=6,
                r=rot(0, math.pi / 2, 0), mat="jade")
        p.ball((0, 0.3, 0.2), (0.12, 0.04, 0.12), CREAM, seg=14, rings=8, mat="glow")
        for i in range(5):
            a = i * math.tau / 5
            p.petal((math.cos(a) * 0.12, 0.3, 0.2 + math.sin(a) * 0.09), (0.07, 0.02, 0.12),
                    ROSE, r=rot(0.4, 0, a), mat="plant")
        for sx in (-1, 1):
            p.box((sx * 0.5, 0.4, 0.05), (0.1, 0.1, 0.9), RED, bevel=0.008)
            p.ball((sx * 0.38, 0.28, 0.36), (0.08, 0.08, 0.08), AMBER, seg=10, rings=6, mat="glow")
        for i in range(4):
            p.blade((0.0, 0.55, -0.35), (-0.3 + i * 0.2, 0.5, 0.18), 0.05, GREEN, thick=0.01, mat="plant")
    p.build(parent=root, name=name + "_mesh")
    return root


def build():
    reset()
    shrine("shrine_olympus", GOLD, MARBLE, MARBLE_DARK, "olympus")
    shrine("shrine_asgard", CYAN, "#35424a", "#222c32", "asgard")
    shrine("shrine_duat", GOLD, "#7a5234", "#4a3020", "duat")
    shrine("shrine_jade", JADE_LIGHT, "#315a4c", "#1f3a30", "jade")
    export("shrines.glb")


if __name__ == "__main__":
    build()
    print("Built shrines.glb")
