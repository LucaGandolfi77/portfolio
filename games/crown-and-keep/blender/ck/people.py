"""Bodies, clothes, weapons. Rest pose: standing, arms straight down, facing +Z, left hand at +X."""
import math
import numpy as np
from .geo import Geo, PLAIN, TEAM, GLOW, METAL, SKIN, HAIR, TEAMDARK, shade
from .rig import HB, REST, SHO_X, SHO_Y, UARM, FARM, KNEE_Y, ANKLE_Y, HIP_Y, rx, ry, rz

# part bits (mirrored in src/render/parts.ts)
PART = dict(body=0, varA=1, varB=2, axe=3, pick=4, hammer=5, sickle=6, basket=7, logs=8, sackgold=9, sackstone=10, seedbag=11,
            tier1=12, tier2=13, tier3=14, weapon=15, shield=16, helmA=17, helmB=18, club=19,
            # what a people may do without: villagers' hats, head, hair and beard, helms of the three Ages
            hatA=20, hatB=21, skull=22, hair=23, helm1=24, helm2=25, helm3=26)

SKIN_C, HAIR_C = 0xe0a981, 0x6b4a30
LINEN, LEATHER, LEATHER_D, WOOD, WOOD_D = 0xd9cbab, 0x8a5a36, 0x5b3b26, 0x9a6b3f, 0x6d4928
IRON, STEEL, BRONZE = 0x7e858c, 0x9aa3ab, 0xb08440
WHITE = 0xffffff

B = HB


def w2(a, b, w):
    return (B[a], B[b], w)


def legs(g, trousers, boots, thick=1.14, boot_top=.36):
    for s, x in (('L', .10), ('R', -.10)):
        th, sh, ft = 'thigh' + s, 'shin' + s, 'foot' + s
        g.set(trousers, PLAIN)
        g.loft([
            dict(c=(x * .92, .93, -.005), r=(.078 * thick, .100 * thick), bone=w2('pelvis', th, .5)),
            dict(c=(x, .80, 0), r=(.080 * thick, .096 * thick), bone=w2(th, th, 1)),
            dict(c=(x, KNEE_Y + .07, .004), r=(.070 * thick, .076 * thick), bone=w2(th, sh, .85)),
            dict(c=(x, KNEE_Y, .010), r=(.066 * thick, .074 * thick), bone=w2(th, sh, .5)),
            dict(c=(x, KNEE_Y - .08, -.004), r=(.064 * thick, .072 * thick), bone=w2(th, sh, .1)),
            dict(c=(x, boot_top - .02, -.010), r=(.060 * thick, .070 * thick), bone=w2(sh, sh, 1)),
        ], n=7, cap0=False, cap1=False)
        g.set(boots, PLAIN)
        g.loft([
            dict(c=(x, boot_top + .015, -.010), r=(.074, .082), bone=w2(sh, sh, 1)),
            dict(c=(x, boot_top - .03, -.010), r=(.071, .079), bone=w2(sh, sh, 1)),
            dict(c=(x, .19, -.006), r=(.055, .062), bone=w2(sh, sh, 1)),
            dict(c=(x, .10, -.002), r=(.056, .068), bone=w2(sh, ft, .4)),
        ], n=7, cap0=True, cap1=False)
        # foot, lofted heel to toe
        U, V = (1, 0, 0), (0, 1, 0)
        fb = w2(ft, ft, 1)
        g.loft([
            dict(c=(x, .062, .205), r=(.040, .030), u=U, v=V, bone=fb),
            dict(c=(x, .060, .160), r=(.060, .046), u=U, v=V, bone=fb),
            dict(c=(x, .066, .070), r=(.060, .056), u=U, v=V, bone=fb),
            dict(c=(x, .072, -.030), r=(.056, .068), u=U, v=V, bone=fb),
            dict(c=(x, .060, -.078), r=(.040, .044), u=U, v=V, bone=fb),
        ], n=7, power=2.6)
        g.set(shade(boots, .55))
        g.box((x, .009, .062), (.112, .018, .268), bone=fb)


def torso(g, color, mat, belt=LEATHER_D, chest=1.0, waist=1.0, skirt=.24, flare=1.25, hem=None):
    P_, S_, C_ = 'pelvis', 'spine', 'chest'
    g.set(color, mat)
    g.loft([
        dict(c=(0, .90, -.004), r=(.182 * waist, .136 * waist), bone=w2(P_, P_, 1)),
        dict(c=(0, 1.02, -.004), r=(.166 * waist, .122 * waist), bone=w2(P_, S_, .55)),
        dict(c=(0, 1.13, 0), r=(.176 * chest, .128 * chest), bone=w2(S_, C_, .6)),
        dict(c=(0, 1.26, .004), r=(.202 * chest, .142 * chest), bone=w2(S_, C_, .1)),
        dict(c=(0, 1.36, .000), r=(.210 * chest, .136 * chest), bone=w2(C_, C_, 1)),
        dict(c=(0, 1.430, -.006), r=(.172, .110), bone=w2(C_, C_, 1)),
        dict(c=(0, 1.478, -.004), r=(.092, .084), bone=w2(C_, C_, 1)),
    ], n=10, power=2.5, cap0=False, cap1=False)
    if skirt > 0:
        n = g.seg(10)
        y1 = .97 - skirt

        def ring(y, k, drop=0.0):
            row = []
            for i in range(n):
                a = 2 * math.pi * (i + .5) / n
                x, z = math.cos(a), math.sin(a)
                share = min(1.0, max(0.0, (.97 - y) / .30)) * .62
                side = 'thighL' if x > 0 else 'thighR'
                share *= min(1.0, abs(x) * 1.6 + .25)
                row.append(g.vert((x * .186 * waist * k, y, z * .142 * waist * k - .004), bone=w2('pelvis', side, 1 - share)))
            return row
        rows = [ring(.985, 1.0), ring((.985 + y1) / 2, 1 + (flare - 1) * .55), ring(y1, flare)]
        if hem is not None:
            g.set(hem[0], hem[1])
            rows += [ring(y1 + .001, flare * 1.002), ring(y1 - .035, flare * 1.03)]
        for a, b, m in [(rows[i], rows[i + 1], i) for i in range(len(rows) - 1) if i != 2]:
            for i in range(n):
                j = (i + 1) % n
                g.face(a[j], b[j], b[i], a[i])
                if m == len(rows) - 2 or not g.lod:
                    g.face(a[i], b[i], b[j], a[j])  # inside of the cloth
    if belt is not None:
        g.set(belt, PLAIN)
        g.loft([dict(c=(0, .955, -.004), r=(.192 * waist, .146 * waist), bone=w2(P_, P_, 1)),
                dict(c=(0, 1.005, -.004), r=(.184 * waist, .138 * waist), bone=w2(P_, S_, .7))], n=10, power=2.5)
        g.set(BRONZE, METAL)
        g.box((0, .980, .146 * waist), (.052, .046, .018), bone=w2(P_, P_, 1))


def arms(g, sleeve, smat, fore=None, fmat=PLAIN, glove=None, thick=1.13, cuff=None):
    for s, x in (('L', SHO_X), ('R', -SHO_X)):
        ua, fa, hd = 'uarm' + s, 'farm' + s, 'hand' + s
        sg = 1 if x > 0 else -1
        ey, wy = SHO_Y - UARM, SHO_Y - UARM - FARM
        g.set(sleeve, smat)
        g.loft([
            dict(c=(x - sg * .050, SHO_Y + .040, -.002), r=(.034, .052), bone=w2('chest', ua, .8)),
            dict(c=(x - sg * .010, SHO_Y + .030, 0), r=(.070 * thick, .076 * thick), bone=w2('chest', ua, .45)),
            dict(c=(x + sg * .006, SHO_Y - .050, 0), r=(.069 * thick, .074 * thick), bone=w2(ua, ua, 1)),
            dict(c=(x, ey + .08, 0), r=(.055 * thick, .060 * thick), bone=w2(ua, fa, .88)),
            dict(c=(x, ey, -.004), r=(.050 * thick, .056 * thick), bone=w2(ua, fa, .5)),
            dict(c=(x, ey - .06, 0), r=(.053 * thick, .056 * thick), bone=w2(ua, fa, .08)),
        ], n=7, cap1=False)
        g.set(sleeve if fore is None else fore, smat if fore is None else fmat)
        g.loft([
            dict(c=(x, ey - .04, 0), r=(.052 * thick, .055 * thick), bone=w2(ua, fa, .15)),
            dict(c=(x, ey - .12, 0), r=(.048 * thick, .050 * thick), bone=w2(fa, fa, 1)),
            dict(c=(x, wy + .02, 0), r=(.037, .040), bone=w2(fa, fa, 1)),
            dict(c=(x, wy - .01, 0), r=(.034, .036), bone=w2(fa, hd, .5)),
        ], n=7, cap1=False)
        if cuff is not None:
            g.set(cuff[0], cuff[1])
            g.loft([dict(c=(x, wy + .095, 0), r=(.053, .055), bone=w2(fa, fa, 1)), dict(c=(x, wy + .02, 0), r=(.046, .048), bone=w2(fa, fa, 1))], n=7)
        g.set(SKIN_C if glove is None else glove, SKIN if glove is None else PLAIN)
        # a mitten fist closed around whatever it holds
        g.ball((x, wy - .070, .004), (.049, .066, .060), n=7, m=4, squash=2.6, bone=w2(hd, hd, 1))
        g.box((x - sg * .030, wy - .058, .042), (.026, .050, .030), bone=w2(hd, hd, 1))


HEAD_K = 1.14
HEAD_XF = np.array([[HEAD_K, 0, 0, 0], [0, HEAD_K, 0, 1.47 * (1 - HEAD_K)], [0, 0, HEAD_K, .012], [0, 0, 0, 1.0]])


def head(g, hair=True, beard=False, part=None):
    h = w2('head', 'head', 1)
    g.at(HEAD_XF)
    g.set(part=PART['skull'] if part is None else part)
    g.set(SKIN_C, SKIN)
    g.loft([dict(c=(0, 1.43, -.008), r=(.072, .074), bone=w2('chest', 'head', .6)), dict(c=(0, 1.52, 0), r=(.066, .070), bone=h)], n=7, cap0=False, cap1=False)
    g.loft([
        dict(c=(0, 1.505, .030), r=(.050, .055), bone=h),
        dict(c=(0, 1.540, .022), r=(.082, .092), bone=h),
        dict(c=(0, 1.610, .010), r=(.104, .114), bone=h),
        dict(c=(0, 1.690, .002), r=(.108, .118), bone=h),
        dict(c=(0, 1.760, -.004), r=(.090, .098), bone=h),
        dict(c=(0, 1.795, -.008), r=(.046, .050), bone=h),
    ], n=10, power=2.3)
    if g.lod == 0:
        g.box((0, 1.625, .132), (.030, .050, .036), taper=(.6, .4), bone=h)  # nose
        g.set(0x2b1d18, PLAIN)
        for x in (.042, -.042):
            g.box((x, 1.658, .112), (.020, .028, .012), bone=h)
        g.set(shade(HAIR_C, .8), HAIR)
        for x in (.043, -.043):
            g.box((x, 1.688, .112), (.040, .010, .016), bone=h)
        g.set(SKIN_C, SKIN)
        for x in (.106, -.106):
            g.box((x, 1.640, .000), (.020, .046, .032), bone=h)
    if part is None:
        g.set(part=PART['hair'])
    if hair:
        g.set(HAIR_C, HAIR)
        g.loft([
            dict(c=(0, 1.590, -.050), r=(.092, .072), bone=h),
            dict(c=(0, 1.680, -.026), r=(.117, .106), bone=h),
            dict(c=(0, 1.745, -.010), r=(.112, .116), bone=h),
            dict(c=(0, 1.800, -.008), r=(.080, .088), bone=h),
            dict(c=(0, 1.822, -.010), r=(.030, .034), bone=h),
        ], n=9)
    if beard:
        g.set(HAIR_C, HAIR)
        g.loft([
            dict(c=(0, 1.462, .070), r=(.022, .020), bone=h),
            dict(c=(0, 1.505, .062), r=(.058, .052), bone=h),
            dict(c=(0, 1.560, .044), r=(.088, .082), bone=h),
            dict(c=(0, 1.600, .030), r=(.094, .090), bone=h),
        ], n=8)
    g.at().set(part=0)


# ───────────────────────────── tools (tool space: +Y along the handle, +Z the working edge) ─────────────────────────────

def tool(g, part, bone='toolR', k=1.12):
    m = np.eye(4) * k
    m[3, 3] = 1
    g.at(m).set(part=PART[part], bone=B[bone])


def haft(g, y0, y1, r=.017, color=WOOD):
    g.set(color, PLAIN)
    g.tube((0, y0, 0), (0, y1, 0), r * 1.15, r, n=6)


def axe(g):
    tool(g, 'axe')
    haft(g, -.12, .74, .018)
    g.set(shade(IRON, .72), METAL)
    g.box((0, .66, .0), (.050, .090, .062))
    g.set(IRON, METAL)
    g.plate([(.02, .620), (.02, .705), (.105, .735), (.155, .755), (.172, .670), (.155, .585), (.105, .600)], .026)
    g.set(STEEL, METAL)
    g.plate([(.150, .765), (.178, .740), (.192, .670), (.178, .598), (.150, .575), (.165, .670)], .010)


def pick(g):
    tool(g, 'pick')
    haft(g, -.12, .76, .019)
    g.set(IRON, METAL)
    g.box((0, .715, 0), (.054, .080, .070))
    for s in (1, -1):
        g.loft([dict(c=(0, .720, s * .03), r=(.022, .030), u=(1, 0, 0), v=(0, s, 0)),
                dict(c=(0, .705, s * .15), r=(.018, .022), u=(1, 0, 0), v=(0, s, 0)),
                dict(c=(0, .650, s * .265), r=(.004, .005), u=(1, 0, 0), v=(0, s, 0))], n=5)


def hammer(g):
    tool(g, 'hammer')
    haft(g, -.08, .36, .016)
    g.set(shade(IRON, .8), METAL)
    g.box((0, .355, .015), (.066, .070, .150), bevel=.012)


def sickle(g):
    tool(g, 'sickle')
    haft(g, -.07, .09, .018)
    g.set(STEEL, METAL)
    pts_o, pts_i = [], []
    for i in range(8):
        a = math.radians(-70 + i * 30)
        ro, ri = .155, .155 - .040 * math.sin(math.pi * min(1, (i + 1.2) / 8.2))
        pts_o.append((.135 + ro * math.sin(a) * .95 - .0, .235 - ro * math.cos(a)))
        pts_i.append((.140 + ri * math.sin(a) * .95, .238 - ri * math.cos(a)))
    for i in range(7):
        g.plate([pts_o[i], pts_o[i + 1], pts_i[i + 1], pts_i[i]], .010)


def club(g):
    tool(g, 'club')
    haft(g, -.10, .62, .018)
    g.set(shade(IRON, .8), METAL)
    for x in (-.05, 0, .05):
        g.tube((x, .62, 0), (x * 1.25, .84, .02), .010, .003, n=4)
    g.box((0, .625, 0), (.135, .028, .028))


# ───────────────────────────── carried loads (load space: +Y up when lode=90; along the logs when lode=0) ─────────────────────────────

def loads(g):
    g.at()
    g.set(part=PART['logs'], bone=B['load'])
    for x, z, r, c in ((0, 0, .060, 0x8b623c), (.058, .086, .054, 0x7d5635), (-.060, .078, .050, 0x94693f)):
        g.set(c, PLAIN)
        n = g.seg(7)
        # +Y is the log's axis; the bundle sits on -Z side of the shoulder
        g.tube((x, -.46, -z * .9), (x * .9, .46, -z * .9), r, r * .92, n=7, caps=False)
        g.set(0xd9b27c, PLAIN)
        for y in (-.46, .46):
            ids = [g.vert((x * (.9 if y > 0 else 1) + math.cos(2 * math.pi * i / n) * r * .96, y, -z * .9 + math.sin(2 * math.pi * i / n) * r * .96)) for i in range(n)]
            g.face(*(reversed(ids) if y > 0 else ids))
    g.set(LEATHER_D, PLAIN)
    for y in (-.25, .25):
        g.loft([dict(c=(0, y - .018, -.05), r=(.118, .100)), dict(c=(0, y + .018, -.05), r=(.118, .100))], n=8)

    g.set(0xb98d4f, PLAIN, part=PART['basket'], bone=B['load'])
    g.loft([dict(c=(0, -.10, 0), r=(.120, .100)), dict(c=(0, .02, 0), r=(.165, .140)), dict(c=(0, .09, 0), r=(.180, .150)), dict(c=(0, .09, 0), r=(.150, .122)), dict(c=(0, .055, 0), r=(.140, .115))], n=9)
    g.set(shade(0xb98d4f, .72))
    g.loft([dict(c=(0, .068, 0), r=(.190, .160)), dict(c=(0, .100, 0), r=(.190, .160))], n=9)
    for i, (x, z) in enumerate(((0, 0), (.07, .03), (-.07, .02), (.02, -.06), (-.03, .07), (.06, -.05))):
        g.set((0xb8322e, 0xd8b24a, 0xa92b3a, 0xc94434, 0xd8b24a, 0xb8322e)[i], PLAIN)
        g.ball((x, .088, z), .044, n=6, m=3)

    for part, tone, lump in (('sackgold', 0xa98a5e, 0xf0c040), ('sackstone', 0x938468, 0xa7aaa6)):
        g.set(tone, PLAIN, part=PART[part], bone=B['load'])
        g.loft([dict(c=(0, -.22, -.02), r=(.100, .075)), dict(c=(0, -.14, -.05), r=(.185, .130)), dict(c=(0, .02, -.04), r=(.180, .130)), dict(c=(0, .13, -.01), r=(.115, .085)), dict(c=(0, .175, .02), r=(.055, .045)), dict(c=(0, .21, .03), r=(.085, .065))], n=9)
        g.set(LEATHER_D)
        g.loft([dict(c=(0, .160, .015), r=(.064, .054)), dict(c=(0, .188, .022), r=(.064, .054))], n=8)
        g.set(lump, METAL if part == 'sackgold' else PLAIN)
        for x, y, z in ((.035, .225, .03), (-.03, .23, .02), (.0, .235, .055)):
            g.ball((x, y, z), .034, n=5, m=3)
    g.set(0xa58455, PLAIN, part=PART['seedbag'], bone=w2('pelvis', 'pelvis', 1))
    g.loft([dict(c=(.17, .74, .06), r=(.060, .070)), dict(c=(.18, .82, .06), r=(.085, .100)), dict(c=(.17, .92, .05), r=(.070, .082))], n=8)


# ───────────────────────────── units ─────────────────────────────

def villager(lod=0):
    g = Geo(lod)
    vA, vB = PART['varA'], PART['varB']
    g.set(part=0)
    legs(g, 0x6e6250, LEATHER_D)
    torso(g, WHITE, TEAM, belt=LEATHER, skirt=.25, hem=(LINEN, PLAIN))
    arms(g, LINEN, PLAIN, fore=SKIN_C, fmat=SKIN)
    # A: broad hat and beard. B: headscarf, apron and a longer skirt.
    head(g, hair=True, beard=False)
    h = w2('head', 'head', 1)
    g.at(HEAD_XF).set(part=PART['hatA'])
    g.set(HAIR_C, HAIR)
    g.loft([dict(c=(0, 1.470, .066), r=(.024, .022), bone=h), dict(c=(0, 1.510, .060), r=(.060, .054), bone=h), dict(c=(0, 1.565, .042), r=(.090, .084), bone=h), dict(c=(0, 1.600, .028), r=(.096, .092), bone=h)], n=8)
    g.set(0xc9a75e, PLAIN)
    g.loft([dict(c=(0, 1.715, 0), r=(.225, .225), bone=h), dict(c=(0, 1.740, 0), r=(.150, .155), bone=h), dict(c=(0, 1.800, -.005), r=(.122, .128), bone=h), dict(c=(0, 1.865, -.012), r=(.085, .090), bone=h)], n=11)
    g.set(WHITE, TEAMDARK)
    g.loft([dict(c=(0, 1.745, -.001), r=(.152, .157), bone=h), dict(c=(0, 1.775, -.004), r=(.137, .143), bone=h)], n=10)
    g.at().set(LEATHER, PLAIN, part=vA)
    g.loft([dict(c=(-.02, 1.20, .005), r=(.206, .150), u=(.90, .42, 0), v=(0, 0, 1), bone=w2('chest', 'spine', .7)), dict(c=(-.03, 1.235, .005), r=(.206, .150), u=(.90, .42, 0), v=(0, 0, 1), bone=w2('chest', 'spine', .7))], n=9, power=2.4)
    g.at(HEAD_XF).set(part=PART['hatB'])
    g.set(0xe9dfc6, PLAIN)
    g.loft([dict(c=(0, 1.500, -.075), r=(.070, .050), bone=w2('head', 'chest', .7)), dict(c=(0, 1.580, -.040), r=(.120, .100), bone=h), dict(c=(0, 1.690, -.018), r=(.136, .130), bone=h), dict(c=(0, 1.775, -.008), r=(.126, .134), bone=h), dict(c=(0, 1.840, -.008), r=(.070, .078), bone=h)], n=10)
    g.at().set(0xe6dcc4, PLAIN, part=vB)
    for y0, y1, w, z0, z1, share in ((1.0, .80, .100, .164, .196, .7), (.80, .56, .115, .196, .232, .3)):
        n0 = [g.vert((x, y, z), bone=w2('pelvis', 'thighL' if x > 0 else 'thighR', sh)) for x, y, z, sh in ((-w, y0, z0, 1 if y0 == 1 else .7), (w, y0, z0, 1 if y0 == 1 else .7), (w * 1.1, y1, z1, share), (-w * 1.1, y1, z1, share))]
        g.face(n0[0], n0[3], n0[2], n0[1])
    g.set(shade(0x7a5a4a, 1), PLAIN)
    n = g.seg(10)

    def ring(y, k, s):
        return [g.vert((math.cos(2 * math.pi * (i + .5) / n) * .186 * k, y, math.sin(2 * math.pi * (i + .5) / n) * .142 * k), bone=w2('pelvis', 'thighL' if math.cos(2 * math.pi * (i + .5) / n) > 0 else 'thighR', 1 - s)) for i in range(n)]
    a, b = ring(.80, 1.24, .38), ring(.44, 1.62, .15)
    for i in range(n):
        j = (i + 1) % n
        g.face(a[j], b[j], b[i], a[i])
        g.face(a[i], b[i], b[j], a[j])
    axe(g), pick(g), hammer(g), sickle(g), club(g), loads(g)
    return g


# ───────────────────────────── weapons ─────────────────────────────

def sword(g, k=1.15):
    tool(g, 'weapon', k=k)
    g.set(LEATHER_D, PLAIN)
    g.tube((0, -.09, 0), (0, .06, 0), .017, .017, n=6)
    g.set(BRONZE, METAL)
    g.ball((0, -.105, 0), .028, n=6, m=3)
    g.box((0, .070, 0), (.030, .030, .190))
    g.set(STEEL, METAL, smooth=20)
    g.loft([dict(c=(0, .080, 0), r=(.013, .036)), dict(c=(0, .62, 0), r=(.010, .028)), dict(c=(0, .74, 0), r=(.002, .003))], n=4, power=1.0, phase=0)
    g.set(smooth=50)


def shield(g, face, rim=IRON, kite=False, part='shield', boss=True):
    """Shield space: +Z is the outward face."""
    g.at().set(part=PART[part], bone=B['toolL'])
    n = g.seg(12)
    if kite:
        pts = [(-.25, .30), (0, .36), (.25, .30), (.265, .08), (.20, -.20), (.09, -.42), (0, -.52), (-.09, -.42), (-.20, -.20), (-.265, .08)]
    else:
        pts = [(math.cos(2 * math.pi * i / n) * .33, math.sin(2 * math.pi * i / n) * .33) for i in range(n)]
    order = 1 if (pts[0][0] * pts[1][1] - pts[1][0] * pts[0][1]) > 0 else -1
    bend = lambda x: .075 - x * x * .9
    for off, tone, mat, k in ((0, WOOD_D, PLAIN, 1.0),):
        back = [g.set(tone, mat).vert((x, y, bend(x) - .030)) for x, y in pts]
        c = g.vert((0, 0, bend(0) - .030))
        for i in range(len(pts)):
            g.face(*((c, back[(i + 1) % len(pts)], back[i]) if order > 0 else (c, back[i], back[(i + 1) % len(pts)])))
    g.set(face[0], face[1])
    front = [g.vert((x * .92, y * .92, bend(x * .92))) for x, y in pts]
    c = g.vert((0, .0, bend(0) + .012))
    for i in range(len(pts)):
        a, b = front[i], front[(i + 1) % len(pts)]
        g.face(*((c, a, b) if order > 0 else (c, b, a)))
    g.set(rim, METAL)
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        o = [(pts[i][0], pts[i][1]), (pts[j][0], pts[j][1])]
        q = [g.vert((o[0][0], o[0][1], bend(o[0][0]) - .03)), g.vert((o[1][0], o[1][1], bend(o[1][0]) - .03)),
             g.vert((o[1][0], o[1][1], bend(o[1][0]) + .012)), g.vert((o[0][0], o[0][1], bend(o[0][0]) + .012)),
             g.vert((o[1][0] * .88, o[1][1] * .88, bend(o[1][0] * .88) + .012)), g.vert((o[0][0] * .88, o[0][1] * .88, bend(o[0][0] * .88) + .012))]
        if order > 0:
            g.face(q[0], q[1], q[2], q[3]), g.face(q[3], q[2], q[4], q[5])
        else:
            g.face(q[3], q[2], q[1], q[0]), g.face(q[5], q[4], q[2], q[3])
    if boss:
        g.set(STEEL, METAL)
        g.loft([dict(c=(0, 0, bend(0) + .005), r=.085, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 0, bend(0) + .045), r=.060, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 0, bend(0) + .062), r=.012, u=(1, 0, 0), v=(0, 1, 0))], n=8)


def spear(g, y0=-.90, y1=1.30, team=True, k=1.0, part='weapon', head=.24):
    tool(g, part, k=k)
    haft(g, y0, y1, .019, WOOD)
    g.set(IRON, METAL)
    g.tube((0, y0 - .06, 0), (0, y0 + .04, 0), .006, .024, n=6)
    g.tube((0, y1 - .05, 0), (0, y1 + .05, 0), .026, .020, n=6)
    g.set(STEEL, METAL, smooth=20)
    g.loft([dict(c=(0, y1 + .04, 0), r=(.012, .020)), dict(c=(0, y1 + .10, 0), r=(.018, .058)), dict(c=(0, y1 + .04 + head, 0), r=(.002, .003))], n=4, power=1.0, phase=0)
    g.set(smooth=50)


def pennon(g, y, size=.34, part='tier3'):
    g.at().set(WHITE, TEAM, part=PART[part], bone=B['toolR'])
    a = [(0, y, -.01), (0, y - .20, -.01), (0, y - .15, -size), (0, y - .08, -size * .72), (0, y - .02, -size)]
    for o in (.004, -.004):
        ids = [g.vert((o, q[1], q[2])) for q in a]
        tri = [(ids[0], ids[1], ids[3]), (ids[1], ids[2], ids[3]), (ids[0], ids[3], ids[4])]
        for t in tri:
            g.face(*(t if o > 0 else reversed(t)))


def bow(g):
    g.at().set(WOOD_D, PLAIN, part=PART['weapon'], bone=B['toolL'])
    pts = [(-.66, -.215), (-.60, -.17), (-.42, -.055), (-.20, .010), (0, .018), (.20, .010), (.42, -.055), (.60, -.17), (.66, -.215)]
    for (y0, z0), (y1, z1) in zip(pts[:-1], pts[1:]):
        r0, r1 = .022 - abs(y0) * .017, .022 - abs(y1) * .017
        g.tube((0, y0, z0), (0, y1, z1), r0, r1, n=5)
    g.set(LEATHER, PLAIN)
    g.tube((0, -.07, .018), (0, .07, .018), .028, .028, n=6)
    g.set(0xf1ead8, PLAIN)
    tl, nk = w2('toolL', 'toolL', 1), w2('nock', 'nock', 1)
    for s in (1, -1):
        for x0, z0 in ((.005, .005), (-.005, .005)):
            a = g.vert((x0, s * .655, -.205 + z0), bone=tl)
            b = g.vert((-x0, s * .655, -.205 - z0), bone=tl)
            c = g.vert((-x0, 0, -z0), bone=nk)
            d = g.vert((x0, 0, z0), bone=nk)
            g.face(a, b, c, d), g.face(d, c, b, a)
    arrow(g, 'arrow')


def arrow(g, bone):
    g.set(0xc9a877, PLAIN, bone=B[bone] if bone else None)
    g.tube((0, 0, 0), (0, 0, .74), .009, .009, n=5)
    g.set(STEEL, METAL)
    g.tube((0, 0, .74), (0, 0, .82), .020, .002, n=5)
    g.set(0xf2efe6, PLAIN)
    for r in (0, 90):
        a = math.radians(r)
        x, y = math.cos(a) * .030, math.sin(a) * .030
        ids = [g.vert(q) for q in ((x, y, .02), (x, y, .13), (0, 0, .16), (-x, -y, .13), (-x, -y, .02))]
        g.face(*ids), g.face(*reversed(ids))


def cape(g, part, length=.82, width=1.0, color=WHITE, mat=TEAMDARK):
    g.at().set(color, mat, part=PART[part])
    y0 = 1.445
    rows = []
    m = 5 if not g.lod else 3
    k = (6, 4, 3)[g.lod]
    for i in range(m + 1):
        t = i / m
        y = y0 - length * t
        w = (.155 + .125 * min(1, t * 1.3)) * width
        row = []
        for j in range(k + 1):
            u = j / k * 2 - 1
            z = -.145 - .040 * t + .055 * u * u * (1 - t * .3)
            bone = w2('chest', 'cape1', max(0, 1 - t * 4)) if t < .25 else w2('cape1', 'cape2', max(0.0, 1 - max(0, t - .35) * 1.8))
            row.append(g.vert((u * w, y, z), bone=bone))
        rows.append(row)
    for a, b in zip(rows[:-1], rows[1:]):
        for j in range(k):
            g.face(a[j], a[j + 1], b[j + 1], b[j])
            g.face(b[j], b[j + 1], a[j + 1], a[j])


def helm(g, part, kind):
    h = w2('head', 'head', 1)
    g.at(HEAD_XF).set(part=PART[part.replace('tier', 'helm')])
    if kind == 'cap':       # padded coif
        g.set(0xcbb98e, PLAIN)
        g.loft([dict(c=(0, 1.560, -.045), r=(.112, .086), bone=h), dict(c=(0, 1.690, -.020), r=(.126, .120), bone=h), dict(c=(0, 1.770, -.006), r=(.114, .124), bone=h), dict(c=(0, 1.835, -.006), r=(.050, .054), bone=h)], n=10)
    elif kind == 'kettle':  # broad iron hat
        g.set(IRON, METAL)
        g.loft([dict(c=(0, 1.700, 0), r=(.205, .215), bone=h), dict(c=(0, 1.725, 0), r=(.140, .148), bone=h), dict(c=(0, 1.790, -.004), r=(.122, .130), bone=h), dict(c=(0, 1.860, -.006), r=(.050, .054), bone=h)], n=11)
    elif kind == 'nasal':   # conical helm with nasal and mail curtain
        g.set(0x858c93, METAL)
        g.loft([dict(c=(0, 1.470, -.050), r=(.135, .100), bone=w2('head', 'chest', .55)), dict(c=(0, 1.600, -.040), r=(.124, .098), bone=h), dict(c=(0, 1.700, -.020), r=(.126, .118), bone=h)], n=10, cap0=False)
        g.set(STEEL, METAL)
        g.loft([dict(c=(0, 1.690, -.002), r=(.128, .136), bone=h), dict(c=(0, 1.740, -.004), r=(.126, .134), bone=h), dict(c=(0, 1.830, -.008), r=(.078, .086), bone=h), dict(c=(0, 1.905, -.014), r=(.012, .014), bone=h)], n=10)
        g.set(BRONZE, METAL)
        g.box((0, 1.665, .134), (.030, .100, .016), bone=h)
        g.loft([dict(c=(0, 1.688, -.002), r=(.133, .141), bone=h), dict(c=(0, 1.712, -.002), r=(.133, .141), bone=h)], n=10)
    elif kind == 'great':   # closed helm with a plume
        g.set(STEEL, METAL)
        g.loft([dict(c=(0, 1.500, .006), r=(.112, .118), bone=h), dict(c=(0, 1.620, .012), r=(.134, .144), bone=h), dict(c=(0, 1.740, .004), r=(.134, .142), bone=h), dict(c=(0, 1.825, -.002), r=(.098, .106), bone=h), dict(c=(0, 1.850, -.004), r=(.030, .034), bone=h)], n=10)
        g.set(0x17181a, PLAIN)
        g.box((0, 1.665, .148), (.190, .018, .020), bone=h)
        g.set(BRONZE, METAL)
        g.box((0, 1.630, .152), (.022, .210, .014), bone=h)
        g.set(WHITE, TEAM)
        g.loft([dict(c=(0, 1.835, .060), r=(.012, .020), u=(1, 0, 0), v=(0, 1, 0), bone=h), dict(c=(0, 1.905, .010), r=(.026, .050), u=(1, 0, 0), v=(0, 1, 0), bone=h), dict(c=(0, 1.900, -.110), r=(.030, .052), u=(1, 0, 0), v=(0, 1, 0), bone=h), dict(c=(0, 1.800, -.200), r=(.020, .040), u=(1, 0, 0), v=(0, 1, 0), bone=h), dict(c=(0, 1.690, -.225), r=(.006, .012), u=(1, 0, 0), v=(0, 1, 0), bone=h)], n=6)
    elif kind == 'hood':
        g.set(WHITE, TEAMDARK)
        g.loft([dict(c=(0, 1.440, -.012), r=(.176, .140), bone=w2('chest', 'head', .8)), dict(c=(0, 1.500, -.020), r=(.136, .118), bone=w2('head', 'chest', .6)), dict(c=(0, 1.600, -.042), r=(.130, .108), bone=h),
                dict(c=(0, 1.710, -.024), r=(.134, .130), bone=h), dict(c=(0, 1.790, -.016), r=(.112, .124), bone=h), dict(c=(0, 1.845, -.050), r=(.054, .070), bone=h)], n=10, cap0=False)
        g.loft([dict(c=(0, 1.800, -.09), r=(.050, .040), bone=h, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 1.770, -.20), r=(.012, .014), bone=h, u=(1, 0, 0), v=(0, 1, 0))], n=6)
    g.at()


def pauldrons(g, tone=STEEL, k=1.0):
    g.set(tone, METAL)
    for s, x in (('L', SHO_X), ('R', -SHO_X)):
        sg = 1 if x > 0 else -1
        ua = w2('uarm' + s, 'chest', .75)
        g.loft([dict(c=(x + sg * .02, SHO_Y - .075, 0), r=(.092 * k, .100 * k), bone=w2('uarm' + s, 'chest', 1)), dict(c=(x + sg * .010, SHO_Y + .010, 0), r=(.090 * k, .096 * k), bone=ua), dict(c=(x - sg * .012, SHO_Y + .062, 0), r=(.052 * k, .062 * k), bone=ua)], n=8, cap0=False)


def soldier(g, helms, skirt=.30, cape_t3=True):
    """Three complete kits: padded cloth, mail with surcoat, plate over surcoat."""
    MAIL = 0x7f868c
    g.at().set(part=0)
    legs(g, 0x5a4b3c, 0x4a3324, boot_top=.40)
    head(g, hair=False, beard=True)
    for tier, (kind) in zip(('tier1', 'tier2', 'tier3'), helms):
        g.at().set(part=PART[tier])
        if tier == 'tier1':
            torso(g, WHITE, TEAM, belt=LEATHER_D, chest=1.04, waist=1.05, skirt=skirt, hem=(LINEN, PLAIN))
            arms(g, 0xcbb98e, PLAIN, glove=None, cuff=(LEATHER, PLAIN))
        elif tier == 'tier2':
            torso(g, WHITE, TEAM, belt=LEATHER_D, chest=1.07, waist=1.07, skirt=skirt + .04, hem=(MAIL, METAL))
            arms(g, MAIL, METAL, thick=1.18, glove=LEATHER_D, cuff=(LEATHER, PLAIN))
        else:
            torso(g, WHITE, TEAM, belt=LEATHER_D, chest=1.05, waist=1.07, skirt=skirt + .06, hem=(BRONZE, METAL))
            arms(g, MAIL, METAL, thick=1.18, fore=STEEL, fmat=METAL, glove=0x6b7178, cuff=(STEEL, METAL))
            pauldrons(g)
            g.set(STEEL, METAL)
            g.loft([dict(c=(0, 1.10, .004), r=(.192, .142), bone=w2('spine', 'chest', .6)), dict(c=(0, 1.24, .012), r=(.222, .164), bone=w2('chest', 'spine', .8)), dict(c=(0, 1.36, .008), r=(.216, .152), bone=w2('chest', 'chest', 1)), dict(c=(0, 1.425, .0), r=(.150, .112), bone=w2('chest', 'chest', 1))], n=10, power=2.5)
            for s, x in (('L', .10), ('R', -.10)):  # greaves and knee caps
                g.loft([dict(c=(x, .42, -.004), r=(.078, .090), bone=w2('shin' + s, 'shin' + s, 1)), dict(c=(x, .16, -.002), r=(.062, .072), bone=w2('shin' + s, 'shin' + s, 1))], n=7, cap0=False, cap1=False)
                g.ball((x, KNEE_Y + .005, .050), (.060, .062, .046), n=6, m=3, bone=w2('shin' + s, 'thigh' + s, .5))
            if cape_t3:
                cape(g, 'tier3')
        helm(g, tier, kind)


def militia(lod=0):
    g = Geo(lod)
    soldier(g, ('kettle', 'nasal', 'great'))
    sword(g)
    shield(g, (WHITE, TEAM), part='helmA')                       # round, first two ages
    shield(g, (WHITE, TEAM), kite=True, part='helmB', boss=False)
    g.set(BRONZE, METAL)                                          # bar charge on the kite shield
    g.box((0, -.02, .085), (.060, .62, .012)), g.box((0, .10, .080), (.36, .055, .012))
    return g


def spearman(lod=0):
    g = Geo(lod)
    soldier(g, ('cap', 'kettle', 'nasal'), skirt=.26, cape_t3=False)
    spear(g)
    pennon(g, 1.22)
    # a round shield slung on the back
    m = np.eye(4)
    m[:3, :3] = ry(180) @ rx(8)
    m[:3, 3] = (0, 1.22, -.165)
    keep = g.at
    g.at(m).set(part=0, bone=B['chest'])
    n = g.seg(11)
    for tone, mat, r, z in ((WOOD_D, PLAIN, .29, .0), (WHITE, TEAMDARK, .255, .018), (IRON, METAL, .07, .040)):
        g.set(tone, mat)
        g.loft([dict(c=(0, 0, z), r=r, u=(1, 0, 0), v=(0, 1, 0)), dict(c=(0, 0, z + .02), r=r * .94, u=(1, 0, 0), v=(0, 1, 0))], n=11 if r > .1 else 7)
    g.at()
    return g


def archer(lod=0):
    g = Geo(lod)
    g.set(part=0)
    legs(g, 0x55604a, 0x5a3d28, boot_top=.42)
    head(g, hair=True, beard=False)
    for tier, sleeve, smat, chest in (('tier1', LINEN, PLAIN, 1.0), ('tier2', 0x6f5236, PLAIN, 1.03), ('tier3', 0x7f868c, METAL, 1.05)):
        g.at().set(part=PART[tier])
        torso(g, WHITE, TEAM, belt=LEATHER_D, chest=chest, waist=chest, skirt=.27, hem=(LEATHER, PLAIN) if tier != 'tier3' else (BRONZE, METAL))
        arms(g, sleeve, smat, glove=None if tier == 'tier1' else LEATHER_D, cuff=(LEATHER, PLAIN))
        if tier != 'tier1':
            g.set(LEATHER if tier == 'tier2' else 0x6d4a30, PLAIN)
            g.loft([dict(c=(0, 1.08, .002), r=(.188, .138), bone=w2('spine', 'chest', .6)), dict(c=(0, 1.24, .006), r=(.215, .154), bone=w2('chest', 'spine', .8)), dict(c=(0, 1.35, .004), r=(.214, .146), bone=w2('chest', 'chest', 1))], n=10, power=2.5)
        if tier == 'tier3':
            pauldrons(g, 0x6d4a30, .95)
    helm(g, 'tier1', 'hood'), helm(g, 'tier2', 'hood')
    helm(g, 'tier3', 'nasal')
    cape(g, 'tier2', .52, .9), cape(g, 'tier3', .74, .95)
    # quiver across the back
    m = np.eye(4)
    m[:3, :3] = rz(24) @ rx(6)
    m[:3, 3] = (-.05, 1.22, -.185)
    g.at(m).set(LEATHER, PLAIN, part=0, bone=B['chest'])
    g.loft([dict(c=(0, -.27, 0), r=(.046, .040)), dict(c=(0, .24, 0), r=(.066, .054))], n=7)
    g.set(BRONZE, METAL)
    g.loft([dict(c=(0, .20, 0), r=(.072, .060)), dict(c=(0, .245, 0), r=(.073, .061))], n=7)
    for x, z in ((.02, .015), (-.025, .01), (0, -.02), (.03, -.015)):
        g.set(0xf2efe6, PLAIN)
        g.box((x, .33, z), (.030, .12, .006)), g.box((x, .33, z), (.006, .12, .030))
    g.at()
    bow(g)
    return g


UNITS = [
    ('villager', villager, 'human'),
    ('militia', militia, 'human'),
    ('spearman', spearman, 'human'),
    ('archer', archer, 'human'),
]
