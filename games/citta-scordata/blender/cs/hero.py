"""Colombe Achard, organ tuner, and the tools of her trade."""
import math
import numpy as np
from .geo import *
from .human import *

COAT, SCARF, TROUSER, BOOT = 0x35594f, 0xd39a35, 0x43383a, 0x5b3a26
FACE = dict(skin=0xe6b492, hair=0x241d1e, style='bob', eye=0x5b7f73, lips=0xb55a4e, nose=1.12, jaw=.25, cheek=1.25, frown=.4, browk=1.15, lid=.40)
P_COAT, P_SCARF = 10, 11     # the game recolours these two with the outfits


def organ(g):
    """The portable organ: seven pipes in a walnut frame, a small bellows below. Hangs on the 'pack' bone."""
    b = 'pack'
    g.set(0x6b3f24, WOODM, P_NONE, b)
    zc = -.225
    g.box((0, 1.10, zc), (.33, .055, .12), bevel=.012)
    g.box((0, 1.33, zc + .005), (.36, .030, .10), bevel=.008)
    for s in (1, -1):
        g.box((s * .165, 1.24, zc), (.022, .33, .10), bevel=.006)
    # pipes, uneven on purpose: the tallest behind her right shoulder
    H = (1.60, 1.70, 1.80, 1.86, 1.74, 1.62, 1.54)
    for i, top in enumerate(H):
        x = -.132 + i * .044 if False else .132 - i * .044
        r = .0165 + (top - 1.5) * .017
        z = zc - (.018 if i % 2 else -.010)
        g.set(0xd8b06a if i % 3 else 0xb8c0c2, BRASS if i % 3 else ZINC, smooth=60)
        g.lathe([(.007, 1.12), (.008, 1.155), (r, 1.20), (r, top - .012), (r * 1.10, top - .010), (r * 1.10, top), (r * .82, top), (r * .82, top - .03)], n=10, at=(x, 0, z))
        if not g.lod:   # the mouth of each pipe
            g.set(0x2a1c12, PLAIN)
            g.quad((x + r * .6, 1.235, z - r * .93), (x - r * .6, 1.235, z - r * .93), (x - r * .6, 1.262, z - r * .93), (x + r * .6, 1.262, z - r * .93))
    # bellows
    g.set(0x7b3a2c, PLAIN, smooth=20)
    rings = []
    for i in range(9 if not g.lod else 3):
        k = 1 if i % 2 else .86
        rings.append(dict(c=(0, 1.075 - i * .020 * (1 if not g.lod else 4), zc), r=(.150 * k, .058 * k), sq=5))
    g.loft(rings, n=12)
    g.set(0x6b3f24, WOODM)
    g.box((0, .905, zc), (.31, .022, .12), bevel=.006)
    g.set(BRASSC, BRASS)
    for s in (1, -1):
        g.ball((s * .165, 1.415, zc), .016, n=8, m=5)
        g.lathe([(.028, 0), (.030, .008), (.012, .014)], n=12, axis='x', at=(s * .176 - (0 if s > 0 else .014), 1.10, zc))
    # a folded wire spool for the winch, a lantern hook
    g.set(0x9aa3a6, IRON)
    g.torus((-.185, .985, zc + .02), .045, .012, n=14, m=5, axis='x')


P_NONE = 0
WOODM = WOOD


def scarf(g, col=SCARF):
    n = 20 if not g.lod else 9
    for k, (y, r, t, tilt) in enumerate(((1.462, .088, .030, .02), (1.497, .080, .026, -.012))):
        pts = []
        for i in range(n + 1):
            a = 2 * math.pi * i / n
            fold = 1 + .06 * math.sin(a * 5 + k * 2)
            pts.append((math.cos(a) * r * fold, y - tilt * math.sin(a) + .006 * math.sin(a * 3 + k), math.sin(a) * r * .98 * fold - .010))
        g.set(col if k else shade(col, .92), CLOTH, P_SCARF, ('chest', 'head', .75), 80)
        g.sweep(pts, [t * (1 + .15 * math.sin(i * 1.9)) for i in range(n + 1)], n=7, caps=False)
    # two ends down the back over the left shoulder: springs move them in the game
    for x0, L, w in ((.200, .52, .070), (.235, .38, .062)):
        m = 8 if not g.lod else 4
        for side in (1, -1):
            rows = []
            for j in range(m + 1):
                t = j / m
                y = 1.480 - .05 * min(1, t * 4) - L * max(0, t - .12)
                z = -.060 - .085 * min(1, t * 3) - .015 * math.sin(t * 5) + side * .004
                xc = .060 + (x0 - .060) * min(1, t * 3.2) ** .8
                bn = ('chest', 'scarf1', 1 - t * 3) if t < .33 else ('scarf1', 'scarf2', max(0, 1 - (t - .33) / .40))
                g.set(shade(col, .86) if side > 0 else (shade(col, .62) if j in (m - 1,) else col), CLOTH, P_SCARF, bn, 80)
                rows.append([g.vert((xc + (u - .5) * w * (.7 + .5 * t) + .01 * math.sin(t * 4), y, z - .006 * math.sin(u * math.pi) * side)) for u in (0, .5, 1)])
            for p, q in zip(rows[:-1], rows[1:]):
                for i in range(2):
                    f = (p[i], p[i + 1], q[i + 1], q[i])
                    g.face(*(f if side > 0 else f[::-1]))
        if not g.lod:
            for u in range(5):
                x = x0 + (u / 4 - .5) * w * 1.2 + .01 * math.sin(4)
                g.set(shade(col, .8), CLOTH, P_SCARF, 'scarf2')
                g.tube((x, 1.43 - L * .88, -.145 - .015 * math.sin(5)), (x + .002, 1.43 - L * .88 - .035, -.147 - .015 * math.sin(5)), .0035, .002, n=4)


def coat(g, col=COAT):
    g.set(part=P_COAT)
    torso(g, col, waist=.98, chest=1.0, bust=.030)
    skirt(g, col, 1.00, .50, 1.62, open_=.42, waist=1.05, folds=1, rows_=6, lining=0x6b4a33, back=.05)
    arms_part(g, col)
    # lapels and the button line, slightly off centre as work coats are
    for s in (1, -1):
        g.set(shade(col, .74), CLOTH, P_COAT, 'chest', 40)
        z = lambda y: .126 - .02 * max(0, (y - 1.33) / .1) + (.024 if 1.18 < y < 1.32 else .010)
        pts = [(s * .010, 1.13, .129), (s * .060, 1.30, .154), (s * .098, 1.385, .108), (s * .070, 1.450, .066), (s * .030, 1.40, .108), (s * .012, 1.28, .140)]
        ids = [g.vert(p) for p in pts]
        g.face(*(ids if s > 0 else ids[::-1]))
        back = [g.vert((p[0], p[1], p[2] - .012)) for p in pts]
        g.face(*(back[::-1] if s > 0 else back))
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            f = (ids[i], back[i], back[j], ids[j])
            g.face(*(f if s > 0 else f[::-1]))
    g.set(part=0)
    # shirt in the V
    g.set(0xe8dcc6, CLOTH, 0, 'chest', 60)
    g.loft([dict(c=(0, 1.30, .100), r=(.012, .040)), dict(c=(0, 1.40, .072), r=(.050, .036)), dict(c=(0, 1.46, .040), r=(.055, .034))], n=8)
    buttons(g, (.030, -.030), (1.08, 1.14, 1.20), lambda x, y: .110 + .018 * (y > 1.17) + .004)
    # storm flap on the shoulders, gathers the silhouette
    g.set(shade(col, .84), CLOTH, P_COAT, 'chest', 70)
    n = 18 if not g.lod else 10
    rows = []
    for y, rx_, rz_ in ((1.452, .100, .082), (1.415, .180, .108), (1.345, .212, .128), (1.300, .216, .134)):
        rows.append([g.vert((math.cos(a) * rx_, y - .012 * math.sin(a * 2) ** 2, math.sin(a) * rz_ - .006), bone=('chest', 'uarmL' if math.cos(a) > 0 else 'uarmR', 1 - .45 * max(0, abs(math.cos(a)) - .55) / .45 * (y < 1.40))) for a in [math.pi * (1.02 + .96 * i / n) for i in range(n + 1)]])
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(n):
            g.face(p[i], p[i + 1], q[i + 1], q[i])
            g.face(q[i], q[i + 1], p[i + 1], p[i])


def arms_part(g, col):
    g.fingerless = True
    n0 = len(g.p)
    arms(g, col, thick=1.04, cuff=(LEATHER, PLAIN), glove=0x4a3122, skin=FACE['skin'])
    lim = hexrgb(col)
    for i in range(n0, len(g.p)):
        g.part[i] = P_COAT if g.c[i] == lim else 0


def belt(g):
    g.set(LEATHER_D, PLAIN, 0, ('pelvis', 'spine', .7), 70)
    g.loft([dict(c=(0, .985, -.002), r=(.170, .128)), dict(c=(0, .990, -.002), r=(.176, .134)), dict(c=(0, 1.030, -.001), r=(.172, .131)), dict(c=(0, 1.035, -.001), r=(.166, .125))], n=18, power=2.35)
    g.set(BRASSC, BRASS)
    g.box((0, 1.010, .134), (.055, .050, .012), bevel=.006)
    for x, z, w, h, y, c in ((.150, .070, .085, .10, .945, LEATHER), (-.158, .050, .070, .085, .955, 0x6a4630), (.165, -.055, .075, .09, .95, 0x6a4630)):
        g.set(c, PLAIN, 0, 'pelvis')
        a = math.atan2(x, z)
        rot = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        g.box((x * 1.14, y, z * 1.14), (w, h, .048), bevel=.010, rot=rot)
        g.set(shade(c, .75), PLAIN)
        g.box((x * 1.17, y + h * .30, z * 1.17), (w * 1.06, h * .42, .050), bevel=.008, rot=rot)
        g.set(BRASSC, BRASS)
        g.ball((x * 1.17 + math.sin(a) * .027, y + h * .16, z * 1.17 + math.cos(a) * .027), .008, n=6, m=3)
    # straps of the organ
    for s in (1, -1):
        strap(g, [(s * .075, 1.448, -.075), (s * .092, 1.462, -.010), (s * .098, 1.425, .068), (s * .104, 1.34, .122), (s * .108, 1.24, .132), (s * .125, 1.13, .104), (s * .150, 1.07, .020), (s * .130, 1.05, -.085)], w=.034, t=.012)


# ───────────────────────────── tools, modelled at the origin: +Y along the handle (barrel), +Z = down/blade ─────────────────────────────

def tool_cannetta(g):
    """An organ pipe turned into a rifle: walnut stock, brass body with its mouth, three sliding keys, a flared bell."""
    g.set(part=PART['cannetta'], bone='toolR', smooth=55)
    g.set(0x74452a, WOOD)
    g.loft([dict(c=(0, -.33, .045), r=(.017, .055), sq=3), dict(c=(0, -.30, .043), r=(.020, .058), sq=3), dict(c=(0, -.18, .012), r=(.019, .036)), dict(c=(0, -.08, .000), r=(.018, .026)), dict(c=(0, .02, -.012), r=(.021, .028)), dict(c=(0, .30, -.016), r=(.022, .026)), dict(c=(0, .34, -.022), r=(.014, .014))], n=10)
    g.loft([dict(c=(0, -.055, .02), r=(.014, .017), u=X, v=Y), dict(c=(0, -.075, .095), r=(.016, .020), u=X, v=Y)], n=8)
    g.set(0xd4a75a, BRASS)
    g.lathe([(.018, -.06), (.027, -.05), (.027, .10), (.030, .105), (.030, .125), (.024, .13), (.024, .62), (.030, .625), (.031, .645), (.026, .65), (.034, .70), (.050, .735), (.053, .74), (.047, .738), (.022, .66)], n=14, at=(0, 0, -.048))
    g.set(0x2a1a10, PLAIN)     # the mouth, where a pipe speaks
    g.box((0, .165, -.070), (.030, .030, .012))
    g.set(0xf0d9a0, BRASS)
    g.box((0, .187, -.074), (.034, .012, .008), rot=np.array([[1, 0, 0], [0, .9, -.43], [0, .43, .9]]))
    for i, c in enumerate((0xf07d28, 0xf6ecd2, 0x58a8e8)):   # low, middle, high
        g.set(0x8b9298, IRON)
        g.lathe([(.029, 0), (.0305, .004), (.0305, .022), (.029, .026)], n=12, at=(0, .33 + i * .075, -.048))
        g.set(c, ENAMEL)
        g.ball((0, .343 + i * .075, -.082), .011, n=8, m=5)
    g.set(0xb5683c, COPPER)      # wind line to the back organ
    g.sweep([(.020, -.03, -.045), (.050, -.06, -.02), (.055, -.13, .03), (.030, -.20, .06)], .008, n=6)
    g.set(0x3a3f44, IRON)       # sight ring
    g.torus((0, .60, -.094), .013, .003, n=12, m=4, axis='y')
    g.tube((0, .60, -.072), (0, .60, -.082), .003, n=4)


def tool_mantice(g):
    """Hand bellows with a glass phial and a long nozzle."""
    g.set(part=PART['mantice'], bone='toolR', smooth=30)
    g.set(0x74452a, WOOD)
    for z in (-.075, .060):
        g.loft([dict(c=(0, -.16, z), r=(.018, .010), sq=4), dict(c=(0, -.06, z), r=(.022, .011), sq=4), dict(c=(0, .00, z), r=(.075, .012), sq=3), dict(c=(0, .12, z * .95), r=(.105, .012), sq=3), dict(c=(0, .22, z * .7), r=(.075, .012), sq=3), dict(c=(0, .29, z * .4), r=(.03, .012), sq=3)], n=10)
    g.set(0x8c3b2e, PLAIN)
    for k in range(5 if not g.lod else 1):
        z = -.055 + k * .023
        w = 1.0 if k % 2 == 0 else .90
        g.loft([dict(c=(0, .00, z), r=(.066 * w, .012), sq=3), dict(c=(0, .12, z), r=(.097 * w, .012), sq=3), dict(c=(0, .23, z * .7), r=(.066 * w, .011), sq=3), dict(c=(0, .28, z * .4), r=(.026, .010), sq=3)], n=10)
    g.set(BRASSC, BRASS, smooth=55)
    g.lathe([(.034, .27), (.036, .29), (.024, .32), (.014, .40), (.012, .56), (.020, .565), (.028, .60), (.024, .60), (.010, .57)], n=12, at=(0, 0, 0))
    g.set(0x9fdcff, GLOW)
    g.lathe([(.020, .0), (.027, .012), (.027, .075), (.012, .095)], n=12, at=(0, .30, -.055))
    g.set(BRASSC, BRASS)
    g.torus((0, .315, -.055), .028, .004, n=12, m=4)
    g.torus((0, .37, -.055), .028, .004, n=12, m=4)


def tool_argano(g):
    """A little winch with a harpoon rail."""
    g.set(part=PART['argano'], bone='toolR', smooth=45)
    g.set(0x74452a, WOOD)
    g.loft([dict(c=(0, -.14, .02), r=(.018, .034), sq=3), dict(c=(0, .02, .0), r=(.022, .026), sq=3), dict(c=(0, .32, -.01), r=(.020, .020), sq=3)], n=8)
    g.loft([dict(c=(0, -.04, .02), r=(.014, .017), u=X, v=Y), dict(c=(0, -.06, .095), r=(.016, .020), u=X, v=Y)], n=8)
    g.set(0x6c757b, IRON)
    for s in (1, -1):
        g.lathe([(.060, 0), (.062, .004), (.062, .008), (.020, .012)], n=16, axis='x', at=(s * .030 - (.0 if s > 0 else .012), .06, -.070))
        g.tube((s * .012, .10, -.035), (s * .012, .46, -.035), .006, n=6)
    g.set(0xcbb27a, BRASS)
    g.lathe([(.042, -.030), (.045, -.015), (.040, 0), (.045, .015), (.042, .030)], n=14, axis='x', at=(0, .06, -.070))
    g.set(0x9aa3a6, IRON)
    g.tube((.045, .06, -.070), (.075, .06, -.070), .006, n=6)
    g.tube((.072, .06, -.070), (.072, .012, -.095), .005, n=6)
    g.set(0x74452a, WOOD)
    g.ball((.084, .010, -.096), .014, n=8, m=5)
    g.set(0xd7dee0, IRON)        # the harpoon
    g.tube((0, .12, -.045), (0, .50, -.045), .006, n=6)
    g.loft([dict(c=(0, .49, -.045), r=(.016, .008)), dict(c=(0, .53, -.045), r=(.020, .008)), dict(c=(0, .60, -.045), r=(.002, .002))], n=6)


def tool_chiave(g):
    """The tuner's wrench: as long as an arm, with a hammer face opposite the jaw."""
    g.set(part=PART['chiave'], bone='toolR', smooth=40)
    g.set(0x6c757b, IRON)
    g.loft([dict(c=(0, -.14, 0), r=(.016, .012), sq=3), dict(c=(0, .02, 0), r=(.013, .010), sq=3), dict(c=(0, .34, 0), r=(.014, .012), sq=3), dict(c=(0, .40, .0), r=(.020, .030), sq=3), dict(c=(0, .46, .0), r=(.022, .055), sq=4), dict(c=(0, .50, .0), r=(.022, .055), sq=4)], n=8)
    g.box((0, .545, .040), (.040, .10, .030), bevel=.008)
    g.box((0, .530, -.045), (.040, .07, .028), bevel=.008)
    g.set(0x8b9298, IRON)
    g.lathe([(.026, 0), (.030, .006), (.030, .040), (.024, .046)], n=10, axis='z', at=(0, .475, -.10))
    g.set(LEATHER, PLAIN)
    g.loft([dict(c=(0, -.13, 0), r=(.019, .015)), dict(c=(0, .07, 0), r=(.018, .014))], n=8)
    g.set(BRASSC, BRASS)
    g.lathe([(.022, 0), (.024, .010), (.020, .020)], n=10, at=(0, .395, 0))
    g.torus((0, -.155, 0), .016, .005, n=10, m=4, axis='x')


def tool_fork(g):
    """The great tuning fork she listens with."""
    g.set(0xe0c078, BRASS, PART['fork'], 'toolR', 50)
    g.tube((0, -.05, 0), (0, .07, 0), .009, n=8)
    g.ball((0, -.055, 0), .016, n=8, m=5)
    g.sweep([(.030, .33, 0), (.030, .12, 0), (.022, .092, 0), (0, .080, 0), (-.022, .092, 0), (-.030, .12, 0), (-.030, .33, 0)], .0085, n=6)


def tool_cup(g):
    """Hip flask of herb cordial."""
    g.set(0xb8c0c2, ZINC, PART['cup'], 'toolR', 50)
    g.loft([dict(c=(0, -.05, 0), r=(.040, .018)), dict(c=(0, .05, 0), r=(.044, .020)), dict(c=(0, .075, 0), r=(.014, .012)), dict(c=(0, .10, 0), r=(.013, .013))], n=10)


def build(lod=0):
    g = new(lod)
    legs(g, TROUSER, BOOT, thick=.94, boot_top=.40, guard=0xb98a48)
    coat(g)
    belt(g)
    head(g, FACE)
    scarf(g)
    organ(g)
    for f in (tool_cannetta, tool_mantice, tool_argano, tool_chiave, tool_fork, tool_cup):
        f(g)
    return g
