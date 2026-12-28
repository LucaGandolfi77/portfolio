"""The eighteen animals of the notebook, in the same painted-wood manner, each with its own skeleton and clips.

    blender -b --factory-startup -P blender/fauna.py -- <out dir> [--shots <dir>] [ids...]
Clips: idle, move, flee, plus alert (it has heard you) and feed (it has forgotten you) where they make sense.
Birds carry two pairs of wings, folded and open: the clips shrink one pair and grow the other.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

NONE, DARK = .002, '#241f1d'


def S(t, k=1, o=0):
    return math.sin(math.tau * (t * k + o))


def ease(a, b, v):
    t = max(0, min(1, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def win(t, a, b, c, d):
    return ease(a, b, t) * (1 - ease(c, d, t))


def keys(t, *kv):
    """Eased interpolation through (time, value) pairs."""
    if t <= kv[0][0]:
        return kv[0][1]
    for (a, x), (b, y) in zip(kv, kv[1:]):
        if t <= b:
            return x + (y - x) * ease(a, b, t)
    return kv[-1][1]


def add(*ps):
    """Sums poses: rotations and offsets add up, scales replace."""
    o = {}
    for p in ps:
        for b, q in p.items():
            c = o.setdefault(b, {})
            for k, v in q.items():
                c[k] = tuple(x + y for x, y in zip(c[k], v)) if k in c and k != 's' else v
    return o


def times(p, k):
    return {b: {c: (tuple(x * k for x in v) if c != 's' else v) for c, v in q.items()} for b, q in p.items()}


def spline(P, n):
    """Catmull-Rom through tuples, n steps for each span."""
    P = [tuple(p) for p in P]
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * y + (z - x) * t + (2 * x - 5 * y + 4 * z - w) * t * t + (3 * y - x - 3 * z + w) * t ** 3) for x, y, z, w in zip(a, b, c, d)))
    return out + [P[-1]]


def loft(m, bone, st, col, sides=12, sub=2, bones=None, paint=None, smooth=True, x=0, power=1, **k):
    """A body turned on a curve that lies in the plane of symmetry. st: (y, z, half width, half height).
    bones: [(name, u)] spreads the skin along the curve; paint(u, n, p) -> hex or rgb; power < 1 makes the section squarer."""
    R = [(a, b, max(c, .0015), max(d, .0015)) for a, b, c, d in spline(st, sub)]
    C = [Vector((x, q[0], q[1])) for q in R]
    n = len(R)

    def at(p):
        best = (1e9, 0)
        for i in range(n - 1):
            d = C[i + 1] - C[i]
            t = max(0, min(1, (p - C[i]).dot(d) / max(d.length_squared, 1e-12)))
            e = (p - C[i] - d * t)
            e.x = 0
            best = min(best, (e.length, (i + t) / (n - 1)))
        return best[1]

    def b(bm):
        rings = []
        for i, (y, z, rx, ry) in enumerate(R):
            d = (C[min(i + 1, n - 1)] - C[max(i - 1, 0)]).normalized()
            up = d.cross(Vector((1, 0, 0)))
            ring = []
            for j in range(sides):
                a = TAU * (j + .5) / sides
                c, s = math.cos(a), math.sin(a)
                if power != 1:
                    c, s = math.copysign(abs(c) ** power, c), math.copysign(abs(s) ** power, s)
                ring.append(bm.verts.new(V(C[i] + Vector((c * rx, 0, 0)) + up * s * ry)))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for j in range(sides):
                bm.faces.new((r0[j], r0[(j + 1) % sides], r1[(j + 1) % sides], r1[j]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])

    def hue(p, nn, c):
        q = paint(at(p), nn, p)
        return rgb(q) if isinstance(q, str) else q

    def w(p):
        u = at(p)
        for (a, ua), (c, uc) in zip(bones, bones[1:]):
            if u <= uc:
                t = ease(ua, uc, u)
                return [(a, 1 - t), (c, t)] if .001 < t < .999 else [(c if t > .5 else a, 1)]
        return [(bones[-1][0], 1)]
    m.part(bone, col, b, smooth=smooth, paint=hue if paint else None, bend=w if bones else None, **k)
    return at


def sheet(m, bone, rows, col, paint=None, thick=.008, **k):
    """A thin winglike surface. rows: lists of points across, one list per step along; it is closed underneath."""
    def b(bm):
        T = [[bm.verts.new(V(Vector(p) + Vector((0, thick * math.sin(math.pi * min(1, .25 + j / (len(r) - 1) * .75)), 0)))) for j, p in enumerate(r)] for r in rows]
        U = [[bm.verts.new(V(Vector(p) - Vector((0, thick * .4, 0)))) for p in r] for r in rows]
        N, M = len(rows), len(rows[0])
        for i in range(N - 1):
            for j in range(M - 1):
                bm.faces.new((T[i][j], T[i][j + 1], T[i + 1][j + 1], T[i + 1][j]))
                bm.faces.new((U[i][j], U[i + 1][j], U[i + 1][j + 1], U[i][j + 1]))
            for j in (0, M - 1):
                bm.faces.new((T[i][j], T[i + 1][j], U[i + 1][j], U[i][j]))
        for i in (0, N - 1):
            for j in range(M - 1):
                bm.faces.new((T[i][j], T[i][j + 1], U[i][j + 1], U[i][j]))
    if paint:
        paint.by_face = True
    m.part(bone, col, b, smooth=False, paint=paint, **k)


def table(rows, u):
    for a, b in zip(rows, rows[1:]):
        if u <= b[0]:
            t = (u - a[0]) / (b[0] - a[0])
            return [x + (y - x) * t for x, y in zip(a[1:], b[1:])]
    return list(rows[-1][1:])


BROAD = [(0, .0, .95), (.2, .1, 1.0), (.42, .2, .98), (.62, .12, .9), (.82, -.05, .72), (1, -.3, .34)]
SHARP = [(0, .0, .9), (.2, .12, .92), (.42, .24, .84), (.62, .1, .7), (.82, -.2, .48), (1, -.62, .12)]


def open_wing(m, at, span, chord, covert, flight, under=None, shape=BROAD, fingers=4, parent='body', steps=12):
    """Open wings, flat along x: bones oL/oR at the shoulder and qL/qR at the wrist."""
    X, Y, Z = at
    for n, sx in (('L', 1), ('R', -1)):
        o = m.bone('o' + n, (sx * X, Y, Z), parent)
        q = m.bone('q' + n, (sx * (X + span * .42), Y, Z + chord * .1), o)
        rows = []
        for i in range(steps + 1):
            s = i / steps
            le, ch = table(shape, s)
            zig = 1 + (.05 if i % 2 else -.03)
            rows.append([(sx * (X + s * span), Y + .05 * chord * math.sin(s * math.pi) + .06 * chord * (math.sin(f * math.pi) - f * .6), Z + chord * (le - ch * f * (zig if f == 1 else 1))) for f in (0, .16, .42, .72, 1)])

        def w(p, sx=sx, o=o, q=q):
            t = ease(.34, .5, (abs(p.x) - X) / span)
            return [(o, 1 - t), (q, t)] if .001 < t < .999 else [(q if t > .5 else o, 1)]

        def hue(p, nn, c):
            s = max(0, min(1, (abs(p.x) - X) / span))
            le, ch = table(shape, s)
            f = (Z + chord * le - p.z) / (chord * ch + 1e-6)
            k = .92 if int(s * steps) % 2 else 1.06
            base = rgb(flight) if f > .46 or s > .8 else rgb(covert)
            if nn.y < -.2:
                base = mix(base, rgb(under or covert), .55)
            return tuple(min(1, v * k) for v in base)
        sheet(m, o, rows, covert, paint=hue, thick=.035 * chord, bend=w)
        le, ch = table(shape, 1)
        for i in range(fingers):  # the long feathers at the tip, spread like a hand
            a = math.radians(8 + i * (58 / max(1, fingers - 1)))
            r = Vector((sx * (X + span * (.98 - .05 * i)), Y + .004, Z + chord * (le - .04 - .1 * i)))
            d = Vector((sx * math.cos(a), 0, -math.sin(a)))
            c = Vector((math.sin(a) * sx, 0, math.cos(a)))
            ln = chord * (.5 - .02 * i)
            sheet(m, q, [[r + d * ln * u + c * (.075 * chord * w_), ] + [r + d * ln * u - c * (.075 * chord * w_)] for u, w_ in ((-.2, .8), (.5, 1), (1, .25))], flight, thick=.012 * chord, bend=lambda p, q=q: [(q, 1)])


def folded(m, side, covert, flight, tip=None, parent='body', bars=0):
    """The closed wing. side: (y, z, half width, half height) stations for the left one, plus its x."""
    st, X, at = side
    for n, sx in (('L', 1), ('R', -1)):
        b = m.bone('wing' + n, (sx * at[0], at[1], at[2]), parent)
        dark = tip or flight

        def hue(u, nn, p):
            c = rgb(covert) if u < .4 else mix(rgb(covert), rgb(flight), ease(.4, .48, u)) if u < .7 else rgb(dark)
            return tuple(v * (1 + (.07 if bars and int(u * bars) % 2 else -.03)) for v in c)
        loft(m, b, st, covert, sides=8, sub=2, x=sx * X, paint=hue)
        y0, z0, _, h = st[2]
        y1, z1 = st[-1][0], st[-1][1]
        for i in range(3):  # long feathers lying over one another
            k = i * .3
            loft(m, b, [(y0 - h * (.1 + k), z0, .002, h * .16), (y0 + (y1 - y0) * .55 - h * (.2 + k * .8), z0 + (z1 - z0) * .6, .006, h * .17), (y1 - h * .1 * i, z1 + (z0 - z1) * (.02 + .12 * i), .002, h * .04)], dark if i != 1 else flight, sides=5, sub=2, x=sx * (X + st[2][2] * .82 - .002 * i), smooth=False)


def eyes(m, bone, at, r, col=DARK, ring=None):
    for sx in (-1, 1):
        if ring:
            m.egg(bone, (sx * at[0], at[1], at[2]), (r * .75, r * 1.5, r * 1.5), ring, seg=9, rings=5)
        m.egg(bone, (sx * (at[0] + r * .35), at[1], at[2]), (r * .7, r, r), col, seg=7, rings=5)
        m.egg(bone, (sx * (at[0] + r * .95), at[1] + r * .4, at[2] + r * .35), r * .28, '#ffffff', seg=5, rings=3)


# ---------------------------------------------------------------- reaching for things
def turnyz(v, a):
    a = math.radians(a)
    return (v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a))


def reach(m, chain, tip, target, fixed=None, start=None, aim=None, stiff=.00002):
    """Pitch angles that bring `tip` (y, z) of the last bone of the chain to a point. aim: final slope of that bone."""
    fixed = fixed or {}
    J = [(m.bones[b][0].y, m.bones[b][0].z) for b in chain] + [tip]

    def fk(A):
        p, s = J[0], 0
        for i, a in enumerate(A):
            s += a
            v = turnyz((J[i + 1][0] - J[i][0], J[i + 1][1] - J[i][1]), s)
            p = (p[0] + v[0], p[1] + v[1])
        return p, s

    def cost(A):
        p, s = fk(A)
        return math.hypot(p[0] - target[0], p[1] - target[1]) * 10 + stiff * sum((a - (start or {}).get(b, 0)) ** 2 for a, b in zip(A, chain)) + (abs(s - aim) * .012 if aim is not None else 0)
    A = [fixed.get(b, (start or {}).get(b, 0)) for b in chain]
    step, best = 24, cost(A)
    while step > .3:
        moved = False
        for i, b in enumerate(chain):
            if b in fixed:
                continue
            for d in (step, -step):
                B = A[:]
                B[i] += d
                c = cost(B)
                if c < best - 1e-7:
                    A, best, moved = B, c, True
        for i in range(len(chain)):
            for j in range(i + 1, len(chain)):
                if chain[i] in fixed or chain[j] in fixed:
                    continue
                for d in (step, -step):
                    B = A[:]
                    B[i] += d
                    B[j] -= d
                    c = cost(B)
                    if c < best - 1e-7:
                        A, best, moved = B, c, True
        if not moved:
            step /= 2
    return {b: dict(r=(a, 0, 0)) for b, a in zip(chain, A)}


SHUT = {'oL': dict(s=NONE), 'oR': dict(s=NONE)}
OPEN = {'wingL': dict(s=NONE), 'wingR': dict(s=NONE)}


def flap(t, up=46, down=30, lag=.13, sweep=6):
    """One beat: the wrist follows the shoulder, folds on the way up and opens on the way down."""
    a = keys(t, (0, 1), (.46, -1), (1, 1))
    b = keys((t - lag) % 1, (0, 1), (.46, -1), (1, 1))
    z = (up - down) / 2 + (up + down) / 2 * a
    fold = 34 * win(t, .5, .68, .8, .98)
    o = {}
    for n, s in (('L', 1), ('R', -1)):
        o['o' + n] = dict(r=(-6 * a, s * -sweep * b, s * z))
        o['q' + n] = dict(r=(0, s * fold * .6, s * ((b - a) * 26 - fold)))
    return add(OPEN, o), a


# ---------------------------------------------------------------- long legs
def wader(id, leg, body, neck, bill, back, belly, wing, legc, billc, headc, flight=None, crown=None, mask=None, big=1.0, web=False, curve=0, bent=False, plume=False, shape=BROAD, span=.6, fly='out', nr=(.42, .2), eye=DARK, ring=None):
    m = Model(id)
    L, (bl, bh) = leg, body
    y = L + bh * .75
    flight = flight or wing
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, y, 0))
    by, bz = y + bh * .3, bl * .78
    N = [(by + b, bz + a) for a, b in neck]
    HY, HZ = N[-1]
    k = len(N) - 1
    at = [N[0], N[max(1, round(k * .4))], N[round(k * .7)]]
    m.bone('n1', (0, *at[0]), 'body')
    m.bone('n2', (0, *at[1]), 'n1')
    m.bone('n3', (0, *at[2]), 'n2')
    m.bone('head', (0, HY, HZ), 'n3')
    m.bone('tail', (0, y + bh * .1, -bl * .85), 'body')
    two = lambda u, n, p: mix(rgb(belly), rgb(back), ease(-.45, .25, n.y + (p.y - y) / bh * .4))  # noqa: E731
    loft(m, 'body', [(y + bh * .34, bl * 1.02, bh * .2, bh * .24), (y + bh * .16, bl * .82, bh * .56, bh * .66), (y - bh * .02, bl * .42, bh * .84, bh * .96), (y, -bl * .05, bh * .84, bh * .92), (y + bh * .1, -bl * .5, bh * .62, bh * .66), (y + bh * .16, -bl * .92, bh * .3, bh * .3), (y + bh * .14, -bl * 1.12, bh * .1, bh * .1)], back, sides=14, paint=two)
    loft(m, 'tail', [(y + bh * .2, -bl * .78, bh * .3, bh * .14), (y + bh * .15, -bl * 1.15, bh * .34, bh * .06), (y + bh * .08, -bl * 1.42, bh * .3, bh * .02)], flight if id != 'avocetta' else belly, sides=8, sub=2)
    r0, r1 = bh * nr[0], bh * nr[1]
    cols = lambda u, n, p: (mix(rgb(belly), rgb(headc), ease(.05, .3, u)) if not plume else mix(rgb(headc), rgb('#4a5056'), (1 if n.z > .72 and .12 < u < .85 and int(u * 22) % 2 else 0)))  # noqa: E731
    loft(m, 'n1', [(by - bh * .2, bz - bl * .3, r0 * 1.35, r0 * 1.3)] + [(a, b, r0 + (r1 - r0) * ease(0, .55, i / k), r0 + (r1 - r0) * ease(0, .55, i / k)) for i, (a, b) in enumerate(N)], headc, sides=9, sub=3, paint=cols, bones=[('body', 0), ('n1', .22), ('n2', .52), ('n3', .78), ('head', 1)])
    h = max(r1 * 1.25, .036 * big)
    top = rgb(crown) if crown else None

    def skull(u, n, p):
        if mask and mask(p, HY, HZ, h):
            return crown
        return top if top and n.y > .25 and p.y > HY + h * .55 else headc
    loft(m, 'head', [(HY + h * .5, HZ - h * 1.15, h * .3, h * .3), (HY + h * .55, HZ - h * .5, h * .78, h * .82), (HY + h * .58, HZ + h * .4, h * .84, h * .88), (HY + h * .42, HZ + h * 1.25, h * .58, h * .6), (HY + h * .32, HZ + h * 1.75, h * .34, h * .36)], headc, sides=11, paint=skull)
    z0, y0 = HZ + h * 1.6, HY + h * .34
    if bent:  # the flamingo's bill, bent in the middle like a boomerang
        loft(m, 'head', [(y0, z0 - h * .2, h * .42, h * .46), (y0 - h * .02, z0 + bill * .38, h * .4, h * .46), (y0 - bill * .24, z0 + bill * .76, h * .32, h * .42), (y0 - bill * .62, z0 + bill * .88, h * .16, h * .2), (y0 - bill * .82, z0 + bill * .84, .004, .004)], billc, sides=8, paint=lambda u, n, p: DARK if u > .56 else mix(rgb(billc), rgb('#e8909a'), ease(.25, .5, u)))
    else:
        loft(m, 'head', [(y0 + curve * bill * (i / 4) ** 2, z0 + bill * i / 4 - (h * .2 if not i else 0), h * w, h * w * 1.15) for i, w in enumerate((.36, .27, .2, .12, .02))], billc, sides=7, paint=lambda u, n, p: mix(rgb(billc), rgb(DARK), .0 if n.y < .2 else .28))
    eyes(m, 'head', (h * .74, HY + h * .72, HZ + h * .62), .0105 * big, eye, ring)
    if plume:
        for sx in (-1, 1):
            m.tube('head', [(sx * h * .5, HY + h * 1.0, HZ + h * .7), (sx * h * .5, HY + h * 1.05, HZ - h * .5), (sx * h * .16, HY + h * .75, HZ - h * 1.6), (sx * h * .1, HY + h * .1, HZ - h * 3.6)], [h * .12, h * .24, h * .18, .002], crown, sides=5)
        for i in range(5):  # the long feathers hanging from the breast
            x = (i - 2) * bh * .14
            m.tube('n1', [(x, by + .02, bz + bl * .16), (x * 1.1, by - bh * .5, bz + bl * .2), (x * .8, by - bh * 1.15, bz + bl * .05)], [.007, .009, .002], '#f4f1e8', sides=4)
    ws = [(y + bh * .42, bl * .62, bh * .08, bh * .16), (y + bh * .28, bl * .36, bh * .16, bh * .5), (y + bh * .16, -bl * .2, bh * .17, bh * .62), (y + bh * .14, -bl * .75, bh * .11, bh * .34), (y + bh * .08, -bl * 1.3, bh * .03, bh * .06)]
    folded(m, (ws, bh * .72, (bh * .6, y + bh * .4, bl * .5)), back if id == 'airone' else wing, wing, flight, bars=16)
    open_wing(m, (bh * .45, y + bh * .52, bl * .5), span, bl * 1.25, wing if id != 'airone' else back, flight, shape=shape, fingers=5 if shape is BROAD else 2)
    kx, ky = bh * .36, L * .54
    for n, sx in (('L', 1), ('R', -1)):
        # hip and thigh do not follow the body, so the feet stay where they are when it leans
        m.bone('leg' + n, (sx * kx, L + bh * .35, -bl * .02), 'root')
        m.bone('shin' + n, (sx * kx, ky, -.022 * big), 'leg' + n)
        m.bone('foot' + n, (sx * kx, .014, .0), 'shin' + n)
        loft(m, 'leg' + n, [(L + bh * .3, -bl * .02, bh * .24, bh * .32), (L + bh * .02, -bl * .03, bh * .15, bh * .2), (L - bh * .3, -.012 * big, .013 * big, .014 * big), (ky, -.022 * big, .0095 * big, .01 * big)], legc, sides=7, sub=2, x=sx * kx, paint=lambda u, nn, p: belly if u < .5 else legc)
        m.egg('shin' + n, (sx * kx, ky, -.022 * big), .0155 * big, legc, seg=7, rings=5)
        m.tube('shin' + n, [(sx * kx, ky, -.022 * big), (sx * kx, .012, 0)], [.0095 * big, .0085 * big], legc, sides=6)
        toes = [(math.sin(a) * .088 * big, math.cos(a) * .088 * big) for a in (-.52, 0, .52)]
        for a, b in toes + [(0, -.04 * big)]:
            m.tube('foot' + n, [(sx * kx, .013, 0), (sx * kx + a * .55, .013, b * .55), (sx * kx + a, .004, b)], [.0085 * big, .007 * big, .003], legc, sides=5)
        if web:
            m.plate('foot' + n, [(0, 0), (toes[0][0] * .86, -toes[0][1] * .86), (0, -toes[1][1] * .8), (toes[2][0] * .86, -toes[2][1] * .86)], .004, legc, at=(sx * kx, .006, 0), r3=(-90, 0, 0))
    neckb = ['n1', 'n2', 'n3', 'head']
    ch = ['body'] + neckb
    tip = (y0 - bill * .8, z0 + bill * .85) if bent else (y0 + curve * bill, z0 + bill)
    lean = {'airone': 20, 'avocetta': 32, 'cavaliere': 42, 'fenicottero': 10}[id]
    fz = {'airone': .36, 'avocetta': .24, 'cavaliere': .16, 'fenicottero': .3}[id]
    down = reach(m, ch, tip, (.02, fz), fixed={'body': lean}, start={'n1': 40, 'n2': 30, 'n3': 20, 'head': 20}, aim=168 if bent else 62 if id != 'avocetta' else 50)
    ready = reach(m, ch, tip, (y - bh * .3, bl * 1.5 + bill + neck[-1][1] * .55), fixed={'body': lean * .7}, start={'n1': 30, 'n2': 10, 'n3': -10}, aim=26)
    if fly == 'in':  # herons fly with the neck drawn in
        air = reach(m, neckb[:3], (HY, HZ), (by + bh * .75, bz + bl * .42), start={'n1': -30, 'n2': 95, 'n3': -60}, stiff=.00001)
    else:
        ln = sum(math.dist(p, q) for p, q in zip(N, N[1:]))
        air = reach(m, neckb[:3], (HY, HZ), (by - bh * .1, bz + ln * .95), start={'n1': 50, 'n2': 30, 'n3': 10}, stiff=.000004)
    air['head'] = dict(r=(-sum(air[b]['r'][0] for b in neckb[:3]) + 2, 0, 0))
    shake = lambda t, a, b: S(t, 14) * win(t, a, a + .02, b - .02, b)  # noqa: E731

    def idle(t):
        one = win(t, .3, .38, .9, .97) if id in ('fenicottero', 'airone') else 0  # rests on one leg
        q = 26 * win(t, .08, .1, .24, .27) - 34 * win(t, .44, .47, .62, .66) + 12 * win(t, .8, .82, .9, .93)
        return add(SHUT, {'body': dict(p=(0, .004 * S(t, 2), 0), r=(1.2 * S(t, 2), 0, 2.2 * one)), 'n1': dict(r=(1.8 * S(t, 2, .1), 0, 0)), 'n2': dict(r=(-2.4 * S(t, 2, .15), q * .2, 0)), 'n3': dict(r=(1.2 * S(t, 2, .2), q * .3, 0)), 'head': dict(r=(-1.5 * S(t, 2), q * .7 + 9 * shake(t, .7, .78), 0)),
                          'tail': dict(r=(0, 12 * shake(t, .7, .78), 0)), 'wingL': dict(r=(0, 0, 2 + S(t, 2) + 3 * shake(t, .7, .78))), 'wingR': dict(r=(0, 0, -2 - S(t, 2) - 3 * shake(t, .7, .78))),
                          'legR': dict(r=(18 * one, 0, 0)), 'shinR': dict(r=(-104 * one, 0, 0)), 'footR': dict(r=(70 * one, 0, 0))})

    dur = {'airone': 1.7, 'avocetta': .95, 'cavaliere': 1.25, 'fenicottero': 1.9}[id]
    amp = math.degrees(math.asin(min(.6, .55 / 1.3 * dur * .6 / 2 / (L + bh * .35))))

    def step(t):
        """Stance for six tenths of the cycle, then the foot folds up and swings through."""
        t %= 1
        if t < .6:
            return -amp + 2 * amp * t / .6, 0, 0
        u = (t - .6) / .4
        f = math.sin(math.pi * u) ** .8
        return amp - 2 * amp * ease(0, 1, u) + 22 * f, -58 * f, 44 * f

    def walk(t):
        o = {}
        for n, s in (('L', 0), ('R', .5)):
            a, b, c = step(t + s)
            o['leg' + n], o['shin' + n], o['foot' + n] = dict(r=(a, 0, 0)), dict(r=(b, 0, 0)), dict(r=(-a * .9 - b * .6 if c == 0 else c - a, 0, 0))
        u = (t * 2 + .1) % 1  # the head waits for the body, then catches up
        h_ = keys(u, (0, 1), (.7, -1), (1, 1))
        return add(o, {'body': dict(p=(0, .007 * S(t, 2, .1), 0), r=(2, 0, 1.6 * S(t)))}, {'n1': dict(r=(7 * h_, 0, 0)), 'n2': dict(r=(-3 * h_, 0, 0)), 'n3': dict(r=(-3 * h_, 0, 0)), 'head': dict(r=(-1 * h_ - 2, 0, 0))}, SHUT)

    def feed(t):
        if id == 'airone':  # it leans out, waits, strikes, and shakes the catch down
            a, b = win(t, .05, .2, .8, .95), win(t, .5, .525, .6, .7)
            g = win(t, .7, .76, .84, .92)
            p = add(times(ready, a * (1 - b)), times(down, b))
            return add(SHUT, p, {'n2': dict(r=(-10 * g, 0, 0)), 'head': dict(r=(-34 * g + 6 * S(t, 12) * g, 0, 0))})
        a = win(t, .02, .16, .86, .98)
        if id == 'avocetta':  # sweeps the bill from side to side
            q = S(t, 3)
            return add(SHUT, times(down, a), {'body': dict(r=(0, 9 * q * a, 0)), 'n1': dict(r=(0, 22 * q * a, 0)), 'head': dict(r=(0, 16 * S(t, 3, -.06) * a, 0))})
        if bent:
            return add(SHUT, times(down, a), {'n1': dict(r=(0, 10 * S(t, 1) * a, 0)), 'head': dict(r=(3 * S(t, 9) * a, 12 * S(t, 2) * a, 0)), 'body': dict(p=(0, .004 * S(t, 9) * a, 0))})
        b = max(win(t, c, c + .04, c + .06, c + .12) for c in (.2, .36, .44, .66))  # quick pecks
        return add(SHUT, times(down, a * (.62 + .38 * b)), {'head': dict(r=(0, 20 * win(t, .52, .55, .6, .64), 0))})

    def alert(t):
        q = 16 * keys(t, (0, 0), (.12, 1), (.45, 1), (.52, -1), (.88, -1), (1, 0))
        return add(SHUT, {'body': dict(r=(-7, 0, 0)), 'n1': dict(r=(-4 if not bent else 6, 0, 0)), 'n2': dict(r=(9, 0, 0)), 'n3': dict(r=(4, 0, 0)), 'head': dict(r=(-3 + 2 * S(t, 2), q, 0)), 'wingL': dict(r=(0, 0, 5 + 1.5 * S(t, 6))), 'wingR': dict(r=(0, 0, -5 - 1.5 * S(t, 6)))})

    def flee(t):
        w, a = flap(t)
        o = {}
        for n, d in (('L', 0), ('R', 5)):
            o['leg' + n], o['shin' + n], o['foot' + n] = dict(r=(84 + d - 3 * a, 0, 0), p=(0, -.035 * a, 0)), dict(r=(5, 0, 0)), dict(r=(50, 0, 0))
        return add(w, air, o, {'body': dict(p=(0, -.035 * a, 0), r=(3 + 2.5 * a, 0, 0)), 'n1': dict(r=(-2.5 * a, 0, 0))})
    m.clip('idle', 7, idle)
    m.clip('move', dur, walk)
    m.clip('feed', 4.6 if id != 'airone' else 5.4, feed)
    m.clip('alert', 3, alert)
    m.clip('flee', {'airone': .72, 'avocetta': .38, 'cavaliere': .42, 'fenicottero': .56}[id], flee)
    return m


# ---------------------------------------------------------------- birds on a post
def perched(id, s, back, belly, wing, flight, bill, billc, legc, slim=1.0, headr=1.0, tail=.1, neck=0, shape=BROAD, span=.32, chord=.19, spread=False, face=None, patch=None):
    m = Model(id)
    k = lambda *p: tuple(v * s for v in p)  # noqa: E731
    m.bone('root', (0, 0, 0))
    m.bone('body', k(0, .07, 0))
    m.bone('neck', k(0, .27, .02), 'body')
    hy, hz = .36 + neck, .035 + neck * .3
    m.bone('head', k(0, hy - .03, hz), 'neck')
    m.bone('tail', k(0, .1, -.075), 'body')
    w = .092 * slim
    coat = lambda u, n, p: mix(rgb(back), rgb(belly), ease(.0, .5, n.z + n.y * -.25)) if u > .12 else rgb(back)  # noqa: E731
    loft(m, 'body', [k(.05, -.05, .03, .03), k(.075, -.03, w * .72, .075), k(.14, -.012, w, .1), k(.21, .0, w * .95, .097), k(.275, .012, w * .7, .074), k(.32 + neck * .5, .024 + neck * .2, w * .56, .056)], back, sides=13, sub=2, paint=coat, bones=[('body', 0), ('body', .62), ('neck', 1)])
    if neck:
        loft(m, 'neck', [k(.27, .014, w * .62, .062), k(.3 + neck * .4, .03, w * .5, .046), k(hy - .01, hz, .042, .042)], back, sides=10, sub=3, bones=[('neck', 0), ('neck', .5), ('head', 1)])
    r = .07 * headr
    loft(m, 'head', [k(hy + r * .1, hz - r * 1.12, r * .34, r * .4), k(hy + r * .16, hz - r * .6, r * .86, r * .92), k(hy + r * .14, hz + r * .15, r * .96, r), k(hy + r * .02, hz + r * .85, r * .62, r * .66), k(hy - r * .02, hz + r * 1.25, r * .28, r * .3)], back, sides=12, paint=(lambda u, n, p: face(u, n, Vector(p) / s, hy, hz, r)) if face else None)
    if bill:
        z = hz + r * 1.05
        loft(m, 'head', [k(hy + .002, z - .01, .02, .021), k(hy, z + bill * .5, .013, .014), k(hy - (.004 if not spread else -.002), z + bill, .003, .004)], billc, sides=7, paint=lambda u, n, p: mix(rgb(billc), rgb('#c0503a'), .7 if n.y < -.3 and id == 'martino' else 0))
        if spread:
            m.tube('head', [k(0, hy + .004, z + bill * .86), k(0, hy - .008, z + bill * 1.06), k(0, hy - .03, z + bill * 1.03)], [.0065 * s, .005 * s, .002], billc, sides=5)
    ws = [k(.275, .035, .012, .02), k(.235, .0, .021, .056), k(.165, -.04, .02, .066), k(.09, -.085, .013, .042), k(.025 - tail * .2, -.125 - tail * .25, .004, .01)]
    folded(m, (ws, w * s * .93, k(w * .85, .26, .02)), wing, flight, bars=12)
    if patch:
        m.tube('body', [k(0, .3, -.05), k(0, .2, -.1), k(0, .1, -.1)], [.02 * s, .03 * s, .02 * s], patch, sides=6, flat=.4)
    loft(m, 'tail', [k(.11, -.07, .03, .016), k(.05, -.11 - tail * .4, .04, .008), k(.0 - tail * .45, -.13 - tail * .8, .036, .003)], flight, sides=7, sub=2, smooth=False)
    open_wing(m, k(w * .55, .25, .035), span * s, chord * s, wing, flight, belly if id == 'gufo' else None, shape=shape, fingers=4 if shape is BROAD else 2)
    for sx, n in ((1, 'L'), (-1, 'R')):
        m.bone('leg' + n, k(sx * .035, .09, .0), 'root')
        loft(m, 'leg' + n, [k(.1, .0, .026, .03), k(.055, .004, .017, .019), k(.03, .006, .009, .009), k(.008, .008, .008, .008)], legc, sides=6, x=sx * .035 * s, paint=lambda u, nn, p: belly if u < .45 else legc)
        for a in (-.55, 0, .55, math.pi):
            ln = .05 if a != math.pi else .032
            m.tube('leg' + n, [k(sx * .035, .009, .008), k(sx * .035 + math.sin(a) * ln, .007, .008 + math.cos(a) * ln)], [.0075 * s, .003 * s], legc, sides=5)
        if spread:
            m.plate('leg' + n, [(0, 0), (-.026 * s, -.043 * s), (0, -.05 * s), (.026 * s, -.043 * s)], .004 * s, legc, at=k(sx * .035, .006, .008), r3=(-90, 0, 0))

    def look(t):
        return 46 * win(t, .06, .085, .2, .23) - 52 * win(t, .3, .33, .5, .53) + 28 * win(t, .74, .76, .88, .91)

    def dry(t):
        q = S(t, 2) + .5 * S(t, 20) * win(t, .55, .6, .72, .78)
        o = dict(OPEN)
        for n, d in (('L', 1), ('R', -1)):
            o = add(o, {'o' + n: dict(r=(-72, d * 14, d * (12 + 3 * q))), 'q' + n: dict(r=(0, d * (24 + 2 * q), d * -8))})
        return o

    def idle(t):
        h = look(t)
        if spread:
            return add(dry(t), {'body': dict(r=(S(t, 2), 0, 0)), 'neck': dict(r=(4 * S(t), h * .4, 0)), 'head': dict(r=(-4, h * .7, 5 * S(t, 2)))})
        b = win(t, .56, .575, .59, .61) + win(t, .63, .645, .66, .68)  # two little bows
        o = {'body': dict(r=(1.2 * S(t, 3) + 9 * b, 0, 0)), 'neck': dict(r=(-5 * b, h * .35, 0)), 'head': dict(r=(-6 * b, h * .75, 7 * S(t, 2) * win(t, .1, .2, .8, .9))), 'tail': dict(r=(-24 * b, 0, 0)), 'wingL': dict(r=(0, 0, 1.5 + S(t, 3))), 'wingR': dict(r=(0, 0, -1.5 - S(t, 3)))}
        if id == 'gufo':  # the whole head goes round, slowly
            g = 82 * keys(t, (0, 0), (.1, 0), (.22, 1), (.42, 1), (.54, -.9), (.76, -.9), (.88, 0), (1, 0))
            o.update({'neck': dict(r=(0, g * .3, 0)), 'head': dict(r=(0, g * .7, 12 * win(t, .28, .31, .37, .4)))})
        return add(SHUT, o)

    def alert(t):
        q = keys(t, (0, 0), (.1, 1), (.46, 1), (.54, -1), (.9, -1), (1, 0))
        return add(dry(t) if spread else SHUT, {'body': dict(r=(-7, 0, 0), s=(.95, 1.05, .95)), 'neck': dict(r=(4, 0, 0), p=(0, .012 * s, 0)), 'head': dict(r=(3, 14 * q, 5 * q)), 'tail': dict(r=(-10 * abs(S(t, 3)), 0, 0))})

    def flee(t):
        q, a = flap(t, 54, 36)
        return add(q, {'body': dict(p=(0, (.05 - .03 * a) * s, 0), r=(56 + 4 * a, 0, 0)), 'neck': dict(r=(-14 - 2 * a, 0, 0)), 'head': dict(r=(-38 - 2 * a, 0, 0)), 'tail': dict(r=(-26 + 5 * a, 0, 0)), 'legL': dict(r=(96, 0, 0), p=(0, .05 * s, 0)), 'legR': dict(r=(96, 0, 0), p=(0, .05 * s, 0)), 'oL': dict(r=(-46, 0, 0)), 'oR': dict(r=(-46, 0, 0))})
    d = 9 if id == 'gufo' else 6
    m.clip('idle', d, idle)
    m.clip('move', d, idle)
    m.clip('alert', 3, alert)
    m.clip('flee', {'martino': .24, 'cormorano': .4}.get(id, .62), flee)
    return m


def martino():
    def face(u, n, p, hy, hz, r):
        if p.y < hy - r * .45 and p.z > hz - r * .2:
            return '#f7efdf'
        if abs(p.x) > r * .55 and -r * .4 < p.y - hy < r * .25 and p.z > hz - r * .1:
            return '#e0803a'
        if abs(p.x) > r * .5 and p.y < hy + r * .2 and p.z < hz - r * .15:
            return '#f7efdf'
        return mix(rgb('#2f86b0'), rgb('#7fc6dc'), .55 if int((p.z + p.x) * 95) % 3 == 0 else 0)
    m = perched('martino', .72, '#2f86b0', '#e0803a', '#2a7ba6', '#1d5878', .15, '#2a2320', '#d0533a', headr=1.12, tail=.02, face=face, patch='#6fd0e6', shape=SHARP, span=.27, chord=.15)
    eyes(m, 'head', (.053 * .72, .383 * .72, .082 * .72), .0092)
    return m


def cormorano():
    G, D = '#2c3a37', '#3f4d48'
    m = perched('cormorano', 1.5, G, D, '#4a4a3c', '#232c2b', .085, '#c9a24a', '#2a2826', slim=.86, headr=.68, tail=.16, neck=.1, spread=True, span=.42, chord=.2, face=lambda u, n, p, hy, hz, r: '#e8dfc8' if p.y < hy - r * .25 and p.z > hz + r * .1 else '#e0b04a' if p.z > hz + r * .75 else G)
    eyes(m, 'head', (.038 * 1.5, .476 * 1.5, .088 * 1.5), .0105, '#1f7f78')
    return m


def gufo():
    s = 1.05

    def face(u, n, p, hy, hz, r):
        return '#b08a5a' if int((p.x + 3) * 60) % 2 or n.z > .5 else '#8f6b42'
    m = perched('gufo', s, '#b08a5a', '#ead9b4', '#a07a4c', '#6f5236', 0, DARK, '#ead9b4', slim=1.04, headr=1.3, tail=.04, face=face, span=.5, chord=.24)
    hy, hz = .36 * s, .035 * s
    for sx in (-1, 1):  # the two halves of the face, like a cut apple
        m.lathe('head', (sx * .036 * s, hy + .008 * s, hz + .068 * s), [(.05 * s, 0), (.047 * s, .012), (.022 * s, .02), (0, .021)], '#efe2c2', r3=(84, 0, sx * -4), sides=14, paint=lambda p, n, c, sx=sx: rgb('#7a5a3a') if math.hypot(p.x - sx * .036 * s, p.y - hy - .008 * s) > .045 * s else mix(rgb('#4a382a'), rgb('#efe2c2'), ease(.016, .034, math.hypot(p.x - sx * .036 * s, p.y - hy - .008 * s) / s)))
        z = hz + .088 * s
        m.egg('head', (sx * .036 * s, hy + .012 * s, z), (.0175 * s, .018 * s, .009 * s), '#f0c63e', seg=10, rings=6)
        m.egg('head', (sx * .036 * s, hy + .012 * s, z + .0065 * s), (.0095 * s, .0105 * s, .005 * s), '#1a1614', seg=8, rings=5)
        m.egg('head', (sx * .032 * s, hy + .017 * s, z + .0115 * s), .003 * s, '#ffffff', seg=5, rings=3)
        m.tube('head', [(sx * .03 * s, hy + .08 * s, hz + .02 * s), (sx * .04 * s, hy + .115 * s, hz + .008 * s)], [.015 * s, .003], '#7a5a3a', sides=5)
        m.tube('head', [(sx * .012 * s, hy + .03 * s, z), (sx * .034 * s, hy + .043 * s, z), (sx * .062 * s, hy + .042 * s, z - .012 * s)], [.004, .007, .003], '#7a5a3a', sides=5)
    m.tube('head', [(0, hy + .0 * s, hz + .088 * s), (0, hy - .016 * s, hz + .104 * s), (0, hy - .032 * s, hz + .1 * s)], [.009 * s, .01 * s, .002], '#3a3230', sides=6)
    for i in range(15):
        a, y = (i % 5 - 2) * .3 + (.12 if i // 5 % 2 else 0), .125 + (i // 5) * .05
        m.egg('body', (math.sin(a) * .094 * s, y * s, (math.cos(a) * .099 - .004) * s), (.005 * s, .017 * s, .005 * s), '#8a6640', seg=5, rings=4)
    return m


# ---------------------------------------------------------------- swimmers
def chain(m, st, n, sub, first='body'):
    """Bones along a loft: returns their names and the (name, u) list for the skin."""
    P = spline(st, sub)
    out = []
    for i in range(n):
        u = i / n
        q = P[round(u * (len(P) - 1))]
        out.append((m.bone(first if not i else f's{i}', (0, q[0], q[1]), out[-1][0] if out else 'root'), u))
    return [b for b, _ in out], out + [(out[-1][0], 1)]


def wave(names, t, amp, waves, k=1, up=False, head=.25):
    o = {}
    n = len(names)
    for i, b in enumerate(names):
        a = amp * (head + (1 - head) * i / n) * S(t, k, -i / n * waves)
        o[b] = dict(r=(a, 0, 0) if up else (0, a, 0))
    return o


def cefalo():
    m = Model('cefalo')
    m.bone('root', (0, 0, 0))
    st = [(.0, .35, .012, .01), (.002, .3, .036, .034), (.004, .22, .055, .056), (.004, .08, .064, .074), (.002, -.08, .05, .064), (.004, -.22, .024, .034), (.004, -.31, .012, .024)]
    N, B = chain(m, st, 6, 2)
    A, G, W = '#6d8896', '#c3d2d6', '#f8f6ec'

    def skin(u, n, p):
        c = mix(rgb(W), mix(rgb(G), rgb(A), ease(.1, .75, n.y)), ease(-.5, 0, n.y))
        k = .8 if abs(n.y) < .72 and u > .22 and int((p.y + 1) * 78) % 2 else 1.04  # the dark lines along the flanks
        return tuple(min(1, v * k) for v in c)
    loft(m, 'body', st, G, sides=14, sub=2, paint=skin, bones=B)
    fin = lambda b, pts, at, r3=(0, -90, 0), c='#7d939c': m.plate(b, pts, .006, c, at=at, r3=r3)  # noqa: E731
    fin('s5', [(0, .012), (-.07, .06), (-.16, .135), (-.12, .05), (-.095, 0), (-.12, -.05), (-.155, -.125), (-.07, -.055), (0, -.012)], (0, .004, -.29))
    fin('s2', [(.05, 0), (.012, .072), (-.03, .03), (-.045, 0)], (0, .068, .06))
    fin('s4', [(.04, 0), (-.012, .056), (-.03, .02), (-.05, 0)], (0, .046, -.14))
    fin('s4', [(.04, 0), (-.014, -.05), (-.05, 0)], (0, -.044, -.15))
    for sx in (-1, 1):
        b = m.bone('fin' + ('L' if sx > 0 else 'R'), (sx * .054, .012, .19), 'body')
        m.plate(b, [(0, 0), (sx * .02, .018), (sx * .095, -.06), (sx * .05, -.05), (0, -.022)], .005, '#8ea3aa', at=(sx * .05, .01, .19), r3=(-58, 0, 0))
        m.tube('body', [(sx * .044, .045, .225), (sx * .06, .005, .212), (sx * .046, -.032, .222)], [.002, .005, .002], '#6f858e', sides=4)
    eyes(m, 'body', (.041, .016, .288), .0105, ring='#f0e6b8')
    row = lambda t, k=2: {'finL': dict(r=(0, 14 * S(t, k), -16 - 14 * S(t, k, .2))), 'finR': dict(r=(0, -14 * S(t, k), 16 + 14 * S(t, k, .2)))}  # noqa: E731

    def leap(t):  # swims, gathers, and once in every cycle jumps clean out
        if t < .6:
            return add(wave(N, t / .6, 13, .8, 5), row(t, 4))
        u = (t - .6) / .4
        o = wave(N, u, 22, .8, 4)
        return add(o, {'body': dict(r=(-60 + 122 * u, 0, 24 * S(u, .5)), p=(0, 1.15 * math.sin(math.pi * u), 0)), 'finL': dict(r=(0, 0, 26)), 'finR': dict(r=(0, 0, -26))})
    m.clip('idle', 4.8, leap)
    m.clip('move', .8, lambda t: add(wave(N, t, 16, .8), row(t, 1)))
    m.clip('flee', .3, lambda t: add(wave(N, t, 24, .8), {'body': dict(r=(14, 0, 0))}))
    return m


def anguilla():
    m = Model('anguilla')
    m.bone('root', (0, 0, 0))
    st = [(0, .5, .012, .008), (.003, .46, .03, .022), (.004, .38, .042, .038), (.002, .22, .044, .044), (0, 0, .043, .046), (0, -.25, .037, .044), (0, -.5, .026, .036), (0, -.7, .012, .024), (0, -.8, .003, .008)]
    N, B = chain(m, st, 9, 2)
    loft(m, 'body', st, '#59663f', sides=10, sub=2, bones=B, paint=lambda u, n, p: tuple(v * (1 + .1 * math.sin(p.z * 70 + n.x * 5)) for v in mix(rgb('#ead9a0'), mix(rgb('#7a7c48'), rgb('#3f4c32'), ease(.1, .8, n.y)), ease(-.45, .05, n.y))))
    loft(m, 'body', [(.04, .2, .002, .004), (.05, .05, .005, .022), (.05, -.25, .005, .03), (.04, -.5, .005, .034), (.012, -.72, .004, .03), (0, -.84, .002, .012)], '#6d7a4c', sides=6, sub=2, bones=[(b, max(0, (u - .22) / .78)) for b, u in B if u >= .22], smooth=False)
    for sx in (-1, 1):
        m.plate('s1', [(0, .012), (sx * .055, .0), (sx * .05, -.02), (0, -.014)], .004, '#7f8a58', at=(sx * .036, .005, .34), r3=(-60, 0, 0))
        m.tube('body', [(sx * .012, .012, .5), (sx * .014, .02, .515)], [.004, .002], '#4a5638', sides=4)
    eyes(m, 'body', (.026, .015, .445), .0085, ring='#e8c65a')
    m.clip('idle', 2.4, lambda t: wave(N, t, 27, 1.25, 1, head=.4))
    m.clip('move', 1.3, lambda t: wave(N, t, 31, 1.3, 1, head=.32))
    m.clip('flee', .5, lambda t: add(wave(N, t, 30, 1.4, 1, head=.32), {'root': dict(r=(10, 0, 0))}))
    return m


def cavalluccio():
    m = Model('cavalluccio')
    m.bone('root', (0, 0, 0))
    C, P_, D = '#dba24a', '#f3d694', '#a86a2c'
    raw = [(.335, .0, .026, .028), (.29, .028, .027, .03), (.235, .046, .034, .04), (.16, .046, .04, .055), (.09, .028, .036, .046), (.03, .002, .024, .028), (-.03, -.012, .018, .02), (-.09, -.004, .014, .015), (-.135, .026, .0115, .012), (-.145, .066, .009, .0095), (-.118, .09, .0075, .0075), (-.092, .078, .006, .006), (-.096, .056, .004, .004)]
    N, B = chain(m, raw, 8, 3)
    st = [(a, b, w * (1.1 if i % 2 else .93), h * (1.1 if i % 2 else .93)) for i, (a, b, w, h) in enumerate(spline(raw, 3))]  # ringed like armour
    loft(m, 'body', st, C, sides=8, sub=1, bones=B, smooth=False, paint=lambda u, n, p: mix(rgb(P_), rgb(C if int(u * 36) % 2 else D), ease(-.2, .5, -n.z) if u < .5 else .75))
    m.bone('head', (0, .335, .006), 'body')
    loft(m, 'head', [(.33, -.03, .016, .018), (.35, -.012, .032, .034), (.352, .026, .034, .034), (.342, .056, .022, .022), (.33, .09, .011, .012), (.32, .13, .01, .011), (.317, .15, .0135, .015), (.316, .156, .009, .01)], C, sides=9, sub=2, paint=lambda u, n, p: mix(rgb(C), rgb(P_), .8 if n.y < -.2 or p.z > .135 else .1))
    for a, b, c in ((.0, .425, -.004), (.016, .418, .006), (-.016, .418, .006), (0, .405, -.03)):
        m.tube('head', [(a * .6, .372, c * .6), (a, .4, c), (a * 1.4, c * .2 + b, c * 1.2)], [.011, .006, .002], D, sides=5)
    for i in range(7):  # small spines down the back
        q = raw[1 + i // 2] if i % 2 == 0 else tuple((x + y) / 2 for x, y in zip(raw[1 + i // 2], raw[2 + i // 2]))
        m.tube(N[min(len(N) - 1, round(i * .5))], [(0, q[0], q[1] - q[3] * .8), (0, q[0] + .008, q[1] - q[3] - .018)], [.007, .001], D, sides=4)
    f = m.bone('fin', (0, .15, -.005), N[2])
    m.plate(f, [(0, -.05), (-.04, -.042), (-.066, -.02), (-.074, .008), (-.062, .034), (-.03, .046), (0, .046)], .004, P_, at=(0, .15, -.004), r3=(0, -90, 0), paint=None)
    for sx in (-1, 1):
        b = m.bone('ear' + ('L' if sx > 0 else 'R'), (sx * .028, .335, -.004), 'head')
        m.plate(b, [(0, -.014), (sx * .03, -.018), (sx * .034, .006), (0, .014)], .003, P_, at=(sx * .024, .335, -.006), r3=(0, sx * 30, 0))
    eyes(m, 'head', (.029, .358, .03), .0095, ring=P_)

    def f_(k, bob):
        def g(t):
            o = {b: dict(r=((3 if i < 4 else 9) * S(t, k, -i * .09), 0, 0)) for i, b in enumerate(N)}
            return add(o, {'root': dict(p=(0, bob * S(t, k), 0), r=(0, 5 * S(t, k, .2), 0)), 'head': dict(r=(5 * S(t, k, .3), 0, 0)), 'fin': dict(r=(0, 30 * S(t, 24), 0)), 'earL': dict(r=(0, 24 * S(t, 24, .3), 0)), 'earR': dict(r=(0, -24 * S(t, 24, .3), 0))})
        return g
    m.clip('idle', 4, f_(1, .03))
    m.clip('move', 4, lambda t: add(f_(1, .02)(t), {'body': dict(r=(14, 0, 0))}))
    m.clip('flee', 2, lambda t: add(f_(2, .01)(t), {'body': dict(r=(26, 0, 0))}, {b: dict(r=(-14, 0, 0)) for b in N[4:]}))
    return m


def medusa():
    m = Model('medusa')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .08, 0))
    m.bone('rim', (0, .02, 0), 'body')
    MI, VI, LI = '#efeaf4', '#5f57a6', '#b9b0dc'
    w = lambda p: [('body', max(.001, ease(-.02, .14, p.y))), ('rim', max(.001, 1 - ease(-.02, .14, p.y)))]  # noqa: E731
    wavy = lambda p: rgb(VI) if p.y < .012 + .012 * math.sin(math.atan2(p.x, p.z) * 16) else mix(rgb(LI), rgb(MI), ease(.0, .12, p.y))  # noqa: E731
    m.lathe('body', (0, 0, 0), [(.2, -.03), (.245, -.045), (.275, -.02), (.288, .03), (.275, .1), (.235, .165), (.165, .215), (.08, .24), (0, .246)], MI, sides=24, bend=w, paint=lambda p, n, c: wavy(p))
    m.lathe('body', (0, 0, 0), [(.21, -.03), (.16, .03), (.08, .06), (0, .065)], LI, sides=16, bend=w)
    for i in range(16):  # the scalloped hem
        a = math.tau * i / 16
        m.egg('rim', (math.sin(a) * .252, -.045, math.cos(a) * .252), (.04, .02, .016), VI, r3=(0, math.degrees(a), 0), seg=6, rings=4)
    for i in range(8):
        a = math.tau * i / 8
        s, c = math.sin(a), math.cos(a)
        b = m.bone(f'arm{i}', (s * .08, .02, c * .08), 'body')
        e = m.bone(f'tip{i}', (s * .11, -.15, c * .11), b)
        col = '#ddd6ec' if i % 2 else '#a89fd2'
        for k in range(5):  # frilled like a cauliflower
            q = k / 4
            m.egg(b if k < 3 else e, (s * (.075 + .045 * math.sin(q * 2.6)), .01 - .27 * q, c * (.075 + .045 * math.sin(q * 2.6))), (.036 * (1 - q * .3), .045, .036 * (1 - q * .3)), col if k != 3 else VI, r3=(0, math.degrees(a) + k * 40, 0), seg=6, rings=4, smooth=False)
        m.tube(e, [(s * .09, -.25, c * .09), (s * .075, -.36, c * .075), (s * .085, -.45, c * .085)], [.018, .013, .003], LI, sides=5)

    def f(k):
        def g(t):
            p = keys(t, (0, 0), (.26, 1), (1, 0)) * k  # closes quickly, opens slowly
            q = keys((t - .1) % 1, (0, 0), (.3, 1), (1, 0)) * k
            o = {'root': dict(p=(0, .07 * keys((t - .16) % 1, (0, 0), (.36, 1), (1, 0)) - .03, 0), r=(5 * S(t, 1, .3), 0, 4 * S(t))), 'body': dict(s=(1 - .07 * p, 1 + .12 * p, 1 - .07 * p)), 'rim': dict(s=(1 - .2 * p, 1 + .1 * p, 1 - .2 * p))}
            for i in range(8):
                a = math.tau * i / 8
                for b, d in ((f'arm{i}', 13 - 24 * q), (f'tip{i}', 14 * S(t, 1, -.2 + .03 * i))):
                    o[b] = dict(r=(-d * math.cos(a), 0, d * math.sin(a)))
            return o
        return g
    m.clip('idle', 2.8, f(1))
    m.clip('move', 2.2, f(1.15))
    m.clip('flee', 1.2, f(1.3))
    return m


def delfino():
    m = Model('delfino')
    m.bone('root', (0, 0, 0))
    st = [(.052, .81, .05, .045), (.07, .76, .098, .094), (.066, .66, .126, .126), (.052, .48, .152, .158), (.045, .2, .17, .182), (.045, -.08, .152, .17), (.04, -.36, .108, .135), (.024, -.62, .058, .092), (.008, -.82, .032, .052), (0, -.93, .024, .026)]
    N, B = chain(m, st, 7, 2)
    TOP, MID, LOW_ = rgb('#64808f'), rgb('#a9bdc4'), rgb('#f6f1e6')

    def skin(u, n, p):  # a dark cape, paler flanks, a cream belly
        cape = ease(.12, .3, n.y + (.22 if .28 < u < .62 else .1) - abs(u - .45) * .3)
        return mix(mix(LOW_, MID, ease(-.62, -.42, n.y)), TOP, cape)
    loft(m, 'body', st, '#8fa5ae', sides=18, sub=2, bones=B, paint=skin)
    m.bone('jaw', (0, .02, .8), 'body')
    loft(m, 'body', [(.045, .79, .055, .036), (.036, .86, .04, .024), (.03, .94, .031, .019), (.028, .99, .02, .013), (.028, 1.0, .008, .006)], '#5f7885', sides=9, sub=2, paint=lambda u, n, p: mix(MID, TOP, ease(-.1, .5, n.y)))
    loft(m, 'jaw', [(.012, .78, .052, .03), (.01, .86, .038, .017), (.009, .94, .029, .013), (.01, .985, .017, .009), (.012, .994, .006, .004)], '#f1ece0', sides=9, sub=2)
    fin = lambda b, pts, at, r3, th=.02: m.plate(b, pts, th, '#5b7685', at=at, r3=r3)  # noqa: E731
    for sx in (-1, 1):
        m.tube('body', [(sx * .03, .02, .95), (sx * .047, .022, .85), (sx * .082, .034, .77), (sx * .098, .052, .735)], [.0025, .0045, .0045, .002], '#33434d', sides=4)  # the smile
        m.tube('body', [(sx * .108, .08, .73), (sx * .113, .076, .68)], [.014, .003], '#3d525e', sides=5)
        f = m.bone('fin' + ('L' if sx > 0 else 'R'), (sx * .13, -.045, .43), N[1])
        fin(f, [(0, .075), (sx * .1, .045), (sx * .2, -.03), (sx * .27, -.15), (sx * .2, -.125), (sx * .1, -.085), (0, -.075)], (sx * .115, -.055, .42), (66, 0, sx * -18))
    fin(N[3], [(.17, -.03), (.1, .07), (.02, .155), (-.09, .2), (-.06, .12), (-.055, .05), (-.1, -.03)], (0, .215, .02), (0, -90, 0), .022)
    m.bone('fluke', (0, 0, -.9), N[-1])
    fin('fluke', [(0, .05), (.09, .03), (.2, -.045), (.29, -.15), (.18, -.125), (.07, -.1), (0, -.07), (-.07, -.1), (-.18, -.125), (-.29, -.15), (-.2, -.045), (-.09, .03)], (0, 0, -.91), (90, 0, 0), .016)
    m.egg('body', (0, .172, .6), (.013, .004, .009), '#33434d', seg=7, rings=4)
    eyes(m, 'body', (.112, .062, .725), .011)

    def swim(t, k, a=7):
        o = wave(N, t, a, .55, k, up=True, head=.18)
        return add(o, {'fluke': dict(r=(a * 2.3 * S(t, k, -.72), 0, 0)), 'finL': dict(r=(0, 0, 6 * S(t, k, .2))), 'finR': dict(r=(0, 0, -6 * S(t, k, .2)))})

    def idle(t):  # breathes at the surface, looks round upright, then one clean leap
        if t < .28:
            return add(swim(t, 8, 4.5), {'root': dict(p=(0, -.1 + .1 * S(t, 7.15), 0), r=(-5 * S(t, 7.15, .25), 0, 0))})
        if t < .56:
            u = (t - .28) / .28
            q = win(u, 0, .26, .76, 1)
            return add(swim(t, 8, 6 * (1 - q * .5)), {'root': dict(r=(-68 * q, 34 * keys(u, (.26, 0), (.42, 1), (.6, -1), (.74, 0)), 0), p=(0, -.1 + .02 * q, 0)), 'jaw': dict(r=(16 * win(u, .34, .38, .42, .46) + 16 * win(u, .5, .54, .58, .62), 0, 0)), 'body': dict(r=(18 * q, 0, 0))})
        if t < .64:
            u = (t - .56) / .08
            return add(swim(t, 12, 9), {'root': dict(r=(-58 * ease(.3, 1, u) + 14 * win(u, 0, .4, .5, .9), 0, 0), p=(0, -.1 - .14 * win(u, 0, .4, .6, 1), 0))})
        u = (t - .64) / .36
        c = -10 + 20 * ease(.1, .8, u)  # the back bends along the arc
        o = {b: dict(r=(c * .55, 0, 0)) for b in N[1:]}
        return add(o, {'root': dict(r=(-58 + 116 * u - 58 * ease(.9, 1, u), 0, 0), p=(0, 1.35 * math.sin(math.pi * u) - .1, 0)), 'body': dict(r=(-c * 1.2, 0, 0)), 'fluke': dict(r=(16 * S(u, 2), 0, 0)), 'finL': dict(r=(0, 0, 16)), 'finR': dict(r=(0, 0, -16))})
    m.clip('idle', 9, idle)
    m.clip('move', 1.5, lambda t: add(swim(t, 1, 5), {'root': dict(p=(0, -.1 + .09 * S(t), 0), r=(-6 * S(t, 1, .25), 0, 0))}))
    m.clip('flee', .7, lambda t: add(swim(t, 1, 8), {'root': dict(p=(0, -.14, 0), r=(8, 0, 0))}))
    return m


# ---------------------------------------------------------------- on the mud, in the reeds
def granchio():
    m = Model('granchio')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .1, 0))
    SH, PA, RE = '#6f7d42', '#dcc296', '#a8583a'
    edge = [(0, .112), (.028, .118), (.05, .108), (.075, .116), (.095, .1), (.118, .1), (.132, .078), (.156, .07), (.165, .042), (.158, .0), (.128, -.06), (.08, -.1), (0, -.112)]
    edge = edge + [(-x, z) for x, z in edge[-2:0:-1]]

    def shell(bm):
        R = [(1.0, .098), (1.02, .11), (.9, .136), (.62, .155), (.3, .162)]
        rings = [[bm.verts.new(V((x * k, h + (.008 * math.sin(i * 2.1) if .2 < k < 1 else 0), z * k + (1 - k) * -.004))) for i, (x, z) in enumerate(edge)] for k, h in R]
        rings.insert(0, [bm.verts.new(V((x * .72, .068, z * .72))) for x, z in edge])
        n = len(edge)
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])

    def hue(p, n, c):
        if n.y < -.05 or p.y < .1:
            return rgb(PA)
        k = 1 + .16 * math.sin(p.x * 75) * math.sin(p.z * 64)
        heart = abs(math.hypot(p.x * .8, p.z + .015) - .055) < .012 or (abs(p.x) < .02 and p.z > .05)
        return tuple(q * k * (.72 if heart else 1) for q in rgb(SH))
    hue.by_face = True
    m.part('body', SH, shell, smooth=False, paint=hue)
    for sx, n in ((1, 'L'), (-1, 'R')):
        e = m.bone('eye' + n, (sx * .042, .13, .1), 'body')
        m.tube(e, [(sx * .042, .125, .095), (sx * .046, .175, .112)], [.011, .009], SH, sides=6)
        m.egg(e, (sx * .047, .187, .115), (.0165, .02, .0165), DARK, seg=9, rings=6)
        m.egg(e, (sx * .052, .195, .127), .005, '#ffffff', seg=5, rings=3)
        for i in range(4):
            z = .062 - i * .046
            f = (.5 - i * .33)
            hip, knee, toe = (sx * .135, .1, z), (sx * (.232 - .012 * abs(i - 1)), .158, z + f * .1), (sx * (.318 - .02 * abs(i - 1)), .0, z + f * .26)
            b = m.bone(f'leg{n}{i}', hip, 'body')
            k = m.bone(f'foot{n}{i}', knee, b)
            m.tube(b, [hip, tuple((a + c) / 2 + (.008 if j == 1 else 0) for j, (a, c) in enumerate(zip(hip, knee))), knee], [.014, .019, .014], RE, sides=6, flat=.7)
            m.tube(k, [knee, tuple(a + (c - a) * .5 + (.016 if j == 1 else 0) for j, (a, c) in enumerate(zip(knee, toe))), toe], [.0135, .011, .002], '#c08552', sides=5)
        big = 1.22 if sx > 0 else 1
        a = m.bone('arm' + n, (sx * .12, .1, .08), 'body')
        c = m.bone('claw' + n, (sx * .2, .115, .14), a)
        m.tube(a, [(sx * .115, .1, .075), (sx * .165, .115, .115), (sx * .2, .115, .14)], [.018, .025, .02], RE, sides=7)
        m.egg(c, (sx * .185, .12, .2), (.033 * big, .032 * big, .06 * big), '#b84c30', r3=(0, -sx * 20, 0), seg=10, rings=7, paint=lambda p, nn, q: rgb('#eec9a0') if nn.y < -.35 else q)
        m.tube(c, [(sx * .186, .112, .24), (sx * .176, .106, .285), (sx * .146, .108, .325)], [.021 * big, .017 * big, .003], '#d9785a', sides=6)
        t = m.bone('tip' + n, (sx * .166, .135, .238), c)
        m.tube(t, [(sx * .164, .134, .236), (sx * .136, .143, .285), (sx * .128, .128, .325)], [.018 * big, .014 * big, .003], '#8f3a26', sides=6)

    def legs(t, k):
        o = {}
        for sx, n in ((1, 'L'), (-1, 'R')):
            for i in range(4):
                h = t + i * .5 + (0 if sx > 0 else .5)
                u = h % 1  # it walks towards its left: pull on one side, push on the other
                x = keys(u, (0, 1), (.6, -1), (1, 1))
                up = math.sin(math.pi * max(0, (u - .6) / .4)) if u > .6 else 0
                o[f'leg{n}{i}'] = dict(r=(0, 0, 8 * k * x + sx * 20 * k * up))
                o[f'foot{n}{i}'] = dict(r=(0, 0, 13 * k * x))
        return o
    side = {'body': dict(r=(0, -90, 0))}
    up = {'armL': dict(r=(-40, 26, 0)), 'armR': dict(r=(-40, -26, 0)), 'clawL': dict(r=(-26, 0, 0)), 'clawR': dict(r=(-26, 0, 0))}
    look = lambda t: {'eyeL': dict(r=(14 * S(t, 2), 0, 10 * S(t, 1, .1))), 'eyeR': dict(r=(14 * S(t, 2, .3), 0, 10 * S(t, 1)))}  # noqa: E731

    def feed(t):  # one hand at a time, daintily, down to the mud and up to the mouth
        o = {'body': dict(p=(0, .004 * S(t, 4), 0), r=(5, 0, 0))}
        for n, s, d in (('L', 1, 0), ('R', -1, .5)):
            u = (t * 3 + d) % 1
            dn, mo = win(u, 0, .16, .26, .4), win(u, .38, .54, .76, .94)
            o['arm' + n] = dict(r=(18 * dn - 24 * mo, s * -22 * mo, 0))
            o['claw' + n] = dict(r=(24 * dn - 12 * mo, s * -58 * mo, 0))
            o['tip' + n] = dict(r=(-26 * win(u, .02, .1, .2, .26) - 14 * abs(S(u, 4)) * mo, 0, 0))
        return add(o, look(t))
    m.clip('idle', 4.4, lambda t: add(look(t), {'body': dict(p=(0, .006 * S(t, 2), 0)), 'armL': dict(r=(-20 * win(t, .3, .4, .55, .65), 0, 0)), 'armR': dict(r=(-6 * S(t, 2), 0, 0)), 'tipL': dict(r=(-26 * win(t, .36, .4, .44, .47) - 26 * win(t, .48, .5, .53, .56), 0, 0)), 'tipR': dict(r=(-12 * win(t, .7, .74, .8, .84), 0, 0))}))
    m.clip('move', .5, lambda t: add(side, legs(t, 1), look(t), {'body': dict(p=(0, .008 * S(t, 2), 0))}))
    m.clip('feed', 5, feed)
    m.clip('alert', 1.8, lambda t: add(up, look(t), {'body': dict(r=(-7, 0, 0), p=(0, .012, 0)), 'tipL': dict(r=(-34 - 8 * S(t, 2), 0, 0)), 'tipR': dict(r=(-34 - 8 * S(t, 2, .2), 0, 0)), 'armL': dict(r=(4 * S(t, 2), 0, 0)), 'armR': dict(r=(4 * S(t, 2, .3), 0, 0))}))
    m.clip('flee', .26, lambda t: add(side, up, legs(t, 1.25), {'body': dict(p=(0, .02 + .012 * S(t, 2), 0))}))
    return m


def testuggine():
    m = Model('testuggine')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .06, 0))
    m.bone('neck', (0, .085, .13), 'body')
    m.bone('head', (0, .115, .215), 'neck')
    G, Y, K = '#46563a', '#ecc95a', '#2f3b28'
    C = [(0, .14), (0, .068), (0, 0), (0, -.068), (0, -.14)] + [(sx * .098, z) for sx in (-1, 1) for z in (.098, .032, -.034, -.1)] + [(sx * .185, z) for sx in (-1, 1) for z in (.13, .065, .0, -.065, -.13)] + [(sx * .07, z) for sx in (-1, 1) for z in (.21, -.215)]

    def hue(p, n, c):  # every plate has its own green, and the hem is yellow
        if p.y < .072:
            return mix(rgb(Y), rgb(G), .25 if int(math.atan2(p.x, p.z) / math.tau * 30 + 40) % 3 else .85)
        i = min(range(len(C)), key=lambda q: math.hypot(p.x - C[q][0], p.z - C[q][1]))
        return mix(rgb(K), rgb('#7d8d52'), (.3, .75, .48, .62)[i * 7 % 4])
    hue.by_face = True

    def shell(bm):
        n, prof = 30, [(1, -.006), (1.05, .012), (1.0, .036), (.9, .07), (.74, .101), (.54, .124), (.33, .137), (.14, .142)]
        rings = [[bm.verts.new(V((math.sin(TAU * i / n) * .178 * r, .05 + h, math.cos(TAU * i / n) * .215 * r))) for i in range(n)] for r, h in prof]
        top = bm.verts.new(V((0, .05 + .143, 0)))
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        for i in range(n):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % n], top))
        bm.faces.new(rings[0][::-1])
    m.part('body', G, shell, smooth=False, paint=hue)
    for i, (a, b) in enumerate(C[:13]):  # yellow rays on the big plates
        h = .05 + .143 * math.sqrt(max(0, 1 - (a / .19) ** 2 - (b / .228) ** 2))
        for q in range(3):
            g = q * TAU / 3 + i
            m.egg('body', (a + math.sin(g) * .015, h - .003, b + math.cos(g) * .015), (.0035, .005, .009), Y, r3=(0, math.degrees(g), 0), seg=5, rings=3)
    m.egg('body', (0, .045, 0), (.165, .026, .2), '#e2c56c', seg=14, rings=6, paint=lambda p, n, c: rgb('#5a4a30') if math.sin(p.x * 60) * math.sin(p.z * 45) > .55 else c)
    SK = lambda u, n, p: Y if math.sin(p.x * 260 + 1.5) * n.y > .3 or abs(math.sin(p.y * 170)) > .93 else '#4c5236'  # noqa: E731
    loft(m, 'neck', [(.078, .1, .046, .04), (.085, .15, .036, .034), (.1, .195, .031, .031), (.12, .225, .032, .032)], '#4c5236', sides=11, paint=SK, bones=[('neck', 0), ('neck', .55), ('head', 1)])
    loft(m, 'head', [(.118, .205, .028, .026), (.128, .235, .039, .034), (.13, .268, .036, .031), (.126, .294, .02, .02), (.124, .302, .008, .01)], '#4c5236', sides=11, paint=SK)
    m.tube('head', [(-.03, .117, .268), (-.014, .115, .296), (.014, .115, .296), (.03, .117, .268)], .0025, K, sides=4)
    eyes(m, 'head', (.031, .14, .272), .0075, ring=Y)
    for sx in (-1, 1):
        for k, z, d in (('F', .125, 1), ('B', -.13, -1)):
            n = k + ('L' if sx > 0 else 'R')
            b = m.bone('leg' + n, (sx * .12, .055, z), 'body')
            f = m.bone('foot' + n, (sx * .2, .042, z + d * .04), b)
            m.tube(b, [(sx * .1, .055, z), (sx * .16, .056, z + d * .02), (sx * .2, .042, z + d * .042)], [.034, .033, .026], '#4c5236', sides=8, paint=lambda p, nn, c: rgb(Y) if math.sin(p.x * 120) > .86 else c)
            m.tube(f, [(sx * .2, .042, z + d * .042), (sx * .222, .02, z + d * .06), (sx * .238, .009, z + d * .078 + .02)], [.026, .023, .018], '#4c5236', sides=8, flat=.75)
            for j in (-1, 0, 1):
                m.tube(f, [(sx * .238 + j * .012, .008, z + d * .078 + .026), (sx * .244 + j * .016, .004, z + d * .078 + .046)], [.006, .001], '#d9cda8', sides=4)
    m.tube('body', [(0, .05, -.19), (0, .03, -.25), (0, .012, -.3)], [.02, .012, .002], '#4c5236', sides=6)

    def walk(k):
        def f(t):
            o = {'body': dict(p=(0, .012, 0), r=(2 * S(t, 2), 4 * S(t), 3.5 * S(t, 1, .1))), 'neck': dict(r=(-10, -5 * S(t), 0)), 'head': dict(r=(8 + 3 * S(t, 2), -3 * S(t), 0))}
            for n, s, d in (('FL', 1, 0), ('BR', -1, .06), ('FR', -1, .5), ('BL', 1, .56)):
                u = (t + d) % 1
                x = keys(u, (0, 1), (.65, -1), (1, 1))  # slides back slowly, lifts and swings forward
                up = math.sin(math.pi * (u - .65) / .35) if u > .65 else 0
                o['leg' + n] = dict(r=(0, -s * k * x, s * 16 * up))
                o['foot' + n] = dict(r=(0, -s * k * .5 * x, -s * 14 * up))
            return o
        return f

    def idle(t):  # basks with the neck out and one leg in the air
        g = win(t, .08, .16, .5, .6)
        y = win(t, .66, .7, .76, .82)
        return {'neck': dict(r=(-30 + 2 * S(t, 2), 14 * win(t, .3, .35, .45, .5) - 20 * win(t, .56, .6, .68, .74), 0), p=(0, .004, .024)), 'head': dict(r=(18 - 16 * y, 16 * win(t, .3, .35, .45, .5) - 16 * win(t, .56, .6, .68, .74), 0)), 'body': dict(p=(0, .002 * S(t, 3), 0)), 'legBL': dict(r=(0, 26 * g, 18 * g)), 'footBL': dict(r=(0, 24 * g + 8 * S(t, 6) * g, 12 * g)), 'legBR': dict(r=(0, -10, 0))}

    def alert(t):  # pulls itself in, one eye out
        p = .8 + .12 * S(t)
        o = {'body': dict(p=(0, -.018, 0)), 'neck': dict(p=(0, -.006 * p, -.085 * p), r=(4, 0, 0), s=(1, 1, .6)), 'head': dict(p=(0, -.006, -.02), r=(-6, 7 * S(t), 0))}
        for n, s, d in (('FL', 1, 1), ('BR', -1, -1), ('FR', -1, 1), ('BL', 1, -1)):
            o['leg' + n] = dict(p=(-s * .05, .008, -d * .02), r=(0, s * d * 26, 0), s=.86)
            o['foot' + n] = dict(r=(0, s * d * 34, 0))
        return o
    m.clip('idle', 9, idle)
    m.clip('move', 2.2, walk(24))
    m.clip('alert', 3, alert)
    m.clip('flee', .7, walk(34))
    return m


def libellula():
    m = Model('libellula')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, 0, 0))
    m.bone('head', (0, .006, .082), 'body')
    m.bone('ab1', (0, .006, .0), 'body')
    m.bone('ab2', (0, .006, -.1), 'ab1')
    T, O_ = '#2f7f86', '#d8743a'
    loft(m, 'body', [(.004, .078, .012, .013), (.008, .062, .02, .024), (.01, .035, .022, .027), (.007, .01, .014, .016), (.005, -.006, .009, .01)], T, sides=9, paint=lambda u, n, p: '#e8d27a' if abs(math.sin(p.z * 110 + p.y * 60)) > .88 and abs(n.x) > .4 else T)
    ab = [(.005, .0, .009, .01), (.006, -.02, .0135, .0135), (.006, -.06, .0085, .009), (.006, -.11, .0088, .009), (.005, -.16, .0098, .0095), (.004, -.2, .011, .009), (.003, -.225, .006, .006)]
    loft(m, 'ab1', ab, O_, sides=8, sub=3, paint=lambda u, n, p: DARK if math.sin(p.z * 190) > .72 or u > .93 else mix(rgb(O_), rgb('#f0b070'), .5 if n.y < -.3 else 0), bones=[('ab1', 0), ('ab1', .3), ('ab2', .7), ('ab2', 1)])
    for sx in (-1, 1):
        n = 'L' if sx > 0 else 'R'
        m.tube('ab2', [(sx * .003, .004, -.222), (sx * .006, .006, -.24)], [.0025, .001], DARK, sides=4)
        m.egg('head', (sx * .0165, .012, .096), (.019, .02, .018), '#a83f2c', seg=10, rings=7, paint=lambda p, nn, c: mix(c, rgb('#e89a6a'), ease(.2, .9, nn.y)))
        for k, z, y, ch in (('F', .05, 6, .036), ('B', .024, -10, .044)):
            b = m.bone(f'w{k}{n}', (sx * .012, .026, z), 'body')
            a = math.radians(y)
            rows = []
            for i in range(8):
                s = i / 7
                c = ch * (.28 + .72 * math.sin(math.pi * min(1, .2 + s * .72)) ** .8) * (1 if i < 7 else .45)
                d = Vector((sx * math.cos(a), 0, math.sin(a) * 1.0))
                q = Vector((sx * .014, .028, z)) + d * (.225 * s)
                rows.append([q + Vector((0, 0, c * .3)), q + Vector((0, 0, c * .16)), q - Vector((0, 0, c * .26)), q - Vector((0, 0, c * .7))])

            def film(p, nn, c, z=z, a=a, ch=ch, sx=sx):
                s = abs(p.x) / .225
                f = p.z - z - math.sin(a) * abs(p.x)
                return rgb('#33443f') if .82 < s < .93 and f > .0 else rgb('#7fa8a6') if f > ch * .2 else rgb('#e4f3f1') if int(s * 7) % 2 else rgb('#cfe6e4')
            sheet(m, b, rows, '#dff0ee', paint=film, thick=.0016, flag=.5)
        for i in range(3):
            z = .06 - i * .016
            m.tube('body', [(sx * .012, -.012, z), (sx * .034, -.03, z + .014), (sx * .022, -.05, z + .024)], [.0025, .002, .001], DARK, sides=4)

    def f(t, beats, dart=0):
        o = {'root': dict(p=(.05 * keys(t, (0, 0), (.18, 0), (.22, 1), (.5, 1), (.55, -1), (.84, -1), (.9, 0), (1, 0)) * dart + .01 * S(t, 2), .018 * S(t, 3), .035 * keys(t, (0, 0), (.36, 0), (.4, 1), (.7, 1), (.74, 0), (1, 0)) * dart), r=(0, 0, -14 * (win(t, .17, .19, .21, .24) - win(t, .49, .52, .54, .57) + win(t, .83, .86, .88, .92)) * dart)),
             'head': dict(r=(0, 24 * win(t, .3, .33, .44, .47) - 24 * win(t, .62, .65, .76, .79), 0)), 'ab1': dict(r=(4 + 3 * S(t, 3), 0, 0)), 'ab2': dict(r=(-3 * S(t, 3, .15), 0, 0))}
        a, b = 38 * S(t, beats), 38 * S(t, beats, .3)
        o.update({'wFL': dict(r=(0, 6, a)), 'wFR': dict(r=(0, -6, -a)), 'wBL': dict(r=(0, 0, b)), 'wBR': dict(r=(0, 0, -b))})
        return o
    m.clip('idle', 3, lambda t: f(t, 30, 1))
    m.clip('move', 1, lambda t: add(f(t, 10), {'body': dict(r=(12, 0, 0))}))
    m.clip('flee', .5, lambda t: add(f(t, 5), {'body': dict(r=(18, 0, 0))}))
    return m


def lontra():
    m = Model('lontra')
    B, C, D = '#6d4a33', '#e2c69c', '#4c3324'
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .17, -.24))
    m.bone('belly', (0, .195, -.06), 'body')
    m.bone('chest', (0, .19, .13), 'belly')
    m.bone('neck', (0, .22, .24), 'chest')
    m.bone('head', (0, .275, .33), 'neck')
    m.bone('jaw', (0, .262, .4), 'head')
    m.bone('tail1', (0, .15, -.33), 'body')
    m.bone('tail2', (0, .1, -.52), 'tail1')
    m.bone('tail3', (0, .07, -.7), 'tail2')

    def fur(u, n, p):
        c = mix(rgb(C), rgb(B), ease(-.62, -.05, n.y - (p.z - .1) * 1.1 if p.z > .1 else n.y + .25))
        return tuple(v * (1 + .05 * math.sin(p.z * 85 + p.y * 60)) for v in mix(c, rgb(D), ease(.55, 1, n.y) * .5))
    st = [(.262, .335, .056, .056), (.24, .27, .064, .066), (.205, .19, .083, .085), (.19, .09, .086, .088), (.2, -.04, .084, .09), (.192, -.17, .098, .1), (.17, -.27, .09, .092), (.148, -.35, .062, .062), (.118, -.45, .046, .042), (.09, -.58, .034, .03), (.074, -.72, .021, .018), (.066, -.85, .006, .006)]
    loft(m, 'body', st, B, sides=14, sub=2, paint=fur, bones=[('neck', 0), ('neck', .06), ('chest', .24), ('belly', .4), ('body', .55), ('body', .62), ('tail1', .73), ('tail2', .84), ('tail3', .95), ('tail3', 1)])
    face = lambda u, n, p: mix(rgb(C), rgb(B), ease(-.3, .15, n.y + (0 if u < .62 else -.22)))  # noqa: E731
    loft(m, 'head', [(.283, .29, .05, .05), (.3, .33, .078, .066), (.305, .375, .08, .066), (.298, .42, .062, .052), (.287, .452, .046, .036), (.283, .474, .026, .024)], B, sides=14, paint=face)
    loft(m, 'jaw', [(.262, .4, .036, .016), (.262, .435, .032, .014), (.266, .458, .017, .009)], C, sides=8)
    for sx, n in ((1, 'L'), (-1, 'R')):
        m.egg('head', (sx * .024, .282, .458), (.027, .021, .024), C, seg=9, rings=6)
        m.egg('head', (sx * .073, .335, .345), (.014, .019, .01), D, r3=(0, sx * 24, sx * -20), seg=8, rings=5)
        for i in range(3):
            m.tube('head', [(sx * .04, .284 - i * .008, .455), (sx * .085, .29 - i * .014, .452), (sx * .118, .28 - i * .02, .438)], [.0022, .0018, .0008], '#f3e8d0', sides=3)
        for k, z, y, par in (('F', .15, .165, 'chest'), ('B', -.245, .165, 'root')):
            a = m.bone('leg' + k + n, (sx * .07, y, z), par)
            f = m.bone('foot' + k + n, (sx * .084, .045, z - .006 if k == 'F' else z - .03), a)
            zz = z - .006 if k == 'F' else z - .03
            m.tube(a, [(sx * .058, y + .02, z), (sx * .08, y - .045, z + (.0 if k == 'F' else .022)), (sx * .084, .045, zz)], [.044 if k == 'F' else .058, .034 if k == 'F' else .044, .021], B, sides=9)
            m.tube(f, [(sx * .084, .048, zz), (sx * .086, .02, zz + .012), (sx * .088, .013, zz + .055)], [.021, .02, .017], D, sides=7, flat=.8)
            for j in (-1, 0, 1):
                m.egg(f, (sx * .088 + j * .015, .011, zz + .072 - abs(j) * .006), (.0085, .0075, .014), D, seg=6, rings=4)
    m.egg('head', (0, .297, .482), (.0185, .0125, .011), '#241c1a', seg=9, rings=6)
    eyes(m, 'head', (.05, .319, .42), .0115)

    def sit(k):  # up on its hind legs: these stay where they are
        return {'body': dict(r=(-46 * k, 0, 0), p=(0, .018 * k, -.0 * k)), 'belly': dict(r=(-14 * k, 0, 0)), 'chest': dict(r=(-10 * k, 0, 0)), 'neck': dict(r=(16 * k, 0, 0)), 'head': dict(r=(50 * k, 0, 0)), 'tail1': dict(r=(34 * k, 0, 0)), 'tail2': dict(r=(10 * k, 0, 0)), 'tail3': dict(r=(2 * k, 0, 0)),
                'legFL': dict(r=(8 * k, 0, 6 * k)), 'legFR': dict(r=(2 * k, 0, -6 * k)), 'footFL': dict(r=(54 * k, 0, 0)), 'footFR': dict(r=(54 * k, 0, 0)), 'legBL': dict(r=(0, 14 * k, 0)), 'legBR': dict(r=(0, -14 * k, 0))}
    tail = lambda t, a=1: {'tail1': dict(r=(0, 7 * a * S(t), 0)), 'tail2': dict(r=(0, 11 * a * S(t, 1, -.14), 0)), 'tail3': dict(r=(0, 14 * a * S(t, 1, -.28), 0))}  # noqa: E731

    def idle(t):  # sniffs about, stands up, has a look, comes down again
        k = win(t, .3, .38, .8, .88)
        q = 1 - win(t, .24, .3, .88, .94)
        h = 34 * win(t, .43, .46, .54, .57) - 38 * win(t, .6, .63, .73, .76)
        return add(sit(k), tail(t * 2 % 1, .7), {'neck': dict(r=(20 * q, h * .4 + 12 * S(t, 3) * q, 0)), 'head': dict(r=(8 * q + 2.5 * S(t, 18) * (q * .7 + .4), h * .7, 0)), 'body': dict(p=(0, .003 * S(t, 6), 0))})

    def feed(t):  # sits with something good between its paws
        c = S(t, 9)
        a = 1 + .05 * S(t, 3)
        return add(sit(a * .86), tail(t, .8), {'neck': dict(r=(16, 0, 0)), 'head': dict(r=(6 + 3 * c, 9 * S(t, 1), 9 * S(t, 2))), 'jaw': dict(r=(9 + 9 * c, 0, 0)), 'legFL': dict(r=(-46 + 4 * c, 0, -8)), 'legFR': dict(r=(-46 - 4 * c, 0, 8)), 'footFL': dict(r=(-26, -20, 0)), 'footFR': dict(r=(-26, 20, 0))})

    def trot(t):
        o = {'body': dict(p=(0, .012 * S(t, 2), 0), r=(3 * S(t, 2, .2), 5 * S(t), 0)), 'belly': dict(r=(-4 * S(t, 2, .1), -5 * S(t), 0)), 'chest': dict(r=(0, -4 * S(t), 0)), 'neck': dict(r=(6, 3 * S(t), 0)), 'head': dict(r=(-4 + 3 * S(t, 2, .3), 3 * S(t), 0))}
        for n, d in (('FL', 0), ('BR', .04), ('FR', .5), ('BL', .54)):
            u = (t + d) % 1
            x = keys(u, (0, -1), (.58, 1), (1, -1))
            up = math.sin(math.pi * (u - .58) / .42) if u > .58 else 0
            o['leg' + n] = dict(r=(26 * x - 10 * up, 0, 0))
            o['foot' + n] = dict(r=(-14 * x + 52 * up, 0, 0))
        return add(o, tail(t))

    def run(t):  # a bounding gallop: the back is a bow
        a, b = S(t), S(t, 1, .1)
        o = {'body': dict(p=(0, .045 + .045 * S(t, 1, .32), 0), r=(17 * a, 0, 0)), 'belly': dict(r=(-20 * a - 2, 0, 0)), 'chest': dict(r=(-15 * a, 0, 0)), 'neck': dict(r=(9 * a, 0, 0)), 'head': dict(r=(8 * a - 4, 0, 0)), 'tail1': dict(r=(-18 * b, 0, 0)), 'tail2': dict(r=(-16 * S(t, 1, -.05), 0, 0)), 'tail3': dict(r=(-14 * S(t, 1, -.15), 0, 0))}
        for n, d in (('L', 0), ('R', .07)):
            o['legF' + n] = dict(r=(56 * S(t, 1, d) - 4, 0, 0))
            o['footF' + n] = dict(r=(34 * max(0, S(t, 1, d + .25)), 0, 0))
            o['legB' + n] = dict(r=(-54 * S(t, 1, d), 0, 0), p=(0, .045 + .045 * S(t, 1, .32), 0))
            o['footB' + n] = dict(r=(36 * max(0, S(t, 1, d - .25)), 0, 0))
        return o
    m.clip('idle', 9, idle)
    m.clip('move', .85, trot)
    m.clip('feed', 5, feed)
    m.clip('alert', 3, lambda t: add(sit(1), tail(t * 2 % 1, .5), {'neck': dict(r=(-10, 9 * keys(t, (0, 0), (.1, 1), (.45, 1), (.52, -1), (.9, -1), (1, 0)), 0)), 'head': dict(r=(4 + 2 * S(t, 9), 9 * keys(t, (0, 0), (.1, 1), (.45, 1), (.52, -1), (.9, -1), (1, 0)), 0))}))
    m.clip('flee', .5, run)
    return m


def stella():
    m = Model('stella')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .03, 0))
    m.egg('body', (0, .035, 0), (.075, .042, .075), '#d9663c', seg=10, rings=7)
    for i in range(5):
        a = math.tau * i / 5
        x, z = math.sin(a), math.cos(a)
        b = m.bone(f'ray{i}', (x * .05, .03, z * .05), 'body')
        m.tube(b, [(x * .03, .035, z * .03), (x * .12, .034, z * .12), (x * .21, .022, z * .21), (x * .25, .014, z * .25)], [.05, .042, .026, .006], '#d9663c', sides=8, flat=.7, up=(0, 1, 0), paint=lambda p, n, c: mix(rgb('#f0c08a'), c, ease(-.3, .3, n.y)))
        for k in range(4):
            q = .05 + k * .048
            m.egg(b, (x * q, .066 - .009 * k, z * q), (.0085, .008, .0085), '#f6d9a8', seg=5, rings=4)

    def f(t):
        o = {'body': dict(r=(0, 4 * S(t), 0))}
        for i in range(5):
            a = math.tau * i / 5
            q = -9 - 9 * S(t, 1, i / 5)
            o[f'ray{i}'] = dict(r=(q * math.cos(a), 0, -q * math.sin(a)))
        return o
    for n, d in (('idle', 5), ('move', 3), ('flee', 1.4)):
        m.clip(n, d, f)
    return m


def cigno():
    m = Model('cigno')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .1, 0))
    m.bone('neck1', (0, .2, .24), 'body')
    m.bone('neck2', (0, .46, .33), 'neck1')
    m.bone('head', (0, .68, .3), 'neck2')
    m.bone('tail', (0, .19, -.28), 'body')
    W = '#f7f4ec'
    sh = lambda p, n, c: mix(rgb('#d3d6d2'), rgb(W), ease(-.5, .35, n.y))  # noqa: E731
    loft(m, 'body', [(.19, .33, .05, .06), (.15, .26, .12, .12), (.12, .12, .175, .152), (.125, -.06, .18, .148), (.155, -.22, .13, .105), (.2, -.33, .07, .05)], W, sides=16, paint=lambda u, n, p: sh(p, n, 0))
    loft(m, 'tail', [(.18, -.24, .09, .05), (.24, -.36, .075, .025), (.29, -.45, .03, .006)], W, sides=8, smooth=False)
    loft(m, 'neck1', [(.12, .2, .1, .1), (.2, .285, .078, .08), (.29, .335, .056, .058), (.4, .35, .046, .047), (.51, .325, .041, .041), (.61, .28, .037, .037), (.68, .268, .037, .037), (.71, .285, .036, .036)], W, sides=11, paint=lambda u, n, p: sh(p, n, 0), bones=[('body', 0), ('body', .08), ('neck1', .34), ('neck2', .68), ('head', .98)])
    loft(m, 'head', [(.7, .25, .028, .03), (.715, .29, .044, .046), (.714, .335, .043, .043), (.7, .38, .029, .031)], W, sides=12)
    loft(m, 'head', [(.7, .37, .026, .026), (.688, .42, .021, .018), (.678, .47, .02, .012), (.672, .492, .011, .006)], '#e0803a', sides=9, paint=lambda u, n, p: DARK if u > .9 or u < .12 else '#e0803a')
    open_wing(m, (.1, .24, .14), .72, .34, W, '#e9e8e0', shape=BROAD, fingers=5)
    m.egg('head', (0, .728, .378), (.017, .02, .02), '#2a2320', seg=7, rings=5)
    for sx, n in ((1, 'L'), (-1, 'R')):
        m.egg('head', (sx * .036, .725, .35), (.007, .009, .01), DARK, seg=7, rings=5)
        m.egg('head', (sx * .043, .729, .354), .003, '#ffffff', seg=5, rings=3)
        b = m.bone('wing' + n, (sx * .12, .22, .12), 'body')
        m.egg(b, (sx * .15, .19, -.06), (.05, .12, .29), W, r3=(9, sx * -7, sx * -10), seg=12, rings=8, paint=sh)
        for i in range(5):
            m.egg(b, (sx * (.165 - .012 * i), .27 - .028 * i, -.2 - .035 * i), (.018, .034, .13), '#fffdf6' if i % 2 else '#e6e6df', r3=(14, sx * -8, 0), seg=7, rings=5)
        l = m.bone('leg' + n, (sx * .08, .03, -.05), 'body')
        m.tube(l, [(sx * .08, .04, -.05), (sx * .08, -.1, -.1)], .016, '#3a3632', sides=5)
        m.plate(l, [(0, 0), (.05, -.1), (-.05, -.1)], .008, '#3a3632', at=(sx * .08, -.1, -.1), r3=(60, 0, 0))

    def idle(t):  # preens a wing, shakes it down, looks about
        d = win(t, .42, .5, .72, .8)
        w = S(t, 16) * win(t, .82, .84, .88, .9)
        return add(SHUT, {'body': dict(p=(0, .01 * S(t, 2), 0), r=(1.5 * S(t, 2), 0, 1.2 * S(t))), 'neck1': dict(r=(-6 + 24 * d, 6 * S(t) + 30 * d, 0)), 'neck2': dict(r=(4 + 66 * d, 44 * d, 0)), 'head': dict(r=(4 * S(t, 2) * (1 - d) + (30 + 7 * S(t, 12)) * d, 26 * win(t, .06, .09, .2, .23) - 24 * win(t, .26, .29, .36, .4) + 20 * d, 0)),
                          'tail': dict(r=(0, 16 * w, 0)), 'wingL': dict(r=(0, 0, 4 + 9 * d + 4 * w)), 'wingR': dict(r=(0, 0, -4 - 3 * d - 4 * w))})

    def move(t):
        o = {}
        for n, q in (('L', 0), ('R', .5)):
            o['leg' + n] = dict(r=(keys((t + q) % 1, (0, -26), (.45, 40), (1, -26)), 0, 0))
        return add(SHUT, o, {'body': dict(p=(0, .008 * S(t, 2), .0), r=(1.5 * S(t, 2), 0, 0)), 'neck1': dict(r=(-4 + 3 * S(t, 2), 0, 0)), 'neck2': dict(r=(6 - 4 * S(t, 2), 0, 0)), 'wingL': dict(r=(0, -6, 12)), 'wingR': dict(r=(0, 6, -12))})

    def alert(t):  # raises its wings like sails
        return add(SHUT, {'body': dict(r=(-3, 0, 0)), 'neck1': dict(r=(-12, 0, 0)), 'neck2': dict(r=(14, 0, 0)), 'head': dict(r=(4, 12 * S(t), 0)), 'wingL': dict(r=(0, -8, 26 + 2 * S(t, 2))), 'wingR': dict(r=(0, 8, -26 - 2 * S(t, 2)))})

    def flee(t):
        w, a = flap(t, 44, 34)
        return add(w, {'body': dict(p=(0, .1 - .04 * a, 0), r=(-2 + 2 * a, 0, 0)), 'neck1': dict(r=(40 - 3 * a, 0, 0)), 'neck2': dict(r=(26, 0, 0)), 'head': dict(r=(-62 + 2 * a, 0, 0)), 'legL': dict(r=(80, 0, 0)), 'legR': dict(r=(80, 0, 0))})
    m.clip('idle', 8, idle)
    m.clip('move', 1.8, move)
    m.clip('alert', 3, alert)
    m.clip('flee', .66, flee)
    return m


ALL = {
    'airone': lambda: wader('airone', .52, (.235, .125), [(-.02, 0), (.07, .035), (.13, .12), (.11, .22), (.055, .31), (.05, .4), (.085, .47)], .2, '#8d9aa3', '#eceae2', '#7d8b97', '#a88a4e', '#e0a544', '#eceae2', flight='#39424c', crown='#2b3036', big=1.25, plume=True, span=.72, fly='in', nr=(.4, .19), eye='#241f1d', ring='#f0cf5a', mask=lambda p, y, z, h: False),
    'avocetta': lambda: wader('avocetta', .27, (.15, .08), [(-.01, 0), (.05, .035), (.065, .085), (.045, .135), (.055, .18)], .155, '#f7f3ea', '#ffffff', '#f3efe6', '#8ea6b8', '#2a2320', '#fbf8f0', flight='#2a2a2c', crown='#262223', curve=.5, web=True, shape=SHARP, span=.36, nr=(.44, .27)),
    'cavaliere': lambda: wader('cavaliere', .42, (.125, .066), [(-.01, 0), (.035, .035), (.045, .08), (.035, .125), (.045, .165)], .115, '#3a3634', '#ffffff', '#2f2a2a', '#e0707c', '#2a2320', '#fbf8f0', flight='#1f1c1c', crown='#4a4443', shape=SHARP, span=.36, nr=(.44, .28), eye='#a8342a'),
    'fenicottero': lambda: wader('fenicottero', .74, (.25, .14), [(-.03, 0), (.1, .03), (.2, .12), (.2, .25), (.1, .36), (.03, .47), (.05, .59), (.115, .645)], .12, '#f2aaa2', '#f8cfc6', '#ee8f8c', '#e0808a', '#f6ead8', '#f5b9b0', flight='#d8545c', big=1.4, bent=True, web=True, span=.72, nr=(.38, .17), eye='#f0cf5a'),
    'martino': martino, 'cormorano': cormorano, 'granchio': granchio, 'cefalo': cefalo, 'anguilla': anguilla, 'cavalluccio': cavalluccio, 'medusa': medusa, 'testuggine': testuggine, 'libellula': libellula, 'lontra': lontra,
    'delfino': delfino, 'stella': stella, 'cigno': cigno, 'gufo': gufo
}


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    out = args[0]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    only = args[args.index('--clips') + 1].split(',') if '--clips' in args else None
    ids = [a for a in args[1:] if a in ALL] or list(ALL)
    for id in ids:
        reset()
        m = ALL[id]()
        ob = m.build(True)
        occlude(ob, reach=.12, ground=False, rays=20, strength=.5)
        print(m.report())
        if shots:  # four moments of every clip
            cam = stage((260, 260), (.62, .72, .72))
            for n, _, fn, _ in m.clips:
                if only and n not in only:
                    continue
                m.arm.animation_data.action = None
                for i in range(4):
                    m.pose(fn, (i + .15) / 4)
                    bpy.context.view_layer.update()
                    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
                    lo, hi = [min(v.co[k] for v in me.vertices) for k in range(3)], [max(v.co[k] for v in me.vertices) for k in range(3)]
                    c = [(a + b) / 2 for a, b in zip(lo, hi)]
                    shoot(cam, f'{shots}/{id}-{n}-{i}.png', (c[0], c[2], -c[1]), math.dist(lo, hi) * .92, 58, 16)
            m.pose(lambda t: {}, 0)
        m.export(f'{out}/{id}.raw.glb')


main()
