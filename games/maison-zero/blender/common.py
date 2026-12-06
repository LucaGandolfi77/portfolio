"""Shared helpers for the MAISON // ZERO Blender scripts.

Everything is described in GAME coordinates (metres, Y up, facing +Z, feet at y = 0) and turned
into Blender's Z-up space by `at()`. The glTF exporter turns it back (export_yup=True).
Meshes carry real UVs (u around, v along) so the runtime fabric normal maps tile correctly.
"""
import json
import math
import sys

import bmesh
import bpy
from mathutils import Vector

TAU = math.tau


def args():
    i = sys.argv.index("--")
    data, out = sys.argv[i + 1:i + 3]
    with open(data) as f:
        return json.load(f), out


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def at(x, y, z):
    """A game-space point in Blender space."""
    return Vector((x, -z, y))


def material(name, color=(0.8, 0.8, 0.8), rough=0.6, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
    return m


def empty(name, pos=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.05
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    o.location = at(*pos)
    return o


def mesh_object(name, bm, mat, parent=None, smooth=True, subdiv=0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    if subdiv:
        mod = o.modifiers.new("subdiv", "SUBSURF")
        mod.levels = subdiv
        mod.render_levels = subdiv
    return o


def lathe(rings, segments, depth=1.0, gap=0.0, cap_top=False, cap_bottom=False, shape=None, offset=(0, 0, 0)):
    """rings: [(y, r)] top to bottom, in game space relative to `offset`.
    shape(x, y, z, phi, t) -> (x, y, z) lets a caller fold, flare or tilt vertices.
    Returns a bmesh with a UV layer."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    closed = gap == 0
    cols = segments if closed else segments + 1
    grid = []
    for ri, (y, r) in enumerate(rings):
        t = ri / max(1, len(rings) - 1)
        row = []
        for si in range(cols):
            phi = gap / 2 + (TAU - gap) * si / segments
            x, z = math.sin(phi) * r, math.cos(phi) * r * depth
            yy = y
            if shape:
                x, yy, z = shape(x, y, z, phi, t)
            row.append(bm.verts.new(at(x + offset[0], yy + offset[1], z + offset[2])))
        grid.append(row)
    nrings = len(rings)
    for ri in range(nrings - 1):
        for si in range(segments):
            a, b = grid[ri][si], grid[ri][(si + 1) % cols]
            c, d = grid[ri + 1][(si + 1) % cols], grid[ri + 1][si]
            f = bm.faces.new((a, d, c, b))
            for loop, (u, v) in zip(f.loops, ((si, ri), (si, ri + 1), (si + 1, ri + 1), (si + 1, ri))):
                loop[uv].uv = (u / segments, 1 - v / (nrings - 1))
    if closed and cap_top:
        bm.faces.new(list(reversed(grid[0])))
    if closed and cap_bottom:
        bm.faces.new(grid[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def export(path, roots):
    bpy.ops.object.select_all(action="DESELECT")

    def select(o):
        o.select_set(True)
        for c in o.children:
            select(c)
    for r in roots:
        select(r)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, use_selection=True,
                              export_apply=True, export_animations=False, export_extras=False)
