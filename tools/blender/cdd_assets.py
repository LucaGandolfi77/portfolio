#!/usr/bin/env python3
"""
Cena della Ditta 2026 — Blender asset bakery.

Renders the warm trattoria backgrounds, caricature characters and dinner
props used by games/cdd. Deterministic, re-runnable, WebP/PNG output.

Usage:
    Blender -b --factory-startup --python tools/blender/cdd_assets.py -- hub table player boss waiter chair plate panettone ticket dj
    Blender -b --factory-startup --python tools/blender/cdd_assets.py -- all
"""

import bpy
import math
import os
import random
import sys
from mathutils import Vector

random.seed(19)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "cdd", "assets", "generated")
BG_DIR = os.path.join(GAME, "bg")
CHAR_DIR = os.path.join(GAME, "chars")
PROP_DIR = os.path.join(GAME, "props")
ITEM_DIR = os.path.join(GAME, "items")
POWER_DIR = os.path.join(GAME, "powerups")
ICON_DIR = os.path.join(ROOT, "games", "cdd", "icons")

for folder in (BG_DIR, CHAR_DIR, PROP_DIR, ITEM_DIR, POWER_DIR, ICON_DIR):
    os.makedirs(folder, exist_ok=True)

GEORGIA = "/System/Library/Fonts/Supplemental/Georgia.ttf"
GEORGIA_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
GEORGIA_ITALIC = "/System/Library/Fonts/Supplemental/Georgia Italic.ttf"


# ─────────────────────────────────────────────────────────────
# Scene helpers
# ─────────────────────────────────────────────────────────────

def clear_objects():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.curves, bpy.data.metaballs):
        for block in list(collection):
            if block.users == 0:
                collection.remove(block)


def setup_render(width, height, transparent, samples=48):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG" if transparent else "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.quality = 92
    scene.render.fps = 24
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    try:
        scene.eevee.taa_render_samples = samples
    except Exception:
        pass
    try:
        scene.eevee.use_raytracing = True
    except Exception:
        pass

    world = bpy.data.worlds.get("CDDWorld")
    if world is None:
        world = bpy.data.worlds.new("CDDWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.012, 0.008, 0.006, 1.0)
        bg.inputs[1].default_value = 0.42 if transparent else 0.18
    scene.world = world

    # No compositor: it caused alpha seams on transparent renders in 5.3.
    try:
        scene.compositing_node_group = None
    except Exception:
        pass
    try:
        scene.use_nodes = False
    except Exception:
        pass
    return scene


def render_to(path, width, height, transparent=True, samples=48):
    scene = setup_render(width, height, transparent, samples)
    is_png = path.lower().endswith(".png")
    scene.render.image_settings.file_format = "PNG" if is_png else "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("[cdd] wrote", path)


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Z").to_euler()


def add_light(name, loc, energy, color, size, target=(0, 0, 0)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    light = bpy.context.object
    light.name = name
    light.data.energy = energy
    light.data.color = color
    light.data.shape = "DISK"
    light.data.size = size
    look_at(light, target)
    return light


def studio_lights(strong=True):
    scale = 1.0 if strong else 0.75
    add_light("Key", (-3.2, -4.2, 4.2), 520 * scale, (1.0, 0.82, 0.62), 4.0)
    add_light("Fill", (3.4, -2.8, 2.4), 260 * scale, (0.55, 0.76, 1.0), 4.5)
    add_light("Rim", (1.6, 3.4, 3.6), 700 * scale, (1.0, 0.55, 0.30), 3.0)
    add_light("Under", (0.0, -1.4, -2.4), 120 * scale, (0.65, 0.45, 0.30), 3.0)


def scene_bounds():
    bpy.context.view_layer.update()
    pts = []
    for obj in bpy.context.scene.objects:
        if obj.type == "CURVE":
            matrix = obj.matrix_world
            for spline in obj.data.splines:
                for bp in spline.bezier_points:
                    pts.append(matrix @ bp.co)
                for p in spline.points:
                    pts.append(matrix @ p.co.to_3d())
        elif obj.type in ("MESH", "FONT"):
            matrix = obj.matrix_world
            for corner in obj.bound_box:
                pts.append(matrix @ Vector(corner))
    if not pts:
        return (0, 0, 0, 0, 0, 0)
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))


def fit_sprite_camera(cam, padding=1.18):
    x0, x1, y0, y1, z0, z1 = scene_bounds()
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
    cz = (z0 + z1) / 2
    width = x1 - x0
    height = z1 - z0
    depth = y1 - y0
    span = max(width, height, depth * 0.6) * padding
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.ortho_scale = span
    # Keep the camera direction but centre the subject.
    direction = (cam.location - Vector((0, 0, 0))).normalized()
    target = Vector((cx, cy, cz))
    cam.location = target + direction * 8.0
    look_at(cam, target)
    return cam


def front_camera():
    bpy.ops.object.camera_add(location=(0, -8.0, 1.15))
    cam = bpy.context.object
    cam.data.lens = 60
    look_at(cam, (0, 0, 1.0))
    bpy.context.scene.camera = cam
    return cam


def back_camera():
    bpy.ops.object.camera_add(location=(0, 8.0, 1.15))
    cam = bpy.context.object
    cam.data.lens = 60
    look_at(cam, (0, 0, 1.0))
    bpy.context.scene.camera = cam
    return cam


def prop_camera():
    bpy.ops.object.camera_add(location=(2.4, -5.2, 3.0))
    cam = bpy.context.object
    cam.data.lens = 60
    look_at(cam, (0, 0, 0.55))
    bpy.context.scene.camera = cam
    return cam


def bg_camera(loc, target, lens=38):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.data.lens = lens
    look_at(cam, target)
    bpy.context.scene.camera = cam
    return cam


# ─────────────────────────────────────────────────────────────
# Materials & geometry
# ─────────────────────────────────────────────────────────────

def make_mat(name, base, roughness=0.55, metallic=0.0, emission=None,
             emission_strength=0.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    try:
        bsdf.inputs["Coat Weight"].default_value = coat
    except Exception:
        pass
    if emission:
        try:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        except Exception:
            pass
    return mat


def checker_mat(name, c1, c2, scale=8.0, roughness=0.7):
    mat = make_mat(name, c1, roughness=roughness)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    tex = nodes.new("ShaderNodeTexChecker")
    tex.inputs["Color1"].default_value = (*c1, 1.0)
    tex.inputs["Color2"].default_value = (*c2, 1.0)
    tex.inputs["Scale"].default_value = scale
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def assign(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    return obj


def smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def sphere(name, loc, scale, mat, segments=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    smooth(obj)
    assign(obj, mat)
    return obj


def cylinder(name, loc, radius, depth, mat, rot=(0, 0, 0), vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    assign(obj, mat)
    if bevel > 0:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return obj


def cone(name, loc, radius1, radius2, depth, mat, rot=(0, 0, 0), vertices=24):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def torus(name, loc, major, minor, mat, rot=(0, 0, 0), major_segments=48, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments, minor_segments=minor_segments,
                                     location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def tube(name, points, radius, mat, resolution=12, bevel_resolution=4):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = resolution
    curve.bevel_depth = radius
    curve.bevel_resolution = bevel_resolution
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for bp, co in zip(spline.bezier_points, points):
        bp.co = co
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    assign(obj, mat)
    return obj


def text_obj(name, body, loc, size, mat, font_path=None, rot=(math.radians(90), 0, 0),
             align_x="CENTER", extrude=0.006):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.data.body = body
    obj.data.size = size
    obj.data.align_x = align_x
    obj.data.align_y = "CENTER"
    obj.data.extrude = extrude
    if font_path and os.path.exists(font_path):
        try:
            obj.data.font = bpy.data.fonts.load(font_path)
        except Exception:
            pass
    assign(obj, mat)
    return obj


def string_lights(points, mat, radius=0.018, bulbs=True):
    tube("StringCable", points, 0.008, mat, resolution=6, bevel_resolution=2)
    if bulbs:
        for i, p in enumerate(points):
            if i % 2:
                sphere("Bulb%d" % i, (p[0], p[1] - 0.03, p[2] - 0.04), (0.035, 0.025, 0.045), mat, segments=12, rings=8)


def wedge(name, loc, size, mat):
    """Triangular cake slice: triangle in XY, extruded in Z."""
    sx, sy, sz = size
    verts = [(0, 0, 0), (sx, 0, 0), (0, sy, 0), (0, 0, sz), (sx, 0, sz), (0, sy, sz)]
    faces = [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    assign(obj, mat)
    return obj


def panettone_prop(x, y, z, scale=1.0, wrapper=True):
    cake = make_mat("PanCakeTable", (0.80, 0.55, 0.20), roughness=0.62)
    crust = make_mat("PanCrustTable", (0.56, 0.32, 0.10), roughness=0.7)
    paper = make_mat("PanPaper", (0.93, 0.86, 0.72), roughness=0.8)
    ribbon = make_mat("PanRibbon", (0.62, 0.06, 0.08), roughness=0.5)
    s = scale
    if wrapper:
        cylinder("PanPaper", (x, y, z + 0.12 * s), 0.24 * s, 0.16 * s, paper, vertices=32)
        box("PanRibbon", (x, y - 0.245 * s, z + 0.12 * s), (0.035 * s, 0.01, 0.17 * s), ribbon)
    cylinder("PanBody", (x, y, z + 0.20 * s), 0.22 * s, 0.22 * s, cake, vertices=32)
    cone("PanTop", (x, y, z + 0.34 * s), 0.22 * s, 0.04 * s, 0.12 * s, crust, vertices=32)
    for i in range(4):
        a = i * 1.4
        sphere("PanFruit%d" % i, (x + math.cos(a) * 0.10 * s, y + math.sin(a) * 0.06 * s, z + 0.36 * s),
               (0.025 * s, 0.018 * s, 0.018 * s),
               make_mat("PanFruitMat%d" % i, (0.72, 0.12, 0.08) if i % 2 else (0.92, 0.68, 0.18), roughness=0.5), segments=10, rings=6)


def framed_picture(name, loc, w, h, art, frame_mat):
    box(name + "Frame", loc, (w, 0.08, h), frame_mat, bevel=0.02)
    box(name + "Mat", (loc[0], loc[1] - 0.05, loc[2]), (w * 0.90, 0.01, h * 0.90), make_mat(name + "Mat", (0.92, 0.86, 0.72), roughness=0.8))
    box(name + "Art", (loc[0], loc[1] - 0.06, loc[2]), (w * 0.82, 0.02, h * 0.82), art)



# ─────────────────────────────────────────────────────────────
# Character builder
# ─────────────────────────────────────────────────────────────

def build_person(
    name,
    skin=(0.72, 0.48, 0.34),
    top=(0.70, 0.12, 0.14),
    bottom=(0.10, 0.10, 0.14),
    shoes=(0.06, 0.05, 0.05),
    hair=(0.12, 0.07, 0.04),
    pose="stand",
    suit=False,
    shirt=(0.92, 0.88, 0.78),
    tie=None,
    bowtie=False,
    glasses=False,
    mustache=False,
    apron=False,
    headphones=False,
    shades=False,
    hat=None,
    phone=False,
    camera=False,
    handbag=False,
    tray=False,
    glass=False,
    mic=False,
    fur=False,
    hand_up=False,
):
    mats = {
        "skin": make_mat("Skin_" + name, skin, roughness=0.52),
        "top": make_mat("Top_" + name, top, roughness=0.62),
        "bottom": make_mat("Bottom_" + name, bottom, roughness=0.7),
        "shoes": make_mat("Shoes_" + name, shoes, roughness=0.45),
        "hair": make_mat("Hair_" + name, hair, roughness=0.75),
        "shirt": make_mat("Shirt_" + name, shirt, roughness=0.6),
        "dark": make_mat("Dark_" + name, (0.035, 0.03, 0.035), roughness=0.6),
        "gold": make_mat("Gold_" + name, (0.85, 0.55, 0.14), roughness=0.35, metallic=0.55),
        "white": make_mat("White_" + name, (0.95, 0.94, 0.9), roughness=0.4),
        "black": make_mat("Black_" + name, (0.02, 0.02, 0.025), roughness=0.4),
        "red": make_mat("Red_" + name, (0.72, 0.05, 0.08), roughness=0.45),
        "green": make_mat("Green_" + name, (0.05, 0.28, 0.12), roughness=0.65),
    }

    # Body / jacket
    if suit:
        box("Jacket", (0, 0, 1.22), (0.48, 0.30, 0.56), mats["dark"], bevel=0.08)
        box("ShirtFront", (0, -0.158, 1.28), (0.20, 0.02, 0.40), mats["shirt"], bevel=0.01)
        # Lapels
        box("LapelL", (-0.12, -0.168, 1.34), (0.09, 0.015, 0.20), mats["dark"], rot=(0, 0, math.radians(-14)))
        box("LapelR", (0.12, -0.168, 1.34), (0.09, 0.015, 0.20), mats["dark"], rot=(0, 0, math.radians(14)))
    else:
        box("Torso", (0, 0, 1.22), (0.46, 0.28, 0.56), mats["top"], bevel=0.10)

    if apron:
        box("Apron", (0, -0.165, 1.08), (0.40, 0.02, 0.42), mats["white"], bevel=0.02)

    if tie:
        box("Tie", (0, -0.172, 1.24), (0.055, 0.015, 0.30), make_mat("Tie_" + name, tie, roughness=0.45), bevel=0.01)
    if bowtie:
        sphere("BowL", (-0.055, -0.18, 1.45), (0.07, 0.025, 0.045), mats["red"], segments=16, rings=8)
        sphere("BowR", (0.055, -0.18, 1.45), (0.07, 0.025, 0.045), mats["red"], segments=16, rings=8)
        sphere("BowKnot", (0, -0.19, 1.45), (0.025, 0.02, 0.028), mats["red"], segments=12, rings=8)

    # Belt
    box("Belt", (0, 0, 0.96), (0.46, 0.29, 0.06), mats["dark"], bevel=0.01)
    box("Buckle", (0, -0.155, 0.96), (0.08, 0.015, 0.05), mats["gold"], bevel=0.005)

    # Head
    sphere("Head", (0, 0, 1.72), (0.215, 0.195, 0.235), mats["skin"], segments=40, rings=24)
    sphere("HairCap", (0, 0.025, 1.88), (0.222, 0.20, 0.11), mats["hair"], segments=32, rings=16)
    if hair[0] > 0.35:
        pass
    # Eyes / nose / mouth (front only; back camera won't see them)
    for sx in (-1, 1):
        sphere("Eye%d" % sx, (sx * 0.075, -0.178, 1.75), (0.026, 0.018, 0.030), mats["dark"], segments=12, rings=8)
        sphere("Ear%d" % sx, (sx * 0.215, 0.0, 1.70), (0.045, 0.035, 0.065), mats["skin"], segments=16, rings=8)
    sphere("Nose", (0, -0.205, 1.68), (0.035, 0.045, 0.035), mats["skin"], segments=16, rings=8)
    box("Mouth", (0, -0.195, 1.615), (0.075, 0.012, 0.012), mats["dark"], bevel=0.004)

    if mustache:
        sphere("MustacheL", (-0.055, -0.205, 1.635), (0.055, 0.02, 0.018), mats["hair"], segments=16, rings=8)
        sphere("MustacheR", (0.055, -0.205, 1.635), (0.055, 0.02, 0.018), mats["hair"], segments=16, rings=8)

    if glasses:
        torus("GlassL", (-0.075, -0.195, 1.75), 0.045, 0.008, mats["dark"], rot=(math.radians(90), 0, 0), major_segments=24, minor_segments=6)
        torus("GlassR", (0.075, -0.195, 1.75), 0.045, 0.008, mats["dark"], rot=(math.radians(90), 0, 0), major_segments=24, minor_segments=6)
        box("GlassBridge", (0, -0.195, 1.75), (0.06, 0.008, 0.008), mats["dark"])

    if shades:
        box("Shades", (0, -0.19, 1.75), (0.20, 0.02, 0.06), mats["black"], bevel=0.02)
        box("ShadesArmL", (-0.205, -0.10, 1.75), (0.02, 0.10, 0.015), mats["black"])
        box("ShadesArmR", (0.205, -0.10, 1.75), (0.02, 0.10, 0.015), mats["black"])

    if headphones:
        torus("Headband", (0, 0, 1.87), 0.23, 0.025, mats["dark"], rot=(0, math.radians(90), 0), major_segments=32, minor_segments=8)
        for sx in (-1, 1):
            cylinder("Cup%d" % sx, (sx * 0.225, 0, 1.72), 0.09, 0.08, mats["dark"], rot=(0, math.radians(90), 0), vertices=24)
            torus("CupRing%d" % sx, (sx * 0.245, 0, 1.72), 0.075, 0.012, mats["gold"], rot=(0, math.radians(90), 0), major_segments=24, minor_segments=6)

    if hat == "santa":
        cone("SantaHat", (0.04, 0.0, 2.02), 0.18, 0.0, 0.38, mats["red"], rot=(math.radians(-18), 0, 0), vertices=24)
        sphere("HatPom", (0.13, 0.04, 2.22), (0.06, 0.06, 0.06), mats["white"], segments=16, rings=8)
        torus("HatBand", (0, 0, 1.93), 0.205, 0.03, mats["white"], major_segments=32, minor_segments=8)
    elif hat == "party":
        cone("PartyHat", (0, 0, 2.02), 0.16, 0.0, 0.34, mats["green"], rot=(0, 0, 0), vertices=20)
        for i in range(3):
            sphere("PartyDot%d" % i, (math.cos(i * 2.1) * 0.10, -0.08, 1.90 + i * 0.07), (0.018, 0.018, 0.018), mats["red"], segments=10, rings=6)
    elif hat == "chef":
        cylinder("ChefHat", (0, 0, 2.02), 0.18, 0.22, mats["white"], vertices=24)
        sphere("ChefTop", (0, 0, 2.16), (0.20, 0.18, 0.10), mats["white"], segments=24, rings=12)

    if fur:
        sphere("FurCoat", (0, 0.02, 1.18), (0.30, 0.22, 0.44), make_mat("Fur_" + name, (0.32, 0.20, 0.14), roughness=0.95), segments=32, rings=16)

    # Arms
    if hand_up:
        arm_l = [(-0.27, 0, 1.45), (-0.36, -0.04, 1.30), (-0.34, -0.12, 1.55)]
        arm_r = [(0.27, 0, 1.45), (0.38, -0.04, 1.30), (0.40, -0.12, 1.05)]
    elif pose == "run_back":
        arm_l = [(-0.27, 0, 1.45), (-0.42, 0.10, 1.22), (-0.34, -0.10, 1.08)]
        arm_r = [(0.27, 0, 1.45), (0.42, -0.10, 1.30), (0.36, -0.24, 1.18)]
    else:
        arm_l = [(-0.27, 0, 1.45), (-0.38, -0.03, 1.22), (-0.36, -0.10, 1.00)]
        arm_r = [(0.27, 0, 1.45), (0.38, -0.03, 1.22), (0.36, -0.10, 1.00)]
    tube("ArmL", arm_l, 0.075, mats["top"] if not suit else mats["dark"])
    tube("ArmR", arm_r, 0.075, mats["top"] if not suit else mats["dark"])
    sphere("HandL", arm_l[-1], (0.07, 0.07, 0.07), mats["skin"], segments=16, rings=8)
    sphere("HandR", arm_r[-1], (0.07, 0.07, 0.07), mats["skin"], segments=16, rings=8)

    # Legs / shoes
    if pose == "run_back":
        leg_l = [(-0.12, 0, 0.96), (-0.20, 0.24, 0.52), (-0.14, 0.40, 0.10)]
        leg_r = [(0.12, 0, 0.96), (0.16, -0.18, 0.52), (0.12, -0.32, 0.10)]
    else:
        leg_l = [(-0.12, 0, 0.96), (-0.13, 0, 0.52), (-0.13, 0, 0.10)]
        leg_r = [(0.12, 0, 0.96), (0.13, 0, 0.52), (0.13, 0, 0.10)]
    tube("LegL", leg_l, 0.095, mats["bottom"])
    tube("LegR", leg_r, 0.095, mats["bottom"])
    box("ShoeL", (leg_l[-1][0], leg_l[-1][1] - 0.04, 0.055), (0.15, 0.26, 0.11), mats["shoes"], bevel=0.03)
    box("ShoeR", (leg_r[-1][0], leg_r[-1][1] - 0.04, 0.055), (0.15, 0.26, 0.11), mats["shoes"], bevel=0.03)

    if tray:
        cylinder("Tray", (-0.46, -0.12, 1.02), 0.22, 0.025, mats["gold"], vertices=32)
        cylinder("TrayGlass", (-0.52, -0.10, 1.10), 0.045, 0.12, make_mat("Glass_" + name, (0.8, 0.9, 0.85), roughness=0.15, metallic=0.1), vertices=16)
        sphere("TrayCanape", (-0.38, -0.12, 1.06), (0.05, 0.04, 0.035), mats["green"], segments=12, rings=8)
    if glass:
        cylinder("WineGlass", (0.42, -0.16, 1.10), 0.055, 0.14, make_mat("Wine_" + name, (0.65, 0.08, 0.10), roughness=0.2), vertices=16)
        cylinder("WineStem", (0.42, -0.16, 1.01), 0.012, 0.08, mats["gold"], vertices=8)
        cylinder("WineBase", (0.42, -0.16, 0.965), 0.06, 0.012, mats["gold"], vertices=16)
    if phone:
        box("Phone", (0.40, -0.22, 1.12), (0.08, 0.02, 0.14), mats["black"], rot=(0, 0, math.radians(12)), bevel=0.01)
        box("PhoneScreen", (0.40, -0.235, 1.12), (0.065, 0.005, 0.11), make_mat("PhoneGlow_" + name, (0.2, 0.6, 0.9), emission=(0.2, 0.6, 1.0), emission_strength=2.0), bevel=0.005)
    if camera:
        box("CameraBody", (0, -0.28, 1.58), (0.26, 0.10, 0.16), mats["dark"], bevel=0.02)
        cylinder("Lens", (0, -0.36, 1.58), 0.07, 0.10, mats["black"], rot=(math.radians(90), 0, 0), vertices=24)
        torus("LensRing", (0, -0.41, 1.58), 0.075, 0.012, mats["gold"], rot=(math.radians(90), 0, 0), major_segments=24, minor_segments=6)
        sphere("Flash", (0.13, -0.30, 1.70), (0.035, 0.02, 0.03), mats["white"], segments=12, rings=8)
        box("Strap", (0, 0.10, 1.40), (0.30, 0.02, 0.03), mats["black"], rot=(0, 0, math.radians(8)))
    if handbag:
        box("Handbag", (0.42, -0.12, 0.95), (0.16, 0.08, 0.18), make_mat("Bag_" + name, (0.35, 0.08, 0.10), roughness=0.4), bevel=0.03)
        torus("BagHandle", (0.42, -0.12, 1.06), 0.09, 0.012, mats["gold"], rot=(math.radians(90), 0, 0), major_segments=24, minor_segments=6)
    if mic:
        cylinder("MicBody", (0.32, -0.22, 1.45), 0.035, 0.18, mats["black"], rot=(math.radians(20), 0, math.radians(-20)), vertices=16)
        sphere("MicHead", (0.36, -0.28, 1.55), (0.055, 0.055, 0.055), mats["dark"], segments=16, rings=8)
    return mats


# ─────────────────────────────────────────────────────────────
# Backgrounds
# ─────────────────────────────────────────────────────────────

def room_shell(w=14, d=12, h=5, wall_mat=None, floor_mat=None):
    wall = wall_mat or make_mat("Wall", (0.16, 0.07, 0.045), roughness=0.8)
    floor = floor_mat or make_mat("Floor", (0.09, 0.035, 0.02), roughness=0.6)
    box("Floor", (0, 0, -0.1), (w, d, 0.2), floor)
    box("BackWall", (0, d / 2, h / 2), (w, 0.2, h), wall)
    box("SideL", (-w / 2, 0, h / 2), (0.2, d, h), wall)
    box("SideR", (w / 2, 0, h / 2), (0.2, d, h), wall)
    box("Ceiling", (0, 0, h), (w, d, 0.2), make_mat("Ceil", (0.08, 0.04, 0.03), roughness=0.9))


def long_table(y0=-2.0, y1=4.0, width=1.5, z=0.78, cloth=None, runner=False):
    cloth = cloth or checker_mat("TableCloth", (0.78, 0.10, 0.10), (0.92, 0.82, 0.62), scale=22.0)
    length = y1 - y0
    box("TableTop", (0, (y0 + y1) / 2, z), (width, length, 0.10), make_mat("Wood", (0.18, 0.08, 0.04), roughness=0.5), bevel=0.03)
    box("TableCloth", (0, (y0 + y1) / 2, z + 0.055), (width + 0.16, length + 0.12, 0.035), cloth, bevel=0.015)
    # Draped cloth sides
    box("ClothL", (-width / 2 - 0.06, (y0 + y1) / 2, z - 0.18), (0.04, length + 0.10, 0.36), cloth)
    box("ClothR", (width / 2 + 0.06, (y0 + y1) / 2, z - 0.18), (0.04, length + 0.10, 0.36), cloth)
    if runner:
        cream = make_mat("RunnerCream", (0.92, 0.86, 0.72), roughness=0.8)
        gold = make_mat("RunnerGold", (0.88, 0.64, 0.18), roughness=0.35, metallic=0.4)
        box("Runner", (0, (y0 + y1) / 2, z + 0.085), (width * 0.58, length - 0.2, 0.02), cream, bevel=0.01)
        box("RunnerEdgeL", (-width * 0.29, (y0 + y1) / 2, z + 0.095), (0.025, length - 0.2, 0.015), gold)
        box("RunnerEdgeR", (width * 0.29, (y0 + y1) / 2, z + 0.095), (0.025, length - 0.2, 0.015), gold)
    return z + 0.075



def table_setting(y, x, z, plate_mat=None, glass=True):
    plate_mat = plate_mat or make_mat("Plate", (0.93, 0.9, 0.82), roughness=0.3)
    gold = make_mat("PlateGold", (0.88, 0.64, 0.18), roughness=0.3, metallic=0.5)
    cylinder("Plate", (x, y, z + 0.015), 0.20, 0.025, plate_mat, vertices=40)
    torus("PlateRim", (x, y, z + 0.028), 0.185, 0.008, gold, major_segments=40, minor_segments=6)
    cylinder("PlateInner", (x, y, z + 0.03), 0.13, 0.012, make_mat("PlateInner", (0.86, 0.82, 0.72), roughness=0.35), vertices=32)
    if glass:
        wine = make_mat("Wine", (0.62, 0.08, 0.10), roughness=0.2)
        crystal = make_mat("Crystal", (0.85, 0.90, 0.86), roughness=0.12)
        sphere("GlassBowl", (x + 0.28, y - 0.10, z + 0.14), (0.055, 0.055, 0.075), wine, segments=20, rings=12)
        torus("GlassRim", (x + 0.28, y - 0.10, z + 0.20), 0.045, 0.006, crystal, major_segments=20, minor_segments=6)
        cylinder("GlassStem", (x + 0.28, y - 0.10, z + 0.07), 0.010, 0.09, crystal, vertices=8)
        cylinder("GlassBase", (x + 0.28, y - 0.10, z + 0.018), 0.050, 0.012, crystal, vertices=16)
    cylinder("Cutlery", (x - 0.30, y - 0.02, z + 0.02), 0.012, 0.20, make_mat("Steel", (0.72, 0.74, 0.76), roughness=0.22, metallic=1.0), rot=(0, math.radians(90), 0), vertices=8)



def christmas_tree(x, y, z=0, scale=1.0, mat=None):
    green = mat or make_mat("TreeGreen", (0.035, 0.22, 0.10), roughness=0.8)
    trunk = make_mat("Trunk", (0.22, 0.10, 0.04), roughness=0.9)
    cylinder("Trunk", (x, y, z + 0.25 * scale), 0.10 * scale, 0.5 * scale, trunk, vertices=16)
    for i, (r, h) in enumerate(((0.75, 0.9), (0.58, 0.8), (0.40, 0.7))):
        cone("TreeTier%d" % i, (x, y, z + (0.55 + i * 0.33) * scale), r * scale, 0.0, h * scale, green, vertices=24)
    star = make_mat("Star", (0.95, 0.68, 0.16), roughness=0.3, emission=(1.0, 0.65, 0.12), emission_strength=2.0)
    sphere("TreeStar", (x, y, z + 1.42 * scale), (0.09 * scale, 0.05 * scale, 0.09 * scale), star, segments=16, rings=8)
    for i in range(10):
        a = i * 0.63
        sphere("Ornament%d" % i, (x + math.cos(a) * 0.38 * scale, y - 0.22 * scale, z + (0.55 + (i % 3) * 0.25) * scale),
               (0.035, 0.025, 0.035), make_mat("Orn%d" % i, (0.8, 0.1, 0.12) if i % 2 else (0.95, 0.7, 0.15), roughness=0.25, metallic=0.4), segments=12, rings=8)


def bg_hub():
    clear_objects()
    setup_render(1600, 1000, False, 48)
    room_shell(w=13, d=12, h=4.6, wall_mat=make_mat("HubWall", (0.12, 0.05, 0.03), roughness=0.85))
    wood = make_mat("HubWood", (0.20, 0.09, 0.04), roughness=0.55)
    gold = make_mat("HubGold", (0.88, 0.64, 0.18), roughness=0.3, metallic=0.4)
    cream = make_mat("HubCream", (0.93, 0.87, 0.74), roughness=0.75)
    red = make_mat("HubRed", (0.42, 0.035, 0.05), roughness=0.55)
    green = make_mat("HubGreen", (0.04, 0.22, 0.10), roughness=0.8)
    # Wainscoting + chair rail
    box("Wainscot", (0, 5.78, 0.65), (12.8, 0.14, 1.3), wood, bevel=0.03)
    box("ChairRail", (0, 5.68, 1.32), (12.8, 0.10, 0.10), gold, bevel=0.02)
    # Framed pictures
    framed_picture("PicL", (-4.9, 5.70, 2.55), 1.05, 1.25, make_mat("ArtL", (0.12, 0.24, 0.16), roughness=0.7), wood)
    framed_picture("PicR", (5.1, 5.70, 2.45), 0.95, 1.15, make_mat("ArtR", (0.30, 0.08, 0.08), roughness=0.7), wood)
    # Shelf with bottles
    box("Shelf", (-1.6, 5.68, 1.85), (1.5, 0.22, 0.08), wood, bevel=0.02)
    for i in range(3):
        cylinder("ShelfBottle%d" % i, (-2.1 + i * 0.45, 5.62, 2.02), 0.06, 0.30, make_mat("ShelfBottle%d" % i, (0.04, 0.16, 0.07), roughness=0.2), vertices=16)
        cylinder("ShelfFoil%d" % i, (-2.1 + i * 0.45, 5.62, 2.19), 0.03, 0.06, gold, vertices=10)
    # Table with runner
    z = long_table(-2.2, 4.2, 1.55, runner=True)
    for y in (-1.2, 0.2, 1.6, 3.0):
        table_setting(y, -0.50, z)
        table_setting(y, 0.50, z)
    for x, y in ((-0.62, -1.0), (0.62, 0.6), (-0.62, 2.2), (0.62, 3.4), (0, 1.0)):
        panettone_prop(x, y, z, 1.05)
    for x, y in ((-0.62, 2.8), (0.62, 2.0), (-0.62, -1.6)):
        cylinder("Bottle", (x, y, z + 0.20), 0.06, 0.40, make_mat("Bottle", (0.03, 0.16, 0.06), roughness=0.2), vertices=20)
        cylinder("BottleNeck", (x, y, z + 0.43), 0.028, 0.14, make_mat("BottleNeck", (0.03, 0.16, 0.06), roughness=0.2), vertices=12)
        cylinder("BottleFoil", (x, y, z + 0.52), 0.035, 0.08, gold, vertices=12)
    # Sign with gold frame
    box("SignFrame", (0, 5.88, 3.12), (4.95, 0.14, 1.35), gold, bevel=0.05)
    box("SignBoard", (0, 5.80, 3.12), (4.65, 0.12, 1.15), red, bevel=0.04)
    text_obj("SignText", "CENA DELLA DITTA", (0, 5.73, 3.20), 0.52, gold, GEORGIA_BOLD)
    text_obj("SignDate", "19 · 12 · 2026", (0, 5.73, 2.72), 0.22, cream, GEORGIA)
    # Chalkboard with wood frame
    box("BoardFrame", (-3.2, 5.88, 2.0), (1.98, 0.12, 1.68), wood, bevel=0.03)
    box("ChalkBoard", (-3.2, 5.80, 2.0), (1.80, 0.10, 1.50), make_mat("Board", (0.025, 0.045, 0.035), roughness=0.95), bevel=0.02)
    text_obj("ChalkText", "TUTTI\nMERCOLEDI\nTRIPPA", (-3.2, 5.73, 2.05), 0.16, make_mat("Chalk", (0.92, 0.90, 0.80), roughness=0.8), GEORGIA_ITALIC)
    # Tree, skirt and garland
    christmas_tree(3.7, 5.1, 0, 1.35)
    cylinder("TreeSkirt", (3.7, 5.1, 0.08), 0.95, 0.06, red, vertices=40)
    for i in range(3):
        torus("TreeGarland%d" % i, (3.7, 5.1, 0.85 + i * 0.33), 0.58 - i * 0.13, 0.02, gold, major_segments=40, minor_segments=6)
    # Warm pendants
    for x, y in ((-1.2, 1.0), (1.2, 1.0), (0, 3.2)):
        cylinder("PendantCord", (x, y, 4.4), 0.008, 0.5, make_mat("Cord", (0.02, 0.02, 0.02), roughness=0.8), vertices=8)
        cone("PendantShade", (x, y, 4.0), 0.22, 0.06, 0.28, make_mat("Shade", (0.25, 0.08, 0.04), roughness=0.5), vertices=24)
        sphere("PendantBulb", (x, y, 3.86), (0.07, 0.07, 0.07), make_mat("Bulb", (1.0, 0.75, 0.35), emission=(1.0, 0.65, 0.25), emission_strength=4.0), segments=16, rings=8)
    # Garland over the table front
    tube("TableGarland", [(-0.8, -2.1, 1.0), (-0.3, -2.15, 0.98), (0.2, -2.1, 1.0), (0.7, -2.15, 0.98)], 0.04, green, resolution=8, bevel_resolution=3)
    for i in range(6):
        sphere("GarlandBerry%d" % i, (-0.7 + i * 0.28, -2.18, 1.0), (0.03, 0.02, 0.03), red, segments=10, rings=6)
    # String lights
    pts = [(-6, 5.7, 3.8), (-3, 5.5, 4.0), (0, 5.6, 3.7), (3, 5.5, 4.0), (6, 5.7, 3.8)]
    string_lights(pts, make_mat("Fairy", (1.0, 0.72, 0.3), emission=(1.0, 0.65, 0.22), emission_strength=5.0))
    # Lights
    add_light("Key", (-4, 1.5, 4.2), 900, (1.0, 0.72, 0.42), 5.0, (0, 1.5, 1.0))
    add_light("Fill", (4.5, -2, 3.0), 380, (0.55, 0.75, 1.0), 4.0, (0, 2, 1.2))
    add_light("SignSpot", (0, 1.0, 4.0), 500, (1.0, 0.65, 0.3), 3.0, (0, 5.5, 3.0))
    bg_camera((0, -6.2, 2.7), (0, 2.6, 1.4), 38)
    render_to(os.path.join(BG_DIR, "hub.webp"), 1600, 1000, False, 48)


def bg_table():
    clear_objects()
    setup_render(1600, 1000, False, 48)
    room_shell(w=11, d=13, h=4.2, wall_mat=make_mat("TableWall", (0.10, 0.045, 0.03), roughness=0.9))
    wood = make_mat("TableWood", (0.20, 0.09, 0.04), roughness=0.55)
    gold = make_mat("TableGold", (0.88, 0.64, 0.18), roughness=0.3, metallic=0.4)
    cream = make_mat("TableCream", (0.93, 0.87, 0.74), roughness=0.75)
    red = make_mat("TableRed", (0.42, 0.035, 0.05), roughness=0.55)
    green = make_mat("TableGreen", (0.04, 0.22, 0.10), roughness=0.8)
    # Wall details
    box("Wainscot", (0, 5.9, 0.65), (10.8, 0.14, 1.3), wood, bevel=0.03)
    box("ChairRail", (0, 5.8, 1.32), (10.8, 0.10, 0.10), gold, bevel=0.02)
    framed_picture("PicL", (-4.2, 5.82, 2.5), 1.0, 1.2, make_mat("TableArtL", (0.12, 0.24, 0.16), roughness=0.7), wood)
    framed_picture("PicR", (4.2, 5.82, 2.5), 1.0, 1.2, make_mat("TableArtR", (0.30, 0.08, 0.08), roughness=0.7), wood)
    for i in range(4):
        cylinder("ShelfBottle%d" % i, (-3.5 + i * 0.28, 5.7, 1.95), 0.055, 0.26, make_mat("ShelfBottleT%d" % i, (0.04, 0.16, 0.07), roughness=0.2), vertices=14)
    box("Shelf", (-3.1, 5.78, 1.82), (1.5, 0.20, 0.08), wood, bevel=0.02)
    # Table with runner
    z = long_table(-4.0, 6.0, 1.7, runner=True)
    for y in (-2.2, -0.6, 1.0, 2.6, 4.2):
        table_setting(y, -0.58, z)
        table_setting(y, 0.58, z)
    for x, y in ((-0.64, -1.8), (0.64, 0.2), (-0.64, 2.0), (0.64, 3.6)):
        panettone_prop(x, y, z, 1.0)
    for x, y in ((-0.64, -0.8), (0.64, 1.2), (-0.64, 4.4)):
        cylinder("Bottle", (x, y, z + 0.20), 0.065, 0.42, make_mat("Bottle", (0.04, 0.16, 0.07), roughness=0.2), vertices=20)
        cylinder("BottleNeck", (x, y, z + 0.44), 0.03, 0.15, make_mat("BottleNeck", (0.04, 0.16, 0.07), roughness=0.2), vertices=12)
        cylinder("BottleFoil", (x, y, z + 0.54), 0.038, 0.08, gold, vertices=12)
    # Pendant lamps
    for x, y in ((-1.0, 0.5), (1.0, 0.5), (0, 3.0)):
        cylinder("PendantCord", (x, y, 4.0), 0.008, 0.5, make_mat("Cord", (0.02, 0.02, 0.02), roughness=0.8), vertices=8)
        cone("PendantShade", (x, y, 3.6), 0.20, 0.05, 0.26, make_mat("Shade", (0.25, 0.08, 0.04), roughness=0.5), vertices=24)
        sphere("PendantBulb", (x, y, 3.47), (0.06, 0.06, 0.06), make_mat("Bulb", (1.0, 0.75, 0.35), emission=(1.0, 0.65, 0.25), emission_strength=4.0), segments=16, rings=8)
    # Garland overhead
    pts = [(-5.5, 5.8, 3.4), (-2.5, 5.2, 3.7), (0, 5.5, 3.5), (2.5, 5.2, 3.7), (5.5, 5.8, 3.4)]
    string_lights(pts, make_mat("Fairy", (1.0, 0.72, 0.3), emission=(1.0, 0.65, 0.22), emission_strength=5.0))
    add_light("Key", (-3, 1, 4.0), 760, (1.0, 0.7, 0.4), 4.5, (0, 2, 0.8))
    add_light("Fill", (3.5, -3, 2.8), 260, (0.55, 0.75, 1.0), 4.0, (0, 2, 0.8))
    bg_camera((0, -6.6, 2.1), (0, 2.6, 0.8), 42)
    render_to(os.path.join(BG_DIR, "table.webp"), 1600, 1000, False, 48)



def bg_throw():
    clear_objects()
    setup_render(1600, 1000, False, 48)
    room_shell(w=12, d=10, h=4.4, wall_mat=make_mat("ThrowWall", (0.14, 0.06, 0.04), roughness=0.85))
    wood = make_mat("ThrowWood", (0.22, 0.10, 0.05), roughness=0.55)
    gold = make_mat("ThrowGold", (0.88, 0.64, 0.18), roughness=0.3, metallic=0.4)
    # Counter at the bottom
    box("Counter", (0, -1.8, 0.55), (10, 3.0, 1.1), wood, bevel=0.05)
    box("CounterTop", (0, -1.8, 1.12), (10, 3.1, 0.12), make_mat("CounterTop", (0.32, 0.16, 0.08), roughness=0.4), bevel=0.03)
    box("CounterCloth", (0, -1.7, 1.18), (9.6, 2.9, 0.03), checker_mat("CounterCloth", (0.55, 0.05, 0.07), (0.92, 0.82, 0.64), scale=18.0), bevel=0.01)
    # Plates and props on the counter
    for x in (-3.4, -1.7, 0.0, 1.7, 3.4):
        cylinder("CounterPlate", (x, -1.6, 1.24), 0.22, 0.03, make_mat("CounterPlate", (0.93, 0.90, 0.82), roughness=0.35), vertices=32)
        torus("CounterRim", (x, -1.6, 1.26), 0.21, 0.008, gold, major_segments=32, minor_segments=6)
    # Target shelves against the wall
    for i, zz in enumerate((2.0, 2.9)):
        box("Shelf%d" % i, (0, 4.7, zz), (8.0, 0.18, 0.08), wood, bevel=0.02)
    for i, x in enumerate((-2.8, -1.0, 0.8, 2.6)):
        cylinder("Bin%d" % i, (x, 4.55, 2.25), 0.22, 0.44, make_mat("Bin", (0.08, 0.18, 0.12), roughness=0.5), vertices=24)
        cylinder("BinRim%d" % i, (x, 4.55, 2.48), 0.23, 0.04, gold, vertices=24)
    for i, x in enumerate((-2.4, 0.0, 2.4)):
        cylinder("Jar%d" % i, (x, 4.55, 3.12), 0.16, 0.30, make_mat("Jar", (0.25, 0.12, 0.06), roughness=0.4), vertices=20)
        sphere("JarLid%d" % i, (x, 4.55, 3.28), (0.17, 0.15, 0.05), gold, segments=16, rings=8)
    # Sign
    box("ThrowSign", (0, 4.75, 3.75), (4.0, 0.10, 0.75), make_mat("ThrowSign", (0.42, 0.035, 0.05), roughness=0.5), bevel=0.04)
    box("ThrowTrim", (0, 4.72, 3.40), (4.1, 0.06, 0.08), gold, bevel=0.02)
    text_obj("ThrowText", "USA & GETTA", (0, 4.68, 3.76), 0.40, gold, GEORGIA_BOLD)
    # Chalkboard
    box("Board", (-4.0, 4.7, 2.85), (1.6, 0.08, 1.4), make_mat("Board2", (0.025, 0.045, 0.035), roughness=0.95), bevel=0.02)
    box("BoardFrame", (-4.0, 4.76, 2.85), (1.75, 0.10, 1.55), wood, bevel=0.02)
    text_obj("BoardText", "OGGI\nSI\nLANCIA", (-4.0, 4.64, 2.88), 0.16, make_mat("Chalk2", (0.9, 0.88, 0.78), roughness=0.85), GEORGIA_ITALIC)
    # Hanging lights
    pts = [(-5, 4.6, 4.1), (-2.5, 4.5, 4.3), (0, 4.6, 4.1), (2.5, 4.5, 4.3), (5, 4.6, 4.1)]
    string_lights(pts, make_mat("Fairy2", (1.0, 0.72, 0.3), emission=(1.0, 0.65, 0.22), emission_strength=5.0))
    add_light("Key", (-4, 0, 4.0), 700, (1.0, 0.72, 0.42), 5.0, (0, 3, 1.8))
    add_light("Fill", (4, -4, 2.5), 300, (0.55, 0.75, 1.0), 4.0, (0, 3, 2.0))
    bg_camera((0, -6.4, 2.6), (0, 2.8, 2.0), 40)
    render_to(os.path.join(BG_DIR, "throw.webp"), 1600, 1000, False, 48)



def bg_raffle():
    clear_objects()
    setup_render(1600, 1000, False, 48)
    room_shell(w=12, d=10, h=4.6, wall_mat=make_mat("RaffleWall", (0.10, 0.03, 0.05), roughness=0.9))
    # Stage
    box("Stage", (0, 2.2, 0.18), (9.5, 5.5, 0.36), make_mat("StageWood", (0.18, 0.07, 0.035), roughness=0.5), bevel=0.05)
    box("StageEdge", (0, -0.5, 0.38), (9.5, 0.15, 0.08), make_mat("StageEdge", (0.55, 0.10, 0.08), roughness=0.4))
    # Red curtains and dark backdrop
    box("Backdrop", (0, 4.9, 2.5), (7.5, 0.12, 4.4), make_mat("RaffleBack", (0.045, 0.015, 0.03), roughness=0.95))
    for x in (-4.4, 4.4):
        box("Curtain", (x, 4.45, 2.45), (1.7, 0.28, 4.5), make_mat("Curtain", (0.42, 0.025, 0.045), roughness=0.85), bevel=0.05)
        for i in range(5):
            cylinder("Fold%d" % i, (x - 0.6 + i * 0.30, 4.30, 2.4), 0.08, 4.2, make_mat("Fold", (0.32, 0.015, 0.03), roughness=0.9), vertices=12)
    # RIFFA sign
    box("RaffleSign", (0, 4.75, 3.85), (3.6, 0.10, 0.82), make_mat("RaffleSign", (0.42, 0.04, 0.05), roughness=0.5), bevel=0.04)
    box("RaffleTrim", (0, 4.72, 3.43), (3.7, 0.06, 0.08), make_mat("Trim", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.5))
    text_obj("RaffleText", "RIFFA", (0, 4.68, 3.86), 0.42, make_mat("RaffleGold", (0.95, 0.72, 0.25), roughness=0.3), GEORGIA_BOLD)
    # Raffle drum
    cylinder("Drum", (-2.4, 2.2, 1.15), 0.58, 0.95, make_mat("Drum", (0.55, 0.06, 0.08), roughness=0.5), vertices=40)
    cylinder("DrumTop", (-2.4, 2.2, 1.66), 0.48, 0.06, make_mat("DrumTop", (0.9, 0.66, 0.18), roughness=0.35, metallic=0.4), vertices=40)
    cylinder("DrumBase", (-2.4, 2.2, 0.66), 0.60, 0.06, make_mat("DrumBase", (0.9, 0.66, 0.18), roughness=0.35, metallic=0.4), vertices=40)
    torus("DrumRing", (-2.4, 2.2, 1.30), 0.60, 0.025, make_mat("DrumRing", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.5), major_segments=40, minor_segments=8)
    for i in range(14):
        a = i * 0.9
        box("TicketStub%d" % i, (-2.4 + math.cos(a) * 0.5, 2.2 + math.sin(a) * 0.5, 1.45 + (i % 4) * 0.05),
            (0.14, 0.02, 0.06), make_mat("Stub", (0.92, 0.84, 0.62), roughness=0.8), rot=(0, 0, a), bevel=0.005)
    # Prize table
    box("PrizeTable", (2.7, 2.4, 0.85), (2.6, 1.1, 0.10), make_mat("PrizeTable", (0.22, 0.10, 0.05), roughness=0.5), bevel=0.03)
    for x in (2.0, 2.7, 3.4):
        box("PrizeLeg", (x, 2.4, 0.42), (0.10, 0.10, 0.86), make_mat("PrizeLeg", (0.15, 0.07, 0.035), roughness=0.6))
    box("PrizeCloth", (2.7, 2.4, 0.92), (2.55, 1.0, 0.03), checker_mat("PrizeCloth", (0.55, 0.05, 0.07), (0.92, 0.82, 0.64), scale=14.0), bevel=0.01)
    cylinder("PrizeBottle", (2.0, 2.4, 1.10), 0.07, 0.38, make_mat("PrizeBottle", (0.04, 0.16, 0.07), roughness=0.2), vertices=20)
    cylinder("PrizeFoil", (2.0, 2.4, 1.32), 0.038, 0.08, make_mat("PrizeFoil", (0.9, 0.65, 0.18), roughness=0.25, metallic=0.8), vertices=12)
    box("PrizeBox", (2.7, 2.4, 1.14), (0.42, 0.38, 0.42), make_mat("PrizeBox", (0.55, 0.05, 0.07), roughness=0.5), bevel=0.03)
    box("PrizeRibbon", (2.7, 2.22, 1.14), (0.07, 0.02, 0.44), make_mat("PrizeRibbon", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.4))
    box("PrizeGift", (3.4, 2.4, 1.06), (0.32, 0.30, 0.28), make_mat("PrizeGift", (0.10, 0.30, 0.14), roughness=0.5), bevel=0.03)
    # Spotlights
    add_light("SpotL", (-3.5, -1.0, 4.4), 900, (1.0, 0.72, 0.38), 2.5, (-2.2, 2.5, 1.4))
    add_light("SpotR", (3.5, -1.0, 4.4), 700, (1.0, 0.55, 0.28), 2.5, (2.4, 2.5, 1.4))
    add_light("Fill", (0, -5, 2.5), 250, (0.55, 0.65, 0.95), 4.0, (0, 2, 2.0))
    pts = [(-5, 4.4, 4.0), (-2.5, 4.2, 4.2), (0, 4.4, 4.0), (2.5, 4.2, 4.2), (5, 4.4, 4.0)]
    string_lights(pts, make_mat("RaffleFairy", (1.0, 0.72, 0.3), emission=(1.0, 0.65, 0.22), emission_strength=5.0))
    bg_camera((0, -6.8, 2.4), (0, 2.8, 1.8), 40)
    render_to(os.path.join(BG_DIR, "raffle.webp"), 1600, 1000, False, 48)


def bg_runway():
    clear_objects()
    setup_render(1600, 1000, False, 48)
    room_shell(w=12, d=12, h=4.8, wall_mat=make_mat("RunwayWall", (0.10, 0.04, 0.04), roughness=0.9))
    # Runway
    box("Runway", (0, 1.0, 0.16), (3.2, 10.0, 0.32), make_mat("RunwayCarpet", (0.55, 0.05, 0.07), roughness=0.85), bevel=0.04)
    box("RunwayEdgeL", (-1.62, 1.0, 0.34), (0.08, 10.0, 0.06), make_mat("RunwayGold", (0.88, 0.64, 0.18), roughness=0.3, metallic=0.5))
    box("RunwayEdgeR", (1.62, 1.0, 0.34), (0.08, 10.0, 0.06), make_mat("RunwayGold", (0.88, 0.64, 0.18), roughness=0.3, metallic=0.5))
    # Backdrop
    box("RunBackdrop", (0, 5.2, 2.5), (8, 0.12, 4.4), make_mat("RunBack", (0.06, 0.02, 0.035), roughness=0.95))
    for x in (-4.6, 4.6):
        box("RunCurtain", (x, 4.8, 2.4), (1.4, 0.26, 4.4), make_mat("RunCurtain", (0.40, 0.025, 0.045), roughness=0.85), bevel=0.05)
    box("RunSign", (0, 5.05, 3.9), (4.4, 0.10, 0.9), make_mat("RunSign", (0.42, 0.04, 0.05), roughness=0.5), bevel=0.04)
    text_obj("RunText", "MIGLIOR OUTFIT", (0, 4.98, 3.92), 0.38, make_mat("RunGold", (0.95, 0.72, 0.25), roughness=0.3), GEORGIA_BOLD)
    # Judges table
    box("JudgeTable", (3.1, 2.0, 0.85), (2.4, 1.0, 0.10), make_mat("JudgeTable", (0.22, 0.10, 0.05), roughness=0.5), bevel=0.03)
    for x in (2.2, 3.1, 4.0):
        box("JudgeLeg", (x, 2.0, 0.42), (0.10, 0.10, 0.86), make_mat("JudgeLeg", (0.15, 0.07, 0.035), roughness=0.6))
    box("JudgeCloth", (3.1, 2.0, 0.92), (2.35, 0.95, 0.03), make_mat("JudgeCloth", (0.92, 0.88, 0.78), roughness=0.7), bevel=0.01)
    for x in (2.6, 3.1, 3.6):
        cylinder("JudgeGlass", (x, 2.0, 1.02), 0.05, 0.14, make_mat("JudgeGlass", (0.8, 0.88, 0.82), roughness=0.15), vertices=16)
    box("JudgeSign", (3.1, 2.55, 1.18), (1.0, 0.03, 0.22), make_mat("JudgeSign", (0.42, 0.04, 0.05), roughness=0.5), bevel=0.02)
    text_obj("JudgeText", "GIURIA", (3.1, 2.53, 1.18), 0.16, make_mat("JudgeGold", (0.95, 0.72, 0.25), roughness=0.3), GEORGIA_BOLD)
    # Spotlights and garland
    add_light("RunKey", (0, -1, 4.5), 900, (1.0, 0.72, 0.38), 3.0, (0, 2, 1.4))
    add_light("RunFill", (-4, -3, 3.0), 300, (0.55, 0.65, 0.95), 4.0, (0, 2, 1.2))
    pts = [(-5.5, 4.6, 4.2), (-2.5, 4.4, 4.4), (0, 4.6, 4.2), (2.5, 4.4, 4.4), (5.5, 4.6, 4.2)]
    string_lights(pts, make_mat("RunFairy", (1.0, 0.72, 0.3), emission=(1.0, 0.65, 0.22), emission_strength=5.0))
    bg_camera((0, -6.8, 2.4), (0, 2.6, 1.4), 40)
    render_to(os.path.join(BG_DIR, "runway.webp"), 1600, 1000, False, 48)


def bg_dj():
    clear_objects()
    setup_render(1600, 1000, False, 48)
    room_shell(w=14, d=12, h=5.0, wall_mat=make_mat("DJWall", (0.025, 0.02, 0.045), roughness=0.9),
               floor_mat=make_mat("DJFloor", (0.035, 0.025, 0.05), roughness=0.45, metallic=0.2))
    # Dance floor tiles
    for i in range(-4, 5):
        for j in range(0, 6):
            tile = make_mat("Tile%d_%d" % (i, j), (0.08, 0.03, 0.12) if (i + j) % 2 else (0.03, 0.05, 0.10), roughness=0.3, metallic=0.3)
            box("Tile%d_%d" % (i, j), (i * 1.1, -1.5 + j * 1.1, 0.02), (1.0, 1.0, 0.04), tile, bevel=0.01)
    # DJ booth
    box("Booth", (0, 4.2, 0.9), (4.6, 1.2, 1.8), make_mat("Booth", (0.02, 0.02, 0.03), roughness=0.5), bevel=0.05)
    box("BoothTop", (0, 4.2, 1.82), (4.8, 1.4, 0.12), make_mat("BoothTop", (0.10, 0.08, 0.06), roughness=0.4), bevel=0.03)
    for x in (-1.0, 1.0):
        cylinder("Turntable", (x, 4.1, 1.90), 0.42, 0.06, make_mat("Turntable", (0.03, 0.03, 0.035), roughness=0.3), vertices=32)
        cylinder("Vinyl", (x, 4.1, 1.94), 0.34, 0.02, make_mat("Vinyl", (0.01, 0.01, 0.012), roughness=0.2), vertices=32)
        torus("VinylRing", (x, 4.1, 1.96), 0.22, 0.012, make_mat("VinylRing", (0.8, 0.55, 0.15), roughness=0.3, metallic=0.5), major_segments=32, minor_segments=6)
    # Speakers
    for x in (-3.4, 3.4):
        box("Speaker", (x, 3.6, 1.1), (1.1, 0.8, 2.2), make_mat("Speaker", (0.02, 0.02, 0.025), roughness=0.6), bevel=0.05)
        for z in (0.55, 1.35):
            cylinder("SpeakerCone", (x, 3.18, z), 0.28, 0.06, make_mat("SpeakerCone", (0.10, 0.08, 0.07), roughness=0.6), rot=(math.radians(90), 0, 0), vertices=28)
            cylinder("SpeakerInner", (x, 3.14, z), 0.12, 0.04, make_mat("SpeakerInner", (0.35, 0.25, 0.12), roughness=0.4, metallic=0.4), rot=(math.radians(90), 0, 0), vertices=20)
    # Neon sign
    box("NeonBoard", (0, 5.6, 4.0), (3.0, 0.10, 1.0), make_mat("NeonBoard", (0.02, 0.01, 0.03), roughness=0.8), bevel=0.03)
    text_obj("NeonText", "CDD", (0, 5.53, 4.02), 0.65, make_mat("NeonPink", (1.0, 0.15, 0.45), roughness=0.3, emission=(1.0, 0.1, 0.4), emission_strength=8.0), GEORGIA_BOLD)
    text_obj("NeonSub", "DJ SET", (0, 5.52, 3.45), 0.22, make_mat("NeonCyan", (0.1, 0.8, 1.0), roughness=0.3, emission=(0.1, 0.8, 1.0), emission_strength=6.0), GEORGIA)
    # Disco ball
    sphere("DiscoBall", (0, 3.8, 4.35), (0.38, 0.38, 0.38), make_mat("Disco", (0.8, 0.82, 0.85), roughness=0.1, metallic=1.0), segments=32, rings=16)
    cylinder("DiscoCord", (0, 3.8, 4.9), 0.01, 0.8, make_mat("Cord", (0.02, 0.02, 0.02), roughness=0.8), vertices=8)
    # Bar on the right
    box("Bar", (5.4, 1.5, 0.8), (2.2, 4.0, 1.6), make_mat("Bar", (0.15, 0.06, 0.03), roughness=0.5), bevel=0.06)
    box("BarTop", (5.4, 1.5, 1.65), (2.4, 4.2, 0.12), make_mat("BarTop", (0.30, 0.14, 0.07), roughness=0.4), bevel=0.03)
    for y in (-0.2, 1.5, 3.2):
        cylinder("BarBottle", (5.3, y, 1.95), 0.06, 0.35, make_mat("BarBottle", (0.04, 0.16, 0.07), roughness=0.2), vertices=16)
        cylinder("BarFoil", (5.3, y, 2.15), 0.03, 0.07, make_mat("BarFoil", (0.9, 0.65, 0.18), roughness=0.25, metallic=0.8), vertices=10)
    # Crowd silhouettes kept to the sides so the lane area stays readable
    crowd = [(-5.2, -0.4), (-4.0, 1.4), (4.0, 1.4), (5.2, -0.4), (-3.3, 3.0), (3.3, 3.0)]
    crowd_mat = make_mat("Crowd", (0.02, 0.015, 0.025), roughness=0.9)
    for i, (x, y) in enumerate(crowd):
        sphere("CrowdHead%d" % i, (x, y, 1.55), (0.22, 0.20, 0.22), crowd_mat, segments=16, rings=10)
        tube("CrowdBody%d" % i, [(x, y, 1.35), (x, y, 0.75)], 0.22, crowd_mat, resolution=6, bevel_resolution=3)
    # Lights
    add_light("DJKey", (-3, -2, 4.5), 900, (0.45, 0.65, 1.0), 4.0, (0, 2, 1.5))
    add_light("DJPink", (3, 2, 3.5), 700, (1.0, 0.15, 0.45), 3.0, (0, 3, 2.0))
    add_light("DJWarm", (0, -4, 3.0), 400, (1.0, 0.6, 0.3), 3.0, (0, 3, 1.5))
    bg_camera((0, -7.0, 2.8), (0, 2.8, 1.9), 38)
    render_to(os.path.join(BG_DIR, "dj.webp"), 1600, 1000, False, 48)


def render_person(filename, builder, camera="front"):
    clear_objects()
    setup_render(512, 768, True, 56)
    cam = front_camera() if camera == "front" else back_camera()
    studio_lights(True)
    builder()
    fit_sprite_camera(cam, 1.16)
    render_to(os.path.join(CHAR_DIR, filename + ".webp"), 512, 768, True, 56)


def player_classic(front=True):
    def build():
        mats = build_person(
            "PlayerClassic",
            skin=(0.70, 0.46, 0.32),
            top=(0.86, 0.78, 0.62),
            bottom=(0.10, 0.12, 0.16),
            shoes=(0.18, 0.10, 0.05),
            hair=(0.10, 0.06, 0.035),
            pose="stand" if front else "run_back",
        )
        # Christmas stripes on the sweater
        for i, key in enumerate(("red", "green", "red")):
            box("Stripe%d" % i, (0, 0, 1.10 + i * 0.11), (0.47, 0.295, 0.035), mats[key], bevel=0.005)
        # Little tree on the chest
        for i in range(3):
            cone("ChestTree%d" % i, (0, -0.16, 1.04 + i * 0.075), 0.085 - i * 0.018, 0.0, 0.09, mats["green"], rot=(math.radians(90), 0, 0), vertices=4)
        sphere("ChestStar", (0, -0.17, 1.29), (0.022, 0.010, 0.022), mats["gold"], segments=10, rings=6)
        # "CDD" on the back
        text_obj("BackText", "CDD", (0, 0.158, 1.22), 0.10, mats["red"], GEORGIA_BOLD, rot=(math.radians(-90), 0, 0))
        # Red beanie
        sphere("Beanie", (0, 0, 1.91), (0.225, 0.205, 0.12), mats["red"], segments=32, rings=16)
        torus("BeanieBand", (0, 0, 1.85), 0.215, 0.030, mats["white"], major_segments=32, minor_segments=8)
        sphere("BeaniePom", (0, 0, 2.03), (0.07, 0.07, 0.07), mats["white"], segments=16, rings=8)
        # Scarf
        torus("Scarf", (0, 0, 1.54), 0.165, 0.045, mats["red"], major_segments=28, minor_segments=8)
        box("ScarfTail", (0.10, -0.16, 1.36), (0.10, 0.04, 0.28), mats["red"], bevel=0.01)
        for i in range(3):
            box("ScarfFringe%d" % i, (0.06 + i * 0.04, -0.17, 1.21), (0.018, 0.02, 0.06), mats["red"])
    return build


def player_elegant(front=True):
    return lambda: build_person(
        "PlayerElegant",
        skin=(0.70, 0.46, 0.32),
        top=(0.05, 0.05, 0.06),
        bottom=(0.05, 0.05, 0.06),
        shoes=(0.02, 0.02, 0.02),
        hair=(0.08, 0.05, 0.03),
        pose="stand" if front else "run_back",
        suit=True,
        bowtie=True,
    )


def player_sweater(front=True):
    def build():
        mats = build_person(
            "PlayerSweater",
            skin=(0.70, 0.46, 0.32),
            top=(0.08, 0.30, 0.14),
            bottom=(0.12, 0.13, 0.18),
            shoes=(0.18, 0.10, 0.05),
            hair=(0.10, 0.06, 0.035),
            pose="stand" if front else "run_back",
        )
        # Ugly sweater pattern: a little tree and dots on both sides
        red = make_mat("SweaterRed", (0.72, 0.06, 0.08), roughness=0.6)
        gold = make_mat("SweaterGold", (0.92, 0.68, 0.2), roughness=0.4)
        for i in range(3):
            cone("SweaterTreeF%d" % i, (0, -0.155, 1.08 + i * 0.09), 0.11 - i * 0.025, 0.0, 0.10, red, rot=(math.radians(90), 0, 0), vertices=4)
            cone("SweaterTreeB%d" % i, (0, 0.155, 1.08 + i * 0.09), 0.11 - i * 0.025, 0.0, 0.10, red, rot=(math.radians(-90), 0, 0), vertices=4)
        for i in range(6):
            a = i * 1.05
            sphere("SweaterDotF%d" % i, (math.cos(a) * 0.16, -0.15, 1.32 + math.sin(a) * 0.12), (0.018, 0.010, 0.018), gold, segments=10, rings=6)
            sphere("SweaterDotB%d" % i, (math.cos(a) * 0.16, 0.15, 1.32 + math.sin(a) * 0.12), (0.018, 0.010, 0.018), gold, segments=10, rings=6)
        sphere("Beanie", (0, 0, 1.91), (0.225, 0.205, 0.12), red, segments=32, rings=16)
        torus("BeanieBand", (0, 0, 1.85), 0.215, 0.030, gold, major_segments=32, minor_segments=8)
        sphere("BeaniePom", (0, 0, 2.03), (0.07, 0.07, 0.07), gold, segments=16, rings=8)
    return build


def char_boss():
    def build():
        build_person(
            "Boss",
            skin=(0.68, 0.45, 0.31),
            top=(0.06, 0.07, 0.10),
            bottom=(0.05, 0.05, 0.07),
            shoes=(0.02, 0.02, 0.02),
            hair=(0.18, 0.16, 0.14),
            suit=True,
            tie=(0.62, 0.04, 0.06),
            glasses=True,
            mustache=True,
            glass=True,
        )
    return build


def char_host():
    def build():
        build_person(
            "Host",
            skin=(0.68, 0.45, 0.31),
            top=(0.06, 0.07, 0.10),
            bottom=(0.05, 0.05, 0.07),
            shoes=(0.02, 0.02, 0.02),
            hair=(0.18, 0.16, 0.14),
            suit=True,
            tie=(0.62, 0.04, 0.06),
            glasses=True,
            mustache=True,
            mic=True,
        )
    return build


def char_waiter():
    def build():
        build_person(
            "Waiter",
            skin=(0.66, 0.43, 0.29),
            top=(0.92, 0.9, 0.84),
            bottom=(0.04, 0.04, 0.05),
            shoes=(0.02, 0.02, 0.02),
            hair=(0.06, 0.04, 0.03),
            suit=False,
            bowtie=True,
            apron=True,
            tray=True,
        )
    return build


def char_dj():
    def build():
        build_person(
            "DJ",
            skin=(0.60, 0.38, 0.25),
            top=(0.04, 0.04, 0.06),
            bottom=(0.04, 0.04, 0.06),
            shoes=(0.02, 0.02, 0.02),
            hair=(0.02, 0.02, 0.02),
            headphones=True,
            shades=True,
            hand_up=True,
        )
    return build


def char_colleague():
    def build():
        build_person(
            "Colleague",
            skin=(0.72, 0.50, 0.36),
            top=(0.65, 0.10, 0.12),
            bottom=(0.12, 0.13, 0.18),
            shoes=(0.18, 0.10, 0.05),
            hair=(0.20, 0.12, 0.06),
            phone=True,
            hat="party",
        )
    return build


def char_photographer():
    def build():
        build_person(
            "Photographer",
            skin=(0.64, 0.42, 0.28),
            top=(0.10, 0.16, 0.22),
            bottom=(0.08, 0.08, 0.10),
            shoes=(0.02, 0.02, 0.02),
            hair=(0.08, 0.05, 0.03),
            camera=True,
        )
    return build


def char_zia():
    def build():
        build_person(
            "Zia",
            skin=(0.72, 0.50, 0.38),
            top=(0.35, 0.12, 0.16),
            bottom=(0.15, 0.10, 0.08),
            shoes=(0.05, 0.03, 0.02),
            hair=(0.62, 0.60, 0.56),
            fur=True,
            glasses=True,
            handbag=True,
        )
    return build


# ─────────────────────────────────────────────────────────────
# Props, items, powerups
# ─────────────────────────────────────────────────────────────

def render_prop(filename, builder, camera="prop", size=512, height=512, samples=44):
    clear_objects()
    setup_render(size, height, True, samples)
    cam = prop_camera() if camera == "prop" else front_camera()
    studio_lights(True)
    builder()()
    fit_sprite_camera(cam, 1.15)
    render_to(os.path.join(PROP_DIR, filename + ".webp"), size, height, True, samples)


def prop_table():
    def build():
        cloth = checker_mat("TableCloth", (0.72, 0.08, 0.09), (0.92, 0.82, 0.64), scale=9.0)
        z = 0.72
        cylinder("TableTop", (0, 0, z), 0.68, 0.08, make_mat("Wood", (0.20, 0.09, 0.04), roughness=0.5), vertices=48)
        cylinder("Cloth", (0, 0, z + 0.05), 0.72, 0.04, cloth, vertices=48)
        cone("ClothDrape", (0, 0, z - 0.22), 0.72, 0.62, 0.44, cloth, vertices=48)
        for x in (-0.28, 0.28):
            cylinder("Plate", (x, -0.12, z + 0.09), 0.18, 0.025, make_mat("Plate", (0.93, 0.9, 0.82), roughness=0.3), vertices=32)
            cylinder("PlateIn", (x, -0.12, z + 0.105), 0.12, 0.012, make_mat("PlateIn", (0.85, 0.82, 0.72), roughness=0.35), vertices=28)
        cylinder("Bottle", (0, 0.28, z + 0.20), 0.07, 0.42, make_mat("Bottle", (0.04, 0.16, 0.07), roughness=0.2), vertices=20)
        cylinder("BottleNeck", (0, 0.28, z + 0.44), 0.03, 0.15, make_mat("BottleNeck", (0.04, 0.16, 0.07), roughness=0.2), vertices=12)
        cylinder("BottleFoil", (0, 0.28, z + 0.54), 0.038, 0.08, make_mat("Foil", (0.9, 0.65, 0.18), roughness=0.25, metallic=0.8), vertices=12)
        cylinder("Panettone", (0, -0.42, z + 0.15), 0.15, 0.18, make_mat("Panettone", (0.76, 0.52, 0.18), roughness=0.6), vertices=28)
        cone("PanTop", (0, -0.42, z + 0.26), 0.15, 0.04, 0.08, make_mat("PanTop", (0.68, 0.44, 0.14), roughness=0.6), vertices=28)
        # Candle
        cylinder("Candle", (0.35, 0.25, z + 0.16), 0.035, 0.22, make_mat("Candle", (0.92, 0.86, 0.72), roughness=0.6), vertices=16)
        sphere("Flame", (0.35, 0.25, z + 0.30), (0.025, 0.025, 0.05), make_mat("Flame", (1.0, 0.55, 0.12), emission=(1.0, 0.5, 0.1), emission_strength=5.0), segments=12, rings=8)
    return build


def prop_chair():
    def build():
        wood = make_mat("ChairWood", (0.20, 0.09, 0.04), roughness=0.55)
        cushion = make_mat("Cushion", (0.55, 0.06, 0.08), roughness=0.8)
        box("Seat", (0, 0, 0.55), (0.62, 0.58, 0.10), wood, bevel=0.03)
        box("Cushion", (0, 0, 0.62), (0.56, 0.52, 0.08), cushion, bevel=0.04)
        for x in (-0.26, 0.26):
            for y in (-0.22, 0.22):
                box("Leg", (x, y, 0.28), (0.07, 0.07, 0.55), wood, bevel=0.015)
        box("Back", (0, 0.27, 1.02), (0.60, 0.08, 0.78), wood, bevel=0.03)
        for x in (-0.20, 0.0, 0.20):
            box("Slat", (x, 0.27, 1.02), (0.06, 0.04, 0.62), wood)
    return build


def prop_bottle():
    def build():
        glass = make_mat("BottleGlass", (0.03, 0.15, 0.06), roughness=0.18, coat=0.3)
        cylinder("Body", (0, 0, 0.30), 0.10, 0.60, glass, vertices=28)
        cylinder("Shoulder", (0, 0, 0.62), 0.08, 0.10, glass, vertices=24)
        cylinder("Neck", (0, 0, 0.76), 0.035, 0.20, glass, vertices=16)
        cylinder("Foil", (0, 0, 0.89), 0.045, 0.10, make_mat("Foil", (0.9, 0.65, 0.18), roughness=0.25, metallic=0.8), vertices=16)
        cylinder("Label", (0, -0.10, 0.30), 0.105, 0.16, make_mat("Label", (0.92, 0.82, 0.62), roughness=0.5), rot=(math.radians(90), 0, 0), vertices=24)
    return build


def prop_panettone_box():
    def build():
        box("Box", (0, 0, 0.35), (0.70, 0.46, 0.70), make_mat("BoxRed", (0.55, 0.05, 0.07), roughness=0.5), bevel=0.04)
        box("BoxLid", (0, 0, 0.72), (0.74, 0.50, 0.08), make_mat("BoxGold", (0.85, 0.60, 0.16), roughness=0.35, metallic=0.4), bevel=0.03)
        box("RibbonV", (0, -0.26, 0.42), (0.10, 0.02, 0.76), make_mat("Ribbon", (0.95, 0.78, 0.28), roughness=0.3, metallic=0.3))
        box("RibbonH", (0, -0.26, 0.42), (0.72, 0.02, 0.10), make_mat("Ribbon", (0.95, 0.78, 0.28), roughness=0.3, metallic=0.3))
        sphere("BowL", (-0.10, -0.30, 0.80), (0.12, 0.04, 0.08), make_mat("Bow", (0.9, 0.65, 0.18), roughness=0.3), segments=16, rings=8)
        sphere("BowR", (0.10, -0.30, 0.80), (0.12, 0.04, 0.08), make_mat("Bow", (0.9, 0.65, 0.18), roughness=0.3), segments=16, rings=8)
        text_obj("BoxText", "CDD", (0, -0.245, 0.36), 0.14, make_mat("BoxText", (0.95, 0.82, 0.55), roughness=0.4), GEORGIA_BOLD)
    return build


def prop_speaker():
    def build():
        box("Cab", (0, 0, 0.55), (0.75, 0.45, 1.10), make_mat("Cab", (0.035, 0.03, 0.03), roughness=0.6), bevel=0.04)
        cylinder("Woofer", (0, -0.24, 0.42), 0.24, 0.06, make_mat("Cone", (0.10, 0.09, 0.08), roughness=0.7), rot=(math.radians(90), 0, 0), vertices=32)
        cylinder("WooferInner", (0, -0.28, 0.42), 0.10, 0.04, make_mat("ConeInner", (0.25, 0.20, 0.12), roughness=0.5, metallic=0.4), rot=(math.radians(90), 0, 0), vertices=24)
        cylinder("Tweeter", (0, -0.24, 0.85), 0.10, 0.05, make_mat("Tweet", (0.15, 0.13, 0.10), roughness=0.4), rot=(math.radians(90), 0, 0), vertices=24)
        cylinder("Knob", (0.25, -0.24, 1.02), 0.035, 0.03, make_mat("Knob", (0.8, 0.55, 0.15), roughness=0.3, metallic=0.6), rot=(math.radians(90), 0, 0), vertices=12)
    return build


def prop_tree():
    def build():
        christmas_tree(0, 0, 0, 0.9)
    return build


def render_item(filename, builder, size=512, samples=44, flat=False):
    clear_objects()
    setup_render(size, size, True, samples)
    cam = front_camera() if flat else prop_camera()
    studio_lights(True)
    builder()()
    fit_sprite_camera(cam, 1.16)
    render_to(os.path.join(ITEM_DIR, filename + ".webp"), size, size, True, samples)


def item_panettone():
    def build():
        cake = make_mat("PanCake", (0.86, 0.62, 0.26), roughness=0.62)
        crust = make_mat("PanCrust", (0.55, 0.30, 0.10), roughness=0.72)
        paper = make_mat("PanPaperItem", (0.94, 0.88, 0.74), roughness=0.8)
        red = make_mat("PanFruitRed", (0.72, 0.10, 0.08), roughness=0.45)
        green = make_mat("PanFruitGreen", (0.16, 0.36, 0.12), roughness=0.5)
        gold = make_mat("PanFruitGold", (0.95, 0.70, 0.20), roughness=0.4)
        cylinder("Plate", (0, 0, 0.10), 0.55, 0.05, paper, vertices=40)
        torus("PlateRim", (0, 0, 0.13), 0.52, 0.012, red, major_segments=40, minor_segments=6)
        wedge("Slice", (-0.30, -0.20, 0.18), (0.60, 0.42, 0.26), cake)
        tube("Crust", [(0.30, -0.20, 0.44), (0.05, 0.02, 0.46), (-0.30, 0.22, 0.44)], 0.026, crust)
        for i, (x, y, mat) in enumerate(((-0.10, -0.08, red), (0.06, 0.02, green), (-0.16, 0.05, gold), (0.10, -0.12, gold), (-0.02, 0.10, red))):
            sphere("Fruit%d" % i, (x, y, 0.455), (0.035, 0.028, 0.025), mat, segments=12, rings=8)
        for i in range(7):
            a = i * 0.9
            sphere("Sugar%d" % i, (-0.10 + math.cos(a) * 0.10, -0.02 + math.sin(a) * 0.06, 0.462), (0.012, 0.012, 0.008), paper, segments=8, rings=6)
    return build


def item_ticket():
    def build():
        paper = make_mat("TicketPaper", (0.95, 0.86, 0.64), roughness=0.7)
        red = make_mat("TicketRed", (0.65, 0.06, 0.08), roughness=0.5)
        gold = make_mat("TicketGold", (0.92, 0.68, 0.18), roughness=0.3, metallic=0.5)
        box("Ticket", (0, 0, 0.35), (0.78, 0.02, 0.42), paper, bevel=0.02)
        box("Stripe", (0, -0.012, 0.35), (0.18, 0.005, 0.42), red)
        text_obj("TicketText", "19", (0.05, -0.026, 0.35), 0.24, red, GEORGIA_BOLD)
        text_obj("TicketSub", "CDD", (0.05, -0.026, 0.50), 0.07, red, GEORGIA_BOLD)
        for i in range(6):
            sphere("Perf%d" % i, (-0.30, -0.02, 0.17 + i * 0.07), (0.012, 0.004, 0.012), make_mat("Perf", (0.6, 0.5, 0.4), roughness=0.8), segments=8, rings=6)
        star = make_mat("TicketStar", (0.95, 0.72, 0.20), roughness=0.3, metallic=0.5)
        sphere("Star", (-0.24, -0.026, 0.38), (0.04, 0.01, 0.04), star, segments=10, rings=6)
    return build



def item_tortelli():
    def build():
        plate = make_mat("TortPlate", (0.94, 0.91, 0.84), roughness=0.3)
        pasta = make_mat("Pasta", (0.90, 0.74, 0.42), roughness=0.55)
        sauce = make_mat("Sauce", (0.62, 0.10, 0.05), roughness=0.5)
        cylinder("Plate", (0, 0, 0.15), 0.55, 0.06, plate, vertices=48)
        cylinder("PlateIn", (0, 0, 0.18), 0.45, 0.03, make_mat("TortPlateIn", (0.88, 0.84, 0.74), roughness=0.4), vertices=40)
        for i in range(7):
            a = i * 0.9
            r = 0.22 if i % 2 else 0.30
            sphere("Tortello%d" % i, (math.cos(a) * r, math.sin(a) * r, 0.23), (0.11, 0.08, 0.05), pasta, segments=20, rings=12)
            sphere("Sauce%d" % i, (math.cos(a) * r, math.sin(a) * r, 0.27), (0.05, 0.04, 0.015), sauce, segments=12, rings=6)
        for i in range(3):
            sphere("Sage%d" % i, (-0.18 + i * 0.12, -0.12, 0.27), (0.06, 0.035, 0.012), make_mat("Sage", (0.18, 0.32, 0.12), roughness=0.8), segments=12, rings=6)
    return build


def item_gift():
    def build():
        box("Gift", (0, 0, 0.32), (0.60, 0.48, 0.62), make_mat("GiftRed", (0.55, 0.05, 0.07), roughness=0.5), bevel=0.04)
        box("RibbonV", (0, -0.25, 0.32), (0.10, 0.02, 0.68), make_mat("GiftGold", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.4))
        box("RibbonH", (0, -0.25, 0.32), (0.64, 0.02, 0.10), make_mat("GiftGold", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.4))
        sphere("BowL", (-0.10, -0.28, 0.68), (0.12, 0.04, 0.08), make_mat("GiftBow", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.4), segments=16, rings=8)
        sphere("BowR", (0.10, -0.28, 0.68), (0.12, 0.04, 0.08), make_mat("GiftBow", (0.9, 0.66, 0.18), roughness=0.3, metallic=0.4), segments=16, rings=8)
    return build


def render_power(filename, builder, size=512, samples=44, flat=False):
    clear_objects()
    setup_render(size, size, True, samples)
    cam = front_camera() if flat else prop_camera()
    studio_lights(True)
    builder()()
    fit_sprite_camera(cam, 1.15)
    render_to(os.path.join(POWER_DIR, filename + ".webp"), size, size, True, samples)


def power_plate():
    def build():
        plate = make_mat("PaperPlate", (0.93, 0.90, 0.84), roughness=0.75)
        rim = make_mat("PlateRim", (0.62, 0.06, 0.08), roughness=0.5)
        for i in range(4):
            z = 0.18 + i * 0.055
            cylinder("Plate%d" % i, (0.02 * (i % 2), 0, z), 0.46, 0.035, plate, vertices=48)
            torus("Rim%d" % i, (0.02 * (i % 2), 0, z + 0.02), 0.44, 0.018, rim, major_segments=48, minor_segments=8)
    return build


def power_spumante():
    def build():
        glass = make_mat("FluteGlass", (0.88, 0.92, 0.88), roughness=0.10)
        liquid = make_mat("FluteLiquid", (0.95, 0.62, 0.12), roughness=0.14, emission=(0.9, 0.5, 0.05), emission_strength=0.5)
        amber = make_mat("FluteAmber", (0.88, 0.52, 0.10), roughness=0.18)
        cone("Bowl", (0, 0, 0.52), 0.095, 0.145, 0.36, amber, vertices=32)
        cylinder("Liquid", (0, 0, 0.42), 0.12, 0.14, liquid, vertices=32)
        torus("Rim", (0, 0, 0.70), 0.145, 0.008, glass, major_segments=32, minor_segments=6)
        cylinder("Stem", (0, 0, 0.25), 0.022, 0.26, glass, vertices=12)
        cylinder("Base", (0, 0, 0.10), 0.14, 0.03, glass, vertices=32)
        for i in range(5):
            sphere("Bubble%d" % i, (math.cos(i * 1.3) * 0.06, math.sin(i * 1.3) * 0.02, 0.34 + i * 0.05), (0.012, 0.012, 0.012), glass, segments=8, rings=6)
    return build


def power_espresso():
    def build():
        cup = make_mat("Cup", (0.95, 0.92, 0.86), roughness=0.4)
        coffee = make_mat("Coffee", (0.18, 0.08, 0.03), roughness=0.35)
        cylinder("Cup", (0, 0, 0.25), 0.28, 0.30, cup, vertices=32)
        cylinder("Coffee", (0, 0, 0.39), 0.245, 0.03, coffee, vertices=32)
        torus("Handle", (0.30, 0, 0.28), 0.10, 0.03, cup, rot=(math.radians(90), 0, 0), major_segments=24, minor_segments=8)
        cylinder("Saucer", (0, 0, 0.12), 0.40, 0.03, cup, vertices=40)
        for i in range(3):
            tube("Steam%d" % i, [(-0.06 + i * 0.06, 0, 0.42), (-0.02 + i * 0.06, -0.02, 0.55), (-0.04 + i * 0.06, 0.01, 0.66)], 0.012, make_mat("Steam", (0.9, 0.88, 0.8), roughness=0.9), resolution=6, bevel_resolution=2)
    return build


def power_mistletoe():
    def build():
        leaf = make_mat("Mistleaf", (0.08, 0.28, 0.10), roughness=0.7)
        berry = make_mat("Berry", (0.78, 0.08, 0.10), roughness=0.3)
        ribbon = make_mat("MistleRibbon", (0.85, 0.60, 0.16), roughness=0.4, metallic=0.3)
        for i in range(8):
            a = i * 0.78
            sphere("Leaf%d" % i, (math.cos(a) * 0.25, math.sin(a) * 0.18, 0.35 + math.sin(a * 2) * 0.06), (0.18, 0.06, 0.025), leaf, segments=16, rings=8)
        for i in range(5):
            a = i * 1.25
            sphere("Berry%d" % i, (math.cos(a) * 0.18, math.sin(a) * 0.14, 0.38), (0.045, 0.045, 0.045), berry, segments=14, rings=8)
        torus("Ribbon", (0, 0, 0.44), 0.08, 0.02, ribbon, rot=(math.radians(90), 0, 0), major_segments=24, minor_segments=6)
    return build


# ─────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────

BACKGROUNDS = {"hub": bg_hub, "table": bg_table, "throw": bg_throw,
               "raffle": bg_raffle, "runway": bg_runway, "dj": bg_dj}

CHARACTERS = {
    "player_front": lambda: render_person("player_classic_front", player_classic(True), "front"),
    "player_back": lambda: render_person("player_classic_back", player_classic(False), "back"),
    "player_elegant_front": lambda: render_person("player_elegant_front", player_elegant(True), "front"),
    "player_elegant_back": lambda: render_person("player_elegant_back", player_elegant(False), "back"),
    "player_sweater_front": lambda: render_person("player_sweater_front", player_sweater(True), "front"),
    "player_sweater_back": lambda: render_person("player_sweater_back", player_sweater(False), "back"),
    "boss": lambda: render_person("boss", char_boss(), "front"),
    "host": lambda: render_person("host", char_host(), "front"),
    "waiter": lambda: render_person("waiter", char_waiter(), "front"),
    "dj": lambda: render_person("dj", char_dj(), "front"),
    "colleague": lambda: render_person("colleague", char_colleague(), "front"),
    "photographer": lambda: render_person("photographer", char_photographer(), "front"),
    "zia": lambda: render_person("zia", char_zia(), "front"),
}

PROPS = {
    "table": prop_table,
    "chair": prop_chair,
    "bottle": prop_bottle,
    "panettone_box": prop_panettone_box,
    "speaker": prop_speaker,
    "tree": prop_tree,
}

ITEMS = {
    "panettone": item_panettone,
    "ticket": item_ticket,
    "tortelli": item_tortelli,
    "gift": item_gift,
}

POWERS = {
    "plate": power_plate,
    "spumante": power_spumante,
    "espresso": power_espresso,
    "mistletoe": power_mistletoe,
}


def run(targets):
    if "backgrounds" in targets or "all" in targets:
        bg_targets = list(BACKGROUNDS.keys())
    else:
        bg_targets = [t for t in targets if t in BACKGROUNDS]
    for name in bg_targets:
        BACKGROUNDS[name]()

    if "chars" in targets or "all" in targets:
        char_targets = list(CHARACTERS.keys())
    else:
        char_targets = [t for t in targets if t in CHARACTERS]
    for name in char_targets:
        CHARACTERS[name]()

    if "props" in targets or "all" in targets:
        prop_targets = list(PROPS.keys())
    else:
        prop_targets = [t for t in targets if t in PROPS]
    for name in prop_targets:
        render_prop(name, PROPS[name])

    if "items" in targets or "all" in targets:
        item_targets = list(ITEMS.keys())
    else:
        item_targets = [t for t in targets if t in ITEMS]
    for name in item_targets:
        render_item(name, ITEMS[name], flat=(name == "ticket"))

    if "powers" in targets or "all" in targets:
        power_targets = list(POWERS.keys())
    else:
        power_targets = [t for t in targets if t in POWERS]
    for name in power_targets:
        render_power(name, POWERS[name], flat=(name in ("spumante", "espresso")))

    if "icons" in targets or "all" in targets:
        render_icon()


def render_icon():
    clear_objects()
    setup_render(512, 512, False, 56)
    # Vertical backdrop
    box("IconBG", (0, 2.0, 0.6), (20, 0.2, 20), make_mat("IconBG", (0.10, 0.22, 0.12), roughness=0.7))
    bpy.ops.object.camera_add(location=(0, -8.0, 2.2))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.ortho_scale = 2.8
    look_at(cam, (0, 0, 0.55))
    bpy.context.scene.camera = cam
    studio_lights(True)
    # Panettone
    cylinder("Panettone", (0, 0, 0.28), 0.55, 0.42, make_mat("IconPan", (0.80, 0.55, 0.20), roughness=0.6), vertices=40)
    cone("PanTop", (0, 0, 0.54), 0.55, 0.12, 0.20, make_mat("IconCrust", (0.64, 0.38, 0.12), roughness=0.65), vertices=40)
    cylinder("Plate", (0, 0, 0.02), 0.72, 0.06, make_mat("IconPlate", (0.92, 0.88, 0.80), roughness=0.35), vertices=48)
    # Santa hat
    cone("Hat", (0.10, 0.0, 0.90), 0.22, 0.0, 0.40, make_mat("IconHat", (0.62, 0.05, 0.08), roughness=0.5), rot=(math.radians(-15), 0, 0), vertices=24)
    sphere("HatPom", (0.22, 0.0, 1.09), (0.07, 0.07, 0.07), make_mat("IconPom", (0.95, 0.92, 0.85), roughness=0.5), segments=16, rings=8)
    torus("HatBand", (0, 0, 0.76), 0.48, 0.06, make_mat("IconBand", (0.95, 0.92, 0.85), roughness=0.5), major_segments=40, minor_segments=8)
    # Stars / snow
    for i in range(9):
        a = i * 0.8
        sphere("Star%d" % i, (math.cos(a) * 1.05, 0.6, 0.55 + math.sin(a) * 0.65), (0.035, 0.02, 0.035), make_mat("IconStar", (1.0, 0.8, 0.3), emission=(1.0, 0.7, 0.2), emission_strength=3.0), segments=8, rings=6)
    render_to(os.path.join(ICON_DIR, "icon-512.png"), 512, 512, False, 56)
    # 192
    img = bpy.data.images.load(os.path.join(ICON_DIR, "icon-512.png"))
    img.scale(192, 192)
    img.filepath_raw = os.path.join(ICON_DIR, "icon-192.png")
    img.file_format = "PNG"
    img.save()
    # Maskable: more padding
    cam.data.ortho_scale = 3.6
    render_to(os.path.join(ICON_DIR, "icon-maskable.png"), 512, 512, False, 56)


if __name__ == "__main__":
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else ["all"]
    print("[cdd] targets:", args)
    run(args)
    print("[cdd] done")
