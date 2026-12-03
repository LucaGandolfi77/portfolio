"""
Mustang PWA: every aircraft, ground unit, ship and terrain prop, modelled
here and rendered to two sprite atlases (CC0 original work, no imports).

    node blender/export-units.mjs
    blender -b --factory-startup -P blender/build_sprites.py

writes art/units.png, art/terrain.png and src/sprites.js.
One Blender unit is one logical game pixel; screen up is +Y, height is +Z.
"""
import json
import math
import os
import random
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
PPU = 4            # atlas pixels per logical pixel
TAU = math.tau

with open(os.path.join(HERE, "units.json")) as fh:
    DATA = json.load(fh)


# ---------------------------------------------------------------- materials
def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


_mats = {}


def mat(hexcol, rough=0.55, metal=0.0, factor=1.0):
    key = (hexcol, rough, metal, factor)
    if key not in _mats:
        n = int(hexcol[1:], 16)
        rgb = [min(1.0, ((n >> s) & 255) / 255 * factor) for s in (16, 8, 0)]
        m = bpy.data.materials.new("m%d" % len(_mats))
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*[lin(v) for v in rgb], 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        _mats[key] = m
    return _mats[key]


def shade(hexcol, f):
    n = int(hexcol[1:], 16)
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(((n >> s) & 255) * f))) for s in (16, 8, 0))


# ---------------------------------------------------------------- geometry
PARTS = []


def obj_from(bm, material, smooth=False):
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


def loft(stations, material, sides=12, x=0.0, z=0.0, smooth=False):
    """Body of revolution along Y. stations: (y, half width, half height[, z])."""
    bm = bmesh.new()
    rings = []
    for st in stations:
        y, rx, rz = st[:3]
        dz = st[3] if len(st) > 3 else 0.0
        rings.append([bm.verts.new((x + math.cos(i / sides * TAU) * rx, y,
                                    z + dz + math.sin(i / sides * TAU) * rz)) for i in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    return obj_from(bm, material, smooth)


def prism(points, z0, z1, material, bevel=0.0, taper=1.0):
    """Extrudes a plan-view polygon from z0 to z1."""
    bm = bmesh.new()
    cx = sum(p[0] for p in points) / len(points)
    cy = sum(p[1] for p in points) / len(points)
    lo = [bm.verts.new((px, py, z0)) for px, py in points]
    hi = [bm.verts.new((cx + (px - cx) * taper, cy + (py - cy) * taper, z1)) for px, py in points]
    n = len(points)
    bm.faces.new(lo)
    bm.faces.new(hi)
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    o = obj_from(bm, material)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
    return o


def box(cx, cy, cz, sx, sy, sz, material, bevel=0.25, taper=1.0):
    return prism([(cx - sx / 2, cy - sy / 2), (cx + sx / 2, cy - sy / 2),
                  (cx + sx / 2, cy + sy / 2), (cx - sx / 2, cy + sy / 2)],
                 cz - sz / 2, cz + sz / 2, material, bevel, taper)


def cyl(a, b, r, material, sides=10, r2=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r,
                          radius2=r if r2 is None else r2, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    return obj_from(bm, material)


def ball(c, rx, ry, rz, material, sub=2, jitter=0.0, smooth=False, rng=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        k = 1 + (rng.uniform(-jitter, jitter) if jitter else 0)
        v.co = Vector((c[0] + v.co.x * rx * k, c[1] + v.co.y * ry * k, c[2] + v.co.z * rz * k))
    return obj_from(bm, material, smooth)


def disc(cx, cy, z, r, material, sides=20, squash=1.0):
    return prism([(cx + math.cos(i / sides * TAU) * r, cy + math.sin(i / sides * TAU) * r * squash)
                  for i in range(sides)], z, z + 0.12, material)


def star(cx, cy, z, r, material):
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        k = r if i % 2 == 0 else r * 0.42
        pts.append((cx + math.cos(a) * k, cy + math.sin(a) * k))
    return prism(pts, z, z + 0.14, material)


# ---------------------------------------------------------------- aircraft
def marking(kind, x, y, z, r):
    if kind == "us":
        disc(x, y, z, r, mat("#1d3a6e"))
        star(x, y, z + 0.08, r * 0.98, mat("#f4f4f0"))
    elif kind == "japan":
        disc(x, y, z, r * 1.08, mat("#f4f0e6"))
        disc(x, y, z + 0.08, r * 0.88, mat("#c3231c"))
    else:  # plain straight-sided cross
        for w, h, col, dz in ((2.3, 1.0, "#f2f2ee", 0), (2.0, 0.55, "#17181a", 0.08)):
            box(x, y, z + dz, r * w, r * h, 0.12, mat(col), 0)
            box(x, y, z + dz + 0.02, r * h, r * w, 0.12, mat(col), 0)


def wing_surface(points, z_root, z_tip, thick, material):
    """Right-hand wing outline (x >= 0) mirrored, thin at the tips (dihedral)."""
    span = max(p[0] for p in points)
    for side in (-1, 1):
        bm = bmesh.new()
        lo, hi = [], []
        for px, py in points:
            t = px / span
            z = z_root + (z_tip - z_root) * t
            h = thick * (1 - 0.65 * t)
            lo.append(bm.verts.new((side * px, py, z - h / 2)))
            hi.append(bm.verts.new((side * px, py, z + h / 2)))
        n = len(points)
        bm.faces.new(lo)
        bm.faces.new(hi)
        for i in range(n):
            bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        o = obj_from(bm, material)
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = thick * 0.28
        mod.segments = 2


def nacelle(x, y_front, length, r, cowl, body, prop):
    loft([(y_front, r * 0.82, r * 0.82), (y_front - r * 0.35, r, r), (y_front - length * 0.45, r * 0.95, r * 0.95),
          (y_front - length, r * 0.25, r * 0.25)], body, 12, x, 0.2)
    loft([(y_front + 0.15, r * 0.86, r * 0.86), (y_front - r * 0.7, r * 1.08, r * 1.08)], cowl, 12, x, 0.2)
    if prop:
        disc_y = y_front + 0.2
        loft([(disc_y, r * 0.42, r * 0.42), (disc_y + r * 0.9, r * 0.06, r * 0.06)], mat("#d9b23a", 0.35, 0.4), 10, x, 0.2)
    else:
        loft([(y_front + 0.25, r * 0.55, r * 0.55), (y_front, r * 0.55, r * 0.55)], mat("#121316"), 12, x, 0.2)


def aircraft(shape, s, body, wing, trim, mark, style=""):
    span, sweep, tail, L, nose = s["span"], s["sweep"], s["tail"], s["len"], s["nose"]
    eng, prop = s["eng"], s["prop"]
    mb = mat(body, 0.45, 0.25)
    mw = mat(wing, 0.5, 0.2)
    md = mat(shade(wing, 0.62), 0.6)
    mt = mat(trim, 0.4, 0.1)
    glass = mat("#7fc4e8", 0.08, 0.6)
    dark = mat("#202328", 0.6, 0.3)
    fat = nose * {"radial": 0.74, "light": 0.72, "heavy": 0.8, "bomber": 0.86, "boss": 1.05, "phantom": 1.0}.get(shape, 0.82)
    rng = random.Random(shape)

    # wing planform
    lead_root, lead_tip, trail = sweep * 0.85, sweep * 0.05, -L * 0.34
    if shape in ("dart", "phantom"):
        trail_tip, trail_root = -L * 0.45, -L * 0.2
        pts = [(0, L * 0.45), (span * 0.35, lead_root * 0.8), (span, lead_tip - L * 0.18), (span, trail_tip),
               (span * 0.45, trail_root - 1), (0, trail_root - L * 0.18)]
    elif shape == "aegis":
        pts = [(0, lead_root + 2)] + [(span * math.sin(a), (L * 0.17 + 2) * math.cos(a) - L * 0.06 if a > 0 else 0)
                                      for a in [i * math.pi / 10 for i in range(1, 10)]] + [(0, trail - 1)]
    else:
        pts = [(0, lead_root + 1), (span * 0.55, (lead_root + lead_tip) / 2 + 0.8), (span * 0.9, lead_tip),
               (span, lead_tip - L * 0.07), (span * 0.99, trail + L * 0.13), (span * 0.9, trail + L * 0.07),
               (span * 0.4, trail - 0.5), (0, trail - 1.2)]
    wing_surface(pts, -0.2, 1.0, max(1.3, nose * 0.42), mw)

    # panel lines, ailerons, wing guns
    top = nose * 0.22
    for side in (-1, 1):
        for fx in (0.34, 0.66):
            cyl((side * span * fx, lead_root * (1 - fx) + lead_tip * fx - 1, -0.2 + 1.2 * fx + top * (1 - fx * 0.6) - 0.2),
                (side * span * fx, trail + L * 0.1, -0.2 + 1.2 * fx + top * (1 - fx * 0.6) - 0.2), 0.14, md, 5)
        if shape not in ("dart", "phantom"):
            cyl((side * span * 0.5, lead_root * 0.4, 0.2), (side * span * 0.5, lead_root * 0.4 + L * 0.2, 0.2), 0.32, dark, 6)
            box(side * span * 0.96, lead_tip - L * 0.14, 1.15, span * 0.09, L * 0.13, 0.35, mt, 0.1)

    # tail
    twin = shape in ("raider", "bomber", "gunship", "warden", "boss")
    ty = -L * 0.62
    if shape != "phantom":
        wing_surface([(0, ty + L * 0.14), (tail * 0.8, ty + L * 0.02), (tail, ty - L * 0.05),
                      (tail * 0.92, ty - L * 0.14), (0, ty - L * 0.12)], 0.7, 0.9, 0.8, mw)
    for fx in ([-tail * 0.92, tail * 0.92] if twin else [0]):
        bm = bmesh.new()
        prof = [(ty + L * 0.2, 0.8), (ty - L * 0.06, 0.8 + L * 0.27), (ty - L * 0.17, 0.8 + L * 0.24), (ty - L * 0.17, 0.4)]
        a = [bm.verts.new((fx - 0.4, y, z)) for y, z in prof]
        b = [bm.verts.new((fx + 0.4, y, z)) for y, z in prof]
        bm.faces.new(a)
        bm.faces.new(b)
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
        obj_from(bm, mt)

    # fuselage
    inline = shape in ("heavy", "interceptor", "jet", "dart", "phantom")
    nose_y = L * (0.98 if inline or eng != 1 else 0.82)
    loft([(nose_y, fat * (0.22 if inline or eng != 1 else 0.7), fat * (0.22 if inline or eng != 1 else 0.7)),
          (L * 0.68, fat * (0.72 if inline else 0.96), fat * 0.92), (L * 0.3, fat, fat * 1.05),
          (-L * 0.15, fat * 0.9, fat), (-L * 0.55, fat * 0.45, fat * 0.65, 0.3), (-L * 0.8, fat * 0.12, fat * 0.2, 0.6)],
         mb, 14)

    # nose / engines
    if eng == 1:
        if inline:
            loft([(nose_y + 0.2, fat * 0.26, fat * 0.26), (nose_y + L * 0.12, 0.15, 0.15)], mt, 12)
            loft([(nose_y - L * 0.12, fat * 0.62, fat * 0.62), (nose_y + 0.1, fat * 0.3, fat * 0.3)], mt, 14)
            for side in (-1, 1):
                for k in range(4):
                    box(side * fat * 0.82, L * (0.62 - k * 0.07), fat * 0.5, 0.7, 0.7, 0.55, dark, 0.15)
        else:
            nacelle(0, L * 0.9, L * 0.4, fat * 1.08, mt, mb, prop)
            for i in range(9):          # cylinder heads inside the cowling
                a = i / 9 * TAU
                ball((math.cos(a) * fat * 0.62, L * 0.91, 0.2 + math.sin(a) * fat * 0.62), 0.4, 0.3, 0.4, dark, 1)
    elif eng >= 2:
        offs = [0.24, 0.55] if eng == 4 else [0.4]
        for o in offs:
            for side in (-1, 1):
                x = side * span * o
                r = fat * (0.52 if eng == 4 else 0.62)
                y = lead_root * (1 - o) + lead_tip * o + L * (0.22 if eng == 4 else 0.28)
                nacelle(x, y, L * (0.45 if eng == 4 else 0.62), r, mt, mb, prop)
    if not prop and shape in ("jet", "interceptor"):
        for side in (-1, 1):
            nacelle(side * span * 0.34, L * 0.2, L * 0.55, nose * 0.62, mt, mw, False)
    if shape == "warden":
        for side in (-1, 1):
            loft([(0, fat * 0.4, fat * 0.4), (-L * 0.78, fat * 0.18, fat * 0.18)], mb, 10, side * tail * 0.92, 0.4)

    # glazing and turrets
    if eng >= 2:
        ball((0, nose_y - L * 0.1, fat * 0.35), fat * 0.62, L * 0.13, fat * 0.7, glass, 2)
        box(0, L * 0.42, fat * 0.98, fat * 1.0, L * 0.14, fat * 0.45, glass, 0.4, 0.6)
        for ty_, r in ((L * 0.1, 0.5), (-L * 0.36, 0.42)):
            ball((0, ty_, fat * 0.95), fat * r, fat * r, fat * r * 0.8, glass, 2)
            for side in (-1, 1):
                cyl((side * fat * 0.16, ty_, fat * 1.35), (side * fat * 0.16, ty_ - fat * 1.1, fat * 1.35), 0.22, dark, 5)
    else:
        cy = L * 0.14
        ball((0, cy, fat * 0.88), fat * 0.56, L * 0.2, fat * 0.58, glass, 3, smooth=True)
        box(0, cy + L * 0.04, fat * 1.44, fat * 1.0, 0.35, 0.25, dark, 0)
        box(0, cy - L * 0.2, fat * 0.9, fat * 0.5, L * 0.12, fat * 0.35, mb, 0.3, 0.5)

    # identification band and markings
    loft([(-L * 0.3, fat * 0.84, fat * 0.92, 0.05), (-L * 0.4, fat * 0.7, fat * 0.84, 0.15)], mt, 14)
    if shape not in ("dart",):
        mx = span * (0.76 if eng >= 2 else 0.64)
        my = (lead_root * 0.36 + lead_tip * 0.64 + trail) / 2 + 0.6
        r = min(span * 0.14, L * 0.17, 5.4)
        for side in (-1, 1):
            marking(mark, side * mx, my, 0.9 + max(1.3, nose * 0.42) * 0.3, r)

    # unit-specific extras
    if style in ("ace", "player"):
        for side in (-1, 1):
            box(side * span * 0.3, (lead_root + trail) / 2, 0.9 + nose * 0.08, span * 0.06, (lead_root - trail) * 0.9, 0.3, mt, 0.1)
    if style == "kamikaze":
        ball((0, -L * 0.05, -fat * 0.2), fat * 1.05, fat * 1.5, fat * 0.7, mat("#c3231c"), 1)
    if style in ("splitter", "minelayer"):
        for side in (-1, 1):
            ball((side * span * 0.3, -L * 0.05, -2.4), 2.4, 5.0, 2.0, dark, 2)
    if style == "gunner" or shape == "gunship":
        for side in (-1, 1):
            cyl((side * fat * 0.9, L * 0.2, -0.4), (side * fat * 0.9, L * 0.95, -0.4), 0.6, dark, 6)
    if shape == "boss":
        for side in (-1, 1):
            ball((side * span * 0.4, lead_root * 0.35, 2.0), 2.4, 2.4, 1.8, glass, 2)
            cyl((side * span * 0.4, lead_root * 0.35, 3.0), (side * span * 0.4, lead_root * 0.35 - 6, 3.0), 0.55, dark, 6)
            for k in range(5):
                box(side * (span * 0.66 + k * 3.0), trail + L * 0.16, 1.2, 1.6, 1.6, 0.25, mt, 0.1)
    for _ in range(int(span * 0.5)):    # weathering: a few darker access panels
        side = rng.choice((-1, 1))
        fx = rng.uniform(0.15, 0.55)
        box(side * span * fx, rng.uniform(trail * 0.5, lead_root * 0.3), -0.2 + 1.2 * fx + max(1.3, nose * 0.42) * (1 - 0.65 * fx) * 0.5,
            rng.uniform(0.8, 2.0), rng.uniform(0.5, 1.4), 0.08, md, 0)


def build_air(entry):
    s = DATA["shapes"][entry["shape"]]
    mark = "cross" if entry["theatre"] == "overlord" else "us"
    if entry["unit"] == "yashichi":
        mark = "us"
    aircraft(entry["shape"], s, entry["body"], entry["wing"], entry["trim"], mark, entry["unit"])


def build_player(entry):
    s = DATA["shapes"][entry["shape"]]
    wingman = entry["key"].startswith("wingman")
    if entry["theatre"] == "overlord":   # silver P-51 with a red spinner
        aircraft(entry["shape"], s, "#d3d8de", "#bcc3cc", "#d8352a", "us", "" if wingman else "player")
        if not wingman:
            box(0, s["len"] * 0.5, s["nose"] * 0.82, 1.4, s["len"] * 0.4, 0.3, mat("#2f3b2a"), 0.1)
    else:                                # grey-green A6M with a black cowling
        aircraft(entry["shape"], s, "#b9c2a6", "#a3ad90", "#2b2d30", "japan", "")


# ---------------------------------------------------------------- ground
def treads(w, d, y, dark):
    for side in (-1, 1):
        box(0, side * y, 2.2, w, d, 4.4, dark, 1.8)
        for i in range(5):
            x = -w / 2 + 2.6 + i * (w - 5.2) / 4
            cyl((x, side * (y + d / 2), 2.0), (x, side * (y + d / 2 + 0.4), 2.0), 1.7, mat("#2c2e22"), 10)


def wheel(x, y, r):
    for side in (-1, 1):
        cyl((x, side * y - 1.1, r), (x, side * y + 1.1, r), r, mat("#1c1d1c", 0.9), 12)
        cyl((x, side * (y + 1.15), r), (x, side * (y + 1.3), r), r * 0.45, mat("#8b8a70"), 8)


def sandbags(rx, ry, n, gap=()):
    for i in range(n):
        a = i / n * TAU
        if i in gap:
            continue
        o = ball((math.cos(a) * rx, math.sin(a) * ry, 1.2), 2.6, 1.7, 1.4, mat("#a9956a", 0.95), 2, smooth=True)
        c = Vector((math.cos(a) * rx, math.sin(a) * ry, 1.2))
        o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(a + math.pi / 2, 4, "Z") @ Matrix.Translation(-c))


def ground(art):
    body = mat("#78805a", 0.6, 0.2)
    dark = mat("#454a33", 0.7, 0.2)
    light = mat("#97a06e", 0.55, 0.2)
    steel = mat("#33372c", 0.4, 0.6)
    glass = mat("#9cc8e0", 0.1, 0.5)
    if art == "tank":
        treads(28, 5, 6, dark)
        prism([(-13, -5), (12, -5), (14, -2), (14, 2), (12, 5), (-13, 5)], 3, 7.4, body, 0.8)
        box(-9, 0, 7.8, 6, 7, 1, dark, 0.2)
        for k in range(4):
            box(-11 + k * 1.4, 0, 8.4, 0.5, 6, 0.4, steel, 0)
        loft([(-5, 4.2, 2.4), (0, 5.4, 3.0), (5, 3.6, 2.2)], light, 10, -1, 9.2)
        PARTS[-1].data.transform(Matrix.Translation((-1, 0, 0)) @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Translation((1, 0, 0)))
        cyl((3, 0, 9.8), (18, 0, 11.6), 1.0, steel)
        cyl((15.5, 0, 11.3), (18.5, 0, 11.66), 1.45, steel)
        cyl((-3, 1.5, 11.4), (-3, 1.5, 12.8), 1.8, dark)
        star(-1, -1, 12.35, 1.8, mat("#d8d4c0"))
    elif art == "truck":
        for x in (-8, -3, 8):
            wheel(x, 5, 2.8)
        box(-1, 0, 4.2, 25, 8, 1.8, dark)
        loft([(-6.5, 5, 3.6), (6.5, 5, 3.6)], mat("#8d8560", 0.95), 12, 0, 0)
        PARTS[-1].data.transform(Matrix.Translation((-5, 0, 8)) @ Matrix.Rotation(-math.pi / 2, 4, "Z"))
        for x in (-10, -5, 0):
            for k in range(9):
                a = k / 9 * math.pi
                ball((x, math.cos(a) * 5.05, 8 + math.sin(a) * 3.65), 0.45, 0.45, 0.45, mat("#6c6547"), 1)
        box(7, 0, 8, 6, 8.4, 6, body, 1.2, 0.85)
        box(8.4, 0, 9.4, 3.4, 8.0, 2.4, glass, 0.4, 0.85)
        box(11.4, 0, 6, 3.4, 7, 3, light, 0.8)
        for side in (-1, 1):
            ball((13.2, side * 2.4, 6.2), 0.5, 0.8, 0.8, mat("#ffe9a8", 0.2), 1)
    elif art == "gun":
        for side in (-1, 1):
            cyl((0, 0, 3.2), (-15, side * 7, 0.8), 0.9, dark)
        wheel(0, 6.4, 3.4)
        box(0, 0, 4, 6, 10, 3, body)
        for side in (-1, 1):
            prism([(1.5, side * 1.5), (3.4, side * 1.5), (2.4, side * 7.5), (0.8, side * 7.5)], 3.5, 11, light, 0.4)
        cyl((0, 0, 7), (16, 0, 12.5), 1.2, steel)
        cyl((-4, 0, 5.8), (5, 0, 8.7), 2.0, body)
        for k in range(3):
            cyl((-8, -3 + k * 3, 0.9), (-5, -3 + k * 3, 0.9), 0.9, mat("#c9a14a", 0.3, 0.8))
    elif art == "flak":
        sandbags(12.5, 9.5, 18, (13, 14))
        cyl((0, 0, 0), (0, 0, 3.4), 6.5, dark, 14)
        cyl((0, 0, 3.4), (0, 0, 6), 3.8, body, 12)
        box(-1.5, 0, 7.6, 6, 6.5, 3, light, 0.7)
        for side in (-1, 1):
            cyl((0, side * 1.5, 8), (8, side * 1.5, 19), 0.75, steel)
            cyl((6.8, side * 1.5, 17.35), (8.6, side * 1.5, 19.8), 1.15, steel)
        ball((-3, 4, 9), 1.4, 1.4, 1.4, mat("#4a4f38"), 2)
        ball((-3, 4, 7), 1.2, 1.2, 2.0, body, 1)
    elif art == "radar":
        box(0, 0, 1.2, 18, 12, 2.4, mat("#8c877a", 0.9), 0.5)
        box(-5, 2, 5, 7, 6, 5.5, body, 0.5)
        box(-5, -1.2, 5.2, 2.4, 0.3, 2.4, glass, 0.1)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cyl((3 + sx * 4, sy * 3, 2.4), (3 + sx * 0.8, sy * 0.8, 14), 0.5, steel, 6)
        for z in (6, 10):
            box(3, 0, z, 5.6 - z * 0.25, 4.4 - z * 0.2, 0.5, steel, 0)
    elif art == "radar-dish":
        for i in range(-4, 5):
            x = i * 2.1
            cyl((x, abs(i) ** 2 * 0.13, -3.6), (x, abs(i) ** 2 * 0.13, 3.6), 0.35, light, 6)
        for z in (-3.6, 0, 3.6):
            for i in range(-4, 4):
                cyl((i * 2.1, i * i * 0.13, z), ((i + 1) * 2.1, (i + 1) ** 2 * 0.13, z), 0.4, light, 6)
        cyl((0, 0, 0), (0, -3.5, 0), 0.35, steel, 6)
        ball((0, -3.7, 0), 0.8, 0.8, 0.8, mat("#d8352a"), 1)
    elif art == "sniper":
        for side in (-1, 1):
            cyl((-2, 0, 4), (-16, side * 8, 0.8), 1.0, dark)
        wheel(1, 7, 3.2)
        box(0, 0, 4.4, 12, 11, 3.2, body, 0.8)
        box(-1, 0, 8.2, 9, 8, 4.4, light, 1.4, 0.7)
        cyl((0, 0, 7.4), (23, 0, 13), 0.9, steel)
        cyl((2, 0, 7.9), (10, 0, 9.8), 1.7, body)
        box(23, 0, 13, 4, 3, 2.4, steel, 0.4)
        cyl((-3, 2, 11), (3, 2, 12), 0.9, steel)
        ball((3.2, 2, 12.05), 0.5, 1.0, 1.0, glass, 1)
    elif art == "bunker":
        concrete = mat("#97927f", 0.95)
        prism([(-19, -8), (-12, -14), (12, -14), (19, -8), (19, 8), (12, 14), (-12, 14), (-19, 8)], 0, 6, concrete, 1.2, 0.86)
        prism([(-12, -7), (-7, -10), (7, -10), (12, -7), (12, 7), (7, 10), (-7, 10), (-12, 7)], 6, 10.5, mat("#a8a38f", 0.95), 1.4, 0.8)
        box(0, -9.6, 7.6, 16, 1.4, 2.2, mat("#141414"), 0.2)
        cyl((2, -8, 7.6), (6, -16, 7.6), 0.8, steel)
        cyl((-3, 1, 10.5), (-3, 1, 13), 3.2, body, 12)
        cyl((-3, 1, 12), (7, 1, 13.4), 0.9, steel)
        rng = random.Random(7)
        for _ in range(26):
            ball((rng.uniform(-11, 11), rng.uniform(-7, 8), 10.5), 1.2, 1.2, 0.5,
                 mat(rng.choice(("#5f6b3a", "#4d5a31", "#707a46"))), 1, 0.3, rng=rng)


# ---------------------------------------------------------------- sea (bow towards -Y)
def hull(outline, z0, z1, material, flare=1.06):
    return prism(outline, z0, z1, material, 0.9, flare)


def turret(y, z, r, back=False, barrels=2):
    steel = mat("#2f363d", 0.4, 0.6)
    light = mat("#9aa8b4", 0.5, 0.3)
    cyl((0, y, z), (0, y, z + 1.2), r * 1.1, mat("#46525d"), 16)
    ball((0, y, z + 1.4), r * 0.85, r, r * 0.55, light, 2)
    d = 1 if back else -1
    for i in range(barrels):
        x = (i - (barrels - 1) / 2) * r * 0.55
        cyl((x, y + d * r * 0.5, z + 2.6), (x, y + d * r * 2.1, z + 2.9), 0.55, steel, 8)


def ship_unit(art):
    body = mat("#77848f", 0.55, 0.3)
    dark = mat("#4a545d", 0.6, 0.3)
    light = mat("#a0adb9", 0.5, 0.25)
    deck = mat("#a88e64", 0.85)
    steel = mat("#2f363d", 0.4, 0.6)
    glass = mat("#8cc0dc", 0.1, 0.6)
    red = mat("#8e3a30", 0.7)
    if art == "ship":
        out = [(0, -57), (7, -48), (15, -34), (19, -14), (19, 26), (15, 40), (0, 44), (-15, 40), (-19, 26), (-19, -14), (-15, -34), (-7, -48)]
        hull(out, 0, 6, body)
        prism([(x * 0.84, y * 0.92 - 1) for x, y in out], 6, 6.5, deck)
        for y in range(-46, 36, 6):
            box(0, y, 6.62, 24 if abs(y + 6) < 32 else 12, 0.35, 0.1, mat("#7c6747"), 0)
        box(0, 8, 8.5, 18, 28, 4, light, 0.8)
        box(0, 0, 12.6, 12, 10, 4.4, body, 0.8, 0.8)
        box(0, -4.6, 13.8, 9, 1.2, 1.6, glass, 0.2)
        cyl((0, 2, 14), (0, 2, 25), 0.7, steel)
        box(0, 2, 21, 12, 0.7, 0.7, steel, 0)
        for y in (11, 19):
            cyl((0, y, 10), (0, y + 2, 18), 3.4, dark, 14)
            cyl((0, y + 1.8, 17.2), (0, y + 2.2, 18.8), 3.0, steel, 14)
        turret(-30, 6.5, 7.5, barrels=3)
        turret(-17, 8.5, 6.5)
        cyl((0, -17, 6), (0, -17, 8.5), 6.2, dark, 16)
        turret(31, 6.5, 6.8, back=True, barrels=3)
        for side in (-1, 1):
            for y in (-6, 4, 14, 22):
                cyl((side * 12, y, 10.5), (side * 12, y, 12), 1.7, dark, 10)
                cyl((side * 12, y, 12), (side * 17, y, 13.4), 0.35, steel, 6)
            ball((side * 8, 17, 11.6), 1.6, 4.4, 1.3, mat("#d8d2c0"), 2)
    elif art == "sub":
        loft([(-34, 0.6, 0.8), (-24, 7, 4), (-8, 11, 5.4), (10, 10, 5.2), (24, 5.6, 3.6), (33, 0.8, 1)], mat("#56636d", 0.45, 0.5), 18, 0, 3)
        prism([(0, -30), (4, -16), (4, 18), (0, 28), (-4, 18), (-4, -16)], 7.2, 8.6, dark, 0.4)
        box(0, -1, 11.5, 8, 15, 6.5, light, 2.4, 0.82)
        box(0, -4, 15, 4, 4, 0.8, steel, 0.2)
        cyl((0, 1, 14), (0, 1, 23), 0.55, steel)
        cyl((1.8, 3, 14), (1.8, 3, 20), 0.4, steel)
        cyl((0, -15, 9), (0, -15, 11), 2.6, dark)
        cyl((0, -15, 11), (0, -24, 11.8), 0.7, steel)
        cyl((0, -32, 6), (0, 28, 12), 0.18, steel, 4)
        for side in (-1, 1):
            box(side * 6.5, 22, 3.4, 6, 3.4, 0.8, dark, 0.3)
    elif art == "patrol":
        out = [(0, -25), (5, -16), (8.6, -4), (8, 14), (-8, 14), (-8.6, -4), (-5, -16)]
        hull(out, 0, 4.4, body)
        prism([(x * 0.8, y * 0.9) for x, y in out], 4.4, 4.9, deck)
        box(0, 2, 7.4, 9.6, 9, 5, light, 1.2, 0.8)
        box(0, -2.2, 8.6, 7.4, 1, 1.8, glass, 0.2)
        cyl((0, 4, 10), (0, 4, 18), 0.4, steel)
        turret(-12, 4.9, 3.8)
        turret(10.4, 4.9, 2.8, back=True)
        for side in (-1, 1):
            cyl((side * 6, -8, 6), (side * 6, 9, 6), 1.5, dark, 12)
            cyl((side * 6, -8.2, 6), (side * 6, -9, 6), 1.0, red, 10)
    else:  # seaplane tender
        out = [(0, -49), (10, -40), (17, -28), (17, 30), (13, 36), (-13, 36), (-17, 30), (-17, -28), (-10, -40)]
        hull(out, 0, 6, mat("#6c7b88", 0.55, 0.3))
        prism([(x * 0.86, y * 0.94) for x, y in out], 6, 6.5, mat("#8f9aa4", 0.9))
        for y in range(-24, 30, 9):
            box(0, y, 6.62, 0.9, 5, 0.1, mat("#e8e4d4"), 0)
        box(10, 8, 10, 8, 18, 7, light, 1)
        box(10, -1, 12, 6.4, 1, 1.8, glass, 0.2)
        cyl((10, 12, 13), (10, 14, 20), 2.4, dark, 12)
        cyl((10, 5, 13), (10, 5, 23), 0.55, steel)
        cyl((-8, 22, 6), (-8, 22, 14), 0.9, steel)
        cyl((-8, 22, 14), (-2, 4, 12), 0.6, steel)
        for y in (-18, 8):            # two float planes waiting on the catapults
            box(-5, y, 7.2, 3, 17, 1.2, steel, 0.2)
            loft([(y - 8, 0.8, 0.8), (y - 4, 1.9, 1.9), (y + 7, 0.5, 0.6)], mat("#c9ced6", 0.35, 0.4), 10, -5, 9.4)
            box(-5, y - 2, 9.8, 15, 4, 0.7, mat("#aab2bd", 0.4, 0.3), 0.3)
            box(-5, y + 5.6, 9.6, 6.4, 2, 0.5, mat("#aab2bd", 0.4, 0.3), 0.2)
        turret(-34, 6.5, 5)
    if art != "sub":
        box(0, {"ship": 40, "patrol": 13.4, "tender": 33}[art], 4, 2, 2, 2, red, 0.4)


# ---------------------------------------------------------------- terrain props
def tree_broad(rng, greens, scale=1.0):
    cyl((0, 0, 0), (0, 0, 5 * scale), 1.1 * scale, mat("#5a4030", 0.9), 8)
    for _ in range(7):
        ball((rng.uniform(-5, 5) * scale, rng.uniform(-5, 5) * scale, rng.uniform(5, 10) * scale),
             rng.uniform(3.2, 5.4) * scale, rng.uniform(3.2, 5.4) * scale, rng.uniform(3, 4.6) * scale,
             mat(rng.choice(greens), 0.85), 2, 0.22, rng=rng)


def tree_pine(rng, scale=1.0, snow=False):
    cyl((0, 0, 0), (0, 0, 3), 1.0 * scale, mat("#4c372a", 0.9), 8)
    for i, r in enumerate((7.0, 5.4, 3.8, 2.2)):
        cyl((0, 0, (2.6 + i * 3.2) * scale), (0, 0, (7.4 + i * 3.2) * scale), r * scale,
            mat(("#2f4a2c", "#37562f", "#406234", "#4b6f3a")[i], 0.85), 11, 0.1)


def palm(rng):
    lean = rng.uniform(-3, 3)
    for i in range(6):
        cyl((lean * (i / 6) ** 2, 0, i * 2.6), (lean * ((i + 1) / 6) ** 2, 0, (i + 1) * 2.6), 1.1 - i * 0.08, mat("#7a5c3a", 0.95), 8)
    top = Vector((lean, 0, 16))
    for k in range(8):
        a = k / 8 * TAU + rng.uniform(-0.2, 0.2)
        d = Vector((math.cos(a), math.sin(a), 0))
        n = Vector((-d.y, d.x, 0))
        bm = bmesh.new()
        prev = None
        for i in range(6):
            t = i / 5
            c = top + d * (t * 11.5) + Vector((0, 0, math.sin(t * 2.6) * 2.8 - t * t * 3))
            w = math.sin(t * math.pi * 0.9 + 0.2) * 2.4
            row = [bm.verts.new(c + n * w - Vector((0, 0, 0.8))), bm.verts.new(c), bm.verts.new(c - n * w - Vector((0, 0, 0.8)))]
            if prev:
                bm.faces.new((prev[0], prev[1], row[1], row[0]))
                bm.faces.new((prev[1], prev[2], row[2], row[1]))
            prev = row
        obj_from(bm, mat(rng.choice(("#4e8a3a", "#5e9c40", "#3f7634")), 0.7))
    for k in range(3):
        ball((lean + math.cos(k * 2.1) * 1.2, math.sin(k * 2.1) * 1.2, 15.2), 1.2, 1.2, 1.3, mat("#6b4a24"), 1)


def house(w, d, h, wall, roof, chimney=True, thatch=False):
    box(0, 0, h / 2, w, d, h, mat(wall, 0.9), 0.3)
    bm = bmesh.new()
    o = 1.4 if thatch else 0.8
    v = [bm.verts.new(p) for p in ((-w / 2 - o, -d / 2 - o, h), (w / 2 + o, -d / 2 - o, h), (w / 2 + o, d / 2 + o, h),
                                   (-w / 2 - o, d / 2 + o, h), (-w / 2 - (0 if not thatch else -2), 0, h + d * 0.42),
                                   (w / 2 + (0 if not thatch else -2), 0, h + d * 0.42))]
    for f in ((0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)):
        bm.faces.new([v[i] for i in f])
    obj_from(bm, mat(roof, 0.8))
    for k in range(1, 4):
        for side in (-1, 1):
            t = k / 4
            box(0, side * (d / 2 + o) * (1 - t), h + d * 0.42 * t + 0.1, w, 0.35, 0.25, mat(shade(roof, 0.7)), 0)
    if chimney:
        box(w * 0.25, d * 0.16, h + d * 0.36, 2.2, 2.2, 4, mat("#8a4a38", 0.9), 0.2)
    for x in (-w * 0.28, w * 0.28):
        box(x, -d / 2 - 0.1, h * 0.55, 2.4, 0.4, 2.4, mat("#33414c", 0.2, 0.4), 0)
    box(0, -d / 2 - 0.1, h * 0.35, 2.4, 0.4, h * 0.7, mat("#4a3020"), 0)


GREEN_SETS = (("#4f7a34", "#5e8c3a", "#466c2e"), ("#6d8a36", "#7c9a40", "#59762e"), ("#3d6a3c", "#4a7c46", "#2f5a32"))


def prop_model(name, rng):
    if name.startswith("oak"):
        tree_broad(rng, GREEN_SETS[int(name[-1])])
    elif name.startswith("pine"):
        tree_pine(rng, 1.0 if name.endswith("0") else 0.75)
    elif name.startswith("bush"):
        for _ in range(5):
            ball((rng.uniform(-4, 4), rng.uniform(-3, 3), 2), rng.uniform(2, 3.6), rng.uniform(2, 3.6), rng.uniform(1.6, 3),
                 mat(rng.choice(GREEN_SETS[int(name[-1])]), 0.9), 2, 0.25, rng=rng)
    elif name.startswith("palm"):
        palm(rng)
    elif name == "house0":
        house(18, 13, 8, "#d8cbaa", "#a8452f")
    elif name == "house1":
        house(15, 12, 7, "#c7c2b4", "#5a626e")
    elif name == "barn":
        house(26, 15, 9, "#9a4a36", "#6e5a48", False)
    elif name == "church":
        house(24, 13, 10, "#cfc6b0", "#57606a", False)
        box(-14, 0, 10, 9, 10, 20, mat("#bdb49e", 0.95), 0.4)
        cyl((-14, 0, 20), (-14, 0, 34), 6.4, mat("#57606a", 0.8), 4, 0.1)
    elif name.startswith("hut"):
        house(15, 11, 6, "#a8875a", "#b99a52", False, True)
    elif name.startswith("rock"):
        for _ in range(3):
            ball((rng.uniform(-4, 4), rng.uniform(-3, 3), 1), rng.uniform(2.5, 6), rng.uniform(2.5, 5), rng.uniform(2, 4.5),
                 mat(rng.choice(("#8b8a84", "#77766f", "#9d9a8e")), 0.95), 1, 0.3, rng=rng)
    elif name == "haystack":
        for x, y in ((-5, -2), (4, 3), (5, -5)):
            cyl((x, y, 0), (x, y, 3), 4, mat("#c6a24a", 0.95), 10)
            cyl((x, y, 3), (x, y, 7), 4.2, mat("#d8b65a", 0.95), 10, 0.5)
    elif name == "crater":
        for i in range(14):
            a = i / 14 * TAU
            ball((math.cos(a) * 9, math.sin(a) * 8, 0), rng.uniform(2.4, 3.8), rng.uniform(2.4, 3.8), rng.uniform(1, 2.2),
                 mat(rng.choice(("#6a5438", "#7a6242")), 1), 1, 0.3, rng=rng)
        disc(0, 0, -0.05, 8.5, mat("#2a2018", 1), 18, 0.9)
        disc(0, 0, 0.1, 4.5, mat("#17110c", 1), 14, 0.9)
    elif name == "hedge":
        for i in range(11):
            ball((-22 + i * 4.4, rng.uniform(-0.8, 0.8), 2), 3.4, 2.8, rng.uniform(2.4, 3.4),
                 mat(rng.choice(GREEN_SETS[0]), 0.9), 2, 0.2, rng=rng)
    elif name.startswith("field"):
        base, furrow = (("#b79a45", "#d3b75a"), ("#6f5236", "#5d8a34"), ("#7d9440", "#98ae50"))[int(name[-1])]
        box(0, 0, 0.2, 52, 38, 0.4, mat(base, 1), 0)
        for i in range(11):
            box(0, -16.5 + i * 3.3, 0.7, 49, 1.4, 0.8, mat(furrow, 1), 0.3)
    elif name == "hedgehog":          # beach obstacles
        for x, y in ((-8, 0), (6, 3), (1, -6)):
            for a, b in (((-3, -3, 0), (3, 3, 6)), ((3, -3, 0), (-3, 3, 6)), ((0, 3.6, 0), (0, -3.6, 6))):
                cyl((x + a[0], y + a[1], a[2]), (x + b[0], y + b[1], b[2]), 0.7, mat("#4a3f38", 0.6, 0.5), 6)
    elif name == "sandbags":
        for row in range(2):
            for i in range(6 - row):
                ball((-12 + i * 4.8 + row * 2.4, (i - 2.5) ** 2 * 0.35, 1.2 + row * 2.1), 2.7, 1.8, 1.3,
                     mat("#a9956a", 0.95), 2, smooth=True)
    elif name == "reef":
        for _ in range(9):
            ball((rng.uniform(-11, 11), rng.uniform(-7, 7), -0.5), rng.uniform(1.4, 4), rng.uniform(1.4, 3.4), rng.uniform(1, 3),
                 mat(rng.choice(("#5d6a62", "#6e7a6c", "#8b8a72")), 0.8), 1, 0.35, rng=rng)


PROPS = ["oak0", "oak1", "oak2", "pine0", "pine1", "bush0", "bush1", "bush2", "palm0", "palm1", "palm2", "house0",
         "house1", "barn", "church", "hut0", "rock0", "rock1", "haystack", "crater", "hedge", "field0", "field1",
         "field2", "hedgehog", "sandbags", "reef"]


# ---------------------------------------------------------------- render
def setup():
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 20
    scene.cycles.use_denoising = False
    scene.cycles.filter_width = 1.2
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    w = bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.55, 0.65, 0.8, 1)
    bg.inputs["Strength"].default_value = 0.62
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.1
    sun.data.color = (1.0, 0.95, 0.86)
    sun.data.angle = 0.2
    sun.rotation_euler = (math.radians(-22), math.radians(-38), 0)  # from the upper left
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam


def render(scene, cam, elevation, outline, shadow, tmp):
    """Frames PARTS exactly and returns (pixels top-down RGBA, anchor x, anchor y)."""
    cam.rotation_euler = (math.radians(90 - elevation), 0, 0)
    rot = cam.rotation_euler.to_matrix()
    inv = rot.inverted()
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys = [], []
    for o in PARTS:
        ev = o.evaluated_get(dg)
        for v in ev.data.vertices:
            p = inv @ (o.matrix_world @ v.co)
            xs.append(p.x)
            ys.append(p.y)
    pad = 2.0 + shadow * 1.6
    x0, x1, y0, y1 = min(xs) - pad, max(xs) + pad, min(ys) - pad, max(ys) + pad
    w, h = math.ceil((x1 - x0) * PPU), math.ceil((y1 - y0) * PPU)
    x1, y1 = x0 + w / PPU, y0 + h / PPU
    scene.render.resolution_x, scene.render.resolution_y = w, h
    cam.data.ortho_scale = max(w, h) / PPU
    cam.location = rot @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 500))
    cam.data.clip_end = 2000
    scene.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp)
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    px = px.reshape(h, w, 4)[::-1].copy()
    if outline:
        a = px[..., 3]
        grown = a.copy()
        for dx in (-2, -1, 0, 1, 2):
            for dy in (-2, -1, 0, 1, 2):
                if dx * dx + dy * dy <= 4:
                    grown = np.maximum(grown, np.roll(a, (dy, dx), (0, 1)))
        px = under(px, grown * outline, (0.03, 0.04, 0.05))
    if shadow:
        a = px[..., 3]
        s = np.roll(a, (int(shadow * PPU * 0.7), int(shadow * PPU)), (0, 1))
        for _ in range(3):
            s = (s + np.roll(s, 2, 0) + np.roll(s, -2, 0) + np.roll(s, 2, 1) + np.roll(s, -2, 1)) / 5
        px = under(px, s * 0.42, (0.0, 0.02, 0.0))
    return px, -x0 * PPU, y1 * PPU


def under(px, alpha, colour):
    """Composites a flat layer beneath straight-alpha pixels."""
    a = px[..., 3:4]
    b = alpha[..., None] * (1 - a)
    out_a = a + b
    rgb = (px[..., :3] * a + np.array(colour, np.float32) * b) / np.maximum(out_a, 1e-5)
    return np.concatenate([rgb, out_a], axis=2).astype(np.float32)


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
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    tmp = os.path.join(tempfile.mkdtemp(), "s.png")
    units, terrain = [], []

    def shot(bucket, key, build, elevation=90, outline=0.8, shadow=0.0):
        build()
        bpy.context.view_layer.update()
        px, ax, ay = render(scene, cam, elevation, outline, shadow, tmp)
        bucket.append((key, px, ax, ay))
        clear()

    for e in DATA["air"]:
        shot(units, e["key"], lambda: build_air(e))
    for e in DATA["players"]:
        shot(units, e["key"], lambda: build_player(e))
    for art in ("tank", "truck", "gun", "flak", "radar", "sniper", "bunker"):
        shot(units, "ground/" + art, lambda: ground(art), 52, 0.85, 2.0)
    shot(units, "ground/radar-dish", lambda: ground("radar-dish"), 35)
    for art in ("ship", "sub", "patrol", "tender"):
        shot(units, "sea/" + art, lambda: ship_unit(art), 74, 0.7)
    for name in PROPS:
        flat = name.startswith("field") or name == "crater"
        shot(terrain, "prop/" + name, lambda: prop_model(name, random.Random(name)), 62,
             0.0 if flat or name == "reef" else 0.45, 0.0 if flat or name == "reef" else 3.0)

    frames = {}
    sizes = {"units": pack("units", units, 2048, frames), "terrain": pack("terrain", terrain, 1024, frames)}
    with open(os.path.join(GAME, "src", "sprites.js"), "w") as fh:
        fh.write("/* Generated by blender/build_sprites.py: do not edit.\n"
                 "   frame = [atlas, x, y, w, h, anchorX, anchorY] in atlas pixels. */\n"
                 "(function (global) {\n    const MUSTANG = (global.MUSTANG = global.MUSTANG || {});\n"
                 "    MUSTANG.sprites = {\n        ppu: %d,\n        atlases: { units: \"art/units.png\", terrain: \"art/terrain.png\" },\n"
                 "        frames: {\n" % PPU)
        for k in sorted(frames):
            fh.write("            %s: %s,\n" % (json.dumps(k), json.dumps(frames[k], separators=(",", ":"))))
        fh.write("        },\n    };\n})(typeof window !== \"undefined\" ? window : globalThis);\n")
    print("ATLASES", sizes, len(frames))


main()
