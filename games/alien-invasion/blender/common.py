"""Shared Blender 5.3 helpers for Alien Invasion PWA 3D assets (soft low poly style).

Game coordinates: x right, y up, z towards camera.
G(x, y, z) maps to Blender Z-up (x, -z, y) so glTF export_yup=True restores game space.
"""
import bpy
import bmesh
import math
import os
from mathutils import Euler, Matrix, Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.render.fps_base = 1.0
    return scene


def G(x, y, z):
    return (x, -z, y)


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


_mats = {}


def mat(name, color, rough=0.95, metal=0.0, emit=None, emit_strength=2.0, alpha=1.0):
    key = (name, color, rough, metal, emit, emit_strength, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexrgb(color) if isinstance(color, str) else color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if alpha < 1.0:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            try:
                m.blend_method = 'BLEND'
            except Exception:
                pass
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(emit) if isinstance(emit, str) else emit
        b.inputs['Emission Strength'].default_value = emit_strength
    _mats[key] = m
    return m


def make_empty(name, loc=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.empty_display_size = 0.2
    bpy.context.collection.objects.link(obj)
    obj.location = G(*loc)
    if parent:
        obj.parent = parent
    return obj


def make_mesh(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = G(*loc)
    obj.rotation_euler = Euler((rot[0], -rot[2], rot[1]), 'XYZ')
    if material:
        obj.data.materials.append(material)
    if parent:
        obj.parent = parent
    return obj


def bm_sphere(rx=1.0, ry=1.0, rz=1.0, segs=8, rings=5):
    """Faceted low poly blob (UV sphere with few segments)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=min(segs, 9), v_segments=min(rings, 6), radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def bm_ico(rx=1.0, ry=1.0, rz=1.0, subdiv=1):
    """Icosphere blob: even triangles, the classic low poly gem look."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def bm_box(wx, hy, dz, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(wx, dz, hy), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    return bm


def bm_cyl(r_top, r_bot, height, segs=6):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                          radius1=r_bot, radius2=r_top, depth=height)
    return bm


def bm_torus(major_r=1.0, minor_r=0.1, major_segs=12, minor_segs=4):
    bm = bmesh.new()
    for i in range(major_segs):
        theta = 2.0 * math.pi * i / major_segs
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_segs):
            phi = 2.0 * math.pi * j / minor_segs
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            v = bm.verts.new((r * ct, r * st, minor_r * sp))
            ring.append(v)
        bm.verts.ensure_lookup_table()
    verts = bm.verts[:]
    for i in range(major_segs):
        ni = (i + 1) % major_segs
        for j in range(minor_segs):
            nj = (j + 1) % minor_segs
            v1 = verts[i * minor_segs + j]
            v2 = verts[ni * minor_segs + j]
            v3 = verts[ni * minor_segs + nj]
            v4 = verts[i * minor_segs + nj]
            bm.faces.new((v1, v2, v3, v4))
    return bm


def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        for p in o.data.polygons:
            n += max(1, len(p.vertices) - 2)
    return n


def export_glb(path, *, animations=False):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_extras=True,
        export_yup=True,
        export_apply=False,
        export_animations=animations,
        export_skins=False,
        export_cameras=False,
        export_lights=False,
    )
    print('exported', path, os.path.getsize(path), 'bytes,', tri_count(), 'triangles')
