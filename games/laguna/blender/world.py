"""Places, plants, boats, tools and furniture.

    blender -b --factory-startup -P blender/world.py -- <out dir> mondo|oggetti|stanza [--shots <dir>]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *  # noqa: E402,F403
from outer import *  # noqa: E402,F403
from feste import FESTE  # noqa: E402
from paese import PAESE  # noqa: E402
from ring import *  # noqa: E402,F401,F403

def casa():
    def x(m, w, d):
        chimney(m, 1.6, -.9, 2.4, 5.1)
        m.box('root', (-1.75, .5, d / 2 + .45), (.9, .08, .4), PALE, bevel=.012)
        for sx in (-1, 1):
            m.box('root', (-1.75 + sx * .36, .3, d / 2 + .45), (.07, .36, .34), WOOD, bevel=.01)
        m.tube('root', [(2.2, .1, d / 2 + .25), (2.3, 1.9, d / 2 + .06)], .025, PALE, sides=6)
        m.lathe('root', (2.0, .16, d / 2 + .5), [(.17, 0), (.24, .35), (.25, .37), (.2, .37)], '#c4744a', sides=12)
        for i in range(6):
            m.egg('root', (2 + .13 * math.sin(i * 1.1), .56 + .03 * (i % 2), d / 2 + .5 + .13 * math.cos(i * 1.1)), (.1, .12, .1), OLIVE, seg=7, rings=5)
    return casone('casa', 5.0, 3.9, '#e9dcc0', RED, extra=x, h=3.4)


def posta():
    def x(m, w, d):
        m.tube('root', [(-2.5, 0, 1.6), (-2.5, 4.6, 1.6)], [.07, .045], PALE, sides=7)
        m.plate('root', [(0, 0), (1.1, -.12), (1.1, -.62), (0, -.75)], .02, OCHRE, at=(-2.46, 4.5, 1.6), flag=.75)
        m.plate('root', [(.25, -.2), (.85, -.26), (.85, -.52), (.25, -.56)], .03, SALT, at=(-2.46, 4.5, 1.6), flag=.75)
        m.box('root', (1.6, .95, d / 2 + .32), (.46, .56, .34), OCHRE, bevel=.05)
        m.box('root', (1.6, 1.08, d / 2 + .5), (.3, .035, .02), DARKW, bevel=0)
        m.tube('root', [(1.6, 0, d / 2 + .32), (1.6, .7, d / 2 + .32)], .06, WOOD, sides=7)
    return casone('posta', 4.2, 3.6, '#dfe3d4', TEAL, extra=x, h=2.9)


def casaide():
    def x(m, w, d):
        for i, z in enumerate((-.9, .4)):
            m.tube('root', [(-w / 2 - .55, 0, z), (-w / 2 - .5, 2.1, z)], .05, PALE, sides=6)
        m.tube('root', [(-w / 2 - .5, 2.05, -1.1), (-w / 2 - .5, 2.05, .6)], .04, PALE, sides=6)
        net(m, (-w / 2 - .5, 2.02, -.25), 1.25, 1.5, 90)
    return casone('casaide', 3.8, 3.3, '#e6d3d2', PLUM, extra=x, h=2.8)


def casamirta():
    def x(m, w, d):
        chimney(m, -1.1, -1.1, 2.2, 4.9, .24)
        m.tube('root', [(-w / 2, 1.72, d / 2 + .16), (w / 2, 1.72, d / 2 + .16)], .02, PALE, sides=5)
        for i in range(7):
            xx = -w / 2 + .3 + i * (w - .6) / 6
            m.egg('root', (xx, 1.55, d / 2 + .16), (.07, .15, .07), ['#8a6cb0', OLIVE, '#c4743a'][i % 3], seg=7, rings=6)
    return casone('casamirta', 3.4, 4.0, '#eccfae', OLIVE, extra=x, h=2.8, windows=((1, 0),), ridge=.35)


def casabruna():
    def x(m, w, d):
        for i in range(3):
            m.lathe('root', (-1.5 + i * .5, .05, d / 2 + .5), [(.26, 0), (.2, .12), (.1, .3), (0, .42)], '#f7f3ea', sides=9, smooth=False)
        for i in range(3):
            m.tube('root', [(1.45 + i * .16, .1, d / 2 + .25), (1.5 + i * .16, 2.0, d / 2 + .1)], .022, PALE, sides=5)
            m.box('root', (1.5 + i * .16, 2.02, d / 2 + .1), (.05, .1, .34), WOOD, bevel=.01)
    return casone('casabruna', 4.0, 3.3, '#f1ece0', RED, roof='#cdb27a', extra=x, h=2.9)


def forno():
    m = M('forno')
    brick = lambda p, n, c: tuple(q * (1 + .1 * math.sin(p.y * 38) + .06 * math.sin(math.atan2(p.x, p.z) * 30 + math.floor(p.y * 6) * 1.6)) for q in c)  # noqa: E731
    m.box('root', (0, .06, 0), (4.8, .34, 4.5), '#9a8f80', bevel=.05)
    # bottle kiln: a wide body drawn up into a neck
    m.lathe('root', (-.7, 0, -.3), [(1.55, .1), (1.62, .9), (1.45, 1.9), (1.02, 2.9), (.62, 3.9), (.46, 5.0), (.44, 5.7), (.56, 5.75), (.56, 5.95), (.38, 5.95)], '#a8543a', sides=22, paint=brick)
    for y in (1.35, 2.5, 3.7):
        r = {1.35: 1.6, 2.5: 1.24, 3.7: .72}[y]
        m.lathe('root', (-.7, y, -.3), [(r, -.05), (r + .03, 0), (r, .05)], DARKW, sides=22, cap=False)
    m.egg('root', (-.7, .85, 1.12), (.42, .5, .22), '#ff9c4a', flag=.5, seg=12, rings=8)
    m.lathe('root', (-.7, .85, 1.14), [(.42, 0), (.56, .05), (.56, .16), (.42, .18)], '#7a6a5c', r3=(90, 0, 0), sides=16, cap=False)
    # lean-to workshop
    m.box('root', (1.55, .95, .1), (1.5, 1.7, 3.2), '#d9c3a0', bevel=.04, paint=fade('#a8906e', '#d9c3a0', .1, 1.2))
    thatch(m, (1.5, 0, .1), 2.0, 3.3, 1.7, 1.3, .4, tiers=2, over=.25)
    door(m, (1.55, .16, 1.72), 0, NAVY)
    window(m, (2.32, 1.1, 0), 90, shutter=NAVY)
    for i in range(9):  # bottles drying on a shelf
        m.lathe('root', (.98 + i * .15, .92 if i % 2 else .9, 2.02), [(.05, 0), (.055, .13), (.02, .19), (.02, .25)], GLASS[i % 5], sides=8, flag=1)
    m.box('root', (1.55, .87, 2.02), (1.4, .05, .26), PALE, bevel=.01)
    for sx in (-1, 1):
        m.box('root', (1.55 + sx * .6, .5, 2.02), (.06, .7, .2), WOOD, bevel=.01)
    return m


def casanives():
    def x(m, w, d):
        # lantern turret on the ridge: the small light Ide sees at night
        m.lathe('root', (0, 0, 0), [(.42, 4.35), (.4, 5.0), (.5, 5.05), (.5, 5.12)], '#dfe3e2', sides=10)
        m.lathe('root', (0, 5.12, 0), [(.3, 0), (.3, .5)], '#ffd58a', sides=10, flag=.5)
        for i in range(5):
            a = math.tau * i / 5
            m.tube('root', [(math.sin(a) * .36, 5.1, math.cos(a) * .36), (math.sin(a) * .36, 5.66, math.cos(a) * .36)], .03, DARKW, sides=5)
        m.lathe('root', (0, 5.64, 0), [(.5, 0), (.3, .22), (.05, .46), (0, .6)], '#5f7f8a', sides=10)
    return casone('casanives', 3.6, 3.1, '#dfe3e2', '#5f7f8a', roof='#b7a888', extra=x, h=2.7)


def chiusa():
    m = M('chiusa')
    for sx in (-1, 1):
        blocks(m, (sx * 2.35, -2.4, 0), (1.74, 5.6, 2.54), '#cdc1aa', course=.4, length=.72, seed=3 + sx, green=.1, out=.035)
        m.box('root', (sx * 2.35, 3.25, 0), (2.0, .2, 2.8), '#a39a8a', bevel=.05)
        for a in (-1, 1):
            for b in (-1, 1):
                m.box('root', (sx * 2.35 + a * .85, 3.02, b * 1.2), (.2, .26, .2), '#b5ab99', bevel=.03)
        thatch(m, (sx * 2.35, 0, 0), 1.5, 2.2, 3.3, 1.5, .25, tiers=2, over=.3)
        window(m, (sx * 2.35, 2.35, 1.31), 0, w=.4, h=.5, shutter=RED)
    m.box('root', (0, 3.05, 0), (3.2, .4, .7), WOOD, bevel=.04, paint=streak(5, .12, 'y'))
    for i in range(8):  # the gate, board by board
        m.box('root', (-1.365 + i * .39, .1, -.5 + .012 * (i % 2)), (.375, 3.4, .2), '#7a5538', bevel=.01, paint=lambda p, n, c, i=i: mix(tuple(x * (.85 + .3 * grit(i, 2)) for x in c), rgb('#4d5a3c'), max(0, min(.7, .3 - p.y * .6))))
    for y in (-.8, .4, 1.4):
        m.box('root', (0, y, -.36), (3.1, .2, .1), DARKW, bevel=.02)
        for i in range(8):
            m.egg('root', (-1.365 + i * .39, y, -.3), (.035, .035, .025), '#6d6a68', seg=6, rings=4)
    for sx in (-1, 1):
        m.box('root', (sx * .9, 1.9, -.4), (.16, 2.4, .14), '#4b5054', bevel=.02)
        for i in range(9):  # rack teeth
            m.box('root', (sx * .9 + .1, .9 + i * .24, -.4), (.07, .1, .12), '#6d6a68', bevel=0)
        m.lathe('root', (sx * .9 + .3, 2.75, -.4), [(.2, -.05), (.22, 0), (.2, .05), (.06, .06)], '#4b5054', r3=(90, 0, 0), sides=12)
    m.tube('root', [(-1.2, 2.75, -.4), (1.35, 2.75, -.4)], .05, '#5a5e60', sides=7)
    for i in range(12):
        m.box('root', (-1.56 + i * .284, 1.02, 1.0), (.268, .12, 1.9), [PALE, '#a98a64', '#c2a47e'][i % 3], bevel=.01, paint=streak(4, .12, 'z'))
    for z in (.3, 1.8):
        m.box('root', (0, .9, z), (3.4, .16, .14), WOOD, bevel=.02)
    for sx in (-1, 1):  # rope rail
        m.tube('root', [(sx * 1.45, 1.0, 1.85), (sx * 1.45, 1.85, 1.85)], .05, WOOD, sides=7)
    m.box('root', (0, 1.75, .95), (.34, 1.4, .3), '#4b5054', bevel=.04)
    m.box('root', (0, 1.14, .95), (.56, .16, .5), '#5a5e60', bevel=.04)
    m.tube('root', [(0, 2.35, .7), (0, 2.35, 1.3)], .07, '#c0934a', sides=9)
    for i, c in enumerate(('#dba24a', '#6fb7a6', '#2f6f73')):
        m.box('root', (1.62, .1 + i * .85, 1.32), (.22, .8, .03), c, bevel=.005)
        for k in range(3):
            m.box('root', (1.62 + .03, -.15 + i * .85 + k * .25, 1.34), (.12, .025, .012), SALT, bevel=0)
    return m


def ruota():
    m = M('ruota')
    m.lathe('root', (0, 0, 0), [(.62, -.045), (.7, -.045), (.72, 0), (.7, .045), (.62, .045), (.6, 0), (.62, -.045)], RED, r3=(90, 0, 0), sides=26, cap=False)
    for i in range(6):
        a = math.tau * i / 6
        m.tube('root', [(math.sin(a) * .1, math.cos(a) * .1, 0), (math.sin(a) * .64, math.cos(a) * .64, 0)], .032, '#c9562f', sides=6)
        m.tube('root', [(math.sin(a) * .68, math.cos(a) * .68, 0), (math.sin(a) * .84, math.cos(a) * .84, 0)], [.03, .042], '#e8c65a', sides=7)
    m.lathe('root', (0, 0, 0), [(.12, -.08), (.15, 0), (.12, .08), (.05, .12)], '#c0934a', r3=(90, 0, 0), sides=12)
    return m


def relitto():
    m = M('relitto')
    old = '#7d6a58'
    keel = [(x, .12 + .02 * x * x * .35, 0) for x in (-3.3, -2, -.6, .8, 2.2, 3.3)]
    m.tube('root', keel, [.1, .15, .16, .16, .15, .1], '#5e4f43', sides=7, paint=streak(6, .15, 'x'))
    for i in range(9):
        x = -2.7 + i * .68
        s = 1 - (abs(x) / 3.9) ** 2
        for sz in (-1, 1):
            if (i, sz) in ((2, 1), (6, -1)):
                continue
            hh = (1.3 if sz < 0 else .95) * (.8 + .3 * R.random())
            m.tube('root', [(x, .15, 0), (x, .3, sz * .62 * s), (x + .03, .7 * hh, sz * 1.02 * s), (x + .06, 1.15 * hh, sz * 1.12 * s)], [.075, .07, .06, .04], old, sides=6, paint=streak(9, .15))
    for k, (y, z) in enumerate(((.42, .8), (.72, .98), (1.0, 1.06))):
        plank(m, (-2.4, y, -z), (1.6 - k * .7, y + .02, -z), .035, .24, old, r3=None) if False else m.tube('root', [(-2.7, y, -z * .72), (-1, y, -z), (1.4 - k * .6, y, -z)], .1, old, sides=4, flat=.3, up=(0, 1, 0), smooth=False, paint=streak(9, .2, 'x'))
    m.tube('root', [(-.4, .2, 0), (-.7, 2.6, .35)], [.1, .06], '#6d5a49', sides=8)
    for i in range(12):
        x = R.uniform(-2.6, 2.6)
        m.egg('root', (x, R.uniform(.12, .5), R.choice((-1, 1)) * R.uniform(.3, .75)), (.12, .07, .12), R.choice(['#6d8a4e', '#4f6b3f', '#e4ddcf']), seg=7, rings=5)
    return m


def pozzo():
    m = M('pozzo')
    m.lathe('root', (0, 0, 0), [(.85, -.1), (.88, .1), (.74, .16), (.68, .55), (.76, .72), (.78, .86), (.58, .86), (.56, .5)], '#d8cfbd', sides=8, smooth=False, paint=streak(6, .05))
    m.lathe('root', (0, .5, 0), [(.56, 0), (0, .0)], '#2f5f6a', sides=8, cap=False)
    for sx in (-1, 1):
        m.tube('root', [(sx * .68, .7, 0), (sx * .6, 1.8, 0), (0, 2.25, 0)], .035, '#4b5054', sides=6)
    m.lathe('root', (0, 2.05, 0), [(.12, -.04), (.13, 0), (.12, .04)], '#4b5054', r3=(90, 0, 0), sides=12)
    m.tube('root', [(0, 1.95, 0), (.02, 1.15, 0)], .012, '#ead9ae', sides=4)
    m.lathe('root', (.02, .9, 0), [(.1, 0), (.14, .22), (.12, .22)], '#8a6547', sides=10)
    return m


def lavagna():
    m = M('lavagna')
    for sx in (-1, 1):
        m.tube('root', [(sx * .92, 0, 0), (sx * .86, 2.35, 0)], .06, WOOD, sides=7)
    m.box('root', (0, 1.35, 0), (1.62, 1.15, .06), '#2c3d42', bevel=.01)
    m.box('root', (0, 1.96, .01), (1.86, .1, .12), PALE, bevel=.015)
    m.box('root', (0, .75, .05), (1.8, .08, .18), PALE, bevel=.015)
    thatch(m, (0, 0, 0), 1.7, .35, 2.15, .5, .7, tiers=1, over=.16)
    for i in range(4):
        x = -.57 + i * .38
        m.lathe('root', (x, 1.6, .04), [(.1, 0), (.1, .012), (0, .013)], ['#e8c65a', '#f4ead6', '#d98a4a', '#8ea6c0'][i], r3=(90, 0, 0), sides=12)
        for k in range(3):
            m.box('root', (x, 1.05 + k * .13, .04), (.22 - .04 * ((i + k) % 3), .022, .012), '#dfe3e2', bevel=0)
    return m


def bricola():
    m = M('bricola')
    pt = fade('#3d3a30', '#957a5a', -.2, 1.5)
    for i in range(3):
        a = math.tau * i / 3 + .3
        top = 1.7 + .24 * i
        m.tube('root', [(math.sin(a) * .42, -2.4, math.cos(a) * .42), (math.sin(a) * .3, -.3, math.cos(a) * .3), (math.sin(a) * .25, .35, math.cos(a) * .25), (math.sin(a) * .16, top, math.cos(a) * .16)], [.14, .125, .105, .125], '#8d7354', sides=9, paint=lambda p, n, c: tuple(x * (1 + .16 * (grit(round(math.atan2(p.x, p.z) * 9), i) - .5)) for x in pt(p, n, c)))
        m.lathe('root', (math.sin(a) * .155, top - .03, math.cos(a) * .155), [(.135, -.08), (.14, 0), (.11, .07), (0, .1)], SALT, sides=9)
        for k in range(5):  # mussels at the tide line
            b = a + k * 1.3
            m.egg('root', (math.sin(a) * .27 + math.sin(b) * .11, -.1 + .1 * (k % 3), math.cos(a) * .27 + math.cos(b) * .11), (.05, .06, .05), ['#2f3a4a', '#55603c', '#d8d2c4'][k % 3], seg=5, rings=3, smooth=False)
    for y in (1.12, 1.27):
        m.lathe('root', (0, y, 0), [(.31, -.045), (.34, 0), (.31, .045)], '#4b5054', sides=12, cap=False)
    m.lathe('root', (.02, .72, 0), [(.29, -.05), (.33, -.02), (.33, .03), (.29, .05)], '#d2c4a0', sides=12, cap=False)
    m.tube('root', [(.3, .72, .08), (.38, .3, .14), (.34, -.2, .2)], .02, '#d2c4a0', sides=5)
    return m


def barca(name='barca', hull=TEAL, line=OCHRE):
    """Flat-bottomed lagoon boat, both ends raised."""
    m = M(name)
    n = 13
    secs = []
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        secs.append((t * 1.95, .52 * (1 - abs(t) ** 2.4) + .015, .34 + .42 * abs(t) ** 3, .05 + .4 * abs(t) ** 3.2))

    def build(inner):
        def b(bm):
            rows = []
            for z, w, top, bot in secs:
                k = .05 if inner else 0
                w2 = max(.01, w - k)
                rows.append([bm.verts.new(V((x, y, z * (1 - k * .5)))) for x, y in ((-w2, top), (-w2 * .72, bot + k), (w2 * .72, bot + k), (w2, top))])
            for a, c in zip(rows, rows[1:]):
                for j in range(3):
                    f = (a[j], a[j + 1], c[j + 1], c[j])
                    bm.faces.new(f)
        return b
    lo = rgb('#33403f')
    for inner in (False, True):
        bm = bmesh.new()
        build(inner)(bm)
        bm.normal_update()
        for f in bm.faces:  # keep the outer skin outward, the inner one inward
            c = f.calc_center_median()
            out = f.normal.x * c.x + (-f.normal.z if c.z < .3 else 0) * .6
            if (out < 0) != inner:
                f.normal_flip()
        m.parts.append((bm, 'root', rgb(hull if not inner else PALE), 0, 1.0, False, (lambda p, nn, c: lo if p.y < .1 else c) if not inner else streak(8, .1, 'x'), None))
    for sx in (-1, 1):
        m.tube('root', [(sx * (w - .01), top + .01, z) for z, w, top, bot in secs], .034, line, sides=6)
    for z in (-.95, .85):
        m.box('root', (0, .27, z), (.86, .05, .24), PALE, bevel=.012)
    m.box('root', (.5, .5, -.5), (.06, .34, .16), WOOD, bevel=.02)
    for i in range(4):
        m.box('root', (0, .1, -.75 + i * .5), (.74, .03, .07), WOOD, bevel=.005)
    m.lathe('root', (-.2, .1, 1.15), [(.15, 0), (.17, .05), (.17, .12), (.1, .14)], '#d2c4a0', sides=12)
    return m


def passerella():
    """One metre of boardwalk, along z, walking height at 0."""
    m = M('passerella')
    for i in range(4):
        m.box('root', (R.uniform(-.03, .03), -.035, -.375 + i * .25), (2.1, .07, .22), R.choice([PALE, '#a98a64', '#c2a47e']), bevel=.012, r3=(0, R.uniform(-1.4, 1.4), 0), paint=streak(6, .1, 'x'))
    for sx in (-1, 1):
        m.box('root', (sx * .8, -.13, 0), (.12, .14, 1.0), WOOD, bevel=.01)
    return m


def palo():
    m = M('palo')
    m.tube('root', [(0, -3, 0), (0, .32, 0)], [.1, .085], WOOD, sides=8, paint=fade('#3f3a34', '#8a6547', -1.4, -.2))
    m.egg('root', (0, .33, 0), (.09, .05, .09), SALT, seg=8, rings=5)
    return m


def cannaciuffo(name='canne', n=13, h=2.1, plumes=5):
    m = M(name)
    m.least = .1

    def mk(bm):
        for i in range(n):
            blade(bm, R.gauss(0, .3), R.gauss(0, .3), h * R.uniform(.7, 1.05), .032, R.uniform(.1, .5), R.uniform(0, 360))
    foliage(m, mk, '#6f7a3c', '#c7b866', h)
    for i in range(plumes):
        x, z, hh = R.gauss(0, .24), R.gauss(0, .24), h * R.uniform(.95, 1.2)
        m.tube('root', [(x, 0, z), (x + .04, hh * .9, z)], [.012, .008], '#a89a55', sides=3, flag=.75, smooth=False)
        m.tube('root', [(x + .04, hh * .86, z), (x + .07, hh, z + .02), (x + .15, hh * 1.09, z + .05)], [.012, .055, .008], '#9a6f58', sides=5, flag=.75)
    return m


def erbetta():
    m = M('erbetta')
    foliage(m, lambda bm: [blade(bm, R.gauss(0, .12), R.gauss(0, .12), R.uniform(.14, .34), .02, R.uniform(.05, .16), R.uniform(0, 360), seg=2) for _ in range(9)], '#7d8a4a', '#b9b468', .3)
    return m


def salicornia():
    m = M('salicornia')
    m.least = .1
    for i in range(8):
        a, r, h = R.uniform(0, 6.28), R.uniform(0, .2), R.uniform(.18, .34)
        x, z = math.sin(a) * r, math.cos(a) * r
        m.tube('root', [(x, 0, z), (x * 1.3, h * .5, z * 1.3), (x * 1.5, h, z * 1.5)], [.024, .03, .012], '#6f9a55', sides=5, flag=.75, paint=fade('#a5533f', '#7fa85c', 0, h))
        for s in (-1, 1):
            m.tube('root', [(x * 1.2, h * .4, z * 1.2), (x * 1.3 + s * .07, h * .75, z * 1.3 + s * .03)], [.022, .012], '#8fb068', sides=5, flag=.75)
    return m


def fiorito(name, stem, col, h=.42, n=5, dots=5, heart=None):
    m = M(name)
    m.least, big = .02, 1
    if LOW['on']:
        dots, big = 1, 2.1
    for i in range(5):
        a = i * 1.26
        m.egg('root', (math.sin(a) * .11, .03, math.cos(a) * .11), (.045, .014, .12), '#76905a', r3=(-12, math.degrees(a), 0), seg=5, rings=3)
    for i in range(n):
        a, r = R.uniform(0, 6.28), R.uniform(.03, .17)
        x, z, hh = math.sin(a) * r, math.cos(a) * r, h * R.uniform(.75, 1.1)
        m.tube('root', [(x * .4, 0, z * .4), (x, hh, z)], .008, stem, sides=3, flag=.75, smooth=False)
        for k in range(dots):
            b = k * 2.4
            q = .045 if not heart else .04
            m.egg('root', (x + math.sin(b) * q, hh + (.012 * k if not heart else 0), z + math.cos(b) * q), tuple(big * x for x in ((.028, .024, .028) if not heart else (.032, .009, .032))), col, seg=4, rings=3, flag=.75)
        if heart:
            m.egg('root', (x, hh + .008, z), (.022, .016, .022), heart, seg=6, rings=4, flag=.75)
    return m


def zostera():
    m = M('zostera')
    foliage(m, lambda bm: [blade(bm, R.gauss(0, .2), R.gauss(0, .2), R.uniform(.12, .3), .022, R.uniform(.25, .55), R.uniform(20, 100), seg=3) for _ in range(14)], '#2f5a3a', '#6f9a4a', .28)
    return m


def tamerice():
    m = M('tamerice')
    m.tube('root', [(0, -.2, 0), (.1, .6, 0), (.35, 1.3, .05), (.75, 1.95, .05)], [.19, .14, .1, .06], '#6d5546', sides=9, paint=streak(9, .22))
    m.tube('root', [(.2, .9, 0), (-.05, 1.5, -.15), (.1, 2.1, -.25)], [.09, .06, .03], '#6d5546', sides=7)
    m.tube('root', [(.3, 1.2, .03), (.4, 1.7, .35), (.55, 2.0, .55)], [.06, .045, .02], '#6d5546', sides=6)
    for i, (x, y, z, r) in enumerate(((.95, 2.2, .1, .72), (.35, 2.5, -.25, .66), (1.45, 1.95, -.1, .5), (.55, 2.1, .5, .52), (-.1, 2.1, .1, .42))):
        crown(m, (x, y, z), (r * 1.15, r * .66, r * .92), ['#5f7548', '#8fa36a', '#b3a97c', '#cf9fa8'], n=round(90 * r), size=.21, inner='#5d7046', seed=i, droop=.45, long=1.7)
    return m


def pioppo():
    m = M('pioppo')
    m.tube('root', [(0, -.2, 0), (.03, 1.6, 0), (0, 4.6, 0)], [.17, .12, .04], '#a59a88', sides=9, paint=streak(5, .28))
    for i in range(6):
        a, y = i * 2.4, 1.35 + i * .5
        m.tube('root', [(0, y, 0), (math.sin(a) * .28, y + .5, math.cos(a) * .28)], [.05, .02], '#9a8f7c', sides=5)
    for i, (y, r, h) in enumerate(((2.25, .56, .95), (3.3, .64, 1.1), (4.45, .54, 1.1), (5.5, .33, .9))):
        crown(m, (.1 * math.sin(i * 2), y, .1 * math.cos(i * 2)), (r, h, r), ['#566b3a', '#7f8f48', '#a3a552', '#c6bd68'], n=[62, 74, 60, 38][i], size=.24, inner='#5a6e3c', seed=i * 3 + 1, long=1.5)
    return m


def sasso():
    m = M('sasso')

    def rock(c, r, s):
        def b(bm):
            for v in bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)['verts']:
                n = v.co.normalized()
                k = .78 + .34 * grit(round(n.x * 2.2), round(n.y * 2.2), round(n.z * 2.2) + s)
                v.co = V((c[0] + n.x * r[0] * k, c[1] + n.z * r[1] * k, c[2] - n.y * r[2] * k))
        m.part('root', '#a8a295', b, smooth=False, paint=by_face(lambda p, n, cc: mix(mix(rgb('#7c8276'), rgb('#cbc4b4'), max(0, min(1, p.y / .4))), rgb('#8c9458'), .55 if n.y > .75 and grit(round(p.x * 4), round(p.z * 4)) > .5 else 0)))
    rock((0, .12, 0), (.5, .36, .42), 1)
    rock((.42, .06, .2), (.25, .2, .24), 2)
    rock((-.38, .03, .22), (.19, .13, .18), 3)
    m.egg('root', (.1, .03, .42), (.09, .05, .07), '#b8b1a2', seg=6, rings=4, smooth=False)
    return m


def tavolata():
    m = M('tavolata')
    for i in range(3):
        m.box('root', (0, .76, -.27 + i * .27), (2.5, .06, .25), PALE, bevel=.012, paint=streak(6, .1, 'z'))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * 1.05, 0, sz * .36), (sx * .95, .74, sz * .18)], .045, WOOD, sides=6)
    m.lathe('root', (-.3, .79, .05), [(.07, 0), (.12, .1), (.1, .22), (.05, .27), (.06, .3)], '#4f86a8', sides=12)
    for i, x in enumerate((.35, .7)):
        m.lathe('root', (x, .79, -.1 + i * .2), [(.05, 0), (.14, .035), (.15, .045), (.05, .02)], SALT, sides=12)
    m.egg('root', (.36, .84, -.1), (.09, .05, .06), '#c98a4a', seg=8, rings=6)
    return m


def ortosalato():
    m = M('ortosalato')
    for i in range(3):
        m.box('root', (0, .1, -1 + i), (2.6, .26, .7), WOOD, bevel=.02, paint=streak(7, .14, 'x'))
        m.box('root', (0, .21, -1 + i), (2.46, .08, .56), '#5c4a3c', bevel=.01)
        for k in range(6):
            x = -1.05 + k * .42
            col = [OLIVE, '#86a35c', '#a5533f'][i]
            m.egg('root', (x, .34, -1 + i), (.13, .13 + .04 * (k % 2), .13), col, seg=7, rings=5, flag=.75)
            m.egg('root', (x + .07, .42, -.97 + i), (.07, .08, .07), '#9fb86e', seg=6, rings=4, flag=.75)
    m.tube('root', [(1.55, 0, -1.3), (1.55, 1.5, -1.3)], .035, WOOD, sides=6)
    m.tube('root', [(1.1, 1.15, -1.3), (2.0, 1.15, -1.3)], .028, WOOD, sides=6)
    m.egg('root', (1.55, 1.6, -1.3), (.13, .15, .13), '#d8cfbd', seg=9, rings=7)
    m.lathe('root', (1.55, 1.68, -1.3), [(.26, 0), (.13, .03), (.1, .13), (0, .15)], THATCH, sides=12)
    return m


def campana():
    m = M('campana')
    for sx in (-1, 1):
        m.tube('root', [(sx * .5, 0, 0), (sx * .32, 3.0, 0)], [.09, .07], WOOD, sides=7)
    m.tube('root', [(-.6, 2.9, 0), (.6, 2.9, 0)], .07, WOOD, sides=7)
    thatch(m, (0, 0, 0), .9, .6, 3.0, .8, .3, tiers=1, over=.18)
    m.lathe('root', (0, 2.35, 0), [(.26, 0), (.23, .06), (.17, .26), (.11, .38), (.04, .44), (.04, .52)], '#c0934a', sides=16)
    m.egg('root', (0, 2.32, 0), (.05, .06, .05), '#6e5528', seg=7, rings=5)
    m.tube('root', [(0, 2.3, 0), (.03, 1.3, .02)], .014, '#ead9ae', sides=4)
    return m


# ---- things to gather
def g_canna():
    m = M('g_canna')
    for i in range(9):
        a = i * 2.4
        x, z = math.sin(a) * .1, math.cos(a) * .1
        m.tube('root', [(x, 0, z), (x * 2.2, 1.35 + .1 * (i % 3), z * 2.2)], [.02, .012], ['#d9c25e', '#c4ae52', '#e6d27a'][i % 3], sides=5, flag=.75)
    m.lathe('root', (0, .55, 0), [(.15, -.03), (.16, 0), (.15, .03)], RED, sides=10, cap=False)
    return m


def g_legno():
    m = M('g_legno')
    m.tube('root', [(-.5, .1, .1), (-.1, .13, -.02), (.3, .1, .03), (.55, .22, -.08)], [.07, .1, .085, .035], '#c9b79c', sides=7, paint=streak(16, .14, 'x'))
    m.tube('root', [(-.35, .08, -.2), (.1, .1, .16), (.4, .07, .28)], [.05, .06, .03], '#b7a284', sides=6)
    m.tube('root', [(.05, .14, 0), (.12, .36, -.1)], [.04, .015], '#c9b79c', sides=5)
    return m


def g_creta():
    m = M('g_creta')
    for c, r in (((0, .1, 0), (.26, .17, .23)), ((.22, .06, .12), (.15, .11, .14)), ((-.2, .06, .1), (.13, .09, .12))):
        m.egg('root', c, r, '#b8694a', seg=9, rings=6)
    return m


def g_vetro():
    m = M('g_vetro')
    for i, (x, z, s) in enumerate(((0, 0, .1), (.15, .08, .075), (-.13, .09, .07), (.03, .17, .06))):
        m.egg('root', (x, s * .5, z), (s, s * .55, s * .8), GLASS[i], r3=(10 * i, 40 * i, 12), seg=8, rings=5, flag=.5 if i == 0 else 1)
    return m


def g_sale():
    m = M('g_sale')
    m.lathe('root', (0, 0, 0), [(.34, 0), (.27, .1), (.14, .27), (.03, .4), (0, .41)], '#fbf8f1', sides=9, smooth=False)
    m.lathe('root', (.28, 0, .16), [(.17, 0), (.1, .1), (0, .18)], '#f1ece2', sides=7, smooth=False)
    return m


def g_rete():
    m = M('g_rete')
    net(m, (0, 0, .3), .9, .95, 0, n=5)
    return m


def g_erba():
    m = salicornia()
    m.name = 'g_erba'
    m.lathe('root', (0, .02, 0), [(.3, 0), (.27, .03), (0, .035)], '#8a7a5c', sides=10)
    return m


def g_fiore():
    m = fiorito('g_fiore', '#76905a', '#a884cc', .5, 8, 6)
    return m


def bottiglia():
    m = M('bottiglia')
    m.lathe('root', (0, 0, 0), [(.075, 0), (.082, .03), (.08, .2), (.03, .29), (.028, .37), (.036, .375), (.036, .4)], '#6fb7a6', sides=12)
    m.lathe('root', (0, .4, 0), [(.026, -.02), (.028, .05)], '#a8784c', sides=8)
    m.tube('root', [(0, .05, .0), (0, .22, 0)], .045, '#f4ead6', sides=8, flag=.5)
    return m


# ---- tools held by the residents (origin = hand)
def remo():
    m = M('remo')
    m.tube('root', [(0, .85, -.25), (0, -1.75, .5)], [.022, .028], PALE, sides=6)
    m.tube('root', [(0, -1.5, .43), (0, -1.75, .5), (0, -2.35, .67), (0, -2.45, .7)], [.03, .085, .095, .05], OCHRE, sides=6, flat=.2, up=(0, .3, 1))
    return m


def rastrello():
    m = M('rastrello')
    m.tube('root', [(0, .55, -.35), (0, -.95, .75)], .018, PALE, sides=6)
    m.box('root', (0, -.97, .77), (.62, .05, .07), WOOD, bevel=.01)
    for i in range(6):
        m.tube('root', [(-.26 + i * .104, -.98, .78), (-.26 + i * .104, -1.07, .8)], .012, '#4b5054', sides=4)
    return m


def quaderno():
    m = M('quaderno')
    m.box('root', (0, .02, .06), (.24, .02, .32), RED, bevel=.004, r3=(-18, 0, 0))
    m.box('root', (0, .034, .06), (.215, .012, .295), '#fbf5e6', bevel=.002, r3=(-18, 0, 0))
    return m


def matita():
    m = M('matita')
    m.tube('root', [(0, .08, -.05), (0, -.06, .06)], .01, OCHRE, sides=6)
    m.tube('root', [(0, -.06, .06), (0, -.085, .08)], [.01, .001], '#2a2320', sides=6)
    return m


def lume():
    """Paper-and-glass float for the feast."""
    m = M('lume')
    m.lathe('root', (0, 0, 0), [(.2, 0), (.22, .05), (.1, .06)], WOOD, sides=8)
    m.lathe('root', (0, .06, 0), [(.12, 0), (.15, .12), (.11, .27), (.05, .28)], '#ffcf7a', sides=8, flag=.5, smooth=False)
    return m


# ---- furniture
def o_sedia():
    m = M('o_sedia')
    for sx in (-1, 1):
        m.tube('root', [(sx * .24, 0, .22), (sx * .22, .46, .2)], .026, PALE, sides=6)
        m.tube('root', [(sx * .25, 0, -.24), (sx * .22, .46, -.2), (sx * .21, 1.08, -.3)], .028, PALE, sides=6)
    m.box('root', (0, .47, 0), (.52, .06, .48), THATCH, bevel=.02, paint=streak(16, .16, 'x'))
    for i in range(7):
        m.tube('root', [(-.17 + i * .057, .56, -.215), (-.17 + i * .057, 1.02, -.29)], .022, ['#d9c25e', '#c4ae52'][i % 2], sides=5)
    m.tube('root', [(-.25, 1.03, -.295), (.25, 1.03, -.295)], .03, RED, sides=6)
    return m


def o_tavolino():
    m = M('o_tavolino')
    m.lathe('root', (0, .6, 0), [(.5, 0), (.52, .03), (.5, .06), (0, .062)], PALE, sides=9, smooth=False, paint=streak(6, .12, 'x'))
    for i in range(3):
        a = i * 2.094
        m.tube('root', [(math.sin(a) * .36, 0, math.cos(a) * .36), (math.sin(a + 2.2) * .22, .6, math.cos(a + 2.2) * .22)], [.045, .03], '#c9b79c', sides=6)
    return m


def o_stuoia():
    m = M('o_stuoia')
    m.lathe('root', (0, 0, 0), [(.9, 0), (.9, .03), (0, .035)], THATCH, sides=26, paint=lambda p, n, c: tuple(q * (1 + .13 * math.sin(math.hypot(p.x, p.z) * 70)) for q in (rgb(TEAL) if .62 < math.hypot(p.x, p.z) < .76 else rgb(RED) if math.hypot(p.x, p.z) < .2 else c)))
    for r in (.3, .45, .6, .75):
        m.lathe('root', (0, .034, 0), [(r - .05, 0), (r, .012), (r + .05, 0)], TEAL if r > .7 else THATCH, sides=26, cap=False)
    return m


def o_cassetta():
    m = M('o_cassetta')
    m.box('root', (0, .2, 0), (.85, .36, .42), PALE, bevel=.02, paint=streak(9, .14, 'y'))
    m.box('root', (0, .37, 0), (.76, .06, .33), '#5c4a3c', bevel=.01)
    for i in range(9):
        x, z = -.32 + (i % 5) * .16, -.09 + (i // 5) * .17
        m.tube('root', [(x, .38, z), (x + .03, .62 + .06 * (i % 3), z)], [.03, .018], '#7fa85c', sides=5, flag=.75)
        m.tube('root', [(x, .48, z), (x - .06, .62, z + .02)], [.022, .012], '#9fb86e', sides=5, flag=.75)
    return m


def o_staccionata():
    m = M('o_staccionata')
    for sx in (-1, 1):
        m.tube('root', [(sx * .46, 0, 0), (sx * .46, .78, 0)], [.06, .05], WOOD, sides=7)
        m.egg('root', (sx * .46, .79, 0), (.06, .035, .06), SALT, seg=7, rings=5)
    for y in (.3, .62):
        m.tube('root', [(-.46, y, 0), (-.2, y - .07, .01), (.2, y - .07, -.01), (.46, y, 0)], .022, '#ead9ae', sides=6)
    return m


def o_lampadasale():
    m = M('o_lampadasale')
    m.lathe('root', (0, 0, 0), [(.2, 0), (.22, .05), (.16, .08)], DARKW, sides=10)
    m.lathe('root', (0, .07, 0), [(.16, 0), (.21, .12), (.17, .3), (.1, .42), (0, .47)], '#ffab78', sides=7, smooth=False, flag=.5)
    return m


def o_sale():
    m = M('o_sale')
    m.box('root', (0, .04, 0), (1.05, .08, 1.05), PALE, bevel=.02)
    m.lathe('root', (.02, .08, 0), [(.52, 0), (.5, .06), (.26, .5), (.05, .86), (0, .88)], '#fbf8f1', sides=8, smooth=False)
    m.box('root', (.38, .3, .4), (.18, .03, .34), WOOD, bevel=.006, r3=(-48, 24, 0))
    return m


def o_scaffale():
    m = M('o_scaffale')
    for sx in (-1, 1):
        m.box('root', (sx * .46, .7, 0), (.06, 1.4, .32), WOOD, bevel=.01)
    for i in range(4):
        m.box('root', (0, .08 + i * .43, 0), (.92, .05, .32), PALE, bevel=.01)
    for i in range(3):
        for k in range(5):
            if (i * 5 + k) % 4 == 3:
                continue
            m.box('root', (-.34 + k * .17, .22 + i * .43, .02), (.05, .2 + .03 * (k % 2), .2), [SALT, OCHRE, TEAL, '#d8a08a', '#dfe3d4'][(i + k * 2) % 5], bevel=.004, r3=(0, 0, 7 * ((k % 3) - 1)))
    return m


def o_panca():
    m = M('o_panca')
    for i in range(3):
        m.box('root', (0, .45, -.14 + i * .15), (1.35, .05, .13), [PALE, '#a98a64', '#c2a47e'][i], bevel=.012)
    for i in range(2):
        m.box('root', (0, .72 + i * .17, -.25 - i * .03), (1.35, .13, .04), TEAL if i else PALE, bevel=.012, r3=(-10, 0, 0))
    for sx in (-1, 1):
        m.box('root', (sx * .52, .22, .02), (.12, .44, .34), '#b8694a', bevel=.03)
        m.tube('root', [(sx * .52, .4, -.2), (sx * .52, .98, -.31)], .03, WOOD, sides=6)
    return m


def o_boa():
    m = M('o_boa')
    m.lathe('root', (0, -.3, 0), [(.05, 0), (.32, .16), (.36, .34), (.3, .52), (.12, .8), (.07, 1.15), (.0, 1.17)], RED, sides=14, paint=lambda p, n, c: rgb(SALT) if .1 < p.y < .28 else c)
    m.egg('root', (0, .93, 0), (.09, .1, .09), '#ffd58a', seg=9, rings=7, flag=.5)
    m.tube('root', [(.3, .1, 0), (.42, .12, .1), (.4, .1, .2)], .02, '#ead9ae', sides=5)
    return m


def o_posatoio():
    m = M('o_posatoio')
    m.tube('root', [(0, 0, 0), (.02, .8, 0), (0, 1.42, 0)], [.06, .05, .045], '#c9b79c', sides=7, paint=streak(9, .12))
    m.tube('root', [(-.36, 1.36, 0), (0, 1.42, 0), (.38, 1.4, .03)], [.025, .04, .025], PALE, sides=6)
    m.lathe('root', (.0, .95, .12), [(.03, 0), (.12, .04), (.13, .06), (.05, .03)], '#b8694a', sides=10)
    for i in range(5):
        a = i * 1.25
        m.tube('root', [(math.sin(a) * .06, 0, math.cos(a) * .06), (math.sin(a) * .2, .3, math.cos(a) * .2)], [.012, .004], '#c4ae52', sides=4, flag=.75)
    return m


def o_banderuola():
    m = M('o_banderuola')
    m.tube('root', [(0, 0, 0), (0, 1.75, 0)], [.05, .03], WOOD, sides=7)
    m.lathe('root', (0, 0, 0), [(.22, 0), (.2, .08), (.07, .1)], '#a39a8a', sides=9)
    return m


def o_banderuola_p():
    m = M('o_banderuola_p')
    m.plate('root', [(.42, 0), (.3, .13), (.05, .17), (-.2, .08), (-.42, .2), (-.36, 0), (-.42, -.18), (-.2, -.07), (.05, -.13), (.3, -.1)], .03, TEAL, at=(0, 1.86, 0), r3=(0, -90, 0))
    m.egg('root', (.02, 1.91, .27), (.018, .03, .03), OCHRE, seg=7, rings=5)
    m.egg('root', (0, 1.86, -.02), (.03, .07, .09), '#6fb7a6', seg=8, rings=6, flag=.5)
    return m


def o_amaca():
    m = M('o_amaca')
    for sx in (-1, 1):
        m.tube('root', [(sx * 1.0, 0, 0), (sx * 1.12, 1.25, 0)], [.08, .06], WOOD, sides=7)
        m.tube('root', [(sx * 1.09, 1.1, 0), (sx * .75, .78, .2)], .012, '#ead9ae', sides=4)
        m.tube('root', [(sx * 1.09, 1.1, 0), (sx * .75, .78, -.2)], .012, '#ead9ae', sides=4)

    def b(bm):
        rows = [[bm.verts.new(V((x, .78 - .34 * (1 - (x / .76) ** 2) + .1 * (z / .3) ** 2, z * (1 - .25 * (x / .76) ** 2)))) for z in (-.3, -.1, .1, .3)] for x in [-.76 + i * .19 for i in range(9)]]
        for a, c in zip(rows, rows[1:]):
            for j in range(3):
                bm.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
        bothsides(bm)
    bm = bmesh.new()
    b(bm)
    bm.normal_update()
    m.parts.append((bm, 'root', rgb('#d8a08a'), 0, 1.0, True, lambda p, n, c: rgb(SALT) if math.sin(p.x * 26) > .3 else c, None))
    m.egg('root', (-.55, .7, 0), (.13, .07, .19), TEAL, seg=9, rings=6, r3=(0, 0, -30))
    return m


def o_stendino():
    m = M('o_stendino')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * .68, 0, sz * .26), (sx * .66, 1.4, 0)], .032, PALE, sides=6)
    m.tube('root', [(-.8, 1.4, 0), (.8, 1.4, 0)], .032, WOOD, sides=6)
    net(m, (0, 1.38, .03), 1.2, 1.0, 0)
    return m


def o_paravento():
    m = M('o_paravento')
    for k, (x, yaw) in enumerate(((-.46, 16), (.0, -16), (.46, 16))):
        e = Ellip((x, 0, 0), 1, (0, yaw, 0))
        for i in range(8):
            p = e.m @ Vector((-.2 + i * .057, 0, 0)) + e.c
            m.tube('root', [(p.x, .06, p.z), (p.x, 1.45 + .05 * ((i + k) % 3), p.z)], .026, ['#d9c25e', '#c4ae52', '#e6d27a'][(i + k) % 3], sides=5)
        for y in (.3, 1.2):
            m.box('root', (x, y, 0), (.5, .05, .07), WOOD if y < 1 else PLUM, r3=(0, yaw, 0), bevel=.008)
    return m


def o_vaso():
    m = M('o_vaso')
    m.lathe('root', (0, 0, 0), [(.15, 0), (.24, .16), (.25, .28), (.19, .36), (.22, .42), (.17, .42)], '#b8694a', sides=13, paint=lambda p, n, c: rgb(SALT) if .2 < p.y < .235 else c)
    for i in range(10):
        a, r = i * 2.4, .05 + .016 * i
        x, z, h = math.sin(a) * r, math.cos(a) * r, .72 + .05 * (i % 4)
        m.tube('root', [(x * .4, .38, z * .4), (x, h, z)], .009, '#76905a', sides=3, flag=.75)
        for k in range(4):
            m.egg('root', (x + .035 * math.sin(k * 1.6), h + .01 * k, z + .035 * math.cos(k * 1.6)), (.032, .026, .032), ['#a884cc', '#8a6cb0'][k % 2], seg=6, rings=4, flag=.75)
    return m


def o_orcio():
    m = M('o_orcio')
    m.lathe('root', (0, 0, 0), [(.2, 0), (.38, .3), (.42, .55), (.32, .82), (.18, .95), (.2, 1.04), (.24, 1.06), (.16, 1.06)], '#c4744a', sides=16, paint=lambda p, n, c: rgb('#efe0c0') if abs(p.y - .6 - .03 * math.sin(math.atan2(p.x, p.z) * 9)) < .03 else tuple(q * (1 + .04 * math.sin(p.y * 60)) for q in c))
    for sx in (-1, 1):
        m.tube('root', [(sx * .2, .96, 0), (sx * .37, .95, 0), (sx * .37, .76, 0)], .03, '#b8694a', sides=6)
    return m


def o_teiera():
    m = M('o_teiera')
    m.lathe('root', (0, .38, 0), [(.27, 0), (.28, .03), (.26, .05), (0, .05)], PALE, sides=12)
    for i in range(3):
        a = i * 2.09
        m.tube('root', [(math.sin(a) * .27, 0, math.cos(a) * .27), (math.sin(a) * .16, .39, math.cos(a) * .16)], .027, WOOD, sides=6)
    m.lathe('root', (-.05, .43, 0), [(.07, 0), (.12, .06), (.11, .14), (.05, .18), (.02, .2), (.025, .225), (0, .24)], '#b8694a', sides=12)
    m.tube('root', [(.05, .5, 0), (.12, .53, 0), (.15, .59, 0)], [.028, .02, .014], '#b8694a', sides=6)
    m.tube('root', [(-.15, .58, 0), (-.23, .55, 0), (-.21, .48, 0), (-.16, .47, 0)], .012, DARKW, sides=5)
    m.lathe('root', (.13, .43, .13), [(.03, 0), (.045, .06), (.035, .06)], SALT, sides=9)
    return m


def o_stufa():
    m = M('o_stufa')
    m.lathe('root', (0, 0, 0), [(.5, 0), (.53, .1), (.5, .62), (.36, .92), (.16, 1.08), (.13, 1.12), (.12, 1.95), (.17, 1.97), (.17, 2.05), (.09, 2.05)], '#b8694a', sides=16, paint=lambda p, n, c: rgb('#efe0c0') if abs(p.y - .7) < .02 or abs(p.y - .14) < .02 else c)
    m.egg('root', (0, .4, .43), (.19, .2, .12), '#ff8a3c', flag=.5, seg=10, rings=7)
    m.lathe('root', (0, .4, .45), [(.19, 0), (.26, .03), (.26, .1), (.19, .11)], '#4b5054', r3=(90, 0, 0), sides=14, cap=False)
    for i in range(3):
        m.tube('root', [(.42 + .02 * i, .05 + .09 * i, .3), (.62, .05 + .09 * i, .05)], .045, '#c9b79c', sides=6)
    return m


def o_lanterna():
    m = M('o_lanterna')
    m.tube('root', [(0, 0, 0), (0, 1.55, 0), (.05, 1.78, 0), (.24, 1.84, 0)], [.055, .045, .035, .025], WOOD, sides=7)
    m.lathe('root', (0, 0, 0), [(.17, 0), (.15, .08), (.06, .1)], '#a39a8a', sides=9)
    m.lathe('root', (.24, 1.38, 0), [(.08, 0), (.12, .1), (.12, .22), (.07, .32)], '#ffd58a', sides=8, flag=.5, smooth=False)
    m.lathe('root', (.24, 1.68, 0), [(.13, 0), (.05, .1), (.01, .16)], '#4b5054', sides=8)
    m.lathe('root', (.24, 1.35, 0), [(.09, 0), (.1, .03)], '#4b5054', sides=8)
    return m


def o_acchiappavento():
    m = M('o_acchiappavento')
    m.tube('root', [(0, 0, 0), (0, 1.7, 0), (.12, 1.95, 0), (.34, 1.92, 0)], [.05, .04, .03, .02], '#c9b79c', sides=7)
    m.lathe('root', (.34, 1.72, 0), [(.15, 0), (.16, .02), (.15, .04)], PALE, sides=12)
    for i in range(6):
        a = i * 1.047
        x, z, y = .34 + math.sin(a) * .12, math.cos(a) * .12, 1.28 + .07 * (i % 3)
        m.tube('root', [(x, 1.72, z), (x, y + .1, z)], .005, '#ead9ae', sides=3, flag=.75)
        m.egg('root', (x, y, z), (.045, .1, .018), GLASS[i % 5], seg=7, rings=5, flag=.75, r3=(0, a * 57, 0))
    return m


def o_vetrata():
    m = M('o_vetrata')
    for sx in (-1, 1):
        m.box('root', (sx * .62, .85, 0), (.09, 1.7, .09), WOOD, bevel=.015)
        m.box('root', (sx * .62, .05, 0), (.14, .1, .5), WOOD, bevel=.015)
    for y in (.3, 1.68):
        m.box('root', (0, y, 0), (1.3, .08, .08), WOOD, bevel=.012)
    cols = GLASS + ['#efe0c0']
    for i in range(4):
        for k in range(4):
            m.box('root', (-.435 + i * .29, .5 + k * .33, 0), (.265, .305, .025), cols[(i * 2 + k * 3 + (i * k)) % 6], bevel=0, flag=.5 if (i + k) % 3 == 0 else 1)
    for i in range(3):
        m.box('root', (-.29 + i * .29, .99, 0), (.025, 1.34, .04), '#4b5054', bevel=0)
        m.box('root', (0, .665 + i * .33, 0), (1.16, .025, .04), '#4b5054', bevel=0)
    return m


def o_cannocchiale():
    m = M('o_cannocchiale')
    for i in range(3):
        a = i * 2.094 + .5
        m.tube('root', [(math.sin(a) * .36, 0, math.cos(a) * .36), (0, 1.1, 0)], [.03, .022], WOOD, sides=6)
    m.tube('root', [(0, 1.05, -.38), (0, 1.17, .02)], .052, '#c0934a', sides=12)
    m.tube('root', [(0, 1.17, .02), (0, 1.31, .45)], .072, TEAL, sides=12)
    m.tube('root', [(0, 1.305, .43), (0, 1.325, .5)], .085, '#c0934a', sides=12)
    return m


def stanza():
    """The keeper's room, seen from the open front side. Floor at 0, 6.8 x 5.8 m."""
    m = M('stanza')
    W2, D2 = 3.4, 2.9
    for i in range(12):
        m.box('root', (-W2 + .283 + i * .567, -.05, 0), (.555, .1, D2 * 2), ['#a87f58', '#b58c63', '#9c7550'][i % 3], bevel=.008, paint=streak(5, .1, 'z'))
    pl = fade('#cdb893', '#efe3c8', 0, 1.6)
    m.box('root', (0, 1.5, -D2 - .08), (W2 * 2 + .3, 3.1, .16), '#efe3c8', bevel=0, paint=pl)
    for sx in (-1, 1):
        m.box('root', (sx * (W2 + .08), 1.5, 0), (.16, 3.1, D2 * 2), '#efe3c8', bevel=0, paint=pl)
        for z in (-1.4, 1.4):
            m.tube('root', [(sx * (W2 - .02), 0, z), (sx * (W2 - .02), 3.05, z)], .08, WOOD, sides=7)
    m.box('root', (0, .1, -D2 + .02), (W2 * 2, .2, .06), WOOD, bevel=.01)
    for x in (-1.13, 1.13):
        m.tube('root', [(x, 0, -D2 + .02), (x, 3.05, -D2 + .02)], .08, WOOD, sides=7)
    m.tube('root', [(-W2, 3.02, -D2 + .04), (W2, 3.02, -D2 + .04)], .1, WOOD, sides=7)
    window(m, (0, 1.65, -D2 + .03), 0, w=1.0, h=.95, shutter=RED)
    window(m, (2.25, 1.65, -D2 + .03), 0, w=.55, h=.7, shutter=RED)
    # bed, always there
    m.box('root', (-2.35, .2, -1.85), (1.15, .3, 1.95), WOOD, bevel=.03)
    m.box('root', (-2.35, .42, -1.85), (1.05, .2, 1.85), SALT, bevel=.05)
    m.box('root', (-2.35, .5, -1.5), (1.12, .14, 1.25), TEAL, bevel=.05, paint=lambda p, n, c: rgb(OCHRE) if abs((p.z * 2.4) % 1 - .5) < .09 else c)
    m.egg('root', (-2.35, .6, -2.5), (.36, .1, .2), '#f7f0e0', seg=10, rings=7)
    m.box('root', (-2.35, .62, -2.83), (1.15, .85, .08), WOOD, bevel=.03)
    # door mat, coat hooks, tide chart on the wall
    m.box('root', (0, .015, D2 - .45), (1.05, .03, .6), '#96774a', bevel=.01, paint=streak(18, .16, 'x'))
    m.box('root', (-1.75, 1.95, -D2 + .04), (.8, .55, .03), '#fbf5e6', bevel=0)
    for i in range(3):
        m.box('root', (-1.75, 1.8 + i * .15, -D2 + .062), (.62, .04, .01), ['#dba24a', '#6fb7a6', '#2f6f73'][i], bevel=0)
    return m


SETS = {
    'mondo': [casa, posta, casaide, casamirta, casabruna, forno, casanives, chiusa, ruota, relitto, pozzo, lavagna, bricola, barca, lambda: barca('barcaposta', RED, SALT), passerella, palo, cannaciuffo, erbetta, salicornia,
              lambda: fiorito('limonio', '#76905a', '#a884cc'), lambda: fiorito('astro', '#6f8a55', '#b59ad8', .5, 5, 6, '#e8c65a'), zostera, tamerice, pioppo, sasso, tavolata, ortosalato, campana,
              g_canna, g_legno, g_creta, g_vetro, g_sale, g_rete, g_erba, g_fiore, bottiglia, remo, rastrello, quaderno, matita, lume] + OUTER + RING,
    'oggetti': [o_sedia, o_tavolino, o_stuoia, o_cassetta, o_staccionata, o_lampadasale, o_sale, o_scaffale, o_panca, o_boa, o_posatoio, o_banderuola, o_banderuola_p, o_amaca, o_stendino, o_paravento, o_vaso, o_orcio,
                o_teiera, o_stufa, o_lanterna, o_acchiappavento, o_vetrata, o_cannocchiale] + OUTER_OBJECTS + FESTE + RING_OBJECTS,
    'stanza': [stanza],
    'paese': PAESE
}
SAME = {'g_canna', 'g_legno', 'g_creta', 'g_vetro', 'g_sale', 'g_rete', 'g_erba', 'g_fiore', 'g_conchiglia', 'g_miele', 'bottiglia', 'remo', 'rastrello', 'quaderno', 'matita', 'lume', 'fiamma', 'stivale', 'fiorsale', 'strappo', 'retona', 'vela'} | RING_SAME  # too small or too light for a twin
LEAFY = {'canne', 'erbetta', 'zostera', 'pannocchia', 'cespuglio'}


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    out, which = args[0], args[1]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    reset()
    obs = []
    only = args[args.index('--only') + 1].split(',') if '--only' in args else None
    def both():  # every model, then its light twin made from the same random numbers
        for f in SETS[which]:
            state = R.getstate()
            yield f()
            if which != 'mondo':
                continue
            end = R.getstate()
            R.setstate(state)
            LOW.update(on=True, n=0)
            m = f()
            if m.name not in SAME:
                m.name = 'lo_' + m.name
                yield m
            LOW['on'] = False
            R.setstate(end)
    for m in both():
        if only and m.name.removeprefix('lo_') not in only:
            continue
        ob = m.build(False)
        big = max(ob.dimensions)
        name = m.name.removeprefix('lo_')
        if name not in LEAFY:
            occlude(ob, reach=min(1.6, .25 + big * .22), rays=20, ground=name not in ('ruota', 'barca', 'barcaposta', 'remo', 'g_rete', 'bricola', 'palo', 'passerella', 'diga', 'porta', 'vela', 'campanone', 'barilotti', 'retona', 'palco', 'nido', 'e_boa', 'e_banco'), strength=.7)
        print(f'{m.name}: {len(ob.data.polygons)} tris')
        obs.append(ob)
    if shots:
        cam = stage((300, 300), (.62, .72, .72))
        for o in obs:
            for q in obs:
                q.hide_render = q is not o
            bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
            c = sum(bb, Vector()) / 8
            shoot(cam, f'{shots}/{o.name}.png', (c.x, c.z, -c.y), max((bb[6] - bb[0]).length * .92, .2), 28, 22)
    for o in bpy.context.scene.objects:
        o.select_set(o in obs)
    os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=f'{out}/{which}.raw.glb', export_format='GLB', use_selection=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_texcoords=False)


if __name__ == '__main__':
    main()
