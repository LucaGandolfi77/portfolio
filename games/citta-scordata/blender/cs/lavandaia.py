"""The Lavandaia: a municipal water butt rolling along the gutter between two drum brushes, with a horn to spray from."""
import math
import numpy as np
from .geo import *
from .mech import Rig, K, S, C

BLUE, CREAM_, STEEL, GOLD, COP, DARK = 0x35627d, 0xe9dfc6, 0x6d757a, 0xc99a4e, 0xb5683c, 0x25302f
R = Rig('lavandaia', [('root', None, (0, 0, 0)), ('body', 'root', (0, .52, 0)), ('brushL', 'root', (.98, .52, .15)), ('brushR', 'root', (-.98, .52, .15)), ('tail', 'body', (0, .55, -.85)), ('wheel', 'tail', (0, .19, -1.05)),
                      ('cap', 'body', (0, 1.15, -.80)), ('neck1', 'body', (0, 1.45, .35)), ('neck2', 'neck1', (0, 1.74, .42)), ('horn', 'neck2', (0, 1.80, .62)), ('apron', 'body', (0, .78, .74)), ('handle', 'body', (0, 1.35, -.45))])
R.sockets = dict(tappo='cap', rulloS='brushL', rulloD='brushR', tromba='horn')
R.spin = {'brushL': .5, 'brushR': .5, 'wheel': .19}


def brush(g, x, part, b):
    s = 1 if x > 0 else -1
    # hub and frame stay when the drum goes
    g.set(DARK, IRON, 0, 'body')
    g.sweep([(s * .60, .98, .02), (s * .72, .82, .08), (s * .70, .52, .15)], .05, n=7)
    g.lathe([(.09, .62), (.09, .74), (.06, .76)] if s > 0 else [(.06, -.76), (.09, -.74), (.09, -.62)], n=9, axis='x', at=(0, .52, .15))
    g.set(STEEL, IRON, part, b, 40)
    lo, hi = sorted((s * .78, s * 1.16))
    g.lathe([(.14, lo), (.24, lo + .02), (.24, hi - .02), (.14, hi)], n=12, axis='x', at=(0, .52, .15))
    g.set(GOLD, BRASS)
    g.lathe([(.05, hi - .02 if s > 0 else lo - .05), (.10, hi if s > 0 else lo - .03), (.10, hi + .03 if s > 0 else lo), (.05, hi + .05 if s > 0 else lo + .02)], n=9, axis='x', at=(0, .52, .15))
    # tufts of bristle, splayed and uneven, over a dark drum
    g.set(0x3b2a1c, WOOD)
    g.lathe([(.25, lo + .03), (.27, lo + .05), (.27, hi - .05), (.25, hi - .03)], n=14, axis='x', at=(0, .52, .15))
    n = 17 if not g.lod else 9
    for i in range(n):
        for k in range(4 if not g.lod else 2):
            a = 2 * math.pi * (i + .5 * (k % 2)) / n
            xx = lo + .06 + (hi - lo - .12) * (k / (3 if not g.lod else 1))
            c, q = math.cos(a), math.sin(a)
            L = .235 + .025 * ((i * 7 + k * 5) % 5) / 4
            dark, tip = ((0x6e4c26, 0xc9a566), (0x5f4120, 0xb98f50), (0x77542c, 0xd3b478))[(i * 2 + k) % 3]
            g.set(tip, CLOTH)
            lean = ((i * 3 + k) % 5 - 2) * .012
            pt = lambda r, dx: (xx + dx, .52 + c * r + q * lean, .15 + q * r - c * lean)
            w = .030 if not g.lod else .075
            u, v = (1, 0, 0), (0, -q, c)
            g.loft([dict(c=pt(.25, 0), r=(w * .7, w * .8), u=u, v=v, color=dark), dict(c=pt(.25 + L * .55, lean), r=(w * 1.05, w * 1.15), u=u, v=v), dict(c=pt(.25 + L, lean * 2), r=(w * 1.45, w * 1.6), u=u, v=v)], n=5 if not g.lod else 4, cap0=False)


def build(lod=0):
    g = R.geo(lod)
    # ── the butt: enamelled drum lying across, belted in brass
    g.set(BLUE, IRON, 0, 'body', 40)
    g.lathe([(.10, -.66), (.40, -.655), (.52, -.62), (.575, -.55), (.585, 0), (.575, .55), (.52, .62), (.40, .655), (.10, .66)], n=18, axis='x', at=(0, .98, 0))
    g.set(GOLD, BRASS)
    for x in (-.50, -.17, .17, .50):
        g.torus((x, .98, 0), .588, .020, n=22, m=5, axis='x')
    for x in (-.60, .60):
        g.torus((x, .98, 0), .47, .024, n=18, m=5, axis='x')
        g.rivets((x * 1.075, .98, 0), .36, 10, r=.022, axis='x')
    g.set(CREAM_, ENAMEL)      # white band with the ghost of a number
    g.lathe([(.592, -.115), (.592, .115)], n=18, axis='x', at=(0, .98, 0), caps=False)
    g.set(BLUE, ENAMEL)
    for dx, h in ((-.05, .13), (.045, .13)):
        g.box((dx, 1.16, .575), (.025, h, .02), rot=np.array([[1, 0, 0], [0, .94, -.34], [0, .34, .94]]))
    # chassis
    g.set(DARK, IRON)
    g.box((0, .47, 0), (1.10, .10, .62), bevel=.02)
    g.box((0, .55, -.55), (.40, .08, .62), bevel=.02)
    for x in (-.34, .34):
        g.sweep([(x, .47, .28), (x, .58, .56), (x * .8, .80, .68)], .035, n=6)
    # firebox slung below, glowing
    g.set(0x2a2422, IRON)
    g.box((0, .32, -.16), (.50, .24, .42), bevel=.03)
    g.set(0xff7a2a, GLOW)
    for i in range(4):
        g.box((-.15 + i * .10, .32, .055), (.05, .13, .012))
    # chimney pipe curling up behind
    g.set(COP, COPPER)
    g.sweep([(.30, .40, -.32), (.40, .60, -.52), (.38, 1.10, -.64), (.36, 1.52, -.56), (.36, 1.66, -.52)], [.05, .055, .055, .055, .055], n=8)
    g.lathe([(.055, 0), (.085, .03), (.085, .07), (.065, .09)], n=9, at=(.36, 1.64, -.52))
    # push bar nobody holds any more
    g.set(0x7a5a3a, WOOD, bone='handle')
    g.tube((-.36, 1.52, -.86), (.36, 1.52, -.86), .030, n=7)
    g.set(DARK, IRON)
    for x in (-.32, .32):
        g.sweep([(x, 1.30, -.42), (x, 1.44, -.62), (x, 1.52, -.86)], .022, n=5)
    # leather apron that keeps the splashes off
    g.set(0x6d4a2f, CLOTH, bone='apron')
    n = 6
    rows = []
    for j in range(3):
        rows.append([g.vert((-.62 + 1.24 * i / n, .80 - .24 * j, .70 + .05 * j + (.03 if i % 2 else 0)), bone=('apron', 'body', .3 + .35 * j)) for i in range(n + 1)])
    for a, b in zip(rows[:-1], rows[1:]):
        for i in range(n):
            g.face(a[i], b[i], b[i + 1], a[i + 1])
            g.face(a[i + 1], b[i + 1], b[i], a[i])
    # castor
    g.set(DARK, IRON, bone='tail')
    g.sweep([(0, .55, -.80), (0, .50, -1.0), (0, .36, -1.08)], .035, n=6)
    for x in (-.07, .07):
        g.box((x, .27, -1.07), (.02, .22, .06))
    g.set(0x4a3a2c, WOOD, bone='wheel')
    g.lathe([(.05, -.045), (.185, -.04), (.19, 0), (.185, .04), (.05, .045)], n=12, axis='x', at=(0, .19, -1.05))
    brush(g, .98, R.parts['rulloS'], 'brushL')
    brush(g, -.98, R.parts['rulloD'], 'brushR')
    # ── filler cap (part tappo) over a dark hole
    g.set(0x120f0e, IRON, 0, 'body')
    g.lathe([(.17, -.62), (.17, -.55)], n=12, axis='z', at=(0, 1.12, 0))
    g.set(DARK, IRON)
    g.torus((0, 1.12, -.60), .185, .03, n=14, m=5, axis='z')
    p = R.parts['tappo']
    g.set(GOLD, BRASS, p, 'cap', 40)
    g.lathe([(.05, -.96), (.17, -.93), (.215, -.86), (.215, -.70), (.19, -.60)], n=14, axis='z', at=(0, 1.13, 0))
    g.torus((0, 1.13, -1.06), .15, .026, n=14, m=6, axis='z')
    for i in range(3):
        a = i * 2.094 + .5
        g.tube((0, 1.13, -.94), (math.cos(a) * .15, 1.13 + math.sin(a) * .15, -1.06), .017, n=5)
    g.set(0xc23b2a, ENAMEL)
    g.torus((0, 1.13, -.80), .218, .018, n=16, m=5, axis='z')
    # ── goose neck and horn (part tromba)
    g.set(COP, COPPER, 0, 'neck1', 50)
    g.lathe([(.14, 1.44), (.15, 1.50), (.10, 1.54)], n=10, at=(0, 0, .35))
    g.sweep([(0, 1.48, .35), (0, 1.62, .34), (0, 1.76, .40), (0, 1.81, .52), (0, 1.80, .60)], [.075, .066, .060, .056, .052], n=9, bones=['neck1', 'neck1', ('neck1', 'neck2', .5), 'neck2', 'neck2'])
    g.set(GOLD, BRASS, bone='neck1')
    g.torus((0, 1.60, .34), .074, .016, n=10, m=5)
    p = R.parts['tromba']
    g.set(GOLD, BRASS, p, 'horn', 60)
    n = g.seg(12)
    prof = [(.060, .60), (.066, .72), (.085, .82), (.13, .92), (.21, 1.0), (.27, 1.03)]
    rings = [[g.vert((math.cos(2 * math.pi * i / n) * r, 1.80 + math.sin(2 * math.pi * i / n) * r * .92, z)) for i in range(n)] for r, z in prof]
    inner = [[g.vert((math.cos(2 * math.pi * i / n) * r * .9, 1.80 + math.sin(2 * math.pi * i / n) * r * .83, z), 0x7c2b1e) for i in range(n)] for r, z in reversed(prof)]
    allr = rings + inner
    for a, b in zip(allr[:-1], allr[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(a[i], a[j], b[j], b[i])
    g.set(DARK, IRON)
    g.torus((0, 1.80, .74), .078, .02, n=10, m=5, axis='z')
    # two little side lamps, its eyes
    for x in (-.15, .15):
        g.set(DARK, IRON, p)
        g.sweep([(x * .4, 1.80, .68), (x * .9, 1.90, .68), (x, 1.93, .70)], .014, n=4)
        g.set(GOLD, BRASS)
        g.lathe([(.045, .66), (.06, .70), (.06, .75)], n=9, axis='z', at=(x, 1.95, 0))
        g.set(0xffd98a, GLOW)
        g.lathe([(.050, .748), (.03, .765)], n=9, axis='z', at=(x, 1.95, 0))
    return g


@R.clip('idle', 3.2)
def _(t):
    return {'body': (1.2 * S(t), 0, 0, 0, .012 * S(t), 0), 'neck1': (3 * S(t + .2), 5 * S(t), 0), 'neck2': (4 * S(t + .3), 6 * S(t + .1), 0), 'horn': (5 * S(2 * t), 0, 3 * S(t)), 'apron': (3 * S(t), 0, 0)}


def roll(amp, lean, bob):
    def f(t):
        return {'body': (lean + amp * .5 * C(2 * t), 0, amp * S(t), 0, bob * abs(S(t)), 0), 'neck1': (-lean + amp * C(2 * t), 0, -amp * S(t - .1)), 'neck2': (amp * C(2 * t - .1), 0, 0), 'horn': (amp * 1.2 * C(2 * t - .2), 0, 0), 'apron': (-lean * 2 + 5 * S(2 * t), 0, 0), 'handle': (0, 0, amp * .7 * S(t - .2)), 'tail': (0, 8 * S(t), 0)}
    return f


R.clip('walk', 1.0, stride=1.4)(roll(2.0, 2, .014))
R.clip('run', .55, stride=3.0)(roll(3.4, 7, .03))


@R.clip('ready', 1.0)
def _(t):
    return {'body': (6 + 1.2 * S(2 * t), 0, 1.5 * S(t), 0, 0, 0), 'neck1': (-16 + 3 * S(t), 4 * S(t), 0), 'neck2': (12, 5 * S(t + .1), 0), 'horn': (4 * S(2 * t), 0, 0)}


@R.clip('look', 2.2)
def _(t):
    return {'body': (-2, 0, 0), 'neck1': (-8, 24 * S(t), 0), 'neck2': (-4 + 5 * C(2 * t), 26 * S(t + .05), 0), 'horn': (6 * C(2 * t), 0, 12 * S(t))}


@R.clip('work', 1.1)
def _(t):
    return {'body': (4, 5 * S(t), 1.5 * S(2 * t), 0, .012 * abs(S(2 * t)), 0), 'neck1': (30, 12 * S(t), 0), 'neck2': (26, 12 * S(t + .1), 0), 'horn': (10 + 5 * S(2 * t), 0, 0), 'apron': (6 * S(2 * t), 0, 0)}


@R.attack('spazzata')
def _(t, w, h):
    b = K(t, (0, 0), (w * .85, 1), (w, .2, 'in'), (h, 0), (1, 0))
    f = K(t, (0, 0), (w * .9, 0), (w, 1, 'in'), (h, 1), (min(1, h + .12), -.6, 'out'), (1, 0))
    return {'body': (-13 * b + 9 * f, 0, 1.5 * S(24 * t) * (b + abs(f)), 0, .015 * abs(S(20 * t)), -.12 * b), 'neck1': (-34 * b + 26 * f, 0, 0), 'neck2': (-20 * b - 14 * f, 0, 0), 'horn': (10 * S(18 * t) * b, 0, 0), 'apron': (-22 * f, 0, 0)}


@R.attack('getto')
def _(t, w, h):
    b = K(t, (0, 0), (w * .85, 1), (w, 0, 'in'), (1, 0))
    f = K(t, (0, 0), (w * .85, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'body': (-5 * b + 5 * f, 6 * S((t - w) * 2.2) * f, 0, 0, 0, -.06 * f), 'neck1': (-26 * b + 14 * f, 0, 0), 'neck2': (-24 * b + 8 * f, 0, 0), 'horn': (-14 * b, 0, 5 * S(16 * t) * f, 0, 0, 0, 1 + .22 * b + .06 * f * S(20 * t))}


@R.clip('shake', .7, loop=False)
def _(t):
    e = math.sin(math.pi * t)
    return {'body': (3 * S(4 * t) * e, 16 * S(4 * t) * e, 7 * S(5 * t) * e, 0, .05 * e, 0), 'neck1': (-20 * e, 20 * S(4 * t + .1) * e, 0), 'neck2': (-16 * e, 0, 14 * S(5 * t) * e), 'horn': (-14 * e, 0, 0), 'apron': (24 * e, 0, 0)}


@R.attack('scrollata')
def _(t, w, h):
    b, f = K(t, (0, 0), (w * .8, 1), (w, 0, 'in'), (1, 0)), K(t, (0, 0), (w * .8, 0), (w, 1, 'in'), (h, 1), (1, 0))
    return {'body': (0, -34 * b + 60 * S((t - w) * 2.4) * f, 5 * f, 0, -.04 * b + .04 * f, 0), 'neck1': (18 * b - 10 * f, 20 * b, 0), 'neck2': (10 * b, 0, 0), 'apron': (28 * f, 0, 0)}


@R.clip('stagger', 1.0, loop=False)
def _(t):
    e = K(t, (0, 0), (.1, 1, 'out'), (.6, .5), (1, 0))
    return {'body': (-9 * e, 10 * e * S(1.5 * t), 9 * e * S(1.7 * t + .1), 0, .03 * e, -.10 * e), 'neck1': (34 * e, 18 * e * S(2 * t), 0), 'neck2': (24 * e, 0, 20 * e * S(2 * t)), 'horn': (-10 * e, 0, 0), 'apron': (18 * e, 0, 0)}


@R.clip('collapse', .9, loop=False)
def _(t):
    a, b = K(t, (0, 0), (.4, 1, 'in'), (.55, .85, 'out'), (.75, 1)), K(t, (0, 0), (.2, 0), (.7, 1, 'in'), (.82, .9, 'out'), (1, 1))
    return {'body': (13 * a, 0, 6 * a, 0, -.16 * a, .03 * a), 'neck1': (46 * b, 10 * b, 0), 'neck2': (52 * b, 0, 8 * b), 'horn': (20 * b, 0, 0), 'brushL': (0, 0, -9 * a, .04 * a, -.02 * a, 0), 'brushR': (0, 0, 11 * a, -.04 * a, -.02 * a, 0), 'tail': (-20 * a, 0, 0), 'apron': (-16 * a, 0, 0)}


R.clip('rise', .9, loop=False)(lambda t: R.clips['collapse']['fn'](1 - t))


@R.clip('burst', 1.7, loop=False)
def _(t):
    e = t * t
    return {'body': (4 * e * S(13 * t), 5 * e * S(9 * t), 6 * e * S(15 * t), 0, .07 * e * abs(S(12 * t)), 0, 1 + .12 * e), 'neck1': (-34 * e, 0, 14 * e * S(12 * t)), 'neck2': (-26 * e, 0, 0), 'horn': (0, 0, 30 * e * S(14 * t), 0, 0, 0, 1 + .25 * e), 'cap': (0, 0, 40 * e * S(9 * t), 0, 0, -.06 * e), 'apron': (30 * e, 0, 0)}
