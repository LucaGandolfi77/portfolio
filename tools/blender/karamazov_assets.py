#!/usr/bin/env python3
"""
I FRATELLI KARAMAZOV - Blender asset bakery.

Builds, from primitives only, every picture used by pages/content/karamazov.html:
painted-wood character busts, stage backdrops, clue icons and the title cover.
No external models or textures.

Usage:
    blender -b --factory-startup --python tools/blender/karamazov_assets.py -- all
    ... -- chars | scenes | items | cover        (one group)
    ... -- one <name>                            (a single asset)

Backdrops keep their subject in the central third, because a phone held upright
crops the sides away.
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "pages", "content", "karamazov", "assets")
TAU = math.pi * 2


# ───────────────────────── helpers ─────────────────────────

def lin(hexcolor):
    h = hexcolor.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def mat(color, rough=0.6, emit=0.0, metal=0.0):
    name = f"m{color}{rough}{emit}{metal}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = lin(color)
        b.inputs["Emission Strength"].default_value = emit
    return m


def link(name, verts, faces, color, smooth=False, **kw):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(mat(color, **kw))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def lathe(profile, color, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=32, smooth=True, **kw):
    """Solid of revolution around Z from a list of (radius, z)."""
    verts, faces = [], []
    for r, z in profile:
        for i in range(seg):
            a = TAU * i / seg
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(len(profile) - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    faces.append(tuple(reversed(range(seg))))
    faces.append(tuple(range((len(profile) - 1) * seg, len(profile) * seg)))
    ob = link("lathe", verts, faces, color, smooth, **kw)
    ob.location, ob.scale, ob.rotation_euler = loc, scale, rot
    if smooth:
        for p in ob.data.polygons[-2:]:
            p.use_smooth = False
    return ob


def ball(loc, r, color, scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    prof = [(max(r * math.sin(math.pi * i / 16), 1e-4), -r * math.cos(math.pi * i / 16)) for i in range(17)]
    return lathe(prof, color, loc, scale, rot, seg=28, **kw)


def cyl(loc, r, h, color, r2=None, rot=(0, 0, 0), seg=28, smooth=False, **kw):
    r2 = r if r2 is None else r2
    return lathe([(r, -h / 2), (max(r2, 1e-4), h / 2)], color, loc, rot=rot, seg=seg, smooth=smooth, **kw)


def box(loc, size, color, rot=(0, 0, 0), bevel=0.02, **kw):
    x, y, z = (s / 2 for s in size)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = link("box", v, f, color, **kw)
    ob.location, ob.rotation_euler = loc, rot
    if bevel:
        mod = ob.modifiers.new("b", "BEVEL")
        mod.width, mod.segments = bevel, 2
    return ob


def tube(points, r, color, **kw):
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = r, 4, True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cu.materials.append(mat(color, **kw))
    ob = bpy.data.objects.new("tube", cu)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def light(kind, loc, energy, color="#ffffff", size=1.0, target=(0, 0, 0)):
    data = bpy.data.lights.new("l", kind)
    data.energy = energy
    data.color = lin(color)[:3]
    if kind == "AREA":
        data.size = size
    elif kind == "POINT":
        data.shadow_soft_size = 0.2
    ob = bpy.data.objects.new("l", data)
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)
    if kind != "POINT":
        aim(ob, target)
    return ob


def reset(w, h, sky, sky_strength=1.0, transparent=False, quality=82):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 48
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.render.image_settings.quality = quality
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = lin(sky)
    bg.inputs["Strength"].default_value = sky_strength
    return sc


def camera(loc, target, lens=50, ortho=None):
    cam = bpy.data.cameras.new("c")
    cam.lens = lens
    if ortho:
        cam.type, cam.ortho_scale = "ORTHO", ortho
    ob = bpy.data.objects.new("c", cam)
    ob.location = loc
    aim(ob, target)
    sc = bpy.context.scene
    sc.collection.objects.link(ob)
    sc.camera = ob


def render(path):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    bpy.context.scene.render.filepath = full
    bpy.ops.render.render(write_still=True)
    print("rendered", path)


# ───────────────────────── characters ─────────────────────────

CHARS = {
    "fedor": dict(coat="#6d2b2b", trim="#c9a45c", shirt="#e8ddc6", hair="#8d8174", style="bald", beard="goatee", skin="#d9a183", wide=1.12, nose=1.5, brow=0.12),
    "dmitri": dict(coat="#37452f", trim="#b58a3c", shirt="#efe6d2", hair="#4a2b1c", style="short", beard="moustache", skin="#d6a27e", wide=1.15, brow=-0.2, collar="military"),
    "ivan": dict(coat="#1f2a44", trim="#8fa3c8", shirt="#f0ece2", hair="#6a4a30", style="swept", skin="#e0b695", brow=-0.12, collar="cravat"),
    "alesa": dict(coat="#1b1b20", trim="#4a4a55", shirt="#d8d2c4", hair="#a56f3b", style="long", skin="#efc4a4", brow=0.08, collar="cassock", cross=True, blush=True),
    "zosima": dict(coat="#201c1a", trim="#d3b266", shirt="#d9d3c5", hair="#e6e2da", style="long", beard="long", skin="#d7ab8c", hat="skufia", cross=True, brow=0.15, collar="cassock", wide=0.95),
    "grusenka": dict(coat="#7a1f3d", trim="#e0b04e", shirt="#f2e3d5", hair="#2a1712", style="woman", skin="#f0c3a6", lips="#b3303f", blush=True, wide=0.88, shawl="#232027"),
    "katerina": dict(coat="#22454b", trim="#d9d4c3", shirt="#f4efe6", hair="#1c1410", style="updo", skin="#e9c2a8", lips="#9c4048", brow=-0.15, wide=0.88, collar="high"),
    "smerdjakov": dict(coat="#5b5f52", trim="#b9b29a", shirt="#e5dfc9", hair="#9a8456", style="slick", skin="#d6bd94", brow=0.0, collar="cravat", wide=0.85, smirk=True),
    "lise": dict(coat="#6f86a8", trim="#f2e9da", shirt="#f6f0e6", hair="#8a4f2a", style="girl", skin="#f3cbb0", lips="#b85a5e", blush=True, wide=0.78, bow="#c2445a"),
    "chochlakova": dict(coat="#6b4a73", trim="#e8dcc8", shirt="#f4efe6", hair="#5a3a26", style="updo", skin="#edc4a8", lips="#a8434c", blush=True, hat="lace", collar="high"),
    "kolja": dict(coat="#2f4a63", trim="#c9a45c", shirt="#e8e2d4", hair="#b07b42", style="short", skin="#efc2a0", hat="cap", wide=0.82, brow=-0.1, blush=True),
    "iljusa": dict(coat="#6e5a45", trim="#8d765a", shirt="#ddd3bd", hair="#c49a63", style="short", skin="#e8c9b6", wide=0.72, brow=0.22),
    "snegirev": dict(coat="#5a5347", trim="#8a7a52", shirt="#c9c0a8", hair="#a0643a", style="thin", beard="wisp", skin="#d4a181", wide=0.86, brow=0.28, collar="military"),
    "rakitin": dict(coat="#3b3338", trim="#6c5f66", shirt="#e6e0d3", hair="#3c2a1e", style="swept", skin="#ddb091", glasses=True, smirk=True, collar="cravat", wide=0.95),
    "diavolo": dict(coat="#5d4b33", trim="#8b7a54", shirt="#d6cba9", hair="#55504c", style="thin", beard="goatee", skin="#c9a58e", monocle=True, smirk=True, brow=-0.25, collar="cravat"),
    "fetjukovic": dict(coat="#16181d", trim="#7a7f8c", shirt="#fbf8f0", hair="#6f6152", style="slick", skin="#dcae90", collar="cravat", smirk=True),
    "procuratore": dict(coat="#143428", trim="#d4af37", shirt="#efeadc", hair="#3a3430", style="thin", beard="sideburns", skin="#d3a98d", brow=-0.18, collar="military"),
    "inquisitore": dict(coat="#7e1416", trim="#d4af37", shirt="#a5201f", hair="#cfc8bc", style="bald", skin="#bd9a82", hat="cardinal", brow=-0.28, cross=True, wide=0.92, collar="cassock"),
}


def bust(c):
    """A turned-and-painted wooden figurine, head and shoulders, facing -Y."""
    w = c.get("wide", 1.0)
    coat, trim, skin, hair = c["coat"], c["trim"], c["skin"], c["hair"]
    lathe([(1.28, -1.9), (1.22, -0.9), (1.12, -0.2), (0.82, 0.22), (0.30, 0.48)], coat, scale=(w, 0.62, 1))
    cyl((0, 0, 0.62), 0.24, 0.45, skin, smooth=True)

    kind = c.get("collar")
    if kind == "cassock":
        lathe([(0.36, 0.28), (0.30, 0.62)], coat, scale=(1, 0.9, 1))
    elif kind == "military":
        lathe([(0.34, 0.34), (0.29, 0.62)], coat, scale=(1, 0.9, 1))
        tube([(-0.27, -0.2, 0.6), (0, -0.29, 0.6), (0.27, -0.2, 0.6)], 0.025, trim, metal=0.6, rough=0.4)
        for s in (-1, 1):
            box((s * 0.9 * w, -0.05, 0.05), (0.5, 0.5, 0.09), trim, rot=(0, s * 0.45, 0), metal=0.6, rough=0.4)
        for z in (0.0, -0.35, -0.7):
            ball((0, -0.70 - (0.04 if z < -0.2 else -0.05), z), 0.055, trim, metal=0.8, rough=0.3)
    elif kind == "high":
        lathe([(0.34, 0.36), (0.27, 0.68)], c["shirt"], scale=(1, 0.9, 1))
        ball((0, -0.33, 0.4), 0.09, trim, metal=0.5, rough=0.3)
    else:
        for s in (-1, 1):
            link("lapel", [(0, -0.64, -0.55), (s * 0.34, -0.50, 0.30), (s * 0.12, -0.36, 0.45)],
                 [(0, 1, 2)] if s > 0 else [(0, 2, 1)], c["shirt"])
            tube([(s * 0.36, -0.50, 0.30), (s * 0.18, -0.66, -0.1), (0.0, -0.69, -0.55)], 0.045, trim)
        if kind == "cravat":
            ball((0, -0.42, 0.34), 0.14, "#2a1c22", scale=(1.3, 0.7, 0.8))
            ball((0, -0.54, 0.12), 0.1, "#2a1c22", scale=(0.8, 0.6, 1.8))

    # head
    hz = 1.35
    hw = 0.94 + (w - 1) * 0.35
    ball((0, 0, hz), 0.66, skin, scale=(hw, 0.9, 1.08))
    for s in (-1, 1):
        ball((s * 0.62 * hw, 0.02, hz - 0.03), 0.13, skin, scale=(0.5, 0.6, 1))
        ex = s * 0.23
        ball((ex, -0.548, hz + 0.07), 0.095, "#f3ede2", scale=(1.15, 0.5, 0.8))
        ball((ex, -0.595, hz + 0.065), 0.050, "#241a14", rough=0.15)
        ball((ex + 0.017, -0.644, hz + 0.088), 0.012, "#ffffff", emit=1.0)
        t = c.get("brow", 0.0)
        tube([(s * 0.38, -0.52, hz + 0.23 - t * 0.12), (s * 0.23, -0.60, hz + 0.255), (s * 0.08, -0.60, hz + 0.23 + t * 0.2)],
             0.030, "#cfc9bf" if hair == "#e6e2da" else hair)
        if c.get("blush"):
            ball((s * 0.34, -0.50, hz - 0.15), 0.12, "#dd8d80", scale=(1.1, 0.35, 0.7))
    n = c.get("nose", 1.0)
    ball((0, -0.60, hz - 0.08), 0.09 * (0.7 + 0.3 * n), skin, scale=(0.85, 1.0 * n ** 0.6, 1.0))
    tube([(0, -0.575, hz + 0.1), (0, -0.62, hz - 0.05)], 0.04, skin)
    lips = c.get("lips", "#8d4a42")
    lift = 0.05 if c.get("smirk") else 0.0
    tube([(-0.15, -0.545, hz - 0.28), (0, -0.585, hz - 0.30), (0.15, -0.545, hz - 0.28 + lift)],
         0.034 if "lips" in c else 0.022, lips)

    # hair
    st = c["style"]

    def cap(z=0.22, y=0.09, s=(1.0, 0.98, 0.9), r=0.68):
        ball((0, y, hz + z), r, hair, scale=(s[0] * hw, s[1], s[2]), rough=0.55)

    if st in ("short", "swept", "slick", "long", "woman", "updo", "girl"):
        cap()
    if st == "short":
        for i in range(9):
            a = -1.1 + i * 0.275
            ball((0.50 * math.sin(a), -0.36 - 0.12 * math.cos(a), hz + 0.50 + 0.12 * math.cos(a)), 0.15, hair, scale=(1, 0.9, 0.75))
    elif st == "swept":
        tube([(-0.45, -0.34, hz + 0.42), (-0.1, -0.52, hz + 0.62), (0.45, -0.28, hz + 0.58)], 0.15, hair)
    elif st == "slick":
        tube([(-0.5, -0.30, hz + 0.38), (-0.2, -0.46, hz + 0.54), (0.5, -0.30, hz + 0.40)], 0.085, hair, rough=0.25)
    elif st == "long":
        for s in (-1, 1):
            tube([(s * 0.45, -0.18, hz + 0.45), (s * 0.66 * hw, 0.0, hz + 0.0), (s * 0.58, 0.02, hz - 0.62)], 0.17, hair)
        ball((0, 0.28, hz - 0.2), 0.55, hair, scale=(1.1, 0.7, 1.2))
        tube([(-0.42, -0.36, hz + 0.45), (0, -0.50, hz + 0.58), (0.42, -0.36, hz + 0.45)], 0.1, hair)
    elif st in ("woman", "updo", "girl"):
        for s in (-1, 1):
            tube([(0.0, -0.46, hz + 0.58), (s * 0.45, -0.36, hz + 0.38), (s * 0.60 * hw, -0.12, hz - 0.02)], 0.13, hair)
        if st == "updo":
            ball((0, 0.18, hz + 0.78), 0.34, hair, scale=(1.1, 0.9, 0.85))
        elif st == "woman":
            ball((0, 0.30, hz - 0.1), 0.60, hair, scale=(1.15, 0.7, 1.15))
            tube([(0.55, -0.05, hz - 0.2), (0.66, -0.3, hz - 0.75), (0.45, -0.55, hz - 1.2)], 0.13, hair)
        else:
            for s in (-1, 1):
                tube([(s * 0.62, 0.0, hz), (s * 0.78, -0.05, hz - 0.5), (s * 0.66, -0.2, hz - 0.95)], 0.16, hair)
    elif st == "bald":
        for s in (-1, 1):
            ball((s * 0.50 * hw, 0.1, hz + 0.05), 0.24, hair, scale=(0.8, 1.2, 1.1))
        ball((0, 0.34, hz - 0.02), 0.42, hair, scale=(1.3, 0.8, 0.9))
    elif st == "thin":
        ball((0, 0.26, hz + 0.12), 0.58, hair, scale=(1.05 * hw, 0.8, 0.85))
        tube([(-0.34, -0.40, hz + 0.50), (0.05, -0.36, hz + 0.66), (0.42, -0.18, hz + 0.54)], 0.05, hair)

    # beards
    bd = c.get("beard")
    if bd in ("moustache", "goatee", "long", "wisp"):
        for s in (-1, 1):
            tube([(0, -0.64, hz - 0.20), (s * 0.15, -0.62, hz - 0.22), (s * 0.31, -0.51, hz - 0.30 + (0.1 if bd == "moustache" else 0))],
                 0.048, hair)
    if bd == "goatee":
        lathe([(0.01, -0.34), (0.13, -0.05), (0.09, 0.07)], hair, loc=(0, -0.46, hz - 0.52), scale=(1, 0.6, 1))
    elif bd == "wisp":
        lathe([(0.01, -0.45), (0.17, -0.12), (0.18, 0.08)], hair, loc=(0, -0.40, hz - 0.55), scale=(1.2, 0.5, 1))
    elif bd == "long":
        lathe([(0.02, -1.05), (0.26, -0.65), (0.43, -0.15), (0.36, 0.12)], hair, loc=(0, -0.30, hz - 0.50), scale=(1, 0.65, 1))
        for x in (-0.22, 0.0, 0.22):
            tube([(x, -0.55, hz - 0.45), (x * 1.1, -0.63, hz - 0.85), (x * 0.5, -0.50, hz - 1.35)], 0.055, hair)
    elif bd == "sideburns":
        for s in (-1, 1):
            tube([(s * 0.57, -0.24, hz + 0.1), (s * 0.52, -0.36, hz - 0.2), (s * 0.36, -0.46, hz - 0.36)], 0.10, hair)

    # accessories
    hat = c.get("hat")
    if hat == "skufia":
        lathe([(0.60, 0.0), (0.54, 0.28), (0.30, 0.50), (0.02, 0.56)], coat, loc=(0, 0.05, hz + 0.48), scale=(hw, 0.95, 1))
    elif hat == "cardinal":
        lathe([(0.66, 0.0), (0.62, 0.2), (0.34, 0.36), (0.02, 0.40)], "#a5201f", loc=(0, 0.03, hz + 0.40), scale=(hw, 0.95, 1))
        tube([(-0.62, -0.1, hz + 0.45), (0, -0.62, hz + 0.47), (0.62, -0.1, hz + 0.45)], 0.04, trim, metal=0.7, rough=0.3)
    elif hat == "cap":
        lathe([(0.60, 0.0), (0.70, 0.22), (0.64, 0.32), (0.02, 0.36)], coat, loc=(0, 0.04, hz + 0.50), rot=(0.08, 0, 0))
        tube([(-0.56, -0.22, hz + 0.53), (0, -0.66, hz + 0.52), (0.56, -0.22, hz + 0.53)], 0.035, trim)
        ball((0, -0.55, hz + 0.50), 0.2, "#10151d", scale=(2.0, 1.1, 0.18), rough=0.2)
    elif hat == "lace":
        for i in range(11):
            a = -1.4 + i * 0.28
            ball((0.62 * math.sin(a), -0.18, hz + 0.28 + 0.48 * math.cos(a)), 0.11, c["shirt"], scale=(1, 0.6, 1))
    if c.get("bow"):
        for s in (-1, 1):
            ball((s * 0.22 + 0.3, -0.25, hz + 0.72), 0.18, c["bow"], scale=(1.3, 0.5, 0.8), rot=(0, s * 0.4, 0))
        ball((0.3, -0.3, hz + 0.72), 0.08, c["bow"])
    if c.get("shawl"):
        lathe([(1.30, -0.75), (1.14, -0.15), (0.84, 0.24), (0.40, 0.46)], c["shawl"], loc=(0, 0.12, 0.01), scale=(w * 1.04, 0.62, 1))
    if c.get("cross"):
        tube([(-0.28, -0.40, 0.45), (-0.2, -0.70, -0.1), (0, -0.78, -0.5), (0.2, -0.70, -0.1), (0.28, -0.40, 0.45)], 0.018, trim, metal=0.9, rough=0.3)
        box((0, -0.80, -0.78), (0.08, 0.05, 0.48), trim, metal=0.9, rough=0.3)
        box((0, -0.80, -0.69), (0.30, 0.05, 0.08), trim, metal=0.9, rough=0.3)
    if c.get("glasses") or c.get("monocle"):
        for s in ((-1, 1) if c.get("glasses") else (1,)):
            ring = [(s * 0.23 + 0.15 * math.cos(a), -0.66, hz + 0.07 + 0.13 * math.sin(a)) for a in [TAU * i / 8 for i in range(9)]]
            tube(ring, 0.016, "#c9a45c", metal=0.9, rough=0.25)
        if c.get("glasses"):
            tube([(-0.09, -0.66, hz + 0.1), (0, -0.67, hz + 0.13), (0.09, -0.66, hz + 0.1)], 0.014, "#c9a45c", metal=0.9)
        else:
            tube([(0.38, -0.64, hz + 0.02), (0.55, -0.55, hz - 0.5), (0.3, -0.6, 0.1)], 0.008, "#14100c")


def portrait_lights(rim="#c0503a"):
    light("AREA", (-4, -5, 5), 520, "#ffe6c4", 3, (0, 0, 1))
    light("AREA", (5, -3, 1.5), 170, "#b9c9ff", 4, (0, 0, 0.8))
    light("AREA", (2.5, 3.5, 3.5), 260, rim, 2, (0, 0, 1))


def do_char(name):
    reset(480, 600, "#3a2f2c", 0.6, transparent=True, quality=88)
    bust(CHARS[name])
    portrait_lights("#7bd08a" if name == "diavolo" else "#c0503a")
    camera((0.9, -11, 1.5), (0, 0, 0.62), ortho=3.55)
    render(f"chars/{name}.webp")


# ───────────────────────── set pieces ─────────────────────────

def floor(color="#4a3023", size=40):
    box((0, 4, -0.1), (size, size, 0.2), color, bevel=0, rough=0.8)


def planks(color="#4a3023", alt="#3d271c"):
    for i in range(-14, 15):
        box((i * 0.7, 4, -0.08), (0.68, 24, 0.18), color if i % 2 else alt, bevel=0.01, rough=0.55)


def wall(color, y=4.0, z=4.0):
    box((0, y + 0.2, z), (24, 0.4, 9), color, bevel=0, rough=0.9)


def logs(color="#5b3d26", alt="#4d3320", y=4.0):
    for i in range(17):
        cyl((0, y, 0.25 + i * 0.46), 0.26, 24, color if i % 2 else alt, rot=(0, math.pi / 2, 0), seg=14, smooth=True, rough=0.85)


def window(x, z, w=1.8, h=2.2, y=3.7, sky="#31456e", glow=0.8, frame="#cbb893"):
    box((x, y, z), (w, 0.1, h), sky, emit=glow, bevel=0)
    for dx in (-w / 2, 0, w / 2):
        box((x + dx, y - 0.1, z), (0.12, 0.14, h + 0.12), frame)
    for dz in (-h / 2, h * 0.18, h / 2):
        box((x, y - 0.1, z + dz), (w + 0.12, 0.14, 0.12), frame)


def candle(x, y, z, power=60, tall=0.5):
    cyl((x, y, z + tall / 2), 0.06, tall, "#efe3c2", smooth=True)
    ball((x, y, z + tall + 0.11), 0.06, "#ffb347", scale=(0.8, 0.8, 1.9), emit=12)
    light("POINT", (x, y - 0.15, z + tall + 0.25), power, "#ffaa55")


def table(x, y, w=3.0, d=1.4, h=1.0, color="#6b3f28", cloth=None):
    box((x, y, h), (w, d, 0.12), cloth or color)
    if cloth:
        box((x, y - d / 2, h - 0.22), (w + 0.02, 0.05, 0.45), cloth)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl((x + sx * (w / 2 - 0.15), y + sy * (d / 2 - 0.15), h / 2), 0.07, h, color)


def chair(x, y, color="#5a3320", face=1):
    box((x, y, 0.65), (0.8, 0.8, 0.1), color)
    box((x, y + 0.38 * face, 1.35), (0.8, 0.1, 1.4), color, bevel=0.15)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl((x + sx * 0.32, y + sy * 0.32, 0.32), 0.05, 0.65, color)


def bottle(x, y, z, color="#2f5a35", s=1.0):
    lathe([(0.14, 0), (0.15, 0.4), (0.05, 0.55), (0.045, 0.75)], color, loc=(x, y, z), scale=(s, s, s), rough=0.15, metal=0.2)


def glass(x, y, z, color="#a8431f"):
    lathe([(0.07, 0), (0.02, 0.02), (0.02, 0.1), (0.08, 0.14), (0.1, 0.27)], color, loc=(x, y, z), rough=0.12, metal=0.3)


def samovar(x, y, z):
    c = dict(metal=1.0, rough=0.25)
    lathe([(0.25, 0), (0.12, 0.1), (0.32, 0.3), (0.36, 0.7), (0.18, 0.85), (0.1, 0.95), (0.16, 1.05)], "#c8913f", loc=(x, y, z), **c)
    for s in (-1, 1):
        tube([(x + s * 0.34, y, z + 0.65), (x + s * 0.55, y, z + 0.55), (x + s * 0.34, y, z + 0.38)], 0.035, "#c8913f", **c)
    tube([(x, y - 0.34, z + 0.35), (x, y - 0.52, z + 0.35), (x, y - 0.55, z + 0.25)], 0.03, "#c8913f", **c)


def icon(x, z, y=3.65, s=1.0, halo="#e0b64a"):
    box((x, y, z), (0.9 * s, 0.12, 1.15 * s), "#6e4a22")
    box((x, y - 0.08, z), (0.72 * s, 0.05, 0.97 * s), "#caa24a", metal=0.9, rough=0.35)
    cyl((x, y - 0.12, z + 0.14 * s), 0.25 * s, 0.03, halo, rot=(math.pi / 2, 0, 0), emit=0.35)
    ball((x, y - 0.15, z + 0.12 * s), 0.13 * s, "#c08a63", scale=(0.85, 0.3, 1.1))
    lathe([(0.28 * s, 0), (0.08 * s, 0.34 * s)], "#7a1f1f", loc=(x, y - 0.13, z - 0.38 * s), scale=(1, 0.2, 1))


def books(x, y, z, n=8):
    random.seed(int(x * 100) + int(z * 10))
    for _ in range(n):
        h, w = random.uniform(0.4, 0.62), random.uniform(0.09, 0.17)
        box((x, y, z + h / 2), (w, 0.34, h), random.choice(["#6d2b2b", "#2b3f5c", "#37452f", "#7a5a2e", "#3b2a3f"]))
        x += w + 0.015


def tree(x, y, s=1.0, leaf=("#b4612a", "#c98a2e", "#8f3d22"), bare=False):
    random.seed(int(x * 31 + y * 7))
    cyl((x, y, 1.1 * s), 0.18 * s, 2.2 * s, "#4a3527", r2=0.1 * s)
    for _ in range(6):
        a, up = random.uniform(0, TAU), random.uniform(0.4, 1.4)
        tip = (x + math.cos(a) * 0.9 * s, y + math.sin(a) * 0.5 * s, (2.0 + up) * s)
        tube([(x, y, 1.9 * s), tip], 0.045 * s, "#4a3527")
        if not bare:
            ball(tip, random.uniform(0.45, 0.75) * s, random.choice(leaf), scale=(1, 0.8, 0.85), rough=0.9)


def dome(x, y, z, s=1.0, color="#d9a733"):
    cyl((x, y, z), 0.55 * s, 0.9 * s, "#e9e1d0", smooth=True)
    lathe([(0.52, 0), (0.78, 0.35), (0.72, 0.75), (0.38, 1.12), (0.07, 1.45), (0.02, 1.7)], color,
          loc=(x, y, z + 0.45 * s), scale=(s, s, s), metal=0.85, rough=0.3)
    box((x, y, z + 2.45 * s), (0.05 * s, 0.05, 0.6 * s), color, metal=0.9)
    box((x, y, z + 2.55 * s), (0.3 * s, 0.05, 0.05 * s), color, metal=0.9)


def cottage(x, y, s=1.0, wood="#6a4a33", roof="#3a2a24", lit=True, snow=False):
    box((x, y, 0.9 * s), (2.4 * s, 1.6 * s, 1.8 * s), wood)
    for i in range(5):
        box((x, y - 0.81 * s, (0.25 + i * 0.35) * s), (2.42 * s, 0.03, 0.04), "#3d2a1d", bevel=0)
    v = [(-1.4, -1.0, 0), (1.4, -1.0, 0), (1.4, 1.0, 0), (-1.4, 1.0, 0), (-1.4, 0, 0.9), (1.4, 0, 0.9)]
    ob = link("roof", v, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], "#e8edf2" if snow else roof)
    ob.location, ob.scale = (x, y, 1.8 * s), (s, s, s)
    for dx in (-0.55, 0.55):
        window(x + dx * s, 0.95 * s, 0.55 * s, 0.7 * s, y=y - 0.8 * s, sky="#ffb24d" if lit else "#1a1f2e",
               glow=2.2 if lit else 0.3, frame="#d8cbb0")


def fence(y, x0=-9.0, x1=9.0, h=1.1, color="#3b2b20", gap=0.42):
    x = x0
    while x <= x1:
        box((x, y, h / 2), (0.2, 0.1, h), color)
        x += gap
    box(((x0 + x1) / 2, y + 0.08, h * 0.75), (x1 - x0, 0.08, 0.1), color)


def moon(x, z, y=14, r=0.9):
    ball((x, y, z), r, "#f2ecd2", emit=2.2)


def snowfall(n=260):
    random.seed(7)
    for _ in range(n):
        ball((random.uniform(-8, 8), random.uniform(-4, 8), random.uniform(0, 7)), random.uniform(0.012, 0.035), "#ffffff", emit=0.9)


def stars(n=90):
    random.seed(11)
    for _ in range(n):
        ball((random.uniform(-14, 14), 15, random.uniform(3, 12)), random.uniform(0.012, 0.04), "#fff6dc", emit=3)


# ───────────────────────── backdrops ─────────────────────────

def s_casa():
    planks()
    wall("#5c2220")
    for x in range(-11, 12):
        box((x * 0.9, 3.98, 4.3), (0.1, 0.05, 7), "#6f2d29", bevel=0)
    box((0, 3.9, 0.9), (24, 0.12, 1.8), "#3f2417")
    window(-3.8, 3.4)
    window(3.8, 3.4)
    box((0, 3.8, 3.6), (1.9, 0.14, 1.5), "#b98a35", metal=0.8, rough=0.35)
    box((0, 3.7, 3.6), (1.6, 0.05, 1.2), "#2f3b33")
    icon(5.9, 4.4, s=0.8)
    table(0, 1.2, 4.2, 1.7, 1.15, cloth="#d9ceb4")
    samovar(-1.2, 1.4, 1.22)
    bottle(0.1, 0.9, 1.22, "#6d2f12")
    for x in (0.5, 0.9, 1.4):
        glass(x, 0.8, 1.22)
    candle(1.7, 1.2, 1.22, 70)
    candle(-0.35, 1.7, 1.22, 40, 0.7)
    chair(-2.9, 1.0)
    chair(2.9, 1.0)


def s_cella():
    planks("#6a4a30", "#5e4029")
    wall("#b9a888")
    for x, z, s in ((-1.35, 3.5, 0.85), (0, 3.8, 1.15), (1.35, 3.5, 0.85), (-0.7, 2.35, 0.6), (0.7, 2.35, 0.6)):
        icon(x, z, s=s)
    cyl((0, 3.2, 2.55), 0.16, 0.14, "#a3302a", r2=0.2, rough=0.2)
    ball((0, 3.2, 2.7), 0.05, "#ffb347", emit=14)
    light("POINT", (0, 2.9, 2.8), 70, "#ff9a4a")
    window(-4.4, 3.2, 1.4, 1.8, sky="#cfd9c8", glow=1.4, frame="#6a4a30")
    box((3.6, 2.6, 0.55), (2.6, 1.2, 0.35), "#4a4038")
    box((3.6, 2.6, 0.82), (2.4, 1.1, 0.22), "#8a8272", bevel=0.1)
    table(-2.4, 1.7, 1.7, 1.0, 1.0)
    books(-3.0, 1.7, 1.06, 5)
    candle(-1.9, 1.6, 1.06, 50)
    chair(1.0, 1.6, "#4a2f1e")


def s_monastero():
    floor("#7d6a3a")
    box((0, 3, 0.0), (2.2, 14, 0.05), "#b9a079", bevel=0)
    for x in (-5.6, 5.6):
        box((x, 6, 1.3), (7.6, 0.8, 2.6), "#e8e0cf")
        box((x, 6, 2.7), (7.8, 1.0, 0.25), "#7c3b2c")
    box((0, 7.5, 2.0), (3.4, 2.0, 4.0), "#efe8d8")
    box((0, 6.45, 0.9), (1.1, 0.2, 1.8), "#4a2c1c")
    cyl((0, 6.45, 1.8), 0.55, 0.2, "#4a2c1c", rot=(math.pi / 2, 0, 0))
    for x in (-1.0, 1.0):
        box((x, 6.45, 2.9), (0.4, 0.1, 0.9), "#31405a")
    dome(0, 7.4, 4.4, 1.0)
    dome(-1.7, 8.2, 3.4, 0.65, "#2f6b6b")
    dome(1.7, 8.2, 3.4, 0.65, "#2f6b6b")
    tree(-3.4, 3.5, 1.15)
    tree(3.5, 3.0, 1.0)
    tree(-6.5, 1.0, 0.9)
    tree(6.6, 1.5, 1.1)
    random.seed(3)
    for _ in range(220):
        ball((random.uniform(-7, 7), random.uniform(-3, 5), 0.04), 0.07, random.choice(["#b4612a", "#c98a2e", "#8f3d22"]), scale=(1.4, 1, 0.25))


def s_giardino():
    floor("#16261c")
    stars()
    moon(2.4, 7.2)
    for i in range(6):
        a = TAU * i / 6 + 0.52
        cyl((1.7 * math.cos(a), 4 + 1.2 * math.sin(a), 1.35), 0.09, 2.7, "#8a8272")
    lathe([(2.3, 0), (1.2, 0.8), (0.1, 1.5)], "#3c4038", loc=(0, 4, 2.7), seg=6, smooth=False, scale=(1, 0.75, 1))
    table(0, 3.8, 1.5, 0.9, 0.8, "#5a4a38")
    candle(0.2, 3.8, 0.86, 90, 0.35)
    for x, y, s in ((-4.2, 5, 1.2), (4.4, 4.5, 1.1), (-6.5, 2, 1.0), (6.8, 1.5, 0.9)):
        tree(x, y, s, ("#1f3a28", "#28462f", "#16301f"))
    random.seed(5)
    for _ in range(40):
        x = random.choice([-1, 1]) * random.uniform(2.0, 7)
        ball((x, random.uniform(0, 4), 0.2), random.uniform(0.2, 0.5), "#1d3525", scale=(1.2, 1, 0.7))
    fence(6.5, color="#2a251c")


def s_strada():
    floor("#6a5844")
    for x, y, s, w in ((-4.6, 4.5, 1.15, "#7a5638"), (-1.4, 7.5, 1.0, "#5f6b70"), (1.9, 7.0, 1.05, "#8a6a42"), (5.0, 4.2, 1.15, "#6a4a33")):
        cottage(x, y, s, w, lit=False)
    dome(0.3, 13, 3.0, 0.9)
    box((0.3, 13, 1.5), (1.6, 1.0, 3.0), "#e4dccb")
    fence(3.2, -9, -2.6)
    fence(3.2, 2.8, 9)
    tree(-3.0, 6, 1.0, bare=True)
    tree(3.6, 6.5, 0.9, bare=True)
    box((0.4, 2.0, 0.02), (1.8, 0.7, 0.02), "#44566b", rough=0.05, metal=0.6, bevel=0)


def s_izba():
    planks("#5a4530", "#4f3c2a")
    logs("#6a5038", "#5c4530")
    window(0.2, 3.0, 1.3, 1.2, sky="#9fb0bd", glow=1.2, frame="#8a7455")
    box((-3.2, 2.4, 1.2), (2.0, 1.8, 2.4), "#cfc6b4", bevel=0.2)
    box((-3.2, 1.48, 0.8), (0.8, 0.05, 0.8), "#1a1210")
    light("POINT", (-3.2, 1.2, 0.8), 35, "#ff7a30")
    box((1.7, 2.4, 0.55), (2.2, 1.2, 0.3), "#4a3a2c")
    box((1.7, 2.4, 0.82), (2.0, 1.05, 0.26), "#9a5a48", bevel=0.12)
    ball((2.45, 2.35, 1.08), 0.35, "#d8d0bd", scale=(1.1, 1.2, 0.5))
    table(-0.5, 1.4, 1.3, 0.9, 0.85, "#6b5238")
    candle(-0.2, 1.4, 0.9, 55, 0.35)
    cyl((-0.7, 1.4, 1.03), 0.22, 0.24, "#7a6a58", r2=0.26)
    for i, col in enumerate(("#7d6b5a", "#a89478", "#5f5a66")):
        box((-1.6 + i * 0.55, 3.3, 3.9 - 0.1 * i), (0.4, 0.05, 0.8), col, rot=(0, 0.06 * i, 0))
    tube([(-2.2, 3.3, 4.35), (-1.0, 3.3, 4.2), (0.0, 3.3, 4.35)], 0.015, "#cdbf9f")
    chair(3.4, 1.0, "#5a4128")


def s_trattoria():
    planks("#53301f", "#472819")
    wall("#7a5a34")
    box((0, 3.9, 1.0), (24, 0.12, 2.0), "#4a2c1a")
    window(0, 3.6, 2.4, 2.2, sky="#2c4468", glow=0.9, frame="#5a3a22")
    for s in (-1, 1):
        for k in range(4):
            box((s * (2.6 + k * 0.55), 2.6 + (k % 2) * 0.25, 1.6), (0.55, 0.08, 3.0), "#2f4a40", rot=(0, 0, s * (0.35 if k % 2 else -0.35)))
    table(0, 1.3, 2.6, 1.3, 1.05, cloth="#e4dbc4")
    bottle(-0.5, 1.4, 1.12)
    for x in (-0.9, 0.1, 0.6):
        glass(x, 0.95, 1.12)
    samovar(0.8, 1.5, 1.12)
    chair(-1.9, 1.3)
    chair(1.9, 1.3)
    for x in (-3.4, 3.4):
        candle(x, 1.8, 2.8, 90, 0.3)
        cyl((x, 1.8, 2.75), 0.2, 0.08, "#9a7532", metal=0.9)
    candle(-0.05, 1.5, 1.12, 40)


def s_notte():
    floor("#141c22")
    stars()
    moon(-3.4, 7.5, r=0.7)
    cottage(0.4, 5.5, 1.5, "#4a342a", "#221a1c", lit=False)
    window(1.22, 1.45, 0.85, 1.1, y=4.27, sky="#ffbe5c", glow=4.0)
    light("POINT", (1.3, 3.6, 1.5), 130, "#ffab4a")
    fence(2.3, -9, -0.6, 1.25, "#1f1a18")
    fence(2.3, 3.2, 9, 1.25, "#1f1a18")
    for x, s in ((-4.2, 1.3), (4.6, 1.2), (-6.8, 1.0), (6.9, 1.1)):
        tree(x, 4, s, bare=True)
    for x in (-1.8, -1.2, 2.6, 3.2):
        for k in range(6):
            ball((x + 0.15 * math.sin(k), 3.2 + 0.1 * k, 0.25 + 0.15 * (k % 3)), 0.3, "#17261d")


def s_mokroe():
    planks("#6a3a20", "#5a2f1a")
    logs("#7a4a28", "#6a3f22")
    window(-3.6, 3.2, sky="#1c2440", glow=0.7)
    window(3.6, 3.2, sky="#1c2440", glow=0.7)
    cols = ["#d43a2f", "#e8b23a", "#2f8f6b", "#3a62b8"]
    for row, z in enumerate((5.0, 4.45)):
        for i in range(-12, 13):
            zz = z - 0.3 * math.sin((i % 6) / 6 * math.pi)
            ball((i * 0.42, 3.2 - row * 0.2, zz), 0.1, cols[(i + row) % 4], scale=(1, 0.5, 1.5), emit=1.5)
    table(0, 1.3, 4.4, 1.6, 1.05, cloth="#e9dfc8")
    for x in (-1.7, -1.1, 0.3, 1.5):
        bottle(x, 1.5, 1.12, "#1f4a2c", 1.1)
        ball((x, 1.5, 1.95), 0.05, "#d9b45a", metal=1.0)
    for x in (-1.4, -0.6, -0.1, 0.8, 1.2, 1.9):
        glass(x, 0.9, 1.12, "#e8c45a")
    for x, y, col in ((-0.75, 1.0, "#c97a2a"), (0.55, 1.15, "#8f2f3a")):
        cyl((x, y, 1.15), 0.3, 0.06, "#d8d2c4")
        for k in range(5):
            ball((x + 0.13 * math.cos(k * 1.3), y + 0.13 * math.sin(k * 1.3), 1.27), 0.1, col)
    for x in (-0.2, 1.95, -2.0):
        candle(x, 1.5, 1.12, 55)
    for i, (x, y) in enumerate(((-0.6, 0.55), (-0.45, 0.45), (0.1, 0.6))):
        box((x, y, 1.13 + 0.01 * i), (0.3, 0.2, 0.01), "#f4f0e6", rot=(0, 0, i * 0.7), bevel=0)
    light("POINT", (0, -0.5, 4.2), 180, "#ffb060")


def s_tribunale():
    planks("#6b4a30", "#5f4029")
    wall("#cbbf9f", y=5)
    for x in (-5.4, -2.6, 2.6, 5.4):
        cyl((x, 4.5, 3.0), 0.32, 6, "#efe8d6", smooth=True)
        box((x, 4.5, 6.0), (0.9, 0.9, 0.25), "#efe8d6")
        box((x, 4.5, 0.15), (0.9, 0.9, 0.3), "#cfc6ae")
    box((0, 4.85, 3.9), (1.9, 0.12, 2.5), "#c9a03c", metal=0.8, rough=0.3)
    box((0, 4.75, 3.9), (1.6, 0.05, 2.2), "#24342c")
    box((0, 4.7, 3.85), (0.55, 0.05, 0.9), "#7a1f1f")
    ball((0, 4.65, 4.55), 0.22, "#c59272", scale=(1, 0.3, 1.2))
    box((0, 3.4, 0.9), (4.4, 1.0, 1.8), "#4a2a18")
    box((0, 3.4, 1.86), (4.7, 1.15, 0.14), "#5e371f")
    box((0, 2.87, 0.95), (4.0, 0.05, 1.25), "#7a1f24")
    for x in (-1.3, 0, 1.3):
        box((x, 4.1, 2.4), (0.7, 0.15, 1.2), "#3a1f12", bevel=0.2)
    candle(-1.7, 3.2, 1.93, 25, 0.35)
    candle(1.7, 3.2, 1.93, 25, 0.35)
    for s in (-1, 1):
        for i in range(8):
            cyl((s * (2.5 + i * 0.42), 1.6, 0.55), 0.055, 1.1, "#5e371f")
        box((s * 4.0, 1.6, 1.15), (3.3, 0.18, 0.12), "#5e371f")
    box((-4.6, 2.6, 0.5), (2.6, 0.8, 1.0), "#3f2415")


def s_stanza():
    planks("#33231d", "#2b1d18")
    wall("#27304a")
    window(-0.2, 3.4, 1.9, 2.4, sky="#4a6aa0", glow=1.0, frame="#8f8a80")
    moon_x = 0.25
    ball((moon_x, 3.55, 4.0), 0.22, "#f2ecd2", emit=3)
    box((-1.5, 3.4, 3.4), (0.55, 0.25, 2.9), "#4a2230", bevel=0.1)
    box((1.1, 3.4, 3.4), (0.55, 0.25, 2.9), "#4a2230", bevel=0.1)
    # the sofa, with its visitor's empty place
    box((2.4, 2.2, 0.55), (2.8, 1.2, 0.6), "#5a2c34", bevel=0.2)
    box((2.4, 2.75, 1.25), (2.8, 0.35, 1.2), "#5a2c34", bevel=0.2)
    for s in (-1.4, 1.4):
        box((2.4 + s, 2.2, 0.95), (0.32, 1.2, 0.6), "#4a232b", bevel=0.15)
    table(-1.9, 1.5, 1.8, 1.0, 1.0, "#3f271a")
    books(-2.6, 1.7, 1.06, 6)
    candle(-1.35, 1.35, 1.06, 75)
    glass(-1.9, 1.1, 1.06, "#8fa8b8")
    box((-4.4, 3.2, 2.0), (1.8, 0.6, 4.0), "#2f1d14")
    for z in (0.7, 1.7, 2.7):
        box((-4.4, 2.9, z - 0.05), (1.6, 0.4, 0.08), "#4a2f1f")
        books(-5.1, 2.85, z, 8)
    for z, r in ((1.55, 0.3), (2.2, 0.22)):
        ball((2.5, 3.3, z + 0.5), r, "#0c0f18", scale=(1.2, 0.4, 1.3))


def s_siviglia():
    floor("#8a6a48")
    for s in (-1, 1):
        for k in range(3):
            x = s * (2.6 + k * 2.2)
            box((x, 7, 2.2), (0.6, 0.8, 4.4), "#c79a66")
        for k in range(3):
            x = s * (3.7 + k * 2.2)
            pts = [(x - 1.1 * math.cos(a), 7, 4.3 + 0.9 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]]
            tube(pts, 0.24, "#c79a66")
    box((0, 9.5, 2.6), (3.0, 1.5, 5.2), "#b4875a")
    box((0, 8.7, 1.1), (1.1, 0.1, 2.2), "#2a1810")
    box((0, 9.5, 6.6), (1.4, 1.4, 2.8), "#c79a66")
    dome(0, 9.5, 8.0, 0.55, "#b9822f")
    for i in range(14):
        a = i * 0.45
        cyl((-2.2 + 0.4 * math.cos(a), 3.4 + 0.3 * math.sin(a), 0.14 + 0.05 * (i % 3)), 0.09, 1.2, "#3a2316",
            rot=(1.4, 0, a))
    random.seed(9)
    for _ in range(18):
        x, z = -2.2 + random.uniform(-0.45, 0.45), random.uniform(0.35, 1.2)
        ball((x, 3.4, z), random.uniform(0.09, 0.2), random.choice(["#ff7a1f", "#ffb52e", "#e8431a"]), scale=(0.8, 0.8, 2.0), emit=5)
    light("POINT", (-2.2, 2.8, 1.4), 220, "#ff7a2a")
    cyl((-2.2, 3.5, 1.7), 0.09, 3.4, "#2a1a10")


def s_steppa():
    floor("#d6dde6")
    for x, y, s, burnt in ((-3.0, 6, 0.9, True), (0.8, 8.5, 0.8, True), (3.6, 6.5, 0.95, False)):
        cottage(x, y, s, "#2a2220" if burnt else "#5a4030", "#171212", lit=False, snow=not burnt)
        if burnt:
            for k in range(3):
                box((x - 0.6 + k * 0.6, y - 0.4, 2.3 * s + 0.2 * k), (0.12, 0.12, 1.2), "#171212", rot=(0, 0.5 - 0.4 * k, 0))
    for x, s in ((-5.5, 1.0), (5.8, 0.9), (1.9, 0.5)):
        tree(x, 5, s, bare=True)
    box((0.1, 1.8, 0.35), (1.6, 0.9, 0.4), "#4a3423")
    for x in (-0.8, 1.0):
        ring = [(x, 1.8 + 0.4 * math.cos(a), 0.35 + 0.4 * math.sin(a)) for a in [TAU * i / 8 for i in range(9)]]
        tube(ring, 0.05, "#2a1c12")
    snowfall(420)


def s_ospedale():
    planks("#8a7a5e", "#7d6d52")
    wall("#aab8a8")
    box((0, 3.9, 0.8), (24, 0.12, 1.6), "#6f8478")
    window(0, 3.4, 1.8, 2.2, sky="#d9e4ea", glow=1.5, frame="#e8e4da")
    for k in (-0.45, 0.45):
        box((k, 3.45, 3.4), (0.06, 0.06, 2.2), "#222426", metal=0.8)
    for s in (-1, 1):
        x = s * 2.7
        box((x, 2.3, 0.65), (2.1, 1.3, 0.25), "#e8e4da", bevel=0.1)
        box((x, 2.3, 0.84), (1.5, 1.34, 0.2), "#6d7f8f", bevel=0.08)
        ball((x + s * 0.7, 2.3, 0.95), 0.32, "#f4f1ea", scale=(1, 1.5, 0.5))
        for sx in (-1.05, 1.05):
            tube([(x + sx, 1.7, 0), (x + sx, 1.7, 1.2), (x + sx, 2.9, 1.2), (x + sx, 2.9, 0)], 0.045, "#2c2e30", metal=0.7)
    table(0, 2.4, 0.9, 0.7, 0.8, "#6b5238")
    candle(0.15, 2.4, 0.86, 30, 0.3)
    glass(-0.2, 2.3, 0.86, "#9fb8c8")


def s_pietra():
    floor("#8f9296")
    tree(-3.2, 5.5, 1.3, bare=True)
    tree(3.8, 6.5, 1.1, bare=True)
    tree(6.5, 4, 1.0, bare=True)
    tree(-6.6, 3.5, 0.9, bare=True)
    random.seed(21)
    ball((0, 2.6, 0.75), 1.35, "#6d6a66", scale=(1.25, 0.9, 0.85), rough=0.95)
    ball((-1.0, 2.4, 0.45), 0.8, "#5f5c58", scale=(1.2, 1, 0.8), rough=0.95)
    ball((1.2, 2.2, 0.4), 0.65, "#77736d", scale=(1.1, 1, 0.8), rough=0.95)
    ball((0.1, 2.5, 1.65), 0.8, "#e6ebf0", scale=(1.3, 0.8, 0.28))
    for k in range(7):
        x, z = -0.5 + 0.17 * k, 0.12 + 0.04 * (k % 3)
        tube([(x, 1.0, 0.02), (x + 0.1, 1.05, z + 0.25)], 0.012, "#2f5a35")
        ball((x + 0.1, 1.05, z + 0.28), 0.08, "#b0242c" if k % 2 else "#f2ecdf")
    box((0, 12, 0.7), (1.8, 1.2, 1.4), "#d8d2c4")
    dome(0, 12, 1.7, 0.7)
    for k in range(60):
        ball((random.uniform(-7, 7), random.uniform(-2, 6), 0.0), random.uniform(0.15, 0.5), "#e6ebf0", scale=(1.6, 1.2, 0.22))
    snowfall(200)


# name: (builder, sky, sky strength, sun energy, sun colour, fill colour)
SCENES = {
    "casa": (s_casa, "#2a1512", 0.5, 0.5, "#ffd9a8", "#ffbe80"),
    "cella": (s_cella, "#4a3a2c", 0.5, 0.9, "#ffe6c0", "#ffc890"),
    "monastero": (s_monastero, "#a9c4d6", 0.8, 3.0, "#ffe2b0", None),
    "giardino": (s_giardino, "#1c2e55", 1.0, 2.0, "#9ab4ff", None),
    "strada": (s_strada, "#b9bcc0", 0.8, 2.0, "#fff0d0", None),
    "izba": (s_izba, "#322820", 0.5, 0.7, "#cfdcea", "#ffcf9a"),
    "trattoria": (s_trattoria, "#2a1c12", 0.5, 0.5, "#ffd9a8", "#ffc080"),
    "notte": (s_notte, "#0c1430", 0.7, 0.9, "#8fa8ee", None),
    "mokroe": (s_mokroe, "#2a150c", 0.5, 0.5, "#ffd0a0", "#ffa860"),
    "tribunale": (s_tribunale, "#6a604c", 0.6, 1.8, "#fff0d8", "#ffe2bc"),
    "stanza": (s_stanza, "#0e1226", 0.5, 0.5, "#8fa8ee", None),
    "siviglia": (s_siviglia, "#6a2a28", 0.8, 1.8, "#ffb070", None),
    "steppa": (s_steppa, "#8a93a6", 0.8, 1.6, "#dfe6ff", None),
    "ospedale": (s_ospedale, "#8a9a92", 0.6, 1.6, "#eef4ff", "#fff0d8"),
    "pietra": (s_pietra, "#aeb8c6", 0.85, 2.2, "#fff2dc", None),
}


def do_scene(name):
    fn, sky, sky_s, sun, sun_col, fill = SCENES[name]
    reset(1280, 960, sky, sky_s, quality=78)
    fn()
    light("SUN", (-5, -6, 9), sun, sun_col, target=(0, 2, 0))
    if fill:
        light("AREA", (-2.5, -3, 4.5), 150, fill, 4, (0, 3, 1))
    camera((0, -9.5, 3.5), (0, 3.0, 1.95), lens=40)
    render(f"bg/{name}.webp")


# ───────────────────────── clue icons ─────────────────────────

def i_cipolla():
    lathe([(0.02, -0.75), (0.55, -0.6), (0.8, -0.1), (0.6, 0.4), (0.18, 0.7), (0.05, 1.05)], "#c9822f", rough=0.35)
    for a in range(7):
        t = a * TAU / 7
        tube([(0.8 * math.cos(t), 0.8 * math.sin(t), -0.12), (0.45 * math.cos(t), 0.45 * math.sin(t), 0.53), (0.04 * math.cos(t), 0.04 * math.sin(t), 1.0)], 0.014, "#8f521c")
    for s in (-0.15, 0.1):
        tube([(0, 0, 0.9), (s, 0, 1.25), (s * 2.5, 0, 1.4)], 0.05, "#6f8f3a")


def i_pestello():
    c = dict(metal=1.0, rough=0.28)
    tube([(-0.75, 0, -0.7), (0.45, 0, 0.5)], 0.17, "#c8963f", **c)
    ball((0.6, 0, 0.65), 0.42, "#c8963f", scale=(1, 1, 1), **c)
    ball((-0.82, 0, -0.77), 0.25, "#c8963f", **c)


def envelope_shape(paper):
    box((0, 0, 0), (2.1, 0.14, 1.35), paper)
    for s in (-1, 1):
        tube([(s * 1.0, -0.08, 0.62), (0, -0.1, -0.05)], 0.018, "#9a7f52")


def i_busta():
    envelope_shape("#e3d2a8")
    cyl((0, -0.12, -0.05), 0.24, 0.07, "#9c1f24", rot=(math.pi / 2, 0, 0), smooth=False, rough=0.25)
    for z in (-0.12, 0.12):
        tube([(-1.08, -0.1, z - 0.35), (1.08, -0.1, z - 0.35)], 0.025, "#c04a5a")


def i_lettera():
    box((0, 0, 0), (1.55, 0.06, 1.95), "#efe6ce", rot=(0, 0.12, 0))
    random.seed(4)
    for k in range(10):
        z = 0.72 - k * 0.15
        pts = [(-0.58 + i * 0.18 + 0.12 * z, -0.06, z + random.uniform(-0.035, 0.035) - 0.02 * i) for i in range(random.randint(5, 7))]
        tube(pts, 0.012, "#2a2436")
    ball((0.4, -0.07, -0.62), 0.17, "#6a2436", scale=(1.2, 0.1, 0.8))


def i_soldi():
    for k, a in enumerate((-0.35, -0.1, 0.2)):
        box((0.1 * k - 0.1, -0.08 * k, 0.12 * k - 0.1), (1.9, 0.05, 1.0), ("#a8bf8a", "#c9b27a", "#b6a2c4")[k], rot=(0, a, 0))
    cyl((0.1, -0.22, 0.14), 0.27, 0.03, "#5f6f4a", rot=(math.pi / 2, 0, 0))


def i_fermacarte():
    box((0, 0, -0.35), (1.7, 1.0, 0.5), "#4a4e55", bevel=0.18, metal=0.9, rough=0.4)
    box((0, 0, -0.02), (1.3, 0.75, 0.2), "#565b63", bevel=0.09, metal=0.9, rough=0.4)
    ball((0, 0, 0.45), 0.42, "#3f434a", scale=(1, 1, 0.9), metal=0.9, rough=0.35)


def i_pistole():
    for s in (-1, 1):
        tube([(-s * 0.9, s * 0.15, s * 0.1 - 0.35), (s * 0.7, s * 0.15, s * 0.1 + 0.45)], 0.11, "#6c7178", metal=1.0, rough=0.3)
        tube([(-s * 0.85, s * 0.15, s * 0.1 - 0.38), (-s * 1.0, s * 0.15, s * 0.1 - 0.75), (-s * 0.85, s * 0.15, s * 0.1 - 1.0)], 0.17, "#6b3a1e")


def i_pietra():
    ball((0, 0, -0.2), 0.95, "#77736d", scale=(1.2, 1, 0.75), rough=0.95)
    ball((-0.7, -0.2, -0.45), 0.5, "#66625d", rough=0.95)
    ball((0.1, -0.1, 0.45), 0.55, "#eef2f6", scale=(1.4, 1, 0.3))


ITEMS = {"cipolla": i_cipolla, "pestello": i_pestello, "busta": i_busta, "lettera": i_lettera,
         "soldi": i_soldi, "fermacarte": i_fermacarte, "pistole": i_pistole, "pietra": i_pietra}


def do_item(name):
    reset(256, 256, "#4a3a30", 0.9, transparent=True, quality=90)
    ITEMS[name]()
    portrait_lights()
    camera((1.0, -9, 2.2), (0, 0, 0.05), ortho=2.75)
    render(f"items/{name}.webp")


# ───────────────────────── cover ─────────────────────────

def do_cover():
    """The three brothers: used on the title screen and as the catalogue card."""
    reset(1200, 750, "#140b0c", 1.0, quality=84)
    for name, x, y in (("ivan", -2.35, 0.5), ("dmitri", 0.0, 0.0), ("alesa", 2.35, 0.5)):
        before = set(bpy.data.objects)
        bust(CHARS[name])
        root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(root)
        for ob in set(bpy.data.objects) - before - {root}:
            ob.parent = root
        root.location = (x, y, 0)
        root.rotation_euler = (0, 0, x * 0.06)
    dome(0, 7, 2.6, 1.5, "#8a6420")
    dome(-3.6, 8, 1.4, 1.0, "#5a4018")
    dome(3.6, 8, 1.4, 1.0, "#5a4018")
    light("AREA", (-4, -6, 5), 480, "#ffd9a8", 3, (0, 0, 1))
    light("AREA", (6, -3, 1.5), 90, "#8fa8ff", 4, (0, 0, 1))
    light("AREA", (0, 4, 3), 500, "#c0302a", 5, (0, 0, 1))
    camera((0, -13, 2.0), (0, 0, 1.15), lens=62)
    render("cover.webp")


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    what = args[0]
    if what == "one":
        n = args[1]
        if n == "cover":
            do_cover()
        else:
            (do_char if n in CHARS else do_scene if n in SCENES else do_item)(n)
        return
    if what in ("all", "chars"):
        for n in CHARS:
            do_char(n)
    if what in ("all", "scenes"):
        for n in SCENES:
            do_scene(n)
    if what in ("all", "items"):
        for n in ITEMS:
            do_item(n)
    if what in ("all", "cover"):
        do_cover()


main()
