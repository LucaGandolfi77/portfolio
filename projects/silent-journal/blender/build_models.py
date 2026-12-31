#!/usr/bin/env python3
"""Silent Journal 3D — Blender 5.3.1 model generator.

Builds `models/journal.glb`: a floating nocturnal writing desk with an open
glass-bound journal, a magical padlock vault, six hovering entry crystals, a
quill and an ink bottle, plus hero/icon renders.
"""
import math
import os
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
MODEL_PATH = PROJECT / 'models' / 'journal.glb'
RENDERS = HERE / 'renders'


def s2l(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(color, alpha=1.0):
    h = color.lstrip('#')
    return (s2l(int(h[0:2], 16)), s2l(int(h[2:4], 16)), s2l(int(h[4:6], 16)), alpha)


def reset_scene(res_x=1280, res_y=900, samples=26):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    return scene


def make_mat(name, color, metallic=0.0, roughness=0.4, alpha=1.0, emission=None, emission_strength=0.0, coat=0.0):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba(color, alpha)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if coat and 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
    if emission:
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = rgba(emission)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            mat.surface_render_method = 'BLENDED'
        except Exception:
            pass
    mat.use_backface_culling = False
    return mat


def link(obj, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.location = Vector(location)
    return link(obj, parent)


def mat4(loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    m = Matrix.Translation(Vector(loc))
    m = m @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    m = m @ Matrix.Diagonal(Vector((scale[0], scale[1], scale[2], 1.0)))
    return m


def bm_to_object(bm, name, mat, parent=None, location=(0, 0, 0), smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    if mat is not None:
        obj.data.materials.append(mat)
    return link(obj, parent)


def icosphere(name, radius, loc, scale, mat, parent=None, subdiv=2, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius, matrix=mat4((0, 0, 0), scale))
    return bm_to_object(bm, name, mat, parent, loc, smooth=smooth)


def cylinder(name, r1, r2, depth, loc, mat, parent=None, segments=24, rot=(0, 0, 0), scale=(1, 1, 1), smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                          radius1=r1, radius2=r2, depth=depth, matrix=mat4((0, 0, 0), scale, rot))
    return bm_to_object(bm, name, mat, parent, loc, smooth=smooth)


def cube(name, size, loc, mat, parent=None, scale=(1, 1, 1), rot=(0, 0, 0), bevel=0.0, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=size, matrix=mat4((0, 0, 0), scale, rot))
    if bevel > 0:
        try:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, offset_type='OFFSET',
                            segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
        except Exception:
            pass
    return bm_to_object(bm, name, mat, parent, loc, smooth=smooth or bevel > 0)


def torus(name, major, minor, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), major_seg=56, minor_seg=8, scale=(1, 1, 1)):
    verts = []
    faces = []
    for i in range(major_seg):
        a = 2 * math.pi * i / major_seg
        for j in range(minor_seg):
            b = 2 * math.pi * j / minor_seg
            r = major + minor * math.cos(b)
            verts.append((math.cos(a) * r * scale[0], math.sin(a) * r * scale[1], minor * math.sin(b) * scale[2]))
    for i in range(major_seg):
        ni = (i + 1) % major_seg
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            faces.append((i * minor_seg + j, ni * minor_seg + j, ni * minor_seg + nj, i * minor_seg + nj))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation)
    obj.data.materials.append(mat)
    return link(obj, parent)


def leaf_mesh(name, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), length=0.72, width=0.2, bend=0.05):
    rings = 10
    verts = []
    faces = []
    for i in range(rings + 1):
        t = i / rings
        z = t * length
        w = max(0.006, width * math.sin(math.pi * (t ** 0.85)))
        y = math.sin(t * math.pi) * bend
        thick = 0.012 * (0.4 + math.sin(t * math.pi))
        verts.extend([
            (-w, y, z),
            (0.0, y + thick, z),
            (w, y, z),
            (0.0, y - thick, z)
        ])
    for i in range(rings):
        for k in range(4):
            nk = (k + 1) % 4
            a = i * 4 + k
            b = i * 4 + nk
            c = (i + 1) * 4 + nk
            d = (i + 1) * 4 + k
            faces.append((a, b, c, d))
    faces.append((0, 3, 2, 1))
    faces.append((rings * 4, rings * 4 + 1, rings * 4 + 2, rings * 4 + 3))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation)
    obj.data.materials.append(mat)
    return link(obj, parent)


def build_model():
    root = empty('JournalRoot')

    mats = {
        'base': make_mat('DeskBaseMat', '#171226', metallic=0.4, roughness=0.32, coat=0.55),
        'deck': make_mat('DeskDeckMat', '#241b3d', metallic=0.25, roughness=0.36, coat=0.5),
        'underside': make_mat('DeskUndersideMat', '#0c0917', metallic=0.2, roughness=0.62),
        'glow': make_mat('GlowLavMat', '#b39afc', roughness=0.22, emission='#a78bfa', emission_strength=2.0),
        'rose': make_mat('GlowRoseMat', '#f0abfc', roughness=0.24, emission='#e879f9', emission_strength=1.8),
        'cyan': make_mat('GlowCyanMat', '#7dd3fc', roughness=0.22, emission='#22d3ee', emission_strength=1.7),
        'ring': make_mat('RingMat', '#c4b5fd', roughness=0.22, emission='#a78bfa', emission_strength=1.8),
        'ring_alt': make_mat('RingAltMat', '#f0abfc', roughness=0.22, emission='#e879f9', emission_strength=1.6),
        'cover': make_mat('BookCoverMat', '#3b2a61', metallic=0.18, roughness=0.5, coat=0.35),
        'spine': make_mat('BookSpineMat', '#271b42', metallic=0.2, roughness=0.48),
        'pages': make_mat('BookPagesMat', '#f4ecdd', roughness=0.62, emission='#fde8c8', emission_strength=0.12, coat=0.15),
        'ink': make_mat('BookInkMat', '#8d82a8', roughness=0.6),
        'ribbon': make_mat('RibbonMat', '#f472b6', roughness=0.45, emission='#ec4899', emission_strength=0.5),
        'lock_body': make_mat('LockBodyMat', '#2b2145', metallic=0.35, roughness=0.3, coat=0.6),
        'lock_glass': make_mat('LockGlassMat', '#d8c9ff', roughness=0.06, alpha=0.32, emission='#a78bfa', emission_strength=0.25, coat=0.8),
        'shackle': make_mat('ShackleMat', '#d7cdf2', metallic=0.85, roughness=0.2),
        'keyhole': make_mat('KeyholeMat', '#fbbf24', roughness=0.3, emission='#f59e0b', emission_strength=1.8),
        'core': make_mat('CoreMat', '#7df2da', roughness=0.18, emission='#fbbf24', emission_strength=2.2, coat=0.4),
        'crystal': make_mat('CrystalMat', '#a5f3fc', roughness=0.16, emission='#22d3ee', emission_strength=1.5, coat=0.5),
        'crystal_alt': make_mat('CrystalAltMat', '#fbcfe8', roughness=0.16, emission='#f472b6', emission_strength=1.4, coat=0.5),
        'halo': make_mat('CrystalHaloMat', '#e9d5ff', roughness=0.2, emission='#c084fc', emission_strength=1.4),
        'feather': make_mat('FeatherMat', '#f5f3ff', roughness=0.48, emission='#ddd6fe', emission_strength=0.25, coat=0.2),
        'gold': make_mat('QuillGoldMat', '#fbbf24', metallic=0.8, roughness=0.22, emission='#f59e0b', emission_strength=0.6),
        'ink_bottle': make_mat('InkBottleMat', '#8fb8ff', roughness=0.08, alpha=0.4, emission='#6366f1', emission_strength=0.15, coat=0.8),
        'ink_liquid': make_mat('InkLiquidMat', '#312e81', roughness=0.25, emission='#6366f1', emission_strength=1.1),
        'spark': make_mat('SparkMat', '#ffffff', roughness=0.2, emission='#ddd6fe', emission_strength=2.2)
    }

    # ------------------------------------------------------------------ desk
    desk = empty('Desk', root)
    cylinder('Desk_Base', 1.0, 0.94, 0.32, (0, 0, 0.0), mats['base'], desk, segments=48, scale=(3.0, 2.15, 1.0), smooth=True)
    cylinder('Desk_Deck', 0.9, 0.9, 0.1, (0, 0, 0.19), mats['deck'], desk, segments=48, scale=(2.78, 1.95, 1.0), smooth=True)
    cylinder('Desk_Underside', 0.8, 0.4, 0.68, (0, 0, -0.5), mats['underside'], desk, segments=24, scale=(2.85, 2.0, 1.0), smooth=True)
    torus('Desk_Rim', 0.92, 0.032, mats['glow'], desk, location=(0, 0, 0.17), scale=(3.02, 2.16, 1.0))
    torus('OrbitTrack', 1.55, 0.014, mats['ring_alt'], desk, location=(0, 0, 0.235), scale=(1.32, 0.96, 1.0))
    for i in range(6):
        a = 2 * math.pi * i / 6 + 0.35
        cylinder(f'Desk_Tick_{i}', 0.028, 0.028, 0.03, (math.cos(a) * 2.42, math.sin(a) * 1.72, 0.245),
                 mats['rose'] if i % 2 else mats['cyan'], desk, segments=10)
    torus('Desk_InnerGlow', 0.98, 0.012, mats['ring'], desk, location=(0, 0, 0.25), scale=(2.1, 1.48, 1.0))

    # ------------------------------------------------------------------ open journal
    book = empty('Book', root, location=(0.0, 0.02, 0.0))
    book.rotation_euler = Euler((0.0, 0.0, -0.04))
    cube('Book_CoverLeft', 1.3, (-0.66, 0.0, 0.31), mats['cover'], book, scale=(1.0, 1.36, 0.07), rot=(0.0, 0.045, 0.0), bevel=0.045, smooth=True)
    cube('Book_CoverRight', 1.3, (0.66, 0.0, 0.31), mats['cover'], book, scale=(1.0, 1.36, 0.07), rot=(0.0, -0.045, 0.0), bevel=0.045, smooth=True)
    cube('Book_Spine', 0.2, (0.0, 0.0, 0.29), mats['spine'], book, scale=(1.0, 1.42, 0.17), bevel=0.03, smooth=True)
    cube('Book_PagesLeft', 1.18, (-0.6, 0.0, 0.385), mats['pages'], book, scale=(1.0, 1.28, 0.075), rot=(0.0, 0.05, 0.0), bevel=0.025, smooth=True)
    cube('Book_PagesRight', 1.18, (0.6, 0.0, 0.385), mats['pages'], book, scale=(1.0, 1.28, 0.075), rot=(0.0, -0.05, 0.0), bevel=0.025, smooth=True)
    cube('Book_Gutter', 0.07, (0.0, 0.0, 0.43), mats['ink'], book, scale=(1.0, 1.26, 0.05))
    for i in range(4):
        y = 0.44 - i * 0.25
        width_l = 0.62 if i != 3 else 0.36
        width_r = 0.7 if i != 3 else 0.42
        cube(f'Book_LineL_{i}', width_l, (-0.64, y, 0.438), mats['ink'], book, scale=(1.0, 0.045, 0.022))
        cube(f'Book_LineR_{i}', width_r, (0.66, y, 0.438), mats['ink'], book, scale=(1.0, 0.045, 0.022))
    cube('Book_Ribbon', 0.075, (0.22, -0.94, 0.39), mats['ribbon'], book, scale=(1.0, 1.0, 0.035), rot=(0.08, 0.0, -0.12))
    cube('Book_Clasp', 0.12, (1.3, 0.04, 0.36), mats['gold'], book, scale=(1.0, 1.7, 0.55), bevel=0.02, smooth=True)

    # ------------------------------------------------------------------ magical padlock vault
    vault = empty('VaultRig', root, location=(0.0, 0.05, 1.5))
    cube('Lock_Body', 0.58, (0, 0, 0), mats['lock_body'], vault, scale=(1.0, 0.5, 0.96), bevel=0.075, smooth=True)
    cube('Lock_Glass', 0.48, (0, -0.16, 0), mats['lock_glass'], vault, scale=(1.0, 0.16, 0.88), bevel=0.05, smooth=True)
    torus('Lock_Shackle', 0.24, 0.05, mats['shackle'], vault, location=(0, 0, 0.4), rotation=(math.pi / 2, 0, 0), major_seg=48, minor_seg=12)
    torus('Lock_KeyholeRing', 0.1, 0.016, mats['gold'], vault, location=(0, -0.208, -0.02), rotation=(math.pi / 2, 0, 0))
    cylinder('Lock_Keyhole', 0.055, 0.055, 0.035, (0, -0.21, -0.02), mats['keyhole'], vault, segments=20, rot=(math.pi / 2, 0, 0), smooth=True)
    cube('Lock_KeyholeSlot', 0.035, (0, -0.214, -0.1), mats['keyhole'], vault, scale=(1.0, 0.5, 2.2))
    cube('Lock_BasePlate', 0.46, (0, 0.06, -0.32), mats['shackle'], vault, scale=(1.0, 0.6, 0.16), bevel=0.02, smooth=True)
    icosphere('Lock_Core', 0.19, (0, 0, 0.92), (0.88, 0.88, 1.12), mats['core'], vault, subdiv=1, smooth=False)
    torus('CoreHalo_0', 0.33, 0.014, mats['ring'], vault, location=(0, 0, 0.92), rotation=(1.15, 0.25, 0.0))
    torus('CoreHalo_1', 0.4, 0.01, mats['ring_alt'], vault, location=(0, 0, 0.92), rotation=(-0.65, 0.9, 0.35))
    torus('LockRing_0', 0.82, 0.013, mats['ring'], vault, location=(0, 0, 0.18), rotation=(0.24, 0.12, 0.0))
    torus('LockRing_1', 0.98, 0.011, mats['ring_alt'], vault, location=(0, 0, 0.08), rotation=(-0.32, 0.2, 0.55))
    torus('LockRing_2', 1.12, 0.01, mats['ring'], vault, location=(0, 0, 0.28), rotation=(0.14, -0.28, 0.92))

    # ------------------------------------------------------------------ entry crystals
    entries = empty('EntryGroup', root)
    for i in range(6):
        a = math.pi / 6 + i * (math.pi / 3)
        cx = math.cos(a) * 1.92
        cy = math.sin(a) * 1.32
        cz = 1.08 + (0.16 if i % 2 == 0 else -0.04)
        mat = mats['crystal'] if i % 2 == 0 else mats['crystal_alt']
        icosphere(f'EntryCrystal_{i}', 0.17, (cx, cy, cz), (0.78, 0.78, 1.42), mat, entries, subdiv=1, smooth=False)
        torus(f'EntryHalo_{i}', 0.26, 0.009, mats['halo'], entries, location=(cx, cy, cz), rotation=(0.9, 0.35, i * 0.7))

    # ------------------------------------------------------------------ quill + ink bottle
    angle = 2 * math.pi * 0.13
    ink_x, ink_y = math.cos(angle) * 2.38, math.sin(angle) * 1.42
    ink = empty('Ink', root, location=(ink_x, ink_y, 0.22))
    cylinder('Ink_Liquid', 0.2, 0.2, 0.18, (0, 0, 0.11), mats['ink_liquid'], ink, segments=28, smooth=True)
    cylinder('Ink_Bottle', 0.24, 0.17, 0.34, (0, 0, 0.21), mats['ink_bottle'], ink, segments=28, smooth=True)
    cylinder('Ink_Cap', 0.12, 0.12, 0.11, (0, 0, 0.44), mats['gold'], ink, segments=24, smooth=True)
    torus('Ink_Halo', 0.32, 0.01, mats['ring'], ink, location=(0, 0, 0.35), rotation=(0.2, 0.15, 0.0))

    quill = empty('Quill', root, location=(ink_x - 0.18, ink_y + 0.05, 1.22))
    quill.rotation_euler = Euler((-0.38, 0.42, 0.2))
    cylinder('Quill_Shaft', 0.017, 0.011, 1.42, (0, 0, 0.0), mats['feather'], quill, segments=12, smooth=True)
    cylinder('Quill_Tip', 0.028, 0.004, 0.2, (0, 0, -0.76), mats['gold'], quill, segments=12, smooth=True)
    leaf_mesh('Quill_Feather', mats['feather'], quill, location=(0, -0.015, 0.08), length=0.78, width=0.21, bend=0.06)
    leaf_mesh('Quill_FeatherInner', mats['halo'], quill, location=(0, -0.035, 0.16), length=0.62, width=0.12, bend=0.04)
    cylinder('Quill_Rachis', 0.008, 0.004, 0.82, (0, -0.03, 0.44), mats['gold'], quill, segments=8, smooth=True)

    # ------------------------------------------------------------------ floating sparks
    spark_positions = [
        (-2.25, -0.9, 1.65), (-1.55, 0.9, 2.25), (0.65, -1.35, 2.1),
        (1.75, 0.95, 2.05), (-0.55, 1.55, 1.35), (2.55, -0.55, 1.55),
        (0.45, 1.75, 2.35), (-2.6, 0.35, 0.95)
    ]
    for i, (sx, sy, sz) in enumerate(spark_positions):
        icosphere(f'Spark_{i}', 0.038 if i % 2 == 0 else 0.028, (sx, sy, sz), (1, 1, 1),
                  mats['spark'], root, subdiv=1, smooth=True)

    return root, mats


def export_glb(root, filepath):
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for child in root.children_recursive:
        child.select_set(True)
    bpy.context.view_layer.objects.active = root
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(filepath), export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_cameras=False, export_lights=False
    )
    print(f'[journal] exported {filepath} ({os.path.getsize(filepath)} bytes)')


def add_area(name, loc, energy, size, color, target=(0, 0, 0.8)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.size = size
    data.color = rgba(color)[:3]
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def setup_world(bg='#0e0a1e', floor_color='#080612'):
    world = bpy.data.worlds.new('World')
    bpy.context.scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes['Background']
    node.inputs['Color'].default_value = rgba(bg)
    node.inputs['Strength'].default_value = 0.7
    floor_mat = make_mat('RenderFloor', floor_color, metallic=0.35, roughness=0.4)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.92))
    plane = bpy.context.active_object
    plane.name = 'RenderFloor'
    plane.data.materials.append(floor_mat)


def setup_camera(loc, target, lens=48):
    data = bpy.data.cameras.new('PreviewCam')
    data.lens = lens
    cam = bpy.data.objects.new('PreviewCam', data)
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    return cam


def lights():
    add_area('Key', (-2.2, -4.8, 6.4), 1050, 5.0, '#f3eeff')
    add_area('Fill', (4.8, -2.6, 4.0), 640, 4.2, '#7dd3fc')
    add_area('Rim', (1.4, 4.6, 5.4), 760, 4.0, '#c084fc')
    add_area('Rose', (-4.4, 1.0, 3.2), 430, 3.0, '#f0abfc')
    add_area('Warm', (0.4, -1.6, 2.2), 160, 1.8, '#fde68a', target=(0.0, 0.0, 1.6))


def render_hero_and_icon():
    setup_world()
    lights()
    scene = bpy.context.scene
    setup_camera((0.6, -10.0, 6.5), (0.0, 0.0, 0.95), lens=48)
    os.makedirs(RENDERS, exist_ok=True)
    hero_path = os.path.join(RENDERS, 'hero.png')
    scene.render.filepath = hero_path
    bpy.ops.render.render(write_still=True)
    print(f'[journal] rendered {hero_path}')

    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    cam = scene.camera
    old_loc, old_rot, old_lens = cam.location.copy(), cam.rotation_euler.copy(), cam.data.lens
    cam.data.lens = 56
    cam.location = Vector((0.3, -9.4, 7.2))
    cam.rotation_euler = (Vector((0.0, 0.0, 1.2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    icon_path = os.path.join(RENDERS, 'icon.png')
    scene.render.filepath = icon_path
    bpy.ops.render.render(write_still=True)
    print(f'[journal] rendered {icon_path}')
    cam.location, cam.rotation_euler, cam.data.lens = old_loc, old_rot, old_lens


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--render-only' in argv:
        reset_scene()
        build_model()
        render_hero_and_icon()
        return
    reset_scene()
    root, mats = build_model()
    export_glb(root, MODEL_PATH)
    if '--no-render' not in argv:
        render_hero_and_icon()


if __name__ == '__main__':
    main()
