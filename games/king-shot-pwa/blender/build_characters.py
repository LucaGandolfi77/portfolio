"""King, horde and wall guards: rigged, animated GLBs plus one normal map baked from dense versions.

Enemies are modelled at hit-circle scale: radius 1 is the simulation's hit radius and the origin is its
centre, so the game only has to scale them by enemy.r. The king and the guards use 1 unit = 10 px.

blender --background --factory-startup --python build_characters.py -- <out dir> [name ...]
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *   # noqa: E402,F403


def sin(t, phase=0.0, k=1):
    return math.sin(TAU * (t * k + phase))


def mir(fn):
    for s in (-1, 1):
        fn(s)


def zblend(*stops):
    """Weights that fade between bones along Z: (z, bone) from low to high."""
    def w(co):
        z = co.z
        if z <= stops[0][0]:
            return {stops[0][1]: 1.0}
        for (a, ba), (b, bb) in zip(stops, stops[1:]):
            if z <= b:
                t = smooth01(a, b, z)
                return {ba: 1 - t, bb: t} if ba != bb else {ba: 1.0}
        return {stops[-1][1]: 1.0}
    return w


def eye(m, c, r, bone, glow=False, lid=None, out=0.0, squash=1.0):
    """Eye facing -Y. Glowing eyes are one emissive bead in a dark socket."""
    x, y, z = c
    if glow:
        m.ball(c, (r * 1.25, r * 0.7, r * 1.15 * squash), "black", 10, 6, bone=bone)
        m.ball((x, y - r * 0.42, z), (r * 0.85, r * 0.5, r * 0.8 * squash), "glow", 10, 6, bone=bone)
    else:
        m.ball(c, (r, r * 0.7, r * 1.12), "white", 12, 8, bone=bone)
        m.ball((x + out, y - r * 0.50, z - r * 0.05), (r * 0.55, r * 0.35, r * 0.66), "black", 10, 6, bone=bone)
        m.ball((x + out - r * 0.18, y - r * 0.80, z + r * 0.28), r * 0.17, "white", 6, 4, bone=bone)
    if lid:
        slot, tilt = lid
        m.box((x, y - r * 0.35, z + r * 0.95), (r * 2.5, r * 1.1, r * 0.55), slot, r * 0.2, R(0, tilt, 0), bone=bone)


# ------------------------------------------------------------------------------------------ king

KING_BONES = [
    ("root", (0, 0, 0), None), ("hips", (0, 0, 1.9), "root"), ("chest", (0, 0, 3.3), "hips"),
    ("head", (0, -0.05, 5.0), "chest"),
    ("cape1", (0, 0.75, 4.3), "chest"), ("cape2", (0, 1.15, 2.9), "cape1"), ("cape3", (0, 1.5, 1.6), "cape2"),
    ("legL", (0.62, 0, 1.9), "root"), ("legR", (-0.62, 0, 1.9), "root"),
    ("armL", (1.28, 0, 4.35), "chest", (1.75, 0, 3.05)), ("foreL", (1.75, 0, 3.05), "armL", (2.0, -0.5, 1.85)),
    ("armR", (-1.28, 0, 4.35), "chest", (-1.75, 0, 3.05)), ("foreR", (-1.75, 0, 3.05), "armR", (-2.0, -0.5, 1.85)),
]


def king(hi):
    m = Model("king", hi, 0.42)
    body = zblend((1.7, "hips"), (3.4, "chest"))

    def leg(s):
        b = "legL" if s > 0 else "legR"
        m.loft([(s * .62, 0, 2.2), (s * .70, 0, 1.3), (s * .74, 0, .55)], [.56, .50, .44], "leather", 10, bone=b)
        m.ball((s * .76, -.22, .30), (.50, .82, .36), "leather", 12, 7, sq=.8, bone=b)
        m.box((s * .76, -.20, .06), (1.0, 1.66, .16), "black", .05, bone=b)
        m.ring((s * .72, 0, 1.18), .47, .12, "gold", 14, 6, bone=b)
    mir(leg)
    # tunic, gold hem, tabard and belt
    m.lathe([(0, 1.25), (1.30, 1.28), (1.62, 1.42), (1.50, 2.0), (1.20, 2.7), (1.26, 3.3), (1.42, 3.9), (1.40, 4.35),
             (1.02, 4.72), (.55, 4.95), (0, 5.0)], "cloth", 22, sy=.80, bone=body)
    m.ring((0, 0, 1.42), 1.60, .13, "gold", 26, 6, sy=.80, bone=body)
    m.sheet(lambda u, v: ((u - .5) * (1.5 - .25 * v), -1.07 - .26 * (1 - v) ** 2 - .05 * math.sin(v * 3)
                          + abs(u - .5) * .25, 1.0 + v * 3.1), 4, 7, .12, "gold", bone=body)
    m.plate(star(.46, .21), .12, "gem", T(0, -1.18, 3.55) @ R(-4), .03, bone="chest")
    m.ring((0, 0, 2.62), 1.20, .17, "leather", 24, 6, sy=.86, bone="hips")
    m.box((0, -1.20, 2.62), (.72, .22, .56), "gold", .10, seg=2, bone="hips")
    m.ball((0, -1.33, 2.62), (.18, .10, .18), "gem", 8, 6, bone="hips")
    # ermine collar
    for i in range(11):
        a = TAU * i / 11
        m.ball((math.sin(a) * 1.10, -math.cos(a) * .82, 4.58 - .12 * math.cos(a)), (.44, .40, .34), "white", 10, 6,
               bone="chest")
    m.ball((0, -1.00, 4.30), (.24, .16, .24), "gold", 10, 6, bone="chest")

    # cape: wraps the shoulders and flares to the floor, with an ermine hem
    def cape(u, v):
        a = (u - .5) * 2
        z = 4.45 - v * 4.05
        w = 1.30 + .95 * v
        back = .72 + 1.15 * v ** 1.2
        fold = .13 * math.sin(a * 9) * v
        return (a * w, (back + fold) * (1 - .52 * a * a) + .05, z + .12 * a * a * v)
    cw = zblend((1.2, "cape3"), (2.3, "cape2"), (3.3, "cape1"), (4.3, "chest"))
    m.sheet(cape, 14, 9, .10, "cape", bone=cw)
    hem = [V(cape(i / 14, 1.0)) for i in range(15)]
    m.loft(hem, .17, "white", 7, steps=1, bone=cw)
    for i in range(1, 7):
        p = V(cape(i / 7, .88))
        m.ball(p + V((0, .08, 0)), (.07, .06, .16), "gold", 6, 4, bone=cw)
    # quiver across the back
    qm = T(.35, 1.28, 3.55) @ R(-10, 28, 0)
    m.lathe([(0, -1.25), (.30, -1.2), (.36, -.9), (.40, 1.0), (.42, 1.1), (.32, 1.1), (.30, .8), (0, .8)], "leather", 12,
            qm, bone="chest")
    m.ring((0, 0, 0), .41, .07, "gold", 12, 5, qm @ T(0, 0, .95), bone="chest")
    m.ring((0, 0, 0), .37, .06, "gold", 12, 5, qm @ T(0, 0, -.7), bone="chest")
    for i, (dx, dy, h) in enumerate([(-.12, .05, 1.75), (.13, .08, 1.9), (0, -.13, 1.65), (.16, -.10, 1.6)]):
        m.loft([(dx, dy, .8), (dx * 1.2, dy * 1.2, h)], .035, "wood", 5, qm, bone="chest")
        for k in range(3):
            m.plate([(0, -.28), (.16, -.20), (.16, .10), (0, .22)], .03, "arrow",
                    qm @ T(dx * 1.2, dy * 1.2, h - .1) @ R(0, 0, k * 120), .0, bone="chest")
    # head
    m.loft([(0, 0, 4.7), (0, 0, 5.3)], .48, "skin", 10, bone="head")
    m.ball((0, 0, 5.95), (1.0, .95, .98), "skin", 20, 13, bone="head")
    m.ball((0, -.98, 5.82), (.19, .22, .19), "skin", 10, 7, bone="head")
    mir(lambda s: m.ball((s * .98, 0, 5.88), (.16, .22, .28), "skin", 8, 6, bone="head"))
    mir(lambda s: eye(m, (s * .36, -.84, 6.05), .165, "head"))
    mir(lambda s: m.loft([(s * .13, -.99, 6.30), (s * .36, -.98, 6.40), (s * .62, -.84, 6.29)], [.08, .11, .05], "hair", 7,
                         bone="head"))
    # beard, moustache and hair
    m.ball((0, -.48, 5.28), (.78, .62, .62), "hair", 16, 10, bone="head")
    m.loft([(0, -.72, 5.2), (0, -.98, 4.7), (0, -.92, 4.18)], [.52, .42, .08], "hair", 10, bone="head")
    mir(lambda s: m.loft([(s * .30, -.86, 5.15), (s * .44, -.90, 4.75), (s * .34, -.86, 4.42)], [.30, .24, .05], "hair", 8,
                         bone="head"))
    mir(lambda s: m.loft([(s * .03, -1.06, 5.62), (s * .32, -1.02, 5.58), (s * .66, -.78, 5.62)], [.15, .16, .04], "hair", 8,
                         bone="head"))
    m.ball((0, .18, 5.90), (1.10, .92, 1.0), "hair", 18, 11, bone="head")
    for i in range(7):
        a = (i - 3) / 3
        m.loft([(a * 1.0, .45 + .45 * (1 - a * a), 5.6), (a * 1.05, .62 + .45 * (1 - a * a), 5.0),
                (a * .98, .55 + .45 * (1 - a * a), 4.72 - .1 * (i % 2))], [.34, .27, .05], "hair", 8, bone="head")
    # crown: band, points with pearls, gems and a velvet cap
    m.ball((0, .02, 6.72), (.80, .78, .55), "cape", 14, 8, bone="head")
    m.lathe([(.93, 6.45), (1.02, 6.45), (1.04, 6.52), (1.0, 6.60), (1.03, 6.84), (1.06, 6.92), (1.0, 6.98), (.92, 6.95),
             (.90, 6.45)], "gold", 24, sy=.97, smooth=False, bone="head")
    for i in range(8):
        a = TAU * (i + .5) / 8
        mm = R(0, 0, math.degrees(a)) @ T(0, -.99, 6.92) @ R(-9)
        m.plate([(-.36, -.06), (.36, -.06), (.20, .30), (0, .86), (-.20, .30)], .14, "gold", mm, .04, bone="head")
        m.ball(mm @ V((0, 0, .92)), .13, "white" if i % 2 else "gem", 8, 6, bone="head")
        m.ball(R(0, 0, math.degrees(a)) @ V((0, -1.03, 6.72)), (.12, .09, .13), "gem" if i % 2 else "glow", 8, 5,
               bone="head")

    def arm(s):
        u, f = ("armL", "foreL") if s > 0 else ("armR", "foreR")
        sh, el, ha = V((s * 1.28, 0, 4.35)), V((s * 1.75, 0, 3.05)), V((s * 2.0, -.5, 1.85))

        def w(co):
            d = (co - el).dot((ha - sh).normalized())
            t = smooth01(-.28, .28, d)
            return {u: 1 - t, f: t}
        m.loft([sh, sh.lerp(el, .5), el, el.lerp(ha, .45)], [.47, .45, .40, .37], "cloth", 12, steps=3, bone=w)
        m.ball(sh + V((s * .12, 0, .10)), (.62, .60, .50), "gold", 14, 8, bone=u)
        m.ring(tuple(sh + V((s * .16, 0, -.10))), .56, .09, "gold", 16, 5, R(0, s * 14), bone=u)
        d = (ha - el).normalized()
        mm = T(*(el.lerp(ha, .62))) @ V((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
        m.lathe([(.36, -.42), (.43, -.42), (.47, -.30), (.38, .0), (.40, .32), (.46, .42), (.34, .42)], "gold", 14, mm,
                smooth=False, bone=f)
        m.ball(ha + d * .16, (.33, .33, .36), "leather", 12, 8, bone=f)
        m.ball(ha + d * .10 + V((-s * .24, -.10, 0)), (.13, .15, .20), "leather", 8, 6, bone=f)
    mir(arm)
    return m


def star(r, q, n=5):
    return [((r if i % 2 == 0 else q) * math.sin(math.pi * i / n), (r if i % 2 == 0 else q) * math.cos(math.pi * i / n))
            for i in range(2 * n)][::-1]


def bow(hi):
    """Recurve bow in the XZ plane: arrow leaves towards +Z, limbs spread along X, grip at the origin."""
    m = Model("bow", hi, 0.25)

    def w(co):
        t = smooth01(.35, 1.0, abs(co.x))
        b = "limbL" if co.x > 0 else "limbR"
        return {"grip": 1 - t, b: t}
    m.loft([(-.5, 0, .02), (0, 0, .10), (.5, 0, .02)], [.17, .19, .17], "leather", 9, steps=3, bone="grip")
    mir(lambda s: m.loft([(s * .42, 0, .04), (s * 1.0, 0, -.04), (s * 1.7, 0, -.38), (s * 2.2, 0, -.84), (s * 2.42, 0, -.90),
                          (s * 2.56, 0, -.72)], [.17, .17, .14, .11, .10, .07], "gold", 8, steps=3, flat=1.5, bone=w))
    mir(lambda s: m.ring((s * .52, 0, .02), .18, .06, "gem", 10, 5, R(0, 90), bone="grip"))
    mir(lambda s: m.ring((s * 1.35, 0, -.17), .16, .05, "white", 10, 5, R(0, 65 * s), bone=w))
    return m


def guard(hi):
    """Shield bearer that stands on the wall while a Wall Guard charge is left."""
    m = Model("guard", hi, 0.34)
    mir(lambda s: m.loft([(s * .42, 0, 1.3), (s * .45, 0, .5)], [.40, .34], "iron", 9, bone="root"))
    mir(lambda s: m.ball((s * .46, -.14, .24), (.36, .56, .28), "steel", 10, 6, sq=.8, bone="root"))
    m.lathe([(0, .9), (1.02, .95), (1.05, 1.2), (.86, 1.9), (.98, 2.6), (.92, 3.1), (.5, 3.4), (0, 3.45)], "cloth", 16, sy=.85,
            bone="body")
    m.lathe([(.90, 1.85), (1.02, 2.0), (1.10, 2.6), (1.0, 3.1), (.55, 3.42), (0, 3.45)], "steel", 16, sy=.86, bone="body")
    m.ring((0, 0, 1.8), .92, .12, "leather", 18, 5, sy=.86, bone="body")
    mir(lambda s: m.ball((s * 1.05, 0, 3.0), (.46, .48, .40), "steel", 12, 7, bone="body"))
    m.loft([(1.1, 0, 2.9), (1.35, -.25, 2.2), (1.15, -.85, 1.95)], [.30, .27, .24], "iron", 9, bone="body")
    m.ball((1.10, -.95, 1.95), .28, "leather", 9, 6, bone="body")
    m.loft([(1.10, -.95, .1), (1.10, -.95, 5.0)], .075, "wood", 6, bone="body")
    m.plate([(0, .95), (-.24, .25), (-.10, 0), (.10, 0), (.24, .25)], .12, "steel", T(1.10, -.95, 4.9), .04, bone="body")
    # helmet
    m.ball((0, 0, 4.05), (.82, .84, .88), "steel", 16, 10, bone="head")
    m.ring((0, 0, 3.62), .82, .10, "gold", 18, 5, bone="head")
    m.box((0, -.80, 4.08), (1.05, .20, .17), "black", .05, bone="head")
    m.box((0, -.86, 3.9), (.16, .16, .80), "gold", .05, bone="head")
    m.loft([(0, -.35, 4.95), (0, .30, 5.35), (0, .95, 5.05), (0, 1.15, 4.35)], [.12, .28, .28, .06], "cape", 9, steps=3, bone="head")
    # tower shield on the left arm
    m.loft([(-1.1, 0, 2.9), (-1.35, -.5, 2.3), (-.9, -1.0, 2.1)], [.30, .27, .24], "iron", 9, bone="shield")

    def sh(u, v):
        a = (u - .5) * 2
        z = .45 + v * 3.3
        w = 1.12 * (1 - .22 * max(0, .35 - v) / .35) * (1 - .10 * max(0, v - .85) / .15)
        return (-.55 + a * w, -1.55 + .42 * a * a, z)
    m.sheet(sh, 8, 8, .16, "cloth", bone="shield")
    edge = [V(sh(i / 8, 0)) for i in range(9)] + [V(sh(1, i / 8)) for i in range(1, 9)] \
        + [V(sh(1 - i / 8, 1)) for i in range(1, 9)] + [V(sh(0, 1 - i / 8)) for i in range(1, 9)]
    m.loft(edge, .11, "gold", 6, steps=1, cap=False, bone="shield")
    m.ball((-.55, -1.66, 2.1), (.36, .24, .36), "gold", 12, 7, bone="shield")
    m.plate(star(.78, .34), .10, "gold", T(-.55, -1.62, 2.1), .03, bone="shield")
    return m


# ----------------------------------------------------------------------------------------- horde

def slime(hi):
    m = Model("slime", hi, 0.5)
    w = zblend((-.75, "root"), (.1, "body"), (.9, "top"))
    dark = lambda co: .62 + .38 * smooth01(-.9, .3, co.z)
    m.lathe([(0, -.86), (.60, -.88), (.92, -.78), (1.03, -.52), (1.04, -.14), (.97, .24), (.80, .58), (.55, .84), (.28, .98),
             (.12, 1.07), (0, 1.13)], "slime", 22, T(0, 0, -.08), bone=w, shade=dark)
    for i in range(7):       # skirt of drips
        a = TAU * (i + .3) / 7
        m.ball((math.sin(a) * .80, -math.cos(a) * .80, -.80), (.28, .28, .16), "slimeDark", 10, 6, bone="root")
    mir(lambda s: eye(m, (s * .35, -.80, .16), .215, "body"))
    mir(lambda s: m.ball((s * .60, -.77, -.10), (.13, .05, .075), "imp", 8, 5, bone="body"))
    m.ball((0, -.96, -.20), (.19, .09, .13), "black", 10, 6, bone="body")
    m.ball((0, -1.0, -.26), (.11, .06, .06), "imp", 8, 5, bone="body")
    m.box((.07, -1.03, -.12), (.07, .05, .08), "white", .015, bone="body")
    for x, y, z, r in ((-.42, -.58, .58, .10), (.56, -.30, .52, .075), (-.66, -.50, .25, .06)):
        m.ball((x, y, z), r, "white", 8, 5, bone="body", shade=lambda co: .9)
    return m


def bat(hi):
    m = Model("bat", hi, 0.30)
    m.ball((0, 0, 0), (.66, .60, .74), "bat", 18, 12, bone="body")
    m.ball((0, -.42, -.18), (.40, .25, .42), "bone", 12, 8, bone="body")
    for i in range(6):
        a = (i - 2.5) * .30
        m.loft([(a, -.48, .24), (a * 1.05, -.60, .10)], [.11, .03], "bat", 6, bone="body")
    mir(lambda s: m.loft([(s * .28, .02, .55), (s * .42, -.04, .95), (s * .52, .02, 1.28)], [.24, .19, .02], "bat", 8, steps=3,
                         flat=.55, bone="body"))
    mir(lambda s: m.loft([(s * .30, -.12, .62), (s * .42, -.15, .92), (s * .48, -.10, 1.10)], [.12, .11, .01], "impDark", 6,
                         flat=.5, bone="body"))
    mir(lambda s: eye(m, (s * .24, -.53, .20), .145, "body", glow=True, lid=("bat", s * -16)))
    mir(lambda s: m.horn([(s * .10, -.66, -.10), (s * .11, -.70, -.22), (s * .11, -.66, -.32)], .05, "white", 6, bone="body"))
    mir(lambda s: m.loft([(s * .20, -.1, -.62), (s * .22, -.22, -.90)], [.09, .03], "impDark", 6, bone="body"))

    def side(s):
        a, b = ("wingL1", "wingL2") if s > 0 else ("wingR1", "wingR2")

        def w(co):
            x = abs(co.x)
            t, k = smooth01(.34, .60, x), smooth01(1.10, 1.45, x)
            return {"body": 1 - t, a: t * (1 - k), b: t * k}
        tips = [(.46, -.30), (1.02, -.50), (1.62, -.42), (2.25, .06)]

        def wing(u, v):
            x = .46 + u * 1.79
            top = .34 + .50 * math.sin(min(1, u / .48) * math.pi / 2) - 1.05 * max(0, u - .48) ** 1.15
            i = min(2, int(u * 3))
            k = u * 3 - i
            lo = tips[i][1] * (1 - k) + tips[i + 1][1] * k + .26 * math.sin(math.pi * k)
            return (s * x, .10 + .05 * math.sin(u * 5), top + (min(lo, top - .02) - top) * v)
        m.sheet(wing, 12, 4, .05, "batWing", bone=w)
        wrist = (s * 1.32, .08, .84)
        m.loft([(s * .42, .06, .30), (s * .88, .05, .68), wrist], [.10, .08, .07], "bat", 7, steps=3, bone=w)
        for x, z in tips[1:]:
            m.loft([wrist, (s * (1.32 + x) / 2 * 1.02, .05, (.84 + z) / 2 + .06), (s * x, .09, z)], [.065, .05, .02], "bat", 6,
                   steps=3, bone=w)
        m.horn([wrist, (s * 1.36, .02, 1.05)], .06, "bone", 5, bone=w)
    mir(side)
    return m


def imp(hi):
    m = Model("imp", hi, 0.30)
    m.lathe([(0, -.55), (.30, -.50), (.44, -.28), (.40, 0), (.26, .18), (0, .22)], "imp", 14, T(0, 0, -.15), sy=.85, bone="body")
    m.ball((0, -.02, .32), (.68, .60, .58), "imp", 18, 12, bone="head")
    mir(lambda s: m.loft([(s * .55, 0, .36), (s * .92, .05, .52), (s * 1.18, .08, .70)], [.17, .13, .01], "impDark", 7, flat=.5,
                         bone="head"))
    mir(lambda s: eye(m, (s * .25, -.53, .36), .150, "head", glow=True, lid=("impDark", s * -20)))
    m.loft([(-.26, -.52, .06), (0, -.60, .00), (.26, -.52, .06)], [.03, .07, .03], "black", 6, bone="head")
    for x in (-.13, 0, .13):
        m.horn([(x, -.62, .04), (x, -.64, -.05)], .035, "white", 5, bone="head")
    mir(lambda s: m.horn([(s * .34, -.18, .74), (s * .52, -.22, 1.02), (s * .46, -.30, 1.30)], .13, "bone", 7, bone="head"))
    # flame hair
    for i, (x, y, h, r, d) in enumerate([(0, .05, 1.72, .30, .10), (-.22, .10, 1.45, .22, -.16), (.23, .08, 1.50, .22, .20),
                                         (-.05, .30, 1.38, .24, -.05), (.10, .42, 1.12, .20, .1)]):
        m.loft([(x, y, .70), (x + d * .5, y + .05, .70 + (h - .7) * .5), (x + d, y + .12, h)], [r, r * .72, .01], "ember", 8,
               steps=3, bone="flame")
    mir(lambda s: m.loft([(s * .36, 0, -.10), (s * .62, -.08, -.32), (s * .66, -.30, -.50)], [.12, .10, .09], "imp", 7, steps=2,
                         bone="armL" if s > 0 else "armR"))
    mir(lambda s: m.ball((s * .67, -.36, -.54), .14, "impDark", 8, 6, bone="armL" if s > 0 else "armR"))
    mir(lambda s: m.loft([(s * .20, 0, -.55), (s * .24, -.02, -.82), (s * .24, 0, -1.0)], [.16, .12, .10], "imp", 7,
                         bone="legL" if s > 0 else "legR"))
    mir(lambda s: m.ball((s * .24, -.10, -1.04), (.15, .25, .10), "impDark", 8, 5, bone="legL" if s > 0 else "legR"))
    m.loft([(0, .25, -.45), (0, .70, -.55), (.08, .95, -.25), (.10, .92, .05)], [.10, .08, .06, .04], "imp", 6, steps=3, bone="body")
    m.ball((.10, .92, .14), (.13, .13, .20), "ember", 8, 6, bone="body")
    for i in range(6):      # ember cracks on belly and brow
        a = -1.0 + i * .4
        m.ball((math.sin(a) * .40, -math.cos(a) * .36, -.30 + .12 * (i % 2)), (.055, .045, .09), "ember", 6, 4, bone="body")
    return m


def brute(hi):
    m = Model("brute", hi, 0.42)
    m.rock((0, .05, .08), (.80, .66, .82), "brute", 3, 3, .25, .85, bone="body")
    m.rock((0, .30, .52), (.62, .48, .44), "bruteDark", 8, 2, .3, .9, bone="body")
    m.rock((0, -.34, .38), (.50, .42, .40), "brute", 5, 3, .18, .8, bone="head")
    m.box((0, -.72, .55), (.78, .22, .20), "bruteDark", .07, R(8), bone="head")
    m.box((0, -.64, .14), (.60, .26, .22), "bruteDark", .07, bone="jaw")
    for x in (-.18, 0, .18):
        m.box((x, -.76, .25), (.11, .08, .12), "bone", .03, bone="jaw")
    mir(lambda s: eye(m, (s * .21, -.72, .40), .115, "head", glow=True))
    mir(lambda s: m.loft([(s * .05, -.60, -.05), (s * .22, -.64, -.22), (s * .10, -.62, -.42)], [.035, .05, .02], "glow", 5,
                         bone="body"))
    mir(lambda s: m.rock((s * .72, .05, .52), (.36, .38, .34), "bruteDark", 11 + s, 2, .25, .8,
                         bone="armL" if s > 0 else "armR"))
    mir(lambda s: m.rock((s * .94, -.08, .10), (.24, .26, .34), "brute", 14 + s, 2, .2, .8, bone="armL" if s > 0 else "armR"))
    mir(lambda s: m.rock((s * 1.02, -.24, -.38), (.38, .40, .36), "bruteDark", 17 + s, 3, .22, .85,
                         bone="armL" if s > 0 else "armR"))
    for s in (-1, 1):
        for k in range(3):
            m.ball((s * 1.02 + (k - 1) * .20, -.58, -.44), (.10, .10, .13), "brute", 8, 5, sq=.7,
                   bone="armL" if s > 0 else "armR")
    mir(lambda s: m.rock((s * .36, 0, -.72), (.30, .32, .30), "bruteDark", 21 + s, 2, .2, .8, bone="legL" if s > 0 else "legR"))
    for x, y, z, r in ((-.34, .16, .92, .22), (.10, .30, 1.0, .26), (.74, .05, .84, .17), (-.76, .08, .84, .16)):
        m.ball((x, y, z), (r, r, r * .42), "leafA", 10, 6, bone="body" if abs(x) < .5 else ("armL" if x > 0 else "armR"))
    m.loft([(.16, .28, 1.02), (.20, .24, 1.22)], [.03, .02], "leafB", 5, bone="body")
    m.plate([(0, 0), (.13, .08), (.10, .22), (-.03, .16)], .03, "leafA", T(.20, .24, 1.18), .01, bone="body")
    return m


def warlord(hi):
    m = Model("warlord", hi, 0.24)
    belly = zblend((-.5, "hips"), (.15, "chest"))
    m.lathe([(0, -.66), (.42, -.64), (.66, -.44), (.74, -.10), (.70, .25), (.62, .50), (.36, .66), (0, .70)], "ogre", 22, sy=.84,
            bone=belly)
    m.ball((0, -.36, -.16), (.50, .36, .42), "ogre", 16, 10, bone=belly)
    m.ball((0, -.72, -.22), (.05, .03, .06), "ogreDark", 7, 5, bone=belly)
    mir(lambda s: m.ball((s * .27, -.44, .30), (.30, .18, .20), "ogre", 12, 8, bone="chest"))
    # head low between the shoulders, heavy brow, tusks
    m.ball((0, -.34, .68), (.38, .36, .36), "ogre", 18, 12, bone="head")
    m.ball((0, -.52, .50), (.33, .27, .20), "ogre", 14, 9, bone="jaw")
    m.loft([(-.20, -.74, .57), (0, -.80, .55), (.20, -.74, .57)], [.03, .05, .03], "black", 6, bone="head")
    mir(lambda s: m.horn([(s * .16, -.74, .50), (s * .20, -.84, .62), (s * .17, -.84, .78)], .065, "bone", 7, bone="jaw"))
    m.ball((0, -.72, .69), (.10, .11, .085), "ogreDark", 9, 6, bone="head")
    mir(lambda s: eye(m, (s * .145, -.645, .79), .062, "head", glow=True))
    m.loft([(-.27, -.58, .86), (0, -.70, .84), (.27, -.58, .86)], [.05, .085, .05], "ogreDark", 8, steps=3, bone="head")
    mir(lambda s: m.loft([(s * .34, -.28, .70), (s * .54, -.22, .78), (s * .66, -.16, .74)], [.10, .08, .01], "ogre", 7, flat=.5,
                         bone="head"))
    mir(lambda s: m.ring((s * .56, -.24, .68), .055, .016, "gold", 10, 5, R(90), bone="head"))

    def arm(s):
        u, f = ("armL", "foreL") if s > 0 else ("armR", "foreR")
        sh, el, ha = V((s * .68, 0, .40)), V((s * .98, -.04, -.02)), V((s * 1.02, -.28, -.42))

        def w(co):
            t = smooth01(-.12, .12, (co - el).dot((ha - sh).normalized()))
            return {u: 1 - t, f: t}
        m.loft([sh, sh.lerp(el, .5), el, el.lerp(ha, .5), ha], [.24, .25, .19, .22, .16], "ogre", 12, steps=2, bone=w)
        d = (ha - el).normalized()
        mm = T(*el.lerp(ha, .62)) @ V((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
        m.lathe([(.18, -.16), (.23, -.16), (.25, -.10), (.22, 0), (.25, .10), (.23, .16), (.17, .16)], "iron", 14, mm, smooth=False,
                bone=f)
        for k in range(4):
            a = TAU * k / 4 + .4
            m.horn([mm @ V((math.cos(a) * .22, math.sin(a) * .22, 0)), mm @ V((math.cos(a) * .36, math.sin(a) * .36, 0))], .05,
                   "steel", 6, steps=1, bone=f)
        m.ball(ha + d * .10, (.20, .20, .19), "ogre", 12, 8, bone=f)
        for k in range(3):
            m.ball(ha + d * .16 + V(((k - 1) * .11, -.15, -.02)), (.065, .075, .09), "ogreDark", 7, 5, bone=f)
        # spiked pauldron
        m.ball((s * .74, 0, .52), (.34, .34, .25), "iron", 16, 9, bone=u)
        m.ring((s * .75, 0, .46), .33, .035, "gold", 18, 5, R(0, s * 18), bone=u)
        for k, (dx, dy) in enumerate(((.0, 0), (.20, -.16), (.20, .16))):
            p = V((s * (.76 + dx), dy, .74 - dx * .55))
            m.horn([p, p + V((s * (.05 + dx * .6), dy * .5, .22))], .075, "bone", 7, steps=2, bone=u)
    mir(arm)
    mir(lambda s: m.loft([(s * .34, 0, -.52), (s * .40, -.06, -.74), (s * .40, 0, -.92)], [.24, .20, .16], "ogreDark", 10,
                         bone="legL" if s > 0 else "legR"))
    mir(lambda s: m.ball((s * .41, -.12, -.93), (.20, .30, .11), "leather", 11, 7, sq=.8, bone="legL" if s > 0 else "legR"))
    # kilt, belt, skull buckle, chest strap, back cape
    m.lathe([(.60, -.30), (.70, -.36), (.74, -.60), (.66, -.72), (.50, -.60), (.56, -.34)], "leather", 20, sy=.86, bone="hips",
            smooth=False)
    m.ring((0, 0, -.34), .73, .075, "iron", 24, 6, sy=.90, bone="hips")
    m.ball((0, -.72, -.36), (.16, .11, .15), "bone", 12, 8, bone="hips")
    mir(lambda s: m.ball((s * .06, -.815, -.35), (.04, .03, .045), "black", 7, 5, bone="hips"))
    m.box((0, -.78, -.49), (.15, .09, .07), "bone", .02, bone="hips")
    m.sheet(lambda u, v: ((u - .5) * .44, -.66 - .07 * math.sin(v * 3), -.46 - v * .44 + .05 * math.cos(u * 12) * v), 5, 4, .035,
            "cape", bone="hips")
    m.loft([(-.52, -.32, .52), (-.16, -.66, .20), (.30, -.68, -.10), (.62, -.34, -.28)], .055, "leather", 7, steps=3, flat=.6,
           bone=belly)
    m.sheet(lambda u, v: ((u - .5) * (1.15 + .45 * v), .50 + .34 * v + .05 * math.sin(u * 18) * v - .25 * (2 * u - 1) ** 2,
                          .56 - v * 1.28 + .06 * math.cos(u * 25) * v), 10, 6, .04, "cape",
            bone=zblend((-.4, "hips"), (.4, "chest")))
    for i in range(7):
        a = (i - 3) / 3
        m.ball((a * .56, .26 - .22 * a * a, .58), (.15, .15, .13), "hair", 8, 6, bone="chest")
    return m


def gear(kind):
    """Headgear that tells the four warlords apart."""
    def make(hi):
        m = Model(f"gear{kind}", hi, 0.16)
        if kind == 0:       # Ogre Warlord: a stolen crown
            m.lathe([(.27, .98), (.31, .98), (.32, 1.03), (.31, 1.12), (.33, 1.15), (.28, 1.16), (.26, 1.1)], "gold", 18,
                    T(0, -.32, 0), smooth=False, bone="head")
            for i in range(6):
                a = 60 * i + 30
                mm = T(0, -.32, 0) @ R(0, 0, a) @ T(0, -.305, 1.14) @ R(-10)
                m.plate([(-.14, -.03), (.14, -.03), (.06, .12), (0, .30), (-.06, .12)], .05, "gold", mm, .015, bone="head")
                m.ball(mm @ V((0, -.02, .04)), .035, "gem", 7, 5, bone="head")
        elif kind == 1:     # Iron Tusker: riveted helm with boar tusks
            m.ball((0, -.32, .84), (.43, .41, .36), "iron", 16, 10, bone="head")
            m.box((0, -.72, .86), (.12, .08, .40), "iron", .03, bone="head")
            m.ring((0, -.32, .84), .43, .045, "steel", 20, 6, sy=.95, bone="head")
            m.loft([(0, -.70, .98), (0, -.40, 1.24), (0, 0, 1.16)], [.05, .07, .05], "steel", 7, steps=3, bone="head")
            mir(lambda s: m.horn([(s * .38, -.34, .92), (s * .66, -.44, .96), (s * .78, -.62, 1.16), (s * .68, -.74, 1.36)], .115,
                                 "bone", 8, bone="head"))
            for i in range(8):
                a = TAU * i / 8
                m.ball((math.sin(a) * .45, -.32 - math.cos(a) * .43, .85), .032, "gold", 6, 4, bone="head")
        elif kind == 2:     # The Grave Marshal: horned skull worn as a mask hood
            m.ball((0, -.28, .86), (.43, .42, .40), "cape", 16, 10, bone="head")
            m.ball((0, -.50, 1.02), (.27, .24, .22), "bone", 14, 9, bone="head")
            m.ball((0, -.70, .95), (.15, .14, .10), "bone", 10, 7, bone="head")
            mir(lambda s: m.ball((s * .115, -.715, 1.04), (.065, .045, .075), "black", 8, 6, bone="head"))
            mir(lambda s: m.ball((s * .115, -.735, 1.04), .028, "glow", 6, 5, bone="head"))
            mir(lambda s: m.horn([(s * .20, -.46, 1.16), (s * .44, -.38, 1.34), (s * .46, -.34, 1.62), (s * .34, -.34, 1.78)], .09,
                                 "bone", 8, bone="head"))
        else:               # Ash-Horned Tyrant: ram horns and a burning mane
            mir(lambda s: m.horn([(s * .24, -.40, .98), (s * .50, -.20, 1.22), (s * .78, -.14, 1.06), (s * .80, -.34, .78),
                                  (s * .64, -.52, .74)], .145, "iron", 9, bone="head"))
            for i, (x, y, h) in enumerate(((0, -.28, 1.52), (-.14, -.18, 1.38), (.15, -.18, 1.42), (0, 0, 1.30), (-.1, .16, 1.12),
                                           (.1, .18, 1.14))):
                m.loft([(x, y, .92), (x * 1.3, y + .05, (h + .92) / 2), (x * 1.1, y + .14, h)], [.13, .10, .01], "ember", 7, steps=3,
                       bone="head")
        return m
    return make


# ------------------------------------------------------------------------------------ rigs, clips

def build_king():
    r = rig("king", KING_BONES)
    low = finish(king, r, (0, 0, .5, .5), .07, floor=0)
    b = rig("bowrig", [("grip", (0, 0, 0), None), ("limbL", (.45, 0, 0), "grip"), ("limbR", (-.45, 0, 0), "grip")])
    bo = finish(bow, b, None)
    st = Model("string")
    st.loft([(0, 0, 0), (0, 0, 1)], .035, "white", 5, cap=False, steps=1)
    string = st.build(ao=False)

    def cape(t, a=1.0, lift=0.0):
        return {"cape1": {"r": (-2 * a * sin(t) - lift, 0, 1.5 * a * sin(t, .1))},
                "cape2": {"r": (-4 * a * sin(t, -.15) - lift, 0, 2 * a * sin(t, -.05))},
                "cape3": {"r": (-6 * a * sin(t, -.30) - lift, 0, 2.5 * a * sin(t, -.2))}}
    clip(r, "idle", 2.6, lambda t: {"chest": {"r": (1.2 * sin(t), 0, 0), "p": (0, .05 * sin(t), 0)},
                                    "head": {"r": (-1.5 * sin(t, -.1), 3 * sin(t, .3), 0)}, **cape(t)})
    clip(r, "shoot", .42, lambda t: {"chest": {"r": (-9 * math.sin(math.pi * t) * (1 - t), 0, 0),
                                               "p": (0, -.14 * math.sin(math.pi * t) * (1 - t), 0)},
                                     "head": {"r": (6 * math.sin(math.pi * t) * (1 - t), 0, 0)}, **cape(t, 1, 26 * math.sin(math.pi * t) * (1 - t))})
    clip(r, "hurt", .55, lambda t: {"hips": {"p": (.16 * math.sin(t * 26) * (1 - t), -.22 * math.sin(math.pi * t), 0)},
                                    "chest": {"r": (20 * math.sin(math.pi * t), 0, 7 * math.sin(t * 20) * (1 - t))},
                                    "head": {"r": (12 * math.sin(math.pi * t), 0, 0)}, **cape(t, 2, 14 * math.sin(math.pi * t))})
    clip(r, "fall", 1.3, lambda t: {"root": {"p": (0, -.15 * smooth01(0, 1, t), 0)},
                                    "hips": {"p": (0, -.75 * smooth01(.1, .8, t), 0)},
                                    "chest": {"r": (34 * smooth01(.1, .8, t), 0, 5 * smooth01(.1, .8, t))},
                                    "head": {"r": (30 * smooth01(.3, 1, t), 0, 0)},
                                    "legL": {"r": (0, 0, 8 * smooth01(0, .7, t))}, "legR": {"r": (0, 0, -8 * smooth01(0, .7, t))},
                                    **cape(t, 1 - t)})
    export("king.glb", [r, low], True)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)
    export("bow.glb", [b, bo, string], False, skins=True)


def build_guard():
    r = rig("guard", [("root", (0, 0, 0), None), ("body", (0, 0, 1.3), "root"), ("head", (0, 0, 3.4), "body"),
                      ("shield", (-1.0, 0, 2.9), "body")])
    low = finish(guard, r, (.75, .5, .25, .25), .06, floor=0)
    clip(r, "idle", 2.2, lambda t: {"body": {"p": (0, .04 * sin(t), 0), "r": (1.2 * sin(t), 0, 0)},
                                    "head": {"r": (0, 9 * sin(t, .2), 0)}})
    clip(r, "block", .6, lambda t: {"body": {"r": (14 * math.sin(math.pi * t), 0, 0), "p": (0, -.25 * math.sin(math.pi * t), 0)},
                                    "shield": {"p": (.35 * math.sin(math.pi * t), .7 * math.sin(math.pi * t), .5 * math.sin(math.pi * t)),
                                               "r": (-24 * math.sin(math.pi * t), 0, 0)}})
    export("guard.glb", [r, low], True)


def build_slime():
    r = rig("slime", [("root", (0, 0, -.94), None), ("body", (0, 0, -.5), "root"), ("top", (0, 0, .5), "body")])
    low = finish(slime, r, None, ao_min=.5)

    def hop(t):
        q = sin(t)
        air = max(0, sin(t, -.08))
        return {"root": {"s": (1 - .10 * q, 1 + .12 * q, 1 - .10 * q), "p": (0, .16 * air, 0)},
                "body": {"s": (1 + .05 * sin(t, -.15), 1 - .05 * sin(t, -.15), 1 + .05 * sin(t, -.15))},
                "top": {"r": (10 * sin(t, -.2), 0, 8 * sin(t, -.3)), "s": (1, 1 + .14 * sin(t, -.25), 1)}}
    clip(r, "move", 1.0, hop)
    export("slime.glb", [r, low], True)


def build_bat():
    r = rig("bat", [("body", (0, 0, 0), None), ("wingL1", (.46, .05, .22), "body"), ("wingL2", (1.28, .05, .5), "wingL1"),
                    ("wingR1", (-.46, .05, .22), "body"), ("wingR2", (-1.28, .05, .5), "wingR1")])
    low = finish(bat, r, (.5, .5, .25, .25), .05, ao_min=.45)

    def flap(t):
        a, b = 34 * sin(t) + 4, 26 * sin(t, -.16)
        return {"body": {"p": (0, -.10 * sin(t, -.05), 0), "r": (6 + 4 * sin(t), 0, 0)},
                "wingL1": {"r": (0, 0, a)}, "wingL2": {"r": (0, 0, b)},
                "wingR1": {"r": (0, 0, -a)}, "wingR2": {"r": (0, 0, -b)}}
    clip(r, "move", .58, flap, step=1)
    export("bat.glb", [r, low], True)


def build_imp():
    r = rig("imp", [("root", (0, 0, -1), None), ("body", (0, 0, -.4), "root"), ("head", (0, 0, .0), "body"),
                    ("flame", (0, .05, .7), "head"), ("armL", (.36, 0, -.1), "body"), ("armR", (-.36, 0, -.1), "body"),
                    ("legL", (.2, 0, -.55), "root"), ("legR", (-.2, 0, -.55), "root")])
    low = finish(imp, r, (.25, .5, .25, .25), .05, ao_min=.4)

    def run(t):
        return {"body": {"p": (0, .10 * abs(sin(t)), 0), "r": (10, 8 * sin(t), 0)},
                "head": {"r": (-6, -8 * sin(t), 6 * sin(t, .1))},
                "flame": {"s": (1 + .08 * sin(t, 0, 2), 1 + .22 * sin(t, .2, 2), 1 + .08 * sin(t, 0, 2)), "r": (-8, 0, 9 * sin(t, .15))},
                "armL": {"r": (55 * sin(t), 0, 10)}, "armR": {"r": (-55 * sin(t), 0, -10)},
                "legL": {"r": (-48 * sin(t), 0, 0), "p": (0, .14 * max(0, sin(t, .2)), 0)},
                "legR": {"r": (48 * sin(t), 0, 0), "p": (0, .14 * max(0, -sin(t, .2)), 0)}}
    clip(r, "move", .5, run, step=1)
    export("imp.glb", [r, low], True)


def build_brute():
    r = rig("brute", [("root", (0, 0, -1), None), ("body", (0, 0, -.45), "root"), ("head", (0, -.2, .3), "body"),
                      ("jaw", (0, -.5, .2), "head"), ("armL", (.72, .05, .55), "body"), ("armR", (-.72, .05, .55), "body"),
                      ("legL", (.36, 0, -.5), "root"), ("legR", (-.36, 0, -.5), "root")])
    low = finish(brute, r, (0, .5, .25, .25), .06, ao_min=.3)

    def stomp(t):
        return {"body": {"r": (4, 7 * sin(t), 7 * sin(t)), "p": (.05 * sin(t), .05 * abs(sin(t, .25)), 0)},
                "head": {"r": (0, -6 * sin(t), -5 * sin(t))}, "jaw": {"r": (6 + 6 * sin(t, 0, 2), 0, 0)},
                "armL": {"r": (26 * sin(t), 0, 4)}, "armR": {"r": (-26 * sin(t), 0, -4)},
                "legL": {"r": (-24 * sin(t), 0, 0), "p": (0, .18 * max(0, sin(t, .2)), 0)},
                "legR": {"r": (24 * sin(t), 0, 0), "p": (0, .18 * max(0, -sin(t, .2)), 0)}}
    clip(r, "move", 1.3, stomp)
    export("brute.glb", [r, low], True)


def build_warlord():
    r = rig("warlord", [("root", (0, 0, -1), None), ("hips", (0, 0, -.5), "root"), ("chest", (0, 0, .05), "hips"),
                        ("head", (0, -.25, .55), "chest"), ("jaw", (0, -.3, .5), "head"),
                        ("armL", (.68, 0, .42), "chest"), ("foreL", (.98, -.04, -.02), "armL"),
                        ("armR", (-.68, 0, .42), "chest"), ("foreR", (-.98, -.04, -.02), "armR"),
                        ("legL", (.34, 0, -.52), "root"), ("legR", (-.34, 0, -.52), "root")])
    objs = [r, finish(warlord, r, (.5, 0, .5, .5), .035, ao_min=.35)]
    for k in range(4):
        objs.append(finish(gear(k), r, (k * .25, .75, .245, .245), .025, ao_min=.4))

    def walk(t):
        return {"hips": {"p": (.05 * sin(t), .05 * abs(sin(t, .25)), 0), "r": (3, 6 * sin(t), 5 * sin(t))},
                "chest": {"r": (3, -9 * sin(t), -6 * sin(t))}, "head": {"r": (0, 5 * sin(t), 2 * sin(t))},
                "jaw": {"r": (4 + 4 * sin(t), 0, 0)},
                "armL": {"r": (22 * sin(t), 0, 6)}, "foreL": {"r": (-16 - 10 * sin(t), 0, 0)},
                "armR": {"r": (-22 * sin(t), 0, -6)}, "foreR": {"r": (-16 + 10 * sin(t), 0, 0)},
                "legL": {"r": (-26 * sin(t), 0, 0), "p": (0, .14 * max(0, sin(t, .2)), 0)},
                "legR": {"r": (26 * sin(t), 0, 0), "p": (0, .14 * max(0, -sin(t, .2)), 0)}}
    clip(r, "move", 1.5, walk)

    def throw(t):        # arms wind up over the head and come down as the boulder leaves at t = 0.35
        up = smooth01(0, .28, t) * (1 - smooth01(.34, .55, t))
        down = smooth01(.34, .50, t) * (1 - smooth01(.6, 1, t))
        a = -165 * up - 55 * down
        return {"chest": {"r": (-20 * up + 24 * down, 0, 0)}, "hips": {"p": (0, -.08 * down, 0)},
                "head": {"r": (-8 * up + 8 * down, 0, 0)}, "jaw": {"r": (30 * (up + down), 0, 0)},
                "armL": {"r": (a, 0, 14 * up)}, "armR": {"r": (a, 0, -14 * up)},
                "foreL": {"r": (-20 * down, 0, 0)}, "foreR": {"r": (-20 * down, 0, 0)}}
    clip(r, "throw", 1.0, throw)

    def roar(t):
        k = smooth01(0, .2, t) * (1 - smooth01(.8, 1, t))
        sh = math.sin(t * 60) * k
        return {"chest": {"r": (-16 * k, 2 * sh, 0)}, "head": {"r": (-18 * k, 3 * sh, 0)}, "jaw": {"r": (38 * k, 0, 0)},
                "armL": {"r": (-20 * k, 0, 62 * k)}, "armR": {"r": (-20 * k, 0, -62 * k)},
                "foreL": {"r": (-50 * k, 0, 20 * k)}, "foreR": {"r": (-50 * k, 0, -20 * k)}}
    clip(r, "roar", 1.5, roar)
    export("warlord.glb", objs, True)


NORMALS = None


def finish(maker, r, rect, reach=0.05, **kw):
    low = maker(False).build(rig=r, **kw)
    unwrap(low, rect or (.9990, .9990, .0006, .0006), 0.004 if rect else 0.0)
    if rect and NORMALS:
        low.modifiers[-1].show_viewport = low.modifiers[-1].show_render = False
        low.parent = None
        high = maker(True).build()
        bake_normal(low, high, NORMALS, reach)
        low.parent = r
        low.modifiers[-1].show_viewport = low.modifiers[-1].show_render = True
    print("KS", low.name, "verts", len(low.data.vertices), "tris", sum(len(p.vertices) - 2 for p in low.data.polygons))
    return low


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 2:]
    names = [a for a in args if not a.startswith("-")] or ["king", "guard", "slime", "bat", "imp", "brute", "warlord"]
    img = None
    for i, n in enumerate(names):
        # one file per character: a fresh scene each time, the baked atlas carried over on disk
        reset()
        if "--nobake" not in args:
            tmp = os.path.join(tempfile.gettempdir(), "king-shot-atlas.png")
            if img:
                NORMALS = bpy.data.images.load(tmp, check_existing=False)
                NORMALS.colorspace_settings.name = "Non-Color"
            else:
                NORMALS = new_image("normals", 2048, (.5, .5, 1))
            img = True
        globals()["build_" + n]()
        if NORMALS:
            NORMALS.filepath_raw = tmp
            NORMALS.file_format = "PNG"
            NORMALS.save()
    if NORMALS and len(names) == 7:
        heal_normals(NORMALS)
        save_webp(NORMALS, os.path.join(out_dir(), "..", "textures", "characters_normal.webp"), 78)
