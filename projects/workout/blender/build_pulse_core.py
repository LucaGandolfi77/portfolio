"""Pulse — Liquid Glass Training Club: Blender 5.3 headless asset pipeline.

Usage:
  blender --background --python projects/workout/blender/build_pulse_core.py
  blender --background --python projects/workout/blender/build_pulse_core.py -- --quick
  blender --background --python projects/workout/blender/build_pulse_core.py -- --glb-only

Outputs (projects/workout/):
  models/pulse-core.glb
  assets/workout/hero.webp
  assets/workout/og.webp (via tools/make_icons.py)
  assets/workout/state-{ready,work,rest,complete}.webp
  assets/workout/turntable/pulse-00..23.webp
  assets/workout/icons/{all,chest,legs,core,back,cardio}.webp
  assets/workout/icon-source.png
"""
import math
import os
import shutil
import subprocess
import sys
import tempfile
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
QUICK = '--quick' in sys.argv
NO_RENDER = '--glb-only' in sys.argv
FRAME_COUNT = 24

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'pulse-core-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'workout')
    TURN_DIR = os.path.join(ASSETS_DIR, 'turntable')
    ICON_DIR = os.path.join(ASSETS_DIR, 'icons')
    PNG_DIR = os.path.join(BASE, 'png')
    GLB_PATH = os.path.join(MODELS_DIR, 'pulse-core.glb')
    HERO_W, HERO_H = 900, 500
    STATE_W, STATE_H = 420, 320
    FRAME_W, FRAME_H = 300, 230
    ICON_W, ICON_H = 520, 420
    TOKEN_SIZE = 128
    SAMPLES = 8
    TURN_SAMPLES = 6
    FRAMES = [0, 6, 12, 18]
else:
    MODELS_DIR = os.path.join(ROOT, 'models')
    ASSETS_DIR = os.path.join(ROOT, 'assets', 'workout')
    TURN_DIR = os.path.join(ASSETS_DIR, 'turntable')
    ICON_DIR = os.path.join(ASSETS_DIR, 'icons')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'pulse-core-png')
    GLB_PATH = os.path.join(MODELS_DIR, 'pulse-core.glb')
    HERO_W, HERO_H = 1400, 780
    STATE_W, STATE_H = 640, 480
    FRAME_W, FRAME_H = 420, 320
    ICON_W, ICON_H = 1000, 800
    TOKEN_SIZE = 160
    SAMPLES = 22
    TURN_SAMPLES = 10
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURN_DIR, ICON_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

SCENE = None
MATS = {}
OBJS = {}
GROUPS = {}
ICON_TOKENS = {}
CAM = None
TARGET = None


# ------------------------------------------------------------------ helpers

def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def make_material(name, color, rough=0.4, metal=0.0, coat=0.0, coat_rough=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
                  volume_absorption=None, volume_density=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hexrgb(color)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if 'IOR' in bsdf.inputs:
        bsdf.inputs['IOR'].default_value = ior
    if coat:
        try:
            bsdf.inputs['Coat Weight'].default_value = coat
            bsdf.inputs['Coat Roughness'].default_value = coat_rough
        except Exception:
            pass
    if transmission and 'Transmission Weight' in bsdf.inputs:
        bsdf.inputs['Transmission Weight'].default_value = transmission
    if emission is not None and 'Emission Color' in bsdf.inputs:
        if isinstance(emission, str):
            emission = hexrgb(emission)[:3]
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = emission_strength
    if volume_absorption is not None and volume_density > 0:
        if isinstance(volume_absorption, str):
            volume_absorption = hexrgb(volume_absorption)[:3]
        out = nodes.get('Material Output')
        vol = nodes.new('ShaderNodeVolumeAbsorption')
        vol.inputs['Color'].default_value = (*volume_absorption, 1.0)
        vol.inputs['Density'].default_value = volume_density
        links.new(vol.outputs['Volume'], out.inputs['Volume'])
    m.diffuse_color = hexrgb(color)
    MATS[name] = m
    return m


def set_emission(name, color, strength=None):
    mat = MATS[name]
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if 'Base Color' in bsdf.inputs:
        bsdf.inputs['Base Color'].default_value = hexrgb(color)
    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*hexrgb(color)[:3], 1.0)
    if strength is not None and 'Emission Strength' in bsdf.inputs:
        bsdf.inputs['Emission Strength'].default_value = strength


def reset_scene(samples):
    global SCENE, MATS, OBJS, GROUPS, ICON_TOKENS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SCENE = bpy.context.scene
    MATS = {}
    OBJS = {}
    GROUPS = {}
    ICON_TOKENS = {}
    sc = SCENE
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05 if QUICK else 0.03
    sc.cycles.max_bounces = 9
    sc.cycles.transmission_bounces = 9
    sc.cycles.glossy_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 12
    sc.cycles.caustics_reflective = True
    sc.cycles.caustics_refractive = True
    sc.render.use_persistent_data = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 30
    sc.render.film_transparent = False
    sc.render.threads_mode = 'AUTO'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.08
    return sc


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


def register(obj, name, group=None, smooth=True):
    obj.name = name
    if smooth:
        try:
            for poly in obj.data.polygons:
                poly.use_smooth = True
        except Exception:
            pass
    OBJS[name] = obj
    if group:
        GROUPS.setdefault(group, []).append(obj)
    return obj


def _mat(obj, mat):
    if mat is not None:
        obj.data.materials.append(MATS[mat] if isinstance(mat, str) else mat)


def add_sphere(name, radius, loc, mat, group=None, scale=None, seg=40, rings=22):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    if scale:
        obj.scale = scale
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    _mat(obj, mat)
    return register(obj, name, group)


def add_cyl(name, radius, depth, loc, mat, group=None, rot=(0, 0, 0), verts=64, bevel=0.0, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    _mat(obj, mat)
    if bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
    return register(obj, name, group, smooth=smooth)


def add_torus(name, major, minor, loc, mat, group=None, rot=(0, 0, 0), major_segments=64, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rot)
    obj = bpy.context.active_object
    _mat(obj, mat)
    return register(obj, name, group)


def add_cone(name, r1, r2, depth, loc, mat, group=None, rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    _mat(obj, mat)
    return register(obj, name, group)


def add_box(name, dims, loc, mat, group=None, radius=0.05, rot=(0, 0, 0), segments=4):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.dimensions = dims
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    _mat(obj, mat)
    if radius > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = radius
        mod.segments = segments
    return register(obj, name, group)


def add_star(name, loc, points, R, r, depth, mat, group=None, rot=(0, 0, 0)):
    cx, cy, cz = loc
    n = points * 2
    rim = []
    for i in range(n):
        a = math.pi / 2 + i * math.pi / points
        rad = R if i % 2 == 0 else r
        rim.append((cx + math.cos(a) * rad, cz + math.sin(a) * rad))
    verts = [(x, cy - depth / 2, z) for x, z in rim] + [(x, cy + depth / 2, z) for x, z in rim]
    verts.append((cx, cy - depth / 2, cz))
    verts.append((cx, cy + depth / 2, cz))
    f0, b0 = n, n * 2
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((f0, i, j))
        faces.append((b0, n + j, n + i))
        faces.append((i, n + i, n + j, j))
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    SCENE.collection.objects.link(obj)
    obj.location = (0, 0, 0)
    obj.rotation_euler = rot
    _mat(obj, mat)
    return register(obj, name, group, smooth=False)


def add_arc(name, center, R, r, a0, a1, mat, group=None, seg=96, tube_seg=14, parent=None):
    cx, cy, cz = center
    verts = []
    for i in range(seg + 1):
        a = math.radians(a0 + (a1 - a0) * i / seg)
        x = cx + math.cos(a) * R
        z = cz + math.sin(a) * R
        radial = Vector((math.cos(a), 0.0, math.sin(a)))
        for j in range(tube_seg):
            b = 2 * math.pi * j / tube_seg
            p = Vector((x, cy, z)) + radial * (r * math.cos(b)) + Vector((0.0, 1.0, 0.0)) * (r * math.sin(b))
            verts.append(tuple(p))
    faces = []
    for i in range(seg):
        for j in range(tube_seg):
            a = i * tube_seg + j
            b = i * tube_seg + (j + 1) % tube_seg
            c = (i + 1) * tube_seg + (j + 1) % tube_seg
            d = (i + 1) * tube_seg + j
            faces.append((a, b, c, d))
    faces.append(tuple(range(tube_seg - 1, -1, -1)))
    base = seg * tube_seg
    faces.append(tuple(base + j for j in range(tube_seg)))
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    SCENE.collection.objects.link(obj)
    _mat(obj, mat)
    register(obj, name, group)
    if parent is not None:
        obj.parent = parent
    return obj


def add_empty(name, loc=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    SCENE.collection.objects.link(obj)
    obj.location = loc
    if parent is not None:
        obj.parent = parent
    OBJS[name] = obj
    return obj


def parent_keep(obj, parent):
    world = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_world = world


# ------------------------------------------------------------------ materials

def create_materials():
    make_material('GlassBody', '#9de8f2', rough=0.035, coat=0.8, coat_rough=0.02, transmission=0.93, ior=1.46,
                  volume_absorption='#2f6fd0', volume_density=0.16)
    make_material('GlassClear', '#e8fbff', rough=0.02, coat=0.9, coat_rough=0.015, transmission=0.97, ior=1.45)
    make_material('GlassChip', '#b5e6ff', rough=0.05, coat=0.6, transmission=0.92, ior=1.45,
                  volume_absorption='#5b4bd6', volume_density=0.2)
    make_material('Chrome', '#dbe7f5', rough=0.16, metal=1.0, coat=0.2)
    make_material('DarkMetal', '#11162e', rough=0.28, metal=0.75, coat=0.4)
    make_material('Abyss', '#060a1c', rough=0.3, metal=0.4, coat=0.5)
    make_material('AccentA', '#22d3ee', rough=0.14, coat=0.6, emission='#22d3ee', emission_strength=3.2)
    make_material('AccentB', '#a78bfa', rough=0.14, coat=0.6, emission='#a78bfa', emission_strength=3.0)
    make_material('AccentC', '#e879f9', rough=0.14, coat=0.6, emission='#e879f9', emission_strength=3.0)
    make_material('CoreGlow', '#7ef9ff', rough=0.12, coat=0.7, emission='#22d3ee', emission_strength=4.2)


# ------------------------------------------------------------------ scene

def build_pulse_core():
    add_empty('PulseCore', (0, 0, 0))
    spin = add_empty('SpinRoot', (0, 0, 0), OBJS['PulseCore'])

    # Kettlebell bell + inner glow + base + handle.
    bell = add_sphere('BellGlass', 0.93, (0, 0, 1.02), 'GlassBody', 'core', scale=(1.0, 0.96, 0.97), seg=48, rings=28)
    bell.parent = spin
    core = add_sphere('CoreGlow', 0.3, (0, 0, 0.98), 'CoreGlow', 'core', seg=28, rings=16)
    core.parent = spin
    add_cyl('BellBase', 0.66, 0.12, (0, 0, 0.16), 'GlassBody', 'core', verts=56, bevel=0.03).parent = spin
    add_torus('BellBaseRing', 0.66, 0.035, (0, 0, 0.1), 'Chrome', 'core', major_segments=64, minor_segments=10).parent = spin
    handle = add_arc('Handle', (0, 0, 1.78), 0.5, 0.105, 8, 172, 'Chrome', 'core', seg=64, tube_seg=18)
    handle.parent = spin
    for side in (-1, 1):
        a = math.radians(8 if side > 0 else 172)
        collar = add_sphere('Collar' + ('L' if side > 0 else 'R'), 0.13,
                            (math.cos(a) * 0.5, 0, 1.78 + math.sin(a) * 0.5), 'Chrome', 'core', seg=20, rings=12)
        collar.parent = spin
    # little glass bubble highlights
    for i, (x, y, z, r) in enumerate([(-0.44, -0.75, 1.35, 0.09), (-0.3, -0.82, 1.13, 0.055), (0.3, -0.8, 1.55, 0.06)]):
        bub = add_sphere('Bubble%d' % i, r, (x, y, z), 'GlassClear', 'core', seg=18, rings=10)
        bub.parent = spin

    # Timer halo behind the kettlebell.
    hc = (0.02, 0.92, 1.42)
    add_torus('HaloBase', 1.62, 0.03, hc, 'Chrome', 'halo', rot=(math.radians(90), 0, 0),
              major_segments=96, minor_segments=10).parent = OBJS['PulseCore']
    arcs = [('HaloA', -42, 46, 'AccentA'), ('HaloB', 58, 142, 'AccentB'), ('HaloC', 154, 318, 'AccentC')]
    for name, a0, a1, mat in arcs:
        add_arc(name, hc, 1.62, 0.06, a0, a1, mat, 'halo', seg=64, tube_seg=14, parent=OBJS['PulseCore'])
    for i in range(12):
        a = 2 * math.pi * i / 12
        x = hc[0] + math.cos(a) * 1.62
        z = hc[2] + math.sin(a) * 1.62
        tick = add_box('Tick%02d' % i, (0.055, 0.075, 0.22), (x, hc[1] - 0.005, z), 'Chrome', 'halo',
                       radius=0.025, rot=(0, math.pi / 2 - a, 0), segments=3)
        tick.parent = OBJS['PulseCore']
    for i, ang in enumerate((-42, 46, 58, 142, 154, 318)):
        a = math.radians(ang)
        gem = add_sphere('Gem%d' % i, 0.09, (hc[0] + math.cos(a) * 1.62, hc[1], hc[2] + math.sin(a) * 1.62),
                         'AccentA' if i % 2 == 0 else 'AccentC', 'halo', seg=20, rings=12)
        gem.parent = OBJS['PulseCore']

    # Static plinth + glow ring.
    add_cyl('PlinthGlass', 1.68, 0.16, (0, 0, -0.08), 'GlassBody', 'stage', verts=72, bevel=0.035)
    add_cyl('PlinthCore', 1.42, 0.02, (0, 0, -0.012), 'Abyss', 'stage', verts=64)
    add_torus('PlinthRing', 1.62, 0.035, (0, 0, 0.02), 'Chrome', 'stage', major_segments=72, minor_segments=10)
    add_torus('PlinthGlow', 1.4, 0.014, (0, 0, 0.026), 'AccentA', 'stage', major_segments=64, minor_segments=8)

    # Floating glass cards.
    cards = [
        ('CardA', (0.74, 0.08, 0.5), (2.3, 0.72, 2.52), (0.08, 0.18, -0.32), 'AccentB'),
        ('CardB', (0.68, 0.08, 0.46), (-2.2, 0.62, 2.2), (-0.08, -0.2, 0.3), 'AccentA'),
        ('CardC', (0.62, 0.08, 0.42), (2.1, 1.05, 1.0), (0.12, 0.22, -0.18), 'AccentC'),
    ]
    for name, dims, loc, rot, gem in cards:
        add_box(name, dims, loc, 'GlassChip', 'cards', radius=0.09, rot=rot, segments=4)
        add_sphere(name + 'DotA', 0.075, (loc[0] - 0.17, loc[1] - 0.06, loc[2] - 0.02), gem, 'cards', seg=20, rings=10)
        add_sphere(name + 'DotB', 0.05, (loc[0] + 0.05, loc[1] - 0.06, loc[2] + 0.04), 'Chrome', 'cards', seg=16, rings=8)

    # Small floating beads for complete state.
    beads = []
    for i in range(9):
        a = i * 2.399
        r = 1.9 + (i % 3) * 0.22
        bead = add_sphere('Bead%02d' % i, 0.065 + (i % 3) * 0.015,
                          (math.cos(a) * r, 0.35 + math.sin(i * 1.3) * 0.4, 1.3 + math.sin(a) * r * 0.8),
                          'AccentA' if i % 3 == 0 else ('AccentB' if i % 3 == 1 else 'AccentC'), 'beads', seg=16, rings=8)
        beads.append(bead)


def build_backdrop():
    m = bpy.data.materials.new('PulseBackdrop')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.004, 0.007, 0.02, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.002, 0.004, 0.016, 1.0)
        e1 = ramp.color_ramp.elements.new(0.36)
        e1.color = (0.006, 0.014, 0.06, 1.0)
        e2 = ramp.color_ramp.elements.new(0.66)
        e2.color = (0.02, 0.012, 0.085, 1.0)
        e3 = ramp.color_ramp.elements.new(0.86)
        e3.color = (0.035, 0.01, 0.055, 1.0)
        e4 = ramp.color_ramp.elements.new(1.0)
        e4.color = (0.01, 0.03, 0.085, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.6
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 3.4, 1.3), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.scale = (36, 28, 1)
    bpy.ops.object.select_all(action='DESELECT')
    plane.select_set(True)
    bpy.context.view_layer.objects.active = plane
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    plane.data.materials.append(m)
    return register(plane, 'Backdrop', 'backdrop', smooth=False)


def setup_studio():
    global CAM, TARGET
    world = bpy.data.worlds.new('PulseWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.005, 0.008, 0.03, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    SCENE.world = world

    target = bpy.data.objects.new('StudioTarget', None)
    SCENE.collection.objects.link(target)
    target.location = (0, 0, 1.4)
    TARGET = target

    cam_data = bpy.data.cameras.new('StudioCamera')
    cam = bpy.data.objects.new('StudioCamera', cam_data)
    SCENE.collection.objects.link(cam)
    con = cam.constraints.new('TRACK_TO')
    con.target = target
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    SCENE.camera = cam
    CAM = cam

    def area(name, loc, energy, color, size):
        data = bpy.data.lights.new(name, 'AREA')
        data.energy = energy
        data.color = color
        data.shape = 'DISK'
        data.size = size
        obj = bpy.data.objects.new(name, data)
        SCENE.collection.objects.link(obj)
        obj.location = loc
        c = obj.constraints.new('TRACK_TO')
        c.target = target
        c.track_axis = 'TRACK_NEGATIVE_Z'
        c.up_axis = 'UP_Y'
        return obj

    area('KeyCool', (-3.8, -5.8, 5.6), 780, (0.94, 0.97, 1.0), 4.4)
    area('FillCyan', (4.8, -4.0, 2.8), 420, (0.28, 0.86, 0.96), 4.2)
    area('RimViolet', (-2.2, 3.8, 4.8), 1000, (0.62, 0.45, 1.0), 3.2)
    area('RimPink', (4.6, 2.8, 2.3), 620, (1.0, 0.38, 0.75), 3.0)
    area('FrontSoft', (0, -6.8, 2.2), 120, (0.9, 0.97, 1.0), 5.0)


# ------------------------------------------------------------------ category icons

def build_icon_tokens():
    kinds = ('all', 'chest', 'legs', 'core', 'back', 'cardio')
    for kind in kinds:
        objs = []
        prefix = 'Icon_' + kind + '_'

        def add(obj):
            objs.append(obj)
            obj.hide_render = True
            return obj

        add(add_cyl(prefix + 'Disc', 0.8, 0.11, (0, 0, 0), 'GlassChip', None, rot=(math.radians(90), 0, 0), verts=72, bevel=0.03))
        add(add_torus(prefix + 'Ring', 0.76, 0.035, (0, -0.02, 0), 'Chrome', None,
                      rot=(math.radians(90), 0, 0), major_segments=72, minor_segments=10))
        if kind == 'all':
            add(add_star(prefix + 'Spark', (0, -0.1, 0), 4, 0.66, 0.22, 0.14, 'AccentA'))
            add(add_star(prefix + 'SparkB', (0, -0.14, 0), 4, 0.36, 0.11, 0.12, 'AccentB', rot=(0, 0.785, 0)))
            add(add_sphere(prefix + 'Core', 0.10, (0, -0.2, 0), 'AccentC', None, seg=20, rings=10))
        elif kind == 'chest':
            add(add_box(prefix + 'PlateA', (0.32, 0.12, 0.4), (-0.2, -0.12, 0.02), 'AccentC', None, radius=0.12))
            add(add_box(prefix + 'PlateB', (0.32, 0.12, 0.4), (0.2, -0.12, 0.02), 'AccentC', None, radius=0.12))
            add(add_box(prefix + 'Bar', (0.44, 0.08, 0.1), (0, -0.08, 0.32), 'Chrome', None, radius=0.04))
        elif kind == 'legs':
            add(add_box(prefix + 'LegA', (0.2, 0.12, 0.64), (-0.18, -0.12, -0.02), 'AccentA', None, radius=0.1, rot=(0, 0.2, 0)))
            add(add_box(prefix + 'LegB', (0.2, 0.12, 0.64), (0.18, -0.12, 0.02), 'AccentA', None, radius=0.1, rot=(0, -0.2, 0)))
            add(add_torus(prefix + 'Hip', 0.22, 0.06, (0, -0.08, 0.28), 'Chrome', None,
                          rot=(math.radians(90), 0, 0), major_segments=40, minor_segments=10))
        elif kind == 'core':
            for i, z in enumerate((0.22, 0.0, -0.22)):
                add(add_box(prefix + 'Ab%d' % i, (0.46, 0.1, 0.18), (0, -0.12, z), 'AccentB', None, radius=0.07))
            add(add_box(prefix + 'Spine', (0.07, 0.08, 0.7), (0, -0.07, 0), 'Chrome', None, radius=0.03))
        elif kind == 'back':
            add(add_box(prefix + 'WingA', (0.22, 0.12, 0.62), (-0.2, -0.12, 0), 'AccentB', None, radius=0.1, rot=(0, -0.38, 0)))
            add(add_box(prefix + 'WingB', (0.22, 0.12, 0.62), (0.2, -0.12, 0), 'AccentB', None, radius=0.1, rot=(0, 0.38, 0)))
            add(add_box(prefix + 'Spine', (0.1, 0.08, 0.56), (0, -0.08, 0), 'Chrome', None, radius=0.04))
        else:
            # cardio heart: two spheres + cone
            add(add_sphere(prefix + 'HeartL', 0.21, (-0.15, -0.12, 0.12), 'AccentC', None, seg=24, rings=12))
            add(add_sphere(prefix + 'HeartR', 0.21, (0.15, -0.12, 0.12), 'AccentC', None, seg=24, rings=12))
            add(add_cone(prefix + 'HeartTip', 0.33, 0.03, 0.46, (0, -0.12, -0.2), 'AccentC', None, rot=(math.radians(180), 0, 0), verts=32))
        ICON_TOKENS[kind] = objs


# ------------------------------------------------------------------ states & visibility

def apply_state(state):
    if state == 'work':
        set_emission('AccentA', '#34d399', 3.3)
        set_emission('AccentB', '#22d3ee', 2.8)
        set_emission('AccentC', '#a78bfa', 2.9)
        set_emission('CoreGlow', '#6ef2b4', 4.4)
    elif state == 'rest':
        set_emission('AccentA', '#fbbf24', 3.2)
        set_emission('AccentB', '#a78bfa', 2.8)
        set_emission('AccentC', '#e879f9', 2.8)
        set_emission('CoreGlow', '#ffd166', 4.0)
    elif state == 'complete':
        set_emission('AccentA', '#f472b6', 3.4)
        set_emission('AccentB', '#e879f9', 3.1)
        set_emission('AccentC', '#a78bfa', 2.9)
        set_emission('CoreGlow', '#ff9fd0', 4.6)
    else:
        set_emission('AccentA', '#22d3ee', 3.2)
        set_emission('AccentB', '#a78bfa', 3.0)
        set_emission('AccentC', '#e879f9', 3.0)
        set_emission('CoreGlow', '#7ef9ff', 4.2)


def set_visibility(groups=(), icons=()):
    wanted = set(groups)
    for group, objs in GROUPS.items():
        for ob in objs:
            ob.hide_render = group not in wanted
    for kind, objs in ICON_TOKENS.items():
        for ob in objs:
            ob.hide_render = kind not in icons


def set_camera(loc, target, lens):
    CAM.location = loc
    TARGET.location = target
    CAM.data.lens = lens
    CAM.data.sensor_width = 36
    CAM.data.type = 'PERSP'


def render_png(path, width, height, transparent=False):
    sc = SCENE
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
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


def export_glb():
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')

    def select_tree(obj):
        obj.select_set(True)
        for child in obj.children:
            select_tree(child)

    root = OBJS.get('PulseCore')
    if root:
        select_tree(root)
        bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_materials='EXPORT',
        export_extras=True,
    )
    bpy.ops.object.select_all(action='DESELECT')
    print('GLB written:', GLB_PATH, os.path.getsize(GLB_PATH), 'bytes')


# ------------------------------------------------------------------ renders

def render_hero():
    apply_state('ready')
    set_visibility(('core', 'halo', 'stage', 'cards', 'backdrop'))
    OBJS['SpinRoot'].rotation_euler = (0, 0, math.radians(-18))
    set_camera((4.2, -10.2, 3.4), (-1.3, 0, 1.5), 46)
    png = os.path.join(PNG_DIR, 'hero.png')
    render_png(png, HERO_W, HERO_H, transparent=False)
    convert_webp(png, os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)


def render_states():
    configs = [
        ('ready', 'ready', ('core', 'halo', 'stage', 'cards'), (3.9, -9.0, 3.1), (-0.1, 0, 1.5), 54, -18),
        ('work', 'work', ('core', 'halo', 'stage'), (2.4, -7.6, 2.2), (0.05, 0, 1.3), 50, -34),
        ('rest', 'rest', ('core', 'halo', 'stage'), (4.2, -8.2, 2.7), (-0.15, 0, 1.45), 54, 12),
        ('complete', 'complete', ('core', 'halo', 'stage', 'cards', 'beads'), (3.6, -8.8, 3.0), (0.0, 0, 1.5), 52, -8),
    ]
    for name, state, groups, cam, target, lens, spin_z in configs:
        apply_state(state)
        set_visibility(groups)
        OBJS['SpinRoot'].rotation_euler = (0, 0, math.radians(spin_z))
        set_camera(cam, target, lens)
        png = os.path.join(PNG_DIR, f'state-{name}.png')
        render_png(png, STATE_W, STATE_H, transparent=True)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{name}.webp'), quality=84, alpha=True)


def render_turntable():
    apply_state('ready')
    set_visibility(('core', 'halo', 'stage'))
    set_camera((3.4, -8.6, 2.9), (0.0, 0, 1.35), 58)
    old = SCENE.cycles.samples
    SCENE.cycles.samples = TURN_SAMPLES
    for i in FRAMES:
        OBJS['SpinRoot'].rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(png, FRAME_W, FRAME_H, transparent=True)
        convert_webp(png, os.path.join(TURN_DIR, f'pulse-{i:02d}.webp'), quality=80, alpha=True)
    SCENE.cycles.samples = old


def render_icon_source():
    apply_state('ready')
    set_visibility(('core', 'halo'))
    OBJS['SpinRoot'].rotation_euler = (0, 0, math.radians(-20))
    set_camera((2.8, -9.0, 3.1), (-0.25, 0, 1.35), 52)
    out = os.path.join(ASSETS_DIR, 'icon-source.png')
    render_png(out, ICON_W, ICON_H, transparent=True)
    print('ICON SOURCE', out)


def render_category_icons():
    apply_state('ready')
    set_visibility((), icons=())
    old = SCENE.cycles.samples
    SCENE.cycles.samples = 6 if QUICK else 12
    set_camera((0.0, -4.8, 0.12), (0.0, 0.0, 0.0), 85)
    for kind in ('all', 'chest', 'legs', 'core', 'back', 'cardio'):
        set_visibility((), icons=(kind,))
        png = os.path.join(PNG_DIR, f'icon-{kind}.png')
        render_png(png, TOKEN_SIZE, TOKEN_SIZE, transparent=True)
        convert_webp(png, os.path.join(ICON_DIR, kind + '.webp'), quality=88, alpha=True)
    SCENE.cycles.samples = old


def main():
    reset_scene(SAMPLES)
    create_materials()
    build_pulse_core()
    export_glb()
    if NO_RENDER:
        print('DONE glb only')
        return
    build_backdrop()
    setup_studio()
    build_icon_tokens()
    render_hero()
    render_states()
    render_turntable()
    render_icon_source()
    render_category_icons()
    print('DONE', 'quick preview in ' + BASE if QUICK else 'Pulse Core assets written')


if __name__ == '__main__':
    main()
