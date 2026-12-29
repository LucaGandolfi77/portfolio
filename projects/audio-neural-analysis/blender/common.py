"""Shared Blender helpers for Audio Neural Analysis assets."""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector

TAU = math.pi * 2


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        _mats.clear()
    except NameError:
        pass
    scene = bpy.context.scene
    scene.render.fps = 30
    return scene


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


_mats = {}


def mat(name, color, rough=0.45, metal=0.0, alpha=1.0, emit=None, emit_strength=1.0):
    key = (name, color, rough, metal, alpha, emit, emit_strength)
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
    try:
        m.use_backface_culling = False
    except Exception:
        pass
    _mats[key] = m
    return m


def make_empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if parent is not None:
        obj.parent = parent
    return obj


def make_mesh(name, bm, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if material is not None:
        me.materials.append(material)
    if parent is not None:
        obj.parent = parent
    return obj


def sphere_bm(radius, seg=(16, 12), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=radius)
    if scale != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return bm


def cone_bm(radius1, radius2, depth, segs=8):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius1, radius2=radius2, depth=depth
    )
    return bm


def torus_bm(major_r, minor_r, seg_u=64, seg_v=8):
    bm = bmesh.new()
    rings = []
    for i in range(seg_u):
        u = TAU * i / seg_u
        cu, su = math.cos(u), math.sin(u)
        ring = []
        for j in range(seg_v):
            v = TAU * j / seg_v
            rr = major_r + minor_r * math.cos(v)
            ring.append(bm.verts.new((rr * cu, rr * su, minor_r * math.sin(v))))
        rings.append(ring)
    for i in range(seg_u):
        a = rings[i]
        b = rings[(i + 1) % seg_u]
        for j in range(seg_v):
            k = (j + 1) % seg_v
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def octa_bm(radius, scale=(1, 1, 1)):
    bm = bmesh.new()
    pts = [
        (radius * scale[0], 0, 0), (-radius * scale[0], 0, 0),
        (0, radius * scale[1], 0), (0, -radius * scale[1], 0),
        (0, 0, radius * scale[2]), (0, 0, -radius * scale[2]),
    ]
    vs = [bm.verts.new(p) for p in pts]
    for a, b, c in [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4),
                    (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]:
        bm.faces.new((vs[a], vs[b], vs[c]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def add_octa(bm, center, radius):
    cx, cy, cz = center
    add_octa_base(bm, (cx, cy, cz), radius)


def add_octa_base(bm, center, radius):
    cx, cy, cz = center
    pts = [
        (cx + radius, cy, cz), (cx - radius, cy, cz),
        (cx, cy + radius, cz), (cx, cy - radius, cz),
        (cx, cy, cz + radius), (cx, cy, cz - radius),
    ]
    vs = [bm.verts.new(p) for p in pts]
    for a, b, c in [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4),
                    (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]:
        bm.faces.new((vs[a], vs[b], vs[c]))


def add_cylinder_between(bm, p1, p2, radius, segs=6):
    a, b = Vector(p1), Vector(p2)
    delta = b - a
    length = delta.length
    if length < 1e-6:
        return
    mid = (a + b) / 2
    rot = delta.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    matrix = Matrix.Translation(mid) @ rot
    bmesh.ops.create_cone(
        bm, cap_ends=False, cap_tris=False, segments=segs,
        radius1=radius, radius2=radius, depth=length, matrix=matrix
    )


def export_glb(path, *, extras=True):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_extras=extras,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    tris = 0
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            for p in o.data.polygons:
                tris += max(1, len(p.vertices) - 2)
    print(f'Exported {path} — {os.path.getsize(path)} bytes, {tris} triangles')


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def setup_eevee(scene, width, height, samples=24, transparent=False):
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except Exception:
        pass
    try:
        scene.eevee.taa_render_samples = samples
    except Exception:
        pass
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.film_transparent = transparent


def world_color(scene, color='#05071a', strength=0.45):
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = hexrgb(color)
        bg.inputs['Strength'].default_value = strength
    scene.world = world
    return world


def add_light(scene, name, kind, loc, color, energy, size=4.0, target=(0, 0, 0)):
    ld = bpy.data.lights.new(name, kind)
    ld.color = hexrgb(color)[:3]
    ld.energy = energy
    try:
        ld.use_shadow = False
    except Exception:
        pass
    if kind == 'AREA':
        ld.size = size
    obj = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(obj)
    obj.location = loc
    look_at(obj, target)
    return obj
