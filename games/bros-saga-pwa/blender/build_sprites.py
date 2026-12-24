"""
TWINSPARK SAGA - 3D-to-2D sprite atlas.

Renders Nib and Tock (the two cogmice) and all 25 enemies with Blender's
Workbench engine (studio lighting, cavity, soft shadow, anti-aliasing and an
object outline) at 3x the logical sprite size, turned three-quarters toward
the battle line, then packs every frame into one transparent atlas
(PNG source + WebP for the game) plus a JSON frame table with "scale": 3.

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

SCALE = 3  # atlas pixels per logical game pixel
BRO_W, BRO_H = 20 * SCALE, 28 * SCALE
ENEMY_W, ENEMY_H = 32 * SCALE, 28 * SCALE
CHEST_W, CHEST_H = 32 * SCALE, 16 * SCALE
HERO_TURN = math.radians(-28)   # heroes look right, toward the enemies
ENEMY_TURN = math.radians(26)   # enemies look left, toward the heroes

# ---------------------------------------------------------------------------
# scene / helpers
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.render_aa = "8"
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 100
scene.view_settings.view_transform = "Standard"
sh = scene.display.shading
sh.light = "STUDIO"
scene.view_settings.exposure = 0.45
sh.studiolight_rotate_z = math.radians(-35)
sh.color_type = "MATERIAL"
sh.show_shadows = True
sh.shadow_intensity = 0.32
scene.display.light_direction = (0.45, -0.35, 0.82)
sh.show_cavity = True
sh.cavity_type = "BOTH"
sh.curvature_ridge_factor = 0.9
sh.curvature_valley_factor = 0.9
sh.cavity_ridge_factor = 0.7
sh.cavity_valley_factor = 0.9
sh.show_specular_highlight = True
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
    o.data.shade_smooth()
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
    if verts >= 10:
        o.data.shade_smooth()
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


def torus(name, loc, major, minor, color, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=20, minor_segments=8)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    o.data.shade_smooth()
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def coil(name, loc, r, turns, height, thick, color, parent=None, rot=(0, 0, 0)):
    """A spring: a stack of slightly tilted rings (reads as a helix at sprite size)."""
    holder = empty(name, loc, parent)
    holder.rotation_euler = rot
    n = max(2, int(turns))
    for k in range(n):
        torus(f"{name}_ring", (0, 0, k * height / max(1, n - 1)), r, thick, color,
              rot=(math.radians(8 if k % 2 else -8), 0, 0), parent=holder)
    return holder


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
def build_nib():
    """Nib: short, round forge-mouse. Wide silhouette, big round ears, ember scarf,
    brass goggles, spring-loaded boots and a coiled spring tail (Spring Kick)."""
    root = empty("root")
    fur, belly, accent, cloth, metal, eye = "#c27440", "#f6dcb4", "#ff8a3a", "#6d3b24", "#e8b455", "#20161a"

    leg_l = empty("hip_l", (-0.46, 0, 1.0), root)
    leg_r = empty("hip_r", (0.46, 0, 1.0), root)
    for hip in (leg_l, leg_r):
        cyl("leg", (0, 0, -0.2), 0.24, 0.34, fur, verts=12, parent=hip)
        coil("boot_spring", (0, 0, -0.62), 0.2, 3, 0.26, 0.055, metal, parent=hip)
        sphere("boot", (0, -0.14, -0.72), 0.32, cloth, scale=(1.15, 1.55, 0.55), parent=hip)
        cube("boot_plate", (0, -0.16, -0.86), (0.58, 0.9, 0.08), shade_hex(metal, 0.7), hip)

    sphere("body", (0, 0, 1.74), 1.16, fur, scale=(1.08, 0.92, 0.98), parent=root, seg=24, ring=14)
    sphere("belly", (0, -0.8, 1.62), 0.78, belly, scale=(1.0, 0.34, 0.92), parent=root)
    cube("apron", (0, -0.98, 1.4), (0.9, 0.12, 0.86), cloth, root)
    cyl("apron_gear", (0, -1.06, 1.5), 0.2, 0.06, metal, verts=8, rot=(math.radians(90), 0, 0), parent=root)
    torus("scarf", (0, 0, 2.5), 0.82, 0.2, accent, parent=root)
    cube("scarf_tail", (-0.78, 0.12, 2.18), (0.32, 0.3, 0.8), accent, root, rot=(0.1, -0.25, 0.1))
    cube("scarf_stripe", (-0.8, -0.04, 2.34), (0.34, 0.06, 0.14), shade_hex(accent, 0.7), root)

    arm_l = empty("sh_l", (-1.08, 0, 2.06), root)
    sphere("arm", (0, 0, -0.32), 0.27, fur, scale=(0.9, 1, 1.3), parent=arm_l)
    sphere("paw", (0, -0.02, -0.72), 0.24, belly, parent=arm_l)
    arm_r = empty("sh_r", (1.08, 0, 2.06), root)
    sphere("arm", (0, 0, -0.32), 0.27, fur, scale=(0.9, 1, 1.3), parent=arm_r)
    cyl("wrist_band", (0, 0, -0.56), 0.22, 0.1, metal, verts=12, parent=arm_r)
    sphere("paw", (0, -0.02, -0.72), 0.24, belly, parent=arm_r)

    sphere("head", (0, -0.02, 3.06), 1.0, fur, scale=(1.04, 0.94, 0.9), parent=root, seg=24, ring=14)
    sphere("cheek_l", (-0.5, -0.66, 2.86), 0.3, belly, scale=(1, 0.6, 0.8), parent=root)
    sphere("cheek_r", (0.5, -0.66, 2.86), 0.3, belly, scale=(1, 0.6, 0.8), parent=root)
    sphere("snout", (0, -0.82, 2.86), 0.38, belly, scale=(1.1, 0.8, 0.72), parent=root)
    sphere("nose", (0, -1.16, 2.94), 0.15, "#3a2620", scale=(1.2, 0.7, 0.8), parent=root)
    for sx in (-0.98, 0.98):
        sphere("ear", (sx, 0.04, 3.82), 0.7, fur, scale=(1.0, 0.24, 1.0), parent=root, seg=20, ring=12)
        sphere("ear_in", (sx, -0.12, 3.82), 0.46, "#f2a07a", scale=(1.0, 0.14, 1.0), parent=root)
    cube("goggle_band", (0, -0.2, 3.86), (1.7, 0.14, 0.14), cloth, root, rot=(math.radians(-35), 0, 0))
    for sx in (-0.3, 0.3):
        torus("goggle", (sx, -0.5, 3.92), 0.2, 0.07, metal, rot=(math.radians(55), 0, 0), parent=root)
        cyl("lens", (sx, -0.5, 3.92), 0.16, 0.05, "#7a4a2a", verts=16, rot=(math.radians(55), 0, 0), parent=root)
    for sx in (-0.33, 0.33):
        sphere("eye_white", (sx, -0.82, 3.12), 0.22, "#ffffff", scale=(1, 0.5, 1.2), parent=root)
        sphere("eye", (sx + 0.03, -0.92, 3.1), 0.14, eye, scale=(1, 0.5, 1.2), parent=root)
        sphere("glint", (sx - 0.02, -1.0, 3.18), 0.05, "#ffffff", parent=root)
    cube("mouth", (0, -1.06, 2.7), (0.3, 0.08, 0.08), "#5a2f22", root)

    # Signature spring tail: a proper coil ending in an ember bulb.
    tail = empty("tail", (0.78, 0.62, 1.14), root)
    coil("tail_coil", (0, 0, 0), 0.2, 5, 0.9, 0.06, metal, parent=tail, rot=(math.radians(-30), math.radians(35), 0))
    sphere("tail_tip", (0.5, 0.42, 0.78), 0.2, accent, parent=tail)
    return root, leg_l, leg_r, arm_l, arm_r


def build_tock():
    """Tock: tall, lean storm-rat. Vertical silhouette, long narrow ears, long teal
    coat, monocle and an oversized horseshoe magnet glove (Magnet Pull)."""
    root = empty("root")
    fur, belly, accent, cloth, metal, eye = "#7d8fa6", "#e9eef2", "#5fe0f0", "#1f5a66", "#c9cdd6", "#10161c"

    leg_l = empty("hip_l", (-0.3, 0, 1.3), root)
    leg_r = empty("hip_r", (0.3, 0, 1.3), root)
    for hip in (leg_l, leg_r):
        cyl("leg", (0, 0, -0.5), 0.16, 0.8, "#2a2f3a", verts=10, parent=hip)
        sphere("foot", (0, -0.16, -0.94), 0.25, "#2a2f3a", scale=(1.0, 1.7, 0.6), parent=hip)

    sphere("body", (0, 0, 2.06), 0.78, fur, scale=(0.78, 0.7, 1.22), parent=root, seg=24, ring=14)
    # long coat flaring to the knees: a cone gives the tall triangle silhouette
    cone("coat", (0, 0.02, 1.62), 0.98, 0.56, 1.5, cloth, verts=20, parent=root)
    cube("coat_belly", (0, -0.52, 1.98), (0.34, 0.1, 0.9), belly, root)
    for z in (2.24, 1.92, 1.6):
        sphere("coat_button", (0, -0.6, z), 0.07, "#f4c542", parent=root)
    torus("collar", (0, 0, 2.78), 0.5, 0.14, accent, parent=root)
    # antenna pack
    cyl("pack", (0, 0.56, 2.3), 0.26, 0.9, metal, verts=12, parent=root)
    cyl("antenna", (0.12, 0.6, 3.2), 0.03, 0.9, metal, verts=6, parent=root)
    sphere("antenna_tip", (0.12, 0.6, 3.66), 0.12, accent, parent=root)

    arm_l = empty("sh_l", (-0.72, 0, 2.5), root)
    sphere("arm", (0, 0, -0.38), 0.19, cloth, scale=(0.9, 1, 1.6), parent=arm_l)
    sphere("paw", (0, -0.02, -0.82), 0.18, fur, parent=arm_l)
    arm_r = empty("sh_r", (0.72, 0, 2.5), root)
    sphere("arm", (0, 0, -0.34), 0.19, cloth, scale=(0.9, 1, 1.4), parent=arm_r)
    # horseshoe magnet: two arms + a curved base, red/silver like a classroom magnet
    mag = empty("magnet", (0.0, -0.1, -0.9), arm_r)
    mag.scale = (1.45, 1.45, 1.45)
    torus("magnet_bend", (0, 0, 0.0), 0.3, 0.13, "#d8443c", rot=(math.radians(90), 0, 0), parent=mag)
    for sx in (-0.3, 0.3):
        cyl("magnet_leg", (sx, 0, -0.26), 0.13, 0.5, "#d8443c", verts=12, parent=mag)
        cyl("magnet_pole", (sx, 0, -0.56), 0.135, 0.16, metal, verts=12, parent=mag)

    sphere("head", (0, -0.04, 3.48), 0.72, fur, scale=(0.9, 0.95, 1.06), parent=root, seg=24, ring=14)
    sphere("snout", (0, -0.7, 3.28), 0.3, belly, scale=(1.0, 1.1, 0.7), parent=root)
    sphere("nose", (0, -1.02, 3.32), 0.11, "#1c2a38", scale=(1.2, 0.7, 0.8), parent=root)
    for sx in (-0.56, 0.56):
        sphere("ear", (sx, 0.04, 4.08), 0.46, fur, scale=(0.78, 0.2, 1.0), parent=root, seg=20, ring=12)
        sphere("ear_in", (sx, -0.08, 4.08), 0.32, "#d9a3b4", scale=(0.72, 0.14, 0.92), parent=root)
    for sx in (-0.25, 0.25):
        sphere("eye_white", (sx, -0.62, 3.58), 0.17, "#ffffff", scale=(1, 0.5, 1.25), parent=root)
        sphere("eye", (sx + 0.03, -0.71, 3.57), 0.1, eye, scale=(1, 0.5, 1.3), parent=root)
        sphere("glint", (sx - 0.01, -0.78, 3.63), 0.04, "#ffffff", parent=root)
    torus("monocle", (0.24, -0.74, 3.56), 0.19, 0.04, "#f4c542", rot=(math.radians(90), 0, 0), parent=root)
    cyl("monocle_chain", (0.42, -0.7, 3.2), 0.015, 0.7, "#f4c542", verts=6, parent=root)
    cube("mouth", (0, -0.92, 3.1), (0.2, 0.07, 0.06), "#2a4050", root)
    for sx in (-1, 1):
        cube("whisker", (sx * 0.42, -0.86, 3.24), (0.5, 0.02, 0.02), "#dfe6ee", root, rot=(0, sx * 0.15, 0))

    tail = empty("tail", (0.35, 0.55, 1.0), root)
    for i in range(10):
        a = i / 9
        sphere("tail_link", (0.9 * a, 0.25 * a, 1.6 * a * a), 0.1 - a * 0.05, "#d9a3b4", parent=tail)
    return root, leg_l, leg_r, arm_l, arm_r


def pose_bro(root, leg_l, leg_r, arm_l, arm_r, mode, hero="nib"):
    for o in (leg_l, leg_r, arm_l, arm_r):
        o.rotation_euler = (0, 0, 0)
    root.location.z = 0.0
    root.rotation_euler = (0, 0, HERO_TURN)
    root.scale = (1, 1, 1)
    if mode == "idle1":
        root.scale = (1.03, 1.03, 0.97)
    elif mode == "walk1":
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
    elif mode == "action" and hero == "nib":
        # Spring Kick: right boot thrust forward, body leaning back, arms out for balance
        leg_r.rotation_euler = (math.radians(-80), 0, 0)
        leg_l.rotation_euler = (math.radians(15), 0, 0)
        arm_l.rotation_euler = (0, math.radians(60), 0)
        arm_r.rotation_euler = (0, math.radians(-50), 0)
        root.rotation_euler = (math.radians(12), 0, HERO_TURN - math.radians(18))
        root.location.z = 0.35
    elif mode == "action":
        # Magnet Pull: magnet arm straight out toward the enemy, braced stance
        arm_r.rotation_euler = (math.radians(-90), 0, math.radians(-10))
        arm_l.rotation_euler = (math.radians(25), math.radians(20), 0)
        leg_l.rotation_euler = (math.radians(18), 0, 0)
        leg_r.rotation_euler = (math.radians(-14), 0, 0)
        root.rotation_euler = (math.radians(-6), 0, HERO_TURN - math.radians(20))
    elif mode == "hurt":
        arm_l.rotation_euler = (math.radians(-40), math.radians(40), 0)
        arm_r.rotation_euler = (math.radians(-40), math.radians(-40), 0)
        root.rotation_euler = (math.radians(-16), math.radians(10), HERO_TURN)
        root.scale = (1.06, 1.06, 0.92)
    elif mode == "cheer":
        arm_l.rotation_euler = (0, math.radians(150), 0)
        arm_r.rotation_euler = (0, math.radians(-150 if hero == "nib" else -110), 0)
        root.location.z = 0.4 if hero == "nib" else 0.15
        root.scale = (0.96, 0.96, 1.05)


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


def build_boltbug(c):
    """BOLTBUG: a wind-up beetle. Split oval shell, six thin legs, a brass winding key."""
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    for sx in (-1, 1):
        sphere("shell", (sx * 0.5, 0.15, 1.15), 0.9, body, scale=(0.62, 1.15, 0.7), parent=root, seg=20, ring=12)
    cube("seam", (0, 0.15, 1.5), (0.06, 1.9, 0.2), shade_hex(body, 0.6), root)
    sphere("head", (0, -1.05, 1.0), 0.48, shade_hex(body, 0.72), scale=(1.1, 0.9, 0.85), parent=root)
    add_eyes(root, -1.42, 1.12, 0.22, eye, 0.17)
    for sx in (-1, 1):
        for k, y in enumerate((-0.6, 0.1, 0.8)):
            cyl("leg", (sx * 0.95, y, 0.42), 0.05, 0.75, shade_hex(body, 0.5), verts=6,
                rot=(0, math.radians(sx * 50), 0), parent=root)
    key = empty("wind_key", (0, 0.45, 1.95), root)
    cyl("key_stem", (0, 0, 0.1), 0.07, 0.45, accent, verts=8, parent=key)
    for sx in (-0.28, 0.28):
        torus("key_loop", (sx, 0, 0.42), 0.2, 0.06, accent, rot=(math.radians(90), 0, 0), parent=key)
    return root


def build_lumoss(c):
    """LUMOSS: a mossy lantern creature with a glowing core (a healer)."""
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    cube("base", (0, 0, 0.45), (1.2, 1.2, 0.25), "#5a4a3a", root)
    for sx in (-0.5, 0.5):
        for sy in (-0.5, 0.5):
            cyl("post", (sx, sy, 1.25), 0.06, 1.4, "#5a4a3a", verts=6, parent=root)
    sphere("glow", (0, 0, 1.25), 0.5, accent, parent=root)
    sphere("glow_core", (0, -0.2, 1.3), 0.26, "#fff6c8", parent=root)
    for x, y, r in ((0, 0, 0.78), (-0.45, -0.25, 0.42), (0.45, -0.2, 0.4), (0.1, 0.4, 0.45)):
        sphere("moss", (x, y, 2.15), r, body, scale=(1, 1, 0.62), parent=root)
    torus("handle", (0, 0, 2.75), 0.26, 0.05, "#5a4a3a", rot=(math.radians(90), 0, 0), parent=root)
    add_eyes(root, -0.66, 1.4, 0.2, eye, 0.13)
    for sx in (-0.4, 0.4):
        sphere("foot", (sx, -0.1, 0.16), 0.2, body, scale=(1, 1.2, 0.6), parent=root)
    return root


def build_vise(c):
    """VISECRAB: a bench-vise critter. Two blocky jaws, a side screw with a T-handle."""
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    cube("base", (0, 0.1, 0.55), (1.6, 1.1, 0.5), shade_hex(body, 0.7), root)
    cube("jaw_back", (0, 0.35, 1.45), (1.5, 0.45, 1.3), body, root)
    cube("jaw_front", (0, -0.55, 1.35), (1.5, 0.45, 1.1), body, root)
    for z in (1.65, 1.45, 1.25):
        cube("ridge", (0, -0.14, z), (1.4, 0.06, 0.06), accent, root)
    cyl("screw", (0, -1.0, 1.15), 0.09, 0.9, "#c9cdd6", verts=8, rot=(math.radians(90), 0, 0), parent=root)
    cyl("handle", (0, -1.42, 1.15), 0.06, 1.1, accent, verts=8, rot=(0, math.radians(90), 0), parent=root)
    for sx in (-0.55, 0.55):
        sphere("handle_knob", (sx, -1.42, 1.15), 0.11, accent, parent=root)
    for sx in (-0.4, 0.4):
        cyl("eye_stalk", (sx, 0.35, 2.3), 0.05, 0.5, body, verts=6, parent=root)
        sphere("sclera", (sx, 0.3, 2.6), 0.18, "#ffffff", parent=root)
        sphere("pupil", (sx, 0.14, 2.6), 0.09, eye, parent=root)
    for sx in (-1, 1):
        for y in (-0.3, 0.4):
            cyl("leg", (sx * 0.85, y, 0.25), 0.07, 0.6, shade_hex(body, 0.55), verts=6,
                rot=(0, math.radians(sx * 40), 0), parent=root)
    return root


def build_mimic(c):
    """MIMICAP: a treasure chest with a tongue and eyes (thief)."""
    root = empty("root")
    body, accent, eye = c["body"], c["accent"], c["eye"]
    cube("base", (0, 0, 0.7), (1.9, 1.2, 0.9), body, root)
    lid = empty("lid", (0, 0.55, 1.15), root)
    lid.rotation_euler = (math.radians(-28), 0, 0)
    cube("lid", (0, -0.6, 0.25), (1.9, 1.2, 0.45), shade_hex(body, 1.12), lid)
    for x in (-0.6, -0.2, 0.2, 0.6):
        cone("tooth", (x, -1.1, 0.0), 0.09, 0, 0.22, "#ffffff", verts=6, rot=(math.radians(180), 0, 0), parent=lid)
    sphere("tongue", (0, -0.4, 1.2), 0.42, "#d8506a", scale=(1, 1.2, 0.3), parent=root)
    for x in (-0.75, 0.75):
        cube("band", (x, -0.62, 0.7), (0.16, 0.05, 0.9), accent, root)
    add_eyes(root, -0.6, 1.55, 0.38, eye, 0.18)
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
    "boltbug": build_boltbug,
    "vise": build_vise,
    "lumoss": build_lumoss,
    "mimic": build_mimic,
    "flitter": build_flitter,
    "golem": build_golem,
    "ember": build_ember,
    "crystal": build_crystal,
    "worm": build_worm,
}

# id, archetype, colors, boss
ENEMIES = [
    ("grubbo", "boltbug", ("#4f8a6a", "#e8b455", "#20202a"), False),
    ("snapper", "vise", ("#5d7f9a", "#f0a040", "#20202a"), False),
    ("flitta", "flitter", ("#7fc8e8", "#e0f8ff", "#20202a"), False),
    ("emberling", "ember", ("#e8823a", "#ffe0a0", "#20202a"), False),
    ("shroom", "lumoss", ("#6aa84f", "#ffd76a", "#20202a"), False),
    ("pebble", "golem", ("#7a8290", "#b8c0cc", "#20202a"), False),
    ("gusto", "flitter", ("#a8d8e8", "#ffffff", "#20202a"), False),
    ("mimicap", "mimic", ("#a0682e", "#f4c542", "#20202a"), False),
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
POSES = ["0", "1", "2", "3", "action", "hurt", "cheer", "idle"]
POSE_MODES = {"0": "idle", "1": "walk1", "2": "walk2", "3": "walk3", "action": "action",
              "hurt": "hurt", "cheer": "cheer", "idle": "idle1"}

entries = []

print("Rendering cogmice...")
for bro_id, builder in BROTHERS:
    clear()
    sh.object_outline_color = (0.03, 0.04, 0.08)
    root, ll, lr, al, ar = builder()
    set_camera(12, 5.4, 2.2)
    for pose in POSES:
        pose_bro(root, ll, lr, al, ar, POSE_MODES[pose], bro_id)
        path = os.path.join(TMP, f"bro-{bro_id}-{pose}.png")
        render(path, BRO_W, BRO_H)
        entries.append((f"bro/{bro_id}/{pose}", path, BRO_W, BRO_H))

GLB_DIR = os.environ.get("TWIN_GLB_DIR")
if GLB_DIR:
    # Bake-off only: export the battle line-up as low-poly GLB for a real-time test.
    os.makedirs(GLB_DIR, exist_ok=True)
    for bro_id, builder in BROTHERS:
        clear()
        r, ll, lr, al, ar = builder()
        pose_bro(r, ll, lr, al, ar, "idle", bro_id)
        bpy.ops.export_scene.gltf(filepath=os.path.join(GLB_DIR, f"{bro_id}.glb"), export_format="GLB", export_apply=True)
    for enemy_id, arch, colors, boss in ENEMIES[:3]:
        clear()
        build_enemy(enemy_id, arch, colors, boss)
        bpy.ops.export_scene.gltf(filepath=os.path.join(GLB_DIR, f"{enemy_id}.glb"), export_format="GLB", export_apply=True)

print("Rendering enemies...")
for enemy_id, arch, colors, boss in ENEMIES:
    clear()
    root = build_enemy(enemy_id, arch, colors, boss)
    root.rotation_euler = (0, 0, ENEMY_TURN)
    # Very dark bodies get a pale rim so they stay readable on dark areas.
    sh.object_outline_color = srgb("#d8d0f0") if luminance(colors[0]) < 0.3 else (0.03, 0.04, 0.08)
    set_camera(12, 4.3, 1.85)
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
CELL_W, CELL_H = 34 * SCALE, 30 * SCALE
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

atlas_path = os.path.join(TMP, "atlas.png")
json_path = os.path.join(OUT_DIR, "atlas.json")
save_rgba(atlas, atlas_path)
# The game loads a WebP (much smaller than PNG at 3x); cwebp keeps full alpha.
import shutil
import subprocess
webp_path = os.path.join(OUT_DIR, "atlas.webp")
if shutil.which("cwebp"):
    subprocess.run(["cwebp", "-quiet", "-q", "88", "-alpha_q", "100", "-m", "6", atlas_path, "-o", webp_path], check=True)
else:
    raise SystemExit("cwebp not found: install libwebp to build the sprite atlas")
old_png = os.path.join(OUT_DIR, "atlas.png")
if os.path.exists(old_png):
    os.remove(old_png)
with open(json_path, "w") as fh:
    json.dump({"scale": SCALE, "frames": frames}, fh, separators=(",", ":"))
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
make_sheet(bro_items, 8, 1, os.path.join(PREVIEW_DIR, "brothers.png"))
make_sheet(enemy_items, 5, 1, os.path.join(PREVIEW_DIR, "enemies.png"))
make_sheet(boss_items, 5, 1, os.path.join(PREVIEW_DIR, "bosses.png"))
print("DONE")
