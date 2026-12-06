#!/usr/bin/env python3
"""Orto Magico — Blender asset bakery.

Renders the garden's visual identity:
  - 17 plant icons (transparent WebP, used in the garden, album and seed picker)
  - 4 seasonal backdrops (spring / summer / autumn / winter)
  - 6 story portraits (fata, gnomo, gufo, serra, bruma, cuore)
  - PWA icons (512 / 192 PNG)

Usage:
  Blender -b --factory-startup --python tools/blender/orto_magico_assets.py -- plants
  Blender -b --factory-startup --python tools/blender/orto_magico_assets.py -- plants lettuce rose
  Blender -b --factory-startup --python tools/blender/orto_magico_assets.py -- scenes
  Blender -b --factory-startup --python tools/blender/orto_magico_assets.py -- spirits
  Blender -b --factory-startup --python tools/blender/orto_magico_assets.py -- icons
  Blender -b --factory-startup --python tools/blender/orto_magico_assets.py -- all
"""

import bpy
import math
import os
import random
import sys
from mathutils import Euler, Matrix, Vector

TAU = math.pi * 2
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "orto-magico")
GEN = os.path.join(GAME, "assets", "generated")
PLANT_DIR = os.path.join(GEN, "plants")
SCENE_DIR = os.path.join(GEN, "scenes")
SPIRIT_DIR = os.path.join(GEN, "spirits")
ICON_DIR = os.path.join(GAME, "icons")
for folder in (PLANT_DIR, SCENE_DIR, SPIRIT_DIR, ICON_DIR):
    os.makedirs(folder, exist_ok=True)

random.seed(20261206)


# ─────────────────────────────────────────────────────────────────────────────
# generic helpers
# ─────────────────────────────────────────────────────────────────────────────

def srgb(value):
    value = value.lstrip("#")
    channels = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)


def rgba(value, alpha=1.0):
    return (*srgb(value), alpha)


def material(name, color, rough=0.55, metallic=0.0, emission=None, emission_strength=0.0,
             alpha=1.0, subsurface=0.0):
    node = bpy.data.materials.new(name)
    node.use_nodes = True
    bsdf = next(n for n in node.node_tree.nodes if n.type == "BSDF_PRINCIPLED")

    def put(key, value):
        socket = bsdf.inputs.get(key)
        if socket is not None:
            socket.default_value = value

    put("Base Color", rgba(color, 1.0))
    put("Roughness", rough)
    put("Metallic", metallic)
    put("Alpha", alpha)
    put("Subsurface Weight", subsurface)
    if emission:
        put("Emission Color", rgba(emission, 1.0))
        put("Emission Strength", emission_strength)
    if alpha < 1.0:
        for attribute, value in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(node, attribute, value)
            except Exception:
                pass
    node.use_backface_culling = False
    return node


def assign(obj, mat):
    obj.data.materials.append(mat)
    return obj


def smooth(obj):
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def select_only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def xform(loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    return (Matrix.Translation(Vector(loc))
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((*scale, 1.0)))


def finish(obj, mat_obj, matrix=None, shade=True):
    if matrix is not None:
        obj.matrix_world = matrix
        select_only(obj)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if mat_obj:
        assign(obj, mat_obj)
    if shade:
        smooth(obj)
    return obj


def sphere(name, matrix, mat_obj, segments=28, rings=14, shade=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat_obj, matrix, shade)


def ico(name, matrix, mat_obj, subdivisions=2, shade=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1.0)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat_obj, matrix, shade)


def cylinder(name, matrix, mat_obj, vertices=24, shade=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=1.0, depth=1.0)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat_obj, matrix, shade)


def cone(name, matrix, mat_obj, radius_top=0.0, radius_bottom=1.0, vertices=24, shade=True):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius_bottom, radius2=radius_top, depth=1.0)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat_obj, matrix, shade)


def torus(name, matrix, mat_obj, major=1.0, minor=0.1, major_segments=32, minor_segments=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments, minor_segments=minor_segments)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat_obj, matrix, True)


def mesh_object(name, verts, faces, mat_obj, matrix=None, shade=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if matrix is not None:
        obj.matrix_world = matrix
        select_only(obj)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if mat_obj:
        assign(obj, mat_obj)
    if shade:
        smooth(obj)
    return obj


def bevel(obj, width=0.03, segments=2):
    modifier = obj.modifiers.new("bevel", "BEVEL")
    modifier.width = width
    modifier.segments = segments
    return obj


def cube(name, matrix, mat_obj, bevel_width=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    obj = bpy.context.object
    obj.name = name
    finish(obj, mat_obj, matrix, shade=False)
    if bevel_width:
        bevel(obj, bevel_width, 2)
    return obj


# ── leaves, petals, flowers ──────────────────────────────────────────────────

def leaf_geometry(length, width, curl=0.3, fold=0.22, segments=12):
    verts, faces, rows = [], [], []
    for i in range(segments + 1):
        t = i / segments
        profile = math.sin(math.pi * t) ** 0.7
        half = max(0.001, width * 0.5 * profile)
        z_center = curl * length * 0.22 * math.sin(math.pi * t)
        row = []
        for side in (-1, 0, 1):
            y = half * side
            z = z_center + (fold * half if side else 0.0)
            row.append(len(verts))
            verts.append((t * length, y, z))
        rows.append(row)
    for i in range(segments):
        a, b = rows[i], rows[i + 1]
        faces.append((a[1], a[0], b[0], b[1]))
        faces.append((a[0], a[2], b[2], b[0]))
    return verts, faces


def add_leaf(name, base, yaw, pitch, length, width, mat_obj, curl=0.3, fold=0.22, roll=0.0):
    verts, faces = leaf_geometry(length, width, curl, fold)
    rotation = (Matrix.Rotation(yaw, 3, "Z")
                @ Matrix.Rotation(-pitch, 3, "Y")
                @ Matrix.Rotation(roll, 3, "X")).to_4x4()
    matrix = Matrix.Translation(Vector(base)) @ rotation
    return mesh_object(name, verts, faces, mat_obj, matrix)


def add_petal(center, normal, angle, length, width, mat_obj, offset=0.0, cup=0.45):
    verts, faces = leaf_geometry(length, width, curl=cup, fold=0.3)
    align = Vector((0, 0, 1)).rotation_difference(Vector(normal).normalized()).to_matrix().to_4x4()
    place = Matrix.Rotation(angle, 4, "Z") @ Matrix.Translation((offset, 0, 0))
    matrix = Matrix.Translation(Vector(center)) @ align @ place
    return mesh_object("petal", verts, faces, mat_obj, matrix)


def add_flower(center, normal, rings, petal_materials, center_material, center_radius, spin=0.0):
    normal = Vector(normal).normalized()
    for index, ring in enumerate(rings):
        count, length, width, offset, angle_offset = ring
        for i in range(count):
            angle = TAU * i / count + angle_offset + spin + index * 0.13
            add_petal(center, normal, angle, length, width,
                      petal_materials[index % len(petal_materials)], offset)
    align = Vector((0, 0, 1)).rotation_difference(normal).to_matrix().to_4x4()
    disc = (Matrix.Translation(Vector(center)) @ align
            @ Matrix.Diagonal((center_radius, center_radius, center_radius * 0.45, 1.0)))
    sphere("flower center", disc, center_material, 24, 10)
    return normal


def star_geometry(outer=1.0, inner=0.45, points=5, depth=0.22):
    verts, faces = [], []
    ring = []
    for i in range(points * 2):
        angle = math.pi / 2 + TAU * i / (points * 2)
        radius = outer if i % 2 == 0 else inner
        ring.append((math.cos(angle) * radius, math.sin(angle) * radius))
    front = [len(verts) + i for i in range(len(ring))]
    for x, y in ring:
        verts.append((x, y, depth * 0.5))
    back = [len(verts) + i for i in range(len(ring))]
    for x, y in ring:
        verts.append((x, y, -depth * 0.5))
    center_front = len(verts)
    verts.append((0, 0, depth * 0.8))
    center_back = len(verts)
    verts.append((0, 0, -depth * 0.8))
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        faces.append((center_front, front[i], front[j]))
        faces.append((center_back, back[j], back[i]))
        faces.append((front[i], back[i], back[j], front[j]))
    return verts, faces


def add_tube(name, points, radius, mat_obj, taper=0.55, resolution=8):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = resolution
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for index, point in enumerate(points):
        spline.points[index].co = (*point, 1.0)
        spline.points[index].radius = max(0.05, 1.0 - (taper * index / max(1, len(points) - 1)))
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    assign(obj, mat_obj)
    return obj


def add_sparkle(name, location, color, size=0.055, strength=5.0):
    star = material(name + " mat", color, rough=0.3, emission=color, emission_strength=strength)
    return sphere(name, xform(location, (size, size, size)), star, 12, 8)


# ─────────────────────────────────────────────────────────────────────────────
# render setup
# ─────────────────────────────────────────────────────────────────────────────

def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.curves, bpy.data.materials,
                       bpy.data.lights, bpy.data.cameras, bpy.data.images):
        for block in list(collection):
            try:
                if block.users == 0:
                    collection.remove(block)
            except Exception:
                pass


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_render(width, height, transparent=True, samples=48, background=(0.02, 0.05, 0.04),
                 view_transform="AgX"):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.quality = 92
    scene.render.fps = 24
    try:
        scene.eevee.taa_render_samples = samples
    except Exception:
        pass
    try:
        scene.eevee.use_raytracing = True
    except Exception:
        pass
    try:
        scene.eevee.bokeh_max_size = 60
    except Exception:
        pass
    try:
        if view_transform == "Standard":
            scene.view_settings.view_transform = "Standard"
            scene.view_settings.look = "None"
            scene.view_settings.exposure = 0.0
        else:
            scene.view_settings.view_transform = "AgX"
            scene.view_settings.look = "AgX - Punchy"
            scene.view_settings.exposure = 0.22
    except Exception:
        pass
    try:
        scene.compositing_node_group = None
        scene.use_nodes = False
    except Exception:
        pass

    world = bpy.data.worlds.get("OrtoWorld") or bpy.data.worlds.new("OrtoWorld")
    world.use_nodes = True
    bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
    if bg:
        bg.inputs[0].default_value = (*background, 1.0)
        bg.inputs[1].default_value = 0.55 if transparent else 0.45
    scene.world = world
    return scene


def render_to(path, width, height, transparent=True, samples=48, background=(0.02, 0.05, 0.04),
              view_transform="AgX"):
    scene = setup_render(width, height, transparent, samples, background, view_transform)
    is_png = path.lower().endswith(".png")
    scene.render.image_settings.file_format = "PNG" if is_png else "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    if is_png:
        scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("[orto] wrote", path)


# ─────────────────────────────────────────────────────────────────────────────
# plant builders
# ─────────────────────────────────────────────────────────────────────────────

def soil(radius=0.74, color="#4a3624"):
    earth = material("soil", color, 0.95)
    pebble = material("pebble", "#7c6549", 0.9)
    moss = material("soil moss", "#4f7a3c", 0.9)
    sphere("soil mound", xform((0, 0, -0.2), (radius, radius * 0.9, 0.3)), earth, 48, 24)
    for i in range(12):
        angle = TAU * i / 12 + 0.3
        distance = radius * (0.6 + random.random() * 0.28)
        sphere("pebble", xform((math.cos(angle) * distance, math.sin(angle) * distance,
                                0.04 + random.random() * 0.03),
                               (0.03, 0.024, 0.016)), pebble, 12, 8)
    for i in range(7):
        angle = TAU * i / 7 + 1.1
        distance = radius * (0.86 + random.random() * 0.06)
        add_leaf("moss tuft", (math.cos(angle) * distance, math.sin(angle) * distance, 0.05),
                 angle, 0.95, 0.1, 0.035, moss, curl=0.2, fold=0.05)


def pot(top_radius=0.38, height=0.5, color="#c96f45"):
    clay = material("pot", color, 0.72)
    dark = material("pot rim", "#a2542f", 0.72)
    shape = cone("pot", xform((0, 0, height * 0.5), (top_radius, top_radius, height)), clay,
                 radius_top=0.82, vertices=28)
    torus("pot rim", xform((0, 0, height)), dark, top_radius, 0.032)
    soil(top_radius * 0.86)
    return shape


def build_rosette(spec):
    colors = spec["colors"]
    soil()
    mats = [material("rosette %d" % i, color, 0.82, subsurface=0.02) for i, color in enumerate(colors)]
    rings = [(10, 0.62, 0.30, 0.00, 0.10), (9, 0.52, 0.29, 0.05, 0.38),
             (7, 0.41, 0.26, 0.09, 0.72), (5, 0.28, 0.21, 0.12, 1.05)]
    for ring, (count, length, width, z, pitch) in enumerate(rings):
        for index in range(count):
            yaw = TAU * index / count + ring * 0.42
            add_leaf("leaf", (0, 0, z), yaw, pitch, length, width,
                     mats[(ring + index) % len(mats)], curl=0.5, fold=0.3,
                     roll=0.16 * math.sin(index * 2.3))
    sphere("heart", xform((0, 0, 0.2), (0.1, 0.1, 0.08)), mats[2], 16, 8)


def build_carrot(spec):
    colors = spec["colors"]
    soil()
    root = material("carrot root", colors[0], 0.42, subsurface=0.12)
    cap = material("carrot shoulder", colors[1], 0.5, subsurface=0.1)
    green = material("carrot green", colors[2], 0.55)
    cone("carrot", xform((0.04, 0, 0.24), (0.23, 0.23, 0.66), rot=(0.05, 0, 0.1)),
         root, radius_top=0.82, radius_bottom=0.06, vertices=28)
    sphere("carrot shoulder", xform((0.03, 0, 0.55), (0.185, 0.185, 0.1)), cap, 28, 12)
    for i in range(7):
        yaw = TAU * i / 7 + 0.2
        points = []
        for step in range(5):
            t = step / 4
            points.append((math.cos(yaw) * t * 0.3 + math.sin(t * 3) * 0.03,
                           math.sin(yaw) * t * 0.3,
                           0.58 + t * 0.5 - t * t * 0.1))
        add_tube("frond", points, 0.012, green, taper=0.4)
        for leaf in range(4):
            t = 0.25 + leaf * 0.2
            add_leaf("frond leaf", points[min(4, int(t * 5))], yaw + (leaf - 1.5) * 0.4,
                     0.8 - leaf * 0.1, 0.16, 0.045, green, curl=0.4, fold=0.1)


def build_berries(spec):
    colors = spec["colors"]
    soil()
    green = material("berry leaf", colors[0], 0.55)
    berry = material("strawberry", colors[1], 0.35, subsurface=0.22)
    seed = material("strawberry seed", colors[2], 0.6)
    for i in range(9):
        yaw = TAU * i / 9
        add_leaf("berry leaf", (0, 0, 0.04), yaw, 0.22 + (i % 3) * 0.12, 0.36, 0.2, green,
                 curl=0.55, fold=0.35)
    for i, (x, y, z, size) in enumerate([(-0.16, -0.04, 0.26, 0.17), (0.18, 0.02, 0.3, 0.2),
                                        (0.02, 0.2, 0.34, 0.15)]):
        sphere("strawberry", xform((x, y, z), (size, size, size * 1.18)), berry, 24, 12)
        cone("strawberry tip", xform((x, y, z - size * 1.02), (size * 0.5, size * 0.5, size * 0.7)),
             berry, radius_top=0.05, vertices=16)
        for k in range(6):
            angle = TAU * k / 6 + i
            sphere("seed", xform((x + math.cos(angle) * size * 0.8, y + math.sin(angle) * size * 0.8,
                                  z + 0.01), (0.012, 0.012, 0.018)), seed, 8, 6)
        for k in range(5):
            add_leaf("calyx", (x, y, z + size * 0.92), TAU * k / 5, 0.6, 0.12, 0.05, green,
                     curl=0.3, fold=0.2)
    for i, (x, y, z) in enumerate([(-0.3, 0.18, 0.2), (0.28, -0.2, 0.24)]):
        add_flower((x, y, z), (0.2, -0.5, 0.8), [(5, 0.09, 0.055, 0.01, i)],
                   [material("berry flower", "#fff7e0", 0.4)], material("pollen", "#ffd166", 0.5), 0.026)


def build_tomato(spec):
    colors = spec["colors"]
    soil()
    stem = material("tomato stem", colors[0], 0.6)
    leaf = material("tomato leaf", colors[1], 0.55)
    fruit = material("tomato", colors[2], 0.32, subsurface=0.2)
    wood = material("stake", "#8a6a45", 0.85)
    cylinder("stake", xform((0.16, 0.08, 0.6), (0.025, 0.025, 1.1)), wood, 8)
    add_tube("stem", [(0, 0, 0.05), (0.03, 0, 0.4), (-0.02, 0, 0.75), (0.02, 0, 1.05)], 0.028, stem)
    for i in range(5):
        yaw = TAU * i / 5 + 0.3
        z = 0.25 + i * 0.16
        add_leaf("tomato leaf", (0, 0, z), yaw, 0.5 + 0.15 * (i % 2), 0.28, 0.19, leaf,
                 curl=0.5, fold=0.4)
    for i, (x, y, z) in enumerate([(-0.22, -0.06, 0.45), (0.24, 0.06, 0.6), (-0.12, 0.18, 0.78)]):
        sphere("tomato", xform((x, y, z), (0.16, 0.16, 0.14)), fruit, 26, 12)
        for k in range(5):
            add_leaf("tomato calyx", (x, y, z + 0.12), TAU * k / 5 + i, 0.5, 0.08, 0.035, leaf,
                     curl=0.3, fold=0.2)
        add_tube("tomato vine", [(0.02, 0.02, z + 0.08), (x * 0.7, y * 0.7, z + 0.05), (x, y, z)], 0.012, stem)


def build_sunflower(spec):
    colors = spec["colors"]
    soil()
    stem = material("sunflower stem", colors[0], 0.6)
    leaf = material("sunflower leaf", colors[1], 0.55)
    petal = material("sunflower petal", colors[2], 0.42, emission=colors[2], emission_strength=0.15)
    disc = material("sunflower disc", colors[3], 0.8)
    points = [(0, 0, 0.05), (0.05, 0, 0.55), (-0.03, 0, 1.0), (0.02, 0.03, 1.4)]
    add_tube("sunflower stem", points, 0.032, stem, taper=0.25)
    for i, (z, yaw) in enumerate([(0.45, 0.4), (0.8, 3.2), (1.05, 5.2)]):
        add_leaf("sunflower leaf", (0, 0, z), yaw, 0.45, 0.44, 0.3, leaf, curl=0.55, fold=0.4)
    head = Vector((0.02, 0.05, 1.47))
    normal = Vector((0.05, -0.82, 0.55)).normalized()
    add_flower(head, normal, [(17, 0.34, 0.11, 0.16, 0.0), (17, 0.24, 0.085, 0.16, 0.09)],
               [petal, material("sunflower petal inner", colors[2], 0.45)], disc, 0.2, spin=0.2)
    for i in range(12):
        angle = TAU * i / 12
        point = head + normal * 0.09 + Vector((math.cos(angle) * 0.13, math.sin(angle) * 0.13, 0))
        sphere("seed dot", xform(point, (0.018, 0.018, 0.01)), disc, 8, 6)


def build_rose(spec, sparkle=False):
    colors = spec["colors"]
    soil(0.68)
    stem = material("rose stem", colors[0], 0.6)
    leaf = material("rose leaf", colors[1], 0.5)
    blooms = [material("rose petal %d" % i, c, 0.38, subsurface=0.18) for i, c in enumerate(colors[2:])]
    add_tube("rose stem", [(0, 0, 0.05), (0.04, 0.02, 0.5), (0.14, 0.05, 0.9), (0.18, 0.06, 1.06)],
             0.026, stem, taper=0.3)
    for i, (z, yaw) in enumerate([(0.35, 0.8), (0.6, 3.7), (0.82, 2.0)]):
        add_leaf("rose leaf", (0.04 * i, 0.02 * i, z), yaw, 0.4, 0.24, 0.16, leaf, curl=0.45, fold=0.35)
    for i in range(3):
        z = 0.3 + i * 0.2
        cone("thorn", xform((0.03 * i + 0.02, 0.02, z), (0.014, 0.014, 0.06), rot=(0, 0.9, 0)),
             stem, radius_top=0.01, vertices=8)
    bloom = Vector((0.18, 0.06, 1.08))
    normal = Vector((0.15, -0.55, 0.82)).normalized()
    add_flower(bloom, normal,
               [(7, 0.24, 0.17, 0.02, 0.0), (7, 0.2, 0.15, 0.01, 0.4), (6, 0.14, 0.12, 0.0, 0.8),
                (5, 0.09, 0.08, 0.0, 0.2)],
               blooms, blooms[0], 0.05, spin=0.3)
    add_flower((0.02, 0.14, 0.72), (0.2, -0.3, 0.9), [(5, 0.13, 0.1, 0.01, 0.2)],
               blooms[1:2], blooms[0], 0.03)
    if sparkle:
        for i, point in enumerate([(-0.4, -0.1, 1.1), (0.5, 0.1, 0.8), (-0.1, -0.3, 1.35),
                                   (0.3, -0.2, 1.3), (-0.45, 0.1, 0.6)]):
            add_sparkle("sparkle", point, ["#ffe066", "#ff9fc8", "#9be7ff", "#c9a6ff"][i % 4], 0.035)


def build_rainbowrose(spec):
    build_rose(spec, sparkle=True)


def build_mushroom(spec):
    colors = spec["colors"]
    soil()
    cap = material("mushroom cap", colors[0], 0.5, subsurface=0.1)
    spot = material("mushroom spot", colors[1], 0.45)
    stem = material("mushroom stem", colors[2], 0.7)
    for i, (x, y, z, size) in enumerate([(0, 0, 0.3, 0.3), (-0.34, 0.14, 0.22, 0.2),
                                        (0.3, -0.12, 0.18, 0.16)]):
        cylinder("mushroom stem", xform((x, y, z - size * 0.35), (size * 0.32, size * 0.32, size * 1.1)),
                 stem, 16)
        sphere("mushroom cap", xform((x, y, z + size * 0.42), (size, size, size * 0.62)), cap, 28, 14)
        for k in range(7):
            angle = TAU * k / 7 + i * 0.6
            theta = 0.45 + (k % 3) * 0.22
            spot_pos = (x + math.cos(angle) * size * math.sin(theta) * 0.95,
                        y + math.sin(angle) * size * math.sin(theta) * 0.95,
                        z + size * 0.42 + math.cos(theta) * size * 0.6)
            sphere("cap spot", xform(spot_pos, (size * 0.14, size * 0.14, size * 0.06)), spot, 10, 6)
    green = material("moss", colors[3], 0.7)
    for i in range(4):
        add_leaf("moss blade", (-0.45 + i * 0.05, 0.2, 0.03), TAU * i / 4, 0.9, 0.24, 0.045, green,
                 curl=0.3, fold=0.1)


def build_cactus(spec):
    colors = spec["colors"]
    pot(0.4, 0.46)
    green = material("cactus", colors[0], 0.6)
    light = material("cactus light", colors[1], 0.55)
    flower = material("cactus flower", colors[2], 0.4, subsurface=0.2)
    sphere("cactus body", xform((0, 0, 0.72), (0.17, 0.17, 0.34)), green, 28, 14)
    for side, height, bend in [(-1, 0.18, 0.14), (1, 0.24, 0.16)]:
        sphere("cactus arm", xform((side * 0.24, 0.02, 0.72 + height), (0.09, 0.09, 0.2),
                                   rot=(0, side * 0.5, 0)), green, 20, 10)
        sphere("cactus arm", xform((side * 0.33, 0.02, 0.86 + height), (0.08, 0.08, 0.17),
                                   rot=(0, side * 0.9, 0)), green, 20, 10)
        add_tube("cactus elbow", [(side * 0.16, 0.02, 0.7 + height), (side * 0.33, 0.02, 0.76 + height)],
                 0.07, green, taper=0.1)
    add_flower((0, 0, 1.04), (0.1, -0.4, 0.9), [(8, 0.1, 0.06, 0.01, 0.0), (5, 0.06, 0.045, 0.0, 0.3)],
               [flower, light], material("cactus pollen", "#ffe066", 0.5), 0.035)
    pebble = material("sand", "#e2c9a0", 0.9)
    for i in range(7):
        angle = TAU * i / 7
        sphere("sand grain", xform((math.cos(angle) * 0.3, math.sin(angle) * 0.3, 0.49),
                                   (0.035, 0.03, 0.022)), pebble, 8, 6)


def build_orchid(spec):
    colors = spec["colors"]
    pot(0.42, 0.46)
    leaf = material("orchid leaf", colors[0], 0.48)
    petal = material("orchid petal", colors[1], 0.35, subsurface=0.18)
    inner = material("orchid inner", colors[2], 0.35, subsurface=0.2)
    gold = material("orchid gold", colors[3], 0.5, emission=colors[3], emission_strength=0.25)
    for i in range(4):
        yaw = TAU * i / 4 + 0.4
        add_leaf("orchid leaf", (0, 0, 0.46), yaw, 0.25, 0.5, 0.22, leaf, curl=0.4, fold=0.3)
    arch = []
    for i in range(7):
        t = i / 6
        arch.append((0.1 + math.sin(t * 2.2) * 0.42, 0.02, 0.5 + t * 0.9 - t * t * 0.12))
    add_tube("orchid stem", arch, 0.016, leaf, taper=0.35)
    for i, (point, scale) in enumerate([(arch[3], 1.0), (arch[4], 0.95), (arch[5], 0.85), (arch[6], 0.7)]):
        center = Vector(point) + Vector((0.12, -0.04, 0.06))
        normal = Vector((0.45, -0.65, 0.55)).normalized()
        add_flower(center, normal,
                   [(5, 0.16 * scale, 0.12 * scale, 0.01, i * 0.25),
                    (5, 0.1 * scale, 0.08 * scale, 0.0, 0.5 + i * 0.2)],
                   [petal, inner], gold, 0.028 * scale)
    for i in range(2):
        sphere("orchid bud", xform((arch[5][0] + 0.1 + i * 0.08, arch[5][1] + 0.02,
                                    arch[5][2] + 0.12 + i * 0.06), (0.03, 0.03, 0.05)), inner, 12, 8)


def build_pepper(spec):
    colors = spec["colors"]
    soil()
    stem = material("pepper stem", colors[0], 0.6)
    leaf = material("pepper leaf", colors[1], 0.5)
    fruit = material("pepper fruit", colors[2], 0.32, subsurface=0.2)
    add_tube("pepper stem", [(0, 0, 0.05), (0.05, 0, 0.45), (-0.03, 0, 0.8), (0.02, 0, 1.0)],
             0.026, stem)
    for i in range(6):
        add_leaf("pepper leaf", (0, 0, 0.25 + i * 0.13), TAU * i / 6, 0.45, 0.3, 0.2, leaf,
                 curl=0.5, fold=0.4)
    for i, (x, y, z) in enumerate([(-0.22, 0.1, 0.5), (0.2, 0.14, 0.62), (-0.05, -0.2, 0.7),
                                   (0.28, -0.05, 0.45)]):
        points = [(0.02, 0, z + 0.1), (x * 0.6, y * 0.6, z + 0.04), (x, y, z - 0.12),
                  (x * 1.05, y * 1.05, z - 0.26)]
        add_tube("pepper", points, 0.055, fruit, taper=0.9)
        cone("pepper tip", xform((x * 1.05, y * 1.05, z - 0.28), (0.03, 0.03, 0.08)), fruit,
             radius_top=0.01, vertices=10)
        add_leaf("pepper calyx", (x * 0.6, y * 0.6, z + 0.06), i * 1.4, 1.2, 0.07, 0.03, stem,
                 curl=0.2, fold=0.1)


def build_pumpkin(spec):
    colors = spec["colors"]
    soil(0.95)
    orange = material("pumpkin", colors[0], 0.52)
    green = material("pumpkin stem", colors[1], 0.7)
    leaf = material("pumpkin leaf", colors[2], 0.55)
    body = sphere("pumpkin", xform((0, 0, 0.36), (0.56, 0.56, 0.36)), orange, 40, 20)
    for vertex in body.data.vertices:
        angle = math.atan2(vertex.co.y, vertex.co.x)
        factor = 1.0 + 0.055 * math.cos(10 * angle)
        vertex.co.x *= factor
        vertex.co.y *= factor
    body.data.update()
    for i in range(5):
        angle = TAU * i / 5
        add_tube("pumpkin stem", [(0, 0, 0.64), (math.cos(angle) * 0.06, math.sin(angle) * 0.06, 0.72),
                                  (math.cos(angle) * 0.1, math.sin(angle) * 0.1, 0.78)], 0.05, green)
    add_tube("tendril", [(0.28, 0.1, 0.6), (0.45, 0.18, 0.68), (0.42, 0.3, 0.78),
                         (0.3, 0.28, 0.84)], 0.012, green)
    for i, (x, y, yaw) in enumerate([(-0.44, -0.06, 2.4), (0.4, 0.18, 5.4)]):
        add_leaf("pumpkin leaf", (x, y, 0.08), yaw, 0.3, 0.34, 0.26, leaf, curl=0.4, fold=0.35)
    sphere("small pumpkin", xform((0.34, -0.3, 0.22), (0.2, 0.2, 0.15)), orange, 24, 12)


def build_wheat(spec):
    colors = spec["colors"]
    soil(0.95)
    stem = material("wheat stem", colors[0], 0.65)
    grain = material("wheat grain", colors[1], 0.5, emission=colors[1], emission_strength=0.12)
    for stalk in range(9):
        angle = TAU * stalk / 9
        radius = 0.06 + (stalk % 3) * 0.07
        base = (math.cos(angle) * radius, math.sin(angle) * radius, 0.06)
        top = (base[0] + math.cos(angle) * 0.1, base[1] + math.sin(angle) * 0.1, 1.0 + (stalk % 4) * 0.08)
        mid = ((base[0] + top[0]) * 0.5 - 0.03, (base[1] + top[1]) * 0.5, 0.55)
        add_tube("wheat stalk", [base, mid, top], 0.012, stem, taper=0.3)
        for k in range(7):
            t = k / 8
            position = (top[0] - math.cos(angle) * 0.02,
                        top[1] - math.sin(angle) * 0.02,
                        top[2] + 0.02 + t * 0.24)
            sphere("wheat grain", xform(position, (0.026, 0.026, 0.04),
                                        rot=(math.sin(k + stalk) * 0.2, 0, angle)), grain, 10, 6)
    for i in range(3):
        yaw = TAU * i / 3 + 0.6
        add_leaf("wheat blade", (0, 0, 0.06), yaw, 0.9, 0.9, 0.05, stem, curl=0.35, fold=0.05)


def build_holly(spec):
    colors = spec["colors"]
    soil(0.95)
    leaf = material("holly leaf", colors[0], 0.42)
    berry = material("holly berry", colors[1], 0.3, subsurface=0.2)
    wood = material("holly branch", colors[2], 0.8)
    add_tube("holly branch", [(-0.55, 0, 0.12), (-0.2, 0, 0.42), (0.12, 0.02, 0.62),
                              (0.4, 0.02, 0.9)], 0.028, wood)
    spots = [(-0.4, -0.05, 0.38, 2.6), (-0.25, 0.06, 0.55, 0.8), (-0.08, -0.04, 0.5, 3.9),
             (0.08, 0.05, 0.66, 1.6), (0.24, -0.03, 0.74, 4.6), (0.34, 0.05, 0.86, 2.1),
             (-0.05, 0.12, 0.3, 5.2)]
    for x, y, z, yaw in spots:
        add_leaf("holly leaf", (x, y, z), yaw, 0.55, 0.24, 0.16, leaf, curl=0.35, fold=0.5)
    for i, (x, y, z, size) in enumerate([(0.02, 0.14, 0.72, 0.085), (-0.12, 0.16, 0.62, 0.075),
                                         (0.12, 0.12, 0.82, 0.07), (-0.02, 0.18, 0.86, 0.062),
                                         (0.22, 0.14, 0.68, 0.058)]):
        sphere("holly berry", xform((x, y, z), (size, size, size)), berry, 20, 12)


def build_moonflower(spec):
    colors = spec["colors"]
    soil(0.9, color=colors[3])
    stem = material("moon stem", colors[0], 0.6)
    leaf = material("moon leaf", colors[1], 0.5)
    glow = material("moon petal", colors[2], 0.32, emission=colors[2], emission_strength=0.4)
    gold = material("moon heart", "#ffe9a8", 0.4, emission="#ffdf80", emission_strength=0.8)
    add_tube("moon vine", [(0, 0, 0.05), (-0.05, 0.02, 0.4), (0.12, 0.05, 0.7),
                           (0.05, 0.02, 0.95)], 0.022, stem)
    for i, (z, yaw) in enumerate([(0.3, 0.6), (0.55, 3.2), (0.82, 1.7)]):
        add_leaf("moon leaf", (0.03 * i, 0.02 * i, z), yaw, 0.35, 0.3, 0.22, leaf, curl=0.4, fold=0.3)
    flowers = [((0.04, 0.03, 1.0), (0.05, -0.4, 0.9)), ((-0.24, 0.12, 0.78), (-0.3, -0.5, 0.7)),
               (0.3, 0.1, 0.86, 0.9)]
    for i, centre in enumerate([(0.04, 0.03, 1.02), (-0.26, 0.12, 0.8), (0.3, 0.1, 0.9)]):
        normal = Vector((centre[0] * 1.2, -0.5, 0.8)).normalized()
        cone("trumpet", xform(centre, (0.14, 0.14, 0.2)), glow, radius_top=0.75, vertices=20)
        add_flower(centre, normal, [(8, 0.2, 0.13, 0.02, 0.0), (6, 0.12, 0.09, 0.0, 0.25)],
                   [glow], gold, 0.045)
        add_sparkle("moon mote", (centre[0] + 0.18, centre[1] - 0.1, centre[2] + 0.16),
                    "#d9f7ff", 0.025, 4.0)
    for point in [(-0.45, -0.12, 1.1), (0.42, -0.1, 0.7), (-0.2, -0.24, 1.3)]:
        add_sparkle("moon sparkle", point, "#eafcff", 0.02, 5.0)


def build_starfruit(spec):
    colors = spec["colors"]
    soil(0.92)
    wood = material("star trunk", colors[0], 0.8)
    leaf = material("star leaf", colors[1], 0.45)
    fruit = material("star fruit", colors[2], 0.3, emission=colors[2], emission_strength=0.35)
    add_tube("star trunk", [(-0.1, 0, 0.05), (0.0, 0, 0.5), (0.12, 0.02, 0.85)], 0.05, wood, taper=0.5)
    for i in range(4):
        yaw = TAU * i / 4 + 0.4
        add_leaf("star leaf", (0.05, 0, 0.45 + i * 0.13), yaw, 0.6, 0.3, 0.18, leaf,
                 curl=0.5, fold=0.35)
    for i, (x, y, z, scale) in enumerate([(0.28, 0.06, 0.9, 0.2), (-0.24, 0.1, 0.75, 0.16),
                                         (0.1, 0.18, 1.02, 0.13)]):
        verts, faces = star_geometry(scale, scale * 0.42, 5, 0.1)
        mesh_object("star fruit", verts, faces, fruit,
                    Matrix.Translation(Vector((x, y, z))) @ Euler((0.4, 0.2, i), "XYZ").to_matrix().to_4x4())
    for point in [(-0.4, -0.15, 1.05), (0.44, -0.05, 0.65), (0.18, -0.2, 1.2)]:
        add_sparkle("star sparkle", point, "#ffe066", 0.028, 5.0)


PLANT_SPECS = {
    "lettuce": dict(build=build_rosette, frame=1.05, target=0.42,
                    colors=["#79c94f", "#a7e26a", "#4c9e3d", "#c7ee9a"]),
    "lettuce2": dict(build=build_rosette, frame=1.05, target=0.42,
                     colors=["#b23a4a", "#d95666", "#7e2b3c", "#e07a88"]),
    "carrot": dict(build=build_carrot, frame=1.28, target=0.62,
                   colors=["#f07f2a", "#f9a24c", "#5fa843"]),
    "strawberry": dict(build=build_berries, frame=1.05, target=0.35,
                       colors=["#4f9e46", "#e63946", "#ffe066"]),
    "tomato": dict(build=build_tomato, frame=1.35, target=0.55,
                   colors=["#4f8a3d", "#5fa94a", "#e63b2e"]),
    "sunflower": dict(build=build_sunflower, frame=1.95, target=0.9,
                      colors=["#4f8a3d", "#5fa94a", "#ffd23f", "#6b4a2a"]),
    "rose": dict(build=build_rose, frame=1.35, target=0.62,
                 colors=["#3f7a3a", "#4f9147", "#e0475d", "#f06a7c", "#b52e48"]),
    "rainbowrose": dict(build=build_rainbowrose, frame=1.35, target=0.62,
                        colors=["#3f7a3a", "#4f9147", "#ff6fa5", "#ffd166", "#6fe3ff", "#c9a6ff"]),
    "mushroom": dict(build=build_mushroom, frame=1.0, target=0.32,
                     colors=["#d6453f", "#fff3df", "#f2dfc0", "#5c9e46"]),
    "cactus": dict(build=build_cactus, frame=1.25, target=0.55,
                   colors=["#3f9e64", "#6fc98a", "#ff7fae"]),
    "orchid": dict(build=build_orchid, frame=1.5, target=0.75,
                   colors=["#3f7a4a", "#f6e7f2", "#c05a9e", "#ffd166"]),
    "pepper": dict(build=build_pepper, frame=1.25, target=0.55,
                   colors=["#4f8a3d", "#5fa94a", "#e63329"]),
    "pumpkin": dict(build=build_pumpkin, frame=1.2, target=0.36,
                    colors=["#ee7f2c", "#7c9a3f", "#5c9e46"]),
    "wheat": dict(build=build_wheat, frame=1.55, target=0.75,
                  colors=["#c9a24a", "#f0c75e"]),
    "holly": dict(build=build_holly, frame=1.3, target=0.5,
                  colors=["#2f6b45", "#d93b3b", "#7a5a3a"]),
    "moonflower": dict(build=build_moonflower, frame=1.35, target=0.6,
                       colors=["#5f8f7a", "#4f8a6a", "#d7ecff", "#20382f"]),
    "starfruit": dict(build=build_starfruit, frame=1.35, target=0.55,
                      colors=["#7a5a3a", "#4f9147", "#ffe066"]),
}


def plant_lights():
    key = bpy.data.lights.new("key", "AREA")
    key.energy = 320
    key.size = 4.0
    key.color = (1.0, 0.9, 0.72)
    obj = bpy.data.objects.new("key", key)
    bpy.context.collection.objects.link(obj)
    obj.location = (3.2, -2.6, 4.2)
    look_at(obj, (0, 0, 0.5))

    fill = bpy.data.lights.new("fill", "AREA")
    fill.energy = 130
    fill.size = 5.0
    fill.color = (0.6, 0.9, 1.0)
    obj = bpy.data.objects.new("fill", fill)
    bpy.context.collection.objects.link(obj)
    obj.location = (-3.6, -2.0, 2.4)
    look_at(obj, (0, 0, 0.5))

    rim = bpy.data.lights.new("rim", "AREA")
    rim.energy = 280
    rim.size = 3.0
    rim.color = (0.55, 1.0, 0.75)
    obj = bpy.data.objects.new("rim", rim)
    bpy.context.collection.objects.link(obj)
    obj.location = (-1.0, 3.8, 3.6)
    look_at(obj, (0, 0, 0.6))


def plant_camera(frame=1.2, target=0.55):
    data = bpy.data.cameras.new("camera")
    data.type = "ORTHO"
    data.ortho_scale = frame
    camera = bpy.data.objects.new("camera", data)
    bpy.context.collection.objects.link(camera)
    camera.location = (2.9, -3.6, 2.8)
    look_at(camera, (0, 0, target))
    bpy.context.scene.camera = camera
    return camera


def render_plant(seed_id):
    spec = PLANT_SPECS[seed_id]
    random.seed(1000 + sum(ord(c) for c in seed_id))
    clear_scene()
    spec["build"](spec)
    plant_lights()
    plant_camera(spec["frame"], spec["target"])
    render_to(os.path.join(PLANT_DIR, seed_id + ".webp"), 512, 512, True, 48,
              background=(0.03, 0.07, 0.06))


# ─────────────────────────────────────────────────────────────────────────────
# seasonal dioramas
# ─────────────────────────────────────────────────────────────────────────────

SCENES = {
    "spring": dict(
        sky=[(0.0, "#f7ddb6"), (0.34, "#dceff7"), (0.68, "#8fc2ea"), (1.0, "#5d8fd8")],
        world="#bcd9e8", ground="#6fa34f", hill="#7fae5a",
        canopies=["#f3a6c8", "#f7c9d8", "#8fce6a", "#e88db0"],
        sun="#fff1cf", sun_pos=(-9.0, 36, 9.0), sun_scale=1.55,
        particles=("petal", "#ffc4dc"), particle_count=70,
        bed_plant="spring", lantern=False,
    ),
    "summer": dict(
        sky=[(0.0, "#ffeab2"), (0.3, "#cdeaf6"), (0.7, "#6fb6ea"), (1.0, "#2f80d4")],
        world="#cfe8f2", ground="#5a9a40", hill="#4f8a3c",
        canopies=["#3f7f3a", "#4f9e46", "#2f6b33", "#5aa84a"],
        sun="#fff4bb", sun_pos=(9.0, 36, 10.5), sun_scale=1.85,
        particles=("pollen", "#ffe38a"), particle_count=55,
        bed_plant="summer", lantern=False,
    ),
    "autumn": dict(
        sky=[(0.0, "#ffcf8f"), (0.34, "#f5b57a"), (0.7, "#b98fb8"), (1.0, "#6a5a96")],
        world="#e8b98a", ground="#8a6a3a", hill="#9a7440",
        canopies=["#e0802c", "#c94f2e", "#e8b23c", "#9e4a2e"],
        sun="#ffb066", sun_pos=(6.0, 36, 7.6), sun_scale=1.9,
        particles=("leaf", "#e0802c"), particle_count=65,
        bed_plant="autumn", lantern=True,
    ),
    "winter": dict(
        sky=[(0.0, "#b7d4ea"), (0.38, "#7fa6cc"), (0.74, "#3f5f8f"), (1.0, "#1b2b4a")],
        world="#9db8d0", ground="#dfe8ee", hill="#cfdde8",
        canopies=["#2f5f4a", "#3f6f55", "#274f3c"],
        sun="#e8f0ff", sun_pos=(-8.0, 36, 9.5), sun_scale=1.15,
        particles=("snow", "#ffffff"), particle_count=120,
        bed_plant="winter", lantern=True,
    ),
}


def gradient_material(name, stops, strength=1.0):
    mat_obj = bpy.data.materials.new(name)
    mat_obj.use_nodes = True
    nodes, links = mat_obj.node_tree.nodes, mat_obj.node_tree.links
    for node in list(nodes):
        nodes.remove(node)
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    ramp = nodes.new("ShaderNodeValToRGB")
    tex = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tex.outputs["Generated"], sep.inputs[0])
    links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Emission Strength"].default_value = strength
    links.new(bsdf.outputs[0], out.inputs[0])
    ramp.color_ramp.interpolation = "EASE"
    elements = ramp.color_ramp.elements
    for element in list(elements)[1:]:
        elements.remove(element)
    for index, (position, color) in enumerate(stops):
        element = elements[0] if index == 0 else elements.new(position)
        element.position = position
        element.color = rgba(color)
    return mat_obj


def sky_plane(stops):
    bpy.ops.mesh.primitive_plane_add(size=1)
    obj = bpy.context.object
    obj.name = "sky"
    obj.matrix_world = xform((0, 42, 10), (90, 46, 1), rot=(math.pi / 2, 0, 0))
    obj.data.materials.append(gradient_material("sky gradient", stops, 1.0))
    return obj


def ground_plane(color):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=56, y_subdivisions=56, size=80)
    obj = bpy.context.object
    obj.name = "ground"
    obj.data.materials.append(material("ground", color, 0.94))
    for vertex in obj.data.vertices:
        x, y = vertex.co.x, vertex.co.y
        vertex.co.z = (0.2 * math.sin(x * 0.32) * math.cos(y * 0.28)
                       + 0.09 * math.sin(x * 0.85 + 1.3)
                       + 0.05 * math.cos(y * 0.7))
    obj.data.update()
    return smooth(obj)


def hill(x, y, scale, color, height=0.11):
    return ico("hill", xform((x, y, 0), (scale, scale * 0.7, scale * height)),
               material("hill", color, 0.95), 3)


def tree(x, y, height, palette, trunk_color="#6b4a34", pine=False, snow=False):
    trunk = material("trunk", trunk_color, 0.85)
    if pine:
        dark = material("pine", palette[0], 0.8)
        for index in range(3):
            radius = (1.15 - index * 0.28) * (height / 4.0)
            cone("pine", xform((x, y, height * (0.35 + index * 0.24)),
                               (radius, radius, height * 0.42)),
                 dark, radius_top=0.05, vertices=18)
        if snow:
            white = material("snow", "#f4f9ff", 0.65, emission="#dceaff", emission_strength=0.18)
            for index in range(3):
                radius = (1.15 - index * 0.28) * (height / 4.0)
                cone("snow cap", xform((x, y, height * (0.35 + index * 0.24) + height * 0.12),
                                       (radius * 0.56, radius * 0.56, height * 0.24)),
                     white, radius_top=0.02, vertices=18)
        return
    cone("trunk", xform((x, y, height * 0.36), (0.16, 0.16, height * 0.72)),
         trunk, radius_top=0.35, vertices=12)
    base_color = palette[int(abs(x * 3 + y * 5)) % len(palette)]
    shade_color = palette[(int(abs(x * 3 + y * 5)) + 1) % len(palette)]
    for index in range(5):
        color = base_color if index < 4 else shade_color
        ico("canopy", xform((x + math.sin(index * 2.1) * height * 0.15,
                             y + math.cos(index * 1.7) * height * 0.12,
                             height * (0.72 + (index % 2) * 0.13)),
                            (height * 0.25, height * 0.25, height * 0.23)),
            material("canopy", color, 0.7), 3)


def fence(x0, x1, y, height=1.15):
    wood = material("fence wood", "#8a6a45", 0.85)
    count = max(2, int(abs(x1 - x0) / 1.5) + 1)
    for index in range(count):
        x = x0 + (x1 - x0) * index / (count - 1)
        cube("fence post", xform((x, y, height * 0.5), (0.09, 0.08, height)), wood)
    for level in (0.42, 0.82):
        cube("fence rail", xform(((x0 + x1) * 0.5, y, height * level),
                                 (abs(x1 - x0) + 0.15, 0.05, 0.075)), wood)


def lantern(x, y, warm=True):
    post = material("lamp post", "#3f4a45", 0.7)
    glass = material("lamp glass", "#ffe9a8", 0.3,
                     emission="#ffcf6a" if warm else "#bfe8ff", emission_strength=3.2)
    cylinder("lamp post", xform((x, y, 0.75), (0.035, 0.035, 1.5)), post, 10)
    sphere("lamp", xform((x, y, 1.62), (0.12, 0.12, 0.15)), glass, 18, 12)
    sphere("lamp halo", xform((x, y, 1.62), (0.24, 0.24, 0.27)),
           material("lamp halo", "#ffcf6a", 0.4, emission="#ffcf6a",
                    emission_strength=0.8, alpha=0.18), 18, 12)


def raised_bed(cx, cy, width, depth):
    wood = material("bed wood", "#8a6542", 0.82)
    soil_mat = material("bed soil", "#57402c", 0.95)
    cube("bed frame", xform((cx, cy, 0.18), (width, depth, 0.34)), wood, 0.03)
    cube("bed earth", xform((cx, cy, 0.38), (width * 0.93, depth * 0.88, 0.1)), soil_mat)


def path_stone(x, y, size=0.5, rotation=0.0):
    stone = material("path stone", "#b8ac96", 0.8)
    cube("stone", xform((x, y, 0.03), (size, size * 0.66, 0.07), rot=(0, 0, rotation)), stone, 0.02)


def mini_bush(x, y, z, scale, leaf_color, fruit_color=None):
    leaf = material("mini leaf", leaf_color, 0.75)
    for index in range(4):
        ico("bush", xform((x + math.sin(index * 1.7) * 0.18 * scale,
                           y + math.cos(index * 2.3) * 0.16 * scale,
                           z + 0.16 * scale + (index % 2) * 0.1 * scale),
                          (0.22 * scale, 0.22 * scale, 0.18 * scale)), leaf, 2)
    for index in range(5):
        angle = TAU * index / 5 + 0.3
        add_leaf("bush leaf", (x + math.cos(angle) * 0.1 * scale,
                               y + math.sin(angle) * 0.1 * scale,
                               z + 0.22 * scale + (index % 2) * 0.08 * scale),
                 angle, 0.6 + (index % 2) * 0.2, 0.28 * scale, 0.12 * scale, leaf,
                 curl=0.35, fold=0.25)
    if fruit_color:
        fruit = material("mini fruit", fruit_color, 0.4, subsurface=0.1)
        for index in range(3):
            sphere("fruit", xform((x + math.sin(index * 2.4) * 0.17 * scale,
                                   y - 0.1 * scale, z + 0.22 * scale + (index % 2) * 0.12 * scale),
                                  (0.08 * scale, 0.08 * scale, 0.08 * scale)), fruit, 16, 10)


def mini_flower(x, y, z, scale, petal_color, height=1.0, head=0.22):
    stem = material("mini stem", "#4f8a3a", 0.7)
    petal = material("mini petal", petal_color, 0.45, emission=petal_color, emission_strength=0.15)
    heart = material("mini heart", "#6b4a2a", 0.7)
    cylinder("mini stem", xform((x, y, z + height * 0.5 * scale), (0.022 * scale, 0.022 * scale, height * scale)), stem, 8)
    center = (x, y, z + height * scale)
    add_flower(center, (0.05, -0.7, 0.7),
               [(9, head * 1.25 * scale, head * 0.5 * scale, head * 0.5 * scale, 0.0),
                (7, head * 0.8 * scale, head * 0.4 * scale, head * 0.35 * scale, 0.3)],
               [petal], heart, head * 0.4 * scale)
    for side in (-1, 1):
        add_leaf("mini leaf", (x, y, z + height * 0.35 * scale),
                 side * 1.2, 0.4, 0.24 * scale, 0.1 * scale, stem, curl=0.4, fold=0.3)


def mini_pumpkin(x, y, z, scale):
    orange = material("mini pumpkin", "#e8792c", 0.55)
    green = material("mini pumpkin stem", "#5f7a35", 0.8)
    body = sphere("pumpkin", xform((x, y, z + 0.26 * scale), (0.34 * scale, 0.34 * scale, 0.24 * scale)),
                  orange, 32, 16)
    for vertex in body.data.vertices:
        angle = math.atan2(vertex.co.y, vertex.co.x)
        factor = 1.0 + 0.05 * math.cos(10 * angle)
        vertex.co.x *= factor
        vertex.co.y *= factor
    body.data.update()
    cylinder("stem", xform((x, y, z + 0.5 * scale), (0.04 * scale, 0.04 * scale, 0.12 * scale)), green, 8)


def mini_wheat(x, y, z, scale):
    stem = material("mini wheat", "#d9b25a", 0.65)
    for index in range(3):
        angle = TAU * index / 3
        base = (x + math.cos(angle) * 0.08 * scale, y + math.sin(angle) * 0.08 * scale, z)
        top = (base[0] + math.cos(angle) * 0.03, base[1] + math.sin(angle) * 0.03, z + 1.05 * scale)
        add_tube("wheat", [base, top], 0.016 * scale, stem, taper=0.2)
        for grain in range(5):
            sphere("grain", xform((top[0], top[1], top[2] - 0.18 * scale + grain * 0.05 * scale),
                                  (0.028 * scale, 0.028 * scale, 0.04 * scale)), stem, 10, 6)


def scatter_particles(kind, color, count):
    if kind == "snow":
        flake = material("snowflake", color, 0.4, emission=color, emission_strength=0.35)
        for _ in range(count):
            x = random.uniform(-9, 9)
            y = random.uniform(-7, 13)
            z = random.uniform(0.8, 8)
            size = random.uniform(0.018, 0.045)
            sphere("flake", xform((x, y, z), (size, size, size)), flake, 8, 6)
        return
    if kind == "pollen":
        mote = material("pollen", color, 0.3, emission=color, emission_strength=2.0)
        for _ in range(count):
            x = random.uniform(-8, 8)
            y = random.uniform(-5, 11)
            z = random.uniform(0.6, 5.5)
            size = random.uniform(0.02, 0.042)
            sphere("pollen", xform((x, y, z), (size, size, size)), mote, 8, 6)
        return
    petal = material("petal particle", color, 0.45, emission=color, emission_strength=0.2)
    for _ in range(count):
        x = random.uniform(-9, 9)
        y = random.uniform(-6, 12)
        z = random.uniform(0.6, 6.5)
        length = random.uniform(0.08, 0.17) if kind == "petal" else random.uniform(0.12, 0.24)
        width = length * 0.5
        add_leaf("particle", (x, y, z), random.uniform(0, TAU), random.uniform(-1.2, 1.2),
                 length, width, petal, curl=0.5, fold=0.2)


def plant_bed(kind, cx, cy, width, depth):
    raised_bed(cx, cy, width, depth)
    z = 0.44
    count = 2 if depth > 1.9 else 1
    columns = max(4, int(width / 0.95))
    for row in range(count):
        y = cy + (row - (count - 1) * 0.5) * depth * 0.42
        for column in range(columns):
            x = cx + (column - (columns - 1) * 0.5) * (width * 0.88 / max(1, columns - 1))
            x += random.uniform(-0.06, 0.06)
            yj = y + random.uniform(-0.06, 0.06)
            scale = random.uniform(0.88, 1.12)
            if kind == "spring":
                choice = column % 3
                if choice == 0:
                    mini_flower(x, yj, z, scale, ["#ff9fc8", "#ffd166", "#c9a6ff"][column % 3], 0.7, 0.17)
                elif choice == 1:
                    mini_bush(x, yj, z, scale * 0.9, "#79c94f", "#e63946")
                else:
                    mini_bush(x, yj, z, scale * 0.8, "#a7e26a")
            elif kind == "summer":
                choice = column % 3
                if choice == 0:
                    mini_flower(x, yj, z, scale, "#ffd23f", 1.5, 0.3)
                elif choice == 1:
                    mini_bush(x, yj, z, scale, "#4f9e46", "#e63b2e")
                else:
                    mini_bush(x, yj, z, scale * 0.85, "#5fa94a")
            elif kind == "autumn":
                if column % 2 == 0:
                    mini_pumpkin(x, yj, z, scale * 0.9)
                else:
                    mini_wheat(x, yj, z, scale * 0.9)
            else:
                if column % 2 == 0:
                    mini_bush(x, yj, z, scale * 0.8, "#3f6f55", "#d93b3b")
                else:
                    mini_bush(x, yj, z, scale * 0.75, "#6f8f7a")
    if kind == "winter":
        snow = material("bed snow", "#f2f8ff", 0.7)
        sphere("snow mound", xform((cx - width * 0.24, cy, 0.34), (width * 0.18, depth * 0.3, 0.07)), snow, 24, 10)
        sphere("snow mound", xform((cx + width * 0.3, cy + depth * 0.1, 0.34), (width * 0.14, depth * 0.24, 0.06)), snow, 24, 10)


def scene_camera(location, target, lens=42):
    data = bpy.data.cameras.new("scene camera")
    data.lens = lens
    data.sensor_width = 36
    camera = bpy.data.objects.new("scene camera", data)
    bpy.context.collection.objects.link(camera)
    camera.location = location
    look_at(camera, target)
    bpy.context.scene.camera = camera
    return camera


def scene_lights(conf, season):
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 2.6 if season != "winter" else 1.5
    sun_data.angle = 0.22
    sun_data.color = (1.0, 0.9, 0.74) if season != "winter" else (0.78, 0.86, 1.0)
    sun_obj = bpy.data.objects.new("sun", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.location = (5, -8, 12)
    look_at(sun_obj, (0, 2, 0))

    fill_data = bpy.data.lights.new("fill", "AREA")
    fill_data.energy = 600
    fill_data.size = 14
    fill_data.color = (0.72, 0.88, 1.0) if season != "autumn" else (1.0, 0.8, 0.62)
    fill_obj = bpy.data.objects.new("fill", fill_data)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.location = (-6, -7, 6)
    look_at(fill_obj, (0, 2, 1.5))

    rim_data = bpy.data.lights.new("rim", "AREA")
    rim_data.energy = 900
    rim_data.size = 10
    rim_data.color = (1.0, 0.78, 0.5) if season == "autumn" else (0.7, 1.0, 0.85)
    rim_obj = bpy.data.objects.new("rim", rim_data)
    bpy.context.collection.objects.link(rim_obj)
    rim_obj.location = (0, 12, 8)
    look_at(rim_obj, (0, 0, 1.2))


def cloud(cx, cz, scale, mat_obj):
    puffs = [(-1.35, 0.02, 0.72), (-0.55, 0.16, 0.98), (0.25, 0.24, 1.12),
             (1.05, 0.08, 0.82), (1.7, -0.02, 0.55)]
    for offset_x, offset_z, size in puffs:
        sphere("cloud", xform((cx + offset_x * scale, 37, cz + (offset_z - 0.36) * scale),
                              (size * scale, scale * 0.9, size * scale * 0.62)),
               mat_obj, 24, 12)


def render_scene(season_id):
    conf = SCENES[season_id]
    random.seed(4200 + sum(ord(c) for c in season_id))
    clear_scene()
    sky_plane(conf["sky"])

    sun_glow = material("sun glow", conf["sun"], 0.3, emission=conf["sun"], emission_strength=1.15)
    sphere("sun", xform(conf["sun_pos"], (conf["sun_scale"],) * 3), sun_glow, 32, 16)
    for step, (halo_scale, halo_alpha) in enumerate([(1.35, 0.09), (1.65, 0.05), (1.95, 0.025)]):
        sphere("sun halo", xform(conf["sun_pos"], (conf["sun_scale"] * halo_scale,) * 3),
               material("sun halo %d" % step, conf["sun"], 0.4, emission=conf["sun"],
                        emission_strength=0.25, alpha=halo_alpha), 32, 16)
    cloud_mat = material("cloud", "#f6fafc", 0.85, emission="#ffffff", emission_strength=0.3)
    for _ in range(4):
        cloud(random.uniform(-16, 16), random.uniform(6.6, 9.4),
              random.uniform(1.6, 2.4), cloud_mat)

    ground_plane(conf["ground"])
    hill(-20, 30, 26, conf["hill"], 0.09)
    hill(2, 34, 34, conf["hill"], 0.1)
    hill(22, 28, 22, conf["hill"], 0.08)

    for index in range(7):
        x = -15.5 + index * 5.2
        y = 12.5 + (index % 3) * 2.0
        if season_id == "winter":
            tree(x, y, 4.2 + (index % 3) * 0.5, conf["canopies"], pine=True, snow=True)
        else:
            tree(x, y, 3.8 + (index % 3) * 0.6, conf["canopies"])
    tree(-11.0, 7.0, 3.6, conf["canopies"])
    tree(11.2, 7.6, 3.9, conf["canopies"])
    for index in range(30):
        angle = TAU * index / 30
        radius = random.uniform(3.4, 9.0)
        add_leaf("meadow tuft", (math.cos(angle) * radius, math.sin(angle) * radius * 0.7 - 1.5, 0.05),
                 angle, 1.1, random.uniform(0.14, 0.24), 0.035, material("meadow", conf["hill"], 0.8),
                 curl=0.25, fold=0.05)

    fence(-12, 12, 9.2)
    plant_bed(conf["bed_plant"], 0, 1.3, 8.2, 2.3)
    plant_bed(conf["bed_plant"], 0, 5.7, 6.2, 1.7)
    for index in range(5):
        path_stone(-1.5 + index * 0.75, 3.2 + index * 0.1, 0.4, index * 0.5)
        path_stone(1.2 - index * 0.55, 3.6 + index * 0.12, 0.34, -index * 0.4)

    if conf["lantern"]:
        lantern(-5.4, 2.6)
        lantern(5.4, 3.0)
    else:
        lantern(-5.6, 2.4)
        lantern(5.6, 2.9)

    if season_id == "autumn":
        for index in range(120):
            angle = random.uniform(0, TAU)
            radius = random.uniform(1.5, 10.0)
            x = math.cos(angle) * radius
            y = math.sin(angle) * radius * 0.55 + 2.5
            add_leaf("fallen leaf", (x, y, 0.14), random.uniform(0, TAU), 1.35,
                     random.uniform(0.09, 0.17), random.uniform(0.05, 0.09),
                     material("litter", ["#c96a2e", "#d99a3a", "#9e4a2e"][index % 3], 0.7),
                     curl=0.15, fold=0.05)
    if season_id == "spring":
        for index in range(36):
            x = random.uniform(-8, 8)
            y = random.uniform(1.0, 8.6)
            mini_flower(x, y, 0.08, random.uniform(0.35, 0.5), "#fff1f6", 0.28, 0.08)

    scatter_particles(conf["particles"][0], conf["particles"][1], conf["particle_count"])

    scene_lights(conf, season_id)
    scene_camera((0, -11.4, 3.8), (0, 4.0, 2.6), 40)
    render_to(os.path.join(SCENE_DIR, season_id + ".webp"), 1600, 900, False, 64,
              background=srgb(conf["world"]), view_transform="Standard")


# ─────────────────────────────────────────────────────────────────────────────
# spirit portraits
# ─────────────────────────────────────────────────────────────────────────────

def aura(name, location, scale, color, alpha=0.12, strength=0.8):
    """Kept for readability: portraits render on transparency, so the CSS card
    provides the radial glow instead of a baked halo with a hard rim."""
    return None


def portrait_lights(key_color=(1.0, 0.9, 0.76), rim_color=(0.55, 1.0, 0.75)):
    key = bpy.data.lights.new("key", "AREA")
    key.energy = 520
    key.size = 5.0
    key.color = key_color
    obj = bpy.data.objects.new("key", key)
    bpy.context.collection.objects.link(obj)
    obj.location = (3.4, -3.2, 4.4)
    look_at(obj, (0, 0, 1.4))

    fill = bpy.data.lights.new("fill", "AREA")
    fill.energy = 180
    fill.size = 6.0
    fill.color = (0.6, 0.86, 1.0)
    obj = bpy.data.objects.new("fill", fill)
    bpy.context.collection.objects.link(obj)
    obj.location = (-4.2, -2.6, 2.6)
    look_at(obj, (0, 0, 1.4))

    rim = bpy.data.lights.new("rim", "AREA")
    rim.energy = 700
    rim.size = 4.0
    rim.color = rim_color
    obj = bpy.data.objects.new("rim", rim)
    bpy.context.collection.objects.link(obj)
    obj.location = (-1.6, 4.2, 3.8)
    look_at(obj, (0, 0, 1.5))


def portrait_camera(scale=2.9, target=(0, 0, 1.35), location=(1.1, -6.4, 1.9)):
    data = bpy.data.cameras.new("portrait camera")
    data.type = "ORTHO"
    data.ortho_scale = scale
    camera = bpy.data.objects.new("portrait camera", data)
    bpy.context.collection.objects.link(camera)
    camera.location = location
    look_at(camera, target)
    bpy.context.scene.camera = camera
    return camera


def build_fata():
    skin = material("fata skin", "#f7cfb2", 0.55)
    hair = material("fata hair", "#6fdcae", 0.45, emission="#7cf5b4", emission_strength=0.25)
    dress = material("fata dress", "#55dda0", 0.4, emission="#39c98a", emission_strength=0.3)
    wing = material("fata wing", "#d9fff2", 0.18, emission="#b6ffe0", emission_strength=0.9, alpha=0.55)
    glow = material("fata glow", "#e8fff4", 0.2, emission="#a8ffd4", emission_strength=3.2)
    dark = material("fata dark", "#274f42", 0.6)
    aura("fata aura", (0, 0.9, 1.35), 1.55, "#7cf5b4", 0.1, 0.9)

    cone("dress", xform((0, 0, 1.02), (0.34, 0.28, 0.62)), dress,
         radius_top=0.42, radius_bottom=1.0)
    sphere("torso", xform((0, 0, 1.36), (0.16, 0.13, 0.2)), dress, 24, 14)
    torus("belt", xform((0, 0, 1.29), (0.18, 0.14, 0.18)),
          material("fata belt", "#ffd166", 0.4, emission="#ffd166", emission_strength=0.4), 1.0, 0.12)
    sphere("head", xform((0, -0.02, 1.72), (0.185, 0.175, 0.185)), skin, 28, 16)
    sphere("hair", xform((0, 0.05, 1.76), (0.21, 0.2, 0.21)), hair, 28, 16)
    sphere("fringe", xform((0, -0.11, 1.85), (0.18, 0.11, 0.1)), hair, 24, 12)
    for side in (-1, 1):
        sphere("eye", xform((side * 0.065, -0.165, 1.72), (0.024, 0.014, 0.03)), dark, 12, 8)
        sphere("eye light", xform((side * 0.075, -0.176, 1.73), (0.009, 0.005, 0.01)), glow, 8, 6)
        add_tube("antenna", [(side * 0.07, 0.02, 1.88), (side * 0.14, 0.0, 2.0),
                             (side * 0.2, -0.02, 2.08)], 0.009, hair)
        sphere("antenna tip", xform((side * 0.2, -0.02, 2.09), (0.028, 0.028, 0.028)), glow, 12, 8)
    sphere("mouth", xform((0, -0.176, 1.65), (0.032, 0.012, 0.013)),
           material("fata lips", "#e88f9f", 0.5), 12, 8)
    for index, (angle, z) in enumerate([(0.4, 1.84), (2.4, 1.87), (4.2, 1.83)]):
        add_flower((math.cos(angle) * 0.17, -0.06 + math.sin(angle) * 0.04, z),
                   (math.cos(angle) * 0.4, -0.8, 0.6),
                   [(5, 0.07, 0.03, 0.03, 0.0)],
                   [material("fata crown %d" % index, ["#ffe066", "#ff9fc8", "#9be7ff"][index], 0.4)],
                   material("fata crown heart", "#ffd166", 0.4), 0.02)

    for side in (-1, 1):
        shoulder = (side * 0.15, 0, 1.46)
        hand = (side * 0.34, -0.07, 1.24)
        add_tube("arm", [shoulder, ((shoulder[0] + hand[0]) * 0.55, -0.04, 1.32), hand],
                 0.028, skin)
        sphere("hand", xform(hand, (0.035, 0.035, 0.035)), skin, 12, 8)
        add_tube("leg", [(side * 0.09, 0, 0.68), (side * 0.11, -0.01, 0.42),
                         (side * 0.12, -0.03, 0.24)], 0.03, skin)
        sphere("foot", xform((side * 0.12, -0.06, 0.21), (0.05, 0.08, 0.04)),
               material("fata shoe", "#3f9e7a", 0.5), 14, 8)
        add_leaf("wing upper", (side * 0.1, 0.14, 1.55), side * 0.45 if side > 0 else math.pi - 0.45,
                 0.55, 0.62, 0.34, wing, curl=0.25, fold=0.15)
        add_leaf("wing lower", (side * 0.09, 0.16, 1.35), side * 0.2 if side > 0 else math.pi - 0.2,
                 0.05, 0.42, 0.24, wing, curl=0.3, fold=0.2)

    add_tube("wand", [(0.34, -0.07, 1.24), (0.46, -0.1, 1.46), (0.54, -0.12, 1.66)],
             0.012, material("fata wand", "#8a6a45", 0.7))
    sphere("wand orb", xform((0.54, -0.12, 1.68), (0.06, 0.06, 0.06)), glow, 16, 10)
    sphere("wand halo", xform((0.54, -0.12, 1.68), (0.14, 0.14, 0.14)),
           material("wand halo", "#b6ffd9", 0.4, emission="#b6ffd9",
                    emission_strength=0.6, alpha=0.22), 16, 10)
    for index, point in enumerate([(-0.62, -0.25, 1.7), (0.72, -0.2, 1.1), (-0.5, -0.3, 0.7),
                                   (0.42, -0.35, 0.55), (-0.3, -0.4, 2.1)]):
        add_sparkle("fae spark", point, ["#ffe066", "#9be7ff", "#ff9fc8", "#c9a6ff"][index % 4], 0.03, 4.5)


def build_gnomo():
    skin = material("gnome skin", "#eab793", 0.6)
    tunic = material("gnome tunic", "#3f6fae", 0.65)
    hat = material("gnome hat", "#c94f3a", 0.6)
    beard = material("gnome beard", "#f2f4ee", 0.85)
    boot = material("gnome boot", "#5a3a28", 0.72)
    dark = material("gnome dark", "#2a2a2a", 0.6)
    gold = material("gnome gold", "#ffd166", 0.35, emission="#ffd166", emission_strength=0.7)
    aura("gnome aura", (0, 0.9, 1.1), 1.5, "#7cc9f5", 0.1, 0.7)

    for side in (-1, 1):
        sphere("boot", xform((side * 0.16, -0.03, 0.22), (0.15, 0.22, 0.11)), boot, 20, 12)
    sphere("body", xform((0, 0, 0.86), (0.46, 0.4, 0.54)), tunic, 32, 18)
    torus("belt", xform((0, 0, 0.72), (0.45, 0.38, 0.34)),
          material("gnome belt", "#4a3222", 0.8), 1.0, 0.1)
    sphere("head", xform((0, -0.02, 1.43), (0.3, 0.29, 0.3)), skin, 30, 16)
    cone("beard", xform((0, -0.15, 1.0), (0.33, 0.28, 0.72)), beard,
         radius_top=1.0, radius_bottom=0.1)
    sphere("mustache", xform((0, -0.32, 1.36), (0.21, 0.11, 0.11)), beard, 20, 12)
    sphere("nose", xform((0, -0.35, 1.47), (0.115, 0.11, 0.1)),
           material("gnome nose", "#e0a07e", 0.55), 20, 12)
    for side in (-1, 1):
        sphere("eye", xform((side * 0.105, -0.28, 1.55), (0.032, 0.018, 0.036)), dark, 12, 8)
        sphere("eye light", xform((side * 0.115, -0.295, 1.562), (0.01, 0.006, 0.011)), beard, 8, 6)
        sphere("eyebrow", xform((side * 0.115, -0.29, 1.61), (0.07, 0.025, 0.022),
                                rot=(0, 0, side * -0.25)), beard, 12, 8)
        sphere("cheek", xform((side * 0.2, -0.26, 1.4), (0.07, 0.03, 0.05)),
               material("gnome cheek", "#e59a86", 0.6), 12, 8)
    cone("hat", xform((0, 0.02, 2.0), (0.37, 0.35, 0.88), rot=(0.1, 0, 0.12)), hat,
         radius_top=0.02, radius_bottom=1.0)
    torus("brim", xform((0, 0.02, 1.63), (0.38, 0.36, 0.38)),
          material("gnome brim", "#a83c2e", 0.6), 1.0, 0.12)
    for side in (-1, 1):
        shoulder = (side * 0.4, 0, 1.0)
        hand = (side * 0.56, -0.12, 0.74 if side < 0 else 0.9)
        add_tube("arm", [shoulder, ((shoulder[0] + hand[0]) * 0.55, -0.05, 0.92), hand],
                 0.07, tunic)
        sphere("hand", xform(hand, (0.075, 0.075, 0.075)), skin, 14, 10)
    bag = sphere("seed bag", xform((0.6, -0.16, 0.56), (0.2, 0.16, 0.23)),
                 material("seed bag", "#c9a86a", 0.8), 24, 14)
    for index in range(5):
        angle = TAU * index / 5
        sphere("seed", xform((0.6 + math.cos(angle) * 0.12, -0.26,
                              0.64 + math.sin(angle) * 0.1),
                             (0.028, 0.02, 0.036)), gold, 10, 6)
    for index, point in enumerate([(-0.7, -0.2, 1.4), (0.75, -0.15, 1.2), (-0.55, -0.3, 0.6)]):
        add_sparkle("gnome spark", point, ["#ffe066", "#9be7ff"][index % 2], 0.028, 3.6)


def build_gufo():
    feather = material("owl feather", "#8a6440", 0.72)
    belly = material("owl belly", "#e8d6b4", 0.7)
    wing_mat = material("owl wing", "#6b4a30", 0.72)
    eye_white = material("owl eye", "#fff6df", 0.4)
    iris = material("owl iris", "#ffcf4a", 0.35, emission="#ffcf4a", emission_strength=0.6)
    pupil = material("owl pupil", "#171310", 0.4)
    beak = material("owl beak", "#e8a23c", 0.4)
    wood = material("owl branch", "#6b4a34", 0.85)
    aura("owl aura", (0, 0.9, 1.5), 1.7, "#ffd166", 0.11, 1.0)

    add_tube("branch", [(-1.15, 0.1, 0.5), (-0.3, 0.05, 0.44), (0.5, 0.02, 0.52),
                        (1.15, 0.08, 0.42)], 0.1, wood, taper=0.2)
    add_tube("twig", [(-0.4, 0.05, 0.46), (-0.7, 0.02, 0.28), (-0.95, 0.0, 0.18)], 0.035, wood)
    sphere("body", xform((0, 0, 1.2), (0.46, 0.4, 0.58)), feather, 32, 18)
    sphere("belly", xform((0, -0.24, 1.12), (0.32, 0.2, 0.42)), belly, 28, 16)
    sphere("head", xform((0, -0.01, 1.82), (0.4, 0.35, 0.35)), feather, 32, 18)
    for side in (-1, 1):
        sphere("wing", xform((side * 0.44, 0.04, 1.16), (0.14, 0.28, 0.42), rot=(0, side * 0.25, 0)),
               wing_mat, 24, 14)
        sphere("eye disc", xform((side * 0.145, -0.3, 1.84), (0.135, 0.05, 0.15)), eye_white, 24, 14)
        sphere("iris", xform((side * 0.145, -0.345, 1.84), (0.075, 0.03, 0.085)), iris, 20, 12)
        sphere("pupil", xform((side * 0.145, -0.37, 1.84), (0.033, 0.02, 0.038)), pupil, 14, 8)
        cone("ear tuft", xform((side * 0.26, 0.02, 2.12), (0.09, 0.07, 0.22),
                               rot=(0, side * 0.55, 0)), feather, radius_top=0.02, vertices=12)
        for claw in range(3):
            add_tube("talon", [(side * 0.12 + (claw - 1) * 0.05, -0.08, 0.66),
                               (side * 0.12 + (claw - 1) * 0.06, -0.16, 0.52)],
                     0.016, beak)
    cone("beak", xform((0, -0.36, 1.72), (0.075, 0.075, 0.2), rot=(math.pi / 2, 0, 0)),
         beak, radius_top=0.02, vertices=12)
    sphere("tail", xform((0, 0.32, 0.85), (0.22, 0.14, 0.3), rot=(0.3, 0, 0)), wing_mat, 20, 12)
    for index, point in enumerate([(-0.8, -0.1, 2.1), (0.85, 0.0, 1.9), (-0.75, -0.2, 0.9),
                                   (0.7, -0.25, 0.8)]):
        add_sparkle("owl spark", point, "#ffd166", 0.03, 3.4)


def build_serra():
    glass = material("serra glass", "#d8fff2", 0.05, emission="#d8fff2",
                     emission_strength=0.05, alpha=0.1)
    frame = material("serra frame", "#3f7a5a", 0.4, metallic=0.4)
    wood = material("serra base", "#8a6542", 0.75)
    earth = material("serra earth", "#3f2c1e", 0.95)
    green = material("serra green", "#4fe09a", 0.3, emission="#4fe09a", emission_strength=0.9)
    leaf = material("serra leaf", "#4fae72", 0.5, emission="#4fae72", emission_strength=0.3)
    aura("serra aura", (0, 0.9, 1.2), 1.7, "#7cf5b4", 0.11, 1.0)

    cylinder("wood base", xform((0, 0, 0.1), (1.05, 1.05, 0.2)), wood, 40)
    torus("base ring", xform((0, 0, 0.2), (1.0, 1.0, 1.0)), frame, 1.0, 0.05)
    cylinder("glass wall", xform((0, 0, 0.85), (0.94, 0.94, 1.2)), glass, 40, shade=True)
    sphere("glass dome", xform((0, 0, 1.45), (0.94, 0.94, 0.55)), glass, 40, 20)
    torus("upper ring", xform((0, 0, 1.44), (0.94, 0.94, 1.0)), frame, 1.0, 0.035)
    for index in range(4):
        angle = TAU * index / 4 + math.pi / 4
        add_tube("glass rib", [(math.cos(angle) * 0.94, math.sin(angle) * 0.94, 0.22),
                               (math.cos(angle) * 0.94, math.sin(angle) * 0.94, 1.44),
                               (math.cos(angle) * 0.42, math.sin(angle) * 0.42, 1.95)],
                 0.022, frame)
    sphere("finial", xform((0, 0, 2.02), (0.1, 0.1, 0.1)), green, 18, 12)
    cylinder("soil", xform((0, 0, 0.28), (0.86, 0.86, 0.14)), earth, 36, shade=False)

    verts, faces = heart_geometry(0.42, 0.16, 40)
    mesh_object("serra heart", verts, faces, green,
                Matrix.Translation(Vector((0, 0, 0.94))) @ Euler((0, 0, 0), "XYZ").to_matrix().to_4x4())
    for index in range(7):
        angle = TAU * index / 7
        base = (math.cos(angle) * 0.16, math.sin(angle) * 0.16, 0.36)
        tip = (math.cos(angle) * 0.6, math.sin(angle) * 0.6, 1.2 + 0.18 * math.sin(index * 2.1))
        add_tube("vine", [base, ((base[0] + tip[0]) * 0.5, (base[1] + tip[1]) * 0.5, 0.72), tip],
                 0.018, leaf, taper=0.4)
        add_leaf("serra leaf", tip, angle, 0.5, 0.26, 0.12, leaf, curl=0.4, fold=0.3)
    for index, point in enumerate([(0.5, -0.4, 1.6), (-0.55, -0.35, 1.7), (0.2, -0.5, 0.8),
                                   (-0.3, -0.5, 1.25), (0.6, -0.3, 0.65)]):
        add_sparkle("serra mote", point, ["#7cf5b4", "#ffe066", "#9be7ff"][index % 3], 0.024, 4.0)
    glow_light = bpy.data.lights.new("serra core", "POINT")
    glow_light.energy = 22
    glow_light.color = (0.5, 1.0, 0.7)
    glow_light.shadow_soft_size = 0.6
    obj = bpy.data.objects.new("serra core", glow_light)
    bpy.context.collection.objects.link(obj)
    obj.location = (0, 0, 1.0)


def build_bruma():
    cloak = material("bruma cloak", "#2a1f3f", 0.7, alpha=0.94)
    cloak_inner = material("bruma inner", "#150f24", 0.8)
    tendril = material("bruma tendril", "#4a2f6a", 0.6, alpha=0.7)
    eye = material("bruma eye", "#c9a6ff", 0.3, emission="#c9a6ff", emission_strength=4.0)
    mist = material("bruma mist", "#8a6ab8", 0.6, emission="#8a6ab8",
                    emission_strength=0.4, alpha=0.16)
    aura("bruma aura", (0, 0.9, 1.3), 1.75, "#8a6ab8", 0.12, 0.8)

    for index, (x, y, z, sx, sy, sz) in enumerate([(0, 0.1, 0.3, 1.05, 0.6, 0.3),
                                                   (-0.4, -0.4, 0.24, 0.5, 0.3, 0.2),
                                                   (0.45, -0.2, 0.2, 0.45, 0.3, 0.18),
                                                   (0.1, 0.4, 0.28, 0.55, 0.35, 0.22)]):
        sphere("mist", xform((x, y, z), (sx, sy, sz)), mist, 28, 14)
    cone("cloak", xform((0, 0, 1.05), (1.0, 0.72, 1.9)), cloak,
         radius_top=0.22, radius_bottom=1.0)
    sphere("hood", xform((0, 0, 1.95), (0.42, 0.38, 0.46)), cloak_inner, 28, 16)
    sphere("face void", xform((0, -0.36, 1.93), (0.26, 0.12, 0.3)), cloak_inner, 24, 14)
    for side in (-1, 1):
        sphere("eye", xform((side * 0.11, -0.45, 1.97), (0.045, 0.02, 0.045)), eye, 14, 10)
        sphere("eye halo", xform((side * 0.11, -0.45, 1.97), (0.1, 0.05, 0.1)),
               material("bruma eye halo", "#c9a6ff", 0.4, emission="#c9a6ff",
                        emission_strength=0.8, alpha=0.25), 14, 10)
        add_tube("sleeve", [(side * 0.38, 0, 1.55), (side * 0.78, -0.15, 1.15),
                            (side * 0.95, -0.05, 1.42)], 0.14, tendril, taper=0.75)
        for finger in range(3):
            add_tube("claw", [(side * 0.95, -0.05, 1.42),
                              (side * (1.02 + finger * 0.05), -0.25 + finger * 0.1, 1.62 - finger * 0.1)],
                     0.025, tendril)
    for index in range(5):
        angle = TAU * index / 5
        add_tube("root tendril", [(math.cos(angle) * 0.4, math.sin(angle) * 0.3, 0.2),
                                  (math.cos(angle) * 0.75, math.sin(angle) * 0.5, 0.08),
                                  (math.cos(angle) * 0.95, math.sin(angle) * 0.62, 0.22)],
                 0.035, tendril, taper=0.85)
    for index, point in enumerate([(-1.0, -0.5, 2.2), (1.05, -0.4, 1.8), (-0.9, -0.6, 0.7),
                                   (0.8, -0.6, 0.55)]):
        sphere("wisp", xform(point, (0.05, 0.05, 0.05)), eye, 10, 8)
        sphere("wisp halo", xform(point, (0.13, 0.13, 0.13)),
               material("wisp halo", "#c9a6ff", 0.4, emission="#c9a6ff",
                        emission_strength=0.5, alpha=0.2), 10, 8)


def heart_geometry(size=0.5, depth=0.22, segments=48):
    verts, faces = [], []
    ring = []
    for index in range(segments):
        angle = TAU * index / segments
        x = 16 * math.sin(angle) ** 3
        y = (13 * math.cos(angle) - 5 * math.cos(2 * angle)
             - 2 * math.cos(3 * angle) - math.cos(4 * angle))
        ring.append((x / 17 * size, y / 17 * size))
    center = (0.0, 0.02 * size)
    front = [len(verts) + i for i in range(segments)]
    for x, y in ring:
        verts.append((x, -depth * 0.5, y))
    back = [len(verts) + i for i in range(segments)]
    for x, y in ring:
        verts.append((x, depth * 0.5, y))
    front_center = len(verts)
    verts.append((center[0], -depth * 0.5, center[1]))
    back_center = len(verts)
    verts.append((center[0], depth * 0.5, center[1]))
    for index in range(segments):
        nxt = (index + 1) % segments
        faces.append((front_center, front[index], front[nxt]))
        faces.append((back_center, back[nxt], back[index]))
        faces.append((front[index], back[index], back[nxt], front[nxt]))
    return verts, faces


def build_cuore():
    green = material("cuore glow", "#4fe09a", 0.25, emission="#4fe09a", emission_strength=1.6)
    core = material("cuore core", "#e8fff4", 0.2, emission="#e8fff4", emission_strength=2.4)
    vine = material("cuore vine", "#3f8f62", 0.55, emission="#3f8f62", emission_strength=0.25)
    leaf = material("cuore leaf", "#5fcf8a", 0.4, emission="#5fcf8a", emission_strength=0.4)
    earth = material("cuore earth", "#4a3624", 0.95)
    aura("cuore aura", (0, 0.9, 1.35), 1.7, "#7cf5b4", 0.13, 1.2)

    verts, faces = heart_geometry(0.62, 0.24, 56)
    mesh_object("heart", verts, faces, green, Matrix.Translation(Vector((0, 0, 1.35))))
    small_verts, small_faces = heart_geometry(0.3, 0.1, 40)
    mesh_object("heart core", small_verts, small_faces, core,
                Matrix.Translation(Vector((0, -0.06, 1.4))))
    for index in range(2):
        points = []
        for step in range(34):
            t = step / 33
            angle = TAU * 1.15 * t + index * math.pi
            radius = 0.95 - 0.25 * t
            points.append((math.cos(angle) * radius * 0.8, depth_for_vine(angle, t, index),
                           -0.15 + t * 2.6))
        add_tube("heart vine", points, 0.028, vine, taper=0.35)
        for step in range(5):
            t = step / 5
            angle = TAU * 1.15 * t + index * math.pi
            add_leaf("heart leaf", (math.cos(angle) * 0.8, -0.1, -0.1 + t * 2.4),
                     angle + 1.2, 0.5, 0.22, 0.1, leaf, curl=0.4, fold=0.3)
    cylinder("pedestal", xform((0, 0, -0.55), (0.5, 0.5, 0.18)), earth, 28, shade=False)
    for index in range(5):
        angle = TAU * index / 5
        add_tube("root", [(0, 0, -0.45), (math.cos(angle) * 0.22, math.sin(angle) * 0.22, -0.7),
                          (math.cos(angle) * 0.4, math.sin(angle) * 0.4, -0.9)], 0.02, vine)
    for index, point in enumerate([(-0.85, -0.3, 2.2), (0.9, -0.25, 1.9), (-0.75, -0.35, 0.6),
                                   (0.7, -0.4, 0.5), (0.0, -0.45, 2.5), (-0.35, -0.5, 1.0)]):
        add_sparkle("heart spark", point, ["#7cf5b4", "#ffe066", "#9be7ff"][index % 3], 0.03, 4.6)
    core_light = bpy.data.lights.new("heart core", "POINT")
    core_light.energy = 35
    core_light.color = (0.5, 1.0, 0.72)
    core_light.shadow_soft_size = 0.8
    obj = bpy.data.objects.new("heart core", core_light)
    bpy.context.collection.objects.link(obj)
    obj.location = (0, 0, 1.4)


def depth_for_vine(angle, t, index):
    return math.sin(angle) * 0.16 + 0.02


SPIRIT_BUILDERS = {
    "fata": (build_fata, 2.9, (0, 0, 1.25), (1.0, 0.9, 0.76), (0.55, 1.0, 0.75)),
    "gnomo": (build_gnomo, 3.0, (0, 0, 1.15), (1.0, 0.88, 0.7), (0.62, 0.9, 1.0)),
    "gufo": (build_gufo, 3.0, (0, 0, 1.3), (1.0, 0.9, 0.72), (1.0, 0.78, 0.5)),
    "serra": (build_serra, 3.1, (0, 0, 1.05), (1.0, 0.94, 0.8), (0.55, 1.0, 0.75)),
    "bruma": (build_bruma, 3.1, (0, 0, 1.2), (0.7, 0.6, 0.95), (0.75, 0.55, 1.0)),
    "cuore": (build_cuore, 3.0, (0, 0, 1.15), (0.85, 1.0, 0.8), (0.55, 1.0, 0.75)),
}


def render_spirit(spirit_id):
    builder, scale, target, key, rim = SPIRIT_BUILDERS[spirit_id]
    random.seed(7300 + sum(ord(c) for c in spirit_id))
    clear_scene()
    builder()
    portrait_lights(key, rim)
    portrait_camera(scale, target)
    render_to(os.path.join(SPIRIT_DIR, spirit_id + ".webp"), 768, 768, True, 64,
              background=(0.02, 0.05, 0.04))


def render_icon(size, path):
    random.seed(9100 + size)
    clear_scene()
    bpy.ops.mesh.primitive_plane_add(size=1)
    background = bpy.context.object
    background.name = "icon background"
    background.matrix_world = xform((0, 3.2, 0), (14, 14, 1), rot=(math.pi / 2, 0, 0))
    background.data.materials.append(material("icon background", "#0d2a24", 0.9))

    sphere("icon glow", xform((0, 1.6, 0.05), (3.4, 3.4, 3.4)),
           material("icon glow", "#1f8f63", 0.5, emission="#2fa877",
                    emission_strength=0.9, alpha=0.55), 40, 20)

    green = material("icon heart", "#4fe09a", 0.25, emission="#4fe09a", emission_strength=1.5)
    vine = material("icon vine", "#2f7a52", 0.55, emission="#2f7a52", emission_strength=0.2)
    leaf = material("icon leaf", "#5fcf8a", 0.4, emission="#5fcf8a", emission_strength=0.35)
    verts, faces = heart_geometry(0.72, 0.28, 56)
    mesh_object("icon heart", verts, faces, green, Matrix.Translation(Vector((0, 0, 0.02))))
    for index in range(2):
        points = []
        for step in range(30):
            t = step / 29
            angle = TAU * 1.1 * t + index * math.pi
            points.append((math.cos(angle) * 0.95, -0.16 - index * 0.02, -0.55 + t * 1.9))
        add_tube("icon vine", points, 0.035, vine, taper=0.3)
    add_tube("icon sprout", [(0, -0.1, 0.68), (0.04, -0.12, 0.92), (0.02, -0.14, 1.04)],
             0.03, vine)
    for side in (-1, 1):
        add_leaf("icon sprout leaf", (0.02, -0.13, 0.94), side * 0.9 if side > 0 else math.pi - 0.9,
                 0.6, 0.24, 0.11, leaf, curl=0.35, fold=0.25)
    for index, point in enumerate([(-0.8, -0.3, 0.7), (0.85, -0.3, 0.4), (-0.6, -0.35, -0.4),
                                   (0.65, -0.35, -0.3)]):
        add_sparkle("icon spark", point, ["#ffe066", "#9be7ff", "#ff9fc8"][index % 3], 0.035, 4.0)

    key = bpy.data.lights.new("icon key", "AREA")
    key.energy = 300
    key.size = 4
    key.color = (1.0, 0.95, 0.85)
    obj = bpy.data.objects.new("icon key", key)
    bpy.context.collection.objects.link(obj)
    obj.location = (3, -3, 4)
    look_at(obj, (0, 0, 0))

    data = bpy.data.cameras.new("icon camera")
    data.type = "ORTHO"
    data.ortho_scale = 2.2
    camera = bpy.data.objects.new("icon camera", data)
    bpy.context.collection.objects.link(camera)
    camera.location = (0, -6, 0.02)
    look_at(camera, (0, 0, 0.02))
    bpy.context.scene.camera = camera
    render_to(path, size, size, False, 64, background=(0.0, 0.0, 0.0), view_transform="Standard")


def contact_sheet(folder, output, columns=5, cell=256, background=0.06):
    import numpy as np
    files = sorted(name for name in os.listdir(folder) if name.lower().endswith(".webp"))
    rows = (len(files) + columns - 1) // columns
    sheet = np.zeros((rows * cell, columns * cell, 4), dtype=np.float32)
    sheet[..., 3] = 1.0
    sheet[..., 0:3] = background
    for index, name in enumerate(files):
        image = bpy.data.images.load(os.path.join(folder, name))
        image.scale(cell, cell)
        pixels = np.array(image.pixels[:], dtype=np.float32).reshape(cell, cell, 4).copy()
        alpha = pixels[..., 3:4]
        row, column = index // columns, index % columns
        y0 = (rows - 1 - row) * cell
        region = sheet[y0:y0 + cell, column * cell:(column + 1) * cell]
        region[..., 0:3] = pixels[..., 0:3] * alpha + region[..., 0:3] * (1 - alpha)
        bpy.data.images.remove(image)
    result = bpy.data.images.new("sheet", columns * cell, rows * cell, alpha=False)
    result.pixels = sheet.ravel().tolist()
    result.filepath_raw = output
    result.file_format = "PNG"
    result.save()
    print("[orto] sheet", output)


def main():
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    command = arguments[0] if arguments else "all"
    targets = arguments[1:]
    if command in ("plants", "all"):
        for seed_id in (targets or list(PLANT_SPECS)):
            render_plant(seed_id)
    if command in ("scenes", "all"):
        for season_id in (targets or list(SCENES)):
            render_scene(season_id)
    if command in ("spirits", "all"):
        for spirit_id in (targets or list(SPIRIT_BUILDERS)):
            render_spirit(spirit_id)
    if command in ("icons", "all"):
        render_icon(512, os.path.join(ICON_DIR, "icon-512.png"))
        render_icon(192, os.path.join(ICON_DIR, "icon-192.png"))
    if command == "sheet":
        contact_sheet(PLANT_DIR, os.path.join(GEN, "plants-sheet.png"))


if __name__ == "__main__":
    main()

