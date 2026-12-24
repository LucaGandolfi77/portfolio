"""The Spazzacamino: an umbrella that rides the warm air over the roofs and drops its flue-brush on whatever moves."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C, basics, add

SILK, SILK2, GOLD, DARK, COP = 0x2b2a34, 0x8a3b30, 0xc99a4e, 0x1d2224, 0xb5683c
R = Rig('spazzacamino', [('root', None, (0, 0, 0)), ('body', 'root', (0, .9, 0)), ('ribF', 'body', (0, 1.72, 0)), ('ribB', 'body', (0, 1.72, 0)), ('ribL', 'body', (0, 1.72, 0)), ('ribR', 'body', (0, 1.72, 0)),
                         ('burner', 'body', (0, .95, 0)), ('tank', 'body', (0, .55, -.22)), ('cable', 'body', (0, .42, .03)), ('riccio', 'cable', (0, .02, .05)), ('handle', 'body', (0, .5, 0))])
R.sockets = dict(bruciatore='burner', serbatoio='tank', riccio='riccio')
RIB = ('ribF', 'ribL', 'ribB', 'ribR')     # +z, +x, -z, -x


def build(lod=0):
    g = R.geo(lod)
    # canopy: eight gores, scalloped rim, patches
    n = 16 if not lod else 8
    rows = [(.05, 1.74), (.34, 1.66), (.66, 1.47), (.90, 1.16)] if not lod else [(.05, 1.74), (.55, 1.55), (.90, 1.16)]

    def bone(i):
        q = i / n * 4
        k = int(q) % 4
        f = q - int(q)
        return RIB[k] if f < 1e-6 else (RIB[k], RIB[(k + 1) % 4], 1 - f)

    def ring(k, sign, c=None):
        r, y = rows[k]
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            hollow = (i % 2) * (.0 if k == 0 else .045 * k / len(rows) * 2)
            rr, yy = r * (1 - hollow * .6), y + hollow * (1.3 if k == len(rows) - 1 else .2) + sign
            col = (SILK2 if (i // 2) % 4 == 1 else SILK) if c is None else c
            out.append(g.vert((math.sin(a) * rr, yy, math.cos(a) * rr), col, bone(i)))
        return out
    g.set(SILK, CLOTH, smooth=30)
    top = [ring(k, 0) for k in range(len(rows))]
    bot = [ring(k, -.02, 0x3a2a26) for k in range(len(rows) - 1, -1, -1)]
    al = top + bot
    for a, b in zip(al[:-1], al[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(a[i], b[i], b[j], a[j])
    # ribs and stretchers
    for i, rb in enumerate(RIB):
        a = i * math.pi / 2
        s, c = math.sin(a), math.cos(a)
        g.set(GOLD, BRASS, bone=rb)
        g.sweep([(s * .05, 1.71, c * .05), (s * .34, 1.63, c * .34), (s * .66, 1.44, c * .66), (s * .92, 1.12, c * .92)], .014, n=4)
        g.ball((s * .93, 1.10, c * .93), .03, n=6, m=3)
        g.set(0x9aa3a6, IRON)
        g.sweep([(s * .05, 1.30, c * .05), (s * .52, 1.50, c * .52)], .010, n=4, bones=['body', rb])
    # pole, ferrule, crook
    g.set(0x5a3a24, WOOD, bone='body')
    g.tube((0, .46, 0), (0, 1.74, 0), .032, n=7)
    g.set(GOLD, BRASS)
    g.lathe([(.05, 1.72), (.06, 1.78), (.03, 1.86), (.012, 2.02)], n=8)
    g.lathe([(.05, 1.27), (.075, 1.29), (.075, 1.34), (.05, 1.36)], n=9)
    g.set(0x5a3a24, WOOD, bone='handle')
    g.sweep([(0, .50, 0), (0, .36, 0), (.03, .26, 0), (.12, .22, 0), (.20, .27, 0), (.21, .36, 0)], .034, n=6)
    # iron basket
    g.set(DARK, IRON, bone='body')
    g.torus((0, .78, 0), .22, .018, n=14, m=5)
    for i in range(4):
        a = i * math.pi / 2 + .78
        g.sweep([(math.cos(a) * .22, .78, math.sin(a) * .22), (math.cos(a) * .15, .56, math.sin(a) * .15), (0, .47, 0)], .013, n=4)
    # burner (part)
    p = R.parts['bruciatore']
    g.set(COP, COPPER, p, 'burner', 50)
    g.lathe([(.06, .78), (.16, .80), (.19, .88), (.15, .96), (.20, 1.02), (.17, 1.03), (.12, .98)], n=12)
    g.set(0xffb040, GLOW)
    for i in range(5):
        a = i * 1.257
        g.lathe([(.035, 1.0), (.045, 1.06), (.02, 1.16), (.004, 1.24)], n=5, at=(math.cos(a) * .10, 0, math.sin(a) * .10))
    g.lathe([(.06, 1.0), (.07, 1.10), (.03, 1.26), (.005, 1.36)], n=6)
    # eyes: one round pane with a shutter
    g.set(GOLD, BRASS, 0, 'body')
    g.lathe([(.07, .16), (.10, .20), (.10, .30)], n=10, axis='z', at=(0, .66, 0))
    g.set(0xffd98a, GLOW)
    g.lathe([(.088, .298), (.05, .32)], n=10, axis='z', at=(0, .66, 0))
    # tank (part)
    p = R.parts['serbatoio']
    g.set(0x5f6d3a, ENAMEL, p, 'tank', 50)
    g.lathe([(.04, .34), (.14, .37), (.155, .46), (.155, .62), (.10, .72), (.04, .75)], n=11, at=(0, 0, -.30))
    g.set(GOLD, BRASS)
    g.torus((0, .54, -.30), .158, .014, n=12, m=4)
    g.set(DARK, IRON)
    g.sweep([(0, .74, -.30), (0, .82, -.24), (0, .84, -.14)], .018, n=5)
    # the flue-brush on its chain (part riccio)
    g.set(0x8a9296, IRON, 0, 'cable')
    for i in range(5):
        g.torus((0, .38 - i * .065, .03), .032, .009, n=7, m=4, axis='x' if i % 2 else 'z')
    p = R.parts['riccio']
    g.set(0x4a5054, IRON, p, 'riccio', 40)
    g.ball((0, -.10, .05), .13, n=9, m=5)
    rng = np.random.RandomState(4)
    for i in range(26 if not lod else 11):
        y = 1 - 2 * (i + .5) / (26 if not lod else 11)
        a = i * 2.4
        q = math.sqrt(1 - y * y)
        d = np.array([math.cos(a) * q, y, math.sin(a) * q])
        g.tube(np.array([0, -.10, .05]) + d * .11, np.array([0, -.10, .05]) + d * (.25 + .05 * rng.rand()), .016, .004, n=4, caps=False)
    return g


def canopy(k):
    """k 0 open .. 1 shut; below 0 it billows."""
    return {'ribF': (52 * k, 0, 0), 'ribB': (-52 * k, 0, 0), 'ribL': (0, 0, -52 * k), 'ribR': (0, 0, 52 * k)}


fly = lambda t, a, l: add(canopy(-.05 + .10 * S(2 * t)), {'body': (l + a * C(t), 0, a * S(t), 0, .10 * S(t), 0), 'cable': (-l * 1.4 - a * 1.5 * C(t - .15), 0, -a * 1.5 * S(t - .15)), 'burner': (0, 0, 0, 0, 0, 0, 1 + .06 * S(4 * t))})
R.clip('idle', 2.6)(lambda t: fly(t, 4, 0))
R.clip('walk', 1.8)(lambda t: fly(t, 4, 9))
R.clip('run', 1.1)(lambda t: fly(t, 5, 19))
R.clip('ready', 1.2)(lambda t: add(fly(t, 5, 5), {'cable': (0, 180 * t * 2, 0)}))
R.clip('look', 2.4)(lambda t: add(fly(t, 2, 0), {'body': (12, 60 * S(t), 0)}))
R.clip('work', 1.6)(lambda t: add(fly(t, 2, 0), {'cable': (0, 0, 0, 0, -.35 + .25 * S(2 * t), 0), 'riccio': (0, 360 * t, 0)}))
R.clip('shake', .7, loop=False)(lambda t: add(fly(t, 3, 0), canopy(.5 * abs(S(2 * t))), {'body': (0, 720 * t, 0)}))


@R.attack('picchiata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .7, 1), (w, 1), (h, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .75, 0), (w, 1, 'in'), (h, .9), (1, 0))
    return add(fly(t, 2, 0), canopy(.95 * f), {'body': (0, 540 * b * (1 - f), 0, 0, .35 * b * (1 - f), 0), 'cable': (0, 0, 0, 0, -.12 * f, 0), 'burner': (0, 0, 0, 0, 0, 0, 1 + .5 * b * (1 - f))})


@R.attack('fuliggine')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .9, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, .7), (1, 0))
    return add(fly(t, 2, 0), {'body': (-24 * b + 26 * f, 0, 0), 'tank': (0, 0, 14 * S(12 * t) * b, 0, 0, 0, 1 + .2 * b)})


@R.attack('mulinello')
def _(t, w, h):
    a = K(t, (0, 0), (w * .8, -60), (h, 540, 'lin'), (1, 720, 'out'))
    b = K(t, (0, 0), (w, 1), (h, 1), (1, 0))
    return add(fly(t, 2, 0), {'body': (0, a, 12 * b), 'cable': (-70 * b, 0, 0)})


basics(R, 'body', fall=add(canopy(.62), {'body': (64, 20, 0, 0, -.55, 0), 'cable': (-50, 0, 0)}), loose=('cable', 'burner', 'handle'))
