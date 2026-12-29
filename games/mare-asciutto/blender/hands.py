"""What the player sees of herself: the rifle called l'Ago and Nives' two arms. Here +Y is forward, +X right, Z up; the origin is the wrist of the stock."""
from lib import *
from kit import *
V = Vector
def ago():
    p = Part(); T = lambda a, r, c, k, n=16: p.add(*tube([q[:3] for q in a], r, n), c, k, 'b')
    # stock: a skeleton of driftwood, oiled
    rows = [(-.335, -.052, .021, .066), (-.330, -.050, .024, .071), (-.24, -.036, .022, .056), (-.14, -.020, .020, .034), (-.05, -.008, .021, .026), (.02, -.006, .025, .029), (.10, -.010, .027, .030), (.13, -.010, .024, .027)]
    rg = [[V((math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) * w, y, z + math.sin(a) * h)) for a in [2 * math.pi * i / 18 for i in range(18)]] for y, z, w, h in rows]; v, f = loft(rg[::-1]); p.add(v, f, [tuple(x * (.82 + .3 * (.5 + .5 * math.sin(q.y * 70 + math.sin(q.z * 160) * 1.6))) for x in PAL['wood']) for q in v], WOOD, 'b')
    slab(p, (0, -.343, -.051), (.046, .018, .142), 'rubber', LEATHER, .007)
    for y in (-.085, -.072, -.059): T([(math.cos(a) * .0235, y + .002 * math.sin(a), -.011 + math.sin(a) * .0305) for a in [2 * math.pi * i / 16 for i in range(17)]], .0062, 'rope', ROPE, 6)
    # receiver, pump and bottle of air
    slab(p, (0, .115, .022), (.044, .235, .046), 'brassd', BRASS, .008); slab(p, (0, .115, .022), (.050, .150, .026), 'brass', BRASS, .006); T([(0, .235, .020), (0, .262, .020)], .026, 'brass', BRASS, 20)
    T([(0, .26, .020), (0, .60, .020), (0, 1.02, .020)], [.0150, .0135, .0118], 'gun', STEEL, 16)
    for y in (.36, .62, .90): T([(0, y, .020), (0, y + .016, .020)], .0195, 'brass', BRASS, 16)
    T([(0, 1.02, .020), (0, 1.03, .020), (0, 1.11, .020), (0, 1.118, .020)], [.014, .021, .021, .016], 'brassd', BRASS, 18); T([(0, 1.1175, .020), (0, 1.1185, .020)], .009, 'black', STEEL, 12)
    v, f = tube([(0, y, -.030) for y in (.150, .158, .175, .54, .565, .580)], [.012, .024, .0300, .0300, .022, .010], 20); p.add(v, f, 'copper', COPPER, 'b')
    for y in (.20, .52): T([(0, y, -.030), (0, y + .012, -.030)], .0325, 'iron', STEEL, 20); slab(p, (0, y + .006, .000), (.014, .012, .030), 'iron', STEEL, .002)
    for i in range(9): y = .285 + i * .0118; T([(math.cos(a) * .0325, y, -.030 + math.sin(a) * .0325) for a in [2 * math.pi * j / 16 for j in range(17)]], .0060, 'rope', ROPE, 6)
    path(p, [(-.022, .10, .010), (-.044, .12, -.008), (-.040, .16, -.030), (-.020, .165, -.030)], .0050, 'copper', COPPER, 8)
    # gauge on the left, where the eye finds it
    T([(-.026, .085, .030), (-.040, .080, .032)], .019, 'brass', BRASS, 18); T([(-.0395, .0802, .032), (-.0412, .0796, .0322)], .0158, 'chalk', PORCELAIN, 18); rod(p, (-.042, .080, .032), (-.0415, .0885, .040), .0012, 'orange', PAINT, 4)
    # the lens of the lighthouse
    z = .092; v, f = tube([(0, y, z) for y in (-.050, -.046, -.010, -.002, .030, .150, .175, .235, .262, .266)], [.0205, .0235, .0240, .0195, .0190, .0190, .0250, .0345, .0360, .0330], 24, cap=False); p.add(v, f, [('brassd' if .028 < q.y < .155 else 'brass') for q in v], BRASS, 'b')
    T([(0, .258, z), (0, .2595, z)], .0335, 'sea', GLASS, 24); T([(0, -.0465, z), (0, -.040, z)], .0215, 'black', LEATHER, 24); T([(0, -.0480, z), (0, -.0465, z)], .0150, (.05, .09, .10), GLASS, 24); v, f = tube([(0, y, z) for y in (-.0520, -.0512, -.0490, -.0455, -.0430)], [.0208, .0250, .0270, .0270, .0236], 24, cap=False); p.add(v, f, 'brassd', BRASS, 'b')
    for r in (.026, .017): T([(math.cos(a) * r, .2605, z + math.sin(a) * r) for a in [2 * math.pi * j / 20 for j in range(21)]], .0014, 'brass', BRASS, 5)
    for y in (.045, .130): slab(p, (0, y, .058), (.016, .020, .034), 'iron', STEEL, .003); T([(0, y - .009, z), (0, y + .009, z)], .0222, 'iron', STEEL, 20)
    T([(0, .088, z + .016), (0, .088, z + .034)], .0105, 'brass', BRASS, 14); T([(.016, .088, z), (.034, .088, z)], .0105, 'brass', BRASS, 14)
    path(p, [(0, .035, -.034), (0, .032, -.062), (0, .066, -.066), (0, .078, -.036)], .0032, 'brass', BRASS, 7); path(p, [(0, .058, -.034), (0, .053, -.052)], .0030, 'iron', STEEL, 6)
    path(p, [(-.016, -.30, -.10), (-.05, -.16, -.17), (-.045, .06, -.18), (-.012, .27, -.066)], .0045, 'leather', LEATHER, 6)
    return p
def leva():
    p = Part(); rod(p, (.020, 0, 0), (.052, 0, -.004), .0052, 'iron', STEEL, 8); v, f = ball((.060, 0, -.006), .0115, 12, 8); p.add(v, f, 'orange', PAINT, 'b'); return p
def dardo():
    p = Part(); v, f = tube([(0, -.030, 0), (0, .012, 0), (0, .034, 0)], [.0062, .0062, .0012], 10); p.add(v, f, 'salt', SALT, 'b'); v, f = tube([(0, -.034, 0), (0, -.028, 0)], .0070, 10); p.add(v, f, 'brass', BRASS, 'b'); return p
OIL = (.62, .36, .07)
def folds(q, n): return 0
def arm(wrist, elbow, palm, fingers, thumb, extra=()):
    """sleeve of oilskin, wool cuff, half glove, bare fingers"""
    p = Part(); w, e = V(wrist), V(elbow); d = (e - w).normalized(); L = (e - w).length; s, u, _ = frame(d)
    h = Soft(); h.cap('mano', w + d * .05, w, .025, .0265, (1, 1, 1))
    for a, b, r0, r1 in palm: h.cap('mano', V(a), V(b), r0, r1)
    for P in fingers + [thumb]:
        r = .0104 if P is not thumb else .0125
        for i in range(len(P) - 1): h.cap('mano' if i == 0 else 'dito', V(P[i]), V(P[i + 1]), r * (1 - .07 * i), r * (.95 - .07 * i))
    h.into(p, lambda q, b: ('leather', LEATHER) if b == 'mano' else ('skin', SKIN), voxel=.0030, tris=4200, smooth=3, soft=.006, split=True)
    for P in fingers + [thumb]:   # nails
        a, b = V(P[-2]), V(P[-1])
    v, f = tube([w + d * t for t in (.028, .034, .075, .082)], [.0285, .033, .034, .030], 18); p.add(v, f, [tuple(x * (.8 + .25 * (i % 2)) for x in PAL['navy']) for i in range(len(v))], CLOTH, 'b')
    rows = []; N = 26
    for i in range(23):
        t = i / 22; r = .043 + .022 * t ** .8; row = []
        for j in range(N):
            a = 2 * math.pi * j / N; k = 1 + .085 * math.sin(t * 34 + 1.7 * math.sin(a + t * 3)) * (.35 + .65 * math.cos(a - .8) ** 2) * min(1, t * 7) + .04 * math.sin(3 * a + t * 9); row.append(w + d * (.062 + (L - .062) * t) + (s * math.cos(a) + u * math.sin(a)) * r * k)
        rows.append(row)
    lip = [[w + d * .066 + (q - (w + d * .062)) * .86 for q in rows[0]]]; v, f = loft(lip + rows, True, False, True); p.add(v, f, [OIL if q > N * 2 else tuple(x * .55 for x in OIL) for q in range(len(v))], LEATHER, 'b')
    return p
def wrap(cx, cz, R, a0, a1, y, n=4, side=1, dy=0): return [V((cx + side * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1))) * R, y + dy * i / (n - 1), cz - math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))) * R)) for i in range(n)]
def sinistra():   # under the fore end: palm up, fingers over the far side, thumb on the near one
    c = (0, -.030); R_ = .046
    F = [wrap(*c, R_, 12, a, .300 + .0235 * i, 4, 1, .006) for i, a in enumerate((128, 138, 134, 118))]
    return arm((-.050, .300, -.118), (-.20, -.06, -.36), [((-.030, .315, -.094), (-.004, .300, -.086), .026, .020), ((-.030, .345, -.094), (-.002, .350, -.086), .026, .020), ((-.036, .325, -.100), (-.022, .37, -.090), .024, .017)], F, wrap(*c, .049, 38, 112, .330, 3, -1, .060))
def destra():   # on the wrist of the stock, one finger on the trigger
    c = (0, -.012); R_ = .037
    F = [wrap(*c, R_, 62, -40 - 6 * i, .012 - .0225 * i, 4, 1, .004) for i in range(3)]; F.append([V((.036, .020, -.018)), V((.034, .050, -.030)), V((.020, .064, -.044)), V((.004, .062, -.048))])
    return arm((.052, -.090, -.040), (.150, -.42, -.215), [((.044, -.062, -.030), (.036, .004, -.026), .025, .016), ((.040, -.060, -.014), (.034, -.012, -.010), .023, .016), ((.044, -.070, -.036), (.034, -.035, -.044), .022, .016)], F, [V((.034, -.052, .008)), V((.010, -.030, .030)), V((-.018, -.008, .024))])
PARTS = dict(ago=ago, leva=leva, dardo=dardo, sinistra=sinistra, destra=destra)
