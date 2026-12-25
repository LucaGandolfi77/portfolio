"""Four legs, no legs, eight legs, wings and one insufferable cat. Each kind has its own small skeleton and clips."""
import math
from mathutils import Vector, Matrix
from lib import *

def P(**k): return {n.replace('_', '.') if n[-2:] in ('_L', '_R') else n: v for n, v in k.items()}

# ------------------------------------------------------------------ long low beasts: crocodiles and their betters
def quad_bones(s=1.0, h=0.62, L=1.15):
    """hips at the origin of the body, heading -Y. s scales, h leg height, L trunk length"""
    b = {'root': ((0, L / 2, h), (0, L / 2 - 0.1, h), None), 'hips': ((0, L / 2, h), (0, L * 0.12, h), 'root'), 'chest': ((0, L * 0.12, h), (0, -L / 2, h), 'hips'),
         'neck': ((0, -L / 2, h), (0, -L / 2 - 0.22, h + 0.08), 'chest'), 'head': ((0, -L / 2 - 0.22, h + 0.08), (0, -L / 2 - 0.75, h + 0.06), 'neck'), 'jaw': ((0, -L / 2 - 0.24, h + 0.02), (0, -L / 2 - 0.72, h - 0.04), 'head'),
         'tail1': ((0, L / 2, h), (0, L / 2 + 0.4, h - 0.06), 'root'), 'tail2': ((0, L / 2 + 0.4, h - 0.06), (0, L / 2 + 0.8, h - 0.18), 'tail1'), 'tail3': ((0, L / 2 + 0.8, h - 0.18), (0, L / 2 + 1.25, h - 0.28), 'tail2')}
    for x, n in ((1, 'L'), (-1, 'R')):
        for q, y, p in (('f', -L / 2 + 0.08, 'chest'), ('b', L / 2 - 0.02, 'root')):
            X = x * (0.24 + 0.05 * h)
            b[f'{q}up.{n}'] = ((X, y, h - 0.02), (X * 1.12, y + (0.06 if q == 'f' else -0.05), h * 0.52), p)
            b[f'{q}lo.{n}'] = ((X * 1.12, y + (0.06 if q == 'f' else -0.05), h * 0.52), (X * 1.15, y - 0.02, 0.07), f'{q}up.{n}')
            b[f'{q}ft.{n}'] = ((X * 1.15, y - 0.02, 0.07), (X * 1.18, y - 0.17, 0.02), f'{q}lo.{n}')
    return {k: (Vector(a) * s, Vector(c) * s, p) for k, (a, c, p) in b.items()}

QKINDS = dict(fup='limb', bup='limb', flo='knee', blo='knee', fft='foot', bft='foot', jaw='jaw')
def quad_rig(name, **k): return make_rig(name, quad_bones(**k))

def scales_row(p, pts, bone, c, k, w=0.05, h=0.07):
    for q in pts:
        v, f = loft([[Vector(q) + Vector((-w * .5, -w, -0.02)), Vector(q) + Vector((w * .5, -w, -0.02)), Vector(q) + Vector((w * .5, w, -0.02)), Vector(q) + Vector((-w * .5, w, -0.02))], [Vector(q) + Vector((0, w * 0.6, h))] * 4], True, False, False)
        p.add(v, f, c, k, bone)

def teeth(p, x0, y0, y1, z, up, bone, n=8, w=0.05, s=1.0, k=1.0):
    for i in range(n):
        t = i / (n - 1); y = y0 + (y1 - y0) * t; x = x0 * (1 - 0.45 * t)
        for sx in (1, -1):
            h = (0.05 + 0.02 * ((i * 7) % 3)) * (1 if up else -1) * k
            v, f = tube([(sx * x, y, z), (sx * x * 0.96, y, z + h)], [0.013 * k, 0.001], 5); p.add([Vector(q) * s for q in v], f, 'bone', EYE, bone)

def croc(p, h=0.30, L=1.25, s=1.0, skin='croc', gold=False):
    S = Soft(); f = -L / 2; q = lambda *v: Vector(v) * s
    S.cap('hips', q(0, L / 2, h + .02), q(0, 0.1, h + .04), .20 * s, .235 * s, (1.1, 1, .78)); S.cap('chest', q(0, 0.1, h + .04), q(0, f + .05, h + .03), .235 * s, .17 * s, (1.1, 1, .78))
    S.cap('neck', q(0, f, h + .03), q(0, f - .2, h + .07), .16 * s, .135 * s, (1.05, 1, .85))
    S.ell('head', q(0, f - .28, h + .10), (.145 * s, .16 * s, .085 * s)); S.cap('head', q(0, f - .34, h + .095), q(0, f - .80, h + .07), .098 * s, .055 * s, (1, 1, .5)); S.ell('head', q(0, f - .83, h + .085), (.055 * s, .045 * s, .035 * s))
    for x in (.07, -.07): S.ell('head', q(x, f - .30, h + .175), (.04 * s, .055 * s, .04 * s))
    S.cap('jaw', q(0, f - .24, h + .02), q(0, f - .78, h + .012), .088 * s, .045 * s, (1, 1, .42))
    S.cap('tail1', q(0, L / 2, h + .02), q(0, L / 2 + .4, h - .04), .185 * s, .13 * s, (.95, 1, .95)); S.cap('tail2', q(0, L / 2 + .4, h - .04), q(0, L / 2 + .8, h - .13), .125 * s, .085 * s, (.75, 1, 1)); S.cap('tail3', q(0, L / 2 + .8, h - .13), q(0, L / 2 + 1.35, h - .20), .08 * s, .02 * s, (.6, 1, 1))
    B = quad_bones(s=s, h=h, L=L)
    for n in ('f', 'b'):
        for b_, r0, r1 in ((f'{n}up.L', .085, .062), (f'{n}lo.L', .058, .042)): S.cap(b_, B[b_][0], B[b_][1], r0 * s, r1 * s)
        a, c = B[f'{n}ft.L'][0], B[f'{n}ft.L'][1]
        for dx in (-.05, 0, .05): S.cap(f'{n}ft.L', Vector((a.x, a.y, .035 * s)), c + Vector((dx * s, -abs(dx) * 0 * s, .012 * s)), .034 * s, .016 * s)
    S.mirror()
    base, belly = col(skin), (0.42, 0.40, 0.22)
    def paint(v, b):
        t = max(0, min(1, (v.z / s - (h - .10)) / .12)); n = .75 + .35 * math.sin(v.y / s * 26) * math.sin(v.x / s * 30 + 1)
        return (tuple(belly[i] * (1 - t) + base[i] * t * n for i in range(3)), SCALE)
    J = S.split('jaw'); J.into(p, lambda v, b: ((.30, .05, .05) if v.z > (h + .035) * s else belly, SCALE), voxel=.02 * s, tris=260, smooth=2)
    S.into(p, paint, voxel=.024 * s, tris=2300, soft=.07 * s, smooth=4)
    for bone, y0, y1, zz, n in (('chest', f + .05, .05, h + .205, 5), ('hips', .12, L / 2, h + .205, 5), ('tail1', L / 2 + .06, L / 2 + .4, h + .16, 4), ('tail2', L / 2 + .46, L / 2 + .8, h + .05, 4), ('tail3', L / 2 + .86, L / 2 + 1.2, h - .06, 4)):
        for x in ((.075, -.075) if 'tail' not in bone else (.045, -.045) if bone == 'tail1' else (0,)):
            pts = [q(x, y0 + (y1 - y0) * i / (n - 1), zz - (.10 * i / (n - 1) if 'tail' in bone else 0) - (.02 if x else 0)) for i in range(n)]
            scales_row(p, pts, bone, 'gold' if gold else (base[0] * .7, base[1] * .7, base[2] * .7), GOLD if gold else SCALE, .05 * s, .065 * s)
    teeth(p, .078, f - .42, f - .80, h + .065, False, 'head', 7, s=s); teeth(p, .068, f - .40, f - .76, h + .03, True, 'jaw', 6, s=s)
    for x in (.088, -.088): v, fc = ball(q(x, f - .325, h + .185), .024 * s, 8, 6); p.add(v, fc, (1, .75, .15), GLOW, 'head')
    if gold:  # jewels hung on a temple crocodile (Herodotus, 2.69)
        for n in 'LR':
            for w_ in ('f', 'b'):
                a, c = B[f'{w_}lo.{n}'][0], B[f'{w_}lo.{n}'][1]; d = (c - a).normalized(); m = a.lerp(c, .75)
                v, fc = tube([m - d * .035 * s, m + d * .035 * s], .068 * s, 12, cap=False); p.add(v, fc, 'gold', GOLD, f'{w_}lo.{n}')
        rr = []
        for y, r in ((f - .02, .20), (f - .10, .185)): rr.append(ring(q(0, y, h + .05), r * 1.1 * s, r * .92 * s, 20, 'y'))
        v, fc = loft(rr, True, False, False); p.add(v, fc + [t[::-1] for t in fc], ['gold' if i % 2 else 'lapis' for i in range(len(v))], GOLD, 'neck')

def herald(p, s=1.0, ammit=False):
    """crocodile before, lion in the middle, hippopotamus behind"""
    h, L, f = .78, 1.25, -.625; q = lambda *v: Vector(v) * s; S = Soft()
    S.ell('hips', q(0, .42, h + .02), (.36 * s, .40 * s, .34 * s)); S.cap('hips', q(0, .4, h), q(0, .0, h + .04), .30 * s, .28 * s); S.cap('chest', q(0, 0, h + .04), q(0, f + .1, h + .08), .27 * s, .29 * s, (1, 1, 1.08))
    S.cap('neck', q(0, f + .08, h + .14), q(0, f - .2, h + .20), .23 * s, .17 * s)
    S.ell('head', q(0, f - .30, h + .24), (.17 * s, .18 * s, .12 * s)); S.cap('head', q(0, f - .36, h + .23), q(0, f - .92, h + .17), .125 * s, .068 * s, (1, 1, .55)); S.ell('head', q(0, f - .95, h + .19), (.07 * s, .055 * s, .045 * s))
    for x in (.09, -.09): S.ell('head', q(x, f - .36, h + .335), (.045 * s, .06 * s, .045 * s))
    S.cap('jaw', q(0, f - .26, h + .12), q(0, f - .88, h + .085), .115 * s, .055 * s, (1, 1, .42))
    S.cap('tail1', q(0, .6, h), q(0, 1.0, h - .06), .13 * s, .08 * s); S.cap('tail2', q(0, 1.0, h - .06), q(0, 1.4, h - .18), .075 * s, .045 * s); S.cap('tail3', q(0, 1.4, h - .18), q(0, 1.8, h - .28), .045 * s, .02 * s)
    B = quad_bones(s=s, h=h, L=L)
    for b_, r0, r1 in (('fup.L', .135, .085), ('flo.L', .085, .062), ('bup.L', .19, .13), ('blo.L', .13, .115)): S.cap(b_, B[b_][0], B[b_][1], r0 * s, r1 * s)
    a = B['fft.L'][0]
    for dx in (-.07, 0, .07): S.cap('fft.L', Vector((a.x + dx * .5 * s, a.y, .055 * s)), Vector((a.x + dx * s, a.y - .16 * s, .04 * s)), .055 * s, .042 * s)
    a = B['bft.L'][0]; S.cap('bft.L', Vector((a.x, a.y, .07 * s)), Vector((a.x, a.y - .1 * s, .05 * s)), .12 * s, .10 * s, (1, 1, .7))
    S.mirror()
    green, tawny, hippo = ((.13, .20, .08), (.62, .36, .13), (.23, .15, .17)) if not ammit else ((.05, .13, .09), (.72, .34, .08), (.10, .055, .085))
    mx = lambda a, b, t: tuple(a[i] * (1 - t) + b[i] * t for i in range(3))
    def paint(v, b):
        y = v.y / s
        if b in ('head', 'jaw'): return (mx(green, (.5, .48, .28), max(0, min(1, (h + .10 - v.z / s) / .1))), SCALE)
        t = max(0, min(1, (y - .05) / .35))
        return (mx(tawny, hippo, t), FUR if t < .5 else MATT)
    J = S.split('jaw'); J.into(p, lambda v, b: ((.32, .05, .05) if v.z > (h + .125) * s else (.42, .40, .22), SCALE), voxel=.024 * s, tris=300, smooth=2)
    S.into(p, paint, voxel=.03 * s, tris=3400, soft=.09 * s, smooth=5)
    # mane: two collars of locks
    for ringn, (y, r, ln, n) in enumerate(((f - .13, .20, .30, 16), (f + .02, .26, .34, 18), (f + .18, .28, .30, 16))):
        for i in range(n):
            a = 2 * math.pi * i / n + ringn * .2
            o = Vector((math.cos(a) * r, y, h + .16 + math.sin(a) * r * 1.0)); d = Vector((math.cos(a) * .55, .85, math.sin(a) * .5 - .25)).normalized()
            v, fc = tube([o, o + d * ln * .5 + Vector((math.cos(a) * .06, 0, math.sin(a) * .06)), o + d * ln], [.062, .055, .004], 5, .6)
            p.add([t * s for t in v], fc, mx((.42, .16, .05), (.20, .07, .03), (i % 3) / 2) if not ammit else mx((.10, .09, .32), (.95, .55, .12), (i % 3) / 2), GOLD if ammit and i % 3 == 2 else FUR, {'chest': .6, 'neck': .4} if ringn else 'neck')
    teeth(p, .098, f - .46, f - .92, h + .16, False, 'head', 8, s=s, k=1.35); teeth(p, .088, f - .44, f - .87, h + .11, True, 'jaw', 7, s=s, k=1.3)
    for x in (.108, -.108): v, fc = ball(q(x, f - .385, h + .345), .030 * s, 10, 7); p.add(v, fc, (1, .35, .05) if not ammit else 'glow', GLOW, 'head')
    # usekh of the scales, gold greaves
    rr = [ring(q(0, y, h + .10), r * s, r * 1.05 * s, 26, 'y') for y, r in ((f + .16, .315), (f + .10, .335), (f + .04, .335), (f - .0, .31))]
    v, fc = loft(rr, True, False, False); p.add(v, fc + [t[::-1] for t in fc], [('gold', 'lapis', 'carnelian', 'gold')[i // 26] for i in range(len(v))], GOLD, 'chest')
    for n in 'LR':
        a, c = B[f'flo.{n}'][0], B[f'flo.{n}'][1]; d = (c - a).normalized(); m = a.lerp(c, .55); v, fc = tube([m - d * .10 * s, m - d * .05 * s, m + d * .10 * s], [.088 * s, .098 * s, .088 * s], 14, cap=False); p.add(v, fc, 'gold', GOLD, f'flo.{n}')
    v, fc = ball(q(0, 1.82, h - .28), .06 * s, 8, 6); p.add(v, fc, (.3, .11, .04), FUR, 'tail3')
    if ammit:  # a disc of scales between the ears
        v, fc = ball(q(0, f - .22, h + .52), .13 * s, 16, 10); p.add(v, fc, (1, .5, .12), GLOW, 'head')

def quad_moves(A, heavy=True):
    C = A.clip; Z = P(root=(0, 0, 0), jaw=(4,), tail1=(0,), tail2=(0,), tail3=(0,))
    m = lambda *a: merge(Z, *a)
    C('ready', [(0, Z), (1.0, m(P(chest=(1.5,), neck=(-2,), jaw=(9,), tail1=(0, 0, 10), tail2=(0, 0, 12), tail3=(0, 0, 14)))), (2.0, m(P(tail1=(0, 0, -10), tail2=(0, 0, -12), tail3=(0, 0, -14)))), (2.8, Z)])
    def step(a, k): return P(fup_L=(a,), flo_L=(max(0, -a) * 1.2 + k,), bup_R=(a,), blo_R=(max(0, -a) + k,), fup_R=(-a,), flo_R=(max(0, a) * 1.2,), bup_L=(-a,), blo_L=(max(0, a),), tail1=(0, 0, a * .5), tail2=(0, 0, a * .6), tail3=(0, 0, a * .7), hips=(0, 0, a * .15), chest=(0, 0, -a * .2), neck=(0, 0, a * .15))
    C('walk', [(0, m(step(26, 0))), (.28, m(step(4, 34))), (.56, m(step(-26, 0))), (.84, m(step(-4, 0), P(flo_R=(34,), blo_L=(34,)))), (1.12, m(step(26, 0)))])
    G1 = m(P(fup_L=(50,), fup_R=(42,), flo_L=(10,), flo_R=(14,), bup_L=(-42,), bup_R=(-36,), blo_L=(16,), blo_R=(16,), chest=(-10,), neck=(6,), head=(-6,), jaw=(16,), tail1=(18,), tail2=(10,)), {'air': .10})
    G2 = m(P(fup_L=(-34,), fup_R=(-28,), flo_L=(40,), flo_R=(36,), bup_L=(44,), bup_R=(38,), blo_L=(34,), blo_R=(30,), chest=(14,), neck=(-8,), head=(-4,), jaw=(8,), tail1=(-6,)))
    C('run', [(0, G1), (.22, G2), (.44, G1)])
    CR = m(P(chest=(-10,), hips=(-6,), neck=(-22, 0, 16), head=(-16, 0, 6), jaw=(42,), fup_L=(-14,), flo_L=(24,), fup_R=(-14,), flo_R=(24,), bup_L=(16,), blo_L=(30,), bup_R=(16,), blo_R=(30,), tail1=(-20,)))
    BT = m(P(chest=(8,), neck=(16, 0, -8), head=(8, 0, -4), jaw=(0,), fup_L=(34,), fup_R=(30,), bup_L=(-26,), bup_R=(-26,), tail1=(16,)))
    C('bite', [(0, Z), (.6, CR), (.8, CR), (.92, merge(BT, P(jaw=(44,)))), (1.0, BT), (1.4, BT), (2.4, Z)])
    C('snap', [(0, Z), (.6, merge(CR, P(neck=(-14, 0, -30), head=(-8, 0, -14)))), (.9, merge(BT, P(jaw=(46,), neck=(10, 0, 10)))), (1.0, merge(BT, P(neck=(12, 0, 24)))), (1.4, merge(BT, P(neck=(8, 0, 20)))), (2.4, Z)])
    TW = m(P(hips=(0, 0, 24), chest=(0, 0, 20), neck=(-4, 0, 30), tail1=(-12, 0, 44), tail2=(-6, 0, 40), tail3=(0, 0, 34), jaw=(20,)), {'spin': (0, 0, 26)})
    TS = m(P(hips=(0, 0, -20), chest=(0, 0, -20), tail1=(-4, 0, -34), tail2=(0, 0, -30), tail3=(0, 0, -26), jaw=(30,)))
    C('tail', [(0, Z), (.6, TW), (.8, TW), (.9, merge(TW, {'spin': (0, 0, -100)})), (1.0, merge(TS, {'spin': (0, 0, -200)})), (1.2, merge(TS, {'spin': (0, 0, -330)})), (1.4, m({'spin': (0, 0, -360)})), (2.4, m({'spin': (0, 0, -360)}))])
    UP = m(P(chest=(-34,), hips=(-14,), neck=(-20,), head=(12,), jaw=(40,), fup_L=(40,), fup_R=(30,), flo_L=(60,), flo_R=(54,), bup_L=(20,), blo_L=(20,), bup_R=(20,), blo_R=(20,), tail1=(-20,)))
    DN = m(P(chest=(16,), hips=(4,), neck=(-16,), head=(-10,), jaw=(34,), fup_L=(20,), fup_R=(20,), flo_L=(10,), flo_R=(10,), bup_L=(-10,), bup_R=(-10,)))
    C('quake', [(0, Z), (.6, UP), (.85, UP), (1.0, DN), (1.4, DN), (2.4, Z)])
    C('charge', [(0, Z), (.4, merge(CR, P(jaw=(10,), neck=(14,), head=(-14,), fup_R=(30,), flo_R=(60,)))), (.65, merge(CR, P(jaw=(20,), neck=(14,), head=(-14,), fup_R=(-20,), flo_R=(20,)))), (.9, merge(CR, P(jaw=(14,), neck=(16,), head=(-16,)))), (1.0, G1), (1.1, G2), (1.2, G1), (1.3, G2), (1.4, G1), (2.4, Z)])
    C('pounce', [(0, Z), (.7, merge(CR, P(fup_L=(10,), fup_R=(10,), flo_L=(50,), flo_R=(50,)))), (1.0, merge(UP, {'air': .5})), (1.2, merge(G1, {'air': .7})), (1.35, merge(DN, P(jaw=(50,)))), (1.4, DN), (2.4, Z)])
    C('hit', [(0, Z), (.08, m(P(neck=(-14, 0, 18), head=(-10, 0, 14), chest=(-4, 0, 6), jaw=(26,)))), (.36, Z)])
    SG = m(P(chest=(14, 6, 0), neck=(20, 14, 0), head=(18, 10, 0), jaw=(26,), fup_L=(-24,), flo_L=(60,), fup_R=(-18,), flo_R=(52,), bup_L=(8,), blo_L=(20,), bup_R=(8,), blo_R=(20,)))
    C('stagger', [(0, Z), (.25, SG), (.8, merge(SG, P(head=(20, -14, 0), neck=(22, -10, 0)))), (1.4, SG)])
    C('roar', [(0, Z), (.35, SG), (.5, merge(UP, P(neck=(-34,), head=(-14,), jaw=(50,)))), (1.1, merge(UP, P(neck=(-30, 0, 14), head=(-18, 0, 6), jaw=(48,)))), (1.5, Z)])
    C('emerge', [(0, m(P(jaw=(50,), neck=(-30,), chest=(-24,)), {'free': True, 'root': (0, 0, -.5)})), (.3, merge(UP, {'air': .3})), (.55, Z)])
    D = m(P(neck=(20, 20, 20), head=(10, 30, 10), jaw=(20,), fup_L=(-10, 60, 0), flo_L=(40,), fup_R=(-10, 60, 0), flo_R=(40,), bup_L=(10, 50, 0), blo_L=(40,), bup_R=(10, 50, 0), blo_R=(40,)))
    C('death', [(0, Z), (.3, UP), (.9, merge(D, {'spin': (0, 60, 0)})), (1.6, merge(D, {'spin': (0, 82, 0)}))])

# ------------------------------------------------------------------ serpents
SEG = 12
def snake_bones(s=1.0, up=5):
    """a tail coiled on the ground and a neck that stands up: seg0..seg11 then head, jaw"""
    pts = []
    for i in range(SEG + 1):
        if i <= SEG - up:
            t = i / (SEG - up); a = 2.6 * math.pi * (1 - t) ** 1.0 + 0.0; r = .28 + .62 * (1 - t) * .9
            pts.append(Vector((math.sin(a) * r * .95, math.cos(a) * r * .9 + .05, .14)))
        else:
            t = (i - (SEG - up)) / up; pts.append(Vector((0, .33 - .10 * math.sin(t * 3.1) - t * .42, .14 + t * 1.25)))
    b = {'root': ((0, 0, .14), (0, -.1, .14), None)}
    for i in range(SEG - up - 1, -1, -1):   # tail hangs from the root
        b[f'tail{i}'] = (pts[i + 1], pts[i], 'root' if i == SEG - up - 1 else f'tail{i + 1}')
    for i in range(SEG - up, SEG): b[f'seg{i}'] = (pts[i], pts[i + 1], 'root' if i == SEG - up else f'seg{i - 1}')
    e = pts[-1]; b['head'] = (e, e + Vector((0, -.34, -.03)), f'seg{SEG - 1}'); b['jaw'] = (e + Vector((0, -.03, -.05)), e + Vector((0, -.30, -.11)), 'head')
    return {k: (Vector(a) * s, Vector(c) * s, p) for k, (a, c, p) in b.items()}, [q * s for q in pts]

def snake(p, s=1.0, hood=True, c1=(.10, .20, .08), c2='gold', belly=(.62, .50, .24), up=5, thick=1.0, crown=False, stone=False, tris=2600):
    B, pts = snake_bones(s, up); n = 14; per = 5; path, rad, wt = [], [], []
    N = SEG * per
    def at(u):
        i = min(SEG - 1, int(u)); t = u - i; g = lambda j: pts[max(0, min(SEG, j))]
        a, b_, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        return 0.5 * ((2 * b_) + (c - a) * t + (2 * a - 5 * b_ + 4 * c - d) * t * t + (3 * b_ - a - 3 * c + d) * t ** 3)
    for k in range(N + 1):
        u = k / per; path.append(at(u)); w = u / SEG
        r = (.018 + .115 * min(1, w * 3.0) - .035 * max(0, (w - .7) / .3)) * s * thick; rad.append(r)
        i = min(SEG - 1, int(u)); t = u - i; nm = lambda j: (f'tail{j}' if j < SEG - up else f'seg{j}')
        j = min(SEG - 1, i + 1) if t > .5 else max(0, i - 1); x = abs(t - .5); wt.append({nm(i): 1 - x} | ({nm(j): x} if j != i else {}))
        if j == i: wt[-1] = {nm(i): 1.0}
    rings, C, W = [], [], []
    for k, q in enumerate(path):
        d = path[min(k + 1, N)] - path[max(k - 1, 0)]; d.normalize(); side = Vector((0, 0, 1)).cross(d) if abs(d.z) < .8 else Vector((1, 0, 0)); side = (side - d * side.dot(d)).normalized(); upv = d.cross(side).normalized()
        if side.x < 0 and abs(d.z) >= .8: side = -side; upv = -upv
        w = k / N; hd = max(0, math.sin((w - .74) / .24 * math.pi)) ** 1.2 if hood and .74 < w < .98 else 0
        row = []
        for j in range(n):
            a = 2 * math.pi * j / n
            row.append(q + side * math.cos(a) * rad[k] * (1 + hd * 2.3) + upv * math.sin(a) * rad[k] * (1 - hd * .35)); 
            front = (upv * math.sin(a)).dot(Vector((0, -1, 0))) if d.z > .5 else -(upv * math.sin(a)).z
            C.append(col(belly) if front > .62 else col(c2) if (k % 6 < 2) else col(c1))
        rings.append(row); W += [wt[k]] * n
    v, f = loft(rings); W += [wt[0], wt[-1]]; C += [col(c1)] * 2
    p.add(v, f, C, STONE if stone else SCALE, W)
    if hood:   # the painted chest of a cobra
        for i in range(5):
            k = int(N * (.79 + i * .035)); q = path[k]; r = rad[k]; v, f = box(q + Vector((0, -r * .80, 0)), (r * (2.2 - abs(i - 2) * .5), r * .35, .045 * s), bevel=.008 * s); p.add(v, f, ('lapis', 'gold', 'carnelian', 'gold', 'lapis')[i], GOLD if i % 2 else FAIENCE, f'seg{min(SEG - 1, int(k / per))}')
    e = pts[-1]; S = Soft(); q = lambda *a: e + Vector(a) * s
    S.ell('head', q(0, -.06, .02), (.115 * s * thick, .15 * s, .075 * s * thick)); S.cap('head', q(0, -.12, .01), q(0, -.30, -.02), .078 * s * thick, .045 * s * thick, (1, 1, .6)); S.cap('jaw', q(0, -.05, -.055), q(0, -.28, -.075), .070 * s * thick, .038 * s * thick, (1, 1, .4))
    for x in (.065, -.065): S.cap('head', q(x * thick, -.10, .06), q(x * thick * .8, -.2, .04), .024 * s, .015 * s)
    J = S.split('jaw'); J.into(p, lambda v_, b: ((.35, .05, .06) if v_.z > e.z - .055 * s else col(belly), STONE if stone else SCALE), voxel=.012 * s * max(1, thick), tris=120, smooth=2)
    S.into(p, lambda v_, b: ((col(c2) if v_.z > e.z + .055 * s else col(c1)) if b == 'head' else col(belly), STONE if stone else SCALE), voxel=.012 * s * max(1, thick), tris=520, soft=.03 * s, smooth=3)
    for x in (1, -1):
        v, f = ball(q(x * .082 * thick, -.135, .035), .022 * s * thick, 8, 6); p.add(v, f, (1, .55, .08) if not stone else 'glowblue', GLOW, 'head')
        v, f = tube([q(x * .035 * thick, -.27, -.035), q(x * .034 * thick, -.275, -.12)], [.012 * s, .001], 6); p.add(v, f, 'bone', EYE, 'head')
    if crown: v, f = ball(q(0, -.02, .20), .10 * s, 14, 9); p.add(v, f, (1, .5, .1), GLOW, 'head')

SKINDS = {}
def snake_moves(A, up=5):
    C = A.clip; segs = [f'seg{i}' for i in range(SEG - up, SEG)]; tails = [f'tail{i}' for i in range(SEG - up)]
    def S(bend=(0,) * 5, yaw=(0,) * 5, head=(0, 0, 0), jaw=8, t=0, lean=(0,) * 5, **k):
        d = {s: (bend[i % 5], lean[i % 5], yaw[i % 5]) for i, s in enumerate(segs)}
        d.update({s: (0, 0, math.sin(t + i * 1.1) * 7) for i, s in enumerate(tails)}); d['head'] = head; d['jaw'] = (jaw,); d.update(k); return d
    Z = S()
    C('ready', [(i * .5, S(bend=(0, 2, -2, 3, -3), lean=tuple(6 * math.sin(i * math.pi / 2 + j * .8) for j in range(5)), t=i * math.pi / 2, jaw=6 + 3 * (i % 2))) for i in range(5)])
    C('walk', [(i * .22, S(bend=(10, 8, 4, -6, -10), lean=tuple(9 * math.sin(i * math.pi / 2 + j * 1.0) for j in range(5)), t=i * math.pi / 2, head=(-4, 0, 0))) for i in range(5)])
    BK = S(bend=(-14, -16, -10, 14, 24), head=(10, 0, 0), jaw=40, t=1); ST = S(bend=(44, 32, 14, -16, -34), head=(-24, 0, 0), jaw=4, t=2)
    C('bite', [(0, Z), (.55, BK), (.82, merge(BK, S(bend=(-18, -18, -12, 16, 26), head=(12, 0, 0), jaw=52, t=1))), (.95, merge(ST, {'jaw': (54,)})), (1.02, ST), (1.4, ST), (2.4, Z)])
    C('snap', [(0, Z), (.6, S(bend=(-8, -8, 0, 10, 14), lean=(14, 16, 14, 8, 0), head=(6, 0, 20), jaw=44)), (.95, S(bend=(34, 26, 8, -10, -26), lean=(-8, -10, -8, 0, 0), head=(-20, 0, -10), jaw=50)), (1.02, S(bend=(38, 28, 8, -10, -28), lean=(-10, -12, -8, 0, 0), head=(-22, 0, -14), jaw=4)), (1.4, ST), (2.4, Z)])
    C('spit', [(0, Z), (.6, S(bend=(-16, -16, -8, 10, 20), head=(6, 0, 0), jaw=10)), (.9, S(bend=(-18, -16, -8, 12, 22), head=(2, 0, 0), jaw=30)), (1.0, S(bend=(18, 14, 4, -10, -18), head=(-12, 0, 0), jaw=56)), (1.4, S(bend=(14, 10, 4, -8, -14), head=(-10, 0, 0), jaw=40)), (2.4, Z)])
    lash = lambda a, **k: merge(S(bend=(30, 24, 10, -20, -24), lean=(0,) * 5, head=(-10, 0, 0), jaw=30), {'spin': (0, 0, a)}, k)
    C('tail', [(0, Z), (.6, lash(40)), (.8, lash(50)), (1.0, lash(-160)), (1.2, lash(-300)), (1.4, merge(Z, {'spin': (0, 0, -360)})), (2.4, merge(Z, {'spin': (0, 0, -360)}))])
    RR = S(bend=(-10, -10, -8, 4, 10), head=(-26, 0, 0), jaw=56)
    C('roar', [(0, Z), (.35, S(bend=(26, 26, 20, 10, 0), head=(20, 0, 0), jaw=6)), (.5, RR), (.8, merge(RR, {'head': (-26, 0, 14)})), (1.1, merge(RR, {'head': (-26, 0, -14)})), (1.5, Z)])
    C('quake', [(0, Z), (.6, RR), (.85, RR), (1.0, S(bend=(40, 36, 24, 6, -20), head=(-20, 0, 0), jaw=40)), (1.4, S(bend=(40, 36, 24, 6, -20), head=(-20, 0, 0), jaw=40)), (2.4, Z)])
    C('beam', [(0, Z), (.6, S(bend=(-12, -10, -4, 8, 14), head=(0, 0, 0), jaw=8)), (1.0, S(bend=(4, 4, 0, -2, -4), head=(-4, 0, 0), jaw=54)), (1.4, S(bend=(4, 4, 0, -2, -4), head=(-4, 0, 0), jaw=54)), (2.4, Z)])
    C('hit', [(0, Z), (.08, S(bend=(-10, -8, -4, 6, 10), lean=(10, 10, 6, 0, 0), head=(-10, 0, 20), jaw=30)), (.36, Z)])
    SG = S(bend=(26, 34, 34, 26, 10), lean=(10, 12, 10, 0, 0), head=(20, 20, 0), jaw=24)
    C('stagger', [(0, Z), (.25, SG), (.8, merge(SG, {'head': (24, -20, 0)})), (1.4, SG)])
    C('emerge', [(0, merge(BK, {'root': (0, 0, -1.4 * 1.0)})), (.35, merge(RR, {'root': (0, 0, 0)})), (.55, Z)])
    C('death', [(0, Z), (.3, RR), (.8, S(bend=(50, 40, 20, 0, -10), lean=(20, 20, 10, 0, 0), head=(0, 30, 0), jaw=30)), (1.6, S(bend=(82, 12, 2, -2, -4), lean=(24, 8, 4, 0, 0), head=(0, 50, 0), jaw=18))])

# ------------------------------------------------------------------ scorpion
def scorp_bones():
    b = {'root': ((0, .1, .34), (0, 0, .34), None), 'body': ((0, .1, .34), (0, -.45, .36), 'root')}
    t = [(0, .25, .36), (0, .58, .44), (0, .82, .68), (0, .84, 1.0), (0, .62, 1.24), (0, .30, 1.26)]
    for i in range(5): b[f'st{i}'] = (t[i], t[i + 1], 'root' if i == 0 else f'st{i - 1}')
    b['sting'] = (t[5], (0, .05, 1.10), 'st4')
    for x, n in ((1, 'L'), (-1, 'R')):
        b[f'claw.{n}'] = ((x * .20, -.38, .34), (x * .52, -.62, .34), 'body'); b[f'pinc.{n}'] = ((x * .52, -.62, .34), (x * .40, -1.02, .32), f'claw.{n}')
        for i in range(4):
            y = -.26 + i * .17; b[f'leg{i}.{n}'] = ((x * .20, y, .34), (x * .56, y * 1.35, .52), 'root'); b[f'shn{i}.{n}'] = ((x * .56, y * 1.35, .52), (x * .84, y * 1.75, .02), f'leg{i}.{n}')
    return {k: (Vector(a), Vector(c), p) for k, (a, c, p) in b.items()}
CKINDS = dict(claw='yaw', pinc='yaw', leg0='yaw', leg1='yaw', leg2='yaw', leg3='yaw')
def scorpion(p):
    c, c2 = (.20, .09, .045), (.48, .24, .08)
    B = scorp_bones()
    for i in range(6):
        y = -.42 + i * .13; r = .20 + .055 * math.sin((i + .7) / 6.2 * math.pi); v, f = ball((0, y, .36), (r, .105, .125), 12, 7); p.add(v, f, c if i % 2 else c2, FAIENCE, 'body')
    v, f = ball((0, -.44, .37), (.17, .13, .10), 12, 7); p.add(v, f, c, FAIENCE, 'body')
    for x in (.05, -.05): v, f = ball((x, -.545, .42), .022, 8, 6); p.add(v, f, 'glow', GLOW, 'body')
    for i in range(5):
        a, d, _ = B[f'st{i}']; m = (a + d) / 2; L = (d - a).length
        v, f = tube([a.lerp(d, .06), a.lerp(d, .35), a.lerp(d, .8), a.lerp(d, .98)], [.06 - i * .005, .092 - i * .008, .088 - i * .008, .055 - i * .005], 10); p.add(v, f, c if i % 2 else c2, FAIENCE, f'st{i}')
    v, f = tube([(0, .30, 1.26), (0, .22, 1.27), (0, .12, 1.22), (0, .05, 1.10), (0, .05, 1.00)], [.05, .085, .065, .025, .002], 10); p.add(v, f, ['gold'] * 40 + ['red'] * 12, GOLD, 'sting')
    for x, n in ((1, 'L'), (-1, 'R')):
        a, d, _ = B[f'claw.{n}']; v, f = tube([a, a.lerp(d, .5) + Vector((0, 0, .06)), d], [.045, .062, .05], 8); p.add(v, f, c, FAIENCE, f'claw.{n}')
        a, d, _ = B[f'pinc.{n}']; v, f = ball(a.lerp(d, .3), (.095, .15, .075), 10, 7); p.add(v, f, c2, FAIENCE, f'pinc.{n}')
        for off in (.055, -.055): v, f = tube([a.lerp(d, .45) + Vector((off, 0, 0)), a.lerp(d, .75) + Vector((off * 1.5, 0, 0)), d + Vector((off * .3, 0, 0))], [.042, .032, .004], 7); p.add(v, f, 'gold', GOLD, f'pinc.{n}')
        for i in range(4):
            a, d, _ = B[f'leg{i}.{n}']; v, f = tube([a, d], [.036, .028], 6); p.add(v, f, c, FAIENCE, f'leg{i}.{n}'); a, d, _ = B[f'shn{i}.{n}']; v, f = tube([a, d], [.030, .006], 6); p.add(v, f, c2, FAIENCE, f'shn{i}.{n}')
def scorp_moves(A):
    C = A.clip; Z = {}
    st = lambda *a: {f'st{i}': (a[i],) for i in range(5)} | ({'sting': (a[5],)} if len(a) > 5 else {})
    legs = lambda t: {f'leg{i}.{n}': (0, 0, 15 * math.sin(t + i * math.pi + (0 if n == 'L' else math.pi))) for i in range(4) for n in 'LR'}
    claw = lambda a, b: {f'claw.{n}': (0, 0, a) for n in 'LR'} | {f'pinc.{n}': (0, 0, b) for n in 'LR'}
    C('ready', [(0, Z), (.8, merge(st(4, 4, 4, 0, -4, 0), claw(8, -6))), (1.6, Z)])
    C('walk', [(i * .1, merge(legs(i * math.pi / 2), claw(4 * (i % 2), 0))) for i in range(5)])
    W = merge(st(-14, -14, -10, -8, 0, 20), claw(20, -20), {'body': (-8,)}); H = merge(st(26, 30, 30, 20, 6, -20), claw(20, 10), {'body': (6,)})
    C('sting', [(0, Z), (.6, W), (.82, W), (1.0, H), (1.4, H), (2.4, Z)])
    C('pinch', [(0, Z), (.7, merge(claw(50, 30), {'body': (-6,)})), (1.0, merge(claw(-24, -14), {'body': (4,)})), (1.4, claw(-20, -14)), (2.4, Z)])
    C('hit', [(0, Z), (.08, merge(st(-10, -8, -6, 0, 0), {'body': (-10,)}, claw(24, 0))), (.36, Z)])
    S = merge(st(-20, -24, -10, 20, 20, 0), claw(40, 20), {'body': (8,)}); C('stagger', [(0, Z), (.25, S), (.8, merge(S, {'body': (4, 0, 0)})), (1.4, S)])
    C('emerge', [(0, merge(W, {'root': (0, 0, -.9)})), (.4, W), (.55, Z)])
    C('death', [(0, Z), (.3, W), (.9, merge(S, legs(1), {'spin': (0, 150, 0), 'root': (0, 0, .02)})), (1.4, merge(S, {'spin': (0, 178, 0), 'root': (0, 0, -.02)}))])

# ------------------------------------------------------------------ the ba: a bird with a human face
def ba_bones():
    b = {'root': ((0, 0, .42), (0, -.1, .42), None), 'body': ((0, .10, .36), (0, -.02, .56), 'root'), 'head': ((0, -.03, .60), (0, -.04, .84), 'body'), 'tail': ((0, .12, .34), (0, .42, .24), 'root')}
    for x, n in ((1, 'L'), (-1, 'R')):
        b[f'wing.{n}'] = ((x * .10, .0, .54), (x * .44, .04, .58), 'body'); b[f'tip.{n}'] = ((x * .44, .04, .58), (x * .92, .10, .54), f'wing.{n}'); b[f'leg.{n}'] = ((x * .05, .04, .30), (x * .05, .02, .02), 'root')
    return {k: (Vector(a), Vector(c), p) for k, (a, c, p) in b.items()}
BKINDS = dict(wing='flap', tip='flap')
def ba(p):
    import people as H
    S = Soft(); S.cap('body', (0, .10, .38), (0, -.02, .54), .115, .10, (1, 1, 1)); S.cap('head', (0, -.02, .58), (0, -.03, .66), .05, .05); S.ell('head', (0, -.03, .735), (.078, .092, .10)); S.ell('head', (0, -.075, .68), (.05, .05, .05)); S.cap('head', (0, -.115, .735), (0, -.14, .70), .012, .017)
    gl = lambda q, b: (((.80, .50, .28) if b == 'head' else ((.10, .45, .42) if math.sin(q.z * 90) > 0 else (.85, .62, .22))), MATT if b == 'head' else FUR)
    S.into(p, gl, voxel=.014, tris=900, smooth=3)
    q = Part(); H.eyes(q); 
    p.add([Vector((v.x * .95, v.y - .024, v.z - .985)) for v in q.v], q.f, q.c, q.k, 'head')
    q = Part(); H.wig(q, .14, c='black', braids=False); p.add([Vector((v.x * .95, v.y * .95 - .035, v.z * .95 - .895)) for v in q.v], q.f, q.c, q.k, 'head')
    for x, n in ((1, 'L'), (-1, 'R')):
        for i in range(10):
            t = i / 9; o = Vector((x * (.12 + .78 * t), .02 + .06 * t, .57 - .02 * t)); L = .30 + .10 * math.sin(t * 2.6); out = x * (.02 + .16 * t)
            v = [o + Vector((-.045, 0, .012)), o + Vector((.045, 0, .012)), o + Vector((out + .035, L, -.03)), o + Vector((out, L + .05, -.035)), o + Vector((out - .035, L, -.03))]
            f = [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)]; p.add(v, f, ['gold', 'gold', 'lapis', 'lapis', 'turquoise'], FUR, f'wing.{n}' if t < .42 else f'tip.{n}')
        v, f = tube([(x * .10, 0, .55), (x * .44, .03, .59), (x * .92, .09, .55)], [.036, .030, .008], 7); p.add(v, f, 'turquoise', FUR, [f'wing.{n}'] and [{f'wing.{n}': 1.0} if abs(q_.x) < .5 else {f'tip.{n}': 1.0} for q_ in v])
        v, f = tube([(x * .05, .04, .30), (x * .05, .02, .04), (x * .05, -.07, .015)], [.018, .012, .006], 6); p.add(v, f, 'gold', GOLD, f'leg.{n}')
    for i in range(5):
        a = (i - 2) * .16; v = [Vector((-.03, .14, .36)), Vector((.03, .14, .36)), Vector((math.sin(a) * .42 + .04, .52, .22)), Vector((math.sin(a) * .42 - .04, .52, .22))]; p.add(v, [(0, 1, 2, 3), (3, 2, 1, 0)], ['turquoise', 'turquoise', 'gold', 'gold'], FUR, 'tail')
def ba_moves(A):
    C = A.clip; fl = lambda a, b, z=0, k=0: {'wing.L': (0, a, 0), 'wing.R': (0, a, 0), 'tip.L': (0, b, 0), 'tip.R': (0, b, 0), 'root': (0, 0, z), 'body': (k,), 'leg.L': (-30,), 'leg.R': (-30,)}
    C('ready', [(0, fl(24, 10, .5)), (.35, fl(-10, -20, .56)), (.7, fl(-26, 10, .52)), (1.0, fl(24, 10, .5))])
    C('walk', [(0, fl(34, 14, .55, 16)), (.2, fl(-20, -26, .62, 16)), (.4, fl(-34, 16, .58, 16)), (.6, fl(34, 14, .55, 16))])
    C('death', [(0, fl(24, 10, .5)), (.5, fl(60, 40, .3, -30)), (1.4, fl(-50, -20, -.25, 60))])

# ------------------------------------------------------------------ Behemoth
def cat_bones():
    b = {'root': ((0, .10, .30), (0, 0, .30), None), 'body': ((0, .16, .22), (0, .0, .56), 'root'), 'chest': ((0, .0, .56), (0, -.05, .80), 'body'), 'head': ((0, -.06, .84), (0, -.10, 1.14), 'chest'),
         't0': ((0, .28, .12), (0, .55, .10), 'root'), 't1': ((0, .55, .10), (.18, .74, .16), 't0'), 't2': ((.18, .74, .16), (.38, .72, .40), 't1'), 't3': ((.38, .72, .40), (.42, .60, .62), 't2')}
    for x, n in ((1, 'L'), (-1, 'R')):
        b[f'arm.{n}'] = ((x * .13, -.06, .68), (x * .13, -.14, .36), 'chest'); b[f'paw.{n}'] = ((x * .13, -.14, .36), (x * .12, -.20, .04), f'arm.{n}'); b[f'ear.{n}'] = ((x * .10, -.07, 1.10), (x * .13, -.07, 1.24), 'head')
    return {k: (Vector(a), Vector(c), p) for k, (a, c, p) in b.items()}
TKINDS = dict(arm='limb', paw='fore')
def cat(p):
    """sitting like the statuette of a goddess, and aware of it"""
    S = Soft(); S.ell('root', (0, .16, .20), (.22, .24, .20)).cap('body', (0, .14, .26), (0, .0, .58), .20, .15).cap('chest', (0, .0, .56), (0, -.05, .76), .155, .115).cap('chest', (0, -.05, .74), (0, -.07, .88), .095, .088)
    S.ell('head', (0, -.09, .985), (.150, .135, .125)); S.ell('head', (0, -.19, .945), (.066, .055, .048)); S.ell('head', (0, -.235, .965), (.020, .014, .012))
    for x in (.055, -.055): S.ell('head', (x, -.165, .935), (.05, .05, .042))
    S.ell('root', (.17, .10, .16), (.10, .19, .16)); S.ell('root', (-.17, .10, .16), (.10, .19, .16)); S.cap('root', (.18, .0, .045), (.18, -.14, .035), .055, .045); S.cap('root', (-.18, .0, .045), (-.18, -.14, .035), .055, .045)
    S.cap('arm.L', (.115, -.05, .66), (.125, -.13, .36), .075, .052); S.cap('paw.L', (.125, -.13, .36), (.115, -.17, .06), .050, .042); S.ell('paw.L', (.115, -.20, .035), (.052, .065, .034)); S.mirror()
    T = cat_bones()
    for i in range(4): S.cap(f't{i}', T[f't{i}'][0], T[f't{i}'][1], .048 - i * .004, .046 - i * .005)
    blk = lambda q, b: (((.030, .026, .036) if q.z > .06 or b.startswith('t') else (.05, .045, .06)), FUR)
    S.into(p, blk, voxel=.015, tris=3000, smooth=4)
    for x, n in ((1, 'L'), (-1, 'R')):
        out = [(-.06, 0), (.06, 0), (.045, .09), (.0, .175), (-.045, .09)]
        for (sc, c, dy) in ((1, (.03, .026, .036), 0), (.62, (.42, .20, .20), -.006)):
            v, f = plate([(a * sc, b_ * sc + (.01 if sc < 1 else 0)) for a, b_ in out], .022, .004, 'y'); M = Matrix.Rotation(x * .22, 3, 'Y') @ Matrix.Rotation(x * .3, 3, 'Z')
            p.add([M @ q + Vector((x * .095, -.075 + dy, 1.075)) for q in v], f, c, FUR, f'ear.{n}')
        v, f = ball((x * .060, -.196, 1.003), (.036, .022, .034), 14, 9); p.add(v, f, (.95, .72, .06), GLOW, 'head'); v, f = ball((x * .061, -.214, 1.003), (.008, .010, .027), 8, 7); p.add(v, f, 'black', EYE, 'head')
        for k in range(3): v, f = tube([(x * .05, -.225, .945 + k * .008), (x * .20, -.235, .925 + k * .028)], [.0028, .0006], 4); p.add(v, f, 'white', LINEN, 'head')
    # gold ring in one ear, usekh, a monocle he claims to need
    v, f = tube([(.135 + math.cos(a) * .026, -.075, 1.155 + math.sin(a) * .026) for a in [i * math.pi / 5 for i in range(11)]], .006, 6, cap=False); p.add(v, f, 'gold', GOLD, 'ear.L')
    rr, C = [], []
    for i, (r, z, b_) in enumerate(((.098, .865, 'gold'), (.135, .825, 'gold'), (.135, .825, 'lapis'), (.172, .775, 'lapis'), (.172, .775, 'carnelian'), (.196, .735, 'carnelian'), (.196, .735, 'gold'), (.212, .705, 'gold'))): rr.append(ring((0, -.045 - i * .003, z), r * .86, r * .92, 24)); C += [b_] * 24
    v, f = loft(rr, True, False, False); p.add(v, [q[::-1] for q in f] + f, C, FAIENCE, 'chest')
    v, f = ball((0, -.235, .72), (.030, .012, .036), 10, 7); p.add(v, f, 'turquoise', FAIENCE, 'chest')
    v, f = tube([(-.060 + math.cos(a) * .044, -.226, 1.003 + math.sin(a) * .044) for a in [i * math.pi / 8 for i in range(17)]], .005, 6, cap=False); p.add(v, f, 'gold', GOLD, 'head')
def cat_moves(A):
    C = A.clip; t = lambda a, b: {'t1': (0, 0, a), 't2': (0, 0, b), 't3': (0, 0, b * 1.4)}
    C('ready', [(0, {}), (.7, merge(t(14, 18), {'head': (2, 4, 10), 'chest': (1,)})), (1.6, merge(t(-10, -8), {'head': (-2, -6, -14), 'ear.L': (0, 14, 0)})), (2.4, merge(t(8, 20), {'head': (0, 8, 0)})), (3.2, {})])
    C('talk', [(0, {}), (.4, {'arm.R': (56, 10, 0), 'paw.R': (50,), 'head': (-4, 8, 6), **t(10, 20)}), (.9, {'arm.R': (70, 20, 0), 'paw.R': (20,), 'head': (4, -6, -8), **t(-8, 10)}), (1.5, {'arm.R': (50, 6, 0), 'paw.R': (60,), 'head': (-2, 4, 8), **t(12, 24)}), (2.2, {})])
