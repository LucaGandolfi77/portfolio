"""Bits shared by the city, the train, the tower and the cellars."""
from shell import *
import folk, gear, tin
K = 16; ST, BR, CO, CL, GL, OC, HE, WO, VE, PO, LE = K + lib.STEEL, K + lib.BRASS, K + lib.COPPER, K + lib.CLOTH, K + lib.GLOW, K + lib.OCCULT, K + lib.HEAT, K + lib.WOOD, K + lib.VELVET, K + lib.PORCELAIN, K + lib.LEATHER
IRONC, BRC, COC, WARM, COLD, VIO = (.10, .105, .12), (.80, .50, .16), (.72, .30, .14), (1.0, .60, .27), (.42, .62, 1.0), (.62, .28, 1.0)
def frame_of(a, b): a3, b3 = V((a[0], 0, a[1])), V((b[0], 0, b[1])); d = (b3 - a3).normalized(); o = V((-d.z, 0, d.x)); return a3, d, (b3 - a3).length, o, math.atan2(o.x, o.z)
def run(s, a, b, rows, y=0.0):
    """a plain wall from stacked strips: rows of (height0, height1, surface, tint)"""
    a3, d, L, o, yaw = frame_of(a, b); n = max(1, round(L / 3))
    for r in rows: y0, y1, k = r[:3]; t = r[3] if len(r) > 3 else (1, 1, 1); s.grid(a3 + V((0, y + y0, 0)), d * L, (0, y1 - y0, 0), n, max(1, round((y1 - y0) / 3)), k, t)
    return a3, d, L, o, yaw
def ringf(s, cx, cz, r0, r1, k, tint=(1, 1, 1), y=0.0, n=64):
    for j in range(n): a, b = TAU * j / n, TAU * (j + 1) / n; q = [V((cx + math.sin(e) * r, y, cz + math.cos(e) * r)) for e, r in ((a, r1), (b, r1), (b, r0), (a, r0))]; s.face(q if r0 > 0 else q[:2] + [V((cx, y, cz))], k, tint)
def roundwall(s, cx, cz, R, N, fn, a0=62, a1=298):
    """N flat bays round the north of a circle; fn(i, from, to, middle, yaw, inward)"""
    at = lambda a: (cx + math.sin(a) * R, cz + math.cos(a) * R)
    for i in range(N):
        p, q = at(math.radians(a0 + (a1 - a0) * (i + 1) / N)), at(math.radians(a0 + (a1 - a0) * i / N)); m = V(((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2)); yaw = math.atan2(cx - m.x, cz - m.z); fn(i, p, q, m, yaw, V((math.sin(yaw), 0, math.cos(yaw))))
def pipe(s, pts, r, tint=COC, k=CO, n=10, flange=True):
    p = Part(); v, f = lib.tube([V((x, -z, y)) for x, y, z in pts], r, n); p.add(v, f, tint, k - K, 'x')
    if flange:
        for i in range(len(pts) - 1):
            a, b = (V((pts[j][0], -pts[j][2], pts[j][1])) for j in (i, i + 1)); d = (b - a).normalized()
            for c in (a + d * r * .4, b - d * r * .4): folk.disc(p, c - d * .04, d, r * 1.28, .08, 'brass', lib.BRASS, 'x', n + 2)
    s.part(p)
def lamp(s, x, z, y=0.0, h=2.9, w=80, c=WARM, tint=IRONC, r=.05):
    s.lathe((x, y, z), [(.22, 0), (.22, .14), (.09, .26), (r * 1.2, .9), (r, h - .3), (.12, h - .2), (.12, h - .12)], ST, tint, 10); p = Part(); v, f = lib.loft([lib.ring((0, 0, q), e, e, 8) for q, e in ((0, .10), (.05, .17), (.40, .22), (.44, .12))]); p.add(v, f, (1.0, .68, .36) if c is WARM else c, lib.GLOW, 'x'); v, f = lib.loft([lib.ring((0, 0, q), e, e, 8) for q, e in ((.43, .27), (.47, .25), (.60, .08), (.70, .02))]); p.add(v, f, 'brass', lib.BRASS, 'x'); s.part(p, (x, y + h - .12, z)); s.light((x, y + h + .15, z), c, w, .2, 1.7)
def cage(s, at, c=WARM, w=34, k=1.0, drop=.5):
    """a lamp in a cage, hanging"""
    p = Part(); v, f = lib.tube([(0, 0, .16), (0, 0, .16 + drop)], .010, 5); p.add(v, f, 'iron', lib.STEEL, 'x'); v, f = lib.ball((0, 0, 0), (.085, .085, .11), 10, 8); p.add(v, f, c, lib.GLOW, 'x')
    for i in range(4): a = math.pi / 2 * i; v, f = lib.tube([(0, 0, -.16), (math.cos(a) * .13, math.sin(a) * .13, 0), (0, 0, .16)], .009, 4); p.add(v, f, 'brassd', lib.BRASS, 'x')
    s.part(p, at, 0, k); s.light(at, c, w, .10, 1.0 * k)
def drift(s, a, b, w=.8, h=.45, tint=(1, 1, 1)): s.profile(a, b, [(w, .008), (w * .72, h * .16), (w * .4, h * .5), (w * .15, h * .85), (0, h)], SNOW, tint)
def heap(s, x, z, r, h, y=0.0, seed=1): rnd = random.Random(seed); s.lathe((x, y, z), [(r, .004), (r * .82, h * .30), (r * .5, h * .74), (r * .2, h * .97), (0, h)], SNOW, (1, 1, 1), 14)
def facade(s, a, b, H, tint, seed=1, y=0.0, lit=.35, bay=2.5, floor=3.0, base=1.3, snow=True, dark=1.0):
    a3, d, L, o, yaw = run(s, a, b, [(0, base, ASHLAR, (.42, .40, .42)), (base, H, ASHLAR, tint)], y); rnd = random.Random(seed); n = max(1, round(L / bay)); m = max(1, int((H - base) / floor)); pale = tuple(min(1.6, t * 1.5 + .25) for t in tint)
    for i in range(n):
        for j in range(m):
            c = a3 + d * L * (i + .5) / n + V((0, y + base + floor * (j + .52), 0)); w, h = 1.0, 1.7; on = rnd.random() < lit; P = lambda u, v, e: c + d * u + V((0, v, 0)) + o * e
            q = [P(-w / 2, -h / 2, .02), P(w / 2, -h / 2, .02), P(w / 2, h / 2, .02), P(-w / 2, h / 2, .02)]; g = rnd.uniform(.35, .8) * dark
            if on: s.face(q, GL, (1.0 * g, .55 * g, .22 * g))
            else: s.face(q, WINDOW, (.35, .4, .5))
            for u, v, ww, hh, e in ((0, -h / 2 - .06, w + .36, .12, .14), (0, h / 2 + .10, w + .30, .20, .12), (-w / 2 - .06, 0, .12, h, .06), (w / 2 + .06, 0, .12, h, .06), (0, 0, .05, h, .04), (0, .25, w, .05, .04)): s.box(P(u, v, e / 2), (ww, hh, e), ASHLAR if e > .05 else ST, pale if e > .05 else (.05, .05, .06), yaw)
            if snow: s.box(P(0, -h / 2 + .03, .10), (w + .3, .07, .12), SNOW, (1, 1, 1), yaw)
    p0, p1 = (a3.x, a3.z), ((a3 + d * L).x, (a3 + d * L).z); up = lambda pr: [(u, y + v) for u, v in pr]
    s.profile(p0, p1, up([(0, base - .10), (.10, base - .08), (.10, base + .04), (0, base + .08)]), ASHLAR, pale); s.profile(p0, p1, up([(0, H - .55), (.12, H - .50), (.14, H - .34), (.34, H - .16), (.38, H), (0, H + .001)]), ASHLAR, pale)
    if snow: s.profile(p0, p1, up([(.40, H), (.40, H + .12), (.2, H + .24), (-.6, H + .30)]), SNOW)
    return a3, d, L, o, yaw
def rail(s, a, b, H=1.0, k=ASHLAR, tint=(.75, .74, .76), step=.55, snow=True):
    a3, d, L, o, yaw = frame_of(a, b); c = a3 + d * L / 2; s.box(c + V((0, .11, 0)), (L, .22, .42), k, tint, yaw); s.box(c + V((0, H - .08, 0)), (L, .16, .46), k, tint, yaw); snow and s.box(c + V((0, H + .04, 0)), (L, .09, .36), SNOW, (1, 1, 1), yaw)
    for i in range(int(L / step)): p = a3 + d * step * (i + .5); s.lathe((p.x, .22, p.z), [(.10, 0), (.06, .10), (.11, .28), (.06, H - .48), (.09, H - .38)], k, tint, 6)
def gate(s, x0, x1, z, H, w, h, rows, frame=ASHLAR, ft=(.9, .88, .86), cx=0, clock=False):
    """a wall with an opening"""
    L = run(s, (x0, z), (cx - w / 2, z), rows); R_ = run(s, (cx + w / 2, z), (x1, z), rows); k, t = rows[-1][2], (rows[-1][3] if len(rows[-1]) > 3 else (1, 1, 1)); s.grid((cx - w / 2, h, z), (w, 0, 0), (0, H - h, 0), 1, 1, k, t)
    for sd in (1, -1): s.box((cx + sd * (w / 2 + .20), h / 2, z + .08), (.40, h, .44), frame, ft); s.box((cx + sd * (w / 2 + .2), .16, z + .12), (.52, .32, .54), frame, ft)
    s.box((cx, h + .20, z + .10), (w + 1.0, .42, .48), frame, ft); return L, R_
def lane(s, d, k, tint=(1, 1, 1), H=3.4, wk=ASHLAR, wt=(.5, .5, .52)):
    x0, z0, x1, z1 = d; s.floor(x0 - .3, z0, x1 + .3, z1, k, tint, y=-.004)
    if H:
        for sd, x in ((1, x0 - .3), (-1, x1 + .3)): s.grid((x, 0, z1 if sd > 0 else z0), (0, 0, z0 - z1 if sd > 0 else z1 - z0), (0, H, 0), 2, 1, wk, wt)
def barrel(s, x, z, r=.34, h=.95, y=0.0, tint=(1, 1, 1)): s.lathe((x, y, z), [(r * .82, 0), (r * .96, h * .22), (r, h * .5), (r * .96, h * .78), (r * .82, h), (r * .74, h - .04), (0, h - .04)], PLANK, tint, 12); [s.lathe((x, y, z), [(r * q + .012, h * e - .03), (r * q + .02, h * e), (r * q + .012, h * e + .03)], ST, IRONC, 12) for e, q in ((.22, .96), (.78, .96))]
def crate(s, x, y, z, w, h, d, yaw=0.0, tint=(1, 1, 1)):
    s.box((x, y + h / 2, z), (w, h, d), PLANK, tint, yaw); R = Matrix.Rotation(yaw, 3, 'Y')
    for u in (-1, 1):
        for v in (-1, 1): c = V((x, y + h / 2, z)) + R @ V((u * w / 2, 0, v * d / 2)); s.box(c, (.09, h + .03, .09), BR, (.35, .20, .07), yaw); 
        c = V((x, y + h - .04, z)) + R @ V((0, 0, u * d / 2)); s.box(c, (w, .08, .05), WO, (.11, .05, .02), yaw)
def cogwall(s, name, c, r, t, teeth, speed, zi, tint=BRC, k=lib.BRASS, axis='z', flat=False, spokes=6):
    """a wheel that turns: it gets its own object"""
    g = s.group; s.group = name; wheel(s, c, r, t, teeth, k, tint, 0, flat, spokes); s.group = g; s.spin = getattr(s, 'spin', []) + [[name, *[round(x, 3) for x in c], 'y' if flat else axis, speed, zi]]
def bell(s, at, r, h, tint=(.72, .43, .14), swing=0.0):
    x, y, z = at; s.lathe(at, [(r, 0), (r * 1.02, h * .05), (r * .86, h * .18), (r * .66, h * .45), (r * .56, h * .74), (r * .40, h * .92), (.0, h)], BR, tint, 22); s.lathe(at, [(0, h * .98), (r * .36, h * .86), (r * .5, h * .7), (r * .6, h * .42), (r * .8, h * .16), (r * .94, .01)][::-1] if False else [(r * .94, .012), (r * .97, .012)], BR, tint, 22)
    for e, q in ((.10, .97), (.55, .635), (.62, .615)): s.lathe(at, [(r * q, h * e), (r * q + .03, h * e + .01), (r * q + .03, h * e + .04), (r * q, h * e + .05)], BR, (.95, .62, .2), 22)
    p = Part(); v, f = lib.ball((0, 0, -.05), r * .17, 10, 8); p.add(v, f, 'iron', lib.STEEL, 'x'); v, f = lib.tube([(0, 0, 0), (0, 0, h * .6)], r * .04, 6); p.add(v, f, 'iron', lib.STEEL, 'x'); s.part(p, at); s.box((x, y + h + .1, z), (r * .5, .26, r * .3), ST, IRONC)
def skyline(s, cx, cz, R, a0, a1, n, seed=5, y=-.2, k=1.0):
    """a dark city: houses with a few lit windows, spires, chimneys, towers that throw lightning at each other"""
    rnd = random.Random(seed); i = 0; a = a0
    while a < a1:
        w = rnd.uniform(5, 10) * k; h = rnd.uniform(5, 11) * k; r = R + rnd.uniform(-3, 5); c = V((cx + math.sin(a) * r, y, cz + math.cos(a) * r)); yaw = a + math.pi; RR = Matrix.Rotation(yaw, 3, 'Y'); P = lambda u, v, e: c + RR @ V((u, v, e)); t = rnd.uniform(.16, .30); s.box(P(0, h / 2, 0), (w, h, 4), ASHLAR, (t, t * 1.05, t * 1.35), yaw); s.box(P(0, h + .12, 0), (w + .5, .3, 4.4), SNOW, (.55, .62, .8), yaw)
        for u in range(int(w / 1.5)):
            for v in range(int(h / 2.0)):
                if rnd.random() < .26: g = rnd.uniform(.4, .9); uu, vv = -w / 2 + .9 + u * 1.5, 1.4 + v * 2.0; s.face([P(uu - .3, vv - .5, 2.03), P(uu + .3, vv - .5, 2.03), P(uu + .3, vv + .5, 2.03), P(uu - .3, vv + .5, 2.03)], GL, (g, .55 * g, .2 * g))
        q = rnd.random(); e = P(rnd.uniform(-w * .25, w * .25), 0, 0)
        if q < .20: s.lathe((e.x, y, e.z), [(1.5, h), (1.5, h + 2.5), (1.7, h + 2.6), (.5, h + 4.4), (.12, h + 10.5), (0, h + 11)], BR, (.36, .24, .10), 8)
        elif q < .45: s.lathe((e.x, y, e.z), [(.75, h - 1), (.60, h + 6), (.72, h + 6.1), (.72, h + 6.5)], BRICK, (.45, .42, .45), 8); s.glow.append([round(e.x, 2), y + h + 6.9, round(e.z, 2), 1, .4, .14, 1.6])
        elif q < .60: s.lathe((e.x, y, e.z), [(.9, h), (.28, h + 5), (.2, h + 7), (.5, h + 7.1), (.2, h + 7.3)], ST, (.12, .12, .14), 6); p = Part(); v_, f_ = lib.ball((0, 0, 0), .7, 10, 8); p.add(v_, f_, (.45, .7, 1.0), lib.GLOW, 'x'); s.part(p, (e.x, y + h + 8, e.z)); s.glow.append([round(e.x, 2), y + h + 8, round(e.z, 2), .4, .65, 1, 3.4])
        a += (w + rnd.uniform(-.5, 1.2)) / R; i += 1
def pine(s, x, z, h, y=0.0, n=7, seed=1):
    rnd = random.Random(seed); s.lathe((x, y, z), [(h * .035, 0), (h * .03, h * .2)], WO, (.07, .04, .025), 5)
    for i in range(4): b = h * (.12 + i * .20); r = h * (.23 - i * .045); a = rnd.random() * 6; s.lathe((x, y, z), [(r, b), (r * .45, b + h * .17), (.0, b + h * .32)], CL, (.018, .045, .035), n, a, a + TAU); s.lathe((x, y, z), [(r * .80, b + h * .068), (r * .42, b + h * .19), (.0, b + h * .335)], SNOW, (.8, .85, 1), n, a + .3, a + .3 + TAU)
def barge(s, at, yaw, L=9.0, tint=(.18, .05, .04)):
    p = Part(); W = L * .19; R = []
    for t, w, lo in ((0, .55, .5), (.12, .9, .1), (.5, 1, 0), (.82, .85, .1), (1, .08, .6)): R.append([V((x * w * W, (.5 - t) * L, lo + (1.5 + .5 * t * t - lo) * z)) for x, z in ((0, 0), (.6, .06), (.95, .45), (1, 1), (-1, 1), (-.95, .45), (-.6, .06))])
    v, f = lib.loft(R); p.add(v, f, [tint if q.z > .9 else (.05, .05, .06) for q in v], lib.STEEL, 'x'); v, f = lib.box((0, L * .22, 2.1), (W * 1.1, L * .24, 1.3), bevel=.06); p.add(v, f, 'wood', lib.WOOD, 'x'); v, f = lib.tube([(0, L * .1, 1.6), (0, L * .1, 3.9)], .24, 12); p.add(v, f, 'black', lib.STEEL, 'x'); v, f = lib.box((0, L * .22 - L * .122, 2.2), (W * .7, .03, .45)); p.add(v, f, (1, .55, .2), lib.GLOW, 'x'); s.part(p, at, yaw); R3 = Matrix.Rotation(yaw, 3, 'Y'); c = V(at) + R3 @ V((0, 2.80, -L * .22)); s.box(c, (W * 1.25, .16, L * .27), SNOW, (1, 1, 1), yaw)
def dial(s, c, r, tint=(.95, .86, .62), face=GL, hands=True, yaw=0.0, zi=None, name='hands'):
    """a clock face standing up, facing south"""
    x, y, z = c; n = 40; s.face([V((x + math.sin(-TAU * i / n) * r, y + math.cos(TAU * i / n) * r, z)) for i in range(n)], face, tint); p = Part(); folk.disc(p, (0, 0, 0), (0, -1, 0), r * 1.10, .30, 'brass', lib.BRASS, 'x', 40) if False else None
    for i in range(n): a, b = TAU * i / n, TAU * (i + 1) / n; m = (a + b) / 2; s.box((x + math.sin(m) * r * 1.05, y + math.cos(m) * r * 1.05, z + .12), (r * TAU / n * 1.08, r * .11, .30), GILT, (1, 1, 1)) if False else None
    v = []; prof = [(r * .99, .0), (r * .99, .22), (r * 1.05, .34), (r * 1.13, .22), (r * 1.13, -.1)]
    for i in range(n):
        A, B = -TAU * i / n, -TAU * (i + 1) / n
        for (r0, e0), (r1, e1) in zip(prof, prof[1:]): s.face([V((x + math.sin(A) * r0, y + math.cos(A) * r0, z + e0)), V((x + math.sin(A) * r1, y + math.cos(A) * r1, z + e1)), V((x + math.sin(B) * r1, y + math.cos(B) * r1, z + e1)), V((x + math.sin(B) * r0, y + math.cos(B) * r0, z + e0))], BR, BRC)
    for i in range(12): a = TAU * i / 12; p = Part(); v_, f_ = lib.box((math.sin(a) * r * .82, 0, math.cos(a) * r * .82), (r * .055, .05, r * (.24 if i % 3 == 0 else .15)), rot=Matrix.Rotation(a, 3, 'Y')); p.add(v_, f_, 'black', lib.STEEL, 'x'); s.part(p, (x, y, z + .06))
    if hands:
        for nm, L, w, sp in ((name + 'm', .80, .045, -.105), (name + 'h', .52, .07, -.012)): g = s.group; s.group = nm; p = Part(); v_, f_ = lib.box((0, 0, r * L * .42), (r * w, .06, r * L), bevel=.01); p.add(v_, f_, 'black', lib.STEEL, 'x'); folk.disc(p, (0, .05, 0), (0, -1, 0), r * .08, .12, 'brass', lib.BRASS, 'x', 16); s.part(p, (x, y, z + .20 + (.08 if nm[-1] == 'm' else 0)), 0); s.group = g; s.spin = getattr(s, 'spin', []) + [[nm, x, y, z, 'z', sp, zi]]
