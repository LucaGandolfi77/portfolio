#!/usr/bin/env python3
"""Build the AlcoTracker 3D bar model and drink thumbnails with Blender 5.3.

Usage:
  blender -b -P projects/alcohol-tracker/blender/build_models.py
  blender -b -P projects/alcohol-tracker/blender/build_models.py -- --no-render
  blender -b -P projects/alcohol-tracker/blender/build_models.py -- --drinks-only
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODELS = os.path.join(ROOT, 'models')
RENDERS = os.path.join(HERE, 'renders')
DRINK_RENDERS = os.path.join(RENDERS, 'drinks')
for folder in (MODELS, RENDERS, DRINK_RENDERS):
    os.makedirs(folder, exist_ok=True)


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return {
        'render': '--no-render' not in argv,
        'drinks_only': '--drinks-only' in argv,
        'bar_only': '--bar-only' in argv,
    }


def s2l(value):
    """sRGB hex channel to linear."""
    c = value / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(color, alpha=1.0):
    h = color.lstrip('#')
    return (s2l(int(h[0:2], 16)), s2l(int(h[2:4], 16)), s2l(int(h[4:6], 16)), alpha)


def reset_scene(res_x=900, res_y=1000, samples=24):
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


def make_mat(name, color, metallic=0.0, roughness=0.35, alpha=1.0,
             emission=None, emission_strength=0.0, transmission=0.0, ior=1.45, coat=0.0):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba(color, alpha)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if 'IOR' in bsdf.inputs:
        bsdf.inputs['IOR'].default_value = ior
    if 'Transmission Weight' in bsdf.inputs:
        bsdf.inputs['Transmission Weight'].default_value = transmission
    elif 'Transmission' in bsdf.inputs:
        bsdf.inputs['Transmission'].default_value = transmission
    if coat and 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
    if emission:
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = rgba(emission, 1.0)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            mat.blend_method = 'BLEND'
        except Exception:
            pass
        try:
            mat.surface_render_method = 'BLENDED'
        except Exception:
            pass
    mat.use_backface_culling = False
    return mat


def link_obj(obj, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def create_empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = Vector(location)
    link_obj(obj, parent)
    return obj


def recalc_normals(mesh):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def mesh_object(name, verts, faces, material, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, smooth=True):
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    recalc_normals(mesh)
    if smooth and len(mesh.polygons):
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    if material is not None:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation)
    return link_obj(obj, parent)


def revolve(name, profile, material, location=(0, 0, 0), segments=64, parent=None, rotation=(0, 0, 0)):
    """Revolve a (radius, z) profile around Z. Profile ends at r≈0 are poles."""
    verts = []
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append(('pole', len(verts)))
            verts.append((0.0, 0.0, z))
        else:
            start = len(verts)
            for i in range(segments):
                a = math.tau * i / segments
                verts.append((math.cos(a) * r, math.sin(a) * r, z))
            rings.append(('ring', start))
    faces = []
    for i in range(len(rings) - 1):
        kind_a, start_a = rings[i]
        kind_b, start_b = rings[i + 1]
        if kind_a == 'ring' and kind_b == 'ring':
            for j in range(segments):
                j2 = (j + 1) % segments
                faces.append((start_a + j, start_a + j2, start_b + j2, start_b + j))
        elif kind_a == 'pole' and kind_b == 'ring':
            for j in range(segments):
                j2 = (j + 1) % segments
                faces.append((start_a, start_b + j2, start_b + j))
        elif kind_a == 'ring' and kind_b == 'pole':
            for j in range(segments):
                j2 = (j + 1) % segments
                faces.append((start_a + j, start_a + j2, start_b))
    return mesh_object(name, verts, faces, material, location=location, rotation=rotation, parent=parent)


def box(name, size, location, material, bevel=0.02, rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', profile=0.5)
    mesh = bpy.data.meshes.new(name + 'Mesh')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation)
    return link_obj(obj, parent)


def torus(name, major, minor, location, material, rotation=(0, 0, 0), parent=None, major_seg=56, minor_seg=10):
    verts = []
    faces = []
    for i in range(major_seg):
        a = math.tau * i / major_seg
        ca, sa = math.cos(a), math.sin(a)
        for j in range(minor_seg):
            b = math.tau * j / minor_seg
            rr = major + minor * math.cos(b)
            verts.append((ca * rr, sa * rr, minor * math.sin(b)))
    for i in range(major_seg):
        i2 = (i + 1) % major_seg
        for j in range(minor_seg):
            j2 = (j + 1) % minor_seg
            faces.append((i * minor_seg + j, i2 * minor_seg + j, i2 * minor_seg + j2, i * minor_seg + j2))
    return mesh_object(name, verts, faces, material, location=location, rotation=rotation, parent=parent)


def sphere(name, radius, location, material, scale=(1, 1, 1), parent=None, seg=24, rings=14):
    profile = []
    for i in range(rings + 1):
        a = math.pi * i / rings
        profile.append((math.sin(a) * radius, -math.cos(a) * radius))
    obj = revolve(name, profile, material, location=location, segments=seg, parent=parent)
    obj.scale = Vector(scale)
    return obj


def add_area(name, loc, energy, size, color, target=(0, 0, 0.55)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.size = size
    data.color = rgba(color)[:3]
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def setup_render_world(scene, bg='#0d0a09', floor=True, floor_color='#14100e'):
    world = bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    bg_node = world.node_tree.nodes['Background']
    bg_node.inputs['Color'].default_value = rgba(bg)
    bg_node.inputs['Strength'].default_value = 0.35
    if floor:
        floor_mat = make_mat('RenderFloor', floor_color, metallic=0.25, roughness=0.28)
        bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, -0.002))
        plane = bpy.context.active_object
        plane.name = 'RenderFloor'
        plane.data.materials.append(floor_mat)


def setup_camera(scene, location, target, lens=58):
    cam_data = bpy.data.cameras.new('PreviewCam')
    cam_data.lens = lens
    cam = bpy.data.objects.new('PreviewCam', cam_data)
    cam.location = Vector(location)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


# --------------------------------------------------------------------------- bar model

def build_bar_model(scene):
    brass = make_mat('AlcoBrass', '#d8a657', metallic=0.92, roughness=0.22)
    chrome = make_mat('AlcoChrome', '#e6edf8', metallic=1.0, roughness=0.12)
    dark = make_mat('AlcoDark', '#161115', metallic=0.35, roughness=0.38)
    glass = make_mat('GlassMat', '#d9edff', roughness=0.04, transmission=0.92, ior=1.45, alpha=0.32, coat=1.0)
    liquid = make_mat('LiquidMat', '#ffb454', roughness=0.08, emission='#ff9a3c', emission_strength=1.2, transmission=0.15)
    surface = make_mat('SurfaceMat', '#ffd08a', roughness=0.12, emission='#ffb454', emission_strength=1.8)
    ring_mat = make_mat('LimitRingMat', '#5eead4', roughness=0.2, emission='#5eead4', emission_strength=3.0)
    ice = make_mat('IceMat', '#e6f4ff', roughness=0.06, transmission=0.7, ior=1.31, alpha=0.45)
    bottle_glass = make_mat('BottleGlass', '#8a4b18', roughness=0.08, transmission=0.55, alpha=0.86, coat=0.6)
    bottle_label = make_mat('BottleLabel', '#1b1410', metallic=0.2, roughness=0.5)
    lime_rind = make_mat('LimeRind', '#3d8a3c', roughness=0.45)
    lime_flesh = make_mat('LimeFlesh', '#c9e37a', roughness=0.3, emission='#9ccc55', emission_strength=0.25)
    lime_pith = make_mat('LimePith', '#eef2c8', roughness=0.5)
    key_body = make_mat('KeyBody', '#1d2028', metallic=0.45, roughness=0.32)
    key_led = make_mat('KeyLEDMat', '#5eead4', roughness=0.2, emission='#5eead4', emission_strength=4.0)
    coaster = make_mat('Coaster', '#17120f', metallic=0.3, roughness=0.22, coat=0.5)

    root = create_empty('AlcoRoot')
    glass_pos = (0.0, -0.20, 0.05)
    liquid_local_z = 0.085
    liquid_height = 0.80

    # Coaster under the glass.
    revolve('Coaster', [(0, 0), (1.38, 0), (1.45, 0.025), (1.45, 0.045), (1.38, 0.055), (0, 0.055)],
            coaster, location=(0, -0.12, 0.0), segments=72, parent=root)
    torus('CoasterRing', 1.22, 0.014, (0, -0.12, 0.058), brass, parent=root, major_seg=72, minor_seg=8)

    # Tumbler with a real wall thickness (closed surface of revolution).
    glass_profile = [
        (0.0, 0.015), (0.30, 0.015), (0.34, 0.04), (0.395, 0.25), (0.435, 0.72), (0.475, 0.985),
        (0.452, 0.985), (0.412, 0.72), (0.372, 0.25), (0.32, 0.085), (0.28, 0.065), (0.0, 0.08)
    ]
    glass_obj = revolve('Glass', glass_profile, glass, location=glass_pos, segments=72, parent=root)
    glass_obj['liquidHeight'] = liquid_height

    # Liquid volume: origin at its base, unit-like height so the renderer can scale on Y.
    liquid_base = (glass_pos[0], glass_pos[1], glass_pos[2] + liquid_local_z)
    liquid_obj = revolve('Liquid', [(0, 0), (0.345, 0), (0.365, 0.02), (0.435, liquid_height), (0, liquid_height)],
                         liquid, location=liquid_base, segments=64, parent=root)
    liquid_obj['baseHeight'] = liquid_height

    # Liquid surface + holographic limit ring (positions are driven by Three.js).
    surface_obj = revolve('LiquidSurface', [(0, -0.008), (0.425, -0.008), (0.44, 0), (0.425, 0.008), (0, 0.008)],
                          surface, location=(liquid_base[0], liquid_base[1], liquid_base[2] + liquid_height * 0.45),
                          segments=64, parent=root)
    ring_obj = torus('LimitRing', 0.5, 0.014, (liquid_base[0], liquid_base[1], liquid_base[2] + liquid_height * 0.5),
                     ring_mat, parent=root, major_seg=72, minor_seg=8)
    ring_obj['ringRadius'] = 0.5

    # Ice cubes floating inside the tumbler.
    ice_specs = [
        ((0.14, 0.10, 0.60), (0.15, 0.15, 0.14), (0.15, 0.1, 0.4)),
        ((-0.16, -0.05, 0.55), (0.14, 0.14, 0.13), (-0.2, 0.3, -0.3)),
        ((0.05, -0.18, 0.70), (0.12, 0.12, 0.12), (0.4, 0.2, 0.8)),
    ]
    for i, (off, size, rot) in enumerate(ice_specs):
        box(f'Ice_{i}', size, (liquid_base[0] + off[0], liquid_base[1] + off[1], liquid_base[2] + off[2]),
            ice, bevel=0.028, rotation=rot, parent=root)

    # Amber bottle behind the glass.
    bottle_pos = (1.12, 0.62, 0.05)
    bottle_profile = [
        (0, 0), (0.26, 0), (0.30, 0.07), (0.315, 0.20), (0.315, 1.02), (0.28, 1.18),
        (0.13, 1.42), (0.105, 1.64), (0.12, 1.70), (0.12, 1.81), (0.095, 1.86), (0, 1.86)
    ]
    revolve('Bottle', bottle_profile, bottle_glass, location=bottle_pos, segments=56, parent=root)
    revolve('BottleLabel', [(0, 0), (0.322, 0), (0.325, 0.02), (0.325, 0.56), (0.322, 0.58), (0, 0.58)],
            bottle_label, location=(bottle_pos[0], bottle_pos[1], bottle_pos[2] + 0.58), segments=56, parent=root)
    torus('BottleLabelRing', 0.326, 0.008, (bottle_pos[0], bottle_pos[1], bottle_pos[2] + 0.72), brass,
          parent=root, major_seg=56, minor_seg=6)
    torus('BottleLabelRing2', 0.326, 0.008, (bottle_pos[0], bottle_pos[1], bottle_pos[2] + 1.0), brass,
          parent=root, major_seg=56, minor_seg=6)
    revolve('BottleCap', [(0, 0), (0.10, 0), (0.115, 0.02), (0.115, 0.08), (0.09, 0.1), (0, 0.1)],
            brass, location=(bottle_pos[0], bottle_pos[1], bottle_pos[2] + 1.83), segments=40, parent=root)

    # Citrus wheel on the coaster edge.
    lime_pos = (-1.02, -0.42, 0.075)
    revolve('LimeRind', [(0, 0), (0.36, 0), (0.39, 0.035), (0.36, 0.08), (0, 0.08)],
            lime_rind, location=lime_pos, segments=48, parent=root)
    revolve('LimeFlesh', [(0, 0.082), (0.31, 0.082), (0.33, 0.09), (0.31, 0.098), (0, 0.098)],
            lime_flesh, location=lime_pos, segments=48, parent=root)
    torus('LimePith', 0.32, 0.012, (lime_pos[0], lime_pos[1], lime_pos[2] + 0.092), lime_pith,
          parent=root, major_seg=48, minor_seg=6)
    for i in range(6):
        a = math.tau * i / 6 + 0.3
        box(f'LimeSegment{i}', (0.28, 0.016, 0.008),
            (lime_pos[0] + math.cos(a) * 0.155, lime_pos[1] + math.sin(a) * 0.155, lime_pos[2] + 0.102),
            lime_rind, bevel=0.004, rotation=(0, 0, a), parent=root)

    # Car key with a status LED.
    key_pos = (-0.95, 0.52, 0.075)
    box('Key', (0.30, 0.58, 0.10), (key_pos[0], key_pos[1], key_pos[2] + 0.05), key_body,
        bevel=0.055, rotation=(0, 0, -0.42), parent=root)
    box('KeyButton', (0.16, 0.10, 0.025), (key_pos[0] + 0.02, key_pos[1] - 0.02, key_pos[2] + 0.108),
        chrome, bevel=0.025, rotation=(0, 0, -0.42), parent=root)
    torus('KeyRing', 0.13, 0.016, (key_pos[0] - 0.16, key_pos[1] + 0.30, key_pos[2] + 0.04), chrome,
          rotation=(0.25, 0.1, -0.42), parent=root, major_seg=40, minor_seg=8)
    sphere('KeyLED', 0.038, (key_pos[0] + 0.065, key_pos[1] + 0.18, key_pos[2] + 0.115), key_led,
           scale=(1, 1, 0.65), parent=root, seg=20, rings=10)

    # A small jigger for scale and reflection interest.
    revolve('Jigger', [(0, 0), (0.20, 0), (0.22, 0.04), (0.14, 0.16), (0.06, 0.20), (0.0, 0.20)],
            chrome, location=(0.86, -0.72, 0.055), segments=44, parent=root)

    return root


def export_glb(root, filepath):
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for child in root.children_recursive:
        child.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False
    )
    print(f'[alcotracker] exported {filepath} ({os.path.getsize(filepath)} bytes)')


def render_bar(scene, root):
    setup_render_world(scene, bg='#0c0908', floor=True, floor_color='#17110e')
    setup_camera(scene, (0.25, -3.65, 1.72), (0.05, 0.05, 0.62), lens=56)
    add_area('Key', (1.7, -2.2, 2.8), 240, 2.4, '#ffe6c4')
    add_area('Fill', (-2.2, -1.0, 1.8), 95, 2.2, '#ffb454')
    add_area('Rim', (0.8, 2.2, 2.3), 160, 1.8, '#5eead4')
    add_area('Back', (-1.0, 1.6, 1.2), 60, 1.6, '#ff6b6b')
    # Contact shadow plane under objects is the render floor; extra soft highlight via lights.
    scene.render.filepath = os.path.join(RENDERS, 'bar.png')
    bpy.ops.render.render(write_still=True)
    print(f'[alcotracker] rendered {scene.render.filepath}')


# --------------------------------------------------------------------------- drink thumbnails

DRINK_SPECS = [
    {'id': 'beer', 'glass': 'pint', 'color': '#e8a23c', 'top': '#fff3d6', 'accent': '#ffd166'},
    {'id': 'wine', 'glass': 'stem', 'color': '#7c1831', 'top': '#b82d4c', 'accent': '#ff6b8a'},
    {'id': 'sparkling', 'glass': 'flute', 'color': '#f4d27a', 'top': '#fff0b8', 'accent': '#ffe7a3'},
    {'id': 'cocktail', 'glass': 'coupe', 'color': '#ff7f45', 'top': '#ffb07a', 'accent': '#ff9a5c'},
    {'id': 'spirits', 'glass': 'rocks', 'color': '#b9651f', 'top': '#e59a4a', 'accent': '#ffb454'},
    {'id': 'shot', 'glass': 'shot', 'color': '#e7d7b0', 'top': '#fff6de', 'accent': '#ffd08a'},
    {'id': 'liqueur', 'glass': 'stem', 'color': '#5b1f2f', 'top': '#8c3447', 'accent': '#ff8fa3'},
]


def build_drink_scene(spec, scene):
    root = create_empty('DrinkRoot')
    glass = make_mat('DrinkGlass', '#e2f0ff', roughness=0.04, transmission=0.92, ior=1.45, alpha=0.32, coat=1.0)
    liquid = make_mat('DrinkLiquid', spec['color'], roughness=0.12, emission=spec['color'], emission_strength=0.25, transmission=0.12)
    foam = make_mat('DrinkFoam', spec['top'], roughness=0.5, emission=spec['top'], emission_strength=0.15)
    accent = make_mat('DrinkAccent', spec['accent'], roughness=0.25, emission=spec['accent'], emission_strength=1.5)
    kind = spec['glass']

    if kind == 'pint':
        profile = [(0, 0.02), (0.30, 0.02), (0.38, 0.98), (0.355, 0.98), (0.28, 0.08), (0, 0.085)]
        revolve('Glass', profile, glass, segments=56, parent=root)
        revolve('Liquid', [(0, 0.10), (0.275, 0.10), (0.355, 0.82), (0, 0.82)], liquid, segments=48, parent=root)
        revolve('Foam', [(0, 0.80), (0.36, 0.80), (0.365, 0.92), (0.30, 0.985), (0, 0.985)], foam, segments=48, parent=root)
        torus('BubbleRing', 0.34, 0.015, (0, 0, 0.86), accent, major_seg=40, minor_seg=6, parent=root)
    elif kind == 'stem':
        profile = [(0, 0.02), (0.32, 0.02), (0.34, 0.06), (0.08, 0.10), (0.055, 0.28), (0.07, 0.42),
                   (0.33, 0.68), (0.36, 1.0), (0.335, 1.0), (0.30, 0.70), (0.045, 0.44), (0.03, 0.28), (0.06, 0.05), (0, 0.03)]
        revolve('Glass', profile, glass, segments=56, parent=root)
        revolve('Liquid', [(0, 0.38), (0.07, 0.38), (0.31, 0.72), (0.33, 0.86), (0, 0.86)], liquid, segments=48, parent=root)
        torus('Rim', 0.355, 0.012, (0, 0, 1.0), accent, major_seg=48, minor_seg=6, parent=root)
    elif kind == 'flute':
        profile = [(0, 0.02), (0.24, 0.02), (0.26, 0.05), (0.06, 0.09), (0.04, 0.34), (0.06, 0.46),
                   (0.16, 0.86), (0.175, 1.12), (0.155, 1.12), (0.14, 0.86), (0.032, 0.46), (0.022, 0.34), (0.04, 0.05), (0, 0.03)]
        revolve('Glass', profile, glass, segments=56, parent=root)
        revolve('Liquid', [(0, 0.42), (0.058, 0.42), (0.14, 0.88), (0.158, 1.02), (0, 1.02)], liquid, segments=48, parent=root)
        for i, (bx, bz, br) in enumerate([(0.06, 0.58, 0.02), (-0.05, 0.72, 0.015), (0.04, 0.9, 0.022), (-0.03, 1.02, 0.012)]):
            sphere(f'Bubble{i}', br, (bx, 0, bz), accent, parent=root, seg=12, rings=8)
    elif kind == 'coupe':
        profile = [(0, 0.02), (0.28, 0.02), (0.30, 0.05), (0.06, 0.09), (0.035, 0.36), (0.06, 0.48),
                   (0.30, 0.62), (0.42, 0.82), (0.405, 0.82), (0.285, 0.64), (0.05, 0.50), (0.025, 0.36), (0.04, 0.05), (0, 0.03)]
        revolve('Glass', profile, glass, segments=56, parent=root)
        revolve('Liquid', [(0, 0.52), (0.065, 0.52), (0.30, 0.66), (0.385, 0.79), (0, 0.79)], liquid, segments=48, parent=root)
        torus('Rim', 0.414, 0.012, (0, 0, 0.82), accent, major_seg=48, minor_seg=6, parent=root)
        torus('Garnish', 0.16, 0.025, (0.32, 0, 0.89), accent, rotation=(0.9, 0.2, 0.4), major_seg=36, minor_seg=6, parent=root)
    elif kind == 'rocks':
        profile = [(0, 0.02), (0.33, 0.02), (0.34, 0.05), (0.38, 0.62), (0.39, 0.72), (0.365, 0.72),
                   (0.355, 0.62), (0.315, 0.08), (0, 0.085)]
        revolve('Glass', profile, glass, segments=56, parent=root)
        revolve('Liquid', [(0, 0.09), (0.31, 0.09), (0.355, 0.46), (0, 0.46)], liquid, segments=48, parent=root)
        for i, (ox, oy, oz, rot) in enumerate([(0.09, 0.03, 0.36, 0.4), (-0.11, -0.02, 0.34, -0.3)]):
            box(f'Ice{i}', (0.19, 0.19, 0.18), (ox, oy, oz), glass, bevel=0.035, rotation=(rot, 0.2, rot), parent=root)
        torus('Rim', 0.388, 0.012, (0, 0, 0.72), accent, major_seg=48, minor_seg=6, parent=root)
    elif kind == 'shot':
        profile = [(0, 0.02), (0.22, 0.02), (0.23, 0.04), (0.30, 0.68), (0.28, 0.68), (0.215, 0.08), (0, 0.085)]
        revolve('Glass', profile, glass, segments=56, parent=root)
        revolve('Liquid', [(0, 0.09), (0.215, 0.09), (0.285, 0.52), (0, 0.52)], liquid, segments=48, parent=root)
        torus('Rim', 0.292, 0.011, (0, 0, 0.68), accent, major_seg=48, minor_seg=6, parent=root)
    return root


def render_drink(spec):
    scene = reset_scene(420, 420, 14)
    root = build_drink_scene(spec, scene)
    setup_render_world(scene, bg='#0c0908', floor=True, floor_color='#1a1310')
    setup_camera(scene, (0.0, -3.1, 1.48), (0.0, 0.0, 0.52), lens=64)
    add_area('Key', (1.6, -2.0, 2.6), 200, 2.0, '#fff1dd')
    add_area('Fill', (-1.8, -0.8, 1.6), 85, 1.8, spec['accent'])
    add_area('Rim', (0.5, 1.8, 2.1), 130, 1.5, '#bdefff')
    scene.render.filepath = os.path.join(DRINK_RENDERS, f"{spec['id']}.png")
    bpy.ops.render.render(write_still=True)
    print(f"[alcotracker] rendered {scene.render.filepath}")


def main():
    args = parse_args()
    if not args['drinks_only']:
        scene = reset_scene(900, 1000, 24)
        root = build_bar_model(scene)
        export_glb(root, os.path.join(MODELS, 'bar.glb'))
        if args['render']:
            render_bar(scene, root)
    if not args['bar_only'] and args['render']:
        for spec in DRINK_SPECS:
            render_drink(spec)


if __name__ == '__main__':
    main()
