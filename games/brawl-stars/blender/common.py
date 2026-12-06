"""Shared helpers for the Brawl Arena Blender asset scripts.

Everything is authored in game coordinates: x right, y up, z towards the
camera. G() converts to Blender's Z-up space so that the glTF exporter (Y-up)
gives the game the same numbers back. Custom properties become glTF extras.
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


def mat(name, color, rough=0.78, alpha=1.0, emit=None, metal=0.0):
    key = (name, color, rough, alpha, emit, metal)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexrgb(color) if isinstance(color, str) else color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            try:
                m.blend_method = 'BLEND'
            except Exception:
                pass
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(emit)
        b.inputs['Emission Strength'].default_value = 1.0
    _mats[key] = m
    return m


def set_extras(obj, extras):
    for k, v in (extras or {}).items():
        obj[k] = v


def color_layer(bm):
    return bm.loops.layers.color.get('Col') or bm.loops.layers.color.new('Col')


def make(name, bm, material=None, loc=(0, 0, 0), extras=None, parent=None, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if 'Col' in me.color_attributes:
        me.color_attributes.active_color = me.color_attributes['Col']
        try:
            me.color_attributes.render_color_index = list(me.color_attributes).index(me.color_attributes['Col'])
        except Exception:
            pass
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    if material is not None:
        me.materials.append(material)
    set_extras(obj, extras)
    if parent is not None:
        obj.parent = parent
    return obj


def scaled(bm, sx=1, sy=1, sz=1):
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)


def box(name, size, center, material, extras=None, parent=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    scaled(bm, size[0], size[2], size[1])
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bevel, segments=2, affect='EDGES')
    return make(name, bm, material, G(*center), extras, parent)


def sphere(name, r, center, material, scale=(1, 1, 1), extras=None, parent=None, seg=(14, 9), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    scaled(bm, scale[0], scale[2], scale[1])
    return make(name, bm, material, G(*center), extras, parent, smooth)


def cyl(name, r, h, center, material, extras=None, parent=None, seg=12, r2=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    return make(name, bm, material, G(*center), extras, parent, smooth)


def cone(name, r, h, center, material, extras=None, parent=None, seg=10):
    return cyl(name, r, h, center, material, extras, parent, seg, r2=0.0)


def plane(name, w, d, center, material, extras=None, nx=1, ny=1, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=0.5)
    scaled(bm, w, d, 1)
    return make(name, bm, material, G(*center), extras, parent)


def empty(name, center, extras=None, parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = 'PLAIN_AXES'
    bpy.context.scene.collection.objects.link(o)
    o.location = G(*center)
    set_extras(o, extras)
    if parent is not None:
        o.parent = parent
    return o


def add_armature(name, bones):
    arm_data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for bname, (head, tail, parent) in bones.items():
        b = arm_data.edit_bones.new(bname)
        b.head = Vector(G(*head))
        b.tail = Vector(G(*tail))
        if (b.tail - b.head).length < 0.01:
            b.tail = b.head + Vector((0, 0, 0.05))
        if parent:
            b.parent = eb[parent]
        eb[bname] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def bind(obj, arm, groups):
    for g in groups:
        obj.vertex_groups.new(name=g)
    mod = obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm
    obj.parent = arm
    obj.location = (0, 0, 0)


def clear_pose(arm):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)


def new_action(arm, name):
    if arm.animation_data is None:
        arm.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data.action = act
    return act


def pose_bone(arm, name, rx=0.0, ry=0.0, rz=0.0, move=None, scale=None):
    """Rotate around the rig's rest world axes, relative to the parent."""
    arm_data = arm.data
    rest = arm_data.bones[name].matrix_local.to_3x3()
    pb = arm.pose.bones[name]
    R = Euler((rx, ry, rz), 'XYZ').to_matrix()
    pb.rotation_quaternion = (rest.inverted() @ R @ rest).to_quaternion()
    if move is not None:
        pb.location = rest.inverted() @ Vector(move)
    if scale is not None:
        pb.scale = scale


def key_pose(arm, frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        pb.keyframe_insert('location', frame=frame)
        pb.keyframe_insert('scale', frame=frame)


def finish_action(act):
    # Blender 5 uses slotted actions; the default Bezier interpolation is fine.
    try:
        curves = act.fcurves
    except Exception:
        return
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        me = o.data
        for p in me.polygons:
            n += max(1, len(p.vertices) - 2)
    return n


def export_glb(path, *, animations=True):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_extras=True,
        export_yup=True,
        export_apply=False,
        export_animations=animations,
        export_animation_mode='ACTIONS',
        export_force_sampling=True,
        export_frame_range=False,
        export_optimize_animation_size=False,
        export_skins=True,
        export_def_bones=False,
        export_vertex_color='ACTIVE',
        export_cameras=False,
        export_lights=False,
    )
    print('exported', path, os.path.getsize(path), 'bytes,', tri_count(), 'triangles')
