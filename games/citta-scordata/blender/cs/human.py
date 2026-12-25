"""People: one body, many lives. Rest pose: standing, arms straight down, facing +Z, left hand at +X."""
import math
import numpy as np
from .geo import *
from .rig import HUMAN_BONES, REST, SHO_X, SHO_Y, UARM, FARM, KNEE_Y

IDX = {n: i for i, n in enumerate(HUMAN_BONES)}
PART = dict(cannetta=1, mantice=2, argano=3, chiave=4, fork=5, cup=6)
LEATHER, LEATHER_D, WOODC, BRASSC, COP, STEEL = 0x7a4c2c, 0x4a2f20, 0x7d5533, 0xc99a4e, 0xb5683c, 0x8b9298
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def new(lod=0):
    g = Geo(lod)
    g.bones = IDX
    return g


def both(f):
    for s, k in (('L', 1), ('R', -1)):
        f(s, k)


# ───────────────────────────── head ─────────────────────────────

def bump(x, y, cx, cy, sx, sy):
    return math.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)


HC = np.array([0, 1.625, .012])


def skull(a, h, o):
    """Point of the head: a = angle around (0 = face), h = -1 chin .. 1 crown. o: what makes a face its own."""
    y = h * .122
    w = math.sqrt(max(0.0, 1 - abs(h) ** 2.5))
    sx, sz = math.sin(a), math.cos(a)
    jaw = 1 - (.30 - .12 * o.get('jaw', 0)) * max(0, -h) ** 1.5
    rx, rz = .079 * w * jaw * o.get('wide', 1), (.095 if sz > 0 else .102) * w
    x, z = sx * rx, sz * rz
    if sz < 0:
        z -= .010 * max(0, .5 - abs(h - .35))
        if h < -.25:
            z *= 1 - .35 * min(1, (-.25 - h) / .5)
    if sz > 0:
        f = sz ** .7
        k = 1 if o.get('nose') is None else o['nose']
        z += f * (.0205 * k * bump(x, y, 0, -.019, .0150, .017) + .0125 * k * bump(x, y, 0, .006, .0115, .026) + .006 * k * (bump(x, y, .011, -.026, .008, .008) + bump(x, y, -.011, -.026, .008, .008)))       # nose
        z -= f * .017 * (bump(x, y, .031, .012, .019, .013) + bump(x, y, -.031, .012, .019, .013))                    # sockets
        z += f * .0075 * bump(x, y, 0, .034, .05, .010)                                                              # brow
        z += f * .008 * o.get('cheek', 1) * (bump(x, y, .045, -.018, .020, .018) + bump(x, y, -.045, -.018, .020, .018))
        z += f * (.0085 * bump(x, y, 0, -.056, .020, .0065) + .0085 * bump(x, y, 0, -.069, .017, .0065) - .005 * bump(x, y, 0, -.0625, .022, .0022))  # lips
        z += f * .013 * bump(x, y, 0, -.098, .022, .014) * (1 + o.get('jaw', 0))                                     # chin
        z += f * .010 * max(0, -h - .2)
    return np.array([x, y, z]) + HC


def head(g, o):
    """o: skin, lips, brow, eye, hair colours and shape options"""
    skin, hairc = o.get('skin', 0xe2ae88), o.get('hair', 0x2a211d)
    b = 'head'
    g.set(skin, SKIN, 0, b, 80)
    g.loft([dict(c=(0, 1.42, -.012), r=(.060, .062), bone=('chest', 'head', .8)), dict(c=(0, 1.49, -.006), r=(.050, .054), bone=('chest', 'head', .3)), dict(c=(0, 1.56, .000), r=(.052, .058), bone=b)], n=10, cap0=False, cap1=False)
    nu, nv = (46, 32) if not g.lod else (14, 10)
    rows = []
    for j in range(nv + 1):
        h = -1 + 2 * j / nv
        h = math.sin(h * math.pi / 2) * .5 + h * .5
        row = []
        for i in range(nu):
            u = i / nu * 2 - 1                      # more columns at the front
            a = math.pi * (u * .34 + .66 * u ** 3)
            q = skull(a, max(-.999, min(.999, h)), o)
            x, y = q[0], q[1] - HC[1]
            c = np.array(hexrgb(skin), float)
            if math.cos(a) > .2:
                lip = max(bump(x, y, 0, -.057, .021, .0052), bump(x, y, 0, -.069, .018, .0055)) if not g.lod else 0
                c = c * (1 - .8 * min(1, lip * 1.2)) + np.array(hexrgb(o.get('lips', 0xb5624f)), float) * .8 * min(1, lip * 1.2)
                blush = .30 * (bump(x, y, .047, -.024, .018, .016) + bump(x, y, -.047, -.024, .018, .016)) + .22 * bump(x, y, 0, -.022, .012, .010)
                c = c * (1 - blush * .5) + np.array([214, 104, 84]) * blush * .5
                if o.get('stubble'):
                    s = o['stubble'] * min(1, max(0, (-y - .035) / .03))
                    c = c * (1 - s) + np.array(hexrgb(hairc), float) * s
                if not g.lod:
                    line = bump(x, y, 0, -.0628, .020, .0012)
                    c = c * (1 - .6 * line)
            row.append(g.vert(q, (int(c[0]) << 16) | (int(c[1]) << 8) | int(c[2])))
        rows.append(row)
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(nu):
            j = (i + 1) % nu
            g.face(p[i], p[j], q[j], q[i])
    g.face(*reversed(rows[0]))
    g.face(*rows[-1])
    for s in (1, -1):  # ears
        g.set(skin, SKIN)
        g.loft([dict(c=(s * .074, 1.612, .000), r=(.004, .012), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(s * .084, 1.622, -.006), r=(.014, .024), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(s * .090, 1.624, -.012), r=(.012, .022), u=(0, 0, 1), v=(0, 1, 0))], n=8)
    if g.lod:
        g.set(0x241a17, PLAIN)
        for s in (1, -1):
            g.box((s * .031, 1.637, .090), (.022, .012, .008))
    else:
        for s in (1, -1):
            ex, ey, ez = s * .0315, 1.6365, .0785
            g.set(0xf4eee4, ENAMEL)
            g.ball((ex, ey, ez), .0150, n=12, m=8)
            g.set(o.get('eye', 0x4b6b5a), ENAMEL)
            g.lathe([(.0075, .0132), (.0068, .0150), (.001, .0152)], n=12, axis='z', at=(ex - s * .0006, ey, ez))
            g.set(0x0c0a0a, ENAMEL)
            g.lathe([(.0036, .0148), (.0034, .0156), (.001, .0157)], n=10, axis='z', at=(ex - s * .0006, ey, ez))
            # lids: thin shells over the ball, the upper one with its lash line
            for up, open_, col in ((1, o.get('lid', .36), skin), (-1, .52, skin)):
                g.set(col, SKIN)
                rr = []
                for j in range(4):
                    e = up * (open_ + (1.35 - open_) * j / 3)
                    rr.append([g.vert((ex + math.sin(t) * .0163 * math.cos(e * .86), ey + math.sin(e) * .0163, ez + math.cos(t) * math.cos(e) * .0163), None if j or up < 0 else 0x2a1c18) for t in [(-1.35 + 2.7 * i / 8) for i in range(9)]])
                for p, q in zip(rr[:-1], rr[1:]):
                    for i in range(8):
                        g.face(*((p[i], p[i + 1], q[i + 1], q[i]) if up > 0 else (q[i], q[i + 1], p[i + 1], p[i])))
            g.set(o.get('brow', hairc), HAIR)
            fr = o.get('frown', 0)
            g.sweep([(s * .013, 1.6555 - fr * .004, .0965), (s * .028, 1.6605, .0935), (s * .046, 1.6590 - .001, .0800), (s * .054, 1.6545, .0700)], [.0030, .0036 * o.get('browk', 1), .0028, .0012], n=5)
    hair(g, o, hairc)


def cap(g, hc, grow, a0, h0, thick=.012, o=None, streak=None, bottom=None, bone='head', wave=0.0, tail=0.0):
    """A shell of hair following the skull. h0(a): how low it comes at angle a (skull units)."""
    n, m = (30, 9) if not g.lod else (12, 5)
    rows = []
    for j in range(m + 1):
        row = []
        for i in range(n + 1):
            a = -math.pi + 2 * math.pi * i / n
            lo = h0(a)
            h = .998 + (lo - .998) * (j / m) ** .85
            q = skull(a, max(-.995, h), {})
            flat = q.copy()
            flat[0] = HC[0] + math.sin(a) * .082 * max(.35, math.sqrt(max(0, 1 - max(0, h) ** 2.4)))
            flat[2] = HC[2] + math.cos(a) * (.092 if math.cos(a) > 0 else .108) * max(.35, math.sqrt(max(0, 1 - max(0, h) ** 2.4)))
            k = .0 if h > 0 else min(1, -h * 2)
            q = q * (1 - k) + flat * k
            d = np.array([math.sin(a), .55 * max(0, h), math.cos(a)])
            strand = (1 + .22 * math.sin(a * 13 + j * .25) + .12 * math.sin(a * 29)) if not g.lod else 1
            q = q + d / np.linalg.norm(d) * (grow * strand + tail * (j / m) ** 2 + wave * math.sin(j * 1.9 + a * 3) * (j / m))
            c = hc if (i % 3) else shade(hc, 1.35)
            if streak and streak[0] < a < streak[1]:
                c = streak[2] if i % 2 else shade(streak[2], .86)
            row.append(g.vert(q, c))
        rows.append(row)
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(n):
            g.face(p[i], q[i], q[i + 1], p[i + 1])
    # turned-in lower edge, so the shell has a thickness
    inner = [g.vert((np.array(g.p[k]) - HC) * np.array([.86, 1, .86]) + HC + np.array([0, .012, 0]), shade(hc, .5)) for k in rows[-1]]
    for i in range(n):
        g.face(rows[-1][i], inner[i], inner[i + 1], rows[-1][i + 1])


def locks(g, hc, L, streak=None, sa=(9, 9), part_=None):
    """Single locks laid over the shell. L: (angle, how low, thickness)"""
    for k, (a, lo, r) in enumerate(L):
        pts, rs = [], []
        for j in range(7):
            t = j / 6
            h = .93 + (lo - .93) * t
            aa = a if part_ is None else part_ + (a - part_) * min(1, t * 1.25)
            aa += .05 * math.sin(k * 2.1 + t * 3)
            w = max(.32, math.sqrt(max(0, 1 - max(0, h) ** 2.4)))
            tuck = 1 - .13 * max(0, t - .72) / .28 if lo < 0 else 1
            q = HC + np.array([math.sin(aa) * .090 * w * tuck, h * .122, math.cos(aa) * (.100 if math.cos(aa) > 0 else .114) * w * tuck])
            pts.append(q)
            rs.append(r * (.55, 1.0, 1.25, 1.35, 1.25, .95, .22)[j])
        c = streak if streak and sa[0] < a < sa[1] else shade(hc, (1.0, 1.35, .85, 1.6)[k % 4])
        g.set(c, HAIR, bone='head', smooth=80)
        g.sweep(pts, rs, n=6)


def hair(g, o, hc):
    st = o.get('style', 'short')
    g.set(hc, HAIR, 0, 'head', 65)
    if st == 'bob':      # to the jaw at the sides, a swept fringe
        def low(a):
            d = abs(a)
            if d < .62:
                return .50 + .16 * math.sin(a * 1.6 + .4)
            return .50 - min(1, (d - .62) / .28) * 1.28 if d < .90 else -.80 + .10 * min(1, (d - .9) / 1.2)
        cap(g, hc, .009, None, low, streak=(.56, .84, 0xe9e4da), tail=.004)
        locks(g, hc, [(a_, -.86 - .10 * ((i * 7) % 5) / 5, .0125 + .003 * ((i * 3) % 4) / 4) for i, a_ in enumerate((-.86, -1.10, -1.36, -1.64, -1.94, -2.26, -2.58, -2.90, 3.05, 2.74, 2.42, 2.10, 1.80, 1.52, 1.24, .98))] if not g.lod else [], 0xe9e4da, (.8, 1.1))
        locks(g, hc, [(-.62, .36, .010), (-.36, .40, .0105), (-.10, .44, .011), (.16, .47, .010), (.40, .45, .010)] if not g.lod else [], part_=.62)
    elif st == 'short':
        cap(g, hc, .009, None, lambda a: .42 if abs(a) < .75 else max(-.42, .42 - (abs(a) - .75) * 1.3))
    elif st == 'bun':
        cap(g, hc, .010, None, lambda a: .52 if abs(a) < .8 else max(-.52, .52 - (abs(a) - .8) * 1.5))
        g.ball((0, 1.735, -.085), (.046, .042, .044), n=10, m=6)
    elif st == 'long':
        cap(g, hc, .014, None, lambda a: .50 if abs(a) < .7 else max(-.995, .5 - (abs(a) - .7) * 4.2), tail=.03, wave=.004)
    elif st == 'fringe':  # receding, tufts at the sides
        cap(g, hc, .012, None, lambda a: .93 if abs(a) < 1.15 else max(-.35, .93 - (abs(a) - 1.15) * 3.5))
    if o.get('beard'):
        g.set(o.get('beardc', hc), HAIR)
        n, m = (16, 6) if not g.lod else (8, 3)
        L = o['beard']
        rows = []
        for j in range(m + 1):
            t = j / m
            row = []
            for i in range(n + 1):
                a = -1.45 + 2.9 * i / n
                h = -.42 - .57 * t if abs(a) > .42 else -.50 - .49 * t
                q = skull(a, h, o)
                q = q + np.array([math.sin(a) * .010, -L * t ** 1.5 * (1 - .4 * abs(a) / 1.45), math.cos(a) * (.012 + .5 * L * t * (1 - t * .6))]) * 1.0 + np.array([0, 0, .006 * math.sin(i * 2.2)])
                row.append(g.vert(q, shade(o.get('beardc', hc), 1.25) if i % 3 == 0 else None))
            rows.append(row)
        for p, q in zip(rows[:-1], rows[1:]):
            for i in range(n):
                g.face(p[i], q[i], q[i + 1], p[i + 1])
        g.sweep([rowp for rowp in [np.array(g.p[k]) for k in rows[-1]]], .010, n=5)
    if o.get('moustache'):
        g.set(o.get('beardc', hc), HAIR)
        k = o['moustache']
        for s in (1, -1):
            g.sweep([(s * .002, 1.573, .114), (s * .016, 1.571, .112), (s * .034 * k, 1.563, .098), (s * .050 * k, 1.570, .083), (s * .056 * k, 1.580, .078)], [.006, .0075, .0065, .0035, .001], n=6)
    if o.get('glasses'):
        g.set(o.get('glassc', BRASSC), BRASS)
        for s in (1, -1):
            g.torus((s * .032, 1.636, .104), .0205, .0022, n=16, m=4, axis='z')
            g.tube((s * .053, 1.640, .100), (s * .082, 1.640, .010), .0018, n=4)
        g.tube((-.012, 1.640, .106), (.012, 1.640, .106), .002, n=4)


# ───────────────────────────── body ─────────────────────────────

def legs(g, col, boots, thick=1.0, boot_top=.38, mat=CLOTH, wide=0.0, guard=None):
    def one(s, k):
        x, th, sh, ft = .098 * k, 'thigh' + s, 'shin' + s, 'foot' + s
        t = 1.12 * thick
        g.set(col, mat, bone=th, smooth=70)
        g.loft([dict(c=(x * .90, .945, -.006), r=(.080 * t, .102 * t), bone=('pelvis', th, .6)), dict(c=(x * .97, .82, -.002), r=(.080 * t, .097 * t), bone=(th, 'pelvis', .9)), dict(c=(x, .66, .002), r=((.071 + wide * .5) * t, (.083 + wide * .5) * t), bone=th),
                dict(c=(x, KNEE_Y + .05, .006), r=((.063 + wide) * t, (.071 + wide) * t), bone=(th, sh, .8)), dict(c=(x, KNEE_Y - .02, .008), r=((.061 + wide) * t, (.069 + wide) * t), bone=(th, sh, .35)),
                dict(c=(x, KNEE_Y - .09, -.002), r=((.062 + wide) * t, (.070 + wide) * t), bone=(sh, th, .95)), dict(c=(x, boot_top - .01, -.010), r=((.052 + wide * .3) * t, (.060 + wide * .3) * t), bone=sh)], n=10, cap0=False, cap1=False)
        g.set(boots, PLAIN)
        g.loft([dict(c=(x, boot_top + .02, -.010), r=(.062, .070), bone=sh), dict(c=(x, boot_top - .03, -.010), r=(.060, .068), bone=sh), dict(c=(x, .24, -.012), r=(.053, .061), bone=sh), dict(c=(x, .16, -.006), r=(.043, .050), bone=sh), dict(c=(x, .10, .000), r=(.044, .054), bone=(sh, ft, .4))], n=10, cap0=True, cap1=False)
        g.set(bone=ft)
        g.loft([dict(c=(x, .050, .208), r=(.026, .020), u=X, v=Y), dict(c=(x, .052, .185), r=(.043, .034), u=X, v=Y), dict(c=(x, .056, .130), r=(.048, .042), u=X, v=Y), dict(c=(x, .066, .060), r=(.045, .054), u=X, v=Y), dict(c=(x, .078, -.005), r=(.043, .066), u=X, v=Y), dict(c=(x, .066, -.058), r=(.036, .052), u=X, v=Y)], n=9, power=2.5)
        g.set(shade(boots, .5), PLAIN, bone=ft)
        g.box((x, .014, .125), (.092, .028, .150), bevel=.01, bone=ft)
        g.box((x, .020, -.030), (.080, .040, .075), bevel=.01, bone=ft)
        if not g.lod:
            for i in range(4):
                g.set(shade(boots, 1.7), PLAIN, bone=sh)
                y = .17 + i * .05
                g.tube((x - .022, y, .046 + .004 * i), (x + .022, y + .012, .046 + .004 * i), .0035, n=4)
        if guard:
            g.set(guard, BRASS, bone=sh)
            n = 7
            A = [[g.vert((x + math.sin(q) * (.071 + (.004 if j == 1 else 0)) * w, y, -.010 + math.cos(q) * (.080) * w)) for q in [(-1.0 + 2.0 * i / (n - 1)) for i in range(n)]] for j, (y, w) in enumerate(((.205, .80), (.30, .94), (.40, 1.05), (.455, 1.02)))]
            for p, q in zip(A[:-1], A[1:]):
                for i in range(n - 1):
                    g.face(p[i], p[i + 1], q[i + 1], q[i])
                    g.face(q[i], q[i + 1], p[i + 1], p[i])
            g.set(LEATHER_D, PLAIN)
            for y in (.25, .39):
                g.torus((x, y, -.010), .070, .006, n=12, m=4)
    both(one)


def torso(g, col, mat=CLOTH, chest=1.0, waist=1.0, bust=0.0):
    g.set(col, mat, bone='chest', smooth=75)

    def front(k):
        return (lambda a: (0, 0, k * max(0, math.sin(a)) ** 2 * (1 - .35 * math.cos(2 * a) ** 2))) if k else None
    g.loft([dict(c=(0, .90, -.004), r=(.168 * waist, .124 * waist), bone='pelvis'), dict(c=(0, .98, -.002), r=(.156 * waist, .114 * waist), bone=('pelvis', 'spine', .8)), dict(c=(0, 1.06, .000), r=(.148 * waist, .108 * waist), bone=('spine', 'pelvis', .7)),
            dict(c=(0, 1.15, .002), r=(.160 * chest, .116 * chest), bone=('spine', 'chest', .6)), dict(c=(0, 1.24, .004), r=(.176 * chest, .126 * chest), bone=('chest', 'spine', .75), push=front(bust)), dict(c=(0, 1.32, .002), r=(.186 * chest, .124 * chest), bone='chest', push=front(bust * .5)),
            dict(c=(0, 1.385, -.004), r=(.176 * chest, .112 * chest), bone='chest'), dict(c=(0, 1.430, -.008), r=(.130, .092), bone='chest'), dict(c=(0, 1.465, -.008), r=(.074, .070), bone='chest')], n=16, power=2.35, cap0=False, cap1=False)


def skirt(g, col, y0, y1, flare, mat=CLOTH, open_=0.0, waist=1.0, lining=None, folds=0, k0=1.05, rows_=4, back=0.0):
    """Cloth from the waist down, following the thighs. open_: half angle of the opening at the front."""
    n = 26 if not g.lod else 12
    a0, a1 = math.pi / 2 + open_, math.pi / 2 + 2 * math.pi - open_
    rows = []
    g.set(col, mat, smooth=75)
    for j in range(rows_ + 1):
        t = j / rows_
        y = y0 + (y1 - y0) * t
        row = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            c, s = math.cos(a), math.sin(a)
            f = 1 + (flare - 1) * t ** .85 + (folds * .045 * t * math.cos(i * math.pi) if folds else 0)
            q = (c * .166 * waist * k0 * f, y - back * t * max(0, -s), s * .124 * waist * k0 * f - .004)
            share = min(1, max(0, (.96 - y) / .34)) * .72 * min(1, abs(c) * 1.5 + .15)
            low = max(0, (.52 - y) / .5) * .5
            side = ('thighL', 'shinL') if c > 0 else ('thighR', 'shinR')
            row.append(g.vert(q, bone=('pelvis', side[0], 1 - share) if low <= 0 else (side[0], side[1], 1 - low * .5) if share > .4 else ('pelvis', side[0], 1 - share)))
        rows.append(row)
    ci = shade(col, .55) if lining is None else lining
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(n):
            g.face(p[i + 1], q[i + 1], q[i], p[i]) if False else g.face(p[i], q[i], q[i + 1], p[i + 1]) if False else None
            g.face(p[i], p[i + 1], q[i + 1], q[i])
    ins = [[g.vert(np.array(g.p[k]) * np.array([.97, 1, .97]), ci, bone=tuple(g.b[k])) for k in r] for r in rows]
    for p, q in zip(ins[:-1], ins[1:]):
        for i in range(n):
            g.face(q[i], q[i + 1], p[i + 1], p[i])
    for i in range(n):
        g.face(rows[-1][i], rows[-1][i + 1], ins[-1][i + 1], ins[-1][i])
    if open_ > 0:
        for e in (0, n):
            for p, q, u, v_ in zip(rows[:-1], rows[1:], ins[:-1], ins[1:]):
                g.face(*((p[e], q[e], v_[e], u[e]) if e == 0 else (u[e], v_[e], q[e], p[e])))


def arms(g, col, mat=CLOTH, thick=1.0, cuff=None, glove=None, skin=0xe2ae88, bare=False, puff=0.0):
    def one(s, k):
        ua, fa, hd = 'uarm' + s, 'farm' + s, 'hand' + s
        x, ey, wy, t = SHO_X * k, SHO_Y - UARM, SHO_Y - UARM - FARM, thick
        g.set(col, mat, smooth=75)
        g.loft([dict(c=(x - k * .080, SHO_Y + .004, -.006), r=(.050, .052), u=(.30, k * .95, 0), bone=('chest', ua, .92)), dict(c=(x - k * .036, SHO_Y + .000, -.004), r=((.058 + puff) * t, .064 * t), u=(.55, k * .83, 0), bone=('chest', ua, .62)), dict(c=(x - k * .008, SHO_Y - .018, -.001), r=((.060 + puff) * t, (.068 + puff) * t), u=(.86, k * .50, 0), bone=(ua, 'chest', .72)),
                dict(c=(x + k * .002, SHO_Y - .080, 0), r=((.056 + puff * .8) * t, (.063 + puff * .8) * t), bone=ua), dict(c=(x, ey + .08, 0), r=(.047 * t, .053 * t), bone=(ua, fa, .92)), dict(c=(x, ey + .01, -.003), r=(.044 * t, .050 * t), bone=(ua, fa, .55)), dict(c=(x, ey - .06, 0), r=(.045 * t, .049 * t), bone=(fa, ua, .92)),
                dict(c=(x, ey - .15, .001), r=(.041 * t, .045 * t), bone=fa), dict(c=(x, wy + .03, .001), r=(.036 * t, .040 * t), bone=fa)], n=10, cap1=True)
        if cuff:
            g.set(cuff[0], cuff[1])
            g.loft([dict(c=(x, wy + .105, .001), r=(.047 * t, .051 * t), bone=fa), dict(c=(x, wy + .100, .001), r=(.052 * t, .056 * t), bone=fa), dict(c=(x, wy + .035, .001), r=(.050 * t, .054 * t), bone=fa), dict(c=(x, wy + .030, .001), r=(.036 * t, .040 * t), bone=fa)], n=10)
        gl = glove or skin
        gm = PLAIN if glove else SKIN
        g.set(gl, gm, bone=hd)
        g.loft([dict(c=(x, wy + .035, .002), r=(.030, .032), bone=fa), dict(c=(x, wy - .004, .002), r=(.026, .031), bone=(fa, hd, .5)), dict(c=(x, wy - .035, .004), r=(.026, .040), bone=hd), dict(c=(x, wy - .066, .006), r=(.027, .043), bone=hd)], n=9)
        # fingers curled round whatever is held: four, then the thumb
        ip = -k
        for f in range(4 if not g.lod else 1):
            z = -.026 + f * .0215 if not g.lod else .006
            r = .0108 if not g.lod else .030
            L = (0.92, 1.0, 1.02, .95)[::-1][f] if not g.lod else 1
            g.set(gl if (glove and f != 9) else skin, gm)
            tip = skin if not glove or g.fingerless else gl
            pts = [(x + k * .006, wy - .060, z), (x + k * .010, wy - .090 * L, z), (x + ip * .014, wy - .108 * L, z + .002), (x + ip * .034, wy - .094 * L, z + .003), (x + ip * .036, wy - .076 * L, z + .003)]
            g.sweep(pts, [r * 1.08, r * 1.08, r, r * .95, r * .75], n=6 if not g.lod else 5)
            if tip != gl:
                for i in range(len(g.p) - (g.seg(6)) * 3, len(g.p)):
                    g.c[i], g.m[i] = hexrgb(skin), SKIN
        g.set(gl, gm)
        g.sweep([(x + ip * .012, wy - .028, .030), (x + ip * .026, wy - .050, .046), (x + ip * .038, wy - .074, .040), (x + ip * .040, wy - .088, .030)], [.0135, .0125, .0115, .008], n=6)
    if not hasattr(g, 'fingerless'):
        g.fingerless = False
    both(one)


def collar(g, col, y=1.485, r=.082, h=.05, mat=CLOTH, tilt=.02, open_=.5):
    n = 18 if not g.lod else 8
    g.set(col, mat, bone=('chest', 'head', .8), smooth=75)
    rows = []
    for j, (dy, k) in enumerate(((-.035, 1.0), (0, .92), (h, 1.10), (h, 1.02), (0, .84))):
        rows.append([g.vert((math.cos(a) * r * k, y + dy - tilt * max(0, math.sin(a)) * (1 if dy > 0 else 0), math.sin(a) * r * k * .95 - .008), None if j < 3 else shade(col, .6)) for a in [math.pi / 2 + open_ + (2 * math.pi - 2 * open_) * i / n for i in range(n + 1)]])
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(n):
            g.face(p[i], q[i], q[i + 1], p[i + 1])


def strap(g, pts, w=.035, col=LEATHER, bone='chest', t=.008):
    """Flat band lying on the body."""
    P = [np.array(p, float) for p in pts]
    g.set(col, PLAIN, bone=bone)
    a, b = [], []
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]
        out = np.array([p[0] * .6, 0, p[2]])
        out /= np.linalg.norm(out) + 1e-9
        s = np.cross(d, out)
        s /= np.linalg.norm(s) + 1e-9
        bn = ('chest', 'spine', min(1, max(0, (p[1] - 1.05) / .2))) if bone == 'chest' else bone
        a.append(g.vert(p + s * w / 2 + out * t, bone=bn))
        b.append(g.vert(p - s * w / 2 + out * t, bone=bn))
    for i in range(len(P) - 1):
        g.face(a[i], a[i + 1], b[i + 1], b[i])
        g.face(b[i], b[i + 1], a[i + 1], a[i])


def buttons(g, xs, ys, z, r=.010, col=BRASSC, bone='chest'):
    if g.lod:
        return
    g.set(col, BRASS)
    for x in xs:
        for y in ys:
            bn = 'chest' if y > 1.2 else 'spine' if y > 1.02 else 'pelvis'
            g.lathe([(r, 0), (r, .006), (r * .5, .009)], n=8, axis='z', at=(x, y, z(x, y)), bone=bn)
