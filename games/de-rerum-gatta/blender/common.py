"""Shared Blender 5.3 helpers for De Rerum Gatta — Il Giardino che Respira.

Blender is Z-up and characters face -Y; glTF export converts to Three.js Y-up facing +Z.
The face-corner colour layer ("Col") carries the whole palette across six clean PBR
materials (fur, cloth, plant, wood, stone, glow), so every model stays texture-free.
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau

MAT_INDEX = {
    "fur": 0,
    "cloth": 1,
    "plant": 2,
    "wood": 3,
    "stone": 4,
    "glow": 5,
    "water": 6,
}


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]


def rot(x=0.0, y=0.0, z=0.0):
    return Euler((x, y, z)).to_matrix().to_4x4()


def scale_m(sx=1.0, sy=1.0, sz=1.0):
    return Matrix.Diagonal((sx, sy, sz, 1.0))


def signed_volume(bm):
    vol = 0.0
    for f in bm.faces:
        co = [l.vert.co for l in f.loops]
        for i in range(1, len(co) - 1):
            vol += co[0].dot(co[i].cross(co[i + 1]))
    return vol / 6.0


def ensure_materials():
    specs = {
        "fur": dict(roughness=0.92, metallic=0.0, emit=0.0),
        "cloth": dict(roughness=0.88, metallic=0.0, emit=0.0),
        "plant": dict(roughness=0.78, metallic=0.0, emit=0.0),
        "wood": dict(roughness=0.84, metallic=0.0, emit=0.0),
        "stone": dict(roughness=0.95, metallic=0.0, emit=0.0),
        "glow": dict(roughness=0.28, metallic=0.0, emit=1.7),
        "water": dict(roughness=0.16, metallic=0.05, emit=0.0),
    }
    mats = []
    for name in ("fur", "cloth", "plant", "wood", "stone", "glow", "water"):
        m = bpy.data.materials.get(name)
        if not m:
            m = bpy.data.materials.new(name)
            m.use_nodes = True
            nodes = m.node_tree.nodes
            attr = nodes.new("ShaderNodeVertexColor")
            attr.layer_name = "Col"
            bsdf = nodes["Principled BSDF"]
            spec = specs[name]
            bsdf.inputs["Roughness"].default_value = spec["roughness"]
            bsdf.inputs["Metallic"].default_value = spec["metallic"]
            m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
            if spec["emit"] > 0:
                m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = spec["emit"]
        mats.append(m)
    return mats


class Piece:
    """Collects sculpted vertex-colored primitives, optionally weighted to armature bones."""

    def __init__(self, name, default_mat="stone"):
        self.name = name
        self.default_mat = default_mat
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new("Col")
        self.deform = self.bm.verts.layers.deform.verify()
        self.groups = []

    def _group(self, bone):
        if bone not in self.groups:
            self.groups.append(bone)
        return self.groups.index(bone)

    def add(self, tmp, color, matrix=None, bone=None, mat=None, glow=False,
            smooth=True, mirror_x=False, fix=True):
        if matrix is not None:
            tmp.transform(matrix)
        if mirror_x:
            tmp.transform(Matrix.Scale(-1, 4, Vector((1, 0, 0))))
            for f in tmp.faces:
                f.normal_flip()
        if fix and signed_volume(tmp) < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        c = (*rgb(color), 1.0)
        mkey = "glow" if glow else (mat or self.default_mat)
        mi = MAT_INDEX.get(mkey, 0)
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
            nf.material_index = mi
            for loop in nf.loops:
                loop[self.col] = c
        tmp.free()

    def ball(self, centre, size, color, seg=12, rings=8, r=None, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def dome(self, centre, size, color, seg=14, rings=8, cut=0.0, r=None, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
        bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v.co.z < cut - 1e-4], context="VERTS")
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, fix=False, **kw)

    def tube(self, a, b, r1, color, r2=None, sides=10, cap=True, **kw):
        a, b = Vector(a), Vector(b)
        d = b - a
        if d.length < 1e-6:
            return
        tmp = bmesh.new()
        bmesh.ops.create_cone(
            tmp,
            cap_ends=cap,
            segments=sides,
            radius1=r1,
            radius2=r1 if r2 is None else r2,
            depth=d.length,
        )
        m = Matrix.Translation((a + b) * 0.5) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        self.add(tmp, color, m, **kw)

    def box(self, centre, size, color, bevel=0.0, r=None, smooth=False, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=2, affect="EDGES", profile=0.5)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, smooth=smooth, **kw)

    def arch_slab(self, centre, width, depth, height, color, arch_h=0.28, segs=12, **kw):
        """Classic rounded-top cemetery headstone slab aligned with X=width, Y=depth, Z=height."""
        cx, cy, cz = centre
        hw = width * 0.5
        hd = depth * 0.5
        body_h = max(0.05, height - arch_h)
        profile = [(-hw, 0.0), (hw, 0.0)]
        for i in range(segs + 1):
            a = math.pi * (i / segs)
            profile.append((math.cos(a) * hw, body_h + math.sin(a) * arch_h))
        tmp = bmesh.new()
        front = [tmp.verts.new((cx + x, cy - hd, cz + z)) for x, z in profile]
        back = [tmp.verts.new((cx + x, cy + hd, cz + z)) for x, z in profile]
        n = len(profile)
        tmp.faces.new(front)
        tmp.faces.new(list(reversed(back)))
        for i in range(n):
            j = (i + 1) % n
            tmp.faces.new((front[i], back[i], back[j], front[j]))
        self.add(tmp, color, smooth=False, **kw)

    def gothic_slab(self, centre, width, depth, height, color, point_h=0.45, segs=6, **kw):
        """Pointed Gothic Revival headstone slab."""
        cx, cy, cz = centre
        hw = width * 0.5
        hd = depth * 0.5
        body_h = max(0.05, height - point_h)
        profile = [(-hw, 0.0), (hw, 0.0)]
        # Right gothic curve
        for i in range(segs + 1):
            t = i / segs
            x = hw * (1.0 - t * t)
            z = body_h + point_h * math.sin(t * math.pi * 0.5)
            profile.append((x, z))
        # Left gothic curve
        for i in range(1, segs + 1):
            t = i / segs
            x = -hw * (t * (2.0 - t))
            z = body_h + point_h * math.cos(t * math.pi * 0.5)
            profile.append((x, z))
        tmp = bmesh.new()
        front = [tmp.verts.new((cx + x, cy - hd, cz + z)) for x, z in profile]
        back = [tmp.verts.new((cx + x, cy + hd, cz + z)) for x, z in profile]
        n = len(profile)
        tmp.faces.new(front)
        tmp.faces.new(list(reversed(back)))
        for i in range(n):
            j = (i + 1) % n
            tmp.faces.new((front[i], back[i], back[j], front[j]))
        self.add(tmp, color, smooth=False, **kw)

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
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def blade(self, base, tip, width, color, thick=0.018, curve=0.0, segs=5, **kw):
        base, tip = Vector(base), Vector(tip)
        d = tip - base
        if d.length < 1e-6:
            return
        side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-6:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(d).normalized()
        tmp = bmesh.new()
        rows = []
        for i in range(segs + 1):
            t = i / segs
            w = width * math.sin(math.pi * min(0.999, t * 0.85 + 0.15)) * (1.0 - t * 0.55)
            c = base + d * t + up * (curve * math.sin(math.pi * t) - curve * t * t)
            rows.append([
                tmp.verts.new(c - side * w + up * thick),
                tmp.verts.new(c + side * w + up * thick),
                tmp.verts.new(c + side * w - up * thick),
                tmp.verts.new(c - side * w - up * thick),
            ])
        for i in range(segs):
            p, q = rows[i], rows[i + 1]
            for j in range(4):
                tmp.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
        tmp.faces.new(rows[0][::-1])
        tmp.faces.new(rows[-1])
        self.add(tmp, color, None, **kw)

    def petal(self, centre, size, color, r=None, seg=10, rings=6, **kw):
        """A soft, flattened petal: an ellipsoid tapered at the tip."""
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
        # taper the +Y end into a leaf-like tip
        for v in tmp.verts:
            t = max(0.0, v.co.y)
            v.co.x *= (1.0 - 0.45 * t * t)
            v.co.z *= (1.0 - 0.25 * t * t)
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def star(self, centre, radius, thick, color, points=5, inner=0.42, r=None, **kw):
        """A little extruded star for Kepler's pin and Lorenz's butterfly."""
        tmp = bmesh.new()
        top, bot = [], []
        n = points * 2
        for i in range(n):
            a = (i / n) * TAU + math.pi * 0.5
            rad = radius if i % 2 == 0 else radius * inner
            x, y = math.cos(a) * rad, math.sin(a) * rad
            top.append(tmp.verts.new((x, y, thick * 0.5)))
            bot.append(tmp.verts.new((x, y, -thick * 0.5)))
        ctop = tmp.verts.new((0, 0, thick * 0.5))
        cbot = tmp.verts.new((0, 0, -thick * 0.5))
        for i in range(n):
            j = (i + 1) % n
            tmp.faces.new((ctop, top[i], top[j]))
            tmp.faces.new((cbot, bot[j], bot[i]))
            tmp.faces.new((top[i], bot[i], bot[j], top[j]))
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, smooth=False, **kw)

    def build(self, parent=None):
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in ensure_materials():
            mesh.materials.append(m)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for g in self.groups:
            obj.vertex_groups.new(name=g)
        if parent is not None:
            obj.parent = parent
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = parent
        return obj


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
        eb.roll = 0.0
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in obj.pose.bones:
        pb.rotation_mode = "XYZ"
    return obj


def action(rig, name, length, keys, loc=None, scale=None):
    """Creates a clean Blender Action with every bone keyed so animations never bleed."""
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
        sseq = (scale or {}).get(pb.name) or [(0, (1, 1, 1)), (length, (1, 1, 1))]
        for f, s in sseq:
            pb.scale = s
            pb.keyframe_insert("scale", frame=f)
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    return act


def export(name, animations=False):
    out = out_dir()
    os.makedirs(out, exist_ok=True)
    kw = dict(
        filepath=os.path.join(out, name),
        export_format="GLB",
        export_yup=True,
        export_apply=not animations,
        export_animations=animations,
        export_skins=animations,
        export_morph=False,
    )
    if animations:
        kw.update(
            export_animation_mode="ACTIONS",
            export_force_sampling=True,
            export_frame_step=2,
            export_optimize_animation_size=True,
        )
    bpy.ops.export_scene.gltf(**kw)
