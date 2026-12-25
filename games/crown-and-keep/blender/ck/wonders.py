"""The monuments: one for each people, three tiles wide, front towards +Z. Raised piece by piece like every other building."""
import math
from .geo import PLAIN, TEAM, GLOW, METAL, TEAMDARK, LEAF, shade
from .kit import (Kit, T, SWAY, BEAM, BEAM2, PLANK, THATCH, STONE, STONE_D, SHINGLE, IRON, STEEL, BRASS, ROPE, DARK, WHITE)
from .rig import rx, ry, rz

GOLD = 0xe2b03c
MARBLE = 0xe4ddcc


def ring(k, rows, n=14, x=0, z=0, **kw):
    """Stack of (y, r) circles."""
    k.loft([dict(c=(x, y, z), r=r) for y, r in rows], n=n, **kw)


def around(n, r, x=0, z=0, start=0):
    for i in range(n):
        a = 2 * math.pi * i / n + math.radians(start)
        yield i, x + math.cos(a) * r, z + math.sin(a) * r, math.degrees(a)


def steps(k, tone=STONE, n=3, r=2.75, h=.17, birth=0.0, sides=16):
    for i in range(n):
        k.part_(birth + .05 * i).set(k.tone(tone, .05), PLAIN)
        ring(k, [(h * i, r - .28 * i), (h * (i + 1), r - .28 * i - .03)], n=sides)
    return h * n


def crown(lod):
    """The founder on a plinth, sword on the ground."""
    k = Kit(lod, 201)
    y = steps(k)
    k.part_(.18).set(MARBLE, PLAIN).box((0, y + .15, 0), (2.0, .30, 2.0), bevel=.05)
    k.part_(.26).set(k.tone(MARBLE), PLAIN).box((0, y + .95, 0), (1.5, 1.35, 1.5), taper=(.92, .92), bevel=.05)
    k.part_(.36).set(MARBLE, PLAIN).box((0, y + 1.72, 0), (1.75, .20, 1.75), bevel=.05)
    k.banner(0, y + 1.55, .74, .75, 1.15, birth=.9)
    b = y + 1.82
    bronze = 0x9c7a48
    k.part_(.46).set(bronze, METAL)
    for s in (1, -1):
        k.loft([dict(c=(s * .19, b, .02), r=(.15, .20)), dict(c=(s * .19, b + .20, 0), r=(.13, .14)), dict(c=(s * .17, b + .95, 0), r=(.17, .18))], n=8)
    k.part_(.56).set(bronze, METAL)
    k.loft([dict(c=(0, b + .80, 0), r=(.42, .32)), dict(c=(0, b + 1.15, 0), r=(.33, .25)), dict(c=(0, b + 1.62, 0), r=(.44, .29)), dict(c=(0, b + 1.85, 0), r=(.26, .20))], n=10)
    for s in (1, -1):
        k.tube((s * .44, b + 1.68, 0), (s * .46, b + 1.25, .20), .13, .11, n=7), k.tube((s * .46, b + 1.25, .20), (s * .07, b + 1.12, .52), .11, .08, n=7)
    k.part_(.66).set(shade(bronze, 1.08), METAL).ball((0, b + 2.08, .02), (.20, .24, .21), n=10, m=6)
    k.part_(.72).set(WHITE, TEAMDARK)
    k.loft([dict(c=(0, b + 1.80, -.16), r=(.34, .08)), dict(c=(0, b + 1.0, -.38), r=(.55, .09)), dict(c=(0, b + .10, -.52), r=(.68, .08))], n=9)
    k.part_(.78).set(STEEL, METAL).box((0, b + .55, .56), (.11, 1.05, .035)), k.set(GOLD).box((0, b + 1.08, .56), (.42, .07, .07)), k.tube((0, b + 1.08, .56), (0, b + 1.32, .56), .04, .04, n=6)
    k.part_(.84).set(GOLD, METAL)
    ring(k, [(b + 2.20, .22), (b + 2.28, .235)], n=10)
    for _, x, z, _a in around(6, .22):
        k.tube((x, b + 2.26, z), (x * 1.15, b + 2.46, z * 1.15), .045, .008, n=4)
    for i, x, z, _a in around(4, 2.25, start=45):
        k.part_(.88 + .01 * i).set(k.tone(STONE), PLAIN)
        ring(k, [(.30, .20), (.95, .14), (1.02, .24), (1.12, .25)], n=8, x=x, z=z)
        k.set(0xffb347, GLOW).ball((x, 1.20, z), (.13, .17, .13), n=6, m=3)
    return k


def elves(lod):
    """A white tree with a moon in its branches."""
    k = Kit(lod, 202)
    k.part_(0).set(0x5e7a48, PLAIN)
    ring(k, [(0, 2.75), (.16, 2.55), (.26, 1.5)], n=16)
    for i, x, z, a in around(9, 2.35, start=10):
        k.part_(.04 + .01 * i).set(k.tone(0xcfd4cc, .06), PLAIN).box((x, .32, z), (.32, .70 + .25 * (i % 3), .24), rot=ry(-a) @ rz(k.rng.uniform(-6, 6)), taper=(.7, .7))
        k.set(0x8fe0d4, GLOW).box((x * .955, .42, z * .955), (.05, .22, .12), rot=ry(-a))
    bark = 0xe6e2d6
    k.part_(.15).set(bark, PLAIN)
    k.loft([dict(c=(0, .1, 0), r=(.95, .90)), dict(c=(.02, .55, 0), r=(.52, .50)), dict(c=(.10, 1.6, .04), r=(.40, .38)), dict(c=(-.05, 2.7, -.04), r=(.34, .33)), dict(c=(.05, 3.4, 0), r=(.24, .24))], n=11)
    for i, x, z, _a in around(6, 1.35, start=20):
        k.part_(.20 + .02 * i).set(k.tone(bark, .04), PLAIN).tube((x * .22, .62, z * .22), (x, .10, z), .19, .05, n=6)
    tips = []
    for i, x, z, _a in around(5, 1.35, start=80):
        k.part_(.40 + .03 * i).set(bark, PLAIN)
        y = 3.25 + .30 * (i % 3)
        k.tube((0, 2.5 + .12 * i, 0), (x * .55, y - .25, z * .55), .15, .10, n=6), k.tube((x * .55, y - .25, z * .55), (x, y + .30, z), .10, .04, n=5)
        tips.append((x, y + .45, z))
    for i, (x, y, z) in enumerate(tips + [(0, 4.55, 0), (.5, 4.1, -.6)]):
        k.part_(.60 + .035 * i, SWAY, (x, y, z)).set(k.tone((0xb8d3c4, 0xd0dfd0, 0x9cc4b4)[i % 3], .05), LEAF)
        k.ball((x, y, z), (.95 - .06 * (i % 2), .62, .92), n=9, m=5)
        k.ball((x + .35, y + .30, z - .2), (.55, .42, .55), n=7, m=4)
    k.part_(.9).set(0xf6f0c8, GLOW)      # the moon between the boughs
    pts = [(math.cos(math.radians(a)) * .52, math.sin(math.radians(a)) * .52) for a in range(50, 311, 26)] + [(.12 + math.cos(math.radians(a)) * .40, math.sin(math.radians(a)) * .40) for a in range(290, 69, -28)]
    k.at(T(.05, 2.55, 1.02)).plate(pts, .12, axis='z'), k.at()
    k.set(ROPE, PLAIN).tube((-.1, 3.05, 1.02), (-.1, 3.85, .85), .015, .015, n=4)
    k.banner(0, 1.7, .42, .42, .85, birth=.95)
    return k


def dwarves(lod):
    """An anvil as large as a house, with a hammer resting on it and the forge below."""
    k = Kit(lod, 203)
    k.base(5.3, 5.3, .34, tone=STONE_D)
    k.part_(.12).set(k.tone(STONE_D, .04), PLAIN).box((0, .75, 0), (3.6, .85, 3.0), taper=(.9, .9), bevel=.08)
    for s in (1, -1):
        k.part_(.18).set(k.tone(STONE), PLAIN).box((s * 1.72, .85, 1.0), (.55, 1.0, .9), taper=(.8, .8), bevel=.06)
    k.part_(.22).set(DARK, PLAIN).box((0, .72, 1.48), (1.35, .72, .10)), k.set(0xff8a2e, GLOW).box((0, .55, 1.53), (1.10, .30, .06)), k.set(0xffd06a, GLOW).box((0, .46, 1.56), (.70, .14, .04))
    iron = 0x53585e
    k.part_(.32).set(iron, METAL).box((0, 1.32, 0), (2.3, .34, 1.7), taper=(.85, .85), bevel=.06)
    k.part_(.42).set(shade(iron, 1.06), METAL)
    k.loft([dict(c=(0, 1.45, 0), r=(.95, .70)), dict(c=(0, 1.85, 0), r=(.60, .46)), dict(c=(0, 2.20, 0), r=(.95, .60))], n=10, power=5)
    k.part_(.54).set(shade(iron, 1.15), METAL).box((0, 2.52, 0), (2.4, .64, 1.35), bevel=.07)
    k.part_(.62).loft([dict(c=(1.15, 2.55, 0), r=(.55, .28), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(1.75, 2.62, 0), r=(.36, .21), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(2.45, 2.74, 0), r=(.05, .05), u=(0, 0, 1), v=(0, 1, 0))], n=10)
    k.box((-1.40, 2.62, 0), (.55, .38, 1.05), bevel=.05)
    k.part_(.66).set(GOLD, METAL).box((0, 2.52, .69), (1.3, .34, .05), bevel=.0), k.set(WHITE, TEAM).box((0, 2.52, .72), (.30, .30, .04), rot=rz(45))
    # hammer
    m = T(-.35, 2.86, .05, ry(24) @ rz(8))
    k.at(m).part_(.74).set(0x7a4d2c, PLAIN).tube((-1.65, .36, 0), (.75, .36, 0), .11, .10, n=8)
    k.set(LEATHER_ := 0x4b2f20, PLAIN)
    for x in (-1.5, -1.25, -1.0):
        k.tube((x - .06, .36, 0), (x + .06, .36, 0), .13, .13, n=8)
    k.part_(.80).set(STEEL, METAL).box((.72, .38, 0), (.72, .74, 1.45), bevel=.09)
    k.set(GOLD, METAL).box((.72, .38, .52), (.77, .79, .12)), k.box((.72, .38, -.52), (.77, .79, .12))
    k.at()
    for s in (1, -1):
        k.part_(.86).set(k.tone(STONE), PLAIN).box((s * 2.15, .95, -1.9), (.62, 1.4, .62), taper=(.8, .8), bevel=.05)
        k.set(0xff9a3a, GLOW).ball((s * 2.15, 1.78, -1.9), (.20, .28, .20), n=7, m=4)
    k.flag(2.2, 1.9, .3, 2.7), k.flag(-2.2, 1.9, .3, 2.7)
    k.sack(1.7, 2.1, .3), k.crate(-1.4, 2.2, .3, .42, 20)
    return k


def orcs(lod):
    """A drum among tusks and stakes."""
    k = Kit(lod, 204)
    k.part_(0).set(0x7a5a3e, PLAIN)
    ring(k, [(0, 2.75), (.14, 2.65)], n=15)
    k.part_(.08).set(k.tone(PLANK), PLAIN)
    for i in range(7 if not lod else 3):
        w = 4.0 / (7 if not lod else 3)
        k.set(k.tone(PLANK, .1)).box((-2.0 + w * (i + .5), .45, 0), (w - .04, .12, 3.6))
    for i, x, z, _a in around(6, 1.8, start=30):
        k.post(x, z, 0, .42, .13, .05 + .01 * i)
    k.part_(.25).set(0x8c3f2c, PLAIN)
    ring(k, [(.60, 1.15), (.95, 1.42), (1.75, 1.50), (2.50, 1.38), (2.62, 1.30)], n=16)
    k.part_(.35).set(WHITE, TEAM)
    ring(k, [(1.35, 1.50), (1.95, 1.505)], n=16, cap0=False, cap1=False)
    k.part_(.45).set(0xe6d2a6, PLAIN)
    ring(k, [(2.58, 1.42), (2.70, 1.40), (2.72, 1.2)], n=16)
    k.set(0xb3372a, PLAIN).box((0, 2.735, 0), (.95, .02, .16), rot=ry(35)), k.box((0, 2.737, 0), (.95, .02, .16), rot=ry(-35))
    for i, x, z, a in around(12 if not lod else 6, 1.47):
        k.part_(.50 + .005 * i).set(ROPE, PLAIN).tube((x, 2.55, z), (x * 1.02, 1.95, z * 1.02), .035, .035, n=4), k.tube((x * 1.02, 1.35, z * 1.02), (x * .92, .75, z * .92), .035, .035, n=4)
    for i, x, z, a in around(4, 2.25, start=45):      # tusks
        k.part_(.60 + .05 * i).set(k.tone(0xeee2c4, .04), PLAIN)
        k.tube((x, .05, z), (x * 1.10, 1.5, z * 1.10), .30, .23, n=8), k.tube((x * 1.10, 1.5, z * 1.10), (x * .98, 2.8, z * .98), .23, .14, n=8), k.tube((x * .98, 2.8, z * .98), (x * .62, 3.75, z * .62), .14, .01, n=7)
        k.set(0x6a4a33, PLAIN).tube((x * 1.02, .55, z * 1.02), (x * 1.04, .85, z * 1.04), .31, .30, n=8)
    k.part_(.82).set(0xeee2c4, PLAIN).ball((0, 1.62, 1.66), (.38, .34, .26), n=9, m=5), k.box((0, 1.34, 1.72), (.34, .24, .28), taper=(1.2, 1))
    k.set(DARK, PLAIN).box((.15, 1.62, 1.88), (.14, .12, .08)), k.box((-.15, 1.62, 1.88), (.14, .12, .08))
    k.set(0xeee2c4, PLAIN).tube((.30, 1.78, 1.62), (.85, 2.15, 1.66), .10, .01, n=6), k.tube((-.30, 1.78, 1.62), (-.85, 2.15, 1.66), .10, .01, n=6)
    for s in (1, -1):
        k.part_(.90).set(0x7a4d2c, PLAIN).tube((s * .25, 2.78, -.9), (s * 1.05, 2.86, .55), .06, .06, n=6), k.set(0xd8c39a).ball((s * 1.05, 2.90, .55), .17, n=7, m=4)
    k.flag(-2.3, -.1, 0, 3.4), k.flag(2.3, -.1, 0, 3.4)
    return k


def cap_(k, x, z, y0, y1, r, birth, tone=None, lean=0.0, dots=8):
    """A mushroom."""
    k.part_(birth).set(0xefe5cd, PLAIN)
    k.loft([dict(c=(x, y0, z), r=r * .42), dict(c=(x + lean * .4, (y0 + y1) / 2, z), r=r * .28), dict(c=(x + lean, y1, z), r=r * .34)], n=11)
    k.part_(birth + .10).set(0xf4ead4, PLAIN)
    ring(k, [(y1 + .04, r * .3), (y1 - .02, r * .96)], n=15, x=x + lean, z=z, cap1=False)
    k.set(*((WHITE, TEAM) if tone is None else (tone, PLAIN)))
    ring(k, [(y1 - .04, r), (y1 + r * .28, r * .95), (y1 + r * .55, r * .68), (y1 + r * .72, r * .32), (y1 + r * .76, .03)], n=15, x=x + lean, z=z, cap0=False)
    k.part_(birth + .15).set(0xfbf6e8, PLAIN)
    for i in range(dots if not k.lod else dots // 2):
        a, t = i * 2.4, (.30, .50, .66)[i % 3]
        rr = r * (.95, .74, .42)[i % 3]
        k.ball((x + lean + math.cos(a) * rr, y1 + r * t, z + math.sin(a) * rr), (r * .13, r * .09, r * .13), n=7, m=3)


def fungi(lod):
    k = Kit(lod, 205)
    k.part_(0).set(0x5b6b3c, PLAIN)
    ring(k, [(0, 2.75), (.20, 2.5), (.28, 1.4)], n=16)
    cap_(k, 0, -.25, .15, 2.55, 2.15, .10)
    # a door, windows and a stair winding round the stalk
    k.part_(.40).set(BEAM, PLAIN)
    k.loft([dict(c=(0, .85, .40), r=(.44, .62), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, .85, .72), r=(.42, .60), u=(1, 0, 0), v=(0, 1, 0))], n=12)
    k.set(k.tone(PLANK), PLAIN).loft([dict(c=(0, .85, .70), r=(.34, .52), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, .85, .76), r=(.33, .51), u=(1, 0, 0), v=(0, 1, 0))], n=12)
    k.set(BRASS, METAL).ball((.20, .85, .79), .05, n=6, m=3)
    for x, y in ((-.32, 1.75), (.28, 2.05)):
        k.part_(.46).set(BEAM, PLAIN).ball((x, y, .28), (.21, .21, .16), n=9, m=4), k.set(0xffd98a, GLOW).ball((x, y, .36), (.15, .15, .11), n=8, m=4)
    cap_(k, 1.75, 1.05, .10, 1.15, .85, .50, 0xc98d4a, .05, 5)
    cap_(k, -1.85, .85, .10, .85, .70, .58, 0x8f6aa8, -.05, 5)
    cap_(k, -1.45, -1.75, .10, 1.35, .75, .64, None, -.1, 5)
    cap_(k, 1.95, -1.35, .10, .70, .55, .70, 0xd8b25a, .04, 4)
    for i, x, z, _a in around(7, 2.2, start=100):
        k.part_(.80 + .015 * i).set(0x9fe6c0, GLOW).ball((x, .42, z), (.09, .07, .09), n=6, m=3), k.set(0xefe5cd, PLAIN).tube((x, .15, z), (x, .40, z), .035, .03, n=5)
    k.fence((.6, 2.45), (1.6, 2.2), .4), k.fence((-.6, 2.45), (-1.6, 2.2), .4)
    return k


def salso(lod):
    """The baths: a colonnade in warm stone and glazed tiles, two domed towers and a steaming pool."""
    k = Kit(lod, 206)
    warm, tile, green = 0xe6cfa0, 0x3f8f8c, 0x6fb0a0
    k.base(5.5, 4.0, .30, z=-.65, tone=0xd3c3a0)
    k.part_(.10).set(warm, PLAIN).box((0, 1.15, -1.1), (4.7, 1.75, 2.7), bevel=.04)
    for i in range(3):    # broad steps to the entrance
        k.part_(.14 + .02 * i).set(k.tone(0xe0d4b8, .04), PLAIN).box((0, .10 + .1 * i, 1.05 - .22 * i), (2.0, .20, .34))
    k.part_(.24).set(DARK, PLAIN).box((0, 1.05, .22), (1.15, 1.35, .10))
    k.loft([dict(c=(0, 1.70, .16), r=.57, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.70, .272), r=.57, u=(1, 0, 0), v=(0, 1, 0))], n=14)
    k.part_(.28).set(GOLD, METAL)
    n = 9
    for i in range(n):    # golden rays over the door
        a = math.radians(180 * (i + .5) / n)
        k.box((math.cos(a) * .76, 1.70 + math.sin(a) * .76, .28), (.07, .30, .06), rot=rz(math.degrees(a) - 90))
    for i, x in enumerate((-1.95, -1.3, 1.3, 1.95)):      # windows with coloured panes
        k.part_(.32 + .01 * i).set(tile, PLAIN).box((x, 1.15, .27), (.46, 1.10, .06)), k.set(DARK).box((x, 1.10, .30), (.30, .86, .05)), k.set(0x8fd0cc, GLOW).box((x, 1.36, .325), (.24, .26, .03))
    for i, x in enumerate((-2.28, -1.62, -.86, .86, 1.62, 2.28)):
        k.part_(.36 + .015 * i).set(k.tone(MARBLE, .03), PLAIN)
        ring(k, [(.30, .15), (.42, .11), (1.78, .095), (1.90, .15)], n=9, x=x, z=.42)
    k.part_(.48).set(MARBLE, PLAIN).box((0, 2.00, -1.0), (5.1, .20, 3.15), bevel=.03)
    k.part_(.50).set(tile, PLAIN).box((0, 2.20, -1.0), (4.9, .22, 2.95))
    k.set(GOLD, METAL)
    for i in range(13 if not lod else 6):
        x = -2.25 + 4.5 * i / (12 if not lod else 5)
        k.box((x, 2.20, .485), (.13, .13, .03), rot=rz(45))
    k.part_(.55).set(warm, PLAIN).box((0, 2.75, -1.0), (2.2, .95, 1.8), bevel=.04)
    k.part_(.60).set(DARK, PLAIN).box((0, 2.75, -.08), (1.3, .5, .05)), k.set(MARBLE, PLAIN)
    for x in (-.65, -.22, .22, .65):
        ring(k, [(2.48, .07), (3.02, .06)], n=7, x=x, z=-.02)
    k.part_(.64).set(tile, PLAIN).box((0, 3.26, -1.0), (2.5, .14, 2.1)), k.part_(.68).set(WHITE, TEAM)
    k.loft([dict(c=(0, 3.33, -1.0), r=(1.10, .90)), dict(c=(0, 3.62, -1.0), r=(1.0, .82)), dict(c=(0, 3.95, -1.0), r=(.62, .52)), dict(c=(0, 4.10, -1.0), r=(.10, .10))], n=14)
    k.set(GOLD, METAL).tube((0, 4.05, -1.0), (0, 4.45, -1.0), .05, .01, n=6)
    for s in (1, -1):       # side towers
        x, z = s * 2.05, -1.0
        k.part_(.58).set(k.tone(warm, .03), PLAIN).box((x, 2.75, z), (.95, .95, .95), bevel=.04)
        k.set(DARK, PLAIN).box((x, 2.78, z + .47), (.34, .55, .04)), k.box((x + s * .47, 2.78, z), (.04, .55, .34))
        k.part_(.66).set(tile, PLAIN).box((x, 3.27, z), (1.12, .13, 1.12))
        k.part_(.72).set(green, METAL)
        ring(k, [(3.33, .46), (3.50, .52), (3.72, .44), (3.92, .20), (4.02, .05)], n=12, x=x, z=z)
        k.set(GOLD, METAL).tube((x, 3.98, z), (x, 4.32, z), .04, .008, n=5), k.ball((x, 4.10, z), .07, n=6, m=3)
    # the pool
    k.part_(.78).set(MARBLE, PLAIN)
    ring(k, [(0, .92), (.34, .92), (.36, .80), (.22, .78)], n=16, z=2.05, cap1=False)
    k.set(0x67c3c0, GLOW), ring(k, [(.24, .80), (.25, .80)], n=16, z=2.05)
    k.part_(.84).set(MARBLE, PLAIN)
    ring(k, [(.2, .13), (.70, .09), (.78, .38), (.84, .40)], n=11, z=2.05), k.set(0x9fe0dc, GLOW), ring(k, [(.84, .34), (.86, .33)], n=11, z=2.05)
    ring(k, [(.86, .06), (1.12, .015)], n=6, z=2.05)
    for s in (1, -1):       # deck chairs, of course
        k.part_(.9).set(BEAM2, PLAIN).box((s * 1.85, .22, 2.0), (.50, .06, .9)), k.box((s * 1.85, .10, 2.35), (.46, .2, .05)), k.box((s * 1.85, .10, 1.7), (.46, .2, .05))
        k.set(WHITE, TEAM).box((s * 1.85, .27, 2.1), (.42, .05, .70)), k.box((s * 1.85, .45, 1.58), (.42, .05, .55), rot=rx(48))
    k.flag(-2.55, 1.15, 0, 2.7), k.flag(2.55, 1.15, 0, 2.7)
    return k


def fidenza(lod):
    """The cathedral of the Borgo: two towers, three portals and a pair of crouching lions."""
    k = Kit(lod, 207)
    sand, brick, roof = 0xd9c49a, 0xb98864, 0xa4553a
    k.base(4.6, 5.3, .26, tone=0xc9b78f)
    k.part_(.10).set(brick, PLAIN).box((0, 1.35, -.55), (3.0, 2.25, 3.9), bevel=.03)
    k.part_(.30).set(k.tone(brick, .03), PLAIN).box((0, 2.95, -.55), (1.6, 1.0, 3.9))
    for s in (1, -1):
        k.part_(.42 if s > 0 else .44).set(roof, PLAIN)      # aisles
        k.face(*[k.vert(q) for q in ((s * 1.68, 2.40, 1.35), (s * 1.68, 2.40, -2.55), (s * .72, 3.05, -2.55), (s * .72, 3.05, 1.35))][::s])
        k.face(*[k.vert(q) for q in ((s * 1.68, 2.30, 1.35), (s * 1.68, 2.30, -2.55), (s * 1.68, 2.40, -2.55), (s * 1.68, 2.40, 1.35))][::s])
        for i in range(4 if not lod else 2):
            z = -2.0 + 3.0 * i / (3 if not lod else 1)
            k.part_(.24).set(sand, PLAIN).box((s * 1.55, 1.25, z), (.18, 2.0, .28), taper=(.6, 1)), k.set(DARK).box((s * 1.51, 1.55, z + .5), (.03, .75, .24))
    k.gable(3.9, 1.75, 3.45, .62, z=-.55, rot=90, over=.06, birth=.50, color=roof, courses=3, trim=False, thick=.08, ends=False)
    k.part_(.40).set(sand, PLAIN)
    for z in (1.38, -2.49):
        for pts in ([(-.86, 0), (.86, 0), (0, .66)],):
            k.at(T(0, 3.43, z)).plate(pts, .08, axis='z')
    k.at()
    k.part_(.36).set(sand, PLAIN)                                       # apse
    k.loft([dict(c=(0, .2, -2.45), r=.85), dict(c=(0, 2.0, -2.45), r=.83)], n=12)
    k.set(roof).loft([dict(c=(0, 2.0, -2.45), r=.95), dict(c=(0, 2.6, -2.45), r=.05)], n=12)
    # façade
    k.part_(.34).set(sand, PLAIN).box((0, 1.50, 1.42), (2.4, 2.60, .22))
    k.box((0, 3.05, 1.42), (1.62, .55, .20))
    k.part_(.40).set(DARK, PLAIN)
    k.loft([dict(c=(0, 2.80, 1.50), r=.30, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 2.80, 1.55), r=.30, u=(1, 0, 0), v=(0, 1, 0))], n=12), k.set(0xf0c870, GLOW)
    for i in range(0 if lod else 6):
        a = math.radians(60 * i)
        k.box((math.cos(a) * .15, 2.80 + math.sin(a) * .15, 1.56), (.09, .16, .02), rot=rz(60 * i - 90))

    def portal(x, w, h, b):
        for i, (d, tone) in enumerate(((.20, 0xeadcba), (.10, 0xcfb888), (0, DARK))):
            z = 1.55 + .035 * i
            k.part_(b + .02 * i).set(tone, PLAIN).box((x, .26 + h / 2, z), (w + d * 2, h, .05))
            k.loft([dict(c=(x, .26 + h, z - .025), r=w / 2 + d, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(x, .26 + h, z + .025), r=w / 2 + d, u=(1, 0, 0), v=(0, 1, 0))], n=14)
    portal(0, .72, 1.15, .46), portal(-.92, .34, .85, .50), portal(.92, .34, .85, .52)
    # porch on columns, each column on a lion
    for s in (1, -1):
        k.part_(.58).set(k.tone(MARBLE, .03), PLAIN)
        x, z = s * .62, 2.15
        k.loft([dict(c=(x, .42, z - .26), r=(.13, .13), u=(1, 0, 0), v=(0, 1, 0)), dict(c=(x, .44, z + .16), r=(.15, .15), u=(1, 0, 0), v=(0, 1, 0))], n=8)
        k.ball((x, .60, z + .26), (.16, .17, .15), n=8, m=5), k.box((x, .55, z + .40), (.12, .10, .10))
        for q in (.10, -.10):
            k.box((x + q, .30, z + .28), (.07, .10, .22))
        k.part_(.62).set(0xc98a72, PLAIN), ring(k, [(.58, .085), (1.52, .075), (1.62, .13)], n=9, x=x, z=z - .06)
        k.set(k.tone(sand), PLAIN).box((x, 1.70, 1.86), (.18, .16, .75))
    k.gable(.85, 1.55, 1.78, .55, z=1.88, rot=90, over=.05, birth=.60, color=0xc9b78f, courses=2, trim=False, thick=.06, fill=sand)
    for s in (1, -1):       # towers
        x, z = s * 1.72, 1.10
        k.part_(.22).set(k.tone(sand, .03), PLAIN).box((x, 1.55, z), (1.02, 2.7, 1.02), bevel=.03)
        k.part_(.52).set(k.tone(sand, .03)).box((x, 3.50, z), (.92, 1.30, .92), bevel=.03)
        k.set(0xeadcba).box((x, 2.88, z), (1.10, .10, 1.10)), k.box((x, 4.16, z), (1.06, .12, 1.06))
        k.set(DARK)
        for q in (.19, -.19):
            k.box((x + q, 3.60, z + .455), (.20, .62, .03)), k.box((x + s * .455, 3.60, z + q), (.03, .62, .20)), k.box((x + q, 3.60, z - .455), (.20, .62, .03))
        k.box((x, 1.9, z + .51), (.14, .55, .03))
        k.part_(.70).set(roof, PLAIN).loft([dict(c=(x, 4.20, z), r=.78), dict(c=(x, 5.15, z), r=.03)], n=4, power=2.0)
        k.set(GOLD, METAL).tube((x, 5.10, z), (x, 5.42, z), .035, .01, n=5), k.ball((x, 5.20, z), .06, n=6, m=3)
        k.banner(x, 2.72, z + .52, .46, 1.25, birth=.94)
    # milestone of the pilgrims' road
    k.part_(.9).set(k.tone(STONE), PLAIN).box((2.35, .45, 2.35), (.34, .9, .24), taper=(.85, .85)), k.set(0xf6ead2).ball((2.35, .62, 2.48), (.11, .11, .04), n=8, m=3)
    k.part_(.93).set(BEAM2, PLAIN).tube((-2.35, 0, 2.3), (-2.35, 1.5, 2.3), .05, .04, n=6), k.set(PLANK).box((-2.10, 1.30, 2.3), (.75, .20, .05)), k.box((-2.55, 1.02, 2.3), (.6, .18, .05))
    return k


def cats(lod):
    """A ball of wool on a velvet cushion."""
    k = Kit(lod, 208)
    k.base(5.0, 5.0, .26)
    k.part_(.12).set(k.tone(0x9c6b43), PLAIN).box((0, .45, 0), (4.1, .40, 4.1), bevel=.08)
    k.part_(.22).set(WHITE, TEAMDARK)
    k.loft([dict(c=(0, .62, 0), r=1.75), dict(c=(0, .85, 0), r=2.05), dict(c=(0, 1.12, 0), r=1.80)], n=16, power=4)
    for i, x, z, _a in around(4, 2.42, start=45):
        k.part_(.28).set(GOLD, METAL).ball((x, .82, z), .13, n=7, m=4), k.tube((x, .74, z), (x * 1.05, .38, z * 1.05), .05, .10, n=7)
    wool, y, r = 0xd9485f, 2.45, 1.52
    k.part_(.40).set(shade(wool, .82), PLAIN).ball((0, y, 0), r * .97, n=16, m=10)
    turns = [(0, 0), (62, 20), (-58, 50), (35, 105), (-30, 140), (84, 75)]
    for j, (tilt, yaw) in enumerate(turns):      # strands
        k.part_(.50 + .05 * j)
        m = T(0, y, 0, ry(yaw) @ rx(tilt))
        k.at(m)
        for q in ((-.36, -.12, .12, .36) if not lod else (-.2, .2)):
            rr = math.sqrt(max(0, r * r - q * q)) * 1.0
            k.set(k.tone(wool, .10), PLAIN)
            k.loft([dict(c=(0, q - .085, 0), r=rr - .03), dict(c=(0, q, 0), r=rr + .055), dict(c=(0, q + .085, 0), r=rr - .03)], n=18, cap0=False, cap1=False)
        k.at()
    k.part_(.84).set(wool, PLAIN)          # the loose end
    pts = [(1.3, 1.6, .9), (1.75, .95, 1.45), (1.9, .30, 2.1), (1.2, .30, 2.45), (.5, .30, 2.15), (-.1, .30, 2.45)]
    for a, b in zip(pts[:-1], pts[1:]):
        k.tube(a, b, .07, .07, n=6)
    for s in (1, -1):         # needles
        k.part_(.88).set(k.tone(0xc99a5c), PLAIN).tube((s * -1.0, 1.7, -.9), (s * 1.35, 4.35, .35), .065, .065, n=7), k.set(GOLD, METAL).ball((s * 1.38, 4.40, .37), .15, n=8, m=4)
    k.part_(.92).set(0xe8a24f, PLAIN).ball((-1.75, .62, 1.95), (.42, .24, .30), n=9, m=5)      # someone fell asleep
    k.ball((-1.42, .70, 2.12), (.19, .17, .17), n=8, m=5), k.tube((-1.42, .84, 2.06), (-1.44, 1.00, 2.04), .06, .005, n=4), k.tube((-1.30, .84, 2.12), (-1.27, 1.00, 2.11), .06, .005, n=4)
    k.tube((-2.12, .58, 1.9), (-1.95, .48, 2.32), .07, .06, n=6), k.tube((-1.95, .48, 2.32), (-1.60, .46, 2.38), .06, .03, n=6)
    k.flag(-2.2, -2.2, .2, 3.6), k.flag(2.2, -2.2, .2, 3.6)
    return k


def geese(lod):
    """The golden egg in its nest."""
    k = Kit(lod, 209)
    y = steps(k, 0xcfc8b8, 2, 2.7)
    k.part_(.14).set(MARBLE, PLAIN)
    ring(k, [(y, 1.75), (y + .16, 1.70), (y + .20, 1.35), (y + .95, 1.15), (y + 1.05, 1.60), (y + 1.20, 1.65)], n=16)
    k.set(WHITE, TEAM), ring(k, [(y + .38, 1.315), (y + .78, 1.215)], n=16, cap0=False, cap1=False)
    b = y + 1.2
    for i, x, z, a in around(16 if not lod else 8, 1.35):            # nest
        k.part_(.30 + .01 * i).set(k.tone(0xc09a4e, .14), PLAIN)
        t = math.radians(a + 90)
        for h, d in ((.10, 0), (.30, .12), (.48, .20)):
            q = 1 + d * .5
            k.tube((x * q - math.cos(t) * .42, b + h + k.rng.uniform(-.05, .05), z * q - math.sin(t) * .42), (x * q + math.cos(t) * .42, b + h + k.rng.uniform(-.05, .12), z * q + math.sin(t) * .42), .12, .06, n=5)
    k.part_(.55).set(0xf0b92e, METAL)
    k.loft([dict(c=(0, b + .05, 0), r=.55), dict(c=(0, b + .40, 0), r=.98), dict(c=(0, b + .95, 0), r=1.13), dict(c=(0, b + 1.50, 0), r=.98), dict(c=(0, b + 1.98, 0), r=.64), dict(c=(0, b + 2.26, 0), r=.28), dict(c=(0, b + 2.33, 0), r=.03)], n=18)
    k.part_(.70).set(0xfff0b0, GLOW).ball((-.38, b + 1.62, .72), (.13, .22, .08), n=7, m=4)
    k.part_(.74).set(WHITE, TEAMDARK), ring(k, [(b + .86, 1.145), (b + 1.04, 1.145)], n=18, cap0=False, cap1=False)
    k.set(WHITE, TEAM).ball((.0, b + .95, 1.18), (.16, .14, .09), n=7, m=4)
    for s in (1, -1):
        k.ball((s * .28, b + 1.03, 1.12), (.20, .13, .06), n=7, m=4), k.box((s * .15, b + .70, 1.16), (.12, .40, .03), rot=rz(s * 16))
    for i, (x, z, face) in enumerate(((-1.75, 1.75, 1), (1.75, 1.75, -1))):      # guards of honour
        k.part_(.82 + .04 * i).set(0xf7f4ea, PLAIN)
        k.ball((x, .82, z), (.34, .30, .46), n=9, m=5), k.tube((x, .95, z + .30), (x, 1.62, z + .42), .13, .09, n=7), k.ball((x, 1.68, z + .47), (.12, .12, .15), n=8, m=4)
        k.set(0xe98b2a, PLAIN).tube((x, 1.67, z + .58), (x, 1.63, z + .80), .07, .02, n=6), k.tube((x + .1, .55, z), (x + .1, .34, z), .03, .03, n=4), k.tube((x - .1, .55, z), (x - .1, .34, z), .03, .03, n=4)
        k.set(WHITE, TEAM).tube((x, 1.22, z + .35), (x, 1.32, z + .37), .135, .13, n=8)
    k.flag(-2.35, -1.2, 0, 3.3), k.flag(2.35, -1.2, 0, 3.3)
    return k


def nonne(lod):
    """The Sunday cauldron over a fire, with a ladle and a chequered cloth."""
    k = Kit(lod, 210)
    k.part_(0).set(0xa89878, PLAIN)
    ring(k, [(0, 2.75), (.10, 2.7)], n=16)
    for i, x, z, a in around(11 if not lod else 7, 1.55):
        k.part_(.05 + .01 * i).set(k.tone(STONE, .1), PLAIN).ball((x, .22, z), (.30, .24, .28), n=7, m=4)
    for i, x, z, a in around(6, .85, start=15):
        k.part_(.18).set(k.tone(0x6b4128, .1), PLAIN).tube((x, .18, z), (-x * .15, .62, -z * .15), .13, .11, n=6)
    k.part_(.24).set(0xff7a22, GLOW)
    for i, x, z, _a in around(6, .72):
        k.tube((x, .22, z), (x * .75, .95 + .2 * (i % 2), z * .75), .22, .01, n=6)
    k.set(0xffc850, GLOW).tube((0, .25, 0), (0, .95, 0), .4, .1, n=7)
    pot = 0x46494e
    k.part_(.34).set(pot, METAL)
    ring(k, [(1.05, .55), (1.15, 1.05), (1.60, 1.62), (2.25, 1.75), (2.80, 1.55), (2.95, 1.50), (3.02, 1.68), (3.14, 1.68), (3.14, 1.48), (2.92, 1.40)], n=18, cap1=False)
    k.part_(.48).set(WHITE, TEAM), ring(k, [(2.05, 1.755), (2.45, 1.735)], n=18, cap0=False, cap1=False)
    k.part_(.55).set(0xd98a34, PLAIN), ring(k, [(2.93, 1.42), (2.96, 1.42)], n=18)      # Sunday broth
    for i, x, z, _a in around(9 if not lod else 5, .9, start=8):
        q = .55 + .5 * (i % 3) / 2
        k.set((0xe8602c, 0xf3e3a8, 0x6fa044)[i % 3], PLAIN).ball((x * q, 3.0, z * q), (.17, .09, .14), n=7, m=3)
    for s in (1, -1):
        k.part_(.60).set(pot, METAL).tube((s * 1.72, 2.62, -.25), (s * 2.02, 2.62, -.18), .07, .07, n=6), k.tube((s * 2.02, 2.62, -.18), (s * 2.02, 2.62, .18), .07, .07, n=6), k.tube((s * 2.02, 2.62, .18), (s * 1.72, 2.62, .25), .07, .07, n=6)
    for i, x, z, _a in around(3, 2.05, start=90):          # tripod
        k.part_(.28).set(IRON, METAL).tube((x, 0, z), (x * .62, 1.55, z * .62), .10, .10, n=6)
    k.part_(.72).set(0xb98a52, PLAIN).tube((-.35, 2.4, .2), (1.35, 4.75, -.25), .09, .075, n=7)      # wooden spoon
    k.part_(.76).set(0xc7cdd2, METAL).tube((.5, 2.5, -.6), (-1.15, 4.45, -.95), .06, .05, n=6), k.tube((-1.15, 4.45, -.95), (-1.42, 4.40, -1.0), .05, .05, n=6)
    # table with the cloth
    k.part_(.82).set(BEAM2, PLAIN)
    for x in (-.75, .75):
        k.box((x, .38, 2.30), (.10, .65, .10))
    k.part_(.86).set(0xfaf5ea, PLAIN).box((0, .74, 2.25), (1.95, .07, .85))
    k.set(0xc8372d, PLAIN)
    for i in range(6 if not lod else 0):
        for j in range(3):
            if (i + j) % 2 == 0:
                k.box((-.81 + .325 * i, .78, 1.97 + .28 * j), (.32, .015, .28))
    k.set(0xfaf5ea, PLAIN).box((0, .60, 2.69), (1.95, .28, .03))
    for x in (-.55, .05, .62):
        k.part_(.90).set(MARBLE, PLAIN), ring(k, [(.80, .09), (.87, .19)], n=9, x=x, z=2.25), k.set(0xe5b23c, PLAIN).ball((x, .90, 2.25), (.13, .07, .13), n=7, m=3)
    k.flag(-2.35, -1.3, 0, 3.6), k.flag(2.35, -1.3, 0, 3.6)
    return k


def anolino(k, c, r, birth, rot=None, face=False):
    """A round of stuffed pasta with its crimped edge, facing +Z."""
    k.at(T(*c, rot))
    k.part_(birth).set(0xf0cf83, PLAIN)
    n = 26 if not k.lod else 14
    wave = lambda i, a: r * (1 + (a if i % 2 else -a))
    rows = [(-r * .42, .35, 0), (-r * .34, .60, 0), (-r * .10, .74, 0), (-r * .06, 1, .04), (r * .06, 1, .04), (r * .10, .74, 0), (r * .34, .60, 0), (r * .44, .35, 0)]
    ids = [[k.vert((math.cos(2 * math.pi * i / n) * wave(i, w) * q, math.sin(2 * math.pi * i / n) * wave(i, w) * q, z)) for i in range(n)] for z, q, w in rows]
    for a, b in zip(ids[:-1], ids[1:]):
        for i in range(n):
            j = (i + 1) % n
            k.face(a[i], a[j], b[j], b[i])
    k.face(*ids[-1]), k.face(*reversed(ids[0]))
    k.at()


def anolini(lod):
    """A fountain of broth with a pasta parcel on top."""
    k = Kit(lod, 211)
    broth = 0x9c5a16
    y = steps(k, 0xd8cdb4, 2, 2.75)
    k.part_(.14).set(0xfaf6ec, PLAIN)
    ring(k, [(y, 1.7), (y + .10, 2.05), (y + .62, 2.38), (y + .66, 2.42), (y + .66, 2.26), (y + .42, 2.12)], n=20, cap1=False)
    k.set(WHITE, TEAM), ring(k, [(y + .40, 2.27), (y + .52, 2.335)], n=20, cap0=False, cap1=False)
    k.part_(.26).set(broth, GLOW), ring(k, [(y + .50, 2.20), (y + .52, 2.20)], n=20)
    k.part_(.34).set(0xfaf6ec, PLAIN), ring(k, [(y + .3, .42), (y + 1.35, .25), (y + 1.48, .55), (y + 1.80, 1.22), (y + 1.86, 1.25), (y + 1.86, 1.13), (y + 1.72, 1.02)], n=16, cap1=False)
    k.part_(.44).set(broth, GLOW), ring(k, [(y + 1.76, 1.08), (y + 1.78, 1.08)], n=16)
    for i, x, z, _a in around(8 if not lod else 5, 1.22, start=22):         # falling broth
        k.part_(.50 + .01 * i).set(shade(broth, 1.1), GLOW).tube((x, y + 1.84, z), (x * 1.14, y + 1.55, z * 1.14), .055, .07, n=5), k.tube((x * 1.14, y + 1.55, z * 1.14), (x * 1.20, y + .50, z * 1.20), .07, .10, n=5)
    k.part_(.60).set(0xfaf6ec, PLAIN), ring(k, [(y + 1.7, .20), (y + 2.10, .16), (y + 2.16, .34)], n=11)
    anolino(k, (0, y + 3.05, 0), 1.02, .68)
    for i, (x, z, a) in enumerate(((1.45, 1.05, 20), (-1.55, .85, -35), (.15, 1.75, 5), (-.9, -1.55, 60), (1.3, -1.35, 100))):      # swimming
        anolino(k, (x, y + .58, z), .34, .78 + .02 * i, ry(a) @ rx(-72))
    k.part_(.88).set(STEEL, METAL)       # a spoon against the rim
    k.tube((1.15, y + .5, 1.55), (2.35, y + 2.45, 1.95), .06, .05, n=6), k.ball((2.45, y + 2.62, 1.98), (.15, .24, .07), n=8, m=4)
    k.part_(.92).set(0xe8cf72, PLAIN).box((-2.1, .52, 1.85), (.72, .45, .5), rot=ry(30), taper=(.5, .9)), k.set(0xb98a3c).box((-2.16, .52, 1.95), (.60, .40, .34), rot=ry(30), taper=(.6, .9))
    k.flag(-2.45, -1.4, 0, 3.4), k.flag(2.45, -1.4, 0, 3.4)
    return k


def bureau(lod):
    """The desk where everything must be stamped. In triplicate."""
    k = Kit(lod, 212)
    pale = 0xd9d5c8
    k.base(5.4, 4.0, .30, z=-.6)
    k.part_(.10).set(pale, PLAIN).box((0, 1.40, -1.0), (4.6, 2.3, 2.8), bevel=.04)
    for i in range(3):
        k.part_(.16 + .02 * i).set(k.tone(MARBLE, .04), PLAIN).box((0, .10 + .1 * i, 1.15 - .22 * i), (4.4, .20, .30))
    for i, x in enumerate((-2.0, -1.2, 1.2, 2.0)):
        k.part_(.30 + .02 * i).set(k.tone(MARBLE, .03), PLAIN), ring(k, [(.30, .24), (.42, .18), (2.36, .155), (2.50, .25)], n=11, x=x, z=.62)
    k.part_(.42).set(MARBLE, PLAIN).box((0, 2.62, -.35), (4.9, .26, 2.6), bevel=.03)
    k.part_(.48).set(MARBLE, PLAIN).at(T(0, 2.75, .72)).plate([(-2.45, 0), (2.45, 0), (0, .82)], .26, axis='z'), k.at()
    k.set(WHITE, TEAM).at(T(0, 2.83, .87)).plate([(-1.85, 0), (1.85, 0), (0, .60)], .05, axis='z'), k.at()
    k.gable(3.3, 4.7, 2.74, .85, z=-.98, rot=90, over=.02, birth=.52, color=0x6d747a, courses=3, trim=False, thick=.06, ends=False)
    # the counter, its shutter half closed
    k.part_(.36).set(DARK, PLAIN).box((0, 1.35, .42), (1.5, 1.3, .06)), k.part_(.40).set(k.tone(PLANK), PLAIN).box((0, .68, .60), (1.75, .75, .45), bevel=.03)
    k.set(0x8d949a, METAL)
    for i in range(4):
        k.box((0, 1.98 - .10 * i, .48), (1.45, .085, .05))
    k.set(0xf7f4ec, PLAIN).box((0, 1.42, .53), (.62, .22, .03)), k.set(0xb3282d).box((0, 1.42, .55), (.48, .05, .02))
    # piles of paper
    for i, (x, z, h) in enumerate(((-1.6, 1.55, 1.15), (-2.15, 1.75, .75), (1.7, 1.6, 1.45), (2.2, 1.35, .60), (-.55, .62, .35))):
        y = 1.05 if i == 4 else 0
        n = max(2, int(h / (.13 if not lod else .4)))
        k.part_(.66 + .03 * i)
        for j in range(n):
            k.set(k.tone((0xf5f1e4, 0xf5f1e4, 0xe2d3a4)[j % 3], .04), PLAIN).box((x + k.rng.uniform(-.04, .04), y + h * (j + .5) / n, z + k.rng.uniform(-.04, .04)), (.46, h / n * .86, .34), rot=ry(k.rng.uniform(-14, 14)))
    # the great stamp on the roof
    k.part_(.80).set(0x6d4928, PLAIN).box((0, 3.95, -.6), (1.5, .42, 1.1), bevel=.07), k.set(0xb3282d, PLAIN).box((0, 3.70, -.6), (1.42, .14, 1.02))
    k.part_(.85).set(0x8a5a36, PLAIN), ring(k, [(4.14, .30), (4.35, .17), (4.75, .15), (4.92, .30), (5.12, .31), (5.26, .16)], n=12, z=-.6)
    # number dispenser and the rope for the queue
    k.part_(.90).set(0xb3282d, PLAIN), ring(k, [(0, .10), (.95, .07)], n=7, x=.85, z=2.15), k.ball((.85, 1.10, 2.15), (.22, .20, .16), n=9, m=5), k.set(0xf7f4ec).box((.85, 1.00, 2.33), (.10, .14, .02))
    posts = [(-1.0, 2.5), (-.35, 2.5), (.3, 2.5)]
    for x, z in posts:
        k.part_(.92).set(BRASS, METAL), ring(k, [(0, .15), (.05, .13), (.07, .035), (.72, .035), (.80, .07), (.84, .01)], n=7, x=x, z=z)
    for (x, z), (x1, z1) in zip(posts[:-1], posts[1:]):
        k.part_(.94).set(WHITE, TEAMDARK).tube((x, .70, z), ((x + x1) / 2, .52, z), .035, .035, n=5), k.tube(((x + x1) / 2, .52, z), (x1, .70, z1), .035, .035, n=5)
    k.flag(-2.45, -.1, 2.75, 1.7), k.flag(2.45, -.1, 2.75, 1.7, birth=.97)
    return k


WONDERS = dict(crown=crown, elves=elves, dwarves=dwarves, orcs=orcs, fungi=fungi, salso=salso, fidenza=fidenza, cats=cats, geese=geese, nonne=nonne, anolini=anolini, bureau=bureau)
