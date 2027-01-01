"""Trees, deposits and the small things that keep a meadow from looking empty."""
import math
import numpy as np
from .geo import Tint, PLAIN, METAL, LEAF, shade
from .kit import *

BARK, BARK_D = Tint(0x6b4a31, 'bark'), Tint(0x55392a, 'bark')
leafy, needles, rocky, bare = (lambda c, s=s: Tint(c, s) for s in ('leaf', 'needle', 'rock', 'none'))


def pine(lod, seed=1, h=4.6):
    k = Kit(lod, 200 + seed)
    k.part_(0).set(BARK_D, PLAIN).loft([dict(c=(0, -.1, 0), r=.20), dict(c=(.02, h * .3, 0), r=.13), dict(c=(0, h * .8, .02), r=.05)], n=6, cap0=False)
    k.part_(0, SWAY, (0, 0, 0))
    tiers = 5 if lod == 0 else 4 if lod == 1 else 3
    for i in range(tiers):
        t = i / (tiers - 1)
        y = h * (.20 + .60 * t)
        r = (1.10 - .80 * t) * (h / 4.6)
        n = 9 if lod == 0 else 7 if lod == 1 else 5
        dy = h * .30
        c0 = shade(needles(0x2f5a34), .82 + .32 * t)
        cx, cz = k.rng.uniform(-.05, .05), k.rng.uniform(-.05, .05)
        a0 = k.rng.uniform(0, 6)
        k.set(c0, LEAF, smooth=70)
        tip = k.vert((cx * .5, y + dy, cz * .5), color=shade(c0, 1.3))
        ring = []
        for j in range(n * 2):
            a = a0 + math.pi * j / n
            rr = r * (1.0 if j % 2 == 0 else .70) * k.rng.uniform(.9, 1.1)
            ring.append(k.vert((cx + math.cos(a) * rr, y - (.18 if j % 2 == 0 else -.03) * r, cz + math.sin(a) * rr), color=shade(c0, 1.12 if j % 2 == 0 else .8)))
        under = k.vert((cx, y + .14, cz), color=shade(c0, .45))
        for j in range(n * 2):
            q = (j + 1) % (n * 2)
            k.face(tip, ring[q], ring[j]), k.face(under, ring[j], ring[q])
    k.set(smooth=50)
    return k


def blob(k, c, r, color, n=8, m=5, bump=.14):
    n, m = (n + 1, m + 1) if k.lod == 0 else (n, m)      # rounder up close
    m = m if k.lod == 0 else 4 if k.lod == 1 else 3
    phase = k.rng.uniform(0, 6)
    k.set(leafy(color), LEAF, smooth=180)
    rings = []
    for i in range(m):
        a = math.pi * (i + .5) / m
        y = -math.cos(a)
        rings.append(dict(c=(c[0], c[1] + y * r[1], c[2]), r=(math.sin(a) * r[0], math.sin(a) * r[2]), color=shade(color, .74 + .46 * (y * .5 + .5)),
                          push=(lambda q, i=i: (math.cos(q) * math.sin(q * 3 + phase + i * 1.7) * bump * r[0], math.sin(q * 2 + i) * bump * .4 * r[1], math.sin(q) * math.sin(q * 3 + phase + i * 1.7) * bump * r[2]))))
    k.loft(rings, n=n)
    k.set(smooth=50)


def oak(lod, seed=1, tint=0x4f7a30):
    k = Kit(lod, 300 + seed)
    k.part_(0).set(BARK, PLAIN).loft([dict(c=(0, -.1, 0), r=.27), dict(c=(.02, .35, 0), r=.19), dict(c=(.06, 1.35, .02), r=.15), dict(c=(.02, 2.0, .05), r=.09)], n=7, cap0=False)
    if lod < 2:
        k.tube((.05, 1.15, .02), (.75, 1.95, .2), .08, .04, n=5), k.tube((.05, 1.3, .02), (-.6, 2.05, -.3), .08, .04, n=5)
    k.part_(0, SWAY, (0, 0, 0))
    B = [((.0, 2.95, .0), (1.05, .85, 1.0)), ((.80, 2.35, .30), (.75, .62, .72)), ((-.72, 2.40, -.28), (.78, .62, .74)), ((-.15, 2.25, .78), (.68, .55, .62)), ((.20, 2.35, -.80), (.70, .55, .62)), ((.35, 3.35, .25), (.60, .50, .58))]
    for i, (c, r) in enumerate(B[: 6 if lod == 0 else 5 if lod == 1 else 3]):
        blob(k, tuple(q + k.rng.uniform(-.1, .1) for q in c), tuple(q * (1.0 if lod < 2 else 1.18) for q in r), k.tone(tint, .10), n=9 if lod == 0 else 11 if lod == 1 else 13)
    return k


def birch(lod, seed=1):
    k = Kit(lod, 400 + seed)
    k.part_(0).set(Tint(0xd9d3c4, 'bark'), PLAIN).loft([dict(c=(0, -.1, 0), r=.13), dict(c=(.05, 1.4, .03), r=.09), dict(c=(.0, 3.0, 0), r=.04)], n=6, cap0=False)
    k.set(0x3b352f)
    for y, a in ((.4, 0), (.8, 2), (1.15, 4), (1.5, 1)):
        k.box((math.cos(a) * .10 + .02, y, math.sin(a) * .10), (.07, .05, .07))
    k.part_(0, SWAY, (0, 0, 0))
    for i, (y, r) in enumerate(((1.9, .62), (2.6, .68), (3.25, .48))[: 3 if lod < 2 else 2]):
        blob(k, (k.rng.uniform(-.2, .2), y, k.rng.uniform(-.2, .2)), (r, .52, r), k.tone(0x86a03e, .08), n=(8, 11, 13)[lod])
    return k


def stump(lod):
    k = Kit(lod, 500)
    k.part_(0).set(BARK, PLAIN).loft([dict(c=(0, -.1, 0), r=.30), dict(c=(0, .12, 0), r=.22), dict(c=(0, .32, 0), r=.20)], n=8, cap0=False, cap1=False)
    k.set(0xd2ab74).tube((0, .30, 0), (0, .33, 0), .195, .19, n=8), k.set(0xb58a55).tube((0, .33, 0), (0, .335, 0), .10, .10, n=7)
    k.set(0xd2ab74)
    for i in range(5):
        a = i * 1.3
        k.box((math.cos(a) * .42, .02, math.sin(a) * .42), (.10, .03, .05), rot=ry(i * 50))
    return k


def rock(k, c, r, color, n=7, mat=PLAIN):
    k.set(rocky(color), mat, smooth=28)
    ph = k.rng.uniform(0, 6)
    m = 4 if k.lod < 2 else 3
    rings = []
    for i in range(m):
        a = math.pi * (i + .6) / (m + .3)
        y = -math.cos(a)
        s = math.sin(a)
        rings.append(dict(c=(c[0], c[1] + y * r[1], c[2]), r=(s * r[0], s * r[2]), push=(lambda q, i=i: (math.cos(q) * .16 * r[0] * math.sin(q * 2.0 + ph + i), 0, math.sin(q) * .16 * r[2] * math.sin(q * 3.0 + ph)))))
    k.loft(rings, n=n)
    k.set(smooth=50)


def ore(lod, kind):
    """Boulders that disappear one after the other as the deposit is dug out."""
    k = Kit(lod, 600 if kind == 'gold' else 700)
    stone = 0x7d766a if kind == 'gold' else 0xa3a49d
    k.part_(0).set(rocky(shade(stone, .6)), PLAIN)
    k.loft([dict(c=(0, -.05, 0), r=1.02), dict(c=(0, .07, 0), r=.90), dict(c=(0, .13, 0), r=.45)], n=11, power=2.2)
    rocks = [((0, .42, -.05), (.52, .62, .50), .86), ((.48, .28, .28), (.42, .42, .40), .55), ((-.46, .30, .22), (.44, .46, .42), .68), ((.15, .22, .62), (.36, .32, .32), .28), ((-.28, .24, -.52), (.40, .36, .36), .42), ((.52, .20, -.40), (.34, .30, .34), .14), ((-.72, .14, -.12), (.26, .22, .26), .05)]
    for i, (c, r, b) in enumerate(rocks[: 7 if lod < 2 else 4]):
        k.part_(b, STOCK, (c[0], 0, c[2]))
        rock(k, c, r, k.tone(stone, .10))
        if kind == 'gold':
            for j in range(4 if lod == 0 else 2):
                a, e = k.rng.uniform(0, 6.28), k.rng.uniform(.1, 1.2)
                q = (c[0] + math.cos(a) * math.cos(e) * r[0] * .92, c[1] + math.sin(e) * r[1] * .92, c[2] + math.sin(a) * math.cos(e) * r[2] * .92)
                rock(k, q, (.13, .11, .13), k.tone(0xe3b13c, .08), 5, METAL)
        elif lod == 0:
            k.set(shade(stone, 1.25)).box((c[0], c[1] + r[1] * .80, c[2]), (r[0] * .7, .05, r[2] * .6), rot=ry(i * 40))
    return k


def berry(lod):
    k = Kit(lod, 800)
    k.part_(0, SWAY, (0, 0, 0))
    for c, r in (((0, .42, 0), (.55, .42, .52)), ((.42, .30, .22), (.40, .32, .38)), ((-.40, .32, -.15), (.42, .34, .40)), ((.05, .28, -.45), (.38, .28, .34)))[: 4 if lod < 2 else 3]:
        blob(k, c, r, k.tone(0x3f6d33, .1), n=8, m=4, bump=.12)
    n = 34 if lod == 0 else 14 if lod == 1 else 0
    for i in range(n):
        c, r = (((0, .42, 0), (.57, .44, .54)), ((.42, .30, .22), (.42, .34, .40)), ((-.40, .32, -.15), (.44, .36, .42)))[i % 3]
        a, e = i * 2.4, .15 + (i * .37 % 1.15)
        q = (c[0] + math.cos(a) * math.cos(e) * r[0], c[1] + math.sin(e) * r[1], c[2] + math.sin(a) * math.cos(e) * r[2])
        k.part_(.04 + .92 * ((i * 7) % n) / n, STOCK, q).set(k.tone(0xc02f3a, .15), PLAIN).ball(q, .062 if lod == 0 else .085, n=5, m=3)
    return k


def grass(lod):
    k = Kit(lod, 900)
    k.part_(0, SWAY, (0, 0, 0))
    for i in range(7 if not lod else 4):
        a = k.rng.uniform(0, 6.28)
        d = k.rng.uniform(0, .22)
        x, z, h, w = math.cos(a) * d, math.sin(a) * d, k.rng.uniform(.22, .42), .035
        lx, lz = math.cos(a) * .12, math.sin(a) * .12
        tx, tz = -math.sin(a) * w, math.cos(a) * w
        c = k.tone(bare(0x7d9a45), .12)
        k.set(c, LEAF)
        ids = [k.vert((x - tx, 0, z - tz), color=shade(c, .6)), k.vert((x + tx, 0, z + tz), color=shade(c, .6)), k.vert((x + lx, h, z + lz), color=shade(c, 1.25))]
        k.face(*ids), k.face(*reversed(ids))
    return k


def flowers(lod):
    k = grass(lod)
    for i in range(5 if not lod else 3):
        a = i * 1.35
        x, z, h = math.cos(a) * .2, math.sin(a) * .2, .26 + .03 * (i % 3)
        k.set((0xf2e6c0, 0xe7c04a, 0xd77a9a)[i % 3], PLAIN).ball((x, h, z), (.055, .03, .055), n=5, m=3)
    return k


def bush(lod):
    k = Kit(lod, 915)
    k.part_(0, SWAY, (0, 0, 0))
    for c, r in (((0, .30, 0), (.52, .34, .46)), ((.40, .20, .18), (.32, .24, .30)), ((-.34, .22, -.16), (.36, .26, .32)))[: 3 if not lod else 2]:
        blob(k, c, r, k.tone(0x55753a, .1), n=7 if not lod else 5, m=4, bump=.16)
    return k


def fern(lod):
    k = Kit(lod, 917)
    k.part_(0, SWAY, (0, 0, 0))
    n = 8 if not lod else 5
    for i in range(n):
        a = 6.283 * i / n + k.rng.uniform(-.2, .2)
        L, h, w = k.rng.uniform(.42, .60), k.rng.uniform(.26, .38), .085
        ux, uz = math.cos(a), math.sin(a)
        c = k.tone(bare(0x4f7d3c), .12)
        k.set(c, LEAF)
        q = [k.vert((0, 0, 0), color=shade(c, .55)), k.vert((ux * L * .5 - uz * w, h, uz * L * .5 + ux * w), color=c), k.vert((ux * L * .5 + uz * w, h, uz * L * .5 - ux * w), color=c), k.vert((ux * L, h * .72, uz * L), color=shade(c, 1.25))]
        for f in ((q[0], q[1], q[2]), (q[1], q[3], q[2])):
            k.face(*f), k.face(*reversed(f))
    return k


def mushrooms(lod):
    k = Kit(lod, 919)
    k.part_(0)
    for x, z, h, r in ((0, 0, .20, .12), (.17, .08, .14, .09), (-.10, .15, .10, .07))[: 3 if not lod else 2]:
        k.set(0xe9dfc6, PLAIN).tube((x, 0, z), (x, h, z), .035, .028, n=5)
        k.set((0xb8402f, 0xc79a5a, 0xb8402f)[int(r * 100) % 3]).ball((x, h, z), (r, r * .62, r), n=6 if not lod else 5, m=3)
    return k


def reeds(lod):
    k = Kit(lod, 930)
    k.part_(0, SWAY, (0, 0, 0))
    for i in range(9 if not lod else 5):
        a, d = k.rng.uniform(0, 6.28), k.rng.uniform(0, .34)
        x, z, h = math.cos(a) * d, math.sin(a) * d, k.rng.uniform(.7, 1.2)
        c = k.tone(bare(0x8a9a4c), .12)
        k.set(c, LEAF)
        ids = [k.vert((x - .03, -.1, z), color=shade(c, .6)), k.vert((x + .03, -.1, z), color=shade(c, .6)), k.vert((x + math.cos(a) * .12, h, z + math.sin(a) * .12))]
        k.face(*ids), k.face(*reversed(ids))
        if i % 3 == 0:
            k.set(0x6b4a2e, PLAIN).tube((x, h * .75, z), (x + .02, h * .98, z), .04, .035, n=5)
    return k


def pebbles(lod):
    k = Kit(lod, 950)
    k.part_(0)
    for c, r in (((0, .06, 0), (.22, .16, .19)), ((.27, .04, .1), (.13, .09, .12)), ((-.18, .04, .2), (.11, .08, .1))):
        rock(k, c, r, k.tone(0x98968a, .1), 6)
    return k


def boulder(lod):
    k = Kit(lod, 960)
    k.part_(0)
    for c, r in (((0, .5, 0), (.95, .85, .8)), ((.75, .28, .4), (.5, .45, .45)), ((-.65, .22, .5), (.42, .36, .4))):
        rock(k, c, r, k.tone(0x8c897f, .08), 8)
    k.set(0x6e8a45, PLAIN).ball((0, 1.22, 0), (.45, .10, .38), n=7, m=3)
    return k


def deadlog(lod):
    k = Kit(lod, 970)
    k.part_(0).set(BARK, PLAIN).tube((-.75, .16, 0), (.7, .14, .12), .17, .13, n=7), k.set(0xb58a55).tube((-.755, .16, 0), (-.75, .16, 0), .16, .16, n=7)
    k.set(0x64803d, PLAIN).ball((.05, .29, .05), (.4, .05, .11), n=6, m=3), k.set(BARK).tube((.2, .2, .05), (.4, .55, -.1), .045, .02, n=5)
    return k


def arrow(lod):
    k = Kit(lod, 980)
    k.part_(0).set(0xc9a877, PLAIN).tube((0, 0, -.42), (0, 0, .42), .018, .018, n=5), k.set(STEEL, METAL).tube((0, 0, .42), (0, 0, .56), .038, .003, n=5)
    k.set(0xf2efe6, PLAIN).box((0, 0, -.34), (.14, .008, .16)), k.box((0, 0, -.34), (.008, .14, .16))
    return k


def rally(lod):
    k = Kit(lod, 990)
    k.flag(0, 0, 0, 2.0, 0, (.8, .45))
    return k


NATURE = dict(tree_pine=lambda l: pine(l), tree_pine2=lambda l: pine(l, 2, 5.4), tree_oak=lambda l: oak(l), tree_oak2=lambda l: oak(l, 2, 0x6d8636), tree_birch=lambda l: birch(l), stump=stump,
              gold=lambda l: ore(l, 'gold'), stone=lambda l: ore(l, 'stone'), berry=berry, grass=grass, flowers=flowers, bush=bush, fern=fern, mushrooms=mushrooms, reeds=reeds, pebbles=pebbles, boulder=boulder, deadlog=deadlog, arrow=arrow, rally=rally)
