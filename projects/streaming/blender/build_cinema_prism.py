"""Streaming — Cinema Prism Mk II scene, details & category icon tokens (Blender 5.3 headless).

Usage:
  blender -b -P projects/streaming/blender/build_cinema_prism.py
  blender -b -P projects/streaming/blender/build_cinema_prism.py -- --quick
  blender -b -P projects/streaming/blender/build_cinema_prism.py -- --only states
  blender -b -P projects/streaming/blender/build_cinema_prism.py -- --only frames --frames=36
  blender -b -P projects/streaming/blender/build_cinema_prism.py -- --icons-only
  blender -b -P projects/streaming/blender/build_cinema_prism.py -- --og-only

Outputs (in projects/streaming/):
  models3d/cinema-prism.glb
  assets/cinema/hero.webp · og.webp
  assets/cinema/state-{idle,searching,playing,paused,error}.webp
  assets/cinema/detail-{reel,lens,marquee}.webp
  assets/cinema/turntable/cinema-00.webp .. cinema-35.webp
  assets/cinema/categories/<id>.webp
  assets/cinema/icon-source.png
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
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS or '--quick' in sys.argv
ICONS_ONLY = '--icons-only' in ARGS or '--icons-only' in sys.argv
OG_ONLY = '--og-only' in ARGS


def arg_value(name, default):
    for i, a in enumerate(ARGS):
        if a == name and i + 1 < len(ARGS):
            return ARGS[i + 1]
        if a.startswith(name + '='):
            return a.split('=', 1)[1]
    return default


ONLY = arg_value('--only', 'all')
FRAME_COUNT = 36

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'cinema-prism-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'cinema')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    CAT_DIR = os.path.join(ASSETS_DIR, 'categories')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 260, 200
    HERO_W, HERO_H = 720, 420
    STATE_W, STATE_H = 320, 250
    OG_W, OG_H = 800, 420
    DETAIL_SIZE = 320
    ICON_SIZE = 128
    FRAMES = [0, 9, 18, 27]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'cinema')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    CAT_DIR = os.path.join(ASSETS_DIR, 'categories')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'streaming-cinema-prism-png')
    SAMPLES = 24
    FRAME_W, FRAME_H = 420, 320
    HERO_W, HERO_H = 1600, 1000
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 640, 480
    DETAIL_SIZE = 640
    ICON_SIZE = 192
    FRAME_LIMIT = int(arg_value('--frames', str(FRAME_COUNT)))
    FRAMES = list(range(max(1, min(FRAME_COUNT, FRAME_LIMIT))))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, CAT_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}


def wanted(section):
    if QUICK:
        return True
    return ONLY == 'all' or ONLY == section


# ------------------------------------------------------------------ helpers

def reset_scene(samples=SAMPLES):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05 if QUICK else 0.03
    sc.cycles.max_bounces = 9
    sc.cycles.transmission_bounces = 9
    sc.cycles.glossy_bounces = 5
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 10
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


def set_glow(mat, color, strength, base=None):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if not bsdf:
        return
    if base is not None:
        bsdf.inputs['Base Color'].default_value = (*base, 1.0)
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


def cone(name, radius1, radius2, depth, loc, mat, coll, vertices=40, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth,
                                    location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 45)
    return obj


def poly_prism(name, points_xz, depth, loc, mat, coll, bevel_w=0.025, rotation=(0, 0, 0)):
    n = len(points_xz)
    verts = [(x, -depth / 2, z) for x, z in points_xz] + [(x, depth / 2, z) for x, z in points_xz]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, n + i, n + j, j])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rotation
    coll.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    if bevel_w > 0:
        bevel(obj, bevel_w, 3)
    smooth(obj, 30)
    obj.select_set(False)
    return obj


def star_points(outer=0.42, inner=0.19, points=5):
    pts = []
    for i in range(points * 2):
        r = outer if i % 2 == 0 else inner
        a = math.pi / 2 + i * math.pi / points
        pts.append((math.cos(a) * r, math.sin(a) * r))
    return pts


def parent_all(root, objects):
    for obj in objects:
        if obj is not root:
            obj.parent = root


# ------------------------------------------------------------------ stage

def setup_stage(sc, lens=62, cam_pos=(0, -8.8, 0.25), target_z=-0.02):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = lens
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = cam_pos
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, target_z)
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

    area('Key', (-3.6, -5.8, 5.4), 230, 4.4, (1.0, 0.97, 0.94))
    area('FillCyan', (4.4, -4.0, 2.8), 140, 3.8, (0.26, 0.78, 1.0))
    area('FillPink', (-4.6, -3.2, 0.4), 120, 3.4, (1.0, 0.36, 0.62))
    area('RimCyan', (2.8, 1.4, 4.4), 190, 3.0, (0.30, 0.85, 1.0))
    area('RimPink', (-3.2, 1.4, 0.8), 140, 2.6, (1.0, 0.30, 0.58))
    area('FrontSoft', (0, -6.8, 1.8), 46, 4.8, (0.94, 0.97, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.014, 0.02, 0.065, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropGradient')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.005, 0.008, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.02
        e0.color = (0.003, 0.006, 0.028, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.018, 0.02, 0.14, 1.0)
        e2 = ramp.color_ramp.elements.new(0.74)
        e2.color = (0.10, 0.025, 0.24, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.008, 0.13, 0.2, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.22
        cyan = nodes.new('ShaderNodeValToRGB')
        cyan.color_ramp.elements[0].position = 0.05
        cyan.color_ramp.elements[0].color = (0.016, 0.004, 0.03, 1.0)
        cyan.color_ramp.elements[1].position = 0.95
        cyan.color_ramp.elements[1].color = (0.0, 0.085, 0.14, 1.0)
        links.new(sep.outputs['X'], cyan.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(cyan.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.62
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 3.4, 0.0), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.name = 'StudioBackdrop'
    plane.data.materials.append(m)
    move_to(plane, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'glass_body': make_material('GlassBody', (0.60, 0.82, 1.0), roughness=0.035, ior=1.46, coat=0.65,
                                    coat_roughness=0.02, transmission=0.96,
                                    volume_absorption=(0.24, 0.58, 0.96), volume_density=0.17),
        'glass_screen': make_material('GlassScreen', (0.86, 0.95, 1.0), roughness=0.02, ior=1.45, coat=0.85,
                                      coat_roughness=0.015, transmission=0.98),
        'glass_card': make_material('GlassCard', (0.78, 0.88, 1.0), roughness=0.05, ior=1.45, coat=0.5,
                                    transmission=0.93, volume_absorption=(0.42, 0.48, 0.95), volume_density=0.22),
        'reel_glass': make_material('ReelGlass', (0.70, 0.86, 1.0), roughness=0.05, ior=1.46, coat=0.6,
                                    transmission=0.92, volume_absorption=(0.34, 0.46, 0.95), volume_density=0.26),
        'panel': make_material('PanelNavy', (0.018, 0.028, 0.085), metallic=0.55, roughness=0.24, coat=0.7,
                               emission=(0.012, 0.028, 0.09), emission_strength=0.45),
        'panel_soft': make_material('PanelSoft', (0.04, 0.06, 0.16), metallic=0.4, roughness=0.3, coat=0.5),
        'metal_dark': make_material('MetalDark', (0.07, 0.10, 0.19), metallic=0.9, roughness=0.25, coat=0.3),
        'metal_mid': make_material('MetalMid', (0.40, 0.48, 0.66), metallic=1.0, roughness=0.2, coat=0.2),
        'play': make_material('PlayCyan', (0.45, 0.88, 1.0), roughness=0.12, coat=0.8,
                              emission=(0.45, 0.88, 1.0), emission_strength=5.2),
        'play_halo': make_material('PlayHalo', (0.25, 0.72, 1.0), roughness=0.25, alpha=0.42,
                                   emission=(0.25, 0.72, 1.0), emission_strength=1.6),
        'marquee_a': make_material('MarqueeCyan', (0.30, 0.86, 1.0), roughness=0.15,
                                   emission=(0.30, 0.86, 1.0), emission_strength=3.2),
        'marquee_b': make_material('MarqueePink', (1.0, 0.42, 0.66), roughness=0.15,
                                   emission=(1.0, 0.42, 0.66), emission_strength=3.2),
        'marquee_c': make_material('MarqueeGold', (1.0, 0.76, 0.36), roughness=0.15,
                                   emission=(1.0, 0.76, 0.36), emission_strength=3.0),
        'frame_a': make_material('FrameCyan', (0.28, 0.85, 1.0), roughness=0.15, coat=0.5,
                                 emission=(0.28, 0.85, 1.0), emission_strength=1.9),
        'frame_b': make_material('FrameViolet', (0.56, 0.42, 1.0), roughness=0.15, coat=0.5,
                                 emission=(0.56, 0.42, 1.0), emission_strength=1.9),
        'frame_c': make_material('FrameCoral', (1.0, 0.42, 0.55), roughness=0.15, coat=0.5,
                                 emission=(1.0, 0.42, 0.55), emission_strength=1.9),
        'frame_d': make_material('FrameMint', (0.32, 0.95, 0.70), roughness=0.15, coat=0.5,
                                 emission=(0.32, 0.95, 0.70), emission_strength=1.9),
        'scan': make_material('ScanLine', (0.55, 0.9, 1.0), roughness=0.25,
                              emission=(0.55, 0.9, 1.0), emission_strength=0.9),
        'ring': make_material('ReelRing', (0.35, 0.92, 1.0), roughness=0.15,
                              emission=(0.35, 0.92, 1.0), emission_strength=3.0),
        'lens': make_material('LensCore', (0.45, 0.85, 1.0), roughness=0.12,
                              emission=(0.45, 0.85, 1.0), emission_strength=3.6),
        'glow': make_material('BeamGlow', (0.32, 0.86, 1.0), roughness=0.2,
                              emission=(0.32, 0.86, 1.0), emission_strength=1.5),
        'beam': make_material('BeamCyan', (0.34, 0.84, 1.0), roughness=0.08, transmission=0.72, alpha=0.13,
                              emission=(0.32, 0.86, 1.0), emission_strength=0.6),
        'ticket': make_material('TicketIce', (0.72, 0.86, 1.0), roughness=0.05, ior=1.46, coat=0.6,
                                transmission=0.9, volume_absorption=(0.4, 0.48, 0.9), volume_density=0.2),
        'dust': make_material('DustMote', (1.0, 0.88, 0.6), roughness=0.15,
                              emission=(1.0, 0.8, 0.42), emission_strength=3.6),
    }
    return MATS


# ------------------------------------------------------------------ model

def build_scene_objects(sc):
    coll = bpy.data.collections.new('CinemaPrism')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('CinemaPrismRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []

    # Thick liquid-glass body.
    body = rounded_box('GlassBody', (3.2, 0.24, 1.86), (0, 0.26, 0), M['glass_body'], coll, radius=0.3, segments=10)
    objs.append(body)

    # Inner navy panel.
    panel = rounded_box('BodyPanel', (2.9, 0.06, 1.58), (0, 0.12, 0), M['panel'], coll, radius=0.17, segments=6)
    objs.append(panel)

    # Screen (left side) + glass cover.
    screen_bg = rounded_box('ScreenPanel', (1.98, 0.04, 1.24), (-0.4, 0.07, 0.0), M['panel_soft'], coll,
                            radius=0.13, segments=6)
    objs.append(screen_bg)
    screen = rounded_box('ScreenGlass', (1.92, 0.035, 1.18), (-0.4, -0.035, 0.0), M['glass_screen'], coll,
                         radius=0.12, segments=6)
    objs.append(screen)

    # Screen scan lines.
    for i, z in enumerate((0.42, 0.16, -0.52)):
        line = rounded_box(f'ScanLine_{i}', (1.62, 0.02, 0.022), (-0.4, -0.075, z), M['scan'], coll,
                           radius=0.011, segments=2)
        objs.append(line)

    # Big play glyph and halo.
    play_pts = [(0.2, 0.0), (-0.16, 0.21), (-0.16, -0.21)]
    halo = poly_prism('PlayHalo', [(x * 1.85, z * 1.85) for x, z in play_pts], 0.02,
                      (-0.36, -0.045, 0.06), M['play_halo'], coll, bevel_w=0.09)
    objs.append(halo)
    play = poly_prism('PlayGlyph', play_pts, 0.07, (-0.36, -0.10, 0.06), M['play'], coll, bevel_w=0.035)
    objs.append(play)

    # Film strip frames along the bottom of the screen.
    frame_mats = ['frame_a', 'frame_b', 'frame_c', 'frame_d']
    for i in range(4):
        fx = -1.06 + i * 0.44
        frame = rounded_box(f'FilmFrame_{i}', (0.34, 0.03, 0.2), (fx, -0.08, -0.29), M[frame_mats[i]], coll,
                            radius=0.05, segments=4)
        objs.append(frame)
        for sx in (-0.12, 0.12):
            hole = rounded_box(f'FilmHole_{i}_{sx}', (0.045, 0.02, 0.035), (fx + sx, -0.1, -0.38), M['metal_dark'], coll,
                               radius=0.012, segments=2)
            objs.append(hole)

    # Film reel on the right.
    rx, ry, rz = 1.02, -0.06, 0.16
    back = cylinder('ReelBacking', 0.62, 0.05, (rx, 0.06, rz), M['panel'], coll, vertices=56,
                    rotation=(math.radians(90), 0, 0), bevel_width=0.02)
    objs.append(back)
    rim = torus('ReelRim', 0.56, 0.055, (rx, ry - 0.06, rz), M['reel_glass'], coll,
                rotation=(math.radians(90), 0, 0))
    objs.append(rim)
    ring = torus('ReelRing', 0.47, 0.022, (rx, ry - 0.115, rz), M['ring'], coll,
                 rotation=(math.radians(90), 0, 0))
    objs.append(ring)
    hub = cylinder('ReelHub', 0.13, 0.14, (rx, ry - 0.09, rz), M['metal_mid'], coll, vertices=40,
                   rotation=(math.radians(90), 0, 0), bevel_width=0.03)
    objs.append(hub)
    hub_glow = cylinder('ReelHubGlow', 0.06, 0.06, (rx, ry - 0.17, rz), M['lens'], coll, vertices=32,
                        rotation=(math.radians(90), 0, 0))
    objs.append(hub_glow)
    for i in range(6):
        a = i * 2 * math.pi / 6 + 0.25
        px = rx + math.cos(a) * 0.29
        pz = rz + math.sin(a) * 0.29
        spoke = rounded_box(f'ReelSpoke_{i}', (0.3, 0.06, 0.075), (px, ry - 0.1, pz), M['reel_glass'], coll,
                            radius=0.035, segments=3, rotation=(0, -a, 0))
        objs.append(spoke)
        bubble = sphere(f'ReelBubble_{i}', 0.075, (rx + math.cos(a + 0.6) * 0.36, ry - 0.13, rz + math.sin(a + 0.6) * 0.36),
                        M['frame_a' if i % 2 == 0 else 'frame_b'], coll, segments=18, rings=9)
        objs.append(bubble)

    # Lens + control buttons under the reel.
    lens_ring = torus('LensRing', 0.2, 0.05, (0.58, -0.11, -0.57), M['metal_mid'], coll,
                      rotation=(math.radians(90), 0, 0))
    objs.append(lens_ring)
    lens_core = sphere('LensCore', 0.16, (0.58, -0.1, -0.57), M['lens'], coll, segments=28, rings=14,
                       scale=(1.0, 0.35, 1.0))
    objs.append(lens_core)
    for i, (mat_key, col) in enumerate((('frame_a', 0.98), ('frame_b', 1.16), ('frame_c', 1.34))):
        btn = cylinder(f'Control_{i}', 0.085, 0.09, (col, -0.09, -0.57), M[mat_key], coll, vertices=32,
                       rotation=(math.radians(90), 0, 0), bevel_width=0.02)
        objs.append(btn)

    # Marquee bulbs along the top edge.
    for i in range(11):
        bx = -1.32 + i * 0.264
        key = 'marquee_a' if i % 3 == 0 else ('marquee_b' if i % 3 == 1 else 'marquee_c')
        bulb = sphere(f'Marquee_{i}', 0.055, (bx, -0.03, 0.73), M[key], coll, segments=16, rings=8)
        objs.append(bulb)

    # Little feet.
    for sx in (-1.05, 1.05):
        foot = rounded_box(f'Foot_{sx}', (0.34, 0.2, 0.12), (sx, 0.26, -0.98), M['metal_dark'], coll,
                           radius=0.05, segments=3)
        objs.append(foot)

    # Floating film cards.
    def film_card(name, loc, rot, accent_key, variant=0):
        card = rounded_box(name, (0.72, 0.09, 0.48), loc, M['glass_card'], coll, radius=0.12, segments=6, rotation=rot)
        objs.append(card)
        spine = rounded_box(name + 'Spine', (0.05, 0.035, 0.32), (loc[0] - 0.27, loc[1] - 0.065, loc[2]),
                            M[accent_key], coll, radius=0.02, segments=3, rotation=rot)
        objs.append(spine)
        for j in range(3):
            dot = rounded_box(f'{name}Frame{j}', (0.1, 0.025, 0.13),
                              (loc[0] - 0.08 + j * 0.15, loc[1] - 0.06, loc[2] + (0.02 if variant else -0.02)),
                              M[accent_key], coll, radius=0.025, segments=3, rotation=rot)
            objs.append(dot)

    film_card('FilmCard_0', (-1.52, -0.34, 0.86), (math.radians(6), math.radians(-15), 0), 'frame_b', 0)
    film_card('FilmCard_1', (1.5, -0.32, -0.84), (math.radians(-4), math.radians(13), 0), 'frame_a', 1)
    film_card('FilmCard_2', (0.18, -0.3, 1.02), (math.radians(4), math.radians(9), math.radians(-4)), 'frame_c', 2)

    # Projector beam from the lens: subtle glass cone pointing out toward the viewer.
    lens_pos = Vector((0.58, -0.12, -0.57))
    beam_dir = Vector((-0.42, -1.0, 0.16)).normalized()
    beam_depth = 1.35
    beam_center = lens_pos + beam_dir * (beam_depth * 0.5)
    beam_euler = beam_dir.to_track_quat('Z', 'Y').to_euler()
    beam = cone('ProjectorBeam', 0.05, 0.34, beam_depth, tuple(beam_center), M['beam'], coll,
                vertices=36, rotation=tuple(beam_euler))
    objs.append(beam)

    # Glass ticket stubs floating near the left edge.
    tickets = [
        ('Ticket_0', (-1.62, -0.3, -0.42), (math.radians(4), math.radians(-22), math.radians(-6))),
        ('Ticket_1', (-1.38, -0.34, 0.2), (math.radians(-4), math.radians(-8), math.radians(10))),
        ('Ticket_2', (1.72, -0.28, 0.32), (math.radians(4), math.radians(18), math.radians(-12))),
    ]
    for name, loc, rot in tickets:
        stub = rounded_box(name, (0.36, 0.055, 0.22), loc, M['ticket'], coll, radius=0.055, segments=4, rotation=rot)
        objs.append(stub)
        stripe = rounded_box(name + 'Stripe', (0.035, 0.025, 0.15), (loc[0] - 0.12, loc[1] - 0.045, loc[2]),
                             M['frame_b'], coll, radius=0.02, segments=2, rotation=rot)
        objs.append(stripe)
        notch = cylinder(name + 'Notch', 0.028, 0.02, (loc[0] + 0.12, loc[1] - 0.046, loc[2]),
                         M['metal_dark'], coll, vertices=16, rotation=(math.radians(90), 0, 0))
        objs.append(notch)

    # Dust motes drifting in the projector light.
    mote_positions = [
        (-1.95, -0.5, 0.88, 0.026), (-1.35, -0.55, 1.12, 0.018), (-0.75, -0.62, 0.92, 0.022),
        (-0.15, -0.58, 1.2, 0.017), (0.42, -0.55, 0.96, 0.024), (1.02, -0.6, 1.12, 0.019),
        (1.62, -0.48, 0.84, 0.022), (1.98, -0.36, 0.28, 0.02), (-2.0, -0.38, 0.1, 0.022),
        (-1.82, -0.42, -0.66, 0.018), (1.78, -0.4, -0.56, 0.02), (0.95, -0.52, 0.74, 0.016),
        (-0.95, -0.48, 0.72, 0.025), (0.22, -0.64, 0.5, 0.015), (-0.42, -0.6, 0.34, 0.019),
        (1.2, -0.45, 0.56, 0.021),
    ]
    for i, (x, y, z, r) in enumerate(mote_positions):
        objs.append(sphere(f'DustMote_{i}', r, (x, y, z), M['dust'], coll, segments=12, rings=6))

    # Liquid drops.
    for i, (loc, r, key) in enumerate([((0.12, -0.42, 0.98), 0.07, 'frame_c'),
                                       ((-0.28, -0.34, -0.95), 0.055, 'frame_b'),
                                       ((0.82, -0.4, 0.98), 0.048, 'frame_d'),
                                       ((-1.72, -0.42, -0.72), 0.05, 'frame_a')]):
        objs.append(sphere(f'Drop_{i}', r, loc, M[key], coll, segments=22, rings=11))

    parent_all(root, objs)
    return coll, root, objs, {'play': play, 'halo': halo, 'lens': lens_core, 'ring': ring, 'hub': hub_glow, 'beam': beam}


# ------------------------------------------------------------------ states

STATE_PALETTES = {
    'idle': {
        'play': (0.42, 0.86, 1.0), 'play_s': 5.0, 'halo': (0.25, 0.72, 1.0), 'halo_s': 1.5,
        'frames': [(0.28, 0.85, 1.0), (0.56, 0.42, 1.0), (1.0, 0.42, 0.55), (0.32, 0.95, 0.70)], 'frame_s': 1.9,
        'marquee': [(0.30, 0.86, 1.0), (1.0, 0.42, 0.66), (1.0, 0.76, 0.36)], 'marquee_s': 3.0,
        'reel': (0.35, 0.92, 1.0), 'reel_s': 3.0, 'lens': (0.45, 0.85, 1.0), 'lens_s': 3.4,
        'scan': (0.55, 0.9, 1.0), 'scan_s': 0.9,
        'beam': (0.34, 0.82, 1.0), 'beam_s': 0.55, 'dust': (1.0, 0.82, 0.5), 'dust_s': 2.2,
    },
    'searching': {
        'play': (1.0, 0.74, 0.34), 'play_s': 5.4, 'halo': (1.0, 0.62, 0.24), 'halo_s': 2.0,
        'frames': [(1.0, 0.72, 0.32), (1.0, 0.56, 0.3), (0.95, 0.5, 0.42), (1.0, 0.8, 0.46)], 'frame_s': 2.2,
        'marquee': [(1.0, 0.76, 0.36), (1.0, 0.66, 0.3), (1.0, 0.86, 0.5)], 'marquee_s': 3.4,
        'reel': (1.0, 0.72, 0.32), 'reel_s': 3.4, 'lens': (1.0, 0.68, 0.3), 'lens_s': 3.8,
        'scan': (1.0, 0.76, 0.4), 'scan_s': 1.1,
        'beam': (1.0, 0.7, 0.32), 'beam_s': 1.5, 'dust': (1.0, 0.82, 0.46), 'dust_s': 2.8,
    },
    'playing': {
        'play': (0.40, 1.0, 0.74), 'play_s': 6.6, 'halo': (0.3, 0.95, 0.72), 'halo_s': 2.6,
        'frames': [(0.3, 0.95, 0.74), (0.3, 0.86, 1.0), (0.56, 0.42, 1.0), (1.0, 0.46, 0.62)], 'frame_s': 2.6,
        'marquee': [(0.4, 1.0, 0.74), (0.3, 0.86, 1.0), (1.0, 0.76, 0.36)], 'marquee_s': 4.0,
        'reel': (0.4, 1.0, 0.74), 'reel_s': 4.2, 'lens': (0.42, 1.0, 0.76), 'lens_s': 4.6,
        'scan': (0.5, 1.0, 0.8), 'scan_s': 1.4,
        'beam': (0.36, 0.98, 0.78), 'beam_s': 1.9, 'dust': (0.7, 1.0, 0.82), 'dust_s': 3.2,
    },
    'paused': {
        'play': (1.0, 0.72, 0.36), 'play_s': 3.8, 'halo': (1.0, 0.58, 0.26), 'halo_s': 1.3,
        'frames': [(1.0, 0.7, 0.34), (1.0, 0.58, 0.32), (0.95, 0.52, 0.42), (1.0, 0.78, 0.46)], 'frame_s': 1.5,
        'marquee': [(1.0, 0.72, 0.34), (1.0, 0.58, 0.3), (1.0, 0.82, 0.46)], 'marquee_s': 2.2,
        'reel': (1.0, 0.66, 0.3), 'reel_s': 2.4, 'lens': (1.0, 0.64, 0.3), 'lens_s': 2.8,
        'scan': (1.0, 0.72, 0.4), 'scan_s': 0.8,
        'beam': (1.0, 0.64, 0.3), 'beam_s': 0.65, 'dust': (1.0, 0.78, 0.44), 'dust_s': 2.4,
    },
    'error': {
        'play': (1.0, 0.32, 0.40), 'play_s': 5.2, 'halo': (1.0, 0.25, 0.34), 'halo_s': 2.0,
        'frames': [(1.0, 0.34, 0.42), (1.0, 0.42, 0.48), (0.95, 0.3, 0.38), (1.0, 0.5, 0.52)], 'frame_s': 2.2,
        'marquee': [(1.0, 0.34, 0.42), (1.0, 0.3, 0.36), (1.0, 0.46, 0.5)], 'marquee_s': 3.2,
        'reel': (1.0, 0.34, 0.42), 'reel_s': 3.2, 'lens': (1.0, 0.36, 0.44), 'lens_s': 3.6,
        'scan': (1.0, 0.4, 0.46), 'scan_s': 1.0,
        'beam': (1.0, 0.3, 0.36), 'beam_s': 0.9, 'dust': (1.0, 0.5, 0.42), 'dust_s': 2.2,
    },
}


def apply_state(state):
    M = MATS
    pal = STATE_PALETTES.get(state, STATE_PALETTES['idle'])
    set_glow(M['play'], pal['play'], pal['play_s'], base=pal['play'])
    set_glow(M['play_halo'], pal['halo'], pal['halo_s'], base=pal['halo'])
    for name, color in zip(('frame_a', 'frame_b', 'frame_c', 'frame_d'), pal['frames']):
        set_glow(M[name], color, pal['frame_s'], base=color)
    for name, color in zip(('marquee_a', 'marquee_b', 'marquee_c'), pal['marquee']):
        set_glow(M[name], color, pal['marquee_s'], base=color)
    for name in ('marquee_a', 'marquee_b', 'marquee_c'):
        pass
    set_glow(M['ring'], pal['reel'], pal['reel_s'], base=pal['reel'])
    set_glow(M['lens'], pal['lens'], pal['lens_s'], base=pal['lens'])
    set_glow(M['scan'], pal['scan'], pal['scan_s'], base=pal['scan'])
    if 'beam' in M:
        set_glow(M['beam'], pal.get('beam', (0.34, 0.82, 1.0)), pal.get('beam_s', 0.6), base=pal.get('beam', (0.34, 0.82, 1.0)))
    if 'dust' in M:
        set_glow(M['dust'], pal.get('dust', (1.0, 0.82, 0.5)), pal.get('dust_s', 2.4), base=pal.get('dust', (1.0, 0.82, 0.5)))


# ------------------------------------------------------------------ render / export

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


# ------------------------------------------------------------------ category icons

CATEGORIES = [
    ('popular', (0.24, 0.82, 1.0)),
    ('documentary', (0.56, 0.42, 1.0)),
    ('prelinger', (1.0, 0.42, 0.62)),
    ('feature', (1.0, 0.76, 0.36)),
    ('cartoons', (1.0, 0.5, 0.4)),
    ('nasa', (0.3, 0.72, 1.0)),
    ('news', (0.6, 0.78, 0.95)),
    ('concerts', (0.68, 0.44, 1.0)),
    ('science', (0.32, 0.95, 0.7)),
    ('silent', (0.78, 0.84, 0.95)),
    ('italy', (0.35, 0.9, 0.55)),
]


def build_icon_scene():
    sc = reset_scene(samples=16 if not QUICK else 6)
    cam_data = bpy.data.cameras.new('IconCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 2.55
    cam = bpy.data.objects.new('IconCam', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -7.5, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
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
        c.target = cam
        lo.constraints.remove(c)
        lo.rotation_euler = (math.radians(72), 0, 0)
        return lo

    area('Key', (-2.2, -5.5, 2.6), 150, 3.6, (1.0, 0.97, 0.94))
    area('FillCyan', (2.8, -4.2, 1.2), 80, 3.0, (0.3, 0.8, 1.0))
    area('FillPink', (-2.6, -3.8, -1.2), 70, 2.8, (1.0, 0.4, 0.65))
    world = bpy.data.worlds.new('IconWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.02, 0.025, 0.08, 1.0)
    bg.inputs['Strength'].default_value = 0.6
    sc.world = world
    return sc


def build_emblem(cid, coll, A, M):
    # All emblems live near y = -0.2 facing the camera; X is right, Z is up.
    y = -0.2
    if cid == 'popular':
        cone('Flame', 0.34, 0.02, 0.72, (0, y, 0.14), A, coll, vertices=36, bevel_width=0.03)
        sphere('FlameBase', 0.3, (0, y, -0.2), A, coll, scale=(0.9, 0.55, 0.85))
        sphere('FlameCore', 0.14, (0, y - 0.1, -0.18), M['cat_white'], coll, scale=(0.8, 0.6, 1.0))
    elif cid == 'documentary':
        rounded_box('ClapBase', (0.84, 0.14, 0.5), (0, y, -0.12), M['cat_white'], coll, radius=0.07, segments=4)
        rounded_box('ClapStripe', (0.84, 0.16, 0.13), (-0.02, y - 0.03, 0.1), A, coll, radius=0.04, segments=3,
                    rotation=(0, math.radians(-8), 0))
        rounded_box('ClapTop', (0.9, 0.16, 0.16), (0.02, y - 0.02, 0.24), M['cat_white'], coll, radius=0.05, segments=3,
                    rotation=(0, math.radians(-8), 0))
        for i in range(3):
            rounded_box(f'ClapMark{i}', (0.1, 0.05, 0.2), (-0.22 + i * 0.24, y - 0.1, 0.24), A, coll,
                        radius=0.02, segments=2, rotation=(0, math.radians(-8), 0))
    elif cid == 'prelinger':
        torus('ReelRing', 0.42, 0.07, (0, y, 0), A, coll, rotation=(math.radians(90), 0, 0))
        cylinder('ReelHub', 0.12, 0.14, (0, y - 0.04, 0), M['cat_white'], coll, vertices=32,
                 rotation=(math.radians(90), 0, 0))
        for i in range(4):
            a = i * math.pi / 2 + 0.3
            rounded_box(f'ReelSpoke{i}', (0.4, 0.08, 0.07), (math.cos(a) * 0.2, y, math.sin(a) * 0.2), M['cat_white'], coll,
                        radius=0.03, segments=2, rotation=(0, -a, 0))
    elif cid == 'feature':
        poly_prism('Star', star_points(0.46, 0.2), 0.13, (0, y, 0.02), A, coll, bevel_w=0.05)
    elif cid == 'cartoons':
        sphere('Face', 0.4, (0, y, 0.02), A, coll, scale=(1.0, 0.45, 1.0))
        for sx in (-0.14, 0.14):
            sphere(f'Eye{sx}', 0.06, (sx, y - 0.13, 0.12), M['cat_dark'], coll, scale=(1, 0.4, 1.2))
        rounded_box('Smile', (0.3, 0.05, 0.07), (0, y - 0.13, -0.13), M['cat_dark'], coll, radius=0.035, segments=3)
    elif cid == 'nasa':
        cylinder('RocketBody', 0.19, 0.66, (0, y, -0.02), M['cat_white'], coll, vertices=32, bevel_width=0.04)
        cone('RocketNose', 0.19, 0.01, 0.3, (0, y, 0.45), A, coll, vertices=32, bevel_width=0.02)
        for sx in (-1, 1):
            rounded_box(f'Fin{sx}', (0.16, 0.1, 0.28), (sx * 0.24, y, -0.26), A, coll, radius=0.05, segments=3,
                        rotation=(0, sx * math.radians(-22), 0))
        sphere('RocketWindow', 0.09, (0, y - 0.12, 0.06), M['cat_dark'], coll, scale=(1, 0.4, 1))
        cone('RocketFlame', 0.14, 0.01, 0.28, (0, y, -0.46), M['cat_gold'], coll, vertices=24)
    elif cid == 'news':
        rounded_box('Paper', (0.78, 0.12, 0.9), (0, y, 0), M['cat_white'], coll, radius=0.06, segments=4)
        rounded_box('Headline', (0.54, 0.06, 0.14), (0, y - 0.09, 0.28), A, coll, radius=0.03, segments=2)
        for i in range(4):
            rounded_box(f'Line{i}', (0.56 if i % 2 == 0 else 0.42, 0.05, 0.045), (-0.04 if i % 2 else 0, y - 0.09, 0.08 - i * 0.13),
                        M['cat_dark'], coll, radius=0.02, segments=2)
    elif cid == 'concerts':
        rounded_box('Stem', (0.09, 0.12, 0.64), (0.16, y, 0.08), A, coll, radius=0.03, segments=2)
        sphere('NoteHead', 0.22, (-0.02, y, -0.24), A, coll, scale=(1.1, 0.5, 0.8))
        rounded_box('NoteFlag', (0.3, 0.12, 0.13), (0.34, y, 0.36), A, coll, radius=0.05, segments=3,
                    rotation=(0, math.radians(-24), 0))
    elif cid == 'science':
        cylinder('FlaskNeck', 0.11, 0.3, (0, y, 0.32), M['cat_white'], coll, vertices=28, bevel_width=0.03)
        sphere('FlaskBody', 0.32, (0, y, -0.12), M['cat_white'], coll, scale=(1.0, 0.5, 1.0))
        sphere('FlaskLiquid', 0.22, (0, y - 0.09, -0.18), A, coll, scale=(1.0, 0.5, 0.8))
        for sx in (-0.26, 0.26):
            sphere(f'Bubble{sx}', 0.05, (sx, y - 0.14, 0.3 + (0.12 if sx > 0 else 0)), A, coll, segments=16, rings=8)
    elif cid == 'silent':
        rounded_box('Strip', (0.56, 0.12, 0.98), (0, y, 0), A, coll, radius=0.06, segments=4)
        for i, z in enumerate((0.3, 0.0, -0.3)):
            rounded_box(f'StripFrame{i}', (0.28, 0.05, 0.18), (0, y - 0.09, z), M['cat_dark'], coll, radius=0.03, segments=2)
        for i, z in enumerate((0.44, 0.16, -0.16, -0.44)):
            for sx in (-0.2, 0.2):
                rounded_box(f'Sprocket{i}{sx}', (0.06, 0.05, 0.06), (sx, y - 0.09, z), M['cat_white'], coll,
                            radius=0.015, segments=2)
    elif cid == 'italy':
        rounded_box('Pole', (0.06, 0.1, 0.98), (-0.36, y, 0), M['cat_white'], coll, radius=0.025, segments=2)
        for i, key in enumerate(('cat_green', 'cat_white', 'cat_red')):
            rounded_box(f'Flag{i}', (0.21, 0.09, 0.5), (-0.22 + i * 0.21, y - 0.03, 0.12), M[key], coll,
                        radius=0.02, segments=2)


def build_icon_assets():
    for cid, color in CATEGORIES:
        sc = build_icon_scene()
        coll = bpy.data.collections.new('Icon_' + cid)
        sc.collection.children.link(coll)
        base = make_material('TileGlass', (0.62, 0.82, 1.0), roughness=0.04, ior=1.46, coat=0.7,
                             transmission=0.95, volume_absorption=(0.3, 0.45, 0.95), volume_density=0.22)
        core = make_material('TileCore', (0.03, 0.045, 0.12), metallic=0.45, roughness=0.3, coat=0.6,
                             emission=(0.03, 0.035, color[2] * 0.16), emission_strength=0.5)
        accent = make_material('EmblemAccent', color, roughness=0.16, coat=0.7, emission=color, emission_strength=2.5)
        white = make_material('EmblemWhite', (0.92, 0.96, 1.0), roughness=0.2, coat=0.5,
                              emission=(0.85, 0.92, 1.0), emission_strength=1.5)
        dark = make_material('EmblemDark', (0.02, 0.03, 0.08), metallic=0.3, roughness=0.35)
        gold = make_material('EmblemGold', (1.0, 0.72, 0.3), roughness=0.18, emission=(1.0, 0.66, 0.26), emission_strength=2.2)
        green = make_material('EmblemGreen', (0.2, 0.8, 0.4), roughness=0.2, emission=(0.2, 0.8, 0.4), emission_strength=1.6)
        red = make_material('EmblemRed', (0.95, 0.25, 0.3), roughness=0.2, emission=(0.95, 0.25, 0.3), emission_strength=1.6)
        M = {'cat_white': white, 'cat_dark': dark, 'cat_gold': gold, 'cat_green': green, 'cat_red': red}

        tile = rounded_box('Tile', (1.82, 0.24, 1.82), (0, 0.1, 0), base, coll, radius=0.36, segments=10)
        core_panel = rounded_box('TileCore', (1.5, 0.08, 1.5), (0, 0.01, 0), core, coll, radius=0.28, segments=6)
        cover = rounded_box('TileCover', (1.44, 0.04, 1.44), (0, -0.055, 0), M['cat_white'], coll, radius=0.26, segments=6)
        cover.data.materials.clear()
        cover.data.materials.append(make_material('TileCoverGlass', (0.85, 0.94, 1.0), roughness=0.02, ior=1.45, coat=0.85, transmission=1.0))
        # Thin accent ring just inside the tile.
        torus('TileRing', 0.74, 0.018, (0, -0.085, 0), accent, coll, rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=8)
        build_emblem(cid, coll, accent, M)

        png = os.path.join(PNG_DIR, f'cat-{cid}.png')
        render_png(sc, png, ICON_SIZE, ICON_SIZE, transparent=True)
        convert_webp(png, os.path.join(CAT_DIR, f'{cid}.webp'), quality=86, alpha=True)


def build_icon_source():
    """Render a crisp transparent still of the main model for OG/icons."""
    sc = reset_scene(samples=SAMPLES)
    cam, target = setup_stage(sc, lens=56)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    build_backdrop(studio)
    coll, root, objs, refs = build_scene_objects(sc)
    apply_state('idle')
    root.rotation_euler = (math.radians(-5), math.radians(6), math.radians(-9))
    png = os.path.join(PNG_DIR, 'icon-source.png')
    render_png(sc, png, 900, 720, transparent=True)
    target_path = os.path.join(ASSETS_DIR, 'icon-source.png')
    shutil.copyfile(png, target_path)
    print('ICON SOURCE', target_path)


# ------------------------------------------------------------------ main

def main():
    if ICONS_ONLY:
        build_icon_assets()
        print('DONE icons only')
        return

    sc = reset_scene(samples=SAMPLES)
    cam, target = setup_stage(sc, lens=60)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs, refs = build_scene_objects(sc)
    print('CinemaPrism objects:', len(objs))
    apply_state('idle')

    if wanted('glb'):
        export_glb(root, os.path.join(MODELS_DIR, 'cinema-prism.glb'))

    if wanted('hero'):
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        png = os.path.join(PNG_DIR, 'hero.png')
        render_png(sc, png, HERO_W, HERO_H, transparent=False, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    if wanted('og'):
        apply_state('idle')
        root.rotation_euler = (math.radians(-4), math.radians(5), math.radians(-8))
        cam.data.lens = 50
        cam.location = (0.15, -10.2, 0.75)
        target.location = (-0.25, 0, 0.0)
        png = os.path.join(PNG_DIR, 'og.png')
        render_png(sc, png, OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        cam.data.lens = 60
        cam.location = (0, -8.8, 0.25)
        target.location = (0, 0, -0.02)

    if wanted('icon-source'):
        apply_state('idle')
        root.rotation_euler = (math.radians(-5), math.radians(6), math.radians(-9))
        png_icon = os.path.join(PNG_DIR, 'icon-source.png')
        render_png(sc, png_icon, 900, 720, transparent=True, backdrop=backdrop)
        shutil.copyfile(png_icon, os.path.join(ASSETS_DIR, 'icon-source.png'))

    if wanted('states'):
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        for state in ('idle', 'searching', 'playing', 'paused', 'error'):
            apply_state(state)
            png = os.path.join(PNG_DIR, f'state-{state}.png')
            render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    if wanted('details'):
        apply_state('playing')
        frames = [
            ('reel', (1.02, -3.2, 0.2), (1.02, 0, 0.16), 82),
            ('lens', (0.72, -2.55, -0.5), (0.72, 0, -0.54), 86),
            ('marquee', (-0.25, -4.1, 0.68), (-0.25, 0, 0.58), 74),
        ]
        for name, loc, look, lens in frames:
            cam.data.lens = lens
            cam.location = loc
            target.location = look
            png = os.path.join(PNG_DIR, f'detail-{name}.png')
            render_png(sc, png, DETAIL_SIZE, DETAIL_SIZE, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'detail-{name}.webp'), quality=84, alpha=True)
        cam.data.lens = 60
        cam.location = (0, -8.8, 0.25)
        target.location = (0, 0, -0.02)
        apply_state('idle')

    if wanted('frames'):
        sc.cycles.samples = 8 if QUICK else 12
        sc.cycles.max_bounces = 7
        sc.cycles.transmission_bounces = 7
        apply_state('idle')
        for i in FRAMES:
            root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
            png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
            render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(TURNTABLE_DIR, f'cinema-{i:02d}.webp'), quality=80, alpha=True)

    if wanted('icons'):
        build_icon_assets()

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written (only=' + ONLY + ')')


main()
