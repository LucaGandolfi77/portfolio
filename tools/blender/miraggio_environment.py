#!/usr/bin/env python3
"""
Miraggio Hotel — Blender ENVIRONMENT bakery (room plates + 3D props atlas).

Renders, headless with EEVEE, everything described in tools/blender/MIRAGGIO_ASSETS.md §3:

  * games/miraggio-hotel/assets/generated/rooms/<roomId>.webp   1400x880 plates (wall + floor only)
  * games/miraggio-hotel/assets/generated/props/props.webp      shelf-packed atlas of 3D props
  * games/miraggio-hotel/assets/generated/props/props.json      atlas metadata (see contract)

Shared camera (identical for plates and props): orthographic, elevation 55 deg, looking along +Y,
PPU = 100 px per world unit, floor x in [-7, 7], y in [0, 8.40], back wall at y = 8.40, height 3.35.
screen_x = x*PPU,  screen_y_up = (y*sin55 + z*cos55)*PPU.

Usage (EEVEE needs the GPU -> run outside restricted sandboxes):

    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- all
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- rooms
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- room=atrio,bar
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- props
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- props=🪩,🏊
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- props=shard:0/4
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- pack
    blender -b --factory-startup --python tools/blender/miraggio_environment.py -- test

Props are cached (cropped RGBA frames, lossless) in props/_frames/<codepoints>.npz, so several
processes can render different `props=` subsets / `shard:i/n` slices in parallel and a final
`-- pack` rebuilds props.webp + props.json from the cache. Output is deterministic (seeded).
"""

import bpy
import bmesh
import json
import math
import os
import random
import sys
import tempfile
from mathutils import Vector, Euler

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GAME = os.path.join(ROOT, "games", "miraggio-hotel")
GEN = os.path.join(GAME, "assets", "generated")
ROOMS_DIR = os.path.join(GEN, "rooms")
PROPS_DIR = os.path.join(GEN, "props")
FRAMES_DIR = os.path.join(PROPS_DIR, "_frames")
PREVIEW_DIR = os.path.join(PROPS_DIR, "_preview")
for _d in (ROOMS_DIR, PROPS_DIR, FRAMES_DIR, PREVIEW_DIR):
    os.makedirs(_d, exist_ok=True)

TAU = math.pi * 2
PPU = 100.0
THETA = math.radians(55.0)
SIN_T, COS_T = math.sin(THETA), math.cos(THETA)
FLOOR_W, FLOOR_D, WALL_H = 14.0, 8.40, 3.35
PLATE_W, PLATE_H = 1400, 880
WALL_Y = FLOOR_D


def log(*a):
    print("[miraggio-env]", *a, flush=True)


# ─────────────────────────────────────────────────────────────
# Colour helpers
# ─────────────────────────────────────────────────────────────

def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def s2l(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lin(col):
    """'#rrggbb' | (r,g,b) sRGB 0..1 -> linear rgb tuple"""
    if isinstance(col, str):
        col = hex_rgb(col)
    return tuple(s2l(c) for c in col[:3])


def mix(c1, c2, t):
    a, b = (hex_rgb(c1) if isinstance(c1, str) else c1), (hex_rgb(c2) if isinstance(c2, str) else c2)
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))


def shade(col, k):
    """multiply sRGB colour by k (k>1 brightens toward white)."""
    c = hex_rgb(col) if isinstance(col, str) else col
    if k <= 1:
        return tuple(max(0, min(1, v * k)) for v in c)
    return tuple(max(0, min(1, v + (1 - v) * (k - 1))) for v in c)


# ─────────────────────────────────────────────────────────────
# Scene management
# ─────────────────────────────────────────────────────────────
_MATS = {}


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights,
                 bpy.data.cameras, bpy.data.node_groups, bpy.data.images, bpy.data.fonts):
        for blk in list(coll):
            try:
                coll.remove(blk)
            except Exception:
                pass
    _MATS.clear()


def setup_scene(w, h, samples=24, transparent=True, exposure=0.0):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = int(w), int(h)
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = exposure
    sc.view_settings.gamma = 1.0
    sc.display_settings.display_device = "sRGB"
    ee = sc.eevee
    ee.taa_render_samples = samples
    for attr, val in (("use_raytracing", False), ("use_shadows", True), ("use_volumetric_shadows", False),
                      ("shadow_ray_count", 2), ("shadow_step_count", 8), ("use_fast_gi", False)):
        try:
            setattr(ee, attr, val)
        except Exception:
            pass
    sc.render.filter_size = 1.0
    return sc


def set_world(color=(0.9, 0.92, 1.0), strength=0.6):
    sc = bpy.context.scene
    world = bpy.data.worlds.get("MirWorld") or bpy.data.worlds.new("MirWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (*lin(color), 1.0)
    bg.inputs[1].default_value = strength
    sc.world = world


def make_camera(cx_units, cy_up_units, width_px, height_px, k=1.0):
    """Shared ortho camera. (cx, cy_up) = screen-space point (world units, y-up) at the image centre."""
    cam_data = bpy.data.cameras.new("MirCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = width_px / (PPU * k)     # horizontal extent in world units (k = zoom, 1 = contract PPU)
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.clip_start, cam_data.clip_end = 0.1, 200.0
    cam = bpy.data.objects.new("MirCam", cam_data)
    bpy.context.collection.objects.link(cam)
    ax = math.radians(90.0 - 55.0)
    cam.rotation_euler = (ax, 0.0, 0.0)
    # target = floor point whose screen_y_up equals cy_up
    target = Vector((cx_units, cy_up_units / SIN_T, 0.0))
    view_dir = Vector((0.0, math.sin(ax), -math.cos(ax)))
    cam.location = target - view_dir * 60.0
    bpy.context.scene.camera = cam
    return cam


def add_sun(name, loc, target, energy, color=(1.0, 0.96, 0.9), angle=0.12):
    ld = bpy.data.lights.new(name, "SUN")
    ld.energy = energy
    ld.color = lin(color)
    ld.angle = angle
    ob = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def add_area(name, loc, target, energy, color=(1, 1, 1), size=3.0, shape="DISK"):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = energy
    ld.color = lin(color)
    ld.shape = shape
    ld.size = size
    ob = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def add_point(name, loc, energy, color=(1, 1, 1), radius=0.15):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = energy
    ld.color = lin(color)
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    return ob


def add_spot(name, loc, target, energy, color=(1, 1, 1), size_deg=60, blend=0.5, radius=0.1):
    ld = bpy.data.lights.new(name, "SPOT")
    ld.energy = energy
    ld.color = lin(color)
    ld.spot_size = math.radians(size_deg)
    ld.spot_blend = blend
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


# ─────────────────────────────────────────────────────────────
# Materials
# ─────────────────────────────────────────────────────────────

def _principled(nt):
    for n in nt.nodes:
        if n.type == "BSDF_PRINCIPLED":
            return n
    return None


def _set(bsdf, name, val):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = val


def M(color="#cccccc", rough=0.55, metal=0.0, emit=0.0, emit_color=None, alpha=1.0,
      spec=0.5, coat=0.0, trans=0.0, ior=1.45):
    """Cached Principled material. color: '#hex' or sRGB tuple."""
    key = (str(color), rough, metal, emit, str(emit_color), alpha, spec, coat, trans)
    if key in _MATS:
        return _MATS[key]
    mt = bpy.data.materials.new("m%d" % len(_MATS))
    mt.use_nodes = True
    b = _principled(mt.node_tree)
    _set(b, "Base Color", (*lin(color), 1.0))
    _set(b, "Roughness", rough)
    _set(b, "Metallic", metal)
    _set(b, "Alpha", alpha)
    _set(b, "IOR", ior)
    _set(b, "Specular IOR Level", spec)
    _set(b, "Coat Weight", coat)
    _set(b, "Transmission Weight", trans)
    if emit > 0:
        _set(b, "Emission Color", (*lin(emit_color or color), 1.0))
        _set(b, "Emission Strength", emit)
    if alpha < 1.0:
        try:
            mt.surface_render_method = "BLENDED"
        except Exception:
            pass
    _MATS[key] = mt
    return mt


def EM(color, strength=1.0):
    """Pure emission (unlit) material — screens, neon, sky, flames."""
    key = ("EM", str(color), strength)
    if key in _MATS:
        return _MATS[key]
    mt = bpy.data.materials.new("e%d" % len(_MATS))
    mt.use_nodes = True
    nt = mt.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*lin(color), 1.0)
    em.inputs[1].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    _MATS[key] = mt
    return mt


def GLOWMAT(color, strength=1.0, falloff=2.0):
    """Radial soft emissive sprite (blended). Use on a camera-facing plane (see glow())."""
    key = ("GL", str(color), strength, falloff)
    if key in _MATS:
        return _MATS[key]
    mt = bpy.data.materials.new("g%d" % len(_MATS))
    mt.use_nodes = True
    try:
        mt.surface_render_method = "BLENDED"
    except Exception:
        pass
    nt = mt.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*lin(color), 1.0)
    em.inputs[1].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mixn = nt.nodes.new("ShaderNodeMixShader")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sub = nt.nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value = 0.0
    mr.inputs[2].default_value = 0.5
    mr.inputs[3].default_value = 1.0
    mr.inputs[4].default_value = 0.0
    mr.clamp = True
    pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = falloff
    nt.links.new(tc.outputs["UV"], sub.inputs[0])
    nt.links.new(sub.outputs[0], ln.inputs[0])
    nt.links.new(ln.outputs["Value"], mr.inputs[0])
    nt.links.new(mr.outputs[0], pw.inputs[0])
    nt.links.new(pw.outputs[0], mixn.inputs[0])
    nt.links.new(tr.outputs[0], mixn.inputs[1])
    nt.links.new(em.outputs[0], mixn.inputs[2])
    nt.links.new(mixn.outputs[0], out.inputs[0])
    _MATS[key] = mt
    return mt


# Node-based procedural materials ---------------------------------------------------------

def _nt(name):
    mt = bpy.data.materials.new(name)
    mt.use_nodes = True
    return mt, mt.node_tree


def _coord(nt, axes="xy", scale=1.0, offset=(0, 0)):
    """Object-coordinate (== world, meshes are built in world space) -> 2D vector with scale."""
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    ai = {"x": 0, "y": 1, "z": 2}
    nt.links.new(sep.outputs[ai[axes[0]]], comb.inputs[0])
    nt.links.new(sep.outputs[ai[axes[1]]], comb.inputs[1])
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    mp.inputs["Location"].default_value = (offset[0], offset[1], 0)
    nt.links.new(comb.outputs[0], mp.inputs[0])
    return mp.outputs[0]


def _finish(nt, color_out, rough=0.5, metal=0.0, spec=0.5, coat=0.0, bump=None, bump_str=0.2,
            emit_out=None, emit_str=0.0, rough_out=None):
    b = _principled(nt)
    nt.links.new(color_out, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if rough_out is not None:
        nt.links.new(rough_out, b.inputs["Roughness"])
    _set(b, "Metallic", metal)
    _set(b, "Specular IOR Level", spec)
    _set(b, "Coat Weight", coat)
    if bump is not None:
        bn = nt.nodes.new("ShaderNodeBump")
        bn.inputs["Strength"].default_value = bump_str
        bn.inputs["Distance"].default_value = 0.05
        nt.links.new(bump, bn.inputs["Height"])
        nt.links.new(bn.outputs[0], b.inputs["Normal"])
    if emit_out is not None:
        nt.links.new(emit_out, b.inputs["Emission Color"])
        _set(b, "Emission Strength", emit_str)


def _rgb(nt, c):
    n = nt.nodes.new("ShaderNodeRGB")
    n.outputs[0].default_value = (*lin(c), 1.0)
    return n.outputs[0]


def _noise_var(nt, vec, base, amount=0.06, scale=14.0, detail=2.0):
    """Multiply colour by a gentle noise (1-amount .. 1+amount)."""
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = detail
    nt.links.new(vec, nz.inputs["Vector"])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = "MULTIPLY"
    mx.inputs[0].default_value = amount
    nt.links.new(base, mx.inputs[6])
    nt.links.new(nz.outputs["Color"], mx.inputs[7])
    return mx.outputs[2]


def MAT_checker(c1, c2, size=1.0, axes="xy", rough=0.35, spec=0.5, coat=0.0, noise=0.04, bump_str=0.0):
    key = ("CK", str(c1), str(c2), size, axes, rough, spec, coat, noise)
    if key in _MATS:
        return _MATS[key]
    mt, nt = _nt("ck")
    vec = _coord(nt, axes, 1.0 / size)
    ck = nt.nodes.new("ShaderNodeTexChecker")
    ck.inputs["Scale"].default_value = 1.0
    ck.inputs["Color1"].default_value = (*lin(c1), 1)
    ck.inputs["Color2"].default_value = (*lin(c2), 1)
    nt.links.new(vec, ck.inputs["Vector"])
    col = ck.outputs["Color"]
    if noise:
        col = _noise_var(nt, vec, col, noise, 3.0 / size * 1.0)
    _finish(nt, col, rough=rough, spec=spec, coat=coat)
    _MATS[key] = mt
    return mt


def MAT_tiles(c1, c2, grout, tile=(1.0, 1.0), grout_w=0.04, axes="xy", rough=0.3, spec=0.5, coat=0.0,
              offset=0.0, noise=0.05, bump_str=0.25, checker_mix=0.0):
    """Brick/tile texture (offset=0 -> square tiles, 0.5 -> brick bond). c1/c2 alternate per tile."""
    key = ("TL", str(c1), str(c2), str(grout), tile, grout_w, axes, rough, spec, coat, offset, noise,
           bump_str, checker_mix)
    if key in _MATS:
        return _MATS[key]
    mt, nt = _nt("tl")
    vec = _coord(nt, axes, 1.0)
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = offset
    br.offset_frequency = 2
    br.squash = 1.0
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Color1"].default_value = (*lin(c1), 1)
    br.inputs["Color2"].default_value = (*lin(c2), 1)
    br.inputs["Mortar"].default_value = (*lin(grout), 1)
    br.inputs["Mortar Size"].default_value = grout_w
    br.inputs["Mortar Smooth"].default_value = 0.1
    br.inputs["Bias"].default_value = 0.0
    br.inputs["Brick Width"].default_value = tile[0]
    br.inputs["Row Height"].default_value = tile[1]
    nt.links.new(vec, br.inputs["Vector"])
    col = br.outputs["Color"]
    if noise:
        col = _noise_var(nt, vec, col, noise, 4.0)
    _finish(nt, col, rough=rough, spec=spec, coat=coat,
            bump=br.outputs["Fac"] if bump_str else None, bump_str=bump_str)
    _MATS[key] = mt
    return mt


def MAT_stripes(c1, c2, period=1.0, axes="xy", axis=0, rough=0.7, ratio=0.5, spec=0.3, noise=0.0, soft=0.02):
    """Hard-edged stripes along a screen axis (axis 0 -> varies with first axis)."""
    key = ("ST", str(c1), str(c2), period, axes, axis, rough, ratio, spec, noise, soft)
    if key in _MATS:
        return _MATS[key]
    mt, nt = _nt("st")
    vec = _coord(nt, axes, 1.0 / period)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(vec, sep.inputs[0])
    fr = nt.nodes.new("ShaderNodeMath")
    fr.operation = "FRACT"
    nt.links.new(sep.outputs[axis], fr.inputs[0])
    st = nt.nodes.new("ShaderNodeMath")
    st.operation = "LESS_THAN"
    st.inputs[1].default_value = ratio
    nt.links.new(fr.outputs[0], st.inputs[0])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    nt.links.new(st.outputs[0], mx.inputs[0])
    mx.inputs[6].default_value = (*lin(c2), 1)
    mx.inputs[7].default_value = (*lin(c1), 1)
    col = mx.outputs[2]
    if noise:
        col = _noise_var(nt, vec, col, noise, 3.0)
    _finish(nt, col, rough=rough, spec=spec)
    _MATS[key] = mt
    return mt


def MAT_planks(c1, c2, grout="#3a2412", plank=(2.0, 0.28), axes="xy", rough=0.35, noise=0.10, offset=0.5,
               coat=0.15, grain=True):
    """Wood planks: brick texture with long planks + wave grain."""
    key = ("PL", str(c1), str(c2), str(grout), plank, axes, rough, noise, offset, coat, grain)
    if key in _MATS:
        return _MATS[key]
    mt, nt = _nt("pl")
    vec = _coord(nt, axes, 1.0)
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = offset
    br.offset_frequency = 1
    br.inputs["Color1"].default_value = (*lin(c1), 1)
    br.inputs["Color2"].default_value = (*lin(c2), 1)
    br.inputs["Mortar"].default_value = (*lin(grout), 1)
    br.inputs["Mortar Size"].default_value = 0.012
    br.inputs["Mortar Smooth"].default_value = 0.2
    br.inputs["Brick Width"].default_value = plank[0]
    br.inputs["Row Height"].default_value = plank[1]
    nt.links.new(vec, br.inputs["Vector"])
    col = br.outputs["Color"]
    if grain:
        # stretched noise along plank direction
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (0.5, 14.0, 1.0)
        nt.links.new(vec, mp.inputs[0])
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 3.0
        nz.inputs["Detail"].default_value = 4.0
        nt.links.new(mp.outputs[0], nz.inputs["Vector"])
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        mx.blend_type = "MULTIPLY"
        mx.inputs[0].default_value = noise
        nt.links.new(col, mx.inputs[6])
        nt.links.new(nz.outputs["Color"], mx.inputs[7])
        col = mx.outputs[2]
    _finish(nt, col, rough=rough, coat=coat, bump=br.outputs["Fac"], bump_str=0.15)
    _MATS[key] = mt
    return mt


def MAT_noise(c1, c2, scale=6.0, axes="xy", rough=0.8, detail=6.0, spec=0.2, bump_str=0.3, bump=True, stretch=(1, 1)):
    """Two-colour organic noise (grass, stone, plaster)."""
    key = ("NZ", str(c1), str(c2), scale, axes, rough, detail, spec, bump_str, bump, stretch)
    if key in _MATS:
        return _MATS[key]
    mt, nt = _nt("nz")
    vec = _coord(nt, axes, 1.0)
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (stretch[0], stretch[1], 1.0)
    nt.links.new(vec, mp.inputs[0])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = detail
    nz.inputs["Roughness"].default_value = 0.6
    nt.links.new(mp.outputs[0], nz.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (*lin(c1), 1)
    cr.color_ramp.elements[1].color = (*lin(c2), 1)
    cr.color_ramp.elements[0].position = 0.35
    cr.color_ramp.elements[1].position = 0.65
    nt.links.new(nz.outputs["Fac"], cr.inputs[0])
    _finish(nt, cr.outputs[0], rough=rough, spec=spec, bump=nz.outputs["Fac"] if bump else None, bump_str=bump_str)
    _MATS[key] = mt
    return mt


def MAT_gradient(c_bottom, c_top, z0, z1, axis=2, emit=1.0):
    """Emissive vertical gradient in world coords (sky). axis 2 = z, 1 = y."""
    key = ("GR", str(c_bottom), str(c_top), z0, z1, axis, emit)
    if key in _MATS:
        return _MATS[key]
    mt, nt = _nt("gr")
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[1].default_value = emit
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value = z0
    mr.inputs[2].default_value = z1
    mr.clamp = True
    nt.links.new(sep.outputs[axis], mr.inputs[0])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (*lin(c_bottom), 1)
    cr.color_ramp.elements[1].color = (*lin(c_top), 1)
    nt.links.new(mr.outputs[0], cr.inputs[0])
    nt.links.new(cr.outputs[0], em.inputs[0])
    nt.links.new(em.outputs[0], out.inputs[0])
    _MATS[key] = mt
    return mt


# ─────────────────────────────────────────────────────────────
# Geometry helpers
# ─────────────────────────────────────────────────────────────

def _link(ob, parent=None):
    bpy.context.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


def _finish_obj(ob, loc, rot, mat, smooth, subsurf, parent=None, scale=None):
    ob.location = loc
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    if scale is not None:
        ob.scale = scale
    if mat is not None:
        ob.data.materials.append(mat)
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
    if subsurf:
        md = ob.modifiers.new("ss", "SUBSURF")
        md.levels = subsurf
        md.render_levels = subsurf
    _link(ob, parent)
    return ob


def _mesh_from_bm(bm, name):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


def _crease(me, value, edge_filter=None):
    attr = me.attributes.get("crease_edge") or me.attributes.new("crease_edge", "FLOAT", "EDGE")
    vals = [value] * len(me.edges)
    if edge_filter is not None:
        vals = [value if edge_filter(me, e) else 0.0 for e in me.edges]
    attr.data.foreach_set("value", vals)


def rbox(size, loc=(0, 0, 0), mat=None, r=0.35, rot=(0, 0, 0), parent=None, name="box"):
    """Box with its BASE centred at loc, size=(w(x), d(y), h(z)). r = roundness 0..1 (0 = hard box)."""
    w, d, h = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= d
        v.co.z = (v.co.z + 0.5) * h
    me = _mesh_from_bm(bm, name)
    ss = 0
    if r > 0:
        _crease(me, max(0.0, 1.0 - r))
        ss = 2
    return _finish_obj(bpy.data.objects.new(name, me), loc, rot, mat, r > 0, ss, parent)


def cyl(r, h, loc=(0, 0, 0), mat=None, r2=None, seg=28, round_=0.35, rot=(0, 0, 0), parent=None,
        name="cyl", cap=True):
    """Cylinder/cone-frustum, BASE centred at loc; r bottom radius, r2 top radius."""
    r2 = r if r2 is None else r2
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r, radius2=r2, depth=h)
    for v in bm.verts:
        v.co.z += h / 2
    me = _mesh_from_bm(bm, name)
    ss = 0
    if round_ > 0 and cap:
        zs = [h * 0.5, -h * 0.5]
        _crease(me, max(0.0, 1.0 - round_),
                lambda m, e: (abs(m.vertices[e.vertices[0]].co.z - h) < 1e-5 and abs(m.vertices[e.vertices[1]].co.z - h) < 1e-5)
                or (abs(m.vertices[e.vertices[0]].co.z) < 1e-5 and abs(m.vertices[e.vertices[1]].co.z) < 1e-5))
        ss = 2
    ob = _finish_obj(bpy.data.objects.new(name, me), loc, rot, mat, True, ss, parent)
    return ob


def sph(r, loc=(0, 0, 0), mat=None, scale=(1, 1, 1), seg=32, rot=(0, 0, 0), parent=None, name="sph"):
    """UV sphere centred at loc; scale gives an ellipsoid."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg // 2), radius=r)
    me = _mesh_from_bm(bm, name)
    return _finish_obj(bpy.data.objects.new(name, me), loc, rot, mat, True, 0, parent, scale=scale)


def torus(R, r, loc=(0, 0, 0), mat=None, rot=(0, 0, 0), seg=40, rseg=14, parent=None, name="torus", par=None,
          mats=None, bands=8, sz=1.0):
    """Torus in the XY plane. mats=[m1,m2] alternates materials in `bands` angular bands. sz squashes the tube in z."""
    parent = parent or par
    bm = bmesh.new()
    # build via simple parametric ring
    verts = []
    for i in range(seg):
        a = TAU * i / seg
        row = []
        for j in range(rseg):
            b = TAU * j / rseg
            x = (R + r * math.cos(b)) * math.cos(a)
            y = (R + r * math.cos(b)) * math.sin(a)
            z = r * math.sin(b) * sz
            row.append(bm.verts.new((x, y, z)))
        verts.append(row)
    for i in range(seg):
        for j in range(rseg):
            fc = bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % rseg], verts[i][(j + 1) % rseg]))
            if mats:
                fc.material_index = int(i * bands / seg) % len(mats)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = _mesh_from_bm(bm, name)
    ob = _finish_obj(bpy.data.objects.new(name, me), loc, rot, mat if not mats else None, True, 0, parent)
    if mats:
        for m_ in mats:
            ob.data.materials.append(m_)
    return ob


def quad(p0, p1, p2, p3, mat=None, uv=False, name="quad", parent=None):
    """Quad from 4 WORLD points (counter-clockwise seen from the front)."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in (p0, p1, p2, p3)]
    f = bm.faces.new(vs)
    uvl = bm.loops.layers.uv.new("UVMap")
    for lp, uvv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uvl].uv = uvv
    me = _mesh_from_bm(bm, name)
    ob = bpy.data.objects.new(name, me)
    ob.location = (0, 0, 0)
    if mat:
        me.materials.append(mat)
    _link(ob, parent)
    return ob


def facing_plane(center, w, h, mat, name="sprite"):
    """Plane perpendicular to the view direction (so it looks undistorted from the shared camera)."""
    ax = math.radians(35.0)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    vs = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    f = bm.faces.new(vs)
    for lp, uvv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uvl].uv = uvv
    me = _mesh_from_bm(bm, name)
    ob = bpy.data.objects.new(name, me)
    me.materials.append(mat)
    ob.location = center
    # plane lies in XZ plane (normal -Y); tilt so normal points to camera (-view_dir)
    ob.rotation_euler = (ax, 0, 0)
    ob.visible_shadow = False
    _link(ob)
    return ob


def glow(center, size, color, strength=1.0, falloff=2.0):
    return facing_plane(center, size, size, GLOWMAT(color, strength, falloff), "glow")


def text3d(txt, loc, size, mat, extrude=0.02, rot=(55, 0, 0), align="CENTER", name="text", parent=None):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = txt
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.bevel_depth = extrude * 0.3
    ob = bpy.data.objects.new(name, cu)
    cu.materials.append(mat)
    ob.location = loc
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    _link(ob, parent)
    return ob


def curve_tube(points, radius, mat, bevel_res=4, name="tube", smooth=True, parent=None, cyclic=False):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER" if smooth else "POLY")
    if smooth:
        sp.bezier_points.add(len(points) - 1)
        for bp, p in zip(sp.bezier_points, points):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp.points.add(len(points) - 1)
        for pt, p in zip(sp.points, points):
            pt.co = (*p, 1.0)
    sp.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, cu)
    cu.materials.append(mat)
    _link(ob, parent)
    return ob


def empty(loc=(0, 0, 0), name="grp", parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.location = loc
    _link(ob, parent)
    return ob


# ─────────────────────────────────────────────────────────────
# Image IO (numpy) helpers
# ─────────────────────────────────────────────────────────────

def render_array(path=None):
    """Render current scene to a temp PNG and return float->uint8 RGBA array (h, w, 4), top-down."""
    sc = bpy.context.scene
    tmp = path or os.path.join(tempfile.gettempdir(), "mir_env_%d.png" % os.getpid())
    sc.render.filepath = tmp
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "STRAIGHT"
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    arr = arr.reshape(h, w, 4)[::-1]
    return np.clip(np.rint(arr * 255.0), 0, 255).astype(np.uint8)


def save_webp(arr, path, quality=88, alpha=True):
    """arr: uint8 (h,w,4) top-down RGBA -> WEBP via Blender (straight alpha, no colour conversion)."""
    h, w = arr.shape[:2]
    img = bpy.data.images.new("out", w, h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    img.alpha_mode = "STRAIGHT"
    flat = (arr[::-1].astype(np.float32) / 255.0).reshape(-1)
    img.pixels.foreach_set(flat)
    img.update()
    sc = bpy.context.scene
    ims = sc.render.image_settings
    ims.file_format = "WEBP"
    ims.color_mode = "RGBA" if alpha else "RGB"
    ims.color_depth = "8"
    ims.quality = int(quality)
    img.save_render(path, scene=sc)
    bpy.data.images.remove(img)
    ims.file_format = "PNG"
    return os.path.getsize(path)


def load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "STRAIGHT"
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return np.clip(np.rint(arr.reshape(h, w, 4)[::-1] * 255.0), 0, 255).astype(np.uint8)


# ═════════════════════════════════════════════════════════════
#  PROPS
# ═════════════════════════════════════════════════════════════
PROPS = {}          # emoji -> spec
PROP_ORDER = []


def prop(emoji, s, frames=1, fps=0, fit=None):
    """Register a prop builder. fn() builds the scene around the origin (floor contact point) and
    returns an optional anim(t) callback (t in [0,1), seamless loop)."""
    def deco(fn):
        PROPS[emoji] = dict(fn=fn, s=s, frames=frames, fps=fps, fit=fit)
        PROP_ORDER.append(emoji)
        return fn
    return deco


def mt(c, **kw):
    return c if isinstance(c, bpy.types.Material) else M(c, **kw)


def B(size, loc=(0, 0, 0), c="#ffffff", r=0.35, rot=(0, 0, 0), par=None, **kw):
    return rbox(size, loc, mt(c, **kw), r=r, rot=rot, parent=par)


def C(rad, h, loc=(0, 0, 0), c="#ffffff", r2=None, rot=(0, 0, 0), seg=28, rd=0.35, par=None, **kw):
    return cyl(rad, h, loc, mt(c, **kw), r2=r2, seg=seg, round_=rd, rot=rot, parent=par)


def S(rad, loc=(0, 0, 0), c="#ffffff", sc=(1, 1, 1), rot=(0, 0, 0), seg=24, par=None, **kw):
    return sph(rad, loc, mt(c, **kw), scale=sc, seg=seg, rot=rot, parent=par)


def panel(w, h, loc, rot=(0, 0, 0), mat=None, par=None, name="panel"):
    """Vertical panel (normal -Y, UV 0..1) centred at loc."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    vs = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    f = bm.faces.new(vs)
    for lp, uvv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uvl].uv = uvv
    me = _mesh_from_bm(bm, name)
    ob = bpy.data.objects.new(name, me)
    if mat is not None:
        me.materials.append(mat)
    ob.location = loc
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    _link(ob, par)
    return ob


def disc(rad, loc, rot=(0, 0, 0), mat=None, seg=48, par=None, name="disc"):
    """Flat disc in XY plane with polar UVs (0..1 box), facing +Z."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    c = bm.verts.new((0, 0, 0))
    ring = [bm.verts.new((rad * math.cos(TAU * i / seg), rad * math.sin(TAU * i / seg), 0)) for i in range(seg)]
    for i in range(seg):
        f = bm.faces.new((c, ring[i], ring[(i + 1) % seg]))
        for lp in f.loops:
            co = lp.vert.co
            lp[uvl].uv = (0.5 + co.x / (2 * rad), 0.5 + co.y / (2 * rad))
    me = _mesh_from_bm(bm, name)
    ob = bpy.data.objects.new(name, me)
    if mat is not None:
        me.materials.append(mat)
    ob.location = loc
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    _link(ob, par)
    return ob


def leaf(length, width, mat, loc=(0, 0, 0), rot=(0, 0, 0), bend=0.4, fold=0.25, n=8, par=None, droop=0.0, name="leaf"):
    """Leaf blade along local +Y, bending up (+Z) by `bend` (negative = droop), V-fold."""
    bm = bmesh.new()
    rows = []
    for i in range(n + 1):
        u = i / n
        wd = width * (math.sin(math.pi * min(1.0, u * 0.98 + 0.02)) ** 0.7) * (1 - 0.35 * u)
        z = bend * u * u * length - droop * u ** 3 * length
        y = u * length
        rows.append([bm.verts.new((-wd, y, z - fold * wd)), bm.verts.new((0, y, z)), bm.verts.new((wd, y, z - fold * wd))])
    for i in range(n):
        for j in range(2):
            bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = _mesh_from_bm(bm, name)
    ob = bpy.data.objects.new(name, me)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    ob.location = loc
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    _link(ob, par)
    return ob


def star_mesh(rad_out, rad_in, thick, mat, loc, rot=(0, 0, 0), points=4, par=None, name="star"):
    """Extruded n-point star in XZ plane facing -Y."""
    bm = bmesh.new()
    pts = []
    for i in range(points * 2):
        a = math.pi / 2 + math.pi * i / points
        rr = rad_out if i % 2 == 0 else rad_in
        pts.append((rr * math.cos(a), 0, rr * math.sin(a)))
    front = [bm.verts.new((p[0], -thick / 2, p[2])) for p in pts]
    back = [bm.verts.new((p[0], thick / 2, p[2])) for p in pts]
    ctr_f, ctr_b = bm.verts.new((0, -thick, 0)), bm.verts.new((0, thick, 0))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ctr_f, front[j], front[i]))
        bm.faces.new((ctr_b, back[i], back[j]))
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = _mesh_from_bm(bm, name)
    ob = bpy.data.objects.new(name, me)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = False
    ob.location = loc
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    ob.visible_shadow = False
    _link(ob, par)
    return ob


def set_visible(ob, on):
    ob.hide_render = not on
    ob.hide_viewport = not on


def srgb_arr_to_lin(a):
    f = a.astype(np.float32) / 255.0
    return np.where(f <= 0.04045, f / 12.92, ((f + 0.055) / 1.055) ** 2.4)


class PixScreen:
    """A small emissive pixel-art screen driven by a numpy RGB uint8 array (h, w, 3), top-down."""

    def __init__(self, name, w, h, strength=1.0, emissive=True, rough=0.4):
        self.w, self.h = w, h
        self.img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
        self.img.colorspace_settings.name = "Non-Color"
        mt_ = bpy.data.materials.new(name)
        mt_.use_nodes = True
        nt = mt_.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        tx = nt.nodes.new("ShaderNodeTexImage")
        tx.image = self.img
        tx.interpolation = "Closest"
        tx.extension = "CLIP"
        if emissive:
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs[1].default_value = strength
            nt.links.new(tx.outputs["Color"], em.inputs[0])
            nt.links.new(em.outputs[0], out.inputs[0])
        else:
            b = nt.nodes.new("ShaderNodeBsdfPrincipled")
            b.inputs["Roughness"].default_value = rough
            nt.links.new(tx.outputs["Color"], b.inputs["Base Color"])
            nt.links.new(b.outputs[0], out.inputs[0])
        self.mat = mt_
        self.set(np.zeros((h, w, 3), np.uint8))

    def set(self, arr):
        lin_ = srgb_arr_to_lin(arr[..., :3])
        buf = np.ones((self.h, self.w, 4), np.float32)
        buf[..., :3] = lin_
        self.img.pixels.foreach_set(buf[::-1].reshape(-1))
        self.img.update()


def bitmap(rows, palette):
    """['..##', ...] + {'#':(r,g,b)} -> uint8 array"""
    h, w = len(rows), len(rows[0])
    a = np.zeros((h, w, 3), np.uint8)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            a[y, x] = palette.get(ch, (0, 0, 0))
    return a


def blit(dst, src, x, y, key=(0, 0, 0)):
    h, w = src.shape[:2]
    for j in range(h):
        for i in range(w):
            yy, xx = y + j, x + i
            if 0 <= yy < dst.shape[0] and 0 <= xx < dst.shape[1] and tuple(src[j, i]) != key:
                dst[yy, xx] = src[j, i]


def ease_loop(t, k=1, phase=0.0):
    return math.sin(TAU * (k * t + phase))


# ─────────────────────────────────────────────────────────────
# Prop rendering driver
# ─────────────────────────────────────────────────────────────
PROP_SAMPLES = 24
ORIGIN_PAD = 46          # px below the anchor in the canvas


def props_lighting():
    set_world((0.92, 0.94, 1.0), 0.62)
    add_sun("key", (-5.0, -6.0, 8.0), (0, 0, 0.6), 1.35, color=(1.0, 0.95, 0.86), angle=0.2)
    f = add_sun("fill", (6.0, -3.0, 3.5), (0, 0, 0.6), 0.45, color=(0.85, 0.92, 1.0), angle=0.5)
    f.data.use_shadow = False


def canvas_for(s):
    return int(s * 2 * 2.0) + 60, int(s * 2 * 3.2) + 90


def _build_prop(emoji, k, cw, ch, samples):
    spec = PROPS[emoji]
    clear_scene()
    setup_scene(cw, ch, samples=samples, transparent=True)
    props_lighting()
    random.seed(sum(ord(c) for c in emoji))
    anim = spec["fn"]()
    cy_up = (ch / 2.0 - ORIGIN_PAD) / (PPU * k)
    make_camera(0.0, cy_up, cw, ch, k)
    return anim


def _bbox(arr, thr=6):
    ys, xs = np.nonzero(arr[..., 3] > thr)
    if len(xs) == 0:
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def render_prop(emoji, force=False):
    spec = PROPS[emoji]
    path = os.path.join(FRAMES_DIR, prop_code(emoji) + ".npz")
    if not force and os.path.exists(path):
        d = np.load(path)
        meta = {k: int(d[k]) if k != "k" else float(d[k]) for k in ("ax", "ay", "s", "frames", "fps", "k")}
        log("prop", emoji, "(cached)")
        return d["px"], meta
    s = spec["s"]
    n = spec["frames"]
    cw, ch = canvas_for(s)
    # pass 1: measure at k=1 (t = 0 and 0.5)
    anim = _build_prop(emoji, 1.0, cw, ch, 6)
    boxes = []
    for t in ((0.0, 0.5) if (anim and n > 1) else (0.0,)):
        if anim:
            anim(t)
        b = _bbox(render_array())
        if b:
            boxes.append(b)
    x0 = min(b[0] for b in boxes)
    y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes)
    y1 = max(b[3] for b in boxes)
    wpx, hpx = float(x1 - x0), float(y1 - y0)
    fit_w, fit_h = (spec["fit"] or (2.0 * s, 2.0 * s * 1.3))
    k = min(fit_w / wpx, fit_h / hpx)
    k = max(0.45, min(2.2, k))
    # pass 2: final
    anim = _build_prop(emoji, k, cw, ch, PROP_SAMPLES)
    frames = []
    for i in range(n):
        if anim:
            anim(i / float(n))
        frames.append(render_array())
    bb = [_bbox(f) for f in frames]
    bb = [b for b in bb if b]
    X0 = max(0, min(b[0] for b in bb) - 2)
    Y0 = max(0, min(b[1] for b in bb) - 2)
    X1 = min(cw, max(b[2] for b in bb) + 2)
    Y1 = min(ch, max(b[3] for b in bb) + 2)
    crop = np.stack([f[Y0:Y1, X0:X1] for f in frames])
    ox, oy = cw / 2.0, ch - ORIGIN_PAD
    meta = dict(ax=int(round(ox - X0)), ay=int(round(oy - Y0)), s=s, frames=n, fps=spec["fps"], k=round(k, 3))
    path = os.path.join(FRAMES_DIR, prop_code(emoji) + ".npz")
    np.savez_compressed(path, px=crop, **meta)
    log("prop", emoji, "k=%.2f" % k, "size", crop.shape[2], "x", crop.shape[1], "frames", n)
    return crop, meta


def prop_code(emoji):
    return "-".join("%x" % ord(c) for c in emoji)


# ═════════════════════════════════════════════════════════════
#  PROP MODELS
# ═════════════════════════════════════════════════════════════
LEAF1, LEAF2, LEAF3 = "#2fa84f", "#46c25f", "#1f8a45"
WOOD, WOOD_L, WOOD_D = "#b9743a", "#e0a96a", "#7a4a22"
GOLD = dict(c="#ffc83d", rough=0.28, metal=0.9)


@prop("🖥️", 46)
def p_desk():
    wood = M("#c0733a", 0.45, coat=0.25)
    B((1.0, 0.56, 0.5), (0, 0, 0), wood, r=0.25)
    B((1.1, 0.64, 0.07), (0, 0, 0.5), "#fff0cf", r=0.5, rough=0.3)
    B((0.34, 0.02, 0.26), (0, -0.30, 0.12), "#8f5226", r=0.2)           # drawer front
    S(0.035, (0, -0.32, 0.14), "#ffc83d", rough=0.3, metal=0.8)
    # monitor
    B((0.2, 0.12, 0.06), (-0.12, 0.08, 0.57), "#ffffff", r=0.6)
    B((0.05, 0.05, 0.2), (-0.12, 0.08, 0.57), "#dfe6ef", r=0.4)
    B((0.62, 0.07, 0.46), (-0.12, 0.08, 0.78), "#f4f6fb", r=0.5, rough=0.3)
    panel(0.54, 0.38, (-0.12, 0.04, 1.01), (0, 0, 0), EM("#6fd6ff", 0.85))
    B((0.46, 0.2, 0.04), (-0.16, -0.12, 0.57), "#e9eef7", r=0.6)            # keyboard
    # mug + sticky note + lamp
    C(0.07, 0.12, (0.38, -0.08, 0.57), "#ff5d9e", rd=0.3)
    B((0.14, 0.12, 0.012), (0.34, 0.12, 0.57), "#ffe14d", r=0, rot=(0, 0, 20))
    C(0.05, 0.02, (0.4, 0.14, 0.57), "#3a3a4a")
    C(0.012, 0.22, (0.4, 0.14, 0.59), "#3a3a4a")
    S(0.06, (0.4, 0.1, 0.82), "#fff1a8", sc=(1, 1.4, 0.8), emit=3.0)
    return None


@prop("🛎️", 44)
def p_bell():
    g = M("#ffc83d", 0.22, metal=1.0)
    C(0.46, 0.06, (0, 0, 0), "#7a4a22", rd=0.5, rough=0.4)
    C(0.4, 0.07, (0, 0, 0.06), g, rd=0.5)
    S(0.34, (0, 0, 0.13), g, sc=(1, 1, 0.95), seg=32)
    # dome upper half only: hide lower by plate (already)
    C(0.05, 0.1, (0, 0, 0.42), g, rd=0.5)
    S(0.085, (0, 0, 0.55), "#ff5d6c", rough=0.3)
    B((0.1, 0.02, 0.12), (-0.18, -0.28, 0.12), "#ffffff", r=0.1, rot=(-40, 0, 0), rough=0.9)
    S(0.04, (0.24, -0.1, 0.06), "#ffffff", rough=0.4)
    return None


@prop("🪴", 40)
def p_plant():
    pot = M("#e0764a", 0.55)
    C(0.34, 0.42, (0, 0, 0), pot, r2=0.4, rd=0.3)
    C(0.43, 0.09, (0, 0, 0.4), "#c9603a", rd=0.5)
    C(0.37, 0.02, (0, 0, 0.48), "#5a3a22", rd=0.0, rough=0.9)
    rnd = random.Random(3)
    for i in range(9):
        a = i * 40 + rnd.uniform(-12, 12)
        L = rnd.uniform(0.6, 0.9)
        leaf(L, 0.17, M([LEAF1, LEAF2, LEAF3][i % 3], 0.5), (0, 0, 0.48), (-rnd.uniform(40, 62), 0, a), bend=0.25, fold=0.35)
    return None


def sofa_model(c_main="#2ec4b6", c_dark="#1d9c91", c_cush="#ffd166", w=1.5):
    m = M(c_main, 0.65)
    md = M(c_dark, 0.65)
    for sx in (-1, 1):
        B((0.14, 0.2, 0.06), (sx * (w / 2 - 0.1), -0.06, 0), "#5a3a22", r=0.3)
        B((0.14, 0.2, 0.06), (sx * (w / 2 - 0.1), 0.08, 0), "#5a3a22", r=0.3)
    B((w, 0.6, 0.2), (0, 0, 0.06), md, r=0.45)
    B((w - 0.1, 0.17, 0.55), (0, 0.24, 0.12), m, r=0.6)                  # back
    for sx in (-1, 1):
        B((0.2, 0.6, 0.46), (sx * (w / 2 - 0.1), 0, 0.1), m, r=0.65)    # arms
    sw = (w - 0.4) / 2
    for sx in (-1, 1):
        B((sw, 0.46, 0.17), (sx * (sw / 2 + 0.004), -0.05, 0.26), m, r=0.7)      # seat cushions
        B((sw - 0.04, 0.14, 0.34), (sx * (sw / 2 + 0.004), 0.14, 0.3), m, r=0.75, rot=(-8, 0, 0))
    B((0.22, 0.12, 0.22), (-w * 0.28, -0.04, 0.45), c_cush, r=0.8, rot=(-14, 0, 18))
    B((0.22, 0.12, 0.22), (w * 0.3, -0.04, 0.45), "#ff5d9e", r=0.8, rot=(-14, 0, -14))


@prop("🛋️", 78)
def p_sofa():
    sofa_model()
    return None


@prop("🪟", 60)
def p_window():
    frame = M("#fffaf0", 0.4)
    B((1.1, 0.12, 0.1), (0, 0, 0.0), frame, r=0.4)
    B((1.1, 0.12, 0.1), (0, 0, 1.75), frame, r=0.4)
    for sx in (-1, 1):
        B((0.1, 0.12, 1.75), (sx * 0.5, 0, 0.0), frame, r=0.4)
    B((0.06, 0.1, 1.7), (0, 0, 0.05), frame, r=0.3)
    B((1.0, 0.1, 0.06), (0, 0, 0.9), frame, r=0.3)
    panel(0.9, 1.65, (0, 0.02, 0.9), (0, 0, 0), MAT_gradient("#c6ecff", "#58b9ff", 0.1, 1.7, 2, 0.95))
    S(0.12, (0.2, 0.0, 1.35), "#fff7c4", emit=3.0, sc=(1, 0.3, 1))
    S(0.1, (-0.2, 0.0, 0.7), "#ffffff", emit=1.2, sc=(1.6, 0.3, 0.7))
    B((1.3, 0.28, 0.06), (0, -0.1, -0.03), "#ffffff", r=0.5)             # sill
    B((1.4, 0.05, 0.05), (0, -0.1, 1.95), "#ffc83d", r=0.8, metal=0.8, rough=0.3)
    for sx in (-1, 1):
        S(0.06, (sx * 0.72, -0.1, 1.95), "#ffc83d", metal=0.8, rough=0.3)
        # curtain
        cur = M("#ff6fa5", 0.8)
        for i in range(4):
            B((0.1, 0.12, 1.85 - 0.04 * i), (sx * (0.52 + i * 0.07 - 0.05), -0.13 - 0.03 * (i % 2), 0.04 + 0.02 * i), cur if i % 2 == 0 else M("#ff4f93", 0.8), r=0.9)
        B((0.34, 0.05, 0.06), (sx * 0.78, -0.18, 0.9), "#ffd166", r=0.8)
    return None


@prop("🧳", 42)
def p_suitcase():
    g = M("#ffc83d", 0.3, metal=0.9)
    red = M("#ff5a4f", 0.38, coat=0.3)
    grp = empty((0, 0, 0))
    grp.rotation_euler = (0, 0, math.radians(-22))
    B((0.7, 0.34, 0.9), (0, 0, 0.1), red, r=0.5, par=grp)
    for sx in (-1, 1):
        B((0.05, 0.36, 0.78), (sx * 0.2, 0, 0.16), "#ffeacc", r=0.5, par=grp)
        B((0.09, 0.36, 0.09), (sx * 0.3, 0, 0.94), g, r=0.5, par=grp)
        C(0.06, 0.06, (sx * 0.24, 0, 0.0), "#333344", rd=0.5, par=grp)
    B((0.34, 0.04, 0.22), (0, -0.18, 0.5), "#fff0b3", r=0.5, par=grp)
    S(0.05, (0, -0.2, 0.5), "#ff5a4f", par=grp)
    B((0.3, 0.05, 0.05), (0, 0, 1.0), "#2a2a38", r=0.8, par=grp)
    for sx in (-1, 1):
        B((0.05, 0.05, 0.1), (sx * 0.13, 0, 1.0), "#2a2a38", r=0.8, par=grp)
    B((0.08, 0.04, 0.2), (-0.34, 0.1, 0.1), "#e04030", r=0.5, rot=(0, 0, 90), par=grp)
    return None


def palm_tree(scale=1.0, trunk_h=1.7, frond_n=9):
    rnd = random.Random(7)
    brown, brown2 = M("#a8683a", 0.8), M("#c98d57", 0.8)
    pts = []
    n = 7
    root = empty((0, 0, 0))
    for i in range(n):
        u = i / (n - 1)
        x = 0.22 * math.sin(u * 1.6) * 1.0
        z = trunk_h * u
        rr = 0.13 - 0.05 * u
        tilt = math.degrees(math.atan2(0.22 * 1.6 * math.cos(u * 1.6), trunk_h)) * 0.8
        C(rr, trunk_h / n * 1.12, (x, 0, z), brown if i % 2 == 0 else brown2, rot=(0, tilt, 0), rd=0.5, par=root)
    tx, tz = 0.22 * math.sin(1.6), trunk_h + 0.02
    crown = empty((tx, 0, tz), parent=root)
    S(0.12, (0, 0, 0.02), "#7a4a22", par=crown)
    fronds = []
    for i in range(frond_n):
        a = i * 360.0 / frond_n + rnd.uniform(-8, 8)
        pitch = -rnd.uniform(12, 30)
        fr = empty((0, 0, 0), parent=crown)
        fr.rotation_euler = (0, 0, math.radians(a))
        inner = empty((0, 0, 0), parent=fr)
        inner.rotation_euler = (math.radians(pitch), 0, 0)
        leaf(1.35 + 0.15 * rnd.random(), 0.2, M([LEAF1, LEAF2, LEAF3][i % 3], 0.5), (0, 0, 0), (0, 0, 0), bend=0.12, fold=0.45, n=10, droop=0.9, par=inner)
        fronds.append((inner, pitch, rnd.random()))
    for i in range(3):
        a = i * 120 + 30
        S(0.075, (0.1 * math.cos(math.radians(a)), 0.1 * math.sin(math.radians(a)), -0.03), "#8a4a1d", par=crown)

    def anim(t):
        crown.rotation_euler = (math.radians(1.8 * math.sin(TAU * t)), math.radians(1.5 * math.sin(TAU * t + 1.0)), 0)
        for inner, pitch, ph in fronds:
            inner.rotation_euler = (math.radians(pitch + 4.5 * math.sin(TAU * t + ph * TAU)), 0, 0)
    anim(0)
    return anim


@prop("🌴", 74, frames=8, fps=6)
def p_palm():
    return palm_tree()


@prop("🗝️", 36)
def p_key():
    g = M("#ffc83d", 0.25, metal=1.0)
    C(0.34, 0.1, (0, 0, 0), "#d93a5a", rd=0.5, rough=0.45)
    C(0.28, 0.08, (0, 0, 0.1), "#7a1f33", rd=0.5, rough=0.8)
    key = empty((0, 0, 0.3))
    key.rotation_euler = (0, 0, 0)
    torus(0.19, 0.055, (0, 0, 1.05), g, rot=(90, 0, 0), par=key)
    B((0.07, 0.07, 0.85), (0, 0, 0.12), g, r=0.8, par=key)
    for i, w in enumerate((0.22, 0.17, 0.12)):
        B((w, 0.07, 0.08), (w / 2, 0, 0.18 + i * 0.13), g, r=0.7, par=key)
    return None



# ── Animated props ──────────────────────────────────────────

@prop("🪩", 70, frames=8, fps=8)
def p_disco():
    # Sleek chrome pedestal + rotating mirrored disco ball + sparkle flecks
    C(0.42, 0.08, (0, 0, 0), "#2c2244", rd=0.5, rough=0.35)
    C(0.08, 0.55, (0, 0, 0.08), "#c8d4e8", metal=0.95, rough=0.18, rd=0.3)
    C(0.28, 0.05, (0, 0, 0.62), "#b06aff", emit=0.8, rd=0.4)
    pivot = empty((0, 0, 1.15))
    S(0.46, (0, 0, 0), "#dce6f5", metal=0.95, rough=0.12, seg=24, par=pivot)
    cols = ["#ffffff", "#7ef9ff", "#ff6ec7", "#ffe45e", "#b088ff"]
    rnd = random.Random(42)
    for row in range(6):
        phi = math.radians(-62 + row * 25)
        n_ring = max(6, int(14 * math.cos(phi)))
        for i in range(n_ring):
            th = TAU * i / n_ring + row * 0.2
            x = 0.465 * math.cos(phi) * math.cos(th)
            y = 0.465 * math.cos(phi) * math.sin(th)
            z = 0.465 * math.sin(phi)
            c = cols[(row + i) % len(cols)]
            em = 1.6 if (row + i) % 3 == 0 else 0.15
            B((0.085, 0.085, 0.03), (x, y, z), c, r=0.1,
              rot=(0, -math.degrees(phi), math.degrees(th)),
              metal=0.9, rough=0.1, emit=em, par=pivot)
    stars = []
    for i, (sx, sy, sz, sc) in enumerate([(-0.55, -0.25, 1.45, "#7ef9ff"),
                                          (0.58, -0.2, 1.35, "#ff6ec7"),
                                          (0.0, -0.45, 1.7, "#ffe45e"),
                                          (-0.4, -0.4, 0.85, "#ffffff")]):
        st = star_mesh(0.11, 0.03, 0.02, EM(sc, 1.8), (sx, sy, sz))
        stars.append((st, i))

    def anim(t):
        pivot.rotation_euler = (0, 0, TAU * t)
        for st, idx in stars:
            sc = 0.65 + 0.55 * (0.5 + 0.5 * math.sin(TAU * (t + idx * 0.25)))
            st.scale = (sc, sc, sc)
    anim(0)
    return anim


@prop("🏊", 150, frames=8, fps=6)
def p_pool():
    # Rounded tile pool deck + recessed shimmering water + chrome ladder + float ring
    B((3.1, 2.1, 0.18), (0, 0, 0), "#e8f7ff", r=0.35, rough=0.35)
    B((2.85, 1.85, 0.21), (0, 0, 0.01), "#7fe3ff", r=0.3, rough=0.25)
    water = B((2.65, 1.65, 0.06), (0, 0, 0.15), "#18b8f0", r=0.2, rough=0.12, spec=0.9, coat=0.6)
    # Animated ripple bars
    ripples = []
    for i in range(4):
        rp = B((0.75 + 0.2 * (i % 2), 0.07, 0.02), (-0.6 + 0.42 * i, -0.35 + 0.22 * i, 0.205),
               "#aef4ff", r=0.8, emit=0.45)
        ripples.append((rp, -0.6 + 0.42 * i, -0.35 + 0.22 * i, i))
    # Float ring
    ring = torus(0.24, 0.08, (0.55, -0.15, 0.22), mats=[M("#ff5d8f", 0.35), M("#fff7ae", 0.35)], bands=8, sz=0.85)
    # Chrome ladder on right edge
    for dy in (-0.18, 0.18):
        C(0.03, 0.45, (1.28, dy, 0.18), "#d9e4f0", metal=0.95, rough=0.15)
        C(0.03, 0.22, (1.28, dy, 0.52), "#d9e4f0", metal=0.95, rough=0.15, rot=(0, -35, 0))
    for hz in (0.30, 0.46):
        C(0.024, 0.38, (1.28, -0.19, hz), "#d9e4f0", metal=0.95, rough=0.15, rot=(-90, 0, 0))

    def anim(t):
        ring.location = (0.55 + 0.06 * math.sin(TAU * t), -0.15 + 0.05 * math.cos(TAU * t),
                         0.22 + 0.025 * math.sin(TAU * t * 2))
        ring.rotation_euler = (math.radians(4 * math.sin(TAU * t)), math.radians(4 * math.cos(TAU * t)), TAU * 0.12 * math.sin(TAU * t))
        for rp, bx, by, idx in ripples:
            ph = t + idx * 0.25
            rp.location = (bx + 0.12 * math.sin(TAU * ph), by + 0.06 * math.cos(TAU * ph), 0.205)
            sc = 0.8 + 0.35 * (0.5 + 0.5 * math.sin(TAU * ph))
            rp.scale = (sc, 1.0, 1.0)
        water.location = (0, 0, 0.15 + 0.012 * math.sin(TAU * t))
    anim(0)
    return anim


@prop("🕹️", 52, frames=8, fps=8)
def p_arcade():
    # Retro arcade cabinet with animated PixScreen + moving joystick + marquee
    B((0.88, 0.72, 0.92), (0, 0, 0), "#352866", r=0.2, rough=0.4)
    B((0.88, 0.56, 0.65), (0, 0.08, 0.92), "#473688", r=0.2, rough=0.4)
    B((0.92, 0.62, 0.14), (0, 0.04, 1.54), "#2b2054", r=0.25)
    panel(0.76, 0.14, (0, -0.28, 1.59), (12, 0, 0), EM("#ff4fd8", 1.2))
    scr = PixScreen("arc_scr", 16, 12, strength=1.4)
    panel(0.68, 0.50, (0, -0.21, 1.22), (12, 0, 0), scr.mat)
    # Control deck + buttons
    B((0.92, 0.30, 0.08), (0, -0.32, 0.88), "#221a44", r=0.35)
    stick = empty((-0.20, -0.34, 0.96))
    C(0.018, 0.12, (0, 0, 0), "#cfd8e3", metal=0.9, par=stick)
    S(0.055, (0, 0, 0.13), "#ff3b6b", rough=0.25, par=stick)
    for idx, (bx, bc) in enumerate([(0.08, "#45f0df"), (0.20, "#ffe45e"), (0.30, "#ff4fd8")]):
        C(0.04, 0.03, (bx, -0.34, 0.96), bc, rough=0.3)

    inv_a = bitmap(["..#...#..", "...#.#...", "..#####..", ".##.#.##.", "#########", "#.#####.#", "#.#...#.#", "...#.#..."],
                   {"#": (80, 255, 180)})
    inv_b = bitmap(["..#...#..", "#..#.#..#", "#.#####.#", "###.#.###", "#########", ".#######.", "..#...#..", ".#.....#."],
                   {"#": (255, 95, 210)})

    def anim(t):
        f = int(round(t * 8)) % 8
        arr = np.zeros((12, 16, 3), np.uint8)
        arr[0:2, :] = (20, 12, 50)
        spr = inv_a if f % 2 == 0 else inv_b
        ox = int(round(3.5 + 3.0 * math.sin(TAU * t)))
        blit(arr, spr, ox, 2)
        arr[10, 6:10] = (90, 220, 255)
        arr[9 - (f % 4) * 2, 7] = (255, 240, 90)
        scr.set(arr)
        stick.rotation_euler = (math.radians(10 * math.sin(TAU * t * 2)), math.radians(16 * math.cos(TAU * t)), 0)
    anim(0)
    return anim


@prop("👾", 46, frames=8, fps=6)
def p_invader():
    # 3D voxel space invader on glowing neon pedestal
    C(0.36, 0.08, (0, 0, 0), "#251c48", rd=0.45)
    C(0.30, 0.04, (0, 0, 0.08), "#56f0ff", emit=1.1, rd=0.3)
    inv = empty((0, 0, 0.36))
    rows = [
        "..#.....#..",
        "...#...#...",
        "..#######..",
        ".##.###.##.",
        "###########",
        "#.#######.#",
        "#.#.....#.#",
        "...##.##...",
    ]
    u = 0.075
    m_body = M("#9b5cff", 0.3, emit=0.35)
    m_eye = EM("#56f0ff", 1.8)
    for rz, row in enumerate(rows):
        z = (len(rows) - 1 - rz) * u
        for cx, ch in enumerate(row):
            if ch == "#":
                x = (cx - 5) * u
                is_eye = (rz == 3 and cx in (3, 7))
                B((u * 0.94, u * 1.3, u * 0.94), (x, 0, z), m_eye if is_eye else m_body, r=0.25, par=inv)

    def anim(t):
        inv.location = (0, 0, 0.36 + 0.08 * math.sin(TAU * t))
        inv.rotation_euler = (0, 0, math.radians(10 * math.sin(TAU * t)))
    anim(0)
    return anim


@prop("📺", 60, frames=8, fps=6)
def p_tv():
    # Retro rounded TV on wooden legs with rabbit-ear antennae & animated screen
    for sx in (-0.36, 0.36):
        for sy in (-0.18, 0.18):
            C(0.035, 0.24, (sx, sy, 0), "#7a4a22", rot=(0, -8 * sx, 0), rd=0.4)
    B((1.05, 0.56, 0.72), (0, 0, 0.22), "#d6683a", r=0.45, rough=0.38)
    B((0.92, 0.44, 0.58), (0, -0.08, 0.29), "#242432", r=0.35)
    scr = PixScreen("tv_scr", 16, 12, strength=1.25)
    panel(0.68, 0.48, (-0.07, -0.31, 0.58), (0, 0, 0), scr.mat)
    for dz in (0.48, 0.66):
        C(0.05, 0.04, (0.36, -0.30, dz), "#ffc83d", metal=0.85, rot=(90, 0, 0))
    # Rabbit ears
    C(0.06, 0.04, (0, 0, 0.94), "#333344")
    for sx in (-1, 1):
        C(0.015, 0.36, (sx * 0.03, 0, 0.96), "#cfd8e3", metal=0.9, rot=(0, sx * 28, 0))
        S(0.035, (sx * 0.20, 0, 1.28), "#ff5d8f", rough=0.3)

    bars = [(255, 90, 90), (255, 210, 80), (90, 235, 140), (80, 200, 255), (190, 110, 255)]

    def anim(t):
        f = int(round(t * 8)) % 8
        arr = np.zeros((12, 16, 3), np.uint8)
        for x in range(16):
            arr[:, x] = bars[((x // 3) + f) % len(bars)]
        bx = int(round(7 + 4 * math.sin(TAU * t)))
        by = int(round(5 + 3 * math.cos(TAU * t * 2)))
        arr[max(0, by - 1):min(12, by + 2), max(0, bx - 1):min(16, bx + 2)] = (255, 255, 255)
        scr.set(arr)
    anim(0)
    return anim


@prop("🎛️", 50, frames=8, fps=8)
def p_mixer():
    # DJ mixing console on stand with spinning platters & animated VU LEDs
    B((0.95, 0.58, 0.14), (0, 0, 0.55), "#262838", r=0.25, rough=0.35)
    for sx in (-0.40, 0.40):
        C(0.04, 0.56, (sx, 0, 0), "#1c1e2a", rd=0.3)
    B((0.76, 0.08, 0.05), (0, 0, 0.18), "#1c1e2a", r=0.3)
    platters = []
    for sx in (-0.27, 0.27):
        C(0.18, 0.03, (sx, -0.04, 0.69), "#141620", rd=0.3)
        pl = empty((sx, -0.04, 0.725))
        C(0.05, 0.015, (0, 0, 0), "#ff4fd8" if sx < 0 else "#45f0df", emit=0.9, par=pl)
        B((0.12, 0.025, 0.012), (0.08, 0, 0.008), "#ffffff", r=0.1, par=pl)
        platters.append(pl)
    # Center faders + VU meter bars
    leds = []
    for i in range(4):
        c = "#45f0df" if i < 2 else ("#ffe45e" if i == 2 else "#ff4f7b")
        for sx in (-0.045, 0.045):
            b = B((0.04, 0.03, 0.03), (sx, -0.14 + i * 0.06, 0.69), c, r=0.2, emit=1.0)
            leds.append((b, i))

    def anim(t):
        platters[0].rotation_euler = (0, 0, TAU * t)
        platters[1].rotation_euler = (0, 0, -TAU * t)
        for b, idx in leds:
            on = 0.5 + 0.5 * math.sin(TAU * (t * 2 + idx * 0.25)) > 0.35
            b.scale = (1.0, 1.0, 1.5 if on else 0.5)
    anim(0)
    return anim


@prop("🍳", 50, frames=8, fps=8)
def p_pan():
    # Portable burner + frying pan with sunny-side-up egg + rising steam puffs
    B((0.72, 0.68, 0.14), (0, 0, 0), "#3b4252", r=0.3, rough=0.35)
    C(0.24, 0.03, (0, 0, 0.14), "#ff6b35", emit=0.7)
    # Pan + handle
    C(0.38, 0.10, (-0.06, 0, 0.17), "#262832", r2=0.42, rd=0.35, rough=0.35, metal=0.6)
    B((0.46, 0.09, 0.06), (0.50, 0, 0.22), "#2b2d38", r=0.5, rot=(0, -8, 0))
    # Egg white + yolk
    S(0.18, (-0.06, 0, 0.26), "#fffdf5", sc=(1.1, 0.95, 0.25), rough=0.3)
    S(0.09, (-0.04, -0.02, 0.29), "#ffb703", sc=(1, 1, 0.6), rough=0.25)
    steams = [S(0.06, (-0.08 + 0.08 * i, 0, 0.42), "#ffffff", alpha=0.65, rough=0.9) for i in range(3)]

    def anim(t):
        for i, st in enumerate(steams):
            u = (t + i / 3.0) % 1.0
            st.location = (-0.12 + 0.12 * i + 0.04 * math.sin(TAU * u), 0, 0.36 + u * 0.45)
            sc = math.sin(math.pi * u) * 1.15 + 0.01
            st.scale = (sc, sc, sc)
    anim(0)
    return anim


@prop("🥘", 54, frames=8, fps=8)
def p_paella():
    # Wide paella pan on trivet with saffron rice, shrimp, peas & simmering steam
    C(0.46, 0.08, (0, 0, 0), "#3a3a48", rd=0.4)
    C(0.54, 0.14, (0, 0, 0.08), "#2c2e38", r2=0.58, rd=0.3, metal=0.7, rough=0.35)
    for sx in (-1, 1):
        torus(0.08, 0.025, (sx * 0.60, 0, 0.20), M("#d9483b", 0.35), rot=(0, 20 * sx, 0))
    C(0.50, 0.04, (0, 0, 0.18), "#ffbe3b", rd=0.2, rough=0.6)
    # Garnish: shrimp/peppers/peas
    for a, col in [(0, "#ff5d4f"), (70, "#ff5d4f"), (145, "#42b850"), (220, "#ff5d4f"), (295, "#42b850")]:
        S(0.065, (0.24 * math.cos(math.radians(a)), 0.24 * math.sin(math.radians(a)), 0.22), col, sc=(1.3, 0.8, 0.6))
    S(0.08, (0, 0, 0.23), "#ff6b4a", sc=(1.1, 1.1, 0.6))
    steams = [S(0.06, (0, 0, 0.35), "#ffffff", alpha=0.6, rough=0.9) for _ in range(3)]

    def anim(t):
        for i, st in enumerate(steams):
            u = (t + i / 3.0) % 1.0
            st.location = (0.14 * math.cos(TAU * u + i * 2), 0.06 * math.sin(TAU * u), 0.30 + u * 0.44)
            sc = math.sin(math.pi * u) * 1.15 + 0.01
            st.scale = (sc, sc, sc)
    anim(0)
    return anim


@prop("🕯️", 44, frames=8, fps=8)
def p_candle():
    # Brass holder + cream wax pillar + flickering glowing flame
    g = M("#ffc83d", 0.25, metal=0.9)
    C(0.34, 0.06, (0, 0, 0), g, rd=0.5)
    C(0.24, 0.56, (0, 0, 0.06), "#fff5df", rd=0.45, rough=0.45)
    C(0.02, 0.08, (0, 0, 0.62), "#2a2018")
    flame = S(0.09, (0, 0, 0.76), "#ffcf48", sc=(0.75, 0.75, 1.65), emit=2.8)
    halo = glow((0, 0, 0.78), 0.55, "#ffaa33", strength=0.9, falloff=2.4)

    def anim(t):
        s_w = 0.92 + 0.14 * math.sin(TAU * t * 2)
        s_h = 1.55 + 0.28 * math.cos(TAU * t * 3)
        flame.scale = (0.75 * s_w, 0.75 * s_w, s_h)
        flame.location = (0.018 * math.sin(TAU * t), 0, 0.76 + 0.02 * math.cos(TAU * t * 2))
        halo.location = (0.018 * math.sin(TAU * t), -0.05, 0.78)
        hs = 0.9 + 0.15 * math.sin(TAU * t * 2)
        halo.scale = (hs, hs, hs)
    anim(0)
    return anim


@prop("🎇", 44, frames=8, fps=10)
def p_sparkler():
    # Sparkler / mini firework burst on a party stand
    C(0.22, 0.06, (0, 0, 0), "#352855", rd=0.5)
    C(0.025, 0.75, (0, 0, 0.06), "#cfd8e3", metal=0.9)
    core = S(0.10, (0, 0, 0.85), "#fff4b8", emit=3.0)
    rays = []
    cols = ["#ffe45e", "#ff6ec7", "#56f0ff", "#ff9f43"]
    for i in range(10):
        a = TAU * i / 10.0
        r = C(0.018, 0.42, (0, 0, 0.85), cols[i % len(cols)], emit=2.0,
              rot=(0, 90, math.degrees(a)), rd=0.5)
        rays.append((r, a, i))

    def anim(t):
        for r, a, idx in rays:
            u = (t + idx * 0.1) % 1.0
            sc = 0.45 + 0.75 * math.sin(math.pi * u)
            r.scale = (1.0, 1.0, sc)
            r.location = (0.06 * math.cos(a), 0.06 * math.sin(a), 0.85)
        cs = 0.85 + 0.25 * math.sin(TAU * t * 2)
        core.scale = (cs, cs, cs)
    anim(0)
    return anim


@prop("🎆", 56, frames=8, fps=10)
def p_fireworks():
    # Ground firework fountain / starburst display
    C(0.26, 0.34, (0, 0, 0), "#d9385a", r2=0.22, rd=0.35)
    C(0.27, 0.08, (0, 0, 0.14), "#ffe45e", rd=0.2)
    bursts = []
    cols = ["#ff4fd8", "#56f0ff", "#ffe45e", "#7eff7a", "#ff7a45", "#ffffff"]
    for i in range(12):
        a = TAU * i / 12.0
        el = 0.35 + 0.5 * (i % 3)
        st = star_mesh(0.11, 0.035, 0.02, EM(cols[i % len(cols)], 2.0), (0, 0, 0.9))
        bursts.append((st, a, el, i))

    def anim(t):
        for st, a, el, idx in bursts:
            u = (t + (idx % 4) * 0.25) % 1.0
            rad = 0.12 + 0.52 * u
            z = 0.42 + rad * el + 0.35 * math.sin(math.pi * u)
            st.location = (rad * math.cos(a), rad * math.sin(a) * 0.4, z)
            sc = math.sin(math.pi * u) * 1.15 + 0.05
            st.scale = (sc, sc, sc)
    anim(0)
    return anim


@prop("✨", 38, frames=8, fps=8)
def p_sparkles():
    # Floating golden 4-point star cluster
    specs = [
        (0.0, 0.0, 0.65, 0.28, "#ffe45e", 0.0),
        (-0.34, -0.1, 0.95, 0.17, "#fff3a8", 0.33),
        (0.32, -0.08, 0.35, 0.19, "#ffd166", 0.66),
    ]
    stars = [(star_mesh(r, r * 0.28, 0.04, EM(c, 1.9), (x, y, z)), x, y, z, ph) for x, y, z, r, c, ph in specs]

    def anim(t):
        for st, x, y, z, ph in stars:
            sc = 0.72 + 0.35 * (0.5 + 0.5 * math.sin(TAU * (t + ph)))
            st.scale = (sc, sc, sc)
            st.location = (x, y, z + 0.05 * math.sin(TAU * (t + ph)))
            st.rotation_euler = (0, math.radians(12 * math.sin(TAU * (t + ph))), 0)
    anim(0)
    return anim


@prop("🦋", 40, frames=8, fps=10)
def p_butterfly():
    # Cute flower base + hovering pastel-blue & gold butterfly flapping wings
    C(0.24, 0.06, (0, 0, 0), "#42b850", rd=0.4)
    C(0.03, 0.38, (0, 0, 0.04), "#2fa84f")
    for i in range(5):
        a = i * 72
        S(0.09, (0.12 * math.cos(math.radians(a)), 0.12 * math.sin(math.radians(a)), 0.42),
          "#ff7eb6", sc=(1.2, 0.8, 0.4), rot=(0, 0, a))
    S(0.07, (0, 0, 0.44), "#ffe45e")

    root = empty((0, 0, 0.78))
    S(0.05, (0, 0, 0), "#2c2440", sc=(0.7, 2.2, 0.7), par=root)
    S(0.055, (0, -0.12, 0.02), "#2c2440", par=root)
    wings = []
    for sx in (-1, 1):
        piv = empty((0, 0, 0), parent=root)
        S(0.18, (sx * 0.16, -0.04, 0.02), "#56d6ff", sc=(1.1, 0.9, 0.12), rot=(0, 0, sx * 15), par=piv)
        S(0.13, (sx * 0.13, 0.10, 0.01), "#ffd166", sc=(0.95, 0.85, 0.12), rot=(0, 0, -sx * 15), par=piv)
        wings.append((piv, sx))

    def anim(t):
        flap = 38 * math.sin(TAU * t * 2)
        for piv, sx in wings:
            piv.rotation_euler = (0, math.radians(sx * flap), 0)
        root.location = (0, 0, 0.78 + 0.06 * math.sin(TAU * t))
    anim(0)
    return anim


@prop("🌳", 86, frames=8, fps=5)
def p_tree():
    # Lush rounded toy oak tree with gently swaying canopy
    C(0.24, 0.95, (0, 0, 0), "#8a5229", r2=0.17, rd=0.4, rough=0.8)
    C(0.34, 0.14, (0, 0, 0), "#73421e", rd=0.5, rough=0.85)
    crown = empty((0, 0, 1.05))
    for x, y, z, r, c in [
        (0, 0, 0.35, 0.62, LEAF1),
        (-0.42, -0.08, 0.15, 0.46, LEAF2),
        (0.42, -0.06, 0.18, 0.45, LEAF3),
        (0.0, -0.25, 0.10, 0.44, LEAF2),
        (0.0, 0.15, 0.65, 0.46, LEAF2),
    ]:
        S(r, (x, y, z), c, sc=(1.05, 1.0, 0.92), rough=0.65, par=crown)

    def anim(t):
        crown.rotation_euler = (math.radians(1.5 * math.sin(TAU * t)), math.radians(2.2 * math.cos(TAU * t)), 0)
    anim(0)
    return anim


@prop("🌙", 60, frames=8, fps=6)
def p_moon():
    # Glowing crescent moon sculpture on star-studded base
    C(0.38, 0.08, (0, 0, 0), "#25204a", rd=0.45)
    pivot = empty((0, 0, 0.75))
    # Crescent built from overlapping curved torus arc + spheres
    for i in range(11):
        u = -1.0 + 2.0 * i / 10.0
        a = u * 1.15
        r_arc = 0.46
        x = -0.10 + r_arc * math.cos(a)
        z = r_arc * math.sin(a)
        rad = 0.16 * (1.0 - 0.58 * u * u)
        S(rad, (x, 0, z), "#ffe47a", emit=0.75, rough=0.3, par=pivot)
    st = star_mesh(0.11, 0.035, 0.025, EM("#fff4b8", 1.8), (-0.28, -0.05, 0.95))

    def anim(t):
        pivot.location = (0, 0, 0.75 + 0.05 * math.sin(TAU * t))
        pivot.rotation_euler = (0, math.radians(6 * math.sin(TAU * t)), 0)
        sc = 0.75 + 0.35 * (0.5 + 0.5 * math.sin(TAU * t * 2))
        st.scale = (sc, sc, sc)
    anim(0)
    return anim


@prop("🎰", 50, frames=8, fps=8)
def p_slot():
    # Classic slot machine with spinning reels, lever & flashing jackpot bulb
    B((0.88, 0.62, 0.98), (0, 0, 0), "#d9304f", r=0.35, rough=0.32)
    B((0.94, 0.68, 0.12), (0, 0, 0), "#ffc83d", r=0.4, metal=0.85, rough=0.25)
    B((0.76, 0.10, 0.42), (0, -0.30, 0.45), "#fff7e6", r=0.25)
    reels = []
    cols = ["#ff4f7b", "#ffe45e", "#45f0df"]
    for i, rx in enumerate((-0.21, 0.0, 0.21)):
        rl = C(0.11, 0.16, (rx, -0.30, 0.66), "#ffffff", rot=(0, 90, 0), rd=0.2, rough=0.3)
        B((0.05, 0.04, 0.05), (rx, -0.41, 0.66), cols[i], r=0.2, emit=0.9)
        reels.append((rl, i))
    bulb = S(0.11, (0, 0, 1.06), "#ffe45e", emit=1.8)
    # Lever
    lever = empty((0.46, 0, 0.55))
    C(0.025, 0.40, (0, 0, 0), "#d9e4f0", metal=0.9, par=lever)
    S(0.075, (0, 0, 0.42), "#ff3b5c", rough=0.25, par=lever)

    def anim(t):
        lever.rotation_euler = (math.radians(28 * max(0.0, math.sin(TAU * t))), 0, 0)
        bulb.scale = (1.15, 1.15, 1.15) if int(round(t * 8)) % 2 == 0 else (0.9, 0.9, 0.9)
    anim(0)
    return anim


@prop("🍹", 44, frames=8, fps=6)
def p_cocktail():
    # Tropical cocktail glass with umbrella, orange slice, straw & fizz bubbles
    C(0.24, 0.05, (0, 0, 0), "#e8f6ff", rd=0.4, rough=0.15, spec=0.9)
    C(0.045, 0.36, (0, 0, 0.05), "#e8f6ff", rough=0.15, spec=0.9)
    C(0.06, 0.44, (0, 0, 0.41), "#ff6b4a", r2=0.34, rd=0.3, rough=0.2)
    C(0.31, 0.05, (0, 0, 0.80), "#ffe066", rd=0.2, rough=0.25)
    # Orange slice + straw + umbrella
    C(0.14, 0.03, (0.28, -0.05, 0.88), "#ff9f1c", rot=(90, 0, 20), rd=0.3)
    C(0.02, 0.48, (-0.08, 0, 0.72), "#ff4fd8", rot=(0, -18, 0))
    C(0.012, 0.38, (0.10, 0.05, 0.76), "#e8c89e", rot=(0, 16, 0))
    C(0.24, 0.14, (0.20, 0.05, 1.06), "#ff4f7b", r2=0.02, rot=(0, 16, 0), rd=0.2)
    bubbles = [S(0.04, (0, 0, 0.86), "#fff4b8", emit=0.9) for _ in range(3)]

    def anim(t):
        for i, bb in enumerate(bubbles):
            u = (t + i / 3.0) % 1.0
            bb.location = (-0.10 + 0.10 * i, -0.05, 0.84 + u * 0.28)
            sc = math.sin(math.pi * u) * 0.9 + 0.05
            bb.scale = (sc, sc, sc)
    anim(0)
    return anim


@prop("🔭", 54, frames=8, fps=6)
def p_telescope():
    # Brass & navy astronomical telescope on wooden tripod, gently scanning
    for i in range(3):
        a = i * 120 + 30
        C(0.04, 0.78, (0.26 * math.cos(math.radians(a)), 0.26 * math.sin(math.radians(a)), 0.0),
          "#8f5226", rot=(20 * math.sin(math.radians(a)), -20 * math.cos(math.radians(a)), 0), rd=0.3)
    C(0.10, 0.12, (0, 0, 0.72), "#ffc83d", metal=0.9, rough=0.25)
    head = empty((0, 0, 0.84))
    C(0.13, 0.92, (0, -0.35, 0), "#253468", r2=0.17, rot=(68, 0, 0), rd=0.35, rough=0.3, par=head)
    C(0.18, 0.10, (0, -0.44, 0.32), "#ffc83d", metal=0.9, rough=0.25, rot=(68, 0, 0), par=head)
    S(0.13, (0, -0.46, 0.36), "#8ef0ff", emit=0.8, par=head)

    def anim(t):
        head.rotation_euler = (math.radians(4 * math.sin(TAU * t)), 0, math.radians(16 * math.sin(TAU * t)))
    anim(0)
    return anim


# ── Static props ────────────────────────────────────────────

@prop("⚙️", 46)
def p_gear():
    steel = M("#9aa8ba", 0.3, metal=0.85)
    C(0.42, 0.14, (0, 0, 0), "#3c4252", rd=0.4)
    torus(0.32, 0.09, (0, 0, 0.56), steel, rot=(90, 0, 0))
    for i in range(8):
        a = i * 45
        B((0.12, 0.14, 0.16), (0.42 * math.cos(math.radians(a)), 0, 0.56 + 0.42 * math.sin(math.radians(a))),
          steel, r=0.25, rot=(0, -a, 0))
    C(0.10, 0.22, (0, -0.11, 0.56), "#ffc83d", rot=(90, 0, 0), metal=0.9, rough=0.25)


@prop("⚡", 42)
def p_bolt():
    C(0.28, 0.08, (0, 0, 0), "#252638", rd=0.4)
    y = M("#ffe44d", 0.25, emit=1.1)
    B((0.24, 0.10, 0.46), (-0.06, 0, 0.50), y, r=0.2, rot=(0, 22, 0))
    B((0.24, 0.10, 0.46), (0.06, 0, 0.14), y, r=0.2, rot=(0, 22, 0))


@prop("⚰️", 46)
def p_coffin():
    w = M("#5a3228", 0.55)
    B((0.72, 1.15, 0.34), (0, 0, 0), w, r=0.2)
    B((0.64, 1.05, 0.08), (0, 0, 0.34), "#7a4436", r=0.25)
    g = M("#ffc83d", 0.3, metal=0.85)
    B((0.10, 0.46, 0.04), (0, 0.05, 0.42), g, r=0.2)
    B((0.30, 0.10, 0.04), (0, 0.15, 0.42), g, r=0.2)


@prop("⛓️", 44)
def p_chain():
    ir = M("#606b7a", 0.35, metal=0.85)
    for sx in (-0.42, 0.42):
        C(0.08, 0.65, (sx, 0, 0), "#353a46", rd=0.4, metal=0.7)
        S(0.10, (sx, 0, 0.68), ir)
    for i in range(5):
        x = -0.32 + i * 0.16
        z = 0.52 - 0.14 * math.sin(math.pi * i / 4.0)
        torus(0.10, 0.03, (x, 0, z), ir, rot=(90 if i % 2 == 0 else 0, 0, 0))


@prop("⛱️", 54)
def p_umbrella():
    C(0.32, 0.07, (0, 0, 0), "#dfe6ef", rd=0.4)
    C(0.035, 1.15, (0, 0, 0.06), "#d9a066", rd=0.3)
    for i in range(8):
        a = i * 45
        c = "#ff5964" if i % 2 == 0 else "#fff8eb"
        B((0.44, 0.28, 0.05), (0.32 * math.cos(math.radians(a)), 0.32 * math.sin(math.radians(a)), 1.08),
          c, r=0.4, rot=(0, 22, a), rough=0.55)
    S(0.06, (0, 0, 1.24), "#ffc83d", metal=0.8)


@prop("🌈", 50)
def p_rainbow():
    cols = ["#ff5964", "#ff9f43", "#ffe45e", "#4cd964", "#45b6fe", "#9b5cff"]
    for i, c in enumerate(cols):
        torus(0.62 - i * 0.06, 0.045, (0, 0, 0.16), M(c, 0.35, emit=0.25), rot=(90, 0, 0), sz=0.85)
    for sx in (-0.56, 0.56):
        S(0.22, (sx, 0, 0.18), "#ffffff", sc=(1.3, 0.9, 0.75), rough=0.8)
        S(0.16, (sx * 0.75, -0.05, 0.24), "#ffffff", rough=0.8)


@prop("🌑", 50)
def p_newmoon():
    C(0.32, 0.08, (0, 0, 0), "#24283c", rd=0.4)
    C(0.04, 0.35, (0, 0, 0.08), "#ffc83d", metal=0.9)
    torus(0.42, 0.025, (0, 0, 0.72), M("#ffc83d", 0.25, metal=0.9), rot=(70, 20, 0))
    S(0.34, (0, 0, 0.72), "#2f354d", rough=0.75)
    for x, z, r in [(-0.12, 0.80, 0.06), (0.14, 0.65, 0.05), (0.04, 0.86, 0.04)]:
        S(r, (x, -0.30, z), "#1e2234", rough=0.85)


@prop("🌸", 46)
def p_blossom():
    C(0.24, 0.36, (0, 0, 0), "#f4f0ff", r2=0.18, rd=0.4, rough=0.3)
    C(0.04, 0.55, (0, 0, 0.34), "#7a4a22", rot=(0, 10, 0))
    for x, y, z in [(0, 0, 0.90), (-0.22, -0.05, 0.78), (0.20, -0.05, 0.82), (0.05, -0.10, 0.68)]:
        for i in range(5):
            a = i * 72
            S(0.08, (x + 0.09 * math.cos(math.radians(a)), y, z + 0.09 * math.sin(math.radians(a))),
              "#ff9ec4", sc=(1.0, 0.5, 1.0))
        S(0.05, (x, y - 0.03, z), "#ffe45e")


@prop("🌻", 48)
def p_sunflower():
    C(0.26, 0.34, (0, 0, 0), "#e0764a", r2=0.32, rd=0.35)
    C(0.04, 0.65, (0, 0, 0.32), "#2fa84f")
    leaf(0.36, 0.12, M(LEAF2, 0.5), (0, 0, 0.55), (-35, 0, 45))
    leaf(0.34, 0.12, M(LEAF1, 0.5), (0, 0, 0.62), (-35, 0, -55))
    for i in range(12):
        a = i * 30
        S(0.11, (0.22 * math.cos(math.radians(a)), -0.04, 1.02 + 0.22 * math.sin(math.radians(a))),
          "#ffd12b", sc=(1.2, 0.4, 0.7), rot=(0, -a, 0))
    S(0.18, (0, -0.06, 1.02), "#5c3419", sc=(1, 0.5, 1), rough=0.85)


@prop("🍕", 46)
def p_pizza():
    C(0.46, 0.06, (0, 0, 0), "#c98548", rd=0.3, rough=0.55)
    B((0.12, 0.34, 0.05), (0, 0.48, 0), "#c98548", r=0.4)
    C(0.40, 0.04, (0, 0, 0.06), "#f2b45a", rd=0.4)
    C(0.34, 0.045, (0, 0, 0.07), "#ffd84d", rd=0.2, rough=0.4)
    for px, py in [(-0.14, 0.10), (0.14, 0.08), (0.0, -0.14), (-0.12, -0.10), (0.12, -0.12)]:
        C(0.06, 0.02, (px, py, 0.11), "#d93829", rd=0.3)
    for bx, by in [(0.02, 0.04), (-0.16, -0.02)]:
        S(0.04, (bx, by, 0.12), "#38b048", sc=(1.3, 0.8, 0.4))


@prop("🍝", 42)
def p_spaghetti():
    C(0.24, 0.22, (0, 0, 0), "#ffffff", r2=0.44, rd=0.4, rough=0.25)
    S(0.32, (0, 0, 0.22), "#ffd966", sc=(1, 1, 0.45), rough=0.55)
    S(0.20, (0, 0, 0.29), "#e03e2d", sc=(1, 1, 0.45), rough=0.4)
    for mx, my in [(-0.09, -0.05), (0.09, -0.04), (0.0, 0.09)]:
        S(0.065, (mx, my, 0.34), "#8c4623", rough=0.6)
    S(0.05, (0, 0, 0.39), "#38b048", sc=(1.4, 0.8, 0.4))


@prop("🍩", 44)
def p_donut():
    C(0.34, 0.06, (0, 0, 0), "#a8e6cf", rd=0.4)
    C(0.05, 0.18, (0, 0, 0.06), "#a8e6cf")
    torus(0.28, 0.14, (0, 0, 0.36), M("#e8a864", 0.55), sz=0.9)
    torus(0.28, 0.135, (0, 0, 0.39), M("#ff6fa5", 0.3, coat=0.4), sz=0.65)
    cols = ["#ffe45e", "#56f0ff", "#ffffff", "#7eff7a"]
    for i in range(8):
        a = i * 45
        B((0.06, 0.025, 0.025), (0.28 * math.cos(math.radians(a)), 0.28 * math.sin(math.radians(a)), 0.49),
          cols[i % 4], r=0.5, rot=(0, 0, a + 25))


@prop("🍾", 42)
def p_champagne():
    C(0.38, 0.05, (0, 0, 0), "#dfe6ef", metal=0.85, rough=0.2)
    C(0.16, 0.52, (-0.10, 0, 0.05), "#266838", rd=0.35, rough=0.2, coat=0.5)
    C(0.06, 0.32, (-0.10, 0, 0.55), "#ffc83d", r2=0.05, metal=0.9, rough=0.25)
    C(0.05, 0.08, (-0.10, 0, 0.87), "#d9a066", rd=0.4)
    # Flute glass
    C(0.09, 0.03, (0.18, -0.05, 0.05), "#e8f6ff", rough=0.15)
    C(0.02, 0.24, (0.18, -0.05, 0.08), "#e8f6ff", rough=0.15)
    C(0.08, 0.28, (0.18, -0.05, 0.32), "#ffe680", r2=0.09, rd=0.2, rough=0.15)


@prop("🎤", 50)
def p_mic():
    C(0.30, 0.06, (0, 0, 0), "#252638", rd=0.45)
    C(0.035, 0.92, (0, 0, 0.06), "#cfd8e3", metal=0.9, rough=0.2)
    S(0.14, (0, 0, 1.06), "#b0bac9", metal=0.9, rough=0.25, sc=(1, 1, 1.25))
    torus(0.13, 0.02, (0, 0, 1.06), M("#ffc83d", 0.25, metal=0.9))


@prop("🎨", 40)
def p_palette():
    for sx in (-0.22, 0.22):
        C(0.03, 0.85, (sx, 0.1, 0), "#8f5226", rot=(15, sx * 18, 0))
    C(0.03, 0.85, (0, -0.15, 0), "#8f5226", rot=(-18, 0, 0))
    B((0.68, 0.05, 0.56), (0, 0, 0.42), "#f2d0a4", r=0.5, rot=(-16, 0, 0), rough=0.5)
    for i, c in enumerate(["#ff4f7b", "#ffe45e", "#45f0df", "#5c7aff", "#7eff7a"]):
        a = -60 + i * 35
        S(0.06, (0.20 * math.cos(math.radians(a)), -0.04, 0.70 + 0.16 * math.sin(math.radians(a))),
          c, sc=(1, 0.4, 1), rough=0.25)


@prop("🎭", 50)
def p_masks():
    C(0.34, 0.08, (0, 0, 0), "#2c2244", rd=0.4)
    C(0.04, 0.42, (0, 0, 0.08), "#ffc83d", metal=0.9)
    for sx, col, rotz in [(-0.22, "#fff5d6", 12), (0.22, "#b596ff", -12)]:
        S(0.24, (sx, 0, 0.70), col, sc=(0.95, 0.45, 1.2), rot=(0, 0, rotz), rough=0.35)
        for ex in (-0.07, 0.07):
            S(0.035, (sx + ex, -0.11, 0.75), "#221a38")


@prop("🎮", 46)
def p_gamepad():
    C(0.32, 0.06, (0, 0, 0), "#282c3c", rd=0.4)
    grp = empty((0, 0, 0.34))
    grp.rotation_euler = (math.radians(-22), 0, 0)
    B((0.76, 0.28, 0.18), (0, 0, 0), "#f4f6fb", r=0.65, rough=0.3, par=grp)
    for sx in (-0.34, 0.34):
        C(0.11, 0.26, (sx, -0.14, -0.10), "#f4f6fb", rot=(55, 0, sx * 15), rd=0.5, par=grp)
    B((0.14, 0.04, 0.05), (-0.20, 0, 0.16), "#353a4d", r=0.2, par=grp)
    B((0.04, 0.14, 0.05), (-0.20, 0, 0.16), "#353a4d", r=0.2, par=grp)
    for bx, by, bc in [(0.18, 0.04, "#ff4fd8"), (0.26, -0.02, "#45f0df"), (0.14, -0.05, "#ffe45e")]:
        S(0.04, (bx, by, 0.17), bc, par=grp)


@prop("🎯", 42)
def p_dartboard():
    C(0.06, 0.55, (0, 0.05, 0), "#7a4a22", rd=0.3)
    C(0.46, 0.08, (0, 0, 0.74), "#222430", rot=(90, 0, 0), rd=0.3)
    C(0.40, 0.09, (0, -0.01, 0.74), "#fff8e8", rot=(90, 0, 0), rd=0.2)
    C(0.28, 0.10, (0, -0.015, 0.74), "#e63946", rot=(90, 0, 0), rd=0.2)
    C(0.15, 0.11, (0, -0.02, 0.74), "#fff8e8", rot=(90, 0, 0), rd=0.2)
    C(0.07, 0.12, (0, -0.025, 0.74), "#e63946", rot=(90, 0, 0), rd=0.2)
    # Dart stuck in bullseye
    C(0.02, 0.26, (0.04, -0.16, 0.76), "#45f0df", rot=(78, 0, -10))


@prop("🎹", 70)
def p_piano():
    # Cozy upright synth/piano with bench
    B((1.35, 0.58, 0.92), (0, 0.08, 0), "#3a2238", r=0.25, rough=0.35, coat=0.3)
    B((1.38, 0.36, 0.14), (0, -0.18, 0.54), "#2a1828", r=0.2)
    B((1.22, 0.24, 0.06), (0, -0.22, 0.67), "#ffffff", r=0.1, rough=0.2)
    for i in range(9):
        if i % 7 not in (2, 6):
            B((0.055, 0.14, 0.05), (-0.48 + i * 0.12, -0.18, 0.71), "#1c1c28", r=0.1)
    # Bench
    B((0.68, 0.30, 0.10), (0, -0.58, 0.34), "#ff6fa5", r=0.4)
    for sx in (-0.28, 0.28):
        C(0.035, 0.35, (sx, -0.58, 0), "#3a2238", rd=0.3)


@prop("🎻", 66)
def p_violin():
    C(0.28, 0.06, (0, 0, 0), "#2c2238", rd=0.4)
    C(0.035, 0.30, (0, 0, 0.06), "#ffc83d", metal=0.85)
    body = M("#a84824", 0.3, coat=0.5)
    S(0.28, (0, 0, 0.56), body, sc=(0.95, 0.38, 1.05))
    S(0.22, (0, 0, 0.86), body, sc=(0.95, 0.38, 1.0))
    B((0.08, 0.05, 0.52), (0, -0.02, 0.95), "#22181c", r=0.2)
    C(0.015, 0.95, (0.24, -0.06, 0.30), "#e0b070", rot=(0, -12, 0))


@prop("🏭", 60)
def p_factory():
    B((1.05, 0.75, 0.62), (0, 0, 0), "#b85d38", r=0.15, rough=0.65)
    B((1.10, 0.80, 0.10), (0, 0, 0.60), "#4a4e5e", r=0.2)
    C(0.11, 0.68, (-0.28, 0.15, 0.66), "#3a3e4c", r2=0.09, rd=0.2)
    C(0.09, 0.54, (0.05, 0.15, 0.66), "#3a3e4c", r2=0.075, rd=0.2)
    for sx in (-0.30, 0.0, 0.30):
        B((0.18, 0.04, 0.22), (sx, -0.38, 0.24), "#ffe47a", r=0.1, emit=0.9)
    torus(0.14, 0.04, (0.55, 0, 0.35), M("#ffc83d", 0.3, metal=0.85), rot=(90, 0, 0))


@prop("👁️", 40)
def p_eye():
    C(0.28, 0.08, (0, 0, 0), "#252044", rd=0.45)
    C(0.04, 0.32, (0, 0, 0.08), "#ffc83d", metal=0.9)
    S(0.32, (0, 0, 0.68), "#ffffff", sc=(1.35, 0.45, 0.85), rough=0.2)
    S(0.16, (0, -0.11, 0.68), "#38c6ff", sc=(1.0, 0.5, 1.0), emit=0.5)
    S(0.08, (0, -0.16, 0.68), "#14182c", sc=(1.0, 0.5, 1.0))


@prop("💀", 54)
def p_skull():
    C(0.32, 0.08, (0, 0, 0), "#282238", rd=0.4)
    S(0.38, (0, 0, 0.56), "#f7f2e8", sc=(1.0, 0.95, 0.95), rough=0.45)
    B((0.36, 0.28, 0.22), (0, -0.10, 0.14), "#f7f2e8", r=0.4, rough=0.45)
    for sx in (-0.14, 0.14):
        S(0.095, (sx, -0.32, 0.54), "#1e1a28")
        S(0.04, (sx, -0.39, 0.54), "#56f0ff", emit=1.5)
    S(0.055, (0, -0.36, 0.40), "#1e1a28", sc=(0.8, 0.6, 1.1))


@prop("💎", 42)
def p_gem():
    C(0.28, 0.12, (0, 0, 0), "#7a2248", rd=0.45)
    gem = M("#4cf2ff", 0.08, spec=1.0, coat=0.8, emit=0.35)
    C(0.36, 0.24, (0, 0, 0.54), gem, r2=0.22, seg=6, rd=0.0)
    C(0.36, 0.38, (0, 0, 0.54), gem, r2=0.02, seg=6, rd=0.0, rot=(180, 0, 0))


@prop("💡", 46)
def p_lamp():
    C(0.28, 0.06, (0, 0, 0), "#ffc83d", metal=0.85, rd=0.5)
    C(0.045, 0.56, (0, 0, 0.06), "#ffc83d", metal=0.85)
    C(0.40, 0.38, (0, 0, 0.58), "#fff0a8", r2=0.22, rd=0.3, emit=0.95)
    S(0.10, (0, 0, 0.62), "#ffffff", emit=2.0)


@prop("💻", 64)
def p_laptop():
    B((0.88, 0.52, 0.42), (0, 0, 0), "#d9a066", r=0.25)
    B((0.68, 0.44, 0.05), (0, -0.02, 0.42), "#cfd8e3", r=0.3, metal=0.7, rough=0.25)
    B((0.68, 0.04, 0.44), (0, 0.20, 0.46), "#cfd8e3", r=0.2, rot=(-16, 0, 0), metal=0.7)
    panel(0.58, 0.36, (0, 0.12, 0.68), (-16, 0, 0), EM("#62d8ff", 1.1))


@prop("💾", 44)
def p_floppy():
    C(0.30, 0.08, (0, 0, 0), "#252838", rd=0.4)
    B((0.64, 0.10, 0.68), (0, 0, 0.10), "#3a66d8", r=0.15, rot=(-12, 0, 0), rough=0.35)
    B((0.36, 0.11, 0.24), (0.04, -0.02, 0.54), "#dce4f0", r=0.1, rot=(-12, 0, 0), metal=0.85)
    B((0.46, 0.11, 0.26), (0, 0.02, 0.16), "#fff8e8", r=0.1, rot=(-12, 0, 0))


@prop("📖", 44)
def p_book():
    C(0.28, 0.36, (0, 0, 0), "#7a4a22", r2=0.22, rd=0.3)
    B((0.72, 0.48, 0.08), (0, 0, 0.36), "#9b3b4a", r=0.2, rot=(-24, 0, 0))
    for sx in (-0.17, 0.17):
        B((0.32, 0.42, 0.06), (sx, -0.02, 0.40), "#fffaf0", r=0.2, rot=(-24, -sx * 24, 0))


@prop("📜", 44)
def p_scroll():
    C(0.26, 0.08, (0, 0, 0), "#5a3a22", rd=0.4)
    B((0.56, 0.12, 0.64), (0, 0, 0.10), "#f4dfba", r=0.2, rot=(-14, 0, 0), rough=0.7)
    for dz in (0.10, 0.72):
        C(0.08, 0.68, (-0.34, 0.06 if dz > 0.5 else -0.06, dz), "#e6c796", rot=(0, 90, 0), rd=0.4)
    C(0.08, 0.03, (0.12, -0.08, 0.26), "#d9384a", rot=(76, 0, 0))


@prop("📡", 50)
def p_satellite():
    for i in range(3):
        a = i * 120
        C(0.035, 0.52, (0.18 * math.cos(math.radians(a)), 0.18 * math.sin(math.radians(a)), 0),
          "#6a7488", rot=(18 * math.sin(math.radians(a)), -18 * math.cos(math.radians(a)), 0))
    C(0.44, 0.18, (0, 0, 0.58), "#eef4ff", r2=0.10, rot=(-45, 0, 0), rd=0.4, rough=0.25)
    C(0.025, 0.32, (0, -0.14, 0.68), "#ffc83d", rot=(-45, 0, 0), metal=0.9)
    S(0.06, (0, -0.34, 0.86), "#ff4f7b", emit=1.2)


@prop("📷", 40)
def p_camera():
    for i in range(3):
        a = i * 120 + 30
        C(0.025, 0.42, (0.15 * math.cos(math.radians(a)), 0.15 * math.sin(math.radians(a)), 0),
          "#3a3e4c", rot=(18 * math.sin(math.radians(a)), -18 * math.cos(math.radians(a)), 0))
    B((0.58, 0.28, 0.38), (0, 0, 0.40), "#2c3040", r=0.3, rough=0.35)
    B((0.58, 0.29, 0.11), (0, 0, 0.68), "#dce4f0", r=0.25, metal=0.8)
    C(0.14, 0.14, (0, -0.14, 0.56), "#1c202c", rot=(90, 0, 0), metal=0.7)
    S(0.09, (0, -0.26, 0.56), "#56d6ff", rough=0.1, spec=1.0)
    B((0.12, 0.10, 0.08), (0.18, -0.02, 0.78), "#fff4b8", r=0.2, emit=1.0)


@prop("🔌", 46)
def p_plug():
    B((0.54, 0.44, 0.34), (0, 0, 0), "#353a4a", r=0.3)
    B((0.38, 0.28, 0.26), (0, 0, 0.34), "#566078", r=0.4)
    for sx in (-0.09, 0.09):
        C(0.035, 0.24, (sx, 0, 0.60), "#ffc83d", metal=0.9, rd=0.3)
    S(0.06, (0, -0.22, 0.20), "#45f0df", emit=1.2)


@prop("🔍", 48)
def p_magnifier():
    C(0.28, 0.08, (0, 0, 0), "#5a3a22", rd=0.4)
    grp = empty((0, 0, 0.14))
    grp.rotation_euler = (math.radians(-15), 0, math.radians(-20))
    C(0.045, 0.44, (0, 0, 0), "#7a4a22", rd=0.4, par=grp)
    torus(0.28, 0.05, (0, 0, 0.72), M("#ffc83d", 0.25, metal=0.9), rot=(90, 0, 0), par=grp)
    C(0.25, 0.04, (0, -0.02, 0.72), "#b8ecff", rot=(90, 0, 0), alpha=0.55, rough=0.1, spec=1.0, par=grp)


@prop("🔧", 54)
def p_wrench():
    B((0.72, 0.42, 0.14), (0, 0, 0), "#d9483b", r=0.25)
    grp = empty((0, 0, 0.14))
    grp.rotation_euler = (0, math.radians(-22), 0)
    st = M("#c8d4e3", 0.22, metal=0.9)
    B((0.14, 0.08, 0.78), (0, 0, 0.06), st, r=0.4, par=grp)
    C(0.22, 0.10, (0, -0.05, 0.88), st, rot=(90, 0, 0), rd=0.3, par=grp)
    B((0.12, 0.14, 0.18), (0, -0.05, 0.94), "#2c3240", r=0.1, par=grp)


@prop("🔩", 42)
def p_bolt_nut():
    st = M("#b8c6d8", 0.22, metal=0.92)
    C(0.32, 0.18, (0, 0, 0), st, seg=6, rd=0.1)
    C(0.16, 0.62, (0, 0, 0.18), st, rd=0.2)
    for i in range(4):
        torus(0.17, 0.028, (0, 0, 0.28 + i * 0.11), st)
    C(0.26, 0.14, (0, 0, 0.64), st, seg=6, rd=0.1)


@prop("🔪", 40)
def p_knife_block():
    B((0.46, 0.36, 0.56), (0, 0, 0), "#b8743a", r=0.3, rot=(-16, 0, 0))
    for i, dx in enumerate((-0.11, 0.0, 0.11)):
        B((0.06, 0.04, 0.30 - i * 0.04), (dx, -0.04, 0.52), "#2a2c38", r=0.3, rot=(-16, 0, 0))
        B((0.08, 0.02, 0.14), (dx, -0.02, 0.44), "#dce4f0", r=0.1, rot=(-16, 0, 0), metal=0.9, rough=0.15)


@prop("🔮", 44)
def p_crystal_ball():
    C(0.34, 0.14, (0, 0, 0), "#ffc83d", r2=0.24, rd=0.45, metal=0.85, rough=0.25)
    S(0.38, (0, 0, 0.50), "#b46cff", rough=0.12, spec=1.0, coat=0.8, emit=0.55)
    S(0.16, (-0.10, -0.14, 0.58), "#f0c4ff", emit=1.4)


@prop("🕰️", 40)
def p_mantel_clock():
    w = M("#7a3e22", 0.4, coat=0.3)
    B((0.76, 0.34, 0.12), (0, 0, 0), w, r=0.3)
    B((0.64, 0.28, 0.54), (0, 0, 0.12), w, r=0.4)
    C(0.28, 0.28, (0, -0.14, 0.66), w, rot=(90, 0, 0), rd=0.4)
    C(0.22, 0.04, (0, -0.15, 0.66), "#fff8e8", rot=(90, 0, 0))
    B((0.03, 0.03, 0.14), (0, -0.17, 0.66), "#222430", r=0.2)
    B((0.11, 0.03, 0.03), (0.05, -0.17, 0.66), "#222430", r=0.2)


@prop("🕸️", 38)
def p_cobweb():
    for sx in (-0.42, 0.42):
        C(0.025, 0.85, (sx, 0, 0), "#5a3a22", rd=0.3)
    C(0.025, 0.88, (-0.44, 0, 0.82), "#5a3a22", rot=(0, 90, 0), rd=0.3)
    web = M("#f0f4ff", 0.4, emit=0.25)
    for i in range(6):
        a = -75 + i * 30
        C(0.012, 0.46, (0, -0.02, 0.44), web, rot=(0, a, 0))
    for r in (0.16, 0.28, 0.40):
        torus(r, 0.010, (0, -0.02, 0.44), web, rot=(90, 0, 0))


@prop("🕺", 44)
def p_dancer_trophy():
    C(0.30, 0.14, (0, 0, 0), "#252044", rd=0.4)
    C(0.26, 0.04, (0, 0, 0.14), "#ff4fd8", emit=0.9)
    g = M("#ffc83d", 0.22, metal=0.92)
    C(0.06, 0.34, (-0.06, 0, 0.18), g, rot=(0, 12, 0))
    C(0.06, 0.34, (0.08, 0, 0.18), g, rot=(0, -14, 0))
    B((0.20, 0.14, 0.32), (0, 0, 0.48), g, r=0.5)
    C(0.045, 0.38, (0.14, 0, 0.72), g, rot=(0, 35, 0))
    C(0.045, 0.30, (-0.14, 0, 0.56), g, rot=(0, -40, 0))
    S(0.12, (0, 0, 0.90), g)


@prop("🗡️", 48)
def p_dagger():
    C(0.28, 0.08, (0, 0, 0), "#3a2230", rd=0.4)
    grp = empty((0, 0, 0.16))
    grp.rotation_euler = (0, math.radians(-18), 0)
    B((0.12, 0.04, 0.68), (0, 0, 0.18), "#dce6f2", r=0.15, metal=0.92, rough=0.15, par=grp)
    B((0.38, 0.08, 0.08), (0, 0, 0.80), "#ffc83d", r=0.3, metal=0.9, par=grp)
    C(0.05, 0.22, (0, 0, 0.86), "#7a2248", rd=0.3, par=grp)
    S(0.075, (0, 0, 1.10), "#ffc83d", metal=0.9, par=grp)


@prop("🗺️", 40)
def p_map():
    for sx in (-0.24, 0.24):
        C(0.03, 0.82, (sx, 0.08, 0), "#8f5226", rot=(14, sx * 15, 0))
    B((0.76, 0.06, 0.56), (0, 0, 0.34), "#f0d9ab", r=0.2, rot=(-14, 0, 0), rough=0.7)
    B((0.52, 0.07, 0.36), (0, -0.01, 0.44), "#7ec8e3", r=0.3, rot=(-14, 0, 0))
    S(0.12, (-0.08, -0.03, 0.58), "#7ed957", sc=(1.3, 0.3, 0.9), rot=(-14, 0, 0))
    S(0.05, (0.14, -0.04, 0.62), "#ff3b5c", emit=0.8)


@prop("🚪", 54)
def p_door():
    B((0.96, 0.16, 1.48), (0, 0, 0), "#e8d6be", r=0.2)
    B((0.78, 0.18, 1.38), (0, -0.02, 0.02), "#9c582b", r=0.25, rough=0.45)
    for pz in (0.24, 0.82):
        B((0.52, 0.20, 0.42), (0, -0.03, pz), "#7a421e", r=0.2)
    S(0.06, (0.26, -0.14, 0.68), "#ffc83d", metal=0.9, rough=0.2)


@prop("🛟", 50)
def p_lifebuoy():
    C(0.24, 0.06, (0, 0, 0), "#e8f6ff", rd=0.4)
    C(0.04, 0.52, (0, 0, 0.06), "#7a4a22", rd=0.3)
    torus(0.32, 0.12, (0, -0.05, 0.64),
          mats=[M("#ff4757", 0.35), M("#ffffff", 0.35)], bands=8, rot=(78, 0, 0))


@prop("🥖", 46)
def p_baguette():
    C(0.34, 0.26, (0, 0, 0), "#c98b4a", r2=0.40, rd=0.35, rough=0.75)
    for sx, rotz in [(-0.12, -16), (0.04, 8), (0.16, 24)]:
        C(0.11, 0.66, (sx, 0, 0.16), "#e8a048", rot=(18, rotz, 0), rd=0.5, rough=0.6)


@prop("🥤", 40)
def p_soda():
    C(0.20, 0.58, (0, 0, 0), "#ff4f7b", r2=0.28, rd=0.3, rough=0.3)
    C(0.29, 0.06, (0, 0, 0.56), "#ffffff", rd=0.4, rough=0.25)
    C(0.025, 0.36, (0.06, 0, 0.60), "#45f0df", rot=(0, 18, 0))


@prop("🦇", 50)
def p_bat():
    C(0.26, 0.06, (0, 0, 0), "#252038", rd=0.4)
    C(0.035, 0.44, (0, 0, 0.06), "#7a4a22", rd=0.3)
    S(0.16, (0, 0, 0.58), "#3a2d54", sc=(1.0, 0.8, 1.25))
    for sx in (-1, 1):
        S(0.24, (sx * 0.28, 0, 0.64), "#4b386e", sc=(1.35, 0.2, 0.8), rot=(0, sx * 18, 0))
        S(0.035, (sx * 0.06, -0.14, 0.66), "#ffe45e", emit=1.2)


@prop("🧁", 42)
def p_cupcake():
    C(0.24, 0.32, (0, 0, 0), "#ff7eb6", r2=0.32, rd=0.3, rough=0.55)
    for i, (r, z, c) in enumerate([(0.32, 0.38, "#fff5e6"), (0.24, 0.52, "#ff9ec4"), (0.15, 0.64, "#fff5e6")]):
        S(r, (0, 0, z), c, sc=(1, 1, 0.65), rough=0.35)
    S(0.08, (0, 0, 0.78), "#ff3b5c", rough=0.2, coat=0.5)


@prop("🧑‍🍳", 44)
def p_chef():
    C(0.28, 0.08, (0, 0, 0), "#2c3040", rd=0.4)
    C(0.20, 0.46, (0, 0, 0.08), "#ffffff", r2=0.16, rd=0.35)
    S(0.18, (0, 0, 0.66), "#ffd6b8", rough=0.5)
    C(0.16, 0.24, (0, 0, 0.80), "#ffffff", rd=0.3)
    S(0.22, (0, 0, 1.06), "#ffffff", sc=(1.05, 1.05, 0.75))


@prop("🧟", 46)
def p_zombie():
    C(0.30, 0.10, (0, 0, 0), "#353a46", rd=0.4)
    B((0.36, 0.28, 0.32), (0, 0, 0.10), "#5a4638", r=0.4)
    S(0.26, (0, 0, 0.58), "#7bc96f", sc=(1.0, 0.95, 1.1), rough=0.6)
    for sx in (-0.10, 0.10):
        S(0.05, (sx, -0.22, 0.60), "#ffe45e", emit=1.0)
        B((0.08, 0.30, 0.08), (sx * 1.8, -0.16, 0.36), "#7bc96f", r=0.4)


@prop("🧴", 36)
def p_lotion():
    C(0.24, 0.52, (0, 0, 0), "#45d9ff", rd=0.4, rough=0.3)
    C(0.10, 0.12, (0, 0, 0.52), "#ffffff", rd=0.3)
    B((0.20, 0.07, 0.05), (0.06, 0, 0.64), "#ffffff", r=0.4)
    B((0.34, 0.02, 0.24), (0, -0.22, 0.14), "#ffe45e", r=0.2)


@prop("🧸", 46)
def p_teddy():
    fur = M("#c88246", 0.75)
    S(0.28, (0, 0, 0.24), fur, sc=(1.05, 0.95, 1.0))
    S(0.24, (0, -0.04, 0.62), fur)
    for sx in (-0.18, 0.18):
        S(0.09, (sx, -0.02, 0.82), fur)
        S(0.09, (sx * 1.2, -0.14, 0.12), fur)
        S(0.08, (sx * 1.3, -0.08, 0.38), fur)
    S(0.08, (0, -0.24, 0.58), "#f5d6b0", sc=(1.1, 0.7, 0.8))
    S(0.035, (0, -0.30, 0.60), "#2c1e16")


@prop("🧺", 46)
def p_basket():
    C(0.32, 0.36, (0, 0, 0), "#d49b56", r2=0.42, rd=0.3, rough=0.75)
    torus(0.38, 0.05, (0, 0, 0.36), M("#ff5964", 0.6), sz=0.7)
    torus(0.36, 0.04, (0, 0, 0.36), M("#b87c3a", 0.7), rot=(90, 0, 0))


@prop("🩸", 46)
def p_potion():
    C(0.28, 0.08, (0, 0, 0), "#ffc83d", metal=0.85, rd=0.4)
    S(0.28, (0, 0, 0.36), "#e62e4d", rough=0.15, coat=0.6, emit=0.45)
    C(0.09, 0.22, (0, 0, 0.60), "#e8f6ff", rd=0.3, rough=0.15)
    C(0.07, 0.10, (0, 0, 0.80), "#b8743a", rd=0.3)


@prop("🪑", 42)
def p_chair():
    w = M("#b86b35", 0.45, coat=0.2)
    for sx in (-0.22, 0.22):
        for sy in (-0.20, 0.20):
            C(0.035, 0.42, (sx, sy, 0), w, rd=0.3)
    B((0.56, 0.52, 0.08), (0, 0, 0.40), "#ff6fa5", r=0.5)
    B((0.56, 0.09, 0.48), (0, 0.22, 0.46), w, r=0.35)


@prop("🪗", 50)
def p_accordion():
    B((0.52, 0.38, 0.28), (0, 0, 0), "#8f5226", r=0.25)
    B((0.18, 0.34, 0.46), (-0.22, 0, 0.28), "#e63946", r=0.3)
    B((0.18, 0.34, 0.46), (0.22, 0, 0.28), "#e63946", r=0.3)
    B((0.28, 0.28, 0.38), (0, 0, 0.32), "#fff8e8", r=0.15)


@prop("🪙", 34)
def p_coin():
    g = M("#ffc83d", 0.2, metal=0.95)
    for i in range(4):
        C(0.26, 0.07, (-0.06 + i * 0.03, 0, i * 0.07), g, rd=0.4)
    C(0.28, 0.07, (0.18, -0.05, 0.34), g, rot=(78, 0, -15), rd=0.4)


@prop("🪦", 72)
def p_tombstone():
    st = M("#7c8496", 0.8)
    B((0.88, 0.34, 0.14), (0, 0, 0), "#5a6270", r=0.25)
    B((0.70, 0.24, 0.72), (0, 0, 0.14), st, r=0.25)
    C(0.35, 0.24, (0, 0.12, 0.86), st, rot=(90, 0, 0), rd=0.3)
    B((0.08, 0.26, 0.38), (0, -0.02, 0.42), "#4c5260", r=0.1)
    B((0.26, 0.26, 0.08), (0, -0.02, 0.62), "#4c5260", r=0.1)


@prop("🪻", 40)
def p_hyacinth():
    C(0.24, 0.30, (0, 0, 0), "#e0764a", r2=0.30, rd=0.35)
    for i in range(4):
        leaf(0.45, 0.10, M(LEAF2, 0.5), (0, 0, 0.30), (-55, 0, i * 90 + 20), bend=0.2)
    C(0.03, 0.52, (0, 0, 0.30), "#2fa84f")
    for z in (0.50, 0.62, 0.74, 0.84):
        for i in range(4):
            a = i * 90 + z * 80
            S(0.075, (0.08 * math.cos(math.radians(a)), 0.08 * math.sin(math.radians(a)), z), "#a855f7")


@prop("🖼️", 48)
def p_painting():
    for sx in (-0.24, 0.24):
        C(0.03, 0.85, (sx, 0.08, 0), "#8f5226", rot=(14, sx * 15, 0))
    B((0.84, 0.08, 0.64), (0, 0, 0.32), "#ffc83d", r=0.2, rot=(-14, 0, 0), metal=0.85, rough=0.25)
    panel(0.68, 0.48, (0, -0.04, 0.64), (-14, 0, 0), MAT_gradient("#58b9ff", "#ffd166", 0.4, 0.88, 2, 0.9))


@prop("⏰", 38)
def p_alarm():
    red = M("#ff4757", 0.3, coat=0.4)
    g = M("#ffc83d", 0.25, metal=0.9)
    C(0.32, 0.22, (0, 0.11, 0.36), red, rot=(90, 0, 0), rd=0.45)
    C(0.25, 0.04, (0, -0.11, 0.36), "#fffaf0", rot=(90, 0, 0))
    B((0.03, 0.03, 0.14), (0, -0.13, 0.36), "#222430", r=0.2)
    B((0.11, 0.03, 0.03), (0.05, -0.13, 0.36), "#222430", r=0.2)
    for sx in (-0.22, 0.22):
        S(0.11, (sx, 0, 0.64), g)
        C(0.03, 0.14, (sx * 0.8, 0, 0), g, rot=(0, -sx * 25, 0))


@prop("🛁", 68)
def p_bathtub():
    wh = M("#ffffff", 0.22, coat=0.5)
    for sx in (-0.48, 0.48):
        for sy in (-0.24, 0.24):
            S(0.06, (sx, sy, 0.06), "#ffc83d", metal=0.9)
    B((1.28, 0.72, 0.48), (0, 0, 0.08), wh, r=0.75)
    B((1.10, 0.54, 0.10), (0, 0, 0.48), "#7fe3ff", r=0.6, rough=0.15)
    C(0.04, 0.24, (-0.58, 0, 0.54), "#ffc83d", metal=0.9)
    for bx, by, br in [(-0.2, -0.1, 0.11), (0.15, 0.05, 0.13), (0.32, -0.08, 0.09), (-0.05, 0.10, 0.08)]:
        S(br, (bx, by, 0.58), "#ffffff", rough=0.15, spec=1.0)


@prop("👑", 44)
def p_crown():
    C(0.34, 0.12, (0, 0, 0), "#b81d3a", rd=0.5, rough=0.7)
    g = M("#ffc83d", 0.2, metal=0.95)
    C(0.28, 0.16, (0, 0, 0.12), g, r2=0.34, rd=0.2)
    for i in range(5):
        a = i * 72
        x, y = 0.28 * math.cos(math.radians(a)), 0.28 * math.sin(math.radians(a))
        C(0.07, 0.22, (x, y, 0.28), g, r2=0.02, rd=0.2)
        S(0.055, (x, y, 0.50), "#ff4f7b" if i % 2 == 0 else "#45f0df", emit=0.6)


# ═════════════════════════════════════════════════════════════
#  ROOM PLATES (wall + floor only, no furniture/characters)
# ═════════════════════════════════════════════════════════════
ROOMS = {}
ROOM_ORDER = []
ROOM_SAMPLES = 24


def room(rid):
    def deco(fn):
        ROOMS[rid] = fn
        ROOM_ORDER.append(rid)
        return fn
    return deco


def build_room_shell(wall_mat, floor_mat, skirt_col="#fff5e6", crown_col=None, wall_h=WALL_H):
    quad((-7.3, -0.2, 0), (7.3, -0.2, 0), (7.3, WALL_Y + 0.2, 0), (-7.3, WALL_Y + 0.2, 0),
         mat=floor_mat, name="floor")
    if wall_mat is not None:
        quad((-7.3, WALL_Y, -0.05), (7.3, WALL_Y, -0.05), (7.3, WALL_Y, wall_h + 0.2), (-7.3, WALL_Y, wall_h + 0.2),
             mat=wall_mat, name="wall")
    if skirt_col:
        B((14.4, 0.10, 0.20), (0, WALL_Y - 0.04, 0.0), skirt_col, r=0.2, rough=0.45)
    if crown_col and wall_h >= WALL_H:
        B((14.4, 0.12, 0.14), (0, WALL_Y - 0.05, WALL_H - 0.14), crown_col, r=0.25, rough=0.45)


def room_window(x, z, w, h, frame_col="#fffaf0", sky_bot="#c8ecff", sky_top="#5fb8ff", mullion=True):
    fr = M(frame_col, 0.35)
    B((w + 0.18, 0.12, 0.10), (x, WALL_Y - 0.04, z), fr, r=0.3)
    B((w + 0.18, 0.12, 0.10), (x, WALL_Y - 0.04, z + h), fr, r=0.3)
    for sx in (-1, 1):
        B((0.10, 0.12, h + 0.06), (x + sx * w / 2, WALL_Y - 0.04, z), fr, r=0.3)
    if mullion:
        B((0.06, 0.10, h), (x, WALL_Y - 0.04, z + 0.04), fr, r=0.25)
        B((w, 0.10, 0.06), (x, WALL_Y - 0.04, z + h * 0.52), fr, r=0.25)
    panel(w - 0.06, h - 0.06, (x, WALL_Y - 0.02, z + h / 2 + 0.03), (0, 0, 0),
          MAT_gradient(sky_bot, sky_top, z, z + h, 2, 0.95))


def wall_sconce(x, z, metal_col="#ffc83d", bulb_col="#fff3b8"):
    B((0.18, 0.08, 0.24), (x, WALL_Y - 0.04, z - 0.10), metal_col, r=0.4, metal=0.85, rough=0.25)
    S(0.11, (x, WALL_Y - 0.14, z + 0.08), bulb_col, emit=1.5, sc=(1.0, 0.7, 1.2))


def wall_frame(x, z, w, h, frame_col, art_mat):
    B((w + 0.14, 0.08, h + 0.14), (x, WALL_Y - 0.04, z - h / 2 - 0.07), frame_col, r=0.25, rough=0.4)
    panel(w, h, (x, WALL_Y - 0.09, z), (0, 0, 0), art_mat)


def room_lighting(world_col=(0.94, 0.95, 1.0), world_str=0.68, key_energy=1.35, key_col=(1.0, 0.96, 0.90)):
    set_world(world_col, world_str)
    add_sun("key", (-5.5, -6.5, 8.5), (0, 4.0, 0.5), key_energy, color=key_col, angle=0.22)
    f = add_sun("fill", (6.5, -3.5, 4.5), (0, 4.0, 0.5), 0.48, color=(0.86, 0.92, 1.0), angle=0.5)
    f.data.use_shadow = False


@room("atrio")
def r_atrio():
    room_lighting((0.98, 0.94, 0.92), 0.72, 1.35, (1.0, 0.95, 0.88))
    fl = MAT_tiles("#ffe6cc", "#ffd9b3", "#f0c29e", tile=(1.3, 1.3), grout_w=0.025, rough=0.25, coat=0.25)
    wl = MAT_stripes("#ff8fb0", "#ff9ebb", period=0.75, axes="xz", axis=0, rough=0.6)
    build_room_shell(wl, fl, skirt_col="#fff4e0", crown_col="#fff4e0")
    # Cream wainscot lower wall
    B((14.4, 0.08, 1.05), (0, WALL_Y - 0.03, 0.15), "#ffe8d6", r=0.1, rough=0.5)
    B((14.4, 0.11, 0.08), (0, WALL_Y - 0.04, 1.18), "#fff5e6", r=0.3, rough=0.35)
    # Two grand lobby windows + central hotel crest
    for wx in (-4.2, 4.2):
        room_window(wx, 1.15, 1.9, 1.75, "#fff8ec", "#cbeeff", "#6cc4ff")
    B((2.8, 0.10, 1.35), (0, WALL_Y - 0.04, 1.40), "#ff759e", r=0.35, rough=0.45)
    B((2.5, 0.12, 1.05), (0, WALL_Y - 0.05, 1.55), "#fff4dc", r=0.3, rough=0.35)
    text3d("MIRAGGIO", (0, WALL_Y - 0.12, 2.08), 0.32, M("#ffc83d", 0.25, metal=0.9), extrude=0.02, rot=(90, 0, 0))
    for sx in (-2.0, 2.0):
        wall_sconce(sx, 2.25)


@room("sala_giochi")
def r_sala_giochi():
    room_lighting((0.88, 0.95, 1.0), 0.72, 1.30, (0.96, 0.98, 1.0))
    fl = MAT_tiles("#d7f6ff", "#c2ecfa", "#9ad8ed", tile=(1.1, 1.1), grout_w=0.025, rough=0.28, coat=0.2)
    wl = M("#67d5f5", rough=0.55)
    build_room_shell(wl, fl, skirt_col="#3b3668", crown_col="#3b3668")
    # Neon accent strips
    B((14.2, 0.06, 0.07), (0, WALL_Y - 0.04, 1.25), "#ff4fd8", r=0.5, emit=1.1)
    B((14.2, 0.06, 0.07), (0, WALL_Y - 0.04, 2.85), "#45f0df", r=0.5, emit=1.0)
    # Framed pixel posters & arcade porthole windows
    for px, c1, c2 in [(-4.4, "#ff4fd8", "#ffe45e"), (0.0, "#56f0ff", "#9b5cff"), (4.4, "#7eff7a", "#45f0df")]:
        wall_frame(px, 2.05, 1.35, 1.15, "#2d2654", MAT_gradient(c1, c2, 1.4, 2.6, 2, 0.85))
    for wx in (-2.2, 2.2):
        room_window(wx, 1.35, 1.3, 1.3, "#ffffff", "#d0f4ff", "#72ccff", mullion=False)


@room("piscina")
def r_piscina():
    room_lighting((0.90, 0.97, 1.0), 0.75, 1.35, (1.0, 0.98, 0.92))
    fl = MAT_tiles("#ccf3ff", "#b8e9ff", "#e8fbff", tile=(0.65, 0.65), grout_w=0.03, rough=0.22, coat=0.35)
    wl = M("#40c4ff", rough=0.45)
    build_room_shell(wl, fl, skirt_col="#ffffff", crown_col="#ffffff")
    # White tile dado band
    B((14.4, 0.08, 0.95), (0, WALL_Y - 0.03, 0.15), "#e6faff", r=0.1, rough=0.3)
    B((14.4, 0.10, 0.10), (0, WALL_Y - 0.04, 1.08), "#ffffff", r=0.4, rough=0.25)
    for wx in (-3.6, 0.0, 3.6):
        room_window(wx, 1.25, 2.1, 1.65, "#ffffff", "#d4f5ff", "#66c2ff")
    for lx in (-1.8, 1.8):
        torus(0.28, 0.08, (lx, WALL_Y - 0.08, 2.15),
              mats=[M("#ff4757", 0.35), M("#ffffff", 0.35)], bands=8, rot=(90, 0, 0))


@room("discoteca")
def r_discoteca():
    room_lighting((0.88, 0.85, 0.98), 0.68, 1.20, (0.98, 0.92, 1.0))
    fl = MAT_checker("#e6d5ff", "#dcc6ff", size=1.1, rough=0.20, coat=0.45, noise=0.03)
    wl = M("#b06aff", rough=0.5)
    build_room_shell(wl, fl, skirt_col="#35205a", crown_col="#35205a")
    # Acoustic diamond/panel blocks + neon trim
    for i in range(-5, 6, 2):
        B((1.3, 0.08, 1.5), (i * 1.15, WALL_Y - 0.04, 1.1), "#954ce8", r=0.3, rough=0.4)
    B((14.2, 0.07, 0.08), (0, WALL_Y - 0.05, 2.70), "#ff4fd8", r=0.5, emit=1.2)
    B((14.2, 0.07, 0.08), (0, WALL_Y - 0.05, 1.15), "#45f0df", r=0.5, emit=1.0)
    for sx, c in [(-4.2, "#ff4fd8"), (-1.4, "#45f0df"), (1.4, "#ffe45e"), (4.2, "#ff4fd8")]:
        C(0.18, 0.14, (sx, WALL_Y - 0.12, 3.05), "#261a42", rot=(65, 0, 0))
        S(0.10, (sx, WALL_Y - 0.18, 2.98), c, emit=1.6)


@room("giardino")
def r_giardino():
    room_lighting((0.95, 0.98, 0.92), 0.76, 1.40, (1.0, 0.97, 0.88))
    fl = MAT_noise("#dff5c9", "#d2efb8", scale=4.5, rough=0.85, bump_str=0.18)
    build_room_shell(None, fl, skirt_col=None, crown_col=None)
    # Sunny sky backdrop behind low garden wall
    panel(14.8, 3.6, (0, WALL_Y + 0.08, 1.8), (0, 0, 0), MAT_gradient("#daf5ff", "#78cbff", 0.5, 3.4, 2, 0.95))
    # Low stone garden wall + wooden trellis
    B((14.4, 0.28, 1.15), (0, WALL_Y - 0.02, 0.0), "#c8d6b8", r=0.25, rough=0.8)
    B((14.4, 0.34, 0.14), (0, WALL_Y - 0.02, 1.12), "#e8eedc", r=0.3, rough=0.7)
    # Trellis posts + climbing foliage
    for px in range(-6, 7, 2):
        B((0.16, 0.16, 2.0), (px, WALL_Y - 0.02, 1.15), "#a86b3a", r=0.25)
    B((13.6, 0.10, 0.12), (0, WALL_Y - 0.02, 2.95), "#a86b3a", r=0.2)
    for fx, fc in [(-4.8, "#ff7eb6"), (-2.2, "#ffe45e"), (0.4, "#ff7eb6"), (3.2, "#ffe45e"), (5.2, "#a855f7")]:
        S(0.32, (fx, WALL_Y - 0.10, 1.25), LEAF2, sc=(1.4, 0.6, 0.8))
        S(0.10, (fx, WALL_Y - 0.22, 1.32), fc)
    # Stepping stones on grass
    for sx, sy in [(-2.6, 5.2), (-1.1, 4.4), (0.5, 3.8), (2.1, 3.3)]:
        C(0.58, 0.04, (sx, sy, 0.0), "#d9d2c5", rd=0.4, rough=0.85)


@room("bar")
def r_bar():
    room_lighting((0.98, 0.94, 0.88), 0.70, 1.35, (1.0, 0.94, 0.84))
    fl = MAT_planks("#ffe8cf", "#ffdcb8", grout="#d6a87c", plank=(2.2, 0.42), rough=0.32, noise=0.06)
    wl = MAT_stripes("#ff9f43", "#ffad5c", period=0.9, axes="xz", axis=0, rough=0.55)
    build_room_shell(wl, fl, skirt_col="#7a421e", crown_col="#fff0d8")
    # Warm wood wainscot
    B((14.4, 0.08, 1.0), (0, WALL_Y - 0.03, 0.15), "#8f4e24", r=0.1, rough=0.45)
    # Wall-mounted bottle shelves (high on wall, not floor furniture)
    for sz in (1.75, 2.35):
        B((3.6, 0.24, 0.08), (-3.4, WALL_Y - 0.12, sz), "#7a421e", r=0.3)
        for i, bc in enumerate(["#45f0df", "#ff5d8f", "#ffe45e", "#7eff7a", "#ff9f43"]):
            C(0.08, 0.34, (-4.6 + i * 0.6, WALL_Y - 0.14, sz + 0.08), bc, r2=0.04, rd=0.3, rough=0.2)
    room_window(3.4, 1.20, 2.2, 1.65, "#fff4e0", "#ffd9a8", "#7ec8ff")
    text3d("BAR", (0.2, WALL_Y - 0.12, 2.15), 0.42, EM("#ffe45e", 1.1), extrude=0.02, rot=(90, 0, 0))
    for sx in (-0.9, 1.3):
        wall_sconce(sx, 2.25)


@room("terrazza")
def r_terrazza():
    # Neutral-ish twilight/periwinkle stone so day/night overlay works cleanly
    room_lighting((0.86, 0.88, 0.98), 0.72, 1.25, (0.98, 0.95, 1.0))
    fl = MAT_tiles("#45487d", "#3c3f70", "#2f3159", tile=(1.2, 1.2), grout_w=0.03, rough=0.55, noise=0.05)
    build_room_shell(None, fl, skirt_col=None, crown_col=None)
    # Clear twilight-blue sky panorama
    panel(14.8, 3.6, (0, WALL_Y + 0.08, 1.8), (0, 0, 0), MAT_gradient("#7b72c9", "#353775", 0.4, 3.3, 2, 0.95))
    # Stone balustrade along back edge
    B((14.4, 0.26, 0.18), (0, WALL_Y - 0.02, 0.0), "#6b6fa8", r=0.2, rough=0.7)
    B((14.4, 0.30, 0.14), (0, WALL_Y - 0.02, 1.02), "#8387c2", r=0.3, rough=0.65)
    for bx in range(-6, 7, 1):
        C(0.08, 0.86, (bx, WALL_Y - 0.02, 0.18), "#777bb5", rd=0.3)
    # String light posts + glowing bulbs
    for px in (-5.5, 0.0, 5.5):
        C(0.05, 2.2, (px, WALL_Y - 0.04, 1.05), "#3b3e6e", rd=0.3)
    for i in range(-5, 6):
        S(0.075, (i * 1.05, WALL_Y - 0.08, 2.95 - 0.18 * (1 - (abs(i) % 3) * 0.3)), "#ffe885", emit=1.5)


@room("camera")
def r_camera():
    room_lighting((0.96, 0.94, 1.0), 0.72, 1.32, (1.0, 0.96, 0.92))
    fl = MAT_planks("#e8e0ff", "#ded4ff", grout="#c2b4eb", plank=(2.0, 0.38), rough=0.38, noise=0.04)
    wl = M("#9d8cff", rough=0.55)
    build_room_shell(wl, fl, skirt_col="#fff6ff", crown_col="#fff6ff")
    # Cozy woven area rug on floor (flat, walk-safe)
    B((5.4, 3.4, 0.025), (0, 3.8, 0.0), "#ffb3d1", r=0.6, rough=0.85)
    B((4.9, 2.9, 0.030), (0, 3.8, 0.0), "#ffe6f2", r=0.6, rough=0.85)
    room_window(0.0, 1.20, 2.4, 1.70, "#ffffff", "#d8f0ff", "#82c8ff")
    for ax, c1, c2 in [(-3.8, "#ffb3d1", "#ffe680"), (3.8, "#80e5ff", "#b89cff")]:
        wall_frame(ax, 2.15, 1.2, 1.0, "#fff4e0", MAT_gradient(c1, c2, 1.5, 2.5, 2, 0.85))
        wall_sconce(ax + (1.2 if ax < 0 else -1.2), 2.15)


@room("cucina")
def r_cucina():
    room_lighting((0.98, 0.96, 0.92), 0.74, 1.35, (1.0, 0.97, 0.90))
    fl = MAT_tiles("#fff2e0", "#ffe9cf", "#e3c5a6", tile=(0.95, 0.95), grout_w=0.025, rough=0.25, coat=0.25)
    wl = M("#ffb86c", rough=0.5)
    build_room_shell(wl, fl, skirt_col="#ffffff", crown_col="#fff5e6")
    # White subway-tile backsplash band
    B((14.4, 0.08, 1.25), (0, WALL_Y - 0.03, 0.15), "#fffaf2", r=0.1, rough=0.25)
    room_window(-3.2, 1.35, 2.0, 1.55, "#ffffff", "#d6f4ff", "#78ccff")
    # Wall-mounted spice shelf + copper rail
    B((2.8, 0.22, 0.08), (3.0, WALL_Y - 0.11, 2.05), "#b8743a", r=0.3)
    for i, c in enumerate(["#ff5964", "#ffe45e", "#42b850", "#45b6fe"]):
        C(0.09, 0.24, (2.1 + i * 0.6, WALL_Y - 0.12, 2.12), c, rd=0.3)
    C(0.025, 2.6, (1.7, WALL_Y - 0.12, 1.55), "#d9823b", rot=(0, 90, 0), metal=0.85)


@room("stanza_segreta")
def r_stanza_segreta():
    # Readable deep navy-slate stone (neutral enough for day/night overlay)
    room_lighting((0.82, 0.86, 0.96), 0.68, 1.22, (0.92, 0.95, 1.0))
    fl = MAT_tiles("#2c3254", "#242a48", "#1a1f36", tile=(1.15, 1.15), grout_w=0.03, rough=0.55, noise=0.06)
    wl = M("#253b6e", rough=0.65)
    build_room_shell(wl, fl, skirt_col="#1a2444", crown_col="#1a2444")
    # Mystical floor compass inlay (flush)
    C(1.45, 0.02, (0, 4.0, 0.0), "#3b4c80", rd=0.2, rough=0.5)
    torus(1.15, 0.035, (0, 4.0, 0.02), M("#45f0df", 0.3, emit=0.55), sz=0.4)
    # Stone pilasters + glowing rune sconces
    for px in (-5.2, -1.8, 1.8, 5.2):
        B((0.42, 0.22, 3.2), (px, WALL_Y - 0.08, 0.0), "#1e2c52", r=0.2, rough=0.7)
    for sx in (-3.5, 0.0, 3.5):
        B((0.55, 0.10, 0.85), (sx, WALL_Y - 0.05, 1.45), "#172240", r=0.3)
        S(0.14, (sx, WALL_Y - 0.14, 1.92), "#56f0ff" if sx != 0 else "#b06aff", emit=1.5)


@room("sotterraneo")
def r_sotterraneo():
    room_lighting((0.75, 0.65, 0.95), 0.55, 1.15, (0.85, 0.80, 1.0))
    fl = MAT_tiles("#1e1836", "#161129", "#0f0b1c", tile=(1.1, 1.1), grout_w=0.04, rough=0.6, noise=0.07)
    wl = M("#251a46", rough=0.65)
    build_room_shell(wl, fl, skirt_col="#120c26", crown_col="#120c26")
    # Vaulted shadow arches & arcane circle
    torus(1.6, 0.04, (0, 4.1, 0.02), M("#9b59b6", 0.3, emit=0.6), sz=0.35)
    for px in (-5.0, -1.8, 1.8, 5.0):
        B((0.46, 0.24, 3.2), (px, WALL_Y - 0.08, 0.0), "#191134", r=0.2, rough=0.7)
    for sx in (-3.4, 0.0, 3.4):
        S(0.13, (sx, WALL_Y - 0.14, 1.95), "#b06aff" if sx == 0 else "#ffd166", emit=1.4)


def render_room(rid):
    clear_scene()
    setup_scene(PLATE_W, PLATE_H, samples=ROOM_SAMPLES, transparent=False)
    random.seed(sum(ord(c) for c in rid))
    ROOMS[rid]()
    make_camera(0.0, PLATE_H / (2.0 * PPU), PLATE_W, PLATE_H, k=1.0)
    arr = render_array()
    out = os.path.join(ROOMS_DIR, f"{rid}.webp")
    sz = save_webp(arr, out, quality=86, alpha=False)
    log("room", rid, "->", out, f"{sz // 1024} KB")
    return out


# ═════════════════════════════════════════════════════════════
#  ATLAS PACKER & PREVIEW
# ═════════════════════════════════════════════════════════════

def pack_props(atlas_w=2048, pad=4):
    entries = []
    for emoji in PROP_ORDER:
        p = os.path.join(FRAMES_DIR, prop_code(emoji) + ".npz")
        if not os.path.exists(p):
            log("WARN: missing cached prop", emoji, p)
            continue
        d = np.load(p)
        px = d["px"]  # (frames, h, w, 4)
        nf, h, w, _ = px.shape
        entries.append(dict(
            emoji=emoji,
            px=px,
            w=int(w),
            h=int(h),
            strip_w=int(w * nf),
            ax=int(d["ax"]),
            ay=int(d["ay"]),
            s=int(d["s"]),
            frames=int(d["frames"]),
            fps=int(d["fps"]),
        ))
    # Ensure atlas_w fits the widest animated strip
    max_sw = max((e["strip_w"] + 2 * pad for e in entries), default=atlas_w)
    if max_sw > atlas_w:
        atlas_w = ((max_sw + 3) // 4) * 4
    # Sort tallest first for tight shelf packing
    entries.sort(key=lambda e: (-e["h"], -e["strip_w"]))
    x, y, shelf_h = pad, pad, 0
    for e in entries:
        if x + e["strip_w"] + pad > atlas_w:
            x = pad
            y += shelf_h + pad
            shelf_h = 0
        e["x"], e["y"] = x, y
        x += e["strip_w"] + pad
        shelf_h = max(shelf_h, e["h"])
    atlas_h = y + shelf_h + pad
    # Round up height to multiple of 4
    atlas_h = ((atlas_h + 3) // 4) * 4

    atlas = np.zeros((atlas_h, atlas_w, 4), dtype=np.uint8)
    props_meta = {}
    for e in entries:
        px = e["px"]
        for i in range(e["frames"]):
            fx = e["x"] + i * e["w"]
            fy = e["y"]
            atlas[fy:fy + e["h"], fx:fx + e["w"]] = px[i]
        props_meta[e["emoji"]] = {
            "x": e["x"],
            "y": e["y"],
            "w": e["w"],
            "h": e["h"],
            "ax": e["ax"],
            "ay": e["ay"],
            "s": e["s"],
            "frames": e["frames"],
            "fps": e["fps"],
        }

    atlas_path = os.path.join(PROPS_DIR, "props.webp")
    json_path = os.path.join(PROPS_DIR, "props.json")
    sz = save_webp(atlas, atlas_path, quality=86, alpha=True)
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({"ppu": int(PPU), "atlas": "props.webp", "props": props_meta}, f, ensure_ascii=False, indent=2)

    # Preview contact sheet (first frame of every prop on subtle checker)
    cols = 10
    cell = 140
    rows = (len(entries) + cols - 1) // cols
    sheet = np.zeros((rows * cell, cols * cell, 4), dtype=np.uint8)
    for gy in range(0, rows * cell, 16):
        for gx in range(0, cols * cell, 16):
            c = 235 if ((gx // 16 + gy // 16) % 2 == 0) else 215
            sheet[gy:min(rows * cell, gy + 16), gx:min(cols * cell, gx + 16)] = (c, c, c, 255)
    # Order contact sheet in PROP_ORDER
    by_emoji = {e["emoji"]: e for e in entries}
    ordered = [by_emoji[em] for em in PROP_ORDER if em in by_emoji]
    for idx, e in enumerate(ordered):
        r, c = divmod(idx, cols)
        fr = e["px"][0]
        fh, fw = fr.shape[:2]
        sc = min((cell - 12) / float(fw), (cell - 12) / float(fh), 1.0)
        nw, nh = max(1, int(round(fw * sc))), max(1, int(round(fh * sc)))
        if sc < 1.0:
            ys = (np.linspace(0, fh - 1, nh)).astype(int)
            xs = (np.linspace(0, fw - 1, nw)).astype(int)
            fr = fr[np.ix_(ys, xs)]
        ox = c * cell + (cell - nw) // 2
        oy = r * cell + (cell - nh) // 2
        a = fr[..., 3:4].astype(np.float32) / 255.0
        dst = sheet[oy:oy + nh, ox:ox + nw].astype(np.float32)
        sheet[oy:oy + nh, ox:ox + nw] = np.clip(fr.astype(np.float32) * a + dst * (1.0 - a), 0, 255).astype(np.uint8)

    preview_path = os.path.join(PREVIEW_DIR, "props_contact.webp")
    save_webp(sheet, preview_path, quality=90, alpha=True)
    log("packed", len(entries), "props ->", atlas_path, f"{atlas_w}x{atlas_h}", f"{sz // 1024} KB", "preview:", preview_path)


# ═════════════════════════════════════════════════════════════
#  CLI ENTRYPOINT
# ═════════════════════════════════════════════════════════════

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not argv:
        argv = ["all"]
    force = "--force" in argv
    args = [a for a in argv if a != "--force"]

    for arg in args:
        if arg == "all":
            for rid in ROOM_ORDER:
                render_room(rid)
            for em in PROP_ORDER:
                render_prop(em, force=force)
            pack_props()
        elif arg == "rooms":
            for rid in ROOM_ORDER:
                render_room(rid)
        elif arg.startswith("room="):
            for rid in arg.split("=", 1)[1].split(","):
                rid = rid.strip()
                if rid in ROOMS:
                    render_room(rid)
                else:
                    log("WARN: unknown room", rid)
        elif arg == "props":
            for em in PROP_ORDER:
                render_prop(em, force=force)
        elif arg.startswith("props=shard:"):
            spec = arg.split("shard:", 1)[1]
            idx_s, tot_s = spec.split("/")
            idx, tot = int(idx_s), int(tot_s)
            for i, em in enumerate(PROP_ORDER):
                if i % tot == idx:
                    render_prop(em, force=force)
        elif arg.startswith("props="):
            for em in arg.split("=", 1)[1].split(","):
                em = em.strip()
                if em in PROPS:
                    render_prop(em, force=force)
                else:
                    log("WARN: unknown prop", em)
        elif arg == "pack":
            pack_props()
        elif arg == "test":
            render_room("atrio")
            for em in PROP_ORDER[:3]:
                render_prop(em, force=force)
            pack_props()
        else:
            log("WARN: unknown arg", arg)


if __name__ == "__main__":
    main()
