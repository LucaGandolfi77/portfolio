"""L'Organo Maggiore: the State organ under the Opera. It does not walk. The whole hall is its body."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add

EBONY, GOLD, IVORY, RED, SILVER, COP, DARK = 0x3a2620, 0xd2a04c, 0xe9dfc6, 0x8a2f28, 0xb9c0c2, 0xb5683c, 0x1c1a1b
R = Rig('organo', [('root', None, (0, 0, 0)), ('body', 'root', (0, 1.0, 0)), ('towL', 'body', (2.6, 2.2, .3)), ('towM', 'body', (0, 5.2, .3)), ('towR', 'body', (-2.6, 2.2, .3)), ('jaw', 'body', (0, 1.5, 1.5)), ('heart', 'body', (0, 3.2, 1.2)), ('doorL', 'body', (.95, 3.2, 1.55)), ('doorR', 'body', (-.95, 3.2, 1.55)), ('lungL', 'body', (2.2, 1.0, -1.2)), ('lungR', 'body', (-2.2, 1.0, -1.2)), ('sun', 'body', (0, 9.2, .4))])
R.sockets = dict(grave='towL', media='towM', acuta='towR', cuore='heart')


def pipe(g, x, y, z, r, h, part, bone, col, lean=0.0):
    g.set(col, BRASS, part, bone, 55)
    dx = lean * h
    g.sweep([(x, y, z), (x + dx * .08, y + .28 + r, z), (x + dx, y + h, z)], [r * .25, r, r], n=9)
    g.set(DARK, IRON)
    g.box((x + dx * .12, y + .42 + r * 1.2, z + r * .93), (r * 1.1, r * .7, .05), taper=(.4, 1))
    g.set(GOLD, BRASS)
    if not g.lod:
        g.torus((x + dx, y + h - .03, z), r * 1.02, r * .10, n=12, m=4)


def build(lod=0):
    g = R.geo(lod)
    # case of dark wood with gilded edges
    g.set(EBONY, WOOD, 0, 'body', 30)
    g.box((0, .35, 0), (7.4, .70, 3.0), bevel=.08)
    g.box((0, 1.25, -.1), (6.6, 1.15, 2.4), bevel=.06)
    g.box((0, 3.4, -.7), (6.0, 3.3, 1.1), bevel=.05)
    g.box((0, 6.2, -.8), (3.6, 2.6, .9), bevel=.05)
    g.set(GOLD, BRASS)
    for y, w, d in ((.72, 7.5, 3.1), (1.85, 6.7, 2.5)):
        g.box((0, y, -.05), (w, .09, d), bevel=.03)
    # giants' shoulders: scrolls that carry the side towers
    for s in (1, -1):
        g.sweep([(s * 1.5, 1.95, .75), (s * 1.75, 2.5, .95), (s * 1.55, 3.1, 1.0), (s * 1.35, 3.6, .8)], .09, n=6)
        g.torus((s * 3.35, 1.62, 1.12), .30, .07, n=16, m=6, axis='z')
        g.torus((s * 3.35, 1.62, 1.12), .12, .06, n=10, m=5, axis='z')
        g.set(RED, ENAMEL)
        g.box((s * 2.2, 1.28, 1.12), (1.5, .72, .05), bevel=.02)
        g.set(GOLD, BRASS)
    # keyboards: five rows of ivory in an open mouth
    g.set(DARK, IRON)
    g.box((0, 1.35, 1.08), (2.5, .9, .10))
    g.set(EBONY, WOOD, 0, 'jaw')
    g.box((0, 1.0, 1.55), (2.6, .14, 1.0), bevel=.03)
    for k in range(4):
        g.set(IVORY, ENAMEL)
        g.box((0, 1.12 + k * .13, 1.72 - k * .20), (2.2, .05, .20))
        g.set(DARK, IRON)
        for i in range(15 if not lod else 0):
            if i % 7 not in (2, 6):
                g.box((-1.02 + i * .146, 1.16 + k * .13, 1.68 - k * .20), (.06, .05, .12))
    for i in range(12 if not lod else 6):       # stops, glowing
        x = -1.35 - .16 * (i % 3) if i % 2 else 1.35 + .16 * (i % 3)
        g.set(0xffc070, GLOW, 0, 'body')
        g.lathe([(.045, 1.15), (.05, 1.24)], n=7, axis='z', at=(x, 1.05 + .11 * (i // 2 % 5), 0))
    # wind trunks behind each tower, to see where they were
    g.set(DARK, IRON, 0, 'body')
    g.box((2.6, 2.05, .35), (2.0, .22, 1.1), bevel=.03)
    g.box((-2.6, 2.05, .35), (2.0, .22, 1.1), bevel=.03)
    g.box((0, 5.10, .15), (2.9, .22, 1.0), bevel=.03)
    # tower of the low voices: few, huge
    p = R.parts['grave']
    for i, (x, h) in enumerate(((1.95, 3.6), (2.65, 5.0), (3.4, 4.3))):
        pipe(g, x, 2.15, .55 + .15 * (i == 1), .34, h, p, 'towL', (COP, GOLD, COP)[i], .02)
    g.set(GOLD, BRASS, p, 'towL')
    g.box((2.66, 3.4, .98), (2.1, .12, .08), bevel=.02)
    # middle tower
    p = R.parts['media']
    for i in range(7 if not lod else 5):
        k = 7 if not lod else 5
        u = (i - (k - 1) / 2) / ((k - 1) / 2)
        pipe(g, u * 1.15, 5.18, .45 + .28 * (1 - u * u), .165, 3.3 - 1.3 * abs(u), p, 'towM', (SILVER, GOLD)[i % 2], .015 * u)
    g.set(GOLD, BRASS, p, 'towM')
    g.box((0, 6.15, .92), (2.5, .10, .08), bevel=.02)
    # tower of the high voices: a thicket of thin ones
    p = R.parts['acuta']
    m = 13 if not lod else 7
    for i in range(m):
        x = -1.7 - 1.9 * i / (m - 1)
        pipe(g, x, 2.15, .45 + .3 * (i % 2), .085, 2.2 + 1.9 * abs(math.sin(i * 1.1)), p, 'towR', (SILVER, 0xe8d9a8)[i % 2], -.02)
    g.set(GOLD, BRASS, p, 'towR')
    g.box((-2.65, 3.1, .92), (2.1, .10, .08), bevel=.02)
    # doors and the heart: the tuning bar of the city, held in a cage
    g.set(DARK, IRON, 0, 'body')
    g.box((0, 3.25, .0), (1.9, 2.1, .3))
    for s, b in ((1, 'doorL'), (-1, 'doorR')):
        g.set(RED, ENAMEL, 0, b)
        g.box((s * .50, 3.25, 1.05), (.92, 2.0, .10), bevel=.03)
        g.set(GOLD, BRASS)
        g.torus((s * .50, 3.45, 1.12), .28, .03, n=16, m=5, axis='z')
        g.sweep([(s * .50, 2.45, 1.12), (s * .68, 2.75, 1.12), (s * .50, 3.1, 1.12), (s * .34, 2.75, 1.12), (s * .50, 2.45, 1.12)], .02, n=4)
    p = R.parts['cuore']
    g.set(GOLD, BRASS, p, 'heart', 50)
    for x in (-.26, .26):
        g.sweep([(x, 4.1, .55), (x, 3.0, .55), (x * .5, 2.72, .55), (0, 2.66, .55)], .075, n=7)
    g.tube((0, 2.66, .55), (0, 2.25, .55), .09, n=7)
    g.set(0xffb050, GLOW)
    g.ball((0, 3.35, .55), .20, n=10, m=6)
    # bellows at the back, big as rooms
    for s, b in ((1, 'lungL'), (-1, 'lungR')):
        g.set(0x5a3426, CLOTH, 0, b, 20)
        k = 9 if not lod else 5
        g.loft([dict(c=(s * 2.2, .72 + i * 1.5 / (k - 1), -1.75), r=(1.05 * (1 if i % 2 == 0 else .86), .72 * (1 if i % 2 == 0 else .86)), sq=8) for i in range(k)], n=4)
        g.set(EBONY, WOOD)
        g.box((s * 2.2, 2.28, -1.75), (2.1, .12, 1.45), bevel=.03)
    # a gilded sun with a closed eye
    g.set(GOLD, BRASS, 0, 'sun', 50)
    g.lathe([(.05, .30), (.46, .34), (.50, .42), (.40, .50), (.10, .56)], n=16, axis='z', at=(0, 9.15, 0))
    for i in range(14):
        a = i * 2 * math.pi / 14
        L = .95 if i % 2 else .74
        d, q = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        c = np.array([0, 9.15, .40])
        g.quad(c + d * .46 - q * .09, c + d * .46 + q * .09, c + d * L + q * .01, c + d * L - q * .01, two=True)
    g.set(0xffe2a0, GLOW)
    g.box((0, 9.15, .565), (.5, .05, .04))
    return g


def breathe(t, k=1.0):
    return {'lungL': (0, 0, 0, 0, .10 * S(t) * k, 0, 1 + .03 * S(t) * k), 'lungR': (0, 0, 0, 0, -.10 * S(t) * k, 0, 1 - .03 * S(t) * k), 'towL': (0, 0, .5 * S(t) * k), 'towR': (0, 0, -.5 * S(t + .2) * k), 'towM': (0, 0, 0, 0, .02 * S(2 * t) * k, 0), 'sun': (0, 0, 10 * S(t) * k), 'jaw': (0, 0, 0, 0, 0, 0)}


opened = {'doorL': (0, 72, 0, .85, 0, .3), 'doorR': (0, -72, 0, -.85, 0, .3)}
R.clip('idle', 4.0)(lambda t: breathe(t))
R.clip('ready', 2.0)(lambda t: breathe(t, 2))
R.clip('open', 2.0)(lambda t: add(breathe(t, 2.5), opened, {'heart': (0, 0, 0, 0, 0, .55, 1 + .05 * S(2 * t))}))
R.clip('shake', .7, loop=False)(lambda t: {'body': (0, 0, .8 * S(5 * t)), 'sun': (0, 0, 60 * t)})


@R.attack('terremoto')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, .4), (1, 0))
    return {'towL': (-6 * b, 0, -4 * b, 0, .45 * b - .15 * f, 0), 'body': (0, 0, .7 * S(16 * t) * f, 0, .05 * abs(S(14 * t)) * f, 0), 'lungL': (0, 0, 0, 0, 0, 0, 1 + .12 * b), 'lungR': (0, 0, 0, 0, 0, 0, 1 + .12 * b)}


@R.attack('raggiera')
def _(t, w, h):
    b, f = K(t, (0, 0), (w, 1), (h, .7), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1), (h, 1), (1, 0))
    return {'towR': (8 * b, 0, 4 * b, 0, .16 * f * abs(S(9 * t)), 0), 'jaw': (0, 0, 0, 0, .05 * f * abs(S(9 * t)), 0), 'sun': (0, 0, 220 * t)}


@R.attack('pioggia')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'towM': (-8 * f, 0, 0, 0, -.25 * b + .35 * f, 0), 'sun': (0, 0, -180 * t, 0, .2 * f, 0)}


@R.attack('soffio')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'jaw': (16 * b + 24 * f, 0, 0, 0, -.12 * f, .20 * f), 'lungL': (0, 0, 0, 0, .3 * b - .3 * f, 0), 'lungR': (0, 0, 0, 0, .3 * b - .3 * f, 0), 'body': (0, 0, .5 * S(18 * t) * f)}


basics(R, 'body', fall={'body': (0, 0, 0), 'towL': (4, 0, -9, .2, -.2, 0), 'towR': (3, 0, 11, -.2, -.1, 0), 'towM': (-9, 0, 5, 0, -.3, 0), 'sun': (0, 0, 80, 0, -.4, 0), 'jaw': (24, 0, 0), 'lungL': (0, 0, 0, 0, -.5, 0), 'lungR': (0, 0, 0, 0, -.5, 0)}, loose=('towL', 'towM', 'towR', 'sun'), size=5)
