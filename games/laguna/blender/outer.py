"""The outer lagoon: lighthouse, isle of hives, boatyard, fishing valley, drowned village, and the props that make the lawns lived in."""
from parts import *  # noqa: F401,F403

STONE, STONE2, BRICK = '#cfc4ae', '#a79c8a', '#b06046'


def ring(n, r, phase=0.0):
    return [(math.sin(math.tau * i / n + phase) * r, math.cos(math.tau * i / n + phase) * r, math.degrees(math.tau * i / n + phase)) for i in range(n)]


# ------------------------------------------------------------------ lighthouse
def faro():
    m = M('faro')
    for i, (r, y) in enumerate(((2.05, -.1), (1.8, .18))):
        m.lathe('root', (0, y, 0), [(r, 0), (r, .22), (r - .06, .28), (0, .28)], [STONE2, STONE][i], sides=16, smooth=False, paint=stone(1.4, 4))
    R0, R1, H = 1.42, .92, 8.4
    n, rows = 24, 26

    def wall(bm):
        rs = [[bm.verts.new(V((math.sin(math.tau * i / n) * (R0 + (R1 - R0) * (k / rows) ** .8), .42 + H * k / rows, math.cos(math.tau * i / n) * (R0 + (R1 - R0) * (k / rows) ** .8)))) for i in range(n)] for k in range(rows + 1)]
        for a, b in zip(rs, rs[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))

    def band(p, nn, c):
        k = int((p.y - .42) / H * 5)
        q = rgb('#efe6d3') if k % 2 == 0 else rgb('#b8452f')
        a = round(math.atan2(p.x, p.z) * n / math.tau)
        t = .9 + .16 * grit(a, round(p.y * 3.1), 5)
        if grit(a, round(p.y * 3.1), 8) > .93:
            q = rgb('#a8765a')
        return tuple(x * t * (.86 + .14 * min(1, p.y / 2)) for x in q)
    m.part('root', STONE, wall, smooth=True, paint=by_face(band))
    door(m, (0, .42, R0 - .02), 0, TEAL, w=.8, h=1.6)
    for i, (y, a) in enumerate(((3.1, 25), (4.7, -40), (6.3, 35), (3.9, 150))):
        r = R0 + (R1 - R0) * ((y - .42) / H) ** .8
        q = math.radians(a)
        c = (math.sin(q) * (r - .01), y, math.cos(q) * (r - .01))
        m.box('root', c, (.3, .5, .08), '#ffd58a', r3=(0, a, 0), bevel=0, flag=.5)
        for dy in (-.3, .3):
            m.box('root', (c[0], y + dy, c[2]), (.48, .1, .16), STONE, r3=(0, a, 0), bevel=.012)
        m.box('root', c, (.03, .5, .12), PALE, r3=(0, a, 0), bevel=0)
    # gallery on brackets, rail, lantern, copper dome
    y = .42 + H
    for x, z, a in ring(12, 1.06):
        m.box('root', (x, y - .2, z), (.1, .3, .42), STONE2, r3=(24, a, 0), bevel=0)
    m.lathe('root', (0, y, 0), [(1.0, -.04), (1.42, .0), (1.45, .1), (0, .12)], STONE, sides=20, smooth=False)
    for x, z, a in ring(14, 1.34):
        m.tube('root', [(x, y + .1, z), (x, y + .72, z)], .022, '#3f474b', sides=5)
    for yy in (.42, .72):
        m.lathe('root', (0, y + yy, 0), [(1.32, -.02), (1.36, 0), (1.32, .02)], '#3f474b', sides=20, cap=False)
    m.lathe('root', (0, y + .1, 0), [(.78, 0), (.8, .3), (.72, .34)], '#b8452f', sides=14)
    m.lathe('root', (0, y + .44, 0), [(.6, 0), (.6, 1.0)], '#ffe6ad', sides=10, flag=.5, smooth=False)
    for x, z, a in ring(10, .64):
        m.tube('root', [(x, y + .42, z), (x, y + 1.46, z)], .03, '#3f474b', sides=5)
    m.lathe('root', (0, y + 1.44, 0), [(.84, 0), (.86, .06), (.66, .34), (.36, .56), (.1, .68), (.07, .82), (0, .86)], '#5f8f86', sides=14, paint=lambda p, n_, c: tuple(q * (1 + .1 * math.sin(math.atan2(p.x, p.z) * 14)) for q in c))
    m.tube('root', [(0, y + 2.2, 0), (0, y + 2.95, 0)], .02, '#3f474b', sides=5)
    m.plate('root', [(-.34, 0), (.1, .14), (.1, -.14)], .02, OCHRE, at=(0, y + 2.72, 0))
    m.lathe('root', (1.55, .2, 1.1), [(.22, 0), (.27, .3), (.22, .6), (.2, .6)], WOOD, sides=10)
    return m


def farocasa():
    def roof(m, w, d):
        tiles(m, (0, 0, 0), w, d, 1.94, 1.5, '#7f8a92', hip=.5, rows=6, pitch=.34, mixcol=('#8d98a0', '#6d7880', '#96a0a4', '#747f86'))

    def x(m, w, d):
        chimney(m, -1.1, -.4, 2.4, 4.3)
        buoy(m, (-1.72, .5, d / 2 + .3), 1)
        m.box('root', (1.45, .32, d / 2 + .55), (.9, .08, .36), PALE, bevel=.012)
        for s in (-1, 1):
            m.box('root', (1.45 + s * .34, .15, d / 2 + .55), (.07, .3, .3), WOOD, bevel=0)
    return casone('farocasa', 4.0, 3.2, '#e8e0cc', NAVY, extra=x, roofing=roof)


def buoy(m, c, s=1.0, col='#e8643c'):
    """A cork ring."""
    n = 14
    pts = [(c[0] + math.sin(math.tau * i / n) * .24 * s, c[1] + math.cos(math.tau * i / n) * .24 * s, c[2]) for i in range(n + 1)]
    for i in range(n):
        m.tube('root', [pts[i], pts[i + 1]], .07 * s, SALT if i % 4 == 0 else col, sides=7)


# ------------------------------------------------------------------ isle of hives
def chiesa():
    m = M('chiesa')
    w, d, h = 4.7, 7.0, 3.6
    blocks(m, (0, -.1, 0), (w + .3, .42, d + .3), STONE2, course=.2, length=.55, seed=5)
    fd = fade('#a88f70', '#e8dcc0', .2, 1.8)
    sheet(m, (0, h / 2 + .1, 0), (w, h, d), '#e8dcc0', lambda p, n, c: tuple(x * (.94 + .1 * grit(round(p.x * 3), round(p.y * 3), round(p.z * 3))) for x in fd(p, n, c)), cell=.45)
    tiles(m, (0, 0, 0), d, w, h + .08, 1.75, yaw=90, over=.26, rows=7)
    # facade: gable wall a little higher than the roof, door, rose window, empty bell niche
    z = d / 2 + .1
    sheet(m, (0, h / 2 + .17, z), (w + .24, h + .15, .3), '#e3d5b6', lambda p, n, c: tuple(x * (.95 + .08 * grit(round(p.x * 3), round(p.y * 3))) for x in fd(p, n, c)), cell=.4)
    m.plate('root', [(-w / 2 - .12, 0), (w / 2 + .12, 0), (.72, 1.8), (-.72, 1.8)], .3, '#e8dcc0', at=(0, h + .24, z))
    for s in (-1, 1):
        L = math.hypot(w / 2 - .6, 1.8)
        a = math.degrees(math.atan2(1.8, w / 2 - .6))
        m.box('root', (s * (w / 2 + .84) / 2, h + 1.17, z), (L + .1, .13, .44), STONE, r3=(0, 0, -s * a), bevel=.02)
        blocks(m, (s * (w / 2 + .02), .1, z), (.36, h + .05, .4), STONE, course=.3, length=.4, seed=8 + s, faces='fblr')
        m.tube('root', [(s * .86, .3, z + .24), (s * .86, 2.2, z + .24)], [.11, .09], STONE, sides=9)
        m.box('root', (s * .5, h + 2.55, z), (.26, 1.25, .34), '#e3d5b6', bevel=.02)
    door(m, (0, .28, z + .16), 0, '#6e4527', w=1.15, h=1.75)
    for k in range(9):  # round arch over the door, in two stones
        a = math.pi * (k + .5) / 9
        m.box('root', (-math.cos(a) * .82, 2.12 + math.sin(a) * .7, z + .18), (.3, .26, .24), [STONE, '#c98b62'][k % 2], r3=(0, 0, 90 - math.degrees(a)), bevel=.012)
    m.lathe('root', (0, 2.14, z + .14), [(.66, 0), (0, .02)], '#7fa7a0', r3=(90, 0, 0), sides=16)
    m.lathe('root', (0, 3.62, z + .12), [(.5, 0), (.54, .08), (.42, .1), (.4, .02)], STONE, r3=(90, 0, 0), sides=16, cap=False)
    m.lathe('root', (0, 3.62, z + .13), [(.42, 0), (0, .01)], '#ffd58a', r3=(90, 0, 0), sides=16, flag=.5)
    for i in range(6):
        a = math.tau * i / 6
        m.tube('root', [(0, 3.62, z + .18), (math.sin(a) * .42, 3.62 + math.cos(a) * .42, z + .18)], .022, '#4b5054', sides=4)
    m.box('root', (0, h + 2.08, z), (1.5, .14, .46), STONE, bevel=.02)
    tiles(m, (0, 0, z), .9, .3, h + 3.16, .4, over=.16, rows=2, pitch=.26)
    m.tube('root', [(0, h + 3.5, z), (0, h + 4.2, z)], .03, '#3f474b', sides=5)
    m.tube('root', [(-.2, h + 3.98, z), (.2, h + 3.98, z)], .03, '#3f474b', sides=5)
    for s in (-1, 1):  # side windows and buttresses
        for zz in (-1.9, .2, 2.1):
            m.box('root', (s * (w / 2 + .02), 2.3, zz), (.07, 1.05, .42), '#ffd58a', bevel=0, flag=.5)
            m.box('root', (s * (w / 2 + .06), 1.72, zz), (.18, .1, .66), STONE, bevel=.012)
            for q in (-.24, 0, .24):
                m.box('root', (s * (w / 2 + .05), 2.3, zz + q), (.07, 1.1, .05), STONE, bevel=0)
        for zz in (-2.9, -.85, 1.15):
            m.box('root', (s * (w / 2 + .18), 1.35, zz), (.4, 2.5, .34), '#d8c8a8', bevel=.03, taper=.72, paint=fade('#a08a6c', '#d8c8a8', .2, 1.6))
    bricks(m, (w / 2 + .01, .7, 1.7), 90, ((0, 3), (1, 5), (2, 4), (3, 2)))
    ivy(m, (-w / 2, 0, d / 2 - .2), 2.6, -90)
    return m


def ivy(m, at, h, yaw, n=46):
    e = Ellip(at, 1, (0, yaw, 0))
    bm = bmesh.new()
    for i in range(n):
        y = h * grit(i, 1) ** 1.3
        x = (grit(i, 2) - .5) * (1.5 - y / h * 1.0)
        s = .11 + .07 * grit(i, 3)
        a = grit(i, 4) * 6.28
        vs = [e.m @ Vector((x + math.cos(a + k * 1.571) * s, y + math.sin(a + k * 1.571) * s, .06 + .05 * grit(i, k))) + e.c for k in range(4)]
        f = bm.faces.new([bm.verts.new(V(v)) for v in vs])
        f.normal_update()
        if f.normal.dot(V(e.m @ Vector((0, 0, 1)))) < 0:
            f.normal_flip()
    m.parts.append((bm, 'root', rgb('#5f7a42'), 0, 1.0, False, by_face(lambda p, nn, c: tuple(x * (.7 + .6 * grit(p.x, p.y, p.z)) for x in c)), None))


def portico():
    m = M('portico')
    w, d = 6.0, 2.0
    for i in range(10):
        for k in range(3):
            m.box('root', (-w / 2 + .3 + i * .6, .04, -d / 2 + .34 + k * .66), (.57, .14, .63), STONE2, bevel=.012, paint=lambda p, n, c, q=.88 + .24 * grit(i, k): tuple(x * q for x in c))
    sheet(m, (0, 1.4, -d / 2 + .1), (w, 2.7, .22), '#e3d5b6', fade('#a88f70', '#e3d5b6', .1, 1.4), cell=.4)
    for i in range(5):
        x = -w / 2 + .22 + i * (w - .44) / 4
        m.box('root', (x, .2, d / 2 - .2), (.36, .24, .36), STONE, bevel=.03)
        m.lathe('root', (x, .3, d / 2 - .2), [(.15, 0), (.12, .06), (.13, .6), (.11, 1.35), (.15, 1.42), (.19, 1.55)], STONE, sides=10)
        m.box('root', (x, 1.9, d / 2 - .2), (.42, .12, .42), STONE, bevel=.02)
        if i < 4:  # round arch made of wedge stones
            r = (w - .44) / 8
            for k in range(7):
                a = math.pi * (k + .5) / 7
                m.box('root', (x + r - math.cos(a) * r * .92, 1.96 + math.sin(a) * r * .8, d / 2 - .2), (.36, .2, .34), [STONE, '#c98b62'][k % 2], r3=(0, 0, 90 - math.degrees(a)), bevel=.01)
    m.box('root', (0, 2.72, d / 2 - .2), (w + .1, .22, .36), '#e3d5b6', bevel=.02)
    tiles(m, (0, 0, 0), w, d, 2.8, .62, over=.2, rows=4)
    m.box('root', (1.4, .34, -d / 2 + .5), (1.7, .1, .4), WOOD, bevel=.012)
    for s in (-1, 1):
        m.box('root', (1.4 + s * .7, .2, -d / 2 + .5), (.1, .24, .34), WOOD, bevel=0)
    for i in range(4):
        m.lathe('root', (-1.9 + i * .3, .11, -d / 2 + .5), [(.09, 0), (.12, .12), (.1, .24), (.07, .26)], ['#c4744a', '#dba24a', '#b0603c', '#c98a4a'][i], sides=9)
    ivy(m, (-2.2, 0, -d / 2 + .2), 2.3, 0, 30)
    return m


def alveare():
    """A stack of painted bee boxes with a straw cap."""
    m = M('alveare')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * .2, 0, sz * .17), (sx * .19, .3, sz * .16)], .032, WOOD, sides=5)
    for i, c in enumerate(('#dba24a', '#e9e0c8', '#7fa7a0')):
        m.box('root', (0, .4 + i * .2, 0), (.54 - .012 * i, .19, .48), c, bevel=.014, paint=streak(9, .08, 'y'))
        m.box('root', (0, .42 + i * .2, .25), (.16, .035, .03), WOOD, bevel=0)
    m.box('root', (0, .33, .27), (.32, .02, .05), DARKW, bevel=0)
    thatch(m, (0, 0, 0), .5, .44, .88, .34, .3, tiers=1, over=.13)
    return m


def cero():
    """Stone post with a candle under a little roof."""
    m = M('cero')
    m.box('root', (0, .08, 0), (.44, .2, .44), STONE2, bevel=.03)
    m.box('root', (0, .5, 0), (.24, .74, .24), STONE, bevel=.03, taper=.86)
    m.box('root', (0, .9, 0), (.4, .09, .4), STONE, bevel=.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.box('root', (sx * .15, 1.1, sz * .15), (.045, .34, .045), '#4b5054', bevel=0)
    m.lathe('root', (0, .94, 0), [(.065, 0), (.06, .17), (.03, .18)], '#f4ead6', sides=8)
    m.lathe('root', (0, 1.27, 0), [(.3, 0), (.18, .13), (.03, .26), (0, .3)], '#4b5054', sides=4, r3=(0, 45, 0), smooth=False)
    return m


def fiamma():
    m = M('fiamma')
    m.lathe('root', (0, 0, 0), [(.012, 0), (.04, .05), (.028, .1), (0, .17)], '#ffc65a', sides=7, flag=.5)
    return m


# ------------------------------------------------------------------ boatyard, valley, marsh of the herons
def cantiere():
    m = M('cantiere')
    w, d = 6.2, 4.4
    for i in range(11):
        m.box('root', (-w / 2 + .28 + i * .565, .03, 0), (.54, .12, d), [PALE, '#a98a64', '#9c7c58'][i % 3], bevel=0, paint=streak(5, .12, 'z'))
    for sx in (-1, -.34, .34, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * (w / 2 - .12), 0, sz * (d / 2 - .1)), (sx * (w / 2 - .12), 2.75, sz * (d / 2 - .1))], [.13, .11], WOOD, sides=8, paint=streak(6, .16))
            m.tube('root', [(sx * (w / 2 - .12), 2.0, sz * (d / 2 - .1)), (sx * (w / 2 - .12) + (.6 if sx < 0 else -.6), 2.68, sz * (d / 2 - .1))], .055, WOOD, sides=5)
    for sz in (-1, 1):
        m.box('root', (0, 2.78, sz * (d / 2 - .1)), (w + .5, .2, .2), WOOD, bevel=.02, paint=streak(6, .12, 'x'))
    for i in range(14):  # back wall of tarred boards
        m.box('root', (-w / 2 + .26 + i * .44, 1.38, -d / 2 + .1), (.42, 2.6 + .1 * grit(i), .06), ['#5b4a40', '#6b5648', '#4f4038'][i % 3], bevel=0)
    tiles(m, (0, 0, 0), w, d, 2.86, 1.45, '#a4583c', rows=7, pitch=.32)
    # a small boat on trestles, tools, timber
    for z in (-1.1, .9):
        for s in (-1, 1):
            m.tube('root', [(-1.4 + s * .42, .08, z), (-1.4 + s * .12, .72, z)], .045, PALE, sides=5)
        m.box('root', (-1.4, .74, z), (1.0, .1, .12), PALE, bevel=0)
    hull(m, (-1.4, .78, -.1), 1.5, .5, .42, ribs=False, col='#dba24a')
    m.box('root', (1.75, .78, -1.35), (2.3, .1, .72), PALE, bevel=.015, paint=streak(7, .12, 'x'))
    for s in (-1, 1):
        m.box('root', (1.75 + s * .95, .4, -1.35), (.12, .7, .6), WOOD, bevel=.012)
    for i, (x, c) in enumerate(((1.1, RED), (1.5, '#c0934a'), (2.05, TEAL), (2.45, '#6d6a68'))):
        m.box('root', (x, .89, -1.3 + .1 * (i % 2)), (.26, .12, .12), c, r3=(0, i * 25, 0), bevel=.02)
    for i in range(5):
        m.tube('root', [(1.0 + i * .34, 1.95, -d / 2 + .2), (1.0 + i * .34, 1.4 + .12 * (i % 2), -d / 2 + .2)], .025, PALE, sides=5)
        m.box('root', (1.0 + i * .34, 1.36 + .12 * (i % 2), -d / 2 + .2), (.16, .16, .03), '#8c9296', bevel=0)
    for i in range(7):
        m.box('root', (2.3 + .08 * (i % 2), .16 + .09 * (i // 2), .3 + .24 * (i % 2)), (.2, .075, 2.4), [PALE, '#c2a47e', '#d0b48c'][i % 3], r3=(0, 3 * (grit(i) - .5), 0), bevel=0)
    m.box('root', (0, 2.5, d / 2 + .08), (1.9, .44, .07), TEAL, bevel=.02)
    for i in range(5):
        m.box('root', (-.62 + i * .31, 2.5, d / 2 + .125), (.17, .05 + .16 * grit(i, 2), .02), OCHRE, bevel=0)
    return m


def hull(m, at, L, W, H, ribs=True, col='#b99a72', planks=5, open_side=False, dark=False):
    """Boat hull along z: planks lapped on ribs. L, W half length and half width."""
    def sec(t, v):  # t -1..1 along, v 0 keel..1 gunwale
        w = W * (1 - abs(t) ** 2.6) * (.42 + .58 * v ** .55) + .02
        return Vector((at[0] + w, at[1] + H * v + .34 * H * abs(t) ** 3, at[2] + t * L))
    m.tube('root', [(at[0], sec(t, 0).y - .04, at[2] + t * L) for t in (-1.02, -.6, 0, .6, 1.02)], .07, WOOD, sides=6)
    for s in (-1, 1):
        for k in range(planks):
            if open_side and s > 0 and k > planks // 2:
                continue
            v0, v1 = k / planks, (k + 1.12) / planks

            def b(bm, s=s, v0=v0, v1=v1):
                n = 11
                rs = []
                for i in range(n):
                    t = -1 + 2 * i / (n - 1)
                    p, q = sec(t, v0), sec(t, min(1.02, v1))
                    p.x += .035
                    row = []
                    for r, off in ((p, 0), (q, 0), (q, -.04), (p, -.04)):
                        x = r.x - at[0] + off
                        row.append(bm.verts.new(V((at[0] + s * x, r.y, r.z))))
                    rs.append(row)
                for a, c in zip(rs, rs[1:]):
                    for j in range(4):
                        bm.faces.new((a[j], a[(j + 1) % 4], c[(j + 1) % 4], c[j]))
                bm.faces.new(rs[0])
                bm.faces.new(rs[-1][::-1])
            q = .84 + .3 * grit(k, s, L)
            m.part('root', col, b, smooth=False, paint=lambda p, n, c, q=q: tuple(x * q * (1 + .1 * math.sin(p.z * 9 + p.y * 20)) for x in c))
    if ribs:
        for i in range(9):
            t = -.84 + i * .21
            for s in (-1, 1):
                pts = [sec(t, v) for v in (0, .12, .4, .75, 1.12)]
                m.tube('root', [(at[0] + s * max(0, p.x - at[0] - .07) if j else at[0], p.y + (.05 if j == 0 else 0), p.z) for j, p in enumerate(pts)], .045, '#6d5a49' if dark else PALE, sides=5)
    return sec


def scafo():
    """The boat Dora has been building for years."""
    m = M('scafo')
    for z in (-2.2, 0, 2.2):
        m.box('root', (0, .16, z), (2.3, .22, .26), WOOD, bevel=.02)
        for s in (-1, 1):
            m.tube('root', [(s * 1.3, 0, z), (s * .95, 1.15, z)], .06, PALE, sides=6)
    hull(m, (0, .4, 0), 2.95, 1.08, 1.25, col='#c79f6c', planks=7, open_side=True)
    for s in (-1, 1):
        m.tube('root', [(0, 1.7, s * 2.9), (0, 2.25, s * 3.05)], [.08, .05], WOOD, sides=6)
    m.lathe('root', (1.25, 0, 1.2), [(.2, 0), (.22, .3), (.2, .32), (.17, .3)], '#3f474b', sides=10)
    m.tube('root', [(1.25, .25, 1.2), (1.36, .7, 1.15)], .02, PALE, sides=5)
    return m


def capanno():
    m = M('capanno')
    w, d = 2.3, 2.3
    m.box('root', (0, .1, 0), (w + .3, .14, d + .3), WOOD, bevel=.02, paint=streak(6, .14, 'x'))
    for s in (-1, 1):  # walls of upright reeds, with a slot to look through
        for i in range(17):
            u = -w / 2 + i * w / 16
            for x, z, front in ((u, s * d / 2, s > 0), (s * w / 2, u, False)):
                gap = front and abs(u) < .42
                if gap:
                    continue
                a, b = .12, 1.9 + .08 * grit(i, s)
                cut = [(a, 1.18), (1.42, b)] if (not front or abs(u) > .42) and s * 1 and abs(u) < .8 else [(a, b)]
                for y0, y1 in cut:
                    m.tube('root', [(x, y0, z), (x + .02 * (grit(i, 4) - .5), y1, z)], .066, ['#c9b05e', '#b79a52', '#d6c077', '#a88d50'][int(grit(i, s, x) * 4)], sides=4, smooth=False)
    for y in (.5, 1.15, 1.8):
        for s in (-1, 1):
            m.box('root', (s * (w / 2 + .05), y, 0), (.05, .07, d + .1), WOOD, bevel=0)
            m.box('root', (0 if s < 0 else (-.82), y, s * (d / 2 + .05)), (w + .1 if s < 0 else .62, .07, .05), WOOD, bevel=0)
        m.box('root', (.82, y, d / 2 + .05), (.62, .07, .05), WOOD, bevel=0)
    m.box('root', (0, 1.0, 0), (w - .2, 1.7, d - .25), '#4a4030', bevel=0)
    thatch(m, (0, 0, 0), w, d, 1.86, 1.35, .3, tiers=2, over=.34)
    m.box('root', (1.05, .3, d / 2 + .45), (.7, .07, .32), PALE, bevel=.01)
    for s in (-1, 1):
        m.tube('root', [(1.05 + s * .26, 0, d / 2 + .45), (1.05 + s * .24, .28, d / 2 + .45)], .035, WOOD, sides=5)
    return m


def casonevalle():
    def x(m, w, d):
        net(m, (-w / 2 - .32, 2.0, .1), 1.5, 1.4, 90)
        nassa(m, (1.35, .24, d / 2 + .5), 20)
        nassa(m, (1.5, .55, d / 2 + .42), -14)
    return casone('casonevalle', 3.6, 3.0, '#cfd6c4', OCHRE, roof='#b89a5e', extra=x, h=2.9, boxes=False)


def nassa(m, at, yaw):
    """Wicker eel trap."""
    e = Ellip(at, 1, (0, yaw, 0))
    P = lambda x, y, z: tuple(e.m @ Vector((x, y, z)) + e.c)  # noqa: E731
    for i in range(9):
        a = math.tau * i / 9
        m.tube('root', [P(math.sin(a) * r, math.cos(a) * r, z) for r, z in ((.2, -.45), (.17, -.2), (.15, .1), (.05, .42))], .014, '#a8854e', sides=3, smooth=False)
    for r, z in ((.2, -.45), (.175, -.2), (.155, .08), (.09, .32)):
        m.tube('root', [P(math.sin(math.tau * i / 10) * r, math.cos(math.tau * i / 10) * r, z) for i in range(11)], .018, '#8a6a3c', sides=4)


def bilancia():
    """Lift net frame at the end of the walkway; the net itself is a separate model."""
    m = M('bilancia')
    for s in (-1, 1):
        m.tube('root', [(s * .75, -2.6, 0), (s * .12, 3.7, .5)], [.11, .08], WOOD, sides=8, paint=fade('#3f3a34', '#8a6547', -.6, .6))
    m.tube('root', [(0, 3.6, .5), (0, 3.9, 3.2)], [.09, .05], WOOD, sides=7)
    m.tube('root', [(0, 3.7, .5), (0, 1.0, -1.1)], .022, '#d2c4a0', sides=4)
    m.box('root', (0, .85, -1.1), (.7, .9, .12), WOOD, bevel=.02)
    m.tube('root', [(-.5, 1.1, -1.1), (.5, 1.1, -1.1)], .1, PALE, sides=9)
    for i in range(4):
        a = math.tau * i / 4
        m.tube('root', [(.5, 1.1, -1.1), (.5, 1.1 + math.sin(a) * .34, -1.1 + math.cos(a) * .34)], .024, RED, sides=5)
    return m


def retona():
    """Square net hanging from four bent arms; origin at the hanging point."""
    m = M('retona')
    c = [(-1.35, -1.55, -1.35), (1.35, -1.55, -1.35), (1.35, -1.55, 1.35), (-1.35, -1.55, 1.35)]
    for x, y, z in c:
        m.tube('root', [(0, 0, 0), (x * .6, -.35, z * .6), (x, y, z)], [.035, .03, .02], PALE, sides=5)
    g = 7
    S = lambda i, k: (-1.35 + 2.7 * i / g, -1.6 - .5 * math.sin(math.pi * i / g) * math.sin(math.pi * k / g), -1.35 + 2.7 * k / g)  # noqa: E731
    for i in range(g + 1):
        for q in (0, 1):
            m.tube('root', [S(i, k) if q else S(k, i) for k in range(g + 1)], .013 if 0 < i < g else .024, '#d2c4a0', sides=3, smooth=False)
    return m


# ------------------------------------------------------------------ the drowned village
def algae(m, y1, r, n=26, col='#5a6b3e'):
    for i in range(n):
        a = i * 2.4
        rr = r * (.9 + .25 * grit(i, 3))
        m.egg('root', (math.sin(a) * rr, .1 + y1 * grit(i, 1), math.cos(a) * rr), (.13, .08, .13), [col, '#73854a', '#46553a'][i % 3], seg=5, rings=3, smooth=False)


def torre():
    m = M('torre')
    w, H = 3.0, 7.4
    blocks(m, (0, 0, 0), (w + .4, .7, w + .4), '#9a927f', course=.35, length=.8, seed=2, green=3)
    blocks(m, (0, .6, 0), (w, H - 2.2, w), '#c08a68', course=.36, length=.66, seed=4, green=2.2)
    m.box('root', (0, 5.86, 0), (w + .3, .2, w + .3), STONE, bevel=.03)
    # belfry: four corner piers, arches, no bell
    for sx in (-1, 1):
        for sz in (-1, 1):
            blocks(m, (sx * (w / 2 - .32), 5.95, sz * (w / 2 - .32)), (.66, 1.75, .66), '#c08a68', course=.29, length=.4, seed=sx * 3 + sz)
    for a in range(4):
        for k in range(5):
            q = math.pi * (k + .5) / 5
            u, y = -math.cos(q) * .78, 7.25 + math.sin(q) * .62
            e = Ellip((0, 0, 0), 1, (0, a * 90, 0))
            m.box('root', tuple(e.m @ Vector((u, y, w / 2 - .3))), (.42, .26, .5), STONE, r3=(0, a * 90, 90 - math.degrees(q)) if a % 2 == 0 else (0, a * 90, 90 - math.degrees(q)), bevel=.012)
    m.box('root', (0, 8.0, 0), (w + .3, .3, w + .3), STONE, bevel=.03)
    m.tube('root', [(-1.1, 7.5, 0), (1.1, 7.5, 0)], .1, WOOD, sides=7)
    # what is left of the spire
    for r, (hw, y, sk) in enumerate(((1.35, 8.15, 0), (1.12, 8.55, .1), (.9, 8.95, .25), (.68, 9.35, .45))):
        blocks(m, (0, y, 0), (hw * 2, .4, hw * 2), '#a4583c', course=.2, length=.36, seed=r + 11, skip=sk)
    m.box('root', (0, 1.5, w / 2 + .02), (1.0, 1.9, .1), '#2f3b36', bevel=0)
    for s in (-1, 1):
        m.box('root', (s * .6, 1.5, w / 2 + .06), (.24, 2.0, .26), STONE, bevel=.03, paint=fade('#6d7a55', STONE, .4, 2.4))
    m.box('root', (0, 2.6, w / 2 + .06), (1.5, .26, .3), STONE, bevel=.03)
    for y, s in ((4.2, 0), (3.6, 1), (4.6, 2), (3.9, 3)):
        e = Ellip((0, 0, 0), 1, (0, s * 90, 0))
        m.box('root', tuple(e.m @ Vector((.2, y, w / 2 + .01))), (.22, .8, .08), '#2f3b36', r3=(0, s * 90, 0), bevel=0)
    algae(m, 1.7, 1.75, 40)
    return m


def rovina(name, w, d, h, seed, door_x=0.0):
    m = M(name)
    fl = 0
    for i in range(int(w / .7)):
        for k in range(int(d / .7)):
            if grit(i, k, seed) > .2:
                m.box('root', (-w / 2 + .5 + i * .7, .02, -d / 2 + .5 + k * .7), (.64, .1, .64), '#8f8a78', r3=(0, 4 * (grit(i, k) - .5), 0), bevel=.012, paint=lambda p, n, c, q=.8 + .3 * grit(k, i, seed): tuple(x * q for x in c))
    T = .34
    front = ((door_x - .55, door_x + .55, -1, 1.75), (door_x + 1.0, door_x + 1.6, .8, 1.6))
    walls = (((0, fl, d / 2 - T / 2), (w, h, T), 0, front), ((0, fl, -d / 2 + T / 2), (w, h * 1.1, T), 0, ((-.9, -.3, .8, 1.6),)), ((w / 2 - T / 2, fl, 0), (d, h * .95, T), 90, ((-.3, .3, .8, 1.6),)), ((-w / 2 + T / 2, fl, 0), (d, h * 1.05, T), 90, ()))
    for i, (at, size, yaw, op) in enumerate(walls):
        blocks(m, at, size, ['#c9b492', '#b98a68'][(i + seed) % 2], course=.3, length=.56, yaw=yaw, seed=seed + i, green=1.5, faces='f', ragged=.62, openings=op, out=.05)
        # blocks lays only the front row: give the wall its thickness
    for s in (-1, 1):
        m.box('root', (door_x + s * .62, .85, d / 2 - T / 2), (.18, 1.8, .42), STONE, bevel=.025, paint=fade('#66734f', STONE, .5, 1.9))
    m.box('root', (door_x, 1.82, d / 2 - T / 2), (1.5, .2, .44), STONE, bevel=.03, r3=(0, 0, 3 if seed % 2 else -2))
    m.box('root', (door_x, .1, d / 2 + .1), (1.2, .14, .5), STONE, bevel=.03)
    for i in range(12):  # fallen stones
        a = i * 2.4 + seed
        r = .5 + .5 * grit(i, seed)
        m.box('root', (math.sin(a) * w * .5 * r, .13, math.cos(a) * d * .5 * r), (.36, .22, .26), '#b8a88a', r3=(12 * grit(i), 57 * a, 18 * grit(i, 2)), bevel=.03, paint=fade('#5f6d49', '#a89a7e', 0, .5))
    m.tube('root', [(-w * .3, h * .9, -d / 2 + .2), (w * .22, .2, d * .2)], [.1, .08], '#6d5a49', sides=6, paint=streak(6, .18, 'x'))
    algae(m, .3, w * .42, 22)
    return m


def fonte():
    m = M('fonte')
    m.lathe('root', (0, 0, 0), [(1.0, -.1), (1.02, .14), (.9, .18), (.86, .5), (.94, .58), (.94, .68), (.74, .68), (.72, .3), (0, .3)], '#cabd9f', sides=8, smooth=False, paint=fade('#66734f', '#cabd9f', .1, .8))
    m.lathe('root', (0, .3, 0), [(.22, 0), (.15, .12), (.12, .8), (.2, .95), (.46, 1.08), (.5, 1.18), (.4, 1.18), (.1, 1.12), (.08, 1.4), (.13, 1.5), (.05, 1.6), (0, 1.62)], '#cabd9f', sides=12, paint=fade('#7a8560', '#d8ccb0', .3, 1.5))
    for x, z, a in ring(4, .5):
        m.egg('root', (x, 1.45, z), (.09, .1, .1), '#b8a88a', seg=7, rings=5)
    algae(m, .5, .92, 20)
    return m


def burcio():
    """Wreck of a cargo barge, half eaten by the mud."""
    m = M('burcio')
    # built along z, then the game turns it: x is the long side here
    sub = M('tmp')
    hull(sub, (0, .15, 0), 3.5, 1.15, 1.15, col='#7d6a58', planks=6, open_side=True, dark=True)
    for z in (-2.6, -2.1, -1.6):
        sub.box('root', (0, 1.28, z), (1.5, .07, .44), '#8a7660', r3=(0, 3, 4), bevel=0)
    sub.box('root', (0, .95, 2.9), (.06, .5, .9), '#e8dcc0', bevel=.01)
    for i in range(16):
        a = grit(i, 2) * 6 - 3
        sub.egg('root', ((1 if i % 2 else -1) * (.7 + .4 * grit(i)), .2 + .4 * grit(i, 5), a), (.13, .08, .15), ['#6d8a4e', '#4f6b3f', '#e4ddcf'][i % 3], seg=5, rings=3, smooth=False)
    sub.tube('root', [(0, .3, .4), (.3, 3.1, .7)], [.12, .07], '#6d5a49', sides=8)
    sub.tube('root', [(-.7, 2.3, .5), (1.2, 2.55, .75)], .05, '#6d5a49', sides=5)
    for p in sub.parts:
        bmesh.ops.rotate(p[0], verts=p[0].verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Z'))
        q = p[6]
        if q and not getattr(q, 'by_face', False):
            q = (lambda f: lambda a, n, c: f(Vector((a.z, a.y, a.x)), n, c))(q)
        m.parts.append(p[:6] + (q,) + p[7:])
    return m


# ------------------------------------------------------------------ dam, landing stages, marks
def diga():
    """Three metres of the stone dam: boulders on both slopes, worn slabs on top. y 0 = top of the bank."""
    m = M('diga')
    for i in range(3):
        for z in (-.5, .5):
            m.box('root', (-1 + i, .02 + .03 * grit(i, z), z), (.96, .2, .94), STONE, r3=(0, 2 * (grit(i, z, 2) - .5), 0), bevel=.03, paint=lambda p, n, c, q=.84 + .26 * grit(i, z, 3): tuple(x * q for x in c))
    for s in (-1, 1):
        for r, (z, y, k) in enumerate(((1.35, -.3, 4), (1.9, -1.0, 4), (2.5, -1.75, 3))):
            for i in range(k):
                x = -1.5 + (i + .5) * 3 / k
                q = grit(i, r, s)
                m.egg('root', (x, y + .1 * q, s * (z + .16 * q)), (.46 + .1 * q, .36, .42), ['#a39d8e', '#8f8b7e', '#b5ad9a'][int(q * 3) % 3], r3=(20 * q, 90 * q, 15), seg=6, rings=4, smooth=False, paint=fade('#5f6d49', '#aaa392', -1.6, -.2))
    return m


def porta():
    """Lock in the dam: two piers and a pair of open gates."""
    m = M('porta')
    for s in (-1, 1):
        blocks(m, (s * 2.95, -2.6, 0), (1.3, 5.2, 3.6), STONE, course=.42, length=.8, seed=5 + s, green=.2)
        m.box('root', (s * 2.95, 2.68, 0), (1.6, .2, 3.9), STONE2, bevel=.04)
        m.lathe('root', (s * 2.95, 2.78, -1.2), [(.2, 0), (.2, .5), (.26, .55), (.24, .7), (.1, .8), (0, .8)], RED if s < 0 else '#3f7a4e', sides=10)
        m.lathe('root', (s * 2.95, 3.5, -1.2), [(.14, 0), (.16, .12), (0, .24)], '#ffd58a', sides=8, flag=.5)
        for i in range(5):  # gate leaf folded against the pier
            m.box('root', (s * 2.12, -.35, -1.3 + i * .44), (.16, 3.6, .42), '#6e5138', bevel=.01, paint=fade('#4d5a3c', '#8a6547', -.6, .7))
        for y in (-1.4, .2, 1.2):
            m.box('root', (s * 2.02, y, -.42), (.08, .18, 2.2), DARKW, bevel=0)
        m.tube('root', [(s * 2.12, 1.5, -1.3), (s * 2.7, 2.95, .9)], .07, PALE, sides=6)
    return m


def approdo():
    """Mail-boat stop: post, ochre pennant, letter box."""
    m = M('approdo')
    m.tube('root', [(0, -2.2, 0), (0, 2.7, 0)], [.1, .07], PALE, sides=8, paint=lambda p, n, c: rgb(TEAL) if p.y > .4 and math.floor(p.y * 2.6 + math.atan2(p.x, p.z) / math.tau * 1) % 2 else c)
    m.egg('root', (0, 2.76, 0), (.1, .1, .1), OCHRE, seg=9, rings=6)
    for i in range(4):
        a, b = i / 4, (i + 1) / 4
        f = lambda t: .32 * (1 - t)  # noqa: E731
        m.plate('root', [(a * 1.05, -f(a)), (b * 1.05, -f(b)), (b * 1.05, f(b) + .002), (a * 1.05, f(a))], .02, OCHRE if i % 2 == 0 else SALT, at=(.06, 2.28, 0), flag=.75)
    m.box('root', (0, 1.22, .17), (.32, .38, .22), RED, bevel=.04)
    m.box('root', (0, 1.3, .285), (.2, .03, .015), DARKW, bevel=0)
    return m


def tacca():
    """Old stone gauge with a carved notch."""
    m = M('tacca')
    m.box('root', (0, .35, 0), (.62, 1.9, .42), STONE, bevel=.05, taper=.8, paint=fade('#69764f', '#d8ccb0', -.2, 1.1))
    m.box('root', (0, .95, .2), (.34, .05, .04), OCHRE, bevel=0)
    for i in range(3):
        m.box('root', (-.08 + i * .08, .72 - i * .13, .205), (.3 - .06 * i, .025, .03), '#6e6452', bevel=0)
    m.box('root', (0, 1.38, 0), (.6, .16, .46), STONE2, bevel=.04)
    return m


def campanone():
    """The great bell. Origin at the hanging point."""
    m = M('campanone')
    prof = [(.62, -1.2), (.66, -1.16), (.6, -1.05), (.5, -.82), (.43, -.55), (.39, -.3), (.3, -.16), (.12, -.1), (0, -.09)]
    m.lathe('root', (0, 0, 0), prof, '#a9793a', sides=24, paint=lambda p, n, c: tuple(x * (1 + .1 * math.sin(math.atan2(p.x, p.z) * 5 + p.y * 7)) for x in mix(rgb('#5f8f80'), c, .45 + .5 * grit(round(p.x * 6), round(p.y * 6), round(p.z * 6)))))
    m.lathe('root', (0, 0, 0), [(.6, -1.19), (.5, -.95), (.36, -.4), (0, -.2)], '#4a3a26', sides=16, cap=False)
    for y, r in ((-.98, .575), (-.42, .425), (-.34, .412)):
        m.lathe('root', (0, y, 0), [(r, -.018), (r + .025, 0), (r, .018)], '#d2a050', sides=24, cap=False)
    for x, z, a in ring(8, .475):
        m.box('root', (x, -.7, z), (.1, .13, .03), '#d2a050', r3=(-12, a, 0), bevel=.01)
    for a in range(3):
        m.tube('root', [(math.sin(a * 2.09) * .12, -.12, math.cos(a * 2.09) * .12), (math.sin(a * 2.09) * .1, 0, math.cos(a * 2.09) * .1), (0, .03, 0)], .035, '#a9793a', sides=5)
    m.tube('root', [(0, -.3, 0), (0, -1.16, .02)], .03, '#4a4a46', sides=6)
    m.egg('root', (0, -1.2, .02), (.09, .1, .09), '#4a4a46', seg=8, rings=6)
    return m


def barilotti():
    """Four floats lashed round the bell."""
    m = M('barilotti')
    for x, z, a in ring(4, .86, .785):
        barrel(m, (x, -.42, z), .27, .74)
        m.tube('root', [(x * .5, .02, z * .5), (x, .36, z)], .022, '#d2c4a0', sides=4)
    n = 16
    m.tube('root', [(math.sin(math.tau * i / n) * 1.13, -.05, math.cos(math.tau * i / n) * 1.13) for i in range(n + 1)], .03, '#d2c4a0', sides=5)
    return m


def barrel(m, at, r=.3, h=.8, col=WOOD):
    m.lathe('root', at, [(r * .8, 0), (r * .96, h * .25), (r, h * .5), (r * .96, h * .75), (r * .8, h), (r * .72, h), (r * .7, h - .04), (0, h - .04)], col, sides=12, paint=lambda p, n, c: tuple(x * (.86 + .28 * grit(round(math.atan2(p.x - at[0], p.z - at[2]) * 1.91), at[0])) for x in c))
    for t in (.16, .84):
        q = r * (.8 + .16 * min(t, 1 - t) / .25) + .012
        m.lathe('root', (at[0], at[1] + h * t, at[2]), [(q, -.03), (q + .012, 0), (q, .03)], '#4b5054', sides=12, cap=False)


def castello():
    """Frame for the bell where there is no tower. The bell hangs at 2.75."""
    m = M('castello')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * 1.05, -.1, sz * .75), (sx * .92, 2.85, sz * .12)], [.12, .1], WOOD, sides=8, paint=streak(7, .15))
            m.box('root', (sx * 1.05, .06, sz * .75), (.36, .2, .36), STONE2, bevel=.03)
        m.box('root', (sx * 1.0, .9, 0), (.1, .12, 1.1), WOOD, bevel=.012)
    m.box('root', (0, 2.88, 0), (2.5, .22, .24), WOOD, bevel=.03, paint=streak(6, .14, 'x'))
    thatch(m, (0, 0, 0), 2.3, .9, 3.0, .95, .55, tiers=2, over=.26)
    return m


def vela():
    """Patched lug sail and mast, stepped in the player's boat."""
    m = M('vela')
    m.tube('root', [(0, .1, .35), (0, 2.75, .35)], [.045, .03], PALE, sides=7)
    m.tube('root', [(0, 2.62, .95), (0, 2.2, -.75)], .025, PALE, sides=5)
    m.tube('root', [(0, .72, .45), (0, .72, -.95)], .025, PALE, sides=5)
    cols = ['#e9dcbc', '#c9573a', '#e9dcbc', '#dba24a', '#e0d2ae']
    n = 5
    bm = bmesh.new()
    for i in range(n):
        for k in range(6):
            def P(u, v):  # noqa: E306
                z0, z1 = .42 + .5 * v, -.92 + .2 * v
                z = z0 + (z1 - z0) * u
                return V((.24 * math.sin(u * 3.14) * math.sin((.15 + v * .75) * 3.14), .74 + v * (1.88 - .42 * u), z))
            q = [(i / n, k / 6), ((i + 1) / n, k / 6), ((i + 1) / n, (k + 1) / 6), (i / n, (k + 1) / 6)]
            bm.faces.new([bm.verts.new(P(*x)) for x in q])
    fs = list(bm.faces)
    bm.normal_update()
    for f in fs:  # two skins: the boat is drawn one-sided
        bm.faces.new([bm.verts.new(v.co - f.normal * .012) for v in reversed(f.verts)])
    m.parts.append((bm, 'root', rgb(cols[0]), 0, 1.0, False, by_face(lambda p, nn, c: rgb(cols[int(grit(round(p.y * 1.9), round(p.z * 1.6)) * 5) % 5])), None))
    return m


# ------------------------------------------------------------------ things that belong to the errands
def paratoia():
    m = M('paratoia')
    for s in (-1, 1):
        m.box('root', (s * .42, .32, 0), (.12, 1.0, .16), WOOD, bevel=.015)
    m.box('root', (0, .84, 0), (1.0, .12, .2), WOOD, bevel=.015)
    m.box('root', (0, .3, 0), (.72, .62, .06), OCHRE, bevel=.01, paint=streak(7, .14, 'x'))
    m.tube('root', [(0, .6, 0), (0, 1.12, 0)], .03, '#4b5054', sides=6)
    m.tube('root', [(-.16, 1.12, 0), (.16, 1.12, 0)], .03, RED, sides=6)
    return m


def sfiato():
    m = M('sfiato')
    m.lathe('root', (0, 0, 0), [(.3, -.05), (.3, .1), (.2, .16), (.18, .8), (.24, .86), (.24, .96), (.13, .96), (.12, .7)], BRICK, sides=10, smooth=False, paint=stone(5, 9))
    m.lathe('root', (0, 1.06, 0), [(.32, 0), (.1, .16), (0, .2)], '#4b5054', sides=10)
    for x, z, a in ring(3, .2):
        m.tube('root', [(x, .94, z), (x, 1.08, z)], .018, '#4b5054', sides=4)
    return m


def stivale():
    m = M('stivale')
    m.lathe('root', (0, 0, 0), [(.1, .06), (.105, .3), (.125, .52), (.135, .54), (.11, .54), (.09, .3)], '#dba24a', r3=(14, 0, -18), sides=11)
    m.egg('root', (.02, .07, .12), (.1, .08, .2), '#dba24a', seg=9, rings=6)
    m.box('root', (.02, .015, .09), (.2, .05, .4), '#7a5a2c', bevel=.02)
    return m


def ancora():
    m = M('ancora')
    m.tube('root', [(-.1, .05, -.1), (.2, .85, .1)], .045, '#5f5a56', sides=7)
    m.tube('root', [(-.08, .8, .2), (.42, .68, 0)], .035, '#5f5a56', sides=6)
    m.tube('root', [(-.5, .32, .02), (-.32, .06, -.06), (-.08, .02, -.1), (.18, -.02, -.12), (.42, .14, -.14)], .045, '#6d5a4c', sides=7)
    for x, y in ((-.52, .34), (.44, .16)):
        m.lathe('root', (x, y, 0 if x < 0 else -.14), [(.09, -.02), (0, .16)], '#6d5a4c', r3=(0, 0, 25 if x < 0 else -35), sides=4)
    m.lathe('root', (.22, .92, .11), [(.07, -.015), (.095, 0), (.07, .015)], '#5f5a56', r3=(80, 0, 0), sides=10, cap=False)
    return m


def marionetta():
    m = M('marionetta')
    m.egg('root', (0, .3, 0), (.1, .16, .08), '#7a5c86', r3=(-30, 0, 20), seg=9, rings=7)
    m.egg('root', (.09, .5, -.02), (.08, .095, .08), '#e2b492', seg=9, rings=7)
    m.lathe('root', (.11, .56, -.03), [(.1, 0), (.02, .16), (0, .2)], RED, r3=(0, 0, -24), sides=9)
    for a, b in (((-.05, .36, .04), (-.22, .2, .16)), ((.08, .36, .05), (.26, .24, .14)), ((-.06, .18, .03), (-.12, .03, .22)), ((.03, .18, .04), (.1, .03, .24))):
        m.tube('root', [a, b], .028, '#c98d66', sides=6)
    m.box('root', (-.3, .06, -.1), (.36, .03, .04), PALE, r3=(0, 30, 0), bevel=0)
    m.box('root', (-.3, .07, -.1), (.04, .03, .26), PALE, r3=(0, 30, 0), bevel=0)
    return m


def grammofono():
    m = M('grammofono')
    m.box('root', (0, .16, 0), (.5, .26, .5), '#7a4a34', bevel=.03, r3=(0, 0, 7))
    m.lathe('root', (0, .31, 0), [(.21, 0), (.21, .02), (0, .025)], '#2a2320', sides=16, r3=(0, 0, 7))
    m.tube('root', [(-.18, .34, -.16), (-.26, .6, -.2), (-.1, .74, -.08)], [.03, .04, .06], '#c0934a', sides=8)
    m.lathe('root', (-.1, .74, -.08), [(.05, 0), (.1, .16), (.2, .32), (.4, .44), (.42, .45), (.38, .43), (.16, .26), (.05, .12)], '#c0934a', r3=(58, 28, 0), sides=12, smooth=False)
    return m


def strappo():
    """A torn stretch of net hung on the rail."""
    m = M('strappo')
    for s in (-1, 1):
        m.tube('root', [(s * .55, -.1, 0), (s * .55, .95, 0)], .04, WOOD, sides=6)
    m.tube('root', [(-.6, .9, 0), (.6, .9, 0)], .03, PALE, sides=5)
    for i in range(7):
        x = -.48 + i * .16
        L = .8 if abs(i - 3) > 1 else .26 + .1 * (i % 2)
        for s in (-1, 1):
            m.tube('root', [(x, .9, 0), (x + s * .16 * L, .9 - L * .5, .03), (x, .9 - L, 0)], .011, '#d2c4a0', sides=3, flag=.75, smooth=False)
    m.egg('root', (-.4, .92, .02), (.06, .06, .06), RED, seg=7, rings=5)
    m.egg('root', (.4, .92, .02), (.06, .06, .06), OCHRE, seg=7, rings=5)
    return m


def fiorsale():
    m = M('fiorsale')
    for i in range(9):
        a, r = i * 2.4, .07 * math.sqrt(i) * 1.6
        s = .1 + .06 * grit(i)
        m.lathe('root', (math.sin(a) * r, -.01, math.cos(a) * r), [(s, 0), (s * .8, s * .5), (0, s * 1.1)], '#fff4ee' if i % 3 else '#f3cfc8', sides=5, smooth=False, r3=(0, 40 * i, 0))
    return m


# ------------------------------------------------------------------ lived-in lawns
def barili():
    m = M('barili')
    barrel(m, (0, 0, 0), .31, .82)
    barrel(m, (.66, 0, .16), .27, .7, '#7d6a4e')
    m.box('root', (.02, .84, .02), (.4, .05, .4), PALE, bevel=.01, r3=(0, 20, 0))
    for i in range(5):
        m.egg('root', (.02 + .1 * math.sin(i * 1.3), .91, .02 + .1 * math.cos(i * 1.3)), (.06, .06, .06), ['#c9674a', '#dba24a'][i % 2], seg=6, rings=4)
    crate(m, (-.62, 0, .3), 14)
    return m


def crate(m, at, yaw, s=.56, fill=None):
    e = Ellip(at, 1, (0, yaw, 0))
    P = lambda x, y, z: tuple(e.m @ Vector((x, y, z)) + e.c)  # noqa: E731
    for i in range(3):
        y = .08 + i * .15
        for a in (-1, 1):
            m.box('root', P(0, y, a * s / 2), (s, .11, .03), [PALE, '#c2a47e', '#a98a64'][i], r3=(0, yaw, 0), bevel=0)
            m.box('root', P(a * s / 2, y, 0), (.03, .11, s), [PALE, '#c2a47e', '#a98a64'][i], r3=(0, yaw, 0), bevel=0)
    for a in (-1, 1):
        for b in (-1, 1):
            m.box('root', P(a * (s / 2 - .035), .23, b * (s / 2 - .035)), (.05, .46, .05), WOOD, r3=(0, yaw, 0), bevel=0)
    m.box('root', P(0, .3, 0), (s - .04, .06, s - .04), fill or '#5b4231', r3=(0, yaw, 0), bevel=0)


def casse():
    m = M('casse')
    crate(m, (0, 0, 0), 8, fill='#9fb0a8')
    crate(m, (.08, .47, .02), -10, .5, '#8fa36a')
    crate(m, (.68, 0, .12), 30, .52, '#c98a4a')
    for i in range(6):
        m.egg('root', (.08 + .13 * math.sin(i * 1.05), .85, .02 + .13 * math.cos(i * 1.05)), (.08, .07, .08), ['#8fae58', '#6d8a4e'][i % 2], seg=6, rings=4, smooth=False)
        m.egg('root', (.68 + .11 * math.sin(i * 1.05), .36, .12 + .11 * math.cos(i * 1.05)), (.07, .06, .07), '#d8a05a', seg=6, rings=4)
    return m


def nasse():
    m = M('nasse')
    nassa(m, (0, .2, 0), 10)
    nassa(m, (.42, .2, .06), -8)
    nassa(m, (.2, .5, .03), 25)
    m.tube('root', [(-.3, .03, .5), (-.1, .05, .62), (.15, .03, .52), (.05, .06, .44), (-.2, .05, .5)], .03, '#d2c4a0', sides=5)
    return m


def panni():
    """Washing on a line."""
    m = M('panni')
    for s in (-1, 1):
        m.tube('root', [(s * 1.7, -.1, 0), (s * 1.62, 1.95, 0)], [.06, .045], PALE, sides=7)
        m.tube('root', [(s * 1.62 - .22, 1.86, 0), (s * 1.62 + .22, 1.86, 0)], .03, PALE, sides=5)
    L = lambda x: 1.84 - .16 * (1 - (x / 1.62) ** 2)  # noqa: E731
    m.tube('root', [(x, L(x), 0) for x in (-1.62, -.8, 0, .8, 1.62)], .012, '#ead9ae', sides=4)
    for i, (x, w, h, c, c2) in enumerate(((-1.2, .5, .8, '#f4ead6', '#c9573a'), (-.55, .62, .62, '#dba24a', '#dba24a'), (.12, .5, .95, '#8fb0ac', '#f4ead6'), (.78, .5, .6, '#c9573a', '#f4ead6'), (1.25, .28, .4, '#f4ead6', '#f4ead6'))):
        a, b = rgb(c), rgb(c2)

        def cloth(bm, x=x, w=w, h=h):
            rows = [[bm.verts.new(V((x + (u / 4 - .5) * w * (1 - .06 * v), L(x + (u / 4 - .5) * w) - h * v / 3, .05 * math.sin(u * 1.9 + x * 5) * v / 3))) for u in range(5)] for v in range(4)]
            for p, q in zip(rows, rows[1:]):
                for k in range(4):
                    bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
            bothsides(bm)
        bm = bmesh.new()
        cloth(bm)
        bm.normal_update()
        m.parts.append((bm, 'root', a, 0, .75, True, lambda p, n, cc, a=a, b=b, x=x: b if math.floor(p.y * 6) % 3 == 0 else a, None))
    m.lathe('root', (.5, 0, .5), [(.2, 0), (.28, .26), (.3, .28), (.26, .26), (.2, .1), (0, .1)], '#b08a50', sides=12, paint=streak(18, .2))
    return m


def bothsides(bm):
    fs = [tuple(f.verts) for f in bm.faces]
    dup = {v: bm.verts.new(v.co) for v in bm.verts[:]}
    for f in fs:
        bm.faces.new([dup[v] for v in reversed(f)])


def lampione():
    m = M('lampione')
    m.box('root', (0, .06, 0), (.42, .2, .42), STONE2, bevel=.03)
    m.tube('root', [(0, .1, 0), (0, 2.35, 0)], [.075, .055], WOOD, sides=8, paint=streak(6, .15))
    m.tube('root', [(0, 2.2, 0), (.2, 2.42, 0), (.5, 2.42, 0)], [.045, .035, .025], '#3f474b', sides=6)
    m.tube('root', [(0, 1.8, 0), (.32, 2.4, 0)], .02, '#3f474b', sides=5)
    m.lathe('root', (.46, 1.98, 0), [(.07, 0), (.12, .06), (.13, .28), (.09, .34)], '#ffd58a', sides=6, flag=.5, smooth=False)
    m.lathe('root', (.46, 2.3, 0), [(.19, 0), (.08, .12), (.02, .16)], '#3f474b', sides=6, smooth=False)
    for x, z, a in ring(6, .13):
        m.tube('root', [(.46 + x, 2.0, z), (.46 + x, 2.32, z)], .012, '#3f474b', sides=4)
    return m


def cespuglio():
    m = M('cespuglio')
    crown(m, (0, .3, 0), (.55, .42, .5), ['#5d7a42', '#86a052', '#b0b862'], n=70, size=.17, inner='#4f6638', seed=2, long=1.2)
    crown(m, (.5, .2, .16), (.34, .28, .32), ['#5d7a42', '#86a052', '#a8b45c'], n=38, size=.15, inner='#4f6638', seed=5, long=1.2)
    for i in range(12):
        a = i * 2.4
        m.egg('root', (math.sin(a) * .42, .42 + .22 * grit(i), math.cos(a) * .4), (.05, .05, .05), ['#e8a0a8', '#f4ead6'][i % 2], seg=5, rings=3, flag=.75, smooth=False)
    return m


def cipresso():
    m = M('cipresso')
    m.tube('root', [(0, -.2, 0), (0, 1.0, 0)], [.14, .1], '#7a6650', sides=8)
    for i, (y, r, h) in enumerate(((1.3, .5, .85), (2.5, .5, 1.05), (3.8, .38, 1.05), (4.8, .22, .8))):
        crown(m, (0, y, 0), (r, h, r), ['#34503c', '#4a6b48', '#5f8052'], n=[62, 66, 50, 28][i], size=.2, inner='#35503a', seed=i * 2 + 1, droop=-.1, long=1.7)
    return m


def remiera():
    """Oars and poles leaning on a rack."""
    m = M('remiera')
    for s in (-1, 1):
        m.tube('root', [(s * .7, 0, .1), (s * .7, 1.25, 0)], .05, WOOD, sides=6)
        m.tube('root', [(s * .7, 0, -.4), (s * .7, 1.2, 0)], .04, WOOD, sides=6)
    m.tube('root', [(-.8, 1.18, .02), (.8, 1.18, .02)], .04, WOOD, sides=6)
    for i, c in enumerate((OCHRE, RED, TEAL, SALT)):
        x = -.48 + i * .32
        m.tube('root', [(x, .05, .5), (x + .03, 1.7 + .1 * (i % 2), -.12)], .024, PALE, sides=6)
        m.tube('root', [(x + .03, 1.6 + .1 * (i % 2), -.09), (x + .035, 1.75 + .1 * (i % 2), -.14), (x + .045, 2.3 + .1 * (i % 2), -.33)], [.03, .08, .06], c, sides=6, flat=.25, up=(0, .3, 1))
    return m


def argine():
    """Boarded edge of a salt pan, one metre."""
    m = M('argine')
    for s in (-1, 1):
        m.box('root', (s * .27, -.02, 0), (.05, .26, .98), PALE, bevel=0, paint=lambda p, n, c: mix(rgb('#7d6a50'), rgb('#d3c2a2'), max(0, min(1, (p.y + .1) / .2))))
    for z in (-.42, .42):
        for s in (-1, 1):
            m.box('root', (s * .32, .0, z), (.06, .4, .06), WOOD, bevel=0)
    return m


def pannocchia():
    """Bulrushes for the outer marshes."""
    m = M('pannocchia')
    foliage(m, lambda bm: [blade(bm, R.gauss(0, .2), R.gauss(0, .2), R.uniform(.8, 1.5), .026, R.uniform(.1, .5), R.uniform(0, 360)) for _ in range(12)], '#5f7a42', '#a3ac5c', 1.4)
    for i in range(4):
        x, z, h = R.gauss(0, .14), R.gauss(0, .14), R.uniform(1.1, 1.5)
        m.tube('root', [(x, 0, z), (x + .03, h, z)], .009, '#8f9a55', sides=3, flag=.75, smooth=False)
        m.tube('root', [(x + .03, h - .04, z), (x + .035, h + .02, z), (x + .04, h + .2, z), (x + .04, h + .24, z)], [.012, .034, .034, .006], '#7a4a2c', sides=6, flag=.75)
    return m


def g_conchiglia():
    m = M('g_conchiglia')
    for i, (x, z, s, c, d) in enumerate(((0, 0, .24, '#f2d9c4', '#d99a84'), (.27, .1, .17, '#e8a898', '#c9786a'), (-.23, .14, .15, '#faf3e6', '#d8c3a4'))):
        e = Ellip((x, .05, z), 1, (-28, 50 * i - 20, 0))

        def fan(bm, e=e, s=s):  # a ribbed scallop
            n, rows = 18, (0.06, .4, .75, 1.0)
            top = [[bm.verts.new(V(e.m @ Vector((math.sin(q) * s * 1.2 * r, (.34 * math.sin(r * 2.6) + (.05 if k % 2 else 0) * r) * s + .01, math.cos(q) * s * 1.2 * r * (1 - .12 * abs(k / n - .5)))) + e.c)) for k in range(n + 1) for q in [math.radians(-74 + 148 * k / n)]] for r in rows]
            for a, b in zip(top, top[1:]):
                for k in range(n):
                    bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
        bm = bmesh.new()
        fan(bm)
        bm.normal_update()
        if sum(f.normal.z for f in bm.faces) < 0:
            for f in bm.faces:
                f.normal_flip()
        m.parts.append((bm, 'root', rgb(c), 0, 1.0, False, by_face(lambda p, nn, cc, c=c, d=d, e=e: mix(rgb(c), rgb(d), .5 + .5 * math.sin(math.hypot(p.x - e.c.x, p.z - e.c.z) * 90))), None))
        m.egg('root', tuple(e.c), (s * .3, s * .16, s * .14), d, r3=(0, 50 * i - 20, 0), seg=7, rings=4, smooth=False)
    m.lathe('root', (.06, .05, .3), [(.075, 0), (.08, .03), (.05, .09), (.02, .18), (0, .22)], '#d8b08c', r3=(70, 30, 0), sides=8, smooth=False)
    return m


def g_miele():
    m = M('g_miele')
    m.lathe('root', (0, 0, 0), [(.1, 0), (.13, .03), (.13, .18), (.1, .22), (.1, .25)], '#e8a030', sides=12, flag=1)
    m.lathe('root', (0, .24, 0), [(.115, 0), (.14, .02), (.13, .05), (0, .07)], '#f4ead6', sides=12, smooth=False)
    m.lathe('root', (0, .235, 0), [(.11, -.01), (.12, .0), (.11, .01)], RED, sides=12, cap=False)
    m.box('root', (0, .1, .125), (.12, .09, .015), '#f4ead6', bevel=0)
    return m


# ------------------------------------------------------------------ furniture taught by the new residents
def o_altalena():
    m = M('o_altalena')
    for s in (-1, 1):
        for z in (-1, 1):
            m.tube('root', [(s * .85, 0, z * .5), (s * .78, 1.95, 0)], .045, PALE, sides=6)
        m.tube('root', [(s * .5, 1.93, 0), (s * .5, .55, .02)], .014, '#ead9ae', sides=4)
    m.tube('root', [(-.95, 1.95, 0), (.95, 1.95, 0)], .055, WOOD, sides=7)
    m.box('root', (0, .5, 0), (1.12, .07, .4), TEAL, bevel=.02)
    m.box('root', (0, .82, -.2), (1.12, .3, .05), TEAL, r3=(-10, 0, 0), bevel=.02)
    m.box('root', (-.2, .57, .02), (.34, .09, .32), OCHRE, bevel=.04)
    return m


def o_fioriera():
    m = M('o_fioriera')
    hull(m, (0, .12, 0), .85, .36, .36, ribs=False, col=RED, planks=3)
    m.box('root', (0, .34, 0), (.5, .06, 1.1), '#4a3a2c', bevel=.02)
    crown(m, (0, .46, 0), (.28, .18, .6), ['#5d7a42', '#86a052'], n=44, size=.13, inner='#4f6638', seed=3)
    for i in range(16):
        a = i * 2.4
        m.egg('root', (math.sin(a) * .22, .56 + .12 * grit(i), math.cos(a) * .55), (.05, .045, .05), ['#a884cc', '#f4ead6', '#e8c65a', '#e08a7a'][i % 4], seg=6, rings=4, flag=.75, smooth=False)
    return m


def o_fanale():
    m = M('o_fanale')
    m.lathe('root', (0, 0, 0), [(.24, 0), (.24, .12), (.14, .18), (.1, .3)], STONE2, sides=8, smooth=False)
    m.tube('root', [(0, .2, 0), (0, 1.15, 0)], [.07, .06], '#b8452f', sides=9)
    m.lathe('root', (0, 1.12, 0), [(.18, 0), (.2, .05), (.16, .07)], '#3f474b', sides=10)
    m.lathe('root', (0, 1.19, 0), [(.12, 0), (.14, .14), (.12, .28)], '#ffe2a0', sides=10, flag=.5)
    for x, z, a in ring(5, .15):
        m.tube('root', [(x, 1.18, z), (x, 1.48, z)], .014, '#3f474b', sides=4)
    m.lathe('root', (0, 1.47, 0), [(.19, 0), (.12, .1), (.03, .16), (0, .2)], '#5f8f86', sides=10)
    return m


def o_conchigliera():
    m = M('o_conchigliera')
    m.lathe('root', (0, 0, 0), [(.88, 0), (.88, .04), (.84, .055), (0, .056)], '#b98a68', sides=22)
    for k, (r, n, c) in enumerate(((.76, 22, ('#f7efe0', '#e8a898')), (.6, 17, ('#7fa7a0', '#f0d6c0')), (.44, 12, ('#dba24a', '#f7efe0')), (.28, 8, ('#e8a898', '#c9674a')), (.1, 4, ('#7fa7a0', '#f7efe0')))):
        for i, (x, z, a) in enumerate(ring(n, r)):
            m.egg('root', (x, .065, z), (.075, .03, .055), c[i % 2], r3=(0, a, 0), seg=6, rings=3, smooth=False)
    return m


def o_arnia():
    m = alveare()
    m.name = 'o_arnia'
    for i in range(5):
        a = i * 1.257
        m.egg('root', (-.12 + math.sin(a) * .05, .62 + math.cos(a) * .05, .245), (.026, .026, .01), RED, seg=5, rings=3)
    m.egg('root', (-.12, .62, .25), (.02, .02, .012), OCHRE, seg=5, rings=3)
    return m


def o_arco():
    m = M('o_arco')
    for z in (-.18, .18):
        m.tube('root', [(math.cos(math.pi * i / 10) * .82, (0 if i in (0, 10) else 1.0 + math.sin(math.pi * i / 10) * 1.1), z) for i in range(11)], .045, PALE, sides=6)
    for i in range(1, 10):
        a = math.pi * i / 10
        m.tube('root', [(math.cos(a) * .82, 1.0 + math.sin(a) * 1.1, -.2), (math.cos(a) * .82, 1.0 + math.sin(a) * 1.1, .2)], .025, WOOD, sides=4)
    for i in range(9):
        t = math.pi * (i + .5) / 9
        crown(m, (math.cos(t) * .84, max(.5, 1.0 + math.sin(t) * 1.1), 0), (.24, .22, .27), ['#5d7a42', '#86a052', '#a8b45c'], n=20, size=.15, inner='#4f6638', seed=i)
    for i in range(34):
        t = math.pi * grit(i, 1)
        r = 1.0 + .16 * grit(i, 2)
        m.egg('root', (math.cos(t) * .86 * r, 1.0 + math.sin(t) * 1.14 * r, (grit(i, 3) - .5) * .56), (.055, .05, .055), ['#e8a0a8', '#f4ead6', '#a884cc', '#e8c65a'][i % 4], seg=5, rings=4, flag=.75, smooth=False)
    return m


OUTER = [faro, farocasa, chiesa, portico, alveare, cero, fiamma, cantiere, scafo, capanno, casonevalle, bilancia, retona, torre, lambda: rovina('rovinaA', 4.4, 3.6, 2.5, 3, -.5), lambda: rovina('rovinaB', 4.2, 3.6, 2.1, 6, .4), fonte, burcio,
         diga, porta, approdo, tacca, campanone, barilotti, castello, vela, paratoia, sfiato, stivale, ancora, marionetta, grammofono, strappo, fiorsale,
         barili, casse, nasse, panni, lampione, cespuglio, cipresso, remiera, argine, pannocchia, g_conchiglia, g_miele]
OUTER_OBJECTS = [o_altalena, o_fioriera, o_fanale, o_conchigliera, o_arnia, o_arco]
