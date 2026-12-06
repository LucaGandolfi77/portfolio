#!/usr/bin/env python3
"""
VITE - Blender asset bakery.

Renders the title-page still life (open book, candle, quill) and eight
wax-seal chapter emblems for projects/vite-carrere.

The script works in the live Blender scene without resetting it: everything it
creates lives in a "VITE_ASSETS" collection that is cleared between renders,
pre-existing objects are hidden during the render and restored afterwards.

Usage (inside Blender):
    exec(open("tools/blender/vite_carrere_assets.py").read())
    main()                    # hero + all emblems
    main(["hero"])            # only the title image
    main(["emblem-kotelnitch", "emblem-baffi"])
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "projects", "vite-carrere")
OUT = os.path.join(GAME, "assets")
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
    key = "vite|%s|%.2f|%s|%.1f|%.2f|%.2f|%.1f" % (color, rough, emit or "-", strength, metallic, bump, bs)
    return mat(key, color, rough, emit, strength, bump, bs, metallic)


def flat(color, strength=1.0):
    key = "viteflat|%s|%.1f" % (color, strength)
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
    COL = bpy.data.collections.get("VITE_ASSETS")
    if COL is None:
        COL = bpy.data.collections.new("VITE_ASSETS")
        bpy.context.scene.collection.children.link(COL)
    for ob in list(COL.objects):
        bpy.data.objects.remove(ob, do_unlink=True)


def link(obj, parent=None):
    COL.objects.link(obj)
    if parent:
        obj.parent = parent
        # keep the parent transform: children are authored in the parent's local space
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    link(e, parent)
    bpy.context.view_layer.update()
    return e


def from_bmesh(name, bm, material, parent=None, smooth=True):
    me = bpy.data.meshes.new("vite_" + name)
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
    cu = bpy.data.curves.new("vite_" + name, "CURVE")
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
              ambient="#171018", ambient_strength=0.35):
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
        world = bpy.data.worlds.new("vite_world")
        sc.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = srgb(ambient)
        bg.inputs["Strength"].default_value = ambient_strength
        cam = bpy.data.cameras.new("vite_cam")
        cam.type = "ORTHO"
        cam.ortho_scale = scale
        co = link(bpy.data.objects.new("vite_cam", cam))
        if front:
            co.location = (center.x, -9.0, center.z)
            co.rotation_euler = (math.pi / 2, 0, 0)
        else:
            co.location = center + Vector((0.0, -7.0, 5.0))
            co.rotation_euler = (center - co.location).to_track_quat("-Z", "Y").to_euler()
        sc.camera = co

    def render(self, path, quality=90):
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
    light = bpy.data.lights.new("vite_sun", "SUN")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.angle = 0.3
    o = link(bpy.data.objects.new("vite_sun", light))
    o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()


def point(loc, color, energy, radius=0.15):
    light = bpy.data.lights.new("vite_point", "POINT")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.shadow_soft_size = radius
    o = link(bpy.data.objects.new("vite_point", light))
    o.location = loc


def purge():
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras,
                  bpy.data.lights, bpy.data.worlds):
        for b in list(block):
            if b.users == 0 and b.name.startswith("vite"):
                block.remove(b)


# ───────────────────────── hero: book still life ─────────────────────────

def hero():
    st = Stage()
    try:
        st.begin(1400, 900, Vector((0, 0, 0.30)), 4.3, transparent=False, samples=64,
                 ambient="#151019", ambient_strength=0.4)
        sun((0.45, 0.7, -0.8), "#ffe6c0", 3.2)
        sun((-0.7, -0.5, -0.35), "#8aa4ff", 2.0)
        point((-1.55, -0.55, 0.75), "#ffb45a", 26, 0.12)

        wood = m("#2a1712", 0.55, bump=0.45, bs=4)
        leather = m("#3a1f1a", 0.5, bump=0.3, bs=10)
        paper = m("#efe6cf", 0.85, bump=0.12, bs=40)
        ink = m("#3a3028", 0.8)
        gold = m("#c9a15a", 0.3, metallic=0.85, emit="#5a3a10", strength=0.3)
        wax = m("#6a1e28", 0.45, bump=0.35, bs=12)

        box("desk", (0, 0, -0.10), (4.0, 3.0, 0.09), wood)
        # open book
        book = empty("book", (0.05, 0.05, 0.0))
        book.rotation_euler = (0, 0, math.radians(-7))
        box("cover", (0, 0, 0.02), (1.42, 0.98, 0.035), leather, book)
        box("pages", (0, 0, 0.075), (1.34, 0.92, 0.045), paper, book)
        box("page_top", (0, 0, 0.122), (1.30, 0.88, 0.004), paper, book)
        box("gutter", (0, 0, 0.128), (0.012, 0.88, 0.003), ink, book)
        # text lines on both pages
        rng = random.Random(4)
        for side in (-1, 1):
            cx = side * 0.34
            y = -0.32
            while y < 0.34:
                w = rng.uniform(0.32, 0.53)
                box("line", (cx + rng.uniform(-0.02, 0.02), y, 0.129), (w / 2, 0.006, 0.0022), ink, book)
                y += rng.uniform(0.055, 0.075)
                if rng.random() < 0.12:
                    y += 0.06
        # ornament on the left page
        tube("ornament", [Vector((-0.48 + math.cos(a) * 0.09, 0.44 + math.sin(a) * 0.09, 0.131))
                          for a in [i / 20 * TAU for i in range(21)]], [0.006] * 21, gold, book)
        # red ribbon
        poly("ribbon", [Vector((0.10, 0.86, 0.13)), Vector((0.16, 0.86, 0.13)),
                        Vector((0.20, 1.12, 0.02)), Vector((0.06, 1.12, 0.02))], wax, book)
        # stacked closed books on the right
        stack = empty("stack", (1.55, 0.55, 0.0))
        box("stack1", (0, 0, 0.10), (0.55, 0.38, 0.10), m("#33405c", 0.6), stack)
        box("stack1p", (0, -0.01, 0.10), (0.51, 0.35, 0.09), paper, stack)
        box("stack2", (0.02, 0.02, 0.30), (0.48, 0.34, 0.09), m("#5a2a2a", 0.6), stack)
        box("stack2p", (0.02, 0.01, 0.30), (0.44, 0.31, 0.08), paper, stack)
        # candle
        candle = empty("candle", (-1.55, -0.55, 0.0))
        cone("holder", (0, 0, 0.04), 0.22, 0.20, 0.06, gold, candle)
        cone("wax", (0, 0, 0.34), 0.105, 0.095, 0.58, m("#e8dcc0", 0.7, bump=0.15), candle)
        for a in range(4):
            ang = a / 4 * TAU
            ball("drip", (math.cos(ang) * 0.10, math.sin(ang) * 0.10, 0.14 + 0.03 * a),
                 (0.025, 0.025, 0.05 + 0.02 * a), m("#e8dcc0", 0.6), candle, sub=2)
        tube("wick", [Vector((0, 0, 0.62)), Vector((0.01, 0, 0.68))], [0.008, 0.004], m("#2a1a12", 0.9), candle)
        ball("flame", (0, 0, 0.72), (0.035, 0.035, 0.09), m("#ffd166", 0.2, emit="#ffb45a", strength=6.0), candle, sub=3)
        ball("flame_core", (0, -0.01, 0.70), (0.018, 0.018, 0.045), flat("#fff3c4", 3.0), candle, sub=2)
        # inkwell + quill
        well = empty("inkwell", (1.28, -0.55, 0.0))
        ball("glass", (0, 0, 0.14), (0.15, 0.15, 0.13), m("#1a2230", 0.15, metallic=0.2), well, sub=3)
        cone("rim", (0, 0, 0.25), 0.10, 0.075, 0.06, gold, well)
        ball("ink", (0, 0, 0.24), (0.075, 0.075, 0.02), flat("#070a12"), well, sub=2)
        quill = [Vector((1.28, -0.55, 0.27)), Vector((1.52, -0.42, 0.75)),
                 Vector((1.78, -0.20, 1.12)), Vector((2.02, 0.02, 1.42))]
        tube("quill", quill, [0.012, 0.014, 0.012, 0.006], m("#d8c8a8", 0.7), None, res=2)
        for i in range(9):
            t = i / 8
            base = quill[2].lerp(quill[3], t * 0.8) + Vector((0, 0, t * 0.2))
            ball("barb", base + Vector((-0.09, 0.02, 0.05)), (0.09, 0.012, 0.02),
                 m("#e8dcc0", 0.75), None, sub=2,
                 rot=Matrix.Rotation(math.radians(-25 + i * 4), 4, "Y"))
        # floating dust
        rng = random.Random(9)
        for _ in range(46):
            p = Vector((rng.uniform(-2.0, 2.0), rng.uniform(-0.6, 0.8), rng.uniform(0.25, 1.6)))
            s = rng.uniform(0.004, 0.014)
            ball("dust", p, s, flat(rng.choice(("#ffd58a", "#ffe9bd", "#c9a15a")), rng.uniform(1.5, 3.0)), None, sub=1)
        st.render(os.path.join(OUT, "hero-book.webp"), quality=90)
    finally:
        st.restore()


# ───────────────────────── emblems ─────────────────────────

def seal_base(wax, gold, gold_light):
    root = empty("seal", (0, 0, 0))
    ball("wax", (0, 0.04, 0), (0.70, 0.10, 0.70), wax, root, sub=4)
    for i in range(9):
        a = i / 9 * TAU
        r = 0.64 + (0.02 if i % 2 else 0)
        ball("wax_drip", (math.cos(a) * r, 0.10, math.sin(a) * r),
             (0.09, 0.05, 0.08), wax, root, sub=2)
    ring = [Vector((math.cos(a) * 0.56, -0.075, math.sin(a) * 0.56)) for a in [i / 40 * TAU for i in range(41)]]
    tube("ring", ring, [0.018] * 41, gold, root, res=2)
    tube("ring2", [v * 1.10 for v in ring], [0.008] * 41, gold_light, root, res=1)
    return root


def emblem(name, symbol):
    st = Stage()
    try:
        st.begin(256, 256, Vector((0, 0, 0)), 2.0, transparent=True, samples=48, front=True,
                 ambient="#2a1a20", ambient_strength=0.5)
        sun((0.4, 1.0, -0.5), "#fff0d8", 3.0)
        sun((-0.7, -0.5, -0.3), "#8aa4ff", 1.8)
        wax = m("#6e202c", 0.42, bump=0.4, bs=14)
        gold = m("#e0b25a", 0.24, metallic=0.65, emit="#8a5a18", strength=1.1)
        gold_light = m("#ffe0a0", 0.2, metallic=0.5, emit="#ffe0a0", strength=1.2)
        root = seal_base(wax, gold, gold_light)
        sym = empty("symbol", (0, -0.10, 0), root)
        sym.scale = (1.12, 1.0, 1.12)
        symbol(sym, gold, gold_light)
        st.render(os.path.join(OUT, "emblem-%s.webp" % name), quality=92)
    finally:
        st.restore()


# Each symbol is drawn in the XZ plane, facing the camera (-Y).

def sym_train(root, gold, light):
    box("body", (0, 0, -0.03), (0.20, 0.035, 0.10), gold, root)
    box("cab", (0.16, 0, 0.02), (0.07, 0.035, 0.07), gold, root)
    cone("chimney", (-0.08, 0, 0.13), 0.035, 0.028, 0.10, gold, root, segments=12)
    for x in (-0.11, 0.02, 0.15):
        ball("wheel", (x, 0.01, -0.16), (0.045, 0.03, 0.045), light, root, sub=2)
    box("rail", (0.02, 0.03, -0.21), (0.26, 0.02, 0.012), gold, root)
    box("window", (0.16, -0.04, 0.03), (0.028, 0.005, 0.022), light, root)


def sym_moustache(root, gold, light):
    for s in (-1, 1):
        tube("mo", [Vector((0, 0, 0.02)), Vector((s * 0.13, 0, -0.03)),
                    Vector((s * 0.25, 0, 0.02)), Vector((s * 0.31, 0, 0.10))],
             [0.045, 0.05, 0.035, 0.008], gold, root, res=2)


def sym_eye(root, gold, light):
    pts = [Vector((math.cos(a) * 0.30, 0, math.sin(a) * 0.16)) for a in [i / 32 * TAU for i in range(33)]]
    tube("eye", pts, [0.022] * 33, gold, root, res=2)
    ball("iris", (0, -0.02, 0), (0.10, 0.03, 0.10), gold, root, sub=3)
    ball("pupil", (0, -0.05, 0), (0.035, 0.02, 0.035), light, root, sub=2)
    for s in (-1, 1):
        tube("ray", [Vector((s * 0.36, 0, 0.20)), Vector((s * 0.45, 0, 0.28))], [0.012, 0.004], light, root)


def sym_scales(root, gold, light):
    tube("pole", [Vector((0, 0, -0.30)), Vector((0, 0, 0.30))], [0.022, 0.022], gold, root)
    box("beam", (0, 0, 0.27), (0.28, 0.018, 0.018), gold, root)
    ball("top", (0, 0, 0.34), 0.05, light, root, sub=2)
    for s in (-1, 1):
        tube("chain", [Vector((s * 0.28, 0, 0.26)), Vector((s * 0.28, 0, 0.06))], [0.006, 0.006], gold, root, res=1)
        cone("pan", (s * 0.28, 0, 0.02), 0.11, 0.11, 0.015, gold, root, segments=20)
        ball("pan_knob", (s * 0.28, 0, 0.05), 0.02, light, root, sub=2)
    box("base", (0, 0, -0.33), (0.16, 0.05, 0.03), gold, root)


def sym_cross(root, gold, light):
    box("v", (0, 0, 0.02), (0.045, 0.03, 0.30), gold, root)
    box("h", (0, 0, 0.12), (0.22, 0.03, 0.045), gold, root)
    ring = [Vector((math.cos(a) * 0.34, -0.01, math.sin(a) * 0.34)) for a in [i / 36 * TAU for i in range(37)]]
    tube("halo", ring, [0.008] * 37, light, root, res=1)


def sym_wave(root, gold, light):
    for k in range(3):
        z = 0.12 - k * 0.14
        pts = []
        for i in range(9):
            x = -0.30 + i * 0.075
            pts.append(Vector((x, 0, z + math.sin(i * 0.9) * 0.045)))
        tube("wave", pts, [0.022 - k * 0.004] * len(pts), gold if k % 2 == 0 else light, root, res=2)


def sym_lotus(root, gold, light):
    for i in range(6):
        a = i / 6 * TAU
        rot = Matrix.Rotation(a, 4, "Y")
        ball("petal", (math.sin(a) * 0.11, 0, math.cos(a) * 0.11), (0.075, 0.03, 0.19),
             gold if i % 2 else light, root, sub=2, rot=rot)
    ball("heart", (0, -0.02, 0), (0.08, 0.04, 0.08), light, root, sub=2)


def sym_mic(root, gold, light):
    ball("capsule", (0, 0, 0.16), (0.10, 0.04, 0.14), gold, root, sub=3)
    tube("stem", [Vector((0, 0, 0.02)), Vector((0, 0, -0.22))], [0.018, 0.014], gold, root)
    box("base", (0, 0, -0.27), (0.16, 0.03, 0.02), gold, root)
    for s in (-1, 1):
        tube("sound", [Vector((s * 0.18, 0, 0.28)), Vector((s * 0.28, 0, 0.18)), Vector((s * 0.18, 0, 0.06))],
             [0.008, 0.008, 0.008], light, root, res=1)


TARGETS = {
    "hero": hero,
    "emblem-kotelnitch": lambda: emblem("kotelnitch", sym_train),
    "emblem-baffi": lambda: emblem("baffi", sym_moustache),
    "emblem-dick": lambda: emblem("dick", sym_eye),
    "emblem-avversario": lambda: emblem("avversario", sym_scales),
    "emblem-regno": lambda: emblem("regno", sym_cross),
    "emblem-vite": lambda: emblem("vite", sym_wave),
    "emblem-yoga": lambda: emblem("yoga", sym_lotus),
    "emblem-v13": lambda: emblem("v13", sym_mic),
}


def main(args=None):
    args = list(args or [])
    names = list(TARGETS) if not args or args[0] == "all" else args
    for name in names:
        TARGETS[name]()


if __name__ == "__main__":
    main(sys.argv[1:])
