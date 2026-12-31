#!/usr/bin/env python3
"""Build the four Pinball Classic 3D tables in Blender 5.3 and export GLB + previews.

Usage:
  blender -b -P games/pinball-classic/blender/build_tables.py
  blender -b -P games/pinball-classic/blender/build_tables.py -- --only orbital --no-render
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
os.makedirs(MODELS, exist_ok=True)
os.makedirs(RENDERS, exist_ok=True)

SCALE = 0.02
TABLE_H = 166.67


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    only = None
    render = True
    i = 0
    while i < len(argv):
        if argv[i] == '--only' and i + 1 < len(argv):
            only = argv[i + 1]
            i += 2
        elif argv[i] == '--no-render':
            render = False
            i += 1
        else:
            i += 1
    return only, render


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 720
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    return scene


def hex_rgb(h):
    h = h.lstrip('#')
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def mat(name, base, metallic=0.45, roughness=0.4, emission=None, strength=0.0, alpha=1.0):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    rgb = hex_rgb(base)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission:
        er = hex_rgb(emission)
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (*er, 1.0)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = max(0.15, strength * 0.45)
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    return m


def world_pos(px, py, z=0.0):
    wx = (px - 50.0) * SCALE
    wz = (py - TABLE_H / 2.0) * SCALE
    return Vector((wx, -wz, z))


def link(obj, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def finish_mesh(bm, name, material, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if material:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = Euler(rotation)
    link(obj, parent)
    return obj


def add_box(name, center, size, material, bevel=0.015, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', profile=0.5)
    return finish_mesh(bm, name, material, location=center, rotation=rot, parent=parent)


def add_cylinder(name, center, radius, depth, material, segments=24, parent=None, rot=(0, 0, 0), radius_top=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=radius, radius2=radius if radius_top is None else radius_top, depth=depth
    )
    return finish_mesh(bm, name, material, location=center, rotation=rot, parent=parent)


def add_sphere(name, center, radius, material, segments=16, rings=10, parent=None, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    return finish_mesh(bm, name, material, location=center, parent=parent)


def add_torus(name, center, major_r, minor_r, material, major_seg=32, minor_seg=8, parent=None, rot=(0, 0, 0), arc=math.tau):
    verts = []
    faces = []
    closed = abs(arc - math.tau) < 1e-4
    steps = major_seg if closed else major_seg + 1
    for i in range(steps):
        a = (arc * i) / major_seg
        for j in range(minor_seg):
            b = (math.tau * j) / minor_seg
            rr = major_r + math.cos(b) * minor_r
            verts.append((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * minor_r))
    for i in range(major_seg):
        if not closed and i >= major_seg:
            break
        ni = (i + 1) % steps if closed else i + 1
        if not closed and ni >= steps:
            continue
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            faces.append((i * minor_seg + j, ni * minor_seg + j, ni * minor_seg + nj, i * minor_seg + nj))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = center
    obj.rotation_euler = Euler(rot)
    link(obj, parent)
    return obj


def add_tube(name, points, radius, material, parent=None, segments=8):
    """Polyline tube built from connected cylinders/spheres (good for tentacles/arms)."""
    parent_obj = parent
    first = None
    for i in range(len(points) - 1):
        p0 = Vector(points[i])
        p1 = Vector(points[i + 1])
        d = p1 - p0
        if d.length < 1e-5:
            continue
        mid = (p0 + p1) * 0.5
        obj = add_cylinder(f'{name}_{i}', mid, radius, d.length, material, segments=segments, parent=parent_obj)
        obj.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        if first is None:
            first = obj
        add_sphere(f'{name}_j{i}', p1, radius * 1.02, material, segments=10, rings=6, parent=parent_obj)
    return first


def create_empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    link(obj, parent)
    return obj


def make_table_common(table_id, palette):
    """Build base, rails, flippers, slingshots, sensors and return parent/objects map."""
    play_mat = mat(f'{table_id}_playfield', palette['play'], metallic=0.25, roughness=0.35)
    rail_mat = mat(f'{table_id}_rail', palette['rail'], metallic=0.85, roughness=0.22)
    dark_mat = mat(f'{table_id}_dark', palette['dark'], metallic=0.55, roughness=0.4)
    glow_a = mat(f'{table_id}_glowA', palette['accent'], metallic=0.1, roughness=0.2, emission=palette['accent'], strength=4.0)
    glow_b = mat(f'{table_id}_glowB', palette['accent2'], metallic=0.1, roughness=0.2, emission=palette['accent2'], strength=3.5)
    rubber = mat(f'{table_id}_rubber', '#12151f', metallic=0.05, roughness=0.85)
    chrome = mat('shared_chrome', '#dfe9fb', metallic=1.0, roughness=0.16)

    root = create_empty(f'{table_id}_Root')
    # Cabinet / playfield base slab.
    add_box(f'{table_id}_Cabinet', world_pos(50, 83.33, -0.11), (2.22, 3.52, 0.16), dark_mat, bevel=0.06, parent=root)
    add_box(f'{table_id}_Apron', world_pos(50, 154, -0.02), (2.02, 0.42, 0.08), dark_mat, bevel=0.03, parent=root)
    add_box(f'{table_id}_Playfield', world_pos(50, 82, -0.025), (2.0, 3.28, 0.05), play_mat, bevel=0.02, parent=root)

    # Side rails (boxes follow table length).
    add_box(f'{table_id}_RailL', world_pos(-0.5, 86, 0.06), (0.11, 3.45, 0.16), rail_mat, bevel=0.03, parent=root)
    add_box(f'{table_id}_RailR', world_pos(100.5, 86, 0.06), (0.11, 3.45, 0.16), rail_mat, bevel=0.03, parent=root)
    add_box(f'{table_id}_RailTop', world_pos(50, -2.2, 0.06), (2.1, 0.12, 0.16), rail_mat, bevel=0.03, parent=root)
    add_box(f'{table_id}_RailBottom', world_pos(50, 169.4, 0.06), (2.1, 0.12, 0.16), rail_mat, bevel=0.03, parent=root)
    # Plunger lane divider.
    add_box(f'{table_id}_LaneDivider', world_pos(90, 100.8, 0.035), (0.055, 2.65, 0.09), rail_mat, bevel=0.015, parent=root)
    # Curved top rail segments.
    for i in range(12):
        a1 = math.pi + math.pi * i / 12
        a2 = math.pi + math.pi * (i + 1) / 12
        p1 = world_pos(50 + math.cos(a1) * 49, 50 + math.sin(a1) * 49, 0.045)
        p2 = world_pos(50 + math.cos(a2) * 49, 50 + math.sin(a2) * 49, 0.045)
        mid = (p1 + p2) * 0.5
        d = p2 - p1
        seg = add_box(f'{table_id}_Arc{i}', mid, (0.075, d.length + 0.02, 0.1), rail_mat, bevel=0.02, parent=root)
        ang = math.atan2(d.y, d.x)
        seg.rotation_euler = Euler((0, 0, ang))

    # Glowing side inlays + drain arrows.
    for side in (-1, 1):
        add_box(f'{table_id}_Inlay{side}', world_pos(50 + side * 47, 96, 0.012), (0.03, 1.5, 0.015), glow_a, bevel=0.008, parent=root)
    for i in range(4):
        add_box(f'{table_id}_Chevron{i}', world_pos(50, 122 + i * 8, 0.012), (0.28 - i * 0.03, 0.035, 0.012), glow_b, bevel=0.008, parent=root, rot=(0, 0, 0.78 if i % 2 == 0 else -0.78))

    # Slingshots.
    for idx, (px, py) in enumerate([(22, 118), (78, 118)]):
        add_cylinder(f'{table_id}_Sling{idx}', world_pos(px, py, 0.08), 0.085, 0.11, glow_b, segments=18, parent=root)
        add_cylinder(f'{table_id}_SlingCap{idx}', world_pos(px, py, 0.145), 0.055, 0.04, chrome, segments=16, parent=root)

    # Flippers: local mesh along +X with pivot at origin.
    flipper_mat = mat(f'{table_id}_flipper', palette['flipper'], metallic=0.4, roughness=0.3, emission=palette['flipper'], strength=0.7)
    objects = {}
    for side, px, name in [('left', 30, 'FlipperL'), ('right', 70, 'FlipperR')]:
        pivot = world_pos(px, 138, 0.1)
        bm = bmesh.new()
        # tapered blade
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector((0.30, 0.075, 0.045)), verts=bm.verts)
        bmesh.ops.translate(bm, vec=Vector((0.145, 0, 0)), verts=bm.verts)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.025, segments=2, affect='EDGES', profile=0.5)
        flipper = finish_mesh(bm, name, flipper_mat, location=pivot, parent=root)
        # rubber band slightly larger under blade
        add_box(f'{name}_Rubber', (0.145, 0, -0.006), (0.31, 0.09, 0.02), rubber, bevel=0.02, parent=flipper)
        add_cylinder(f'{name}_Pivot', (0, 0, 0), 0.055, 0.075, chrome, segments=16, parent=flipper)
        objects[name] = flipper

    # Ball guide inserts around bottom lanes.
    for side in (-1, 1):
        add_box(f'{table_id}_Guide{side}', world_pos(50 + side * 27, 143, 0.02), (0.34, 0.036, 0.04), rail_mat, bevel=0.015, parent=root, rot=(0, 0, side * -0.26))
    return root, objects, {
        'play': play_mat, 'rail': rail_mat, 'dark': dark_mat,
        'glowA': glow_a, 'glowB': glow_b, 'chrome': chrome, 'rubber': rubber
    }


def add_bumpers(root, mats, table_id, positions, accent_mat):
    objects = []
    for i, (px, py) in enumerate(positions):
        node = create_empty(f'Bumper_{i}', world_pos(px, py, 0.0), parent=root)
        add_cylinder(f'Bumper_{i}_Base', (0, 0, 0.05), 0.11, 0.10, mats['dark'], segments=20, parent=node)
        add_torus(f'Bumper_{i}_Ring', (0, 0, 0.115), 0.075, 0.022, accent_mat, major_seg=24, minor_seg=8, parent=node)
        add_cylinder(f'Bumper_{i}_Cap', (0, 0, 0.15), 0.045, 0.05, mats['chrome'], segments=16, parent=node)
        add_sphere(f'Bumper_{i}_Dome', (0, 0, 0.16), 0.048, accent_mat, segments=14, rings=8, parent=node, scale=(1, 1, 0.65))
        objects.append(node)
    return objects


def add_targets(root, mats, prefix, positions, accent_mat):
    nodes = []
    for i, (px, py) in enumerate(positions):
        node = create_empty(f'Target_{i}', world_pos(px, py, 0.0), parent=root)
        add_box(f'{prefix}_Target{i}', (0, 0, 0.06), (0.105, 0.05, 0.11), accent_mat, bevel=0.018, parent=node)
        add_box(f'{prefix}_TargetCap{i}', (0, 0, 0.12), (0.075, 0.035, 0.028), mats['chrome'], bevel=0.01, parent=node)
        nodes.append(node)
    return nodes


def add_spinner(root, mats, px, py, accent_mat, style='disc'):
    node = create_empty('Spinner', world_pos(px, py, 0.0), parent=root)
    if style == 'vinyl':
        add_cylinder('Spinner_Disc', (0, 0, 0.055), 0.22, 0.035, mats['dark'], segments=36, parent=node)
        for r in (0.07, 0.11, 0.15, 0.19):
            add_torus(f'Spinner_Groove{r}', (0, 0, 0.075), r, 0.006, mats['rail'], major_seg=36, minor_seg=6, parent=node)
        add_cylinder('Spinner_Label', (0, 0, 0.08), 0.07, 0.02, accent_mat, segments=24, parent=node)
        add_cylinder('Spinner_Spindle', (0, 0, 0.11), 0.018, 0.09, mats['chrome'], segments=12, parent=node)
    elif style == 'gear':
        add_cylinder('Spinner_Gear', (0, 0, 0.08), 0.17, 0.05, accent_mat, segments=18, parent=node)
        for i in range(10):
            a = math.tau * i / 10
            tooth = add_box(f'Spinner_Tooth{i}', (math.cos(a) * 0.19, math.sin(a) * 0.19, 0.08), (0.06, 0.045, 0.055), accent_mat, bevel=0.012, parent=node)
            tooth.rotation_euler = Euler((0, 0, a))
        add_cylinder('Spinner_Center', (0, 0, 0.11), 0.055, 0.045, mats['chrome'], segments=16, parent=node)
    else:
        add_cylinder('Spinner_Ring', (0, 0, 0.075), 0.16, 0.04, accent_mat, segments=26, parent=node)
        add_torus('Spinner_Halo', (0, 0, 0.1), 0.185, 0.018, mats['chrome'], major_seg=26, minor_seg=6, parent=node)
        add_cylinder('Spinner_Core', (0, 0, 0.115), 0.045, 0.05, mats['chrome'], segments=14, parent=node)
    return node


def add_saucer(root, mats, name, px, py, accent_mat):
    node = create_empty(name, world_pos(px, py, 0.0), parent=root)
    add_cylinder(f'{name}_Well', (0, 0, 0.03), 0.13, 0.035, mats['dark'], segments=26, parent=node)
    add_torus(f'{name}_Ring', (0, 0, 0.07), 0.12, 0.022, accent_mat, major_seg=28, minor_seg=8, parent=node)
    add_torus(f'{name}_RingOuter', (0, 0, 0.045), 0.15, 0.015, mats['rail'], major_seg=28, minor_seg=6, parent=node)
    return node


def add_gate(root, mats, px, py, accent_mat):
    node = create_empty('Gate', world_pos(px, py, 0.04), parent=root)
    add_box('Gate_Arm', (0.11, 0, 0.06), (0.28, 0.045, 0.05), accent_mat, bevel=0.015, parent=node)
    add_cylinder('Gate_Hinge', (0, 0, 0.05), 0.045, 0.09, mats['chrome'], segments=14, parent=node)
    return node


def add_cannon(root, mats, px, py, accent_mat):
    node = create_empty('Cannon', world_pos(px, py, 0.0), parent=root)
    add_cylinder('Cannon_Base', (0, 0, 0.05), 0.11, 0.09, mats['dark'], segments=18, parent=node)
    barrel = add_cylinder('Cannon_Barrel', (0, 0, 0.12), 0.065, 0.34, mats['chrome'], segments=18, parent=node)
    barrel.rotation_euler = Euler((math.radians(58), 0, math.radians(-28)))
    add_torus('Cannon_Ring', (0, 0, 0.075), 0.095, 0.02, accent_mat, major_seg=22, minor_seg=8, parent=node)
    return node


def add_orbit_centerpiece(root, mats, palette):
    center = create_empty('Centerpiece', world_pos(50, 68, 0.0), parent=root)
    add_torus('Center_Orbit', (0, 0, 0.16), 0.42, 0.024, mats['glowA'], major_seg=40, minor_seg=8, parent=center)
    add_torus('Center_Orbit2', (0.04, 0.02, 0.22), 0.30, 0.016, mats['glowB'], major_seg=34, minor_seg=6, parent=center)
    add_sphere('Center_Planet', (0, 0, 0.24), 0.12, mat('orbital_planet', '#2468c8', metallic=0.3, roughness=0.25, emission='#1c6cff', strength=1.2), segments=22, rings=12, parent=center)
    # Satellite
    sat = create_empty('Center_Sat', (0.33, -0.05, 0.26), parent=center)
    add_sphere('Sat_Body', (0, 0, 0), 0.055, mats['chrome'], segments=14, rings=8, parent=sat)
    add_box('Sat_PanelL', (-0.12, 0, 0), (0.14, 0.045, 0.012), mats['glowA'], bevel=0.008, parent=sat)
    add_box('Sat_PanelR', (0.12, 0, 0), (0.14, 0.045, 0.012), mats['glowA'], bevel=0.008, parent=sat)
    add_cylinder('Sat_Antenna', (0, 0, 0.09), 0.008, 0.12, mats['chrome'], segments=8, parent=sat)
    # Floating crystal markers
    for i in range(6):
        a = math.tau * i / 6
        add_sphere(f'Center_Star{i}', (math.cos(a) * 0.54, math.sin(a) * 0.54, 0.12), 0.022, mats['glowB'], segments=8, rings=5, parent=center)
    return center


def add_clockwork_centerpiece(root, mats, palette):
    center = create_empty('Centerpiece', world_pos(50, 64, 0.0), parent=root)
    brass = mat('clock_brass', '#d9a441', metallic=0.95, roughness=0.24)
    add_torus('Center_Astrolabe', (0, 0, 0.12), 0.46, 0.024, brass, major_seg=40, minor_seg=8, parent=center)
    add_torus('Center_Astrolabe2', (0, 0, 0.17), 0.34, 0.018, mats['glowA'], major_seg=32, minor_seg=6, parent=center)
    gear = create_empty('Center_Gear', (0, 0, 0.2), parent=center)
    add_cylinder('Center_GearDisc', (0, 0, 0), 0.17, 0.045, brass, segments=22, parent=gear)
    add_torus('Center_GearRing', (0, 0, 0.02), 0.12, 0.018, mats['glowB'], major_seg=24, minor_seg=6, parent=gear)
    for i in range(12):
        a = math.tau * i / 12
        tooth = add_box(f'Center_GearTooth{i}', (math.cos(a) * 0.2, math.sin(a) * 0.2, 0), (0.06, 0.045, 0.045), brass, bevel=0.01, parent=gear)
        tooth.rotation_euler = Euler((0, 0, a))
    add_cylinder('Center_Pin', (0, 0, 0.05), 0.04, 0.08, mats['chrome'], segments=14, parent=gear)
    # Pendulum
    pend = create_empty('Center_Pendulum', (0.36, 0.02, 0.14), parent=center)
    add_box('Center_PendArm', (-0.16, 0, -0.02), (0.36, 0.035, 0.025), brass, bevel=0.01, parent=pend)
    add_cylinder('Center_Weight', (-0.34, 0, -0.02), 0.065, 0.035, brass, segments=18, parent=pend)
    # Bell
    add_cylinder('Center_Bell', (-0.38, -0.22, 0.12), 0.1, 0.16, brass, segments=18, radius_top=0.045, parent=center)
    add_sphere('Center_BellClapper', (-0.38, -0.22, 0.03), 0.035, mats['chrome'], segments=10, rings=6, parent=center)
    return center


def add_abyssal_centerpiece(root, mats, palette):
    center = create_empty('Centerpiece', world_pos(50, 64, 0.0), parent=root)
    shell_mat = mat('abyssal_shell', '#e8d8b8', metallic=0.35, roughness=0.3, emission='#62f5b5', strength=0.35)
    pearl_mat = mat('abyssal_pearl', '#eafff8', metallic=0.2, roughness=0.12, emission='#9af2ff', strength=0.8)
    add_sphere('Center_Pearl', (0, 0, 0.16), 0.13, pearl_mat, segments=26, rings=16, parent=center)
    for i in range(5):
        r = 0.18 + i * 0.045
        add_torus(f'Center_Shell{i}', (0.02 * i, 0.015 * i, 0.11 + i * 0.014), r, 0.023 - i * 0.002, shell_mat, major_seg=32, minor_seg=7, parent=center, arc=math.tau * (0.62 + i * 0.06), rot=(0, 0, i * 0.55))
    # Tentacles curling around
    for side in (-1, 1):
        pts = []
        for i in range(7):
            t = i / 6
            pts.append(Vector((side * (0.24 + t * 0.36), -0.2 + t * 0.62, 0.06 + math.sin(t * math.pi) * 0.2)))
        add_tube(f'Center_Tentacle{side}', pts, 0.038, mat(f'abyssal_tentacle{side}', '#2f6f7e', metallic=0.3, roughness=0.35, emission='#1d8f9e', strength=0.8), parent=center)
    for i in range(8):
        a = math.tau * i / 8
        add_sphere(f'Center_Bubble{i}', (math.cos(a) * 0.58, math.sin(a) * 0.58, 0.13 + (i % 2) * 0.11), 0.027, pearl_mat, segments=10, rings=6, parent=center)
    return center


def add_vinyl_centerpiece(root, mats, palette):
    center = create_empty('Centerpiece', world_pos(50, 60, 0.0), parent=root)
    add_cylinder('Center_Deck', (0, 0, 0.04), 0.6, 0.06, mats['dark'], segments=36, parent=center)
    add_cylinder('Center_Record', (0, 0, 0.08), 0.34, 0.035, mat('vinyl_record', '#11131c', metallic=0.45, roughness=0.25), segments=40, parent=center)
    for r in (0.11, 0.17, 0.23, 0.29):
        add_torus(f'Center_Groove{r}', (0, 0, 0.102), r, 0.006, mats['glowA'], major_seg=36, minor_seg=6, parent=center)
    add_cylinder('Center_Label', (0, 0, 0.105), 0.095, 0.02, mats['glowB'], segments=24, parent=center)
    add_cylinder('Center_Spindle', (0, 0, 0.13), 0.018, 0.05, mats['chrome'], segments=10, parent=center)
    # Tonearm
    arm = create_empty('Center_Tonearm', (0.46, -0.24, 0.12), parent=center)
    add_cylinder('Center_ArmBase', (0, 0, 0), 0.06, 0.06, mats['chrome'], segments=16, parent=arm)
    add_box('Center_ArmTube', (-0.22, 0.16, 0.035), (0.5, 0.035, 0.035), mats['chrome'], bevel=0.012, parent=arm, rot=(0, 0, 0.65))
    add_cylinder('Center_Head', (-0.43, 0.33, 0.03), 0.045, 0.03, mats['glowB'], segments=14, parent=arm)
    # Speakers
    for side in (-1, 1):
        spk = add_box(f'Center_Speaker{side}', (side * 0.7, -0.15, 0.13), (0.24, 0.5, 0.18), mats['dark'], bevel=0.035, parent=center)
        for k, rr in enumerate((0.075, 0.035)):
            add_cylinder(f'Center_Cone{side}{k}', (0, k * 0.16 - 0.08, 0.1), rr, 0.035, mats['glowA'] if k == 0 else mats['chrome'], segments=20, parent=spk)
    # Equalizer bars
    for i in range(7):
        h = 0.1 + (i % 3) * 0.07
        add_box(f'Center_Eq{i}', (-0.45 + i * 0.15, 0.55, 0.08 + h / 2), (0.07, 0.06, h), mats['glowA'] if i % 2 == 0 else mats['glowB'], bevel=0.012, parent=center)
    return center


def build_table(table_id, palette, spec, with_render=False):
    reset_scene()
    root, flippers, mats = make_table_common(table_id, palette)
    accent_mat = mats['glowB'] if table_id in ('orbital',) else mats['glowA']
    add_bumpers(root, mats, table_id, spec['bumpers'], mats['glowA'] if table_id in ('clockwork', 'abyssal') else mats['glowB'])
    add_targets(root, mats, table_id, spec['targets'], accent_mat)
    add_spinner(root, mats, *spec['spinner'], mats['glowA'], style=spec.get('spinner_style', 'disc'))
    add_saucer(root, mats, 'Saucer', *spec['saucer'], mats['glowB'])
    if spec.get('cannon'):
        add_cannon(root, mats, *spec['cannon'], mats['glowA'])
    if spec.get('gate'):
        add_gate(root, mats, *spec['gate'], mats['glowB'])
    if table_id == 'orbital':
        add_orbit_centerpiece(root, mats, palette)
    elif table_id == 'clockwork':
        add_clockwork_centerpiece(root, mats, palette)
    elif table_id == 'abyssal':
        add_abyssal_centerpiece(root, mats, palette)
    elif table_id == 'vinyl':
        add_vinyl_centerpiece(root, mats, palette)

    # Rollover inserts / lane lights (decorative rings).
    for i, (px, py) in enumerate(spec.get('lanes', [])):
        add_torus(f'{table_id}_LaneLight{i}', world_pos(px, py, 0.03), 0.09, 0.015, mats['glowA'], major_seg=20, minor_seg=6, parent=root)
        add_cylinder(f'{table_id}_LaneGlow{i}', world_pos(px, py, 0.012), 0.07, 0.012, mats['glowB'], segments=18, parent=root)

    # Export GLB.
    glb_path = os.path.join(MODELS, f'{table_id}.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=glb_path, export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_cameras=False, export_lights=False
    )
    print(f'[pinball] exported {glb_path} ({os.path.getsize(glb_path)} bytes)')

    if with_render:
        scene = bpy.context.scene
        # World
        world = bpy.data.worlds.new('World')
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes['Background']
        bg.inputs['Color'].default_value = (*hex_rgb(palette['bg']), 1.0)
        bg.inputs['Strength'].default_value = 0.18
        # Camera
        cam_data = bpy.data.cameras.new('PreviewCam')
        cam_data.lens = 52
        cam = bpy.data.objects.new('PreviewCam', cam_data)
        scene.collection.objects.link(cam)
        target = Vector((0, -0.02, 0.03))
        cam.location = Vector((0.35, -2.55, 2.75))
        direction = target - cam.location
        cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        scene.camera = cam
        # Lights
        def add_area(name, loc, energy, size, color):
            data = bpy.data.lights.new(name, 'AREA')
            data.energy = energy
            data.size = size
            data.color = hex_rgb(color)
            obj = bpy.data.objects.new(name, data)
            obj.location = Vector(loc)
            obj.rotation_euler = (Vector((0, 0, 0)) - obj.location).to_track_quat('-Z', 'Y').to_euler()
            scene.collection.objects.link(obj)
        add_area('Key', (1.8, -1.8, 3.4), 180, 2.5, '#dff4ff')
        add_area('Fill', (-2.2, -0.6, 2.6), 85, 2.2, palette['accent'])
        add_area('Rim', (0.5, 2.4, 2.4), 110, 1.8, palette['accent2'])
        scene.render.filepath = os.path.join(RENDERS, f'{table_id}.png')
        bpy.ops.render.render(write_still=True)
        print(f'[pinball] rendered {scene.render.filepath}')


TABLES = {
    'orbital': {
        'palette': {'play': '#0c1736', 'rail': '#7fa7d9', 'dark': '#0c1226', 'accent': '#6ee7ff', 'accent2': '#ff7d92', 'flipper': '#ff5f86', 'bg': '#060818'},
        'bumpers': [(30, 58), (58, 52), (44, 38)],
        'targets': [(18, 88), (74, 96)],
        'spinner': (50, 86),
        'saucer': (50, 112),
        'lanes': [(30, 25), (50, 17), (70, 25)]
    },
    'clockwork': {
        'palette': {'play': '#1a1326', 'rail': '#d9b25f', 'dark': '#140e1e', 'accent': '#ffd166', 'accent2': '#b886ff', 'flipper': '#f2a93b', 'bg': '#0d0714'},
        'bumpers': [(28, 56), (62, 48), (46, 34)],
        'targets': [(22, 92), (42, 88), (62, 92)],
        'spinner': (50, 76),
        'spinner_style': 'gear',
        'saucer': (76, 68),
        'gate': (78, 46),
        'lanes': []
    },
    'abyssal': {
        'palette': {'play': '#07202b', 'rail': '#63c9cf', 'dark': '#06161f', 'accent': '#62f5b5', 'accent2': '#3aa8ff', 'flipper': '#2ed6b0', 'bg': '#031018'},
        'bumpers': [(26, 54), (52, 44), (74, 56)],
        'targets': [(22, 88), (38, 82), (56, 82), (72, 88)],
        'spinner': (50, 64),
        'saucer': (50, 112),
        'cannon': (78, 102),
        'lanes': [(30, 24), (70, 24)]
    },
    'vinyl': {
        'palette': {'play': '#160f24', 'rail': '#d8a8ff', 'dark': '#0f0a1a', 'accent': '#ff8fc4', 'accent2': '#ffd166', 'flipper': '#ff6aa8', 'bg': '#0a0614'},
        'bumpers': [(26, 54), (52, 44), (74, 54)],
        'targets': [(20, 86), (38, 80), (58, 80), (76, 86)],
        'spinner': (50, 62),
        'spinner_style': 'vinyl',
        'saucer': (50, 112),
        'lanes': []
    }
}


def main():
    only, render = parse_args()
    for table_id, spec in TABLES.items():
        if only and table_id != only:
            continue
        build_table(table_id, spec['palette'], spec, with_render=render)


if __name__ == '__main__':
    main()
