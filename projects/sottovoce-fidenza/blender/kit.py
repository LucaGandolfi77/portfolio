"""
Small modelling kit used by every script here. Runs inside Blender, headless:
    blender -b --factory-startup -P blender/bike.py
Blender axes: x east/right, y north/forward, z up. The game reads x, z, -y.
Writes models/<name>.svm: several named meshes, quantised and deflated (see js/render/models.js).
"""
import bpy, bmesh, json, math, os, random, struct, sys, zlib
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.environ.get('SOTTOVOCE_TMP', '/Volumes/PortableSSD/portfolio-fidenza-bici-tmp')
NAMES = ['plaster', 'plasterOld', 'brick', 'ashlar', 'louvre', 'planks', 'coppi', 'roller', 'trim', 'window', 'shop', 'fabric', 'sheet', 'hedge', 'dark', 'flat', 'enamel', 'chrome', 'skin', 'leather', 'cloth', 'hair', 'paint', 'glass', 'rubber']
METRES = dict(plaster=2.6, plasterOld=3.2, brick=1.04, ashlar=2.4, louvre=1, planks=1, coppi=1.6, roller=1, trim=2, window=1, shop=1, fabric=1.6, sheet=2, hedge=1.6, dark=1, flat=3, enamel=1, chrome=1, skin=1, leather=0.3, cloth=1, hair=1, paint=1, glass=1, rubber=1)
pi = math.pi
def rgb(h): return ((h >> 16) & 255, (h >> 8) & 255, h & 255)
def mix(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


class Mesh:
    """Faces with a colour, a surface, a part number and (optionally) their own texture coordinates."""
    def __init__(self, name): self.name = name; self.v = []; self.f = []; self.xf = Matrix.Identity(4); self.part = 0; self.glow = 0; self.tint = False
    def add(self, pts, faces, col, lay, uv=None, smooth=False, fit=False):
        b = len(self.v); self.v += [self.xf @ Vector(p) for p in pts]; c = rgb(col) if isinstance(col, int) else tuple(col)
        for k, f in enumerate(faces): self.f.append(dict(i=[b + q for q in f], c=c, l=NAMES.index(lay), s=smooth, uv=[uv[q] for q in f] if uv and not callable(uv) else (uv(k) if uv else None), p=self.part, g=255 if self.tint else self.glow, fit=fit))
        return b
    # ---- solids
    def box(self, x0, x1, y0, y1, z0, z1, col, lay, bottom=False):
        P = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        F = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)] + ([(3, 2, 1, 0)] if bottom or z0 > 0.02 else []); self.add(P, F, col, lay)
    def prism(self, poly, z0, z1, col, lay, top=None, cap=True, scale=1.0):
        """Upright extrusion of a plan polygon (counter-clockwise from above); scale tapers the top."""
        n = len(poly); cx = sum(p[0] for p in poly) / n; cy = sum(p[1] for p in poly) / n; Q = [(cx + (x - cx) * scale, cy + (y - cy) * scale) for x, y in poly]
        self.add([(x, y, z0) for x, y in poly] + [(x, y, z1) for x, y in Q], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], col, lay)
        if cap: self.add([(x, y, z1) for x, y in Q], [tuple(range(n))], col if top is None else top[0], lay if top is None else top[1])
    def lathe(self, prof, seg, col, lay, at=(0, 0, 0), a0=0.0, a1=2 * pi, axis=None, smooth=True, m=None, close=False):
        """Spins a profile [(radius, height)…] round z (or any axis)."""
        full = abs(a1 - a0 - 2 * pi) < 1e-4; R = Matrix.Translation(at) @ (axis.to_track_quat('Z', 'Y').to_matrix().to_4x4() if axis is not None else Matrix.Identity(4)); P = []; UV = []; m = m or METRES[lay]; run = 0; rm = max(r for r, _ in prof)
        for k, (r, h) in enumerate(prof):
            if k: run += math.hypot(r - prof[k - 1][0], h - prof[k - 1][1])
            for i in range(seg + 1): a = a0 + (a1 - a0) * i / seg; P.append(R @ Vector((r * math.cos(a), r * math.sin(a), h))); UV.append((a * rm / m, run / m))
        F = [(k * (seg + 1) + i, k * (seg + 1) + i + 1, (k + 1) * (seg + 1) + i + 1, (k + 1) * (seg + 1) + i) for k in range(len(prof) - 1) for i in range(seg)]
        self.add(P, F, col, lay, UV, smooth); return full
    def cyl(self, x, y, z0, z1, r, col, lay, seg=16, r1=None, cap=True, smooth=True):
        r1 = r if r1 is None else r1; self.lathe([(r, z0), (r1, z1)], seg, col, lay, (x, y, 0), smooth=smooth)
        if cap: self.add([(x + r1 * math.cos(2 * pi * i / seg), y + r1 * math.sin(2 * pi * i / seg), z1) for i in range(seg)], [tuple(range(seg))], col, lay)
    def tube(self, pts, r, col, lay, seg=8, caps=True, m=None, close=False):
        """Round tube along points; r may be a list."""
        P = [Vector(p) for p in pts]; n = len(P); rr = r if isinstance(r, (list, tuple)) else [r] * n; m = m or METRES[lay]; V = []; UV = []; run = 0; up = None
        for k in range(n):
            t = (P[(k + 1) % n] - P[k - 1]) if close else (P[min(k + 1, n - 1)] - P[max(k - 1, 0)]); t.normalize()
            if up is None: up = t.orthogonal()
            up = (up - t * up.dot(t)).normalized(); s = t.cross(up)
            if k: run += (P[k] - P[k - 1]).length
            for i in range(seg + 1): a = 2 * pi * i / seg; V.append(P[k] + (up * math.cos(a) + s * math.sin(a)) * rr[k]); UV.append((i / seg * 2 * pi * max(rr) / m, run / m))
        rows = n if close else n - 1; w = seg + 1; F = [(k * w + i, k * w + i + 1, ((k + 1) % n) * w + i + 1, ((k + 1) % n) * w + i) for k in range(rows) for i in range(seg)]; self.add(V, F, col, lay, UV, True)
        if caps and not close:
            for k, d in ((0, -1), (n - 1, 1)):
                ring = V[k * w:k * w + seg]; self.add(ring, [tuple(range(seg)) if d > 0 else tuple(range(seg - 1, -1, -1))], col, lay)
    def sphere(self, c, r, col, lay, seg=12, rings=8, squash=1.0): self.lathe([(max(1e-4, r * math.sin(pi * k / rings)), -r * squash * math.cos(pi * k / rings)) for k in range(rings + 1)], seg, col, lay, c)
    def wall(self, o, u, holes, w, z0, z1, col, lay, depth=0.3, reveal=None, back=None):
        """Flat wall from o along unit u (outside on its right), with holes [(outline [(s, z)…] , back(col, lay, fit, glow)|None)…] cut in it."""
        from mathutils.geometry import tessellate_polygon
        ux, uy = u; nx, ny = uy, -ux; P = lambda s, z, d=0.0: (o[0] + ux * s + nx * d, o[1] + uy * s + ny * d, z)
        loops = [[(0, z0), (w, z0), (w, z1), (0, z1)]] + [h[0] for h in holes]; flat = [q for l in loops for q in l]; tris = tessellate_polygon([[Vector((s, z, 0)) for s, z in l] for l in loops]); T = []
        for a, b, c in tris:
            A, B, C = flat[a], flat[b], flat[c]; cr = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
            if abs(cr) > 1e-9: T.append((a, b, c) if cr > 0 else (a, c, b))
        self.add([P(*q) for q in flat], T, col, lay)
        for h in holes:
            out = h[0]; n = len(out); rc, rl = reveal or (col, lay); ar = sum(out[i][0] * out[(i + 1) % n][1] - out[(i + 1) % n][0] * out[i][1] for i in range(n)); L = out if ar > 0 else out[::-1]; dd = h[2] if len(h) > 2 else depth
            self.add([P(*q) for q in L] + [P(*q, -dd) for q in L], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], rc, rl)
            bk = h[1]
            if bk:
                s0, s1 = min(q[0] for q in L), max(q[0] for q in L); a0, a1 = min(q[1] for q in L), max(q[1] for q in L); g = self.glow; self.glow = bk[3] if len(bk) > 3 else 0
                self.add([P(*q, -dd) for q in L], [tuple(range(n))], bk[0], bk[1], [((s - s0) / (s1 - s0), (z - a0) / (a1 - a0)) for s, z in L] if len(bk) > 2 and bk[2] else None); self.glow = g


def arch(cx, w, z0, spring, pointed=0.0, n=10):
    """Outline of a door or window: round (pointed=0) or pointed (0..1), counter-clockwise."""
    r = w / 2; pts = [(cx - r, z0), (cx + r, z0)]
    if pointed <= 0: return pts + [(cx + r * math.cos(pi * i / n), spring + r * math.sin(pi * i / n)) for i in range(n + 1)]
    R = r * (1 + pointed); top = math.acos((R - r) / R); right = [(cx + r - R + R * math.cos(top * i / n), spring + R * math.sin(top * i / n)) for i in range(n + 1)]
    return pts + right + [(2 * cx - s, z) for s, z in right[-2::-1]]
def ring(m, o, u, A, B, d, col, lay, dd=0.0):
    """Flat band between two outlines with the same number of points (B outside A), d metres in front of the wall, with an inner edge dd deep."""
    ux, uy = u; nx, ny = uy, -ux; P = lambda q, e: (o[0] + ux * q[0] + nx * e, o[1] + uy * q[0] + ny * e, q[1]); n = len(A); L = range(1, n) if n > 4 or True else range(n)
    m.add([P(q, d) for q in A] + [P(q, d) for q in B], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in L], col, lay)
    if dd: m.add([P(q, d) for q in A] + [P(q, d - dd) for q in A], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in L], col, lay)
    if d > 0: m.add([P(q, 0) for q in B] + [P(q, d) for q in B], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in L], col, lay)
def circle(cx, cz, r, n=20): return [(cx + r * math.cos(2 * pi * i / n), cz + r * math.sin(2 * pi * i / n)) for i in range(n)]
def rect(cx, w, z0, z1): return [(cx - w / 2, z0), (cx + w / 2, z0), (cx + w / 2, z1), (cx - w / 2, z1)]


def finish(m, ao=True, rays=28, reach=6.0, split=0.0, others=(), ground=True, crease=42, strength=1.0, slip=0.0, floor=0.0):
    """Weld, find normals, shade every corner with ambient occlusion. Returns arrays."""
    if split:
        bm = bmesh.new(); vs = [bm.verts.new(v) for v in m.v]; bm.verts.ensure_lookup_table(); lay = bm.faces.layers.int.new('k'); uvl = bm.loops.layers.uv.new('u')
        for k, f in enumerate(m.f):
            try: q = bm.faces.new([vs[i] for i in f['i']])
            except ValueError: continue
            q[lay] = k
            if f['uv']:
                for l, t in zip(q.loops, f['uv']): l[uvl].uv = t
        for _ in range(5):
            e = [e for e in bm.edges if e.calc_length() > split]
            if not e: break
            bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.verts.index_update(); V = [v.co.copy() for v in bm.verts]; F = [dict(m.f[q[lay]], i=[v.index for v in q.verts], uv=[tuple(l[uvl].uv) for l in q.loops] if m.f[q[lay]]['uv'] else None) for q in bm.faces]; bm.free()
    else: V, F = m.v, m.f
    key = {}; rep = [key.setdefault((round(v.x * 5000), round(v.y * 5000), round(v.z * 5000)), i) for i, v in enumerate(V)]; nf = []; at = {}
    for k, f in enumerate(F):
        n = Vector((0, 0, 0)); I = f['i']
        for a in range(len(I)): p, q = V[I[a]], V[I[(a + 1) % len(I)]]; n += Vector(((p.y - q.y) * (p.z + q.z), (p.z - q.z) * (p.x + q.x), (p.x - q.x) * (p.y + q.y)))
        area = n.length; nf.append((n / area if area > 1e-12 else Vector((0, 0, 1)), area))
        if f['s']:
            for i in I: at.setdefault(rep[i], []).append(k)
    tree = None
    if ao:
        vv = [tuple(v) for v in V]; ff = [tuple(f['i']) for f in F]
        for o in others: b = len(vv); vv += [tuple(v) for v in o.v]; ff += [tuple(b + i for i in f['i']) for f in o.f]
        if ground: b = len(vv); zz = min(v.z for v in V) if ground == 'low' else 0; vv += [(-900, -900, zz), (900, -900, zz), (900, 900, zz), (-900, 900, zz)]; ff.append((b, b + 1, b + 2, b + 3))
        tree = BVHTree.FromPolygons(vv, ff); rnd = random.Random(3); dirs = []
        for i in range(rays): r1 = (i + 0.5) / rays; ph = i * 2.39996; s = math.sqrt(r1); dirs.append((s * math.cos(ph), s * math.sin(ph), math.sqrt(1 - r1)))
    memo = {}; out = {}; pos = []; nor = []; uvs = []; col = []; dat = []; idx = []; cosc = math.cos(math.radians(crease))
    def shade(p, n):
        k = (round(p.x * 500), round(p.y * 500), round(p.z * 500), round(n.x * 9), round(n.y * 9), round(n.z * 9))
        if k in memo: return memo[k]
        t = n.orthogonal().normalized(); b = n.cross(t); o = p + n * min(0.01, reach * 0.004); s = 0.0
        for d in dirs:
            h = tree.ray_cast(o, t * d[0] + b * d[1] + n * d[2], reach); s += 1.0 if h[0] is None else min(1.0, h[3] / reach) ** 0.8 * 0.85
        memo[k] = max(floor, 1 - (1 - s / len(dirs)) * strength); return memo[k]
    for k, f in enumerate(F):
        n0, area = nf[k]
        if area < 1e-10: continue
        I = f['i']; lay = NAMES[f['l']]; mt = METRES[lay]; ids = []
        if abs(n0.z) > 0.95: T = None
        else: T = Vector((-n0.y, n0.x, 0)).normalized()
        ctr = sum((V[i] for i in I), Vector()) / len(I)
        for q, i in enumerate(I):
            p = V[i]; n = n0
            if f['s']:
                a = Vector((0, 0, 0))
                for g in at[rep[i]]:
                    if nf[g][0].dot(n0) > cosc: a += nf[g][0] * nf[g][1]
                n = a.normalized() if a.length > 1e-9 else n0
            uv = f['uv'][q] if f['uv'] else ((p.x / mt, p.y / mt) if T is None else (p.dot(T) / mt, p.dot(n0.cross(T)) / mt))
            e = ctr - p; s = shade(p + e * (min(.35, slip / max(e.length, 1e-6)) if slip else .02), n) if tree else 1.0; c = f['c']; K = (rep[i], round(n.x * 60), round(n.y * 60), round(n.z * 60), round(uv[0] * 400), round(uv[1] * 400), c, f['l'], f['p'], f['g'], round(s * 40))
            if K not in out: out[K] = len(pos); pos.append((p.x, p.z, -p.y)); nor.append((n.x, n.z, -n.y)); uvs.append(uv); col.append((*c, max(0, min(255, s * 255)))); dat.append((f['l'], 60 + f['p'] * 7 % 90, f['g'], f['p']))
            ids.append(out[K])
        for a in range(1, len(ids) - 1): idx += [ids[0], ids[a], ids[a + 1]]
    return dict(name=m.name, pos=np.array(pos, 'f4'), nor=np.array(nor, 'f4'), uv=np.array(uvs, 'f4'), col=np.array(col, 'f4'), dat=np.array(dat, 'u1'), idx=np.array(idx, 'u4'))


def save(name, meshes, extra=None):
    """[json length u32][json][attributes of every mesh, delta coded] then raw deflate."""
    head = dict(meshes=[], extra=extra or {}); body = b''
    for a in meshes:
        lo = a['pos'].min(0); hi = a['pos'].max(0); sp = max(float((hi - lo).max()), 1e-6); ulo = a['uv'].min(0); us = max(float((a['uv'].max(0) - ulo).max()), 1e-6); n = len(a['pos']); ni = len(a['idx'])
        d = lambda x: np.diff(x, axis=0, prepend=np.zeros_like(x[:1])); q = d(np.rint((a['pos'] - lo) / sp * 65535).astype('u2')); u = d(np.rint((a['uv'] - ulo) / us * 65535).astype('u2')); nn = d(np.rint(a['nor'] * 127).astype('i1')); c = d(np.rint(np.clip(a['col'], 0, 255)).astype('u1')); t = d(a['dat']); ix = np.diff(a['idx'].astype('i4'), prepend=0); zz = ((ix << 1) ^ (ix >> 31)).astype('u4')
        planes = lambda x: b''.join(x[:, k].tobytes() for k in range(x.shape[1])); hb = lambda x: b''.join(((x[:, k] & 255).astype('u1').tobytes() + (x[:, k] >> 8).astype('u1').tobytes()) for k in range(x.shape[1]))
        body += hb(q) + planes(nn) + hb(u) + planes(c) + planes(t) + b''.join(((zz >> s) & 255).astype('u1').tobytes() for s in (0, 8, 16)); head['meshes'].append(dict(name=a['name'], n=n, i=ni, lo=[round(float(v), 5) for v in lo], s=round(sp, 6), ulo=[round(float(v), 5) for v in ulo], us=round(us, 6)))
    j = json.dumps(head, separators=(',', ':')).encode(); z = zlib.compressobj(9, zlib.DEFLATED, -15); raw = z.compress(struct.pack('<I', len(j)) + j + body) + z.flush(); os.makedirs(f'{ROOT}/models', exist_ok=True); open(f'{ROOT}/models/{name}.svm', 'wb').write(raw)
    print(f'MODEL {name}: {len(raw) / 1024:.0f} kB', {m['name']: (m['n'], m['i'] // 3) for m in head['meshes']})
