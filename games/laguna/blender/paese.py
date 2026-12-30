"""Version 0.5: what is added to the village by the works after the story, and the residents' keepsakes. Imported by world.py.

Every w_ model stands on the origin of the building it belongs to: nothing here blocks the way.
"""
from parts import *  # noqa: F401,F403
from outer import *  # noqa: F401,F403
from feste import lantern

LAMP, IRON, CREAM = '#ffd58a', '#4b5054', '#f4ead6'
ROSE = ('#e59aa0', '#f4ead6', '#d0606a')


def leaves(m, pts, r=.16, n=60, col='#5f7a42', cols=ROSE, blooms=.35, seed=1, size=.1):
    """A climbing plant along a line: small leaves on every side of it, and flowers."""
    P = [Vector(p) for p in pts]
    bm = bmesh.new()
    for i in range(n):
        t = grit(i, seed) * (len(P) - 1)
        k = min(int(t), len(P) - 2)
        a, b = grit(i, seed, 2) * 6.28, (grit(i, seed, 3) - .5) * 3
        o = Vector((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b)))
        c = P[k].lerp(P[k + 1], t - k) + o * r * (.6 + .6 * grit(i, seed, 4))
        u = o.cross(Vector((0, 1, .01))).normalized()
        v = o.cross(u)
        s = size * (.7 + .6 * grit(i, seed, 5))
        if grit(i, seed, 6) < blooms:
            m.egg('root', tuple(c + o * .03), (s * .62,) * 3, cols[i % len(cols)], seg=4, rings=2, smooth=False)
        f = bm.faces.new([bm.verts.new(V(c + u * s * x + v * s * y)) for x, y in ((-1, 0), (0, -.7), (1, 0), (0, .7))])
        f.normal_update()
        if f.normal.dot(V(o)) < 0:
            f.normal_flip()
    m.parts.append((bm, 'root', rgb(col), 0, 1.0, False, by_face(lambda p, nn, c: tuple(x * (.72 + .55 * grit(p.x, p.y, p.z)) for x in c)), None))


def cord(m, a, b, sag, n=8, r=.014, col='#6b5a44'):
    a, b = Vector(a), Vector(b)
    pts = [tuple(a.lerp(b, i / n) - Vector((0, sag * (1 - (2 * i / n - 1) ** 2), 0))) for i in range(n + 1)]
    m.tube('root', pts, r, col, sides=4)
    return pts


def bulb(m, p, r=.1, col=LAMP):
    x, y, z = p
    m.tube('root', [(x, y, z), (x, y - r * .8, z)], .01, IRON, sides=4)
    m.lathe('root', (x, y - r * 1.1, z), [(r * .5, 0), (r * .42, r * .5), (0, r * .55)], IRON, sides=7)
    m.egg('root', (x, y - r * 1.8, z), (r, r * 1.15, r), col, seg=9, rings=6, flag=.5)


# ------------------------------------------------------------------ the ten works
def w_pozzo():
    m = M('w_pozzo')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * .98, 0, sz * .82), (sx * .92, 2.35, sz * .74)], [.07, .055], WOOD, sides=7, paint=streak(6, .15))
        plank(m, (sx * .93, 2.3, -.95), (sx * .93, 2.3, .95), .09, .1, WOOD)
        plank(m, (sx * .95, 1.75, -.72), (sx * .95, 2.28, -.15), .05, .07, PALE)
        plank(m, (sx * .95, 1.75, .72), (sx * .95, 2.28, .15), .05, .07, PALE)
    plank(m, (-1.1, 2.32, -.76), (1.1, 2.32, -.76), .09, .1, WOOD)
    plank(m, (-1.1, 2.32, .76), (1.1, 2.32, .76), .09, .1, WOOD)
    thatch(m, (0, 0, 0), 2.0, 1.7, 2.34, .85, .45, THATCH, tiers=2, over=.24)
    for sz in (-1, 1):
        flowerbox(m, (0, 2.12, sz * .82), 0 if sz > 0 else 180, 1.3, ROSE)
    leaves(m, [(.98, .1, .82), (.95, 1.2, .78), (.92, 2.2, .74)], .11, 46, seed=3, size=.085)
    return m


def w_posta():
    m = M('w_posta')
    for sx in (-1, 1):
        m.tube('root', [(sx * 2.05, 0, 3.35), (sx * 2.05, 1.98, 3.35)], [.085, .065], WOOD, sides=8, paint=streak(6, .15))
        plank(m, (sx * 2.05, 1.5, 3.32), (sx * 1.6, 1.96, 3.32), .055, .07, PALE)
        plank(m, (sx * 2.05, 1.98, 3.4), (sx * 2.05, 2.36, 1.7), .08, .1, WOOD)
    m.box('root', (0, 2.0, 3.35), (4.5, .12, .12), WOOD, bevel=.015, paint=streak(6, .13, 'x'))
    for i in range(11):  # painted boards, two colours
        x = -2.15 + i * .43
        plank(m, (x, 2.05, 3.72), (x, 2.47, 1.72), .415, .045, [TEAL, SALT][i % 2], paint=streak(5, .08, 'z'))
    for i in range(11):
        x = -2.15 + i * .43
        m.plate('root', [(-.2, .04), (.2, .04), (.2, -.12), (0, -.24), (-.2, -.12)], .03, [TEAL, SALT][i % 2], at=(x, 2.02, 3.73))
    # the sign: an envelope with a wing
    m.box('root', (0, 2.62, 3.3), (1.15, .66, .07), SALT, bevel=.02)
    m.tube('root', [(-.55, 2.92, 3.35), (0, 2.6, 3.36), (.55, 2.92, 3.35)], .022, TEAL, sides=5)
    m.egg('root', (0, 2.6, 3.36), (.09, .09, .04), RED, seg=10, rings=6)
    for s in (-1, 1):
        m.tube('root', [(s * .45, 2.1, 3.3), (s * .45, 2.35, 3.3)], .025, IRON, sides=5)
        m.plate('root', [(0, 0), (s * .5, .26), (s * .62, .1), (s * .46, -.02), (s * .5, -.12), (s * .3, -.14), (0, -.12)], .04, OCHRE, at=(s * .56, 2.62, 3.29))
    # the bench
    for k in range(3):
        plank(m, (-1.75, .48, 2.18 + k * .15), (-.55, .48, 2.18 + k * .15), .13, .05, PALE)
    for s in (-1.6, -.7):
        m.box('root', (s, .23, 2.33), (.08, .46, .42), WOOD, bevel=.012)
    lantern(m, (-1.1, 1.5, 3.1), .13, .24, LAMP)
    m.tube('root', [(-1.1, 1.74, 3.1), (-1.1, 2.16, 3.1)], .01, IRON, sides=4)
    return m


def w_molo():
    m = M('w_molo')
    tops = {}
    for i in range(4):
        z = .6 + i * 2.15
        for s in (-1, 1):
            x = s * 1.42
            m.tube('root', [(x, -1.2, z), (x, 1.75, z)], [.085, .06], WOOD, sides=7, paint=streak(6, .15))
            m.tube('root', [(x, 1.68, z), (x - s * .16, 1.86, z), (x - s * .34, 1.8, z)], .025, IRON, sides=5)
            lantern(m, (x - s * .34, 1.38, z), .13, .3, ['#ffd58a', '#a9e0cf', '#f7b98a', '#cfe08e'][(i + (s > 0) * 2) % 4])
            m.tube('root', [(x - s * .34, 1.68, z), (x - s * .34, 1.8, z)], .009, IRON, sides=4)
            tops[i, s] = (x, 1.1, z)
            if i:
                cord(m, tops[i - 1, s], tops[i, s], .22, r=.022, col='#c9b588')
            m.lathe('root', (x, 1.02, z), [(.1, 0), (.11, .06), (.1, .12)], '#c9b588', sides=8)
    return m


def front(name, w, d, seed, cols):
    """Flowers over a house front: a festoon under the eaves, a climber beside the door, pots on the ground."""
    m = M(name)
    z = d / 2 + .3
    n = 5
    for i in range(n):
        a, b = (-w / 2 + .1 + i * (w - .2) / n), (-w / 2 + .1 + (i + 1) * (w - .2) / n)
        pts = cord(m, (a, 1.86, z), (b, 1.86, z), .2, n=4, r=.02, col='#6d7a45')
        leaves(m, pts, .06, 26, cols=cols, blooms=.42, seed=seed + i, size=.075)
    for s in (-1, 1):
        leaves(m, [(s * .62, .1, d / 2 + .1), (s * .66, .9, d / 2 + .1), (s * .5, 1.75, d / 2 + .12)] if s < 0 else [(s * w * .5, .1, d / 2 + .1), (s * w * .49, 1.8, d / 2 + .14)], .09, 70, cols=cols, seed=seed + 20 + s, size=.115)
    for s in (-1, 1):
        for k in range(2):
            x, r = s * (w * .5 - .1 - k * .42), .17 - .03 * k
            m.lathe('root', (x, 0, d / 2 + .48 + .1 * k), [(r * .7, 0), (r, r * 1.5), (r * 1.1, r * 1.7), (r * .85, r * 1.7)], ['#c4744a', '#d8a06a'][k], sides=10)
            leaves(m, [(x, r * 1.8, d / 2 + .48 + .1 * k), (x, r * 3.6, d / 2 + .48 + .1 * k)], r * .8, 20, cols=cols, blooms=.5, seed=seed + 30 + k + s, size=.075)
    for i in range(6):  # painted tiles above the plinth
        m.box('root', (-w / 2 + .3 + i * (w - .6) / 5, 1.0 if abs(-w / 2 + .3 + i * (w - .6) / 5) > .55 else 1.72, d / 2 + .015), (.13, .13, .03), cols[i % 3], r3=(0, 0, 45), bevel=.006)
    return m


def w_facciata1():
    return front('w_facciata1', 4.0, 3.3, 5, ('#d0604a', CREAM, '#e8a898'))


def w_facciata2():
    return front('w_facciata2', 3.4, 4.0, 7, ('#e8b04a', CREAM, '#d98a4a'))


def w_facciata3():
    return front('w_facciata3', 3.8, 3.3, 9, ('#a884cc', CREAM, '#e59aa0'))


def w_nave():
    """The wreck gets a mast, a crow's nest, a patched sail and a deck to stand on."""
    m = M('w_nave')
    for k in range(5):
        plank(m, (-1.9, .72, -.5 + k * .25), (1.7, .72, -.5 + k * .25), .23, .05, PALE)
    m.tube('root', [(.5, .2, 0), (.5, 5.4, 0)], [.13, .07], WOOD, sides=9, paint=streak(6, .14))
    m.lathe('root', (.5, 3.75, 0), [(.3, 0), (.42, .08), (.5, .62), (.44, .62), (.36, .12), (0, .1)], '#a87f55', sides=12, paint=lambda p, n, c: tuple(x * (.86 + .24 * grit(round(math.atan2(p.x - .5, p.z) * 2.4))) for x in c))
    for y, r in ((3.95, .465), (4.25, .5)):
        m.lathe('root', (.5, y, 0), [(r, 0), (r + .015, .03), (r, .06)], IRON, sides=14, cap=False)
    m.tube('root', [(.5, 3.3, -1.35), (.5, 3.42, 0), (.5, 3.3, 1.35)], [.04, .06, .04], WOOD, sides=7)
    bm = bmesh.new()  # the sail, both faces
    G = [[bm.verts.new(V((.5 + .5 * math.sin(math.pi * v / 5) * (1 - abs(u - 3) / 5), 3.3 - v * .4, -1.25 + u * .4167 * (1 - .02 * v)))) for u in range(7)] for v in range(6)]
    B = [[bm.verts.new(x.co) for x in row] for row in G]
    for v in range(5):
        for u in range(6):
            bm.faces.new((G[v][u], G[v][u + 1], G[v + 1][u + 1], G[v + 1][u]))
            bm.faces.new((B[v + 1][u], B[v + 1][u + 1], B[v][u + 1], B[v][u]))
    bm.normal_update()
    patch = {(1, 1): OCHRE, (3, 3): '#7fa7a0', (4, 1): RED}
    m.parts.append((bm, 'root', rgb(CREAM), 0, .75, False, by_face(lambda p, n, c: rgb(patch.get((int((p.z + 1.25) / .4167), int((3.3 - p.y) / .4)), CREAM))), None))
    for s in (-1, 1):
        m.tube('root', [(.5, 1.32, s * 1.2), (.1, .9, s * .95)], .014, '#c9b588', sides=4)
        m.tube('root', [(.5, 5.0, 0), (s * 3.0, .75, 0)], .014, '#c9b588', sides=4)
    m.plate('root', [(0, 0), (.95, -.2), (0, -.42)], .02, RED, at=(.52, 5.42, 0), flag=.75)
    m.egg('root', (.5, 5.45, 0), (.09, .09, .09), OCHRE, seg=8, rings=6)
    m.lathe('root', (-1.5, 1.05, 0), [(.06, -.05), (.06, .05)], WOOD, r3=(0, 0, 90), sides=8)  # the wheel
    m.tube('root', [(-1.6, .72, 0), (-1.55, 1.1, 0)], .05, WOOD, sides=6)
    for a in range(4):
        q = a * math.pi / 4
        m.tube('root', [(-1.48, 1.1 + math.sin(q) * .34, math.cos(q) * .34), (-1.48, 1.1 - math.sin(q) * .34, -math.cos(q) * .34)], .018, OCHRE, sides=5)
    m.tube('root', [(-1.48, 1.1 + math.sin(i * TAU / 14) * .25, math.cos(i * TAU / 14) * .25) for i in range(15)], .026, WOOD, sides=5)
    lantern(m, (-2.55, 1.0, 0), .13, .26, LAMP)
    return m


TAU = math.tau


def w_portico():
    m = M('w_portico')
    w, d = 6.0, 2.0
    for i in range(5):
        x = -w / 2 + .22 + i * (w - .44) / 4
        leaves(m, [(x, .1, d / 2 - .02), (x + .1, 1.0, d / 2), (x, 1.9, d / 2 + .04)], .13, 80, seed=40 + i, size=.13)
        if i < 4:
            r = (w - .44) / 8
            leaves(m, [(x + r - math.cos(math.pi * k / 6) * r, 1.98 + math.sin(math.pi * k / 6) * r * .82, d / 2 + .06) for k in range(7)], .1, 76, seed=50 + i, size=.125, blooms=.42)
    leaves(m, [(-w / 2, 2.78, d / 2 + .12), (w / 2, 2.78, d / 2 + .12)], .12, 130, seed=61, size=.13, blooms=.4)
    for s in (-1, 1):
        m.lathe('root', (s * 2.2, .1, d / 2 + .55), [(.3, 0), (.36, .3), (.4, .42), (.3, .42)], '#c4744a', sides=12)
        leaves(m, [(s * 2.2, .5, d / 2 + .55), (s * 2.2, 1.0, d / 2 + .55)], .24, 40, seed=70 + s, size=.1, blooms=.5)
    bulb(m, (0, 2.35, d / 2 - .2), .12)
    return m


def w_burcio():
    """Beds of earth in the hold, rows of vegetables, a scarecrow for a captain."""
    m = M('w_burcio')
    for i in range(4):
        x = -2.1 + i * 1.15
        m.box('root', (x, .98, 0), (1.0, .34, 1.5), WOOD, bevel=.02, paint=streak(6, .14, 'x'))
        m.box('root', (x, 1.14, 0), (.9, .1, 1.38), '#5a4433', bevel=.02)
        for k in range(8):
            z, px = -.55 + (k // 2) * .37, x - .22 + .44 * (k % 2)
            if i == 0:
                leaves(m, [(px, 1.2, z), (px, 1.32, z)], .09, 12, '#7f9a4e', blooms=0, seed=k, size=.09)
                m.egg('root', (px, 1.26, z), (.12, .09, .12), '#9fb866', seg=8, rings=5)
            elif i == 1:
                m.tube('root', [(px, 1.15, z), (px, 1.75, z)], .014, PALE, sides=4)
                leaves(m, [(px, 1.2, z), (px, 1.72, z)], .08, 16, '#5f7a42', ('#d0503a', '#e07a4a', '#d0503a'), .35, seed=k + 9, size=.07)
            elif i == 2:
                leaves(m, [(px, 1.18, z), (px, 1.4, z)], .1, 16, '#76905a', ('#a884cc', '#c6a6e0', CREAM), .6, seed=k + 20, size=.08)
            else:
                m.egg('root', (px, 1.24, z), (.13, .11, .13), ['#e08a3a', '#d97a34', '#e8a04a'][k % 3], seg=9, rings=6)
                leaves(m, [(px, 1.2, z), (px + .1, 1.3, z)], .12, 7, '#6d8a4e', blooms=0, seed=k + 31, size=.1)
    m.tube('root', [(2.55, .8, 0), (2.55, 2.25, 0)], .045, WOOD, sides=6)
    m.tube('root', [(2.55, 1.85, -.6), (2.55, 1.85, .6)], .035, WOOD, sides=6)
    m.lathe('root', (2.55, 1.3, 0), [(.3, 0), (.22, .4), (.13, .62), (0, .66)], '#7fa7a0', sides=9, smooth=False)
    m.egg('root', (2.55, 2.12, 0), (.17, .19, .17), '#dcc48e', seg=10, rings=7)
    m.lathe('root', (2.55, 2.22, 0), [(.34, 0), (.17, .04), (.15, .2), (0, .24)], THATCH2, sides=11)
    for i in range(6):
        leaves(m, [(-2.8 + i * 1.05, 1.15, .98), (-2.8 + i * 1.05, .6, 1.06)], .09, 14, seed=80 + i, size=.08, blooms=.35)
    return m


def w_fonte():
    """The basin is mended and the water plays: drops on wires of glass, a fish on top."""
    m = M('w_fonte')
    m.lathe('root', (0, 0, 0), [(.9, .56), (.97, .6), (.97, .74), (.76, .74), (.74, .6)], '#efe5cf', sides=8, smooth=False, cap=False)
    m.lathe('root', (0, .62, 0), [(.75, 0), (0, .01)], '#8fd0cf', sides=8, cap=False)
    m.lathe('root', (0, 1.44, 0), [(.42, 0), (0, .01)], '#8fd0cf', sides=12, cap=False)
    for i, (x, z, a) in enumerate(ring(16, .985)):
        m.egg('root', (x, .67, z), (.055, .05, .055), ['#e8a898', '#f4ead6', '#7fc0b8', '#e8c65a'][i % 4], seg=6, rings=4)
    for x, z, a in ring(8, 1):
        m.tube('root', [(x * .44, 1.46, z * .44), (x * .56, 1.5, z * .56), (x * .64, 1.3, z * .64), (x * .68, .66, z * .68)], [.018, .026, .024, .014], '#cdeeee', sides=5)
    for x, z, a in ring(5, 1, .4):
        m.tube('root', [(0, 1.9, 0), (x * .1, 2.35, z * .1), (x * .24, 2.3, z * .24), (x * .34, 1.5, z * .34)], [.016, .026, .024, .012], '#cdeeee', sides=5)
    m.egg('root', (0, 1.72, 0), (.1, .13, .19), '#7fc0b8', r3=(-55, 0, 0), seg=11, rings=8)
    m.plate('root', [(0, 0), (.13, .1), (.13, -.1)], .03, '#4f86a8', at=(0, 1.62, -.12), r3=(0, 90, 40))
    return m


def w_torre():
    """The spire: an upside-down boat. Wider than what was left of the old one, and it leaves the belfry open."""
    m = M('w_torre')
    H, b = 4.6, 1.62
    prof = lambda t: b * (1 - t ** 1.7) * (1 - .12 * math.sin(t * math.pi))  # noqa: E731
    n, rows = 8, 13
    for r in range(rows):  # overlapping boards, like the side of a hull
        t0, t1 = r / rows, (r + 1.35) / rows
        a, c = prof(t0), prof(min(1, t1))
        m.lathe('root', (0, 8.12, 0), [(a + .05, t0 * H), (a + .07, t0 * H + .03), (max(c, .03), min(1, t1) * H)], ['#b5603f', '#a4583c', '#c07350'][r % 3], sides=n, smooth=False, cap=False, paint=lambda p, nn, q, r=r: tuple(x * (.9 + .2 * grit(round(math.atan2(p.x, p.z) * 1.27), r)) for x in q))
    m.lathe('root', (0, 8.05, 0), [(b + .12, 0), (b + .16, .06), (b + .08, .16)], STONE, sides=n, smooth=False)
    for i in range(n):  # ribs, and the keel up to the sky
        a = math.tau * i / n
        m.tube('root', [(math.cos(a) * (prof(k / 8) + .05), 8.15 + k / 8 * H, math.sin(a) * (prof(k / 8) + .05)) for k in range(9)], [.06] * 8 + [.03], WOOD, sides=5)
    m.egg('root', (0, 12.85, 0), (.2, .2, .2), OCHRE, seg=11, rings=8)
    m.tube('root', [(0, 12.7, 0), (0, 13.9, 0)], .035, IRON, sides=6)
    # a little boat for a weathercock
    m.plate('root', [(-.55, .16), (-.35, -.08), (.35, -.08), (.6, .2), (.3, .1), (-.3, .1)], .07, OCHRE, at=(0, 13.6, 0))
    m.plate('root', [(-.05, .14), (-.05, .75), (-.42, .2)], .03, SALT, at=(0, 13.6, 0))
    m.plate('root', [(.03, .14), (.03, .85), (.42, .24)], .03, SALT, at=(0, 13.6, 0))
    return m


def w_cielo():
    """The mended net from house to house with a lamp at every knot. Origin: the middle of the square."""
    m = M('w_cielo')
    A, B, C, D = (Vector(p) for p in ((-9.0, 3.5, .4), (1.2, 3.5, -5.6), (6.1, 4.35, -5.0), (7.9, 3.4, 3.4)))
    nu, nv = 9, 5

    def P(u, v):
        p = (A.lerp(B, u)).lerp(D.lerp(C, u), v)
        return p - Vector((0, .75 * (1 - (2 * u - 1) ** 2) * .6 + .75 * (1 - (2 * v - 1) ** 2) * .6, 0))
    G = [[P(i / nu, k / nv) for k in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu + 1):
        m.tube('root', [tuple(p) for p in G[i]], .013, '#c9b588', sides=3)
    for k in range(nv + 1):
        m.tube('root', [tuple(G[i][k]) for i in range(nu + 1)], .022 if k in (0, nv) else .013, '#c9b588', sides=4 if k in (0, nv) else 3)
    for i in range(nu + 1):
        for k in range(nv + 1):
            if (i + k) % 2 == 0:
                bulb(m, tuple(G[i][k]), .085 + .03 * grit(i, k), [LAMP, '#ffe9b8', '#f7b98a', '#b9e3cf'][(i * 2 + k) % 4])
    return m


def w_ponteggio():
    """The scaffold, one size: the game stretches it a little."""
    m = M('w_ponteggio')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * 1.3, -.5, sz * 1.15), (sx * 1.3, 2.9, sz * 1.15)], [.055, .045], PALE, sides=6)
        for y in (1.1, 2.1):
            m.tube('root', [(sx * 1.3, y, -1.3), (sx * 1.3, y, 1.3)], .04, PALE, sides=5)
        m.tube('root', [(sx * 1.33, .2, -1.1), (sx * 1.33, 2.0, 1.1)], .03, WOOD, sides=5)
    for sz in (-1, 1):
        for y in (1.1, 2.1):
            m.tube('root', [(-1.45, y, sz * 1.15), (1.45, y, sz * 1.15)], .04, PALE, sides=5)
        for k in range(2):
            plank(m, (-1.4, 2.16, sz * (1.0 + k * .22)), (1.4, 2.16, sz * (1.0 + k * .22)), .2, .04, '#b99a72')
    m.plate('root', [(-1.25, 0), (1.25, 0), (1.2, -1.5), (.4, -1.38), (-.5, -1.52), (-1.2, -1.4)], .02, CREAM, at=(0, 2.1, 1.2), flag=.75)
    m.plate('root', [(-.2, .2), (.2, .2), (.2, -.2), (-.2, -.2)], .03, OCHRE, at=(.5, 1.4, 1.22), flag=.75)
    for s in (-.16, .16):
        m.tube('root', [(1.75 + s, 0, 1.5), (1.45 + s, 2.3, 1.2)], .025, WOOD, sides=5)
    for i in range(7):
        m.tube('root', [(1.75 - .16 - i * .04, .25 + i * .3, 1.5 - i * .04), (1.75 + .16 - i * .04, .25 + i * .3, 1.5 - i * .04)], .018, PALE, sides=4)
    lantern(m, (-1.3, 2.3, 1.3), .12, .24, LAMP)
    m.lathe('root', (-.9, 2.2, 1.05), [(.1, 0), (.13, .2), (.11, .2)], IRON, sides=8)
    return m


def w_catasta():
    """Materials waiting: boards, a sack, a sign with a hammer."""
    m = M('w_catasta')
    for i in range(3):
        for k in range(3 - i):
            plank(m, (-.7, .06 + i * .11, -.3 + k * .2 + i * .1), (.6, .06 + i * .11, -.32 + k * .2 + i * .1), .18, .09, [PALE, '#a98560', '#c4a67c'][(i + k) % 3])
    m.lathe('root', (.35, 0, .45), [(.2, 0), (.25, .14), (.2, .32), (.09, .4), (.12, .47), (0, .46)], '#d8c79e', sides=10)
    m.tube('root', [(-.55, 0, .45), (-.55, 1.0, .45)], .03, WOOD, sides=6)
    m.box('root', (-.55, .95, .47), (.56, .38, .05), SALT, bevel=.015)
    m.box('root', (-.55, 1.02, .51), (.2, .09, .03), RED, bevel=0)
    m.box('root', (-.55, .9, .51), (.04, .2, .02), WOOD, bevel=0)
    return m


# ------------------------------------------------------------------ keepsakes
def table(m, w=.62, h=.46, col=WOOD):
    """A low stand, so that a small thing can be seen in the room."""
    m.lathe('root', (0, h - .06, 0), [(w * .5, 0), (w * .52, .03), (w * .5, .06)], col, sides=14, paint=streak(6, .13, 'x'))
    for x, z, a in ring(3, w * .34, .5):
        m.tube('root', [(x * 1.25, 0, z * 1.25), (x, h - .05, z)], [.03, .024], PALE, sides=6)


def o_r_cristallo():
    m = M('o_r_cristallo')
    table(m, .56)
    for i, (x, z, h, r, t) in enumerate(((0, 0, .46, .1, 4), (.12, .05, .3, .075, 18), (-.11, .06, .26, .07, -20), (.02, -.12, .24, .065, 8), (-.05, .13, .18, .05, -10))):
        m.lathe('root', (x, .46, z), [(r * .8, 0), (r, h * .3), (r * .9, h * .72), (0, h)], ['#f6f2ee', '#efdcd8', '#f8efe4', '#e8d4d6', '#fdf8f0'][i], r3=(z * 90, 0, -t), sides=6, smooth=False)
    return m


def o_r_corno():
    m = M('o_r_corno')
    table(m, .68)
    pts = [(math.sin(a) * .2, .72 + math.cos(a) * .2, .02 * k) for k, a in enumerate([i * .5 for i in range(14)])]
    m.tube('root', [(-.34, .98, 0)] + pts, [.016] + [.018 + .0014 * i for i in range(14)], '#d8a94a', sides=8)
    x, y, z = pts[-1]
    m.lathe('root', (x, y, z), [(.036, 0), (.06, .12), (.16, .22), (.15, .22), (.05, .11)], '#e0b458', r3=(0, 0, -68), sides=14)
    m.tube('root', [(-.2, .74, .04), (-.24, .52, .1), (-.16, .5, .12)], .022, RED, sides=6)
    m.box('root', (0, .49, .03), (.3, .06, .18), DARKW, bevel=.01)
    return m


def o_r_domande():
    m = M('o_r_domande')
    table(m, .5, .4)
    m.lathe('root', (0, .4, 0), [(.15, 0), (.17, .04), (.17, .3), (.12, .37), (.12, .4), (0, .4)], '#bfe0d8', sides=14)
    m.lathe('root', (0, .79, 0), [(.13, 0), (.14, .02), (.14, .07), (0, .08)], RED, sides=14)
    for i in range(12):  # notes folded against the glass
        a = i * 2.4
        m.box('root', (math.sin(a) * .165, .47 + (i % 5) * .055, math.cos(a) * .165), (.09, .05, .012), ['#fff8e6', OCHRE, '#e8a898', '#a9d0b4'][i % 4], r3=(0, math.degrees(a), 20 * (grit(i) - .5) * 3), bevel=0)
    m.box('root', (0, .62, .175), (.16, .1, .012), SALT, bevel=.004)
    m.tube('root', [(-.02, .645, .185), (.015, .652, .186), (.02, .625, .186), (0, .61, .186)], .007, NAVY, sides=4)
    m.egg('root', (0, .592, .186), (.008, .008, .006), NAVY, seg=6, rings=4)
    return m


def o_r_cuscino():
    m = M('o_r_cuscino')
    m.egg('root', (0, .13, 0), (.4, .13, .4), PLUM, seg=20, rings=9, paint=lambda p, n, c: rgb(['#7a5c86', '#e8c9a8', '#a884a0', '#5d7f86'][int((math.floor(p.x * 6.5) + 2 * math.floor(p.z * 6.5)) % 4)]))
    for i, (x, z, a) in enumerate(ring(4, .39, .785)):
        m.egg('root', (x, .12, z), (.05, .05, .05), OCHRE, seg=7, rings=5)
        m.tube('root', [(x, .12, z), (x * 1.18, .03, z * 1.18)], [.03, .045], OCHRE, sides=6)
    m.egg('root', (0, .25, 0), (.045, .025, .045), RED, seg=8, rings=5)
    return m


def o_r_pesce():
    m = M('o_r_pesce')
    table(m, .58)
    m.lathe('root', (0, .46, 0), [(.12, 0), (.12, .03), (.03, .05), (.02, .14)], IRON, sides=10)
    m.egg('root', (0, .74, 0), (.24, .15, .085), '#6fb7a6', seg=16, rings=10, paint=lambda p, n, c: mix(mix(rgb('#4f86a8'), rgb('#8fd0b8'), max(0, min(1, (p.y - .6) / .28))), rgb('#f2c46a'), max(0, min(1, (p.x - .05) * 4)) * .7))
    m.plate('root', [(0, 0), (-.17, .15), (-.12, 0), (-.17, -.15)], .035, '#e08a5a', at=(-.21, .74, 0))
    m.plate('root', [(-.1, 0), (.08, 0), (-.04, .13)], .03, '#e08a5a', at=(0, .86, 0))
    for s in (-1, 1):
        m.egg('root', (.15, .77, s * .062), (.022, .022, .014), '#1f2a30', seg=7, rings=5)
    return m


def o_r_pentola():
    m = M('o_r_pentola')
    for x, z, a in ring(3, .19, .3):
        m.tube('root', [(x * 1.3, 0, z * 1.3), (x, .2, z)], .022, IRON, sides=6)
    m.lathe('root', (0, .17, 0), [(.2, 0), (.27, .06), (.28, .26), (.3, .29), (.27, .3), (0, .3)], RED, sides=18, paint=lambda p, n, c: tuple(x * (.7 if (p.x - .24) ** 2 + (p.y - .32) ** 2 < .006 else 1) for x in c))
    m.lathe('root', (0, .465, 0), [(.29, 0), (.27, .05), (.1, .1), (0, .105)], '#c2523a', sides=18)
    m.egg('root', (0, .6, 0), (.045, .04, .045), DARKW, seg=8, rings=6)
    for s in (-1, 1):
        m.tube('root', [(s * .28, .4, -.07), (s * .38, .42, 0), (s * .28, .4, .07)], .022, DARKW, sides=6)
    m.tube('root', [(.1, .5, .14), (.34, .82, .3)], .018, PALE, sides=6)
    return m


def o_r_sveglia():
    m = M('o_r_sveglia')
    table(m, .56)
    m.lathe('root', (0, .7, -.07), [(.2, 0), (.215, .02), (.215, .12), (.2, .14), (0, .14)], TEAL, r3=(90, 0, 0), sides=22)
    m.lathe('root', (0, .7, .072), [(.175, 0), (0, .004)], '#f8f1de', r3=(90, 0, 0), sides=22, cap=False)
    for y, c in ((.62, '#c8a878'), (.7, '#7fb5b0'), (.78, '#3f7f8a')):  # three waters instead of twelve hours
        m.tube('root', [(-.11 + i * .037, y + .012 * (-1) ** i, .08) for i in range(7)], .009, c, sides=4)
    m.tube('root', [(0, .7, .09), (.1, .8, .09)], [.014, .006], RED, sides=5)
    m.egg('root', (0, .7, .092), (.02, .02, .012), DARKW, seg=8, rings=5)
    for s in (-1, 1):
        m.egg('root', (s * .13, .92, 0), (.075, .06, .075), OCHRE, seg=10, rings=6)
        m.tube('root', [(s * .12, .52, 0), (s * .17, .46, .02)], .02, IRON, sides=5)
    m.tube('root', [(0, .9, 0), (0, .98, 0)], .012, IRON, sides=5)
    return m


def o_r_modellino():
    m = M('o_r_modellino')
    m.box('root', (0, .4, 0), (.86, .05, .34), WOOD, bevel=.012, paint=streak(6, .13, 'x'))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * .38, 0, sz * .14), (sx * .34, .38, sz * .11)], .024, PALE, sides=6)
        m.box('root', (sx * .16, .46, 0), (.04, .08, .2), DARKW, bevel=.008)
    for i, (y, w) in enumerate(((.5, .05), (.54, .085), (.58, .105), (.62, .115))):
        for s in (-1, 1):
            m.tube('root', [(-.33, y + .035, 0), (-.2, y, s * w * .8), (0, y - .01, s * w), (.2, y, s * w * .8), (.34, y + .05, 0)], .024, ['#7d5a40', '#8a6547', '#a17a54', TEAL][i], sides=6)
    m.egg('root', (0, .52, 0), (.28, .04, .08), PALE, seg=10, rings=6)
    m.tube('root', [(.03, .52, 0), (.03, 1.1, 0)], [.014, .009], PALE, sides=6)
    m.plate('root', [(-.01, .02), (-.01, .44), (-.27, .04)], .01, CREAM, at=(.02, .62, 0))
    m.plate('root', [(.01, .04), (.01, .4), (.22, .06)], .01, RED, at=(.04, .62, 0))
    return m


def o_r_lente():
    m = M('o_r_lente')
    table(m, .58, .4)
    m.lathe('root', (0, .4, 0), [(.17, 0), (.17, .04), (.12, .06)], IRON, sides=14)
    for i in range(6):  # stepped rings of glass, like the big one
        y = .47 + i * .055
        r = .1 + .05 * math.sin((i + .5) / 6 * math.pi)
        m.lathe('root', (0, y, 0), [(r, 0), (r + .025, .014), (r + .02, .04), (r - .005, .05)], ['#f6e6b8', '#ffeec2'][i % 2], sides=14, flag=.5)
    m.lathe('root', (0, .8, 0), [(.13, 0), (.14, .03), (.05, .08), (0, .1)], IRON, sides=14)
    for x, z, a in ring(4, .16):
        m.tube('root', [(x, .43, z), (x, .82, z)], .009, IRON, sides=4)
    return m


def o_r_vasetto():
    m = M('o_r_vasetto')
    table(m, .5, .42)
    m.lathe('root', (0, .42, 0), [(.12, 0), (.14, .03), (.14, .2), (.105, .25), (0, .25)], '#e0962e', sides=8, paint=fade('#c87a20', '#f2c04a', .42, .68))
    m.lathe('root', (0, .665, 0), [(.15, -.03), (.115, 0), (.115, .05), (0, .065)], '#f4ead6', sides=14, smooth=False)
    m.tube('root', [(math.sin(i * TAU / 10) * .118, .68, math.cos(i * TAU / 10) * .118) for i in range(11)], .009, RED, sides=4)
    m.box('root', (0, .54, .136), (.13, .09, .012), CREAM, bevel=.004)
    m.egg('root', (0, .54, .146), (.026, .02, .01), OCHRE, seg=7, rings=5)
    m.egg('root', (.1, .78, .02), (.03, .025, .04), OCHRE, seg=8, rings=6, paint=lambda p, n, c: rgb('#2f2a22') if math.floor(p.z * 60) % 2 else c)
    for s in (-1, 1):
        m.egg('root', (.1 + s * .035, .81, .01), (.03, .006, .018), '#f4f6f2', r3=(0, s * 25, s * 20), seg=7, rings=4)
    m.tube('root', [(-.1, .44, .2), (.05, .47, .24)], .012, PALE, sides=5)
    m.egg('root', (.08, .475, .245), (.035, .028, .028), WOOD, seg=7, rings=5)
    return m


def o_r_macinino():
    m = M('o_r_macinino')
    table(m, .56, .42)
    m.box('root', (0, .56, 0), (.26, .26, .26), WOOD, bevel=.014, paint=streak(8, .14, 'x'))
    m.box('root', (0, .43, 0), (.32, .03, .32), DARKW, bevel=.01)
    m.box('root', (0, .7, 0), (.31, .03, .31), DARKW, bevel=.01)
    m.box('root', (0, .5, .135), (.18, .09, .02), PALE, bevel=.006)
    m.egg('root', (0, .5, .155), (.018, .018, .014), OCHRE, seg=7, rings=5)
    m.lathe('root', (0, .71, 0), [(.06, 0), (.13, .1), (.135, .115), (.11, .115), (0, .07)], '#c98f4a', sides=14)
    m.tube('root', [(0, .78, 0), (0, .92, 0), (.21, .95, 0)], .013, IRON, sides=6)
    m.tube('root', [(.21, .95, 0), (.21, 1.0, 0)], .011, IRON, sides=5)
    m.egg('root', (.21, 1.03, 0), (.03, .04, .03), RED, seg=8, rings=6)
    return m


def o_r_burattino():
    m = M('o_r_burattino')
    m.lathe('root', (0, 0, 0), [(.22, 0), (.22, .05), (.05, .08), (.035, .42)], WOOD, sides=12)
    m.lathe('root', (0, .3, 0), [(.23, 0), (.2, .16), (.13, .36), (.07, .44), (0, .45)], '#3d5a78', sides=9, smooth=False, paint=lambda p, n, c: rgb(OCHRE) if abs(p.x) < .025 and p.z > 0 else c)
    for s in (-1, 1):
        m.tube('root', [(s * .1, .66, 0), (s * .24, .54, .06)], [.045, .055], '#3d5a78', sides=7)
        m.egg('root', (s * .265, .52, .07), (.04, .035, .035), '#e8c4a0', seg=8, rings=6)
        m.egg('root', (s * .045, .91, .105), (.014, .018, .01), '#26282c', seg=6, rings=5)
        m.tube('root', [(s * .02, .85, .12), (s * .09, .87, .115)], [.02, .008], '#6b4b35', sides=5)
    m.egg('root', (0, .88, 0), (.115, .13, .115), '#e8c4a0', seg=12, rings=9)
    m.egg('root', (0, .885, .125), (.028, .024, .035), '#d98a6a', seg=8, rings=6)
    m.lathe('root', (0, .735, 0), [(.13, 0), (.15, .02), (.07, .05)], CREAM, sides=14, smooth=False)
    m.lathe('root', (0, .97, 0), [(.17, 0), (.1, .02), (.095, .14), (0, .15)], DARKW, sides=12)
    m.plate('root', [(0, 0), (.09, .17), (.02, .2), (-.03, .05)], .012, RED, at=(.08, 1.02, .02))
    return m


def o_r_nidino():
    m = M('o_r_nidino')
    m.tube('root', [(0, 0, 0), (.02, 1.2, 0)], [.05, .04], WOOD, sides=7)
    m.lathe('root', (0, 0, 0), [(.24, 0), (.18, .06), (.06, .09)], STONE2, sides=9, smooth=False)
    m.lathe('root', (.02, 1.2, 0), [(.15, 0), (.18, .1), (.17, .3), (.13, .36)], '#a87f55', sides=10, smooth=False, paint=lambda p, n, c: tuple(x * (.8 + .4 * grit(round(math.atan2(p.x, p.z) * 3), round(p.y * 14))) for x in c))
    m.lathe('root', (.02, 1.52, 0), [(.3, -.04), (.2, .1), (.08, .24), (0, .3)], '#7f8f56', sides=10, smooth=False)
    m.egg('root', (.02, 1.37, .165), (.055, .06, .02), '#26282c', seg=10, rings=6)
    m.tube('root', [(.02, 1.27, .15), (.02, 1.27, .27)], .013, PALE, sides=5)
    leaves(m, [(-.12, 1.22, .06), (.02, 1.19, .13), (.17, 1.23, .06)], .03, 16, seed=4, size=.05, blooms=.3)
    return m


def o_r_barometro():
    m = M('o_r_barometro')
    m.lathe('root', (0, 0, 0), [(.22, 0), (.2, .06), (.05, .1), (.04, .46)], DARKW, sides=14)
    m.plate('root', [(math.sin(a) * (.2 + .03 * math.cos(a * 5)), .68 + math.cos(a) * (.24 + .03 * math.cos(a * 5))) for a in [i * TAU / 30 for i in range(30)]], .06, WOOD)
    m.lathe('root', (0, .68, .03), [(.165, 0), (.17, .03), (.15, .035)], OCHRE, r3=(90, 0, 0), sides=22, cap=False)
    m.lathe('root', (0, .68, .036), [(.155, 0), (0, .003)], '#f6f1e4', r3=(90, 0, 0), sides=22, cap=False)
    for i, c in enumerate(('#4a5d78', '#7f9ab0', '#a9c8d0', '#f0d48a', '#eaa84a')):  # from storm to sun
        a = (i - 2) * .52
        m.egg('root', (math.sin(a) * .115, .68 + math.cos(a) * .115, .044), (.022, .022, .008), c, seg=8, rings=5)
    m.tube('root', [(0, .68, .052), (-.05, .775, .052)], [.012, .004], RED, sides=5)
    for s in (-1, 1):  # it does have a face
        m.egg('root', (s * .04, .64, .044), (.012, .015, .006), '#26282c', seg=6, rings=5)
    m.tube('root', [(-.035, .6, .046), (0, .588, .047), (.035, .6, .046)], .006, '#26282c', sides=4)
    m.egg('root', (0, .97, 0), (.05, .04, .04), OCHRE, seg=8, rings=6)
    return m


def o_r_trombone():
    m = M('o_r_trombone')
    m.lathe('root', (0, 0, 0), [(.24, 0), (.22, .05), (.04, .08), (.03, .5)], DARKW, sides=12)
    m.tube('root', [(-.12, .48, 0), (0, .52, 0), (.12, .48, 0)], .025, DARKW, sides=6)
    br = '#e0b458'
    for s in (-1, 1):
        m.tube('root', [(s * .07, .2, .08), (s * .07, 1.12, .02)], .017, br, sides=7)
    m.tube('root', [(-.07, .2, .08), (-.05, .14, .085), (.05, .14, .085), (.07, .2, .08)], .017, br, sides=7)
    m.tube('root', [(-.07, .72, .05), (.07, .72, .05)], .012, br, sides=5)
    m.tube('root', [(.07, 1.12, .02), (.07, 1.2, .0), (.2, 1.24, 0), (.26, 1.14, 0), (.26, .86, 0)], [.017, .018, .021, .024, .034], br, sides=8)
    m.lathe('root', (.26, .87, 0), [(.034, 0), (.055, -.12), (.15, -.26), (.14, -.26), (.05, -.12)], br, sides=16)
    m.lathe('root', (-.07, 1.1, .02), [(.018, 0), (.03, .05), (.035, .05), (0, .02)], '#d8d4c8', sides=8)
    m.tube('root', [(.0, .72, .06), (-.1, .56, .1), (-.02, .5, .11)], .016, RED, sides=5)
    return m


PAESE = [w_pozzo, w_posta, w_molo, w_facciata1, w_facciata2, w_facciata3, w_nave, w_portico, w_burcio, w_fonte, w_torre, w_cielo, w_ponteggio, w_catasta,
         o_r_cristallo, o_r_corno, o_r_domande, o_r_cuscino, o_r_pesce, o_r_pentola, o_r_sveglia, o_r_modellino, o_r_lente, o_r_vasetto, o_r_macinino, o_r_burattino, o_r_nidino, o_r_barometro, o_r_trombone]
