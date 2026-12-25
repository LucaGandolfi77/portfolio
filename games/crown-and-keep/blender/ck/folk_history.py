"""Kits of the peoples that came out of a chronicle, of its margins, or of the bench opposite. Same conventions as folk.py."""
import math
from .geo import PLAIN, TEAM, GLOW, METAL, SKIN, HAIR, TEAMDARK, shade
from .people import (B, BRONZE, HAIR_C, IRON, LEATHER, LEATHER_D, SKIN_C, STEEL, WHITE, WOOD, haft, w2)
from .rig import rx, ry, rz
from .folk import (Folk, ALWAYS, HAT_A, HAT_B, AGE1, AGE2, AGE3, SWORD, SPEAR, CLUB, H, INK, STRAW,
                   beard, cap, crown, glasses, kerchief, plume, shawl, straw_hat, tail)

GOLD = 0xe0ac3a


def skull(g, rows, tone, mat=SKIN, n=11, neck=.074):
    """A whole head: neck stub and stacked rings."""
    g.at().set(tone, mat, part=ALWAYS)
    g.loft([dict(c=(0, 1.40, -.010), r=(neck + .012, neck + .006), bone=w2('chest', 'head', .6)), dict(c=(0, 1.55, .0), r=(neck, neck - .004), bone=H)], n=8, cap0=False, cap1=False)
    g.on_head().set(tone, mat).rings(rows, n=n)


def laurel(g, part, y=1.735, r=.135, tone=0x5f8a43):
    g.on_head(part).set(tone, PLAIN)
    for i in range(10 if not g.lod else 6):
        a = 2 * math.pi * i / (10 if not g.lod else 6)
        g.box((math.cos(a) * r, y, math.sin(a) * r * 1.06), (.014, .058, .036), rot=ry(-math.degrees(a)) @ rx(38), taper=(1, .3))


# ───────────────────────────── the Lost Legion ─────────────────────────────

def rome(lod=0):
    g = Folk(lod)
    # knotted scarf and leather strips over the thighs
    g.at().set(0xb23a30, PLAIN, part=ALWAYS)
    g.loft([dict(c=(0, 1.400, .0), r=(.150, .128), bone=w2('chest', 'chest', 1)), dict(c=(0, 1.485, .004), r=(.094, .096), bone=w2('chest', 'head', .6))], n=9, cap0=False, cap1=False)
    g.on_body().box((0, 1.385, .140), (.060, .075, .035), taper=(.6, 1))
    g.set(LEATHER, PLAIN, bone=w2('pelvis', 'pelvis', 1))
    straps = (9, 5, 3)[lod]
    for i in range(straps):
        a = math.radians(-70 + 140 * i / (straps - 1))
        g.at().box((math.sin(a) * .215, .830, math.cos(a) * .165), (.050, .200, .014), rot=ry(math.degrees(a)))
        if not lod:
            g.set(BRONZE, METAL).ball((math.sin(a) * .222, .765, math.cos(a) * .174), .013, n=4, m=2)
        g.set(LEATHER, PLAIN)
    laurel(g, HAT_A)
    straw_hat(g, HAT_B)

    def galea(part, tone, crest):
        cap(g, part, tone, k=1.05, rim=BRONZE)
        g.on_head(part).set(tone, METAL).loft([dict(c=(0, 1.660, -.120), r=(.110, .030)), dict(c=(0, 1.610, -.185), r=(.125, .012))], n=8)          # neck guard
        for s in (1, -1):
            g.box((s * .112, 1.605, .045), (.016, .125, .080), taper=(1, .55))
        g.set(BRONZE, METAL).box((0, 1.752, .145), (.220, .022, .026))
        if crest:
            g.tube((0, 1.86, 0), (0, 1.91, 0), .014, .014, n=5)
            g.set(WHITE, TEAM)
            n = (9, 5, 4)[lod]
            along = crest == 'x'
            for i in range(n):
                a = math.radians(-78 + 156 * i / (n - 1))
                x, y = math.sin(a) * .150, 1.80 + math.cos(a) * .150
                c, size = ((x, y, -.005), (.050, .100, .040)) if along else ((0, y, -x), (.040, .100, .050))
                g.box(c, size, rot=rz(-math.degrees(a)) if along else rx(-math.degrees(a)))
    galea(AGE1, 0x9a7a45, ''), galea(AGE2, IRON, 'z'), galea(AGE3, 0xd8a53a, 'x')
    g.in_hand(SWORD, 1.0).set(0x6b4526, PLAIN).tube((0, -.09, 0), (0, .10, 0), .022, .020, n=6), g.ball((0, -.11, 0), .034, n=6, m=4)
    g.set(BRONZE, METAL).box((0, .115, 0), (.050, .034, .120)), g.set(STEEL, METAL).box((0, .345, 0), (.016, .430, .070)), g.box((0, .605, 0), (.014, .095, .070), taper=(1, .1))
    g.in_hand(SPEAR, 1.0)
    haft(g, -.80, .78, .019, WOOD)
    g.set(IRON, METAL).box((0, .80, 0), (.050, .110, .050)), g.tube((0, .85, 0), (0, 1.46, 0), .012, .010, n=5), g.loft([dict(c=(0, 1.44, 0), r=(.022, .022)), dict(c=(0, 1.58, 0), r=(.002, .002))], n=4)
    return g


# ───────────────────────────── Vikings ─────────────────────────────

def vikings(lod=0):
    g = Folk(lod)
    beard(g, 1.16, .088, .048)
    g.at().set(BRONZE, METAL, part=ALWAYS, bone=w2('head', 'chest', .45)).ball((0, 1.215, .190), (.034, .022, .034), n=6, m=3)
    g.on_head().set(HAIR_C, HAIR)
    for s in (1, -1):        # plaits
        g.at().set(HAIR_C, HAIR, part=ALWAYS)
        for i, (y, r) in enumerate(((1.50, .034), (1.435, .032), (1.375, .028), (1.320, .022))):
            g.ball((s * (.118 + .010 * i), y, .040 + .012 * i), (r, .040, r), n=6, m=3, bone=w2('head', 'chest', .8 - .15 * i))
    shawl(g, 0x7a6148, PLAIN, low=1.27, k=1.03)          # fur on the shoulders
    g.at().set(0x8d7356, PLAIN, part=ALWAYS, bone=w2('chest', 'chest', 1))
    for i in range(12 if not lod else 6):
        a = 2 * math.pi * i / (12 if not lod else 6)
        g.ball((math.cos(a) * .215, 1.355, math.sin(a) * .140), (.062, .046, .052), n=5, m=3)

    def horns(part, y, tone=0xf0e6cc):
        g.on_head(part).set(tone, PLAIN)
        for s in (1, -1):
            pts = [(s * .115, y, 0, .036), (s * .195, y + .040, 0, .030), (s * .235, y + .130, .004, .018), (s * .225, y + .215, .012, .003)]
            for (x0, y0, z0, r0), (x1, y1, z1, r1) in zip(pts[:-1], pts[1:]):
                g.tube((x0, y0, z0), (x1, y1, z1), r0, r1, n=6)
    # the souvenir: tin, horns and a price tag
    cap(g, HAT_A, 0xb9bfc4, y=-.005, k=1.02, rim=GOLD), horns(HAT_A, 1.755)
    g.on_head(HAT_A).set(0xfaf6ea, PLAIN).box((.150, 1.655, .060), (.008, .070, .050), rot=rx(12))
    g.on_head(HAT_B).set(0x7a6148, PLAIN).rings([(1.690, .142, .150), (1.740, .146, .154), (1.760, .124, .132)], n=11), g.set(WHITE, TEAM).rings([(1.755, .122, .130), (1.835, .084, .092), (1.880, .014, .016)], n=9)

    def spangen(part, tone, ridge, mask):
        cap(g, part, tone, k=1.04, rim=ridge)
        g.on_head(part).set(ridge, METAL)
        g.loft([dict(c=(0, 1.72, .146), r=(.014, .010)), dict(c=(0, 1.835, .100), r=(.014, .014)), dict(c=(0, 1.885, .0), r=(.014, .014)), dict(c=(0, 1.835, -.100), r=(.014, .014)), dict(c=(0, 1.72, -.146), r=(.014, .010))], n=5)
        if mask:             # spectacles and nose guard, as on the helmet of Gjermundbu
            for s in (1, -1):
                for i in range(7 if not lod else 0):
                    a, b = math.pi * 2 * i / 7, math.pi * 2 * (i + 1) / 7
                    g.tube((s * .047 + math.cos(a) * .042, 1.662 + math.sin(a) * .036, .132), (s * .047 + math.cos(b) * .042, 1.662 + math.sin(b) * .036, .132), .010, .010, n=4)
            g.box((0, 1.640, .148), (.020, .110, .018))
    spangen(AGE1, LEATHER, LEATHER_D, False), spangen(AGE2, IRON, BRONZE, True), spangen(AGE3, STEEL, GOLD, True)
    plume(g, AGE3, 1.90, .9)
    g.in_hand(SWORD, 1.05)
    haft(g, -.12, .66, .019, 0x6b4526)
    g.set(IRON, METAL).box((0, .58, .0), (.046, .110, .056))
    g.plate([(.02, .555), (.02, .615), (.110, .660), (.175, .735), (.215, .610), (.200, .470), (.110, .520)], .024)
    g.set(STEEL, METAL).plate([(.172, .742), (.205, .715), (.232, .605), (.214, .462), (.190, .470), (.206, .610)], .010)
    g.set(WHITE, TEAM).tube((0, .40, 0), (0, .50, 0), .026, .026, n=6)
    return g


# ───────────────────────────── the Danse Macabre ─────────────────────────────

def danse(lod=0):
    g = Folk(lod)
    bone, dark = SKIN_C, 0x2a2430
    skull(g, [(1.560, .058, .056, .040), (1.590, .072, .074, .034), (1.622, .078, .086, .024), (1.640, .100, .104, .010), (1.700, .122, .130, -.004), (1.770, .110, .118, -.010), (1.820, .066, .072, -.014), (1.835, .020, .022, -.014)], bone, neck=.040)
    g.on_head()
    for s in (1, -1):        # sockets with a spark in them
        g.set(dark, PLAIN).ball((s * .046, 1.672, .106), (.033, .036, .020), n=8, m=4)
        if not lod:
            g.set(0xffc15a, GLOW).ball((s * .046, 1.668, .122), .010, n=5, m=3)
    g.set(dark, PLAIN).box((0, 1.622, .112), (.022, .034, .014), taper=(.3, 1))
    g.box((0, 1.584, .108), (.092, .012, .012))
    if not lod:
        for i in range(5):
            g.box((-.034 + .017 * i, 1.584, .112), (.004, .032, .010))
    # ribs and collar bones over the tunic
    g.on_body().set(bone, SKIN)
    g.box((0, 1.290, .164), (.026, .230, .016))
    for i in range((4, 3, 2)[lod]):
        y = 1.375 - .058 * i
        for s in (1, -1):
            g.tube((s * .010, y, .168), (s * (.120 - .008 * i), y + .016, .138), .013, .010, n=4), g.tube((s * (.120 - .008 * i), y + .016, .138), (s * (.180 - .010 * i), y + .036, .070), .010, .008, n=4)
    # villagers: flowers for the ball, a gravedigger's hood
    g.on_head(HAT_A).set(0x5f8a43, PLAIN).rings([(1.745, .126, .134), (1.775, .124, .132)], n=10)
    for i in range(8 if not lod else 5):
        a = 2 * math.pi * i / (8 if not lod else 5)
        g.set((0xc8414b, 0xf4e9ef, 0xe9a33c)[i % 3], PLAIN).ball((math.cos(a) * .130, 1.770, math.sin(a) * .138), .034, n=5, m=3)
    kerchief(g, HAT_B, 0x4a4454, PLAIN, k=1.04)
    # everyone dances: the fool, the bishop, the king
    g.on_head(AGE1).set(WHITE, TEAMDARK).rings([(1.740, .128, .136), (1.790, .126, .132)], n=10)
    for i, (x, z, lean) in enumerate(((.17, .02, 1), (-.17, .02, -1), (0, -.16, 0))):
        g.set(WHITE if i != 1 else 0xd9a63a, TEAM if i != 1 else PLAIN)
        g.loft([dict(c=(x * .35, 1.780, z * .4), r=(.074, .070)), dict(c=(x * .85, 1.885, z * .9), r=(.046, .044)), dict(c=(x * 1.35, 1.840, z * 1.5), r=(.014, .014))], n=6)
        g.set(GOLD, METAL).ball((x * 1.42, 1.815, z * 1.6), .024, n=6, m=3)
    g.on_head(AGE2).set(0xf2ead6, PLAIN)
    g.loft([dict(c=(0, 1.745, -.004), r=(.128, .134)), dict(c=(0, 1.860, -.004), r=(.138, .104)), dict(c=(0, 1.960, -.004), r=(.090, .058)), dict(c=(0, 2.045, -.004), r=(.010, .012))], n=10)
    g.set(WHITE, TEAM).rings([(1.748, .131, .137, -.004), (1.785, .134, .130, -.004)], n=10), g.box((0, 1.890, .096), (.030, .190, .014), rot=rx(-18))
    g.on_head(AGE3).set(WHITE, TEAM).rings([(1.755, .118, .126), (1.850, .090, .096), (1.885, .030, .032)], n=9)
    crown(g, AGE3, 1.755, .128, .110)
    g.in_hand(SPEAR, 1.0)    # the scythe, blade across the top
    haft(g, -.90, 1.22, .019, 0x4a3528)
    g.set(STEEL, METAL)
    pts = [(.00, 1.225, .060), (.16, 1.270, .056), (.32, 1.250, .046), (.46, 1.170, .030), (.55, 1.060, .004)]
    for (z0, y0, h0), (z1, y1, h1) in zip(pts[:-1], pts[1:]):
        g.plate([(z0, y0), (z1, y1), (z1, y1 - h1), (z0, y0 - h0)], .016)
    g.in_hand(SWORD, 1.0).set(bone, SKIN).tube((0, -.06, 0), (0, .50, 0), .024, .020, n=7)      # somebody's thigh bone
    for y in (-.09, .53):
        for z in (.026, -.026):
            g.ball((0, y, z), (.034, .040, .032), n=6, m=4)
    return g


# ───────────────────────────── the Clockwork Court ─────────────────────────────

def gear(g, c, r, thick, teeth=9, axis='z'):
    """A toothed wheel facing `axis`."""
    n = teeth * 2
    pts = [(math.cos(math.pi * 2 * i / n) * r * (1.0 if i % 2 else .80), math.sin(math.pi * 2 * i / n) * r * (1.0 if i % 2 else .80)) for i in range(n)]
    keep = g.xf
    import numpy as np
    m = np.eye(4)
    m[:3, 3] = c
    g.xf = keep @ m
    g.plate(pts, thick, axis=axis)
    g.xf = keep


def automata(lod=0):
    g = Folk(lod)
    brass, dark = 0xc48f45, 0x5a3f24
    skull(g, [(1.555, .078, .080, .012), (1.570, .102, .104, .010), (1.690, .118, .122, .004), (1.700, .124, .128, .004), (1.716, .124, .128, .004), (1.726, .112, .118, .002), (1.790, .092, .098, .0), (1.832, .040, .044, .0)], brass, METAL, 12, .046)
    g.on_head()
    for s in (1, -1):
        g.set(dark, METAL).ball((s * .046, 1.655, .108), (.036, .036, .016), n=9, m=4)
        g.set(0x9ff0e0, GLOW).ball((s * .046, 1.655, .120), (.022, .022, .012), n=8, m=3)
        g.set(0xd8a53a, METAL).ball((s * .122, 1.650, .010), (.018, .036, .036), n=8, m=4)
    g.set(dark, METAL).box((0, 1.594, .112), (.076, .022, .012))
    if not lod:
        g.set(0xf0dfae, PLAIN)
        for i in range(4):
            g.box((-.027 + .018 * i, 1.594, .118), (.012, .015, .008))
    # chest plate with a turning heart, and the key on the back
    g.on_body().set(brass, METAL)
    g.loft([dict(c=(0, 1.300, .150), r=.088, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.300, .172), r=.082, u=(1, 0, 0), v=(0, 1, 0))], n=12)
    g.set(0xe6bf62, METAL), gear(g, (0, 1.300, .182), .060, .016, 8)
    g.set(dark, METAL).ball((0, 1.300, .192), .016, n=6, m=3)
    g.set(0xe6bf62, METAL).tube((0, 1.300, -.150), (0, 1.300, -.300), .018, .018, n=7)
    for s in (1, -1):
        for i in range(7 if not lod else 4):
            q = 7 if not lod else 4
            a, b = 2 * math.pi * i / q, 2 * math.pi * (i + 1) / q
            g.tube((s * .066 + math.cos(a) * .054, 1.300 + math.sin(a) * .058, -.312), (s * .066 + math.cos(b) * .054, 1.300 + math.sin(b) * .058, -.312), .015, .015, n=4, caps=False)
    for s in (1, -1):        # shoulder domes
        g.at().set(brass, METAL, part=ALWAYS, bone=w2('uarmL' if s > 0 else 'uarmR', 'chest', .6)).ball((s * .235, 1.410, 0), (.080, .070, .085), n=9, m=5)

    def turban(part, tone, mat, jewel, k=1.0):
        g.on_head(part).set(tone, mat).rings([(1.700, .128, .134), (1.725, .158 * k, .166 * k), (1.765, .166 * k, .172 * k), (1.810, .140 * k, .146 * k), (1.850, .080, .086), (1.866, .020, .022)], n=11)
        if not lod:
            g.set(shade(tone, .82) if mat == PLAIN else tone, PLAIN if mat == PLAIN else TEAMDARK)
            for i in range(3):
                g.tube((-.150 * k, 1.735 + .030 * i, .060), (.070 * k, 1.800 + .022 * i, .140), .011, .011, n=4)
        g.set(jewel, GLOW if part != HAT_A else METAL).ball((0, 1.790, .160 * k), (.024, .030, .016), n=6, m=3)
    turban(HAT_A, 0xf1e8d4, PLAIN, GOLD)
    g.on_head(HAT_B).set(WHITE, TEAM).rings([(1.720, .118, .124), (1.850, .090, .096), (1.858, .020, .020)], n=11), g.set(GOLD, METAL).tube((0, 1.855, 0), (.060, 1.880, -.070), .008, .008, n=4), g.ball((.095, 1.820, -.090), (.016, .034, .016), n=5, m=3)
    turban(AGE1, WHITE, TEAM, 0x9ff0e0)
    for part, tone, y in ((AGE2, IRON, .16), (AGE3, 0xe0ac3a, .22)):
        g.on_head(part).set(tone, METAL).rings([(1.700, .136, .142), (1.720, .138, .144), (1.800, .128, .134), (1.880, .080, .086), (1.940, .024, .026), (1.940 + y, .004, .004)], n=12)
        g.set(WHITE, TEAM).rings([(1.725, .140, .146), (1.765, .137, .143)], n=12, cap0=False, cap1=False)
    g.on_head(AGE3)          # peacock fan
    for i in range(7 if not lod else 5):
        q = 7 if not lod else 5
        a = math.radians(-60 + 120 * i / (q - 1))
        x, y = math.sin(a) * .215, 1.850 + math.cos(a) * .215
        g.set(0x2f9c8c, PLAIN).tube((0, 1.850, -.110), (x, y, -.130), .008, .020, n=4), g.set(0x4fd0ff if i % 2 else 0xe0ac3a, METAL).ball((x, y, -.128), (.034, .040, .014), n=7, m=3)
    return g


# ───────────────────────────── the Duchy of Parma ─────────────────────────────

def parma(lod=0):
    g = Folk(lod)
    # the ruff: a pleated collar
    n = 28 if not lod else 14
    g.at().set(0xfaf6ec, PLAIN, part=ALWAYS, bone=w2('chest', 'head', .55))

    def ring(y, r, wave):
        return [g.vert((math.cos(2 * math.pi * i / n) * r, y + (wave if i % 2 else -wave), math.sin(2 * math.pi * i / n) * r * .92 + .006)) for i in range(n)]
    loops = [ring(1.478, .078, .004), ring(1.496, .165, .016), ring(1.476, .168, .016), ring(1.456, .082, .004)]
    for a, b in zip(loops[:-1], loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(a[i], a[j], b[j], b[i])
    # a sash across the chest
    g.on_body().set(WHITE, TEAMDARK)
    g.box((.0, 1.270, .160), (.060, .390, .020), rot=rz(38))
    g.set(GOLD, METAL).ball((-.02, 1.285, .176), (.028, .028, .012), n=8, m=3)
    # villagers: paper cap of the cheese dairy, broad beret
    g.on_head(HAT_A).set(0xfaf7ee, PLAIN).rings([(1.725, .126, .134), (1.830, .118, .126), (1.834, .040, .044)], n=11), g.set(WHITE, TEAM).rings([(1.728, .129, .137), (1.755, .128, .136)], n=11)

    def beret(part, tone, mat, feather):
        g.on_head(part).set(tone, mat)
        g.loft([dict(c=(0, 1.735, 0), r=(.124, .132)), dict(c=(.020, 1.775, -.005), r=(.185, .182)), dict(c=(.035, 1.815, -.010), r=(.170, .168)), dict(c=(.040, 1.840, -.010), r=(.050, .050))], n=12)
        g.set(GOLD, METAL).rings([(1.722, .127, .135), (1.742, .127, .135)], n=11)
        if feather:
            g.set(0xf7f1e0, PLAIN)
            pts = [(.120, 1.780, .080, .012), (.185, 1.870, .010, .030), (.200, 1.900, -.110, .032), (.170, 1.860, -.230, .008)]
            for (x0, y0, z0, r0), (x1, y1, z1, r1) in zip(pts[:-1], pts[1:]):
                g.tube((x0, y0, z0), (x1, y1, z1), r0, r1, n=5)
    beret(HAT_B, 0x6b4a6e, PLAIN, False), beret(AGE1, WHITE, TEAM, True)

    def morion(part, tone, rim, k):
        g.on_head(part).set(tone, METAL).rings([(1.700, .128, .136), (1.765, .130, .140), (1.840, .098, .112), (1.880, .040, .054)], n=11)
        g.set(rim, METAL)    # boat-shaped brim
        m = 16 if not lod else 9
        def lip(r, up):
            return [g.vert((math.sin(2 * math.pi * i / m) * .128 * r, 1.712 + up * math.cos(2 * math.pi * i / m) ** 2 * .085, math.cos(2 * math.pi * i / m) * .136 * (1 + (r - 1) * 1.7))) for i in range(m)]
        for a, b in ((lip(1.0, .2), lip(1.36, 1.0)), (lip(1.36, .86), lip(1.0, .06))):
            for i in range(m):
                j = (i + 1) % m
                g.face(a[i], a[j], b[j], b[i])
        g.set(tone, METAL).loft([dict(c=(0, 1.800, .125), r=(.006, .010)), dict(c=(0, 1.895 + .03 * k, .055), r=(.010, .030)), dict(c=(0, 1.910 + .05 * k, -.010), r=(.010, .040)), dict(c=(0, 1.890 + .03 * k, -.075), r=(.010, .030)), dict(c=(0, 1.790, -.135), r=(.006, .010))], n=5)
    morion(AGE2, IRON, 0x8b949c, 0), morion(AGE3, STEEL, GOLD, 1)
    plume(g, AGE3, 1.84, 1.15)
    g.in_hand(CLUB).set(0x8a4a38, PLAIN)          # a well-aged ham
    g.loft([dict(c=(0, .02, 0), r=(.026, .026)), dict(c=(0, .16, 0), r=(.034, .038)), dict(c=(0, .32, .008), r=(.074, .098)), dict(c=(0, .46, .012), r=(.082, .118)), dict(c=(0, .58, .006), r=(.048, .066))], n=9)
    g.set(0xf0e2c8, PLAIN).ball((0, -.03, 0), (.030, .060, .030), n=6, m=3), g.loft([dict(c=(.062, .46, .020), r=(.052, .075), u=(0, 1, 0), v=(0, 0, 1)), dict(c=(.088, .46, .020), r=(.044, .064), u=(0, 1, 0), v=(0, 0, 1))], n=9)
    return g


# ───────────────────────────── the Umarells ─────────────────────────────

def umarells(lod=0):
    g = Folk(lod)
    g.on_head().set(HAIR_C, HAIR).rings([(1.575, .098, .074, -.050), (1.670, .122, .104, -.030), (1.715, .118, .112, -.018)], n=10)
    for s in (1, -1):        # moustache and eyebrows with a view on things
        g.tube((s * .004, 1.590, .140), (s * .062, 1.578, .130), .022, .010, n=5)
        g.box((s * .046, 1.700, .120), (.046, .014, .018), rot=rz(-s * 10))
    glasses(g, tone=0x4b3526)
    g.set(shade(SKIN_C, .96), SKIN).ball((0, 1.628, .142), (.026, .028, .030), n=6, m=4)
    # waistcoat over a comfortable belly
    g.at().set(0x7f8a5c, PLAIN, part=ALWAYS)
    g.loft([dict(c=(0, .985, .030), r=(.205, .175), bone=w2('pelvis', 'spine', .5)), dict(c=(0, 1.110, .042), r=(.222, .196), bone=w2('spine', 'chest', .6)), dict(c=(0, 1.260, .016), r=(.222, .170), bone=w2('chest', 'spine', .8)), dict(c=(0, 1.400, .0), r=(.190, .135), bone=w2('chest', 'chest', 1))], n=11, power=2.3, cap0=False, cap1=False)
    g.on_body(ALWAYS, ('chest', 'spine', .6)).set(0xf4f0e4, PLAIN).box((0, 1.315, .160), (.075, .160, .020), taper=(1.5, 1), rot=rx(-10))
    g.set(WHITE, TEAM).box((.110, 1.250, .172), (.055, .055, .014))
    if not lod:
        for y in (1.05, 1.13, 1.21):
            g.set(0x3b2d20, PLAIN).ball((0, y, .222 - abs(y - 1.11) * .30), .012, n=5, m=3)

    def coppola(part, tone, mat):
        g.on_head(part).set(tone, mat)
        g.loft([dict(c=(0, 1.715, .000), r=(.132, .140)), dict(c=(0, 1.765, .010), r=(.150, .166)), dict(c=(0, 1.800, .020), r=(.120, .138)), dict(c=(0, 1.818, .020), r=(.040, .046))], n=11)
        g.set(shade(tone, .82) if mat == PLAIN else tone, PLAIN if mat == PLAIN else TEAMDARK).box((0, 1.728, .168), (.150, .016, .075), rot=rx(16), taper=(1, .8)), g.ball((0, 1.824, .020), .016, n=5, m=3)
    coppola(HAT_A, 0x8a7a62, PLAIN), coppola(HAT_B, 0x5d6b74, PLAIN), coppola(AGE1, WHITE, TEAM)

    def hard_hat(part, tone, stripe):
        g.on_head(part).set(tone, PLAIN).rings([(1.712, .150, .162), (1.728, .150, .162), (1.732, .134, .142), (1.800, .126, .134), (1.855, .084, .092), (1.876, .020, .022)], n=12)
        g.box((0, 1.720, .168), (.180, .016, .070), rot=rx(12))
        g.set(shade(tone, .9), PLAIN).loft([dict(c=(0, 1.745, .138), r=(.020, .014)), dict(c=(0, 1.850, .090), r=(.020, .018)), dict(c=(0, 1.890, 0), r=(.020, .018)), dict(c=(0, 1.850, -.090), r=(.020, .018)), dict(c=(0, 1.745, -.138), r=(.020, .014))], n=5)
        g.set(WHITE, TEAM).rings([(1.738, .137, .145), (1.770, .134, .142)], n=12, cap0=False, cap1=False)
    hard_hat(AGE2, 0xf2c230, 0), hard_hat(AGE3, 0xf7f3e6, 0)
    crown(g, AGE3, 1.838, .098, .060)
    for part in (AGE2, AGE3):     # high-visibility waistcoat: two bands
        g.at().set(0xe8f04a if part == AGE2 else 0xff8a2a, GLOW, part=part)
        g.loft([dict(c=(0, 1.150, .040), r=(.226, .200), bone=w2('spine', 'chest', .6)), dict(c=(0, 1.190, .034), r=(.226, .194), bone=w2('spine', 'chest', .5))], n=11, power=2.3, cap0=False, cap1=False)
    # the day's paper, rolled; the sign that stops the traffic
    g.in_hand(SWORD).set(0xf1ecdc, PLAIN).tube((0, -.10, 0), (0, .56, 0), .038, .046, n=8)
    g.set(0x4a4a4e, PLAIN)
    for y in (.08, .20, .32, .44):
        g.tube((0, y, 0), (0, y + .025, 0), .0435 + y * .008, .0435 + y * .008, n=8, caps=False)
    g.set(WHITE, TEAM).tube((0, .50, 0), (0, .56, 0), .049, .049, n=8, caps=False)
    g.in_hand(SPEAR, 1.0)
    haft(g, -.90, 1.12, .018, 0xd8d3c4)
    g.set(0xc9302c, PLAIN).loft([dict(c=(-.014, 1.28, 0), r=.180, u=(0, 1, 0), v=(0, 0, 1)), dict(c=(.014, 1.28, 0), r=.180, u=(0, 1, 0), v=(0, 0, 1))], n=8)
    g.set(0xfaf6ea, PLAIN).box((0, 1.28, 0), (.036, .050, .250))
    return g


# ───────────────────────────── the Snail Knights ─────────────────────────────

def shell(g, c, r, tone, line):
    """A round shell with its coil drawn on both sides; the axis runs along X."""
    x, y, z = c
    g.set(tone, PLAIN).ball((x, y, z), (r * .52, r, r), n=13, m=8)
    g.set(shade(tone, .86), PLAIN).loft([dict(c=(x, y - r * .55, z + r * .55), r=(r * .50, r * .44)), dict(c=(x, y - r * .98, z + r * .72), r=(r * .60, r * .40))], n=9)      # the mouth
    n = (22, 11, 6)[g.lod]
    for s in (1, -1):
        pts = []
        for i in range(n + 1):
            t = i / n
            a, q = 4.6 * math.pi * t - .9, .93 * (1 - t) ** .85
            pts.append((x + s * r * .52 * math.sqrt(max(0, 1 - q * q)) * 1.02, y + math.sin(a) * r * q, z + math.cos(a) * r * q, r * (.115 - .06 * t)))
        g.set(line, PLAIN)
        for p0, p1 in zip(pts[:-1], pts[1:]):
            g.tube(p0[:3], p1[:3], p0[3], p1[3], n=4, caps=False)


def snails(lod=0):
    g = Folk(lod)
    slime = SKIN_C
    skull(g, [(1.545, .082, .078, .010), (1.590, .104, .112, .022), (1.650, .110, .122, .024), (1.715, .100, .104, .008), (1.765, .070, .072, -.004), (1.785, .024, .026, -.006)], slime, SKIN, 11, .092)
    g.on_head()
    for s in (1, -1):        # eyes on stalks, feelers, a mild smile
        g.set(slime, SKIN).tube((s * .046, 1.735, .040), (s * .092, 1.930, .075), .024, .016, n=6)
        g.ball((s * .094, 1.950, .078), .036, n=8, m=5)
        g.set(INK, PLAIN).ball((s * .096, 1.955, .106), (.015, .018, .012), n=6, m=3)
        g.set(shade(slime, .92), SKIN).tube((s * .036, 1.585, .118), (s * .060, 1.560, .180), .015, .009, n=5)
    if not lod:
        g.set(0x8a5a48, PLAIN)
        for i in range(5):
            a, b = math.radians(210 + 24 * i), math.radians(210 + 24 * (i + 1))
            g.tube((math.cos(a) * .052, 1.650 + math.sin(a) * .036, .140), (math.cos(b) * .052, 1.650 + math.sin(b) * .036, .140), .006, .006, n=3)
    # the house on its back
    g.at().set(part=ALWAYS, bone=w2('chest', 'spine', .7))
    shell(g, (0, 1.190, -.330), .300, 0xd9a35c, 0x8f5228)
    g.set(WHITE, TEAM)
    for s in (1, -1):        # straps
        g.on_body(ALWAYS, ('chest', 'spine', .8)).tube((s * .110, 1.440, .060), (s * .125, 1.250, .155), .018, .018, n=4), g.tube((s * .110, 1.440, .060), (s * .130, 1.400, -.130), .018, .018, n=4), g.tube((s * .125, 1.250, .155), (s * .175, 1.100, -.080), .018, .018, n=4)

    def lid(part, tone, mat, rim, y=0.0):      # a cap that leaves room for the stalks
        g.on_head(part).set(tone, mat)
        g.loft([dict(c=(0, 1.700, -.020), r=(.120, .118)), dict(c=(0, 1.755, -.040), r=(.108, .100)), dict(c=(0, 1.820 + y, -.056), r=(.062, .060)), dict(c=(0, 1.840 + y, -.060), r=(.014, .014))], n=10)
        if rim is not None:
            g.set(rim, METAL).rings([(1.690, .124, .122, -.020), (1.712, .124, .122, -.022)], n=10)
    lid(HAT_A, STRAW, PLAIN, None), g.set(STRAW, PLAIN).rings([(1.695, .190, .185, -.025), (1.706, .186, .180, -.025)], n=11)
    lid(HAT_B, 0x7c5a86, PLAIN, None, .04)
    g.on_head(HAT_B).set(0xf0d678, PLAIN).ball((0, 1.885, -.062), .024, n=6, m=3)
    lid(AGE1, WHITE, TEAM, BRONZE)
    lid(AGE2, IRON, METAL, BRONZE, .02), g.set(IRON, METAL).box((0, 1.690, .128), (.022, .095, .016))
    lid(AGE3, STEEL, METAL, GOLD, .03), g.set(GOLD, METAL).box((0, 1.690, .128), (.022, .095, .016))
    plume(g, AGE3, 1.865, .95)
    g.in_hand(SPEAR, 1.0)    # tournament lance with candy stripes
    for i in range(10 if not lod else 5):
        q = 10 if not lod else 5
        y0, y1 = -.55 + 1.95 * i / q, -.55 + 1.95 * (i + 1) / q
        g.set(*((WHITE, TEAM) if i % 2 else (0xf4ecd8, PLAIN))).tube((0, y0, 0), (0, y1, 0), .036 - .022 * i / q, .036 - .022 * (i + 1) / q, n=7, caps=False)
    g.set(STEEL, METAL).loft([dict(c=(0, 1.39, 0), r=.018), dict(c=(0, 1.53, 0), r=.002)], n=5), g.loft([dict(c=(0, .10, 0), r=.085), dict(c=(0, .22, 0), r=.034)], n=10)
    g.set(0x6b4526, PLAIN).tube((0, -.90, 0), (0, -.55, 0), .024, .034, n=7)
    return g


# ───────────────────────────── the Undefeated Emus ─────────────────────────────

def emus(lod=0):
    g = Folk(lod)
    down, blue, dark = SKIN_C, 0x6f9aa8, 0x3a2f28
    g.at().set(blue, PLAIN, part=ALWAYS)
    neck = [(1.40, .112, .104, -.010, ('chest', 'head', .8)), (1.48, .070, .070, .006, ('head', 'chest', .6)), (1.62, .050, .052, .016, ('head', 'head', 1)), (1.78, .044, .048, .016, ('head', 'head', 1)), (1.86, .048, .054, .014, ('head', 'head', 1))]
    g.loft([dict(c=(0, y, z), r=(a, b), bone=w2(*bn)) for y, a, b, z, bn in neck], n=9, cap0=False)
    g.set(part=ALWAYS, bone=H)
    g.loft([dict(c=(0, 1.905, -.070), r=(.030, .032), v=(0, 1, 0)), dict(c=(0, 1.910, -.028), r=(.064, .066), v=(0, 1, 0)), dict(c=(0, 1.905, .040), r=(.070, .070), v=(0, 1, 0)), dict(c=(0, 1.890, .096), r=(.048, .046), v=(0, 1, 0))], n=9)
    g.set(dark, PLAIN)
    g.loft([dict(c=(0, 1.888, .088), r=(.044, .034), v=(0, 1, 0)), dict(c=(0, 1.878, .165), r=(.036, .020), v=(0, 1, 0)), dict(c=(0, 1.862, .235), r=(.010, .008), v=(0, 1, 0))], n=7)
    for i in range(9 if not lod else 4):      # a hairstyle beyond help
        a = 2.4 * i
        g.tube((math.cos(a) * .030, 1.955, -.020 + math.sin(a) * .034), (math.cos(a) * .078, 2.035 + .018 * (i % 3), -.045 + math.sin(a) * .085), .017, .002, n=4)
    for s in (1, -1):        # furious orange eyes
        g.set(0xf08a1e, PLAIN).ball((s * .056, 1.918, .056), (.018, .024, .024), n=8, m=4)
        g.set(INK, PLAIN).ball((s * .066, 1.916, .064), (.010, .012, .012), n=6, m=3)
        g.set(dark, PLAIN).box((s * .056, 1.946, .066), (.024, .012, .056), rot=ry(s * 12) @ rx(24))
    # shaggy coat: layers of hanging feathers
    for row, (y, rx_, rz_, h, bn) in enumerate(((1.385, .205, .145, .150, ('chest', 'chest', 1)), (1.265, .235, .180, .165, ('chest', 'spine', .7)), (1.130, .235, .190, .170, ('spine', 'pelvis', .6)))):
        n = (16, 8, 4)[lod]
        for i in range(n):
            a = 2 * math.pi * (i + .5 * (row % 2)) / n
            if row == 0 and lod == 0 and i % 4 == 0:
                continue
            g.at().set(shade(0x7a6552, (.86, 1.0, 1.14)[(i + row) % 3]), PLAIN, part=ALWAYS, bone=w2(*bn))
            g.box((math.cos(a) * rx_, y - h * .35, math.sin(a) * rz_), (.080 * (16 / n) ** .8, h, .022), rot=ry(90 - math.degrees(a)) @ rx(-14), taper=(1, 1))
    tail(g, [(.98, -.120, .105), (.96, -.260, .115), (.86, -.360, .070), (.74, -.400, .010)], 0x6a5644, PLAIN)
    g.at().set(WHITE, TEAM, part=ALWAYS, bone=w2('head', 'chest', .7)).loft([dict(c=(0, 1.500, .008), r=(.080, .080)), dict(c=(0, 1.545, .012), r=(.070, .070))], n=9), g.on_body().box((.040, 1.440, .118), (.046, .120, .016), rot=rz(10))

    def top(part, rows, tone, mat, n=11):
        g.on_head(part).set(tone, mat).rings([(y, a, a * 1.12, -.006) for y, a in rows], n=n)
    top(HAT_A, [(1.955, .160), (1.972, .092), (2.050, .070), (2.054, .020)], STRAW, PLAIN), top(HAT_A, [(1.976, .094), (2.002, .087)], WHITE, TEAMDARK)
    top(HAT_B, [(1.945, .084), (1.990, .082), (2.030, .044)], 0xb9553a, PLAIN), g.box((0, 1.955, .105), (.110, .010, .080), rot=rx(14))
    # captured kit: slouch hat, tin hat, and the laurels of victory
    top(AGE1, [(1.955, .165), (1.970, .094), (2.045, .080), (2.062, .040)], 0x8b7a52, PLAIN), top(AGE1, [(1.974, .097), (2.004, .092)], WHITE, TEAM)
    g.on_head(AGE1).set(0x8b7a52, PLAIN).box((.128, 2.010, -.006), (.014, .125, .200), rot=rz(-8))
    top(AGE2, [(1.950, .170), (1.966, .160), (1.990, .104), (2.030, .070), (2.045, .016)], 0x7d8b6a, METAL)
    laurel(g, AGE3, 1.975, .086, 0xd8b04a), top(AGE3, [(1.955, .084), (2.000, .078), (2.030, .030)], STEEL, METAL)
    g.on_body(AGE3).set(0xc9302c, PLAIN).box((-.095, 1.330, .178), (.034, .070, .012)), g.set(GOLD, METAL).ball((-.095, 1.275, .184), (.030, .030, .010), n=8, m=3)      # and the medal
    return g


HISTORY = dict(rome=rome, vikings=vikings, danse=danse, automata=automata, parma=parma, umarells=umarells, snails=snails, emus=emus)
