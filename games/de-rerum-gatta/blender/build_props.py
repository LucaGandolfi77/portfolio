"""Builds the small props that make the garden feel lived in, plus the cozy
portrait nook used behind the dialogue cards.

Exports models/props.glb with roots:
  portrait_nook, teapot, teacup, book_stack, letter, cushion, yarn,
  watering_can, picnic_basket, lantern_prop, butterfly, bird, garden_tools
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, export, reset, rot, TAU  # noqa: E402

WOOD = "8a6242"
WOOD2 = "b8895b"
CREAM = "f7f0e2"
PINK = "e8a0b4"
PINK2 = "f3c0cf"
SAGE = "9db89b"
GOLD = "d4a853"
GLOW = "f2d49b"
BLUE = "7fb3c4"
INK = "4a3a33"


def _nook():
    p = Piece("portrait_nook", default_mat="cloth")
    # warm plaster wall
    p.box((0, 0.86, 1.10), (3.3, 0.14, 2.25), "f3e8d8", bevel=0.06, mat="cloth")
    # window frame
    p.box((0, 0.72, 1.48), (2.20, 0.08, 1.35), "d8c3a1", bevel=0.04, mat="wood")
    p.box((0, 0.70, 1.48), (1.92, 0.04, 1.12), "cfe3e8", bevel=0.01, mat="water")
    for x in (-0.96, 0.96):
        p.box((x, 0.68, 1.48), (0.08, 0.06, 1.16), WOOD, bevel=0.02, mat="wood")
    p.box((0, 0.68, 1.48), (0.06, 0.06, 1.16), WOOD, bevel=0.02, mat="wood")
    p.box((0, 0.68, 1.48), (1.96, 0.06, 0.06), WOOD, bevel=0.02, mat="wood")
    # sill and curtains
    p.box((0, 0.60, 0.78), (2.30, 0.34, 0.10), "d8c3a1", bevel=0.04, mat="wood")
    for s in (-1, 1):
        p.box((s * 1.18, 0.62, 1.42), (0.30, 0.08, 1.55), PINK2, bevel=0.04, mat="cloth")
        p.box((s * 1.05, 0.60, 1.42), (0.08, 0.05, 1.50), PINK, bevel=0.02, mat="cloth")
    # little bookshelf on the left
    p.box((-1.25, 0.55, 0.45), (0.52, 0.34, 0.75), WOOD, bevel=0.03, mat="wood")
    for i, (c, w) in enumerate((("b05268", 0.10), ("d4a853", 0.08), ("7fb3c4", 0.12), ("9db89b", 0.09))):
        p.box((-1.25, 0.42, 0.28 + i * 0.13), (0.34, 0.16, w + 0.08), c,
              bevel=0.01, mat="cloth")
    # cushion and a tiny table with tea
    p.tube((0, -0.08, 0.02), (0, -0.08, 0.14), 0.46, PINK, sides=16, mat="cloth")
    p.ball((0, -0.08, 0.15), (0.42, 0.34, 0.10), PINK2, seg=12, rings=6, mat="cloth")
    p.tube((-0.72, 0.38, 0.12), (-0.72, 0.38, 0.50), 0.035, WOOD, sides=5, mat="wood")
    p.tube((-0.72, 0.38, 0.50), (-0.72, 0.38, 0.56), 0.28, WOOD2, sides=12, mat="wood")
    # teapot and cup on the sill
    p.ball((-0.62, 0.48, 0.94), (0.13, 0.13, 0.11), SAGE, seg=10, rings=7, mat="cloth")
    p.tube((-0.50, 0.48, 0.96), (-0.34, 0.48, 1.02), 0.035, SAGE, r2=0.018, sides=6, mat="cloth")
    p.torus((-0.74, 0.48, 0.96), 0.08, 0.012, SAGE, seg=10, sides=4,
            arc=math.pi, r=rot(0, math.pi * 0.5, 0), mat="cloth")
    p.ball((-0.62, 0.48, 1.05), 0.03, GOLD, seg=6, rings=4, mat="glow")
    p.ball((0.42, 0.48, 0.94), (0.075, 0.075, 0.055), CREAM, seg=8, rings=6, mat="cloth")
    p.tube((0.42, 0.48, 0.90), (0.42, 0.48, 0.935), 0.055, "c9a77a", sides=8, mat="cloth")
    # lantern on the right
    p.tube((1.18, 0.44, 0.14), (1.18, 0.44, 0.86), 0.035, WOOD, sides=5, mat="wood")
    p.tube((1.18, 0.44, 0.86), (1.18, 0.44, 0.98), 0.10, GOLD, r2=0.07, sides=8, mat="glow")
    p.ball((1.18, 0.44, 0.92), 0.055, "fff2c2", seg=8, rings=5, glow=True)
    p.build()


def _teapot():
    p = Piece("teapot", default_mat="cloth")
    p.ball((0, 0, 0.14), (0.18, 0.18, 0.14), SAGE, seg=12, rings=8, mat="cloth")
    p.tube((0.10, 0, 0.16), (0.28, 0, 0.22), 0.045, SAGE, r2=0.02, sides=6, mat="cloth")
    p.torus((-0.14, 0, 0.18), 0.10, 0.015, SAGE, seg=12, sides=4,
            arc=math.pi, r=rot(0, math.pi * 0.5, 0), mat="cloth")
    p.ball((0, 0, 0.28), 0.045, GOLD, seg=7, rings=4, mat="glow")
    p.tube((0, 0, 0.22), (0, 0, 0.28), 0.06, SAGE, r2=0.03, sides=8, mat="cloth")
    p.build()


def _teacup():
    p = Piece("teacup", default_mat="cloth")
    p.tube((0, 0, 0.0), (0, 0, 0.04), 0.13, CREAM, sides=14, mat="cloth")
    p.tube((0, 0, 0.04), (0, 0, 0.13), 0.10, CREAM, r2=0.13, sides=14, mat="cloth")
    p.tube((0, 0, 0.10), (0, 0, 0.115), 0.09, "c9a77a", sides=12, mat="cloth")
    p.torus((0.14, 0, 0.09), 0.055, 0.012, CREAM, seg=10, sides=4,
            arc=math.pi, r=rot(math.pi * 0.5, 0, 0), mat="cloth")
    p.build()


def _books():
    p = Piece("book_stack", default_mat="cloth")
    p.box((0, 0, 0.04), (0.36, 0.26, 0.07), "b05268", bevel=0.02, mat="cloth")
    p.box((0.03, 0.02, 0.105), (0.32, 0.24, 0.06), "d4a853", bevel=0.02, mat="cloth")
    p.box((-0.02, -0.01, 0.165), (0.30, 0.22, 0.05), "7fb3c4", bevel=0.02, mat="cloth")
    p.box((0, 0, 0.20), (0.22, 0.16, 0.012), CREAM, bevel=0.005, mat="cloth")
    p.build()


def _letter():
    p = Piece("letter", default_mat="cloth")
    p.box((0, 0, 0.01), (0.36, 0.25, 0.012), CREAM, bevel=0.005, mat="cloth")
    p.box((0, 0, 0.026), (0.24, 0.16, 0.010), PINK2, bevel=0.005, mat="cloth")
    p.torus((0, 0, 0.034), 0.045, 0.006, "b05268", seg=8, sides=4, mat="cloth")
    p.build()


def _cushion():
    p = Piece("cushion", default_mat="cloth")
    p.ball((0, 0, 0.10), (0.40, 0.30, 0.10), PINK, seg=14, rings=8, mat="cloth")
    p.ball((0, 0, 0.12), (0.34, 0.25, 0.08), PINK2, seg=12, rings=6, mat="cloth")
    for s in (-1, 1):
        p.ball((s * 0.38, 0, 0.10), 0.035, GOLD, seg=6, rings=4, mat="glow")
    p.build()


def _yarn():
    p = Piece("yarn", default_mat="cloth")
    p.ball((0, 0, 0.11), (0.14, 0.14, 0.14), "b8a7d8", seg=12, rings=8, mat="cloth")
    for i in range(4):
        p.torus((0, 0, 0.11), 0.14, 0.006, "d8c7f0", seg=14, sides=3,
                r=rot(i * 0.7, i * 0.5, 0), mat="cloth")
    p.tube((0.12, 0.02, 0.10), (0.36, 0.12, 0.025), 0.008, "b8a7d8", sides=4, mat="cloth")
    p.build()


def _watering_can():
    p = Piece("watering_can", default_mat="cloth")
    p.ball((0, 0, 0.16), (0.18, 0.14, 0.14), SAGE, seg=10, rings=7, mat="cloth")
    p.tube((0.12, 0, 0.20), (0.44, 0, 0.34), 0.035, SAGE, r2=0.018, sides=6, mat="cloth")
    p.tube((0.42, 0, 0.33), (0.50, 0, 0.30), 0.05, "7fb3c4", r2=0.06, sides=8, mat="cloth")
    p.torus((-0.12, 0, 0.22), 0.10, 0.012, SAGE, seg=10, sides=4,
            arc=math.pi, r=rot(0, math.pi * 0.5, 0), mat="cloth")
    p.build()


def _basket():
    p = Piece("picnic_basket", default_mat="cloth")
    p.box((0, 0, 0.10), (0.46, 0.30, 0.18), WOOD2, bevel=0.03, mat="wood")
    p.box((0, 0, 0.20), (0.42, 0.26, 0.02), "c9a77a", bevel=0.01, mat="wood")
    p.torus((0, 0, 0.22), 0.20, 0.015, WOOD, seg=12, sides=4,
            arc=math.pi, r=rot(math.pi * 0.5, 0, 0), mat="wood")
    p.box((0.12, 0, 0.22), (0.16, 0.18, 0.05), CREAM, bevel=0.02, mat="cloth")
    p.build()


def _lantern_prop():
    p = Piece("lantern_prop", default_mat="cloth")
    p.tube((0, 0, 0.0), (0, 0, 0.10), 0.10, GOLD, r2=0.08, sides=8, mat="glow")
    p.tube((0, 0, 0.10), (0, 0, 0.32), 0.08, GLOW, r2=0.07, sides=8, glow=True)
    p.ball((0, 0, 0.20), 0.05, "fff2c2", seg=8, rings=5, glow=True)
    p.tube((0, 0, 0.32), (0, 0, 0.38), 0.10, GOLD, r2=0.06, sides=8, mat="glow")
    p.torus((0, 0, 0.40), 0.07, 0.008, GOLD, seg=12, sides=4, mat="glow")
    p.build()


def _butterfly():
    p = Piece("butterfly", default_mat="plant")
    for s in (1, -1):
        p.petal((s * 0.10, 0, 0.10), (0.09, 0.02, 0.12), "b8a7d8",
                r=rot(0.2, 0, s * 0.4), seg=8, rings=5, mat="plant")
        p.petal((s * 0.06, 0, 0.07), (0.055, 0.015, 0.07), PINK2,
                r=rot(0.1, 0, s * 0.4), seg=8, rings=5, mat="plant")
    p.tube((0, 0, 0.06), (0, -0.02, 0.13), 0.008, INK, sides=4, mat="plant")
    p.build()


def _bird():
    p = Piece("bird", default_mat="cloth")
    p.ball((0, 0, 0.12), (0.08, 0.10, 0.08), BLUE, seg=10, rings=7, mat="cloth")
    p.ball((0.06, -0.05, 0.18), 0.045, BLUE, seg=8, rings=5, mat="cloth")
    p.tube((0.10, -0.09, 0.18), (0.16, -0.14, 0.17), 0.012, GOLD, r2=0.003, sides=5, mat="glow")
    p.ball((0.08, -0.09, 0.19), 0.008, INK, seg=5, rings=4, mat="plant")
    for s in (1, -1):
        p.petal((s * 0.07, 0, 0.10), (0.04, 0.015, 0.08), "5e9db8",
                r=rot(0.2, 0, s * 0.7), seg=8, rings=5, mat="cloth")
    p.build()


def _tools():
    p = Piece("garden_tools", default_mat="wood")
    p.tube((0, 0, 0.02), (0, 0, 0.34), 0.025, WOOD, sides=5, mat="wood")
    p.box((0, 0, 0.36), (0.12, 0.16, 0.03), "9a9184", bevel=0.01, mat="stone")
    p.tube((0.20, 0.02, 0.02), (0.20, 0.02, 0.30), 0.022, WOOD, sides=5, mat="wood")
    for s in (-1, 1):
        p.tube((0.20 + s * 0.05, 0.02, 0.30), (0.20 + s * 0.08, 0.02, 0.38),
               0.012, "9a9184", r2=0.002, sides=5, mat="stone")
    p.build()


def build():
    reset()
    _nook()
    _teapot()
    _teacup()
    _books()
    _letter()
    _cushion()
    _yarn()
    _watering_can()
    _basket()
    _lantern_prop()
    _butterfly()
    _bird()
    _tools()
    export("props.glb", animations=False)


if __name__ == "__main__":
    build()
