"""Small mesh builder: primitives with colour, material, part and bone weights written straight into the vertices."""
import math
import numpy as np

# material ids: the same list as src/render/shading.js
PLAIN, STONE, BRASS, IRON, WINDOW, GLOW, CLOTH, SKIN, WOOD, ZINC, COBBLE, BRICK, LEAF, HAIR, COPPER, GLASS, ENAMEL, PAPER = range(18)


def hexrgb(h):
    return ((h >> 16) & 255, (h >> 8) & 255, h & 255)


def shade(h, f):
    r, g, b = hexrgb(h)
    return (int(max(0, min(255, r * f))) << 16) | (int(max(0, min(255, g * f))) << 8) | int(max(0, min(255, b * f)))


class Geo:
    def __init__(self, lod=0):
        self.lod = lod
        self.p, self.c, self.m, self.part, self.b = [], [], [], [], []
        self.extra = []          # per-vertex (piece id)
        self.f = []
        self.fs = []             # per-face smoothing angle
        self.color, self.mat, self.cur_part = 0xffffff, PLAIN, 0
        self.bones = {}           # name -> index, so that parts can be written with names
        self.bone = (0, 0, 1.0)
        self.smooth = 50
        self.xf = np.eye(4)
        self.piece = 0
        self.pieces = [dict(birth=0.0, kind=0, pivot=None, age=0)]

    # state ------------------------------------------------------------------
    def set(self, color=None, mat=None, part=None, bone=None, smooth=None):
        if color is not None:
            self.color = color
        if mat is not None:
            self.mat = mat
        if part is not None:
            self.cur_part = part
        if bone is not None:
            self.bone = self.bw(bone)
        if smooth is not None:
            self.smooth = smooth
        return self

    def bw(self, b):
        """'name' | ('a', 'b', weight of a) | indices -> (i, j, w)"""
        if isinstance(b, tuple):
            i, j, w = b
        else:
            i, j, w = b, b, 1.0
        i = self.bones[i] if isinstance(i, str) else i
        j = self.bones[j] if isinstance(j, str) else j
        return (i, j, w)

    def at(self, m=None):
        self.xf = np.eye(4) if m is None else m
        return self

    def new_piece(self, birth=0.0, kind=0, pivot=None, age=0):
        """A part that appears at `birth` (share of the construction). pivot=None: centre of its base."""
        self.pieces.append(dict(birth=birth, kind=kind, pivot=pivot, age=age))
        self.piece = len(self.pieces) - 1
        return self

    def seg(self, n):
        return max(3, int(round(n * (1.0, 0.62, 0.45)[self.lod]))) if n > 4 else n

    def vert(self, p, color=None, bone=None):
        q = self.xf @ np.array([p[0], p[1], p[2], 1.0])
        self.p.append(q[:3])
        self.c.append(hexrgb(self.color if color is None else color))
        self.m.append(self.mat)
        self.part.append(self.cur_part)
        self.b.append(self.bone if bone is None else self.bw(bone))
        self.extra.append(self.piece)
        return len(self.p) - 1

    def face(self, *idx):
        self.f.append(tuple(idx))
        self.fs.append(self.smooth)

    # primitives -------------------------------------------------------------
    def loft(self, rings, n=8, cap0=True, cap1=True, power=2.0, phase=0.5):
        """rings: dicts(c=(x,y,z), r=(ru,rv), u=, v=, bone=, color=, sq=). Default ring plane is XZ (axis +Y)."""
        n = self.seg(n)
        ids = []
        for r in rings:
            c = np.array(r['c'], float)
            u = np.array(r.get('u', (1, 0, 0)), float)
            w = np.array(r.get('v', (0, 0, 1)), float)
            ru, rv = r['r'] if isinstance(r['r'], tuple) else (r['r'], r['r'])
            pw = r.get('sq', power)
            row = []
            for i in range(n):
                a = 2 * math.pi * (i + phase) / n
                ca, sa = math.cos(a), math.sin(a)
                k = (abs(ca) ** pw + abs(sa) ** pw) ** (-1.0 / pw)
                off = r.get('push')
                q = c + u * (ca * k * ru) + w * (sa * k * rv)
                if off:
                    q = q + np.array(off(a), float)
                row.append(self.vert(q, r.get('color'), r.get('bone')))
            ids.append(row)
        # Rings may run either way along the axis: keep the surface facing out.
        axis = np.array(rings[-1]['c'], float) - np.array(rings[0]['c'], float)
        uv = np.cross(np.array(rings[0].get('u', (1, 0, 0)), float), np.array(rings[0].get('v', (0, 0, 1)), float))
        flip = float(np.dot(axis, uv)) > 0
        for a, b in zip(ids[:-1], ids[1:]):
            for i in range(n):
                j = (i + 1) % n
                self.face(*((a[j], b[j], b[i], a[i]) if flip else (a[i], b[i], b[j], a[j])))
        if cap0:
            self.face(*(reversed(ids[0]) if flip else ids[0]))
        if cap1:
            self.face(*(ids[-1] if flip else reversed(ids[-1])))
        return ids

    def tube(self, a, b, r0, r1=None, n=6, caps=True, bone0=None, bone1=None):
        """Cylinder/cone between two points."""
        a, b = np.array(a, float), np.array(b, float)
        r1 = r0 if r1 is None else r1
        y = b - a
        y = y / (np.linalg.norm(y) + 1e-9)
        h = np.array([1.0, 0, 0]) if abs(y[0]) < 0.8 else np.array([0, 0, 1.0])
        x = np.cross(y, h)
        x /= np.linalg.norm(x)
        z = np.cross(x, y)
        # loft winding expects u x v = -axis  (X x Z = -Y)
        return self.loft([dict(c=a, r=r0, u=x, v=z, bone=bone0), dict(c=b, r=r1, u=x, v=z, bone=bone1)], n=n, cap0=caps, cap1=caps)

    def ball(self, c, r, n=8, m=5, squash=2.0, bone=None):
        m = max(2, int(round(m * (1, 0.7, 0.5)[self.lod])))
        rx_, ry_, rz_ = r if isinstance(r, tuple) else (r, r, r)
        rings = []
        for i in range(m):
            a = math.pi * (i + 0.5) / m
            rings.append(dict(c=(c[0], c[1] - math.cos(a) * ry_, c[2]), r=(math.sin(a) * rx_, math.sin(a) * rz_), bone=bone, sq=squash))
        return self.loft(rings, n=n)

    def box(self, c, s, bevel=0.0, taper=(1, 1), rot=None, bone=None):
        """Box centred at c, size s; taper scales the top face; optional chamfered vertical edges."""
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        keep = self.xf
        t = np.eye(4)
        t[:3, 3] = c
        if rot is not None:
            t[:3, :3] = rot
        self.xf = keep @ t
        if bevel > 0 and not self.lod:
            b = min(bevel, hx * 0.9, hy * 0.9, hz * 0.9)

            def ring(y, k, inset):
                x, z = hx * k[0] - inset, hz * k[1] - inset
                return [(x, y, z - b), (x - b, y, z), (-x + b, y, z), (-x, y, z - b), (-x, y, -z + b), (-x + b, y, -z), (x - b, y, -z), (x, y, -z + b)]
            rows = [ring(-hy, (1, 1), b * .7), ring(-hy + b, (1, 1), 0), ring(hy - b, taper, 0), ring(hy, taper, b * .7)]
        else:
            rows = [[(hx, -hy, hz), (-hx, -hy, hz), (-hx, -hy, -hz), (hx, -hy, -hz)],
                    [(hx * taper[0], hy, hz * taper[1]), (-hx * taper[0], hy, hz * taper[1]), (-hx * taper[0], hy, -hz * taper[1]), (hx * taper[0], hy, -hz * taper[1])]]
        ids = [[self.vert(q, bone=bone) for q in row] for row in rows]
        n = len(ids[0])
        for a, b2 in zip(ids[:-1], ids[1:]):
            for i in range(n):
                j = (i + 1) % n
                self.face(a[i], b2[i], b2[j], a[j])
        self.face(*ids[0])
        self.face(*reversed(ids[-1]))
        self.xf = keep
        return ids

    def plate(self, pts, thick, bone=None, axis='x'):
        """Extrudes a polygon given in the (z, y) plane along x (axis='x') or in (x, y) along z (axis='z')."""
        h = thick / 2
        if axis == 'x':
            a = [self.vert((h, y, z), bone=bone) for z, y in pts]
            b = [self.vert((-h, y, z), bone=bone) for z, y in pts]
        else:
            a = [self.vert((x, y, -h), bone=bone) for x, y in pts]
            b = [self.vert((x, y, h), bone=bone) for x, y in pts]
        n = len(pts)
        area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
        if area < 0:
            a.reverse()
            b.reverse()
        self.face(*reversed(a))
        self.face(*b)
        for i in range(n):
            j = (i + 1) % n
            self.face(a[i], a[j], b[j], b[i])

    def quad(self, a, b, c, d, two=False, colors=None):
        ids = [self.vert(q, None if colors is None else colors[i]) for i, q in enumerate((a, b, c, d))]
        self.face(*ids)
        if two:
            ids = [self.vert(q, None if colors is None else colors[i]) for i, q in enumerate((a, b, c, d))]
            self.face(*reversed(ids))

    # shapes for ironwork and people ------------------------------------------
    def lathe(self, prof, n=12, at=(0, 0, 0), axis='y', caps=True, power=2.0, bone=None):
        """prof: [(radius, height)] turned around an axis through `at`."""
        u, w, a = {'y': ((1, 0, 0), (0, 0, 1), (0, 1, 0)), 'z': ((1, 0, 0), (0, -1, 0), (0, 0, 1)), 'x': ((0, 0, 1), (0, 1, 0), (1, 0, 0))}[axis]
        a, at = np.array(a, float), np.array(at, float)
        return self.loft([dict(c=at + a * h, r=max(r, 1e-4), u=u, v=w, bone=bone) for r, h in prof], n=n, cap0=caps, cap1=caps, power=power)

    def sweep(self, pts, r, n=6, caps=True, bones=None):
        """Tube along points; r is a number or one per point; bones one per point."""
        P = [np.array(q, float) for q in pts]
        rs = r if isinstance(r, (list, tuple)) else [r] * len(P)
        t0 = P[1] - P[0]
        t0 /= np.linalg.norm(t0)
        h = np.array([1.0, 0, 0]) if abs(t0[0]) < .8 else np.array([0, 0, 1.0])
        x = np.cross(t0, h)
        x /= np.linalg.norm(x)
        rings = []
        for i, q in enumerate(P):
            t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
            t /= np.linalg.norm(t) + 1e-9
            x = x - t * float(np.dot(x, t))
            x /= np.linalg.norm(x) + 1e-9
            rings.append(dict(c=q, r=rs[i], u=x, v=np.cross(x, t), bone=None if bones is None else bones[i]))
        return self.loft(rings, n=n, cap0=caps, cap1=caps)

    def torus(self, at, R, r, n=14, m=6, axis='y', bone=None, arc=1.0, start=0.0):
        k = self.seg(n)
        ax = {'y': (0, 2), 'x': (2, 1), 'z': (0, 1)}[axis]
        pts = []
        for i in range(k + 1):
            a = start + 2 * math.pi * arc * i / k
            q = [0.0, 0.0, 0.0]
            q[ax[0]], q[ax[1]] = math.cos(a) * R, math.sin(a) * R
            pts.append(np.array(at, float) + np.array(q))
        return self.sweep(pts, r, n=m, caps=arc < 1, bones=None if bone is None else [bone] * len(pts))

    def rivets(self, at, R, count, r=.018, axis='y', bone=None, start=0.0):
        if self.lod:
            return
        ax = {'y': (0, 2, 1), 'x': (2, 1, 0), 'z': (0, 1, 2)}[axis]
        for i in range(count):
            a = start + 2 * math.pi * i / count
            q = np.array(at, float)
            q[ax[0]] += math.cos(a) * R
            q[ax[1]] += math.sin(a) * R
            self.ball(tuple(q), r, n=5, m=2, bone=bone)

    def gear(self, at, R, w, teeth=10, axis='x', bone=None):
        n = teeth * 4 if not self.lod else teeth * 2
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            k = R if (i % 4 < 2 if not self.lod else True) else R * .82
            pts.append((math.cos(a) * k, math.sin(a) * k))
        keep = self.xf
        t = np.eye(4)
        t[:3, 3] = at
        self.xf = keep @ t
        self.plate(pts, w, bone=bone, axis='x' if axis == 'x' else 'z')
        self.xf = keep

    # finishing --------------------------------------------------------------
    def triangles(self):
        tris, sm = [], []
        for f, s in zip(self.f, self.fs):
            for i in range(1, len(f) - 1):
                tris.append((f[0], f[i], f[i + 1]))
                sm.append(s)
        return np.array(tris, int), np.array(sm, float)

    def finish(self):
        """-> dict of arrays with split normals (angle based) and vertices deduplicated."""
        P = np.array(self.p, float)
        T, sm = self.triangles()
        e1, e2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
        N = np.cross(e1, e2)
        area = np.linalg.norm(N, axis=1)
        keep = area > 1e-10
        T, sm, N, area = T[keep], sm[keep], N[keep], area[keep]
        FN = N / area[:, None]
        # group by welded position + piece so separate pieces never smooth together
        key = {}
        weld = np.zeros(len(P), int)
        for i, q in enumerate(P):
            k = (round(q[0], 4), round(q[1], 4), round(q[2], 4), self.extra[i], self.part[i])
            weld[i] = key.setdefault(k, len(key))
        around = [[] for _ in range(len(key))]
        for t, tri in enumerate(T):
            for i in tri:
                around[weld[i]].append(t)
        out, index, verts = {}, [], []
        for t, tri in enumerate(T):
            cs = math.cos(sm[t] * math.pi / 180)
            for i in tri:
                n = np.zeros(3)
                for o in around[weld[i]]:
                    if float(np.dot(FN[o], FN[t])) >= cs - 1e-6:
                        n += N[o]
                ln = np.linalg.norm(n)
                n = n / ln if ln > 1e-9 else FN[t]
                k = (weld[i], self.c[i], self.m[i], self.b[i], tuple(np.round(n, 2)))
                j = out.get(k)
                if j is None:
                    j = out[k] = len(verts)
                    verts.append((i, n))
                index.append(j)
        src = np.array([a for a, _ in verts], int)
        return dict(pos=P[src], nor=np.array([n for _, n in verts]), col=np.array(self.c, float)[src], mat=np.array(self.m)[src],
                    part=np.array(self.part)[src], bone=np.array(self.b, float)[src], piece=np.array(self.extra)[src],
                    idx=np.array(index, int), pieces=self.pieces)


def bake_ao(mesh, strength=0.75, dist=0.5, rays=28, ground=None, compat=None):
    """Vertex ambient occlusion by ray casting (Blender's BVH).
    compat(part) -> parts that may shade it (tools are modelled at the origin and must not darken the body).
    ground(part) -> whether the ground plane y=0 shades it."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    P, N, idx = mesh['pos'], mesh['nor'], mesh['idx'].reshape(-1, 3)
    part = mesh['part']
    ao = np.ones(len(P))
    dirs = []
    g = math.pi * (3 - math.sqrt(5))
    for i in range(rays):
        z = 1 - (i + 0.5) / rays
        r = math.sqrt(1 - z * z)
        dirs.append((math.cos(g * i) * r, math.sin(g * i) * r, z))
    vecs = [Vector(p) for p in P]
    trees = {}
    for pid in set(int(x) for x in part):
        ok = None if compat is None else compat(pid)
        key = 'all' if ok is None else tuple(sorted(ok))
        if key not in trees:
            trees[key] = BVHTree.FromPolygons(vecs, [tuple(int(a) for a in t) for t in idx if ok is None or int(part[t[0]]) in ok])
        bvh = trees[key]
        gr = True if ground is None else ground(pid)
        for i in np.nonzero(part == pid)[0]:
            n = N[i]
            h = np.array([1.0, 0, 0]) if abs(n[0]) < 0.8 else np.array([0, 1.0, 0])
            x = np.cross(h, n)
            x /= np.linalg.norm(x) + 1e-9
            y = np.cross(n, x)
            o = P[i] + n * 0.004
            occ = 0.0
            for d in dirs:
                w = x * d[0] + y * d[1] + n * d[2]
                t = bvh.ray_cast(Vector(o), Vector(w), dist)[3]
                if gr and w[1] < -0.02:
                    tg = -o[1] / w[1]
                    if 0 < tg < dist and (t is None or tg < t):
                        t = tg
                if t is not None:
                    occ += (1 - t / dist) ** 0.7
            ao[i] = 1 - strength * occ / rays * 1.35
    mesh['ao'] = np.clip(ao, 0.18, 1)
    return mesh


def thin(g, ratio, tiny=.07):
    """A much lighter copy for crowds and shadows: every shell is decimated on its own, tiny ones are left out."""
    import bpy
    root = list(range(len(g.p)))

    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    for f in g.f:
        for i in f[1:]:
            root[find(i)] = find(f[0])
    shells = {}
    for f, s in zip(g.f, g.fs):
        shells.setdefault(find(f[0]), []).append((f, s))
    out = Geo(g.lod)
    out.pieces = g.pieces
    for faces in shells.values():
        ids = sorted({i for f, _ in faces for i in f})
        at = {v: n for n, v in enumerate(ids)}
        P = np.array([g.p[i] for i in ids])
        if np.linalg.norm(P.max(0) - P.min(0)) < tiny:
            continue
        tris = [(at[f[0]], at[f[i]], at[f[i + 1]]) for f, _ in faces for i in range(1, len(f) - 1)]
        seen, once = set(), []
        for t in tris:              # the inside of a cloth shares its vertices with the outside
            k = tuple(sorted(t))
            if k not in seen:
                seen.add(k)
                once.append(t)
        V, F = P, once
        if len(once) > 12:
            me = bpy.data.meshes.new('thin')
            me.from_pydata([tuple(q) for q in P], [], once)
            ob = bpy.data.objects.new('thin', me)
            bpy.context.scene.collection.objects.link(ob)
            m = ob.modifiers.new('d', 'DECIMATE')
            m.ratio = max(ratio, 8 / len(once))
            ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
            low = ev.to_mesh()
            V = np.array([v.co[:] for v in low.vertices])
            F = [tuple(q.vertices) for q in low.polygons]
            ev.to_mesh_clear()
            bpy.data.objects.remove(ob)
            bpy.data.meshes.remove(me)
        base = len(out.p)
        for q in V:
            i = ids[int(np.argmin(((P - q) ** 2).sum(1)))]
            out.p.append(q), out.c.append(g.c[i]), out.m.append(g.m[i]), out.part.append(g.part[i]), out.b.append(g.b[i]), out.extra.append(g.extra[i])
        for f in F:
            out.f.append(tuple(base + i for i in f))
            out.fs.append(70)
    return out
