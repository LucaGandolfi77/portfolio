"""Buildings of the realm. Footprints: one tile = 2 units; the front faces +Z."""
import math
import numpy as np
from .geo import Tint, PLAIN, TEAM, GLOW, METAL, TEAMDARK, LEAF, shade
from .kit import *


def towncenter(lod):
    k = Kit(lod, 11)
    k.base(7.2, 6.6, .34)
    k.part_(.03).set(STONE, PLAIN)
    for i in range(3):
        k.box((0, .06 + i * .10, 3.75 - i * .20), (2.0 - i * .1, .12, .5))
    k.frame(4.9, 3.7, .34, 2.5, z=-.35, birth=.10, bays=4, dbays=3, fill=STONE, stone=True, door=('front', 0, 1.3, 1.65), windows=(('front', -1.7, 1.55, .45, .6), ('front', 1.7, 1.55, .45, .6), ('left', 0, 1.6, .5, .6), ('right', 0, 1.6, .5, .6)))
    k.frame(5.2, 4.0, 2.5, 4.1, z=-.35, birth=.32, bays=5, dbays=3, windows=(('front', -1.55, 3.35, .5, .6), ('front', 0, 3.35, .5, .6), ('front', 1.55, 3.35, .5, .6), ('left', .7, 3.35, .5, .6), ('right', .7, 3.35, .5, .6)))
    k.gable(5.2, 4.2, 4.1, 2.0, z=-.35, birth=.60, color=SHINGLE, courses=6, over=.35)
    # porch
    for s in (1, -1):
        k.post(s * 1.15, 2.75, .34, 2.15, .10, .40)
    k.gable(1.5, 2.8, 2.15, .75, z=2.15, rot=90, birth=.68, color=SHINGLE, courses=3, over=.18, ends=False)
    # bell tower at the left corner
    x, z = -2.75, 1.55
    k.frame(1.55, 1.55, .3, 4.7, x=x, z=z, birth=.22, bays=2, dbays=2, fill=STONE, stone=True, windows=(('front', 0, 2.4, .3, .7), ('left', 0, 3.4, .3, .7)))
    for i, (px, pz) in enumerate(((-.62, -.62), (.62, -.62), (.62, .62), (-.62, .62))):
        k.post(x + px, z + pz, 4.7, 5.8, .09, .52 + .01 * i)
    k.part_(.55).set(BEAM, PLAIN).box((x, 4.75, z), (1.75, .14, 1.75)), k.box((x, 5.8, z), (1.6, .12, 1.6))
    k.part_(.93).set(BRASS, METAL).loft([dict(c=(x, 5.05, z), r=.30), dict(c=(x, 5.12, z), r=.27), dict(c=(x, 5.35, z), r=.17), dict(c=(x, 5.5, z), r=.10), dict(c=(x, 5.55, z), r=.03)], n=9)
    k.part_(.75).set(SHINGLE, PLAIN).loft([dict(c=(x, 5.82, z), r=(1.10, 1.10), sq=30), dict(c=(x, 6.5, z), r=(.52, .52), sq=30), dict(c=(x, 7.35, z), r=(.03, .03), sq=30)], n=8, power=6)
    k.flag(x, z, 7.2, 1.5, size=(1.2, .62))
    k.hearth(1.75, -1.5, 3.8, 6.4, .55, .72)
    k.barrel(2.95, 1.9, .3), k.barrel(2.55, 2.35, .3, .85), k.crate(3.0, 2.6, .3, .5, 20), k.sack(2.3, 2.85, .3)
    k.logs(3.1, -.6, .3, 3, 1.5, .14, 90)
    k.banner(-1.0, 2.35, 1.56, .5, 1.25), k.banner(1.0, 2.35, 1.56, .5, 1.25)
    k.age = 2
    k.banner(-1.55, 4.0, 1.70, .62, 1.0), k.banner(1.55, 4.0, 1.70, .62, 1.0)
    k.age = 3
    x, z = 2.75, 1.45
    k.frame(1.5, 1.5, .3, 5.0, x=x, z=z, birth=.3, bays=2, dbays=2, fill=STONE, stone=True, windows=(('front', 0, 2.6, .25, .8), ('right', 0, 3.6, .25, .8)))
    k.part_(.5).set(STONE_D, PLAIN).box((x, 5.05, z), (1.85, .18, 1.85))
    for i in range(3):
        for s in (1, -1):
            k.set(k.tone(STONE)).box((x + (i - 1) * .72, 5.34, z + s * .82), (.40, .42, .22)), k.box((x + s * .82, 5.34, z + (i - 1) * .72), (.22, .42, .40))
    k.flag(x, z, 5.1, 1.9, size=(1.1, .6))
    k.age = 0
    k.scaffold(5.4, 4.6, 4.0)
    return k


def house(lod, variant=0):
    k = Kit(lod, 21 + variant)
    k.base(3.3, 2.9, .22)
    if variant == 0:
        k.frame(2.7, 2.2, .22, 1.75, birth=.12, bays=3, dbays=2, door=('front', -.5, .62, 1.12), windows=(('front', .72, 1.15, .42, .46), ('right', 0, 1.15, .4, .46), ('left', 0, 1.15, .4, .46)))
        k.gable(2.7, 2.4, 1.75, 1.45, birth=.58, courses=5)
        k.hearth(.8, -.55, 1.7, 3.55, .40)
        k.barrel(1.45, 1.35, 0, .85), k.logs(-1.62, -.2, 0, 2, 1.0, .11, 90)
    else:
        k.frame(2.2, 2.4, .22, 1.55, birth=.12, bays=2, dbays=3, fill=STONE, stone=True, door=('front', .35, .62, 1.12), windows=(('left', .4, 1.05, .36, .42),))
        k.frame(2.5, 2.7, 1.55, 2.55, birth=.34, bays=2, dbays=3, fill=PLASTER2, windows=(('front', -.45, 2.1, .4, .42), ('front', .55, 2.1, .4, .42), ('right', 0, 2.1, .4, .42)))
        k.gable(2.7, 2.7, 2.55, 1.30, rot=90, birth=.60, color=SHINGLE, courses=5, over=.2)
        k.hearth(-.75, -.75, 2.5, 4.2, .38)
        k.crate(-1.45, 1.4, 0, .4, 12), k.sack(-1.05, 1.62)
    k.part_(.95).set(0x4f7a35, LEAF)
    for x, z in ((1.55, .5), (1.6, -.1)):
        k.ball((x, .17, z), (.22, .20, .24), n=6, m=3)
    k.scaffold(2.7, 2.6, 2.4)
    return k


def barracks(lod):
    k = Kit(lod, 31)
    k.base(5.4, 4.0, .28, z=-.55)
    k.frame(4.8, 2.9, .28, 2.0, z=-.8, birth=.10, bays=4, dbays=2, fill=STONE, stone=True, door=('front', 0, 1.15, 1.45), windows=(('front', -1.55, 1.3, .3, .6), ('front', 1.55, 1.3, .3, .6)))
    k.frame(4.95, 3.05, 2.0, 2.95, z=-.8, birth=.32, bays=5, dbays=3, fill=PLASTER2, windows=(('front', -1.0, 2.5, .4, .42), ('front', 1.0, 2.5, .4, .42)))
    k.gable(4.95, 3.2, 2.95, 1.5, z=-.8, birth=.60, color=SHINGLE, courses=5)
    # training yard
    k.part_(.88).set(0x8f7650, PLAIN).box((0, .02, 1.75), (5.0, .04, 1.7))
    for x in (-1.7, 1.75):
        k.part_(.93).set(BEAM2, PLAIN).tube((x, 0, 1.8), (x, 1.15, 1.8), .06, .06, n=6)
        k.set(HAY).loft([dict(c=(x, .55, 1.8), r=(.20, .15)), dict(c=(x, .85, 1.8), r=(.23, .17)), dict(c=(x, 1.15, 1.8), r=(.16, .13))], n=8)
        k.set(BEAM2).box((x, 1.02, 1.8), (.95, .07, .07)), k.set(HAY).ball((x, 1.33, 1.8), .14, n=7, m=4)
        k.set(WHITE, TEAM).loft([dict(c=(x + .34, .85, 1.92), r=.20, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(x + .34, .85, 1.97), r=.18, u=(1, 0, 0), v=(0, 1, 0))], n=9)
    k.part_(.95).set(BEAM, PLAIN).box((0, .75, 1.1), (1.5, .07, .07))                    # weapon rack
    for s in (-.72, .72):
        k.box((s, .4, 1.1), (.08, .8, .28))
    for i in range(5):
        x = -.55 + i * .27
        k.set(BEAM2, PLAIN).tube((x, .05, 1.28), (x + .03, 1.45, 1.02), .02, .018, n=4)
        k.set(STEEL, METAL).tube((x + .03, 1.45, 1.02), (x + .035, 1.68, .98), .035, .004, n=4)
    k.banner(-2.0, 2.75, .76, .55, 1.3), k.banner(2.0, 2.75, .76, .55, 1.3)
    k.flag(2.2, -.8, 4.2, 1.5)
    k.age = 3
    k.part_(.9).set(STONE, PLAIN)
    for s in (1, -1):
        k.box((s * 2.55, 1.0, .72), (.6, 2.0, .6)), k.set(STONE_D).box((s * 2.55, 2.06, .72), (.74, .14, .74)), k.set(STONE)
    k.age = 0
    k.scaffold(4.9, 3.2, 3.0)
    return k


def archery(lod):
    k = Kit(lod, 41)
    k.base(3.0, 3.0, .24, x=-1.2, z=-1.0)
    k.frame(2.6, 2.5, .24, 1.9, x=-1.2, z=-1.0, birth=.12, bays=3, dbays=2, door=('front', .3, .75, 1.25), windows=(('left', 0, 1.25, .45, .5), ('front', -.75, 1.25, .4, .5)))
    k.gable(2.6, 2.7, 1.9, 1.35, x=-1.2, z=-1.0, birth=.58, courses=5)
    # shooting gallery with a cloth roof
    for i, (x, z) in enumerate(((.55, -2.1), (2.5, -2.1), (.55, .1), (2.5, .1))):
        k.post(x, z, 0, 1.9 if z < 0 else 1.6, .07, .3 + .02 * i)
    k.part_(.66).set(WHITE, TEAM)
    n = 6
    for i in range(n):
        x0, x1 = .35 + 2.35 * i / n, .35 + 2.35 * (i + 1) / n
        k.set(WHITE if i % 2 == 0 else 0xf0e4c8, TEAM if i % 2 == 0 else PLAIN)
        k.quad((x0, 1.62, .32), (x1, 1.62, .32), (x1, 1.98, -2.3), (x0, 1.98, -2.3), two=True)
        k.quad((x0, 1.42, .34), (x1, 1.42, .34), (x1, 1.62, .32), (x0, 1.62, .32), two=True)
    for x, z, b in ((-1.9, 2.15, .9), (.1, 2.35, .92), (2.0, 2.1, .94)):   # butts
        k.part_(b).set(BEAM2, PLAIN)
        for s in (-.3, .3):
            k.tube((x + s, 0, z + .22), (x + s * .5, 1.35, z - .02), .04, .04, n=5)
        R = rx(-8)
        for r, c, o in ((.56, HAY, 0), (.46, 0xf2ead6, .10), (.32, None, .115), (.17, 0xf2ead6, .13), (.08, 0xb8322e, .145)):
            if c is None:
                k.set(WHITE, TEAM)
            else:
                k.set(c, PLAIN)
            k.loft([dict(c=(x, .82, z - .06 - o), r=r, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(x, .82, z - .10 - o), r=r * .99, u=(1, 0, 0), v=(0, 1, 0))], n=12)
        for ax, ay in ((.12, .1), (-.18, -.05)):
            k.set(0xcaa877, PLAIN).tube((x + ax, .82 + ay, z - .2), (x + ax * 1.2, .9 + ay, z - .75), .012, .012, n=4)
    k.crate(1.2, -1.8, 0, .4), k.barrel(1.75, -1.85)
    k.flag(-2.35, .35, 0, 3.6), k.banner(-1.9, 1.75, .30, .45, 1.0)
    k.age = 0
    k.scaffold(2.7, 2.7, 2.4)
    return k


def stable(lod):
    k = Kit(lod, 51)
    k.base(5.4, 2.7, .20, z=-1.3)
    k.frame(5.0, 2.2, .20, 1.85, z=-1.35, birth=.10, bays=4, dbays=2, fill=PLANK, door=('front', -1.9, .85, 1.3), braces=False)
    k.gable(5.0, 2.5, 1.85, 1.35, z=-1.3, birth=.56, courses=5)
    for i, x in enumerate((-.65, .60, 1.85)):       # open stalls
        k.part_(.42 + .02 * i).set(DARK, PLAIN).box((x, .95, -.19), (.95, 1.35, .06))
        k.set(k.tone(PLANK)).box((x, .55, -.10), (.98, .55, .07))
        k.set(BEAM).box((x - .56, 1.0, -.1), (.12, 1.65, .14)), k.box((x + .56, 1.0, -.1), (.12, 1.65, .14))
    # a horse looking out of its box
    k.part_(.97).set(0x7d5535, PLAIN)
    k.loft([dict(c=(.60, .95, -.35), r=(.13, .20), u=(1, 0, 0), v=(0, .7, -.7)), dict(c=(.60, 1.35, .05), r=(.09, .14), u=(1, 0, 0), v=(0, .7, -.7))], n=7)
    k.loft([dict(c=(.60, 1.42, .0), r=(.085, .10), u=(1, 0, 0), v=(0, .85, .5)), dict(c=(.60, 1.35, .18), r=(.09, .105), u=(1, 0, 0), v=(0, .85, .5)), dict(c=(.60, 1.13, .46), r=(.05, .06), u=(1, 0, 0), v=(0, .85, .5))], n=7)
    k.set(0x2d211b).box((.60, 1.45, -.12), (.05, .30, .20), rot=rx(40))
    for s in (1, -1):
        k.tube((.60 + s * .05, 1.48, .0), (.60 + s * .06, 1.60, .0), .028, .004, n=4)
    k.part_(.86).set(0x8a714c, PLAIN).box((.2, .02, 1.35), (5.0, .04, 2.4))
    k.fence((-2.3, .3), (-2.3, 2.55)), k.fence((-2.3, 2.55), (.4, 2.55)), k.fence((1.5, 2.55), (2.7, 2.55)), k.fence((2.7, 2.55), (2.7, .3))
    k.part_(.94).set(HAY, PLAIN)
    k.loft([dict(c=(-1.6, 0, 1.6), r=(.62, .55)), dict(c=(-1.6, .35, 1.6), r=(.52, .46)), dict(c=(-1.6, .70, 1.6), r=(.22, .20)), dict(c=(-1.6, .80, 1.6), r=.05)], n=9)
    k.part_(.95).set(PLANK, PLAIN).box((1.7, .25, 1.9), (1.2, .30, .45)), k.set(0x4f7f95).box((1.7, .39, 1.9), (1.05, .04, .32))
    k.flag(-2.5, -.2, 0, 3.4), k.banner(-1.9, 2.55, -.02, .55, .9) if False else None
    k.banner(1.23, 1.75, -.03, .30, .8), k.banner(0, 1.75, -.03, .30, .8)
    k.scaffold(5.0, 2.5, 2.3)
    return k


def lumbercamp(lod):
    k = Kit(lod, 61)
    k.base(2.3, 1.7, .12, x=-.4, z=-.8)
    for i, (x, z) in enumerate(((-1.45, -1.5), (.65, -1.5), (-1.45, -.1), (.65, -.1))):
        k.post(x, z, .1, 1.65, .09, .14 + .02 * i)
    k.part_(.3).set(k.tone(PLANK), PLAIN).box((-.4, .85, -1.5), (2.1, 1.45, .08)), k.box((-1.45, .85, -.8), (.08, 1.45, 1.4))
    k.gable(2.2, 1.6, 1.65, .85, x=-.4, z=-.8, birth=.5, courses=4, over=.22, ends=False)
    k.logs(-.45, -.95, .12, 3, 1.7, .15, 0, .84)
    k.logs(1.35, .1, 0, 3, 1.9, .15, 90, .86)
    k.part_(.93).set(0x7d5535, PLAIN).tube((-.9, 0, .95), (-.9, .42, .95), .26, .24, n=9), k.set(0xd2ab74).tube((-.9, .42, .95), (-.9, .43, .95), .235, .235, n=9)
    k.set(BEAM2).tube((-.9, .45, .95), (-1.30, .92, .95), .025, .025, n=5), k.set(STEEL, METAL).box((-.93, .52, .95), (.20, .14, .035), rot=rz(38))
    k.part_(.95).set(BEAM2, PLAIN)      # sawhorse
    for s in (-.45, .45):
        for q in (-1, 1):
            k.tube((.1 + s, 0, 1.3 + q * .22), (.1 + s, .62, 1.3 - q * .10), .035, .035, n=4)
    k.set(0x8a623e).tube((-.55, .60, 1.3), (.75, .60, 1.3), .12, .11, n=7)
    k.flag(-1.62, .45, 0, 2.6, size=(.75, .42))
    k.scaffold(2.2, 1.7, 1.9)
    return k


def miningcamp(lod):
    k = Kit(lod, 71)
    k.base(2.3, 1.7, .14, x=.3, z=-.8, tone=STONE_D)
    k.frame(1.9, 1.35, .14, 1.5, x=.3, z=-.85, birth=.12, bays=2, dbays=2, fill=STONE_D, stone=True, door=('front', 0, .8, 1.1))
    k.gable(1.9, 1.5, 1.5, .75, x=.3, z=-.85, birth=.52, courses=4, over=.2, color=PLANK)
    k.part_(.88).set(PLANK, PLAIN)      # cart full of ore
    k.box((-1.05, .48, .55), (.72, .08, 1.0))
    for s in (1, -1):
        k.box((-1.05 + s * .38, .66, .55), (.06, .32, 1.0), rot=rz(-s * 10)), k.box((-1.05, .66, .55 + s * .50), (.76, .32, .06))
        k.set(BEAM).loft([dict(c=(-1.05 + s * .46, .27, .55), r=.27, u=(0, 1, 0), v=(0, 0, 1)), dict(c=(-1.05 + s * .53, .27, .55), r=.27, u=(0, 1, 0), v=(0, 0, 1))], n=11)
        k.set(PLANK).tube((-1.05 + s * .25, .48, 1.0), (-1.05 + s * .22, .30, 1.75), .03, .03, n=4)
    for i, (x, z, c) in enumerate(((-1.2, .3, 0x9d9f9b), (-.9, .45, 0xd8a93a), (-1.1, .75, 0x8b8d89), (-.95, .85, 0xe0b548), (-1.2, .55, 0x9d9f9b))):
        k.set(k.tone(c), METAL if c in (0xd8a93a, 0xe0b548) else PLAIN).ball((x, .80, z), (.17, .14, .16), n=5, m=3)
    k.part_(.9).set(k.tone(STONE), PLAIN)
    for x, y, z, r in ((1.25, .16, .6, .28), (1.55, .13, .95, .22), (1.0, .12, 1.05, .2), (1.28, .42, .78, .2)):
        k.set(k.tone(STONE, .12)).ball((x, y, z), (r, r * .8, r), n=6, m=3)
    k.part_(.95).set(BEAM2, PLAIN).tube((.62, 0, 1.35), (.30, .95, 1.25), .025, .025, n=5), k.set(IRON, METAL).box((.30, .95, 1.25), (.60, .06, .06), rot=rz(18))
    k.barrel(1.5, -.2, 0, .8)
    k.flag(-1.5, -1.3, 0, 2.6, size=(.75, .42))
    k.scaffold(2.0, 1.6, 1.8)
    return k


def farm(lod):
    k = Kit(lod, 81)
    k.part_(0).set(0x6b4a2e, PLAIN).box((0, .02, 0), (3.7, .05, 3.7))
    rows = 7
    for i in range(rows):
        x = -1.5 + 3.0 * i / (rows - 1)
        k.part_(.1 + .1 * i).set(k.tone(0x5d3f27, .08), PLAIN)
        n = 5 if not lod else 2
        k.loft([dict(c=(x, .03, -1.65), r=(.19, .06), u=(1, 0, 0), v=(0, 1, 0))] + [dict(c=(x, .06, -1.6 + 3.2 * (j + .5) / n), r=(.19, k.rng.uniform(.07, .11)), u=(1, 0, 0), v=(0, 1, 0)) for j in range(n)] + [dict(c=(x, .03, 1.65), r=(.19, .06), u=(1, 0, 0), v=(0, 1, 0))], n=6)
        m = 9 if not lod else 5
        for j in range(m):   # stalks; each clump vanishes as the field is reaped
            z = -1.5 + 3.0 * j / (m - 1) + k.rng.uniform(-.06, .06)
            k.part_(max(.03, min(.97, (i * m + j + k.rng.uniform(-9, 9)) / (rows * m))), CROP, (x, .08, z))
            for q in range(3 if not lod else 2):
                a = k.rng.uniform(0, 3.14)
                h = k.rng.uniform(.62, .82)
                dx, dz = math.cos(a) * .13, math.sin(a) * .13
                xx, zz = x + k.rng.uniform(-.07, .07), z + k.rng.uniform(-.07, .07)
                c0, c1 = Tint(0x8d8a3a, 'none'), k.tone(Tint(0xdcb450, 'none'), .10)
                k.set(c1, LEAF)
                ids = [k.vert((xx - dx, .08, zz - dz), color=c0), k.vert((xx + dx, .08, zz + dz), color=c0), k.vert((xx + dx * 1.7, h, zz + dz * 1.7)), k.vert((xx - dx * 1.3, h * .95, zz - dz * 1.3))]
                k.face(*ids), k.face(*reversed(ids))
    k.fence((-1.85, -1.85), (1.85, -1.85), .5, .85), k.fence((-1.85, -1.85), (-1.85, 1.85), .5, .88), k.fence((1.85, -1.85), (1.85, 1.85), .5, .9)
    k.part_(.95).set(BEAM2, PLAIN).tube((1.55, 0, -1.5), (1.55, 1.35, -1.5), .04, .04, n=5), k.box((1.55, 1.0, -1.5), (.9, .05, .05))
    k.set(WHITE, TEAM).loft([dict(c=(1.55, .62, -1.5), r=(.20, .13)), dict(c=(1.55, 1.05, -1.5), r=(.17, .12))], n=7), k.set(HAY, PLAIN).ball((1.55, 1.28, -1.5), .13, n=7, m=4), k.set(0x8a6a3c).loft([dict(c=(1.55, 1.36, -1.5), r=.24), dict(c=(1.55, 1.39, -1.5), r=.13), dict(c=(1.55, 1.52, -1.5), r=.09)], n=8)
    return k


def mill(lod):
    k = Kit(lod, 91)
    k.base(2.9, 2.9, .24)
    r = lambda y: 1.12 - .30 * (y - .24) / 3.0
    ys = [.24, 1.0, 1.75, 2.5, 3.24]
    for i in range(4):
        k.part_(.10 + .10 * i).set(k.tone(STONE if i < 1 else PLASTER, .03), PLAIN)
        k.loft([dict(c=(0, ys[i], 0), r=r(ys[i])), dict(c=(0, ys[i + 1], 0), r=r(ys[i + 1]))], n=12, cap0=False, cap1=i == 3)
        k.set(BEAM).loft([dict(c=(0, ys[i + 1] - .05, 0), r=r(ys[i + 1]) + .04), dict(c=(0, ys[i + 1] + .05, 0), r=r(ys[i + 1]) + .04)], n=12)
    k.part_(.55).set(BEAM, PLAIN).box((0, .85, 1.03), (.80, 1.25, .16)), k.set(DARK).box((0, .82, 1.09), (.60, 1.12, .08))
    k.part_(.62, DOOR, (.29, .24, 1.13)).set(PLANK, PLAIN).box((0, .80, 1.14), (.57, 1.08, .05))
    for a in (90, -90, 0):
        q = ry(a)
        c = q @ np.array([0, 2.1, r(2.1) - .01])
        k.part_(.6).set(BEAM, PLAIN).box(c, (.46, .52, .10), rot=q), k.set(DARK).box(c * 1.02, (.32, .38, .08), rot=q)
    k.part_(.64).set(THATCH, PLAIN)
    k.loft([dict(c=(0, 3.20, 0), r=1.12), dict(c=(0, 3.35, 0), r=1.05), dict(c=(0, 4.0, 0), r=.62), dict(c=(0, 4.55, 0), r=.06)], n=12)
    k.set(WHITE, TEAM).ball((0, 4.55, 0), .13, n=7, m=4)
    k.part_(.72).set(BEAM, PLAIN).tube((0, 3.05, .5), (0, 3.12, 1.48), .11, .09, n=7)
    piv = (0, 3.12, 1.45)
    k.part_(.78, SAIL, piv).set(BEAM, PLAIN).tube((0, 3.12, 1.38), (0, 3.12, 1.60), .15, .13, n=8)
    for a in range(4):
        q = rz(a * 90 + 20)
        O = np.array(piv)
        L = lambda x, y, z=0: tuple(O + q @ np.array([x, y, z]))
        k.set(BEAM2, PLAIN).tube(L(0, .05), L(0, 2.15), .045, .03, n=5)
        k.set(PLANK)
        for y in (.55, .95, 1.35, 1.75, 2.12):
            k.tube(L(-.02, y), L(.50, y), .02, .02, n=4)
        k.set(0xeadfc2 if a % 2 == 0 else WHITE, PLAIN if a % 2 == 0 else TEAM)
        k.quad(L(.04, .50, .02), L(.49, .50, .05), L(.49, 2.12, .05), L(.04, 2.12, .02), two=True)
    k.sack(1.15, 1.15), k.sack(1.45, .85, 0, .9), k.sack(1.25, .95, .32, .8), k.crate(-1.3, 1.1, 0, .42, 25)
    k.scaffold(2.3, 2.3, 3.0)
    return k


def workshop(lod):
    k = Kit(lod, 101)
    k.base(5.2, 3.0, .20, z=-1.05)
    k.frame(4.7, 2.5, .20, 2.15, z=-1.1, birth=.10, bays=3, dbays=2, fill=PLANK, braces=True, windows=(('left', 0, 1.4, .5, .5), ('right', 0, 1.4, .5, .5)))
    k.part_(.46).set(DARK, PLAIN).box((.55, 1.05, .20), (2.6, 1.65, .08))
    k.set(BEAM).box((.55, 1.95, .24), (2.9, .16, .2)), k.box((-.80, 1.1, .24), (.14, 1.8, .2)), k.box((1.9, 1.1, .24), (.14, 1.8, .2))
    k.gable(4.7, 2.8, 2.15, 1.3, z=-1.1, birth=.56, color=SHINGLE, courses=5)
    k.part_(.86).set(BEAM2, PLAIN).box((-1.3, .55, 1.35), (2.0, .10, .70))
    for x in (-2.15, -.45):
        for z in (1.1, 1.6):
            k.box((x, .27, z), (.09, .54, .09))
    for s in (-.6, 0, .55):
        k.set(k.tone(PLANK, .1)).box((-1.3 + s, .64, 1.35), (.34, .08, .62))
    for x, z, ln in ((1.4, 1.9, 0), (.75, 2.05, 0)):       # wheels
        k.part_(.9).set(k.tone(PLANK), PLAIN)
        k.loft([dict(c=(x, .42, z), r=.42, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(x, .42, z + .09), r=.42, u=(1, 0, 0), v=(0, 1, 0))], n=13)
        k.set(BEAM)
        for a in (0, 60, 120):
            k.box((x, .42, z + .10), (.07, .78, .04), rot=rz(a))
        k.set(IRON, METAL).ball((x, .42, z + .1), .08, n=6, m=3)
    k.logs(2.2, .9, 0, 2, 1.7, .17, 90, .88)
    k.part_(.94).set(STONE_D, PLAIN).box((.35, .25, .85), (.45, .5, .35)), k.set(IRON, METAL).box((.35, .60, .85), (.52, .20, .22)), k.box((.68, .62, .85), (.24, .10, .12))
    k.part_(.7).set(STONE, PLAIN).box((-1.75, 1.9, -1.5), (.62, 3.6, .62), taper=(.72, .72)), k.set(DARK).box((-1.75, 3.71, -1.5), (.28, .03, .28))
    k.flag(2.45, .35, 0, 3.4), k.banner(-1.6, 1.95, .20, .55, 1.1)
    k.scaffold(4.8, 2.6, 2.6)
    return k


def market(lod):
    k = Kit(lod, 111)
    k.part_(0).set(0x9a8a6a, PLAIN).box((0, .03, 0), (5.3, .06, 5.3))
    k.part_(.04).set(k.tone(STONE), PLAIN)
    for i in range(16 if not lod else 6):
        k.set(k.tone(STONE, .1)).box((k.rng.uniform(-2.3, 2.3), .06, k.rng.uniform(-2.3, 2.3)), (k.rng.uniform(.3, .6), .05, k.rng.uniform(.3, .6)), rot=ry(k.rng.uniform(0, 90)))

    def stall(x, z, rot, b, goods):
        keep = k.xf
        k.xf = keep @ T(x, 0, z, ry(rot))
        for i, (px, pz) in enumerate(((-.95, -.6), (.95, -.6), (-.95, .6), (.95, .6))):
            k.post(px, pz, 0, 1.9 if pz < 0 else 1.55, .055, b + .02 * i, BEAM2)
        k.part_(b + .12).set(PLANK, PLAIN).box((0, .62, .32), (2.0, .08, .75)), k.set(shade(PLANK, .8)).box((0, .32, .64), (1.95, .55, .05))
        n = 7
        for i in range(n):
            x0, x1 = -1.1 + 2.2 * i / n, -1.1 + 2.2 * (i + 1) / n
            k.set(WHITE if i % 2 == 0 else 0xf1e6cc, TEAM if i % 2 == 0 else PLAIN)
            k.quad((x0, 1.55, .82), (x1, 1.55, .82), (x1, 1.98, -.72), (x0, 1.98, -.72), two=True)
            k.quad((x0, 1.36, .85), (x1, 1.36, .85), (x1, 1.55, .82), (x0, 1.55, .82), two=True)
        k.part_(b + .3)
        for i in range(10 if not lod else 5):
            k.set(k.tone(goods[i % len(goods)], .1), PLAIN).ball((-.8 + 1.6 * (i % 5) / 4, .74, .18 + .28 * (i // 5)), (.13, .11, .13), n=6, m=3)
        k.xf = keep
    stall(-1.35, -1.3, 0, .15, (0xc0392b, 0xd9a43b, 0x7fa03c))
    stall(1.45, -1.2, -12, .28, (0x8f5fae, 0xc78a3a, 0xd7c08a))
    stall(-1.35, 1.35, 10, .41, (0xe2c25b, 0xb98a5a, 0xa94c3a))
    # well in the square
    k.part_(.7).set(STONE, PLAIN).loft([dict(c=(1.35, 0, 1.35), r=.58), dict(c=(1.35, .55, 1.35), r=.55), dict(c=(1.35, .55, 1.35), r=.40), dict(c=(1.35, .30, 1.35), r=.40)], n=11, cap0=False)
    k.set(0x3f6d80).tube((1.35, .3, 1.35), (1.35, .31, 1.35), .4, .4, n=11)
    k.post(.85, 1.35, .3, 1.65, .05, .74), k.post(1.85, 1.35, .3, 1.65, .05, .75)
    k.gable(1.1, .95, 1.65, .5, x=1.35, z=1.35, birth=.6, courses=2, over=.15, ends=False, thick=.08)
    k.barrel(2.35, .3), k.crate(.1, -2.2, 0, .45, 15), k.crate(.3, -1.75, 0, .35, 40), k.sack(-2.35, .1), k.sack(-2.2, .4, 0, .85), k.barrel(.0, 2.3, 0, .9)
    k.flag(0, 0, 0, 3.9, size=(1.15, .6))
    return k


def tower(lod):
    k = Kit(lod, 121)
    k.base(1.85, 1.85, .26)
    k.frame(1.45, 1.45, .26, 3.3, birth=.10, bays=2, dbays=2, fill=STONE, stone=True, door=('front', 0, .5, .95), windows=(('front', 0, 2.3, .16, .6), ('left', 0, 2.3, .16, .6), ('right', 0, 2.3, .16, .6)))
    k.part_(.5).set(BEAM, PLAIN).box((0, 3.36, 0), (1.95, .16, 1.95))
    for s in (1, -1):
        for q in (-.6, .6):
            k.box((q, 3.12, s * .80), (.12, .40, .12), rot=rx(s * 35)), k.box((s * .80, 3.12, q), (.12, .40, .12), rot=rz(-s * 35))
    for i, (x, z, w, d) in enumerate(((0, .90, 1.9, .10), (0, -.90, 1.9, .10), (.90, 0, .10, 1.9), (-.90, 0, .10, 1.9))):
        k.part_(.56 + .02 * i).set(k.tone(PLANK), PLAIN).box((x, 3.72, z), (w, .60, d))
    for i, (x, z) in enumerate(((-.82, -.82), (.82, -.82), (.82, .82), (-.82, .82))):
        k.post(x, z, 3.4, 4.75, .06, .6 + .01 * i)
    k.part_(.74).set(SHINGLE, PLAIN).loft([dict(c=(0, 4.72, 0), r=(1.25, 1.25), sq=30), dict(c=(0, 4.80, 0), r=(1.22, 1.22), sq=30), dict(c=(0, 5.8, 0), r=(.05, .05), sq=30)], n=8, power=6)
    k.set(WHITE, TEAM).box((0, 4.72, 0), (2.42, .12, 2.42))
    k.part_(.9).set(BRASS, METAL).loft([dict(c=(0, 4.0, 0), r=.10), dict(c=(0, 4.2, 0), r=.24)], n=8, cap1=False), k.set(0xffb84a, GLOW).ball((0, 4.25, 0), (.15, .18, .15), n=6, m=3)
    k.flag(0, 0, 5.7, 1.0, size=(.75, .4))
    k.banner(0, 3.35, .74, .5, 1.0)
    k.scaffold(1.5, 1.5, 3.4)
    return k


def wall(lod, links=(1, 1)):
    """One tile of palisade, running along X; the renderer turns it and picks the corner variant."""
    k = Kit(lod, 131)
    n = 7
    for i in range(n):
        x = -1 + 2 * (i + .5) / n
        h = k.rng.uniform(1.75, 2.0)
        k.part_(.06 + .11 * i).set(k.tone(0x86603a, .12), PLAIN)
        k.loft([dict(c=(x, -.1, 0), r=.158), dict(c=(x, h - .28, 0), r=.150), dict(c=(x, h, 0), r=.02)], n=7, cap0=False)
    k.part_(.9).set(BEAM, PLAIN).box((0, .55, -.17), (2.0, .13, .09)), k.box((0, 1.35, -.17), (2.0, .13, .09))
    k.set(ROPE)
    for x in (-.7, 0, .7):
        k.box((x, 1.35, 0), (.05, .16, .36))
    return k


def wallhalf(lod):
    """From the middle of a tile to its +X edge: joins corners and ends to their neighbours."""
    k = Kit(lod, 134)
    for i in range(4):
        x = (i + .5) / 4
        h = k.rng.uniform(1.75, 2.0)
        k.part_(.06 + .2 * i).set(k.tone(0x86603a, .12), PLAIN)
        k.loft([dict(c=(x, -.1, 0), r=.148), dict(c=(x, h - .28, 0), r=.140), dict(c=(x, h, 0), r=.02)], n=7, cap0=False)
    k.part_(.9).set(BEAM, PLAIN).box((.5, .55, -.17), (1.0, .13, .09)), k.box((.5, 1.35, -.17), (1.0, .13, .09))
    return k


def wallpost(lod):
    """Corner or end of a palisade: a thick bundle that joins runs in any direction."""
    k = Kit(lod, 132)
    for i in range(6):
        a = i / 6 * 2 * math.pi
        k.part_(.06 + .1 * i).set(k.tone(0x7c5836, .12), PLAIN)
        x, z = math.cos(a) * .24, math.sin(a) * .24
        h = 2.05 + .12 * (i % 2)
        k.loft([dict(c=(x, -.1, z), r=.16), dict(c=(x, h - .28, z), r=.152), dict(c=(x, h, z), r=.02)], n=7, cap0=False)
    k.part_(.9).set(ROPE, PLAIN)
    for y in (.6, 1.45):
        k.loft([dict(c=(0, y - .06, 0), r=.41), dict(c=(0, y + .06, 0), r=.41)], n=10)
    k.part_(.95).set(WHITE, TEAM).loft([dict(c=(0, 2.16, 0), r=.10), dict(c=(0, 2.32, 0), r=.02)], n=6)
    return k


def gate(lod):
    k = Kit(lod, 133)
    for i, s in enumerate((1, -1)):
        k.part_(.08 + .05 * i).set(k.tone(BEAM, .05), PLAIN).box((s * .86, 1.35, 0), (.28, 2.9, .34))
        k.part_(.55 + .1 * i, DOOR, (s * .72, 0, 0)).set(k.tone(PLANK, .06), PLAIN)
        for j in range(3):
            k.set(k.tone(PLANK, .12)).box((s * (.12 + .235 * j), 1.0, 0), (.225, 1.85, .09))
        k.set(IRON, METAL)
        for y in (.45, 1.5):
            k.box((s * .36, y, .055), (.68, .08, .03)), k.box((s * .36, y, -.055), (.68, .08, .03))
    k.part_(.35).set(BEAM, PLAIN).box((0, 2.35, 0), (2.0, .20, .42)), k.box((0, 2.75, 0), (2.0, .12, .5))
    k.gable(2.0, .8, 2.80, .45, birth=.62, courses=2, over=.12, ends=False, thick=.08, color=SHINGLE)
    k.banner(0, 2.72, .22, .5, .55), k.banner(0, 2.72, -.22, .5, .55, 180)
    return k


def sitebell(lod):
    """The old bell in the middle of the land: four crooked posts on a round of stone, and ivy."""
    k = Kit(lod, 151)
    for i, (r, h) in enumerate(((1.75, .20), (1.35, .40))):
        k.part_(0).set(k.tone(STONE, .05), PLAIN).loft([dict(c=(0, h - .20, 0), r=r), dict(c=(0, h, 0), r=r - .05)], n=12 if not lod else 8)
    if not lod:
        for i in range(12):
            a = math.pi * 2 * i / 12
            k.set(k.tone(STONE_D, .14), PLAIN).box((math.sin(a) * 1.70, .11, math.cos(a) * 1.70), (.62, .20, .20), rot=ry(math.degrees(a)))
    for x in (-.78, .78):
        for z in (-.70, .70):
            k.set(k.tone(BEAM, .08)).tube((x, .35, z), (x * .72, 3.05, z * .72), .13, .10, n=6)
    k.set(BEAM2)
    for s in (1, -1):
        k.box((0, 1.10, s * .66), (1.36, .11, .11)), k.box((s * .73, 1.55, 0), (.11, .11, 1.26))
        k.box((0, 2.98, s * .51), (1.5, .15, .15)), k.box((s * .57, 3.05, 0), (.15, .15, 1.35))
    k.tube((-.75, 2.80, 0), (.75, 2.80, 0), .09, .09, n=6)
    k.set(BRASS, METAL).loft([dict(c=(0, 1.72, 0), r=.52), dict(c=(0, 1.80, 0), r=.47), dict(c=(0, 2.10, 0), r=.34), dict(c=(0, 2.42, 0), r=.27), dict(c=(0, 2.60, 0), r=.10)], n=12 if not lod else 8)
    k.set(DARK, PLAIN).ball((0, 1.70, 0), .10, n=6, m=3), k.set(ROPE).tube((0, 1.66, 0), (.16, .75, .10), .025, .025, n=4)
    k.set(SHINGLE).loft([dict(c=(0, 3.02, 0), r=(1.15, 1.10), sq=30), dict(c=(0, 3.12, 0), r=(1.10, 1.05), sq=30), dict(c=(.05, 4.05, 0), r=(.06, .06), sq=30)], n=8, power=6)
    k.set(WHITE, TEAM).box((0, 3.06, 0), (2.16, .10, 2.06))
    k.set(0x55793a, LEAF).ball((-.80, .95, -.72), (.20, .55, .20), n=6, m=4), k.ball((.95, .42, .62), (.34, .18, .28), n=6, m=3)
    k.flag(.05, 0, 3.95, .95, size=(.8, .42))
    return k


def sitetoll(lod):
    """The toll house: a small timbered house, a striped bar across the road and the chest where the coins go."""
    k = Kit(lod, 152)
    k.base(2.5, 2.2, .20, x=-.45, z=-.45)
    k.frame(2.05, 1.75, .20, 1.85, x=-.45, z=-.45, birth=0, bays=2, dbays=2, door=('front', -.35, .60, 1.20), windows=(('front', .55, 1.15, .42, .46), ('right', 0, 1.15, .34, .42)))
    k.gable(2.05, 1.75, 1.85, .95, x=-.45, z=-.45, birth=0, courses=3, over=.18, color=SHINGLE, thick=.10, fill=PLASTER)
    k.hearth(-1.05, -.85, 2.0, 3.15, .36, birth=0)
    k.part_(0).set(BEAM, PLAIN).box((1.35, .60, 1.25), (.20, 1.2, .20)), k.box((-1.50, .55, 1.25), (.16, 1.1, .16))
    n = 7 if not lod else 5
    for i in range(n):
        a, b = -1.55 + 3.0 * i / n, -1.55 + 3.0 * (i + 1) / n
        k.set(WHITE, TEAM if i % 2 else PLAIN).box(((a + b) / 2, 1.08, 1.25), (b - a, .11, .11))
    k.set(STONE_D, PLAIN).box((1.62, 1.08, 1.25), (.32, .36, .30), bevel=.04)
    k.set(PLANK).box((1.25, .30, .20), (.70, .42, .46), bevel=.02), k.set(IRON, METAL).box((1.25, .34, .20), (.12, .46, .50)), k.box((1.25, .53, .20), (.74, .04, .50))
    k.set(0xf0c64e, METAL).ball((1.25, .55, .20), (.26, .10, .16), n=7, m=3)
    k.banner(.75, 1.72, .46, .46, .95, birth=0)
    k.flag(-1.50, -1.35, 0, 3.7, birth=0, size=(.8, .42))
    return k


BUILDINGS = dict(sitebell=sitebell, sitetoll=sitetoll, towncenter=towncenter, house=house, house2=lambda l: house(l, 1), barracks=barracks, archery=archery, stable=stable, lumbercamp=lumbercamp,
                 miningcamp=miningcamp, farm=farm, mill=mill, workshop=workshop, market=market, tower=tower, wall=wall, wallhalf=wallhalf, wallpost=wallpost, gate=gate)
