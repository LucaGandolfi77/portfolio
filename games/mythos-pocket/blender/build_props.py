"""Reusable cabinet props: brass pack tray, card stand, candle, tea and books."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, reset, rot  # noqa: E402

BRASS = "#c9974a"
GOLD = "#e0b35a"
WOOD = "#5a3421"
WOOD_DARK = "#3a2115"
PARCHMENT = "#f1e0bb"
OXBLOOD = "#6e2a28"
CREAM = "#efe0c2"
FIRE_HOT = "#ffe0a0"
JADE = "#4f8a72"
INK = "#2a1a10"


def tray():
    root = empty("pack_tray")
    p = Piece("pack_tray_mesh", "metal")
    p.tube((0, 0, -0.05), (0, 0, 0.02), 0.95, BRASS, sides=24, mat="metal")
    p.tube((0, 0, 0.02), (0, 0, 0.05), 0.88, "#6b4a2a", sides=24, mat="metal")
    p.torus((0, 0, 0.04), 0.91, 0.025, GOLD, seg=32, sides=5, r=rot(0, 0, 0), mat="metal")
    p.torus((0, 0, 0.04), 0.94, 0.012, GOLD, seg=32, sides=4, r=rot(0, 0, 0), mat="metal")
    for sx in (-1, 1):
        p.box((sx * 0.84, 0, 0.12), (0.08, 0.22, 0.16), BRASS, bevel=0.01, mat="metal")
    p.build(parent=root, name="pack_tray_mesh")
    return root


def stand():
    root = empty("card_stand")
    p = Piece("card_stand_mesh", "metal")
    p.tube((0, 0, -0.35), (0, 0, -0.05), 0.09, BRASS, r2=0.05, sides=12, mat="metal")
    p.tube((0, 0, -0.36), (0, 0, -0.42), 0.22, BRASS, r2=0.16, sides=16, mat="metal")
    p.box((0, 0.02, -0.08), (0.28, 0.04, 0.05), GOLD, bevel=0.008, mat="metal")
    p.tube((-0.02, 0.08, 0.18), (0.0, 0.08, -0.08), 0.018, BRASS, sides=6, mat="metal")
    p.tube((0.0, 0.08, -0.08), (0.02, 0.08, 0.18), 0.018, BRASS, sides=6, mat="metal")
    p.build(parent=root, name="card_stand_mesh")
    return root


def candle():
    root = empty("candle_prop")
    p = Piece("candle_prop_mesh", "metal")
    p.tube((0, 0, -0.2), (0, 0, -0.14), 0.12, BRASS, r2=0.08, sides=12, mat="metal")
    p.tube((0, 0, -0.14), (0, 0, 0.16), 0.035, CREAM, sides=9)
    p.ball((0, 0, 0.18), (0.04, 0.04, 0.06), FIRE_HOT, seg=8, rings=6, mat="glow")
    p.build(parent=root, name="candle_prop_mesh")
    return root


def tea():
    root = empty("teacup_prop")
    p = Piece("teacup_prop_mesh", "ceramic")
    p.tube((0, 0, -0.08), (0, 0, -0.03), 0.18, CREAM, r2=0.15, sides=16, mat="ceramic")
    p.tube((0, 0, -0.03), (0, 0, 0.08), 0.15, CREAM, r2=0.12, sides=16, mat="ceramic")
    p.torus((0, 0, 0.09), 0.125, 0.012, BRASS, seg=18, sides=5, mat="metal")
    p.torus((0.18, 0, 0.03), 0.06, 0.015, CREAM, seg=12, sides=5, arc=math.pi * 1.3,
            r=rot(math.pi / 2, 0, 0), mat="ceramic")
    p.ball((0, 0, 0.07), (0.11, 0.09, 0.008), "#7a4a2a", seg=14, rings=8, mat="water")
    p.build(parent=root, name="teacup_prop_mesh")
    return root


def books():
    root = empty("book_stack")
    p = Piece("book_stack_mesh", "paper")
    for i, (w, h, color) in enumerate(((0.42, 0.08, OXBLOOD), (0.38, 0.07, "#314f4a"), (0.34, 0.06, "#6a5a32"))):
        p.box((0, 0, i * 0.075), (w, 0.28, h), color, bevel=0.006)
        p.box((0.02, -0.145, i * 0.075), (w * 0.82, 0.008, h * 0.8), PARCHMENT)
    p.tube((0.1, -0.02, 0.24), (0.18, -0.12, 0.3), 0.008, "#d9c18f", sides=4)
    p.build(parent=root, name="book_stack_mesh")
    return root


def build():
    reset()
    for fn in (tray, stand, candle, tea, books):
        fn()
    export("props.glb")


if __name__ == "__main__":
    build()
    print("Built props.glb")
