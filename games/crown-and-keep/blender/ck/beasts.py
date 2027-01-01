"""Horse with rider, deer, sheep and the ram with its crew."""
import math
import numpy as np
from . import people as pp
from .geo import Geo, PLAIN, TEAM, METAL, HAIR, TEAMDARK, shade
from .horse import HORSE_BONES, QB, LEGS, TOP, MID, FET
from .people import PART, WHITE, LEATHER, LEATHER_D, WOOD, WOOD_D, IRON, STEEL, BRONZE, LINEN
from .ram import RB, WR, CREW
from .rig import HB, HUMAN_BONES, rx, ry, rz

OFF = len(HUMAN_BONES)   # the horse's bones follow the rider's in the mounted rig


def q(a, b, w, off):
    return (QB[a] + off, QB[b] + off, w)


def leg(g, k, off, upper, lower, hoof, coat, sock, r=1.0):
    x, z = LEGS[k]
    f = k[1] == 'F'
    top, mid = TOP[k[1]], MID[k[1]]
    zk = z + (.02 if f else -.07)
    host = 'fore' if f else 'body'
    g.set(coat, HAIR)
    g.loft([
        dict(c=(x * .72, top + .14, z - (0 if f else -.02)), r=(.085 * r, (.150 if f else .200) * r), bone=q(host, k + '0', .6, off)),
        dict(c=(x * .95, top - .06, z), r=(.090 * r, (.125 if f else .165) * r), bone=q(k + '0', host, .7, off)),
        dict(c=(x, (top + mid) / 2, (z + zk) / 2), r=(.062 * r, (.078 if f else .095) * r), bone=q(k + '0', k + '0', 1, off)),
        dict(c=(x, mid, zk), r=(.048 * r, .058 * r), bone=q(k + '0', k + '1', .5, off)),
        dict(c=(x, mid - .12, zk + (z - zk) * .3), r=(.036 * r, .042 * r), bone=q(k + '1', k + '1', 1, off)),
        dict(c=(x, FET + .06, z), r=(.034 * r, .038 * r), bone=q(k + '1', k + '1', 1, off)),
    ], n=7, cap1=False)
    g.set(sock, HAIR if sock == coat else PLAIN)
    g.loft([dict(c=(x, FET + .10, z), r=(.036 * r, .040 * r), bone=q(k + '1', k + '1', 1, off)), dict(c=(x, FET, z + .004), r=(.042 * r, .048 * r), bone=q(k + '1', k + '2', .4, off)), dict(c=(x, .06, z + .02), r=(.044 * r, .050 * r), bone=q(k + '2', k + '2', 1, off))], n=7, cap0=False, cap1=False)
    g.set(hoof, PLAIN)
    g.loft([dict(c=(x, .075, z + .02), r=(.046 * r, .052 * r), bone=q(k + '2', k + '2', 1, off)), dict(c=(x, 0, z + .035), r=(.058 * r, .068 * r), bone=q(k + '2', k + '2', 1, off))], n=7)


def horse_body(g, off, coat=0x8a5f3e, mane=0x2d211b):
    U, V = (1, 0, 0), (0, 1, 0)
    b = lambda a, c, w: q(a, c, w, off)
    g.set(coat, HAIR)
    g.loft([
        dict(c=(0, 1.22, -.80), r=(.08, .11), u=U, v=V, bone=b('body', 'body', 1)),
        dict(c=(0, 1.21, -.70), r=(.20, .23), u=U, v=V, bone=b('body', 'body', 1)),
        dict(c=(0, 1.18, -.48), r=(.255, .285), u=U, v=V, bone=b('body', 'body', 1)),
        dict(c=(0, 1.13, -.15), r=(.265, .275), u=U, v=V, bone=b('body', 'fore', .75)),
        dict(c=(0, 1.13, .18), r=(.262, .280), u=U, v=V, bone=b('fore', 'body', .7)),
        dict(c=(0, 1.17, .45), r=(.225, .285), u=U, v=V, bone=b('fore', 'fore', 1)),
        dict(c=(0, 1.21, .62), r=(.160, .220), u=U, v=V, bone=b('fore', 'neck', .75)),
        dict(c=(0, 1.22, .72), r=(.070, .110), u=U, v=V, bone=b('fore', 'neck', .75)),
    ], n=11)
    d, w = np.array([0, .5, .4]) / .64, np.array([0, .4, -.5]) / .64    # along / across the neck
    N = lambda t, o=0.0: tuple(np.array([0, 1.24, .52]) + np.array([0, .58, .46]) * t + w * o)
    g.loft([
        dict(c=N(0), r=(.140, .225), u=U, v=tuple(w), bone=b('fore', 'neck', .6)),
        dict(c=N(.35), r=(.105, .170), u=U, v=tuple(w), bone=b('neck', 'fore', .85)),
        dict(c=N(.72), r=(.080, .125), u=U, v=tuple(w), bone=b('neck', 'neck', 1)),
        dict(c=N(1.0), r=(.075, .100), u=U, v=tuple(w), bone=b('neck', 'hhead', .6)),
    ], n=9)
    h = b('hhead', 'hhead', 1)
    hd = np.array([0, -.52, .85])
    hw = np.array([0, .85, .52])
    H = lambda t: tuple(np.array([0, 1.84, .96]) + hd * t)
    g.loft([dict(c=H(-.06), r=(.070, .080), u=U, v=tuple(hw), bone=h), dict(c=H(.06), r=(.092, .118), u=U, v=tuple(hw), bone=h), dict(c=H(.22), r=(.076, .096), u=U, v=tuple(hw), bone=h), dict(c=H(.40), r=(.056, .066), u=U, v=tuple(hw), bone=h)], n=8, cap1=False)
    g.set(shade(coat, .55), HAIR)
    g.loft([dict(c=H(.39), r=(.057, .067), u=U, v=tuple(hw), bone=h), dict(c=H(.50), r=(.052, .058), u=U, v=tuple(hw), bone=h), dict(c=H(.54), r=(.032, .036), u=U, v=tuple(hw), bone=h)], n=8, cap0=False)
    g.set(coat, HAIR)
    for s in (1, -1):
        g.tube((s * .050, 1.90, .94), (s * .062, 2.02, .95), .030, .004, n=4, bone0=h, bone1=h)
        if not g.lod:
            g.set(0x120d0a, PLAIN).ball((s * .080, 1.80, 1.04), .017, n=5, m=3, bone=h)
            g.set(coat, HAIR)
    g.set(mane, HAIR)   # mane and tail
    m = [(0.02, .235), (.25, .205), (.5, .170), (.75, .140), (1.02, .115)]
    for (t0, o0), (t1, o1) in zip(m[:-1], m[1:]):
        g.loft([dict(c=N(t0, o0), r=(.026, .065), u=U, v=tuple(w), bone=b('neck', 'fore', min(1, .4 + t0 * 1.6))), dict(c=N(t1, o1), r=(.026, .060), u=U, v=tuple(w), bone=b('neck', 'fore', min(1, .4 + t1 * 1.6)))], n=5)
    g.ball((0, 1.93, 1.00), (.030, .035, .070), n=5, m=3, bone=h)
    g.loft([dict(c=(0, 1.30, -.76), r=.035, bone=b('tail1', 'body', .7)), dict(c=(0, 1.18, -.84), r=(.060, .050), bone=b('tail1', 'tail1', 1)), dict(c=(0, .92, -.89), r=(.070, .060), bone=b('tail1', 'tail2', .4)), dict(c=(0, .62, -.92), r=(.040, .040), bone=b('tail2', 'tail2', 1)), dict(c=(0, .48, -.93), r=.010, bone=b('tail2', 'tail2', 1))], n=7)


def tack(g, off):
    b = lambda a, c, w: q(a, c, w, off)
    U, V = (1, 0, 0), (0, 1, 0)
    g.set(WHITE, TEAM, part=0)
    n = 9 if not g.lod else 6

    def cloth(z0, z1, r0, r1, y, drop, bone, part, mat=TEAM, color=WHITE):
        g.set(color, mat, part=part)
        rows = []
        for k in range(3):
            t = k / 2
            row = []
            for i in range(n):
                a = math.radians(-34 + 248 * i / (n - 1))
                rad = r0 + (r1 - r0) * t
                x, yy = math.cos(a) * rad, y + math.sin(a) * (rad + .03)
                if math.sin(a) < 0:
                    yy -= drop * -math.sin(a)
                    x = math.copysign(rad * 1.03, x)
                row.append(g.vert((x, yy, z0 + (z1 - z0) * t), bone=bone))
            rows.append(row)
        for a_, c_ in zip(rows[:-1], rows[1:]):
            for i in range(n - 1):
                g.face(a_[i], a_[i + 1], c_[i + 1], c_[i]), g.face(c_[i], c_[i + 1], a_[i + 1], a_[i])
    cloth(-.26, .24, .286, .284, 1.14, .10, b('body', 'fore', .5), 0)
    cloth(-.80, -.24, .262, .292, 1.18, .62, b('body', 'body', 1), PART['tier3'])
    cloth(.22, .66, .292, .236, 1.18, .62, b('fore', 'fore', 1), PART['tier3'])
    g.set(LEATHER_D, PLAIN, part=0)
    g.loft([dict(c=(0, 1.42, -.22), r=(.16, .035), bone=b('body', 'fore', .6), u=U, v=V), dict(c=(0, 1.44, 0), r=(.17, .040), bone=b('body', 'fore', .5), u=U, v=V), dict(c=(0, 1.45, .20), r=(.13, .035), bone=b('fore', 'body', .6), u=U, v=V)], n=8)
    g.box((0, 1.50, -.24), (.28, .16, .05), rot=rx(-12), bone=b('body', 'fore', .6))
    g.box((0, 1.50, .22), (.16, .15, .05), rot=rx(12), bone=b('fore', 'body', .6))
    for s in (1, -1):
        g.box((s * .310, 1.02, .08), (.012, .46, .045), bone=b('fore', 'body', .5))
        g.set(IRON, METAL).box((s * .345, .80, .10), (.10, .020, .12), bone=b('fore', 'body', .5))
        g.set(LEATHER_D, PLAIN)
    h = b('hhead', 'hhead', 1)
    H = lambda t: (0, 1.84 - .52 * t, .96 + .85 * t)
    for t, r in ((.13, (.092, .116)), (.36, (.064, .076))):
        g.loft([dict(c=H(t - .012), r=r, u=U, v=(0, .85, .52), bone=h), dict(c=H(t + .012), r=r, u=U, v=(0, .85, .52), bone=h)], n=8)
    # reins to the rider's left hand
    lh = (HB['handL'], HB['handL'], 1.0)
    for s in (1, -1):
        a = [g.vert((s * .070, 1.66, 1.27), bone=h), g.vert((s * .070, 1.635, 1.26), bone=h)]
        c = [g.vert((.205 + s * .015, .80, .0), bone=lh), g.vert((.205 + s * .015, .785, .0), bone=lh)]
        g.face(a[0], a[1], c[1], c[0]), g.face(c[0], c[1], a[1], a[0])
    # face plate of the last age
    g.set(STEEL, METAL, part=PART['tier3'])
    g.loft([dict(c=H(-.02), r=(.074, .092), u=U, v=(0, .85, .52), bone=h), dict(c=H(.10), r=(.100, .126), u=U, v=(0, .85, .52), bone=h), dict(c=H(.34), r=(.064, .078), u=U, v=(0, .85, .52), bone=h)], n=8, cap0=False, cap1=False)
    g.set(BRONZE, METAL)
    g.tube((0, 1.90, 1.10), (0, 1.99, 1.15), .020, .003, n=5, bone0=h, bone1=h)


def cavalry(lod=0):
    g = Geo(lod)
    pp.soldier(g, ('cap', 'nasal', 'great'), skirt=.20)
    pp.spear(g, -.72, 1.62, head=.26)
    pp.pennon(g, 1.52, .42, 'tier2'), pp.pennon(g, 1.52, .42, 'tier3')
    g.at().set(part=0)
    horse_body(g, OFF)
    for k in LEGS:
        leg(g, k, OFF, 0, 0, 0x2b221c, 0x8a5f3e, 0xe9e0d0 if k in ('LH', 'RF') else 0x3a2a20)
    tack(g, OFF)
    return g


def deer(lod=0):
    g = Geo(lod)
    coat = 0xa3703f
    b = lambda a, c, w: q(a, c, w, 0)
    U, V = (1, 0, 0), (0, 1, 0)
    g.set(coat, PLAIN)
    g.loft([dict(c=(0, 1.22, -.72), r=(.09, .12), u=U, v=V, bone=b('body', 'body', 1)), dict(c=(0, 1.20, -.52), r=(.20, .24), u=U, v=V, bone=b('body', 'body', 1)), dict(c=(0, 1.15, -.1), r=(.205, .225), u=U, v=V, bone=b('body', 'fore', .6)), dict(c=(0, 1.16, .35), r=(.20, .25), u=U, v=V, bone=b('fore', 'fore', 1)), dict(c=(0, 1.22, .62), r=(.11, .16), u=U, v=V, bone=b('fore', 'neck', .7))], n=9)
    g.set(0xe9dcc2, PLAIN).ball((0, 1.22, -.77), (.08, .10, .04), n=6, m=3, bone=b('body', 'body', 1))
    g.tube((0, 1.30, -.76), (0, 1.16, -.86), .035, .012, n=5, bone0=b('tail1', 'tail1', 1), bone1=b('tail1', 'tail1', 1))
    g.set(coat)
    w = (0, .62, -.78)
    g.loft([dict(c=(0, 1.26, .52), r=(.105, .16), u=U, v=w, bone=b('fore', 'neck', .6)), dict(c=(0, 1.52, .74), r=(.070, .100), u=U, v=w, bone=b('neck', 'neck', 1)), dict(c=(0, 1.80, .94), r=(.058, .075), u=U, v=w, bone=b('neck', 'hhead', .6))], n=8)
    h = b('hhead', 'hhead', 1)
    hw = (0, .85, .52)
    g.loft([dict(c=(0, 1.88, .90), r=(.050, .055), u=U, v=hw, bone=h), dict(c=(0, 1.83, 1.00), r=(.078, .088), u=U, v=hw, bone=h), dict(c=(0, 1.72, 1.17), r=(.042, .048), u=U, v=hw, bone=h), dict(c=(0, 1.66, 1.27), r=(.028, .032), u=U, v=hw, bone=h)], n=7)
    for s in (1, -1):
        g.set(coat).tube((s * .06, 1.89, .93), (s * .17, 1.95, .88), .030, .008, n=5, bone0=h, bone1=h)
        g.set(0xd9c7a3, PLAIN)
        P = [(s * .035, 1.90, .96), (s * .12, 2.10, .86), (s * .20, 2.32, .92), (s * .16, 2.50, 1.02)]
        for a, c, r in zip(P[:-1], P[1:], (.018, .015, .011)):
            g.tube(a, c, r, r * .75, n=4, bone0=h, bone1=h)
        g.tube(P[1], (s * .10, 2.26, 1.04), .012, .004, n=4, bone0=h, bone1=h)
        g.tube(P[2], (s * .30, 2.46, .88), .010, .003, n=4, bone0=h, bone1=h)
    for k in LEGS:
        leg(g, k, 0, 0, 0, 0x2b221c, coat, shade(coat, .75), r=.74)
    return g


def sheep(lod=0):
    g = Geo(lod)
    wool, face = 0xece5d6, 0x3a322d
    b = lambda a, c, w: q(a, c, w, 0)
    U, V = (1, 0, 0), (0, 1, 0)
    g.set(wool, PLAIN, smooth=80)
    bump = (lambda a: (math.cos(a) * .035 * math.sin(a * 5), math.sin(a) * .035 * math.sin(a * 5), 0)) if not g.lod else None
    ring = lambda y, z, r1, r2, bn: dict(c=(0, y, z), r=(r1, r2), u=U, v=V, bone=bn, push=bump)
    g.loft([ring(1.02, -.92, .16, .20, b('body', 'body', 1)), ring(1.02, -.74, .36, .42, b('body', 'body', 1)), ring(1.00, -.40, .46, .50, b('body', 'body', 1)), ring(.98, 0, .48, .50, b('body', 'fore', .5)), ring(1.00, .38, .45, .50, b('fore', 'fore', 1)), ring(1.10, .66, .30, .36, b('fore', 'neck', .8)), ring(1.16, .78, .14, .18, b('fore', 'neck', .8))], n=13)
    w = (0, .62, -.78)
    g.loft([dict(c=(0, 1.22, .55), r=(.20, .24), u=U, v=w, bone=b('fore', 'neck', .5)), dict(c=(0, 1.55, .78), r=(.16, .19), u=U, v=w, bone=b('neck', 'neck', 1)), dict(c=(0, 1.80, .92), r=(.13, .15), u=U, v=w, bone=b('hhead', 'neck', .7))], n=8)
    h = b('hhead', 'hhead', 1)
    hw = (0, .85, .52)
    g.ball((0, 1.95, .90), (.13, .09, .13), n=7, m=3, bone=h)
    g.set(face, smooth=50)
    g.loft([dict(c=(0, 1.86, .90), r=(.10, .12), u=U, v=hw, bone=h), dict(c=(0, 1.78, 1.04), r=(.115, .130), u=U, v=hw, bone=h), dict(c=(0, 1.62, 1.26), r=(.070, .080), u=U, v=hw, bone=h), dict(c=(0, 1.58, 1.32), r=(.040, .045), u=U, v=hw, bone=h)], n=8)
    for s in (1, -1):
        g.tube((s * .10, 1.86, .94), (s * .27, 1.80, .92), .045, .015, n=5, bone0=h, bone1=h)
    for k in LEGS:
        leg(g, k, 0, 0, 0, 0x1d1815, face, face, r=.95)
    return g


def ram(lod=0):
    g = Geo(lod)
    fr = RB['frame']
    g.set(WOOD_D, PLAIN, bone=fr)
    for s in (1, -1):
        g.box((s * .62, .42, 0), (.12, .14, 2.10), bevel=.02)
        for z in (.92, 0, -.92):
            g.box((s * .60, 1.06, z), (.10, 1.24, .10), rot=rz(s * 3))
        g.box((s * .58, 1.66, 0), (.10, .10, 2.10))
        g.box((s * .60, 1.02, .46), (.06, .07, 1.12), rot=rx(40)), g.box((s * .60, 1.02, -.46), (.06, .07, 1.12), rot=rx(-40))
    for z in (.92, -.92):
        g.box((0, .42, z), (1.24, .12, .12)), g.box((0, 1.66, z), (1.20, .10, .10))
    g.box((0, 2.12, 0), (.10, .10, 2.30))
    # hide roof with team-coloured ridge cloth
    for s in (1, -1):
        rows = []
        for i, (x, y) in enumerate(((.0, 2.20), (.40, 1.93), (.82, 1.60))):
            g.set((0x8a6a45, 0x9c7a50, 0x80603d)[i], PLAIN)
            rows.append([g.vert((s * x, y + .012 * math.sin(k * 2.1), -1.18 + 2.36 * k / 6)) for k in range(7)])
        for a, c in zip(rows[:-1], rows[1:]):
            for k in range(6):
                f = (a[k], a[k + 1], c[k + 1], c[k])
                g.face(*(f if s > 0 else reversed(f))), g.face(*(reversed(f) if s > 0 else f))
        g.set(WHITE, TEAM)
        ids = [g.vert(p) for p in ((s * .0, 2.235, -1.02), (s * .0, 2.235, 1.02), (s * .46, 1.92, 1.02), (s * .46, 1.92, -1.02))]
        g.face(*(ids if s > 0 else reversed(ids)))
        for z in (-1.10, 1.10):
            g.set(0x5b3b26, PLAIN).box((s * .41, 1.90, z), (.96, .06, .06), rot=rz(-s * 37))
    for w, z in (('wheelF', .72), ('wheelB', -.72)):
        g.set(IRON, METAL, bone=RB[w])
        g.tube((-.80, WR, z), (.80, WR, z), .035, .035, n=6)
        for s in (1, -1):
            g.set(shade(WOOD, .8), PLAIN)
            g.loft([dict(c=(s * .70, WR, z), r=WR, u=(0, 1, 0), v=(0, 0, 1)), dict(c=(s * .80, WR, z), r=WR, u=(0, 1, 0), v=(0, 0, 1))], n=14)
            g.set(shade(WOOD, 1.15))
            for a in range(3):
                g.box((s * .81, WR, z), (.03, WR * 1.8, .07), rot=rx(a * 60))
            g.set(IRON, METAL).ball((s * .82, WR, z), .06, n=6, m=3)
    g.set(0x7d5635, PLAIN, bone=RB['log'])
    L = lambda y, z, r: dict(c=(0, y, z), r=r, u=(1, 0, 0), v=(0, 1, 0))
    g.loft([L(1.0, -1.05, .13), L(1.0, 0, .145), L(1.0, 1.15, .15)], n=9)
    g.set(0x5b6066, METAL)
    g.loft([L(1.0, 1.05, .175), L(1.0, 1.34, .180), L(1.0, 1.46, .13), L(1.0, 1.58, .03)], n=9)
    g.set(0xd8c79a, PLAIN)
    for z in (-.70, .70):
        g.loft([L(1.0, z - .03, .158), L(1.0, z + .03, .158)], n=9)
        for s in (1, -1):
            a = [g.vert((s * .15 + d, 1.0, z), bone=RB['log']) for d in (-.014, .014)] + [g.vert((s * .30 + d, 1.66, z * .92), bone=fr) for d in (.014, -.014)]
            g.face(*a), g.face(*reversed(a))
    # the crew, in work clothes
    for n in ('1', '2'):
        keep = dict(pp.B)
        pp.B.update({b: RB[b + n] for b in CREW})
        try:
            g.at().set(part=0)
            pp.legs(g, 0x6e6250, LEATHER_D)
            pp.torso(g, WHITE, TEAMDARK, belt=LEATHER, skirt=.22, hem=(LINEN, PLAIN))
            pp.arms(g, LINEN, PLAIN, fore=pp.SKIN_C, fmat=4)
            pp.head(g, hair=n == '1', beard=n == '2')
            pp.helm(g, 'body', 'cap' if n == '2' else 'none')
        finally:
            pp.B.update(keep)
    return g
