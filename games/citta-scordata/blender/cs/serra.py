"""The Serra: a winter garden that got up on its cast-iron columns and went out to look after the trees."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add

WHITE, GREEN, GOLD, GLASS_, DARK, COP, LEAF1, LEAF2 = 0xd8dccb, 0x4f7a68, 0xc99a4e, 0x9fc4bd, 0x232b2a, 0xb5683c, 0x4f7a3a, 0x7a9a45
LEGS = [('FL', 1, 1), ('FR', -1, 1), ('BL', 1, -1), ('BR', -1, -1)]
R = Rig('serra', [('root', None, (0, 0, 0)), ('body', 'root', (0, 1.6, 0))] + [q for n, x, z in LEGS for q in ((n + '1', 'body', (x * .95, 1.55, z * 1.05)), (n + '2', n + '1', (x * 1.30, .95, z * 1.25)))] +
        [('sideL', 'body', (1.1, 1.75, 0)), ('sideR', 'body', (-1.1, 1.75, 0)), ('heart', 'body', (0, 2.1, 0)), ('sky', 'body', (0, 4.1, -.2)), ('neck1', 'body', (0, 1.75, 1.45)), ('neck2', 'neck1', (0, 2.45, 1.85)), ('rose', 'neck2', (0, 2.25, 2.10)), ('plants', 'body', (0, 1.9, 0))])
R.sockets = dict(vetroS='sideL', vetroD='sideR', cuore='heart', lucernario='sky', annaffiatoio='rose')
L2 = 1.45          # half length


def arch(x):
    """Section of the house: (x, y) points from the left sill over the ridge."""
    return [(1.12, 1.78), (1.16, 2.70), (1.02, 3.18), (.74, 3.58), (.38, 3.86), (0, 3.96)]


def leafy(g, at, n, h, seed, c=(LEAF1, LEAF2)):
    rng = np.random.RandomState(seed)
    for i in range(n):
        a = i * 2.4 + rng.rand()
        d = np.array([math.cos(a), 0, math.sin(a)])
        s = np.array([-math.sin(a), 0, math.cos(a)])
        l = h * (.6 + .5 * rng.rand())
        p0, p1, p2 = np.array(at, float), np.array(at) + d * l * .35 + [0, l * .75, 0], np.array(at) + d * l * .85 + [0, l * .55, 0]
        w = l * .13
        g.set(c[i % 2], LEAF, bone='plants', smooth=60)
        g.quad(p0 - s * w * .3, p1 - s * w, p1 + s * w, p0 + s * w * .3, two=True)
        g.quad(p1 - s * w, p2, p2, p1 + s * w, two=True)


def build(lod=0):
    g = R.geo(lod)
    # legs: fluted columns on two joints, with a claw of acanthus
    for n, x, z in LEGS:
        g.set(WHITE, IRON, 0, n + '1', 50)
        g.sweep([(x * .92, 1.60, z * 1.02), (x * 1.20, 1.38, z * 1.18), (x * 1.32, .98, z * 1.26)], [.15, .12, .10], n=8)
        g.set(GOLD, BRASS)
        g.ball((x * 1.31, .96, z * 1.255), .135, n=8, m=5)
        g.set(WHITE, IRON, bone=n + '2')
        g.lathe([(.085, .14), (.075, .24), (.085, .55), (.11, .84), (.13, .90)], n=8, at=(x * 1.31, 0, z * 1.255))
        g.set(GREEN, IRON)
        g.lathe([(.26, 0), (.25, .07), (.13, .14), (.09, .20)], n=8, at=(x * 1.31, 0, z * 1.255))
        for i in range(4):
            a = i * math.pi / 2 + .78
            g.box((x * 1.31 + math.cos(a) * .22, .05, z * 1.255 + math.sin(a) * .22), (.12, .10, .12), bevel=.02)
    # tray of earth with a moulded rim
    g.set(WHITE, IRON, 0, 'body', 35)
    g.box((0, 1.62, 0), (2.34, .30, 3.02), bevel=.05)
    g.set(GREEN, IRON)
    g.box((0, 1.79, 0), (2.44, .07, 3.12), bevel=.02)
    g.set(0x3b2c20, STONE)
    g.box((0, 1.84, 0), (2.1, .05, 2.8))
    g.set(GOLD, BRASS)
    for z in (-1.0, 0, 1.0):
        for s in (1, -1):
            g.lathe([(.09, 1.165), (.11, 1.175), (.07, 1.20)] if s > 0 else [(.07, -1.20), (.11, -1.175), (.09, -1.165)], n=9, axis='x', at=(0, 1.62, z))
    # iron ribs of the house
    sec = arch(1)
    g.set(WHITE, IRON)
    for z in (-L2, -L2 / 2, 0, L2 / 2, L2):
        pts = [(x, y, z) for x, y in sec] + [(-x, y, z) for x, y in reversed(sec[:-1])]
        g.sweep(pts, .038 if abs(z) > 1 else .028, n=5)
    for x, y in (sec[1], sec[3]):
        for s in (1, -1):
            g.tube((s * x, y, -L2), (s * x, y, L2), .024, n=5)
    g.tube((0, 3.98, -L2), (0, 3.98, L2), .045, n=6)
    for z in (-L2, L2):       # a sunburst in the gables
        for i in range(5):
            a = math.pi * (i + 1) / 6
            g.tube((0, 2.70, z), (math.cos(a) * 1.0, 2.70 + math.sin(a) * 1.05, z), .018, n=4)
        g.tube((-1.14, 2.70, z), (1.14, 2.70, z), .026, n=5)
        g.set(GOLD, BRASS)
        g.ball((0, 2.70, z), .09, n=8, m=4)
        g.set(WHITE, IRON)
    # finials
    g.set(GOLD, BRASS)
    for z in (-L2, L2):
        g.lathe([(.05, 3.98), (.09, 4.06), (.04, 4.16), (.01, 4.32)], n=8, at=(0, 0, z))
    # garden
    leafy(g, (.45, 1.86, .85), 7, 1.0, 1)
    leafy(g, (-.5, 1.86, .8), 7, .9, 2)
    leafy(g, (.5, 1.86, -.85), 7, 1.15, 3)
    leafy(g, (-.45, 1.86, -.9), 8, 1.25, 4)
    if not lod:
        leafy(g, (0, 1.86, 1.15), 5, .7, 5, (0x9a5a8a, LEAF2))
        g.set(0xe8a23a, LEAF, bone='plants')
        for x, y, z in ((.5, 2.6, .9), (-.55, 2.5, .7), (.45, 2.75, -.8), (-.5, 2.8, -.95), (.3, 2.4, -1.05)):
            g.ball((x, y, z), .07, n=6, m=4)
    # heart: a boiler among the leaves
    p = R.parts['cuore']
    g.set(COP, COPPER, p, 'heart', 50)
    g.lathe([(.10, 1.86), (.30, 1.90), (.38, 2.05), (.38, 2.42), (.28, 2.60), (.10, 2.66)], n=14)
    g.set(GOLD, BRASS)
    for y in (2.02, 2.44):
        g.torus((0, y, 0), .385, .026, n=18, m=5)
    g.set(0xff7a2a, GLOW)
    for a in (0, math.pi / 2, math.pi, -math.pi / 2):
        g.lathe([(.12, .372), (.08, .40)], n=9, axis='z' if a in (0, math.pi) else 'x', at=(0, 2.22, 0)) if a in (0, math.pi / 2) else g.lathe([(.08, -.40), (.12, -.372)], n=9, axis='z' if a == math.pi else 'x', at=(0, 2.22, 0))
    # glass sides (shells): panes a little out of true, so that they catch the light one by one
    rng = np.random.RandomState(8)
    for part, s in (('vetroS', 1), ('vetroD', -1)):
        b = 'sideL' if s > 0 else 'sideR'
        for k in range(len(sec) - 1):
            (x0, y0), (x1, y1) = sec[k], sec[k + 1]
            nz = 6 if not lod else 3
            for j in range(nz):
                z0, z1 = -L2 + 2 * L2 * j / nz, -L2 + 2 * L2 * (j + 1) / nz
                g.set(shade(GLASS_, .82 + .3 * rng.rand()), GLASS, R.parts[part], b, 20)
                e = .012 * rng.rand()
                pts = [(s * (x0 + .015 + e), y0 + .02, z0 + .025), (s * (x0 + .015), y0 + .02, z1 - .025), (s * (x1 + .015), y1, z1 - .025), (s * (x1 + .015 + e), y1, z0 + .025)]
                if k == 4 and abs((z0 + z1) / 2 + .2) < .5:
                    continue
                g.quad(*(pts if s < 0 else reversed(pts)), two=True)
        g.set(GREEN, IRON, R.parts[part], b)
        for j in range(4):
            z = -L2 * .75 + L2 * 1.5 * j / 3
            g.tube((s * 1.17, 1.80, z), (s * 1.21, 2.70, z), .02, n=4)
    # rooflight (part) that lets the steam out
    p = R.parts['lucernario']
    g.set(WHITE, IRON, p, 'sky', 35)
    g.box((0, 4.06, -.2), (.80, .12, .90), bevel=.02)
    for x in (-.34, .34):
        for z in (-.58, .18):
            g.tube((x, 4.1, z), (x, 4.40, z), .03, n=5)
    g.set(GLASS_, GLASS)
    for s in (1, -1):
        q = [(s * .36, 4.12, -.60), (s * .36, 4.12, .20), (s * .36, 4.40, .20), (s * .36, 4.40, -.60)]
        g.quad(*q, two=True)
    g.set(GREEN, IRON)
    g.loft([dict(c=(0, 4.40, -.2), r=(.50, .56)), dict(c=(0, 4.62, -.2), r=(.22, .26)), dict(c=(0, 4.70, -.2), r=(.05, .05))], n=4)
    g.set(GOLD, BRASS)
    g.lathe([(.05, 4.68), (.08, 4.74), (.02, 4.86)], n=7, at=(0, 0, -.2))
    # watering-can neck
    g.set(COP, COPPER, 0, 'neck1', 50)
    g.lathe([(.26, 1.35), (.28, 1.48), (.20, 1.56)], n=11, axis='z', at=(0, 1.75, 0))
    g.sweep([(0, 1.75, 1.45), (0, 1.85, 1.68), (0, 2.18, 1.82), (0, 2.45, 1.85), (0, 2.52, 1.95), (0, 2.42, 2.06)], [.15, .14, .12, .11, .10, .10], n=9, bones=['neck1', 'neck1', 'neck1', ('neck1', 'neck2', .5), 'neck2', 'neck2'])
    p = R.parts['annaffiatoio']
    g.set(GOLD, BRASS, p, 'rose', 50)
    g.loft([dict(c=(0, 2.42, 2.05), r=.10), dict(c=(0, 2.24, 2.14), r=.14, u=(1, 0, 0), v=(0, .45, .89)), dict(c=(0, 2.02, 2.27), r=.36, u=(1, 0, 0), v=(0, .55, .83)), dict(c=(0, 1.96, 2.31), r=.36, u=(1, 0, 0), v=(0, .55, .83))], n=14)
    g.set(DARK, IRON)
    for i in range(11 if not lod else 0):
        a = i * 2.4
        r = .07 * math.sqrt(i) + .02
        c = np.array([math.cos(a) * r, 1.95, 2.315]) + np.array([0, .55, .83]) * math.sin(a) * r
        g.ball(tuple(c), .026, n=5, m=2)
    for x in (-.24, .24):
        g.set(0xffd98a, GLOW)
        g.ball((x, 2.28, 2.24), .065, n=7, m=4)
    return g


def gait(t, up, sw, sway):
    p = {'body': (1.2 * S(2 * t) * sway, 0, 2.2 * S(t) * sway, .05 * S(t) * sway, .05 * C(2 * t) * sway, 0), 'plants': (3 * C(2 * t), 0, 4 * S(t - .1)), 'neck1': (3 * C(2 * t), 0, -3 * S(t)), 'neck2': (4 * S(2 * t), 0, 0), 'sky': (0, 0, 0)}
    for i, (n, x, z) in enumerate(LEGS):
        a = t + (0, .5, .75, .25)[i]
        l = max(0, S(a))
        p[n + '1'] = (sw * C(a), 0, -x * 16 * up * l)
        p[n + '2'] = (-sw * C(a), 0, x * 16 * up * l, 0, .10 * up * l, 0)
    return p


R.clip('idle', 4.0)(lambda t: {'body': (0, 0, .5 * S(t), 0, .03 * S(t), 0), 'plants': (2 * S(t), 0, 2 * S(t + .2)), 'neck1': (3 * S(t), 5 * S(t + .1), 0), 'rose': (4 * S(2 * t), 0, 0)})
R.clip('walk', 2.2, stride=1.7)(lambda t: gait(t, 1.0, 16, 1))
R.clip('run', 1.15, stride=3.0)(lambda t: gait(t, 1.5, 24, 1.6))
R.clip('ready', 1.6)(lambda t: {'body': (3, 0, 1.2 * S(t), 0, -.06 + .02 * S(2 * t), 0), 'neck1': (-14, 8 * S(t), 0), 'plants': (4 * S(2 * t), 0, 0)})
R.clip('look', 3.0)(lambda t: {'neck1': (-16, 40 * S(t), 0), 'neck2': (6, 20 * S(t), 0), 'plants': (0, 0, 3 * S(t))})
R.clip('work', 2.0)(lambda t: {'body': (4, 0, 0, 0, -.08, 0), 'neck1': (16, 22 * S(t), 0), 'neck2': (10, 10 * S(t), 0), 'rose': (6 * S(3 * t), 0, 0), 'plants': (0, 0, 3 * S(t))})
R.clip('shake', .7, loop=False)(lambda t: {'body': (0, 0, 3 * S(4 * t)), 'sky': (0, 0, 0, 0, .30 * math.sin(math.pi * t), 0), 'plants': (9 * S(5 * t), 0, 9 * S(4 * t))})


@R.attack('pestone')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (min(1, h + .2), .5), (1, 0))
    p = {'body': (-9 * b, 0, 0, 0, .42 * b - .42 * f, 0), 'plants': (16 * f, 0, 0), 'neck1': (-26 * b + 18 * f, 0, 0)}
    for n, x, z in LEGS:
        p[n + '1'] = (0, 0, x * (10 * b - 24 * f), 0, 0, 0)
        p[n + '2'] = (0, 0, -x * (10 * b - 24 * f), 0, -.30 * b + .25 * f, 0)
    return p


@R.attack('vapore')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'body': (-5 * b + 4 * f, 0, 0), 'neck1': (-34 * b + 6 * f, 14 * S((t - w) * 2) * f, 0), 'neck2': (-24 * b - 20 * f, 0, 0), 'rose': (-10 * f, 0, 6 * S(18 * t) * f, 0, 0, 0, 1 + .14 * b + .08 * f), 'plants': (-6 * f, 0, 0)}


@R.attack('schegge')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'body': (-3 * b, 0, 4 * S(10 * t) * f), 'neck1': (-44 * b - 20 * f, 0, 0), 'neck2': (20 * b - 26 * f + 14 * S(9 * t) * f, 0, 0), 'plants': (0, 0, 10 * S(10 * t) * f)}


drop = {'body': (3, 0, -5, 0, -.72, 0), 'plants': (14, 0, 10), 'neck1': (34, 10, 0), 'neck2': (24, 0, 0)}
for n_, x_, z_ in LEGS:
    drop[n_ + '1'] = (0, 0, x_ * 58)
    drop[n_ + '2'] = (0, 0, -x_ * 26, -x_ * .1, .12, 0)
basics(R, 'body', fall=drop, loose=('plants', 'neck1', 'neck2'), size=1.6)
