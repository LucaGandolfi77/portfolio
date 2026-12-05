"""Builds the cozy walled garden of De Rerum Gatta.

Exports one models/garden.glb with separate roots so Three.js can add the whole
diorama and place lights/flowers/cats without guessing:
  garden_ground, garden_tree, garden_bench, garden_greenhouse, garden_lanterns
The four beds are part of garden_ground; flower positions live in the JS layer.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, export, reset, rot, TAU  # noqa: E402

GRASS = "9db88a"
GRASS2 = "8fae7e"
SOIL = "6b4a34"
STONE = "b8b0a2"
STONE2 = "9a9184"
WOOD = "8a6242"
WOOD2 = "b8895b"
LEAF = "6f8f5e"
LEAF2 = "7fa06a"
LEAF3 = "5f7d5c"
PINK = "e8a0b4"
PINK2 = "f3c0cf"
CREAM = "f7f0e2"
GOLD = "d4a853"
WATER = "8fb3c9"
GLASS = "cfe3e8"
GLOW = "f2d49b"


def _ground():
    p = Piece("garden_ground", default_mat="plant")
    # lawn
    p.box((0, 0, -0.12), (13, 13, 0.22), GRASS, bevel=0.45, mat="plant")
    # a lighter mossy patch under the tree
    p.tube((0, 1.2, -0.01), (0, 1.2, 0.035), 2.4, GRASS2, sides=28, mat="plant")
    # stone plaza and stepping-stone path
    p.tube((0, 1.2, 0.02), (0, 1.2, 0.06), 1.9, STONE2, sides=28, mat="stone")
    for i in range(8):
        y = -5.0 + i * 0.55
        x = math.sin(i * 0.8) * 0.12
        p.box((x, y, 0.035), (0.72, 0.46, 0.06), STONE, bevel=0.10,
              r=rot(0, 0, 0.05 * math.sin(i)), mat="stone")
    # side paths to the four beds
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        for i in range(4):
            t = 0.25 + i * 0.15
            p.box((sx * (1.2 + t * 2.0), sy * (1.2 + t * 2.0), 0.035),
                  (0.55, 0.38, 0.05), STONE, bevel=0.08,
                  r=rot(0, 0, sx * sy * 0.12), mat="stone")

    # four raised beds
    beds = [
        ("spring", -3.0, -3.0, "f3d6dc", "e8a0b4"),
        ("summer", 3.0, -3.0, "f2e1b8", "d4a853"),
        ("autumn", -3.0, 3.0, "e8d0b0", "b8895b"),
        ("winter", 3.0, 3.0, "dfe8ee", "8fb3c9"),
    ]
    for _name, cx, cy, _accent, border in beds:
        p.box((cx, cy, 0.02), (2.6, 2.6, 0.16), SOIL, bevel=0.18, mat="plant")
        # stone border: twelve little blocks per bed
        for i in range(12):
            a = TAU * i / 12
            bx = cx + math.cos(a) * 1.28
            by = cy + math.sin(a) * 1.28
            p.box((bx, by, 0.10), (0.28, 0.20, 0.16), border, bevel=0.05,
                  r=rot(0, 0, a), mat="stone")
        # a little wooden marker in the centre
        p.tube((cx, cy, 0.10), (cx, cy, 0.62), 0.035, WOOD, sides=6, mat="wood")
        p.box((cx, cy, 0.64), (0.28, 0.05, 0.18), WOOD2, bevel=0.04, mat="wood")

    # pond
    px, py = -4.8, 0.0
    p.tube((px, py, 0.02), (px, py, 0.06), 1.10, WATER, sides=28, mat="water")
    p.torus((px, py, 0.04), 1.13, 0.10, STONE, seg=28, sides=5, mat="stone")
    for i in range(7):
        a = TAU * i / 7 + 0.2
        p.ball((px + math.cos(a) * 1.17, py + math.sin(a) * 1.17, 0.10),
               (0.30, 0.22, 0.14), STONE, seg=8, rings=5, mat="stone")
    # lily pads and a little white water lily
    for lx, ly, s in ((-0.35, -0.25, 0.28), (0.30, 0.10, 0.24), (-0.05, 0.45, 0.20)):
        p.tube((px + lx, py + ly, 0.065), (px + lx, py + ly, 0.075), s * 0.55,
               LEAF, sides=12, mat="plant")
        p.petal((px + lx, py + ly, 0.10), (0.07, 0.035, 0.05), CREAM, seg=8, rings=5)
        p.ball((px + lx, py + ly, 0.10), 0.018, GOLD, seg=6, rings=4, mat="glow")
    # reeds
    for rx, ry, h in ((-1.05, 0.55, 0.7), (-0.95, 0.75, 0.55), (1.05, -0.35, 0.6)):
        p.tube((px + rx, py + ry, 0.05), (px + rx + 0.05, py + ry, h), 0.012, LEAF2,
               r2=0.003, sides=5, mat="plant")

    # little fountain on the opposite side
    fx, fy = 4.8, 0.0
    p.tube((fx, fy, 0.03), (fx, fy, 0.12), 0.85, STONE2, sides=20, mat="stone")
    p.tube((fx, fy, 0.12), (fx, fy, 0.30), 0.14, STONE, sides=12, mat="stone")
    p.tube((fx, fy, 0.30), (fx, fy, 0.38), 0.55, STONE2, sides=20, mat="stone")
    p.tube((fx, fy, 0.38), (fx, fy, 0.44), 0.44, WATER, sides=20, mat="water")
    p.tube((fx, fy, 0.44), (fx, fy, 0.75), 0.045, "cfe8ff", r2=0.012, sides=8, glow=True)
    for i in range(6):
        a = TAU * i / 6
        p.ball((fx + math.cos(a) * 0.45, fy + math.sin(a) * 0.45, 0.47), 0.025,
               "cfe8ff", seg=6, rings=4, glow=True)

    # perimeter fence (left, right, back; the gate occupies the front centre)
    for x in (-6.2, 6.2):
        for y in [-5.6 + i * 1.3 for i in range(9)]:
            p.tube((x, y, 0.0), (x, y, 1.25), 0.055, WOOD, sides=6, mat="wood")
            p.box((x, y, 1.28), (0.12, 0.12, 0.08), STONE, bevel=0.02, mat="stone")
        p.box((x, 0.4, 0.55), (0.08, 12.2, 0.08), WOOD2, bevel=0.02, mat="wood")
        p.box((x, 0.4, 0.95), (0.08, 12.2, 0.08), WOOD2, bevel=0.02, mat="wood")
    for x in [-5.6 + i * 1.25 for i in range(10)]:
        p.tube((x, 6.2, 0.0), (x, 6.2, 1.25), 0.055, WOOD, sides=6, mat="wood")
        p.box((x, 6.2, 1.28), (0.12, 0.12, 0.08), STONE, bevel=0.02, mat="stone")
    p.box((0.1, 6.2, 0.55), (12.4, 0.08, 0.08), WOOD2, bevel=0.02, mat="wood")
    p.box((0.1, 6.2, 0.95), (12.4, 0.08, 0.08), WOOD2, bevel=0.02, mat="wood")
    # low hedges along the front, framing the gate
    for s in (-1, 1):
        p.box((s * 4.2, -5.9, 0.32), (3.4, 0.45, 0.65), LEAF3, bevel=0.18, mat="plant")
        for i in range(5):
            p.ball((s * (3.0 + i * 0.55), -5.9 + math.sin(i) * 0.12, 0.62),
                   (0.28, 0.22, 0.24), LEAF2 if i % 2 else LEAF, seg=8, rings=5, mat="plant")

    # tiny mushrooms, pebbles and wild daisies
    for s in (1, -1):
        for i in range(3):
            mx = s * (0.8 + i * 0.35)
            my = 0.2 + i * 0.28
            p.tube((mx, my, 0.02), (mx, my, 0.16), 0.025, CREAM, sides=5, mat="plant")
            p.dome((mx, my, 0.16), (0.10, 0.10, 0.07), "c94f42", seg=10, rings=5, mat="plant")
    for i in range(18):
        a = TAU * i / 18 + 0.4
        rx = math.cos(a) * (5.0 + (i % 3) * 0.3)
        ry = math.sin(a) * (5.0 + (i % 2) * 0.4)
        p.ball((rx, ry, 0.03), 0.07 + (i % 3) * 0.02, STONE if i % 2 else STONE2,
               seg=6, rings=4, mat="stone")
    for i in range(12):
        a = TAU * i / 12
        dx, dy = math.cos(a) * 4.7, math.sin(a) * 4.7
        p.tube((dx, dy, 0.02), (dx, dy, 0.16), 0.012, LEAF2, r2=0.003, sides=4, mat="plant")
        p.ball((dx, dy, 0.17), 0.035, CREAM, seg=6, rings=4, mat="plant")
        p.ball((dx, dy, 0.17), 0.013, GOLD, seg=5, rings=3, mat="glow")

    p.build()


def _tree():
    p = Piece("garden_tree", default_mat="plant")
    # trunk and roots
    p.tube((0, 1.2, 0.0), (0, 1.2, 2.2), 0.30, WOOD, r2=0.20, sides=10, mat="wood")
    for s in (-1, 1):
        p.tube((0, 1.2, 0.22), (s * 0.8, 1.2 + s * 0.15, 0.02), 0.15, WOOD,
               r2=0.04, sides=8, mat="wood")
    # branches
    branches = [((0, 1.2, 1.8), (1.2, 1.15, 2.5), 0.13, 0.06),
                ((-1.1, 1.2, 1.7), (-1.5, 1.2, 2.45), 0.12, 0.05),
                ((0.3, 1.25, 2.1), (0.9, 1.5, 2.8), 0.10, 0.04),
                ((-0.3, 1.2, 2.1), (-0.8, 0.95, 2.75), 0.10, 0.04)]
    for a, b, r1, r2 in branches:
        p.tube(a, b, r1, WOOD, r2=r2, sides=8, mat="wood")
    # canopy: layered soft blobs
    canopy = [
        ((0, 1.2, 2.85), (1.35, 1.25, 0.90), LEAF),
        ((0.95, 1.15, 2.65), (0.95, 0.90, 0.70), LEAF2),
        ((-1.0, 1.2, 2.6), (0.90, 0.85, 0.65), LEAF3),
        ((0.15, 1.45, 3.15), (0.85, 0.80, 0.62), LEAF2),
        ((-0.45, 0.95, 3.0), (0.75, 0.72, 0.58), LEAF),
    ]
    for c, s, col in canopy:
        p.ball(c, s, col, seg=14, rings=8, mat="plant")
    # hanging lantern from a branch
    p.tube((0.85, 1.15, 2.55), (0.85, 1.15, 1.95), 0.012, WOOD, sides=4, mat="wood")
    p.tube((0.85, 1.15, 1.95), (0.85, 1.15, 1.82), 0.11, GOLD, r2=0.08, sides=8, mat="glow")
    p.ball((0.85, 1.15, 1.88), 0.06, "fff2c2", seg=8, rings=6, glow=True)
    # a little birdhouse
    p.tube((1.7, 2.25, 0.0), (1.7, 2.25, 1.7), 0.045, WOOD, sides=5, mat="wood")
    p.box((1.7, 2.25, 1.78), (0.34, 0.28, 0.28), WOOD2, bevel=0.03, mat="wood")
    p.tube((1.7, 2.10, 1.78), (1.7, 2.11, 1.78), 0.06, "35333b", sides=8, mat="wood")
    p.tube((1.7, 2.25, 1.78), (1.7, 1.98, 1.78), 0.03, "35333b", sides=6, mat="wood")
    p.build()


def _bench():
    p = Piece("garden_bench", default_mat="wood")
    # legs and seat
    for s in (-1, 1):
        for y in (-0.28, 0.28):
            p.box((s * 0.82, y, 0.26), (0.10, 0.12, 0.52), WOOD, bevel=0.02, mat="wood")
    p.box((0, 0, 0.54), (2.05, 0.72, 0.12), WOOD2, bevel=0.04, mat="wood")
    # backrest
    p.box((0, 0.32, 0.94), (2.05, 0.10, 0.62), WOOD2, bevel=0.04, mat="wood")
    for s in (-1, 1):
        p.box((s * 0.88, 0.32, 0.94), (0.10, 0.10, 0.62), WOOD, bevel=0.02, mat="wood")
    # cushions
    p.box((0, -0.02, 0.66), (1.65, 0.58, 0.13), PINK, bevel=0.10, mat="cloth")
    p.box((0, 0.30, 0.91), (1.5, 0.10, 0.42), PINK2, bevel=0.08, mat="cloth")
    p.ball((0, 0.02, 0.70), (0.42, 0.28, 0.09), CREAM, seg=10, rings=6, mat="cloth")
    # side table with tea and books
    p.tube((1.32, -0.02, 0.0), (1.32, -0.02, 0.48), 0.055, WOOD, sides=6, mat="wood")
    p.tube((1.32, -0.02, 0.48), (1.32, -0.02, 0.54), 0.28, WOOD2, sides=14, mat="wood")
    p.ball((1.26, -0.06, 0.62), (0.08, 0.08, 0.055), CREAM, seg=8, rings=6, mat="cloth")
    p.ball((1.26, -0.06, 0.59), (0.06, 0.06, 0.02), "c9a77a", seg=8, rings=4, mat="cloth")
    p.box((1.42, 0.02, 0.58), (0.22, 0.16, 0.035), PINK2, bevel=0.01, mat="cloth")
    p.box((1.42, 0.02, 0.61), (0.20, 0.15, 0.025), CREAM, bevel=0.01, mat="cloth")
    # a lantern at the end of the bench
    p.tube((-1.30, -0.02, 0.0), (-1.30, -0.02, 1.25), 0.045, WOOD, sides=5, mat="wood")
    p.tube((-1.30, -0.02, 1.25), (-1.30, -0.02, 1.38), 0.10, GOLD, r2=0.07, sides=8, mat="glow")
    p.ball((-1.30, -0.02, 1.32), 0.055, "fff2c2", seg=8, rings=5, glow=True)
    p.build()


def _greenhouse():
    p = Piece("garden_greenhouse", default_mat="wood")
    cx, cy = -4.9, 3.9
    p.box((cx, cy, 0.10), (2.4, 2.4, 0.20), STONE2, bevel=0.10, mat="stone")
    # corner posts and beams
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((cx + sx * 1.05, cy + sy * 1.05, 0.95), (0.10, 0.10, 1.55),
                  WOOD, bevel=0.02, mat="wood")
    p.box((cx, cy, 0.28), (2.25, 2.25, 0.10), WOOD, bevel=0.02, mat="wood")
    p.box((cx, cy, 1.65), (2.25, 2.25, 0.10), WOOD, bevel=0.02, mat="wood")
    # glass walls (slightly inset)
    for sx in (-1, 1):
        p.box((cx + sx * 1.02, cy, 0.98), (0.04, 1.95, 1.30), GLASS, bevel=0.01, mat="water")
    for sy in (-1, 1):
        p.box((cx, cy + sy * 1.02, 0.98), (1.95, 0.04, 1.30), GLASS, bevel=0.01, mat="water")
    # pitched roof: the inner edges meet at the ridge, the outer edges sit on the eaves
    p.box((cx - 0.52, cy, 1.82), (1.18, 2.35, 0.06), GLASS, bevel=0.01,
          r=rot(0, math.radians(-28), 0), mat="water")
    p.box((cx + 0.52, cy, 1.82), (1.18, 2.35, 0.06), GLASS, bevel=0.01,
          r=rot(0, math.radians(28), 0), mat="water")
    p.box((cx, cy, 1.99), (0.10, 2.35, 0.08), WOOD, bevel=0.02, mat="wood")
    # a small glass door on the front
    p.box((cx, cy - 1.03, 0.95), (0.72, 0.04, 1.18), GLASS, bevel=0.01, mat="water")
    p.box((cx, cy - 1.04, 0.36), (0.86, 0.06, 0.10), WOOD, bevel=0.02, mat="wood")
    # interior table, pot and warm lantern
    p.tube((cx, cy, 0.30), (cx, cy, 0.62), 0.05, WOOD, sides=5, mat="wood")
    p.tube((cx, cy, 0.62), (cx, cy, 0.68), 0.48, WOOD2, sides=12, mat="wood")
    p.tube((cx, cy, 0.68), (cx, cy, 0.92), 0.14, "c47a5a", r2=0.18, sides=10, mat="wood")
    p.ball((cx, cy, 1.02), 0.22, LEAF2, seg=10, rings=6, mat="plant")
    p.ball((cx + 0.18, cy - 0.02, 1.08), 0.16, LEAF, seg=8, rings=5, mat="plant")
    p.tube((cx - 0.6, cy - 0.6, 0.30), (cx - 0.6, cy - 0.6, 0.72), 0.05, GOLD,
           r2=0.02, sides=6, mat="glow")
    p.ball((cx - 0.6, cy - 0.6, 0.78), 0.06, "fff2c2", seg=8, rings=5, glow=True)
    p.build()


def _lanterns():
    p = Piece("garden_lanterns", default_mat="wood")
    for x, y in ((-4.3, -4.3), (4.3, -4.3), (-1.9, -4.7)):
        p.tube((x, y, 0.0), (x, y, 1.55), 0.055, WOOD, sides=6, mat="wood")
        p.box((x, y, 0.0), (0.28, 0.28, 0.10), STONE2, bevel=0.03, mat="stone")
        p.tube((x, y, 1.55), (x, y, 1.70), 0.12, GOLD, r2=0.08, sides=8, mat="glow")
        p.ball((x, y, 1.62), 0.06, "fff2c2", seg=8, rings=5, glow=True)
        p.box((x, y, 1.74), (0.24, 0.24, 0.04), WOOD, bevel=0.02, mat="wood")
    p.build()


def _gate():
    p = Piece("garden_gate", default_mat="stone")
    # columns
    for s in (-1, 1):
        p.box((s * 1.45, -5.7, 1.10), (0.38, 0.38, 2.20), STONE, bevel=0.06, mat="stone")
        p.box((s * 1.45, -5.7, 2.28), (0.52, 0.52, 0.12), STONE2, bevel=0.04, mat="stone")
    # arch: five stone segments
    pts = [(-1.45, 2.32), (-1.05, 2.62), (-0.55, 2.82), (0, 2.88), (0.55, 2.82), (1.05, 2.62), (1.45, 2.32)]
    for i in range(len(pts) - 1):
        x1, z1 = pts[i]
        x2, z2 = pts[i + 1]
        p.tube((x1, -5.7, z1), (x2, -5.7, z2), 0.13, STONE, r2=0.13, sides=6, mat="stone")
    # wooden gate leaves
    for s in (-1, 1):
        p.box((s * 0.62, -5.66, 1.05), (1.10, 0.10, 2.05), WOOD, bevel=0.03, mat="wood")
        for i in range(5):
            p.box((s * (0.28 + i * 0.21), -5.60, 1.05), (0.035, 0.04, 1.95), WOOD2,
                  bevel=0.01, mat="wood")
        p.ball((s * 0.98, -5.62, 1.08), 0.055, GOLD, seg=8, rings=5, mat="glow")
    # climbing roses: vines and little blossoms
    for s in (-1, 1):
        for i in range(5):
            z = 0.35 + i * 0.45
            x = s * (1.45 + 0.12 * math.sin(i))
            p.tube((x, -5.52, z), (x + s * 0.15, -5.52, z + 0.35), 0.012, LEAF3,
                   sides=4, mat="plant")
            p.ball((x + s * 0.16, -5.50, z + 0.38), 0.075, PINK, seg=7, rings=5, mat="plant")
            p.ball((x + s * 0.12, -5.49, z + 0.34), 0.045, PINK2, seg=6, rings=4, mat="plant")
    p.build()


def _sign():
    p = Piece("garden_sign", default_mat="wood")
    sx, sy = 2.1, -4.65
    p.tube((sx - 0.32, sy, 0.0), (sx - 0.32, sy, 0.95), 0.045, WOOD, sides=5, mat="wood")
    p.tube((sx + 0.32, sy, 0.0), (sx + 0.32, sy, 0.95), 0.045, WOOD, sides=5, mat="wood")
    p.box((sx, sy, 0.92), (0.92, 0.08, 0.46), WOOD2, bevel=0.04, mat="wood")
    # a little paw print on the sign
    p.ball((sx, sy - 0.05, 0.92), 0.08, CREAM, seg=8, rings=5, mat="plant")
    for x, z in ((-0.11, 1.02), (0, 1.05), (0.11, 1.02), (-0.08, 0.84)):
        p.ball((sx + x, sy - 0.05, z), 0.035, CREAM, seg=6, rings=4, mat="plant")
    p.build()


def build():
    reset()
    _ground()
    _tree()
    _bench()
    _greenhouse()
    _lanterns()
    _gate()
    _sign()
    export("garden.glb", animations=False)


if __name__ == "__main__":
    build()
