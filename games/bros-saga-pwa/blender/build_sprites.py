"""
TWINSPARK SAGA - 3D-to-2D sprite atlas.

Renders Nib and Tock (the two cogmice) and all 25 enemies with Blender's
Workbench engine (flat materials, no AA, object outline), then packs every
frame into a single transparent PNG atlas plus a JSON frame table.

Run:
    blender --background --factory-startup --python blender/build_sprites.py

Outputs:
    public/art/sprites/atlas.png
    public/art/sprites/atlas.json
    <temp>/bros-sprites-preview/*.png   (contact sheets for inspection)
"""
import bpy
import json
import math
import os
import tempfile

import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "art", "sprites")
PREVIEW_DIR = os.path.join(tempfile.gettempdir(), "bros-sprites-preview")
TMP = tempfile.mkdtemp(prefix="bros-sprites-")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

BRO_W, BRO_H = 20, 28
ENEMY_W, ENEMY_H = 32, 28
CHEST_W, CHEST_H = 32, 16

# ---------------------------------------------------------------------------
# scene / helpers
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.render_aa = "OFF"
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 100
scene.view_settings.view_transform = "Standard"
sh = scene.display.shading
sh.light = "FLAT"
sh.color_type = "MATERIAL"
sh.show_shadows = False
sh.show_cavity = False
sh.show_object_outline = True
sh.object_outline_color = (0.03, 0.04, 0.08)

cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cam_data.type = "ORTHO"
scene.camera = cam


def srgb(hexstr):
    h = hexstr.lstrip("#")
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


def shade_hex(hexstr, factor):
    h = hexstr.lstrip("#")
    v = [max(0, min(255, round(int(h[i:i + 2], 16) * factor))) for i in (0, 2, 4)]
    return "#%02x%02x%02x" % tuple(v)


def luminance(hexstr):
    h = hexstr.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


_mats = {}


def mat(hexstr):
    if hexstr not in _mats:
        m = bpy.data.materials.new(hexstr)
        m.diffuse_color = (*srgb(hexstr), 1)
        _mats[hexstr] = m
    return _mats[hexstr]


def clear():
    for o in list(bpy.data.objects):
        if o is cam:
            continue
        bpy.data.objects.remove(o, do_unlink=True)


def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.2
    scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    o.location = loc
    return o


def attach(o, parent, loc):
    o.parent = parent
    o.location = loc
    return o


def cube(name, loc, size, color, parent=None, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = size
    if rot:
        o.rotation_euler = rot
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def sphere(name, loc, r, color, scale=(1, 1, 1), parent=None, seg=16, ring=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def cyl(name, loc, r, d, color, verts=12, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def cone(name, loc, r1, r2, d, color, verts=12, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def top_z():
    bpy.context.view_layer.update()
    top = 0.0
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        for v in o.bound_box:
            top = max(top, (o.matrix_world @ Vector(v)).z)
    return top


def set_camera(angle_deg, ortho, center_z):
    a = math.radians(angle_deg)
    cam_data.ortho_scale = ortho
    cam.location = (0, -20 * math.cos(a), center_z + 20 * math.sin(a))
    cam.rotation_euler = (math.radians(90) - a, 0, 0)


def render(path, w, h):
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------------------
# brothers
# ---------------------------------------------------------------------------
def build_brother(colors, beard=False):
    root = empty("root")
    cap_edge = shade_hex(colors["cap"], 0.78)
    pocket = shade_hex(colors["overalls"], 0.82)

    leg_l = empty("hip_l", (-0.36, 0, 1.02), root)
    leg_r = empty("hip_r", (0.36, 0, 1.02), root)
    for hip in (leg_l, leg_r):
        cube("leg", (0, 0, -0.4), (0.46, 0.55, 0.8), colors["boots"], hip)
        cube("boot", (0, -0.1, -0.82), (0.56, 0.72, 0.28), shade_hex(colors["boots"], 0.55), hip)

    cube("shirt", (0, 0, 1.72), (1.55, 0.95, 1.2), colors["shirt"], root)
    cube("overalls", (0, -0.03, 1.42), (1.32, 1.0, 0.9), colors["overalls"], root)
    cube("bib", (0, -0.5, 1.72), (0.95, 0.12, 0.62), colors["overalls"], root)
    cube("strap_l", (-0.36, -0.49, 2.08), (0.18, 0.1, 0.55), colors["overalls"], root)
    cube("strap_r", (0.36, -0.49, 2.08), (0.18, 0.1, 0.55), colors["overalls"], root)
    cube("button_l", (-0.36, -0.56, 1.92), (0.14, 0.06, 0.14), "#f4c542", root)
    cube("button_r", (0.36, -0.56, 1.92), (0.14, 0.06, 0.14), "#f4c542", root)
    cube("pocket", (0, -0.56, 1.28), (0.5, 0.06, 0.36), pocket, root)

    arm_l = empty("sh_l", (-0.92, 0, 2.22), root)
    arm_r = empty("sh_r", (0.92, 0, 2.22), root)
    for sh in (arm_l, arm_r):
        cube("sleeve", (0, 0, -0.28), (0.42, 0.62, 0.62), colors["shirt"], sh)
        cube("arm", (0, 0, -0.78), (0.36, 0.5, 0.55), colors["skin"], sh)
        sphere("hand", (0, 0, -1.05), 0.24, colors["skin"], scale=(1, 0.9, 0.9), parent=sh)

    sphere("head", (0, 0, 2.78), 0.92, colors["skin"], scale=(1, 0.92, 0.98), parent=root, seg=20, ring=12)
    sphere("ear_l", (-0.92, 0, 2.78), 0.17, shade_hex(colors["skin"], 0.92), scale=(0.6, 0.9, 1), parent=root)
    sphere("ear_r", (0.92, 0, 2.78), 0.17, shade_hex(colors["skin"], 0.92), scale=(0.6, 0.9, 1), parent=root)
    sphere("nose", (0, -0.9, 2.7), 0.16, shade_hex(colors["skin"], 0.92), scale=(1, 0.8, 0.9), parent=root)
    for x in (-0.3, 0.3):
        cube("eye", (x, -0.86, 2.92), (0.13, 0.1, 0.24), "#20202a", root)
        cube("brow", (x, -0.9, 3.12), (0.26, 0.06, 0.07), "#5a3a20", root)
    cube("mouth", (0, -0.9, 2.48), (0.34, 0.08, 0.1), "#8a4a3a", root)
    if beard:
        cube("moustache", (0, -0.94, 2.58), (0.52, 0.08, 0.12), "#5a3a20", root)

    sphere("cap", (0, 0, 3.42), 0.98, colors["cap"], scale=(1, 1, 0.55), parent=root, seg=20, ring=10)
    cube("brim", (0, -0.5, 3.32), (1.0, 0.8, 0.16), colors["cap"], root)
    cube("brim_edge", (0, -0.92, 3.32), (1.0, 0.1, 0.2), cap_edge, root)
    cyl("emblem", (0, -0.97, 3.5), 0.16, 0.06, colors["shirt"], verts=12,
        rot=(math.radians(90), 0, 0), parent=root)
    return root, leg_l, leg_r, arm_l, arm_r


def build_nib():
    """Nib: round forge-mouse with brass goggles, ember scarf and a hammer gauntlet."""
    root = empty("root")
    fur, belly, accent, cloth, metal, eye = "#b66a3c", "#f1d7b0", "#f28a3a", "#6d3b24", "#e8b455", "#20161a"

    leg_l = empty("hip_l", (-0.42, 0, 0.98), root)
    leg_r = empty("hip_r", (0.42, 0, 0.98), root)
    for hip in (leg_l, leg_r):
        cyl("leg", (0, 0, -0.32), 0.22, 0.42, cloth, verts=10, parent=hip)
        sphere("foot", (0, -0.12, -0.52), 0.3, fur, scale=(1.1, 1.5, 0.62), parent=hip)
        cube("toe", (0, -0.42, -0.56), (0.42, 0.36, 0.2), shade_hex(cloth, 0.68), hip)

    sphere("body", (0, 0, 1.74), 1.12, fur, scale=(1.02, 0.9, 1.0), parent=root, seg=20, ring=12)
    sphere("belly", (0, -0.78, 1.6), 0.76, belly, scale=(1.0, 0.34, 0.9), parent=root)
    cube("apron", (0, -0.94, 1.42), (0.86, 0.14, 0.92), cloth, root)
    cube("buckle", (0, -1.03, 1.55), (0.24, 0.07, 0.24), metal, root)
    cube("strap_l", (-0.5, -0.8, 1.98), (0.18, 0.12, 0.56), cloth, root)
    cube("strap_r", (0.5, -0.8, 1.98), (0.18, 0.12, 0.56), cloth, root)
    cyl("scarf", (0, 0, 2.5), 0.86, 0.28, accent, verts=16, parent=root)
    cube("scarf_tail", (0.74, 0.05, 2.16), (0.34, 0.34, 0.86), accent, root, rot=(0.1, 0.18, 0.1))
    cube("scarf_stripe", (0.74, -0.14, 2.34), (0.36, 0.06, 0.16), shade_hex(accent, 0.72), root)

    arm_l = empty("sh_l", (-1.02, 0, 2.08), root)
    sphere("arm", (0, 0, -0.34), 0.28, fur, scale=(0.9, 1, 1.35), parent=arm_l)
    sphere("paw", (0, -0.02, -0.78), 0.23, fur, parent=arm_l)
    arm_r = empty("sh_r", (1.06, 0, 2.08), root)
    cube("gauntlet", (0.04, -0.04, -0.42), (0.64, 0.68, 0.86), metal, arm_r)
    cube("gauntlet_dark", (0.04, -0.38, -0.42), (0.44, 0.08, 0.5), shade_hex(metal, 0.62), arm_r)
    cyl("gauntlet_spring", (0.04, 0, -0.94), 0.2, 0.24, shade_hex(metal, 0.78), verts=10, parent=arm_r)
    cube("gauntlet_cuff", (0.04, 0, -0.02), (0.5, 0.5, 0.16), shade_hex(cloth, 1.1), arm_r)

    sphere("head", (0, -0.02, 3.08), 0.98, fur, scale=(1.0, 0.94, 0.92), parent=root, seg=20, ring=12)
    sphere("snout", (0, -0.8, 2.88), 0.42, belly, scale=(1.15, 0.82, 0.74), parent=root)
    sphere("nose", (0, -1.18, 2.95), 0.14, "#3a2620", scale=(1.2, 0.7, 0.8), parent=root)
    for sx in (-0.88, 0.88):
        sphere("ear", (sx, 0.02, 3.84), 0.62, fur, scale=(1.0, 0.26, 1.0), parent=root, seg=16, ring=10)
        sphere("ear_in", (sx, -0.14, 3.84), 0.4, accent, scale=(1.0, 0.16, 1.0), parent=root)
    cube("goggle_band", (0, -0.76, 3.5), (1.34, 0.16, 0.16), metal, root)
    for sx in (-0.34, 0.34):
        cyl("goggle", (sx, -0.84, 3.52), 0.27, 0.16, metal, verts=14, rot=(math.radians(90), 0, 0), parent=root)
        cyl("lens", (sx, -0.94, 3.52), 0.17, 0.08, "#253040", verts=14, rot=(math.radians(90), 0, 0), parent=root)
    for sx in (-0.32, 0.32):
        sphere("eye", (sx, -0.84, 3.04), 0.13, eye, scale=(1, 0.6, 1.2), parent=root)
        sphere("glint", (sx - 0.04, -0.94, 3.1), 0.045, "#ffffff", parent=root)
    cube("mouth", (0, -1.06, 2.72), (0.26, 0.08, 0.08), "#5a2f22", root)

    tail = empty("tail", (0.92, 0.42, 1.2), root)
    for i in range(4):
        sphere("tail_link", (0.18 * i, 0.1 * i, 0.08 * i), 0.17 - i * 0.025, accent if i == 3 else fur, parent=tail)
    return root, leg_l, leg_r, arm_l, arm_r


def build_tock():
    """Tock: lanky storm-rat with long ears, monocle, striped scarf and coil pack."""
    root = empty("root")
    fur, belly, accent, cloth, metal, eye = "#4f9aa8", "#e7f2e9", "#8fe6ef", "#274a65", "#c9a44c", "#12222a"

    leg_l = empty("hip_l", (-0.32, 0, 1.24), root)
    leg_r = empty("hip_r", (0.32, 0, 1.24), root)
    for hip in (leg_l, leg_r):
        cyl("leg", (0, 0, -0.46), 0.19, 0.64, cloth, verts=10, parent=hip)
        cyl("sock", (0, 0, -0.78), 0.2, 0.16, accent, verts=10, parent=hip)
        sphere("foot", (0, -0.12, -0.88), 0.26, fur, scale=(1.05, 1.5, 0.62), parent=hip)
        cube("toe", (0, -0.4, -0.92), (0.36, 0.34, 0.18), shade_hex(cloth, 0.72), hip)

    sphere("body", (0, 0, 2.02), 0.86, fur, scale=(0.8, 0.72, 1.18), parent=root, seg=20, ring=12)
    cube("coat", (0, 0.04, 1.76), (1.3, 0.8, 0.96), cloth, root)
    cube("coat_front_l", (-0.34, -0.48, 1.82), (0.26, 0.16, 1.06), cloth, root)
    cube("coat_front_r", (0.34, -0.48, 1.82), (0.26, 0.16, 1.06), cloth, root)
    cube("coat_belly", (0, -0.46, 1.9), (0.42, 0.12, 0.86), belly, root)
    cube("coat_button", (0, -0.56, 1.86), (0.13, 0.06, 0.13), metal, root)
    cube("coat_tail_l", (-0.54, 0.06, 1.12), (0.42, 0.6, 0.62), shade_hex(cloth, 0.86), root, rot=(0, 0.16, 0))
    cube("coat_tail_r", (0.54, 0.06, 1.12), (0.42, 0.6, 0.62), shade_hex(cloth, 0.86), root, rot=(0, -0.16, 0))
    cyl("scarf", (0, 0, 2.76), 0.66, 0.24, accent, verts=16, parent=root)
    cube("scarf_stripe_a", (0, -0.56, 2.76), (0.34, 0.08, 0.26), shade_hex(cloth, 1.25), root)
    cube("scarf_tail", (-0.62, 0.12, 2.38), (0.3, 0.28, 0.86), accent, root, rot=(0.12, -0.1, 0.08))
    cube("scarf_tail_stripe", (-0.62, -0.05, 2.58), (0.32, 0.06, 0.16), shade_hex(cloth, 1.25), root)

    # coil backpack peeking from the left side
    cyl("pack_core", (-0.78, 0.28, 2.1), 0.32, 0.96, metal, verts=12, parent=root)
    for k in range(3):
        cyl("pack_ring", (-0.78, 0.28, 2.32 - k * 0.22), 0.42, 0.08, accent if k == 1 else shade_hex(metal, 0.76), verts=14, parent=root)
    sphere("pack_spark", (-0.78, 0.28, 2.76), 0.16, accent, parent=root)

    arm_l = empty("sh_l", (-0.82, 0, 2.48), root)
    sphere("arm", (0, 0, -0.34), 0.22, fur, scale=(0.85, 1, 1.4), parent=arm_l)
    sphere("paw", (0, -0.02, -0.76), 0.2, fur, parent=arm_l)
    arm_r = empty("sh_r", (0.84, 0, 2.48), root)
    sphere("arm_r_fur", (0, 0, -0.3), 0.2, fur, scale=(0.85, 1, 1.2), parent=arm_r)
    cube("magnet_glove", (0.02, -0.02, -0.68), (0.46, 0.5, 0.52), metal, arm_r)
    cyl("magnet_tip", (0.02, -0.02, -1.0), 0.15, 0.2, accent, verts=12, parent=arm_r)
    cube("magnet_cuff", (0.02, 0, -0.34), (0.36, 0.4, 0.14), shade_hex(cloth, 1.12), arm_r)

    sphere("head", (0, -0.02, 3.46), 0.78, fur, scale=(0.94, 0.9, 0.98), parent=root, seg=20, ring=12)
    sphere("snout", (0, -0.68, 3.28), 0.34, belly, scale=(1.05, 0.9, 0.72), parent=root)
    sphere("nose", (0, -0.98, 3.36), 0.12, "#1c3038", scale=(1.2, 0.7, 0.8), parent=root)
    for sx in (-0.5, 0.5):
        sphere("ear", (sx, 0.02, 4.32), 0.55, fur, scale=(0.46, 0.25, 1.32), parent=root, seg=16, ring=10)
        sphere("ear_in", (sx, -0.12, 4.32), 0.35, accent, scale=(0.4, 0.16, 1.2), parent=root)
    for sx in (-0.26, 0.26):
        sphere("eye", (sx, -0.7, 3.5), 0.12, eye, scale=(1, 0.6, 1.2), parent=root)
        sphere("glint", (sx - 0.035, -0.79, 3.55), 0.04, "#ffffff", parent=root)
    cyl("monocle", (0.26, -0.78, 3.5), 0.24, 0.08, metal, verts=14, rot=(math.radians(90), 0, 0), parent=root)
    cyl("monocle_lens", (0.26, -0.84, 3.5), 0.17, 0.05, "#9fe8f0", verts=14, rot=(math.radians(90), 0, 0), parent=root)
    cube("mouth", (0, -0.9, 3.12), (0.22, 0.08, 0.07), "#2a5560", root)

    tail = empty("tail", (0.62, 0.4, 1.35), root)
    for i in range(4):
        sphere("tail_link", (0.22 * i, 0.1 * i, 0.18 * (i % 2)), 0.15 - i * 0.02, accent if i == 3 else metal, parent=tail)
    return root, leg_l, leg_r, arm_l, arm_r


def pose_bro(root, leg_l, leg_r, arm_l, arm_r, mode):
    for o in (leg_l, leg_r, arm_l, arm_r):
        o.rotation_euler = (0, 0, 0)
    root.location.z = 0.0
    if mode == "walk1":
        leg_l.rotation_euler = (math.radians(35), math.radians(10), 0)
        leg_r.rotation_euler = (math.radians(-35), math.radians(-10), 0)
        arm_l.rotation_euler = (math.radians(-22), math.radians(12), 0)
        arm_r.rotation_euler = (math.radians(22), math.radians(-12), 0)
        root.location.z = 0.1
    elif mode == "walk2":
        root.location.z = 0.0
    elif mode == "walk3":
        leg_l.rotation_euler = (math.radians(-35), math.radians(-10), 0)
        leg_r.rotation_euler = (math.radians(35), math.radians(10), 0)
        arm_l.rotation_euler = (math.radians(22), math.radians(-12), 0)
        arm_r.rotation_euler = (math.radians(-22), math.radians(12), 0)
        root.location.z = 0.1
    elif mode == "action":
        arm_l.rotation_euler = (math.radians(-8), math.radians(72), 0)
        arm_r.rotation_euler = (math.radians(-8), math.radians(-72), 0)
        leg_l.rotation_euler = (math.radians(12), 0, 0)
        leg_r.rotation_euler = (math.radians(-12), 0, 0)
        root.location.z = 0.02


# ---------------------------------------------------------------------------
# enemies
# ---------------------------------------------------------------------------
def add_eyes(root, y, z, spread, pupil, r=0.28):
    for x in (-spread, spread):
        sphere("sclera", (x, y, z), r, "#ffffff", scale=(1, 0.35, 1.1), parent=root)
        sphere("pupil", (x, y - 0.08, z), r * 0.5, pupil, scale=(1, 0.35, 1.2), parent=root)


def add_feet(root, body, x=0.55, z=0.35, r=0.3):
    for sx in (-x, x):
        sphere("foot", (sx, -0.1, z), r, body, scale=(1, 1.15, 0.75), parent=root)


def build_blob(c):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    sphere("body", (0, 0, 1.5), 1.2, body, scale=(1.08, 0.95, 0.92), parent=root, seg=20, ring=12)
    sphere("belly", (0, -1.02, 1.25), 0.72, accent, scale=(1, 0.18, 0.85), parent=root)
    add_feet(root, body, 0.55, 0.35, 0.32)
    sphere("arm_l", (-1.32, 0, 1.45), 0.32, body, scale=(0.8, 0.8, 1.1), parent=root)
    sphere("arm_r", (1.32, 0, 1.45), 0.32, body, scale=(0.8, 0.8, 1.1), parent=root)
    add_eyes(root, -1.02, 1.85, 0.42, eye)
    cube("mouth", (0, -1.12, 1.12), (0.55, 0.1, 0.14), eye, root)
    cone("tuft", (0, 0, 2.56), 0.18, 0, 0.4, accent, verts=8, parent=root)
    return root


def build_snapper(c):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    sphere("body", (0, 0, 1.7), 1.15, body, scale=(1.05, 0.95, 0.95), parent=root, seg=20, ring=12)
    cube("jaw", (0, -0.45, 0.9), (1.9, 0.95, 0.5), accent, root)
    cube("jaw_line", (0, -0.95, 0.95), (1.7, 0.08, 0.1), eye, root)
    for x in (-0.6, -0.2, 0.2, 0.6):
        cone("tooth", (x, -0.98, 1.09), 0.1, 0, 0.26, "#ffffff", verts=6, parent=root)
        cone("tooth_b", (x, -0.98, 0.79), 0.1, 0, 0.26, "#ffffff", verts=6,
             rot=(math.radians(180), 0, 0), parent=root)
    cube("brow", (0, -0.55, 2.35), (1.7, 0.7, 0.28), body, root)
    add_eyes(root, -0.92, 2.12, 0.45, eye, 0.24)
    for x, z, s in ((-0.7, 2.4, 0.45), (0, 2.6, 0.55), (0.7, 2.4, 0.45)):
        cone("spike", (x, 0.45, z), 0.2, 0, s, accent, verts=8, parent=root)
    add_feet(root, body, 0.62, 0.45)
    return root


def build_flitter(c, boss=False):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    sphere("body", (0, 0, 1.9), 0.9, body, scale=(1, 0.95, 1.05), parent=root, seg=18, ring=12)
    for side in (-1, 1):
        sphere("wing", (side * 1.1, 0.1, 2.0), 0.8, accent, scale=(0.9, 0.18, 0.7), parent=root)
        sphere("wing2", (side * 1.25, 0.1, 1.55), 0.55, accent, scale=(0.8, 0.16, 0.6), parent=root)
    if not boss:
        cyl("antenna", (0, 0, 2.9), 0.04, 0.7, body, verts=6, parent=root)
        sphere("antenna_tip", (0, 0, 3.28), 0.14, accent, parent=root)
    add_eyes(root, -0.82, 1.98, 0.36, eye, 0.24)
    cube("mouth", (0, -0.9, 1.45), (0.4, 0.08, 0.1), eye, root)
    add_feet(root, body, 0.35, 1.0, 0.22)
    return root


def build_shroom(c):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    cyl("stem", (0, 0, 0.95), 0.55, 1.3, body, verts=12, parent=root)
    sphere("stem_top", (0, 0, 1.5), 0.55, body, scale=(1, 1, 0.5), parent=root)
    sphere("cap", (0, 0, 2.05), 1.35, accent, scale=(1, 1, 0.62), parent=root, seg=20, ring=12)
    cyl("cap_edge", (0, 0, 1.78), 1.3, 0.22, accent, verts=16, parent=root)
    for x, y, z, r in ((-0.55, -1.12, 2.12, 0.22), (0.5, -1.08, 1.98, 0.18), (0.0, -1.05, 2.38, 0.16)):
        sphere("spot", (x, y, z), r, body, scale=(1, 0.3, 1), parent=root)
    add_eyes(root, -0.62, 1.05, 0.24, eye, 0.22)
    cube("mouth", (0, -0.6, 0.72), (0.32, 0.08, 0.09), eye, root)
    add_feet(root, body, 0.35, 0.16, 0.22)
    return root


def build_golem(c, two_heads=False):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    cube("torso", (0, 0, 1.5), (1.7, 1.0, 1.5), body, root)
    if two_heads:
        cube("head", (-0.28, -0.05, 2.65), (0.72, 0.8, 0.72), body, root)
        cube("head2", (0.42, -0.05, 2.55), (0.62, 0.72, 0.62), body, root)
        cube("eye_l", (-0.46, -0.48, 2.7), (0.14, 0.1, 0.13), eye, root)
        cube("eye_r", (-0.12, -0.48, 2.7), (0.14, 0.1, 0.13), eye, root)
        cube("eye2_l", (0.27, -0.44, 2.6), (0.12, 0.1, 0.12), eye, root)
        cube("eye2_r", (0.57, -0.44, 2.6), (0.12, 0.1, 0.12), eye, root)
    else:
        cube("head", (0, -0.05, 2.65), (1.0, 0.85, 0.75), body, root)
        cube("eye_l", (-0.24, -0.52, 2.72), (0.18, 0.1, 0.14), eye, root)
        cube("eye_r", (0.24, -0.52, 2.72), (0.18, 0.1, 0.14), eye, root)
    cube("mouth", (0, -0.54, 2.42), (0.5, 0.08, 0.1), eye, root)
    for x in (-0.15, 0.15):
        cube("tooth", (x, -0.58, 2.36), (0.08, 0.05, 0.1), accent, root)
    for side in (-1, 1):
        cube("arm", (side * 1.1, 0, 1.45), (0.55, 0.8, 1.3), body, root)
        sphere("fist", (side * 1.1, -0.1, 0.75), 0.4, accent, scale=(1, 1, 0.9), parent=root)
        sphere("shoulder", (side * 0.95, 0, 2.2), 0.45, accent, scale=(1, 1, 0.8), parent=root)
    cube("leg_l", (-0.45, 0, 0.35), (0.6, 0.7, 0.7), body, root)
    cube("leg_r", (0.45, 0, 0.35), (0.6, 0.7, 0.7), body, root)
    cube("crack1", (0.2, -0.52, 1.55), (0.08, 0.05, 0.55), accent, root, rot=(0, math.radians(18), 0))
    cube("crack2", (-0.35, -0.52, 1.2), (0.06, 0.05, 0.35), accent, root, rot=(0, math.radians(-24), 0))
    return root


def build_ember(c):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    sphere("body", (0, 0, 1.55), 1.0, body, scale=(0.95, 0.9, 1.15), parent=root, seg=18, ring=12)
    cone("flame", (0, 0, 2.75), 0.55, 0, 1.0, accent, verts=10, parent=root)
    cone("flame2", (-0.3, 0.1, 2.5), 0.3, 0, 0.7, accent, verts=8, parent=root)
    cone("flame3", (0.32, 0.1, 2.45), 0.26, 0, 0.6, accent, verts=8, parent=root)
    for side in (-1, 1):
        sphere("wing", (side * 0.95, 0.15, 1.65), 0.55, accent, scale=(0.55, 0.18, 0.9), parent=root)
    add_eyes(root, -0.82, 1.8, 0.36, eye, 0.22)
    cube("mouth", (0, -0.9, 1.25), (0.38, 0.08, 0.1), eye, root)
    add_feet(root, body, 0.35, 0.3, 0.28)
    return root


def build_crystal(c):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    cone("crystal_lo", (0, 0, 1.05), 0.7, 0.55, 1.3, body, verts=6, parent=root)
    cone("crystal_hi", (0, 0, 2.25), 0.55, 0, 1.1, body, verts=6, parent=root)
    for side, z, s in ((-0.75, 1.3, 0.9), (0.75, 1.45, 1.0), (-0.45, 2.0, 0.7), (0.5, 2.1, 0.6)):
        cone("shard", (side, 0.15, z), 0.28, 0, s, accent, verts=6,
             rot=(0, math.radians(side * 18), 0), parent=root)
    cube("eye_l", (-0.24, -0.6, 1.85), (0.18, 0.1, 0.16), eye, root)
    cube("eye_r", (0.24, -0.6, 1.85), (0.18, 0.1, 0.16), eye, root)
    cube("mouth", (0, -0.62, 1.45), (0.3, 0.08, 0.08), eye, root)
    add_feet(root, body, 0.4, 0.3, 0.28)
    return root


def build_worm(c):
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    sphere("seg1", (0, 0, 0.55), 0.75, body, scale=(1, 0.9, 0.7), parent=root)
    sphere("seg2", (-0.15, 0, 1.25), 0.65, body, scale=(1, 0.9, 0.8), parent=root)
    sphere("seg3", (0.1, 0, 1.9), 0.58, body, scale=(1, 0.9, 0.85), parent=root)
    sphere("head", (0, -0.1, 2.5), 0.62, body, scale=(1.05, 0.95, 0.9), parent=root)
    sphere("mouth", (0, -0.65, 2.42), 0.35, eye, scale=(1, 0.25, 0.8), parent=root)
    for x in (-0.2, 0.2):
        cone("tooth", (x, -0.72, 2.55), 0.07, 0, 0.2, "#ffffff", verts=6, parent=root)
    add_eyes(root, -0.62, 2.72, 0.25, eye, 0.16)
    for z in (0.8, 1.5, 2.15):
        cube("ring", (0, 0, z), (1.1 if z < 1 else 0.95, 0.9, 0.12), accent, root)
    return root


ARCH = {
    "blob": build_blob,
    "snapper": build_snapper,
    "flitter": build_flitter,
    "shroom": build_shroom,
    "golem": build_golem,
    "ember": build_ember,
    "crystal": build_crystal,
    "worm": build_worm,
}

# id, archetype, colors, boss
ENEMIES = [
    ("grubbo", "blob", ("#8b6b4a", "#e0c090", "#20202a"), False),
    ("snapper", "snapper", ("#c85a4a", "#f0d0a0", "#20202a"), False),
    ("flitta", "flitter", ("#7fc8e8", "#e0f8ff", "#20202a"), False),
    ("emberling", "ember", ("#e8823a", "#ffe0a0", "#20202a"), False),
    ("shroom", "shroom", ("#b05ac8", "#f0d8f8", "#20202a"), False),
    ("pebble", "golem", ("#7a8290", "#b8c0cc", "#20202a"), False),
    ("gusto", "flitter", ("#a8d8e8", "#ffffff", "#20202a"), False),
    ("mimicap", "shroom", ("#d0a860", "#fff0c0", "#20202a"), False),
    ("copper", "golem", ("#c0703a", "#ffe0a0", "#501020"), True),
    ("vapor", "flitter", ("#7a9ad0", "#e0f0ff", "#201040"), True),
    ("starling", "flitter", ("#f0c850", "#fff8d0", "#402010"), True),
    ("sandworm", "worm", ("#d8b46a", "#f6e0a8", "#402810"), False),
    ("iceling", "crystal", ("#a8d8f0", "#ffffff", "#203050"), False),
    ("skyfin", "flitter", ("#c8b8f0", "#f0e8ff", "#302050"), False),
    ("duneking", "golem", ("#d8a850", "#fff0b0", "#402010"), True),
    ("frostwarden", "crystal", ("#9fc8e8", "#ffffff", "#203050"), True),
    ("skytyrant", "flitter", ("#8f7ad8", "#f0e8ff", "#301050"), True),
    ("crystalbug", "crystal", ("#8fd8e8", "#e0ffff", "#203050"), False),
    ("ashgolem", "golem", ("#5a5a5e", "#ff8a4a", "#401010"), False),
    ("tidewraith", "crystal", ("#5f8fb8", "#c8e8ff", "#102040"), False),
    ("voidmoth", "ember", ("#6a5a8a", "#d8c8ff", "#301040"), False),
    ("sunkenwarden", "crystal", ("#4a7a8a", "#c8e8f0", "#102030"), True),
    ("clockworkduo", "golem", ("#b8a06a", "#f6e0a8", "#302010"), True),
    ("stormherald", "flitter", ("#7a8ac8", "#e8f0ff", "#202050"), True),
    ("nightemperor", "ember", ("#3a2a58", "#f4c542", "#ff4060"), True),
]


def add_crown(root, z, color, gem, horns=False):
    cyl("crown_base", (0, 0, z), 0.52, 0.22, color, verts=10, parent=root)
    for i, x in enumerate((-0.38, -0.13, 0.13, 0.38)):
        cone("crown_spike", (x, 0, z + 0.28), 0.11, 0, 0.38 if i % 2 else 0.5, color, verts=8, parent=root)
    cube("crown_gem", (0, -0.5, z), (0.14, 0.08, 0.14), gem, root)
    if horns:
        for side in (-1, 1):
            cone("horn", (side * 0.7, 0, z + 0.15), 0.12, 0, 0.7, color, verts=8,
                 rot=(0, math.radians(side * 32), 0), parent=root)


def build_enemy(enemy_id, arch, colors, boss):
    c = {"body": colors[0], "accent": colors[1], "eye": colors[2]}
    if arch == "golem":
        root = build_golem(c, two_heads=(enemy_id == "clockworkduo"))
    elif arch == "flitter":
        root = build_flitter(c, boss=boss)
    else:
        root = ARCH[arch](c)
    if enemy_id == "nightemperor":
        for side in (-1, 1):
            sphere("pauldron", (side * 1.0, 0, 2.0), 0.34, c["accent"], scale=(1, 0.9, 0.75), parent=root)
        cube("chest_gem", (0, -0.98, 1.55), (0.28, 0.12, 0.28), c["accent"], root)
        cube("belt", (0, -0.8, 0.95), (1.2, 0.12, 0.12), c["accent"], root)
    if boss:
        add_crown(root, top_z() + 0.1, c["accent"], c["eye"], horns=(enemy_id == "nightemperor"))
    return root


# ---------------------------------------------------------------------------
# chest
# ---------------------------------------------------------------------------
def build_chest():
    root = empty("root")
    wood = "#8a5426"
    gold = "#f4c542"
    cube("base", (0, 0, 0.38), (2.0, 1.0, 0.76), wood, root)
    cube("band_l", (-0.68, -0.52, 0.38), (0.16, 0.06, 0.76), gold, root)
    cube("band_r", (0.68, -0.52, 0.38), (0.16, 0.06, 0.76), gold, root)
    cube("lock", (0, -0.56, 0.46), (0.26, 0.08, 0.3), gold, root)
    cube("interior", (0, 0, 0.79), (1.72, 0.82, 0.06), "#2a2018", root)
    for x, y in ((-0.35, -0.1), (0.15, 0.1), (0.45, -0.18)):
        cyl("coin", (x, y, 0.85), 0.14, 0.06, gold, verts=8, parent=root)
    lid = empty("lid_pivot", (0, 0.5, 0.76), root)
    cube("lid", (0, -0.5, 0.17), (2.0, 1.0, 0.34), shade_hex(wood, 1.12), lid)
    cube("lid_band_l", (-0.68, -0.52, 0.17), (0.16, 0.06, 0.34), gold, lid)
    cube("lid_band_r", (0.68, -0.52, 0.17), (0.16, 0.06, 0.34), gold, lid)
    return root, lid


# ---------------------------------------------------------------------------
# render everything
# ---------------------------------------------------------------------------
BROTHERS = [
    ("nib", build_nib),
    ("tock", build_tock),
]
POSES = ["0", "1", "2", "3", "action"]
POSE_MODES = {"0": "idle", "1": "walk1", "2": "walk2", "3": "walk3", "action": "action"}

entries = []

print("Rendering cogmice...")
for bro_id, builder in BROTHERS:
    clear()
    sh.object_outline_color = (0.03, 0.04, 0.08)
    root, ll, lr, al, ar = builder()
    set_camera(10, 5.25, 2.15)
    for pose in POSES:
        pose_bro(root, ll, lr, al, ar, POSE_MODES[pose])
        path = os.path.join(TMP, f"bro-{bro_id}-{pose}.png")
        render(path, BRO_W, BRO_H)
        entries.append((f"bro/{bro_id}/{pose}", path, BRO_W, BRO_H))

print("Rendering enemies...")
for enemy_id, arch, colors, boss in ENEMIES:
    clear()
    root = build_enemy(enemy_id, arch, colors, boss)
    # Very dark bodies get a pale rim so they stay readable on dark areas.
    sh.object_outline_color = srgb("#d8d0f0") if luminance(colors[0]) < 0.3 else (0.03, 0.04, 0.08)
    set_camera(10, 4.2, 1.85)
    bob = 0.18 if arch in ("flitter", "ember") else 0.1
    for f in (0, 1):
        root.location.z = 0 if f == 0 else bob
        path = os.path.join(TMP, f"enemy-{enemy_id}-{f}.png")
        render(path, ENEMY_W, ENEMY_H)
        entries.append((f"enemy/{enemy_id}/{f}", path, ENEMY_W, ENEMY_H))

print("Rendering chest...")
clear()
sh.object_outline_color = (0.03, 0.04, 0.08)
root, lid = build_chest()
set_camera(10, 3.0, 0.6)
lid.rotation_euler = (0, 0, 0)
render(os.path.join(TMP, "chest-0.png"), CHEST_W, CHEST_H)
entries.append(("chest/0", os.path.join(TMP, "chest-0.png"), CHEST_W, CHEST_H))
lid.rotation_euler = (math.radians(-110), 0, 0)
render(os.path.join(TMP, "chest-1.png"), CHEST_W, CHEST_H)
entries.append(("chest/1", os.path.join(TMP, "chest-1.png"), CHEST_W, CHEST_H))


# ---------------------------------------------------------------------------
# image packing (numpy + bpy image API)
# ---------------------------------------------------------------------------
def load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    return buf.reshape(h, w, 4)[::-1].copy()  # top-down


def save_rgba(arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), width=w, height=h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(arr[::-1], dtype=np.float32).reshape(-1))
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def paste(dst, src, x, y):
    h, w = src.shape[:2]
    region = dst[y:y + h, x:x + w]
    a = src[..., 3:4]
    region[..., :3] = src[..., :3] * a + region[..., :3] * (1 - a)
    region[..., 3:4] = a + region[..., 3:4] * (1 - a)


print("Packing atlas...")
COLS = 8
CELL_W, CELL_H = 34, 30
rows = math.ceil(len(entries) / COLS)
atlas = np.zeros((rows * CELL_H, COLS * CELL_W, 4), dtype=np.float32)
frames = {}
for i, (key, path, w, h) in enumerate(entries):
    arr = load_rgba(path)
    col, row = i % COLS, i // COLS
    x = col * CELL_W + (CELL_W - w) // 2
    y = row * CELL_H + (CELL_H - h) // 2
    paste(atlas, arr, x, y)
    frames[key] = [x, y, w, h]

atlas_path = os.path.join(OUT_DIR, "atlas.png")
json_path = os.path.join(OUT_DIR, "atlas.json")
save_rgba(atlas, atlas_path)
with open(json_path, "w") as fh:
    json.dump({"frames": frames}, fh, separators=(",", ":"))
print("ATLAS", atlas_path, atlas.shape[1], "x", atlas.shape[0], len(frames), "frames")


def make_sheet(items, cols, scale, path, bg_hex="#2a3040"):
    cell_w = max(w for _, _, w, _ in items) * scale + 8
    cell_h = max(h for _, _, _, h in items) * scale + 8
    rows = math.ceil(len(items) / cols)
    bg = np.array([*srgb(bg_hex), 1.0], dtype=np.float32)
    sheet = np.tile(bg, (rows * cell_h, cols * cell_w, 1))
    for i, (_, src_path, w, h) in enumerate(items):
        arr = load_rgba(src_path)
        big = np.repeat(np.repeat(arr, scale, axis=0), scale, axis=1)
        col, row = i % cols, i // cols
        x = col * cell_w + (cell_w - w * scale) // 2
        y = row * cell_h + (cell_h - h * scale) // 2
        paste(sheet, big, x, y)
    save_rgba(sheet, path)
    print("SHEET", path)


bro_items = [(k, p, w, h) for k, p, w, h in entries if k.startswith("bro/")]
enemy_items = [(k, p, w, h) for k, p, w, h in entries if k.startswith("enemy/") and k.endswith("/0")]
boss_ids = {e[0] for e in ENEMIES if e[3]}
boss_items = [it for it in enemy_items if it[0].split("/")[1] in boss_ids]
make_sheet(bro_items, 5, 4, os.path.join(PREVIEW_DIR, "brothers.png"))
make_sheet(enemy_items, 5, 4, os.path.join(PREVIEW_DIR, "enemies.png"))
make_sheet(boss_items, 5, 4, os.path.join(PREVIEW_DIR, "bosses.png"))
print("DONE")
