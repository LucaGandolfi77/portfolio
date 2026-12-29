"""Build The Royal Derby horse and jockey in Blender.

Outputs:
  projects/horse-simulator/models/royal-horse.glb
  projects/horse-simulator/img/horses/portrait-bay.png
  projects/horse-simulator/img/horses/portrait-chestnut.png
  projects/horse-simulator/img/horses/portrait-black.png
  projects/horse-simulator/img/horses/portrait-grey.png

Run headless:
  blender --background --python projects/horse-simulator/blender/build_royal_horse.py

The GLB keeps a small articulated hierarchy (BodyPivot, Neck, Head, Tail,
LegFL/FR/HL/HR + knees, Jockey) and named materials (Coat, Mane, Silk,
SilkTrim, Leather, ...) so the Three.js replay can animate and recolour it.
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
GLB_PATH = os.path.join(ROOT, 'models', 'royal-horse.glb')
PORTRAIT_DIR = os.path.join(ROOT, 'img', 'horses')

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


def make_material(name, color, rough=0.58, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hexrgb(color)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    try:
        bsdf.inputs['Coat Weight'].default_value = coat
    except Exception:
        pass
    MATS[name] = m
    return m


def set_material_color(name, color):
    bsdf = MATS[name].node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hexrgb(color)


def setup_materials():
    make_material('Coat', '#5b3320', rough=0.48, coat=0.25)
    make_material('Mane', '#1b1411', rough=0.62)
    make_material('Muzzle', '#2a1a16', rough=0.55)
    make_material('Eye', '#080707', rough=0.08, coat=0.6)
    make_material('Hoof', '#241a14', rough=0.5)
    make_material('Silk', '#7a1f2b', rough=0.42, coat=0.2)
    make_material('SilkTrim', '#d5b24c', rough=0.36, metal=0.45)
    make_material('Leather', '#2b170f', rough=0.55)
    make_material('Brass', '#c7a34c', rough=0.28, metal=0.85)
    make_material('Skin', '#c58f70', rough=0.55)
    make_material('Breeches', '#f0e9da', rough=0.7)
    make_material('Boots', '#171310', rough=0.38, coat=0.25)
    make_material('Goggle', '#0b1620', rough=0.12, metal=0.25, coat=0.5)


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
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format='GLB',
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_materials='EXPORT',
    )
    print('GLB written:', GLB_PATH)


def aim_camera(camera, location, target, lens=70):
    camera.location = location
    direction = Vector(target) - Vector(location)
    camera.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = lens


def render_portraits():
    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    scene = SCENE
    scene.render.resolution_x = 320
    scene.render.resolution_y = 320
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 82
    for engine in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE', 'BLENDER_WORKBENCH'):
        try:
            scene.render.engine = engine
            break
        except Exception:
            continue
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    world = bpy.data.worlds.new('PortraitWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.03, 0.05, 0.09, 1)
    bg.inputs['Strength'].default_value = 0.55
    scene.world = world

    cam_data = bpy.data.cameras.new('PortraitCam')
    cam = bpy.data.objects.new('PortraitCam', cam_data)
    scene.collection.objects.link(cam)
    aim_camera(cam, (3.35, -4.4, 2.55), (0.08, 0, 1.32), lens=72)
    scene.camera = cam

    def area(name, loc, energy, color, size):
        data = bpy.data.lights.new(name, 'AREA')
        data.energy = energy
        data.color = color
        data.shape = 'DISK'
        data.size = size
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = loc
        direction = Vector((0.15, 0, 1.35)) - Vector(loc)
        obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return obj

    area('Key', (3.6, -3.4, 4.8), 780, (1.0, 0.86, 0.68), 4.0)
    area('Fill', (0.5, -4.5, 3.2), 360, (0.72, 0.84, 1.0), 4.5)
    area('Rim', (-3.0, 2.8, 4.2), 850, (1.0, 0.78, 0.45), 3.2)

    variants = [
        ('bay', '#5b3320', '#1b1411'),
        ('chestnut', '#8a4c2b', '#c59a62'),
        ('black', '#1d1b1f', '#0c0b0e'),
        ('grey', '#b7bac2', '#7a7d86'),
    ]
    set_material_color('Silk', '#1c4a36')
    set_material_color('SilkTrim', '#d5b24c')
    for name, coat, mane in variants:
        set_material_color('Coat', coat)
        set_material_color('Mane', mane)
        path = os.path.join(PORTRAIT_DIR, 'portrait-%s.png' % name)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print('Portrait written:', path)


def main():
    reset_scene()
    setup_materials()
    build_horse()
    export_glb()
    render_portraits()


if __name__ == '__main__':
    main()
