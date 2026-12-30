#!/usr/bin/env python3
"""Build the Crochet Studio 3D assets with Blender 5.3.

Usage:
  blender -b -P projects/croquet/blender/build_models.py
  blender -b -P projects/croquet/blender/build_models.py -- --no-render
  blender -b -P projects/croquet/blender/build_models.py -- --render-only

Outputs:
  models/crochet.glb                 hook, yarn ball, practice props, 7 stitch tutorials (25 steps)
  blender/renders/hero.png
  blender/renders/stitches/<id>.png  seven square preview cards
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODELS = os.path.join(ROOT, 'models')
RENDERS = os.path.join(HERE, 'renders')
STITCH_RENDERS = os.path.join(RENDERS, 'stitches')
for folder in (MODELS, RENDERS, STITCH_RENDERS):
    os.makedirs(folder, exist_ok=True)


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return {
        'render': '--no-render' not in argv,
        'render_only': '--render-only' in argv,
    }


def s2l(value):
    c = value / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(color, alpha=1.0):
    h = color.lstrip('#')
    return (s2l(int(h[0:2], 16)), s2l(int(h[2:4], 16)), s2l(int(h[4:6], 16)), alpha)


def reset_scene(res_x=900, res_y=1000, samples=20):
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


def make_mat(name, color, metallic=0.0, roughness=0.4, alpha=1.0,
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


def create_empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.location = Vector(location)
    return link_obj(obj, parent)


def recalc(mesh):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def mesh_object(name, verts, faces, material, parent=None, smooth=True, location=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    recalc(mesh)
    if smooth and len(mesh.polygons):
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    if material is not None:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    return link_obj(obj, parent)


def revolve(name, profile, material, parent=None, location=(0, 0, 0), segments=40, rotation=(0, 0, 0)):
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
        ka, sa = rings[i]
        kb, sb = rings[i + 1]
        if ka == 'ring' and kb == 'ring':
            for j in range(segments):
                j2 = (j + 1) % segments
                faces.append((sa + j, sa + j2, sb + j2, sb + j))
        elif ka == 'pole' and kb == 'ring':
            for j in range(segments):
                j2 = (j + 1) % segments
                faces.append((sa, sb + j2, sb + j))
        elif ka == 'ring' and kb == 'pole':
            for j in range(segments):
                j2 = (j + 1) % segments
                faces.append((sa + j, sa + j2, sb))
    obj = mesh_object(name, verts, faces, material, parent=parent, location=location)
    obj.rotation_euler = Euler(rotation)
    return obj


def torus_geometry(major, minor, major_seg=32, minor_seg=8):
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
    return verts, faces


def catmull(points, samples=8, closed=False):
    pts = [Vector(p) for p in points]
    n = len(pts)
    if n < 2:
        return pts
    out = []
    if closed:
        for i in range(n):
            p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
            for s in range(samples):
                t = s / samples
                t2, t3 = t * t, t * t * t
                out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    else:
        for i in range(n - 1):
            p0 = pts[max(0, i - 1)]
            p1 = pts[i]
            p2 = pts[i + 1]
            p3 = pts[min(n - 1, i + 2)]
            for s in range(samples):
                t = s / samples
                t2, t3 = t * t, t * t * t
                out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
        out.append(pts[-1])
    return out


def add_tube_to_arrays(verts, faces, points, radius, closed=False, ring_seg=8, samples=7):
    path = catmull(points, samples=samples, closed=closed)
    n = len(path)
    if n < 2:
        return
    ref = Vector((0, 0, 1))
    rings = []
    prev_normal = None
    for i, p in enumerate(path):
        if closed:
            tang = (path[(i + 1) % n] - path[(i - 1) % n])
        else:
            tang = (path[min(n - 1, i + 1)] - path[max(0, i - 1)])
        if tang.length < 1e-6:
            tang = Vector((1, 0, 0))
        tang.normalize()
        if prev_normal is None:
            test = ref if abs(tang.dot(ref)) < 0.92 else Vector((0, 1, 0))
            normal = tang.cross(test)
        else:
            normal = prev_normal - tang * prev_normal.dot(tang)
            if normal.length < 1e-5:
                test = ref if abs(tang.dot(ref)) < 0.92 else Vector((0, 1, 0))
                normal = tang.cross(test)
        normal.normalize()
        binormal = tang.cross(normal).normalized()
        prev_normal = normal
        start = len(verts)
        for j in range(ring_seg):
            a = math.tau * j / ring_seg
            v = p + normal * (math.cos(a) * radius) + binormal * (math.sin(a) * radius)
            verts.append((v.x, v.y, v.z))
        rings.append(start)
    if closed:
        for i in range(n):
            a = rings[i]
            b = rings[(i + 1) % n]
            for j in range(ring_seg):
                j2 = (j + 1) % ring_seg
                faces.append((a + j, a + j2, b + j2, b + j))
    else:
        for i in range(n - 1):
            a = rings[i]
            b = rings[i + 1]
            for j in range(ring_seg):
                j2 = (j + 1) % ring_seg
                faces.append((a + j, a + j2, b + j2, b + j))
        # caps
        for end_idx, tang_sign in ((0, -1), (n - 1, 1)):
            center = path[end_idx] + (path[min(n - 1, 1)] - path[max(0, n - 2)]).normalized() * tang_sign * radius * 0.5
            cidx = len(verts)
            verts.append((center.x, center.y, center.z))
            ring = rings[end_idx]
            for j in range(ring_seg):
                j2 = (j + 1) % ring_seg
                if tang_sign < 0:
                    faces.append((cidx, ring + j2, ring + j))
                else:
                    faces.append((cidx, ring + j, ring + j2))


def yarn_object(name, curves, radius, material, parent=None):
    verts = []
    faces = []
    for curve in curves:
        pts, closed = curve if isinstance(curve, tuple) and len(curve) == 2 and isinstance(curve[1], bool) else (curve, False)
        add_tube_to_arrays(verts, faces, pts, radius, closed=closed)
    return mesh_object(name, verts, faces, material, parent=parent)


def rotate_z(points, angle, cx=0.0, cy=0.0):
    ca, sa = math.cos(angle), math.sin(angle)
    out = []
    for x, y, z in points:
        dx, dy = x - cx, y - cy
        out.append((cx + dx * ca - dy * sa, cy + dx * sa + dy * ca, z))
    return out


def v_paths(cx, cy=0.0, scale=1.0):
    """A classical crochet V from two curved arms meeting at the bottom."""
    return [
        [(cx - 0.14 * scale, cy - 0.05, 0.045), (cx - 0.075 * scale, cy + 0.04, 0.15 * scale), (cx, cy, 0.075)],
        [(cx + 0.14 * scale, cy - 0.05, 0.045), (cx + 0.075 * scale, cy + 0.04, 0.15 * scale), (cx, cy, 0.075)]
    ]


def chain_paths(count, spacing=0.27, scale=1.0):
    total = (count - 1) * spacing
    x0 = -total / 2
    curves = []
    for i in range(count):
        cx = x0 + i * spacing
        curves.extend(v_paths(cx, 0.0, scale))
        if i < count - 1:
            curves.append([(cx - 0.10, 0.08, 0.05), (cx + 0.02, 0.18, 0.09), (cx + spacing - 0.04, 0.14, 0.06), (cx + spacing + 0.03, 0.06, 0.05)])
    curves.append([(x0 - 0.15, 0.06, 0.045), (x0, 0.13, 0.055), (0.0, 0.16, 0.06), (x0 + total, 0.13, 0.055), (x0 + total + 0.15, 0.06, 0.045)])
    return curves


def ellipse(cx, cz, rx, rz, cy=0.0, depth=0.05, n=10):
    pts = []
    for i in range(n):
        a = math.tau * i / n
        pts.append((cx + math.cos(a) * rx, cy + math.sin(a * 2) * depth, cz + math.sin(a) * rz))
    return (pts, True)


# --------------------------------------------------------------------------- stitches

STITCH_SPECS = {
    'knot': {
        'color': '#ffbf94',
        'steps': [
            [ellipse(0.0, 0.30, 0.30, 0.25, cy=0.02, depth=0.06),
             [(-0.66, 0.10, 0.05), (-0.42, 0.03, 0.10), (-0.29, 0.02, 0.22)]],
            [ellipse(0.0, 0.30, 0.30, 0.25, cy=0.02, depth=0.06),
             [(-0.56, -0.18, 0.05), (-0.30, 0.0, 0.16), (0.0, 0.13, 0.28), (0.22, 0.16, 0.22), (0.48, 0.10, 0.07)]],
            [ellipse(-0.10, 0.24, 0.16, 0.16, cy=0.0, depth=0.03),
             [(-0.18, 0.0, 0.20), (0.0, -0.02, 0.28), (0.20, 0.02, 0.20), (0.45, 0.05, 0.11), (0.78, 0.08, 0.05)],
             [(-0.22, 0.04, 0.20), (-0.46, 0.10, 0.12), (-0.74, 0.12, 0.05)]]
        ]
    },
    'chain': {
        'color': '#f2a7b3',
        'steps': [
            [ellipse(-0.58, 0.24, 0.15, 0.14, cy=0.02, depth=0.04)] + v_paths(-0.20, 0.0, 1.0)
            + [[(-0.42, 0.06, 0.05), (-0.30, 0.13, 0.09), (-0.16, 0.10, 0.07)]],
            [ellipse(-0.58, 0.24, 0.15, 0.14, cy=0.02, depth=0.04)] + v_paths(-0.20, 0.0, 1.0)
            + [[(-0.42, 0.06, 0.05), (-0.30, 0.13, 0.09), (-0.16, 0.10, 0.07)],
               ellipse(0.12, 0.24, 0.11, 0.10, cy=0.04, depth=0.03)],
            [ellipse(-0.62, 0.22, 0.13, 0.12, cy=0.02, depth=0.03)] + chain_paths(2, 0.28, 0.9),
            chain_paths(6, 0.27, 1.0)
        ]
    },
    'slst': {
        'color': '#8fd6bb',
        'steps': [
            chain_paths(4, 0.26, 0.9) + [ellipse(0.58, 0.22, 0.13, 0.13, cy=0.06, depth=0.03)],
            chain_paths(4, 0.26, 0.9) + [[(0.34, 0.10, 0.07), (0.46, 0.16, 0.16), (0.56, 0.12, 0.20), (0.66, 0.07, 0.12)]],
            chain_paths(4, 0.26, 0.9) + [[(0.28, 0.08, 0.06), (0.44, 0.13, 0.12), (0.62, 0.10, 0.10), (0.72, 0.05, 0.05)],
                                          [(0.38, 0.02, 0.07), (0.50, 0.05, 0.15), (0.63, 0.02, 0.07)]]
        ]
    },
    'sc': {
        'color': '#b7a6ec',
        'steps': [
            chain_paths(3, 0.26, 0.88) + [[(0.12, 0.02, 0.06), (0.22, 0.12, 0.16), (0.30, 0.04, 0.24), (0.34, 0.02, 0.13)]],
            chain_paths(3, 0.26, 0.88) + [[(0.14, 0.02, 0.06), (0.26, 0.05, 0.20), (0.42, 0.07, 0.34)], ellipse(0.48, 0.40, 0.10, 0.07, cy=0.04, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.14, 0.02, 0.06), (0.26, 0.05, 0.20), (0.42, 0.07, 0.34)],
                                           ellipse(0.48, 0.42, 0.10, 0.07, cy=0.04, depth=0.03),
                                           ellipse(0.34, 0.52, 0.11, 0.07, cy=0.05, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.16, 0.02, 0.06), (0.28, 0.05, 0.20), (0.40, 0.06, 0.40), (0.48, 0.07, 0.52)],
                                           ellipse(0.50, 0.58, 0.11, 0.07, cy=0.04, depth=0.03),
                                           [(0.44, 0.04, 0.50), (0.58, 0.05, 0.44), (0.70, 0.06, 0.34)]]
        ]
    },
    'hdc': {
        'color': '#9ccfe8',
        'steps': [
            chain_paths(3, 0.26, 0.88) + [ellipse(0.28, 0.52, 0.13, 0.08, cy=0.04, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.16, 0.02, 0.06), (0.26, 0.05, 0.22), (0.36, 0.07, 0.42)],
                                           ellipse(0.40, 0.54, 0.11, 0.07, cy=0.04, depth=0.03),
                                           ellipse(0.26, 0.64, 0.12, 0.07, cy=0.05, depth=0.03),
                                           ellipse(0.44, 0.66, 0.10, 0.07, cy=0.06, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.16, 0.02, 0.06), (0.28, 0.05, 0.24), (0.40, 0.06, 0.48), (0.48, 0.07, 0.64)],
                                           ellipse(0.50, 0.70, 0.12, 0.08, cy=0.04, depth=0.03),
                                           [(0.42, 0.03, 0.62), (0.58, 0.05, 0.56), (0.72, 0.06, 0.44)]]
        ]
    },
    'dc': {
        'color': '#ee8fa4',
        'steps': [
            chain_paths(3, 0.26, 0.88) + [ellipse(0.30, 0.60, 0.14, 0.09, cy=0.04, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.16, 0.02, 0.06), (0.26, 0.05, 0.26), (0.38, 0.07, 0.52)],
                                           ellipse(0.42, 0.64, 0.12, 0.07, cy=0.04, depth=0.03),
                                           ellipse(0.28, 0.74, 0.13, 0.07, cy=0.05, depth=0.03),
                                           ellipse(0.48, 0.78, 0.11, 0.07, cy=0.06, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.16, 0.02, 0.06), (0.28, 0.05, 0.28), (0.42, 0.07, 0.58)],
                                           ellipse(0.46, 0.70, 0.12, 0.07, cy=0.04, depth=0.03),
                                           ellipse(0.62, 0.62, 0.11, 0.07, cy=0.05, depth=0.03)],
            chain_paths(3, 0.26, 0.88) + [[(0.16, 0.02, 0.06), (0.28, 0.05, 0.28), (0.42, 0.07, 0.60), (0.50, 0.08, 0.82)],
                                           ellipse(0.52, 0.88, 0.13, 0.09, cy=0.04, depth=0.03),
                                           ellipse(0.44, 0.74, 0.12, 0.06, cy=0.03, depth=0.025),
                                           [(0.42, 0.03, 0.80), (0.58, 0.05, 0.74), (0.74, 0.07, 0.60)]]
        ]
    },
    'magic': {
        'color': '#ffd166',
        'steps': [
            [ellipse(-0.10, 0.28, 0.30, 0.26, cy=-0.02, depth=0.05), ellipse(0.10, 0.28, 0.30, 0.26, cy=0.05, depth=0.05)],
            [ellipse(0.0, 0.28, 0.32, 0.27, cy=0.02, depth=0.05),
             [(0.10, 0.02, 0.36), (0.30, 0.06, 0.44), (0.56, 0.06, 0.34), (0.78, 0.05, 0.18)]],
            [ellipse(0.0, 0.28, 0.34, 0.29, cy=0.02, depth=0.05)]
            + [c for i in range(6) for c in (rotate_z(v_paths(0.30, 0.0, 0.62)[0], i * math.pi / 3, 0, 0.0), rotate_z(v_paths(0.30, 0.0, 0.62)[1], i * math.pi / 3, 0, 0.0))],
            [ellipse(0.0, 0.28, 0.18, 0.16, cy=0.02, depth=0.03),
             [(0.10, 0.02, 0.22), (0.36, 0.09, 0.16), (0.64, 0.10, 0.08), (0.86, 0.08, 0.05)]]
            + [c for i in range(6) for c in (rotate_z(v_paths(0.26, 0.0, 0.58)[0], i * math.pi / 3, 0, 0.0), rotate_z(v_paths(0.26, 0.0, 0.58)[1], i * math.pi / 3, 0, 0.0))]
        ]
    }
}


# --------------------------------------------------------------------------- model builder

def build_scene_model(scene):
    yarn_colors = {
        'knot': '#ffbf94', 'chain': '#f2a7b3', 'slst': '#8fd6bb', 'sc': '#b7a6ec',
        'hdc': '#9ccfe8', 'dc': '#ee8fa4', 'magic': '#ffd166'
    }
    mats = {}
    for key, color in yarn_colors.items():
        mats[key] = make_mat(f'Yarn_{key}', color, metallic=0.0, roughness=0.78, emission=color, emission_strength=0.06)
    wood = make_mat('HookWood', '#c98d54', metallic=0.05, roughness=0.34, coat=0.4)
    steel = make_mat('HookSteel', '#dfe7f2', metallic=1.0, roughness=0.16)
    ball_mat = make_mat('YarnBallMat', '#f2a7b3', metallic=0.0, roughness=0.8, emission='#f2a7b3', emission_strength=0.05)
    tile_mat = make_mat('TileMat', '#ffffff', metallic=0.0, roughness=0.75)
    loop_mat = make_mat('LoopGlowMat', '#ffd166', metallic=0.1, roughness=0.25, emission='#ffd166', emission_strength=3.0)
    floor_mat = make_mat('RenderFloor', '#f6e7dc', metallic=0.0, roughness=0.55)

    root = create_empty('CrochetRoot')

    # Tutorial step meshes: each step contains the full yarn drawing at that stage.
    for stitch_id, spec in STITCH_SPECS.items():
        for step_idx, curves in enumerate(spec['steps']):
            yarn_object(f'{stitch_id}_s{step_idx}', curves, 0.052, mats[stitch_id], parent=root)

    # Hook (origin at the working tip, handle along +X).
    rig = create_empty('HookRig', parent=root)
    hook_curve = [[(0.52, 0, 0), (0.24, 0, 0.0), (0.14, 0, 0.02), (0.07, 0, 0.07), (0.045, 0, 0.14), (0.08, 0, 0.20), (0.15, 0, 0.22), (0.21, 0, 0.19)]]
    yarn_object('Hook', hook_curve, 0.036, steel, parent=rig)
    revolve('HookHandle', [(0, 0), (0.06, 0.0), (0.10, 0.04), (0.115, 0.20), (0.115, 0.72), (0.10, 0.86), (0.06, 0.90), (0, 0.90)],
            wood, parent=rig, location=(0.46, 0.0, 0.0), segments=28, rotation=(0, math.radians(90), 0))

    # Yarn ball (sphere + wrapped strands).
    ball_profile = []
    for i in range(13):
        a = math.pi * i / 12
        ball_profile.append((math.sin(a) * 0.55, -math.cos(a) * 0.55))
    revolve('YarnBall', ball_profile, ball_mat, parent=root, location=(0, 0, 0.55), segments=32)
    # A few torus strands wrapped around the ball.
    for i in range(3):
        verts, faces = torus_geometry(0.56, 0.026, 32, 8)
        obj = mesh_object(f'YarnBallWrap_{i}', verts, faces, ball_mat, parent=root, location=(0, 0, 0.55))
        obj.rotation_euler = Euler((math.radians(60 + i * 18), math.radians(i * 42), math.radians(i * 30)))

    # Practice target loop (resting flat on the table plane).
    verts, faces = torus_geometry(0.30, 0.052, 44, 10)
    mesh_object('TargetLoop', verts, faces, loop_mat, parent=root, location=(0.8, 0.0, 0.12))
    # Practice swatch tile (a small V).
    yarn_object('StitchTile', v_paths(0.0, 0.0, 1.0), 0.055, tile_mat, parent=root)

    return root, mats, loop_mat, tile_mat


def export_glb(root, filepath):
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for child in root.children_recursive:
        child.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=filepath, export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_cameras=False, export_lights=False
    )
    print(f'[crochet] exported {filepath} ({os.path.getsize(filepath)} bytes)')


def add_area(name, loc, energy, size, color, target=(0, 0, 0.35)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.size = size
    data.color = rgba(color)[:3]
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def setup_world(scene, bg='#f7e9df', floor_color='#efdccd'):
    world = bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes['Background']
    node.inputs['Color'].default_value = rgba(bg)
    node.inputs['Strength'].default_value = 0.65
    floor_mat = make_mat('RenderFloor', floor_color, metallic=0.0, roughness=0.62)
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, -0.002))
    plane = bpy.context.active_object
    plane.name = 'RenderFloor'
    plane.data.materials.append(floor_mat)


def setup_camera(scene, loc, target, lens=58):
    data = bpy.data.cameras.new('PreviewCam')
    data.lens = lens
    cam = bpy.data.objects.new('PreviewCam', data)
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def lights():
    add_area('Key', (1.9, -2.6, 3.0), 260, 2.6, '#fff3e6')
    add_area('Fill', (-2.4, -1.2, 2.2), 110, 2.4, '#ffd2dc')
    add_area('Rim', (0.6, 2.4, 2.6), 140, 2.0, '#bff0e2')


def render_hero(scene):
    setup_world(scene)
    lights()
    setup_camera(scene, (0.45, -3.7, 2.0), (0.05, 0.05, 0.42), lens=54)
    # Arrange a hero composition: yarn ball left, hook across, a few stitches, target loop.
    objs = bpy.data.objects
    objs['YarnBall'].location = Vector((-1.25, 0.28, 0.55))
    for i in range(3):
        objs[f'YarnBallWrap_{i}'].location = Vector((-1.25, 0.28, 0.55))
    objs['HookRig'].location = Vector((1.15, -0.55, 0.28))
    objs['HookRig'].rotation_euler = Euler((0.0, 0.0, math.radians(-34)))
    # Show a few step nodes as a swatch on the right and hide the rest.
    visible = {'sc_s3', 'dc_s3', 'chain_s3', 'magic_s3', 'knot_s2', 'slst_s2', 'hdc_s2'}
    for o in list(objs):
        if o.name.startswith(('knot_s', 'chain_s', 'slst_s', 'sc_s', 'hdc_s', 'dc_s', 'magic_s')):
            o.hide_render = o.name not in visible
    objs['sc_s3'].location = Vector((0.55, -0.05, 0.0))
    objs['dc_s3'].location = Vector((0.95, 0.22, 0.0))
    objs['chain_s3'].location = Vector((-0.05, -0.42, 0.0))
    objs['magic_s3'].location = Vector((-0.25, 0.10, 0.0))
    objs['knot_s2'].location = Vector((0.20, -0.15, 0.05))
    objs['slst_s2'].location = Vector((0.42, 0.28, 0.0))
    objs['hdc_s2'].location = Vector((0.80, -0.10, 0.0))
    objs['TargetLoop'].location = Vector((0.63, -0.30, 0.10))
    objs['StitchTile'].hide_render = True
    scene.render.filepath = os.path.join(RENDERS, 'hero.png')
    bpy.ops.render.render(write_still=True)
    print(f'[crochet] rendered {scene.render.filepath}')


def render_stitch_cards(scene):
    """Fresh mini-scene per stitch so lighting, floor and world are always clean."""
    for stitch_id, spec in STITCH_SPECS.items():
        card_scene = reset_scene(560, 560, 14)
        root = create_empty('CardRoot')
        color = spec['color']
        yarn_mat = make_mat(f'CardYarn_{stitch_id}', color, metallic=0.0, roughness=0.78, emission=color, emission_strength=0.05)
        yarn_object(f'Card_{stitch_id}', spec['steps'][-1], 0.052, yarn_mat, parent=root)
        wood = make_mat('HookWood', '#c98d54', metallic=0.05, roughness=0.34, coat=0.4)
        steel = make_mat('HookSteel', '#dfe7f2', metallic=1.0, roughness=0.16)
        rig = create_empty('HookRig', parent=root)
        yarn_object('Hook', [[(0.52, 0, 0), (0.24, 0, 0.0), (0.14, 0, 0.02), (0.07, 0, 0.07), (0.045, 0, 0.14), (0.08, 0, 0.20), (0.15, 0, 0.22), (0.21, 0, 0.19)]], 0.036, steel, parent=rig)
        revolve('HookHandle', [(0, 0), (0.06, 0.0), (0.10, 0.04), (0.115, 0.20), (0.115, 0.72), (0.10, 0.86), (0.06, 0.90), (0, 0.90)],
                wood, parent=rig, location=(0.46, 0.0, 0.0), segments=28, rotation=(0, math.radians(90), 0))
        rig.location = Vector((0.95, -0.28, 0.26))
        rig.rotation_euler = Euler((0.0, 0.0, math.radians(-30)))
        ball_mat = make_mat('YarnBallMat', '#f2a7b3', metallic=0.0, roughness=0.8, emission='#f2a7b3', emission_strength=0.05)
        ball_profile = [(math.sin(math.pi * i / 12) * 0.55, -math.cos(math.pi * i / 12) * 0.55) for i in range(13)]
        revolve('YarnBall', ball_profile, ball_mat, parent=root, location=(-1.28, 0.36, 0.55), segments=32)
        for i in range(3):
            verts, faces = torus_geometry(0.56, 0.026, 32, 8)
            wrap = mesh_object(f'YarnBallWrap_{i}', verts, faces, ball_mat, parent=root, location=(-1.28, 0.36, 0.55))
            wrap.rotation_euler = Euler((math.radians(60 + i * 18), math.radians(i * 42), math.radians(i * 30)))
        setup_world(card_scene, bg='#f8ece2', floor_color='#f0dfd2')
        lights()
        setup_camera(card_scene, (0.1, -3.1, 2.0), (0.0, 0.02, 0.33), lens=60)
        card_scene.render.filepath = os.path.join(STITCH_RENDERS, f'{stitch_id}.png')
        bpy.ops.render.render(write_still=True)
        print(f'[crochet] rendered {card_scene.render.filepath}')


def main():
    args = parse_args()
    scene = reset_scene(900, 1000, 18)
    root, mats, loop_mat, tile_mat = build_scene_model(scene)
    if not args['render_only']:
        export_glb(root, os.path.join(MODELS, 'crochet.glb'))
    if args['render']:
        render_hero(scene)
        render_stitch_cards(scene)


if __name__ == '__main__':
    main()
