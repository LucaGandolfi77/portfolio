"""Mesh kit: parts in game space (y up), one bucket per chunk, box-projected uv in metres."""
import math, random
import bmesh, bpy
from mathutils import Matrix, Vector, Euler, noise as mnoise
from textures import LAYERS
SIZE = {'plaster': 3, 'paper1': 1.5, 'paper2': 1.7, 'paper3': 1.2, 'parquet': 1.7, 'wood': 1.3, 'checker': 1.3, 'tile': 1.4, 'bathtile': 1.1, 'fabric': .7, 'rug': 1, 'metal': 1.4, 'asphalt': 5, 'paving': 2.4,
        'brick': 1.5, 'stucco': 3.4, 'grass': 2.6, 'bark': 1.1, 'leaf': .9, 'paper': .6, 'lino': 2.0, 'rackface': 1.3, 'books': 1.1, 'rust': 1.2}
AVG = {'plaster': .68, 'paper1': .45, 'paper2': .42, 'paper3': .42, 'parquet': .2, 'wood': .18, 'checker': .4, 'tile': .7, 'bathtile': .7, 'fabric': .6, 'rug': .25, 'metal': .55, 'asphalt': .13, 'paving': .32, 'brick': .22,
       'stucco': .55, 'grass': .12, 'bark': .15, 'leaf': .13, 'paper': .55, 'lino': .38, 'rackface': .22, 'books': .18, 'rust': .22}


class Bucket:
    def __init__(s): s.v, s.f, s.uv, s.at, s.sm = [], [], [], [], []


class Kit:
    """collects faces: at = (layer, emit, tint) per face"""
    def __init__(s):
        s.lit, s.vlit = Bucket(), Bucket(); s.M = Matrix(); s.b = s.lit; s.rnd = random.Random(1)

    def put(s, vs, fs, mat, tint=(1, 1, 1), emit=0, uv=None, smooth=True, scale=None, vt=None):
        b = s.b; o = len(b.v); L = LAYERS.index(mat); k = 1 / (scale or SIZE[mat]); vs = [Vector(v) for v in vs]
        b.v += [tuple(s.M @ v) for v in vs]
        flip = s.M.determinant() < 0
        for n, f in enumerate(fs):
            f = list(f)
            if uv: u = [uv[i] for i in f] if isinstance(uv, list) and len(uv) == len(vs) else uv[n]
            else:
                a = vs[f[1]] - vs[f[0]]; no = Vector((0, 0, 0))
                for i in range(1, len(f) - 1): no += (vs[f[i]] - vs[f[0]]).cross(vs[f[i + 1]] - vs[f[0]])
                ax = max(range(3), key=lambda i: abs(no[i]))
                pr = {0: lambda p: (p.z * k, p.y * k), 1: lambda p: (p.x * k, p.z * k), 2: lambda p: (p.x * k, p.y * k)}[ax]; u = [pr(vs[i]) for i in f]
            if flip: f.reverse(); u = list(u)[::-1]
            b.f.append([o + i for i in f]); b.uv.append(list(u)); b.at.append((L, emit, [vt[i] for i in f] if vt else tuple(tint))); b.sm.append(smooth)

    def box(s, w, h, d, at=(0, 0, 0), mat='wood', tint=(1, 1, 1), rot=(0, 0, 0), bev=.008, emit=0, seg=1, base=False, scale=None):
        """centre at `at` (or standing on it when base)"""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * h, v.co.z * d))
        if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bev, w * .45, h * .45, d * .45), segments=seg, affect='EDGES', profile=.6)
        T = Matrix.Translation(Vector(at) + Vector((0, h / 2 if base else 0, 0))) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
        bm.verts.index_update(); vs = [T @ v.co for v in bm.verts]; fs = [[v.index for v in f.verts] for f in bm.faces]; loc = [v.co.copy() for v in bm.verts]; k = 1 / (scale or SIZE[mat]); uv = []
        j = s.rnd.random()
        for f in bm.faces:
            n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
            # grain runs along the longest side
            uv.append([({0: (p.z, p.y), 1: (p.x, p.z), 2: (p.x, p.y)}[ax][0] * k + j, {0: (p.z, p.y), 1: (p.x, p.z), 2: (p.x, p.y)}[ax][1] * k + j) for p in (loc[v.index] for v in f.verts)])
        bm.free(); s.put(vs, fs, mat, tint, emit, uv)

    def lathe(s, prof, n=12, at=(0, 0, 0), mat='wood', tint=(1, 1, 1), rot=(0, 0, 0), emit=0, smooth=True, cap=True, arc=360):
        T = Matrix.Translation(at) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4(); vs, fs, uv = [], [], []; k = 1 / SIZE[mat]; full = arc == 360; m = n if full else n + 1
        for r, y in prof:
            for i in range(m): a = math.radians(arc) * i / n; vs.append(T @ Vector((math.cos(a) * r, y, math.sin(a) * r)))
        L = 0; R = max(r for r, _ in prof)
        for j in range(len(prof) - 1):
            d = math.hypot(prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1])
            for i in range(n):
                a, b = j * m + i, j * m + (i + 1) % m; fs.append([a, a + m, b + m, b]); c = math.radians(arc) * R / n * k; uv.append([(i * c, L * k), (i * c, (L + d) * k), ((i + 1) * c, (L + d) * k), ((i + 1) * c, L * k)])
            L += d
        s.put(vs, fs, mat, tint, emit, uv, smooth)
        if cap and full:
            for j, up in ((0, False), (len(prof) - 1, True)):
                if prof[j][0] > .002: f = [j * m + i for i in range(n)]; s.put([vs[i] for i in f], [list(range(n))[::-1] if up else list(range(n))], mat, tint, emit, None, False)

    def cyl(s, r, h, n=10, at=(0, 0, 0), r1=None, **k): s.lathe([(r, 0), (r if r1 is None else r1, h)], n, at, **k)

    def ball(s, r, at=(0, 0, 0), sy=1, n=10, m=7, **k): s.lathe([(max(.0005, r * math.sin(math.pi * i / m)), -r * sy * math.cos(math.pi * i / m)) for i in range(m + 1)], n, at, cap=False, **k)

    def tube(s, pts, r, n=6, mat='metal', tint=(1, 1, 1), emit=0):
        pts = [Vector(p) for p in pts]; vs, fs, uv = [], [], []; k = 1 / SIZE[mat]; up = Vector((0, 1, 0)); L = 0; ls = []
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = t.cross(up if abs(t.y) < .95 else Vector((1, 0, 0))).normalized(); b = a.cross(t); rr = r(i / (len(pts) - 1)) if callable(r) else r
            if i: L += (p - pts[i - 1]).length
            ls.append(L)
            for j in range(n): q = 2 * math.pi * j / n; vs.append(p + a * math.cos(q) * rr + b * math.sin(q) * rr)
        c = 2 * math.pi * (r(0) if callable(r) else r) / n * k
        for i in range(len(pts) - 1):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; fs.append([a, b, b + n, a + n]); uv.append([(j * c, ls[i] * k), ((j + 1) * c, ls[i] * k), ((j + 1) * c, ls[i + 1] * k), (j * c, ls[i + 1] * k)])
        s.put(vs, fs, mat, tint, emit, uv)

    def surf(s, fn, nu, nv, mat, tint=(1, 1, 1), emit=0, uvs=(1, 1), two=False, smooth=True, flip=False):
        vs, uv, fs = [], [], []
        for j in range(nv + 1):
            for i in range(nu + 1): u, v = i / nu, j / nv; vs.append(Vector(fn(u, v))); uv.append((u * uvs[0], v * uvs[1]))
        for j in range(nv):
            for i in range(nu): a = j * (nu + 1) + i; fs.append([a, a + nu + 1, a + nu + 2, a + 1] if flip else [a, a + 1, a + nu + 2, a + nu + 1])
        s.put(vs, fs, mat, tint, emit, uv, smooth)
        if two: s.put(vs, [f[::-1] for f in fs], mat, tint, emit, uv, smooth)

    def pillow(s, w, h, d, at=(0, 0, 0), rot=(0, 0, 0), mat='fabric', tint=(1, 1, 1), e=.35, n=10, m=6):
        """superellipsoid cushion"""
        T = Matrix.Translation(at) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4(); p = lambda c, q: math.copysign(abs(c) ** q, c); vs, fs, uv = [], [], []; k = 1 / SIZE[mat]
        for j in range(m + 1):
            b = -math.pi / 2 + math.pi * j / m
            for i in range(n):
                a = 2 * math.pi * i / n; x, y, z = p(math.cos(b), .6) * p(math.cos(a), e) * w / 2, p(math.sin(b), .8) * h / 2, p(math.cos(b), .6) * p(math.sin(a), e) * d / 2; vs.append(T @ Vector((x, y, z))); uv.append((x * k + y * k, z * k + y * k))
        for j in range(m):
            for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; fs.append([a, a + n, b + n, b])
        s.put(vs, fs, mat, tint, 0, uv)

    def quad(s, pts, mat, tint=(1, 1, 1), emit=0, uv=None, flip=False): s.put(pts, [[3, 2, 1, 0] if flip else [0, 1, 2, 3]], mat, tint, emit, uv, False)
