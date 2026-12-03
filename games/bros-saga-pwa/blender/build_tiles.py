"""
BROS. SAGA - overworld tile atlas.

Builds 16x16 ground and wall tiles for every area plus a 16x22 exit arch, then
packs them into one PNG atlas with a JSON frame table.

Run:
    /Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
        --background --factory-startup --python blender/build_tiles.py

Outputs:
    public/art/tiles/atlas.png
    public/art/tiles/atlas.json
    /tmp/bros-tiles-preview/{ground,walls,doors}.png
"""
import bpy
import json
import math
import os
import random
import tempfile
import zlib

import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "art", "tiles")
PREVIEW_DIR = os.path.join(tempfile.gettempdir(), "bros-tiles-preview")
TMP = tempfile.mkdtemp(prefix="bros-tiles-")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

TILE = 16
DOOR_W, DOOR_H = 16, 22
NPC_W, NPC_H = 16, 24

# id, ground, wall, accent, ground theme, wall theme
AREAS = [
    ("plains", "#5e9a52", "#3b6b3a", "#f4e08a", "grass", "hedge"),
    ("forest", "#3f6b48", "#24402f", "#9fd88a", "grass", "hedge"),
    ("town", "#a89584", "#6b5f58", "#ffd9a8", "stone", "stone"),
    ("cavern", "#5a4038", "#33241f", "#ff9a5a", "lava", "stone"),
    ("harbour", "#5a7890", "#344a60", "#c8e8ff", "wet", "wetstone"),
    ("keep", "#6a6278", "#3a3450", "#ffe9a0", "stone", "stone"),
    ("dune", "#c2a066", "#8a6c3c", "#f6e0a8", "sand", "sandstone"),
    ("frost", "#b8d4e4", "#6a92ad", "#ffffff", "snow", "ice"),
    ("citadel", "#8f80b8", "#544480", "#f0e8ff", "stone", "stone"),
    ("sunken", "#4a7080", "#2a4a58", "#c8e8f0", "wet", "wetstone"),
    ("clockworks", "#8a7a5a", "#5a4c34", "#f6e0a8", "metal", "metal"),
    ("stormpeak", "#5a6a9a", "#3a4570", "#e8f0ff", "stone", "stone"),
    ("nightgate", "#3a3050", "#221a38", "#f4c542", "dark", "darkstone"),
]

# ---------------------------------------------------------------------------
# scene / helpers
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.render_aa = "OFF"
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 100
scene.view_settings.view_transform = "Standard"
sh = scene.display.shading
sh.light = "FLAT"
sh.color_type = "MATERIAL"
sh.show_shadows = False
sh.show_cavity = False
sh.show_object_outline = False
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


def cube(name, loc, size, color, rot_z=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = size
    o.location = loc
    if rot_z:
        o.rotation_euler = (0, 0, rot_z)
    o.data.materials.append(mat(color))
    return o


def sphere(name, loc, r, color, scale=(1, 1, 1), seg=12, ring=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    o.location = loc
    o.data.materials.append(mat(color))
    return o


def cyl(name, loc, r, d, color, verts=10):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d)
    o = bpy.context.object
    o.name = name
    o.location = loc
    o.data.materials.append(mat(color))
    return o


def cone(name, loc, r1, r2, d, color, verts=8, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    o.location = loc
    o.data.materials.append(mat(color))
    return o


def top_down_camera():
    cam_data.ortho_scale = TILE
    cam.location = (0, 0, 20)
    cam.rotation_euler = (0, 0, 0)


def front_camera(height=DOOR_H):
    cam_data.ortho_scale = height
    cam.location = (0, -20, height / 2)
    cam.rotation_euler = (math.radians(90), 0, 0)


def render(path, w, h, transparent):
    scene.render.film_transparent = transparent
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def half(v):
    """Snap to the nearest half unit so 1px details land on pixel centres."""
    return round(v * 2) / 2


def area_seed(area_id, variant, salt=0):
    return zlib.crc32(f"{area_id}:{variant}:{salt}".encode())


def rnd_pos(rng, margin=5.5):
    return half(rng.uniform(-margin, margin))


# ---------------------------------------------------------------------------
# ground tiles
# ---------------------------------------------------------------------------
def ground_base(ground):
    cube("ground", (0, 0, -0.5), (TILE + 0.8, TILE + 0.8, 1.0), ground)


def grass_blades(root, ground, rng, count=4):
    for _ in range(count):
        x, y = rnd_pos(rng), rnd_pos(rng)
        col = shade_hex(ground, rng.choice((1.18, 1.1, 0.84)))
        for i in range(rng.randint(2, 3)):
            cube("blade", (half(x + i * 0.9 - 0.9), half(y + rng.uniform(-0.4, 0.4)), 0.12),
                 (0.8, rng.uniform(1.6, 2.6), 0.1), col, rot_z=rng.uniform(-0.35, 0.35))


def pebble(ground, rng, color=None):
    x, y = rnd_pos(rng), rnd_pos(rng)
    sphere("pebble", (x, y, 0.18), rng.uniform(0.65, 1.05),
           color or shade_hex(ground, rng.choice((0.72, 1.2))), scale=(1, 0.8, 0.45))


def flower(ground, accent, rng):
    x, y = rnd_pos(rng), rnd_pos(rng)
    cube("stem", (x, half(y - 0.5), 0.16), (0.7, 1.0, 0.1), shade_hex(ground, 0.75))
    sphere("petal", (x, y, 0.28), 0.6, accent, scale=(1, 1, 0.4))


def grass_tile(ground, accent, flavor, rng):
    ground_base(ground)
    grass_blades(None, ground, rng, rng.randint(3, 5))
    if flavor == "forest":
        if rng.random() < 0.35:
            x, y = rnd_pos(rng), rnd_pos(rng)
            cube("mush_stem", (x, y, 0.2), (0.8, 0.8, 0.5), shade_hex(ground, 1.3))
            sphere("mush_cap", (x, y, 0.55), 0.9, accent, scale=(1, 1, 0.45))
        else:
            pebble(ground, rng)
    else:
        if rng.random() < 0.06:
            flower(ground, accent, rng)
        if rng.random() < 0.4:
            pebble(ground, rng)


def stone_tile(ground, accent, flavor, rng):
    ground_base(ground)
    # flagstone joints
    for _ in range(rng.randint(1, 2)):
        if rng.random() < 0.5:
            x = half(rng.uniform(-4, 4))
            cube("joint", (x, 0, 0.12), (0.7, TILE, 0.1), shade_hex(ground, 0.82))
        else:
            y = half(rng.uniform(-4, 4))
            cube("joint", (0, y, 0.12), (TILE, 0.7, 0.1), shade_hex(ground, 0.82))
    # cracks
    for _ in range(rng.randint(2, 4)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("crack", (x, y, 0.14), (0.7, rng.uniform(1.6, 3.2), 0.1),
             shade_hex(ground, 0.74), rot_z=rng.uniform(-0.8, 0.8))
    # chips / veins
    if flavor in ("citadel", "keep", "stormpeak") or rng.random() < 0.5:
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("chip", (x, y, 0.16), (rng.uniform(0.8, 1.4), 0.7, 0.1),
             shade_hex(ground, 1.22), rot_z=rng.uniform(-0.7, 0.7))
    if rng.random() < 0.5:
        pebble(ground, rng)
    if flavor in ("town", "keep") and rng.random() < 0.35:
        sphere("moss", (rnd_pos(rng), rnd_pos(rng), 0.2), 0.8,
               shade_hex(accent, 0.8), scale=(1, 1, 0.35))
    if flavor in ("nightgate", "keep") and rng.random() < 0.35:
        sphere("gem", (rnd_pos(rng), rnd_pos(rng), 0.18), 0.55, accent,
               scale=(1, 1, 0.4), seg=8, ring=6)


def sand_tile(ground, accent, flavor, rng):
    ground_base(ground)
    for _ in range(rng.randint(2, 4)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("ripple", (x, y, 0.12), (rng.uniform(2.0, 4.0), 0.7, 0.1),
             shade_hex(ground, rng.choice((1.16, 0.86))), rot_z=rng.uniform(-0.25, 0.25))
    for _ in range(rng.randint(1, 3)):
        pebble(ground, rng, shade_hex(ground, rng.choice((0.72, 1.25))))
    if rng.random() < 0.4:
        sphere("bone", (rnd_pos(rng), rnd_pos(rng), 0.2), 0.7, "#efe0c0", scale=(1.2, 1, 0.4))


def snow_tile(ground, accent, flavor, rng):
    ground_base(ground)
    for _ in range(rng.randint(2, 4)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        sphere("snow", (x, y, 0.18), rng.uniform(1.0, 2.0), shade_hex(ground, 1.12),
               scale=(1, 0.8, 0.35), seg=10, ring=6)
    for _ in range(rng.randint(1, 2)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("ice_crack", (x, y, 0.2), (0.7, rng.uniform(1.8, 3.2), 0.1),
             shade_hex(ground, 0.78), rot_z=rng.uniform(-0.9, 0.9))
    if rng.random() < 0.7:
        sphere("sparkle", (rnd_pos(rng), rnd_pos(rng), 0.25), 0.55, accent, scale=(1, 1, 0.4))


def metal_tile(ground, accent, flavor, rng):
    ground_base(ground)
    # seams
    cube("seam", (0, half(rng.uniform(-4, 4)), 0.12), (TILE, 0.7, 0.1), shade_hex(ground, 0.74))
    cube("seam", (half(rng.uniform(-4, 4)), 0, 0.12), (0.7, TILE, 0.1), shade_hex(ground, 0.74))
    # rivets
    for x in (-5.5, 5.5):
        for y in (-5.5, 5.5):
            cyl("rivet", (x, y, 0.2), 0.7, 0.2, accent, verts=8)
    if rng.random() < 0.6:
        x, y = rnd_pos(rng, 4.0), rnd_pos(rng, 4.0)
        cyl("gear", (x, y, 0.22), 1.4, 0.2, shade_hex(ground, 1.25), verts=8)
        cyl("gear_hole", (x, y, 0.3), 0.5, 0.2, shade_hex(ground, 0.65), verts=8)


def lava_tile(ground, accent, flavor, rng):
    ground_base(ground)
    for _ in range(rng.randint(2, 3)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("crack", (x, y, 0.12), (0.8, rng.uniform(2.0, 4.0), 0.1),
             shade_hex(ground, 0.55), rot_z=rng.uniform(-0.8, 0.8))
    for _ in range(rng.randint(1, 2)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("ember", (x, y, 0.18), (rng.uniform(0.8, 1.6), 0.7, 0.1), accent,
             rot_z=rng.uniform(-0.8, 0.8))
    if rng.random() < 0.5:
        pebble(ground, rng, shade_hex(ground, 0.7))


def wet_tile(ground, accent, flavor, rng):
    ground_base(ground)
    for _ in range(rng.randint(1, 2)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        sphere("puddle", (x, y, 0.14), rng.uniform(1.4, 2.4), shade_hex(accent, 0.82),
               scale=(1.3, 1, 0.28), seg=12, ring=6)
    for _ in range(rng.randint(2, 4)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("wet_line", (x, y, 0.12), (rng.uniform(1.2, 2.4), 0.7, 0.1),
             shade_hex(ground, 0.75), rot_z=rng.uniform(-0.6, 0.6))
    pebble(ground, rng, shade_hex(ground, 0.7))


def dark_tile(ground, accent, flavor, rng):
    ground_base(ground)
    for _ in range(rng.randint(2, 3)):
        x, y = rnd_pos(rng), rnd_pos(rng)
        cube("crack", (x, y, 0.12), (0.7, rng.uniform(2.0, 4.0), 0.1),
             shade_hex(ground, 0.55), rot_z=rng.uniform(-0.9, 0.9))
    for _ in range(rng.randint(1, 3)):
        sphere("gold", (rnd_pos(rng), rnd_pos(rng), 0.2), 0.55, accent,
               scale=(1, 1, 0.4), seg=8, ring=6)


GROUND = {
    "grass": grass_tile,
    "stone": stone_tile,
    "sand": sand_tile,
    "snow": snow_tile,
    "metal": metal_tile,
    "lava": lava_tile,
    "wet": wet_tile,
    "dark": dark_tile,
}


# ---------------------------------------------------------------------------
# wall tiles
# ---------------------------------------------------------------------------
def wall_base(wall):
    dark = luminance(wall) < 0.22
    top = shade_hex(wall, 1.18) if dark else wall
    cube("wall_base", (0, 0, 0.6), (TILE + 0.8, TILE + 0.8, 1.2), shade_hex(wall, 0.9 if dark else 0.8))
    cube("wall_top", (0, 0, 1.35), (TILE - 2.4, TILE - 2.4, 0.3), top)
    # fake bevel: light on top/left, dark on bottom/right
    cube("bevel_t", (0, 6.9, 1.52), (TILE - 2.4, 0.8, 0.06), shade_hex(wall, 1.9 if dark else 1.32))
    cube("bevel_l", (-6.9, 0, 1.52), (0.8, TILE - 2.4, 0.06), shade_hex(wall, 1.6 if dark else 1.2))
    cube("bevel_b", (0, -6.9, 1.52), (TILE - 2.4, 0.8, 0.06), shade_hex(wall, 0.72 if dark else 0.68))
    cube("bevel_r", (6.9, 0, 1.52), (0.8, TILE - 2.4, 0.06), shade_hex(wall, 0.8 if dark else 0.74))


def hedge_tile(wall, accent, flavor, rng):
    wall_base(wall)
    for _ in range(rng.randint(5, 7)):
        x, y = rnd_pos(rng, 4.6), rnd_pos(rng, 4.6)
        sphere("leaf", (x, y, 1.75), rng.uniform(1.6, 2.4),
               shade_hex(wall, rng.choice((1.3, 1.65, 1.1))),
               scale=(1, 0.9, 0.55), seg=12, ring=8)
    for _ in range(rng.randint(0, 2)):
        sphere("berry", (rnd_pos(rng, 4.5), rnd_pos(rng, 4.5), 2.0), 0.55, accent,
               scale=(1, 1, 0.6), seg=8, ring=6)


def stone_wall_tile(wall, accent, flavor, rng):
    wall_base(wall)
    # brick joints
    for y in (-2.5, 2.5):
        cube("joint", (0, y, 1.56), (TILE - 3.2, 0.7, 0.08), shade_hex(wall, 0.76))
    for x in (-3.5, 3.5):
        cube("joint", (x, 0, 1.56), (0.7, TILE - 3.2, 0.08), shade_hex(wall, 0.76))
    for _ in range(rng.randint(1, 3)):
        x, y = rnd_pos(rng, 4.4), rnd_pos(rng, 4.4)
        cube("crack", (x, y, 1.6), (0.8, rng.uniform(1.8, 3.4), 0.08),
             shade_hex(wall, 0.55), rot_z=rng.uniform(-0.8, 0.8))
    if rng.random() < 0.6:
        sphere("moss", (rnd_pos(rng, 4.5), rnd_pos(rng, 4.5), 1.62), 1.1,
               shade_hex(accent, 0.8), scale=(1.2, 1, 0.25), seg=10, ring=6)
    if flavor == "stone" and rng.random() < 0.5:
        sphere("gem", (rnd_pos(rng, 4.4), rnd_pos(rng, 4.4), 1.7), 0.6, accent,
               scale=(1, 1, 0.5), seg=8, ring=6)


def sandstone_tile(wall, accent, flavor, rng):
    wall_base(wall)
    for y in (-3.5, 0, 3.5):
        cube("layer", (0, y, 1.56), (TILE - 3.0, 0.7, 0.08), shade_hex(wall, 0.72))
    for _ in range(rng.randint(1, 2)):
        x, y = rnd_pos(rng, 4.4), rnd_pos(rng, 4.4)
        cube("chip", (x, y, 1.62), (rng.uniform(1.2, 2.2), 0.8, 0.08),
             shade_hex(wall, 1.22), rot_z=rng.uniform(-0.6, 0.6))
    if rng.random() < 0.5:
        sphere("gem", (rnd_pos(rng, 4.4), rnd_pos(rng, 4.4), 1.7), 0.6, accent,
               scale=(1, 1, 0.5), seg=8, ring=6)


def ice_tile(wall, accent, flavor, rng):
    wall_base(wall)
    for _ in range(rng.randint(2, 4)):
        x, y = rnd_pos(rng, 4.4), rnd_pos(rng, 4.4)
        cube("ice_crack", (x, y, 1.58), (0.7, rng.uniform(2.0, 4.0), 0.08),
             shade_hex(wall, 1.35), rot_z=rng.uniform(-0.9, 0.9))
    if rng.random() < 0.8:
        sphere("sparkle", (rnd_pos(rng, 4.3), rnd_pos(rng, 4.3), 1.68), 0.7, accent,
               scale=(1, 1, 0.4), seg=8, ring=6)


def metal_wall_tile(wall, accent, flavor, rng):
    wall_base(wall)
    cube("seam", (0, 0, 1.56), (TILE - 3.2, 0.7, 0.08), shade_hex(wall, 0.62))
    for x in (-4.5, 4.5):
        for y in (-4.5, 4.5):
            cyl("rivet", (x, y, 1.62), 0.7, 0.2, accent, verts=8)
    if rng.random() < 0.6:
        x, y = rnd_pos(rng, 3.6), rnd_pos(rng, 3.6)
        cyl("gear", (x, y, 1.6), 1.5, 0.2, shade_hex(wall, 1.25), verts=8)
        cyl("gear_hole", (x, y, 1.7), 0.5, 0.2, shade_hex(wall, 0.55), verts=8)


def wetstone_tile(wall, accent, flavor, rng):
    stone_wall_tile(wall, accent, "wetstone", rng)
    for _ in range(rng.randint(1, 2)):
        sphere("puddle", (rnd_pos(rng, 4.4), rnd_pos(rng, 4.4), 1.64), rng.uniform(0.9, 1.5),
               shade_hex(accent, 0.8), scale=(1.3, 1, 0.2), seg=10, ring=6)


def darkstone_tile(wall, accent, flavor, rng):
    stone_wall_tile(wall, accent, "darkstone", rng)
    for _ in range(rng.randint(2, 4)):
        sphere("gold", (rnd_pos(rng, 4.4), rnd_pos(rng, 4.4), 1.66), 0.55, accent,
               scale=(1, 1, 0.4), seg=8, ring=6)


WALL = {
    "hedge": hedge_tile,
    "stone": stone_wall_tile,
    "sandstone": sandstone_tile,
    "ice": ice_tile,
    "metal": metal_wall_tile,
    "wetstone": wetstone_tile,
    "darkstone": darkstone_tile,
}


# ---------------------------------------------------------------------------
# door arch
# ---------------------------------------------------------------------------
def build_npc(accent, wall):
    robe = "#3a4a6a"
    robe_dark = "#2a3650"
    wood = "#6b4423"
    skin = "#e8c8a8"
    boot = "#2a2018"
    for s in (-1, 1):
        cube("foot", (s * 1.1, -0.6, 0.5), (1.5, 2.0, 1.0), boot)
    cone("robe", (0, 0, 7.0), 3.2, 2.0, 12.0, robe, verts=14)
    cube("belt", (0, -2.55, 7.4), (3.8, 0.5, 0.8), accent)
    for s in (-1, 1):
        cube("arm", (s * 2.55, -0.2, 7.6), (1.3, 1.5, 4.2), robe)
        sphere("hand", (s * 2.9, -1.0, 5.3), 0.55, skin, scale=(1, 0.9, 0.9), seg=10, ring=6)
    sphere("hood", (0, 0, 15.0), 2.6, robe_dark, scale=(1, 0.95, 1.1), seg=16, ring=10)
    cone("hood_tip", (0, 0.4, 17.2), 1.8, 0, 2.2, robe_dark, verts=10)
    sphere("face", (0, -2.2, 14.8), 1.6, "#171521", scale=(0.9, 0.3, 1.0), seg=12, ring=8)
    for x in (-0.55, 0.55):
        sphere("eye", (x, -2.58, 15.05), 0.25, "#f4e6c0", scale=(1, 0.4, 1), seg=8, ring=6)
    cyl("staff", (3.3, -0.2, 8.0), 0.28, 15.0, wood, verts=8)
    cyl("staff_collar", (3.3, -0.2, 15.3), 0.55, 0.5, accent, verts=8)
    sphere("orb", (3.3, -0.2, 16.4), 0.95, accent, seg=12, ring=8)
    cube("satchel", (-2.8, -1.8, 5.2), (1.5, 0.9, 1.8), wood)


def render_npc(area, path):
    clear()
    sh.show_object_outline = True
    build_npc(area[3], area[2])
    front_camera(NPC_H)
    render(path, NPC_W, NPC_H, True)


def build_door(ground, wall, accent):
    # steps
    cube("step", (0, 0, 0.5), (14.0, 2.0, 1.0), shade_hex(ground, 0.88))
    cube("step2", (0, -0.4, 1.0), (11.0, 1.6, 0.6), shade_hex(ground, 1.06))
    # pillars
    for s in (-1, 1):
        x = s * 5.4
        cube("pillar", (x, 0, 6.4), (2.6, 1.6, 11.2), wall)
        cube("pillar_light", (x - 0.7, 0, 6.4), (0.5, 1.65, 10.8), shade_hex(wall, 1.25))
        cube("pillar_dark", (x + 0.9, 0, 6.4), (0.5, 1.65, 10.8), shade_hex(wall, 0.68))
        sphere("gem", (x, -0.9, 8.8), 0.65, accent, scale=(1, 0.6, 1), seg=8, ring=6)
    # lintel and keystone
    cube("lintel", (0, 0, 13.2), (13.4, 1.7, 2.4), wall)
    cube("lintel_light", (0, 0, 14.5), (13.0, 1.75, 0.5), shade_hex(wall, 1.25))
    cube("keystone", (0, -0.5, 14.3), (2.0, 0.8, 1.8), accent)
    sphere("top_gem", (0, -0.8, 15.5), 0.7, accent, scale=(1, 0.6, 1), seg=8, ring=6)
    # dark doorway and a faint inner arch
    cube("doorway", (0, -0.7, 6.0), (8.2, 0.5, 10.2), "#14121c")
    cube("door_arch_t", (0, -0.95, 10.8), (8.8, 0.4, 0.8), accent)
    for s in (-1, 1):
        cube("door_arch_s", (s * 4.1, -0.95, 6.0), (0.7, 0.4, 9.6), shade_hex(accent, 0.85))
    cube("glow", (0, -1.0, 3.0), (5.4, 0.3, 0.8), shade_hex(accent, 0.75))


# ---------------------------------------------------------------------------
# render tiles
# ---------------------------------------------------------------------------
def render_tile(area, theme, variant, kind, path, transparent=False, outline=False):
    clear()
    ground, wall, accent = area[1], area[2], area[3]
    sh.show_object_outline = outline
    if kind == "ground":
        GROUND[theme](ground, accent, area[0], random.Random(area_seed(area[0], variant)))
        top_down_camera()
        render(path, TILE, TILE, False)
    elif kind == "wall":
        WALL[theme](wall, accent, area[0], random.Random(area_seed(area[0], variant, 7)))
        top_down_camera()
        render(path, TILE, TILE, False)
    else:
        build_door(ground, wall, accent)
        front_camera()
        render(path, DOOR_W, DOOR_H, True)


entries = []
ground_entries = []
wall_entries = []
door_entries = []
npc_entries = []

print("Rendering ground and wall tiles...")
for area in AREAS:
    area_id, ground, wall, accent, gtheme, wtheme = area
    for v in range(4):
        path = os.path.join(TMP, f"ground-{area_id}-{v}.png")
        render_tile(area, gtheme, v, "ground", path, transparent=False, outline=False)
        key = f"ground/{area_id}/{v}"
        entries.append((key, path, TILE, TILE))
        ground_entries.append((key, path, TILE, TILE))
    for v in range(2):
        path = os.path.join(TMP, f"wall-{area_id}-{v}.png")
        render_tile(area, wtheme, v, "wall", path, transparent=False, outline=True)
        key = f"wall/{area_id}/{v}"
        entries.append((key, path, TILE, TILE))
        wall_entries.append((key, path, TILE, TILE))

print("Rendering doors...")
for area in AREAS:
    area_id = area[0]
    path = os.path.join(TMP, f"door-{area_id}.png")
    render_tile(area, "", 0, "door", path, transparent=True, outline=True)
    key = f"door/{area_id}"
    entries.append((key, path, DOOR_W, DOOR_H))
    door_entries.append((key, path, DOOR_W, DOOR_H))

print("Rendering NPCs...")
for area in AREAS:
    area_id = area[0]
    path = os.path.join(TMP, f"npc-{area_id}.png")
    render_npc(area, path)
    key = f"npc/{area_id}"
    entries.append((key, path, NPC_W, NPC_H))
    npc_entries.append((key, path, NPC_W, NPC_H))


# ---------------------------------------------------------------------------
# packing
# ---------------------------------------------------------------------------
def load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    return buf.reshape(h, w, 4)[::-1].copy()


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
CELL_W, CELL_H = TILE + 2, DOOR_H + 2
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


def make_sheet(items, cols, scale, path, bg_hex="#242a36"):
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


make_sheet(ground_entries, 8, 8, os.path.join(PREVIEW_DIR, "ground.png"))
make_sheet(wall_entries, 8, 8, os.path.join(PREVIEW_DIR, "walls.png"))
make_sheet(door_entries, 7, 6, os.path.join(PREVIEW_DIR, "doors.png"))
make_sheet(npc_entries, 7, 6, os.path.join(PREVIEW_DIR, "npcs.png"))
print("DONE")
