"""One model per rechargeable ability (abilities.glb, roots named by ability id).

Every model fits a circle of radius 1 around the origin, stands on z = 0 and points
towards -Y; the game scales it to the ability's hit radius (see sim/abilities.js)."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Piece, export, reset, rot, TAU  # noqa: E402

SIDES = (1, -1)
GOLD, IRON, WOOD, DARK = "f2c14e", "4a5260", "8a5a32", "3a2418"


def around(n, r, phase=0.0):
    for k in range(n):
        a = k / n * TAU + phase
        yield k, a, math.cos(a) * r, math.sin(a) * r


def arc(p, r, z, a0, a1, thick, color, n=14, taper=True, **kw):
    """a curved band from angle a0 to a1 (angle 0 = forward, -Y)"""
    pts = [(math.sin(a0 + (a1 - a0) * i / n) * r, -math.cos(a0 + (a1 - a0) * i / n) * r, z) for i in range(n + 1)]
    for i in range(n):
        w = lambda j: thick * (0.15 + math.sin(math.pi * j / n)) if taper else thick
        p.tube(pts[i], pts[i + 1], w(i), color, r2=w(i + 1), sides=6, cap=False, **kw)


def anchor(p, z, s, color=IRON, trim=GOLD, **kw):
    """a lying anchor, head forward"""
    p.tube((0, 0.75 * s, z), (0, -0.55 * s, z), 0.1 * s, color, sides=8, **kw)
    p.torus((0, 0.88 * s, z), 0.16 * s, 0.05 * s, trim, seg=12, sides=5, **kw)
    p.tube((-0.4 * s, 0.5 * s, z), (0.4 * s, 0.5 * s, z), 0.06 * s, color, sides=6, **kw)
    for side in SIDES:
        p.tube((0, -0.6 * s, z), (side * 0.42 * s, -0.4 * s, z), 0.11 * s, color, sides=7, **kw)
        p.tube((side * 0.42 * s, -0.4 * s, z), (side * 0.7 * s, 0.02 * s, z), 0.09 * s, color, sides=7, **kw)
        p.tube((side * 0.68 * s, -0.02 * s, z), (side * 0.78 * s, 0.28 * s, z), 0.15 * s, trim, r2=0.0, sides=5, **kw)


# ---------------- Marla ----------------

def anchorhook(p):
    anchor(p, 0.5, 1.0)
    for k in range(5):
        p.torus((0, 1.12 + k * 0.2, 0.5), 0.11, 0.035, "8a94a6", seg=10, sides=4, r=rot(0, math.pi / 2 if k % 2 else 0, 0))
    for side in SIDES:
        arc(p, 0.92, 0.5, side * 0.15, side * 1.2, 0.05, "9fe9ff", glow=True)


def ironwake(p):
    for k, (r, z, c) in enumerate(((1.0, 0.1, "bfefff"), (0.78, 0.3, "5fd0e8"), (0.55, 0.52, "2f9fc8"))):
        arc(p, r, z, -1.5, 1.5, 0.16 - k * 0.02, c)
    for k in range(7):
        a = -1.2 + k * 0.4
        p.tube((math.sin(a) * 0.95, -math.cos(a) * 0.95, 0.1), (math.sin(a) * 1.15, -math.cos(a) * 1.15, 0.75 - abs(a) * 0.2), 0.12, "f4fbff", r2=0.0, sides=6)
    anchor(p, 0.7, 0.45, color="2b3a67")


def roar(p):
    p.torus((0, 0, 0.08), 0.95, 0.05, GOLD, seg=36, sides=5, glow=True)
    p.torus((0, 0, 0.5), 0.78, 0.035, "ff8a3a", seg=32, sides=4, glow=True)
    for k, a, x, y in around(8, 0.9):
        p.tube((x, y, 0.1), (x * 1.05, y * 1.05, 0.8 + 0.25 * (k % 2)), 0.09, "ff6a2a" if k % 2 else GOLD, r2=0.0, sides=5, glow=True)
    for k, a, x, y in around(3, 0.95, 0.5):
        p.box((x, y, 1.25), (0.2, 0.05, 0.2), "c8402e", r=rot(0, 0, a + math.pi / 2))
        p.ball((x * 1.04, y * 1.04, 1.25), 0.07, GOLD, seg=8, rings=5, glow=True)


# ---------------- Kenji ----------------

def riptide(p):
    arc(p, 0.95, 0.5, -1.45, 1.45, 0.17, "2f9fd8")
    arc(p, 1.02, 0.55, -1.3, 1.3, 0.07, "d9f8ff", glow=True)
    arc(p, 0.7, 0.45, -1.15, 1.15, 0.09, "7fe0f4")
    arc(p, 0.45, 0.42, -0.9, 0.9, 0.05, "bff4ff", glow=True)
    for k in range(6):
        a = -1.1 + k * 0.44
        p.ball((math.sin(a) * 1.2, -math.cos(a) * 1.2, 0.6 + 0.2 * (k % 2)), 0.07, "f4fbff", seg=7, rings=5)


def flashstep(p):
    for side, lean in ((1, 0.35), (-1, -0.35)):
        p.blade((side * 0.7, 0.7, 0.35), (-side * 0.55, -0.95, 0.75), 0.2, "d9f4ff", thick=0.03, curve=lean * 0.5, glow=True)
        p.tube((side * 0.7, 0.7, 0.35), (side * 0.92, 0.98, 0.28), 0.07, DARK, sides=7)
        p.torus((side * 0.7, 0.7, 0.35), 0.13, 0.035, GOLD, seg=10, sides=4)
    for k in range(5):
        x = -0.6 + k * 0.3
        p.tube((x, 0.35, 0.15 + 0.1 * (k % 2)), (x, 1.35 + 0.15 * (k % 3), 0.15), 0.045, "6fd8ff", r2=0.0, sides=4, glow=True)


def bladestorm(p):
    for k, a, x, y in around(6, 0.82):
        t = a + math.pi / 2
        p.blade((x, y, 0.55), (x + math.cos(t) * 0.55, y + math.sin(t) * 0.55, 0.6), 0.14, "e4f6ff", thick=0.025, curve=0.08)
        p.tube((x, y, 0.55), (x - math.cos(t) * 0.2, y - math.sin(t) * 0.2, 0.53), 0.05, "1e6f8c", sides=6)
    p.torus((0, 0, 0.35), 0.95, 0.03, "6fe0ff", seg=36, sides=4, glow=True)
    p.torus((0, 0, 0.8), 0.6, 0.02, "d9f8ff", seg=28, sides=4, glow=True)


# ---------------- Pip ----------------

def bolt(p, x, y, top, color, thick):
    pts = [(x, y, 0.0), (x + 0.2, y - 0.1, top * 0.28), (x - 0.12, y + 0.06, top * 0.5), (x + 0.22, y, top * 0.74), (x - 0.05, y, top)]
    for i in range(4):
        p.tube(pts[i], pts[i + 1], thick * (0.35 + i * 0.22), color, r2=thick * (0.55 + i * 0.22), sides=5, smooth=False, glow=True)


def thunderbuoy(p):
    p.tube((0, 0, 0), (0, 0, 0.28), 0.34, "c8402e", r2=0.24, sides=12)
    p.torus((0, 0, 0.12), 0.34, 0.06, "f4efe1", seg=16, sides=5)
    p.ball((0, 0, 0.42), 0.16, GOLD, seg=10, rings=7, glow=True)
    bolt(p, 0, 0, 2.6, "fff27a", 0.14)
    for k, a, x, y in around(4, 0.75, 0.4):
        bolt(p, x, y, 1.0, "9fe8ff", 0.07)
    p.torus((0, 0, 0.04), 0.98, 0.035, "ffe27a", seg=36, sides=4, glow=True)


def tailwind(p):
    for k in range(3):
        a = k / 3 * TAU
        for j in range(3):
            arc(p, 0.95 - j * 0.12, 0.15 + j * 0.28 + k * 0.05, a + j * 0.5, a + j * 0.5 + 1.2, 0.05, "d9fff0" if j % 2 else "7fe8b0", n=8, glow=True)
    for k, a, x, y in around(6, 0.78, 0.2):
        p.blade((x, y, 0.5 + 0.2 * (k % 3)), (x - math.sin(a) * 0.3, y + math.cos(a) * 0.3, 0.62 + 0.2 * (k % 3)), 0.09, "52b55a", thick=0.012)


def cyclone(p):
    for i in range(8):
        r = 0.2 + i * 0.11
        p.torus((math.sin(i * 1.3) * 0.06, math.cos(i * 1.3) * 0.06, 0.12 + i * 0.24), r, 0.045, "cfe8f4" if i % 2 else "7fa8c0", seg=24, sides=4, arc=TAU * 0.82, r=rot(0, 0, i * 1.1))
    for k, a, x, y in around(7, 0.9):
        p.box((x * (0.6 + 0.06 * k), y * (0.6 + 0.06 * k), 0.3 + k * 0.22), (0.12, 0.1, 0.08), WOOD if k % 2 else "8a8f98", r=rot(a, a * 2, a))


# ---------------- Bruno ----------------

def skillet(p):
    p.tube((0, 0, 0.12), (0, 0, 0.34), 0.72, "2e3440", r2=0.86, sides=24, cap=False)
    p.tube((0, 0, 0.1), (0, 0, 0.16), 0.74, "23272e", sides=24)
    p.torus((0, 0, 0.34), 0.86, 0.07, "4a5260", seg=32, sides=6)
    p.tube((0, 0.82, 0.3), (0, 1.75, 0.5), 0.12, "2e3440", sides=8)
    p.tube((0, 1.25, 0.39), (0, 1.8, 0.51), 0.15, WOOD, sides=9)
    p.ball((0.12, -0.05, 0.2), (0.42, 0.36, 0.08), "f8f4e8", seg=14, rings=6)
    p.dome((0.12, -0.05, 0.24), (0.17, 0.17, 0.13), "ffb02e", seg=12, rings=6)
    for k, a, x, y in around(10, 0.95):
        p.tube((x, y, 0.0), (x * 1.18, y * 1.18, 0.42 + 0.16 * (k % 2)), 0.1, "ff7a1f" if k % 2 else "ffd25a", r2=0.0, sides=5, glow=True)


def cauldron(p):
    p.ball((0, 0, 0.5), (0.55, 0.55, 0.45), "2e3440", seg=18, rings=12)
    p.torus((0, 0, 0.86), 0.42, 0.07, "4a5260", seg=24, sides=6)
    p.tube((0, 0, 0.84), (0, 0, 0.88), 0.39, "d9762e", sides=20)
    for k, a, x, y in around(5, 0.2):
        p.ball((x, y, 0.9), 0.09, ("e2552f", "52b55a", "f2c14e")[k % 3], seg=8, rings=5)
    for side in SIDES:
        p.torus((side * 0.58, 0, 0.62), 0.14, 0.035, "4a5260", seg=10, sides=4, r=rot(math.pi / 2, 0, 0))
    for k, a, x, y in around(3, 0.36):
        p.tube((x, y, 0.0), (x * 0.8, y * 0.8, 0.2), 0.07, IRON, sides=6)
    for k, a, x, y in around(6, 0.85, 0.3):
        z = 0.5 + (k % 3) * 0.35
        p.box((x, y, z), (0.2, 0.06, 0.06), "7dff8a", glow=True)
        p.box((x, y, z), (0.06, 0.06, 0.2), "7dff8a", glow=True)


def pepper(p):
    rng = random.Random(5)
    for i in range(12):
        a, d = rng.random() * TAU, math.sqrt(rng.random()) * 0.72
        r = 0.18 + rng.random() * 0.14
        p.ball((math.cos(a) * d, math.sin(a) * d, 0.16 + rng.random() * 0.4), (r, r, r * 0.7), ("c8321f", "e0582a", "8a2a1a")[i % 3], seg=8, rings=5)
    for k, a, x, y in around(5, 0.8, 0.4):
        p.tube((x, y, 0.75), (x * 1.1, y * 1.1, 0.42), 0.09, "e0201a", r2=0.01, sides=7)
        p.tube((x, y, 0.75), (x * 0.95, y * 0.95, 0.9), 0.035, "52b55a", r2=0.02, sides=5)


# ---------------- Ines ----------------

def greatharpoon(p):
    p.tube((0, 1.3, 0.55), (0, -0.7, 0.55), 0.09, WOOD, sides=9)
    p.tube((0, -0.65, 0.55), (0, -1.35, 0.55), 0.26, "d5dde8", r2=0.0, sides=4, smooth=False)
    for side in SIDES:
        p.blade((side * 0.05, -0.8, 0.55), (side * 0.55, -0.3, 0.55), 0.14, "c9d2dc", thick=0.025)
        p.blade((side * 0.06, 1.05, 0.55), (side * 0.45, 1.45, 0.55), 0.18, "5b8c3a", thick=0.02)
    for y in (-0.55, 0.2, 0.9):
        p.torus((0, y, 0.55), 0.12, 0.035, GOLD, seg=10, sides=4, r=rot(math.pi / 2, 0, 0))
    for side in SIDES:
        arc(p, 0.72, 0.55, side * 0.2, side * 0.95, 0.04, "d9fff0", glow=True)


def netflip(p):
    for i in range(-4, 5):
        x = i * 0.22
        half = math.sqrt(max(0.0, 0.96 - x * x))
        lift = 0.05 + 0.16 * (1 - abs(x))
        for a, b in (((x, -half, 0.05), (x, 0, lift)), ((x, 0, lift), (x, half, 0.05)), ((-half, x, 0.05), (0, x, lift)), ((0, x, lift), (half, x, 0.05))):
            p.tube(a, b, 0.022, "e8d9b0", sides=4, cap=False)
    p.torus((0, 0, 0.05), 0.97, 0.04, "b89a6a", seg=36, sides=5)
    for k, a, x, y in around(8, 0.97):
        p.ball((x, y, 0.1), 0.11, IRON, seg=8, rings=6)


def arrowrain(p):
    for k, a, x, y in [(0, 0, 0.0, 0.0)] + list(around(5, 0.6)):
        h = 0.1 * (k % 3)
        top = (x + 0.18, y + 0.18, 1.5 + h)
        p.tube((x, y, 0.1), top, 0.035, WOOD, sides=6)
        p.tube((x - 0.04, y - 0.04, -0.08), (x + 0.03, y + 0.03, 0.3), 0.0, "d5dde8", r2=0.1, sides=4, smooth=False)
        for side in SIDES:
            p.blade(top, (top[0] + side * 0.16, top[1] - side * 0.1, top[2] + 0.22), 0.07, "f4fbff", thick=0.012)
    p.torus((0, 0, 0.03), 0.95, 0.03, "9fe89a", seg=32, sides=4, glow=True)


# ---------------- Doc Otto ----------------

def tentacle(p, x, y, height, lean, color, suckers):
    pts = []
    for i in range(8):
        f = i / 7
        curl = math.sin(f * 3.6) * lean
        pts.append((x * (1 - f * 0.35) - y * curl * 0.5, y * (1 - f * 0.35) + x * curl * 0.5, f * height))
    for i in range(7):
        r = 0.18 * (1 - i / 8)
        p.tube(pts[i], pts[i + 1], r, color, r2=0.18 * (1 - (i + 1) / 8), sides=7, cap=False)
        if i % 2:
            p.ball((pts[i][0] * 0.86, pts[i][1] * 0.86, pts[i][2]), r * 0.5, suckers, seg=6, rings=4)


def tentacles(p):
    for k, a, x, y in around(6, 0.82):
        tentacle(p, x, y, 1.1 + 0.35 * (k % 2), 0.55, "d0608a" if k % 2 else "a8407a", "ffd1e4")
    p.tube((0, 0, -0.02), (0, 0, 0.04), 0.98, "3b2a6b", sides=28)


def medcircle(p):
    p.torus((0, 0, 0.06), 0.96, 0.05, "7dff8a", seg=40, sides=5, glow=True)
    p.torus((0, 0, 0.06), 0.7, 0.025, "d9ffe0", seg=32, sides=4, glow=True)
    p.box((0, 0, 0.04), (0.9, 0.26, 0.05), "7dff8a", glow=True)
    p.box((0, 0, 0.04), (0.26, 0.9, 0.05), "7dff8a", glow=True)
    for k, a, x, y in around(4, 0.84, math.pi / 4):
        p.tube((x, y, 0.0), (x, y, 0.6), 0.09, "f4fbff", sides=9)
        p.tube((x, y, 0.6), (x, y, 0.72), 0.12, "e2552f", sides=9)
        p.ball((x, y, 0.95), 0.08, "7dff8a", seg=8, rings=6, glow=True)


def flask(p):
    p.ball((0, 0, 0.55), (0.52, 0.52, 0.5), "6fd83a", seg=18, rings=12, glow=True)
    p.torus((0, 0, 0.55), 0.52, 0.04, "2b5a2a", seg=28, sides=4)
    p.tube((0, 0, 0.98), (0, 0, 1.35), 0.18, "cfe8d8", sides=12)
    p.torus((0, 0, 1.35), 0.2, 0.05, "cfe8d8", seg=14, sides=5)
    p.tube((0, 0, 1.34), (0, 0, 1.56), 0.16, WOOD, sides=10)
    p.box((0, -0.5, 0.55), (0.42, 0.06, 0.34), "f4efe1", bevel=0.02)
    p.ball((0, -0.55, 0.58), (0.09, 0.03, 0.09), DARK, seg=8, rings=5)
    for k, a, x, y in around(6, 0.8):
        p.ball((x, y, 0.3 + 0.18 * (k % 3)), 0.07 + 0.03 * (k % 2), "b0ff6a", seg=8, rings=5, glow=True)


# ---------------- Rhea ----------------

def rivet(p):
    p.tube((0, 0.55, 0.5), (0, -0.25, 0.5), 0.2, "8a94a6", sides=8)
    p.dome((0, 0.55, 0.5), (0.44, 0.44, 0.2), "c99a3d", seg=12, rings=6, r=rot(-math.pi / 2, 0, 0))
    p.tube((0, -0.25, 0.5), (0, -0.95, 0.5), 0.24, "ff8a2a", r2=0.0, sides=8, glow=True)
    for k in range(3):
        p.torus((0, -0.05 + k * 0.18, 0.5), 0.22, 0.035, "4a5260", seg=10, sides=4, r=rot(math.pi / 2, 0, 0))
    for side in SIDES:
        p.tube((side * 0.3, 0.35, 0.5), (side * 0.36, 1.15, 0.5), 0.05, "ffd25a", r2=0.0, sides=5, glow=True)


def barricade(p):
    for k, a, x, y in around(12, 0.9):
        t = a + math.pi / 2
        p.box((x, y, 0.34), (0.38, 0.1, 0.14), WOOD, bevel=0.02, r=rot(0, 0.12 * (k % 3 - 1), t))
        p.box((x, y, 0.55), (0.42, 0.1, 0.14), "a8743f", bevel=0.02, r=rot(0, -0.1 * (k % 2), t))
        p.tube((x, y, 0.0), (x * 1.02, y * 1.02, 0.82), 0.075, DARK, r2=0.06, sides=7)
        p.tube((x * 1.02, y * 1.02, 0.82), (x * 1.05, y * 1.05, 1.02), 0.07, "d9c9a3", r2=0.0, sides=7)


def sentry(p):
    for k, a, x, y in around(4, 0.62, math.pi / 4):
        p.tube((x, y, 0.0), (x * 0.4, y * 0.4, 1.35), 0.09, WOOD, sides=6)
    for z, r in ((0.4, 0.5), (0.9, 0.36)):
        p.torus((0, 0, z), r, 0.045, DARK, seg=4, sides=4, r=rot(0, 0, math.pi / 4))
    p.tube((0, 0, 1.35), (0, 0, 1.55), 0.48, IRON, sides=12)
    p.ball((0, 0, 1.85), (0.34, 0.34, 0.3), "e07a3a", seg=14, rings=9)
    for side in SIDES:
        p.tube((side * 0.16, -0.1, 1.82), (side * 0.16, -0.9, 1.82), 0.1, "2e3440", r2=0.08, sides=9)
        p.torus((side * 0.16, -0.86, 1.82), 0.1, 0.03, GOLD, seg=9, sides=4, r=rot(math.pi / 2, 0, 0))
    p.ball((0, -0.3, 2.02), 0.08, "7fe9ff", seg=8, rings=6, glow=True)
    p.tube((0, 0.15, 2.05), (0, 0.15, 2.6), 0.025, DARK, sides=5)
    p.box((0.2, 0.15, 2.48), (0.36, 0.03, 0.22), "c8402e")


# ---------------- Sable ----------------

def soullantern(p):
    p.ball((0, 0, 0.65), (0.4, 0.4, 0.46), "9ff3e0", seg=16, rings=12, glow=True)
    for k, a, x, y in around(6, 0.42):
        p.tube((x * 0.75, y * 0.75, 0.2), (x * 1.12, y * 1.12, 0.65), 0.035, "3a2a5a", sides=5)
        p.tube((x * 1.12, y * 1.12, 0.65), (x * 0.75, y * 0.75, 1.1), 0.035, "3a2a5a", sides=5)
    for z in (0.18, 1.12):
        p.tube((0, 0, z - 0.05), (0, 0, z + 0.07), 0.36, "7b6cd9", sides=12)
    p.torus((0, 0, 1.36), 0.15, 0.035, GOLD, seg=12, sides=4, r=rot(math.pi / 2, 0, 0))
    for side in SIDES:
        p.ball((side * 0.13, -0.38, 0.72), (0.06, 0.04, 0.1), "1a1030", seg=8, rings=6)
        arc(p, 0.9, 0.6, side * 1.4, side * 2.9, 0.08, "b9a8ff", glow=True)


def veil(p):
    for k, a, x, y in around(5, 0.82):
        z = 0.45 + 0.22 * (k % 3)
        p.ball((x, y, z + 0.3), (0.17, 0.17, 0.19), "d9fff6", seg=10, rings=7, glow=True)
        p.tube((x, y, z + 0.22), (x * 0.86 + y * 0.35, y * 0.86 - x * 0.35, z - 0.2), 0.15, "8fd8e0", r2=0.0, sides=7, glow=True)
        for side in SIDES:
            p.ball((x * 1.18 - y * side * 0.07, y * 1.18 + x * side * 0.07, z + 0.34), 0.04, "1a1030", seg=6, rings=4)
    p.torus((0, 0, 0.05), 0.9, 0.025, "7b6cd9", seg=32, sides=4, glow=True)


def gravebloom(p):
    for k, a, x, y in around(8, 1.0):
        p.blade((x * 0.15, y * 0.15, 0.2), (x * 1.05, y * 1.05, 0.5 + 0.14 * (k % 2)), 0.28, "7b3a9c" if k % 2 else "4a1f6b", thick=0.04, curve=0.22)
    for k, a, x, y in around(6, 0.5, 0.5):
        p.blade((x * 0.2, y * 0.2, 0.3), (x, y, 1.0), 0.18, "c05ad8", thick=0.03, curve=0.14)
    p.ball((0, 0, 0.55), (0.26, 0.26, 0.24), "e8e2cc", seg=12, rings=9)
    for side in SIDES:
        p.ball((side * 0.1, -0.22, 0.6), 0.07, "6fffd0", seg=8, rings=6, glow=True)
        p.ball((side * 0.07, -0.2, 0.42), (0.05, 0.05, 0.07), "1a1030", seg=6, rings=4)
    for k, a, x, y in around(7, 0.78, 0.2):
        p.ball((x, y, 0.9 + 0.22 * (k % 3)), 0.055, "9ff3e0", seg=6, rings=4, glow=True)


MODELS = dict(
    anchorhook=anchorhook, ironwake=ironwake, roar=roar,
    riptide=riptide, flashstep=flashstep, bladestorm=bladestorm,
    thunderbuoy=thunderbuoy, tailwind=tailwind, cyclone=cyclone,
    skillet=skillet, cauldron=cauldron, pepper=pepper,
    greatharpoon=greatharpoon, netflip=netflip, arrowrain=arrowrain,
    tentacles=tentacles, surgery=medcircle, venom=flask,
    rivets=rivet, barricade=barricade, sentry=sentry,
    soullantern=soullantern, veil=veil, gravebloom=gravebloom,
)

reset()
for name, build in MODELS.items():
    piece = Piece(name)
    build(piece)
    piece.build()
export("abilities.glb")
