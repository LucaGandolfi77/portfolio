"""Audio Editor PWA — Audio Prism Mk II for Blender 5.3 (headless).

Usage:
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --quick
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --only stills
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --frames=36

Outputs (normal run):
  models3d/audio-prism.glb
  assets/audio/hero.webp
  assets/audio/og.webp
  assets/audio/state-{idle,playing,rendering,error}.webp
  assets/audio/detail-{wave,knob,meter}.webp
  assets/audio/turntable/audio-prism-00.webp .. audio-prism-35.webp

With --quick only a small preview is written to the system temp directory.
Named nodes/materials are stable so js/viewer3d.js can animate the GLB live.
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
    BASE = os.path.join(tempfile.gettempdir(), 'audio-prism-mk2-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'audio')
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
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'audio')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'audio-prism-mk2-png')
    SAMPLES = 26
    FRAME_W, FRAME_H = 480, 600
    HERO_W, HERO_H = 1200, 1500
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 720, 900
    DETAIL_SIZE = 640
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}
BARS = []
METERS = []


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
    sc.cycles.adaptive_threshold = 0.04 if QUICK else 0.03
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


def cylinder(name, radius, depth, loc, mat, coll, vertices=48, rotation=(0, 0, 0), bevel_width=0.0):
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


def ico(name, radius, loc, mat, coll, subdivisions=2, scale=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=radius, location=loc)
    obj = bpy.context.active_object
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, name, mat, coll)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=56, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    smooth(obj, 60)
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
    cam.location = (0, -8.4, 0.25)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, -0.02)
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

    area('KeyWarm', (-3.2, -5.4, 5.0), 205, 4.0, (1.0, 0.94, 0.86))
    area('FillCyan', (4.4, -3.7, 2.8), 135, 3.6, (0.22, 0.82, 1.0))
    area('FillMint', (-4.2, -3.2, -0.6), 105, 3.4, (0.28, 1.0, 0.72))
    area('RimCyan', (2.8, 1.3, 4.3), 175, 2.8, (0.24, 0.86, 1.0))
    area('RimAmber', (-2.8, 1.2, 2.0), 135, 2.5, (1.0, 0.62, 0.25))
    area('RimCoral', (0.6, 1.4, -2.4), 115, 2.6, (1.0, 0.34, 0.42))
    area('FrontSoft', (0, -6.4, 1.6), 42, 4.6, (0.9, 0.97, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.006, 0.028, 0.052, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropLagoon')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.004, 0.018, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.02
        e0.color = (0.002, 0.014, 0.028, 1.0)
        e1 = ramp.color_ramp.elements.new(0.4)
        e1.color = (0.008, 0.055, 0.11, 1.0)
        e2 = ramp.color_ramp.elements.new(0.72)
        e2.color = (0.015, 0.16, 0.22, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.02, 0.07, 0.16, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.22
        warm = nodes.new('ShaderNodeValToRGB')
        warm.color_ramp.elements[0].position = 0.05
        warm.color_ramp.elements[0].color = (0.04, 0.018, 0.004, 1.0)
        warm.color_ramp.elements[1].position = 0.95
        warm.color_ramp.elements[1].color = (0.18, 0.075, 0.012, 1.0)
        links.new(sep.outputs['X'], warm.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(warm.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.62
    bpy.ops.mesh.primitive_plane_add(size=18, location=(0, 3.2, 0.0), rotation=(math.radians(90), 0, 0))
    plane = finish(bpy.context.active_object, 'StudioBackdrop', m, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'glass_deck': make_material('GlassDeck', (0.54, 0.82, 0.95), roughness=0.035, ior=1.46, coat=0.65,
                                    coat_roughness=0.02, transmission=0.97,
                                    volume_absorption=(0.16, 0.56, 0.78), volume_density=0.18),
        'screen': make_material('ScreenGlass', (0.86, 0.96, 1.0), roughness=0.02, ior=1.45, coat=0.85,
                                coat_roughness=0.015, transmission=1.0),
        'glass_card': make_material('GlassCard', (0.78, 0.9, 0.98), roughness=0.05, ior=1.45, coat=0.55,
                                    transmission=0.93, volume_absorption=(0.28, 0.62, 0.78), volume_density=0.22),
        'rail_glass': make_material('RailGlass', (0.82, 0.94, 1.0), roughness=0.06, ior=1.45, coat=0.5,
                                    transmission=0.88, volume_absorption=(0.3, 0.7, 0.86), volume_density=0.15),
        'knob_glass': make_material('KnobGlass', (0.68, 0.88, 0.98), roughness=0.04, ior=1.46, coat=0.65,
                                    transmission=0.95, volume_absorption=(0.14, 0.5, 0.72), volume_density=0.3),
        'panel': make_material('PanelNavy', (0.014, 0.032, 0.065), metallic=0.55, roughness=0.24, coat=0.75,
                               emission=(0.012, 0.05, 0.085), emission_strength=0.45),
        'metal_dark': make_material('MetalDark', (0.06, 0.1, 0.15), metallic=0.92, roughness=0.24, coat=0.3),
        'metal_mid': make_material('MetalMid', (0.36, 0.48, 0.58), metallic=1.0, roughness=0.18, coat=0.25),
        'bar_cyan': make_material('BarCyan', (0.2, 0.78, 1.0), roughness=0.1, coat=0.8, transmission=0.14,
                                  emission=(0.24, 0.86, 1.0), emission_strength=1.3),
        'bar_mint': make_material('BarMint', (0.25, 0.96, 0.7), roughness=0.1, coat=0.8, transmission=0.14,
                                  emission=(0.28, 1.0, 0.72), emission_strength=1.3),
        'bar_amber': make_material('BarAmber', (1.0, 0.72, 0.28), roughness=0.1, coat=0.8, transmission=0.14,
                                   emission=(1.0, 0.72, 0.28), emission_strength=1.3),
        'bar_coral': make_material('BarCoral', (1.0, 0.42, 0.5), roughness=0.1, coat=0.8, transmission=0.14,
                                   emission=(1.0, 0.42, 0.5), emission_strength=1.3),
        'playhead': make_material('Playhead', (0.62, 0.96, 1.0), roughness=0.12,
                                  emission=(0.56, 0.95, 1.0), emission_strength=5.4),
        'beam_glow': make_material('BeamGlow', (0.3, 0.86, 1.0), roughness=0.2,
                                   emission=(0.3, 0.86, 1.0), emission_strength=1.5),
        'core': make_material('PrismCore', (0.42, 0.86, 1.0), roughness=0.15,
                              emission=(0.42, 0.86, 1.0), emission_strength=3.4),
        'ring': make_material('KnobRing', (0.36, 0.92, 1.0), roughness=0.15,
                              emission=(0.36, 0.92, 1.0), emission_strength=3.8),
        'card_cyan': make_material('CardCyan', (0.26, 0.84, 1.0), roughness=0.15, coat=0.5,
                                   emission=(0.26, 0.84, 1.0), emission_strength=2.2),
        'card_mint': make_material('CardMint', (0.28, 0.96, 0.7), roughness=0.15, coat=0.5,
                                   emission=(0.28, 0.96, 0.7), emission_strength=2.2),
        'card_amber': make_material('CardAmber', (1.0, 0.72, 0.28), roughness=0.15, coat=0.5,
                                    emission=(1.0, 0.72, 0.28), emission_strength=2.2),
        'card_coral': make_material('CardCoral', (1.0, 0.42, 0.5), roughness=0.15, coat=0.5,
                                    emission=(1.0, 0.42, 0.5), emission_strength=2.2),
        'dash_light': make_material('DashLight', (0.78, 0.93, 1.0), roughness=0.2,
                                    emission=(0.68, 0.9, 1.0), emission_strength=1.4),
    }
    return MATS


# ---------------------------------------------------------------------- model

def build_track_card(name, loc, rot, accent_mat, coll, root_objs, variant=0):
    M = MATS
    tile = rounded_box(name, (0.82, 0.11, 0.46), loc, M['glass_card'], coll, radius=0.11, segments=5,
                       rotation=rot)
    root_objs.append(tile)
    spine = rounded_box(name + 'Spine', (0.055, 0.035, 0.32),
                        (loc[0] - 0.31, loc[1] - 0.075, loc[2]), accent_mat, coll,
                        radius=0.026, segments=3, rotation=rot)
    root_objs.append(spine)
    heights = [[0.07, 0.14, 0.09, 0.17, 0.08, 0.12], [0.12, 0.06, 0.16, 0.09, 0.14, 0.07],
               [0.08, 0.15, 0.11, 0.07, 0.16, 0.1]][variant % 3]
    for j, h in enumerate(heights):
        bx = loc[0] - 0.2 + j * 0.075
        dash = rounded_box(f'{name}Dash{j}', (0.036, 0.025, h), (bx, loc[1] - 0.072, loc[2] + 0.01),
                           M['dash_light'], coll, radius=0.017, segments=3, rotation=rot)
        root_objs.append(dash)
    dot = sphere(name + 'Dot', 0.034, (loc[0] + 0.29, loc[1] - 0.08, loc[2] + 0.14), accent_mat, coll,
                 segments=16, rings=8)
    root_objs.append(dot)


def build_scene_objects(sc):
    coll = bpy.data.collections.new('AudioPrism')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('AudioPrismRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []

    # Layered glass console body.
    deck = rounded_box('GlassDeck', (3.36, 0.24, 1.86), (0, 0.24, 0), M['glass_deck'], coll,
                       radius=0.3, segments=9)
    objs.append(deck)

    panel = rounded_box('DeckPanel', (2.86, 0.06, 1.48), (0, 0.15, -0.02), M['panel'], coll,
                        radius=0.18, segments=5)
    objs.append(panel)

    screen = rounded_box('ScreenGlass', (2.76, 0.032, 1.38), (-0.12, -0.045, -0.02), M['screen'], coll,
                         radius=0.16, segments=5)
    objs.append(screen)

    # Brushed metal side rails.
    for side, x in (('L', -1.66), ('R', 1.66)):
        rail = rounded_box(f'SideRail_{side}', (0.035, 0.085, 1.62), (x, -0.01, 0), M['metal_mid'], coll,
                           radius=0.017, segments=3)
        objs.append(rail)

    # 36 waveform bars with a smooth deterministic envelope.
    bar_count = 36
    total_w = 2.34
    start_x = -1.14
    step_x = total_w / (bar_count - 1)
    palette = [('BarCyan', 'bar_cyan'), ('BarMint', 'bar_mint'), ('BarAmber', 'bar_amber'), ('BarCoral', 'bar_coral')]
    for i in range(bar_count):
        phase = i / (bar_count - 1)
        envelope = 0.34 + 0.38 * (0.5 + 0.5 * math.sin(phase * math.pi * 2.6 + 0.35))
        envelope *= 0.88 + 0.12 * math.sin(i * 1.37)
        h = round(0.16 + 0.58 * envelope, 4)
        x = start_x + i * step_x
        mat_name, mat_key = palette[min(3, int(phase * 4))]
        bottom = -0.46
        bar = rounded_box(f'EQ_Bar_{i:02d}', (0.044, 0.13, h), (x, 0.02, bottom + h / 2), M[mat_key], coll,
                          radius=0.022, segments=3)
        bar['bar_index'] = i
        objs.append(bar)
        BARS.append({'obj': bar, 'h': h, 'bottom': bottom, 'index': i, 'mat': mat_name})

    baseline = rounded_box('WaveBaseline', (2.38, 0.035, 0.026), (-0.06, 0.0, -0.52), M['beam_glow'], coll,
                           radius=0.013, segments=3)
    objs.append(baseline)

    # Playhead: halo, beam and diamond marker.
    beam = rounded_box('PlayheadHalo', (0.15, 0.02, 1.22), (0.32, -0.09, -0.02), M['beam_glow'], coll,
                       radius=0.075, segments=4)
    objs.append(beam)
    playhead = rounded_box('PlayheadBeam', (0.034, 0.034, 1.18), (0.32, -0.12, -0.02), M['playhead'], coll,
                           radius=0.017, segments=3)
    objs.append(playhead)
    marker = rounded_box('PlayheadMarker', (0.1, 0.04, 0.1), (0.32, -0.12, 0.59), M['playhead'], coll,
                         radius=0.02, segments=3, rotation=(0, math.radians(45), 0))
    objs.append(marker)

    # Faceted prism core behind the screen.
    core = ico('PrismCore', 0.2, (0.74, 0.18, -0.36), M['core'], coll, subdivisions=2, scale=(1.0, 0.55, 0.92))
    objs.append(core)

    # Three glass faders on the lower bezel.
    fader_specs = [('A', -0.62, -0.52, 'card_cyan'), ('B', 0.0, 0.04, 'card_mint'), ('C', 0.62, 0.34, 'card_amber')]
    for label, fx, knob_dx, card_mat in fader_specs:
        rail = rounded_box(f'FaderRail_{label}', (0.46, 0.03, 0.04), (fx, -0.085, -0.69), M['rail_glass'], coll,
                           radius=0.016, segments=3)
        objs.append(rail)
        knob = rounded_box(f'FaderKnob_{label}', (0.078, 0.06, 0.11), (fx + knob_dx, -0.13, -0.69), M[card_mat], coll,
                           radius=0.024, segments=3)
        objs.append(knob)
        for tick_side in (-0.18, 0.18):
            tick = rounded_box(f'FaderTick_{label}_{tick_side}', (0.012, 0.02, 0.052),
                               (fx + tick_side, -0.105, -0.69), M['dash_light'], coll, radius=0.006, segments=2)
            objs.append(tick)

    # Stereo VU meters in the right margin.
    for side, mx in (('L', 1.44), ('R', 1.505)):
        for i in range(8):
            seg = rounded_box(f'Meter_{side}_{i:02d}', (0.04, 0.035, 0.055),
                              (mx, -0.085, -0.34 + i * 0.09), M['bar_mint' if i < 5 else 'bar_amber'], coll,
                              radius=0.015, segments=2)
            objs.append(seg)
            METERS.append({'obj': seg, 'index': i, 'side': side})

    # Master knob with metal ring and knurling.
    kx, ky, kz = -1.34, -0.36, -0.68
    knob_rot = (math.radians(90), 0, 0)
    knob = cylinder('MasterKnob', 0.25, 0.15, (kx, ky, kz), M['knob_glass'], coll, vertices=56,
                    rotation=knob_rot, bevel_width=0.03)
    objs.append(knob)
    ring = torus('MasterKnobRing', 0.288, 0.042, (kx, ky - 0.02, kz), M['ring'], coll, rotation=knob_rot)
    objs.append(ring)
    inner = cylinder('MasterKnobInner', 0.16, 0.06, (kx, ky - 0.085, kz), M['metal_dark'], coll, vertices=48,
                     rotation=knob_rot, bevel_width=0.02)
    objs.append(inner)
    notch = rounded_box('KnobNotch', (0.04, 0.04, 0.15), (kx + 0.052, ky - 0.13, kz + 0.075), M['playhead'], coll,
                        radius=0.019, segments=3, rotation=(0, math.radians(-28), 0))
    objs.append(notch)
    for i in range(14):
        a = 2 * math.pi * i / 14
        px = kx + math.cos(a) * 0.335
        pz = kz + math.sin(a) * 0.335
        knurl = rounded_box(f'KnobKnurl_{i:02d}', (0.026, 0.06, 0.062), (px, ky - 0.015, pz), M['metal_mid'], coll,
                            radius=0.012, segments=2, rotation=(0, -a, 0))
        objs.append(knurl)

    # Floating glass track cards.
    build_track_card('TrackCardA', (-1.34, -0.28, 0.83), (math.radians(6), math.radians(-14), 0),
                     M['card_cyan'], coll, objs, 0)
    build_track_card('TrackCardB', (1.34, -0.22, 0.76), (math.radians(-4), math.radians(13), 0),
                     M['card_mint'], coll, objs, 1)
    build_track_card('TrackCardC', (1.28, -0.3, -0.92), (math.radians(4), math.radians(-10), 0),
                     M['card_amber'], coll, objs, 2)

    # Floating glass drops.
    drops = [
        ((-0.05, -0.36, 0.98), 0.07, 'card_mint'),
        ((-0.48, -0.3, -0.98), 0.052, 'card_cyan'),
        ((0.86, -0.4, 0.96), 0.048, 'card_amber'),
        ((0.25, -0.42, -1.02), 0.04, 'card_coral'),
    ]
    for i, (loc, radius, mat_key) in enumerate(drops):
        drop = sphere(f'GlassDrop_{i}', radius, loc, M[mat_key], coll, segments=20, rings=10)
        objs.append(drop)

    parent_all(root, objs)
    return coll, root, objs, {'beam': beam, 'playhead': playhead, 'marker': marker, 'core': core}


# --------------------------------------------------------------------- states

PALETTES = {
    'idle': {
        'cyan': (0.24, 0.86, 1.0), 'mint': (0.28, 1.0, 0.72), 'amber': (1.0, 0.72, 0.28), 'coral': (1.0, 0.42, 0.5),
        'play': (0.58, 0.95, 1.0), 'bar': 1.3, 'play_strength': 5.4, 'ring': (0.36, 0.92, 1.0),
        'ring_strength': 3.8, 'core': (0.42, 0.86, 1.0), 'core_strength': 3.4,
        'beam': (0.3, 0.86, 1.0), 'beam_strength': 1.5,
    },
    'playing': {
        'cyan': (0.3, 0.94, 1.0), 'mint': (0.26, 1.0, 0.72), 'amber': (1.0, 0.76, 0.3), 'coral': (1.0, 0.44, 0.52),
        'play': (0.42, 1.0, 0.74), 'bar': 1.95, 'play_strength': 6.6, 'ring': (0.4, 1.0, 0.74),
        'ring_strength': 4.9, 'core': (0.42, 1.0, 0.76), 'core_strength': 4.6,
        'beam': (0.4, 1.0, 0.74), 'beam_strength': 2.1,
    },
    'rendering': {
        'cyan': (1.0, 0.76, 0.3), 'mint': (1.0, 0.68, 0.24), 'amber': (1.0, 0.8, 0.4), 'coral': (1.0, 0.52, 0.22),
        'play': (1.0, 0.76, 0.32), 'bar': 1.65, 'play_strength': 6.1, 'ring': (1.0, 0.72, 0.28),
        'ring_strength': 4.7, 'core': (1.0, 0.7, 0.3), 'core_strength': 4.5,
        'beam': (1.0, 0.7, 0.3), 'beam_strength': 1.9,
    },
    'error': {
        'cyan': (1.0, 0.34, 0.42), 'mint': (1.0, 0.4, 0.46), 'amber': (1.0, 0.46, 0.38), 'coral': (1.0, 0.32, 0.38),
        'play': (1.0, 0.32, 0.4), 'bar': 1.45, 'play_strength': 6.2, 'ring': (1.0, 0.34, 0.42),
        'ring_strength': 4.9, 'core': (1.0, 0.34, 0.42), 'core_strength': 4.3,
        'beam': (1.0, 0.32, 0.4), 'beam_strength': 1.8,
    },
}

PLAYHEAD_X = {'idle': 0.32, 'playing': 0.76, 'rendering': 0.04, 'error': 0.32}
CARD_MATS = {'cyan': ('CardCyan', 'card_cyan'), 'mint': ('CardMint', 'card_mint'),
             'amber': ('CardAmber', 'card_amber'), 'coral': ('CardCoral', 'card_coral')}


def bar_factor(state, i):
    if state == 'idle':
        return 1.0
    if state == 'playing':
        return 0.86 + 0.32 * abs(math.sin(i * 0.62 + 0.4))
    if state == 'rendering':
        return 0.68 + 0.2 * abs(math.sin(i * 0.45 - 0.2))
    return 0.44 + 0.1 * abs(math.sin(i * 1.3))


def apply_state(state):
    pal = PALETTES.get(state, PALETTES['idle'])
    for key, mat_key in (('cyan', 'bar_cyan'), ('mint', 'bar_mint'), ('amber', 'bar_amber'), ('coral', 'bar_coral')):
        set_material_glow(MATS[mat_key], pal[key], pal[key], pal['bar'])
    set_material_glow(MATS['playhead'], pal['play'], pal['play'], pal['play_strength'])
    set_material_glow(MATS['beam_glow'], pal['beam'], pal['beam'], pal['beam_strength'])
    set_material_glow(MATS['core'], pal['core'], pal['core'], pal['core_strength'])
    set_material_glow(MATS['ring'], pal['ring'], pal['ring'], pal['ring_strength'])
    for key, (mat_name, _) in CARD_MATS.items():
        # Keep each card's own hue in idle/playing, tint by state for rendering/error.
        col = pal[key] if state in ('rendering', 'error') else {
            'cyan': (0.26, 0.84, 1.0), 'mint': (0.28, 0.96, 0.7),
            'amber': (1.0, 0.72, 0.28), 'coral': (1.0, 0.42, 0.5),
        }[key]
        set_material_glow(MATS[CARD_MATS[key][1]], col, col, 2.3 if state == 'idle' else 2.7)
    for bar in BARS:
        f = bar_factor(state, bar['index'])
        obj = bar['obj']
        obj.scale[2] = f
        obj.location.z = bar['bottom'] + bar['h'] * f / 2.0
    for seg in METERS:
        obj = seg['obj']
        if state == 'playing':
            obj.scale[2] = 0.7 + 0.55 * (0.5 + 0.5 * math.sin(seg['index'] * 1.1 + (0.7 if seg['side'] == 'R' else 0)))
        elif state == 'error':
            obj.scale[2] = 0.45 if seg['index'] > 2 else 0.9
        elif state == 'rendering':
            obj.scale[2] = 0.55 + 0.3 * (seg['index'] / 7.0)
        else:
            obj.scale[2] = 0.62 + 0.28 * (0.5 + 0.5 * math.sin(seg['index'] * 0.8 + (0.5 if seg['side'] == 'R' else 0)))
    return PLAYHEAD_X.get(state, 0.32)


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


def move_playhead(refs, x):
    for key in ('beam', 'playhead', 'marker'):
        refs[key].location.x = x


def set_camera(cam, target, loc, look, lens=68):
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
    coll, root, objs, refs = build_scene_objects(sc)
    print('AudioPrismMk2 objects:', len(objs))

    if OG_ONLY and not QUICK:
        apply_state('idle')
        move_playhead(refs, PLAYHEAD_X['idle'])
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        set_camera(cam, target, (0, -9.8, 0.3), (0, 0, -0.02), 56)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    if ONLY in ('all', 'glb'):
        export_glb(root, os.path.join(MODELS_DIR, 'audio-prism.glb'))

    # Hero.
    if wanted('hero'):
        apply_state('idle')
        move_playhead(refs, PLAYHEAD_X['idle'])
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        set_camera(cam, target, (0, -9.8, 0.25), (0, 0, -0.02), 64)
        render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # Open Graph.
    if wanted('og'):
        apply_state('idle')
        move_playhead(refs, PLAYHEAD_X['idle'])
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        set_camera(cam, target, (0, -9.8, 0.3), (0, 0, -0.02), 54)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)

    # State stills (transparent), each with its own pose and camera distance.
    if wanted('stills'):
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        set_camera(cam, target, (0, -9.8, 0.25), (0, 0, -0.02), 64)
        for state in ('idle', 'playing', 'rendering', 'error'):
            sx = apply_state(state)
            move_playhead(refs, sx)
            if state == 'playing':
                root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-15))
                set_camera(cam, target, (0, -9.3, 0.28), (0, 0, -0.02), 66)
            elif state == 'rendering':
                root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(6))
                set_camera(cam, target, (0, -9.5, 0.22), (0, 0, -0.02), 65)
            elif state == 'error':
                root.rotation_euler = (math.radians(-6), math.radians(4), math.radians(-6))
                set_camera(cam, target, (0, -10.1, 0.15), (0, 0, -0.02), 62)
            else:
                root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
                set_camera(cam, target, (0, -9.8, 0.25), (0, 0, -0.02), 64)
            png = os.path.join(PNG_DIR, f'state-{state}.png')
            render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)
        apply_state('idle')
        move_playhead(refs, PLAYHEAD_X['idle'])
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))

    # Detail renders used in the welcome feature strip.
    if wanted('details'):
        apply_state('idle')
        move_playhead(refs, PLAYHEAD_X['idle'])
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        details = [
            ('wave', (0, -4.6, 0.2), (0.0, -0.08, 0.02), 72),
            ('knob', (-0.85, -4.2, -0.42), (-1.18, -0.28, -0.62), 86),
            ('meter', (0.95, -4.2, 0.22), (1.22, -0.1, 0.02), 86),
        ]
        for name, loc, look, lens in details:
            set_camera(cam, target, loc, look, lens)
            png = os.path.join(PNG_DIR, f'detail-{name}.png')
            render_png(sc, png, DETAIL_SIZE, DETAIL_SIZE, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'detail-{name}.webp'), quality=82, alpha=True)
        set_camera(cam, target, (0, -9.8, 0.25), (0, 0, -0.02), 64)

    # Turntable frames (idle, transparent).
    if wanted('frames'):
        sc.cycles.samples = 8 if QUICK else 12
        sc.cycles.max_bounces = 7
        sc.cycles.transmission_bounces = 7
        sx = apply_state('idle')
        move_playhead(refs, sx)
        if ONLY == 'frames':
            root.rotation_euler = (math.radians(-4), 0, 0)
        for i in FRAMES:
            if ONLY == 'frames':
                root.rotation_euler = (math.radians(-4), math.radians(4), 2 * math.pi * i / FRAME_COUNT)
            else:
                root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
            png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
            render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(TURNTABLE_DIR, f'audio-prism-{i:02d}.webp'), quality=78, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written (only=' + ONLY + ')')


main()
