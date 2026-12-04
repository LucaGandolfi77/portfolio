"""Coral Shoals: enemies (enemies.glb), island decor (shoals.glb) and weapon / pickup models
(gear.glb). Every root object is one mesh, drawn with instancing in the game, so the
triangle budget per object is small. Front is -Y, origin at the feet.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, export, reset, rot, TAU  # noqa: E402

RNG = random.Random(7)
SIDES = (1, -1)


def scaled(x, y, z):
    from mathutils import Matrix
    m = Matrix.Identity(4)
    m[0][0], m[1][1], m[2][2] = x, y, z
    return m


def finish(p, scale=1.0, loc=(0, 0, 0)):
    obj = p.build()
    if scale != 1.0:
        obj.data.transform(scaled(scale, scale, scale))
    obj.location = loc
    return obj


def lumpy(p, centre, size, color, seed, amount=0.18, sub=2, **kw):
    """A rough rock-like blob: an icosphere with seeded noise."""
    r = random.Random(seed)
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1)
    for v in tmp.verts:
        v.co *= 1 + r.uniform(-amount, amount)
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
        v.co += Vector(centre)
    p.add(tmp, color, None, smooth=False, **kw)


# ---------------- enemies ----------------

def crab(name, shell="e2552f", claw="f07a3f", belly="f3b07a", big_claw=False, barnacles=False):
    p = Piece(name)
    p.ball((0, 0, 0.3), (0.5, 0.4, 0.24), shell, seg=10, rings=6)
    p.ball((0, -0.02, 0.22), (0.44, 0.34, 0.12), belly, seg=8, rings=4)
    for s in SIDES:
        k = 1.5 if big_claw and s < 0 else 1.0
        p.tube((s * 0.33, -0.14, 0.3), (s * 0.46, -0.34, 0.36), 0.06, claw, sides=6)
        p.ball((s * 0.5, -0.46 * k ** 0.3, 0.38), (0.13 * k, 0.16 * k, 0.1 * k), claw, seg=8, rings=5)
        p.tube((s * 0.46, -0.55 * k ** 0.5, 0.41), (s * 0.44, -0.68 * k ** 0.6, 0.42), 0.045 * k, claw, r2=0.01, sides=4, cap=False)
        p.tube((s * 0.55, -0.55 * k ** 0.5, 0.35), (s * 0.55, -0.66 * k ** 0.6, 0.34), 0.035 * k, claw, r2=0.01, sides=4, cap=False)
        p.tube((s * 0.1, -0.25, 0.45), (s * 0.12, -0.3, 0.6), 0.025, belly, sides=5, cap=False)
        p.ball((s * 0.12, -0.31, 0.64), 0.07, "ffffff", seg=7, rings=5)
        p.ball((s * 0.12, -0.37, 0.65), 0.035, "141018", seg=5, rings=3)
        for y in (-0.06, 0.07, 0.2):
            knee = (s * 0.6, y + 0.02, 0.3)
            p.tube((s * 0.36, y, 0.26), knee, 0.032, claw, sides=4, cap=False)
            p.tube(knee, (s * 0.7, y + 0.04, 0.0), 0.03, claw, r2=0.012, sides=4, cap=False)
    p.box((0, -0.39, 0.27), (0.12, 0.02, 0.03), "5a1a12")
    for i in range(3):
        a = i * 2.1
        p.ball((math.cos(a) * 0.22, math.sin(a) * 0.18, 0.5), (0.07, 0.06, 0.03), "c8402e" if not barnacles else "4a2d73", seg=6, rings=3)
    if barnacles:
        for i in range(7):
            a = i * 0.9 + 0.3
            c = (math.cos(a) * 0.3, math.sin(a) * 0.22 + 0.05, 0.48)
            p.tube(c, (c[0] * 1.1, c[1] * 1.1, 0.62), 0.06, "d9c9a3", r2=0.035, sides=6)
            p.ball((c[0] * 1.1, c[1] * 1.1, 0.62), 0.03, "6b5a4a", seg=6, rings=3)
        p.box((0.2, -0.3, 0.42), (0.18, 0.02, 0.02), "2a1838", r=rot(0, 0.6, 0.4))
    return p


def gull():
    p = Piece("gull")
    white, grey, dark = "f7f7f2", "b9c2cc", "3b3f46"
    p.ball((0, 0, 0), (0.17, 0.32, 0.15), white, seg=10, rings=6)
    p.ball((0, -0.27, 0.1), 0.12, white, seg=10, rings=6)
    p.tube((0, -0.36, 0.08), (0, -0.54, 0.04), 0.04, "f2b134", r2=0.005, sides=6)
    p.ball((0, -0.4, 0.06), (0.02, 0.03, 0.02), "e0452f", seg=5, rings=3)
    for s in SIDES:
        p.ball((s * 0.07, -0.35, 0.15), 0.022, "141018", seg=6, rings=4)
        p.blade((s * 0.1, 0.02, 0.05), (s * 0.62, 0.08, 0.1), 0.15, grey, thick=0.02, curve=0.05, segs=4)
        p.blade((s * 0.55, 0.08, 0.1), (s * 0.88, 0.18, 0.08), 0.08, dark, thick=0.015, segs=3)
        p.ball((s * 0.05, 0.08, -0.14), (0.03, 0.05, 0.02), "f2a13a", seg=5, rings=3)
    p.blade((0, 0.26, 0.02), (0, 0.46, 0.06), 0.09, grey, thick=0.015, segs=3)
    return p


def jelly(name, scale=1.0):
    p = Piece(name)
    pink, deep = "ff8fc7", "d65fa2"
    p.dome((0, 0, 0.3), (0.5, 0.5, 0.42), pink, seg=12, rings=6, cut=0.0)
    p.ball((0, 0, 0.3), (0.48, 0.48, 0.06), deep, seg=12, rings=3)
    p.ball((0, 0, 0.42), (0.22, 0.22, 0.17), "ffd1ea", seg=8, rings=4, glow=True)
    p.torus((0, 0, 0.3), 0.48, 0.045, "ffb3dc", seg=12, sides=3)
    for k in range(6):
        a = k / 6 * TAU
        x, y = math.cos(a) * 0.28, math.sin(a) * 0.28
        p.blade((x, y, 0.28), (x * 1.2, y * 1.2, -0.12), 0.05, deep, thick=0.015, curve=0.06, segs=3)
    for s in SIDES:
        p.ball((s * 0.15, -0.33, 0.6), (0.06, 0.05, 0.08), "2a1030", seg=6, rings=4, r=rot(-0.7, 0, 0))
        p.ball((s * 0.135, -0.36, 0.63), 0.018, "ffffff", seg=5, rings=3, glow=True)
        p.ball((s * 0.26, -0.33, 0.5), (0.05, 0.03, 0.03), "ff5fa0", seg=5, rings=3)
    return p, scale


def enemies():
    reset()
    finish(crab("crab"))
    finish(gull())
    j, _ = jelly("jelly")
    finish(j, 1.05)
    j, _ = jelly("jellet")
    finish(j, 0.55)
    finish(crab("brute", shell="5b3a8c", claw="7f55b8", belly="c9b3e6", big_claw=True, barnacles=True), 2.25)
    export("enemies.glb")


# ---------------- decor ----------------

def palm(name, height=2.6, leaves=8, lean=0.35, seed=1):
    r = random.Random(seed)
    p = Piece(name)
    segs = 6
    pts = [Vector((lean * (i / segs) ** 2, 0, height * i / segs)) for i in range(segs + 1)]
    for i in range(segs):
        p.tube(pts[i], pts[i + 1] + Vector((0, 0, 0.04)), 0.13 - i * 0.012, "9a6b3f" if i % 2 else "86592f", r2=0.12 - i * 0.012, sides=7)
        p.torus(pts[i + 1], 0.12 - i * 0.012, 0.02, "6f4a28", seg=8, sides=3)
    top = pts[-1]
    for k in range(leaves):
        a = k / leaves * TAU + r.uniform(-0.2, 0.2)
        L = r.uniform(1.0, 1.35)
        tip = top + Vector((math.cos(a) * L, math.sin(a) * L, -r.uniform(0.35, 0.6)))
        p.blade(top + Vector((0, 0, 0.05)), tip, 0.2, "3f9b4b" if k % 2 else "52b55a", thick=0.02, curve=0.35, segs=5)
    for k in range(3):
        a = k * 2.1
        p.ball(top + Vector((math.cos(a) * 0.12, math.sin(a) * 0.12, -0.1)), 0.09, "6b4a2b", seg=8, rings=5)
    return p


def coral_branch(p, base, height, color, seed):
    r = random.Random(seed)
    for k in range(5):
        a = k / 5 * TAU + r.uniform(-0.3, 0.3)
        h = height * r.uniform(0.6, 1.0)
        mid = Vector(base) + Vector((math.cos(a) * 0.12, math.sin(a) * 0.12, h * 0.55))
        tip = mid + Vector((math.cos(a) * 0.15, math.sin(a) * 0.15, h * 0.45))
        p.tube(base, mid, 0.06, color, r2=0.045, sides=6)
        p.tube(mid, tip, 0.045, color, r2=0.025, sides=6)
        p.ball(tip, 0.035, "ffe0c0", seg=6, rings=4)


def decor():
    reset()
    finish(palm("palm_a", 2.7, 8, 0.45, seed=1))
    finish(palm("palm_b", 2.0, 6, 0.2, seed=2))
    p = Piece("rock_a")
    lumpy(p, (0, 0, 0.22), (0.7, 0.55, 0.42), "8d8a80", 3)
    lumpy(p, (0.5, 0.25, 0.12), (0.32, 0.28, 0.22), "a29e92", 4)
    finish(p)
    p = Piece("rock_b")
    lumpy(p, (0, 0, 0.35), (0.5, 0.45, 0.6), "7d7a72", 5, amount=0.22)
    p.dome((0, 0, 0.62), (0.32, 0.28, 0.14), "5fae58", seg=8, rings=4)  # moss cap
    finish(p)
    p = Piece("coral_a")
    coral_branch(p, (0, 0, 0), 0.75, "ff7a8a", 11)
    coral_branch(p, (0.3, 0.1, 0), 0.5, "ffa24c", 12)
    finish(p)
    p = Piece("coral_b")
    p.dome((0, 0, 0), (0.42, 0.38, 0.36), "e0b04a", seg=12, rings=6)
    for k in range(6):
        p.torus((0, 0, 0.05 + k * 0.05), 0.4 - k * 0.055, 0.02, "c98f2e", seg=14, sides=3)
    p.blade((0.35, 0.1, 0.0), (0.55, 0.2, 0.7), 0.25, "9b5de5", thick=0.015, segs=4)
    finish(p)
    p = Piece("wreck")
    wood, dark = "7a5230", "5a3a20"
    for i, (x, a) in enumerate(((0, 0.3), (0.3, -0.2), (-0.35, 0.6))):
        p.box((x, i * 0.3 - 0.2, 0.06), (1.5 - i * 0.3, 0.26, 0.08), wood if i % 2 else dark, bevel=0.01, r=rot(0, 0.05 * i, a))
    p.tube((0.5, 0.3, 0.0), (0.62, 0.35, 1.2), 0.08, dark, r2=0.06, sides=7)
    p.box((0.62, 0.35, 1.0), (0.7, 0.05, 0.05), dark)
    p.blade((0.62, 0.38, 0.98), (0.95, 0.5, 0.35), 0.28, "efe3c8", thick=0.01, curve=0.12, segs=4)
    finish(p)
    p = Piece("barrel")
    p.tube((0, 0, 0), (0, 0, 0.62), 0.24, "8a5a2b", sides=12)
    p.ball((0, 0, 0.31), (0.27, 0.27, 0.27), "8a5a2b", seg=12, rings=6)
    for z in (0.12, 0.5):
        p.torus((0, 0, z), 0.265, 0.02, "3d3d3d", seg=14, sides=4)
    finish(p)
    p = Piece("chest")
    p.box((0, 0, 0.18), (0.6, 0.4, 0.34), "8a5a2b", bevel=0.02)
    p.tube((-0.3, 0, 0.36), (0.3, 0, 0.36), 0.2, "9a6a3a", sides=10)
    for x in (-0.22, 0.22):
        p.box((x, 0, 0.3), (0.06, 0.42, 0.46), "f2c14e", bevel=0.01)
    p.box((0, -0.21, 0.32), (0.08, 0.04, 0.1), "f2c14e")
    finish(p)
    p = Piece("starfish")
    for k in range(5):
        a = k / 5 * TAU
        p.blade((0, 0, 0.04), (math.cos(a) * 0.32, math.sin(a) * 0.32, 0.03), 0.09, "ff8a3d", thick=0.035, segs=3)
    p.ball((0, 0, 0.05), (0.09, 0.09, 0.04), "ffb070", seg=8, rings=4)
    finish(p)
    p = Piece("shells")
    for k in range(4):
        a = k * 1.6
        c = (math.cos(a) * 0.18, math.sin(a) * 0.15, 0.0)
        p.dome(c, (0.1, 0.12, 0.07), "ffd7cf" if k % 2 else "f6efe0", seg=8, rings=4)
        p.tube((c[0], c[1], 0.0), (c[0] + 0.05, c[1] + 0.05, 0.14), 0.045, "e8c0a8", r2=0.0, sides=6)
    finish(p)
    export("shoals.glb")


# ---------------- gear and pickups ----------------

def gear():
    reset()
    p = Piece("anchor")
    iron, gold = "4a5568", "f2c14e"
    p.tube((0, 0, 0.1), (0, 0, 0.95), 0.07, iron, sides=8)
    p.torus((0, 0, 1.06), 0.12, 0.035, gold, seg=12, sides=5, r=rot(math.pi / 2, 0, 0))
    p.tube((-0.28, 0, 0.82), (0.28, 0, 0.82), 0.05, iron, sides=6)
    for s in SIDES:
        p.ball((s * 0.3, 0, 0.82), 0.065, gold, seg=6, rings=4)
    p.torus((0, 0, 0.42), 0.36, 0.065, iron, seg=12, sides=6, arc=math.pi, r=rot(-math.pi / 2, 0, 0) @ rot(0, 0, math.pi))
    for s in SIDES:
        p.tube((s * 0.36, 0, 0.42), (s * 0.44, 0, 0.62), 0.11, gold, r2=0.0, sides=4)
    p.ball((0, 0, 0.08), 0.09, iron, seg=8, rings=5)
    finish(p)
    p = Piece("cannonball")
    p.ball((0, 0, 0), 0.3, "23272e", seg=12, rings=8)
    p.ball((-0.1, -0.1, 0.12), 0.08, "6b7380", seg=6, rings=4)
    p.tube((0, 0, 0.26), (0.05, 0, 0.42), 0.03, "8a5a2b", sides=5)
    p.ball((0.06, 0, 0.45), 0.05, "ffb030", seg=6, rings=4, glow=True)
    finish(p)
    p = Piece("shot")
    p.ball((0, 0, 0), 0.15, "ffd25a", seg=8, rings=6, glow=True)
    finish(p)
    p = Piece("bolt")
    p.ball((0, 0, 0), (0.12, 0.38, 0.12), "9ff3ff", seg=6, rings=4, glow=True)
    p.ball((0, 0, 0), (0.06, 0.5, 0.06), "ffffff", seg=6, rings=4, glow=True)
    finish(p)
    for name, color, s in (("gem", "4ff0d8", 1.0), ("gem_big", "5fa8ff", 1.25), ("gem_gold", "ffc94a", 1.7)):
        p = Piece(name)
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=0.17, radius2=0.0, depth=0.3)
        bmesh.ops.translate(tmp, vec=(0, 0, 0.15), verts=tmp.verts)
        p.add(tmp, color, smooth=False)
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=0.0, radius2=0.17, depth=0.18)
        bmesh.ops.translate(tmp, vec=(0, 0, -0.09), verts=tmp.verts)
        p.add(tmp, color, smooth=False)
        finish(p, s)
    p = Piece("crescent")  # the arc opens backwards: its bulge leads (-Y)
    p.torus((0, 0.45, 0), 0.8, 0.12, "6fe0ff", seg=14, sides=4, arc=2.2, r=rot(0, 0, -math.pi / 2 - 1.1), glow=True)
    p.torus((0, 0.45, 0.02), 0.84, 0.05, "ffffff", seg=14, sides=3, arc=1.8, r=rot(0, 0, -math.pi / 2 - 0.9), glow=True)
    finish(p)
    p = Piece("pan")
    p.tube((0, 0, -0.05), (0, 0, 0.05), 0.4, "3d434c", sides=12)
    p.tube((0, 0, 0.052), (0, 0, 0.065), 0.31, "7b8492", sides=12)
    p.tube((0.35, 0, 0), (0.8, 0, 0), 0.07, "8a5a2b", sides=6)
    finish(p)
    p = Piece("harpoon")
    p.tube((0, 0.55, 0), (0, -0.35, 0), 0.05, "8a5a2b", sides=6)
    p.tube((0, -0.3, 0), (0, -0.7, 0), 0.13, "d5dde8", r2=0.0, sides=4, glow=True)
    for s in SIDES:
        p.blade((0, 0.35, 0), (s * 0.2, 0.62, 0), 0.07, "f4fbff", thick=0.01, segs=3)
    finish(p)
    p = Piece("turret")
    p.tube((0, 0, 0), (0, 0, 0.2), 0.36, "8a5a2b", r2=0.3, sides=10)
    p.torus((0, 0, 0.1), 0.34, 0.025, "3d3d3d", seg=14, sides=4)
    p.ball((0, 0, 0.36), 0.22, "4a5568", seg=10, rings=7)
    p.tube((0, 0, 0.4), (0, -0.55, 0.44), 0.11, "2e3440", r2=0.09, sides=8)
    p.torus((0, -0.54, 0.44), 0.1, 0.03, "f2c14e", seg=10, sides=4, r=rot(math.pi / 2, 0, 0))
    finish(p)
    p = Piece("phantom")
    p.tube((0, 0, 0.75), (0, 0, 0.1), 0.16, "8ff0dd", r2=0.28, sides=10)
    p.ball((0, 0, 0.95), 0.24, "c9fff2", seg=10, rings=7)
    for s in SIDES:
        p.ball((s * 0.09, -0.22, 0.97), (0.045, 0.02, 0.06), "17303a", seg=6, rings=4)
    p.ball((0, 0, 1.13), (0.3, 0.3, 0.07), "3b6b74", seg=10, rings=4)
    p.dome((0, 0, 1.15), (0.19, 0.19, 0.15), "3b6b74", seg=10, rings=5)
    p.blade((0.3, -0.05, 0.55), (0.45, -0.65, 0.75), 0.07, "eaffff", thick=0.015, curve=0.08, segs=4)
    finish(p)
    p = Piece("stew")
    p.tube((0, 0, 0), (0, 0, 0.2), 0.18, "8a5a2b", r2=0.28, sides=10)
    p.ball((0, 0, 0.2), (0.25, 0.25, 0.07), "d9762e", seg=10, rings=5)
    for k in range(3):
        a = k * 2.1
        p.ball((math.cos(a) * 0.11, math.sin(a) * 0.11, 0.26), 0.055, "f2d38a" if k else "7fae4a", seg=6, rings=4)
    finish(p)
    p = Piece("mine")
    p.ball((0, 0, 0.18), 0.22, "2b2f38", seg=10, rings=7)
    for k in range(6):
        a = k / 6 * TAU
        p.tube((math.cos(a) * 0.18, math.sin(a) * 0.18, 0.18), (math.cos(a) * 0.33, math.sin(a) * 0.33, 0.18), 0.045, "6b7380", r2=0.01, sides=5)
    p.ball((0, 0, 0.42), 0.06, "ff5a3a", seg=6, rings=4, glow=True)
    finish(p)
    p = Piece("wisp")
    p.ball((0, 0, 0), 0.24, "9ff3e0", seg=10, rings=7, glow=True)
    p.tube((0, 0, 0.1), (0.06, 0, 0.55), 0.17, "7b6cd9", r2=0.0, sides=8, glow=True)
    for s in SIDES:
        p.ball((s * 0.08, -0.22, 0.03), 0.04, "17122b", seg=6, rings=4)
    finish(p)
    export("gear.glb")


enemies()
decor()
gear()
