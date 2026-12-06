#!/usr/bin/env python3
"""
RPG ADVENTURE: REALM QUEST - Blender asset bakery.

Builds the art used by games/rpg-game:
  * three top-down zone paintings (Emerald Grove, Sunlit Dunes, Ancient Crypt)
  * 3/4-view sprites for the hero, six enemy kinds and three NPCs

The script works in the live Blender scene without resetting it: everything it
creates lives in an "RPG_ASSETS" collection that is cleared between renders,
and the scene render settings, camera and world are restored afterwards.

Usage (inside Blender):
    exec(open("tools/blender/rpg_game_assets.py").read())
    main()                         # everything
    main(["grove", "dunes"])       # selected targets
    main(["player", "slime"])
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "rpg-game")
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
        node.inputs["Distance"].default_value = 0.06
        nt.links.new(coord.outputs["Object"], tex.inputs["Vector"])
        nt.links.new(tex.outputs[0], node.inputs["Height"])
        nt.links.new(node.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def m(color, rough=0.6, emit=None, strength=0.0, metallic=0.0, bump=0.0, bs=8.0):
    """Cached material keyed by every parameter."""
    key = "rpg|%s|%.2f|%s|%.1f|%.2f|%.2f|%.1f" % (color, rough, emit or "-", strength, metallic, bump, bs)
    return mat(key, color, rough, emit, strength, bump, bs, metallic)


def flat(color, strength=1.0):
    key = "rpgflat|%s|%.1f" % (color, strength)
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


# ───────────────────────── collection & helpers ─────────────────────────

def setup_collection():
    global COL
    COL = bpy.data.collections.get("RPG_ASSETS")
    if COL is None:
        COL = bpy.data.collections.new("RPG_ASSETS")
        bpy.context.scene.collection.children.link(COL)
    for ob in list(COL.objects):
        bpy.data.objects.remove(ob, do_unlink=True)


def link(obj, parent=None):
    COL.objects.link(obj)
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


def from_bmesh(name, bm, material, parent=None, smooth=True):
    me = bpy.data.meshes.new("rpg_" + name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me), parent)


def ball(name, loc, scale, material, parent=None, sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    s = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ Matrix.Diagonal((*s, 1.0)), verts=bm.verts)
    return from_bmesh(name, bm, material, parent)


def box(name, loc, scale, material, parent=None, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    mtx = mtx @ Matrix.Diagonal((*scale, 1.0))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return from_bmesh(name, bm, material, parent, smooth=False)


def cone(name, loc, r1, r2, depth, material, parent=None, segments=24, scale=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    mtx = Matrix.Translation(loc)
    if scale:
        mtx = mtx @ Matrix.Diagonal((*scale, 1.0))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return from_bmesh(name, bm, material, parent)


def tube(name, points, radii, material, parent=None, res=3):
    cu = bpy.data.curves.new("rpg_" + name, "CURVE")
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


def G(px, py, z=0.0):
    """Game pixel coordinates -> Blender (world is 820x560, y grows downwards)."""
    return Vector((px / 100.0, (560 - py) / 100.0, z))


# ───────────────────────── stage ─────────────────────────

class Stage:
    """Save the live scene settings, render, then put everything back."""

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

    def begin(self, width, height, center, scale, transparent=True, samples=24, topdown=False,
              ambient="#151a2e", ambient_strength=0.35):
        sc = self.sc
        try:
            sc.render.engine = "BLENDER_EEVEE"
        except TypeError:
            pass  # keep whatever engine this Blender build offers
        sc.render.resolution_x, sc.render.resolution_y = width, height
        sc.render.resolution_percentage = 100
        sc.render.film_transparent = transparent
        sc.eevee.taa_render_samples = samples
        sc.view_settings.view_transform = "Standard"
        # The person's scene stays untouched: hide it for the render, restore later.
        self.hidden = [(ob, ob.hide_render) for ob in sc.objects]
        for ob, _ in self.hidden:
            ob.hide_render = True
        world = bpy.data.worlds.new("rpg_world")
        sc.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = srgb(ambient)
        bg.inputs["Strength"].default_value = ambient_strength
        cam = bpy.data.cameras.new("rpg_cam")
        cam.type = "ORTHO"
        cam.ortho_scale = scale
        co = link(bpy.data.objects.new("rpg_cam", cam))
        if topdown:
            co.location = (center.x, center.y, 12.0)
            co.rotation_euler = (0.0, 0.0, 0.0)
        else:
            co.location = center + Vector((0.0, -7.0, 5.0))
            co.rotation_euler = (center - co.location).to_track_quat("-Z", "Y").to_euler()
        sc.camera = co
        if topdown:
            sun((0.35, -0.45, -1.0), "#ffe9c4", 4.2)
            sun((-0.5, 0.4, -0.6), "#6a7cff", 1.4)
        else:
            sun((0.5, 1.0, -0.7), "#fff2e0", 3.0)
            sun((-0.8, -0.4, -0.4), "#5aa9ff", 2.4)
            sun((0.2, 0.5, 0.8), "#ff9a4a", 0.7)

    def render(self, path, quality=88):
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
        setup_collection()  # drop the camera/lights we made
        purge()


def sun(direction, color, energy):
    light = bpy.data.lights.new("rpg_sun", "SUN")
    light.energy = energy
    light.color = srgb(color)[:3]
    light.angle = 0.25
    o = link(bpy.data.objects.new("rpg_sun", light))
    o.rotation_euler = Vector(direction).normalized().to_track_quat("-Z", "Y").to_euler()


def purge():
    """Drop only the data this script made (everything is prefixed with rpg)."""
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras,
                  bpy.data.lights, bpy.data.worlds):
        for b in list(block):
            if b.users == 0 and b.name.startswith("rpg"):
                block.remove(b)


# ───────────────────────── characters ─────────────────────────

def eye_pair(parent, z, dx=0.075, y=-0.178, r=(0.028, 0.012, 0.032), color="#1a1020",
             emit=None, strength=0.0, rough=0.3):
    material = flat(color) if not emit else m(color, rough, emit=emit, strength=strength)
    for s in (-1, 1):
        ball("eye", (s * dx, y, z), r, material, parent, sub=2)


def humanoid(root, skin, cloth, accent, *, hood=False, helm=False, hat=None, beard=None,
             staff=False, sword=False, shield=False, cape=False, boots=None, eye="#1a1020",
             eye_glow=None, sack=False, scroll=False, dagger=False, robe=False):
    """Generic RPG townsfolk / hero. All measurements in Blender units, feet at z=0."""
    body = empty("body", (0, 0, 0), root)
    accent_hex = accent
    boot = m(boots or accent_hex, 0.55)
    skin, cloth, accent = m(skin, 0.6), m(cloth, 0.6), m(accent_hex, 0.45, metallic=0.35)

    if not robe:
        for s in (-1, 1):
            tube("leg", [Vector((s * 0.13, 0, 0.62)), Vector((s * 0.15, -0.02, 0.32)),
                         Vector((s * 0.16, -0.03, 0.07))], [0.085, 0.075, 0.065], cloth, body)
            ball("boot", (s * 0.16, -0.06, 0.05), (0.10, 0.14, 0.055), boot, body, sub=2)
    else:
        cone("robe", (0, 0.02, 0.44), 0.13, 0.42, 0.86, cloth, body, scale=(1.0, 0.8, 1.0))
        ball("robe_hem", (0, 0.02, 0.06), (0.40, 0.32, 0.05), accent, body, sub=2)

    ball("torso", (0, 0, 0.95), (0.30, 0.20, 0.36), cloth, body)
    ball("belt", (0, 0, 0.69), (0.29, 0.20, 0.05), accent, body)

    for s in (-1, 1):
        sh = Vector((s * 0.27, 0, 1.14))
        el = Vector((s * 0.34, -0.02, 0.92))
        hand = Vector((s * 0.33, -0.07, 0.72))
        tube("arm", [sh, el, hand], [0.07, 0.06, 0.05], cloth, body)
        ball("hand", hand, 0.055, skin, body, sub=2)

    ball("neck", (0, 0, 1.26), (0.07, 0.07, 0.07), skin, body)
    ball("head", (0, 0, 1.43), (0.20, 0.19, 0.23), skin, body)
    eye_pair(body, 1.46)

    if hood:
        ball("hood", (0, 0.02, 1.45), (0.255, 0.245, 0.29), cloth, body)
        ball("hood_face", (0, -0.175, 1.43), (0.155, 0.06, 0.175), flat("#0a0a16"), body, sub=3)
        eye_pair(body, 1.455, dx=0.07, y=-0.235, r=(0.03, 0.012, 0.036),
                 color="#c9fbff", emit="#9be7ff", strength=3.0)
    if helm:
        ball("helm", (0, 0, 1.53), (0.225, 0.215, 0.18), m("#c9d7e6", 0.3, metallic=0.8), body)
        box("helm_brow", (0, -0.165, 1.50), (0.19, 0.05, 0.045), m("#9fb2c8", 0.35, metallic=0.7), body)
        tube("plume", [Vector((0, 0.02, 1.62)), Vector((0, 0.16, 1.78)), Vector((0, 0.07, 1.88))],
             [0.07, 0.05, 0.01], m("#e33d50", 0.5), body)
    if hat:
        kind = hat
        if kind == "round":
            cone("hat_brim", (0, 0, 1.63), 0.30, 0.30, 0.025, m("#2f2438", 0.6), body)
            ball("hat_crown", (0, 0, 1.70), (0.19, 0.18, 0.12), m("#2f2438", 0.6), body)
        elif kind == "wide":
            cone("hat_brim", (0, 0, 1.63), 0.36, 0.34, 0.022, m("#6b5232", 0.7), body)
            cone("hat_crown", (0, 0, 1.72), 0.19, 0.15, 0.14, m("#6b5232", 0.7), body)
        elif kind == "wizard":
            cone("hat_brim", (0, 0, 1.63), 0.31, 0.31, 0.02, m("#263a63", 0.6), body)
            cone("hat_crown", (0, 0.02, 1.82), 0.19, 0.03, 0.36, m("#263a63", 0.6), body)
    if beard:
        cone("beard", (0, -0.11, 1.18), 0.03, 0.135, 0.34, m(beard, 0.85), body)

    if cape:
        cone("cape", (0, 0.15, 0.88), 0.48, 0.20, 0.95, m("#16283c", 0.8), body, scale=(1.0, 0.32, 1.0))

    if staff:
        wood = m("#5a4026", 0.8)
        tube("staff", [Vector((0.34, -0.09, 0.72)), Vector((0.37, -0.08, 0.30)), Vector((0.40, -0.06, 0.02))],
             [0.028, 0.03, 0.032], wood, body)
        ball("staff_orb", (0.34, -0.09, 1.52), 0.09, m(accent_hex, 0.2, emit=accent_hex, strength=2.4), body)
        tube("staff_hold", [Vector((0.34, -0.09, 0.72)), Vector((0.36, -0.09, 1.44))],
             [0.024, 0.024], wood, body)
    if sword:
        hand = Vector((0.33, -0.07, 0.72))
        tube("sword", [hand + Vector((0, -0.02, 0.04)), hand + Vector((0.07, -0.07, 0.40)),
                       hand + Vector((0.09, -0.08, 0.62))], [0.022, 0.035, 0.008],
             m("#dfe9f5", 0.25, metallic=0.9), body)
        box("guard", hand + Vector((0.02, -0.05, 0.09)), (0.11, 0.03, 0.022),
            m("#ffd166", 0.3, metallic=0.7), body)
    if dagger:
        hand = Vector((0.33, -0.07, 0.72))
        tube("dagger", [hand, hand + Vector((0.12, -0.06, 0.20))], [0.03, 0.006],
             m("#c9d7e6", 0.3, metallic=0.8), body)
    if shield:
        hand = Vector((-0.33, -0.07, 0.72))
        ball("shield", hand + Vector((-0.05, -0.10, 0.16)), (0.045, 0.24, 0.30),
             m("#2b5b8a", 0.4, metallic=0.3), body)
        ball("shield_boss", hand + Vector((-0.09, -0.13, 0.16)), (0.03, 0.09, 0.11),
             m("#ffd166", 0.25, metallic=0.8), body)
    if sack:
        ball("sack", (-0.46, 0.05, 0.55), (0.16, 0.13, 0.19), m("#7a5a36", 0.8), body)
        tube("sack_tie", [Vector((-0.40, 0.04, 0.72)), Vector((-0.46, 0.05, 0.66))],
             [0.03, 0.02], m("#3a2a18", 0.8), body)
    if scroll:
        box("scroll", (-0.38, -0.12, 0.80), (0.022, 0.12, 0.07), m("#e8dcc0", 0.7), body,
            rot=Matrix.Rotation(math.radians(20), 4, "X"))
    return body


def slime():
    root = empty("slime", (0, 0, 0))
    green = m("#5ef0a8", 0.35, emit="#1f5a3c", strength=0.35)
    dark = m("#2f8a63", 0.45)
    ball("slime_body", (0, 0, 0.30), (0.48, 0.40, 0.30), green, root)
    ball("slime_drip", (0.34, 0.06, 0.12), (0.16, 0.13, 0.09), green, root, sub=2)
    ball("slime_drip2", (-0.30, 0.10, 0.10), (0.13, 0.11, 0.07), green, root, sub=2)
    ball("slime_gloss", (-0.12, -0.10, 0.50), (0.14, 0.08, 0.08), flat("#c8ffe4", 1.4), root, sub=2)
    for s in (-1, 1):
        ball("s_eye", (s * 0.13, -0.35, 0.40), (0.075, 0.04, 0.07), flat("#eafff5"), root, sub=2)
        ball("s_pupil", (s * 0.13, -0.39, 0.39), (0.03, 0.015, 0.045), flat("#072014"), root, sub=2)
    tube("s_mouth", [Vector((-0.07, -0.375, 0.27)), Vector((0, -0.395, 0.24)), Vector((0.07, -0.375, 0.27))],
         [0.012, 0.016, 0.012], dark, root)
    return root


def boar():
    root = empty("boar", (0, 0, 0))
    fur = m("#b85f33", 0.65, bump=0.35, bs=14)
    dark = m("#7a3a20", 0.7)
    tusk = m("#e8dcc0", 0.35)
    pink = m("#d98a86", 0.5)
    ball("boar_body", (0, 0.02, 0.48), (0.50, 0.32, 0.30), fur, root)
    ball("boar_back", (0, 0.20, 0.55), (0.36, 0.24, 0.24), dark, root, sub=2)
    ball("boar_head", (0, -0.40, 0.48), (0.26, 0.24, 0.22), fur, root)
    ball("boar_snout", (0, -0.60, 0.42), (0.13, 0.12, 0.10), pink, root, sub=2)
    for s in (-1, 1):
        ball("boar_nostril", (s * 0.05, -0.70, 0.42), (0.025, 0.012, 0.025), flat("#3a1414"), root, sub=2)
        cone("boar_ear", (s * 0.22, -0.34, 0.70), 0.09, 0.01, 0.16, dark, root, segments=10)
        tube("boar_tusk", [Vector((s * 0.10, -0.60, 0.36)), Vector((s * 0.16, -0.68, 0.46)),
                           Vector((s * 0.12, -0.66, 0.56))], [0.045, 0.03, 0.006], tusk, root)
        ball("boar_eye", (s * 0.15, -0.55, 0.56), (0.03, 0.015, 0.03), flat("#1a0a08"), root, sub=2)
        for dx in (-0.22, 0.18):
            tube("boar_leg", [Vector((s * 0.18 + dx, 0.02, 0.32)), Vector((s * 0.20 + dx, -0.02, 0.06))],
                 [0.07, 0.055], dark, root)
    return root


def scorpion():
    root = empty("scorpion", (0, 0, 0))
    shell = m("#ffd166", 0.35, metallic=0.15)
    dark = m("#a8781f", 0.45)
    clawm = m("#e8b84a", 0.35)
    for i, (y, z, r) in enumerate(((0.12, 0.26, 0.20), (0.30, 0.28, 0.18), (0.46, 0.30, 0.15))):
        ball("sc_body%d" % i, (0, y, z), (r, r * 1.1, r * 0.7), shell, root, sub=2)
    ball("sc_head", (0, -0.14, 0.26), (0.20, 0.18, 0.15), dark, root, sub=2)
    for s in (-1, 1):
        ball("sc_eye", (s * 0.08, -0.30, 0.32), (0.025, 0.012, 0.025), flat("#2a1200"), root, sub=2)
        tube("sc_arm", [Vector((s * 0.16, -0.16, 0.28)), Vector((s * 0.34, -0.34, 0.30)),
                        Vector((s * 0.30, -0.52, 0.32))], [0.06, 0.055, 0.05], shell, root)
        ball("sc_claw", (s * 0.31, -0.58, 0.33), (0.09, 0.13, 0.06), clawm, root, sub=2)
        cone("sc_pincer", (s * 0.36, -0.66, 0.33), 0.05, 0.005, 0.14, dark, root, segments=10)
        for k in range(3):
            tube("sc_leg", [Vector((s * 0.15, 0.05 + k * 0.13, 0.22)),
                            Vector((s * 0.32, 0.02 + k * 0.15, 0.10))],
                 [0.035, 0.02], dark, root)
    tail = [Vector((0, 0.50, 0.34)), Vector((0, 0.66, 0.52)), Vector((0, 0.64, 0.74)), Vector((0, 0.48, 0.88))]
    tube("sc_tail", tail, [0.12, 0.10, 0.075, 0.05], shell, root)
    cone("sc_stinger", (0, 0.42, 0.90), 0.05, 0.005, 0.16, dark, root, segments=10)
    return root


def wraith():
    root = empty("wraith", (0, 0, 0.15))
    ghost = m("#9be7ff", 0.5, emit="#3a7a99", strength=0.5)
    dark = m("#203a4a", 0.6)
    ball("wr_hood", (0, 0.02, 1.02), (0.30, 0.27, 0.34), ghost, root)
    ball("wr_face", (0, -0.22, 1.00), (0.17, 0.06, 0.20), flat("#061018"), root, sub=3)
    eye_pair(root, 1.03, dx=0.07, y=-0.285, r=(0.032, 0.012, 0.04),
             color="#d8fbff", emit="#9be7ff", strength=4.0)
    cone("wr_robe", (0, 0.05, 0.50), 0.10, 0.44, 0.95, ghost, root, scale=(1.0, 0.75, 1.0))
    for i in range(5):
        a = -0.5 + i * 0.25
        x = math.sin(a) * 0.34
        tube("wr_tatter", [Vector((x, 0.12, 0.30)), Vector((x * 1.2, 0.10, 0.02 - (i % 2) * 0.1))],
             [0.09, 0.01], ghost, root)
    for s in (-1, 1):
        tube("wr_arm", [Vector((s * 0.26, 0, 0.92)), Vector((s * 0.42, -0.10, 0.72)),
                        Vector((s * 0.40, -0.18, 0.52))], [0.07, 0.05, 0.03], ghost, root)
    return root


def sentry():
    root = empty("sentry", (0, 0, 0))
    stone = m("#6b5a92", 0.85, bump=0.4, bs=5)
    light = m("#9c86c9", 0.75, bump=0.3, bs=6)
    core = m("#b28dff", 0.2, emit="#b28dff", strength=3.0)
    for s in (-1, 1):
        box("sen_leg", (s * 0.18, 0, 0.25), (0.12, 0.14, 0.25), stone, root)
        box("sen_foot", (s * 0.18, -0.05, 0.05), (0.14, 0.18, 0.06), light, root)
    box("sen_hip", (0, 0, 0.52), (0.28, 0.18, 0.12), light, root)
    box("sen_torso", (0, 0, 0.86), (0.34, 0.24, 0.34), stone, root)
    box("sen_chest", (0, -0.22, 0.90), (0.20, 0.06, 0.20), light, root)
    ball("sen_core", (0, -0.28, 0.90), (0.10, 0.05, 0.10), core, root)
    box("sen_shoulder_l", (-0.42, 0, 1.12), (0.14, 0.16, 0.14), light, root)
    box("sen_shoulder_r", (0.42, 0, 1.12), (0.14, 0.16, 0.14), light, root)
    box("sen_head", (0, 0, 1.34), (0.16, 0.16, 0.14), stone, root)
    box("sen_eye", (0, -0.16, 1.35), (0.10, 0.02, 0.035), core, root)
    for s in (-1, 1):
        tube("sen_arm", [Vector((s * 0.42, 0, 1.12)), Vector((s * 0.52, -0.04, 0.82)),
                         Vector((s * 0.50, -0.10, 0.55))], [0.10, 0.09, 0.08], stone, root)
        box("sen_fist", (s * 0.50, -0.12, 0.46), (0.12, 0.12, 0.12), light, root)
    return root


# ───────────────────────── zone backdrops ─────────────────────────

def tree(x, y, rng, leaves):
    """Top-down tree: dark canopy base, mid mass, then a highlight towards the key light."""
    r = rng.uniform(0.32, 0.60)
    ball("tree_shadow", G(x + 13, y + 15, 0.03), (r * 1.05, r * 0.88, 0.004), flat("#08140e"), sub=2)
    tube("trunk", [G(x, y, 0.04), G(x, y, 0.25)], [0.035, 0.045], m("#3a2a1a", 0.8))
    dark, mid, light = leaves
    ball("canopy_lo", G(x, y, 0.20), (r, r, r * 0.5), m(dark, 0.8, bump=0.3, bs=6), sub=3)
    for i in range(3):
        off = Vector((rng.uniform(-0.14, 0.14), rng.uniform(-0.14, 0.14), 0.16 + i * 0.07))
        ball("canopy_mid", G(x, y, 0.20) + off, (r * 0.78, r * 0.78, r * 0.4), m(mid, 0.75, bump=0.3, bs=6), sub=2)
    ball("canopy_hi", G(x - r * 22, y - r * 20, 0.46), (r * 0.52, r * 0.46, r * 0.28), m(light, 0.7), sub=2)


def rock(x, y, rng, color="#6b6f80", size=1.0):
    r = rng.uniform(0.10, 0.26) * size
    ball("rock_shadow", G(x + 6, y + 8, 0.03), (r * 1.2, r * 0.8, 0.004), flat("#040806"), sub=2)
    ball("rock", G(x, y, 0.06), (r, r * 0.8, r * 0.55), m(color, 0.85, bump=0.5, bs=5), sub=2)


def path(points, rng, width=0.40, color="#5a4a30"):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 9))
        for i in range(n + 1):
            t = i / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            rr = width * rng.uniform(0.8, 1.15)
            ball("path", G(x + rng.uniform(-4, 4), y + rng.uniform(-4, 4), 0.02),
                 (rr, rr * 0.75, 0.004), m(color, 0.9, bump=0.4, bs=8), sub=2)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = int(math.hypot(x1 - x0, y1 - y0) / 14)
        for i in range(n):
            t = i / n
            x = x0 + (x1 - x0) * t + rng.uniform(-width * 110, width * 110)
            y = y0 + (y1 - y0) * t + rng.uniform(-width * 90, width * 90)
            ball("pebble", G(x, y, 0.03), (rng.uniform(.03, .06), rng.uniform(.02, .04), .004),
                 m("#7a6a48", 0.9), sub=1)


KEEP = ((410, 300, 90), (180, 130, 55), (620, 150, 55), (700, 470, 55), (110, 490, 55), (690, 150, 55))


def clear_of(x, y):
    return all(math.hypot(x - kx, y - ky) > kr for kx, ky, kr in KEEP)


def grove(rng):
    ball("ground", G(410, 280, 0.0), (4.1, 2.8, 0.01), m("#1b4a36", 0.9, bump=0.35, bs=3), sub=2)
    for _ in range(110):
        x, y = rng.uniform(0, 820), rng.uniform(0, 560)
        col = rng.choice(("#15402f", "#266b4d", "#2f7a57", "#0f3227"))
        ball("grass", G(x, y, 0.012), (rng.uniform(0.18, 0.7), rng.uniform(0.12, 0.5), 0.003),
             m(col, 0.95), sub=2)
    path([(410, 300), (520, 350), (610, 415), (700, 470)], rng, 0.38, "#6b5636")
    path([(410, 300), (310, 260), (230, 200), (180, 140)], rng, 0.32, "#6b5636")
    # pond
    ball("pond_rim", G(245, 415, 0.015), (1.05, 0.62, 0.004), m("#24503c", 0.9), sub=2)
    ball("pond", G(245, 415, 0.02), (0.92, 0.52, 0.004), m("#2a7fa0", 0.18), sub=2)
    ball("pond_hl", G(225, 405, 0.025), (0.50, 0.20, 0.003), flat("#5fc4dd", 1.2), sub=2)
    for _ in range(6):
        ball("lily", G(rng.uniform(180, 310), rng.uniform(360, 465), 0.03),
             (0.06, 0.05, 0.004), m("#3a8a4a", 0.6), sub=2)
    leaves = (("#1d5c40", "#2f8a5e", "#4fbf87"), ("#18503a", "#2a7d56", "#45ad78"),
              ("#246b4c", "#38996a", "#63cc94"))
    for _ in range(26):
        x, y = rng.uniform(30, 790), rng.uniform(40, 530)
        if math.hypot(x - 245, y - 415) < 140 or not clear_of(x, y):
            continue
        tree(x, y, rng, rng.choice(leaves))
    for _ in range(30):
        rock(rng.uniform(20, 800), rng.uniform(30, 540), rng, "#5b6470", 0.9)
    for _ in range(160):
        x, y = rng.uniform(10, 810), rng.uniform(10, 550)
        ball("flower", G(x, y, 0.04), (0.035, 0.035, 0.012),
             m(rng.choice(("#ffd166", "#ff8fb1", "#c7b3ff", "#9be7ff")), 0.5), sub=1)
    for _ in range(18):
        x, y = rng.uniform(20, 800), rng.uniform(20, 540)
        ball("mushroom", G(x, y, 0.04), (0.05, 0.05, 0.015), m("#d96a6a", 0.6), sub=1)
    for _ in range(22):
        x, y = rng.uniform(20, 800), rng.uniform(20, 540)
        ball("firefly", G(x, y, rng.uniform(0.3, 0.8)), (0.02, 0.02, 0.02),
             m("#d8ff9a", 0.2, emit="#d8ff9a", strength=3.0), sub=1)


def palm(x, y, rng):
    ball("palm_shadow", G(x + 12, y + 13, 0.03), (0.5, 0.4, 0.004), flat("#140e05"), sub=2)
    for i in range(8):
        a = i / 8 * TAU + rng.uniform(-0.18, 0.18)
        length = rng.uniform(28, 52)
        tube("frond", [G(x, y, 0.08), G(x + math.cos(a) * length, y + math.sin(a) * length, 0.12)],
             [0.055, 0.008], m(rng.choice(("#3f7a45", "#4d8f4f", "#356838")), 0.7))
    ball("palm_top", G(x, y, 0.06), (0.09, 0.09, 0.05), m("#8a6a2a", 0.8), sub=2)


def dunes(rng):
    ball("ground", G(410, 280, 0.0), (4.1, 2.8, 0.01), m("#4a3618", 0.92, bump=0.45, bs=3), sub=2)
    for _ in range(120):
        x, y = rng.uniform(0, 820), rng.uniform(0, 560)
        col = rng.choice(("#5a421c", "#3a2a12", "#66491f", "#2f2210"))
        ball("sand_patch", G(x, y, 0.012), (rng.uniform(0.2, 0.8), rng.uniform(0.15, 0.6), 0.003),
             m(col, 0.95), sub=2)
    path([(410, 300), (250, 380), (150, 450), (110, 490)], rng, 0.36, "#8a6a34")
    path([(410, 300), (520, 250), (610, 200), (690, 150)], rng, 0.36, "#8a6a34")
    for _ in range(46):
        x, y = rng.uniform(0, 820), rng.uniform(0, 560)
        pts = [G(x + i * 9, y + math.sin(i * 0.8) * 7, 0.02) for i in range(7)]
        tube("ripple", pts, [0.012] * len(pts), m("#8f7138", 0.9), res=1)
    for _ in range(10):
        palm(rng.uniform(40, 780), rng.uniform(40, 520), rng)
    for _ in range(14):
        x, y = rng.uniform(40, 780), rng.uniform(40, 520)
        ball("cactus_top", G(x, y, 0.08), (0.07, 0.07, 0.05), m("#3f8a4a", 0.7), sub=2)
        for s in (-1, 1):
            ball("cactus_arm", G(x + s * 14, y, 0.07), (0.045, 0.045, 0.035), m("#3f8a4a", 0.7), sub=2)
    for _ in range(34):
        rock(rng.uniform(20, 800), rng.uniform(30, 540), rng, "#9a6a44", 1.1)
    for _ in range(12):
        x, y = rng.uniform(40, 760), rng.uniform(40, 500)
        for k in range(3):
            ball("bone", G(x + k * 14, y + math.sin(k) * 5, 0.03), (0.06, 0.02, 0.012),
                 m("#e8dcc0", 0.6), sub=1)
    for _ in range(16):
        x, y = rng.uniform(20, 800), rng.uniform(20, 540)
        ball("skull", G(x, y, 0.03), (0.07, 0.06, 0.025), m("#e8dcc0", 0.6), sub=2)


def crypt(rng):
    ball("ground", G(410, 280, 0.0), (4.1, 2.8, 0.01), m("#141126", 0.9, bump=0.4, bs=4), sub=2)
    for row in range(14):
        for col in range(14):
            x, y = 18 + col * 60 + (row % 2) * 30, 18 + row * 40
            if x > 800 or y > 550:
                continue
            w, h = 54, 34
            colr = rng.choice(("#232048", "#2a2650", "#1d1a3c", "#302a5a"))
            box("flag", G(x + w / 2, y + h / 2, 0.012), (w / 2 / 100, h / 2 / 100, 0.004),
                m(colr, 0.9, bump=0.3, bs=8))
    for _ in range(40):
        x, y = rng.uniform(10, 810), rng.uniform(10, 550)
        pts = [G(x + math.sin(i) * 6, y + i * 8, 0.02) for i in range(4)]
        tube("crack", pts, [0.008] * 4, flat("#07050f"), res=1)
    def pillar(x, y):
        ball("pil_shadow", G(x + 12, y + 14, 0.02), (0.38, 0.30, 0.004), flat("#04030a"), sub=2)
        tube("pillar", [G(x, y, 0.02), G(x, y, 1.0)], [0.30, 0.26], m("#2a2748", 0.75, bump=0.4, bs=6))
        box("capital", G(x, y, 1.02), (0.30, 0.30, 0.06), m("#3a3660", 0.7))
    for x, y in ((70, 80), (70, 280), (70, 480), (750, 80), (750, 280), (750, 480)):
        pillar(x, y)
    for _ in range(16):
        x, y = rng.uniform(120, 700), rng.uniform(50, 510)
        ball("tomb", G(x, y, 0.04), (rng.uniform(0.25, 0.5), rng.uniform(0.18, 0.3), 0.03),
             m("#2c2848", 0.8), sub=2)
        box("tomb_top", G(x, y, 0.05), (0.20, 0.12, 0.02), m("#3a3660", 0.75))
    for _ in range(14):
        x, y = rng.uniform(60, 760), rng.uniform(40, 520)
        ball("candle", G(x, y, 0.06), (0.035, 0.035, 0.06), m("#d8ccb0", 0.6), sub=2)
        ball("flame", G(x, y, 0.13), (0.02, 0.02, 0.045), m("#ffb45a", 0.2, emit="#ffb45a", strength=4.0), sub=2)
        ball("candle_glow", G(x, y, 0.025), (0.30, 0.30, 0.003), flat("#3a2410", 1.0), sub=2)
    for cx, cy, r in ((410, 280, 0.9), (200, 380, 0.55), (620, 160, 0.5)):
        pts = [G(cx + math.cos(a) * r * 100, cy + math.sin(a) * r * 100, 0.03)
               for a in [i / 28 * TAU for i in range(29)]]
        tube("rune_circle", pts, [0.012] * len(pts), m("#b28dff", 0.3, emit="#7a4dff", strength=2.2), res=1)
    for bx, by in ((170, 110), (660, 420), (660, 110)):
        ball("brazier_pool", G(bx, by, 0.025), (0.55, 0.45, 0.003), flat("#3a2410", 1.0), sub=2)
        tube("brazier", [G(bx, by, 0.02), G(bx, by, 0.16)], [0.10, 0.13], m("#2a2748", 0.7))
        ball("brazier_fire", G(bx, by, 0.22), (0.11, 0.11, 0.14),
             m("#ffb45a", 0.2, emit="#ff9a3d", strength=6.0), sub=2)
    for _ in range(20):
        x, y = rng.uniform(80, 740), rng.uniform(40, 520)
        for k in range(2):
            ball("bone", G(x + k * 12, y, 0.035), (0.05, 0.018, 0.012), m("#b8ae94", 0.7), sub=1)
    for _ in range(28):
        rock(rng.uniform(20, 800), rng.uniform(20, 550), rng, "#3a3660", 0.7)


# ───────────────────────── targets ─────────────────────────

BACKDROP_SIZE = (1230, 840)  # 1.5x the 820x560 world: crisp at DPR 2


def backdrop(name, painter, seed):
    st = Stage()
    try:
        st.begin(*BACKDROP_SIZE, center=G(410, 280), scale=8.2, transparent=False,
                 samples=20, topdown=True, ambient="#1a1630", ambient_strength=0.55)
        painter(random.Random(seed))
        st.render(os.path.join(OUT, "bg-%s.webp" % name), quality=84)
    finally:
        st.restore()


def sprite(name, builder, size=256, scale=3.0, center_z=0.9):
    st = Stage()
    try:
        st.begin(size, size, Vector((0, 0, center_z)), scale, transparent=True, samples=32)
        builder()
        st.render(os.path.join(OUT, "%s.webp" % name), quality=90)
    finally:
        st.restore()


def player_sprite():
    root = empty("player", (0, 0, 0))
    humanoid(root, "#e8b08a", "#1f4b6e", "#ffd166",
             helm=True, sword=True, shield=True, cape=True, boots="#d9e6f2")


def npc_elder():
    root = empty("npc_elder", (0, 0, 0))
    humanoid(root, "#d8a878", "#2f6b4f", "#c9a84a",
             beard="#e8e2d8", staff=True, robe=True)


def npc_merchant():
    root = empty("npc_merchant", (0, 0, 0))
    humanoid(root, "#e0a878", "#7a2f3f", "#ffd166", hat="round", sack=True)


def npc_cartographer():
    root = empty("npc_cartographer", (0, 0, 0))
    humanoid(root, "#e8b08a", "#355a8a", "#c9a86a", hat="wide", scroll=True)


def bandit():
    root = empty("bandit", (0, 0, 0))
    humanoid(root, "#c98a64", "#5a2b22", "#ff8d5f",
             hood=True, dagger=True, boots="#2a1a14")


def player_icon():
    """A simple hero bust used if a UI icon is ever needed."""
    root = empty("icon", (0, 0, 0))
    humanoid(root, "#e8b08a", "#1f4b6e", "#ffd166", helm=True, sword=True, shield=True)


TARGETS = {
    "grove": lambda: backdrop("grove", grove, 11),
    "dunes": lambda: backdrop("dunes", dunes, 23),
    "crypt": lambda: backdrop("crypt", crypt, 37),
    "player": player_sprite,
    "slime": slime,
    "boar": boar,
    "scorpion": scorpion,
    "bandit": bandit,
    "sentry": sentry,
    "wraith": wraith,
    "npc-elder": npc_elder,
    "npc-merchant": npc_merchant,
    "npc-cartographer": npc_cartographer,
}

SPRITE_TARGETS = {"player", "slime", "boar", "scorpion", "bandit", "sentry", "wraith",
                  "npc-elder", "npc-merchant", "npc-cartographer"}


def main(args=None):
    args = list(args or [])
    if not args:
        args = ["all"]
    names = list(TARGETS) if args[0] == "all" else args
    for name in names:
        fn = TARGETS[name]
        if name in SPRITE_TARGETS:
            fn = (lambda f: lambda: sprite(name, f, size=320 if name == "player" else 256,
                                          scale=3.2 if name == "player" else 3.0))(fn)
        fn()


if __name__ == "__main__":
    main(sys.argv[1:])
