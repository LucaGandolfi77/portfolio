#!/usr/bin/env python3
"""
Ripple Cove — Blender asset bakery.

Renders the cozy low-poly fish, legend creatures, fishing gear, cabin
furniture, shore dioramas and PWA icons used by games/ripple-cove-pwa.

The game keeps a procedural canvas fallback, so this script can be re-run
without breaking the build. Outputs are deterministic for a given checkout.

Usage:
    Blender -b --factory-startup --python tools/blender/ripple_cove_assets.py -- fish
    Blender -b --factory-startup --python tools/blender/ripple_cove_assets.py -- items
    Blender -b --factory-startup --python tools/blender/ripple_cove_assets.py -- scenes
    Blender -b --factory-startup --python tools/blender/ripple_cove_assets.py -- icons
    Blender -b --factory-startup --python tools/blender/ripple_cove_assets.py -- all
"""

import bpy
import bmesh
import colorsys
import json
import math
import os
import random
import subprocess
import sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "ripple-cove-pwa")
GEN = os.path.join(GAME, "assets", "generated")
FISH_DIR = os.path.join(GEN, "fish")
ITEM_DIR = os.path.join(GEN, "items")
SCENE_DIR = os.path.join(GEN, "scenes")
ICON_DIR = os.path.join(GAME, "icons")

for folder in (FISH_DIR, ITEM_DIR, SCENE_DIR, ICON_DIR):
    os.makedirs(folder, exist_ok=True)

TAU = math.pi * 2


# ─────────────────────────────────────────────────────────────
# Scene / render helpers
# ─────────────────────────────────────────────────────────────

def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.curves, bpy.data.materials,
                       bpy.data.lights, bpy.data.cameras):
        for block in list(collection):
            if block.users == 0:
                collection.remove(block)


def setup_render(width, height, transparent=True, samples=32, background=(0.02, 0.06, 0.08)):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.quality = 91
    scene.render.fps = 24
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    try:
        scene.view_settings.exposure = 0.45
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
    try:
        scene.compositing_node_group = None
    except Exception:
        pass
    try:
        scene.use_nodes = False
    except Exception:
        pass

    world = bpy.data.worlds.get("RippleWorld")
    if world is None:
        world = bpy.data.worlds.new("RippleWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*background, 1.0)
        bg.inputs[1].default_value = 1.1 if transparent else 0.45
    scene.world = world
    return scene


def render_to(path, width, height, transparent=True, samples=32, background=(0.02, 0.06, 0.08)):
    scene = setup_render(width, height, transparent, samples, background)
    is_png = path.lower().endswith(".png")
    scene.render.image_settings.file_format = "PNG" if is_png else "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("[ripple] wrote", path)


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
    scale = 1.0 if strong else 0.8
    add_light("Key", (-3.4, -4.6, 4.4), 700 * scale, (1.0, 0.84, 0.64), 4.5)
    add_light("Fill", (4.0, -3.0, 2.3), 350 * scale, (0.55, 0.80, 1.0), 5.0)
    add_light("Rim", (1.8, 3.6, 4.0), 850 * scale, (1.0, 0.58, 0.32), 3.2)
    add_light("Under", (0.0, -2.4, -2.2), 340 * scale, (0.72, 0.62, 0.46), 4.0)
    add_light("Front", (0.0, -5.2, 2.2), 550 * scale, (1.0, 0.94, 0.86), 5.0)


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


def fit_sprite_camera(cam, padding=1.16):
    x0, x1, y0, y1, z0, z1 = scene_bounds()
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
    cz = (z0 + z1) / 2
    width = x1 - x0
    height = z1 - z0
    depth = y1 - y0
    span = max(width, height, depth * 0.55) * padding
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.ortho_scale = span
    direction = (cam.location - Vector((0, 0, 0))).normalized()
    target = Vector((cx, cy, cz))
    cam.location = target + direction * 9.0
    look_at(cam, target)
    return cam


def sprite_camera(direction=(0.18, -1.0, 0.16), padding=1.16):
    d = Vector(direction).normalized()
    bpy.ops.object.camera_add(location=d * 9.0)
    cam = bpy.context.object
    cam.data.lens = 60
    bpy.context.scene.camera = cam
    fit_sprite_camera(cam, padding)
    return cam


# ─────────────────────────────────────────────────────────────
# Materials / geometry helpers
# ─────────────────────────────────────────────────────────────

def srgb_to_linear(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def make_mat(name, base, roughness=0.52, metallic=0.0, emission=None,
             emission_strength=0.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    base = srgb_to_linear(base)
    if emission:
        emission = srgb_to_linear(emission)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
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


def mesh_from(name, verts, faces, mat, smooth_shading=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign(obj, mat)
    if smooth_shading:
        smooth(obj)
    return obj


def recalc_normals(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


def flat_shape(name, points, thickness, mat):
    """Extrude a 2D silhouette in the XZ plane along Y."""
    n = len(points)
    y = thickness / 2
    verts = [(x, -y, z) for x, z in points] + [(x, y, z) for x, z in points]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    obj = mesh_from(name, verts, faces, mat)
    recalc_normals(obj)
    return obj


def sphere(name, loc, scale, mat, segments=24, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    smooth(obj)
    assign(obj, mat)
    return obj


def cylinder(name, loc, radius, depth, mat, rot=(0, 0, 0), vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth,
                                        location=loc, rotation=rot)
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


def cone(name, loc, radius1, radius2, depth, mat, rot=(0, 0, 0), vertices=16):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2,
                                    depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def torus(name, loc, major, minor, mat, rot=(0, 0, 0), major_segments=24, minor_segments=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments, minor_segments=minor_segments,
                                     location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def tube(name, points, radius, mat, resolution=10, bevel_resolution=3):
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


# ─────────────────────────────────────────────────────────────
# Colour helpers
# ─────────────────────────────────────────────────────────────

def hsv(h, s, v):
    return colorsys.hsv_to_rgb(h % 1.0, max(0.0, min(1.0, s)), max(0.0, min(1.0, v)))


def hex_rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))


def lighten(c, amount=0.3):
    return tuple(min(1.0, v + (1.0 - v) * amount) for v in c)


def darken(c, amount=0.3):
    return tuple(v * (1.0 - amount) for v in c)


PALETTES = {
    "river": [
        (0.08, 0.46, 0.78), (0.12, 0.52, 0.72), (0.18, 0.42, 0.70),
        (0.04, 0.40, 0.82), (0.10, 0.62, 0.66), (0.24, 0.38, 0.74),
    ],
    "lake": [
        (0.48, 0.44, 0.76), (0.42, 0.52, 0.70), (0.55, 0.38, 0.82),
        (0.08, 0.54, 0.72), (0.12, 0.46, 0.66), (0.62, 0.34, 0.78),
    ],
    "sea": [
        (0.52, 0.56, 0.80), (0.46, 0.64, 0.74), (0.05, 0.58, 0.82),
        (0.02, 0.42, 0.86), (0.10, 0.70, 0.76), (0.56, 0.44, 0.72),
    ],
    "ocean": [
        (0.55, 0.64, 0.72), (0.50, 0.72, 0.64), (0.06, 0.54, 0.80),
        (0.60, 0.52, 0.78), (0.44, 0.78, 0.62), (0.02, 0.38, 0.88),
    ],
}

GLOW_DEFAULT = "#ffd36e"


def seed_for(text):
    n = 2166136261
    for ch in text:
        n ^= ord(ch)
        n = (n * 16777619) & 0xFFFFFFFF
    return n


def fish_palette(fish):
    rng = random.Random(seed_for(fish["id"]))
    base = PALETTES[fish["loc"]][rng.randrange(len(PALETTES[fish["loc"]]))]
    body = lighten(hsv(base[0] + rng.uniform(-0.025, 0.025),
                       min(1.0, base[1] * 1.10 + 0.05),
                       min(1.0, base[2] * 1.02 + 0.10)), 0.10)
    accent = lighten(hsv(base[0] + rng.choice([-0.42, -0.3, 0.28, 0.42]),
                         base[1] * 0.9, base[2] * 0.92), 0.12)
    belly = lighten(body, 0.48)
    if fish["r"] >= 3:
        accent = mix(accent, (0.95, 0.68, 0.22), 0.38)
    if fish["legend"]:
        glow = hex_rgb(fish.get("glow") or GLOW_DEFAULT)
        gh, gs, gv = colorsys.rgb_to_hsv(*glow)
        body = hsv(gh, 0.78, 0.34)
        accent = glow
        belly = lighten(hsv(gh, 0.45, 0.62), 0.18)
    return body, accent, belly


# ─────────────────────────────────────────────────────────────
# Fish
# ─────────────────────────────────────────────────────────────

def body_radius_profile():
    return [
        (-0.56, 0.070), (-0.48, 0.120), (-0.34, 0.22), (-0.12, 0.39),
        (0.08, 0.40), (0.25, 0.33), (0.39, 0.21), (0.48, 0.06),
    ]


def fish_body(name, length, height, width, mat):
    rings = []
    for px, rr in body_radius_profile():
        rings.append((px * length, width * (0.3 + rr * 0.95), height * rr))
    segments = 14
    verts = []
    for x, ry, rz in rings:
        for k in range(segments):
            a = TAU * k / segments
            verts.append((x, ry * math.cos(a), rz * math.sin(a)))
    faces = []
    for i in range(len(rings) - 1):
        for k in range(segments):
            k2 = (k + 1) % segments
            a = i * segments + k
            b = i * segments + k2
            c = (i + 1) * segments + k2
            d = (i + 1) * segments + k
            faces.append((a, b, c, d))
    # caps
    tail_center = len(verts)
    verts.append((rings[0][0], 0, 0))
    head_center = len(verts)
    verts.append((rings[-1][0], 0, 0))
    for k in range(segments):
        k2 = (k + 1) % segments
        faces.append((tail_center, k2, k))
        base = (len(rings) - 1) * segments
        faces.append((head_center, base + k, base + k2))
    obj = mesh_from(name, verts, faces, mat)
    recalc_normals(obj)
    return obj


def body_band(name, x, length, height, width, thickness, mat):
    profile = body_radius_profile()
    px = x / length
    rr = profile[-1][1]
    for i in range(len(profile) - 1):
        a, ra = profile[i]
        b, rb = profile[i + 1]
        if a <= px <= b:
            t = (px - a) / (b - a)
            rr = ra * (1 - t) + rb * t
            break
    ry = width * (0.3 + rr * 0.95) * 1.018
    rz = height * rr * 1.018
    segments = 16
    verts = []
    for dx in (-thickness / 2, thickness / 2):
        for k in range(segments):
            ang = TAU * k / segments
            verts.append((x + dx, ry * math.cos(ang), rz * math.sin(ang)))
    faces = []
    for k in range(segments):
        k2 = (k + 1) % segments
        faces.append((k, k2, segments + k2, segments + k))
    obj = mesh_from(name, verts, faces, mat, smooth_shading=True)
    recalc_normals(obj)
    return obj


SPECIAL_KINDS = {
    "shrimp": "shrimp", "krill": "shrimp",
    "crab": "crab", "hermit": "hermit",
    "squid": "squid", "giantsquid": "squid",
    "octopus": "octopus",
    "jelly": "jelly",
    "starfish": "starfish",
    "anemone": "anemone",
    "cucumber": "cucumber",
    "ray": "ray",
    "shark": "shark", "tigershark": "shark",
    "whale": "whale", "spiritwhale": "whale", "leviathan": "whale",
    "dolphin": "dolphin",
    "eel": "eel", "lakeeel": "eel", "moray": "eel",
    "seadragon": "seadragon",
    "mermaid": "mermaid",
    "marlin": "marlin", "sword": "marlin",
    "sunfish": "sunfish",
}


def legend_aura(glow_mat, scale=1.0):
    torus("Halo", (0, 0.55, 0.15), 0.72 * scale, 0.018, glow_mat,
          rot=(math.pi / 2, 0, 0), major_segments=36, minor_segments=6)
    for i in range(6):
        ang = i * TAU / 6
        sphere("Spark", (math.cos(ang) * 0.82 * scale, 0.48, 0.15 + math.sin(ang) * 0.62 * scale),
               (0.022, 0.012, 0.022), glow_mat, segments=8, rings=4)


def special_materials(fish):
    body_c, accent_c, belly_c = fish_palette(fish)
    body_mat = make_mat("Body", body_c, roughness=0.38, coat=0.2,
                        emission=body_c, emission_strength=0.05 if not fish["legend"] else 0.15)
    accent_mat = make_mat("Accent", accent_c, roughness=0.42, coat=0.2,
                          emission=accent_c if fish["legend"] else None,
                          emission_strength=0.8 if fish["legend"] else 0)
    belly_mat = make_mat("Belly", belly_c, roughness=0.48, emission=belly_c, emission_strength=0.18)
    eye_white = make_mat("EyeWhite", (0.98, 0.94, 0.84), roughness=0.18)
    eye_black = make_mat("EyeBlack", (0.012, 0.016, 0.022), roughness=0.1)
    glow_mat = make_mat("Glow", accent_c, roughness=0.18, emission=accent_c, emission_strength=1.2)
    return body_mat, accent_mat, belly_mat, eye_white, eye_black, glow_mat


def eyes_at(x, y, z, spread, white, black, size=0.08):
    for s in (-1, 1):
        sphere("EyeWhite", (x, s * spread, z), (size, size * 0.55, size), white, segments=14, rings=7)
        sphere("Pupil", (x + 0.02, s * (spread + 0.01), z + 0.005),
               (size * 0.5, size * 0.3, size * 0.5), black, segments=10, rings=5)


def make_special(fish, out_path, kind):
    clear_scene()
    body_mat, accent_mat, belly_mat, eye_white, eye_black, glow_mat = special_materials(fish)
    rng = random.Random(seed_for(fish["id"]) ^ 0xA5A5A5A5)
    length = 2.1 + rng.uniform(-0.2, 0.35) + (0.3 if fish["legend"] else 0)
    height = 0.8 + rng.uniform(-0.1, 0.3)
    width = 0.36 + rng.uniform(0, 0.14)

    if kind == "shrimp":
        points = [(-0.95, 0, 0.45), (-0.7, 0.02, 0.62), (-0.4, 0.03, 0.78),
                  (-0.05, 0.02, 0.86), (0.3, 0, 0.82), (0.58, -0.02, 0.70)]
        for i, (x, y, z) in enumerate(points):
            rr = 0.24 - i * 0.018
            sphere("ShrimpBody", (x, y, z), (rr * 0.9, rr * 0.8, rr), body_mat, segments=14, rings=7)
            if i % 2 == 0:
                torus("Segment", (x, y, z), rr * 0.85, 0.018, accent_mat,
                      rot=(0, math.pi / 2, 0), major_segments=14, minor_segments=4)
        # tail fan
        for s in (-1, 1):
            flat_shape("TailFan", [(-0.95, 0.45), (-1.35, 0.72), (-1.25, 0.38)], 0.03, accent_mat)
        # antennae
        for s in (-1, 1):
            tube("Antenna", [(0.55, s * 0.05, 0.76), (0.95, s * 0.22, 1.15),
                             (1.25, s * 0.42, 1.05)], 0.012, accent_mat, resolution=6, bevel_resolution=2)
        # legs
        for i in range(4):
            x = -0.55 + i * 0.28
            for s in (-1, 1):
                tube("Leg", [(x, s * 0.12, 0.62), (x + 0.08, s * 0.32, 0.35),
                             (x + 0.2, s * 0.42, 0.12)], 0.012, accent_mat, resolution=5, bevel_resolution=2)
        eyes_at(0.48, 0, 0.82, 0.10, eye_white, eye_black, 0.07)

    elif kind in ("crab", "hermit"):
        sphere("Shell", (0, 0, 0.55), (0.78, 0.58, 0.42), body_mat, segments=22, rings=11)
        sphere("Belly", (0, 0, 0.42), (0.62, 0.50, 0.16), belly_mat, segments=16, rings=8)
        if kind == "hermit":
            torus("SpiralShell", (-0.35, 0.12, 0.85), 0.38, 0.12, accent_mat,
                  rot=(0.4, 0.5, 0.2), major_segments=20, minor_segments=6)
        for s in (-1, 1):
            # claws
            sphere("ClawBase", (0.62, s * 0.42, 0.48), (0.26, 0.20, 0.18), accent_mat, segments=14, rings=7)
            cone("ClawUpper", (0.92, s * 0.48, 0.54), 0.13, 0.0, 0.32, accent_mat,
                 rot=(0, math.pi / 2, s * 0.4), vertices=8)
            cone("ClawLower", (0.90, s * 0.42, 0.40), 0.10, 0.0, 0.26, accent_mat,
                 rot=(0, math.pi / 2, s * 0.7), vertices=8)
            # legs
            for i in range(3):
                xx = -0.15 + i * 0.22
                tube("CrabLeg", [(xx, s * 0.35, 0.50), (xx + 0.18, s * 0.62, 0.28),
                                 (xx + 0.30, s * 0.72, 0.05)], 0.035, body_mat, resolution=5, bevel_resolution=2)
            # eye stalks
            cylinder("EyeStalk", (0.28, s * 0.22, 0.87), 0.035, 0.35, body_mat, vertices=10)
            sphere("CrabEye", (0.28, s * 0.22, 1.06), (0.10, 0.08, 0.10), eye_white, segments=12, rings=6)
            sphere("CrabPupil", (0.30, s * 0.22, 1.08), (0.045, 0.035, 0.045), eye_black, segments=8, rings=4)

    elif kind in ("squid", "octopus"):
        if kind == "squid":
            fish_body("Mantle", 1.7, 0.75, 0.48, body_mat)
            # mantle fins
            for s in (-1, 1):
                flat_shape("MantleFin", [(-0.72, 0.10), (-1.05, 0.42), (-0.55, 0.30)], 0.03, accent_mat)
            # tentacles
            for i in range(8):
                s = -1 if i < 4 else 1
                k = i % 4
                tube("Tentacle", [(0.72, s * (0.06 + k * 0.05), 0.05),
                                  (1.05, s * (0.18 + k * 0.06), 0.18 + k * 0.05),
                                  (1.28, s * (0.30 + k * 0.05), -0.10 + k * 0.03),
                                  (1.42, s * (0.20 + k * 0.04), -0.42 + k * 0.02)],
                     0.035, accent_mat, resolution=6, bevel_resolution=2)
            eyes_at(0.50, 0, 0.18, 0.28, eye_white, eye_black, 0.10)
        else:
            sphere("Head", (0.05, 0, 0.80), (0.58, 0.52, 0.58), body_mat, segments=22, rings=11)
            sphere("Belly", (0.05, 0, 0.55), (0.42, 0.38, 0.24), belly_mat, segments=16, rings=8)
            for i in range(8):
                ang = i * TAU / 8
                tube("Tentacle", [(0.05 + math.cos(ang) * 0.22, math.sin(ang) * 0.16, 0.45),
                                  (0.05 + math.cos(ang) * 0.62, math.sin(ang) * 0.42, 0.15),
                                  (0.05 + math.cos(ang) * 0.78, math.sin(ang) * 0.56, -0.26),
                                  (0.05 + math.cos(ang) * 0.62, math.sin(ang) * 0.44, -0.52)],
                     0.045, accent_mat, resolution=6, bevel_resolution=2)
                for k in range(3):
                    t = 0.25 + k * 0.22
                    sphere("Sucker", (0.05 + math.cos(ang) * (0.22 + t * 0.55),
                                      math.sin(ang) * (0.16 + t * 0.38), 0.45 - t * 0.9),
                           (0.035, 0.035, 0.035), belly_mat, segments=8, rings=4)
            eyes_at(0.36, 0, 0.90, 0.25, eye_white, eye_black, 0.11)

    elif kind == "jelly":
        sphere("Dome", (0, 0, 0.78), (0.62, 0.58, 0.42), body_mat, segments=22, rings=11)
        torus("Rim", (0, 0, 0.58), 0.56, 0.035, accent_mat,
              rot=(0, 0, 0), major_segments=28, minor_segments=6)
        for i in range(7):
            x = -0.42 + i * 0.14
            tube("JellyTentacle", [(x, 0.02, 0.55), (x + 0.06, 0.05, 0.12),
                                   (x - 0.04, 0.02, -0.32), (x + 0.03, 0.0, -0.72)],
                 0.018, accent_mat, resolution=6, bevel_resolution=2)
        eyes_at(0.18, 0, 0.80, 0.18, eye_white, eye_black, 0.055)

    elif kind == "starfish":
        star = []
        for i in range(10):
            ang = -math.pi / 2 + i * TAU / 10
            rr = 0.78 if i % 2 == 0 else 0.30
            star.append((math.cos(ang) * rr, math.sin(ang) * rr + 0.55))
        flat_shape("Starfish", star, 0.16, body_mat)
        for i in range(5):
            ang = -math.pi / 2 + i * TAU / 5
            sphere("StarTip", (math.cos(ang) * 0.65, 0.02, 0.55 + math.sin(ang) * 0.65),
                   (0.10, 0.10, 0.10), accent_mat, segments=10, rings=5)
        eyes_at(0.0, 0, 0.72, 0.12, eye_white, eye_black, 0.045)

    elif kind == "anemone":
        cylinder("Base", (0, 0, 0.10), 0.55, 0.20, belly_mat, vertices=18)
        for i in range(22):
            ang = i * TAU / 22
            rr = 0.16 + (i % 4) * 0.07
            hh = 0.95 + (i % 5) * 0.12
            tube("AnemoneTentacle", [(math.cos(ang) * rr, math.sin(ang) * rr, 0.20),
                                     (math.cos(ang) * (rr + 0.10), math.sin(ang) * (rr + 0.10), hh * 0.55),
                                     (math.cos(ang) * (rr + 0.18), math.sin(ang) * (rr + 0.18), hh)],
                 0.022, accent_mat if i % 3 else body_mat, resolution=5, bevel_resolution=2)
            sphere("Tip", (math.cos(ang) * (rr + 0.18), math.sin(ang) * (rr + 0.18), hh),
                   (0.035, 0.035, 0.035), accent_mat, segments=8, rings=4)

    elif kind == "cucumber":
        sphere("Cucumber", (0, 0, 0.52), (1.05, 0.34, 0.30), body_mat, segments=22, rings=11)
        for i in range(9):
            x = -0.85 + i * 0.22
            sphere("Bump", (x, 0.0, 0.78 + (i % 2) * 0.04), (0.07, 0.07, 0.05), accent_mat,
                   segments=8, rings=4)
        for s in (-1, 1):
            tube("CucumberTentacle", [(0.95, s * 0.08, 0.58), (1.15, s * 0.16, 0.80),
                                      (1.25, s * 0.22, 0.62)], 0.025, accent_mat, resolution=5, bevel_resolution=2)
        eyes_at(0.88, 0, 0.62, 0.10, eye_white, eye_black, 0.04)

    elif kind == "ray":
        flat_shape("RayBody", [(0.0, 1.10), (1.35, 0.34), (0.55, -0.08),
                               (0.0, -0.42), (-0.55, -0.08), (-1.35, 0.34)], 0.12, body_mat)
        sphere("RayBelly", (0, -0.09, 0.48), (0.36, 0.02, 0.22), belly_mat, segments=14, rings=7)
        tube("RayTail", [(-1.30, 0, 0.55), (-1.80, 0, 0.58), (-2.25, 0, 0.72)],
             0.025, accent_mat, resolution=6, bevel_resolution=2)
        for s in (-1, 1):
            flat_shape("CephFin", [(1.30, 0.36), (1.60, 0.50), (1.45, 0.28)], 0.04, accent_mat)
        eyes_at(0.35, 0, 0.68, 0.16, eye_white, eye_black, 0.055)

    elif kind in ("shark", "dolphin", "whale"):
        if kind == "whale":
            fish_body("Whale", 2.95, 1.15, 0.85, body_mat)
            for s in (-1, 1):
                flat_shape("Pectoral", [(0.25, -0.10), (0.75, -0.50), (0.95, -0.38)], 0.05, accent_mat)
            flat_shape("Fluke", [(-1.42, 0.12), (-1.85, 0.62), (-1.72, 0.08),
                                 (-1.85, -0.46)], 0.06, accent_mat)
            flat_shape("Dorsal", [(-0.20, 0.78), (-0.02, 1.05), (0.22, 0.78)], 0.04, body_mat)
            eyes_at(1.05, 0, 0.48, 0.32, eye_white, eye_black, 0.055)
        elif kind == "dolphin":
            fish_body("Dolphin", 2.55, 0.78, 0.52, body_mat)
            cone("Beak", (1.42, 0, 0.08), 0.18, 0.0, 0.55, accent_mat,
                 rot=(0, math.pi / 2, 0), vertices=10)
            flat_shape("Dorsal", [(-0.10, 0.55), (0.08, 0.92), (0.32, 0.55)], 0.04, accent_mat)
            for s in (-1, 1):
                flat_shape("Pectoral", [(0.05, -0.05), (0.35, -0.38), (0.55, -0.28)], 0.03, accent_mat)
            eyes_at(0.85, 0, 0.28, 0.24, eye_white, eye_black, 0.05)
        else:
            fish_body("Shark", 2.65, 0.82, 0.52, body_mat)
            for s in (-1, 1):
                flat_shape("Pectoral", [(0.10, -0.05), (0.55, -0.44), (0.80, -0.36)], 0.04, accent_mat)
            flat_shape("Dorsal", [(-0.18, 0.72), (0.02, 1.12), (0.26, 0.72)], 0.045, accent_mat)
            flat_shape("Tail", [(-1.28, 0.08), (-1.62, 0.62), (-1.52, 0.02),
                                (-1.62, -0.42)], 0.05, accent_mat)
            for i in range(3):
                tube("Gill", [(0.20 - i * 0.08, -0.30, 0.30), (0.16 - i * 0.08, -0.34, 0.02),
                              (0.20 - i * 0.08, -0.30, -0.18)], 0.008, eye_black, resolution=4, bevel_resolution=1)
            eyes_at(0.78, 0, 0.26, 0.28, eye_white, eye_black, 0.05)

    elif kind == "eel":
        fish_body("Eel", 3.25, 0.42, 0.26, body_mat)
        flat_shape("DorsalRibbon", [(-0.95, 0.16), (0.55, 0.22), (1.30, 0.10),
                                    (1.25, 0.05), (-0.95, 0.08)], 0.025, accent_mat)
        eyes_at(1.08, 0, 0.08, 0.16, eye_white, eye_black, 0.045)
        for s in (-1, 1):
            flat_shape("Pectoral", [(0.55, 0.0), (0.75, -0.18), (0.82, -0.08)], 0.025, accent_mat)

    elif kind == "seadragon":
        tube("Body", [(-1.10, 0, 0.30), (-0.75, 0.02, 0.58), (-0.35, 0.0, 0.88),
                      (0.10, -0.02, 1.05), (0.50, 0, 0.95), (0.72, 0.04, 0.80)],
             0.16, body_mat, resolution=10, bevel_resolution=3)
        tube("Snout", [(0.70, 0, 0.82), (1.05, 0, 0.78), (1.25, 0, 0.70)],
             0.08, body_mat, resolution=6, bevel_resolution=2)
        for i in range(6):
            x = -0.80 + i * 0.30
            flat_shape("Leaf", [(x, 0.75 + (i % 2) * 0.12), (x - 0.12, 1.10 + (i % 2) * 0.16),
                                (x + 0.18, 0.92)], 0.02, accent_mat)
        for s in (-1, 1):
            flat_shape("Fin", [(0.10, 0.90), (0.35, 0.72), (0.48, 0.86)], 0.025, accent_mat)
        tube("TailCurl", [(-1.10, 0, 0.30), (-1.35, 0, 0.48), (-1.28, 0, 0.72), (-1.05, 0, 0.78)],
             0.06, accent_mat, resolution=6, bevel_resolution=2)
        eyes_at(0.82, 0, 0.88, 0.13, eye_white, eye_black, 0.055)

    elif kind == "mermaid":
        # tail
        fish_body("MermaidTail", 1.65, 0.72, 0.36, body_mat)
        for s in (-1, 1):
            flat_shape("TailFin", [(-0.78, 0.05), (-1.18, 0.46), (-1.05, 0.02), (-1.18, -0.38)], 0.04, accent_mat)
        # torso and head
        sphere("Torso", (0.62, 0, 0.82), (0.20, 0.16, 0.44), belly_mat, segments=18, rings=9)
        sphere("Head", (0.64, 0, 1.42), (0.21, 0.19, 0.21), belly_mat, segments=18, rings=9)
        # hair
        for i in range(5):
            tube("Hair", [(0.52, 0, 1.55), (0.36, (i - 2) * 0.05, 1.42),
                          (0.22, (i - 2) * 0.08, 1.05), (0.30, (i - 2) * 0.10, 0.72)],
                 0.035, accent_mat, resolution=5, bevel_resolution=2)
        # arms
        for s in (-1, 1):
            tube("Arm", [(0.64, s * 0.14, 1.15), (0.86, s * 0.32, 0.98), (1.02, s * 0.28, 0.82)],
                 0.045, belly_mat, resolution=5, bevel_resolution=2)
        # shell top
        for s in (-1, 1):
            sphere("Shell", (0.60, s * 0.10, 1.12), (0.11, 0.08, 0.09), accent_mat, segments=10, rings=5)
        eyes_at(0.78, 0, 1.46, 0.10, eye_white, eye_black, 0.035)
        if fish["legend"]:
            for i, dx in enumerate((-0.10, 0.0, 0.10)):
                cone("Crown", (0.64 + dx, 0, 1.68), 0.035, 0.0, 0.18 + (0.04 if i == 1 else 0),
                     glow_mat, vertices=8)

    elif kind == "marlin":
        fish_body("Marlin", 2.55, 0.72, 0.42, body_mat)
        cone("Bill", (1.55, 0, 0.05), 0.09, 0.0, 0.85 + (0.2 if fish["legend"] else 0),
             accent_mat, rot=(0, math.pi / 2, 0), vertices=8)
        flat_shape("Dorsal", [(-0.25, 0.55), (0.15, 1.10), (0.42, 0.55)], 0.04, accent_mat)
        for s in (-1, 1):
            flat_shape("Pectoral", [(0.10, -0.05), (0.35, -0.30), (0.55, -0.20)], 0.025, accent_mat)
        eyes_at(0.95, 0, 0.22, 0.22, eye_white, eye_black, 0.045)

    elif kind == "sunfish":
        sphere("Sunfish", (0, 0, 0.62), (0.95, 0.30, 0.90), body_mat, segments=24, rings=12)
        flat_shape("Dorsal", [(-0.40, 1.30), (0.0, 1.72), (0.40, 1.30)], 0.035, accent_mat)
        flat_shape("Anal", [(-0.40, -0.04), (0.0, -0.46), (0.40, -0.04)], 0.035, accent_mat)
        flat_shape("Tail", [(-0.90, 0.58), (-1.20, 0.78), (-1.15, 0.48), (-1.20, 0.30)], 0.035, accent_mat)
        eyes_at(0.72, 0, 0.76, 0.18, eye_white, eye_black, 0.05)

    if fish["legend"]:
        legend_aura(glow_mat, scale=1.0 if kind != "whale" else 1.25)

    sprite_camera(direction=(0.30, -1.0, 0.20), padding=1.12)
    render_to(out_path, 512, 384, transparent=True, samples=28)


def make_fish(fish, out_path):
    kind = SPECIAL_KINDS.get(fish["id"])
    if kind:
        return make_special(fish, out_path, kind)
    clear_scene()
    body_c, accent_c, belly_c = fish_palette(fish)
    rng = random.Random(seed_for(fish["id"]) ^ 0x9E3779B9)
    length = 1.9 + rng.uniform(-0.1, 0.38) + (0.22 if fish["legend"] else 0)
    height = 0.68 + rng.uniform(-0.10, 0.38) + (0.08 if fish["legend"] else 0)
    width = 0.30 + rng.uniform(-0.04, 0.12)

    body_mat = make_mat("Body", body_c, roughness=0.34, coat=0.25,
                        emission=body_c, emission_strength=0.04 if not fish["legend"] else 0.16)
    accent_mat = make_mat("Fins", accent_c, roughness=0.42, coat=0.2,
                          emission=accent_c if fish["legend"] else None,
                          emission_strength=0.9 if fish["legend"] else 0)
    belly_mat = make_mat("Belly", belly_c, roughness=0.48, emission=belly_c, emission_strength=0.25)
    eye_white = make_mat("EyeWhite", (0.96, 0.92, 0.82), roughness=0.2)
    eye_black = make_mat("EyeBlack", (0.015, 0.02, 0.025), roughness=0.12)
    mouth_mat = make_mat("Mouth", darken(body_c, 0.55), roughness=0.5)
    glow_mat = make_mat("Glow", accent_c, roughness=0.2,
                        emission=accent_c, emission_strength=1.2)

    fish_body("Body", length, height, width, body_mat)

    # belly patch
    sphere("Belly", (0.02 * length, 0, -0.24 * height),
           (0.30 * length, 0.80 * width, 0.15 * height), belly_mat, segments=20, rings=10)

    # tail
    tail_kind = rng.choice(["fork", "fan", "fork", "fan", "round"])
    tx = -0.54 * length
    tz = 0.02 * height
    th = 0.20 + height * 0.32
    if tail_kind == "fork":
        for s in (-1, 1):
            flat_shape("Tail", [(tx, s * tz * 0.4), (tx, s * (tz + 0.08 * height)), (tx - 0.28 * length, s * th)], 0.035, accent_mat)
        flat_shape("TailMid", [(tx, -0.04 * height), (tx, 0.04 * height), (tx - 0.24 * length, 0)], 0.035, accent_mat)
    elif tail_kind == "fan":
        flat_shape("Tail", [(tx, 0.06 * height), (tx - 0.38 * length, th),
                            (tx - 0.44 * length, 0), (tx - 0.38 * length, -th),
                            (tx, -0.06 * height)], 0.035, accent_mat)
    else:
        flat_shape("Tail", [(tx, 0.12 * height), (tx - 0.28 * length, 0.16 + th * 0.8),
                            (tx - 0.36 * length, 0.04), (tx - 0.30 * length, -0.10),
                            (tx - 0.28 * length, -0.16 - th * 0.8), (tx, -0.12 * height)], 0.035, accent_mat)

    # dorsal fin
    dpeak = 0.22 + height * 0.38
    flat_shape("Dorsal", [(-0.22 * length, 0.27 * height), (0.02 * length, 0.38 * height + dpeak),
                          (0.22 * length, 0.28 * height)], 0.03, accent_mat)
    # ventral fin
    flat_shape("Ventral", [(-0.08 * length, -0.30 * height), (-0.14 * length, -0.30 * height - 0.20),
                           (-0.22 * length, -0.32 * height)], 0.026, accent_mat)
    # pectoral fins
    for s in (-1, 1):
        fin = flat_shape("Pectoral", [(0.18 * length, -0.01 * height),
                                      (0.04 * length, -0.20 * height),
                                      (-0.06 * length, 0.01 * height)], 0.028, accent_mat)
        fin.location.y = s * width * 0.40

    # eyes
    ex = 0.34 * length
    ez = 0.11 * height
    for s in (-1, 1):
        sphere("EyeWhite", (ex, s * width * 0.40, ez), (0.095, 0.050, 0.095), eye_white, segments=16, rings=8)
        sphere("Pupil", (ex + 0.020, s * width * 0.448, ez + 0.005), (0.050, 0.028, 0.050), eye_black, segments=14, rings=7)
        sphere("EyeSpark", (ex + 0.045, s * width * 0.462, ez + 0.035), (0.016, 0.010, 0.016), eye_white, segments=8, rings=4)

    # mouth
    sphere("Mouth", (0.485 * length, 0, -0.035 * height), (0.035, width * 0.36, 0.032), mouth_mat, segments=12, rings=6)
    # gill line
    for s in (-1, 1):
        tube("Gill", [(0.23 * length, s * width * 0.39, 0.22 * height),
                      (0.19 * length, s * width * 0.44, 0.02 * height),
                      (0.23 * length, s * width * 0.37, -0.14 * height)],
             0.008, mouth_mat, resolution=5, bevel_resolution=2)

    # pattern
    pattern = rng.choice(["spots", "stripes", "none", "spots", "stripes", "bands"])
    if pattern in ("stripes", "bands"):
        count = rng.choice([2, 3, 4])
        xs = [-0.20, -0.06, 0.08, 0.20]
        for i in range(count):
            px = xs[i] * length + rng.uniform(-0.015, 0.015)
            body_band("Stripe", px, length, height, width, 0.020 + rng.uniform(0, 0.012), accent_mat)
    elif pattern == "spots":
        count = rng.choice([3, 4, 5, 6])
        spot_mat = make_mat("Spot", darken(accent_c, 0.18), roughness=0.4,
                            emission=accent_c if fish["legend"] else None,
                            emission_strength=2.0 if fish["legend"] else 0)
        for i in range(count):
            px = rng.uniform(-0.28, 0.26) * length
            ang = rng.uniform(-0.7, 0.9)
            rr = 0.36
            for s in (-1, 1):
                sphere("Spot", (px, s * width * rr, height * rr * math.sin(ang)),
                       (0.045 + rng.uniform(0, 0.025), 0.012, 0.045 + rng.uniform(0, 0.025)),
                       spot_mat, segments=10, rings=5)

    if fish["legend"]:
        # crown on the head
        crown_z = 0.38 * height + 0.10
        torus("CrownBand", (0.26 * length, 0, crown_z), 0.13, 0.020, glow_mat,
              rot=(0, 0, 0), major_segments=18, minor_segments=5)
        for i, dx in enumerate((-0.10, 0.0, 0.10)):
            cone("CrownSpike", (0.26 * length + dx, 0, crown_z + 0.08),
                 0.035, 0.0, 0.20 + (0.04 if i == 1 else 0), glow_mat, vertices=8)
        # halo behind the body
        torus("Halo", (0.0, 0.44, 0.06), 0.58, 0.018, glow_mat,
              rot=(math.pi / 2, 0, 0), major_segments=36, minor_segments=6)
        # long ribbon fins
        for s in (-1, 1):
            flat_shape("Ribbon", [(tx, s * 0.06 * height),
                                  (tx - 0.60 * length, s * 0.30),
                                  (tx - 0.80 * length, s * 0.14),
                                  (tx - 0.52 * length, s * 0.02)], 0.022, glow_mat)

    sprite_camera(direction=(0.30, -1.0, 0.20), padding=1.12)
    render_to(out_path, 512, 384, transparent=True, samples=28)


# ─────────────────────────────────────────────────────────────
# Item assets
# ─────────────────────────────────────────────────────────────

def render_item(name, builder):
    clear_scene()
    studio_lights(True)
    builder()
    sprite_camera(direction=(0.42, -1.0, 0.34), padding=1.28)
    render_to(os.path.join(ITEM_DIR, name + ".webp"), 512, 512, transparent=True, samples=28)


def rod_asset(style):
    colors = {
        "bamboo": ((0.55, 0.36, 0.12), (0.30, 0.16, 0.06), (0.85, 0.60, 0.18)),
        "telescopic": ((0.22, 0.26, 0.28), (0.10, 0.12, 0.13), (0.72, 0.78, 0.78)),
        "carbon": ((0.06, 0.10, 0.11), (0.02, 0.03, 0.04), (0.35, 0.72, 0.78)),
        "pro": ((0.12, 0.20, 0.28), (0.44, 0.26, 0.10), (0.92, 0.70, 0.25)),
        "legend": ((0.36, 0.22, 0.04), (0.16, 0.08, 0.02), (1.0, 0.82, 0.32)),
    }[style]
    rod_mat = make_mat("Rod", colors[0], roughness=0.3, metallic=0.15 if style != "bamboo" else 0)
    grip_mat = make_mat("Grip", colors[1], roughness=0.75)
    metal_mat = make_mat("Metal", colors[2], roughness=0.18, metallic=0.9)
    line_mat = make_mat("Line", (0.90, 0.97, 1.0), roughness=0.35)

    # rod shaft, diagonal
    tube("RodShaft", [(0.0, 0, 0.12), (0.25, 0, 1.00), (0.62, 0, 2.20), (0.88, 0.02, 3.25)],
         0.045 if style != "legend" else 0.052, rod_mat, resolution=14, bevel_resolution=4)
    # grip
    cylinder("Grip", (0.06, 0, 0.26), 0.075, 0.55, grip_mat, rot=(0, 0.34, 0), vertices=18)
    # reel
    cylinder("Reel", (0.26, -0.10, 0.62), 0.20, 0.10, metal_mat, rot=(math.pi / 2, 0, 0), vertices=22)
    torus("ReelRing", (0.26, -0.10, 0.62), 0.20, 0.025, metal_mat, rot=(math.pi / 2, 0, 0),
          major_segments=24, minor_segments=6)
    # line and hook
    tube("Line", [(0.88, 0.02, 3.25), (1.05, -0.06, 2.60), (0.94, -0.12, 1.80)],
         0.008, line_mat, resolution=8, bevel_resolution=2)
    torus("Hook", (0.94, -0.12, 1.62), 0.10, 0.018, metal_mat,
          rot=(0, math.pi / 2, 0), major_segments=18, minor_segments=6)
    if style == "legend":
        torus("Halo", (0.42, 0, 2.62), 0.36, 0.012, make_mat("GoldGlow", (1, 0.78, 0.25),
              roughness=0.2, emission=(1, 0.65, 0.16), emission_strength=3.0),
              rot=(math.pi / 2, 0, 0), major_segments=32, minor_segments=5)


def boat_asset(kind):
    wood = make_mat("Hull", (0.52, 0.27, 0.12) if kind != "sail" else (0.92, 0.88, 0.76), roughness=0.55)
    dark = make_mat("Trim", (0.20, 0.10, 0.05), roughness=0.7)
    accent = make_mat("Accent", (0.10, 0.55, 0.62) if kind != "motor" else (0.92, 0.32, 0.18), roughness=0.45)
    metal = make_mat("Metal", (0.75, 0.78, 0.78), roughness=0.25, metallic=0.8)
    sail_mat = make_mat("Sail", (0.98, 0.94, 0.82), roughness=0.8)

    # hull: a low-poly boat shape
    verts = [
        (-1.35, 0, 0.35), (-1.05, 0.55, 0.55), (0.85, 0.55, 0.55), (1.55, 0, 0.45),
        (0.85, -0.55, 0.55), (-1.05, -0.55, 0.55),
        (-1.15, 0, -0.10), (0.75, 0, -0.25), (1.55, 0, 0.20),
    ]
    faces = [(0, 1, 2, 3, 4, 5), (1, 6, 7, 2), (5, 4, 7, 6), (0, 6, 1), (2, 7, 3), (3, 7, 4), (0, 5, 6)]
    hull = mesh_from("Hull", verts, faces, wood)
    recalc_normals(hull)
    # inner lip (horizontal rail)
    rim = torus("Rim", (0, 0, 0.56), 0.78, 0.028, dark, rot=(0, 0, 0), major_segments=28, minor_segments=6)
    rim.scale = (1.0, 0.62, 1.0)
    if kind == "rowboat":
        for x in (-0.65, 0.15, 0.80):
            box("Bench", (x, 0, 0.58), (0.12, 0.42, 0.06), dark, bevel=0.02)
        for s in (-1, 1):
            tube("Oar", [(-0.55, s * 0.70, 0.54), (-0.95, s * 0.95, 0.32), (-1.20, s * 1.02, 0.18)],
                 0.035, accent, resolution=6, bevel_resolution=2)
            sphere("OarBlade", (-1.24, s * 1.02, 0.16), (0.08, 0.20, 0.03), accent, segments=12, rings=6)
    elif kind == "motor":
        box("Motor", (-1.20, 0, 0.38), (0.26, 0.35, 0.45), dark, bevel=0.04)
        cylinder("Prop", (-1.48, 0, 0.10), 0.16, 0.06, metal, rot=(math.pi / 2, 0, 0), vertices=16)
        box("Windshield", (0.45, 0, 0.72), (0.45, 0.44, 0.22), accent, bevel=0.05)
        for x in (-0.55, 0.25):
            box("Bench", (x, 0, 0.58), (0.10, 0.40, 0.05), dark, bevel=0.02)
    else:
        cylinder("Mast", (0, 0, 2.0), 0.045, 3.2, dark, vertices=12)
        flat_shape("Sail", [(0.06, 0.9), (0.06, 3.20), (1.25, 1.05)], 0.03, sail_mat)
        flat_shape("Jib", [(-0.06, 0.95), (-0.06, 2.90), (-1.05, 1.10)], 0.03, sail_mat)
        box("Cabin", (-0.45, 0, 0.72), (0.42, 0.34, 0.28), accent, bevel=0.04)
        torus("LifeRing", (0.85, 0.0, 0.64), 0.16, 0.045, accent, rot=(0, math.pi / 2, 0),
              major_segments=20, minor_segments=6)


def bait_asset(kind):
    if kind == "worm":
        mat = make_mat("Worm", (0.72, 0.30, 0.34), roughness=0.5)
        tube("Worm", [(-0.85, 0, 0.45), (-0.4, 0.22, 0.72), (0.05, -0.18, 0.55),
                      (0.55, 0.18, 0.78), (0.95, 0, 0.50)], 0.13, mat, resolution=16, bevel_resolution=4)
        for i, x in enumerate((-0.55, -0.1, 0.35)):
            sphere("Segment", (x, 0.0, 0.60 + (i % 2) * 0.08), (0.02, 0.16, 0.16), mat, segments=10, rings=5)
    elif kind == "corn":
        kernel = make_mat("Corn", (0.98, 0.72, 0.12), roughness=0.35, coat=0.3)
        husk = make_mat("Husk", (0.25, 0.55, 0.18), roughness=0.6)
        for i in range(7):
            a = i * 0.9
            sphere("Kernel", (math.cos(a) * 0.18, 0.05, 0.55 + i * 0.11),
                   (0.17, 0.17, 0.12), kernel, segments=12, rings=6)
        flat_shape("Husk", [(0.15, 0.20), (0.55, 0.55), (0.30, 0.90), (-0.10, 0.62)], 0.05, husk)
        flat_shape("Husk2", [(-0.25, 0.15), (-0.55, 0.45), (-0.35, 0.90), (0.05, 0.66)], 0.05, husk)
    elif kind == "dough":
        mat = make_mat("Dough", (0.86, 0.72, 0.52), roughness=0.75)
        glowdot = make_mat("Seed", (0.55, 0.30, 0.12), roughness=0.5)
        sphere("Dough", (0, 0, 0.62), (0.65, 0.52, 0.48), mat, segments=24, rings=12)
        for i in range(10):
            a = i * 2.4
            rr = 0.55
            sphere("Seed", (math.cos(a) * rr * 0.7, math.sin(a) * rr * 0.7, 0.72 + math.sin(i) * 0.24),
                   (0.035, 0.035, 0.035), glowdot, segments=8, rings=4)
    elif kind == "glow":
        glass = make_mat("Glow", (0.30, 0.95, 0.86), roughness=0.15,
                         emission=(0.20, 0.95, 0.82), emission_strength=5.0)
        metal = make_mat("HookMetal", (0.78, 0.80, 0.80), roughness=0.2, metallic=0.9)
        sphere("Bulb", (0, 0, 0.72), (0.38, 0.38, 0.46), glass, segments=24, rings=12)
        cylinder("Cap", (0, 0, 1.12), 0.20, 0.18, metal, vertices=16)
        torus("Hook", (0.0, 0, 0.18), 0.18, 0.025, metal, rot=(0, math.pi / 2, 0),
              major_segments=20, minor_segments=6)
    else:  # roe
        sac = make_mat("RoeSac", (0.90, 0.42, 0.26), roughness=0.22, coat=0.4)
        egg = make_mat("Egg", (0.98, 0.55, 0.22), roughness=0.3, coat=0.4)
        sphere("Sac", (0, 0, 0.62), (0.50, 0.42, 0.52), sac, segments=20, rings=10)
        for i in range(14):
            a = i * 2.1
            sphere("Egg", (math.cos(a) * 0.30, math.sin(a) * 0.25, 0.50 + (i % 4) * 0.15),
                   (0.10, 0.10, 0.10), egg, segments=10, rings=5)


def furniture_asset(kind):
    if kind == "chair":
        wood = make_mat("Wood", (0.48, 0.28, 0.14), roughness=0.65)
        cushion = make_mat("Cushion", (0.16, 0.55, 0.58), roughness=0.85)
        box("Seat", (0, 0, 0.55), (0.70, 0.62, 0.12), wood, bevel=0.06)
        box("Cushion", (0, 0, 0.64), (0.62, 0.54, 0.08), cushion, bevel=0.05)
        box("Back", (0, 0.28, 0.98), (0.70, 0.10, 0.70), wood, bevel=0.05)
        for x in (-0.28, 0.28):
            for y in (-0.24, 0.24):
                box("Leg", (x, y, 0.26), (0.08, 0.08, 0.52), wood, bevel=0.02)
    elif kind == "lamp":
        metal = make_mat("Metal", (0.18, 0.25, 0.25), roughness=0.3, metallic=0.7)
        shade = make_mat("Shade", (0.96, 0.74, 0.36), roughness=0.5,
                         emission=(1.0, 0.62, 0.18), emission_strength=1.5)
        cylinder("Base", (0, 0, 0.12), 0.34, 0.12, metal, vertices=24)
        cylinder("Stem", (0, 0, 0.85), 0.05, 1.5, metal, vertices=14)
        cone("Shade", (0, 0, 1.55), 0.42, 0.20, 0.55, shade, vertices=24)
        sphere("Bulb", (0, 0, 1.48), (0.15, 0.15, 0.15), shade, segments=16, rings=8)
    elif kind == "books":
        wood = make_mat("Wood", (0.40, 0.24, 0.12), roughness=0.65)
        box("Shelf", (0, 0, 0.95), (0.85, 0.34, 1.85), wood, bevel=0.04)
        colors = [(0.55, 0.14, 0.12), (0.12, 0.35, 0.48), (0.62, 0.48, 0.12), (0.20, 0.45, 0.25), (0.42, 0.20, 0.45)]
        for shelf in (0.45, 0.92, 1.38):
            for i in range(7):
                m = make_mat("Book", colors[(i + int(shelf * 10)) % len(colors)], roughness=0.7)
                box("Book", (-0.58 + i * 0.17, 0.0, shelf), (0.12, 0.26, 0.34 + (i % 3) * 0.03), m, bevel=0.012)
    elif kind == "rug":
        base = make_mat("Rug", (0.58, 0.20, 0.18), roughness=0.9)
        trim = make_mat("RugTrim", (0.90, 0.68, 0.30), roughness=0.8)
        box("Rug", (0, 0, 0.06), (1.8, 1.2, 0.06), base, bevel=0.04)
        for i in range(4):
            box("RugStripe", (-0.66 + i * 0.44, 0, 0.10), (0.08, 1.05, 0.02), trim, bevel=0.01)
    elif kind == "stove":
        metal = make_mat("Stove", (0.13, 0.15, 0.16), roughness=0.35, metallic=0.6)
        fire = make_mat("Fire", (1.0, 0.35, 0.08), roughness=0.2,
                        emission=(1.0, 0.28, 0.04), emission_strength=4.0)
        box("Stove", (0, 0, 0.75), (0.80, 0.65, 1.5), metal, bevel=0.06)
        box("Door", (0, -0.36, 0.65), (0.52, 0.05, 0.52), metal, bevel=0.03)
        sphere("Fire", (0, -0.39, 0.62), (0.22, 0.05, 0.18), fire, segments=16, rings=8)
        cylinder("Pipe", (0.30, 0, 1.75), 0.09, 0.8, metal, vertices=14)
        torus("Rim", (0, 0, 1.55), 0.34, 0.025, metal, rot=(math.pi / 2, 0, 0),
              major_segments=20, minor_segments=5)
    elif kind == "aquarium":
        stand = make_mat("Stand", (0.35, 0.20, 0.10), roughness=0.6)
        glass = make_mat("Glass", (0.38, 0.76, 0.82), roughness=0.1, coat=0.5)
        water = make_mat("Water", (0.08, 0.45, 0.58), roughness=0.1)
        fishm = make_mat("Fish", (1.0, 0.62, 0.22), roughness=0.35)
        box("Stand", (0, 0, 0.28), (1.25, 0.65, 0.55), stand, bevel=0.05)
        box("Tank", (0, 0, 1.08), (1.15, 0.60, 0.85), glass, bevel=0.04)
        box("Water", (0, 0, 1.02), (1.05, 0.52, 0.65), water, bevel=0.03)
        for i, x in enumerate((-0.34, 0.0, 0.34)):
            sphere("Fish", (x, -0.30, 1.05 + (i % 2) * 0.14), (0.16, 0.05, 0.10), fishm, segments=12, rings=6)
            flat_shape("Tail", [(x - 0.14, 1.05 + (i % 2) * 0.14), (x - 0.28, 1.12 + (i % 2) * 0.14),
                                (x - 0.28, 0.98 + (i % 2) * 0.14)], 0.02, fishm)
        for i in range(6):
            sphere("Bubble", (-0.5 + i * 0.2, -0.30, 0.75 + i * 0.09), (0.025, 0.025, 0.025),
                   make_mat("Bubble", (0.85, 0.96, 1.0), roughness=0.05), segments=8, rings=4)
    elif kind == "cat":
        fur = make_mat("Fur", (0.20, 0.085, 0.026), roughness=0.85)
        dark = make_mat("FurDark", (0.075, 0.028, 0.010), roughness=0.85)
        pink = make_mat("Nose", (0.55, 0.16, 0.15), roughness=0.6)
        sphere("Body", (0, 0, 0.52), (0.55, 0.38, 0.34), fur, segments=20, rings=10)
        sphere("Head", (0.42, 0, 0.82), (0.30, 0.28, 0.27), fur, segments=20, rings=10)
        for s in (-1, 1):
            cone("Ear", (0.40, s * 0.18, 1.05), 0.11, 0.0, 0.25, fur, vertices=8)
            sphere("Eye", (0.62, s * 0.11, 0.86), (0.035, 0.025, 0.045), dark, segments=10, rings=5)
        sphere("Nose", (0.70, 0, 0.78), (0.035, 0.045, 0.03), pink, segments=10, rings=5)
        tube("Tail", [(-0.45, 0, 0.38), (-0.78, 0.10, 0.52), (-0.88, 0.22, 0.82), (-0.72, 0.24, 0.98)],
             0.07, fur, resolution=10, bevel_resolution=3)
        for i in range(3):
            box("Stripe", (-0.10 + i * 0.18, 0, 0.82), (0.05, 0.24, 0.03), dark, rot=(0, 0.2, 0), bevel=0.01)


def extra_asset(kind):
    if kind == "hat":
        straw = make_mat("Straw", (0.82, 0.66, 0.38), roughness=0.8)
        band = make_mat("Band", (0.12, 0.38, 0.42), roughness=0.6)
        cylinder("Brim", (0, 0, 0.32), 0.85, 0.07, straw, vertices=32)
        cylinder("Crown", (0, 0, 0.62), 0.45, 0.55, straw, vertices=24)
        torus("Band", (0, 0, 0.48), 0.45, 0.045, band, rot=(math.pi / 2, 0, 0),
              major_segments=28, minor_segments=6)
    elif kind == "gloves":
        leather = make_mat("Leather", (0.40, 0.22, 0.10), roughness=0.7)
        for s in (-1, 1):
            sphere("Glove", (s * 0.32, 0, 0.52), (0.30, 0.22, 0.38), leather, segments=18, rings=9)
            sphere("Thumb", (s * 0.62, -0.05, 0.55), (0.12, 0.10, 0.18), leather, segments=12, rings=6)
            cylinder("Cuff", (s * 0.32, 0, 0.14), 0.28, 0.18, leather, vertices=16)
    elif kind == "binoculars":
        metal = make_mat("Binocular", (0.10, 0.13, 0.15), roughness=0.3, metallic=0.4)
        glass = make_mat("Lens", (0.20, 0.72, 0.82), roughness=0.08, metallic=0.2)
        for s in (-1, 1):
            cylinder("Barrel", (s * 0.28, 0, 0.62), 0.24, 0.95, metal, rot=(0, 0, 0), vertices=20)
            cylinder("Lens", (s * 0.28, 0, 1.10), 0.20, 0.02, glass, vertices=20)
        box("Bridge", (0, 0, 0.62), (0.20, 0.16, 0.36), metal, bevel=0.03)
    elif kind == "wetsuit":
        suit = make_mat("Suit", (0.05, 0.09, 0.12), roughness=0.5)
        stripe = make_mat("Stripe", (0.10, 0.62, 0.66), roughness=0.5)
        sphere("Torso", (0, 0, 0.82), (0.34, 0.22, 0.70), suit, segments=18, rings=9)
        for s in (-1, 1):
            tube("Arm", [(s * 0.28, 0, 1.20), (s * 0.52, 0, 1.05), (s * 0.62, 0, 0.78)],
                 0.11, suit, resolution=8, bevel_resolution=3)
            tube("Leg", [(s * 0.15, 0, 0.45), (s * 0.18, 0, 0.08), (s * 0.20, 0, -0.18)],
                 0.14, suit, resolution=8, bevel_resolution=3)
        box("Zip", (0, -0.22, 0.92), (0.04, 0.02, 0.85), stripe, bevel=0.01)
    elif kind == "clover":
        green = make_mat("Clover", (0.14, 0.58, 0.24), roughness=0.55)
        stem = make_mat("Stem", (0.12, 0.42, 0.16), roughness=0.7)
        for i in range(4):
            a = i * math.pi / 2 + 0.3
            sphere("Leaf", (math.cos(a) * 0.26, math.sin(a) * 0.26, 0.62),
                   (0.28, 0.20, 0.035), green, segments=16, rings=8)
        tube("Stem", [(0, 0, 0.56), (0.05, 0.02, 0.28), (0.18, 0.06, 0.02)],
             0.025, stem, resolution=6, bevel_resolution=2)


def merchant_asset(kind):
    if kind == "purse":
        leather = make_mat("Leather", (0.42, 0.22, 0.08), roughness=0.65)
        gold = make_mat("Gold", (0.86, 0.60, 0.14), roughness=0.2, metallic=0.8)
        sphere("Purse", (0, 0, 0.52), (0.62, 0.30, 0.45), leather, segments=20, rings=10)
        box("Flap", (0, -0.28, 0.62), (0.54, 0.04, 0.26), leather, bevel=0.03)
        torus("Clasp", (0, -0.31, 0.60), 0.12, 0.025, gold, rot=(math.pi / 2, 0, 0),
              major_segments=18, minor_segments=5)
        sphere("Coin", (0.0, -0.34, 0.40), (0.12, 0.03, 0.12), gold, segments=14, rings=7)
    elif kind == "hook":
        gold = make_mat("Gold", (0.95, 0.68, 0.18), roughness=0.18, metallic=0.9)
        cylinder("Shank", (0, 0, 1.05), 0.055, 1.5, gold, vertices=14)
        torus("Bend", (0.0, 0, 0.35), 0.28, 0.055, gold, rot=(0, math.pi / 2, 0),
              major_segments=24, minor_segments=7)
        cone("Barb", (0.28, 0, 0.58), 0.08, 0.0, 0.25, gold, rot=(0, -0.5, 0), vertices=8)
        torus("Eye", (0, 0, 1.85), 0.12, 0.03, gold, rot=(math.pi / 2, 0, 0),
              major_segments=18, minor_segments=5)
    else:  # map
        paper = make_mat("Paper", (0.92, 0.82, 0.58), roughness=0.85)
        ink = make_mat("Ink", (0.28, 0.20, 0.12), roughness=0.7)
        red = make_mat("RedInk", (0.65, 0.12, 0.10), roughness=0.6)
        box("Map", (0, 0, 0.08), (1.7, 0.05, 1.2), paper, bevel=0.02)
        for i in range(3):
            tube("Route", [(-0.65 + i * 0.45, 0.04, -0.35), (-0.45 + i * 0.45, 0.04, 0.10),
                           (-0.20 + i * 0.45, 0.04, 0.35)], 0.012, ink, resolution=4, bevel_resolution=2)
        torus("X", (0.40, 0.04, 0.35), 0.10, 0.018, red, rot=(math.pi / 2, 0, 0),
              major_segments=14, minor_segments=4)
        cylinder("Roll", (-0.90, 0, 0.10), 0.08, 1.3, paper, rot=(0, 0, math.pi / 2), vertices=12)


ITEM_BUILDERS = {
    "rod-bamboo": lambda: rod_asset("bamboo"),
    "rod-telescopic": lambda: rod_asset("telescopic"),
    "rod-carbon": lambda: rod_asset("carbon"),
    "rod-pro": lambda: rod_asset("pro"),
    "rod-legend": lambda: rod_asset("legend"),
    "boat-none": lambda: boat_asset("none"),
    "boat-rowboat": lambda: boat_asset("rowboat"),
    "boat-motor": lambda: boat_asset("motor"),
    "boat-sail": lambda: boat_asset("sail"),
    "bait-worm": lambda: bait_asset("worm"),
    "bait-corn": lambda: bait_asset("corn"),
    "bait-dough": lambda: bait_asset("dough"),
    "bait-glow": lambda: bait_asset("glow"),
    "bait-roe": lambda: bait_asset("roe"),
    "furn-chair": lambda: furniture_asset("chair"),
    "furn-lamp": lambda: furniture_asset("lamp"),
    "furn-books": lambda: furniture_asset("books"),
    "furn-rug": lambda: furniture_asset("rug"),
    "furn-stove": lambda: furniture_asset("stove"),
    "furn-aquarium": lambda: furniture_asset("aquarium"),
    "furn-cat": lambda: furniture_asset("cat"),
    "extra-hat": lambda: extra_asset("hat"),
    "extra-gloves": lambda: extra_asset("gloves"),
    "extra-binoculars": lambda: extra_asset("binoculars"),
    "extra-wetsuit": lambda: extra_asset("wetsuit"),
    "extra-clover": lambda: extra_asset("clover"),
    "merchant-purse": lambda: merchant_asset("purse"),
    "merchant-hook": lambda: merchant_asset("hook"),
    "merchant-map": lambda: merchant_asset("map"),
}


# ─────────────────────────────────────────────────────────────
# Dioramas: shore, foreground, cabin
# ─────────────────────────────────────────────────────────────

LOCATION_COLORS = {
    "river": {"hill1": (0.16, 0.34, 0.22), "hill2": (0.24, 0.46, 0.28), "ground": (0.40, 0.50, 0.28),
              "trunk": (0.30, 0.18, 0.08), "rock": (0.34, 0.38, 0.32), "water": (0.10, 0.38, 0.45)},
    "lake": {"hill1": (0.34, 0.28, 0.16), "hill2": (0.52, 0.38, 0.18), "ground": (0.52, 0.46, 0.24),
             "trunk": (0.30, 0.17, 0.07), "rock": (0.38, 0.34, 0.28), "water": (0.10, 0.34, 0.42)},
    "sea": {"hill1": (0.16, 0.25, 0.28), "hill2": (0.24, 0.35, 0.36), "ground": (0.46, 0.42, 0.32),
            "trunk": (0.25, 0.16, 0.08), "rock": (0.30, 0.34, 0.34), "water": (0.08, 0.28, 0.42)},
    "ocean": {"hill1": (0.20, 0.32, 0.42), "hill2": (0.34, 0.48, 0.56), "ground": (0.60, 0.70, 0.76),
              "trunk": (0.25, 0.18, 0.12), "rock": (0.38, 0.48, 0.54), "water": (0.05, 0.20, 0.36)},
}


def cabin(x, y, z, scale, roof_color=(0.42, 0.18, 0.10), wall_color=(0.42, 0.28, 0.16),
          snow=False, glow=True):
    wood = make_mat("CabinWood", wall_color, roughness=0.7)
    roof = make_mat("CabinRoof", roof_color, roughness=0.75)
    door = make_mat("CabinDoor", (0.22, 0.12, 0.06), roughness=0.7)
    window = make_mat("CabinWindow", (1.0, 0.72, 0.30), roughness=0.3,
                      emission=(1.0, 0.65, 0.22), emission_strength=3.0 if glow else 0.0)
    box("Cabin", (x, y, z + 0.55 * scale), (1.9 * scale, 1.2 * scale, 1.1 * scale), wood, bevel=0.04)
    # gable roof
    verts = [
        (x - 1.15 * scale, y - 0.75 * scale, z + 1.05 * scale),
        (x + 1.15 * scale, y - 0.75 * scale, z + 1.05 * scale),
        (x + 1.15 * scale, y + 0.75 * scale, z + 1.05 * scale),
        (x - 1.15 * scale, y + 0.75 * scale, z + 1.05 * scale),
        (x, y - 0.75 * scale, z + 1.70 * scale),
        (x, y + 0.75 * scale, z + 1.70 * scale),
    ]
    faces = [(0, 1, 4), (2, 3, 5), (0, 4, 5, 3), (1, 2, 5, 4), (0, 3, 2, 1)]
    mesh_from("Roof", verts, faces, roof)
    box("Door", (x + 0.45 * scale, y - 0.62 * scale, z + 0.45 * scale),
        (0.34 * scale, 0.04, 0.58 * scale), door, bevel=0.02)
    box("Window", (x - 0.45 * scale, y - 0.62 * scale, z + 0.62 * scale),
        (0.38 * scale, 0.03, 0.30 * scale), window, bevel=0.02)
    box("Chimney", (x + 0.65 * scale, y + 0.1 * scale, z + 1.55 * scale),
        (0.22 * scale, 0.22 * scale, 0.55 * scale), roof, bevel=0.02)
    if snow:
        box("Snow", (x, y, z + 1.66 * scale), (2.2 * scale, 1.5 * scale, 0.10 * scale),
            make_mat("Snow", (0.92, 0.96, 0.98), roughness=0.9), bevel=0.04)
    # warm glow inside
    if glow:
        sphere("WindowGlow", (x - 0.45 * scale, y - 0.64 * scale, z + 0.62 * scale),
               (0.28 * scale, 0.03, 0.22 * scale), window, segments=16, rings=8)


def tree(x, y, z, scale, color, trunk_color):
    trunk = make_mat("Trunk", trunk_color, roughness=0.8)
    leaf = make_mat("Leaves", color, roughness=0.85)
    cylinder("Trunk", (x, y, z + 0.45 * scale), 0.09 * scale, 0.9 * scale, trunk, vertices=8)
    for i, (dz, r) in enumerate(((0.70, 0.55), (0.95, 0.42), (1.16, 0.28))):
        cone("Leaves", (x, y, z + dz * scale), r * scale, 0.0, 0.75 * scale,
             leaf, vertices=10)


def rock(x, y, z, scale, color):
    mat = make_mat("Rock", color, roughness=0.9)
    sphere("Rock", (x, y, z), (0.55 * scale, 0.42 * scale, 0.40 * scale), mat, segments=10, rings=6)


def shore_scene(loc, out_path):
    clear_scene()
    setup_render(1600, 700, transparent=True, samples=28, background=(0.03, 0.08, 0.11))
    c = LOCATION_COLORS[loc]
    add_light("Sun", (-4.0, -5.0, 7.0), 1100, (1.0, 0.82, 0.62), 7.0, target=(0, 1, 0))
    add_light("Fill", (5.0, -3.0, 3.5), 460, (0.52, 0.76, 1.0), 6.0, target=(0, 1, 0))
    add_light("Rim", (2.0, 4.0, 5.0), 800, (0.95, 0.58, 0.32), 5.0, target=(0, 1, 1))

    # ground plane / bank
    ground = make_mat("Ground", c["ground"], roughness=0.9)
    bank = make_mat("Bank", darken(c["ground"], 0.2), roughness=0.95)
    box("Ground", (0, -1.8, -0.15), (18.0, 7.0, 0.3), ground, bevel=0.05)
    box("Bank", (0, -2.8, -0.2), (18.0, 1.6, 0.4), bank, bevel=0.04)
    # fill the lower edge so the layer can be anchored to the waterline
    box("GroundFill", (0, 3.1, -1.7), (18.0, 0.2, 3.2), ground)

    # distant hills
    h1 = make_mat("Hill1", c["hill1"], roughness=0.95)
    h2 = make_mat("Hill2", c["hill2"], roughness=0.95)
    for i in range(7):
        x = -8 + i * 2.7
        sphere("Hill", (x, 4.2 + (i % 3) * 0.7, 0.45),
               (2.8 + (i % 2) * 0.6, 1.8, 1.5 + (i % 3) * 0.25), h1, segments=16, rings=8)
    for i in range(6):
        x = -7 + i * 2.8
        sphere("HillNear", (x, 2.5, 0.30), (2.4, 1.2, 0.95), h2, segments=16, rings=8)

    # trees
    tree_color = lighten(c["hill1"], 0.12)
    for i in range(9):
        x = -7.5 + i * 1.85
        tree(x, 3.2 + (i % 2) * 0.2, 0.55 + (i % 3) * 0.10, 0.8 + (i % 3) * 0.18, tree_color, c["trunk"])
    for i in range(4):
        tree(-6.2 + i * 0.9, 1.9, 0.32, 0.55 + i * 0.08, lighten(c["hill2"], 0.10), c["trunk"])

    # cabin on the right
    cabin(4.5, 1.6, 0.35, 1.25 if loc != "ocean" else 1.1,
          roof_color=(0.48, 0.20, 0.12) if loc != "ocean" else (0.36, 0.42, 0.48),
          snow=(loc == "ocean"))

    # rocks and reeds at the bank
    for i, (x, s) in enumerate(((-4.6, 0.9), (-3.8, 0.6), (-5.5, 0.7), (2.2, 0.55), (0.8, 0.45))):
        rock(x, -1.3, 0.25, s, c["rock"])
    reed = make_mat("Reed", darken(c["hill1"], 0.05), roughness=0.7)
    for side in (-1, 1):
        for i in range(7):
            x = side * (4.8 + i * 0.16)
            tube("Reed", [(x, -1.6, 0.0), (x + 0.08 * side, -1.6, 1.1), (x + 0.15 * side, -1.6, 1.9)],
                 0.025, reed, resolution=5, bevel_resolution=2)

    # dock
    dock = make_mat("Dock", (0.40, 0.24, 0.12), roughness=0.8)
    for i in range(4):
        box("DockPlank", (-2.8 + i * 0.35, -1.8, 0.06), (0.30, 1.0, 0.08), dock, bevel=0.02)
    for x in (-3.0, -2.1):
        cylinder("DockPost", (x, -2.2, 0.0), 0.07, 0.7, dock, vertices=8)
        cylinder("DockPost", (x, -1.2, 0.0), 0.07, 0.7, dock, vertices=8)

    # camera
    bpy.ops.object.camera_add(location=(0, -12.5, 3.2))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.ortho_scale = 15.0
    look_at(cam, (0, 0.0, 0.85))
    bpy.context.scene.camera = cam
    render_to(out_path, 1600, 700, transparent=True, samples=28, background=(0.03, 0.08, 0.11))


def foreground_scene(loc, out_path):
    clear_scene()
    setup_render(1600, 500, transparent=True, samples=28, background=(0.03, 0.08, 0.11))
    c = LOCATION_COLORS[loc]
    add_light("Key", (-4, -5, 5), 900, (1.0, 0.82, 0.62), 6.0)
    add_light("Fill", (5, -3, 3), 420, (0.52, 0.76, 1.0), 6.0)

    if loc in ("river", "lake"):
        reed = make_mat("Reed", darken(c["hill1"], 0.10), roughness=0.7)
        leaf = make_mat("Leaf", (0.18, 0.48, 0.24), roughness=0.75)
        for side in (-1, 1):
            for i in range(9):
                x = side * (4.0 + i * 0.26)
                tube("Reed", [(x, 0, 0), (x + 0.15 * side, 0, 1.4), (x + 0.30 * side, 0, 2.5 + (i % 3) * 0.3)],
                     0.035, reed, resolution=5, bevel_resolution=2)
                if i % 3 == 0:
                    cattail = make_mat("Cattail", darken(c["trunk"], 0.05), roughness=0.8)
                    sphere("Cattail", (x + 0.30 * side, 0, 2.65 + (i % 3) * 0.3),
                           (0.10, 0.10, 0.28), cattail, segments=10, rings=6)
        for i in range(8):
            x = -3.4 + i * 1.0
            y = -0.8 + (i % 3) * 0.35
            sphere("Lily", (x, y, 0.08), (0.55, 0.36, 0.04), leaf, segments=14, rings=6)
            if i % 2 == 0:
                for k in range(5):
                    a = k * TAU / 5
                    sphere("Blossom", (x + math.cos(a) * 0.14, y + math.sin(a) * 0.10, 0.16),
                           (0.12, 0.08, 0.04), make_mat("Petal", (0.98, 0.78, 0.86), roughness=0.6),
                           segments=8, rings=4)
    elif loc == "sea":
        rockm = make_mat("Rock", c["rock"], roughness=0.9)
        for side in (-1, 1):
            for i in range(5):
                x = side * (4.2 + i * 0.55)
                sphere("Rock", (x, 0, 0.20 + (i % 2) * 0.25), (0.75, 0.65, 0.55 + (i % 3) * 0.2),
                       rockm, segments=12, rings=7)
        # a few starfish
        star = make_mat("Star", (0.85, 0.38, 0.20), roughness=0.7)
        for i in range(3):
            flat_shape("Star", [(-0.20, 0.0), (-0.06, 0.06), (0.0, 0.20), (0.06, 0.06),
                                (0.20, 0.0), (0.06, -0.06), (0.0, -0.20), (-0.06, -0.06)],
                       0.04, star)
    else:  # ocean
        ice = make_mat("Ice", (0.72, 0.88, 0.95), roughness=0.25, coat=0.4)
        snow = make_mat("Snow", (0.92, 0.96, 0.98), roughness=0.8)
        for side in (-1, 1):
            for i in range(4):
                x = side * (4.3 + i * 0.65)
                sphere("Ice", (x, 0, 0.25 + (i % 2) * 0.3), (0.8, 0.65, 0.55 + (i % 3) * 0.2),
                       ice, segments=10, rings=6)
                sphere("SnowCap", (x, 0, 0.55 + (i % 2) * 0.3), (0.55, 0.45, 0.10),
                       snow, segments=10, rings=5)
        # ice floes in the lower centre
        for i in range(5):
            x = -2.4 + i * 1.2
            sphere("Floe", (x, -0.6, 0.08), (0.65, 0.40, 0.10), ice, segments=12, rings=6)

    bpy.ops.object.camera_add(location=(0, -9.0, 2.0))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.ortho_scale = 13.0
    look_at(cam, (0, 0, 0.55))
    bpy.context.scene.camera = cam
    render_to(out_path, 1600, 500, transparent=True, samples=28, background=(0.03, 0.08, 0.11))


def cabin_scene(out_path):
    clear_scene()
    setup_render(1200, 900, transparent=False, samples=32, background=(0.025, 0.05, 0.06))
    add_light("Key", (-3.0, -4.0, 5.0), 720, (1.0, 0.90, 0.78), 5.0, target=(0, 1, 1))
    add_light("Fill", (4.0, -2.0, 3.0), 300, (0.45, 0.70, 1.0), 5.0, target=(0, 1, 1))
    add_light("Lamp", (-2.2, -0.4, 1.7), 90, (1.0, 0.62, 0.28), 1.6, target=(-1.0, 0, 1.0))

    wall = make_mat("Wall", (0.38, 0.25, 0.15), roughness=0.85)
    wall_dark = make_mat("WallDark", (0.24, 0.14, 0.08), roughness=0.9)
    floor = make_mat("Floor", (0.40, 0.24, 0.11), roughness=0.8)
    beam = make_mat("Beam", (0.18, 0.09, 0.04), roughness=0.8)
    rugm = make_mat("Rug", (0.42, 0.12, 0.12), roughness=0.9)
    rugt = make_mat("RugTrim", (0.86, 0.62, 0.26), roughness=0.8)
    sea = make_mat("SeaView", (0.08, 0.38, 0.52), roughness=0.1,
                   emission=(0.10, 0.35, 0.48), emission_strength=0.6)
    sky = make_mat("SkyView", (0.62, 0.80, 0.90), roughness=0.2,
                   emission=(0.62, 0.78, 0.88), emission_strength=0.7)
    glow = make_mat("WindowLight", (1.0, 0.78, 0.36), roughness=0.2,
                    emission=(1.0, 0.68, 0.26), emission_strength=1.2)

    # room shell
    box("BackWall", (0, 2.5, 2.25), (9.0, 0.25, 4.5), wall)
    box("LeftWall", (-4.35, 0.0, 2.25), (0.25, 5.5, 4.5), wall_dark)
    box("RightWall", (4.35, 0.0, 2.25), (0.25, 5.5, 4.5), wall_dark)
    box("Floor", (0, -0.2, -0.12), (9.0, 5.5, 0.24), floor)
    box("Ceiling", (0, 0.0, 4.45), (9.0, 5.5, 0.2), wall_dark)
    for x in (-3.2, 0, 3.2):
        box("Beam", (x, 2.36, 2.25), (0.14, 0.16, 4.5), beam)

    # window with sea view
    box("WindowFrame", (1.65, 2.34, 2.55), (2.15, 0.12, 1.50), beam)
    box("WindowSea", (1.65, 2.27, 2.30), (1.82, 0.05, 0.92), sea)
    box("WindowSky", (1.65, 2.27, 3.02), (1.82, 0.05, 0.50), sky)
    box("WindowCrossV", (1.65, 2.24, 2.65), (0.08, 0.04, 1.35), beam)
    box("WindowCrossH", (1.65, 2.24, 2.65), (1.82, 0.04, 0.08), beam)

    # lamp and table
    cylinder("LampBase", (-2.6, 0.3, 0.10), 0.28, 0.12, beam, vertices=20)
    cylinder("LampStem", (-2.6, 0.3, 0.95), 0.05, 1.70, beam, vertices=12)
    cone("LampShade", (-2.6, 0.3, 1.75), 0.45, 0.22, 0.55, glow, vertices=20)
    cylinder("TableTop", (-2.3, -0.1, 0.70), 0.60, 0.08, beam, vertices=20)
    cylinder("TableLeg", (-2.3, -0.1, 0.35), 0.08, 0.70, beam, vertices=12)

    # rug
    box("Rug", (-0.4, -0.7, 0.05), (3.4, 2.4, 0.06), rugm, bevel=0.04)
    for i in range(3):
        box("RugTrim", (-0.4, -1.5 + i * 0.8, 0.09), (3.1, 0.08, 0.02), rugt, bevel=0.01)

    # shelf with books
    box("Shelf", (-2.6, 2.34, 2.55), (1.9, 0.32, 0.10), beam, bevel=0.02)
    for i in range(7):
        book = make_mat("Book", [(0.55, 0.14, 0.12), (0.12, 0.35, 0.48), (0.62, 0.48, 0.12),
                                 (0.20, 0.45, 0.25), (0.42, 0.20, 0.45)][i % 5], roughness=0.7)
        box("Book", (-3.3 + i * 0.22, 2.34, 2.72), (0.10, 0.24, 0.32), book, bevel=0.012)

    # small framed picture
    frame = make_mat("Frame", (0.55, 0.38, 0.16), roughness=0.6)
    art = make_mat("Art", (0.20, 0.48, 0.52), roughness=0.7)
    box("PictureFrame", (0.1, 2.34, 2.55), (0.95, 0.08, 0.75), frame, bevel=0.03)
    box("PictureArt", (0.1, 2.29, 2.55), (0.78, 0.03, 0.58), art, bevel=0.02)

    bpy.ops.object.camera_add(location=(0, -8.2, 2.6))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.ortho_scale = 7.2
    look_at(cam, (0, 0.5, 1.35))
    bpy.context.scene.camera = cam
    render_to(out_path, 1200, 900, transparent=False, samples=32, background=(0.025, 0.05, 0.06))


# ─────────────────────────────────────────────────────────────
# Icons
# ─────────────────────────────────────────────────────────────

def icon_scene(out_path, maskable=False):
    clear_scene()
    setup_render(512, 512, transparent=False, samples=32, background=(0.055, 0.23, 0.30))
    add_light("Key", (-2.5, -4.0, 4.5), 900, (1.0, 0.82, 0.60), 4.0)
    add_light("Fill", (3.0, -2.0, 2.0), 400, (0.50, 0.78, 1.0), 4.0)
    add_light("Rim", (1.0, 3.0, 3.5), 700, (1.0, 0.60, 0.30), 3.0)

    # background disc
    bg = make_mat("IconBg", (0.045, 0.22, 0.30), roughness=0.7)
    gold = make_mat("Gold", (0.95, 0.68, 0.20), roughness=0.28, metallic=0.5)
    cream = make_mat("Cream", (0.94, 0.88, 0.72), roughness=0.5)
    teal = make_mat("Teal", (0.12, 0.52, 0.60), roughness=0.4)
    white = make_mat("Eye", (0.98, 0.96, 0.88), roughness=0.2)
    black = make_mat("Pupil", (0.02, 0.03, 0.04), roughness=0.15)

    # circular ripple rings
    for i, r in enumerate((1.55, 1.25, 0.98)):
        torus("Ripple", (0, 0.25, 0.10 + i * 0.01), r, 0.025 + i * 0.006, teal,
              rot=(math.pi / 2, 0, 0), major_segments=48, minor_segments=6)

    # stylized fish (side view, facing right)
    body = sphere("FishBody", (0.05, -0.15, 1.35), (1.05, 0.34, 0.55), gold, segments=28, rings=14)
    for s in (-1, 1):
        sphere("EyeWhite", (0.50, s * 0.36, 1.55), (0.17, 0.06, 0.17), white, segments=16, rings=8)
        sphere("Pupil", (0.52, s * 0.405, 1.56), (0.080, 0.03, 0.080), black, segments=12, rings=6)
    # tail
    flat_shape("IconTail", [(-0.85, 1.35), (-1.45, 0.75), (-1.30, 1.35), (-1.45, 1.95)], 0.10, gold)
    # dorsal
    flat_shape("IconDorsal", [(-0.25, 1.75), (0.10, 2.25), (0.42, 1.78)], 0.08, gold)
    # pect fin
    flat_shape("IconFin", [(-0.05, 1.30), (-0.05, 1.05), (0.35, 1.20)], 0.06, cream)
    # rod
    tube("IconRod", [(1.30, 0.05, 0.45), (1.05, 0.02, 1.75), (0.75, 0.0, 3.05)],
         0.045, cream, resolution=10, bevel_resolution=3)
    tube("IconLine", [(0.75, 0.0, 3.05), (0.55, 0.0, 2.35), (0.35, 0.0, 1.85)],
         0.012, white, resolution=6, bevel_resolution=2)
    torus("IconHook", (0.35, 0.0, 1.67), 0.12, 0.022, cream,
          rot=(0, math.pi / 2, 0), major_segments=18, minor_segments=5)

    bpy.ops.object.camera_add(location=(0, -10.0, 1.55))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.ortho_scale = 5.3 if maskable else 4.0
    look_at(cam, (0, 0, 1.55))
    bpy.context.scene.camera = cam
    render_to(out_path, 512, 512, transparent=False, samples=32, background=(0.055, 0.23, 0.30))


# ─────────────────────────────────────────────────────────────
# Asset list + main
# ─────────────────────────────────────────────────────────────

def load_fish():
    script = (
        "import fs from 'node:fs';"
        "import('./games/ripple-cove-pwa/fish-rules.js').then(m=>{"
        "const out=m.FISH.map(f=>({id:f.id,em:f.em,loc:f.loc,r:f.r,w:f.w,legend:!!f.legend,glow:f.glow||null}));"
        "fs.writeFileSync('/tmp/ripple-fish.json', JSON.stringify(out));"
        "});"
    )
    subprocess.run(["node", "--input-type=module", "-e", script], cwd=ROOT, check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with open("/tmp/ripple-fish.json", "r", encoding="utf-8") as fh:
        return json.load(fh)


def write_asset_list():
    paths = []
    for folder, prefix in ((FISH_DIR, "assets/generated/fish"),
                           (ITEM_DIR, "assets/generated/items"),
                           (SCENE_DIR, "assets/generated/scenes")):
        for name in sorted(os.listdir(folder)):
            if name.endswith(".webp"):
                paths.append(f"./{prefix}/{name}")
    paths += [
        "./index.html", "./styles.css", "./game.js", "./fish-rules.js", "./art.js",
        "./manifest.json", "./asset-list.js",
        "./icons/icon-192.png", "./icons/icon-512.png",
        "./icons/icon-maskable.png", "./icons/icon-180.png",
    ]
    body = "// Generated by tools/blender/ripple_cove_assets.py\n"
    body += "self.RIPPLE_ASSETS = " + json.dumps(paths, indent=2) + ";\n"
    with open(os.path.join(GAME, "asset-list.js"), "w", encoding="utf-8") as fh:
        fh.write(body)
    print("[ripple] wrote asset-list.js", len(paths), "entries")


def main():
    args = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else ["all"]
    mode = args[0] if args else "all"
    if mode in ("all", "fish"):
        fish = load_fish()
        for f in fish:
            make_fish(f, os.path.join(FISH_DIR, f["id"] + ".webp"))
    if mode in ("all", "items"):
        for name, builder in ITEM_BUILDERS.items():
            render_item(name, builder)
    if mode in ("all", "scenes"):
        for loc in ("river", "lake", "sea", "ocean"):
            shore_scene(loc, os.path.join(SCENE_DIR, "shore-" + loc + ".webp"))
            foreground_scene(loc, os.path.join(SCENE_DIR, "foreground-" + loc + ".webp"))
        cabin_scene(os.path.join(SCENE_DIR, "cabin-interior.webp"))
    if mode in ("all", "icons"):
        icon_scene(os.path.join(ICON_DIR, "icon-512.png"), maskable=False)
        icon_scene(os.path.join(ICON_DIR, "icon-maskable.png"), maskable=True)
        # 192 and Apple touch are resized from the 512 master with sips.
        subprocess.run(["sips", "-z", "192", "192", os.path.join(ICON_DIR, "icon-512.png"),
                        "--out", os.path.join(ICON_DIR, "icon-192.png")], check=True,
                       stdout=subprocess.DEVNULL)
        subprocess.run(["sips", "-z", "180", "180", os.path.join(ICON_DIR, "icon-512.png"),
                        "--out", os.path.join(ICON_DIR, "icon-180.png")], check=True,
                       stdout=subprocess.DEVNULL)
    write_asset_list()
    print("[ripple] done")


if __name__ == "__main__":
    main()
