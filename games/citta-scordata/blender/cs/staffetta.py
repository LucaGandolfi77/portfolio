"""The Staffetta: a high-wheeler of the Post, kept upright by a gyroscope. It has been delivering the same letters for eleven years."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add, horn, wheel

BLUE, GOLD, LEATHER, DARK, CREAM_, COP = 0x24507a, 0xc99a4e, 0x7a4a2a, 0x20282a, 0xe9dfc6, 0xb5683c
R = Rig('staffetta', [('root', None, (0, 0, 0)), ('body', 'root', (0, .86, -.1)), ('fork', 'body', (0, 1.86, .24)), ('big', 'fork', (0, .86, .30)), ('small', 'body', (0, .27, -1.02)), ('bar', 'fork', (0, 1.96, .28)), ('bell', 'bar', (0, 2.05, .50)),
                      ('bags', 'body', (0, 1.62, -.42)), ('gyro', 'body', (0, 1.30, -.12)), ('piston', 'fork', (.30, .86, .30)), ('saddle', 'body', (0, 1.78, -.16))])
R.sockets = dict(campanello='bell', borsa='bags', pistone='piston')
R.spin = {'big': .86, 'small': .27}


def build(lod=0):
    g = R.geo(lod)
    wheel(g, (0, .86, .30), .86, .075, 'big', tyre=0x2a2320, spoke=0xd8c08a, spokes=16, hub=.10, mat=CLOTH)
    g.set(BLUE, ENAMEL, bone='big')
    g.torus((0, .86, .30), .775, .022, n=24, m=5, axis='x')
    wheel(g, (0, .27, -1.02), .27, .06, 'small', tyre=0x2a2320, spoke=0xd8c08a, spokes=8, hub=.05, mat=CLOTH)
    # fork
    g.set(BLUE, IRON, 0, 'fork', 50)
    for x in (-.11, .11):
        g.sweep([(x, .86, .30), (x, 1.40, .28), (x * .8, 1.78, .25)], [.028, .032, .035], n=6)
    g.set(GOLD, BRASS)
    g.lathe([(.05, 1.72), (.07, 1.76), (.07, 1.90), (.045, 1.94)], n=10, at=(0, 0, .25))
    # backbone, one long curve
    g.set(BLUE, IRON, bone='body')
    g.sweep([(0, 1.82, .20), (0, 1.84, 0), (0, 1.70, -.34), (0, 1.36, -.70), (0, .88, -.94), (0, .50, -1.03)], [.05, .052, .05, .046, .04, .034], n=8)
    for x in (-.055, .055):
        g.box((x, .38, -1.03), (.018, .28, .05))
    # crest of the Post on the neck
    g.set(CREAM_, ENAMEL)
    g.box((0, 1.60, .335), (.20, .24, .02), bevel=.01)
    g.set(0xb8483a, ENAMEL)
    g.box((0, 1.60, .348), (.12, .13, .012))
    # gyroscope that keeps it from falling
    g.set(GOLD, BRASS, bone='body')
    g.torus((0, 1.30, -.12), .235, .018, n=20, m=5, axis='z')
    g.sweep([(0, 1.53, -.12), (0, 1.68, -.14), (0, 1.80, -.12)], .022, n=5)
    g.set(0x8a9296, IRON, bone='gyro')
    g.lathe([(.05, -.05), (.19, -.03), (.205, 0), (.19, .03), (.05, .05)], n=16, at=(0, 1.30, -.12))
    g.set(0xff9a3a, GLOW)
    g.lathe([(.206, -.012), (.206, .012)], n=16, at=(0, 1.30, -.12), caps=False)
    # firebox at the nape, thin chimney
    g.set(DARK, IRON, bone='body')
    g.lathe([(.05, -.18), (.12, -.16), (.13, .02), (.09, .10)], n=10, axis='z', at=(0, 1.62, -.10))
    g.set(COP, COPPER)
    g.sweep([(-.10, 1.62, -.10), (-.20, 1.72, -.22), (-.21, 2.02, -.34), (-.20, 2.18, -.44)], [.03, .032, .032, .042], n=6)
    # saddle, still waiting for the postman
    g.set(LEATHER, CLOTH, bone='saddle', smooth=60)
    g.loft([dict(c=(0, 1.84, .06), r=(.035, .02), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.86, -.06), r=(.06, .032), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.88, -.24), r=(.14, .045), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.93, -.33), r=(.12, .035), u=(1, 0, 0), v=(0, 1, 0))], n=10)
    g.set(0x9aa3a6, IRON)
    for x in (-.06, .06):
        g.sweep([(x, 1.84, -.24), (x, 1.76, -.30), (x * .5, 1.70, -.30)], .012, n=4)
    # handlebar like a moustache
    g.set(GOLD, BRASS, 0, 'bar')
    g.sweep([(-.46, 1.84, .10), (-.47, 1.92, .22), (-.34, 1.99, .32), (0, 1.98, .30), (.34, 1.99, .32), (.47, 1.92, .22), (.46, 1.84, .10)], .021, n=6)
    g.set(LEATHER, CLOTH)
    for x in (-.462, .462):
        g.tube((x, 1.84, .09), (x, 1.90, .19), .032, n=7)
    # bell-horn (part campanello), with the lamp-eye under it
    p = R.parts['campanello']
    g.set(GOLD, BRASS, p, 'bell', 60)
    g.sweep([(0, 1.98, .32), (0, 2.06, .38), (0, 2.08, .46)], .025, n=6)
    horn(g, (0, 2.10, .44), .26, .04, .16, 'bell', GOLD)
    for x in (-.13, .13):
        g.set(0x9aa3a6, BRASS)
        g.lathe([(.075, 2.10), (.07, 2.14), (.04, 2.18), (.01, 2.19)], n=10, at=(x, 0, .42))
    g.set(DARK, IRON)
    g.lathe([(.05, .36), (.085, .40), (.085, .52)], n=10, axis='z', at=(0, 1.92, .02))
    g.set(0xffd98a, GLOW)
    g.lathe([(.078, .538), (.05, .556)], n=10, axis='z', at=(0, 1.92, 0))
    # two mail bags (part borsa)
    g.set(DARK, IRON, 0, 'body')
    g.tube((-.24, 1.58, -.46), (.24, 1.58, -.46), .02, n=5)
    p = R.parts['borsa']
    for x in (-.25, .25):
        g.set(LEATHER, CLOTH, p, 'bags', 40)
        g.box((x, 1.30, -.52), (.15, .44, .40), bevel=.035, taper=(.75, .92))
        g.set(0x4a2c1a, CLOTH)
        g.box((x * 1.30, 1.42, -.52), (.03, .22, .36), bevel=.01)
        g.set(GOLD, BRASS)
        g.box((x * 1.37, 1.33, -.52), (.02, .05, .05))
        g.set(CREAM_, PAPER)
        for i in range(3):
            g.box((x, 1.54 + .02 * (i % 2), -.62 + i * .10), (.09, .08, .012), rot=np.array([[1, 0, 0], [0, .97, -.2 + .15 * i], [0, .2 - .15 * i, .97]]))
    # steam cylinder on the crank (part pistone)
    g.set(DARK, IRON, 0, 'fork')
    g.lathe([(.05, .10), (.05, .30)], n=8, axis='x', at=(0, .86, .30))
    p = R.parts['pistone']
    g.set(COP, COPPER, p, 'piston', 50)
    g.lathe([(.06, 1.02), (.105, 1.05), (.105, 1.36), (.06, 1.40)], n=12, at=(.27, 0, .30))
    g.set(GOLD, BRASS)
    g.torus((.27, 1.09, .30), .11, .016, n=12, m=5)
    g.torus((.27, 1.31, .30), .11, .016, n=12, m=5)
    g.tube((.27, 1.04, .30), (.27, .80, .30), .025, n=6)
    g.lathe([(.055, -.03), (.055, .03)], n=9, axis='x', at=(.27, .80, .30))
    return g


ride = lambda t, a, l: {'body': (l, 0, a * S(t), 0, .012 * abs(S(2 * t)), 0), 'fork': (0, a * 1.2 * S(t + .25), 0), 'gyro': (0, 720 * t, 0), 'bags': (6 * S(2 * t), 0, a * S(t + .3)), 'bell': (3 * S(2 * t), 0, 0), 'piston': (0, 0, 0, 0, .05 * S(t), 0)}
R.clip('idle', 2.4)(lambda t: add(ride(t, 3, 0), {'fork': (0, 10 * S(t), 0)}))
R.clip('walk', 1.0, stride=2.7)(lambda t: ride(t, 3.5, 1))
R.clip('run', .62, stride=5.4)(lambda t: ride(t, 5, 5))
R.clip('ready', .9)(lambda t: add(ride(t, 5, 3), {'body': (0, 0, 0, 0, 0, .05 * S(t))}))
R.clip('look', 2.2)(lambda t: add(ride(t, 2, -2), {'fork': (0, 42 * S(t), 0)}))
R.clip('work', 1.4)(lambda t: add(ride(t, 2, 2), {'bags': (14 * S(t), 0, 0), 'fork': (0, 18 * S(t), 0)}))
R.clip('shake', .7, loop=False)(lambda t: add(ride(t, 3, 0), {'body': (0, 0, 12 * S(3 * t)), 'fork': (0, 26 * S(4 * t), 0)}))


@R.attack('carica')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return add(ride(t * 2, 2, 0), {'body': (-16 * b + 9 * f, 0, 3 * S(18 * t) * b, 0, .10 * b, -.14 * b), 'bell': (-20 * b + 20 * f, 0, 0), 'bags': (-24 * f, 0, 0)})


@R.attack('lettere')
def _(t, w, h):
    b, f = K(t, (0, 0), (w, 1), (h, 1), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1), (h, 1), (1, 0))
    return add(ride(t, 2, 0), {'body': (0, 0, -9 * b), 'fork': (0, -26 * b, 0), 'bags': (30 * b, 0, 10 * f * S(8 * t), 0, .05 * f, .08 * f)})


@R.attack('impennata')
def _(t, w, h):
    b = K(t, (0, 0), (w * .85, 1, 'out'), (w, 0, 'in'), (1, 0))
    return add(ride(t, 2, 0), {'body': (-38 * b, 0, 0, 0, .10 * b, -.10 * b), 'fork': (-10 * b, 0, 0)})


basics(R, 'body', fall={'body': (0, 0, 62, .28, -.52, 0), 'fork': (0, 34, 0), 'bags': (0, 0, -24), 'bell': (20, 0, 0)}, loose=('bell', 'bags', 'fork'))
