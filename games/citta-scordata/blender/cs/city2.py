"""Landmarks and furniture of the other quarters, the workshops and the camps. Same rules as city.py."""
import math
import numpy as np
from .geo import *
from .city import prop, fq, lace, IRONC, BRASSC, COPPERC, STONEC, STONED, BRICKC, ZINCC, WOODC, LACE, GLASSC
GREENI, CREAM, REDI, DARK = 0x2f5546, 0xe4d9be, 0x9a3a2c, 0x20282a
R3 = lambda a: np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
RZ = lambda a: np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])


@prop
def halle(g):
    """One bay of the iron market: 16 x 12 m, roof deck at 6.6 with a glazed lantern. Columns at the corners."""
    for x in (-7.6, 7.6):
        for z in (-5.6, 5.6):
            g.set(GREENI, IRON, smooth=50)
            g.lathe([(.42, 0), (.42, .5), (.24, .62), (.17, .9), (.15, 4.4), (.26, 4.6), (.34, 4.85), (.34, 5.0)], n=10 if not g.lod else 6, at=(x, 0, z))
    for z in (-5.6, 5.6):
        n = 12 if not g.lod else 6
        P = [(-7.4 + 14.8 * i / n, 4.7 + 1.35 * math.sin(math.pi * i / n) ** .6) for i in range(n + 1)]
        g.set(GREENI, IRON)
        for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
            g.quad((xa, ya - .14, z), (xb, yb - .14, z), (xb, yb + .10, z), (xa, ya + .10, z), two=True)
            if not g.lod:
                g.tube((xb, yb, z), (xb, 6.35, z), .03, n=4, caps=False)
        g.box((0, 6.38, z), (15.6, .30, .24))
    for x in (-7.6, 7.6):
        n = 10 if not g.lod else 5
        P = [(-5.4 + 10.8 * i / n, 4.7 + 1.35 * math.sin(math.pi * i / n) ** .6) for i in range(n + 1)]
        for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
            g.quad((x, ya - .14, xa), (x, yb - .14, xb), (x, yb + .10, xb), (x, ya + .10, xa), two=True)
        g.box((x, 6.38, 0), (.24, .30, 11.4))
    g.set(ZINCC, ZINC, smooth=20)
    g.box((0, 6.56, 0), (16, .10, 12))
    g.set(0x54483a, WOOD)
    g.quad((-7.8, 6.49, -5.8), (7.8, 6.49, -5.8), (7.8, 6.49, 5.8), (-7.8, 6.49, 5.8))
    # scalloped valance
    g.set(CREAM, ENAMEL)
    m = 26 if not g.lod else 0
    for i in range(m):
        x = -7.7 + 15.4 * (i + .5) / m
        for z, s in ((6.02, 1), (-6.02, -1)):
            a, b, c, d, e = (x - .29, 6.55, z), (x + .29, 6.55, z), (x + .29, 6.22, z), (x, 6.04, z), (x - .29, 6.22, z)
            g.set(CREAM if i % 2 else REDI, ENAMEL)
            g.quad(a, e, c, b, two=True)
            g.quad(e, d, d, c, two=True)
    # lantern
    g.set(GREENI, IRON)
    for z in (-3.6, 0, 3.6):
        for s in (-1, 1):
            g.tube((s * 2.2, 6.6, z), (0, 8.1, z), .05, n=4)
    g.tube((0, 8.1, -3.8), (0, 8.1, 3.8), .06, n=5)
    g.set(0x9fc4c0, GLASS, smooth=10)
    for s in (-1, 1):
        for k in range(4 if not g.lod else 1):
            q = 4 if not g.lod else 1
            z0, z1 = -3.6 + 7.2 * k / q, -3.6 + 7.2 * (k + 1) / q - .05
            f = ((s * 2.2, 6.62, z0), (s * 2.2, 6.62, z1), (0, 8.08, z1), (0, 8.08, z0))
            g.quad(*(f if s < 0 else f[::-1]), two=True)


@prop
def stall(g):
    """Market stall: trestle, striped awning, baskets."""
    g.set(WOODC, WOOD, smooth=20)
    g.box((0, .84, 0), (2.4, .07, 1.0))
    for x in (-1.05, 1.05):
        for z in (-.4, .4):
            g.box((x, .42, z), (.08, .84, .08))
        g.tube((x, .8, -.45), (x, 2.35, -.45), .03, n=5)
        g.tube((x, .8, .45), (x, 2.05, .55), .03, n=5)
    n = 8
    for i in range(n):
        a, b = -1.3 + 2.6 * i / n, -1.3 + 2.6 * (i + 1) / n
        g.set(REDI if i % 2 else CREAM, CLOTH, smooth=30)
        g.quad((a, 2.42, -.6), (a, 2.05, .75), (b, 2.05, .75), (b, 2.42, -.6), two=True)
        g.quad((a, 2.05, .75), (a, 1.84, .78), (b, 1.84, .78), (b, 2.05, .75), two=True)
    if not g.lod:
        for i, (x, c) in enumerate(((-.8, 0xd88a3a), (-.2, 0x7a9a45), (.4, 0xb8483a), (.95, 0xd8c06a))):
            g.set(0x9a7446, WOOD)
            g.lathe([(.16, .88), (.23, 1.03), (.20, 1.03), (.15, .93)], n=9, at=(x, 0, .05))
            g.set(c, LEAF)
            for k in range(6):
                g.ball((x + .10 * math.cos(k * 2.4), 1.03 + .03 * (k % 2), .05 + .10 * math.sin(k * 2.4)), .065, n=6, m=3)


@prop
def hothouse(g):
    """A greenhouse that stayed where it was built: 12 x 7 m, overgrown."""
    g.set(STONEC, STONE)
    g.box((0, .35, 0), (12, .70, 7), bevel=.05)
    sec = [(3.4, .7), (3.4, 2.7), (2.7, 4.0), (1.5, 4.9), (0, 5.2)]
    n = 6 if not g.lod else 3
    for i in range(n + 1):
        x = -5.8 + 11.6 * i / n
        g.set(CREAM, IRON, smooth=30)
        for (za, ya), (zb, yb) in zip(sec[:-1], sec[1:]):
            for s in (-1, 1):
                g.tube((x, ya, s * za), (x, yb, s * zb), .05, n=4, caps=False)
    rng = np.random.RandomState(4)
    for i in range(n):
        xa, xb = -5.8 + 11.6 * i / n + .05, -5.8 + 11.6 * (i + 1) / n - .05
        for (za, ya), (zb, yb) in zip(sec[:-1], sec[1:]):
            for s in (-1, 1):
                if rng.rand() < .16:
                    continue
                g.set(shade(0x9fc4bd, .8 + .3 * rng.rand()), GLASS, smooth=10)
                f = ((xa, ya, s * za), (xb, ya, s * za), (xb, yb, s * zb), (xa, yb, s * zb))
                g.quad(*(f if s > 0 else f[::-1]), two=True)
    g.set(GREENI, IRON)
    g.tube((-5.9, 5.25, 0), (5.9, 5.25, 0), .07, n=5)
    for k in range(26 if not g.lod else 9):
        a, x, z = rng.rand() * 6.28, -5 + 10 * rng.rand(), -2.6 + 5.2 * rng.rand()
        h = 1.2 + 2.6 * rng.rand()
        d, q = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
        p = np.array([x, .7, z])
        g.set((0x4f7a3a, 0x6f8f45, 0x3f6a44)[k % 3], LEAF, smooth=60)
        w = .22
        g.quad(p - q * w * .3, p + [0, h, 0] + d * .3 - q * w, p + [0, h, 0] + d * .3 + q * w, p + q * w * .3, two=True)
        g.quad(p + [0, h, 0] + d * .3 - q * w, p + [0, h * .85, 0] + d * 1.2, p + [0, h * .85, 0] + d * 1.2, p + [0, h, 0] + d * .3 + q * w, two=True)


@prop
def mill(g):
    """Windmill of the Butte, radius 3 at the foot, 11 m; sails face +Z."""
    g.set(CREAM, STONE, smooth=50)
    n = 18 if not g.lod else 9
    g.lathe([(3.2, 0), (3.2, .5), (2.9, .6), (2.3, 7.4), (2.5, 7.6), (2.5, 7.8)], n=n)
    g.set(0x5a3a2a, WOOD, smooth=40)
    g.lathe([(2.55, 7.8), (2.3, 8.8), (1.5, 9.8), (.5, 10.5), (.05, 10.7)], n=n)
    g.set(0x3a2a20, WOOD)
    g.box((0, 1.2, 3.02), (1.1, 2.2, .2))
    g.new_piece()
    g.set(GLASSC, WINDOW)
    for y, z in ((4.0, 2.72), (6.0, 2.53)):
        fq(g, -.35, .35, y, y + .9, z + .08)
    g.set(0x4a3426, WOOD)
    g.tube((0, 8.6, 2.0), (0, 8.7, 3.5), .16, n=7)
    for k in range(4):
        a = .5 + k * math.pi / 2
        d, q = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        c = np.array([0, 8.7, 3.4])
        g.set(0x4a3426, WOOD)
        g.tube(c, c + d * 5.6, .08, .05, n=5)
        g.set(0xcdbf9c, CLOTH)
        for i in range(5 if not g.lod else 1):
            m = 5 if not g.lod else 1
            u0, u1 = 1.0 + 4.4 * i / m, 1.0 + 4.4 * (i + 1) / m - .06
            if i == 2 and k == 1:
                continue
            g.quad(c + d * u0, c + d * u1, c + d * u1 + q * 1.15, c + d * u0 + q * 1.15, two=True)


@prop
def belfry(g):
    """What the Bordone left: an open stone tower, 6 x 6 x 15, with the empty beam."""
    g.set(STONEC, STONE, smooth=15)
    for x in (-2.5, 2.5):
        for z in (-2.5, 2.5):
            g.box((x, 5.2, z), (1.0, 10.4, 1.0), bevel=.06)
            g.box((x, 5.3, z), (1.2, .3, 1.2))
    g.box((0, 10.7, 0), (6.4, .7, 6.4), bevel=.08)
    g.box((0, .3, 0), (6.4, .6, 6.4), bevel=.06)
    for s in (-1, 1):
        for a in (0, math.pi / 2):
            r = R3(a)
            for k in range(6 if not g.lod else 3):
                m = 6 if not g.lod else 3
                t = math.pi * (k + .5) / m
                p = r @ np.array([math.cos(t) * 2.2, 9.0 + math.sin(t) * 1.2, s * 2.5])
                g.box(tuple(p), (4.6 / m + .1, .5, .9), rot=r @ RZ(t - math.pi / 2))
    g.set(0x5e4229, WOOD)
    g.box((0, 9.6, 0), (4.4, .4, .5))
    g.set(IRONC, IRON)
    for x in (-.6, .6):
        g.tube((x, 9.5, 0), (x * 1.3, 8.2, .3), .05, n=5)
    g.set(ZINCC, ZINC)
    g.loft([dict(c=(0, 11.05, 0), r=(3.3, 3.3)), dict(c=(0, 12.4, 0), r=(2.2, 2.2)), dict(c=(0, 14.8, 0), r=(.12, .12))], n=4, phase=.5, power=8)


@prop
def shed(g):
    """One bay of the train shed: 24 m span, 8 m deep, crown at 12.5."""
    n = 16 if not g.lod else 8
    A = [(math.cos(math.pi * i / n) * 11.8, 4.6 + math.sin(math.pi * i / n) * 7.9) for i in range(n + 1)]
    for s in (-1, 1):
        g.set(GREENI, IRON, smooth=50)
        g.lathe([(.5, 0), (.5, .6), (.26, .8), (.22, 4.3), (.42, 4.7)], n=9 if not g.lod else 6, at=(s * 11.8, 0, 0))
        g.box((s * 11.8, 4.75, 0), (.4, .3, 8))
    for (xa, ya), (xb, yb) in zip(A[:-1], A[1:]):
        g.set(GREENI, IRON, smooth=30)
        g.quad((xa, ya, .12), (xb, yb, .12), (xb * .94, yb - .62, .12), (xa * .94, ya - .62, .12), two=True)
        g.quad((xb, yb, -.12), (xa, ya, -.12), (xa, ya, .12), (xb, yb, .12), two=True)
        k = abs(xa + xb) / 2
        g.set(0x9fc4c0 if 2.2 < k < 8.4 else ZINCC, GLASS if 2.2 < k < 8.4 else ZINC, smooth=30)
        g.quad((xa, ya + .05, -4), (xb, yb + .05, -4), (xb, yb + .05, 4), (xa, ya + .05, 4), two=True)
    if not g.lod:
        g.set(GREENI, IRON)
        g.tube((-11, 6.4, 0), (11, 6.4, 0), .05, n=4)
        g.tube((0, 6.4, 0), (0, 11.8, 0), .04, n=4)


@prop
def loco(g):
    """A sleeping locomotive, 9 m along z, nose to +Z."""
    g.set(0x24483f, ENAMEL, smooth=50)
    n = 16 if not g.lod else 9
    g.lathe([(.05, -1.6), (.92, -1.6), (.92, 3.3), (.80, 3.5), (.1, 3.6)], n=n, axis='z', at=(0, 2.05, 0))
    g.set(BRASSC, BRASS)
    for z in (-1.2, .4, 2.0, 3.2):
        g.torus((0, 2.05, z), .94, .035, n=n, m=4, axis='z')
    g.lathe([(.30, 2.8), (.34, 3.2), (.24, 3.5), (.05, 3.6)], n=10, at=(0, 0, .8))
    g.set(DARK, IRON)
    g.lathe([(.26, 2.8), (.22, 3.7), (.36, 4.0), (.36, 4.15), (.24, 4.15)], n=11, at=(0, 0, 2.7))
    g.box((0, 1.0, .6), (1.9, .30, 7.2))
    g.box((0, .95, 4.25), (2.3, .5, .25), bevel=.04)
    for x in (-.8, .8):
        g.lathe([(.24, 4.37), (.20, 4.65), (.26, 4.72)], n=9, axis='z', at=(x, .95, 0))
    g.set(0x24483f, ENAMEL)
    g.box((0, 2.3, -2.9), (2.2, 2.4, 2.2), bevel=.05)
    g.set(DARK, IRON)
    g.box((0, 3.62, -2.8), (2.5, .16, 2.8), bevel=.05)
    g.set(GLASSC, GLASS)
    for s in (-1, 1):
        g.box((s * 1.11, 2.85, -2.8), (.03, .7, 1.2))
    for z, r in ((-2.6, .85), (-.6, .85), (1.4, .85), (3.4, .48)):
        for s in (-1, 1):
            g.set(REDI, IRON, smooth=30)
            g.torus((s * .98, r, z), r - .06, .07, n=18 if not g.lod else 9, m=5, axis='x')
            if not g.lod:
                for k in range(5):
                    a = k * math.pi / 5
                    g.tube((s * .98, r - math.cos(a) * r * .9, z - math.sin(a) * r * .9), (s * .98, r + math.cos(a) * r * .9, z + math.sin(a) * r * .9), .035, n=4)
    g.set(0xb9c0c2, BRASS)
    for s in (-1, 1):
        g.tube((s * 1.12, .75, -2.6), (s * 1.12, .75, 1.4), .06, n=5)
        g.lathe([(.05, 2.4), (.26, 2.45), (.26, 3.3), (.05, 3.35)], n=9, axis='z', at=(s * 1.10, .85, 0))
    g.set(0xffdc9a, GLOW)
    g.ball((0, 3.0, 3.45), .17, n=8, m=5)


@prop
def wagon(g):
    """Goods van, 7 m along z."""
    g.set(0x7a4a34, WOOD, smooth=15)
    g.box((0, 2.05, 0), (2.4, 2.1, 6.8), bevel=.04)
    g.set(DARK, IRON)
    g.box((0, .95, 0), (2.0, .2, 6.9))
    g.loft([dict(c=(-1.3, 3.05, 0), r=(.06, 3.5), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(0, 3.35, 0), r=(.06, 3.5), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(1.3, 3.05, 0), r=(.06, 3.5), u=(0, 1, 0), v=(0, 0, 1))], n=4, phase=.5, power=8)
    for s in (-1, 1):
        g.set(0x5e3828, WOOD)
        g.box((s * 1.22, 2.05, 0), (.05, 1.9, 1.7))
        for z in (-2.3, 2.3):
            g.set(DARK, IRON)
            g.torus((s * .95, .45, z), .38, .07, n=14 if not g.lod else 8, m=4, axis='x')
            g.lathe([(.36, -.02), (.36, .02)], n=12, axis='x', at=(s * .95, .45, z))


@prop
def rails(g):
    """8 m of track along z."""
    g.set(0x4a3a2a, WOOD, smooth=10)
    for i in range(10 if not g.lod else 4):
        m = 10 if not g.lod else 4
        g.box((0, .04, -4 + 8 * (i + .5) / m), (2.4, .10, .24))
    g.set(0x8a9296, IRON)
    for x in (-.75, .75):
        g.box((x, .14, 0), (.08, .12, 8))


@prop
def opera(g):
    """Front of the Opera: 42 m wide, 15 high, 5 deep, dome behind. A palace built to hide an organ."""
    g.set(STONEC, STONE, smooth=15)
    g.box((0, .5, 1.5), (42, 1.0, 8), bevel=.08)
    for i in range(4):
        g.box((0, .12 + i * .25, 6.6 - i * .4), (24 - i, .25, .9))
    g.box((0, 8, -1.5), (41, 15, 3), bevel=.05)
    n = 7
    for i in range(n):
        x = -15 + 30 * i / (n - 1)
        w = 3.6
        if i < n - 1:
            xm = x + 2.5
            g.new_piece()
            g.set(GLASSC, WINDOW)
            fq(g, xm - 1.2, xm + 1.2, 7.0, 11.2, .06)
            g.set(shade(STONEC, .5), STONE)
            fq(g, xm - 1.5, xm + 1.5, 1.0, 5.4, .05)
            g.set(BRASSC, BRASS)
            g.box((xm, 11.6, .15), (2.8, .3, .3))
            if not g.lod:
                g.torus((xm, 12.4, .15), .45, .10, n=14, m=5, axis='z')
        g.set(shade(STONEC, 1.06), STONE, smooth=50)
        for y0, h, r in ((1.0, 5.0, .5), (6.5, 5.6, .42)):
            for dx in ((-.0,) if g.lod else (-.52, .52)):
                g.lathe([(r * 1.3, y0), (r * 1.25, y0 + .25), (r, y0 + .4), (r * .88, y0 + h - .6), (r * 1.3, y0 + h - .3), (r * 1.4, y0 + h)], n=9 if not g.lod else 6, at=(x + dx, 0, 1.2))
    g.set(STONEC, STONE, smooth=15)
    g.box((0, 6.25, .8), (33, .5, 2.6), bevel=.06)
    g.box((0, 12.5, .8), (33, .8, 2.6), bevel=.06)
    g.box((0, 14.0, .2), (36, 1.9, 1.6), bevel=.06)
    for s in (-1, 1):
        g.set(STONEC, STONE, smooth=15)
        g.box((s * 18.4, 7.5, 1.0), (5.2, 14, 3.4), bevel=.08)
        g.new_piece()
        g.set(GLASSC, WINDOW)
        fq(g, s * 18.4 - 1.1, s * 18.4 + 1.1, 7, 11, 2.74)
        fq(g, s * 18.4 - 1.1, s * 18.4 + 1.1, 1.6, 5.2, 2.74)
        g.set(STONEC, STONE)
        # gilded tuning forks instead of winged figures
        g.set(BRASSC, BRASS, smooth=50)
        for dx in (-.55, .55):
            g.sweep([(s * 18.4 + dx, 19.2, .8), (s * 18.4 + dx, 16.6, .8), (s * 18.4 + dx * .5, 15.9, .8), (s * 18.4, 15.7, .8)], .17, n=6)
        g.tube((s * 18.4, 15.7, .8), (s * 18.4, 14.4, .8), .2, .28, n=7)
    g.set(0x5d8d7e, COPPER, smooth=60)
    m = 24 if not g.lod else 12
    g.lathe([(9.6, 14.5), (9.6, 16.5), (9.0, 17.2), (8.2, 19.6), (6.2, 22.0), (3.2, 23.6), (1.4, 24.1), (1.4, 25.6), (1.0, 26.2), (.1, 27.4)], n=m, at=(0, 0, -12))
    if not g.lod:
        g.set(BRASSC, BRASS)
        for k in range(12):
            a = k * math.pi / 6
            c, s_ = math.cos(a), math.sin(a)
            g.sweep([(c * 9.1, 17.2, -12 + s_ * 9.1), (c * 8.3, 19.6, -12 + s_ * 8.3), (c * 6.3, 22.05, -12 + s_ * 6.3), (c * 3.3, 23.7, -12 + s_ * 3.3)], .09, n=4)


@prop
def clocktower(g):
    """Station clock: 5 x 5 x 22."""
    g.set(STONEC, STONE, smooth=12)
    g.box((0, 7.5, 0), (5, 15, 5), bevel=.10)
    for y in (4, 8.5, 13):
        g.box((0, y, 0), (5.5, .35, 5.5), bevel=.05)
    g.box((0, 16.6, 0), (5.6, 3.4, 5.6), bevel=.12)
    for a in range(4):
        r = R3(a * math.pi / 2)
        g.xf = np.eye(4)
        g.xf[:3, :3] = r
        g.set(CREAM, ENAMEL)
        g.lathe([(1.3, 2.80), (1.25, 2.86), (.05, 2.86)], n=20 if not g.lod else 10, axis='z', at=(0, 16.6, 0))
        g.set(BRASSC, BRASS)
        g.torus((0, 16.6, 2.86), 1.32, .09, n=20 if not g.lod else 10, m=5, axis='z')
        if not g.lod:
            g.set(DARK, IRON)
            g.box((.0, 17.0, 2.90), (.09, .95, .03))
            g.box((.30, 16.75, 2.90), (.7, .09, .03), rot=RZ(.4))
            for k in range(12):
                t = k * math.pi / 6
                g.box((math.sin(t) * 1.08, 16.6 + math.cos(t) * 1.08, 2.88), (.07, .16, .02), rot=RZ(-t))
        g.new_piece()
        g.set(GLASSC, WINDOW)
        for y in (5.6, 10.2):
            fq(g, -.55, .55, y, y + 1.9, 2.53)
        g.xf = np.eye(4)
    g.set(ZINCC, ZINC)
    g.loft([dict(c=(0, 18.3, 0), r=(3.0, 3.0)), dict(c=(0, 20.4, 0), r=(1.4, 1.4)), dict(c=(0, 22.6, 0), r=(.08, .08))], n=4, phase=.5, power=8)


@prop
def soffieria(g):
    """The Great Blower: the lungs of the city, 54 m. Three bellows, one on the other, in an iron cage."""
    g.set(BRICKC, BRICK, smooth=20)
    n = 8
    g.loft([dict(c=(0, 0, 0), r=(11.5, 11.5)), dict(c=(0, 9, 0), r=(10.5, 10.5))], n=n, phase=.5)
    g.set(STONEC, STONE)
    g.loft([dict(c=(0, 9, 0), r=(11.2, 11.2)), dict(c=(0, 9.9, 0), r=(11.2, 11.2))], n=n, phase=.5)
    for k in range(8):
        a = (k + .5) * math.pi / 4 + math.pi / 8 * 0
        g.xf = np.eye(4)
        g.xf[:3, :3] = R3(a + math.pi / 8)
        g.set(0xff9a4a if k % 2 else 0x33261c, WINDOW if k % 2 else PLAIN)
        g.new_piece()
        fq(g, -1.7, 1.7, 1.6, 6.8, 10.35)
        g.xf = np.eye(4)
    for j, (y, R, H) in enumerate(((10, 8.4, 11), (22, 7.4, 10), (33, 6.2, 9))):
        g.set((0x7a4632, 0x6e3f2e, 0x62382a)[j], CLOTH, smooth=15)
        f = 5 if not g.lod else 3
        g.loft([dict(c=(0, y + H * i / (2 * f), 0), r=(R * (1 if i % 2 == 0 else .80), R * (1 if i % 2 == 0 else .80))) for i in range(2 * f + 1)], n=8, phase=.5)
        g.set(BRASSC, BRASS)
        g.loft([dict(c=(0, y + H, 0), r=(R + .5, R + .5)), dict(c=(0, y + H + .8, 0), r=(R + .5, R + .5))], n=8, phase=.5)
    g.set(DARK, IRON, smooth=30)
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        c, s = math.cos(a), math.sin(a)
        P = [(11 * c, 9.5, 11 * s), (9.4 * c, 22, 9.4 * s), (8.2 * c, 33, 8.2 * s), (6.8 * c, 43, 6.8 * s)]
        g.sweep(P, [.42, .36, .32, .28], n=4)
        b = a + math.pi / 4
        for y, r in ((16, 10.2), (28, 8.8), (38, 7.5)):
            g.tube((r * c, y, r * s), (r * math.cos(b), y, r * math.sin(b)), .16, n=4)
    g.set(COPPERC, COPPER, smooth=50)
    g.lathe([(3.4, 43), (3.0, 45), (1.5, 46.5), (1.2, 49), (2.0, 50.5), (4.2, 53.4), (4.4, 54), (3.6, 53.6), (1.2, 50.8)], n=16 if not g.lod else 8)
    g.set(0xffb050, GLOW)
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        g.ball((11 * math.cos(a), 10.6, 11 * math.sin(a)), .3, n=6, m=4)


@prop
def bigpipe(g):
    """8 m of steam main along x, radius .7, on saddles; axis at 1.2."""
    g.set(COPPERC, COPPER, smooth=60)
    g.lathe([(.70, -4), (.70, 4)], n=14 if not g.lod else 7, axis='x', at=(0, 1.2, 0))
    g.set(DARK, IRON)
    for x in (-3.9, 0, 3.9):
        g.torus((x, 1.2, 0), .73, .08, n=14 if not g.lod else 7, m=4, axis='x')
    for x in (-2.4, 2.4):
        g.box((x, .3, 0), (.5, .6, 1.3), bevel=.05)


@prop
def pillar(g):
    """Brick pillar of the workshops, 1.8 m, 10 m high, with iron straps."""
    g.set(BRICKC, BRICK, smooth=15)
    g.box((0, 5, 0), (1.7, 10, 1.7))
    g.set(STONEC, STONE)
    g.box((0, .35, 0), (2.0, .7, 2.0), bevel=.06)
    g.box((0, 9.6, 0), (2.1, .8, 2.1), bevel=.06)
    g.set(DARK, IRON)
    for y in (2.6, 5.4, 8.0):
        g.box((0, y, 0), (1.8, .18, 1.8))


@prop
def flywheel(g):
    """A great wheel against the wall, 6 m across, facing +Z."""
    g.set(DARK, IRON, smooth=30)
    g.torus((0, 3.3, .5), 2.7, .24, n=28 if not g.lod else 12, m=6, axis='z')
    for k in range(6):
        a = k * math.pi / 3
        g.tube((0, 3.3, .5), (math.cos(a) * 2.6, 3.3 + math.sin(a) * 2.6, .5), .12, n=5)
    g.set(BRASSC, BRASS)
    g.lathe([(.5, .1), (.55, .5), (.4, .9), (.1, 1.0)], n=12, axis='z', at=(0, 3.3, 0))
    g.gear((3.1, 1.2, .5), .95, .24, teeth=14, axis='z')
    g.set(BRICKC, BRICK)
    g.box((0, .3, .4), (3.2, .6, 1.4))


@prop
def boilerwall(g):
    """Row of three furnaces, 9 m wide, 4.4 high."""
    g.set(BRICKC, BRICK, smooth=15)
    g.box((0, 1.6, 0), (9, 3.2, 2.0), bevel=.05)
    for x in (-3, 0, 3):
        g.set(COPPERC, COPPER, smooth=55)
        g.lathe([(.1, -1.2), (1.25, -1.1), (1.25, .9), (1.0, 1.2), (.1, 1.3)], n=16 if not g.lod else 8, axis='z', at=(x, 3.4, 0))
        g.set(DARK, IRON)
        g.box((x, 1.25, 1.02), (1.5, 1.3, .12), bevel=.04)
        g.set(0xff7a2a, GLOW)
        for i in range(3):
            g.box((x, .95 + i * .3, 1.09), (1.0, .08, .02))
        g.set(BRASSC, BRASS)
        g.torus((x, 2.45, 1.05), .22, .04, n=12, m=4, axis='z')
        g.tube((x, 4.6, 0), (x, 6.2, 0), .22, n=8)


@prop
def bench_work(g):
    """Organ builder's bench: pipes in a row, tools, a lamp."""
    g.set(WOODC, WOOD, smooth=15)
    g.box((0, .88, 0), (2.6, .10, .9), bevel=.02)
    for x in (-1.15, 1.15):
        g.box((x, .42, 0), (.14, .84, .8))
    g.box((0, 1.5, -.42), (2.6, 1.1, .05))
    for i in range(7):
        g.set((BRASSC, 0xb9c0c2)[i % 2], BRASS, smooth=50)
        h = .3 + .09 * abs(i - 3)
        g.tube((-.9 + i * .22, 1.15, -.34), (-.9 + i * .22, 1.2 + h, -.34), .04, n=7)
    g.set(DARK, IRON)
    g.box((.8, .97, .1), (.35, .10, .16))
    g.tube((-.5, .95, .15), (-.1, .95, .25), .02, n=5)
    g.set(0xffdc9a, GLOW)
    g.ball((1.05, 1.22, -.1), .09, n=8, m=5)


@prop
def camp(g):
    """A home on the roofs: canvas on poles, stove, crates, a lamp."""
    g.set(0xb98a4e, CLOTH, smooth=25)
    P = lambda x, z: (x, 2.5 - .5 * abs(z) / 1.6 - .12 * math.cos(x * 1.4), z)
    X = (-2, -1, 0, 1, 2)
    for a, b in zip(X[:-1], X[1:]):
        for z0, z1 in ((-1.7, 0), (0, 1.7)):
            g.set(0xb98a4e if a % 2 else 0xa5542f, CLOTH)
            g.quad(P(a, z0), P(a, z1), P(b, z1), P(b, z0), two=True)
    g.set(WOODC, WOOD)
    for x in (-2, 2):
        for z in (-1.7, 1.7):
            g.tube((x, 0, z), (x, P(x, z)[1] + .15, z), .045, n=5)
    g.set(DARK, IRON, smooth=40)
    g.lathe([(.28, .12), (.34, .3), (.32, .8), (.12, .95)], n=11, at=(1.3, 0, -1.0))
    g.tube((1.3, .9, -1.0), (1.3, 3.1, -1.0), .07, n=7)
    g.set(0xff8a3a, GLOW)
    g.box((1.3, .5, -.66), (.24, .16, .03))
    g.set(0x7a4a5a, CLOTH)
    g.box((-1.2, .30, -1.0), (1.4, .30, .8), bevel=.10)
    g.set(0x9a7446, WOOD)
    g.box((-1.3, .3, .9), (.7, .6, .6), bevel=.03)
    g.box((.2, .22, 1.1), (.5, .44, .5), bevel=.03)
    g.set(0xffdc9a, GLOW)
    g.ball((0, 2.15, 0), .11, n=8, m=5)


@prop
def ear(g):
    """Listening post: a great brass ear on a turntable, facing +Z."""
    g.set(DARK, IRON, smooth=40)
    for k in range(3):
        a = k * 2.094 + .5
        g.tube((math.cos(a) * .9, 0, math.sin(a) * .9), (0, 1.5, 0), .05, n=5)
    g.lathe([(.12, 1.4), (.24, 1.5), (.24, 1.66), (.10, 1.74)], n=10)
    g.set(BRASSC, BRASS, smooth=60)
    n = 16 if not g.lod else 9
    prof = [(.05, -.5), (.09, -.2), (.16, .2), (.32, .6), (.66, 1.0), (1.05, 1.25), (1.0, 1.24), (.60, .98), (.2, .5)]
    c, s = math.cos(-.35), math.sin(-.35)
    g.xf = np.array([[1, 0, 0, 0], [0, c, -s, 2.0], [0, s, c, 0], [0, 0, 0, 1.0]])
    g.lathe(prof, n=n, axis='z')
    g.xf = np.eye(4)
    g.set(COPPERC, COPPER)
    g.sweep([(0, 1.85, -.45), (.1, 1.6, -.75), (.25, 1.35, -.7)], .035, n=6)


@prop
def board(g):
    """Where the roofs leave each other work."""
    g.set(WOODC, WOOD, smooth=15)
    for x in (-.8, .8):
        g.box((x, 1.0, 0), (.09, 2.0, .09))
    g.box((0, 1.45, 0), (1.7, 1.0, .06), bevel=.02)
    rng = np.random.RandomState(2)
    for i in range(7):
        x, y = -.6 + .2 * i, 1.35 + .25 * (rng.rand() - .3)
        g.set((0xefe4c8, 0xe2c98a, 0xd8d2c0)[i % 3], PAPER)
        g.box((x, y, .04 + .004 * i), (.20, .28, .006), rot=RZ(.3 * (rng.rand() - .5)))


@prop
def gate(g):
    """Iron door of a workshop, 3 x 3.6, in a stone frame."""
    g.set(STONEC, STONE, smooth=15)
    for s in (-1, 1):
        g.box((s * 1.75, 1.9, 0), (.5, 3.8, .6), bevel=.05)
    g.box((0, 3.95, 0), (4.2, .5, .7), bevel=.05)
    g.set(0x3d4d55, IRON)
    for s in (-1, 1):
        g.box((s * .75, 1.8, .05), (1.46, 3.5, .14), bevel=.03)
        g.set(BRASSC, BRASS)
        g.box((s * .16, 1.7, .16), (.06, .6, .08))
        g.set(0x3d4d55, IRON)
    g.set(BRASSC, BRASS, smooth=50)
    for dx in (-.13, .13):
        g.tube((dx, 3.6, .40), (dx, 4.1, .40), .035, n=6)
    g.tube((0, 3.35, .40), (0, 3.6, .40), .035, n=6)
    g.box((0, 3.6, .40), (.33, .07, .07))


@prop
def hedge(g):
    """16 m of vine on wires, 1.2 m high, along x."""
    g.set(0x6a4a30, WOOD)
    n = 9 if not g.lod else 3
    for i in range(n):
        x = -7.8 + 15.6 * i / (n - 1)
        g.box((x, .65, 0), (.09, 1.3, .09))
    rng = np.random.RandomState(6)
    m = 90 if not g.lod else 18
    k = 1 if not g.lod else 2.3
    for i in range(m):
        x, y, z = -7.8 + 15.6 * (i + rng.rand()) / m, .45 + .75 * rng.rand(), .22 * (rng.rand() - .5)
        a, r = rng.rand() * 6.28, .20 * k
        c, s = math.cos(a) * r, math.sin(a) * r * .8
        g.set((0x5d7a34, 0x7a8f3f, 0x8a5a34)[i % 3], LEAF, smooth=60)
        g.quad((x - c, y - s, z), (x + s, y - c * .8, z + .14), (x + c, y + s, z), (x - s, y + c * .8, z - .1), two=True)
    if not g.lod:
        g.set(0x4a2a5a, LEAF)
        for i in range(16):
            g.ball((-7.5 + i, .55 + .3 * (i % 3) / 2, .2 * (1 if i % 2 else -1)), .09, n=5, m=3)


@prop
def archwall(g):
    """8 m of cellar wall, 10.5 high, facing +Z: a blind brick arch between stone piers, pipes, a furnace grate glowing low."""
    n = 12 if not g.lod else 5
    g.set(BRICKC, BRICK, smooth=20)
    g.quad((-3.4, 0, .06), (3.4, 0, .06), (3.4, 9, .06), (-3.4, 9, .06))
    P = [(math.cos(math.pi * i / n) * 3.3, 5.2 + math.sin(math.pi * i / n) * 3.3) for i in range(n + 1)]
    g.set(STONED, STONE)
    for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
        k = 1.14
        o = lambda x, y: (x * k, 5.2 + (y - 5.2) * k)
        (ua, va), (ub, vb) = o(xa, ya), o(xb, yb)
        g.quad((xa, ya, .7), (ua, va, .7), (ub, vb, .7), (xb, yb, .7), two=True)
        g.quad((xa, ya, .06), (xa, ya, .7), (xb, yb, .7), (xb, yb, .06), two=True)
    g.set(shade(BRICKC, .85), BRICK)
    for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
        g.quad((xb * 1.14, 5.2 + (yb - 5.2) * 1.14, .55), (xa * 1.14, 5.2 + (ya - 5.2) * 1.14, .55), (xa * 1.14, 10.5, .55), (xb * 1.14, 10.5, .55), two=True)
    g.set(STONEC, STONE)
    for s in (-1, 1):
        g.box((s * 3.75, 2.6, .4), (.75, 5.2, .9), bevel=.04)
        g.box((s * 3.75, 5.3, .4), (.95, .4, 1.1), bevel=.04)
        g.box((s * 3.75, .35, .4), (.95, .7, 1.1), bevel=.04)
        g.box((s * 3.87, 8, .3), (.3, 5, .6))
    g.set(COPPERC, COPPER, smooth=60)
    g.tube((-4, 4.3, .5), (4, 4.3, .5), .16, n=8 if not g.lod else 5)
    g.tube((-4, 3.75, .45), (4, 3.75, .45), .09, n=6 if not g.lod else 4)
    g.tube((1.8, 4.3, .5), (1.8, 0, .5), .12, n=7 if not g.lod else 4)
    g.set(BRASSC, BRASS)
    if not g.lod:
        g.torus((1.8, 1.4, .72), .24, .035, n=12, m=4, axis='z')
        g.tube((1.8, 1.4, .5), (1.8, 1.4, .74), .03, n=5)
    g.set(0x20282a, IRON)
    g.box((-1.2, 1.0, .12), (1.7, 1.3, .16), bevel=.03)
    g.set(0xff7a2a, GLOW)
    for i in range(4):
        g.box((-1.2, .62 + i * .25, .21), (1.3, .07, .02))


@prop
def truss(g):
    """Iron girder on the ceiling, 16 m along x, hung at y 0 (top)."""
    g.set(0x3b4a48, IRON)
    g.box((0, -.12, 0), (16, .24, .5))
    g.box((0, -1.4, 0), (16, .18, .4))
    n = 8 if not g.lod else 4
    for i in range(n):
        a, b = -8 + 16 * i / n, -8 + 16 * (i + 1) / n
        g.tube((a, -.2, 0), ((a + b) / 2, -1.35, 0), .07, n=4)
        g.tube(((a + b) / 2, -1.35, 0), (b, -.2, 0), .07, n=4)


@prop
def pipesrack(g):
    """8 m of pipes stacked upright on a wall, like the back of an organ: the hall under the Opera is lined with them. Faces +Z."""
    rng = np.random.RandomState(3)
    n = 13 if not g.lod else 7
    for i in range(n):
        u = (i + .5) / n
        x = -4 + 8 * u
        h = 7.5 + 7.5 * abs(2 * u - 1) ** .8
        r = .27 if not g.lod else .5
        g.set((0xb9a070, 0xa8aeb0, 0xc0a060)[i % 3], BRASS, smooth=60)
        g.lathe([(.05, 0), (r * .8, 1.3), (r, 1.5), (r, h), (r * .8, h)], n=9 if not g.lod else 5, at=(x, 1.2, .5))
        g.set(0x14100c, PLAIN)
        g.box((x, 3.0, .5 + r), (r * 1.1, .28, .03))
    g.set(0x5a3524, WOOD)
    g.box((0, .7, .5), (8, 1.4, 1.2), bevel=.05)
    g.box((0, 5.4, .75), (8, .3, .3))
