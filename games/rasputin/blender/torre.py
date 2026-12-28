"""The Minister's clock tower: a hall with a pendulum, an archive of every appointment, the works, and the dial itself, laid flat."""
from kit import *
SKY = (.030, .042, .085)
STONE = (.80, .82, .92); ROWS = lambda H: [(0, 1.2, DARK, (1.4, 1.4, 1.5)), (1.2, H, ASHLAR, STONE)]
def bayspans(s, w, n, fn): a3, d, L, o, yaw = w; [fn(i, a3 + d * L * (i + .5) / n, yaw, L / n, d, o) for i in range(n)]
def build(Z):
    s = Shell(); A, B, C, D = Z['zones']; doors = lambda: None
    def trim(a, b, H): s.profile(a, b, [(0, 1.16), (.08, 1.18), (.08, 1.28), (0, 1.32)], GILT); s.profile(a, b, [(0, H - .5), (.10, H - .45), (.24, H - .16), (.30, H), (0, H + .001)], GILT)
    # ---- the hall of the pendulum
    s.group = 'f_0'; H = 6.4
    for i in range(9):
        for j in range(7): s.floor(-9 + i * 2, -7 + j * 2, -7 + i * 2, -5 + j * 2, DARK if (i + j) % 2 else ASHLAR, (1, 1, 1) if (i + j) % 2 else (.62, .62, .70))
    s.group = 'w_0'; w1 = run(s, (-9, 7), (-9, -7), ROWS(H)); w2 = run(s, (9, -7), (9, 7), ROWS(H)); L, R_ = gate(s, -9, 9, -7, H, 3.6, 4.0, ROWS(H), DARK, (1.5, 1.5, 1.6)); trim((-9, 7), (-9, -7), H); trim((9, -7), (9, 7), H); trim((-9, -7), (-2.3, -7), H); trim((2.3, -7), (9, -7), H)
    def time(i, c, yaw, w, d, o): pilaster(s, c - d * w / 2, yaw, H, .5, .2, DARK); window(s, c, yaw, 1.5, 1.5, 4.9, power=70) if i != 1 else None; sconce(s, c + d * w * .33 + V((0, 2.4, 0)) + o * .05, yaw, w=60)
    bayspans(s, w1, 3, time); bayspans(s, w2, 3, time)
    for w, n in ((L, 'wl'), (R_, 'wr')):
        def clk(i, c, yaw, ww, d, o, n=n): dial(s, (c.x, 3.4, -6.88), 1.15, name=n, zi=0); sconce(s, c + d * 2.0 + V((0, 2.4, 0)) + o * .05, yaw, w=50); sconce(s, c - d * 2.0 + V((0, 2.4, 0)) + o * .05, yaw, w=50); s.light((c.x, 3.4, -6.0), (1, .8, .5), 45, .5, 0)
        bayspans(s, w, 1, clk)
    for x, z, r in A['c']: column(s, x, z, .50, H, DARK, (1.5, 1.5, 1.6))
    s.group = 'pend'; p = Part(); v, f = lib.tube([(0, 0, 0), (0, 0, -3.6)], .045, 8); p.add(v, f, 'brass', lib.BRASS, 'x'); folk.disc(p, (0, .10, -3.9), (0, -1, 0), .75, .22, 'gold', lib.BRASS, 'x', 28, .70); folk.disc(p, (0, -.13, -3.9), (0, -1, 0), .34, .04, 'occult', lib.OCCULT, 'x', 20); s.part(p, (0, 8.6, -5.6)); s.spin = getattr(s, 'spin', []) + [['pend', 0, 8.6, -5.6, 'swing', 2.1, 0]]
    s.group = 'w_0'; cogwall(s, 'c0a', (-2.2, 7.4, -6.6), 1.5, .25, 22, .35, 0); cogwall(s, 'c0b', (.45, 8.3, -6.6), 1.15, .25, 17, -.45, 0, COC, lib.COPPER); s.grid((-9, H, -7.2), (18, 0, 0), (0, 4, 0), 4, 1, BRICK, (.8, .8, .9)); s.light((0, 7, -4), (1, .75, .45), 460, 1, 0); s.light((0, 7, 3), (.7, .72, 1.0), 420, 2, 0, 0); lane(s, A['door'], DARK, (1, 1, 1), 4, DARK, (1.3, 1.3, 1.4))
    # ---- the archive
    s.group = 'f_1'; s.floor(-10, -26, 10, -10, PARQUET, (.95, .9, .9)); s.group = 'w_1'; H = 6.0; rnd = random.Random(8)
    def drawers(c, yaw, w, h, dep, o, d, cols=4):
        s.box(c + o * dep / 2 + V((0, h / 2, 0)), (w, h, dep), WO, (.16, .075, .035), yaw); rows = int(h / .42); fr = c + o * (dep + .012)
        for i in range(cols):
            for j in range(rows): q = fr + d * (-w / 2 + w * (i + .5) / cols) + V((0, .24 + j * .42, 0)); out = .22 if rnd.random() < .06 else 0; s.box(q + o * out / 2, (w / cols - .07, .34, .03 + out), WO, tuple(e * rnd.uniform(.8, 1.5) for e in (.24, .115, .05)), yaw); s.box(q + o * (out + .03) + V((0, .03, 0)), (.18, .10, .02), PO, (.7, .64, .5), yaw); s.box(q + o * (out + .04) - V((0, .08, 0)), (.10, .035, .04), BR, BRC, yaw)
        s.box(c + o * dep / 2 + V((0, h + .06, 0)), (w + .12, .14, dep + .12), GILT, (1, 1, 1), yaw)
    w1 = run(s, (-10, -10), (-10, -26), ROWS(H)); w2 = run(s, (10, -26), (10, -10), ROWS(H)); L, R_ = gate(s, -10, 10, -26, H, 3.6, 4.0, ROWS(H), DARK, (1.5, 1.5, 1.6)); trim((-10, -10), (-10, -26), H); trim((10, -26), (10, -10), H); trim((-10, -26), (-2.3, -26), H); trim((2.3, -26), (10, -26), H)
    def shelf(i, c, yaw, w, d, o): drawers(c, yaw, w * .86, 3.8, .42, o, d, 6); sconce(s, c + d * w / 2 + V((0, 2.5, 0)) + o * .1, yaw, w=64) if i < 3 else None
    bayspans(s, w1, 4, shelf); bayspans(s, w2, 4, shelf); bayspans(s, L, 2, shelf); bayspans(s, R_, 2, shelf)
    for x, z, hx, hz in B['b']:
        for e in (1, -1): o = V((0, 0, e)); drawers(V((x, 0, z)), 0 if e > 0 else math.pi, hx * 2, 1.55, hz, o, V((e, 0, 0)), 7)
        for i in range(5): u = x - hx + .5 + i * .85; k = rnd.randrange(3); (s.box((u, 1.78, z), (.34, .22 + .1 * k, .46), PO, (.62, .55, .42), rnd.uniform(-.4, .4)) if k else s.lathe((u, 1.68, z), [(.10, 0), (.03, .05), (.03, .22), (.16, .24), (.09, .40), (0, .41)], GL, (.42, .9, .55), 12))
        s.light((x, 2.5, z), (.75, 1, .7), 34, .2, 0)
    for sd in (1, -1): p = Part(); [p.add(*lib.tube([(e * .26, -.9, 0), (e * .26, -.05, 3.7)], .035, 6), 'wood', lib.WOOD, 'x') for e in (1, -1)]; [p.add(*lib.tube([(-.26, -.9 + .85 * t, 3.7 * t), (.26, -.9 + .85 * t, 3.7 * t)], .022, 5), 'brass', lib.BRASS, 'x') for t in [i / 10 for i in range(1, 10)]]; s.part(p, (-sd * 9.45, 0, -14.6 - (sd > 0) * 6), sd * math.pi / 2)
    s.grid((-1.4, .012, -10.4), (2.8, 0, 0), (0, 0, -15.2), 1, 5, CARPET, (.42, .55, .62)); [s.uv.__setitem__(slice(len(s.uv) - 20 + q * 4, len(s.uv) - 16 + q * 4), [(0, q * 1.1), (1, q * 1.1), (1, q * 1.1 + 1.1), (0, q * 1.1 + 1.1)]) for q in range(5)]
    chandelier(s, (0, 5.2, -18.5), 1.2, w=300); s.light((0, 7, -13), (.7, .72, 1), 170, 2, 0, 0); lane(s, B['door'], PARQUET, (1, 1, 1), 4, DARK, (1.3, 1.3, 1.4))
    # ---- the works: wheels in the floor, wheels in the walls
    s.group = 'f_2'; s.floor(-10, -45, 10, -29, IRON, (1.1, 1.08, 1.05)); s.group = 'w_2'; H = 6.6; W = [(0, 1.2, IRON, (.8, .8, .85)), (1.2, H, BRICK, (.85, .82, .9))]
    w1 = run(s, (-10, -29), (-10, -45), W); w2 = run(s, (10, -45), (10, -29), W); L, R_ = gate(s, -10, 10, -45, H, 3.6, 4.0, W, ST, (.16, .16, .18))
    for i, (x, y, r, n, v) in enumerate(((-7.7, 3.2, 2.1, 26, .30), (-4.15, 4.7, 1.55, 19, -.41), (4.4, 4.5, 1.8, 22, .36), (7.9, 2.7, 1.55, 19, -.42), (-.4, 6.6, 2.1, 26, .28))): cogwall(s, f'c2{i}', (x, y, -44.55), r, .30, n, v, 2, (BRC, COC, (.42, .44, .5))[i % 3], (lib.BRASS, lib.COPPER, lib.STEEL)[i % 3])
    for i, (sd, z, y, r) in enumerate(((1, -33, 3.0, 1.9), (1, -36.6, 4.4, 1.6), (-1, -34, 3.6, 2.1), (-1, -38, 2.4, 1.6), (1, -41.5, 2.6, 1.8), (-1, -41.8, 4.0, 1.9))):
        g = s.group; s.group = f'c3{i}'; p = Part(); folk.cog(p, (0, 0, 0), (1, 0, 0), r, .30, int(r * 12), ('brass', 'copper', 'steel')[i % 3], (lib.BRASS, lib.COPPER, lib.STEEL)[i % 3], 'x', .74); [p.add(*lib.box((0, 0, 0), (.2, r * 1.6, r * .11), rot=Matrix.Rotation(math.pi * q / 6, 3, 'X')), ('brass', 'copper', 'steel')[i % 3], (lib.BRASS, lib.COPPER, lib.STEEL)[i % 3], 'x') for q in range(6)]; folk.disc(p, (-.25, 0, 0), (1, 0, 0), r * .2, .5, 'copper', lib.COPPER, 'x', 14); s.part(p, (-sd * 9.6, y, z)); s.group = g; s.spin += [[f'c3{i}', -sd * 9.6, y, z, 'x', .32 * (-1) ** i, 2]]
    for i, (x, z, r) in enumerate(C['c']):
        s.lathe((x, 0, z), [(r, 0), (r, .22), (r * .62, .30), (r * .55, .9)], ST, IRONC, 24); s.lathe((x, 0, z), [(r * .34, .8), (r * .34, 5.6), (r * .5, 5.7), (r * .5, 6.0)], ST, (.40, .42, .46), 14); cogwall(s, f'c4{i}', (x, .95, z), r * .98, .26, int(r * 14) + 4, (.5, -.8, -.8)[i], 2, BRC, lib.BRASS, flat=True); s.lathe((x, 1.1, z), [(r * .5, 0), (r * .5, .25), (r * .36, .3)], CO, COC, 14)
        for q in range(3): s.lathe((x, 1.6 + q * 1.2, z), [(r * .34 + .02, 0), (r * .34 + .09, .03), (r * .34 + .09, .14), (r * .34 + .02, .17)], BR, BRC, 14)
    for x, z, r, n in ((-4.6, -39.4, 2.0, 26), (4.7, -34.6, 2.0, 26), (0, -31.4, 1.2, 16)): wheel(s, (x, -.045, z), r, .12, n, lib.BRASS, 'brassd', flat=True)
    for x, z in ((-9, -30.2), (9, -30.2), (-9, -44), (9, -44), (-3, -29.6), (3, -29.6)): cage(s, (x * .93, 3.2, z), WARM, 560, 1.6, 2.4)
    s.light((0, 6.5, -37), (1, .75, .45), 1900, 1.5, 0); s.light((0, 5, -31), (.7, .72, 1), 420, 1.5, 0, 0); lane(s, C['door'], IRON, (1, 1, 1), 4, BRICK, (.7, .7, .8))
    # ---- the dial, lying down
    cx, cz = 0, -60; s.group = 'f_3'; ringf(s, cx, cz, 0, 1.6, PLATE); ringf(s, cx, cz, 1.6, 6.6, MARBLE, (.92, .88, .84)); ringf(s, cx, cz, 6.6, 6.85, PLATE); ringf(s, cx, cz, 6.85, 10.2, DARK); ringf(s, cx, cz, 10.2, 10.45, PLATE); ringf(s, cx, cz, 10.45, 12.8, ASHLAR, (.62, .62, .72))
    for i in range(60): a = TAU * i / 60; q = i % 5 == 0; s.box((cx + math.sin(a) * 9.9, .004, cz + math.cos(a) * 9.9), (.16 if q else .05, .014, .55 if q else .34), PLATE, (1, 1, 1), a)
    NUM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for h, t in enumerate(NUM):
        a = math.pi - TAU * h / 12; c = V((cx + math.sin(a) * 8.45, .006, cz + math.cos(a) * 8.45)); r = V((-math.cos(a), 0, math.sin(a))) if False else V((math.cos(a - math.pi), 0, -math.sin(a - math.pi))); up = V((math.sin(a), 0, math.cos(a))); wd = {'I': .30, 'V': .78, 'X': .78}; tot = sum(wd[e] for e in t); x = -tot / 2
        for e in t:
            m = x + wd[e] / 2; x += wd[e]; bars = {'I': [(0, 0, 0)], 'V': [(-.16, 0, .22), (.16, 0, -.22)], 'X': [(0, 0, .42), (0, 0, -.42)]}[e]
            for bx, _, tl in bars: d = (up + r * tl * (1 if e == 'X' else -1)).normalized(); n = V((d.z, 0, -d.x)); C0 = c + r * (m + bx); hw = .075; hl = .80; q = [C0 - d * hl - n * hw, C0 - d * hl + n * hw, C0 + d * hl + n * hw, C0 + d * hl - n * hw]; q = q if (q[1] - q[0]).cross(q[2] - q[0]).y > 0 else q[::-1]; s.face(q, PLATE)
    for i in range(24): a = TAU * i / 24; s.box((cx + math.sin(a) * 4.2, .003, cz + math.cos(a) * 4.2), (.05, .012, 4.4), PLATE, (1, 1, 1), a)
    s.group = 'w_3'; H = 7.6
    def wall(i, p, q, m, yaw, o):
        if i in (5, 6, 7, 8): run(s, p, q, [(0, 1.0, DARK, (1.4, 1.4, 1.5))]); return
        run(s, p, q, [(0, 1.0, DARK, (1.4, 1.4, 1.5)), (1.0, H, ASHLAR, STONE)]); trim(p, q, H); pilaster(s, V((p[0], 0, p[1])), yaw, H, .5, .22, DARK); window(s, m, yaw, 1.7, 1.4, 5.6, power=110) if i % 2 == 0 else (sconce(s, m + V((0, 2.6, 0)) + o * .05, yaw, w=110), bell(s, tuple(m + o * .9 + V((0, 4.6, 0))), .62, .95))
    roundwall(s, cx, cz, 12.4, 14, wall); N = V((0, 0, -72.2)); s.box((0, .55, -72.3), (9.6, 1.1, .6), DARK, (1.3, 1.3, 1.4)); s.box((0, 1.14, -72.2), (9.8, .12, .8), GILT)   # the great dial, lit from behind, read backwards
    dial(s, (0, 6.1, -72.6), 4.5, (.92, .70, .40), GL, True, name='gd', zi=3); s.grid((-9, 0, -73.0), (18, 0, 0), (0, 12, 0), 5, 4, ASHLAR, (.5, .52, .62)); s.light((0, 5.6, -70.6), (1, .76, .44), 900, 2.5, 0)
    for sd in (1, -1): bell(s, (sd * 6.7, 3.9, -70.2), 1.25, 1.9); s.box((sd * 6.7, 6.2, -70.2), (3.0, .3, .3), ST, IRONC); cogwall(s, f'c5{sd}', (sd * 5.6, 9.6, -72.3), 1.7, .3, 20, .3 * sd, 3)
    for a in (75, 110, 250, 285): r = math.radians(a); lamp(s, cx + math.sin(r) * 11.7, cz + math.cos(r) * 11.7, h=3.2, w=120, c=WARM, tint=(.5, .3, .1))
    s.light((0, 10, -58), (.72, .74, 1.0), 620, 3, 0, 0); return s
ENV = [(0, 2.2, 0), (0, 2.2, -18), (0, 2.8, -34.5), (0, 2.6, -60)]
SHOTS = [((0, 7.5, 9.6), (0, 1, -2.5)), ((0, 7.5, -8), (0, 1, -19)), ((0, 7.5, -27.5), (0, 1, -38)), ((0, 9, -44), (0, 1.2, -61))]
