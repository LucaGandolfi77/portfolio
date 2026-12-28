"""The far ring: tide mill, floating theatre, flooded wood, cloud rock, hot baths; and the things that events bring. Imported by world.py."""
from parts import *  # noqa: F401,F403
from outer import *  # noqa: F401,F403

PLUM, CREAM, IRON = '#9c3f6b', '#f4ead6', '#3f474b'


def mulino():
    """Tide mill: stone below, plaster above, a hoist over the loft door."""
    m = M('mulino')
    w, d = 6.0, 4.8
    blocks(m, (0, -.3, 0), (w + .3, 2.5, d + .3), STONE, course=.36, length=.7, seed=4, green=.5)
    ft = fade('#c9b48e', '#efe3c8', 2.1, 3.6)
    sheet(m, (0, 3.1, 0), (w, 2.0, d), '#efe3c8', lambda p, n, c: tuple(x * (.95 + .08 * grit(round(p.x * 3), round(p.y * 3), round(p.z * 3))) for x in ft(p, n, c)))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.box('root', (sx * w / 2, 3.1, sz * d / 2), (.2, 2.0, .2), WOOD, bevel=.02, paint=streak(7, .13))
    for y in (2.2, 4.06):
        for sz in (-1, 1):
            m.box('root', (0, y, sz * d / 2), (w + .3, .18, .2), WOOD, bevel=.02, paint=streak(7, .13, 'x'))
    tiles(m, (0, 0, 0), w, d, 4.05, 1.9, col='#a8654a')
    door(m, (-1.5, -.02, d / 2 + .17), 0, '#8c5a34', w=1.0, h=1.7)
    window(m, (1.6, 1.2, d / 2 + .17), 0, w=.6, h=.6, shutter=TEAL)
    window(m, (-1.8, 3.15, d / 2 + .02), 0, shutter=TEAL)
    window(m, (1.8, 3.15, d / 2 + .02), 0, shutter=TEAL)
    window(m, (w / 2 + .02, 3.1, 0), 90, shutter=TEAL)
    window(m, (-w / 2 - .02, 3.1, .6), -90, shutter=TEAL)
    m.box('root', (0, 3.05, d / 2 + .03), (.95, 1.35, .07), '#8c5a34', bevel=.01, paint=streak(9, .16))
    m.box('root', (0, 4.35, d / 2 + .6), (.16, .18, 1.3), WOOD, bevel=.02)
    m.tube('root', [(0, 4.3, d / 2 + 1.1), (0, 2.5, d / 2 + 1.1)], .016, '#ead9ae', sides=4)
    sack(m, (0, 1.95, d / 2 + 1.1), 0, 1.0)
    chimney(m, -1.9, -.8, 4.5, 6.6)
    m.box('root', (w / 2 + .5, 1.3, -.9), (.9, .22, .22), WOOD, bevel=.03)  # axle of the wheel
    for i in range(3):
        sack(m, (.35 + i * .42, 0, d / 2 + .5), i * 25, .9)
    return m


def sack(m, at, yaw, s=1.0, col='#d9c49a'):
    e = Ellip(at, 1, (0, yaw, 0))
    P = lambda x, y, z: tuple(e.m @ Vector((x, y, z)) + e.c)  # noqa: E731
    m.lathe('root', at, [(.13 * s, 0), (.2 * s, .06 * s), (.21 * s, .24 * s), (.17 * s, .42 * s), (.07 * s, .5 * s), (.11 * s, .58 * s), (.04 * s, .6 * s)], col, sides=9, paint=streak(16, .1))
    m.lathe('root', P(0, .5 * s, 0), [(.08 * s, -.015), (.09 * s, 0), (.08 * s, .015)], RED, sides=8, cap=False)


def sacchi():
    m = M('sacchi')
    for x, z, a in ((-.24, 0, 10), (.22, .08, 60), (0, .34, 130)):
        sack(m, (x, 0, z), a, 1.0, ['#d9c49a', '#cdb588', '#e3d2ac'][a % 3])
    sack(m, (0, .42, .12), 40, .9)
    return m


def baracca():
    """The puppeteer's wagon, painted by somebody who had several colours left."""
    m = M('baracca')
    w, d = 3.7, 2.2
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = (sx * 1.25, .42, sz * (d / 2 + .05))
            m.lathe('root', c, [(.42, -.05), (.44, 0), (.42, .05)], WOOD, r3=(90, 0, 0), sides=14, cap=False)
            m.lathe('root', c, [(.1, -.08), (.1, .08), (0, .09)], OCHRE, r3=(90, 0, 0), sides=8)
            for k in range(4):
                a = math.pi * k / 4
                m.tube('root', [(c[0] + math.cos(a) * .4, .42 + math.sin(a) * .4, c[2]), (c[0] - math.cos(a) * .4, .42 - math.sin(a) * .4, c[2])], .026, OCHRE, sides=4)
    m.box('root', (0, .78, 0), (w + .2, .16, d + .1), WOOD, bevel=.02, paint=streak(7, .12, 'x'))
    stripes = [rgb(PLUM), rgb('#dba24a'), rgb(CREAM)]
    sheet(m, (0, 1.68, 0), (w, 1.7, d), PLUM, lambda p, n, c: tuple(x * (.93 + .1 * grit(round(p.x * 6), round(p.y * 4))) for x in (stripes[0] if p.y > 1.25 else stripes[1] if p.y > 1.02 else stripes[2])), cell=.24)
    n = 9
    arc = [(math.sin(-1.0 + 2.0 * i / n) * 1.6, 2.4 + (math.cos(-1.0 + 2.0 * i / n) - math.cos(1.0)) * 1.25) for i in range(n + 1)]
    for i in range(n):
        (z0, y0), (z1, y1) = arc[i], arc[i + 1]
        m.box('root', (0, (y0 + y1) / 2 + .06, (z0 + z1) / 2), (w + .5, .08, math.hypot(z1 - z0, y1 - y0) + .03), TEAL, r3=(-math.degrees(math.atan2(y1 - y0, z1 - z0)), 0, 0), bevel=0, paint=lambda p, nn, c, i=i: rgb(CREAM) if i % 2 else c)
    door(m, (-.95, .86, d / 2 + .02), 0, TEAL, w=.75, h=1.35, lamp=False)
    window(m, (.75, 1.75, d / 2 + .02), 0, w=.7, h=.55, shutter=OCHRE)
    flowerbox(m, (.75, 1.32, d / 2 + .04), 0, .8)
    window(m, (w / 2 + .02, 1.75, 0), 90, shutter=OCHRE)
    window(m, (0, 1.75, -d / 2 - .02), 180, shutter=OCHRE)
    m.tube('root', [(1.2, 2.7, -.3), (1.2, 3.5, -.3)], .09, IRON, sides=8)
    m.lathe('root', (1.2, 3.5, -.3), [(.17, 0), (.03, .16), (0, .17)], IRON, sides=9)
    for i in range(3):
        m.box('root', (-.95, .62 - i * .22, d / 2 + .3 + i * .22), (.8, .06, .24), PALE, bevel=.01)
    return m


def palco():
    """The floating theatre: a raft on barrels. Front towards +z; y 0 is the water line."""
    m = M('palco')
    w, d = 8.4, 5.0
    for x in (-3.4, -1.15, 1.15, 3.4):
        for z in (-1.6, 1.6):
            m.lathe('root', (x - .5, .02, z), [(.27, 0), (.35, .25), (.36, .5), (.35, .75), (.27, 1.0)], '#7d6a4e', r3=(0, 0, -90), sides=10)
    k = 5 if LOW['on'] else 15
    for i in range(k):
        m.box('root', (0, .42 + .012 * (i % 2), -d / 2 + (i + .5) * d / k), (w, .11, d / k - .02), PALE, bevel=0, paint=lambda p, n, c, i=i: tuple(x * (.84 + .26 * grit(i, round(p.x * .4))) for x in c))
    m.box('root', (0, .26, d / 2 - .06), (w, .3, .1), PLUM, bevel=.01, paint=lambda p, n, c: rgb(OCHRE) if abs((p.x * 1.2) % 1 - .5) < .1 else c)
    for sx in (-1, 1):  # proscenium
        m.box('root', (sx * 3.3, 2.0, .7), (.5, 3.1, .4), CREAM, bevel=.03, paint=lambda p, n, c: rgb(PLUM) if math.floor((p.y + p.x * .6) * 2.4) % 2 else c)
        m.egg('root', (sx * 3.3, 3.75, .7), (.24, .24, .24), OCHRE, seg=10, rings=7)

        def drape(bm, sx=sx):
            rows = []
            for j in range(8):
                y = 3.45 - 2.95 * j / 7
                ww = 1.7 - 1.0 * math.sin(math.pi * min(1, j / 5) * .5) + (.35 if j > 5 else 0)
                rows.append([bm.verts.new(V((sx * (3.05 - ww * i / 10), y, .62 + .09 * math.sin(i * 2.1)))) for i in range(11)])
            for a, b in zip(rows, rows[1:]):
                for i in range(10):
                    bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
            bothsides(bm)
        bm = bmesh.new()
        drape(bm)
        bm.normal_update()
        m.parts.append((bm, 'root', rgb('#a5322f'), 0, 1.0, True, lambda p, n, c: rgb(OCHRE) if p.y < .62 else tuple(x * (.8 + .25 * math.sin(p.x * 13)) for x in c), None))
        m.lathe('root', (sx * 2.5, 1.5, .64), [(.24, -.05), (.26, 0), (.24, .05)], OCHRE, sides=10, cap=False)
    m.box('root', (0, 3.62, .7), (7.2, .42, .42), PLUM, bevel=.03, paint=lambda p, n, c: rgb(OCHRE) if abs(p.y - 3.62) > .15 else c)
    pts = [(-3.0, 0), (-2.2, .5), (-1.0, .62), (0, 1.15), (1.0, .62), (2.2, .5), (3.0, 0)]
    m.plate('root', pts, .12, CREAM, at=(0, 3.8, .7))
    m.lathe('root', (0, 4.28, .8), [(.26, -.03), (.3, 0), (.26, .05), (0, .06)], OCHRE, r3=(90, 0, 0), sides=16)
    for i in range(9):  # valance
        m.box('root', (-2.8 + i * .7, 3.3, .72), (.66, .36, .06), '#a5322f', bevel=.02, paint=lambda p, n, c: rgb(OCHRE) if p.y < 3.17 else c)
    sea, sky, sun = rgb('#2f6f73'), rgb('#e9c79a'), rgb('#e8864a')  # backdrop: the lagoon, painted
    sheet(m, (0, 1.95, -1.7), (6.2, 3.0, .08), '#e9c79a', lambda p, n, c: sun if math.hypot(p.x - 1.2, p.y - 2.3) < .5 else mix(sea, rgb('#7fa7a0'), .5 + .5 * math.sin(p.y * 24 + p.x)) if p.y < 1.45 + .12 * math.sin(p.x * 2.4) else mix(sky, rgb('#8fb8b4'), (p.y - 1.4) / 2.2), cell=.16)
    for sx in (-1, 1):
        m.tube('root', [(sx * 3.1, .4, -1.75), (sx * 3.1, 3.55, -1.75)], .07, WOOD, sides=7)
        m.tube('root', [(sx * 3.1, 3.4, -1.75), (sx * 3.3, 3.5, .6)], .05, WOOD, sides=6)
    for i in range(6):  # footlights in shells
        x = -2.6 + i * 1.04
        m.egg('root', (x, .56, 2.2), (.15, .12, .07), CREAM, seg=8, rings=5)
        m.egg('root', (x, .58, 2.1), (.06, .07, .05), '#ffd58a', seg=6, rings=5, flag=.5)
    return m


def pancaccia():
    m = M('pancaccia')
    m.box('root', (0, .42, 0), (1.7, .07, .36), PALE, bevel=.012, paint=streak(8, .14, 'x'))
    for s in (-1, 1):
        m.box('root', (s * .62, .2, 0), (.09, .4, .3), WOOD, bevel=.01)
    m.box('root', (.42, .49, 0), (.42, .06, .32), PLUM, bevel=.025)
    return m


def ontano():
    """Alder standing in the water on a skirt of roots, with a nest platform high up."""
    m = M('ontano')
    m.tube('root', [(0, -.6, 0), (.05, 1.0, .02), (-.06, 2.4, .04), (.05, 3.9, 0), (0, 5.1, 0)], [.3, .23, .19, .13, .06], '#6a5a48', sides=8, paint=streak(9, .22))
    for x, z, a in ring(5 if LOW['on'] else 7, 1):
        m.tube('root', [(x * .12, .75, z * .12), (x * .45, .35, z * .45), (x * .8, -.7, z * .8)], [.1, .08, .05], '#5b4c3d', sides=5, smooth=False)
    for y, a, L in ((2.3, 40, 1.3), (2.9, 170, 1.2), (3.4, 290, 1.1)):
        q = math.radians(a)
        m.tube('root', [(0, y, 0), (math.sin(q) * L * .6, y + .4, math.cos(q) * L * .6), (math.sin(q) * L, y + .75, math.cos(q) * L)], [.09, .06, .03], '#6a5a48', sides=5)
        crown(m, (math.sin(q) * L, y + .95, math.cos(q) * L), (.85, .6, .85), ['#42603c', '#64834a', '#93a659'], n=46, size=.28, inner='#3f5836', seed=a)
    crown(m, (0, 5.0, 0), (1.2, .95, 1.2), ['#42603c', '#64834a', '#a3b161'], n=76, size=.3, inner='#3f5836', seed=2)
    return m


def nido():
    m = M('nido')
    m.tube('root', [(0, -3.2, 0), (0, 0, 0)], .07, '#6a5a48', sides=6)
    for k in range(3):
        for i in range(9):
            a = i * .7 + k
            m.tube('root', [(math.sin(a) * .34, .02 + k * .07, math.cos(a) * .34), (math.sin(a + 1.1) * .37, .05 + k * .07, math.cos(a + 1.1) * .37)], .022, ['#8a6f4c', '#a88a5e', '#6e573c'][(i + k) % 3], sides=4, smooth=False)
    m.egg('root', (0, .04, 0), (.3, .07, .3), '#8a6f4c', seg=9, rings=4)
    for x, z in ((-.08, 0), (.09, .06), (0, -.1)):
        m.egg('root', (x, .13, z), (.06, .075, .06), '#bcd8d2', seg=8, rings=6)
    return m


def palafitta():
    """Lia's house in the trees: one room, one ladder, many flags."""
    m = M('palafitta')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube('root', [(sx * 1.75, -.9, sz * 1.5), (sx * 1.45, 1.8, sz * 1.2)], [.12, .1], WOOD, sides=7, paint=streak(8, .16))
        m.tube('root', [(sx * 1.7, .2, -1.4), (sx * 1.5, 1.6, 1.2)], .05, WOOD, sides=5)
    k = 4 if LOW['on'] else 10
    for i in range(k):
        m.box('root', (0, 1.75, -1.8 + (i + .5) * 3.6 / k), (4.0, .1, 3.6 / k - .02), PALE, bevel=0, paint=lambda p, n, c, i=i: tuple(x * (.86 + .24 * grit(i, 3)) for x in c))
    sheet(m, (0, 2.6, -.35), (2.8, 1.6, 2.2), '#a9b98a', lambda p, n, c: tuple(x * (.8 + .28 * grit(math.floor(p.x * 5 + .01), math.floor(p.z * 5))) for x in c), cell=.2)
    thatch(m, (0, 0, -.35), 2.8, 2.2, 3.35, 1.7, .5)
    door(m, (-.5, 1.8, .77), 0, OCHRE, w=.7, h=1.3, lamp=False)
    window(m, (.75, 2.65, .77), 0, w=.42, h=.42, shutter=RED)
    window(m, (1.42, 2.6, -.35), 90, w=.42, h=.42, shutter=RED)
    for s in (-1, 1):  # ladder
        m.tube('root', [(-.5 + s * .24, -.5, 2.5), (-.5 + s * .24, 1.8, 1.8)], .035, PALE, sides=5)
    for i in range(6):
        t = (i + .5) / 6
        m.tube('root', [(-.74, -.5 + 2.3 * t, 2.5 - .7 * t), (-.26, -.5 + 2.3 * t, 2.5 - .7 * t)], .026, PALE, sides=5)
    for x0, x1 in ((.2, 1.95),):
        for x in (x0, x1):
            m.tube('root', [(x, 1.8, 1.72), (x, 2.5, 1.72)], .035, WOOD, sides=5)
        m.tube('root', [(x0, 2.46, 1.72), (x1, 2.46, 1.72)], .03, WOOD, sides=5)
    for i in range(6):
        m.plate('root', [(-.11, 0), (.11, 0), (0, -.24)], .012, FLAG[i % 4], at=(.3 + i * .3, 2.42, 1.75))
    return m


FLAG = ['#c9573a', '#dba24a', '#7fa7a0', '#f4ead6']


def osservatorio():
    """Cloud tower: whitewashed drum, copper dome with a slit, a spyglass, a stair outside."""
    m = M('osservatorio')
    m.lathe('root', (0, -.4, 0), [(2.15, 0), (2.1, .55), (2.0, .6), (0, .6)], STONE2, sides=16, smooth=False, paint=stone(1.4, 4))
    m.lathe('root', (0, .15, 0), [(1.85, 0), (1.7, 3.0), (1.95, 3.05), (1.95, 3.25), (0, 3.25)], '#efe9dc', sides=20, smooth=False, paint=stone(1.6, 3, .06))
    door(m, (0, .16, 1.8), 0, '#4f7f9a')
    for a in (70, -70, 160):
        q = math.radians(a)
        window(m, (math.sin(q) * 1.74, 2.0, math.cos(q) * 1.74), a, w=.45, h=.6, shutter='#4f7f9a')
    m.lathe('root', (0, 3.4, 0), [(1.72, 0), (1.7, .4), (1.45, 1.0), (.95, 1.5), (.35, 1.78), (0, 1.84)], '#6f9f94', sides=18, paint=lambda p, n, c: rgb('#26343a') if abs(p.x) < .22 and p.z > .1 else tuple(x * (1 + .1 * math.sin(math.atan2(p.x, p.z) * 9)) for x in c))
    m.tube('root', [(0, 4.2, .3), (0, 4.95, 2.1)], [.2, .15], '#c0934a', sides=12)
    m.lathe('root', (0, 4.95, 2.1), [(.17, 0), (.19, .05), (.15, .06), (0, .05)], '#8fc4c8', r3=(67, 0, 0), sides=12)
    for x, z, a in ring(12, 1.86):
        m.tube('root', [(x, 3.4, z), (x, 3.95, z)], .025, IRON, sides=4)
    m.lathe('root', (0, 3.95, 0), [(1.84, -.02), (1.88, 0), (1.84, .02)], IRON, sides=20, cap=False)
    m.tube('root', [(-1.2, 3.4, -1.2), (-1.2, 6.2, -1.2)], .035, IRON, sides=5)
    m.plate('root', [(-.3, 0), (.1, .13), (.1, -.13)], .02, OCHRE, at=(-1.2, 6.1, -1.2))
    return m


def terme():
    """The baths: a low hall behind a row of columns, a dome that leaks steam."""
    m = M('terme')
    w, d = 6.4, 2.6
    m.box('root', (0, -.05, 0), (w + .5, .4, 4.6), STONE2, bevel=.04, paint=stone(1.2, 3))
    blocks(m, (0, .1, -.8), (w, 2.4, d), '#dcc2a0', course=.34, length=.72, seed=7)
    for i in range(6):
        x = -2.85 + i * 1.14
        m.lathe('root', (x, .15, 1.75), [(.24, 0), (.24, .1), (.17, .16), (.15, 1.95), (.24, 2.1), (.26, 2.24)], '#efe3d0', sides=10)
    m.box('root', (0, 2.52, 1.72), (w + .3, .28, .5), '#efe3d0', bevel=.03)
    tiles(m, (0, 0, .4), w, 3.7, 2.62, 1.05, col='#b5603f')
    m.lathe('root', (0, 3.2, -.6), [(1.15, 0), (1.1, .5), (.8, 1.0), (.3, 1.25), (0, 1.3)], '#6f9f94', sides=16)
    m.lathe('root', (0, 4.45, -.6), [(.24, 0), (.2, .3), (.3, .34), (0, .4)], STONE, sides=10)
    door(m, (0, .15, .52), 0, '#a85a4a', w=1.0, h=1.65)
    for x in (-2, 2):
        window(m, (x, 1.35, .52), 0, w=.55, h=.6, shutter=TEAL)
    cols = [rgb('#2f6f73'), rgb('#dba24a'), rgb('#f4ead6'), rgb('#a5412c')]
    sheet(m, (0, .165, 1.4), (5.8, .03, 1.5), '#f4ead6', lambda p, n, c: cols[int(grit(round(p.x * 5), round(p.z * 5)) * 4) % 4] if abs(math.hypot(p.x % 1.6 - .8, p.z - 1.4) - .45) < .13 else c, cell=.14)
    return m


def vasca():
    """Round hot pool, 3.8 m across."""
    m = M('vasca')
    m.lathe('root', (0, -.2, 0), [(1.9, 0), (1.9, .55), (1.82, .62), (1.5, .62), (1.46, .5), (1.46, .3)], STONE, sides=18, smooth=False, paint=stone(1.6, 3), cap=False)
    m.lathe('root', (0, .2, 0), [(1.5, 0), (1.0, .012), (0, .02)], '#6fc4b8', sides=18, paint=lambda p, n, c: mix(rgb('#a8e0d2'), c, min(1, math.hypot(p.x, p.z) / 1.4)))
    for i in range(7):
        x, z, a = ring(7, 1.68)[i]
        m.egg('root', (x, .42, z), (.2, .035, .13), ['#dba24a', '#f4ead6', '#2f6f73'][i % 3], r3=(0, a, 0), seg=7, rings=3, smooth=False)
    m.box('root', (1.55, .55, .5), (.34, .2, .4), CREAM, bevel=.04)
    m.lathe('root', (-1.3, .42, 1.05), [(.17, 0), (.2, .22), (.18, .22), (.15, .05), (0, .05)], PALE, sides=10)
    return m


def cono(m, base, col=RED):
    """Windsock stretched along +x."""
    x, y, z = base
    m.lathe('root', (x + .04, y, z), [(.2, 0), (.19, .3), (.16, .7), (.12, 1.15), (.08, 1.35)], col, r3=(0, 0, -100), sides=9, cap=False, flag=.75, paint=lambda p, n, c: rgb(CREAM) if math.floor((p.x - x) * 3.4) % 2 else c)
    m.lathe('root', (x + .04, y, z), [(.18, .02), (.14, .7), (.07, 1.3)], '#7a2f24', r3=(0, 0, -100), sides=9, cap=False, flag=.75)


def maniche():
    m = M('maniche')
    m.lathe('root', (0, -.05, 0), [(.3, 0), (.24, .2), (0, .24)], STONE2, sides=9, smooth=False)
    m.tube('root', [(0, 0, 0), (0, 3.3, 0)], [.07, .045], CREAM, sides=7, paint=lambda p, n, c: rgb(RED) if math.floor(p.y * 1.6) % 2 else c)
    cono(m, (0, 3.15, 0))
    cono(m, (0, 2.35, 0), '#4f7f9a')
    return m


def anemometro():
    m = M('anemometro')
    for x, z, a in ring(3, .3):
        m.tube('root', [(x, 0, z), (0, .7, 0)], .03, WOOD, sides=5)
    m.tube('root', [(0, .5, 0), (0, 1.75, 0)], .035, IRON, sides=6)
    m.box('root', (0, 1.0, .05), (.26, .2, .1), CREAM, bevel=.02)
    for x, z, a in ring(3, .36):
        m.tube('root', [(0, 1.75, 0), (x, 1.75, z)], .015, IRON, sides=4)
        m.egg('root', (x, 1.75, z), (.1, .1, .1), '#c0934a', seg=9, rings=6)
    return m


def pennone():
    m = M('pennone')
    m.lathe('root', (0, 0, 0), [(.2, 0), (.16, .16), (0, .18)], STONE2, sides=8, smooth=False)
    m.tube('root', [(0, 0, 0), (0, 3.0, 0)], [.045, .03], CREAM, sides=6)
    m.egg('root', (0, 3.04, 0), (.06, .06, .06), OCHRE, seg=7, rings=5)
    ribbon(m, (.03, 2.72, 0), (1.1, 2.62, .1), '#c9573a', w=.42, wave=.1, turns=1.2)
    return m


def peso():
    m = M('peso')
    m.lathe('root', (0, 0, 0), [(.17, 0), (.2, .04), (.2, .24), (.13, .3), (.06, .34)], IRON, sides=8, smooth=False)
    m.lathe('root', (0, .42, 0), [(.07, -.02), (.1, 0), (.07, .02)], '#6d6a68', r3=(90, 0, 0), sides=10, cap=False)
    return m


def elmo():
    m = M('elmo')
    m.lathe('root', (0, 0, 0), [(.32, 0), (.34, .06), (.22, .12)], '#a8743a', sides=14)
    m.egg('root', (0, .33, 0), (.27, .28, .27), '#c0934a', seg=16, rings=10)
    for x, z, a in ((0, .25, 0), (.25, .02, 90), (-.25, .02, -90)):
        m.lathe('root', (x, .35, z), [(.12, 0), (.13, .04), (.09, .05)], '#8a5a2c', r3=(90, a, 0) if not a else (0, 0, -a), sides=12)
        m.egg('root', (x * 1.13, .35, z * 1.13), (.09, .09, .03) if not a else (.03, .09, .09), '#5f8f96', seg=10, rings=6)
    algae(m, .3, .26, 8)
    return m


def scarpone():
    m = M('scarpone')
    m.box('root', (0, .05, .05), (.24, .1, .52), '#6d7276', bevel=.03)
    m.egg('root', (0, .17, .17), (.13, .12, .2), '#7a5538', seg=10, rings=7)
    m.lathe('root', (0, .12, -.08), [(.13, 0), (.13, .3), (.15, .36), (.11, .36), (.1, .2)], '#7a5538', sides=11)
    for z in (.02, .2):
        m.box('root', (0, .24, z), (.27, .04, .05), OCHRE, bevel=.01)
    return m


def scrigno():
    m = M('scrigno')
    m.box('root', (0, .14, 0), (.52, .26, .34), '#4f7f9a', bevel=.03, paint=lambda p, n, c: rgb('#a8653a') if grit(round(p.x * 14), round(p.y * 14), round(p.z * 14)) > .72 else c)
    m.box('root', (0, .3, -.02), (.55, .07, .37), CREAM, bevel=.03, r3=(-5, 0, 0))
    m.box('root', (0, .24, .18), (.09, .11, .03), OCHRE, bevel=.01)
    return m


def g_piuma():
    m = M('g_piuma')
    for x, z, a, c in ((0, 0, 20, '#f7f3ea'), (.2, .1, 100, '#cfd8dc'), (-.14, .16, 240, '#e7dcc8')):
        e = Ellip((x, .05, z), 1, (0, a, 0))
        P = lambda u, v, w: tuple(e.m @ Vector((u, v, w)) + e.c)  # noqa: E731
        m.tube('root', [P(0, 0, -.24), P(0, .05, 0), P(0, .13, .3)], [.008, .008, .003], '#b9a88c', sides=4)
        m.egg('root', P(0, .07, .08), (.06, .012, .21), c, r3=(-20, a, 0), seg=9, rings=5)
    return m


# ------------------------------------------------------------------ events
def e_campanella():
    m = M('e_campanella')
    m.box('root', (0, .75, 0), (.12, 1.5, .12), WOOD, bevel=.02)
    m.box('root', (.18, 1.45, 0), (.5, .09, .09), WOOD, bevel=.02)
    m.lathe('root', (.34, 1.12, 0), [(.15, 0), (.12, .06), (.09, .2), (.03, .26), (0, .27)], '#c0934a', sides=12)
    m.egg('root', (.34, 1.1, 0), (.035, .05, .035), IRON, seg=6, rings=5)
    m.tube('root', [(.34, 1.08, 0), (.34, .7, .02)], .012, RED, sides=4)
    return m


def e_boa():
    """Racing mark; y 0 is the water line."""
    m = M('e_boa')
    m.lathe('root', (0, -.25, 0), [(.2, 0), (.42, .2), (.42, .42), (.12, .8), (.08, 1.0)], '#e8643c', sides=12, paint=lambda p, n, c: rgb(CREAM) if .25 < p.y < .42 else c)
    m.tube('root', [(0, .7, 0), (0, 1.7, 0)], .025, CREAM, sides=5)
    ribbon(m, (0, 1.55, 0), (.75, 1.5, .05), OCHRE, w=.34, wave=.07, turns=1.1)
    return m


def e_banco():
    """What a market boat carries: awning, crates, loaves, fruit. Sits inside the boat model."""
    m = M('e_banco')
    for s in (-1, 1):
        for z in (-.75, .75):
            m.tube('root', [(s * .42, .3, z), (s * .42, 1.75, z)], .03, PALE, sides=5)
    for i in range(6):
        m.box('root', (0, 1.84 + .06 * math.sin(i * 1.05), -.85 + (i + .5) * .285), (1.15, .035, .285), ['#c9573a', CREAM][i % 2], bevel=0, flag=.9)
    for i, (z, c) in enumerate(((-.5, '#c98a4a'), (.05, '#8fae58'), (.58, '#c9573a'))):
        crate(m, (0, .32, z), 0, .46, c)
        for k in range(6):
            m.egg('root', (math.sin(k * 1.05) * .13, .7, z + math.cos(k * 1.05) * .13), (.08, .07, .09), c, seg=6, rings=4)
    return m


def e_palla():
    m = M('e_palla')
    m.egg('root', (0, .34, 0), (.36, .35, .36), '#f4f7f8', seg=12, rings=8, paint=lambda p, n, c: tuple(x * (.93 + .09 * grit(round(p.x * 9), round(p.y * 9), round(p.z * 9))) for x in c))
    return m


def e_pupazzo():
    m = M('e_pupazzo')
    for y, r in ((.42, .5), (1.08, .37), (1.6, .26)):
        m.egg('root', (0, y, 0), (r, r * .95, r), '#f4f7f8', seg=14, rings=9)
    m.lathe('root', (0, 1.64, .22), [(.05, 0), (.03, .16), (0, .26)], '#e08a3a', r3=(90, 0, 0), sides=7)
    for s in (-1, 1):
        m.egg('root', (s * .09, 1.7, .22), (.03, .03, .02), '#26282c', seg=6, rings=5)
        m.tube('root', [(s * .3, 1.15, 0), (s * .62, 1.35, .05), (s * .85, 1.6, .02)], [.03, .025, .015], WOOD, sides=5)
    for y in (.95, 1.12, 1.28):
        m.egg('root', (0, y, .35), (.03, .03, .02), RED, seg=6, rings=5)
    m.lathe('root', (0, 1.36, 0), [(.26, -.04), (.29, .02), (.24, .07)], TEAL, sides=14, cap=False)
    m.lathe('root', (0, 1.78, 0), [(.24, 0), (.25, .05), (.26, .2), (0, .22)], '#254f56', sides=14)
    m.lathe('root', (0, 1.78, 0), [(.255, .03), (.265, .08)], OCHRE, sides=14, cap=False)
    return m


# ------------------------------------------------------------------ gifts
def o_teatrino():
    m = M('o_teatrino')
    for s in (-1, 1):
        m.box('root', (s * .46, .85, 0), (.09, 1.7, .4), PLUM, bevel=.02)
        m.box('root', (s * .3, 1.22, .12), (.22, .74, .05), '#a5322f', bevel=.02, paint=lambda p, n, c: tuple(x * (.8 + .25 * math.sin(p.x * 60)) for x in c))
    m.box('root', (0, .42, .14), (.9, .82, .06), CREAM, bevel=.01, paint=lambda p, n, c: rgb(TEAL) if math.floor(p.x * 6) % 2 else c)
    m.box('root', (0, .85, .16), (1.05, .06, .26), OCHRE, bevel=.015)
    m.box('root', (0, 1.25, -.16), (.9, .85, .04), '#7fa7a0', bevel=0)
    m.plate('root', [(-.58, 0), (-.3, .2), (0, .42), (.3, .2), (.58, 0)], .1, PLUM, at=(0, 1.62, .1))
    m.egg('root', (0, 1.8, .18), (.07, .07, .03), OCHRE, seg=9, rings=6)
    m.egg('root', (0, 1.16, .02), (.08, .1, .08), '#e2b492', seg=9, rings=7)
    m.lathe('root', (0, .88, .02), [(.12, 0), (.05, .2)], RED, sides=9)
    m.lathe('root', (0, 1.22, .02), [(.09, 0), (.03, .1), (0, .14)], TEAL, sides=8)
    return m


def o_sacchetti():
    m = sacchi()
    m.name = 'o_sacchetti'
    return m


def o_casetta():
    m = M('o_casetta')
    m.tube('root', [(0, 0, 0), (0, 1.35, 0)], [.05, .04], WOOD, sides=6)
    m.box('root', (0, 1.52, 0), (.32, .36, .3), '#7fa7a0', bevel=.015)
    for s in (-1, 1):
        m.box('root', (s * .13, 1.78, 0), (.32, .04, .42), RED, r3=(0, 0, -s * 38), bevel=.01)
    m.egg('root', (0, 1.55, .15), (.06, .06, .02), '#26282c', seg=10, rings=5)
    m.tube('root', [(0, 1.42, .14), (0, 1.42, .26)], .014, PALE, sides=5)
    return m


def o_manica():
    m = M('o_manica')
    m.lathe('root', (0, 0, 0), [(.24, 0), (.18, .12), (0, .16)], STONE2, sides=9, smooth=False)
    m.tube('root', [(0, 0, 0), (0, 2.3, 0)], [.05, .035], CREAM, sides=6)
    cono(m, (0, 2.18, 0))
    return m


def o_tinozza():
    m = M('o_tinozza')
    m.lathe('root', (0, 0, 0), [(.58, 0), (.68, .3), (.7, .6), (.64, .6), (.62, .48)], PALE, sides=16, smooth=False, cap=False, paint=lambda p, n, c: tuple(x * (.84 + .26 * grit(round(math.atan2(p.x, p.z) * 3.5))) for x in c))
    for y, r in ((.14, .645), (.46, .705)):
        m.lathe('root', (0, y, 0), [(r, -.03), (r + .012, 0), (r, .03)], IRON, sides=16, cap=False)
    m.lathe('root', (0, .49, 0), [(.64, 0), (0, .012)], '#8fd6c8', sides=16)
    for x, z in ((.2, .1), (-.2, .2), (.05, -.25), (-.1, -.05)):
        m.egg('root', (x, .52, z), (.09, .05, .09), '#ffffff', seg=7, rings=4)
    m.box('root', (0, .62, .25), (1.3, .04, .16), WOOD, bevel=.01)
    return m


from feste import ribbon  # noqa: E402

RING = [mulino, sacchi, baracca, palco, pancaccia, ontano, nido, palafitta, osservatorio, terme, vasca, maniche, anemometro, pennone, peso, elmo, scarpone, scrigno, g_piuma, e_campanella, e_boa, e_banco, e_palla, e_pupazzo]
RING_SAME = {'g_piuma', 'peso', 'elmo', 'scarpone', 'scrigno', 'e_palla', 'e_pupazzo', 'e_boa', 'e_campanella', 'pennone', 'anemometro', 'nido', 'pancaccia', 'e_banco'}
RING_OBJECTS = [o_teatrino, o_sacchetti, o_casetta, o_manica, o_tinozza]
