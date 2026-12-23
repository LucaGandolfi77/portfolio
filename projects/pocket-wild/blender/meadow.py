"""Creatures 2-12: meadow, paper wood and water garden."""
import math
import random
from kit import *  # noqa: F403
from gaits import *  # noqa: F403
from rigs import *  # noqa: F403

MEADOW = {}


def creature(fn):
    MEADOW[fn.__name__] = fn
    return fn


def lids(m, bone, c, r, gap, col, yaw):
    for sx in (-1, 1):
        m.egg(bone, (sx * gap, c[1] + r * .55, c[2] - r * .1), (r * 1.2, r * .75, r * .7), col, r3=(0, sx * yaw, sx * -8), ink=0, seg=9, rings=6)


@creature
def galliseme():
    """A hen whose tail is a leaf rake. Her feet are little cultivators."""
    m = Model('galliseme', ink=.013)
    m.voxel, m.tris = .032, 640
    biped_bones(m, (0, .3, 0), (0, .54, .14), .1, .26, (.17, .46, .03), (0, .48, -.24))
    ochre, pale, red, green = '#e8ad3f', '#fbe3a6', '#dd4b40', '#3f8f6c'
    m.ball((0, .4, 0), (.2, .19, .245), ochre, 'body')
    m.ball((0, .43, -.16), (.13, .13, .14), ochre, 'body')
    m.caps((0, .48, .13), (0, .66, .19), .125, .095, ochre, 'head')
    m.ball((0, .71, .2), (.115, .115, .12), ochre, 'head')
    pl = rgb(pale)
    m.painter = lambda p, n, c: mix(c, pl, .9) if (p.z > .06 and p.y < .5 and n.z > .15) else c
    # kerchief full of seeds
    m.lathe('head', (0, .555, .155), [(.15, -.03), (.158, 0), (.13, .035)], '#4d8fd1', r3=(16, 0, 0), sides=14, cap=False, ink=.01,
            paint=lambda p, n, c: rgb('#fff6e0') if int(math.atan2(p.x, p.z - .15) * 5 + 50) % 2 else c)
    m.egg('body', (0, .45, .265), (.075, .085, .055), '#4d8fd1', seg=9, rings=7, ink=.01)
    m.egg('body', (0, .505, .275), (.03, .02, .02), '#f3cc5a', seg=7, rings=5, ink=.006)
    for i, (z, y, r) in enumerate(((.25, .815, .042), (.19, .845, .05), (.125, .82, .042))):
        m.egg('head', (0, y, z), (.022, r, r * .9), red, seg=8, rings=6, ink=.01)
    m.lathe('head', (0, .705, .3), [(.042, 0), (.03, .05), (.001, .1)], '#f0863a', r3=(96, 0, 0), sides=7, ink=.01)
    for sx in (-1, 1):
        m.egg('head', (sx * .022, .635, .315), (.02, .036, .018), red, seg=7, rings=5, ink=.007)
        L = 'L' if sx > 0 else 'R'
        for j, (dy, dz, r) in enumerate(((0, 0, .1), (-.035, -.075, .085), (-.05, -.15, .06))):
            m.egg('arm' + L, (sx * (.195 - j * .008), .42 + dy, .03 + dz), (.03, r * .8, r), '#cf8f2b' if j % 2 else '#dc9c34', r3=(18, sx * 6, sx * 10), seg=9, rings=6, ink=.01)
        m.tube('leg' + L, [(sx * .1, .27, 0), (sx * .1, .13, -.01), (sx * .1, .05, .01)], [.045, .02, .02], '#f0863a', sides=7)
        for a in (-32, 0, 32):
            t = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a))))
            b = Vector((sx * .1, .05, .01))
            m.tube('leg' + L, [b, b + t * .06 + Vector((0, .012, 0)), b + t * .115 + Vector((0, -.045, 0))], [.017, .014, .007], '#6b7387', sides=5, ink=.007)
    m.eyes('eyes', (0, .735, .275), .026, .068, yaw=42, blush=('head', .078, .69, .272, .02))
    # the rake: ferrule, fan of tines with hooked tips, one cross brace
    base = Vector((0, .5, -.25))
    m.tube('tail', [(0, .46, -.18), base], [.045, .032], '#c98a4b', sides=8)
    m.tube('tail', [base, base + Vector((0, .05, -.035))], [.036, .03], '#6b7387', sides=8)
    prev = None
    for i in range(9):
        a = math.radians(-60 + 15 * i)
        d = Vector((math.sin(a) * .85, math.cos(a) * .92, -.42)).normalized()
        tip = base + d * .44
        m.tube('tail', [base + d * .04, base + d * .25, tip, tip + Vector((0, .01, .055))], [.012, .015, .015, .008], green, sides=5, ink=.008)
        q = base + d * .27
        if prev:
            m.tube('tail', [prev, q], .011, '#6b7387', sides=5, ink=.006)
        prev = q
    g = Biped(m, stride=32, bob=.025, low=.2, sway=9, arm=6)
    peck = lambda t, k, o=0: {'head': dict(p=(0, 0, .035 * sn(t, k, o)))}
    g.all(walk=.55, run=.36, extra=lambda t, n: peck(t, 2) if n in ('walk', 'run', 'carry') else {})

    def sow(t):  # scratch left, scratch right, look, drop a seed
        s1, s2 = up(t, 4) * (t < .5), up(t, 4) * (t >= .5)
        return add({'body': dict(r=(10 - 16 * (s1 + s2), 0, 5 * (s1 - s2))), 'legL': dict(r=(46 * s1 - 20 * s1 * (t % .25 < .1), 0, 0)), 'legR': dict(r=(46 * s2 - 20 * s2 * (t % .25 < .1), 0, 0)), 'head': dict(r=(key(t, (0, 40), (.1, 8), (.42, 8), (.5, 50), (.6, 8), (.92, 8), (1, 40)), 12 * sn(t, 2), 0)), 'tail': dict(r=(10 * sn(t, 4), 0, 6 * sn(t, 2)))})
    m.clip('sow', 1.5, sow)
    m.clip('work', 1.5, sow)
    m.clip('eat', 1.2, lambda t: {'body': dict(r=(24, 0, 0)), 'head': dict(r=(48 + 26 * sn(t, 4), 0, 0)), 'tail': dict(r=(10 * sn(t, 2), 0, 0))})
    m.clip('attack', .6, lambda t: add({'body': dict(p=(0, .12 * up(t, .5), .25 * key(t, (0, 0), (.3, -.5), (.55, 1), (1, 0))), r=(key(t, (0, 0), (.3, -26), (.55, 34), (1, 0)), 0, 0)), 'head': dict(r=(key(t, (0, 0), (.3, -20), (.55, 40), (1, 0)), 0, 0)), 'tail': dict(r=(-30 * up(t, .5), 0, 0))}, g.arms(0, 0, 70 * up(t, 1.5))), False)
    return m


@creature
def innaffante():
    """A baby elephant that is an enamel watering can: spout trunk, handle over the back."""
    m = Model('innaffante', ink=.018)
    m.voxel, m.tris = .045, 950
    quad_bones(m, .42, .24, -.28, .24, (0, .8, .34), (0, .86, .42), (0, .72, -.52), body=(0, .55, 0))
    m.bone('trunk', (0, .82, .72), 'head')
    m.bone('rose', (0, .74, 1.02), 'trunk')
    m.bone('earL', (.25, .96, .42), 'head')
    m.bone('earR', (-.25, .96, .42), 'head')
    blue, cream, yellow, dark = '#63b2dd', '#fdf6e6', '#f2bf45', '#3a4668'
    m.ball((0, .66, -.08), (.35, .32, .42), blue, 'body')
    m.ball((0, .56, -.1), (.36, .24, .42), blue, 'body')
    m.ball((0, .93, .48), (.27, .27, .26), blue, 'head')
    m.caps((0, .8, .3), (0, .9, .44), .22, .2, blue, 'neck')
    legs(m, .46, .24, -.3, .22, .125, blue, cream)
    chips = [(.33, .72, .1, .05), (-.34, .6, -.22, .06), (.3, .45, -.3, .045), (.12, 1.17, .42, .04), (-.24, .8, -.38, .04)]
    dk = rgb(dark)

    def paint(p, n, c):
        for x, y, z, r in chips:
            if (p - Vector((x, y, z))).length < r:
                return dk
        return c
    m.painter = paint
    # enamel rims, filler neck with water, handle
    for z, r, y in ((.24, .27, .68), (-.36, .272, .61)):
        m.lathe('body', (0, y, z), [(r, -.022), (r + .022, 0), (r, .022)], yellow, r3=(90, 0, 0), sides=20, cap=False, ink=.01)
    m.lathe('body', (0, .92, -.14), [(.19, 0), (.17, .1), (.2, .12), (.2, .145), (.155, .145), (.15, .1)], cream, sides=16, cap=False, ink=.014)
    m.egg('body', (0, 1.03, -.14), (.15, .015, .15), '#bfeaff', ink=0, seg=12, rings=5, flag=.8)
    hd = [Vector((0, .84 + .47 * math.sin(a), -.16 - .36 * math.cos(a))) for a in [math.radians(18 + 16 * i) for i in range(9)]]
    m.tube('body', hd, [.036] * 9, yellow, sides=7, flat=1.3)
    for n, sx in (('L', 1), ('R', -1)):
        m.lathe('ear' + n, (sx * .4, .96, .4), [(.001, -.018), (.2, -.022), (.235, 0), (.2, .02), (.15, .012), (.001, .012)], cream, r3=(80, sx * -22, sx * 6), sides=16, smooth=True, ink=.014,
                paint=lambda p, n_, c, sx=sx: rgb('#f3a6b4') if (p - Vector((sx * .4, .96, .4))).length < .15 else (rgb(blue) if (p - Vector((sx * .4, .96, .4))).length > .212 else c))
        m.egg('head', (sx * .1, .73, .69), (.028, .028, .07), cream, r3=(-24, 0, 0), seg=8, rings=6, ink=.01)
    m.tube('trunk', [(0, .84, .66), (0, .74, .8), (0, .7, .92), (0, .74, 1.04)], [.12, .085, .066, .055], blue, sides=10)
    m.lathe('trunk', (0, .72, .86), [(.082, -.014), (.09, 0), (.082, .014)], yellow, r3=(100, 0, 0), sides=12, cap=False, ink=.008)
    m.lathe('rose', (0, .75, 1.03), [(.05, 0), (.11, .075), (.115, .095), (.001, .125)], yellow, r3=(52, 0, 0), sides=14, ink=.012)
    for i in range(7):
        a = TAU * i / 6
        r = .062 if i < 6 else 0
        q = Matrix.Rotation(math.radians(52), 3, 'X') @ Vector((math.cos(a) * r, .117 + (.007 if i == 6 else 0), math.sin(a) * r)) + Vector((0, .75, 1.03))
        m.egg('rose', q, .012, dark, seg=5, rings=4, ink=0)
    m.tube('tail', [(0, .74, -.46), (0, .66, -.6), (.02, .52, -.62)], [.03, .02, .016], blue, sides=6)
    m.egg('tail', (.02, .48, -.62), (.035, .055, .035), yellow, seg=7, rings=5, ink=.01)
    m.eyes('eyes', (0, .97, .7), .04, .13, yaw=30, blush=('head', .175, .88, .665, .034))
    g = Quad(m, stride=24, bob=.03, low=.27, sway=6)
    sway = lambda t, n: {'earL': dict(r=(0, 14 * sn(t, 1 if n != 'run' else 2, .1) + 8, 0)), 'earR': dict(r=(0, -14 * sn(t, 1 if n != 'run' else 2, .1) - 8, 0)), 'trunk': dict(r=(6 * sn(t, 1, .3) + (20 if n == 'sleep' else 0), 7 * sn(t), 0)), 'rose': dict(r=(8 * sn(t, 1, .5), 0, 0))}
    g.all(walk=.95, run=.6, extra=sway)

    def water(t):
        lift = key(t, (0, 0), (.16, 1), (.88, 1), (1, 0))
        return add({'trunk': dict(r=(-38 * lift, 26 * lift * sn(t, 2), 0)), 'rose': dict(r=(38 * lift, 10 * sn(t, 2, .1), 0)), 'head': dict(r=(-6 * lift, 8 * sn(t, 2), 0)), 'body': dict(r=(5 * lift, 0, 0), s=(1 + .03 * up(t, 4), 1 - .03 * up(t, 4), 1)), 'tail': dict(r=(-20, 30 * sn(t, 4), 0)), 'eyes': dict(s=(1, 1 - .5 * lift, 1))}, {'earL': dict(r=(0, 26 * lift, 0)), 'earR': dict(r=(0, -26 * lift, 0))})
    m.clip('water', 1.8, water)
    m.clip('attack', .8, lambda t: add({'trunk': dict(r=(key(t, (0, 0), (.3, 60), (.5, -55), (1, 0)), 0, 0)), 'rose': dict(r=(key(t, (0, 0), (.3, 30), (.5, 50), (1, 0)), 0, 0)), 'body': dict(r=(key(t, (0, 0), (.3, 6), (.5, -10), (1, 0)), 0, 0), s=1 + .06 * key(t, (0, 0), (.3, 1), (.5, 0), (1, 0))), 'head': dict(r=(key(t, (0, 0), (.3, 14), (.5, -12), (1, 0)), 0, 0))}), False)
    return m


@creature
def comodalpa():
    """A short-sighted mole carrying a stepped chest of drawers. The drawers have opinions."""
    m = Model('comodalpa', ink=.015)
    m.voxel, m.tris = .036, 760
    quad_bones(m, .24, .2, -.26, .26, (0, .38, .24), (0, .4, .32), (0, .34, -.46), body=(0, .3, 0))
    m.bone('drawL', (.24, .5, -.14), 'body')
    m.bone('drawR', (-.24, .5, -.14), 'body')
    m.bone('drawT', (0, .8, -.2), 'body')
    fur, pink, wood, dwood, brass = '#594b78', '#f5a6a6', '#c98d56', '#9c6236', '#f1c658'
    m.ball((0, .33, -.06), (.3, .24, .4), fur, 'body')
    m.ball((0, .37, .32), (.21, .19, .2), fur, 'head')
    m.caps((0, .35, .42), (0, .345, .6), .11, .05, fur, 'head')
    m.egg('head', (0, .35, .655), (.055, .045, .045), pink, seg=10, rings=7, ink=.01)
    # chest: wide lower case, narrow upper case
    m.box('body', (0, .52, -.14), (.56, .22, .52), wood, bevel=.02)
    m.box('body', (0, .635, -.14), (.61, .03, .57), dwood, bevel=.01)
    m.box('body', (0, .745, -.22), (.4, .19, .34), wood, bevel=.02)
    m.box('body', (0, .85, -.22), (.45, .03, .39), dwood, bevel=.01)
    for b, sx in (('drawL', 1), ('drawR', -1)):
        m.box(b, (sx * .17, .52, -.14), (.26, .15, .42), dwood, bevel=0, ink=0)
        m.box(b, (sx * .29, .52, -.14), (.03, .17, .45), '#e5b079', bevel=.012, ink=.011)
        for z in (-.24, -.04):
            m.egg(b, (sx * .318, .52, z), .024, brass, seg=8, rings=6, ink=.008)
        m.egg(b, (sx * .15, .6, -.1), (.09, .035, .12), '#e0574f' if sx > 0 else '#59a6c9', seg=8, rings=5, ink=0)
    m.box('drawT', (0, .745, -.16), (.3, .12, .26), dwood, bevel=0, ink=0)
    m.box('drawT', (0, .745, -.04), (.33, .14, .03), '#e5b079', bevel=.012, ink=.011)
    m.egg('drawT', (0, .745, -.018), .024, brass, seg=8, rings=6, ink=.008)
    # a sock that never found its pair
    m.tube('body', [(.09, .8, -.02), (.1, .88, 0), (.1, .82, .045), (.1, .72, .05)], [.03, .042, .042, .035], '#f3cc5a', sides=7, ink=.01, paint=lambda p, n, c: rgb('#e0574f') if int(p.y * 32) % 2 else c)
    for n, sx, z in (('FL', 1, .2), ('FR', -1, .2)):
        m.caps((sx * .22, .28, .2), (sx * .33, .13, .3), .1, .085, fur, 'leg' + n)
        m.egg('leg' + n, (sx * .36, .08, .36), (.12, .06, .12), pink, r3=(12, sx * 14, sx * 6), seg=10, rings=6)
        for j in range(4):
            a = math.radians(sx * 14 - 42 + j * 28)
            c = Vector((sx * .36, .07, .36))
            d = Vector((math.sin(a), 0, math.cos(a)))
            m.tube('leg' + n, [c + d * .1, c + d * .17 + Vector((0, .01, 0)), c + d * .23 + Vector((0, -.05, 0))], [.026, .021, .004], '#fff1dc', sides=5, ink=.008)
    for n, sx in (('BL', 1), ('BR', -1)):
        m.caps((sx * .19, .24, -.28), (sx * .22, .1, -.28), .1, .08, fur, 'leg' + n)
        m.egg('leg' + n, (sx * .22, .045, -.22), (.075, .045, .11), pink, seg=9, rings=6)
    m.tube('tail', [(0, .32, -.42), (0, .31, -.53), (0, .4, -.6)], [.036, .026, .012], pink, sides=7)
    m.eyes('eyes', (0, .43, .485), .021, .085, yaw=26, blush=('head', .125, .36, .475, .026))
    for sx in (-1, 1):  # round glasses
        c = Vector((sx * .088, .432, .515))
        rg = [c + Vector((math.cos(a) * .062 * .95, math.sin(a) * .062, -abs(math.cos(a)) * .008 - sx * math.cos(a) * .022)) for a in [TAU * i / 12 for i in range(13)]]
        m.tube('head', rg, .0095, brass, sides=5, ink=.005)
        m.tube('head', [c + Vector((sx * .058, .005, -.03)), (sx * .2, .45, .36)], .0085, brass, sides=5, ink=0)
        for y in (.33, .31):
            m.tube('head', [(sx * .05, y + .015, .6), (sx * .15, y + .02 * (y > .32), .6)], [.005, .002], '#2b2440', sides=4, ink=0)
    m.tube('head', [(-.03, .44, .53), (.03, .44, .53)], .0085, brass, sides=5, ink=0)
    g = Quad(m, stride=30, bob=.018, low=.12, sway=8)

    def dr(l, r=None, top=0):
        return {'drawL': dict(p=(l, 0, 0)), 'drawR': dict(p=(-(l if r is None else r), 0, 0)), 'drawT': dict(p=(0, 0, top))}
    jig = lambda t, n: dr(.035 * up(t), .035 * up(t, 1, .5), .02 * up(t, 2)) if n in ('walk', 'run', 'carry') else dr(.16 * up(t), .16 * up(t, 1, .5), .1 * up(t, 2)) if n == 'happy' else dr(.05, .11, .04) if n in ('dazed', 'hit') else dr(0, 0, .05 * up(t, 1)) if n == 'idle' else dr(.02 + .02 * sn(t)) if n == 'sleep' else {}
    g.all(walk=.7, run=.42, extra=jig)

    def mine(t):
        a, b = sn(t, 2), sn(t, 2, .5)
        return add({'body': dict(r=(16 + 3 * sn(t, 4), 0, 6 * a), p=(0, -.03, .03 * sn(t, 4))), 'neck': dict(r=(16, 0, 0)), 'head': dict(r=(8 * sn(t, 4), 8 * a, 0)), 'legFL': dict(r=(-30 + 52 * a, 0, 0), p=(0, .1 * up(t, 2, .25), .06 * a)), 'legFR': dict(r=(-30 + 52 * b, 0, 0), p=(0, .1 * up(t, 2, .75), .06 * b)), 'eyes': dict(s=(1, .35, 1))}, dr(.03 * up(t, 4), .03 * up(t, 4, .5), .02 * up(t, 4)))
    m.clip('mine', 1.2, mine)
    m.clip('work', 1.2, mine)
    m.clip('attack', .7, lambda t: add(dr(*(key(t, (0, 0), (.3, -.02), (.42, .3), (.75, .26), (1, 0)),) * 2, key(t, (0, 0), (.3, -.02), (.42, .26), (.75, .22), (1, 0))), {'body': dict(r=(key(t, (0, 0), (.3, -14), (.45, 12), (1, 0)), 0, 0), p=(0, .1 * up(t, .8), .14 * key(t, (0, 0), (.3, -1), (.45, 1), (1, 0))), s=(1, key(t, (0, 1), (.3, .86), (.45, 1.1), (1, 1)), 1))}), False)
    return m


@creature
def martellepre():
    """A workshop hare: its two long ears end in croquet mallets."""
    m = Model('martellepre', ink=.014)
    m.voxel, m.tris = .035, 760
    biped_bones(m, (0, .34, 0), (0, .72, .05), .12, .28, (.17, .6, .06), (0, .34, -.2), eyes=(0, .86, .18))
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('ear' + n, (sx * .065, .98, .04), 'head')
        m.bone('tip' + n, (sx * .11, 1.2, .0), 'ear' + n)
    fur, pale, lilac, wood, apron = '#b9a7c9', '#fff3e6', '#8a63c9', '#d79a5d', '#4f7f8f'
    m.ball((0, .4, -.02), (.2, .23, .19), fur, 'body')
    m.ball((0, .58, .01), (.15, .16, .14), fur, 'body')
    m.ball((0, .84, .08), (.165, .165, .165), fur, 'head')
    m.ball((0, .785, .2), (.085, .07, .07), pale, 'head')
    m.egg('head', (0, .815, .268), (.026, .02, .018), '#d9637d', seg=8, rings=6, ink=.006)
    m.painter = lambda p, n, c: c
    # apron with a pocket and a pencil
    m.lathe('body', (0, .4, .0), [(.2, -.17), (.232, -.06), (.226, .02), (.19, .14), (.168, .2)], apron, sides=18, cap=False, ink=.01,
            paint=lambda p, n, c: rgb('#3f6776') if (p.y < .29 or p.z < -.12) else c)
    m.box('body', (0, .37, .232), (.16, .1, .02), '#f2bf45', bevel=.008, ink=.009)
    m.tube('body', [(.04, .38, .25), (.045, .48, .24)], [.013, .012], '#e2574c', sides=6, smooth=False, ink=.007)
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        a, b, c = Vector((sx * .065, .96, .04)), Vector((sx * .11, 1.2, 0)), Vector((sx * .14, 1.36, -.02))
        m.tube('ear' + L, [a, a.lerp(b, .5), b], [.05, .048, .036], fur, sides=8, flat=.6, ink=.011, up=(0, 0, 1))
        m.tube('ear' + L, [a.lerp(b, .15) + Vector((0, 0, .022)), b.lerp(a, .1) + Vector((0, 0, .02))], [.028, .02], '#f0a9b6', sides=6, flat=.4, ink=0, up=(0, 0, 1))
        m.tube('tip' + L, [b, c], [.034, .03], wood, sides=7, ink=.009)
        # mallet head along z, two lilac bands
        o = c + Vector((0, .05, 0))
        m.lathe('tip' + L, o, [(.066, -.16), (.078, -.14), (.078, .14), (.066, .16)], wood, r3=(90, 0, 0), sides=12, smooth=False, ink=.012)
        for z in (-.105, .105):
            m.lathe('tip' + L, o + Vector((0, 0, z)), [(.0795, -.02), (.0815, 0), (.0795, .02)], lilac, r3=(90, 0, 0), sides=12, cap=False, ink=0)
        m.caps((sx * .15, .6, .06), (sx * .2, .43, .17), .05, .042, fur, 'arm' + L)
        m.ball((sx * .2, .41, .19), .05, pale, 'arm' + L)
        m.ball((sx * .14, .27, -.03), (.1, .13, .13), fur, 'leg' + L)
        m.caps((sx * .14, .24, -.05), (sx * .14, .07, -.03), .085, .05, fur, 'leg' + L)
        m.egg('leg' + L, (sx * .14, .045, .07), (.06, .045, .185), pale, seg=10, rings=6)
        m.tube('head', [(sx * .06, .78, .25), (sx * .19, .8, .22)], [.005, .002], '#fff', sides=4, ink=0)
    m.box('head', (0, .738, .245), (.045, .035, .015), '#ffffff', bevel=.004, ink=.006)
    m.eyes('eyes', (0, .875, .218), .032, .08, yaw=30, blush=('head', .115, .815, .195, .026))
    m.egg('tail', (0, .33, -.24), .07, pale, seg=9, rings=7)
    g = Biped(m, stride=30, bob=.05, low=.18, sway=3, arm=18)

    def ears(p, q=None, tip=0):
        q = p if q is None else q
        return {'earL': dict(r=(p, 0, 0)), 'earR': dict(r=(q, 0, 0)), 'tipL': dict(r=(tip, 0, 0)), 'tipR': dict(r=(tip, 0, 0))}

    def hop(t, H, A, lean):  # both feet together, ears trail the jump
        h = up(t, 1) ** .8
        return add({'body': dict(p=(0, H * h, 0), r=(lean - A * .4 * cs(t), 0, 0), s=(1, 1 + .1 * h - .12 * up(t, 1, .5), 1)), 'head': dict(r=(-lean * .7 + 6 * cs(t), 0, 0)), 'legL': dict(r=(-A * cs(t), 0, 0)), 'legR': dict(r=(-A * cs(t), 0, 0)), 'tail': dict(r=(20 * h, 0, 0))}, g.arms(-30 + 14 * cs(t), -30 + 14 * cs(t), 0), ears(-14 - 26 * cs(t, 1, .12), None, -10 * cs(t, 1, .2)))
    lazy = lambda t, n: ears(4 * sn(t), -5 * sn(t, 1, .2) + (-20 * up(t, 3) if .6 < t < .95 else 0)) if n == 'idle' else ears(-46, -58, -20) if n == 'sleep' else ears(20 * sn(t), 20 * cs(t), 10) if n == 'dazed' else ears(-20 * up(t, 2), -20 * up(t, 2, .5)) if n == 'happy' else ears(-24, -24) if n == 'hit' else ears(-6)
    g.all(skip=('walk', 'run', 'carry'), extra=lazy)
    m.clip('walk', .62, lambda t: hop(t, .1, 26, 5))
    m.clip('run', .42, lambda t: hop(t, .3, 46, 16))
    m.clip('carry', .7, lambda t: add(hop(t, .07, 22, 2), g.arms(-48, -48, -8)))

    def craft(t):  # left, right, left-right-left: a real workshop rhythm
        b = lambda u, *at: max(key(u, (a - .11, 0), (a - .03, -.35), (a, 1), (a + .1, 0)) if a - .11 < u < a + .1 else 0 for a in at)
        l, r = b(t, .16, .66), b(t, .41, .86)
        lo = lambda x: 104 * x if x > 0 else 60 * x
        return add(ears(lo(l) - 6, lo(r) - 6, 0), {'body': dict(r=(12 + 6 * (l + r), 0, 0), p=(0, -.02 * (l + r), 0)), 'head': dict(r=(10 + 8 * (l + r), 0, 7 * (r - l))), 'legL': dict(r=(-12, 0, 0)), 'legR': dict(r=(-12, 0, 0)), 'eyes': dict(s=(1, 1 - .5 * max(l, r, 0), 1))}, g.arms(-64, -64, -14))
    m.clip('craft', 1.4, craft)
    slam = lambda t: key(t, (0, 0), (.32, -70), (.5, 118), (.62, 108), (1, 0))
    smash = lambda t: add(ears(slam(t), None, .1 * slam(t)), {'body': dict(p=(0, key(t, (0, 0), (.32, .12), (.5, -.02), (1, 0)), .1 * up(t, .5)), r=(slam(t) * .16, 0, 0)), 'head': dict(r=(slam(t) * .2, 0, 0)), 'legL': dict(r=(-slam(t) * .16, 0, 0)), 'legR': dict(r=(-slam(t) * .16, 0, 0))}, g.arms(-slam(t) * .3, -slam(t) * .3, 10))
    m.clip('mine', 1.1, smash)
    m.clip('work', 1.1, smash)
    m.clip('attack', .72, smash, False)
    return m


@creature
def trapuntorso():
    """A bear tucked in for good: a tufted patchwork quilt grew into its back. It wears a nightcap."""
    m = Model('trapuntorso', ink=.022)
    m.voxel, m.tris = .062, 1150
    quad_bones(m, .62, .42, -.5, .34, (0, 1.05, .5), (0, 1.18, .68), (0, .95, -.82), body=(0, .8, 0))
    m.bone('cap', (0, 1.55, .66), 'head')
    m.bone('cap2', (0, 1.76, .5), 'cap')
    fur, cream = '#8f6a78', '#ffe9cf'
    m.ball((0, .92, -.32), (.5, .46, .52), fur, 'body')
    m.ball((0, .95, .24), (.46, .45, .44), fur, 'body')
    m.ball((0, 1.24, .74), (.33, .31, .3), fur, 'head')
    m.caps((0, 1.13, .95), (0, 1.12, 1.06), .17, .14, cream, 'head')
    m.caps((0, 1.02, .42), (0, 1.18, .66), .34, .28, fur, 'neck')
    for n, sx, z in (('FL', 1, .42), ('FR', -1, .42), ('BL', 1, -.52), ('BR', -1, -.52)):
        m.caps((sx * .31, .7, z), (sx * .32, .16, z + .02), .19, .165, fur, 'leg' + n)
        m.egg('leg' + n, (sx * .32, .09, z + .09), (.175, .09, .21), cream, seg=11, rings=6)
        for j in (-1, 0, 1):
            m.tube('leg' + n, [(sx * .32 + j * .08, .09, z + .27), (sx * .32 + j * .085, .03, z + .335)], [.028, .006], '#fffaf0', sides=5, ink=.01)
    # quilt: staggered puffs in rows, brass-button tufts between, frilled hem
    pal = ['#f2a65a', '#f7d57e', '#7fc4b4', '#e97f82', '#9aa5e3', '#f4e4c8']
    k = 0
    for iz in range(6):
        z = -.76 + iz * .24
        for ia in range(-3, 4):
            a = math.radians(ia * 27)
            R = .5 - .06 * abs(iz - 2.5) / 2.5
            n = Vector((math.sin(a), math.cos(a), (z + .1) * .35)).normalized()
            c = Vector((math.sin(a) * R, .93 + math.cos(a) * R * .97, z))
            col = pal[(iz * 2 + ia * 3 + iz * ia) % 6]
            e = Matrix((frame(n)[0], n, n.cross(frame(n)[0]) * -1)).transposed().to_euler('ZXY')
            m.box('body', c, (.245, .1, .245), col, r3=tuple(math.degrees(x) for x in (0, 0, -a)), bevel=.045, ink=.012, smooth=True,
                  paint=(lambda p, n_, c_, q=c: rgb('#fffaf0') if ((p - q).length < .05) else c_) if k % 3 == 0 else None)
            k += 1
    for iz in range(7):
        for sx in (-1, 1):
            m.egg('body', (sx * .5, .78 - .02 * (iz % 2), -.84 + iz * .22), (.05, .09, .115), '#e2574c', r3=(0, 0, sx * 14), seg=8, rings=6, ink=.012)
    for sx in (-1, 1):
        m.ball((sx * .27, 1.5, .66), (.12, .12, .07), fur, 'head')
        m.egg('head', (sx * .27, 1.5, .725), (.07, .07, .025), '#e97f82', seg=9, rings=6, ink=0)
    # nightcap
    m.lathe('cap', (0, 1.5, .7), [(.2, -.035), (.225, 0), (.2, .04)], '#fffaf0', r3=(-16, 0, 0), sides=14, cap=False, ink=.014)
    band = lambda p, n, c: rgb('#fffaf0') if int((p.y - p.z * .6) * 13 + 40) % 2 else c
    m.tube('cap', [(0, 1.51, .7), (0, 1.64, .64), (0, 1.76, .5)], [.2, .155, .1], '#6f8fd9', sides=12, paint=band, ink=.014)
    m.tube('cap2', [(0, 1.75, .51), (.03, 1.77, .33), (.06, 1.62, .2)], [.1, .065, .025], '#6f8fd9', sides=10, paint=band, ink=.014)
    m.egg('cap2', (.065, 1.57, .19), .068, '#f7d57e', seg=9, rings=7)
    m.egg('head', (0, 1.185, 1.185), (.075, .055, .045), '#3a2a3a', seg=9, rings=6, ink=.009)
    m.tube('head', [(-.05, 1.075, 1.18), (0, 1.055, 1.2), (.05, 1.075, 1.18)], .01, '#3a2a3a', sides=4, ink=0)
    m.eyes('eyes', (0, 1.29, .985), .045, .15, yaw=26, blush=('head', .22, 1.17, .96, .045), tall=1)
    lids(m, 'eyes', (0, 1.29, .985), .045, .15, fur, 26)
    m.egg('tail', (0, .98, -.86), .1, cream, seg=9, rings=7)
    g = Quad(m, stride=22, bob=.045, low=.36, sway=7)
    cap = lambda t, n: {'cap': dict(r=(4 * sn(t, 1, .2), 0, 6 * sn(t))), 'cap2': dict(r=((-28 if n == 'run' else 10) * sn(t, 1, .35) + (14 if n in ('walk', 'run') else 0), 0, 10 * sn(t, 1, .2)))}
    g.all(walk=1.15, run=.68, idle=3.8, extra=cap)

    def rear(k):  # stand on the hind legs
        return {'body': dict(r=(-58 * k, 0, 0), p=(0, .28 * k, -.34 * k)), 'legBL': dict(r=(58 * k, 0, 0)), 'legBR': dict(r=(58 * k, 0, 0)), 'neck': dict(r=(34 * k, 0, 0)), 'head': dict(r=(18 * k, 0, 0)), 'legFL': dict(r=(18 * k, 0, 14 * k)), 'legFR': dict(r=(18 * k, 0, -14 * k))}
    m.clip('guard', 4.2, lambda t: add(rear(key(t, (0, 0), (.15, 1), (.85, 1), (1, 0))), cap(t, ''), {'head': dict(r=(0, 26 * sn(t, 1.5) * up(t, .5), 0)), 'body': dict(s=(1 + .01 * sn(t, 4), 1, 1))}, blink(t, .3, .6)))
    m.clip('attack', .95, lambda t: add(rear(key(t, (0, 0), (.38, .8), (.55, -.12), (.7, -.08), (1, 0))), {'body': dict(p=(0, 0, .3 * key(t, (0, 0), (.4, -.4), (.56, 1), (1, 0)))), 'legFL': dict(r=(key(t, (0, 0), (.38, -76), (.55, 12), (1, 0)), 0, 0)), 'legFR': dict(r=(key(t, (0, 0), (.38, -60), (.57, 12), (1, 0)), 0, 0))}, cap(t, 'run')), False)
    m.clip('work', 1.3, lambda t: g.walk(t))
    return m


@creature
def carpabarca():
    """A koi sailing itself: folded-paper hull, paper sail for a dorsal fin."""
    m = Model('carpabarca', ink=.017)
    m.voxel, m.tris = .042, 760
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .45, 0))
    m.bone('head', (0, .5, .36), 'body')
    m.bone('eyes', (0, .62, .6), 'head')
    m.bone('jaw', (0, .45, .74), 'head')
    m.bone('tail', (0, .5, -.42), 'body')
    m.bone('tail2', (0, .54, -.78), 'tail')
    m.bone('sail', (0, .66, -.36), 'body')
    m.bone('finL', (.27, .4, .2), 'body')
    m.bone('finR', (-.27, .4, .2), 'body')
    white, orange = '#fff4e8', '#f0713a'
    m.ball((0, .5, .05), (.25, .25, .5), white, 'body')
    m.ball((0, .53, .5), (.215, .2, .28), white, 'head')
    m.caps((0, .52, -.35), (0, .54, -.76), .19, .075, white, 'tail')
    spots = [(.08, .72, .52, .16), (-.16, .66, .1, .17), (.18, .62, -.2, .16), (-.06, .66, -.5, .13), (.2, .5, .3, .08), (-.2, .55, .62, .07)]
    og = rgb(orange)

    def paint(p, n, c):
        for x, y, z, r in spots:
            q = p - Vector((x, y, z))
            if q.length < r * (1 + .16 * math.sin(q.z * 40 + q.x * 30)):
                return og
        return c
    m.painter = paint
    # hull: a folded boat, open on top, with printed lines
    paper, line = '#e9f1f7', '#7d8fb5'

    def hull(bm):
        rows = [(-.92, .0, .56, .3), (-.5, .27, .5, .06), (0, .37, .46, 0), (.5, .27, .5, .06), (.98, .0, .6, .3)]
        top_l = [bm.verts.new(V((w, y, z))) for z, w, y, _ in rows]
        top_r = [bm.verts.new(V((-w, y, z))) for z, w, y, _ in rows]
        bot = [bm.verts.new(V((0, b, z * .82))) for z, _, _, b in rows]
        il = [bm.verts.new(V((max(0, w - .03), y - .015, z * .97))) for z, w, y, _ in rows]
        ir = [bm.verts.new(V((-max(0, w - .03), y - .015, z * .97))) for z, w, y, _ in rows]
        fl = [bm.verts.new(V((0, b + .05, z * .78))) for z, _, _, b in rows]
        for i in range(4):
            bm.faces.new((top_l[i], top_l[i + 1], bot[i + 1], bot[i]))
            bm.faces.new((top_r[i + 1], top_r[i], bot[i], bot[i + 1]))
            bm.faces.new((il[i + 1], il[i], fl[i], fl[i + 1]))
            bm.faces.new((ir[i], ir[i + 1], fl[i + 1], fl[i]))
            bm.faces.new((top_l[i + 1], top_l[i], il[i], il[i + 1]))
            bm.faces.new((top_r[i], top_r[i + 1], ir[i + 1], ir[i]))
    m.part('body', paper, hull, smooth=False, ink=.016)
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        for j in range(3):  # lines of writing on the paper
            y = .36 - j * .085
            w = .3 - j * .066
            m.tube('body', [(sx * (w * .86), y, -.36 + j * .06), (sx * (w * 1.02), y - .008, 0), (sx * (w * .86), y, .36 - j * .06)], .006, line, sides=4, ink=0)
        m.plate('fin' + L, [(0, 0), (sx * .2, .05), (sx * .33, -.07), (sx * .26, -.16), (sx * .08, -.12)], .018, orange, at=(sx * .27, .43, .2), r3=(62, 0, sx * -14), ink=.011)
    # sail: two folds of paper and a tiny pennant
    m.plate('sail', [(-.3, 0), (.3, -.05), (.02, .55)], .02, paper, at=(0, .68, -.4), r3=(0, 90, 0), ink=.014, paint=lambda p, n, c: rgb('#cfdceb') if p.z < -.4 else c)
    m.tube('sail', [(0, .6, -.41), (0, 1.27, -.41)], .013, '#c98a4b', sides=6, ink=.007)
    m.plate('sail', [(0, 0), (-.15, -.04), (0, -.09)], .01, '#e2574c', at=(0, 1.27, -.41), r3=(0, 90, 0), ink=.009)
    m.plate('tail2', [(0, .03), (.16, .26), (.38, .33), (.26, .04), (.35, -.23), (.14, -.16), (0, -.04)], .02, orange, at=(0, .54, -.75), r3=(0, 90, 0), ink=.013)
    m.lathe('jaw', (0, .5, .76), [(.075, -.02), (.09, 0), (.07, .02), (.045, .01)], '#f7b39b', r3=(82, 0, 0), sides=11, cap=False, ink=.01)
    m.egg('jaw', (0, .5, .755), (.055, .055, .01), '#7a3348', ink=0, seg=9, rings=5)
    for sx in (-1, 1):
        m.tube('head', [(sx * .075, .46, .74), (sx * .13, .38, .8), (sx * .17, .4, .86)], [.013, .009, .003], orange, sides=5, ink=.006)
    m.eyes('eyes', (0, .6, .665), .042, .15, yaw=48, blush=('head', .165, .5, .665, .032))

    def swim(t, A, lean=0, bob=.03, f=.4):
        return {'body': dict(r=(lean + 3 * sn(t, 1, .2), A * .3 * sn(t), 4 * sn(t, 1, .3)), p=(0, bob * sn(t, 1, .1), 0)), 'head': dict(r=(-lean * .6, -A * .35 * sn(t), 0)), 'tail': dict(r=(0, A * sn(t, 1, .62), 0)), 'tail2': dict(r=(0, A * 1.5 * sn(t, 1, .45), 0)),
                'finL': dict(r=(-f * 60 * sn(t, 1), 0, 10 * sn(t))), 'finR': dict(r=(-f * 60 * sn(t, 1, .1), 0, -10 * sn(t))), 'sail': dict(r=(0, 6 * sn(t, 1, .3), 4 * sn(t, 2)))}
    m.clip('idle', 3, lambda t: add(swim(t, 9), {'jaw': dict(s=(1, 1 + .25 * sn(t, 2), 1))}, blink(t, .35, .8)))
    m.clip('walk', .95, lambda t: swim(t, 18, -4, .03, .6))
    m.clip('run', .5, lambda t: swim(t, 28, -12, .06, .9))
    m.clip('carry', 1, lambda t: swim(t, 16, -6, .03, .6))
    m.clip('sleep', 3.8, lambda t: add(swim(t, 3), SHUT, {'body': dict(r=(0, 0, 16), p=(0, -.06, 0)), 'sail': dict(r=(0, 0, 34)), 'finL': dict(r=(0, 0, -30)), 'finR': dict(r=(0, 0, 30))}))
    m.clip('eat', 1.4, lambda t: add(swim(t, 12, 12), {'jaw': dict(s=(1, .5 + 1 * up(t, 4), 1), p=(0, 0, .03 * up(t, 4)))}))
    m.clip('hit', .45, lambda t: {'body': dict(r=(-18 * key(t, (0, 0), (.2, 1), (1, 0)), 0, 26 * key(t, (0, 0), (.2, 1), (1, 0)))), 'sail': dict(r=(0, 0, -20 * up(t, .5))), 'eyes': dict(s=(1.1, key(t, (0, 1), (.2, .25), (1, 1)), 1))}, False)
    m.clip('dazed', 2.2, lambda t: add(swim(t, 7), {'body': dict(r=(5 * cs(t), 0, 14 * sn(t))), 'sail': dict(r=(0, 0, 16 * sn(t, 1, .2))), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}))
    m.clip('happy', .95, lambda t: add(swim(t, 30), {'body': dict(p=(0, .5 * up(t, .5), 0), r=(-34 * cs(t, .5), 0, 0)), 'eyes': dict(s=(1.1, .35, 1))}))

    def water(t):  # scoops water with the tail and flings it over the bow
        k = key(t, (0, 0), (.3, 1), (.46, -1), (.6, -.7), (1, 0))
        return add({'body': dict(r=(-22 * k, 0, 0), p=(0, .08 * abs(k), 0)), 'tail': dict(r=(-26 * k, 0, 0)), 'tail2': dict(r=(-48 * k, 0, 0)), 'head': dict(r=(10 * k, 0, 0)), 'sail': dict(r=(8 * k, 0, 0)), 'finL': dict(r=(0, 0, 40 * k)), 'finR': dict(r=(0, 0, -40 * k)), 'eyes': dict(s=(1, 1 - .5 * abs(k), 1))})
    m.clip('water', 1.5, water)
    m.clip('work', 1.5, water)
    m.clip('attack', .7, lambda t: add(swim(t, 14), {'body': dict(p=(0, .12 * up(t, .5), .45 * key(t, (0, 0), (.35, -.6), (.55, 1), (1, 0))), r=(key(t, (0, 0), (.35, -22), (.55, 14), (1, 0)), 0, 0))}), False)
    return m


@creature
def cicombrello():
    """A stork folded like an umbrella: the canopy hangs over its back and opens when it pleases."""
    m = Model('cicombrello', ink=.014)
    m.voxel, m.tris = .035, 520
    biped_bones(m, (0, .78, 0), (0, 1.12, .2), .085, .74, (.13, .95, .05), (0, .8, -.24), eyes=(0, 1.5, .3))
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('shin' + n, (sx * .09, .4, -.02), 'leg' + n)
    apex = Vector((0, 1.17, -.06))
    m.bone('canopy', apex, 'body')
    N = 8
    for i in range(N):
        m.bone(f'rib{i}', apex, 'canopy')
    white, blue, yellow, red = '#fffaf2', '#3f86c9', '#f5c84b', '#e5573f'
    m.ball((0, .88, -.02), (.16, .16, .24), white, 'body')
    m.caps((0, .95, .12), (0, 1.14, .23), .1, .065, white, 'body')
    m.caps((0, 1.14, .23), (0, 1.4, .2), .06, .055, white, 'head')
    m.ball((0, 1.49, .245), (.105, .1, .115), white, 'head')
    # crook handle, worn as a crest
    m.tube('head', [(0, 1.56, .18), (0, 1.66, .1), (0, 1.68, .0), (0, 1.61, -.05), (0, 1.55, -.02)], [.024, .026, .026, .025, .022], '#c98a4b', sides=7, ink=.01)
    m.tube('head', [(0, 1.48, .33), (0, 1.455, .52), (0, 1.42, .68)], [.042, .027, .006], red, sides=7, ink=.011)
    axis = Vector((0, .94, .34)).normalized()
    e1, e2 = Vector((1, 0, 0)), axis.cross(Vector((1, 0, 0))).normalized()
    REST, L = math.radians(30), .74

    def rib(i, half=0):
        a = TAU * (i + half) / N
        o = e1 * math.cos(a) + e2 * math.sin(a)
        return o

    def canopy(bm, dr=0.0):
        rows = []
        K = 5
        top = bm.verts.new(V(apex - axis * dr))
        for r in range(1, K + 1):
            row = []
            for j in range(N * 2):
                o = rib(j / 2)
                t = r / K
                mid = j % 2
                Rr = math.sin(REST) * L * t * (.86 if mid else 1) * (1 + .15 * math.sin(math.pi * t))
                H = math.cos(REST) * L * t * (.9 if mid and r == K else 1)
                row.append(bm.verts.new(V(apex - axis * (H + dr) + o * (Rr - dr * .6))))
            rows.append(row)
        for j in range(N * 2):
            bm.faces.new((top, rows[0][j], rows[0][(j + 1) % (N * 2)]))
        for a, b in zip(rows, rows[1:]):
            for j in range(N * 2):
                bm.faces.new((a[j], b[j], b[(j + 1) % (N * 2)], a[(j + 1) % (N * 2)]))

    def weights(p):
        q = Vector(p) - apex
        a = (math.atan2(q.dot(e2), q.dot(e1)) / TAU * N) % N
        if (q - axis * q.dot(axis)).length < .01:
            return [('canopy', 1)]
        i, f = int(a) % N, a - int(a)
        return [(f'rib{i}', 1)] if f < .02 else [(f'rib{(i + 1) % N}', 1)] if f > .98 else [(f'rib{i}', 1 - f), (f'rib{(i + 1) % N}', f)]
    yl, bl, db = rgb(yellow), rgb(blue), rgb('#2f6bab')

    def cpaint(p, n, c):
        h = -(p - apex).dot(axis)
        if h > L * .72:
            return yl
        q = p - apex
        return bl if int((math.atan2(q.dot(e2), q.dot(e1)) / TAU * N) % N) % 2 else db
    m.part('canopy', blue, canopy, smooth=False, ink=.013, paint=cpaint, bend=weights)

    def inner(bm):
        canopy(bm, .022)
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    ib = bmesh.new()
    inner(ib)
    ib.normal_update()
    m.parts.append((ib, 'canopy', rgb('#2a4f86'), 0, 1.0, False, None, weights))
    m.tube('canopy', [apex + axis * -.01, apex + axis * .1], [.022, .006], '#6b7387', sides=6, ink=.008)
    for i in range(N):
        o = rib(i)
        tip = apex - axis * (math.cos(REST) * L) + o * (math.sin(REST) * L)
        m.egg(f'rib{i}', tip, .019, '#fffaf2', seg=6, rings=5, ink=.008)
    for sx in (-1, 1):
        n = 'L' if sx > 0 else 'R'
        m.tube('leg' + n, [(sx * .085, .78, 0), (sx * .09, .4, -.02)], [.045, .02], red, sides=7, ink=.01)
        m.egg('leg' + n, (sx * .09, .4, -.02), .028, red, seg=7, rings=5, ink=.009)
        m.tube('shin' + n, [(sx * .09, .4, -.02), (sx * .095, .03, .01)], [.018, .019], red, sides=6, ink=.01)
        for a in (-28, 4, 34):
            d = Vector((math.sin(math.radians(a * sx)), 0, math.cos(math.radians(a))))
            m.tube('shin' + n, [(sx * .095, .025, .01), Vector((sx * .095, .015, .01)) + d * .14], [.017, .008], red, sides=5, ink=.008)
        m.egg('arm' + n, (sx * .14, .9, -.04), (.03, .09, .17), white, r3=(14, 0, 0), seg=9, rings=6, ink=.011)
    m.eyes('eyes', (0, 1.51, .32), .026, .07, yaw=46, blush=('head', .078, 1.462, .312, .02))
    m.tube('tail', [(0, .86, -.2), (0, .8, -.36)], [.07, .02], '#2f3a55', sides=8, flat=.5, ink=.01)
    g = Biped(m, stride=26, bob=.03, low=.0, sway=3, arm=5)

    def openc(k):
        """k 0 closed, 1 wide open and upright, -.3 tight."""
        out = {'canopy': dict(r=(-18 * max(k, 0), 0, 0), p=(0, .16 * max(k, 0), -.02 * max(k, 0)))}
        for i in range(N):
            o = rib(i)
            out[f'rib{i}'] = dict(r=about((-axis).cross(o), 52 * k))
        return out

    def knees(t, A):
        return {'shinL': dict(r=(A * up(t, 1, .25), 0, 0)), 'shinR': dict(r=(A * up(t, 1, .75), 0, 0))}

    def ex(t, n):
        if n in ('walk', 'carry'):
            return add(knees(t, 60), openc(.02 * sn(t, 2)) if n == 'walk' else openc(.85 + .05 * sn(t, 2)), {'head': dict(p=(0, 0, .04 * sn(t, 2)))})
        if n == 'run':
            return add(knees(t, 90), openc(.45 + .3 * sn(t, 2)))
        if n == 'happy':
            return openc(.55 + .5 * sn(t, 2))
        if n == 'idle':
            return add({'legR': dict(r=(-46, 0, 0)), 'shinR': dict(r=(118, 0, 0))}, openc(-.12 + .06 * sn(t)))
        if n == 'hit':
            return openc(.9 * up(t, .5))
        if n == 'dazed':
            return openc(.3 + .2 * sn(t))
        return {}
    g.all(walk=.95, run=.52, skip=('sleep', 'eat', 'attack'), extra=ex)
    m.clip('sleep', 3.8, lambda t: add({'legR': dict(r=(-46, 0, 0)), 'shinR': dict(r=(118, 0, 0)), 'body': dict(s=(1 + .02 * sn(t), 1 + .02 * sn(t), 1)), 'head': dict(r=(-24 + 2 * sn(t), 150, 0))}, SHUT, openc(-.3)))
    peck = lambda k: {'body': dict(r=(46 * k, 0, 0), p=(0, -.02 * k, 0)), 'legL': dict(r=(-46 * k, 0, 0)), 'legR': dict(r=(-46 * k, 0, 0)), 'head': dict(r=(46 * k, 0, 0))}
    m.clip('eat', 1.5, lambda t: add(peck(1), {'head': dict(r=(14 * sn(t, 4), 0, 0))}))
    m.clip('attack', .75, lambda t: add(openc(key(t, (0, 0), (.3, -.3), (.46, 1.1), (.75, .9), (1, 0))), {'body': dict(r=(key(t, (0, 0), (.3, -20), (.48, 26), (1, 0)), 0, 0)), 'legL': dict(r=(key(t, (0, 0), (.3, 20), (.48, -26), (1, 0)), 0, 0)), 'legR': dict(r=(key(t, (0, 0), (.3, 20), (.48, -26), (1, 0)), 0, 0)), 'head': dict(r=(key(t, (0, 0), (.3, -24), (.48, 30), (1, 0)), 0, 0))}), False)
    water = lambda t: add(openc(.95 * key(t, (0, 0), (.15, 1), (.85, 1), (1, 0))), {'canopy': dict(r=(0, 60 * sn(t, 2), 8 * sn(t, 2, .2))), 'head': dict(r=(-10, 14 * sn(t, 2), 0)), 'eyes': dict(s=(1, .5, 1))})
    m.clip('water', 1.8, water)
    m.clip('work', 1.8, water)
    return m


@creature
def granchiave():
    """A padlock that grew legs. Two big key-claws, keyhole on its shell, and it walks sideways."""
    m = Model('granchiave', ink=.014)
    m.voxel, m.tris = .032, 520
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .3, 0))
    m.bone('head', (0, .4, .16), 'body')
    m.bone('eyes', (0, .58, .24), 'head')
    m.bone('tail', (0, .5, -.05), 'body')  # shackle
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * .3, .32, .16), 'body')
        m.bone('claw' + n, (sx * .46, .36, .36), 'arm' + n)
        m.bone('pin' + n, (sx * .46, .4, .44), 'claw' + n)
        for j in range(3):
            m.bone(f'leg{n}{j}', (sx * .28, .26, .1 - j * .14), 'body')
    brass, deep, iron, coral = '#edb94a', '#c98a2c', '#7d879f', '#e8694f'
    m.ball((0, .33, 0), (.34, .19, .25), brass, 'body')
    m.ball((0, .3, .05), (.32, .15, .24), brass, 'body')
    dp = rgb(deep)
    m.painter = lambda p, n, c: dp if (p.y < .235 or (abs(p.y - .36) < .018 and p.z < .18)) else c
    # shackle over the shell
    m.tube('tail', [(-.2, .42, -.06)] + [(.2 * -math.cos(a), .56 + .2 * math.sin(a), -.06) for a in [math.pi * i / 8 for i in range(9)]] + [(.2, .42, -.06)], .042, iron, sides=8)
    # keyhole
    m.lathe('body', (0, .34, .262), [(.105, -.05), (.1, .025), (.085, .02)], deep, r3=(78, 0, 0), sides=14, ink=.009)
    m.egg('body', (0, .36, .292), (.036, .036, .012), '#2b2440', ink=0, seg=9, rings=5)
    m.plate('body', [(-.016, .02), (.016, .02), (.03, -.065), (-.03, -.065)], .012, '#2b2440', at=(0, .345, .291), r3=(-10, 0, 0), ink=0)
    for sx in (-1, 1):
        n = 'L' if sx > 0 else 'R'
        m.tube('eyes', [(sx * .1, .46, .17), (sx * .115, .58, .21)], [.026, .022], coral, sides=7, ink=.009)
        m.egg('eyes', (sx * .118, .635, .225), .055, '#fffaf0', seg=10, rings=8, ink=.01)
        m.egg('eyes', (sx * .122, .635, .27), (.03, .036, .014), '#231c33', ink=0, seg=8, rings=6)
        m.egg('eyes', (sx * .13, .65, .283), .01, '#ffffff', ink=0, seg=5, rings=4, flag=.5)
        # arm, then a key: bow ring at the wrist, shaft, two bits as pincers
        m.tube('arm' + n, [(sx * .27, .3, .14), (sx * .42, .27, .24), (sx * .46, .35, .34)], [.052, .05, .042], coral, sides=8)
        c = Vector((sx * .46, .4, .38))
        m.tube('claw' + n, [c + Vector((math.cos(a) * .1, math.sin(a) * .1, 0)) for a in [TAU * i / 12 for i in range(13)]], .036, iron, sides=7, ink=.011)
        m.tube('claw' + n, [c + Vector((0, .02, .02)), c + Vector((0, .0, .4))], [.034, .03], iron, sides=8, ink=.011)
        for z, h in ((.22, .1), (.31, .14), (.385, .1)):
            m.box('claw' + n, c + Vector((0, -.02 - h / 2, z)), (.035, h, .05), iron, bevel=.006, ink=.009)
        m.tube('pin' + n, [c + Vector((0, .05, .08)), c + Vector((0, .14, .22)), c + Vector((0, .07, .4))], [.036, .034, .008], coral, sides=7, ink=.01)
        for j in range(3):
            z = .1 - j * .14
            a = Vector((sx * .28, .26, z))
            k = Vector((sx * (.47 - .02 * j), .28, z - .03 * j))
            f = Vector((sx * (.54 - .03 * j), .01, z - .05 * j))
            m.tube(f'leg{n}{j}', [a, k, f], [.034, .03, .012], coral, sides=6, ink=.01)
    for sx in (-1, 1):
        m.egg('body', (sx * .17, .315, .238), (.034, .022, .012), '#ff9a8a', r3=(0, sx * 34, 0), ink=0, seg=8, rings=5)
    m.tube('body', [(-.03, .235, .262), (0, .225, .262), (.03, .235, .262)], .007, '#2b2440', sides=4, ink=0)
    LN = [(n, j) for n in 'LR' for j in range(3)]

    def scuttle(t, A, L):
        o = {}
        for i, (n, j) in enumerate(LN):
            ph = (j % 2) * .5 + (.5 if n == 'R' else 0)
            s_ = 1 if n == 'L' else -1
            o[f'leg{n}{j}'] = dict(r=(0, 0, A * sn(t, 1, ph)), p=(0, L * up(t, 1, ph + .25), 0))
        return o

    def claws(o, pinch=0, l=0, r=0):
        return {'armL': dict(r=(-l, 0, o)), 'armR': dict(r=(-r, 0, -o)), 'pinL': dict(r=(-pinch, 0, 0)), 'pinR': dict(r=(-pinch, 0, 0))}

    def side(t, A, L, yaw):
        return add({'body': dict(r=(0, yaw, 4 * sn(t, 2)), p=(0, .02 * abs(sn(t, 2)), 0)), 'head': dict(r=(0, -yaw * .3, 0)), 'tail': dict(r=(0, 0, 5 * sn(t, 2)))}, scuttle(t, A, L), claws(6 * sn(t, 2), 8, 10, 10))
    m.clip('idle', 2.8, lambda t: add({'body': dict(p=(0, .012 * sn(t), 0)), 'eyes': dict(r=(0, 0, 8 * sn(t)))}, scuttle(t, 2, 0), claws(4 * sn(t), 14 * up(t, 3)), {'eyes': dict(s=(1, blink(t, .4, .85)['eyes']['s'][1] * .7 + .3, 1))}))
    m.clip('walk', .5, lambda t: side(t, 17, .05, 62))
    m.clip('run', .3, lambda t: side(t, 26, .09, 72))
    m.clip('carry', .55, lambda t: add(side(t, 16, .04, 0), claws(0, 0, 50, 50)))
    tuck = {**{f'leg{n}{j}': dict(r=(0, 0, 34 if n == 'L' else -34)) for n, j in LN}}
    m.clip('sleep', 3.6, lambda t: add({'body': dict(p=(0, -.12, 0), s=(1, 1 + .03 * sn(t), 1)), 'eyes': dict(s=(1, .3, 1), p=(0, -.05, 0))}, tuck, claws(-14, 0, -8, -8)))
    m.clip('eat', 1.4, lambda t: add(claws(-14, 0, 40 * up(t, 2), 40 * up(t, 2, .5)), {'body': dict(r=(6, 0, 0)), 'armL': dict(r=(0, -40, 0)), 'armR': dict(r=(0, 40, 0))}))
    m.clip('attack', .65, lambda t: add(claws(0, key(t, (0, 0), (.35, 44), (.5, -6), (1, 0)), *(key(t, (0, 0), (.35, 70), (.52, -14), (1, 0)),) * 2), {'body': dict(p=(0, 0, .3 * key(t, (0, 0), (.35, -.5), (.52, 1), (1, 0))), r=(key(t, (0, 0), (.35, -18), (.52, 14), (1, 0)), 0, 0)), 'tail': dict(p=(0, .12 * up(t, .8), 0))}), False)
    m.clip('hit', .45, lambda t: add({'body': dict(r=(-22 * up(t, .5), 0, 9 * up(t, .5)), p=(0, .05 * up(t, .5), -.12 * up(t, .5))), 'eyes': dict(s=(1, 1 - .7 * up(t, .5), 1))}, claws(24 * up(t, .5), 20)), False)
    m.clip('dazed', 2.2, lambda t: add({'body': dict(r=(5 * sn(t), 0, 8 * cs(t))), 'eyes': dict(r=(0, 0, 20 * sn(t)), s=(1, .65, 1)), 'tail': dict(p=(0, .05, 0), r=(0, 0, 10 * sn(t)))}, claws(10 * sn(t), 20)))
    m.clip('happy', .8, lambda t: add({'body': dict(p=(0, .18 * abs(sn(t)), 0), r=(0, 0, 9 * sn(t)))}, scuttle(t, 20, .05), claws(0, 34 * up(t, 4), 70 + 20 * sn(t, 2), 70 - 20 * sn(t, 2))))

    def craft(t):  # insert the key, turn it, click, pull out
        inn = key(t, (0, 0), (.2, 1), (.7, 1), (.85, 0), (1, 0))
        tw = key(t, (0, 0), (.24, 0), (.42, 90), (.5, 90), (.66, 0), (1, 0))
        return add({'armL': dict(r=(0, -30 * inn, 0), p=(0, .04, .1 * inn)), 'clawL': dict(r=(0, 0, tw)), 'armR': dict(r=(-24 - 18 * up(t, 4), 26, 0)), 'pinR': dict(r=(-24 * up(t, 4), 0, 0)), 'body': dict(r=(8 * inn, 0, -5 * inn)), 'tail': dict(p=(0, .1 * key(t, (0, 0), (.42, 0), (.46, 1), (.6, 1), (.66, 0), (1, 0)), 0)), 'eyes': dict(s=(1, 1 - .3 * inn, 1))}, scuttle(t, 3, 0))
    m.clip('craft', 1.7, craft)
    m.clip('mine', .9, lambda t: add(claws(0, 0, key(t, (0, 60), (.5, 60), (.7, -22), (1, 60)), key(t, (0, 60), (.2, -22), (.5, 60), (1, 60))), {'body': dict(r=(8, 6 * sn(t), 5 * sn(t)))}, scuttle(t, 4, 0)))
    m.clip('work', .9, lambda t: craft(t))
    return m


@creature
def fisarmobruco():
    """A caterpillar whose middle is an accordion. It walks by playing itself."""
    m = Model('fisarmobruco', ink=.015)
    m.voxel, m.tris = .036, 560
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .3, 0))
    m.bone('front', (0, .32, .22), 'body')
    m.bone('rear', (0, .32, -.22), 'body')
    m.bone('head', (0, .5, .42), 'front')
    m.bone('eyes', (0, .62, .56), 'head')
    m.bone('tail', (0, .4, -.5), 'rear')
    for n, b, z in (('F', 'front', .36), ('B', 'rear', -.36)):
        for s_, sx in (('L', 1), ('R', -1)):
            m.bone('leg' + n + s_, (sx * .15, .14, z), b)
    red, green, cream, gold = '#cf3f58', '#8fcf6e', '#fff6e2', '#f1c04a'
    # bellows: pleats weighted between the two boxes
    zs = [(-.24 + .48 * i / 14) for i in range(15)]
    pts = [(0, .33 + .06 * math.cos(z * 4), z) for z in zs]

    def bel(bm):
        rows = []
        for i, (x, y, z) in enumerate(pts):
            r = .235 if i % 2 else .185
            row = []
            for j in range(16):
                a = TAU * j / 16
                k = 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** .6
                row.append(bm.verts.new(V((math.cos(a) * r * k, y + math.sin(a) * r * k * .95, z))))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for j in range(16):
                bm.faces.new((a[j], a[(j + 1) % 16], b[(j + 1) % 16], b[j]))
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
    gc, cc = rgb(gold), rgb(cream)
    m.part('body', cream, bel, smooth=False, ink=.012, bend=span(2, [(-.24, 'rear'), (.24, 'front')]), paint=lambda p, n, c: rgb('#e98aa0') if math.hypot(p.x, p.y - .36) < .222 else cc)
    for b, z in (('front', .31), ('rear', -.31)):
        s_ = 1 if z > 0 else -1
        m.box(b, (0, .34, z), (.5, .46, .15), red, bevel=.05, ink=.015)
        m.box(b, (0, .34, z - s_ * .07), (.515, .475, .025), gold, bevel=.01, ink=.008)
    # piano keys down the left cheek-box, buttons on the right
    for sx in (-1, 1):
        for i in range(5):
            m.box('front', (sx * .255, .2 + i * .068, .31), (.03, .058, .12), '#fffdf6', bevel=.006, ink=.007)
        for i in (0, 1, 3):
            m.box('front', (sx * .27, .234 + i * .068, .335), (.025, .03, .07), '#2b2440', bevel=.004, ink=0)
        for i in range(3):
            for j in range(2):
                m.egg('rear', (sx * .258, .24 + i * .1, -.34 + j * .06), .02, cream, seg=7, rings=5, ink=.006)
    m.ball((0, .55, .5), (.2, .19, .185), green, 'head')
    m.caps((0, .42, .4), (0, .5, .46), .15, .15, green, 'head')
    m.ball((0, .5, .655), (.06, .045, .04), '#b7e39a', 'head')
    m.ball((0, .36, -.46), (.16, .16, .14), green, 'rear')
    m.caps((0, .38, -.52), (0, .5, -.66), .1, .03, green, 'tail')
    for sx in (-1, 1):  # antennae end in notes
        m.tube('head', [(sx * .07, .71, .49), (sx * .1, .84, .5), (sx * .14, .92, .54)], [.014, .012, .011], '#4b8f4a', sides=5, ink=.007)
        m.egg('head', (sx * .125, .93, .55), (.045, .034, .034), '#2b2440', r3=(0, 0, 24), seg=8, rings=6, ink=.006)
        for n, z in (('F', .36), ('B', -.36)):
            L = 'L' if sx > 0 else 'R'
            m.egg('leg' + n + L, (sx * .15, .1, z), (.07, .08, .07), green, seg=8, rings=6, ink=.01)
            m.egg('leg' + n + L, (sx * .15, .045, z + .02), (.075, .045, .1), gold, seg=9, rings=6, ink=.011)
    m.eyes('eyes', (0, .59, .665), .036, .085, yaw=26, blush=('head', .14, .51, .625, .03))

    def sq(f, b, arch=0):
        """front/rear box offsets along z, arch lifts and tilts them."""
        return {'front': dict(p=(0, 0, f), r=(arch, 0, 0)), 'rear': dict(p=(0, 0, b), r=(-arch, 0, 0)), 'body': dict(p=(0, arch * .004, 0))}

    def crawl(t, A):
        e = sn(t)
        return add(sq(A * (.5 + .5 * e) - .03, -A * (.5 + .5 * e) + .03, 14 - 16 * (.5 + .5 * e)), {'head': dict(r=(-6 + 8 * e, 0, 5 * sn(t, 1, .2))), 'tail': dict(r=(10 * e, 0, 0)), 'legFL': dict(r=(-24 * cs(t), 0, 0), p=(0, .04 * up(t, 1, .25), 0)), 'legFR': dict(r=(-24 * cs(t), 0, 0), p=(0, .04 * up(t, 1, .3), 0)), 'legBL': dict(r=(24 * cs(t), 0, 0), p=(0, .04 * up(t, 1, .75), 0)), 'legBR': dict(r=(24 * cs(t), 0, 0), p=(0, .04 * up(t, 1, .7), 0))})
    m.clip('idle', 3.2, lambda t: add(sq(.02 * sn(t), -.02 * sn(t)), {'head': dict(r=(2 * sn(t), 8 * sn(t, 1, .2), 5 * sn(t))), 'tail': dict(r=(6 * sn(t), 10 * sn(t, 2), 0))}, blink(t, .3, .78)))
    m.clip('walk', .9, lambda t: crawl(t, .15))
    m.clip('run', .5, lambda t: crawl(t, .24))
    m.clip('carry', .95, lambda t: crawl(t, .12))
    m.clip('sleep', 4, lambda t: add(sq(-.05 + .03 * sn(t), .05 - .03 * sn(t)), SHUT, {'head': dict(r=(34, 14, 8), p=(0, -.1, .02)), 'tail': dict(r=(50, 0, 0))}))
    m.clip('eat', 1.4, lambda t: add(sq(.02, -.02), {'head': dict(r=(34 + 12 * sn(t, 4), 0, 0), p=(0, -.06, .03)), 'tail': dict(r=(-10, 16 * sn(t, 3), 0))}))
    m.clip('attack', .75, lambda t: add(sq(key(t, (0, 0), (.35, -.12), (.5, .36), (1, 0)), key(t, (0, 0), (.35, .12), (.5, -.1), (1, 0))), {'head': dict(r=(key(t, (0, 0), (.35, -20), (.5, 24), (1, 0)), 0, 0))}), False)
    m.clip('hit', .45, lambda t: add(sq(-.14 * up(t, .5), .14 * up(t, .5)), {'head': dict(r=(-24 * up(t, .5), 14 * up(t, .5), 0)), 'eyes': dict(s=(1.1, 1 - .75 * up(t, .5), 1))}), False)
    m.clip('dazed', 2.2, lambda t: add(sq(.07 * sn(t), -.07 * sn(t)), {'front': dict(r=(0, 9 * cs(t), 8 * sn(t))), 'rear': dict(r=(0, 0, -8 * sn(t))), 'head': dict(r=(8, 0, 12 * sn(t, 1, .2))), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}))

    def sing(t):  # a waltz: long pull, two short pushes, eyes closed
        k = key(t, (0, -.4), (.36, 1), (.5, .3), (.62, .8), (.76, .1), (.86, .5), (1, -.4))
        return add(sq(.03 + .13 * k, -.03 - .13 * k, -5), {'head': dict(r=(-16, 0, 14 * sn(t))), 'front': dict(r=(-4, 8 * sn(t), 0)), 'rear': dict(r=(4, 8 * sn(t), 0)), 'eyes': dict(s=(1.05, .25, 1)), 'legFL': dict(r=(-26 * up(t, 3), 0, 0)), 'tail': dict(r=(-10, 24 * sn(t), 0))})
    m.clip('sing', 2.1, sing)
    m.clip('happy', 1.05, lambda t: add(sing(t), {'body': dict(p=(0, .16 * abs(sn(t, 3)), 0))}))
    m.clip('craft', 1.05, lambda t: add(sq(.06 * sn(t, 2), -.06 * sn(t, 2)), {'front': dict(r=(10 + 12 * sn(t, 2), 0, 0)), 'head': dict(r=(14 + 12 * sn(t, 2, .1), 0, 0)), 'eyes': dict(s=(1, .7, 1))}))
    m.clip('work', 2.1, sing)
    return m
