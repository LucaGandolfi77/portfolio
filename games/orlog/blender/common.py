"""Shared helpers for Orlog's Blender asset pipeline (Blender 5.x headless)."""

import bpy
import math
import os
from mathutils import Vector


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.unit_settings.system = 'METRIC'
    return scene


def material(name, color, roughness=0.82, metallic=0.0, emission=None, strength=1.5):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get('Principled BSDF')
    rgba = (*color, 1.0) if len(color) == 3 else color
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = strength
    return mat


def _finish(obj, name, mat, parent=None, collection=None):
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    if collection:
        for col in list(obj.users_collection):
            col.objects.unlink(obj)
        collection.objects.link(obj)
    if parent:
        obj.parent = parent
        bpy.context.view_layer.update()
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def cube(name, size, location, mat=None, parent=None, collection=None, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location, rotation=rotation)
    obj = bpy.context.object
    obj.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(obj, name, mat, parent, collection)


def cylinder(name, radius, depth, location, mat=None, parent=None, collection=None,
             rotation=(0, 0, 0), vertices=10):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=location,
                                        rotation=rotation, vertices=vertices)
    return _finish(bpy.context.object, name, mat, parent, collection)


def cone(name, r1, r2, depth, location, mat=None, parent=None, collection=None,
         rotation=(0, 0, 0), vertices=9):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=depth, location=location,
                                   rotation=rotation, vertices=vertices)
    return _finish(bpy.context.object, name, mat, parent, collection)


def sphere(name, radius, location, mat=None, parent=None, collection=None,
           scale=(1, 1, 1), subdivisions=1):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=radius, subdivisions=subdivisions, location=location)
    obj = bpy.context.object
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(obj, name, mat, parent, collection)


def empty(name, location=(0, 0, 0), parent=None, collection=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.empty_display_size = 0.12
    if collection:
        collection.objects.link(obj)
    else:
        bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    if parent:
        obj.parent = parent
        bpy.context.view_layer.update()
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def set_origin(obj, point):
    bpy.context.scene.cursor.location = Vector(point)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    obj.select_set(False)


def collection(name):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def keyframe(obj, frame, loc=None, rot=None, scale=None):
    if loc is not None:
        obj.location = loc
        obj.keyframe_insert('location', frame=frame)
    if rot is not None:
        obj.rotation_euler = rot
        obj.keyframe_insert('rotation_euler', frame=frame)
    if scale is not None:
        obj.scale = scale
        obj.keyframe_insert('scale', frame=frame)


def action_for(obj, name, frames):
    """frames: list of (frame, {loc, rot, scale}) tuples."""
    obj.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    obj.animation_data.action = act
    for frame, values in frames:
        keyframe(obj, frame, **values)
    obj.animation_data.action = None
    track = obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, int(frames[0][0]), act)
    strip.name = name
    return act


def export_glb(path, animations=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_animations=animations,
        export_animation_mode='ACTIONS' if animations else 'ACTIONS',
        export_apply=True,
        export_lights=False,
        export_cameras=False,
        export_yup=True,
    )
    print('wrote', path, os.path.getsize(path), 'bytes')
