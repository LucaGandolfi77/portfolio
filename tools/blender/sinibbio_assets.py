#!/usr/bin/env python3
"""
SINIBBIO AR - Blender asset bakery.

Models Sinibbio (and its crimson "REALE" variant) and Patagarro after the
author's reference illustration and renders the sprite sheets, backdrops,
gold token and PWA icons used by games/sinibbio.

Coordinates are traced on the 1376x768 reference: P(px, py, depth) maps an
image pixel to Blender space (100 px = 1 unit), the camera looks along +Y.

Usage:
    blender -b --factory-startup --python tools/blender/sinibbio_assets.py -- all
    ... -- sinibbio | reale | patagarro | keyart | street | token | icons
    ... -- preview <name>   (single frame, written to $SINIBBIO_PREVIEW_DIR)
"""

import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "sinibbio")
OUT = os.path.join(GAME, "assets")
ICONS = os.path.join(GAME, "icons")
TAU = math.pi * 2


# ───────────────────────── materials ─────────────────────────

def srgb(hexcolor):
    h = hexcolor.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def mat(name, color, rough=0.5, emit=None, strength=0.0, bump=0.0, bump_scale=12.0,
        bump_kind="NOISE", metallic=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = srgb(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    if emit:
        bsdf.inputs["Emission Color"].default_value = srgb(emit)
        bsdf.inputs["Emission Strength"].default_value = strength
    if bump:
        coord = nt.nodes.new("ShaderNodeTexCoord")
        tex = nt.nodes.new("ShaderNodeTexVoronoi" if bump_kind == "VORONOI" else "ShaderNodeTexNoise")
        if bump_kind == "VORONOI":
            tex.feature = "DISTANCE_TO_EDGE"
        tex.inputs["Scale"].default_value = bump_scale
        node = nt.nodes.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = bump
        node.inputs["Distance"].default_value = 0.08
        nt.links.new(coord.outputs["Object"], tex.inputs["Vector"])
        nt.links.new(tex.outputs[0], node.inputs["Height"])
        nt.links.new(node.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def flat(name, color, strength=1.0):
    """Unlit colour, for backdrops and ink."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = srgb(color)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def ink():
    m = flat("ink", "#0b0612")
    m.use_backface_culling = True
    return m


# ───────────────────────── geometry ─────────────────────────

def P(px, py, d=0.0):
    return Vector(((px - 688) / 100.0, d, (384 - py) / 100.0))


def link(obj, parent=None):
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    link(e, parent)
    bpy.context.view_layer.update()
    return e


def outline(obj, thickness):
    obj.data.materials.append(ink())
    mod = obj.modifiers.new("ink", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1


def from_bmesh(name, bm, material, parent=None, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me), parent)


def ball(name, loc, scale, material, parent=None, rot=None, sub=3, line=0.0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    m = Matrix.Translation(loc)
    if rot:
        m = m @ Matrix.Rotation(rot, 4, "Y")
    s = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    bmesh.ops.transform(bm, matrix=m @ Matrix.Diagonal((*s, 1.0)), verts=bm.verts)
    o = from_bmesh(name, bm, material, parent)
    if line:
        outline(o, line)
    return o


def blob(name, chains, material, voxel=0.035, line=0.028, smooth=6, parent=None):
    """Organic mass: chains of (point, radius) swept with spheres, then remeshed."""
    bm = bmesh.new()
    for chain in chains:
        pairs = list(zip(chain, chain[1:])) or [(chain[0], chain[0])]
        for (a, ra), (b, rb) in pairs:
            n = max(1, int((b - a).length / (max(min(ra, rb), 0.03) * 0.3)))
            for i in range(n + 1):
                t = i / n
                bmesh.ops.create_icosphere(bm, subdivisions=2, radius=ra + (rb - ra) * t,
                                           matrix=Matrix.Translation(a.lerp(b, t)))
    o = from_bmesh(name, bm, material, parent)
    r = o.modifiers.new("remesh", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = voxel
    r.use_smooth_shade = True
    s = o.modifiers.new("smooth", "SMOOTH")
    s.factor = 0.6
    s.iterations = smooth
    if line:
        outline(o, line)
    return o


def tube(name, points, radii, material, parent=None, res=3):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 1.0
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, co, r in zip(sp.bezier_points, points, radii):
        bp.co = co
        bp.radius = r
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cu.materials.append(material)
    return link(bpy.data.objects.new(name, cu), parent)


def poly(name, points, material, parent=None):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in points]
    bm.faces.new(vs)
    return from_bmesh(name, bm, material, parent, smooth=False)


def speckles(body, count, material, size=(0.01, 0.026), seed=3):
    """Glowing dots scattered on the camera-facing side of a remeshed body."""
    rng = random.Random(seed)
    for m in body.modifiers:
        if m.name == "ink":
            m.show_viewport = False
    bpy.context.view_layer.update()
    ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    cand = [(v.co.copy(), v.normal.copy()) for v in me.vertices if v.normal.y < -0.35]
    ev.to_mesh_clear()
    for m in body.modifiers:
        m.show_viewport = True
    for co, n in rng.sample(cand, min(count, len(cand))):
        s = rng.uniform(*size) * (1.7 if rng.random() < 0.08 else 1.0)
        ball("dot", co + n * s * 0.35, s, material, body.parent, sub=1)


def claw(base, mid, tip, radius, material, parent=None):
    return tube("claw", [base, mid, tip], [radius, radius * 0.7, 0.003], material, parent)


def wing(name, shoulder, wrist, tips, root, skin, bone, parent, depth, thick):
    """Bat wing: arm bone to the wrist, finger bones to each tip, scalloped membrane."""
    pivot = empty(name, P(*shoulder, depth), parent)
    pts = [P(*shoulder, depth), P(*wrist, depth - 0.02)]
    wr = pts[1]
    outline_pts = [pts[0], wr]
    chain = [P(*t, depth) for t in tips] + [P(*root, depth)]
    outline_pts.append(chain[0])
    for a, b in zip(chain, chain[1:]):
        ctrl = (a + b) / 2
        ctrl = ctrl.lerp(wr, 0.34)
        for i in range(1, 9):
            t = i / 8
            outline_pts.append(a * (1 - t) ** 2 + ctrl * 2 * t * (1 - t) + b * t ** 2)
    bm = bmesh.new()
    hub = bm.verts.new(wr + Vector((0, 0.1, 0)))
    ring = [bm.verts.new(p) for p in outline_pts if (p - wr).length > 1e-4]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        bm.faces.new((hub, a, b))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mem = from_bmesh(name + "_membrane", bm, skin, pivot, smooth=False)
    sol = mem.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.03
    elbow = pts[0].lerp(wr, 0.5) + Vector((-0.12 if wr.x < pts[0].x else 0.12, -0.05, -0.02))
    tube(name + "_arm", [pts[0], elbow, wr], [thick * 1.7, thick * 1.25, thick], bone, pivot)
    for tip in tips:
        t = P(*tip, depth - 0.04)
        mid = wr.lerp(t, 0.5) + Vector((0, 0, 0.16))
        tube(name + "_finger", [wr, mid, t], [thick, thick * 0.55, 0.012], bone, pivot)
    for a, b in zip(outline_pts[2:], outline_pts[3:]):
        tube(name + "_edge", [a, b], [0.016, 0.016], bone, pivot, res=1)
    hook = wr + Vector((0.05 if wr.x > pts[0].x else -0.05, 0, 0.42))
    claw(wr, wr.lerp(hook, 0.6) + Vector((0, 0, 0.05)), hook, thick, bone, pivot)
    return pivot


def eye(loc, r, iris, parent, look=(0.0, 0.0)):
    ball("eye", loc, r, mat("eye_" + iris, iris, 0.15, emit=iris, strength=0.8), parent, line=0.022)
    front = loc + Vector((look[0] * r, -r * 0.98, look[1] * r))
    ball("pupil", front, (r * 0.24, r * 0.08, r * 0.34), flat("pupil", "#25021a"), parent)
    ball("glint", front + Vector((-r * 0.26, -r * 0.1, r * 0.3)), r * 0.12, flat("glint", "#ffffff", 2.0), parent, sub=2)


def ear(base_a, base_b, tip, depth, outer, inner, parent):
    a, b, t = P(*base_a, depth), P(*base_b, depth), P(*tip, depth + 0.05)
    mid_a = a.lerp(t, 0.55) + (a - b) * 0.16
    mid_b = b.lerp(t, 0.5) + (b - a) * 0.22
    o = poly("ear", [a, mid_a, t, mid_b, b], outer, parent)
    sol = o.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.1
    sol.offset = 0
    c = (a + b + t) / 3
    inner_pts = [c.lerp(p, 0.66) + Vector((0, -0.07, 0)) for p in (a, mid_a, t, mid_b, b)]
    poly("ear_in", inner_pts, inner, parent)
    for p, q in ((a, mid_a), (mid_a, t), (t, mid_b), (mid_b, b)):
        tube("ear_rim", [p, q], [0.05, 0.04], outer, parent)


# ───────────────────────── Sinibbio ─────────────────────────

def sinibbio(reale=False):
    """Tall, gaunt, speckled; bowler hat and cape (crown and horns when REALE)."""
    k = "r" if reale else "s"
    skin = mat(k + "skin", "#8e2638" if reale else "#6e4d98", 0.46, bump=0.5, bump_scale=7)
    dark = mat(k + "dark", "#4a0f1d" if reale else "#3a265c", 0.45)
    memb = mat(k + "memb", "#581426" if reale else "#46305f", 0.55, bump=0.5, bump_scale=4)
    bone = mat(k + "bone", "#a03a48" if reale else "#73529c", 0.45)
    pink = mat(k + "pink", "#d0586a" if reale else "#9a5590", 0.5)
    dot = mat(k + "dot", "#ffd9a0" if reale else "#d9c6ff", 0.3,
              emit="#ffb347" if reale else "#a98bff", strength=2.2)
    nail = mat(k + "nail", "#f2c9a0" if reale else "#1d1230", 0.25)
    root = empty("sinibbio", Vector((0, 0, 0)))
    body = empty("body", Vector((0, 0, 0)), root)
    head = empty("head", P(530, 330), body)

    torso = blob("torso", [
        [(P(455, 385), 0.66), (P(445, 440), 0.55), (P(420, 505, 0.05), 0.31),
         (P(405, 575), 0.43), (P(395, 625), 0.46)],
        [(P(390, 355), 0.27), (P(515, 372), 0.27)],
        [(P(465, 360), 0.34), (P(505, 335, -0.1), 0.19), (P(545, 305, -0.3), 0.2)],
        # legs
        [(P(425, 615, -0.1), 0.34), (P(490, 700, -0.35), 0.17), (P(455, 775, -0.2), 0.1),
         (P(495, 818, -0.35), 0.1)],
        [(P(365, 625, 0.2), 0.32), (P(325, 715, 0.15), 0.16), (P(340, 790, 0.25), 0.09),
         (P(385, 820, 0.1), 0.09)],
        # raised arm
        [(P(515, 372, -0.1), 0.25), (P(590, 425, -0.35), 0.14), (P(655, 458, -0.5), 0.135),
         (P(680, 410, -0.65), 0.1), (P(702, 350, -0.8), 0.085), (P(712, 322, -0.85), 0.16)],
        # reaching arm
        [(P(385, 362, -0.2), 0.25), (P(405, 440, -0.75), 0.13), (P(440, 505, -0.9), 0.13),
         (P(500, 548, -1.05), 0.095), (P(538, 585, -1.15), 0.085), (P(558, 600, -1.2), 0.17)],
    ], skin, parent=body)
    # ribs, collar bones and sternum
    for i, py in enumerate((395, 423, 451, 478)):
        for side in (-1, 1):
            tube("rib", [P(458 + side * 8, py + 12, -0.64 + i * 0.05), P(458 + side * 36, py, -0.62 + i * 0.07),
                         P(458 + side * (60 - i * 4), py - 10, -0.34 + i * 0.07)], [0.016, 0.034, 0.008], skin, body)
    tube("sternum", [P(462, 370, -0.66), P(450, 470, -0.55)], [0.022, 0.018], dark, body)
    speckles(torso, 150 if not reale else 110, dot, seed=5)

    # long fingers: knuckle polyline ending in a claw
    hands = [
        [[(712, 322), (688, 296), (686, 262), (702, 238)], [(718, 318), (724, 285), (740, 262), (768, 262)],
         [(722, 326), (748, 312), (772, 314), (785, 338)], [(716, 336), (740, 346), (752, 366), (748, 392)]],
        [[(552, 596), (578, 632), (598, 668), (596, 710)], [(548, 604), (550, 648), (556, 686), (546, 724)],
         [(540, 600), (516, 634), (508, 672), (494, 702)], [(566, 590), (604, 606), (630, 628), (640, 658)]],
    ]
    for hi, hand in enumerate(hands):
        d = -0.88 if hi == 0 else -1.24
        for f in hand:
            q = [P(f[0][0], f[0][1], d), P(f[1][0], f[1][1], d - 0.18), P(f[2][0], f[2][1], d - 0.24),
                 P(f[3][0], f[3][1], d - 0.16)]
            blob("finger", [[(q[0], 0.085), (q[1], 0.062), (q[2], 0.048)]], skin, voxel=0.022,
                 line=0.022, smooth=2, parent=body)
            ball("knuckle", q[1] + Vector((0, -0.02, 0)), 0.068, skin, body, sub=2)
            claw(q[2], q[2].lerp(q[3], 0.5) + Vector((0, -0.1, 0.02)), q[3], 0.048, nail, body)
    for fx, fy, d in ((495, 818, -0.35), (385, 820, 0.1)):
        for dx in (-14, 12, 38):
            claw(P(fx, fy, d - 0.05), P(fx + dx, fy + 6, d - 0.3), P(fx + dx + 8, fy + 24, d - 0.3), 0.05, nail, body)

    # head
    face = blob("face", [
        [(P(575, 222, -0.5), 0.56), (P(582, 250, -0.52), 0.58)],
        [(P(578, 268, -0.6), 0.4), (P(578, 322, -0.7), 0.24), (P(574, 345, -0.78), 0.12)],
        [(P(536, 272, -0.8), 0.17), (P(545, 262, -0.85), 0.14)],
        [(P(640, 282, -0.72), 0.17), (P(630, 272, -0.8), 0.13)],
        [(P(590, 240, -0.98), 0.09), (P(594, 280, -1.12), 0.1), (P(594, 290, -1.14), 0.12)],
        [(P(535, 222, -0.9), 0.07), (P(575, 232, -1.04), 0.1), (P(590, 238, -1.0), 0.08)],
        [(P(598, 244, -1.0), 0.08), (P(618, 247, -1.02), 0.1), (P(650, 250, -0.85), 0.07)],
    ], skin, voxel=0.026, line=0.026, smooth=4, parent=head)
    speckles(face, 34, dot, size=(0.008, 0.016), seed=9)
    iris = "#ffc933" if reale else "#ff4fb4"
    eye(P(558, 250, -1.0), 0.155, iris, head, look=(0.15, -0.05))
    eye(P(626, 266, -1.0), 0.14, iris, head, look=(-0.1, -0.05))
    for a, b, c in (((530, 236), (560, 226), (590, 250)), ((602, 256), (626, 246), (652, 258))):
        tube("lid", [P(*a, -1.06), P(*b, -1.18), P(*c, -1.1)], [0.025, 0.055, 0.025], dark, head)
    for a, b, c in (((538, 276), (558, 282), (580, 272)), ((606, 290), (628, 294), (646, 284))):
        tube("bag", [P(*a, -1.02), P(*b, -1.1), P(*c, -1.02)], [0.008, 0.022, 0.008], dark, head)
    for px, py in ((582, 292), (607, 297)):
        ball("nostril", P(px, py, -1.24), (0.04, 0.02, 0.028), flat("hole", "#14061c"), head, sub=2)
    # wide grin full of little teeth
    mouth = [(538, 298), (556, 316), (585, 322), (612, 318), (636, 304), (618, 332), (590, 342), (562, 336)]
    poly("mouth", [P(x, y, -1.1) for x, y in mouth], flat("maw", "#1a0415"), head)
    tooth = mat("tooth", "#e8dcae", 0.35)
    for i in range(9):
        t = i / 8
        x = 546 + 80 * t
        top = 308 + 15 * math.sin(t * math.pi) - 3 * t
        size = 15 if i in (2, 6) else 9
        claw(P(x, top - 2, -1.12), P(x, top + size * 0.5, -1.17), P(x + 1, top + size, -1.16), 0.032, tooth, head)
        if 0 < i < 8:
            low = 328 + 13 * math.sin(t * math.pi)
            claw(P(x + 4, low + 1, -1.12), P(x + 4, low - 4, -1.16), P(x + 3, low - 9, -1.15), 0.026, tooth, head)
    tube("lip", [P(534, 294, -1.08), P(556, 314, -1.18), P(588, 320, -1.2), P(616, 316, -1.18), P(642, 298, -1.06)],
         [0.02, 0.032, 0.036, 0.032, 0.02], skin, head)
    tube("lip_low", [P(540, 304, -1.08), P(562, 338, -1.16), P(592, 346, -1.18), P(620, 335, -1.14), P(638, 306, -1.06)],
         [0.015, 0.035, 0.045, 0.035, 0.015], skin, head)
    ear((530, 228), (536, 290), (436, 150), -0.45, skin, pink, head)
    ear((636, 218), (650, 276), (718, 160), -0.3, skin, pink, head)

    # lank black hair
    hair = mat("hair", "#0d0a14", 0.38)
    rng = random.Random(11)
    for i in range(46):
        left = i < 30
        x = rng.uniform(506, 552) if left else rng.uniform(634, 658)
        end_x = x + (rng.uniform(-38, 4) if left else rng.uniform(-2, 28))
        end_y = rng.uniform(280, 372) if left else rng.uniform(235, 300)
        d = rng.uniform(-0.75, -0.2) if left else rng.uniform(-0.4, -0.15)
        tube("hair", [P(x + rng.uniform(0, 14), rng.uniform(168, 190), d - 0.25),
                      P(x - (14 if left else -12), rng.uniform(215, 245), d - 0.28),
                      P(end_x, end_y, d - 0.1)], [0.042, 0.03, 0.004], hair, head, res=1)
    for x0, x1, y1 in ((570, 548, 232), (590, 578, 218), (612, 628, 226)):
        tube("fringe", [P(x0, 178, -1.0), P((x0 + x1) / 2 + 6, 198, -1.14), P(x1, y1, -1.14)], [0.03, 0.02, 0.003], hair, head)

    if not reale:
        hat = mat("hat", "#1e1d22", 0.42, bump=0.3, bump_scale=16)
        band = mat("band", "#08070a", 0.3)
        h = empty("hat", P(590, 170, -0.55), head)

        def disc(name, z, rx, ry, height, material):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=1, radius2=0.96, depth=1)
            bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, z)) @ Matrix.Diagonal((rx, ry, height, 1)), verts=bm.verts)
            o = from_bmesh(name, bm, material, None, smooth=False)
            o.parent = h
            outline(o, 0.025)
            return o

        disc("brim", 0.0, 0.86, 0.72, 0.09, hat)
        disc("crown", 0.24, 0.55, 0.5, 0.42, hat)
        dome = ball("dome", (0, 0, 0.42), (0.53, 0.48, 0.47), hat, None, line=0.025)
        dome.parent = h
        disc("hatband", 0.15, 0.575, 0.525, 0.17, band)
        rim = tube("rim", [Vector((0.87 * math.cos(a), 0.73 * math.sin(a), 0.04)) for a in
                           [i / 16 * TAU for i in range(17)]], [0.045] * 17, hat)
        rim.parent = h
        h.rotation_euler = (math.radians(9), math.radians(11), 0)
    else:
        gold = mat("gold", "#e6a93c", 0.22, metallic=0.9, emit="#7a4a00", strength=0.5)
        base = [P(530 + i * 22, 168 + abs(i - 2.5) * 5 + i * 3, -0.95 + abs(i - 2.5) * 0.08) for i in range(6)]
        tube("circlet", base, [0.085] * 6, gold, head)
        for i, p in enumerate(base):
            tip = p + Vector(((i - 2.5) * 0.09, 0, 0.72 if i in (2, 3) else 0.5))
            claw(p, p.lerp(tip, 0.5), tip, 0.11, gold, head)
            ball("jewel", p + Vector((0, -0.1, 0)), 0.05, mat("jewel", "#ff3355", 0.1, emit="#ff3355", strength=3), head, sub=2)
        horn = mat("horn", "#f1d3c0", 0.3)
        for s, x in ((-1, 522), (1, 650)):
            tube("horn", [P(x, 196, -0.5), P(x + s * 62, 150, -0.55), P(x + s * 78, 72, -0.6), P(x + s * 40, 30, -0.6)],
                 [0.17, 0.13, 0.07, 0.006], horn, head)

    # cape with tall collar
    cloth = mat(k + "cape", "#2a0810" if reale else "#141118", 0.72, bump=0.25, bump_scale=5)
    lining = mat(k + "lining", "#6d1024" if reale else "#2c2438", 0.6)
    bm = bmesh.new()
    rows, cols = 14, 20
    grid = []
    for r in range(rows + 1):
        t = r / rows
        row = []
        for c in range(cols + 1):
            u = c / cols
            top = P(352, 338).lerp(P(545, 345), u)
            bottom = P(150, 748).lerp(P(430, 790), u)
            p = top.lerp(bottom, t)
            p.y = 0.45 + 0.22 * math.sin(u * 11 + t * 2) * t + 0.35 * t
            p.z += 0.2 * abs(math.sin(u * 9)) * t * t
            p.x -= 0.35 * math.sin(t * math.pi) * (1 - u)
            row.append(bm.verts.new(p))
        grid.append(row)
    for r in range(rows):
        for c in range(cols):
            bm.faces.new((grid[r][c], grid[r + 1][c], grid[r + 1][c + 1], grid[r][c + 1]))
    cape = from_bmesh("cape", bm, cloth, body)
    cape.modifiers.new("thick", "SOLIDIFY").thickness = 0.035
    for side, pts in (("l", [(358, 362), (322, 258), (424, 322), (448, 378)]),
                      ("r", [(540, 358), (572, 300), (506, 330), (478, 384)])):
        o = poly("collar_" + side, [P(x, y, -0.5 if i == 3 else -0.15) for i, (x, y) in enumerate(pts)], cloth, body)
        o.modifiers.new("thick", "SOLIDIFY").thickness = 0.07
        tube("collar_edge", [P(*pts[0], -0.2), P(*pts[1], -0.22)], [0.04, 0.012], lining, body, res=2)
    tube("clasp_chain", [P(448, 372, -0.7), P(464, 390, -0.78), P(478, 380, -0.7)], [0.025] * 3, nail, body)

    wl = wing("wing_l", (372, 345), (262, 88), [(28, 262), (22, 492), (142, 452), (262, 478)], (352, 540),
              memb, bone, body, 0.95, 0.1)
    wr = wing("wing_r", (520, 335), (800, 72), [(990, 70), (945, 232), (826, 270), (720, 262)], (545, 420),
              memb, bone, body, 1.1, 0.085)
    rng = random.Random(21)
    for piv, spots in ((wl, ((60, 190, 240, 420),)), (wr, ((760, 930, 100, 220),))):
        for _ in range(26):
            x0, x1, y0, y1 = spots[0]
            ball("wdot", P(rng.uniform(x0, x1), rng.uniform(y0, y1), (0.9 if piv is wl else 1.05)),
                 rng.uniform(0.009, 0.022), dot, piv, sub=1)
    return {"root": root, "body": body, "head": head, "wings": (wl, wr)}


# ───────────────────────── Patagarro ─────────────────────────

def patagarro():
    """Squat, wrinkled gargoyle: huge ears, red eyes, jagged teeth, crouching."""
    skin = mat("pskin", "#8a789e", 0.52, bump=0.36, bump_scale=3.4, bump_kind="VORONOI")
    dark = mat("pdark", "#493a60", 0.5)
    memb = mat("pmemb", "#5c3a68", 0.55, bump=0.5, bump_scale=4)
    bone = mat("pbone", "#7a5a90", 0.45)
    pink = mat("ppink", "#a8607e", 0.55, bump=0.4, bump_scale=8)
    nail = mat("pnail", "#241a33", 0.25)
    tooth = mat("ptooth", "#dccb85", 0.35)
    root = empty("patagarro", Vector((0, 0, 0)))
    body = empty("pbody", Vector((0, 0, 0)), root)
    head = empty("phead", P(900, 350), body)

    torso = blob("ptorso", [
        [(P(955, 360, 0.25), 0.74), (P(930, 430, 0.05), 0.66), (P(915, 478, 0.0), 0.56)],
        # thighs, shins, feet
        [(P(905, 470, -0.2), 0.36), (P(826, 455, -0.65), 0.3), (P(842, 500, -0.7), 0.17),
         (P(868, 552, -0.65), 0.13), (P(862, 566, -0.8), 0.16)],
        [(P(950, 480, -0.1), 0.38), (P(1004, 500, -0.55), 0.3), (P(982, 552, -0.5), 0.15),
         (P(970, 600, -0.55), 0.12), (P(968, 614, -0.7), 0.17)],
        # arms
        [(P(1000, 338, 0.0), 0.36), (P(1075, 372, -0.3), 0.19), (P(1105, 402, -0.45), 0.19),
         (P(1100, 455, -0.65), 0.13), (P(1098, 495, -0.8), 0.19)],
        [(P(880, 372, -0.3), 0.27), (P(832, 400, -0.75), 0.15), (P(806, 430, -0.95), 0.13),
         (P(806, 462, -1.05), 0.14)],
    ], skin, parent=body)
    for dx, dy in ((0, 0), (-4, 28)):
        tube("belly", [P(878 + dx, 418 + dy, -0.62), P(915 + dx, 434 + dy, -0.74), P(955 + dx, 422 + dy, -0.62)],
             [0.01, 0.035, 0.01], dark, body)
    ball("navel", P(915, 490, -0.57), (0.04, 0.03, 0.05), dark, body, sub=2)

    def digits(base, tips, d, r):
        for tx, ty in tips:
            a = P(*base, d)
            c = P(tx, ty, d - 0.2)
            m = a.lerp(c, 0.55) + Vector((0, -0.15, 0.08))
            blob("pfinger", [[(a, r), (m, r * 0.7)]], skin, voxel=0.024, line=0.022, smooth=2, parent=body)
            claw(m, m.lerp(c, 0.6) + Vector((0, -0.04, 0.05)), c, r * 0.6, nail, body)

    digits((1098, 495), [(1070, 548), (1098, 566), (1128, 558), (1150, 530)], -0.82, 0.1)
    digits((806, 462), [(780, 504), (804, 516), (830, 506)], -1.08, 0.09)
    digits((862, 566), [(826, 596), (856, 610), (892, 602)], -0.85, 0.11)
    digits((968, 614), [(934, 646), (966, 660), (1000, 650)], -0.75, 0.11)

    face = blob("pface", [
        [(P(884, 260, -0.55), 0.74), (P(884, 285, -0.55), 0.76)],
        [(P(842, 305, -0.8), 0.34), (P(930, 322, -0.75), 0.36)],
        [(P(884, 345, -0.8), 0.34)],
        # heavy brow ridge
        [(P(820, 245, -1.0), 0.12), (P(856, 240, -1.22), 0.17), (P(882, 262, -1.24), 0.11)],
        [(P(894, 266, -1.24), 0.11), (P(922, 250, -1.22), 0.17), (P(952, 266, -0.98), 0.12)],
        # pushed-up bat snout
        [(P(886, 284, -1.2), 0.14), (P(884, 298, -1.34), 0.16)],
        [(P(868, 304, -1.28), 0.11)], [(P(904, 310, -1.28), 0.11)],
        [(P(830, 296, -1.0), 0.15)], [(P(944, 316, -0.95), 0.15)],
    ], skin, voxel=0.028, line=0.03, smooth=4, parent=head)
    eye(P(850, 270, -1.2), 0.145, "#ff3b4e", head, look=(0.25, -0.1))
    eye(P(926, 281, -1.18), 0.135, "#ff3b4e", head, look=(-0.15, -0.1))
    for a, b, c in (((831, 268), (852, 255), (873, 277)), ((906, 280), (924, 267), (946, 276))):
        tube("plid", [P(*a, -1.3), P(*b, -1.37), P(*c, -1.32)], [0.025, 0.06, 0.025], skin, head)
    for a, b, c in (((824, 252), (854, 248), (884, 272)), ((894, 276), (924, 260), (952, 270))):
        tube("pbrow", [P(*a, -1.27), P(*b, -1.4), P(*c, -1.36)], [0.04, 0.085, 0.035], skin, head)
    for px, py in ((868, 308), (903, 314)):
        ball("pnostril", P(px, py, -1.42), (0.062, 0.03, 0.045), flat("hole", "#14061c"), head, sub=2)
    for y0 in (222, 205):
        tube("wrinkle", [P(852, y0 + 4, -1.2), P(884, y0 - 6, -1.3), P(918, y0 + 10, -1.2)], [0.006, 0.022, 0.006], dark, head)
    mouth = [(828, 358), (846, 336), (874, 328), (902, 334), (930, 348), (940, 374), (912, 366), (878, 360), (850, 362)]
    poly("pmouth", [P(x, y, -1.23) for x, y in mouth], flat("maw", "#1a0415"), head)
    for i, x in enumerate((842, 856, 870, 884, 898, 912, 926)):
        top = 340 - 10 * math.sin(i / 6 * math.pi) + i * 2
        claw(P(x, top - 3, -1.25), P(x, top + 6, -1.32), P(x + 2, top + 15 + (i % 2) * 5, -1.31), 0.05, tooth, head)
    for x, h, r in ((840, 40, 0.085), (864, 16, 0.045), (884, 20, 0.045), (904, 15, 0.04), (928, 42, 0.085)):
        base = 362 if 850 < x < 920 else 368
        claw(P(x, base + 3, -1.27), P(x, base - h * 0.55, -1.38), P(x + (3 if x < 884 else -3), base - h, -1.34), r, tooth, head)
    tube("plip", [P(822, 366, -1.15), P(842, 338, -1.33), P(878, 326, -1.37), P(912, 336, -1.33), P(946, 382, -1.12)],
         [0.03, 0.06, 0.055, 0.06, 0.03], skin, head)
    tube("plip_low", [P(826, 366, -1.15), P(850, 372, -1.3), P(884, 369, -1.34), P(918, 378, -1.28), P(944, 382, -1.12)],
         [0.04, 0.075, 0.085, 0.075, 0.04], skin, head)
    ear((822, 205), (840, 285), (738, 92), -0.35, skin, pink, head)
    ear((926, 200), (948, 295), (1030, 96), -0.25, skin, pink, head)
    hair = mat("hair", "#0d0a14", 0.38)
    rng = random.Random(4)
    for _ in range(16):
        x = rng.uniform(845, 925)
        y = 192 + abs(x - 884) * 0.18
        tube("bristle", [P(x, y, -0.7), P(x + rng.uniform(-10, 10), y - rng.uniform(14, 28), -0.72)],
             [0.012, 0.002], hair, head, res=1)
    # warts and sweat beads
    wart = mat("wart", "#8a76a6", 0.12)
    for ob, n, seed in ((torso, 55, 2), (face, 22, 8)):
        speckles(ob, n, wart, size=(0.014, 0.026), seed=seed)

    wl = wing("pwing_l", (905, 305), (790, 118), [(702, 112), (716, 205), (768, 235), (826, 262)], (890, 380),
              memb, bone, body, 0.9, 0.075)
    wr = wing("pwing_r", (990, 305), (1042, 52), [(1190, 78), (1278, 232), (1180, 222), (1095, 262)], (1012, 400),
              memb, bone, body, 0.75, 0.1)
    return {"root": root, "body": body, "head": head, "wings": (wl, wr)}


def pose(rig, t):
    """t in [0,1): one wing beat with a little breathing and head tilt."""
    s = math.sin(t * TAU)
    left, right = rig["wings"]
    left.rotation_euler = (0, s * 0.2, -s * 0.24)
    right.rotation_euler = (0, -s * 0.2, s * 0.24)
    rig["body"].location.z = math.sin(t * TAU - 1.2) * 0.07
    rig["head"].rotation_euler = (0, math.sin(t * TAU) * 0.045, 0)
    bpy.context.view_layer.update()


# ───────────────────────── stage ─────────────────────────

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def stage(width, height, center, scale, transparent=True, samples=48):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.render.film_transparent = transparent
    sc.eevee.taa_render_samples = samples
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = srgb("#4a4478")
    bg.inputs["Strength"].default_value = 0.55
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = scale
    co = link(bpy.data.objects.new("cam", cam))
    co.location = (center.x, -30, center.z)
    co.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = co

    def sun(direction, color, energy):
        light = bpy.data.lights.new("sun", "SUN")
        light.energy = energy
        light.color = srgb(color)[:3]
        light.angle = 0.2
        o = link(bpy.data.objects.new("sun", light))
        o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()

    sun((0.45, 0.8, -0.6), "#e8e2ff", 2.1)     # key, upper left
    sun((-0.7, -0.35, -0.5), "#58a8ff", 4.2)   # moon rim, back right
    sun((0.8, -0.45, 0.1), "#b070ff", 2.2)     # violet rim, back left
    sun((-0.25, 0.5, 0.75), "#ff9a4a", 0.8)    # warm street bounce from below


def render(path, fmt="WEBP"):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = fmt
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.quality = 88
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def sheet(rig, path, size, frames):
    """Render a wing beat and stitch the frames into one horizontal strip."""
    tmp = os.path.join(bpy.app.tempdir, "frame.png")
    strip = np.zeros((size, size * frames, 4), dtype=np.float32)
    for i in range(frames):
        pose(rig, i / frames)
        render(tmp, "PNG")
        img = bpy.data.images.load(tmp)
        buf = np.empty(size * size * 4, dtype=np.float32)
        img.pixels.foreach_get(buf)
        strip[:, i * size:(i + 1) * size] = buf.reshape(size, size, 4)
        bpy.data.images.remove(img)
    out = bpy.data.images.new("strip", size * frames, size, alpha=True)
    out.pixels.foreach_set(strip.ravel())
    sc = bpy.context.scene
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.quality = 86
    out.filepath_raw = path
    out.file_format = "WEBP"
    out.save(quality=86)
    print("wrote", path)


# Square framing (centre and side, in reference pixels) shared with the game.
SINI_FRAME = ((492, 432), 1000)
PATA_FRAME = ((990, 355), 640)


def character(name, size, frames, path):
    reset()
    center, side = PATA_FRAME if name == "patagarro" else SINI_FRAME
    stage(size, size, P(*center), side / 100)
    rig = patagarro() if name == "patagarro" else sinibbio(reale=name == "reale")
    if frames == 1:
        pose(rig, 0)
        render(path, "PNG" if path.endswith("png") else "WEBP")
    else:
        sheet(rig, path, size, frames)


# ───────────────────────── backdrops ─────────────────────────

def rect(x0, y0, x1, y1, d, material):
    return poly("rect", [P(x0, y0, d), P(x1, y0, d), P(x1, y1, d), P(x0, y1, d)], material)


def gradient(name, stops, d, x0, y0, x1, y1):
    n = 40
    for i in range(n):
        t = (i + 0.5) / n
        for (ta, a), (tb, b) in zip(stops, stops[1:]):
            if ta <= t <= tb:
                u = (t - ta) / (tb - ta)
                ca, cb = (np.array([int(c[j:j + 2], 16) for j in (1, 3, 5)]) for c in (a, b))
                col = "#%02x%02x%02x" % tuple((ca + (cb - ca) * u).astype(int))
        rect(x0, y0 + (y1 - y0) * i / n, x1, y0 + (y1 - y0) * (i + 1) / n + 1, d, flat(f"{name}{i}", col))


def house(x, w, top, bottom, d, wall, roof, rng, lit=0.28, chimney=True):
    rect(x, top, x + w, bottom, d, flat("wall" + wall, wall))
    peak = rng.uniform(30, 80)
    poly("roof", [P(x - 14, top + 4, d - 0.05), P(x + w * 0.5, top - peak, d - 0.05), P(x + w + 14, top + 4, d - 0.05)],
         flat("roof" + roof, roof))
    if chimney:
        cx = x + w * rng.uniform(0.62, 0.8)
        rect(cx, top - peak - 18, cx + 22, top - 6, d - 0.03, flat("roof" + roof, roof))
        for k in range(2):
            rect(cx + 3 + k * 11, top - peak - 30, cx + 9 + k * 11, top - peak - 18, d - 0.03, flat("roof" + roof, roof))
    glow = ("#ffb45a", "#e88a3c", "#ffd58a", "#7ac6e8")
    for wy in range(int(top) + 24, int(bottom) - 40, 62):
        for wx in range(int(x) + 16, int(x + w) - 30, 46):
            on = rng.random() < lit
            col = rng.choice(glow) if on else "#101427"
            rect(wx - 3, wy - 3, wx + 25, wy + 37, d - 0.06, flat("frame", "#080a16"))
            rect(wx, wy, wx + 22, wy + 34, d - 0.08, flat("win" + col, col, 1.0 if on else 1.0))
            rect(wx + 10, wy, wx + 12, wy + 34, d - 0.1, flat("frame", "#080a16"))


def street(width, height, rng):
    """Night street seen between rooftops: sky, moon, houses, cobbles, lamps."""
    cx = 688
    left, right = cx - width / 2, cx + width / 2
    top, bottom = 384 - height / 2, 384 + height / 2
    gradient("sky", [(0, "#0b1026"), (0.45, "#1f2c52"), (0.75, "#3a4670"), (1, "#2a2f4e")], 14,
             left - 20, top - 20, right + 20, bottom + 20)
    moon = P(cx + min(width * 0.18, 230), top + height * 0.12, 12)
    for i, (r, c) in enumerate(((1.25, "#2c3a66"), (0.92, "#44568a"), (0.66, "#eaf4ff"))):
        ball("moon", moon + Vector((0, -i * 0.2, 0)), (r, 0.01, r), flat("moon" + c, c), sub=4)
    for dx, dz, r in ((-0.2, 0.15, 0.13), (0.18, -0.1, 0.09), (0.02, -0.3, 0.07)):
        ball("crater", moon + Vector((dx, -0.7, dz)), (r, 0.01, r), flat("crater", "#c3d4ea"), sub=3)
    for _ in range(int(width * height / 9000)):
        ball("star", P(rng.uniform(left, right), rng.uniform(top, top + height * 0.4), 13),
             rng.uniform(0.008, 0.022), flat("star", "#cfe0ff"), sub=1)
    for _ in range(14):
        c = P(rng.uniform(left, right), rng.uniform(top, top + height * 0.35), 11)
        for k in range(5):
            ball("cloud", c + Vector((k * 0.45 - 0.9, rng.random() * 0.1, rng.uniform(-0.1, 0.1))),
                 (rng.uniform(0.4, 0.8), 0.01, rng.uniform(0.08, 0.17)), flat("cloudc", "#26335c"), sub=2)
    horizon = top + height * 0.74
    for layer, (d, wall, roof, lo, hi, lit) in enumerate((
            (9, "#222c4c", "#19213c", 0.22, 0.34, 0.18),
            (7, "#1a2038", "#10152a", 0.12, 0.24, 0.3))):
        x = left - 40 + layer * 30
        while x < right + 40:
            w = rng.uniform(110, 190)
            house(x, w, horizon - height * rng.uniform(lo, hi), horizon + 6, d, wall, roof, rng, lit)
            x += w + rng.uniform(4, 22)
    # shop fronts and neon
    x = left + 30
    while x < right - 60:
        w = rng.uniform(90, 140)
        col = rng.choice(("#c8702e", "#a8582a", "#d89a48"))
        rect(x, horizon - 62, x + w, horizon, 6.6, flat("shop" + col, col, 0.85))
        poly("awning", [P(x - 10, horizon - 62, 6.5), P(x + 6, horizon - 88, 6.5), P(x + w - 6, horizon - 88, 6.5),
                        P(x + w + 10, horizon - 62, 6.5)], flat("awning", "#4a1830"))
        for k in range(1, 4):
            rect(x + w * k / 4, horizon - 60, x + w * k / 4 + 4, horizon, 6.45, flat("frame", "#080a16"))
        neon = rng.choice(("#ff58c8", "#52e0ff", "#9dff7a"))
        rect(x + w + 12, horizon - 130, x + w + 40, horizon - 104, 6.4, flat("neon" + neon, neon, 0.8))
        x += w + rng.uniform(90, 200)
    gradient("road", [(0, "#2b2a46"), (0.35, "#1b1b31"), (1, "#0b0c18")], 6.3, left - 20, horizon, right + 20, bottom + 20)
    for _ in range(int(width * (bottom - horizon) / 900)):
        y = rng.uniform(horizon + 6, bottom)
        k = (y - horizon) / (bottom - horizon)
        ball("cobble", P(rng.uniform(left, right), y, 6.0), (0.06 + k * 0.17, 0.01, 0.02 + k * 0.05),
             flat("cob", rng.choice(("#2c2d4a", "#24253f"))), sub=1)
    for _ in range(int(width / 26)):
        x, col = rng.uniform(left, right), rng.choice(("#a4602c", "#8a3a78", "#2d6f8c", "#8d7a3a"))
        y = rng.uniform(horizon + 8, horizon + 70)
        ball("shine", P(x, y, 5.8), (rng.uniform(0.06, 0.2), 0.01, 0.014), flat("shine" + col, col), sub=1)


def foreground(width, height, rng):
    """Brick wall with gutter on the left, tiled roof on the right (framing)."""
    left, right = 688 - width / 2, 688 + width / 2
    bottom = 384 + height / 2
    top = 384 - height / 2
    wall_w = max(90, width * 0.11)
    rect(left - 20, top - 20, left + wall_w, bottom + 20, 3.0, flat("mortar", "#100d16"))
    for row, y in enumerate(range(int(top), int(bottom), 28)):
        for x in range(int(left) - 40 + (row % 2) * 30, int(left + wall_w) - 20, 62):
            col = rng.choice(("#2c1f2a", "#33222a", "#271c28", "#3a2a30"))
            rect(x, y, min(x + 56, left + wall_w - 4), y + 23, 2.9, flat("brick" + col, col))
    tube("gutter", [P(left - 20, top + height * 0.2, 2.6), P(left + wall_w + 130, top + height * 0.07, 2.6)],
         [0.2, 0.2], mat("metal", "#2c2c3c", 0.35, metallic=0.7))
    tube("pipe", [P(left + wall_w, top + height * 0.13, 2.7), P(left + wall_w + 4, bottom, 2.7)], [0.13, 0.13],
         mat("metal", "#2c2c3c", 0.35, metallic=0.7))
    # roof wedge on the right
    ridge_y = 384 + height * 0.27
    x0 = right - min(width * 0.36, 520)
    poly("rooffill", [P(x0, ridge_y + 70, 2.4), P(right + 30, ridge_y - 90, 2.4), P(right + 30, bottom + 30, 2.4),
                      P(x0 + 60, bottom + 30, 2.4)], flat("rooffill", "#0f101d"))
    tile = mat("tile", "#232a46", 0.62, bump=0.4, bump_scale=3)
    for row in range(8):
        for col in range(14):
            x = x0 + col * 58 + (row % 2) * 29
            y = ridge_y + 84 + row * 42 - (x - x0) * 0.3
            if x < right + 20 and y < bottom + 20:
                o = poly("slate", [P(x, y + 12, 2.3 - row * 0.03), P(x + 54, y - 4, 2.3 - row * 0.03),
                                   P(x + 58, y + 40, 2.2 - row * 0.03), P(x + 4, y + 56, 2.2 - row * 0.03)], tile)
                o.modifiers.new("t", "SOLIDIFY").thickness = 0.05
    tube("ridge", [P(x0 - 16, ridge_y + 82, 1.9), P(right + 30, ridge_y - 88, 1.9)], [0.15, 0.15], tile)


def backdrop(width, height, path, seed):
    reset()
    stage(width, height, P(688, 384), max(width, height) / 100, transparent=False, samples=24)
    rng = random.Random(seed)
    street(width, height, rng)
    foreground(width, height, rng)
    render(path)


def keyart(width, height, path):
    """Both characters composed like the reference illustration (no lettering)."""
    reset()
    stage(width, height, P(688, 384), 13.76, transparent=False, samples=64)
    rng = random.Random(8)
    street(1376, 768, rng)
    foreground(1376, 768, rng)
    sini = sinibbio()
    pose(sini, 0)
    sini["root"].location = Vector((0, 0, 0))
    pata = patagarro()
    pose(pata, 0.0)
    pata["root"].location = Vector((0.2, 0, -0.1))
    # perch for Patagarro
    slate = mat("tile", "#232a46", 0.62, bump=0.4, bump_scale=3)
    o = poly("perch", [P(782, 640, -1.0), P(1020, 740, -0.2), P(1420, 668, -0.2), P(1180, 598, -1.0)], slate)
    o.modifiers.new("t", "SOLIDIFY").thickness = 0.12
    poly("perch_front", [P(782, 642, -0.2), P(1020, 740, -0.2), P(1420, 668, -0.2), P(1420, 800, -0.2), P(800, 800, -0.2)],
         flat("rooffill", "#0f101d"))
    tube("perch_edge", [P(778, 640, -1.05), P(1018, 742, -0.35), P(1420, 668, -0.35)], [0.07] * 3, slate)
    render(path)


def token(path):
    """Golden word medallion with a raised star."""
    reset()
    stage(192, 192, Vector((0, 0, 0)), 2.5, samples=48)
    gold = mat("gold", "#ffc73d", 0.24, metallic=0.85, emit="#8a5600", strength=0.55)
    deep = mat("golddeep", "#a96d12", 0.35, metallic=0.8)
    ball("coin", (0, 0.1, 0), (1.0, 0.2, 1.0), deep, line=0.05)
    tube("rim", [Vector((math.cos(a) * 0.96, -0.02, math.sin(a) * 0.96)) for a in [i / 24 * TAU for i in range(25)]],
         [0.1] * 25, gold)
    pts = [Vector((math.sin(i * math.pi / 5) * (0.7 if i % 2 == 0 else 0.3), -0.25,
                   math.cos(i * math.pi / 5) * (0.7 if i % 2 == 0 else 0.3))) for i in range(10)]
    star = poly("star", pts, gold)
    star.modifiers.new("t", "SOLIDIFY").thickness = 0.12
    for i in range(10):
        tube("star_edge", [pts[i], pts[(i + 1) % 10]], [0.03, 0.03], flat("hl", "#fff1b0"))
    render(path)


def icons():
    """Sinibbio's face under the bowler, on the moonlit violet."""
    for size, name, scale in ((192, "icon-192.png", 3.3), (512, "icon-512.png", 3.3),
                              (512, "icon-maskable-512.png", 4.4)):
        reset()
        stage(size, size, P(578, 205), scale, transparent=False, samples=48)
        rect(300, -80, 860, 500, 5, flat("iconbg", "#171634"))
        for i, (r, c) in enumerate(((1.9, "#232a52"), (1.35, "#3a477a"))):
            ball("halo", P(600, 190, 4.5 - i * 0.2), (r, 0.01, r), flat("halo" + c, c), sub=4)
        sinibbio()
        render(os.path.join(ICONS, name), "PNG")


TARGETS = {
    "sinibbio": lambda: character("sinibbio", 400, 8, os.path.join(OUT, "sinibbio.webp")),
    "reale": lambda: character("reale", 480, 8, os.path.join(OUT, "reale.webp")),
    "patagarro": lambda: character("patagarro", 256, 8, os.path.join(OUT, "patagarro.webp")),
    "keyart": lambda: keyart(1376, 768, os.path.join(OUT, "keyart.webp")),
    "street": lambda: (backdrop(1600, 900, os.path.join(OUT, "street-wide.webp"), 31),
                       backdrop(900, 1600, os.path.join(OUT, "street-tall.webp"), 47)),
    "token": lambda: token(os.path.join(OUT, "token.webp")),
    "icons": icons,
}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    os.makedirs(OUT, exist_ok=True)
    if args[0] == "preview":
        folder = os.environ.get("SINIBBIO_PREVIEW_DIR", bpy.app.tempdir)
        for name in args[1:]:
            path = os.path.join(folder, name + ".png")
            if name == "keyart":
                keyart(1376, 768, path)
            else:
                character(name, 800, 1, path)
        return
    for name in (TARGETS if args[0] == "all" else args):
        TARGETS[name]()


if __name__ == "__main__":
    main()
