"""Static models: flora and landmarks (mondo), base stations and building pieces (base), items and tools (cose).

    blender -b --factory-startup -P blender/props.py -- <out dir> [mondo|base|cose] [--shots <dir>]
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
import kit  # noqa: E402

G = {'mondo': {}, 'base': {}, 'cose': {}}
R = 'root'


def prop(group, ink=.03):
    def w(fn):
        G[group][fn.__name__] = (fn, ink)
        return fn
    return w


def lerp3(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def clump(m, balls, col, dark, seg=9, rings=7):
    for c, r in balls:
        m.egg(R, c, r, col, seg=seg, rings=rings, paint=lambda p, n, k: mix(rgb(dark), k, max(0, min(1, n.y * .5 + .62))))


def rock(m, c, r, col, dark, seed=1, sub=1, sq=(1, .8, 1)):
    rnd = random.Random(seed)

    def b(bm):
        for v in bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)['verts']:
            q = v.co * rnd.uniform(.82, 1.14)
            v.co = V((c[0] + q.x * r * sq[0], max(-.05, c[1] + q.z * r * sq[1]), c[2] + q.y * r * sq[2]))
    m.part(R, col, b, smooth=False, paint=lambda p, n, k: mix(rgb(dark), k, max(0, min(1, n.y * .55 + .6))))


def bark(a, b):
    return lambda p, n, c: rgb(a) if (math.sin(p.y * 9 + math.atan2(p.x, p.z) * 2) > .55) else c


# ---------------------------------------------------------------- mondo: pastel meadow

@prop('mondo', .045)
def albero1(m):
    m.tube(R, [(0, -.2, 0), (.05, .8, 0), (-.02, 1.7, .03), (.02, 2.4, 0)], [.3, .2, .17, .12], '#9a6a4b', sides=8, paint=bark('#7f5340', 0))
    m.tube(R, [(0, 1.5, 0), (.5, 2.1, .1)], [.1, .06], '#9a6a4b', sides=6)
    clump(m, [((0, 3.1, 0), (1.15, .95, 1.1)), ((.85, 2.65, .25), (.72, .6, .7)), ((-.8, 2.75, -.2), (.75, .65, .72)), ((-.1, 2.6, .8), (.7, .55, .6)), ((.15, 3.75, -.1), (.72, .6, .7))], '#8fcf74', '#4f9a63')


@prop('mondo', .045)
def albero2(m):
    m.tube(R, [(0, -.2, 0), (-.04, 1.2, 0), (0, 2.2, 0)], [.24, .16, .1], '#a97a58', sides=8, paint=bark('#8a5d46', 0))
    clump(m, [((0, 2.3, 0), (.82, .8, .8)), ((.1, 3.2, .05), (.68, .8, .68)), ((-.05, 4.1, 0), (.46, .7, .46))], '#ffb7a8', '#dd7f8d')


@prop('mondo', .04)
def albero3(m):
    m.tube(R, [(0, -.2, 0), (.1, 1, 0), (.02, 2, .1)], [.26, .17, .1], '#8c6a55', sides=8, paint=bark('#6e4f43', 0))
    clump(m, [((0, 2.5, 0), (1.05, .62, 1)), ((.5, 3.05, .2), (.6, .45, .6)), ((-.45, 2.95, -.2), (.62, .5, .6))], '#ffd56b', '#e09a48')


@prop('mondo', .03)
def cespuglio(m):
    clump(m, [((0, .38, 0), (.55, .44, .5)), ((.42, .3, .1), (.36, .32, .34)), ((-.4, .32, -.08), (.38, .34, .36)), ((0, .3, .36), (.36, .3, .3))], '#79bf6d', '#3f8757', seg=8, rings=6)


@prop('mondo', .012)
def bacche(m):
    rnd = random.Random(3)
    for i in range(11):
        a, h = i * 2.4, .2 + .5 * (i % 5) / 5
        r = .52 - (h - .2) * .35
        m.egg(R, (math.cos(a) * r, h + .06, math.sin(a) * r * .9), .075, '#e8475b', seg=7, rings=5)


@prop('mondo', 0)
def erba(m):
    for i in range(5):
        a = i * 2.51
        d = (math.cos(a) * .12, math.sin(a) * .12)
        h = .34 + .12 * (i % 3)
        w = .035

        def b(bm, d=d, h=h, a=a):
            x, z = d
            px, pz = -math.sin(a) * w, math.cos(a) * w
            v = [bm.verts.new(V(p)) for p in ((x - px, 0, z - pz), (x + px, 0, z + pz), (x * 1.7 + px * .6, h * .6, z * 1.7 + pz * .6), (x * 2.6, h, z * 2.6), (x * 1.7 - px * .6, h * .6, z * 1.7 - pz * .6))]
            bm.faces.new(v)
        m.part(R, '#ffffff', b, ink=0, paint=lambda p, n, c: tuple(.62 + .38 * min(1, p.y * 3) for _ in range(3)))


def flower(m, petal, core, h=.36, n=5, r=.1):
    m.tube(R, [(0, 0, 0), (.02, h * .5, 0), (0, h, .02)], [.014, .012, .01], '#5d9a57', sides=4, ink=0)
    for i in range(n):
        a = TAU * i / n
        m.egg(R, (math.cos(a) * r * .8, h + .01, math.sin(a) * r * .8 + .02), (r * .62, .022, r * .62), petal, r3=(0, 0, 0), seg=6, rings=4, ink=.007)
    m.egg(R, (0, h + .025, .02), (r * .45, .035, r * .45), core, seg=6, rings=4, ink=0)


@prop('mondo', .008)
def fiore1(m):
    flower(m, '#ff9db0', '#ffe07a')


@prop('mondo', .008)
def fiore2(m):
    flower(m, '#8fb8ff', '#fff2c0', h=.3, n=6)


@prop('mondo', .008)
def fiore3(m):
    flower(m, '#ffe9a8', '#e58a3a', h=.42, n=7, r=.12)


@prop('mondo', .03)
def sasso1(m):
    rock(m, (0, .32, 0), .62, '#b9b2c4', '#837b98', 2)
    rock(m, (.5, .16, .25), .3, '#c6c0cf', '#837b98', 5)


@prop('mondo', .035)
def sasso2(m):
    rock(m, (0, .6, 0), .95, '#aaa4b8', '#766f8c', 7, sq=(1, 1.05, .85))
    rock(m, (-.75, .25, .2), .45, '#b9b2c4', '#766f8c', 9)


@prop('mondo', .03)
def ceppo(m):
    m.lathe(R, (0, 0, 0), [(.42, -.1), (.3, .12), (.27, .38), (.25, .4)], '#8c6047', sides=9)
    m.lathe(R, (0, .402, 0), [(.23, 0), (.15, .004), (.05, .008)], '#f0cf9c', sides=9, ink=0)


@prop('mondo', .035)
def pastelli(m):
    """Crayons half buried like standing stones."""
    for x, z, h, c, t in ((0, 0, 3.6, '#ef6f6c', 6), (1.1, .5, 2.4, '#5a8fd6', -9), (-1, .6, 1.9, '#f6b545', 12), (.3, -1.0, 2.8, '#54b8a6', -4)):
        m.lathe(R, (x, -.4, z), [(.42, 0), (.42, h), (.3, h + .05), (.24, h + .5), (.12, h + .62)], c, r3=(t * .5, 0, t), sides=10)
        for y in (.3, .84):
            m.lathe(R, (x - math.sin(math.radians(t)) * h * y, h * y - .4, z + math.sin(math.radians(t * .5)) * h * y), [(.435, -.05), (.435, .05)], '#3a3548', r3=(t * .5, 0, t), sides=10, cap=False, ink=0)


# ---------------------------------------------------------------- mondo: paper wood

def paper_cone(m, y, r, h, n, col, dark, rot0=0):
    def b(bm):
        top = bm.verts.new(V((0, y + h, 0)))
        ring = []
        for i in range(n * 2):
            a = TAU * i / (n * 2) + rot0
            k = r if i % 2 == 0 else r * .66
            ring.append(bm.verts.new(V((math.cos(a) * k, y + (0 if i % 2 == 0 else .13), math.sin(a) * k))))
        for i in range(n * 2):
            bm.faces.new((ring[(i + 1) % (n * 2)], ring[i], top))
        bm.faces.new(ring)
    m.part(R, col, b, smooth=False, paint=lambda p, n_, c: mix(rgb(dark), c, max(0, min(1, .5 + n_.x * .5 + n_.y * .25))))


@prop('mondo', .04)
def pino(m):
    m.tube(R, [(0, -.2, 0), (0, 1.4, 0)], [.2, .15], '#a08066', sides=6, smooth=False)
    for i, (y, r, h) in enumerate(((.9, 1.25, 1.5), (1.9, 1.0, 1.3), (2.8, .74, 1.2), (3.6, .46, 1.0))):
        paper_cone(m, y, r, h, 7, '#bfe0c4', '#5e9d8a', i * .4)


@prop('mondo', .04)
def pino2(m):
    m.tube(R, [(0, -.2, 0), (.06, 1.2, 0)], [.17, .13], '#a08066', sides=6, smooth=False)
    for i, (y, r, h) in enumerate(((.8, 1.0, 1.3), (1.6, .78, 1.1), (2.35, .5, 1.0))):
        paper_cone(m, y, r, h, 6, '#e9d9b0', '#b38f68', i * .5)


@prop('mondo', .035)
def betulla(m):
    m.tube(R, [(0, -.2, 0), (.1, 1.5, 0), (-.05, 3.0, .05), (.05, 3.9, 0)], [.19, .14, .11, .05], '#f6f0e4', sides=8, paint=lambda p, n, c: rgb('#4a4458') if math.sin(p.y * 11) > .82 else c)
    rnd = random.Random(11)
    for i in range(20):
        a, y = i * 2.4, 2.2 + (i % 7) * .33
        r = .55 + .55 * math.sin((y - 2.0) * 1.35)
        c = (math.cos(a) * r, y + rnd.uniform(-.1, .1), math.sin(a) * r)
        m.plate(R, [(-.24, -.3), (.24, -.3), (.24, .3), (-.24, .3)], .02, ['#fffaf0', '#fff1c9', '#ffe3a1'][i % 3], at=c, r3=(rnd.uniform(-50, 50), math.degrees(-a) + 90, rnd.uniform(-35, 35)), ink=.018)


@prop('mondo', .03)
def fungo(m):
    m.lathe(R, (0, 0, 0), [(.16, -.05), (.12, .25), (.1, .5)], '#fff3df', sides=9)
    m.lathe(R, (0, .45, 0), [(.1, .0), (.42, -.04), (.4, .08), (.22, .27), (.001, .33)], '#e8685a', sides=12, paint=lambda p, n, c: rgb('#fff3df') if math.sin(math.atan2(p.x, p.z) * 3) * math.sin(p.y * 24) > .55 else c)


@prop('mondo', .035)
def origami(m):
    """A crumpled ball of paper the size of a boulder."""
    rock(m, (0, .7, 0), 1.0, '#fbf3e2', '#c9b99d', 21, sub=2, sq=(1, .9, 1))


# ---------------------------------------------------------------- mondo: watercolour lagoon

@prop('mondo', .04)
def palma(m):
    """A palm that is a paintbrush: lacquered handle, brass ferrule, wet bristles."""
    m.tube(R, [(0, -.3, 0), (.15, 1.2, 0), (.42, 2.5, 0), (.62, 3.3, 0)], [.12, .19, .17, .15], '#d86a4a', sides=9)
    m.tube(R, [(.6, 3.2, 0), (.72, 3.72, 0)], [.19, .22], '#e8c25a', sides=9)
    for i in range(9):
        a = TAU * i / 9
        d = (math.cos(a), math.sin(a))
        k = 1 if i % 2 else 1.2
        m.tube(R, [(.72 + d[0] * .1, 3.66, d[1] * .1), (.78 + d[0] * .75 * k, 4.25, d[1] * .75 * k), (.8 + d[0] * 1.35 * k, 3.75, d[1] * 1.35 * k)], [.12, .2, .02], '#5cc4c9', sides=6, flat=.45, up=(0, 1, 0), paint=lambda p, n, c: mix(rgb('#3a7fc0'), c, max(0, min(1, (p.y - 3.6) * 1.8))))
    m.egg(R, (.75, 4.05, 0), (.3, .45, .3), '#7fd8cf', seg=8, rings=6)


@prop('mondo', .04)
def salice(m):
    m.tube(R, [(0, -.2, 0), (-.12, 1, 0), (.05, 2.2, .05)], [.32, .22, .16], '#7f6a77', sides=8, paint=bark('#675464', 0))
    clump(m, [((0, 2.95, 0), (1.15, .6, 1.1))], '#9adbc0', '#5aa9a0')
    for i in range(12):
        a = TAU * i / 12
        k = 1 + .18 * (i % 3)
        c, s = math.cos(a), math.sin(a)
        m.tube(R, [(c * .8, 3.0, s * .8), (c * 1.35 * k, 2.55, s * 1.35 * k), (c * 1.45 * k, 1.5 - .3 * (i % 2), s * 1.45 * k)], [.18, .17, .02], '#9adbc0', sides=5, flat=.6, paint=lambda p, n, c_: mix(rgb('#4f9fb4'), c_, max(0, min(1, (p.y - 1.2) * .7))))


@prop('mondo', .015)
def canne(m):
    for i in range(6):
        a, r, h = i * 2.4, .1 + .05 * i, 1.0 + .16 * (i % 4)
        x, z = math.cos(a) * r, math.sin(a) * r
        m.tube(R, [(x, -.2, z), (x * 1.3, h, z * 1.3)], [.022, .014], '#8fb873', sides=4, ink=0)
        m.tube(R, [(x * 1.3, h, z * 1.3), (x * 1.38, h + .24, z * 1.38)], [.045, .04], '#9c5f42', sides=6)


@prop('mondo', .02)
def ninfea(m):
    m.lathe(R, (0, .02, 0), [(.001, .0), (.55, .0), (.6, .06)], '#69b98a', sides=12, cap=False)
    m.lathe(R, (0, .0, 0), [(.6, .06), (.55, -.03), (.001, -.03)], '#4c9476', sides=12, cap=False, ink=0)
    for i in range(6):
        a = TAU * i / 6
        m.egg(R, (.1 + math.cos(a) * .13, .14, math.sin(a) * .13), (.07, .11, .05), '#ffc4d6', r3=(0, math.degrees(-a) + 90, 0), seg=6, rings=5, ink=.01)


@prop('mondo', .03)
def conchiglia(m):
    for i in range(7):
        t = i / 6
        a = t * 5.2
        r = .16 + .26 * t
        m.egg(R, (math.cos(a) * r * .9, .24 + .1 * t, math.sin(a) * r * .9), (.13 + .15 * t,) * 3, ['#ffd9c2', '#ffb9a9'][i % 2], seg=8, rings=6)


# ---------------------------------------------------------------- mondo: terracotta quarries

@prop('mondo', .035)
def cactus(m):
    """A cactus made of stacked flowerpots."""
    y = 0
    for i, (r, h) in enumerate(((.42, .55), (.38, .52), (.34, .5), (.28, .42))):
        m.lathe(R, (0, y, 0), [(r * .78, 0), (r, h * .78), (r * 1.14, h * .78), (r * 1.14, h)], '#5faa7c', sides=10, paint=lambda p, n, c: mix(rgb('#3c7a63'), c, .5 + .5 * math.cos(math.atan2(p.x, p.z) * 5)))
        y += h * .92
    m.lathe(R, (.42, .85, 0), [(.12, 0), (.2, .3), (.24, .3), (.24, .42)], '#5faa7c', r3=(0, 0, -20), sides=8)
    m.lathe(R, (-.4, 1.25, 0), [(.1, 0), (.17, .26), (.2, .26), (.2, .36)], '#5faa7c', r3=(0, 0, 24), sides=8)
    flower_at(m, (0, y + .03, 0))


def flower_at(m, c, r=.13, col='#ff8fae'):
    for i in range(6):
        a = TAU * i / 6
        m.egg(R, (c[0] + math.cos(a) * r, c[1], c[2] + math.sin(a) * r), (r * .6, .04, r * .6), col, seg=6, rings=4, ink=.01)
    m.egg(R, (c[0], c[1] + .03, c[2]), r * .5, '#ffe07a', seg=6, rings=5, ink=0)


STRATA = ['#d9784c', '#c4613f', '#e6975f', '#b65239', '#dd8453']


def strata(p, n, c):
    return rgb(STRATA[int((p.y + 100) * 1.3) % 5]) if n.y < .7 else rgb('#eaa870')


@prop('mondo', .07)
def pinnacolo(m):
    m.lathe(R, (0, -1, 0), [(1.7, 0), (1.35, 1.6), (1.5, 2.2), (1.1, 3.6), (1.35, 4.6), (.95, 6), (1.15, 6.7), (.8, 7.4), (.001, 7.5)], '#d9784c', sides=9, smooth=False, paint=strata)


@prop('mondo', .08)
def arco(m):
    pts = [(-4.2, -1.5, 0), (-3.9, 2, .1), (-2.6, 4.8, .2), (0, 6.2, 0), (2.6, 5, -.2), (4, 2.2, 0), (4.4, -1.5, .1)]
    m.tube(R, pts, [1.7, 1.25, 1.1, 1.0, 1.15, 1.3, 1.8], '#d9784c', sides=8, smooth=False, paint=strata)


@prop('mondo', .035)
def argilla(m):
    rock(m, (0, .45, 0), .85, '#e2885b', '#a5503a', 31, sq=(1.1, .8, 1))
    rock(m, (.7, .22, .3), .4, '#eaa870', '#a5503a', 33)


@prop('mondo', .035)
def rame(m):
    rock(m, (0, .55, 0), .9, '#8b7d92', '#5c5168', 41, sq=(1, 1, .9))
    for i, (x, y, z, r) in enumerate(((.45, .8, .5, .2), (-.35, .6, .68, .17), (.1, 1.3, .2, .22), (-.65, .9, .1, .16), (.75, .4, .1, .15))):
        rock(m, (x, y, z), r, '#f08a4b', '#b5502f', 50 + i, sub=1)


@prop('mondo', .07)
def anfora(m):
    """Landmark: an amphora big enough to walk under, cracked and planted in the canyon."""
    m.lathe(R, (0, -1.5, 0), [(1.4, 0), (3.4, 2.6), (4.2, 5.6), (3.6, 8.4), (1.8, 10.2), (1.5, 12), (2.2, 12.6), (2.2, 13.1), (1.3, 13.1), (1.1, 11.5)], '#d5714a', r3=(8, 0, -11), sides=16,
            paint=lambda p, n, c: rgb('#3f3140') if 5.0 < p.y < 5.5 or 7.6 < p.y < 8.0 or (5.5 < p.y < 7.6 and math.sin(math.atan2(p.x, p.z) * 8 + (p.y > 6.5) * 3.1) > .4) else (rgb('#f0b78a') if 9.2 < p.y < 9.7 else c))
    for sx in (-1, 1):
        m.tube(R, [(sx * 1.7 + 1.9, 10.3, .8), (sx * 4.0 + 1.6, 10.2, .8), (sx * 3.9 + 1.2, 7.6, .5)], [.42, .45, .4], '#d5714a', sides=7)


# ---------------------------------------------------------------- mondo: charcoal mountain

@prop('mondo', .04)
def tizzone(m):
    def ember(p, n, c):
        return rgb('#ff7a2e') if math.sin(p.y * 5 + math.atan2(p.x, p.z) * 3) > .93 else c
    m.tube(R, [(0, -.3, 0), (.12, 1.1, 0), (-.05, 2.3, .08), (.15, 3.4, 0)], [.34, .24, .17, .03], '#3d3747', sides=7, smooth=False, paint=ember)
    for a, y, l in ((.4, 1.3, 1.1), (2.6, 1.8, 1.0), (4.4, 2.3, .85), (1.5, 2.7, .7)):
        c, s = math.cos(a), math.sin(a)
        m.tube(R, [(0, y, 0), (c * l * .6, y + .35, s * l * .6), (c * l, y + 1.0, s * l)], [.11, .08, .015], '#453e50', sides=5, smooth=False, paint=ember)


@prop('mondo', .05)
def basalto(m):
    for i, (x, z, h) in enumerate(((0, 0, 2.9), (.78, .1, 2.0), (-.76, .15, 2.3), (.36, .72, 1.3), (-.4, .75, 1.7), (.4, -.68, 2.4), (-.4, -.66, 1.2))):
        m.lathe(R, (x, -.4, z), [(.45, 0), (.45, h), (.4, h + .05)], ['#5a5368', '#4c465a', '#655d74'][i % 3], sides=6, smooth=False)


@prop('mondo', .035)
def carbone(m):
    rock(m, (0, .5, 0), .85, '#37313f', '#1f1b28', 61)
    rock(m, (.65, .25, .3), .4, '#443d4e', '#1f1b28', 62)
    for i, (x, y, z) in enumerate(((.3, .8, .55), (-.4, .55, .6), (0, 1.05, 0))):
        rock(m, (x, y, z), .15, '#ff8a3a', '#e0471d', 70 + i)


@prop('mondo', .03)
def cristallo(m):
    for i, (x, z, h, t) in enumerate(((0, 0, 1.7, 0), (.4, .1, 1.1, -18), (-.38, .15, 1.2, 16), (.05, -.38, .9, 5), (.1, .4, .8, -6))):
        m.lathe(R, (x, -.1, z), [(.16, 0), (.22, h * .6), (.001, h)], '#b79bff', r3=(z * 40, 0, t), sides=6, smooth=False, flag=.75, paint=lambda p, n, c: mix(rgb('#7f5be0'), rgb('#e6dcff'), max(0, min(1, p.y * .7))))


@prop('mondo', .08)
def organo(m):
    """Landmark: organ pipes growing out of the volcano. The dragon's nest."""
    for i in range(13):
        a = -1.25 + 2.5 * i / 12
        h = 6 + 5.5 * (1 - abs(i - 6) / 6) + (i % 2) * .8
        x, z = math.sin(a) * 7, -math.cos(a) * 7 + 3
        m.lathe(R, (x, -1, z), [(.5, 0), (.62, 1.2), (.62, h), (.56, h), (.5, h - .4)], ['#c9a15a', '#8f8aa3', '#b07a4a'][i % 3], sides=10)
        m.box(R, (x * .93, 1.9, z + .55 * math.cos(a)), (.5, .35, .12), '#2b2438', r3=(0, math.degrees(-a), 0), bevel=0, ink=0)


# ---------------------------------------------------------------- mondo: the White

@prop('mondo', .035)
def abetebianco(m):
    m.tube(R, [(0, -.2, 0), (0, 1.2, 0)], [.17, .13], '#c9c4d6', sides=6, smooth=False)
    for i, (y, r, h) in enumerate(((.8, 1.15, 1.5), (1.8, .9, 1.35), (2.75, .6, 1.3))):
        paper_cone(m, y, r, h, 8, '#ffffff', '#c4cde2', i * .37)


@prop('mondo', .04)
def ghiaccio(m):
    for i, (x, z, h, t) in enumerate(((0, 0, 2.6, 4), (.7, .2, 1.7, -14), (-.65, .1, 1.9, 13), (.2, -.6, 1.3, -4), (-.2, .6, 1.2, 8))):
        m.lathe(R, (x, -.2, z), [(.3, 0), (.34, h * .5), (.001, h)], '#dfeefc', r3=(z * 18, 0, t), sides=5, smooth=False, paint=lambda p, n, c: mix(rgb('#a9c6ea'), rgb('#ffffff'), max(0, min(1, p.y * .5))))


@prop('mondo', .05)
def porta(m):
    """Landmark: the kitchen door, standing alone in the snow."""
    for sx in (-1, 1):
        m.box(R, (sx * .95, 1.6, 0), (.24, 3.6, .3), '#f3ead8')
    m.box(R, (0, 3.45, 0), (2.4, .28, .34), '#f3ead8')
    m.box(R, (0, 1.65, 0), (1.66, 3.3, .1), '#79a7b8')
    for y in (.9, 2.4):
        for sx in (-1, 1):
            m.box(R, (sx * .4, y, .06), (.55, 1.05, .06), '#8fbccb', ink=.02)
    m.egg(R, (.66, 1.55, .14), .09, '#e8c25a', seg=8, rings=6, ink=.015)
    for i in range(5):  # height marks pencilled on the frame, one per birthday
        m.box(R, (-.95, .9 + i * .3, .156), (.18, .025, .01), '#4a4458', bevel=0, ink=0)


# ---------------------------------------------------------------- mondo: landmarks everywhere

@prop('mondo', .06)
def casa(m):
    """Lina's house: tall, narrow, crooked, attic window lit."""
    m.box(R, (0, 2.4, 0), (5, 5.2, 4.4), '#f7e6c8', bevel=.06, taper=.97)
    m.box(R, (0, .15, 0), (5.3, .6, 4.7), '#a89bb0', bevel=.05)

    def roof(bm):
        A = [(-2.95, 4.75, -2.6), (2.95, 4.75, -2.6), (2.95, 4.75, 2.6), (-2.95, 4.75, 2.6), (-.15, 8.6, -2.35), (.15, 8.6, -2.35), (.15, 8.6, 2.35), (-.15, 8.6, 2.35)]
        v = [bm.verts.new(V(p)) for p in A]
        for f in ((3, 2, 1, 0), (0, 4, 7, 3), (2, 6, 5, 1), (4, 5, 6, 7), (3, 7, 6, 2), (1, 5, 4, 0)):
            bm.faces.new([v[i] for i in f])
    m.part(R, '#d8574a', roof, smooth=False, paint=lambda p, n, c: c if abs(n.z) < .5 else rgb('#f7e6c8'))
    for k in range(6):
        for sx in (-1, 1):
            t = k / 6
            m.box(R, (sx * (2.95 - 2.8 * t - .2), 4.95 + 3.85 * t, 0), (.12, .2, 5.3), '#b8413c', r3=(0, 0, sx * 36), bevel=0, ink=0)
    m.box(R, (1.5, 7.6, -1), (.7, 2.4, .7), '#a87f70')
    m.box(R, (1.5, 8.8, -1), (.9, .2, .9), '#8a6258')
    m.box(R, (0, 1.25, 2.24), (1.25, 2.3, .14), '#3f7f8c', bevel=.03)
    m.egg(R, (.42, 1.2, 2.36), .07, '#e8c25a', seg=8, rings=6, ink=.02)
    m.box(R, (0, .3, 2.75), (1.8, .28, .9), '#a89bb0', bevel=.03)
    for x, y in ((-1.6, 1.6), (1.6, 1.6), (-1.5, 3.7), (1.5, 3.7), (0, 3.7)):
        m.box(R, (x, y, 2.2), (.95, 1.1, .12), '#8ec5d6' if y < 3 else '#ffe9a8', bevel=.02, flag=.75 if y > 3 else 1)
        m.box(R, (x, y, 2.29), (.07, 1.1, .05), '#fff7e6', bevel=0, ink=0)
        m.box(R, (x, y, 2.29), (.95, .07, .05), '#fff7e6', bevel=0, ink=0)
        m.box(R, (x, y - .62, 2.3), (1.15, .12, .25), '#fff7e6', bevel=.01, ink=.02)
    m.lathe(R, (0, 6.3, 2.42), [(.001, 0), (.62, 0), (.62, .1), (.001, .1)], '#ffd76a', r3=(90, 0, 0), sides=16, flag=.5, ink=.03)
    m.box(R, (0, 6.3, 2.55), (.06, 1.2, .05), '#fff7e6', bevel=0, ink=0)
    m.box(R, (0, 6.3, 2.55), (1.2, .06, .05), '#fff7e6', bevel=0, ink=0)


@prop('mondo', .08)
def matita(m):
    """Landmark: a pencil as tall as a tower, driven into the hill by its point's other end."""
    m.lathe(R, (0, -2, 0), [(1.5, 0), (1.5, 2.2)], '#f29aa4', r3=(6, 0, 9), sides=12)
    m.lathe(R, (-.33, .15, .22), [(1.58, 0), (1.58, 1.3), (1.5, 1.3)], '#d9dfe8', r3=(6, 0, 9), sides=12)
    m.lathe(R, (-.53, 1.4, .36), [(1.45, 0), (1.45, 13)], '#f4bf3f', r3=(6, 0, 9), sides=6, smooth=False)
    m.lathe(R, (-2.55, 14.25, 1.72), [(1.45, 0), (.45, 2.7)], '#f0c795', r3=(6, 0, 9), sides=6, smooth=False)
    m.lathe(R, (-2.97, 16.85, 2.0), [(.46, 0), (.03, 1.3)], '#3a3548', r3=(6, 0, 9), sides=6, smooth=False)


@prop('mondo', .08)
def calamaio(m):
    """Landmark: an inkwell lighthouse with a quill for a mast."""
    m.lathe(R, (0, -1, 0), [(3.4, 0), (3.6, 1), (3.5, 4.4), (2.6, 5.4), (1.5, 5.8), (1.5, 7), (1.9, 7.1), (1.9, 7.6), (1.3, 7.6), (1.2, 6)], '#4f74b8', sides=14, paint=lambda p, n, c: rgb('#8fb4e6') if 2.0 < p.y < 2.6 else c)
    m.tube(R, [(.3, 5, 0), (1, 9, .2), (2.4, 13, .4), (4.4, 16.4, .4)], [.16, .14, .1, .03], '#fff7e6', sides=7)
    for i in range(9):
        t = i / 8
        c = lerp3((1.2, 9.6, .2), (4.3, 16.2, .4), t)
        for sx in (-1, 1):
            m.plate(R, [(0, -.35), (sx * (1.25 - t * .7), .25), (sx * (1.2 - t * .7), .75), (0, .5)], .06, '#fff7e6' if i % 3 else '#ffc4d6', at=c, r3=(0, 20, -26), ink=.03)
    m.egg(R, (0, 6.75, 0), (1.2, .2, 1.2), '#2b2440', ink=0, seg=12, rings=6)


@prop('mondo', .06)
def barca(m):
    """Landmark: a paper boat run aground, made from a page of the notebook."""
    def b(bm):
        A = {'k0': (0, -.4, -2.6), 'k1': (0, -.4, 2.6), 'pl': (-2.1, 2.2, 0), 'pr': (2.1, 2.2, 0), 'b': (0, 2.9, -5.4), 'f': (0, 2.9, 5.4), 't': (0, 5.6, 0), 'm0': (0, 1.8, -2.6), 'm1': (0, 1.8, 2.6)}
        v = {k: bm.verts.new(V(p)) for k, p in A.items()}
        for f in (('b', 'pl', 'k0'), ('k0', 'pl', 'k1'), ('k1', 'pl', 'f'), ('k0', 'pr', 'b'), ('k1', 'pr', 'k0'), ('f', 'pr', 'k1'), ('b', 'm0', 'pl'), ('pl', 'm1', 'f'), ('pr', 'm0', 'b'), ('f', 'm1', 'pr'), ('pl', 'm0', 't'), ('t', 'm1', 'pl'), ('t', 'm0', 'pr'), ('pr', 'm1', 't')):
            bm.faces.new([v[k] for k in f])
    m.part(R, '#fffaf0', b, smooth=False, paint=lambda p, n, c: mix(rgb('#c8d3e6'), c, max(0, min(1, .55 + n.y * .3 + n.x * .35))))
    for i in range(5):
        for sx in (-1, 1):
            m.tube(R, [(sx * (.55 + i * .16), .25 + i * .36, -2.4 - i * .3), (sx * (.75 + i * .27), .25 + i * .36, 0), (sx * (.55 + i * .16), .25 + i * .36, 2.4 + i * .3)], .025, '#8fb4e6', sides=3, ink=0)


@prop('mondo', .035)
def lume(m):
    """The Lights Lina left in each region: relighting one brings the colour back."""
    m.lathe(R, (0, -.1, 0), [(.95, 0), (.9, .25), (.6, .32), (.55, .5)], '#8b83a0', sides=8, smooth=False)
    m.tube(R, [(0, .4, 0), (0, 2.6, 0)], [.13, .1], '#4b3f5c', sides=8)
    m.tube(R, [(0, 2.5, 0), (.12, 3.0, 0), (.55, 3.15, 0), (.75, 2.9, 0)], [.09, .07, .06, .05], '#4b3f5c', sides=7)
    m.lathe(R, (.75, 2.05, 0), [(.12, .78), (.3, .66), (.34, .62), (.26, .6)], '#e8b64c', sides=8, smooth=False)
    m.lathe(R, (.75, 2.05, 0), [(.26, .0), (.26, .04), (.1, .1)], '#e8b64c', sides=8, smooth=False)
    for i in range(4):
        a = TAU * i / 4 + .4
        m.tube(R, [(.75 + math.cos(a) * .24, 2.07, math.sin(a) * .24), (.75 + math.cos(a) * .28, 2.68, math.sin(a) * .28)], .02, '#e8b64c', sides=4, ink=.012)


# ---- giant household things around the arenas
@prop('mondo', .06)
def forbicione(m):
    """Dressmaker shears driven into the ground, tall as a house."""
    for sx in (-1, 1):
        m.plate(R, [(-.34, -.6), (.3, -.6), (.42, 1.2), (.2, 3.1), (-.12, 3.1), (-.3, 1.2)], .16, '#dfe6ee', at=(sx * .3, 0, sx * .09), r3=(0, 0, sx * 13))
        c = Vector((sx * -.95, 4.35, sx * .09))
        m.tube(R, [(sx * -.33, 2.95, sx * .09), (sx * -.62, 3.5, sx * .09)], [.2, .19], '#e2574c', sides=8)
        m.tube(R, [c + Vector((math.cos(a) * .62, math.sin(a) * .85, 0)) for a in [TAU * i / 14 for i in range(15)]], .19, '#e2574c', sides=8)
    m.lathe(R, (0, 2.3, -.24), [(.001, 0), (.2, 0), (.2, .48), (.001, .5)], '#f3cf55', r3=(90, 0, 0), sides=12)


@prop('mondo', .05)
def rocchetto(m):
    """A cotton reel the size of a barrel."""
    m.lathe(R, (0, -.1, 0), [(.95, 0), (1.0, .12), (.95, .3), (.5, .42)], '#d79a5d', sides=16)
    m.lathe(R, (0, .3, 0), [(.6, 0), (.86, .12), (.88, .6), (.86, 1.05), (.6, 1.2)], '#4fa3c7', sides=16, paint=lambda p, n, c: mix(c, rgb('#2f7295'), .8) if int(p.y * 16) % 2 else c)
    m.lathe(R, (0, 1.45, 0), [(.5, 0), (.95, .12), (1.0, .3), (.95, .42), (.2, .42), (.18, .3)], '#d79a5d', sides=16)
    m.tube(R, [(.86, 1.1, .1), (1.25, .5, .3), (1.5, .06, .8), (2.3, .05, .7), (2.7, .05, 1.3)], .045, '#4fa3c7', sides=5, ink=.02)


@prop('mondo', .06)
def cuscini(m):
    """A heap of pillows with buttons and piping."""
    for (c, r, col, r3) in (((-.7, .5, .1), (1.25, .5, .95), '#f2a65a', (4, 12, 6)), ((.95, .48, -.2), (1.1, .46, .9), '#7fc4b4', (-6, -24, -8)), ((.1, 1.25, -.1), (1.1, .42, .85), '#e97f82', (6, 40, 4)), ((.05, 1.95, 0), (.8, .36, .7), '#9aa5e3', (-5, 10, -7))):
        e = Ellip(c, r, r3)

        def b(bm, e=e):
            for v in bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=10, radius=1)['verts']:
                x, y, z = v.co.x, v.co.y, v.co.z
                k = max(abs(x), abs(y), 1e-3) / max(math.hypot(x, y), 1e-3)
                f = 1 + (1 / k - 1) * .75 * (1 - abs(z)) ** .5
                q = e.m @ Vector((x * f * e.r.x, z * e.r.y * (1 - .28 * max(0, 1 - 4 * math.hypot(x, y))), y * f * e.r.z)) + e.c
                v.co = V(q)
        m.part(R, col, b, paint=lambda p, n, k_, e=e: rgb('#fff6e6') if abs((e.inv @ (p - e.c)).y) < e.r.y * .13 else k_)
        m.egg(R, e.m @ Vector((0, e.r.y * .76, 0)) + e.c, .11, '#fff6e6', seg=8, rings=6, ink=.02)


@prop('mondo', .05)
def candela(m):
    """A candle stub, still warm."""
    m.lathe(R, (0, -.1, 0), [(1.25, 0), (1.45, .14), (1.4, .26), (.7, .2)], '#e8b64c', sides=16)
    m.lathe(R, (0, .1, 0), [(.62, 0), (.6, 1.9), (.52, 2.05), (.3, 1.98)], '#fff4dc', sides=14)
    for a, h, l in ((.4, 2.0, .9), (1.9, 1.98, 1.3), (3.3, 2.02, .7), (4.7, 1.97, 1.1)):
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.tube(R, [d * .56 + Vector((0, h, 0)), d * .66 + Vector((0, h - .3, 0)), d * .64 + Vector((0, h - l, 0))], [.1, .11, .14], '#fff9ea', sides=6)
    m.tube(R, [(0, 2.0, 0), (.02, 2.3, .02)], .05, '#3a3548', sides=5, ink=.02)
    m.lathe(R, (.02, 2.25, .02), [(.001, 0), (.2, .22), (.16, .5), (.001, .95)], '#ffd65a', sides=8, ink=0, flag=.5, paint=lambda p, n, c: rgb('#fff6c8') if p.y < 2.6 else rgb('#ffb038'))


@prop('mondo', .05)
def cubi(m):
    """Three building blocks and what they are holding up."""
    for c, s, r, a, b in (((-.75, .7, 0), 1.45, 8, '#e2574c', '#ffd45a'), ((.95, .7, .3), 1.45, -20, '#4fa3c7', '#fff6e6'), ((.05, 2.08, .1), 1.35, 32, '#7fb85e', '#fff6e6')):
        m.box(R, c, (s, s, s), a, r3=(0, r, 0), bevel=.09)
        M = Matrix.Rotation(math.radians(r), 3, 'Y')
        for k in range(4):
            q = Matrix.Rotation(math.radians(r + 90 * k), 3, 'Y')
            o = Vector(c) + q @ Vector((0, 0, s / 2 + .005))
            m.box(R, o, (s * .74, s * .74, .03), b, r3=(0, r + 90 * k, 0), bevel=0, ink=0)
            if k % 2:
                m.lathe(R, o, [(.001, 0), (s * .2, 0), (s * .2, .05), (.001, .05)], a, r3=(90, r + 90 * k, 0), sides=14, ink=0)
            else:
                m.plate(R, [(-s * .22, -s * .2), (s * .22, -s * .2), (0, s * .23)], .06, a, at=o, r3=(0, r + 90 * k, 0), ink=0)


@prop('mondo', .05)
def palla(m):
    """A beach ball with six gores."""
    gs = [rgb(c) for c in ('#e2574c', '#fff6e6', '#4fa3c7', '#fff6e6', '#ffd45a', '#fff6e6')]
    m.egg(R, (0, 1.2, 0), 1.25, '#fff6e6', seg=24, rings=12, r3=(24, 0, 18), paint=lambda p, n, c: gs[int((math.atan2(p.z - .1, p.x + .35 * (p.y - 1.2)) / TAU + 1) * 6) % 6])


@prop('mondo', .05)
def trottola(m):
    """A spinning top that fell asleep on its side."""
    m.lathe(R, (0, .95, 0), [(.001, -1.35), (.08, -1.25), (.35, -.7), (1.0, -.05), (1.02, .12), (.6, .35), (.14, .42), (.12, .95), (.19, 1.0), (.17, 1.12), (.001, 1.14)], '#e2574c', r3=(0, 0, 52), sides=16,
            paint=lambda p, n, c: (lambda h: rgb('#ffd45a') if -.05 < h < .16 else rgb('#4fa3c7') if h < -.7 else rgb('#d79a5d') if h > .4 else c)(p.x * -.788 + (p.y - .95) * .616))


@prop('mondo', .05)
def cartaccia(m):
    """A drawing that came out wrong, crumpled and thrown."""
    rnd = random.Random(12)

    def b(bm):
        for v in bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)['verts']:
            q = v.co * rnd.uniform(.76, 1.16)
            v.co = V((q.x * 1.3, max(-.1, 1.0 + q.z * 1.1), q.y * 1.25))
    m.part(R, '#fbfaf6', b, smooth=False, paint=lambda p, n, c: rgb('#8fa3c4') if int(p.y * 7 + p.x * 2) % 5 == 0 else mix(c, rgb('#c9d3e6'), max(0, -n.y) * .8 + .15))


@prop('mondo', .012)
def fiamma(m):
    m.egg(R, (0, .16, 0), (.15, .2, .15), '#ffdf80', seg=8, rings=7, flag=.5, ink=0)
    m.tube(R, [(0, .22, 0), (.02, .38, 0), (0, .52, .01)], [.12, .07, .004], '#ffb347', sides=7, flag=.5, ink=0)


@prop('mondo', .012)
def pagina(m):
    """A lost page of the notebook."""
    m.plate(R, [(-.26, -.34), (.26, -.34), (.26, .26), (.18, .34), (-.26, .34)], .02, '#fffaf0', at=(0, 0, 0))
    for i in range(5):
        m.box(R, (-.02, -.2 + i * .1, .013), (.38, .012, .004), '#9fb8dd', bevel=0, ink=0)
    m.tube(R, [(-.1, .0, .018), (0, .14, .018), (.12, .02, .018), (0, -.08, .018), (-.1, 0, .018)], .012, '#ef6f6c', sides=4, ink=0)


@prop('mondo', .035)
def forziere(m):
    m.box(R, (0, .3, 0), (1.0, .55, .65), '#b8762c', bevel=.03)
    m.box(R, (0, .66, 0), (1.04, .22, .69), '#d99a3d', bevel=.06)
    for sx in (-.36, .36):
        m.box(R, (sx, .42, 0), (.1, .82, .73), '#4b3f5c', bevel=.01, ink=.012)
    m.egg(R, (0, .5, .36), (.09, .11, .05), '#e8c25a', seg=8, rings=6, ink=.012)


# ---------------------------------------------------------------- base: stations

WOOD, WOOD2, WOOD3 = '#c68b59', '#a86e45', '#e0b07a'


def planks(a=WOOD, b=WOOD2, k=4.0, ax='x'):
    return lambda p, n, c: rgb(a) if int((getattr(p, ax) + 50) * k) % 2 else rgb(b)


def logs(m, c, n, L, r, col='#a86e45', ax='x'):
    for i in range(n):
        x, y = c[0], c[1] + (i // 3) * r * 1.75
        z = c[2] + ((i % 3) - 1 + (i // 3) * .5) * r * 2.05
        a, b = ((x - L / 2, y + r, z), (x + L / 2, y + r, z)) if ax == 'x' else ((z, y + r, x - L / 2), (z, y + r, x + L / 2))
        m.tube(R, [a, b], [r, r], col, sides=8)
        for e, s in ((a, -1), (b, 1)):
            d = (s * .012, 0, 0) if ax == 'x' else (0, 0, s * .012)
            m.egg(R, (e[0] + d[0], e[1], e[2] + d[2]), (.012, r * .72, r * .72) if ax == 'x' else (r * .72, r * .72, .012), '#f0cf9c', seg=8, rings=5, ink=0)


@prop('base', .03)
def lampada(m):
    """Lina's bedside lamp, tall as a person. The heart of the base."""
    m.lathe(R, (0, 0, 0), [(1.5, -.1), (1.5, .16), (1.32, .22), (1.3, .3), (.001, .32)], '#b9b2c4', sides=12, smooth=False)
    m.lathe(R, (0, .3, 0), [(.5, 0), (.56, .12), (.3, .24), (.38, .6), (.34, .9), (.12, 1.15), (.09, 1.7)], '#5aa7b0', sides=14, paint=lambda p, n, c: rgb('#fff4dc') if .78 < p.y < .9 or 1.02 < p.y < 1.1 else c)
    m.lathe(R, (0, 1.8, 0), [(.92, 0), (.95, .06), (.5, 1.0), (.46, 1.0), (.88, .06)], '#ffdf8e', sides=16, flag=.75, paint=lambda p, n, c: rgb('#ef8f6a') if p.y < 1.93 or p.y > 2.7 else (rgb('#ffc35a') if math.sin(math.atan2(p.x, p.z) * 8) > .3 else c))
    m.egg(R, (0, 2.15, 0), .22, '#fff6cf', seg=10, rings=8, flag=.5, ink=0)
    m.tube(R, [(.5, 1.85, .3), (.52, 1.5, .32)], .012, '#8b5a2b', sides=4, ink=0)
    m.egg(R, (.52, 1.46, .32), .05, '#ef6f6c', seg=7, rings=5, ink=.01)


@prop('base', .025)
def banco(m):
    m.box(R, (0, .82, 0), (1.9, .14, .95), WOOD3, bevel=.02, paint=planks('#e0b07a', '#d19d66', 4, 'z'))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.box(R, (sx * .8, .38, sz * .36), (.14, .78, .14), WOOD2)
    m.box(R, (0, .3, 0), (1.6, .08, .7), WOOD)
    m.box(R, (-.6, 1.02, -.2), (.35, .26, .3), '#8b83a0', bevel=.03)
    m.tube(R, [(.2, .93, .1), (.65, .98, -.1)], .03, WOOD2, sides=6)
    m.box(R, (.68, .99, -.12), (.16, .14, .28), '#8b83a0', r3=(0, -24, 0))
    m.plate(R, [(-.28, -.2), (.28, -.2), (.28, .2), (-.28, .2)], .015, '#fffaf0', at=(-.05, .905, .22), r3=(-90, 8, 0), ink=.01)
    m.box(R, (0, 1.35, -.44), (1.9, .95, .07), WOOD, paint=planks())
    for i, x in enumerate((-.6, -.2, .25, .62)):
        m.tube(R, [(x, 1.68, -.38), (x, 1.25, -.38)], [.025, .03], ['#ef6f6c', '#5a8fd6', '#54b8a6', '#f6b545'][i], sides=6, ink=.01)


@prop('base', .03)
def ceppaia(m):
    """Logging yard: a grove stump with a rack of trunks."""
    m.lathe(R, (.0, 0, .1), [(.62, -.1), (.48, .14), (.44, .5), (.42, .52)], '#8c6047', sides=10)
    m.lathe(R, (.0, .522, .1), [(.4, 0), (.24, .004), (.08, .008)], '#f0cf9c', sides=10, ink=0)
    logs(m, (0, 0, -.95), 5, 1.9, .17)
    for sx in (-1, 1):
        m.tube(R, [(sx * .85, 0, -1.4), (sx * .85, .85, -1.4)], .06, WOOD2, sides=6)
        m.tube(R, [(sx * .85, 0, -.45), (sx * .85, .5, -.45)], .06, WOOD2, sides=6)


@prop('base', .035)
def cava(m):
    rock(m, (0, .55, -.35), 1.05, '#aaa4b8', '#766f8c', 81, sq=(1.1, .95, .8))
    rock(m, (.75, .3, .15), .55, '#b9b2c4', '#766f8c', 82)
    rock(m, (-.8, .25, .1), .48, '#b9b2c4', '#766f8c', 83)
    for x, y, z in ((.3, .9, .35), (-.4, .6, .4), (.85, .5, .55)):
        rock(m, (x, y, z), .13, '#f08a4b', '#b5502f', 84)
    m.box(R, (-.2, .1, .85), (1.1, .14, .5), WOOD, paint=planks())


@prop('base', .025)
def orto(m):
    """Field bed, 4 x 4 m footprint is the caller's; crops are separate meshes."""
    m.box(R, (0, .06, 0), (3.4, .16, 2.4), '#8a5a44', bevel=.03, paint=lambda p, n, c: rgb('#6f4437') if int((p.z + 50) * 5) % 2 else c)
    for i in range(5):
        m.tube(R, [(-1.55, .17, -.96 + i * .48), (1.55, .17, -.96 + i * .48)], [.13, .13], '#7d4f3d', sides=6, flat=.6, ink=0)
    for sz in (-1, 1):
        m.box(R, (0, .13, sz * 1.24), (3.6, .26, .12), WOOD)
    for sx in (-1, 1):
        m.box(R, (sx * 1.74, .13, 0), (.12, .26, 2.5), WOOD)


@prop('base', .012)
def germoglio(m):
    for sx in (-1, 1):
        m.egg(R, (sx * .07, .12, 0), (.08, .02, .045), '#8fcf74', r3=(0, 0, sx * 28), seg=7, rings=5)
    m.tube(R, [(0, 0, 0), (0, .11, 0)], .014, '#6aa858', sides=4, ink=0)


@prop('base', .012)
def grano(m):
    for i in range(6):
        a = i * 2.4
        x, z = math.cos(a) * .09, math.sin(a) * .09
        m.tube(R, [(x, 0, z), (x * 1.5, .5, z * 1.5)], [.012, .01], '#c9b75a', sides=4, ink=0)
        m.egg(R, (x * 1.6, .58, z * 1.6), (.035, .1, .035), '#f3cc5a', seg=6, rings=5)


@prop('base', .012)
def cespo(m):
    clump(m, [((0, .2, 0), (.22, .2, .22))], '#79bf6d', '#3f8757', seg=7, rings=5)
    for i in range(6):
        a = i * 2.4
        m.egg(R, (math.cos(a) * .19, .16 + .05 * (i % 3), math.sin(a) * .19), .045, '#e8475b', seg=6, rings=4)


@prop('base', .012)
def cotone(m):
    m.tube(R, [(0, 0, 0), (.02, .4, 0)], [.02, .012], '#8f7a4e', sides=4, ink=0)
    for i in range(5):
        a = i * 2.4
        m.egg(R, (math.cos(a) * .13, .26 + .06 * i, math.sin(a) * .13), .075, '#fffaf0', seg=7, rings=5)


@prop('base', .028)
def cisterna(m):
    """A bathtub on legs that stores water for the fields."""
    m.lathe(R, (0, .28, 0), [(.6, 0), (.82, .2), (.9, .72), (.98, .74), (.98, .82), (.84, .82), (.78, .3)], '#fffaf0', sides=16, paint=lambda p, n, c: rgb('#7fb7d6') if p.y < .75 and n.y < .6 and p.length > .7 else c)
    m.lathe(R, (0, .86, 0), [(.82, 0), (.001, .002)], '#6fc3e8', sides=16, ink=0, flag=.85)
    for i in range(4):
        a = TAU * i / 4 + .78
        m.egg(R, (math.cos(a) * .6, .16, math.sin(a) * .6), (.12, .2, .12), '#e8b64c', seg=8, rings=6)
    m.tube(R, [(0, .5, -.95), (0, 1.4, -.98), (0, 1.5, -.7), (0, 1.34, -.55)], .055, '#e8b64c', sides=7)
    m.box(R, (0, 1.2, -1.0), (.34, .06, .06), '#ef6f6c', bevel=.01, ink=.012)


@prop('base', .028)
def cucina(m):
    m.lathe(R, (0, 0, 0), [(.8, 0), (.74, .5), (.7, .52), (.45, .5), (.42, .1)], '#a89bb0', sides=9, smooth=False)
    m.lathe(R, (0, .5, 0), [(.2, .0), (.5, .1), (.56, .42), (.5, .62), (.58, .64), (.58, .7), (.46, .7), (.44, .4)], '#4b4a5e', sides=14)
    m.lathe(R, (0, 1.08, 0), [(.46, 0), (.001, .003)], '#f0a04b', sides=14, ink=0, flag=.85)
    for sx in (-1, 1):
        m.tube(R, [(sx * .95, 0, 0), (sx * .85, 1.75, 0)], .06, WOOD2, sides=6)
    m.tube(R, [(-1, 1.7, 0), (1, 1.7, 0)], .055, WOOD2, sides=6)
    m.tube(R, [(.1, 1.1, .1), (.42, 1.65, .28)], .03, WOOD3, sides=6)


@prop('base', .03)
def fornace(m):
    """A kiln shaped like a giant teacup turned over."""
    m.lathe(R, (0, 0, 0), [(1.1, 0), (1.08, .5), (.9, 1.2), (.5, 1.65), (.3, 1.7), (.3, 2.3), (.4, 2.32), (.4, 2.5), (.22, 2.5)], '#d5714a', sides=12, smooth=False, paint=lambda p, n, c: mix(rgb('#a9523a'), c, 1 if (int(p.y * 4) + int(math.atan2(p.x, p.z) * 3)) % 2 else .5))
    m.lathe(R, (0, .55, .92), [(.46, 0), (.48, .14), (.34, .16)], '#8b83a0', r3=(78, 0, 0), sides=12, cap=False)
    m.egg(R, (0, .55, .98), (.34, .34, .05), '#ff9a3c', r3=(-12, 0, 0), flag=.5, ink=0, seg=12, rings=6)


@prop('base', .03)
def mulino(m):
    m.lathe(R, (0, 0, 0), [(1.05, 0), (.8, 2.3), (.9, 2.35)], '#fff1d6', sides=10, smooth=False)
    m.lathe(R, (0, 2.3, 0), [(1.0, 0), (.6, .7), (.001, 1.05)], '#d8574a', sides=10, smooth=False)
    m.box(R, (0, .65, .94), (.6, 1.2, .12), WOOD2, r3=(-5, 0, 0))
    m.egg(R, (0, 1.75, .86), (.2, .24, .05), '#8ec5d6', seg=9, rings=6, ink=.02)
    m.tube(R, [(0, 2.45, .5), (0, 2.5, 1.12)], .08, WOOD2, sides=7)


@prop('base', .022)
def pale(m):
    """Mill sails: origin at the hub, turned by the game."""
    m.egg(R, (0, 0, .03), .13, '#e8b64c', seg=8, rings=6)
    for i in range(4):
        a = i * 90
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box(R, (c * .85, s * .85, 0), (1.6, .07, .06), WOOD2, r3=(0, 0, a), bevel=0)
        m.box(R, (c * 1.0 - s * .22, s * 1.0 + c * .22, 0), (1.2, .4, .025), ['#fffaf0', '#ffc4d6', '#fffaf0', '#a9d5ec'][i], r3=(0, 12, a), bevel=0)


@prop('base', .025)
def telaio(m):
    for sx in (-1, 1):
        m.box(R, (sx * .85, .85, 0), (.12, 1.7, .5), WOOD, bevel=.02)
        m.box(R, (sx * .85, .06, 0), (.16, .14, 1.1), WOOD2)
    m.tube(R, [(-.95, 1.55, 0), (.95, 1.55, 0)], .08, WOOD2, sides=7)
    m.tube(R, [(-.95, .45, .1), (.95, .45, .1)], .09, WOOD2, sides=7)
    m.box(R, (0, 1.0, .05), (1.5, 1.05, .03), '#fff4dc', r3=(-5, 0, 0), bevel=0, ink=.012, paint=lambda p, n, c: rgb(['#ef6f6c', '#fff4dc', '#5a8fd6', '#fff4dc', '#f6b545', '#fff4dc'][int((p.y + 50) * 9) % 6]) if p.y < .95 else c)
    m.box(R, (0, 1.0, .1), (1.62, .08, .08), WOOD3)


@prop('base', .025)
def pressa(m):
    """Paper press: a mangle for pages."""
    m.box(R, (0, .45, 0), (1.5, .14, 1.0), WOOD3, bevel=.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.box(R, (sx * .62, .2, sz * .38), (.12, .42, .12), WOOD2)
        m.box(R, (sx * .7, 1.05, 0), (.14, 1.2, .3), WOOD)
    m.box(R, (0, 1.6, 0), (1.6, .16, .36), WOOD)
    m.tube(R, [(0, 1.05, 0), (0, 2.05, 0)], .07, '#8b83a0', sides=8)
    m.tube(R, [(-.45, 2.05, 0), (.45, 2.05, 0)], .05, '#e8b64c', sides=6)
    m.box(R, (0, .95, 0), (1.1, .14, .8), '#8b83a0', bevel=.02)
    for i in range(4):
        m.box(R, (.02 * i, .55 + i * .035, 0), (.85, .03, .62), ['#fffaf0', '#fff1c9'][i % 2], r3=(0, i * 3, 0), bevel=0, ink=.008)


@prop('base', .03)
def cassa(m):
    m.box(R, (0, .42, 0), (1.2, .8, .85), WOOD, bevel=.03, paint=planks(k=5, ax='y'))
    m.box(R, (0, .9, -.05), (1.28, .16, .95), WOOD3, bevel=.03)
    for sx in (-.45, .45):
        m.box(R, (sx, .45, 0), (.12, .86, .92), WOOD2, bevel=.01, ink=.012)
    m.egg(R, (0, .72, .46), (.09, .1, .05), '#e8c25a', seg=8, rings=6, ink=.012)


@prop('base', .028)
def cuccia(m):
    """A bed for creatures: patched cushion in a drawer."""
    m.box(R, (0, .16, 0), (1.7, .3, 1.35), WOOD, bevel=.03)
    m.egg(R, (0, .32, 0), (.78, .2, .6), '#8fb8ff', seg=12, rings=7, paint=lambda p, n, c: rgb(['#8fb8ff', '#ffd0c2', '#fff4dc', '#a5dcb8'][(int((p.x + 9) * 3) + 2 * int((p.z + 9) * 3)) % 4]))
    m.egg(R, (-.02, .46, -.42), (.5, .15, .18), '#fffaf0', seg=9, rings=6)


@prop('base', .025)
def ciotola(m):
    m.lathe(R, (0, 0, 0), [(.5, 0), (.62, .3), (.56, .32), (.42, .16)], '#ef8f6a', sides=14, paint=lambda p, n, c: rgb('#fff4dc') if .1 < p.y < .18 else c)
    m.lathe(R, (0, .22, 0), [(.5, 0), (.001, .1)], '#c9834a', sides=12, ink=0)


@prop('base', .03)
def carillon(m):
    """Music box: keeps the mood up."""
    m.box(R, (0, .4, 0), (1.1, .7, .9), '#b583d6', bevel=.05)
    m.box(R, (0, .8, 0), (1.2, .1, 1.0), '#e8b64c', bevel=.02)
    m.tube(R, [(-.6, .45, 0), (-.8, .45, 0), (-.8, .7, 0)], .035, '#e8b64c', sides=6)
    m.egg(R, (-.8, .74, 0), .07, '#ef6f6c', seg=7, rings=5)
    m.lathe(R, (.1, .85, -.1), [(.06, 0), (.08, .3), (.2, .5), (.55, .85), (.58, .85), (.18, .46)], '#e8b64c', r3=(38, 0, 0), sides=12, cap=False)


@prop('base', .03)
def campana(m):
    """Watch post with a bell: guards stand here."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube(R, [(sx * .75, 0, sz * .75), (sx * .55, 3.1, sz * .55)], .09, WOOD2, sides=6)
    m.box(R, (0, 1.75, 0), (1.6, .12, 1.6), WOOD3, paint=planks())
    m.lathe(R, (0, 3.05, 0), [(1.15, 0), (.001, .85)], '#5a8fd6', sides=8, smooth=False)
    m.lathe(R, (0, 2.45, 0), [(.32, 0), (.24, .1), (.18, .4), (.001, .5)], '#e8b64c', sides=12)
    m.egg(R, (0, 2.42, 0), .07, '#4b3f5c', seg=7, rings=5, ink=0)
    for i in range(5):
        m.tube(R, [(-.25, .3 + i * .32, .78 - i * .02), (.25, .3 + i * .32, .78 - i * .02)], .035, WOOD, sides=5, ink=.012)


@prop('base', .025)
def lanterna(m):
    m.tube(R, [(0, 0, 0), (0, 1.7, 0), (.3, 1.85, 0)], [.07, .05, .04], WOOD2, sides=6)
    m.lathe(R, (.32, 1.25, 0), [(.1, 0), (.17, .1), (.17, .38), (.08, .5)], '#ffe29a', sides=8, smooth=False, flag=.5)
    m.lathe(R, (.32, 1.7, 0), [(.2, 0), (.05, .14)], '#4b3f5c', sides=8, smooth=False)


# building pieces on a 2 m grid, origin at the cell centre on the floor
@prop('base', .022)
def pavimento(m):
    m.box(R, (0, .05, 0), (2, .14, 2), WOOD3, bevel=.02, paint=planks('#e0b07a', '#cf9b63', 2.0, 'x'))


def wall_posts(m):
    for sx in (-1, 1):
        m.box(R, (sx * .94, 1.3, 0), (.14, 2.6, .18), WOOD2)


@prop('base', .022)
def muro(m):
    m.box(R, (0, 1.3, 0), (1.8, 2.5, .1), '#f7e6c8', bevel=.01)
    wall_posts(m)
    m.box(R, (0, .3, .0), (1.86, .5, .15), WOOD, paint=planks(k=3), bevel=.01)
    m.box(R, (0, 2.52, 0), (2, .14, .2), WOOD2)


@prop('base', .022)
def finestra(m):
    for x, y, w, h in ((-.68, 1.3, .44, 2.5), (.68, 1.3, .44, 2.5), (0, .5, .95, .95), (0, 2.28, .95, .5)):
        m.box(R, (x, y, 0), (w, h, .1), '#f7e6c8', bevel=0, ink=0)
    wall_posts(m)
    m.box(R, (0, 1.5, 0), (.92, 1.06, .04), '#a9d5ec', bevel=0, flag=.75, ink=0)
    for a, b in (((0, 2.02), (1.08, .09)), ((0, .98), (1.08, .09)), ((-.5, 1.5), (.09, 1.1)), ((.5, 1.5), (.09, 1.1)), ((0, 1.5), (.05, 1.0)), ((0, 1.5), (.9, .05))):
        m.box(R, (a[0], a[1], 0), (b[0], b[1], .17), '#ef8f6a', bevel=0, ink=.012)
    m.box(R, (0, 2.52, 0), (2, .14, .2), WOOD2)


@prop('base', .022)
def porticina(m):
    for sx in (-1, 1):
        m.box(R, (sx * .75, 1.3, 0), (.3, 2.5, .1), '#f7e6c8', bevel=0, ink=0)
    m.box(R, (0, 2.32, 0), (1.3, .4, .1), '#f7e6c8', bevel=0, ink=0)
    wall_posts(m)
    m.box(R, (0, 2.1, 0), (1.3, .12, .2), WOOD2)
    m.box(R, (0, 2.52, 0), (2, .14, .2), WOOD2)


@prop('base', .022)
def tetto(m):
    """One roof cell: a 45 degree slope rising towards -z."""
    m.box(R, (0, 3.6, 0), (2.06, .14, 2.95), '#d8574a', r3=(45, 0, 0), bevel=.01, paint=lambda p, n, c: rgb('#b8413c') if int((p.y + 50) * 4) % 2 else c)


@prop('base', .022)
def colmo(m):
    """Ridge cell: two short slopes."""
    for s in (-1, 1):
        m.box(R, (0, 3.06, s * .5), (2.06, .14, 1.5), '#d8574a', r3=(s * 45, 0, 0), bevel=.01, paint=lambda p, n, c: rgb('#b8413c') if int((p.y + 50) * 4) % 2 else c)


@prop('base', .022)
def scala(m):
    for i in range(6):
        m.box(R, (0, .2 + i * .42, .85 - i * .34), (1.8, .16, .42), WOOD3, bevel=.01)
    for sx in (-1, 1):
        m.tube(R, [(sx * .85, .05, 1), (sx * .85, 2.5, -1)], .08, WOOD2, sides=5)


@prop('base', .025)
def palizzata(m):
    for i in range(5):
        x = -.8 + i * .4
        h = 1.5 + .14 * (i % 2)
        m.lathe(R, (x, 0, 0), [(.19, -.1), (.19, h), (.03, h + .32)], ['#ef6f6c', '#f6b545', '#54b8a6', '#5a8fd6', '#b583d6'][i], sides=6, smooth=False, paint=lambda p, n, c: rgb('#f0c795') if p.y > 1.52 else c)
    m.box(R, (0, .5, -.02), (2, .12, .46), WOOD2)
    m.box(R, (0, 1.15, -.02), (2, .12, .46), WOOD2)


@prop('base', .025)
def cancello(m):
    for sx in (-1, 1):
        m.lathe(R, (sx * .88, 0, 0), [(.16, -.1), (.16, 1.9), (.2, 1.95), (.001, 2.2)], WOOD2, sides=7, smooth=False)
    m.box(R, (0, 1.95, 0), (1.9, .12, .12), WOOD2)


# ---------------------------------------------------------------- cose: tools (grip at origin, pointing up)

@prop('cose', .012)
def pennello(m):
    """The tool of the game: a brush nearly as tall as its owner."""
    m.tube(R, [(0, -.42, 0), (0, -.1, 0), (0, .42, 0), (0, .7, 0)], [.018, .036, .034, .026], '#d8433f', sides=8)
    m.tube(R, [(0, .66, 0), (0, .88, 0)], [.05, .075], '#e8c25a', sides=10)
    m.tube(R, [(0, .86, 0), (0, 1.02, 0), (.0, 1.18, 0), (.03, 1.36, 0)], [.078, .13, .1, .008], '#f7dcb4', sides=9, paint=lambda p, n, c: rgb('#ffffff') if p.y > 1.02 else c, flag=.9)


@prop('cose', .012)
def ascia(m):
    m.tube(R, [(0, -.3, 0), (0, .55, 0)], [.028, .026], WOOD, sides=7)
    m.plate(R, [(-.05, -.08), (.1, -.1), (.26, -.2), (.3, 0), (.26, .2), (.1, .1), (-.05, .08)], .06, '#cfd6e2', at=(0, .46, 0), r3=(0, -90, 0))


@prop('cose', .012)
def piccone(m):
    m.tube(R, [(0, -.3, 0), (0, .58, 0)], [.028, .026], WOOD, sides=7)
    m.tube(R, [(0, .4, .38), (0, .56, .2), (0, .6, 0), (0, .56, -.2), (0, .4, -.38)], [.01, .045, .055, .045, .01], '#cfd6e2', sides=6, smooth=False)


@prop('cose', .012)
def ombrello(m):
    """Glider: Lina's umbrella. Origin at the handle."""
    m.tube(R, [(0, -.1, 0), (0, 1.0, 0)], .014, '#8b5a2b', sides=6)
    n = 8

    def b(bm):
        rows = []
        for r, y in ((.02, 1.12), (.42, 1.03), (.82, .8), (.98, .6)):
            rows.append([bm.verts.new(V((math.cos(TAU * i / 16) * r * (1 if i % 2 == 0 or r < .9 else .92), y + (0 if i % 2 == 0 or r < .9 else .07), math.sin(TAU * i / 16) * r))) for i in range(16)])
        for a, c in zip(rows, rows[1:]):
            for i in range(16):
                bm.faces.new((a[i], a[(i + 1) % 16], c[(i + 1) % 16], c[i]))
        bot = [bm.verts.new(v.co + Vector((0, 0, -.03))) for v in rows[-1]]
        low = [bm.verts.new(V((math.cos(TAU * i / 16) * .4, .97, math.sin(TAU * i / 16) * .4))) for i in range(16)]
        for i in range(16):
            bm.faces.new((rows[-1][i], rows[-1][(i + 1) % 16], bot[(i + 1) % 16], bot[i]))
            bm.faces.new((bot[i], bot[(i + 1) % 16], low[(i + 1) % 16], low[i]))
        bm.faces.new(low)
        bm.faces.new(rows[0][::-1])
    m.part(R, '#f6b545', b, paint=lambda p, n_, c: [rgb('#f6b545'), rgb('#fff4dc')][int((math.atan2(p.x, p.z) / TAU + 1) * 8) % 2])
    m.tube(R, [(0, 1.1, 0), (0, 1.24, 0)], [.02, .005], '#8b5a2b', sides=5)


@prop('cose', .012)
def quaderno(m):
    for sx in (-1, 1):
        m.box(R, (sx * .13, 0, 0), (.25, .02, .34), '#ef8f6a', r3=(0, 0, sx * 10), bevel=.004)
        m.box(R, (sx * .125, .022, 0), (.23, .025, .31), '#fffaf0', r3=(0, 0, sx * 10), bevel=.004, ink=.005)


# items: small, readable, centred on the ground
@prop('cose', .014)
def legno(m):
    logs(m, (0, 0, 0), 3, .55, .085)


@prop('cose', .014)
def pietra(m):
    rock(m, (0, .13, 0), .19, '#b9b2c4', '#837b98', 2)
    rock(m, (.17, .08, .08), .11, '#c6c0cf', '#837b98', 3)


@prop('cose', .012)
def fibra(m):
    for i in range(6):
        a = i * 1.05
        m.tube(R, [(math.cos(a) * .04, 0, math.sin(a) * .04), (math.cos(a) * .06, .2, math.sin(a) * .06), (math.cos(a) * .16, .4, math.sin(a) * .16)], [.03, .025, .005], '#9ccf74', sides=5)
    m.lathe(R, (0, .16, 0), [(.085, -.025), (.085, .025)], '#ef6f6c', sides=8, cap=False)


@prop('cose', .012)
def bacca(m):
    for x, y, z in ((0, .1, 0), (.13, .08, .04), (.05, .09, .13), (.06, .22, .05)):
        m.egg(R, (x, y, z), .09, '#e8475b', seg=8, rings=6)
    m.egg(R, (.06, .33, .05), (.08, .02, .05), '#79bf6d', seg=7, rings=5)


@prop('cose', .014)
def asse(m):
    for i in range(3):
        m.box(R, (.02 * i, .04 + i * .07, .03 * i), (.62, .06, .2), [WOOD3, WOOD, WOOD3][i], r3=(0, i * 9, 0), bevel=.006)


@prop('cose', .014)
def argillac(m):
    m.egg(R, (0, .12, 0), (.2, .14, .17), '#d98058', seg=8, rings=6)


@prop('cose', .014)
def ramec(m):
    rock(m, (0, .14, 0), .2, '#f08a4b', '#b5502f', 51)


@prop('cose', .014)
def carbonec(m):
    rock(m, (0, .14, 0), .2, '#443d4e', '#1f1b28', 52)


@prop('cose', .014)
def lingotto(m):
    m.box(R, (0, .08, 0), (.42, .14, .2), '#f6a45a', bevel=.02, taper=.78)
    m.box(R, (.02, .21, 0), (.4, .13, .19), '#ffb871', r3=(0, 20, 0), bevel=.02, taper=.78)


@prop('cose', .014)
def sacco(m):
    m.lathe(R, (0, 0, 0), [(.18, 0), (.24, .12), (.2, .3), (.09, .38), (.14, .46), (.05, .45)], '#f0dcb4', sides=10)
    m.lathe(R, (0, .37, 0), [(.1, -.02), (.1, .02)], '#ef6f6c', sides=8, cap=False)


@prop('cose', .014)
def spiga(m):
    for i in range(5):
        a = -.4 + i * .2
        m.tube(R, [(a * .2, 0, 0), (a * .55, .34, 0)], .012, '#c9b75a', sides=4, ink=0)
        m.egg(R, (a * .62, .42, 0), (.035, .1, .035), '#f3cc5a', seg=6, rings=5)


@prop('cose', .014)
def pane(m):
    m.egg(R, (0, .12, 0), (.28, .15, .17), '#d99a55', seg=10, rings=7)
    for i in (-1, 0, 1):
        m.tube(R, [(i * .11 - .03, .245, -.07), (i * .11 + .03, .25, .08)], .017, '#fbe2b4', sides=4, ink=0)


@prop('cose', .014)
def zuppa(m):
    m.lathe(R, (0, 0, 0), [(.12, 0), (.24, .14), (.26, .18), (.22, .18)], '#5aa7b0', sides=12)
    m.lathe(R, (0, .16, 0), [(.21, 0), (.001, .02)], '#f0a04b', sides=12, ink=0)
    m.egg(R, (.05, .18, .03), .05, '#e8475b', seg=6, rings=5, ink=0)


@prop('cose', .012)
def foglio(m):
    for i in range(3):
        m.plate(R, [(-.17, -.23), (.17, -.23), (.17, .17), (.11, .23), (-.17, .23)], .012, ['#fff1c9', '#fffaf0', '#fffaf0'][i], at=(0, .02 + i * .02, 0), r3=(-90, i * 10 - 10, 0), ink=.007)


@prop('cose', .012)
def stoffa(m):
    for i, c in enumerate(('#fff4dc', '#8fb8ff', '#ffd0c2')):
        m.box(R, (0, .05 + i * .08, 0), (.4, .08, .28), c, bevel=.025)


@prop('cose', .012)
def barattolo(m):
    """Pigment jar: thrown at a stain."""
    m.lathe(R, (0, 0, 0), [(.1, 0), (.13, .03), (.13, .2), (.09, .24)], '#ef6f6c', sides=10, flag=.85)
    m.lathe(R, (0, .235, 0), [(.105, 0), (.105, .05), (.001, .06)], '#fff4dc', sides=10)


@prop('cose', .012)
def cristalloc(m):
    m.lathe(R, (0, 0, 0), [(.06, 0), (.11, .2), (.001, .4)], '#c9b3ff', sides=6, smooth=False, flag=.75)


@prop('cose', .012)
def colore(m):
    """A drop of living colour."""
    m.egg(R, (0, .13, 0), (.12, .13, .12), '#ffd95a', seg=9, rings=7, flag=.6, paint=lambda p, n, c: mix(rgb('#ef6f9c'), rgb('#ffd95a'), max(0, min(1, p.y * 4))))
    m.tube(R, [(0, .2, 0), (0, .32, 0)], [.075, .004], '#ffd95a', sides=7, flag=.6)


def build(group, out, shots):
    reset()
    ms = []
    for name, (fn, ink) in G[group].items():
        m = Model(name, ink=ink)
        fn(m)
        m.build(rigged=False)
        ms.append(m)
    for o in bpy.context.scene.objects:
        o.select_set(True)
    print('BUILT', group, len(ms), 'models', sum(len(m.ob.data.polygons) for m in ms), 'tris;', ' '.join(f'{m.name}:{len(m.ob.data.polygons)}' for m in ms))
    bpy.ops.export_scene.gltf(filepath=f'{out}/{group}.raw.glb', export_format='GLB', use_selection=True, export_animations=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_texcoords=False)
    if shots:
        cam = kit.stage((240, 240))
        for m in ms:
            m.ob.hide_render = True
        for i, m in enumerate(ms):
            m.ob.hide_render = False
            bb = [Vector(b) for b in m.ob.bound_box]
            lo, hi = [min(b[k] for b in bb) for k in range(3)], [max(b[k] for b in bb) for k in range(3)]
            c = ((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2, -(lo[1] + hi[1]) / 2)
            kit.shoot(cam, f'{shots}/{group}_{i:02d}.png', c, max(hi[k] - lo[k] for k in range(3)) * 1.35, yaw=30, pitch=20)
            m.ob.hide_render = True


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    shots = argv[argv.index('--shots') + 1] if '--shots' in argv else None
    for g in ([a for a in argv[1:] if a in G] or list(G)):
        build(g, argv[0], shots)
