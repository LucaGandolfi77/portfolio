"""Shared helpers for the SOLE // VAULT Blender scripts (run headless: blender -b --python ...).

Blender is Z up; glTF export turns (x, y, z) into (x, z, -y). The game's axes are x along the shoe
(heel -0.5, toe +0.5), y up, z lateral, so helpers take game axes and convert with `at`.
The profile maths mirrors src/render/shoegeom.js, which also reads data/silhouettes.json, so a
procedural shoe and a Blender shoe of the same silhouette line up.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

TAU = math.tau
ZONES = ["upper", "overlay", "midsole", "outsole", "lining", "laces", "accent"]


def args():
    """argv after `--`: data dir, output dir."""
    argv = sys.argv[sys.argv.index("--") + 1:]
    return argv[0], argv[1]


def load_json(path):
    with open(path) as f:
        return json.load(f)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgba(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # glTF base colours are linear; convert from the sRGB hex the catalogue uses
    lin = [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]
    return (*lin, 1.0)


def material(name, color, rough=0.6, metal=0.0, alpha=1.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex_rgba(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    return m


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def curve(points, u):
    if u <= points[0][0]:
        return points[0][1]
    for i in range(1, len(points)):
        u1, v1 = points[i]
        if u <= u1:
            u0, v0 = points[i - 1]
            t = (u - u0) / (u1 - u0)
            s = (1 - math.cos(math.pi * t)) / 2
            return v0 + (v1 - v0) * s
    return points[-1][1]


def sole_profile(sil, u):
    s = sil["sole"]
    lugs = 0.012 if s.get("lugs") else 0.0
    bottom = lugs + s["spring"] * smooth(0.68, 1, u) ** 2 + 0.012 * smooth(0.08, 0, u)
    thick = s["heel"] + (s["toe"] - s["heel"]) * smooth(0.22, 0.85, u)
    out_top = bottom + s["outsole"]
    return bottom, out_top, bottom + thick


def u_of(th):
    return (1 - math.cos(th)) / 2


def theta_of(u):
    return math.acos(1 - 2 * min(1.0, max(0.0, u)))


TOP_V = 0.86


def upper_point(sil, th, v, off=0.0):
    u = u_of(th)
    side = 1.0 if math.sin(th) >= 0 else -1.0
    w = curve(sil["W"], u) * abs(math.sin(th)) ** 0.38 + off
    xo = (u - 0.5) * (1 + off * 1.6)
    xi = (u - 0.5) * 0.8
    phi = v * math.pi / 2
    hs = math.cos(phi) ** 0.55
    vs = math.sin(phi) ** 0.8
    base = sole_profile(sil, u)[2] - 0.012
    h = curve(sil["H"], u) + off
    return (xi + (xo - xi) * hs, base + h * vs, side * w * hs)


class Mesh:
    """One named object with several material slots; faces go in by zone."""

    def __init__(self, name, zones):
        self.name = name
        self.bm = bmesh.new()
        self.zones = zones
        self.slot = {z: i for i, z in enumerate(zones)}

    def v(self, p):
        x, y, z = p  # game axes -> Blender
        return self.bm.verts.new(Vector((x, -z, y)))

    def face(self, pts, zone):
        try:
            f = self.bm.faces.new([self.v(p) for p in pts])
            f.material_index = self.slot[zone]
            f.smooth = True
        except ValueError:
            pass

    def grid(self, fn, nt, nv, zone, flip=False):
        """fn(i, j) -> game-axes point, i in 0..nt, j in 0..nv."""
        verts = [[self.v(fn(i, j)) for i in range(nt + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nt):
                quad = [verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]]
                try:
                    f = self.bm.faces.new(quad[::-1] if flip else quad)
                    f.material_index = self.slot[zone]
                    f.smooth = True
                except ValueError:
                    pass

    def finish(self, mats):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts[:], dist=1e-5)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for z in self.zones:
            me.materials.append(mats[z])
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def triangle_count(objs):
    total = 0
    deps = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        me = o.evaluated_get(deps).to_mesh()
        me.calc_loop_triangles()
        total += len(me.loop_triangles)
    return total


def export_glb(path, objs=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (objs or bpy.context.scene.objects):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_yup=True, export_image_format="NONE",
        export_materials="EXPORT", export_cameras=False, export_lights=False,
    )
