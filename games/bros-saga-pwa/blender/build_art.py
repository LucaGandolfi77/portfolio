"""
TWINSPARK SAGA — Blender art pipeline.

Builds one low-poly, front-facing diorama per area, renders it at the game's
native 480x270, then renders the title/key art (Nib & Tock under the Clockstar
gear) and the PWA icons.

Run headless:
    blender --background --factory-startup --python blender/build_art.py

The script is deterministic: every area has its own seed, so re-running it
produces the same art.
"""

import bpy
import math
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_AREAS = os.path.join(ROOT, "public", "art", "areas")
OUT_UI = os.path.join(ROOT, "public", "art", "ui")
BLEND_PATH = os.path.join(ROOT, "blender", "bros-saga.blend")
os.makedirs(OUT_AREAS, exist_ok=True)
os.makedirs(OUT_UI, exist_ok=True)

# ---------------------------------------------------------------------------
# scene / render defaults
# ---------------------------------------------------------------------------

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.render_aa = "OFF"
shading = scene.display.shading
shading.light = "FLAT"
shading.color_type = "MATERIAL"
shading.background_type = "VIEWPORT"
shading.show_shadows = False
shading.show_cavity = False
shading.show_object_outline = True
shading.object_outline_color = (0.04, 0.05, 0.09)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.compression = 100
scene.render.film_transparent = False

camera_data = bpy.data.cameras.new("Camera")
camera = bpy.data.objects.new("Camera", camera_data)
scene.collection.objects.link(camera)
camera_data.type = "ORTHO"
camera_data.ortho_scale = 16.0
camera.location = (0, -20, 0.8)
camera.rotation_euler = (math.radians(90), 0, 0)
scene.camera = camera


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------

def _srgb(hexstr):
    h = hexstr.lstrip("#")
    channels = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(
        (v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
        for v in channels
    )


_materials = {}


def material(hexstr):
    if hexstr in _materials:
        return _materials[hexstr]
    mat = bpy.data.materials.new("m_" + hexstr.lstrip("#"))
    mat.diffuse_color = (*_srgb(hexstr), 1.0)
    mat.roughness = 1.0
    _materials[hexstr] = mat
    return mat


def shade(hexstr, amount):
    h = hexstr.lstrip("#")
    values = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    values = [max(0, min(255, v + amount)) for v in values]
    return "#%02x%02x%02x" % tuple(values)


def _finish(obj, color, rot):
    obj.rotation_euler = rot
    obj.data.materials.append(material(color))
    return obj


def cube(name, loc, size, color, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    return _finish(obj, color, rot)


def cone(name, loc, r1, r2, depth, color, verts=8, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc
    )
    obj = bpy.context.object
    obj.name = name
    return _finish(obj, color, rot)


def cylinder(name, loc, radius, depth, color, verts=12, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=loc
    )
    obj = bpy.context.object
    obj.name = name
    return _finish(obj, color, rot)


def sphere(name, loc, radius, color, subdiv=1):
    bpy.ops.mesh.primitive_ico_sphere_add(
        subdivisions=subdiv, radius=radius, location=loc
    )
    obj = bpy.context.object
    obj.name = name
    return _finish(obj, color, (0, 0, 0))


def uvsphere(name, loc, radius, color, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=20, ring_count=12, radius=radius, location=loc
    )
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    return _finish(obj, color, (0, 0, 0))


def ground(base, top, y=9.7, z=0.0):
    # A thin vertical wall, not a solid block: props and ground speckle live in
    # front of it (smaller y) and stay visible.
    cube("ground", (0, y, z - 3.2), (40, 0.6, 6.4), base)
    cube("ground_top", (0, y - 0.15, z + 0.06), (40, 0.9, 0.12), top)


def hill(x, w, h, color, y=20, z=0.0):
    cone("hill", (x, y, z + h / 2 - 0.1), w, 0.0, h, color, verts=5)


def pine(x, s, trunk, leaf, y=12, z=0.0):
    cube("trunk", (x, y, z + 0.45 * s), (0.2 * s, 0.2 * s, 0.9 * s), trunk)
    cone("pine1", (x, y, z + 1.35 * s), 0.9 * s, 0.0, 1.7 * s, leaf, verts=6)
    cone("pine2", (x, y, z + 2.15 * s), 0.68 * s, 0.0, 1.4 * s, leaf, verts=6)


def round_tree(x, s, trunk, leaf, y=12, z=0.0):
    cube("trunk", (x, y, z + 0.5 * s), (0.22 * s, 0.22 * s, 1.0 * s), trunk)
    sphere("canopy", (x, y, z + 1.6 * s), 1.0 * s, leaf, subdiv=1)


def rock(x, s, color, y=5, z=0.0):
    sphere("rock", (x, y, z + 0.3 * s), s, color, subdiv=1)


def bush(x, s, color, y=6, z=0.0):
    sphere("bush", (x, y, z + 0.35 * s), 0.7 * s, color, subdiv=1)


def cloud(x, z, s, color="#ffffff", y=26):
    for dx, dz, r in ((-0.5, 0.0, 0.5), (0.0, 0.15, 0.65), (0.5, 0.0, 0.45)):
        sphere("cloud", (x + dx * s, y, z + dz * s), r * s, color, subdiv=2)


def star(x, z, s=0.06, color="#ffffff", y=30):
    cube("star", (x, y, z), (s, s, s), color)


def sun(x, z, r, color, y=30):
    sphere("sun", (x, y, z), r, color, subdiv=3)


def moon(x, z, r, color, y=30):
    sphere("moon", (x, y, z), r, color, subdiv=3)


def flower(x, color, y=4, z=0.0):
    cube("stem", (x, y, z + 0.18), (0.03, 0.03, 0.36), "#3d6b34")
    cube("petal", (x, y, z + 0.4), (0.12, 0.12, 0.1), color)


def house(x, w, h, wall, roof, y=14, z=0.0, roof_h=None):
    roof_h = roof_h if roof_h is not None else w * 0.55
    cube("house", (x, y, z + h / 2), (w, w * 0.9, h), wall)
    cone(
        "roof",
        (x, y, z + h + roof_h / 2),
        w * 0.78,
        0.0,
        roof_h,
        roof,
        verts=4,
        rot=(0, 0, math.radians(45)),
    )


def tower(x, w, h, wall, roof, y=16, z=0.0):
    cube("tower", (x, y, z + h / 2), (w, w, h), wall)
    cube("tower_top", (x, y, z + h + 0.12), (w * 1.18, w * 1.18, 0.24), shade(wall, 18))
    cone(
        "tower_roof",
        (x, y, z + h + 0.9),
        w * 0.95,
        0.0,
        1.4,
        roof,
        verts=4,
        rot=(0, 0, math.radians(45)),
    )


def banner(x, z, color, y=16, h=1.4):
    cube("banner_pole", (x, y, z + h / 2), (0.06, 0.06, h), "#3a2a20")
    cube("banner", (x + 0.22, y, z + h * 0.72), (0.38, 0.04, h * 0.5), color)


def crystal(x, z, s, color, y=8):
    cone("crystal", (x, y, z + s * 0.9), s * 0.45, 0.0, s * 1.8, color, verts=5)
    cone(
        "crystal2",
        (x + s * 0.55, y + 0.2, z + s * 0.55),
        s * 0.28,
        0.0,
        s * 1.1,
        shade(color, 20),
        verts=5,
        rot=(0, math.radians(18), 0),
    )


def gear(x, z, r, color, y=10, teeth=8):
    cylinder("gear", (x, y, z), r, 0.22, color, verts=16, rot=(math.radians(90), 0, 0))
    cylinder(
        "gear_hub", (x, y - 0.13, z), r * 0.32, 0.1, shade(color, -30),
        verts=12, rot=(math.radians(90), 0, 0),
    )
    for i in range(teeth):
        angle = (2 * math.pi / teeth) * i
        tx = x + math.cos(angle) * r * 1.08
        tz = z + math.sin(angle) * r * 1.08
        cube(
            "tooth",
            (tx, y, tz),
            (r * 0.3, 0.22, r * 0.18),
            color,
            rot=(0, -angle, 0),
        )


def lightning(x, z, h, color="#fff2b0", y=18):
    points = [(x, z), (x + 0.35, z - h * 0.28), (x - 0.1, z - h * 0.5),
              (x + 0.4, z - h * 0.78), (x + 0.1, z - h)]
    for i in range(len(points) - 1):
        x1, z1 = points[i]
        x2, z2 = points[i + 1]
        cube(
            "bolt",
            ((x1 + x2) / 2, y, (z1 + z2) / 2),
            (0.08, 0.08, math.hypot(x2 - x1, z2 - z1)),
            color,
            rot=(0, math.atan2(x2 - x1, z2 - z1), 0),
        )


def sea(base, top, y=9.7):
    cube("sea", (0, y, -1.6), (40, 0.6, 3.2), base)
    for i, z in enumerate((-0.25, -0.7, -1.15, -1.6)):
        cube("wave", (0, y - 0.45, z), (40, 0.4, 0.12), shade(top, -i * 8))


def ground_texture(area_id, base, z_min=-3.3, z_max=-0.18, y_min=2.2, y_max=7.5,
                   count=80, pebbles=22, scale=1.0):
    """Deterministic grass/stone speckle so the ground band is not a flat slab."""
    rnd = random.Random(sum(ord(c) * (i + 1) for i, c in enumerate(area_id)))
    for _ in range(count):
        x = rnd.uniform(-8.5, 8.5)
        z = rnd.uniform(z_min, z_max)
        w = rnd.choice((0.04, 0.06, 0.08)) * scale
        h = rnd.choice((0.08, 0.12, 0.17)) * scale
        col = shade(base, rnd.choice((-24, -18, -10, 10, 16, 24)))
        if os.environ.get("BROS_DEBUG_TUFT"):
            col = "#ff00ff"
        cube("tuft", (x, rnd.uniform(y_min, y_max), z), (w, 0.03, h), col)
    for _ in range(pebbles):
        x = rnd.uniform(-8.5, 8.5)
        z = rnd.uniform(z_min, z_max)
        s = rnd.uniform(0.04, 0.1) * scale
        cube("pebble", (x, rnd.uniform(y_min, y_max), z), (s, 0.03, s * 0.7),
             shade(base, rnd.choice((-30, 28))))
    cube("ground_far", (0, 6.4, -0.2), (40, 1.4, 0.22), shade(base, 10))
    cube("ground_near", (0, 2.0, -3.05), (40, 1.2, 1.3), shade(base, -16))


def fence(x1, x2, z, y, color, posts=5):
    for i in range(posts):
        x = x1 + (x2 - x1) * i / (posts - 1)
        cube("fence_post", (x, y, z + 0.5), (0.12, 0.12, 1.0), color)
    cube("fence_rail_a", ((x1 + x2) / 2, y, z + 0.38), (abs(x2 - x1) + 0.1, 0.1, 0.1), color)
    cube("fence_rail_b", ((x1 + x2) / 2, y, z + 0.78), (abs(x2 - x1) + 0.1, 0.1, 0.1), color)


def tall_grass(x, z, s, color, y=2.0):
    for i in range(3):
        cube("tall_grass", (x + (i - 1) * 0.09 * s, y, z + 0.3 * s),
             (0.06 * s, 0.04, (0.5 + i * 0.14) * s), color,
             rot=(0, (i - 1) * 0.18, 0))


# ---------------------------------------------------------------------------
# area recipes
# ---------------------------------------------------------------------------

AREAS = {}


def area(area_id, sky, ground_color, wall_color, accent):
    def decorator(fn):
        AREAS[area_id] = {
            "sky": sky,
            "ground": ground_color,
            "wall": wall_color,
            "accent": accent,
            "fn": fn,
        }
        return fn
    return decorator


@area("plains", "#8fd0f0", "#5e9a52", "#3b6b3a", "#f4e08a")
def build_plains():
    ground("#5e9a52", "#6fae5e")
    for x, w, h, col in ((-10, 5.5, 2.0, "#6fa85e"), (-4.5, 6.5, 2.8, "#7fb06a"),
                         (2, 6, 2.2, "#6fa85e"), (8.5, 6.5, 2.6, "#7fb06a")):
        hill(x, w, h, col)
    cloud(-5.5, 4.6, 0.9)
    cloud(3.0, 5.0, 0.7)
    cloud(7.2, 4.2, 0.6)
    sun(5.8, 4.4, 0.55, "#fff2b0")
    cone("mound", (-4.5, 17.5, 0.5), 2.2, 0.0, 1.2, "#6fa85e", verts=6)
    cube("mill_base", (-4.5, 17.2, 1.6), (1.1, 1.1, 1.6), "#e8d8b0")
    cone("mill_roof", (-4.5, 17.2, 2.8), 0.9, 0.0, 0.8, "#b04a3a",
         verts=4, rot=(0, 0, math.radians(45)))
    for a in (0, 60, 120):
        cube("blade", (-4.5, 16.3, 2.55), (0.09, 0.05, 1.6), "#6b4423",
             rot=(0, math.radians(a), 0))
    cube("blade_hub", (-4.5, 16.2, 2.55), (0.22, 0.12, 0.22), "#4a2e18")
    for x, s in ((-7.6, 0.95), (-6.2, 0.7), (6.9, 0.85), (8.4, 0.6)):
        pine(x, s, "#6b4423", "#2f7a3c", y=11)
    rock(-3.4, 0.5, "#7a8290", y=4)
    rock(3.8, 0.35, "#8a929e", y=3.5)
    for x, col in ((-4.6, "#f4e08a"), (-1.6, "#f4e08a"), (2.2, "#f4e08a"), (5.0, "#f4e08a")):
        flower(x, col, y=3)


@area("forest", "#5a8a76", "#3f6b48", "#24402f", "#9fd88a")
def build_forest():
    ground("#3f6b48", "#4f7f56")
    for x, w, h, col in ((-10, 6, 3.2, "#2f5a3a"), (-3, 7, 4.2, "#356341"),
                         (5, 7, 3.6, "#2f5a3a"), (11, 6, 3.0, "#356341")):
        hill(x, w, h, col, y=21)
    for x, s, y in ((-7.8, 1.25, 10), (-5.6, 0.95, 11), (-3.4, 1.35, 12),
                    (2.6, 1.1, 11), (5.2, 1.4, 12), (7.8, 1.0, 10), (9.6, 0.8, 9)):
        pine(x, s, "#5a3a22", "#2c6b3a", y=y)
    # mushrooms
    for x, s in ((-4.2, 0.7), (-2.8, 0.5), (3.6, 0.6), (4.8, 0.4)):
        cube("shroom_stem", (x, 5, 0.35 * s), (0.18 * s, 0.18 * s, 0.7 * s), "#e8d8b0")
        cone("shroom_cap", (x, 5, 0.85 * s), 0.5 * s, 0.0, 0.35 * s, "#c85a4a", verts=8)
    # fallen log
    cylinder("log", (-1.0, 4, 0.28), 0.28, 2.4, "#6b4423", verts=8,
             rot=(0, math.radians(90), 0))
    for x, z in ((-6.5, 2.6), (-1.2, 3.4), (3.2, 2.2), (6.6, 3.0), (0.6, 4.0)):
        star(x, z, 0.07, "#d8f08a", y=6)
    bush(-6.8, 0.8, "#2f6b3a", y=4)
    bush(6.4, 0.7, "#2f6b3a", y=4)


@area("town", "#d8b890", "#a89584", "#6b5f58", "#ffd9a8")
def build_town():
    ground("#a89584", "#b8a696")
    hill(-8, 5, 1.8, "#9a8a7a", y=22)
    hill(7, 6, 2.2, "#9a8a7a", y=22)
    house(-5.6, 2.0, 2.0, "#e8d8b0", "#b04a3a", y=15)
    house(-2.6, 1.7, 1.7, "#f0e0c0", "#6b5f58", y=16)
    house(2.2, 1.9, 1.8, "#e8d8b0", "#a04a3a", y=15)
    house(5.4, 1.6, 1.6, "#f0e0c0", "#7a5a48", y=16)
    # church
    tower(0.0, 1.2, 3.2, "#e8d8b0", "#6b5f58", y=18)
    cube("cross_v", (0.0, 17.6, 4.4), (0.08, 0.08, 0.6), "#f4c542")
    cube("cross_h", (0.0, 17.6, 4.55), (0.4, 0.08, 0.08), "#f4c542")
    # well
    cylinder("well", (-1.4, 5, 0.35), 0.5, 0.7, "#8a7a6a", verts=12)
    cube("well_roof", (-1.4, 5, 1.1), (1.0, 0.5, 0.12), "#6b5f58")
    # cobbles
    for i, (x, z) in enumerate(((-6, 0.2), (-3, 0.35), (1, 0.25), (4, 0.4), (7, 0.2))):
        cube("cobble", (x, 3.5 + i * 0.2, z), (0.7, 0.3, 0.1), "#8a7a6a")
    for x in (-4.0, 3.0):
        flower(x, "#ffd9a8", y=3)


@area("cavern", "#20202c", "#5a4038", "#33241f", "#ff9a5a")
def build_cavern():
    ground("#5a4038", "#6a4a40")
    # cave ceiling
    cube("ceiling", (0, 12, 5.9), (40, 24, 1.6), "#241a18")
    for x, s in ((-7.4, 1.0), (-5.2, 0.7), (-2.8, 1.2), (0.6, 0.8),
                 (3.2, 1.1), (6.4, 0.9), (8.6, 0.6)):
        cone("stalactite", (x, 12, 4.4), 0.35 * s, 0.0, 1.8 * s, "#3a2a24", verts=6,
             rot=(math.radians(180), 0, 0))
    for x, s in ((-6.6, 0.9), (-4.2, 1.2), (1.4, 0.8), (5.0, 1.3), (7.6, 0.7)):
        cone("stalagmite", (x, 8, 0.8 * s), 0.4 * s, 0.0, 1.6 * s, "#4a3630", verts=6)
    # lava pool
    cube("lava", (0, 6, 0.05), (3.2, 1.2, 0.1), "#ff7a3a")
    cube("lava_glow", (0, 5.9, 0.11), (2.2, 0.7, 0.1), "#ffb060")
    for x, s in ((-3.4, 0.8), (-1.6, 0.5), (2.4, 0.9), (4.2, 0.6)):
        crystal(x, 0.0, s, "#ff9a5a", y=4)
    # rock arch
    cube("arch_l", (-7.8, 14, 1.6), (1.0, 1.0, 3.2), "#3a2a24")
    cube("arch_r", (-3.8, 14, 1.6), (1.0, 1.0, 3.2), "#3a2a24")
    cube("arch_top", (-5.8, 14, 3.4), (5.0, 1.0, 1.0), "#3a2a24")


@area("harbour", "#7ab0d8", "#5a7890", "#344a60", "#c8e8ff")
def build_harbour():
    sea("#5a7890", "#6a88a0")
    cloud(-6.0, 4.4, 0.8)
    cloud(2.0, 4.9, 0.6)
    # distant cliffs
    for x, w, h in ((-9, 5, 2.6), (8, 5, 2.2)):
        cone("cliff", (x, 21, h / 2 - 0.1), w, 0.0, h, "#3a5060", verts=5)
    # dock
    cube("dock", (-1.0, 4.0, 0.28), (7.0, 1.8, 0.28), "#6b4423")
    for x in (-4.2, -2.2, -0.2, 1.8):
        cube("post", (x, 4.0, 0.1), (0.18, 0.18, 0.9), "#4a2e18")
    # boats
    for x, s, col in ((-5.2, 1.0, "#e05a52"), (3.8, 0.8, "#f4c542")):
        cube("hull", (x, 8, 0.3 * s), (2.0 * s, 0.7 * s, 0.5 * s), col)
        cube("mast", (x, 8, 1.5 * s), (0.08, 0.08, 2.4 * s), "#4a2e18")
        cube("sail", (x + 0.4 * s, 8, 1.7 * s), (0.06, 1.0 * s, 1.5 * s), "#f4f0e0")
    # lighthouse
    cylinder("lighthouse", (6.6, 14, 1.8), 0.55, 3.6, "#f0e0c0", verts=12)
    cylinder("lh_band", (6.6, 14, 1.8), 0.58, 0.4, "#c85a4a", verts=12)
    cylinder("lh_band2", (6.6, 14, 3.0), 0.58, 0.4, "#c85a4a", verts=12)
    cylinder("lh_top", (6.6, 14, 3.8), 0.7, 0.35, "#f4c542", verts=12)
    cone("lh_roof", (6.6, 14, 4.2), 0.75, 0.0, 0.6, "#b04a3a", verts=8)
    for x, z in ((-4.0, 4.0), (-1.0, 4.4), (2.0, 4.2)):
        cube("gull_l", (x, 6, z), (0.18, 0.04, 0.04), "#f4f4f4", rot=(0, 0.4, 0))
        cube("gull_r", (x + 0.22, 6, z), (0.18, 0.04, 0.04), "#f4f4f4", rot=(0, -0.4, 0))


@area("keep", "#3a3a6a", "#6a6278", "#3a3450", "#ffe9a0")
def build_keep():
    ground("#6a6278", "#7a7288")
    moon(6.0, 4.3, 0.6, "#fff2c0")
    for x, z in ((-7.0, 4.6), (-5.4, 3.4), (-3.2, 4.9), (2.0, 4.2), (4.4, 4.8), (7.4, 3.6)):
        star(x, z)
    for x, w, h, col in ((-9, 6, 2.4, "#4a4460"), (0, 7, 3.0, "#4a4460"), (9, 6, 2.6, "#4a4460")):
        hill(x, w, h, col, y=21)
    # castle wall + towers
    cube("wall", (0, 16, 1.5), (12.0, 1.6, 3.0), "#5a5470")
    for x in (-6.2, -3.1, 0.0, 3.1, 6.2):
        cube("merlon", (x, 16, 3.15), (0.7, 1.7, 0.6), "#6a6480")
    for x, h in ((-6.2, 3.6), (-2.0, 4.2), (2.0, 4.2), (6.2, 3.6)):
        tower(x, 1.6, h, "#6a6480", "#8a3a4a", y=16)
    for x in (-4.2, 4.2):
        banner(x, 0, "#c85a4a", y=15.4, h=1.8)
    cube("gate", (0, 15.2, 1.2), (2.0, 0.4, 2.4), "#2a2438")
    cube("gate_arch", (0, 15.2, 2.5), (2.4, 0.4, 0.4), "#8a8498")
    # bridge
    cube("bridge", (0, 5.0, 0.15), (8.0, 3.0, 0.3), "#7a7288")
    for x in (-3.6, -1.2, 1.2, 3.6):
        cube("bridge_post", (x, 5.0, 0.5), (0.2, 0.2, 0.7), "#5a5470")


@area("dune", "#e8c98a", "#c2a066", "#8a6c3c", "#f6e0a8")
def build_dune():
    ground("#c2a066", "#d2b076")
    sun(5.6, 4.2, 0.7, "#fff2b0")
    for x, w, h, col in ((-10, 7, 2.2, "#b0905a"), (-3, 8, 3.0, "#ba9a64"),
                         (5, 7, 2.4, "#b0905a"), (11, 6, 2.0, "#ba9a64")):
        cone("dune", (x, 21, h / 2 - 0.1), w, 0.0, h, col, verts=6)
    # cactus
    for x, s in ((-5.2, 1.0), (-1.2, 0.7), (4.0, 0.9)):
        cylinder("cactus", (x, 8, 1.0 * s), 0.28 * s, 2.0 * s, "#4a8a4a", verts=8)
        cylinder("cactus_arm", (x + 0.5 * s, 8, 1.3 * s), 0.18 * s, 0.8 * s,
                 "#4a8a4a", verts=8, rot=(0, math.radians(90), 0))
    # ruins
    for x, h in ((-7.6, 2.4), (-6.4, 1.4), (7.0, 2.8), (8.2, 1.8)):
        cube("pillar", (x, 14, h / 2), (0.8, 0.8, h), "#9a8050")
        cube("pillar_top", (x, 14, h + 0.15), (1.0, 1.0, 0.3), "#8a7040")
    # broken arch
    cube("arch_l", (-7.0, 13, 1.4), (0.8, 0.8, 2.8), "#9a8050")
    cube("arch_top", (-6.2, 13, 2.6), (2.4, 0.8, 0.5), "#9a8050")
    for x in (-3.8, 0.4, 3.2):
        rock(x, 0.4, "#a08858", y=4)


@area("frost", "#a8c8e0", "#b8d4e4", "#6a92ad", "#ffffff")
def build_frost():
    ground("#b8d4e4", "#d0e4f0")
    for x, w, h, col in ((-10, 6, 3.0, "#8aa8c0"), (-3, 7, 4.0, "#9ab8cc"),
                         (5, 7, 3.4, "#8aa8c0"), (11, 6, 2.8, "#9ab8cc")):
        hill(x, w, h, col, y=21)
    # snowy peaks
    for x, h in ((-6.0, 3.2), (0.0, 4.2), (6.0, 3.4)):
        cone("peak", (x, 20, h / 2 - 0.1), 3.0, 0.0, h, "#c8dce8", verts=5)
        cone("peak_snow", (x, 20, h - 0.6), 1.2, 0.0, 1.4, "#ffffff", verts=5)
    for x, s, y in ((-7.6, 1.0, 12), (-5.2, 0.8, 11), (2.6, 0.9, 12), (6.8, 1.1, 11)):
        pine(x, s, "#5a4a3a", "#2f5a4a", y=y)
        cone("snow_cap", (x, y, 0.9 + 2.4 * s), 0.45 * s, 0.0, 0.5, "#ffffff", verts=6)
    for x, s in ((-3.0, 0.8), (-0.8, 0.5), (4.2, 0.7)):
        cone("ice", (x, 6, 0.9 * s), 0.4 * s, 0.0, 1.8 * s, "#d8f0ff", verts=5)
    for x, z in ((-6.4, 3.4), (-1.4, 4.6), (3.6, 3.0), (7.2, 4.2)):
        star(x, z, 0.06, "#ffffff", y=8)


@area("citadel", "#6a5aa8", "#8f80b8", "#544480", "#f0e8ff")
def build_citadel():
    ground("#8f80b8", "#a090c8")
    for x, z in ((-7.0, 4.4), (-4.0, 3.2), (1.4, 4.8), (4.6, 3.6), (7.6, 4.6)):
        star(x, z)
    moon(5.8, 4.3, 0.55, "#f0e8ff")
    # clouds behind the citadel
    for x, z, s in ((-6.4, 1.2, 0.8), (-1.6, 0.8, 0.6), (4.4, 1.4, 0.7), (8.2, 0.9, 0.5)):
        cloud(x, z, s, "#c8b8e8", y=24)
    # floating islands above the city
    for x, y, w, z in ((-6.0, 17, 2.6, 2.4), (5.8, 16, 3.2, 2.8), (-1.0, 20, 1.8, 3.3)):
        cube("island", (x, y, z), (w, w * 0.8, 0.45), "#8f80b8")
        cone("island_bottom", (x, y, z - 1.05), w * 0.62, 0.0, 1.7, "#6a5a98",
             verts=6, rot=(math.radians(180), 0, 0))
        cube("island_grass", (x, y, z + 0.26), (w * 0.95, w * 0.75, 0.1), "#a8d8b8")
        if w > 2:
            tower(x, 0.7, 0.9, "#e8e0f8", "#8a6ac8", y=y, z=z + 0.3)
    # the main citadel
    cube("base", (0, 16, 1.2), (7.0, 2.2, 2.4), "#7a6aa8")
    for x in (-2.6, 0.0, 2.6):
        tower(x, 1.4, 3.0, "#e8e0f8", "#8a6ac8", y=16, z=0.0)
    tower(0.0, 1.8, 4.0, "#f0e8ff", "#9a7ad8", y=17, z=0.0)
    cube("gate", (0, 14.8, 1.0), (1.6, 0.4, 2.0), "#3a2a58")
    for x in (-4.8, 4.8):
        cylinder("pillar", (x, 12, 1.2), 0.35, 2.4, "#c8b8e8", verts=8)
        cube("pillar_glow", (x, 11.7, 2.5), (0.4, 0.4, 0.4), "#f0e8ff")


@area("sunken", "#3a6a80", "#4a7080", "#2a4a58", "#c8e8f0")
def build_sunken():
    cube("water", (0, 10, -1.6), (40, 24, 3.2), "#4a7080")
    for i, z in enumerate((-0.2, -0.6, -1.0, -1.4)):
        cube("water_line", (0, 9.7, z), (40, 0.3, 0.08), shade("#6a90a0", -i * 6))
    # ruined columns
    for x, h in ((-7.0, 3.2), (-4.6, 2.0), (3.4, 2.6), (6.2, 3.6), (8.0, 1.8)):
        cylinder("column", (x, 14, h / 2), 0.55, h, "#3a5a68", verts=8)
        cube("column_cap", (x, 14, h + 0.15), (1.3, 1.3, 0.3), "#4a6a78")
    # broken lighthouse
    cylinder("lh", (0.0, 17, 1.8), 0.8, 3.6, "#6a8a98", verts=10)
    cylinder("lh_band", (0.0, 17, 2.2), 0.84, 0.35, "#8aa8b8", verts=10)
    cone("lh_broken", (0.0, 17, 3.8), 0.8, 0.0, 0.6, "#5a7a88", verts=8)
    # seaweed
    for x, s in ((-5.8, 1.0), (-2.0, 0.8), (2.2, 1.2), (5.0, 0.9)):
        for i in range(4):
            cube("weed", (x + math.sin(i) * 0.2 * s, 8, 0.3 + i * 0.45 * s),
                 (0.12 * s, 0.12 * s, 0.5 * s), "#2f7a5a", rot=(0, 0.2 * math.sin(i), 0))
    # bubbles
    for x, z, r in ((-3.0, 2.4, 0.1), (-2.4, 3.4, 0.08), (3.0, 2.0, 0.12),
                    (4.0, 3.2, 0.07), (0.8, 4.0, 0.1)):
        sphere("bubble", (x, 6, z), r, "#c8e8f0", subdiv=2)
    # fish silhouettes
    for x, z, s in ((-4.0, 4.0, 0.5), (2.0, 4.4, 0.4)):
        cube("fish", (x, 10, z), (0.6 * s, 0.1, 0.3 * s), "#2a4a58")
        cone("tail", (x - 0.45 * s, 10, z), 0.25 * s, 0.0, 0.4 * s, "#2a4a58",
             verts=4, rot=(0, math.radians(90), 0))


@area("clockworks", "#a89468", "#8a7a5a", "#5a4c34", "#f6e0a8")
def build_clockworks():
    ground("#8a7a5a", "#9a8a6a")
    for x, z, r in ((-5.6, 2.6, 1.3), (-2.8, 1.4, 0.9), (3.2, 2.8, 1.5),
                    (6.2, 1.2, 0.8), (0.4, 3.6, 0.7)):
        gear(x, z, r, "#b09a68", y=12)
    # brass towers
    for x, h in ((-7.2, 3.6), (7.2, 3.0)):
        cylinder("brass_tower", (x, 17, h / 2), 0.7, h, "#a89060", verts=10)
        cone("brass_roof", (x, 17, h + 0.5), 0.8, 0.0, 1.0, "#7a6038", verts=8)
    # clock face
    cylinder("clock", (0.0, 16, 2.6), 1.1, 0.25, "#f0e0b0", verts=16,
             rot=(math.radians(90), 0, 0))
    cylinder("clock_rim", (0.0, 15.85, 2.6), 1.2, 0.1, "#6a5030", verts=16,
             rot=(math.radians(90), 0, 0))
    cube("hand_h", (0.0, 15.6, 2.6), (0.08, 0.05, 0.8), "#3a2a18")
    cube("hand_m", (0.0, 15.6, 2.6), (0.5, 0.05, 0.08), "#3a2a18")
    # pipes
    cylinder("pipe", (-3.0, 4, 0.9), 0.22, 4.0, "#6a5030", verts=8,
             rot=(0, math.radians(90), 0))
    cylinder("pipe2", (3.6, 4, 0.5), 0.18, 3.0, "#7a6038", verts=8,
             rot=(0, math.radians(90), 0))
    # steam
    for x, z, s in ((-2.0, 3.8, 0.5), (2.6, 4.2, 0.6), (5.0, 3.4, 0.4)):
        cloud(x, z, s, "#e8e0d0", y=8)


@area("stormpeak", "#5a6ab0", "#5a6a9a", "#3a4570", "#e8f0ff")
def build_stormpeak():
    ground("#5a6a9a", "#6a7aaa")
    # jagged peaks
    for x, w, h, col in ((-10, 5, 3.2, "#3a4570"), (-6, 4, 4.2, "#4a5580"),
                         (-1, 5, 3.6, "#3a4570"), (4, 4, 4.6, "#4a5580"),
                         (9, 5, 3.4, "#3a4570")):
        cone("peak", (x, 21, h / 2 - 0.1), w, 0.0, h, col, verts=5)
    # storm clouds
    for x, z, s in ((-6.0, 4.8, 1.0), (-1.0, 5.0, 1.2), (4.0, 4.8, 0.9), (8.0, 5.1, 0.7)):
        cloud(x, z, s, "#4a4a6a", y=24)
    lightning(-3.6, 4.6, 2.6)
    lightning(4.6, 4.9, 2.0)
    # rain
    for i in range(26):
        x = -8.0 + (i * 0.63) % 16.0
        z = 1.0 + (i * 0.37) % 3.8
        cube("rain", (x, 12, z), (0.03, 0.03, 0.28), "#9ab0e0", rot=(0, 0.18, 0))
    rock(-4.6, 0.6, "#4a5580", y=5)
    rock(3.4, 0.5, "#4a5580", y=4)


@area("nightgate", "#1a1430", "#3a3050", "#221a38", "#f4c542")
def build_nightgate():
    ground("#3a3050", "#4a3a60")
    for x, z in ((-7.0, 4.6), (-5.0, 3.2), (-2.6, 4.8), (1.4, 4.2),
                 (3.6, 4.9), (6.2, 3.6), (8.0, 4.4)):
        star(x, z, 0.07, "#f0e8ff")
    moon(5.6, 4.2, 0.7, "#f4e8c0")
    # distant dark hills
    for x, w, h in ((-9, 6, 2.6), (0, 7, 3.2), (9, 6, 2.8)):
        hill(x, w, h, "#221a38", y=22)
    # the gate
    cube("gate_l", (-2.2, 16, 2.0), (1.6, 1.6, 4.0), "#2a2040")
    cube("gate_r", (2.2, 16, 2.0), (1.6, 1.6, 4.0), "#2a2040")
    cube("gate_top", (0, 16, 4.1), (6.0, 1.6, 0.8), "#2a2040")
    cube("gate_arch", (0, 15.2, 3.2), (3.2, 0.4, 1.2), "#f4c542")
    cube("gate_door", (0, 15.0, 1.4), (2.4, 0.4, 2.8), "#120c20")
    for x in (-5.0, 5.0):
        cylinder("pillar", (x, 13, 1.8), 0.5, 3.6, "#2a2040", verts=8)
        cube("pillar_cap", (x, 13, 3.7), (1.2, 1.2, 0.3), "#3a2a50")
        cube("pillar_glow", (x, 12.7, 3.4), (0.3, 0.3, 0.3), "#f4c542")
    # torches
    for x in (-3.4, 3.4):
        cube("torch", (x, 10, 1.0), (0.1, 0.1, 1.2), "#4a3a60")
        sphere("flame", (x, 10, 1.75), 0.18, "#f4a542", subdiv=2)


# ---------------------------------------------------------------------------
# render helpers
# ---------------------------------------------------------------------------

def set_sky(hexstr):
    shading.background_color = _srgb(hexstr)


def clear_scene():
    for obj in list(bpy.data.objects):
        if obj.name == "Camera":
            continue
        bpy.data.objects.remove(obj, do_unlink=True)
    scene.camera = camera


def render_area(area_id, config):
    clear_scene()
    set_sky(config["sky"])
    scene.render.resolution_x = 480
    scene.render.resolution_y = 270
    camera_data.ortho_scale = 16.0
    camera.location = (0, -20, 0.8)
    camera.rotation_euler = (math.radians(90), 0, 0)
    config["fn"]()
    if area_id not in ("sunken", "harbour"):
        ground_texture(area_id, config["ground"])
    path = os.path.join(OUT_AREAS, area_id + ".png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("AREA", area_id, "->", path)


ONLY = os.environ.get("BROS_ONLY", "").strip()
for area_id, config in AREAS.items():
    if ONLY and area_id != ONLY:
        continue
    render_area(area_id, config)


# ---------------------------------------------------------------------------
# title / key art
# ---------------------------------------------------------------------------

def mouse_figure(x, z, s, kind, y=6, flip=1):
    """Low-poly cogmouse (Nib or Tock) used in the key art."""
    fur = "#b66a3c" if kind == "nib" else "#4f9aa8"
    belly = "#f1d7b0" if kind == "nib" else "#e7f2e9"
    accent = "#f28a3a" if kind == "nib" else "#8fe6ef"
    cloth = "#6d3b24" if kind == "nib" else "#274a65"
    metal = "#e8b455" if kind == "nib" else "#c9a44c"
    tall = 1.12 if kind == "tock" else 1.0
    cube("bro_leg_l", (x - 0.2 * s, y, z + 0.26 * s * tall), (0.24 * s, 0.3 * s, 0.52 * s * tall), cloth)
    cube("bro_leg_r", (x + 0.2 * s, y, z + 0.26 * s * tall), (0.24 * s, 0.3 * s, 0.52 * s * tall), cloth)
    sphere("bro_body", (x, y, z + 0.84 * s * tall), 0.5 * s, fur, subdiv=2)
    cube("bro_belly", (x, y - 0.36 * s, z + 0.78 * s * tall), (0.38 * s, 0.14 * s, 0.5 * s * tall), belly)
    cube("bro_apron", (x, y - 0.32 * s, z + 0.66 * s * tall), (0.5 * s, 0.2 * s, 0.42 * s * tall), cloth)
    cube("bro_scarf", (x, y - 0.04 * s, z + 1.28 * s * tall), (0.72 * s, 0.46 * s, 0.14 * s), accent)
    cube("bro_arm_l", (x - 0.56 * s, y, z + 0.88 * s * tall), (0.16 * s, 0.28 * s, 0.58 * s), fur)
    if kind == "nib":
        uvsphere("bro_hand_r", (x + 0.6 * s, y - 0.06 * s, z + 0.68 * s * tall), 0.24 * s, metal)
        cube("bro_hand_rim", (x + 0.6 * s, y - 0.24 * s, z + 0.68 * s * tall), (0.28 * s, 0.08 * s, 0.28 * s), shade(metal, -34))
    else:
        cube("bro_hand_r", (x + 0.58 * s, y, z + 0.9 * s * tall), (0.22 * s, 0.28 * s, 0.4 * s), metal)
        cube("bro_pack", (x - 0.62 * s * flip, y + 0.1 * s, z + 1.05 * s * tall), (0.22 * s, 0.32 * s, 0.58 * s), metal)
    sphere("bro_head", (x, y - 0.02 * s, z + 1.62 * s * tall), 0.4 * s, fur, subdiv=2)
    sphere("bro_snout", (x, y - 0.34 * s, z + 1.5 * s * tall), 0.2 * s, belly, subdiv=1)
    if kind == "nib":
        for ex in (-0.34, 0.34):
            uvsphere("bro_ear", (x + ex * s, y, z + 2.04 * s), 0.25 * s, fur, scale=(1, 0.35, 1))
            cube("bro_goggle", (x + ex * 0.42 * s, y - 0.3 * s, z + 1.86 * s), (0.2 * s, 0.1 * s, 0.16 * s), metal)
        cube("bro_band", (x, y - 0.29 * s, z + 1.86 * s), (0.62 * s, 0.08 * s, 0.07 * s), metal)
        cube("bro_tail", (x + 0.5 * s * flip, y + 0.18 * s, z + 0.42 * s), (0.2 * s, 0.2 * s, 0.5 * s), fur)
    else:
        for ex in (-0.2, 0.2):
            cube("bro_ear", (x + ex * s, y, z + 2.34 * s), (0.16 * s, 0.22 * s, 0.62 * s), fur)
            cube("bro_ear_in", (x + ex * s, y - 0.13 * s, z + 2.34 * s), (0.08 * s, 0.05 * s, 0.44 * s), accent)
        cube("bro_monocle", (x + 0.16 * s, y - 0.38 * s, z + 1.68 * s * tall), (0.2 * s, 0.06 * s, 0.2 * s), metal)
        cube("bro_tail", (x + 0.42 * s * flip, y + 0.18 * s, z + 0.34 * s), (0.16 * s, 0.16 * s, 0.68 * s), metal)
        cube("bro_tail_tip", (x + 0.42 * s * flip, y + 0.18 * s, z + 0.68 * s), (0.18 * s, 0.18 * s, 0.16 * s), accent)


def render_title():
    clear_scene()
    set_sky("#e8825a")
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    camera_data.ortho_scale = 32.0
    camera.location = (0, -20, 2.2)
    camera.rotation_euler = (math.radians(90), 0, 0)

    # warm sunset bands
    for z, col in ((-1.0, "#e8825a"), (0.4, "#ee945e"), (1.6, "#f2a466"),
                   (2.6, "#f6b470"), (3.6, "#f9c47e"), (4.6, "#fbd490")):
        cube("sky_band", (0, 30, z), (40, 1.0, 1.5), col)
    sun(-8.8, 4.9, 1.4, "#fff0b0")
    cloud(-3.6, 5.0, 1.3, "#f7d0a0")
    cloud(3.4, 4.6, 1.0, "#f7d0a0")
    cloud(11.0, 4.2, 1.0, "#f7d0a0")
    # birds
    for x, z in ((-3.0, 4.4), (-1.8, 4.8), (5.0, 4.5), (6.2, 4.2)):
        cube("bird_l", (x, 26, z), (0.22, 0.05, 0.05), "#5a3a4a", rot=(0, 0.5, 0))
        cube("bird_r", (x + 0.2, 26, z), (0.22, 0.05, 0.05), "#5a3a4a", rot=(0, -0.5, 0))

    # layered hills
    for x, w, h, col in ((-15, 11, 4.2, "#7a4a5a"), (-6, 12, 5.2, "#6a3e4a"),
                         (4, 12, 4.6, "#5a3440"), (14, 10, 3.8, "#7a4a5a")):
        cone("hill", (x, 26, h / 2 - 0.1), w, 0.0, h, col, verts=5)
    for x, w, h, col in ((-10, 7, 2.0, "#5a7a42"), (-1, 8, 2.6, "#6a8a4a"),
                         (9, 8, 2.2, "#5a7a42")):
        cone("near_hill", (x, 12, h / 2 - 0.1), w, 0.0, h, col, verts=5)
    ground("#6a8a4a", "#7a9a52")
    cube("ground_deep", (0, 9.8, -10.0), (40, 0.5, 14.0), "#6a8a4a")

    # windmill on the right
    cone("mound", (8.0, 19, 0.7), 3.0, 0.0, 1.6, "#7a9a52", verts=6)
    cube("mill_base", (8.0, 18.6, 2.2), (1.6, 1.6, 2.2), "#e8d8b0")
    cone("mill_roof", (8.0, 18.6, 3.7), 1.4, 0.0, 1.1, "#b04a3a",
         verts=4, rot=(0, 0, math.radians(45)))
    for a in (0, 60, 120):
        cube("blade", (8.0, 18.1, 3.0), (0.14, 0.07, 2.4), "#6b4423",
             rot=(0, math.radians(a), 0))
    cube("blade_hub", (8.0, 18.0, 3.0), (0.3, 0.15, 0.3), "#4a2e18")

    # the Clockstar gear glowing in the sunset sky
    gear(5.6, 5.6, 0.95, "#f4c542", y=28, teeth=8)
    gear(5.6, 5.6, 0.5, "#fff0b0", y=27.6, teeth=8)
    star(5.6, 5.6, 0.12, "#ffffff", y=27.2)

    # Nib & Tock on a small rise, looking toward the dark Clockstar
    cone("hero_mound", (-0.8, 8.0, 0.42), 6.4, 0.0, 1.0, "#5f8f4c", verts=9)
    cube("hero_mound_top", (-0.8, 7.7, 0.72), (7.2, 0.7, 0.18), "#7a9a52")
    for x, s, kind, flip in ((-2.4, 2.4, "nib", 1), (0.55, 2.25, "tock", -1)):
        cube("contact_shadow", (x, 3.45, 0.78), (0.9 * s, 0.4, 0.06), "#4a6a3a")
        mouse_figure(x, 0.0, s, kind, y=3.6, flip=flip)
    # raise the cogmouse group onto the rise
    for obj in bpy.data.objects:
        if obj.name.startswith("bro_"):
            obj.location.z += 0.78

    # foreground trees, fence, sign and flowers
    for x, s in ((-12.6, 1.5), (-10.8, 0.9), (12.8, 1.35), (10.9, 0.8)):
        pine(x, s, "#5a3a22", "#2f6a3a", y=2.2)
    fence(8.4, 15.0, 0.0, 1.9, "#7a5230", posts=5)
    cube("sign_post", (-7.4, 1.7, 0.65), (0.14, 0.14, 1.3), "#5a3a22")
    cube("sign_board", (-7.4, 1.62, 1.2), (1.7, 0.14, 0.55), "#9a6a3a")
    cube("sign_arrow", (-7.0, 1.52, 1.2), (0.5, 0.08, 0.22), "#e8d8b0")
    for x, s in ((-9.6, 1.0), (7.0, 0.8), (13.8, 0.9)):
        bush(x, s, "#3f7a3a", y=1.8)
    rock(-5.8, 0.55, "#8a929e", y=1.7)
    rock(4.6, 0.4, "#7a8290", y=1.6)
    ground_texture("title", "#6a8a4a", z_min=-8.4, z_max=-0.16, y_min=1.6,
                   y_max=8.2, count=170, pebbles=34, scale=1.35)
    for x, col, s in ((-6.6, "#f4e08a", 1.3), (-4.6, "#f4e08a", 1.0),
                      (2.4, "#f4e08a", 1.2), (4.8, "#f4e08a", 1.0),
                      (6.6, "#f4e08a", 1.1)):
        flower(x, col, y=1.9)

    # low foreground hedge: frames the title without hiding the meadow
    for x, r, z, y, col in ((-15.0, 1.3, -2.6, 0.5, "#456f3a"),
                            (-12.4, 1.0, -2.9, 0.7, "#4a7a3a"),
                            (-9.6, 1.2, -2.5, 0.4, "#456f3a"),
                            (-6.8, 0.9, -3.0, 0.8, "#4a7a3a"),
                            (-4.0, 1.3, -2.4, 0.5, "#456f3a"),
                            (-1.2, 1.0, -2.8, 0.7, "#4a7a3a"),
                            (1.6, 1.2, -2.5, 0.4, "#456f3a"),
                            (4.4, 0.9, -3.0, 0.8, "#4a7a3a"),
                            (7.2, 1.3, -2.4, 0.5, "#456f3a"),
                            (10.0, 1.0, -2.8, 0.7, "#4a7a3a"),
                            (12.8, 1.2, -2.5, 0.4, "#456f3a"),
                            (15.2, 1.0, -2.9, 0.7, "#4a7a3a")):
        uvsphere("fg_bush", (x, y, z), r, col, scale=(1.8, 1.0, 0.85))
    for x, z, s in ((-11.5, -1.8, 1.8), (-6.4, -1.6, 1.4), (-0.8, -1.9, 1.6),
                    (4.2, -1.7, 1.5), (9.8, -1.8, 1.7), (13.2, -2.0, 1.3)):
        tall_grass(x, z, s, "#5a8a42", y=0.2)
    for x, col in ((-8.2, "#f4e08a"), (-2.0, "#f4e08a"), (3.4, "#f4e08a"),
                   (7.6, "#f4e08a"), (12.0, "#f4e08a")):
        flower(x, col, y=0.2, z=-1.9)

    # dark pines at the very edges frame the scene
    for x, s in ((-15.0, 2.0), (15.2, 1.8)):
        pine(x, s, "#3a2a1a", "#2a5a30", y=0.1)

    path = os.path.join(OUT_UI, "title.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("TITLE ->", path)

    # OG image (slightly wider)
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 630
    camera_data.ortho_scale = 34.0
    scene.render.filepath = os.path.join(OUT_UI, "og.png")
    bpy.ops.render.render(write_still=True)
    print("OG ->", scene.render.filepath)


def render_icon():
    clear_scene()
    set_sky("#10182b")
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    camera_data.ortho_scale = 4.2
    camera.location = (0, -20, 1.6)
    camera.rotation_euler = (math.radians(90), 0, 0)

    # gold ring
    cylinder("ring", (0, 10, 1.55), 1.9, 0.3, "#f4c542", verts=32,
             rot=(math.radians(90), 0, 0))
    cylinder("ring_inner", (0, 9.8, 1.55), 1.65, 0.35, "#1d2c4a", verts=32,
             rot=(math.radians(90), 0, 0))

    # Nib (round forge-mouse) and Tock (tall storm-rat) busts
    # Nib
    uvsphere("nib_body", (-0.55, 6, 0.45), 0.56, "#b66a3c", scale=(1.0, 0.8, 0.9))
    cube("nib_apron", (-0.55, 5.55, 0.45), (0.62, 0.12, 0.56), "#6d3b24")
    cube("nib_scarf", (-0.55, 5.9, 0.96), (0.86, 0.5, 0.18), "#f28a3a")
    uvsphere("nib_head", (-0.55, 6, 1.42), 0.5, "#b66a3c", scale=(1, 1, 1.02))
    uvsphere("nib_snout", (-0.55, 5.48, 1.3), 0.25, "#f1d7b0", scale=(1.1, 0.8, 0.72))
    for ex in (-0.48, 0.48):
        uvsphere("nib_ear", (-0.55 + ex, 6, 1.9), 0.32, "#b66a3c", scale=(1, 0.35, 1))
        uvsphere("nib_ear_in", (-0.55 + ex, 5.86, 1.9), 0.2, "#f28a3a", scale=(1, 0.25, 1))
    for ex in (-0.18, 0.18):
        cylinder("nib_goggle", (-0.55 + ex, 5.42, 1.68), 0.13, 0.08, "#e8b455", verts=14, rot=(math.radians(90), 0, 0))
        cylinder("nib_lens", (-0.55 + ex, 5.36, 1.68), 0.085, 0.05, "#253040", verts=14, rot=(math.radians(90), 0, 0))
    cube("nib_goggle_band", (-0.55, 5.62, 1.68), (0.62, 0.1, 0.1), "#e8b455")
    uvsphere("nib_eye_l", (-0.71, 5.45, 1.4), 0.07, "#20161a", scale=(1, 0.7, 1.2))
    uvsphere("nib_eye_r", (-0.39, 5.45, 1.4), 0.07, "#20161a", scale=(1, 0.7, 1.2))
    uvsphere("nib_nose", (-0.55, 5.3, 1.36), 0.065, "#3a2620")
    uvsphere("nib_gauntlet", (0.05, 5.9, 0.55), 0.28, "#e8b455")

    # Tock
    uvsphere("tock_body", (0.55, 6, 0.62), 0.46, "#4f9aa8", scale=(0.82, 0.72, 1.2))
    cube("tock_coat", (0.55, 5.62, 0.6), (0.62, 0.12, 0.62), "#274a65")
    cube("tock_coat_l", (0.3, 5.6, 0.48), (0.2, 0.14, 0.85), "#274a65")
    cube("tock_coat_r", (0.8, 5.6, 0.48), (0.2, 0.14, 0.85), "#274a65")
    cube("tock_scarf", (0.55, 5.9, 1.02), (0.74, 0.46, 0.16), "#8fe6ef")
    cube("tock_scarf_tail", (0.18, 5.9, 0.72), (0.18, 0.28, 0.55), "#8fe6ef")
    uvsphere("tock_head", (0.55, 6, 1.56), 0.43, "#4f9aa8", scale=(0.92, 0.9, 1))
    uvsphere("tock_snout", (0.55, 5.55, 1.44), 0.22, "#e7f2e9", scale=(1.05, 0.85, 0.72))
    for ex in (-0.28, 0.28):
        uvsphere("tock_ear", (0.55 + ex, 6, 2.18), 0.28, "#4f9aa8", scale=(0.42, 0.28, 1.32))
        uvsphere("tock_ear_in", (0.55 + ex, 5.87, 2.18), 0.18, "#8fe6ef", scale=(0.38, 0.18, 1.2))
    uvsphere("tock_eye_l", (0.43, 5.44, 1.6), 0.065, "#12222a", scale=(1, 0.7, 1.2))
    uvsphere("tock_eye_r", (0.67, 5.44, 1.6), 0.065, "#12222a", scale=(1, 0.7, 1.2))
    cylinder("tock_monocle", (0.68, 5.4, 1.6), 0.17, 0.06, "#c9a44c", verts=14, rot=(math.radians(90), 0, 0))
    cylinder("tock_monocle_lens", (0.68, 5.34, 1.6), 0.12, 0.04, "#9fe8f0", verts=14, rot=(math.radians(90), 0, 0))
    uvsphere("tock_nose", (0.55, 5.35, 1.5), 0.06, "#1c3038")
    cylinder("tock_pack", (0.03, 6.1, 0.95), 0.2, 0.7, "#c9a44c", verts=12)
    cylinder("tock_pack_ring", (0.03, 6.1, 1.14), 0.27, 0.07, "#8fe6ef", verts=14)
    cube("tock_glove", (1.08, 5.85, 0.62), (0.32, 0.36, 0.4), "#c9a44c")

    scene.render.filepath = os.path.join(OUT_UI, "icon-512.png")
    bpy.ops.render.render(write_still=True)
    print("ICON ->", scene.render.filepath)

    # Maskable icon: same art, more breathing room for Android's safe zone.
    camera_data.ortho_scale = 5.2
    scene.render.filepath = os.path.join(OUT_UI, "icon-maskable-512.png")
    bpy.ops.render.render(write_still=True)
    print("ICON ->", scene.render.filepath)

    camera_data.ortho_scale = 4.2
    scene.render.resolution_x = 192
    scene.render.resolution_y = 192
    scene.render.filepath = os.path.join(OUT_UI, "icon-192.png")
    bpy.ops.render.render(write_still=True)
    print("ICON ->", scene.render.filepath)

    scene.render.resolution_x = 180
    scene.render.resolution_y = 180
    scene.render.filepath = os.path.join(OUT_UI, "apple-touch-icon.png")
    bpy.ops.render.render(write_still=True)
    print("ICON ->", scene.render.filepath)


if not ONLY or os.environ.get("BROS_UI_ONLY"):
    render_title()
    render_icon()

    # -----------------------------------------------------------------------
    # save the source file (last scene: icon)
    # -----------------------------------------------------------------------

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print("SAVED", BLEND_PATH)
