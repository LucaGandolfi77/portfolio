"""The art pipeline of the levels (1.10.0). Everything is in GAME coordinates: x right, y up, z towards the camera.

  Art        collects patches (small grids of vertices) in five groups: solid, soft (sways in the wind), decal (sign atlas), neon, glass
  bake()     Cycles bakes the light into one image per level: left half = sky and key light, right half = neon and lamps (the game mixes the
             two, so night and rain can dim the sky and keep the lamps)
  write()    writes one compact GLB: colliders and data nodes exactly as the gameplay code expects them, plus the art, quantised

A patch owns one rectangle of the light map. Leaves and other tiny things borrow a point of the light map of whatever they grow on."""
import math, json, struct, os, random, subprocess, tempfile
import numpy as np

LAYER = {n: i for i, n in enumerate(['plaster', 'brick', 'glaze', 'majolica', 'wood', 'metal', 'paving', 'cloth', 'moss', 'parquet', 'copper', 'hex', 'scales', 'water'])}
SCALES = (0.7, 1.0, 1.6, 2.6)                                                    # metres covered by one repeat of a surface (js/surface.js has the same list)
CELLS = {**{f'win{i}': (i, 0, 1, 2) for i in range(8)}, **{f'door{i}': (8 + i, 0, 1, 2) for i in range(4)}, **{f'poster{i}': (12 + i, 0, 1, 2) for i in range(4)}, **{f'shop{i}': (i * 2, 2, 2, 1) for i in range(8)},
    **{'s_' + n: (i, 3, 1, 1) for i, n in enumerate('kettle spool button bread book cup moon needle bell key mush drop fish flower lamp arrow'.split())}, 'mural': (0, 4, 4, 2), 'rug0': (4, 4, 2, 2), 'rug1': (6, 4, 2, 2),
    'books0': (8, 4, 4, 1), 'books1': (8, 5, 4, 1), 'screen': (12, 4, 1, 1), 'clock': (13, 4, 1, 1), 'manhole': (14, 4, 1, 1), 'stencil': (15, 4, 1, 1), 'notes': (12, 5, 1, 1), 'fuse': (13, 5, 1, 1), 'fire': (14, 5, 1, 1), 'check': (15, 5, 1, 1),
    'moonwin': (0, 6, 2, 2), 'sunwin': (2, 6, 2, 2), 'rose': (4, 6, 2, 2), 'far0': (6, 6, 4, 2), 'far1': (10, 6, 4, 2), 'shutter': (14, 6, 1, 2), 'stripe': (15, 6, 1, 2)}
FILO = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'filo.json')))
NEON = {'pink': '#ff4f93', 'cyan': '#35dfe6', 'yellow': '#ffb340', 'green': '#6fe39a', 'violet': '#a478ff', 'white': '#fff0d0', 'red': '#ff5a4a'}
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = os.environ.get('NP_TMP', tempfile.gettempdir())

def rgb(h): h = h.lstrip('#'); h = h if len(h) == 6 else ''.join(c * 2 for c in h); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def mix(a, b, k): a, b = [rgb(c) if isinstance(c, str) else np.asarray(c) for c in (a, b)]; return a + (b - a) * k
def norm(v): v = np.asarray(v, float); return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def roty(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rotx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rotz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def spline(pts, n):
    """Catmull-Rom through the points, n samples per segment."""
    P = [np.array(p, float) for p in pts]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(n): t = k / n; out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-1]])

class Patch:
    __slots__ = ('group', 'pos', 'nor', 'col', 'code', 'uv0', 'sway', 'idx', 'lw', 'lh', 'lu', 'lv', 'host', 'node', 'cast', 'rect', 'uv1', 'emit', 'fixed')

class Art:
    def __init__(s, seed=1): s.p = []; s.node = None; s.rnd = random.Random(seed); s.glows = []; s.lamps = []; s.dens = 1.0; s.M = None; s.T = np.zeros(3); s.cast = True; s.steam = []; s.drips = []
    # ------------------------------------------------------------ placing: `with a.at((x, y, z), yaw):` draws in a local frame
    def at(s, t, yaw=0.0, R=None):
        class C:
            def __enter__(c): c.o = (s.M, s.T); m = roty(yaw) if R is None else R; s.T = s.T + (s.M @ np.array(t, float) if s.M is not None else np.array(t, float)); s.M = m if s.M is None else s.M @ m; return s
            def __exit__(c, *_): s.M, s.T = c.o
        return C()
    def W(s, p): p = np.asarray(p, float); return (p @ s.M.T if s.M is not None else p) + s.T
    def add(s, group, pos, nor, col, layer='plaster', scale=1.0, uv0=None, sway=0.0, lm=None, dens=1.0, host=None, emit=0.0, wrap=False):
        """pos, nor: [rows][cols][3]. lm = (width, height) of the light map rectangle in metres."""
        pos, nor = np.asarray(pos, float), np.asarray(nor, float); R, C = pos.shape[:2]; q = Patch(); q.group = group; q.pos = s.W(pos).reshape(-1, 3)
        q.nor = norm((nor @ s.M.T if s.M is not None else nor).reshape(-1, 3)); c = np.asarray(rgb(col) if isinstance(col, str) else col, float); q.col = np.broadcast_to(c, (R, C, 3)).reshape(-1, 3).copy()
        q.code = (LAYER[layer] * 4 + min(range(4), key=lambda i: abs(SCALES[i] - scale))) if group in ('solid', 'soft') else int(np.clip(emit, 0, 1) * 255)
        q.uv0 = None if uv0 is None else np.asarray(uv0, float).reshape(-1, 2); q.sway = np.broadcast_to(np.asarray(sway, float), (R, C)).reshape(-1).copy(); q.emit = emit
        a = np.arange(R * C).reshape(R, C); A, B, D, E = a[:-1, :-1].ravel(), a[:-1, 1:].ravel(), a[1:, 1:].ravel(), a[1:, :-1].ravel(); q.idx = np.stack([np.stack([A, D, B], 1), np.stack([A, E, D], 1)], 1).reshape(-1, 3)
        pw = s.W(pos); t = q.idx; tri = q.pos[t]; ar = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1); q.idx = t[ar > 1e-8]
        if lm is None: lm = (np.linalg.norm(pw[0, 1:] - pw[0, :-1], axis=1).sum(), np.linalg.norm(pw[1:, 0] - pw[:-1, 0], axis=1).sum()) if R > 1 else (0.1, 0.1)
        q.lw, q.lh = max(lm[0], .01) * dens * s.dens, max(lm[1], .01) * dens * s.dens
        cu = np.zeros(C); rv = np.zeros(R)                                                       # arc-length parameters, so light texels are evenly spread
        if C > 1: L = np.linalg.norm(np.diff(pos, axis=1), axis=2).max(0); cu[1:] = np.cumsum(np.maximum(L, 1e-6)); cu /= cu[-1]
        if R > 1: L = np.linalg.norm(np.diff(pos, axis=0), axis=2).max(1); rv[1:] = np.cumsum(np.maximum(L, 1e-6)); rv /= rv[-1]
        U, V = np.meshgrid(cu, rv); q.lu, q.lv = U.ravel(), V.ravel(); q.host = host; q.node = s.node; q.fixed = None; q.cast = s.cast and host is None; s.p.append(q); return q
    # ------------------------------------------------------------ shapes
    def quad(s, group, a, b, c, d, col, n=None, nu=1, nv=1, **k):
        """Corners in order: top left, top right, bottom right, bottom left, seen from the front."""
        a, b, c, d = [np.array(p, float) for p in (a, b, c, d)]; u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); u, v = u[..., None], v[..., None]
        P = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v; N = norm(np.cross(d - a, b - a)) if n is None else np.array(n, float)
        return s.add(group, P[:, :], np.broadcast_to(N, P.shape), col, **k)
    def box(s, size, c, col='#ffffff', layer='plaster', scale=1.0, bevel=None, skip='', edge=0.16, top=None, group='solid', dens=1.0, faces=None, R=None, taper=0.0, sway=0.0):
        """A box with softly rounded edges. skip: any of 'xXyYzZ' (lower case = the negative side). edge: how much lighter the worn edges are. top: another colour for the top."""
        h = np.array(size, float) / 2; b = min(0.05, 0.16 * min(size)) if bevel is None else bevel; c = np.array(c, float); base = rgb(col) if isinstance(col, str) else np.asarray(col)
        for ax in range(3):
            for sg in (-1, 1):
                if ('xyz' if sg < 0 else 'XYZ')[ax] in skip: continue
                u, v = {0: (2, 1), 1: (0, 2), 2: (0, 1)}[ax]; n = np.zeros(3); n[ax] = sg; cc = rgb(top) if (top is not None and ax == 1 and sg > 0) else base
                flip = {0: -sg, 1: 1, 2: sg}[ax]                                                    # keep every face counter-clockwise from outside
                if b > 0:
                    g = lambda k: np.array([-h[k] + b * .3, -h[k] + b, h[k] - b, h[k] - b * .3]); gu, gv = g(u) * flip, g(v)[::-1] if ax != 1 else g(v) * sg
                    P = np.zeros((4, 4, 3)); N = np.zeros((4, 4, 3)); K = np.zeros((4, 4, 3))
                    for i in range(4):
                        for j in range(4):
                            out = i in (0, 3) or j in (0, 3); p = np.zeros(3); p[u] = gu[j]; p[v] = gv[i]; p[ax] = sg * (h[ax] - (b * .3 if out else 0)); m = n.copy()
                            if j in (0, 3): m[u] += np.sign(p[u]) * .75
                            if i in (0, 3): m[v] += np.sign(p[v]) * .75
                            P[i, j], N[i, j], K[i, j] = p, m, mix(cc, '#fff3dc', edge) if out else cc
                else:
                    gu, gv = np.array([-h[u], h[u]]) * flip, np.array([h[v], -h[v]]) if ax != 1 else np.array([-h[v], h[v]]) * sg; P = np.zeros((2, 2, 3)); N = np.broadcast_to(n, (2, 2, 3)); K = cc
                    for i in range(2):
                        for j in range(2): P[i, j, u] = gu[j]; P[i, j, v] = gv[i]; P[i, j, ax] = sg * h[ax]
                if taper: f = 1 - taper * (P[..., 1:2] / h[1] * .5 + .5); P = P * np.concatenate([f, np.ones_like(f), f], -1)
                if R is not None: P = P @ R.T; N = N @ R.T
                s.add(group, P + c, N, K, layer=layer, scale=scale, dens=dens, sway=sway)
    def lathe(s, prof, c=(0, 0, 0), col='#ffffff', seg=14, layer='plaster', scale=1.0, group='solid', dens=1.0, R=None, cols=None, a0=0.0, a1=2 * math.pi, emit=0.0, wobble=0.0, sway=0.0):
        """A profile [(radius, y)...] from bottom to top, turned around y. Doubled points make a hard edge."""
        pr = np.array(prof, float); n = len(pr); T = np.zeros((n, 2))
        for i in range(n):
            j0, j1 = i, i
            if i > 0 and np.linalg.norm(pr[i] - pr[i - 1]) > 1e-6: j0 = i - 1
            if i < n - 1 and np.linalg.norm(pr[i + 1] - pr[i]) > 1e-6: j1 = i + 1
            d = pr[j1] - pr[j0]; T[i] = (d[1], -d[0])
        a = np.linspace(a0, a1, seg + 1); P = np.zeros((n, seg + 1, 3)); N = np.zeros_like(P)
        for i in range(n):
            r = pr[i, 0] * (1 + wobble * np.sin(a * 3 + i)); P[n - 1 - i] = np.stack([r * np.sin(a), np.full_like(a, pr[i, 1]), r * np.cos(a)], 1); N[n - 1 - i] = np.stack([T[i, 0] * np.sin(a), np.full_like(a, T[i, 1]), T[i, 0] * np.cos(a)], 1)
        K = rgb(col) if isinstance(col, str) else col
        if cols is not None: K = np.stack([np.broadcast_to(rgb(x), (seg + 1, 3)) for x in cols[::-1]])
        if R is not None: P = P @ R.T; N = N @ R.T
        rmax = pr[:, 0].max(); hh = np.linalg.norm(np.diff(pr, axis=0), axis=1).sum()
        return s.add(group, P + np.array(c, float), N, K, layer=layer, scale=scale, lm=((a1 - a0) * rmax * .8, hh), dens=dens, emit=emit, sway=sway)
    def cyl(s, r, h, c, col='#ffffff', r2=None, seg=12, cap=True, bev=None, **k):
        """Standing cylinder centred on c."""
        r2 = r if r2 is None else r2; b = min(.03, .25 * r, .25 * h) if bev is None else bev; y0, y1 = -h / 2, h / 2
        pr = ([(0, y0), (r - b, y0), (r, y0 + b), (r2, y1 - b), (r2 - b, y1), (0, y1)] if cap else [(r, y0), (r2, y1)]); return s.lathe(pr, c, col, seg, **k)
    def ball(s, r, c, col='#ffffff', scale3=(1, 1, 1), seg=12, rings=7, y0=-1.0, y1=1.0, **k):
        t = np.linspace(math.asin(max(-1, y0)), math.asin(min(1, y1)), rings + 1); p = s.lathe([(r * math.cos(q) * 1.0, r * math.sin(q)) for q in t], (0, 0, 0), col, seg, **k); o = np.array(scale3, float)
        loc = (p.pos - s.T) @ (s.M if s.M is not None else np.eye(3)); nl = p.nor @ (s.M if s.M is not None else np.eye(3)); p.pos = s.W(loc * o + np.array(c, float)); nn = norm(nl / o); p.nor = nn @ s.M.T if s.M is not None else nn; return p
    def tube(s, pts, r, col='#ffffff', seg=6, n=4, group='solid', closed=False, smooth=True, r1=None, sway=0.0, emit=0.0, caps=True, **k):
        P = spline(pts, n) if smooth and len(pts) > 2 else np.array(pts, float); m = len(P); T = norm(np.gradient(P, axis=0)); u = np.array([0, 1, 0.0]); u = np.array([1.0, 0, 0]) if abs(T[0] @ u) > .9 else u; rows, nors, sw = [], [], []
        rr = np.linspace(r, r if r1 is None else r1, m); ends = [0] + list(range(m)) + [m - 1] if caps else list(range(m)); S = np.broadcast_to(np.asarray(sway, float), (m,)) if np.ndim(sway) else np.full(m, sway)
        for q, i in enumerate(ends):
            u = norm(u - T[i] * (u @ T[i])); v = np.cross(T[i], u); a = np.linspace(0, 2 * math.pi, seg + 1); ring = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; end = caps and q in (0, len(ends) - 1)
            rows.append(P[i] + ring * (0 if end else rr[i])); nors.append(ring if not end else np.broadcast_to(T[i] * (-1 if q == 0 else 1), ring.shape)); sw.append(np.full(seg + 1, S[i]))
        return s.add(group, np.stack(rows)[:, ::-1], np.stack(nors)[:, ::-1], col, lm=(2 * math.pi * r, np.linalg.norm(np.diff(P, axis=0), axis=1).sum()), sway=np.stack(sw), emit=emit, **k)
    def decal(s, cell, c, w, h, yaw=0.0, emit=0.0, tint='#ffffff', dens=1.3, pitch=0.0, sub=None, group='decal', roll=0.0):
        """A picture of the atlas, facing +z before yaw. sub = (u0, v0, u1, v1) part of the cell."""
        x, y, a, b = CELLS[cell]; u0, v0, u1, v1 = sub or (0, 0, 1, 1); e = .012; U = [(x + a * (e + (1 - 2 * e) * t)) / 16 for t in (u0, u1)]; V = [(y + b * (e + (1 - 2 * e) * t)) / 8 for t in (v0, v1)]
        with s.at(c, R=roty(yaw) @ rotx(pitch) @ rotz(roll)): return s.quad(group, (-w / 2, h / 2, 0), (w / 2, h / 2, 0), (w / 2, -h / 2, 0), (-w / 2, -h / 2, 0), tint, uv0=[[(U[0], V[0]), (U[1], V[0])], [(U[0], V[1]), (U[1], V[1])]], emit=emit, dens=dens)
    # ------------------------------------------------------------ light
    def glow(s, c, color, size, a=1.0):
        if s.node is None: q = s.W(c); s.glows.append([round(float(v), 2) for v in q] + [round(size, 2), color if isinstance(color, str) and color.startswith('#') else NEON[color], round(a, 2)])
    def lamp(s, c, color, power=30.0, r=0.12, spot=None): s.lamps.append((s.W(c), NEON.get(color, color), power, r, spot))
    def neon(s, pts, color='pink', r=0.022, n=5, halo=None, seg=6, ph=0.0, smooth=True, power=1.0):
        c = NEON.get(color, color); p = s.tube(pts, r, c, seg, n, 'neon', smooth=smooth, emit=ph, dens=.2); p.emit = power
        if halo: P = np.array(pts, float); s.glow(P.mean(0), c, halo)
        return p
    def bulb(s, c, color='yellow', r=0.055, halo=.42, sway=0.0): s.ball(r, c, NEON.get(color, color), group='neon', seg=7, rings=4, dens=.2, sway=sway); s.glow(c, color, halo)
    def word(s, text, c, h, color='pink', yaw=0.0, r=None, halo=1.0, backing=None):
        """A word of Filo bent from glass tube, facing +z before yaw, centred on c. backing: colour of a board behind it."""
        w = sum(FILO[k]['w'] for k in text) * h; x = -w / 2; r = r or h * .045
        with s.at(c, yaw):
            for k in text:
                for st in FILO[k]['s']: s.neon([(x + a * h, (b - .4) * h, .06) for a, b in st], color, r, 3)
                x += FILO[k]['w'] * h
            if backing: s.box((w + h * .7, h * 1.9, .05), (0, 0, -.02), backing, 'metal', bevel=.015)
            for i in range(max(1, round(w / 1.1))): s.glow((-w / 2 + (i + .5) * w / max(1, round(w / 1.1)), 0, .12), color, halo, .75)
        return w
    # ------------------------------------------------------------ plants
    def leaf(s, p, d, size, col, host, hu=.5, hv=.5, sway=.5, n=None, wide=.42):
        """One folded leaf from p towards d; it takes its light from the point (hu, hv) of its host patch."""
        p, d = np.array(p, float), norm(d); side = norm(np.cross(d, (0, 1, 0.01)) if abs(d[1]) < .95 else (1, 0, 0)); N = norm(np.cross(side, d)) if n is None else norm(n); w = size * wide
        P = [[p, p], [p + d * size * .5 + side * w, p + d * size * .5 - side * w], [p + d * size, p + d * size]]; q = s.add('soft', P, np.broadcast_to(N, (3, 2, 3)), col, layer='moss', scale=1.0, sway=[[0, 0], [sway * .6] * 2, [sway] * 2], host=host); q.lu[:] = hu; q.lv[:] = hv; return q
    def bush(s, c, r, n=60, cols=('#3f7d4c', '#5b9c56', '#86b85f'), squash=.8, size=.19, flowers=None, nf=0):
        c = np.array(c, float); core = s.ball(r * .82, c, mix(cols[0], '#2f5a3c', .3), (1, squash, 1), 9, 5, layer='moss', dens=.8, y0=-.75); R = s.rnd
        for i in range(n + nf):
            y = -.35 + 1.3 * R.random(); y = min(y, .98); a = R.random() * 2 * math.pi; q = math.sqrt(max(0, 1 - y * y)); d = np.array([q * math.sin(a), y, q * math.cos(a)]); p = c + d * np.array([r, r * squash, r]) * (.8 + .1 * R.random()); hv = 1 - (math.asin(max(-.75, y)) + .848) / (math.pi / 2 + .848)
            if i < n: s.leaf(p, d + np.array([R.random() - .5, .15 + R.random() * .5, R.random() - .5]), size * (.7 + .6 * R.random()), mix(R.choice(cols), '#d8d070', R.random() * .16), core, a / (2 * math.pi), hv, .4, d + (0, .5, 0))
            else: s.blossom(p + d * r * .12, r * .13 + .02, R.choice(flowers), core, a / (2 * math.pi), hv, d)
        return core
    def blossom(s, p, r, col, host, hu=.5, hv=.5, n=(0, 1, 0)):
        n = norm(np.array(n, float) + (0, .4, 0)); u = norm(np.cross(n, (.3, .1, 1))); v = np.cross(n, u); p = np.array(p, float); k = 6; ring = [p + (u * math.cos(i * 2 * math.pi / k) + v * math.sin(i * 2 * math.pi / k)) * r + n * r * .3 for i in range(k + 1)]
        q = s.add('soft', [[p] * (k + 1), ring], np.broadcast_to(n, (2, k + 1, 3)), [[mix(col, '#7a4a20', .35)] * (k + 1), [rgb(col)] * (k + 1)], layer='plaster', sway=.45, host=host); q.lu[:] = hu; q.lv[:] = hv
    def ivy(s, top, w, drop, yaw=0.0, n=60, host=None, cols=('#3d7a4d', '#5c9a55', '#7fb35c'), size=.14, bloom=None):
        """Hanging greenery on a wall: strands from a line at `top`, w wide, falling `drop`."""
        R = s.rnd
        with s.at(top, yaw):
            core = host or s.quad('soft', (-w / 2, 0, .14), (w / 2, 0, .14), (w * .35, -drop * .35, .14), (-w * .35, -drop * .35, .14), mix(cols[0], '#16302e', .5), layer='moss', dens=.6); core.emit = -1 if host is None else core.emit; st = [(R.random() * w - w / 2, drop * (.35 + .65 * R.random() ** 1.4)) for _ in range(max(3, int(w * 5)))]
            for i in range(n):
                x, L = R.choice(st); t = R.random() ** 1.15; p = (x + .05 * math.sin(t * 9 + x * 5) + (R.random() - .5) * .08, -t * L, .03 + .07 * R.random()); hu, hv = min(1, max(0, x / w + .5)), min(.95, t * L / max(.01, drop * .35))
                if bloom and R.random() < .16: s.blossom(np.array(p) + (0, 0, .04), .05, bloom, core, hu, hv, (0, .3, 1))
                else: s.leaf(p, (R.random() - .5, -1.0 + R.random() * .5, .25 + .3 * R.random()), size * (.65 + .6 * R.random()), R.choice(cols), core, hu, hv, .35 + .4 * t, (0, .35, 1))
        return core

# ====================================================================================== light map: packing and baking
def pack(patches, size=1024, pad=2, fixed=None):
    """Shelf packing of every patch rectangle; finds the largest texel density that fits. Returns texels per metre."""
    own = [p for p in patches if p.host is None and p.group in ('solid', 'soft', 'decal')]
    def go(d, place):
        rs = []
        for i, p in enumerate(own):
            w, h = p.fixed or (max(2, round(p.lw * d)) + 1, max(2, round(p.lh * d)) + 1); rot = h > w; rs.append((min(w, h), max(w, h), i, rot))
        if any(r[1] + pad > size for r in rs): rs = [(min(a, size - pad), min(b, size - pad), i, r) for a, b, i, r in rs]
        rs.sort(key=lambda r: (-r[0], -r[1])); x = y = sh = 0
        for h, w, i, rot in rs:
            if x + w + pad > size: x = 0; y += sh; sh = 0
            sh = max(sh, h + pad)
            if y + h + pad > size: return False
            if place: own[i].rect = (x + pad / 2, y + pad / 2, w, h, rot)
            x += w + pad
        return True
    lo, hi = .5, 200.0
    for _ in range(22):
        m = (lo + hi) / 2
        if go(m, False): lo = m
        else: hi = m
    go(lo, True)
    for p in own:
        x, y, w, h, rot = p.rect; u, v = (p.lv, p.lu) if rot else (p.lu, p.lv); p.uv1 = np.stack([(x + .5 + u * (w - 1)) / size, (y + .5 + v * (h - 1)) / size], 1)
    for p in patches:
        if p.host is not None: x, y, w, h, rot = p.host.rect; u, v = (p.lv, p.lu) if rot else (p.lu, p.lv); p.uv1 = np.stack([(x + .5 + u * (w - 1)) / size, (y + .5 + v * (h - 1)) / size], 1)
        elif p.group in ('neon', 'glass'): p.uv1 = np.zeros((len(p.pos), 2))
    return lo

def bake(art, out, sky, size=1024, samples=80, quick=False):
    """sky: {'zenith', 'horizon', 'ground', 'power', 'sun': (dir xyz, colour, strength, angle)}. Writes out (a WebP, 2 x size wide) and returns the two brightness ranges."""
    import bpy
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 32 if quick else samples; cy.max_bounces = 5; cy.diffuse_bounces = 4; cy.use_denoising = False; cy.sample_clamp_indirect = 6; cy.caustics_reflective = cy.caustics_refractive = False
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    cy.device = 'GPU'; G = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    def mesh(name, ps, material, uv=True):
        if not ps: return None
        o = 0; V, F, C, UV = [], [], [], []
        for p in ps: V.append(p.pos); F.append(p.idx + o); C.append(np.concatenate([lin(p.col), np.full((len(p.pos), 1), 1.0)], 1)); UV.append(p.uv1); o += len(p.pos)
        V, F, C, UV = [np.concatenate(x) for x in (V, F, C, UV)]; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', G(V).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); me.update(calc_edges=True)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', C.ravel()); lay = me.uv_layers.new(name='LM'); u = UV[F.ravel()].copy(); u[:, 1] = 1 - u[:, 1]; lay.data.foreach_set('uv', u.ravel()); me.materials.append(material); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob
    img = bpy.data.images.new('LM', size, size, float_buffer=True, alpha=True)
    def mat(name, emit):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
        b = nt.nodes.new('ShaderNodeEmission' if emit else 'ShaderNodeBsdfDiffuse'); nt.links.new(vc.outputs[0], b.inputs['Color']); nt.links.new(b.outputs[0], o.inputs['Surface'])
        if not emit: t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
        return m, b
    surf, _ = mat('Surf', False); neon, ne = mat('NeonB', True); glowm, ge = mat('LitPane', True)
    moves = lambda p: p.node and (p.node.get('for') or 'tram' in p.node['extras'])                  # things that move or vanish must not leave a shadow behind
    ps = [p for p in art.p if p.group in ('solid', 'soft', 'decal') and p.host is None]; still = [p for p in ps if p.cast and not moves(p)]; ghost = [p for p in ps if not p.cast or moves(p)]
    A = mesh('Static', still, surf); B = mesh('Ghost', ghost, surf); neons = [p for p in art.p if p.group == 'neon' and not moves(p)]; N = mesh('Neon', neons, neon)
    panes = [p for p in still if p.group == 'decal' and p.emit > .05]
    if panes:                                                                                         # lit windows and screens give light too: a copy a hair in front
        for p in panes: p.pos = p.pos + p.nor * .012
        L = mesh('Panes', panes, glowm)
        for p in panes: p.pos = p.pos - p.nor * .012
        L.visible_shadow = False
    else: L = None
    if B:
        for a in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(B, a, False)
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground'); tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.25; mr.inputs[2].default_value = 1; cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    c4 = lambda h: tuple(lin(rgb(h))) + (1,); e[0].position = .12; e[0].color = c4(sky['ground']); e[1].position = 1; e[1].color = c4(sky['zenith']); m = e.new(.24); m.color = c4(sky['horizon']); nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], bg.inputs[0])
    from mathutils import Vector
    suns, lamps = [], []
    if sky.get('sun'): d, col, st, ang = sky['sun']; ld = bpy.data.lights.new('Sun', 'SUN'); ld.color = tuple(lin(rgb(col))); ld.energy = st; ld.angle = ang; o = bpy.data.objects.new('Sun', ld); sc.collection.objects.link(o); o.rotation_euler = Vector((-d[0], d[2], -d[1])).to_track_quat('-Z', 'Y').to_euler(); suns.append(o)
    for i, (p, col, power, r, spot) in enumerate(art.lamps):
        ld = bpy.data.lights.new(f'L{i}', 'SPOT' if spot else 'POINT'); ld.color = tuple(lin(rgb(col))); ld.energy = power * sky.get('lamps', 4); ld.shadow_soft_size = r; o = bpy.data.objects.new(f'L{i}', ld); sc.collection.objects.link(o); o.location = (p[0], -p[2], p[1]); lamps.append(o)
        if spot: d, ang, blend = spot; ld.spot_size = ang; ld.spot_blend = blend; o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat('-Z', 'Y').to_euler()
    res = []
    for which in 'AB':
        bg.inputs['Strength'].default_value = sky['power'] if which == 'A' else 0; ne.inputs['Strength'].default_value = 0 if which == 'A' else sky.get('neon', 14); ge.inputs['Strength'].default_value = 0 if which == 'A' else sky.get('panes', 2.2)
        for o in suns: o.hide_render = which == 'B'
        for o in lamps: o.hide_render = which == 'A'
        for k, o in enumerate(x for x in (A, B) if x):
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 3; sc.render.bake.margin_type = 'EXTEND'
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=k == 0, margin=3)
        px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(size, size, 4)[::-1, :, :3]; res.append(np.nan_to_num(px))
    tiles, scale = [], []
    for px in res:
        # a light edge-aware smooth: neighbours count when their brightness is close (removes the last bake noise, keeps shadow edges)
        acc, ws = px.copy(), np.ones(px.shape[:2] + (1,)); lum = px.mean(2, keepdims=True) + .02
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy: q = np.roll(px, (dy, dx), (0, 1)); l2 = np.roll(lum, (dy, dx), (0, 1)); k = np.exp(-((l2 - lum) / (.22 * lum + .01)) ** 2) * (.8 if dx * dy == 0 else .5); acc += q * k; ws += k
        px = acc / ws; k = float(np.clip(np.percentile(px.max(2), 99.7), .05, 40)); scale.append(round(k, 3)); tiles.append(np.clip(px / k, 0, 1))
    im = np.hstack(tiles); im = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055); import make_textures_png as mp; png = os.path.join(TMP, os.path.basename(out) + '.png'); mp.rgb_png(png, im); os.makedirs(os.path.dirname(out), exist_ok=True); subprocess.run(['cwebp', '-quiet', '-q', '84', '-m', '6', '-sharp_yuv', png, '-o', out], check=True)
    print('light map', os.path.getsize(out), 'bytes, ranges', scale); return scale

# ====================================================================================== the GLB writer
class GLB:
    def __init__(s): s.bin = bytearray(); s.j = {'asset': {'version': '2.0', 'generator': 'Neon Paws art.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': [], 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}; s.m = {}; s.names = set()
    def view(s, b, target, stride=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(s.bin), 'byteLength': len(b), 'target': target}; s.bin += b
        if stride: v['byteStride'] = stride
        s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, ctype, typ, normalized=False, stride=None, minmax=False, target=34962, cols=None):
        d = {'bufferView': s.view(a.tobytes(), target, stride), 'componentType': ctype, 'count': len(a), 'type': typ}
        if normalized: d['normalized'] = True
        if minmax: q = a[:, :3]; d['min'] = [float(v) for v in q.min(0)]; d['max'] = [float(v) for v in q.max(0)]
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def material(s, name):
        if name not in s.m: s.m[name] = len(s.j['materials']); s.j['materials'].append({'name': name, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}, **({'doubleSided': True} if name in ('Soft', 'Glass') else {})})
        return s.m[name]
    def node(s, name, pos=None, extras=None, mesh=None, scale=None):
        assert name not in s.names, 'duplicate node ' + name; s.names.add(name); n = {'name': name}
        if pos is not None and any(abs(v) > 1e-9 for v in pos): n['translation'] = [round(float(v), 5) for v in pos]
        if scale: n['scale'] = scale
        if extras: n['extras'] = extras
        if mesh is not None: n['mesh'] = mesh
        s.j['nodes'].append(n); s.j['scenes'][0]['nodes'].append(len(s.j['nodes']) - 1)
    def mesh(s, name, material, attrs, idx): s.j['meshes'].append({'name': name, 'primitives': [{'attributes': attrs, 'indices': idx, 'material': s.material(material)}]}); return len(s.j['meshes']) - 1
    def collider(s, name, pos, size, extras):
        h = np.array(size) / 2; v = np.array([[x, y, z] for x in (-h[0], h[0]) for y in (-h[1], h[1]) for z in (-h[2], h[2])], np.float32)
        if not hasattr(s, 'cidx'): s.cidx = s.acc(np.array([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3], np.uint16), 5123, 'SCALAR', target=34963)
        s.node(name, pos, extras, s.mesh(name, 'Collider', {'POSITION': s.acc(v, 5126, 'VEC3', minmax=True)}, s.cidx))
    def art(s, name, group, ps, pos=None, extras=None, quant=True):
        """Welds the patches of one group into one mesh. quant: 16-bit positions with a node scale (static art only)."""
        o = 0; V, N, C, U0, U1, SW, F = [], [], [], [], [], [], []
        for p in ps: k = len(p.pos); V.append(p.pos); N.append(p.nor); C.append(np.concatenate([np.clip(p.col, 0, 1) * 255, np.full((k, 1), p.code)], 1)); U0.append(p.uv0 if p.uv0 is not None else np.zeros((k, 2))); U1.append(p.uv1); SW.append(p.sway); F.append(p.idx + o); o += k
        V, N, C, U0, U1, SW, F = [np.concatenate(x) for x in (V, N, C, U0, U1, SW, F)]; pos = np.zeros(3) if pos is None else np.array(pos, float); V = V - pos
        n8 = np.zeros((len(N), 4), np.int8); n8[:, :3] = np.round(np.clip(N, -1, 1) * 127); c8 = np.round(C).astype(np.uint8); s8 = np.zeros((len(N), 4), np.uint8); s8[:, 0] = np.round(np.clip(SW, 0, 1) * 255); u0 = np.round(np.clip(U0, 0, 1) * 65535).astype(np.uint16); u1 = np.round(np.clip(U1, 0, 1) * 65535).astype(np.uint16)
        sc = None
        if quant: c = (V.min(0) + V.max(0)) / 2; h = float(np.abs(V - c).max()) or 1; q = np.zeros((len(V), 4), np.int16); q[:, :3] = np.round((V - c) / h * 32767); sc = [h] * 3; pos = pos + c
        else: q = V.astype(np.float32)
        key = np.concatenate([q[:, :3].astype(np.float32).view(np.uint8).reshape(len(V), -1), n8.view(np.uint8), c8, s8, u0.view(np.uint8).reshape(len(V), -1), u1.view(np.uint8).reshape(len(V), -1)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); f = first[order]; F = rank[inv[F]]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        at = {'POSITION': s.acc(q[f], 5122 if quant else 5126, 'VEC3', quant, 8 if quant else None, True), 'NORMAL': s.acc(n8[f], 5120, 'VEC3', True, 4), 'COLOR_0': s.acc(c8[f], 5121, 'VEC4', True)}
        if group != 'neon': at['TEXCOORD_1'] = s.acc(u1[f], 5123, 'VEC2', True)
        if group == 'decal': at['TEXCOORD_0'] = s.acc(u0[f], 5123, 'VEC2', True)
        if group in ('soft', 'neon'): at['_SWAY'] = s.acc(s8[f], 5121, 'VEC4', True)
        ix = s.acc(F.ravel().astype(np.uint16 if len(f) < 65535 else np.uint32), 5123 if len(f) < 65535 else 5125, 'SCALAR', target=34963); s.node(name, pos, extras, s.mesh(name, group.capitalize(), at, ix), sc); return len(F)
    def save(s, path):
        s.j['buffers'] = [{'byteLength': len(s.bin)}]; j = json.dumps(s.j, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = bytes(s.bin) + b'\0' * (-len(s.bin) % 4); d = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True); open(path, 'wb').write(d); return len(d)
