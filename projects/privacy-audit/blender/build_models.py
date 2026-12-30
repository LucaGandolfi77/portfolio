#!/usr/bin/env python3
"""Privacy Audit 3D — Blender 5.3.1 model generator.

Builds `models/privacy.glb`: a floating glass observatory with a vault gem,
scan rings and four orbiting data tokens (cookies, local storage, IndexedDB,
permissions), plus hero/icon renders.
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
MODEL_PATH = PROJECT / 'models' / 'privacy.glb'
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


def cube(name, size, loc, mat, parent=None, scale=(1, 1, 1), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=size, matrix=mat4((0, 0, 0), scale, rot))
    return bm_to_object(bm, name, mat, parent, loc, smooth=False)


def torus(name, major, minor, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), major_seg=56, minor_seg=8):
    verts = []
    faces = []
    for i in range(major_seg):
        a = 2 * math.pi * i / major_seg
        for j in range(minor_seg):
            b = 2 * math.pi * j / minor_seg
            r = major + minor * math.cos(b)
            verts.append((math.cos(a) * r, math.sin(a) * r, minor * math.sin(b)))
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


def dome_mesh(name, radius, height, mat, parent=None, location=(0, 0, 0), segments=40, rings=12):
    verts = []
    faces = []
    for i in range(rings + 1):
        phi = (math.pi / 2) * i / rings
        r = radius * math.cos(phi)
        z = height * math.sin(phi)
        for j in range(segments):
            a = 2 * math.pi * j / segments
            verts.append((math.cos(a) * r, math.sin(a) * r, z))
    for i in range(rings):
        for j in range(segments):
            nj = (j + 1) % segments
            a = i * segments + j
            b = i * segments + nj
            c = (i + 1) * segments + nj
            d = (i + 1) * segments + j
            faces.append((a, b, c, d))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.data.materials.append(mat)
    return link(obj, parent)


def build_model():
    root = empty('PrivacyRoot')

    mats = {
        'base': make_mat('LabBaseMat', '#141c30', metallic=0.35, roughness=0.34, coat=0.5),
        'deck': make_mat('LabDeckMat', '#1d2a48', metallic=0.25, roughness=0.38, coat=0.5),
        'underside': make_mat('LabUndersideMat', '#0b1120', metallic=0.2, roughness=0.6),
        'glow': make_mat('GlowCyanMat', '#5bc8e8', roughness=0.25, emission='#22d3ee', emission_strength=1.9),
        'dome': make_mat('DomeGlassMat', '#8be8ff', metallic=0.15, roughness=0.06, alpha=0.28, emission='#22d3ee', emission_strength=0.16, coat=0.8),
        'gem': make_mat('GemMat', '#7ef0d4', roughness=0.18, emission='#34d399', emission_strength=2.4),
        'ring': make_mat('ScanRingMat', '#67e8f9', roughness=0.22, emission='#22d3ee', emission_strength=1.8),
        'ring_alt': make_mat('ScanRingAltMat', '#c4b5fd', roughness=0.22, emission='#a78bfa', emission_strength=1.7),
        'cookie': make_mat('CookieMat', '#f6b65c', roughness=0.45, emission='#f59e0b', emission_strength=0.55),
        'chip': make_mat('CookieChipMat', '#7c3f12', roughness=0.6),
        'storage': make_mat('StorageMat', '#60a5fa', roughness=0.3, emission='#3b82f6', emission_strength=0.8),
        'database': make_mat('DatabaseMat', '#b39afc', roughness=0.3, emission='#8b5cf6', emission_strength=0.8),
        'permission': make_mat('PermissionMat', '#6ee7b7', roughness=0.3, emission='#10b981', emission_strength=0.8),
        'metal': make_mat('MetalMat', '#cbd5e1', metallic=0.9, roughness=0.2),
    }

    # ------------------------------------------------------------------ base
    lab = empty('Lab', root)
    cylinder('Lab_Base', 1.0, 0.94, 0.34, (0, 0, 0.0), mats['base'], lab, segments=48, scale=(3.1, 2.3, 1.0), smooth=True)
    cylinder('Lab_Deck', 0.9, 0.9, 0.1, (0, 0, 0.2), mats['deck'], lab, segments=48, scale=(2.85, 2.1, 1.0), smooth=True)
    cylinder('Lab_Underside', 0.82, 0.42, 0.72, (0, 0, -0.52), mats['underside'], lab, segments=24, scale=(3.0, 2.2, 1.0), smooth=True)
    torus('Lab_Rim', 0.93, 0.035, mats['glow'], lab, location=(0, 0, 0.19)).scale = Vector((3.08, 2.28, 1.0))
    torus('OrbitTrack', 1.55, 0.014, mats['ring_alt'], lab, location=(0, 0, 0.2), rotation=(0, 0, 0))
    # subtle deck ticks
    for i in range(8):
        a = 2 * math.pi * i / 8
        cylinder(f'Lab_Tick_{i}', 0.018, 0.018, 0.02, (math.cos(a) * 2.35, math.sin(a) * 1.72, 0.245), mats['glow'], lab, segments=8)

    # ------------------------------------------------------------------ dome + vault gem
    orb = empty('Vault', root)
    torus('DomeRim', 1.12, 0.05, mats['metal'], orb, location=(0, 0, 0.3))
    torus('DomeRim_Glow', 1.08, 0.018, mats['glow'], orb, location=(0, 0, 0.36))
    dome_mesh('PrivacyDome', 1.02, 1.15, mats['dome'], orb, location=(0, 0, 0.32))
    icosphere('VaultGem', 0.46, (0, 0, 1.02), (1, 1, 1.15), mats['gem'], orb, subdiv=1, smooth=False)
    torus('CoreHalo', 0.66, 0.018, mats['ring'], orb, location=(0, 0, 1.0), rotation=(1.1, 0.2, 0))
    torus('CoreHalo_2', 0.78, 0.012, mats['ring_alt'], orb, location=(0, 0, 1.0), rotation=(-0.7, 0.9, 0.3))
    # scan rings around the dome
    torus('ScanRing_0', 1.38, 0.016, mats['ring'], orb, location=(0, 0, 0.62), rotation=(0.28, 0.12, 0.0))
    torus('ScanRing_1', 1.62, 0.014, mats['ring_alt'], orb, location=(0, 0, 0.78), rotation=(-0.34, 0.22, 0.5))
    torus('ScanRing_2', 1.88, 0.012, mats['ring'], orb, location=(0, 0, 0.55), rotation=(0.16, -0.3, 0.9))

    # ------------------------------------------------------------------ tokens
    # Cookies: stacked discs with chips
    tc = empty('TokenGroup_Cookies', root, location=(-1.68, -1.22, 0.28))
    for i, z in enumerate([0.36, 0.56, 0.76]):
        cylinder(f'Token_Cookie_{i}', 0.26, 0.26, 0.09, (0.02 * i, 0.01 * i, z), mats['cookie'], tc, segments=24, smooth=True)
    for i, (x, y, z) in enumerate([(0.12, 0.08, 0.82), (-0.12, -0.06, 0.62), (0.1, -0.1, 0.62), (-0.08, 0.12, 0.42), (0.06, -0.02, 0.42)]):
        icosphere(f'Token_CookieChip_{i}', 0.045, (x, y, z), (1, 1, 0.55), mats['chip'], tc, subdiv=1)
    torus('Token_Cookies_Halo', 0.42, 0.012, mats['cookie'], tc, location=(0, 0, 0.2))

    # LocalStorage: stacked glowing drawers/cubes
    ts = empty('TokenGroup_Storage', root, location=(1.68, -1.22, 0.28))
    for i, z in enumerate([0.3, 0.52, 0.74]):
        cube(f'Token_Storage_{i}', 0.42, (0.035 * (i - 1), 0.02 * i, z), mats['storage'], ts, scale=(1.0, 0.85, 0.32))
        cube(f'Token_StorageSlot_{i}', 0.13, (0.035 * (i - 1), -0.19, z), mats['glow'], ts, scale=(1.0, 0.1, 0.14))
    torus('Token_Storage_Halo', 0.44, 0.012, mats['storage'], ts, location=(0, 0, 0.2))

    # IndexedDB: stacked database cylinders
    td = empty('TokenGroup_Database', root, location=(1.68, 1.22, 0.28))
    for i, z in enumerate([0.34, 0.54, 0.74]):
        cylinder(f'Token_Database_{i}', 0.27, 0.27, 0.15, (0, 0, z), mats['database'], td, segments=24, smooth=True)
        torus(f'Token_DatabaseLine_{i}', 0.27, 0.012, mats['glow'], td, location=(0, 0, z - 0.04))
    torus('Token_Database_Halo', 0.46, 0.012, mats['database'], td, location=(0, 0, 0.2))

    # Permissions: floating key
    tp = empty('TokenGroup_Permission', root, location=(-1.68, 1.22, 0.28))
    torus('Token_KeyRing', 0.2, 0.05, mats['permission'], tp, location=(0, 0, 0.82), rotation=(math.pi / 2, 0, 0))
    cylinder('Token_KeyShaft', 0.04, 0.04, 0.5, (0.05, 0, 0.5), mats['permission'], tp, segments=12, smooth=True)
    cube('Token_KeyTooth_A', 0.1, (0.16, 0, 0.34), mats['permission'], tp, scale=(1.2, 0.9, 0.8))
    cube('Token_KeyTooth_B', 0.08, (0.14, 0, 0.48), mats['permission'], tp, scale=(1.0, 0.9, 0.7))
    torus('Token_Permission_Halo', 0.44, 0.012, mats['permission'], tp, location=(0, 0, 0.2))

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
    print(f'[privacy] exported {filepath} ({os.path.getsize(filepath)} bytes)')


def add_area(name, loc, energy, size, color, target=(0, 0, 0.7)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.size = size
    data.color = rgba(color)[:3]
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def setup_world(bg='#0a1024', floor_color='#070b18'):
    world = bpy.data.worlds.new('World')
    bpy.context.scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes['Background']
    node.inputs['Color'].default_value = rgba(bg)
    node.inputs['Strength'].default_value = 0.7
    floor_mat = make_mat('RenderFloor', floor_color, metallic=0.3, roughness=0.42)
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
    add_area('Key', (-2.4, -4.6, 6.6), 1050, 5.0, '#eef7ff')
    add_area('Fill', (4.8, -2.2, 4.0), 620, 4.2, '#7dd3fc')
    add_area('Rim', (1.2, 4.8, 5.0), 700, 4.0, '#a78bfa')
    add_area('Mint', (-4.2, 1.2, 3.0), 420, 3.0, '#5eead4')


def render_hero_and_icon():
    setup_world()
    lights()
    scene = bpy.context.scene
    setup_camera((0.55, -10.1, 6.4), (0.0, 0.0, 0.7), lens=48)
    os.makedirs(RENDERS, exist_ok=True)
    hero_path = os.path.join(RENDERS, 'hero.png')
    scene.render.filepath = hero_path
    bpy.ops.render.render(write_still=True)
    print(f'[privacy] rendered {hero_path}')

    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    cam = scene.camera
    old_loc, old_rot, old_lens = cam.location.copy(), cam.rotation_euler.copy(), cam.data.lens
    cam.data.lens = 50
    cam.location = Vector((0.35, -9.9, 7.1))
    cam.rotation_euler = (Vector((0.0, 0.0, 0.65)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    icon_path = os.path.join(RENDERS, 'icon.png')
    scene.render.filepath = icon_path
    bpy.ops.render.render(write_still=True)
    print(f'[privacy] rendered {icon_path}')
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
