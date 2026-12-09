"""Builds turrets/*.glb: turret_flak (1 barrel), turret_twin, turret_triple (400mm Steam-Rail), tesla_coil, gatling.
Origin = the pivot on the mount; barrels point +Z and live in a child empty `barrels` that the game pitches.
Run: blender -b --factory-startup -P games/aether-dreadnoughts/blender/build_turrets.py -- <out dir>
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import Piece, empty, root, export, reset, out_dir, TAU
import math


def gun_turret(name, barrels, size, length):
    r = root(name)
    b = Piece(name + "_base")
    b.cyl((0, 0, 0), (0, size * 0.42, 0), size * 0.62, "iron", 12)
    b.cyl((0, size * 0.42, 0), (0, size * 0.5, 0), size * 0.66, "brass", 12)
    b.box((0, size * 0.78, size * 0.1), (size * (0.5 + 0.28 * barrels), size * 0.5, size * 0.95), "iron", taper=0.8)
    b.box((0, size * 1.06, size * 0.1), (size * (0.54 + 0.28 * barrels), size * 0.06, size * 0.99), "brass", taper=0.8)
    b.cyl((0, size * 0.5, -size * 0.45), (0, size * 0.62, -size * 0.45), size * 0.1, "glow", 6)
    b.build(parent=r, name="base")
    pivot = empty("barrels", (0, size * 0.8, size * 0.55), r)
    g = Piece(name + "_gun")
    for k in range(barrels):
        x = (k - (barrels - 1) / 2) * size * 0.34
        g.cyl((x, 0, 0), (x, 0, length), size * 0.085, "iron", 8, size * 0.075)
        g.cyl((x, 0, length * 0.55), (x, 0, length * 0.66), size * 0.12, "brass", 8)
        g.cyl((x, 0, length), (x, 0, length + size * 0.12), size * 0.1, "brass", 8, size * 0.09)
    g.box((0, 0, 0), (size * (0.3 + 0.3 * barrels), size * 0.34, size * 0.4), "brass")
    g.build(parent=pivot, name="barrels_mesh")
    return r


def tesla_coil():
    r = root("tesla_coil")
    p = Piece("tesla_base")
    p.cyl((0, 0, 0), (0, 1.0, 0), 3.2, "iron", 12)
    p.cyl((0, 1.0, 0), (0, 9.0, 0), 1.2, "copper", 10, 0.8)
    for i in range(5):
        y = 2.0 + i * 1.4
        p.torus((0, y, 0), 1.9 - i * 0.22, 0.22, "copper" if i % 2 else "brass", axis=(0, 1, 0), segs=16, sides=5)
    p.ellipsoid((0, 10.2, 0), (1.9, 1.5, 1.9), "brass", lat=7, lon=12)
    p.ellipsoid((0, 10.2, 0), (1.2, 1.0, 1.2), "glow", lat=6, lon=10)
    for k in range(4):
        a = k / 4 * TAU
        p.cyl((math.cos(a) * 3.0, 1.0, math.sin(a) * 3.0), (math.cos(a) * 0.9, 8.2, math.sin(a) * 0.9), 0.14, "verdigris", 5)
    p.build(parent=r, name="coil")
    empty("arc_tip", (0, 11.9, 0), r)
    return r


def gatling():
    r = root("gatling")
    p = Piece("gat_base")
    p.cyl((0, 0, 0), (0, 1.4, 0), 1.3, "iron", 10)
    p.build(parent=r, name="base")
    piv = empty("barrels", (0, 1.8, 0.4), r)
    g = Piece("gat_gun")
    g.box((0, 0, 0), (1.6, 1.4, 2.0), "brass")
    for k in range(6):
        a = k / 6 * TAU
        g.cyl((math.cos(a) * 0.45, math.sin(a) * 0.45, 0.8), (math.cos(a) * 0.45, math.sin(a) * 0.45, 4.2), 0.16, "iron", 6)
    g.torus((0, 0, 3.2), 0.6, 0.12, "brass", axis=(0, 0, 1), segs=10, sides=4)
    g.build(parent=piv, name="barrels_mesh")
    return r


reset()
out = os.path.join(out_dir(), "turrets")
for name, fn in (("turret_flak", lambda: gun_turret("turret_flak", 1, 3.0, 6.0)), ("turret_twin", lambda: gun_turret("turret_twin", 2, 4.4, 9.0)),
                 ("turret_triple", lambda: gun_turret("turret_triple", 3, 7.0, 16.0)), ("tesla_coil", tesla_coil), ("gatling", gatling)):
    reset()
    fn()
    export(out, name + ".glb")
    print("built", name)
