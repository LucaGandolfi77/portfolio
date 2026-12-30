"""Payamazadi — Persian glass Shamseh & iwan for Blender 5.3 (headless).

Usage:
  blender -b -P projects/payamazadi/blender/build_payamazadi.py
  blender -b -P projects/payamazadi/blender/build_payamazadi.py -- --quick
  blender -b -P projects/payamazadi/blender/build_payamazadi.py -- --og-only

Normal run writes:
  models3d/payamazadi.glb
  assets/payam/hero.webp
  assets/payam/og.webp
  assets/payam/state-{idle,seeking,connected,error}.webp
  assets/payam/turntable/payam-00.webp .. payam-23.webp

With --quick only a small preview is written to the system temp directory.
"""
import bpy
import math
import os
import shutil
import subprocess
import sys
import tempfile
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, '..'))
QUICK = '--quick' in sys.argv
OG_ONLY = '--og-only' in sys.argv
FRAME_COUNT = 24

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'payam-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'payam')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 240, 300
    HERO_W, HERO_H = 400, 500
    OG_W, OG_H = 600, 315
    STATE_W, STATE_H = 300, 375
    FRAMES = [0, 6, 12, 18]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'payam')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'payam-blender-png')
    SAMPLES = 28
    FRAME_W, FRAME_H = 360, 450
    HERO_W, HERO_H = 900, 1125
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 600, 750
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}


# --------------------------------------------------------------------- helpers

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04 if QUICK else 0.025
    sc.cycles.max_bounces = 9
    sc.cycles.transmission_bounces = 9
    sc.cycles.glossy_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 12
    sc.cycles.caustics_reflective = True
    sc.cycles.caustics_refractive = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 30
    sc.render.film_transparent = False
    sc.render.threads_mode = 'AUTO'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = -0.05
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
                  volume_absorption=None, volume_density=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    inputs = bsdf.inputs
    inputs['Base Color'].default_value = (*color, 1.0)
    inputs['Metallic'].default_value = metallic
    inputs['Roughness'].default_value = roughness
    if 'IOR' in inputs:
        inputs['IOR'].default_value = ior
    if 'Coat Weight' in inputs and coat:
        inputs['Coat Weight'].default_value = coat
        inputs['Coat Roughness'].default_value = coat_roughness
    if 'Transmission Weight' in inputs and transmission:
        inputs['Transmission Weight'].default_value = transmission
    if emission is not None:
        if 'Emission Color' in inputs:
            inputs['Emission Color'].default_value = (*emission, 1.0)
        if 'Emission Strength' in inputs:
            inputs['Emission Strength'].default_value = emission_strength
    if alpha < 1.0 and 'Alpha' in inputs:
        inputs['Alpha'].default_value = alpha
    if volume_absorption is not None and volume_density > 0:
        out = nodes.get('Material Output')
        vol = nodes.new('ShaderNodeVolumeAbsorption')
        vol.inputs['Color'].default_value = (*volume_absorption, 1.0)
        vol.inputs['Density'].default_value = volume_density
        links.new(vol.outputs['Volume'], out.inputs['Volume'])
    m.diffuse_color = (*color, 1.0)
    return m


def set_material_glow(mat, base_color, emission_color, strength):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if not bsdf:
        return
    bsdf.inputs['Base Color'].default_value = (*base_color, 1.0)
    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*emission_color, 1.0)
    if 'Emission Strength' in bsdf.inputs:
        bsdf.inputs['Emission Strength'].default_value = strength


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


def smooth(obj, angle=35):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.shade_smooth()
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    obj.select_set(False)


def bevel(obj, width=0.04, segments=3, angle=None):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE' if angle is not None else 'NONE'
    if angle is not None:
        mod.angle_limit = math.radians(angle)
    mod.harden_normals = True
    try:
        wn = obj.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True
        wn.weight = 50
    except Exception:
        pass
    return mod


def rounded_box(name, dims, loc, mat, coll, radius=0.06, segments=5, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if radius > 0:
        bevel(obj, radius, segments)
    smooth(obj, 32)
    return obj


def cylinder(name, radius, depth, loc, mat, coll, vertices=40, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 40)
    return obj


def sphere(name, radius, loc, mat, coll, segments=28, rings=14, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=64, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def rod_between(name, p1, p2, radius, mat, coll):
    a = Vector(p1)
    b = Vector(p2)
    delta = b - a
    length = max(0.001, delta.length)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=radius, depth=length, location=(a + b) / 2)
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = delta.to_track_quat('Z', 'Y')
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 50)
    return obj


def arch_curve(name, points, bevel_depth, mat, coll):
    curve = bpy.data.curves.new(name + 'Curve', 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 12
    curve.bevel_depth = bevel_depth
    curve.bevel_resolution = 6
    curve.use_fill_caps = True
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for i, (x, y, z) in enumerate(points):
        spline.points[i].co = (x, y, z, 1)
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception:
        pass
    obj.select_set(False)
    smooth(obj, 50)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 68
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -8.6, 0.15)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, 0.02)
    con = cam.constraints.new('TRACK_TO')
    con.target = target
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    sc.camera = cam

    def area(name, loc, energy, size, color):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.shape = 'DISK'
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        c = lo.constraints.new('TRACK_TO')
        c.target = target
        c.track_axis = 'TRACK_NEGATIVE_Z'
        c.up_axis = 'UP_Y'
        return lo

    area('Key', (-3.4, -5.6, 5.2), 210, 4.2, (1.0, 0.97, 0.92))
    area('FillTurquoise', (4.2, -3.8, 2.6), 120, 3.6, (0.22, 0.82, 0.88))
    area('FillLapis', (-4.4, -3.0, 0.2), 95, 3.2, (0.24, 0.36, 0.92))
    area('RimSaffron', (2.8, 1.2, 4.2), 160, 2.8, (1.0, 0.72, 0.28))
    area('RimPomegranate', (-3.0, 1.2, 0.8), 120, 2.4, (0.92, 0.26, 0.38))
    area('FrontSoft', (0, -6.6, 1.8), 42, 4.6, (0.95, 0.97, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.012, 0.02, 0.06, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropGradient')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.005, 0.01, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.02
        e0.color = (0.004, 0.009, 0.032, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.015, 0.04, 0.16, 1.0)
        e2 = ramp.color_ramp.elements.new(0.74)
        e2.color = (0.08, 0.035, 0.2, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.012, 0.14, 0.18, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.26
        gold = nodes.new('ShaderNodeValToRGB')
        gold.color_ramp.elements[0].position = 0.05
        gold.color_ramp.elements[0].color = (0.09, 0.03, 0.02, 1.0)
        gold.color_ramp.elements[1].position = 0.95
        gold.color_ramp.elements[1].color = (0.11, 0.075, 0.015, 1.0)
        links.new(sep.outputs['X'], gold.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(gold.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.65
    bpy.ops.mesh.primitive_plane_add(size=18, location=(0, 3.2, 0.0), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.name = 'StudioBackdrop'
    plane.data.materials.append(m)
    move_to(plane, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'arch': make_material('ArchGlass', (0.42, 0.78, 0.86), roughness=0.04, ior=1.46, coat=0.6,
                              coat_roughness=0.02, transmission=0.94,
                              volume_absorption=(0.14, 0.62, 0.74), volume_density=0.2),
        'arch_trim': make_material('ArchTrim', (0.55, 0.40, 0.14), metallic=1.0, roughness=0.22, coat=0.4,
                                   emission=(0.9, 0.6, 0.16), emission_strength=0.55),
        'star_lapis': make_material('StarLapis', (0.12, 0.22, 0.68), roughness=0.05, ior=1.46, coat=0.6,
                                    coat_roughness=0.02, transmission=0.9,
                                    volume_absorption=(0.1, 0.22, 0.78), volume_density=0.4),
        'star_turquoise': make_material('StarTurquoise', (0.25, 0.84, 0.88), roughness=0.045, ior=1.46, coat=0.65,
                                        coat_roughness=0.02, transmission=0.92,
                                        volume_absorption=(0.16, 0.68, 0.76), volume_density=0.32),
        'petal_turquoise': make_material('PetalTurquoise', (0.26, 0.85, 0.88), roughness=0.12, coat=0.75, transmission=0.22,
                                         emission=(0.24, 0.84, 0.88), emission_strength=1.25),
        'petal_saffron': make_material('PetalSaffron', (1.0, 0.72, 0.25), roughness=0.12, coat=0.75, transmission=0.22,
                                       emission=(1.0, 0.68, 0.22), emission_strength=1.25),
        'petal_pomegranate': make_material('PetalPomegranate', (0.94, 0.3, 0.42), roughness=0.12, coat=0.75, transmission=0.22,
                                           emission=(0.95, 0.28, 0.4), emission_strength=1.2),
        'petal_mint': make_material('PetalMint', (0.34, 0.95, 0.72), roughness=0.12, coat=0.75, transmission=0.22,
                                    emission=(0.32, 0.95, 0.7), emission_strength=1.2),
        'glass_card': make_material('GlassTablet', (0.7, 0.86, 0.95), roughness=0.05, ior=1.45, coat=0.55,
                                    transmission=0.92, volume_absorption=(0.24, 0.42, 0.8), volume_density=0.22),
        'node_saffron': make_material('NodeSaffron', (1.0, 0.72, 0.25), roughness=0.14, coat=0.5,
                                      emission=(1.0, 0.68, 0.22), emission_strength=2.4),
        'node_turquoise': make_material('NodeTurquoise', (0.26, 0.85, 0.88), roughness=0.14, coat=0.5,
                                        emission=(0.24, 0.84, 0.88), emission_strength=2.4),
        'node_mint': make_material('NodeMint', (0.34, 0.95, 0.72), roughness=0.14, coat=0.5,
                                   emission=(0.32, 0.95, 0.7), emission_strength=2.4),
        'node_pomegranate': make_material('NodePomegranate', (0.94, 0.3, 0.42), roughness=0.14, coat=0.5,
                                          emission=(0.95, 0.28, 0.4), emission_strength=2.4),
        'core': make_material('MessageCore', (0.55, 0.9, 0.95), roughness=0.14,
                              emission=(0.5, 0.9, 0.95), emission_strength=3.6),
        'ring_gold': make_material('GoldRing', (0.62, 0.45, 0.15), metallic=1.0, roughness=0.18, coat=0.4,
                                   emission=(1.0, 0.72, 0.25), emission_strength=1.5),
        'filament': make_material('GoldFilament', (0.62, 0.45, 0.15), metallic=1.0, roughness=0.22, coat=0.3,
                                  emission=(1.0, 0.72, 0.25), emission_strength=1.1),
        'dash_light': make_material('DashLight', (0.82, 0.95, 1.0), roughness=0.2,
                                    emission=(0.72, 0.92, 1.0), emission_strength=1.25),
        'metal_mid': make_material('MetalMid', (0.4, 0.48, 0.64), metallic=1.0, roughness=0.2, coat=0.2),
    }
    return MATS


# ---------------------------------------------------------------------- model

def build_drop(name, loc, radius, mat, coll, objs):
    objs.append(sphere(name, radius, loc, mat, coll, segments=20, rings=10))


def build_scene_objects(sc):
    coll = bpy.data.collections.new('PayamScene')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('PayamRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []

    # ---- Persian arch (iwan) frame --------------------------------------
    arch_y = 0.42
    radius = 1.02
    base_z = 0.12
    arc_points = []
    for i in range(29):
        angle = math.pi - (math.pi * i / 28)
        arc_points.append((math.cos(angle) * radius, arch_y, base_z + math.sin(angle) * radius))
    arch = arch_curve('PersianArch', arc_points, 0.10, M['arch'], coll)
    objs.append(arch)
    inner_points = []
    for i in range(25):
        angle = math.pi - (math.pi * i / 24)
        inner_points.append((math.cos(angle) * (radius - 0.19), arch_y - 0.02, base_z + math.sin(angle) * (radius - 0.19)))
    arch_trim = arch_curve('PersianArchTrim', inner_points, 0.022, M['arch_trim'], coll)
    objs.append(arch_trim)
    for sx in (-1, 1):
        column = rounded_box(f'ArchColumn_{sx}', (0.22, 0.28, 1.42), (sx * radius, arch_y, -0.49),
                             M['arch'], coll, radius=0.09, segments=6)
        objs.append(column)
        trim = rounded_box(f'ArchColumnTrim_{sx}', (0.045, 0.32, 1.36), (sx * (radius - 0.13), arch_y - 0.04, -0.49),
                           M['arch_trim'], coll, radius=0.02, segments=3)
        objs.append(trim)
        cap = rounded_box(f'ArchColumnCap_{sx}', (0.32, 0.34, 0.12), (sx * radius, arch_y, -0.98),
                          M['arch_trim'], coll, radius=0.05, segments=4)
        objs.append(cap)
    base = rounded_box('ArchBase', (2.62, 0.36, 0.16), (0, arch_y + 0.02, -1.12), M['arch'], coll,
                       radius=0.08, segments=6)
    objs.append(base)

    # ---- Shamseh medallion: two overlapping 8-point star glass layers ---
    center = (0.0, -0.14, -0.02)
    star_a = rounded_box('ShamsehStarA', (1.32, 0.16, 1.32), (center[0], center[1], center[2]),
                         M['star_lapis'], coll, radius=0.18, segments=7,
                         rotation=(0, math.radians(45), 0))
    star_b = rounded_box('ShamsehStarB', (1.32, 0.14, 1.32), (center[0], center[1] - 0.04, center[2]),
                         M['star_turquoise'], coll, radius=0.18, segments=7,
                         rotation=(0, 0, 0))
    objs.extend([star_a, star_b])

    # Central glass disc and gold ring.
    disc = cylinder('MedallionDisc', 0.47, 0.12, (0, -0.28, center[2]), M['star_lapis'], coll,
                    vertices=56, rotation=(math.radians(90), 0, 0), bevel_width=0.03)
    objs.append(disc)
    gold_ring = torus('GoldRingOuter', 0.5, 0.032, (0, -0.36, center[2]), M['ring_gold'], coll,
                      rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=12)
    objs.append(gold_ring)
    inner_ring = torus('GoldRingInner', 0.31, 0.024, (0, -0.37, center[2]), M['ring_gold'], coll,
                       rotation=(math.radians(90), 0, 0), major_segments=56, minor_segments=10)
    objs.append(inner_ring)

    # Glowing message core.
    core = sphere('MessageCore', 0.17, (0, -0.42, center[2]), M['core'], coll, segments=32, rings=16,
                  scale=(1.0, 0.62, 1.0))
    objs.append(core)
    core_ring = torus('CoreHalo', 0.24, 0.018, (0, -0.4, center[2]), M['ring_gold'], coll,
                      rotation=(math.radians(90), 0, 0), major_segments=48, minor_segments=8)
    objs.append(core_ring)

    # 8 radial petals around the core (4 turquoise, 2 saffron, 2 pomegranate).
    petal_mats = ['petal_turquoise', 'petal_saffron', 'petal_turquoise', 'petal_pomegranate',
                  'petal_turquoise', 'petal_saffron', 'petal_turquoise', 'petal_pomegranate']
    for i in range(8):
        angle = i * math.pi / 4
        r = 0.74
        x = math.sin(angle) * r
        z = center[2] + math.cos(angle) * r
        petal = rounded_box(f'ShamsehPetal_{i}', (0.16, 0.1, 0.36), (x, -0.3, z), M[petal_mats[i]], coll,
                            radius=0.075, segments=5, rotation=(0, angle, 0))
        objs.append(petal)
        dot = sphere(f'PetalDot_{i}', 0.035, (math.sin(angle) * 0.57, -0.38, center[2] + math.cos(angle) * 0.57),
                     M['dash_light'], coll, segments=12, rings=6)
        objs.append(dot)

    # Small 8-point star accents between petals.
    for i in range(8):
        angle = i * math.pi / 4 + math.pi / 8
        x = math.sin(angle) * 0.88
        z = center[2] + math.cos(angle) * 0.88
        accent = rounded_box(f'StarPoint_{i}', (0.15, 0.07, 0.15), (x, -0.22, z), M['arch_trim'], coll,
                             radius=0.04, segments=4, rotation=(0, angle + math.pi / 4, 0))
        objs.append(accent)

    # ---- Mesh constellation: glass nodes around the medallion ------------
    node_specs = [
        ('NodeA', (-1.28, -0.26, 0.78), 0.115, 'node_turquoise', (-0.72, -0.22, 0.46)),
        ('NodeB', (1.26, -0.24, 0.72), 0.1, 'node_saffron', (0.72, -0.22, 0.46)),
        ('NodeC', (-1.3, -0.3, -0.62), 0.095, 'node_mint', (-0.68, -0.24, -0.38)),
        ('NodeD', (1.3, -0.28, -0.66), 0.11, 'node_pomegranate', (0.7, -0.24, -0.4)),
        ('NodeE', (0.06, -0.34, 1.3), 0.095, 'node_saffron', (0.04, -0.24, 0.86)),
        ('NodeF', (-0.08, -0.3, -1.34), 0.085, 'node_turquoise', (-0.04, -0.24, -0.86)),
    ]
    for name, loc, r, mat, target in node_specs:
        node = sphere(name, r, loc, M[mat], coll, segments=22, rings=11)
        objs.append(node)
        halo = torus(name + 'Halo', r * 1.55, 0.016, loc, M['filament'], coll,
                     rotation=(math.radians(90), 0, 0), major_segments=32, minor_segments=8)
        objs.append(halo)
        rod = rod_between(name + 'Link', target, loc, 0.014, M['filament'], coll)
        objs.append(rod)

    # ---- Floating glass message tablets --------------------------------
    def build_tablet(name, loc, rot, accent_mat, variant):
        tile = rounded_box(name, (0.82, 0.1, 0.46), loc, M['glass_card'], coll, radius=0.11, segments=6, rotation=rot)
        objs.append(tile)
        spine = rounded_box(name + 'Spine', (0.055, 0.035, 0.32),
                            (loc[0] - 0.31, loc[1] - 0.07, loc[2]), accent_mat, coll,
                            radius=0.026, segments=3, rotation=rot)
        objs.append(spine)
        offsets = [[0.12, 0.22, 0.16, 0.26, 0.14], [0.2, 0.11, 0.24, 0.15, 0.2], [0.16, 0.25, 0.13, 0.2, 0.12]][variant % 3]
        for j, w in enumerate(offsets):
            z = loc[2] + 0.13 - j * 0.065
            dash = rounded_box(f'{name}Line{j}', (w, 0.022, 0.032), (loc[0] - 0.17 + w / 2, loc[1] - 0.065, z),
                               M['dash_light'], coll, radius=0.016, segments=3, rotation=rot)
            objs.append(dash)
        dot = sphere(name + 'Dot', 0.032, (loc[0] + 0.29, loc[1] - 0.075, loc[2] + 0.14), accent_mat, coll,
                     segments=14, rings=7)
        objs.append(dot)

    build_tablet('MessageTabletA', (-1.26, -0.36, 1.06), (math.radians(5), math.radians(-12), 0),
                 M['node_saffron'], 0)
    build_tablet('MessageTabletB', (1.22, -0.34, 0.98), (math.radians(-4), math.radians(11), 0),
                 M['node_turquoise'], 1)
    build_tablet('MessageTabletC', (1.18, -0.4, -1.0), (math.radians(5), math.radians(-9), 0),
                 M['node_pomegranate'], 2)

    # Small droplets for depth.
    for i, (loc, r, mat) in enumerate([((0.18, -0.46, 1.12), 0.055, 'node_pomegranate'),
                                        ((-0.42, -0.36, -1.12), 0.05, 'node_saffron'),
                                        ((1.02, -0.42, 0.1), 0.042, 'node_mint'),
                                        ((-1.12, -0.42, 0.04), 0.042, 'node_turquoise')]):
        build_drop(f'Drop_{i}', loc, r, M[mat], coll, objs)

    parent_all(root, objs)
    return coll, root, objs, {'core': core, 'core_ring': core_ring}


# --------------------------------------------------------------------- states

STATE_PALETTES = {
    'idle': {
        'turquoise': (0.24, 0.84, 0.88), 'saffron': (1.0, 0.7, 0.24), 'pomegranate': (0.94, 0.3, 0.42),
        'mint': (0.34, 0.95, 0.72), 'core': (0.5, 0.9, 0.95), 'core_strength': 3.4,
        'petal': 1.25, 'node': 2.4, 'ring': (1.0, 0.72, 0.25), 'ring_strength': 1.5,
        'trim': (0.9, 0.6, 0.16), 'trim_strength': 0.55,
    },
    'seeking': {
        'turquoise': (0.35, 0.78, 0.98), 'saffron': (1.0, 0.78, 0.3), 'pomegranate': (0.96, 0.42, 0.34),
        'mint': (0.45, 0.9, 0.8), 'core': (1.0, 0.76, 0.3), 'core_strength': 4.6,
        'petal': 1.7, 'node': 3.0, 'ring': (1.0, 0.78, 0.3), 'ring_strength': 2.6,
        'trim': (1.0, 0.72, 0.25), 'trim_strength': 1.1,
    },
    'connected': {
        'turquoise': (0.3, 1.0, 0.88), 'saffron': (0.65, 1.0, 0.72), 'pomegranate': (0.4, 0.98, 0.72),
        'mint': (0.34, 1.0, 0.7), 'core': (0.44, 1.0, 0.78), 'core_strength': 5.2,
        'petal': 1.9, 'node': 3.8, 'ring': (0.42, 1.0, 0.76), 'ring_strength': 3.0,
        'trim': (0.46, 0.98, 0.76), 'trim_strength': 1.4,
    },
    'error': {
        'turquoise': (1.0, 0.36, 0.44), 'saffron': (1.0, 0.48, 0.38), 'pomegranate': (1.0, 0.32, 0.38),
        'mint': (1.0, 0.45, 0.48), 'core': (1.0, 0.34, 0.42), 'core_strength': 4.0,
        'petal': 1.4, 'node': 2.8, 'ring': (1.0, 0.34, 0.42), 'ring_strength': 2.4,
        'trim': (1.0, 0.4, 0.42), 'trim_strength': 1.1,
    },
}


def apply_state(state):
    M = MATS
    pal = STATE_PALETTES.get(state, STATE_PALETTES['idle'])
    set_material_glow(M['petal_turquoise'], pal['turquoise'], pal['turquoise'], pal['petal'])
    set_material_glow(M['petal_saffron'], pal['saffron'], pal['saffron'], pal['petal'])
    set_material_glow(M['petal_pomegranate'], pal['pomegranate'], pal['pomegranate'], pal['petal'])
    set_material_glow(M['petal_mint'], pal['mint'], pal['mint'], pal['petal'])
    set_material_glow(M['node_turquoise'], pal['turquoise'], pal['turquoise'], pal['node'])
    set_material_glow(M['node_saffron'], pal['saffron'], pal['saffron'], pal['node'])
    set_material_glow(M['node_pomegranate'], pal['pomegranate'], pal['pomegranate'], pal['node'])
    set_material_glow(M['node_mint'], pal['mint'], pal['mint'], pal['node'])
    set_material_glow(M['core'], pal['core'], pal['core'], pal['core_strength'])
    set_material_glow(M['ring_gold'], pal['ring'], pal['ring'], pal['ring_strength'])
    set_material_glow(M['filament'], pal['ring'], pal['ring'], max(0.5, pal['ring_strength'] * 0.55))
    set_material_glow(M['arch_trim'], pal['trim'], pal['trim'], pal['trim_strength'])


# ---------------------------------------------------------------- export/render

def render_png(sc, path, width, height, transparent=False, backdrop=None):
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    if backdrop is not None:
        backdrop.hide_render = transparent
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def convert_webp(png_path, webp_path, quality=82, alpha=True):
    cwebp = shutil.which('cwebp')
    if cwebp:
        cmd = [cwebp, '-quiet', '-q', str(quality), png_path, '-o', webp_path]
        if alpha:
            cmd[1:1] = ['-alpha_q', '90']
        subprocess.run(cmd, check=True)
        print('WEBP', webp_path, os.path.getsize(webp_path), 'bytes')
    else:
        target = os.path.splitext(webp_path)[0] + '.png'
        shutil.copyfile(png_path, target)
        print('PNG (cwebp missing)', target)


def export_glb(root, filepath):
    bpy.ops.object.select_all(action='DESELECT')

    def select_tree(obj):
        obj.select_set(True)
        for child in obj.children:
            select_tree(child)

    select_tree(root)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_materials='EXPORT', export_extras=True)
    bpy.ops.object.select_all(action='DESELECT')
    print('GLB:', filepath, os.path.getsize(filepath), 'bytes')


def main():
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs, refs = build_scene_objects(sc)
    print('Payamazadi objects:', len(objs))
    apply_state('idle')

    if OG_ONLY:
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        old_lens = cam.data.lens
        cam.data.lens = 52
        cam.location = (0, -8.4, 0.25)
        target.location = (0, 0, 0.05)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), 1200, 630, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    export_glb(root, os.path.join(MODELS_DIR, 'payamazadi.glb'))

    # Hero.
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # OG.
    root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
    old_lens = cam.data.lens
    cam.data.lens = 52
    cam.location = (0, -8.4, 0.25)
    target.location = (0, 0, 0.05)
    render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
    cam.data.lens = old_lens
    cam.location = (0, -8.6, 0.15)
    target.location = (0, 0, 0.02)

    # State stills (transparent).
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    for state in ('idle', 'seeking', 'connected', 'error'):
        apply_state(state)
        png = os.path.join(PNG_DIR, f'state-{state}.png')
        render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    # Turntable frames (idle, transparent).
    sc.cycles.samples = 8 if QUICK else 14
    sc.cycles.max_bounces = 7
    sc.cycles.transmission_bounces = 7
    apply_state('idle')
    for i in FRAMES:
        root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(TURNTABLE_DIR, f'payam-{i:02d}.webp'), quality=80, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
