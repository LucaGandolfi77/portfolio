"""Builds turrets/*.glb: turret_flak (1 barrel), turret_twin, turret_triple (400mm Steam-Rail), tesla_coil, gatling,
and the naval mounts turret_n1 (5-inch single), turret_n2 (6-inch twin), turret_n3 (8-inch triple), turret_n4 (16-inch triple).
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
    # rotating barbette skirt and roller ring
    b.cyl((0, 0, 0), (0, size * 0.42, 0), size * 0.62, "iron", 18, size * 0.6)
    b.torus((0, size * 0.1, 0), size * 0.62, size * 0.05, "brass", axis=(0, 1, 0), segs=20, sides=4)
    b.cyl((0, size * 0.42, 0), (0, size * 0.5, 0), size * 0.68, "brass", 18, size * 0.64)
    # armoured house: sloped front, chamfered roof, side plates with rivets
    wd = size * (0.5 + 0.28 * barrels)
    b.box((0, size * 0.78, size * 0.1), (wd, size * 0.5, size * 0.95), "iron", taper=0.8)
    b.box((0, size * 1.04, size * 0.08), (wd * 0.92, size * 0.08, size * 0.82), "iron", taper=0.82)
    b.box((0, size * 1.1, size * 0.1), (wd * 0.96, size * 0.05, size * 0.96), "brass", taper=0.8)
    for sd in (-1, 1):
        b.box((sd * wd * 0.505, size * 0.78, size * 0.08), (size * 0.05, size * 0.4, size * 0.7), "brass")
        for i in range(4):
            for dy in (-1, 1):
                b.box((sd * wd * 0.53, size * 0.78 + dy * size * 0.17, size * (-0.2 + i * 0.2)), (size * 0.05, size * 0.05, size * 0.05), "brass")
    # sighting hood, rangefinder, roof hatch, vent
    b.box((0, size * 1.22, -size * 0.12), (size * 0.34, size * 0.18, size * 0.3), "iron")
    b.box((0, size * 1.24, -size * 0.12 + size * 0.16), (size * 0.24, size * 0.05, size * 0.02), "lamp")
    b.cyl((-wd * 0.52, size * 1.18, -size * 0.28), (wd * 0.52, size * 1.18, -size * 0.28), size * 0.04, "brass", 6)
    for sd in (-1, 1):
        b.ellipsoid((sd * wd * 0.54, size * 1.18, -size * 0.28), (size * 0.07, size * 0.07, size * 0.07), "glass", lat=4, lon=6)
    b.cyl((wd * 0.25, size * 1.1, -size * 0.3), (wd * 0.25, size * 1.18, -size * 0.3), size * 0.1, "brass", 8)
    b.cyl((-wd * 0.3, size * 1.1, -size * 0.35), (-wd * 0.3, size * 1.3, -size * 0.35), size * 0.045, "iron", 6, size * 0.06)
    b.cyl((0, size * 0.5, -size * 0.45), (0, size * 0.62, -size * 0.45), size * 0.1, "glow", 6)
    b.build(parent=r, name="base")
    pivot = empty("barrels", (0, size * 0.8, size * 0.55), r)
    g = Piece(name + "_gun")
    for k in range(barrels):
        x = (k - (barrels - 1) / 2) * size * 0.34
        g.cyl((x, 0, 0), (x, 0, length), size * 0.085, "iron", 12, size * 0.072)
        g.cyl((x, 0, length * 0.12), (x, 0, length * 0.28), size * 0.115, "brass", 12)
        g.cyl((x, 0, length * 0.55), (x, 0, length * 0.66), size * 0.12, "brass", 12)
        g.cyl((x, 0, length * 0.8), (x, 0, length * 0.84), size * 0.095, "brass", 12)
        g.cyl((x, 0, length * 0.96), (x, 0, length + size * 0.16), size * 0.115, "brass", 10, size * 0.1)
        g.cyl((x, 0, length + size * 0.16), (x, 0, length + size * 0.17), size * 0.05, "iron", 8)
    for sd in (-1, 1):
        g.cyl((sd * size * (0.15 + 0.17 * barrels), 0, size * 0.05), (sd * size * (0.27 + 0.17 * barrels), 0, size * 0.05), size * 0.17, "brass", 10)
    g.box((0, 0, 0), (size * (0.3 + 0.3 * barrels), size * 0.34, size * 0.4), "brass")
    g.box((0, size * 0.18, -size * 0.1), (size * (0.2 + 0.3 * barrels), size * 0.05, size * 0.2), "iron")
    g.build(parent=pivot, name="barrels_mesh")
    return r


def tesla_coil():
    r = root("tesla_coil")
    p = Piece("tesla_base")
    p.cyl((0, 0, 0), (0, 1.0, 0), 3.2, "iron", 18)
    p.cyl((0, 1.0, 0), (0, 9.0, 0), 1.2, "copper", 10, 0.8)
    for i in range(8):
        y = 1.8 + i * 0.95
        p.torus((0, y, 0), 1.95 - i * 0.14, 0.2, "copper" if i % 2 else "brass", axis=(0, 1, 0), segs=22, sides=5)
    p.cyl((0, 0.9, 0), (0, 1.5, 0), 3.5, "brass", 18, 3.3)
    for k in range(6):
        a = k / 6 * TAU
        p.cyl((math.cos(a) * 3.0, 1.0, math.sin(a) * 3.0), (math.cos(a) * 3.3, 0.2, math.sin(a) * 3.3), 0.22, "iron", 5)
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


def naval_turret(name, barrels, size, length, open_shield=False):
    """A 1940s gun mount: round barbette ring, sloped armoured house, roof hatches, rangefinder ears, trunnioned barrels.
    Origin = deck pivot; barrels point +Z and live in the child empty `barrels`."""
    r = root(name)
    b = Piece(name + "_base")
    wd = size * (0.95 + 0.48 * barrels) if not open_shield else size * 1.3
    b.cyl((0, 0, 0), (0, size * 0.28, 0), size * 0.95, "navydark", 18)
    b.cyl((0, size * 0.27, 0), (0, size * 0.34, 0), size * 1.0, "gunmetal", 18)
    if open_shield:
        b.box((0, size * 0.78, size * 0.02), (wd, size * 0.9, size * 0.28), "navy", taper=0.9)          # gun shield
        b.box((0, size * 0.62, -size * 0.28), (wd * 0.8, size * 0.5, size * 0.6), "navydark")
    else:
        b.box((0, size * 0.78, -size * 0.1), (wd, size * 0.85, size * 1.7), "navy", taper=0.78)
        b.box((0, size * 1.24, -size * 0.12), (wd * 0.94, size * 0.1, size * 1.55), "navydark", taper=0.8)
        for sd in (-1, 1):
            b.box((sd * wd * 0.5, size * 0.78, -size * 0.1), (size * 0.05, size * 0.5, size * 1.2), "gunmetal")
        b.cyl((-wd * 0.62, size * 0.98, -size * 0.55), (wd * 0.62, size * 0.98, -size * 0.55), size * 0.07, "gunmetal", 6)    # rangefinder
        for sd in (-1, 1):
            b.ellipsoid((sd * wd * 0.66, size * 0.98, -size * 0.55), (size * 0.1, size * 0.1, size * 0.1), "glass", lat=4, lon=6)
        b.box((wd * 0.2, size * 1.34, -size * 0.5), (size * 0.34, size * 0.1, size * 0.34), "gunmetal")
    b.build(parent=r, name="base")
    pivot = empty("barrels", (0, size * 0.85, size * 0.62), r)
    g = Piece(name + "_gun")
    sp = size * (0.52 if barrels > 1 else 0)
    for k in range(barrels):
        x = (k - (barrels - 1) / 2) * sp
        g.cyl((x, 0, -size * 0.2), (x, 0, size * 0.45), size * 0.2, "navydark", 10, size * 0.17)        # mantlet sleeve
        g.cyl((x, 0, size * 0.2), (x, 0, length), size * 0.105, "gunmetal", 10, size * 0.075)
        g.cyl((x, 0, length * 0.55), (x, 0, length * 0.6), size * 0.12, "gunmetal", 10)
        g.cyl((x, 0, length * 0.97), (x, 0, length * 1.03), size * 0.085, "gunmetal", 8)
    g.box((0, 0, 0), (sp * (barrels - 1) + size * 0.62, size * 0.36, size * 0.5), "navydark")
    g.build(parent=pivot, name="barrels_mesh")
    return r


reset()
out = os.path.join(out_dir(), "turrets")
for name, fn in (("turret_flak", lambda: gun_turret("turret_flak", 1, 3.0, 6.0)), ("turret_twin", lambda: gun_turret("turret_twin", 2, 4.4, 9.0)),
                 ("turret_triple", lambda: gun_turret("turret_triple", 3, 7.0, 16.0)), ("turret_quad", lambda: gun_turret("turret_quad", 4, 8.5, 19.0)), ("tesla_coil", tesla_coil), ("gatling", gatling),
                 ("turret_n1", lambda: naval_turret("turret_n1", 1, 2.4, 6.0, True)), ("turret_n2", lambda: naval_turret("turret_n2", 2, 3.4, 8.8)),
                 ("turret_n3", lambda: naval_turret("turret_n3", 3, 4.8, 12.5)), ("turret_n4", lambda: naval_turret("turret_n4", 3, 7.2, 19.0))):
    reset()
    fn()
    export(out, name + ".glb")
    print("built", name)
