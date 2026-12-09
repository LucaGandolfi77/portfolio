"""Shared Blender helpers for AETHER // DREADNOUGHTS.

Everything is modelled in the GAME's axes (x = port, y = up, z = forward / bow) and converted to Blender's
Z-up with `at()` so the glTF export (+Y up, +Z forward) lands exactly where the game expects it.

PBR palette (one Principled material each, no textures, so a whole airship is a handful of draw calls):
iron (riveted cast iron), brass (polished), copper, verdigris (patinated copper), mahogany (oiled wood),
canvas (gasbag cloth), glow (Aether coils), rock, grass.
Hardpoint convention: empties named mount_turret_N, mount_tesla_1, mount_gatling_N, chimney_N, figurehead_1,
propeller_left / propeller_right (their blade mesh is a child so the game can spin the empty).
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector, Matrix

TAU = math.tau

PALETTE = {
    #  name        colour     metal rough emission
    "iron":      ("4a4c56", 0.7, 0.5, 0.0),
    "brass":     ("d3a43c", 1.0, 0.26, 0.0),
    "copper":    ("c0693a", 1.0, 0.34, 0.0),
    "verdigris": ("3f9b88", 0.45, 0.5, 0.0),
    "mahogany":  ("5b2716", 0.0, 0.42, 0.0),
    "canvas":    ("d8c59c", 0.0, 0.9, 0.0),
    "glow":      ("63d6ff", 0.0, 0.3, 4.0),
    "rock":      ("5e5448", 0.0, 0.95, 0.0),
    "grass":     ("5b8a3c", 0.0, 0.9, 0.0),
    "ore":       ("b8764a", 0.6, 0.5, 0.0),
    "teak":      ("a8743f", 0.0, 0.6, 0.0),
    "teak2":     ("8d5c30", 0.0, 0.62, 0.0),
    "lamp":      ("ffd98a", 0.0, 0.3, 3.0),
    "glass":     ("2a4a58", 0.3, 0.12, 0.35),
    "rope":      ("7a6034", 0.0, 0.95, 0.0),
    "seam":      ("a08a5e", 0.0, 0.9, 0.0),
    # Naval Command (1940s-style grey fleet); `hullgrey` and `band` are tinted per team by the game
    "hullgrey":  ("707c88", 0.15, 0.62, 0.0),
    "navy":      ("9aa4ae", 0.1, 0.7, 0.0),
    "navydark":  ("4d5660", 0.2, 0.7, 0.0),
    "deck":      ("6b6256", 0.0, 0.85, 0.0),
    "band":      ("d9d9d0", 0.0, 0.7, 0.0),
    "gunmetal":  ("2c3036", 0.8, 0.4, 0.0),
}


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def at(x, y, z):
    """A point in game axes -> Blender axes."""
    return Vector((x, -z, y))


def srgb_lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1.0]


def material(key):
    m = bpy.data.materials.get(key)
    if m:
        return m
    col, metal, rough, emit = PALETTE[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb_lin(col)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = srgb_lin(col)
        b.inputs["Emission Strength"].default_value = emit
    m.use_backface_culling = False
    return m


def basis(axis):
    """Two unit vectors perpendicular to `axis` (game axes)."""
    a = Vector(axis).normalized()
    ref = Vector((0, 1, 0)) if abs(a.y) < 0.9 else Vector((1, 0, 0))
    u = a.cross(ref).normalized()
    return u, a.cross(u).normalized()


class Piece:
    """Collects primitives per material and builds one mesh object with a slot per material."""

    def __init__(self, name):
        self.name = name
        self.bm = {}

    def _emit(self, mat, verts, faces, smooth=False):
        bm = self.bm.setdefault(mat, bmesh.new())
        used = sorted({i for f in faces for i in f})
        vs = {i: bm.verts.new(at(*verts[i])) for i in used}
        made = []
        for f in faces:
            try:
                made.append(bm.faces.new([vs[i] for i in f]))
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(bm, faces=made)
        for f in made:
            f.smooth = smooth

    # --- primitives (game axes) ---
    def box(self, c, size, mat, turn=0.0, taper=1.0):
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
        v = []
        for dy in (-1, 1):
            for dz in (-1, 1):
                for dx in (-1, 1):
                    k = taper if dz > 0 else 1.0
                    v.append((dx * sx * k, c[1] + dy * sy, dz * sz))
        co, si = math.cos(turn), math.sin(turn)
        v = [(c[0] + x * co - z * si, y, c[2] + x * si + z * co) for x, y, z in v]
        self._emit(mat, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])

    def cyl(self, a, b, r, mat, sides=8, r2=None, caps=True, smooth=False):
        a, b = Vector(a), Vector(b)
        u, v = basis(b - a)
        r2 = r if r2 is None else r2
        verts = []
        for end, rad in ((a, r), (b, r2)):
            for i in range(sides):
                t = i / sides * TAU
                verts.append(end + u * (math.cos(t) * rad) + v * (math.sin(t) * rad))
        faces = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
        if caps:
            faces.append(tuple(range(sides - 1, -1, -1)))
            faces.append(tuple(range(sides, 2 * sides)))
        self._emit(mat, [tuple(p) for p in verts], faces, smooth)

    def ellipsoid(self, c, radii, mat, lat=8, lon=14, smooth=True):
        verts = [(c[0], c[1] + radii[1], c[2])]
        for i in range(1, lat):
            p = i / lat * math.pi
            for j in range(lon):
                t = j / lon * TAU
                verts.append((c[0] + radii[0] * math.sin(p) * math.cos(t), c[1] + radii[1] * math.cos(p),
                              c[2] + radii[2] * math.sin(p) * math.sin(t)))
        verts.append((c[0], c[1] - radii[1], c[2]))
        faces = []
        for j in range(lon):
            faces.append((0, 1 + j, 1 + (j + 1) % lon))
        for i in range(lat - 2):
            for j in range(lon):
                a = 1 + i * lon + j
                b = 1 + i * lon + (j + 1) % lon
                faces.append((a, a + lon, b + lon, b))
        last = len(verts) - 1
        for j in range(lon):
            faces.append((last, last - lon + (j + 1) % lon, last - lon + j))
        self._emit(mat, verts, faces, smooth)

    def torus(self, c, major, minor, mat, axis=(0, 0, 1), segs=18, sides=6):
        u, v = basis(axis)
        c = Vector(c)
        n = Vector(axis).normalized()
        verts = []
        for i in range(segs):
            a = i / segs * TAU
            radial = u * math.cos(a) + v * math.sin(a)
            for j in range(sides):
                b = j / sides * TAU
                verts.append(c + radial * (major + math.cos(b) * minor) + n * (math.sin(b) * minor))
        faces = []
        for i in range(segs):
            for j in range(sides):
                p, q = i * sides, ((i + 1) % segs) * sides
                faces.append((p + j, q + j, q + (j + 1) % sides, p + (j + 1) % sides))
        self._emit(mat, [tuple(p) for p in verts], faces, False)

    def loft(self, stations, mat, smooth=False):
        """stations: list of (z, half_width, y_top, y_bottom). Closed hull with chamfered keel."""
        verts, rings = [], []
        for z, hw, yt, yb in stations:
            ym = yb + (yt - yb) * 0.45
            ring = [(-hw, yt, z), (hw, yt, z), (hw * 0.95, ym, z), (hw * 0.5, yb, z), (-hw * 0.5, yb, z), (-hw * 0.95, ym, z)]
            rings.append(len(verts))
            verts.extend(ring)
        n = 6
        faces = []
        for k in range(len(stations) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(n):
                faces.append((a + i, a + (i + 1) % n, b + (i + 1) % n, b + i))
        faces.append(tuple(range(rings[0], rings[0] + n)))
        faces.append(tuple(range(rings[-1] + n - 1, rings[-1] - 1, -1)))
        self._emit(mat, verts, faces, smooth)

    def band(self, c, rx, ry, minor, mat, segs=20, sides=4):
        """An elliptical hoop around the z axis (a brass band on a gasbag)."""
        verts = []
        for i in range(segs):
            a = i / segs * TAU
            for j in range(sides):
                b = j / sides * TAU
                k = 1 + math.cos(b) * minor / max(rx, ry)
                verts.append((c[0] + math.cos(a) * rx * k, c[1] + math.sin(a) * ry * k, c[2] + math.sin(b) * minor))
        faces = []
        for i in range(segs):
            for j in range(sides):
                p, q = i * sides, ((i + 1) % segs) * sides
                faces.append((p + j, q + j, q + (j + 1) % sides, p + (j + 1) % sides))
        self._emit(mat, verts, faces, False)

    @staticmethod
    def ring(hw, yt, yb, z, q=7, p=2.3):
        """Cross-section of the hull at station z (game axes): tumblehome top, full bilge, round keel. 2q+3 points, left to right."""
        ym = yt - 0.36 * (yt - yb)
        ring = [(-hw * 0.95, yt, z)]
        for k in range(q + 1):
            f = k / q * math.pi / 2
            ring.append((-hw * math.cos(f) ** (2 / p), ym - (ym - yb) * math.sin(f) ** (2 / p), z))
        for k in range(q - 1, -1, -1):
            f = k / q * math.pi / 2
            ring.append((hw * math.cos(f) ** (2 / p), ym - (ym - yb) * math.sin(f) ** (2 / p), z))
        ring.append((hw * 0.95, yt, z))
        return ring

    def hull(self, stations, mat, q=7, p=2.3, smooth=True, low_mat=None):
        """Rounded hull. stations: (z, half_width, y_top, y_bottom). With low_mat the keel region is sheathed in that material.
        Returns the ring of (x, y, z) per station."""
        rings, verts, ids = [], [], []
        for z, hw, yt, yb in stations:
            ring = Piece.ring(hw, yt, yb, z, q, p)
            ids.append(len(verts))
            verts.extend(ring)
            rings.append(ring)
        n = len(rings[0])
        up, low = [], []
        for k in range(len(stations) - 1):
            a, b = ids[k], ids[k + 1]
            for i in range(n):
                f = (a + i, a + (i + 1) % n, b + (i + 1) % n, b + i)
                (low if low_mat and q - 1 <= i <= q + 3 else up).append(f)
        caps = [tuple(range(ids[0] + n - 1, ids[0] - 1, -1)), tuple(range(ids[-1], ids[-1] + n))]
        self._emit(mat, verts, up + caps, smooth)
        if low:
            self._emit(low_mat, verts, low, smooth)
        return rings

    def envelope(self, c, rx, ry, rz, mat, rings=18, sides=24, tail=0.7, nose=0.52, smooth=True):
        """Airship envelope: lathe along z with a blunt nose and a long tapered tail. Returns the radius factor function."""
        def k(t):
            return max(0.0, 1 - t * t) ** (nose if t > 0 else tail)
        verts = [(c[0], c[1], c[2] - rz)]
        for i in range(1, rings):
            t = -math.cos(math.pi * i / rings)
            kk = k(t)
            for j in range(sides):
                a = j / sides * TAU
                verts.append((c[0] + rx * kk * math.cos(a), c[1] + ry * kk * math.sin(a), c[2] + rz * t))
        verts.append((c[0], c[1], c[2] + rz))
        faces = []
        for j in range(sides):
            faces.append((0, 1 + (j + 1) % sides, 1 + j))
        for i in range(rings - 2):
            for j in range(sides):
                a = 1 + i * sides + j
                b = 1 + i * sides + (j + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        last = len(verts) - 1
        for j in range(sides):
            faces.append((last, last - sides + j, last - sides + (j + 1) % sides))
        self._emit(mat, verts, faces, smooth)
        return k

    def prism(self, pts, thick, mat):
        """A flat plate: coplanar polygon `pts` extruded +-thick/2 along its normal."""
        a, b, c = (Vector(p) for p in pts[:3])
        n = (b - a).cross(c - a).normalized() * (thick / 2)
        top = [tuple(Vector(p) + n) for p in pts]
        bot = [tuple(Vector(p) - n) for p in pts]
        m = len(pts)
        verts = top + bot
        faces = [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))]
        for i in range(m):
            faces.append((i, (i + 1) % m, m + (i + 1) % m, m + i))
        self._emit(mat, verts, faces, False)

    def tri(self, pts, mat):
        """A flat prism-less fin: pts are (x,y,z) of a convex polygon; made double sided by thickness."""
        self._emit(mat, pts, [tuple(range(len(pts)))], False)

    def build(self, parent=None, location=(0, 0, 0), name=None):
        objs = []
        for mat, bm in self.bm.items():
            mesh = bpy.data.meshes.new(mat)
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(material(mat))
            o = bpy.data.objects.new(mat, mesh)
            bpy.context.scene.collection.objects.link(o)
            objs.append(o)
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        obj = bpy.context.view_layer.objects.active
        obj.name = name or self.name
        obj.data.name = obj.name
        obj.location = at(*location)
        obj.parent = parent
        return obj


def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = at(*loc)
    o.parent = parent
    return o


def root(name):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    return o


def propeller(parent, name, loc, radius, blades=4, mat="brass"):
    hub = empty(name, loc, parent)
    p = Piece(name + "_blades")
    p.cyl((0, 0, -0.5), (0, 0, 0.9), radius * 0.13, "brass", 8, radius * 0.1)
    for k in range(blades):
        a = k / blades * TAU
        dx, dy = math.cos(a), math.sin(a)
        # a flat blade lying in the x/y plane, slightly pitched
        w = radius * 0.17
        p.tri([(dx * radius * 0.1 - dy * w, dy * radius * 0.1 + dx * w, 0.0), (dx * radius - dy * w * 0.6, dy * radius + dx * w * 0.6, 0.25),
               (dx * radius + dy * w * 0.6, dy * radius - dx * w * 0.6, 0.25), (dx * radius * 0.1 + dy * w, dy * radius * 0.1 - dx * w, 0.0)], mat)
    p.build(parent=hub, name=name + "_mesh")
    return hub


def export(out, name):
    os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name), export_format="GLB", export_yup=True,
                              export_apply=True, export_animations=False, export_cameras=False, export_lights=False)
