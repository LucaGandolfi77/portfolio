"""
Aviator: the stunt plane, its pilot with parachute, and the scenery, modelled
here from scratch and exported as one GLB.

    blender -b --factory-startup -P blender/build_models.py

writes models/aviator.glb. Z is up, the plane's nose points to +X.
Top-level nodes: plane (children: prop, pilot), chute, cloud0..2, island0..1,
balloon, runway, bird.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "models", "aviator.glb")
TAU = math.tau
_mats = {}
BUCKET = []


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def mat(hexcol, rough=0.5, metal=0.0, glow=0.0, alpha=1.0):
    key = (hexcol, rough, metal, glow, alpha)
    if key not in _mats:
        n = int(hexcol[1:], 16)
        rgb = (*[lin(((n >> s) & 255) / 255) for s in (16, 8, 0)], 1)
        m = bpy.data.materials.new("m%02d" % len(_mats))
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
    BUCKET.append(o)
    return o


def ball(c, r, material, sub=2, jitter=0.0, rng=None, smooth=True):
    rx, ry, rz = (r, r, r) if isinstance(r, (int, float)) else r
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        k = 1 + (rng.uniform(-jitter, jitter) if jitter else 0)
        v.co = Vector((c[0] + v.co.x * rx * k, c[1] + v.co.y * ry * k, c[2] + v.co.z * rz * k))
    return add(bm, material, smooth)


def cone(a, b, r1, material, r2=None, sides=12, smooth=False):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r1,
                          radius2=r1 if r2 is None else r2, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    return add(bm, material, smooth)


def box(c, s, material, bevel=0.05):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1)), verts=bm.verts)
    o = add(bm, material, False)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = min(bevel, min(s) * 0.45)
        mod.segments = 2
    return o


def loft(stations, material, sides=20, band=None):
    """Body along X. stations: (x, half width, half height, z). band: (i0, i1, mat)."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, math.cos(i / sides * TAU) * ry, z + math.sin(i / sides * TAU) * rz))
              for i in range(sides)] for x, ry, rz, z in stations]
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(sides):
            f = bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
            if band and band[0] <= k < band[1]:
                f.material_index = 1
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    o = add(bm, material)
    if band:
        o.data.materials.append(band[2])
    return o


def wing(chord_root, chord_tip, span, x, z, material, thick=0.14, dihedral=0.1, tipmat=None):
    """A wing with rounded tips, running along Y."""
    for side in (-1, 1):
        pts = []
        for i in range(0, 11):
            t = i / 10
            y = side * span * t
            chord = chord_root + (chord_tip - chord_root) * t
            if t > 0.8:
                chord *= max(0.25, math.sqrt(max(0, 1 - ((t - 0.8) / 0.2) ** 2)))
            pts.append((y, chord, z + dihedral * t))
        bm = bmesh.new()
        rows = []
        for y, c, zz in pts:
            prof = [(c * 0.5, 0), (c * 0.28, thick * 0.55), (-c * 0.1, thick * 0.45), (-c * 0.5, 0.01), (0, -thick * 0.35)]
            rows.append([bm.verts.new((x + px, y, zz + pz)) for px, pz in prof])
        for k, (a, b) in enumerate(zip(rows, rows[1:])):
            for i in range(5):
                f = bm.faces.new((a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]))
                if tipmat and k >= 7:
                    f.material_index = 1
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        o = add(bm, material, False)
        if tipmat:
            o.data.materials.append(tipmat)


def path(points, r, material, sides=7):
    for a, b in zip(points, points[1:]):
        cone(a, b, r, material, sides=sides, smooth=True)


def join(name, origin=(0, 0, 0), parent=None):
    """Bakes everything in BUCKET into one object with its origin at `origin`."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    mats = []
    for o in BUCKET:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        slots = []
        for m in me.materials:
            if m not in mats:
                mats.append(m)
            slots.append(mats.index(m))
        for p in me.polygons:
            p.material_index = slots[p.material_index]
        me.transform(Matrix.Translation(-Vector(origin)) @ o.matrix_world)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    mesh = bpy.data.meshes.new(name)
    for m in mats:
        mesh.materials.append(m)
    bm.to_mesh(mesh)
    bm.free()
    for o in BUCKET:
        bpy.data.objects.remove(o, do_unlink=True)
    BUCKET.clear()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = origin
    if parent:
        obj.parent = parent
        obj.location = Vector(origin) - parent.location
    return obj


RED, CREAM, DARK = "#e0313d", "#fff1d0", "#262a36"


def plane():
    red, cream, dark = mat(RED, 0.28, 0.15), mat(CREAM, 0.4), mat(DARK, 0.5, 0.4)
    steel, wood, gold = mat("#c7d0dd", 0.2, 0.9), mat("#a8672f", 0.45), mat("#ffc94a", 0.25, 0.8)
    loft([(-2.35, 0.04, 0.10, 0.22), (-1.9, 0.16, 0.24, 0.16), (-1.2, 0.30, 0.38, 0.08), (-0.4, 0.44, 0.50, 0.02),
          (0.4, 0.52, 0.55, 0.0), (1.05, 0.53, 0.55, 0.0), (1.2, 0.54, 0.56, 0.0), (1.75, 0.50, 0.52, 0.0), (1.9, 0.36, 0.38, 0.0)],
         red, 22, (5, 6, cream))
    # cowling, exhausts, spinner base
    loft([(1.45, 0.545, 0.565, 0), (1.62, 0.575, 0.595, 0), (1.95, 0.52, 0.54, 0), (2.02, 0.36, 0.38, 0)], steel, 22)
    cone((1.98, 0, 0), (2.08, 0, 0), 0.2, dark)
    for side in (-1, 1):
        for k in range(3):
            path([(1.45 - k * 0.2, side * 0.5, -0.18), (1.28 - k * 0.2, side * 0.62, -0.34)], 0.055, dark)
        # cream flash along the flank
        path([(1.15, side * 0.535, 0.05), (0.2, side * 0.50, 0.04), (-1.0, side * 0.335, 0.1), (-1.85, side * 0.17, 0.17)], 0.045, cream)
        ball((-0.55, side * 0.425, 0.04), (0.23, 0.04, 0.23), cream, 3)
        ball((-0.55, side * 0.452, 0.04), (0.14, 0.035, 0.14), mat("#2f6fd6", 0.3), 3)
        ball((-0.55, side * 0.475, 0.04), (0.065, 0.025, 0.065), red, 2)
    # biplane wings, struts, wires
    wing(1.15, 0.9, 2.9, 0.55, -0.34, red, 0.17, 0.2, cream)
    wing(1.15, 0.9, 3.05, 0.75, 0.98, cream, 0.17, 0.14, red)
    for side in (-1, 1):
        for x in (0.35, 0.95):
            cone((x - 0.12, side * 1.9, -0.2), (x + 0.1, side * 1.9, 1.04), 0.045, wood)
            cone((x, side * 0.34, 0.4), (x + 0.1, side * 0.5, 0.98), 0.035, dark)
        cone((0.4, side * 0.5, -0.3), (1.0, side * 1.9, 1.05), 0.012, steel, sides=5)
        cone((1.0, side * 0.5, -0.3), (0.4, side * 1.9, 1.05), 0.012, steel, sides=5)
        # wingtip lamps
        ball((0.55, side * 2.9, -0.13), 0.07, mat("#ff4040" if side < 0 else "#40ff90", 0.2, 0, 4))
    # tail
    wing(0.68, 0.45, 1.15, -1.98, 0.2, cream, 0.09, 0.02, red)
    bm = bmesh.new()
    prof = [(-1.45, 0.28), (-1.95, 1.12), (-2.22, 1.2), (-2.46, 0.98), (-2.42, 0.2)]
    a = [bm.verts.new((x, -0.045, z)) for x, z in prof]
    b = [bm.verts.new((x, 0.045, z)) for x, z in prof]
    bm.faces.new(a)
    bm.faces.new(b)
    for i in range(5):
        bm.faces.new((a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]))
    add(bm, red, False)
    for side in (-1, 1):
        box((-2.15, side * 0.056, 0.78), (0.34, 0.02, 0.12), cream, 0.01)
    # landing gear
    for side in (-1, 1):
        path([(0.9, side * 0.3, -0.45), (1.1, side * 0.66, -1.02)], 0.06, dark)
        path([(0.35, side * 0.3, -0.45), (1.1, side * 0.66, -1.02)], 0.045, dark)
        cone((1.1, side * 0.6, -1.05), (1.1, side * 0.76, -1.05), 0.3, mat("#17181d", 0.9), sides=20)
        cone((1.1, side * 0.77, -1.05), (1.1, side * 0.79, -1.05), 0.14, gold, sides=16)
        ball((1.1, side * 0.68, -0.82), (0.36, 0.14, 0.13), red, 3)
    path([(-1.9, 0, 0.0), (-2.1, 0, -0.34)], 0.04, dark)
    cone((-2.12, -0.05, -0.36), (-2.12, 0.05, -0.36), 0.1, mat("#17181d", 0.9))
    # cockpit rim and windscreen
    path([(0.42, math.cos(i / 16 * TAU) * 0.3, 0.52 + abs(math.sin(i / 16 * TAU)) * 0.0) for i in range(1)], 0.01, dark)
    for i in range(18):
        a0, a1 = i / 18 * TAU, (i + 1) / 18 * TAU
        cone((-0.12 + math.cos(a0) * 0.36, math.sin(a0) * 0.27, 0.52), (-0.12 + math.cos(a1) * 0.36, math.sin(a1) * 0.27, 0.52),
             0.05, wood, sides=6, smooth=True)
    box((0.36, 0, 0.68), (0.05, 0.46, 0.26), mat("#9fe3ff", 0.03, 0.2, 0.0, 1.0), 0.02)
    body = join("plane")

    # pilot (a child of the plane so that it can leave)
    skin, leather = mat("#f2bd93", 0.7), mat("#7a4a2a", 0.55)
    ball((-0.12, 0, 0.62), (0.22, 0.26, 0.2), mat("#2f6fd6", 0.8))
    ball((-0.1, 0, 0.93), 0.23, skin, 3)
    ball((-0.15, 0, 0.99), (0.25, 0.25, 0.21), leather, 3)
    for side in (-1, 1):
        ball((0.1, side * 0.085, 0.97), (0.04, 0.075, 0.075), gold)
        ball((0.13, side * 0.085, 0.97), (0.02, 0.052, 0.052), mat("#9fe3ff", 0.03, 0.4))
        ball((-0.14, side * 0.23, 0.9), (0.07, 0.04, 0.09), leather)
    ball((0.11, 0, 0.87), (0.03, 0.07, 0.025), mat("#7a2330", 0.6))
    join("pilot", (-0.12, 0, 0.7), body)

    # propeller: its origin sits on the shaft (it spins about X)
    cone((2.05, 0, 0), (2.42, 0, 0), 0.17, red, 0.015, 16, True)
    for s in (-1, 1):
        ball((2.13, 0, s * 0.62), (0.035, 0.13, 0.6), wood, 3)
        ball((2.13, 0, s * 1.1), (0.037, 0.115, 0.12), cream, 3)
    join("prop", (2.13, 0, 0), body)


def chute():
    """Pilot under a parachute, with the winnings in a sack. Origin at the pilot."""
    red, cream = mat("#ff5a5f", 0.7), mat(CREAM, 0.7)
    gores = 12
    for g in range(gores):
        bm = bmesh.new()
        rows = []
        for j in range(5):
            phi = j / 4 * 1.35
            row = []
            for i in range(3):
                th = (g + i / 2) / gores * TAU
                bulge = 1.0 if i != 1 else 1.07
                row.append(bm.verts.new((math.cos(th) * math.sin(phi) * 1.35 * bulge,
                                         math.sin(th) * math.sin(phi) * 1.35 * bulge,
                                         1.75 + math.cos(phi) * 0.95 * bulge)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(2):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
        add(bm, red if g % 2 else cream)
        th = g / gores * TAU
        if g % 2 == 0:
            cone((math.cos(th) * 1.32, math.sin(th) * 1.32, 1.96), (0, 0, 0.3), 0.012, mat("#e9e2d0"), sides=4)
    ball((0, 0, 0), (0.22, 0.22, 0.32), mat("#2f6fd6", 0.8))
    ball((0, 0, 0.48), 0.22, mat("#f2bd93", 0.7), 3)
    ball((-0.02, 0, 0.55), (0.24, 0.24, 0.19), mat("#7a4a2a", 0.55), 3)
    for side in (-1, 1):
        ball((side * 0.08, -0.2, 0.51), (0.065, 0.04, 0.065), mat("#ffc94a", 0.25, 0.8))
        path([(side * 0.18, 0, 0.18), (side * 0.34, -0.05, 0.48)], 0.065, mat("#2f6fd6", 0.8))
        path([(side * 0.1, 0, -0.24), (side * 0.2, -0.08, -0.66)], 0.08, mat("#33384a", 0.8))
        ball((side * 0.2, -0.12, -0.7), (0.1, 0.15, 0.08), mat("#4a2f1c", 0.7))
    ball((0.34, -0.1, -0.16), (0.24, 0.22, 0.24), mat("#c9a15e", 0.9), 2)
    cone((0.34, -0.1, 0.02), (0.34, -0.1, 0.16), 0.07, mat("#c9a15e", 0.9), 0.12, 8)
    ball((0.34, -0.32, -0.16), (0.09, 0.02, 0.09), mat("#3ecf6a", 0.5, 0, 0.6))
    join("chute")


def clouds():
    white = mat("#ffffff", 0.95, 0, 0.18)
    for n in range(3):
        rng = random.Random(40 + n)
        for i in range(9):
            x = (i - 4) * 0.55 + rng.uniform(-0.2, 0.2)
            r = (1.1 - abs(i - 4) * 0.16) * rng.uniform(0.8, 1.2)
            ball((x, rng.uniform(-0.4, 0.4), r * 0.35), (r, r * 0.8, r * 0.78), white, 3)
        join("cloud%d" % n)


def tree(x, y, z, s, rng):
    cone((x, y, z), (x, y, z + 0.5 * s), 0.09 * s, mat("#6a4529", 0.9), sides=6)
    if rng.random() < 0.5:
        for k in range(3):
            cone((x, y, z + (0.35 + k * 0.35) * s), (x, y, z + (0.95 + k * 0.35) * s), (0.48 - k * 0.11) * s,
                 mat("#2f7a45", 0.85), 0.01, 7)
    else:
        ball((x, y, z + 0.85 * s), (0.45 * s, 0.45 * s, 0.5 * s), mat(rng.choice(("#58a83e", "#71b84a")), 0.85), 1, 0.2, rng, False)


def islands():
    """Strips of countryside, 24 units long, that tile end to end along X."""
    for n in range(2):
        rng = random.Random(7 + n)
        box((0, 0, -0.9), (24, 6, 1.8), mat("#6fb544", 0.95), 0)
        box((0, -3.02, -4.6), (24, 0.1, 8.8), mat("#8a6a42", 0.95), 0)
        box((0, -3.08, -3.0), (24, 0.06, 0.35), mat("#75583a", 0.95), 0)
        for _ in range(34):   # pebbles in the soil
            ball((rng.uniform(-11.6, 11.6), -3.08, rng.uniform(-6.5, -0.8)), (rng.uniform(0.12, 0.3), 0.08, rng.uniform(0.08, 0.18)), mat("#a8875a", 0.95), 1, 0.2, rng, False)
        for _ in range(7):
            x, r = rng.uniform(-9.5, 9.5), rng.uniform(1.4, 2.6)
            ball((x, rng.uniform(0.4, 2.2), -0.2), (r, r * 0.6, r * 0.55), mat(rng.choice(("#5fa83c", "#7cc04c", "#4f9636")), 0.95), 2, 0.1, rng, False)
        for _ in range(26):
            tree(rng.uniform(-11.4, 11.4), rng.uniform(-2.6, 1.8), 0, rng.uniform(0.6, 1.15), rng)
        for _ in range(4):
            x, y = rng.uniform(-10, 10), rng.uniform(-2.2, -0.4)
            box((x, y, 0.35), (0.9, 0.7, 0.7), mat(rng.choice(("#fff1d0", "#ffd9a0", "#d9ecff")), 0.8))
            cone((x, y, 0.7), (x, y, 1.25), 0.75, mat(rng.choice(("#d8462f", "#8a4fb5", "#2f6fd6")), 0.6), 0.01, 4)
            box((x, y - 0.36, 0.28), (0.22, 0.04, 0.4), mat("#5a3822"), 0)
            box((x + 0.28, y - 0.36, 0.45), (0.2, 0.04, 0.2), mat("#ffe27a", 0.3, 0, 1.5), 0)
        if n == 1:   # a windmill
            cone((2, -1.0, 0), (2, -1.0, 2.4), 0.6, mat("#efe6d2", 0.8), 0.35, 8)
            cone((2, -1.0, 2.4), (2, -1.0, 3.0), 0.46, mat("#d8462f"), 0.01, 8)
            for k in range(4):
                a = k / 4 * TAU + 0.4
                path([(2, -1.55, 2.3), (2 + math.cos(a) * 1.4, -1.55, 2.3 + math.sin(a) * 1.4)], 0.05, mat("#6a4529"))
                box((2 + math.cos(a) * 0.95, -1.57, 2.3 + math.sin(a) * 0.95), (0.34, 0.03, 0.34), mat("#fff1d0"), 0.02)
        join("island%d" % n)


def runway():
    box((0, 0, -0.04), (24, 2.6, 0.1), mat("#4a4f5c", 0.95), 0)
    for i in range(-11, 12, 2):
        box((i, 0, 0.02), (1.0, 0.14, 0.04), mat("#fdf3c0", 0.6, 0, 0.4), 0)
    for i in range(-11, 12, 3):
        for y in (-1.45, 1.45):
            ball((i, y, 0.1), 0.09, mat("#ffb02e", 0.3, 0, 5))
    box((-6, 2.6, 0.7), (3.6, 1.8, 1.4), mat("#8fa4bf", 0.5, 0.4))
    cone((-7.8, 2.6, 1.35), (-4.2, 2.6, 1.35), 0.95, mat("#c8503c", 0.5, 0.2), sides=20, smooth=True)
    box((-6, 1.68, 0.55), (2.2, 0.06, 1.1), mat("#2b3040"), 0)
    cone((4, 2.4, 0), (4, 2.4, 2.4), 0.24, mat("#e8e4da"), 0.2, 8)
    box((4, 2.4, 2.65), (0.9, 0.9, 0.55), mat("#9fe3ff", 0.1, 0.3, 0.4))
    cone((4, 2.4, 2.9), (4, 2.4, 3.25), 0.75, mat("#c8503c"), 0.01, 4)
    cone((8, 1.9, 0), (8, 1.9, 1.5), 0.05, mat("#c7d0dd", 0.3, 0.8))
    for k in range(5):
        cone((8 + k * 0.22, 1.9, 1.45 - k * 0.02), (8.22 + k * 0.22, 1.9, 1.43 - k * 0.02), 0.2 - k * 0.025,
             mat(("#ff6a2c", "#ffffff")[k % 2], 0.8), 0.175 - k * 0.025, 10)
    join("runway")


def balloon():
    cols = ("#ff5a5f", "#ffd166", "#3ec9c0", "#fff1d0")
    n = 16
    for g in range(n):
        bm = bmesh.new()
        prof = [(0.25, -0.2), (0.7, 0.15), (1.2, 0.8), (1.35, 1.5), (1.1, 2.15), (0.6, 2.55), (0.02, 2.7)]
        rows = [[bm.verts.new((math.cos((g + i) / n * TAU) * r, math.sin((g + i) / n * TAU) * r, z)) for i in (0, 1)] for r, z in prof]
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[0], a[1], b[1], b[0]))
        add(bm, mat(cols[g % 4], 0.6))
    box((0, 0, -0.95), (0.55, 0.55, 0.42), mat("#a8672f", 0.9))
    for x in (-0.24, 0.24):
        for y in (-0.24, 0.24):
            cone((x, y, -0.75), (x * 0.9, y * 0.9, -0.18), 0.015, mat("#6a4529"), sides=4)
    ball((0, 0, -0.5), 0.1, mat("#ffb02e", 0.4, 0, 5))
    join("balloon")


def bird():
    dark = mat("#2b3040", 0.8)
    ball((0, 0, 0), (0.22, 0.1, 0.1), dark)
    cone((0.2, 0, 0.01), (0.34, 0, 0), 0.045, mat("#ffb02e"), 0.005, 6)
    for side in (-1, 1):
        path([(0, 0, 0.02), (-0.04, side * 0.28, 0.2), (-0.14, side * 0.55, 0.1)], 0.028, dark, 5)
    join("bird")


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
plane()
chute()
clouds()
islands()
runway()
balloon()
bird()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=False,
                          export_animations=False, export_normals=True, export_texcoords=False)
print("GLB", os.path.getsize(OUT), {o.name: len(o.data.polygons) for o in bpy.data.objects})
