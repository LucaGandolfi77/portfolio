"""Scale Puzzle — Prisma di Cristallo, procedural Blender 5.3 scene (headless).

Usage:
  blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py
  blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --quick
  blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --only states
  blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --only frames --frames=36
  blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --og-only

Outputs (normal run):
  models3d/puzzle-scale.glb
  assets/blender/hero.webp · og.webp
  assets/blender/state-{title,preview,playing,victory}.webp
  assets/blender/detail-{tile,beacon,prisms}.webp
  assets/blender/turntable/prism-00..35.webp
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
    BASE = os.path.join(tempfile.gettempdir(), 'puzzle-scale-preview')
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
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'puzzle-scale-png')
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
TILE_GLOWS = []
MODE_PRISMS = []
MOTES = []


def wanted(section):
    if QUICK:
        return True
    return ONLY in ('all', section)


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
    sc.cycles.transparent_max_bounces = 14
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
    sc.view_settings.exposure = -0.02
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


def cylinder(name, radius, depth, loc, mat, coll, vertices=52, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 40)
    return obj


def sphere(name, radius, loc, mat, coll, segments=28, rings=14, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, name, mat, coll)
    smooth(obj, 60)
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=72, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    smooth(obj, 60)
    return obj


def add_text(name, body, loc, size, mat, coll, extrude=0.006, rotation=(math.radians(90), 0, 0)):
    curve = bpy.data.curves.new(name + 'Curve', 'FONT')
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.resolution_u = 6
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


def octahedron(name, radius, loc, mat, coll, height=None):
    h = height if height is not None else radius * 1.45
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=radius, radius2=0, depth=h, location=(loc[0], loc[1], loc[2] + h / 2))
    top = bpy.context.active_object
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0, radius2=radius, depth=h, location=(loc[0], loc[1], loc[2] - h / 2))
    bottom = bpy.context.active_object
    bpy.ops.object.select_all(action='DESELECT')
    top.select_set(True)
    bottom.select_set(True)
    bpy.context.view_layer.objects.active = top
    bpy.ops.object.join()
    obj = bpy.context.active_object
    finish(obj, name, mat, coll)
    bevel(obj, 0.018, 2)
    return obj


def poly_curve(name, points, radius, mat, coll, cyclic=False):
    curve = bpy.data.curves.new(name + 'Curve', 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    curve.resolution_u = 8
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for i, p in enumerate(points):
        spline.points[i].co = (p[0], p[1], p[2], 1.0)
    spline.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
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
    smooth(obj, 60)
    obj.select_set(False)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root and obj.parent is None:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 52
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -8.8, 3.15)
    target = bpy.data.objects.new('CameraTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, 0.98)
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

    area('KeyWarm', (-3.4, -5.6, 6.4), 130, 4.0, (1.0, 0.94, 0.86))
    area('FillCyan', (4.6, -3.2, 3.2), 85, 3.8, (0.2, 0.82, 1.0))
    area('FillViolet', (-4.6, -2.6, 1.4), 70, 3.4, (0.58, 0.42, 1.0))
    area('RimGold', (2.8, 2.2, 4.6), 115, 2.6, (1.0, 0.76, 0.36))
    area('RimMint', (-2.9, 1.8, 1.8), 65, 2.8, (0.4, 1.0, 0.78))
    area('FrontSoft', (0, -6.8, 2.6), 16, 4.6, (1.0, 0.97, 0.94))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.012, 0.01, 0.035, 1.0)
    bg.inputs['Strength'].default_value = 0.35
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropNight')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.012, 0.008, 0.032, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.008, 0.006, 0.026, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.035, 0.028, 0.095, 1.0)
        e2 = ramp.color_ramp.elements.new(0.76)
        e2.color = (0.075, 0.034, 0.13, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.02, 0.09, 0.15, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.28
        warm = nodes.new('ShaderNodeValToRGB')
        warm.color_ramp.elements[0].position = 0.05
        warm.color_ramp.elements[0].color = (0.05, 0.018, 0.075, 1.0)
        warm.color_ramp.elements[1].position = 0.95
        warm.color_ramp.elements[1].color = (0.18, 0.07, 0.16, 1.0)
        links.new(sep.outputs['X'], warm.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(warm.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.72
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 3.4, 0.0), rotation=(math.radians(90), 0, 0))
    plane = finish(bpy.context.active_object, 'StudioBackdrop', m, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'glass_base': make_material('GlassBase', (0.42, 0.55, 0.9), roughness=0.035, ior=1.47, coat=0.7,
                                   coat_roughness=0.02, transmission=0.95,
                                   volume_absorption=(0.18, 0.22, 0.62), volume_density=0.22),
        'plinth_floor': make_material('PlinthFloor', (0.025, 0.035, 0.085), roughness=0.32, coat=0.5,
                                      emission=(0.05, 0.08, 0.2), emission_strength=0.32),
        'terrace': make_material('TerraceGlass', (0.18, 0.2, 0.5), roughness=0.06, ior=1.46, coat=0.55,
                                 transmission=0.68, volume_absorption=(0.12, 0.14, 0.42), volume_density=0.34,
                                 emission=(0.08, 0.08, 0.26), emission_strength=0.16),
        'tile_glass': make_material('GlassTile', (0.38, 0.5, 0.92), roughness=0.045, ior=1.47, coat=0.65,
                                    coat_roughness=0.03, transmission=0.82,
                                    volume_absorption=(0.24, 0.3, 0.72), volume_density=0.22,
                                    emission=(0.1, 0.14, 0.4), emission_strength=0.2),
        'brass': make_material('Brass', (0.95, 0.7, 0.32), metallic=1.0, roughness=0.16, coat=0.3),
        'brass_dark': make_material('BrassDark', (0.32, 0.22, 0.12), metallic=0.9, roughness=0.28, coat=0.2),
        'glow_cyan': make_material('GlowCyan', (0.08, 0.68, 0.95), roughness=0.12, coat=0.6,
                                   emission=(0.04, 0.75, 1.0), emission_strength=2.4, transmission=0.2),
        'glow_violet': make_material('GlowViolet', (0.42, 0.3, 0.98), roughness=0.12, coat=0.6,
                                     emission=(0.46, 0.3, 1.0), emission_strength=2.3, transmission=0.2),
        'glow_gold': make_material('GlowGold', (1.0, 0.68, 0.24), roughness=0.1, coat=0.65,
                                   emission=(1.0, 0.62, 0.18), emission_strength=2.8, transmission=0.15),
        'glow_mint': make_material('GlowMint', (0.2, 0.9, 0.58), roughness=0.12, coat=0.6,
                                   emission=(0.15, 0.9, 0.55), emission_strength=2.1, transmission=0.2),
        'glow_coral': make_material('GlowCoral', (1.0, 0.4, 0.34), roughness=0.12, coat=0.6,
                                    emission=(1.0, 0.32, 0.28), emission_strength=2.2, transmission=0.2),
        'path_glow': make_material('PathGlow', (1.0, 0.8, 0.4), roughness=0.12,
                                   emission=(1.0, 0.68, 0.24), emission_strength=4.8),
        'beacon_glass': make_material('BeaconGlass', (0.6, 0.7, 1.0), roughness=0.03, ior=1.46, coat=0.7,
                                      transmission=0.95, volume_absorption=(0.34, 0.42, 0.86), volume_density=0.16,
                                      emission=(0.3, 0.45, 0.95), emission_strength=0.25),
        'halo_glass': make_material('HaloGlass', (0.66, 0.8, 1.0), roughness=0.04, ior=1.45, coat=0.65,
                                    transmission=0.92, volume_absorption=(0.32, 0.42, 0.84), volume_density=0.16),
        'star_gold': make_material('StarGold', (1.0, 0.72, 0.3), roughness=0.12, coat=0.5,
                                   emission=(1.0, 0.64, 0.2), emission_strength=3.2),
        'plaque_glass': make_material('PlaqueGlass', (0.34, 0.4, 0.78), roughness=0.04, ior=1.46, coat=0.65,
                                      transmission=0.88, volume_absorption=(0.24, 0.28, 0.68), volume_density=0.24),
        'label': make_material('LabelInk', (1.0, 0.9, 0.7), roughness=0.2,
                               emission=(1.0, 0.84, 0.54), emission_strength=2.2),
        'shard': make_material('ShardGlass', (0.68, 0.62, 1.0), roughness=0.04, ior=1.46, coat=0.6,
                               transmission=0.92, volume_absorption=(0.46, 0.36, 0.86), volume_density=0.18),
        'mote': make_material('Mote', (1.0, 0.86, 0.52), roughness=0.15,
                              emission=(1.0, 0.74, 0.3), emission_strength=4.5),
    }
    return MATS


# ---------------------------------------------------------------------- model

TILE_SIZE = 0.46
TILE_THICK = 0.09
ROW_Y = [-0.52, 0.0, 0.52]
ROW_TOP = [0.52, 0.64, 0.76]  # terrace top heights
PATH_SEQUENCE = [0, 1, 2, 5, 4, 3, 6, 7, 8]
TILE_GLOW_KEYS = ['glow_cyan', 'glow_violet', 'glow_gold', 'glow_violet', 'glow_cyan', 'glow_mint',
                  'glow_violet', 'glow_gold', 'glow_cyan']
MODE_KEYS = ['glow_cyan', 'glow_violet', 'glow_gold', 'glow_mint', 'glow_coral']


def tile_pos(index):
    r = index // 3
    c = index % 3
    return ((c - 1) * 0.52, ROW_Y[r], ROW_TOP[r] + TILE_THICK / 2 + 0.005)


def build_plinth(coll, objs):
    M = MATS
    base = cylinder('Plinth', 2.38, 0.22, (0, 0, 0.11), M['glass_base'], coll, vertices=80, bevel_width=0.045)
    objs.append(base)
    floor = cylinder('PlinthFloor', 2.12, 0.2, (0, 0, 0.3), M['plinth_floor'], coll, vertices=80, bevel_width=0.035)
    objs.append(floor)
    rim = torus('BrassRim', 2.36, 0.048, (0, 0, 0.16), M['brass'], coll, major_segments=96, minor_segments=12)
    objs.append(rim)
    inner = torus('InnerRing', 2.08, 0.024, (0, 0, 0.4), M['brass_dark'], coll, major_segments=88, minor_segments=8)
    objs.append(inner)
    # Stepped glass terraces: front row lowest, back row highest.
    heights = [0.12, 0.24, 0.36]
    for r in range(3):
        h = heights[r]
        terrace = rounded_box(f'Terrace_{r}', (1.74, 0.48, h), (0, ROW_Y[r], 0.4 + h / 2), M['terrace'], coll,
                              radius=0.06, segments=4)
        objs.append(terrace)
    # Plaque on the front rim.
    plaque = rounded_box('Plaque', (1.9, 0.07, 0.38), (0, -1.64, 0.3), M['plaque_glass'], coll,
                         radius=0.08, segments=5, rotation=(math.radians(-13), 0, 0))
    objs.append(plaque)
    label = add_text('PlaqueText', 'SCALE PUZZLE', (0, -1.69, 0.315), 0.185, M['label'], coll, 0.009,
                     rotation=(math.radians(77), 0, 0))
    objs.append(label)
    return base


def build_tiles(coll, objs):
    M = MATS
    for i in range(9):
        x, y, z = tile_pos(i)
        tile = rounded_box(f'Tile_{i}', (TILE_SIZE, TILE_SIZE, TILE_THICK), (x, y, z), M['tile_glass'], coll,
                           radius=0.065, segments=4)
        objs.append(tile)
        glow = rounded_box(f'TileGlow_{i}', (0.27, 0.27, 0.022), (x, y, z + TILE_THICK / 2 + 0.012),
                            M[TILE_GLOW_KEYS[i]], coll, radius=0.045, segments=3)
        objs.append(glow)
        TILE_GLOWS.append(glow)
        # small brass corner pins
        for sx, sy in ((-1, -1), (1, 1)):
            pin = cylinder(f'TilePin_{i}_{"A" if sx < 0 else "B"}', 0.018, 0.015,
                           (x + sx * 0.185, y + sy * 0.185, z + TILE_THICK / 2 + 0.014), M['brass'], coll, vertices=12)
            objs.append(pin)
    # Luminous path thread across the sequence.
    points = []
    for i in PATH_SEQUENCE:
        x, y, z = tile_pos(i)
        points.append((x, y, z + TILE_THICK / 2 + 0.045))
    thread = poly_curve('PathThread', points, 0.022, M['path_glow'], coll)
    objs.append(thread)
    return thread


def build_beacon_and_prisms(coll, objs):
    M = MATS
    bx, by, bz = 0.0, 0.52, 1.6
    glass = octahedron('BeaconGlass', 0.3, (bx, by, bz), M['beacon_glass'], coll, height=0.78)
    objs.append(glass)
    core = octahedron('BeaconCore', 0.13, (bx, by, bz), M['glow_gold'], coll, height=0.36)
    objs.append(core)
    halo = torus('HaloRing', 0.48, 0.028, (bx, by, bz), M['halo_glass'], coll,
                 rotation=(math.radians(90), 0, math.radians(18)), major_segments=88, minor_segments=10)
    objs.append(halo)
    orbit = torus('BeaconOrbit', 0.68, 0.02, (bx, by, bz), M['halo_glass'], coll,
                  rotation=(math.radians(74), 0, math.radians(-18)), major_segments=88, minor_segments=8)
    objs.append(orbit)
    # five mode prisms orbiting the beacon
    for i in range(5):
        a = math.radians(90 + i * 72)
        rr = 0.78
        px = bx + math.cos(a) * rr
        py = by + 0.18 + math.sin(a) * rr * 0.48
        pz = bz + 0.16 + math.sin(a) * 0.3
        prism = octahedron(f'ModePrism_{i}', 0.105, (px, py, pz), M[MODE_KEYS[i]], coll, height=0.28)
        objs.append(prism)
        MODE_PRISMS.append(prism)
    # three stars above the arch
    for i, (x, y, z, s) in enumerate([(-0.9, 0.25, 1.78, 0.075), (0.98, 0.42, 1.88, 0.065), (0.12, 0.72, 2.02, 0.085)]):
        star = octahedron(f'Star_{i}', s, (x, y, z), M['star_gold'], coll, height=s * 2.5)
        objs.append(star)
    for i, (x, y, z, s) in enumerate([(-1.55, 0.25, 1.05, 0.085), (1.62, -0.05, 0.86, 0.075),
                                       (1.38, 0.72, 1.24, 0.06), (-1.28, 0.9, 1.38, 0.07),
                                       (-1.02, -0.55, 1.58, 0.055), (1.12, -0.66, 1.48, 0.06)]):
        shard = octahedron(f'Shard_{i}', s, (x, y, z), M['shard'], coll, height=s * 2.4)
        objs.append(shard)
    for i in range(16):
        a = i * 2.399
        rr = 0.6 + (i % 5) * 0.32
        x = math.cos(a) * rr
        y = 0.2 + math.sin(a) * rr * 0.62
        z = 0.95 + (i % 6) * 0.23
        mote = sphere(f'Mote_{i}', 0.024, (x, y, z), M['mote'], coll, segments=10, rings=6)
        objs.append(mote)
        MOTES.append(mote)
    return glass


def build_arch(coll, objs):
    M = MATS
    pts = []
    for i in range(29):
        a = math.pi * i / 28
        pts.append((math.cos(a) * 1.34, 0.42, 0.42 + math.sin(a) * 1.36))
    arch = poly_curve('GlassArch', pts, 0.035, M['halo_glass'], coll)
    objs.append(arch)
    rail = poly_curve('GlassRail', [(-1.7, -0.78, 0.5), (-1.28, -0.78, 0.5), (-1.28, 0.2, 0.5)], 0.025, M['brass'], coll)
    objs.append(rail)
    rail2 = poly_curve('GlassRailR', [(1.7, -0.78, 0.5), (1.28, -0.78, 0.5), (1.28, 0.2, 0.5)], 0.025, M['brass'], coll)
    objs.append(rail2)
    return arch


def build_scene_objects(sc):
    coll = bpy.data.collections.new('PrismDiorama')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('PrismRoot', None)
    coll.objects.link(root)
    objs = [root]
    build_plinth(coll, objs)
    build_tiles(coll, objs)
    build_arch(coll, objs)
    build_beacon_and_prisms(coll, objs)
    parent_all(root, objs)
    return coll, root, objs


# --------------------------------------------------------------------- states

STATE_LOOK = {
    'title': {
        'path': (1.0, 0.7, 0.26), 'path_power': 5.2,
        'beacon': (1.0, 0.62, 0.18), 'beacon_power': 4.4,
        'glow': 2.2, 'halo': 1.0, 'exposure': 0.9, 'key': 150, 'fill_cyan': 100, 'fill_violet': 85, 'rim_gold': 140,
    },
    'preview': {
        'path': (0.04, 0.75, 1.0), 'path_power': 6.0,
        'beacon': (0.08, 0.7, 1.0), 'beacon_power': 4.0,
        'glow': 2.8, 'halo': 1.2, 'exposure': 0.88, 'key': 140, 'fill_cyan': 130, 'fill_violet': 95, 'rim_gold': 125,
    },
    'playing': {
        'path': (0.5, 0.34, 1.0), 'path_power': 4.8,
        'beacon': (0.48, 0.34, 1.0), 'beacon_power': 3.8,
        'glow': 2.4, 'halo': 1.0, 'exposure': 0.87, 'key': 140, 'fill_cyan': 95, 'fill_violet': 125, 'rim_gold': 130,
    },
    'victory': {
        'path': (1.0, 0.74, 0.3), 'path_power': 6.4,
        'beacon': (1.0, 0.7, 0.26), 'beacon_power': 6.2,
        'glow': 3.2, 'halo': 1.6, 'exposure': 0.95, 'key': 165, 'fill_cyan': 105, 'fill_violet': 90, 'rim_gold': 185,
    },
}


def apply_state(state):
    look = STATE_LOOK.get(state, STATE_LOOK['title'])
    set_emission(MATS['path_glow'], look['path'], look['path_power'])
    set_emission(MATS['glow_gold'], look['beacon'], look['beacon_power'])
    set_emission(MATS['beacon_glass'], look['beacon'], look['beacon_power'] * 0.12)
    set_emission(MATS['halo_glass'], look['path'], look['halo'])
    set_emission(MATS['star_gold'], look['path'], look['beacon_power'] * 0.9)
    set_emission(MATS['mote'], look['path'], look['glow'] * 1.5)
    for i, key in enumerate(TILE_GLOW_KEYS):
        mat = MATS[key]
        color = mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value[:3]
        set_emission(mat, color, look['glow'])
    if 'KeyWarm' in LIGHTS:
        LIGHTS['KeyWarm'].data.energy = look['key']
    if 'FillCyan' in LIGHTS:
        LIGHTS['FillCyan'].data.energy = look['fill_cyan']
    if 'FillViolet' in LIGHTS:
        LIGHTS['FillViolet'].data.energy = look['fill_violet']
    if 'RimGold' in LIGHTS:
        LIGHTS['RimGold'].data.energy = look['rim_gold']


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


def set_camera(cam, target, loc, look, lens=52):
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
    print('PrismDiorama objects:', len(objs))

    if OG_ONLY and not QUICK:
        apply_state('title')
        root.rotation_euler = (0, 0, math.radians(-8))
        set_camera(cam, target, (0, -9.6, 3.1), (0, 0, 1.02), 55)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    if ONLY in ('all', 'glb') or QUICK:
        apply_state('title')
        export_glb(root, os.path.join(MODELS_DIR, 'puzzle-scale.glb'))

    if wanted('hero'):
        apply_state('title')
        root.rotation_euler = (0, 0, math.radians(-10))
        set_camera(cam, target, (0, -9.4, 3.05), (0, 0, 1.02), 58)
        render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    if wanted('og'):
        apply_state('title')
        root.rotation_euler = (0, 0, math.radians(-8))
        set_camera(cam, target, (0, -9.6, 3.1), (0, 0, 1.02), 55)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)

    if wanted('states'):
        for state in ('title', 'preview', 'playing', 'victory'):
            apply_state(state)
            if state == 'preview':
                root.rotation_euler = (0, 0, math.radians(13))
                set_camera(cam, target, (0, -8.8, 3.0), (0, 0, 1.0), 58)
            elif state == 'playing':
                root.rotation_euler = (0, 0, math.radians(-18))
                set_camera(cam, target, (0, -8.6, 2.95), (0, 0, 0.98), 58)
            elif state == 'victory':
                root.rotation_euler = (0, 0, math.radians(4))
                set_camera(cam, target, (0, -8.8, 3.0), (0, 0, 1.06), 56)
            else:
                root.rotation_euler = (0, 0, math.radians(-10))
                set_camera(cam, target, (0, -9.2, 3.05), (0, 0, 1.02), 57)
            png = os.path.join(PNG_DIR, f'state-{state}.png')
            render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    if wanted('details'):
        apply_state('title')
        root.rotation_euler = (0, 0, 0)
        details = [
            ('tile', (-0.15, -3.6, 1.55), (0.0, -0.2, 0.75), 88),
            ('beacon', (0.1, -4.2, 2.0), (0.0, 0.5, 1.58), 82),
            ('prisms', (1.2, -4.4, 2.35), (0.0, 0.45, 1.52), 78),
        ]
        for name, loc, look, lens in details:
            set_camera(cam, target, loc, look, lens)
            png = os.path.join(PNG_DIR, f'detail-{name}.png')
            render_png(sc, png, DETAIL_SIZE, DETAIL_SIZE, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'detail-{name}.webp'), quality=82, alpha=True)
        set_camera(cam, target, (0, -9.2, 3.05), (0, 0, 1.02), 57)

    if wanted('frames'):
        sc.cycles.samples = 8 if QUICK else 12
        sc.cycles.max_bounces = 7
        sc.cycles.transmission_bounces = 7
        apply_state('title')
        for i in FRAMES:
            root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
            png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
            render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(TURNTABLE_DIR, f'prism-{i:02d}.webp'), quality=78, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written (only=' + ONLY + ')')


main()
