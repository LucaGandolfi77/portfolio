"""Shared helpers for the Tower Defense "Pharma" sprite pipeline (Blender, headless).

Run through games/tower-defense/scripts/build-sprites.mjs. Every sprite is modelled with
primitives, rendered once with a transparent background and then packed into one atlas
(assets/pharma-atlas.png + pharma-atlas.json), so the 2D canvas game only draws images.
Towers use a 3/4 camera, enemies a top-down camera (they rotate along the path, +X = forward).
"""
import json
import math
import os
import struct
import sys
import zlib

import bpy
from mathutils import Euler, Vector

CELL = 160          # atlas cell size in pixels
COLS = 6


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def rgb(h, a=1.0):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    scene.render.film_transparent = True
    scene.render.resolution_x = CELL
    scene.render.resolution_y = CELL
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    try:
        scene.eevee.taa_render_samples = 32
    except Exception:
        pass
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.5, 0.58, 0.72, 1)
    bg.inputs[1].default_value = 0.32
    scene.world = world
    return scene


_mats = {}


def mat(color, rough=0.35, metal=0.0, emit=0.0, alpha=1.0, spec=0.5):
    key = (color, rough, metal, emit, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new("m%d" % len(_mats))
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit > 0:
        b.inputs["Emission Color"].default_value = rgb(color) if isinstance(color, str) else color
        b.inputs["Emission Strength"].default_value = emit * 0.55
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            m.blend_method = "BLEND"
    try:
        b.inputs["Specular IOR Level"].default_value = spec
    except KeyError:
        pass
    _mats[key] = m
    return m


def _finish(obj, m, smooth=True):
    if m is not None:
        obj.data.materials.clear()
        obj.data.materials.append(m)
    if smooth and obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def sphere(r, loc=(0, 0, 0), m=None, scale=(1, 1, 1), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=max(8, seg // 2))
    o = bpy.context.object
    o.scale = scale
    return _finish(o, m)


def ico(r, loc=(0, 0, 0), m=None, sub=2, scale=(1, 1, 1), smooth=True):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, location=loc, subdivisions=sub)
    o = bpy.context.object
    o.scale = scale
    return _finish(o, m, smooth)


def cyl(r, h, loc=(0, 0, 0), m=None, rot=(0, 0, 0), seg=32, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=seg)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=loc, rotation=rot, vertices=seg)
    return _finish(bpy.context.object, m)


def cone(r, h, loc=(0, 0, 0), m=None, rot=(0, 0, 0), seg=16, r2=0.0):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=loc, rotation=rot, vertices=seg)
    return _finish(bpy.context.object, m)


def box(size, loc=(0, 0, 0), m=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return _finish(o, m, False)


def torus(R, r, loc=(0, 0, 0), m=None, rot=(0, 0, 0), seg=40):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot,
                                     major_segments=seg, minor_segments=12)
    return _finish(bpy.context.object, m)


def capsule(r, length, loc, m, rot=(0, 0, 0)):
    """Pill shape along local Z; returns parent empty."""
    parent = bpy.data.objects.new("cap", None)
    bpy.context.collection.objects.link(parent)
    parent.location = loc
    parent.rotation_euler = rot
    parts = [cyl(r, length, (0, 0, 0), m), sphere(r, (0, 0, length / 2), m), sphere(r, (0, 0, -length / 2), m)]
    for p in parts:
        p.parent = parent
    return parent


def tube(points, radius, m, resolution=10):
    """Bezier tube through points (auto handles)."""
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    cu.resolution_u = resolution
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new("tube", cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def point_along(obj, direction):
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized())
    return obj


def spikes(center, verts, length, base_r, m, tip_m=None, tip_r=0.0, inner=0.0):
    out = []
    for v in verts:
        d = Vector(v).normalized()
        pos = Vector(center) + d * (inner + length / 2)
        out.append(point_along(cone(base_r, length, tuple(pos), m, r2=base_r * 0.35), d))
        if tip_m and tip_r:
            out.append(sphere(tip_r, tuple(Vector(center) + d * (inner + length)), tip_m, seg=10))
    return out


def ico_verts(radius, sub=1):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=radius, subdivisions=sub, location=(0, 0, 0))
    o = bpy.context.object
    vs = [tuple(v.co) for v in o.data.vertices]
    bpy.data.objects.remove(o, do_unlink=True)
    return vs


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.curves):
        bpy.data.curves.remove(c)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)
    for l in list(bpy.data.lights):
        bpy.data.lights.remove(l)
    for c in list(bpy.data.cameras):
        bpy.data.cameras.remove(c)


def setup_view(kind):
    """kind: 'tower' (3/4 view) or 'top' (enemies, top-down with a slight tilt)."""
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    if kind == "tower":
        cam_data.ortho_scale = 3.7
        cam.location = (0, -4.4, 5.2)
        target = (0, 0, 0.85)
    else:
        cam_data.ortho_scale = 3.0
        cam.location = (0, -0.9, 7.0)
        target = (0, 0, 0)
    empty = bpy.data.objects.new("t", None)
    empty.location = target
    bpy.context.collection.objects.link(empty)
    tc = cam.constraints.new("TRACK_TO")
    tc.target = empty
    tc.track_axis = "TRACK_NEGATIVE_Z"
    tc.up_axis = "UP_Y"

    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 2.1
    sun.angle = math.radians(25)
    so = bpy.data.objects.new("sun", sun)
    so.rotation_euler = Euler((math.radians(48), math.radians(8), math.radians(-35)))
    bpy.context.collection.objects.link(so)
    fill = bpy.data.lights.new("fill", "SUN")
    fill.energy = 0.45
    fo = bpy.data.objects.new("fill", fill)
    fo.rotation_euler = Euler((math.radians(70), 0, math.radians(140)))
    bpy.context.collection.objects.link(fo)


# ----------------------------------------------------------------- PNG io (stdlib only)

def read_png(path):
    data = open(path, "rb").read()
    pos, idat, w, h = 8, b"", 0, 0
    while pos < len(data):
        ln, = struct.unpack(">I", data[pos:pos + 4])
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + ln]
        if kind == b"IHDR":
            w, h, depth, ctype, _, _, inter = struct.unpack(">IIBBBBB", body)
            assert depth == 8 and ctype == 6 and inter == 0, "expected 8-bit RGBA"
        elif kind == b"IDAT":
            idat += body
        pos += 12 + ln
    raw = zlib.decompress(idat)
    stride = w * 4
    rows, prev = [], bytearray(stride)
    i = 0
    for _ in range(h):
        f = raw[i]
        line = bytearray(raw[i + 1:i + 1 + stride])
        i += 1 + stride
        if f == 1:
            for x in range(4, stride):
                line[x] = (line[x] + line[x - 4]) & 255
        elif f == 2:
            for x in range(stride):
                line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                a = line[x - 4] if x >= 4 else 0
                line[x] = (line[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - 4] if x >= 4 else 0
                b = prev[x]
                c = prev[x - 4] if x >= 4 else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
                line[x] = (line[x] + pr) & 255
        rows.append(line)
        prev = line
    return w, h, rows


def write_png(path, w, h, rows):
    def chunk(kind, body):
        c = struct.pack(">I", len(body)) + kind + body
        return c + struct.pack(">I", zlib.crc32(kind + body) & 0xffffffff)
    raw = b"".join(b"\x00" + bytes(r) for r in rows)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) \
        + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(png)


def pack_atlas(names, tmp, dest_png, dest_json):
    rows_n = (len(names) + COLS - 1) // COLS
    W, H = COLS * CELL, rows_n * CELL
    atlas = [bytearray(W * 4) for _ in range(H)]
    frames = {}
    for idx, name in enumerate(names):
        cx, cy = (idx % COLS) * CELL, (idx // COLS) * CELL
        _, _, rows = read_png(os.path.join(tmp, name + ".png"))
        for y in range(CELL):
            atlas[cy + y][cx * 4:(cx + CELL) * 4] = rows[y]
        frames[name] = [cx, cy, CELL, CELL]
    write_png(dest_png, W, H, atlas)
    with open(dest_json, "w") as fh:
        json.dump({"cell": CELL, "width": W, "height": H, "frames": frames}, fh, indent=1)
