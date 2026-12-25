"""The Lampionaia: a Paris street lamp that pulled its feet out of the pavement and never stopped its round."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C

GREEN, GREEN_D, OLD, GOLD, FLAME, COP = 0x2f5a4c, 0x1d3a33, 0x8a7a5c, 0xc99a4e, 0xffc873, 0xb5683c
R = Rig('lampionaia', [('root', None, (0, 0, 0)), ('base', 'root', (0, .42, 0)),
                       ('foot0', 'base', (.36, .30, .36)), ('foot1', 'base', (-.36, .30, .36)), ('foot2', 'base', (.36, .30, -.36)), ('foot3', 'base', (-.36, .30, -.36)),
                       ('tank', 'base', (0, .75, -.42)), ('mast1', 'base', (0, 1.05, 0)), ('valve', 'mast1', (0, 1.95, .1)), ('mast2', 'mast1', (0, 2.05, 0)), ('bar', 'mast2', (0, 2.62, 0)),
                       ('neck', 'mast2', (0, 3.05, 0)), ('hook', 'neck', (0, 3.78, .22)), ('lamp', 'hook', (0, 3.72, .55))])
R.sockets = dict(lente='lamp', bombola='tank', sfiato='valve')


def build(lod=0):
    g = R.geo(lod)
    # ── pedestal: an octagonal cast-iron foot with a plinth, garlands and a small door
    g.set(GREEN, IRON, 0, 'base', 35)
    g.lathe([(.40, .30), (.44, .34), (.44, .42), (.37, .47), (.33, .60), (.29, .92), (.33, .97), (.33, 1.03), (.24, 1.08), (.17, 1.12)], n=8)
    g.set(GOLD, BRASS)
    g.torus((0, .45, 0), .385, .022, n=16, m=5)
    g.torus((0, .985, 0), .325, .020, n=16, m=5)
    g.set(GREEN_D, IRON)
    g.box((0, .70, .318), (.24, .30, .03), bevel=.01, rot=None)
    g.set(GOLD, BRASS)
    g.ball((.07, .70, .345), .018, n=6, m=3)
    g.lathe([(.05, .333), (.05, .343)], n=10, axis='z', at=(0, .76, 0))
    # skirt of roots torn from the pavement
    g.set(0x5a5148, STONE)
    for i in range(7):
        a = i * .9 + .2
        g.box((math.cos(a) * .33, .285, math.sin(a) * .33), (.13, .09, .12), rot=None, taper=(.7, .7))
    # four stubby feet with boots of iron
    for i, (x, z) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
        b = f'foot{i}'
        g.set(GREEN_D, IRON, bone=b)
        g.sweep([(x * .30, .40, z * .30), (x * .40, .34, z * .40), (x * .43, .20, z * .43), (x * .42, .10, z * .42)], [.060, .075, .055, .050], n=7)
        g.lathe([(.10, 0), (.115, .03), (.10, .085), (.05, .12)], n=9, at=(x * .43, 0, z * .43))
        g.set(GOLD, BRASS)
        g.ball((x * .425, .335, z * .425), .050, n=8, m=4)
    # ── mast
    g.set(GREEN, IRON, 0, 'mast1', 45)
    g.lathe([(.13, 1.08), (.15, 1.13), (.105, 1.20), (.088, 1.55), (.082, 1.80), (.12, 1.84), (.12, 1.88), (.075, 1.93), (.075, 2.02)], n=10)
    for i in range(8 if not lod else 0):  # flutes
        a = i * math.pi / 4
        g.tube((math.cos(a) * .100, 1.24, math.sin(a) * .100), (math.cos(a) * .086, 1.78, math.sin(a) * .086), .013, n=4)
    g.set(GOLD, BRASS)
    g.torus((0, 1.86, 0), .118, .020, n=14, m=5)
    g.set(0x3a2f28, IRON)   # stub left where the valve was
    g.tube((0, 1.95, .05), (0, 1.95, .125), .042, n=8)
    g.set(GREEN, IRON, 0, 'mast2')
    g.ball((0, 2.05, 0), .098, n=10, m=5)
    g.lathe([(.070, 2.08), (.066, 2.50), (.095, 2.54), (.095, 2.58), (.060, 2.62), (.058, 2.95), (.085, 3.0), (.060, 3.05)], n=9)
    g.set(GOLD, BRASS)
    g.torus((0, 2.56, 0), .094, .016, n=12, m=5)
    # ladder bar: the lamp's only gesture
    g.set(GREEN_D, IRON, bone='bar')
    g.tube((-.52, 2.62, 0), (.52, 2.62, 0), .026, n=7)
    g.set(GOLD, BRASS)
    for x in (-.54, .54):
        g.ball((x, 2.62, 0), .050, n=8, m=4)
    g.set(GREEN_D, IRON)
    for x in (-1, 1):
        g.sweep([(x * .07, 2.45, 0), (x * .22, 2.44, 0), (x * .30, 2.53, 0), (x * .28, 2.60, 0)], .014, n=5)
    # ── neck: a bishop's crook
    g.set(GREEN, IRON, 0)
    a = [(0, 3.02, 0), (0, 3.30, -.03), (0, 3.60, -.02), (0, 3.86, .08), (0, 3.98, .28), (0, 3.93, .46), (0, 3.80, .55)]
    g.sweep(a, [.062, .058, .054, .050, .046, .040, .034], n=8, bones=[('mast2', 'neck', .5), 'neck', 'neck', ('neck', 'hook', .5), 'hook', 'hook', 'hook'])
    g.set(GREEN_D, IRON, bone='neck')
    g.sweep([(0, 3.30, .02), (0, 3.38, .20), (0, 3.56, .25), (0, 3.62, .12), (0, 3.52, .08)], [.022, .022, .02, .018, .014], n=5)
    g.set(GOLD, BRASS, bone='neck')
    g.torus((0, 3.32, -.03), .066, .016, n=10, m=5)
    # bare burner under the lantern
    g.set(COP, COPPER, bone='lamp')
    g.tube((0, 3.76, .55), (0, 3.34, .55), .020, n=6)
    g.lathe([(.05, 3.30), (.055, 3.34), (.02, 3.37)], n=8, at=(0, 0, .55))
    # ── lantern (part lente)
    p = R.parts['lente']
    g.set(GREEN, IRON, p, 'lamp', 30)
    z = .55
    g.lathe([(.02, 3.80), (.07, 3.77), (.06, 3.72), (.25, 3.60), (.26, 3.565), (.23, 3.555)], n=6, at=(0, 0, z))
    g.lathe([(.115, 3.02), (.155, 3.045), (.16, 3.08), (.13, 3.09)], n=6, at=(0, 0, z))
    g.set(GOLD, BRASS)
    g.ball((0, 3.81, z), .035, n=6, m=4)
    g.lathe([(.012, 2.90), (.045, 2.95), (.05, 2.985), (.02, 3.02)], n=8, at=(0, 0, z))
    for i in range(6):
        q = math.pi * 2 * (i + .5) / 6
        c, s = math.cos(q), math.sin(q)
        g.tube((c * .155, 3.08, z + s * .155), (c * .245, 3.57, z + s * .245), .013, n=4)
        g.ball((c * .262, 3.60, z + s * .262), .026, n=5, m=3)
    g.set(FLAME, GLOW)
    g.lathe([(.135, 3.09), (.225, 3.555)], n=6, at=(0, 0, z), caps=False)
    g.set(0xfff2d0, GLOW)
    g.lathe([(.03, 3.18), (.065, 3.26), (.045, 3.38), (.01, 3.50)], n=7, at=(0, 0, z))
    # ── gas cylinder (part bombola)
    g.set(0x3a2f28, IRON, 0, 'base')
    g.box((0, .60, -.36), (.12, .05, .16))
    g.box((0, .92, -.34), (.12, .05, .14))
    p = R.parts['bombola']
    g.set(COP, COPPER, p, 'tank', 50)
    g.lathe([(.04, .33), (.15, .36), (.19, .44), (.19, .98), (.15, 1.07), (.05, 1.11)], n=12, at=(0, 0, -.55))
    g.set(GOLD, BRASS)
    for y in (.52, .90):
        g.torus((0, y, -.55), .195, .018, n=14, m=5)
        g.rivets((0, y + .05, -.55), .19, 8)
    g.lathe([(.045, 1.10), (.045, 1.17), (.07, 1.18), (.07, 1.20)], n=8, at=(0, 0, -.55))
    g.sweep([(0, 1.17, -.55), (0, 1.30, -.50), (0, 1.36, -.30), (0, 1.30, -.12)], .022, n=6)
    g.set(0xf3e7cd, ENAMEL)
    g.lathe([(.09, .0), (.09, .012)], n=14, axis='z', at=(0, .72, -.752))
    g.set(0xc23b2a, ENAMEL)
    g.box((.02, .735, -.757), (.07, .012, .008), rot=np.array([[.8, -.6, 0], [.6, .8, 0], [0, 0, 1]]))
    # ── relief valve (part sfiato)
    p = R.parts['sfiato']
    g.set(GOLD, BRASS, p, 'valve')
    g.lathe([(.06, .10), (.075, .13), (.075, .20), (.05, .22), (.05, .27)], n=10, axis='z', at=(0, 1.95, 0))
    g.torus((0, 1.95, .29), .115, .020, n=14, m=5, axis='z')
    for i in range(4):
        q = i * math.pi / 2
        g.tube((0, 1.95, .29), (math.cos(q) * .11, 1.95 + math.sin(q) * .11, .29), .012, n=4)
    g.lathe([(.035, 0), (.035, .10), (.06, .13), (.06, .15)], n=8, at=(0, 2.02, .16))
    g.set(0xc23b2a, ENAMEL)
    g.ball((0, 1.95, .30), .035, n=8, m=4)
    return g


FEET = ('foot0', 'foot1', 'foot2', 'foot3')


def waddle(t, step, lift, sway, bend):
    o = {'base': (0, 0, sway * S(t), 0, abs(S(t)) * .045, 0), 'mast1': (bend, 0, -sway * 1.2 * S(t - .05)), 'mast2': (bend * .6 + 1.5 * C(2 * t), 0, -sway * .8 * S(t - .1)), 'neck': (-bend * .5, 0, 0), 'bar': (0, 5 * S(t), -sway * S(t - .15)),
         'lamp': (8 * C(2 * t + .1), 0, sway * 2.2 * S(t - .2)), 'tank': (3 * C(2 * t), 0, 0)}
    for i, f in enumerate(FEET):
        ph = (t + (0 if i in (0, 3) else .5)) % 1
        z = step * (.5 - ph / .55) if ph < .55 else step * (-.5 + (ph - .55) / .45)
        y = 0 if ph < .55 else lift * math.sin(math.pi * (ph - .55) / .45)
        o[f] = (0 if ph < .55 else 18 * math.sin(math.pi * (ph - .55) / .45), 0, 0, 0, y, z)
    return o


@R.clip('idle', 3.6)
def _(t):
    return {'base': (0, 0, .8 * S(t)), 'mast1': (1.5 * S(t + .1), 0, -.8 * S(t)), 'mast2': (1.5 * S(t), 0, 0), 'neck': (2 * S(t + .3), 0, 0), 'lamp': (4 * S(2 * t), 0, 3 * S(t + .2)), 'bar': (0, 2 * S(t), 0)}


R.clip('walk', 1.15, stride=.72)(lambda t: waddle(t, .36, .10, 3.5, 3))
R.clip('run', .62, stride=1.35)(lambda t: waddle(t, .62, .20, 6, 13))


@R.clip('ready', 1.3)
def _(t):
    return {'base': (0, 0, 0, 0, -.03, 0), 'mast1': (-12 + 1.5 * S(t), 0, 2 * S(t)), 'mast2': (20 + 2 * S(t + .2), 0, 0), 'neck': (22 + 3 * S(t + .3), 0, 0), 'lamp': (-26 + 4 * S(2 * t), 0, 0), 'bar': (0, 7 * S(t), 4 * S(2 * t))}


@R.clip('look', 2.6)
def _(t):
    y = 26 * S(t)
    return {'mast1': (4, y * .3, 0), 'mast2': (8, y * .4, 0), 'neck': (12 + 4 * C(2 * t), y * .7, 0), 'lamp': (-14, 0, 5 * S(t + .1)), 'bar': (0, y * .2, 0)}


@R.clip('work', 2.6)
def _(t):
    u = .5 - .5 * C(t)
    return {'base': (0, 0, 0, 0, .02 * u, 0), 'mast1': (6 * u, 0, 0), 'mast2': (6 * u, 0, 4 * S(2 * t) * u), 'neck': (-16 * u, 0, 6 * S(t)), 'hook': (-14 * u, 0, 0), 'lamp': (20 * u, 0, 0, 0, .05 * u, .05 * u), 'bar': (0, 0, 10 * u)}


@R.attack('fiammata')
def _(t, w, h):
    # draws in a breath, leaning back, then pours the flame out low and sweeping
    b, sw = K(t, (0, 0), (w * .8, 1), (w, -.25, 'in'), (h, -.25), (1, 0)), K(t, (0, 0), (w, -1), (h, 1, 'lin'), (1, 0))
    f = K(t, (0, 0), (w * .8, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'base': (-3 * b, 0, 0, 0, 0, -.05 * b), 'mast1': (-14 * b + 22 * f, 9 * sw * f, 0), 'mast2': (-16 * b + 30 * f, 5 * sw * f, 0), 'neck': (-20 * b + 34 * f, 4 * sw * f, 0), 'hook': (-8 * b + 12 * f, 0, 0), 'lamp': (30 * b - 62 * f, 0, 0), 'bar': (0, 0, 16 * b * S(6 * t))}


@R.attack('inchino')
def _(t, w, h):
    b = K(t, (0, 0), (w * .82, 1), (w, 0, 'in'), (1, 0))
    f = K(t, (0, 0), (w * .82, 0), (w, 1, 'in3'), (min(.97, h + .16), .96), (1, 0))
    return {'base': (4 * f - 5 * b, 0, 0, 0, 0, .06 * f - .06 * b), 'mast1': (-18 * b + 46 * f, 0, 0), 'mast2': (-20 * b + 34 * f, 0, 0), 'neck': (-16 * b + 20 * f, 0, 0), 'hook': (6 * f, 0, 0), 'lamp': (30 * b - 70 * f, 0, 0), 'bar': (0, 0, -14 * b), 'foot2': (0, 0, 0, 0, .10 * f, 0), 'foot3': (0, 0, 0, 0, .10 * f, 0)}


@R.clip('shake', .7, loop=False)
def _(t):
    e = math.sin(math.pi * t)
    return {'base': (0, 6 * S(5 * t) * e, 0, 0, .05 * e, 0), 'mast1': (0, 9 * S(5 * t + .1) * e, 5 * S(7 * t) * e), 'mast2': (-10 * e, 0, 8 * S(6 * t) * e), 'neck': (-14 * e, 0, 0), 'lamp': (0, 0, 24 * S(5 * t) * e), 'valve': (0, 0, 360 * t)}


@R.clip('stagger', 1.0, loop=False)
def _(t):
    e = K(t, (0, 0), (.12, 1, 'out'), (.6, .55), (1, 0))
    return {'base': (-7 * e, 0, 5 * e * S(1.5 * t), 0, 0, -.14 * e), 'mast1': (-16 * e, 0, 12 * e * S(1.5 * t + .1)), 'mast2': (-14 * e, 0, 14 * e * S(1.5 * t + .2)), 'neck': (30 * e, 0, 0), 'lamp': (-20 * e, 0, 34 * e * S(2 * t)), 'bar': (0, 14 * e, 18 * e), 'foot0': (0, 0, 0, 0, .1 * e, 0)}


@R.clip('collapse', .9, loop=False)
def _(t):
    a, b = K(t, (0, 0), (.45, 1, 'in'), (.62, .93, 'out'), (1, 1)), K(t, (0, 0), (.25, 0), (.75, 1, 'in'), (.86, .95, 'out'), (1, 1))
    return {'base': (3 * a, 0, 2 * a, 0, -.13 * a, 0), 'mast1': (24 * a, 6 * a, 8 * a), 'mast2': (44 * b, 0, 10 * b), 'neck': (38 * b, 0, 0), 'hook': (14 * b, 0, 0), 'lamp': (-88 * b, 0, -6 * b), 'bar': (0, 0, -26 * b), 'foot0': (0, 0, 16 * a), 'foot1': (0, 0, -16 * a), 'foot2': (0, 0, 16 * a), 'foot3': (0, 0, -16 * a)}


R.clip('rise', .9, loop=False)(lambda t: R.clips['collapse']['fn'](1 - t))


@R.clip('burst', 1.7, loop=False)
def _(t):
    e = t * t
    return {'base': (0, 0, 5 * e * S(14 * t), 0, .06 * e * abs(S(11 * t)), 0), 'mast1': (-10 * e, 0, 9 * e * S(13 * t)), 'mast2': (-12 * e, 0, 9 * e * S(15 * t)), 'neck': (-24 * e, 0, 0), 'lamp': (20 * e, 0, 40 * e * S(12 * t)), 'tank': (0, 0, 8 * e * S(17 * t), 0, 0, 0, 1 + .18 * e), 'bar': (0, 0, 30 * e * S(9 * t)), 'valve': (0, 0, 900 * e, 0, 0, 0, 1 + .3 * e)}
