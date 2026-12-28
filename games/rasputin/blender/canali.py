"""The frozen canals: a quay, a bridge, a market on the ice, and the basin where an icebreaker has learned to walk."""
from kit import *
SKY = (.030, .045, .090)
OCH, ROS, TEA, GRY = (1.05, .78, .42), (1.0, .58, .50), (.50, .80, .82), (.72, .76, .88)
def stall(s, x, z, hx, hz, c, seed):
    rnd = random.Random(seed); s.box((x, .42, z), (hx * 2, .84, hz * 2), PLANK, (.9, .85, .8)); s.box((x, .87, z), (hx * 2 + .16, .07, hz * 2 + .16), WO, (.14, .06, .03))
    for a in (-1, 1):
        for b in (-1, 1): s.box((x + a * (hx - .06), 1.25, z + b * (hz - .06)), (.09, 2.5, .09), WO, (.12, .055, .025))
    n = 8   # striped awning, sagging, with snow on its back
    for i in range(n):
        x0, x1 = x - hx - .25 + (2 * hx + .5) * i / n, x - hx - .25 + (2 * hx + .5) * (i + 1) / n; t = c if i % 2 else (.70, .66, .58); zf, zb = z + hz + .45, z - hz - .1; P = [(zb, 2.72), (z, 2.60), (zf, 2.18), (zf + .02, 1.94)]
        for (z0, y0), (z1, y1) in zip(P, P[1:]): q = [V((x0, y1, z1)), V((x1, y1, z1)), V((x1, y0, z0)), V((x0, y0, z0))]; s.face(q, CL, t); s.face(q[::-1], CL, tuple(e * .5 for e in t))
    s.grid((x - hx - .2, 2.66, z - .15), (2 * hx + .4, 0, 0), (0, .10, -hz + .1), 2, 1, SNOW)
    for i in range(7): u = x - hx + .25 + i * (2 * hx - .5) / 6; kind = (i + seed) % 4; v = z + rnd.uniform(-.35, .35); [lambda: barrel(s, u, v, .15, .34, .90), lambda: s.lathe((u, .90, v), [(.13, 0), (.17, .12), (.10, .25), (.05, .32), (.07, .36)], BR, BRC, 10), lambda: crate(s, u, .90, v, .32, .24, .32, rnd.random()), lambda: s.lathe((u, .90, v), [(.06, 0), (.15, .10), (.16, .18), (.08, .30), (0, .33)], CO, COC, 10)][kind]()
    cage(s, (x, 2.12, z + .2), WARM, 46, 1.1, .4)
def build(Z):
    s = Shell(); A, B, C, D = Z['zones']
    # ---- the quay: cobbles, palaces shut for the winter, a frozen canal on the left
    s.group = 'f_0'; s.floor(-9.6, -7.2, 9.6, 8, COBBLE, (.95, .95, 1.0)); s.group = 'w_0'; W = [(0, 1.3, ASHLAR, (.42, .40, .42)), (1.3, 8.6, ASHLAR, OCH)]
    facade(s, (A['x0'], A['z1']), (A['x0'], A['z0']), 8.6, ROS, 3, lit=.5); facade(s, (A['x1'], A['z0']), (A['x1'], A['z1']), 8.6, TEA, 4, lit=.5)
    for x0, x1, q in ((-9, -2.6, 5), (2.6, 9, 6)): facade(s, (x0, -7), (x1, -7), 8.6, OCH, q, lit=.6)
    s.grid((-2.6, 4.2, -7), (5.2, 0, 0), (0, 4.4, 0), 2, 1, ASHLAR, OCH); n = 12   # the arch
    for sd in (1, -1): s.box((sd * 2.45, 2.0, -6.9), (.5, 4.0, .6), ASHLAR, (.9, .85, .8)); s.box((sd * 2.45, 4.05, -6.88), (.7, .22, .75), ASHLAR, (1, .95, .9))
    s.box((0, 4.45, -6.88), (5.6, .6, .7), ASHLAR, (.95, .9, .85)); s.box((0, 4.82, -6.86), (5.9, .14, .85), SNOW); dial(s, (0, 6.4, -6.75), .95, zi=0, name='qa'); s.light((0, 6.2, -5.4), WARM, 40, .4)
    for x in (-6.2, 6.2): lamp(s, x, -3, w=230)
    for x, z in ((-3.6, 6.4), (3.6, 6.4)): lamp(s, x, z, w=150)
    drift(s, (-9, 7), (-9, -7), 1.0, .5); drift(s, (9, -7), (9, 7), 1.0, .5); drift(s, (-9, -7), (-2.8, -7), .9, .5); drift(s, (2.8, -7), (9, -7), .9, .5)
    x, z, hx, hz = A['b'][0]; crate(s, x - .55, 0, z, 1.25, 1.05, 1.5, .06); crate(s, x + .72, 0, z + .05, 1.0, .85, 1.4, -.05); crate(s, x - .45, 1.05, z, .9, .7, .9, .3); heap(s, x - .45, z, .55, .16, 1.75)
    x, z, hx, hz = A['b'][1]; [barrel(s, x + a, z + b, .42, 1.1) for a, b in ((-.42, -.42), (.45, -.35), (0, .45))]; heap(s, 5.0, 4.9, 1.1, .3); heap(s, -4.7, -5.6, 1.3, .4, seed=3); lane(s, A['door'], COBBLE, (.8, .8, .85), 4.2)
    s.light((0, 7, 0), (.45, .60, 1.0), 260, 2.5, 0, 0)
    # ---- the bridge
    s.group = 'f_1'; s.floor(-6.2, -27.2, 6.2, -9.8, COBBLE, (1.02, 1.0, 1.05)); s.group = 'w_1'
    for sd in (1, -1):
        a, b = ((-6, -10), (-6, -27)) if sd > 0 else ((6, -27), (6, -10)); rail(s, a, b); run(s, a[::-1] if False else b, a, [(-3.4, 0, ASHLAR, (.6, .6, .64))]); drift(s, a, b, .7, .24)
        for z in (-10.2, -18.5, -26.8): s.box((-sd * 6.05, .75, z), (.8, 1.5, .8), ASHLAR, (.8, .78, .8)); s.box((-sd * 6.05, 1.56, z), (.95, .14, .95), ASHLAR, (.95, .9, .88))
        p = Part(); v, f = lib.ball((0, 0, .42), (.30, .42, .34), 12, 8); p.add(v, f, 'copper', lib.COPPER, 'x'); v, f = lib.ball((0, -.34, .80), (.21, .23, .22), 12, 8); p.add(v, f, 'copper', lib.COPPER, 'x'); [p.add(*lib.box((e * .12, -.35, .12), (.13, .34, .20), bevel=.03), 'copper', lib.COPPER, 'x') for e in (1, -1)]; [folk.lock(p, [V((math.cos(t) * .17, -.24 + math.sin(t) * .02, .80 + math.sin(t) * .17)), V((math.cos(t) * .34, -.18, .80 + math.sin(t) * .32)), V((math.cos(t) * .40, -.02, .74 + math.sin(t) * .34))], .07, 'brass', 'x', 5, .7, k=lib.BRASS) for t in [TAU * i / 11 for i in range(11)]]; [p.add(*lib.ball((e * .075, -.54, .86), .032, 6, 5), 'tesla', lib.GLOW, 'x') for e in (1, -1)]; tin.key(p, 'x', (0, .40, .5), (0, 1, .2), 1.6)
        for z in (-10.2, -26.8): s.part(p, (-sd * 6.05, 1.62, z), 0 if z > -20 else 0, 1.0)
    for x, z, r in B['c']: lamp(s, x, z, w=210, h=3.2)
    s.light((0, 8, -18), (.45, .60, 1.0), 240, 2.5, 0, 0); s.light((-11, 1, -18), (.4, .6, 1.0), 120, 1.5, 0, 0); s.light((11, 1, -18), (.4, .6, 1.0), 120, 1.5, 0, 0)
    s.group = 'bg1'; s.floor(-19, -30, -6, 0, ICE_, y=-3.4); s.floor(6, -30, 19, 0, ICE_, y=-3.4); [run(s, a, b, [(-3.4, 0, ASHLAR, (.6, .6, .66))]) for a, b in (((-19, -30), (-2.6, -30)), ((2.6, -30), (19, -30)))]; [s.box((sd * 14.6, 3.0, -34.2), (9.2, 6.4, 8), ASHLAR, (.42, .40, .44)) for sd in (1, -1)]; [s.box((sd * 14.6, 6.25, -34.2), (9.5, .2, 8.3), SNOW) for sd in (1, -1)]; facade(s, (-19, -4), (-19, -30), 9.5, GRY, 11, -3.4, .4, 3.2, 3.4, dark=.8); facade(s, (19, -30), (19, -4), 9.5, OCH, 12, -3.4, .4, 3.2, 3.4, dark=.8); barge(s, (-12.2, -3.8, -17), .35, 10); barge(s, (12.6, -3.8, -22), -.25, 9, (.05, .10, .13)); drift(s, (-19, -4), (-19, -30), 1.6, .1)
    s.group = 'w_1'; lane(s, B['door'], COBBLE, (.95, .95, 1), 0)
    for sd in (1, -1): rail(s, (-2.5, -27.2), (-2.5, -30.6)) if sd > 0 else rail(s, (2.5, -30.6), (2.5, -27.2)); a = (-6, -27.1) if sd > 0 else (2.6, -27.1); rail(s, a, (a[0] + 3.4, a[1]))
    # ---- the market on the ice
    s.group = 'f_2'; s.floor(-10.4, -46.4, 10.4, -29.8, ICE_, (1, 1, 1)); s.group = 'w_2'; H = 7.4
    facade(s, (-10, -30), (-10, -46), H, OCH, 21, lit=.55); facade(s, (10, -46), (10, -30), H, ROS, 22, lit=.55); facade(s, (-10, -46), (-2.6, -46), H, GRY, 23, lit=.5); facade(s, (2.6, -46), (10, -46), H, TEA, 24, lit=.5)
    s.grid((-2.6, 3.9, -46), (5.2, 0, 0), (0, H - 3.9, 0), 2, 1, ASHLAR, (.8, .78, .8)); s.box((0, 4.1, -45.9), (5.8, .5, .6), ASHLAR, (1, .95, .9)); s.box((0, 4.4, -45.9), (6, .12, .7), SNOW); [s.box((sd * 2.45, 1.95, -45.9), (.5, 3.9, .6), ASHLAR, (.95, .9, .86)) for sd in (1, -1)]
    for i, (x, z, hx, hz) in enumerate(C['b']): stall(s, x, z, hx, hz, [(.42, .03, .04), (.04, .20, .22), (.30, .14, .03), (.16, .03, .20)][i], i * 3 + 1)
    for q, (za, zb, y0) in enumerate(((-33.5, -34.6, 4.3), (-39.2, -38.6, 4.2), (-43.4, -44.0, 4.4))):   # strings of lanterns across
        pts = [V((x, y0 + (x / 10) ** 2 * 1.1, za + (zb - za) * (x + 10) / 20)) for x in range(-10, 11, 2)]; pipe(s, [tuple(p) for p in pts], .018, IRONC, ST, 4, False)
        for i, p in enumerate(pts[1:-1]): e = Part(); v, f = lib.ball((0, 0, -.18), (.13, .13, .17), 9, 7); c = [(1, .55, .22), (1, .30, .16), (.55, .75, 1.0)][(i + q) % 3]; e.add(v, f, c, lib.GLOW, 'x'); s.part(e, p); i % 2 == q % 2 and s.light(p - V((0, .4, 0)), c, 34, .15, .7)
    for a, b in (((-10, -30), (-10, -46)), ((10, -46), (10, -30)), ((-10, -46), (-2.8, -46)), ((2.8, -46), (10, -46))): drift(s, a, b, 1.1, .5)
    for x, z, r in ((-8.6, -33, 1.2), (8.7, -38.6, 1.1), (-8.7, -44.6, 1.3)): heap(s, x, z, r, .35)
    s.light((0, 7, -38), (.45, .60, 1.0), 240, 2.5, 0, 0); lane(s, C['door'], ICE_, (1, 1, 1), 3.9)
    # ---- the basin
    cx, cz = 0, -61.5; s.group = 'f_3'; ringf(s, cx, cz, 0, 5, ICE_); ringf(s, cx, cz, 5, 13.2, ICE_);
    for i in range(13):   # wind-blown snow lying on the ice
        rr = random.Random(i + 70); a = rr.uniform(0, TAU); r = rr.uniform(4, 11.5); q = rr.uniform(.7, 1.9); n = 11; o = [rr.uniform(.7, 1.15) for _ in range(n)]; s.face([V((cx + math.sin(a) * r + math.sin(TAU * j / n) * q * o[j], .006, cz + math.cos(a) * r + math.cos(TAU * j / n) * q * .7 * o[j])) for j in range(n)], SNOW, (.72, .80, .95))
    s.group = 'w_3'; rnd = random.Random(44)
    for i in range(64):   # a broken rim of ice and snow
        a = TAU * i / 64 + rnd.uniform(-.03, .03)
        if abs(math.sin(a) * 13) < 2.6 and math.cos(a) > 0: continue
        R = 12.8 + rnd.uniform(0, 1.0); h = rnd.uniform(.35, 1.0) * (1 if math.cos(a) < .4 else .5); s.box((cx + math.sin(a) * R, h * .35, cz + math.cos(a) * R), (rnd.uniform(.8, 1.7), h, rnd.uniform(.5, 1.0)), ICE_ if i % 3 else SNOW, (1.1, 1.15, 1.2), a + rnd.uniform(-.5, .5))
    for i in range(20): a = TAU * i / 20 + .1; (abs(math.sin(a) * 14.4) > 4.6 or math.cos(a) < 0) and heap(s, cx + math.sin(a) * 14.4, cz + math.cos(a) * 14.4, 1.6, .5, seed=i)
    for a in (55, 100, 145, 215, 260, 305): r = math.radians(a); lamp(s, cx + math.sin(r) * 13.4, cz + math.cos(r) * 13.4, h=3.6, w=420)
    s.group = 'bg3'; s.floor(-46, -100, 46, -40, ICE_, (.8, .85, .95), y=-.06); barge(s, (-15.5, -.5, -73), .9, 14); barge(s, (17, -.5, -70), -.7, 12, (.05, .10, .13)); barge(s, (2, -.5, -83), 1.5, 16, (.10, .10, .12)); skyline(s, 0, -61, 34, math.radians(75), math.radians(285), 40)
    for x, z, h in ((-19, -80, 10), (15, -82, 12)): # cranes with a lamp on the hook
        for a in (-1, 1): s.box((x + a * .7, h / 2, z), (.22, h, .22), ST, IRONC); [s.box((x, 1 + i * 1.6, z), (1.5, .10, .12), ST, IRONC) for i in range(int(h / 1.6))]
        s.box((x + 3 * (1 if x < 0 else -1), h, z), (9, .35, .5), ST, IRONC); xx = x + 6.6 * (1 if x < 0 else -1); s.box((xx, h - 2, z), (.05, 4, .05), ST, IRONC); cage(s, (xx, h - 4.2, z), WARM, 160, 3, .3)
    s.group = 'w_3'; s.light((0, 13, -58), (.50, .66, 1.0), 1900, 3, 0, 0); s.light((0, 9, -72), (.42, .60, 1.0), 420, 3, 0, 0)
    return s
ENV = [(0, 2.2, 0), (0, 2.2, -18.5), (0, 2.2, -38), (0, 2.6, -61.5)]
SHOTS = [((0, 7.5, 9.6), (0, 1, -2.5)), ((0, 7.5, -9), (0, 1, -21)), ((0, 7.5, -28), (0, 1, -41)), ((0, 8.5, -45), (0, 1, -62))]
