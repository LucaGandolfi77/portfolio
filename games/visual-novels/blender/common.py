"""Shared Blender helpers for Visual Novels (Blender 5.x headless)."""
import math
import os
import random

import bpy


_MATERIALS = {}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(value):
    value = str(value).lstrip('#')
    if len(value) == 3:
        value = ''.join(ch * 2 for ch in value)
    return tuple(srgb_to_linear(int(value[i:i + 2], 16) / 255.0) for i in (0, 2, 4))


def reset_scene():
    global _MATERIALS
    _MATERIALS = {}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    return scene


def mat(name, color, roughness=0.82, metallic=0.0, emission=None, strength=1.6):
    key = name
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    material = bpy.data.materials.new(key)
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    rgb = hex_rgb(color)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if emission is not None:
        er = hex_rgb(emission) if isinstance(emission, str) else emission
        bsdf.inputs['Emission Color'].default_value = (*er, 1.0)
        bsdf.inputs['Emission Strength'].default_value = strength
    material.diffuse_color = (*rgb, 1.0)
    _MATERIALS[key] = material
    return material


def _finish(obj, name, material, parent=None, smooth=False):
    obj.name = name
    if material is not None:
        obj.data.materials.append(material)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if parent is not None:
        obj.parent = parent
    return obj


def box(name, size, loc=(0, 0, 0), material=None, parent=None, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return _finish(obj, name, material, parent)


def cylinder(name, radius, depth, loc=(0, 0, 0), material=None, parent=None,
             rot=(0, 0, 0), vertices=12, smooth=True, radius2=None):
    if radius2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth,
                                            location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius2,
                                        depth=depth, location=loc, rotation=rot)
    return _finish(bpy.context.object, name, material, parent, smooth=smooth)


def cone(name, r1, r2, depth, loc=(0, 0, 0), material=None, parent=None, rot=(0, 0, 0), vertices=10):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=r1, radius2=r2, depth=depth,
                                    location=loc, rotation=rot)
    return _finish(bpy.context.object, name, material, parent, smooth=False)


def sphere(name, radius, loc=(0, 0, 0), material=None, parent=None, scale=(1, 1, 1),
           subdivisions=2, smooth=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=radius, location=loc)
    obj = bpy.context.object
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(obj, name, material, parent, smooth=smooth)


def torus(name, major, minor, loc=(0, 0, 0), material=None, parent=None,
          rot=(0, 0, 0), major_segments=18, minor_segments=6):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments,
                                     minor_segments=minor_segments,
                                     location=loc, rotation=rot)
    return _finish(bpy.context.object, name, material, parent, smooth=True)


def plane(name, size, loc=(0, 0, 0), material=None, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(obj, name, material, parent)


def empty(name, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), scale=(1, 1, 1)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.15
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def text_mesh(name, body, size, loc, material, parent=None, rot=(0, 0, 0), extrude=0.01):
    """Small 3D text label used sparingly on set props (converted to mesh)."""
    curve = bpy.data.curves.new(name, type='FONT')
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    obj = bpy.data.objects.new(name, curve)
    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.object
    obj.name = name
    if material is not None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    return obj


def export_glb(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    return os.path.getsize(path)


def jitter_color(hex_color, amount=0.08, rng=None):
    """Returns a slightly shifted hex color for low-poly variation."""
    rng = rng or random
    h = hex_color.lstrip('#')
    vals = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    out = []
    for v in vals:
        shift = rng.uniform(-amount, amount) * 255
        out.append(max(0, min(255, int(v + shift))))
    return '#%02x%02x%02x' % tuple(out)
