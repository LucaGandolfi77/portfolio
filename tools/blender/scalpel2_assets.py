#!/usr/bin/env python3
"""
Scalpel-2 — Blender asset bakery.

Renders the transparent organ sprites, 3D instrument icons, operating-room
backgrounds and PWA icons used by games/scalpel-2.

Usage:
    Blender -b --factory-startup --python tools/blender/scalpel2_assets.py -- all
    Blender -b --factory-startup --python tools/blender/scalpel2_assets.py -- heart brain appendix field scalpel

The script is deterministic and safe to re-run. It writes into
games/scalpel-2/assets/generated/ and never touches other projects.
"""

import bpy
import math
import os
import random
import sys
from mathutils import Vector

random.seed(7)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "games", "scalpel-2", "assets", "generated")
ORGAN_DIR = os.path.join(OUT, "organs")
INSTRUMENT_DIR = os.path.join(OUT, "instruments")
BG_DIR = os.path.join(OUT, "bg")
ICON_DIR = os.path.join(ROOT, "games", "scalpel-2", "assets", "icons")

for folder in (ORGAN_DIR, INSTRUMENT_DIR, BG_DIR, ICON_DIR):
    os.makedirs(folder, exist_ok=True)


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


def setup_render(width, height, transparent, samples=48, compositor=True):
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

    world = bpy.data.worlds.get("ScalpelWorld")
    if world is None:
        world = bpy.data.worlds.new("ScalpelWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.002, 0.006, 0.012, 1.0)
        bg.inputs[1].default_value = 0.35 if transparent else 0.22
    scene.world = world

    # The glare compositor leaves a horizontal alpha seam on transparent
    # renders in Blender 5.3, so only use it for opaque backgrounds.
    if compositor and not transparent:
        setup_compositor(scene)
    else:
        try:
            scene.compositing_node_group = None
        except Exception:
            pass
        try:
            scene.use_nodes = False
        except Exception:
            pass
    return scene


def setup_compositor(scene):
    try:
        # Blender 5.0+ moved the compositor into a node group; 4.x used
        # scene.node_tree. Support both so the bakery stays portable.
        if hasattr(scene, "compositing_node_group"):
            tree = bpy.data.node_groups.new("ScalpelComp", "CompositorNodeTree")
            scene.compositing_node_group = tree
        else:
            scene.use_nodes = True
            tree = scene.node_tree
        tree.nodes.clear()
        rl = tree.nodes.new("CompositorNodeRLayers")
        glare = tree.nodes.new("CompositorNodeGlare")
        # Blender 5.x exposes glare settings as menu/value input sockets;
        # older versions used node properties.
        try:
            glare.inputs["Type"].default_value = "Fog Glow"
            glare.inputs["Quality"].default_value = "High"
            glare.inputs["Threshold"].default_value = 0.9
            glare.inputs["Size"].default_value = 0.55
            glare.inputs["Strength"].default_value = 0.35
        except Exception:
            glare.glare_type = "FOG_GLOW"
            glare.quality = "HIGH"
            glare.threshold = 0.9
            glare.size = 7
            try:
                glare.mix = 0.0
            except Exception:
                pass
        comp = None
        if hasattr(scene, "compositing_node_group"):
            tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
            comp = tree.nodes.new("NodeGroupOutput")
        else:
            comp = tree.nodes.new("CompositorNodeComposite")
        tree.links.new(rl.outputs["Image"], glare.inputs["Image"])
        tree.links.new(glare.outputs["Image"], comp.inputs["Image"])
    except Exception as exc:
        print("[assets] compositor skipped:", exc)


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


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
    scale = 1.0 if strong else 0.7
    add_light("Key", (-4.0, -5.0, 5.0), 620 * scale, (1.0, 0.86, 0.78), 4.5)
    add_light("Fill", (4.2, -3.4, 2.2), 320 * scale, (0.42, 0.78, 1.0), 5.0)
    add_light("Rim", (2.0, 4.2, 4.0), 900 * scale, (0.30, 0.90, 1.0), 3.2)
    add_light("Under", (0.0, -2.0, -3.2), 160 * scale, (0.28, 0.55, 0.95), 4.0)


def organ_camera(lens=72, distance=7.4, height=2.1):
    bpy.ops.object.camera_add(location=(0, -distance, height))
    cam = bpy.context.object
    cam.data.lens = lens
    cam.data.sensor_width = 36
    look_at(cam, (0, 0, 0))
    bpy.context.scene.camera = cam
    return cam


def icon_camera(ortho_scale=3.5):
    bpy.ops.object.camera_add(location=(2.6, -5.2, 3.2))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = ortho_scale
    look_at(cam, (0, 0, 0.02))
    bpy.context.scene.camera = cam
    return cam


def scene_bounds():
    """World-space bounds of every mesh/curve in the scene."""
    pts = []
    for obj in bpy.context.scene.objects:
        if obj.type in ("MESH", "CURVE"):
            matrix = obj.matrix_world
            for corner in obj.bound_box:
                pts.append(matrix @ Vector(corner))
    if not pts:
        return (0, 0, 0, 0, 0, 0)
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))


def fit_organ_camera(cam, padding=1.30):
    """Pull the perspective camera close enough that the organ fills the canvas."""
    x0, x1, y0, y1, z0, z1 = scene_bounds()
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
    cz = (z0 + z1) / 2
    width = x1 - x0
    height = z1 - z0
    depth = y1 - y0
    span = max(width, height + depth * 0.35, depth * 0.85)
    fov = 2 * math.atan(cam.data.sensor_width / (2 * cam.data.lens))
    distance = (span * padding / 2) / math.tan(fov / 2)
    direction = cam.location.normalized()
    cam.location = Vector((cx, cy, cz)) + direction * distance
    look_at(cam, (cx, cy, cz))
    return cam


def fit_icon_camera(cam, padding=1.32):
    """Frame the icon with an orthographic camera and centre the subject."""
    x0, x1, y0, y1, z0, z1 = scene_bounds()
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
    cz = (z0 + z1) / 2
    width = x1 - x0
    height = z1 - z0
    depth = y1 - y0
    cam.data.ortho_scale = max(width, height, depth) * padding
    offset = Vector((cx, cy, cz))
    for obj in bpy.context.scene.objects:
        if obj.type in ("MESH", "CURVE"):
            obj.location -= offset
    look_at(cam, (0, 0, 0))
    return cam


def render_to(path, width, height, transparent=True, samples=48):
    scene = setup_render(width, height, transparent, samples)
    is_png = path.lower().endswith(".png")
    scene.render.image_settings.file_format = "PNG" if is_png else "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("[assets] wrote", path)


# ─────────────────────────────────────────────────────────────
# Material helpers
# ─────────────────────────────────────────────────────────────

def make_mat(name, base, roughness=0.4, metallic=0.0, emission=None,
             emission_strength=0.0, subsurface=0.0, coat=0.0, bump=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Coat Weight"].default_value = coat
    if subsurface > 0:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
        bsdf.inputs["Subsurface Radius"].default_value = (0.35, 0.12, 0.08)
        bsdf.inputs["Subsurface Scale"].default_value = 0.18
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if bump > 0:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 9.0
        noise.inputs["Detail"].default_value = 4.0
        noise.inputs["Roughness"].default_value = 0.6
        bump_node = nodes.new("ShaderNodeBump")
        bump_node.inputs["Strength"].default_value = bump
        bump_node.inputs["Distance"].default_value = 0.08
        links.new(noise.outputs["Fac"], bump_node.inputs["Height"])
        links.new(bump_node.outputs["Normal"], bsdf.inputs["Normal"])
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


# ─────────────────────────────────────────────────────────────
# Geometry helpers
# ─────────────────────────────────────────────────────────────

def sphere(name, loc, scale, mat, segments=48, rings=24, noise=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    smooth(obj)
    assign(obj, mat)
    if noise > 0:
        displace(obj, noise)
    return obj


def displace(obj, strength=0.035, size=0.55, kind="CLOUDS"):
    tex = bpy.data.textures.new(obj.name + "_noise", type=kind)
    if kind == "CLOUDS":
        tex.noise_scale = size
        tex.noise_depth = 2
    else:
        tex.noise_scale = size
    mod = obj.modifiers.new("organic", "DISPLACE")
    mod.texture = tex
    mod.strength = strength
    mod.mid_level = 0.5
    mod.texture_coords = "GLOBAL"
    return obj


def displace_marble(obj, strength=0.12, size=0.30, turbulence=8.0, seed=0):
    tex = bpy.data.textures.new(obj.name + "_folds_%d" % seed, type="MARBLE")
    tex.noise_scale = size
    tex.turbulence = turbulence
    tex.noise_depth = 3
    try:
        tex.marble_type = "SOFT"
    except Exception:
        pass
    mod = obj.modifiers.new("folds_%d" % seed, "DISPLACE")
    mod.texture = tex
    mod.strength = strength
    mod.mid_level = 0.5
    mod.texture_coords = "GLOBAL"
    return obj


def tube(name, points, radius, mat, resolution=18, bevel_resolution=4):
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


def torus(name, loc, major, minor, mat, rot=(0, 0, 0), major_segments=48, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor,
        major_segments=major_segments, minor_segments=minor_segments,
        location=loc, rotation=rot
    )
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def cone(name, loc, radius1, radius2, depth, mat, rot=(0, 0, 0), vertices=24):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    smooth(obj)
    assign(obj, mat)
    return obj


def icosphere(name, loc, scale, mat, subdiv=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    smooth(obj)
    assign(obj, mat)
    return obj


# ─────────────────────────────────────────────────────────────
# Organ assets
# ─────────────────────────────────────────────────────────────

def organ_materials():
    return {
        "flesh": make_mat("Flesh", (0.42, 0.045, 0.05), roughness=0.46, subsurface=0.18, coat=0.12, bump=0.14),
        "flesh_light": make_mat("FleshLight", (0.60, 0.12, 0.12), roughness=0.48, subsurface=0.16, bump=0.12),
        "flesh_dark": make_mat("FleshDark", (0.26, 0.022, 0.032), roughness=0.5, subsurface=0.1),
        "vein_red": make_mat("VeinRed", (0.62, 0.03, 0.04), roughness=0.4),
        "vein_blue": make_mat("VeinBlue", (0.05, 0.14, 0.30), roughness=0.4),
        "fat": make_mat("Fat", (0.70, 0.50, 0.30), roughness=0.68, subsurface=0.12),
        "bone": make_mat("Bone", (0.58, 0.52, 0.40), roughness=0.65, subsurface=0.03, bump=0.12),
        "brain": make_mat("Brain", (0.50, 0.30, 0.32), roughness=0.56, subsurface=0.16, bump=0.12),
        "brain_ridge": make_mat("BrainRidge", (0.57, 0.36, 0.37), roughness=0.54, subsurface=0.18, bump=0.1),
        "brain_dark": make_mat("BrainDark", (0.27, 0.13, 0.15), roughness=0.62, bump=0.12),
        "lung": make_mat("Lung", (0.40, 0.08, 0.10), roughness=0.58, subsurface=0.18, bump=0.2),
        "alien": make_mat("Alien", (0.05, 0.34, 0.26), roughness=0.35, subsurface=0.18, coat=0.25, bump=0.14),
        "alien_glow": make_mat("AlienGlow", (0.10, 0.95, 0.68), roughness=0.2, emission=(0.10, 1.0, 0.62), emission_strength=6.0),
        "cyan_glow": make_mat("CyanGlow", (0.20, 0.82, 1.0), roughness=0.2, emission=(0.20, 0.82, 1.0), emission_strength=5.0),
        "red_glow": make_mat("RedGlow", (1.0, 0.12, 0.10), roughness=0.3, emission=(1.0, 0.10, 0.06), emission_strength=4.0),
        "green": make_mat("Green", (0.16, 0.34, 0.10), roughness=0.5, subsurface=0.12, bump=0.12),
        "kidney": make_mat("Kidney", (0.36, 0.07, 0.10), roughness=0.5, subsurface=0.15, bump=0.16),
        "stone": make_mat("Stone", (0.70, 0.50, 0.14), roughness=0.72, bump=0.3),
        "metal": make_mat("Metal", (0.66, 0.74, 0.80), roughness=0.25, metallic=1.0),
        "implant": make_mat("Implant", (0.30, 0.62, 0.82), roughness=0.32, metallic=0.55, coat=0.3),
        "clot": make_mat("Clot", (0.20, 0.015, 0.025), roughness=0.6),
        "uterus": make_mat("Uterus", (0.52, 0.10, 0.12), roughness=0.48, subsurface=0.18, bump=0.14),
    }


def organ_heart(m):
    sphere("VentricleL", (-0.20, 0.02, 0.02), (0.62, 0.54, 0.74), m["flesh"], noise=0.035)
    sphere("VentricleR", (0.22, 0.00, -0.04), (0.50, 0.46, 0.64), m["flesh"], noise=0.035)
    sphere("AtriumL", (-0.30, 0.02, 0.48), (0.30, 0.28, 0.24), m["flesh_light"], noise=0.02)
    sphere("AtriumR", (0.28, 0.02, 0.42), (0.28, 0.26, 0.22), m["flesh_light"], noise=0.02)
    tube("Aorta", [(0.05, 0.05, 0.46), (0.02, 0.02, 0.95), (0.18, 0.08, 1.22), (0.42, 0.02, 1.18)], 0.115, m["flesh_dark"])
    tube("Pulmonary", [(-0.16, 0.06, 0.45), (-0.28, 0.02, 0.86), (-0.20, -0.05, 1.08)], 0.085, m["vein_blue"])
    tube("VenaCava", [(0.38, 0.05, 0.42), (0.42, 0.02, 0.82)], 0.09, m["vein_blue"])
    # coronary vessels on the front
    tube("Coronary1", [(-0.46, -0.46, 0.22), (-0.20, -0.58, 0.02), (0.10, -0.56, -0.20), (0.38, -0.40, -0.42)], 0.026, m["vein_red"])
    tube("Coronary2", [(-0.02, -0.52, 0.42), (0.18, -0.58, 0.12), (0.32, -0.50, -0.12)], 0.020, m["vein_red"])
    tube("Coronary3", [(0.02, -0.48, 0.50), (-0.14, -0.56, 0.24), (-0.30, -0.48, 0.02)], 0.018, m["vein_blue"])
    # small fat pads
    for i in range(4):
        a = -0.7 + i * 0.46
        sphere("Fat%d" % i, (math.cos(a) * 0.40, -0.44, math.sin(a) * 0.30), (0.07, 0.035, 0.05), m["fat"], segments=24, rings=12)


def organ_brain(m):
    # Two flattened hemispheres; layered marble displacement carves the
    # winding gyri so the surface reads as a brain rather than two balls.
    for side, cx in ((-1, -0.215), (1, 0.215)):
        obj = sphere("Hemisphere%d" % side, (cx, 0.01, 0.12), (0.41, 0.50, 0.38), m["brain"], segments=96, rings=48)
        displace_marble(obj, 0.115, 0.30, 8.0, seed=side)
        displace_marble(obj, 0.045, 0.15, 10.0, seed=side + 7)

    # Longitudinal fissure shadow.
    tube("Fissure", [(0.0, -0.44, 0.30), (0.0, -0.08, 0.42), (0.0, 0.36, 0.28)], 0.018, m["brain_dark"])

    # Cerebellum with horizontal folia.
    sphere("Cerebellum", (0.0, -0.28, -0.28), (0.29, 0.22, 0.16), m["brain_dark"], noise=0.02)
    for i in range(5):
        z = -0.40 + i * 0.048
        tube("Folia%d" % i, [(-0.20, -0.40, z), (-0.05, -0.47, z + 0.01), (0.12, -0.43, z), (0.22, -0.33, z - 0.01)], 0.011, m["brain_ridge"], resolution=6, bevel_resolution=2)

    # Brainstem and pons.
    tube("Brainstem", [(0.0, -0.24, -0.34), (0.0, -0.27, -0.56), (0.0, -0.29, -0.76)], 0.09, m["brain_dark"])
    sphere("Pons", (0.0, -0.28, -0.40), (0.10, 0.075, 0.085), m["brain_ridge"], segments=24, rings=12)

    # Holographic markers for the sci-fi treatment.
    sphere("MarkerA", (0.30, -0.44, 0.24), (0.02, 0.02, 0.02), m["cyan_glow"], segments=16, rings=8)
    sphere("MarkerB", (-0.36, -0.40, 0.06), (0.016, 0.016, 0.016), m["cyan_glow"], segments=16, rings=8)


def organ_appendix(m):
    sphere("Cecum", (-0.24, 0.0, 0.30), (0.38, 0.34, 0.34), m["flesh"], noise=0.03)
    tube("Appendix", [(-0.05, 0.0, 0.20), (0.08, -0.02, -0.02), (0.18, -0.04, -0.36), (0.10, -0.06, -0.62)], 0.105, m["flesh_light"])
    sphere("AppendixTip", (0.10, -0.06, -0.62), (0.14, 0.14, 0.17), m["red_glow"], noise=0.02)
    tube("Mesentery", [(-0.18, 0.02, 0.20), (-0.02, 0.0, -0.06), (0.12, -0.02, -0.34)], 0.06, m["fat"])
    tube("AppendixArtery", [(-0.16, -0.08, 0.12), (0.02, -0.10, -0.14), (0.08, -0.10, -0.44)], 0.018, m["vein_red"])


def organ_esophagus(m):
    tube("Esophagus", [(0.0, 0.0, 0.82), (0.10, -0.02, 0.42), (0.02, -0.04, 0.0), (-0.10, -0.02, -0.42), (-0.04, 0.0, -0.82)], 0.22, m["flesh_light"], bevel_resolution=6)
    tube("Lumen", [(0.0, -0.01, 0.80), (0.10, -0.03, 0.42), (0.02, -0.05, 0.0), (-0.10, -0.03, -0.42), (-0.04, -0.01, -0.80)], 0.135, m["flesh_dark"], bevel_resolution=6)
    for i in range(8):
        a = i * math.pi / 4
        x = math.cos(a) * 0.16
        y = math.sin(a) * 0.16 - 0.05
        tube("Muscle%d" % i, [(x, y, 0.78), (x + 0.02, y, 0.20), (x, y, -0.78)], 0.012, m["flesh_dark"])
    tube("Stomach", [(-0.02, -0.02, -0.80), (-0.28, -0.10, -1.02), (-0.52, -0.04, -0.92)], 0.26, m["flesh"], bevel_resolution=6)


def organ_alien_lungs(m):
    sphere("LungL", (-0.34, 0.0, 0.02), (0.34, 0.30, 0.66), m["alien"], noise=0.04)
    sphere("LungR", (0.34, 0.0, 0.02), (0.34, 0.30, 0.66), m["alien"], noise=0.04)
    tube("AlienTrachea", [(0.0, 0.02, 0.62), (0.0, 0.0, 0.30), (-0.12, 0.0, 0.06)], 0.09, m["alien"])
    tube("AlienBronchusR", [(0.0, 0.0, 0.30), (0.20, 0.0, 0.18), (0.34, 0.0, 0.10)], 0.06, m["alien"])
    for side in (-1, 1):
        for i in range(6):
            a = i * 1.05 + (0.2 if side > 0 else 0)
            x = side * (0.34 + math.cos(a) * 0.18)
            y = math.sin(a) * 0.20
            z = -0.30 + (i % 4) * 0.22
            icosphere("Crystal%d_%d" % (side, i), (x, y, z), (0.07, 0.07, 0.16), m["alien_glow"], subdiv=1)
            tube("AlienVein%d_%d" % (side, i), [(side * 0.12, 0.0, 0.20), (x * 0.7, y * 0.7, z * 0.7), (x, y, z)], 0.014, m["cyan_glow"])


def organ_bones(m):
    # Femur with a proper neck, head, trochanters and condyles.
    tube("FemurShaft", [(0.0, 0.0, 0.58), (0.0, 0.03, 0.10), (-0.02, 0.05, -0.34), (0.0, 0.02, -0.58)], 0.115, m["bone"], bevel_resolution=5)
    tube("FemurNeck", [(0.02, 0.0, 0.52), (0.14, -0.02, 0.66), (0.26, -0.04, 0.76)], 0.085, m["bone"])
    sphere("FemurHead", (0.30, -0.04, 0.80), (0.20, 0.20, 0.20), m["bone"])
    sphere("GreaterTrochanter", (0.16, 0.04, 0.46), (0.13, 0.11, 0.17), m["bone"])
    sphere("LesserTrochanter", (0.10, 0.09, 0.30), (0.07, 0.06, 0.08), m["bone"], segments=24, rings=12)
    sphere("CondyleL", (-0.12, 0.0, -0.60), (0.15, 0.17, 0.14), m["bone"])
    sphere("CondyleR", (0.11, 0.0, -0.60), (0.15, 0.17, 0.14), m["bone"])
    sphere("PatellarSurface", (0.0, -0.14, -0.52), (0.15, 0.06, 0.13), m["bone"], segments=24, rings=12)
    # Jagged fracture across the shaft.
    tube("Fracture", [(-0.14, -0.09, 0.12), (-0.04, -0.12, 0.06), (0.03, -0.11, 0.10), (0.13, -0.10, 0.02)], 0.014, m["red_glow"])
    sphere("FractureGlow", (0.02, -0.12, 0.06), (0.09, 0.05, 0.07), m["red_glow"], segments=24, rings=12)


def organ_airway(m):
    tube("Trachea", [(0.0, 0.0, 0.82), (0.0, -0.02, 0.40), (0.0, 0.0, 0.0), (0.0, 0.0, -0.30)], 0.16, m["flesh_light"], bevel_resolution=6)
    tube("AirLumen", [(0.0, -0.02, 0.80), (0.0, -0.04, 0.40), (0.0, -0.02, 0.0), (0.0, -0.02, -0.28)], 0.10, m["flesh_dark"], bevel_resolution=6)
    for i in range(7):
        torus("Cartilage%d" % i, (0.0, 0.0, 0.72 - i * 0.14), 0.17, 0.018, m["flesh_dark"])
    tube("BronchusL", [(0.0, 0.0, -0.24), (-0.20, -0.02, -0.42), (-0.38, 0.0, -0.52)], 0.085, m["flesh_light"])
    tube("BronchusR", [(0.0, 0.0, -0.24), (0.20, -0.02, -0.42), (0.38, 0.0, -0.52)], 0.085, m["flesh_light"])
    sphere("Swelling", (0.0, -0.02, 0.42), (0.19, 0.17, 0.18), m["red_glow"], segments=32, rings=16)


def organ_bloodstream(m):
    tube("Vessel", [(-0.78, 0.0, 0.58), (-0.38, -0.10, 0.18), (0.04, 0.06, -0.06), (0.48, -0.06, -0.30), (0.82, 0.0, -0.62)], 0.26, m["flesh"], bevel_resolution=8)
    # cells on the surface of the vessel
    for i in range(14):
        t = i / 13.0
        x = -0.68 + t * 1.36
        y = -0.24 + math.sin(t * math.pi * 2) * 0.05
        z = 0.50 - t * 1.02 + math.sin(t * math.pi * 3) * 0.10
        sphere("Cell%d" % i, (x, y, z), (0.075, 0.028, 0.075), m["clot"], segments=24, rings=12)
    for i in range(6):
        a = i * 1.1
        sphere("Bubble%d" % i, (math.cos(a) * 0.26, -0.26, math.sin(a) * 0.46), (0.035, 0.035, 0.035), m["cyan_glow"], segments=20, rings=10)
    tube("Branch", [(0.30, 0.0, -0.22), (0.52, 0.12, -0.10), (0.68, 0.20, -0.34)], 0.10, m["flesh"])


def organ_uterus(m):
    sphere("UterusBody", (0.0, 0.0, 0.10), (0.42, 0.36, 0.55), m["uterus"], noise=0.03)
    cylinder("Cervix", (0.0, 0.0, -0.48), 0.18, 0.34, m["flesh_light"])
    tube("TubeL", [(-0.30, 0.0, 0.40), (-0.55, 0.04, 0.56), (-0.78, 0.02, 0.48)], 0.055, m["flesh_light"])
    tube("TubeR", [(0.30, 0.0, 0.40), (0.55, 0.04, 0.56), (0.78, 0.02, 0.48)], 0.055, m["flesh_light"])
    sphere("OvaryL", (-0.82, 0.02, 0.46), (0.13, 0.11, 0.10), m["flesh"], segments=24, rings=12)
    sphere("OvaryR", (0.82, 0.02, 0.46), (0.13, 0.11, 0.10), m["flesh"], segments=24, rings=12)
    tube("UterineArtery", [(-0.20, -0.20, -0.10), (-0.36, -0.24, 0.16), (-0.30, -0.22, 0.40)], 0.02, m["vein_red"])


def organ_hip(m):
    # Pelvic rim: a flattened oval torus with an iliac crest behind it.
    rim = torus("PelvisRim", (0.0, 0.12, 0.38), 0.38, 0.085, m["bone"], rot=(math.radians(90), 0, 0), major_segments=64, minor_segments=16)
    rim.scale = (1.10, 1.0, 0.82)
    tube("IliacCrest", [(-0.40, 0.10, 0.54), (-0.12, 0.05, 0.62), (0.16, 0.06, 0.58), (0.38, 0.10, 0.48)], 0.055, m["bone"])

    # Metal cup and prosthetic head, then the neck and stem.
    torus("SocketRing", (0.02, 0.03, 0.16), 0.23, 0.055, m["implant"], rot=(math.radians(90), 0, 0))
    sphere("ImplantHead", (0.02, -0.05, 0.16), (0.18, 0.16, 0.18), m["implant"])
    tube("ImplantNeck", [(0.02, -0.05, 0.12), (-0.04, -0.06, -0.08), (-0.08, -0.06, -0.22)], 0.095, m["implant"])
    cylinder("FemurStem", (-0.08, -0.06, -0.56), 0.11, 0.56, m["implant"])
    sphere("StemTip", (-0.08, -0.06, -0.84), (0.09, 0.09, 0.09), m["implant"])
    sphere("GreaterTrochanter", (0.16, 0.0, -0.02), (0.14, 0.10, 0.16), m["bone"])
    tube("HipArtery", [(-0.38, -0.05, 0.22), (-0.20, -0.17, 0.06), (0.0, -0.20, -0.06)], 0.018, m["vein_red"])


def organ_chest(m):
    # ribcage
    for i in range(7):
        z = 0.52 - i * 0.17
        width = 0.52 + i * 0.035
        for side in (-1, 1):
            tube("Rib%d_%d" % (i, side), [
                (0.0, 0.22, z + 0.06),
                (side * width * 0.55, 0.04, z + 0.02),
                (side * width, -0.20, z - 0.02),
                (side * width * 0.55, -0.42, z - 0.06)
            ], 0.032, m["bone"])
    box("Sternum", (0.0, -0.42, 0.02), (0.10, 0.06, 0.62), m["bone"], bevel=0.02)
    sphere("ChestTissue", (0.0, 0.0, 0.02), (0.58, 0.34, 0.58), m["flesh"], noise=0.03)
    sphere("HeartBehind", (0.02, -0.06, 0.10), (0.24, 0.18, 0.26), m["flesh_dark"])
    # impalement rod
    cylinder("Rod", (0.0, -0.10, 0.10), 0.035, 1.50, m["metal"], rot=(math.radians(74), 0, math.radians(22)), vertices=16)
    sphere("Blood", (0.18, -0.30, -0.02), (0.12, 0.05, 0.12), m["red_glow"], segments=24, rings=12)


def organ_knee(m):
    cylinder("Femur", (0.0, 0.0, 0.42), 0.13, 0.60, m["bone"])
    sphere("CondyleL", (-0.14, 0.0, 0.08), (0.14, 0.16, 0.16), m["bone"])
    sphere("CondyleR", (0.14, 0.0, 0.08), (0.14, 0.16, 0.16), m["bone"])
    cylinder("Tibia", (0.0, 0.0, -0.42), 0.14, 0.58, m["bone"])
    sphere("Patella", (0.0, -0.24, 0.12), (0.13, 0.07, 0.16), m["bone"])
    tube("ACL", [(-0.10, -0.10, 0.12), (0.02, -0.16, 0.0), (0.12, -0.10, -0.12)], 0.025, m["cyan_glow"])
    tube("PCL", [(0.10, -0.06, 0.10), (0.0, -0.12, -0.02), (-0.10, -0.08, -0.14)], 0.022, m["implant"])
    tube("Meniscus", [(-0.20, -0.10, 0.04), (0.0, -0.18, 0.02), (0.20, -0.10, 0.04)], 0.022, m["fat"])


def organ_kidney(m):
    sphere("KidneyL", (-0.16, 0.0, 0.0), (0.30, 0.22, 0.44), m["kidney"], noise=0.035)
    sphere("KidneyR", (0.16, 0.0, 0.0), (0.28, 0.21, 0.42), m["kidney"], noise=0.035)
    sphere("Hilum", (0.0, -0.16, 0.0), (0.18, 0.10, 0.24), m["flesh_dark"])
    tube("Ureter", [(0.02, -0.12, -0.22), (0.10, -0.06, -0.48), (0.02, 0.0, -0.76)], 0.045, m["flesh_light"])
    tube("RenalArtery", [(-0.16, -0.12, 0.12), (0.0, -0.20, 0.10), (0.18, -0.12, 0.14)], 0.022, m["vein_red"])
    tube("RenalVein", [(-0.16, -0.12, -0.04), (0.0, -0.20, -0.02), (0.18, -0.12, -0.06)], 0.020, m["vein_blue"])
    sphere("Stone", (0.10, -0.18, -0.04), (0.055, 0.035, 0.055), m["stone"], segments=20, rings=10)


def organ_gallbladder(m):
    sphere("Gallbladder", (0.0, 0.0, 0.06), (0.30, 0.26, 0.40), m["green"], noise=0.03)
    tube("Neck", [(0.0, 0.0, -0.28), (-0.06, -0.02, -0.46), (-0.16, 0.0, -0.62)], 0.075, m["green"])
    tube("CysticDuct", [(-0.16, 0.0, -0.62), (-0.02, -0.02, -0.80), (0.16, 0.0, -0.90)], 0.035, m["flesh_light"])
    tube("Artery", [(0.14, -0.10, 0.16), (0.20, -0.16, -0.06), (0.16, -0.12, -0.26)], 0.018, m["vein_red"])
    for i in range(3):
        sphere("Gallstone%d" % i, (-0.06 + i * 0.06, -0.18, -0.18 - i * 0.04), (0.045, 0.03, 0.045), m["stone"], segments=18, rings=9)


ORGAN_BUILDERS = {
    "heart": organ_heart,
    "brain": organ_brain,
    "appendix": organ_appendix,
    "esophagus": organ_esophagus,
    "alien_lungs": organ_alien_lungs,
    "bones": organ_bones,
    "airway": organ_airway,
    "bloodstream": organ_bloodstream,
    "uterus": organ_uterus,
    "hip": organ_hip,
    "chest": organ_chest,
    "knee": organ_knee,
    "kidney": organ_kidney,
    "gallbladder": organ_gallbladder,
}


def build_organ(organ_id):
    clear_objects()
    setup_render(768, 768, True, samples=48)
    cam = organ_camera()
    studio_lights(True)
    m = organ_materials()
    ORGAN_BUILDERS[organ_id](m)
    fit_organ_camera(cam, padding=1.28)
    render_to(os.path.join(ORGAN_DIR, organ_id + ".webp"), 768, 768, True, 48)


# ─────────────────────────────────────────────────────────────
# Instrument icons
# ─────────────────────────────────────────────────────────────

def icon_materials():
    return {
        "steel": make_mat("IconSteel", (0.78, 0.84, 0.90), roughness=0.20, metallic=1.0),
        "dark": make_mat("IconDark", (0.08, 0.10, 0.13), roughness=0.35, metallic=0.4),
        "handle": make_mat("IconHandle", (0.12, 0.28, 0.38), roughness=0.30, metallic=0.2, coat=0.4),
        "cyan": make_mat("IconCyan", (0.20, 0.85, 1.0), roughness=0.2, emission=(0.20, 0.85, 1.0), emission_strength=5.0),
        "green": make_mat("IconGreen", (0.25, 1.0, 0.62), roughness=0.2, emission=(0.25, 1.0, 0.62), emission_strength=4.0),
        "amber": make_mat("IconAmber", (1.0, 0.55, 0.12), roughness=0.25, emission=(1.0, 0.55, 0.12), emission_strength=3.0),
        "red": make_mat("IconRed", (1.0, 0.15, 0.18), roughness=0.25, emission=(1.0, 0.12, 0.15), emission_strength=3.0),
        "white": make_mat("IconWhite", (0.92, 0.95, 0.98), roughness=0.35),
        "wrap": make_mat("IconWrap", (0.86, 0.82, 0.70), roughness=0.65),
    }


def icon_scalpel(m):
    cylinder("Handle", (-0.18, 0, 0), 0.085, 1.15, m["handle"], rot=(0, math.pi / 2, 0))
    for i in range(4):
        torus("Grip%d" % i, (-0.50 + i * 0.16, 0, 0), 0.09, 0.012, m["dark"], rot=(0, math.pi / 2, 0))
    box("Blade", (0.56, 0, 0.02), (0.72, 0.025, 0.10), m["steel"], bevel=0.02)
    cone("Tip", (0.94, 0, 0.02), 0.10, 0.0, 0.30, m["steel"], rot=(0, math.pi / 2, 0), vertices=4)
    sphere("Glint", (0.76, -0.03, 0.09), (0.05, 0.02, 0.02), m["cyan"], segments=16, rings=8)


def icon_sutures(m):
    cylinder("Spool", (-0.30, 0, 0), 0.26, 0.34, m["handle"], rot=(math.pi / 2, 0, 0))
    cylinder("SpoolCore", (-0.30, 0, 0), 0.10, 0.38, m["steel"], rot=(math.pi / 2, 0, 0))
    for i in range(5):
        torus("Thread%d" % i, (-0.30, 0, 0), 0.27 - i * 0.015, 0.018, m["wrap"], rot=(math.pi / 2, 0, 0))
    tube("Thread", [(-0.30, -0.24, 0.0), (-0.05, -0.32, 0.12), (0.24, -0.28, 0.04), (0.46, -0.18, 0.18)], 0.014, m["wrap"])
    tube("Needle", [(0.46, -0.18, 0.18), (0.66, -0.10, 0.30), (0.78, -0.02, 0.34)], 0.018, m["steel"])
    cone("NeedleTip", (0.84, 0.02, 0.36), 0.018, 0.0, 0.12, m["steel"], rot=(0, math.radians(55), 0), vertices=12)


def icon_endoscope(m):
    box("Handle", (-0.52, 0, 0), (0.40, 0.24, 0.24), m["handle"], bevel=0.04)
    cylinder("Lens", (0.10, 0, 0.02), 0.11, 0.20, m["steel"], rot=(0, math.pi / 2, 0))
    tube("Scope", [(-0.30, 0, 0.0), (0.05, 0.04, 0.02), (0.42, 0.0, -0.02), (0.76, 0.08, 0.10)], 0.075, m["dark"])
    sphere("LensGlow", (0.80, 0.08, 0.10), (0.075, 0.075, 0.075), m["cyan"], segments=24, rings=12)
    box("Button", (-0.42, -0.14, 0.12), (0.10, 0.04, 0.05), m["cyan"], bevel=0.01)


def icon_forceps(m):
    tube("ArmL", [(-0.78, 0, 0.0), (-0.30, 0.10, 0.06), (0.24, 0.16, 0.02), (0.72, 0.10, 0.0)], 0.045, m["steel"])
    tube("ArmR", [(-0.78, 0, 0.0), (-0.30, -0.10, 0.06), (0.24, -0.16, 0.02), (0.72, -0.10, 0.0)], 0.045, m["steel"])
    torus("FingerRing", (-0.80, 0, 0), 0.14, 0.035, m["steel"], rot=(0, math.pi / 2, 0))
    cone("TipL", (0.80, 0.08, 0.0), 0.04, 0.0, 0.16, m["steel"], rot=(0, math.pi / 2, 0), vertices=12)
    cone("TipR", (0.80, -0.08, 0.0), 0.04, 0.0, 0.16, m["steel"], rot=(0, math.pi / 2, 0), vertices=12)
    box("Grip", (-0.42, 0, 0.0), (0.20, 0.12, 0.06), m["handle"], bevel=0.02)


def icon_defib(m):
    for side in (-1, 1):
        x = side * 0.34
        cylinder("Paddle%d" % side, (x, 0, 0.10), 0.22, 0.10, m["dark"], rot=(math.pi / 2, 0, 0))
        box("PaddleBody%d" % side, (x, 0, 0.28), (0.30, 0.18, 0.16), m["handle"], bevel=0.04)
        box("Contact%d" % side, (x, 0, 0.02), (0.26, 0.26, 0.025), m["amber"], bevel=0.01)
        tube("Cable%d" % side, [(x, 0.02, 0.34), (x + side * 0.20, 0.10, 0.52), (side * 0.05, 0.06, 0.62)], 0.018, m["dark"])
    sphere("Spark", (0, -0.02, 0.12), (0.08, 0.08, 0.08), m["amber"], segments=20, rings=10)


def icon_clamps(m):
    tube("JawL", [(-0.70, 0, 0.0), (-0.20, 0.10, 0.08), (0.34, 0.04, 0.02), (0.72, 0.0, 0.0)], 0.05, m["steel"])
    tube("JawR", [(-0.70, 0, 0.0), (-0.20, -0.10, 0.08), (0.34, -0.04, 0.02), (0.72, 0.0, 0.0)], 0.05, m["steel"])
    torus("RingL", (-0.78, 0.08, 0), 0.13, 0.028, m["steel"], rot=(0, math.pi / 2, 0))
    torus("RingR", (-0.78, -0.08, 0), 0.13, 0.028, m["steel"], rot=(0, math.pi / 2, 0))
    box("Lock", (-0.06, 0, 0.10), (0.12, 0.10, 0.08), m["cyan"], bevel=0.02)
    for i in range(4):
        cone("Tooth%d" % i, (0.58 + i * 0.045, 0, -0.01), 0.018, 0.0, 0.08, m["steel"], rot=(0, math.pi / 2, 0), vertices=8)


def icon_laser(m):
    box("Body", (-0.34, 0, 0), (0.56, 0.24, 0.20), m["handle"], bevel=0.05)
    cylinder("Barrel", (0.12, 0, 0), 0.09, 0.42, m["dark"], rot=(0, math.pi / 2, 0))
    cylinder("Lens", (0.34, 0, 0), 0.11, 0.06, m["red"], rot=(0, math.pi / 2, 0))
    cylinder("Beam", (0.78, 0, 0), 0.018, 0.80, m["red"], rot=(0, math.pi / 2, 0), vertices=16)
    box("Grip", (-0.38, -0.14, 0), (0.18, 0.06, 0.10), m["cyan"], bevel=0.01)


def icon_retractor(m):
    cylinder("Handle", (-0.54, 0, 0), 0.075, 0.72, m["handle"], rot=(0, math.pi / 2, 0))
    tube("Shaft", [(-0.16, 0, 0), (0.22, 0, 0.02), (0.48, 0, 0.10)], 0.05, m["steel"])
    tube("Hook", [(0.48, 0, 0.10), (0.70, 0, 0.24), (0.68, 0, 0.46), (0.50, 0, 0.54)], 0.04, m["steel"])
    box("Grip", (-0.54, -0.08, 0), (0.30, 0.04, 0.06), m["cyan"], bevel=0.01)


def icon_bonesaw(m):
    box("Handle", (-0.52, 0, 0), (0.48, 0.14, 0.20), m["handle"], bevel=0.05)
    box("Blade", (0.22, 0, 0.04), (0.90, 0.025, 0.18), m["steel"], bevel=0.01)
    for i in range(12):
        cone("Tooth%d" % i, (-0.18 + i * 0.075, 0, -0.09), 0.025, 0.0, 0.10, m["steel"], rot=(0, math.pi, 0), vertices=8)
    box("Spine", (0.22, 0.0, 0.14), (0.92, 0.04, 0.03), m["dark"], bevel=0.01)


def icon_castapp(m):
    cylinder("Roll", (-0.28, 0, 0), 0.24, 0.40, m["wrap"], rot=(math.pi / 2, 0, 0), vertices=32)
    cylinder("Core", (-0.28, 0, 0), 0.09, 0.44, m["handle"], rot=(math.pi / 2, 0, 0))
    tube("Bandage", [(-0.28, -0.22, 0.0), (0.02, -0.34, 0.12), (0.34, -0.22, 0.04), (0.58, -0.02, 0.18)], 0.055, m["wrap"])
    box("Strip", (0.42, -0.10, 0.08), (0.42, 0.18, 0.02), m["wrap"], rot=(0, 0, math.radians(16)), bevel=0.01)
    box("Tab", (0.62, 0.0, 0.16), (0.10, 0.06, 0.02), m["cyan"], bevel=0.01)


def icon_epiinject(m):
    cylinder("Barrel", (-0.10, 0, 0), 0.12, 0.72, m["white"], rot=(0, math.pi / 2, 0), vertices=32)
    cylinder("Plunger", (-0.52, 0, 0), 0.075, 0.28, m["steel"], rot=(0, math.pi / 2, 0))
    cylinder("Liquid", (0.02, 0, 0), 0.10, 0.40, m["red"], rot=(0, math.pi / 2, 0))
    cylinder("Needle", (0.54, 0, 0), 0.018, 0.50, m["steel"], rot=(0, math.pi / 2, 0), vertices=12)
    box("Flange", (-0.48, 0, 0), (0.04, 0.24, 0.06), m["white"], bevel=0.01)
    box("Thumb", (-0.66, 0, 0), (0.04, 0.18, 0.10), m["steel"], bevel=0.01)


def icon_antihist(m):
    sphere("HalfA", (-0.18, 0, 0), (0.28, 0.22, 0.22), m["red"], segments=32, rings=16)
    sphere("HalfB", (0.18, 0, 0), (0.28, 0.22, 0.22), m["white"], segments=32, rings=16)
    cylinder("Band", (0, 0, 0), 0.225, 0.06, m["cyan"], rot=(0, math.pi / 2, 0))
    sphere("Glint", (-0.24, -0.16, 0.14), (0.05, 0.02, 0.03), m["white"], segments=16, rings=8)


def icon_ultrasound(m):
    box("Probe", (-0.18, 0, 0), (0.42, 0.26, 0.18), m["handle"], bevel=0.06)
    box("Head", (0.18, 0, -0.02), (0.22, 0.20, 0.10), m["steel"], bevel=0.03)
    tube("Cable", [(-0.40, 0, 0.04), (-0.62, 0.12, 0.18), (-0.78, 0.0, 0.34)], 0.028, m["dark"])
    for i in range(3):
        torus("Wave%d" % i, (0.42 + i * 0.16, 0, 0), 0.22 + i * 0.12, 0.012, m["cyan"], rot=(math.pi / 2, 0, 0), major_segments=32, minor_segments=8)


def icon_hyperbaric(m):
    cylinder("Chamber", (0.0, 0, 0.0), 0.34, 1.10, m["white"], rot=(0, math.pi / 2, 0), vertices=32)
    sphere("DomeL", (-0.55, 0, 0.0), (0.34, 0.34, 0.34), m["white"], segments=32, rings=16)
    sphere("DomeR", (0.55, 0, 0.0), (0.34, 0.34, 0.34), m["white"], segments=32, rings=16)
    torus("Window", (0.0, -0.30, 0.0), 0.16, 0.025, m["cyan"], rot=(math.pi / 2, 0, 0))
    cylinder("WindowGlass", (0.0, -0.30, 0.0), 0.14, 0.02, m["cyan"], rot=(math.pi / 2, 0, 0))
    box("Base", (0.0, 0, -0.38), (1.10, 0.28, 0.10), m["dark"], bevel=0.02)


def icon_fetalmon(m):
    box("Monitor", (-0.28, 0, 0.04), (0.54, 0.16, 0.40), m["dark"], bevel=0.04)
    box("Screen", (-0.28, -0.09, 0.04), (0.42, 0.02, 0.28), m["green"], bevel=0.01)
    tube("Cable", [(-0.02, 0, -0.14), (0.20, 0.06, -0.24), (0.34, 0.0, -0.38)], 0.02, m["dark"])
    sphere("Probe", (0.38, 0, -0.42), (0.10, 0.08, 0.10), m["steel"], segments=24, rings=12)
    box("Stand", (-0.28, 0, -0.24), (0.10, 0.10, 0.10), m["steel"], bevel=0.01)


def icon_csection(m):
    box("Tray", (0, 0, -0.18), (1.30, 0.62, 0.08), m["dark"], bevel=0.03)
    box("Drape", (0, 0, -0.12), (1.16, 0.50, 0.03), m["green"], bevel=0.02)
    # scalpel
    cylinder("Handle", (-0.30, 0.14, 0.02), 0.05, 0.60, m["handle"], rot=(0, math.pi / 2, 0))
    box("Blade", (0.12, 0.14, 0.04), (0.34, 0.02, 0.06), m["steel"], bevel=0.01)
    # clamp
    tube("ClampL", [(0.10, -0.18, 0.02), (0.34, -0.12, 0.04), (0.58, -0.18, 0.02)], 0.02, m["steel"])
    tube("ClampR", [(0.10, -0.18, 0.02), (0.34, -0.24, 0.04), (0.58, -0.18, 0.02)], 0.02, m["steel"])
    sphere("BloodDrop", (0.24, 0.02, 0.02), (0.04, 0.03, 0.03), m["red"], segments=16, rings=8)


INSTRUMENT_BUILDERS = {
    "scalpel": icon_scalpel,
    "sutures": icon_sutures,
    "endoscope": icon_endoscope,
    "forceps": icon_forceps,
    "defib": icon_defib,
    "clamps": icon_clamps,
    "laser": icon_laser,
    "retractor": icon_retractor,
    "bonesaw": icon_bonesaw,
    "castapp": icon_castapp,
    "epiinject": icon_epiinject,
    "antihist": icon_antihist,
    "ultrasound": icon_ultrasound,
    "hyperbaric": icon_hyperbaric,
    "fetalmon": icon_fetalmon,
    "csection": icon_csection,
}


def build_instrument(instrument_id):
    clear_objects()
    setup_render(512, 512, True, samples=40)
    cam = icon_camera(3.6)
    studio_lights(True)
    m = icon_materials()
    INSTRUMENT_BUILDERS[instrument_id](m)
    fit_icon_camera(cam, padding=1.30)
    render_to(os.path.join(INSTRUMENT_DIR, instrument_id + ".webp"), 512, 512, True, 40)


# ─────────────────────────────────────────────────────────────
# Backgrounds & PWA icons
# ─────────────────────────────────────────────────────────────

def build_menu_background():
    clear_objects()
    setup_render(1600, 1000, False, samples=48)
    bpy.ops.object.camera_add(location=(0, -9.0, 3.6))
    cam = bpy.context.object
    cam.data.lens = 42
    look_at(cam, (0, 0, 1.2))
    bpy.context.scene.camera = cam

    room = make_mat("Room", (0.015, 0.035, 0.055), roughness=0.8)
    floor = make_mat("Floor", (0.02, 0.045, 0.06), roughness=0.55, metallic=0.1)
    table = make_mat("Table", (0.05, 0.09, 0.12), roughness=0.5, metallic=0.2)
    drape = make_mat("Drape", (0.03, 0.18, 0.17), roughness=0.8)
    glow = make_mat("RoomGlow", (0.10, 0.72, 0.95), roughness=0.2, emission=(0.10, 0.72, 0.95), emission_strength=4.0)
    warm = make_mat("RoomWarm", (1.0, 0.62, 0.28), roughness=0.3, emission=(1.0, 0.55, 0.22), emission_strength=2.0)

    box("BackWall", (0, 5.0, 1.0), (18, 0.3, 7.0), room)
    box("Floor", (0, 0, -1.15), (18, 12, 0.2), floor)
    box("Table", (0, 0, 0.15), (4.0, 1.55, 0.30), table, bevel=0.12)
    box("TableDrape", (0, 0, 0.32), (3.7, 1.35, 0.05), drape, bevel=0.04)
    # overhead surgical lamp
    cylinder("LampStem", (0, 0.2, 4.2), 0.06, 1.8, table)
    cylinder("LampBody", (0, 0.2, 3.4), 0.62, 0.18, table)
    cylinder("LampGlow", (0, 0.2, 3.28), 0.52, 0.05, glow)
    # light strips
    box("StripL", (-5.6, 3.2, 2.2), (0.05, 2.6, 0.05), glow)
    box("StripR", (5.6, 3.2, 2.2), (0.05, 2.6, 0.05), glow)
    # bokeh
    for i in range(14):
        x = random.uniform(-7.5, 7.5)
        y = random.uniform(2.0, 4.5)
        z = random.uniform(0.4, 3.6)
        r = random.uniform(0.04, 0.12)
        mat = glow if i % 3 else warm
        sphere("Bokeh%d" % i, (x, y, z), (r, r, r), mat, segments=16, rings=8)
    # side equipment silhouettes
    box("Monitor", (-4.2, 1.0, 1.3), (0.8, 0.3, 0.6), table, bevel=0.03)
    box("MonitorScreen", (-4.2, 0.82, 1.3), (0.62, 0.02, 0.42), glow)
    add_light("RoomKey", (-5, -2, 5), 900, (0.55, 0.85, 1.0), 6.0, (0, 0, 0.5))
    add_light("RoomWarm", (3, -2, 3), 500, (1.0, 0.55, 0.28), 4.0, (0, 0, 0.5))
    add_light("LampLight", (0, 0.2, 3.2), 1400, (0.85, 0.95, 1.0), 2.2, (0, 0, 0.2))
    render_to(os.path.join(BG_DIR, "menu.webp"), 1600, 1000, False, 48)


def build_field_background():
    clear_objects()
    setup_render(1600, 1000, False, samples=48)
    bpy.ops.object.camera_add(location=(0, 0, 9.0))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 7.2
    look_at(cam, (0, 0, 0))
    bpy.context.scene.camera = cam

    cloth = make_mat("FieldCloth", (0.010, 0.038, 0.042), roughness=0.9)
    cloth2 = make_mat("FieldCloth2", (0.018, 0.058, 0.062), roughness=0.86)
    tissue = make_mat("FieldTissue", (0.16, 0.016, 0.024), roughness=0.62, subsurface=0.1, bump=0.22)
    tissue2 = make_mat("FieldTissue2", (0.26, 0.030, 0.038), roughness=0.58, subsurface=0.08, bump=0.26)
    ring = make_mat("FieldRing", (0.20, 0.28, 0.31), roughness=0.42, metallic=0.75)
    steel = make_mat("FieldSteel", (0.60, 0.68, 0.74), roughness=0.3, metallic=1.0)
    gauze = make_mat("FieldGauze", (0.55, 0.54, 0.47), roughness=0.9)
    cyan = make_mat("FieldCyan", (0.2, 0.85, 1.0), roughness=0.2, emission=(0.2, 0.85, 1.0), emission_strength=3.0)

    box("Cloth", (0, 0, -0.12), (8.6, 5.8, 0.10), cloth)
    # folded cloth layers
    box("FoldL", (-3.2, 0.0, -0.05), (1.8, 5.4, 0.12), cloth2, rot=(0, 0, math.radians(2)))
    box("FoldR", (3.2, 0.0, -0.05), (1.8, 5.4, 0.12), cloth2, rot=(0, 0, math.radians(-2)))
    torus("IncisionRing", (0, 0, 0.0), 2.55, 0.13, ring, major_segments=80, minor_segments=16)
    cylinder("Tissue", (0, 0, -0.02), 2.45, 0.10, tissue, vertices=64)
    # tissue texture / vessels
    for i in range(9):
        a = i * 0.7
        r = 0.4 + i * 0.18
        tube("TissueVessel%d" % i, [
            (math.cos(a) * r, math.sin(a) * r, 0.04),
            (math.cos(a + 0.5) * (r + 0.2), math.sin(a + 0.5) * (r + 0.2), 0.05),
            (math.cos(a + 0.9) * (r + 0.4), math.sin(a + 0.9) * (r + 0.4), 0.04)
        ], 0.025, tissue2)
    sphere("TissueClot", (0.6, -0.5, 0.03), (0.22, 0.14, 0.05), tissue2, segments=24, rings=12)
    # instruments resting on the drape
    cylinder("ScalpelHandle", (-3.1, -2.1, 0.06), 0.06, 1.2, steel, rot=(0, math.pi / 2, math.radians(18)))
    box("ScalpelBlade", (-2.4, -1.9, 0.08), (0.55, 0.03, 0.08), steel, rot=(0, 0, math.radians(18)), bevel=0.01)
    box("Gauze", (2.7, -2.0, 0.03), (0.7, 0.45, 0.05), gauze, rot=(0, 0, math.radians(-12)), bevel=0.02)
    tube("Clamp", [(2.4, 1.9, 0.05), (2.8, 2.2, 0.06), (3.2, 1.9, 0.05)], 0.03, steel)
    sphere("StatusLight", (-3.8, 2.4, 0.08), (0.07, 0.07, 0.03), cyan, segments=16, rings=8)
    add_light("FieldKey", (-3, -4, 6), 380, (0.75, 0.90, 1.0), 6.0, (0, 0, 0))
    add_light("FieldRim", (3, 3, 4), 220, (0.2, 0.7, 0.8), 4.0, (0, 0, 0))
    add_light("FieldWarm", (0, 0, 5), 120, (1.0, 0.55, 0.35), 3.0, (0, 0, 0))
    render_to(os.path.join(BG_DIR, "field.webp"), 1600, 1000, False, 48)


def build_icon():
    clear_objects()
    setup_render(512, 512, False, samples=48)
    cam = icon_camera(3.2)
    studio_lights(True)
    m = icon_materials()
    bg = make_mat("IconBG", (0.012, 0.035, 0.06), roughness=0.5, metallic=0.15)
    # Full-bleed backdrop behind the subject.
    box("Backdrop", (0, 1.6, 0), (24, 0.3, 24), bg)

    icon_scalpel(m)

    # Holographic reticle behind the scalpel.
    ring_mat = make_mat("IconReticle", (0.20, 0.85, 1.0), roughness=0.2, emission=(0.20, 0.85, 1.0), emission_strength=5.0)
    torus("Reticle", (0, 0.55, 0.30), 1.00, 0.012, ring_mat, rot=(math.radians(90), 0, 0), major_segments=96, minor_segments=8)
    for i in range(4):
        ang = math.radians(45 + i * 90)
        box("Tick%d" % i, (math.cos(ang) * 1.00, 0.55, 0.30 + math.sin(ang) * 1.00), (0.03, 0.03, 0.12), ring_mat, rot=(0, ang, 0))

    # Group the scalpel so it can be posed diagonally without fighting
    # the individual part rotations.
    bpy.ops.object.empty_add(location=(0, 0, 0.30))
    root = bpy.context.object
    root.name = "ScalpelRig"
    for obj in list(bpy.context.scene.objects):
        if obj.name in ("Handle", "Blade", "Tip", "Glint") or obj.name.startswith("Grip"):
            obj.parent = root
            obj.matrix_parent_inverse = root.matrix_world.inverted()
    root.scale = (1.12, 1.12, 1.12)
    root.rotation_euler = (math.radians(-6), 0, math.radians(40))

    # Near-frontal camera keeps the icon balanced and fills the square.
    cam.location = (0, -8.0, 0.9)
    cam.data.ortho_scale = 2.7
    look_at(cam, (0, 0, 0.18))
    render_to(os.path.join(ICON_DIR, "icon-512.png"), 512, 512, False, 48)

    # 192px variant, downscaled from the same render.
    img = bpy.data.images.load(os.path.join(ICON_DIR, "icon-512.png"))
    img.scale(192, 192)
    img.filepath_raw = os.path.join(ICON_DIR, "icon-192.png")
    img.file_format = "PNG"
    img.save()

    # Maskable icon: zoom out so the scalpel stays inside the safe circle.
    cam.data.ortho_scale = 3.5
    render_to(os.path.join(ICON_DIR, "icon-maskable-512.png"), 512, 512, False, 48)


# ─────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────

def run(targets):
    if "organs" in targets or "all" in targets:
        organ_targets = list(ORGAN_BUILDERS.keys())
    else:
        organ_targets = [t for t in targets if t in ORGAN_BUILDERS]
    for organ_id in organ_targets:
        build_organ(organ_id)

    if "instruments" in targets or "all" in targets:
        instrument_targets = list(INSTRUMENT_BUILDERS.keys())
    else:
        instrument_targets = [t for t in targets if t in INSTRUMENT_BUILDERS]
    for instrument_id in instrument_targets:
        build_instrument(instrument_id)

    if "field" in targets or "backgrounds" in targets or "all" in targets:
        build_field_background()
    if "menu" in targets or "backgrounds" in targets or "all" in targets:
        build_menu_background()
    if "icon" in targets or "icons" in targets or "all" in targets:
        build_icon()


if __name__ == "__main__":
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else ["all"]
    print("[assets] targets:", args)
    run(args)
    print("[assets] done")
