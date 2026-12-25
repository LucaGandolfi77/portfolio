"""The bicycle: a dark green Italian roadster with rod brakes, a wicker basket and a brass bell, plus the rider's hands.
Invented, unbranded. Front parts turn around the steering axis saved in `extra`."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
GREEN = 0x1d3f2f; CREAM = 0xe2d6b4; CHROME = 0xc9ccd0; BRASS = 0xd9a441; TAN = 0x8a5228; RUBBER = 0x1b1b1c; WICKER = 0xb98a50; STEEL = 0x9aa0a6
RH = (0, -.54, .35); FH = (0, .54, .35); BB = (0, -.08, .29); HT = (0, .295, .93); HB = (0, .347, .785)

def curve(P, n=6):
    """Catmull-Rom through points."""
    P = [Vector(p) for p in P]; o = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(n): t = k / n; o.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]
def wheel(m, spokes=36, seg=48, light=False):
    X = Vector((1, 0, 0)); ring = lambda r, w, c, l, s: m.tube([(0, r * math.cos(2 * pi * i / seg), r * math.sin(2 * pi * i / seg)) for i in range(seg)], w, c, l, s, close=True)
    ring(.333, .017, RUBBER, 'leather', 8 if not light else 5)
    m.lathe([(.318, -.014), (.306, -.012), (.302, 0), (.306, .012), (.318, .014)], seg, CHROME if not light else STEEL, 'chrome', axis=X); m.lathe([(.334, -.0165), (.322, -.0168)], seg, CREAM, 'leather', axis=X); m.lathe([(.322, .0168), (.334, .0165)], seg, CREAM, 'leather', axis=X)
    m.lathe([(.001, -.05), (.012, -.05), (.012, -.034), (.03, -.032), (.03, -.027), (.014, -.022), (.014, .022), (.03, .027), (.03, .032), (.012, .034), (.012, .05), (.001, .05)], 14, CHROME, 'chrome', axis=X)
    for i in range(spokes):
        a = 2 * pi * i / spokes; b = a + (0.5 if i % 4 < 2 else -0.5) * (0.9); s = .03 if i % 2 else -.03; m.tube([(s, .026 * math.cos(b), .026 * math.sin(b)), (s * .15, .304 * math.cos(a), .304 * math.sin(a))], .0011 if not light else .0018, STEEL, 'chrome', 3, caps=False)
def guard(m, c, a0, a1, col, n=26):
    """Mudguard: a curved strip over the wheel. Angles measured from forward (+y) upwards."""
    prof = [(-.030, -.020), (-.024, -.004), (-.012, .004), (0, .006), (.012, .004), (.024, -.004), (.030, -.020)]; R = .362; V = []; w = len(prof)
    for k in range(n + 1): a = a0 + (a1 - a0) * k / n; V += [(x, c[1] + (R + d) * math.cos(a), c[2] + (R + d) * math.sin(a)) for x, d in prof]
    F = [(k * w + i, k * w + i + 1, (k + 1) * w + i + 1, (k + 1) * w + i) for k in range(n) for i in range(w - 1)]; m.add(V, F, col, 'enamel', smooth=True); m.add([(x * .96, y, z - .001) for x, y, z in V], [f[::-1] for f in F], 0x15241d, 'enamel', smooth=True)

frame = Mesh('frame')
def t(a, b, r, c=GREEN, l='enamel', s=12): frame.tube([a, b], r, c, l, s)
t(HT, HB, .019); t((0, .30, .905), (0, -.27, .80), .0135); t((0, .345, .80), BB, .0155); t(BB, (0, -.285, .845), .0145)
frame.lathe([(.022, 0), (.024, .004), (.022, .012)], 14, CHROME, 'chrome', HB, axis=Vector(HT) - Vector(HB)); frame.lathe([(.022, 0), (.024, .008), (.020, .014)], 14, CHROME, 'chrome', HT, axis=Vector(HT) - Vector(HB))
for s in (-1, 1):
    frame.tube([(s * .012, BB[1] - .02, BB[2]), (s * .045, -.22, .30), (s * .058, RH[1], RH[2])], .0095, GREEN, 'enamel', 8); frame.tube([(s * .012, -.27, .79), (s * .045, -.36, .66), (s * .058, RH[1], RH[2])], .008, GREEN, 'enamel', 8)
    frame.tube([(s * .062, -.50, .345), (s * .066, -.56, .60), (s * .066, -.60, .735)], .0045, CHROME, 'chrome', 6)
    frame.tube(curve([(s * .06, -.33, .735), (s * .068, -.50, .74), (s * .066, -.70, .74), (s * .04, -.79, .735), (0, -.80, .735)], 5), .0055, CHROME, 'chrome', 6)
for i in range(4): frame.tube([(-.066, -.42 - i * .09, .742), (.066, -.42 - i * .09, .742)], .004, CHROME, 'chrome', 5)
frame.tube([(0, .20, .899), (0, -.18, .829)], .0139, CREAM, 'enamel', 10, caps=False)                     # a thin cream sleeve, as on old town bikes
frame.tube([(-.034, BB[1], BB[2]), (.034, BB[1], BB[2])], .021, GREEN, 'enamel', 14); guard(frame, RH, .42, 3.65, GREEN)
# chain case on the right
P = [(.052, BB[1] + .115 * math.cos(a), BB[2] + .115 * math.sin(a)) for a in np.linspace(-pi / 2, pi / 2, 12)] + [(.052, RH[1] + .062 * math.cos(a), RH[2] + .062 * math.sin(a)) for a in np.linspace(pi / 2, 3 * pi / 2, 10)]
n = len(P); frame.add(P + [(x + .024, y, z) for x, y, z in P], [tuple(range(n, 2 * n)), tuple(range(n - 1, -1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], GREEN, 'enamel')
# saddle: sprung leather
W = [(-.12, .072, .0), (-.10, .088, .006), (-.05, .086, .004), (0, .055, 0), (.05, .030, -.002), (.11, .022, 0), (.15, .014, -.010)]; V = []; w = 9
for y, hw, dz in W: V += [(hw * math.sin(a), -.36 + y, .945 + dz + .030 * (math.cos(a) - 1) * 1.6 - (.02 if abs(k - 4) == 4 else 0)) for k, a in enumerate(np.linspace(-1.5, 1.5, w))]
frame.add(V, [(k * w + i, k * w + i + 1, (k + 1) * w + i + 1, (k + 1) * w + i) for k in range(len(W) - 1) for i in range(w - 1)], TAN, 'leather', smooth=True)
frame.add(V, [((k + 1) * w + i, (k + 1) * w + i + 1, k * w + i + 1, k * w + i) for k in range(len(W) - 1) for i in range(w - 1)], 0x3a2616, 'leather', smooth=True)
frame.tube([(0, -.285, .845), (0, -.305, .90)], .011, CHROME, 'chrome', 10)
for s in (-1, 1): frame.tube([(s * .05 + .013 * math.cos(q * .9), -.44 + .013 * math.sin(q * .9), .86 + q * .0016) for q in range(38)], .0025, CHROME, 'chrome', 4); frame.tube([(s * .02, -.22, .925), (s * .03, -.32, .895), (s * .05, -.44, .90)], .003, CHROME, 'chrome', 5)
frame.lathe([(.001, 0), (.022, 0), (.024, .012), (.016, .03), (.001, .034)], 12, 0xa11c1c, 'enamel', (0, -.905, .50), axis=Vector((0, -1, .1)))

front = Mesh('front'); AX = (Vector(HT) - Vector(HB)).normalized(); up = lambda d: tuple(Vector(HT) + AX * d); T = lambda P, r, c=CHROME, l='chrome', s=10: front.tube(P, r, c, l, s)
T([up(0), up(.16)], .0112); T(curve([up(.145), up(.165), (0, .285, 1.098), (0, .312, 1.100)], 5), .0125, s=12); front.lathe([(.0165, -.018), (.0175, -.014), (.0175, .014), (.0165, .018)], 16, CHROME, 'chrome', (0, .312, 1.10), axis=Vector((1, 0, 0)))
bar = {}
for s in (-1, 1):
    B = curve([(0, .312, 1.10), (s * .07, .318, 1.102), (s * .16, .318, 1.112), (s * .238, .285, 1.120), (s * .276, .225, 1.118), (s * .285, .15, 1.110), (s * .289, .04, 1.098)], 7); T(B, .0111, s=12)
    front.tube([(s * .2855, .175, 1.1125), (s * .287, .10, 1.105), (s * .2895, .03, 1.097)], [.0165, .0175, .0165], TAN, 'leather', 14); front.lathe([(.0165, 0), (.019, .003), (.018, .008), (.001, .010)], 14, TAN, 'leather', (s * .2895, .03, 1.097), axis=Vector((0, -1, -.1)))
    for q in range(5): front.lathe([(.0178, -.0015), (.0186, 0), (.0178, .0015)], 14, 0x6d3f1e, 'leather', (s * (.2857 + q * .0006), .165 - q * .026, 1.1115 - q * .0026), axis=Vector((0, 1, .1)))
    # rod brakes: a lever under the grip, a slender rod to the middle
    T(curve([(s * .287, .045, 1.052), (s * .285, .12, 1.064), (s * .274, .222, 1.083), (s * .236, .272, 1.090), (s * .15, .300, 1.084), (s * .05, .300, 1.070)], 6), .0045, s=7); T([(s * .05, .300, 1.070), (s * .022, .302, 1.04)], .0045, s=6)
    for q in (.10, .2): p = B[int(len(B) * (.45 + q))]; T([tuple(p), (p[0] * .985, p[1] - .012, p[2] - .032)], .0035, s=5)
T([(0, .302, 1.04), (0, .338, .90), (0, .392, .76), (0, .415, .735)], .0035, s=6); T([(-.024, .302, 1.04), (.024, .302, 1.04)], .0045, s=6)
for s in (-1, 1): front.tube(curve([(s * .012, HB[1] + .004, HB[2] - .015), (s * .045, .366, .735), (s * .056, .425, .57), (s * .058, .487, .44), (s * .056, .54, .35)], 5), .0105, GREEN, 'enamel', 10); front.tube([(s * .062, .545, .35), (s * .034, .705, .665)], .0025, CHROME, 'chrome', 4); front.tube([(s * .062, .535, .35), (s * .034, .35, .655)], .0025, CHROME, 'chrome', 4)
front.lathe([(.024, -.012), (.03, 0), (.024, .014)], 14, GREEN, 'enamel', (0, HB[1] + .003, HB[2] - .010), axis=AX); guard(front, FH, .72, 3.05, GREEN); front.lathe([(.0345, -.02), (.0345, .012)], 12, CREAM, 'enamel', (0, .54 - .366, .39), a0=pi, a1=2 * pi)
# lamp on the mudguard
L = (0, .655, .745); front.lathe([(.001, -.075), (.016, -.066), (.031, -.04), (.040, -.005), (.043, .012), (.040, .018)], 20, CHROME, 'chrome', L, axis=Vector((0, 1, -.06))); front.glow = 250; front.lathe([(.039, .014), (.030, .020), (.001, .025)], 20, 0xf4ecd0, 'enamel', L, axis=Vector((0, 1, -.06))); front.glow = 0; T([(0, .652, .71), (0, .655, .745)], .006)
# brass bell, right side
b = (.118, .303, 1.128); front.lathe([(.0285, 0), (.029, .004), (.0275, .012), (.021, .021), (.011, .0265), (.001, .028)], 24, BRASS, 'chrome', b, axis=Vector((0, -.25, 1))); front.lathe([(.022, -.007), (.026, -.002), (.026, .001)], 20, CHROME, 'chrome', b, axis=Vector((0, -.25, 1))); front.lathe([(.001, .0278), (.0035, .029), (.003, .032), (.001, .033)], 10, BRASS, 'chrome', b, axis=Vector((0, -.25, 1))); T(curve([(.13, .285, 1.122), (.152, .268, 1.126), (.170, .262, 1.132)], 4), .0032, s=6); front.sphere((.172, .262, 1.133), .006, BRASS, 'chrome', 8, 6)
# basket
C = (0, .475, .815); H = .235; ns = 46
def ring(z, off=0.0, wob=0.0):
    k = z / H; a, b_ = .150 + .032 * k, .098 + .028 * k; o = []
    for i in range(ns): q = 2 * pi * i / ns; c, s = math.cos(q), math.sin(q); e = .62; x = math.copysign(abs(c) ** e, c); y = math.copysign(abs(s) ** e, s); r = off + (wob if i % 2 else -wob); o.append((C[0] + x * (a + r), C[1] + y * (b_ + r), C[2] + z))
    return o
rows = 15
for k in range(rows): front.tube(ring(.012 + (H - .03) * k / (rows - 1), 0, .0042 if k % 2 else -.0042), .0063, mix(rgb(WICKER), rgb(0x8d6334), (k * 37 % 10) / 22), 'leather', 5, close=True)
lo, hi = ring(0), ring(H - .005)
for i in range(0, ns, 1): front.tube([lo[i], hi[i]], .0036, 0xa97a42, 'leather', 4, caps=False)
for q, z in ((.0, 0), (.33, .006), (.66, 0)): front.tube([(x + .006 * math.cos(i * 1.4 + q * 6.28), y + .006 * math.sin(i * 1.4 + q * 6.28) * .5, zz + z + .006 * math.sin(i * 1.4 + q * 6.28)) for i, (x, y, zz) in enumerate(ring(H, .003))], .0072, mix(rgb(WICKER), (255, 235, 190), .12), 'leather', 6, close=True)
front.add([(x * .98, C[1] + (y - C[1]) * .98, z + .008) for x, y, z in lo], [tuple(range(ns))], 0x8d6334, 'planks')
for s in (-1, 1): front.tube(curve([(s * .07, .352, 1.02), (s * .07, .338, 1.06), (s * .068, .312, 1.118), (s * .068, .300, 1.10), (s * .069, .325, 1.05), (s * .07, .345, 1.01)], 4), .0065, TAN, 'leather', 4); front.box(s * .07 - .013, s * .07 + .013, .334, .344, 1.03, 1.052, BRASS, 'chrome')

crank = Mesh('crank'); X = Vector((1, 0, 0)); crank.lathe([(.001, .074), (.022, .074), (.022, .080), (.001, .083)], 14, CHROME, 'chrome', axis=X)
for s in (-1, 1): crank.tube([(s * .085, 0, 0), (s * .088, s * .17, 0)], [.011, .009], CHROME, 'chrome', 8); crank.box(s * .10 + (-.0 if s > 0 else -.085), s * .10 + (.085 if s > 0 else 0), s * .17 - .035, s * .17 + .035, -.011, .011, RUBBER, 'leather', True); crank.tube([(s * .085, s * .17, 0), (s * .19, s * .17, 0)], .006, CHROME, 'chrome', 6)
wh = Mesh('wheel'); wheel(wh)

# what is in the basket changes with the season
def loaf(m, a, b, r, c=0xc98a45):
    P = curve([a, tuple((Vector(a) + Vector(b)) / 2 + Vector((0, 0, .012))), b], 6); n = len(P); m.tube(P, [r * (.35 + .65 * math.sin(pi * min(max(i / (n - 1), .06), .94)) ** .45) for i in range(n)], c, 'leather', 10, caps=True)
    for i in range(2, n - 2, 2): m.tube([tuple(P[i] + Vector((-r * .5, -.012, r * .84))), tuple(P[i] + Vector((r * .5, .012, r * .84)))], .005, 0xecc98d, 'leather', 5)
def bag(m, x, y, col=0xb99567): m.prism([(x - .06, y - .04), (x + .06, y - .045), (x + .063, y + .04), (x - .058, y + .043)], .83, 1.07, col, 'leather', cap=False, scale=1.06); m.prism([(x - .058, y + .043), (x + .063, y + .04), (x + .06, y - .045), (x - .06, y - .04)][::1], .83, 1.0, 0x6f5637, 'leather', cap=True, scale=1.0)
loads = []
a = Mesh('load_autumn'); bag(a, -.07, .48); loaf(a, (-.10, .47, .95), (-.03, .50, 1.13), .030); loaf(a, (-.05, .455, .95), (-.085, .47, 1.12), .028, 0xb9793a)
for x, y, z in ((.05, .46, .895), (.115, .49, .90), (.075, .535, .893), (.085, .485, .955)): a.lathe([(.001, -.034), (.02, -.031), (.037, -.012), (.039, .006), (.030, .024), (.012, .029), (.001, .027)], 14, 0xe0701f, 'enamel', (x, y, z)); [a.add([(x, y, z + .028), (x + .022 * math.cos(q - .5), y + .022 * math.sin(q - .5), z + .031), (x + .030 * math.cos(q), y + .030 * math.sin(q), z + .027), (x + .022 * math.cos(q + .5), y + .022 * math.sin(q + .5), z + .031)], [(0, 1, 2, 3)], 0x6d6a34, 'leather') for q in (0, 1.57, 3.14, 4.71)]
loads.append(a); a = Mesh('load_winter'); bag(a, .075, .48); loaf(a, (.05, .47, .95), (.11, .49, 1.12), .032)
for k in range(5): a.tube(curve([(-.13, .42 + k * .028, .87 + k * .012), (-.06, .425 + k * .026, .93 + k * .010), (.0, .43 + k * .025, .88 + k * .012)], 5), .024, 0x8e2b2b if k % 2 else 0xd8c7a0, 'leather', 8)
loads.append(a); a = Mesh('load_spring'); a.prism([(-.045, .45), (.055, .45), (.055, .53), (-.045, .53)], .83, 1.0, 0xe9e2cf, 'leather', cap=False, scale=1.35); rnd = random.Random(4)
for i in range(15): x, y = rnd.uniform(-.09, .10), rnd.uniform(.42, .56); z = rnd.uniform(1.06, 1.15); a.tube([(x * .3, .49, .86), (x, y, z)], .003, 0x5d8a3a, 'leather', 4); c = rnd.choice([0xf0c62f, 0xf6e27a, 0xe8e4da, 0xd9718c]); [a.sphere((x + .011 * math.cos(q), y + .011 * math.sin(q), z), .011, c, 'leather', 6, 4, .7) for q in (0, 1.26, 2.51, 3.77, 5.03)]; a.sphere((x, y, z + .006), .008, 0xd98a1f, 'leather', 6, 4)
for i in range(12): x, y = rnd.uniform(-.1, .1), rnd.uniform(.42, .56); a.add([(x, y, .97), (x + .02, y + .01, 1.03), (x * 1.3, y, 1.11), (x - .02, y - .01, 1.03)], [(0, 1, 2, 3), (3, 2, 1, 0)], 0x5f9040, 'leather')
loads.append(a); a = Mesh('load_summer'); a.tube([(-.10, .43, .96), (-.04, .54, 1.02)], .034, 0xe4dfd0, 'leather', 14)
for x, y, z in ((.03, .44, .89), (.10, .45, .89), (.06, .51, .89), (.125, .52, .89), (.0, .52, .885), (.07, .475, .95), (.04, .535, .94)): a.sphere((x, y, z), .035, rnd.choice([0xe8913c, 0xdf6a37, 0xf0ad4e]), 'leather', 12, 8)
loads.append(a)

# ---------------------------------------------------------------- hands
def solid(shapes, voxel, keep, smooth=4):
    """Unites tapered capsules into one skin: voxel remesh, smoothing, then fewer triangles."""
    bm = bmesh.new()
    for a, b, r0, r1 in shapes:
        a, b = Vector(a), Vector(b); L = (b - a).length; n = max(1, int(L / min(r0, r1) / .45))
        for k in range(n + 1): t_ = k / n; bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r0 + (r1 - r0) * t_, matrix=Matrix.Translation(a.lerp(b, t_)))
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; s = o.modifiers.new('m', 'SMOOTH'); s.iterations = smooth; s.factor = .5; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 1
    dg = bpy.context.evaluated_depsgraph_get(); n = len(o.evaluated_get(dg).data.polygons); d.ratio = min(1, keep / max(1, n * 2)); dg.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; V = [v.co.copy() for v in e.vertices]; F = [tuple(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o); return V, F
def hand(s):
    m = Mesh('hand_r' if s > 0 else 'hand_l'); gx, gz = .287, 1.105; S = []; W0 = (gx + .004, .006, gz + .036); q = lambda x, y, z: (gx + x, y, gz + z)
    K = [(.158, .030, .031, 1.0), (.134, .033, .033, 1.05), (.110, .032, .032, 1.0), (.088, .029, .029, .86)]
    for y, kx, kz, f in K:
        k = q(kx, y, kz); p = q(.047 * f + .002, y + .001, -.002); d = q(.030, y + .001, -.036 * f); e = q(.002, y + .001, -.036); S += [(k, p, .0118 * f, .0104 * f), (p, d, .0104 * f, .0095 * f), (d, e, .0092 * f, .0080 * f), ((W0[0] + (kx) * .35, W0[1] + (y - .11) * .35, W0[2]), k, .0165, .0128 * f)]
    S += [(q(.012, .055, .034), q(.018, .125, .030), .0185, .0165), (q(-.006, .050, .030), q(.004, .115, .026), .0175, .0145), (W0, q(.004, .06, .034), .0225, .0205), ((W0[0] - .010, W0[1], W0[2] - .002), (W0[0] - .006, -.055, W0[2] + .003), .0205, .022), ((W0[0] + .010, W0[1], W0[2] + .001), (W0[0] + .010, -.055, W0[2] + .004), .0205, .022)]
    S += [(q(-.010, .040, .028), q(-.027, .085, .024), .0165, .0135), (q(-.027, .085, .024), q(-.030, .122, .017), .0125, .0108), (q(-.030, .122, .017), q(-.024, .152, .013), .0106, .0088)]
    V, F = solid(S, .0032, 4200, 5); base, red = rgb(0xd9a27e), rgb(0xc77d5f); K3 = [Vector(q(k[1], k[0], k[2])) for k in K]; tip = Vector(q(-.028, .150, .022)); nail = rgb(0xe9bfa6)
    # wrinkles over the knuckles and tendons on the back
    V = [Vector((v.x * s, v.y, v.z)) for v in V]; cols = {}
    for f in F:
        c = sum((Vector((V[i].x * s, V[i].y, V[i].z)) for i in f), Vector()) / len(f); d = min((c - k).length for k in K3); w = max(0, 1 - d / .017); y = max(0, 1 - (c.z - (gz - .05)) / .05) * .5; col = mix(mix(base, red, w * .55), rgb(0xb86f55), min(.6, y * .5)); col = nail if (c - tip).length < .0075 else col; cols.setdefault(tuple(int(v / 5) * 5 for v in col), []).append(f if s > 0 else f[::-1])
    for col, fs in cols.items(): m.add(V, fs, col, 'skin', smooth=True)
    return m
def sleeve():
    """From the wrist (origin) back along -y; the game turns it towards the elbow."""
    m = Mesh('sleeve'); m.tint = True; n, w = 40, 20; V = []; UV = []
    for k in range(n + 1):
        t_ = k / n; y = -.030 - t_ * .52; r = .0375 + .021 * t_ ** .8; fold = .0032 * math.sin(t_ * 34 + 1.2 * math.sin(t_ * 11)) * min(1, t_ * 5) * (1 - .5 * t_)
        for i in range(w + 1): a = 2 * pi * i / w; rr = r + fold * (.6 + .6 * math.sin(a + t_ * 5)) + (.003 if k < 4 else 0); V.append((rr * 1.06 * math.cos(a), y, rr * math.sin(a))); UV.append((i / w * .24 / .3 * 2, t_ * .52 / .3 * 2))
    F = [(k * (w + 1) + i, (k + 1) * (w + 1) + i, (k + 1) * (w + 1) + i + 1, k * (w + 1) + i + 1) for k in range(n) for i in range(w)]; m.add(V, [f[::-1] for f in F], (128, 128, 128), 'leather', UV, True)
    m.add([(v[0] * .93, v[1] + .001, v[2] * .93) for v in V[:3 * (w + 1)]], F[:2 * w], (60, 60, 60), 'leather', UV, True); m.lathe([(.0405, 0), (.0405, .003)], 20, (110, 110, 110), 'leather', (0, -.032, 0), axis=Vector((0, 1, 0))); return m
if __name__ == '__main__':
    hr, hl = hand(1), hand(-1); allm = [finish(frame, others=[front], reach=.35, ground=False), finish(front, others=[frame, hr, hl], reach=.25, ground=False), finish(crank, reach=.1, ground=False), finish(wh, reach=.06, ground=False), finish(hr, others=[front], reach=.08, ground=False), finish(hl, others=[front], reach=.08, ground=False), finish(sleeve(), reach=.05, ground=False)] + [finish(l, others=[front], reach=.2, ground=False) for l in loads]
    save('bike', allm, dict(axis=[round(AX.x, 5), round(AX.z, 5), round(-AX.y, 5)], pivot=[HT[0], HT[2], -HT[1]], rear=[0, .35, .54], front=[0, .35, -.54], bb=[0, BB[2], -BB[1]], wrist=[.291, 1.141, .02]))
