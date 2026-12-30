"""What the player sees of herself: the rifle called l'Ago and Nives' two arms. Here +Y is forward, +X right, Z up; the origin is the wrist of the stock."""
from lib import *
from kit import *
import lib as _l
from mathutils import noise as mn
V = Vector
def ago():
    p = Part(); T = lambda a, r, c, k, n=16: p.add(*tube([q[:3] for q in a], r, n), c, k, 'b')
    # stock: a skeleton of driftwood, oiled
    rows = [(-.335, -.052, .021, .066), (-.330, -.050, .024, .071), (-.24, -.036, .022, .056), (-.14, -.020, .020, .034), (-.05, -.008, .021, .026), (.02, -.006, .025, .029), (.10, -.010, .027, .030), (.13, -.010, .024, .027)]
    rg = [[V((math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) * w, y, z + math.sin(a) * h)) for a in [2 * math.pi * i / 18 for i in range(18)]] for y, z, w, h in rows]; v, f = loft(rg[::-1]); p.add(v, f, [tuple(x * (.82 + .3 * (.5 + .5 * math.sin(q.y * 70 + math.sin(q.z * 160) * 1.6))) for x in PAL['wood']) for q in v], WOOD, 'b')
    slab(p, (0, -.343, -.051), (.046, .018, .142), 'rubber', LEATHER, .007)
    for y in (-.085, -.072, -.059): cord(p, [(math.cos(a) * .0235, y + .002 * math.sin(a), -.011 + math.sin(a) * .0305) for a in [2 * math.pi * i / 16 for i in range(17)]], .0062)
    # receiver, pump and bottle of air
    slab(p, (0, .115, .022), (.044, .235, .046), 'brassd', BRASS, .008); slab(p, (0, .115, .022), (.050, .150, .026), 'brass', BRASS, .006); T([(0, .235, .020), (0, .262, .020)], .026, 'brass', BRASS, 20)
    T([(0, .26, .020), (0, .60, .020), (0, 1.02, .020)], [.0150, .0135, .0118], 'gun', STEEL, 16)
    for y in (.36, .62, .90): T([(0, y, .020), (0, y + .016, .020)], .0195, 'brass', BRASS, 16)
    T([(0, 1.02, .020), (0, 1.03, .020), (0, 1.11, .020), (0, 1.118, .020)], [.014, .021, .021, .016], 'brassd', BRASS, 18); T([(0, 1.1175, .020), (0, 1.1185, .020)], .009, 'black', STEEL, 12)
    v, f = tube([(0, y, -.030) for y in (.150, .158, .175, .54, .565, .580)], [.012, .024, .0300, .0300, .022, .010], 20); p.add(v, f, 'copper', COPPER, 'b')
    for y in (.20, .52): T([(0, y, -.030), (0, y + .012, -.030)], .0325, 'iron', STEEL, 20); slab(p, (0, y + .006, .000), (.014, .012, .030), 'iron', STEEL, .002)
    for i in range(9): y = .285 + i * .0118; cord(p, [(math.cos(a) * .0325, y, -.030 + math.sin(a) * .0325) for a in [2 * math.pi * j / 16 for j in range(17)]], .0060)
    path(p, [(-.022, .10, .010), (-.044, .12, -.008), (-.040, .16, -.030), (-.020, .165, -.030)], .0050, 'copper', COPPER, 8)
    # gauge on the left, where the eye finds it
    T([(-.026, .085, .030), (-.040, .080, .032)], .019, 'brass', BRASS, 18); T([(-.0395, .0802, .032), (-.0412, .0796, .0322)], .0158, 'chalk', PORCELAIN, 18); rod(p, (-.0419, .0793, .0322), (-.0405, .0885, .0390), .0011, 'orange', PAINT, 5)
    # the lens of the lighthouse
    z = .092; v, f = tube([(0, y, z) for y in (-.050, -.046, -.010, -.002, .030, .150, .175, .235, .262, .266)], [.0205, .0235, .0240, .0195, .0190, .0190, .0250, .0345, .0360, .0330], 24, cap=False); p.add(v, f, [('brassd' if .028 < q.y < .155 else 'brass') for q in v], BRASS, 'b')
    T([(0, .258, z), (0, .2595, z)], .0335, 'sea', GLASS, 24); T([(0, -.0465, z), (0, -.040, z)], .0215, 'black', LEATHER, 24); T([(0, -.0480, z), (0, -.0465, z)], .0150, (.05, .09, .10), GLASS, 24); v, f = tube([(0, y, z) for y in (-.0520, -.0512, -.0490, -.0455, -.0430)], [.0208, .0250, .0270, .0270, .0236], 24, cap=False); p.add(v, f, 'brassd', BRASS, 'b')
    for r in (.026, .017): T([(math.cos(a) * r, .2605, z + math.sin(a) * r) for a in [2 * math.pi * j / 20 for j in range(21)]], .0014, 'brass', BRASS, 5)
    for y in (.045, .130): slab(p, (0, y, .058), (.016, .020, .034), 'iron', STEEL, .003); T([(0, y - .009, z), (0, y + .009, z)], .0222, 'iron', STEEL, 20)
    for a, b, d in (((0, .088, z + .016), (0, .088, z + .036), V((0, 0, 1))), ((.016, .088, z), (.036, .088, z), V((1, 0, 0)))):
        a, b = V(a), V(b); T([a, a + d * .007], .0125, 'brassd', BRASS, 16); knurl(p, a + d * .007, b, .0112, 'brass', BRASS); T([b, b + d * .0012], .0088, 'brassd', BRASS, 16); screw(p, b + d * .0010, d, .0036)
        s, u, _ = frame(d)
        for i in range(24): q = 2 * math.pi * i / 24; relief(p, [a + d * h + (s * math.cos(q) + u * math.sin(q)) * .0126 for h in (.0045 if i % 4 else .0025, .0068)], .00045, 'black', PAINT)
    # focus ring with ribs, a dust cap thrown open, scale lines
    knurl(p, (0, .012, z), (0, .027, z), .0216, 'black', LEATHER, 30, 24, .06); knurl(p, (0, .238, z), (0, .250, z), .0372, 'brassd', BRASS, 44, 24, .04)
    gc = V((-.0414, .0795, .03222)); gd = V((-.014, -.005, .002)).normalized(); gs, gu, _ = frame(gd)   # the dial of the gauge
    for i in range(13): a = math.radians(-120 + 20 * i); q = gs * math.cos(a) + gu * math.sin(a); relief(p, [gc + q * .0138, gc + q * (.0100 if i % 3 == 0 else .0118)], .00050 if i % 3 == 0 else .0003, 'black' if i < 10 else 'red', PAINT)
    # side plates: waves engraved around two screws, and a hand-cut number
    for s in (1, -1):
        X = s * .0252
        for y in (.050, .180): screw(p, (X, y, .022), (s, 0, 0), .0042, turn=.3 + y * 9)
        for h in (.0125, .0315): relief(p, [(X, .044 + .142 * i / 20, h) for i in range(21)], .0006, 'brassd', BRASS)
        for i in range(5):
            y0 = .066 + i * .0215; relief(p, [(X, y0 + math.cos(a) * r_ * s * -1, .0215 + math.sin(a) * r_) for a, r_ in [(t * .45, .0078 * (1 - t / 17)) for t in range(16)]], .0008, 'brassd', BRASS); relief(p, [(X, y0 - .008 + .021 * t / 6, .0150 + .0020 * math.sin(t / 6 * math.pi)) for t in range(7)], .0006, 'brassd', BRASS)
        for y in (.045, .130): screw(p, (s * .008, y, .054), (s, 0, 0), .0032, 'steel', STEEL, 1.1)
        for y in (.20, .52): screw(p, (s * .0070, y + .006, .004), (s, 0, 0), .0030)
        for y in (-.31, -.27): screw(p, (s * .0215, y, -.040), (s, 0, 0), .0045, 'brass', BRASS, .8)
        # a fish carved in the stock
        relief(p, [(s * (.0222 if i < 40 else .0222), -.205 + math.sin(a) * .034, -.030 + math.sin(2 * a) * .0105) for i, a in enumerate([2 * math.pi * i / 40 for i in range(41)])], .0011, 'woodd', WOOD)
    # three darts of salt on a leather loop, ready to hand; a hooded foresight; the ring of the sling
    slab(p, (-.0275, .175, .0225), (.004, .058, .024), 'leather', LEATHER, .0015)
    for i in range(3):
        y = .156 + i * .019; v, f = tube([(-.0355, y, z_) for z_ in (.000, .006, .040, .050, .058)], [.0052, .0058, .0058, .0040, .0010], 9); p.add(v, f, 'salt', SALT, 'b'); T([(-.0355, y, -.003), (-.0355, y, .005)], .0066, 'brass', BRASS, 10); T([(-.0355, y, .018), (-.0355, y, .028)], .0078, 'leatherd', LEATHER, 9); relief(p, [(-.0437, y, .0190), (-.0437, y, .0270)], .0005, 'canvas', CLOTH)
    slab(p, (0, 1.066, .046), (.004, .016, .014), 'iron', STEEL, .001); T([(0, 1.058, .056), (0, 1.076, .056)], .0095, 'iron', STEEL, 14); T([(0, 1.0572, .056), (0, 1.0580, .056)], .0070, 'orange', PAINT, 10)
    for i in range(3): T([(math.cos(a) * .0212, 1.040 + i * .018, .020 + math.sin(a) * .0212) for a in [2 * math.pi * j / 12 for j in range(13)]], .0022, 'brass', BRASS, 4)
    # a rib with vents along the barrel, and a strip of blue cloth tied to it: the wind at a glance
    slab(p, (0, .49, .0395), (.0070, .44, .0050), 'gun', STEEL, .001)
    for i in range(12): slab(p, (0, .30 + i * .035, .0355), (.0050, .012, .0060), 'gun', STEEL, .001)
    cord(p, [(math.cos(a) * .0165, .70, .020 + math.sin(a) * .0165) for a in [2 * math.pi * j / 12 for j in range(13)]], .0036, 'sea', CLOTH)
    v, f = tube([(0, .035, -.030), (0, .032, -.050), (0, .036, -.063), (0, .050, -.069), (0, .066, -.066), (0, .076, -.052), (0, .079, -.030)], .0050, 8, .55); p.add(v, f, 'brass', BRASS, 'b'); path(p, [(0, .058, -.034), (0, .053, -.052)], .0030, 'iron', STEEL, 6)
    S_ = [V((-.016, -.30, -.10)), V((-.05, -.16, -.17)), V((-.045, .06, -.18)), V((-.012, .27, -.066))]; B = [(S_[0] * (1 - t) ** 3 + S_[1] * 3 * t * (1 - t) ** 2 + S_[2] * 3 * t * t * (1 - t) + S_[3] * t ** 3) for t in [i / 16 for i in range(17)]]; v, f = tube(B, .0085, 8, .28); p.add(v, f, 'leather', LEATHER, 'b')
    T([V((-.012, .262, -.066)), V((-.012, .278, -.066))], .006, 'brass', BRASS, 10)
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
        for i in range(len(P) - 1): h.cap('mano' if i == 0 else 'dito', V(P[i]), V(P[i + 1]), r * (.96 - .07 * i), r * (.89 - .07 * i))
        for i in range(1, len(P) - 1): h.ell('mano' if i == 1 else 'dito', P[i], (r * (1.07 - .06 * i),) * 3)   # knuckles
        c = V(P[-1]); h.ell('dito', c - (c - V(P[-2])).normalized() * .003, (r * (.98 - .07 * len(P) + .07),) * 3)
    joints = [(V(P[i]), (V(P[i + 1]) - V(P[i - 1])).normalized(), r) for P in fingers + [thumb] for i in range(1, len(P) - 1)]
    def skin_(q, nn):
        k = .0004 * mn.noise(q * 130)
        for c, t, r_ in joints:
            o = q - c
            if o.length < r_ * 1.7: x = o.dot(t); k -= .00050 * max(0, math.cos(x / .0011)) * math.exp(-(x / .0034) ** 2)
        o = q - w
        if o.length < .10: k += .0011 * mn.noise(V((q.x * 60, q.y * 60, q.z * 60 + 9)))
        return k
    h.into(p, lambda q, b: ('leather', LEATHER) if b == 'mano' else ('skin', SKIN), voxel=.0030, tris=2900, smooth=3, soft=.006, split=True, push=skin_ if _l.DETAIL else None)
    for P in fingers + [thumb]:
        a, b, z_ = V(P[-3]), V(P[-2]), V(P[-1]); t = (z_ - b).normalized(); up = b - (a + z_) / 2; up = (up - t * up.dot(t)).normalized(); s = t.cross(up); r = (.0104 if P is not thumb else .0125) * .84
        c = z_ - t * .0005 + up * r * .80; v, f = ball((0, 0, 0), (r * .66, r * .98, r * .26), 9, 5); p.add([c + s * q.x + t * q.y + up * (q.z - (q.x / r) ** 2 * r * .34) for q in v], f, (.66, .42, .34), PORCELAIN, 'b')   # nails
        m = V(P[1]); d_ = (V(P[2]) - V(P[0])).normalized(); sa, ua, _ = frame(d_); R = r / .84 * 1.02   # the hem of the cut glove
        v, f = tube([m + (sa * math.cos(q) + ua * math.sin(q)) * R for q in [2 * math.pi * i / 11 for i in range(12)]], .0019, 5); p.add(v, f, 'leatherd', LEATHER, 'b')
    v, f = tube([w + d * t for t in (.004, .010, .019, .024)], [.0270, .0315, .0320, .0290], 20); p.add(v, f, 'leatherd', LEATHER, 'b')   # strap of the glove, buckle
    bk = w + d * .0145 + (s * .8 + u * .6) * .0325; v, f = tube([bk + (d * x + (u * .8 - s * .6) * y) for x, y in ((-.007, -.008), (.007, -.008), (.007, .008), (-.007, .008), (-.007, -.008))], .0016, 6); p.add(v, f, 'brass', BRASS, 'b')
    n_ = 96 if _l.DETAIL else 20; rows = []
    for t, r in [(.026, .0275), (.031, .0325), (.040, .0335), (.050, .0330), (.060, .0338), (.070, .0335), (.080, .031), (.084, .028)]: rows.append([w + d * t + (s * math.cos(2 * math.pi * j / n_) + u * math.sin(2 * math.pi * j / n_)) * r * (1 - (.055 if _l.DETAIL and j % 4 in (2, 3) else 0)) for j in range(n_)])
    v, f = loft(rows); p.add(v, f, 'navy', CLOTH, 'b')   # ribbed wool
    rows = []; N, M_ = (104, 120) if _l.DETAIL else (26, 25)
    for i in range(M_ + 1):
        t = i / M_; r = .043 + .022 * t ** .8; row = []
        for j in range(N):
            a = 2 * math.pi * j / N; o = V((math.cos(a) * .9, math.sin(a) * .9, t * 7)); g = mn.noise(V((o.x * .7, o.y * .7, o.z * .55 + 3))); e_ = min(1, t * 8)
            crease = abs(mn.noise(V((o.x * .8 + g, o.y * .8, o.z * 1.15 + math.sin(a) * .9)))); fine = abs(mn.noise(V((o.x * 2.1, o.y * 2.1, o.z * 2.7 + g * 2)))) if _l.DETAIL else .2
            k = 1 + e_ * (.10 * g - .26 * max(0, .22 - crease) + .05 - .07 * max(0, .16 - fine)) + (.035 if t < .045 else 0); row.append(w + d * (.062 + (L - .062) * t) + (s * math.cos(a) + u * math.sin(a)) * r * k)
        rows.append(row)
    lip = [[w + d * .066 + (q - (w + d * .062)) * .86 for q in rows[0]]]; v, f = loft(lip + rows, True, False, True); p.add(v, f, [OIL if q > N * 2 else tuple(x * .62 for x in OIL) for q in range(len(v))], LEATHER, 'b')
    for t in (.052, .060): relief(p, [w + d * (.062 + (L - .062) * t) + (s * math.cos(a) + u * math.sin(a)) * (.043 + .022 * t ** .8) * 1.045 for a in [2 * math.pi * j / 60 for j in range(61)]], .0005, 'leatherd', CLOTH)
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
PAPER = dict(sinistra=.8, destra=.8, leva=1.2, dardo=1.2)
PARTS = dict(ago=ago, leva=leva, dardo=dardo, sinistra=sinistra, destra=destra)
