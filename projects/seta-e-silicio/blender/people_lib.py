"""
Forme morbide per i personaggi di Seta e Silicio.

Ogni parte del corpo è un campo di distanza (SDF) fatto di ellissoidi, catene
e solidi di rotazione fusi con unioni morbide: niente spigoli da nascondere.
La superficie esce da OpenVDB (incluso in Blender), viene ridotta di triangoli
e riceve le normali dal gradiente del campo, così resta liscia anche con pochi
triangoli. Occhi, sopracciglia e bocca sono ritagli proiettati sul viso.

Riferimento del gioco: x a sinistra del personaggio, y in alto, z in avanti.
Tutte le ossa hanno orientamento di riposo identico (assi del mondo): le pose
di src/world/poses.ts valgono per qualunque personaggio.
"""
import math

import bpy
import numpy as np
import openvdb as vdb

F = np.float32
TAU = math.pi * 2


def V(*a):
    return np.array(a, dtype=F)


def lin(h):
    c = np.array([(h >> s) & 255 for s in (16, 8, 0)], dtype=F) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- campi

def ell(p, c, r):
    q = p - V(*c)
    r = V(*(r if hasattr(r, "__len__") else (r, r, r)))
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return np.where(k1 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def sub(a, b, k=0.0):
    return smax(a, -b, k)


def spline(pts, n=6):
    """Catmull-Rom su punti di qualunque dimensione (raggi compresi)."""
    P = [np.array(q, dtype=float) for q in pts]
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(n):
            t = j / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2])
    return np.array(out)


def chain(p, pts, n=5, flat=None):
    """Tubo morbido lungo punti (x, y, z, raggio). flat=(asse, fattore) lo schiaccia."""
    q = spline(pts, n)
    pp = p
    if flat:
        axis = V(*flat[0])
        axis = axis / np.linalg.norm(axis)
    best = np.full(p.shape[:-1], 1e9, dtype=F)
    for a, b in zip(q, q[1:]):
        A = a[:3].astype(F)
        ab = (b[:3] - a[:3]).astype(F)
        L = float(ab @ ab) or 1e-9
        t = np.clip(((pp - A) @ ab) / L, 0, 1)
        d = pp - A - t[..., None] * ab
        if flat:
            along = d @ axis
            d = d + (along * (1 / flat[1] - 1))[..., None] * axis
        best = np.minimum(best, np.linalg.norm(d, axis=-1) - (a[3] + (b[3] - a[3]) * t))
    return best


def loft(p, rows, k=0.012):
    """Solido a sezioni (y, cx, cz, rx, rz, esponente) interpolate lungo y."""
    rows = sorted(rows)
    q = spline(rows, 8)
    ys = np.maximum.accumulate(q[:, 0])
    y = p[..., 1]
    f = [np.interp(y, ys, q[:, i]).astype(F) for i in range(1, 6)]
    dx = np.abs(p[..., 0] - f[0]) / f[2]
    dz = np.abs(p[..., 2] - f[1]) / f[3]
    e = f[4]
    rad = (dx ** e + dz ** e + 1e-9) ** (1 / e)
    side = (rad - 1) * np.minimum(f[2], f[3])
    cap = np.maximum(y - ys[-1], ys[0] - y)
    return smax(side, cap, k)


def rotate(p, c, rx=0.0, ry=0.0, rz=0.0):
    """Porta i punti nel riferimento di un pezzo ruotato attorno a c."""
    q = p - V(*c)
    for ang, (i, j) in ((-rz, (0, 1)), (-ry, (2, 0)), (-rx, (1, 2))):
        if ang:
            s, co = math.sin(ang), math.cos(ang)
            a, b = q[..., i].copy(), q[..., j].copy()
            q = q.copy()
            q[..., i], q[..., j] = a * co - b * s, a * s + b * co
    return q


def rbox(q, h, r):
    d = np.abs(q) - (V(*h) - r)
    return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - r


def grad(f, p, h=0.0012):
    out = np.zeros_like(p)
    for i in range(3):
        e = np.zeros(3, dtype=F)
        e[i] = h
        out[:, i] = f(p + e) - f(p - e)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


def noise(p, s=1.0):
    q = p * s
    x, y, z = q[..., 0], q[..., 1], q[..., 2]
    return (np.sin(x * 1.7 + 1.3 * np.sin(y * 2.1 + 0.7)) + np.sin(y * 1.9 + 1.1 * np.sin(z * 2.3 + 1.9))
            + np.sin(z * 2.2 + 1.2 * np.sin(x * 1.6 + 2.8))) / 3


# ---------------------------------------------------------------- pezzi

class Part:
    def __init__(self, v, t, n, col, w, mat):
        self.v, self.t, self.n, self.col, self.w, self.mat = v, t, n, col, w, mat


class Person:
    """Raccoglie le parti di un personaggio e le unisce in una sola mesh con pelle."""

    def __init__(self, cid, bones):
        self.id = cid
        self.bones = bones            # nome -> (padre, testa xyz)
        self.names = list(bones)
        self.parts = []
        self.fields = []              # campi per l'occlusione fra le parti

    def weights(self, table):
        """dict osso -> array  →  matrice normalizzata"""
        n = len(next(iter(table.values())))
        m = np.zeros((n, len(self.names)), dtype=F)
        for b, w in table.items():
            m[:, self.names.index(b)] += w
        keep = np.argsort(-m, axis=1)[:, :4]
        mask = np.zeros_like(m)
        np.put_along_axis(mask, keep, 1, axis=1)
        m *= mask
        return m / np.maximum(m.sum(1, keepdims=True), 1e-9)

    def solid(self, f, lo, hi, voxel, tris, color, weight, mat="soft", ao=True):
        lo, hi = np.array(lo, dtype=float), np.array(hi, dtype=float)
        n = np.ceil((hi - lo) / voxel).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * voxel for i in range(3)]
        G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).astype(F)
        D = np.concatenate([f(s) for s in np.array_split(G, max(1, G.size // 1500000))], 0)
        g = vdb.FloatGrid(1.0)
        g.copyFromArray(np.clip(D, -4 * voxel, 4 * voxel).astype(F))
        pts, quads = g.convertToQuads(0.0)
        v = (pts * voxel + lo).astype(F)
        me = bpy.data.meshes.new("tmp")
        me.from_pydata(v.tolist(), [], quads[:, ::-1].tolist())
        ob = bpy.data.objects.new("tmp", me)
        bpy.context.scene.collection.objects.link(ob)
        m = ob.modifiers.new("d", "DECIMATE")
        m.ratio = min(1.0, tris / (2 * len(quads)))
        tm = ob.modifiers.new("t", "TRIANGULATE")
        tm.quad_method = "SHORTEST_DIAGONAL"
        ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        v = np.zeros(len(ev.vertices) * 3, dtype=F)
        ev.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        t = np.zeros(len(ev.polygons) * 3, dtype=np.int32)
        ev.polygons.foreach_get("vertices", t)
        t = t.reshape(-1, 3)
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
        for _ in range(3):
            v = v - grad(f, v) * np.clip(f(v), -0.006, 0.006)[:, None]
        nrm = grad(f, v, 0.0025)
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        if (fn * nrm[t].mean(1)).sum() < 0:
            t = t[:, ::-1]
        if ao:
            self.fields.append(f)
        self.parts.append(Part(v, t, nrm, color(v, nrm).astype(F), self.weights(weight(v)), mat))
        return self.parts[-1]

    def decal(self, surf, uv, tris, color, weight, lift, mat="soft", z0=0.3):
        """Ritaglio piatto (x, y) appoggiato sulla superficie vista di fronte."""
        uv = np.array(uv, dtype=F)
        v = np.column_stack([uv[:, 0], uv[:, 1], np.full(len(uv), z0, dtype=F)]).astype(F)
        for _ in range(60):
            v[:, 2] -= np.clip(surf(v), -0.02, 0.02) * 0.8
        n = grad(surf, v, 0.004)
        v = v + n * lift + V(0, 0, 1) * lift * 0.5
        t = np.array(tris, dtype=np.int32)
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        t = np.where((fn[:, 2] < 0)[:, None], t[:, ::-1], t)
        col = np.broadcast_to(color, (len(v), 3)).astype(F).copy()
        w = {b: np.full(len(v), x, dtype=F) for b, x in weight.items()}
        self.parts.append(Part(v, t, n, col, self.weights(w), mat))
        self.parts[-1].flat = True
        return self.parts[-1]

    def scatter(self, part, f, shape, spacing, color, weight, lift=0.0012, keep=None, seed=3, mat="soft"):
        """Motivi stampati: figurine piatte sparse con regolarità sulla stoffa."""
        rng = np.random.default_rng(seed)
        a, b, c = (part.v[part.t[:, i]] for i in range(3))
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        pick = rng.choice(len(area), 6000, p=area / area.sum())
        r1, r2 = np.sqrt(rng.random((6000, 1))), rng.random((6000, 1))
        pts = ((1 - r1) * a[pick] + r1 * (1 - r2) * b[pick] + r1 * r2 * c[pick]).astype(F)
        if keep is not None:
            pts = pts[keep(pts)]
        got = []
        for q in pts:
            if all(np.linalg.norm(q - g) > spacing for g in got):
                got.append(q)
        got = np.array(got, dtype=F)
        n = grad(f, got, 0.004)
        up = V(0, 1, 0) - n * n[:, 1:2]
        up /= np.maximum(np.linalg.norm(up, axis=1, keepdims=True), 1e-6)
        side = np.cross(up, n)
        uv, tr = shape
        vs, ts = [], []
        for i in range(len(got)):
            ang = rng.random() * TAU
            for x, y in uv:
                u, w = x * math.cos(ang) - y * math.sin(ang), x * math.sin(ang) + y * math.cos(ang)
                vs.append(got[i] + side[i] * u + up[i] * w)
            ts += [(p + i * len(uv), q + i * len(uv), r + i * len(uv)) for p, q, r in tr]
        v = np.array(vs, dtype=F)
        for _ in range(3):
            v = v - grad(f, v) * np.clip(f(v), -.01, .01)[:, None]
        nn = grad(f, v, 0.004)
        v = v + nn * lift
        t = np.array(ts, dtype=np.int32)
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        t = np.where(((fn * nn[t[:, 0]]).sum(1) < 0)[:, None], t[:, ::-1], t)
        col = np.broadcast_to(color, (len(v), 3)).astype(F).copy()
        self.parts.append(Part(v, t, nn, col, self.weights(weight(v)), mat))

    def bake(self):
        """Ombreggiatura dipinta: occlusione dal campo, luce calda dall'alto."""
        for part in self.parts:
            if getattr(part, "flat", False):
                continue
            occ = np.zeros(len(part.v), dtype=F)
            for h, k in ((0.018, 0.9), (0.05, 0.7), (0.11, 0.5)):
                q = part.v + part.n * h
                d = np.full(len(q), h, dtype=F)
                for f in self.fields:
                    d = np.minimum(d, f(q))
                occ += k * np.clip(1 - d / h, 0, 1)
            shade = np.clip(1 - occ * 0.33, 0.5, 1)
            tint = np.stack([shade ** 0.82, shade, shade ** 1.06], -1)   # le ombre restano calde
            up = 0.95 + 0.07 * np.clip(part.n[:, 1], -1, 1)
            part.col = np.clip(part.col * tint * up[:, None], 0, 1)

    def export(self, path, mats):
        self.bake()
        used = [m for m in mats if any(p.mat == m for p in self.parts)]
        vs, ts, ns, cs, ws, mi = [], [], [], [], [], []
        off = 0
        for p in sorted(self.parts, key=lambda p: used.index(p.mat)):
            vs.append(p.v); ns.append(p.n); cs.append(p.col); ws.append(p.w)
            ts.append(p.t + off); mi += [used.index(p.mat)] * len(p.t)
            off += len(p.v)
        v, t, n, c, w = (np.concatenate(x) for x in (vs, ts, ns, cs, ws))
        b = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], -1)      # gioco -> Blender
        me = bpy.data.meshes.new(f"{self.id}-mesh")
        me.from_pydata(b(v).tolist(), [], t.tolist())
        me.polygons.foreach_set("material_index", mi)
        me.polygons.foreach_set("use_smooth", [True] * len(t))
        for m in used:
            me.materials.append(mats[m])
        me.normals_split_custom_set_from_vertices(b(n).tolist())
        at = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.column_stack([c, np.ones(len(c))]).ravel())
        ob = bpy.data.objects.new(f"{self.id}-body", me)
        sc = bpy.context.scene.collection
        sc.objects.link(ob)
        arm = bpy.data.armatures.new(f"{self.id}-rig")
        ao = bpy.data.objects.new(self.id, arm)
        sc.objects.link(ao)
        bpy.context.view_layer.objects.active = ao
        bpy.ops.object.mode_set(mode="EDIT")
        for name, (parent, head) in self.bones.items():
            e = arm.edit_bones.new(name)
            e.head = (head[0], -head[2], head[1])
            e.tail = (head[0], -head[2], head[1] + 0.05)
            e.roll = 0
            if parent:
                e.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        for i, name in enumerate(self.names):
            idx = np.nonzero(w[:, i] > 0.004)[0]
            g = ob.vertex_groups.new(name=name)
            for j in idx:
                g.add([int(j)], float(w[j, i]), "REPLACE")
        ob.parent = ao
        ob.modifiers.new("a", "ARMATURE").object = ao
        for o in bpy.context.scene.objects:
            o.select_set(o in (ob, ao))
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=False,
                                  export_normals=True, export_texcoords=False, export_animations=False,
                                  export_skins=True, export_def_bones=False, export_vertex_color="NAME",
                                  export_vertex_color_name="Col", export_all_vertex_colors=False)
        print(f"[people] {self.id}: {len(t)} triangoli, {len(v)} vertici, materiali {used}", flush=True)
        bpy.data.objects.remove(ob)
        bpy.data.objects.remove(ao)


# ---------------------------------------------------------------- ritagli del viso

def disc(cx, cy, rx, ry, rings=3, seg=22, power=2.0, tilt=0.0):
    """Ellisse (o mandorla morbida) come ventaglio di anelli."""
    uv, tr = [(cx, cy)], []
    for r in range(1, rings + 1):
        for i in range(seg):
            a = TAU * i / seg
            ca, sa = math.cos(a), math.sin(a)
            x = math.copysign(abs(ca) ** (2 / power), ca) * rx * r / rings
            y = math.copysign(abs(sa) ** (2 / power), sa) * ry * r / rings
            uv.append((cx + x * math.cos(tilt) - y * math.sin(tilt), cy + x * math.sin(tilt) + y * math.cos(tilt)))
    for i in range(seg):
        j = (i + 1) % seg
        tr.append((0, 1 + i, 1 + j))
        for r in range(rings - 1):
            a, b = 1 + r * seg, 1 + (r + 1) * seg
            tr += [(a + i, b + i, b + j), (a + i, b + j, a + j)]
    return uv, tr


def flower(r, petals=5):
    """Fiorellino a petali tondi con vallette nette, un solo ventaglio."""
    uv = [(0, 0)]
    for i in range(petals):
        for da, k in ((0, .50), (.22, .90), (.5, 1.0), (.78, .90)):
            a = TAU * (i + da) / petals
            uv.append((math.cos(a) * r * k, math.sin(a) * r * k))
    n = len(uv) - 1
    return uv, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]


def stroke(pts, n=5):
    """Pennellata: punti (x, y, mezza larghezza), estremità affusolate."""
    q = spline(pts, n)
    uv, tr = [], []
    for i, a in enumerate(q):
        d = q[min(i + 1, len(q) - 1)][:2] - q[max(i - 1, 0)][:2]
        d = d / (np.linalg.norm(d) or 1)
        for s in (-1, 1):
            uv.append((a[0] - d[1] * s * a[2], a[1] + d[0] * s * a[2]))
        if i:
            k = 2 * i
            tr += [(k - 2, k - 1, k + 1), (k - 2, k + 1, k)]
    return uv, tr
