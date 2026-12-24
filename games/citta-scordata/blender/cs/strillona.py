"""The Strillona: an advertising column that stands among the honest ones, and shouts when it sees you."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add, horn

GREEN, GOLD, PAPER_, DARK, RED = 0x24493f, 0xc99a4e, 0xd9cba6, 0x1a2624, 0xb8483a
R = Rig('strillona', [('root', None, (0, 0, 0)), ('body', 'root', (0, .4, 0)), ('foot0', 'body', (.36, .42, .36)), ('foot1', 'body', (-.36, .42, .36)), ('foot2', 'body', (.36, .42, -.36)), ('foot3', 'body', (-.36, .42, -.36)),
                      ('drum', 'body', (0, 1.5, 0)), ('dome', 'body', (0, 2.74, 0)), ('mega', 'dome', (0, 3.0, .30)), ('boiler', 'body', (0, .95, -.58)), ('press', 'drum', (.60, 1.75, 0))])
R.sockets = dict(megafono='mega', caldaia='boiler', torchio='press')


def bills(g, R0, y0, y1, part=0, seed=9):
    rng = np.random.RandomState(seed)
    cols = (0xb8483a, 0x2f6d73, 0xe3b04a, 0xefe6d0, 0x6a3f5a, 0x40683f, 0xd9803a)
    for k in range(9 if not g.lod else 4):
        a0, da, y, dy = rng.rand() * 6.28, .5 + rng.rand() * .4, y0 + .05 + rng.rand() * .8, .7 + rng.rand() * .3
        g.set(cols[k % 7], PAPER, part, 'drum')
        for i in range(3):
            a, b = a0 + da * i / 3, a0 + da * (i + 1) / 3
            r = R0 + .004 + k * .0014
            g.quad((math.cos(b) * r, y, math.sin(b) * r), (math.cos(a) * r, y, math.sin(a) * r), (math.cos(a) * r, y + dy, math.sin(a) * r), (math.cos(b) * r, y + dy, math.sin(b) * r))


def build(lod=0):
    g = R.geo(lod)
    # skirt, as on every column of the city
    g.set(GREEN, IRON, 0, 'body', 45)
    g.lathe([(.60, .10), (.74, .10), (.74, .22), (.66, .30), (.64, .44), (.60, .46)], n=16)
    # four paving stones on pistons: its feet, tucked under the skirt
    for i, (x, z) in enumerate(((.36, .36), (-.36, .36), (.36, -.36), (-.36, -.36))):
        g.set(0x9aa3a6, IRON, bone='foot%d' % i)
        g.tube((x, .42, z), (x, .14, z), .055, n=7)
        g.set(0x6b635a, STONE)
        g.box((x, .075, z), (.34, .15, .34), bevel=.03, taper=(.9, .9))
    # the drum of bills turns
    g.set(PAPER_, PAPER, bone='drum')
    g.lathe([(.60, .47), (.60, 2.70)], n=18, caps=False)
    bills(g, .60, .55, 2.6)
    g.set(GOLD, BRASS)
    g.torus((0, .50, 0), .615, .022, n=20, m=5)
    g.torus((0, 2.68, 0), .615, .022, n=20, m=5)
    # a slot of light where the paper comes out
    g.set(0xffb050, GLOW)
    for s in (0, 1, 2):
        a = .9 + s * 2.1
        g.box((math.cos(a) * .607, 2.25, math.sin(a) * .607), (.03, .05, .26), rot=np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]]))
    # cornice and dome
    g.set(GREEN, IRON, bone='dome')
    g.lathe([(.62, 2.72), (.82, 2.74), (.86, 2.82), (.74, 2.90), (.62, 3.05), (.42, 3.26), (.18, 3.42), (.10, 3.46), (.10, 3.52)], n=16)
    g.set(GOLD, BRASS)
    g.lathe([(.05, 3.52), (.10, 3.58), (.08, 3.66), (.02, 3.78)], n=9)
    for i in range(6):
        a = i * math.pi / 3 + .2
        g.ball((math.cos(a) * .84, 2.78, math.sin(a) * .84), .055, n=7, m=4)
    # eyes: two port-holes under the cornice
    for x in (-.24, .24):
        g.set(GOLD, BRASS)
        g.lathe([(.09, .60), (.11, .64), (.11, .72)], n=10, axis='z', at=(x, 2.80, .06))
        g.set(0xffd98a, GLOW)
        g.lathe([(.085, .715), (.05, .74)], n=10, axis='z', at=(x, 2.80, .06))
    # megaphone, folded out of a hatch in the dome
    p = R.parts['megafono']
    g.set(DARK, IRON, 0, 'dome')
    g.lathe([(.16, .25), (.16, .56)], n=9, axis='z', at=(0, 3.05, 0))
    g.set(GOLD, BRASS, p, 'mega', 60)
    horn(g, (0, 3.05, .45), .62, .09, .34, 'mega', GOLD, up=.02)
    g.set(RED, ENAMEL)
    g.torus((0, 3.05, .58), .115, .022, n=12, m=5, axis='z')
    # boiler on its back, behind a grate
    g.set(DARK, IRON, 0, 'body')
    g.box((0, .95, -.60), (.44, .56, .08))
    p = R.parts['caldaia']
    g.set(0xb5683c, COPPER, p, 'boiler', 50)
    g.lathe([(.05, .60), (.20, .62), (.25, .70), (.25, 1.16), (.20, 1.26), (.06, 1.30)], n=12, at=(0, 0, -.74))
    g.set(GOLD, BRASS)
    for y in (.76, 1.10):
        g.torus((0, y, -.74), .255, .018, n=14, m=5)
    g.set(0xff7a2a, GLOW)
    g.box((0, .86, -.985), (.18, .11, .03))
    g.set(0x3a2c26, IRON)
    g.sweep([(.12, 1.26, -.74), (.18, 1.42, -.80), (.18, 1.70, -.78), (.17, 1.86, -.80)], .04, n=6)
    # printing press clamped to the side
    g.set(DARK, IRON, 0, 'drum')
    g.box((.60, 1.75, 0), (.06, .40, .34))
    p = R.parts['torchio']
    g.set(0x3d4d55, IRON, p, 'press', 35)
    g.box((.74, 1.75, 0), (.24, .46, .40), bevel=.03)
    g.set(GOLD, BRASS)
    g.lathe([(.075, -.24), (.075, .24)], n=10, axis='z', at=(.82, 1.86, 0))
    g.lathe([(.075, -.24), (.075, .24)], n=10, axis='z', at=(.82, 1.66, 0))
    g.torus((.80, 1.75, .27), .12, .018, n=12, m=5, axis='z')
    g.set(0xefe6d0, PAPER)
    g.quad((.90, 1.74, -.15), (.90, 1.74, .15), (1.02, 1.50, .15), (1.02, 1.50, -.15), two=True)
    return g


FEET = ('foot0', 'foot3', 'foot1', 'foot2')


def step(t, lift, sw):
    p = {'body': (3 * C(2 * t), 0, 5 * S(t), 0, .20 + .03 * abs(S(t)), 0)}
    for i, f in enumerate(FEET):
        a = t + (0 if i < 2 else .5)
        p[f] = (0, 0, 0, 0, -.20 + lift * max(0, S(a)), sw * C(a))
    return p


R.clip('idle', 4.0)(lambda t: {'body': (0, 0, 0)})
R.clip('work', 3.0, loop=False)(lambda t: {'drum': (0, 360 * K(t, (0, 0), (.8, 1)), 0), 'dome': (0, 0, 0, 0, .04 * abs(S(2 * t)), 0)})
R.clip('walk', .9, stride=.75)(lambda t: add(step(t, .16, .17), {'dome': (0, 8 * S(t), 0), 'mega': (3 * S(2 * t), 0, 0)}))
R.clip('run', .55, stride=1.0)(lambda t: add(step(t, .22, .24), {'body': (6, 0, 0), 'dome': (0, 6 * S(t), 0)}))
up = lambda t: {'body': (0, 0, 0, 0, .20, 0), 'foot0': (0, 0, 0, 0, -.2, 0), 'foot1': (0, 0, 0, 0, -.2, 0), 'foot2': (0, 0, 0, 0, -.2, 0), 'foot3': (0, 0, 0, 0, -.2, 0)}
R.clip('ready', 1.2)(lambda t: add(up(t), {'body': (2 * S(2 * t), 0, 2 * S(t), 0, .02 * S(2 * t), 0), 'dome': (0, 10 * S(t), 0), 'mega': (-6 + 5 * S(2 * t), 0, 0)}))
R.clip('look', 2.4)(lambda t: add(up(t), {'dome': (0, 46 * S(t), 0, 0, .06, 0), 'mega': (-8, 0, 0)}))
R.clip('shake', .7, loop=False)(lambda t: add(up(t), {'body': (4 * S(5 * t), 0, 6 * S(4 * t)), 'dome': (0, 0, 0, 0, .16 * math.sin(math.pi * t), 0)}))


@R.attack('grido')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, .8), (1, 0))
    return add(up(t), {'body': (-10 * b + 8 * f, 0, 0, 0, -.12 * b + .05 * f, 0), 'dome': (-10 * b, 0, 0, 0, .14 * f, 0), 'mega': (-22 * b + 8 * f, 0, 3 * S(20 * t) * f, 0, 0, 0, 1 - .15 * b + .35 * f)})


@R.attack('volantini')
def _(t, w, h):
    b, f = K(t, (0, 0), (w, 1), (h, 1), (1, 0)), K(t, (0, 0), (w * .8, 0), (w, 1), (h, 1), (1, 0))
    return add(up(t), {'drum': (0, 0 - 90 * b, 0), 'body': (4 * f, 0, 4 * f * S(9 * t)), 'press': (0, 0, 0, .05 * abs(S(10 * t)) * f, 0, 0, 1 + .1 * f)})


@R.attack('piroetta')
def _(t, w, h):
    a = K(t, (0, 0), (w * .85, -50), (h, 360, 'lin'), (1, 360, 'out'))
    b = K(t, (0, 0), (w, 1), (h, 1), (1, 0))
    return add(up(t), {'body': (0, a, 10 * b), 'mega': (0, 0, 0)})


basics(R, 'body', fall={'body': (0, 0, 13, 0, -.02, 0), 'dome': (16, 20, -8), 'mega': (50, 0, 0), 'drum': (0, 24, 0), 'press': (0, 0, -20)}, loose=('dome', 'mega', 'press'), base=lambda t: up(t))
