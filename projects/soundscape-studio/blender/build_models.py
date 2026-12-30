#!/usr/bin/env python3
"""Soundscape Studio 3D — Blender 5.3.1 model generator.

Builds `models/soundscape.glb`: a floating glass-garden diorama with six
ambient zones (rain, forest, ocean, fire, night, stream) and a reactive
Sound Orb, plus hero/icon renders.

Usage:
  blender -b -P projects/soundscape-studio/blender/build_models.py
  blender -b -P projects/soundscape-studio/blender/build_models.py -- --no-render
  blender -b -P projects/soundscape-studio/blender/build_models.py -- --render-only
"""
import math
import os
import random
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
MODEL_PATH = PROJECT / 'models' / 'soundscape.glb'
RENDERS = HERE / 'renders'
random.seed(42)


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


def make_mat(name, color, metallic=0.0, roughness=0.45, alpha=1.0,
             emission=None, emission_strength=0.0, coat=0.0):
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
            mat.blend_method = 'BLEND'
        except Exception:
            pass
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
    obj.empty_display_size = 0.2
    return link(obj, parent)


def mesh_object(name, verts, faces, mat, parent=None, location=(0, 0, 0), smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    if mat is not None:
        obj.data.materials.append(mat)
    return link(obj, parent)


def bm_to_object(bm, name, mat, parent=None, location=(0, 0, 0), smooth=False):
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


def mat4(loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    m = Matrix.Translation(Vector(loc))
    m = m @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    m = m @ Matrix.Diagonal(Vector((scale[0], scale[1], scale[2], 1.0)))
    return m


def blobs(name, spheres, mat, parent=None, subdiv=2, smooth=True, location=(0, 0, 0)):
    """One mesh made of transformed icospheres: [(loc, scale), ...]."""
    bm = bmesh.new()
    for loc, scl in spheres:
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0, matrix=mat4(loc, scl))
    return bm_to_object(bm, name, mat, parent, location, smooth=smooth)


def cone_parts(name, parts, mat, parent=None, segments=8, smooth=False, location=(0, 0, 0)):
    """One mesh made of cones/cylinders: [(loc, r1, r2, depth, rot_z), ...]."""
    bm = bmesh.new()
    for loc, r1, r2, depth, rz in parts:
        m = mat4(loc, (1, 1, 1), (0, 0, rz or 0))
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                              radius1=r1, radius2=r2, depth=depth, matrix=m)
    return bm_to_object(bm, name, mat, parent, location, smooth=smooth)


def uv_sphere(name, radius, location, scale, mat, parent=None, segments=16, rings=10, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius,
                              matrix=mat4((0, 0, 0), scale))
    return bm_to_object(bm, name, mat, parent, location, smooth=smooth)


def lathe(name, profile, mat, parent=None, location=(0, 0, 0), segments=14, smooth=True, scale=(1, 1, 1)):
    verts = []
    n = segments
    for r, z in profile:
        for j in range(n):
            a = 2 * math.pi * j / n
            verts.append((math.cos(a) * r * scale[0], math.sin(a) * r * scale[1], z * scale[2]))
    faces = []
    rings = len(profile)
    for i in range(rings - 1):
        for j in range(n):
            nj = (j + 1) % n
            a = i * n + j
            b = i * n + nj
            c = (i + 1) * n + nj
            d = (i + 1) * n + j
            faces.append((a, b, c, d))
    return mesh_object(name, verts, faces, mat, parent, location, smooth=smooth)


def torus(name, major, minor, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), major_seg=48, minor_seg=8):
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
    obj = mesh_object(name, verts, faces, mat, parent, location, smooth=True)
    obj.rotation_euler = Euler(rotation)
    return obj


def ribbon_wave(name, length, width, amp, waves, mat, parent=None, location=(0, 0, 0), rot_z=0.0, segs=26):
    cols = 4
    verts = []
    for i in range(segs + 1):
        x = (i / segs - 0.5) * length
        for j in range(cols):
            y = (j / (cols - 1) - 0.5) * width
            z = amp * math.sin((i / segs) * math.pi * 2 * waves) * math.sin((j / (cols - 1)) * math.pi)
            verts.append((x, y, z))
    faces = []
    for i in range(segs):
        for j in range(cols - 1):
            a = i * cols + j
            b = a + 1
            c = a + cols + 1
            d = a + cols
            faces.append((a, b, c, d))
    obj = mesh_object(name, verts, faces, mat, parent, location, smooth=True)
    obj.rotation_euler = Euler((0, 0, rot_z))
    return obj


def ribbon_path(name, points, width, z, mat, parent=None, segs_per=8):
    """Flat curved ribbon along a 2D polyline (XY) at height z."""
    path = []
    for i in range(len(points) - 1):
        x0, y0 = points[i]
        x1, y1 = points[i + 1]
        for s in range(segs_per):
            t = s / segs_per
            t2 = t * t
            path.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, t2))
    path.append((points[-1][0], points[-1][1], 1.0))
    verts = []
    faces = []
    n = len(path)
    for i, (x, y, _) in enumerate(path):
        if i == 0:
            dx, dy = path[1][0] - x, path[1][1] - y
        elif i == n - 1:
            dx, dy = x - path[i - 1][0], y - path[i - 1][1]
        else:
            dx, dy = path[i + 1][0] - path[i - 1][0], path[i + 1][1] - path[i - 1][1]
        ln = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / ln, dx / ln
        w = width * (0.75 + 0.25 * math.sin(i / max(1, n - 1) * math.pi))
        verts.append((x + nx * w / 2, y + ny * w / 2, z))
        verts.append((x - nx * w / 2, y - ny * w / 2, z))
    for i in range(n - 1):
        a = i * 2
        faces.append((a, a + 1, a + 3, a + 2))
    return mesh_object(name, verts, faces, mat, parent, smooth=True)


def sail_mesh(name, mat, parent, location):
    verts = [(0, 0, 0), (0, 0, 0.62), (0.42, 0, 0.1)]
    faces = [(0, 1, 2)]
    return mesh_object(name, verts, faces, mat, parent, location, smooth=False)


def build_model():
    root = empty('DioramaRoot')

    mats = {
        'rock': make_mat('IslandRockMat', '#3c4a56', metallic=0.08, roughness=0.82),
        'rock_dark': make_mat('IslandDeepMat', '#26313d', metallic=0.08, roughness=0.86),
        'moss': make_mat('MossMat', '#4e815f', roughness=0.88),
        'moss_light': make_mat('MossLightMat', '#6faa78', roughness=0.86),
        'cloud': make_mat('CloudMat', '#dbeafe', roughness=0.82, emission='#bfe3ff', emission_strength=0.08),
        'drop': make_mat('DropMat', '#7dd3fc', roughness=0.25, emission='#38bdf8', emission_strength=0.55),
        'water': make_mat('WaterMat', '#1f7fa8', metallic=0.15, roughness=0.12, alpha=0.78, emission='#0ea5e9', emission_strength=0.1, coat=0.6),
        'wave': make_mat('WaveMat', '#7dd3fc', roughness=0.2, alpha=0.72, emission='#22d3ee', emission_strength=0.3),
        'trunk': make_mat('TrunkMat', '#6b4a34', roughness=0.82),
        'pine': make_mat('PineMat', '#1f7a5a', roughness=0.78),
        'leaf': make_mat('LeafMat', '#45b97c', roughness=0.76),
        'bush': make_mat('BushMat', '#5ec98c', roughness=0.78),
        'stone': make_mat('RockMat', '#5a6470', roughness=0.84),
        'hull': make_mat('BoatHullMat', '#b06a3c', roughness=0.55),
        'sail': make_mat('SailMat', '#f8fafc', roughness=0.7, emission='#e0f2fe', emission_strength=0.2),
        'fire_outer': make_mat('FireOuterMat', '#ff5a00', roughness=0.35, emission='#ff4b00', emission_strength=1.9),
        'fire_inner': make_mat('FireInnerMat', '#ffd43b', roughness=0.3, emission='#ffcc33', emission_strength=2.6),
        'fire_glow': make_mat('FireGlowMat', '#ff8c2e', roughness=0.4, emission='#ff7a00', emission_strength=0.9),
        'smoke': make_mat('SmokeMat', '#94a3b8', roughness=1.0, alpha=0.34),
        'moon': make_mat('MoonMat', '#ffe8a3', roughness=0.5, emission='#ffd98a', emission_strength=1.7),
        'star': make_mat('StarMat', '#dbeafe', roughness=0.4, emission='#bfdbfe', emission_strength=1.2),
        'firefly': make_mat('FireflyMat', '#eaff8a', roughness=0.3, emission='#bef264', emission_strength=2.3),
        'stream': make_mat('StreamMat', '#22a6d6', metallic=0.1, roughness=0.1, alpha=0.82, emission='#22d3ee', emission_strength=0.22),
        'orb_glass': make_mat('OrbGlassMat', '#a5f3fc', metallic=0.2, roughness=0.05, alpha=0.42, emission='#67e8f9', emission_strength=0.1, coat=0.8),
        'orb_core': make_mat('OrbCoreMat', '#67e8f9', roughness=0.2, emission='#22d3ee', emission_strength=2.2),
        'orb_ring': make_mat('OrbRingMat', '#ffd166', roughness=0.25, emission='#ffd166', emission_strength=2.2),
        'orb_ring2': make_mat('OrbRingAltMat', '#c4b5fd', roughness=0.25, emission='#a78bfa', emission_strength=2.2),
        'glass_rim': make_mat('RimGlassMat', '#bff3ff', roughness=0.08, metallic=0.2, alpha=0.22, emission='#67e8f9', emission_strength=0.12),
    }

    # ------------------------------------------------------------------ island
    island = empty('Island', root)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=0.84, radius2=1.0, depth=0.66,
                          matrix=mat4((0, 0, 0.22), (3.9, 2.5, 1.0)))
    bm_to_object(bm, 'Island_Top', mats['rock'], island, smooth=False)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.42, radius2=0.86, depth=0.78,
                          matrix=mat4((0, 0, -0.46), (3.7, 2.4, 1.0)))
    bm_to_object(bm, 'Island_Mid', mats['rock_dark'], island, smooth=False)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0, matrix=mat4((0.05, 0.02, -1.06), (1.9, 1.25, 0.36)))
    bm_to_object(bm, 'Island_Keel', mats['rock_dark'], island, smooth=False)
    # moss plateau
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28, radius1=1.0, radius2=0.97, depth=0.1,
                          matrix=mat4((0, 0, 0.585), (3.82, 2.42, 1.0)))
    bm_to_object(bm, 'Island_Moss', mats['moss'], island, smooth=True)
    # moss patches & pebbles
    blobs('Island_MossPatch_A', [((-3.0, 0.9, 0.64), (0.45, 0.3, 0.04)), ((-2.75, 0.6, 0.64), (0.3, 0.22, 0.035))], mats['moss_light'], island)
    blobs('Island_MossPatch_B', [((1.3, 1.45, 0.64), (0.5, 0.28, 0.04)), ((0.95, 1.6, 0.64), (0.28, 0.2, 0.035))], mats['moss_light'], island)
    blobs('Island_MossPatch_C', [((-0.2, -1.1, 0.64), (0.55, 0.3, 0.04))], mats['moss_light'], island)
    torus('Island_GlassRim', 1.0, 0.035, mats['glass_rim'], root,
          location=(0, 0, 0.585), rotation=(0, 0, 0)).scale = Vector((3.86, 2.46, 1.0))

    # ------------------------------------------------------------------ rain zone
    zr = empty('ZoneRain', root)
    blobs('Rain_Cloud',
          [((-0.55, 0.05, 0.0), (0.62, 0.5, 0.42)),
           ((0.0, 0.05, 0.22), (0.7, 0.56, 0.5)),
           ((0.58, 0.02, 0.02), (0.6, 0.48, 0.4)),
           ((0.15, -0.18, 0.06), (0.52, 0.42, 0.38)),
           ((-0.22, -0.1, -0.08), (0.5, 0.4, 0.32))],
          mats['cloud'], zr, subdiv=2, location=(-2.35, 1.02, 2.36))
    drops = []
    for i in range(18):
        x = -3.22 + random.random() * 1.72
        y = 0.35 + random.random() * 1.12
        z = 0.82 + random.random() * 1.22
        drops.append((x, y, z))
    for i, (x, y, z) in enumerate(drops):
        blobs(f'Rain_Drop_{i}', [((0, 0, 0), (0.036, 0.036, 0.115))], mats['drop'], zr, subdiv=1, location=(x, y, z))
    # puddle + ripples
    blobs('Rain_Puddle', [((0, 0, 0), (0.68, 0.44, 0.035))], mats['water'], zr, subdiv=2, location=(-2.32, 0.2, 0.665))
    torus('Rain_Ripple_0', 0.3, 0.016, mats['wave'], zr, location=(-2.38, 0.2, 0.695), rotation=(0, 0, 0))
    torus('Rain_Ripple_1', 0.5, 0.013, mats['wave'], zr, location=(-2.24, 0.16, 0.69), rotation=(0, 0, 0))

    # ------------------------------------------------------------------ forest zone
    zf = empty('ZoneForest', root)
    # pine A
    cone_parts('Forest_PineA_Trunk', [((0, 0, 0.78), 0.1, 0.08, 0.55, 0)], mats['trunk'], zf, segments=8, location=(-1.08, 1.02, 0))
    cone_parts('Forest_PineA_Leaves', [
        ((0, 0, 1.08), 0.52, 0.0, 0.62, 0),
        ((0, 0, 1.46), 0.42, 0.0, 0.56, 0.2),
        ((0, 0, 1.82), 0.31, 0.0, 0.48, 0.4)], mats['pine'], zf, segments=9, smooth=False, location=(-1.08, 1.02, 0))
    # pine B
    cone_parts('Forest_PineB_Trunk', [((0, 0, 0.74), 0.09, 0.075, 0.5, 0)], mats['trunk'], zf, segments=8, location=(-0.22, 1.35, 0))
    cone_parts('Forest_PineB_Leaves', [
        ((0, 0, 1.0), 0.46, 0.0, 0.56, 0),
        ((0, 0, 1.35), 0.37, 0.0, 0.5, 0.25),
        ((0, 0, 1.68), 0.27, 0.0, 0.42, 0.5)], mats['pine'], zf, segments=9, smooth=False, location=(-0.22, 1.35, 0))
    # round tree
    cone_parts('Forest_TreeRound_Trunk', [((0, 0, 0.82), 0.11, 0.085, 0.62, 0)], mats['trunk'], zf, segments=8, location=(0.48, 0.82, 0))
    blobs('Forest_TreeRound_Leaves', [
        ((0, 0, 1.38), (0.52, 0.5, 0.44)),
        ((-0.28, 0.1, 1.2), (0.34, 0.32, 0.3)),
        ((0.3, -0.06, 1.24), (0.34, 0.33, 0.3)),
        ((0.02, 0.06, 1.68), (0.34, 0.32, 0.28))], mats['leaf'], zf, subdiv=2, location=(0.48, 0.82, 0))
    blobs('Forest_Bush_A', [((0, 0, 0.76), (0.3, 0.26, 0.2)), ((0.24, 0.06, 0.72), (0.22, 0.2, 0.15))], mats['bush'], zf, location=(-0.62, 0.64, 0))
    blobs('Forest_Bush_B', [((0, 0, 0.74), (0.26, 0.23, 0.18)), ((-0.2, 0.08, 0.7), (0.18, 0.17, 0.13))], mats['bush'], zf, location=(0.98, 1.16, 0))

    # ------------------------------------------------------------------ ocean zone
    zo = empty('ZoneOcean', root)
    blobs('Ocean_Tray', [((0, 0, 0), (1.16, 0.82, 0.05))], mats['water'], zo, subdiv=3, location=(2.28, -0.28, 0.645))
    torus('Ocean_ShoreRing', 0.82, 0.03, mats['wave'], zo, location=(2.28, -0.28, 0.65)).scale = Vector((1.38, 0.98, 1.0))
    ribbon_wave('Ocean_Wave_A', 1.55, 0.26, 0.08, 2.0, mats['wave'], zo, location=(2.18, -0.62, 0.73), rot_z=0.12)
    ribbon_wave('Ocean_Wave_B', 1.3, 0.22, 0.07, 2.5, mats['wave'], zo, location=(2.44, -0.18, 0.75), rot_z=-0.18)
    ribbon_wave('Ocean_Wave_C', 1.0, 0.18, 0.055, 2.0, mats['wave'], zo, location=(2.06, 0.02, 0.72), rot_z=0.28)
    blobs('Ocean_Rock_A', [((0, 0, 0.78), (0.24, 0.2, 0.22)), ((0.16, 0.1, 0.72), (0.14, 0.13, 0.14))], mats['stone'], zo, subdiv=1, smooth=False, location=(3.14, -0.66, 0))
    blobs('Ocean_Rock_B', [((0, 0, 0.74), (0.2, 0.17, 0.18)), ((-0.14, 0.12, 0.7), (0.12, 0.11, 0.12))], mats['stone'], zo, subdiv=1, smooth=False, location=(1.62, -0.9, 0))
    # little sailboat
    boat = empty('Ocean_Boat', zo, location=(2.34, -0.14, 0.74))
    cone_parts('Ocean_Boat_Hull', [((0, 0, 0.04), 0.17, 0.22, 0.12, 0)], mats['hull'], boat, segments=4, smooth=False).scale = Vector((1.7, 0.8, 1.0))
    cone_parts('Ocean_Boat_Mast', [((0.02, 0, 0.28), 0.018, 0.014, 0.46, 0)], mats['trunk'], boat, segments=6)
    sail_mesh('Ocean_Boat_Sail', mats['sail'], boat, (0.03, 0, 0.24))

    # ------------------------------------------------------------------ fire zone
    zfi = empty('ZoneFire', root, location=(-1.58, -1.12, 0.66))
    for i in range(7):
        a = 2 * math.pi * i / 7
        blobs(f'Fire_Stone_{i}', [((0, 0, 0), (0.1, 0.085, 0.075))], mats['stone'], zfi, subdiv=1, smooth=False,
              location=(math.cos(a) * 0.34, math.sin(a) * 0.3, 0.02))
    for i, (rx, ry, rz, ang) in enumerate([(0.09, 0.46, 0, 0.3), (0.46, 0.09, 0, 1.2), (0.32, 0.32, 0, 2.2)]):
        obj = cone_parts(f'Fire_Log_{i}', [((0, 0, 0), 0.085, 0.075, 0.52, 0)], mats['trunk'], zfi, segments=8, smooth=True)
        obj.rotation_euler = Euler((math.radians(90), 0, ang))
        obj.location = Vector((0.02 * math.cos(ang), 0.02 * math.sin(ang), 0.12))
    lathe('Fire_FlameOuter', [(0.0, 0.0), (0.19, 0.04), (0.24, 0.16), (0.19, 0.33), (0.1, 0.5), (0.02, 0.66), (0.0, 0.72)],
          mats['fire_outer'], zfi, location=(0, 0, 0.14), segments=12)
    lathe('Fire_FlameInner', [(0.0, 0.0), (0.11, 0.03), (0.14, 0.12), (0.1, 0.26), (0.04, 0.4), (0.0, 0.46)],
          mats['fire_inner'], zfi, location=(0.02, 0.02, 0.16), segments=12)
    blobs('Fire_Glow', [((0, 0, 0), (0.42, 0.36, 0.12))], mats['fire_glow'], zfi, subdiv=2, location=(0, 0, 0.04))
    blobs('Fire_Smoke_0', [((0, 0, 0), (0.14, 0.13, 0.1))], mats['smoke'], zfi, location=(0.04, 0, 1.26))
    blobs('Fire_Smoke_1', [((0, 0, 0), (0.17, 0.15, 0.12))], mats['smoke'], zfi, location=(0.09, 0.04, 1.62))
    blobs('Fire_Smoke_2', [((0, 0, 0), (0.2, 0.18, 0.13))], mats['smoke'], zfi, location=(0.16, 0.06, 1.98))

    # ------------------------------------------------------------------ night zone
    zn = empty('ZoneNight', root, location=(0, 0, -0.35))
    uv_sphere('Night_Moon', 0.34, (2.65, 1.72, 2.92), (1, 1, 1), mats['moon'], zn, segments=20, rings=12)
    stars = [(0.75, 1.35, 2.66), (1.2, 1.0, 3.0), (1.65, 1.62, 3.12), (2.05, 1.25, 2.58), (3.05, 1.25, 2.55),
             (0.4, 1.8, 2.9), (1.9, 2.05, 2.86), (2.85, 2.0, 2.45), (3.2, 1.92, 3.05), (1.42, 2.22, 2.44)]
    for i, (x, y, z) in enumerate(stars):
        r = 0.045 + (i % 3) * 0.018
        blobs(f'Night_Star_{i}', [((0, 0, 0), (r, r, r))], mats['star'], zn, subdiv=1, smooth=False, location=(x, y, z))
    torus('Night_Halo', 0.5, 0.018, mats['star'], zn, location=(2.65, 1.72, 2.92), rotation=(1.15, 0.2, 0.0))
    for i in range(14):
        x = -1.9 + random.random() * 3.9
        y = -1.1 + random.random() * 2.4
        z = 1.05 + random.random() * 1.0
        r = 0.045 + random.random() * 0.022
        blobs(f'Night_Firefly_{i}', [((0, 0, 0), (r, r, r))], mats['firefly'], zn, subdiv=1, location=(x, y, z))

    # ------------------------------------------------------------------ stream zone
    zs = empty('ZoneStream', root)
    stream_pts = [(-0.62, 0.18), (-0.28, -0.28), (0.02, -0.78), (0.44, -1.28), (0.82, -1.72)]
    ribbon_path('Stream_Water', stream_pts, 0.4, 0.668, mats['stream'], zs)
    for i, (x, y, s) in enumerate([(-0.5, -0.1, 0.11), (-0.06, -0.55, 0.09), (0.3, -1.08, 0.12), (0.92, -1.5, 0.085)]):
        blobs(f'Stream_Stone_{i}', [((0, 0, 0), (s, s * 0.8, s * 0.55))], mats['stone'], zs, subdiv=1, smooth=False, location=(x, y, 0.7))
    blobs('Stream_Foam', [((0, 0, 0), (0.2, 0.08, 0.035)), ((0.24, -0.36, 0), (0.12, 0.07, 0.03))], mats['wave'], zs, location=(0.3, -1.06, 0.7))

    # ------------------------------------------------------------------ sound orb
    orb = empty('OrbRig', root, location=(0.35, -1.92, 1.0))
    uv_sphere('Orb_Glass', 0.45, (0, 0, 0), (1, 1, 1), mats['orb_glass'], orb, segments=22, rings=14)
    uv_sphere('Orb_Core', 0.21, (0, 0, 0), (1, 1, 1), mats['orb_core'], orb, segments=16, rings=10)
    torus('Orb_Ring_0', 0.55, 0.015, mats['orb_ring'], orb, rotation=(1.05, 0.15, 0.2))
    torus('Orb_Ring_1', 0.66, 0.013, mats['orb_ring2'], orb, rotation=(-0.7, 0.55, 0.6))
    torus('Orb_Ring_2', 0.77, 0.011, mats['orb_ring'], orb, rotation=(0.35, -0.95, 0.1))
    blobs('Orb_Base', [((0, 0, 0), (0.32, 0.26, 0.07))], mats['glass_rim'], orb, subdiv=2, location=(0, 0, -0.64))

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
    print(f'[soundscape] exported {filepath} ({os.path.getsize(filepath)} bytes)')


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


def setup_world(bg='#113229', floor_color='#0b1d19'):
    world = bpy.data.worlds.new('World')
    bpy.context.scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes['Background']
    node.inputs['Color'].default_value = rgba(bg)
    node.inputs['Strength'].default_value = 0.8
    floor_mat = make_mat('RenderFloor', floor_color, metallic=0.15, roughness=0.55)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -1.42))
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
    add_area('Key', (-2.6, -4.4, 6.2), 1100, 5.0, '#fff4e0', target=(0, 0, 0.6))
    add_area('Fill', (4.8, -2.2, 3.6), 520, 4.0, '#7dd3fc', target=(0.4, 0, 0.7))
    add_area('Rim', (1.4, 5.0, 5.0), 760, 4.2, '#a78bfa', target=(0, 0, 0.8))
    add_area('Warm', (-2.0, -2.2, 1.8), 280, 2.0, '#ffb347', target=(-1.6, -1.1, 0.9))
    add_area('Mint', (-4.0, 1.2, 3.4), 420, 3.0, '#5eead4', target=(-1.8, 0.8, 1.0))


def render_hero_and_icon():
    setup_world()
    lights()
    scene = bpy.context.scene
    setup_camera((0.5, -10.0, 6.2), (0.0, -0.15, 0.7), lens=46)
    os.makedirs(RENDERS, exist_ok=True)
    hero_path = os.path.join(RENDERS, 'hero.png')
    scene.render.filepath = hero_path
    bpy.ops.render.render(write_still=True)
    print(f'[soundscape] rendered {hero_path}')

    # square icon crop
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    cam = scene.camera
    old_loc, old_rot, old_lens = cam.location.copy(), cam.rotation_euler.copy(), cam.data.lens
    cam.data.lens = 48
    cam.location = Vector((0.35, -9.7, 7.0))
    cam.rotation_euler = (Vector((0.0, -0.1, 0.58)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    icon_path = os.path.join(RENDERS, 'icon.png')
    scene.render.filepath = icon_path
    bpy.ops.render.render(write_still=True)
    print(f'[soundscape] rendered {icon_path}')
    cam.location, cam.rotation_euler, cam.data.lens = old_loc, old_rot, old_lens


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    no_render = '--no-render' in argv
    render_only = '--render-only' in argv
    if render_only:
        reset_scene()
        build_model()
        render_hero_and_icon()
        return
    reset_scene()
    root, mats = build_model()
    export_glb(root, MODEL_PATH)
    if not no_render:
        render_hero_and_icon()


if __name__ == '__main__':
    main()
