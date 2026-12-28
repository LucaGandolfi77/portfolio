"""Building blocks shared by every place of the lagoon: walls, roofs, windows, trees."""
import random
from kit import *  # noqa: F401,F403

R = random.Random(7)
WOOD, PALE, DARKW = '#8a6547', '#b99a72', '#5b4231'
THATCH, THATCH2 = '#c9a766', '#96774a'
SALT, OCHRE, RED, TEAL, PLUM, OLIVE, NAVY = '#efe9dc', '#dba24a', '#b4472f', '#2f6f73', '#7a5c86', '#5c7a45', '#3d4a63'
GLASS = ['#6fb7a6', '#4f86a8', '#d8b45c', '#c9674a', '#8fbf7c']


def streak(k=14, amt=.12, axis='y'):
    def f(p, n, c):
        v = {'x': p.x, 'y': p.y, 'z': p.z}[axis]
        q = math.sin(v * k * 3.1 + math.sin(p.x * 9 + p.z * 7) * 2) * .6 + math.sin((p.x * 1.3 + p.z) * k * 2.3 + v * 3) * .4
        return tuple(x * (1 + amt * q) for x in c)
    return f


def fade(a, b, y0, y1):
    a, b = rgb(a), rgb(b)

    def f(p, n, c):
        t = max(0, min(1, (p.y - y0) / (y1 - y0)))
        k = 1 + .05 * math.sin(p.x * 31 + p.y * 17) * math.sin(p.z * 27)
        return tuple(x * k for x in mix(a, b, t))
    return f


def M(name):
    m = Model(name)
    m.thin = .18
    m.least = .3
    m.bone('root', (0, 0, 0))
    return m


def plank(m, a, b, w, h, col, **k):
    """A board from a to b (centre line)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    yaw = math.degrees(math.atan2(d.x, d.z))
    pit = -math.degrees(math.atan2(d.y, math.hypot(d.x, d.z)))
    k.setdefault('paint', streak(7, .1, 'x'))
    m.box('root', tuple((a + b) / 2), (w, h, d.length), col, r3=(pit, yaw, 0), bevel=k.pop('bevel', .012), **k)


def by_face(f):
    f.by_face = True
    return f


def grit(*v):
    """Repeatable noise 0..1 from a point."""
    q = math.sin(sum(x * k for x, k in zip(v, (127.1, 311.7, 74.7)))) * 43758.5453
    return q - math.floor(q)


def thatch(m, c, w, d, y0, h, ridge=.5, col=THATCH, tiers=3, over=.42, yaw=0):
    """Steep reed roof with rounded ends: overlapping coats of straw, each with a ragged fringe, held by battens."""
    e = Ellip((c[0], 0, c[2]), 1, (0, yaw, 0))
    n = max(30, min(46, round((w + d) * 5.2)))
    if LOW['on']:
        n, tiers = 14, 1
    seed = w * 3.1 + d * 1.7

    def at(i, t, grow=0.0, drop=0.0):
        q = max(0, t) ** .88  # t 0 = eaves, 1 = ridge; slightly concave
        a = (w / 2 + over) * (1 - q) + (w / 2 * ridge) * q + grow
        b = (d / 2 + over) * (1 - q) + .1 * q + grow
        u = math.tau * i / n
        cu, su = math.cos(u), math.sin(u)
        ex = 2 / (3.6 - 1.4 * q)
        sag = .05 * math.sin(u * 3 + t * 5) * (1 - t)
        p = e.m @ Vector((a * math.copysign(abs(cu) ** ex, cu), 0, b * math.copysign(abs(su) ** ex, su)))
        return V((p.x + e.c.x, c[1] + y0 + h * t + sag - drop, p.z + e.c.z))

    a, b = rgb(col), rgb(THATCH2)

    def straw(p, nn, cc):
        t = (p.y - c[1] - y0) / h
        ang = math.atan2(p.x - c[0], p.z - c[2])
        k = grit(round(ang * n / 6.283), round(p.x * 5), round(p.z * 5)) * .34 + grit(round(p.x * 9), round(t * tiers * 2.6), round(p.z * 9)) * .2 - .3
        return tuple(x * (1 + k) for x in mix(b, a, min(1, .42 + ((t * tiers) % 1) * .8)))
    by_face(straw)
    for k in range(tiers):
        t0, t1 = k / tiers, min(1, (k + 1) / tiers + .05)
        rows = [(t0, .0, 0), (t0, .15, .02), (t0 + (t1 - t0) * .34, .115, 0), (t0 + (t1 - t0) * .7, .06, 0), (t1, .0, 0)]

        def build(bm, rows=rows, k=k):
            rs = []
            for j, (t, g, dr) in enumerate(rows):
                rs.append([bm.verts.new(at(i, t, g + (.045 * (grit(i, k, j) - .5) if 0 < j < 4 else 0), dr + (.07 * grit(i, k, 9) if j < 2 else 0))) for i in range(n)])
            for r0, r1 in zip(rs, rs[1:]):
                for i in range(n):
                    j = (i + 1) % n
                    bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            if k == 0:
                bm.faces.new(rs[0][::-1])
            if k == tiers - 1:
                bm.faces.new(rs[-1])
        m.part('root', col, build, paint=straw, smooth=False)

        if LOW['on']:
            continue

        def fringe(bm, t0=t0, k=k):  # loose ends hanging over the coat below
            for i in range(n):
                lo = .1 + .16 * grit(i, k, 5)
                p0, p1 = at(i + .04, t0, .16, -.03), at(i + .9, t0, .16, -.03)
                q0, q1 = at(i + .3, t0, .185, lo), at(i + .62, t0, .185, lo * .9)
                f = bm.faces.new([bm.verts.new(v) for v in (q0, q1, p1, p0)])
                mid = (p0 + p1) / 2 - V((e.c.x, p0.z, e.c.z))
                f.normal_update()
                if f.normal.x * mid.x + f.normal.y * mid.y < 0:
                    f.normal_flip()
        bm = bmesh.new()
        fringe(bm)
        bm.normal_update()
        m.parts.append((bm, 'root', rgb(col), 0, 1.0, False, by_face(lambda p, nn, cc, k=k: tuple(x * (.62 + .42 * grit(round(p.x * 9), round(p.z * 9), k)) for x in a)), None))
    # battens pegged across the upper coats
    if tiers > 1:
        for t, g in ((1 - .55 / tiers, .1),) + (((1 - 1.45 / tiers, .115),) if tiers > 2 else ()):
            pts = [at(i, t, g + .035) for i in range(n)]
            pts = [(p.x, p.z, -p.y) for p in pts]
            for i in range(0, n, 4):
                m.tube('root', [pts[i], pts[(i + 2) % n], pts[(i + 4) % n]], .028, WOOD, sides=3, smooth=False)
    # ridge: a bundled roll tied at intervals, crossed by hazel pins
    rl = w / 2 * ridge
    P = lambda x, y, z: tuple(e.m @ Vector((x, 0, z)) + Vector((e.c.x, c[1] + y0 + h + y, e.c.z)))  # noqa: E731
    m.tube('root', [P(x, .02 + .05 * abs(x) / max(rl, .1), 0) for x in (-rl - .24, -rl * .5, 0, rl * .5, rl + .24)], [.1, .16, .16, .16, .1], THATCH2, sides=9, paint=streak(20, .15, 'x'))
    for sx in (-1, 1):  # frayed ends
        for i in range(5):
            a_ = i * 1.257
            m.tube('root', [P(sx * (rl + .2), .06 + .05 * math.sin(a_), .05 * math.cos(a_)), P(sx * (rl + .46), .09 + .12 * math.sin(a_), .12 * math.cos(a_))], [.03, .004], col, sides=3, smooth=False)
    for x in (-rl * .7, 0, rl * .7):
        p = P(x, .03, 0)
        m.lathe('root', p, [(.175, -.035), (.18, 0), (.175, .035)], RED, r3=(0, yaw, 90), sides=10, cap=False)
    if tiers > 1:
        k = max(2, round(rl * 2 / .55))
        for i in range(k):
            x = -rl + (i + .5) * 2 * rl / k
            for s in (-1, 1):
                m.tube('root', [P(x - .13, .2, -s * .12), P(x + .1, -.36, s * .32)], .02, WOOD, sides=4, smooth=False)


def tiles(m, c, w, d, y0, h, col='#b5603f', over=.3, yaw=0, hip=0.0, rows=6, pitch=.3, mixcol=('#c8754c', '#9c4f36', '#c98b62', '#a8664a')):
    """Gable roof of curved clay tiles; the ridge runs along local x. hip shortens the ridge at both ends."""
    e = Ellip((c[0], 0, c[2]), 1, (0, yaw, 0))
    P = lambda x, y, z: V(tuple(e.m @ Vector((x, 0, z)) + Vector((e.c.x, c[1] + y0 + y, e.c.z))))  # noqa: E731
    hw, hd = w / 2 + over, d / 2 + over
    if LOW['on']:
        rows, pitch = 2, pitch * 3
    cols = max(6, round(hw * 2 / pitch))
    cc = [rgb(x) for x in (col,) + tuple(mixcol)]
    base = rgb(col)

    def shade(p, n, c0):
        q = cc[int(grit(round(p.x / pitch * 1.9), round(p.y * 7), round(p.z * 3)) * 5) % 5]
        return mix(base, q, .7)
    by_face(shade)

    def build(bm):
        for s in (-1, 1):
            for r in range(rows):
                t0, t1 = r / rows, (r + 1.12) / rows
                xs0, xs1 = hw - hip * t0, hw - hip * min(1, t1)
                lo, hi = [], []
                for i in range(cols * 2 + 1):
                    u = i / cols - 1
                    b = .055 if i % 2 else 0
                    jit = .02 * (grit(i // 2, r, s) - .5)
                    lo.append(bm.verts.new(P(u * xs0, h * t0 + b + .06, s * (hd * (1 - t0) + jit + .02))))
                    hi.append(bm.verts.new(P(u * xs1, h * min(1, t1) + b * .5 + .01, s * hd * (1 - min(1, t1)))))
                under = [bm.verts.new(v.co - Vector((0, 0, .07))) for v in lo]
                for i in range(cols * 2):
                    f = (lo[i], lo[i + 1], hi[i + 1], hi[i])
                    g = (under[i], under[i + 1], lo[i + 1], lo[i])
                    for q in (f, g):
                        bm.faces.new(q if s > 0 else q[::-1])
    bm = bmesh.new()
    build(bm)
    bm.normal_update()
    m.parts.append((bm, 'root', base, 0, 1.0, False, shade, None))

    def shell(bm):  # underside and gable ends
        v = [bm.verts.new(P(*p)) for p in ((-hw, 0, -hd), (hw, 0, -hd), (hw, 0, hd), (-hw, 0, hd), (-(hw - hip), h, 0), (hw - hip, h, 0))]
        for f in ((0, 1, 2, 3), (0, 3, 4), (1, 5, 2), (3, 2, 5, 4), (0, 4, 5, 1)):
            bm.faces.new([v[i] for i in f])
    m.part('root', '#8a6a50', shell, smooth=False)
    k = max(3, round((hw - hip) * 2 / .42))
    for i in range(k):
        x = -(hw - hip) + (i + .5) * 2 * (hw - hip) / k
        a, b = Vector(P(x - .22, h + .07, 0)), Vector(P(x + .22, h + .1, 0))
        m.tube('root', [(a.x, a.z, -a.y), (b.x, b.z, -b.y)], [.1, .115], [mixcol[0], col, mixcol[3]][i % 3], sides=7, smooth=False)


def stone(sx=1.6, sy=3.2, amt=.1):
    """Coursed blocks painted per face."""
    def f(p, n, c):
        r = math.floor(p.y * sy)
        u = p.x if abs(n.z) > abs(n.x) else p.z
        return tuple(x * (1 + amt * 2 * (grit(r, math.floor(u * sx + (r % 2) * .5), 2) - .5)) for x in c)
    return by_face(f)


def blocks(m, at, size, col, course=.34, length=.62, yaw=0, gap=.018, out=.03, skip=0.0, seed=1, green=None, faces='fblr', ragged=0.0, openings=()):
    """Masonry with depth: a core and separate stones on the outside. at = centre of the base; openings are front/back (x0, x1, y0, y1)."""
    e = Ellip(at, 1, (0, yaw, 0))
    w, h, d = size
    if LOW['on']:
        course, length = course * 2.2, length * 2.2
    rows = max(1, round(h / course))
    ch = h / rows
    dark = '#%02x%02x%02x' % tuple(int(int(col[i:i + 2], 16) * .72) for i in (1, 3, 5))
    if not openings and not ragged:
        m.box('root', tuple(e.m @ Vector((0, h / 2, 0)) + e.c), (w - out * 2, h, d - out * 2), dark, r3=(0, yaw, 0), bevel=0)
    for face in faces:
        fb = face in 'fb'
        span, off = (w, d / 2) if fb else (d, w / 2)
        s = 1 if face in 'fr' else -1
        for r in range(rows):
            x = -span / 2 - (length / 2 if r % 2 else 0)
            i = 0
            while x < span / 2 - .05:
                L = length * (.75 + .5 * grit(r, i, seed + ord(face)))
                a, b = max(x, -span / 2), min(x + L, span / 2)
                x += L
                i += 1
                y = (r + .5) * ch
                if b - a < .07 or grit(r, i, seed + 7) < skip:
                    continue
                mid = (a + b) / 2
                if ragged and y > h * (1 - ragged * (.35 + .65 * (.5 + .5 * math.sin(mid * 1.7 + seed * 2 + (0 if fb else 2))))):
                    continue
                if fb and any(x0 < b and x1 > a and y0 < y < y1 for x0, x1, y0, y1 in openings):
                    continue
                q = 1 + .22 * (grit(i, r, seed) - .5)
                cl = tuple(min(1, x_ * q) for x_ in rgb(col))
                if green and at[1] + y < green + .5 * grit(i, r, 4):
                    cl = mix(cl, rgb('#5c6b46'), .62)
                th = out * 2 if not (openings or ragged) else .3
                deep = off - th / 2 + out * grit(i, r, seed + 2)
                if th < .1:  # seen from outside only: one face over the dark core is enough
                    hw, hh, o = (b - a - gap) / 2, (ch - gap) / 2, off + out * .5 * (grit(i, r, seed + 2) - .5)
                    q4 = [(mid - hw, y - hh), (mid + hw, y - hh), (mid + hw, y + hh), (mid - hw, y + hh)]
                    if (s > 0) != fb:
                        q4 = q4[::-1]
                    bm = bmesh.new()
                    bm.faces.new([bm.verts.new(V(e.m @ (Vector((u, v, s * o)) if fb else Vector((s * o, v, u))) + e.c)) for u, v in q4])
                    bm.normal_update()
                    m.parts.append((bm, 'root', cl, 0, 1.0, False, None, None))
                    continue
                c = e.m @ (Vector((mid, y, s * deep)) if fb else Vector((s * deep, y, mid))) + e.c
                m.box('root', tuple(c), (b - a - gap, ch - gap, th) if fb else (th, ch - gap, b - a - gap), col, r3=(0, yaw, 0), bevel=0, paint=lambda p, n, c0, cl=cl: cl)


def bricks(m, at, yaw, rows=((0, 3), (1, 4), (2, 2)), col='#a8563c'):
    """A patch where the plaster has come off."""
    e = Ellip(at, 1, (0, yaw, 0))
    for r, n in rows:
        for i in range(n):
            q = .8 + .4 * grit(r, i, at[0])
            m.box('root', tuple(e.m @ Vector(((i - n / 2) * .21 + (r % 2) * .08, r * .095, 0)) + e.c), (.19, .078, .035), col, r3=(0, yaw, 0), bevel=0, paint=lambda p, n_, c, q=q: tuple(x * q for x in c))


def flowerbox(m, at, yaw, w=.6, cols=('#c9674a', '#f4ead6', '#dba24a')):
    e = Ellip(at, 1, (0, yaw, 0))
    P = lambda x, y, z: tuple(e.m @ Vector((x, y, z)) + e.c)  # noqa: E731
    m.box('root', P(0, 0, .1), (w, .13, .17), WOOD, r3=(0, yaw, 0), bevel=.012)
    k = round(w / .15)
    for i in range(k):
        x = -w / 2 + .06 + i * (w - .12) / max(1, k - 1)
        m.egg('root', P(x, .1 + .03 * (i % 2), .1 + .03 * (i % 3 - 1)), (.09, .08, .07), OLIVE, seg=5, rings=3, smooth=False)
        m.egg('root', P(x + .02, .17 + .035 * (i % 2), .13), (.045, .04, .045), cols[i % len(cols)], seg=4, rings=3, smooth=False)


def window(m, at, yaw, w=.55, h=.6, shutter=TEAL, lit=True):
    e = Ellip(at, 1, (0, yaw, 0))
    P = lambda x, y, z: tuple(e.m @ Vector((x, y, z)) + e.c)  # noqa: E731
    if LOW['on']:
        m.box('root', P(0, 0, .02), (w, h, .06), '#ffd58a' if lit else '#6d8a92', r3=(0, yaw, 0), flag=.5 if lit else 1)
        m.box('root', P(0, h / 2 + .03, .045), (w + .2, .09, .13), WOOD, r3=(0, yaw, 0))
        for sx in (-1, 1):
            m.box('root', P(sx * (w / 2 + .18), 0, .07), (.27, h, .04), shutter, r3=(0, yaw - sx * 14, 0))
        return
    m.box('root', P(0, 0, 0), (w, h, .06), '#ffd58a' if lit else '#6d8a92', r3=(0, yaw, 0), bevel=0, flag=.5 if lit else 1)
    for x in (-w / 2, 0, w / 2):
        m.box('root', P(x, 0, .03), (.05 if x else .032, h + .06, .09 if x else .07), PALE, r3=(0, yaw, 0), bevel=.006)
    m.box('root', P(0, h * .12, .03), (w, .03, .065), PALE, r3=(0, yaw, 0), bevel=0)
    m.box('root', P(0, h / 2 + .03, .045), (w + .2, .09, .13), WOOD, r3=(0, yaw, 0), bevel=.01, paint=streak(9, .1, 'x'))
    m.box('root', P(0, -h / 2 - .02, .07), (w + .16, .06, .2), PALE, r3=(0, yaw, 0), bevel=.01)
    for sx in (-1, 1):  # boarded shutters with two battens
        for i in range(3):
            q = Vector((sx * (w / 2 + .1 + i * .098), 0, .06 + i * .022))
            m.box('root', P(*q), (.09, h + .02 + .02 * (i % 2), .028), shutter, r3=(0, yaw - sx * 14, 0), bevel=0, paint=lambda p, n, c, i=i: tuple(x * (.9 + .09 * i) for x in c))
        for y in (-h * .3, h * .3):
            m.box('root', P(sx * (w / 2 + .2), y, .108), (.3, .05, .02), shutter, r3=(0, yaw - sx * 14, 0), bevel=0, paint=lambda p, n, c: tuple(x * .72 for x in c))


def door(m, at, yaw, col, w=.85, h=1.55, lamp=True):
    e = Ellip(at, 1, (0, yaw, 0))
    P = lambda x, y, z: tuple(e.m @ Vector((x, y, z)) + e.c)  # noqa: E731
    k = 1 if LOW['on'] else 5
    for i in range(k):
        m.box('root', P(-w / 2 + (i + .5) * w / k, h / 2, .005 * (i % 2)), (w / k - .012, h, .07), col, r3=(0, yaw, 0), bevel=0, paint=lambda p, n, c, i=i: tuple(x * (.88 + .24 * grit(i, w)) * (.86 + .14 * min(1, p.y / .7)) for x in c))
    for sx in (-1, 1):
        m.box('root', P(sx * (w / 2 + .03), h / 2, .03), (.11, h + .08, .13), PALE, r3=(0, yaw, 0), bevel=.012, paint=streak(6, .1))
    m.box('root', P(0, h + .06, .04), (w + .34, .15, .17), WOOD, r3=(0, yaw, 0), bevel=.014, paint=streak(7, .12, 'x'))
    for y in (.38, 1.18):
        m.box('root', P(-w * .06, y, .05), (w * .8, .06, .018), '#3f3a3c', r3=(0, yaw, 0), bevel=0)
        for i in range(3):
            m.egg('root', P(-w * .36 + i * w * .28, y, .062), (.018, .018, .012), '#6d6a68', seg=5, rings=3)
    m.lathe('root', P(w * .32, .78, .075), [(.05, -.01), (.056, 0), (.05, .01)], '#c0934a', r3=(90, yaw, 0), sides=9, cap=False)
    m.egg('root', P(w * .32, .83, .06), (.024, .024, .02), '#c0934a', seg=6, rings=4)
    for i, (dw, dy, dz) in enumerate(((.42, 0, .34), (.2, .1, .2))):  # two worn steps
        m.box('root', P(0, -.02 + dy, dz), (w + dw, .12, .5 - i * .16), ['#a39a8a', '#b5ab99'][i], r3=(0, yaw + (1.5 if i else -1), 0), bevel=.028)


def casone(name, w, d, wall, accent, roof=THATCH, h=3.1, extra=None, windows=((-1, 0), (1, 0)), lit=True, ridge=.5, boxes=True, roofing=None):
    m = M(name)
    low = '#%02x%02x%02x' % tuple(int(int(wall[i:i + 2], 16) * .7) for i in (1, 3, 5))
    blocks(m, (0, -.12, 0), (w + .34, .38, d + .34), '#a79c8a', course=.19, length=.5, seed=len(name) + w)
    ft = fade(low, wall, .12, .95)
    sheet(m, (0, 1.05, 0), (w, 1.9, d), wall, lambda p, n, c: tuple(x * (.95 + .08 * grit(round(p.x * 3), round(p.y * 3), round(p.z * 3))) for x in ft(p, n, c)))
    for sx in (-1, 1):  # timber frame: corners, sills, braces
        for sz in (-1, 1):
            m.box('root', (sx * w / 2, 1.06, sz * d / 2), (.17, 1.96, .17), WOOD, bevel=.02, paint=streak(7, .13))
        m.box('root', (sx * (w / 2 + .012), .3, 0), (.07, .13, d), WOOD, bevel=.012, paint=streak(7, .12, 'z'))
        for sz in (-1, 1):
            plank(m, (sx * (w / 2 + .012), .4, sz * (d / 2 - .1)), (sx * (w / 2 + .012), 1.9, sz * (d / 2 - .72)), .06, .1, WOOD, bevel=0)
    for sz in (-1, 1):
        m.box('root', (0, 1.96, sz * d / 2), (w + .42, .17, .17), WOOD, bevel=.02, paint=streak(7, .13, 'x'))
        for sx in (-1, 1):
            m.box('root', (sx * (w * .5 + .72) / 2, .3, sz * (d / 2 + .012)), (w / 2 - .72, .13, .07), WOOD, bevel=.012, paint=streak(7, .12, 'x'))
    for i in range(max(3, round(w / .7))):  # rafter ends under the eaves
        x = -w / 2 + .25 + i * (w - .5) / (max(3, round(w / .7)) - 1)
        for sz in (-1, 1):
            m.box('root', (x, 1.84, sz * (d / 2 + .16)), (.08, .1, .34), PALE, r3=(sz * 14, 0, 0), bevel=0)
    if roofing:
        roofing(m, w, d)
    else:
        thatch(m, (0, 0, 0), w, d, 1.9, h, ridge, roof)
    door(m, (0, .16, d / 2 + .02), 0, accent)
    for sx, _ in windows:
        window(m, (sx * w * .33, 1.22, d / 2 + .02), 0, w=.42, h=.5, shutter=accent, lit=lit)
        if boxes:
            flowerbox(m, (sx * w * .33, .84, d / 2 + .05), 0, .6)
    window(m, (w / 2 + .02, 1.2, 0), 90, shutter=accent, lit=lit)
    window(m, (-w / 2 - .02, 1.2, 0), -90, shutter=accent, lit=lit)
    bricks(m, (w / 2 + .005, .42, d * .31), 90)
    bricks(m, (-w * .16, .4, d / 2 + .005), 0, ((0, 2), (1, 3), (2, 1)))
    bricks(m, (-w * .2, 1.2, -d / 2 - .005), 180, ((0, 3), (1, 5), (2, 4), (3, 2)))
    if extra:
        extra(m, w, d)
    return m


def sheet(m, c, size, col, paint, cell=.34):
    """A box whose faces are cut into small cells, so that painted wear and soft shadows show."""
    w, h, d = size
    cell = 1.1 if LOW['on'] else cell

    def b(bm):
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = V((c[0] + v.co.x * w, c[1] + v.co.z * h, c[2] - v.co.y * d))
        for axis, n in (((1, 0, 0), w), ((0, 1, 0), d), ((0, 0, 1), h)):
            k = max(1, round(n / cell))
            es = [e for e in bm.edges if abs((e.verts[1].co - e.verts[0].co).normalized().dot(Vector(axis))) > .99]
            if k > 1:
                bmesh.ops.subdivide_edges(bm, edges=es, cuts=k - 1, use_grid_fill=True)
    m.part('root', col, b, smooth=False, paint=paint)


def crown(m, c, r, cols, n=150, size=.3, inner='#5a6a3a', seed=1, droop=.0, flag=.75, long=1.25):
    """Tree crown: a dark core covered with overlapping leaf cards that face outwards."""
    m.egg('root', c, tuple(x * .8 for x in r), inner, seg=9, rings=7, flag=flag)
    if LOW['on']:
        n, size = round(n * .3), size * 1.7
    bm = bmesh.new()
    cs = [rgb(x) for x in cols]
    for i in range(n):
        y = 1 - 2 * (i + .5) / n
        a = i * 2.39996 + seed
        q = math.sqrt(1 - y * y)
        nn = Vector((math.cos(a) * q, y, math.sin(a) * q))
        k = .82 + .26 * grit(i, seed)
        p = Vector((c[0] + nn.x * r[0] * k, c[1] + nn.y * r[1] * k, c[2] + nn.z * r[2] * k))
        out = Vector((nn.x / r[0], nn.y / r[1] + .35 / max(r), nn.z / r[2])).normalized()
        down = Vector((0, -1, 0)) - out * out.dot(Vector((0, -1, 0)))
        down = down.normalized() if down.length > .1 else Vector((math.cos(a), 0, math.sin(a)))
        side = out.cross(down)
        tw = (grit(i, seed, 3) - .5) * 1.5
        down, side = down * math.cos(tw) + side * math.sin(tw), side * math.cos(tw) - down * math.sin(tw)
        s = size * (.7 + .6 * grit(i, seed, 8))
        tip = p + down * s * long + out * (.12 - droop) * s - Vector((0, droop * s, 0))
        vs = [p - down * s * .5, p + side * s * .52 + out * .04, tip, p - side * s * .52 + out * .04]
        f = bm.faces.new([bm.verts.new(V(v)) for v in vs])
        f.normal_update()
        if f.normal.dot(V(out)) < 0:
            f.normal_flip()

    def paint(p, nn, cc):
        t = max(0, min(.999, (p.y - c[1] + r[1]) / (2 * r[1]) * .8 + grit(round(p.x * 31), round(p.y * 31), round(p.z * 31)) * .34 - .1)) * (len(cs) - 1)
        i = int(t)
        return tuple(x * (.92 + .16 * grit(p.x, p.z)) for x in mix(cs[i], cs[i + 1], t - i))
    m.parts.append((bm, 'root', cs[0], 0, flag, False, by_face(paint), None))


def chimney(m, x, z, y0, y1, r=.2, col='#a8543a', cap='#5b4231'):
    m.lathe('root', (x, 0, z), [(r * 1.15, y0), (r, y0 + .4), (r * .92, y1 - .2), (r * 1.25, y1 - .12), (r * 1.25, y1), (r * .7, y1)], col, sides=10, paint=lambda p, n, c: tuple(q * (1 + .1 * math.sin(p.y * 42)) for q in c))
    m.lathe('root', (x, y1 + .12, z), [(r * 1.4, 0), (r * 1.1, .1), (0, .28)], cap, sides=10)


def net(m, at, w, h, yaw, col='#d2c4a0', n=6):
    """Hanging net: a sagging lattice of flat strands."""
    e = Ellip(at, 1, (0, yaw, 0))
    sag = lambda u, v: Vector(((u - .5) * w * (1 - .18 * v), -h * v * (1 - .25 * math.cos(u * 6.28)) , .09 * math.sin(u * 9 + v * 5)))  # noqa: E731
    for i in range(n + 1):
        for s in (1, -1):
            pts = []
            for k in range(6):
                v = k / 5
                u = i / n + s * v * .5
                if -0.01 <= u <= 1.01:
                    pts.append(tuple(e.m @ sag(u, v) + e.c))
            if len(pts) > 1:
                m.tube('root', pts, .012, col, sides=3, flag=.75, smooth=False)
    for i in range(4):
        p = e.m @ sag(i / 3, 0) + e.c
        m.egg('root', tuple(p), (.05, .06, .05), RED if i % 2 else OCHRE, seg=7, rings=5)


def blade(bm, x, z, h, w, lean, yaw, y0=0.0, seg=3):
    a = math.radians(yaw)
    dx, dz = math.sin(a), math.cos(a)
    prev = None
    if LOW['on']:  # two blades out of five, wider, in fewer pieces
        LOW['n'] = LOW.get('n', 0) + 1
        if LOW['n'] % 5 not in (0, 2):
            return
        w, seg = w * 2.3, 1 if h < .5 else 2
    for i in range(seg + 1):
        t = i / seg
        ww = w * (1 - t) ** .7 + .001
        cx, cz, cy = x + dx * lean * t * t, z + dz * lean * t * t, y0 + h * t * (1 - .12 * t)
        cur = (bm.verts.new(V((cx - dz * ww, cy, cz + dx * ww))), bm.verts.new(V((cx + dz * ww, cy, cz - dx * ww))))
        if prev:
            bm.faces.new((prev[0], prev[1], cur[1], cur[0]))
        prev = cur


def foliage(m, make, a, b, h):
    """Blades that move with the wind (alpha .75), normals up so that they take light like the ground."""
    bm = bmesh.new()
    make(bm)
    bm.normal_update()
    m.parts.append((bm, 'root', rgb(a), 0, .75, True, fade(a, b, 0, h), None))
