"""Text Lab — liquid-glass OCR lens, procedural scene for Blender 5.3 (headless).

Usage:
  blender -b -P projects/text-lab/blender/build_textlens.py
  blender -b -P projects/text-lab/blender/build_textlens.py -- --quick
  blender -b -P projects/text-lab/blender/build_textlens.py -- --og-only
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
    BASE = os.path.join(tempfile.gettempdir(), 'textlens-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'blender')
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
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'textlens-blender-png')
    SAMPLES = 32
    FRAME_W, FRAME_H = 480, 600
    HERO_W, HERO_H = 900, 1125
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 600, 750
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)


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


def set_emission(mat, color, strength):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*color, 1.0)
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


def cylinder(name, radius, depth, loc, mat, coll, vertices=48, rotation=(0, 0, 0), bevel_width=0.0):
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


def sphere(name, radius, loc, mat, coll, segments=40, rings=20, scale=None):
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


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=64, minor_segments=14):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def add_text(name, body, loc, size, mat, coll, extrude=0.015):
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
    obj.rotation_euler = (math.radians(90), 0, 0)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception:
        pass
    obj.select_set(False)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 82
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -8.6, 0.35)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, -0.05)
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

    area('Key', (-3.6, -5.4, 5.4), 200, 4.2, (1.0, 0.97, 0.93))
    area('FillCyan', (4.4, -3.4, 2.6), 105, 3.4, (0.24, 0.76, 1.0))
    area('FillViolet', (-4.6, -2.6, 0.2), 80, 3.0, (0.56, 0.38, 1.0))
    area('RimCyan', (2.6, 1.4, 4.0), 170, 2.8, (0.30, 0.84, 1.0))
    area('RimMagenta', (-3.0, 1.3, 0.8), 120, 2.4, (1.0, 0.28, 0.58))
    area('FrontSoft', (0, -6.4, 2.2), 40, 4.5, (0.94, 0.97, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.014, 0.022, 0.07, 1.0)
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
        e0.color = (0.003, 0.008, 0.03, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.02, 0.025, 0.15, 1.0)
        e2 = ramp.color_ramp.elements.new(0.74)
        e2.color = (0.10, 0.03, 0.27, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.01, 0.15, 0.25, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.24
        cyan = nodes.new('ShaderNodeValToRGB')
        cyan.color_ramp.elements[0].position = 0.05
        cyan.color_ramp.elements[0].color = (0.016, 0.005, 0.04, 1.0)
        cyan.color_ramp.elements[1].position = 0.95
        cyan.color_ramp.elements[1].color = (0.0, 0.09, 0.15, 1.0)
        links.new(sep.outputs['X'], cyan.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(cyan.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.6
    bpy.ops.mesh.primitive_plane_add(size=16, location=(0, 2.8, 0.0), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.name = 'StudioBackdrop'
    plane.data.materials.append(m)
    move_to(plane, coll)
    return plane


# ------------------------------------------------------------------ materials

MATS = {}


def create_materials():
    global MATS
    MATS = {
        'glass': make_material('GlassLens', (0.70, 0.92, 1.0), roughness=0.025, ior=1.46, coat=0.5,
                               coat_roughness=0.02, transmission=1.0,
                               volume_absorption=(0.30, 0.82, 0.98), volume_density=0.12),
        'glass_plate': make_material('GlassPlate', (0.52, 0.72, 0.98), roughness=0.05, ior=1.45, coat=0.5,
                                     coat_roughness=0.02, transmission=0.94,
                                     volume_absorption=(0.24, 0.45, 0.9), volume_density=0.28),
        'glass_handle': make_material('GlassHandle', (0.80, 0.86, 1.0), roughness=0.04, ior=1.45, coat=0.4,
                                      transmission=0.92, volume_absorption=(0.5, 0.4, 0.95), volume_density=0.25),
        'metal_dark': make_material('MetalDark', (0.09, 0.12, 0.20), metallic=0.9, roughness=0.25, coat=0.3),
        'metal_mid': make_material('MetalMid', (0.36, 0.44, 0.60), metallic=1.0, roughness=0.2, coat=0.2),
        'panel': make_material('PanelNavy', (0.025, 0.04, 0.11), metallic=0.55, roughness=0.24, coat=0.7,
                               emission=(0.02, 0.04, 0.11), emission_strength=0.35),
        'text_light': make_material('TextLight', (0.82, 0.96, 1.0), roughness=0.25,
                                    emission=(0.45, 0.9, 1.0), emission_strength=1.1),
        'text_dim': make_material('TextDim', (0.46, 0.58, 0.9), roughness=0.3,
                                  emission=(0.3, 0.42, 0.9), emission_strength=0.5),
        'beam': make_material('ScanBeam', (0.3, 0.92, 1.0), roughness=0.2,
                              emission=(0.3, 0.92, 1.0), emission_strength=4.0),
        'core': make_material('LensCore', (0.3, 0.8, 1.0), roughness=0.15,
                              emission=(0.3, 0.8, 1.0), emission_strength=3.2),
        'led': make_material('LedAccent', (0.2, 0.95, 1.0), roughness=0.15,
                             emission=(0.2, 0.95, 1.0), emission_strength=4.0),
        'tile_violet': make_material('TileViolet', (0.55, 0.42, 1.0), roughness=0.05, ior=1.45,
                                     transmission=0.8, coat=0.5, volume_absorption=(0.4, 0.28, 0.95), volume_density=0.4),
        'tile_coral': make_material('TileCoral', (1.0, 0.42, 0.5), roughness=0.06, ior=1.45,
                                    transmission=0.78, coat=0.5, volume_absorption=(1.0, 0.2, 0.35), volume_density=0.4),
        'tile_mint': make_material('TileMint', (0.35, 0.95, 0.72), roughness=0.06, ior=1.45,
                                   transmission=0.8, coat=0.5, volume_absorption=(0.2, 0.9, 0.6), volume_density=0.35),
        'glyph': make_material('Glyph', (1.0, 0.9, 0.86), roughness=0.2,
                               emission=(1.0, 0.75, 0.65), emission_strength=1.4),
    }
    return MATS


# ---------------------------------------------------------------------- model

def build_scene_objects(sc):
    coll = bpy.data.collections.new('TextLens')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('TextLensRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []

    # Main glass document plate facing camera.
    plate = rounded_box('DocumentPlate', (1.72, 0.11, 1.16), (0, 0, 0), M['glass_plate'], coll,
                        radius=0.14, segments=9)
    objs.append(plate)

    # Inner navy panel behind text for readability, leaving a clear glass border.
    panel = rounded_box('DocumentPanel', (1.46, 0.03, 0.9), (0, 0.075, 0), M['panel'], coll,
                        radius=0.09, segments=5)
    objs.append(panel)

    # Extruded text lines on the front of the plate.
    title = add_text('TitleText', 'TEXT LAB', (-0.19, -0.095, 0.3), 0.23, M['text_light'], coll, 0.018)
    objs.append(title)
    subtitle = add_text('SubtitleText', 'LOCAL OCR', (-0.2, -0.095, 0.08), 0.10, M['text_dim'], coll, 0.012)
    objs.append(subtitle)

    # Abstract recognised lines with variable widths.
    line_specs = [(-0.82, 0.32, -0.12), (-0.86, 0.46, -0.22), (-0.84, 0.22, -0.32), (-0.86, 0.54, -0.42),
                  (-0.83, 0.38, -0.52)]
    for i, (x, w, z) in enumerate(line_specs):
        mat = M['text_light'] if i in (1, 3) else M['text_dim']
        bar = rounded_box(f'TextLine_{i}', (w, 0.018, 0.036), (x + w / 2, -0.095, z), mat, coll,
                          radius=0.016, segments=3)
        objs.append(bar)
        dot = sphere(f'TextDot_{i}', 0.032, (0.72, -0.095, z), M['led'], coll, segments=16, rings=8)
        objs.append(dot)

    # Scan beam crossing the document.
    beam = rounded_box('ScanBeam', (1.8, 0.03, 0.035), (0, -0.22, -0.12), M['beam'], coll,
                       radius=0.017, segments=3)
    objs.append(beam)
    beam_glow = rounded_box('ScanBeamGlow', (1.55, 0.012, 0.11), (0, -0.19, -0.12), M['beam'], coll,
                            radius=0.05, segments=3)
    objs.append(beam_glow)

    # Corner scan brackets.
    bw, bh = 1.06, 0.78
    for sx in (-1, 1):
        for sz in (-1, 1):
            h = rounded_box(f'BracketH_{sx}_{sz}', (0.22, 0.035, 0.035), (sx * (bw - 0.08), -0.2, sz * bh),
                            M['metal_mid'], coll, radius=0.017, segments=3)
            v = rounded_box(f'BracketV_{sx}_{sz}', (0.035, 0.035, 0.22), (sx * bw, -0.2, sz * (bh - 0.08)),
                            M['metal_mid'], coll, radius=0.017, segments=3)
            objs.extend([h, v])
    # Emissive corner accents.
    for i, (cx, cz, mat) in enumerate([(-bw, bh, M['led']), (bw, bh, M['tile_violet']),
                                        (-bw, -bh, M['tile_coral']), (bw, -bh, M['tile_mint'])]):
        acc = rounded_box(f'CornerAccent_{i}', (0.10, 0.045, 0.10), (cx, -0.21, cz), mat, coll,
                          radius=0.03, segments=3)
        objs.append(acc)

    # Magnifying glass: metal rim, glass lens, handle and glowing core.
    lens_center = (0.68, -0.62, 0.08)
    rim = torus('LensRim', 0.44, 0.05, lens_center, M['metal_mid'], coll,
                rotation=(math.radians(90), 0, 0), major_segments=72, minor_segments=16)
    objs.append(rim)
    rim_dark = torus('LensRimInner', 0.395, 0.022, (lens_center[0], lens_center[1] - 0.04, lens_center[2]),
                     M['metal_dark'], coll, rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=10)
    objs.append(rim_dark)
    lens = sphere('LensGlass', 0.41, lens_center, M['glass'], coll, segments=48, rings=24, scale=(1.0, 0.26, 1.0))
    objs.append(lens)
    core = sphere('LensCore', 0.13, (lens_center[0] - 0.07, lens_center[1] - 0.06, lens_center[2] + 0.06),
                  M['core'], coll, segments=24, rings=12, scale=(1.0, 0.5, 1.0))
    objs.append(core)
    collar = cylinder('HandleCollar', 0.105, 0.12, (1.01, -0.56, -0.25), M['metal_dark'], coll, vertices=36,
                      rotation=(0, math.radians(45), 0), bevel_width=0.02)
    objs.append(collar)
    handle = rounded_box('LensHandle', (0.52, 0.13, 0.15), (1.25, -0.55, -0.49), M['glass_handle'], coll,
                         radius=0.075, segments=6, rotation=(0, math.radians(45), 0))
    objs.append(handle)
    handle_cap = rounded_box('HandlCap', (0.12, 0.15, 0.18), (1.49, -0.55, -0.73), M['metal_dark'], coll,
                             radius=0.05, segments=4, rotation=(0, math.radians(45), 0))
    objs.append(handle_cap)

    # Floating glass tiles with glyphs for depth and colour.
    tiles = [
        ('TileA', (-1.05, -0.36, 0.48), M['tile_violet'], 'A', 0.14, 0.22),
        ('TileB', (1.02, -0.34, 0.66), M['tile_coral'], 'T', -0.18, 0.18),
        ('TileC', (-1.04, -0.32, -0.52), M['tile_mint'], '9', 0.16, -0.2),
        ('TileD', (0.98, -0.32, -0.66), M['glass_handle'], 'L', -0.12, -0.16),
    ]
    for name, loc, mat, letter, size, rot in tiles:
        tile = rounded_box(name, (size * 1.55, 0.13, size * 1.55), loc, mat, coll, radius=0.06, segments=5,
                           rotation=(0, rot, 0))
        objs.append(tile)
        glyph = add_text(name + 'Glyph', letter, (loc[0], loc[1] - 0.075, loc[2]), size * 0.85, M['glyph'], coll,
                         extrude=0.012)
        glyph.rotation_euler = (math.radians(90), rot, 0)
        objs.append(glyph)

    # Floating glass drops.
    for i, (loc, r, mat) in enumerate([((0.05, -0.42, 0.86), 0.075, M['tile_coral']),
                                        ((-0.35, -0.3, -0.72), 0.055, M['tile_violet']),
                                        ((0.72, -0.45, 0.9), 0.045, M['tile_mint'])]):
        drop = sphere(f'Drop_{i}', r, loc, mat, coll, segments=24, rings=12)
        objs.append(drop)

    parent_all(root, objs)
    return coll, root, objs, {'beam': beam, 'beam_glow': beam_glow, 'core': core}


# --------------------------------------------------------------------- states

def apply_state(state):
    M = MATS
    palette = {
        'idle': ((0.28, 0.9, 1.0), (0.66, 0.4, 1.0)),
        'scanning': ((0.78, 0.48, 1.0), (1.0, 0.42, 0.58)),
        'ready': ((0.38, 1.0, 0.72), (0.28, 0.82, 1.0)),
        'error': ((1.0, 0.62, 0.34), (1.0, 0.38, 0.45)),
    }
    primary, secondary = palette.get(state, palette['idle'])
    beam_strength = {'idle': 2.8, 'scanning': 6.5, 'ready': 2.2, 'error': 3.6}.get(state, 2.8)
    set_emission(M['beam'], primary, beam_strength)
    set_emission(M['core'], secondary, 3.0 if state != 'scanning' else 4.2)
    set_emission(M['led'], primary, 3.6)
    set_emission(M['text_light'], primary, 1.0)
    set_emission(M['text_dim'], secondary, 0.45)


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
    print('TextLens objects:', len(objs))
    apply_state('idle')

    if OG_ONLY:
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        old_lens = cam.data.lens
        cam.data.lens = 50
        cam.location = (0, -8.4, 0.3)
        target.location = (0, 0, 0)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), 1200, 630, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    export_glb(root, os.path.join(MODELS_DIR, 'textlens-scanner.glb'))

    # Hero.
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # OG.
    root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
    old_lens = cam.data.lens
    cam.data.lens = 50
    cam.location = (0, -8.4, 0.3)
    target.location = (0, 0, 0)
    render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
    cam.data.lens = old_lens
    cam.location = (0, -8.6, 0.35)
    target.location = (0, 0, -0.05)

    # State stills (transparent).
    for state in ('idle', 'scanning', 'ready', 'error'):
        apply_state(state)
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        if state == 'scanning':
            refs['beam'].location.z = -0.02
            refs['beam_glow'].location.z = -0.02
        elif state == 'ready':
            refs['beam'].location.z = 0.22
            refs['beam_glow'].location.z = 0.22
        else:
            refs['beam'].location.z = -0.12
            refs['beam_glow'].location.z = -0.12
        png = os.path.join(PNG_DIR, f'state-{state}.png')
        render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    # Turntable frames (idle, transparent).
    apply_state('idle')
    refs['beam'].location.z = -0.12
    refs['beam_glow'].location.z = -0.12
    for i in FRAMES:
        root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(TURNTABLE_DIR, f'textlens-{i:02d}.webp'), quality=80, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
