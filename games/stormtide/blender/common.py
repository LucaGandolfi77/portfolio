"""Shared helpers for the STORMTIDE Blender scripts (run headless, see scripts/build-models.mjs).

Blender is Z up and characters face -Y; the glTF export turns that into three.js Y up, facing +Z.
Colour lives in a face-corner colour layer ("Col") so one material draws a whole model; the
`glow` material marks unlit parts. Lighting and outlines are done by the game's toon shader,
so nothing is baked into the colours.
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
    bpy.context.scene.render.fps = 24


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def rot(x=0.0, y=0.0, z=0.0):
    return Euler((x, y, z)).to_matrix().to_4x4()


def signed_volume(bm):
    vol = 0.0
    for f in bm.faces:
        co = [l.vert.co for l in f.loops]
        for i in range(1, len(co) - 1):
            vol += co[0].dot(co[i].cross(co[i + 1]))
    return vol / 6


class Piece:
    """Collects coloured primitives, optionally bound to bones, and builds one mesh."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new("Col")
        self.deform = self.bm.verts.layers.deform.verify()
        self.groups = []

    def _group(self, bone):
        if bone not in self.groups:
            self.groups.append(bone)
        return self.groups.index(bone)

    def add(self, tmp, color, matrix=None, bone=None, glow=False, smooth=True, mirror_x=False, fix=True):
        if matrix is not None:
            tmp.transform(matrix)
        if mirror_x:
            tmp.transform(Matrix.Scale(-1, 4, Vector((1, 0, 0))))
            for f in tmp.faces:
                f.normal_flip()
        if fix and signed_volume(tmp) < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        c = (*rgb(color), 1.0)
        g = self._group(bone) if bone else None
        vmap = {}
        for v in tmp.verts:
            nv = self.bm.verts.new(v.co)
            if g is not None:
                nv[self.deform][g] = 1.0
            vmap[v] = nv
        for f in tmp.faces:
            try:
                nf = self.bm.faces.new([vmap[l.vert] for l in f.loops])
            except ValueError:
                continue
            nf.smooth = smooth
            nf.material_index = 1 if glow else 0
            for loop in nf.loops:
                loop[self.col] = c
        tmp.free()

    # ---- primitives (Blender axes) ----
    def ball(self, centre, size, color, seg=12, rings=8, r=None, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1)
        bmesh.ops.scale(tmp, vec=size if isinstance(size, (tuple, list)) else (size,) * 3, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def dome(self, centre, size, color, seg=14, rings=8, cut=0.0, r=None, **kw):
        """Upper part of a sphere, from height `cut` (in unit-sphere space) up."""
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1)
        bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v.co.z < cut - 1e-4], context="VERTS")
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        self.add(tmp, color, Matrix.Translation(centre) @ (r if r is not None else Matrix()), fix=False, **kw)

    def tube(self, a, b, r1, color, r2=None, sides=10, cap=True, **kw):
        a, b = Vector(a), Vector(b)
        d = b - a
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=cap, segments=sides, radius1=r1,
                              radius2=r1 if r2 is None else r2, depth=d.length)
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        self.add(tmp, color, m, **kw)

    def box(self, centre, size, color, bevel=0.0, r=None, smooth=False, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=2, affect="EDGES", profile=0.5)
        self.add(tmp, color, Matrix.Translation(centre) @ (r if r is not None else Matrix()), smooth=smooth, **kw)

    def torus(self, centre, radius, thick, color, seg=16, sides=6, arc=TAU, r=None, **kw):
        tmp = bmesh.new()
        n = seg if arc >= TAU - 1e-6 else seg + 1
        grid = []
        for i in range(n):
            a = arc * i / seg
            row = []
            for j in range(sides):
                b = TAU * j / sides
                rr = radius + math.cos(b) * thick
                row.append(tmp.verts.new((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * thick)))
            grid.append(row)
        for i in range(seg):
            p, q = grid[i], grid[(i + 1) % n]
            for j in range(sides):
                tmp.faces.new((p[j], q[j], q[(j + 1) % sides], p[(j + 1) % sides]))
        self.add(tmp, color, Matrix.Translation(centre) @ (r if r is not None else Matrix()), **kw)

    def blade(self, base, tip, width, color, thick=0.02, curve=0.0, segs=5, **kw):
        """A tapered, slightly curved flat strip (leaves, blades, feathers, tentacles)."""
        base, tip = Vector(base), Vector(tip)
        d = tip - base
        side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-6:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(d).normalized()
        tmp = bmesh.new()
        rows = []
        for i in range(segs + 1):
            t = i / segs
            w = width * math.sin(math.pi * min(0.999, t * 0.85 + 0.15)) * (1 - t * 0.6)
            c = base + d * t + up * (curve * math.sin(math.pi * t) - curve * t * t)
            rows.append([tmp.verts.new(c - side * w + up * thick), tmp.verts.new(c + side * w + up * thick),
                         tmp.verts.new(c + side * w - up * thick), tmp.verts.new(c - side * w - up * thick)])
        for i in range(segs):
            p, q = rows[i], rows[i + 1]
            for j in range(4):
                tmp.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
        tmp.faces.new(rows[0][::-1])
        tmp.faces.new(rows[-1])
        self.add(tmp, color, None, **kw)

    # ---- output ----
    def build(self, parent=None):
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(material(False))
        mesh.materials.append(material(True))
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for g in self.groups:
            obj.vertex_groups.new(name=g)
        if parent is not None:
            obj.parent = parent
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = parent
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
    m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    if glow:
        m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
    return m


def armature(name, bones):
    """bones: list of (name, head, tail, parent). Returns the armature object."""
    data = bpy.data.armatures.new(name + "_rig")
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, head, tail, parent in bones:
        eb = data.edit_bones.new(bname)
        eb.head, eb.tail = Vector(head), Vector(tail)
        eb.roll = 0
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in obj.pose.bones:
        pb.rotation_mode = "XYZ"
    return obj


def action(rig, name, length, keys, loc=None):
    """keys: {bone: [(frame, (rx, ry, rz)), ...]}, loc: {bone: [(frame, (x, y, z)), ...]}.
    Every bone not listed is keyed at rest, so clips never leak poses into each other."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for pb in rig.pose.bones:
        seq = keys.get(pb.name) or [(0, (0, 0, 0)), (length, (0, 0, 0))]
        for f, r in seq:
            pb.rotation_euler = r
            pb.keyframe_insert("rotation_euler", frame=f)
        lseq = (loc or {}).get(pb.name) or [(0, (0, 0, 0)), (length, (0, 0, 0))]
        for f, p in lseq:
            pb.location = p
            pb.keyframe_insert("location", frame=f)
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
    return act


def export(name, animations=False):
    out = out_dir()
    os.makedirs(out, exist_ok=True)
    kw = dict(filepath=os.path.join(out, name), export_format="GLB", export_yup=True, export_apply=not animations,
              export_animations=animations, export_skins=animations, export_morph=False)
    if animations:
        kw.update(export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_step=2,
                  export_optimize_animation_size=True)
    bpy.ops.export_scene.gltf(**kw)
