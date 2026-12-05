"""Story mode models (story.glb): townsfolk, buildings, landmarks and quest items.
Real scale, feet at z = 0, front -Y."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Piece, export, reset, rot, TAU  # noqa: E402

STONE, STONE2, DARK, WOOD, WOOD2, GOLD, SKIN, WHITE, RED = "b9b2a4", "8f887c", "3a2418", "8a5a32", "a9743f", "f2c14e", "f0c39a", "f4efe4", "c8402e"
SIDES = (1, -1)


def around(n, r, phase=0.0):
    for k in range(n):
        a = k / n * TAU + phase
        yield k, a, math.cos(a) * r, math.sin(a) * r


def person(p, coat, trim, hair, hat=None, beard=None, skirt=False, cane=False):
    for side in SIDES:
        p.box((side * 0.12, 0, 0.12), (0.17, 0.26, 0.24), DARK, bevel=0.04)
    p.tube((0, 0, 0.2), (0, 0, 0.78), 0.36 if skirt else 0.27, coat, r2=0.18, sides=10)
    p.torus((0, 0, 0.46), 0.28 if skirt else 0.23, 0.035, trim, seg=14, sides=4)
    p.ball((0, 0, 1.05), 0.3, SKIN, seg=12, rings=9)
    for side in SIDES:
        p.ball((side * 0.1, -0.27, 1.07), 0.04, DARK, seg=6, rings=4)
        p.tube((side * 0.2, 0, 0.72), (side * 0.36, -0.1, 0.45), 0.075, coat, sides=6)
        p.ball((side * 0.37, -0.11, 0.42), 0.065, SKIN, seg=6, rings=5)
    p.dome((0, 0.03, 1.08), (0.32, 0.33, 0.3), hair, seg=12, rings=8, cut=0.1)
    if hat:
        p.torus((0, 0, 1.28), 0.3, 0.05, hat, seg=16, sides=4)
        p.dome((0, 0, 1.26), (0.24, 0.24, 0.24), hat, seg=12, rings=7)
    if beard:
        p.ball((0, -0.2, 0.9), (0.2, 0.12, 0.2), beard, seg=10, rings=7)
    if cane:
        p.tube((0.42, -0.14, 0), (0.4, -0.12, 0.5), 0.035, WOOD, sides=5)


def tobias(p):
    person(p, "2b3a67", GOLD, "e8e8e8", hat="1d2748", beard="f4f4f4", cane=True)


def villager_a(p):
    person(p, "7b9c5a", WHITE, "6a3f24", skirt=True)
    p.torus((0, 0, 0.8), 0.19, 0.05, RED, seg=12, sides=4)


def villager_b(p):
    person(p, "a9743f", DARK, "2e2a24", hat="6a6f7a")


def house(p):
    p.box((0, 0, 1.0), (3.0, 2.4, 2.0), WHITE, bevel=0.08)
    for side in SIDES:
        p.box((0, side * 0.72, 2.5), (3.4, 1.75, 0.16), RED, r=rot(-side * 0.68, 0, 0))
        p.box((side * 0.85, -1.22, 1.15), (0.55, 0.08, 0.55), "5fd0e8")
        p.box((side * 0.85, -1.25, 1.15), (0.06, 0.08, 0.62), WOOD)
    p.box((0, 0, 3.05), (3.45, 0.16, 0.14), WOOD)
    p.box((0, -1.23, 0.6), (0.65, 0.08, 1.2), WOOD, bevel=0.05)
    p.ball((0.2, -1.3, 0.6), 0.05, GOLD, seg=6, rings=4)
    p.box((1.0, 0.5, 2.9), (0.35, 0.35, 0.8), STONE2)


def lighthouse(p):
    p.tube((0, 0, 0), (0, 0, 0.6), 1.7, STONE2, r2=1.55, sides=10, smooth=False)
    for k in range(5):
        r0, r1 = 1.25 - k * 0.12, 1.13 - k * 0.12
        p.tube((0, 0, 0.6 + k * 1.0), (0, 0, 1.6 + k * 1.0), r0, RED if k % 2 else WHITE, r2=r1, sides=14)
    p.tube((0, 0, 5.6), (0, 0, 5.8), 1.0, DARK, sides=14)
    p.ball((0, 0, 6.3), 0.45, "ffe27a", seg=12, rings=9, glow=True)
    for k, a, x, y in around(6, 0.65):
        p.tube((x, y, 5.8), (x, y, 6.8), 0.06, DARK, sides=5)
    p.tube((0, 0, 6.8), (0, 0, 7.5), 0.9, RED, r2=0.0, sides=12, smooth=False)
    p.box((0, -1.22, 0.95), (0.6, 0.12, 0.95), DARK, bevel=0.06)


def dock(p):
    for i in range(10):
        p.box((0, -3.2 + i * 0.7, 0.2), (2.2, 0.6, 0.14), WOOD2 if i % 2 else WOOD, bevel=0.02)
    for y in (-3.3, -1.1, 1.1, 3.2):
        for side in SIDES:
            p.tube((side * 1.15, y, -0.1), (side * 1.15, y, 0.75), 0.12, DARK, sides=7)


def bridge(p):
    for i in range(11):
        x = -3.5 + i * 0.7
        z = 0.25 + math.sin(i / 10 * math.pi) * 0.6
        if i != 6:
            p.box((x, 0, z), (0.6, 2.0, 0.14), WOOD, r=rot(0, (i % 3 - 1) * 0.06, (i % 2) * 0.08))
        for side in SIDES:
            if i % 2 == 0:
                p.tube((x, side * 1.05, z), (x, side * 1.05, z + 0.8), 0.08, DARK, sides=5)
    for side in SIDES:
        for x in (-3.8, 3.8):
            p.tube((x, side * 1.1, 0), (x, side * 1.1, 1.4), 0.18, STONE2, sides=7)


def campfire(p):
    for k, a, x, y in around(8, 0.6):
        p.ball((x, y, 0.1), (0.17, 0.17, 0.12), STONE2, seg=6, rings=4, smooth=False)
    for k, a, x, y in around(3, 0.4):
        p.tube((x, y, 0.1), (-x * 0.5, -y * 0.5, 0.35), 0.09, WOOD, sides=6)
    p.tube((0, 0, 0.2), (0, 0, 0.95), 0.28, "ff7a2a", r2=0.0, sides=7, glow=True)
    p.tube((0.1, 0.05, 0.2), (0.12, 0.05, 0.65), 0.18, "ffd23a", r2=0.0, sides=6, glow=True)


def barrier(p):
    """a segment (2 units wide) of the wall that closes a land"""
    for x, h, r in ((-0.6, 1.7, 0.55), (0.1, 2.3, 0.65), (0.75, 1.4, 0.5)):
        p.tube((x, 0, 0), (x + 0.1, 0.1, h), r, "5a5266", r2=0.08, sides=6, smooth=False)
    p.ball((0.1, -0.5, 1.0), 0.14, "c78bff", seg=7, rings=5, glow=True)


def treasure(p):
    p.tube((0, 0, 0), (0, 0, 0.35), 1.5, STONE2, r2=1.35, sides=8, smooth=False)
    p.box((0, 0, 0.75), (1.4, 0.95, 0.8), WOOD, bevel=0.07)
    p.box((0, 0.55, 1.45), (1.4, 0.18, 0.8), WOOD2, bevel=0.05, r=rot(-0.35, 0, 0))
    for x in (-0.55, 0, 0.55):
        p.box((x, -0.48, 0.75), (0.14, 0.06, 0.82), GOLD)
    p.ball((0, 0, 1.5), 0.34, "7fe9ff", seg=14, rings=10, glow=True)
    p.torus((0, 0, 1.5), 0.52, 0.04, GOLD, seg=22, sides=5)
    p.torus((0, 0, 1.5), 0.52, 0.04, GOLD, seg=22, sides=5, r=rot(math.pi / 2, 0, 0.6))
    for k, a, x, y in around(12, 0.95):
        p.ball((x, y, 0.4), 0.12, GOLD, seg=6, rings=4)


def lantern_post(p):
    p.tube((0, 0, 0), (0, 0, 1.7), 0.08, WOOD, sides=7)
    p.box((0.25, 0, 1.65), (0.6, 0.08, 0.08), WOOD)
    p.box((0.5, 0, 1.3), (0.3, 0.3, 0.4), DARK, bevel=0.03)
    p.ball((0.5, 0, 1.3), 0.2, "ffd23a", seg=9, rings=7, glow=True)
    p.tube((0.5, 0, 1.5), (0.5, 0, 1.65), 0.22, GOLD, r2=0.03, sides=6)


def item(p):
    """something to pick up"""
    p.ball((0, 0, 0), (0.22, 0.22, 0.3), "ffe27a", seg=8, rings=6, glow=True, smooth=False)
    p.torus((0, 0, 0), 0.4, 0.035, GOLD, seg=18, sides=4)


def marker(p):
    """floats over whoever has something to say"""
    p.tube((0, 0, 0.25), (0, 0, 0.8), 0.07, "ffd23a", r2=0.16, sides=8, glow=True)
    p.ball((0, 0, 0.05), 0.1, "ffd23a", seg=8, rings=6, glow=True)


reset()
for name, build in dict(tobias=tobias, villager_a=villager_a, villager_b=villager_b, house=house, lighthouse=lighthouse, dock=dock,
                        bridge=bridge, campfire=campfire, barrier=barrier, treasure=treasure, lantern_post=lantern_post, item=item, marker=marker).items():
    piece = Piece(name)
    build(piece)
    piece.build()
export("story.glb")
