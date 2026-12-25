"""Madre Melma: the bucket dredger of the canal. It walks on its mooring piles and still thinks the city is silt."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add

HULL, RUST, GOLD, DARK, MUD, COP, CREAM_ = 0x5c3b2e, 0x8a4a2a, 0xb98a44, 0x20282a, 0x4a4030, 0xb5683c, 0xc9bfa2
LEGS = [('p0', 1, 1), ('p1', -1, 1), ('p2', 1, -1), ('p3', -1, -1)]
R = Rig('melma', [('root', None, (0, 0, 0)), ('body', 'root', (0, 1.4, 0))] + [(n, 'body', (x * 1.95, 1.7, z * 1.7)) for n, x, z in LEGS] +
        [('mast', 'body', (0, 2.6, .4)), ('ladder', 'mast', (0, 6.0, .8)), ('scoop', 'ladder', (0, 4.4, 3.0)), ('winch', 'mast', (0, 6.4, .5)), ('pumpL', 'body', (1.7, 1.7, -.6)), ('pumpR', 'body', (-1.7, 1.7, -.6)), ('boiler', 'body', (0, 2.2, -1.8)), ('stack', 'body', (.7, 3.0, -1.2)), ('wheelW', 'mast', (0, 6.6, .6))])
R.sockets = dict(catena='scoop', argano='winch', pompaS='pumpL', pompaD='pumpR', caldaia='boiler')
R.spin = {}


def bucket(g, c, ang, s, bone):
    c = np.array(c, float)
    rot = np.array([[1, 0, 0], [0, math.cos(ang), -math.sin(ang)], [0, math.sin(ang), math.cos(ang)]])
    keep = g.xf
    t = np.eye(4)
    t[:3, :3], t[:3, 3] = rot, c
    g.xf = keep @ t
    g.set(RUST, IRON, None, bone, 40)
    g.loft([dict(c=(0, 0, 0), r=(.30 * s, .10 * s)), dict(c=(0, .16 * s, .08 * s), r=(.40 * s, .24 * s)), dict(c=(0, .40 * s, .16 * s), r=(.44 * s, .34 * s))], n=8, cap1=False)
    g.set(MUD, STONE)
    g.loft([dict(c=(0, .30 * s, .13 * s), r=(.40 * s, .29 * s)), dict(c=(0, .36 * s, .15 * s), r=(.20 * s, .14 * s))], n=8, cap0=False)
    g.set(0x9aa3a6, IRON)
    for x in (-.32, 0, .32):
        g.box((x * s, .47 * s, .50 * s), (.07 * s, .16 * s, .06 * s), taper=(.4, .4))
    g.xf = keep


def build(lod=0):
    g = R.geo(lod)
    # hull: a blunt iron barge
    g.set(HULL, IRON, 0, 'body', 35)
    g.loft([dict(c=(0, .62, 0), r=(1.25, 2.1), sq=5), dict(c=(0, .90, 0), r=(1.62, 2.5), sq=5), dict(c=(0, 1.75, 0), r=(1.75, 2.75), sq=5)], n=16)
    g.set(DARK, IRON)
    g.loft([dict(c=(0, 1.74, 0), r=(1.82, 2.82), sq=5), dict(c=(0, 1.92, 0), r=(1.82, 2.82), sq=5)], n=16)
    g.set(0x6a5238, WOOD)
    g.loft([dict(c=(0, 1.90, 0), r=(1.70, 2.70), sq=5), dict(c=(0, 1.95, 0), r=(1.70, 2.70), sq=5)], n=16)
    # weeds and slime hanging from the waterline
    for i in range(16 if not lod else 7):
        a = i * 2.4
        x, z = math.cos(a) * 1.66, math.sin(a) * 2.5
        if abs(x) > 1.55 or abs(z) > 2.2:
            g.set((0x4a5a34, 0x5f6b3a)[i % 2], LEAF)
            g.quad((x - .1, 1.1, z), (x + .1, 1.1, z), (x + .04, .35 + .3 * (i % 3) / 3, z * 1.02), (x - .06, .45, z * 1.02), two=True)
    # hawse-pipe eyes
    for x in (-.62, .62):
        g.set(GOLD, BRASS)
        g.torus((x, 1.36, 2.56), .19, .05, n=14, m=6, axis='z')
        g.set(0xffd070, GLOW)
        g.lathe([(.17, 2.52), (.10, 2.60)], n=12, axis='z', at=(x, 1.36, 0))
    # name plate
    g.set(CREAM_, ENAMEL)
    g.box((0, 1.72, 2.72), (.9, .22, .04), bevel=.01)
    # walking piles in iron collars
    for n, x, z in LEGS:
        g.set(DARK, IRON, 0, 'body')
        g.box((x * 1.88, 1.70, z * 1.7), (.50, .62, .56), bevel=.05)
        g.set(0x5a4632, WOOD, bone=n)
        g.tube((x * 1.98, .25, z * 1.7), (x * 1.98, 3.7, z * 1.7), .17, .15, n=8)
        g.set(0x9aa3a6, IRON)
        g.lathe([(.05, 0), (.24, .10), (.24, .22), (.18, .42)], n=9, at=(x * 1.98, 0, z * 1.7))
        g.set(GOLD, BRASS)
        g.torus((x * 1.98, 3.62, z * 1.7), .165, .03, n=12, m=5)
    # A-frame mast
    g.set(DARK, IRON, 0, 'mast', 35)
    for x in (-1, 1):
        g.tube((x * 1.05, 1.92, -.35), (x * .30, 6.6, .55), .10, .08, n=6)
        g.tube((x * 1.05, 1.92, 1.35), (x * .30, 6.6, .65), .10, .08, n=6)
        for k in (.3, .6):
            g.tube((x * (1.05 - .75 * k), 1.92 + 4.68 * k, -.35 + .9 * k), (x * (1.05 - .75 * k), 1.92 + 4.68 * k, 1.35 - .7 * k), .045, n=5)
    for k in (.42, .8):
        g.tube((-1.05 + .75 * k, 1.92 + 4.68 * k, .55), (1.05 - .75 * k, 1.92 + 4.68 * k, .55), .05, n=5)
    # ladder of buckets reaching over the bow
    g.set(HULL, IRON, 0, 'ladder', 35)
    top, end = np.array([0, 6.35, .75]), np.array([0, 3.2, 4.1])
    for x in (-.34, .34):
        g.tube(top + [x, 0, 0], end + [x, 0, 0], .085, n=6)
    d = (end - top) / np.linalg.norm(end - top)
    for k in range(7):
        q = top + (end - top) * (k + .5) / 7
        g.tube(q + [-.34, 0, 0], q + [.34, 0, 0], .035, n=5)
    up_ = np.array([0, d[2], -d[1]])
    ang = math.atan2(-d[1], d[2]) - .4
    nb = 6 if not lod else 4
    for k in range(nb):
        if 2.0 < (k + .5) * 6 / nb < 4.2:
            continue
        bucket(g, top + (end - top) * (k + .35) / nb + up_ * .16, ang, .62, 'ladder')
    # the great scoop at the end (part catena, with the buckets around it)
    p = R.parts['catena']
    g.cur_part = p
    for k in (.46, .62):
        bucket(g, top + (end - top) * k + up_ * .16, ang, .72, 'scoop')
    g.set(GOLD, BRASS, p, 'scoop')
    g.gear(tuple(top + (end - top) * .54), .42, .16, teeth=10, axis='x')
    g.set(RUST, IRON, 0, 'ladder')
    g.torus(tuple(end), .42, .08, n=16, m=6, axis='x')
    bucket(g, end + np.array([0, -.30, .10]), 1.9, 1.15, 'ladder')
    # winch (part argano) up on the mast: where the voice comes from
    g.set(DARK, IRON, 0, 'mast')
    g.box((0, 6.55, .55), (.95, .12, .50))
    p = R.parts['argano']
    g.set(GOLD, BRASS, p, 'winch', 50)
    g.lathe([(.20, -.50), (.46, -.46), (.46, -.36), (.26, -.32), (.26, .32), (.46, .36), (.46, .46), (.20, .50)], n=16, axis='x', at=(0, 6.95, .55))
    g.set(0x3a3a36, IRON)
    for x in (-.2, -.07, .07, .2):
        g.torus((x, 6.95, .55), .275, .035, n=14, m=4, axis='x')
    g.set(COP, COPPER)
    g.lathe([(.06, 7.38), (.10, 7.42), (.10, 7.72), (.16, 7.80), (.05, 7.90)], n=9, at=(0, 0, .55))
    # pumps: two iron lungs strapped to the flanks (shells over the pipes of the boiler)
    for part, s, b in (('pompaS', 1, 'pumpL'), ('pompaD', -1, 'pumpR')):
        g.set(DARK, IRON, 0, 'body')
        g.sweep([(s * 1.3, 2.3, -.6), (s * .9, 2.5, -1.2), (s * .4, 2.4, -1.6)], .12, n=7)
        g.set(0x4f6a60, IRON, R.parts[part], b, 45)
        g.lathe([(.16, 1.10), (.46, 1.22), (.52, 1.55), (.52, 1.95), (.42, 2.22), (.20, 2.34)], n=14, at=(s * 2.02, 0, -.6))
        g.set(GOLD, BRASS)
        for y in (1.34, 2.08):
            g.torus((s * 2.02, y, -.6), .525, .04, n=16, m=5)
        g.torus((s * 2.02, 2.42, -.6), .20, .03, n=14, m=5)
        g.tube((s * 2.02, 2.30, -.6), (s * 2.02, 2.46, -.6), .05, n=6)
    # boiler house at the stern
    g.set(CREAM_, WOOD, 0, 'body', 30)
    for x in (-.86, .86):
        g.box((x, 2.55, -1.55), (.10, 1.25, 1.30))
    g.box((0, 2.55, -.92), (1.80, 1.25, .08))
    g.set(HULL, IRON)
    g.loft([dict(c=(0, 3.18, -1.55), r=(1.10, .90), sq=5), dict(c=(0, 3.42, -1.55), r=(.70, .60), sq=5)], n=12)
    p = R.parts['caldaia']
    g.set(COP, COPPER, p, 'boiler', 50)
    g.lathe([(.16, -2.72), (.56, -2.62), (.66, -2.40), (.66, -1.30), (.5, -1.1)], n=16, axis='z', at=(0, 2.52, 0))
    g.set(GOLD, BRASS)
    for z in (-2.35, -1.6):
        g.torus((0, 2.52, z), .67, .04, n=20, m=5, axis='z')
    g.set(0xff7a2a, GLOW)
    g.lathe([(.08, -2.80), (.28, -2.70)], n=12, axis='z', at=(0, 2.52, 0))
    g.set(DARK, IRON, 0, 'stack', 45)
    g.lathe([(.20, 3.3), (.17, 4.6), (.24, 4.8), (.28, 5.0), (.22, 5.02)], n=11, at=(.62, 0, -1.3))
    return g


def piles(t, lift, sw):
    p = {}
    for i, (n, x, z) in enumerate(LEGS):
        a = t + (0, .5, .5, 0)[i]
        p[n] = (0, 0, 0, 0, lift * max(0, S(a)), sw * C(a))
    return p


R.clip('idle', 4.0)(lambda t: {'body': (1.2 * S(t), 0, 1.0 * S(t + .3), 0, .06 * S(t), 0), 'ladder': (3 * S(t), 0, 0), 'winch': (0, 0, 0), 'stack': (0, 0, 1.5 * S(t))})
R.clip('walk', 2.4, stride=2.6)(lambda t: add(piles(t, .75, .65), {'body': (2 * S(2 * t), 0, 3 * S(t), 0, .10 * S(2 * t), 0), 'ladder': (5 * S(2 * t), 0, 0), 'mast': (1.5 * S(2 * t), 0, -1.5 * S(t))}))
R.clip('run', 1.3, stride=3.4)(lambda t: add(piles(t, 1.0, .8), {'body': (4 + 3 * S(2 * t), 0, 4 * S(t), 0, .14 * S(2 * t), 0), 'ladder': (7 * S(2 * t), 0, 0)}))
R.clip('ready', 1.8)(lambda t: {'body': (-2, 0, 1.5 * S(t), 0, .05 * S(2 * t), 0), 'ladder': (-14 + 4 * S(t), 4 * S(t), 0)})
R.clip('shake', .7, loop=False)(lambda t: {'body': (0, 0, 4 * S(4 * t)), 'ladder': (6 * S(5 * t), 0, 0)})


@R.attack('secchiata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (min(1, h + .3), .9), (1, 0))
    return {'body': (-7 * b + 7 * f, 0, 0, 0, .15 * b - .10 * f, 0), 'mast': (-6 * b + 6 * f, 0, 0), 'ladder': (-48 * b + 26 * f, 0, 0)}


@R.attack('fango')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'out'), (h, .8), (1, 0))
    return {'body': (4 * b - 5 * f, 0, 1.5 * S(14 * t) * b), 'ladder': (22 * b - 56 * f, 0, 0), 'winch': (0, 0, 8 * S(16 * t) * b)}


@R.attack('risucchio')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'body': (8 * b - 4 * f, 0, 0, 0, -.25 * b, 0), 'ladder': (-30 * b - 20 * f, 14 * S((t - w) * 1.6) * f, 0), 'pumpL': (0, 0, 0, 0, 0, 0, 1 + .15 * b), 'pumpR': (0, 0, 0, 0, 0, 0, 1 + .15 * b)}


@R.attack('giravolta')
def _(t, w, h):
    a = K(t, (0, 0), (w * .85, -55), (h, 300, 'lin'), (1, 360, 'out'))
    b = K(t, (0, 0), (w, 1), (h, 1), (1, 0))
    return {'body': (0, a, 5 * b), 'ladder': (18 * b, 0, 0)}


dn = {'body': (5, 0, -9, 0, -.62, 0), 'ladder': (30, 8, 0), 'mast': (6, 0, 5), 'stack': (0, 0, 14)}
for n_, x_, z_ in LEGS:
    dn[n_] = (0, 0, x_ * 12, 0, .55, 0)
basics(R, 'body', fall=dn, loose=('ladder', 'stack', 'mast'), size=2.4)
