"""Later recruits: a doll full of dolls, a samovar with legs and a short temper, the bell-ringer and the lamplighter."""
from tin import *
# ------------------------------------------------------------------ the doll
D_ = {'root': ((0, 0, .62), (0, -.1, .62), None), 'body': ((0, 0, .30), (0, 0, .60), 'root'), 'top': ((0, .44, .645), (0, .10, .645), 'body')}
PROF = [(0, .25), (.025, .30), (.09, .37), (.20, .435), (.34, .475), (.48, .48), (.60, .455), (.645, .44), (.72, .415), (.80, .375), (.87, .335), (.93, .312), (.99, .312), (1.07, .322), (1.15, .305), (1.22, .255), (1.275, .175), (1.31, .08), (1.32, .01)]
def drig(): return make_rig('matrioska', D_)
def rad(z):
    for (a, r), (b, q) in zip(PROF, PROF[1:]):
        if a <= z <= b: t = (z - a) / (b - a); return r + (q - r) * t
    return .01
def shell(z, x, o=0.0, turn=0.0):
    """a point on the lacquer: height, metres sideways along the surface, metres out"""
    r = rad(z); a = x / max(r, .05) + turn; e = .01; s = (rad(min(1.32, z + e)) - rad(max(0, z - e))) / (2 * e); n = 1 / math.hypot(1, s); return V((math.sin(a) * (r + o * n), -math.cos(a) * (r + o * n), z - o * n * s))
def patch(p, x, z, rx, rz, c, k, bone, out=.004, n=20, m=4, turn=0.0, tilt=0.0, shape=None):
    """paint with an edge: a thin lens laid on the curve"""
    v, f = [shell(z, x, out, turn)], []
    for j in range(1, m + 1):
        t = j / m
        for i in range(n): a = 2 * math.pi * i / n; k_ = shape(a) if shape else 1; u, w = math.cos(a) * rx * t * k_, math.sin(a) * rz * t * k_; u, w = u * math.cos(tilt) - w * math.sin(tilt), u * math.sin(tilt) + w * math.cos(tilt); v.append(shell(z + w, x + u, out if j < m else min(.0015, out * .4), turn))
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + j * n + i, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n) for j in range(m - 1) for i in range(n)]; p.add(v, f, c, k, bone)
def flower(p, x, z, r, c, bone, turn=0.0, out=.008):
    for i in range(5): a = 2 * math.pi * i / 5 + .3; patch(p, x + math.cos(a) * r * .62, z + math.sin(a) * r * .62, r * .46, r * .46, c, PORCELAIN, bone, out, 8, 2, turn)
    patch(p, x, z, r * .30, r * .30, 'gold', BRASS, bone, out + .005, 8, 2, turn)
def matrioska(p):
    fine = []; [fine.append((a + (b - a) * t, )) for (a, _), (b, _) in zip(PROF, PROF[1:]) for t in (0, .5)]; zs = [q[0] for q in fine] + [1.32]; n = 32
    low, up = [z for z in zs if z <= .645], [z for z in zs if z >= .645]
    v, f = loft([ring((0, 0, z), rad(z), rad(z), n) for z in low]); p.add(v, f, [(.40, .018, .022)] * len(v), PORCELAIN, 'body'); v, f = loft([ring((0, 0, z), rad(z), rad(z), n) for z in up]); p.add(v, f, [(.40, .018, .022) if q.z < .90 else (.60, .30, .035) for q in v], PORCELAIN, 'top')
    v, f = loft([ring((0, 0, z), r, r, n) for z, r in ((-.0, .20), (0, .335), (.05, .372), (.055, .345))], True, False, False); p.add(v, f, 'brassd', BRASS, 'body')
    for z, b, o in ((.622, 'body', .012), (.668, 'top', .010)): band(p, z, rad(z) + .002, rad(z) + .002, .030, 'brass', BRASS, b, 0, n, o)
    for i in range(16): a = 2 * math.pi * i / 16; v, f = box((math.cos(a) * .470, math.sin(a) * .470, .622), (.034, .030, .024), rot=Matrix.Rotation(a, 3, 'Z'), bevel=.004); p.add(v, f, 'copper', COPPER, 'body')   # the seam is a gear: that is how it opens
    patch(p, 0, .37, .245, .225, 'cream', PORCELAIN, 'body', .006, 28, 6); flower(p, 0, .40, .115, 'red', 'body'); [flower(p, s_ * .150, .30, .060, 'navy', 'body') for s_ in (1, -1)]
    for s_ in (1, -1):
        for x, z, t in ((.075, .235, .9), (.165, .42, 1.5), (.03, .20, .4)): patch(p, s_ * x, z, .050, .017, (.03, .16, .05), PORCELAIN, 'body', .009, 10, 2, 0, s_ * t)
    for t in (1.45, 2.5, -1.45, -2.5): flower(p, 0, .36, .085, 'gold', 'body', t); flower(p, 0, 1.06, .055, 'red', 'top', t)
    # the face, with a parting of dark hair and eyes that are lit from inside
    patch(p, 0, 1.055, .200, .165, 'red', PORCELAIN, 'top', .004, 30, 5); patch(p, 0, 1.050, .172, .140, (.10, .045, .022), PORCELAIN, 'top', .008, 30, 5); patch(p, 0, 1.030, .150, .122, 'porcelain', PORCELAIN, 'top', .012, 30, 5)
    for s_ in (1, -1):
        patch(p, s_ * .060, 1.125, .078, .034, (.10, .045, .022), PORCELAIN, 'top', .016, 14, 3, 0, -s_ * .55); patch(p, s_ * .092, 1.000, .032, .026, (.80, .30, .26), PORCELAIN, 'top', .014, 12, 2)
        patch(p, s_ * .056, 1.052, .027, .019, 'white', PORCELAIN, 'top', .015, 14, 2); patch(p, s_ * .056, 1.052, .0145, .0165, 'amber', GLOW, 'top', .019, 12, 2); patch(p, s_ * .056, 1.081, .034, .0062, 'black', PORCELAIN, 'top', .018, 10, 2, 0, s_ * .28)
    patch(p, 0, .968, .026, .011, (.55, .03, .03), PORCELAIN, 'top', .016, 12, 2); patch(p, 0, 1.012, .010, .008, (.78, .56, .48), PORCELAIN, 'top', .022, 8, 2)
    for s_ in (1, -1): patch(p, s_ * .052, .862, .060, .030, 'red', PORCELAIN, 'top', .020, 12, 3, 0, -s_ * .5)
    patch(p, 0, .880, .024, .022, 'red', PORCELAIN, 'top', .030, 10, 2); key(p, 'body', (0, .455, .40), k=1.25)
def dmoves(A):
    C = A.clip; W = lambda x=0, y=0, z=0, sx=0, sy=0, sz=0, top=0, **k: {'root': (x, y, z), 'spin': (sx, sy, sz), 'top': (-top,), 'body': (0,), 'free': True, **k}
    def tip(a, sz=0, top=0, up=0): r = math.radians(a); return W(-math.sin(r) * .50, 0, -.62 * (1 - math.cos(r)) + up + abs(math.sin(r)) * .06, 0, a, sz, top)   # rocks on its round foot
    C('idle', [(0, tip(4)), (.5, tip(-4)), (1.0, tip(4))]); C('run', [(0, tip(13, 14)), (.21, tip(-13, -14, 0, .03)), (.42, tip(13, 14))])
    lie = lambda a: W(0, 0, -.62 + .47 + .10 * abs(math.cos(math.radians(a))), a); C('roll', [(0, tip(0)), (.30, W(0, -.08, -.02, -16, top=16)), (.60, W(0, -.10, -.02, -20, 0, 8)), (.92, W(0, -.10, -.02, -24, 0, -8)), (1.0, lie(40))] + [(1.0 + i * .0367, lie(40 + i * 56)) for i in range(1, 7)] + [(1.32, W(0, 0, 0, 380)), (1.45, W(0, 0, 0, 350)), (1.6, W(0, 0, 0, 364)), (1.7, W(0, 0, 0, 360))])
    C('hit', [(0, tip(0)), (.07, W(0, -.1, 0, -20, 8, 14, 14)), (.32, tip(0))]); C('broken', [(0, tip(0)), (.10, W(0, 0, .03, 0, 0, 0, 50)), (.30, W(0, 0, 0, 4, 0, 30, 122)), (.45, W(0, 0, 0, -3, 0, 34, 108)), (1.0, W(0, 0, 0, 0, 0, 36, 116))])
# ------------------------------------------------------------------ the samovar that walks
Q_ = {'root': ((0, 0, .50), (0, -.1, .50), None), 'body': ((0, 0, .48), (0, 0, .95), 'root'), 'lid': ((0, .20, 1.045), (0, -.10, 1.045), 'body')}
for s_, n_ in ((1, 'L'), (-1, 'R')): Q_[f'thigh.{n_}'] = (V((s_ * .12, 0, .47)), V((s_ * .15, -.02, .26)), 'root'); Q_[f'shin.{n_}'] = (V((s_ * .15, -.02, .26)), V((s_ * .15, 0, .05)), f'thigh.{n_}')
QK = dict(thigh='limb', shin='knee'); QF = [(f'shin.{s}', True, .05) for s in 'LR']
def qrig(): return make_rig('ambulante', Q_)
def ambulante(p):
    prof = [(.42, .10), (.43, .185), (.47, .195), (.49, .15), (.53, .155), (.60, .225), (.70, .275), (.81, .300), (.90, .290), (.97, .250), (1.00, .225), (1.03, .245), (1.045, .245)]; m = 28
    v, f = loft([ring((0, 0, z), r, r, m, shape=(lambda a, w=.035 if .56 < z < .98 else 0: 1 + w * (abs(math.cos(a * 7)) - .6))) for z, r in prof], True, True, True); p.add(v, f, 'brass', BRASS, 'body')
    for z, r in ((.985, .238), (.545, .180)): band(p, z, r, r, .022, 'copper', COPPER, 'body', 0, m, .010)
    rivets(p, [(math.cos(t) * .252, math.sin(t) * .252, .985) for t in [2 * math.pi * i / 14 for i in range(14)]], .010, 'brassd', BRASS, 'body')
    for i in range(12): a = 2 * math.pi * (i + .5) / 12; v, f = box((math.cos(a) * .156, math.sin(a) * .156, .510), (.012, .036, .028), rot=Matrix.Rotation(a, 3, 'Z')); p.add(v, f, 'amber', HEAT, 'body')   # the fire underneath
    # a face nobody meant to give it: two gauges, a tap for a nose, a grate for teeth
    for s_ in (1, -1):
        d = V((s_ * .42, -.90, .12)).normalized(); c = V((s_ * .112, -.262, .845)); disc(p, c, d, .076, .040, 'brassd', BRASS, 'body', 18); disc(p, c + d * .032, d, .060, .010, 'white', PORCELAIN, 'body', 16); disc(p, c + d * .040, d, .034, .008, 'amber', GLOW, 'body', 14); s, u, _ = frame(d); v, f = tube([c + d * .052 + s * .03 * s_ - u * .01, c + d * .052 - s * .028 * s_ + u * .022], .005, 5); p.add(v, f, 'black', STEEL, 'body')
        v, f = tube([c + d * .035 + V((s_ * .075, 0, .092)), c + d * .055 + V((0, 0, .075)), c + d * .04 + V((-s_ * .070, 0, .040))], [.012, .017, .012], 7); p.add(v, f, 'iron', STEEL, 'body')
        pts = [V((s_ * (.272 + .085 * math.sin(t)), 0, .815 + .095 * math.cos(t))) for t in [math.pi * i / 10 for i in range(11)]]; v, f = tube(pts, .014, 8); p.add(v, f, 'brassd', BRASS, 'body'); v, f = tube([(s_ * .357, 0, .770), (s_ * .357, 0, .860)], .024, 10); p.add(v, f, 'wood', WOOD, 'body')
    v, f = tube([(0, -.27, .745), (0, -.36, .745), (0, -.405, .735), (0, -.412, .69)], [.030, .024, .024, .020], 10); p.add(v, f, 'copper', COPPER, 'body'); v, f = tube([(0, -.345, .755), (0, -.345, .810)], .010, 6); p.add(v, f, 'brass', BRASS, 'body'); v, f = tube([(-.045, -.345, .815), (.045, -.345, .815)], .013, 8); p.add(v, f, 'red', CLOTH, 'body')
    v, f = box((0, -.222, .625), (.190, .06, .062), bevel=.012); p.add(v, f, 'iron', STEEL, 'body')
    for i in range(6): v, f = box((-.070 + i * .028, -.254, .625), (.015, .010, .044), bevel=.003); p.add(v, f, 'amber', HEAT, 'body')
    v, f = loft([ring((0, 0, z), r, r, 22) for z, r in ((1.045, .232), (1.065, .225), (1.095, .150), (1.11, .100), (1.15, .092), (1.155, .125), (1.175, .125))]); p.add(v, f, 'copper', COPPER, 'lid')   # lid and crown; the teapot sits on it like a hat
    v, f = loft([ring((0, 0, z), r, r, 20) for z, r in ((1.175, .06), (1.185, .095), (1.24, .130), (1.29, .118), (1.325, .075), (1.33, .055))]); p.add(v, f, 'white', PORCELAIN, 'lid'); v, f = loft([ring((0, 0, z), r, r, 14) for z, r in ((1.328, .066), (1.345, .055), (1.357, .015), (1.372, .021), (1.387, .008))]); p.add(v, f, 'red', PORCELAIN, 'lid'); band(p, 1.245, .130, .130, .016, 'red', PORCELAIN, 'lid', 0, 20, .004)
    v, f = tube([(.11, 0, 1.225), (.175, 0, 1.25), (.205, 0, 1.31)], [.030, .020, .014], 8); p.add(v, f, 'white', PORCELAIN, 'lid'); v, f = tube([(-.115, 0, 1.285), (-.185, 0, 1.285), (-.190, 0, 1.225), (-.120, 0, 1.205)], .011, 7); p.add(v, f, 'white', PORCELAIN, 'lid')
    for s_, n in ((1, 'L'), (-1, 'R')):
        a, b, c = V((s_ * .12, 0, .47)), V((s_ * .15, -.02, .26)), V((s_ * .15, 0, .06)); v, f = ball(a, .050, 10, 7); p.add(v, f, 'brassd', BRASS, f'thigh.{n}'); v, f = tube([a, b], [.032, .026], 8); p.add(v, f, 'iron', STEEL, f'thigh.{n}'); v, f = ball(b, .038, 10, 7); p.add(v, f, 'brass', BRASS, f'shin.{n}'); v, f = tube([b, c], [.024, .022], 8); p.add(v, f, 'iron', STEEL, f'shin.{n}'); v, f = tube([b + V((0, .034, -.02)), c + V((0, .030, .05))], .010, 6); p.add(v, f, 'steel', STEEL, f'shin.{n}')
        v, f = tube([c + V((0, 0, .02)), c + V((0, 0, .09))], [.045, .050], 12); p.add(v, f, 'black', LEATHER, f'shin.{n}'); v, f = ball((c.x, -.045, .042), (.056, .105, .044), 14, 8); p.add(v, f, 'black', LEATHER, f'shin.{n}'); v, f = box((c.x, -.042, .008), (.098, .200, .016), bevel=.006); p.add(v, f, 'iron', STEEL, f'shin.{n}')
    key(p, 'body', (0, .285, .80), k=1.0)
def qmoves(A):
    C = A.clip; L = lambda a, b, ka, kb, **k: {'thigh.L': (a, 4), 'thigh.R': (b, 4), 'shin.L': (ka,), 'shin.R': (kb,), 'body': (0,), 'lid': (0,), **k}; S = L(6, 6, 12, 12)
    C('idle', [(0, S), (.35, L(16, 16, 32, 32, body=(2, 3, 0), lid=(-6,))), (.7, S)]); a = L(44, -34, 14, 40, body=(8, 5, 7), lid=(-4,)); b = L(4, 22, 4, 74, body=(10, 0, 0), lid=(-14,), air=.035); am, bm = L(-34, 44, 40, 14, body=(8, -5, -7), lid=(-4,)), L(22, 4, 74, 4, body=(10, 0, 0), lid=(-14,), air=.035); C('run', [(0, a), (.09, b), (.18, am), (.27, bm), (.36, a)])
    q = L(50, 50, 96, 96, body=(8,)); K = [(0, S), (.25, q)]; K += [(.33 + i * .06, L(26 - i, 26 - i, 50 - i * 2, 50 - i * 2, body=(-4, (7 if i % 2 else -7), (5 if i % 2 else -5)), lid=(-(10 + i * 4 if i % 2 else 2),))) for i in range(11)]; K += [(1.0, L(0, 0, 0, 0, body=(-6,), lid=(-70,), air=.12)), (1.3, S)]; C('burst', K)
    C('hit', [(0, S), (.07, L(20, -10, 20, 30, body=(-18, 6, 12), lid=(-34,))), (.3, S)]); C('broken', [(0, S), (.12, L(40, 30, 80, 60, body=(6, 8, 0), lid=(-40,)))] + [(.2 + i * .07, L(56, 50, 104, 100, body=(4, 6 if i % 2 else -6, 0), lid=(-(50 if i % 2 else 20),))) for i in range(6)] + [(1.0, L(60, 56, 110, 104, body=(12, 10, 0), lid=(-95,)))])
# ------------------------------------------------------------------ the bell-ringer
def bell(p, z0, r, h, bone, c='gold', cy=0.0):
    """mouth at z0"""
    out = [(0, 1.0), (.03, 1.02), (.09, .93), (.20, .82), (.40, .70), (.62, .62), (.80, .54), (.92, .40), (.98, .22), (1.0, .06)]; v, f = loft([ring((0, cy, z0 + z * h), r * w, r * w, 30) for z, w in out], True, False, True); p.add(v, f, c, BRASS, bone); v, f = loft([ring((0, cy, z0 + z * h), r * w * .93, r * w * .93, 30) for z, w in out[:-2]], True, False, True); p.add(v, [tuple(reversed(q)) for q in f], (.05, .03, .02), BRASS, bone)
    for z, w in ((.13, .905), (.17, .865), (.74, .585)): band(p, z0 + z * h, r * w, r * w, .010, 'brassd', BRASS, bone, cy, 30, .008)
def campanaro(p):
    """a tower's own servant: what rings is its head"""
    s = Soft(); torso(s, 1.20, .25, wide=1.14); limbs(s, 1.30, 1.0, True, 1.16, 1.3)
    def paint(q, b):
        k = b.split('.')[0]
        if k == 'hand': return ('leatherd', LEATHER)
        if k == 'foot' or (k in ('shin', 'thigh') and q.z < .50): return ('leather', LEATHER)
        if k in ('thigh', 'shin') or (k == 'hips' and q.z < 1.0): return ((.055, .045, .06), CLOTH)
        return ((.40, .34, .25), CLOTH)
    body(s, p, paint, voxel=.0125, tris=3800, smooth=3, k=1.2, hold='R', cuts=(.50,)); S = Skin(p); boots(p, S, .525, 'leatherd')
    drape(p, [(1.44, -.105, .105), (1.34, -.135, .135), (1.20, -.150, .150), (1.10, -.150, .150)], 'leather', LEATHER, .010, 13, 4); cloth(p, [(1.10, .190, .158, -.004), (1.0, .212, .186, -.004), (.85, .222, .200, -.004), (.62, .236, .222, -.004)], 'leather', LEATHER, 5, .010, open_=0, n=30, trim='brassd', seed=8)
    band(p, 1.10, .200, .166, .052, 'leatherd', LEATHER, 'hips', -.004, 24, .012); v, f = box((0, -.186, 1.10), (.080, .020, .068), bevel=.008); p.add(v, f, 'brass', BRASS, 'hips')
    for sd, n in ((1, 'L'), (-1, 'R')):
        strap(p, [(sd * .085, -.10, 1.435), (sd * .110, -.05, 1.52), (sd * .080, .10, 1.44), (sd * .03, .14, 1.28), (0, .14, 1.14)], .040, 'leatherd', LEATHER, .010, 18, .006, S); cuff(p, f'fore.{n}', .40, .53, .070, .074, 'copper', COPPER, sd, 14)
        for i in range(3): q = onarm(0, .42 + i * .045, sd); v, f = tube([q - ARMD * .004, q + ARMD * .004], .081, 14); p.add(v, f, 'brass', BRASS, f'fore.{n}')
        pt = V((sd * .205, 0, 1.505)); v, f = ball(pt, (.108, .100, .075), 14, 8); p.add(v, f, 'copper', COPPER, f'clav.{n}'); rivets(p, [pt + V((math.cos(a) * .100, math.sin(a) * .092, .018)) for a in [2 * math.pi * i / 8 for i in range(8)]], .010, 'brass', BRASS, f'clav.{n}')
    v, f = loft([ring((0, 0, z), r, r, 18) for z, r in ((1.49, .130), (1.53, .125), (1.58, .085), (1.70, .070))]); p.add(v, f, 'iron', STEEL, 'neck')
    bell(p, 1.585, .205, .335, 'head')
    # two eyes burn under the shoulder of the bell, and there is a crack somebody riveted shut
    for sd in (1, -1): d = V((sd * .36, -.93, .10)).normalized(); c = V((sd * .056, -.138, 1.725)); disc(p, c, d, .032, .022, 'brassd', BRASS, 'head', 14); disc(p, c + d * .018, d, .023, .008, 'amber', GLOW, 'head', 12)
    for i in range(16): a = 2 * math.pi * i / 16; v, f = ball((math.cos(a) * .127, math.sin(a) * .127, 1.822), .010, 6, 5); p.add(v, f, 'copper', COPPER, 'head')
    pts = [V((-.105, -.140, 1.605)), V((-.085, -.128, 1.65)), V((-.110, -.095, 1.69)), V((-.095, -.095, 1.735))]; v, f = tube(pts, .006, 5); p.add(v, f, 'black', LEATHER, 'head')
    for q in (V((-.116, -.124, 1.645)), V((-.106, -.110, 1.712))): v, f = box(q, (.045, .012, .018), rot=Matrix.Rotation(-.75, 3, 'Z'), bevel=.003); p.add(v, f, 'copper', COPPER, 'head')
    v, f = tube([V((.055 * math.cos(t), 0, 1.912 + .050 * math.sin(t))) for t in [math.pi * i / 10 for i in range(11)]], .017, 8); p.add(v, f, 'iron', STEEL, 'head'); v, f = tube([(0, 0, 1.60), (0, -.015, 1.55)], [.014, .034], 8); p.add(v, f, 'iron', STEEL, 'head')
    v, f = tube([(.02, .16, 1.12), (.09, .20, 1.02), (.075, .205, .90), (.10, .19, .78), (.085, .19, .72)], [.014, .014, .014, .014, .022], 7); p.add(v, f, 'cream', CLOTH, 'hips'); key(p, 'chest', (0, .155, 1.34), k=1.35)
# ------------------------------------------------------------------ the lamplighter
def lampionaio(p):
    """thin, tall, with a street lamp where a face should be; what feeds it is strapped to its back"""
    s = Soft(); torso(s, .88); limbs(s, .84, 1.05, True, .88, 1.05); co = (.025, .070, .050)
    def paint(q, b):
        k = b.split('.')[0]
        if k == 'hand': return ('leatherd', LEATHER)
        if k == 'foot' or (k in ('shin', 'thigh') and q.z < .515): return ('black', LEATHER)
        if k in ('thigh', 'shin') or (k == 'hips' and q.z < 1.0): return ('ink', CLOTH)
        return (co, CLOTH)
    body(s, p, paint, voxel=.0125, tris=3200, smooth=3, hold='LR', cuts=(.515,)); S = Skin(p); boots(p, S, .542, 'leatherd')
    cloth(p, [(1.095, .150, .122, .004), (1.02, .182, .152, .008), (.90, .212, .190, .012), (.70, .238, .220, .016), (.50, .262, .246, .020)], co, CLOTH, 7, .014, open_=.35, n=28, trim='brassd', lining='wine', seed=11)
    band(p, 1.095, .143, .114, .040, 'leatherd', LEATHER, 'hips', 0, 20, .009); v, f = box((0, -.126, 1.095), (.050, .014, .046), bevel=.004); p.add(v, f, 'brass', BRASS, 'hips')
    for i in range(5):
        for sd in (1, -1): h = S.hit((sd * (.050 - i * .004), -1, 1.42 - i * .062), (0, 1, 0)); v, f = ball(h[0] - V((0, .004, 0)), .011, 7, 5); p.add(v, f, 'brass', BRASS, h[2])
    v, f = loft([ring((0, .012, z), rx, ry, 24) for z, rx, ry in ((1.565, .070, .070), (1.545, .120, .105), (1.49, .205, .135), (1.415, .245, .160), (1.41, .238, .152))], True, False, False); p.add(v, [tuple(reversed(q)) for q in f], co, CLOTH, 'chest'); v, f = loft([ring((0, .012, z), rx, ry, 24) for z, rx, ry in ((1.440, .238, .157), (1.438, .248, .165), (1.410, .254, .168), (1.406, .240, .154))], True, False, False); p.add(v, [tuple(reversed(q)) for q in f], 'brassd', BRASS, 'chest')   # a short cape
    for sd, n in ((1, 'L'), (-1, 'R')): cuff(p, f'fore.{n}', .45, .53, .056, .062, 'brassd', BRASS, sd, 12)
    # the lamp: six panes, a flame, a tin roof with a chimney
    n = 6; z0, z1, r0, r1 = 1.635, 1.86, .072, .118; v, f = loft([ring((0, 0, z), r, r, 14) for z, r in ((1.55, .045), (1.60, .040), (1.615, .080), (z0, .084))]); p.add(v, f, 'brass', BRASS, 'head')
    for i in range(n): a = 2 * math.pi * (i + .5) / n; d = V((math.cos(a), math.sin(a), 0)); v, f = tube([V((0, 0, z0)) + d * r0, V((0, 0, z1)) + d * r1], .0085, 6); p.add(v, f, 'iron', STEEL, 'head')
    v, f = loft([ring((0, 0, z), r, r, n, rot=math.pi / n) for z, r in ((z1 - .012, r1 + .018), (z1 + .010, r1 + .026), (z1 + .075, .062), (z1 + .080, .044), (z1 + .125, .044), (z1 + .130, .066), (z1 + .150, .018), (z1 + .175, .005))]); p.add(v, f, 'iron', STEEL, 'head'); band(p, z1 + .004, r1 + .022, r1 + .022, .012, 'brass', BRASS, 'head', 0, 24, .004)
    v, f = loft([ring((0, 0, z), r, r, 12) for z, r in ((z0 + .005, .022), (z0 + .05, .052), (z0 + .10, .050), (z0 + .16, .024), (z0 + .20, .004))]); p.add(v, f, 'amber', GLOW, 'head')
    for sd in (1, -1): d = V((sd * .40, -.92, 0)).normalized(); c = V((sd * .042, -.094, 1.765)); v, f = ball(c, (.017, .008, .022), 8, 6); p.add(v, f, 'black', LEATHER, 'head'); v, f = tube([c + V((sd * .028, .004, .040)), c + V((-sd * .020, -.006, .024))], .006, 5); p.add(v, f, 'black', LEATHER, 'head')
    # the gas: the one thing it would rather you did not see
    y = .245; v, f = loft([ring((0, y, z), r, r, 20) for z, r in ((1.02, .03), (1.03, .095), (1.07, .128), (1.40, .128), (1.45, .095), (1.475, .035), (1.50, .030))]); p.add(v, f, ['red' if 1.06 < q.z < 1.41 else 'copper' for q in v], [COPPER] * len(v), 'chest')
    for z in (1.10, 1.375): band(p, z, .130, .130, .026, 'brass', BRASS, 'chest', y, 20, .008)
    c = V((0, y + .128, 1.24)); disc(p, c, (0, 1, 0), .058, .022, 'brass', BRASS, 'chest', 18); disc(p, c + V((0, .020, 0)), (0, 1, 0), .045, .008, 'amber', GLOW, 'chest', 16); v, f = tube([(-.045, y, 1.515), (.045, y, 1.515)], .014, 8); p.add(v, f, 'brass', BRASS, 'chest')
    v, f = tube([(0, y, 1.49), (-.05, y - .01, 1.56), (-.10, .14, 1.60), (-.085, .06, 1.60), (-.05, .03, 1.60)], .013, 7); p.add(v, f, 'leatherd', LEATHER, 'chest'); [strap(p, [(sd * .09, -.10, 1.30), (sd * .11, -.06, 1.40), (sd * .12, .02, 1.50), (sd * .09, .12, 1.42)], .028, 'leatherd', LEATHER, .012, 14, .005, S) for sd in (1, -1)]
