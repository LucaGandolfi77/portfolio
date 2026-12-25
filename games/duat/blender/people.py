"""Everyone who stands on two legs. One skeleton and one set of clips for all of them; bodies, heads,
clothes and arms are assembled per character. Clothing follows New Kingdom painting: shendyt and long
pleated kilts, usekh collars, nemes, tripartite wigs, tall was-sceptres."""
import math
from mathutils import Vector, Matrix
from lib import *

ARM_OUT = 38  # the modelling pose holds the arms this far from the body
sh = Vector((0.185, 0.0, 1.455))
_d = Vector((math.sin(math.radians(ARM_OUT)), 0, -math.cos(math.radians(ARM_OUT))))
el = sh + _d * 0.285
wr = el + _d * 0.255
kn = wr + _d * 0.09
BONES = {
    'root': ((0, 0, 0.98), (0, 0.12, 0.98), None),
    'hips': ((0, 0, 0.98), (0, 0, 1.09), 'root'),
    'spine': ((0, 0, 1.09), (0, 0, 1.26), 'hips'),
    'chest': ((0, 0, 1.26), (0, 0, 1.49), 'spine'),
    'neck': ((0, 0, 1.49), (0, -0.015, 1.585), 'chest'),
    'head': ((0, -0.015, 1.585), (0, -0.015, 1.83), 'neck'),
}
for s, n in ((1, 'L'), (-1, 'R')):
    m = lambda v: Vector((v[0] * s, v[1], v[2]))
    BONES[f'clav.{n}'] = (m((0.03, -0.01, 1.46)), m(sh), 'chest')
    BONES[f'arm.{n}'] = (m(sh), m(el), f'clav.{n}')
    BONES[f'fore.{n}'] = (m(el), m(wr), f'arm.{n}')
    BONES[f'hand.{n}'] = (m(wr), m(kn), f'fore.{n}')
    BONES[f'grip.{n}'] = (m(kn), m(kn) + Vector((0, -0.12, 0)), f'hand.{n}')
    BONES[f'thigh.{n}'] = (m((0.098, 0, 0.95)), m((0.105, -0.012, 0.51)), 'hips')
    BONES[f'shin.{n}'] = (m((0.105, -0.012, 0.51)), m((0.108, 0.018, 0.085)), f'thigh.{n}')
    BONES[f'foot.{n}'] = (m((0.108, 0.018, 0.085)), m((0.112, -0.13, 0.02)), f'shin.{n}')
KINDS = dict(arm='limb', clav='limb', fore='fore', hand='fore', grip='fore', thigh='limb', shin='knee', foot='foot')
FEET = [(f'foot.{s}', e, h) for s in 'LR' for e, h in ((True, 0.02), (False, 0.085))]
def fix(b, m):
    """poses are written as if the arms hung straight down with the weapon pointing forward"""
    k, _, n = b.partition('.')
    if k not in ('arm', 'fore', 'hand', 'grip'): return m
    F = Matrix.Rotation(math.radians(ARM_OUT * (1 if n == 'L' else -1)), 3, 'Y')
    if k == 'arm': return m @ F
    if k == 'grip': return F.inverted() @ m @ Matrix.Rotation(math.radians(90), 3, 'X')
    return F.inverted() @ m @ F


def rig():
    return make_rig('human', {k: (Vector(a), Vector(b), p) for k, (a, b, p) in BONES.items()})


def body(part, skin='skin', bulk=1.0, belly=0.0, female=False, head='man', tris=2600, paint=None, headless=False, hands=True, kind=MATT, face=True):
    s = Soft(); B = bulk
    s.ell('hips', (0, 0.012, 0.99), (0.150 * (0.5 + B / 2), 0.105 * B, 0.115))
    s.cap('spine', (0, 0.0, 1.05), (0, 0.0, 1.22), 0.118 * (0.55 + 0.45 * B), 0.122 * (0.5 + B / 2), (1, 0.76, 1))
    if belly: s.ell('spine', (0, -0.05 - belly * 0.07, 1.12), (0.13 + belly * 0.06, 0.09 + belly * 0.1, 0.13 + belly * 0.03))
    w = 0.86 if female else 1.0
    s.ell('chest', (0, 0.005, 1.34), (0.168 * w * (0.4 + 0.6 * B), 0.112 * (0.4 + 0.6 * B), 0.15))
    s.cap('chest', (0.05, 0.02, 1.43), (-0.05, 0.02, 1.43), 0.085 * (0.5 + B / 2))
    if female: s.ell('chest', (0.066, -0.088, 1.335), (0.056, 0.05, 0.056)).ell('chest', (-0.066, -0.088, 1.335), (0.056, 0.05, 0.056))
    else: s.ell('chest', (0.074, -0.070 * (0.6 + 0.4 * B), 1.372), (0.082 * B, 0.044 * B, 0.060)).ell('chest', (-0.074, -0.070 * (0.6 + 0.4 * B), 1.372), (0.082 * B, 0.044 * B, 0.060))
    s.cap('neck', (0, 0.012, 1.46), (0, -0.01, 1.60), 0.056 * (0.4 + 0.6 * B), 0.052)
    b = B if not female else B * 0.82
    L = 'L'
    s.cap('clav.L', (0.05, 0.012, 1.468), (0.155, 0.006, 1.462), 0.052 * b, 0.058 * b)
    s.ell('arm.L', sh + Vector((0.004, 0, -0.012)), (0.076 * b, 0.072 * b, 0.080 * b))
    s.cap('arm.L', sh + _d * 0.05, el, 0.056 * b, 0.041 * b)
    s.ell('arm.L', sh + _d * 0.15 + Vector((0, -0.014, 0)), (0.056 * b, 0.056 * b, 0.075 * b))
    s.cap('fore.L', el, wr, 0.044 * b, 0.029 * b).ell('fore.L', el + _d * 0.07, (0.047 * b, 0.047 * b, 0.075 * b))
    if hands:
        s.ell('hand.L', wr + _d * 0.05, (0.030, 0.042, 0.05))
        s.cap('hand.L', wr + _d * 0.075 + Vector((0, -0.024, 0)), wr + _d * 0.105 + Vector((-0.03, -0.03, 0.0)), 0.017)
        s.cap('hand.L', wr + _d * 0.09, wr + _d * 0.115 + Vector((-0.038, 0, 0.0)), 0.026)
        s.cap('hand.L', wr + _d * 0.03 + Vector((0, -0.035, 0)), wr + _d * 0.075 + Vector((-0.02, -0.055, 0)), 0.014)
    s.cap('thigh.L', (0.098, 0.0, 0.93), (0.105, -0.01, 0.53), 0.092 * (0.4 + 0.6 * b), 0.056 * b)
    s.ell('hips', (0.075, 0.055, 0.955), (0.085, 0.075, 0.09)).ell('hips', (-0.075, 0.055, 0.955), (0.085, 0.075, 0.09))
    s.cap('shin.L', (0.105, -0.012, 0.51), (0.108, 0.018, 0.10), 0.053 * b, 0.034)
    s.ell('shin.L', (0.108, 0.026, 0.39), (0.052 * b, 0.056 * b, 0.10))
    s.cap('foot.L', (0.108, 0.030, 0.050), (0.112, -0.10, 0.032), 0.036, 0.034, (1.05, 1, 0.8)).ell('foot.L', (0.112, -0.13, 0.024), (0.042, 0.04, 0.02))
    s.mirror()
    if head == 'man':
        s.ell('head', (0, 0.008, 1.715), (0.082, 0.098, 0.108)).ell('head', (0, -0.035, 1.655), (0.058, 0.062, 0.062))
        s.ell('head', (0, -0.072, 1.617), (0.026, 0.026, 0.022)).cap('head', (0, -0.090, 1.715), (0, -0.112, 1.672), 0.013, 0.019)
        s.ell('head', (0.034, -0.068, 1.672), (0.026, 0.024, 0.026)).ell('head', (-0.034, -0.068, 1.672), (0.026, 0.024, 0.026))
        s.cap('head', (0.018, -0.098, 1.643), (-0.018, -0.098, 1.643), 0.0115)
        s.ell('head', (0.082, 0.012, 1.69), (0.014, 0.026, 0.034)).ell('head', (-0.082, 0.012, 1.69), (0.014, 0.026, 0.034))
    elif head: head(s)
    pf = paint or (lambda q, b_: (skin, kind))
    s.into(part, pf, voxel=0.0165, tris=tris, smooth=4)
    if head == 'man' and face: eyes(part)
    return part


def eyes(part, y=-0.0905, z=1.700, x=0.034, sc=1.0, iris='ebony', white='white', kohl=True, bone='head', yaw=0.42, glow=False):
    """long painted eyes: kohl, white, iris"""
    for s in (1, -1):
        def pt(u, v, h):
            # u outward along the face, v up
            a = yaw * s
            return Vector((s * x + math.cos(a) * u * s * sc, y + abs(math.sin(a)) * u * sc - h, z + v * sc))
        def leaf(w, hh, h, c, k, ox=0.0, tail=0.0):
            pts = [(-w, -0.004), (-w * 0.45, hh * 0.85), (w * 0.15, hh), (w * 0.7, hh * 0.45), (w + tail, 0.0), (w * 0.6, -hh * 0.55), (0, -hh * 0.8), (-w * 0.6, -hh * 0.6)]
            v = [pt(u + ox, q, h) for u, q in pts]
            f = [tuple(range(len(v)))] if s > 0 else [tuple(reversed(range(len(v))))]
            part.add(v, f, c, k, bone)
        if kohl: leaf(0.0265, 0.0125, 0.0055, 'black', MATT, tail=0.020)
        leaf(0.0195, 0.0085, 0.0085, white, GLOW if glow else EYE)
        if iris: leaf(0.0072, 0.0082, 0.0105, iris, EYE, ox=0.001)
        if kohl:
            v = [pt(-0.022, 0.024, 0.004), pt(0.004, 0.031, 0.004), pt(0.040, 0.021, 0.0), pt(0.040, 0.016, 0.0), pt(0.004, 0.0245, 0.004), pt(-0.022, 0.019, 0.004)]
            part.add(v, [tuple(range(6))[::-1] if s > 0 else tuple(range(6))], 'black', MATT, bone)


# ------------------------------------------------------------------ clothes
def hipw(p, z0=0.98, z1=0.5):
    """cloth hangs from the hips and is carried by the legs"""
    t = max(0, min(1, (z0 - p.z) / (z0 - z1)))
    t = t * 0.85
    x = max(-1, min(1, p.x / 0.10))
    l = 0.5 + 0.5 * x
    return {'hips': 1 - t, 'thigh.L': t * l, 'thigh.R': t * (1 - l)} if t > 0 else {'hips': 1.0}


def cut_under(part, z0, z1):
    """drop the skin that the cloth always hides, so it can never poke through"""
    ok = lambda i: z0 < part.v[i].z < z1 and any(b.split('.')[0] in ('hips', 'thigh', 'spine', 'shin') for b in part.w[i]) and not any(b.split('.')[0] in ('hand', 'fore', 'grip') for b in part.w[i])
    keep = [q for q in part.f if not all(ok(i) for i in q)]
    used = sorted({i for q in keep for i in q}); m = {o: n for n, o in enumerate(used)}
    part.f = [tuple(m[i] for i in q) for q in keep]
    for a in ('v', 'c', 'k', 'w'): setattr(part, a, [getattr(part, a)[i] for i in used])


def kilt(part, top=1.075, bottom=0.56, flare=0.05, c='linen', c2=None, pleats=16, wrap=True, k=LINEN, rx=0.148, ry=0.118, shin=False, hem='gold'):
    cut_under(part, bottom + 0.05, top - 0.02)
    n, rows = pleats * 2, 7
    rings, C, K, W = [], [], [], []
    for i in range(rows):
        t = i / (rows - 1); z = top + (bottom - top) * t
        g = flare * t ** 0.8 + (0.022 if t > 0.08 else 0)
        row = []
        for j in range(n):
            a = 2 * math.pi * j / n
            pl = (0.006 + 0.010 * t) * (1 if j % 2 else -1) if i else 0
            x, y = math.cos(a) * (rx + g + pl), math.sin(a) * (ry + g * 1.15 + pl)
            zz = z
            if wrap and math.sin(a) < -0.55: zz += 0.05 * t * (1 - abs(math.cos(a)))   # rounded shendyt front
            row.append(Vector((x, y + 0.008, zz)))
            C.append(col(hem) if hem and i == rows - 1 else col(c2) if c2 and j % 4 == 0 else col(c)); K.append(GOLD if hem == 'gold' and i == rows - 1 else k)
        rings.append(row)
    v, f = loft(rings, True, False, False)
    m = len(v)
    # inside, so it never looks hollow from below
    v += [p * 1 for p in v]; f += [tuple(reversed([i + m for i in q])) for q in f]
    C = C + [tuple(x * 0.45 for x in q) for q in C]; K = K + [LINEN] * m
    for p in v:
        w = hipw(p)
        if shin and p.z < 0.5:
            t = min(1, (0.5 - p.z) / 0.4) * 0.6; l = 0.5 + 0.5 * max(-1, min(1, p.x / 0.1))
            w = {b: x * (1 - t) for b, x in w.items()}; w['shin.L'] = t * l; w['shin.R'] = t * (1 - l)
        W.append(w)
    part.add(v, f, C, K, W)
    if wrap:  # the starched apron piece in front
        r = []
        for i in range(5):
            t = i / 4; z = top - 0.02 + (bottom - 0.03 - top) * t; w = 0.022 + 0.034 * t; y = -(ry + 0.032 + flare * t * 1.2)
            r.append([Vector((-w, y, z)), Vector((0, y - 0.016 - 0.012 * t, z)), Vector((w, y, z)), Vector((0, y + 0.012, z))])
        v, f = loft(r); part.add(v, [q[::-1] for q in f], 'gold', GOLD, [hipw(p) for p in v])
        for i in range(4):
            z = top - 0.09 - i * 0.09; w = 0.02 + i * 0.008; y = -(ry + 0.052 + flare * (0.18 + i * 0.19) * 1.25)
            v, f = box((0, y, z), (w * 2, 0.01, 0.032), bevel=0.004); part.add(v, f, ('lapis', 'carnelian')[i % 2], FAIENCE, [hipw(p) for p in v])


def belt(part, z=1.07, rx=0.158, ry=0.128, h=0.045, c='gold', k=GOLD, buckle=True):
    v, f = loft([ring((0, 0.006, z - h / 2), rx, ry, 24), ring((0, 0.006, z - h / 4), rx + .008, ry + .008, 24), ring((0, 0.006, z + h / 4), rx + .008, ry + .008, 24), ring((0, 0.006, z + h / 2), rx - .004, ry - .004, 24)], True, False, False)
    part.add(v, f, c, k, {'hips': 0.7, 'spine': 0.3})
    if buckle: v, f = ball((0, -ry - 0.012, z), (0.034, 0.014, 0.024), 10, 6); part.add(v, f, 'lapis', FAIENCE, 'hips')


def collar(part, r=0.205, bands=('gold', 'lapis', 'gold', 'turquoise', 'carnelian', 'gold'), drop=0.105, z=1.505, bulk=1.0, ry=0.78):
    n = 28; rings, C, K = [], [], []
    m = len(bands)
    for i in range(m + 1):
        t = i / m
        for dup in ((0, 1) if 0 < i < m else (0,)):
            row = []
            for j in range(n):
                a = 2 * math.pi * j / n; fr = max(0, -math.sin(a)); bk = max(0, math.sin(a))
                rr = 0.066 + (r - 0.066) * t
                x = math.cos(a) * rr * bulk; y = math.sin(a) * rr * ry * bulk * (1.02 if fr else 0.95) - 0.004 - 0.018 * t * fr
                zz = z - drop * (t ** 1.45) * (1 + 0.55 * fr - 0.1 * bk) - 0.012 * t * abs(math.cos(a))
                row.append(Vector((x, y - 0.004, zz + 0.012)))
            b = bands[min(m - 1, i - 1 + dup if i else 0)]
            C += [b] * n; K += [GOLD if b == 'gold' else FAIENCE] * n
            rings.append(row)
    v, f = loft(rings, True, False, False)
    f = [q[::-1] for q in f]
    k = len(v); v += [p + Vector((0, 0, -0.012)) for p in v]; f += [tuple(reversed([i + k for i in q])) for q in f]
    part.add(v, f, C + ['bronze'] * k, K + [BRONZE] * k, [({'chest': 0.75, 'neck': 0.25} if abs(p.x) < 0.1 else {'chest': 0.62, ('clav.L' if p.x > 0 else 'clav.R'): 0.38}) for p in v])


def bands(part, where=('arm', 'fore', 'shin'), c='gold', k=GOLD, b=1.0):
    for s, n in ((1, 'L'), (-1, 'R')):
        def hoop(p0, d, r, h, bone):
            v, f = tube([p0 - d * h, p0 - d * h * 0.6, p0 + d * h * 0.6, p0 + d * h], [r * 0.9, r, r, r * 0.9], 14, cap=False)
            part.add([Vector((q.x * s, q.y, q.z)) for q in v], f if s > 0 else [q[::-1] for q in f], c, k, f'{bone}.{n}')
        if 'arm' in where: hoop(sh + _d * 0.125, _d, 0.066 * b, 0.018, 'arm')
        if 'fore' in where: hoop(wr - _d * 0.045, _d, 0.043 * b, 0.030, 'fore')
        if 'shin' in where: hoop(Vector((0.108, 0.014, 0.125)), Vector((0, 0, 1)), 0.050, 0.018, 'shin')
        if 'greave' in where:
            v, f = tube([(0.107, 0.0, 0.47), (0.107, -0.002, 0.36), (0.108, 0.012, 0.16), (0.108, 0.016, 0.12)], [0.060 * b, 0.066 * b, 0.050, 0.054], 14, cap=False)
            part.add([Vector((q.x * s, q.y, q.z)) for q in v], f if s > 0 else [q[::-1] for q in f], c, k, f'shin.{n}')


def nemes(part, c1='gold', c2='lapis', uraeus=True, bone='head'):
    """the striped headcloth: a cap, two lappets on the chest and a tail behind"""
    n = 40; rings, C, K = [], [], []
    prof = [(1.832, 0.035, 0.050, .015), (1.818, 0.082, 0.098, .015), (1.780, 0.106, 0.118, .012), (1.735, 0.124, 0.122, .012), (1.69, 0.150, 0.110, .018), (1.64, 0.168, 0.092, .026), (1.585, 0.172, 0.078, .032), (1.545, 0.160, 0.070, .036)]
    for (z, rx, ry, oy) in prof:
        row = []
        for j in range(n):
            a = math.pi * (-0.165) + (2 * math.pi - 2 * math.pi * 0.335) * j / (n - 1)
            if z > 1.75: a = math.pi * (-0.5) + 2 * math.pi * j / (n - 1)
            elif z > 1.70: a = math.pi * (-0.32) + (2 * math.pi - 2 * math.pi * 0.18) * j / (n - 1)
            row.append(Vector((math.cos(a) * rx, math.sin(a) * ry + oy, z + (0.012 if j % 4 < 2 else 0) * 0)))
        rings.append(row)
        C += [c1 if (j // 2) % 2 else c2 for j in range(n)]; K += [GOLD if (j // 2) % 2 else FAIENCE for j in range(n)]
    v, f = loft(rings, False, False, False); f = [q[::-1] for q in f]
    m = len(v); v += [Vector(p) * 1 for p in v]; f += [tuple(reversed([i + m for i in q])) for q in f]
    part.add(v, f, C + [c2] * m, K + [LINEN] * m, bone)
    v, f = loft([ring((0, 0.0, 1.752), 0.094, 0.110, 24), ring((0, 0.0, 1.758), 0.103, 0.119, 24), ring((0, 0.002, 1.778), 0.103, 0.119, 24), ring((0, 0.002, 1.784), 0.094, 0.110, 24)], True, False, False)
    part.add(v, f, 'gold', GOLD, bone)
    for s in (1, -1):   # lappets
        rows, CC, KK = [], [], []
        for i in range(9):
            t = i / 8; z = 1.60 - t * 0.235; w = 0.046 - 0.012 * t; x = 0.112 - 0.022 * t; y = -0.058 - 0.075 * min(1, t * 1.7)
            rows.append([Vector((s * (x - w), y - 0.004, z)), Vector((s * x, y - 0.018, z)), Vector((s * (x + w), y, z)), Vector((s * x, y + 0.012, z))])
            CC += [c1 if i % 2 else c2] * 4; KK += [GOLD if i % 2 else FAIENCE] * 4
        v, f = loft(rows); f = [q[::-1] for q in f] if s > 0 else f
        part.add(v, f, CC + [c1, c1], KK + [GOLD, GOLD], [{'chest': min(1, max(0, (1.56 - p.z) / 0.1)), 'head': 1 - min(1, max(0, (1.56 - p.z) / 0.1))} for p in v])
    v, f = tube([(0, 0.10, 1.60), (0, 0.112, 1.50), (0, 0.105, 1.36), (0, 0.100, 1.28)], [0.05, 0.036, 0.026, 0.02], 8, 0.6)
    part.add(v, f, [c1 if (i // 8) % 2 else c2 for i in range(len(v))], GOLD, {'chest': 0.7, 'neck': 0.3})
    if uraeus:
        v, f = tube([(0, -0.112, 1.765), (0, -0.142, 1.785), (0, -0.140, 1.815), (0, -0.126, 1.835), (0, -0.142, 1.858), (0, -0.162, 1.852)], [0.010, 0.013, 0.019, 0.012, 0.012, 0.005], 8, 1.0)
        part.add(v, f, 'gold', GOLD, bone)


def wig(part, length=0.20, c='black', band='gold', bone='head', front=True, braids=True):
    n = 44; prof = [(1.838, 0.03, 0.04), (1.825, 0.075, 0.088), (1.785, 0.104, 0.118), (1.73, 0.116, 0.124), (1.66, 0.126, 0.118), (1.66 - length * 0.5, 0.136, 0.110), (1.66 - length, 0.142, 0.102)]
    rings = []
    for (z, rx, ry) in prof:
        row = []
        for j in range(n):
            open_ = 0.0 if z > 1.77 else 0.34 if front else 0.2
            a = -math.pi / 2 + math.pi * open_ + (2 * math.pi - 2 * math.pi * open_) * j / (n - 1)
            k = 1 + (0.035 if j % 2 else -0.02) * (1 if braids else 0)
            row.append(Vector((math.cos(a) * rx * k, math.sin(a) * ry * k + 0.012, z)))
        rings.append(row)
    v, f = loft(rings, False, False, False); f = [q[::-1] for q in f]
    m = len(v); v += [Vector(p) for p in v]; f += [tuple(reversed([i + m for i in q])) for q in f]
    C = [(('gold' if i // n in (6,) else c)) for i in range(m)] + [c] * m
    part.add(v, f, C, [GOLD if x == 'gold' else FUR for x in C], [{'head': 1 - (t := max(0, min(0.8, (1.60 - p.z) / 0.15))), 'chest': t} for p in v])
    if band:
        v, f = loft([ring((0, 0.008, 1.762), 0.108, 0.122, 24), ring((0, 0.008, 1.768), 0.116, 0.130, 24), ring((0, 0.008, 1.782), 0.114, 0.128, 24), ring((0, 0.008, 1.788), 0.104, 0.118, 24)], True, False, False)
        part.add(v, f, band, GOLD if band == 'gold' else LINEN, bone)


# ------------------------------------------------------------------ animal heads (soft parts)
def jackal_head(s):
    s.ell('head', (0, 0.0, 1.70), (0.074, 0.092, 0.080)).cap('neck', (0, 0.02, 1.52), (0, 0.0, 1.66), 0.072, 0.066)
    s.cap('head', (0, -0.06, 1.690), (0, -0.215, 1.655), 0.046, 0.023, (0.85, 1, 1)).ell('head', (0, -0.236, 1.660), (0.017, 0.016, 0.014))
    s.cap('head', (0, -0.05, 1.655), (0, -0.195, 1.632), 0.030, 0.015, (0.8, 1, 1))
def falcon_head(s):
    s.ell('head', (0, -0.005, 1.705), (0.086, 0.100, 0.092)).cap('neck', (0, 0.015, 1.52), (0, 0.0, 1.66), 0.075, 0.078)
    s.cap('head', (0, -0.085, 1.700), (0, -0.135, 1.672), 0.032, 0.016).cap('head', (0, -0.135, 1.672), (0, -0.140, 1.640), 0.015, 0.005)
def ibis_head(s):
    s.ell('head', (0, 0.0, 1.71), (0.058, 0.074, 0.062)).cap('neck', (0, 0.02, 1.50), (0, 0.0, 1.69), 0.052, 0.038)
def croc_head(s):
    s.ell('head', (0, 0.01, 1.69), (0.088, 0.105, 0.070)).cap('neck', (0, 0.03, 1.50), (0, 0.01, 1.67), 0.085, 0.080)
    s.cap('head', (0, -0.05, 1.685), (0, -0.33, 1.668), 0.062, 0.032, (1, 1, 0.55)).ell('head', (0, -0.345, 1.678), (0.034, 0.028, 0.020))
    s.cap('head', (0, -0.03, 1.640), (0, -0.32, 1.638), 0.050, 0.024, (1, 1, 0.45))
    for x in (0.045, -0.045): s.ell('head', (x, -0.045, 1.738), (0.022, 0.03, 0.022))
def baboon_head(s):
    s.ell('head', (0, 0.0, 1.70), (0.090, 0.095, 0.085)).cap('neck', (0, 0.03, 1.48), (0, 0.01, 1.66), 0.10, 0.09)
    s.cap('head', (0, -0.06, 1.68), (0, -0.19, 1.645), 0.050, 0.036).cap('head', (0, -0.05, 1.64), (0, -0.17, 1.615), 0.040, 0.026)
    s.cap('head', (0.05, -0.085, 1.735), (-0.05, -0.085, 1.735), 0.022)
    s.ell('neck', (0, 0.05, 1.60), (0.16, 0.12, 0.15)).ell('chest', (0, 0.05, 1.44), (0.21, 0.15, 0.14))
def ram_head(s):
    s.ell('head', (0, 0.0, 1.71), (0.076, 0.09, 0.085)).cap('neck', (0, 0.02, 1.50), (0, 0, 1.68), 0.068, 0.062).cap('head', (0, -0.04, 1.70), (0, -0.15, 1.635), 0.055, 0.036)


def ears(part, x=0.045, z=1.755, h=0.17, w=0.045, y=0.012, c='black', inner='carnelian', bone='head', lean=0.12, k=MATT):
    for s in (1, -1):
        out = [(-w * 0.8, 0), (w * 0.8, 0), (w * 0.95, h * 0.35), (w * 0.45, h * 0.8), (0, h), (-w * 0.45, h * 0.8), (-w * 0.95, h * 0.35)]
        v, f = plate(out, 0.026, 0.006, 'y')
        M = Matrix.Rotation(s * lean, 3, 'Y') @ Matrix.Rotation(s * 0.35, 3, 'Z')
        part.add([M @ p + Vector((s * x, y, z)) for p in v], f, c, k, bone)
        v, f = plate([(a * 0.62, b * 0.78 + 0.012) for a, b in out], 0.028, 0.003, 'y')
        part.add([M @ (p + Vector((0, -0.003, 0))) + Vector((s * x, y, z)) for p in v], f, inner, k, bone)


# ------------------------------------------------------------------ arms (each on a grip bone; blade up, edge forward)
def held(part, hand, v, f, c, k, tilt=0.0):
    """meshes are modelled with the grip at the origin, shaft along Z and the business side toward -Y"""
    o = Vector(BONES[f'grip.{hand}'][0])
    part.add([Vector(p) + o for p in v], f, c, k, f'grip.{hand}')


def weapon_parts(kind):
    """returns list of (verts, faces, colour, kind) round the grip"""
    o = []
    P = lambda vf, c, k: o.append((vf[0], vf[1], c, k))
    if kind == 'khopesh':
        P(tube([(0, 0, -0.10), (0, 0, 0.10)], [0.017, 0.015], 8), 'lapis', FAIENCE); P(ball((0, 0, -0.115), 0.026, 8, 6), 'gold', GOLD)
        for z in (-0.06, 0.0, 0.06): P(tube([(0, 0, z - 0.006), (0, 0, z + 0.006)], 0.0195, 8), 'gold', GOLD)
        P(tube([(0, 0, 0.10), (0, 0, 0.24)], [0.017, 0.012], 8), 'gold', GOLD)
        back, edge = [], []
        for i in range(13):
            t = i / 12; a = -0.35 + t * 2.75
            cx, cz, r = -0.045, 0.40, 0.175
            y = -(cx + math.cos(math.pi - a * 0.98 + 0.55) * -r) ; z = cz + math.sin(a - 0.95) * r * 1.12
            w = 0.052 * math.sin(math.pi * min(1, 0.16 + t * 0.80)) + 0.008
            n = Vector((math.cos(a - 0.95), math.sin(a - 0.95)))
            p = Vector((-0.06 + n.x * r * 0.95 - 0.045, cz + n.y * r * 1.12))
            back.append((-(p.x - n.x * w * 0.4) - 0.03, p.y - n.y * w * 0.4)); edge.append((-(p.x + n.x * w) - 0.03, p.y + n.y * w))
        out = edge + back[::-1]
        ar = sum(out[i][0] * out[(i + 1) % len(out)][1] - out[(i + 1) % len(out)][0] * out[i][1] for i in range(len(out)))
        if ar < 0: out = out[::-1]
        P(plate(out, 0.016, 0.010, 'x'), 'gold', GOLD)
        P(tube([(0, 0, 0.22), (0, -0.01, 0.26), (0, edge[0][0] * 0.5 + back[0][0] * 0.5, (edge[0][1] + back[0][1]) / 2 + 0.01)], [0.013, 0.013, 0.012], 8), 'gold', GOLD)
    elif kind in ('glaive', 'spear'):
        P(tube([(0, 0, -0.75), (0, 0, 0.95)], 0.016, 8), 'wood' if kind == 'spear' else 'lapis', WOOD if kind == 'spear' else FAIENCE)
        for z in (-0.74, -0.3, 0.3, 0.9): P(tube([(0, 0, z - 0.02), (0, 0, z + 0.02)], 0.022, 8), 'gold', GOLD)
        if kind == 'spear': P(plate([(0, 0.93), (-0.05, 1.02), (-0.03, 1.16), (0, 1.32), (0.03, 1.16), (0.05, 1.02)][::-1], 0.022, 0.012, 'x'), 'bronze', BRONZE)
        else: P(plate([(0.02, 0.93), (0.05, 1.05), (0.045, 1.22), (0.0, 1.38), (-0.075, 1.48), (-0.12, 1.36), (-0.135, 1.2), (-0.11, 1.05), (-0.05, 0.95)][::1], 0.020, 0.014, 'x'), 'gold', GOLD)
    elif kind == 'axe':
        P(tube([(0, 0, -0.25), (0, 0, 0.75)], [0.018, 0.016], 8), 'wood', WOOD)
        P(plate([(-0.02, 0.50), (-0.16, 0.46), (-0.25, 0.54), (-0.27, 0.62), (-0.25, 0.70), (-0.16, 0.78), (-0.02, 0.74), (0.03, 0.62)][::-1], 0.026, 0.014, 'x'), 'bronze', BRONZE)
        for z in (0.5, 0.74): P(tube([(0, 0, z - 0.02), (0, 0, z + 0.02)], 0.026, 8), 'gold', GOLD)
    elif kind == 'hoe':
        P(tube([(0, 0, -0.35), (0, 0.01, 0.45)], 0.017, 8), 'faience', FAIENCE); P(plate([(0.02, 0.46), (-0.18, 0.30), (-0.32, 0.12), (-0.34, 0.16), (-0.24, 0.40), (0.0, 0.52)][::-1], 0.05, 0.012, 'x'), 'gold', GOLD)
        P(tube([(0, 0, 0.2), (0, -0.17, 0.27)], 0.008, 6), 'gold', GOLD)
    elif kind == 'oar':
        P(tube([(0, 0, -0.55), (0, 0, 0.95)], 0.020, 8), 'cedar', WOOD); P(plate([(0.0, 0.9), (-0.075, 1.0), (-0.09, 1.25), (-0.06, 1.48), (0, 1.55), (0.06, 1.48), (0.09, 1.25), (0.075, 1.0)][::-1], 0.03, 0.012, 'x'), 'cedar', WOOD)
        P(plate([(0.0, 1.1), (-0.045, 1.2), (0, 1.32), (0.045, 1.2)][::-1], 0.036, 0.004, 'x'), 'white', EYE); P(tube([(0, 0, 0.88), (0, 0, 0.93)], 0.027, 8), 'gold', GOLD)
    elif kind in ('was', 'staff'):
        P(tube([(0, 0, -1.02), (0, 0, 0.72)], 0.016, 8), 'gold', GOLD)
        if kind == 'was': P(tube([(0, 0, 0.70), (0, 0.02, 0.76), (0, -0.03, 0.82), (0, -0.14, 0.76)], [0.017, 0.024, 0.026, 0.009], 8), 'gold', GOLD); P(tube([(0, 0.02, 0.80), (0, 0.07, 0.88)], [0.012, 0.004], 6), 'gold', GOLD)
        else: P(ball((0, 0, 0.76), 0.045, 12, 8), 'glow', GLOW)
    elif kind == 'bow':
        pts = [(0, 0.17, -0.62), (0, 0.10, -0.60), (0, 0.02, -0.42), (0, -0.045, -0.2), (0, 0, -0.06), (0, 0, 0.06), (0, -0.045, 0.2), (0, 0.02, 0.42), (0, 0.10, 0.60), (0, 0.17, 0.62)]
        P(tube(pts, [0.006, 0.010, 0.014, 0.017, 0.019, 0.019, 0.017, 0.014, 0.010, 0.006], 8), 'carnelian', WOOD); P(tube([(0, 0, -0.07), (0, 0, 0.07)], 0.023, 8), 'gold', GOLD)
        P(tube([(0, 0.15, -0.61), (0, 0.15, 0.61)], 0.003, 4), 'linen', LINEN)
    elif kind == 'whip':
        P(tube([(0, 0, -0.12), (0, 0, 0.32)], 0.017, 8), 'gold', GOLD)
        for x in (-0.03, 0, 0.03): P(tube([(0, 0, 0.31), (x, -0.10, 0.36), (x * 1.6, -0.26, 0.22), (x * 2, -0.34, -0.02), (x * 2.2, -0.36, -0.22)], [0.008, 0.010, 0.010, 0.011, 0.013], 6), 'lapis', FAIENCE)
    elif kind == 'crook':
        P(tube([(0, 0, -0.30), (0, 0, 0.36), (0, -0.03, 0.46), (0, -0.10, 0.49), (0, -0.155, 0.43), (0, -0.15, 0.36)], 0.014, 8), ['gold' if (i // 16) % 2 else 'lapis' for i in range(50)], GOLD)
    elif kind == 'buckler':
        # the ankh mirror: a round polished shield on the forearm side
        n = 28
        rr = [ring((0.075, 0, 0), .001, .001, n, 'x')]
        for x, r in ((0.075, 0.05), (0.066, 0.13), (0.052, 0.185), (0.060, 0.195), (0.058, 0.222), (0.035, 0.228), (0.030, 0.19), (0.04, 0.05)): rr.append(ring((x, 0, 0), r, r, n, 'x'))
        v, f = loft(rr, True, False, True); f = [q[::-1] for q in f]
        P((v, f), ['white' if i < n * 4 else 'gold' for i in range(len(v))], GOLD)
        P(plate([(0, -0.10), (0.02, -0.02), (0.075, -0.01), (0.075, 0.02), (0.02, 0.02), (0.045, 0.08), (0.02, 0.125), (-0.02, 0.125), (-0.045, 0.08), (-0.02, 0.02), (-0.075, 0.02), (-0.075, -0.01), (-0.02, -0.02)], 0.022, 0.004, 'x'), 'lapis', FAIENCE)
        o[-1] = ([p + Vector((0.078, 0, 0)) for p in o[-1][0]], o[-1][1], 'lapis', FAIENCE)
    elif kind == 'scroll':
        P(tube([(0, 0, -0.17), (0, 0, 0.17)], 0.032, 10), 'bone', LINEN); P(tube([(0, -0.06, -0.17), (0, -0.06, 0.17)], 0.026, 10), 'bone', LINEN); P(box((0, -0.03, 0), (0.006, 0.07, 0.32)), 'bone', LINEN)
        for z in (-0.18, 0.18): P(ball((0, 0, z), 0.03, 8, 6), 'gold', GOLD)
    elif kind == 'palette':
        P(box((0, -0.02, 0.05), (0.02, 0.06, 0.36), bevel=0.006), 'wood', WOOD); P(tube([(0.012, -0.03, 0.1), (0.05, -0.12, 0.2)], 0.004, 5), 'black', WOOD)
    elif kind == 'flail':
        P(tube([(0, 0, -0.2), (0, 0, 0.4)], 0.016, 8), 'gold', GOLD)
        for x in (-0.02, 0.0, 0.02): P(tube([(0, 0, 0.4), (x, -0.08, 0.42), (x * 2, -0.13, 0.30), (x * 2.4, -0.14, 0.12)], [0.008, 0.009, 0.010, 0.014], 6), 'lapis', FAIENCE)
    return o


def arm(part, hand, kind):
    for (v, f, c, k) in weapon_parts(kind): held(part, hand, v, f, c, k)
