"""Build The Royal Derby — Blender horse, jockey, hero renders and glass tokens.

Usage:
  blender --background --python projects/horse-simulator/blender/build_royal_horse.py
  blender --background --python projects/horse-simulator/blender/build_royal_horse.py -- --quick
  blender --background --python projects/horse-simulator/blender/build_royal_horse.py -- --glb-only

Outputs (projects/horse-simulator/):
  models/royal-horse.glb                         articulated horse + jockey (no textures)
  img/horses/portrait-{bay,chestnut,black,grey}.webp   512x512 transparent portraits
  assets/derby/hero.webp                         hero render
  assets/derby/state-{idle,racing,photo,verdict}.webp   transparent state stills
  assets/derby/turntable/derby-00..23.webp       24-frame hero turntable
  assets/derby/bets/{win,place,eachway,forecast}.webp   glass token icons
  assets/derby/icon-source.png                   emblem used by tools/make_icons.py

The GLB keeps the articulated hierarchy (Root, BodyPivot, Neck, Head, Tail,
LegFL/FR/HL/HR + knees, Jockey) and named materials (Coat, Mane, Silk,
SilkTrim, Leather, Hoof, Brass, ...) so the Three.js replay can animate and
recolour it.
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
    BASE = os.path.join(tempfile.gettempdir(), 'royal-derby-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'derby')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    BET_DIR = os.path.join(ASSETS_DIR, 'bets')
    PORTRAIT_DIR = os.path.join(BASE, 'img', 'horses')
    PNG_DIR = os.path.join(BASE, 'png')
    GLB_PATH = os.path.join(MODELS_DIR, 'royal-horse.glb')
    HERO_W, HERO_H = 900, 500
    STATE_W, STATE_H = 420, 320
    FRAME_W, FRAME_H = 300, 230
    PORTRAIT_SIZE = 300
    ICON_W, ICON_H = 520, 420
    TOKEN_SIZE = 128
    FRAMES = [0, 6, 12, 18]
else:
    MODELS_DIR = os.path.join(ROOT, 'models')
    ASSETS_DIR = os.path.join(ROOT, 'assets', 'derby')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    BET_DIR = os.path.join(ASSETS_DIR, 'bets')
    PORTRAIT_DIR = os.path.join(ROOT, 'img', 'horses')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'royal-derby-png')
    GLB_PATH = os.path.join(MODELS_DIR, 'royal-horse.glb')
    HERO_W, HERO_H = 1400, 780
    STATE_W, STATE_H = 640, 480
    FRAME_W, FRAME_H = 420, 320
    PORTRAIT_SIZE = 512
    ICON_W, ICON_H = 1000, 800
    TOKEN_SIZE = 160
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, BET_DIR, PORTRAIT_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

SCENE = None
OBJS = {}
PIVOTS = {}
MATS = {}


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def reset_scene():
    global SCENE, OBJS, PIVOTS, MATS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SCENE = bpy.context.scene
    OBJS = {}
    PIVOTS = {}
    MATS = {}


def make_material(name, color, rough=0.58, metal=0.0, coat=0.0, coat_rough=0.03, transmission=0.0,
                  ior=1.45, emission=None, emission_strength=0.0, volume_absorption=None, volume_density=0.0):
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


def set_material_color(name, color):
    bsdf = MATS[name].node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hexrgb(color)


def setup_materials():
    make_material('Coat', '#5b3320', rough=0.42, coat=0.35, coat_rough=0.2)
    make_material('Mane', '#1b1411', rough=0.58)
    make_material('Muzzle', '#2a1a16', rough=0.52)
    make_material('Eye', '#080707', rough=0.06, coat=0.7)
    make_material('Hoof', '#241a14', rough=0.45, coat=0.3)
    make_material('Silk', '#7a1f2b', rough=0.38, coat=0.25)
    make_material('SilkTrim', '#d5b24c', rough=0.32, metal=0.45)
    make_material('Leather', '#2b170f', rough=0.5, coat=0.15)
    make_material('Brass', '#c7a34c', rough=0.25, metal=0.85)
    make_material('Skin', '#c58f70', rough=0.5)
    make_material('Breeches', '#f0e9da', rough=0.65)
    make_material('Boots', '#171310', rough=0.34, coat=0.3)
    make_material('Goggle', '#0b1620', rough=0.1, metal=0.25, coat=0.55)
    # Studio-only materials (not exported with the GLB because they are unused there).
    make_material('Glass', '#8fe6d2', rough=0.04, coat=0.7, coat_rough=0.02, transmission=0.95, ior=1.46,
                  volume_absorption='#2f9f82', volume_density=0.2)
    make_material('GlassClear', '#e2fbf4', rough=0.02, coat=0.85, coat_rough=0.015, transmission=0.97, ior=1.45)
    make_material('BrassStudio', '#d8b25a', rough=0.2, metal=1.0, coat=0.2)
    make_material('Abyss', '#071713', rough=0.3, metal=0.4, coat=0.5)
    make_material('EmeraldGlow', '#27d9a0', rough=0.12, coat=0.7, emission='#27d9a0', emission_strength=3.0)
    make_material('GoldGlow', '#ffd67a', rough=0.12, coat=0.7, emission='#ffd67a', emission_strength=2.4)
    make_material('BurgundyGlow', '#b7334a', rough=0.16, coat=0.6, emission='#b7334a', emission_strength=1.8)


def add_empty(name, world, parent=None):
    obj = bpy.data.objects.new(name, None)
    SCENE.collection.objects.link(obj)
    world = Vector(world)
    if parent:
        obj.parent = OBJS[parent]
        obj.location = world - PIVOTS[parent]
    else:
        obj.location = world
    OBJS[name] = obj
    PIVOTS[name] = world
    return obj


def mesh_object(name, verts, faces, material, parent, origin, smooth=True, subsurf=0):
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata([tuple(Vector(v) - Vector(origin)) for v in verts], [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    if smooth and len(mesh.polygons):
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    SCENE.collection.objects.link(obj)
    if material:
        mesh.materials.append(MATS[material] if isinstance(material, str) else material)
    obj.parent = OBJS[parent]
    obj.location = Vector(origin) - PIVOTS[parent]
    if subsurf:
        mod = obj.modifiers.new('Subsurf', 'SUBSURF')
        mod.levels = subsurf
        mod.render_levels = subsurf
    OBJS[name] = obj
    return obj


def loft_verts(rings, segments=10, caps=True):
    """rings: [(center(x,y,z), ry, rz), ...]. Returns verts, faces."""
    centers = [Vector(r[0]) for r in rings]
    verts = []
    for i, (c, ry, rz) in enumerate(rings):
        c = Vector(c)
        a = centers[max(0, i - 1)]
        b = centers[min(len(centers) - 1, i + 1)]
        t = (b - a)
        if t.length < 1e-6:
            t = Vector((1, 0, 0))
        t.normalize()
        # Section plane always contains the lateral Y axis; normal lives in XZ.
        n = Vector((-t.z, 0.0, t.x))
        if n.length < 1e-6:
            n = Vector((0, 0, 1))
        n.normalize()
        side = Vector((0, 1, 0))
        for j in range(segments):
            ang = 2 * math.pi * j / segments
            verts.append(c + side * (math.cos(ang) * ry) + n * (math.sin(ang) * rz))
    faces = []
    for i in range(len(rings) - 1):
        for j in range(segments):
            a = i * segments + j
            b = i * segments + (j + 1) % segments
            c = (i + 1) * segments + (j + 1) % segments
            d = (i + 1) * segments + j
            faces.append((a, b, c, d))
    if caps:
        c0 = len(verts)
        verts.append(centers[0])
        c1 = len(verts)
        verts.append(centers[-1])
        for j in range(segments):
            faces.append((c0, (j + 1) % segments, j))
        base = (len(rings) - 1) * segments
        for j in range(segments):
            faces.append((c1, base + j, base + (j + 1) % segments))
    return verts, faces


def add_loft(name, rings, material, parent, origin, segments=10, subsurf=1, caps=True):
    verts, faces = loft_verts(rings, segments, caps)
    return mesh_object(name, verts, faces, material, parent, origin, subsurf=subsurf)


def add_ellipsoid(name, center, scale, material, parent, origin, rot=(0, 0, 0), segments=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    scale_m = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    transform = Matrix.Translation(Vector(center)) @ rot_m @ scale_m
    bmesh.ops.transform(bm, matrix=transform, verts=bm.verts)
    verts = [v.co.copy() for v in bm.verts]
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return mesh_object(name, verts, faces, material, parent, origin, subsurf=0)


def add_only_one(primitive, name, material, parent, origin, loc, scale, rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    if primitive == 'cube':
        bmesh.ops.create_cube(bm, size=1.0)
    elif primitive == 'cylinder':
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=1.0, radius2=1.0, depth=1.0)
    else:
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=9, radius=1.0)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bevel, segments=2, affect='EDGES')
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    scale_m = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    transform = Matrix.Translation(Vector(loc)) @ rot_m @ scale_m
    bmesh.ops.transform(bm, matrix=transform, verts=bm.verts)
    verts = [v.co.copy() for v in bm.verts]
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return mesh_object(name, verts, faces, material, parent, origin)


def build_horse():
    add_empty('Root', (0, 0, 0))
    add_empty('BodyPivot', (0, 0, 1.15), 'Root')

    # Torso — lofted barrel, withers, chest and quarters.
    torso_rings = [
        ((-1.03, 0, 1.40), 0.19, 0.25),
        ((-0.95, 0, 1.39), 0.33, 0.40),
        ((-0.80, 0, 1.35), 0.40, 0.48),
        ((-0.54, 0, 1.31), 0.385, 0.455),
        ((-0.22, 0, 1.29), 0.385, 0.44),
        ((0.10, 0, 1.30), 0.395, 0.455),
        ((0.40, 0, 1.32), 0.37, 0.465),
        ((0.66, 0, 1.35), 0.325, 0.45),
        ((0.86, 0, 1.40), 0.27, 0.385),
        ((1.00, 0, 1.47), 0.18, 0.27),
    ]
    add_loft('Body', torso_rings, 'Coat', 'BodyPivot', (0, 0, 1.15), segments=14, subsurf=1)

    # Neck and head pivots.
    add_empty('Neck', (0.70, 0, 1.46), 'BodyPivot')
    neck_rings = [
        ((0.66, 0, 1.40), 0.28, 0.37),
        ((0.78, 0, 1.60), 0.255, 0.335),
        ((0.92, 0, 1.80), 0.22, 0.295),
        ((1.05, 0, 1.98), 0.185, 0.245),
        ((1.17, 0, 2.12), 0.155, 0.20),
    ]
    add_loft('NeckMesh', neck_rings, 'Coat', 'Neck', (0.70, 0, 1.46), segments=12, subsurf=1)

    add_empty('Head', (1.14, 0, 2.08), 'Neck')
    head_rings = [
        ((1.13, 0, 2.14), 0.145, 0.17),
        ((1.24, 0, 2.09), 0.16, 0.195),
        ((1.34, 0, 1.995), 0.145, 0.17),
        ((1.44, 0, 1.875), 0.12, 0.14),
        ((1.55, 0, 1.75), 0.10, 0.11),
        ((1.64, 0, 1.665), 0.092, 0.098),
        ((1.70, 0, 1.625), 0.074, 0.078),
    ]
    add_loft('HeadMesh', head_rings, 'Coat', 'Head', (1.14, 0, 2.08), segments=12, subsurf=1)
    add_ellipsoid('Muzzle', (1.70, 0, 1.625), (0.078, 0.073, 0.07), 'Muzzle', 'Head', (1.14, 0, 2.08), segments=12, rings=8)
    for side in (-1, 1):
        # ears
        ear_rings = [
            ((1.165, side * 0.085, 2.21), 0.055, 0.06),
            ((1.13, side * 0.105, 2.31), 0.038, 0.043),
            ((1.085, side * 0.12, 2.42), 0.008, 0.012),
        ]
        add_loft('Ear' + ('L' if side > 0 else 'R'), ear_rings, 'Coat', 'Head', (1.14, 0, 2.08), segments=8, subsurf=1)
        add_ellipsoid('Eye' + ('L' if side > 0 else 'R'), (1.365, side * 0.146, 2.015), (0.036, 0.028, 0.034), 'Eye', 'Head', (1.14, 0, 2.08), segments=10, rings=6)
        add_ellipsoid('Nostril' + ('L' if side > 0 else 'R'), (1.725, side * 0.055, 1.635), (0.022, 0.018, 0.018), 'Muzzle', 'Head', (1.14, 0, 2.08), segments=8, rings=5)
        # browband and noseband
    add_loft('Browband', [
        ((1.20, 0, 2.07), 0.166, 0.194),
        ((1.235, 0, 2.045), 0.166, 0.194),
    ], 'Leather', 'Head', (1.14, 0, 2.08), segments=12, subsurf=0, caps=False)
    add_loft('Noseband', [
        ((1.545, 0, 1.755), 0.114, 0.125),
        ((1.575, 0, 1.728), 0.114, 0.125),
    ], 'Leather', 'Head', (1.14, 0, 2.08), segments=12, subsurf=0, caps=False)

    # Flowing mane along the crest and a forelock.
    crest = [
        ((0.70, 0, 1.80), 0.0),
        ((0.82, 0, 1.95), 0.0),
        ((0.95, 0, 2.10), 0.0),
        ((1.06, 0, 2.22), 0.0),
        ((1.15, 0, 2.29), 0.0),
    ]
    for i, (pos, _) in enumerate(crest):
        px, _, pz = pos
        add_ellipsoid('Mane%d' % i, (px - 0.02, 0, pz), (0.135, 0.036, 0.055),
                      'Mane', 'Neck', (0.70, 0, 1.46), rot=(0, -0.72 - i * 0.04, 0), segments=10, rings=6)
    for i, side in enumerate((-1, 1)):
        add_ellipsoid('Forelock%d' % i, (1.29, side * 0.025, 2.19), (0.105, 0.035, 0.055),
                      'Mane', 'Head', (1.14, 0, 2.08), rot=(0, 0.95, 0), segments=10, rings=6)

    # Tail with three strands.
    add_empty('Tail', (-0.99, 0, 1.61), 'BodyPivot')
    tail_specs = [
        [((-1.00, 0.00, 1.62), 0.065, 0.065), ((-1.26, 0.00, 1.52), 0.06, 0.06), ((-1.49, 0.03, 1.28), 0.05, 0.05), ((-1.62, 0.05, 0.94), 0.035, 0.045), ((-1.67, 0.06, 0.63), 0.012, 0.02)],
        [((-1.00, 0.05, 1.60), 0.045, 0.055), ((-1.25, 0.09, 1.47), 0.045, 0.05), ((-1.46, 0.12, 1.21), 0.038, 0.042), ((-1.57, 0.14, 0.89), 0.025, 0.035), ((-1.60, 0.15, 0.66), 0.009, 0.015)],
        [((-1.00, -0.05, 1.60), 0.045, 0.055), ((-1.24, -0.09, 1.49), 0.045, 0.05), ((-1.44, -0.11, 1.24), 0.038, 0.042), ((-1.55, -0.12, 0.92), 0.025, 0.035), ((-1.59, -0.13, 0.68), 0.009, 0.015)],
    ]
    for i, rings in enumerate(tail_specs):
        add_loft('TailStrand%d' % i, rings, 'Mane', 'Tail', (-0.99, 0, 1.61), segments=8, subsurf=1)

    # Saddle cloth, saddle and girth.
    add_only_one('cube', 'NumnahTrimTop', 'SilkTrim', 'BodyPivot', (0, 0, 1.15), (0.03, 0, 1.772), (0.82, 0.86, 0.055), bevel=0.035)
    add_only_one('cube', 'NumnahTop', 'Silk', 'BodyPivot', (0, 0, 1.15), (0.03, 0, 1.788), (0.74, 0.78, 0.055), bevel=0.035)
    for side in (-1, 1):
        add_only_one('cube', 'NumnahTrimSide' + str(side), 'SilkTrim', 'BodyPivot', (0, 0, 1.15),
                     (0.03, side * 0.405, 1.62), (0.74, 0.04, 0.35), rot=(side * 0.06, 0, 0), bevel=0.025)
        add_only_one('cube', 'NumnahSide' + str(side), 'Silk', 'BodyPivot', (0, 0, 1.15),
                     (0.03, side * 0.43, 1.62), (0.68, 0.04, 0.30), rot=(side * 0.06, 0, 0), bevel=0.025)
    add_only_one('cube', 'SaddleSeat', 'Leather', 'BodyPivot', (0, 0, 1.15), (0.03, 0, 1.84), (0.50, 0.36, 0.105), bevel=0.045)
    add_only_one('cube', 'SaddleCantle', 'Leather', 'BodyPivot', (0, 0, 1.15), (-0.21, 0, 1.885), (0.09, 0.36, 0.12), bevel=0.035)
    add_only_one('cube', 'SaddlePommel', 'Leather', 'BodyPivot', (0, 0, 1.15), (0.27, 0, 1.88), (0.10, 0.30, 0.10), bevel=0.035)
    add_only_one('cube', 'Girth', 'Leather', 'BodyPivot', (0, 0, 1.15), (0.02, 0, 1.31), (0.11, 0.86, 0.86), bevel=0.02)

    # Legs: upper leg -> knee empty -> lower leg + hoof.
    leg_defs = [
        ('LegFL', (0.60, 0.245, 1.22), (0.60, 0.245, 0.72), 'front'),
        ('LegFR', (0.60, -0.245, 1.22), (0.60, -0.245, 0.72), 'front'),
        ('LegHL', (-0.70, 0.255, 1.30), (-0.95, 0.255, 0.80), 'hind'),
        ('LegHR', (-0.70, -0.255, 1.30), (-0.95, -0.255, 0.80), 'hind'),
    ]
    for name, hip, knee, kind in leg_defs:
        add_empty(name, hip, 'BodyPivot')
        if kind == 'front':
            upper = [
                ((hip[0], hip[1], hip[2] + 0.02), 0.14, 0.21),
                ((hip[0] + 0.01, hip[1], hip[2] - 0.12), 0.125, 0.175),
                ((hip[0], hip[1], hip[2] - 0.27), 0.10, 0.135),
                ((knee[0] - 0.005, hip[1], knee[2] + 0.08), 0.08, 0.105),
                ((knee[0], hip[1], knee[2]), 0.07, 0.085),
            ]
            lower = [
                ((knee[0], hip[1], knee[2] - 0.005), 0.067, 0.08),
                ((knee[0], hip[1], knee[2] - 0.16), 0.052, 0.062),
                ((knee[0], hip[1], knee[2] - 0.32), 0.049, 0.058),
                ((knee[0], hip[1], knee[2] - 0.46), 0.056, 0.067),
                ((knee[0] + 0.01, hip[1], knee[2] - 0.56), 0.045, 0.055),
            ]
            hoof_center = (knee[0] + 0.01, hip[1])
        else:
            upper = [
                ((hip[0], hip[1], hip[2] + 0.02), 0.16, 0.23),
                ((hip[0] - 0.06, hip[1], hip[2] - 0.12), 0.15, 0.22),
                ((hip[0] - 0.15, hip[1], hip[2] - 0.28), 0.115, 0.16),
                ((knee[0] + 0.02, hip[1], knee[2] + 0.08), 0.082, 0.11),
                ((knee[0], hip[1], knee[2]), 0.07, 0.09),
            ]
            lower = [
                ((knee[0], hip[1], knee[2] - 0.005), 0.068, 0.082),
                ((knee[0] + 0.02, hip[1], knee[2] - 0.18), 0.052, 0.063),
                ((knee[0] + 0.04, hip[1], knee[2] - 0.35), 0.048, 0.057),
                ((knee[0] + 0.06, hip[1], knee[2] - 0.50), 0.055, 0.067),
                ((knee[0] + 0.06, hip[1], knee[2] - 0.63), 0.045, 0.055),
            ]
            hoof_center = (knee[0] + 0.06, hip[1])
        add_loft(name + '_Upper', upper, 'Coat', name, hip, segments=10, subsurf=1)
        knee_name = name + '_Knee'
        add_empty(knee_name, knee, name)
        add_loft(name + '_Lower', lower, 'Coat', knee_name, knee, segments=10, subsurf=1)
        hz = hoof_center[1]
        # hoof bottom is always on the ground
        hoof_z = (knee[2] - (0.56 if kind == 'front' else 0.63))
        add_loft(name + '_Hoof', [
            ((hoof_center[0], hz, hoof_z + 0.01), 0.064, 0.07),
            ((hoof_center[0] + 0.015, hz, 0.045), 0.081, 0.086),
            ((hoof_center[0] + 0.02, hz, 0.005), 0.086, 0.092),
        ], 'Hoof', knee_name, knee, segments=10, subsurf=1)

    # Reins from bit to the jockey's hands.
    for side in (-1, 1):
        add_loft('Rein' + ('L' if side > 0 else 'R'), [
            ((1.59, side * 0.08, 1.72), 0.014, 0.014),
            ((1.33, side * 0.14, 1.84), 0.014, 0.014),
            ((1.03, side * 0.14, 1.97), 0.014, 0.014),
            ((0.74, side * 0.115, 2.08), 0.015, 0.015),
        ], 'Leather', 'BodyPivot', (0, 0, 1.15), segments=6, subsurf=1)

    build_jockey()


def build_jockey():
    add_empty('Jockey', (0.02, 0, 1.92), 'BodyPivot')
    j = (0.02, 0, 1.92)
    # Hips and torso in silks.
    add_ellipsoid('JockeyHips', (0.03, 0, 1.97), (0.16, 0.175, 0.13), 'Breeches', 'Jockey', j, segments=12, rings=8)
    add_loft('JockeyTorso', [
        ((0.01, 0, 2.00), 0.14, 0.155),
        ((0.12, 0, 2.09), 0.155, 0.165),
        ((0.25, 0, 2.185), 0.16, 0.15),
        ((0.37, 0, 2.245), 0.125, 0.12),
    ], 'Silk', 'Jockey', j, segments=12, subsurf=1)
    add_loft('JockeySash', [
        ((0.205, 0, 2.145), 0.167, 0.156),
        ((0.242, 0, 2.175), 0.162, 0.151),
    ], 'SilkTrim', 'Jockey', j, segments=12, subsurf=0, caps=False)
    # Neck, head, helmet, goggles.
    add_loft('JockeyNeck', [
        ((0.37, 0, 2.25), 0.06, 0.06),
        ((0.44, 0, 2.32), 0.055, 0.055),
    ], 'Skin', 'Jockey', j, segments=8, subsurf=0)
    add_ellipsoid('JockeyHead', (0.49, 0, 2.365), (0.11, 0.103, 0.12), 'Skin', 'Jockey', j, segments=14, rings=10)
    add_ellipsoid('JockeyHelmet', (0.475, 0, 2.445), (0.135, 0.126, 0.112), 'Silk', 'Jockey', j, segments=14, rings=10)
    add_ellipsoid('JockeyPeak', (0.595, 0, 2.405), (0.105, 0.115, 0.018), 'SilkTrim', 'Jockey', j, rot=(0, 0.12, 0), segments=12, rings=6)
    add_ellipsoid('HelmetStripe', (0.475, 0, 2.502), (0.032, 0.132, 0.105), 'SilkTrim', 'Jockey', j, segments=12, rings=8)
    for side in (-1, 1):
        add_ellipsoid('Goggle' + ('L' if side > 0 else 'R'), (0.584, side * 0.048, 2.37), (0.02, 0.034, 0.028), 'Goggle', 'Jockey', j, segments=10, rings=6)
        # arms: shoulder -> elbow -> hand
        sh = (0.39, side * 0.16, 2.21)
        el = (0.55, side * 0.21, 2.19)
        ha = (0.73, side * 0.115, 2.08)
        add_loft('JockeyArm' + ('L' if side > 0 else 'R'), [
            (sh, 0.058, 0.058),
            (el, 0.052, 0.052),
            (ha, 0.04, 0.04),
        ], 'Silk', 'Jockey', j, segments=8, subsurf=1)
        add_ellipsoid('Glove' + ('L' if side > 0 else 'R'), ha, (0.048, 0.042, 0.046), 'Boots', 'Jockey', j, segments=10, rings=6)
        # thighs, breeches and tall boots
        hip = (0.02, side * 0.155, 1.965)
        knee = (0.36, side * 0.26, 1.995)
        ankle = (0.29, side * 0.30, 1.56)
        add_loft('JockeyThigh' + ('L' if side > 0 else 'R'), [
            (hip, 0.085, 0.08),
            ((hip[0] + 0.17, hip[1] + side * 0.055, hip[2] + 0.02), 0.078, 0.073),
            (knee, 0.065, 0.062),
        ], 'Breeches', 'Jockey', j, segments=10, subsurf=1)
        add_loft('JockeyBoot' + ('L' if side > 0 else 'R'), [
            (knee, 0.066, 0.062),
            ((0.33, side * 0.285, 1.76), 0.055, 0.052),
            (ankle, 0.048, 0.046),
        ], 'Boots', 'Jockey', j, segments=10, subsurf=1)
        add_ellipsoid('JockeyFoot' + ('L' if side > 0 else 'R'), (0.35, side * 0.30, 1.54), (0.125, 0.058, 0.052), 'Boots', 'Jockey', j, rot=(0, 0.16, 0), segments=10, rings=6)
        # stirrup leather and iron
        add_loft('StirrupLeather' + ('L' if side > 0 else 'R'), [
            ((0.08, side * 0.335, 1.81), 0.013, 0.014),
            ((0.39, side * 0.345, 1.55), 0.013, 0.014),
        ], 'Leather', 'Jockey', j, segments=6, subsurf=0)
        add_only_one('cube', 'StirrupIron' + ('L' if side > 0 else 'R'), 'Brass', 'Jockey', j,
                     (0.42, side * 0.345, 1.535), (0.10, 0.025, 0.035), bevel=0.012)
    # Whip in the right hand.
    add_loft('Whip', [
        ((0.73, -0.12, 2.08), 0.016, 0.016),
        ((0.94, -0.17, 2.14), 0.009, 0.009),
        ((1.12, -0.20, 2.12), 0.004, 0.004),
    ], 'Leather', 'Jockey', j, segments=6, subsurf=1)


def export_glb():
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')

    def select_tree(obj):
        obj.select_set(True)
        for child in obj.children:
            select_tree(child)

    root = OBJS.get('Root')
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



# ------------------------------------------------------------------ render setup

REST = {}
STUDIO_OBJS = {}
GROUPS = {}
TOKENS = {}
CAM = None
TARGET = None


def setup_render(samples):
    sc = SCENE
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05 if QUICK else 0.03
    sc.cycles.max_bounces = 8
    sc.cycles.transmission_bounces = 8
    sc.cycles.glossy_bounces = 5
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 10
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
    sc.view_settings.exposure = 0.1
    return sc


def make_world():
    world = bpy.data.worlds.new('DerbyWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.006, 0.02, 0.018, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    SCENE.world = world


def make_studio_materials():
    return MATS


def _register(obj, name, group=None, smooth=True):
    obj.name = name
    if smooth:
        try:
            for poly in obj.data.polygons:
                poly.use_smooth = True
        except Exception:
            pass
    STUDIO_OBJS[name] = obj
    if group:
        GROUPS.setdefault(group, []).append(obj)
    return obj


def _material(obj, mat):
    if mat is not None:
        obj.data.materials.append(MATS[mat] if isinstance(mat, str) else mat)


def studio_cyl(name, radius, depth, loc, mat, group, rot=(0, 0, 0), verts=64, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    _material(obj, mat)
    if bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
    return _register(obj, name, group)


def studio_sphere(name, radius, loc, mat, group, scale=None, seg=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    if scale:
        obj.scale = scale
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    _material(obj, mat)
    return _register(obj, name, group)


def studio_torus(name, major, minor, loc, mat, group, rot=(0, 0, 0), major_segments=64, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rot)
    obj = bpy.context.active_object
    _material(obj, mat)
    return _register(obj, name, group)


def studio_cone(name, r1, r2, depth, loc, mat, group, rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    _material(obj, mat)
    return _register(obj, name, group)


def studio_box(name, dims, loc, mat, group, radius=0.05, rot=(0, 0, 0), segments=4):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.dimensions = dims
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    _material(obj, mat)
    if radius > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = radius
        mod.segments = segments
    return _register(obj, name, group)


def studio_arc(name, center, R, r, a0, a1, mat, group, seg=96, tube_seg=14):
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
    _material(obj, mat)
    return _register(obj, name, group)


def build_backdrop(group='backdrop'):
    m = bpy.data.materials.new('DerbyBackdrop')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.004, 0.014, 0.012, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.002, 0.01, 0.008, 1.0)
        e1 = ramp.color_ramp.elements.new(0.36)
        e1.color = (0.008, 0.058, 0.042, 1.0)
        e2 = ramp.color_ramp.elements.new(0.66)
        e2.color = (0.016, 0.055, 0.09, 1.0)
        e3 = ramp.color_ramp.elements.new(0.86)
        e3.color = (0.07, 0.05, 0.035, 1.0)
        e4 = ramp.color_ramp.elements.new(1.0)
        e4.color = (0.13, 0.085, 0.028, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.8
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 3.4, 1.4), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.scale = (34, 26, 1)
    bpy.ops.object.select_all(action='DESELECT')
    plane.select_set(True)
    bpy.context.view_layer.objects.active = plane
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    plane.data.materials.append(m)
    return _register(plane, 'Backdrop', group, smooth=False)


def setup_studio_scene():
    global CAM, TARGET
    make_world()
    target = bpy.data.objects.new('StudioTarget', None)
    SCENE.collection.objects.link(target)
    target.location = (0, 0, 1.5)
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

    area('KeyWarm', (3.9, -5.4, 5.8), 760, (1.0, 0.88, 0.7), 4.4)
    area('FillEmerald', (-4.9, -4.3, 2.7), 420, (0.35, 0.9, 0.76), 4.2)
    area('RimGold', (-2.2, 3.6, 4.8), 980, (1.0, 0.78, 0.42), 3.2)
    area('RimBurgundy', (4.6, 2.8, 2.2), 520, (1.0, 0.42, 0.48), 3.0)
    area('FrontSoft', (0, -6.6, 2.2), 130, (0.9, 0.97, 1.0), 5.0)

    # Studio set pieces.
    studio_cyl('PlinthGlass', 1.62, 0.16, (0.1, 0, -0.08), 'Glass', 'stage', verts=72, bevel=0.035)
    studio_cyl('PlinthCore', 1.38, 0.02, (0.1, 0, -0.012), 'Abyss', 'stage', verts=64)
    studio_torus('PlinthRing', 1.57, 0.032, (0.1, 0, 0.02), 'BrassStudio', 'stage', major_segments=72, minor_segments=10)
    studio_torus('PlinthGlow', 1.36, 0.012, (0.1, 0, 0.026), 'EmeraldGlow', 'stage', major_segments=64, minor_segments=8)

    # Royal horseshoe halo with crown and gems.
    hc = (0.05, 0.82, 1.55)
    studio_arc('HaloHorseshoe', hc, 1.62, 0.055, -48, 228, 'BrassStudio', 'halo', seg=96, tube_seg=12)
    for i, ang in enumerate((-48, 228)):
        a = math.radians(ang)
        studio_sphere('HaloGem%d' % i, 0.105, (hc[0] + math.cos(a) * 1.62, hc[1], hc[2] + math.sin(a) * 1.62),
                      'EmeraldGlow', 'halo', seg=24, rings=12)
    studio_torus('CrownBand', 0.3, 0.055, (hc[0], hc[1], 3.3), 'BrassStudio', 'halo', major_segments=48, minor_segments=10)
    for i in range(5):
        a = 2 * math.pi * i / 5
        px = hc[0] + math.cos(a) * 0.25
        py = hc[1] + math.sin(a) * 0.25 * 0.35
        studio_cone('CrownSpike%d' % i, 0.085, 0.012, 0.42, (px, py, 3.56), 'BrassStudio', 'halo', verts=24)
        studio_sphere('CrownJewel%d' % i, 0.05, (px, py, 3.79), 'GoldGlow' if i % 2 == 0 else 'EmeraldGlow', 'halo', seg=16, rings=8)

    # Floating glass cards.
    cards = [
        ('CardA', (0.72, 0.08, 0.5), (2.28, 0.65, 2.72), (0.08, 0.18, -0.35), 'EmeraldGlow'),
        ('CardB', (0.66, 0.08, 0.44), (-2.2, 0.55, 2.38), (-0.08, -0.2, 0.32), 'GoldGlow'),
        ('CardC', (0.6, 0.08, 0.4), (2.1, 1.0, 0.98), (0.12, 0.22, -0.18), 'BurgundyGlow'),
    ]
    for name, dims, loc, rot, gem in cards:
        studio_box(name, dims, loc, 'Glass', 'cards', radius=0.08, rot=rot, segments=4)
        studio_sphere(name + 'DotA', 0.075, (loc[0] - 0.17, loc[1] - 0.06, loc[2] - 0.02), gem, 'cards', seg=20, rings=10)
        studio_sphere(name + 'DotB', 0.05, (loc[0] + 0.04, loc[1] - 0.06, loc[2] + 0.03), 'GoldGlow', 'cards', seg=16, rings=8)

    build_backdrop()
    build_emblem()


def build_emblem():
    c = (0.0, 0.0, 1.5)
    studio_arc('EmblemShoe', c, 1.55, 0.16, -52, 232, 'BrassStudio', 'emblem', seg=96, tube_seg=20)
    for i, ang in enumerate((-52, 232)):
        a = math.radians(ang)
        studio_sphere('EmblemGem%d' % i, 0.19, (math.cos(a) * 1.55, 0.0, 1.5 + math.sin(a) * 1.55),
                      'EmeraldGlow', 'emblem', seg=28, rings=14)
    studio_sphere('EmblemCentre', 0.34, (0.0, -0.1, 1.46), 'EmeraldGlow', 'emblem', seg=32, rings=16)
    studio_torus('EmblemCentreRing', 0.34, 0.045, (0.0, -0.06, 1.46), 'BrassStudio', 'emblem',
                 rot=(math.radians(90), 0, 0), major_segments=64, minor_segments=10)
    studio_torus('EmblemCrownBand', 0.5, 0.085, (0.0, 0.0, 3.12), 'BrassStudio', 'emblem', major_segments=64, minor_segments=12)
    studio_torus('EmblemCrownBase', 0.5, 0.045, (0.0, 0.0, 2.98), 'GoldGlow', 'emblem', major_segments=64, minor_segments=10)
    for i in range(5):
        a = 2 * math.pi * i / 5
        px = math.cos(a) * 0.43
        py = math.sin(a) * 0.1
        studio_cone('EmblemSpike%d' % i, 0.16, 0.02, 0.62, (px, py, 3.55), 'BrassStudio', 'emblem', verts=28)
        studio_sphere('EmblemTip%d' % i, 0.085, (px, py, 3.9), 'GoldGlow' if i % 2 == 0 else 'EmeraldGlow', 'emblem', seg=18, rings=10)


def build_tokens():
    kinds = ('win', 'place', 'eachway', 'forecast')
    for kind in kinds:
        TOKENS[kind] = []
        prefix = 'Token_' + kind + '_'
        group = None

        def add(obj):
            TOKENS[kind].append(obj)
            return obj

        disc = studio_cyl(prefix + 'Disc', 0.8, 0.11, (0, 0, 0), 'Glass', group, rot=(math.radians(90), 0, 0), verts=72, bevel=0.03)
        add(disc)
        ring = studio_torus(prefix + 'Ring', 0.76, 0.035, (0, -0.02, 0), 'BrassStudio', group,
                            rot=(math.radians(90), 0, 0), major_segments=72, minor_segments=10)
        add(ring)
        if kind == 'win':
            add(studio_box(prefix + 'Band', (0.66, 0.12, 0.17), (0, -0.1, -0.12), 'BrassStudio', group, radius=0.04))
            for i, x in enumerate((-0.24, 0.0, 0.24)):
                add(studio_cone(prefix + 'Spike%d' % i, 0.11, 0.015, 0.3, (x, -0.1, 0.08), 'BrassStudio', group, verts=24))
                add(studio_sphere(prefix + 'Tip%d' % i, 0.05, (x, -0.1, 0.25), 'GoldGlow' if i == 1 else 'EmeraldGlow', group,
                                  seg=16, rings=8))
        elif kind == 'place':
            add(studio_cyl(prefix + 'Medal', 0.31, 0.09, (0, -0.12, 0.06), 'BrassStudio', group,
                           rot=(math.radians(90), 0, 0), verts=48))
            add(studio_torus(prefix + 'MedalRim', 0.31, 0.035, (0, -0.16, 0.06), 'GoldGlow', group,
                             rot=(math.radians(90), 0, 0), major_segments=48, minor_segments=8))
            add(studio_box(prefix + 'RibbonA', (0.16, 0.08, 0.42), (-0.15, -0.08, -0.33), 'BurgundyGlow', group,
                           radius=0.03, rot=(0, 0.35, 0)))
            add(studio_box(prefix + 'RibbonB', (0.16, 0.08, 0.42), (0.15, -0.08, -0.33), 'BurgundyGlow', group,
                           radius=0.03, rot=(0, -0.35, 0)))
        elif kind == 'eachway':
            add(studio_cyl(prefix + 'CoinA', 0.28, 0.09, (-0.19, -0.12, 0.07), 'BrassStudio', group,
                           rot=(math.radians(90), 0, 0), verts=48))
            add(studio_cyl(prefix + 'CoinB', 0.28, 0.09, (0.19, -0.14, -0.07), 'EmeraldGlow', group,
                           rot=(math.radians(90), 0, 0), verts=48))
            add(studio_torus(prefix + 'CoinRingA', 0.28, 0.03, (-0.19, -0.16, 0.07), 'GoldGlow', group,
                             rot=(math.radians(90), 0, 0), major_segments=48, minor_segments=8))
        else:
            add(studio_torus(prefix + 'LinkA', 0.25, 0.06, (-0.16, -0.12, 0.06), 'BrassStudio', group,
                             rot=(math.radians(90), 0, 0), major_segments=48, minor_segments=10))
            add(studio_torus(prefix + 'LinkB', 0.25, 0.06, (0.16, -0.14, -0.06), 'EmeraldGlow', group,
                             rot=(math.radians(90), 0, 0), major_segments=48, minor_segments=10))


def horse_objects():
    out = []

    def walk(ob):
        out.append(ob)
        for child in ob.children:
            walk(child)

    root = OBJS.get('Root')
    if root:
        walk(root)
    return out


def set_visibility(groups=(), horse=False, tokens=()):
    wanted = set(groups)
    for g, objs in GROUPS.items():
        for ob in objs:
            ob.hide_render = g not in wanted
    for kind, objs in TOKENS.items():
        for ob in objs:
            ob.hide_render = kind not in tokens
    for ob in horse_objects():
        ob.hide_render = not horse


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


# ------------------------------------------------------------------ poses

def set_rotation(name, x=0.0, y=0.0, z=0.0):
    ob = OBJS.get(name)
    if ob:
        ob.rotation_euler = (x, y, z)


def reset_pose():
    for name in ('Root', 'BodyPivot', 'Neck', 'Head', 'Tail', 'Jockey',
                 'LegFL', 'LegFL_Knee', 'LegFR', 'LegFR_Knee', 'LegHL', 'LegHL_Knee', 'LegHR', 'LegHR_Knee'):
        ob = OBJS.get(name)
        if not ob:
            continue
        ob.rotation_euler = (0.0, 0.0, 0.0)
        if name in REST:
            ob.location = REST[name].copy()


def apply_pose(kind='gallop'):
    reset_pose()
    if kind == 'standing':
        set_rotation('Neck', y=-0.04)
        set_rotation('Head', y=0.05)
        set_rotation('Tail', y=0.05, z=0.06)
        return
    if kind == 'gallop':
        # In Blender +Y rotation swings a hanging leg backwards (-X); negative = forward.
        set_rotation('LegFL', y=-0.62)
        set_rotation('LegFL_Knee', y=0.95)
        set_rotation('LegFR', y=0.32)
        set_rotation('LegFR_Knee', y=0.45)
        set_rotation('LegHL', y=-0.42)
        set_rotation('LegHL_Knee', y=0.85)
        set_rotation('LegHR', y=0.52)
        set_rotation('LegHR_Knee', y=-0.28)
        set_rotation('BodyPivot', y=-0.025)
        set_rotation('Neck', y=-0.10)
        set_rotation('Head', y=0.13)
        set_rotation('Tail', y=-0.32, z=0.12)
        ob = OBJS.get('BodyPivot')
        if ob and 'BodyPivot' in REST:
            ob.location = REST['BodyPivot'] + Vector((0.0, 0.0, 0.02))
        return
    if kind == 'verdict':
        set_rotation('Neck', y=-0.14)
        set_rotation('Head', y=-0.10)
        set_rotation('Tail', y=0.10, z=0.10)
        set_rotation('LegFL', y=-0.18)
        set_rotation('LegFL_Knee', y=0.20)
        return


# ------------------------------------------------------------------ renders

def render_hero():
    set_visibility(('stage', 'halo', 'cards', 'backdrop'), horse=True)
    apply_pose('gallop')
    OBJS['Root'].rotation_euler = (0, 0, math.radians(-14))
    set_camera((4.4, -10.2, 3.55), (-0.85, 0, 1.75), 46)
    png = os.path.join(PNG_DIR, 'hero.png')
    render_png(png, HERO_W, HERO_H, transparent=False)
    convert_webp(png, os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)


def render_states():
    states = [
        ('idle', 'standing', ('stage', 'halo', 'cards'), (3.9, -8.8, 3.05), (-0.1, 0, 1.55), 56,
         math.radians(-15), (0.006, 0.025, 0.02)),
        ('racing', 'gallop', ('stage',), (2.2, -7.4, 2.0), (0.1, 0, 1.25), 50, 0.0, (0.008, 0.03, 0.024)),
        ('photo', 'gallop', (), (3.2, -4.4, 1.75), (0.75, 0, 1.65), 62, 0.0, (0.01, 0.034, 0.028)),
        ('verdict', 'verdict', ('stage', 'halo', 'cards'), (3.4, -8.0, 2.6), (0.0, 0, 1.5), 56,
         math.radians(-10), (0.012, 0.032, 0.022)),
    ]
    for name, pose, groups, cam, target, lens, root_rz, _ in states:
        set_visibility(groups, horse=True)
        apply_pose(pose)
        OBJS['Root'].rotation_euler = (0, 0, root_rz)
        set_camera(cam, target, lens)
        png = os.path.join(PNG_DIR, 'state-%s.png' % name)
        render_png(png, STATE_W, STATE_H, transparent=True)
        convert_webp(png, os.path.join(ASSETS_DIR, 'state-%s.webp' % name), quality=84, alpha=True)


def render_turntable():
    set_visibility(('stage',), horse=True)
    apply_pose('gallop')
    set_camera((3.3, -8.4, 2.75), (0.08, 0, 1.35), 62)
    old_samples = SCENE.cycles.samples
    SCENE.cycles.samples = 8 if QUICK else 12
    for i in FRAMES:
        OBJS['Root'].rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, 'frame-%02d.png' % i)
        render_png(png, FRAME_W, FRAME_H, transparent=True)
        convert_webp(png, os.path.join(TURNTABLE_DIR, 'derby-%02d.webp' % i), quality=80, alpha=True)
    SCENE.cycles.samples = old_samples


def render_portraits():
    set_visibility((), horse=True)
    apply_pose('standing')
    OBJS['Root'].rotation_euler = (0, 0, math.radians(-8))
    set_camera((3.2, -5.2, 2.45), (0.85, 0, 1.85), 58)
    set_material_color('Silk', '#1c4a36')
    set_material_color('SilkTrim', '#d5b24c')
    variants = [
        ('bay', '#5b3320', '#1b1411'),
        ('chestnut', '#8a4c2b', '#c59a62'),
        ('black', '#1d1b1f', '#0c0b0e'),
        ('grey', '#b7bac2', '#7a7d86'),
    ]
    for name, coat, mane in variants:
        set_material_color('Coat', coat)
        set_material_color('Mane', mane)
        png = os.path.join(PNG_DIR, 'portrait-%s.png' % name)
        render_png(png, PORTRAIT_SIZE, PORTRAIT_SIZE, transparent=True)
        convert_webp(png, os.path.join(PORTRAIT_DIR, 'portrait-%s.webp' % name), quality=86, alpha=True)


def render_emblem():
    set_visibility(('emblem',), horse=False)
    set_camera((0.0, -11.2, 2.02), (0.0, 0.0, 2.02), 60)
    out = os.path.join(ASSETS_DIR, 'icon-source.png')
    render_png(out, ICON_W, ICON_H, transparent=True)
    print('ICON SOURCE', out)


def render_tokens():
    old_samples = SCENE.cycles.samples
    SCENE.cycles.samples = 6 if QUICK else 10
    set_camera((0.0, -4.6, 0.12), (0.0, 0.0, 0.0), 85)
    for kind in ('win', 'place', 'eachway', 'forecast'):
        set_visibility((), horse=False, tokens=(kind,))
        png = os.path.join(PNG_DIR, 'bet-%s.png' % kind)
        render_png(png, TOKEN_SIZE, TOKEN_SIZE, transparent=True)
        convert_webp(png, os.path.join(BET_DIR, kind + '.webp'), quality=88, alpha=True)
    SCENE.cycles.samples = old_samples


def main():
    reset_scene()
    setup_materials()
    build_horse()
    for name, ob in OBJS.items():
        REST[name] = ob.location.copy()
    export_glb()

    if NO_RENDER:
        print('DONE glb only')
        return

    setup_render(8 if QUICK else 24)
    setup_studio_scene()
    build_tokens()

    render_hero()
    render_states()
    render_turntable()
    render_portraits()
    render_emblem()
    render_tokens()
    print('DONE', 'quick preview in ' + BASE if QUICK else 'Royal Derby assets written')


if __name__ == '__main__':
    main()
