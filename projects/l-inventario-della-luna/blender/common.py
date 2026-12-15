"""Shared Blender 5.3 helpers for L'INVENTARIO DELLA LUNA.

All helper coordinates are expressed in the film's Three.js frame:
x = right, y = up, z = toward the camera. Geometry is authored in Blender's
Z-up frame and converted on export by the glTF exporter.

Usage inside build scripts:
  blender -b --factory-startup --python blender/build_xxx.py -- public/assets/models
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Vector

_mats = {}


def out_dir(default="public/assets/models"):
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        if args:
            return args[0]
    return default


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    _mats.clear()


def G(x, y, z):
    """Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (x, -z, y)


def Grot(rx, ry, rz):
    """Convert authored rotations (about Three x, y, z) to Blender Euler."""
    return (rx, -rz, ry)


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def mat(name, color, rough=0.8, metal=0.05, emit=None, emit_strength=2.0, alpha=1.0):
    """Create (or reuse) a Principled BSDF material."""
    key = (name, color, rough, metal, emit, emit_strength, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if b is not None:
        b.inputs["Base Color"].default_value = hexrgb(color) if isinstance(color, str) else color
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if alpha < 1.0:
            b.inputs["Alpha"].default_value = alpha
            try:
                m.surface_render_method = "BLENDED"
            except Exception:
                try:
                    m.blend_method = "BLEND"
                except Exception:
                    pass
        if emit:
            b.inputs["Emission Color"].default_value = (
                hexrgb(emit) if isinstance(emit, str) else emit
            )
            b.inputs["Emission Strength"].default_value = emit_strength
    _mats[key] = m
    return m


# ---------------------------------------------------------------------------
# bmesh primitives (all built in Blender local frame, dimensions authored in
# Three.js terms: width x, height y(up), depth z)
# ---------------------------------------------------------------------------


def bm_box(wx, hy, dz, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(wx, dz, hy), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")
    return bm


def bm_cyl(r_top, r_bot, height, segs=12, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    return bm


def bm_sphere(rx=1.0, ry=1.0, rz=1.0, segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def bm_ico(radius=1.0, subdiv=1, scale=(1.0, 1.0, 1.0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    bmesh.ops.scale(bm, vec=(scale[0], scale[2], scale[1]), verts=bm.verts)
    return bm


def bm_torus(major_r, minor_r, major_seg=20, minor_seg=6, arc=math.tau):
    """Torus in the Blender XY plane (authored horizontal ring around Y up)."""
    bm = bmesh.new()
    verts = []
    closed = abs(arc - math.tau) < 1e-4
    count = major_seg if closed else major_seg + 1
    for i in range(count):
        a = arc * (i / major_seg)
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(minor_seg):
            b = math.tau * (j / minor_seg)
            r = major_r + minor_r * math.cos(b)
            ring.append(bm.verts.new((r * ca, r * sa, minor_r * math.sin(b))))
        verts.append(ring)
    for i in range(count if closed else count - 1):
        r0 = verts[i]
        r1 = verts[(i + 1) % count]
        for j in range(minor_seg):
            j1 = (j + 1) % minor_seg
            bm.faces.new((r0[j], r1[j], r1[j1], r0[j1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_plane(wx, dz):
    bm = bmesh.new()
    x, z = wx / 2, dz / 2
    v = [bm.verts.new(p) for p in [(-x, -z, 0), (x, -z, 0), (x, z, 0), (-x, z, 0)]]
    bm.faces.new(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_terrain(width, depth, segs_x, segs_z, height_fn, color_fn=None, mats=None):
    """Build terrain in authored Three coords; returns (object) directly."""
    bm = bmesh.new()
    grid = []
    for iz in range(segs_z + 1):
        row = []
        z = (iz / segs_z - 0.5) * depth
        for ix in range(segs_x + 1):
            x = (ix / segs_x - 0.5) * width
            y = height_fn(x, z)
            row.append(bm.verts.new(G(x, y, z)))
        grid.append(row)
    for iz in range(segs_z):
        for ix in range(segs_x):
            v1, v2, v3, v4 = grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]
            f = bm.faces.new((v1, v4, v3, v2))
            if mats:
                cx = (ix + 0.5) / segs_x - 0.5
                cz = (iz + 0.5) / segs_z - 0.5
                idx = color_fn(cx, cz) if color_fn else 0
                f.material_index = max(0, min(len(mats) - 1, idx))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ---------------------------------------------------------------------------
# object creation
# ---------------------------------------------------------------------------


def make_mesh(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.location = G(*loc)
    ob.rotation_euler = Euler(Grot(*rot), "XYZ")
    ob.scale = (scale[0], scale[2], scale[1])
    if material:
        ob.data.materials.append(material)
    if parent is not None:
        ob.parent = parent
    return ob


def make_mesh_multi(name, bm, materials, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.location = G(*loc)
    ob.rotation_euler = Euler(Grot(*rot), "XYZ")
    ob.scale = (scale[0], scale[2], scale[1])
    for m in materials:
        ob.data.materials.append(m)
    if parent is not None:
        ob.parent = parent
    return ob


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ob)
    ob.empty_display_size = 0.2
    ob.location = G(*loc)
    ob.rotation_euler = Euler(Grot(*rot), "XYZ")
    if parent is not None:
        ob.parent = parent
    return ob


def box(name, dims, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, smooth=False, parent=None):
    return make_mesh(name, bm_box(dims[0], dims[1], dims[2], bevel), material, loc, rot, smooth=smooth, parent=parent)


def cyl(name, r_top, r_bot, height, material, loc=(0, 0, 0), rot=(0, 0, 0), segs=12, smooth=False, parent=None):
    return make_mesh(name, bm_cyl(r_top, r_bot, height, segs), material, loc, rot, smooth=smooth, parent=parent)


def sphere(name, rx, ry, rz, material, loc=(0, 0, 0), rot=(0, 0, 0), segs=12, rings=8, ico=False, subdiv=1, smooth=False, parent=None):
    bm = bm_ico(1.0, subdiv, (rx, ry, rz)) if ico else bm_sphere(rx, ry, rz, segs, rings)
    return make_mesh(name, bm, material, loc, rot, smooth=smooth, parent=parent)


def torus(name, major_r, minor_r, material, loc=(0, 0, 0), rot=(0, 0, 0), major_seg=20, minor_seg=6, arc=math.tau, parent=None, smooth=False):
    return make_mesh(name, bm_torus(major_r, minor_r, major_seg, minor_seg, arc), material, loc, rot, smooth=smooth, parent=parent)


def plane(name, wx, dz, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    return make_mesh(name, bm_plane(wx, dz), material, loc, rot, parent=parent)


def cone(name, radius, height, material, loc=(0, 0, 0), rot=(0, 0, 0), segs=10, parent=None, smooth=False):
    return make_mesh(name, bm_cyl(0.0, radius, height, segs), material, loc, rot, smooth=smooth, parent=parent)


def bm_star(points, r_outer, r_inner, thickness, inner_shift=0.0):
    """Extruded n-pointed star lying in the authored XY plane (facing +Z)."""
    bm = bmesh.new()
    front = []
    back = []
    total = points * 2
    for i in range(total):
        a = (i / total) * math.tau + math.pi / 2
        r = r_outer if i % 2 == 0 else r_inner
        x = math.cos(a) * r + (inner_shift if i % 2 == 0 else 0.0)
        y = math.sin(a) * r
        front.append(bm.verts.new(G(x, y, thickness / 2)))
        back.append(bm.verts.new(G(x, y, -thickness / 2)))
    cf = bm.verts.new(G(inner_shift * 0.3, 0, thickness / 2))
    cb = bm.verts.new(G(inner_shift * 0.3, 0, -thickness / 2))
    for i in range(total):
        j = (i + 1) % total
        bm.faces.new((cf, front[i], front[j]))
        bm.faces.new((cb, back[j], back[i]))
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def star(name, points, r_outer, r_inner, thickness, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False):
    return make_mesh(name, bm_star(points, r_outer, r_inner, thickness), material, loc, rot, smooth=smooth, parent=parent)


def bm_leaf(length, width, thickness, tip=0.35):
    """Leaf / feather shape in authored XY plane pointing +Y, extruded along Z."""
    bm = bmesh.new()
    profile = [
        (0.0, 0.0),
        (width * 0.5, length * tip * 0.75),
        (width * 0.42, length * 0.6),
        (width * 0.18, length * 0.88),
        (0.0, length),
        (-width * 0.18, length * 0.88),
        (-width * 0.42, length * 0.6),
        (-width * 0.5, length * tip * 0.75),
    ]
    front = [bm.verts.new(G(x, y, thickness / 2)) for x, y in profile]
    back = [bm.verts.new(G(x, y, -thickness / 2)) for x, y in profile]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def leaf(name, length, width, thickness, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False):
    return make_mesh(name, bm_leaf(length, width, thickness), material, loc, rot, smooth=smooth, parent=parent)


def crescent(name, outer_r, inner_r, thickness, material, loc=(0, 0, 0), rot=(0, 0, 0), arc_start=-2.2, arc_end=2.2, segs=14, parent=None, smooth=False):
    """Crescent moon in authored XY plane, extruded along authored Z."""
    bm = bmesh.new()
    front = []
    back = []
    for i in range(segs + 1):
        a = arc_start + (arc_end - arc_start) * (i / segs)
        ca, sa = math.cos(a), math.sin(a)
        # authored (x, y, z) -> Blender G
        front.append((bm.verts.new(G(ca * outer_r, sa * outer_r, thickness / 2)), bm.verts.new(G(ca * inner_r, sa * inner_r, thickness / 2))))
        back.append((bm.verts.new(G(ca * outer_r, sa * outer_r, -thickness / 2)), bm.verts.new(G(ca * inner_r, sa * inner_r, -thickness / 2))))
    for i in range(segs):
        fo0, fi0 = front[i]
        fo1, fi1 = front[i + 1]
        bo0, bi0 = back[i]
        bo1, bi1 = back[i + 1]
        bm.faces.new((fo0, fo1, fi1, fi0))
        bm.faces.new((bo0, bi0, bi1, bo1))
        bm.faces.new((fo0, bo0, bo1, fo1))  # outer rim
        bm.faces.new((fi0, fi1, bi1, bi0))  # inner rim
    bm.faces.new((front[0][0], front[0][1], back[0][1], back[0][0]))
    bm.faces.new((front[segs][0], back[segs][0], back[segs][1], front[segs][1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material, loc, rot, smooth=smooth, parent=parent)


def export_glb(filename, out_path):
    path = os.path.join(out_path, filename)
    os.makedirs(out_path, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
    print(f"[glb] {filename}: {os.path.getsize(path) / 1024:.1f} KB")
    return path
