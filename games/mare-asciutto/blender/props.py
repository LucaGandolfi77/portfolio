"""What the sea left behind: a lighthouse, wrecks, anchors, buoys, stacks of rock, the dry harbour and its dam; and small things to aim at."""
from kit import *
from mathutils import noise as mn
import lib as _l
from vehicles import cabin, motor

def one(fn):
    def f(): p = Part(); fn(p); return p
    return f
def tone(c, k): c = col(c); return tuple(min(1, x * k) for x in c)

def rock(p, h, r, seed, lean=(0, 0), steps=26, n=30, top=.55):
    """a sea stack: strata cut by water, wide foot, undercut"""
    if _l.DETAIL: steps, n = steps * 5, n * 5
    R_ = random.Random(seed); off = V((R_.uniform(0, 50), R_.uniform(0, 50), R_.uniform(0, 50))); rings, cc = [], []
    for i in range(steps + 1):
        t = i / steps; z = -1.5 + (h + 1.5) * t; base = r * (1.18 - .30 * sm(0, .12, t) + .10 * sm(.12, .35, t) - (1 - top) * sm(.35, 1, t)); base *= 1 if t < .93 else math.sqrt(max(.02, 1 - ((t - .93) / .075) ** 2)) if t < 1 else .12
        strat = .06 * math.sin(z * 2.6 + R_.uniform(-.1, .1)) + .04 * math.sin(z * 5.9); row = []
        for j in range(n):
            a = 2 * math.pi * j / n; d = V((math.cos(a), math.sin(a), 0)); q = d * base + V((0, 0, z)); f = mn.noise((q + off) * (1.4 / r)) * .55 + mn.noise((q + off) * (3.4 / r)) * .24 + mn.noise((q + off) * (8 / r)) * .09 - .20 * abs(mn.noise((q + off) * V((1, 1, .35)).length * 0 + V(((q.x + off.x) * 2.6 / r, (q.y + off.y) * 2.6 / r, z * .9 / r)))) + (.05 * abs(mn.noise((q + off) * (17 / r))) if _l.DETAIL else .012); rr = base * (1 + f * .55 + strat); row.append(V((d.x * rr + lean[0] * t * h, d.y * rr * .86 + lean[1] * t * h, z + mn.noise((q + off) * (2.2 / r) + V((9, 9, 9))) * .22 * r * (t > .05))))
            s = .82 + .28 * math.sin(z * 2.6) * .5 + .25 * f; k = sm(.10, .0, t); c1 = col('rock'); c2 = col('ochre'); mixk = .25 + .25 * math.sin(z * 1.7 + a); c = [c1[u] * (1 - mixk) + c2[u] * mixk * .8 for u in range(3)]; sa = col('salt'); cc.append(tuple((c[u] * (1 - k * .55) + sa[u] * k * .55) * s for u in range(3)))
        rings.append(row)
    v, f = loft(rings, True, False, True); cc.append(cc[-1]); p.add(v, f, cc, ROCK, 'b')

def chisel(q, seed, r, cuts=11, deep=.78):
    """break a round stone along flat planes"""
    R_ = random.Random(seed)
    for _ in range(cuts):
        d = V((R_.gauss(0, 1), R_.gauss(0, 1), R_.gauss(0, 1))).normalized(); h = r * R_.uniform(deep, 1.02); x = q.dot(d) - h
        if x > 0: q = q - d * x * .94
    return q
def stone(p, size, seed, n, m, cuts=11, tone_='rock', lift=0):
    k = 5 if _l.DETAIL else 1; v, ff = ball((0, 0, 0), (1, 1, 1), n * k, m * k); o = V((seed * 7, 3, 1)); out, cc = [], []
    for q in v:
        a = chisel(q * (1 + .34 * mn.noise(q * 1.1 + o)), seed, 1, cuts); a = a * (1 + .05 * mn.noise(q * 4 + o)); 
        if _l.DETAIL: a = a * (1 - .035 * abs(mn.noise(q * 7 + o)) - .012 * abs(mn.noise(q * 19 + o)))
        cc.append(tone(tone_, .9 + .5 * mn.noise(q * 1.7 + o))); out.append(V((a.x * size[0], a.y * size[1], a.z * size[2] + lift)))
    p.add(out, ff, cc, ROCK, 'b')
def sack(p, at, r, s=(.36, .20, .125), co='canvas'):
    """a full sack: pinched corners, a tied mouth, a seam"""
    k = 4 if _l.DETAIL else 1; v, f = ball((0, 0, 0), (1, 1, 1), 18 * k, 10 * k); M = Matrix.Rotation(r, 3, 'Z'); o = V(at) * 5; out = []
    for q in v:
        x, y, z = q; e = abs(x) ** 3; X = x * s[0]; Y = y * s[1] * (1 + .30 * e) * (1 - .10 * (1 - x * x)); Z = z * s[2] * (1 - .42 * e); g = .012 * mn.noise(V((x * 5, y * 3, z * 3)) + o) + (.006 * mn.noise(V((x * 17, y * 5, z * 5)) + o) * (.3 + e) if _l.DETAIL else 0); out.append(M @ V((X + q.x * g, Y + q.y * g * 2, Z + q.z * g * 2 - (.018 * math.exp(-(x / .3) ** 2) if z > 0 else 0))) + V(at))
    p.add(out, f, [tone(co, .92 + .2 * mn.noise(q * 2 + o)) for q in v], CLOTH, 'b')
    relief(p, [M @ V((x / 12 * s[0] * .97, -math.sqrt(max(0, 1 - (x / 12) ** 2)) * s[1] * (1 + .30 * abs(x / 12) ** 3) * (1 - .10 * (1 - (x / 12) ** 2)), .004)) + V(at) for x in range(-12, 13)], .0035, 'rope', CLOTH)
    e_ = V((s[0] * 1.0, 0, 0)); v, f = tube([M @ (e_ * t) + V(at) for t in (.93, 1.0, 1.10, 1.16)], [.040, .024, .034, .042], 9); p.add(v, f, co, CLOTH, 'b'); cord(p, [M @ (e_ * 1.0 + V((0, math.cos(2 * math.pi * i / 9) * .027, math.sin(2 * math.pi * i / 9) * .027))) + V(at) for i in range(10)], .007, n=5)
def faro(p):
    prof = [(0, 4.6), (.8, 4.5), (1.0, 3.7), (3, 3.45), (10, 2.75), (16.2, 2.35), (16.5, 2.9), (16.9, 3.2), (17.2, 3.2)]; n = 32
    n = 40; rings = []; cc = []
    for i in range(len(prof) - 1):
        (z0, r0), (z1, r1) = prof[i], prof[i + 1]; k = max(1, int((z1 - z0) / .8))
        for q in range(k): t = q / k; rings.append((z0 + (z1 - z0) * t, r0 + (r1 - r0) * t))
    rings.append(prof[-1]); pts = [[V((math.cos(2 * math.pi * j / n) * r, math.sin(2 * math.pi * j / n) * r, z)) for j in range(n)] for z, r in rings]
    for (z, r) in rings:
        band = int((z - 1) / 3.2) % 2 == 1 and 1 < z < 16; c = 'hullred' if band else 'chalk' if z > 1 else 'rock'; cc += [tone(c, .9 + .14 * mn.noise(V((j * .7, z * .6, 3)))) for j in range(n)]
    v, f = loft(pts, True, True, True); cc += [col('rock'), col('plank')]; p.add(v, f, cc, PAINT, 'b')
    ringp = [(math.cos(2 * math.pi * i / 16) * 3.05, math.sin(2 * math.pi * i / 16) * 3.05, 17.2) for i in range(17)]; rails(p, ringp, 1.0, .03, 'rustd')
    v, f = loft([ring((0, 0, z), r, r, 12) for z, r in ((17.2, 1.7), (18.0, 1.7), (18.05, 1.62))]); p.add(v, f, 'bone', PAINT, 'b')
    v, f = loft([ring((0, 0, z), r, r, 12) for z, r in ((18.05, 1.5), (19.9, 1.5))]); p.add(v, f, 'glass', GLASS, 'b')
    v, f = ball((0, 0, 19.0), (.55, .55, .75), 12, 8); p.add(v, f, 'lamp', GLOW, 'b')
    for i in range(12): a = 2 * math.pi * (i + .5) / 12; rod(p, (math.cos(a) * 1.58, math.sin(a) * 1.58, 18), (math.cos(a) * 1.58, math.sin(a) * 1.58, 20), .045, 'brassd', BRASS)
    v, f = loft([ring((0, 0, z), r, r, 16) for z, r in ((19.9, 1.95), (20.0, 2.0), (20.6, 1.35), (21.2, .42), (21.5, .30), (21.7, .36), (21.9, .1))]); p.add(v, f, 'hullred', PAINT, 'b'); rod(p, (0, 0, 21.8), (0, 0, 24), .035)
    slab(p, (0, -3.7, 1.5), (1.2, .4, 2.2), 'teal', PAINT, .05)
    for z in (6, 10.5, 14): y = -lerp(3.45, 2.35, (z - 3) / 13); slab(p, (0, y, z), (.6, .25, .9), 'ink', GLASS, .05); slab(p, (0, y - .06, z - .53), (.95, .34, .14), 'rock', ROCK, .03); slab(p, (0, y - .02, z + .55), (.95, .30, .16), 'rock', ROCK, .03); [slab(p, (s * .40, y - .02, z), (.14, .28, 1.0), 'rock', ROCK, .02) for s in (1, -1)]; slab(p, (0, y - .10, z), (.05, .08, .9), 'white', PAINT, .005); slab(p, (0, y - .10, z), (.6, .08, .05), 'white', PAINT, .005)
    for i in range(16): a = 2 * math.pi * (i + .5) / 16; d = V((math.cos(a), math.sin(a), 0)); path(p, [d * 2.36 + V((0, 0, 15.6)), d * 2.62 + V((0, 0, 16.4)), d * 3.05 + V((0, 0, 16.85))], .07, 'rustd', PAINT, 6)
    for i in range(14): a = 2 * math.pi * i / 14; q = Part(); stone(q, (.75, .55, .5), i + 40, 9, 6, 8); M = Matrix.Rotation(a, 3, 'Z'); p.add([M @ x + V((math.cos(a) * 4.7, math.sin(a) * 4.7, .1)) for x in q.v], q.f, q.c, q.k, 'b')
    slab(p, (6.6, 2, 1.6), (5.5, 4.5, 3.6), 'chalk', PAINT, .12); slab(p, (6.6, 2, 3.7), (6.1, 5.1, .35), 'hullred', PAINT, .08); slab(p, (6.6, -.3, 1.1), (1.1, .2, 2.1), 'teal', PAINT, .04); window(p, (8.3, -.28, 1.8), (.9, .12, .9), 'woodd', True); window(p, (5.0, -.28, 1.8), (.9, .12, .9), 'woodd', True)
    drum(p, (10.2, .5, .8), .8, 1.6, 'rust', PAINT)

def wreck(p, L, W, H, broken=True):
    """a steel ship aground, listing, ribs bare amidships"""
    q = Part(); n = 34; ts = [i / n for i in range(n + 1)]; prof = [(0, 0), (.45, .015), (.72, .06), (.90, .20), (.98, .42), (1.0, .66), (1.02, .84), (1.05, 1.0)]; m = len(prof); R_ = random.Random(4)
    def st(t): a = max(0, (t - .6) / .4); w = W / 2 * (1 - a ** 2.2) * lerp(.72, 1, sm(0, .22, t)); return max(w, .06), H * (1 + .30 * a ** 2 + .10 * sm(.25, 0, t)), H * .5 * max(0, (t - .78) / .22) ** 2
    for s in (1, -1):
        v, f, cc = [], [], []
        for t in ts:
            w, top, keel = st(t)
            for (u, h) in prof:
                z = keel + (top - keel) * h; d = .05 * mn.noise(V((t * 20, h * 5, s))) * W; v.append(V((s * (w * u + d * (u > .5)), L / 2 - L * t - L * .05 * max(0, (t - .6) / .4) ** 2 * h, z))); r = mn.noise(V((t * 14, h * 4, s * 3))) * .5 + .5; r2 = mn.noise(V((t * 50, h * 2, s * 5))) * .5 + .5; base = col('hullblue') if h > .40 else col('hullred'); ru = col('rust'); k = min(1, max(0, r * 1.5 - .35 + (r2 - .5) * .8 + (.35 if h < .2 else 0))); cc.append(tuple(base[i] * (1 - k) * .8 + ru[i] * k for i in range(3)))
        for i in range(n):
            for j in range(m - 1):
                t = (i + .5) / n; hole = broken and .30 < t < .52 and j >= (3 if s > 0 else 2) and mn.noise(V((t * 26, j * .9, s * 7))) > -.22
                if hole or (broken and s > 0 and .12 < t < .2 and j in (3, 4)): continue
                a, b = i * m + j, (i + 1) * m + j; g = (a, a + 1, b + 1, b); f.append(g if s > 0 else tuple(reversed(g)))
        q.add(v, f, cc, PAINT, 'b'); q.add([V((x.x - s * min(abs(x.x), .16), x.y, x.z + .06)) for x in v], [tuple(reversed(g)) for g in f], [tone('rustd', .8)] * len(v), PAINT, 'b')
    for i in range(3, n - 2, 1):
        t = i / n; w, top, keel = st(t); path(q, [(s * w * u * .96, L / 2 - L * t, keel + (top - keel) * h) for s, u, h in [(1, 1.03, 1), (1, .98, .66), (1, .9, .24), (1, .5, .05), (-1, .5, .05), (-1, .9, .24), (-1, .98, .66), (-1, 1.03, 1)]], .10 * W / 7, 'rustd', PAINT, 5)
    v, f = [], []
    for i, t in enumerate(ts):
        w, top, keel = st(t); v += [V((w * .98, L / 2 - L * t, top * .86)), V((0, L / 2 - L * t, top * .885)), V((-w * .98, L / 2 - L * t, top * .86))]
    for i in range(n):
        t = i / n
        if broken and .26 < t < .54: continue
        for j in (0, 1): a, b = i * 3 + j, (i + 1) * 3 + j; f.append((a, b, b + 1, a + 1)[::-1])
    q.add(v, f, 'woodd', WOOD, 'b'); w0, t0, k0 = st(0); q.add([V((x, L / 2, z)) for x, z in ((w0 * 1.04, t0), (w0 * .95, t0 * .4), (0, 0), (-w0 * .95, t0 * .4), (-w0 * 1.04, t0))], [(0, 1, 2, 3, 4)], 'rust', PAINT, 'b')
    return q
def tilt(p, q, roll, pitch=0, dz=0): M = Matrix.Rotation(math.radians(roll), 3, 'Y') @ Matrix.Rotation(math.radians(pitch), 3, 'X'); p.add([M @ v + V((0, 0, dz)) for v in q.v], q.f, q.c, q.k, 'b')
def relitto(p):
    q = wreck(p, 36, 8, 7.6); slab(q, (0, 8.5, 9.2), (5.6, 7.5, 3.4), 'bone', PAINT, .08); slab(q, (0, 9.2, 12.0), (4.6, 5, 2.4), 'bone', PAINT, .08); slab(q, (0, 9.2, 13.3), (5.4, 5.8, .22), 'rust', PAINT, .05)
    for x in (-1.6, 0, 1.6): slab(q, (x, 6.66, 12.3), (1.2, .1, 1.0), 'ink', GLASS, .02)
    for y in (10.6, 8.4, 6.2):
        for s in (1, -1): slab(q, (s * 2.8, y, 9.6), (.1, .8, .8), 'ink', GLASS, .02)
    v, f = loft([ring((0, 10.5, z), 1.2, 1.5, 18) for z in (13.3, 15.6, 15.7, 17.2)]); q.add(v, f, [col('hullred') if i // 18 in (1, 2) else tone('rust', .8) for i in range(len(v))], PAINT, 'b'); rod(q, (0, -7, 6.5), (0, -6.2, 17), .16, 'rust', PAINT); path(q, [(0, -6.6, 12), (.6, -1.5, 14.5)], .10, 'rust', PAINT); path(q, [(0, -6.2, 16.8), (0, -17.5, 10)], .03, 'rustd', PAINT, 4); path(q, [(0, -6.2, 16.8), (0, 6.6, 13.3)], .03, 'rustd', PAINT, 4); tilt(p, q, 11, 2, -1.0)
def relitto2(p):
    q = wreck(p, 21, 6, 4.6, True); slab(q, (0, 5.4, 5.6), (3.4, 3.6, 2.8), 'ochre', PAINT, .06); slab(q, (0, 5.4, 7.1), (4.0, 4.3, .18), 'rustd', PAINT, .04); slab(q, (-.7, 3.56, 5.9), (.9, .08, .8), 'ink', GLASS, .02); slab(q, (.7, 3.56, 5.9), (.9, .08, .8), 'ink', GLASS, .02); rod(q, (0, -2, 4), (.4, -1.4, 11), .10, 'plank', WOOD); path(q, [(.4, -1.4, 10.8), (0, -10, 6)], .02, 'rope', ROPE, 4); tilt(p, q, -19, -3, -.9)
def ancora(p):
    q = Part(); rod(q, (0, 0, 0), (0, 0, 4.0), .17, 'rust', PAINT, 9); path(q, [(-1.5, 0, 1.4), (-1.1, 0, .45), (0, 0, -.05), (1.1, 0, .45), (1.5, 0, 1.4)], [.10, .17, .22, .17, .10], 'rust', PAINT, 9); path(q, [(0, -1.1, 3.4), (0, 1.1, 3.4)], .12, 'rust', PAINT, 8)
    for s in (1, -1): v, f = plate([(s * -.32, 0), (0, .62), (s * .32, 0)][::s], .12, .02, 'y'); q.add([a + V((s * 1.40, 0, 1.12)) for a in v], f, 'rustd', PAINT, 'b')
    v, f = tube([V((math.cos(2 * math.pi * i / 16) * .34, 0, 4.25 + math.sin(2 * math.pi * i / 16) * .34)) for i in range(17)], .07, 7); q.add(v, f, 'rustd', PAINT, 'b'); tilt(p, q, 24, 9, -.35)
def boa(p):
    q = Part(); drum(q, (0, 0, .7), .95, 1.3, 'hullred', PAINT, 'z', 22, 2); v, f = loft([ring((0, 0, z), r, r, 18) for z, r in ((-.7, .12), (.05, .85))]); q.add(v, f, 'rust', PAINT, 'b')
    for i in range(4): a = i * math.pi / 2; path(q, [(math.cos(a) * .7, math.sin(a) * .7, 1.35), (math.cos(a) * .22, math.sin(a) * .22, 3.0)], .05, 'rustd', PAINT)
    slab(q, (0, 0, 3.05), (.6, .6, .08), 'rustd', PAINT); v, f = ball((0, 0, 3.3), .2, 10, 7); q.add(v, f, 'glass', GLASS, 'b'); tilt(p, q, 14, 6, -.15)
def pozzo(p):
    n, H = (160, [-.5 + i * 1.35 / 40 for i in range(41)]) if _l.DETAIL else (24, [-.5, -.05, .4, .85]); rows, cc = [], []
    def wall(z, a):   # courses of rough blocks
        i = math.floor((z + .5) / .27); fz = ((z + .5) / .27) % 1; u = a / (2 * math.pi) * 14 + (i % 2) * .5; fu = u % 1; e = min(min(fz, 1 - fz) * .27, min(fu, 1 - fu) * .55); return lerp(1.35, 1.25, (z + .5) / 1.35) + .035 * mn.noise(V((math.floor(u) * 3.1, i * 7.7, 2))) - .05 * (1 - sm(0, .035, e)) * (1 if _l.DETAIL else 0), .75 + .35 * mn.noise(V((math.floor(u) * 1.7, i * 5.3, 8))) - .3 * (1 - sm(0, .03, e))
    for z in H:
        R = [wall(z, 2 * math.pi * j / n) for j in range(n)]; rows.append([V((math.cos(2 * math.pi * j / n) * r_, math.sin(2 * math.pi * j / n) * r_, z)) for j, (r_, _) in enumerate(R)]); cc += [tone('chalk', k_) for _, k_ in R]
    for z, r_ in ((.86, 1.33), (1.05, 1.31), (1.06, .95), (.2, .92)): rows.append(ring((0, 0, z), r_, r_, n)); cc += [tone('chalk', .85)] * n
    v, f = loft(rows, True, False, True); p.add(v, f, (cc + [col('rock')] * 4)[:len(v)], ROCK, 'b')
    for s in (1, -1): rod(p, (s * 1.1, 0, .9), (s * 1.0, 0, 3.0), .08, 'plank', WOOD)
    rod(p, (-1.3, 0, 3.0), (1.3, 0, 3.0), .08, 'plank', WOOD); drum(p, (0, 0, 3.0), .22, .6, 'woodd', WOOD, 'x', 12, 1); cord(p, [(0, .2, 3), (0, .2, 1.2)], .018, n=5); drum(p, (0, .2, 1.1), .18, .32, 'copper', COPPER, 'z', 16, 1); [cord(p, [(x + math.cos(2 * math.pi * i / 10) * 0, math.cos(2 * math.pi * i / 10) * .24, 3.0 + math.sin(2 * math.pi * i / 10) * .24) for i in range(11)], .018, n=5) for x in (-.16, -.05, .06, .17)]; path(p, [(1.3, 0, 3.0), (1.42, 0, 3.0), (1.42, 0, 2.7), (1.62, 0, 2.7)], .028, 'iron', STEEL, 6); sail(p, [(-1.7, 1.2, 2.9), (1.7, 1.2, 2.9), (1.5, -1.4, 3.6), (-1.5, -1.4, 3.6)], -.25, 'teal', 8, 6)
def molo(p):
    for i in range(33): slab(p, (rnd.uniform(-.1, .1), -12.8 + i * .8, 3.6 + rnd.uniform(-.03, .03)), (4.6 + rnd.uniform(-.4, .3), .66, .14), 'plank' if rnd.random() < .8 else 'woodd', WOOD, .02)
    for y in (-12, -7, -2, 3, 8, 12):
        for s in (1, -1): rod(p, (s * 2.1, y, -1.2), (s * 1.95, y, 4.3), .16, 'woodd', WOOD, 8)
        path(p, [(2.05, y, .6), (-2, y, 3.2)], .07, 'woodd', WOOD, 5); rod(p, (2.2, y, 3.35), (-2.2, y, 3.35), .11, 'woodd', WOOD, 6)
def gru(p):
    for x in (1.7, -1.7):
        for y in (1.7, -1.7): path(p, [(x, y, -.6), (x * .55, y * .55, 14)], .15, 'rust', PAINT, 6)
    for z in (2.5, 5.5, 8.5, 11.5):
        k = lerp(1, .55, (z + .6) / 14.6) * 1.7; k2 = lerp(1, .55, (z + 3.6) / 14.6) * 1.7; P_ = [(k, k, z), (-k, k, z), (-k, -k, z), (k, -k, z), (k, k, z)]; path(p, P_, .07, 'rust', PAINT, 5)
        if z < 11: 
            for i in range(4): a = P_[i]; b = P_[i + 1]; path(p, [a, (b[0] * k2 / k, b[1] * k2 / k, z + 3)], .045, 'rustd', PAINT, 4)
    drum(p, (0, 0, 14.2), 1.3, .5, 'iron', PAINT, 'z', 18, 1); cabin(p, (0, .4, 14.5), (2.3, 2.8, 2.1), 'ochre', 'rustd'); 
    for s in (1, -1): path(p, [(s * .7, -.8, 14.8), (s * .25, -13, 21)], .10, 'rust', PAINT, 6); path(p, [(s * .7, -.4, 16.6), (s * .25, -13, 21.3)], .06, 'rustd', PAINT, 5)
    for i in range(9): t = i / 9; x = lerp(.7, .25, t); path(p, [(x, lerp(-.8, -13, t), lerp(14.8, 21, t)), (-x, lerp(-.8, -13, t + .08), lerp(14.8, 21, t + .08))], .04, 'rustd', PAINT, 4)
    slab(p, (0, 3.2, 15.2), (2.2, 1.8, 1.6), 'iron', PAINT, .08); path(p, [(0, -13, 21), (0, -13, 9)], .03, 'iron', STEEL, 4); path(p, [(0, -13, 9), (0, -12.75, 8.6), (0, -13, 8.2), (0, -13.3, 8.45)], .09, 'iron')
def baracca0(p):
    slab(p, (0, 0, 1.4), (5.8, 4.2, 3.2), 'teal', PAINT, .05)
    for i in range(14): slab(p, (-2.8 + i * .43, -2.12, 1.4), (.06, .05, 3.1), tone('teal', .8), PAINT, .01)
    q = Part(); 
    for i in range(12): v, f = tube([V((-3.3 + i * .6, -2.7, 3.0)), V((-3.3 + i * .6, 2.6, 3.55))], .31, 8, .3); q.add(v, f, 'rust' if i % 4 else 'bone', PAINT, 'b')
    p.add(q.v, q.f, q.c, q.k, 'b'); slab(p, (-1.2, -2.16, 1.05), (1.1, .1, 2.1), 'woodd', WOOD, .02); window(p, (1.3, -2.14, 1.8), (1.3, .1, .9), 'bone', True); drum(p, (2.4, -2.7, .6), .42, 1.2, 'hullred', PAINT); path(p, [(2.2, 1, 3.3), (2.2, 1, 4.6)], .13, 'rustd', PAINT)
def baracca1(p):
    """a boat turned over for a roof"""
    q = Part(); hull(q, 7.6, 4.2, 1.7, 0, 'hullgreen', 'rustd', rail=.12, sheer=.25, stripe='bone', n=18); p.add([V((a.x, a.y, 4.55 - a.z)) for a in q.v], [tuple(reversed(f)) for f in q.f], q.c, q.k, 'b'); slab(p, (0, .4, 1.25), (3.7, 6.0, 2.9), 'chalk', PAINT, .06); slab(p, (-.6, -2.64, 1.0), (1.05, .1, 2.0), 'hullred', PAINT, .03); window(p, (.9, -2.62, 1.7), (.8, .1, .8), 'woodd', True)
    for s in (1, -1): window(p, (s * 1.87, .6, 1.8), (.1, 1.2, .8), 'woodd', True)
def pompa_base(p):
    slab(p, (0, 0, .25), (3.8, 2.6, .7), 'chalk', ROCK, .08); drum(p, (1.2, 0, 1.25), .62, 1.3, 'copper', COPPER, 'z', 20, 2); path(p, [(1.2, -.5, 1.6), (1.2, -1.4, 1.7), (1.0, -2.6, .4), (.2, -5, .15)], .15, 'rust', PAINT, 8)
    for s in (1, -1): path(p, [(-.9, s * .8, .5), (-.2, s * .25, 3.1), (.5, s * .8, .5)], .10, 'hullred', PAINT, 7)
    motor(p, (-1.4, 0, .85), 1.0)
def pompa():
    class R_: pass
    r = R_(); a = Part(); pompa_base(a); b = Part(); slab(b, (0, 0, 0), (3.7, .30, .36), 'hullred', PAINT, .05); v, f = loft([ring((1.75, 0, z), .34, .2, 12) for z in (-.65, .35)]); b.add(v, f, 'iron', STEEL, 'b'); slab(b, (-1.7, 0, -.1), (.7, .5, .8), 'iron', STEEL, .06); rod(b, (1.75, 0, -.6), (1.75, 0, -1.5), .05, 'steel'); r.n = {'pompa': (a, V()), 'bilanciere': (b, V((-.2, 0, 3.15)))}; return r
def torretta(p):
    for x in (1.1, -1.1):
        for y in (1.1, -1.1): path(p, [(x * 1.35, y * 1.35, -.6), (x, y, 6.2), (x, y, 8.4)], .09, 'plank', WOOD, 6)
    for z, k in ((2.0, 1.27), (4.2, 1.13)):
        q = 1.1 * k; path(p, [(q, q, z), (-q, q, z), (-q, -q, z), (q, -q, z), (q, q, z)], .05, 'woodd', WOOD, 5); path(p, [(q, -q, z), (-q, -q, z + 2.1)], .04, 'woodd', WOOD, 4)
    for i in range(6): slab(p, (0, -1.15 + i * .46, 6.25), (2.7, .42, .10), 'plank', WOOD, .012)
    rails(p, [(1.15, -1.15, 6.3), (-1.15, -1.15, 6.3), (-1.15, 1.15, 6.3), (1.15, 1.15, 6.3), (1.15, -1.15, 6.3)], .8, .035, 'woodd'); sail(p, [(-1.5, -1.5, 8.2), (1.5, -1.5, 8.2), (1.4, 1.5, 8.75), (-1.4, 1.5, 8.75)], .2, 'ochre', 7, 6)
    for i in range(12): rod(p, (.25, 1.28, .2 + i * .5), (-.25, 1.28, .2 + i * .5), .025, 'plank', WOOD, 4)
    for s in (.27, -.27): rod(p, (s, 1.35, -.4), (s, 1.25, 6.4), .035, 'plank', WOOD, 5)
def diga():
    """the Lock: a wall as high as a hill, five gates and the wheels that hold them"""
    class R_: pass
    r = R_(); p = Part(); n = 62; prof = [(-14, 0), (-11, 9), (-8, 24), (-5.5, 44), (-4.5, 60), (-7, 61), (-7, 63.5), (6, 63.5), (6, 61), (5, 60), (8, 0)]; rows, cc = [], []
    for i in range(n + 1):
        x = -330 + 660 * i / n; k = 26 * (x / 330) ** 2; rows.append([V((x, y - k, z)) for y, z in prof])
        for y, z in prof: g = mn.noise(V((x * .05, z * .03, 1))) * .5 + .5; st = mn.noise(V((x * .35, z * .012, 5))) * .5 + .5; c = col('chalk'); c2 = col('rust'); q = max(0, st - .52) * 1.3 * (z < 61); cc.append(tuple((c[u] * (.55 + .35 * g)) * (1 - q) + c2[u] * q for u in range(3)))
    m = len(prof); p.add([q for row in rows for q in row], [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j)[::-1] for i in range(n) for j in range(m - 1)], cc, ROCK, 'b')
    for x in range(-300, 301, 50): k = 26 * (x / 330) ** 2; slab(p, (x, -12.5 - k, 28), (6, 9, 64), tone('chalk', .7), ROCK, .8)
    for x in range(-300, 301, 25): k = 26 * (x / 330) ** 2; rod(p, (x, -6 - k, 63.5), (x, -6 - k, 68), .18, 'iron', STEEL, 5); v, f = ball((x, -6 - k, 68.2), .5, 8, 6); p.add(v, f, 'lamp', GLOW, 'b')
    slab(p, (0, -8, 70), (26, 12, 14), 'bone', PAINT, .5); slab(p, (0, -8, 77.5), (29, 15, 1.2), 'hullred', PAINT, .3)
    for x in range(-9, 10, 3): slab(p, (x, -14.1, 71.5), (1.7, .3, 3.4), 'lamp', GLOW, .05)
    r.n = {'diga': (p, V())}
    for i, x in enumerate((-50, -25, 0, 25, 50)):
        g = Part(); xx = x
        slab(g, (0, 0, 0), (13, 2.0, 24), 'rustd', PAINT, .3)
        for z in (-9, -4.5, 0, 4.5, 9): slab(g, (0, -1.2, z), (13, .8, .9), 'rust', PAINT, .1)
        for a in (-4, 4): slab(g, (a, -1.3, 0), (.8, .8, 23), 'rust', PAINT, .1)
        r.n[f'porta{i}'] = (g, V((xx, -18.5, 14)))
        w = Part(); v, f = tube([V((math.cos(2 * math.pi * k / 20) * 1.7, 0, math.sin(2 * math.pi * k / 20) * 1.7)) for k in range(21)], .22, 7); w.add(v, f, 'red', PAINT, 'b')
        for a in (0, math.pi / 3, 2 * math.pi / 3): rod(w, (math.cos(a) * 1.7, 0, math.sin(a) * 1.7), (-math.cos(a) * 1.7, 0, -math.sin(a) * 1.7), .13, 'red', PAINT, 6)
        rod(w, (0, -.3, 0), (0, 4, 0), .4, 'iron'); r.n[f'volano{i}'] = (w, V((xx, -20.2, 30)))
    return r
# --- small things
def cespuglio(k):
    def f(p):
        R_ = random.Random(k * 13 + 1)
        for i in range(38 if k < 2 else 26):
            a = R_.uniform(0, 6.28); e = R_.uniform(.25, 1.35); L = R_.uniform(.45, 1.0) * (1.0 if k else .7); d = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))); m_ = d * L * .55 + V((R_.uniform(-.1, .1), R_.uniform(-.1, .1), .05)); q = d * L + V((R_.uniform(-.16, .16), R_.uniform(-.16, .16), .02)); v, ff = tube([V((d.x * .05, d.y * .05, -.05)), m_, q], [.022, .013, .004], 4, 1, False); c = 'scrub' if R_.random() < .55 else 'scrubd'; p.add(v, ff, tone(c, R_.uniform(.7, 1.25)), CLOTH, 'b')
            for _ in range(7 if k < 2 else 2): t = R_.uniform(.45, 1); o = m_ * (1 - t) + q * t; u = V((R_.uniform(-1, 1), R_.uniform(-1, 1), R_.uniform(-.2, 1))).normalized() * R_.uniform(.07, .15); s_ = d.cross(u).normalized() * .024; p.add([o - s_, o + u, o + s_], [(0, 1, 2), (2, 1, 0)], tone(c, R_.uniform(.9, 1.5)), CLOTH, 'b')
    return one(f)
def sasso(k):
    def f(p):
        stone(p, (.62, .48, .40) if k else (.58, .52, .46), k + 3, 14, 9, 13, lift=.06)
    return one(f)
def ossa(p):
    # a whale: ribs that curve out of the sand, a line of vertebrae, one jaw
    for i in range(7):
        y = i * .50 - 1.55; h = 1.35 - abs(i - 2.6) * .17
        for s in (1, -1):
            if (i, s) == (5, 1): continue
            k = h * (1 if s < 0 else .93); P_ = [V((s * (.30 + .72 * math.sin(t * math.pi * .80 + .25)) * (.7 + .3 * k), y + .16 * t, -.35 + (k + .35) * math.sin(t * math.pi / 2) ** .9)) for t in [j / 8 for j in range(9)]]; v, f = tube(P_, [.050, .062, .070, .070, .064, .056, .046, .036, .022], 8, .62); p.add(v, f, [tone('bone', .85 + .3 * mn.noise(q * 3)) for q in v], PORCELAIN, 'b')
    for i in range(6): y = i * .46 - 1.3; v, f = ball((.03 * math.sin(i * 2.2), y, -.02 + .03 * math.cos(i)), (.13, .15, .12), 10, 7); p.add(v, f, 'bone', PORCELAIN, 'b'); slab(p, (.03 * math.sin(i * 2.2), y, .16), (.045, .13, .20), 'bone', PORCELAIN, .015); slab(p, (0, y, .02), (.52, .09, .05), 'bone', PORCELAIN, .015)
def barile(p):
    drum(p, (0, 0, .46), .30, .92, 'hullred', PAINT, 'z', 28, 2)
    for z, r_ in ((.012, .302), (.908, .302)): v, f = tube([(math.cos(2 * math.pi * i / 28) * r_, math.sin(2 * math.pi * i / 28) * r_, z) for i in range(29)], .014, 5); p.add(v, f, 'rustd', PAINT, 'b')
    v, f = plate([(-.12, .40), (.12, .40), (.15, .50), (.12, .60), (-.12, .60), (-.15, .50)][::-1], .02, .003, 'y'); p.add([q + V((0, -.302, 0)) for q in v], f, 'yellow', PAINT, 'b'); drum(p, (.14, -.10, .925), .04, .03, 'brassd', BRASS, 'z', 12, 0); relief(p, [(.0 + math.sin(t * .8) * .03, -.316, .44 + t * .012) for t in range(11)], .006, 'black', PAINT)
def bottiglia(p): v, f = loft([ring((0, 0, z), r, r, 16) for z, r in ((0, .13), (.02, .155), (.34, .155), (.42, .12), (.5, .05), (.66, .045), (.68, .06), (.70, .06))]); p.add(v, f, 'sea', GLASS, 'b')
def campana(p):
    for s in (1, -1): rod(p, (s * .55, 0, -.2), (s * .45, 0, 2.2), .06, 'plank', WOOD)
    rod(p, (-.7, 0, 2.2), (.7, 0, 2.2), .06, 'plank', WOOD); v, f = loft([ring((0, 0, z), r, r, 20) for z, r in ((2.12, .06), (2.08, .16), (1.95, .22), (1.7, .27), (1.5, .36), (1.42, .42), (1.42, .37), (1.55, .3))], True, True, False); p.add(v, f, 'brass', BRASS, 'b'); rod(p, (0, 0, 1.9), (0, 0, 1.38), .022, 'iron'); v, f = ball((0, 0, 1.36), .055, 10, 7); p.add(v, f, 'iron', STEEL, 'b'); cord(p, [(0, 0, 1.33), (.03, .02, 1.1), (0, 0, .85)], .014, n=5); slab(p, (0, 0, 2.17), (.30, .10, .10), 'woodd', WOOD, .015)
    for z, r_ in ((1.60, .312), (1.90, .238)): relief(p, [(math.cos(2 * math.pi * i / 40) * r_, math.sin(2 * math.pi * i / 40) * r_, z) for i in range(41)], .010, 'brass', BRASS)
    for s in (1, -1): path(p, [(s * .49, 0, 1.75), (s * .28, 0, 2.18)], .035, 'woodd', WOOD, 6); slab(p, (s * .55, 0, -.02), (.16, .5, .10), 'woodd', WOOD, .015); [cord(p, [(s * .462 + math.cos(2 * math.pi * i / 9) * .068, math.sin(2 * math.pi * i / 9) * .068, 2.14 + d) for i in range(10)], .012, n=4) for d in (0, .024)]
def palo(p): rod(p, (0, 0, -.4), (0, 0, 3.4), .05, 'plank', WOOD); v, f = ball((0, 0, 3.45), .09, 8, 6); p.add(v, f, 'brass', BRASS, 'b')
def manica(p):
    """a windsock, pointing along +X from its pole; the game turns and lifts it"""
    n = 12; R0 = []
    for i in range(8): t = i / 7; R0.append([V((t * 1.9, math.cos(2 * math.pi * j / n) * lerp(.27, .13, t), math.sin(2 * math.pi * j / n) * lerp(.27, .13, t))) for j in range(n)])
    v, f = loft(R0, True, False, False); cc = [col('orange') if (i // n) % 4 < 2 else col('white') for i in range(len(v))]; p.add(v, f, cc, CLOTH, 'b'); p.add([V((q.x, q.y * .95, q.z * .95)) for q in v], [tuple(reversed(q)) for q in f], cc, CLOTH, 'b'); p.add(*tube([(0, math.cos(2 * math.pi * j / 18) * .272, math.sin(2 * math.pi * j / 18) * .272) for j in range(19)], .014, 5), 'iron', STEEL, 'b')
def sagoma(p):
    """a practice target: a painted fish on a stand"""
    O = [(-.62, 0), (-.35, .27), (.05, .36), (.4, .2), (.62, .04), (.95, .3), (.9, 0), (.95, -.3), (.62, -.04), (.4, -.2), (.05, -.36), (-.35, -.27)]; v, f = plate([(x, z + 1.6) for x, z in O][::-1], .08, .02, 'y'); p.add(v, f, 'ochre', WOOD, 'b'); v, f = plate([(math.cos(a * math.pi / 8) * .2, 1.6 + math.sin(a * math.pi / 8) * .2) for a in range(16)], .12, .01, 'y'); p.add(v, f, 'red', PAINT, 'b')
    for s in (1, -1): path(p, [(s * .3, .3, -.2), (s * .08, .04, 1.4)], .035, 'woodd', WOOD, 5)
def gong(p):
    for s in (1, -1): rod(p, (s * .8, 0, -.3), (s * .7, 0, 2.5), .06, 'rustd', PAINT)
    rod(p, (-.8, 0, 2.45), (.8, 0, 2.45), .05, 'rustd', PAINT); v, f = loft([ring((0, y, 1.5), r_, r_, 36, 'y') for y, r_ in ((.055, .50), (.050, .555), (-.012, .555), (-.030, .53), (-.030, .30), (-.036, .22), (-.075, .13), (-.085, .05))][::-1]); p.add(v, f, 'brass', BRASS, 'b')
    for r_ in (.24, .36, .45): relief(p, [(math.cos(2 * math.pi * i / 48) * r_, -.031, 1.5 + math.sin(2 * math.pi * i / 48) * r_) for i in range(49)], .006, 'brassd', BRASS)
    for s in (1, -1): cord(p, [(s * .30, 0, 1.96), (s * .36, 0, 2.44)], .014, n=5); slab(p, (s * .8, 0, -.05), (.12, .7, .10), 'rustd', PAINT, .015); path(p, [(s * .73, 0, 2.0), (s * .50, 0, 2.43)], .035, 'rustd', PAINT, 6)
def lampione(p):
    v, f = tube([(0, 0, z) for z in (-.4, .25, .32, .60, .66, 4.4, 4.48)], [.13, .13, .10, .085, .065, .050, .03], 12); p.add(v, f, 'rustd', PAINT, 'b'); path(p, [(0, 0, 4.25), (0, -.22, 4.62), (0, -.55, 4.76), (0, -.82, 4.70), (0, -.9, 4.52)], .035, 'rustd', PAINT, 7); path(p, [(0, 0, 3.8), (0, -.25, 4.05), (0, -.42, 4.70)], .018, 'rustd', PAINT, 6)
    v, f = loft([ring((0, -.9, z), r_, r_, 18) for z, r_ in ((4.28, .34), (4.30, .345), (4.42, .20), (4.50, .09), (4.56, .07))], True, True, True); p.add(v, f, 'hullred', PAINT, 'b')
    for i in range(5): rod(p, (-.16, 0, 2.0 + i * .4), (.16, 0, 2.0 + i * .4), .014, 'iron', STEEL, 5)
    v, f = ball((0, -.9, 4.24), .15, 10, 7); p.add(v, f, 'lamp', GLOW, 'b')
def proiettore(p): path(p, [(.3, .3, 0), (0, 0, .9)], .04, 'iron'); path(p, [(-.3, .3, 0), (0, 0, .9)], .04, 'iron'); path(p, [(0, -.4, 0), (0, 0, .9)], .04, 'iron'); drum(p, (0, 0, 1.2), .36, .5, 'gun', STEEL, 'y', 26, 1); path(p, [(.40, 0, 1.2), (.40, 0, .84), (0, 0, .78), (-.40, 0, .84), (-.40, 0, 1.2)], .026, 'iron', STEEL, 7); v, f = loft([ring((0, y, 1.2), r_, r_, 26, 'y') for y, r_ in ((-.24, .36), (-.27, .385), (-.31, .385), (-.31, .33))][::-1], True, False, False); p.add(v, f, 'brassd', BRASS, 'b'); path(p, [(0, .25, 1.2), (0, .40, .9), (.1, .55, .3), (.3, .7, .02)], .018, 'black', LEATHER, 6); [slab(p, (0, .20 + d, 1.56), (.18, .02, .06), 'gun', STEEL, .004) for d in (-.12, -.06, 0)]; v, f = ball((0, -.24, 1.2), (.31, .10, .31), 14, 7); p.add(v, f, 'lamp', GLOW, 'b')
def ceppo(p): rod(p, (0, 0, -.4), (0, 0, 2.3), .13, 'woodd', WOOD, 9); path(p, [(0, -.12, 2.05), (0, -.22, 1.95), (0, -.14, 1.85)], .03, 'iron')
def lucchetto(p): slab(p, (0, 0, -.11), (.26, .13, .24), 'brass', BRASS, .02); path(p, [(-.08, 0, -.02), (-.08, 0, .08)] + [(-math.cos(math.pi * i / 10) * .08, 0, .09 + math.sin(math.pi * i / 10) * .08) for i in range(11)] + [(.08, 0, .08), (.08, 0, -.02)], .022, 'steel', STEEL, 12); [drum(p, (s * .08, 0, .012), .033, .014, 'brassd', BRASS, 'z', 14, 0) for s in (1, -1)]; v, f = loft([ring((0, -y, -.10), r_, r_ * 1.25, 20, 'y') for y, r_ in ((.060, .055), (.070, .055), (.073, .050))][::-1]); p.add(v, f, 'brassd', BRASS, 'b'); slab(p, (0, -.072, -.118), (.016, .012, .050), 'black', PAINT, .002); drum(p, (0, -.072, -.092), .014, .012, 'black', PAINT, 'y', 10, 0); [screw(p, (sx * .105, -.065, z), (0, -1, 0), .011, 'brassd', BRASS) for sx in (1, -1) for z in (-.02, -.20)]; relief(p, [(-.10 + .2 * i / 20, -.066, -.205 + .008 * math.sin(i * 1.3)) for i in range(21)], .0025, 'brassd', BRASS)
def cassa(p):
    slab(p, (0, 0, .4), (.90, .75, .75), 'woodd', WOOD, .01); R_ = random.Random(2)
    for i in range(5):   # planks, never quite straight
        z = .085 + i * .158; k = lambda: tone('plank', R_.uniform(.8, 1.12)); j = lambda: R_.uniform(-.008, .008)
        for s in (1, -1): slab(p, (j(), s * .385, z), (.95, .035, .146), k(), WOOD, .007); slab(p, (s * .460, j(), z), (.035, .75, .146), k(), WOOD, .007)
        slab(p, (j(), -.32 + i * .16, .795), (.96, .148, .035), k(), WOOD, .007)
    for s in (1, -1):
        for x in (-.41, .41): slab(p, (x, s * .412, .4), (.10, .030, .80), 'wood', WOOD, .007); [screw(p, (x, s * .428, z), (0, s, 0), .013, 'iron') for z in (.085, .243, .401, .559, .717)]
        M = Matrix.Rotation(s * .72, 3, 'Y'); slab(p, (0, s * .410, .4), (.88, .026, .09), 'wood', WOOD, .006, M); cord(p, [(s * .478, -.13, .60), (s * .53, -.10, .54), (s * .54, 0, .51), (s * .53, .10, .54), (s * .478, .13, .60)], .014, n=6)
        for y in (-.36, .36): slab(p, (s * .468, y, .4), (.05, .07, .80), 'rustd', PAINT, .006)
def compressore(p): slab(p, (0, 0, .3), (1.8, 1.1, .3), 'iron', STEEL, .04); motor(p, (0, 0, .75), 1.0); drum(p, (.75, 0, .95), .36, 1.0, 'hullred', PAINT, 'y', 16, 2)
def masso(p):
    stone(p, (1.75, 1.6, 1.5), 9, 22, 15, 15)
def scheggia(p): v, f = plate([(-.31, -.06), (-.24, -.16), (.18, -.17), (.31, -.13), (.25, -.03), (.33, .05), (.20, .16), (-.16, .15), (-.29, .10)][::-1], .05, .008, 'y'); p.add(v, f, 'plank', WOOD, 'b')
def lamiera(p):
    """a torn sheet of corrugated iron, bent"""
    nx, nz = (96, 24) if _l.DETAIL else (24, 6); v = []
    for i in range(nx + 1):
        for j in range(nz + 1): u, w = i / nx - .5, j / nz - .5; z = w * (.80 + .10 * math.sin(u * 9)) + .05 * math.sin(u * 23) * (j == nz); v.append(V((u * (1.06 - .10 * abs(math.sin(w * 7))), .022 * math.sin(u * 2 * math.pi * 6) + .16 * (max(0, u - .18) * 2) ** 2 - .10 * max(0, -.2 - w) * u * 6, z)))
    f = [(i * (nz + 1) + j, (i + 1) * (nz + 1) + j, (i + 1) * (nz + 1) + j + 1, i * (nz + 1) + j + 1) for i in range(nx) for j in range(nz)]; p.add(v, f, 'rust', PAINT, 'b'); p.add([q + V((0, .012, 0)) for q in v], [tuple(reversed(q)) for q in f], 'rustd', PAINT, 'b')
def boccia(p):
    """a fisherman's float in its net"""
    v, f = ball((0, 0, 0), .152, 20, 14); p.add(v, f, 'copper', COPPER, 'b')
    for s in (1, -1):
        for i in range(5): a = 2 * math.pi * i / 5; cord(p, [V((math.cos(a + s * t * 1.5) * math.cos((t - .5) * 2.9), math.sin(a + s * t * 1.5) * math.cos((t - .5) * 2.9), math.sin((t - .5) * 2.9))) * .156 for t in [j / 8 for j in range(9)]], .0068, n=4)
    for z in (.155, -.155): cord(p, [(math.cos(2 * math.pi * i / 8) * .026, math.sin(2 * math.pi * i / 8) * .026, z) for i in range(9)], .010, n=5)
def parapetto(p):
    """what the player rests the rifle on: sacks of salt"""
    for (x, y, z, r) in ((-.62, 0, .10, .1), (0, .02, .11, -.05), (.60, -.02, .10, .08), (-.32, .03, .29, .02), (.30, .0, .29, -.1)): sack(p, (x, y, z), r + (math.pi if x > .1 else 0), co='canvas' if z < .2 else 'sail')

BIG = dict(faro=one(faro), relitto=one(relitto), relitto2=one(relitto2), ancora=one(ancora), scoglio0=one(lambda p: rock(p, 14, 4, 3, (.03, .02))), scoglio1=one(lambda p: rock(p, 10, 4.6, 8, (-.05, .03), top=.7)), scoglio2=one(lambda p: rock(p, 18, 3.4, 21, (.02, -.03), top=.42)), boa=one(boa), pozzo=one(pozzo), molo=one(molo), gru=one(gru), baracca0=one(baracca0), baracca1=one(baracca1), pompa=pompa, torretta=one(torretta), diga=diga)
SMALL = dict(cespuglio0=cespuglio(0), cespuglio1=cespuglio(1), cespuglio2=cespuglio(2), sasso0=sasso(0), sasso1=sasso(1), ossa=one(ossa), barile=one(barile), bottiglia=one(bottiglia), campana=one(campana), palo=one(palo), manica=one(manica), sagoma=one(sagoma), gong=one(gong), lampione=one(lampione), proiettore=one(proiettore), ceppo=one(ceppo), lucchetto=one(lucchetto), cassa=one(cassa), compressore=one(compressore), masso=one(masso), scheggia=one(scheggia), lamiera=one(lamiera), boccia=one(boccia), parapetto=one(parapetto))
