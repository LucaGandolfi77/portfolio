"""Shared helpers for the Ultimo Miglio Blender scripts (headless, see scripts/build-assets.mjs).

Blender is Z up and everything faces -Y, so the glTF export gives three.js Y up, facing +Z.
Colour lives in a face-corner layer ("Col"): one material draws a whole model.
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector, Euler

TAU = math.tau


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(h):
    h = h.lstrip("#")
    return [linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]


def rot(x=0.0, y=0.0, z=0.0):
    return Euler((x, y, z)).to_matrix().to_4x4()


def material():
    m = bpy.data.materials.get("paint")
    if m:
        return m
    m = bpy.data.materials.new("paint")
    m.use_nodes = True
    attr = m.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.85
    m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    return m


class Piece:
    """Collects coloured primitives and builds one mesh object."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new("Col")

    def add(self, tmp, color, matrix=None, smooth=False):
        if matrix is not None:
            tmp.transform(matrix)
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
        c = (*rgb(color), 1.0)
        vmap = {v: self.bm.verts.new(v.co) for v in tmp.verts}
        for f in tmp.faces:
            try:
                nf = self.bm.faces.new([vmap[l.vert] for l in f.loops])
            except ValueError:
                continue
            nf.smooth = smooth
            for loop in nf.loops:
                loop[self.col] = c
        tmp.free()

    def box(self, centre, size, color, bevel=0.0, r=None, smooth=False):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES", profile=0.5)
        self.add(tmp, color, Matrix.Translation(centre) @ (r or Matrix()), smooth)

    def ball(self, centre, size, color, seg=10, rings=7, r=None, smooth=True):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1)
        bmesh.ops.scale(tmp, vec=size if isinstance(size, (tuple, list)) else (size,) * 3, verts=tmp.verts)
        self.add(tmp, color, Matrix.Translation(centre) @ (r or Matrix()), smooth)

    def dome(self, centre, size, color, seg=12, rings=8, cut=0.0, r=None):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1)
        bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v.co.z < cut - 1e-4], context="VERTS")
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        self.add(tmp, color, Matrix.Translation(centre) @ (r or Matrix()), True)

    def tube(self, a, b, r1, color, r2=None, sides=8, cap=True, smooth=False):
        a, b = Vector(a), Vector(b)
        d = b - a
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=cap, segments=sides, radius1=r1,
                              radius2=r1 if r2 is None else r2, depth=d.length)
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        self.add(tmp, color, m, smooth)

    def torus(self, centre, radius, thick, color, seg=14, sides=5, r=None):
        tmp = bmesh.new()
        grid = []
        for i in range(seg):
            a = TAU * i / seg
            grid.append([tmp.verts.new((math.cos(a) * (radius + math.cos(TAU * j / sides) * thick),
                                        math.sin(a) * (radius + math.cos(TAU * j / sides) * thick),
                                        math.sin(TAU * j / sides) * thick)) for j in range(sides)])
        for i in range(seg):
            p, q = grid[i], grid[(i + 1) % seg]
            for j in range(sides):
                tmp.faces.new((p[j], q[j], q[(j + 1) % sides], p[(j + 1) % sides]))
        self.add(tmp, color, Matrix.Translation(centre) @ (r or Matrix()), True)

    def poly(self, points, color, depth, axis="y", at=0.0):
        """Extruded polygon: points are (u, w) in the plane normal to `axis`."""
        tmp = bmesh.new()
        def co(u, w, d):
            return {"x": (d, u, w), "y": (u, d, w), "z": (u, w, d)}[axis]
        a = [tmp.verts.new(co(u, w, at - depth / 2)) for u, w in points]
        b = [tmp.verts.new(co(u, w, at + depth / 2)) for u, w in points]
        tmp.faces.new(a)
        tmp.faces.new(b[::-1])
        for i in range(len(points)):
            j = (i + 1) % len(points)
            tmp.faces.new((a[i], b[i], b[j], a[j]))
        self.add(tmp, color)

    def build(self, parent=None, pivot=(0, 0, 0)):
        mesh = bpy.data.meshes.new(self.name)
        bmesh.ops.translate(self.bm, vec=-Vector(pivot), verts=self.bm.verts)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(material())
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        if parent is not None:
            obj.parent = parent
            obj.location = Vector(pivot) - parent.location
        else:
            obj.location = Vector(pivot)
        return obj


def empty(name):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    return o


def export(name):
    out = out_dir()
    os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name), export_format="GLB", export_yup=True,
                              export_apply=True, export_animations=False, export_texcoords=False,
                              export_tangents=False, export_vertex_color="MATERIAL")
