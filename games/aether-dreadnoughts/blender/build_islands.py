"""Builds islands/island_{a,b,c}.glb: floating mineral rocks. Unit size: radius 1, plateau at y = 0, tip at y = -1
(the game scales x/z by the island radius and y by its thickness). Run:
blender -b --factory-startup -P games/aether-dreadnoughts/blender/build_islands.py -- <out dir>
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import Piece, root, export, reset, out_dir, TAU


def island(name, seed, lumps, crystals):
    rnd = random.Random(seed)
    r = root(name)
    p = Piece(name + "_rock")
    rings = 7
    seg = 16
    verts, faces = [], []
    phase = [rnd.uniform(0, TAU) for _ in range(3)]
    for i in range(rings):
        t = i / (rings - 1)                       # 0 top rim .. 1 tip
        radius = (1.0 - t ** 1.35) * (0.92 + 0.12 * math.sin(t * 9 + phase[0]))
        y = -t ** 0.9
        for j in range(seg):
            a = j / seg * TAU
            wob = 1 + 0.16 * math.sin(a * 3 + phase[1] + t * 4) + 0.1 * math.sin(a * 5 + phase[2]) + rnd.uniform(-0.05, 0.05)
            wob *= 1 + 0.1 * lumps * math.sin(a * 2 + t * 7)
            rr = max(radius, 0.02) * wob
            verts.append((math.cos(a) * rr, y + rnd.uniform(-0.03, 0.03), math.sin(a) * rr))
    for i in range(rings - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    # plateau
    c = len(verts)
    verts.append((0, 0.04, 0))
    for j in range(seg):
        faces.append((c, (j + 1) % seg, j))
    p._emit("rock", verts, faces, False)
    # grass cap: a flattened disc and tufts
    g = Piece(name + "_cap")
    cap = []
    for j in range(seg):
        a = j / seg * TAU
        wob = 1 + 0.16 * math.sin(a * 3 + phase[1]) + 0.1 * math.sin(a * 5 + phase[2])
        cap.append((math.cos(a) * 0.93 * wob, 0.0, math.sin(a) * 0.93 * wob))
    cv = [(0, 0.07, 0)] + [(x, 0.02, z) for x, y, z in cap]
    cf = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
    p._emit("grass", cv, [tuple(reversed(f)) for f in cf], False)
    # crystals (glowing Aether) and ore veins
    for k in range(crystals):
        a = rnd.uniform(0, TAU)
        d = rnd.uniform(0.15, 0.7)
        x, z = math.cos(a) * d, math.sin(a) * d
        h = rnd.uniform(0.12, 0.3)
        tilt = (rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1))
        p.cyl((x, 0.02, z), (x + tilt[0], h, z + tilt[1]), 0.045, "glow", 5, 0.005)
    for k in range(5 + lumps):
        a = rnd.uniform(0, TAU)
        d = rnd.uniform(0.2, 0.85)
        p.box((math.cos(a) * d, 0.04, math.sin(a) * d), (0.09, 0.07, 0.09), "rock", turn=a)
        p.box((math.cos(a + 1) * d * 0.9, 0.05, math.sin(a + 1) * d * 0.9), (0.05, 0.06, 0.05), "ore")
    # hanging ore stalactites on the underside
    for k in range(3):
        a = rnd.uniform(0, TAU)
        d = rnd.uniform(0.1, 0.4)
        p.cyl((math.cos(a) * d, -0.45, math.sin(a) * d), (math.cos(a) * d * 0.8, -rnd.uniform(0.8, 1.05), math.sin(a) * d * 0.8), 0.05, "ore", 5, 0.01)
    p.build(parent=r, name="rock")
    return r


reset()
out = os.path.join(out_dir(), "islands")
for name, seed, lumps, cr in (("island_a", 3, 1, 5), ("island_b", 11, 2, 3), ("island_c", 29, 0, 7)):
    reset()
    island(name, seed, lumps, cr)
    export(out, name + ".glb")
    print("built", name)
