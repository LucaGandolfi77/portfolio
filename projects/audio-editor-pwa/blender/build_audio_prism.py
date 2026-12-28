"""Audio Editor PWA — liquid-glass Audio Prism deck for Blender 5.3 (headless).

Usage:
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --quick
  blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --og-only

Normal run writes:
  models3d/audio-prism.glb
  assets/audio/hero.webp
  assets/audio/og.webp
  assets/audio/state-{idle,playing,rendering,error}.webp
  assets/audio/turntable/audio-prism-00.webp .. audio-prism-23.webp

With --quick only a small preview is written to the system temp directory.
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
QUICK = '--quick' in sys.argv
OG_ONLY = '--og-only' in sys.argv
FRAME_COUNT = 24

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'audio-prism-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'audio')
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
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'audio')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'audio-prism-blender-png')
    SAMPLES = 32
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


def sphere(name, radius, loc, mat, coll, segments=32, rings=16, scale=None):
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


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=56, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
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
    cam.location = (0, -8.6, 0.3)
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

    area('Key', (-3.4, -5.6, 5.2), 210, 4.2, (1.0, 0.97, 0.94))
    area('FillCyan', (4.2, -3.8, 2.6), 120, 3.6, (0.26, 0.78, 1.0))
    area('FillViolet', (-4.4, -3.0, 0.2), 95, 3.2, (0.56, 0.38, 1.0))
    area('RimCyan', (2.8, 1.2, 4.2), 180, 2.8, (0.30, 0.85, 1.0))
    area('RimMagenta', (-3.0, 1.2, 0.8), 130, 2.4, (1.0, 0.30, 0.58))
    area('FrontSoft', (0, -6.6, 1.8), 42, 4.6, (0.94, 0.97, 1.0))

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
        'glass_deck': make_material('GlassDeck', (0.60, 0.82, 1.0), roughness=0.035, ior=1.46, coat=0.6,
                                    coat_roughness=0.02, transmission=0.97,
                                    volume_absorption=(0.24, 0.62, 0.96), volume_density=0.16),
        'screen': make_material('ScreenGlass', (0.86, 0.95, 1.0), roughness=0.02, ior=1.45, coat=0.8,
                                coat_roughness=0.015, transmission=1.0),
        'glass_card': make_material('GlassCard', (0.78, 0.88, 1.0), roughness=0.05, ior=1.45, coat=0.5,
                                    transmission=0.93, volume_absorption=(0.4, 0.5, 0.95), volume_density=0.22),
        'knob_glass': make_material('KnobGlass', (0.72, 0.88, 1.0), roughness=0.04, ior=1.46, coat=0.6,
                                    transmission=0.95, volume_absorption=(0.2, 0.6, 0.9), volume_density=0.3),
        'panel': make_material('PanelNavy', (0.022, 0.035, 0.10), metallic=0.55, roughness=0.24, coat=0.7,
                               emission=(0.015, 0.035, 0.11), emission_strength=0.4),
        'metal_dark': make_material('MetalDark', (0.08, 0.11, 0.20), metallic=0.9, roughness=0.25, coat=0.3),
        'metal_mid': make_material('MetalMid', (0.36, 0.45, 0.62), metallic=1.0, roughness=0.2, coat=0.2),
        'bar_cyan': make_material('BarCyan', (0.22, 0.80, 1.0), roughness=0.12, coat=0.8, transmission=0.18,
                                  emission=(0.26, 0.84, 1.0), emission_strength=1.15),
        'bar_violet': make_material('BarViolet', (0.50, 0.38, 1.0), roughness=0.12, coat=0.8, transmission=0.18,
                                    emission=(0.56, 0.40, 1.0), emission_strength=1.15),
        'bar_coral': make_material('BarCoral', (1.0, 0.42, 0.52), roughness=0.12, coat=0.8, transmission=0.18,
                                   emission=(1.0, 0.40, 0.52), emission_strength=1.15),
        'bar_mint': make_material('BarMint', (0.32, 0.95, 0.70), roughness=0.12, coat=0.8, transmission=0.18,
                                  emission=(0.30, 0.95, 0.70), emission_strength=1.15),
        'playhead': make_material('Playhead', (0.60, 0.95, 1.0), roughness=0.12,
                                  emission=(0.55, 0.95, 1.0), emission_strength=5.2),
        'beam_glow': make_material('BeamGlow', (0.32, 0.86, 1.0), roughness=0.2,
                                   emission=(0.32, 0.86, 1.0), emission_strength=1.3),
        'core': make_material('PrismCore', (0.45, 0.85, 1.0), roughness=0.15,
                              emission=(0.45, 0.85, 1.0), emission_strength=3.4),
        'ring': make_material('KnobRing', (0.35, 0.92, 1.0), roughness=0.15,
                              emission=(0.35, 0.92, 1.0), emission_strength=3.6),
        'card_cyan': make_material('CardCyan', (0.28, 0.85, 1.0), roughness=0.15, coat=0.5,
                                   emission=(0.28, 0.85, 1.0), emission_strength=2.2),
        'card_violet': make_material('CardViolet', (0.55, 0.42, 1.0), roughness=0.15, coat=0.5,
                                     emission=(0.55, 0.42, 1.0), emission_strength=2.2),
        'card_coral': make_material('CardCoral', (1.0, 0.42, 0.52), roughness=0.15, coat=0.5,
                                    emission=(1.0, 0.42, 0.52), emission_strength=2.2),
        'card_mint': make_material('CardMint', (0.32, 0.95, 0.70), roughness=0.15, coat=0.5,
                                   emission=(0.32, 0.95, 0.70), emission_strength=2.2),
        'dash_light': make_material('DashLight', (0.75, 0.92, 1.0), roughness=0.2,
                                    emission=(0.65, 0.9, 1.0), emission_strength=1.3),
    }
    return MATS


# ---------------------------------------------------------------------- model

def build_track_card(name, loc, rot, accent_mat, coll, root_objs, variant=0):
    M = MATS
    tile = rounded_box(name, (0.82, 0.11, 0.46), loc, M['glass_card'], coll, radius=0.11, segments=6,
                       rotation=rot)
    root_objs.append(tile)
    # thin coloured spine
    spine = rounded_box(name + 'Spine', (0.055, 0.035, 0.32),
                        (loc[0] - 0.31, loc[1] - 0.075, loc[2]), accent_mat, coll,
                        radius=0.026, segments=3, rotation=rot)
    root_objs.append(spine)
    # mini waveform dashes
    heights = [[0.07, 0.14, 0.09, 0.17, 0.08, 0.12], [0.12, 0.06, 0.16, 0.09, 0.14, 0.07],
               [0.08, 0.15, 0.11, 0.07, 0.16, 0.1]][variant % 3]
    for j, h in enumerate(heights):
        bx = loc[0] - 0.2 + j * 0.075
        dash = rounded_box(f'{name}Dash{j}', (0.036, 0.025, h), (bx, loc[1] - 0.072, loc[2] + 0.01),
                           M['dash_light'], coll, radius=0.017, segments=3, rotation=rot)
        root_objs.append(dash)
    # indicator dot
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

    # Thick glass deck.
    deck = rounded_box('GlassDeck', (3.0, 0.20, 1.78), (0, 0.22, 0), M['glass_deck'], coll,
                       radius=0.28, segments=10)
    objs.append(deck)

    # Inner navy screen panel.
    panel = rounded_box('DeckPanel', (2.58, 0.05, 1.36), (0, 0.15, -0.02), M['panel'], coll,
                        radius=0.16, segments=6)
    objs.append(panel)

    # Glass cover over the waveform for liquid reflections.
    screen = rounded_box('ScreenGlass', (2.5, 0.03, 1.28), (0, -0.06, -0.02), M['screen'], coll,
                         radius=0.15, segments=6)
    objs.append(screen)

    # Equalizer / waveform bars.
    heights = [0.24, 0.38, 0.56, 0.78, 0.60, 0.44, 0.66, 0.90, 0.72, 0.50, 0.96,
               0.68, 0.54, 0.82, 0.60, 0.42, 0.70, 0.54, 0.38, 0.62, 0.46, 0.32, 0.22]
    bar_mats = ['bar_cyan', 'bar_cyan', 'bar_cyan', 'bar_cyan', 'bar_cyan', 'bar_violet',
                'bar_violet', 'bar_violet', 'bar_violet', 'bar_violet', 'bar_coral',
                'bar_coral', 'bar_coral', 'bar_coral', 'bar_violet', 'bar_mint',
                'bar_mint', 'bar_mint', 'bar_mint', 'bar_mint', 'bar_mint', 'bar_mint', 'bar_mint']
    total_w = 2.22
    start_x = -total_w / 2
    step_x = total_w / (len(heights) - 1)
    for i, h in enumerate(heights):
        x = start_x + i * step_x
        bar = rounded_box(f'WaveBar_{i:02d}', (0.068, 0.12, h), (x, 0.03, -0.08), M[bar_mats[i]], coll,
                          radius=0.033, segments=4)
        objs.append(bar)

    # Baseline glow under the bars.
    baseline = rounded_box('WaveBaseline', (2.34, 0.035, 0.028), (0, 0.0, -0.56), M['beam_glow'], coll,
                           radius=0.014, segments=3)
    objs.append(baseline)

    # Playhead beam, halo and top diamond.
    beam = rounded_box('PlayheadHalo', (0.17, 0.018, 1.2), (0.42, -0.1, -0.08), M['beam_glow'], coll,
                       radius=0.085, segments=4)
    objs.append(beam)
    playhead = rounded_box('Playhead', (0.036, 0.03, 1.16), (0.42, -0.125, -0.08), M['playhead'], coll,
                           radius=0.018, segments=3)
    objs.append(playhead)
    marker = rounded_box('PlayheadMarker', (0.10, 0.035, 0.10), (0.42, -0.125, 0.58), M['playhead'], coll,
                         radius=0.02, segments=3, rotation=(0, math.radians(45), 0))
    objs.append(marker)

    # Core glow behind the glass near the bottom-right of the deck.
    core = sphere('PrismCore', 0.14, (0.86, 0.2, -0.35), M['core'], coll, segments=28, rings=14,
                  scale=(1.0, 0.5, 1.0))
    objs.append(core)

    # Track cards floating around the deck.
    build_track_card('TrackCardA', (-1.25, -0.26, 0.80), (math.radians(6), math.radians(-14), 0),
                     M['card_violet'], coll, objs, 0)
    build_track_card('TrackCardB', (1.25, -0.2, 0.72), (math.radians(-4), math.radians(12), 0),
                     M['card_cyan'], coll, objs, 1)
    build_track_card('TrackCardC', (1.22, -0.32, -0.82), (math.radians(4), math.radians(-10), 0),
                     M['card_mint'], coll, objs, 2)

    # Master knob bottom-left: glass dial, metal rim, light ring and notch.
    kx, ky, kz = -1.28, -0.34, -0.78
    nob_rot = (math.radians(90), 0, 0)
    knob = cylinder('MasterKnob', 0.27, 0.15, (kx, ky, kz), M['knob_glass'], coll, vertices=56,
                    rotation=nob_rot, bevel_width=0.03)
    objs.append(knob)
    ring = torus('MasterKnobRing', 0.3, 0.045, (kx, ky - 0.02, kz), M['ring'], coll, rotation=nob_rot)
    objs.append(ring)
    inner = cylinder('MasterKnobInner', 0.17, 0.06, (kx, ky - 0.085, kz), M['metal_dark'], coll, vertices=48,
                     rotation=nob_rot, bevel_width=0.02)
    objs.append(inner)
    notch = rounded_box('KnobNotch', (0.04, 0.04, 0.16), (kx + 0.055, ky - 0.13, kz + 0.08), M['playhead'], coll,
                        radius=0.02, segments=3, rotation=(0, math.radians(-28), 0))
    objs.append(notch)

    # Floating liquid drops.
    for i, (loc, r, mat) in enumerate([((0.02, -0.4, 0.96), 0.07, M['card_coral']),
                                        ((-0.38, -0.32, -0.94), 0.052, M['card_violet']),
                                        ((0.80, -0.44, 0.96), 0.045, M['card_mint'])]):
        drop = sphere(f'Drop_{i}', r, loc, mat, coll, segments=22, rings=11)
        objs.append(drop)

    parent_all(root, objs)
    return coll, root, objs, {'beam': beam, 'playhead': playhead, 'marker': marker, 'core': core}


# --------------------------------------------------------------------- states

STATE_PALETTES = {
    'idle': {
        'cyan': (0.24, 0.82, 1.0), 'violet': (0.56, 0.42, 1.0), 'coral': (1.0, 0.42, 0.52),
        'mint': (0.32, 0.95, 0.70), 'play': (0.58, 0.95, 1.0), 'bar': 1.15, 'play_strength': 5.2,
        'ring': (0.35, 0.92, 1.0), 'ring_strength': 3.6, 'core': (0.42, 0.84, 1.0),
        'core_strength': 3.2, 'beam': (0.32, 0.86, 1.0), 'beam_strength': 1.3,
        'card': {'cyan': (0.28, 0.85, 1.0), 'violet': (0.55, 0.42, 1.0), 'coral': (1.0, 0.42, 0.52),
                 'mint': (0.32, 0.95, 0.70)}, 'card_strength': 2.2,
    },
    'playing': {
        'cyan': (0.28, 0.90, 1.0), 'violet': (0.50, 0.44, 1.0), 'coral': (1.0, 0.40, 0.55),
        'mint': (0.30, 1.0, 0.68), 'play': (0.45, 1.0, 0.74), 'bar': 1.75, 'play_strength': 6.4,
        'ring': (0.42, 1.0, 0.72), 'ring_strength': 4.8, 'core': (0.46, 1.0, 0.76),
        'core_strength': 4.4, 'beam': (0.45, 1.0, 0.74), 'beam_strength': 2.0,
        'card': {'cyan': (0.3, 0.92, 1.0), 'violet': (0.5, 0.44, 1.0), 'coral': (1.0, 0.42, 0.58),
                 'mint': (0.3, 1.0, 0.68)}, 'card_strength': 2.6,
    },
    'rendering': {
        'cyan': (1.0, 0.72, 0.32), 'violet': (0.95, 0.56, 0.3), 'coral': (1.0, 0.78, 0.42),
        'mint': (1.0, 0.66, 0.28), 'play': (1.0, 0.74, 0.34), 'bar': 1.55, 'play_strength': 6.0,
        'ring': (1.0, 0.72, 0.32), 'ring_strength': 4.6, 'core': (1.0, 0.68, 0.3),
        'core_strength': 4.4, 'beam': (1.0, 0.7, 0.32), 'beam_strength': 1.8,
        'card': {'cyan': (1.0, 0.72, 0.32), 'violet': (0.95, 0.56, 0.3), 'coral': (1.0, 0.78, 0.42),
                 'mint': (1.0, 0.66, 0.28)}, 'card_strength': 2.5,
    },
    'error': {
        'cyan': (1.0, 0.34, 0.44), 'violet': (1.0, 0.42, 0.5), 'coral': (1.0, 0.36, 0.4),
        'mint': (1.0, 0.44, 0.48), 'play': (1.0, 0.34, 0.42), 'bar': 1.35, 'play_strength': 6.0,
        'ring': (1.0, 0.34, 0.42), 'ring_strength': 4.8, 'core': (1.0, 0.36, 0.44),
        'core_strength': 4.2, 'beam': (1.0, 0.34, 0.42), 'beam_strength': 1.7,
        'card': {'cyan': (1.0, 0.34, 0.44), 'violet': (1.0, 0.42, 0.5), 'coral': (1.0, 0.36, 0.4),
                 'mint': (1.0, 0.44, 0.48)}, 'card_strength': 2.5,
    },
}

PLAYHEAD_X = {'idle': 0.42, 'playing': 0.78, 'rendering': 0.08, 'error': 0.42}


def apply_state(state):
    M = MATS
    pal = STATE_PALETTES.get(state, STATE_PALETTES['idle'])
    for key, name in (('cyan', 'bar_cyan'), ('violet', 'bar_violet'), ('coral', 'bar_coral'), ('mint', 'bar_mint')):
        set_material_glow(M[name], pal[key], pal[key], pal['bar'])
    set_material_glow(M['playhead'], pal['play'], pal['play'], pal['play_strength'])
    set_material_glow(M['beam_glow'], pal['beam'], pal['beam'], pal['beam_strength'])
    set_material_glow(M['core'], pal['core'], pal['core'], pal['core_strength'])
    set_material_glow(M['ring'], pal['ring'], pal['ring'], pal['ring_strength'])
    for key, name in (('cyan', 'card_cyan'), ('violet', 'card_violet'), ('coral', 'card_coral'), ('mint', 'card_mint')):
        set_material_glow(M[name], pal['card'][key], pal['card'][key], pal['card_strength'])
    return PLAYHEAD_X.get(state, 0.42)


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


def move_playhead(refs, state, x):
    for key in ('beam', 'playhead', 'marker'):
        obj = refs[key]
        obj.location.x = x


def main():
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs, refs = build_scene_objects(sc)
    print('AudioPrism objects:', len(objs))
    px = apply_state('idle')
    move_playhead(refs, 'idle', px)

    if OG_ONLY:
        apply_state('idle')
        move_playhead(refs, 'idle', px)
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        old_lens = cam.data.lens
        cam.data.lens = 54
        cam.location = (0, -8.6, 0.35)
        target.location = (0, 0, -0.02)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), 1200, 630, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    export_glb(root, os.path.join(MODELS_DIR, 'audio-prism.glb'))

    # Hero.
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # OG.
    root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
    old_lens = cam.data.lens
    cam.data.lens = 54
    cam.location = (0, -8.6, 0.35)
    target.location = (0, 0, -0.02)
    render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
    cam.data.lens = old_lens
    cam.location = (0, -8.6, 0.3)
    target.location = (0, 0, -0.02)

    # State stills (transparent).
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    for state in ('idle', 'playing', 'rendering', 'error'):
        state_x = apply_state(state)
        move_playhead(refs, state, state_x)
        png = os.path.join(PNG_DIR, f'state-{state}.png')
        render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    # Turntable frames (idle, transparent).
    sc.cycles.samples = 8 if QUICK else 14
    sc.cycles.max_bounces = 7
    sc.cycles.transmission_bounces = 7
    state_x = apply_state('idle')
    move_playhead(refs, 'idle', state_x)
    beam_base = refs['beam'].location.copy()
    for i in FRAMES:
        root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(TURNTABLE_DIR, f'audio-prism-{i:02d}.webp'), quality=80, alpha=True)
    _ = beam_base

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
