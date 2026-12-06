#!/usr/bin/env python3
"""
ACQUA - Blender asset bakery.

Renders the Roman still life used by games/acqua-pwa:
  * a sunset aqueduct illustration for the start screen
  * 3/4 sprites for the source, the castellum and the four city buildings
  * the PWA icons (192 and 512)

Everything happens in the live Blender scene without resetting it: objects
live in an "ACQUA_ASSETS" collection that is cleared between renders, existing
objects are hidden only for the duration of a render, and the scene settings,
camera and world are restored afterwards.

Usage (inside Blender):
    exec(open("tools/blender/acqua_assets.py").read())
    main()                       # everything
    main(["title"])              # one target
    main(["bld-fontana", "icon"])
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "acqua-pwa")
OUT = os.path.join(GAME, "assets")
ICONS = os.path.join(GAME, "icons")
TAU = math.pi * 2
COL = None


# ───────────────────────── materials ─────────────────────────

def srgb(hexcolor):
    h = hexcolor.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def mat(name, color, rough=0.5, emit=None, strength=0.0, bump=0.0, bump_scale=12.0, metallic=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    if emit:
        bsdf.inputs["Emission Color"].default_value = srgb(emit)
        bsdf.inputs["Emission Strength"].default_value = strength
    if bump:
        coord = nt.nodes.new("ShaderNodeTexCoord")
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = bump_scale
        node = nt.nodes.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = bump
        node.inputs["Distance"].default_value = 0.05
        nt.links.new(coord.outputs["Object"], tex.inputs["Vector"])
        nt.links.new(tex.outputs[0], node.inputs["Height"])
        nt.links.new(node.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def m(color, rough=0.6, emit=None, strength=0.0, metallic=0.0, bump=0.0, bs=8.0):
    key = "acqua|%s|%.2f|%s|%.1f|%.2f|%.2f|%.1f" % (color, rough, emit or "-", strength, metallic, bump, bs)
    return mat(key, color, rough, emit, strength, bump, bs, metallic)


def flat(color, strength=1.0):
    key = "acquaflat|%s|%.1f" % (color, strength)
    mm = bpy.data.materials.get(key)
    if mm:
        return mm
    mm = bpy.data.materials.new(key)
    mm.use_nodes = True
    nt = mm.node_tree
    for n in list(nt.nodes):
        if n.type == "BSDF_PRINCIPLED":
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = srgb(color)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], out.inputs["Surface"])
    return mm


# ───────────────────────── collection & geometry ─────────────────────────

def setup_collection():
    global COL
    COL = bpy.data.collections.get("ACQUA_ASSETS")
    if COL is None:
        COL = bpy.data.collections.new("ACQUA_ASSETS")
        bpy.context.scene.collection.children.link(COL)
    for ob in list(COL.objects):
        bpy.data.objects.remove(ob, do_unlink=True)


def link(obj, parent=None):
    COL.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    link(e, parent)
    bpy.context.view_layer.update()
    return e


def from_bmesh(name, bm, material, parent=None, smooth=True):
    me = bpy.data.meshes.new("acqua_" + name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me), parent)


def ball(name, loc, scale, material, parent=None, sub=3, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    s = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    bmesh.ops.transform(bm, matrix=mtx @ Matrix.Diagonal((*s, 1.0)), verts=bm.verts)
    return from_bmesh(name, bm, material, parent)


def box(name, loc, scale, material, parent=None, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    bmesh.ops.transform(bm, matrix=mtx @ Matrix.Diagonal((*scale, 1.0)), verts=bm.verts)
    return from_bmesh(name, bm, material, parent, smooth=False)


def cone(name, loc, r1, r2, depth, material, parent=None, segments=24, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return from_bmesh(name, bm, material, parent)


def tube(name, points, radii, material, parent=None, res=3):
    cu = bpy.data.curves.new("acqua_" + name, "CURVE")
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


# ───────────────────────── stage ─────────────────────────

class Stage:
    def __init__(self):
        sc = bpy.context.scene
        self.sc = sc
        self.engine = sc.render.engine
        self.res = (sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage)
        self.film = sc.render.film_transparent
        self.cam = sc.camera
        self.world = sc.world
        self.vt = sc.view_settings.view_transform
        self.look = sc.view_settings.look
        self.fmt = sc.render.image_settings.file_format
        self.mode = sc.render.image_settings.color_mode
        self.quality = sc.render.image_settings.quality
        self.samples = sc.eevee.taa_render_samples
        self.hidden = []
        setup_collection()

    def begin(self, width, height, center, scale, transparent=True, samples=32, front=False,
              ambient="#1a2430", ambient_strength=0.4):
        sc = self.sc
        self.hidden = [(ob, ob.hide_render) for ob in sc.objects]
        for ob, _ in self.hidden:
            ob.hide_render = True
        try:
            sc.render.engine = "BLENDER_EEVEE"
        except TypeError:
            pass
        sc.render.resolution_x, sc.render.resolution_y = width, height
        sc.render.resolution_percentage = 100
        sc.render.film_transparent = transparent
        sc.eevee.taa_render_samples = samples
        sc.view_settings.view_transform = "Standard"
        world = bpy.data.worlds.new("acqua_world")
        sc.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = srgb(ambient)
        bg.inputs["Strength"].default_value = ambient_strength
        cam = bpy.data.cameras.new("acqua_cam")
        cam.type = "ORTHO"
        cam.ortho_scale = scale
        co = link(bpy.data.objects.new("acqua_cam", cam))
        if front:
            co.location = (center.x, -9.0, center.z)
            co.rotation_euler = (math.pi / 2, 0, 0)
        else:
            co.location = center + Vector((0.0, -8.0, 5.5))
            co.rotation_euler = (center - co.location).to_track_quat("-Z", "Y").to_euler()
        sc.camera = co

    def render(self, path, quality=92):
        sc = self.sc
        os.makedirs(os.path.dirname(path), exist_ok=True)
        fmt = "WEBP" if path.lower().endswith(".webp") else "PNG"
        sc.render.image_settings.file_format = fmt
        sc.render.image_settings.color_mode = "RGBA" if sc.render.film_transparent else "RGB"
        if fmt == "WEBP":
            sc.render.image_settings.quality = quality
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("wrote", path)

    def restore(self):
        sc = self.sc
        for ob, hidden in self.hidden:
            try:
                ob.hide_render = hidden
            except ReferenceError:
                pass
        self.hidden = []
        sc.render.engine = self.engine
        sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = self.res
        sc.render.film_transparent = self.film
        sc.camera = self.cam
        sc.world = self.world
        sc.view_settings.view_transform = self.vt
        sc.view_settings.look = self.look
        sc.render.image_settings.file_format = self.fmt
        sc.render.image_settings.color_mode = self.mode
        sc.render.image_settings.quality = self.quality
        sc.eevee.taa_render_samples = self.samples
        setup_collection()
        purge()


def sun(direction, color, energy):
    light = bpy.data.lights.new("acqua_sun", "SUN")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.angle = 0.3
    o = link(bpy.data.objects.new("acqua_sun", light))
    o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()


def point(loc, color, energy, radius=0.2):
    light = bpy.data.lights.new("acqua_point", "POINT")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.shadow_soft_size = radius
    o = link(bpy.data.objects.new("acqua_point", light))
    o.location = loc


def purge():
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras,
                  bpy.data.lights, bpy.data.worlds):
        for b in list(block):
            if b.users == 0 and b.name.startswith("acqua"):
                block.remove(b)


# ───────────────────────── shared materials ─────────────────────────

def stone():
    return m("#d9cba8", 0.8, bump=0.35, bs=5)


def stone_dark():
    return m("#b8a882", 0.85, bump=0.4, bs=6)


def marble():
    return m("#eee4cc", 0.45, bump=0.12, bs=20)


def terracotta():
    return m("#b0654a", 0.75, bump=0.3, bs=8)


def water():
    return m("#3a7ca8", 0.12, emit="#2a6a96", strength=1.2, metallic=0.15)


def bronze():
    return m("#8a6d3b", 0.3, metallic=0.85)


def wood():
    return m("#6b4a2f", 0.7, bump=0.35, bs=8)


# ───────────────────────── title illustration ─────────────────────────

def sky_bands(x, y, z0, width, height, stops, n=40):
    """A flat gradient made of stacked emissive quads."""
    for i in range(n):
        t = i / (n - 1)
        for (ta, ca), (tb, cb) in zip(stops, stops[1:]):
            if ta <= t <= tb:
                u = (t - ta) / (tb - ta) if tb > ta else 0
                A = [int(ca[j:j + 2], 16) for j in (1, 3, 5)]
                B = [int(cb[j:j + 2], 16) for j in (1, 3, 5)]
                col = "#%02x%02x%02x" % tuple(int(A[k] + (B[k] - A[k]) * u) for k in range(3))
                box("sky", (x, y, z0 + height * t), (width, 0.02, height / n * 0.6), flat(col))
                break


def title():
    st = Stage()
    try:
        st.begin(1400, 640, Vector((0, 0, 1.1)), 9.0, transparent=False, samples=48,
                 ambient="#2a1c22", ambient_strength=0.45)
        sun((0.5, 0.8, -0.5), "#ffd9a0", 4.0)
        sun((-0.7, -0.4, -0.2), "#6a7cff", 1.6)

        sky_bands(0, 3.4, 0.9, 9.0, 3.4,
                  [(0.0, "#f2b46a"), (0.4, "#d08a72"), (0.75, "#8a6288"), (1.0, "#30304e")])

        # sun low over the hills
        ball("sun", (-2.6, 3.2, 2.4), (0.55, 0.02, 0.55), flat("#ffe6b0", 2.0), None, sub=3)
        ball("sun_halo", (-2.6, 3.25, 2.4), (1.05, 0.02, 1.05), flat("#ffcf8a", 0.55), None, sub=3)

        # distant hills
        rng = random.Random(7)
        for i in range(18):
            x = -4.4 + i * 0.52
            r = rng.uniform(0.5, 1.0)
            ball("hill", (x, 2.8, 0.1 + r * 0.25), (r, 0.12, r * 0.55), m("#6a5560", 0.9), None, sub=2)

        # valley floor and river
        box("ground", (0, 0, -0.1), (5.0, 2.4, 0.09), m("#5a6a3a", 0.9, bump=0.3, bs=4))
        ball("river", (0.6, -0.9, -0.03), (2.6, 0.5, 0.03), m("#3a6a86", 0.2), None, sub=3)
        for i in range(24):
            x = rng.uniform(-4.0, 4.0)
            y = rng.uniform(-0.4, 1.6)
            ball("bush", (x, y, 0.02), (rng.uniform(0.08, 0.24), rng.uniform(0.06, 0.16), 0.07),
                 m(rng.choice(("#4f6034", "#63713f", "#3f502c")), 0.9), None, sub=2)

        # aqueduct: two tiers, smaller in the landscape
        stone_m = stone()
        dark = stone_dark()
        chan_water = water()
        span = 0.72
        piers = [-2.16 + i * span for i in range(7)]
        for x in piers:
            box("pier_lo", (x, 0.2, 0.36), (0.08, 0.14, 0.4), stone_m)
            box("pier_hi", (x, 0.2, 0.92), (0.06, 0.11, 0.2), stone_m)
        for i in range(len(piers) - 1):
            mid = (piers[i] + piers[i + 1]) / 2
            pts = [Vector((mid + math.cos(a) * span / 2, 0.05, 0.7 + math.sin(a) * 0.22))
                   for a in [math.pi - k / 10 * math.pi for k in range(11)]]
            tube("arch_lo", pts, [0.04] * 11, stone_m, res=2)
            pts2 = [Vector((mid + math.cos(a) * span / 2, 0.05, 1.07 + math.sin(a) * 0.14))
                    for a in [math.pi - k / 10 * math.pi for k in range(11)]]
            tube("arch_hi", pts2, [0.03] * 11, stone_m, res=2)
        box("channel", (0.0, 0.2, 1.22), (2.3, 0.13, 0.05), stone_m)
        box("channel_water", (0.0, 0.06, 1.25), (2.3, 0.06, 0.015), chan_water)
        box("cornice", (0.0, 0.2, 1.17), (2.3, 0.15, 0.025), dark)

        # cypress trees
        for x, y, h in ((-3.6, 0.8, 1.4), (-3.3, -0.1, 1.0), (3.3, 1.0, 1.3), (3.7, 0.2, 0.9), (2.7, -0.5, 0.7)):
            tube("trunk", [Vector((x, y, 0)), Vector((x, y, h * 0.3))], [0.03, 0.03], wood())
            cone("cypress", (x, y, h * 0.55), 0.17, 0.01, h * 0.9, m("#2f4a2c", 0.9), None, segments=12)

        # distant city on the right
        for i in range(9):
            x = 2.0 + i * 0.2
            box("city", (x, 1.5, 0.12), (0.08, 0.07, rng.uniform(0.1, 0.28)), m("#c9a882", 0.8))
        ball("city_dome", (2.3, 1.45, 0.4), (0.15, 0.12, 0.11), m("#c9a882", 0.75), None, sub=2)

        # birds
        for x, z in ((-0.6, 2.9), (0.2, 3.1), (0.9, 2.8)):
            tube("bird", [Vector((x - 0.06, 2.6, z)), Vector((x, 2.6, z + 0.03)),
                          Vector((x + 0.06, 2.6, z))], [0.012, 0.012, 0.012], flat("#2a2030"), res=1)

        st.render(os.path.join(OUT, "title.webp"), quality=90)
    finally:
        st.restore()


# ───────────────────────── building sprites ─────────────────────────

def bld_base(root, r=0.55, h=0.1):
    cone("plinth", (0, 0, h / 2), r, r * 0.96, h, stone_dark(), root, segments=28)


def bld_fontana():
    root = empty("fontana", (0, 0, 0))
    bld_base(root, 0.62, 0.09)
    cone("basin", (0, 0, 0.2), 0.5, 0.46, 0.18, marble(), root, segments=32)
    cone("basin_in", (0, 0, 0.30), 0.42, 0.40, 0.05, m("#2a6a96", 0.15, emit="#2a6a96", strength=1.0), root, segments=32)
    cone("stem", (0, 0, 0.52), 0.08, 0.06, 0.36, marble(), root, segments=16)
    cone("bowl", (0, 0, 0.72), 0.24, 0.20, 0.08, marble(), root, segments=24)
    cone("bowl_in", (0, 0, 0.76), 0.18, 0.16, 0.02, m("#2a6a96", 0.15, emit="#2a6a96", strength=1.0), root, segments=24)
    ball("crown", (0, 0, 0.86), 0.07, bronze(), root, sub=2)
    for i in range(6):
        a = i / 6 * TAU
        tube("jet", [Vector((0, 0, 0.84)), Vector((math.cos(a) * 0.14, math.sin(a) * 0.14, 0.58)),
                     Vector((math.cos(a) * 0.34, math.sin(a) * 0.34, 0.32))],
             [0.018, 0.012, 0.02], water(), root, res=1)
    return root


def bld_insula():
    root = empty("insula", (0, 0, 0))
    box("body", (0, 0, 0.55), (0.38, 0.26, 0.55), m("#d9cba8", 0.85, bump=0.4, bs=5), root)
    box("plinth", (0, 0, 0.06), (0.42, 0.30, 0.06), stone_dark(), root)
    for floor in range(3):
        z = 0.26 + floor * 0.28
        for i in range(3):
            x = -0.22 + i * 0.22
            box("win", (x, -0.27, z), (0.055, 0.02, 0.075), m("#2a2420", 0.6), root)
            box("frame", (x, -0.285, z), (0.075, 0.012, 0.095), terracotta(), root)
        box("ledge", (0, -0.27, z - 0.12), (0.36, 0.03, 0.018), stone_dark(), root)
    box("shop", (0, -0.28, 0.1), (0.2, 0.02, 0.09), m("#3a2a20", 0.7), root)
    cone("roof", (0, 0, 1.14), 0.44, 0.10, 0.10, terracotta(), root, segments=4,
         rot=Matrix.Rotation(math.radians(45), 4, "Z"))
    return root


def bld_taverna():
    root = empty("taverna", (0, 0, 0))
    box("body", (0, 0, 0.38), (0.4, 0.28, 0.38), m("#e0d0aa", 0.8, bump=0.3, bs=6), root)
    box("door", (0, -0.29, 0.22), (0.1, 0.02, 0.18), m("#4a3320", 0.7), root)
    for i in range(4):
        box("awning", (-0.3 + i * 0.2, -0.34, 0.48), (0.1, 0.06, 0.02),
            m("#b0342c" if i % 2 else "#eee4cc", 0.7), root)
    cone("roof", (0, 0, 0.82), 0.46, 0.22, 0.12, terracotta(), root, segments=4,
         rot=Matrix.Rotation(math.radians(45), 4, "Z"))
    ball("amphora", (0.3, -0.32, 0.16), (0.07, 0.07, 0.11), terracotta(), root, sub=3)
    cone("amphora_neck", (0.3, -0.32, 0.28), 0.035, 0.05, 0.06, terracotta(), root, segments=12)
    box("sign", (-0.32, -0.33, 0.62), (0.09, 0.015, 0.06), wood(), root)
    ball("sign_grape", (-0.32, -0.35, 0.62), 0.03, m("#6a2a4a", 0.5), root, sub=2)
    return root


def bld_terme():
    root = empty("terme", (0, 0, 0))
    box("body", (0, 0.05, 0.34), (0.42, 0.3, 0.34), m("#e8dcc0", 0.75, bump=0.25, bs=6), root)
    ball("dome", (0, 0.05, 0.78), (0.26, 0.22, 0.16), m("#cdb98c", 0.6), root, sub=3)
    cone("dome_rim", (0, 0.05, 0.68), 0.3, 0.28, 0.04, stone_dark(), root, segments=28)
    for i in range(4):
        x = -0.3 + i * 0.2
        cone("column", (x, -0.31, 0.24), 0.035, 0.032, 0.42, marble(), root, segments=12)
        cone("cap", (x, -0.31, 0.46), 0.05, 0.045, 0.03, marble(), root, segments=12)
    box("step", (0, -0.3, 0.03), (0.42, 0.06, 0.03), stone_dark(), root)
    box("door", (0, -0.29, 0.2), (0.1, 0.02, 0.14), m("#3a2a20", 0.7), root)
    for i, (x, z, s) in enumerate(((-0.2, 0.62, 0.07), (0.15, 0.7, 0.09), (0.32, 0.55, 0.05))):
        ball("steam", (x, -0.1, z), (s, s * 0.6, s * 0.5), flat("#f4f8fa", 0.35), root, sub=2)
    return root


def castellum():
    root = empty("castellum", (0, 0, 0))
    bld_base(root, 0.58, 0.08)
    box("base", (0, 0, 0.3), (0.42, 0.24, 0.2), stone_dark(), root)
    for i in range(3):
        x = -0.28 + i * 0.28
        box("pier", (x, -0.2, 0.38), (0.05, 0.05, 0.16), stone(), root)
        pts = [Vector((x - 0.14 + math.cos(a) * 0.14, -0.16, 0.34 + math.sin(a) * 0.12))
               for a in [math.pi - k / 8 * math.pi for k in range(9)]]
        tube("arch", pts, [0.025] * 9, stone(), root, res=2)
    box("tank", (0, 0, 0.72), (0.5, 0.28, 0.18), marble(), root)
    box("tank_top", (0, 0, 0.9), (0.54, 0.31, 0.03), stone_dark(), root)
    for i in range(3):
        x = -0.2 + i * 0.2
        tube("spout", [Vector((x, -0.34, 0.66)), Vector((x, -0.44, 0.58))], [0.025, 0.02], water(), root, res=1)
        ball("pool", (x, -0.44, 0.5), (0.05, 0.02, 0.02), water(), root, sub=2)
    ball("finial", (0, 0, 0.96), 0.05, bronze(), root, sub=2)
    return root


def source():
    root = empty("source", (0, 0, 0))
    rock = m("#8a7a62", 0.9, bump=0.5, bs=4)
    for i, (x, y, z, s) in enumerate(((-0.4, 0.1, 0.12, 0.2), (-0.2, 0.15, 0.18, 0.26), (0.1, 0.1, 0.14, 0.22),
                                     (0.34, 0.12, 0.1, 0.18), (-0.5, -0.1, 0.08, 0.14), (0.5, -0.05, 0.06, 0.12))):
        ball("rock", (x, y, z), (s, s * 0.7, s * 0.8), rock, root, sub=2)
    ball("pool", (0, -0.28, 0.04), (0.42, 0.18, 0.05), water(), root, sub=3)
    tube("spring", [Vector((0, -0.12, 0.34)), Vector((0, -0.3, 0.24)), Vector((0, -0.42, 0.07))],
         [0.05, 0.035, 0.06], water(), root, res=2)
    for i in range(7):
        a = i / 7 * TAU
        ball("droplet", (math.cos(a) * 0.3, -0.35, 0.12 + (i % 3) * 0.04), 0.02, water(), root, sub=1)
    return root


def building(name, fn, scale=3.0):
    st = Stage()
    try:
        st.begin(320, 320, Vector((0, 0, 0.55)), scale, transparent=True, samples=40,
                 ambient="#26323c", ambient_strength=0.45)
        sun((0.5, 0.9, -0.6), "#fff0d8", 3.4)
        sun((-0.7, -0.5, -0.3), "#8aa4ff", 1.8)
        fn()
        st.render(os.path.join(OUT, name + ".webp"), quality=92)
    finally:
        st.restore()


# ───────────────────────── icon ─────────────────────────

def icon(size, name):
    st = Stage()
    try:
        st.begin(size, size, Vector((0, 0, 0.0)), 2.0, transparent=False, samples=40, front=True,
                 ambient="#16324a", ambient_strength=0.5)
        sun((0.4, 1.0, -0.4), "#eaf6ff", 3.0)
        sun((-0.5, -0.6, -0.3), "#5a8ac0", 1.4)
        # background plate
        box("bg", (0, 0.6, 0), (1.0, 0.02, 1.0), m("#2a6a96", 0.6))
        arch = m("#e8dcc0", 0.5, metallic=0.15)
        dark = m("#b8a882", 0.7)
        # aqueduct arch
        for s in (-1, 1):
            box("pier", (s * 0.48, 0, -0.2), (0.13, 0.12, 0.42), arch)
        pts = [Vector((0.48 * math.cos(a), 0, 0.2 + 0.48 * math.sin(a))) for a in
               [math.pi - k / 20 * math.pi for k in range(21)]]
        tube("arch", pts, [0.09] * 21, arch, res=2)
        box("channel", (0, 0, 0.7), (0.75, 0.14, 0.07), arch)
        box("channel_top", (0, 0, 0.76), (0.78, 0.15, 0.02), dark)
        # water drop
        ball("drop", (0, -0.12, 0.42), (0.17, 0.08, 0.2), m("#5ec4ff", 0.1, emit="#5ec4ff", strength=2.0), None, sub=3)
        cone("drop_tip", (0, -0.12, 0.66), 0.14, 0.0, 0.2, m("#5ec4ff", 0.1, emit="#5ec4ff", strength=2.0), None, segments=20)
        # water in channel
        box("flow", (0, -0.1, 0.73), (0.72, 0.06, 0.015), m("#5ec4ff", 0.1, emit="#5ec4ff", strength=1.6))
        st.render(os.path.join(ICONS, name), quality=95)
    finally:
        st.restore()


TARGETS = {
    "title": title,
    "bld-fontana": lambda: building("bld-fontana", bld_fontana, 3.0),
    "bld-insula": lambda: building("bld-insula", bld_insula, 3.0),
    "bld-taverna": lambda: building("bld-taverna", bld_taverna, 3.0),
    "bld-terme": lambda: building("bld-terme", bld_terme, 3.0),
    "castellum": lambda: building("castellum", castellum, 3.0),
    "source": lambda: building("source", source, 3.0),
    "icon-512": lambda: icon(512, "icon-512.png"),
    "icon-192": lambda: icon(192, "icon-192.png"),
}


def main(args=None):
    args = list(args or [])
    names = list(TARGETS) if not args or args[0] == "all" else args
    for name in names:
        TARGETS[name]()


if __name__ == "__main__":
    main(sys.argv[1:])
