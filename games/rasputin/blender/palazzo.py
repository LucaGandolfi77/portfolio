"""The Winter Palace, clockwork edition: a stair hall, a gallery, a winter garden, a ballroom that turns."""
from shell import *
import gear, tin, folk
def bust(s, at, yaw, k=1.0):
    p = Part(); v, f = lib.loft([lib.ring((0, 0, z), r, r, 16) for z, r in ((0, .30), (.10, .30), (.14, .22), (.90, .20), (.96, .28), (1.02, .28))]); p.add(v, f, (.20, .19, .21), lib.EYE, 'x'); q = lib.Soft(); q.ell('x', (0, 0, 1.36), (.20, .13, .20)); q.cap('x', (0, 0, 1.45), (0, 0, 1.66), .065, .06); q.ell('x', (0, -.02, 1.80), (.095, .115, .13)); q.cap('x', (0, -.13, 1.80), (0, -.15, 1.76), .012, .018); q.into(p, lambda a, b: ('brass', lib.BRASS), voxel=.018, tris=700, smooth=3); s.part(p, at, yaw, k)
def painting(s, at, yaw, w, h, seed):
    R = Matrix.Rotation(yaw, 3, 'Y'); at = V(at); P = lambda x, y, z: at + R @ V((x, y, z)); rnd = random.Random(seed); base = rnd.choice([(.05, .07, .09), (.10, .05, .03), (.04, .08, .06)])
    s.face([P(-w / 2, -h / 2, .05), P(w / 2, -h / 2, .05), P(w / 2, h / 2, .05), P(-w / 2, h / 2, .05)], 16 + lib.CLOTH, base); hor = rnd.uniform(-.2, .05) * h
    s.face([P(-w / 2, -h / 2, .052), P(w / 2, -h / 2, .052), P(w / 2, hor, .052), P(-w / 2, hor, .052)], 16 + lib.CLOTH, tuple(c * 2.2 for c in base))
    if h > w: # a portrait: shoulders, head, and something with a dial where the face should be
        for (x, y, rx, ry, c, z) in ((0, -h * .38, w * .36, h * .24, (.12, .03, .03), .056), (0, h * .02, w * .13, h * .13, (.50, .34, .24), .060), (0, h * .04, w * .075, w * .075, (.75, .55, .22), .063)): n = 18; s.face([P(x + math.cos(TAU * i / n) * rx, max(-h / 2, y + math.sin(TAU * i / n) * ry), z) for i in range(n)], 16 + lib.CLOTH, c)
    else:
        for i in range(5): x = rnd.uniform(-w * .42, w * .30); ww = rnd.uniform(.08, .2) * w; hh = rnd.uniform(.15, .5) * h; s.face([P(x, hor, .055), P(x + ww, hor, .055), P(x + ww, hor + hh, .055), P(x, hor + hh, .055)], 16 + lib.CLOTH, tuple(c * rnd.uniform(1.2, 3.0) for c in base))
    for (x, y, ww, hh) in ((0, h / 2 + .05, w + .2, .10), (0, -h / 2 - .05, w + .2, .10), (w / 2 + .05, 0, .10, h), (-w / 2 - .05, 0, .10, h)): s.box(P(x, y, .055), (ww, hh, .11), GILT, (1, 1, 1), yaw)
def doorway(s, x, z, H, w=3.2, h=3.9):
    """the way north: a brass portal with a clock on top; opens are cut out of the wall by the caller"""
    for sd in (1, -1): s.box((x + sd * (w / 2 + .22), h / 2, z + .10), (.44, h, .5), DARK); s.box((x + sd * (w / 2 + .22), .2, z + .14), (.54, .4, .6), GILT); s.box((x + sd * (w / 2 + .22), h - .1, z + .14), (.56, .24, .62), GILT)
    s.box((x, h + .28, z + .10), (w + 1.1, .56, .56), DARK); s.box((x, h + .60, z + .12), (w + 1.4, .12, .72), GILT); wheel(s, (x, h + 1.15, z + .28), .72, .14, 18, lib.BRASS, 'brass'); p = Part(); folk.disc(p, (0, 0, 0), (0, -1, 0), .46, .08, 'brass', lib.BRASS, 'x', 24); folk.disc(p, (0, -.07, 0), (0, -1, 0), .40, .02, (1.0, .80, .52), lib.GLOW, 'x', 24)
    for i in range(12): a = TAU * i / 12; v, f = lib.box((math.sin(a) * .32, -.095, math.cos(a) * .32), (.03, .01, .08), rot=Matrix.Rotation(a, 3, 'Y')); p.add(v, f, 'black', lib.CLOTH, 'x')
    for a, L in ((.6, .22), (-1.0, .30)): v, f = lib.box((math.sin(a) * L / 2, -.10, math.cos(a) * L / 2), (.025, .01, L), rot=Matrix.Rotation(a, 3, 'Y')); p.add(v, f, 'black', lib.CLOTH, 'x')
    s.part(p, (x, h + 1.15, z + .42)); s.light((x, h + 1.0, z + 1.0), (1, .7, .4), 24, .3, 0)
def north(s, x0, x1, z, H, w=3.2, h=3.9, cx=0):
    """a dressed wall with a doorway in the middle: left run, right run, lintel"""
    L = s.wall((x0, z), (cx - w / 2, z), H); R_ = s.wall((cx + w / 2, z), (x1, z), H); s.grid((cx - w / 2, h, z), (w, 0, 0), (0, H - h, 0), 1, 1, DAMASK); s.profile((cx - w / 2, z), (cx + w / 2, z), [(0, H - .62), (.06, H - .60), (.06, H - .52), (.16, H - .34), (.28, H - .22), (.34, H - .10), (.34, H), (0, H + .001)], GILT, (.95, .92, .88)); doorway(s, cx, z, H, w, h); return L, R_
def passage(s, d, k=MARBLE):
    x0, z0, x1, z1 = d; s.floor(x0 - .3, z0, x1 + .3, z1, k, y=-.004)
    for sd, x in ((1, x0 - .3), (-1, x1 + .3)): s.grid((x, 0, z1 if sd > 0 else z0), (0, 0, z0 - z1 if sd > 0 else z1 - z0), (0, 4, 0), 1, 1, DARK)
def planter(s, x, z, r, H=1.0):
    s.lathe((x, 0, z), [(r * .80, 0), (r * .86, .10), (r * .80, .18), (r * .92, .55), (r * 1.0, .86), (r * 1.04, .92), (r * 1.04, 1.0), (r * .90, 1.0), (r * .86, .90)], PLATE, (.95, .85, .8), 22); s.lathe((x, 0, z), [(r * .88, .90), (0, .98)], 16 + lib.CLOTH, (.035, .022, .014), 14)
def palm(s, x, z, y, h, n, seed, L=2.0):
    p = Part(); rnd = random.Random(seed); v, f = lib.tube([(0, 0, 0), (.06, 0, h * .4), (.02, .05, h * .75), (.08, .02, h)], [.13, .10, .085, .10], 8); C = [tuple(c * (.7 + .5 * ((i // 8) % 2)) for c in (.16, .10, .055)) for i in range(len(v))]; p.add(v, f, C, lib.CLOTH, 'x')
    for i in range(n):
        a = TAU * i / n + rnd.uniform(-.2, .2); up = rnd.uniform(.35, .95); d = V((math.cos(a), math.sin(a), 0)); t = V((-d.y, d.x, 0)); pts, col_ = [], []; m = 7; g = rnd.uniform(.7, 1.2)
        for q in range(m): u = q / (m - 1); c = V((.08, .02, h)) + d * L * (u * .95) + V((0, 0, L * (up * u - (.55 + up * .75) * u * u))); w = .26 * math.sin(math.pi * min(1, .10 + u * .92)) * L / 2; pts += [c - t * w - V((0, 0, w * .45)), c, c + t * w - V((0, 0, w * .45))]; col_ += [tuple(e * g * (.6 + .6 * u) for e in cc) for cc in ((.030, .105, .040), (.060, .19, .060), (.030, .105, .040))]
        f = [(q * 3 + e, q * 3 + e + 1, q * 3 + e + 4, q * 3 + e + 3) for q in range(m - 1) for e in (0, 1)]; k = len(pts); p.add(pts + [V(b) - V((0, 0, .004)) for b in pts], f + [tuple(b + k for b in reversed(q)) for q in f], col_ * 2, lib.CLOTH, 'x')
    s.part(p, (x, y, z), rnd.uniform(0, 6))
def build(Z):
    s = Shell(); A, B, C, D = Z['zones']
    # ---- the stair hall
    s.group = 'f_0'
    for i in range(8):
        for j in range(7): s.floor(A['x0'] + i * 2, A['z0'] + j * 2, A['x0'] + i * 2 + 2, A['z0'] + j * 2 + 2, MARBLE if (i + j) % 2 else DARK)
    s.group = 'w_0'; s.grid((-1.5, .012, 7), (3, 0, 0), (0, 0, -14), 1, 5, CARPET); s.v[-20:] = s.v[-20:]
    for q in range(5): b = len(s.uv) - 20 + q * 4; s.uv[b:b + 4] = [(0, q * 1.75), (1, q * 1.75), (1, q * 1.75 + 1.75), (0, q * 1.75 + 1.75)]
    H = 6.2; n = north(s, A['x0'], A['x1'], A['z0'], H); w1 = s.wall((A['x0'], A['z1']), (A['x0'], A['z0']), H); w2 = s.wall((A['x1'], A['z0']), (A['x1'], A['z1']), H)
    def bay(s, i, c, yaw, w, d, o): window(s, c, yaw); curtain(s, c, yaw, -1.18, .3, 4.7, .6, 1); curtain(s, c, yaw, 1.18, .3, 4.7, .6, -1); [sconce(s, c + d * e * w / 2 + V((0, 2.5, 0)) + o * .16, yaw) for e in ((-1, 1) if i == 0 else (1,)) if abs((c + d * e * w / 2).z) < 6.5]
    s.bays(w1, 3, bay); s.bays(w2, 3, bay)
    for w in n: s.bays(w, 1, lambda s, i, c, yaw, w_, d, o: (painting(s, c + V((0, 3.0, 0)), yaw, 1.7, 2.3, int(c.x * 7) + 90), [pilaster(s, c + d * e * (w_ / 2 - .3), yaw, H) for e in (1, -1)]))
    for x, z, r in A['c']: column(s, x, z, .40, 6.6)
    for x in (-3.4, 3.4): bust(s, (x, 0, -6.3), 0)
    chandelier(s, (0, 5.4, -2.2), 1.35, w=260); passage(s, A['door'])
    # ---- the gallery
    s.group = 'f_1'; s.floor(B['x0'], B['z0'], B['x1'], B['z1'], PARQUET); s.group = 'w_1'; n = north(s, B['x0'], B['x1'], B['z0'], H); w1 = s.wall((B['x0'], B['z1']), (B['x0'], B['z0']), H); w2 = s.wall((B['x1'], B['z0']), (B['x1'], B['z1']), H)
    def bay2(s, i, c, yaw, w, d, o):
        big = i % 2; painting(s, c + V((0, 3.1, 0)), yaw, 2.4 if big else 1.5, 1.7 if big else 2.2, i + int(c.x) * 5 + 40); [pilaster(s, c + d * w / 2, yaw, H)] if i < 3 else None; sconce(s, c + d * (w / 2 if i < 3 else w * .4) + V((0, 2.6, 0)) + o * .18, yaw)
    s.bays(w1, 4, bay2); s.bays(w2, 4, bay2)
    for w in n: s.bays(w, 2, lambda s, i, c, yaw, w_, d, o: (window(s, c, yaw, 1.5), curtain(s, c, yaw, -1.05, .3, 4.7, .5, 1), curtain(s, c, yaw, 1.05, .3, 4.7, .5, -1)))
    for x, z, r in B['c']: column(s, x, z, .36, 6.6, DARK)
    x, z, hx, hz = B['b'][0]; s.box((x, .45, z), (hx * 2, .9, hz * 2), DARK); s.box((x, .93, z), (hx * 2 + .12, .08, hz * 2 + .12), GILT); s.box((x, .06, z), (hx * 2 + .14, .12, hz * 2 + .14), GILT)
    for i, q in enumerate((-.95, 0, .95)): p = Part(); gear.uovo(p); s.part(p, (q, 1.42 if i == 1 else 1.27, z), 0, 2.6 if i == 1 else 1.7); s.lathe((q, .97, z), [(.17, 0), (.10, .06), (.06, .12), (.11, .20)], GILT, (1, 1, 1), 12)
    s.light((0, 2.6, z + .3), (1, .82, .6), 30, .3, 0)
    for x, z_ in ((-8.9, -24.2), (8.9, -11.2), (-8.9, -11.2 + .0)): bust(s, (x, 0, z_), .6 if x < 0 else -.6)
    s.grid((-2.4, .010, -10.4), (4.8, 0, 0), (0, 0, -14.4), 1, 5, CARPET, (.55, .62, .95))
    for q in range(5): b = len(s.uv) - 20 + q * 4; s.uv[b:b + 4] = [(0, q * 1.1), (1, q * 1.1), (1, q * 1.1 + 1.1), (0, q * 1.1 + 1.1)]
    for x in (-5.5, 5.5): chandelier(s, (x, 5.5, -20.5), 1.0, w=170, arms=8)
    passage(s, B['door'], PARQUET)
    # ---- the winter garden: iron and glass, snow leaning on the panes
    s.group = 'f_2'
    for i in range(10):
        for j in range(8): s.floor(C['x0'] + i * 2, C['z0'] + j * 2, C['x0'] + i * 2 + 2, C['z0'] + j * 2 + 2, ASHLAR if (i + j) % 2 else MARBLE, (.62, .74, .72) if (i + j) % 2 else (.62, .70, .68))
    s.group = 'w_2'; H = 5.6
    def glass(a, b, n, skip=None):
        a, b = V((a[0], 0, a[1])), V((b[0], 0, b[1])); d = (b - a) / n; o = V((-d.z, 0, d.x)).normalized(); yaw = math.atan2(o.x, o.z)
        for i in range(n):
            if skip and i in skip: continue
            p = a + d * i; s.grid(p, d, (0, .8, 0), 1, 1, IRON, (.5, .75, .62)); s.face([p + V((0, .8, 0)), p + d + V((0, .8, 0)), p + d + V((0, H, 0)), p + V((0, H, 0))], WINDOW, (1.15, 1.2, 1.2), [(0, 0), (1.5, 0), (1.5, 3), (0, 3)]); s.face([p + V((0, H, 0)), p + d + V((0, H, 0)), p + d + o * 1.6 + V((0, H + 1.4, 0)), p + o * 1.6 + V((0, H + 1.4, 0))], WINDOW, (1.15, 1.2, 1.2), [(0, 0), (1.5, 0), (1.5, 1.5), (0, 1.5)])
            s.box(p + V((0, H / 2, 0)) + o * .06, (.16, H, .16), 16 + lib.STEEL, (.05, .11, .09), yaw); s.box(p + d / 2 + V((0, .82, 0)) + o * .08, (d.length, .10, .20), GILT, (.9, .85, .8), yaw); s.box(p + d / 2 + V((0, H, 0)) + o * .05, (d.length, .14, .16), 16 + lib.STEEL, (.05, .11, .09), yaw); s.box(p + d / 2 + V((0, 3.4, 0)) + o * .05, (d.length, .07, .10), 16 + lib.STEEL, (.05, .11, .09), yaw)
            r = [p + V((0, .87, 0)) + o * .10, p + d + V((0, .87, 0)) + o * .10]; s.face([r[0], r[1], r[1] + V((0, .28, 0)) - o * .08, r[0] + V((0, .16, 0)) - o * .08], SNOW)
            i % 2 == 0 and s.light(p + d / 2 + o * .9 + V((0, 3.2, 0)), (.42, .62, 1.0), 40, 1.2, 0, 0)
    glass((C['x0'], C['z0']), (C['x1'], C['z0']), 10, (4, 5)); glass((C['x0'], C['z1']), (C['x0'], C['z0']), 8); glass((C['x1'], C['z0']), (C['x1'], C['z1']), 8); doorway(s, 0, C['z0'], 6)
    for sd in (1, -1): s.grid((sd * 1.8 - .2, 0, C['z0']), (.4, 0, 0), (0, 4, 0), 1, 1, DARK)
    s.box((0, 5.6, C['z0']), (4, 1.6, .1), IRON, (.5, .75, .62)); s.lathe((0, 0, 0), [(.01, 0), (.01, 0)], GILT)
    for i, (x, z, r) in enumerate(C['c']): planter(s, x, z, r); palm(s, x, z, .9, 2.5 + i * .3, 13, i + 3, 2.1)
    rnd = random.Random(9)
    for i, (x, z) in enumerate(((-9.1, -29), (9.1, -29), (-9.1, -34.5), (9.1, -34.0), (-9.1, -39.5), (9.1, -39.2), (-8.9, -43.2), (8.9, -43.2), (-4.3, -43.3), (4.3, -43.3))): s.lathe((x, 0, z), [(.36, 0), (.42, .08), (.36, .14), (.50, .62), (.54, .66), (.44, .66)], 16 + lib.COPPER, col('copper'), 14); s.lathe((x, 0, z), [(.46, .60), (0, .64)], 16 + lib.CLOTH, (.03, .02, .012), 10); palm(s, x, z, .5, .5 + (i % 3) * .55, 11, i + 20, 1.05 + (i % 2) * .3)
    for x, z in ((-7.0, -31.6), (7.0, -31.6), (-7.0, -40.6), (7.0, -40.6)): # garden lamps
        s.lathe((x, 0, z), [(.20, 0), (.20, .12), (.07, .25), (.05, 2.5), (.10, 2.6), (.10, 2.66)], 16 + lib.STEEL, (.05, .11, .09), 10); p = Part(); v, f = lib.ball((0, 0, 0), .24, 14, 10); p.add(v, f, (1.0, .72, .42), lib.GLOW, 'x'); s.part(p, (x, 2.86, z)); s.light((x, 2.86, z), (1, .62, .30), 60, .24, 1.8)
    passage(s, C['door'])
    # ---- the ballroom: a music box you can walk on
    s.group = 'f_3'; cx, cz, RR = 0, -58, 10.6; O = (cx, 0, cz)
    def ringf(r0, r1, k, tint=(1, 1, 1), y=0.0, n=64):
        for j in range(n): a, b = TAU * j / n, TAU * (j + 1) / n; q = [V((cx + math.sin(e) * r, y, cz + math.cos(e) * r)) for e, r in ((a, r1), (b, r1), (b, r0), (a, r0))]; (s.face(q, k, tint) if r0 > 0 else s.face(q[:2] + [V((cx, y, cz))], k, tint))
    ringf(0, 2.2, DARK); ringf(2.2, 2.4, PLATE); ringf(2.4, 5.4, PARQUET, (.75, .62, .62)); ringf(5.4, 5.62, PLATE); ringf(5.62, 8.6, DARK); ringf(8.6, 8.8, PLATE); ringf(8.8, 11.8, MARBLE, (.85, .80, .78))
    for i in range(32): a = TAU * i / 32; s.box((cx + math.sin(a) * 7.1, .004, cz + math.cos(a) * 7.1), (.10, .012, 2.1), PLATE, (1, 1, 1), a)
    for i in range(12): a = TAU * i / 12; s.box((cx + math.sin(a) * 3.9, .004, cz + math.cos(a) * 3.9), (.16, .012, 1.9), PLATE, (1, 1, 1), a)
    for i in range(24): a = TAU * i / 24; s.box((cx + math.sin(a) * 9.7, .004, cz + math.cos(a) * 9.7), (.34, .012, .34), DARK, (1, 1, 1), a + .785)
    s.group = 'w_3'; H = 7.4; N = 14; RW = 11.5
    def at(a, r=RW): return (cx + math.sin(a) * r, cz + math.cos(a) * r)
    for i in range(N): # walls run round the north; the south is open to the eye
        a0, a1 = math.radians(62 + (360 - 124) * i / N), math.radians(62 + (360 - 124) * (i + 1) / N); p0, p1 = at(a1), at(a0); w = s.wall(p1, p0, H) if False else s.wall(p0, p1, H) if False else s.wall(at(a1), at(a0), H) if False else None
        A3, B3 = at(a0), at(a1); w = s.wall(B3, A3, H); o = w[3]; mid = (V((A3[0], 0, A3[1])) + V((B3[0], 0, B3[1]))) / 2; yaw = math.atan2(cx - mid.x, cz - mid.z)
        if (o.dot(V((cx, 0, cz)) - mid)) < 0: print('WALL FACES OUT')
        if i % 2 == 0 and i not in (6,): window(s, mid, yaw, 1.8, .9, 5.0, power=34); curtain(s, mid, yaw, -1.25, .3, 5.5, .55, 1); curtain(s, mid, yaw, 1.25, .3, 5.5, .55, -1)
        elif i % 2: painting(s, mid + V((0, 3.4, 0)), yaw, 1.5, 2.3, i); 
        pilaster(s, V((B3[0], 0, B3[1])), yaw, H, .5, .20, DARK); i % 2 and sconce(s, mid + V((0, 1.75, 0)) + o * .05, yaw, w=40)
    # the works: a pinned cylinder and its comb behind the north wall's opening
    p = Part(); v, f = lib.tube([(-3.2, 0, 0), (-3.15, 0, 0), (3.15, 0, 0), (3.2, 0, 0)], [.9, 1.05, 1.05, .9], 28); p.add(v, f, 'brass', lib.BRASS, 'x'); rnd = random.Random(12)
    for i in range(150): a = rnd.uniform(0, TAU); x = rnd.uniform(-3, 3); v, f = lib.box((x, math.cos(a) * 1.08, math.sin(a) * 1.08), (.05, .05, .09), rot=Matrix.Rotation(-a + math.pi / 2, 3, 'X')); p.add(v, f, 'steel', lib.STEEL, 'x')
    s.group = 'cyl'; s.part(p, (0, 2.3, -69.0 + .9)); s.group = 'w_3'; s.spin = [['cyl', 0, 2.3, -68.1, 'x', .5]]
    for i in range(22): x = -3.1 + i * .295; s.box((x, 1.02, -66.75), (.22, .05, .55 + .02 * i), 16 + lib.STEEL, (.55, .58, .62))
    s.box((0, .5, -66.7), (6.9, 1.0, .9), DARK); s.box((0, .97, -66.95), (7.0, .08, .4), GILT)
    for sd in (1, -1): s.box((sd * 3.7, 1.7, -67.7), (.7, 3.4, 1.6), DARK); s.box((sd * 3.7, 3.45, -67.7), (.9, .14, 1.8), GILT); wheel(s, (sd * 4.35, 2.3, -66.75), 1.0, .16, 20, lib.BRASS, 'brass'); bust(s, (sd * 5.6, 0, -65.9), -sd * .4, 1.15)
    chandelier(s, (-5.8, 6.3, -61.5), 1.3, w=250); chandelier(s, (5.8, 6.3, -61.5), 1.3, w=250); s.light((0, 7, -58), (1, .70, .42), 420, 1.5, 0)
    return s
ENV = [(0, 2.2, 0), (0, 2.2, -14.5), (0, 2.2, -36), (0, 2.4, -58)]
SHOTS = [((0, 10, 10.5), (0, .6, -1.5)), ((0, 10, -6.5), (0, .6, -18.5)), ((0, 10, -25), (0, .6, -37)), ((0, 11.5, -44), (0, .6, -58.5))]
