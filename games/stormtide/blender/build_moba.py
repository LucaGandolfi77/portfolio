"""Tide War models (moba.glb): towers, keeps, fountains and troops in both team colours,
plus the ruin and scenery. Real scale: the game draws them 1:1, feet at z = 0, front -Y."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Piece, export, reset, rot, TAU  # noqa: E402

STONE, STONE2, DARK, WOOD, GOLD, IRON, SKIN = "b9b2a4", "8f887c", "3a2418", "8a5a32", "f2c14e", "4a5260", "f0c39a"
TEAMS = {"blue": ("2f7fd8", "1d4f96", "8fe4ff"), "red": ("d8433a", "8e2320", "ffb066")}
SIDES = (1, -1)


def around(n, r, phase=0.0):
    for k in range(n):
        a = k / n * TAU + phase
        yield k, a, math.cos(a) * r, math.sin(a) * r


def flag(p, x, y, z, h, main, trim):
    p.tube((x, y, z), (x, y, z + h), 0.04, WOOD, sides=5)
    p.box((x + 0.3, y, z + h - 0.18), (0.55, 0.04, 0.34), main)
    p.box((x + 0.3, y, z + h - 0.18), (0.18, 0.06, 0.12), trim)
    p.ball((x, y, z + h + 0.05), 0.07, GOLD, seg=6, rings=4)


def tower(p, main, dark, light):
    p.tube((0, 0, 0), (0, 0, 0.35), 1.2, STONE2, r2=1.1, sides=10, smooth=False)
    p.tube((0, 0, 0.35), (0, 0, 2.5), 0.85, STONE, r2=0.66, sides=10, smooth=False)
    for z in (0.9, 1.7):
        p.torus((0, 0, z), 0.82 - z * 0.07, 0.05, STONE2, seg=20, sides=4)
    p.tube((0, 0, 2.5), (0, 0, 2.8), 0.95, dark, sides=10, smooth=False)
    for k, a, x, y in around(6, 0.82):
        p.box((x, y, 2.95), (0.28, 0.28, 0.32), main, bevel=0.03, r=rot(0, 0, a))
    for k, a, x, y in around(4, 0.55, math.pi / 4):
        p.tube((x, y, 2.8), (x, y, 3.5), 0.06, WOOD, sides=5)
    p.ball((0, 0, 3.4), 0.3, light, seg=12, rings=8, glow=True)
    p.torus((0, 0, 3.4), 0.44, 0.04, GOLD, seg=18, sides=4)
    p.tube((0, 0, 3.7), (0, 0, 4.35), 0.82, main, r2=0.0, sides=8, smooth=False)
    flag(p, 0, 0, 4.2, 0.7, main, light)
    p.box((0, -0.82, 0.75), (0.42, 0.2, 0.75), DARK, bevel=0.06)
    for side in SIDES:
        p.box((side * 0.74, -0.2, 1.7), (0.12, 0.2, 0.3), light, glow=True)


def keep(p, main, dark, light):
    p.tube((0, 0, 0), (0, 0, 0.4), 2.3, STONE2, r2=2.15, sides=12, smooth=False)
    p.box((0, 0, 1.4), (2.6, 2.6, 2.0), STONE, bevel=0.12)
    p.box((0, 0, 2.5), (2.85, 2.85, 0.25), dark, bevel=0.05)
    for sx in SIDES:
        for sy in SIDES:
            x, y = sx * 1.35, sy * 1.35
            p.tube((x, y, 0.3), (x, y, 3.0), 0.5, STONE, r2=0.42, sides=9, smooth=False)
            p.tube((x, y, 3.0), (x, y, 3.9), 0.62, main, r2=0.0, sides=8, smooth=False)
            p.box((x, y - 0.45, 2.3), (0.14, 0.1, 0.28), light, glow=True)
    p.tube((0, 0, 2.6), (0, 0, 3.9), 0.8, STONE, r2=0.65, sides=10, smooth=False)
    p.dome((0, 0, 3.9), (0.9, 0.9, 0.7), main, seg=16, rings=10)
    p.ball((0, 0, 4.95), 0.34, light, seg=14, rings=9, glow=True)
    p.torus((0, 0, 4.95), 0.55, 0.05, GOLD, seg=22, sides=5)
    p.torus((0, 0, 4.95), 0.55, 0.05, GOLD, seg=22, sides=5, r=rot(math.pi / 2, 0, 0))
    for side in SIDES:
        p.box((side * 0.55, -1.33, 0.95), (0.12, 0.12, 1.1), GOLD)
        flag(p, side * 1.35, -1.35, 3.8, 1.0, main, light)
    p.box((0, -1.32, 0.9), (0.9, 0.15, 1.1), DARK, bevel=0.08)
    p.torus((0, -1.4, 2.0), 0.3, 0.06, GOLD, seg=14, sides=5, r=rot(math.pi / 2, 0, 0))


def soldier(p, main, dark, light, ranged):
    for side in SIDES:
        p.box((side * 0.12, 0, 0.13), (0.16, 0.24, 0.26), DARK, bevel=0.04)
    p.tube((0, 0, 0.24), (0, 0, 0.62), 0.24, main, r2=0.17, sides=8)
    p.torus((0, 0, 0.34), 0.22, 0.035, GOLD, seg=12, sides=4)
    p.ball((0, 0, 0.82), 0.22, SKIN, seg=10, rings=7)
    for side in SIDES:
        p.ball((side * 0.08, -0.2, 0.83), 0.035, DARK, seg=6, rings=4)
        p.tube((side * 0.2, 0, 0.56), (side * 0.31, -0.14, 0.38), 0.07, dark, sides=6)
    if ranged:
        p.dome((0, 0, 0.88), (0.25, 0.25, 0.2), dark, seg=10, rings=6)
        p.torus((0, 0, 0.91), 0.26, 0.04, main, seg=14, sides=4)
        p.tube((0.3, -0.05, 0.42), (0.3, -0.62, 0.48), 0.07, IRON, sides=7)
        p.tube((0.3, 0.1, 0.4), (0.3, -0.08, 0.43), 0.09, WOOD, sides=6)
        p.ball((0.3, -0.64, 0.48), 0.055, light, seg=6, rings=4, glow=True)
    else:
        p.dome((0, 0, 0.86), (0.26, 0.26, 0.24), IRON, seg=10, rings=6)
        p.tube((0, 0, 1.05), (0, 0, 1.28), 0.07, main, r2=0.0, sides=5)
        p.blade((0.33, -0.18, 0.42), (0.4, -0.62, 0.86), 0.07, "dfe8f0", thick=0.015, curve=0.05)
        p.box((0.33, -0.18, 0.42), (0.16, 0.05, 0.05), GOLD)
        p.tube((-0.32, -0.18, 0.42), (-0.34, -0.24, 0.42), 0.23, main, sides=10)
        p.ball((-0.35, -0.27, 0.42), 0.07, GOLD, seg=6, rings=4)


def fountain(p, main, dark, light):
    p.torus((0, 0, 0.18), 1.5, 0.2, STONE, seg=24, sides=6)
    p.tube((0, 0, 0.04), (0, 0, 0.16), 1.45, light, sides=24, glow=True)
    p.tube((0, 0, 0.1), (0, 0, 1.0), 0.28, STONE2, r2=0.18, sides=8)
    p.dome((0, 0, 1.0), (0.6, 0.6, 0.2), STONE, seg=14, rings=8)
    p.ball((0, 0, 1.5), 0.24, light, seg=10, rings=7, glow=True)
    for k, a, x, y in around(5, 1.5):
        p.box((x, y, 0.45), (0.2, 0.2, 0.5), main, bevel=0.04, r=rot(0, 0, a))


def ruin(p):
    p.tube((0, 0, 0), (0, 0, 0.3), 1.2, STONE2, r2=1.1, sides=10, smooth=False)
    p.tube((0, 0, 0.3), (0, 0, 0.9), 0.85, STONE, r2=0.8, sides=7, smooth=False)
    for k, a, x, y in around(7, 1.05, 0.4):
        p.box((x, y, 0.18 + 0.08 * (k % 3)), (0.42, 0.3, 0.26), STONE if k % 2 else STONE2, bevel=0.04, r=rot(0.3 * (k % 2), 0.2, a))
    for k, a, x, y in around(3, 0.4):
        p.box((x, y, 1.05 + 0.15 * k), (0.3, 0.2, 0.4), STONE2, r=rot(0.2, 0.3, a))


def tree(p):
    p.tube((0, 0, 0), (0.05, 0, 0.9), 0.16, WOOD, r2=0.1, sides=7)
    for c, s, col in (((0, 0, 1.3), 0.62, "2f8f5a"), ((0.35, 0.15, 1.05), 0.4, "3fa968"), ((-0.3, -0.1, 1.15), 0.42, "27794c"), ((0.02, 0.05, 1.75), 0.38, "4fbf74")):
        p.ball(c, s, col, seg=9, rings=6, smooth=False)


def rock(p):
    p.ball((0, 0, 0.3), (0.65, 0.55, 0.45), STONE2, seg=7, rings=5, smooth=False)
    p.ball((0.4, 0.2, 0.18), (0.35, 0.3, 0.26), STONE, seg=6, rings=4, smooth=False)


def torch(p):
    p.tube((0, 0, 0), (0, 0, 0.9), 0.07, WOOD, sides=6)
    p.tube((0, 0, 0.9), (0, 0, 1.08), 0.1, IRON, r2=0.18, sides=8)
    p.ball((0, 0, 1.2), (0.14, 0.14, 0.2), "ffb340", seg=7, rings=5, glow=True)
    p.tube((0, 0, 1.25), (0, 0, 1.6), 0.09, "ff7a2a", r2=0.0, sides=5, glow=True)


def shot(p):
    p.ball((0, 0, 0), 0.18, "fff2b0", seg=8, rings=6, glow=True)
    p.torus((0, 0, 0), 0.23, 0.025, GOLD, seg=12, sides=4)


reset()
MODELS = {}
for team, cols in TEAMS.items():
    MODELS[f"tower_{team}"] = lambda p, c=cols: tower(p, *c)
    MODELS[f"keep_{team}"] = lambda p, c=cols: keep(p, *c)
    MODELS[f"fountain_{team}"] = lambda p, c=cols: fountain(p, *c)
    MODELS[f"melee_{team}"] = lambda p, c=cols: soldier(p, *c, False)
    MODELS[f"ranged_{team}"] = lambda p, c=cols: soldier(p, *c, True)
MODELS.update(ruin=ruin, tree=tree, rock=rock, torch=torch, shot=shot)
for name, build in MODELS.items():
    piece = Piece(name)
    build(piece)
    piece.build()
export("moba.glb")
