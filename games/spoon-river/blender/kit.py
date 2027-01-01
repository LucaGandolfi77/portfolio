"""High-poly to low-poly toolkit for Spoon River.

Every model is a function that is run twice: once with `m.hi` true (dense sculpt, carved relief, masonry
courses, feathers) and once with it false (the light mesh the game draws). Both share one shape, so the
relief of the first can be baked in Cycles onto the second as colour, normal and occlusion/roughness/metal
maps that all models of a library share (one atlas, one material, few draw calls).

Blender is Z-up, models face -Y, units are metres.
"""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from common import TAU, out_dir, rgb, signed_volume


# --- small maths -----------------------------------------------------------

def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def gauss(x, c, w):
    return math.exp(-((x - c) / w) ** 2)


def lerp(a, b, t):
    return a + (b - a) * t


def catmull(rows, t):
    """Interpolates rows of numbers at t in 0..1 (uniform Catmull-Rom)."""
    n = len(rows) - 1
    f = clamp(t) * n
    i = min(int(f), n - 1)
    u = f - i
    p0, p1, p2, p3 = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(n, i + 2)]
    return [0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
            for a, b, c, d in zip(p0, p1, p2, p3)]


# --- modelling -------------------------------------------------------------

EXTRA = ("glow", "foliage", "bark")          # parts that keep their own material in the game

# Cells of the foliage atlas in quarters of its side: column, row from the bottom, width, height.
# build_textures.py paints them, the trees here and the grass in atmosphere.js use them.
CELLS = {
    "oak_a": (0, 3, 1, 1), "oak_b": (1, 3, 1, 1), "green": (2, 3, 1, 1), "willow": (3, 2, 1, 2),
    "pine": (0, 2, 1, 1), "pine_tip": (1, 2, 1, 1), "cypress": (2, 2, 1, 1),
    "grass_a": (0, 1, 1, 1), "grass_b": (1, 1, 1, 1), "grass_c": (2, 1, 1, 1), "goldenrod": (3, 1, 1, 1),
    "aster": (0, 0, 1, 1), "weed": (1, 0, 1, 1), "bloom": (2, 0, 1, 1), "ivy": (3, 0, 1, 1),
}


def cell(name, pad=0.006):
    c, r, w, h = CELLS[name]
    return c / 4 + pad, r / 4 + pad, (c + w) / 4 - pad, (r + h) / 4 - pad


class Model:
    """One monument or prop. Atlas parts go to `bm`, the others to one bmesh per extra material."""

    def __init__(self, name, hi):
        self.name, self.hi = name, hi
        self.parts = {}
        self.slots = []
        self.rnd = random.Random(name)
        self.density = 1.0                    # relative texel density of what is added next
        self.tf = Matrix()

    def n(self, lo, hi):
        return hi if self.hi else lo

    def _bm(self, key):
        if key not in self.parts:
            bm = bmesh.new()
            self.parts[key] = (bm, bm.loops.layers.color.new("Col"), bm.loops.layers.uv.new("UVMap"),
                               bm.faces.layers.float.new("dens"), bm.verts.layers.float_vector.new("nrm"))
        return self.parts[key]

    def add(self, tmp, color, mat="marble", r=None, at=None, smooth_=True, fix=True):
        if r is not None or at is not None:
            tmp.transform((Matrix.Translation(at) if at is not None else Matrix()) @ (r if r is not None else Matrix()))
        if fix and signed_volume(tmp) < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        tmp.transform(self.tf)
        key = mat if mat in EXTRA else "atlas"
        if self.hi and key != "atlas":
            tmp.free()
            return
        bm, col, _, dens, _ = self._bm(key)
        if mat not in self.slots:
            self.slots.append(mat)
        slot = self.slots.index(mat)
        vmap = [bm.verts.new(v.co) for v in tmp.verts]
        tmp.verts.index_update()
        c = None if callable(color) else (*rgb(color), 1.0)
        for f in tmp.faces:
            try:
                nf = bm.faces.new([vmap[v.index] for v in f.verts])
            except ValueError:
                continue
            nf.smooth = smooth_
            nf.material_index = slot
            nf[dens] = self.density
            for loop in nf.loops:
                loop[col] = c or (*color(loop.vert.co), 1.0)
        tmp.free()

    # solids ------------------------------------------------------------------

    def box(self, c, size, color, mat="marble", bevel=0.012, r=None):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=min(bevel, min(size) * 0.45), segments=self.n(1, 3), affect="EDGES", profile=0.5)
        self.add(tmp, color, mat, r, c)

    def prism(self, c, hx, hy, profile, color, mat="marble", corner=0.02, r=None, cap=True):
        """A moulded block: rounded rectangles stacked along (outset, z). Plinths, cornices and dies in one skin."""
        k = self.n(1, 4)
        tmp = bmesh.new()
        rows = []
        for out, z in profile:
            row = []
            x, y = hx + out, hy + out
            q = min(corner, x * 0.9, y * 0.9)
            for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
                for i in range(k + 1):
                    a = (a0 + i / k) * math.pi / 2
                    row.append(tmp.verts.new((sx * (x - q) + math.cos(a) * q, sy * (y - q) + math.sin(a) * q, z)))
            rows.append(row)
        self._skin(tmp, rows, True, cap, cap)
        self.add(tmp, color, mat, r, c)

    def lathe(self, c, profile, color, mat="marble", sides=(14, 64), r=None, curve=0, wave=None, cap=True, arc=None):
        """Revolves (radius, z). curve > 0 smooths the profile with that many steps; wave(a, t, r) -> radius factor."""
        prof = [(max(0.0004, a), b) for a, b in profile]
        if curve:
            steps = self.n(curve, curve * 3)
            prof = [catmull(prof, i / steps) for i in range(steps + 1)]
            prof = [(max(0.0004, a), b) for a, b in prof]
        ns = self.n(*sides)
        tmp = bmesh.new()
        rows = []
        for i, (rad, z) in enumerate(prof):
            t = i / (len(prof) - 1)
            rows.append([tmp.verts.new((math.cos(TAU * j / ns) * rad * (wave(TAU * j / ns, t, z) if wave else 1),
                                        math.sin(TAU * j / ns) * rad * (wave(TAU * j / ns, t, z) if wave else 1), z)) for j in range(ns)])
        self._skin(tmp, rows, True, cap, cap)
        # the solid it encloses tells inside from outside, also for bowls and tubes that are left open
        if sum((a * a + a * b + b * b) * (w - z) for (a, z), (b, w) in zip(prof, prof[1:])) < -1e-9:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        self.add(tmp, color, mat, r, c, fix=False)

    def slab(self, outline, depth, color, mat="limestone", at=(0, 0, 0), bevel=0.016, r=None):
        """Extrudes an (x, z) outline along Y with bevelled rims."""
        steps = self.n([(1, 1)], [(1, 0.3), (0.6, 0.72), (0.3, 1), ])
        pts = [Vector((x, z)) for x, z in outline]
        n = len(pts)
        area = sum(pts[i].x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * pts[i].y for i in range(n))
        if area < 0:
            pts.reverse()
        norm = []
        for i in range(n):
            d0, d1 = (pts[i] - pts[i - 1]).normalized(), (pts[(i + 1) % n] - pts[i]).normalized()
            m = Vector((d0.y + d1.y, -d0.x - d1.x))
            m = m.normalized() if m.length > 1e-6 else Vector((d1.y, -d1.x))
            norm.append(m / max(0.45, m.dot(Vector((d1.y, -d1.x)))))
        prof = [(bevel * a, -depth / 2 + bevel * (1 - b)) for a, b in steps]
        prof = prof + [(0, -depth / 2 + bevel), (0, depth / 2 - bevel)] + [(a, -y) for a, y in reversed(prof)]
        tmp = bmesh.new()
        rows = [[tmp.verts.new((p.x - q.x * inset, y, p.y - q.y * inset)) for p, q in zip(pts, norm)] for inset, y in prof]
        self._skin(tmp, rows, True, False, False)
        for row in (rows[0], rows[-1]):
            tmp.faces.new(row)
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
        self.add(tmp, color, mat, r, at)

    def ball(self, c, size, color, mat="marble", seg=(10, 32), rings=(6, 20), r=None, cut=None):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=self.n(*seg), v_segments=self.n(*rings), radius=1.0)
        if cut is not None:
            bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v.co.z < cut - 1e-4], context="VERTS")
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        self.add(tmp, color, mat, r, c, fix=cut is None)

    # surfaces ----------------------------------------------------------------

    def _skin(self, tmp, rows, closed, cap0=False, cap1=False):
        n = len(rows[0])
        for i in range(len(rows) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                try:
                    tmp.faces.new((rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]))
                except ValueError:
                    pass
        if cap0:
            tmp.faces.new(rows[0][::-1])
        if cap1:
            tmp.faces.new(rows[-1])

    def grid(self, fn, nu, nv, color, mat="marble", closed=False, cap0=False, cap1=False, r=None, at=None, look=None):
        """fn(u, v) -> point, u along rows (wraps when closed), v across. nu, nv are (light, sculpt) counts.
        An open sheet says where its front looks; a closed one turns outwards by itself."""
        nu, nv = self.n(*nu), self.n(*nv)
        tmp = bmesh.new()
        rows = [[tmp.verts.new(fn(j / (nu if closed else nu - 1), i / (nv - 1))) for j in range(nu)] for i in range(nv)]
        self._skin(tmp, rows, closed, cap0, cap1)
        if look is not None:
            inwards = sum((f.normal * f.calc_area() for f in self._normals(tmp)), Vector()).dot(Vector(look)) < 0
        else:
            tree = BVHTree.FromBMesh(tmp)
            faces = self._normals(tmp)
            faces = faces[::max(1, len(faces) // 150)]
            free = lambda s: sum(tree.ray_cast(f.calc_center_median() + f.normal * s * 1e-4, f.normal * s, 50)[0] is None for f in faces)
            inwards = free(1) < free(-1)
        if inwards:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        self.add(tmp, color, mat, r, at, fix=False)

    @staticmethod
    def _normals(tmp):
        tmp.normal_update()
        tmp.faces.ensure_lookup_table()
        return list(tmp.faces)

    def sweep(self, path, radius, color, mat="marble", sides=(6, 14), steps=(8, 32), flat=1.0, side=None, wave=None, cap=True, straight=False):
        """A tube along a smooth path; flat squashes it across `side`."""
        radius = radius if isinstance(radius, (list, tuple)) else [radius] * len(path)
        ctrl = [(*p, q) for p, q in zip(path, radius)]
        n = len(path) if straight else self.n(*steps) + 1
        pts = ctrl if straight else [catmull(ctrl, i / (n - 1)) for i in range(n)]
        seg = self.n(*sides)
        tmp = bmesh.new()
        rows, prev = [], None
        for i, q in enumerate(pts):
            a, b = Vector(pts[max(0, i - 1)][:3]), Vector(pts[min(n - 1, i + 1)][:3])
            d = (b - a).normalized()
            ref = Vector(side) if side else (prev or (Vector((1, 0, 0)) if abs(d.x) < 0.8 else Vector((0, 1, 0))))
            u = (ref - d * ref.dot(d)).normalized()
            prev = u
            v = d.cross(u)
            rad = max(0.0004, q[3])
            t = i / (n - 1)
            row = []
            for j in range(seg):
                an = TAU * j / seg
                k = rad * (1 + (wave(t, an) if wave else 0))
                row.append(tmp.verts.new(Vector(q[:3]) + u * math.cos(an) * k + v * math.sin(an) * k * flat))
            rows.append(row)
        self._skin(tmp, rows, True, cap, cap)
        self.add(tmp, color, mat, fix=False)

    def rod(self, a, b, r1, color, mat="iron", r2=None, sides=(6, 16)):
        self.sweep([a, b], [r1, r1 if r2 is None else r2], color, mat, sides=sides, straight=True)

    def ring(self, c, radius, thick, color, mat="iron", seg=(20, 64), sides=(5, 12), a0=0.0, a1=TAU, r=None):
        full = a1 - a0 > TAU - 1e-4
        n = self.n(*seg)
        tmp = bmesh.new()
        ns = self.n(*sides)
        rows = []
        for i in range(n if full else n + 1):
            a = a0 + (a1 - a0) * i / n
            rows.append([tmp.verts.new((math.cos(a) * (radius + math.cos(TAU * j / ns) * thick), math.sin(a) * (radius + math.cos(TAU * j / ns) * thick),
                                        math.sin(TAU * j / ns) * thick)) for j in range(ns)])
        if full:
            rows.append(rows[0])
        self._skin(tmp, rows, True, not full, not full)
        self.add(tmp, color, mat, r, c)

    # foliage and bark (light mesh only) ---------------------------------------

    def card(self, c, right, up, cell, tint="ffffff", centre=None, lift=0.35, bend=0.0):
        """A leaf card: centre, half-width and height vectors, atlas cell (u0, v0, u1, v1), and a soft crown normal."""
        if self.hi:
            return
        bm, col, uv, _, nrm = self._bm("foliage")
        if "foliage" not in self.slots:
            self.slots.append("foliage")
        c, right, up = Vector(c), Vector(right), Vector(up)
        face = right.cross(up).normalized()
        u0, v0, u1, v1 = cell
        rows = 2 if not bend else 3
        grid = []
        for i in range(rows):
            t = i / (rows - 1)
            line = []
            for s in (-1, 1):
                p = self.tf @ (c + right * s + up * t + face * bend * math.sin(t * math.pi * 0.5) * up.length)
                v = bm.verts.new(p)
                o = (p - self.tf @ Vector(centre)) if centre is not None else Vector((0, 0, 1))
                o = o.normalized() if o.length > 1e-5 else Vector((0, 0, 1))
                v[nrm] = (o + Vector((0, 0, lift))).normalized()
                line.append((v, (u0 if s < 0 else u1, lerp(v0, v1, t))))
            grid.append(line)
        k = (*rgb(tint), 1.0)
        for i in range(rows - 1):
            quad = [grid[i][0], grid[i][1], grid[i + 1][1], grid[i + 1][0]]
            f = bm.faces.new([q[0] for q in quad])
            f.smooth = True
            f.material_index = self.slots.index("foliage")
            for loop, q in zip(f.loops, quad):
                loop[uv].uv = q[1]
                loop[col] = k

    def limb(self, path, radius, sides=8, steps=6, tint=0.9, tile=1.1, flare=None):
        """A branch with bark that wraps around it at an even density."""
        if self.hi:
            return
        bm, col, uv, _, nrm = self._bm("bark")
        if "bark" not in self.slots:
            self.slots.append("bark")
        ctrl = [(*p, q) for p, q in zip(path, radius)]
        pts = [catmull(ctrl, i / steps) for i in range(steps + 1)]
        rep = max(1, round(TAU * radius[0] / tile * 2)) / 2
        rows, prev, run = [], None, 0.0
        for i, q in enumerate(pts):
            a, b = Vector(pts[max(0, i - 1)][:3]), Vector(pts[min(steps, i + 1)][:3])
            d = (b - a).normalized()
            ref = prev or (Vector((1, 0, 0)) if abs(d.x) < 0.8 else Vector((0, 1, 0)))
            u = (ref - d * ref.dot(d)).normalized()
            prev, v = u, d.cross(u)
            if i:
                run += (Vector(q[:3]) - Vector(pts[i - 1][:3])).length
            row = []
            for j in range(sides + 1):
                an = TAU * j / sides
                o = u * math.cos(an) + v * math.sin(an)
                k = q[3] * (flare(i / steps, an) if flare else 1)
                vert = bm.verts.new(self.tf @ (Vector(q[:3]) + o * k)) if j < sides else row[0][0]
                if j < sides:
                    vert[nrm] = (self.tf.to_3x3() @ o).normalized()
                row.append((vert, (rep * j / sides, run / tile)))
            rows.append(row)
        for i in range(steps):
            for j in range(sides):
                quad = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]]
                f = bm.faces.new([q[0] for q in quad])
                f.smooth = True
                f.material_index = self.slots.index("bark")
                for loop, q in zip(f.loops, quad):
                    loop[uv].uv = q[1]
                    z = loop.vert.co.z
                    k = tint * (0.62 + 0.38 * smooth(0.0, 0.7, z))      # earth darkens the foot of the trunk
                    loop[col] = (k, k, k, 1)

    # output --------------------------------------------------------------------

    def objects(self, mats):
        """Returns {part: object}. mats maps a surface name to a material."""
        out = {}
        for key, (bm, *_) in self.parts.items():
            mesh = bpy.data.meshes.new(f"{self.name}_{key}{'_hi' if self.hi else ''}")
            bm.to_mesh(mesh)
            bm.free()
            for s in self.slots:
                mesh.materials.append(mats(s))
            mesh.set_sharp_from_angle(angle=math.radians(38))
            obj = bpy.data.objects.new(mesh.name, mesh)
            bpy.context.scene.collection.objects.link(obj)
            out[key] = obj
        return out


# --- surfaces: what the sculpt is made of ----------------------------------

class Graph:
    """A few words of shader language, so that a surface reads as a recipe."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.nt = mat.node_tree
        self.nt.nodes.clear()
        self.pos = self.node("ShaderNodeNewGeometry").outputs["Position"]
        self.normal = self.node("ShaderNodeNewGeometry").outputs["Normal"]

    def node(self, kind, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, socket)
        elif isinstance(v, str):
            socket.default_value = (*[srgb_lin(c) for c in rgb(v)], 1)
        else:
            socket.default_value = v

    def m(self, op, a, b=0.0, c=0.0, clampit=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clampit)
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    def mul(self, *xs):
        out = xs[0]
        for x in xs[1:]:
            out = self.m("MULTIPLY", out, x)
        return out

    def add(self, *xs):
        out = xs[0]
        for x in xs[1:]:
            out = self.m("ADD", out, x)
        return out

    def ramp(self, x, a, b, lo=0.0, hi=1.0):
        n = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        for s, v in zip(n.inputs, (x, a, b, lo, hi)):
            self.put(s, v)
        return n.outputs[0]

    def scaled(self, x, y, z):
        n = self.node("ShaderNodeVectorMath", operation="MULTIPLY")
        self.put(n.inputs[0], self.pos)
        n.inputs[1].default_value = (x, y, z)
        return n.outputs[0]

    def noise(self, scale, detail=3.0, rough=0.55, vec=None, dist=0.0):
        n = self.node("ShaderNodeTexNoise")
        self.put(n.inputs["Vector"], vec or self.pos)
        for k, v in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", dist)):
            n.inputs[k].default_value = v
        return n.outputs[0]

    def cells(self, scale, feature="F1", vec=None):
        n = self.node("ShaderNodeTexVoronoi", feature=feature)
        self.put(n.inputs["Vector"], vec or self.pos)
        n.inputs["Scale"].default_value = scale
        return n.outputs[0]

    def mix(self, f, a, b, blend="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def gain(self, colour, k):
        n = self.node("ShaderNodeVectorMath", operation="SCALE")
        self.put(n.inputs[0], colour)
        self.put(n.inputs["Scale"], k)
        return n.outputs[0]

    def axis(self, v, i):
        n = self.node("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return n.outputs[i]

    def cavity(self, dist=0.07):
        n = self.node("ShaderNodeAmbientOcclusion", samples=12)
        n.inputs["Distance"].default_value = dist
        return self.m("SUBTRACT", 1.0, n.outputs["AO"])

    def rounded(self, radius):
        n = self.node("ShaderNodeBevel", samples=8)
        n.inputs["Radius"].default_value = radius
        return n.outputs[0]

    def dot(self, a, b):
        n = self.node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs["Value"]


def srgb_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def surface(name):
    """A weathered material. Returns it with the sockets the baker needs: colour, rough/metal and relief."""
    mat = bpy.data.materials.get("hi_" + name)
    if mat:
        return mat
    mat = bpy.data.materials.new("hi_" + name)
    g = Graph(mat)
    base = g.node("ShaderNodeVertexColor", layer_name="Col").outputs[0]
    up = g.axis(g.normal, 2)
    z = g.axis(g.pos, 2)
    big, mid, fine = g.noise(2.3, 4), g.noise(14, 5), g.noise(95, 3)
    metal, height, soft, bump = 0.0, None, 0.010, 0.004

    if name in ("marble", "limestone", "granite", "sandstone", "rock", "plaster"):
        p = {  # tone, veins, speckle, pits, chips, lichen, roughness
            "marble": (0.16, 0.30, 0.05, 0.20, 0.55, 0.45, 0.52),
            "limestone": (0.22, 0.0, 0.14, 0.75, 0.9, 0.9, 0.84),
            "granite": (0.14, 0.0, 0.42, 0.22, 0.45, 0.55, 0.50),
            "sandstone": (0.26, 0.0, 0.16, 0.6, 1.0, 0.7, 0.88),
            "rock": (0.34, 0.0, 0.30, 1.0, 1.3, 1.0, 0.92),
            "plaster": (0.12, 0.0, 0.05, 0.25, 0.4, 0.3, 0.86),
        }[name]
        tone, vein, speck, pit, chip, moss, rough0 = p
        cav = g.cavity(0.07)
        edge = g.m("SUBTRACT", 1.0, g.dot(g.rounded(0.018), g.normal), clampit=True)
        col = g.gain(base, g.ramp(g.add(g.mul(big, 0.6), g.mul(mid, 0.4)), 0.32, 0.68, 1 - tone, 1 + tone * 0.7))
        if vein:
            v = g.m("ABSOLUTE", g.m("SUBTRACT", g.noise(3.2, 6, 0.62, dist=1.6), 0.5))
            col = g.mix(g.mul(g.ramp(v, 0.035, 0.0), vein), col, "77777a")
        if name == "sandstone":      # faint bedding
            col = g.gain(col, g.ramp(g.noise(3.0, 3, vec=g.scaled(0.6, 0.6, 9)), 0.35, 0.65, 0.88, 1.10))
        col = g.gain(col, g.ramp(g.noise(210, 2), 0.36, 0.64, 1 - speck, 1 + speck))
        # rain streaks under ledges, soot in the hollows, lichen on top, moss near the ground
        wall = g.ramp(g.m("ABSOLUTE", up), 0.75, 0.2)
        streak = g.mul(wall, g.ramp(g.noise(1.0, 4, vec=g.scaled(17, 17, 0.9)), 0.50, 0.74))
        col = g.mix(g.mul(streak, 0.42), col, "4c4a44")
        col = g.mix(g.mul(g.ramp(cav, 0.25, 0.85), 0.62), col, "3a362f")
        spots = g.mul(g.ramp(g.noise(7.5, 6, 0.7), 0.56, 0.66), g.ramp(up, -0.5, 0.7, 0.35, 1.0))
        col = g.mix(g.mul(spots, moss * 0.55), col, g.mix(g.ramp(big, 0.45, 0.55), "a3a68c", "7d8a68"))
        rust = g.mul(g.ramp(g.noise(19, 4, 0.6), 0.68, 0.74), g.ramp(up, -0.3, 0.6, 0.3, 1))
        col = g.mix(g.mul(rust, moss * 0.5), col, "b48a3e")
        low = g.mul(g.ramp(z, 0.42, 0.02), g.ramp(g.add(g.mul(mid, 0.8), g.mul(cav, 0.45)), 0.36, 0.62))
        col = g.mix(g.mul(low, min(1, moss * 0.95)), col, g.mix(fine, "3f5226", "6c7b3a"))
        col = g.mix(g.mul(g.ramp(edge, 0.05, 0.22), 0.30), col, g.gain(base, 1.16))
        rough = g.add(g.ramp(mid, 0.3, 0.7, rough0 - 0.07, rough0 + 0.08), g.mul(g.add(spots, low), 0.25))
        chips = g.mul(g.ramp(edge, 0.02, 0.16), g.ramp(g.noise(24, 5, 0.65), 0.50, 0.62))
        pits = g.ramp(g.cells(60), 0.16, 0.02)
        pits = g.mul(pits, g.ramp(g.noise(9, 2), 0.45, 0.62))
        height = g.add(g.mul(chips, -1.5 * chip), g.mul(pits, -1.1 * pit), g.mul(mid, 0.55 * (0.4 + pit)), g.mul(fine, 0.35 * (0.3 + pit)),
                       g.mul(g.add(spots, low), 0.28))
        soft = 0.014
    elif name in ("iron", "brass", "lead"):
        flakes = g.ramp(g.noise(26, 6, 0.7), 0.50, 0.66)
        cav = g.cavity(0.03)
        if name == "iron":
            col = g.mix(g.mul(flakes, 0.55), g.gain(base, g.ramp(mid, 0.3, 0.7, 0.8, 1.25)), "5d3a22")
            metal = g.ramp(flakes, 0, 1, 0.75, 0.25)
            rough = g.ramp(g.add(g.mul(mid, 0.5), g.mul(flakes, 0.5)), 0.2, 0.8, 0.42, 0.78)
        elif name == "brass":
            green = g.mul(g.ramp(g.add(mid, g.mul(cav, 0.6)), 0.50, 0.80), 0.75)
            col = g.mix(green, g.gain(base, g.ramp(big, 0.3, 0.7, 0.85, 1.1)), "4f7a66")
            metal = g.ramp(green, 0, 0.6, 1.0, 0.35)
            rough = g.ramp(green, 0, 0.6, 0.28, 0.7)
        else:
            col = g.gain(base, g.ramp(mid, 0.3, 0.7, 0.8, 1.15))
            metal, rough = 0.5, 0.6
        height = g.add(g.mul(flakes, 0.5), g.mul(fine, 0.5))
        bump, soft = 0.0016, 0.004
    elif name in ("wood", "slate", "leaf", "petal", "wax", "moss", "water", "paper"):
        cav = g.cavity(0.05)
        if name == "wood":
            grain = g.noise(5, 6, 0.7, vec=g.scaled(5, 5, 0.6), dist=0.6)
            col = g.mix(g.mul(g.ramp(cav, 0.2, 0.9), 0.6), g.gain(base, g.ramp(grain, 0.3, 0.7, 0.62, 1.25)), "1f1712")
            rough, height = 0.78, g.mul(grain, 2.0)
        elif name == "slate":
            col = g.gain(base, g.ramp(g.add(g.mul(big, 0.4), g.mul(mid, 0.6)), 0.3, 0.7, 0.68, 1.28))
            col = g.mix(g.mul(g.ramp(g.noise(5, 6, 0.7), 0.56, 0.68), 0.6), col, "74805c")
            rough, height = g.ramp(mid, 0.3, 0.7, 0.5, 0.75), g.mul(mid, 1.2)
        elif name == "water":
            col, rough = g.gain(base, g.ramp(big, 0.3, 0.7, 0.85, 1.15)), 0.07
            height = g.noise(7, 2, vec=g.scaled(1, 1, 1), dist=0.8)
        elif name == "moss":
            col, rough = g.mix(fine, g.gain(base, 0.6), g.gain(base, 1.35)), 0.95
            height = g.add(g.mul(fine, 2.0), g.mul(mid, 2.0))
        else:
            col = g.mix(g.mul(g.ramp(cav, 0.3, 1), 0.5), g.gain(base, g.ramp(mid, 0.3, 0.7, 0.82, 1.15)), g.gain(base, 0.35))
            rough, height = {"wax": 0.45}.get(name, 0.72), g.mul(mid, 0.4)
    elif name in ("cloth", "skin", "hair", "leather", "feather"):
        # people keep their painted colours: these recipes only add the touch of the material
        cav = g.cavity(0.05)
        col = base
        rough = {"cloth": 0.86, "skin": 0.55, "hair": 0.50, "leather": 0.46, "feather": 0.42}[name]
        if name == "cloth":
            thread = g.add(g.noise(300, 2, vec=g.scaled(1, 1, 0.22)), g.noise(300, 2, vec=g.scaled(0.22, 0.22, 1)))
            height, rough = g.add(g.mul(thread, 0.5), g.mul(mid, 2.2)), g.ramp(mid, 0.3, 0.7, 0.78, 0.94)
        elif name == "leather":
            height, rough = g.add(g.mul(g.cells(150), 0.7), g.mul(mid, 0.9)), g.ramp(mid, 0.3, 0.7, 0.34, 0.62)
        elif name == "skin":
            height = g.mul(fine, 0.3)
        elif name == "hair":
            height = g.mul(g.noise(70, 3, vec=g.scaled(1, 1, 0.18)), 1.6)
        else:
            height = g.mul(g.noise(60, 2, vec=g.scaled(1, 0.25, 0.4)), 1.0)
        bump, soft = 0.0022, 0.003
    else:
        raise ValueError(f"unknown surface {name}")

    bn = g.node("ShaderNodeBump")
    bn.inputs["Strength"].default_value = 1.0
    bn.inputs["Distance"].default_value = bump
    g.put(bn.inputs["Height"], height)
    g.put(bn.inputs["Normal"], g.rounded(soft))
    bsdf = g.node("ShaderNodeBsdfDiffuse")
    g.put(bsdf.inputs["Normal"], bn.outputs[0])
    emit = g.node("ShaderNodeEmission")
    out = g.node("ShaderNodeOutputMaterial")
    pack = g.node("ShaderNodeCombineXYZ")
    g.put(pack.inputs[0], rough)
    g.put(pack.inputs[1], metal)
    pack.inputs[2].default_value = 1.0        # marks the texels a ray has reached
    taps = {"color": col, "pack": pack.outputs[0]}
    for k, sock in taps.items():
        r = g.node("NodeReroute", name="tap_" + k)
        if isinstance(sock, bpy.types.NodeSocket):
            g.nt.links.new(sock, r.inputs[0])
    emit.name, bsdf.name, out.name = "tap_emit", "tap_bsdf", "tap_out"
    return mat


def aim(mode):
    """Points every sculpt material at what is being baked: 'color', 'pack' or 'relief'."""
    for mat in bpy.data.materials:
        if not mat.name.startswith("hi_"):
            continue
        nt = mat.node_tree
        out = nt.nodes["tap_out"].inputs[0]
        if mode == "relief":
            nt.links.new(nt.nodes["tap_bsdf"].outputs[0], out)
        else:
            nt.links.new(nt.nodes["tap_" + mode].outputs[0], nt.nodes["tap_emit"].inputs[0])
            nt.links.new(nt.nodes["tap_emit"].outputs[0], out)


# --- baking -----------------------------------------------------------------

def cycles(samples=1):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.cycles.use_adaptive_sampling = False
    if not s.world:
        s.world = bpy.data.worlds.new("w")
    return s


def canvas(name, size):
    img = bpy.data.images.new(name, size, size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.generated_color = (0, 0, 0, 0)
    return img


def pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, "f4")
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def bake(lo, hi, img, kind, samples=1, cage=0.02, reach=0.06):
    """One Cycles bake of the sculpt(s) `hi` onto `lo` (or of `lo` onto itself when hi is None)."""
    cycles(samples)
    for m in {m for m in lo.data.materials if m}:
        nt = m.node_tree
        n = nt.nodes.get("target") or nt.nodes.new("ShaderNodeTexImage")
        n.name = "target"
        n.image = img
        nt.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    for o in hi or []:
        o.select_set(True)
    lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    kw = dict(type=kind, margin=0, use_clear=False)
    if hi:
        kw.update(use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=reach)
    bpy.ops.object.bake(**kw)


def half(a):
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4


def spread(a, mask, steps=24):
    """Bleeds colours past the edge of every UV island, so mipmaps never pick up the background."""
    a, mask = a.copy(), mask.copy()
    for _ in range(steps):
        acc, w = np.zeros_like(a), np.zeros(mask.shape, "f4")
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            mm = np.roll(mask, d, ax)
            acc += np.roll(a, d, ax) * mm[..., None]
            w += mm
        new = ~mask & (w > 0)
        a[new] = acc[new] / w[new][:, None]
        mask |= new
    a[~mask] = a[mask].mean(0) if mask.any() else 0
    return a


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def save_webp(name, rgb_, quality=90):
    """Writes an H x W x 3 array of display values (first row at the bottom) into textures/."""
    h, w = rgb_.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = "sRGB"
    buf = np.ones((h, w, 4), "f4")
    buf[..., :3] = np.clip(rgb_, 0, 1)
    img.pixels.foreach_set(buf.ravel())
    folder = os.path.normpath(os.path.join(out_dir(), "..", "textures"))
    os.makedirs(folder, exist_ok=True)
    img.filepath_raw = os.path.join(folder, name + ".webp")
    img.file_format = "WEBP"
    img.save(quality=quality)
    print(f"TEXTURE {name} {w}x{h} {os.path.getsize(img.filepath_raw) // 1024} KB")
    bpy.data.images.remove(img)


def unwrap(objs, margin=0.0016):
    """One shared atlas: seams by angle, even texel density, then packed together."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.3)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in objs:                         # finer texels where the eye goes: faces, wings, reliefs
        me = o.data
        dens = me.attributes.get("dens")
        if not dens:
            continue
        uv = me.uv_layers["UVMap"].uv
        for p in me.polygons:
            k = dens.data[p.index].value
            if k != 1:
                for li in p.loop_indices:
                    uv[li].vector = uv[li].vector * k
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=margin, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


def drop_hidden(obj, tree, ground=True):
    """Deletes faces nobody can ever see: undersides, and whatever is buried inside another part."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    rnd = random.Random(4)
    dirs = []
    while len(dirs) < 40:
        v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
        if 0.1 < v.length < 1:
            dirs.append(v.normalized())
    dead = []
    for f in bm.faces:
        c = f.calc_center_median()
        rim = [v.co for v in f.verts]
        rim += [(a + b) / 2 for a, b in zip(rim, rim[1:] + rim[:1])]
        spots = [c] + [c.lerp(v, k) for k in (0.9, 0.985) for v in rim]      # a step may show only its edge
        seen = False
        for s in spots:
            o = s + f.normal * 0.003
            if ground and o.z < 0.004:
                continue
            for d in dirs:
                d = d if d.dot(f.normal) > 0 else -d
                if ground and d.z < 0:          # the ray must leave before it meets the earth
                    reach = o.z / -d.z
                    if reach < 6:
                        hit = True
                        continue
                hit = tree.ray_cast(o, d, 60)[0]
                if hit is None:
                    seen = True
                    break
            if seen:
                break
        if not seen:
            dead.append(f)
    n = len(bm.faces)
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    return len(dead), n


def flatten(obj):
    """Large faces keep their own normal and the bevels take the bend, so that little is left to the map."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("w", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    mod.weight = 100
    bpy.ops.object.modifier_apply(modifier="w")


def game_material(name, vertex_colour):
    """The plain named material the GLB carries; the game dresses it (see src/render/assets.js)."""
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        if vertex_colour:
            attr = m.node_tree.nodes.new("ShaderNodeVertexColor")
            attr.layer_name = "Col"
            m.node_tree.links.new(attr.outputs[0], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def finish(name, parts, atlas, far=None):
    """Joins the parts of one model and gives every corner its final normal."""
    order = [parts[k] for k in ("atlas", *EXTRA) if k in parts]
    for key, o in ((k, parts[k]) for k in ("atlas", *EXTRA) if k in parts):
        mat = game_material(atlas if key == "atlas" else key, key != "atlas")
        o.data.materials.clear()
        o.data.materials.append(mat)
        o.data.polygons.foreach_set("material_index", [0] * len(o.data.polygons))
    bpy.ops.object.select_all(action="DESELECT")
    for o in order:
        o.select_set(True)
    bpy.context.view_layer.objects.active = order[0]
    if len(order) > 1:
        bpy.ops.object.join()
    obj = order[0]
    me = obj.data
    obj.name = me.name = name
    corner = np.empty(len(me.loops) * 3, "f4")
    me.corner_normals.foreach_get("vector", corner)
    corner = corner.reshape(-1, 3)
    vert = np.empty(len(me.loops), "i4")
    me.loops.foreach_get("vertex_index", vert)
    nrm = np.empty(len(me.vertices) * 3, "f4")
    me.attributes["nrm"].data.foreach_get("vector", nrm)
    nrm = nrm.reshape(-1, 3)[vert]
    own = np.linalg.norm(nrm, axis=1) > 0.5
    corner[own] = nrm[own]
    me.normals_split_custom_set([tuple(c) for c in corner])
    for a in ("nrm", "dens"):
        if a in me.attributes:
            me.attributes.remove(me.attributes[a])
    print(f"MODEL {name:22s} {tris(obj):6d} tris")
    return obj


def far_copy(obj, ratio):
    """A distant stand-in that keeps the same atlas."""
    o = obj.copy()
    o.data = obj.data.copy()
    o.name = o.data.name = obj.name + "__far"
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    mod = o.modifiers.new("d", "DECIMATE")
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier="d")
    print(f"MODEL {o.name:22s} {tris(o):6d} tris")
    return o


def library(models, atlas, size, ao=0.5, far=None):
    """models: {name: function}. Builds, unwraps, bakes and returns the finished objects."""
    lows, highs = {}, {}
    for name, fn in models.items():
        hi = Model(name, True)
        fn(hi)
        highs[name] = hi.objects(surface).get("atlas")
        lo = Model(name, False)
        fn(lo)
        blank = lambda s: game_material("blank_" + s, False)
        lows[name] = lo.objects(blank)
    for name, parts in lows.items():
        if "atlas" in parts:
            bm = bmesh.new()
            bm.from_mesh(parts["atlas"].data)
            tree = BVHTree.FromBMesh(bm)
            bm.free()
            gone, total = drop_hidden(parts["atlas"], tree)
            print(f"SCULPT {name:20s} {tris(highs[name]):7d} tris -> {tris(parts['atlas']):5d} (hidden faces dropped: {gone}/{total})")
            flatten(parts["atlas"])
    base = {n: p["atlas"] for n, p in lows.items() if "atlas" in p}
    unwrap(list(base.values()))

    earth = bpy.data.meshes.new("earth")
    earth.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    earth = bpy.data.objects.new("earth", earth)
    bpy.context.scene.collection.objects.link(earth)
    work = size * 2
    maps = {k: canvas(f"{atlas}_{k}", work if k != "ao" else size) for k in ("color", "pack", "relief", "ao")}
    bpy.context.scene.world = bpy.context.scene.world or bpy.data.worlds.new("w")
    for o in [*base.values(), *[h for h in highs.values() if h]]:
        o.hide_render = True
    for parts in lows.values():
        for o in parts.values():
            o.hide_render = True
    for name, lo in base.items():
        hi = highs[name]
        lo.hide_render = hi.hide_render = False
        span = max(lo.dimensions)
        cage = 0.018 + 0.006 * span
        bpy.context.scene.world.light_settings.distance = ao * max(1.0, span / 2.5)
        for mode, kind, img, smp in (("color", "EMIT", "color", 2), ("pack", "EMIT", "pack", 1), ("relief", "NORMAL", "relief", 2), ("relief", "AO", "ao", 96)):
            aim(mode)
            bake(lo, [hi], maps[img], kind, smp, cage, cage * 2.6)
        lo.hide_render = hi.hide_render = True
        print("BAKED", name, flush=True)

    raw = {k: pixels(v) for k, v in maps.items()}
    hit = raw["pack"][..., 2] > 0.5
    full = spread(raw["color"][..., :3], hit, 6)
    cover = half(hit.astype("f4")) > 0.3
    color = spread(half(full), cover)
    relief = spread(half(spread(raw["relief"][..., :3], hit, 6)), cover)
    pack = spread(half(spread(raw["pack"][..., :3], hit, 6)), cover)
    aom = spread(raw["ao"][..., :3], cover)
    vec = relief * 2 - 1
    vec /= np.maximum(np.linalg.norm(vec, axis=-1, keepdims=True), 1e-4)
    back = (raw["relief"][..., 2] < 0.42) & hit
    print(f"ATLAS {atlas}: {back.sum() / hit.sum() * 100:.1f}% of the relief looks away;", f"{cover.mean() * 100:.0f}% of the texels used")
    save_webp(f"{atlas}_color", to_srgb(color), 86)
    save_webp(f"{atlas}_normal", vec * 0.5 + 0.5, 90)
    save_webp(f"{atlas}_orm", half(np.stack([aom[..., 0], pack[..., 0], pack[..., 1]], -1)), 84)

    for h in highs.values():
        if h:
            bpy.data.objects.remove(h)
    bpy.data.objects.remove(earth)
    done = []
    for name, parts in lows.items():
        obj = finish(name, parts, atlas)
        done.append(obj)
        if far and name in far:
            done.append(far_copy(obj, far[name]))
    for o in done:
        o.hide_render = False
    return done


def finish_person(obj, name, size, keep=1.0):
    """Bakes a character onto itself: the relief of cloth, leather, skin and hair, its occlusion, roughness and
    metal. Colours stay on the vertices, so the maps hold no light and may be small. keep < 1 first drops the
    triangles that flat cloth does not need."""
    from common import MAT_INDEX
    if keep < 1:
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        mod = obj.modifiers.new("light", "DECIMATE")
        mod.ratio = keep
        bpy.ops.object.modifier_move_to_index(modifier="light", index=0)
        bpy.ops.object.modifier_apply(modifier="light")
    me = obj.data
    names = list(MAT_INDEX)
    glow = names.index("glow")
    dens = me.attributes.new("dens", "FLOAT", "FACE")
    for p in me.polygons:
        dens.data[p.index].value = {"skin": 1.5, "hair": 1.1, "glow": 0.05}.get(names[p.material_index], 1.0)
    unwrap([obj], margin=0.003)
    look = {"stone": "cloth", "metal": "brass", "glow": "wax"}
    for i, n in enumerate(names):
        me.materials[i] = surface(look.get(n, n))
    hide = obj.modifiers.get("Armature")
    hide.show_render = hide.show_viewport = False
    work = size * 2
    maps = {k: canvas(f"{name}_{k}", work if k != "ao" else size) for k in ("pack", "relief", "ao")}
    world = bpy.context.scene.world or bpy.data.worlds.new("w")
    bpy.context.scene.world = world
    world.light_settings.distance = 0.06
    for mode, kind, img, smp in (("pack", "EMIT", "pack", 1), ("relief", "NORMAL", "relief", 1), ("relief", "AO", "ao", 64)):
        aim(mode)
        bake(obj, None, maps[img], kind, smp)
    raw = {k: pixels(v) for k, v in maps.items()}
    hit = raw["pack"][..., 2] > 0.5
    cover = half(hit.astype("f4")) > 0.3
    vec = spread(half(spread(raw["relief"][..., :3], hit, 6)), cover) * 2 - 1
    vec /= np.maximum(np.linalg.norm(vec, axis=-1, keepdims=True), 1e-4)
    pack = spread(half(spread(raw["pack"][..., :3], hit, 6)), cover)
    ao = spread(raw["ao"][..., :3], cover)
    save_webp(f"{name}_normal", vec * 0.5 + 0.5, 82)
    save_webp(f"{name}_orm", half(np.stack([ao[..., 0], pack[..., 0], pack[..., 1]], -1)), 82)
    hide.show_render = hide.show_viewport = True
    slots = np.array([int(p.material_index == glow) for p in me.polygons], "i4")
    me.materials.clear()
    me.materials.append(game_material(name, True))
    me.materials.append(game_material("glow", True))
    me.polygons.foreach_set("material_index", slots)
    me.attributes.remove(me.attributes["dens"])
    print(f"PERSON {name:10s} {len(me.vertices)} verts, {tris(obj)} tris, {cover.mean() * 100:.0f}% of the texels used")
