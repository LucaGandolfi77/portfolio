"""Shared Blender helpers for Arena Royale 2 (Blender 5.3, headless).

Low-poly rigid-part models (pivot empties, no armatures) exported as GLB and
rendered to WebP for the menu/HUD. Blender -Y is forward; glTF +Y up maps it
to Three.js +Z forward.
"""
import bpy
import bmesh
import math
import os
import shutil
import subprocess
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
MODELS = os.path.join(ROOT, 'models')
ART = os.path.join(ROOT, 'art')
TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'ar2-blender-png')


def lin(c):
    return (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(value, a=1.0):
    if isinstance(value, (tuple, list)):
        return (lin(value[0]), lin(value[1]), lin(value[2]), a)
    h = str(value).lstrip('#')
    if len(h) == 3:
        h = ''.join(ch * 2 for ch in h)
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)


_mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    return bpy.context.scene


def mat(color, rough=0.78, metallic=0.0, emit=None, strength=1.0, name=None, alpha=1.0):
    key = (str(color), rough, metallic, emit, strength, name or '', alpha)
    if key in _mats:
        return _mats[key]
    label = name or ('m_' + str(color).replace('#', '').replace(' ', '_') + ('e' if emit else ''))
    base = label
    n = 1
    while bpy.data.materials.get(label) is not None:
        label = f'{base}.{n}'
        n += 1
    m = bpy.data.materials.new(label)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = rgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    try:
        b.inputs['Specular IOR Level'].default_value = 0.35
    except Exception:
        pass
    if alpha < 1.0:
        b.inputs['Alpha'].default_value = alpha
    if emit is not None:
        if 'Emission Color' in b.inputs:
            b.inputs['Emission Color'].default_value = rgb(emit)
        if 'Emission Strength' in b.inputs:
            b.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = rgb(color)
    _mats[key] = m
    return m


def pivot(name, loc=(0, 0, 0), parent=None, extras=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = 'PLAIN_AXES'
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if parent is not None:
        o.parent = parent
    for k, v in (extras or {}).items():
        o[k] = v
    return o


def _finish(name, bm, color, loc, parent, rot, smooth, emit, rough, metallic, scale, strength=1.0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat(color, rough=rough, emit=emit, strength=strength, metallic=metallic))
    o.location = loc
    o.rotation_euler = tuple(math.radians(a) for a in rot)
    if scale != (1, 1, 1):
        o.scale = scale
    if parent is not None:
        o.parent = parent
    return o


def box(name, size, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), bevel=0.0,
        emit=None, rough=0.78, metallic=0.0, scale=(1, 1, 1), strength=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.45),
                        segments=2, profile=0.6, affect='EDGES')
    return _finish(name, bm, color, loc, parent, rot, bevel > 0, emit, rough, metallic, scale, strength)


def sph(name, r, color, loc=(0, 0, 0), parent=None, scale=(1, 1, 1), seg=(12, 8),
        emit=None, rot=(0, 0, 0), rough=0.72, metallic=0.0, strength=1.0):
    bm = bmesh.new()
    try:
        bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    except TypeError:
        bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], diameter=r)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    return _finish(name, bm, color, loc, parent, rot, True, emit, rough, metallic, (1, 1, 1), strength)


def cyl(name, r, depth, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), seg=12,
        r2=None, emit=None, rough=0.7, metallic=0.0, strength=1.0):
    bm = bmesh.new()
    r_top = r if r2 is None else r2
    try:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                              radius1=r, radius2=r_top, depth=depth)
    except TypeError:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                              diameter1=r, diameter2=r_top, depth=depth)
    return _finish(name, bm, color, loc, parent, rot, True, emit, rough, metallic, (1, 1, 1), strength)


def cone(name, r1, r2, depth, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), seg=10,
         emit=None, rough=0.75, metallic=0.0, strength=1.0):
    return cyl(name, r1, depth, color, loc, parent, rot, seg, r2=r2, emit=emit, rough=rough, metallic=metallic, strength=strength)


def torus_like(name, r, tube, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), emit=None, strength=1.0):
    pts = []
    bm = bmesh.new()
    for i in range(16):
        a = i * math.tau / 16
        for j in range(6):
            b = j * math.tau / 6
            rr = r + math.cos(b) * tube
            pts.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * tube)))
    for i in range(16):
        for j in range(6):
            a = i * 16 * 6
            v1 = pts[i * 6 + j]
            v2 = pts[((i + 1) % 16) * 6 + j]
            v3 = pts[((i + 1) % 16) * 6 + ((j + 1) % 6)]
            v4 = pts[i * 6 + ((j + 1) % 6)]
            try:
                bm.faces.new((v1, v2, v3, v4))
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, color, loc, parent, rot, True, emit, 0.4, 0.4, (1, 1, 1), strength)


def child_tree(obj, out):
    out.append(obj)
    for c in obj.children:
        child_tree(c, out)
    return out


def export_glb(roots, filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    selected = []
    for root in roots:
        child_tree(root, selected)
    for o in selected:
        o.select_set(True)
    bpy.context.view_layer.objects.active = roots[0]
    bpy.ops.export_scene.gltf(
        filepath=filepath, export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_materials='EXPORT',
        export_extras=True, export_cameras=False, export_lights=False)
    print('GLB', os.path.relpath(filepath), os.path.getsize(filepath))


def convert_webp(png, webp, quality=82, alpha=True):
    os.makedirs(os.path.dirname(webp), exist_ok=True)
    exe = shutil.which('cwebp')
    if exe:
        cmd = [exe, '-quiet', '-q', str(quality), png, '-o', webp]
        if alpha:
            cmd[1:1] = ['-alpha_q', '90']
        subprocess.run(cmd, check=True)
    else:
        shutil.copyfile(png, os.path.splitext(webp)[0] + '.png')
    print('WEBP', os.path.relpath(webp), os.path.getsize(webp))


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def render_png(path, width, height, transparent=False):
    sc = bpy.context.scene
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


for folder in (MODELS, ART, TMP):
    os.makedirs(folder, exist_ok=True)
