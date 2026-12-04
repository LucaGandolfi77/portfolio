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
from mathutils import Matrix, Vector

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


# ---------------- islands 2-5: enemies ----------------

def biped(name, skin, cloth, trim, scale=1.0, eyes="141018", glow_eyes=False, weapon=None, hat=None, horns=None):
    """A squat low-poly soldier shared by skeletons, automatons and gunners."""
    p = Piece(name)
    for s in SIDES:
        p.tube((s * 0.12, 0, 0.3), (s * 0.15, -0.02, 0.0), 0.06, trim, sides=5, cap=False)
        p.ball((s * 0.15, -0.06, 0.04), (0.08, 0.12, 0.05), trim, seg=6, rings=3)
        p.tube((s * 0.2, 0, 0.55), (s * 0.34, -0.14, 0.36), 0.05, skin, sides=5, cap=False)
        p.ball((s * 0.34, -0.15, 0.35), 0.065, skin, seg=6, rings=4)
    p.tube((0, 0, 0.26), (0, 0, 0.6), 0.2, cloth, r2=0.16, sides=8)
    p.torus((0, 0, 0.34), 0.2, 0.03, trim, seg=10, sides=3)
    p.ball((0, 0, 0.8), (0.24, 0.22, 0.22), skin, seg=10, rings=7)
    for s in SIDES:
        p.ball((s * 0.09, -0.2, 0.82), (0.055, 0.03, 0.065), eyes, seg=6, rings=4, glow=glow_eyes)
    p.box((0, -0.21, 0.71), (0.13, 0.02, 0.025), "2a1a22")
    if hat:
        p.ball((0, 0, 0.99), (0.3, 0.27, 0.05), hat, seg=10, rings=4)
        p.dome((0, 0, 0.99), (0.18, 0.17, 0.15), hat, seg=8, rings=5)
    if horns:
        for s in SIDES:
            p.tube((s * 0.18, 0, 0.93), (s * 0.34, 0, 1.16), 0.07, horns, r2=0.0, sides=5)
    if weapon == "sword":
        p.blade((0.34, -0.2, 0.36), (0.38, -0.66, 0.56), 0.05, "c9d2dc", thick=0.012, curve=0.05, segs=3)
    if weapon == "cannon":
        p.tube((0, -0.1, 0.46), (0, -0.62, 0.46), 0.13, "2e3440", r2=0.11, sides=8)
        p.torus((0, -0.6, 0.46), 0.12, 0.03, "f2c14e", seg=8, sides=3, r=rot(math.pi / 2, 0, 0))
    return finish(p, scale)


def wraith():
    p = Piece("wraith")
    p.ball((0, 0, 0.08), (0.2, 0.2, 0.23), "9ff3e0", seg=10, rings=6, glow=True)
    p.tube((0, 0.05, 0.02), (0, 0.25, -0.38), 0.15, "5fbfb0", r2=0.0, sides=8)
    p.box((0, 0, 0.34), (0.28, 0.28, 0.05), "3d4a44")
    p.torus((0, 0, 0.42), 0.07, 0.02, "3d4a44", seg=8, sides=3, r=rot(math.pi / 2, 0, 0))
    for s in SIDES:
        p.ball((s * 0.08, -0.19, 0.1), (0.045, 0.02, 0.06), "14302c", seg=6, rings=4)
    finish(p)


def eel():
    p = Piece("eel")
    pts = [(math.sin(i * 1.5) * 0.13, -0.4 + i * 0.17, 0.14 + (0.1 if i == 0 else 0)) for i in range(6)]
    for i in range(5):
        p.tube(pts[i], pts[i + 1], 0.13 - i * 0.02, "e0482a" if i % 2 else "ff7a2a", r2=0.11 - i * 0.02, sides=6, cap=False)
    p.ball((pts[0][0], -0.44, 0.25), (0.16, 0.2, 0.14), "e0482a", seg=8, rings=5)
    p.blade((0, -0.3, 0.32), (0, 0.3, 0.3), 0.04, "ffd25a", thick=0.05, segs=3)
    for s in SIDES:
        p.ball((s * 0.09, -0.58, 0.3), 0.04, "ffe27a", seg=6, rings=4, glow=True)
    finish(p)


def imp():
    p = Piece("imp")
    p.ball((0, 0, 0.1), (0.22, 0.2, 0.24), "d93a1f", seg=10, rings=6)
    p.tube((0, 0, 0.28), (0, 0.04, 0.62), 0.17, "ff9a1f", r2=0.0, sides=7, glow=True)
    for s in SIDES:
        p.tube((s * 0.14, 0, 0.26), (s * 0.28, 0, 0.45), 0.055, "3a1a14", r2=0.0, sides=5)
        p.ball((s * 0.08, -0.19, 0.16), 0.045, "ffe27a", seg=6, rings=4, glow=True)
        p.blade((s * 0.18, 0.08, 0.14), (s * 0.55, 0.18, 0.28), 0.11, "8a1f14", thick=0.015, segs=3)
    p.tube((0, 0.12, -0.05), (0, 0.4, -0.2), 0.04, "8a1f14", r2=0.0, sides=5)
    finish(p)


def walrus():
    p = Piece("walrus")
    p.ball((0, 0.06, 0.28), (0.45, 0.55, 0.3), "8a6e5a", seg=10, rings=6)
    p.ball((0, -0.3, 0.46), (0.28, 0.25, 0.25), "9c8068", seg=10, rings=6)
    p.ball((0, -0.52, 0.4), (0.22, 0.12, 0.12), "c4a890", seg=8, rings=5)
    for s in SIDES:
        p.tube((s * 0.09, -0.55, 0.36), (s * 0.13, -0.62, 0.05), 0.045, "f6f1e0", r2=0.008, sides=5)
        p.ball((s * 0.12, -0.5, 0.55), 0.04, "141018", seg=5, rings=3)
        p.ball((s * 0.42, -0.1, 0.07), (0.22, 0.13, 0.07), "6e5646", seg=7, rings=4)
    p.ball((0, 0.62, 0.12), (0.3, 0.14, 0.07), "6e5646", seg=7, rings=4)
    p.dome((0, 0.12, 0.5), (0.28, 0.3, 0.12), "eaf6ff", seg=8, rings=4)
    finish(p)


def sprite():
    p = Piece("sprite")
    for a, b in (((0, 0, 0.32), "9fe0ff"), ((0, 0, -0.28), "6fb8e8")):
        p.tube((0, 0, 0.02), a, 0.18, b, r2=0.0, sides=6, smooth=False)
    for k in range(6):
        a = k / 6 * TAU
        p.tube((math.cos(a) * 0.14, math.sin(a) * 0.14, 0.02), (math.cos(a) * 0.38, math.sin(a) * 0.38, 0.06), 0.04, "eaffff", r2=0.0, sides=4, smooth=False, glow=True)
    for s in SIDES:
        p.ball((s * 0.07, -0.16, 0.05), 0.04, "17304a", seg=5, rings=3)
    finish(p)


def island_enemies():
    biped("deckhand", "e8e2cc", "5a4a6a", "b9b29a", hat="8a2a2a", weapon="sword")
    wraith()
    biped("bonebrute", "d9d2b6", "3d5a4a", "8a846c", scale=2.1, horns="f2ecd8", weapon="sword", eyes="6fffd0", glow_eyes=True)
    eel()
    imp()
    biped("magmabrute", "4a2a24", "2a1a18", "ff7a1f", scale=2.15, horns="ff9a2a", eyes="ffe27a", glow_eyes=True)
    walrus()
    sprite()
    biped("icebrute", "bfe6ff", "5a8ab8", "eaffff", scale=2.15, horns="eaffff", eyes="17304a")
    biped("soldier", "aab4c4", "3a4a78", "c99a3d", hat="2b2f45", weapon="sword", eyes="ff5a3a", glow_eyes=True)
    biped("gunner", "8a94a6", "5a3a3a", "c99a3d", weapon="cannon", eyes="ffd25a", glow_eyes=True)
    biped("ironbrute", "b08d57", "3a3f4e", "6b7380", scale=2.15, horns="d9b878", weapon="cannon", eyes="ff3a2a", glow_eyes=True)


def enemies():
    reset()
    finish(crab("crab"))
    finish(gull())
    j, _ = jelly("jelly")
    finish(j, 1.05)
    j, _ = jelly("jellet")
    finish(j, 0.55)
    finish(crab("brute", shell="5b3a8c", claw="7f55b8", belly="c9b3e6", big_claw=True, barnacles=True), 2.25)
    island_enemies()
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


# ---------------- bosses ----------------

def bosses():
    reset()
    c = crab("clawdius", shell="c8321f", claw="e8582a", belly="f6c08a", big_claw=True, barnacles=True)
    # a golden crown and a royal scar
    c.torus((0, 0, 0.56), 0.18, 0.03, "f2c14e", seg=12, sides=4)
    for k in range(5):
        a = k / 5 * TAU
        c.tube((math.cos(a) * 0.18, math.sin(a) * 0.18, 0.56), (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.75), 0.05, "f2c14e", r2=0.0, sides=4)
    finish(c, 4.0)

    p = Piece("hollowgrin")  # a skeleton captain in a long green coat
    for s in SIDES:
        p.tube((s * 0.22, 0, 0.7), (s * 0.28, -0.02, 0.0), 0.09, "d9d2b6", sides=7)
        p.ball((s * 0.28, -0.08, 0.07), (0.14, 0.22, 0.09), "1f1a22")
        p.tube((s * 0.4, 0, 1.45), (s * 0.82, -0.2, 0.95), 0.11, "2f4a3a", sides=8)
        p.ball((s * 0.86, -0.22, 0.9), 0.13, "e8e2cc")
    p.tube((0, 0, 0.45), (0, 0, 1.55), 0.55, "2f4a3a", r2=0.34, sides=12, cap=False)
    p.tube((0, 0, 0.9), (0, 0, 1.5), 0.3, "1f2a22", sides=10)
    for k in range(3):
        p.torus((0, -0.05, 1.05 + k * 0.16), 0.3, 0.035, "e8e2cc", seg=14, sides=4)
    p.ball((0, 0, 2.0), (0.5, 0.45, 0.46), "e8e2cc", seg=14, rings=10)
    for s in SIDES:
        p.ball((s * 0.18, -0.4, 2.05), (0.13, 0.07, 0.15), "141018")
        p.ball((s * 0.18, -0.47, 2.05), 0.045, "6fffd0", glow=True)
    p.box((0, -0.43, 1.78), (0.36, 0.05, 0.1), "141018")
    for k in range(5):
        p.box((-0.14 + k * 0.07, -0.465, 1.78), (0.045, 0.02, 0.085), "f6f1e0")
    p.ball((0, 0, 2.38), (0.8, 0.7, 0.08), "1f1a22", seg=16, rings=5)
    p.dome((0, 0, 2.4), (0.45, 0.42, 0.4), "1f1a22", seg=12, rings=8)
    p.torus((0, 0, 2.42), 0.46, 0.04, "c99a3d", seg=18, sides=4)
    p.blade((0.9, -0.3, 0.95), (1.05, -1.4, 1.5), 0.14, "c9d2dc", thick=0.03, curve=0.18)
    finish(p)

    p = Piece("pyrekraken")
    p.ball((0, 0.1, 1.5), (1.2, 1.1, 1.35), "d9452a", seg=16, rings=11)
    for k in range(8):
        a = k / 8 * TAU + 0.2
        x, y = math.cos(a), math.sin(a)
        p.tube((x * 0.7, y * 0.7, 0.7), (x * 1.55, y * 1.55, 0.15), 0.32, "c8321f", r2=0.2, sides=8)
        p.tube((x * 1.55, y * 1.55, 0.15), (x * 2.1 - y * 0.4, y * 2.1 + x * 0.4, 0.55), 0.2, "e0582a", r2=0.04, sides=7)
        p.ball((x * 1.5, y * 1.5, 0.36), 0.12, "ffb02e", glow=True)
    for s in SIDES:
        p.ball((s * 0.45, -0.88, 1.6), (0.3, 0.16, 0.32), "ffe27a", glow=True)
        p.ball((s * 0.45, -1.03, 1.58), (0.1, 0.05, 0.2), "2a0a08")
        p.box((s * 0.48, -0.95, 2.02), (0.55, 0.12, 0.1), "5a140c", r=rot(0, s * 0.35, 0))
    for k in range(6):
        a = k * 1.1
        p.tube((math.cos(a) * 0.5, math.sin(a) * 0.4 + 0.1, 2.6), (math.cos(a) * 0.7, math.sin(a) * 0.55 + 0.1, 3.15), 0.2, "ff9a1f", r2=0.0, sides=6, glow=True)
    finish(p)

    p = Piece("rimebound")  # a frozen admiral
    for s in SIDES:
        p.tube((s * 0.25, 0, 0.8), (s * 0.3, 0, 0.0), 0.16, "1f3a5a", sides=8)
        p.ball((s * 0.3, -0.08, 0.09), (0.2, 0.28, 0.12), "14243a")
        p.ball((s * 0.55, 0, 1.6), (0.26, 0.24, 0.18), "f2c14e")
        p.tube((s * 0.55, 0, 1.55), (s * 0.85, -0.15, 0.95), 0.15, "2b5a8a", sides=8)
        p.ball((s * 0.88, -0.17, 0.88), 0.15, "bfe6ff")
        for k in range(3):
            p.tube((s * (0.5 + k * 0.14), 0.05, 1.7), (s * (0.62 + k * 0.2), 0.1, 2.15 - k * 0.1), 0.09, "d9f4ff", r2=0.0, sides=5, smooth=False)
    p.tube((0, 0, 0.6), (0, 0, 1.65), 0.52, "2b5a8a", r2=0.44, sides=12)
    for k in range(3):
        for s in SIDES:
            p.ball((s * 0.18, -0.46, 0.95 + k * 0.24), 0.06, "f2c14e", seg=6, rings=4)
    p.ball((0, 0, 2.05), (0.42, 0.4, 0.42), "bfe6ff", seg=14, rings=10)
    for s in SIDES:
        p.ball((s * 0.15, -0.37, 2.1), (0.09, 0.05, 0.07), "ffffff", glow=True)
    for k in range(7):
        x = -0.27 + k * 0.09
        p.tube((x, -0.34, 1.9), (x * 1.2, -0.44, 1.45 + abs(x) * 0.6), 0.075, "eaffff", r2=0.0, sides=5, smooth=False)
    p.box((0, 0, 2.52), (1.2, 0.34, 0.24), "1f3a5a", bevel=0.08)
    p.dome((0, 0, 2.55), (0.4, 0.24, 0.35), "1f3a5a", seg=10, rings=6)
    p.torus((0, -0.2, 2.62), 0.1, 0.035, "f2c14e", seg=10, sides=4, r=rot(math.pi / 2, 0, 0))
    p.blade((0.9, -0.2, 0.9), (1.0, -1.5, 1.2), 0.16, "9fe0ff", thick=0.05)
    finish(p)

    p = Piece("gearheart")  # a clockwork admiral
    brass, steel, dark = "c99a3d", "8a94a6", "3a3f4e"
    for s in SIDES:
        p.box((s * 0.55, 0, 0.45), (0.42, 0.55, 0.9), dark, bevel=0.08)
        p.box((s * 0.55, -0.1, 0.1), (0.55, 0.8, 0.2), brass, bevel=0.05)
        p.ball((s * 1.15, 0, 2.0), 0.46, brass, seg=12, rings=8)
        p.tube((s * 1.2, 0, 1.9), (s * 1.45, -0.2, 1.1), 0.22, steel, sides=8)
        p.ball((s * 1.48, -0.24, 0.95), 0.38, dark, seg=10, rings=7)
    p.box((0, 0, 1.55), (1.7, 1.0, 1.35), "2b3a67", bevel=0.2)
    p.tube((0, -0.45, 1.5), (0, -0.58, 1.5), 0.42, brass, sides=16)
    p.tube((0, -0.57, 1.5), (0, -0.6, 1.5), 0.3, "ff5a2a", sides=16, glow=True)
    for k in range(10):
        a = k / 10 * TAU
        p.box((math.cos(a) * 0.46, -0.52, 1.5 + math.sin(a) * 0.46), (0.13, 0.1, 0.13), brass, r=rot(0, -a, 0))
    p.box((0, 0, 2.55), (0.75, 0.65, 0.6), steel, bevel=0.14)
    for s in SIDES:
        p.ball((s * 0.18, -0.33, 2.62), (0.1, 0.05, 0.07), "ffd25a", glow=True)
    for k in range(5):
        p.box((-0.2 + k * 0.1, -0.33, 2.37), (0.05, 0.03, 0.14), dark)
    p.ball((0, 0, 2.9), (0.75, 0.6, 0.08), "1f2440", seg=14, rings=5)
    p.dome((0, 0, 2.92), (0.4, 0.38, 0.36), "1f2440", seg=10, rings=6)
    p.torus((0, 0, 2.95), 0.4, 0.04, brass, seg=16, sides=4)
    for s in SIDES:
        p.tube((s * 0.5, 0.45, 2.0), (s * 0.6, 0.55, 2.95), 0.12, dark, sides=8)
    finish(p)
    export("bosses.glb")


# ---------------- decor of the other islands ----------------

def dead_tree(p, x=0.0, height=1.8, color="4a3f38"):
    p.tube((x, 0, 0), (x + 0.08, 0, height * 0.6), 0.14, color, r2=0.09, sides=7)
    for k, (dx, dz) in enumerate(((0.55, 0.9), (-0.5, 0.75), (0.15, 1.0))):
        a = (x + 0.08, 0, height * (0.4 + k * 0.1))
        p.tube(a, (x + dx, dx * 0.3, height * dz), 0.07, color, r2=0.015, sides=5)


def isle_decor(name, build):
    reset()
    build()
    export(f"{name}.glb")


def fogbone():
    p = Piece("deadtree")
    dead_tree(p, 0, 2.2)
    finish(p)
    p = Piece("grave")
    p.box((0, 0, 0.32), (0.46, 0.14, 0.62), "8a948e", bevel=0.05)
    p.tube((0, -0.07, 0.63), (0, 0.07, 0.63), 0.23, "8a948e", sides=10)
    p.box((0, -0.08, 0.46), (0.05, 0.02, 0.24), "46504a")
    p.box((0, -0.08, 0.5), (0.18, 0.02, 0.05), "46504a")
    finish(p)
    p = Piece("bones")
    for k in range(4):
        a = k * 1.4
        c = (math.cos(a) * 0.2, math.sin(a) * 0.18)
        p.tube((c[0] - 0.18, c[1], 0.04), (c[0] + 0.16, c[1] + 0.1, 0.05), 0.035, "e8e2cc", sides=5)
    p.ball((0, 0, 0.14), 0.13, "e8e2cc", seg=8, rings=6)
    finish(p)
    p = Piece("lantern")
    p.tube((0, 0, 0), (0, 0, 1.1), 0.05, "3d3330", sides=6)
    p.tube((0, 0, 1.05), (0, 0, 1.3), 0.11, "9ff3e0", sides=8, glow=True)
    p.tube((0, 0, 1.3), (0, 0, 1.42), 0.16, "3d3330", r2=0.02, sides=8)
    finish(p)
    p = Piece("mossrock")
    lumpy(p, (0, 0, 0.25), (0.6, 0.5, 0.45), "5a645e", 21)
    p.dome((0, 0, 0.55), (0.4, 0.34, 0.15), "6f8a5a", seg=8, rings=4)
    finish(p)


def ember():
    p = Piece("basalt")
    for k in range(5):
        a = k * 1.4
        h = 0.5 + (k % 3) * 0.35
        p.tube((math.cos(a) * 0.3, math.sin(a) * 0.3, 0), (math.cos(a) * 0.3, math.sin(a) * 0.3, h), 0.22, "2e2628", sides=6, smooth=False)
    finish(p)
    p = Piece("lavarock")
    lumpy(p, (0, 0, 0.25), (0.6, 0.5, 0.42), "3a2a28", 31)
    for k in range(4):
        a = k * 1.7
        p.ball((math.cos(a) * 0.45, math.sin(a) * 0.38, 0.25), (0.1, 0.1, 0.05), "ff7a1f", seg=6, rings=4, glow=True)
    finish(p)
    p = Piece("vent")
    p.tube((0, 0, 0), (0, 0, 0.45), 0.55, "3d2f2c", r2=0.22, sides=9, smooth=False)
    p.ball((0, 0, 0.45), (0.2, 0.2, 0.06), "ffb02e", seg=8, rings=4, glow=True)
    finish(p)
    p = Piece("charred")
    dead_tree(p, 0, 1.5, "221a1a")
    finish(p)
    p = Piece("crystal")
    for k, (x, h) in enumerate(((0, 0.9), (0.28, 0.55), (-0.25, 0.45))):
        p.tube((x, k * 0.08, 0), (x * 1.5, k * 0.1, h), 0.14, "ff5a2a" if k else "ffb02e", r2=0.0, sides=5, smooth=False, glow=True)
    finish(p)


def frostmast():
    p = Piece("mast")
    p.tube((0, 0, 0), (0.25, 0, 2.6), 0.13, "6a5648", r2=0.08, sides=8)
    p.tube((-0.5, 0, 1.9), (0.9, 0, 2.05), 0.06, "6a5648", sides=6)
    p.blade((0.2, 0.05, 2.0), (-0.35, 0.1, 1.0), 0.35, "cfe0ea", thick=0.012, curve=0.1)
    for k in range(5):
        x = -0.4 + k * 0.28
        p.tube((x, 0, 1.9 + k * 0.03), (x, 0, 1.55 + (k % 2) * 0.12), 0.04, "eaffff", r2=0.0, sides=5)
    finish(p)
    p = Piece("icespike")
    for k, (x, h) in enumerate(((0, 1.2), (0.35, 0.7), (-0.3, 0.55))):
        p.tube((x, k * 0.1, 0), (x * 1.2, k * 0.12, h), 0.22, "9fd8ff" if k else "cfefff", r2=0.0, sides=5, smooth=False)
    finish(p)
    p = Piece("snowrock")
    lumpy(p, (0, 0, 0.25), (0.65, 0.52, 0.45), "7a8a9a", 41)
    p.dome((0, 0, 0.5), (0.52, 0.42, 0.24), "f4fbff", seg=10, rings=5)
    finish(p)
    p = Piece("floe")
    p.tube((0, 0, 0), (0, 0, 0.12), 0.7, "e4f4ff", r2=0.6, sides=7, smooth=False)
    finish(p)
    p = Piece("crate")
    p.box((0, 0, 0.25), (0.5, 0.5, 0.5), "8a6a4a", bevel=0.02)
    p.box((0, 0, 0.52), (0.54, 0.54, 0.07), "f4fbff", bevel=0.02)
    finish(p)


def fortress():
    p = Piece("pillar")
    p.box((0, 0, 0.08), (0.7, 0.7, 0.16), "6b7078", bevel=0.02)
    p.tube((0, 0, 0.1), (0, 0, 1.5), 0.2, "8a8f98", sides=10)
    p.box((0, 0, 1.58), (0.6, 0.6, 0.18), "6b7078", bevel=0.02)
    p.torus((0, 0, 1.2), 0.21, 0.035, "c99a3d", seg=12, sides=4)
    finish(p)
    p = Piece("gear")
    p.torus((0, 0, 0.09), 0.45, 0.1, "b08d57", seg=16, sides=5)
    for k in range(10):
        a = k / 10 * TAU
        p.box((math.cos(a) * 0.6, math.sin(a) * 0.6, 0.09), (0.17, 0.14, 0.14), "b08d57", r=rot(0, 0, a))
    for k in range(3):
        a = k / 3 * math.pi
        p.box((0, 0, 0.09), (0.9, 0.1, 0.08), "8a6a3a", r=rot(0, 0, a))
    finish(p)
    p = Piece("cannon")
    p.box((0, 0.1, 0.18), (0.5, 0.7, 0.2), "7a5230", bevel=0.02)
    p.tube((0, 0.35, 0.4), (0, -0.65, 0.5), 0.18, "2e3440", r2=0.13, sides=10)
    for s in SIDES:
        p.tube((s * 0.28, 0.1, 0.18), (s * 0.38, 0.1, 0.18), 0.2, "3d3330", sides=12)
    finish(p)
    p = Piece("banner")
    p.tube((0, 0, 0), (0, 0, 1.9), 0.05, "3a3f4e", sides=6)
    p.box((0.32, 0, 1.55), (0.6, 0.04, 0.6), "8a2a2a")
    p.torus((0.32, -0.03, 1.55), 0.15, 0.035, "f2c14e", seg=10, sides=4, r=rot(math.pi / 2, 0, 0))
    finish(p)
    p = Piece("ironcrate")
    p.box((0, 0, 0.27), (0.55, 0.55, 0.55), "5a6070", bevel=0.04)
    for z in (0.12, 0.42):
        p.box((0, 0, z), (0.58, 0.58, 0.06), "c99a3d")
    finish(p)


# ---------------- the ship in the harbour (bow towards -Y) ----------------

def ship():
    reset()
    wood, dark, light, gold, iron = "8a5a32", "5a361e", "c99a63", "f2c14e", "4a5260"
    p = Piece("base")
    p.ball((0, 0, 0.55), (0.75, 1.7, 0.55), wood, seg=18, rings=10)
    p.box((0, 0, 0.92), (1.3, 2.6, 0.14), light, bevel=0.06)
    p.box((0, 1.15, 1.2), (1.15, 0.8, 0.5), wood, bevel=0.06)
    p.box((0, 1.15, 1.48), (1.25, 0.9, 0.08), light, bevel=0.02)
    p.tube((0, -1.4, 0.85), (0, -2.4, 1.45), 0.08, dark, r2=0.04, sides=7)
    p.tube((0, -0.1, 0.9), (0, -0.1, 3.5), 0.09, dark, r2=0.05, sides=8)
    p.tube((-0.75, -0.1, 3.0), (0.75, -0.1, 3.0), 0.045, dark, sides=6)
    p.box((0, -0.18, 2.55), (1.15, 0.03, 0.8), "e8dfc8")
    p.box((0.3, -0.1, 3.45), (0.55, 0.03, 0.3), "c8402e")
    finish(p)
    p = Piece("hull")  # oak bands and a figurehead
    for z, w in ((0.62, 0.77), (0.38, 0.7)):
        p.torus((0, 0, z), 1.0, 0.04, dark, seg=28, sides=5, r=Matrix.Diagonal((w, 1.68, 1, 1)))
    p.ball((0, -1.75, 0.95), (0.17, 0.2, 0.2), gold)
    p.tube((0, -1.55, 0.7), (0, -1.74, 0.95), 0.1, gold, sides=7)
    finish(p)
    p = Piece("sails")
    p.tube((0, 0.75, 0.9), (0, 0.75, 2.8), 0.07, dark, r2=0.04, sides=8)
    p.tube((-0.55, 0.75, 2.5), (0.55, 0.75, 2.5), 0.035, dark, sides=6)
    p.box((0, 0.68, 2.15), (0.85, 0.03, 0.65), "e0a526")
    p.blade((0, -2.3, 1.45), (0, -0.25, 3.0), 0.13, "f4efe1", thick=0.02)
    finish(p)
    p = Piece("cannons")
    for s in SIDES:
        for y in (-0.6, 0.0, 0.6):
            p.tube((s * 0.6, y, 0.7), (s * 1.02, y, 0.7), 0.11, "2e3440", r2=0.09, sides=9)
            p.torus((s * 1.0, y, 0.7), 0.1, 0.025, gold, seg=9, sides=4, r=rot(0, math.pi / 2, 0))
    finish(p)
    p = Piece("plating")
    for s in SIDES:
        for y in (-0.9, -0.3, 0.3, 0.9):
            p.box((s * 0.69, y, 0.94), (0.12, 0.5, 0.26), iron, bevel=0.03)
            p.ball((s * 0.76, y, 0.94), 0.04, gold, seg=6, rings=4)
    finish(p)
    p = Piece("lantern")
    for x in (-0.5, 0.5):
        p.tube((x, 1.5, 1.45), (x, 1.5, 1.9), 0.03, dark, sides=6)
        p.ball((x, 1.5, 2.0), (0.13, 0.13, 0.16), "ffd66b", glow=True)
        p.tube((x, 1.5, 2.12), (x, 1.5, 2.24), 0.15, iron, r2=0.0, sides=8)
    finish(p)
    p = Piece("bell")
    for x in (-0.2, 0.2):
        p.tube((x, -1.05, 0.95), (x, -1.05, 1.5), 0.035, dark, sides=6)
    p.box((0, -1.05, 1.52), (0.5, 0.09, 0.09), dark)
    p.tube((0, -1.05, 1.46), (0, -1.05, 1.18), 0.07, gold, r2=0.16, sides=10)
    finish(p)
    p = Piece("net")
    for k in range(6):
        y = -0.7 + k * 0.2
        p.tube((0.7, y, 1.0), (0.98, y + 0.15, 0.25), 0.018, "d9c9a3", sides=4)
        p.tube((0.7, y + 0.2, 1.0), (0.98, y + 0.05, 0.25), 0.018, "d9c9a3", sides=4)
    for z, x in ((0.75, 0.79), (0.5, 0.89)):
        p.tube((x, -0.72, z), (x, 0.5, z), 0.018, "d9c9a3", sides=4)
    finish(p)
    p = Piece("galley")
    p.box((-0.3, 0.35, 1.12), (0.4, 0.4, 0.28), iron, bevel=0.04)
    p.tube((-0.3, 0.35, 1.25), (-0.3, 0.35, 1.45), 0.15, "d9762e", r2=0.19, sides=10)
    p.tube((-0.45, 0.45, 1.2), (-0.45, 0.45, 1.85), 0.06, "2e3440", sides=7)
    for k in range(3):
        p.ball((-0.45 + k * 0.07, 0.45 + k * 0.05, 2.0 + k * 0.2), 0.08 + k * 0.025, "f4fbff", seg=7, rings=5)
    finish(p)
    p = Piece("hold")
    p.box((0.28, -0.55, 1.14), (0.45, 0.32, 0.28), wood, bevel=0.03)
    p.box((0.28, -0.55, 1.14), (0.48, 0.07, 0.3), gold)
    for k in range(7):
        p.ball((0.12 + (k % 4) * 0.11, -0.62 + (k % 3) * 0.07, 1.31), (0.07, 0.07, 0.03), gold, seg=8, rings=4)
    finish(p)
    export("ship.glb")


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
bosses()
ship()
for _name, _build in (("fogbone", fogbone), ("ember", ember), ("frostmast", frostmast), ("fortress", fortress)):
    isle_decor(_name, _build)
gear()
