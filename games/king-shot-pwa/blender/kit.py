"""Shared Blender 5.3 headless helpers for KING SHOT.

Blender is Z-up and every model faces -Y; the glTF export turns that into Three.js Y-up facing +Z.

Models carry no colours. The colour attribute "Col" stores, per vertex:
  R  material slot (see SLOTS), G  baked ambient occlusion and shading, B  sway weight for the wind.
The game looks the slot up in the palette of the current theme, so one model serves all four themes.

Every model is built twice from the same code: a light version for the game and, with hi=True, a
dense one with sculpted detail. Cycles bakes the dense one into the light one's normal map.
"""
import json
import math
import os
import struct
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

TAU = math.tau
V = Vector

SLOTS = [
    "skin", "cloth", "cape", "gold", "steel", "leather", "wood", "white",
    "black", "hair", "slime", "slimeDark", "imp", "impDark", "brute", "bruteDark",
    "ogre", "ogreDark", "glow", "ember", "bat", "batWing", "bone", "stone",
    "stoneLight", "stoneDark", "roof", "window", "leafA", "leafB", "bark", "rock",
    "bloom", "ice", "ridgeFar", "ridgeNear", "moon", "moonDark", "oil", "frost",
    "heal", "iron", "tent", "rope", "ground", "groundB", "gem", "arrow",
]
SLOT = {n: i for i, n in enumerate(SLOTS)}


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def R(x=0.0, y=0.0, z=0.0):
    return Euler((math.radians(x), math.radians(y), math.radians(z))).to_matrix().to_4x4()


def S(x, y=None, z=None):
    return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1.0))


def smooth01(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# --- sculpted detail of the dense versions, in model units scaled by `grain` --------------------

def _cracks(p, width):
    d, _ = noise.voronoi(p)
    return 1.0 - smooth01(0.0, width, d[1] - d[0])


def sculpt(slot, p, g):
    """Height offset along the normal at point p for a material slot; g is the detail size."""
    q = p / g
    if slot in ("cloth", "cape", "tent"):
        fold = noise.noise(V((q.x * 0.55, q.y * 0.55, q.z * 0.12)))
        weave = math.sin(q.x * 9) * math.sin(q.z * 9) * 0.06
        return g * (0.20 * fold + weave * 0.25)
    if slot in ("skin", "ogre", "ogreDark"):
        return g * (0.10 * noise.fractal(q * 1.3, 0.8, 2.1, 4) - 0.09 * _cracks(q * 0.8, 0.10))
    if slot in ("imp", "impDark"):
        return g * (-0.16 * _cracks(q * 0.9, 0.12) + 0.05 * noise.noise(q * 2))
    if slot in ("brute", "bruteDark", "stone", "stoneLight", "stoneDark", "rock"):
        return g * (0.14 * noise.fractal(q * 0.9, 0.9, 2.2, 5) - 0.24 * _cracks(q * 0.55, 0.08))
    if slot in ("gold", "steel", "iron"):
        return g * 0.07 * noise.noise(q * 0.9)
    if slot in ("hair", "white", "bat"):
        return g * 0.17 * noise.noise(V((q.x * 2.6, q.y * 2.6, q.z * 0.45)))
    if slot in ("wood", "bark", "leather", "bone"):
        return g * 0.13 * noise.noise(V((q.x * 2.4, q.y * 2.4, q.z * 0.35)))
    if slot == "batWing":
        return g * 0.10 * noise.noise(q * 1.2)
    return 0.0


class Model:
    """Collects primitives with a material slot, bone weights and wind sway."""

    def __init__(self, name, hi=False, grain=0.35):
        self.name, self.hi, self.grain = name, hi, grain
        self.v, self.f, self.slot, self.sway, self.w, self.sh = [], [], [], [], [], []

    def q(self, lo, mul=3):
        return lo * mul if self.hi else lo

    def add(self, bm, slot, m=None, bone=None, sway=None, shade=None, flip_ok=True):
        if m is not None:
            bm.transform(m)
        bm.normal_update()
        bm.faces.ensure_lookup_table()
        n0 = bm.faces[0].normal.copy()
        if any(f.normal.dot(n0) < .999 for f in bm.faces):      # a flat sheet keeps the side it was drawn on
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            if volume(bm) < 0:      # open shells can come out inside out
                bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        if self.hi:
            target = self.grain * 0.30
            for _ in range(5):
                long = [e for e in bm.edges if e.calc_length() > target]
                if len(long) < 4 or len(bm.verts) > 60000:
                    break
                bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
            bm.normal_update()
            moved = [v.co + v.normal * sculpt(slot, v.co, self.grain) for v in bm.verts]
            for v, co in zip(bm.verts, moved):
                v.co = co
        base = len(self.v)
        bm.verts.index_update()
        for v in bm.verts:
            self.v.append(v.co.copy())
            self.slot.append(SLOT[slot])
            self.sway.append(sway(v.co) if sway else 0.0)
            self.sh.append(shade(v.co) if shade else 1.0)
            w = bone(v.co) if callable(bone) else ({bone: 1.0} if bone else {})
            self.w.append(w)
        for f in bm.faces:
            self.f.append([base + v.index for v in f.verts])
        bm.free()

    # --- primitives ---------------------------------------------------------------------------

    def ball(self, c, size, slot, seg=14, rings=9, m=None, sq=1.0, **kw):
        """Ellipsoid; sq < 1 makes it boxier."""
        size = size if isinstance(size, (tuple, list)) else (size,) * 3
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=self.q(seg), v_segments=self.q(rings), radius=1.0)
        if sq != 1.0:
            for v in bm.verts:
                v.co = V([math.copysign(abs(a) ** sq, a) for a in v.co])
        self.add(bm, slot, T(*c) @ (m or Matrix()) @ S(*size), **kw)

    def box(self, c, size, slot, bevel=0.08, m=None, seg=1, taper=1.0, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            if v.co.z > 0:
                v.co.x *= taper
                v.co.y *= taper
        bm.transform(S(*size))
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=4 if self.hi else seg,
                            affect="EDGES", profile=0.5)
        self.add(bm, slot, T(*c) @ (m or Matrix()), **kw)

    def lathe(self, prof, slot, seg=16, m=None, sx=1.0, sy=1.0, smooth=True, **kw):
        """Revolves [(radius, z)]; radius 0 closes the end."""
        pts = [V((r, 0, z)) for r, z in prof]
        if self.hi and smooth:
            pts = spline(pts, 4)
        n = self.q(seg)
        bm = bmesh.new()
        rings = []
        for p in pts:
            if p.x < 1e-5:
                rings.append([bm.verts.new((0, 0, p.z))])
            else:
                rings.append([bm.verts.new((math.cos(TAU * i / n) * p.x * sx,
                                            math.sin(TAU * i / n) * p.x * sy, p.z)) for i in range(n)])
        skin_rings(bm, rings)
        self.add(bm, slot, m, **kw)

    def loft(self, path, radii, slot, seg=8, m=None, cap=True, steps=None, flat=1.0, **kw):
        """Tube through points with a radius at each one and rounded ends. flat squashes one axis."""
        path = [V(p) for p in path]
        rr = list(radii) if isinstance(radii, (tuple, list)) else [radii] * len(path)
        k = (steps or 2) * (2 if self.hi else 1)
        dense = spline(path, k)
        rad = [r.x for r in spline([V((r, 0, 0)) for r in rr], k)]
        tang = [(dense[min(i + 1, len(dense) - 1)] - dense[max(i - 1, 0)]).normalized() for i in range(len(dense))]
        if cap:
            for end in (0, -1):
                r, t = rad[end], tang[end] * (-1 if end == 0 else 1)
                if r < 1e-4:
                    continue
                extra = [(dense[end] + t * r * math.sin(a), max(r * math.cos(a), 1e-3)) for a in (0.7, 1.25)]
                if end == 0:
                    dense = [e[0] for e in reversed(extra)] + dense
                    rad = [e[1] for e in reversed(extra)] + rad
                    tang = [tang[0]] * 2 + tang
                else:
                    dense += [e[0] for e in extra]
                    rad += [e[1] for e in extra]
                    tang += [tang[-1]] * 2
        n = self.q(seg)
        up = V((0, 0, 1)) if abs(tang[0].z) < 0.9 else V((0, 1, 0))
        side = tang[0].cross(up).normalized()
        bm = bmesh.new()
        rings = []
        for p, r, t in zip(dense, rad, tang):
            side = (side - t * side.dot(t)).normalized()
            other = t.cross(side)
            rings.append([bm.verts.new(p + side * math.cos(TAU * i / n) * r
                                       + other * math.sin(TAU * i / n) * r * flat) for i in range(n)])
        skin_rings(bm, rings, close=True)
        self.add(bm, slot, m, **kw)

    def ring(self, c, radius, thick, slot, seg=18, sides=6, m=None, sx=1.0, sy=1.0, **kw):
        n, k = self.q(seg, 2), self.q(sides, 2)
        bm = bmesh.new()
        rows = []
        for i in range(n):
            a = TAU * i / n
            rows.append([bm.verts.new(((radius + math.cos(TAU * j / k) * thick) * math.cos(a) * sx,
                                       (radius + math.cos(TAU * j / k) * thick) * math.sin(a) * sy,
                                       math.sin(TAU * j / k) * thick)) for j in range(k)])
        for i in range(n):
            a, b = rows[i], rows[(i + 1) % n]
            for j in range(k):
                bm.faces.new((a[j], b[j], b[(j + 1) % k], a[(j + 1) % k]))
        self.add(bm, slot, T(*c) @ (m or Matrix()), **kw)

    def plate(self, poly, thick, slot, m=None, bevel=0.03, **kw):
        """Bevelled extrusion of a 2D outline given in the XZ plane, centred on y = 0."""
        bm = bmesh.new()
        a = [bm.verts.new((x, -thick / 2, z)) for x, z in poly]
        b = [bm.verts.new((x, thick / 2, z)) for x, z in poly]
        fa, fb = bm.faces.new(a), bm.faces.new(b[::-1])
        n = len(poly)
        for i in range(n):
            bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
        if bevel:
            rim = [e for e in bm.edges if (e.verts[0] in a) == (e.verts[1] in a)]
            bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=3 if self.hi else 1, affect="EDGES", profile=0.5)
        for f in [f for f in bm.faces if len(f.verts) > 4]:      # safe for concave outlines
            ring = list(f.verts)
            bm.faces.remove(f)
            for tri in tessellate_polygon([[v.co for v in ring]]):
                bm.faces.new([ring[i] for i in tri])
        self.add(bm, slot, m, **kw)

    def sheet(self, fn, nu, nv, thick, slot, m=None, **kw):
        """Closed shell around fn(u, v) -> Vector with u, v in 0..1: capes, flags, wings, leaves."""
        nu, nv = self.q(nu, 3), self.q(nv, 3)
        bm = bmesh.new()
        g = [[V(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        nrm = [[None] * (nv + 1) for _ in range(nu + 1)]
        for i in range(nu + 1):
            for j in range(nv + 1):
                du = g[min(i + 1, nu)][j] - g[max(i - 1, 0)][j]
                dv = g[i][min(j + 1, nv)] - g[i][max(j - 1, 0)]
                c = du.cross(dv)
                nrm[i][j] = c.normalized() if c.length > 1e-9 else V((0, 1, 0))
        sides = []
        for sgn in (1, -1):
            sides.append([[bm.verts.new(g[i][j] + nrm[i][j] * thick * 0.5 * sgn) for j in range(nv + 1)]
                          for i in range(nu + 1)])
        a, b = sides
        for i in range(nu):
            for j in range(nv):
                bm.faces.new((a[i][j], a[i + 1][j], a[i + 1][j + 1], a[i][j + 1]))
                bm.faces.new((b[i][j + 1], b[i + 1][j + 1], b[i + 1][j], b[i][j]))
        for j in range(nv):
            bm.faces.new((a[0][j + 1], b[0][j + 1], b[0][j], a[0][j]))
            bm.faces.new((a[nu][j], b[nu][j], b[nu][j + 1], a[nu][j + 1]))
        for i in range(nu):
            bm.faces.new((a[i][0], b[i][0], b[i + 1][0], a[i + 1][0]))
            bm.faces.new((a[i + 1][nv], b[i + 1][nv], b[i][nv], a[i][nv]))
        self.add(bm, slot, m, **kw)

    def rock(self, c, size, slot, seed=0, sub=2, rough=0.28, facet=0.0, m=None, **kw):
        """Boulder: an icosphere pushed by low noise; facet flattens it into planes."""
        size = size if isinstance(size, (tuple, list)) else (size,) * 3
        off = V((seed * 7.13, seed * 3.7, seed * 1.9))
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub + (2 if self.hi else 0), radius=1.0)
        cuts = []
        for i in range(9):
            d = V((noise.noise(off + V((i * 3.1, 0, 0))), noise.noise(off + V((0, i * 3.1, 0))),
                   noise.noise(off + V((0, 0, i * 3.1)))))
            if d.length > 1e-3:
                cuts.append((d.normalized(), 0.74 + 0.16 * abs(noise.noise(off + V((i * 1.7, 5, 5))))))
        for v in bm.verts:
            n = v.co.normalized()
            r = 1.0 + rough * noise.noise(n * 1.4 + off)
            if facet:
                for d, lim in cuts:
                    h = n.dot(d) * r
                    if h > lim:
                        r = r + (lim / n.dot(d) - r) * facet
            v.co = n * r
        self.add(bm, slot, T(*c) @ (m or Matrix()) @ S(*size), **kw)

    def horn(self, path, r, slot="bone", seg=7, steps=3, **kw):
        n = len(path)
        self.loft(path, [r * (1 - i / (n - 1)) ** 0.8 + 0.01 for i in range(n)], slot, seg=seg, steps=steps, **kw)

    # --- finish -------------------------------------------------------------------------------

    def build(self, rig=None, ao=True, ao_dist=None, floor=None, gradient=None, weighted=True, ao_min=0.25):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([tuple(v) for v in self.v], [], self.f)
        mesh.validate()
        for p in mesh.polygons:
            p.use_smooth = True
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        if self.hi:
            return obj
        shade = list(self.sh)
        if ao:
            occ = vertex_ao(mesh, ao_dist or max(obj.dimensions) * 0.35, floor)
            shade = [s * (ao_min + (1 - ao_min) * o) for s, o in zip(shade, occ)]
        if gradient:
            lo, hi, dark = gradient
            shade = [s * (dark + (1 - dark) * smooth01(lo, hi, v.z)) for s, v in zip(shade, self.v)]
        col = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        for i in range(len(self.v)):
            col.data[i].color = (self.slot[i] / 255.0, max(0.0, min(1.0, shade[i])), self.sway[i], 1.0)
        mesh.color_attributes.active_color = col
        mesh.color_attributes.render_color_index = 0
        if weighted:
            activate(obj)
            mod = obj.modifiers.new("wn", "WEIGHTED_NORMAL")
            mod.keep_sharp = True
            mod.weight = 60
            bpy.ops.object.modifier_apply(modifier="wn")
        if rig:
            names = sorted({b for w in self.w for b in w})
            groups = {b: obj.vertex_groups.new(name=b) for b in names}
            for i, w in enumerate(self.w):
                for b, x in w.items():
                    if x > 0.004:
                        groups[b].add([i], x, "REPLACE")
            obj.parent = rig
            obj.modifiers.new("Armature", "ARMATURE").object = rig
        return obj


def volume(bm):
    mid = sum((v.co for v in bm.verts), V((0, 0, 0))) / max(1, len(bm.verts))
    return sum((f.calc_center_median() - mid).dot(f.normal) * f.calc_area() for f in bm.faces)


def skin_rings(bm, rings, close=False):
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        n = max(len(a), len(b))
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], b[0], a[j]))
            else:
                bm.faces.new((a[i], b[i], b[j], a[j]))
    if close:
        for r in (rings[0][::-1], rings[-1]):
            if len(r) > 2:
                bm.faces.new(r)


def spline(pts, k):
    """Catmull-Rom through the points with k pieces per span."""
    if k <= 1 or len(pts) < 3:
        if len(pts) == 2 and k > 1:
            return [pts[0].lerp(pts[1], i / k) for i in range(k + 1)]
        return list(pts)
    out = []
    for i in range(len(pts) - 1):
        p0 = pts[i - 1] if i else pts[0] * 2 - pts[1]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else pts[-1] * 2 - pts[-2]
        for j in range(k):
            t = j / k
            out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1].copy())
    return out


_DIRS = []
for _i in range(40):
    _z = 1 - (_i + 0.5) / 40
    _a = _i * 2.399963
    _DIRS.append(V((math.cos(_a) * math.sqrt(1 - _z * _z), math.sin(_a) * math.sqrt(1 - _z * _z), _z)))


def vertex_ao(mesh, dist, floor=None):
    """Cosine-weighted ambient occlusion per vertex, ray traced against the mesh itself."""
    verts = [v.co.copy() for v in mesh.vertices]
    polys = [tuple(p.vertices) for p in mesh.polygons]
    if floor is not None:
        b = len(verts)
        r = dist * 30
        verts += [V((-r, -r, floor)), V((r, -r, floor)), V((r, r, floor)), V((-r, r, floor))]
        polys.append((b, b + 1, b + 2, b + 3))
    tree = BVHTree.FromPolygons(verts, polys)
    out = []
    for v in mesh.vertices:
        n = v.normal
        q = V((0, 0, 1)).rotation_difference(n)
        o = v.co + n * dist * 0.02
        hit = tot = 0.0
        for d in _DIRS:
            w = d.z
            tot += w
            _, _, _, t = tree.ray_cast(o, q @ d, dist)
            if t is not None:
                hit += w * (1 - t / dist)
        out.append(1 - hit / tot)
    return out


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


# --- rigs and animation -------------------------------------------------------------------------

def rig(name, bones):
    """bones: (name, head, parent[, tail]). Without a tail the bone points straight up, so pose
    axes are the same everywhere: X pitches, Y turns, Z leans; moves are (side, up, forward)."""
    data = bpy.data.armatures.new(name + "_rig")
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    for b in bones:
        eb = data.edit_bones.new(b[0])
        eb.head = V(b[1])
        eb.tail = V(b[3]) if len(b) > 3 else V(b[1]) + V((0, 0, 0.3))
        eb.roll = 0.0
        if b[2]:
            eb.parent = data.edit_bones[b[2]]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in obj.pose.bones:
        pb.rotation_mode = "XYZ"
    return obj


def clip(rig_obj, name, seconds, fn, step=2):
    """Bakes an action from fn(t 0..1) -> {bone: {"r": degrees xyz, "p": move, "s": scale}}."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig_obj.animation_data_create()
    rig_obj.animation_data.action = act
    end = round(seconds * 24)
    frames = sorted({*range(0, end, step), end})
    used = {b for i in range(13) for b in fn(i / 12)}
    for f in frames:
        pose = fn(f / end)
        for b in used:
            pb = rig_obj.pose.bones[b]
            d = pose.get(b, {})
            pb.rotation_euler = [math.radians(x) for x in d.get("r", (0, 0, 0))]
            pb.location = d.get("p", (0, 0, 0))
            s = d.get("s", 1.0)
            pb.scale = s if isinstance(s, (tuple, list)) else (s, s, s)
            for ch in ("rotation_euler", "location", "scale"):
                pb.keyframe_insert(ch, frame=f)
    rig_obj.animation_data.action = None
    for pb in rig_obj.pose.bones:
        pb.rotation_euler, pb.location, pb.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)


# --- texture space, baking, export --------------------------------------------------------------

def unwrap(obj, rect, margin=0.004):
    """Smart-projects the object and fits it in rect (x, y, w, h) of the shared atlas."""
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.0)
    if margin:
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=margin, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")
    x, y, w, h = rect
    for d in obj.data.uv_layers.active.data:
        d.uv = (x + d.uv[0] * w, y + d.uv[1] * h)


def box_uv(obj, size):
    """World-scale box projection for tiled stone: one tile every `size` units."""
    mesh = obj.data
    uv = mesh.uv_layers.new(name="UVMap")
    for p in mesh.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = mesh.vertices[mesh.loops[li].vertex_index].co
            u = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)
            uv.data[li].uv = (u[0] / size, u[1] / size)


def cycles(samples=1):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 12          # leave the rest of the PC alone


def image_material(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    node = m.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = img
    m.node_tree.nodes.active = node
    return m


def bake_normal(low, high, img, reach):
    """Dense to light normal bake into the shared atlas."""
    cycles(1)
    sc = bpy.context.scene
    low.data.materials.clear()
    low.data.materials.append(image_material("bake", img))
    bpy.ops.object.select_all(action="DESELECT")
    high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    b = sc.render.bake
    b.use_selected_to_active = True
    b.cage_extrusion = reach
    b.max_ray_distance = reach * 2.5
    b.margin = 6
    b.use_clear = False
    bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT")
    low.data.materials.clear()
    hm = high.data
    bpy.data.objects.remove(high)
    bpy.data.meshes.remove(hm)


def new_image(name, size, color, data=True):
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color" if data else "sRGB"
    img.generated_color = (*color, 1)
    return img


def heal_normals(img):
    """Rays that met a neighbouring part leave normals pointing sideways or inwards: flatten those."""
    import numpy as np
    px = np.empty(len(img.pixels), "f4")
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    t = np.clip((px[:, 2:3] - .62) / .18, 0, 1)
    px[:, :3] = px[:, :3] * t + np.array((.5, .5, 1), "f4") * (1 - t)
    img.pixels.foreach_set(px.ravel())


def save_webp(img, path, quality=88):
    sc = bpy.context.scene
    s = sc.render.image_settings
    s.file_format = "WEBP"
    s.color_mode = "RGB"
    s.quality = quality
    sc.view_settings.view_transform = "Standard"
    img.filepath_raw = path
    img.file_format = "WEBP"
    img.save(quality=quality)


def export(name, objs=None, animations=False, skins=False, keep_uv=True):
    path = os.path.join(out_dir(), name)
    if objs is not None:
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, use_selection=objs is not None,
        export_apply=not (animations or skins), export_skins=animations or skins, export_morph=False,
        export_animations=animations, export_materials="NONE", export_vertex_color="ACTIVE",
        export_all_vertex_colors=False, export_texcoords=True, export_normals=True,
        **(dict(export_animation_mode="ACTIONS", export_force_sampling=False,
                export_optimize_animation_size=True) if animations else {}))
    compact(path, keep_uv)
    print("KS", name, round(os.path.getsize(path) / 1024), "KB")


def compact(path, keep_uv=True):
    """Shrinks a GLB in place: 16-bit positions (static meshes), byte normals, colours and weights, short
    texture coordinates, unused UVs dropped and the vertices they had split welded again.
    Needs KHR_mesh_quantization, which three.js reads natively."""
    import numpy as np
    raw = open(path, "rb").read()
    n = struct.unpack_from("<I", raw, 12)[0]
    doc, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    dtype = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
    out, views, accessors, moved = bytearray(), [], [], {}

    def read(i):
        acc = doc["accessors"][i]
        view = doc["bufferViews"][acc["bufferView"]]
        w, kind = width[acc["type"]], np.dtype(dtype[acc["componentType"]])
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(data, kind, acc["count"] * w, start).reshape(-1, w)

    def write(arr, target=None, stride=None, **acc):
        nonlocal out
        out += b"\0" * (-len(out) % 4)
        view = {"buffer": 0, "byteOffset": len(out), "byteLength": arr.nbytes}
        if target:
            view["target"] = target
        if stride:
            view["byteStride"] = stride
        out += arr.tobytes()
        views.append(view)
        accessors.append({"bufferView": len(views) - 1, "count": len(arr), **acc})
        return len(accessors) - 1

    for k, mesh in enumerate(doc["meshes"]):
        skinned = any(nd.get("mesh") == k and "skin" in nd for nd in doc["nodes"])
        for prim in mesh["primitives"]:
            cols, info = [], []
            for name, i in prim["attributes"].items():
                arr, acc = read(i), {}
                if name.startswith("TEXCOORD") and not (keep_uv is True or mesh["name"] in (keep_uv or ())):
                    continue
                if name == "POSITION" and not skinned:
                    lo, hi = arr.min(0).astype("f8"), arr.max(0).astype("f8")
                    mid, half = (lo + hi) / 2, max((hi - lo).max() / 2, 1e-6)
                    node = next(nd for nd in doc["nodes"] if nd.get("mesh") == k)
                    assert not {"translation", "rotation", "scale", "matrix"} & set(node), mesh["name"]
                    node["translation"], node["scale"] = [float(x) for x in mid], [float(half)] * 3
                    arr = np.pad(np.rint((arr - mid) / half * 32767).astype("<i2"), ((0, 0), (0, 1)))
                    acc = dict(componentType=5122, normalized=True, type="VEC3")
                elif name == "NORMAL":
                    arr = np.pad(np.rint(np.clip(arr, -1, 1) * 127).astype("i1"), ((0, 0), (0, 1)))
                    acc = dict(componentType=5120, normalized=True, type="VEC3")
                elif name.startswith(("COLOR", "WEIGHTS")):
                    f = arr.astype("f8") if arr.dtype.kind == "f" else arr / np.iinfo(arr.dtype).max
                    q = np.rint(f * 255).astype("i4")
                    if name.startswith("WEIGHTS"):
                        q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1)
                    arr = np.pad(q.astype("u1"), ((0, 0), (0, 4 - q.shape[1])), constant_values=255 if q.shape[1] == 3 else 0)
                    acc = dict(componentType=5121, normalized=True, type="VEC4")
                elif name.startswith("TEXCOORD") and arr.dtype.kind == "f" and arr.min() >= 0 and arr.max() <= 1:
                    arr = np.rint(arr * 65535).astype("<u2")
                    acc = dict(componentType=5123, normalized=True, type="VEC2")
                else:
                    old = doc["accessors"][i]
                    acc = {key: old[key] for key in ("componentType", "normalized", "type") if key in old}
                cols.append(np.ascontiguousarray(arr))
                info.append((name, acc))
            rows = np.concatenate([c.view("u1").reshape(len(c), -1) for c in cols], axis=1)
            key = rows.view(np.dtype((np.void, rows.shape[1]))).ravel()
            _, first, back = np.unique(key, return_index=True, return_inverse=True)
            order = np.argsort(first)                       # keep the exporter's vertex order
            rank = np.empty(len(order), "i8")
            rank[order] = np.arange(len(order))
            pick, index = first[order], rank[back.ravel()][read(prim["indices"]).ravel()]
            small = len(pick) < 65536
            prim["indices"] = write(index.astype("<u2" if small else "<u4"), 34963, componentType=5123 if small else 5125, type="SCALAR")
            prim["attributes"] = {}
            for (name, acc), arr in zip(info, cols):
                arr = arr[pick]
                if name == "POSITION":
                    cut = arr[:, :3]
                    acc = {**acc, "min": [x.item() for x in cut.min(0)], "max": [x.item() for x in cut.max(0)]}
                natural = width[acc["type"]] * np.dtype(dtype[acc["componentType"]]).itemsize
                step = arr.itemsize * arr.shape[1]
                prim["attributes"][name] = write(arr, 34962, step if step != natural else None, **acc)

    def carry(i):
        """Copies an accessor of a skin or an animation unchanged."""
        if i not in moved:
            moved[i] = write(read(i), **{key: v for key, v in doc["accessors"][i].items() if key not in ("bufferView", "byteOffset", "count")})
        return moved[i]

    for skin in doc.get("skins", []):
        skin["inverseBindMatrices"] = carry(skin["inverseBindMatrices"])
    for anim in doc.get("animations", []):
        for smp in anim["samplers"]:
            smp["input"], smp["output"] = carry(smp["input"]), carry(smp["output"])
    out += b"\0" * (-len(out) % 4)
    doc["accessors"], doc["bufferViews"], doc["buffers"] = accessors, views, [{"byteLength": len(out)}]
    for key in ("extensionsUsed", "extensionsRequired"):
        doc[key] = sorted({*doc.get(key, []), "KHR_mesh_quantization"})
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(out)))
        fh.write(struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(out), b"BIN\0") + out)
