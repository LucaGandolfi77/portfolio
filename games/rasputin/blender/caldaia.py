"""Under the palace: a cellar, the workshop where the tsar is repaired, the pipes, and the throne that boils."""
from kit import *
SKY = (.010, .012, .020)
BR_ = (.95, .85, .85); BW = lambda H: [(0, 1.0, ASHLAR, (.45, .42, .46)), (1.0, H, BRICK, BR_)]
def arch(s, c, yaw, w, h, dep=.35, k=ASHLAR, t=(.62, .58, .60)):
    """a brick arch standing out of a wall"""
    R = Matrix.Rotation(yaw, 3, 'Y'); c = V(c); r = w / 2; ys = h - r; n = 10
    for sd in (1, -1): s.box(c + R @ V((sd * r, ys / 2, dep / 2)), (.42, ys, dep), k, t, yaw)
    for i in range(n): a = math.pi * (i + .5) / n; p = Part(); v, f = lib.box((math.cos(a) * r, -dep / 2, math.sin(a) * r + ys), (.44, dep, math.pi * (r + .22) / n * 1.04), rot=Matrix.Rotation(-a, 3, 'Y')); p.add(v, f, t, 0, 'x'); m = len(s.k); s.part(p, c, yaw); s.k[m:] = [k] * (len(s.k) - m)
def tank(s, x, z, r, H, y=0.0, t=COC, k=CO, eye=True):
    s.lathe((x, y, z), [(r * .9, 0), (r, .1), (r, H - r * .5), (r * .85, H - r * .22), (r * .5, H - .04), (0, H)], k, t, 22); [s.lathe((x, y, z), [(r + .01, h), (r + .06, h + .02), (r + .06, h + .12), (r + .01, h + .14)], BR, BRC, 22) for h in (.25, H * .45, H - r * .62)]
    if eye: p = Part(); folk.disc(p, (0, -r - .0, H * .28), (0, -1, 0), .30, .10, 'brass', lib.BRASS, 'x', 18); folk.disc(p, (0, -r - .09, H * .28), (0, -1, 0), .22, .03, 'amber', lib.HEAT, 'x', 16); folk.disc(p, (0, -r - .0, H * .62), (0, -1, 0), .20, .08, 'brass', lib.BRASS, 'x', 18); folk.disc(p, (0, -r - .07, H * .62), (0, -1, 0), .16, .02, 'cream', lib.GLOW, 'x', 16); s.part(p, (x, y, z))
def build(Z):
    s = Shell(); A, B, C, D = Z['zones']; WL = lambda z, x0, x1, H: (run(s, (x0, z[1]), (x0, z[0]), BW(H)), run(s, (x1, z[0]), (x1, z[1]), BW(H)))
    # ---- the cellar
    s.group = 'f_0'; s.floor(-9, -7, 9, 7, COBBLE, (.85, .80, .82)); s.group = 'w_0'; H = 5.2; w1, w2 = WL((-7, 7), -9, 9, H); gate(s, -9, 9, -7, H, 3.6, 3.7, BW(H))
    for a3, d, L, o, yaw in (w1, w2):
        for i in range(3):
            c = a3 + d * L * (i + .5) / 3; arch(s, c, yaw, 3.4, 3.6); sconce(s, c + d * L / 6 + V((0, 2.3, 0)) + o * .3, yaw, w=190) if i < 2 else None
            for q in (-.8, .8): p = Part(); v, f = lib.tube([(0, .1, 0), (0, -.35, 0), (0, -.8, 0)], [.52, .62, .54], 14); p.add(v, f, (.20, .10, .05), lib.WOOD, 'x'); [p.add(*lib.tube([(0, y, 0), (0, y - .06, 0)], .61, 14), 'iron', lib.STEEL, 'x') for y in (-.12, -.55)]; v, f = lib.tube([(0, -.8, -.25), (0, -.95, -.25), (0, -.95, -.34)], .03, 6); p.add(v, f, 'brass', lib.BRASS, 'x'); s.part(p, c + d * q + V((0, .72, 0)), yaw); s.box(c + d * q + o * .35 + V((0, .1, 0)), (1.0, .2, .8), WO, (.10, .05, .025), yaw)
    for sd in (1, -1): arch(s, (sd * 5.4, 0, -7), 0, 3.6, 3.6); crate(s, sd * 5.0, 0, -6.2, .9, .8, .8, .1 * sd); barrel(s, sd * 6.1, -6.3, .36, 1.0)
    for x, z, r in A['c']: s.lathe((x, 0, z), [(r * 1.05, 0), (r * 1.05, .3), (r * .82, .4), (r * .82, 3.4), (r * 1.1, 3.9), (r * 1.5, 4.6), (r * 1.7, 5.2)], BRICK, BR_, 14); s.lathe((x, 0, z), [(r * .86, 3.2), (r * .95, 3.25), (r * .95, 3.4), (r * .86, 3.45)], ST, IRONC, 14)
    for sd in (1, -1): pipe(s, [(sd * 8.4, 4.5, 7), (sd * 8.4, 4.5, -6.8)], .20, COC, CO); pipe(s, [(sd * 8.5, 4.0, 7), (sd * 8.5, 4.0, -6.8)], .11, BRC, BR)
    for x, z in ((-6, -2.6), (6, -2.6), (-6, 3.2), (6, 3.2)): cage(s, (x * .82, 2.5, z + .2), WARM, 150, 1.3, .8)
    s.light((0, 5, 0), (1, .7, .42), 420, 1.5, 0); lane(s, A['door'], COBBLE, (.8, .75, .78), 3.7, BRICK, BR_)
    # ---- the workshop
    s.group = 'f_1'; s.floor(-10, -26, 10, -10, PLANK, (.95, .9, .88)); s.group = 'w_1'; H = 5.4; w1, w2 = WL((-26, -10), -10, 10, H); gate(s, -10, 10, -26, H, 3.6, 3.7, BW(H))
    heads = Part(); tin.mask(heads, True, True, 'occult'); torso_ = Part(); v, f = lib.loft([lib.ring((0, 0, z), r * 1.12, r * .88, 18) for z, r in ((0, .15), (.04, .215), (.16, .262), (.30, .268), (.40, .215), (.45, .12))]); torso_.add(v, f, 'white', lib.PORCELAIN, 'x'); folk.disc(torso_, (0, -.215, .22), (0, -1, 0), .112, .04, 'gold', lib.BRASS, 'x', 18); folk.disc(torso_, (0, -.25, .22), (0, -1, 0), .09, .01, 'black', lib.STEEL, 'x', 16)
    for q in heads.v: q.z -= 1.60
    for a3, d, L, o, yaw in (w1, w2):
        for i in range(4):
            c = a3 + d * L * (i + .5) / 4; s.box(c + o * .28 + V((0, 1.62, 0)), (3.2, .07, .5), WO, (.16, .08, .04), yaw); s.box(c + o * .28 + V((0, 2.42, 0)), (3.2, .07, .5), WO, (.16, .08, .04), yaw)
            for q in range(5): e = c + o * .30 + d * (-1.25 + q * .62); s.part(heads, e + V((0, 1.67, 0)), yaw + (q * 37 % 7 - 3) * .1, 1.5) if (q + i) % 2 else wheel(s, tuple(e + V((0, 1.98, 0))), .26, .08, 12, lib.BRASS, 'brass', yaw, spokes=3); s.part(torso_, e + V((0, 2.46, 0)), yaw, 1.05) if q % 2 else crate(s, *(e + V((0, 2.46, 0))), .42, .36, .36, yaw)
            s.box(c + o * .35 + V((0, .45, 0)), (3.4, .9, .7), WO, (.14, .065, .03), yaw); i < 3 and sconce(s, c + d * L / 8 + V((0, 3.1, 0)) + o * .1, yaw, w=150)
    for n, (x, z, hx, hz) in enumerate(B['b']):   # two operating tables: spare majesties
        s.box((x, .42, z), (hx * 2 - .2, .84, hz * 2 - .2), ST, IRONC); s.box((x, .88, z), (hx * 2, .08, hz * 2), PLATE); p = Part(); (tin.guardia if n else tin.contessa)(p)
        q = Part(); q.v = [V((e.x, e.z - 1.0, -e.y)) for e in p.v]; q.f, q.c, q.k = p.f, p.c, p.k; s.part(q, (x, 1.08, z), 0, 1.25 if n else 1.1); s.light((x, 3.2, z), (.75, .88, 1.0), 130, .3, 0); s.lathe((x, 3.3, z), [(.55, 0), (.20, .28), (.05, .34), (.04, 1.6)], BR, BRC, 18); s.lathe((x, 3.31, z), [(0, 0.0), (.42, .0)][::-1], GL, (.8, .92, 1.0), 16) if False else None; e = Part(); v, f = lib.ball((0, 0, 0), .16, 10, 8); e.add(v, f, (.75, .9, 1), lib.GLOW, 'x'); s.part(e, (x, 3.3, z)); s.glow.append([x, 3.25, z, .7, .85, 1, 1.6])
    for x in (-8, 8): tank(s, x, -24.6, .8, 3.2)
    for sd in (1, -1): cage(s, (sd * 3.2, 3.0, -25.2), WARM, 150, 1.4, .9)
    s.light((0, 5, -14), (1, .72, .44), 380, 1.5, 0); s.light((0, 5, -21.5), (1, .72, .44), 320, 1.5, 0); lane(s, B['door'], IRON, (1, 1, 1), 3.7, BRICK, BR_)
    # ---- the pipes
    s.group = 'f_2'; s.floor(-9, -45, 9, -29, IRON, (1.15, 1.05, 1.0)); s.group = 'w_2'; H = 5.6; w1, w2 = WL((-45, -29), -9, 9, H); gate(s, -9, 9, -45, H, 3.6, 3.7, BW(H), ST, (.16, .16, .18))
    for sd in (1, -1):
        for i, (y, r, k, t) in enumerate(((.5, .32, CO, COC), (1.3, .24, BR, BRC), (2.0, .30, ST, (.25, .26, .29)), (2.8, .22, CO, COC), (3.5, .34, BR, (.55, .33, .11)))): zz = -30 - i * 1.3; pipe(s, [(sd * (8.55 - i % 2 * .15), y, -29.2), (sd * (8.55 - i % 2 * .15), y, zz - 8), (sd * (8.55 - i % 2 * .15), H - .1, zz - 8)], r, t, k)
        for z in (-31.4, -43.2): x = sd * 8.0; s.box((x, .06, z), (1.5, .12, 1.5), HE, (1, .45, .1)); [s.box((x - .6 + q * .24, .13, z), (.08, .06, 1.5), ST, IRONC) for q in range(6)]; s.light((x, .7, z), (1, .35, .08), 70, .4, 1.4)
        tank(s, sd * 6.0, -44.0, .85, 3.4); pipe(s, [(sd * 6, 3.2, -44), (sd * 6, 4.4, -44), (sd * 3, 4.4, -44), (sd * 3, H, -44)], .15, BRC, BR)
    for x, z, r in C['c']: tank(s, x, z, r, 3.3); pipe(s, [(x, 3.1, z), (x, H + 1.5, z)], .24, BRC, BR); s.light((x, 1.0, z + r + .6), (1, .42, .12), 60, .2, 1.0)
    for x in (-1.9, 1.9): s.box((x, .010, -37), (.24, .02, 15.6), HE, (1, .45, .1)); [s.box((x, .02, -29.6 - i * .5), (.34, .03, .05), ST, IRONC) for i in range(30)]
    for sd in (1, -1): cage(s, (sd * 2.7, 3.1, -44.3), WARM, 150, 1.4, .9)
    s.light((0, 5, -37), (1, .6, .32), 620, 1.5, 0); lane(s, C['door'], IRON, (1, 1, 1), 3.7, BRICK, BR_)
    # ---- the throne
    cx, cz = 0, -61.5; s.group = 'f_3'; ringf(s, cx, cz, 0, 2.6, DARK); ringf(s, cx, cz, 2.6, 2.85, PLATE); ringf(s, cx, cz, 2.85, 7.4, MARBLE, (.85, .72, .72)); ringf(s, cx, cz, 7.4, 7.7, PLATE); ringf(s, cx, cz, 7.7, 10.9, DARK); ringf(s, cx, cz, 10.9, 11.15, PLATE); ringf(s, cx, cz, 11.15, 13.4, IRON)
    for i in range(16): a = TAU * i / 16; s.box((cx + math.sin(a) * 5.1, .004, cz + math.cos(a) * 5.1), (.14, .012, 4.3), PLATE, (1, 1, 1), a); s.box((cx + math.sin(a + .196) * 9.3, .004, cz + math.cos(a + .196) * 9.3), (.9, .012, .9), PLATE, (1, 1, 1), a + .98); s.box((cx + math.sin(a + .196) * 9.3, .007, cz + math.cos(a + .196) * 9.3), (.7, .012, .7), DARK, (1, 1, 1), a + .98)
    s.group = 'w_3'; H = 8.0
    def wall(i, p, q, m, yaw, o):
        run(s, p, q, [(0, 1.2, DARK, (1.3, 1.2, 1.3)), (1.2, H, DAMASK if i % 2 else BRICK, (1, 1, 1) if i % 2 else BR_)]); s.profile(p, q, [(0, 1.15), (.08, 1.18), (.08, 1.28), (0, 1.32)], GILT); s.profile(p, q, [(0, H - .6), (.12, H - .5), (.3, H - .15), (.36, H), (0, H + .001)], GILT); pilaster(s, V((p[0], 0, p[1])), yaw, H, .6, .28, DARK, )
        if i % 2 == 0 and i not in (6,): c = m + o * .75; tank(s, c.x, c.z, .62, 3.6, 0, COC, CO, False); p_ = Part(); folk.disc(p_, (0, -.62, 1.5), (0, -1, 0), .34, .10, 'brass', lib.BRASS, 'x', 18); folk.disc(p_, (0, -.71, 1.5), (0, -1, 0), .26, .03, 'occult', lib.OCCULT, 'x', 16); s.part(p_, c, yaw); pipe(s, [(c.x, 3.4, c.z), (c.x, H - .3, c.z)], .16, BRC, BR); s.light(c + o * 1.0 + V((0, 1.5, 0)), VIO, 70, .2, 1.3)
        elif i % 2: sconce(s, m + V((0, 2.8, 0)) + o * .05, yaw, w=110, k=1.2); s.box(m + o * .04 + V((0, 4.7, 0)), (1.7, 2.6, .06), VE, (.10, .02, .14), yaw); s.box(m + o * .06 + V((0, 6.0, 0)), (1.9, .12, .12), GILT, (1, 1, 1), yaw); wheel(s, tuple(m + o * .10 + V((0, 4.8, 0))), .5, .06, 14, lib.BRASS, 'brass', yaw)
    roundwall(s, cx, cz, 12.9, 13, wall); z = -72.4   # steps, a throne, an organ of flues, a furnace with a violet fire
    for i, (w, h, d) in enumerate(((7, .22, 3.4), (5.8, .44, 2.8), (4.6, .66, 2.2))): s.box((0, h / 2, z), (w, h, d), DARK, (1.1, 1.1, 1.2)); s.box((0, h - .02, z), (w + .06, .05, d + .06), GILT)
    s.box((0, 1.10, z), (1.5, .3, 1.1), VE, col('velvet')); s.box((0, .85, z), (1.7, .4, 1.2), GILT); s.box((0, 2.5, z - .55), (1.7, 3.2, .22), GILT); s.box((0, 2.4, z - .42), (1.35, 2.5, .08), VE, col('velvet')); [s.box((sd * .82, 1.45, z), (.2, .5, 1.2), GILT) for sd in (1, -1)]; wheel(s, (0, 4.35, z - .5), .85, .18, 18, lib.BRASS, 'gold'); p = Part(); v, f = lib.ball((0, 0, 0), .30, 14, 10); p.add(v, f, 'occult', lib.OCCULT, 'x'); s.part(p, (0, 4.35, z - .30)); s.light((0, 4.3, z + .8), VIO, 260, .5, 3.2)
    for i in range(13): x = (i - 6) * .62; h = 7.4 - abs(i - 6) * .52; s.lathe((x, 0, z - 1.25), [(.26, .5), (.26, h), (.34, h + .02), (.34, h + .28), (.22, h + .30)], (BR, CO)[i % 2], (BRC, COC)[i % 2], 12); s.box((x, 1.5, z - .98), (.20, .34, .04), HE, (.9, .5, .2))
    s.box((0, .5, z - 1.2), (8.6, 1.0, 1.2), ST, IRONC); [tank(s, sd * 5.6, -71.3, .95, 4.2) for sd in (1, -1)]; [s.light((sd * 5.6, 1.4, -69.8), (1, .42, .12), 90, .3, 1.4) for sd in (1, -1)]
    chandelier(s, (-5.6, 6.6, -63.5), 1.4, w=360); chandelier(s, (5.6, 6.6, -63.5), 1.4, w=360); s.light((0, 7.5, -60), (1, .62, .38), 420, 1.8, 0); s.light((0, 3.2, -67.5), VIO, 150, 1, 0)
    return s
ENV = [(0, 2.2, 0), (0, 2.2, -16), (0, 2.6, -34.5), (0, 2.6, -61.5)]
SHOTS = [((0, 7.5, 9.6), (0, 1, -2.5)), ((0, 7.5, -8.5), (0, 1, -19)), ((0, 7.5, -27.5), (0, 1, -38)), ((0, 9, -45), (0, 1.4, -63))]
