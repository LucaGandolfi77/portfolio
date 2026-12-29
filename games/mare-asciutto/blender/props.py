"""What the sea left behind: a lighthouse, wrecks, anchors, buoys, stacks of rock, the dry harbour and its dam; and small things to aim at."""
from kit import *
from mathutils import noise as mn
from vehicles import cabin, motor

def one(fn):
    def f(): p = Part(); fn(p); return p
    return f
def tone(c, k): c = col(c); return tuple(min(1, x * k) for x in c)

def rock(p, h, r, seed, lean=(0, 0), steps=26, n=30, top=.55):
    """a sea stack: strata cut by water, wide foot, undercut"""
    R_ = random.Random(seed); off = V((R_.uniform(0, 50), R_.uniform(0, 50), R_.uniform(0, 50))); rings, cc = [], []
    for i in range(steps + 1):
        t = i / steps; z = -1.5 + (h + 1.5) * t; base = r * (1.18 - .30 * sm(0, .12, t) + .10 * sm(.12, .35, t) - (1 - top) * sm(.35, 1, t)); base *= 1 if t < .93 else math.sqrt(max(.02, 1 - ((t - .93) / .075) ** 2)) if t < 1 else .12
        strat = .06 * math.sin(z * 2.6 + R_.uniform(-.1, .1)) + .04 * math.sin(z * 5.9); row = []
        for j in range(n):
            a = 2 * math.pi * j / n; d = V((math.cos(a), math.sin(a), 0)); q = d * base + V((0, 0, z)); f = mn.noise((q + off) * (1.4 / r)) * .55 + mn.noise((q + off) * (3.4 / r)) * .24 + mn.noise((q + off) * (8 / r)) * .09; rr = base * (1 + f * .55 + strat); row.append(V((d.x * rr + lean[0] * t * h, d.y * rr * .86 + lean[1] * t * h, z + mn.noise((q + off) * (2.2 / r) + V((9, 9, 9))) * .22 * r * (t > .05))))
            s = .82 + .28 * math.sin(z * 2.6) * .5 + .25 * f; k = sm(.10, .0, t); c1 = col('rock'); c2 = col('ochre'); mixk = .25 + .25 * math.sin(z * 1.7 + a); c = [c1[u] * (1 - mixk) + c2[u] * mixk * .8 for u in range(3)]; sa = col('salt'); cc.append(tuple((c[u] * (1 - k * .55) + sa[u] * k * .55) * s for u in range(3)))
        rings.append(row)
    v, f = loft(rings, True, False, True); cc.append(cc[-1]); p.add(v, f, cc, ROCK, 'b')

def faro(p):
    prof = [(0, 4.6), (.8, 4.5), (1.0, 3.7), (3, 3.45), (10, 2.75), (16.2, 2.35), (16.5, 2.9), (16.9, 3.2), (17.2, 3.2)]; n = 32
    rings = []; cc = []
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
    for z in (6, 10.5, 14): slab(p, (0, -lerp(3.45, 2.35, (z - 3) / 13) - .0, z), (.6, .25, .9), 'ink', GLASS, .05)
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
    v, f = loft([ring((0, 0, z), r, r, 18) for z, r in ((-.5, 1.35), (.85, 1.25), (.95, 1.32), (1.05, 1.3), (1.05, .95), (.2, .92))], True, False, True); p.add(v, f, [tone('chalk', .8 + .2 * mn.noise(V((i * .9, 0, 0)))) for i in range(len(v))], ROCK, 'b')
    for s in (1, -1): rod(p, (s * 1.1, 0, .9), (s * 1.0, 0, 3.0), .08, 'plank', WOOD)
    rod(p, (-1.3, 0, 3.0), (1.3, 0, 3.0), .08, 'plank', WOOD); drum(p, (0, 0, 3.0), .22, .6, 'woodd', WOOD, 'x', 12, 1); rod(p, (0, .2, 3), (0, .2, 1.2), .015, 'rope', ROPE, 4); drum(p, (0, .2, 1.1), .18, .32, 'copper', COPPER, 'z', 12, 1); sail(p, [(-1.7, 1.2, 2.9), (1.7, 1.2, 2.9), (1.5, -1.4, 3.6), (-1.5, -1.4, 3.6)], -.25, 'teal', 8, 6)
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
        v, ff = ball((0, 0, .1), (.6, .45, .35), 12, 8); o = V((k * 7, 3, 1)); v = [q * (1 + .5 * mn.noise(q * 1.8 + o) + .2 * mn.noise(q * 4.5 + o)) for q in v]; p.add(v, ff, [tone('rock', .9 + .5 * mn.noise(q * 3)) for q in v], ROCK, 'b')
    return one(f)
def ossa(p):
    for i in range(6): y = i * .55 - 1.4; h = 1.3 - abs(i - 2.3) * .16; path(p, [(-.75, y, -.3), (-.95 * h * .7, y, h * .55), (-.25, y + .1, h)], [.09, .075, .03], 'bone', WOOD, 6); path(p, [(.75, y, -.3), (.95 * h * .7, y, h * .5), (.35, y + .1, h * .9)], [.09, .075, .03], 'bone', WOOD, 6)
def barile(p): drum(p, (0, 0, .46), .30, .92, 'hullred', PAINT, 'z', 20, 2); slab(p, (0, -.29, .5), (.3, .03, .2), 'yellow', PAINT, .01)
def bottiglia(p): v, f = loft([ring((0, 0, z), r, r, 16) for z, r in ((0, .13), (.02, .155), (.34, .155), (.42, .12), (.5, .05), (.66, .045), (.68, .06), (.70, .06))]); p.add(v, f, 'sea', GLASS, 'b')
def campana(p):
    for s in (1, -1): rod(p, (s * .55, 0, -.2), (s * .45, 0, 2.2), .06, 'plank', WOOD)
    rod(p, (-.7, 0, 2.2), (.7, 0, 2.2), .06, 'plank', WOOD); v, f = loft([ring((0, 0, z), r, r, 20) for z, r in ((2.12, .06), (2.08, .16), (1.95, .22), (1.7, .27), (1.5, .36), (1.42, .42), (1.42, .37), (1.55, .3))], True, True, False); p.add(v, f, 'brass', BRASS, 'b'); rod(p, (0, 0, 1.9), (0, 0, 1.35), .03, 'iron')
def palo(p): rod(p, (0, 0, -.4), (0, 0, 3.4), .05, 'plank', WOOD); v, f = ball((0, 0, 3.45), .09, 8, 6); p.add(v, f, 'brass', BRASS, 'b')
def manica(p):
    """a windsock, pointing along +X from its pole; the game turns and lifts it"""
    n = 12; R0 = []
    for i in range(8): t = i / 7; R0.append([V((t * 1.9, math.cos(2 * math.pi * j / n) * lerp(.27, .13, t), math.sin(2 * math.pi * j / n) * lerp(.27, .13, t))) for j in range(n)])
    v, f = loft(R0, True, False, False); cc = [col('orange') if (i // n) % 4 < 2 else col('white') for i in range(len(v))]; p.add(v, f, cc, CLOTH, 'b'); p.add(v, [tuple(reversed(q)) for q in f], cc, CLOTH, 'b')
def sagoma(p):
    """a practice target: a painted fish on a stand"""
    O = [(-.62, 0), (-.35, .27), (.05, .36), (.4, .2), (.62, .04), (.95, .3), (.9, 0), (.95, -.3), (.62, -.04), (.4, -.2), (.05, -.36), (-.35, -.27)]; v, f = plate([(x, z + 1.6) for x, z in O][::-1], .08, .02, 'y'); p.add(v, f, 'ochre', WOOD, 'b'); v, f = plate([(math.cos(a * math.pi / 8) * .2, 1.6 + math.sin(a * math.pi / 8) * .2) for a in range(16)], .12, .01, 'y'); p.add(v, f, 'red', PAINT, 'b')
    for s in (1, -1): path(p, [(s * .3, .3, -.2), (s * .08, .04, 1.4)], .035, 'woodd', WOOD, 5)
def gong(p):
    for s in (1, -1): rod(p, (s * .8, 0, -.3), (s * .7, 0, 2.5), .06, 'rustd', PAINT)
    rod(p, (-.8, 0, 2.45), (.8, 0, 2.45), .05, 'rustd', PAINT); v, f = plate([(math.cos(a * math.pi / 12) * .55, 1.5 + math.sin(a * math.pi / 12) * .55) for a in range(24)], .06, .03, 'y'); p.add(v, f, 'brass', BRASS, 'b')
def lampione(p): rod(p, (0, 0, -.4), (0, 0, 4.4), .07, 'rustd', PAINT); path(p, [(0, 0, 4.3), (0, -.5, 4.7), (0, -.9, 4.55)], .04, 'rustd', PAINT); drum(p, (0, -.9, 4.4), .2, .16, 'iron', PAINT, 'z', 12, 0); v, f = ball((0, -.9, 4.24), .15, 10, 7); p.add(v, f, 'lamp', GLOW, 'b')
def proiettore(p): path(p, [(.3, .3, 0), (0, 0, .9)], .04, 'iron'); path(p, [(-.3, .3, 0), (0, 0, .9)], .04, 'iron'); path(p, [(0, -.4, 0), (0, 0, .9)], .04, 'iron'); drum(p, (0, 0, 1.2), .36, .5, 'gun', STEEL, 'y', 18, 1); v, f = ball((0, -.24, 1.2), (.31, .10, .31), 14, 7); p.add(v, f, 'lamp', GLOW, 'b')
def ceppo(p): rod(p, (0, 0, -.4), (0, 0, 2.3), .13, 'woodd', WOOD, 9); path(p, [(0, -.12, 2.05), (0, -.22, 1.95), (0, -.14, 1.85)], .03, 'iron')
def lucchetto(p): slab(p, (0, 0, -.11), (.26, .13, .24), 'brass', BRASS, .02); path(p, [(-.08, 0, 0), (-.08, 0, .10), (0, 0, .16), (.08, 0, .10), (.08, 0, 0)], .024, 'steel'); slab(p, (0, -.07, -.12), (.05, .02, .08), 'ink', PAINT, .004)
def cassa(p):
    slab(p, (0, 0, .4), (.95, .8, .8), 'plank', WOOD, .02)
    for x in (-.38, .38): slab(p, (x, 0, .4), (.1, .84, .84), 'woodd', WOOD, .01)
def compressore(p): slab(p, (0, 0, .3), (1.8, 1.1, .3), 'iron', STEEL, .04); motor(p, (0, 0, .75), 1.0); drum(p, (.75, 0, .95), .36, 1.0, 'hullred', PAINT, 'y', 16, 2)
def masso(p):
    v, ff = ball((0, 0, 0), (1.7, 1.5, 1.45), 18, 13); o = V((4, 3, 1)); v = [q * (1 + .28 * mn.noise(q * .7 + o) + .10 * mn.noise(q * 2 + o)) for q in v]; p.add(v, ff, [tone('rock', .9 + .5 * mn.noise(q * 1.3)) for q in v], ROCK, 'b')
def scheggia(p): slab(p, (0, 0, 0), (.6, .06, .34), 'plank', WOOD, .01)
def lamiera(p): v, f = plate([(-.5, -.3), (.42, -.38), (.55, .1), (.1, .42), (-.45, .3)], .03, .005, 'y'); p.add(v, f, 'rust', PAINT, 'b')
def boccia(p): v, f = ball((0, 0, 0), .16, 12, 8); p.add(v, f, 'copper', COPPER, 'b')
def parapetto(p):
    """what the player rests the rifle on: sacks of salt"""
    for (x, y, z, r) in ((-.62, 0, .10, .1), (0, .02, .11, -.05), (.60, -.02, .10, .08), (-.32, .03, .29, .02), (.30, .0, .29, -.1)): v, f = ball((0, 0, 0), (.36, .20, .125), 16, 9); M = Matrix.Rotation(r, 3, 'Z'); v = [M @ V((q.x, q.y, q.z * (1 - .25 * abs(q.x) / .36))) + V((x, y, z)) for q in v]; p.add(v, f, 'canvas', CLOTH, 'b')

BIG = dict(faro=one(faro), relitto=one(relitto), relitto2=one(relitto2), ancora=one(ancora), scoglio0=one(lambda p: rock(p, 14, 4, 3, (.03, .02))), scoglio1=one(lambda p: rock(p, 10, 4.6, 8, (-.05, .03), top=.7)), scoglio2=one(lambda p: rock(p, 18, 3.4, 21, (.02, -.03), top=.42)), boa=one(boa), pozzo=one(pozzo), molo=one(molo), gru=one(gru), baracca0=one(baracca0), baracca1=one(baracca1), pompa=pompa, torretta=one(torretta), diga=diga)
SMALL = dict(cespuglio0=cespuglio(0), cespuglio1=cespuglio(1), cespuglio2=cespuglio(2), sasso0=sasso(0), sasso1=sasso(1), ossa=one(ossa), barile=one(barile), bottiglia=one(bottiglia), campana=one(campana), palo=one(palo), manica=one(manica), sagoma=one(sagoma), gong=one(gong), lampione=one(lampione), proiettore=one(proiettore), ceppo=one(ceppo), lucchetto=one(lucchetto), cassa=one(cassa), compressore=one(compressore), masso=one(masso), scheggia=one(scheggia), lamiera=one(lamiera), boccia=one(boccia), parapetto=one(parapetto))
