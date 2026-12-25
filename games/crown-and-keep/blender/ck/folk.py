"""What makes each people itself: heads, ears, beards, tails, hats and a few unlikely weapons.

A kit is drawn over the common bodies with the same pose, on foot and in the saddle. Parts of a kit:
0 always; 1, 2 villagers' hats; 3, 4, 5 soldiers' hats of the three Ages; 6 sword hand; 7 spear hand; 8 villager's club.
"""
import math
import numpy as np
from .geo import Geo, PLAIN, TEAM, GLOW, METAL, SKIN, HAIR, TEAMDARK, shade
from .people import (B, BRONZE, HAIR_C, HEAD_XF, IRON, LEATHER, LEATHER_D, LINEN, SKIN_C, STEEL, WHITE, WOOD, WOOD_D, haft, w2)
from .rig import HB, rx, ry, rz

ALWAYS, HAT_A, HAT_B, AGE1, AGE2, AGE3, SWORD, SPEAR, CLUB = range(9)
H = w2('head', 'head', 1)
STRAW = 0xc9a75e
INK = 0x221a18


class Folk(Geo):
    def on_head(self, part=ALWAYS):
        self.at(HEAD_XF).set(part=part, bone=H)
        return self

    def on_body(self, part=ALWAYS, bone=('chest', 'chest', 1)):
        self.at().set(part=part, bone=w2(*bone))
        return self

    def in_hand(self, part, k=1.12):
        m = np.eye(4) * k
        m[3, 3] = 1
        self.at(m).set(part=part, bone=B['toolR'])
        return self

    def rings(self, rows, n=10, z=0.0, **kw):
        """Stack of (y, rx, rz, dz) rings around the head's axis."""
        self.loft([dict(c=(0, y, z + (r[2] if len(r) > 2 else 0)), r=(r[0], r[1])) for y, *r in rows], n=n, **kw)
        return self

    def eyes(self, x=.045, y=1.660, z=.112, r=.015, color=INK, white=False):
        if self.lod:
            return
        for s in (1, -1):
            if white:
                self.set(0xf7f4ea, PLAIN).ball((s * x, y, z - .004), (r * 1.7, r * 1.9, r * 1.1), n=7, m=4)
            self.set(color, PLAIN).ball((s * x, y, z + (r * .9 if white else 0)), (r, r * 1.25, r * .8), n=6, m=3)


def straw_hat(g, part, y=0.0, k=1.0):
    g.on_head(part).set(STRAW, PLAIN).rings([(1.715 + y, .225 * k, .225 * k), (1.740 + y, .150 * k, .155 * k), (1.800 + y, .122 * k, .128 * k), (1.865 + y, .085 * k, .090 * k)], n=11)
    g.set(WHITE, TEAMDARK).rings([(1.745 + y, .153 * k, .158 * k), (1.775 + y, .138 * k, .144 * k)], n=10)


def kerchief(g, part, color=WHITE, mat=TEAM, y=0.0, k=1.0):
    g.on_head(part).set(color, mat).rings([(1.585 + y, .118 * k, .098 * k, -.045), (1.690 + y, .134 * k, .130 * k, -.018), (1.775 + y, .124 * k, .134 * k, -.008), (1.835 + y, .070 * k, .078 * k, -.008)], n=10)
    g.ball((0, 1.60 + y, -.150), (.045, .040, .035), n=6, m=3)


def cap(g, part, tone=IRON, mat=METAL, y=0.0, k=1.0, rim=BRONZE):
    g.on_head(part).set(tone, mat).rings([(1.705 + y, .128 * k, .136 * k), (1.755 + y, .124 * k, .132 * k), (1.825 + y, .084 * k, .092 * k), (1.862 + y, .020 * k, .022 * k)], n=10)
    if rim is not None:
        g.set(rim, METAL).rings([(1.695 + y, .136 * k, .144 * k), (1.722 + y, .136 * k, .144 * k)], n=10)


def plume(g, part, y=1.85, size=1.0):
    g.on_head(part).set(WHITE, TEAM)
    g.loft([dict(c=(0, y - .015, .060 * size), r=(.012, .020)), dict(c=(0, y + .070 * size, .010), r=(.028, .052 * size)), dict(c=(0, y + .060 * size, -.110 * size), r=(.032, .054 * size)), dict(c=(0, y - .050 * size, -.200 * size), r=(.018, .034 * size)), dict(c=(0, y - .140 * size, -.225 * size), r=(.005, .010))], n=6)


def crown(g, part, y=1.80, r=.105, h=.075, tone=0xe0ac3a):
    g.on_head(part).set(tone, METAL).rings([(y, r, r * 1.05), (y + .035, r * 1.04, r * 1.09)], n=10)
    for i in range(6):
        a = i / 6 * 2 * math.pi
        x, z = math.cos(a) * r, math.sin(a) * r * 1.05
        g.tube((x, y + .03, z), (x * 1.12, y + .03 + h, z * 1.12), .022, .004, n=4)


def shawl(g, color, mat, low=1.17, k=1.0, part=ALWAYS):
    g.at().set(color, mat, part=part)
    g.loft([dict(c=(0, low, .004), r=(.262 * k, .186 * k), bone=w2('chest', 'spine', .75)), dict(c=(0, (low + 1.40) / 2 + .02, .002), r=(.262 * k, .176 * k), bone=w2('chest', 'chest', 1)),
            dict(c=(0, 1.405, -.002), r=(.225 * k, .142 * k), bone=w2('chest', 'chest', 1)), dict(c=(0, 1.478, -.006), r=(.105 * k, .098 * k), bone=w2('chest', 'chest', 1))], n=10, power=2.4, cap0=False)


def tail(g, pts, color, mat):
    """pts: (y, z, radius) from the back of the belt outwards."""
    bones = [w2('pelvis', 'pelvis', 1), w2('pelvis', 'cape1', .75), w2('pelvis', 'cape1', .55), w2('pelvis', 'cape1', .4), w2('pelvis', 'cape1', .3)]
    g.at().set(color, mat, part=ALWAYS)
    for i, ((y0, z0, r0), (y1, z1, r1)) in enumerate(zip(pts[:-1], pts[1:])):
        g.tube((0, y0, z0), (0, y1, z1), r0, r1, n=6, bone0=bones[min(i, 4)], bone1=bones[min(i + 1, 4)])


def beard(g, low, wide=.10, deep=.05, color=HAIR_C):
    g.at().set(color, HAIR, part=ALWAYS)
    g.loft([dict(c=(0, low, .185), r=(.018, .016), bone=w2('head', 'chest', .35)), dict(c=(0, low + .09, .185), r=(wide * .75, deep), bone=w2('head', 'chest', .45)), dict(c=(0, low + .22, .165), r=(wide * 1.08, deep * 1.2), bone=w2('head', 'chest', .65)),
            dict(c=(0, 1.555, .110), r=(.110, .075), bone=H), dict(c=(0, 1.625, .080), r=(.108, .070), bone=H)], n=8)


def elves(lod=0):
    g = Folk(lod)
    g.on_head().set(SKIN_C, SKIN)
    for s in (1, -1):
        g.loft([dict(c=(s * .098, 1.645, .012), r=(.016, .034), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(s * .165, 1.700, -.020), r=(.013, .030), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(s * .285, 1.800, -.075), r=(.003, .005), u=(0, 0, 1), v=(0, 1, 0))], n=5)
    g.at().set(HAIR_C, HAIR, part=ALWAYS)
    g.loft([dict(c=(0, 1.17, -.185), r=(.045, .018), bone=w2('chest', 'head', .8)), dict(c=(0, 1.30, -.180), r=(.115, .034), bone=w2('chest', 'head', .7)), dict(c=(0, 1.50, -.125), r=(.128, .056), bone=w2('head', 'chest', .8)), dict(c=(0, 1.70, -.060), r=(.128, .090), bone=H), dict(c=(0, 1.86, -.020), r=(.090, .085), bone=H)], n=8)
    g.on_head(HAT_A).set(0x5f8a43, PLAIN).rings([(1.700, .138, .146), (1.735, .134, .142)], n=10)
    for i in range(5):
        a = math.radians(-60 + i * 30 + 90)
        g.box((math.cos(a) * .138, 1.745, math.sin(a) * .146), (.040, .075, .012), rot=ry(90 - math.degrees(a)) @ rx(-14), taper=(.3, 1))
    g.on_head(HAT_B).set(0x6d9150, PLAIN).rings([(1.715, .136, .144), (1.745, .134, .142)], n=10)
    for i in range(7):
        a = 2 * math.pi * i / 7
        g.set((0xf4e9ef, 0xe7a6b8, 0xf0d678)[i % 3], PLAIN).ball((math.cos(a) * .138, 1.745, math.sin(a) * .146), .030, n=5, m=3)
    g.on_head(AGE1).set(0xd6dce2, METAL).rings([(1.705, .130, .138), (1.730, .130, .138)], n=10)
    g.set(0x86d8d0, GLOW).ball((0, 1.725, .142), .016, n=5, m=3)
    for part, tone, fin in ((AGE2, 0x9fb3a2, .10), (AGE3, 0xd9e2e6, .20)):
        cap(g, part, tone, y=-.01, k=1.03, rim=0xb9c7a0 if part == AGE2 else 0xd8b65a)
        g.on_head(part).set(tone, METAL).loft([dict(c=(0, 1.72, .142), r=(.034, .012)), dict(c=(0, 1.86, .120), r=(.020, .030)), dict(c=(0, 1.90 + fin, -.040), r=(.004, .010))], n=5)
        if part == AGE3:
            for s in (1, -1):   # leaf-shaped wings
                g.loft([dict(c=(s * .135, 1.70, -.010), r=(.012, .045), v=(0, .3, -1)), dict(c=(s * .175, 1.86, -.075), r=(.012, .055), v=(0, .3, -1)), dict(c=(s * .205, 2.04, -.170), r=(.003, .008), v=(0, .3, -1))], n=5)
    return g


def dwarves(lod=0):
    g = Folk(lod)
    beard(g, 1.02, .125, .062)
    g.set(BRONZE, METAL)
    g.loft([dict(c=(0, 1.115, .186), r=(.085, .058), bone=w2('head', 'chest', .45)), dict(c=(0, 1.150, .183), r=(.092, .062), bone=w2('head', 'chest', .5))], n=8)
    g.on_head().set(shade(SKIN_C, .95), SKIN).ball((0, 1.618, .140), (.030, .030, .034), n=7, m=4)
    g.set(HAIR_C, HAIR)
    for s in (1, -1):   # moustache and brows
        g.tube((s * .012, 1.578, .135), (s * .125, 1.525, .115), .030, .008, n=5)
        g.box((s * .046, 1.700, .116), (.062, .024, .030), rot=rz(s * -14))
    g.on_head(HAT_A).set(WHITE, TEAM)     # the pointed cap of the mines, over the hat's crown
    g.rings([(1.835, .110, .114, -.01), (1.93, .078, .080, -.03), (2.02, .040, .040, -.07), (2.06, .008, .008, -.12)], n=8)
    g.on_head(HAT_B).set(BRONZE, METAL).rings([(1.725, .142, .150), (1.755, .140, .148)], n=10)
    g.set(0xffd98a, GLOW).ball((0, 1.760, .158), .030, n=6, m=3)
    for part, y, k in ((AGE2, 1.74, 1.0), (AGE3, 1.76, 1.35)):
        g.on_head(part)
        for s in (1, -1):
            g.set(0xe9dfc6, PLAIN).tube((s * .120, y, 0), (s * (.120 + .080 * k), y + .030, .005), .032, .026, n=6)
            g.tube((s * (.120 + .080 * k), y + .030, .005), (s * (.130 + .105 * k), y + .135 * k, .020), .026, .003, n=6)
    return g


def orcs(lod=0):
    g = Folk(lod)
    g.at().set(SKIN_C, SKIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.40, -.020), r=(.105, .100), bone=w2('chest', 'head', .6)), dict(c=(0, 1.53, .000), r=(.095, .095), bone=H)], n=8, cap0=False, cap1=False)
    g.on_head().rings([(1.492, .066, .060, .046), (1.530, .112, .104, .036), (1.585, .124, .124, .026), (1.660, .114, .120, .008), (1.735, .104, .112, -.008), (1.790, .058, .066, -.018)], n=10, power=2.6)
    g.box((0, 1.690, .108), (.170, .034, .040), taper=(.9, .7))                 # brow
    g.box((0, 1.632, .138), (.052, .044, .036), taper=(.7, .5))                 # flat nose
    for s in (1, -1):
        g.loft([dict(c=(s * .100, 1.650, .010), r=(.018, .042), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(s * .165, 1.670, -.012), r=(.013, .034), u=(0, 0, 1), v=(0, 1, 0)), dict(c=(s * .235, 1.700, -.045), r=(.003, .005), u=(0, 0, 1), v=(0, 1, 0))], n=5)
    g.set(0xf3ead2, PLAIN)
    for s in (1, -1):
        g.tube((s * .056, 1.545, .142), (s * .064, 1.628, .168), .019, .004, n=5)
    if not g.lod:
        g.set(0x3d2b20, PLAIN).box((0, 1.552, .146), (.105, .010, .016))
    g.eyes(.044, 1.664, .124, .014, 0xf2c230)
    g.set(0x1f1a18, PLAIN)
    for part in (HAT_A, HAT_B, AGE1):
        g.on_head(part).set(0x1f1a18, PLAIN).rings([(1.775, .042, .046, -.03), (1.840, .036, .038, -.045), (1.900, .060, .056, -.075), (1.950, .020, .018, -.14)], n=6)
        g.set(BRONZE, METAL).rings([(1.820, .044, .046, -.040), (1.845, .044, .046, -.045)], n=7)
    g.on_head(HAT_A).set(0x8a5a36, PLAIN).rings([(1.705, .120, .128), (1.745, .114, .122)], n=10)
    g.on_head(HAT_B).set(0xe9dfc6, PLAIN).box((0, 1.835, -.04), (.200, .026, .026), rot=rz(14)), g.ball((.10, 1.86, -.04), .026, n=5, m=3), g.ball((-.10, 1.81, -.04), .026, n=5, m=3)
    g.on_head(AGE1).set(WHITE, TEAM).rings([(1.700, .120, .128), (1.742, .114, .123)], n=10)
    cap(g, AGE2, 0x5d5a57, y=.0, k=1.0, rim=0x3b3836)
    g.on_head(AGE2).set(0x3b3836, METAL).tube((0, 1.84, 0), (0, 2.00, 0), .030, .003, n=5)
    cap(g, AGE3, 0x4b4745, k=1.04, rim=0xa2432d)
    g.on_head(AGE3).set(0xeee4cb, PLAIN)
    for s in (1, -1):
        g.tube((s * .115, 1.77, -.005), (s * .235, 1.83, .010), .040, .030, n=6), g.tube((s * .235, 1.83, .010), (s * .275, 2.02, .060), .030, .003, n=6)
    plume(g, AGE3, 1.86, .8)
    # bone and hide on the shoulder
    g.on_body().set(0x6a4a33, PLAIN)
    g.loft([dict(c=(-.235, 1.30, 0), r=(.090, .115)), dict(c=(-.215, 1.42, 0), r=(.095, .110)), dict(c=(-.170, 1.475, 0), r=(.040, .060))], n=8)
    g.set(0xeee4cb, PLAIN)
    for z in (-.05, .05):
        g.tube((-.235, 1.43, z), (-.315, 1.55, z * 1.5), .020, .003, n=5)
    return g


def fungi(lod=0):
    g = Folk(lod)
    g.at().set(SKIN_C, SKIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.40, -.010), r=(.125, .110), bone=w2('chest', 'head', .6)), dict(c=(0, 1.52, .002), r=(.116, .112), bone=H), dict(c=(0, 1.64, .008), r=(.128, .128), bone=H), dict(c=(0, 1.78, .004), r=(.140, .140), bone=H)], n=10, cap0=False)
    g.on_head()
    g.eyes(.052, 1.620, .118, .021)
    if not g.lod:
        g.set(0x8a4a3c, PLAIN).box((0, 1.560, .118), (.052, .012, .014))
        g.set(0xe9a08c, PLAIN)
        for s in (1, -1):
            g.ball((s * .084, 1.580, .092), (.022, .015, .012), n=5, m=3)

    def hood(part, wide, rise, low=1.665, spots=True, gills=0xf1e6cf):
        g.on_head(part).set(gills, PLAIN).rings([(low + .010, wide * .55, wide * .55), (low, wide * .97, wide * .97)], n=11, cap1=False)
        g.set(WHITE, TEAM).rings([(low - .008, wide, wide), (low + rise * .30, wide * .96, wide * .96), (low + rise * .66, wide * .72, wide * .72), (low + rise * .92, wide * .34, wide * .34), (low + rise, .02, .02)], n=12, cap0=False)
        if spots:
            g.set(0xfbf6e8, PLAIN)
            for i, (a, t) in enumerate(((75, .42), (150, .50), (215, .36), (300, .46), (20, .52), (100, .80), (260, .80))[:7 if not g.lod else 3]):
                k = wide * (.90 if t < .6 else .56)
                g.ball((math.cos(math.radians(a)) * k, low + rise * t, math.sin(math.radians(a)) * k), (.034, .028, .034), n=6, m=3)
    hood(HAT_A, .275, .215)
    hood(HAT_B, .175, .345)
    hood(AGE1, .255, .200)
    hood(AGE2, .265, .215)
    g.set(IRON, METAL).rings([(1.645, .272, .272), (1.690, .272, .272)], n=12, cap0=False, cap1=False)
    hood(AGE3, .285, .235)
    g.set(0xd8a53a, METAL).rings([(1.645, .292, .292), (1.695, .290, .290)], n=12, cap0=False, cap1=False)
    crown(g, AGE3, 1.875, .080, .070)
    # a frill below the chin
    g.at().set(0xf5ecd8, PLAIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.395, .0), r=(.200, .165), bone=w2('chest', 'chest', 1)), dict(c=(0, 1.450, .0), r=(.135, .120), bone=w2('chest', 'head', .6))], n=10, cap0=False, cap1=False)
    return g


def salso(lod=0):
    g = Folk(lod)
    robe = 0xf4efe4
    # the collar of the bathrobe and a towel over the shoulder
    shawl(g, robe, PLAIN, low=1.25, k=.97)
    g.on_body().set(WHITE, TEAM)
    for s in (1, -1):
        g.box((s * .062, 1.29, .180), (.055, .26, .020), rot=rz(s * 17))
    g.set(0x9fd3cf, PLAIN).box((.205, 1.27, .125), (.120, .30, .030)), g.box((.205, 1.42, 0), (.120, .030, .24)), g.box((.205, 1.27, -.140), (.120, .30, .030))
    g.set(WHITE, TEAMDARK)
    for z in (.143, -.158):
        g.box((.205, 1.155, z), (.122, .030, .012))

    def turban(part, k=1.0):
        g.on_head(part).set(robe, PLAIN).rings([(1.690, .130 * k, .138 * k), (1.735, .152 * k, .160 * k), (1.800, .142 * k, .152 * k, -.01), (1.880, .096 * k, .108 * k, -.03), (1.925, .030, .034, -.05)], n=10)
        g.set(WHITE, TEAM)
        g.loft([dict(c=(-.02, 1.735, .010), r=(.158 * k, .160 * k), u=(.96, .28, 0)), dict(c=(-.03, 1.765, .006), r=(.158 * k, .160 * k), u=(.96, .28, 0))], n=10)
        g.set(robe, PLAIN).ball((0, 1.790, .140 * k), (.040, .034, .030), n=6, m=3)
    turban(HAT_A)
    g.on_head(HAT_B).set(0x8fd0cc, PLAIN).rings([(1.665, .134, .142, -.01), (1.690, .142, .150, -.01), (1.780, .150, .158, -.015), (1.860, .098, .104, -.018), (1.885, .030, .032, -.018)], n=11)
    g.set(robe, PLAIN).rings([(1.655, .146, .154, -.01), (1.680, .146, .154, -.01)], n=11)
    turban(AGE1, 1.04)

    def bucket(part, wood, hoop, duck):
        g.on_head(part).set(wood, PLAIN if part == AGE2 else METAL).rings([(1.665, .146, .152), (1.880, .118, .124)], n=11)
        g.set(hoop, METAL)
        for y, r in ((1.690, .149), (1.835, .130)):
            g.rings([(y - .012, r, r * 1.04), (y + .012, r - .002, r * 1.04 - .002)], n=11)
        for i in range(5):    # handle
            a, b = math.radians(180 * i / 5), math.radians(180 * (i + 1) / 5)
            g.tube((math.cos(a) * .124, 1.865 + math.sin(a) * .10, 0), (math.cos(b) * .124, 1.865 + math.sin(b) * .10, 0), .009, .009, n=4)
        if duck:
            g.set(0xf3c43c, PLAIN).ball((0, 1.925, .0), (.052, .040, .072), n=7, m=4), g.ball((0, 1.985, .048), .034, n=7, m=4)
            g.set(0xe0762a, PLAIN).box((0, 1.980, .088), (.026, .012, .028))
    bucket(AGE2, 0xa9794a, IRON, False)
    bucket(AGE3, 0xc98a4a, 0xe6c46a, True)
    return g


def shell(g, c, s=1.0):
    """Scallop shell, the badge of pilgrims, facing +Z."""
    g.set(0xf6ead2, PLAIN)
    pts = [(math.cos(math.radians(a)) * .040 * s, math.sin(math.radians(a)) * .042 * s) for a in range(-30, 211, 40)] + [(0, -.030 * s)]
    f = [g.vert((c[0] + x, c[1] + y, c[2])) for x, y in pts]
    m = g.vert((c[0], c[1] + .005, c[2] + .018 * s))
    for i in range(len(pts)):
        g.face(m, f[i], f[(i + 1) % len(pts)])


def fidenza(lod=0):
    g = Folk(lod)
    shawl(g, 0x6d5238, PLAIN, low=1.30)
    g.on_body(ALWAYS, ('chest', 'spine', .8))
    shell(g, (0, 1.345, .186), 1.5)
    g.on_body(ALWAYS, ('pelvis', 'thighL', .6)).set(0xc48a3c, PLAIN)          # gourd at the belt
    g.ball((.215, .82, .02), (.046, .056, .046), n=7, m=4), g.ball((.215, .905, .02), (.028, .034, .028), n=6, m=3)

    def pilgrim(part, tone=0x5b3f29):
        g.on_head(part).set(tone, PLAIN).rings([(1.712, .262, .258), (1.735, .255, .250), (1.742, .140, .146), (1.815, .124, .130), (1.852, .080, .086)], n=12)
        g.set(WHITE, TEAM).rings([(1.746, .144, .150), (1.776, .137, .143)], n=11)
        g.on_head(part)
        shell(g, (0, 1.795, .138), 1.2)
    pilgrim(HAT_A)
    kerchief(g, HAT_B, 0x7c5d40, PLAIN)
    g.on_head(HAT_B)
    shell(g, (0, 1.765, .126), .9)
    pilgrim(AGE1, 0x4c3a2c)
    cap(g, AGE2, IRON, k=1.02)
    g.on_head(AGE2).set(IRON, METAL).rings([(1.690, .222, .226), (1.712, .150, .156)], n=12)
    shell(g, (0, 1.775, .134), 1.2)
    cap(g, AGE3, STEEL, k=1.04)
    # the two towers of the cathedral as a crest
    g.on_head(AGE3)
    for s in (1, -1):
        g.set(0xd8c39a, PLAIN).box((s * .062, 1.895, 0), (.062, .170, .062))
        g.set(0xb0583a, PLAIN).loft([dict(c=(s * .062, 1.980, 0), r=.050), dict(c=(s * .062, 2.060, 0), r=.004)], n=4, phase=0)
    g.set(0xd8c39a, PLAIN).box((0, 1.860, 0), (.080, .090, .050))
    shell(g, (0, 1.735, .150), 1.2)
    return g


def ears(g, part, x=.075, y=1.775, h=.120, color=HAIR_C, mat=HAIR):
    g.on_head(part)
    for s in (1, -1):
        g.set(color, mat).loft([dict(c=(s * x, y, -.005), r=(.050, .024)), dict(c=(s * (x + .012), y + h * .55, -.005), r=(.028, .015)), dict(c=(s * (x + .022), y + h, -.002), r=(.004, .004))], n=5)
        if not g.lod:
            g.set(0xe8a3a0, PLAIN).box((s * (x + .008), y + h * .36, .015), (.030, h * .5, .010), rot=rz(-s * 9), taper=(.2, 1))


def cats(lod=0):
    g = Folk(lod)
    fur = HAIR_C
    g.at().set(fur, HAIR, part=ALWAYS)
    g.loft([dict(c=(0, 1.40, -.010), r=(.105, .098), bone=w2('chest', 'head', .6)), dict(c=(0, 1.53, .000), r=(.090, .090), bone=H)], n=8, cap0=False, cap1=False)
    g.on_head().rings([(1.500, .060, .058, .030), (1.545, .118, .108, .016), (1.620, .146, .128, .004), (1.700, .138, .122, -.004), (1.775, .098, .092, -.010), (1.805, .045, .045, -.012)], n=11)
    ears(g, ALWAYS)
    g.on_head().set(0xf6efe2, PLAIN)
    for s in (1, -1):
        g.ball((s * .030, 1.572, .125), (.040, .031, .034), n=7, m=4)
    g.ball((0, 1.535, .112), (.036, .026, .030), n=6, m=3)
    g.set(0xd9707a, PLAIN).box((0, 1.603, .154), (.030, .020, .016), taper=(1.2, 1))
    if not g.lod:
        for s in (1, -1):
            g.set(0x9ccf5a, PLAIN).ball((s * .058, 1.650, .108), (.027, .025, .016), n=7, m=4)
            g.set(INK, PLAIN).box((s * .058, 1.650, .124), (.009, .036, .008))
            g.set(0xfaf6ea, PLAIN)
            for d in (-1, 0, 1):
                g.tube((s * .055, 1.572 + d * .010, .140), (s * .200, 1.578 + d * .034, .105), .0035, .0015, n=3)
    tail(g, [(.93, -.120, .030), (.88, -.260, .036), (.95, -.400, .036), (1.12, -.460, .034), (1.27, -.420, .016)], fur, HAIR)
    straw_hat(g, HAT_A, .045, .92)
    kerchief(g, HAT_B, k=1.02, y=-.01)
    g.on_head(AGE1).set(WHITE, TEAM).rings([(1.690, .143, .128, -.003), (1.735, .128, .116, -.006)], n=11)
    cap(g, AGE2, y=.010, k=1.03)
    cap(g, AGE3, STEEL, y=.010, k=1.06)
    plume(g, AGE3, 1.88)
    for part in (AGE2, AGE3):
        ears(g, part, .085, 1.790, .130, IRON if part == AGE2 else 0xd8a53a, METAL)
    # a bell on the collar
    g.at().set(WHITE, TEAMDARK, part=ALWAYS, bone=w2('head', 'chest', .5)).loft([dict(c=(0, 1.468, 0), r=(.108, .104)), dict(c=(0, 1.500, .002), r=(.104, .102))], n=9)
    g.set(0xe6b93f, METAL).ball((0, 1.462, .112), .030, n=7, m=4)
    return g


def geese(lod=0):
    g = Folk(lod)
    down = 0xffffff
    neck = [(1.38, .125, .115, -.010, ('chest', 'head', .8)), (1.47, .088, .086, .010, ('head', 'chest', .5)), (1.60, .064, .066, .022, ('head', 'head', 1)), (1.74, .056, .060, .018, ('head', 'head', 1)), (1.84, .062, .070, .014, ('head', 'head', 1))]
    g.at().set(down, PLAIN, part=ALWAYS)
    g.loft([dict(c=(0, y, z), r=(a, b), bone=w2(*bn)) for y, a, b, z, bn in neck], n=9, cap0=False)
    g.set(part=ALWAYS, bone=H)
    g.loft([dict(c=(0, 1.90, -.075), r=(.030, .034), v=(0, 1, 0)), dict(c=(0, 1.90, -.030), r=(.074, .078), v=(0, 1, 0)), dict(c=(0, 1.895, .040), r=(.082, .084), v=(0, 1, 0)), dict(c=(0, 1.880, .105), r=(.058, .058), v=(0, 1, 0))], n=9)
    g.set(0xe98b2a, PLAIN)
    g.loft([dict(c=(0, 1.875, .095), r=(.052, .046), v=(0, 1, 0)), dict(c=(0, 1.862, .170), r=(.044, .026), v=(0, 1, 0)), dict(c=(0, 1.852, .232), r=(.026, .010), v=(0, 1, 0))], n=8)
    g.ball((0, 1.920, .100), (.028, .022, .026), n=6, m=3)
    g.eyes(.066, 1.912, .058, .014)
    if not g.lod:   # an angry brow
        g.set(0xbdb6a6, PLAIN)
        for s in (1, -1):
            g.box((s * .062, 1.940, .068), (.012, .012, .055), rot=ry(s * 12) @ rx(22))
    tail(g, [(.95, -.110, .085), (.98, -.240, .070), (1.08, -.350, .012)], down, PLAIN)
    # folded wings behind the arms
    g.on_body(ALWAYS, ('chest', 'spine', .7)).set(down, PLAIN)
    for s in (1, -1):
        g.loft([dict(c=(s * .150, 1.36, -.130), r=(.045, .040)), dict(c=(s * .175, 1.18, -.175), r=(.075, .036)), dict(c=(s * .150, .98, -.215), r=(.052, .022)), dict(c=(s * .120, .82, -.245), r=(.010, .006))], n=6)
    g.set(WHITE, TEAM, part=ALWAYS, bone=w2('head', 'chest', .6)).loft([dict(c=(0, 1.470, .010), r=(.104, .102)), dict(c=(0, 1.520, .016), r=(.088, .088))], n=9)
    g.box((.055, 1.420, .115), (.050, .130, .016), rot=rz(8))

    def small(part, kind):
        g.at().set(part=part, bone=H)
        r = lambda rows, n=9: g.loft([dict(c=(0, y, -.010), r=(a, a * 1.12)) for y, a in rows], n=n)
        if kind == 'straw':
            g.set(STRAW, PLAIN), r([(1.950, .165), (1.968, .100), (2.040, .076)], 11), g.set(WHITE, TEAMDARK), r([(1.970, .102), (1.995, .094)])
        elif kind == 'bonnet':
            g.set(0xf2e2c4, PLAIN), r([(1.930, .100), (1.985, .096), (2.030, .050)]), g.set(WHITE, TEAM).ball((0, 2.03, -.01), .026, n=6, m=3)
        elif kind == 'cap':
            g.set(IRON, METAL), r([(1.935, .096), (1.985, .086), (2.030, .046), (2.050, .010)]), g.set(BRONZE, METAL), r([(1.930, .102), (1.950, .102)])
        else:
            g.set(0xe0ac3a, METAL), r([(1.940, .094), (1.975, .098)])
            for i in range(6):
                a = i / 6 * 2 * math.pi
                g.tube((math.cos(a) * .090, 1.965, math.sin(a) * .10 - .01), (math.cos(a) * .108, 2.060, math.sin(a) * .12 - .01), .020, .004, n=4)
            g.set(STEEL, METAL), r([(1.945, .086), (2.000, .070), (2.035, .015)])
    small(HAT_A, 'straw'), small(HAT_B, 'bonnet'), small(AGE2, 'cap'), small(AGE3, 'crown')
    return g


def glasses(g, y=1.655, z=.134, tone=0x4a3a2a):
    if g.lod:
        return
    g.set(tone, METAL)
    for s in (1, -1):
        for i in range(8):
            a, b = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8
            g.tube((s * .046 + math.cos(a) * .034, y + math.sin(a) * .032, z), (s * .046 + math.cos(b) * .034, y + math.sin(b) * .032, z), .0055, .0055, n=3, caps=False)
        g.tube((s * .080, y, z), (s * .112, y + .005, .02), .005, .005, n=3)
    g.tube((-.013, y, z), (.013, y, z), .006, .006, n=3)


def nonne(lod=0):
    g = Folk(lod)
    g.on_head().set(HAIR_C, HAIR).rings([(1.575, .098, .076, -.050), (1.680, .124, .110, -.026), (1.750, .120, .122, -.010), (1.805, .086, .094, -.008), (1.830, .030, .034, -.010)], n=10)
    g.ball((0, 1.815, -.095), (.066, .062, .060), n=8, m=5)
    glasses(g)
    g.set(0xe79a8e, PLAIN)
    for s in (1, -1):
        g.ball((s * .074, 1.610, .092), (.020, .015, .012), n=5, m=3)
    # shawl, and the apron that never comes off
    shawl(g, 0x8c6f9c, PLAIN, low=1.16, k=.98)
    g.set(WHITE, TEAM)
    g.loft([dict(c=(0, 1.110, .004), r=(.268, .190), bone=w2('chest', 'spine', .7)), dict(c=(0, 1.180, .004), r=(.264, .188), bone=w2('chest', 'spine', .8))], n=10, power=2.4, cap0=False, cap1=False)
    kerchief(g, HAT_B)
    kerchief(g, AGE1)

    def pan(part, tone, big):
        g.on_head(part).set(tone, METAL)
        if big:       # the pot
            g.rings([(1.690, .150, .156), (1.860, .150, .156), (1.878, .140, .146)], n=12)
            for s in (1, -1):
                g.box((s * .175, 1.800, 0), (.050, .024, .070))
            g.set(WHITE, TEAM).rings([(1.745, .153, .159), (1.785, .153, .159)], n=12, cap0=False, cap1=False)
        else:         # the colander
            g.rings([(1.690, .168, .174), (1.706, .146, .152), (1.780, .132, .138), (1.845, .086, .092), (1.868, .040, .042)], n=12)
            g.set(shade(tone, .45), PLAIN)
            for i in range(0 if g.lod else 10):
                a = 2 * math.pi * i / 10
                g.ball((math.cos(a) * .134, 1.765 + .028 * (i % 2), math.sin(a) * .140), .010, n=4, m=2)
    pan(AGE2, 0xa9b0b6, False), pan(AGE3, 0xb9793f, True)
    crown(g, AGE3, 1.870, .090, .070)
    g.in_hand(SWORD).set(0xd8b07a, PLAIN).tube((0, .10, 0), (0, .60, 0), .058, .058, n=9)      # rolling pin
    g.set(0xa8743f, PLAIN).tube((0, -.09, 0), (0, .10, 0), .021, .024, n=6), g.tube((0, .60, 0), (0, .74, 0), .024, .021, n=6)
    g.in_hand(SPEAR, 1.0)
    haft(g, -.90, 1.18, .019, WOOD)                                                             # broom, bristles first
    g.set(0xcda750, PLAIN).loft([dict(c=(0, 1.12, 0), r=(.030, .036)), dict(c=(0, 1.22, 0), r=(.046, .090)), dict(c=(0, 1.50, 0), r=(.060, .150))], n=8)
    g.set(WHITE, TEAM).loft([dict(c=(0, 1.185, 0), r=(.044, .076)), dict(c=(0, 1.215, 0), r=(.050, .092))], n=8)
    g.in_hand(CLUB).set(WHITE, TEAM)                                                             # the slipper
    g.loft([dict(c=(0, -.08, 0), r=(.018, .040)), dict(c=(0, .10, .004), r=(.020, .046)), dict(c=(0, .30, .008), r=(.022, .062)), dict(c=(0, .38, .008), r=(.010, .030))], n=8)
    g.set(0xe8c9b0, PLAIN).ball((.022, .285, .008), (.034, .070, .058), n=7, m=4)
    return g


def fork(g, part, y0, y1, k):
    g.in_hand(part, k).set(STEEL, METAL)
    g.tube((0, y0, 0), (0, y1, 0), .024, .017, n=6)
    g.loft([dict(c=(0, y1 - .02, 0), r=(.014, .020)), dict(c=(0, y1 + .06, 0), r=(.013, .090)), dict(c=(0, y1 + .12, 0), r=(.012, .095))], n=6)
    for z in (-.075, -.025, .025, .075):
        g.tube((0, y1 + .11, z), (0, y1 + .34, z), .013, .005, n=4)


def anolini(lod=0):
    g = Folk(lod)
    dough = SKIN_C
    g.at().set(dough, SKIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.42, -.010), r=(.078, .074), bone=w2('chest', 'head', .6)), dict(c=(0, 1.54, .0), r=(.070, .068), bone=H)], n=7, cap0=False, cap1=False)
    g.on_head()
    n = 24 if not g.lod else 12
    cy = 1.680

    def disc(z, r, wave):
        return [g.vert((math.cos(2 * math.pi * i / n) * r * (1 + wave * (1 if i % 2 else -1)), cy + math.sin(2 * math.pi * i / n) * r * (1 + wave * (1 if i % 2 else -1)), z)) for i in range(n)]
    g.set(dough, SKIN)
    loops = [disc(-.105, .070, 0), disc(-.080, .130, 0), disc(-.022, .165, 0), disc(-.012, .232, .035), disc(.014, .232, .035), disc(.024, .168, 0), disc(.082, .138, 0), disc(.118, .080, 0)]
    for a, b in zip(loops[:-1], loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(a[i], a[j], b[j], b[i])
    g.face(*loops[-1]), g.face(*reversed(loops[0]))
    g.eyes(.056, 1.710, .104, .020, white=True)
    if not g.lod:
        g.set(0x9b4a35, PLAIN)
        for i in range(6):
            a, b = math.radians(205 + 130 * i / 6), math.radians(205 + 130 * (i + 1) / 6)
            g.tube((math.cos(a) * .062, 1.672 + math.sin(a) * .050, .112), (math.cos(b) * .062, 1.672 + math.sin(b) * .050, .112), .007, .007, n=3)
    g.on_head(HAT_A).set(0xfaf7ee, PLAIN).rings([(1.850, .100, .100), (1.915, .098, .098), (1.930, .135, .135), (1.985, .150, .150), (2.030, .100, .100)], n=10)
    g.on_head(HAT_B).set(0x4f8f3d, PLAIN)
    for s in (1, -1):
        g.loft([dict(c=(s * .008, 1.890, 0), r=(.012, .020)), dict(c=(s * .070, 1.950, .010), r=(.014, .052)), dict(c=(s * .150, 1.975, .020), r=(.003, .006))], n=5)
    g.on_head(AGE1).set(WHITE, TEAM).rings([(1.850, .108, .098), (1.890, .098, .092), (1.925, .040, .040)], n=9)
    g.on_head(AGE2).set(0xa9b0b6, METAL).rings([(1.838, .176, .150), (1.852, .148, .128), (1.920, .118, .108), (1.968, .060, .060)], n=12)
    g.on_head(AGE3).set(0xb9793f, METAL).rings([(1.835, .178, .152), (1.860, .160, .138), (1.905, .085, .078), (1.925, .030, .030)], n=12)
    g.ball((0, 1.950, 0), .030, n=7, m=4)
    crown(g, AGE3, 1.868, .120, .075)
    # a napkin at the neck
    g.at().set(0xfaf7ee, PLAIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.395, .0), r=(.190, .150), bone=w2('chest', 'chest', 1)), dict(c=(0, 1.470, .0), r=(.098, .094), bone=w2('chest', 'head', .6))], n=9, cap0=False, cap1=False)
    g.set(bone=w2('chest', 'spine', .8)).box((0, 1.285, .172), (.200, .230, .014), taper=(1, 1))
    g.set(WHITE, TEAM).box((0, 1.195, .181), (.200, .030, .006))
    fork(g, SWORD, -.10, .42, 1.15), fork(g, SPEAR, -.90, 1.18, 1.0)
    return g


def bureau(lod=0):
    g = Folk(lod)
    g.on_head().set(HAIR_C, HAIR).rings([(1.580, .096, .074, -.050), (1.680, .118, .106, -.028), (1.745, .113, .116, -.012), (1.800, .070, .078, -.010)], n=9)
    for s in (1, -1):
        g.tube((s * .006, 1.578, .138), (s * .070, 1.566, .130), .020, .014, n=5), g.tube((s * .070, 1.566, .130), (s * .108, 1.600, .112), .014, .003, n=5)
    glasses(g, tone=0x2b2b2e)

    def bowler(part, tone, mat, k=1.0, tall=0.0):
        g.on_head(part).set(tone, mat).rings([(1.728, .178 * k, .188 * k), (1.742, .180 * k, .190 * k), (1.746, .126, .134), (1.815 + tall, .124, .132), (1.866 + tall, .082 if not tall else .122, .090 if not tall else .130), (1.884 + tall, .028 if not tall else .110, .030 if not tall else .118)], n=12)
        g.set(WHITE, TEAM).rings([(1.748, .130, .138), (1.780, .129, .137)], n=12)
    bowler(HAT_A, 0x2c2a2e, PLAIN), bowler(AGE1, 0x2c2a2e, PLAIN), bowler(AGE2, 0x767d84, METAL), bowler(AGE3, 0x9aa3ab, METAL, 1.04, .085)
    g.on_head(HAT_B).set(0x3f7d58, PLAIN).rings([(1.700, .124, .130), (1.735, .122, .128)], n=11), g.box((0, 1.705, .165), (.190, .012, .095), rot=rx(16))
    g.on_head(AGE3).set(0xb3282d, PLAIN).loft([dict(c=(0, 1.835, .128), r=.040, v=(0, 1, 0)), dict(c=(0, 1.835, .146), r=.034, v=(0, 1, 0))], n=9)      # sealing wax
    # white collar, dark tie, pencil behind the ear
    g.at().set(0xf7f4ec, PLAIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.415, .0), r=(.150, .128), bone=w2('chest', 'chest', 1)), dict(c=(0, 1.490, .002), r=(.092, .094), bone=w2('chest', 'head', .6))], n=9, cap0=False, cap1=False)
    g.on_body().box((0, 1.310, .150), (.130, .210, .020))
    g.set(0x26242a, PLAIN).box((0, 1.405, .150), (.044, .036, .026)), g.box((0, 1.290, .168), (.050, .210, .014), taper=(1, 1))
    g.set(0x3b3941, PLAIN)
    for s in (1, -1):
        g.box((s * .110, 1.300, .150), (.070, .270, .026), rot=rz(s * 13))
    g.on_head().set(0xe9b83a, PLAIN).tube((-.118, 1.700, .070), (-.122, 1.710, -.080), .010, .010, n=5)
    g.in_hand(SWORD).set(0x8a5a36, PLAIN).tube((0, -.10, 0), (0, .40, 0), .024, .022, n=7), g.ball((0, .43, 0), (.050, .042, .050), n=8, m=4)      # the stamp
    g.set(0x6d4928, PLAIN).box((0, .53, 0), (.150, .120, .210), bevel=.012)
    g.set(0xb3282d, PLAIN).box((0, .605, 0), (.140, .034, .200))
    g.in_hand(SPEAR, 1.0).set(0x3a3035, PLAIN).tube((0, -.90, 0), (0, .62, 0), .017, .017, n=6)                                                    # the umbrella
    g.set(WHITE, TEAM).loft([dict(c=(0, .40, 0), r=(.070, .070)), dict(c=(0, .56, 0), r=(.082, .082)), dict(c=(0, 1.24, 0), r=(.020, .020))], n=8)
    g.set(STEEL, METAL).tube((0, 1.22, 0), (0, 1.54, 0), .016, .003, n=5)
    g.set(0x8a5a36, PLAIN).tube((0, -.90, 0), (0, -.98, .05), .022, .022, n=6), g.tube((0, -.98, .05), (0, -.90, .11), .022, .018, n=6)
    return g


FOLK = dict(elves=elves, dwarves=dwarves, orcs=orcs, fungi=fungi, salso=salso, fidenza=fidenza, cats=cats, geese=geese, nonne=nonne, anolini=anolini, bureau=bureau)
