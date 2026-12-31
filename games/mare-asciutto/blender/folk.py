"""Everyone on two legs: one skeleton for people and automata. Bodies, heads, clothes and gear are assembled per character."""
import math, random
from mathutils import Vector, Matrix
from lib import *

ARM_OUT = 38
V = Vector
sh = V((0.195, 0.0, 1.475)); ARMD = V((math.sin(math.radians(ARM_OUT)), 0, -math.cos(math.radians(ARM_OUT))))
el = sh + ARMD * 0.295; wr = el + ARMD * 0.265; kn = wr + ARMD * 0.09
BONES = {
    'root': ((0, 0, 0.98), (0, 0.12, 0.98), None), 'hips': ((0, 0, 0.98), (0, 0, 1.09), 'root'), 'spine': ((0, 0, 1.09), (0, 0, 1.27), 'hips'), 'chest': ((0, 0, 1.27), (0, 0, 1.50), 'spine'),
    'neck': ((0, 0, 1.50), (0, -0.015, 1.60), 'chest'), 'head': ((0, -0.015, 1.60), (0, -0.015, 1.85), 'neck'),
}
for s_, n_ in ((1, 'L'), (-1, 'R')):
    m_ = lambda v: V((v[0] * s_, v[1], v[2]))
    BONES[f'clav.{n_}'] = (m_((0.03, -0.01, 1.47)), m_(sh), 'chest'); BONES[f'arm.{n_}'] = (m_(sh), m_(el), f'clav.{n_}'); BONES[f'fore.{n_}'] = (m_(el), m_(wr), f'arm.{n_}'); BONES[f'hand.{n_}'] = (m_(wr), m_(kn), f'fore.{n_}')
    BONES[f'grip.{n_}'] = (m_(kn), m_(kn) + V((0, -0.12, 0)), f'hand.{n_}')
    BONES[f'thigh.{n_}'] = (m_((0.098, 0, 0.95)), m_((0.105, -0.012, 0.51)), 'hips'); BONES[f'shin.{n_}'] = (m_((0.105, -0.012, 0.51)), m_((0.108, 0.018, 0.085)), f'thigh.{n_}'); BONES[f'foot.{n_}'] = (m_((0.108, 0.018, 0.085)), m_((0.112, -0.13, 0.02)), f'shin.{n_}')
KINDS = dict(arm='limb', clav='limb', fore='fore', hand='fore', grip='fore', thigh='limb', shin='knee', foot='foot')
FEET = [(f'foot.{s}', e, h) for s in 'LR' for e, h in ((True, 0.02), (False, 0.085))]
SKIRT = 6
def extra_bones(skirt=False, beard=False, needle=False):
    o = {}
    if skirt:
        for i in range(SKIRT):
            a = 2 * math.pi * (i + 0.5) / SKIRT; r = V((math.cos(a), math.sin(a), 0))
            o[f'sk{i}a'] = (V((0, 0, 1.02)) + r * 0.14, V((0, 0, 0.60)) + r * 0.22, 'hips'); o[f'sk{i}b'] = (V((0, 0, 0.60)) + r * 0.22, V((0, 0, 0.14)) + r * 0.30, f'sk{i}a')
    if beard: o['beard'] = (V((0, -0.09, 1.63)), V((0, -0.13, 1.33)), 'head')
    if needle: o['needle'] = (V((0, 0.315, 1.36)), V((0, 0.315, 1.44)), 'chest')
    return o
def rig(**k):
    b = dict(BONES); b.update(extra_bones(**k)); return make_rig('human', {q: (V(a), V(c), p) for q, (a, c, p) in b.items()})
def fix(b, m):
    k, _, n = b.partition('.')
    if k not in ('arm', 'fore', 'hand', 'grip'): return m
    F = Matrix.Rotation(math.radians(ARM_OUT * (1 if n == 'L' else -1)), 3, 'Y')
    if k == 'arm': return m @ F
    if k == 'grip': return F.inverted() @ m @ Matrix.Rotation(math.radians(90), 3, 'X')
    return F.inverted() @ m @ F

# ------------------------------------------------------------------ bodies
def spline(P, n=11):
    """the same path, without corners"""
    P = [V(p) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(n):
        u = i / (n - 1) * (len(P) - 1); k = min(int(u), len(P) - 2); t = u - k; a, b, c, d = Q[k:k + 4]; o.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t * t * t) * .5)
    return o
def crease(paint, s, k=1.0):
    """how cloth gathers: at the elbow, above the cuff, behind the knee, at the ankle and in the crotch"""
    bell = lambda x, w: math.exp(-(x / w) ** 2); k = k * min(1.15, max(.45, s.limb_b)); C38, S38 = math.cos(math.radians(ARM_OUT)), math.sin(math.radians(ARM_OUT)); soft = (CLOTH, VELVET)
    def f(q, n):
        b = s.near(q); j = b.split('.')[0]
        if j not in ('arm', 'fore', 'thigh', 'shin', 'clav') or paint(q, b)[1] not in soft: return 0
        x = abs(q.x); ax = V((S38 * (1 if q.x > 0 else -1), 0, -C38)) if j in ('arm', 'fore', 'clav') else V((0, 0, 1)); fade = 1
        for d in (.03, .015):   # nothing gathers across the edge of a boot or a glove
            for e in (d, -d):
                p = q + ax * e; h = s.near(p)
                if paint(p, h)[1] not in soft: fade = min(fade, d / .03 - .35)
        if j in ('arm', 'fore', 'clav'):
            p = V((x, q.y, q.z)) - sh; t = p.dot(ARMD); o = p - ARMD * t; a = math.atan2(o.y, o.dot(V((C38, 0, S38)))); inner = max(0, .5 - .62 * math.sin(a)); side = max(0, .30 + .70 * math.cos(a * 1.0 - 2.4 - t * 9))
            return fade * k * (.0085 * bell(t - .295, .075) * inner * math.sin(2 * math.pi * t / .050 + 1.3 * math.cos(a)) + .0060 * bell(t - .45, .060) * side * math.sin(2 * math.pi * t / .046 + 2.2 * math.sin(a + .6)) + .0040 * bell(t - .10, .09) * math.sin(4 * a + t * 30))
        a = math.atan2(q.y, x - .10); back = .5 + .5 * math.sin(a)
        return fade * k * (.0080 * bell(q.z - .54, .080) * (.15 + .85 * back) * math.sin(2 * math.pi * q.z / .052 + 1.6 * math.cos(a)) + .0062 * bell(q.z - .17, .075) * (.4 + .6 * math.sin(a * 2 + q.z * 22)) * math.sin(2 * math.pi * q.z / .048 + 1.8 * math.sin(a)) + .0050 * bell(q.z - .84, .080) * math.sin(3 * a + q.z * 50))
    return f
def body(s, part, paint, voxel, tris, smooth=3, soft=.035, k=1.0, hold='R', fine=300, cuts=()):
    """melt a dressed figure: folds in its clothes, real fingers, soles under its boots. hold = the hands closed round something"""
    s.into(part, paint, voxel=min(voxel, .0125) if k else voxel, tris=tris, smooth=smooth, soft=soft, push=crease(paint, s, k) if k else None, cuts=cuts, split=True)
    if s.hand_k: fingers(part, paint, s.hand_k, fine, hold)
    if s.boot_k: soles(part, s.boot_k)
def fingers(part, paint, k=1.0, tris=300, hold='R'):
    """hands: closed round whatever they hold, or half open and at rest"""
    n = V((-math.cos(math.radians(ARM_OUT)), 0, -math.sin(math.radians(ARM_OUT)))); P = lambda u, m, y: wr + (ARMD * u + n * m + V((0, y, 0))) * k; b = 'hand.L'; made = {}
    for side in 'LR':
        c = side in hold
        if c not in made:
            h = Soft(); h.cap(b, P(-.012, 0, 0), P(.020, 0, 0), .023 * k, .024 * k, (1, 1.15, 1)); h.ell(b, P(.044, -.002, .001), (.019 * k, .038 * k, .038 * k))
            for i in range(4):
                e = i - 1.45; y = .0205 * e; l = (.95, 1.06, 1.0, .82)[i]; r = (.0088, .0092, .0088, .0078)[i] * k; u, m = .064, -.007; p = P(u, m, y); a_ = (0, 62, 138) if c else (8 + 5 * i, 32 + 7 * i, 50 + 8 * i)
                for q, (L_, a) in enumerate(zip((.042, .029, .024), a_)): u += math.cos(math.radians(a)) * L_ * l; m += math.sin(math.radians(a)) * L_ * l; y += (.0 if c else .0022 * e); w = P(u, m, y); h.cap(b, p, w, r * (1 - .06 * q), r * (.95 - .07 * q)); p = w
            t = ((.018, .006, -.030), (.052, .014, -.050), (.080, .028, -.042)) if c else ((.014, .004, -.028), (.046, .012, -.054), (.076, .017, -.062)); h.cap(b, P(*t[0]), P(*t[1]), .0140 * k, .0112 * k); h.cap(b, P(*t[1]), P(*t[2]), .0106 * k, .0088 * k)
            made[c] = Part(); h.into(made[c], lambda p, _: paint(p, b), voxel=.0036, tris=tris, smooth=2)
        q = made[c]
        if side == 'L': part.add(q.v, q.f, q.c, q.k, b)
        else: part.add([V((-p.x, p.y, p.z)) for p in q.v], [tuple(reversed(f)) for f in q.f], q.c, q.k, 'hand.R')
def soles(part, k=1.0, c='black'):
    for sd, n in ((1, 'L'), (-1, 'R')):
        O = [(.030, .066), (-.004, .076), (-.034, .066), (-.040, .030), (-.032, -.030), (-.042, -.100), (-.036, -.150), (-.012, -.180), (.014, -.180), (.038, -.150), (.044, -.100), (.034, -.030), (.040, .030)]
        for z, h, L in ((.006, .012, O), (.012, .024, O[:4] + O[12:])):
            v, f = plate([(sd * .110 + x * (.6 + .45 * k), y * (.55 + .45 * k)) for x, y in (L if sd > 0 else [(-x, y) for x, y in reversed(L)])], h, .003, 'z'); part.add([p + V((0, .004, z)) for p in v], f, c, LEATHER, f'foot.{n}')
class Skin:
    """what is already modelled, to lay straps and fronts on: hit() finds the surface, and the bones it follows"""
    def __init__(self, part):
        from mathutils.bvhtree import BVHTree
        arm = lambda i: sum(x for b, x in part.w[i].items() if b.split('.')[0] in ('fore', 'hand') or (b.split('.')[0] == 'arm' and part.v[i].z < 1.40)) > .4
        self.p = part; self.F = [f for f in part.f if not all(arm(i) for i in f)]; self.T = BVHTree.FromPolygons(part.v, self.F)   # arms are left out: belts go under them
    def hit(self, o, d, far=2.0):
        """(point, normal, weights) or None"""
        q, n, i, _ = self.T.ray_cast(V(o), V(d).normalized(), far)
        if q is None: return None
        ids = self.F[i]; w = {}; tot = 0
        for j in ids:
            e = 1 / ((self.p.v[j] - q).length + 1e-4); tot += e
            for b, x in self.p.w[j].items(): w[b] = w.get(b, 0) + x * e
        top = sorted(w.items(), key=lambda e: -e[1])[:4]; t = sum(x for _, x in top); return q, (n if n.dot(V(d)) < 0 else -n), {b: x / t for b, x in top}
    def round(self, q, c=(0, .01)):
        """from outside straight in towards the spine, at the height of q"""
        q = V(q); a = V((c[0], c[1], q.z)); d = (q - a); d.z = 0; d = d.normalized(); return self.hit(a + d * .8, -d)
def drape(part, rows, c, k, out=.004, nx=9, sub=4, edge=None, edgek=BRASS):
    """cloth laid on whatever is already there, seen from the front: rows of (z, left, right). Clean edges, unlike paint."""
    S = Skin(part); G = []; v, C, K, W = [], [], [], []
    for (z0, a0, b0), (z1, a1, b1) in zip(rows, rows[1:]):
        for j in range(sub): t = j / sub; G.append((z0 + (z1 - z0) * t, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t))
    G.append(rows[-1])
    for z, a, b in G:
        for i in range(nx):
            x = a + (b - a) * i / (nx - 1); h = S.hit((x, -1, z), (0, 1, 0)); e = edge and i in (0, nx - 1); y, w = (h[0].y, h[2]) if h else (v[-1].y + out, W[-1]); v.append(V((x, y - out * (1 if 0 < i < nx - 1 else .3), z))); C.append(col(edge if e else c)); K.append(edgek if e else k); W.append(w)
    part.add(v, [(q * nx + i, (q + 1) * nx + i, (q + 1) * nx + i + 1, q * nx + i + 1) for q in range(len(G) - 1) for i in range(nx - 1)], C, K, W)
def strap(part, pts, w, c, k, out=.005, n=16, t=.005, skin=None, bone=None):
    """a flat strap pulled tight over the figure along pts; it never hangs in the air"""
    S = skin or Skin(part); H = []
    for p in spline(pts, n):
        h = S.round(p)
        if h: H.append(h)
    P = [h[0] for h in H]; N = [V((h[1].x, h[1].y, h[1].z * .5)).normalized() for h in H]; P = [(P[max(0, i - 1)] + P[i] * 2 + P[min(len(P) - 1, i + 1)]) / 4 for i in range(len(P))]; R, W = [], []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized(); s_ = d.cross(N[i]).normalized() * w / 2; o = N[i] * out; R.append([p + s_ + o * .2, p + s_ + o + N[i] * t, p - s_ + o + N[i] * t, p - s_ + o * .2]); W += [{bone: 1.0} if bone else H[i][2]] * 4
    v, f = loft(R, True, True, True); part.add(v, f, c, k, W + [W[0], W[-1]])
def boots(part, S, z=.50, c='black', k=LEATHER, h=.06, out=.007, n=16):
    """the top edge of a tall boot or a greave, fitted round the leg, over the seam between two materials"""
    for sd, m in ((1, 'L'), (-1, 'R')):
        R = []
        for dz, o in ((-h, 0), (-h, out), (-h * .1, out * 1.2), (0, out * .8), (0, -.012)):
            a = V((sd * .105, .004, z + dz)); row = []
            for i in range(n): t = 2 * math.pi * i / n; d = V((math.cos(t), math.sin(t), 0)); q = S.T.ray_cast(a, d, .3)[0]; row.append((q - a).length if q is not None else 0)
            ok = sorted(e for e in row if e > .02); mid = ok[len(ok) // 2] if ok else .07; row = [e if abs(e - mid) < mid * .5 else mid for e in row]
            row = [(row[i - 1] + row[i] * 2 + row[(i + 1) % n]) / 4 for i in range(n)]; R.append([a + V((math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n), 0)) * (row[i] + o) for i in range(n)])
        v, f = loft(R, True, False, False); part.add(v, f, c, k, f'shin.{m}')
def torso(s, b=1.0, belly=0.0, fem=False, wide=1.0):
    s.ell('hips', (0, 0.012, 0.99), (0.150 * (0.5 + b / 2), 0.108 * b, 0.115)); s.cap('spine', (0, 0, 1.05), (0, 0, 1.24), 0.120 * (0.55 + 0.45 * b), 0.126 * (0.5 + b / 2), (1, 0.78, 1))
    if belly: s.ell('spine', (0, -0.030 - belly * 0.03, 1.14), (0.150 + belly * 0.05, 0.095 + belly * 0.07, 0.19 + belly * 0.03))
    w = (0.86 if fem else 1.0) * wide; s.ell('chest', (0, 0.005, 1.36), (0.175 * w * (0.4 + 0.6 * b), 0.118 * (0.4 + 0.6 * b), 0.155)); s.cap('chest', (0.06 * wide, 0.018, 1.438), (-0.06 * wide, 0.018, 1.438), 0.080 * (0.5 + b / 2))
    for x in (1, -1): s.cap('chest', (x * .026, .014, 1.538), (x * .105 * wide, .012, 1.484), .030 * (.5 + b / 2), .040 * (.5 + b / 2))
    if fem: s.ell('chest', (0.045, -0.060, 1.352), (0.075, 0.052, 0.072)).ell('chest', (-0.045, -0.060, 1.352), (0.075, 0.052, 0.072))
    s.cap('neck', (0, 0.01, 1.50), (0, 0.0, 1.61), 0.056 * (0.6 + 0.4 * b) * (0.85 if fem else 1), 0.050)
def limbs(s, b=1.0, sleeve=1.0, hands=True, leg=1.0, boot=1.0):
    s.cap('clav.L', (0.07, 0.01, 1.468), sh + V((-0.030, 0, -0.016)), 0.056 * b, 0.056 * b); s.boot_k = boot; s.limb_b = b * min(1.1, sleeve)
    s.ell('arm.L', sh + V((-0.004, 0, -0.026)), (0.064 * b, 0.068 * b, 0.074 * b)); s.cap('arm.L', sh + ARMD * 0.05, el, 0.060 * b * sleeve, 0.047 * b * sleeve); s.cap('fore.L', el, wr - ARMD * 0.01, 0.048 * b * sleeve, 0.037 * b * sleeve)
    if hands: hand(s, 1.28 if b > 1.2 else 1.0)
    r0 = 0.092 * (0.4 + 0.6 * b) * leg; r1 = 0.060 * b * leg; q0 = min(1, .092 / r0); out = lambda r: max(0, r * q0 - .088) * .5   # thick legs grow outwards and backwards, never into each other
    s.cap('thigh.L', (0.098 + out(r0), 0, 0.93), (0.105, -0.01, 0.53), r0, r1, (q0, 1, 1)); s.ell('hips', (0.075, 0.055, 0.955), (0.085, 0.072, 0.09)).ell('hips', (-0.075, 0.055, 0.955), (0.085, 0.072, 0.09))
    s.cap('shin.L', (0.105, -0.012, 0.51), (0.108, 0.018, 0.10), 0.057 * b * leg * boot, 0.043 * boot, (min(1, .086 / (.057 * b * leg * boot)), 1, 1)); s.ell('shin.L', (0.108, 0.026, 0.39), (min(.084, 0.054 * b * leg), 0.058 * b * leg, 0.10))
    s.cap('foot.L', (0.108, 0.030, 0.055), (0.112, -0.10, 0.038), 0.042 * boot, 0.040 * boot, (1.05, 1, 0.85)).ell('foot.L', (0.112, -0.135, 0.028), (0.046 * boot, 0.044 * boot, 0.026)); s.mirror()
def hand(s, k=1.0): s.hand_k = k; s.cap('hand.L', wr - ARMD * .02, wr + ARMD * .012, .026 * k, .022 * k)   # the wrist; the rest is in fingers()

def head(part, skin='skin', gaunt=0.0, fem=False, tris=1500, k=SKIN, sc=1.0, jaw=1.0, nose=1.0, scalp=None):
    """a real head: skull, brow, sockets, nose, cheekbones, lips"""
    s = Soft(); E = lambda c, r: s.ell('head', c, r)
    E((0, 0.012, 1.745), (0.080, 0.098, 0.100)); E((0, -0.030, 1.690), (0.066, 0.066, 0.072)); s.cap('head', (0.026, -0.088, 1.752), (-0.026, -0.088, 1.752), 0.016 if not fem else 0.011)
    for x in (1, -1):
        E((x * 0.047, -0.062, 1.690), (0.022, 0.024, 0.017 if gaunt else 0.024)); s.cap('head', (x * 0.052, -0.020, 1.650), (x * 0.020 * jaw, -0.070, 1.612), 0.024 * jaw, 0.020); E((x * 0.082, 0.012, 1.708), (0.011, 0.024, 0.032)); E((x * 0.012, -0.106, 1.690), (0.011, 0.012, 0.009))
    E((0, -0.073, 1.614), (0.024 * jaw, 0.022, 0.020)); s.cap('head', (0, -0.095, 1.740), (0, -0.116 * (0.96 + 0.04 * nose), 1.695), 0.0100, 0.0135 * nose); s.cap('head', (0.017, -0.089, 1.651), (-0.017, -0.089, 1.651), 0.0105); E((0, -0.070, 1.655), (0.036, 0.030, 0.032)); s.cap('neck', (0, 0.01, 1.52), (0, 0.004, 1.65), 0.050 if not fem else 0.040, 0.050 if not fem else 0.040)
    base = col(skin)
    def paint(q, b):
        c = V(base); x = abs(q.x)
        if scalp and (q.z > 1.795 + max(0, -q.y - .05) * .35 or (q.y > -.005 and q.z > 1.66 and b == 'head')): return tuple(e * .6 for e in col(scalp)), HAIR
        d = math.hypot((x - 0.034) / 0.026, (q.z - 1.722) / 0.020)
        if q.y < -0.045 and d < 1.5: c = c * (0.42 + 0.58 * min(1, d / 1.5) if gaunt else 0.70 + 0.3 * min(1, d / 1.5))
        if q.y < -0.05 and math.hypot((x - 0.052) / 0.022, (q.z - 1.655) / 0.028) < 1 and gaunt: c = c * 0.72
        if q.y < -0.085 and x < 0.024 and abs(q.z - 1.651) < 0.010: c = V(col('lips'))
        if q.y < -0.10 and abs(q.z - 1.695) < 0.016: c = V((c.x * 1.08, c.y * 0.9, c.z * 0.88))
        return tuple(c), k
    s.into(part, paint, voxel=0.0075, tris=tris, smooth=3, soft=0.02)
def eyes(part, iris='occult', glow=True, y=-0.0830, z=1.7215, x=0.0335, r=0.0135, lid='skin2', brow='beard', white='white', frown=0.0):
    for s in (1, -1):
        v, f = ball((s * x, y + 0.004, z), (r, r * 0.9, r * 0.82), 10, 7); part.add(v, f, white, EYE, 'head')
        v, f = ball((s * x * 0.97, y - 0.0065, z), (r * 0.52, r * 0.42, r * 0.55), 10, 6); part.add(v, f, iris, OCCULT if glow else EYE, 'head')
        if not glow: v, f = ball((s * x * 0.97, y - 0.0105, z), (r * 0.24, r * 0.2, r * 0.25), 6, 5); part.add(v, f, 'black', EYE, 'head')
        v, f = tube([(s * (x - 0.017), y - 0.004, z + 0.006), (s * x, y - 0.0105, z + 0.0112), (s * (x + 0.018), y - 0.001, z + 0.005)], [0.0035, 0.0050, 0.0035], 6); part.add(v, f, lid, SKIN, 'head')
        if brow: v, f = tube([(s * 0.010, y - 0.0145, z + 0.024 - frown), (s * 0.030, y - 0.013, z + 0.031), (s * 0.054, y + 0.006, z + 0.024)], [0.0055, 0.0075, 0.0025], 6, 0.7); part.add(v, f, brow, HAIR, 'head')
def lock(part, path, r, c, bone='head', n=6, flat=0.6, k=HAIR, tip=0.12, w=None, dark=0.55):
    """one lock of hair: thick in the middle, dark at the root"""
    m = len(path); rad = [r * (0.62 + 0.38 * math.sin(math.pi * min(1, i / (m - 1) * 1.15))) * (1 if i < m - 1 else tip) for i in range(m)]
    v, f = tube(path, rad, n, flat); C = []
    for i in range(len(v)):
        t = min(i // n, m - 1) / (m - 1); q = (dark + (1 - dark) * t) * (0.86 + 0.28 * ((i * 7) % 5) / 4); C.append(tuple(x * q for x in col(c)))
    part.add(v, f, C, k, w or bone)

# ------------------------------------------------------------------ clothes
def legw(p, z0=0.98, z1=0.45, k=0.85):
    t = max(0, min(1, (z0 - p.z) / (z0 - z1))) * k; l = 0.5 + 0.5 * max(-1, min(1, p.x / 0.10)); return {'hips': 1 - t, 'thigh.L': t * l, 'thigh.R': t * (1 - l)} if t > 0 else {'hips': 1.0}
def skirtw(p, z0=1.02):
    if p.z > z0: return {'hips': 1.0}
    a = (math.atan2(p.y, p.x) / (2 * math.pi) * SKIRT - 0.5) % SKIRT; i = int(a) % SKIRT; f = a - int(a); f = f * f * (3 - 2 * f); j = (i + 1) % SKIRT; t = max(0, min(1, (z0 - p.z) / 0.16)); u = max(0, min(1, (0.66 - p.z) / 0.14)); w = {}
    for b, q in ((i, 1 - f), (j, f)):
        if q > 0.01: w[f'sk{b}a'] = q * t * (1 - u); w[f'sk{b}b'] = q * t * u
    if t < 1: w['hips'] = 1 - t
    w = dict(sorted(w.items(), key=lambda e: -e[1])[:4]); s = sum(w.values()); return {b: x / s for b, x in w.items()}
def cloth(part, rows, c, k=CLOTH, folds=9, depth=0.012, open_=0.0, n=40, weight=legw, trim=None, trimk=BRASS, lining=None, seed=1, gather=0.0, shade=.5, fit=None):
    """a skirt or coat tail: rows of (z, rx, ry, y offset). open_ = half angle left open at the front (-y)."""
    if trim: z, rx, ry, oy = rows[-1]; rows = rows[:-1] + [(z + .034, rx - .004, ry - .004, oy), (z + .032, rx + .003, ry + .003, oy), rows[-1]]
    rnd = random.Random(seed); ph = [rnd.uniform(0, 6.28) for _ in range(4)]; R = []; C = []; K = []; W = []; m = len(rows); closed = open_ == 0
    for i, (z, rx, ry, oy) in enumerate(rows):
        t = i / (m - 1); row = []
        for j in range(n if closed else n + 1):
            u = 0 if closed else (0 if j == 0 else 1 if j == n else .018 if j == 1 else .982 if j == n - 1 else .022 + .956 * (j - 2) / (n - 4)); a = 2 * math.pi * j / n if closed else -math.pi / 2 + open_ + (2 * math.pi - 2 * open_) * u
            w = math.sin(a * folds + ph[0] + math.sin(a * 2 + ph[1]) * 0.8) * 0.7 + math.sin(a * folds * 1.9 + ph[2]) * 0.3; q = depth * w * (0.15 + t); 
            p = V((math.cos(a) * (rx + q), math.sin(a) * (ry + q) + oy, z + (gather * w * t)))
            if fit and z > 1.12:   # pulled over the body underneath
                h = fit.round(p, (0, oy)); d = V((math.cos(a), math.sin(a), 0)); c0 = V((0, oy, p.z)); p = c0 + d * ((h[0] - c0).dot(d) + (.0015 if i == 0 else .006 + .3 * max(0, q))) if h else p
            row.append(p); tint = 1 - shade + shade * (w * .5 + .5) if t > .02 else 1 - shade * .2
            edge = trim and (i >= m - 2 or (not closed and j in (0, 1, n - 1, n))); C.append(tuple(x * (1 if edge else tint) for x in col(trim if edge else c))); K.append(trimk if edge else k); W.append(weight(p))
        R.append(row)
    v, f = loft(R, closed, False, False); q = len(v); f = [tuple(reversed(g)) for g in f] if rows[0][0] > rows[-1][0] else f; part.add(v, f, C, K, W)   # the rows run downwards: turn the faces outwards
    inn = []
    for i, row in enumerate(R):
        for p in row: d = V((p.x, p.y - rows[i][3], 0)); inn.append(p - d.normalized() * 0.010)
    part.add(inn, [tuple(reversed(g)) for g in f], [tuple(x * 0.4 for x in col(lining or c))] * q, k, W)
def band(part, z, rx, ry, h, c, k, bone, y=0.0, n=20, t=0.012, tilt=0.0):
    rows = [(z - h / 2, 0), (z - h / 2 + 0.004, t), (z + h / 2 - 0.004, t), (z + h / 2, 0)]; v, f = loft([[V((math.cos(2 * math.pi * j / n) * (rx + e), math.sin(2 * math.pi * j / n) * (ry + e) + y, zz + math.sin(2 * math.pi * j / n) * tilt)) for j in range(n)] for zz, e in rows], True, False, False); part.add(v, f, c, k, bone)
def disc(part, c, d, r, t, co, k, bone, n=16, r2=None):
    c = V(c); d = V(d).normalized(); v, f = tube([c, c + d * t * 0.15, c + d * t * 0.85, c + d * t], [r * 0.9, r, r2 or r, (r2 or r) * 0.9], n); part.add(v, f, co, k, bone)
def rivets(part, pts, r, c, k, bone):
    for p in pts: v, f = ball(p, r, 6, 4); part.add(v, f, c, k, bone)
def cog(part, c, axis, r, t, teeth, co, k, bone, hole=0.35):
    c = V(c); s, u, d = frame(axis); n = teeth * 4; O = []
    for h in (-t / 2, t / 2):
        O.append([c + d * h + (s * math.cos(2 * math.pi * j / n) + u * math.sin(2 * math.pi * j / n)) * (r if j % 4 in (0, 1) else r * 0.80) for j in range(n)])
    I = [[c + d * h + (s * math.cos(2 * math.pi * j / n) + u * math.sin(2 * math.pi * j / n)) * r * hole for j in range(n)] for h in (t / 2, -t / 2)]
    v, f = loft(O + I + [O[0]], True, False, False); part.add(v, f, co, k, bone)
def onarm(q, t, side=1):
    """a point t metres down the arm from the shoulder"""
    p = sh + ARMD * t; return V((p.x * side, p.y, p.z))
def cuff(part, bone, t0, t1, r0, r1, c, k, side=1, n=12, flat=1.0):
    v, f = tube([onarm(0, t0, side), onarm(0, t0 + (t1 - t0) * 0.08, side), onarm(0, t1 - (t1 - t0) * 0.08, side), onarm(0, t1, side)], [r0 * 0.9, r0, r1, r1 * 0.92], n, flat); part.add(v, f, c, k, bone)
