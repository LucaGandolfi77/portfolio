"""Il Bordone: the great bell of the Butte. It climbed down with its timber frame and walks looking for someone to toll for."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add

BRONZE, VERD, GOLD, OAK, DARK = 0x8a6a3a, 0x4f7a6a, 0xd2a04c, 0x5e4229, 0x20282a
LEGS = [('a0', 1, 1), ('a1', -1, 1), ('a2', 1, -1), ('a3', -1, -1)]
R = Rig('bordone', [('root', None, (0, 0, 0)), ('frame', 'root', (0, 5.5, 0))] + [q for n, x, z in LEGS for q in ((n + 'u', 'frame', (x * 1.5, 5.5, z * .35)), (n + 'l', n + 'u', (x * 2.35, 3.0, z * 1.55)))] +
        [('bell', 'frame', (0, 5.6, 0)), ('clap', 'bell', (0, 4.6, 0)), ('yokeL', 'frame', (1.35, 5.7, 0)), ('yokeR', 'frame', (-1.35, 5.7, 0)), ('crown', 'frame', (0, 6.2, 0))])
R.sockets = dict(battaglio='clap', giogoS='yokeL', giogoD='yokeR', corona='crown')


def build(lod=0):
    g = R.geo(lod)
    # the bell, with friezes, a band of raised letters and streaks of verdigris
    g.set(BRONZE, BRASS, 0, 'bell', 60)
    prof = [(.35, 5.40), (.85, 5.34), (1.05, 5.15), (1.12, 4.7), (1.20, 3.9), (1.36, 3.0), (1.62, 2.2), (1.84, 1.72), (1.90, 1.55), (1.84, 1.50)]
    n = 26 if not lod else 13
    ring = lambda r, y, c=None: [g.vert((math.cos(2 * math.pi * i / n) * r, y, math.sin(2 * math.pi * i / n) * r), c if c is not None else (VERD if (i * 5 + int(y * 3)) % 11 < 2 and y < 5 else BRONZE)) for i in range(n)]
    rows = [ring(r, y) for r, y in prof] + [ring(r * .90, y, 0x2a2018) for r, y in reversed(prof[1:])]
    for a, b in zip(rows[:-1], rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(a[i], a[j], b[j], b[i])
    g.face(*reversed(rows[-1]))
    g.face(*reversed(rows[0]))
    g.set(GOLD, BRASS)
    for r, y, w in ((1.07, 5.0, .03), (1.10, 4.72, .02), (1.42, 2.85, .03), (1.60, 2.30, .022), (1.87, 1.62, .04)):
        g.torus((0, y, 0), r + .01, w, n=30, m=5)
    for i in range(20 if not lod else 0):       # letters nobody has read in years
        a = 2 * math.pi * i / 20
        h = .10 + .08 * ((i * 7) % 3)
        g.box((math.cos(a) * 1.115, 4.86, math.sin(a) * 1.115), (.03, .17, h), rot=np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]]))
    # a crack that glows: what it hides is still warm
    g.set(0xff7a2a, GLOW)
    zz = [(1.62, 2.2), (1.50, 2.52), (1.39, 2.9), (1.32, 3.25), (1.26, 3.6)]
    for k in range(4):
        (r0, y0), (r1, y1) = zz[k], zz[k + 1]
        a0, a1 = math.pi / 2 + (.05 if k % 2 else -.05), math.pi / 2 + (-.05 if k % 2 else .05)
        w = .035 * (1 - k / 5)
        P = lambda r, a, y: (math.cos(a) * (r + .012), y, math.sin(a) * (r + .012))
        g.quad(P(r0, a0 + w, y0), P(r0, a0 - w, y0), P(r1, a1 - w * .7, y1), P(r1, a1 + w * .7, y1), two=True)
    # clapper: iron, with the fire basket of an old bell-ringer inside (part battaglio)
    g.set(DARK, IRON, 0, 'bell')
    g.torus((0, 5.0, 0), .12, .04, n=10, m=5, axis='z')
    p = R.parts['battaglio']
    g.set(0x3a4448, IRON, p, 'clap', 50)
    g.tube((0, 4.95, 0), (0, 2.1, 0), .09, .13, n=8)
    g.lathe([(.12, .92), (.36, 1.05), (.50, 1.35), (.46, 1.68), (.26, 1.98), (.13, 2.15)], n=14)
    g.set(0xff8a3a, GLOW)
    for i in range(6):
        a = i * math.pi / 3
        g.box((math.cos(a) * .485, 1.42, math.sin(a) * .485), (.05, .34, .10), rot=np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]]))
    # headstock and frame
    g.set(OAK, WOOD, 0, 'frame', 30)
    g.box((0, 5.72, 0), (2.2, .46, .62), bevel=.06)
    g.box((0, 6.05, 0), (1.5, .30, .50), bevel=.05)
    g.set(DARK, IRON)
    for x in (-.55, 0, .55):
        g.box((x, 5.86, 0), (.10, .84, .68))
    for z in (-.42, .42):
        g.set(OAK, WOOD)
        g.box((0, 5.40, z * 1.25), (3.3, .28, .24), bevel=.03)
    for n_, x, z in LEGS:
        g.set(OAK, WOOD, 0, n_ + 'u', 30)
        g.tube((x * 1.45, 5.55, z * .45), (x * 2.35, 3.0, z * 1.55), .20, .17, n=6)
        g.set(DARK, IRON)
        g.ball((x * 2.35, 3.0, z * 1.55), .25, n=8, m=5)
        g.torus((x * 1.72, 4.75, z * .80), .22, .03, n=10, m=4)
        g.set(OAK, WOOD, bone=n_ + 'l')
        g.tube((x * 2.35, 3.0, z * 1.55), (x * 2.55, .35, z * 1.85), .17, .13, n=6)
        g.set(DARK, IRON)
        g.lathe([(.30, 0), (.30, .12), (.20, .30), (.15, .50)], n=8, at=(x * 2.57, 0, z * 1.88))
        g.torus((x * 2.45, 1.6, z * 1.70), .17, .03, n=10, m=4)
    # yokes: bronze bearings with a wheel (parts giogoS / giogoD), where a cable holds well
    for part, s, b in (('giogoS', 1, 'yokeL'), ('giogoD', -1, 'yokeR')):
        p = R.parts[part]
        g.set(GOLD, BRASS, p, b, 45)
        g.lathe([(.18, 1.16), (.34, 1.20), (.34, 1.52), (.18, 1.58)] if s > 0 else [(.18, -1.58), (.34, -1.52), (.34, -1.20), (.18, -1.16)], n=12, axis='x', at=(0, 5.72, 0))
        g.set(OAK, WOOD)
        g.torus((s * 1.72, 5.72, 0), .62, .06, n=20, m=6, axis='x')
        for i in range(6):
            a = i * math.pi / 3
            g.tube((s * 1.66, 5.72, 0), (s * 1.72, 5.72 + math.cos(a) * .60, math.sin(a) * .60), .035, n=4)
    # crown of little bells on top (part corona)
    p = R.parts['corona']
    g.set(DARK, IRON, p, 'crown', 40)
    g.tube((0, 6.15, 0), (0, 7.0, 0), .05, n=6)
    g.torus((0, 6.80, 0), .42, .03, n=16, m=5)
    for i in range(5):
        a = i * 2 * math.pi / 5 + .3
        x, z = math.cos(a) * .42, math.sin(a) * .42
        g.set(GOLD, BRASS)
        g.lathe([(.14, 6.44), (.10, 6.50), (.08, 6.62), (.04, 6.70), (.02, 6.78)], n=9, at=(x, 0, z))
        g.set(DARK, IRON)
        g.tube((0, 7.0, 0), (x, 6.80, z), .018, n=4)
    # eyes: two lit clefts in the headstock
    for x in (-.30, .30):
        g.set(0xffd070, GLOW, 0, 'frame')
        g.box((x, 5.76, .325), (.20, .10, .03), taper=(.6, 1))
    return g


def gait(t, up, sw, sway, swing):
    p = {'frame': (1.5 * S(2 * t) * sway, 0, 3 * S(t) * sway, 0, .10 * S(2 * t) * sway - .05, 0), 'bell': (swing * S(t), 0, swing * .4 * S(t + .2)), 'clap': (-swing * 1.5 * S(t - .12), 0, 0), 'crown': (3 * S(2 * t), 0, 0)}
    for i, (n, x, z) in enumerate(LEGS):
        a = t + (0, .5, .5, 0)[i]
        l = max(0, S(a))
        p[n + 'u'] = (sw * C(a), 0, x * 13 * up * l)
        p[n + 'l'] = (-sw * 1.2 * C(a), 0, -x * 16 * up * l, 0, .20 * up * l, 0)
    return p


tilt = lambda k: {'bell': (-46 * k, 0, 0), 'clap': (30 * k, 0, 0)}
R.clip('idle', 4.0)(lambda t: gait(0, 0, 0, 0, 4 * S(t)) if False else {'bell': (3 * S(t), 0, 2 * S(t + .25)), 'clap': (-6 * S(t - .1), 0, 0), 'frame': (0, 0, .6 * S(t))})
R.clip('walk', 2.4, stride=2.6)(lambda t: gait(t, 1.0, 13, 1, 8))
R.clip('run', 1.4, stride=3.8)(lambda t: gait(t, 1.3, 18, 1.4, 13))
R.clip('ready', 2.0)(lambda t: {'frame': (0, 0, 1.2 * S(t), 0, -.12, 0), 'bell': (7 * S(t), 0, 0), 'clap': (-14 * S(t - .1), 0, 0)})
R.clip('shake', .7, loop=False)(lambda t: {'frame': (0, 0, 3 * S(4 * t)), 'bell': (12 * S(3 * t), 0, 0), 'crown': (0, 0, 14 * S(5 * t))})
# tilted: the mouth of the bell shows, and the clapper with it
R.clip('tilt', 1.4)(lambda t: add(tilt(1), {'frame': (3, 0, 1.5 * S(t), 0, -.15, 0), 'bell': (2 * S(2 * t), 0, 3 * S(t)), 'clap': (6 * S(t), 0, 6 * S(t + .2))}))


@R.attack('rintocco')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, .5), (1, 0))
    return {'frame': (0, 0, 0, 0, .25 * b - .25 * f, 0), 'bell': (-38 * b + 30 * f * C((t - w) * 2.5), 0, 0), 'clap': (60 * b - 52 * f * C((t - w) * 2.5), 0, 0), 'crown': (16 * S(9 * t) * f, 0, 0)}


@R.attack('calata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (min(1, h + .3), .8), (1, 0))
    p = {'frame': (-13 * b + 17 * f, 0, 0, 0, .45 * b - 1.0 * f, .5 * f), 'bell': (12 * b - 10 * f, 0, 0), 'clap': (-20 * b + 20 * f, 0, 0)}
    for n, x, z in LEGS:
        p[n + 'u'] = (8 * b - 14 * f, 0, x * (-5 * b + 20 * f))
        p[n + 'l'] = (4 * b, 0, -x * (-5 * b + 24 * f), 0, -.35 * b + .3 * f, 0)
    return p


@R.attack('rotola')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return add(scaled_gait(t * 7, f), {'frame': (-9 * b + 14 * f, 0, 0, 0, -.35 * b, -.5 * b), 'bell': (30 * b - 34 * f, 0, 0), 'clap': (-20 * b + 30 * f, 0, 0)})


def scaled_gait(t, k):
    return {b: tuple(x * k for x in q[:6]) for b, q in gait(t % 1, 1.3, 20, 1.3, 4).items()}


@R.attack('carillonata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'frame': (0, 0, 2 * S(12 * t) * b, 0, -.3 * b + .15 * f, 0), 'crown': (0, 900 * t, 0, 0, -.12 * b + .30 * f, 0, 1 + .25 * f)}


dn = {'frame': (9, 0, 7, 0, -1.25, 0), 'bell': (-34, 0, 10), 'clap': (28, 0, 8), 'crown': (0, 0, 24)}
for n_, x_, z_ in LEGS:
    dn[n_ + 'u'] = (0, 0, x_ * 34)
    dn[n_ + 'l'] = (0, 0, -x_ * 18, 0, .15, 0)
basics(R, 'frame', fall=dn, loose=('bell', 'crown', 'clap'), size=2.2)
