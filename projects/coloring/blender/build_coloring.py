"""Coloring Studio — Color Atelier Mk II, procedural Blender 5.3 scene (headless).

Usage:
  blender -b -P projects/coloring/blender/build_coloring.py
  blender -b -P projects/coloring/blender/build_coloring.py -- --quick
  blender -b -P projects/coloring/blender/build_coloring.py -- --only stills
  blender -b -P projects/coloring/blender/build_coloring.py -- --only frames --frames=36
  blender -b -P projects/coloring/blender/build_coloring.py -- --og-only

Normal run writes:
  models3d/coloring-studio.glb
  assets/blender/{hero,og}.webp
  assets/blender/state-{idle,active,saved,error}.webp
  assets/blender/detail-{wheel,brush,tile}.webp
  assets/blender/turntable/colorstudio-00.webp .. colorstudio-35.webp

Named materials (Well_0..8, RingColor_0..11, Tile_0..6, BrushTip) are recolored live
by js/viewer3d.js from the palette and the current colour.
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
    BASE = os.path.join(tempfile.gettempdir(), 'coloring-atelier-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 300, 375
    HERO_W, HERO_H = 640, 800
    OG_W, OG_H = 800, 420
    STATE_W, STATE_H = 420, 525
    DETAIL_SIZE = 360
    FRAMES = [0, 12, 24, 30]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'coloring-atelier-png')
    SAMPLES = 24
    FRAME_W, FRAME_H = 480, 600
    HERO_W, HERO_H = 1200, 1500
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 720, 900
    DETAIL_SIZE = 640
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}
WELLS = []
RING_BEADS = []
TILES = []
LIGHTS = {}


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


def set_material_color(mat, base, emission_color=None, strength=None):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if not bsdf:
        return
    bsdf.inputs['Base Color'].default_value = (*base, 1.0)
    if emission_color is not None and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*emission_color, 1.0)
    if strength is not None and 'Emission Strength' in bsdf.inputs:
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


def rounded_box(name, dims, loc, mat, coll, radius=0.06, segments=4, rotation=(0, 0, 0)):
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


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=56, minor_segments=12):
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


def add_text(name, body, loc, size, mat, coll, extrude=0.012, rotation=(math.radians(90), 0, 0)):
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


def axis_point(center, angle_y, z_offset, x_offset=0.0, y_offset=0.0):
    c = math.cos(angle_y)
    s = math.sin(angle_y)
    return (
        center[0] + x_offset * c + z_offset * s,
        center[1] + y_offset,
        center[2] - x_offset * s + z_offset * c,
    )


def parent_all(root, objects):
    for obj in objects:
        if obj is not root and obj.parent is None:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 64
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -9.6, 0.32)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, 0.08)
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

    area('KeyWarm', (-3.4, -5.6, 5.0), 210, 4.2, (1.0, 0.94, 0.86))
    area('FillCyan', (4.2, -3.8, 2.8), 128, 3.6, (0.24, 0.82, 1.0))
    area('FillRose', (-4.3, -3.2, 0.1), 108, 3.4, (1.0, 0.38, 0.62))
    area('RimAmber', (2.8, 1.2, 4.0), 150, 2.8, (1.0, 0.68, 0.32))
    area('RimMint', (-2.8, 1.2, 0.4), 120, 2.6, (0.35, 1.0, 0.74))
    area('FrontSoft', (0, -6.6, 2.0), 38, 4.8, (1.0, 0.98, 0.95))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.02, 0.018, 0.065, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropAtelier')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.012, 0.012, 0.04, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.004, 0.008, 0.03, 1.0)
        e1 = ramp.color_ramp.elements.new(0.38)
        e1.color = (0.018, 0.02, 0.105, 1.0)
        e2 = ramp.color_ramp.elements.new(0.7)
        e2.color = (0.09, 0.024, 0.13, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.015, 0.075, 0.105, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.26
        side = nodes.new('ShaderNodeValToRGB')
        side.color_ramp.elements[0].position = 0.05
        side.color_ramp.elements[0].color = (0.075, 0.018, 0.045, 1.0)
        side.color_ramp.elements[1].position = 0.95
        side.color_ramp.elements[1].color = (0.0, 0.06, 0.08, 1.0)
        links.new(sep.outputs['X'], side.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(side.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.66
    bpy.ops.mesh.primitive_plane_add(size=18, location=(0, 3.2, 0.0), rotation=(math.radians(90), 0, 0))
    plane = finish(bpy.context.active_object, 'StudioBackdrop', m, coll)
    return plane


# ------------------------------------------------------------------ materials

PAINT_HEX = [
    (0.96, 0.16, 0.32), (1.0, 0.44, 0.08), (1.0, 0.68, 0.12),
    (0.42, 0.86, 0.18), (0.10, 0.88, 0.56), (0.10, 0.78, 0.92),
    (0.22, 0.46, 0.98), (0.48, 0.28, 1.0), (0.88, 0.18, 0.78),
]
RING_HEX = [
    (0.98, 0.22, 0.38), (1.0, 0.42, 0.18), (1.0, 0.68, 0.18),
    (0.74, 0.86, 0.2), (0.28, 0.9, 0.52), (0.12, 0.82, 0.86),
    (0.22, 0.62, 1.0), (0.42, 0.38, 1.0), (0.72, 0.28, 1.0),
    (0.96, 0.2, 0.72), (1.0, 0.34, 0.52), (1.0, 0.56, 0.34),
]
TILE_HEX = [
    (1.0, 0.34, 0.52), (1.0, 0.62, 0.22), (1.0, 0.82, 0.32),
    (0.32, 0.94, 0.62), (0.22, 0.72, 1.0), (0.58, 0.44, 1.0), (0.96, 0.28, 0.78),
]


def create_materials():
    global MATS
    MATS = {
        'glass': make_material('PaletteGlass', (0.62, 0.84, 1.0), roughness=0.028, ior=1.46, coat=0.6,
                               coat_roughness=0.02, transmission=0.97,
                               volume_absorption=(0.2, 0.5, 0.9), volume_density=0.14),
        'opal': make_material('OpalPanel', (0.94, 0.95, 1.0), roughness=0.2, ior=1.44, coat=0.35,
                              transmission=0.45, volume_absorption=(0.62, 0.68, 0.95), volume_density=0.1),
        'opaque_paper': make_material('PaperPanel', (0.92, 0.9, 0.86), roughness=0.55, coat=0.1,
                                      emission=(0.85, 0.83, 0.8), emission_strength=0.18),
        'glass_handle': make_material('BrushGlass', (0.68, 0.84, 1.0), roughness=0.035, ior=1.45, coat=0.45,
                                      transmission=0.92, volume_absorption=(0.32, 0.45, 0.95), volume_density=0.26),
        'pencil': make_material('PencilBodyMat', (0.98, 0.76, 0.36), roughness=0.2, coat=0.5,
                                emission=(1.0, 0.6, 0.22), emission_strength=0.35),
        'metal_gold': make_material('MetalGold', (0.96, 0.7, 0.3), metallic=1.0, roughness=0.17, coat=0.3),
        'metal_dark': make_material('MetalDark', (0.07, 0.08, 0.14), metallic=0.9, roughness=0.24, coat=0.3),
        'wood': make_material('PencilWood', (0.86, 0.7, 0.48), roughness=0.55),
        'graphite': make_material('Graphite', (0.035, 0.035, 0.045), metallic=0.25, roughness=0.32),
        'eraser': make_material('Eraser', (1.0, 0.42, 0.56), roughness=0.42, coat=0.25,
                                emission=(1.0, 0.3, 0.44), emission_strength=0.28),
        'label': make_material('LabelInk', (0.88, 0.96, 1.0), roughness=0.24,
                               emission=(0.55, 0.9, 1.0), emission_strength=1.2),
        'brush_tip': make_material('BrushTip', (0.14, 0.78, 0.96), roughness=0.18, coat=0.6,
                                   emission=(0.12, 0.78, 1.0), emission_strength=0.85),
        'ring_glass': make_material('RingGlass', (0.62, 0.86, 1.0), roughness=0.04, ior=1.45, coat=0.6,
                                    transmission=0.94, volume_absorption=(0.3, 0.55, 0.94), volume_density=0.12),
        'jar_glass': make_material('JarGlass', (0.64, 0.86, 1.0), roughness=0.035, ior=1.45, coat=0.55,
                                   transmission=0.95, volume_absorption=(0.2, 0.55, 0.85), volume_density=0.16),
        'jar_water': make_material('JarWater', (0.12, 0.72, 0.96), roughness=0.08, ior=1.33,
                                   transmission=0.82, coat=0.3, volume_absorption=(0.1, 0.55, 0.95), volume_density=0.5,
                                   emission=(0.1, 0.55, 0.95), emission_strength=0.35),
        'drop_glass': make_material('GlassDropMat', (0.72, 0.88, 1.0), roughness=0.04, ior=1.45, coat=0.45,
                                    transmission=0.95, volume_absorption=(0.35, 0.55, 0.95), volume_density=0.2),
        'tile_glass': make_material('TileGlass', (0.72, 0.86, 1.0), roughness=0.04, ior=1.45, coat=0.65,
                                    transmission=0.94, volume_absorption=(0.2, 0.55, 0.9), volume_density=0.12),
        'tile_frame': make_material('TileFrame', (0.9, 0.92, 1.0), roughness=0.15, metallic=0.25, coat=0.6),
    }
    for i, base in enumerate(PAINT_HEX):
        MATS[f'well_{i}'] = make_material(f'Well_{i}', base, roughness=0.13, coat=0.85,
                                          coat_roughness=0.02, ior=1.47,
                                          emission=base, emission_strength=0.55)
    for i, base in enumerate(RING_HEX):
        MATS[f'ring_{i}'] = make_material(f'RingColor_{i}', base, roughness=0.12, coat=0.8,
                                          emission=base, emission_strength=0.7)
    for i, base in enumerate(TILE_HEX):
        MATS[f'tile_{i}'] = make_material(f'Tile_{i}', base, roughness=0.07, ior=1.45, coat=0.6,
                                          transmission=0.55, volume_absorption=base, volume_density=0.25,
                                          emission=base, emission_strength=0.4)
    return MATS


# ---------------------------------------------------------------------- model

def build_palette(coll, objs):
    M = MATS
    tray = rounded_box('PaletteTray', (2.12, 0.15, 1.46), (-0.36, 0.02, -0.06), M['glass'], coll,
                       radius=0.2, segments=9)
    objs.append(tray)
    panel = rounded_box('PalettePanel', (1.84, 0.035, 1.18), (-0.36, -0.075, -0.06), M['opal'], coll,
                        radius=0.14, segments=6)
    objs.append(panel)
    # Brushed metal side rails on the tray.
    for side, x in (('L', -1.44), ('R', 0.72)):
        rail = rounded_box(f'PaletteRail_{side}', (0.032, 0.075, 1.3), (x, -0.02, -0.06), M['metal_gold'], coll,
                           radius=0.015, segments=3)
        objs.append(rail)

    # 3 x 3 paint wells with glass rims and glossy paint pools.
    xs = [-0.93, -0.36, 0.21]
    zs = [0.31, -0.06, -0.43]
    idx = 0
    for row, z in enumerate(zs):
        for col, x in enumerate(xs):
            base = PAINT_HEX[idx]
            well = sphere(f'PaintWell_{idx}', 0.165, (x, -0.135, z), M[f'well_{idx}'], coll,
                          segments=36, rings=18, scale=(1.0, 0.28, 1.0))
            objs.append(well)
            WELLS.append(well)
            rim = torus(f'WellRim_{idx}', 0.168, 0.021, (x, -0.12, z), M['drop_glass'], coll,
                        rotation=(math.radians(90), 0, 0), major_segments=44, minor_segments=8)
            objs.append(rim)
            hi = sphere(f'WellGloss_{idx}', 0.032, (x - 0.062, -0.18, z + 0.058), M['tile_glass'], coll,
                        segments=16, rings=8, scale=(1.0, 0.4, 1.0))
            objs.append(hi)
            idx += 1
    label = add_text('PaletteLabel', 'COLOR ATELIER', (-0.36, -0.105, -0.67), 0.098, M['label'], coll, 0.01)
    objs.append(label)

    # Small splashes around the tray.
    splashes = [(-1.38, -0.24, 0.62, 0.045, 2), (0.78, -0.28, 0.45, 0.05, 0),
                (-1.12, -0.3, -0.75, 0.042, 4), (0.46, -0.32, -0.82, 0.036, 6)]
    for i, (x, y, z, r, ci) in enumerate(splashes):
        drop = sphere(f'PaintSplash_{i}', r, (x, y, z), M[f'well_{ci}'], coll,
                      segments=20, rings=10, scale=(1.0, 0.38, 1.0))
        objs.append(drop)
    return tray


def build_stained_tile(coll, objs, root):
    M = MATS
    board = bpy.data.objects.new('StainedTileRoot', None)
    coll.objects.link(board)
    board.location = (1.26, 0.24, 0.42)
    board.rotation_euler = (math.radians(-4), math.radians(-14), math.radians(8))
    objs.append(board)
    base = rounded_box('StainedTileBoard', (1.3, 0.12, 1.3), (0, 0, 0), M['tile_glass'], coll,
                       radius=0.16, segments=7)
    base.parent = board
    base.location = (0, 0, 0)
    objs.append(base)
    paper = rounded_box('StainedTilePaper', (1.06, 0.03, 1.06), (0, -0.07, 0), M['opaque_paper'], coll,
                        radius=0.12, segments=5)
    paper.parent = board
    paper.location = (0, -0.07, 0)
    objs.append(paper)
    frame = torus('StainedTileRim', 0.5, 0.022, (0, -0.095, 0), M['metal_gold'], coll,
                  rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=8)
    frame.parent = board
    frame.location = (0, -0.095, 0)
    objs.append(frame)

    # Seven-cell rosette; every cell has a stable material for live recolouring.
    cells = [(0.0, 0.0, 0.185)]
    for i in range(6):
        a = math.radians(60 * i - 90)
        cells.append((math.cos(a) * 0.31, math.sin(a) * 0.31, 0.155))
    for i, (cx, cz, radius) in enumerate(cells):
        cell = cylinder(f'TileCell_{i}', radius, 0.055, (0, -0.115, 0), M[f'tile_{i}'], coll,
                        vertices=6 if i == 0 else 6, rotation=(math.radians(90), 0, math.radians(30)))
        cell.parent = board
        cell.location = (cx, -0.115, cz)
        bevel(cell, 0.018, 2)
        objs.append(cell)
        TILES.append(cell)
    # Glass glaze sheet over the rosette.
    glaze = rounded_box('StainedTileGlaze', (1.02, 0.018, 1.02), (0, -0.16, 0), M['tile_glass'], coll,
                        radius=0.11, segments=5)
    glaze.parent = board
    glaze.location = (0, -0.16, 0)
    objs.append(glaze)
    return board


def build_ring(coll, objs):
    M = MATS
    center = (-1.16, 0.28, 1.02)
    ring = torus('ColorRing', 0.285, 0.032, center, M['ring_glass'], coll,
                 rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=12)
    objs.append(ring)
    for i in range(12):
        a = 2 * math.pi * i / 12
        bead = sphere(f'ColorRingBead_{i}', 0.064,
                      (center[0] + math.cos(a) * 0.285, center[1] - 0.075, center[2] + math.sin(a) * 0.285),
                      M[f'ring_{i}'], coll, segments=24, rings=12)
        objs.append(bead)
        RING_BEADS.append(bead)
    return ring


def build_brush_jar(coll, objs):
    M = MATS
    jar_x, jar_z = 1.42, -0.58
    jar = cylinder('PaintJar', 0.24, 0.48, (jar_x, -0.16, jar_z), M['jar_glass'], coll,
                   vertices=48, bevel_width=0.03)
    objs.append(jar)
    water = cylinder('JarWater', 0.18, 0.3, (jar_x, -0.16, jar_z - 0.06), M['jar_water'], coll,
                     vertices=40)
    objs.append(water)
    rim = torus('JarRim', 0.24, 0.026, (jar_x, -0.16, jar_z + 0.24), M['metal_gold'], coll,
                major_segments=56, minor_segments=10)
    objs.append(rim)
    brush_center = (jar_x + 0.05, -0.17, 0.18)
    brush_angle = math.radians(12)
    handle = cylinder('JarBrushHandle', 0.05, 0.92, axis_point(brush_center, brush_angle, 0.12),
                      M['glass_handle'], coll, vertices=32, rotation=(0, brush_angle, 0), bevel_width=0.012)
    objs.append(handle)
    ferrule = cylinder('JarBrushFerrule', 0.058, 0.16, axis_point(brush_center, brush_angle, -0.33),
                       M['metal_gold'], coll, vertices=36, rotation=(0, brush_angle, 0), bevel_width=0.012)
    objs.append(ferrule)
    bristles = cone('BrushTip', 0.075, 0.22, axis_point(brush_center, brush_angle, -0.51),
                    M['brush_tip'], coll, vertices=32, radius2=0.035,
                    rotation=(0, brush_angle, 0))
    objs.append(bristles)
    cap = sphere('JarBrushCap', 0.058, axis_point(brush_center, brush_angle, 0.59),
                 M['metal_gold'], coll, segments=24, rings=12)
    objs.append(cap)

    # Flat brush in the lower-left foreground.
    flat_center = (-0.45, -0.38, -0.88)
    flat_angle = math.radians(-78)
    flat_handle = cylinder('FlatBrushHandle', 0.058, 0.66, axis_point(flat_center, flat_angle, 0.34),
                           M['glass_handle'], coll, vertices=32, rotation=(0, flat_angle, 0), bevel_width=0.014)
    objs.append(flat_handle)
    flat_cap = sphere('FlatBrushCap', 0.065, axis_point(flat_center, flat_angle, 0.67),
                      M['metal_gold'], coll, segments=24, rings=12)
    objs.append(flat_cap)
    flat_ferrule = cylinder('FlatBrushFerrule', 0.065, 0.17, axis_point(flat_center, flat_angle, -0.07),
                            M['metal_gold'], coll, vertices=36, rotation=(0, flat_angle, 0), bevel_width=0.014)
    objs.append(flat_ferrule)
    flat_bristles = cone('FlatBrushTip', 0.09, 0.3, axis_point(flat_center, flat_angle, -0.3),
                         M['brush_tip'], coll, vertices=36, radius2=0.045,
                         rotation=(0, flat_angle, 0))
    objs.append(flat_bristles)


def build_pencil(coll, objs):
    M = MATS
    pencil_center = (-0.55, -0.34, 0.98)
    pencil_angle = math.radians(-55)
    body = cylinder('PencilBody', 0.054, 0.7, axis_point(pencil_center, pencil_angle, 0.02),
                    M['pencil'], coll, vertices=36, rotation=(0, pencil_angle, 0), bevel_width=0.01)
    objs.append(body)
    band = cylinder('PencilBand', 0.061, 0.08, axis_point(pencil_center, pencil_angle, 0.38),
                    M['metal_gold'], coll, vertices=32, rotation=(0, pencil_angle, 0), bevel_width=0.008)
    objs.append(band)
    eraser = cylinder('PencilEraser', 0.056, 0.12, axis_point(pencil_center, pencil_angle, 0.47),
                      M['eraser'], coll, vertices=32, rotation=(0, pencil_angle, 0), bevel_width=0.014)
    objs.append(eraser)
    wood = cone('PencilWood', 0.054, 0.16, axis_point(pencil_center, pencil_angle, -0.405),
                M['wood'], coll, vertices=32, radius2=0.012, rotation=(0, pencil_angle + math.pi, 0))
    objs.append(wood)
    tip = sphere('PencilGraphite', 0.025, axis_point(pencil_center, pencil_angle, -0.48),
                 M['graphite'], coll, segments=18, rings=9)
    objs.append(tip)


def build_decor(coll, objs):
    M = MATS
    tiles = [
        ('SwatchMint', (-1.66, -0.26, 0.3), 4, 0.23, 0.2),
        ('SwatchRose', (-1.52, -0.3, -0.56), 0, 0.2, -0.18),
        ('SwatchAmber', (0.32, -0.28, 1.08), 2, 0.2, 0.16),
    ]
    for name, loc, color_idx, size, rot in tiles:
        tile = rounded_box(name, (size, 0.1, size), loc, M[f'ring_{color_idx}'], coll, radius=0.065, segments=5,
                           rotation=(0, rot, 0))
        objs.append(tile)
        gem = sphere(name + 'Gem', size * 0.22, (loc[0], loc[1] - 0.062, loc[2]), M['drop_glass'], coll,
                     segments=20, rings=10, scale=(1.0, 0.4, 1.0))
        objs.append(gem)
    drops = [
        ((-1.5, -0.36, 0.94), 0.06, 0), ((-0.86, -0.38, 0.72), 0.04, 5),
        ((0.22, -0.4, -0.94), 0.058, 2), ((1.02, -0.42, -1.0), 0.044, 8),
        ((1.72, -0.34, 0.12), 0.05, 6), ((1.62, -0.32, -0.92), 0.044, 4),
        ((-1.6, -0.34, -0.18), 0.042, 3), ((-0.1, -0.44, 0.95), 0.036, 1),
    ]
    for i, (loc, r, color_idx) in enumerate(drops):
        drop = sphere(f'FloatingDrop_{i}', r, loc, M[f'ring_{color_idx}'], coll, segments=22, rings=11)
        objs.append(drop)


def build_scene_objects(sc):
    coll = bpy.data.collections.new('ColorAtelier')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('ColorAtelierRoot', None)
    coll.objects.link(root)
    objs = []
    build_palette(coll, objs)
    build_stained_tile(coll, objs, root)
    build_ring(coll, objs)
    build_brush_jar(coll, objs)
    build_pencil(coll, objs)
    build_decor(coll, objs)
    parent_all(root, objs)
    return coll, root, objs


# --------------------------------------------------------------------- states

STATE_LOOK = {
    'idle': {'boost': 1.0, 'label': (0.58, 0.92, 1.0), 'label_power': 1.15, 'tip': (0.14, 0.78, 0.96),
             'tip_power': 0.85, 'key': 210, 'rim_amber': 150, 'rim_mint': 120},
    'active': {'boost': 1.45, 'label': (1.0, 0.42, 0.62), 'label_power': 1.8, 'tip': (1.0, 0.42, 0.62),
               'tip_power': 1.8, 'key': 225, 'rim_amber': 190, 'rim_mint': 105},
    'saved': {'boost': 1.25, 'label': (0.4, 1.0, 0.74), 'label_power': 1.8, 'tip': (0.35, 1.0, 0.74),
              'tip_power': 1.7, 'key': 215, 'rim_amber': 175, 'rim_mint': 170},
    'error': {'boost': 1.22, 'label': (1.0, 0.48, 0.36), 'label_power': 1.9, 'tip': (1.0, 0.42, 0.34),
              'tip_power': 1.8, 'key': 200, 'rim_amber': 200, 'rim_mint': 85},
}

BASE_WELLS = list(PAINT_HEX)
BASE_RINGS = list(RING_HEX)
BASE_TILES = list(TILE_HEX)


def apply_state(state):
    look = STATE_LOOK.get(state, STATE_LOOK['idle'])
    boost = look['boost']
    for i, base in enumerate(BASE_WELLS):
        set_material_color(MATS[f'well_{i}'], base, base, 0.55 * boost)
    for i, base in enumerate(BASE_RINGS):
        set_material_color(MATS[f'ring_{i}'], base, base, 0.7 * boost)
    for i, base in enumerate(BASE_TILES):
        if state == 'error':
            tint = (min(1.0, base[0] * 0.65 + 0.35), base[1] * 0.42, base[2] * 0.38)
        elif state == 'saved':
            tint = (base[0] * 0.72, min(1.0, base[1] * 0.7 + 0.28), min(1.0, base[2] * 0.75 + 0.12))
        else:
            tint = base
        set_material_color(MATS[f'tile_{i}'], tint, tint, 0.4 * boost)
    set_material_color(MATS['label'], look['label'], look['label'], look['label_power'])
    set_material_color(MATS['brush_tip'], look['tip'], look['tip'], look['tip_power'])
    if 'KeyWarm' in LIGHTS:
        LIGHTS['KeyWarm'].data.energy = look['key']
    if 'RimAmber' in LIGHTS:
        LIGHTS['RimAmber'].data.energy = look['rim_amber']
    if 'RimMint' in LIGHTS:
        LIGHTS['RimMint'].data.energy = look['rim_mint']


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


def set_camera(cam, target, loc, look, lens=64):
    cam.data.lens = lens
    cam.location = loc
    target.location = look


def main():
    global SAMPLES
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs = build_scene_objects(sc)
    print('ColorAtelierMk2 objects:', len(objs))

    if OG_ONLY and not QUICK:
        apply_state('idle')
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        set_camera(cam, target, (0, -9.7, 0.3), (0, 0, 0.06), 53)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    if ONLY in ('all', 'glb'):
        apply_state('idle')
        export_glb(root, os.path.join(MODELS_DIR, 'coloring-studio.glb'))

    if wanted('hero'):
        apply_state('idle')
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        set_camera(cam, target, (0, -9.7, 0.32), (0, 0, 0.08), 64)
        render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    if wanted('og'):
        apply_state('idle')
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        set_camera(cam, target, (0, -9.7, 0.3), (0, 0, 0.06), 53)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)

    if wanted('stills'):
        apply_state('idle')
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        set_camera(cam, target, (0, -9.7, 0.32), (0, 0, 0.08), 64)
        for state in ('idle', 'active', 'saved', 'error'):
            apply_state(state)
            if state == 'active':
                root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-16))
                set_camera(cam, target, (0, -9.2, 0.34), (0, 0, 0.08), 66)
            elif state == 'saved':
                root.rotation_euler = (math.radians(-4), math.radians(5), math.radians(-4))
                set_camera(cam, target, (0, -9.4, 0.3), (0, 0, 0.08), 65)
            elif state == 'error':
                root.rotation_euler = (math.radians(-6), math.radians(4), math.radians(-8))
                set_camera(cam, target, (0, -10.0, 0.22), (0, 0, 0.06), 62)
            else:
                root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
                set_camera(cam, target, (0, -9.7, 0.32), (0, 0, 0.08), 64)
            png = os.path.join(PNG_DIR, f'state-{state}.png')
            render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)
        apply_state('idle')
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))

    if wanted('details'):
        apply_state('idle')
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        details = [
            ('wheel', (-1.0, -4.2, 0.92), (-1.05, -0.15, 0.92), 92),
            ('brush', (1.2, -4.2, -0.38), (1.25, -0.15, -0.28), 88),
            ('tile', (1.1, -4.4, 0.35), (1.2, 0.0, 0.4), 88),
        ]
        for name, loc, look, lens in details:
            set_camera(cam, target, loc, look, lens)
            png = os.path.join(PNG_DIR, f'detail-{name}.png')
            render_png(sc, png, DETAIL_SIZE, DETAIL_SIZE, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'detail-{name}.webp'), quality=82, alpha=True)
        set_camera(cam, target, (0, -9.7, 0.32), (0, 0, 0.08), 64)

    if wanted('frames'):
        sc.cycles.samples = 8 if QUICK else 12
        sc.cycles.max_bounces = 7
        sc.cycles.transmission_bounces = 7
        apply_state('idle')
        root.rotation_euler = (0, 0, 0)
        for i in FRAMES:
            root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
            png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
            render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(TURNTABLE_DIR, f'colorstudio-{i:02d}.webp'), quality=78, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written (only=' + ONLY + ')')


main()
