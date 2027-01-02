"""Sculpting with distance fields, for people and cars. A shape is a function d(x, y, z): negative inside, positive outside.
It is meshed very finely, reduced, and the light version keeps the true normals and shade of the fine one ("baking", but on corners
instead of pictures: no texture to download). Runs inside Blender; used by figures.py and cars.py."""
from kit import *
import openvdb

# ---------------------------------------------------------------- shapes. Centres and sizes in metres; ax mirrors left and right
def ell(c, r):
    c = np.asarray(c, 'f4'); r = np.asarray(r, 'f4')
    def f(x, y, z):
        a, b, d = x - c[0], y - c[1], z - c[2]; k0 = np.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2); k1 = np.sqrt((a / r[0] ** 2) ** 2 + (b / r[1] ** 2) ** 2 + (d / r[2] ** 2) ** 2)
        return np.where(k1 < 1e-5, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-5))
    return f
def cap(a, b, ra, rb=None, sq=(1, 1, 1)):
    """Tapered capsule; sq flattens it along an axis."""
    a = np.asarray(a, 'f4'); b = np.asarray(b, 'f4'); rb = ra if rb is None else rb; s = np.asarray(sq, 'f4'); u = (b - a) / s; L = max(float(u @ u), 1e-9); m = float(s.min())
    def f(x, y, z):
        p = ((x - a[0]) / s[0], (y - a[1]) / s[1], (z - a[2]) / s[2]); t = np.clip((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / L, 0, 1)
        return (np.sqrt((p[0] - u[0] * t) ** 2 + (p[1] - u[1] * t) ** 2 + (p[2] - u[2] * t) ** 2) - (ra + (rb - ra) * t)) * m
    return f
def chain(P, R, k=.0, sq=(1, 1, 1)):
    """Capsules one after the other."""
    return union([cap(P[i], P[i + 1], R[i], R[i + 1], sq) for i in range(len(P) - 1)], k)
def box(c, h, r=.01):
    def f(x, y, z):
        q = [np.abs(v - c[i]) - (h[i] - r) for i, v in enumerate((x, y, z))]; return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
    return f
def smin(a, b, k):
    if np.ndim(k) == 0 and k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def union(fs, k=.02):
    def f(x, y, z):
        d = fs[0](x, y, z)
        for g in fs[1:]: d = smin(d, g(x, y, z), k)
        return d
    return f
def cut(f, g, k=.005): return lambda x, y, z: smax(f(x, y, z), -g(x, y, z), k)
def keep(f, g, k=.005): return lambda x, y, z: smax(f(x, y, z), g(x, y, z), k)
def both(f): return lambda x, y, z: f(np.abs(x), y, z)
def grow(f, r): return (lambda x, y, z: f(x, y, z) - r(x, y, z)) if callable(r) else (lambda x, y, z: f(x, y, z) - r)
def above(h): return lambda x, y, z: h - z
def below(h): return lambda x, y, z: z - h
def bump(t, c, w): return np.exp(-((t - c) / w) ** 2)
def ramp(a, b, t): t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def warp(x, y, z, s=0.): return np.sin(x * 23 + y * 11 + s) + np.sin(y * 19 - z * 13 + s * 1.7) + .7 * np.sin(z * 29 + x * 17 + s * 2.3)
def poly2(P):
    """Distance to a closed outline in two coordinates, for silhouettes."""
    P = np.asarray(P, 'f4'); Q = np.roll(P, -1, 0)
    def f(u, v):
        d = np.full(np.broadcast(u, v).shape, 1e9, 'f4'); ins = np.zeros(d.shape, bool)
        for (ax, ay), (bx, by) in zip(P, Q):
            ex, ey = bx - ax, by - ay; wx, wy = u - ax, v - ay; t = np.clip((wx * ex + wy * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1); d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
            if ay != by: ins ^= ((ay > v) != (by > v)) & (u < (bx - ax) * (v - ay) / (by - ay) + ax)
        d = np.sqrt(d); return np.where(ins, -d, d)
    return f
def table2(P, h=.004, pad=.7):
    """The same distance, worked out once on a fine grid and looked up: for outlines asked about millions of times."""
    A = np.asarray(P); lo = A.min(0) - pad; n = np.ceil((A.max(0) + pad - lo) / h).astype(int) + 2; G = poly2(P)(*np.meshgrid(lo[0] + np.arange(n[0]) * h, lo[1] + np.arange(n[1]) * h, indexing='ij')).astype('f4')
    def f(u, v): a = np.clip((u - lo[0]) / h, 0, n[0] - 1.001); b = np.clip((v - lo[1]) / h, 0, n[1] - 1.001); i = a.astype('i4'); j = b.astype('i4'); a = a - i; b = b - j; return (G[i, j] * (1 - a) + G[i + 1, j] * a) * (1 - b) + (G[i, j + 1] * (1 - a) + G[i + 1, j + 1] * a) * b
    return f
def smooth_line(P, n=8, closed=False):
    """Catmull-Rom through 2D or 3D points."""
    P = [np.asarray(p, 'f8') for p in P]; N = len(P); o = []
    for i in range(N if closed else N - 1):
        g = (lambda j: P[j % N]) if closed else (lambda j: P[min(max(j, 0), N - 1)]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o if closed else o + [P[-1]]

# ---------------------------------------------------------------- from field to mesh
def normals(f, P, e=.0012):
    x, y, z = P.T.astype('f4'); N = np.stack([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], 1); return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def fine(f, lo, hi, vox):
    """Dense quads. Space is first looked at in blocks: only those near the surface are worked out."""
    lo = np.asarray(lo, 'f8') - vox * 3; n = np.ceil((np.asarray(hi) + vox * 3 - lo) / vox).astype(int) + 1; B = 8; nb = -(-n // B); A = np.full(tuple(nb * B), 1, 'f4'); c = [lo[i] + (np.arange(nb[i]) * B + (B - 1) / 2) * vox for i in range(3)]
    G = np.stack(np.meshgrid(*c, indexing='ij'), -1).reshape(-1, 3).astype('f4'); d = f(*G.T); near = np.abs(d) < vox * B * 1.9; I = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3); q = np.arange(B)
    A = np.repeat(np.repeat(np.repeat(np.where(d < 0, -1, 1).reshape(nb).astype('f4'), B, 0), B, 1), B, 2); off = np.stack(np.meshgrid(q, q, q, indexing='ij'), -1).reshape(-1, 3)
    for s in range(0, int(near.sum()), 1500):
        J = I[near][s:s + 1500]; K = (J[:, None, :] * B + off[None]).reshape(-1, 3); A[K[:, 0], K[:, 1], K[:, 2]] = f(*(lo + K * vox).astype('f4').T)
    g = openvdb.FloatGrid(1.0); g.copyFromArray(A); p, quads = g.convertToQuads(0.0); return p * vox + lo, quads
def reduce(P, Q, tris, weight=None, sym=False):
    """Blender's collapse; weight (0..1 on corners) says where detail must stay."""
    me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], Q.tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / (len(Q) * 2)); d.use_collapse_triangulate = True
    if sym: d.use_symmetry = True; d.symmetry_axis = 'X'
    if weight is not None:
        vg = o.vertex_groups.new(name='w'); w = np.round((1 - weight * .85) * 10).astype(int)
        for k in range(11): ids = np.nonzero(w == k)[0]; len(ids) and vg.add(ids.tolist(), k / 10, 'REPLACE')
        d.vertex_group = 'w'; d.vertex_group_factor = 2.0
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; e.calc_loop_triangles(); V = np.empty(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', V); T = np.empty(len(e.loop_triangles) * 3, 'i4'); e.loop_triangles.foreach_get('vertices', T); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return V.reshape(-1, 3).astype('f8'), T.reshape(-1, 3)

def slice_z(P, T, z, longest=9):
    """Cuts triangles along a level, so that a change of colour there is a clean line; very long edges are halved."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in P.tolist()]; [bm.faces.new([vs[i] for i in t]) for t in T.tolist() if len(set(t)) == 3]; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1), dist=.002)
    for _ in range(2): e = [e for e in bm.edges if e.calc_length() > longest]; e and bmesh.ops.subdivide_edges(bm, edges=e, cuts=1)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update(); P = np.array([tuple(v.co) for v in bm.verts]); T = np.array([[v.index for v in f.verts] for f in bm.faces], 'i4'); bm.free(); return P, T
class Model:
    """Corners with everything the game wants to know, near and far versions side by side.
    code: 255 first tint (coat, paint), 241 legs, 242 skin, 243 hair, 244 second tint; 247 tail lamp, 248 headlamp, 250 glowing glass; 0 own colour."""
    def __init__(self, name): self.name = name; self.near = []; self.far = []; self.mirror = False; self.fields = []
    def put(self, P, N, T, col, lay, code=0, part=0, uv=None, far=True, near=True, flat=False):
        P = np.asarray(P, 'f8').reshape(-1, 3); T = np.asarray(T, 'i4').reshape(-1, 3); n = len(P); c = np.broadcast_to(np.asarray(rgb(col) if isinstance(col, int) else col, 'f4'), (n, 3)).copy(); pt = np.broadcast_to(np.asarray(part), (n,)).copy()
        if N is None: N = smooth_normals(P, T)
        uv = np.zeros((n, 2)) if uv is None else np.asarray(uv); rec = [(P, np.asarray(N), T, c, lay, code, pt, uv, flat)]
        for L, on in ((self.near, near), (self.far, far)):
            if on: L += rec
    def sculpt(self, f, lo, hi, vox, tris, far, col, lay, code=0, part=0, weight=None, paint=None, mirror=False, uv=None, sym=False, split=None, push=2, flat=False):
        """Meshes a field. paint(P) gives a multiplier for the colour; mirror adds the left copy (parts one lower); split(centres) drops triangles."""
        V, Q = fine(f, lo, hi, vox); made = {}
        for where, n in (('near', tris), ('far', far)):
            if not n: continue
            P, T = reduce(V, Q, n, None if weight is None else weight(V), sym); N = normals(f, P)
            for _ in range(push): P = P - N * np.clip(f(*P.T.astype('f4')), -.01, .01)[:, None]
            N = normals(f, P)
            if split is not None: T = T[split(P[T].mean(1))]
            used = np.unique(T); m = np.full(len(P), -1); m[used] = np.arange(len(used)); P, N, T = P[used], N[used], m[T]; c = np.broadcast_to(np.asarray(rgb(col) if isinstance(col, int) else col, "f4"), P.shape).copy()
            if paint is not None: w = paint(P); c = np.clip(c * (w if w.ndim == 2 else w[:, None]), 0, 255)
            U = uv(P, N) if uv else None; pt = part(P) if callable(part) else part; a = dict(far=where == 'far', near=where == 'near', flat=flat); self.put(P, N, T, c, lay, code, pt, U, **a); made[where] = (P, N, T); print('  ', self.name, lay, code, where, 'asked', n, 'got', len(T), 'from', len(Q) * 2) if os.environ.get('SAY') else None
            if mirror: M = np.array([-1, 1, 1]); self.put(P * M, N * M, T[:, ::-1], c, lay, code, np.asarray(pt) - 1, U, **a)
        return made
    def decal(self, hit, outline, col, lay, code=0, part=0, axis=1, sign=1, lift=.0012, step=0, far=False, near=True, holes=(), glow=None):
        """A flat drawing laid on the surface: outline [(u, v)...] seen along an axis. hit(u, v) gives the depth and normal there."""
        from mathutils.geometry import delaunay_2d_cdt
        fine_ = lambda P: P if not step else [tuple(np.asarray(a) + (np.asarray(b) - np.asarray(a)) * k / n) for a, b in zip(P, list(P[1:]) + [P[0]]) for n in [max(1, int(math.dist(a, b) / step + .5))] for k in range(n)]
        outline = fine_(outline); holes = [fine_(h) for h in holes]; pts = [Vector(p) for p in outline]; E = [(i, (i + 1) % len(pts)) for i in range(len(pts))]; loops = [list(range(len(pts)))]
        for h in holes: b = len(pts); pts += [Vector(p) for p in h]; E += [(b + i, b + (i + 1) % len(h)) for i in range(len(h))]; loops.append([b + i for i in range(len(h))])
        ins = poly2(outline); hs = [poly2(h) for h in holes]
        if step:
            A = np.array([tuple(p) for p in pts]); gu = np.arange(A[:, 0].min() + step / 2, A[:, 0].max(), step); gv = np.arange(A[:, 1].min() + step / 2, A[:, 1].max(), step)
            if len(gu) and len(gv): g = np.stack(np.meshgrid(gu, gv, indexing='ij'), -1).reshape(-1, 2); ok = ins(g[:, 0], g[:, 1]) < -step * .35; [np.logical_and(ok, h(g[:, 0], g[:, 1]) > step * .35, out=ok) for h in hs]; pts += [Vector(p) for p in g[ok]]
        V, _, F, *_ = delaunay_2d_cdt(pts, E, [], 0, 1e-6); U = np.array([tuple(v) for v in V]); T = np.array([t for t in F if len(t) == 3], 'i4'); c = U[T].mean(1); ok = ins(c[:, 0], c[:, 1]) < 0; [np.logical_and(ok, h(c[:, 0], c[:, 1]) > 0, out=ok) for h in hs]; T = T[ok]
        if not len(T): return
        D, N = hit(U[:, 0], U[:, 1]); P = np.empty((len(U), 3)); o = [0, 1, 2]; o.remove(axis); P[:, o[0]] = U[:, 0]; P[:, o[1]] = U[:, 1]; P[:, axis] = D; P = P + N * lift; a, b, e = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; flip = np.cross(b - a, e - a)[:, axis] * sign < 0; T[flip] = T[flip][:, ::-1]; used = np.unique(T); m = np.full(len(P), -1); m[used] = np.arange(len(used)); self.put(P[used], N[used], m[T], col, lay, code, part, None, far, near, True)
    def solid(self, m, part=None, code=None, far=True, near=True, flat=False):
        """Takes over a kit Mesh (tubes, lathes, boxes) with its own colours."""
        byl = {}
        for f in m.f: byl.setdefault((f['c'], f['l'], f['g'], f['p'], f['s']), []).append(f['i'])
        for (c, l, g, p, s), F in byl.items():
            T = np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)], 'i4'); V = np.array([tuple(v) for v in m.v]); P = V[T.reshape(-1)]; T = np.arange(len(P)).reshape(-1, 3)
            if s: k = {}; I = np.array([k.setdefault(tuple(np.round(q, 5)), len(k)) for q in P]); P = np.array(list(k.keys())); T = I.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
            self.put(P, None, T, c, NAMES[l], g if code is None else code, p if part is None else part, None, far, near, flat)
    def bake(self, far=False, reach=.2, rays=40, strength=1.0, ground=False, name=None, order=True, off=.004):
        """Joins all groups, works out the shade of every corner against the whole figure."""
        L = self.far if far else self.near; b = 0; T = []; lay = []; code = []
        S_ = []   # drawings laid on the skin must not darken it
        for P, N, t, c, l, g, pt, uv, flat in L: T.append(t + b); S_ += [] if flat else [t + b]; b += len(P); lay += [NAMES.index(l)] * len(P); code += [g] * len(P)
        P, N, C, pt, uv = (np.concatenate([q[i] for q in L]) for i in (0, 1, 3, 6, 7)); T = np.concatenate(T); vv = [tuple(v) for v in P]; ff = [tuple(int(i) for i in t) for t in np.concatenate(S_)]
        if ground: k = len(vv); vv += [(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)]; ff += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        tree = BVHTree.FromPolygons(vv, ff); dirs = [(math.sqrt((i + .5) / rays) * math.cos(i * 2.39996), math.sqrt((i + .5) / rays) * math.sin(i * 2.39996), math.sqrt(1 - (i + .5) / rays)) for i in range(rays)]; ao = np.empty(len(P))
        for i in range(len(P)):
            n = Vector(N[i]); t = n.orthogonal().normalized(); u = n.cross(t); o = Vector(P[i]) + n * off; s = 0
            for d in dirs: h = tree.ray_cast(o, t * d[0] + u * d[1] + n * d[2], reach); s += 1 if h[0] is None else (h[3] / reach) ** .8 * .85
            ao[i] = 1 - (1 - s / rays) * strength
        if order: P, N, C, uv, ao, pt, lay, code, T = tidy(P, N, C, uv, ao, pt, np.array(lay), np.array(code), T)
        dat = np.stack([lay, 60 + pt * 7 % 90, code, pt], 1).astype('u1'); g = np.array([1, 1, -1.]); return dict(name=name or self.name + ('_far' if far else ''), pos=(P[:, [0, 2, 1]] * g).astype('f4'), nor=(N[:, [0, 2, 1]] * g).astype('f4'), uv=uv.astype('f4'), col=np.concatenate([C, np.clip(ao, 0, 1)[:, None] * 255], 1).astype('f4'), dat=dat, idx=T.reshape(-1).astype('u4'))
def smooth_normals(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], n) for k in range(3)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def tidy(P, N, C, uv, ao, pt, lay, code, T):
    """Neighbours in space become neighbours in the file: it packs much smaller."""
    lo = P.min(0); q = ((P - lo) / max(np.ptp(P, 0).max(), 1e-9) * 255).astype('i8'); key = (lay.astype('i8') * 256 + code) << 24
    for b in range(8): key |= sum(((q[:, a] >> b) & 1) << (b * 3 + a) for a in range(3))
    o = np.argsort(key, kind='stable'); inv = np.empty(len(o), 'i8'); inv[o] = np.arange(len(o)); T = inv[T]; r = T.argmin(1); T = np.stack([T[np.arange(len(T)), (r + k) % 3] for k in range(3)], 1); T = T[np.lexsort((T[:, 1], T[:, 0]))]; return P[o], N[o], C[o], uv[o], ao[o], pt[o], lay[o], code[o], T
def spread(script, names, save_as, pack, together=6):
    """Works on several figures at once, each in its own Blender, then writes them in one file."""
    import pickle, subprocess, tempfile
    with tempfile.TemporaryDirectory() as tmp:
        todo = list(names); run = []
        while todo or run:
            while todo and len(run) < together: n = todo.pop(0); out = os.path.join(tmp, n + '.pkl'); run.append((n, subprocess.Popen([bpy.app.binary_path, '-b', '--factory-startup', '--threads', '2', '--python-exit-code', '1', '-P', script, '--', '--part', n, out], stdout=subprocess.DEVNULL)))
            n, p = run.pop(0); assert p.wait() == 0, f'{n} failed: try  blender -b --factory-startup -P {script} -- --part {n} out.pkl'; print('  done', n)
        got = {n: pickle.load(open(os.path.join(tmp, n + '.pkl'), 'rb')) for n in names}
    pack(got)
def one_part(make):
    import pickle; a = sys.argv[sys.argv.index('--') + 1:]; r = make(a[1]); pickle.dump(r, open(a[2], 'wb'))
def hitter(f, axis=1, sign=1, start=1.0, n=70, span=2.0):
    """Looks along an axis from outside and finds where a field's surface is."""
    def hit(u, v):
        u = np.asarray(u, 'f4'); v = np.asarray(v, 'f4'); d = np.full(u.shape, start * sign, 'f4'); q = lambda d: (u, d, v) if axis == 1 else (d, u, v) if axis == 0 else (u, v, d)
        for _ in range(n): s = f(*q(d)); d = np.where(np.abs(start * sign - d) < span, d - sign * np.clip(s, -.02, .12) * .8, d)
        P = np.stack(q(d), 1); return d.astype('f8'), normals(f, P)
    return hit
