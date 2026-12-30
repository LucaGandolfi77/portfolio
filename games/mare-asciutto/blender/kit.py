"""Shipyard parts: hulls, wheels, rails, cabins, sails. Vehicles of the Dry Sea are boats put on wheels."""
from lib import *
import random
V = Vector
rnd = random.Random(7)

def lerp(a, b, t): return a + (b - a) * t
def sm(a, b, x):
    t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def hull(p, L, W, H, z0, c, c2='rust', deck='plank', stern=.86, bow=1.0, sheer=.28, rail=.34, line=.42, n=22, drop=.0, flat=.62, open_=None, stripe=None, trim=None):
    """a boat hull, stern at +Y, bow at -Y. Bottom at z0, deck at z0+H, bulwark rail above it. open_=(t0,t1,depth) sinks a hold into the deck"""
    rows, C, K = [], [], []
    def st(t):   # t 0 stern .. 1 bow
        a = max(0, (t - .56) / .44); w = W / 2 * (1 - a ** 2.3 * bow) * lerp(stern, 1, sm(0, .28, t)); w = max(w, .035)
        up = sheer * (max(0, t - .45) / .55) ** 2 + sheer * .35 * (max(0, .3 - t) / .3) ** 2
        keel = z0 + H * (.62 * max(0, (t - .72) / .28) ** 2.2 + .16 * max(0, (.16 - t) / .16) ** 1.5)
        rake = L * .055 * a ** 2
        return w, up, keel, rake
    prof = [(0, 0), (flat * .55, .012), (flat, .05), (flat + .20, .17), (.93, line * .98), (.955, line), (.985, .74), (.9945, .885), (.995, .893), (1.0, 1.0), (1.0005, 1.004), (1.03, 1.0 + rail / H * .5), (1.045, 1 + rail / H)]
    ts = [i / n for i in range(n + 1)]; m = len(prof); outer = []
    for t in ts:
        w, up, keel, rake = st(t); top = z0 + H + up; row = []
        for (u, h) in prof: z = keel + (top - keel) * h; row.append(V((w * u, L / 2 - L * t - rake * h, z)))
        outer.append(row)
    v, f = [], []
    for s in (1, -1):
        o = len(v)
        for row in outer:
            for q in row: v.append(V((q.x * s, q.y, q.z)))
        for i in range(n):
            for j in range(m - 1):
                a, b = o + i * m + j, o + (i + 1) * m + j; q = (a, a + 1, b + 1, b); f.append(q if s > 0 else tuple(reversed(q)))
    for q in v: pass
    cc = []
    for s in (1, -1):
        for t in ts:
            for j, (u, h) in enumerate(prof): cc.append(col(c2) if j <= 4 else col(stripe) if stripe and j in (8, 9) else col(c))
    p.add(v, f, cc, PAINT, 'b')
    # transom
    row = outer[0]; T = [V((q.x, q.y, q.z)) for q in row] + [V((-q.x, q.y, q.z)) for q in reversed(row[1:])]; cx = sum(T, V()) / len(T); p.add(T + [cx], [(len(T), i, i + 1) for i in range(len(T) - 1)] + [(len(T), len(T) - 1, 0)], c, PAINT, 'b')
    # inner bulwark and deck
    iv, jf = [], []; k = 0
    for t in ts:
        w, up, keel, rake = st(t); top = z0 + H + up; y = L / 2 - L * t - rake; r = max(0, w - .05)
        for (x, z) in ((w * 1.045, top + rail), (r * 1.035, top + rail), (r, top), (r * .5, top + .02), (0, top + .03)): iv.append(V((x, y, z)))
    N = 5; sv = []; sf = []
    for s in (1, -1):
        o = len(sv); sv += [V((q.x * s, q.y, q.z)) for q in iv]
        for i in range(n):
            for j in range(N - 1): a, b = o + i * N + j, o + (i + 1) * N + j; q = (a, a + 1, b + 1, b); sf.append(q if s > 0 else tuple(reversed(q)))
    p.add(sv, sf, [col('bone') if i % N == 0 else col(c) if i % N == 1 else col(deck) for i in range(len(sv))], [PAINT if i % N < 2 else WOOD for i in range(len(sv))], 'b')
    # gunwale: a rubbing strake
    for s in (1, -1):
        pp_ = [V((st(t)[0] * 1.05 * s, L / 2 - L * t - st(t)[3], z0 + H + st(t)[1] + rail)) for t in ts]; vv, ff = tube(pp_, .045, 6); p.add(vv, ff, 'woodd', WOOD, 'b')
        pp_ = [V((st(t)[0] * 1.0 * s, L / 2 - L * t - st(t)[3] * .9, z0 + H + st(t)[1] - .02)) for t in ts]; vv, ff = tube(pp_, .035, 6); p.add(vv, ff, 'rustd', PAINT, 'b')
    vv, ff = tube([V((0, L / 2 - L - st(1)[3] * h, st(1)[2] + (z0 + H + st(1)[1] + rail - st(1)[2]) * h)) for h in (0, .3, .6, 1.04)], [.05, .055, .06, .065], 7); p.add(vv, ff, 'rustd', PAINT, 'b')
    if L > 3.5 if trim is None else trim:
        big = L > 5
        def side(t, h, out=0):   # a point on the planking, and the way it faces
            w, up, keel, rake = st(t); top = z0 + H + up; hs = [q[1] for q in prof]; j = next(i for i in range(m - 1) if hs[i + 1] >= h or i == m - 2); u = lerp(prof[j][0], prof[j + 1][0], (h - hs[j]) / (hs[j + 1] - hs[j])); return V((w * u, L / 2 - L * t - rake * h, keel + (top - keel) * h))
        for s in (1, -1):
            S = lambda q: V((q.x * s, q.y, q.z)); e = .15 if big else .085   # an eye on each bow, so that the boat can see its way
            t0 = .85; c0 = side(t0, .80); du = (side(t0 + .02, .80) - c0).normalized(); dv = (side(t0, .86) - c0).normalized(); nn = dv.cross(du).normalized(); nn = nn if nn.x > 0 else -nn
            for k_, (r1, r2, cc_, kk) in enumerate(((1.25, .80, 'black', PAINT), (1.05, .62, 'white', PAINT), (.50, .50, 'teal', PAINT), (.24, .24, 'black', PAINT))):
                q = [c0 + du * math.cos(2 * math.pi * i / 16) * e * r1 + dv * math.sin(2 * math.pi * i / 16) * e * r2 + nn * (.012 + .009 * k_) for i in range(16)]; inn = [x - nn * .03 for x in q]; v, f = loft([[S(x) for x in inn], [S(x) for x in q]]); 
                p.add(v, f, cc_, kk, 'b')
            if big:
                a0 = side(.93, .62); a0 = V((a0.x + .05, a0.y, a0.z)); k_ = H * .42; path(p, [S(a0 + V((0, 0, .30 * k_))), S(a0 + V((.03, 0, -k_)))], .035, 'rustd', PAINT, 7); path(p, [S(a0 + V((.03, d, h_))) for d, h_ in ((-.42 * k_, -.55 * k_), (-.28 * k_, -.92 * k_), (0, -1.08 * k_), (.28 * k_, -.92 * k_), (.42 * k_, -.55 * k_))], [.018, .035, .045, .035, .018], 'rustd', PAINT, 7); path(p, [S(a0 + V((.02, -.26 * k_, .12 * k_))), S(a0 + V((.02, .26 * k_, .12 * k_)))], .026, 'rustd', PAINT, 6)
                for i in range(2, n - 3, 2):   # frames inside the bulwark
                    w, up, keel, rake = st(i / n); y = L / 2 - L * i / n - rake; top = z0 + H + up; slab(p, (s * (w * 1.0 - .035), y, top + rail * .5), (.07, .06, rail * .92), 'woodd', WOOD, .008)
                g = [side(.10 + .8 * i / 10, .82) for i in range(11)]; cord(p, [S(V((x.x + .035, x.y, x.z - .07 * abs(math.sin(i * math.pi / 2))))) for i, x in enumerate(g)], .022)
                for h in range(6): q0 = side(.06, .10 + h * .13); relief(p, [S(q0 + V((.006, d, 0))) for d in (0, .10 if h % 2 else .17)], .012, 'white', PAINT)   # draught marks
                for i, seg in enumerate((((0, 0), (0, 1)), ((.25, 1), (.62, 1), (.62, .5), (.25, .5), (.25, 0), (.62, 0)), ((.9, 1), (.9, .5), (1.25, .5), (1.25, 1), (1.25, 0)))): relief(p, [S((lambda q_: V((q_.x + .008, q_.y, q_.z)))(side(.20 + .035 * x, .62 + .20 * z_)) ) for x, z_ in seg], .018, 'white', PAINT)   # a number painted by hand
    return lambda t: st(t) + (z0 + H + st(t)[1],)

def wheel(r=.62, w=.42, hub='brassd', tyre='rubber', spokes=7, lug=14):
    """centred on the origin, axle along X"""
    p = Part(); prof = [(-w / 2, r * .62), (-w / 2, r * .86), (-w * .40, r * .97), (-w * .16, r), (w * .16, r), (w * .40, r * .97), (w / 2, r * .86), (w / 2, r * .62)]
    n = 30; rings = [[V((x, math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr)) for i in range(n)] for x, rr in prof]; v, f = loft(rings, True, False, False); p.add(v, f, tyre, RUBBER, 'b')
    for i in range(lug):
        a = 2 * math.pi * i / lug
        for s in (1, -1): v, f = box((s * w * .24, 0, r * 1.0), (w * .46, r * .11, r * .07), bevel=.012); R_ = Matrix.Rotation(a + s * .11, 3, 'X'); p.add([R_ @ q for q in v], f, tyre, RUBBER, 'b')
    rings = [[V((x, math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr)) for i in range(n)] for x, rr in ((-w * .34, r * .63), (-w * .42, r * .60), (-w * .42, r * .54), (w * .42, r * .54), (w * .42, r * .60), (w * .34, r * .63))]; v, f = loft(rings, True, False, False); p.add(v, f, hub, PAINT, 'b')
    for x in (-w * .22, w * .22):
        rings = [[V((x + d, math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr)) for i in range(n)] for d, rr in ((-.012, r * .55), (.012, r * .55))]
    for i in range(spokes): a = 2 * math.pi * i / spokes; v, f = box((0, 0, r * .33), (w * .40, r * .13, r * .46), bevel=.015); R_ = Matrix.Rotation(a, 3, 'X'); p.add([R_ @ q for q in v], f, hub, PAINT, 'b')
    v, f = loft([ring((x, 0, 0), rr, rr, 12, 'x') for x, rr in ((-w * .52, r * .09), (-w * .50, r * .16), (-w * .3, r * .20), (w * .3, r * .20), (w * .50, r * .16), (w * .52, r * .09))]); p.add(v, f, 'iron', STEEL, 'b')
    for s in (1, -1):
        for i in range(6): a = 2 * math.pi * i / 6; screw(p, (s * w * .425, math.cos(a) * r * .57, math.sin(a) * r * .57), (s, 0, 0), r * .035, 'steel', STEEL, a)
        for q in (.70, .80): relief(p, [(s * w * .502, math.cos(2 * math.pi * i / 48) * r * q, math.sin(2 * math.pi * i / 48) * r * q) for i in range(49)], r * .012, tyre, RUBBER)
    return p

def rod(p, a, b, r=.03, c='iron', k=STEEL, n=7): v, f = tube([a, b], r, n); p.add(v, f, c, k, 'b')
def path(p, P, r=.03, c='iron', k=STEEL, n=7): v, f = tube(P, r, n); p.add(v, f, c, k, 'b')
def slab(p, c, s, co, k=PAINT, bevel=.02, rot=None): v, f = box(c, s, rot, bevel); p.add(v, f, co, k, 'b')
def drum(p, c, r, h, co, k=PAINT, axis='z', n=18, ribs=2, cap='iron'):
    prof = [(0, .92), (.02, 1.0)]
    for i in range(ribs): t = (i + 1) / (ribs + 1); prof += [(t - .035, 1), (t - .015, 1.045), (t + .015, 1.045), (t + .035, 1)]
    prof += [(.98, 1.0), (1, .92)]; c = V(c)
    d = V((0, 0, 1)) if axis == 'z' else V((0, -1, 0)) if axis == 'y' else V((1, 0, 0))
    v, f = loft([ring(c + d * h * (t - .5), r * k_, r * k_, n, axis) for t, k_ in prof]); p.add(v, f, co, k, 'b')
def rails(p, pts, h=.55, r=.018, c='bone', every=1):
    P = [V(q) for q in pts]
    for q in P[::every]: rod(p, q, q + V((0, 0, h)), r, c, PAINT, 5)
    for z in (h, h * .55): path(p, [q + V((0, 0, z)) for q in P], r, c, PAINT, 5)
def window(p, c, s, frame_='brassd', lit=False): slab(p, c, s, frame_, BRASS, .012); s2 = [max(.02, a - .09) if a > .1 else a + .02 for a in s]; slab(p, c, s2, 'lamp' if lit else 'glass', GLOW if lit else GLASS, .006)
def porthole(p, c, r=.13, axis='x', s=1):
    c = V(c); d = V((s, 0, 0)) if axis == 'x' else V((0, s, 0)); u, w_, _ = frame(d); n = 14
    R_ = lambda x, rr: [c + d * x + u * math.cos(2 * math.pi * i / n) * rr + w_ * math.sin(2 * math.pi * i / n) * rr for i in range(n)]
    v, f = loft([R_(-.02, r * 1.25), R_(.03, r * 1.22), R_(.04, r * 1.02), R_(.015, r)], True, False, False); p.add(v, f, 'brassd', BRASS, 'b'); v, f = loft([R_(.012, r), R_(.013, r * .5)], True, False, True); p.add(v, f, 'glass', GLASS, 'b')
def bolts(p, pts, d, r=.022, c='rustd'):
    for q in pts: v, f = ball(q, r, 6, 4); p.add(v, f, c, STEEL, 'b')
def sail(p, corners, belly=.5, c='sail', n=9, m=9, patches=True, t=.008, bone='b'):
    """a four-cornered sail (three corners if two coincide), bellied by the wind along the normal; both faces modelled"""
    A, B, C_, D = [V(q) for q in corners]; N = ((B - A).cross(D - A)); N = N.normalized() if N.length > 1e-6 else V((1, 0, 0)); v, cc = [], []; r = random.Random(3)
    for j in range(m + 1):
        for i in range(n + 1):
            u, w = i / n, j / m; q = (A * (1 - u) + B * u) * (1 - w) + (D * (1 - u) + C_ * u) * w; q += N * belly * math.sin(math.pi * u) ** .8 * math.sin(math.pi * min(1, w * .92 + .04)) ** .8; v.append(q); k = .92 + .1 * math.sin(i * 1.7 + j * 2.1); b = col(c); cc.append(tuple(x * k for x in b))
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]; f = [t for a, b, c, d in f for t in ((a, b, c), (a, c, d))]   # both sheets folded along the same diagonal, or they pass through each other
    p.add(v, f, cc, CLOTH, bone); p.add([q - N * t for q in v], [tuple(reversed(q)) for q in f], cc, CLOTH, bone)

# ------------------------------------------------------------------ things that are only worth modelling to be baked
import lib as _lib
def cord(p, pts, r, c='rope', k=CLOTH, n=6, turns=None):
    """a laid rope: three strands in the detailed double, a plain tube in the light one"""
    pts = [V(q) for q in pts]
    if not _lib.DETAIL: v, f = tube(pts, r, n); p.add(v, f, c, k, 'b'); return
    Q = [];
    for a, b in zip(pts, pts[1:]): m = max(1, int((b - a).length / (r * .5))); Q += [a.lerp(b, i / m) for i in range(m)]
    Q.append(pts[-1]); out = [[], [], []]; s = None; run = 0
    for i, q in enumerate(Q):
        d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); s = frame(d)[0] if s is None else (s - d * s.dot(d)).normalized(); u = d.cross(s); run += (q - Q[i - 1]).length if i else 0
        for j in range(3): a = run / r * 1.05 + j * 2 * math.pi / 3; out[j].append(q + (s * math.cos(a) + u * math.sin(a)) * r * .50)
    for o in out: v, f = tube(o, r * .56, 7); p.add(v, f, c, k, 'b')
def knurl(p, a, b, r, c, k, teeth=26, n=18, deep=.09):
    a, b = V(a), V(b); d = (b - a).normalized(); s, u, _ = frame(d); m = teeth * 4 if _lib.DETAIL else n; L = (b - a).length; e = min(.12 * L, r * .15); R = []
    for t, q in ((0, .90), (e, 1), (L - e, 1), (L, .90)): R.append([a + d * t + (s * math.cos(2 * math.pi * j / m) + u * math.sin(2 * math.pi * j / m)) * r * q * (1 - (deep if _lib.DETAIL and j % 4 in (2, 3) else 0)) for j in range(m)])
    v, f = loft(R); p.add(v, f, c, k, 'b')
def screw(p, at, out, r, c='steel', k=STEEL, turn=.5):
    """a slotted screw head, only in the detailed double"""
    if not _lib.DETAIL: return
    at, out = V(at), V(out).normalized(); s, u, _ = frame(out); v, f = tube([at - out * r * .3, at + out * r * .22, at + out * r * .34], [r, r, r * .72], 20); p.add(v, f, c, k, 'b'); w = s * math.cos(turn) + u * math.sin(turn); t = out.cross(w); z = at + out * r * .36; q = [z + w * r * .74 + t * r * .13, z - w * r * .74 + t * r * .13, z - w * r * .74 - t * r * .13, z + w * r * .74 - t * r * .13]; p.add(q, [(0, 1, 2, 3)] if (q[1] - q[0]).cross(q[2] - q[1]).dot(out) > 0 else [(3, 2, 1, 0)], 'black', PAINT, 'b')
def relief(p, pts, r, c, k):
    """a raised line, for engraving and stitching; only in the detailed double"""
    if _lib.DETAIL: v, f = tube([V(q) for q in pts], r, 6); p.add(v, f, c, k, 'b')
def coil(p, c, r=.22, w=.028, turns=4, co='rope'):
    """rope laid down in a coil"""
    c = V(c)
    for i in range(turns): R_ = r * (1 - .13 * (i % 2)); cord(p, [c + V((math.cos(2 * math.pi * j / 14 + i) * R_, math.sin(2 * math.pi * j / 14 + i) * R_, w * (.9 + 1.5 * i))) for j in range(15)], w, co, n=5)
def ladder(p, a, b, side, w=.20, step=.26, r=.018, c='rustd'):
    a, b, side = V(a), V(b), V(side).normalized(); n = max(2, int((b - a).length / step))
    for s in (1, -1): rod(p, a + side * w * s, b + side * w * s, r, c, PAINT, 6)
    for i in range(1, n): q = a.lerp(b, i / n); rod(p, q - side * w, q + side * w, r * .8, c, PAINT, 5)
def door(p, c, s, out, co='teal'):
    """a door in a frame: hinges, handle, round light. out: +-1 along the thin axis"""
    c = V(c); s = V(s); ax = 0 if s.x < s.y else 1; o = V((out, 0, 0)) if ax == 0 else V((0, out, 0)); side = V((0, 1, 0)) if ax == 0 else V((1, 0, 0)); W = s.y if ax == 0 else s.x; t = s.x if ax == 0 else s.y
    slab(p, c, s, 'rustd', PAINT, .01); d = V(s) * .88; d[ax] = t * 1.5; slab(p, c, d, co, PAINT, .012); f = c + o * t * .78; porthole(p, f + V((0, 0, s.z * .22)), W * .17, 'x' if ax == 0 else 'y', out)
    rod(p, f + side * W * .30 + V((0, 0, -.04)), f + side * W * .30 + o * .05 + V((0, 0, -.04)), .018, 'brass', BRASS, 6); rod(p, f + side * W * .33 + o * .05 + V((0, 0, -.04)), f + side * W * .16 + o * .05 + V((0, 0, -.04)), .014, 'brass', BRASS, 6)
    for z in (-.3, .3): rod(p, f - side * W * .42 + V((0, 0, s.z * z - .06)), f - side * W * .42 + V((0, 0, s.z * z + .06)), .020, 'iron', STEEL, 6)
