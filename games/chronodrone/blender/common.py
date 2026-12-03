"""Shared helpers. Blender is Z up; the glTF export turns (x, y, z) into the game's (x, z, -y).

Colour lives in vertex colours, so a whole piece is one material and one draw call;
lights are a second `glow` material. Shading is faked into the colours (no textures).
"""
import json
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau


def args():
    data, out = sys.argv[sys.argv.index("--") + 1:]
    with open(data) as f:
        return json.load(f), out


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def rgb_of(h):
    """sRGB as written: the byte colour layer stores it so, and the export linearises it."""
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def at(x, y, z):
    """A point given in the game's axes."""
    return Vector((x, -z, y))


class Piece:
    """Collects coloured primitives and turns them into one named object."""

    def __init__(self, name):
        self.name = name
        self.parts = {False: bmesh.new(), True: bmesh.new()}
        self.layers = {k: bm.loops.layers.color.new("Col") for k, bm in self.parts.items()}

    def _add(self, tmp, color, glow, matrix):
        rgb = rgb_of(color)
        bm, layer = self.parts[glow], self.layers[glow]
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
        tmp.transform(matrix)
        tmp.normal_update()
        verts = {v: bm.verts.new(v.co) for v in tmp.verts}
        for face in tmp.faces:
            n = face.normal
            shade = 1.0 if glow else 0.62 + 0.38 * max(0.0, n.z) + 0.1 * abs(n.y)
            new = bm.faces.new([verts[v] for v in face.verts])
            for loop in new.loops:
                loop[layer] = (*[min(1.0, c * shade) for c in rgb], 1.0)
        tmp.free()

    def box(self, centre, size, color, glow=False, bevel=0.0, turn=None):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES", profile=0.5)
        m = Matrix.Translation(centre)
        if turn:
            m = m @ Matrix.Rotation(turn[1], 4, turn[0])
        self._add(tmp, color, glow, m)

    def tube(self, a, b, r, color, glow=False, sides=8, r2=None):
        a, b = Vector(a), Vector(b)
        d = b - a
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=sides, radius1=r,
                              radius2=r if r2 is None else r2, depth=d.length)
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        self._add(tmp, color, glow, m)

    def ring(self, centre, radius, thick, color, glow=False, segments=24, sides=5, axis="Z", turn=0.0):
        """A torus made of `segments` straight tubes; segments=4 gives a square frame."""
        tmp = bmesh.new()
        grid = []
        for i in range(segments):
            a = i / segments * TAU + turn
            row = []
            for j in range(sides):
                b = j / sides * TAU
                r = radius + math.cos(b) * thick
                row.append(tmp.verts.new((math.cos(a) * r, math.sin(a) * r, math.sin(b) * thick)))
            grid.append(row)
        for i in range(segments):
            for j in range(sides):
                p, q = grid[i], grid[(i + 1) % segments]
                tmp.faces.new((p[j], q[j], q[(j + 1) % sides], p[(j + 1) % sides]))
        rot = {"Z": Matrix(), "Y": Matrix.Rotation(math.pi / 2, 4, "X"), "X": Matrix.Rotation(math.pi / 2, 4, "Y")}[axis]
        self._add(tmp, color, glow, Matrix.Translation(centre) @ rot)

    def ball(self, centre, size, color, glow=False, subdivisions=2):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=subdivisions, radius=1)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        self._add(tmp, color, glow, Matrix.Translation(centre))

    def build(self, parent=None, location=(0, 0, 0)):
        """Returns the root object; a piece with both materials is one mesh with two slots."""
        mesh = bpy.data.meshes.new(self.name)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        made = []
        for glow, bm in self.parts.items():
            if bm.faces:
                part = bpy.data.meshes.new("part")
                bm.to_mesh(part)
                part.materials.append(material(glow))
                o = bpy.data.objects.new("part", part)
                bpy.context.scene.collection.objects.link(o)
                made.append(o)
            bm.free()
        if made:
            bpy.ops.object.select_all(action="DESELECT")
            for o in made:
                o.select_set(True)
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.join()
        obj.location = location
        obj.parent = parent
        return obj


def material(glow):
    name = "glow" if glow else "paint"
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.7
    m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def empty(name, location=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = location
    o.parent = parent
    return o


def export(out, name):
    os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name), export_format="GLB", export_yup=True,
                              export_apply=True, export_animations=False)
