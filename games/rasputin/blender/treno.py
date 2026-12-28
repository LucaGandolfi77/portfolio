"""The General's armoured train: a freight car, a dining car, an open flat car, and Granny on her own platform. The forest runs past."""
from kit import *
SKY = (.034, .050, .095)
def car(s, z1, z0, x, k, wall, H, top=BR, tt=BRC):
    """underframe and side walls between z1 (south) and z0 (north)"""
    L = z1 - z0; m = (z0 + z1) / 2; s.box((0, -.42, m), (2 * x + .3, .8, L), ST, IRONC)
    for sd in (1, -1):
        s.box((sd * (x + .10), -.12, m), (.16, .22, L + .1), BR, (.45, .27, .09)); [s.box((sd * (x + .16), -.12, z0 + .4 + i * .8), (.07, .07, .07), BR, BRC) for i in range(int(L / .8))]
        for z in (z0 + 2.2, z0 + 3.8, z1 - 3.8, z1 - 2.2): p = Part(); folk.cog(p, (0, 0, 0), (1, 0, 0), .55, .16, 9, 'iron', lib.STEEL, 'x', .3); s.part(p, (sd * (x - .3), -1.0, z))
        if H: a, b = ((-x, z1), (-x, z0)) if sd > 0 else ((x, z0), (x, z1)); wall(a, b, sd); s.box((-sd * (x + .06), H + .05, m), (.24, .12, L + .1), top, tt); s.grid((-sd * (x + .10), 0, z0 if sd > 0 else z1), (0, 0, (z1 - z0) * (1 if sd > 0 else -1)), (0, H, 0), 4, 1, IRON, (.6, .7, .6))
def endwall(s, x, z, H, rows, k=ST, t=IRONC, w=2.4):
    for sd in (1, -1):
        a, b = ((-x, z), (-w / 2, z)) if sd > 0 else ((w / 2, z), (x, z)); run(s, a, b, rows); s.box((-sd * (x + w / 2) / 2, H + .05, z - .05), (x - w / 2 + .1, .12, .22), BR, BRC); s.box((-sd * (w / 2 + .04), 1.15, z), (.16, 2.3, .30), BR, (.6, .37, .12))
def gang(s, d):
    x0, z0, x1, z1 = d; s.floor(x0 - .2, z0, x1 + .2, z1, IRON, (1, 1, 1), y=-.004); s.box((0, -.3, (z0 + z1) / 2), (.5, .4, z1 - z0), ST, IRONC)
    for sd in (1, -1): pipe(s, [(sd * (x1 + .25), .95, z1), (sd * (x1 + .25), .95, z0)], .035, BRC, BR, 6, False); [s.box((sd * (x1 + .25), .47, z), (.05, .95, .05), BR, BRC) for z in (z0 + .2, (z0 + z1) / 2, z1 - .2)]; pipe(s, [(sd * .8, -.25, z1), (sd * .9, -.55, (z0 + z1) / 2), (sd * .8, -.25, z0)], .08, COC, CO, 8)
def build(Z):
    s = Shell(); A, B, C, D = Z['zones']; cool = lambda z, w=170: s.light((0, 7.5, z), (.42, .60, 1.0), w, 2.5, 0, 0)
    # ---- the freight car
    s.group = 'f_0'; s.floor(-4, -9, 4, 7.5, PLANK, (1.05, 1, .95)); s.group = 'w_0'; H = 2.35
    def slats(a, b, sd): run(s, a, b, [(0, H, PLANK, (.75, .62, .5))]); a3, d, L, o, yaw = frame_of(a, b); [s.box(a3 + d * L * i / 7 + o * .05 + V((0, H / 2, 0)), (.16, H, .12), ST, IRONC, yaw) for i in range(8)]; [s.box(a3 + d * L * (i + .5) / 7 + o * .04 + V((0, H * .5, 0)), (2.45, .10, .06), ST, (.16, .13, .12), yaw + (.0)) for i in range(7)]; [cage(s, a3 + d * L * q + o * .35 + V((0, 2.05, 0)), WARM, 230, 1.2, .25) for q in (.16, .5, .84)]
    car(s, 7.5, -9, 4, PLANK, slats, H, ST, IRONC); endwall(s, 4, -9, H, [(0, H, PLANK, (.8, .66, .52))])
    x, z, hx, hz = A['b'][0]; crate(s, x, 0, z - .45, 1.3, 1.0, 1.2, .04); crate(s, x + .05, 0, z + .72, 1.2, .8, .85, -.06, (.9, .85, .8)); crate(s, x - .05, 1.0, z - .4, .85, .65, .85, .25)
    x, z, hx, hz = A['b'][1]; [barrel(s, x + a, z + b, .38, 1.05, 0, t) for a, b, t in ((-.28, -.42, (1, 1, 1)), (.32, .05, (.9, .7, .6)), (-.25, .48, (1, .9, .8)))]
    for i, (x, z) in enumerate(((-3.3, 5.6), (-3.3, 6.6), (3.3, 6.5), (-3.4, -7.8), (3.4, -4.6))): s.box((x, .34, z), (1.0, .68, .85), CL, (.42, .28, .09), i * .12); s.box((x, .34, z), (1.03, .06, .88), CL, (.16, .08, .03), i * .12)
    s.light((0, 3.4, -1), (1, .72, .45), 190, 1.2, 0); s.light((0, 3.4, 4.5), (1, .72, .45), 110, 1.2, 0); cool(0, 300); gang(s, A['door'])
    # ---- the dining car
    s.group = 'f_1'; s.floor(-4.2, -30, 4.2, -12, PARQUET); s.group = 'w_1'; H = 2.6; s.grid((-1.1, .012, -12.4), (2.2, 0, 0), (0, 0, -17.2), 1, 6, CARPET, (.55, .62, .95)); [s.uv.__setitem__(slice(len(s.uv) - 24 + q * 4, len(s.uv) - 20 + q * 4), [(0, q * 1.3), (1, q * 1.3), (1, q * 1.3 + 1.3), (0, q * 1.3 + 1.3)]) for q in range(6)]
    def fine(a, b, sd):
        run(s, a, b, [(0, .95, PANEL, (.62, .28, .24)), (.95, H, DAMASK, (.55, .9, .9))]); s.profile(a, b, [(0, .90), (.07, .92), (.07, 1.0), (0, 1.02)], GILT); s.profile(a, b, [(0, H - .3), (.10, H - .22), (.16, H - .04), (0, H)], GILT); a3, d, L, o, yaw = frame_of(a, b)
        for i in range(6):
            c = a3 + d * L * (i + .5) / 6; q = [c + d * u + V((0, v, 0)) + o * .03 for u, v in ((-.75, 1.15), (.75, 1.15), (.75, 2.15), (-.75, 2.15))]; s.face(q, WINDOW, (.6, .7, .9)); [s.box(c + d * u + V((0, v, 0)) + o * .05, (w, h, .10), GILT, (1, 1, 1), yaw) for u, v, w, h in ((0, 1.10, 1.7, .10), (0, 2.2, 1.7, .10), (-.8, 1.65, .10, 1.1), (.8, 1.65, .10, 1.1))]; [s.box(c + d * u + V((0, 1.62, 0)) + o * .12, (.28, 1.15, .10), VE, col('velvet'), yaw) for u in (-.95, .95)]
            if i < 5: sconce(s, a3 + d * L * (i + 1) / 6 + V((0, 1.75, 0)) + o * .05, yaw, w=62, k=.9)
    car(s, -12, -30, 4.2, PARQUET, fine, H); endwall(s, 4.2, -30, H, [(0, .95, PANEL, (.62, .28, .24)), (.95, H, DAMASK, (.55, .9, .9))])
    for x, z, hx, hz in B['b']:
        sd = 1 if x > 0 else -1; s.box((x, .38, z), (.18, .76, .18), GILT); s.box((x, .80, z), (hx * 2, .06, hz * 2 - .3), CL, (.58, .55, .49)); [s.box((x + e * hx, .62, z), (.02, .34, hz * 2 - .3), CL, (.66, .63, .57)) for e in (1, -1)]; [s.box((x, .62, z + e * (hz - .15)), (hx * 2, .34, .02), CL, (.66, .63, .57)) for e in (1, -1)]
        p = Part(); gear.teiera(p); s.part(p, (x + .3, .92, z + .1), .5, 1.3); s.lathe((x - .25, .83, z), [(.10, 0), (.10, .02), (.03, .04), (.03, .22), (.02, .23)], BR, BRC, 10); s.lathe((x - .25, 1.05, z), [(.17, 0), (.10, .17), (.0, .18)], GL, (1.0, .50, .26), 12); s.light((x - .25, 1.35, z), (1, .55, .28), 15, .15, .9); [s.lathe((x + a, .835, z + b), [(.0, .0), (.12, .012), (.13, .02)], PO, (.8, .78, .72), 12) for a, b in ((.05, .42), (.02, -.42))]
        for e in (1, -1): s.box((x, .34, z + e * (hz + .32)), (1.0, .50, .50), VE, col('velvet')); s.box((x, .82, z + e * (hz + .54)), (1.0, 1.0, .12), VE, col('velvet')); s.box((x, 1.34, z + e * (hz + .54)), (1.06, .07, .16), GILT)
    cool(-21, 90); gang(s, B['door'])
    # ---- the open flat car: no walls, wind, a load under a tarpaulin
    s.group = 'f_2'; s.floor(-4.6, -52, 4.6, -33, PLANK, (.80, .84, .95)); s.group = 'w_2'
    def stakes(a, b, sd): run(s, a, b, [(0, .55, IRON, (.75, .85, .7))]); a3, d, L, o, yaw = frame_of(a, b); [s.box(a3 + d * L * i / 10 + V((0, .6, 0)) + o * .04, (.12, 1.2, .12), ST, IRONC, yaw) for i in range(11)]; [pipe(s, [tuple(a3 + d * L * (i + t) / 10 + V((0, 1.12 - .22 * math.sin(math.pi * t), 0)) + o * .04) for t in (0, .25, .5, .75, 1)], .022, IRONC, ST, 4, False) for i in range(10)]
    car(s, -33, -52, 4.6, PLANK, stakes, .55); x, z, hx, hz = C['b'][0]; rnd = random.Random(2)
    s.box((x, .12, z), (2.3, .24, 3.1), ST, IRONC); g = [[V((x + u * (1.05 if j < 2 else .80 if j < 3 else .45), h + .08 * math.sin(u * 7 + v * 5) * (j > 1), z + v * (1.45 if j < 2 else 1.2 if j < 3 else .8))) for u, v in [(max(-1, min(1, 1.35 * math.cos(TAU * i / 20))), max(-1, min(1, 1.35 * math.sin(TAU * i / 20)))) for i in range(20)]] for j, h in enumerate((.24, .95, 1.35, 1.55))]
    for a, b in zip(g, g[1:]): [s.face([a[(i + 1) % 20], a[i], b[i], b[(i + 1) % 20]], LE, (.14, .17, .13)) for i in range(20)]
    s.face(g[-1][::-1], LE, (.14, .17, .13)); [s.box((x, .8, z + v), (2.2, .05, .06), LE, (.30, .16, .06)) for v in (-.8, .8)]; heap(s, x, z, .8, .16, 1.55)
    for x, z in ((-4.2, -34), (4.2, -34), (-4.2, -42.5), (4.2, -42.5), (-4.2, -51), (4.2, -51)): lamp(s, x, z, h=1.9, w=300)
    drift(s, (-4.6, -33), (-4.6, -52), .6, .25); drift(s, (4.6, -52), (4.6, -33), .6, .25); cool(-42, 700); gang(s, C['door'])
    # ---- Granny's platform
    s.group = 'f_3'; s.floor(-5.4, -76, 5.4, -55, IRON, (1.05, 1.02, 1)); s.group = 'w_3'
    def armour(a, b, sd): run(s, a, b, [(0, 1.15, IRON, (.55, .75, .62))]); a3, d, L, o, yaw = frame_of(a, b); [s.box(a3 + d * L * i / 8 + V((0, .6, 0)) + o * .06, (.18, 1.2, .16), BR, (.55, .33, .11), yaw) for i in range(9)]; [s.box(a3 + d * L * (i + .5) / 8 + V((0, .75, 0)) + o * .03, (.7, .16, .06), HE, (.9, .4, .1), yaw) for i in range(8)]
    car(s, -55, -76, 5.4, IRON, armour, 1.15)
    for x in (-1.8, 1.8): s.box((x, .010, -63.5), (.10, .02, 17), PLATE); [s.box((x, .014, -56 - i * 2.4), (.30, .022, .30), PLATE, (1, 1, 1), .785) for i in range(8)]
    for x in (-3.6, 0, 3.6): [s.box((x + e * .5, .012, -63.5), (.05, .016, 17), ST, (.30, .31, .34)) for e in (1, -1)]
    for x, z in ((-5, -56), (5, -56), (-5, -62), (5, -62), (-5, -68), (5, -68), (-5, -75), (5, -75)): lamp(s, x, z, h=2.3, w=420)
    s.box((0, .14, -73.4), (4.6, .28, 4.4), PLATE); # the engine, seen from behind: a furnace on the horizon of the car
    p = Part(); v, f = lib.tube([(0, 77.4, 2.2), (0, 77.6, 2.2), (0, 92, 2.2)], [1.9, 2.3, 2.3], 26); p.add(v, f, 'iron', lib.STEEL, 'x'); [p.add(*lib.tube([(0, y, 2.2), (0, y + .35, 2.2)], 2.38, 26), 'brass', lib.BRASS, 'x') for y in (78.4, 81, 84, 87)]; folk.disc(p, (0, 77.35, 2.2), (0, -1, 0), 1.5, .2, 'brassd', lib.BRASS, 'x', 26); folk.disc(p, (0, 77.12, 2.2), (0, -1, 0), 1.15, .06, 'amber', lib.HEAT, 'x', 24); [p.add(*lib.box((-1 + i * .4, 77.02, 2.2), (.09, .08, 2.3)), 'iron', lib.STEEL, 'x') for i in range(6)]; [p.add(*lib.tube([(sd * 1.0, 80 + q * 4, 4.2), (sd * 1.0, 80 + q * 4, 6.3), (sd * 1.0, 80 + q * 4, 6.7)], [.30, .34, .5], 12), 'iron', lib.STEEL, 'x') for sd in (1, -1) for q in (0, 1)]; s.part(p); s.box((0, -.42, -84), (5, .8, 15), ST, IRONC); s.light((0, 2.4, -76.2), (1, .42, .12), 260, .8, 3.0); s.light((0, 8, -65), (.50, .66, 1.0), 1000, 2.5, 0, 0); s.light((0, 5, -72), (1, .6, .3), 130, .5, 0)
    # ---- the forest: two tiles that chase each other, over ground that stays
    s.group = 'bg3'; y = -1.55; s.grid((-70, y, 40), (140, 0, 0), (0, 0, -170), 6, 7, SNOW, (.75, .82, 1.0)); [s.box((x, y + .10, -45), (.12, .16, 170), ST, (.5, .52, .56)) for x in (-1.3, 1.3)]
    for q in (0, 1):
        s.group = f'mv{q}'; z0 = 25 - q * 80
        for i in range(50): s.box((0, y + .03, z0 - i * 1.6), (3.6, .10, .5), WO, (.05, .03, .02))
        for sd in (1, -1):
            for i in range(17): rr = random.Random(i * 7 + (sd > 0) * 99); z = z0 - 2 - i * 4.6; x = sd * rr.uniform(10, 15); pine(s, x, z, rr.uniform(5.5, 9.5), y, 7, i); pine(s, sd * rr.uniform(17, 24), z + 2, rr.uniform(8, 12), y, 6, i + 40); i % 3 or pine(s, sd * rr.uniform(26, 38), z, rr.uniform(9, 14), y, 6, i + 80)
        for i in range(4): z = z0 - 8 - i * 20; s.box((-8.2, y + 3.1, z), (.16, 6.2, .16), WO, (.06, .035, .02)); s.box((-8.2, y + 5.7, z), (1.8, .12, .12), WO, (.06, .035, .02)); [s.lathe((-8.2 + e, y + 5.76, z), [(.06, 0), (.07, .1), (0, .16)], K + lib.GLASS, (.3, .6, .6), 6) for e in (-.7, .7)]
        s.spin = getattr(s, 'spin', []) + [[f'mv{q}', 0, 0, 0, 'slide', 21, 80]]
    return s
ENV = [(0, 2.0, -1), (0, 2.0, -21), (0, 2.4, -42), (0, 2.4, -65)]
SHOTS = [((0, 7.5, 9), (0, .6, -2)), ((0, 7.5, -9.5), (0, .6, -20)), ((0, 7.5, -31), (0, .6, -42)), ((0, 8.5, -52), (0, 1, -66))]
