#!/usr/bin/env python3
"""
GRIMM: Cenere e Briciole - Blender asset bakery.

Renders the top-down sprites used by games/grimm-cenere-e-briciole
(player, hound, puppet, crow, wolf, tree, lantern, hut, forest decals),
the title illustration and the PWA icons.

Works in the live Blender scene without resetting it: objects live in a
"GRIMM_ASSETS" collection cleared between renders, existing objects are hidden
only during a render, and scene/camera/world settings are restored afterwards.

Usage (inside Blender):
    exec(open("tools/blender/grimm_assets.py").read())
    main()                 # everything
    main(["player"])      # one target
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "grimm-cenere-e-briciole")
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
        node.inputs["Distance"].default_value = 0.04
        nt.links.new(coord.outputs["Object"], tex.inputs["Vector"])
        nt.links.new(tex.outputs[0], node.inputs["Height"])
        nt.links.new(node.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def m(color, rough=0.6, emit=None, strength=0.0, metallic=0.0, bump=0.0, bs=8.0):
    key = "grimm|%s|%.2f|%s|%.1f|%.2f|%.2f|%.1f" % (color, rough, emit or "-", strength, metallic, bump, bs)
    return mat(key, color, rough, emit, strength, bump, bs, metallic)


def flat(color, strength=1.0):
    key = "grimmflat|%s|%.1f" % (color, strength)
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
    COL = bpy.data.collections.get("GRIMM_ASSETS")
    if COL is None:
        COL = bpy.data.collections.new("GRIMM_ASSETS")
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
    me = bpy.data.meshes.new("grimm_" + name)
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
    cu = bpy.data.curves.new("grimm_" + name, "CURVE")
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

    def begin(self, width, height, center, scale, transparent=True, samples=32, mode="top",
              ambient="#1a1418", ambient_strength=0.45):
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
        world = bpy.data.worlds.new("grimm_world")
        sc.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = srgb(ambient)
        bg.inputs["Strength"].default_value = ambient_strength
        cam = bpy.data.cameras.new("grimm_cam")
        cam.type = "ORTHO"
        cam.ortho_scale = scale
        co = link(bpy.data.objects.new("grimm_cam", cam))
        if mode == "top":
            co.location = (center.x, center.y, 12.0)
            co.rotation_euler = (0.0, 0.0, 0.0)
            sun((0.35, -0.45, -1.0), "#ffe9c4", 4.0)
            sun((-0.5, 0.4, -0.6), "#7a8cff", 1.4)
        elif mode == "front":
            co.location = (center.x, -9.0, center.z)
            co.rotation_euler = (math.pi / 2, 0, 0)
            sun((0.4, 1.0, -0.5), "#fff0d8", 3.2)
            sun((-0.7, -0.5, -0.3), "#8aa4ff", 2.0)
        else:
            co.location = center + Vector((0.0, -8.0, 5.2))
            co.rotation_euler = (center - co.location).to_track_quat("-Z", "Y").to_euler()
            sun((0.5, 0.9, -0.6), "#ffd9a0", 3.6)
            sun((-0.7, -0.5, -0.3), "#6a7cff", 2.2)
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
    light = bpy.data.lights.new("grimm_sun", "SUN")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.angle = 0.3
    o = link(bpy.data.objects.new("grimm_sun", light))
    o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()


def point(loc, color, energy, radius=0.2):
    light = bpy.data.lights.new("grimm_point", "POINT")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.shadow_soft_size = radius
    o = link(bpy.data.objects.new("grimm_point", light))
    o.location = loc


def purge():
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras,
                  bpy.data.lights, bpy.data.worlds):
        for b in list(block):
            if b.users == 0 and b.name.startswith("grimm"):
                block.remove(b)


# ───────────────────────── palette ─────────────────────────

def ink(): return m("#0c0b0e", 0.8)
def parchment(): return m("#e8dec8", 0.7)
def gold(): return m("#c9a24b", 0.3, metallic=0.8, emit="#4a3410", strength=0.4)
def blood(): return m("#a81c24", 0.5, emit="#3a060a", strength=0.3)
def blood_light(): return m("#c92a34", 0.45)
def forest(): return m("#131c16", 0.85)
def forest_mid(): return m("#1d2a20", 0.8)
def wood(): return m("#4a3020", 0.75, bump=0.35, bs=6)
def steel(): return m("#c8d0d8", 0.3, metallic=0.85)
def ember(): return m("#ffb45a", 0.2, emit="#ffb45a", strength=4.0)


# ───────────────────────── top-down figures ─────────────────────────

def player():
    root = empty("player", (0, 0, 0))
    cloak = m("#1d2a22", 0.85, bump=0.3, bs=7)
    cloak2 = m("#2c3e32", 0.8, bump=0.3, bs=7)
    red = m("#8a1620", 0.6, bump=0.2, bs=8)
    red2 = m("#b02330", 0.55)
    pale = m("#e8c8a8", 0.6)
    for a in (math.pi * 0.78, math.pi, math.pi * 1.22):
        ball("cloak_tip", (math.cos(a) * 0.3, math.sin(a) * 0.3, 0.03), (0.3, 0.16, 0.05), cloak, root, sub=2)
    ball("torso", (0, 0, 0.05), (0.38, 0.3, 0.07), cloak, root)
    ball("shoulders", (0.04, 0, 0.09), (0.3, 0.28, 0.09), cloak2, root)
    ball("hood", (0.08, 0, 0.17), (0.25, 0.23, 0.15), red, root)
    ball("hood_top", (0.03, 0, 0.24), (0.17, 0.16, 0.08), red2, root, sub=2)
    ball("face", (0.3, 0, 0.18), (0.08, 0.11, 0.07), pale, root, sub=2)
    ball("face_shadow", (0.25, 0, 0.21), (0.08, 0.12, 0.05), flat("#22080c"), root, sub=2)
    tube("arm_l", [Vector((0.05, 0.18, 0.12)), Vector((0.3, 0.2, 0.12)), Vector((0.46, 0.1, 0.14))],
         [0.05, 0.04, 0.03], cloak2, root)
    tube("arm_r", [Vector((0.05, -0.18, 0.12)), Vector((0.3, -0.2, 0.12)), Vector((0.46, -0.1, 0.14))],
         [0.05, 0.04, 0.03], cloak2, root)
    tube("axe_handle", [Vector((0.3, 0, 0.14)), Vector((0.78, 0, 0.18))], [0.026, 0.022], wood(), root)
    box("axe_head", (0.74, 0, 0.26), (0.11, 0.035, 0.12), steel(), root,
        rot=Matrix.Rotation(math.radians(18), 4, "Y"))
    for s in (-1, 1):
        ball("boot", (-0.3, s * 0.12, 0.03), (0.1, 0.07, 0.04), ink(), root, sub=2)


def hound():
    root = empty("hound", (0, 0, 0))
    dark = m("#241f2c", 0.75, bump=0.35, bs=8)
    darker = m("#15121b", 0.8)
    red = m("#ff2a36", 0.2, emit="#ff2a36", strength=3.0)
    ball("body", (0, 0, 0.16), (0.42, 0.19, 0.13), dark, root)
    ball("haunch", (-0.3, 0, 0.17), (0.2, 0.17, 0.13), darker, root, sub=2)
    ball("head", (0.4, 0, 0.2), (0.17, 0.14, 0.11), dark, root, sub=2)
    ball("snout", (0.54, 0, 0.17), (0.12, 0.08, 0.06), darker, root, sub=2)
    for s in (-1, 1):
        cone("ear", (0.36, s * 0.09, 0.3), 0.06, 0.005, 0.14, dark, root, segments=10)
        ball("eye", (0.47, s * 0.055, 0.24), (0.025, 0.015, 0.02), red, root, sub=2)
        for k in range(2):
            tube("leg", [Vector((0.18 - k * 0.4, s * 0.14, 0.12)), Vector((0.22 - k * 0.4, s * 0.22, 0.03))],
                 [0.05, 0.035], darker, root)
    for i in range(5):
        cone("spike", (-0.2 + i * 0.12, 0, 0.28), 0.05, 0.002, 0.12, darker, root, segments=8)
    tube("tail", [Vector((-0.45, 0, 0.14)), Vector((-0.62, 0.08, 0.18)), Vector((-0.7, 0.16, 0.1))],
         [0.06, 0.04, 0.01], darker, root)


def puppet():
    root = empty("puppet", (0, 0, 0))
    w = m("#6a4a2c", 0.7, bump=0.35, bs=8)
    w2 = m("#8a6438", 0.65)
    string = m("#d8c8a8", 0.8)
    ball("head", (0.16, 0, 0.26), (0.17, 0.16, 0.13), w2, root)
    for s in (-1, 1):
        ball("eye", (0.26, s * 0.06, 0.3), (0.03, 0.02, 0.02), ink(), root, sub=2)
    box("body", (0, 0, 0.12), (0.14, 0.11, 0.08), w, root)
    for s in (-1, 1):
        tube("arm", [(0.02, s * 0.1, 0.14), (0.14, s * 0.2, 0.1), (0.28, s * 0.24, 0.08)],
             [0.045, 0.035, 0.025], w2, root)
        tube("leg", [(-0.05, s * 0.07, 0.1), (-0.15, s * 0.12, 0.05), (-0.26, s * 0.14, 0.02)],
             [0.045, 0.035, 0.025], w2, root)
    box("cross", (0, 0, 0.62), (0.36, 0.025, 0.02), w, root)
    box("cross2", (0, 0, 0.62), (0.025, 0.018, 0.22), w, root)
    for tx, ty, tz in ((0.16, 0.2, 0.1), (0.16, -0.2, 0.1), (-0.2, 0.14, 0.05), (-0.2, -0.14, 0.05)):
        tube("string", [Vector((tx * 0.9, 0, 0.6)), Vector((tx, ty, tz))], [0.006, 0.006], string, root, res=1)


def crow():
    root = empty("crow", (0, 0, 0))
    black = m("#15181c", 0.7, bump=0.3, bs=9)
    black2 = m("#232a30", 0.7)
    red = m("#ff2a36", 0.2, emit="#ff2a36", strength=3.0)
    goldm = m("#b08a4a", 0.35, metallic=0.5)
    ball("body", (0, 0, 0.2), (0.24, 0.13, 0.1), black, root)
    ball("head", (0.24, 0, 0.22), (0.1, 0.09, 0.07), black2, root, sub=2)
    cone("beak", (0.36, 0, 0.21), 0.045, 0.002, 0.14, goldm, root, segments=10,
         rot=Matrix.Rotation(math.radians(90), 4, "Y"))
    for s in (-1, 1):
        ball("wing", (-0.02, s * 0.28, 0.19), (0.16, 0.3, 0.03), black2, root, sub=2)
        for k in range(3):
            cone("feather", (-0.1 - k * 0.06, s * (0.42 + k * 0.05), 0.19), 0.04, 0.002, 0.2, black, root, segments=6)
        ball("eye", (0.28, s * 0.05, 0.26), (0.022, 0.015, 0.018), red, root, sub=2)
    for k in range(4):
        cone("tail", (-0.28, (k - 1.5) * 0.05, 0.18), 0.03, 0.002, 0.22, black, root, segments=6,
             rot=Matrix.Rotation(math.radians(180), 4, "Y"))


def wolf():
    root = empty("wolf", (0, 0, 0))
    dark = m("#141218", 0.8, bump=0.35, bs=7)
    dark2 = m("#221e28", 0.75, bump=0.3, bs=7)
    red = m("#ff2a36", 0.2, emit="#ff2a36", strength=3.4)
    fang = m("#e8dec8", 0.4)
    ball("body", (0, 0, 0.25), (0.62, 0.32, 0.22), dark, root)
    ball("shoulder", (0.34, 0, 0.3), (0.3, 0.3, 0.2), dark2, root, sub=2)
    ball("head", (0.66, 0, 0.36), (0.27, 0.22, 0.17), dark, root)
    ball("snout", (0.9, 0, 0.3), (0.2, 0.13, 0.1), dark2, root, sub=2)
    for s in (-1, 1):
        cone("ear", (0.6, s * 0.15, 0.52), 0.08, 0.005, 0.18, dark, root, segments=10)
        ball("eye", (0.78, s * 0.08, 0.4), (0.035, 0.02, 0.03), red, root, sub=2)
        for k in range(2):
            tube("leg", [(0.3 - k * 0.55, s * 0.22, 0.18), (0.38 - k * 0.55, s * 0.32, 0.04)],
                 [0.08, 0.05], dark2, root)
    for i in range(7):
        cone("mane", (0.25 + i * 0.08, 0, 0.48 - i * 0.015), 0.06, 0.002, 0.18, dark2, root, segments=6)
    box("jaw", (0.92, 0, 0.24), (0.14, 0.09, 0.03), dark2, root)
    for s in (-1, 1):
        cone("tooth", (0.98, s * 0.05, 0.27), 0.025, 0.002, 0.1, fang, root, segments=6)
    tube("tail", [Vector((-0.6, 0, 0.24)), Vector((-0.85, 0.1, 0.3)), Vector((-1.0, 0.2, 0.16))],
         [0.1, 0.07, 0.02], dark2, root)


# ───────────────────────── scenery ─────────────────────────

def tree():
    root = empty("tree", (0, 0, 0))
    dark = m("#0d1712", 0.9, bump=0.3, bs=5)
    mid = m("#182a1e", 0.85, bump=0.3, bs=6)
    light = m("#243a2a", 0.8)
    trunk = m("#2a1c12", 0.85)
    cone("trunk", (0, 0, 0.12), 0.13, 0.1, 0.24, trunk, root, segments=12)
    layers = ((0.95, 0.1, 16, dark), (0.75, 0.18, 13, mid), (0.5, 0.28, 10, light))
    for li, (radius, z, count, material) in enumerate(layers):
        for i in range(count):
            a = i / count * TAU + li * 0.3
            p1 = Vector((math.cos(a) * radius, math.sin(a) * radius, z + 0.12))
            p0 = Vector((math.cos(a) * 0.08, math.sin(a) * 0.08, z + 0.04))
            tube("branch", [p0, p1], [0.07 - li * 0.015, 0.01], material, root, res=1)
            ball("tip", p1, 0.05 - li * 0.01, material, root, sub=1)
    ball("crown", (0, 0, 0.36), 0.16, light, root, sub=2)


def lantern():
    root = empty("lantern", (0, 0, 0))
    stone = m("#8a8278", 0.85, bump=0.4, bs=5)
    iron = m("#2a282e", 0.55, metallic=0.6)
    flame = m("#ffd166", 0.15, emit="#ffb45a", strength=6.0)
    cone("base", (0, 0, 0.05), 0.5, 0.42, 0.1, stone, root, segments=24)
    cone("ring", (0, 0, 0.12), 0.36, 0.32, 0.04, m("#6a645c", 0.9), root, segments=24)
    cone("post", (0, 0, 0.24), 0.07, 0.06, 0.24, iron, root, segments=12)
    for i in range(4):
        a = i / 4 * TAU
        box("cage", (math.cos(a) * 0.16, math.sin(a) * 0.16, 0.42), (0.02, 0.02, 0.16), iron, root)
    ball("glow", (0, 0, 0.42), (0.13, 0.13, 0.13), flame, root, sub=3)
    ball("core", (0, 0, 0.42), 0.06, flat("#fff3c4", 3.0), root, sub=2)
    cone("cap", (0, 0, 0.58), 0.16, 0.04, 0.08, iron, root, segments=8)
    ball("finial", (0, 0, 0.65), 0.04, iron, root, sub=2)


def hut():
    root = empty("hut", (0, 0, 0))
    cake = m("#8a5a32", 0.7, bump=0.35, bs=8)
    icing = m("#f0e6d2", 0.6, bump=0.15, bs=14)
    candy = m("#c92a34", 0.35)
    green = m("#4a8a4a", 0.4)
    warm = m("#ffb45a", 0.2, emit="#ffb45a", strength=3.0)
    box("roof_l", (-0.48, 0, 0.32), (0.55, 0.9, 0.06), cake, root, rot=Matrix.Rotation(math.radians(-24), 4, "Y"))
    box("roof_r", (0.48, 0, 0.32), (0.55, 0.9, 0.06), cake, root, rot=Matrix.Rotation(math.radians(24), 4, "Y"))
    tube("ridge", [Vector((0, -0.9, 0.55)), Vector((0, 0.9, 0.55))], [0.06, 0.06], icing, root)
    for y in (-0.9, 0.9):
        tube("eave", [Vector((-1.0, y, 0.1)), Vector((0, y, 0.55)), Vector((1.0, y, 0.1))], [0.05, 0.05, 0.05], icing, root)
    rnd = random.Random(3)
    for i in range(14):
        x = rnd.uniform(-0.85, 0.85)
        y = rnd.uniform(-0.8, 0.8)
        z = 0.32 + 0.22 * (1 - abs(x)) + 0.02
        ball("candy", (x, y, z), rnd.uniform(0.03, 0.06), rnd.choice((candy, green, warm)), root, sub=2)
    box("chimney", (0.45, 0.4, 0.6), (0.12, 0.12, 0.2), m("#6a4a32", 0.7), root)
    ball("window_glow", (0, -0.92, 0.22), (0.2, 0.04, 0.12), warm, root, sub=2)


def fern():
    root = empty("fern", (0, 0, 0))
    g = m("#2a5a34", 0.8)
    g2 = m("#3f7a44", 0.75)
    for i in range(7):
        a = i / 7 * TAU
        pts = [Vector((0, 0, 0.02)), Vector((math.cos(a) * 0.4, math.sin(a) * 0.4, 0.12)),
               Vector((math.cos(a + 0.2) * 0.75, math.sin(a + 0.2) * 0.75, 0.2))]
        tube("frond", pts, [0.04, 0.03, 0.005], g if i % 2 else g2, root, res=1)


def stone():
    root = empty("stone", (0, 0, 0))
    s = m("#7a746a", 0.9, bump=0.5, bs=5)
    moss = m("#3a5a34", 0.9)
    ball("rock", (0, 0, 0.18), (0.5, 0.38, 0.22), s, root, sub=2)
    ball("rock2", (0.32, 0.15, 0.12), (0.24, 0.2, 0.14), s, root, sub=2)
    ball("moss", (-0.2, -0.15, 0.3), (0.22, 0.16, 0.06), moss, root, sub=2)


def briar():
    root = empty("briar", (0, 0, 0))
    b = m("#2a1e16", 0.8, bump=0.4, bs=6)
    thorn = m("#4a3a2a", 0.7)
    berry = m("#8a1620", 0.4, emit="#3a060a", strength=0.4)
    rnd = random.Random(5)
    for i in range(8):
        a = i / 8 * TAU
        pts = [Vector((0, 0, 0.02)),
               Vector((math.cos(a) * 0.35, math.sin(a) * 0.35, 0.12 + rnd.uniform(0, .08))),
               Vector((math.cos(a + 0.3) * 0.7, math.sin(a + 0.3) * 0.7, 0.1 + rnd.uniform(0, .1)))]
        tube("vine", pts, [0.04, 0.025, 0.004], b, root, res=1)
    for i in range(10):
        a = rnd.uniform(0, TAU)
        r = rnd.uniform(0.2, 0.6)
        cone("thorn", (math.cos(a) * r, math.sin(a) * r, 0.14), 0.03, 0.002, 0.12, thorn, root, segments=6)
    for i in range(5):
        a = rnd.uniform(0, TAU)
        ball("berry", (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.16), 0.035, berry, root, sub=2)


# ───────────────────────── title & icons ─────────────────────────

def title():
    st = Stage()
    try:
        st.begin(1200, 620, Vector((0, 0, 1.1)), 7.4, transparent=False, samples=48, mode="tilt",
                 ambient="#120e14", ambient_strength=0.4)
        point((-1.8, -0.6, 1.0), "#ffb45a", 30, 0.3)

        floor = m("#12160f", 0.95, bump=0.4, bs=4)
        box("ground", (0, 0, -0.1), (5.0, 3.0, 0.1), floor)
        rng = random.Random(12)
        for i in range(22):
            x = rng.uniform(-4.5, 4.5)
            y = rng.uniform(-1.5, 2.2)
            h = rng.uniform(0.8, 1.9)
            tube("trunk", [Vector((x, y, 0)), Vector((x, y, h))], [0.05, 0.04], m("#2a1c12", 0.85))
            for k in range(3):
                ball("canopy", (x, y, h - 0.2 + k * 0.25), (rng.uniform(.3, .6), rng.uniform(.3, .6), .28),
                     m(rng.choice(("#0d1712", "#16251a", "#1d2f22")), 0.9), None, sub=2)

        # gingerbread hut, right
        hut_root = empty("hut", (2.3, 0.6, 0))
        cake = m("#8a5a32", 0.7, bump=0.35, bs=8)
        icing = m("#f0e6d2", 0.6)
        warm = m("#ffb45a", 0.2, emit="#ffb45a", strength=3.2)
        box("walls", (0, 0, 0.55), (0.7, 0.55, 0.55), cake, hut_root)
        cone("roof", (0, 0, 1.25), 0.95, 0.1, 0.55, m("#6a3a2a", 0.7), hut_root, segments=4,
             rot=Matrix.Rotation(math.radians(45), 4, "Z"))
        tube("icing", [Vector((-0.7, -0.6, 0.98)), Vector((0, -0.62, 1.35)), Vector((0.7, -0.6, 0.98))],
             [0.05, 0.05, 0.05], icing, hut_root)
        box("window", (-0.3, -0.62, 0.55), (0.16, 0.03, 0.16), warm, hut_root)
        box("door", (0.3, -0.63, 0.4), (0.14, 0.03, 0.3), m("#3a2016", 0.8), hut_root)

        # lantern, left
        lroot = empty("lantern", (-1.9, -0.5, 0))
        iron = m("#2a282e", 0.5, metallic=0.6)
        flame = m("#ffd166", 0.15, emit="#ffb45a", strength=6.0)
        cone("post", (0, 0, 0.7), 0.07, 0.06, 1.4, iron, lroot, segments=12)
        box("cage", (0, -0.05, 1.55), (0.16, 0.16, 0.22), iron, lroot)
        ball("glow", (0, -0.05, 1.55), (0.14, 0.14, 0.16), flame, lroot, sub=3)
        cone("cap", (0, -0.05, 1.82), 0.2, 0.05, 0.1, iron, lroot, segments=8)

        # red hooded figure, foreground
        froot = empty("figure", (0.2, -1.2, 0))
        cloak = m("#1d2a22", 0.85, bump=0.3, bs=7)
        red = m("#8a1620", 0.6)
        skin = m("#e8c8a8", 0.6)
        cone("body", (0, 0, 0.45), 0.3, 0.16, 0.9, cloak, froot, segments=18)
        ball("head", (0, 0, 1.05), (0.2, 0.18, 0.22), skin, froot)
        cone("hood", (0, 0.03, 1.12), 0.28, 0.06, 0.4, red, froot, segments=18)
        ball("shoulders", (0, 0, 0.92), (0.32, 0.24, 0.16), red, froot, sub=2)

        # wolf eyes in the fog
        for s in (-1, 1):
            ball("wolf_eye", (0.75 + s * 0.12, 1.2, 0.9), (0.045, 0.02, 0.035),
                 m("#ff2a36", 0.2, emit="#ff2a36", strength=5.0), None, sub=2)
        ball("wolf_shadow", (0.85, 1.25, 0.55), (0.5, 0.18, 0.35), m("#0a080c", 0.95), None, sub=2)

        # snow
        for i in range(90):
            x = rng.uniform(-4.5, 4.5)
            y = rng.uniform(-1.8, 2.4)
            z = rng.uniform(0.2, 3.0)
            ball("snow", (x, y, z), rng.uniform(.008, .02), flat("#e8eef2", 0.9), None, sub=1)

        # fog
        for i in range(8):
            ball("fog", (-3 + i * 0.9, 1.6, 0.25 + (i % 3) * 0.12), (0.8, 0.2, 0.12),
                 flat("#8a8a92", 0.22), None, sub=2)

        st.render(os.path.join(OUT, "title.webp"), quality=90)
    finally:
        st.restore()


def icon(size, name):
    st = Stage()
    try:
        st.begin(size, size, Vector((0, 0, 0)), 2.0, transparent=False, samples=40, mode="front",
                 ambient="#100c12", ambient_strength=0.5)
        bg = m("#0c0b0e", 0.9)
        box("bg", (0, 0.6, 0), (1.0, 0.02, 1.0), bg)
        goldm = m("#c9a24b", 0.3, metallic=0.8, emit="#4a3410", strength=0.5)
        red = m("#8a1620", 0.55)
        red2 = m("#b02330", 0.5)
        skin = m("#e8c8a8", 0.6)
        dark = m("#1a1418", 0.9)
        # moon halo
        ball("halo", (0, 0.5, 0.05), (0.82, 0.02, 0.82), m("#2a222c", 0.9), None, sub=4)
        tube("ring", [Vector((math.cos(a) * 0.86, 0.2, math.sin(a) * 0.86)) for a in [i / 40 * TAU for i in range(41)]],
             [0.014] * 41, goldm, res=1)
        # hood
        cone("hood", (0, 0, 0.05), 0.62, 0.12, 0.8, red, None, segments=24)
        ball("hood_top", (0, -0.02, 0.42), (0.34, 0.2, 0.28), red2, None, sub=3)
        ball("face", (0, -0.2, 0.02), (0.22, 0.08, 0.26), skin, None, sub=3)
        ball("shadow", (0, -0.16, 0.06), (0.24, 0.06, 0.26), flat("#20080c"), None, sub=3)
        # wolf eyes behind
        for s in (-1, 1):
            ball("eye", (s * 0.3, 0.3, 0.18), (0.06, 0.02, 0.04),
                 m("#ff2a36", 0.2, emit="#ff2a36", strength=5.0), None, sub=2)
        ball("ground", (0, 0, -0.62), (0.9, 0.1, 0.16), dark, None, sub=2)
        st.render(os.path.join(ICONS, name), quality=95)
    finally:
        st.restore()


TARGETS = {
    "player": lambda: sprite("player", 320, 1.4, player),
    "hound": lambda: sprite("hound", 256, 1.4, hound),
    "puppet": lambda: sprite("puppet", 256, 1.3, puppet),
    "crow": lambda: sprite("crow", 256, 1.3, crow),
    "wolf": lambda: sprite("wolf", 320, 2.2, wolf),
    "tree": lambda: sprite("tree", 256, 3.0, tree),
    "lantern": lambda: sprite("lantern", 256, 1.9, lantern),
    "hut": lambda: sprite("hut", 320, 3.2, hut),
    "fern": lambda: sprite("fern", 160, 2.0, fern),
    "stone": lambda: sprite("stone", 160, 2.0, stone),
    "briar": lambda: sprite("briar", 160, 2.0, briar),
    "title": title,
    "icon-512": lambda: icon(512, "icon-512.png"),
    "icon-192": lambda: icon(192, "icon-192.png")
}


def sprite(name, size, scale, builder):
    st = Stage()
    try:
        st.begin(size, size, Vector((0, 0, 0)), scale, transparent=True, samples=40, mode="top")
        builder()
        st.render(os.path.join(OUT, name + ".webp"), quality=93)
    finally:
        st.restore()


def main(args=None):
    args = list(args or [])
    names = list(TARGETS) if not args or args[0] == "all" else args
    for name in names:
        TARGETS[name]()


if __name__ == "__main__":
    main(sys.argv[1:])
