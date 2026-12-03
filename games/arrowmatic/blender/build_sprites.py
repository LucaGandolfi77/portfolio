"""
Arrowmatic: heroes, monsters, bosses, pickups, shots, scenery and ground tiles,
all original models built here and rendered to sprites.

    blender -b --factory-startup -P blender/build_sprites.py

writes art/actors.png, art/props.png, art/ground0..5.jpg and js/sprites.js.
One Blender unit is one game pixel. Z is up; models face -Y (towards the camera).
"""
import json
import math
import os
import random
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
PPU = 3
TAU = math.tau
ELEV = 50
PARTS = []
_mats = {}


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def mat(hexcol, rough=0.55, metal=0.0, glow=0.0):
    key = (hexcol, rough, metal, glow)
    if key not in _mats:
        n = int(hexcol[1:], 16)
        rgb = (*[lin(((n >> s) & 255) / 255) for s in (16, 8, 0)], 1)
        m = bpy.data.materials.new("m%d" % len(_mats))
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = rgb
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if glow:
            b.inputs["Emission Color"].default_value = rgb
            b.inputs["Emission Strength"].default_value = glow
        _mats[key] = m
    return _mats[key]


def add(bm, material, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("p")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    o = bpy.data.objects.new("p", me)
    bpy.context.scene.collection.objects.link(o)
    PARTS.append(o)
    return o


def ball(c, r, material, sub=3, jitter=0.0, rng=None, smooth=True):
    rx, ry, rz = (r, r, r) if isinstance(r, (int, float)) else r
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        k = 1 + (rng.uniform(-jitter, jitter) if jitter else 0)
        v.co = Vector((c[0] + v.co.x * rx * k, c[1] + v.co.y * ry * k, c[2] + v.co.z * rz * k))
    return add(bm, material, smooth)


def cone(a, b, r1, material, r2=None, sides=14, smooth=False):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r1,
                          radius2=r1 if r2 is None else r2, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    o = add(bm, material, smooth)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = len(p.vertices) == 4
    return o


def box(c, s, material, bevel=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1)), verts=bm.verts)
    o = add(bm, material, False)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = min(bevel, min(s) * 0.45)
        mod.segments = 3
    return o


def path(points, r, material, sides=7):
    for a, b in zip(points, points[1:]):
        cone(a, b, r, material, sides=sides, smooth=True)
    for p in points[1:-1]:
        ball(p, r, material, 2)


# ---------------------------------------------------------------- heroes
HEROES = {
    "arcibaldo": dict(tunic="#3f9a4e", trim="#f2c14e", hair="#7a4a24", skin="#f5c79a", legs="#6b4a32", hat="straw", w=1.0, h=1.0),
    "velocirina": dict(tunic="#e8467c", trim="#fff0b3", hair="#f07b2e", skin="#f8cfa8", legs="#3b3f78", hat="pony", w=0.85, h=1.04),
    "tankone": dict(tunic="#8a94a6", trim="#d9622b", hair="#3a2c24", skin="#e0a878", legs="#4a4f5c", hat="helm", w=1.35, h=1.02),
    "fortunella": dict(tunic="#7c4dd8", trim="#7ee08a", hair="#ffd23f", skin="#ffd9b8", legs="#2f6f57", hat="clover", w=0.95, h=0.98),
}


def hero(name, pose):
    d = HEROES[name]
    w, h = d["w"], d["h"]
    skin, tunic, trim = mat(d["skin"], 0.7), mat(d["tunic"], 0.65), mat(d["trim"], 0.5)
    hair, legs = mat(d["hair"], 0.7), mat(d["legs"], 0.8)
    boot, wood, dark = mat("#4a3222", 0.8), mat("#9a5f2c", 0.6), mat("#1b1430", 0.3)
    step = {"idle": 0, "walk1": 1, "walk2": -1}[pose]
    bob = 0.0 if pose == "idle" else 0.9
    for side in (-1, 1):
        fy = -side * step * 3.6
        lift = 1.8 if side * step > 0 else 0
        cone((side * 3.1 * w, 0, 9 * h), (side * 3.4 * w, fy, 2.4 + lift), 2.3 * w, legs, 2.0 * w, smooth=True)
        ball((side * 3.4 * w, fy - 1.3, 2.0 + lift), (2.7 * w, 3.6, 2.1), boot)
    z = bob
    cone((0, 0, 7.5 * h + z), (0, 0, 17.5 * h + z), 7.2 * w, tunic, 4.6 * w, 18, True)
    cone((0, 0, 9.4 * h + z), (0, 0, 11 * h + z), 7.1 * w, trim, 6.7 * w, 18)
    ball((0, -5.9 * w, 10.2 * h + z), (1.4, 0.9, 1.4), mat("#ffd54f", 0.3, 0.8))
    hz = 25 * h + z
    ball((0, 0, hz), (8.4, 8.0, 8.2), skin)
    for side in (-1, 1):
        ball((side * 3.0, -7.3, hz + 0.2), (1.35, 0.9, 1.9), dark)
        ball((side * 3.35, -8.05, hz + 0.9), 0.45, mat("#ffffff", 0.3, 0, 0.6), 2)
        ball((side * 5.2, -6.2, hz - 2.4), (1.5, 0.7, 0.9), mat("#f08a8a", 0.8))
    ball((0, -8.1, hz - 1.4), 0.9, skin, 2)
    # hair
    ball((0, 1.3, hz + 1.8), (9.0, 8.6, 7.8), hair)
    for x in (-4.4, 0, 4.4):
        ball((x, -5.6, hz + 5.6), (2.9, 2.4, 2.2), hair, 2)
    hat = d["hat"]
    if hat == "straw":
        cone((0, 0.6, hz + 6.2), (0, 0.6, hz + 7.4), 12.6, mat("#e9c46a", 0.9), 11.6, 20)
        cone((0, 0.6, hz + 7), (0, 0.6, hz + 12.4), 7.4, mat("#e9c46a", 0.9), 4.6, 18, True)
        cone((0, 0.6, hz + 7.4), (0, 0.6, hz + 8.8), 7.6, mat("#b0432f"), 7.1, 18)
    elif hat == "pony":
        path([(0, 6, hz + 5), (0, 12, hz + 3), (0, 14, hz - 4)], 3.0, hair)
        ball((0, 14, hz - 5), (3.4, 3.2, 4), hair)
        cone((0, 0.5, hz + 4.4), (0, 0.5, hz + 6.2), 9.0, trim, 8.4, 20)
    elif hat == "helm":
        steel = mat("#aab4c4", 0.3, 0.75)
        ball((0, 0.8, hz + 3.4), (9.6, 9.4, 7.4), steel)
        cone((0, 0.8, hz + 2.6), (0, 0.8, hz + 4.4), 10.0, mat("#6d768a", 0.35, 0.7), 9.8, 20)
        for side in (-1, 1):
            cone((side * 8, 1, hz + 6), (side * 13, 1, hz + 12), 2.4, mat("#f4ead2", 0.5), 0.2, 10, True)
    else:
        ball((0, 1, hz + 8.6), (7, 7, 4), tunic)
        for k in range(4):
            a = k / 4 * TAU + 0.78
            ball((math.cos(a) * 2.6 + 5.4, -3 + math.sin(a) * 0.6, hz + 10 + math.sin(a) * 2.6), (2.5, 1.2, 2.5), mat("#3fcf6a", 0.6), 2)
    # quiver
    cone((3.4, 6.4 * w, 10 + z), (-2.6, 7.4 * w, 22 + z), 2.5, boot, 2.9, 10)
    for k in (-1.3, 0, 1.3):
        cone((-2.4 + k, 7.4 * w, 22 + z), (-3.6 + k, 7.7 * w, 27 + z), 0.45, wood, sides=6)
        ball((-3.7 + k, 7.7 * w, 27.4 + z), (0.9, 0.5, 1.5), trim, 1)
    # arms, bow and nocked arrow, held towards the front
    bow = (-2.2, -13.5, 14.5 + z)
    for side, hand in ((-1, bow), (1, (3.4, -7.6, 14.8 + z))):
        path([(side * 5.6 * w, 0, 16 * h + z), (side * 7.2 * w, -4, 13.6 + z), hand], 1.9 * w, tunic)
        ball(hand, 2.1, skin, 2)
    limb = [(bow[0] + math.sin(a) * 10.5, bow[1] - 1.5 + abs(math.sin(a)) ** 2 * 4.6, bow[2] + math.cos(a) * 2.2)
            for a in [i / 5 * math.pi / 2 for i in range(-5, 6)]]
    path(limb, 1.05, wood)
    path([limb[0], (bow[0], bow[1] + 7, bow[2]), limb[-1]], 0.28, mat("#f4f0e0"), 5)
    cone((bow[0], bow[1] + 7, bow[2]), (bow[0], bow[1] - 6, bow[2]), 0.55, wood, sides=6)
    cone((bow[0], bow[1] - 6, bow[2]), (bow[0], bow[1] - 10, bow[2]), 1.5, mat("#e8eef6", 0.25, 0.8), 0.1, 8)


# ---------------------------------------------------------------- monsters
def eyes(y, z, spread, r, angry=False, iris="#161022"):
    for side in (-1, 1):
        ball((side * spread, y, z), (r, r * 0.55, r * 1.12), mat("#ffffff", 0.25), 3)
        ball((side * spread * 0.9, y - r * 0.5, z - r * 0.08), (r * 0.52, r * 0.3, r * 0.62), mat(iris, 0.2), 2)
        ball((side * spread * 0.9 + r * 0.18, y - r * 0.78, z + r * 0.28), r * 0.17, mat("#ffffff", 0.2, 0, 1.0), 1)
        if angry:
            cone((side * (spread + r), y - r * 0.5, z + r * 1.75), (side * (spread - r * 0.8), y - r * 0.7, z + r * 0.85),
                 r * 0.26, mat("#241830"), sides=6)


def mouth(y, z, w, teeth=2):
    ball((0, y, z), (w, w * 0.3, w * 0.42), mat("#3a1220", 0.5), 3)
    for i in range(teeth):
        x = (i - (teeth - 1) / 2) * w * 0.62
        cone((x, y - w * 0.28, z + w * 0.34), (x, y - w * 0.3, z - w * 0.08), w * 0.18, mat("#ffffff", 0.3), 0.05, 6)


def drip(r, material, sx=1.0, sz=1.0):
    """The shared jelly body: a dome with a skirt."""
    ball((0, 0, r * 0.8 * sz), (r * sx, r * 0.92, r * 0.86 * sz), material)
    ball((0, 0, r * 0.26), (r * 1.12 * sx, r * 1.04, r * 0.34), material)


def crown(z, r, n=5):
    gold = mat("#ffd23f", 0.25, 0.85)
    cone((0, 0, z), (0, 0, z + r * 0.4), r, gold, r * 1.04, 20)
    for i in range(n):
        a = i / n * TAU - math.pi / 2
        p = (math.cos(a) * r * 0.92, math.sin(a) * r * 0.92, z + r * 0.35)
        cone(p, (p[0] * 1.12, p[1] * 1.12, z + r * 1.15), r * 0.26, gold, 0.1, 8)
        ball((p[0] * 1.12, p[1] * 1.12, z + r * 1.2), r * 0.14, mat("#ff3f6e", 0.1, 0.2, 0.5), 2)


def foe(kind, f):
    s = 1 if f else -1
    sq = 1.07 if f else 0.93
    if kind in ("slime", "mini"):
        r = 16 if kind == "slime" else 9
        col = "#84cc16" if kind == "slime" else "#fdba74"
        drip(r, mat(col, 0.18), 1 / sq, sq)
        eyes(-r * 0.84, r * 0.95 * sq, r * 0.34, r * 0.23)
        mouth(-r * 0.93, r * 0.5 * sq, r * 0.24, 0)
        ball((-r * 0.42, -r * 0.45, r * 1.45 * sq), (r * 0.2, r * 0.14, r * 0.11), mat("#f4ffe0", 0.1, 0, 0.4), 2)
        if kind == "slime":
            path([(0, 0, r * 1.6 * sq), (s * 2, 0, r * 1.95 * sq)], 0.8, mat("#4d8a10"))
            ball((s * 3.4, 0, r * 2.0 * sq), (3.4, 2.0, 1.2), mat("#3fae3a", 0.5))
    elif kind == "bat":
        body, wing = mat("#f472b6", 0.55), mat("#9d2f6b", 0.7)
        z = 17 + s * 1.5
        ball((0, 0, z), (9.5, 9, 10), body)
        for side in (-1, 1):
            cone((side * 4.5, 0, z + 7), (side * 7.5, 0, z + 16), 3.2, body, 0.2, 10)
            up = 9 if f else -4
            tips = [(side * 18, 1, z + up), (side * 23, 1, z + up - 7), (side * 15, 1, z - 5), (side * 11, 1, z - 3), (side * 7, 1, z - 7)]
            bm = bmesh.new()
            root = bm.verts.new((side * 6, 1, z + 4))
            vs = [bm.verts.new(p) for p in tips]
            for a, b in zip(vs, vs[1:]):
                bm.faces.new((root, a, b))
            add(bm, wing, False)
            path([(side * 6, 1, z + 4), tips[0], tips[1]], 0.8, body, 6)
            ball((side * 3.4, -2, z - 10), (2, 2, 1.8), wing, 2)
        eyes(-8.2, z + 1.5, 3.6, 2.7)
        mouth(-8.6, z - 3.8, 3.2)
    elif kind == "shoot":
        body, dark = mat("#22d3ee", 0.4), mat("#0e6f86", 0.5)
        for k in range(5):
            a = k / 5 * TAU + 0.3
            path([(math.cos(a) * 6, math.sin(a) * 6, 7), (math.cos(a) * 13, math.sin(a) * 12, 4 + s), (math.cos(a) * 15, math.sin(a) * 14, 1.5)], 2.1, dark)
        ball((0, 0, 14 + s * 0.8), (12, 11.5, 11), body)
        for side in (-1, 1):
            ball((side * 8, 1, 22 + s), 3, dark)
        cone((0, -9, 11), (0, -16, 11), 4.4, dark, 3.4, 16, True)
        cone((0, -15.6, 11), (0, -16.6, 11), 2.4, mat("#b8fbff", 0.2, 0, 2.5 if f else 1.0), sides=14)
        eyes(-10.2, 18.5 + s * 0.8, 4.2, 2.9, True)
    elif kind == "split":
        body = mat("#fb923c", 0.22)
        for side in (-1, 1):
            ball((side * 6.5, 0, 14 * (sq if side < 0 else 2 - sq)), (13, 15, 15 * (sq if side < 0 else 2 - sq)), body)
            eyes_x = side * 8
            ball((eyes_x, -14, 18), (3.8, 2, 4.2), mat("#ffffff", 0.25))
            ball((eyes_x - side, -15.8, 18), (2, 1.2, 2.3), mat("#161022", 0.2))
        ball((0, 0, 5), (20, 17, 6), body)
        path([(0, -14.6, 27), (1.5, -15.4, 20), (-1.5, -16.0, 13), (0, -16.4, 6)], 0.9, mat("#8a3c0c"))
        mouth(-16.6, 8, 4.2, 0)
    else:  # tank
        stone, dark, moss = mat("#94a3b8", 0.85), mat("#566275", 0.8), mat("#6f9a3a", 0.95)
        rng = random.Random(5)
        for side in (-1, 1):
            box((side * 11, 0, 5 + (1.5 if side * s > 0 else 0)), (13, 15, 10), dark, 3)
            ball((side * 23, -3, 17 + side * s * 2), (7.5, 8, 9), stone, 2, 0.12, rng, False)
            ball((side * 17, 0, 30), (9, 10, 7), dark, 2, 0.1, rng, False)
        ball((0, 0, 23), (19, 16, 18), stone, 2, 0.09, rng, False)
        ball((-6, 1, 40), (9, 8, 3.4), moss, 2, 0.2, rng)
        box((0, -13, 32), (24, 7, 6), dark, 2)
        for side in (-1, 1):
            ball((side * 6, -15.6, 27), (3.2, 1.8, 2.4), mat("#ffd23f", 0.3, 0, 3.0))
        box((0, -15.4, 17), (16, 4, 5), mat("#2a2f3a"), 1)
        for x in (-5, 0, 5):
            box((x, -17.4, 18.6), (3.4, 1.5, 3), mat("#f1f5f9"), 0.6)


def boss(i, f):
    s = 1 if f else -1
    sq = 1.05 if f else 0.95
    r = 34
    if i == 0:  # the slime minister
        drip(r, mat("#84cc16", 0.15), 1 / sq, sq)
        eyes(-r * 0.86, r * 0.98 * sq, 11, 7)
        mouth(-r * 0.95, r * 0.48 * sq, 11, 3)
        crown(r * 1.58 * sq, 13)
        for side in (-1, 1):
            ball((side * 5, -r * 0.98, r * 0.18), (6, 2.4, 3.4), mat("#c92a4a", 0.5))
        ball((0, -r * 1.0, r * 0.18), 2.8, mat("#8f1830"))
    elif i == 1:  # balloon duke
        body = mat("#f472b6", 0.1)
        z = 46 + s * 2.5
        ball((0, 0, z), (30, 28, 34), body)
        cone((0, 0, z - 36), (0, 0, z - 31), 6, body, 2, 12)
        path([(0, 0, z - 36), (s * 5, -2, 6), (-s * 3, -2, 1)], 0.7, mat("#7a2350"))
        ball((-12, -17, z + 17), (6, 4, 9), mat("#ffe3f0", 0.05, 0, 0.5))
        eyes(-26.5, z + 4, 10, 6.4, True)
        mouth(-27.5, z - 11, 9)
        cone((0, 0, z + 31), (0, 0, z + 33), 20, mat("#2b2140"), sides=24)
        cone((0, 0, z + 32), (0, 0, z + 50), 12, mat("#2b2140"), sides=24)
        cone((0, 0, z + 34), (0, 0, z + 38), 12.4, mat("#ffd23f", 0.3, 0.6), sides=24)
        for side in (-1, 1):
            ball((side * 7, -26, z - 6), (7, 2, 1.8), mat("#3a1220"))
    elif i == 2:  # gummy king: a pudding
        flan, caramel = mat("#fbbf5a", 0.2), mat("#a8501a", 0.1)
        cone((0, 0, 0), (0, 0, 40 * sq), 36, flan, 25, 28, True)
        cone((0, 0, 38 * sq), (0, 0, 44 * sq), 26.4, caramel, 24, 28, True)
        for k in range(11):
            a = k / 11 * TAU
            d = 8 + (k * 7) % 11
            path([(math.cos(a) * 25.4, math.sin(a) * 25.4, 40 * sq), (math.cos(a) * 28, math.sin(a) * 28, 40 * sq - d)], 3.4, caramel)
        eyes(-30, 25 * sq, 10, 6)
        mouth(-33, 12 * sq, 9, 2)
        crown(44 * sq, 12, 6)
        cone((26, -12, 10), (36, -16, 46 + s * 2), 1.8, mat("#ffd23f", 0.3, 0.8))
        ball((36, -16, 49 + s * 2), 5, mat("#ff3f6e", 0.1, 0.2, 0.8))
    elif i == 3:  # countess spikes: a cactus
        green, dark, spike = mat("#22b8a0", 0.6), mat("#13806f", 0.6), mat("#fff3c9", 0.5)
        cone((0, 0, 3), (0, 0, 46), 21, green, 21, 20, True)
        ball((0, 0, 46), (21, 21, 19), green)
        for side in (-1, 1):
            up = s * side * 2.5
            path([(side * 18, 0, 25), (side * 33, 0, 27 + up), (side * 34, 0, 45 + up)], 7.5, green)
            ball((side * 34, 0, 45 + up), 7.5, green)
        for k in range(8):
            a = k / 8 * TAU + 0.2
            path([(math.cos(a) * 21, math.sin(a) * 21, 5), (math.cos(a) * 21, math.sin(a) * 21, 44)], 1.1, dark, 5)
        rng = random.Random(3)
        for _ in range(60):
            a, z = rng.uniform(0, TAU), rng.uniform(8, 58)
            rr = 21 if z <= 46 else 21 * math.sqrt(max(0, 1 - ((z - 46) / 19) ** 2))
            if math.sin(a) < -0.6 and 22 < z < 52:
                continue
            p = Vector((math.cos(a) * rr, math.sin(a) * rr, z))
            cone(p, p + Vector((math.cos(a) * 5, math.sin(a) * 5, 1.5)), 0.9, spike, 0.05, 6)
        eyes(-20, 40, 8, 5.4, True)
        mouth(-21, 28, 7, 2)
        for k in range(6):
            a = k / 6 * TAU
            ball((math.cos(a) * 7 + 6, math.sin(a) * 7, 65), (5.4, 5.4, 2.6), mat("#ff5ea8", 0.4))
        ball((6, 0, 66), 4, mat("#ffd23f"))
        cone((0, 0, 0), (0, 0, 11), 22, mat("#b4623a", 0.8), 27, 20)
    elif i == 4:  # general Krunch
        red, dark, gold = mat("#ef4444", 0.35), mat("#8f1d24", 0.4), mat("#ffd23f", 0.25, 0.85)
        for side in (-1, 1):
            box((side * 14, 0, 6), (18, 22, 12), mat("#2f2a33"), 4)
            ball((side * 31, 0, 38), (13, 13, 9), gold)
            for k in range(5):
                cone((side * (23 + k * 4), -8, 36), (side * (23 + k * 4), -9, 28), 1.1, gold, sides=6)
            ball((side * 34, -6, 18 + side * s * 3), 10, dark, 2, 0.1, random.Random(2), False)
        ball((0, 0, 31), (28, 23, 24), red, 2, 0.04, random.Random(8), False)
        for x, z in ((-9, 20), (-12, 31), (-8, 42)):
            ball((x, -21.5, z), 2.2, gold, 2)
        eyes(-21.5, 40, 9, 5.4, True)
        box((0, -22.5, 25), (22, 4, 9), mat("#2a0d14"), 1.5)
        for k in range(5):
            cone((-8 + k * 4, -24.8, 29.2), (-8 + k * 4, -25, 23.5 - s), 1.9, mat("#ffffff"), 0.1, 4)
        cone((0, 0, 52), (0, 0, 64), 20, mat("#2f4a2c", 0.8), 15, 22, True)
        box((0, -17, 53), (30, 10, 3), mat("#1c2a1a"), 1)
        ball((0, -18, 59), (4, 2, 4), gold)
    else:  # Voidino, god of the sofa
        sofa, cush, void = mat("#6d3fd0", 0.8), mat("#a78bfa", 0.75), mat("#170b33", 0.2)
        box((0, 14, 28), (66, 14, 40), sofa, 7)
        box((0, 0, 11), (60, 32, 14), sofa, 5)
        for side in (-1, 1):
            box((side * 35, 0, 19), (13, 36, 28), sofa, 6)
            box((side * 14, -3, 20), (26, 27, 7), cush, 3.4)
            for y in (-13, 12):
                cone((side * 30, y, 5), (side * 32, y - 1, 0), 3, mat("#ffd23f", 0.3, 0.8), 1.6, 10)
        z = 46 + s * 3
        ball((0, -4, z), (21, 19, 21), void)
        eyes(-21, z + 3, 8, 5.6, False, "#c026ff")
        mouth(-22.4, z - 8, 7, 4)
        for k in range(9):
            a = k / 9 * TAU + (0.35 if f else 0)
            ball((math.cos(a) * 34, -4 + math.sin(a) * 12, z + math.sin(a) * 18), 2.2 + (k % 3),
                 mat(("#7dd3fc", "#f0abfc", "#fde68a")[k % 3], 0.2, 0, 2.2), 2)
        crown(z + 19, 9)


# ---------------------------------------------------------------- pickups and shots
def drop(kind):
    gold, steel = mat("#ffc933", 0.25, 0.85), mat("#dfe6f0", 0.25, 0.8)
    if kind == "coin":
        cone((0, -1.4, 9), (0, 1.4, 9), 8, gold, sides=24)
        cone((0, -2.2, 9), (0, -1.4, 9), 5.6, mat("#ffe37a", 0.3, 0.7), sides=24)
        box((0, -2.4, 9), (2, 1, 7), mat("#b97a12", 0.4, 0.6), 0.4)
    elif kind == "gem":
        gem = mat("#22d3ee", 0.08, 0.35, 0.35)
        cone((0, 0, 9), (0, 0, 15), 8, gem, 3.6, 6)
        cone((0, 0, 1), (0, 0, 9), 0.1, gem, 8, 6)
    elif kind == "heart":
        red = mat("#ff3f5e", 0.18, 0, 0.15)
        for side in (-1, 1):
            ball((side * 3.8, 0, 12), 5.4, red)
        cone((0, 0, 1), (0, 0, 11), 0.4, red, 8.6, 20, True)
    elif kind == "magnet":
        red = mat("#ef3340", 0.3, 0.2)
        arc = [(math.cos(a) * 6.5, 0, 8 - math.sin(a) * 6.5) for a in [i / 10 * math.pi for i in range(11)]]
        path(arc, 2.8, red, 10)
        for side in (-1, 1):
            cone((side * 6.5, 0, 8), (side * 6.5, 0, 12), 2.8, red, sides=10)
            cone((side * 6.5, 0, 12), (side * 6.5, 0, 16), 2.8, steel, sides=10)
    elif kind == "bomb":
        ball((0, 0, 8), 8, mat("#2b2f45", 0.2, 0.5))
        cone((2, 0, 14), (4, 0, 17), 3, steel, sides=12)
        path([(4, 0, 16), (7, 0, 20), (10, 0, 18)], 0.7, mat("#c9a06a"))
        ball((10.4, 0, 18), 2.2, mat("#ff9a2e", 0.5, 0, 5))
    else:
        wood = mat("#a8622a", 0.7)
        box((0, 0, 5), (18, 12, 10), wood, 1)
        cone((-9, 0, 10), (9, 0, 10), 6, wood, sides=16, smooth=True)
        for x in (-6.4, 6.4):
            box((x, 0, 6), (2.2, 12.8, 12.4), gold, 0.5)
            cone((x - 1.1, 0, 10), (x + 1.1, 0, 10), 6.4, gold, sides=16)
        box((0, -6.6, 9), (4, 1.6, 5), gold, 0.6)


def shot(kind):
    """Pointing +X, lying flat; the game rotates it along the velocity."""
    wood, steel = mat("#c98a45", 0.6), mat("#eef3fa", 0.2, 0.8)
    if kind == "bow":
        cone((-10, 0, 0), (6, 0, 0), 0.9, wood)
        cone((5, 0, 0), (12, 0, 0), 3.4, mat("#fde68a", 0.2, 0.6, 0.8), 0.1, 4)
        for a in (-1, 1):
            box((-8.5, a * 2.2, 0), (6, 2.6, 0.7), mat("#f43f5e", 0.5, 0, 0.5), 0.3)
    elif kind == "blades":
        cone((-2, 0, 0), (12, 0, 0), 3.2, steel, 0.1, 4)
        box((-2.6, 0, 0), (1.8, 8, 2.2), mat("#ffc933", 0.3, 0.8), 0.5)
        cone((-9, 0, 0), (-3, 0, 0), 1.5, mat("#7a3b22"))
    elif kind == "staff":
        for k, col in enumerate(("#ff4d6d", "#ffb02e", "#4ade80", "#38bdf8", "#a78bfa")):
            ball((6 - k * 4.4, 0, 0), 5 - k * 0.8, mat(col, 0.3, 0, 2.4), 2)
    elif kind == "boomer":
        path([(-7, -9, 0), (3, -3, 0), (6, 0, 0), (3, 3, 0), (-7, 9, 0)], 2.4, wood, 8)
        for a in (-1, 1):
            ball((-7, a * 9, 0), 2.6, mat("#f43f5e", 0.4), 2)
    else:
        ball((0, 0, 0), 7, mat("#3a3f55", 0.25, 0.7))
        for k in range(3):
            ball((-7 - k * 3.4, 0, 0), 3.4 - k * 0.8, mat("#ff8a1f", 0.5, 0, 3.0 - k * 0.7), 2)


# ---------------------------------------------------------------- scenery
def tuft(rng, col, n=9, h=9, spread=5):
    for _ in range(n):
        x, y = rng.uniform(-spread, spread), rng.uniform(-spread * 0.7, spread * 0.7)
        cone((x, y, 0), (x * 1.35, y, rng.uniform(h * 0.6, h)), 1.2, mat(col, 0.8), 0.1, 5)


def rocks(rng, cols, n=3, size=8):
    for _ in range(n):
        s = rng.uniform(size * 0.45, size)
        ball((rng.uniform(-9, 9), rng.uniform(-6, 6), s * 0.35), (s, s * 0.85, s * 0.7), mat(rng.choice(cols), 0.9), 1, 0.25, rng, False)


def prop(ch, k, rng):
    if ch == 0:      # pop meadows
        if k == 0:
            for _ in range(7):
                ball((rng.uniform(-10, 10), rng.uniform(-7, 7), rng.uniform(4, 11)), rng.uniform(5, 9), mat(rng.choice(("#3f9a3a", "#52b046", "#2f8434")), 0.85), 2, 0.2, rng, False)
            for _ in range(8):
                ball((rng.uniform(-11, 11), rng.uniform(-12, 2), rng.uniform(9, 15)), 1.7, mat("#ff4d6d", 0.4), 2)
        elif k == 1:
            tuft(rng, "#4fa83e", 14, 8, 9)
            for _ in range(6):
                x, y = rng.uniform(-10, 10), rng.uniform(-7, 7)
                cone((x, y, 0), (x, y, 7), 0.5, mat("#3a8a30"), sides=5)
                col = rng.choice(("#ffffff", "#ff8fd0", "#ffe14d"))
                for p in range(5):
                    ball((x + math.cos(p / 5 * TAU) * 2.2, y + math.sin(p / 5 * TAU) * 2.2, 7.4), (1.8, 1.8, 0.8), mat(col, 0.6), 2)
                ball((x, y, 8), 1.2, mat("#f59e0b"), 2)
        elif k == 2:
            rocks(rng, ("#a8b0a0", "#8f978a"), 3, 9)
            tuft(rng, "#4fa83e", 6, 7, 11)
        else:
            cone((0, 0, 0), (0, 0, 11), 10, mat("#8a5a34", 0.95), 9, 12)
            cone((0, 0, 11), (0, 0, 11.6), 8.6, mat("#e0b87a", 0.9), sides=12)
            cone((0, 0, 11.6), (0, 0, 11.9), 4, mat("#b98a52", 0.9), sides=12)
    elif ch == 1:    # salt desert
        if k == 0:
            g = mat("#5a9a4a", 0.75)
            path([(0, 0, 0), (0, 0, 26)], 5, g, 10)
            ball((0, 0, 26), 5, g)
            for side, z in ((-1, 10), (1, 15)):
                path([(0, 0, z), (side * 10, 0, z + 1), (side * 10, 0, z + 11)], 3.2, g, 9)
                ball((side * 10, 0, z + 11), 3.2, g, 2)
            ball((0, 0, 31), 2.6, mat("#ff5ea8"), 2)
        elif k == 1:
            rocks(rng, ("#c98a50", "#b5723f", "#d9a066"), 4, 10)
        elif k == 2:
            bone = mat("#f2ead8", 0.8)
            ball((0, 0, 6), (8, 7, 7), bone)
            box((0, -4, 2.4), (9, 6, 5), bone, 1.5)
            for side in (-1, 1):
                ball((side * 3, -6.6, 6.5), (2.2, 1.4, 2.4), mat("#3a2a1c"), 2)
                path([(side * 6, 0, 10), (side * 14, 0, 12), (side * 16, 0, 18)], 1.6, bone)
        else:
            for _ in range(5):
                x = rng.uniform(-9, 9)
                cone((x, rng.uniform(-5, 5), 0), (x + rng.uniform(-3, 3), 0, rng.uniform(8, 18)), rng.uniform(2.5, 4.5), mat("#f4fbff", 0.08, 0.1), 0.2, 6)
    elif ch == 2:    # jelly sea
        if k == 0:
            for _ in range(4):
                x, y = rng.uniform(-9, 9), rng.uniform(-6, 6)
                col = mat(rng.choice(("#ff6f91", "#ff9a5c", "#c86bff")), 0.5)
                path([(x, y, 0), (x + rng.uniform(-3, 3), y, 9), (x + rng.uniform(-6, 6), y, 18)], 2.0, col)
                path([(x, y, 8), (x + rng.uniform(-8, 8), y, 14)], 1.5, col)
        elif k == 1:
            for i in range(9):
                a = -1.1 + i * 0.275
                path([(0, 4, 2), (math.sin(a) * 12, 4 - math.cos(a) * 11, 2 + math.cos(a) * 3)], 2.1, mat(("#ffd7e2", "#ffb3c6")[i % 2], 0.35))
            ball((0, 5, 2), (5, 3, 2.4), mat("#ff8fab"))
        elif k == 2:
            for _ in range(6):
                s = rng.uniform(2.5, 7)
                ball((rng.uniform(-10, 10), rng.uniform(-7, 7), s * 0.7), s, mat("#bdf0ff", 0.03, 0.3))
        else:
            for i in range(5):
                a = i / 5 * TAU
                cone((0, 0, 2.4), (math.cos(a) * 11, math.sin(a) * 11, 1), 4.2, mat("#ff8a3c", 0.6), 0.8, 10, True)
            ball((0, 0, 2.6), 3.6, mat("#ffb15c", 0.6))
    elif ch == 3:    # neon forest
        if k in (0, 1):
            cap = "#ff4fd8" if k == 0 else "#3fe0ff"
            for x, y, s in ((0, 0, 1.0), (10, -4, 0.6), (-9, 3, 0.7)):
                cone((x, y, 0), (x, y, 13 * s), 3.4 * s, mat("#e9d8ff", 0.7), 2.6 * s, 10, True)
                ball((x, y, 14 * s), (10 * s, 10 * s, 6 * s), mat(cap, 0.4, 0, 0.9))
                for p in range(4):
                    a = p * 1.7 + x
                    ball((x + math.cos(a) * 6 * s, y + math.sin(a) * 6 * s, 18.4 * s), 1.4 * s, mat("#ffffff", 0.3, 0, 1.6), 1)
        elif k == 2:
            for _ in range(6):
                x = rng.uniform(-9, 9)
                cone((x, rng.uniform(-5, 5), 0), (x * 1.5, rng.uniform(-5, 5), rng.uniform(10, 24)), rng.uniform(2.5, 4.5), mat("#7df9ff", 0.1, 0.2, 0.9), 0.2, 5)
        else:
            tuft(rng, "#8b5cf6", 16, 13, 9)
            for _ in range(4):
                ball((rng.uniform(-9, 9), rng.uniform(-6, 6), rng.uniform(9, 15)), 1.4, mat("#fff79a", 0.3, 0, 4), 1)
    elif ch == 4:    # candy volcano
        if k == 0:
            pts = [(0, 0, 0), (0, 0, 22)] + [(6 - math.cos(a) * 6, 0, 22 + math.sin(a) * 6) for a in [i / 6 * math.pi for i in range(1, 7)]]
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                steps = max(1, int((Vector(b) - Vector(a)).length / 3.2))
                for j in range(steps):
                    p = Vector(a).lerp(Vector(b), j / steps)
                    q = Vector(a).lerp(Vector(b), (j + 1) / steps)
                    cone(p, q, 2.6, mat(("#ffffff", "#e8303f")[(i + j) % 2], 0.2), sides=10, smooth=True)
        elif k == 1:
            rocks(rng, ("#4a2230", "#5c2a33", "#33161f"), 4, 11)
            for _ in range(4):
                ball((rng.uniform(-8, 8), rng.uniform(-9, 0), rng.uniform(1, 4)), 1.8, mat("#ff9a2e", 0.5, 0, 3), 2)
        elif k == 2:
            cone((0, 0, 0), (0, 0, 17), 1.2, mat("#ffffff", 0.4))
            cone((0, -1.6, 22), (0, 1.6, 22), 9, mat("#ff5ea8", 0.15), sides=24)
            for rr_, col in ((6.4, "#ffffff"), (4.2, "#ff5ea8"), (2, "#ffffff")):
                cone((0, -1.9 - (7 - rr_) * 0.1, 22), (0, 0, 22), rr_, mat(col, 0.15), sides=24)
        else:
            cone((0, 0, 0), (0, 0, 12), 13, mat("#6b2c35", 0.95), 4, 11)
            cone((0, 0, 11), (0, 0, 12.6), 3.8, mat("#ffb02e", 0.4, 0, 3), sides=11)
    else:            # cosmic sofa
        if k == 0:
            box((0, 0, 4), (22, 18, 8), mat("#c084fc", 0.85), 4)
            ball((0, 0, 8.4), 1.8, mat("#6d28d9"), 2)
        elif k == 1:
            ball((0, 0, 11), 9, mat("#ffb86b", 0.5))
            pts = [(math.cos(a) * 15, math.sin(a) * 6, 11 + math.sin(a) * 5) for a in [i / 24 * TAU for i in range(25)]]
            path(pts, 1.1, mat("#7dd3fc", 0.3, 0, 0.7), 6)
        elif k == 2:
            gold = mat("#fde68a", 0.3, 0.2, 1.8)
            for i in range(5):
                a = i / 5 * TAU
                cone((0, 0, 9), (math.cos(a) * 10, 0, 9 + math.sin(a) * 10), 3.4, gold, 0.1, 4)
            ball((0, 0, 9), 3.8, gold, 2)
        else:
            cone((0, 0, 0), (0, 0, 2), 7, mat("#ffd23f", 0.3, 0.8))
            cone((0, 0, 2), (0, 0, 24), 1.1, mat("#ffd23f", 0.3, 0.8))
            cone((0, 0, 21), (0, 0, 31), 10, mat("#fda4af", 0.8, 0, 0.8), 5.5, 18)


GROUND = [  # base, blotches, detail kind, detail colours
    ("#5fb257", ("#55a64f", "#6cbe60"), "grass", ("#3f9440", "#7fca68")),
    ("#e3b565", ("#d9a95a", "#ecc277"), "cracks", ("#c4944c", "#f0d090")),
    ("#4795d6", ("#3d87c9", "#56a6e0"), "waves", ("#74bdea", "#2f73b4")),
    ("#4a2b78", ("#40246a", "#573389"), "grass", ("#8b4fd6", "#35a8c0")),
    ("#8c3a3c", ("#7a3036", "#9d4642"), "lava", ("#ff8a2e", "#4f1f28")),
    ("#3d2478", ("#351e6b", "#472b88"), "tiles", ("#6a4bb8", "#cdb8ff")),
]
TILE = 256


def ground(i):
    base, blotch, kind, det = GROUND[i]
    rng = random.Random(100 + i)
    box((0, 0, -2), (TILE * 3, TILE * 3, 4), mat(base, 1.0), 0)

    def wrapped(x, y, margin, make):
        for dx in (-TILE, 0, TILE):
            for dy in (-TILE, 0, TILE):
                if abs(x + dx) < TILE / 2 + margin and abs(y + dy) < TILE / 2 + margin:
                    state = rng.getstate()
                    make(x + dx, y + dy)
                    rng.setstate(state)
        rng.random()

    def anywhere():
        return rng.uniform(-TILE / 2, TILE / 2), rng.uniform(-TILE / 2, TILE / 2)

    for n in range(46):
        x, y = anywhere()
        r, col = rng.uniform(10, 28), blotch[n % 2]
        z = -r * 0.14 + 0.2 + n * 0.012
        wrapped(x, y, 36, lambda a, b: ball((a, b, z), (r, r * 0.75, r * 0.14), mat(col, 1.0), 2, 0.18, random.Random(n)))
    if kind == "grass":
        for n in range(110):
            x, y = anywhere()
            col = det[n % 2]
            wrapped(x, y, 8, lambda a, b: [cone((a + k * 1.8, b, 0), (a + k * 3.2, b + 3, 4.5), 0.9, mat(col, 0.9), 0.1, 4) for k in (-1, 0, 1)])
    elif kind in ("cracks", "lava"):
        for n in range(26 if kind == "lava" else 13):
            x, y = anywhere()
            pts = [(0, 0)]
            for _ in range(4):
                pts.append((pts[-1][0] + rng.uniform(5, 13), pts[-1][1] + rng.uniform(-9, 9)))
            m = mat(det[0], 0.6, 0, 1.2) if kind == "lava" and n % 3 == 0 else mat(det[0] if kind == "cracks" else det[1], 1.0)
            wrapped(x, y, 50, lambda a, b: path([(a + p, b + q, 0.6) for p, q in pts], 0.6, m, 5))
        for n in range(60):
            x, y = anywhere()
            s = rng.uniform(1.4, 3.4)
            wrapped(x, y, 8, lambda a, b: ball((a, b, s * 0.4), s, mat(det[1], 0.95), 1, 0.25, random.Random(n), False))
    elif kind == "waves":
        for n in range(48):
            x, y = anywhere()
            m = mat(det[n % 2], 0.4)
            wrapped(x, y, 18, lambda a, b: path([(a + k * 4, b + math.sin(k * 0.9) * 2.6, 0.4) for k in range(-3, 4)], 0.8, m, 5))
        for n in range(26 if kind == "lava" else 13):
            x, y = anywhere()
            wrapped(x, y, 8, lambda a, b: ball((a, b, 0), (2.4, 2.4, 1.6), mat("#c4ecff", 0.05, 0.4), 2))
    else:  # patchwork carpet
        for k in range(-2, 3):
            box((k * 64, 0, 0.3), (1.6, TILE * 2, 0.6), mat(det[0], 1.0), 0)
            box((0, k * 64, 0.35), (TILE * 2, 1.6, 0.6), mat(det[0], 1.0), 0)
        for a in range(-2, 3):
            for b in range(-2, 3):
                ball((a * 64, b * 64, 0), (4, 4, 2), mat(det[0], 0.8), 2)
        for n in range(40):
            x, y = anywhere()
            s = rng.uniform(0.8, 2)
            wrapped(x, y, 6, lambda a, b: ball((a, b, 1), s, mat(det[1], 0.3, 0, 1.6), 1))


# ---------------------------------------------------------------- render
def setup():
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.filter_width = 1.2
    scene.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.6, 0.66, 0.85, 1)
    bg.inputs["Strength"].default_value = 0.65
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.0
    sun.data.color = (1.0, 0.95, 0.88)
    sun.data.angle = 0.35
    sun.rotation_euler = (math.radians(38), math.radians(-32), 0)  # front left
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.clip_end = 3000
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam


def read_render(scene, tmp, w, h):
    scene.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp)
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[::-1].copy()


def sprite(scene, cam, elevation, outline, tmp):
    cam.rotation_euler = (math.radians(90 - elevation), 0, 0)
    rot = cam.rotation_euler.to_matrix()
    inv = rot.inverted()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys = [], []
    for o in PARTS:
        for v in o.evaluated_get(dg).data.vertices:
            p = inv @ (o.matrix_world @ v.co)
            xs.append(p.x)
            ys.append(p.y)
    x0, x1, y0, y1 = min(xs) - 1.5, max(xs) + 1.5, min(ys) - 1.5, max(ys) + 1.5
    w, h = math.ceil((x1 - x0) * PPU), math.ceil((y1 - y0) * PPU)
    x1, y1 = x0 + w / PPU, y0 + h / PPU
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x, scene.render.resolution_y = w, h
    cam.data.ortho_scale = max(w, h) / PPU
    cam.location = rot @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 800))
    px = read_render(scene, tmp, w, h)
    if outline:
        a = px[..., 3]
        grown = a.copy()
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                if dx * dx + dy * dy <= 4:
                    grown = np.maximum(grown, np.roll(a, (dy, dx), (0, 1)))
        a3 = px[..., 3:4]
        b = (grown * outline)[..., None] * (1 - a3)
        out = a3 + b
        rgb = (px[..., :3] * a3 + np.array((0.07, 0.04, 0.12), np.float32) * b) / np.maximum(out, 1e-5)
        px = np.concatenate([rgb, out], axis=2).astype(np.float32)
    return px, -x0 * PPU, y1 * PPU


def clear():
    for o in PARTS:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.meshes.remove(me)
    PARTS.clear()


def pack(name, sprites, width, frames):
    sprites.sort(key=lambda s: -s[1].shape[0])
    x = y = row = 0
    placed = []
    for key, px, ax, ay in sprites:
        h, w = px.shape[:2]
        if x + w > width:
            x, y, row = 0, y + row + 2, 0
        placed.append((x, y, px))
        frames[key] = [name, x, y, w, h, round(float(ax), 1), round(float(ay), 1)]
        x += w + 2
        row = max(row, h)
    atlas = np.zeros((y + row, width, 4), np.float32)
    for x, y, px in placed:
        atlas[y:y + px.shape[0], x:x + px.shape[1]] = px
    img = bpy.data.images.new(name, width, atlas.shape[0], alpha=True)
    img.pixels.foreach_set(atlas[::-1].ravel())
    img.filepath_raw = os.path.join(GAME, "art", name + ".png")
    img.file_format = "PNG"
    img.save()
    return width, atlas.shape[0]


def main():
    scene, cam = setup()
    tmp = os.path.join(tempfile.mkdtemp(), "s.png")
    actors, props, frames = [], [], {}

    def shot_(bucket, key, build, elevation=ELEV, outline=0.85, turn=None):
        build()
        if turn is not None:
            m = Matrix.Rotation(turn, 4, "Z")
            for o in PARTS:
                o.matrix_world = m @ o.matrix_world
        bucket.append((key, *sprite(scene, cam, elevation, outline, tmp)))
        clear()

    for name in HEROES:
        for d in range(8):
            for pose in ("idle", "walk1", "walk2"):
                shot_(actors, "hero/%s/%d/%s" % (name, d, pose), lambda: hero(name, pose),
                      turn=math.radians(90 - d * 45))
    for kind in ("slime", "bat", "shoot", "split", "mini", "tank"):
        for f in (0, 1):
            shot_(actors, "foe/%s/%d" % (kind, f), lambda: foe(kind, f), 38)
    for i in range(6):
        for f in (0, 1):
            shot_(actors, "boss/%d/%d" % (i, f), lambda: boss(i, f), 36)
    for kind in ("coin", "gem", "heart", "magnet", "bomb", "chest"):
        shot_(actors, "drop/" + kind, lambda: drop(kind), 28)
    for kind in ("bow", "blades", "staff", "boomer", "cannon"):
        shot_(actors, "shot/" + kind, lambda: shot(kind), 90)
    for ch in range(6):
        for k in range(4):
            shot_(props, "prop/%d/%d" % (ch, k), lambda: prop(ch, k, random.Random(ch * 10 + k)), 46, 0.45)
    sizes = {"actors": pack("actors", actors, 2048, frames), "props": pack("props", props, 1024, frames)}

    for i in range(6):
        ground(i)
        cam.rotation_euler = (0, 0, 0)
        cam.location = (0, 0, 800)
        cam.data.ortho_scale = TILE
        scene.render.film_transparent = False
        scene.render.resolution_x = scene.render.resolution_y = TILE * 2
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.color_mode = "RGB"
        scene.render.image_settings.quality = 82
        scene.render.filepath = os.path.join(GAME, "art", "ground%d.jpg" % i)
        bpy.ops.render.render(write_still=True)
        clear()

    with open(os.path.join(GAME, "js", "sprites.js"), "w") as fh:
        fh.write("/* Generated by blender/build_sprites.py: do not edit.\n"
                 "   frame = [atlas, x, y, w, h, anchorX, anchorY] in atlas pixels. */\n\n"
                 "export const PPU = %d;\nexport const TILE = %d;\n\nexport const FRAMES = {\n" % (PPU, TILE))
        for k in sorted(frames):
            fh.write("  %s: %s,\n" % (json.dumps(k), json.dumps(frames[k], separators=(",", ":"))))
        fh.write("};\n")
    print("ATLASES", sizes, len(frames))


main()
