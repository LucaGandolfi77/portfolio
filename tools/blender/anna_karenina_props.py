#!/usr/bin/env python3
"""
NEVE E FERRO - Blender prop bakery.

Renders the six story props used by projects/anna-karenina-film:
horse, toy train, red glove, closed door, baby bundle, suitcase.

Works in the live Blender scene without resetting it: objects go into a
"NEVE_ASSETS" collection cleared between renders, existing objects are hidden
only while rendering, and scene settings, camera and world are restored after.

Usage (inside Blender):
    exec(open("tools/blender/anna_karenina_props.py").read())
    main()            # all props
    main(["horse"])   # one prop
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "projects", "anna-karenina-film")
OUT = os.path.join(GAME, "src", "assets", "props")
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
    key = "neve|%s|%.2f|%s|%.1f|%.2f|%.2f|%.1f" % (color, rough, emit or "-", strength, metallic, bump, bs)
    return mat(key, color, rough, emit, strength, bump, bs, metallic)


def flat(color, strength=1.0):
    key = "neveflat|%s|%.1f" % (color, strength)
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
    COL = bpy.data.collections.get("NEVE_ASSETS")
    if COL is None:
        COL = bpy.data.collections.new("NEVE_ASSETS")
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
    me = bpy.data.meshes.new("neve_" + name)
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
    cu = bpy.data.curves.new("neve_" + name, "CURVE")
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

    def begin(self, width, height, center, scale, transparent=True, samples=40):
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
        world = bpy.data.worlds.new("neve_world")
        sc.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = srgb("#241a20")
        bg.inputs["Strength"].default_value = 0.45
        cam = bpy.data.cameras.new("neve_cam")
        cam.type = "ORTHO"
        cam.ortho_scale = scale
        co = link(bpy.data.objects.new("neve_cam", cam))
        co.location = (center.x, -9.0, center.z)
        co.rotation_euler = (math.pi / 2, 0, 0)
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
    light = bpy.data.lights.new("neve_sun", "SUN")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.angle = 0.3
    o = link(bpy.data.objects.new("neve_sun", light))
    o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()


def purge():
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras,
                  bpy.data.lights, bpy.data.worlds):
        for b in list(block):
            if b.users == 0 and b.name.startswith("neve"):
                block.remove(b)


def prop(name, width, height, scale, center, builder, samples=40):
    st = Stage()
    try:
        st.begin(width, height, Vector(center), scale, transparent=True, samples=samples)
        sun((0.5, 1.0, -0.5), "#ffe6c8", 3.4)
        sun((-0.7, -0.4, -0.3), "#8aa4ff", 2.2)
        builder()
        st.render(os.path.join(OUT, name + ".webp"), quality=92)
    finally:
        st.restore()


# ───────────────────────── props ─────────────────────────

def horse():
    root = empty("horse", (0, 0, 0))
    coat = m("#3a2418", 0.5, bump=0.25, bs=6)
    dark = m("#1a100c", 0.55, bump=0.2)
    mane = m("#0c0807", 0.6)
    hoof = m("#0a0806", 0.4)
    ball("body", (0, 0, 1.0), (0.88, 0.30, 0.30), coat, root)
    ball("chest", (0.58, 0, 1.02), (0.32, 0.28, 0.30), coat, root)
    ball("rump", (-0.62, 0, 1.02), (0.34, 0.30, 0.31), coat, root)
    tube("neck", [Vector((0.58, 0, 1.10)), Vector((0.80, 0, 1.34)), Vector((0.94, 0, 1.50))],
         [0.23, 0.17, 0.13], coat, root)
    ball("head", (1.00, 0, 1.52), (0.26, 0.14, 0.15), coat, root)
    ball("muzzle", (1.20, 0, 1.45), (0.16, 0.10, 0.10), coat, root, sub=2)
    for s in (-1, 1):
        cone("ear", (0.96, s * 0.07, 1.66), 0.05, 0.004, 0.12, coat, root, segments=10)
        ball("nostril", (1.30, s * 0.05, 1.44), (0.02, 0.01, 0.018), dark, root, sub=1)
    for i in range(7):
        t = i / 6
        ball("mane", (0.60 + 0.36 * t, 0.05, 1.14 + 0.38 * t),
             (0.09, 0.05, 0.12 - t * 0.02), mane, root, sub=2)
    tube("tail", [Vector((-0.92, 0, 1.08)), Vector((-1.14, 0, 0.92)), Vector((-1.26, 0, 0.50))],
         [0.12, 0.09, 0.02], mane, root)
    legs = [
        ((0.55, 0.12, 1.00), (0.78, 0.12, 0.62), (0.88, 0.12, 0.16)),
        ((0.44, -0.12, 1.00), (0.58, -0.12, 0.55), (0.52, -0.12, 0.10)),
        ((-0.55, 0.12, 1.00), (-0.80, 0.12, 0.62), (-0.96, 0.12, 0.22)),
        ((-0.64, -0.12, 1.00), (-0.90, -0.12, 0.56), (-1.08, -0.12, 0.28))
    ]
    for a, b, c in legs:
        tube("leg", [Vector(a), Vector(b), Vector(c)], [0.09, 0.07, 0.05], coat, root)
        ball("hoof", c, (0.07, 0.06, 0.05), hoof, root, sub=2)


def toy_train():
    root = empty("toyTrain", (0, 0, 0))
    wood = m("#8a5a30", 0.6, bump=0.25, bs=8)
    red = m("#a83232", 0.45)
    green = m("#2f5a3a", 0.5)
    brass = m("#c8a15b", 0.28, metallic=0.8)
    box("body", (0, 0, 0.34), (0.55, 0.17, 0.16), red, root)
    box("trim", (0, -0.17, 0.34), (0.55, 0.02, 0.03), brass, root)
    box("cab", (-0.34, 0, 0.55), (0.20, 0.18, 0.22), green, root)
    box("roof", (-0.34, 0, 0.78), (0.24, 0.20, 0.03), wood, root)
    box("window", (-0.34, -0.19, 0.58), (0.10, 0.01, 0.08), m("#1a1410", 0.4), root)
    cone("chimney", (0.30, 0, 0.60), 0.07, 0.06, 0.22, brass, root, segments=14)
    cone("dome", (0.05, 0, 0.58), 0.08, 0.05, 0.12, brass, root, segments=14)
    for x in (-0.34, 0.30):
        for s in (-1, 1):
            ball("wheel", (x, s * 0.19, 0.19), (0.12, 0.05, 0.12), wood, root, sub=2)
            ball("hub", (x, s * 0.23, 0.19), (0.05, 0.02, 0.05), brass, root, sub=2)
    tube("cowcatcher", [Vector((0.52, 0, 0.24)), Vector((0.72, 0, 0.12))], [0.12, 0.02], brass, root)


def red_glove():
    root = empty("redGlove", (0, 0, 0))
    red = m("#8a1e2a", 0.42, bump=0.2, bs=10)
    dark = m("#4a0a12", 0.5)
    trim = m("#d8c8b0", 0.7)
    ball("palm", (0, 0, 0.42), (0.26, 0.09, 0.30), red, root)
    for i, x in enumerate((-0.17, -0.06, 0.06, 0.17)):
        h = 0.34 - abs(i - 1.5) * 0.035
        tube("finger", [Vector((x, 0, 0.66)), Vector((x * 1.18, 0, 0.66 + h * 0.6)),
                        Vector((x * 1.26, 0, 0.66 + h))], [0.055, 0.045, 0.03], red, root)
    tube("thumb", [Vector((-0.22, 0, 0.40)), Vector((-0.40, 0, 0.52)), Vector((-0.46, 0, 0.70))],
         [0.07, 0.05, 0.03], red, root)
    cone("cuff", (0, 0, 0.14), 0.27, 0.23, 0.16, trim, root, segments=24)
    tube("seam", [Vector((0, -0.09, 0.30)), Vector((0, -0.09, 0.58))], [0.008, 0.008], dark, root, res=1)


def closed_door():
    root = empty("closedDoor", (0, 0, 0))
    wood = m("#2a1a12", 0.6, bump=0.35, bs=6)
    dark = m("#0c0806", 0.7)
    brass = m("#a8803f", 0.28, metallic=0.85)
    glow = m("#ffb45a", 0.2, emit="#ffb45a", strength=2.4)
    box("frame", (0, 0.06, 1.70), (0.82, 0.10, 1.70), dark, root)
    box("door", (0, -0.06, 1.66), (0.68, 0.07, 1.58), wood, root)
    for z in (0.85, 2.15):
        box("panel", (0, -0.15, z), (0.26, 0.03, 0.44), dark, root)
        box("panel_in", (0, -0.18, z), (0.20, 0.02, 0.36), wood, root)
    ball("handle", (0.44, -0.18, 1.52), (0.07, 0.05, 0.07), brass, root, sub=2)
    box("keyhole", (0.44, -0.16, 1.34), (0.03, 0.02, 0.06), dark, root)
    box("threshold", (0, -0.16, 0.05), (0.68, 0.03, 0.03), glow, root)


def baby_bundle():
    root = empty("babyBundle", (0, 0, 0))
    blanket = m("#e8d8c4", 0.8, bump=0.2, bs=10)
    skin = m("#e8b08a", 0.55)
    pink = m("#d88a8a", 0.6)
    shadow = m("#b49b7f", 0.8)
    ball("bundle", (0, 0, 0.40), (0.52, 0.30, 0.38), blanket, root)
    ball("shoulder", (0, 0.02, 0.62), (0.34, 0.24, 0.20), blanket, root)
    ball("head", (0, -0.24, 0.66), (0.20, 0.16, 0.20), skin, root)
    ball("cap", (0, -0.18, 0.80), (0.22, 0.18, 0.11), pink, root)
    for s in (-1, 1):
        tube("eye", [Vector((s * 0.06 - 0.035, -0.36, 0.67)), Vector((s * 0.06, -0.38, 0.645)),
                     Vector((s * 0.06 + 0.035, -0.36, 0.67))], [0.008, 0.011, 0.008], shadow, root, res=1)
    for i in range(3):
        tube("fold", [Vector((-0.38 + i * 0.28, -0.30, 0.20)), Vector((-0.24 + i * 0.28, -0.32, 0.38)),
                      Vector((-0.10 + i * 0.28, -0.30, 0.52))], [0.02, 0.03, 0.02], shadow, root)


def suitcase():
    root = empty("suitcase", (0, 0, 0))
    leather = m("#5a3a24", 0.55, bump=0.25, bs=8)
    dark = m("#2a1a10", 0.7)
    brass = m("#a8803f", 0.28, metallic=0.85)
    box("case", (0, 0, 0.42), (0.55, 0.24, 0.40), leather, root)
    box("lid", (0, 0, 0.74), (0.56, 0.25, 0.10), leather, root)
    for x in (-0.30, 0.30):
        box("strap", (x, 0, 0.55), (0.05, 0.26, 0.55), dark, root)
        box("buckle", (x, -0.27, 0.55), (0.07, 0.02, 0.07), brass, root)
    tube("handle", [Vector((-0.12, 0, 0.86)), Vector((0, 0, 0.98)), Vector((0.12, 0, 0.86))],
         [0.035, 0.035, 0.035], dark, root)
    box("label", (0.18, -0.25, 0.30), (0.10, 0.01, 0.06), m("#d8c8a8", 0.7), root)


TARGETS = {
    "horse": lambda: prop("horse", 900, 560, 3.2, (0, 0, 0.9), horse),
    "toyTrain": lambda: prop("toyTrain", 420, 280, 2.0, (0, 0, 0.45), toy_train),
    "redGlove": lambda: prop("redGlove", 320, 280, 1.8, (0, 0, 0.55), red_glove),
    "closedDoor": lambda: prop("closedDoor", 420, 700, 4.0, (0, 0, 1.7), closed_door),
    "babyBundle": lambda: prop("babyBundle", 320, 280, 1.8, (0, 0, 0.45), baby_bundle),
    "suitcase": lambda: prop("suitcase", 420, 300, 2.0, (0, 0, 0.5), suitcase)
}


def main(args=None):
    args = list(args or [])
    names = list(TARGETS) if not args or args[0] == "all" else args
    for name in names:
        TARGETS[name]()


if __name__ == "__main__":
    main(sys.argv[1:])
