"""The Imperiale: a double-deck omnibus still running its line, shafts lowered where the horses used to be."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add, wheel

YEL, GREEN, GOLD, DARK, WOOD_, COP, CREAM_ = 0xc08a2c, 0x23453c, 0xc99a4e, 0x1f2527, 0x6a432a, 0xb5683c, 0xe6dabc
R = Rig('imperiale', [('root', None, (0, 0, 0)), ('body', 'root', (0, .9, 0)), ('wFL', 'root', (1.12, .56, 1.45)), ('wFR', 'root', (-1.12, .56, 1.45)), ('wBL', 'root', (1.22, .78, -1.35)), ('wBR', 'root', (-1.22, .78, -1.35)),
                      ('shafts', 'body', (0, .95, 1.95)), ('lamp', 'body', (0, 2.0, 2.05)), ('door', 'body', (.45, 1.7, -2.16)), ('boiler', 'body', (0, 1.6, -1.8)), ('stack', 'body', (0, 3.0, 1.45)), ('deck', 'body', (0, 2.75, 0)), ('stair', 'body', (.6, 2.0, -2.2))])
R.sockets = dict(fanale='lamp', ruotaS='wBL', ruotaD='wBR', portello='door', caldaia='boiler', ciminiera='stack')
R.spin = {'wFL': .56, 'wFR': .56, 'wBL': .78, 'wBR': .78}


def build(lod=0):
    g = R.geo(lod)
    for b, x, r, z, part in (('wFL', 1.12, .56, 1.45, 0), ('wFR', -1.12, .56, 1.45, 0), ('wBL', 1.24, .78, -1.35, R.parts['ruotaS']), ('wBR', -1.24, .78, -1.35, R.parts['ruotaD'])):
        g.cur_part = part
        wheel(g, (x, r, z), r, .13, b, rim=0x3a2a1e, spoke=0xc8a04a, spokes=12, hub=.14)
    g.set(DARK, IRON, 0, 'body')
    g.tube((-1.05, .56, 1.45), (1.05, .56, 1.45), .06, n=7)
    g.tube((-1.12, .78, -1.35), (1.12, .78, -1.35), .07, n=7)
    for x in (-.78, .78):       # leaf springs
        for z, y in ((1.45, .66), (-1.35, .88)):
            g.sweep([(x, y + .12, z - .55), (x, y, z), (x, y + .12, z + .55)], .045, n=4)
    # body: curved panels, yellow below, windows above
    g.set(YEL, ENAMEL, 0, 'body', 45)
    sec = [(.70, .90), (.88, 1.02), (.98, 1.30), (.98, 1.62)]
    z0, z1 = -2.0, 1.95
    for s in (1, -1):
        for (xa, ya), (xb, yb) in zip(sec[:-1], sec[1:]):
            q = [(s * xa, ya, z0), (s * xa, ya, z1), (s * xb, yb, z1), (s * xb, yb, z0)]
            g.quad(*(q if s < 0 else reversed(q)))
    g.set(GREEN, ENAMEL)
    g.box((0, 1.26, z1), (1.94, .74, .08), bevel=.02)
    g.box((0, .92, 0), (1.44, .10, 3.95))
    g.set(GOLD, BRASS)
    for s in (1, -1):
        g.box((s * .99, 1.64, -.02), (.05, .06, 4.0))
        g.box((s * .985, 1.30, -.02), (.03, .03, 3.9))
    # lettering plate, never read by anybody
    for s in (1, -1):
        g.set(CREAM_, ENAMEL)
        g.box((s * .995, 1.47, 0), (.02, .20, 1.9))
        g.set(0xa8392c, ENAMEL)
        for i in range(9 if not lod else 0):
            g.box((s * 1.008, 1.47, -.72 + i * .18), (.012, .11, .02 + .06 * ((i * 7) % 3) / 2 + .03))
    # posts, windows lit from inside, roof of the lower deck
    n = 6
    for s in (1, -1):
        for i in range(n + 1):
            z = z0 + .08 + (z1 - z0 - .16) * i / n
            g.set(GREEN, WOOD)
            g.box((s * .96, 2.12, z), (.07, .98, .09))
        for i in range(n):
            za, zb = z0 + .14 + (z1 - z0 - .16) * i / n, z0 + .02 + (z1 - z0 - .16) * (i + 1) / n
            g.set((0xffc56a, 0x6a5a48, 0xffb85a)[(i + (s > 0)) % 3], WINDOW)
            q = [(s * .95, 1.70, za), (s * .95, 1.70, zb), (s * .95, 2.44, zb), (s * .95, 2.44, za)]
            g.quad(*(q if s < 0 else reversed(q)))
    g.set(0xffc56a, WINDOW)
    for x in (-.48, .48):
        g.quad((x - .36, 1.72, z1 + .01), (x + .36, 1.72, z1 + .01), (x + .36, 2.40, z1 + .01), (x - .36, 2.40, z1 + .01))
    g.set(GREEN, WOOD)
    for x in (-.93, 0, .93):
        g.box((x, 2.10, z1), (.10, .96, .08))
    g.set(CREAM_, ENAMEL)
    g.box((0, 2.66, 0), (2.16, .14, 4.30), bevel=.04)
    g.set(DARK, IRON)
    g.box((0, 2.05, -2.0), (1.86, 1.10, .05))
    # upper deck: knifeboard benches and a railing with enamel plates
    g.set(WOOD_, WOOD, bone='deck')
    for i in range(5):
        g.box((0, 3.02, -1.55 + i * .62), (.90, .06, .32))
        g.box((0, 3.24, -1.68 + i * .62), (.90, .34, .04))
        g.box((0, 2.87, -1.55 + i * .62), (.10, .28, .20))
    g.set(GOLD, BRASS)
    for s in (1, -1):
        g.tube((s * 1.02, 3.36, -2.05), (s * 1.02, 3.36, 2.0), .024, n=5)
        for i in range(7):
            g.tube((s * 1.02, 2.72, -2.05 + i * .675), (s * 1.02, 3.36, -2.05 + i * .675), .018, n=4)
        g.set(0xa8392c, ENAMEL)
        g.box((s * 1.03, 3.02, -.1), (.03, .42, 2.5), bevel=.01)
        g.set(CREAM_, ENAMEL)
        g.box((s * 1.05, 3.02, -.1), (.012, .22, 2.1))
        g.set(GOLD, BRASS)
    g.tube((-1.02, 3.36, 2.0), (1.02, 3.36, 2.0), .024, n=5)
    # spiral stair at the back
    g.set(DARK, IRON, bone='stair')
    for i in range(9 if not lod else 5):
        a = -.4 + i * (.42 if not lod else .8)
        y = 1.0 + i * (.20 if not lod else .38)
        g.box((-.62 + math.cos(a) * .24, y, -2.36 + math.sin(a) * .24), (.42, .04, .24), rot=np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]]))
    g.tube((-.62, .92, -2.36), (-.62, 3.40, -2.36), .035, n=6)
    # shafts: two long ash poles shod with iron. It lowers them to charge
    g.set(WOOD_, WOOD, 0, 'shafts', 50)
    for s in (1, -1):
        g.sweep([(s * .55, .95, 1.90), (s * .62, .92, 2.5), (s * .52, 1.02, 3.2), (s * .30, 1.22, 3.75)], [.07, .068, .06, .05], n=7)
        g.set(GOLD, BRASS)
        g.lathe([(.055, 3.68), (.075, 3.74), (.05, 3.90), (.01, 3.98)], n=8, axis='z', at=(s * .295, 1.235, 0))
        g.set(WOOD_, WOOD)
    g.set(DARK, IRON)
    g.tube((-.64, .92, 2.45), (.64, .92, 2.45), .035, n=6)
    # headlamp (part fanale)
    g.set(DARK, IRON, 0, 'body')
    g.sweep([(0, 1.60, 1.98), (0, 1.66, 2.16), (0, 1.80, 2.26)], .045, n=6)
    p = R.parts['fanale']
    g.set(GOLD, BRASS, p, 'lamp', 50)
    g.lathe([(.08, 2.12), (.24, 2.18), (.33, 2.34), (.34, 2.62), (.30, 2.66)], n=16, axis='z', at=(0, 2.02, 0))
    g.lathe([(.10, 2.28), (.12, 2.40), (.04, 2.52)], n=9, at=(0, 0, 2.40))
    g.set(0xffe2a0, GLOW)
    g.lathe([(.295, 2.655), (.20, 2.70), (.05, 2.72)], n=16, axis='z', at=(0, 2.02, 0))
    # boiler (part) behind an iron door (shell)
    p = R.parts['caldaia']
    g.set(COP, COPPER, p, 'boiler', 50)
    g.lathe([(.10, -2.36), (.44, -2.32), (.50, -2.20), (.50, -2.02)], n=16, axis='z', at=(0, 1.62, 0))
    g.set(GOLD, BRASS)
    g.torus((0, 1.62, -2.20), .505, .03, n=20, m=5, axis='z')
    g.set(0xff7a2a, GLOW)
    g.lathe([(.05, -2.40), (.20, -2.345)], n=10, axis='z', at=(0, 1.62, 0))
    p = R.parts['portello']
    g.set(0x3d4d55, IRON, p, 'door', 35)
    g.box((0, 1.66, -2.52), (1.16, 1.24, .09), bevel=.03)
    g.set(GOLD, BRASS)
    g.torus((0, 1.66, -2.58), .25, .03, n=16, m=5, axis='z')
    for i in range(4):
        a = i * math.pi / 2
        g.tube((0, 1.66, -2.58), (math.cos(a) * .25, 1.66 + math.sin(a) * .25, -2.58), .02, n=5)
    for x in (-.48, .48):
        for y in (1.14, 2.18):
            g.ball((x, y, -2.57), .05, n=6, m=3)
    # chimney (part ciminiera)
    g.set(DARK, IRON, 0, 'body')
    g.lathe([(.20, 2.70), (.18, 2.84)], n=10, at=(0, 0, 1.50))
    p = R.parts['ciminiera']
    g.set(0x2b3336, IRON, p, 'stack', 45)
    g.lathe([(.22, 2.82), (.17, 2.92), (.15, 3.8), (.16, 4.10), (.27, 4.30), (.30, 4.42), (.24, 4.46)], n=13, at=(0, 0, 1.50))
    g.set(GOLD, BRASS)
    for y in (3.10, 3.62):
        g.torus((0, y, 1.50), .165, .022, n=14, m=5)
    g.set(0xff7a2a, GLOW)
    g.lathe([(.20, 4.445), (.05, 4.45)], n=10, at=(0, 0, 1.50))
    return g


def roll(t, a, l, b):
    return {'body': (l + a * .5 * S(2 * t), 0, a * S(t), 0, b * S(2 * t), 0), 'deck': (0, 0, a * .3 * S(t - .1)), 'stack': (-a * .6 * S(2 * t - .1), 0, -a * .8 * S(t - .1)), 'shafts': (a * 1.4 * S(2 * t + .1), 0, 0), 'stair': (0, 0, a * .3 * S(t))}


R.clip('idle', 2.0)(lambda t: roll(t, .5, 0, .012))
R.clip('walk', 1.4, stride=3.0)(lambda t: roll(t, 1.3, 0, .02))
R.clip('run', .9, stride=4.6)(lambda t: roll(t, 2.2, 1.5, .035))
R.clip('ready', 1.0)(lambda t: add(roll(t, 1.0, -1, .02), {'shafts': (-6, 0, 0)}))
R.clip('look', 3.0)(lambda t: add(roll(t, .5, 0, .01), {'lamp': (0, 34 * S(t), 0)}))
R.clip('work', 2.0)(lambda t: add(roll(t, .5, 0, .01), {'door': (0, 0, 0), 'stack': (0, 0, 0, 0, .03 * S(t), 0)}))
R.clip('shake', .7, loop=False)(lambda t: {'body': (0, 0, 2.4 * S(5 * t)), 'stack': (0, 0, 0, 0, .16 * math.sin(math.pi * t), 0)})


@R.attack('investe')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, 1), (min(1, h + .1), -.7, 'out'), (1, 0))
    return {'body': (-5 * b + 4 * f, 0, 1.2 * S(20 * t) * (b + abs(f)), 0, .03 * abs(S(18 * t)) * (b + abs(f)), -.30 * b), 'shafts': (-22 * b + 14 * f, 0, 0), 'stack': (14 * b - 12 * f, 0, 0), 'lamp': (0, 0, 0, 0, 0, 0, 1 + .15 * b)}


@R.attack('bracia')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, .8), (1, 0))
    return {'body': (0, 0, .8 * S(20 * t) * b, 0, -.06 * b + .05 * f, 0), 'stack': (-10 * f, 0, 3 * S(18 * t) * b, 0, -.14 * b + .16 * f, 0, 1 + .18 * b)}


@R.attack('sgasata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (min(1, h + .15), .5), (1, 0))
    return {'body': (0, 0, 0, 0, .34 * b - .16 * f, 0), 'shafts': (-20 * b + 10 * f, 0, 0), 'deck': (0, 0, 1.4 * S(16 * t) * f)}


@R.attack('abbaglio')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'body': (-2 * b, 0, 0), 'lamp': (-10 * b, 0, 0, 0, 0, 0, 1 - .15 * b + .35 * f), 'shafts': (-10 * b, 0, 0)}


basics(R, 'body', fall={'body': (5, 0, 7, .04, -.34, 0), 'shafts': (16, 0, 0), 'stack': (24, 0, 14), 'lamp': (24, 0, 0), 'wFL': (0, 0, 24, .20, -.05, 0), 'wFR': (0, 0, -20, -.15, -.05, 0), 'deck': (0, 0, 2)}, loose=('stack', 'shafts', 'lamp'), size=2.0)
