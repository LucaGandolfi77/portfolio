"""I Due Lumi — Il Giardino dei Due Lumi, procedural Blender 5.3 scene (headless).

Usage:
  blender -b -P projects/due-lumi/blender/build_due_lumi.py
  blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --quick
  blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --only title
  blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --only frames --frames=36
  blender -b -P projects/due-lumi/blender/build_due_lumi.py -- --og-only

Outputs (normal run):
  models3d/due-lumi.glb
  assets/blender/hero.webp · og.webp
  assets/blender/state-{title,explore,battle,finale}.webp
  assets/blender/detail-{milo,tito,lantern}.webp
  assets/blender/portrait-{milo,tito}.webp
  assets/blender/turntable/due-lumi-00..35.webp
"""
import bpy
import math
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, '..'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS
OG_ONLY = '--og-only' in ARGS


def arg_value(name, default):
    for i, a in enumerate(ARGS):
        if a == name and i + 1 < len(ARGS):
            return ARGS[i + 1]
        if a.startswith(name + '='):
            return a.split('=', 1)[1]
    return default


ONLY = arg_value('--only', 'all')
FRAME_COUNT = int(arg_value('--frames', '36')) if not QUICK else 4

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'due-lumi-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 320, 240
    HERO_W, HERO_H = 800, 500
    OG_W, OG_H = 800, 420
    STATE_W, STATE_H = 480, 360
    DETAIL_SIZE = 360
    FRAMES = [0, 12, 24, 30]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'due-lumi-png')
    SAMPLES = 24
    FRAME_W, FRAME_H = 640, 480
    HERO_W, HERO_H = 1600, 1000
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 960, 720
    DETAIL_SIZE = 640
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}
LIGHTS = {}
SPIRITS = {}


def wanted(section):
    if QUICK:
        return True
    return ONLY == 'all' or ONLY == section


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
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 10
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
                  volume_absorption=None, volume_density=0.0):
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
    if volume_absorption is not None and volume_density > 0:
        out = nodes.get('Material Output')
        vol = nodes.new('ShaderNodeVolumeAbsorption')
        vol.inputs['Color'].default_value = (*volume_absorption, 1.0)
        vol.inputs['Density'].default_value = volume_density
        links.new(vol.outputs['Volume'], out.inputs['Volume'])
    m.diffuse_color = (*color, 1.0)
    return m


def set_emission(mat, color, strength, base=None):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if not bsdf:
        return
    if base is not None and 'Base Color' in bsdf.inputs:
        bsdf.inputs['Base Color'].default_value = (*base, 1.0)
    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*color, 1.0)
    if 'Emission Strength' in bsdf.inputs:
        bsdf.inputs['Emission Strength'].default_value = strength


def finish(obj, name, mat, coll):
    obj.name = name
    if obj.data:
        obj.data.name = name
    if mat:
        obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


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


def rounded_box(name, dims, loc, mat, coll, radius=0.05, segments=4, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, name, mat, coll)
    if radius > 0:
        bevel(obj, radius, segments)
    smooth(obj, 32)
    return obj


def cylinder(name, radius, depth, loc, mat, coll, vertices=44, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 40)
    return obj


def sphere(name, radius, loc, mat, coll, segments=32, rings=16, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, name, mat, coll)
    smooth(obj, 60)
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=64, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    smooth(obj, 60)
    return obj


def cone(name, radius, depth, loc, mat, coll, rotation=(0, 0, 0), vertices=32, radius2=0.0, bevel_width=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius2, depth=depth, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 45)
    return obj


def add_text(name, body, loc, size, mat, coll, extrude=0.01, rotation=(math.radians(90), 0, 0)):
    curve = bpy.data.curves.new(name + 'Curve', 'FONT')
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.resolution_u = 5
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception:
        pass
    obj.name = name
    if obj.data:
        obj.data.name = name
    obj.select_set(False)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root and obj.parent is None:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 58
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -8.8, 2.25)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, 0.62)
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
        LIGHTS[name] = lo
        return lo

    area('KeyWarm', (-3.2, -5.8, 6.2), 220, 4.2, (1.0, 0.93, 0.84))
    area('FillTeal', (4.4, -3.6, 3.4), 135, 3.6, (0.22, 0.78, 0.9))
    area('FillCoral', (-4.4, -3.0, 1.2), 110, 3.2, (1.0, 0.4, 0.42))
    area('RimGold', (2.7, 1.5, 4.8), 170, 2.8, (1.0, 0.72, 0.34))
    area('RimMint', (-2.7, 1.3, 1.4), 105, 2.6, (0.4, 1.0, 0.78))
    area('FrontSoft', (0, -6.8, 2.8), 36, 4.8, (1.0, 0.97, 0.92))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.008, 0.02, 0.045, 1.0)
    bg.inputs['Strength'].default_value = 0.5
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropNight')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.008, 0.018, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.003, 0.012, 0.028, 1.0)
        e1 = ramp.color_ramp.elements.new(0.4)
        e1.color = (0.012, 0.045, 0.09, 1.0)
        e2 = ramp.color_ramp.elements.new(0.74)
        e2.color = (0.075, 0.035, 0.06, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.012, 0.065, 0.075, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.24
        warm = nodes.new('ShaderNodeValToRGB')
        warm.color_ramp.elements[0].position = 0.05
        warm.color_ramp.elements[0].color = (0.055, 0.025, 0.008, 1.0)
        warm.color_ramp.elements[1].position = 0.95
        warm.color_ramp.elements[1].color = (0.18, 0.08, 0.025, 1.0)
        links.new(sep.outputs['X'], warm.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(warm.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.66
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 3.4, 0.0), rotation=(math.radians(90), 0, 0))
    plane = finish(bpy.context.active_object, 'StudioBackdrop', m, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'base_glass': make_material('GlassBase', (0.58, 0.84, 0.96), roughness=0.035, ior=1.46, coat=0.65,
                                    coat_roughness=0.02, transmission=0.96,
                                    volume_absorption=(0.16, 0.5, 0.62), volume_density=0.18),
        'floor': make_material('ForestFloor', (0.035, 0.12, 0.11), roughness=0.42, coat=0.4,
                               emission=(0.02, 0.11, 0.09), emission_strength=0.35),
        'brass': make_material('Brass', (0.95, 0.68, 0.3), metallic=1.0, roughness=0.17, coat=0.3),
        'brass_dark': make_material('BrassDark', (0.34, 0.22, 0.1), metallic=0.9, roughness=0.28, coat=0.2),
        'milo_glass': make_material('MiloGlass', (1.0, 0.78, 0.38), roughness=0.035, ior=1.45, coat=0.6,
                                    transmission=0.94, volume_absorption=(1.0, 0.6, 0.16), emission=(1.0, 0.72, 0.28), emission_strength=0.45),
        'milo_core': make_material('MiloCore', (1.0, 0.72, 0.24), roughness=0.15,
                                   emission=(1.0, 0.74, 0.26), emission_strength=5.2),
        'milo_wing': make_material('MiloWing', (1.0, 0.82, 0.46), roughness=0.06, ior=1.45, coat=0.5,
                                   transmission=0.9, volume_absorption=(1.0, 0.62, 0.2), emission=(1.0, 0.78, 0.36), emission_strength=0.55),
        'tito_glass': make_material('TitoGlass', (1.0, 0.48, 0.36), roughness=0.035, ior=1.45, coat=0.6,
                                    transmission=0.94, volume_absorption=(1.0, 0.24, 0.2), emission=(1.0, 0.32, 0.24), emission_strength=0.45),
        'tito_core': make_material('TitoCore', (1.0, 0.36, 0.26), roughness=0.15,
                                   emission=(1.0, 0.34, 0.24), emission_strength=5.2),
        'tito_wing': make_material('TitoWing', (1.0, 0.62, 0.5), roughness=0.06, ior=1.45, coat=0.5,
                                   transmission=0.9, volume_absorption=(1.0, 0.3, 0.24), emission=(1.0, 0.44, 0.32), emission_strength=0.55),
        'halo_glass': make_material('HaloGlass', (0.64, 0.86, 1.0), roughness=0.035, ior=1.45, coat=0.65,
                                    transmission=0.95, volume_absorption=(0.2, 0.5, 0.72), volume_density=0.14),
        'halo_glow': make_material('HaloGlow', (1.0, 0.74, 0.3), roughness=0.2,
                                   emission=(1.0, 0.72, 0.28), emission_strength=1.5),
        'tree_glass': make_material('TreeGlass', (0.1, 0.34, 0.24), roughness=0.06, ior=1.45, coat=0.55,
                                    transmission=0.5, volume_absorption=(0.08, 0.34, 0.22), volume_density=0.4,
                                    emission=(0.06, 0.28, 0.18), emission_strength=0.35),
        'tree_glass2': make_material('TreeGlassMint', (0.2, 0.5, 0.36), roughness=0.06, ior=1.45, coat=0.55,
                                     transmission=0.55, volume_absorption=(0.16, 0.5, 0.32), volume_density=0.32,
                                     emission=(0.12, 0.42, 0.28), emission_strength=0.35),
        'trunk': make_material('TrunkWood', (0.24, 0.15, 0.1), roughness=0.52),
        'mushroom': make_material('MushroomCap', (1.0, 0.42, 0.3), roughness=0.1, coat=0.6,
                                  emission=(1.0, 0.3, 0.2), emission_strength=0.7, transmission=0.3),
        'water': make_material('PondWater', (0.1, 0.62, 0.82), roughness=0.05, ior=1.33, coat=0.5,
                               transmission=0.82, volume_absorption=(0.08, 0.48, 0.82), volume_density=0.4,
                               emission=(0.1, 0.56, 0.86), emission_strength=0.55),
        'memory': make_material('MemoryOrb', (1.0, 0.86, 0.62), roughness=0.1, coat=0.7,
                                emission=(1.0, 0.82, 0.5), emission_strength=3.2),
        'firefly': make_material('Firefly', (1.0, 0.9, 0.6), roughness=0.15,
                                 emission=(1.0, 0.86, 0.48), emission_strength=5.5),
        'label': make_material('LabelInk', (1.0, 0.86, 0.6), roughness=0.2,
                               emission=(1.0, 0.82, 0.48), emission_strength=1.8),
        'stone': make_material('PathStone', (0.34, 0.44, 0.46), roughness=0.4, coat=0.3),
        'eye': make_material('SpiritEye', (0.06, 0.04, 0.05), roughness=0.25, coat=0.5),
    }
    return MATS


# ---------------------------------------------------------------------- model

def build_base(coll, objs):
    M = MATS
    base = cylinder('DioramaBase', 2.42, 0.28, (0, 0, 0.0), M['base_glass'], coll,
                    vertices=72, bevel_width=0.06)
    objs.append(base)
    floor = cylinder('ForestFloor', 2.12, 0.1, (0, 0, 0.17), M['floor'], coll, vertices=72, bevel_width=0.03)
    objs.append(floor)
    rim = torus('BrassRim', 2.4, 0.055, (0, 0, 0.12), M['brass'], coll, major_segments=80, minor_segments=12)
    objs.append(rim)
    ring = torus('InnerRing', 2.02, 0.022, (0, 0, 0.23), M['brass_dark'], coll, major_segments=72, minor_segments=8)
    objs.append(ring)
    # Small glass pond on the left.
    pond = cylinder('Pond', 0.48, 0.035, (-1.15, 0.38, 0.225), M['water'], coll, vertices=40)
    objs.append(pond)
    pond_rim = torus('PondRim', 0.49, 0.028, (-1.15, 0.38, 0.235), M['base_glass'], coll,
                     major_segments=40, minor_segments=8)
    objs.append(pond_rim)
    # Stepping stones along a path.
    stones = [(-0.05, -1.05, 0.23), (0.16, -0.74, 0.36), (-0.08, -0.46, 0.3), (0.12, -0.16, 0.26), (-0.1, 0.12, 0.22)]
    for i, (x, y, s) in enumerate(stones):
        st = cylinder(f'PathStone_{i}', s, 0.05, (x, y, 0.235), M['stone'], coll, vertices=18, bevel_width=0.015)
        objs.append(st)
    return base


def build_tree(name, x, y, height, mat_key, coll, objs):
    M = MATS
    trunk = cylinder(name + 'Trunk', 0.055, height * 0.34, (x, y, 0.2 + height * 0.17), M['trunk'], coll,
                     vertices=12, bevel_width=0.012)
    objs.append(trunk)
    tiers = [(0.34, height * 0.38, 0.28), (0.27, height * 0.34, 0.46), (0.19, height * 0.3, 0.62)]
    for i, (radius, depth, frac) in enumerate(tiers):
        cone(f'{name}Tier{i}', radius, depth, (x, y, 0.2 + height * frac), M[mat_key], coll,
             vertices=14, radius2=0.02, bevel_width=0.012)
    return trunk


def build_forest(coll, objs, root):
    M = MATS
    specs = [
        ('TreeA', -1.66, 0.78, 1.25, 'tree_glass'), ('TreeB', -1.24, 1.16, 1.05, 'tree_glass2'),
        ('TreeC', -0.7, 1.28, 0.92, 'tree_glass'), ('TreeD', 0.82, 1.2, 1.02, 'tree_glass2'),
        ('TreeE', 1.4, 0.88, 1.2, 'tree_glass'), ('TreeF', 1.72, 0.36, 0.86, 'tree_glass'),
        ('TreeG', -1.78, 0.16, 0.82, 'tree_glass2'), ('TreeH', 1.62, -0.34, 0.72, 'tree_glass'),
    ]
    for name, x, y, h, mat_key in specs:
        build_tree(name, x, y, h, mat_key, coll, objs)
    # Glass mushrooms around the path and pond.
    shrooms = [(-0.76, -0.36, 0.13, 0.17), (0.64, -0.68, 0.11, 0.14), (0.5, 0.5, 0.1, 0.12),
               (-0.42, 1.06, 0.09, 0.11)]
    for i, (x, y, stem_h, cap_r) in enumerate(shrooms):
        stalk = cylinder(f'Mushroom_{i}Stem', 0.035, stem_h, (x, y, 0.2 + stem_h / 2), M['base_glass'], coll, vertices=12)
        cap = sphere(f'Mushroom_{i}Cap', cap_r, (x, y, 0.22 + stem_h + cap_r * 0.22), M['mushroom'], coll,
                     segments=24, rings=10, scale=(1.0, 1.0, 0.52))
        objs.append(cap)
        _ = stalk
    # Tiny glass flowers.
    for i, (x, y) in enumerate([(-1.5, -0.62), (-1.32, -0.92), (1.24, -0.86), (1.46, -0.6), (0.98, 0.08)]):
        stem = cylinder(f'Flower_{i}Stem', 0.014, 0.16, (x, y, 0.3), M['brass_dark'], coll, vertices=8)
        bloom = sphere(f'Flower_{i}Bloom', 0.052, (x, y, 0.4), M['memory'], coll, segments=14, rings=8, scale=(1, 1, 0.7))
        objs.append(bloom)
        _ = stem
    # Rocks.
    for i, (x, y, r) in enumerate([(-1.74, -0.6, 0.16), (1.76, -0.14, 0.14), (0.34, 0.94, 0.13)]):
        rock = sphere(f'Rock_{i}', r, (x, y, 0.26), M['stone'], coll, segments=14, rings=8, scale=(1.2, 0.9, 0.65))
        objs.append(rock)


def build_spirit(name, x, y, z, glass_key, core_key, wing_key, coll, objs, side=-1):
    M = MATS
    root = bpy.data.objects.new(name + 'Spirit', None)
    coll.objects.link(root)
    root.location = (x, y, z)
    root.rotation_euler = (0, math.radians(6 * side), 0)
    objs.append(root)

    body = sphere(name + 'Body', 0.32, (0, 0, 0), M[glass_key], coll, segments=36, rings=18, scale=(1.0, 0.86, 1.08))
    body.parent = root
    body.location = (0, 0, 0)

    # Flame-like tip.
    tip = cone(name + 'Flame', 0.24, 0.34, (0, 0, 0.36), M[glass_key], coll, vertices=28, radius2=0.02)
    tip.parent = root
    tip.location = (0, 0, 0.38)

    core = sphere(name + 'Core', 0.17, (0, 0, 0.02), M[core_key], coll, segments=24, rings=12, scale=(1.0, 0.8, 1.05))
    core.parent = root
    core.location = (0, 0, 0.02)

    # Glass wings on both sides.
    for s, tag in ((-1, 'L'), (1, 'R')):
        wing = sphere(f'{name}Wing{tag}', 0.2, (0, 0, 0), M[wing_key], coll,
                      segments=22, rings=10, scale=(0.95, 0.2, 0.56))
        wing.parent = root
        wing.location = (s * 0.38, 0.06, 0.12 + (0.05 if s > 0 else 0))
        wing.rotation_euler = (0, math.radians(22 * s), math.radians(-24 * s))

    # Eyes and little brass antennae.
    for s in (-1, 1):
        eye = sphere(f'{name}Eye{s}', 0.028, (s * 0.105, -0.275, 0.05), M['eye'], coll, segments=12, rings=6)
        eye.parent = root
        eye.location = (s * 0.105, -0.275, 0.05)
        ant = cylinder(f'{name}Antenna{s}', 0.01, 0.22, (0, 0, 0), M['brass'], coll, vertices=8,
                       rotation=(0, math.radians(26 * s), 0))
        ant.parent = root
        ant.location = (s * 0.12, 0, 0.5)
        bead = sphere(f'{name}AntennaBead{s}', 0.035, (0, 0, 0), M[core_key], coll, segments=14, rings=7)
        bead.parent = root
        bead.location = (s * 0.22, 0, 0.61)

    SPIRITS[name] = root
    return root


def build_halo_and_orbs(coll, objs, root):
    M = MATS
    halo = torus('LanternHalo', 1.62, 0.07, (0, 0.5, 1.02), M['halo_glass'], coll,
                 rotation=(math.radians(90), 0, 0), major_segments=96, minor_segments=14)
    objs.append(halo)
    inner = torus('HaloGlowRing', 1.5, 0.022, (0, 0.46, 1.02), M['halo_glow'], coll,
                  rotation=(math.radians(90), 0, 0), major_segments=96, minor_segments=8)
    objs.append(inner)
    # Top handle loop.
    handle = torus('LanternHandle', 0.32, 0.055, (0, 0.45, 2.72), M['brass'], coll,
                   rotation=(math.radians(90), 0, 0), major_segments=48, minor_segments=12)
    objs.append(handle)
    # 12 memory orbs on the halo.
    for i in range(12):
        a = math.radians(-90 + i * 30)
        ox = math.cos(a) * 1.62
        oz = 1.02 + math.sin(a) * 1.62
        orb = sphere(f'MemoryOrb_{i}', 0.092, (ox, 0.31, oz), M['memory'], coll, segments=20, rings=10)
        objs.append(orb)
    # Floating fireflies.
    flies = [(-1.0, -0.7, 1.8), (0.85, -0.6, 2.0), (1.25, 0.1, 1.62), (-1.28, 0.2, 1.55),
             (-0.2, -0.95, 1.48), (0.35, -0.9, 2.15), (-0.55, -0.3, 2.34), (0.72, 0.45, 2.3),
             (0.0, 0.72, 2.1), (-1.56, 0.62, 1.0), (1.55, 0.52, 1.25), (-0.82, 0.52, 2.44)]
    for i, (x, y, z) in enumerate(flies):
        fly = sphere(f'Firefly_{i}', 0.038, (x, y, z), M['firefly'], coll, segments=12, rings=6)
        objs.append(fly)
    return halo


def build_plaque(coll, objs):
    M = MATS
    plaque = rounded_box('Plaque', (1.72, 0.08, 0.36), (0, -1.75, 0.42), M['base_glass'], coll,
                         radius=0.09, segments=5, rotation=(math.radians(-14), 0, 0))
    objs.append(plaque)
    label = add_text('PlaqueText', 'DUE LUMI', (0, -1.815, 0.42), 0.2, M['label'], coll, 0.012,
                     rotation=(math.radians(76), 0, 0))
    label.rotation_euler = (math.radians(76), 0, 0)
    objs.append(label)


def build_scene_objects(sc):
    coll = bpy.data.collections.new('DueLumiDiorama')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('DueLumiRoot', None)
    coll.objects.link(root)
    objs = []
    build_base(coll, objs)
    build_forest(coll, objs, root)
    build_spirit('Milo', -0.62, -0.05, 1.22, 'milo_glass', 'milo_core', 'milo_wing', coll, objs, side=-1)
    build_spirit('Tito', 0.62, 0.02, 1.16, 'tito_glass', 'tito_core', 'tito_wing', coll, objs, side=1)
    build_halo_and_orbs(coll, objs, root)
    build_plaque(coll, objs)
    parent_all(root, objs)
    return coll, root, objs


# --------------------------------------------------------------------- states

STATE_LOOK = {
    'title': {
        'milo': ((1.0, 0.74, 0.26), 5.2), 'tito': ((1.0, 0.34, 0.24), 5.2),
        'memory': (3.2, (1.0, 0.84, 0.52)), 'halo': (1.6, (1.0, 0.72, 0.3)),
        'label': (1.9, (1.0, 0.84, 0.54)), 'key': 220, 'rim': 170, 'fill': 135,
    },
    'explore': {
        'milo': ((1.0, 0.8, 0.34), 4.4), 'tito': ((1.0, 0.42, 0.28), 4.2),
        'memory': (2.4, (1.0, 0.84, 0.54)), 'halo': (1.35, (0.4, 0.95, 0.76)),
        'label': (1.5, (0.84, 0.96, 0.9)), 'key': 200, 'rim': 145, 'fill': 125,
    },
    'battle': {
        'milo': ((1.0, 0.62, 0.2), 6.2), 'tito': ((1.0, 0.26, 0.2), 6.2),
        'memory': (3.6, (1.0, 0.62, 0.34)), 'halo': (2.0, (1.0, 0.42, 0.26)),
        'label': (2.2, (1.0, 0.6, 0.34)), 'key': 195, 'rim': 200, 'fill': 150,
    },
    'finale': {
        'milo': ((1.0, 0.9, 0.58), 7.2), 'tito': ((1.0, 0.62, 0.46), 6.8),
        'memory': (4.8, (1.0, 0.9, 0.66)), 'halo': (2.2, (1.0, 0.82, 0.46)),
        'label': (2.4, (1.0, 0.92, 0.68)), 'key': 240, 'rim': 205, 'fill': 150,
    },
}


def apply_state(state):
    look = STATE_LOOK.get(state, STATE_LOOK['title'])
    set_emission(MATS['milo_core'], *look['milo'])
    set_emission(MATS['tito_core'], *look['tito'])
    set_emission(MATS['memory'], look['memory'][1], look['memory'][0])
    set_emission(MATS['halo_glow'], look['halo'][1], look['halo'][0])
    set_emission(MATS['label'], look['label'][1], look['label'][0])
    # Wings follow cores more softly.
    set_emission(MATS['milo_wing'], look['milo'][0], look['milo'][1] * 0.16)
    set_emission(MATS['tito_wing'], look['tito'][0], look['tito'][1] * 0.16)
    if 'KeyWarm' in LIGHTS:
        LIGHTS['KeyWarm'].data.energy = look['key']
    if 'RimGold' in LIGHTS:
        LIGHTS['RimGold'].data.energy = look['rim']
    if 'FillTeal' in LIGHTS:
        LIGHTS['FillTeal'].data.energy = look['fill']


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


def set_camera(cam, target, loc, look, lens=58):
    cam.data.lens = lens
    cam.location = loc
    target.location = look


def main():
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs = build_scene_objects(sc)
    print('DueLumiMk2 objects:', len(objs))

    if OG_ONLY and not QUICK:
        apply_state('title')
        root.rotation_euler = (0, 0, math.radians(-8))
        set_camera(cam, target, (0, -11.4, 3.0), (0, 0, 1.0), 46)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    if ONLY in ('all', 'glb'):
        apply_state('title')
        export_glb(root, os.path.join(MODELS_DIR, 'due-lumi.glb'))

    if wanted('hero'):
        apply_state('title')
        root.rotation_euler = (0, 0, math.radians(-10))
        set_camera(cam, target, (0, -10.6, 2.9), (0, 0, 1.0), 52)
        render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    if wanted('og'):
        apply_state('title')
        root.rotation_euler = (0, 0, math.radians(-8))
        set_camera(cam, target, (0, -11.4, 3.0), (0, 0, 1.0), 46)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)

    if wanted('states'):
        for state in ('title', 'explore', 'battle', 'finale'):
            apply_state(state)
            if state == 'explore':
                root.rotation_euler = (0, 0, math.radians(14))
                set_camera(cam, target, (0, -9.8, 2.55), (0, 0, 0.95), 56)
            elif state == 'battle':
                root.rotation_euler = (0, 0, math.radians(-20))
                set_camera(cam, target, (0, -9.4, 2.45), (0, 0, 0.92), 56)
            elif state == 'finale':
                root.rotation_euler = (0, 0, math.radians(4))
                set_camera(cam, target, (0, -9.5, 2.45), (0, 0, 1.0), 54)
            else:
                root.rotation_euler = (0, 0, math.radians(-10))
                set_camera(cam, target, (0, -10.6, 2.9), (0, 0, 1.0), 52)
            png = os.path.join(PNG_DIR, f'state-{state}.png')
            render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    if wanted('details'):
        apply_state('title')
        root.rotation_euler = (0, 0, 0)
        details = [
            ('milo', (-2.0, -5.0, 1.9), (-0.62, -0.05, 1.3), 96),
            ('tito', (2.0, -5.0, 1.85), (0.62, 0.02, 1.25), 96),
            ('lantern', (0, -6.2, 2.1), (0, 0.2, 1.15), 72),
        ]
        for name, loc, look, lens in details:
            set_camera(cam, target, loc, look, lens)
            png = os.path.join(PNG_DIR, f'detail-{name}.png')
            render_png(sc, png, DETAIL_SIZE, DETAIL_SIZE, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'detail-{name}.webp'), quality=82, alpha=True)
        # Square HUD portraits of the two spirits.
        for name, loc, look, lens in [('milo', (-2.0, -5.0, 1.9), (-0.62, -0.05, 1.3), 96),
                                       ('tito', (2.0, -5.0, 1.85), (0.62, 0.02, 1.25), 96)]:
            set_camera(cam, target, loc, look, lens)
            png = os.path.join(PNG_DIR, f'portrait-{name}.png')
            render_png(sc, png, 320, 320, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'portrait-{name}.webp'), quality=82, alpha=True)
        set_camera(cam, target, (0, -10.6, 2.9), (0, 0, 1.0), 52)

    if wanted('frames'):
        sc.cycles.samples = 8 if QUICK else 12
        sc.cycles.max_bounces = 7
        sc.cycles.transmission_bounces = 7
        apply_state('title')
        for i in FRAMES:
            root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
            png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
            render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(TURNTABLE_DIR, f'due-lumi-{i:02d}.webp'), quality=78, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written (only=' + ONLY + ')')


main()
