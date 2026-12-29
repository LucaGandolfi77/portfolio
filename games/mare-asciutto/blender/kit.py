"""Shipyard parts: hulls, wheels, rails, cabins, sails. Vehicles of the Dry Sea are boats put on wheels."""
from lib import *
import random
V = Vector
rnd = random.Random(7)

def lerp(a, b, t): return a + (b - a) * t
def sm(a, b, x):
    t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def hull(p, L, W, H, z0, c, c2='rust', deck='plank', stern=.86, bow=1.0, sheer=.28, rail=.34, line=.42, n=22, drop=.0, flat=.62, open_=None, stripe=None):
    """a boat hull, stern at +Y, bow at -Y. Bottom at z0, deck at z0+H, bulwark rail above it. open_=(t0,t1,depth) sinks a hold into the deck"""
    rows, C, K = [], [], []
    def st(t):   # t 0 stern .. 1 bow
        a = max(0, (t - .56) / .44); w = W / 2 * (1 - a ** 2.3 * bow) * lerp(stern, 1, sm(0, .28, t)); w = max(w, .035)
        up = sheer * (max(0, t - .45) / .55) ** 2 + sheer * .35 * (max(0, .3 - t) / .3) ** 2
        keel = z0 + H * (.62 * max(0, (t - .72) / .28) ** 2.2 + .16 * max(0, (.16 - t) / .16) ** 1.5)
        rake = L * .055 * a ** 2
        return w, up, keel, rake
    prof = [(0, 0), (flat * .55, .012), (flat, .05), (flat + .20, .17), (.93, line * .98), (.955, line), (.985, .74), (1.0, 1.0), (1.03, 1.0 + rail / H * .5), (1.045, 1 + rail / H)]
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
            for j, (u, h) in enumerate(prof): cc.append(col(c2) if j <= 4 else col(stripe) if stripe and j in (7,) else col(c))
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
        path = [V((st(t)[0] * 1.05 * s, L / 2 - L * t - st(t)[3], z0 + H + st(t)[1] + rail)) for t in ts]; vv, ff = tube(path, .045, 6); p.add(vv, ff, 'woodd', WOOD, 'b')
        path = [V((st(t)[0] * 1.0 * s, L / 2 - L * t - st(t)[3] * .9, z0 + H + st(t)[1] - .02)) for t in ts]; vv, ff = tube(path, .035, 6); p.add(vv, ff, 'rustd', PAINT, 'b')
    vv, ff = tube([V((0, L / 2 - L - st(1)[3] * h, st(1)[2] + (z0 + H + st(1)[1] + rail - st(1)[2]) * h)) for h in (0, .3, .6, 1.04)], [.05, .055, .06, .065], 7); p.add(vv, ff, 'rustd', PAINT, 'b')
    return lambda t: st(t) + (z0 + H + st(t)[1],)

def wheel(r=.62, w=.42, hub='brassd', tyre='rubber', spokes=7, lug=14):
    """centred on the origin, axle along X"""
    p = Part(); prof = [(-w / 2, r * .62), (-w / 2, r * .86), (-w * .40, r * .97), (-w * .16, r), (w * .16, r), (w * .40, r * .97), (w / 2, r * .86), (w / 2, r * .62)]
    n = 26; rings = [[V((x, math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr)) for i in range(n)] for x, rr in prof]; v, f = loft(rings, True, False, False); p.add(v, f, tyre, RUBBER, 'b')
    for i in range(lug):
        a = 2 * math.pi * i / lug
        for s in (1, -1): v, f = box((s * w * .24, 0, r * 1.0), (w * .46, r * .11, r * .07), bevel=.012); R_ = Matrix.Rotation(a + s * .11, 3, 'X'); p.add([R_ @ q for q in v], f, tyre, RUBBER, 'b')
    rings = [[V((x, math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr)) for i in range(n)] for x, rr in ((-w * .34, r * .63), (-w * .42, r * .60), (-w * .42, r * .54), (w * .42, r * .54), (w * .42, r * .60), (w * .34, r * .63))]; v, f = loft(rings, True, False, False); p.add(v, f, hub, PAINT, 'b')
    for x in (-w * .22, w * .22):
        rings = [[V((x + d, math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr)) for i in range(n)] for d, rr in ((-.012, r * .55), (.012, r * .55))]
    for i in range(spokes): a = 2 * math.pi * i / spokes; v, f = box((0, 0, r * .33), (w * .40, r * .13, r * .46), bevel=.015); R_ = Matrix.Rotation(a, 3, 'X'); p.add([R_ @ q for q in v], f, hub, PAINT, 'b')
    v, f = loft([ring((x, 0, 0), rr, rr, 12, 'x') for x, rr in ((-w * .52, r * .09), (-w * .50, r * .16), (-w * .3, r * .20), (w * .3, r * .20), (w * .50, r * .16), (w * .52, r * .09))]); p.add(v, f, 'iron', STEEL, 'b')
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
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]; f = [q for q in f]
    p.add(v, f, cc, CLOTH, bone); p.add([q - N * t for q in v], [tuple(reversed(q)) for q in f], cc, CLOTH, bone)
