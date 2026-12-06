"""Shared Blender helpers for CLESSIDRA (GBA).

Everything is built from primitives in code and rendered with EEVEE in a
three-band cel shading, so that renders survive the trip down to 15-bit colour
and 8x8 tiles. Run scripts with:
    blender -b --factory-startup --python games/clessidra/blender/<script>.py -- [args]
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

TAU = math.tau
GAME = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ART = os.path.join(GAME, "art")


def argv():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def reset():
    _mats.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    try:
        sc.eevee.taa_render_samples = 16
    except AttributeError:
        pass
    sc.render.filter_size = 0.8
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.25, 0.25, 0.3, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.4
    sc.world = world
    return sc


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


_mats = {}


def toon(color, glow=0.0, bands=(0.5, 0.78, 1.0), name=None):
    """Cel-shaded material: diffuse -> shader-to-RGB -> constant ramp -> tint -> emission."""
    key = (color, glow, bands)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name or f"t{len(_mats)}")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs[0], out.inputs[0])
    base = lin(color)
    if glow >= 1.0:
        emit.inputs["Color"].default_value = base
        emit.inputs["Strength"].default_value = 1.0
    else:
        diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
        s2r = nt.nodes.new("ShaderNodeShaderToRGB")
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = "CONSTANT"
        els = ramp.color_ramp.elements
        els[0].position = 0.0
        els[0].color = (bands[0],) * 3 + (1,)
        els[1].position = 0.12
        els[1].color = (bands[1],) * 3 + (1,)
        e = els.new(0.42)
        e.color = (bands[2],) * 3 + (1,)
        mix = nt.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1.0
        mix.inputs[2].default_value = base
        nt.links.new(diff.outputs[0], s2r.inputs[0])
        nt.links.new(s2r.outputs[0], ramp.inputs[0])
        nt.links.new(ramp.outputs[0], mix.inputs[1])
        nt.links.new(mix.outputs[0], emit.inputs["Color"])
        emit.inputs["Strength"].default_value = 1.0 + glow
    _mats[key] = m
    return m


def _finish(o, mat, smooth=True):
    if mat is not None:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o


def ball(loc, scale, mat, rot=(0, 0, 0), seg=24, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    return _finish(o, mat, smooth)


def box(loc, scale, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    return _finish(o, mat, False)


def tube(a, b, r1, r2, mat, verts=16, smooth=True):
    """Cone/cylinder from point a to point b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=max(d.length, 1e-4),
                                    location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("Z", "Y")
    return _finish(o, mat, smooth)


def torus(loc, R, r, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rot, major_radius=R, minor_radius=r,
                                     major_segments=24, minor_segments=8)
    return _finish(bpy.context.object, mat)


def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent
    return o


def parent_keep(child, parent):
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


def sun(rot=(math.radians(50), math.radians(10), math.radians(-35)), energy=3.0):
    d = bpy.data.lights.new("sun", "SUN")
    d.energy = energy
    o = bpy.data.objects.new("sun", d)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = rot
    return o


def ortho_cam(target=(0, 0, 1), dist=10, elev=20, azim=0, scale=2.4):
    """Orthographic camera looking at target from azimuth (deg, 0 = from -Y) and elevation."""
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = scale
    o = bpy.data.objects.new("cam", cam)
    bpy.context.scene.collection.objects.link(o)
    place_cam(o, target, dist, elev, azim)
    bpy.context.scene.camera = o
    return o


def persp_cam(loc, look, lens=35):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    o = bpy.data.objects.new("cam", cam)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y")
    bpy.context.scene.camera = o
    return o


def place_cam(o, target, dist, elev, azim):
    e, a = math.radians(elev), math.radians(azim)
    t = Vector(target)
    pos = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    o.location = pos
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = (t - pos).to_track_quat("-Z", "Y")


def render(path, w, h):
    sc = bpy.context.scene
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def clear_objects():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
