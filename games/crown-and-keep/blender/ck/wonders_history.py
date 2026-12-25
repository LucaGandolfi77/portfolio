"""Monuments of the peoples in folk_history.py. Same conventions as wonders.py."""
import math
from .geo import PLAIN, TEAM, GLOW, METAL, TEAMDARK, LEAF, SKIN, shade
from .kit import (Kit, T, SWAY, BEAM, BEAM2, PLANK, THATCH, STONE, STONE_D, IRON, STEEL, BRASS, ROPE, DARK, WHITE)
from .rig import rx, ry, rz
from .wonders import GOLD, MARBLE, ring, around, steps


def arch(k, x, z, w, y0, y1, depth, tone, pier=.42, courses=9, axis='x'):
    """Two piers and a round arch; the opening is `w` wide and starts to bend at y1."""
    for s in (1, -1):
        c = (x + s * (w / 2 + pier / 2), (y0 + y1) / 2, z) if axis == 'x' else (x, (y0 + y1) / 2, z + s * (w / 2 + pier / 2))
        k.set(k.tone(tone, .05), PLAIN).box(c, (pier, y1 - y0, depth) if axis == 'x' else (depth, y1 - y0, pier), bevel=.025)
        q = (c[0], y1, c[2])
        k.set(k.tone(tone, .05)).box(q, (pier + .12, .12, depth + .12) if axis == 'x' else (depth + .12, .12, pier + .12))
    n = courses if not k.lod else max(5, courses // 2)
    for i in range(n):
        a = math.pi * (i + .5) / n
        r = w / 2 + .14
        size = (.28, math.pi * (r + .12) / n * .97, depth)
        if axis == 'x':
            k.set(k.tone(tone, .09)).box((x + math.cos(a) * r, y1 + math.sin(a) * r, z), size, rot=rz(math.degrees(a)))
        else:
            k.set(k.tone(tone, .09)).box((x, y1 + math.sin(a) * r, z + math.cos(a) * r), (depth, math.pi * (r + .12) / n * .97, .28), rot=rx(-math.degrees(a)))


def rome(lod):
    """A stretch of aqueduct on two storeys, with the water already in it."""
    k = Kit(lod, 301)
    sand = 0xd8c49c
    k.base(5.5, 2.6, .24, tone=sand)
    for i, x in enumerate((-1.62, 0, 1.62)):
        k.part_(.10 + .06 * i)
        arch(k, x, 0, 1.14, .2, 1.45, 1.05, sand, pier=.48)
    k.part_(.34).set(k.tone(sand, .04), PLAIN).box((0, 2.30, 0), (5.25, .24, 1.25), bevel=.03)
    for x in (-2.35, -.81, .81, 2.35):
        k.set(k.tone(sand, .05)).box((x, 2.05, 0), (.38, .34, 1.02))
    for i in range(6 if not lod else 3):
        q = 6 if not lod else 3
        w = 4.86 / q
        k.part_(.42 + .03 * i)
        arch(k, -2.43 + w * (i + .5), 0, w - .30, 2.42, 2.95, .78, sand, pier=.30, courses=7)
    top = 2.95 + (.51 if not lod else .81)
    k.part_(.64).set(k.tone(sand, .04), PLAIN).box((0, top + .10, 0), (5.35, .20, .98), bevel=.02)
    for s in (1, -1):
        k.part_(.70).set(k.tone(sand, .06)).box((0, top + .34, s * .38), (5.25, .30, .20), bevel=.02)
    k.part_(.76).set(0x56b4cf, GLOW).box((0, top + .33, 0), (5.2, .06, .56))
    # the overflow and its basin
    k.part_(.82).set(0x8fd8e6, GLOW).box((-2.72, top - 1.0, 0), (.10, 2.7, .36), taper=(1, .8)), k.box((-2.66, top + .34, 0), (.22, .07, .40))
    k.part_(.78).set(MARBLE, PLAIN), ring(k, [(0, .70), (.55, .74), (.58, .62), (.36, .58)], n=12, x=-2.35, z=.0, cap1=False)
    k.set(0x56b4cf, GLOW), ring(k, [(.42, .62), (.44, .62)], n=12, x=-2.35)
    for i, x in enumerate((-.81, .81)):
        k.banner(x, 1.98, .56, .42, 1.15, birth=.90 + .02 * i)
    # the standard, and the milestone they keep misreading
    k.part_(.88).set(WHITE, TEAMDARK).tube((2.25, 0, 1.75), (2.25, 2.6, 1.75), .05, .045, n=6), k.set(GOLD, METAL).box((2.25, 2.62, 1.75), (.46, .08, .08))
    for j, y in enumerate((2.05, 1.62)):
        k.loft([dict(c=(2.25, y, 1.79), r=.17, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(2.25, y, 1.86), r=.13, u=(1, 0, 0), v=(0, 1, 0))], n=10)
    k.ball((2.25, 2.86, 1.75), (.13, .17, .10), n=7, m=4)
    for s in (1, -1):
        k.loft([dict(c=(2.25 + s * .08, 2.86, 1.75), r=(.05, .10), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(2.25 + s * .30, 3.02, 1.72), r=(.03, .13), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(2.25 + s * .46, 2.92, 1.70), r=(.008, .05), u=(0, 0, 1), v=(0, 1, 0))], n=5)
    k.part_(.93).set(k.tone(STONE), PLAIN), ring(k, [(0, .26), (.10, .22), (1.05, .19), (1.10, .10)], n=9, x=-1.3, z=1.85), k.set(DARK).box((-1.3, .78, 2.05), (.20, .04, .02)), k.box((-1.3, .66, 2.05), (.14, .04, .02))
    return k


def vikings(lod):
    """A longship on trestles, a hundred leagues from any sea."""
    k = Kit(lod, 302)
    k.part_(0).set(0x8c8a62, PLAIN), ring(k, [(0, 2.8), (.08, 2.75)], n=18)
    for i, x in enumerate((-1.55, -.5, .55, 1.6)):
        k.part_(.05 + .03 * i).set(k.tone(BEAM2), PLAIN)
        for s in (1, -1):
            k.tube((x, 0, s * 1.0), (x, .95, s * .35), .08, .07, n=5)
        k.box((x, .72, 0), (.14, .14, 1.5))
    # hull: sections from stern to bow
    n, sect = (18, 11, 7)[lod], (9, 7, 5)[lod]
    hull = lambda t: (math.sin(math.pi * min(1, max(0, t))) ** .62)
    rows = []
    for i in range(n + 1):
        t = i / n
        x = -2.55 + 5.1 * t
        w = .98 * hull(.02 + .96 * t)
        lift = abs(2 * t - 1) ** 3.2 * 1.05
        rows.append([(x, .92 + lift * .8 + (1 - math.cos(a)) * (.62 + lift * .35), math.sin(a) * w) for a in (math.radians(-88 + 176 * j / (sect - 1)) for j in range(sect))])
    for j in range(sect - 1):
        k.part_(.18 + .035 * abs(j - (sect - 2) / 2) * 1.2)
        for off, flip in ((0, False), (-.05, True)):
            a = [k.vert((x, y + off * -1.2, z * (1 + off)), color=k.tone(0x8a5a34, .02) if False else shade(0x8a5a34, 1.08 if j % 2 else .92)) for x, y, z in (r[j] for r in rows)]
            b = [k.vert((x, y + off * -1.2, z * (1 + off)), color=shade(0x8a5a34, 1.08 if j % 2 else .92)) for x, y, z in (r[j + 1] for r in rows)]
            for i in range(n):
                f = (a[i], a[i + 1], b[i + 1], b[i])
                k.face(*(reversed(f) if flip else f))
    k.part_(.42).set(k.tone(PLANK), PLAIN).box((0, 1.28, 0), (3.5, .06, 1.30))
    for s in (1, -1):        # gunwale and shields
        for i in range(n):
            (x0, y0, z0), (x1, y1, z1) = rows[i][-1 if s > 0 else 0], rows[i + 1][-1 if s > 0 else 0]
            k.set(0x6b4424, PLAIN).tube((x0, y0, z0), (x1, y1, z1), .055, .055, n=5, caps=False)
        for i in range(7 if not lod else 5):
            q = 7 if not lod else 5
            x = -1.5 + 3.0 * i / (q - 1)
            z = s * (.98 * hull(.02 + .96 * (x + 2.55) / 5.1) + .07)
            k.part_(.52 + .02 * i).set(WHITE if i % 2 else 0xe8d9b0, TEAM if i % 2 else PLAIN)
            k.loft([dict(c=(x, 1.52, z), r=.28, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(x, 1.52, z + s * .06), r=.25, u=(1, 0, 0), v=(0, 1, 0))], n=11)
            k.set(BRASS, METAL).ball((x, 1.52, z + s * .08), (.08, .08, .05), n=7, m=3)
    # dragon at the prow, curl at the stern
    def neck(pts, tone):
        for (x0, y0, r0), (x1, y1, r1) in zip(pts[:-1], pts[1:]):
            k.set(tone, PLAIN).tube((x0, y0, 0), (x1, y1, 0), r0, r1, n=7)
    k.part_(.70), neck([(2.42, 2.25, .15), (2.72, 2.85, .13), (2.72, 3.40, .12), (2.50, 3.75, .13)], 0x7a4c2a)
    k.set(0x7a4c2a).loft([dict(c=(2.42, 3.80, 0), r=(.16, .15), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(2.75, 3.86, 0), r=(.17, .16), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(3.15, 3.76, 0), r=(.08, .09), u=(0, 1, 0), v=(0, 0, 1))], n=7)
    k.box((2.95, 3.58, 0), (.40, .06, .14), rot=rz(-16))
    k.set(0xf4ecd4)
    for i in range(3):
        for s in (1, -1):
            k.tube((2.88 + .1 * i, 3.72, s * .06), (2.90 + .1 * i, 3.62, s * .06), .022, .003, n=4)
    k.set(0xe0483a, GLOW).ball((2.78, 3.93, .13), .045, n=6, m=3), k.ball((2.78, 3.93, -.13), .045, n=6, m=3)
    k.set(GOLD, METAL)
    for i, (x, y) in enumerate(((2.38, 3.92), (2.45, 3.45), (2.52, 3.10), (2.50, 2.75))):
        k.tube((x, y, 0), (x - .22, y + .18, 0), .07, .005, n=5)
    k.part_(.72), neck([(-2.42, 2.25, .15), (-2.75, 2.85, .12), (-2.72, 3.35, .10), (-2.42, 3.52, .08), (-2.25, 3.30, .06), (-2.38, 3.15, .03)], 0x7a4c2a)
    # mast and sail
    k.part_(.76).set(BEAM2, PLAIN).tube((0, 1.2, 0), (0, 5.05, 0), .10, .07, n=7), k.set(BEAM).tube((0, 4.65, -1.45), (0, 4.65, 1.45), .06, .06, n=6)
    m = 8 if not lod else 5
    k.part_(.84)
    for i in range(m):
        z0, z1 = -1.4 + 2.8 * i / m, -1.4 + 2.8 * (i + 1) / m
        k.set(WHITE if i % 2 else 0xf3ead2, TEAM if i % 2 else PLAIN)
        cols = [[(.08 + math.sin(math.pi * v) * .48 * math.cos(z / 1.4 * 1.1), 4.60 - 2.25 * v, z * (1 - .10 * v)) for z in (z0, z1)] for v in (0, .25, .5, .75, 1)]
        for (a, b), (c, d) in zip(cols[:-1], cols[1:]):
            k.quad(a, b, d, c, two=True)
    k.part_(.90).set(ROPE, PLAIN)
    for a, b in (((0, 4.9, 0), (2.35, 2.35, 0)), ((0, 4.9, 0), (-2.35, 2.35, 0)), ((.08, 2.36, 1.25), (-1.0, 1.7, .85)), ((.08, 2.36, -1.25), (-1.0, 1.7, -.85))):
        k.tube(a, b, .018, .018, n=3)
    k.flag(0, 0, 5.05, .75, size=(.8, .36))
    k.barrel(-1.75, 1.85), k.barrel(-2.15, 1.55), k.crate(1.9, 1.8)
    k.part_(.95).set(BEAM2, PLAIN).tube((1.0, 0, 2.25), (1.0, 1.05, 2.25), .05, .04, n=5), k.set(PLANK).box((1.05, 1.0, 2.29), (.95, .28, .05)), k.set(0x3a5f8a).box((.95, 1.0, 2.32), (.55, .05, .02)), k.box((1.28, 1.0, 2.32), (.14, .14, .02), rot=rz(45))      # «to the sea»
    return k


def bones(k, x, y, z, s=1.0, turn=0.0, up=1, tone=0xe9e2cc):
    """A dancing skeleton, arms raised."""
    k.at(T(x, y, z, ry(turn)))
    k.set(tone, PLAIN)
    q = lambda *p: tuple(v * s for v in p)
    k.tube(q(.10, 0, .02), q(.16, .30, .06), .035 * s, .030 * s, n=5), k.tube(q(.16, .30, .06), q(.07, .60, 0), .034 * s, .036 * s, n=5)
    k.tube(q(-.22, .20, .10), q(-.16, .42, .16), .032 * s, .030 * s, n=5), k.tube(q(-.16, .42, .16), q(-.07, .60, 0), .034 * s, .036 * s, n=5)
    k.ball(q(0, .63, 0), q(.13, .07, .08), n=7, m=3), k.tube(q(0, .62, 0), q(0, 1.12, 0), .032 * s, .030 * s, n=5)
    for i in range(3 if not k.lod else 2):
        k.loft([dict(c=q(0, .80 + .10 * i, .0), r=q(.115 + .018 * i, .085 + .010 * i)), dict(c=q(0, .84 + .10 * i, .0), r=q(.118 + .018 * i, .088 + .010 * i))], n=8)
    for sd in (1, -1):
        k.tube(q(sd * .15, 1.08, 0), q(sd * .36, 1.02 + .16 * up, .05), .030 * s, .026 * s, n=5), k.tube(q(sd * .36, 1.02 + .16 * up, .05), q(sd * .42, 1.12 + .42 * up, .08), .026 * s, .022 * s, n=5)
    k.tube(q(-.16, 1.08, 0), q(.16, 1.08, 0), .028 * s, .028 * s, n=5)
    k.ball(q(0, 1.30, .02), q(.125, .135, .135), n=9, m=5), k.box(q(0, 1.18, .07), q(.13, .08, .10))
    k.set(DARK, PLAIN)
    for sd in (1, -1):
        k.ball(q(sd * .050, 1.31, .125), q(.036, .040, .026), n=6, m=3)
    k.at()


def danse(lod):
    """The midnight bell, and those who dance around it."""
    k = Kit(lod, 303)
    dusk = 0x807c8e
    y = steps(k, dusk, 3, 2.75)
    for s in (1, -1):
        x = s * 1.15
        k.part_(.14).set(k.tone(dusk, .04), PLAIN).box((x, y + 1.35, 0), (.62, 2.7, .80), taper=(.86, .9), bevel=.04)
        k.part_(.22).set(k.tone(dusk, .05)).box((x, y + .16, 0), (.86, .32, 1.04), bevel=.04), k.box((x, y + 2.72, 0), (.72, .16, .90), bevel=.03)
        k.part_(.52).set(k.tone(0x5d5870), PLAIN).loft([dict(c=(x, y + 2.80, 0), r=.40), dict(c=(x, y + 4.05, 0), r=.03)], n=4)
        k.set(GOLD, METAL).ball((x, y + 4.10, 0), .07, n=6, m=3)
        k.banner(x, y + 2.35, .42, .42, 1.25, birth=.92)
        k.part_(.60).set(0xffb347, GLOW).ball((s * 2.05, y + .34, 1.05), (.12, .17, .12), n=6, m=3), k.set(IRON, METAL), ring(k, [(y - .17, .16), (y + .14, .07), (y + .20, .17), (y + .24, .18)], n=7, x=s * 2.05, z=1.05)
    k.part_(.30)       # pointed arch
    q = 8 if not lod else 5
    for s in (1, -1):
        for i in range(q):
            a = math.radians(62 * (i + .5) / q)
            r = 1.72
            k.set(k.tone(dusk, .08), PLAIN).box((s * (-.86 + math.cos(a) * r), y + 2.72 + math.sin(a) * r, 0), (.30, math.radians(62) * 1.85 / q, .72), rot=rz(s * math.degrees(a)))
    k.part_(.46).set(MARBLE, PLAIN).ball((0, y + 4.42, .0), (.21, .24, .22), n=10, m=6), k.box((0, y + 4.22, .10), (.22, .14, .18))       # keystone skull
    k.set(DARK)
    for s in (1, -1):
        k.ball((s * .085, y + 4.45, .185), (.06, .07, .05), n=7, m=3)
    k.part_(.56).set(BEAM, PLAIN).box((0, y + 2.95, 0), (1.95, .22, .26))
    k.part_(.64).set(0xb08a3e, METAL)
    ring(k, [(y + 2.86, .10), (y + 2.80, .32), (y + 2.55, .46), (y + 2.05, .56), (y + 1.72, .78), (y + 1.62, .82), (y + 1.62, .70), (y + 1.9, .46)], n=16, cap1=False)
    k.set(WHITE, TEAM), ring(k, [(y + 2.10, .562), (y + 2.32, .52)], n=16, cap0=False, cap1=False)
    k.part_(.68).set(IRON, METAL).tube((0, y + 2.5, 0), (0, y + 1.55, 0), .05, .06, n=6), k.ball((0, y + 1.48, 0), .16, n=8, m=4)
    k.set(ROPE, PLAIN).tube((.0, y + 1.40, 0), (.22, y + .30, .30), .025, .025, n=4)
    for i, (x, z, turn, up) in enumerate(((-.95, 1.55, -25, 1), (.0, 1.85, 5, 1), (.95, 1.55, 30, 1), (-1.75, .75, -60, .4), (1.75, .75, 60, .4))):
        if lod and i > 2:
            break
        k.part_(.74 + .04 * i), bones(k, x, y - (.17 if abs(x) < 1.2 else .17), z, .92, turn, up)
    k.set(GOLD, METAL), ring(k, [(y - .17 + 1.29, .12), (y - .17 + 1.42, .14)], n=8, z=1.86)       # the king leads
    k.flag(-2.5, -1.2, 0, 3.2), k.flag(2.5, -1.2, 0, 3.2)
    return k


def automata(lod):
    """The elephant clock: beast, howdah, dragons and a bird on the dome."""
    k = Kit(lod, 304)
    grey, red = 0x9a96a0, 0xb9443a
    y = steps(k, 0xd8c8a4, 2, 2.75)
    E = lambda x, h, z: (x, y + h, z)
    k.part_(.14).set(grey, PLAIN)
    for i, (x, z) in enumerate(((.52, .92), (-.52, .92), (.52, -.92), (-.52, -.92))):
        k.part_(.12 + .02 * i).set(k.tone(grey, .04), PLAIN)
        ring(k, [(y, .34), (y + .12, .33), (y + .20, .28), (y + 1.15, .33)], n=10, x=x, z=z)
        k.set(0xf0e6cc)
        for a in (-35, 0, 35):
            k.ball((x + math.sin(math.radians(a)) * .30, y + .07, z + math.cos(math.radians(a)) * .30), (.08, .07, .05), n=5, m=2)
    k.part_(.24).set(grey, PLAIN)
    k.loft([dict(c=E(0, 1.42, -1.55), r=(.32, .36), v=(0, 1, 0)), dict(c=E(0, 1.50, -1.20), r=(.78, .72), v=(0, 1, 0)), dict(c=E(0, 1.52, -.2), r=(.95, .86), v=(0, 1, 0)), dict(c=E(0, 1.56, .8), r=(.84, .78), v=(0, 1, 0)), dict(c=E(0, 1.62, 1.25), r=(.50, .52), v=(0, 1, 0))], n=14)
    k.part_(.34).set(grey, PLAIN).ball(E(0, 1.95, 1.62), (.56, .60, .56), n=12, m=7)
    trunk = [(0, 1.75, 2.05, .24), (0, 1.25, 2.30, .19), (0, .70, 2.32, .15), (0, .42, 2.50, .12), (0, .55, 2.72, .09)]
    for a, b in zip(trunk[:-1], trunk[1:]):
        k.tube(E(*a[:3]), E(*b[:3]), a[3], b[3], n=8)
    for s in (1, -1):
        k.part_(.38).set(shade(grey, .93), PLAIN)
        k.loft([dict(c=E(s * .50, 2.05, 1.45), r=(.08, .34), u=(0, 0, 1), v=(0, 1, 0)), dict(c=E(s * .86, 1.95, 1.25), r=(.09, .56), u=(0, 0, 1), v=(0, 1, 0)), dict(c=E(s * 1.16, 1.85, 1.08), r=(.04, .36), u=(0, 0, 1), v=(0, 1, 0))], n=9)
        k.set(0xf6eeda).tube(E(s * .27, 1.55, 2.02), E(s * .36, 1.25, 2.45), .085, .06, n=6), k.tube(E(s * .36, 1.25, 2.45), E(s * .33, 1.36, 2.78), .06, .01, n=6)
        k.set(DARK).ball(E(s * .40, 2.10, 2.00), (.05, .06, .05), n=6, m=3)
    k.set(grey).tube(E(0, 1.55, -1.85), E(0, .80, -2.05), .06, .03, n=5)
    # caparison
    k.part_(.44).set(WHITE, TEAM)
    k.loft([dict(c=E(0, 1.55, -.85), r=(1.00, .92), v=(0, 1, 0)), dict(c=E(0, 1.55, .55), r=(1.00, .92), v=(0, 1, 0))], n=16, cap0=False, cap1=False)
    k.set(GOLD, METAL)
    for z in (-.86, .56):
        k.loft([dict(c=E(0, 1.55, z - .05), r=(1.02, .94), v=(0, 1, 0)), dict(c=E(0, 1.55, z + .05), r=(1.02, .94), v=(0, 1, 0))], n=16, cap0=False, cap1=False)
    k.set(red, PLAIN).ball(E(0, 2.42, 1.60), (.38, .16, .34), n=9, m=4)
    # howdah with four columns and a dial
    k.part_(.50).set(red, PLAIN).box(E(0, 2.52, -.20), (1.55, .30, 1.45), bevel=.04), k.set(GOLD, METAL).box(E(0, 2.68, -.20), (1.66, .07, 1.56))
    for i, (x, z) in enumerate(((.66, .42), (-.66, .42), (.66, -.82), (-.66, -.82))):
        k.part_(.54 + .02 * i).set(red, PLAIN).tube(E(x, 2.70, z), E(x, 4.15, z), .075, .065, n=7), k.set(GOLD, METAL).ball(E(x, 3.42, z), .11, n=7, m=3)
    k.part_(.62).set(0x2f6f8f, PLAIN).box(E(0, 4.22, -.20), (1.75, .16, 1.65), bevel=.03), k.set(GOLD, METAL).box(E(0, 4.32, -.20), (1.60, .06, 1.50))
    k.part_(.66).set(WHITE, TEAMDARK), ring(k, [(y + 4.34, .66), (y + 4.62, .72), (y + 4.92, .52), (y + 5.12, .20), (y + 5.18, .05)], n=14, z=-.20)
    k.part_(.70).set(GOLD, METAL).tube(E(0, 5.14, -.20), E(0, 5.36, -.20), .04, .03, n=5)
    k.set(0x3a9c74, PLAIN).ball(E(0, 5.48, -.16), (.11, .12, .20), n=8, m=4), k.ball(E(0, 5.62, .02), .09, n=7, m=4), k.set(GOLD, METAL).tube(E(0, 5.62, .09), E(0, 5.60, .19), .03, .004, n=4), k.set(0x3a9c74, PLAIN).box(E(0, 5.52, -.42), (.10, .03, .30), rot=rx(18))
    k.part_(.74).set(0xf6eeda, PLAIN).loft([dict(c=E(0, 3.70, .42), r=.46, u=(1, 0, 0), v=(0, 1, 0)), dict(c=E(0, 3.70, .50), r=.46, u=(1, 0, 0), v=(0, 1, 0))], n=16)
    k.set(GOLD, METAL)
    for i in range(12 if not lod else 6):
        a = 2 * math.pi * i / (12 if not lod else 6)
        k.ball(E(math.cos(a) * .37, 3.70 + math.sin(a) * .37, .515), (.036, .036, .02), n=5, m=2)
    k.set(DARK, PLAIN).box(E(.05, 3.80, .52), (.04, .28, .02), rot=rz(-24)), k.box(E(-.08, 3.72, .52), (.04, .20, .02), rot=rz(74))
    for s in (1, -1):       # the two dragons that catch the ball
        k.part_(.80).set(0x2f8f6a, PLAIN)
        pts = [(s * .30, 2.90, -.20, .07), (s * .95, 3.05, -.10, .10), (s * 1.28, 3.45, .05, .10), (s * 1.20, 3.82, .22, .09), (s * .98, 3.80, .42, .10)]
        for a, b in zip(pts[:-1], pts[1:]):
            k.tube(E(*a[:3]), E(*b[:3]), a[3], b[3], n=7)
        k.ball(E(s * .92, 3.76, .54), (.12, .10, .17), n=7, m=4), k.set(GOLD, METAL).ball(E(s * .90, 3.66, .72), .075, n=7, m=4)
    # the mahout and the scribe
    for i, (z, h, tone) in enumerate(((1.42, 2.50, 0xe8d6b0), (-.30, 2.72, 0xd9b45a))):
        k.part_(.86 + .02 * i).set(tone, PLAIN), ring(k, [(y + h, .26), (y + h + .25, .22), (y + h + .50, .13)], n=8, z=z)
        k.set(0xb67a4e).ball(E(0, h + .62, z), .12, n=8, m=4), k.set(0xfaf6ea).ball(E(0, h + .73, z), (.16, .09, .16), n=8, m=4)
        k.set(tone).tube(E(.18, h + .42, z), E(.30, h + .52, z + .22), .05, .04, n=5)
    k.flag(-2.4, -1.5, 0, 3.6), k.flag(2.4, -1.5, 0, 3.6)
    return k


def parma(lod):
    """An eight-sided baptistery in pink marble, loggias one above the other."""
    k = Kit(lod, 305)
    pink, pale = 0xe3a897, 0xf0dcc8
    y = steps(k, 0xdcccb8, 2, 2.8, sides=8)
    R = 2.02                                                # to the corners
    ap = R * math.cos(math.pi / 8)
    side = 2 * R * math.sin(math.pi / 8)

    # seg() would round the octagon off at a distance: draw the prisms by hand
    def octagon(y0, y1, r0, r1, tone, mat=PLAIN):
        k.set(tone, mat)
        a = [k.vert((math.cos(math.radians(22.5 + 45 * i)) * r0, y0, math.sin(math.radians(22.5 + 45 * i)) * r0)) for i in range(8)]
        b = [k.vert((math.cos(math.radians(22.5 + 45 * i)) * r1, y1, math.sin(math.radians(22.5 + 45 * i)) * r1)) for i in range(8)]
        for i in range(8):
            j = (i + 1) % 8
            k.face(a[i], b[i], b[j], a[j])
        k.face(*reversed(b)), k.face(*a)
    k.part_(.10), octagon(y, y + 1.55, R, R, pink)
    for i in range(3 if not lod else 1):       # white bands
        k.part_(.16 + .02 * i), octagon(y + .30 + .42 * i, y + .38 + .42 * i, R + .02, R + .02, pale)
    levels = [(1.55, .72), (2.35, .72), (3.15, .72)]
    for j, (h, tall) in enumerate(levels):
        k.part_(.24 + .12 * j), octagon(y + h, y + h + .10, R + .10, R + .10, pale), octagon(y + h + .10, y + h + .10 + tall, R - .26, R - .26, shade(pink, .62))
        k.part_(.28 + .12 * j)
        cols = 4 if not lod else 3
        for f in range(8):
            a = math.radians(45 * f)
            nx, nz = math.sin(a), math.cos(a)
            tx, tz = math.cos(a), -math.sin(a)
            for c in range(cols + 1):
                q = -side / 2 + side * c / cols
                if c == cols:
                    continue
                x, z = nx * (ap - .02) + tx * q, nz * (ap - .02) + tz * q
                k.set(pale if (c + j) % 2 else pink, PLAIN).tube((x, y + h + .10, z), (x, y + h + .10 + tall, z), .058 if c else .10, .052 if c else .10, n=6, caps=False)
    k.part_(.60), octagon(y + 3.97, y + 4.12, R + .12, R + .12, pale), octagon(y + 4.12, y + 4.50, R - .04, R - .04, pink)
    k.part_(.64)          # blind arches under the roof
    if not lod:
        for f in range(8):
            a = math.radians(45 * f)
            for c in range(5):
                q = -side / 2 + side * (c + .5) / 5
                k.set(pale, PLAIN).box((math.sin(a) * (ap - .03) + math.cos(a) * q, y + 4.30, math.cos(a) * (ap - .03) - math.sin(a) * q), (.13, .24, .06), rot=ry(math.degrees(a)))
    k.part_(.70), octagon(y + 4.50, y + 4.62, R + .10, R + .10, pale), octagon(y + 4.62, y + 4.95, R - .10, .18, 0xa9786a)
    for i in range(8):          # little turrets at the corners
        a = math.radians(22.5 + 45 * i)
        x, z = math.cos(a) * (R - .06), math.sin(a) * (R - .06)
        k.part_(.74 + .01 * i).set(k.tone(pale, .03), PLAIN), ring(k, [(y + 4.60, .15), (y + 5.05, .14), (y + 5.08, .19), (y + 5.42, .02)], n=6, x=x, z=z)
    k.part_(.84).set(GOLD, METAL).tube((0, y + 4.92, 0), (0, y + 5.55, 0), .05, .012, n=5), k.ball((0, y + 5.15, 0), .10, n=7, m=4)
    for f, birth in ((0, .80), (2, .82), (6, .82)):        # three portals
        a = 45 * f
        k.at(T(0, y, 0, ry(a)))
        k.part_(birth).set(pale, PLAIN).box((0, .62, ap + .02), (1.15, 1.24, .16)), k.set(shade(pink, .8)).box((0, .56, ap + .08), (.90, 1.12, .12))
        k.set(0x6b4028).box((0, .48, ap + .13), (.62, .96, .08)), k.set(BRASS, METAL).ball((.10, .46, ap + .19), .035, n=5, m=3)
        k.set(pale, PLAIN).loft([dict(c=(0, 1.16, ap + .02), r=.56, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.16, ap + .12), r=.56, u=(1, 0, 0), v=(0, 1, 0))], n=14)
        k.set(WHITE, TEAMDARK).loft([dict(c=(0, 1.16, ap + .10), r=.38, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.16, ap + .16), r=.38, u=(1, 0, 0), v=(0, 1, 0))], n=12)
        k.at()
    for s in (1, -1):
        k.at(T(0, 0, 0, ry(s * 45))), k.banner(0, y + 1.40, ap + .02, .46, 1.10, birth=.92), k.at()
    # what the town is really proud of
    k.part_(.94).set(0xe2b85a, PLAIN)
    for i, (x, z, h) in enumerate(((2.35, 1.95, 0), (2.35, 1.95, .26), (2.0, 2.30, 0))):
        k.set(k.tone(0xe2b85a, .05)), ring(k, [(h, .26), (h + .04, .29), (h + .20, .29), (h + .24, .26)], n=12, x=x, z=z)
    k.part_(.96).set(BEAM2, PLAIN)
    for x in (-2.75, -1.75):
        k.tube((x, 0, 2.15), (x, 1.35, 2.15), .05, .045, n=5)
    k.tube((-2.85, 1.32, 2.15), (-1.65, 1.32, 2.15), .045, .045, n=5)
    for x in (-2.50, -2.22, -1.95):
        k.set(k.tone(0x9a5140, .06), PLAIN).loft([dict(c=(x, 1.26, 2.15), r=.03), dict(c=(x, 1.02, 2.15), r=(.07, .08)), dict(c=(x, .78, 2.15), r=(.12, .13)), dict(c=(x, .60, 2.15), r=(.07, .08))], n=7)
    return k


def umarells(lod):
    """A hole, a crane, a fence, and the people who know better."""
    k = Kit(lod, 306)
    earth = 0x8a6a48
    k.part_(0).set(0xb09a72, PLAIN), ring(k, [(0, 2.85), (.10, 2.80)], n=18)
    k.part_(.08).set(shade(earth, .62), PLAIN), ring(k, [(.105, 1.20), (.115, 1.20)], n=14, x=-.35, z=.15)
    for i, x, z, _a in around(12 if not lod else 7, 1.28, x=-.35, z=.15):
        k.part_(.10 + .01 * i).set(k.tone(earth, .10), PLAIN).ball((x, .14, z), (.36, .18, .30), n=6, m=3)
    k.part_(.20).set(k.tone(earth), PLAIN)
    k.loft([dict(c=(1.75, .05, -1.55), r=(.95, .75)), dict(c=(1.72, .55, -1.52), r=(.52, .42)), dict(c=(1.70, .88, -1.50), r=(.10, .08))], n=10)
    k.set(PLANK).tube((1.15, .35, -.98), (1.55, 1.25, -1.35), .03, .03, n=5), k.set(STEEL, METAL).box((1.10, .22, -.95), (.20, .30, .04), rot=rx(-20))
    # wall that has been «almost finished» for years
    k.part_(.28)
    for row in range(5 if not lod else 3):
        h = .26 if not lod else .44
        for c in range(5 - row // 2):
            k.set(k.tone(0xb8573e, .10), PLAIN).box((-2.05 + .52 * c + (.13 if row % 2 else -.05), .24 + h * row, -1.75), (.49, h * .92, .34), bevel=.02)
    for x in (-2.35, .25):
        k.part_(.34).set(k.tone(BEAM2), PLAIN).tube((x, 0, -1.35), (x, 2.45, -1.35), .05, .05, n=5), k.tube((x, 0, -2.15), (x, 2.45, -2.15), .05, .05, n=5), k.set(PLANK).box((x, 1.62, -1.75), (.10, .08, .95))
    k.part_(.38).set(k.tone(PLANK), PLAIN).box((-1.05, 1.70, -1.50), (2.75, .07, .34)), k.box((-1.05, 1.70, -1.98), (2.75, .07, .34)), k.set(ROPE).tube((-2.35, 2.35, -1.35), (.25, 2.35, -1.35), .02, .02, n=3)
    # treadwheel crane
    k.part_(.44).set(k.tone(BEAM), PLAIN).box((1.35, .22, .55), (1.3, .20, 1.3))
    k.part_(.48).set(0xe9b53a, PLAIN).box((1.35, 2.35, .55), (.30, 4.2, .30), taper=(.8, .8))
    for i in range(6 if not lod else 3):
        q = 6 if not lod else 3
        k.set(DARK).box((1.35, .75 + 3.1 * i / q, .55), (.33 - .012 * i, .16, .33 - .012 * i))
    k.part_(.56).set(0xe9b53a, PLAIN).tube((2.55, 4.15, 1.0), (-1.05, 5.15, -.18), .12, .08, n=5), k.set(STONE_D).box((2.45, 4.02, .97), (.50, .50, .50), bevel=.04)
    k.part_(.60).set(ROPE, PLAIN).tube((1.35, 4.95, .55), (-1.0, 5.15, -.16), .02, .02, n=3), k.tube((1.35, 4.95, .55), (2.45, 4.25, .97), .02, .02, n=3), k.set(0xe9b53a).tube((1.35, 4.35, .55), (1.35, 5.0, .55), .08, .05, n=5)
    k.part_(.64).set(ROPE, PLAIN).tube((-.95, 5.10, -.14), (-.95, 2.35, -.14), .022, .022, n=3), k.set(IRON, METAL).ball((-.95, 2.30, -.14), .09, n=6, m=3)
    k.part_(.68).set(k.tone(MARBLE), PLAIN).box((-.95, 1.72, -.14), (.85, .60, .55), bevel=.03), k.set(WHITE, TEAM).box((-.95, 1.72, -.14), (.16, .63, .58)), k.set(ROPE).tube((-.95, 2.26, -.14), (-1.30, 2.02, -.14), .02, .02, n=3), k.tube((-.95, 2.26, -.14), (-.60, 2.02, -.14), .02, .02, n=3)
    k.part_(.72).set(k.tone(PLANK), PLAIN)
    k.loft([dict(c=(1.35, 1.25, 1.02), r=.78, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(1.35, 1.25, 1.36), r=.78, u=(1, 0, 0), v=(0, 1, 0))], n=16, cap0=False, cap1=False)
    k.set(BEAM2)
    for i in range(4 if not lod else 2):
        k.box((1.35, 1.25, 1.19), (1.50, .08, .10), rot=rz(180 / (4 if not lod else 2) * i))
    # striped fence at the front
    n = 5
    for i in range(n):
        x = -2.1 + .98 * i
        z = 2.35 - .10 * (i - 2) ** 2
        k.part_(.78 + .015 * i).set(BEAM2, PLAIN).box((x, .42, z), (.09, .84, .09))
        if i < n - 1:
            z1 = 2.35 - .10 * (i - 1) ** 2
            turn = -math.degrees(math.atan2(z1 - z, .98))
            for s in range(4 if not lod else 2):
                w = .98 / (4 if not lod else 2)
                u = (s + .5) / (4 if not lod else 2)
                k.set(0xd23b30 if s % 2 else 0xfaf6ea, PLAIN).box((x + .98 * u, .70, z + (z1 - z) * u), (w, .17, .05), rot=ry(turn))
        if i % 2 == 0:
            k.set(0xffb52e, GLOW).ball((x, .92, z), .085, n=7, m=4)
    # the committee: hands behind the back
    for i, (x, z, coat) in enumerate(((-1.62, 2.62, 0x7a6a52), (-.62, 2.82, 0x5d6b74), (.42, 2.80, 0x8a7a62))):
        k.part_(.88 + .025 * i).at(T(x, 0, z, ry(180 + (i - 1) * 14)))
        k.set(0x4a4540, PLAIN).box((.09, .22, 0), (.13, .44, .15)), k.box((-.09, .22, 0), (.13, .44, .15))
        k.set(coat), ring(k, [(.40, .21), (.62, .24), (.92, .20), (1.04, .10)], n=9)
        for s in (1, -1):
            k.tube((s * .20, .92, 0), (s * .24, .66, -.10), .06, .055, n=5), k.tube((s * .24, .66, -.10), (s * .03, .56, -.24), .055, .045, n=5)
        k.set(0xe0a981).ball((0, 1.18, .01), (.13, .15, .14), n=8, m=5), k.ball((0, .56, -.25), .06, n=6, m=3)
        k.set(0xf0eee8).ball((0, 1.18, -.05), (.137, .10, .11), n=8, m=4)
        k.set(WHITE, TEAMDARK).ball((0, 1.30, .02), (.17, .055, .19), n=9, m=3)
        k.at()
    k.part_(.95).set(BEAM2, PLAIN).tube((2.35, 0, 1.75), (2.35, 1.25, 1.75), .05, .045, n=5), k.set(0xf2c230).box((2.35, 1.35, 1.78), (.80, .56, .05)), k.set(DARK).box((2.35, 1.46, 1.815), (.56, .06, .01)), k.box((2.35, 1.34, 1.815), (.62, .05, .01)), k.box((2.35, 1.23, 1.815), (.40, .05, .01))
    k.flag(1.35, .55, 5.0, .85, size=(.7, .4))
    return k


def snails(lod):
    """A giant open book: gold initial, and a snail that is winning."""
    k = Kit(lod, 307)
    page, ink = 0xf4e8cc, 0x4a3428
    y = steps(k, 0xcabf9f, 2, 2.75)
    k.part_(.14).set(k.tone(BEAM2), PLAIN).box((0, y + .55, -.35), (1.3, 1.1, 1.2), taper=(.7, .7), bevel=.04)
    tilt = 58
    k.at(T(0, y + 1.95, 0, rx(tilt)))         # book space: X across, Z down the page, Y out of it
    k.part_(.24).set(0x7c2f2a, PLAIN)
    for s in (1, -1):
        k.box((s * 1.22, -.10, 0), (2.42, .12, 3.05), rot=rz(s * 5), bevel=.03)
        k.set(GOLD, METAL)
        for z in (-1.38, 1.38):
            k.box((s * 2.32, -.02, z), (.24, .18, .24), rot=rz(s * 5))
        k.set(0x7c2f2a, PLAIN)
    q = 7 if not lod else 4
    for s in (1, -1):                        # swelling pages
        k.part_(.32 if s > 0 else .36)
        prof = [(.02 + 2.20 * i / q, .02 + math.sin(math.pi * min(1, (i / q) * .92 + .08)) * .30 + .16 * i / q) for i in range(q + 1)]
        for (x0, y0), (x1, y1) in zip(prof[:-1], prof[1:]):
            a, b, c, d = (s * x0, y0, -1.40), (s * x1, y1, -1.40), (s * x1, y1, 1.40), (s * x0, y0, 1.40)
            k.set(page, PLAIN).quad(*((d, c, b, a) if s > 0 else (a, b, c, d)))
            for z in (1.40, -1.40):
                e, f = (s * x0, y0 if z else 0, z), (s * x1, y1, z)
                g0, g1 = (s * x0, -.05, z), (s * x1, -.05, z)
                k.set(shade(page, .84)).quad(e, f, g1, g0, two=True)
        k.set(shade(page, .84)).box((s * 2.21, .09, 0), (.03, .28, 2.80))

    def lift(x):
        t = min(1, max(0, (abs(x) - .02) / 2.20))
        return .02 + math.sin(math.pi * min(1, t * .92 + .08)) * .30 + .16 * t + .025
    # left page: initial and lines
    k.part_(.48).set(WHITE, TEAM).box((-1.72, lift(-1.72), -.86), (.78, .03, .78), rot=rz(-2)), k.set(GOLD, METAL)
    for x, z, w, d in ((-1.86, -.86, .12, .56), (-1.72, -1.10, .36, .10), (-1.72, -.86, .30, .09), (-1.72, -.62, .36, .10)):
        k.box((x, lift(x) + .03, z), (w, .03, d))
    for i in range(9 if not lod else 5):
        z = -1.12 + (2.35 / (9 if not lod else 5)) * i
        short = z < -.40
        x0, x1 = (-1.18 if short else -2.0), -.32
        k.part_(.52 + .01 * i).set(ink if i % 4 else 0xb3282d, PLAIN)
        for seg in range(2 if short else 4):
            m = 2 if short else 4
            a, b = x0 + (x1 - x0) * seg / m, x0 + (x1 - x0) * (seg + .92) / m
            k.box(((a + b) / 2, lift((a + b) / 2), z), (b - a, .02, .055), rot=rz(math.degrees(math.atan2(lift(b) - lift(a), b - a))))
    # right page: a leafy border
    k.part_(.62)
    for i in range(11 if not lod else 6):
        z = -1.2 + 2.4 * i / (10 if not lod else 5)
        k.set((0x4f8f4a, 0xb3282d, 0x35649c)[i % 3], PLAIN).ball((2.02, lift(2.02), z), (.09, .04, .11), n=6, m=3)
    for i in range(4):
        k.set(ink, PLAIN).box((.85 + .02 * (i % 2), lift(.85), .62 + .18 * i), (.95, .02, .055), rot=rz(4))
    k.at()
    # the miniature steps out of the page: snail against knight
    k.part_(.70).set(0x6f9a4a, PLAIN).box((1.10, y + 2.42, .52), (1.75, .10, .42), rot=rx(4))
    sx, sy, sz = .62, y + 2.50, .60
    k.part_(.74).set(0xd9b98a, PLAIN).loft([dict(c=(sx - .42, sy + .05, sz), r=(.03, .06), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(sx - .1, sy + .10, sz), r=(.10, .13), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(sx + .30, sy + .12, sz), r=(.11, .12), u=(0, 1, 0), v=(0, 0, 1))], n=7)
    k.tube((sx + .28, sy + .12, sz), (sx + .48, sy + .52, sz), .11, .09, n=7), k.ball((sx + .50, sy + .56, sz), .115, n=7, m=4)
    for s in (1, -1):
        k.tube((sx + .52, sy + .62, sz + s * .05), (sx + .62, sy + .88, sz + s * .08), .025, .018, n=4), k.ball((sx + .62, sy + .90, sz + s * .08), .04, n=5, m=3)
    k.part_(.78)
    for i in range(12 if not lod else 7):
        t = i / (12 if not lod else 7)
        a = t * 4.2 * math.pi
        r = .34 * (1 - t) ** 1.1
        k.set((0xb9713a, 0xe0b060)[i % 2], PLAIN).ball((sx - .06 + math.cos(a - 1.4) * r, sy + .52 + math.sin(a - 1.4) * r, sz), (.21 * (1 - t) + .05, .21 * (1 - t) + .05, .17 + .10 * t), n=8, m=5)
    kx = 1.62                                 # the knight has dropped the sword
    k.part_(.84).set(STEEL, METAL).ball((kx, sy + .42, sz), (.13, .18, .12), n=8, m=5), k.ball((kx, sy + .72, sz), (.10, .12, .10), n=8, m=4)
    k.tube((kx + .03, sy + .30, sz), (kx + .20, sy + .16, sz + .06), .07, .06, n=5), k.tube((kx + .20, sy + .16, sz + .06), (kx + .10, sy + .0, sz + .06), .06, .05, n=5), k.tube((kx - .02, sy + .30, sz), (kx - .02, sy + .0, sz - .03), .07, .05, n=5)
    k.tube((kx, sy + .54, sz), (kx - .24, sy + .72, sz + .06), .05, .04, n=5), k.set(WHITE, TEAM).loft([dict(c=(kx + .16, sy + .42, sz + .12), r=(.05, .17), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(kx + .20, sy + .42, sz + .12), r=(.05, .15), u=(1, 0, 0), v=(0, 1, 0))], n=7)
    k.set(STEEL, METAL).box((1.22, sy + .02, sz + .16), (.42, .02, .05), rot=ry(24)), k.set(GOLD, METAL).box((1.40, sy + .03, sz + .08), (.05, .03, .18), rot=ry(24))
    # quill in its inkwell
    k.part_(.88).set(0x2f3a52, PLAIN), ring(k, [(y - .17, .30), (y + .10, .34), (y + .30, .20), (y + .38, .24)], n=11, x=-1.95, z=1.35)
    k.part_(.92).set(0xfaf6ec, PLAIN).tube((-1.95, y + .30, 1.35), (-2.35, y + 1.75, 1.05), .03, .02, n=5)
    k.loft([dict(c=(-2.05, y + .75, 1.27), r=(.03, .02)), dict(c=(-2.20, y + 1.25, 1.16), r=(.19, .025)), dict(c=(-2.38, y + 1.80, 1.03), r=(.15, .02)), dict(c=(-2.52, y + 2.20, .95), r=(.02, .01))], n=6)
    k.flag(-2.45, -1.3, 0, 3.6), k.flag(2.45, -1.3, 0, 3.6)
    return k


def emus(lod):
    """First place: the emus. Second and third place: not awarded."""
    k = Kit(lod, 308)
    k.part_(0).set(0xc08a52, PLAIN), ring(k, [(0, 2.8), (.10, 2.72)], n=18)
    for i, (x, h, w) in enumerate(((0, 1.35, 1.65), (-1.62, .85, 1.55), (1.62, .55, 1.55))):
        k.part_(.10 + .08 * i).set(k.tone(MARBLE, .03), PLAIN).box((x, .08 + h / 2, 0), (w, h, 1.75), bevel=.05)
        k.set(shade(MARBLE, .9)).box((x, .08 + h, 0), (w + .10, .12, 1.88), bevel=.03)
    k.part_(.32).set(WHITE, TEAM).loft([dict(c=(0, .82, .87), r=.42, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, .82, .95), r=.40, u=(1, 0, 0), v=(0, 1, 0))], n=14)
    k.set(GOLD, METAL).box((.02, .82, .97), (.11, .50, .04)), k.box((-.06, .98, .97), (.14, .08, .04), rot=rz(38)), k.box((.02, .58, .97), (.30, .08, .04))
    # the champion in bronze
    b, br = 1.50, 0xb08040
    for s in (1, -1):
        k.part_(.40).set(br, METAL).tube((s * .20, b + .02, .10), (s * .22, b + .62, -.05), .055, .06, n=6), k.tube((s * .22, b + .62, -.05), (s * .20, b + 1.18, .05), .07, .16, n=7)
        for a in (-30, 0, 30):
            k.tube((s * .20, b + .05, .10), (s * .20 + math.sin(math.radians(a)) * .22, b + .03, .10 + math.cos(math.radians(a)) * .30), .05, .025, n=5)
    k.part_(.48).set(br, METAL)
    k.loft([dict(c=(0, b + 1.10, -.95), r=(.12, .14), v=(0, 1, 0)), dict(c=(0, b + 1.38, -.62), r=(.46, .42), v=(0, 1, 0)), dict(c=(0, b + 1.50, -.10), r=(.56, .50), v=(0, 1, 0)), dict(c=(0, b + 1.58, .35), r=(.40, .38), v=(0, 1, 0)), dict(c=(0, b + 1.70, .60), r=(.16, .18), v=(0, 1, 0))], n=13)
    k.part_(.54)
    for row in range(3 if not lod else 1):      # hanging plumage
        for i in range(12 if not lod else 7):
            a = 2 * math.pi * i / (12 if not lod else 7) + row * .25
            x, z = math.cos(a) * (.52 - .05 * row), -.18 + math.sin(a) * (.62 - .05 * row)
            k.set(shade(br, (.80, .92, 1.05)[(i + row) % 3]), METAL).box((x, b + 1.18 + .20 * row, z), (.20, .42, .05), rot=ry(90 - math.degrees(a)) @ rx(-16), taper=(1, 1))
    k.part_(.60).set(br, METAL)
    pts = [(0, 1.62, .48, .19), (0, 2.05, .66, .13), (0, 2.60, .66, .10), (0, 3.02, .74, .10)]
    for p0, p1 in zip(pts[:-1], pts[1:]):
        k.tube((p0[0], b + p0[1], p0[2]), (p1[0], b + p1[1], p1[2]), p0[3], p1[3], n=8)
    k.part_(.66).set(shade(br, 1.1), METAL).ball((0, b + 3.12, .80), (.15, .15, .20), n=9, m=5), k.set(DARK, METAL).loft([dict(c=(0, b + 3.11, .94), r=(.09, .07), v=(0, 1, 0)), dict(c=(0, b + 3.06, 1.28), r=(.02, .015), v=(0, 1, 0))], n=6)
    for i in range(7 if not lod else 4):
        a = 2.4 * i
        k.set(br, METAL).tube((math.cos(a) * .05, b + 3.22, .76 + math.sin(a) * .05), (math.cos(a) * .15, b + 3.46, .70 + math.sin(a) * .15), .03, .004, n=4)
    for s in (1, -1):
        k.set(0xff9a2a, GLOW).ball((s * .13, b + 3.15, .86), .045, n=6, m=3)
    k.part_(.72).set(WHITE, TEAM), ring(k, [(b + 2.10, .20), (b + 2.22, .17)], n=10, z=.67), k.set(GOLD, METAL).ball((0, b + 1.92, .84), (.14, .14, .05), n=10, m=3)          # medal
    k.set(0x5f9a45, PLAIN)
    for i in range(12 if not lod else 7):        # laurel wreath
        a = 2 * math.pi * i / (12 if not lod else 7)
        k.box((math.cos(a) * .17, b + 3.24, .78 + math.sin(a) * .19), (.05, .10, .08), rot=ry(-math.degrees(a)) @ rx(35))
    # second and third place: the two machine guns, surrendered
    for i, (x, h) in enumerate(((-1.62, .99), (1.62, .69))):
        k.part_(.78 + .04 * i).set(IRON, METAL).tube((x - .10, h + .55, -.45), (x - .10, h + .62, .40), .10, .10, n=9), k.tube((x - .10, h + .62, .40), (x - .10, h + .64, .72), .045, .05, n=7), k.box((x - .10, h + .52, -.62), (.14, .20, .36))
        k.ball((x - .10, h + .74, -.18), (.26, .055, .26), n=12, m=3)
        for dx, dz in ((.42, .30), (-.42, .30), (0, -.60)):
            k.tube((x - .10, h + .50, .0), (x - .10 + dx, h + .02, dz), .035, .03, n=5)
        k.set(0xfaf6ea, PLAIN).tube((x + .42, h, .55), (x + .42, h + .95, .55), .025, .02, n=4), k.box((x + .62, h + .78, .55), (.38, .28, .02))        # white flag
    # wheat, eaten on one side
    for i, x, z, _a in around(16 if not lod else 8, 2.38, start=6):
        if z < -.2 or abs(x) < 1.1:
            continue
        k.part_(.88 + .005 * i, SWAY, (x, .1, z)).set(k.tone(0xd9b04a, .08), PLAIN)
        for j in range(3):
            q = .10 * (j - 1)
            k.tube((x + q, .08, z), (x + q * 1.8, .62, z + .04 * j), .018, .014, n=3), k.ball((x + q * 1.9, .72, z + .05 * j), (.045, .13, .045), n=5, m=3)
    k.part_(.93).set(BEAM2, PLAIN)
    for x in (-2.0, -1.1, 1.1, 2.0):
        k.box((x, .42, 1.95), (.09, .84, .09), rot=rz(8 if x > 0 else -5))
    k.set(IRON, METAL)
    for h in (.35, .62):
        k.tube((-2.0, h, 1.95), (-1.1, h, 1.95), .016, .016, n=3), k.tube((1.1, h, 1.95), (2.0, h, 1.95), .016, .016, n=3), k.tube((-1.1, h, 1.95), (-.62, h - .28, 2.15), .016, .016, n=3)
    k.flag(-2.45, -1.3, 0, 3.4), k.flag(2.45, -1.3, 0, 3.4)
    return k


HISTORY = dict(rome=rome, vikings=vikings, danse=danse, automata=automata, parma=parma, umarells=umarells, snails=snails, emus=emus)
