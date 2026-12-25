"""The Barberia: a fairground organ on wheels. While it plays, the others keep time and never tire."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add, horn, wheel

CREAM_, RED, GOLD, BLUE, DARK, LEATHER = 0xe9dcc0, 0xa8392c, 0xd2a04c, 0x2f6d73, 0x231f1f, 0x5a3426
R = Rig('barberia', [('root', None, (0, 0, 0)), ('body', 'root', (0, .55, 0)), ('wFL', 'root', (.86, .34, .55)), ('wFR', 'root', (-.86, .34, .55)), ('wBL', 'root', (.86, .34, -.60)), ('wBR', 'root', (-.86, .34, -.60)),
                     ('pipes', 'body', (0, 1.95, .50)), ('roll', 'body', (0, 1.25, .80)), ('lungs', 'body', (0, 1.45, -.72)), ('armL', 'body', (1.05, 1.55, .35)), ('armR', 'body', (-1.05, 1.55, .35)), ('crown', 'body', (0, 2.75, .1)), ('crank', 'body', (1.06, 1.25, -.2))])
R.sockets = dict(canne='pipes', rullo='roll', mantice='lungs')
R.spin = {'wFL': .34, 'wFR': .34, 'wBL': .34, 'wBR': .34}


def build(lod=0):
    g = R.geo(lod)
    for b, x, z in (('wFL', .90, .55), ('wFR', -.90, .55), ('wBL', .90, -.60), ('wBR', -.90, -.60)):
        g.cur_part = 0
        wheel(g, (x, .34, z), .34, .09, b, rim=0x7a2a20, spoke=0xe0b85c, spokes=8, hub=.09)
    # cabinet
    g.set(RED, ENAMEL, 0, 'body', 35)
    g.box((0, .62, 0), (1.70, .20, 1.50), bevel=.04)
    g.set(CREAM_, ENAMEL)
    g.box((0, 1.30, 0), (1.64, 1.20, 1.20), bevel=.05)
    g.set(GOLD, BRASS)
    for y in (.74, 1.90):
        g.box((0, y, 0), (1.76, .07, 1.32), bevel=.02)
    # painted panels and scrolls
    for x in (-.56, .56):
        g.set(BLUE, ENAMEL)
        g.box((x, 1.33, .605), (.36, .92, .03), bevel=.012)
        g.set(GOLD, BRASS)
        g.torus((x, 1.55, .625), .12, .018, n=14, m=4, axis='z')
        g.torus((x, 1.12, .625), .09, .016, n=12, m=4, axis='z', arc=.7)
    for s in (1, -1):
        g.set(BLUE, ENAMEL)
        g.box((s * .825, 1.33, 0), (.03, .86, .80), bevel=.012)
        g.set(GOLD, BRASS)
        g.torus((s * .842, 1.33, 0), .22, .02, n=16, m=4, axis='x')
    # proscenium: an arched front with scrolls at the shoulders
    g.set(CREAM_, ENAMEL, bone='body')
    pts = [(-1.02, 1.90), (1.02, 1.90), (1.06, 2.15), (.94, 2.32), (.84, 2.58), (.52, 2.78), (.20, 2.92), (0, 2.96), (-.20, 2.92), (-.52, 2.78), (-.84, 2.58), (-.94, 2.32), (-1.06, 2.15)]
    g.xf = np.eye(4)
    g.xf[2, 3] = .28
    g.plate(pts, .10, axis='z')
    g.xf = np.eye(4)
    g.set(GOLD, BRASS)
    g.sweep([(x, y, .34) for x, y in pts[2:]], .032, n=5)
    for s in (1, -1):
        g.torus((s * .98, 2.16, .33), .14, .035, n=14, m=5, axis='z')
        g.torus((s * .98, 2.16, .33), .06, .028, n=10, m=5, axis='z')
    g.set(0xffd98a, GLOW)
    for i in range(9):
        a = math.pi * (i + .5) / 9
        g.ball((math.cos(a) * .86, 2.06 + math.sin(a) * .74, .345), .036, n=6, m=3)
    # crown with a lyre
    g.set(GOLD, BRASS, bone='crown')
    g.sweep([(0, 2.90, .28), (.17, 3.0, .28), (.13, 3.20, .28), (.20, 3.34, .28)], .026, n=5)
    g.sweep([(0, 2.90, .28), (-.17, 3.0, .28), (-.13, 3.20, .28), (-.20, 3.34, .28)], .026, n=5)
    g.tube((-.15, 3.22, .28), (.15, 3.22, .28), .018, n=5)
    for x in (-.05, 0, .05):
        g.tube((x, 2.95, .28), (x, 3.22, .28), .007, n=4, caps=False)
    # pipes (part canne): two fans that open towards the middle; dark holes behind
    g.set(DARK, IRON, 0, 'body')
    g.box((0, 2.0, .42), (1.60, .12, .22))
    p = R.parts['canne']
    n = 11 if not lod else 7
    for i in range(n):
        u = (i - (n - 1) / 2) / ((n - 1) / 2)
        L = .42 + .42 * abs(u) ** 1.2
        x = u * .72
        tilt = u * .10
        g.set((GOLD, 0xd9dde0)[i % 2], BRASS, p, 'pipes', 50)
        a, b = (x, 1.96, .52), (x + tilt * L, 1.96 + L, .56)
        r = .052 + .012 * abs(u)
        g.tube(a, b, r * .7, r, n=8)
        g.set(DARK, IRON)
        g.box((x + tilt * .14, 2.09, .52 + r), (r * 1.2, .05, .02))
    g.set(RED, ENAMEL, p, 'pipes')
    g.box((0, 1.97, .54), (1.62, .07, .20), bevel=.015)
    # music roll (part rullo): punched paper running between two drums
    g.set(DARK, IRON, 0, 'body')
    g.box((0, 1.28, .59), (.52, .72, .06))
    p = R.parts['rullo']
    g.set(GOLD, BRASS, p, 'roll', 50)
    for y in (1.02, 1.50):
        g.lathe([(.07, -.36), (.13, -.33), (.13, -.28), (.09, -.26), (.09, .26), (.13, .28), (.13, .33), (.07, .36)], n=12, axis='x', at=(0, y, .80))
    g.set(0xf0e4c4, PAPER)
    g.quad((-.25, 1.02, .895), (.25, 1.02, .895), (.25, 1.50, .895), (-.25, 1.50, .895), two=True)
    if not lod:
        g.set(DARK, PAPER)
        rng = np.random.RandomState(3)
        for i in range(16):
            x, y, l = -.20 + .057 * (i % 8), 1.08 + .19 * (i // 8) + .05 * rng.rand(), .05 + .09 * rng.rand()
            g.quad((x, y, .898), (x + .03, y, .898), (x + .03, y + l, .898), (x, y + l, .898))
    # lungs (part mantice): accordion of leather that breathes
    g.set(DARK, IRON, 0, 'body')
    g.box((0, 1.42, -.61), (1.0, .80, .04))
    p = R.parts['mantice']
    folds = 6 if not lod else 3
    g.set(LEATHER, CLOTH, p, 'lungs', 20)
    rings = []
    for i in range(folds * 2 + 1):
        k = 1.0 if i % 2 == 0 else .84
        rings.append(dict(c=(0, 1.42, -.64 - .50 * i / (folds * 2)), r=(.52 * k, .42 * k), u=(1, 0, 0), v=(0, 1, 0)))
    g.loft(rings, n=4, phase=.5, power=8)
    g.set(0x7a4a30, WOOD)
    g.box((0, 1.42, -1.17), (1.02, .82, .06), bevel=.02)
    g.set(GOLD, BRASS)
    g.torus((0, 1.42, -1.21), .16, .024, n=14, m=5, axis='z')
    # drum and cymbals beaten by two levers
    for s, b in ((1, 'armL'), (-1, 'armR')):
        g.set(0x9aa3a6, IRON, 0, 'body')
        g.tube((s * .84, 1.55, .35), (s * 1.06, 1.55, .35), .03, n=6)
        g.set(GOLD, BRASS, bone=b)
        g.ball((s * 1.05, 1.55, .35), .06, n=7, m=4)
        g.sweep([(s * 1.05, 1.55, .35), (s * 1.12, 1.76, .42), (s * 1.10, 1.96, .56)], .022, n=5)
        g.set(RED, WOOD)
        g.ball((s * 1.10, 1.99, .59), .065, n=7, m=4)
    g.set(CREAM_, ENAMEL, 0, 'body')
    g.lathe([(.23, .97), (.25, .99), (.25, 1.17), (.23, 1.19)], n=14, axis='x', at=(0, 1.12, .15))
    g.set(GOLD, BRASS)
    g.lathe([(.02, -1.22), (.24, -1.16), (.03, -1.13)], n=14, axis='x', at=(0, 1.15, .15))
    g.lathe([(.03, -1.08), (.24, -1.05), (.02, -.99)], n=14, axis='x', at=(0, 1.15, .15))
    # crank that turns by itself
    g.set(0x9aa3a6, IRON, bone='crank')
    g.tube((.82, 1.25, -.25), (1.02, 1.25, -.25), .03, n=6)
    g.tube((1.0, 1.25, -.25), (1.0, 1.50, -.25), .026, n=6)
    g.set(0x5a3a24, WOOD)
    g.tube((1.0, 1.50, -.25), (1.18, 1.50, -.25), .04, n=7)
    # eyes: two footlights
    for x in (-.30, .30):
        g.set(GOLD, BRASS, 0, 'body')
        g.lathe([(.08, .60), (.11, .66), (.11, .72)], n=10, axis='z', at=(x, .88, 0))
        g.set(0xffd98a, GLOW)
        g.lathe([(.098, .718), (.05, .74)], n=10, axis='z', at=(x, .88, 0))
    return g


def play(t, k=1.0):
    return {'body': (0, 0, .8 * S(t) * k, 0, .018 * abs(S(2 * t)) * k, 0), 'lungs': (0, 0, 0, 0, 0, -.06 + .08 * S(t) * k, 1 + .05 * S(t) * k), 'crank': (360 * t, 0, 0), 'roll': (0, 0, 0), 'armL': (0, 0, 34 * max(0, S(2 * t)) * k), 'armR': (0, 0, -34 * max(0, S(2 * t + .5)) * k), 'pipes': (0, 0, 0, 0, .012 * S(4 * t) * k, 0)}


R.clip('idle', 2.0)(lambda t: play(t, .7))
R.clip('walk', 1.2, stride=1.3)(lambda t: add(play(t), {'body': (1.5 * S(2 * t), 0, 1.5 * S(t))}))
R.clip('run', .8, stride=2.2)(lambda t: add(play(t, 1.2), {'body': (4 + 2 * S(2 * t), 0, 2.4 * S(t))}))
R.clip('ready', 1.0)(lambda t: add(play(t, 1.3), {'body': (-3, 0, 0)}))
R.clip('look', 2.4)(lambda t: add(play(t, .4), {'body': (0, 14 * S(t), 0)}))
R.clip('work', 1.2)(lambda t: add(play(t, 1.4), {'crown': (0, 0, 6 * S(t))}))
R.clip('shake', .7, loop=False)(lambda t: {'body': (0, 0, 4 * S(5 * t)), 'pipes': (0, 0, 0, 0, .12 * math.sin(math.pi * t), 0), 'lungs': (0, 0, 0, 0, 0, .18 * math.sin(math.pi * t))})


@R.attack('note')
def _(t, w, h):
    b, f = K(t, (0, 0), (w, 1), (h, .6), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1), (h, 1), (1, 0))
    return {'body': (-8 * b, 0, 3 * S(6 * t) * f), 'lungs': (0, 0, 0, 0, 0, -.16 * b + .22 * f * abs(S(8 * t))), 'pipes': (-10 * b, 0, 0, 0, .10 * f * abs(S(8 * t)), 0), 'crank': (1080 * t, 0, 0), 'armL': (0, 0, 40 * f * abs(S(8 * t))), 'armR': (0, 0, -40 * f * abs(S(8 * t + .25)))}


@R.attack('fortissimo')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, .8), (1, 0))
    return {'body': (0, 0, 2 * S(16 * t) * b, 0, -.10 * b + .10 * f, 0, 1 - .05 * b + .06 * f), 'lungs': (0, 0, 0, 0, 0, -.26 * b + .26 * f), 'pipes': (0, 0, 0, 0, -.08 * b + .26 * f, 0), 'crown': (0, 0, 0, 0, .12 * f, 0), 'armL': (0, 0, 60 * b - 30 * f), 'armR': (0, 0, -60 * b + 30 * f)}


@R.attack('spallata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (min(1, h + .15), .6), (1, 0))
    return {'body': (-17 * b + 17 * f, 0, 0, 0, .10 * b, -.18 * b + .30 * f), 'lungs': (0, 0, 0, 0, 0, .12 * b), 'crown': (-10 * f, 0, 0)}


basics(R, 'body', fall={'body': (4, 0, 15, .05, -.24, 0), 'lungs': (18, 0, 0, 0, -.12, .22), 'armL': (0, 0, -80), 'armR': (0, 0, 80), 'crown': (0, 0, -24), 'wFL': (0, 0, 30, .10, -.05, 0), 'pipes': (8, 0, 0)}, loose=('lungs', 'crown', 'armL', 'armR'), size=1.3)
