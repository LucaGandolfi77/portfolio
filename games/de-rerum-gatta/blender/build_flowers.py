"""Builds the eighteen flowers of the garden, each with a closed bud and a bloom.

Exports models/flowers.glb with roots named flower_<id>_bud / flower_<id>_bloom.
The JS layer places the right state at each bed and animates a gentle sway.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, export, reset, rot, TAU  # noqa: E402

LEAF = "6f8f5e"
LEAF2 = "7fa06a"
LEAF3 = "5f7d5c"
GOLD = "d4a853"
CREAM = "f7f0e2"

FLOWERS = [
    # id, kind, stem height, petal colour 1, petal colour 2, centre, petal count
    ("fibonacci", "sunflower", 1.05, "f2c14e", "e8a53a", "6b4a34", 13),
    ("pitagora", "rose", 0.78, "d96a7f", "b05268", "d4a853", 10),
    ("euclide", "lily", 0.88, "f7f0e2", "e8dfd0", "d4a853", 6),
    ("calcolo", "violet", 0.55, "8b5aa8", "b8a7d8", "d4a853", 5),
    ("statistica", "daisy", 0.62, "f7f0e2", "fffaf0", "d4a853", 13),
    ("galilea", "bell", 0.90, "7fb3c4", "b8d8e8", "d4a853", 5),
    ("newton", "apple", 0.82, "f7e8ea", "f3c0cf", "d4a853", 5),
    ("keplero", "star", 0.95, "d4a853", "f2d49b", "f7f0e2", 6),
    ("maxwell", "iris", 0.90, "7b5ea7", "b8a7d8", "d4a853", 6),
    ("faraday", "fern", 0.80, "6f8f5e", "7fa06a", "b8895b", 0),
    ("schrodinger", "orchid", 0.72, "9b6fb0", "d8c7f0", "b8a7d8", 5),
    ("eratostene", "wheat", 0.98, "d4b06a", "e8c06a", "d4a853", 0),
    ("pascal", "lotus", 0.52, "e8a0b4", "f3c0cf", "d4a853", 10),
    ("termodinamica", "ice", 0.60, "cfe8ff", "b8d8e8", "fff2c2", 6),
    ("archimede", "waterlily", 0.38, "f7f0e2", "e8a0b4", "d4a853", 8),
    ("leopardi", "infinity", 0.62, "7b8fc4", "b8a7d8", "d4a853", 8),
    ("einstein", "tulip", 0.85, "c94f42", "e08a4e", "d4a853", 4),
    ("lorenz", "butterfly", 0.74, "9b6fb0", "b8a7d8", "e8a0b4", 8),
]


def _stem(p, h, leaf=LEAF, broad=1.0, curve=0.04):
    p.tube((0, 0, 0), (curve, 0, h), 0.035, leaf, r2=0.024, sides=6, mat="plant")
    for s in (-1, 1):
        p.blade((0, 0, h * 0.32), (s * 0.24 * broad, 0.04, h * 0.55),
                0.075 * broad, LEAF2 if s > 0 else LEAF3, thick=0.008, curve=0.03, mat="plant")
        if h > 0.75:
            p.blade((0, 0, h * 0.50), (s * 0.18 * broad, 0.02, h * 0.72),
                    0.055 * broad, LEAF, thick=0.007, curve=-0.02, mat="plant")


def _petal_ring(p, n, radius, z, color, size, tilt=0.0, phase=0.0):
    for i in range(n):
        a = TAU * i / n + phase
        p.petal((math.cos(a) * radius, math.sin(a) * radius, z), size, color,
                r=rot(tilt, 0, a - math.pi * 0.5), seg=10, rings=6, mat="plant")


def _bud(p, cfg):
    _id, kind, h, c1, c2, center, n = cfg
    _stem(p, h, broad=0.9 if kind in ("fern", "wheat") else 1.0)
    if kind == "fern":
        # a curled fiddlehead
        p.torus((0.02, 0, h + 0.10), 0.13, 0.022, LEAF2, seg=14, sides=5,
                arc=math.pi * 1.55, r=rot(math.pi * 0.5, 0, 0.4), mat="plant")
        p.tube((0, 0, h), (0.02, 0, h + 0.10), 0.025, LEAF, sides=5, mat="plant")
        return
    if kind == "wheat":
        p.tube((0, 0, h), (0, 0, h + 0.30), 0.045, LEAF, r2=0.02, sides=6, mat="plant")
        for i in range(8):
            a = TAU * i / 8
            z = h + 0.05 + (i % 4) * 0.055
            p.ball((math.cos(a) * 0.035, math.sin(a) * 0.035, z), 0.028,
                   LEAF2 if i % 2 else c1, seg=6, rings=4, mat="plant")
        return
    # default closed bud: a soft teardrop wrapped in three sepals
    p.ball((0, 0, h + 0.055), (0.085, 0.085, 0.13), c1, seg=10, rings=7, mat="plant")
    p.ball((0, 0, h + 0.15), (0.045, 0.045, 0.075), c2, seg=8, rings=5, mat="plant")
    for i in range(3):
        a = TAU * i / 3
        p.petal((math.cos(a) * 0.055, math.sin(a) * 0.055, h + 0.10),
                (0.035, 0.075, 0.045), LEAF3,
                r=rot(0.55, 0, a - math.pi * 0.5), seg=8, rings=5, mat="plant")


def _bloom(p, cfg):
    _id, kind, h, c1, c2, center, n = cfg
    _stem(p, h, broad=1.0 if kind in ("sunflower", "daisy", "lotus", "waterlily") else 0.9)
    z = h + 0.14

    if kind == "fern":
        # open fern fronds and a tiny flower hidden in the green
        for i in range(7):
            a = -0.9 + i * 0.30
            base = (0, 0, h * 0.45)
            tip = (math.cos(a) * 0.55, math.sin(a) * 0.16, h + 0.10 + math.sin(i) * 0.10)
            p.blade(base, tip, 0.085, LEAF if i % 2 else LEAF2, thick=0.006,
                    curve=0.10, segs=6, mat="plant")
        p.ball((0, 0, h + 0.20), 0.045, "b8a7d8", seg=8, rings=5, mat="plant")
        p.ball((0, 0, h + 0.22), 0.018, GOLD, seg=6, rings=4, mat="glow")
        return

    if kind == "wheat":
        p.tube((0, 0, h), (0, 0, h + 0.40), 0.045, LEAF, r2=0.018, sides=6, mat="plant")
        for i in range(14):
            a = TAU * i / 14
            zz = h + 0.06 + (i % 5) * 0.07
            p.ball((math.cos(a) * 0.055, math.sin(a) * 0.055, zz), 0.035,
                   c1 if i % 2 else c2, seg=6, rings=4, mat="plant")
        for i in range(5):
            p.tube((0, 0, h + 0.08 + i * 0.07), (0.10, 0, h + 0.12 + i * 0.07),
                   0.006, "f1e2c8", sides=4, mat="plant")
        return

    if kind == "sunflower":
        _petal_ring(p, 13, 0.19, z, c1, (0.075, 0.22, 0.030), tilt=-0.10)
        p.ball((0, 0, z + 0.02), (0.16, 0.16, 0.075), center, seg=14, rings=8, mat="plant")
        for i in range(10):
            a = TAU * i / 10
            p.ball((math.cos(a) * 0.09, math.sin(a) * 0.09, z + 0.09), 0.015,
                   "4a3a33", seg=5, rings=3, mat="plant")
        return

    if kind == "rose":
        for layer, (rad, zz, sz) in enumerate(((0.13, z - 0.02, (0.10, 0.18, 0.035)),
                                               (0.085, z + 0.03, (0.085, 0.15, 0.030)),
                                               (0.045, z + 0.07, (0.06, 0.11, 0.025)))):
            _petal_ring(p, 6 if layer == 0 else 5, rad, zz, c1 if layer < 2 else c2,
                        sz, tilt=-0.25, phase=layer * 0.4)
        p.ball((0, 0, z + 0.06), 0.045, center, seg=8, rings=5, mat="glow")
        return

    if kind == "lily":
        _petal_ring(p, 6, 0.12, z, c1, (0.085, 0.28, 0.028), tilt=-0.18)
        p.ball((0, 0, z + 0.02), 0.07, center, seg=8, rings=5, mat="glow")
        for i in range(4):
            a = TAU * i / 4 + 0.4
            p.tube((0, 0, z), (math.cos(a) * 0.10, math.sin(a) * 0.10, z + 0.16),
                   0.006, "f1e2c8", sides=4, mat="plant")
            p.ball((math.cos(a) * 0.10, math.sin(a) * 0.10, z + 0.17), 0.018,
                   GOLD, seg=6, rings=4, mat="glow")
        return

    if kind == "violet":
        _petal_ring(p, 5, 0.08, z, c1, (0.095, 0.18, 0.025), tilt=-0.25)
        _petal_ring(p, 5, 0.045, z + 0.03, c2, (0.045, 0.09, 0.020), tilt=0.2, phase=0.6)
        p.ball((0, 0, z + 0.04), 0.035, center, seg=7, rings=5, mat="glow")
        return

    if kind == "daisy":
        _petal_ring(p, 13, 0.16, z, c1, (0.055, 0.24, 0.022), tilt=-0.05)
        p.ball((0, 0, z + 0.01), 0.10, center, seg=10, rings=6, mat="glow")
        return

    if kind == "bell":
        p.tube((0, 0, z + 0.12), (0, 0, z - 0.02), 0.045, c1, r2=0.16, sides=10, mat="plant")
        _petal_ring(p, 5, 0.11, z - 0.02, c2, (0.055, 0.13, 0.022), tilt=1.2)
        p.ball((0, 0, z + 0.10), 0.035, center, seg=7, rings=4, mat="glow")
        return

    if kind == "apple":
        _petal_ring(p, 5, 0.10, z, c1, (0.085, 0.20, 0.025), tilt=-0.15)
        p.ball((0, 0, z + 0.02), 0.055, center, seg=8, rings=5, mat="glow")
        p.ball((0.12, 0.03, h * 0.58), 0.045, "c94f42", seg=8, rings=6, mat="plant")
        p.blade((0.12, 0.03, h * 0.62), (0.17, 0.06, h * 0.70), 0.025, LEAF, thick=0.005, mat="plant")
        return

    if kind == "star":
        _petal_ring(p, 6, 0.10, z, c1, (0.065, 0.24, 0.022), tilt=-0.10)
        _petal_ring(p, 6, 0.055, z + 0.03, c2, (0.040, 0.14, 0.020), tilt=0.35, phase=0.5)
        p.star((0, 0, z + 0.055), 0.06, 0.012, center, points=5, mat="glow")
        return

    if kind == "iris":
        _petal_ring(p, 3, 0.09, z + 0.03, c1, (0.075, 0.26, 0.028), tilt=-0.9)
        _petal_ring(p, 3, 0.10, z, c2, (0.085, 0.20, 0.025), tilt=0.35, phase=0.6)
        p.ball((0, 0, z + 0.03), 0.055, center, seg=8, rings=5, mat="glow")
        return

    if kind == "orchid":
        _petal_ring(p, 5, 0.11, z, c1, (0.075, 0.22, 0.024), tilt=-0.20)
        _petal_ring(p, 3, 0.045, z + 0.04, c2, (0.055, 0.13, 0.020), tilt=0.30, phase=0.5)
        p.box((0, 0, z + 0.04), (0.06, 0.06, 0.06), "b8a7d8", bevel=0.01, mat="cloth")
        p.ball((0, 0, z + 0.075), 0.018, GOLD, seg=6, rings=4, mat="glow")
        return

    if kind == "lotus":
        _petal_ring(p, 10, 0.16, z, c1, (0.085, 0.24, 0.025), tilt=-0.35)
        _petal_ring(p, 8, 0.10, z + 0.04, c2, (0.060, 0.17, 0.022), tilt=-0.10, phase=0.4)
        p.ball((0, 0, z + 0.05), 0.06, center, seg=9, rings=5, mat="glow")
        return

    if kind == "ice":
        _petal_ring(p, 6, 0.10, z, c1, (0.055, 0.26, 0.018), tilt=-0.25)
        _petal_ring(p, 6, 0.045, z + 0.03, c2, (0.035, 0.16, 0.016), tilt=0.35, phase=0.55)
        p.ball((0, 0, z + 0.04), 0.045, center, seg=8, rings=5, mat="glow")
        for i in range(3):
            a = TAU * i / 3 + 0.2
            p.tube((math.cos(a) * 0.04, math.sin(a) * 0.04, z - 0.10),
                   (math.cos(a) * 0.04, math.sin(a) * 0.04, z + 0.12),
                   0.008, "cfe8ff", sides=4, glow=True)
        return

    if kind == "waterlily":
        p.tube((0, 0, 0.02), (0, 0, 0.08), 0.22, LEAF, sides=12, mat="plant")
        _petal_ring(p, 8, 0.13, z, c1, (0.070, 0.21, 0.022), tilt=-0.25)
        _petal_ring(p, 6, 0.065, z + 0.03, c2, (0.050, 0.14, 0.020), tilt=0.15, phase=0.4)
        p.ball((0, 0, z + 0.04), 0.05, center, seg=8, rings=5, mat="glow")
        return

    if kind == "infinity":
        _petal_ring(p, 8, 0.13, z, c1, (0.060, 0.22, 0.022), tilt=-0.20)
        _petal_ring(p, 8, 0.07, z + 0.03, c2, (0.040, 0.14, 0.020), tilt=0.25, phase=0.45)
        p.torus((0, 0, z + 0.05), 0.045, 0.008, center, seg=14, sides=4,
                arc=math.pi * 1.6, r=rot(math.pi * 0.5, 0, 0.2), mat="glow")
        return

    if kind == "tulip":
        # four upright, slightly cupped petals
        for i in range(4):
            a = TAU * i / 4
            p.petal((math.cos(a) * 0.075, math.sin(a) * 0.075, z + 0.06),
                    (0.095, 0.22, 0.035), c1 if i % 2 else c2,
                    r=rot(-math.pi * 0.45, 0, a - math.pi * 0.5), seg=10, rings=6, mat="plant")
        p.ball((0, 0, z + 0.06), 0.05, center, seg=8, rings=5, mat="glow")
        return

    if kind == "butterfly":
        _petal_ring(p, 8, 0.14, z, c1, (0.060, 0.20, 0.022), tilt=-0.15)
        p.ball((0, 0, z + 0.03), 0.055, center, seg=8, rings=5, mat="glow")
        # a little butterfly resting on the flower
        for s in (1, -1):
            p.petal((s * 0.10, 0, z + 0.17), (0.055, 0.018, 0.075), "b8a7d8",
                    r=rot(0.25, 0, s * 0.55), seg=8, rings=5, mat="plant")
        p.tube((0, 0, z + 0.17), (0, 0, z + 0.19), 0.008, "4a4452", sides=4, mat="plant")
        return


def build():
    reset()
    for cfg in FLOWERS:
        fid = cfg[0]
        p = Piece("flower_" + fid + "_bud", default_mat="plant")
        _bud(p, cfg)
        p.build()
        p = Piece("flower_" + fid + "_bloom", default_mat="plant")
        _bloom(p, cfg)
        p.build()
    export("flowers.glb", animations=False)


if __name__ == "__main__":
    build()
