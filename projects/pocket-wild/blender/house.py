"""Creatures 14-20, the living stains and the Silence."""
import math
import random
from kit import *  # noqa: F403
from gaits import *  # noqa: F403
from rigs import *  # noqa: F403

HOUSE = {}


def creature(fn):
    HOUSE[fn.__name__] = fn
    return fn


@creature
def cestaruga():
    """A tortoise whose shell is a wicker shopping basket, lunch included."""
    m = Model('cestaruga', ink=.017)
    m.voxel, m.tris = .042, 700
    quad_bones(m, .28, .34, -.34, .34, (0, .42, .42), (0, .5, .62), (0, .3, -.5), body=(0, .32, 0))
    m.bone('lid', (0, .72, 0), 'body')
    m.bone('handle', (0, .66, 0), 'body')
    skin, belly, straw, dark = '#9db86a', '#e6dfa4', '#dba45c', '#a86c35'
    m.ball((0, .3, 0), (.42, .13, .5), belly, 'body')
    m.caps((0, .36, .4), (0, .48, .6), .13, .11, skin, 'neck')
    m.ball((0, .56, .7), (.155, .15, .17), skin, 'head')
    m.ball((0, .51, .8), (.1, .075, .085), skin, 'head')
    for n, sx, z in (('FL', 1, .34), ('FR', -1, .34), ('BL', 1, -.34), ('BR', -1, -.34)):
        m.caps((sx * .32, .3, z), (sx * .39, .09, z + (.05 if z > 0 else -.05)), .12, .105, skin, 'leg' + n)
        for j in (-1, 0, 1):
            m.egg('leg' + n, (sx * .39 + j * .055, .045, z + .13 + (.03 if z > 0 else -.08)), (.026, .028, .03), belly, seg=6, rings=5, ink=.008)
    # woven basket: alternating light and dark cells, thick braided rim
    lt, dk = rgb(straw), rgb(dark)
    prof = [(.36, .3), (.44, .36), (.49, .45), (.5, .54), (.49, .63), (.47, .68)]
    weave = lambda p, n, c: lt if (int(math.atan2(p.x, p.z / 1.14) / TAU * 24 + 48) + int((p.y - .3) / .064)) % 2 else mix(lt, dk, .6)

    def basket(bm):
        rows, S = [], 24
        for i in range(7):
            y = .3 + .38 * i / 6
            r = next(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) for a, b in zip(prof, prof[1:]) if y <= b[1] + 1e-6)
            rows.append([bm.verts.new(V((math.sin(TAU * j / S) * r * (1.02 if (i + j) % 2 else .99), y, math.cos(TAU * j / S) * r * 1.14))) for j in range(S)])
        for a, b in zip(rows, rows[1:]):
            for j in range(S):
                bm.faces.new((a[j], b[j], b[(j + 1) % S], a[(j + 1) % S]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1][::-1])
    m.part('body', straw, basket, smooth=False, paint=weave)
    rim = [(math.sin(TAU * i / 24) * .48, .69, math.cos(TAU * i / 24) * .55) for i in range(25)]
    m.tube('body', rim, [.045 if i % 2 else .037 for i in range(25)], straw, sides=6, smooth=False)
    # checked cloth over the lunch, with things peeking out
    red, wh = rgb('#e2574c'), rgb('#fff6e8')

    def cloth(p, n, c):
        a, b = int(p.x * 11 + 50) % 2, int(p.z * 11 + 50) % 2
        return red if a and b else mix(red, wh, .5) if a or b else wh
    m.egg('lid', (0, .7, -.02), (.44, .15, .5), '#fff6e8', seg=16, rings=9, paint=cloth)
    for i in range(10):
        a = TAU * i / 10
        m.egg('lid', (math.sin(a) * .49, .65, math.cos(a) * .56), (.1, .07, .05), '#fff6e8', r3=(0, math.degrees(a), 0), seg=8, rings=5, paint=cloth, ink=.012)
    m.tube('lid', [(.2, .74, .22), (.26, .92, .3), (.3, 1.02, .35)], [.055, .06, .035], '#e3a24f', sides=8, paint=lambda p, n, c: rgb('#f7d79a') if int(p.y * 24) % 3 == 0 else c)
    m.egg('lid', (-.2, .84, .2), .09, '#d9473f', seg=10, rings=8)
    m.tube('lid', [(-.2, .92, .2), (-.18, .97, .19)], .011, '#5b3a2a', sides=5, ink=.005)
    m.egg('lid', (-.05, .83, .33), (.07, .085, .07), '#f7ead2', seg=9, rings=7)
    m.tube('handle', [(-.48, .67, 0)] + [(-.46 * math.cos(a), .7 + .42 * math.sin(a), 0) for a in [math.pi * i / 10 for i in range(11)]] + [(.48, .67, 0)], .038, straw, sides=7, smooth=False, paint=lambda p, n, c: lt if int(math.atan2(p.y - .7, p.x) * 8 + 40) % 2 else mix(lt, dk, .6))
    m.egg('handle', (0, 1.14, 0), (.055, .04, .05), '#4d8fd1', seg=8, rings=6, ink=.01)
    for sx in (-1, 1):
        m.egg('handle', (sx * .1, 1.15, 0), (.08, .055, .03), '#4d8fd1', r3=(0, 0, sx * 16), seg=8, rings=6, ink=.01)
    m.eyes('eyes', (0, .6, .82), .032, .1, yaw=34, blush=('head', .12, .515, .81, .026), tall=1)
    for sx in (-1, 1):
        m.egg('eyes', (sx * .1, .622, .81), (.042, .026, .03), skin, r3=(0, sx * 34, sx * -10), ink=0, seg=8, rings=6)
    m.tube('head', [(-.05, .485, .872), (0, .475, .885), (.05, .485, .872)], .007, '#3a4a2a', sides=4, ink=0)
    m.tube('tail', [(0, .3, -.46), (0, .28, -.6), (0, .33, -.68)], [.06, .04, .008], skin, sides=7)
    g = Quad(m, stride=20, bob=.02, low=.17, sway=6)
    lid = lambda t, n: {'lid': dict(p=(0, .02 * up(t, 2), 0), r=(2 * sn(t, 2), 0, 3 * sn(t))), 'handle': dict(r=(5 * sn(t, 1, .2), 0, 0))}
    g.all(walk=1.5, run=.8, idle=4, skip=('sleep', 'hit'), extra=lid)
    hide = {'head': dict(p=(0, -.06, -.34), s=.86), 'neck': dict(p=(0, 0, -.12))}
    m.clip('sleep', 4.2, lambda t: add(g.lie(), SHUT, hide, {'lid': dict(p=(0, .02 * sn(t), 0), s=(1, 1 + .05 * sn(t), 1))}))
    m.clip('hit', .45, lambda t: add(hide if .1 < t < .7 else {}, {'body': dict(p=(0, 0, -.1 * up(t, .5)), r=(-8 * up(t, .5), 0, 6 * up(t, .5))), 'lid': dict(p=(0, .1 * up(t, .5), 0))}), False)

    def sow(t):
        return add(g.idle(t), {'body': dict(r=(8 + 3 * sn(t, 2), 0, 4 * sn(t))), 'neck': dict(r=(26 + 14 * sn(t, 2), 0, 0)), 'lid': dict(p=(0, .1 * up(t, 2, .25), 0), r=(-14 * up(t, 2, .25), 0, 0)), 'legFL': dict(r=(-14 + 18 * sn(t, 2), 0, 0))})
    m.clip('sow', 1.6, sow)
    m.clip('work', 1.6, sow)
    return m


@creature
def ricciospillo():
    """A hedgehog wearing a tomato pincushion. Every pin has its own colour and its own idea."""
    m = Model('ricciospillo', ink=.013)
    m.voxel, m.tris = .032, 560
    quad_bones(m, .2, .16, -.2, .16, (0, .3, .22), (0, .33, .28), (0, .26, -.36), body=(0, .28, 0))
    face, red, green = '#e9c39a', '#db4338', '#4e9b57'
    m.ball((0, .29, .2), (.2, .18, .18), face, 'body')
    m.ball((0, .31, .32), (.17, .165, .15), face, 'head')
    m.caps((0, .29, .42), (0, .3, .56), .085, .035, face, 'head')
    legs(m, .2, .17, -.2, .15, .052, '#b98a62', '#8a5f45')
    # tomato: eight lobes with stitched seams
    rd, sm = rgb(red), rgb('#a82a2c')
    c0 = Vector((0, .39, -.1))
    e = Ellip(c0, 1, (-8, 0, 0))

    def tom(bm):
        S, R = 32, 10
        top, bot = bm.verts.new(V(e.m @ Vector((0, .27, 0)) + c0)), bm.verts.new(V(e.m @ Vector((0, -.2, 0)) + c0))
        rows = []
        for i in range(1, R):
            th = math.pi * i / R
            row = []
            for j in range(S):
                a = TAU * j / S
                lobe = 1 - .1 * abs(math.cos(a * 4)) ** 6
                row.append(bm.verts.new(V(e.m @ Vector((math.sin(th) ** .85 * math.cos(a) * .33 * lobe, math.cos(th) * (.28 if th < 1.57 else .24) - (.03 if i == 1 else 0), math.sin(th) ** .85 * math.sin(a) * .35 * lobe)) + c0)))
            rows.append(row)
        for j in range(S):
            k = (j + 1) % S
            bm.faces.new((top, rows[0][j], rows[0][k]))
            bm.faces.new((bot, rows[-1][k], rows[-1][j]))
            for a, b in zip(rows, rows[1:]):
                bm.faces.new((a[j], b[j], b[k], a[k]))
    m.part('body', red, tom, paint=lambda p, n, c: sm if abs(math.sin(math.atan2(p.z + .1, p.x) * 4 + math.pi / 2)) < .2 else rd)
    for i in range(6):
        a = TAU * i / 6
        d = Vector((math.cos(a), 0, math.sin(a)))
        b = Vector((0, .655, -.135))
        m.tube('body', [b, b + d * .08 + Vector((0, .02, 0)), b + d * .17 + Vector((0, -.03, 0))], [.022, .036, .004], green, sides=6, flat=.45, ink=.009, up=(0, 1, 0))
    m.tube('body', [(0, .65, -.135), (.01, .72, -.15)], [.018, .014], green, sides=6, ink=.008)
    pal = ['#ffd45a', '#5aa7e0', '#ffffff', '#8bd07a', '#f29ac0', '#a983dc']
    rnd = random.Random(3)
    k = 0
    for ring, (lat, cnt) in enumerate(((62, 5), (38, 8), (12, 9))):
        for i in range(cnt):
            a = TAU * (i + .5 * (ring % 2)) / cnt + .3
            la = math.radians(lat + rnd.uniform(-5, 5))
            d = Vector((math.cos(la) * math.cos(a), math.sin(la), math.cos(la) * math.sin(a)))
            if d.z > .66:
                continue
            b = c0 + Vector((d.x * .32, d.y * .27, d.z * .34))
            d = (d + Vector((0, .1, -.35))).normalized()
            L = rnd.uniform(.17, .24)
            pn = f'pin{k % 3}'
            if pn not in m.bones:
                m.bone(pn, c0, 'body')
            m.tube(pn, [b - d * .03, b + d * L], .0085, '#dfe6ee', sides=4, ink=.005)
            m.egg(pn, b + d * (L + .012), .03, pal[k % 6], seg=8, rings=6, ink=.008)
            k += 1
    for sx in (-1, 1):
        m.egg('head', (sx * .125, .455, .27), (.055, .055, .025), '#b98a62', r3=(0, sx * 20, 0), seg=8, rings=6, ink=.01)
    m.egg('head', (0, .312, .6), (.034, .03, .028), '#2b2034', seg=8, rings=6, ink=.006)
    m.eyes('eyes', (0, .36, .445), .028, .072, yaw=28, blush=('head', .105, .295, .425, .023))
    # a thread trails from the needle tail
    m.tube('tail', [(0, .3, -.4), (0, .34, -.62)], [.014, .01], '#dfe6ee', sides=6, ink=.007)
    m.tube('tail', [(0, .335, -.6), (.03, .24, -.66), (-.02, .12, -.7), (.05, .04, -.78), (.12, .03, -.74)], .009, '#5aa7e0', sides=5, ink=.005)
    g = Quad(m, stride=34, bob=.02, low=.1, sway=7)

    def pins(k, j=0):
        return {f'pin{i}': dict(s=1 + k, r=(j * (1 if i % 2 else -1), 0, j * (i - 1))) for i in range(3)}
    g.all(walk=.5, run=.32, skip=('sleep', 'attack', 'hit'), extra=lambda t, n: pins(.02 * sn(t, 3), 2 * sn(t, 2)))
    ball = {'head': dict(r=(58, 0, 0), p=(0, -.06, -.12)), 'body': dict(p=(0, -.08, 0), r=(8, 0, 0)), **{'leg' + n: dict(p=(0, .08, 0), s=.7) for n in LEGS}}
    m.clip('sleep', 3.6, lambda t: add(ball, SHUT, pins(-.12 + .03 * sn(t)), {'body': dict(s=(1 + .025 * sn(t), 1 + .03 * sn(t), 1))}))
    m.clip('hit', .45, lambda t: add(pins(.25 * up(t, .5), 6 * up(t, .5)), {'body': dict(p=(0, .05 * up(t, .5), -.12 * up(t, .5)), r=(-14 * up(t, .5), 0, 0)), 'eyes': dict(s=(1, 1 - .75 * up(t, .5), 1))}), False)
    m.clip('attack', .7, lambda t: add({'body': dict(p=(0, .16 * up(t, .9), .22 * key(t, (0, 0), (.35, -.4), (.55, 1), (1, 0))), r=(key(t, (0, 0), (.32, -16), (.5, 40), (.7, 20), (1, 0)), 0, 0)), 'head': dict(r=(key(t, (0, 0), (.32, 0), (.5, 26), (1, 0)), 0, 0))}, pins(key(t, (0, 0), (.32, -.2), (.5, .5), (1, 0)))), False)
    m.clip('guard', 3, lambda t: add(g.idle(t), pins(.16 + .05 * sn(t, 2)), {'head': dict(r=(-6, 30 * sn(t), 0)), 'body': dict(r=(-7, 8 * sn(t), 0))}))

    def craft(t):  # pushes the needle, draws the thread
        k = sn(t, 2)
        return add({'body': dict(r=(9 + 7 * k, 0, 0), p=(0, 0, .05 * k)), 'head': dict(r=(14 - 12 * k, 10 * sn(t), 0)), 'legFL': dict(r=(-34 + 22 * k, 0, 0), p=(0, .05 * up(t, 2), 0)), 'legFR': dict(r=(-34 - 22 * k, 0, 0), p=(0, .05 * up(t, 2, .5), 0)), 'tail': dict(r=(-16 * k, 20 * k, 0)), 'eyes': dict(s=(1, .65, 1))}, pins(.03 * k))
    m.clip('craft', 1.1, craft)
    m.clip('work', 1.1, craft)
    return m


@creature
def tostarana():
    """A frog that swallowed a toaster. Two slices of bread announce every mood."""
    m = Model('tostarana', ink=.015)
    m.voxel, m.tris = .036, 620
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .24, -.08))
    m.bone('head', (0, .4, .2), 'body')
    m.bone('eyes', (0, .62, .26), 'head')
    m.bone('jaw', (0, .36, .2), 'head')
    m.bone('tail', (.27, .5, -.1), 'body')  # lever
    m.bone('toastL', (.08, .5, -.1), 'body')
    m.bone('toastR', (-.08, .5, -.1), 'body')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('leg' + n, (sx * .26, .24, -.18), 'body')
        m.bone('foot' + n, (sx * .36, .07, -.16), 'leg' + n)
        m.bone('arm' + n, (sx * .2, .24, .24), 'body')
    skin, pale, chrome, dark = '#ee8a45', '#ffe3b0', '#c9d6e2', '#4a4458'
    m.ball((0, .33, .22), (.24, .17, .19), skin, 'head')
    m.ball((0, .28, .22), (.23, .13, .18), pale, 'body')
    m.ball((0, .26, -.08), (.27, .16, .28), skin, 'body')
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        m.ball((sx * .13, .5, .25), (.085, .085, .08), skin, 'head')
        m.caps((sx * .24, .24, -.2), (sx * .36, .2, -.02), .1, .085, skin, 'leg' + L)
        m.caps((sx * .36, .19, -.02), (sx * .36, .06, -.18), .06, .045, skin, 'foot' + L)
        m.egg('foot' + L, (sx * .37, .03, -.06), (.075, .03, .15), pale, r3=(0, sx * 16, 0), seg=10, rings=6)
        m.caps((sx * .19, .24, .25), (sx * .24, .05, .32), .05, .04, skin, 'arm' + L)
        for a in (-34, 0, 34):
            d = Vector((math.sin(math.radians(a + sx * 12)), 0, math.cos(math.radians(a + sx * 12))))
            m.egg('arm' + L, Vector((sx * .24, .025, .33)) + d * .055, (.022, .02, .032), pale, r3=(0, a + sx * 12, 0), seg=6, rings=5, ink=.008)
    # toaster: rounded chrome body, dark base, two slots, dial
    m.box('body', (0, .47, -.11), (.42, .3, .4), chrome, bevel=.075, ink=.015, smooth=True, taper=.92,
          paint=lambda p, n, c: rgb('#eef4f8') if .5 < p.y < .545 else c)
    m.box('body', (0, .325, -.11), (.45, .05, .43), dark, bevel=.02, ink=.012)
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        m.box('body', (sx * .085, .615, -.11), (.075, .02, .3), '#2b2034', bevel=0, ink=0)
        m.box('body', (sx * .085, .622, -.11), (.04, .012, .26), '#ff8a2b', bevel=0, ink=0, flag=.5)
        o = [(-.12, -.13), (.12, -.13), (.12, .05), (.145, .1), (.12, .155), (.05, .17), (-.05, .17), (-.12, .155), (-.145, .1), (-.12, .05)]
        cr, br = rgb('#f7dca6'), rgb('#b8713a')
        m.plate('toast' + L, o, .045, '#b8713a', at=(sx * .085, .57, -.11), r3=(0, 90, 0), ink=.01, paint=lambda p, n, c: cr if abs(n.x) > .8 else br)
        m.plate('toast' + L, [(x * .74, y * .74 + .005) for x, y in o], .05, '#f7dca6', at=(sx * .085, .57, -.11), r3=(0, 90, 0), ink=0)
        if sx > 0:  # butter
            m.box('toastL', (.115, .6, -.11), (.012, .05, .05), '#ffe066', bevel=0, ink=.005)
    m.box('tail', (.235, .5, -.1), (.07, .035, .06), dark, bevel=.01, ink=.009)
    m.egg('body', (-.225, .43, -.02), (.02, .035, .035), '#e2574c', seg=8, rings=6, ink=.008)
    m.egg('body', (-.225, .43, -.14), (.02, .035, .035), dark, seg=8, rings=6, ink=.008)
    m.tube('body', [(0, .4, -.31), (.02, .3, -.42), (.12, .06, -.46), (.02, .03, -.56)], .014, dark, sides=5, ink=.006)
    m.box('body', (.01, .035, -.6), (.06, .04, .06), dark, bevel=.01, ink=.007)
    m.tube('head', [(-.17, .315, .335), (-.09, .285, .405), (0, .277, .42), (.09, .285, .405), (.17, .315, .335)], .009, '#8a3a2a', sides=4, ink=0)
    for sx in (-1, 1):
        m.egg('head', (sx * .025, .365, .415), (.01, .008, .006), '#8a3a2a', ink=0, seg=5, rings=4)
    m.eyes('eyes', (0, .52, .315), .05, .13, yaw=20, blush=('head', .17, .34, .345, .03), tall=1)

    def toast(k, j=0):
        return {'toastL': dict(p=(0, k, 0), r=(j, 0, 0)), 'toastR': dict(p=(0, k * .85, 0), r=(-j, 0, 0)), 'tail': dict(p=(0, min(k, .1) - .05, 0))}

    def hop(t, H, A):
        h = up(t, 1) ** .85
        c = -cs(t)
        return add({'body': dict(p=(0, H * h, 0), r=(-10 * -c, 0, 0), s=(1, 1 + .1 * h - .12 * up(t, 1, .5), 1)), 'legL': dict(r=(A * h, 0, 0)), 'legR': dict(r=(A * h, 0, 0)), 'footL': dict(r=(A * 1.3 * h, 0, 0)), 'footR': dict(r=(A * 1.3 * h, 0, 0)), 'armL': dict(r=(30 * h, 0, 0)), 'armR': dict(r=(30 * h, 0, 0))}, toast(.06 * up(t, 1, -.12), 4 * sn(t)))
    puff = lambda t, k=1: {'head': dict(s=(1, 1 + .03 * sn(t, 2) * k, 1)), 'body': dict(s=(1 + .015 * sn(t, 2) * k, 1, 1))}
    m.clip('idle', 3, lambda t: add(puff(t), toast(.02 * up(t, 2)), {'head': dict(r=(2 * sn(t), 6 * sn(t, 1, .2), 0))}, blink(t, .3, .36, .8)))
    m.clip('walk', .7, lambda t: hop(t, .1, 34))
    m.clip('run', .5, lambda t: hop(t, .34, 62))
    m.clip('carry', .75, lambda t: hop(t, .07, 26))
    m.clip('sleep', 3.8, lambda t: add(puff(t, 1.6), SHUT, toast(-.06), {'body': dict(p=(0, -.05, 0)), 'head': dict(r=(12, 0, 6))}))
    m.clip('eat', 1.4, lambda t: add(puff(t), {'head': dict(r=(18 * up(t, 2), 0, 0), s=(1, 1 - .12 * up(t, 4), 1)), 'body': dict(r=(8, 0, 0))}))
    pop = lambda t: toast(key(t, (0, 0), (.36, -.05), (.44, .34), (.56, .4), (.74, -.02), (.8, .05), (1, 0)), key(t, (0, 0), (.44, 0), (.56, 40), (.74, 0), (1, 0)))
    m.clip('attack', .75, lambda t: add(pop(t), {'body': dict(p=(0, .16 * up(t, .8), .24 * key(t, (0, 0), (.36, -.4), (.55, 1), (1, 0))), s=(1, key(t, (0, 1), (.34, .82), (.46, 1.12), (1, 1)), 1), r=(key(t, (0, 0), (.34, 10), (.5, -12), (1, 0)), 0, 0)), 'eyes': dict(s=(1.1, key(t, (0, 1), (.34, .4), (.46, 1.2), (1, 1)), 1))}), False)
    m.clip('hit', .45, lambda t: add(toast(.16 * up(t, .5), 12 * up(t, .5)), {'body': dict(p=(0, .05 * up(t, .5), -.15 * up(t, .5)), r=(-16 * up(t, .5), 0, 6 * up(t, .5))), 'eyes': dict(s=(1, 1 - .75 * up(t, .5), 1))}), False)
    m.clip('dazed', 2.2, lambda t: add(toast(.05 + .03 * sn(t), 10 * sn(t)), {'body': dict(r=(4 * sn(t), 0, 8 * cs(t))), 'head': dict(r=(4, 8 * sn(t), 0)), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}))
    m.clip('happy', .8, lambda t: add(hop(t, .26, 50), pop(t)))
    m.clip('kindle', 1.7, lambda t: add(pop(t), {'body': dict(s=(1 + .05 * up(t, .8), key(t, (0, 1), (.36, .86), (.46, 1.1), (.7, 1), (1, 1)), 1), r=(key(t, (0, 0), (.36, 14), (.5, 6), (1, 0)), 0, 0)), 'head': dict(r=(key(t, (0, 0), (.36, 10), (.5, -16), (1, 0)), 0, 0)), 'eyes': dict(s=(1.05, key(t, (0, 1), (.34, .2), (.46, 1.2), (1, 1)), 1))}))
    m.clip('craft', 1, lambda t: add(toast(.03 * up(t, 2), 0), {'body': dict(r=(6 + 5 * sn(t, 2), 0, 0)), 'armL': dict(r=(-50 + 40 * sn(t, 2), 0, 0), p=(0, .1, .03)), 'armR': dict(r=(-50 - 40 * sn(t, 2), 0, 0), p=(0, .1, .03)), 'head': dict(r=(8, 8 * sn(t), 0))}))
    m.clip('work', 1.7, lambda t: hop(t * 2 % 1, .06, 20))
    return m


@creature
def librellula():
    """A dragonfly with an open book for wings and a ribbon bookmark for a tail."""
    m = Model('librellula', ink=.012)
    m.voxel, m.tris = .03, 420
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .55, .05))
    m.bone('head', (0, .62, .26), 'body')
    m.bone('eyes', (0, .66, .36), 'head')
    m.bone('tail', (0, .54, -.12), 'body')
    m.bone('tail2', (0, .5, -.42), 'tail')
    m.bone('tail3', (0, .44, -.7), 'tail2')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('wing' + n, (sx * .035, .66, .02), 'body')
        m.bone('page' + n, (sx * .035, .67, .0), 'body')
        m.bone('arm' + n, (sx * .07, .48, .12), 'body')
    teal, pale, cover, gold = '#3fa79b', '#c9f0d8', '#b23a55', '#f1c658'
    m.ball((0, .56, .05), (.095, .105, .17), teal, 'body')
    m.ball((0, .64, .3), (.105, .1, .095), pale, 'head')
    tl, dk = rgb(teal), rgb('#2c7f86')
    m.painter = lambda p, n, c: dk if p.z < .2 and int(p.z * 22 + 40) % 2 else c
    # spine and open covers; a second leaf of pages flaps out of step
    m.tube('body', [(0, .665, -.22), (0, .665, .26)], .028, cover, sides=7, ink=.01)
    lines = rgb('#8fa3c4')
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        tilt = sx * 24
        m.box('wing' + L, (sx * .3, .79, .03), (.56, .022, .54), cover, r3=(0, 0, tilt), bevel=.008, ink=.013)
        m.box('wing' + L, (sx * .29, .812, .03), (.5, .04, .48), '#fff8ea', r3=(0, 0, tilt), bevel=.006, ink=0)
        for z in (-.24, .29):
            m.box('wing' + L, (sx * .535, .895, z), (.09, .028, .06), gold, r3=(0, 0, tilt), bevel=.004, ink=.007)
        for j in range(5):
            m.box('wing' + L, (sx * (.3 - .03 * (j == 4)), .84, .17 - j * .075), (.36 - .1 * (j == 4), .004, .018), '#8fa3c4', r3=(0, 0, tilt), bevel=0, ink=0)
        def leaf(bm, sx=sx):
            pr = [(0, 0), (.14, .13), (.28, .21), (.42, .24), (.5, .23)]
            a = [[bm.verts.new(V((sx * (x + .03), .69 + y, z))) for x, y in pr] for z in (.25, -.19)]
            for i in range(4):
                bm.faces.new((a[0][i], a[0][i + 1], a[1][i + 1], a[1][i]))
                q = [bm.verts.new(v.co + Vector((0, 0, -.006))) for v in (a[0][i], a[1][i], a[1][i + 1], a[0][i + 1])]
                bm.faces.new(q)
        m.part('page' + L, '#fffdf4', leaf, smooth=False, ink=.006, paint=lambda p, n, c: lines if int(p.z * 30 + 60) % 3 == 0 and .1 < abs(p.x) < .44 else c)
        m.tube('head', [(sx * .03, .73, .33), (sx * .07, .83, .37), (sx * .12, .86, .42)], [.009, .008, .008], '#2c7f86', sides=5, ink=.005)
        m.egg('head', (sx * .125, .865, .425), .02, gold, seg=7, rings=5, ink=.006)
        for j, z in enumerate((.17, .1, .02)):
            m.tube('arm' + L, [(sx * .06, .5, z), (sx * .13, .43, z + .04), (sx * .11, .35, z + .07)], [.014, .012, .007], '#2c7f86', sides=5, ink=.006)
        # half-moon reading glasses
        c = Vector((sx * .075, .63, .4))
        m.tube('head', [c + Vector((math.cos(a) * .052, math.sin(a) * .052, -abs(math.cos(a)) * .014)) for a in [TAU * i / 10 for i in range(11)]], .0075, gold, sides=5, ink=.004)
    m.tube('head', [(-.024, .635, .402), (.024, .635, .402)], .007, gold, sides=4, ink=0)
    m.eyes('eyes', (0, .65, .372), .043, .072, yaw=26, tall=1.1, blush=('head', .09, .585, .355, .018))
    m.tube('head', [(-.02, .575, .385), (0, .568, .39), (.02, .575, .385)], .005, '#2b2440', sides=4, ink=0)
    # ribbon tail, forked at the end
    rib = '#e2574c'
    for b, pts, w in (('tail', [(0, .54, -.1), (0, .52, -.42)], (.05, .042)), ('tail2', [(0, .52, -.4), (0, .45, -.72)], (.042, .038))):
        m.tube(b, pts, list(w), teal if b == 'tail' else '#2c7f86', sides=7, ink=.01)
    m.plate('tail3', [(-.055, 0), (.055, 0), (.062, .3), (0, .22), (-.062, .3)], .014, rib, at=(0, .455, -.68), r3=(-104, 0, 0), ink=.01)
    m.plate('tail3', [(-.055, 0), (.055, 0), (.055, .04), (-.055, .04)], .022, gold, at=(0, .452, -.72), r3=(-104, 0, 0), ink=0)

    def fly(t, k, A, base=0, pit=0, bob=.03):
        f, p = A * sn(t, k), A * .9 * sn(t, k, -.18)
        return {'wingL': dict(r=(0, 0, base + f)), 'wingR': dict(r=(0, 0, -base - f)), 'pageL': dict(r=(0, 0, base + p + 5)), 'pageR': dict(r=(0, 0, -base - p - 5)), 'body': dict(p=(0, -bob * sn(t, k, .05) if k < 4 else bob * sn(t), 0), r=(pit, 0, 3 * sn(t))), 'head': dict(r=(-pit * .7, 6 * sn(t), 0)),
                'tail': dict(r=(6 * sn(t, 1, .2) + pit * .3, 5 * sn(t), 0)), 'tail2': dict(r=(9 * sn(t, 1, .05), 8 * sn(t, 1, .85), 0)), 'tail3': dict(r=(14 * sn(t, 2, .9), 12 * sn(t, 1, .7), 0))}
    m.clip('idle', 1.6, lambda t: add(fly(t, 4, 17), blink(t, .4)))
    m.clip('walk', .8, lambda t: fly(t, 3, 24, 0, 10))
    m.clip('run', .5, lambda t: fly(t, 2, 34, 4, 22, .05))
    m.clip('carry', .8, lambda t: fly(t, 3, 26, 4, 4))
    m.clip('sleep', 4, lambda t: add(fly(t, 1, 2, 58), SHUT, {'body': dict(p=(0, -.36, 0), r=(6, 0, 0)), 'head': dict(r=(18, 0, 0)), 'tail': dict(r=(18, 0, 0)), 'armL': dict(r=(0, 0, 24)), 'armR': dict(r=(0, 0, -24))}))
    m.clip('eat', 1.4, lambda t: add(fly(t, 4, 15), {'body': dict(r=(20, 0, 0), p=(0, -.12, 0)), 'head': dict(r=(18 + 12 * sn(t, 4), 0, 0))}))
    m.clip('attack', .7, lambda t: add(fly(t, 1, 0, key(t, (0, 0), (.35, 56), (.5, -26), (1, 0))), {'body': dict(r=(key(t, (0, 0), (.35, -28), (.5, 16), (1, 0)), 0, 0), p=(0, .1 * up(t, .7), .2 * key(t, (0, 0), (.35, -1), (.5, 1), (1, 0))))}), False)
    m.clip('hit', .45, lambda t: add(fly(t, 2, 20), {'body': dict(r=(-24 * up(t, .5), 20 * up(t, .5), 16 * up(t, .5)), p=(0, 0, -.2 * up(t, .5))), 'eyes': dict(s=(1, 1 - .7 * up(t, .5), 1))}), False)
    m.clip('dazed', 2.2, lambda t: add(fly(t, 5, 12, -8), {'body': dict(r=(6 * sn(t), 0, 12 * cs(t)), p=(0, -.12, 0)), 'head': dict(r=(10, 10 * sn(t), 0)), 'eyes': dict(s=(1, .6, 1))}))
    m.clip('happy', .9, lambda t: add(fly(t, 3, 30), {'body': dict(r=(0, 360 * smooth(t), 0), p=(0, .2 * up(t, .5), 0)), 'eyes': dict(s=(1.1, .35, 1))}))
    m.clip('craft', 1.5, lambda t: add(fly(t, 3, 12, 8), {'body': dict(r=(24, 0, 0), p=(0, -.08, .04)), 'head': dict(r=(8, 24 * key(t, (0, -1), (.7, 1), (.8, 1), (1, -1)), 0)), 'armL': dict(r=(-30 + 26 * sn(t, 4), 0, 0)), 'armR': dict(r=(-30 - 26 * sn(t, 4), 0, 0)), 'pageR': dict(r=(0, 0, 60 * up(t, .5) * (t > .7)))}))
    sow = lambda t: add(fly(t, 3, 26, 6), {'body': dict(r=(10, 16 * sn(t), 14 * sn(t)))})
    m.clip('sow', 1.4, sow)
    m.clip('work', 1.4, sow)
    return m


@creature
def lampadipo():
    """An octopus grown into a brass chandelier. It lights its arms one at a time."""
    m = Model('lampadipo', ink=.017)
    m.voxel, m.tris = .046, 620
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .75, 0))
    m.bone('head', (0, .85, 0), 'body')
    m.bone('eyes', (0, .98, .3), 'head')
    m.bone('tail', (0, 1.42, 0), 'head')
    plum, light, brass = '#8d4a9e', '#c98ad6', '#eab94c'
    m.ball((0, 1.12, -.03), (.34, .33, .33), plum, 'head')
    m.ball((0, .88, 0), (.31, .2, .3), plum, 'head')
    lt = rgb(light)
    sp = [(.2, 1.36, .12, .07), (-.22, 1.26, .14, .055), (.27, 1.2, -.14, .07), (-.12, 1.4, -.12, .06), (-.3, 1.08, -.1, .055), (.05, 1.2, -.34, .08), (-.06, 1.38, .16, .035)]
    m.painter = lambda p, n, c: lt if any((p - Vector(q[:3])).length < q[3] for q in sp) else c
    # brass ring, ceiling rose worn as a hat
    m.lathe('body', (0, .72, 0), [(.3, -.03), (.36, 0), (.3, .05), (.25, .06)], brass, sides=18, cap=False)
    m.lathe('body', (0, .52, 0), [(.001, 0), (.05, .02), (.08, .08), (.05, .13), (.1, .18), (.24, .21)], brass, sides=12)
    m.lathe('tail', (0, 1.42, -.03), [(.19, -.03), (.15, .03), (.06, .07), (.035, .13), (.001, .14)], brass, sides=14)
    m.tube('tail', [Vector((0, 1.6 + .05 * math.sin(a), -.03 + .05 * math.cos(a))) for a in [TAU * i / 10 for i in range(11)]], .017, brass, sides=6, ink=.009)
    N = 8
    for i in range(N):
        a = TAU * (i + .5) / N
        d = Vector((math.sin(a), 0, math.cos(a)))
        b, e = f'arm{i}', f'tip{i}'
        base, mid = d * .22 + Vector((0, .74, 0)), d * .52 + Vector((0, .5, 0))
        m.bone(b, base, 'body')
        m.bone(e, mid, b)
        pts = [base, d * .36 + Vector((0, .58, 0)), mid, d * .68 + Vector((0, .56, 0)), d * .74 + Vector((0, .72, 0))]
        bn = lambda p, b=b, e=e, d=d: (lambda k: [(b, 1 - k), (e, k)] if 0 < k < 1 else [(e if k >= 1 else b, 1)])(max(0, min(1, (Vector(p).dot(d) - .44) / .14)))
        m.tube(b, pts, [.095, .075, .058, .048, .042], plum, sides=8, bend=bn, ink=.014, paint=lambda p, n, c: lt if n.y < -.55 else c)
        top = d * .74 + Vector((0, .74, 0))
        m.lathe(e, top, [(.04, -.02), (.095, .01), (.1, .03), (.05, .035), (.042, .07)], brass, sides=10, ink=.011)
        m.lathe(e, top + Vector((0, .06, 0)), [(.038, 0), (.036, .12), (.001, .13)], '#fff4dc', sides=8, ink=.009)
        m.bone(f'fl{i}', top + Vector((0, .19, 0)), e)
        m.lathe(f'fl{i}', top + Vector((0, .18, 0)), [(.001, 0), (.038, .035), (.03, .08), (.001, .15)], '#ffd65a', sides=7, ink=0, flag=.5, paint=lambda p, n, c, y=top.y: rgb('#fff6c8') if p.y < y + .25 else rgb('#ffb038'))
        m.egg(e, d * .57 + Vector((0, .42, 0)), (.022, .045, .022), '#cfefff', seg=6, rings=5, ink=.008, flag=.8, smooth=False)
    m.eyes('eyes', (0, .96, .3), .052, .125, yaw=22, blush=('head', .2, .87, .27, .035))
    m.egg('head', (0, .86, .305), (.03, .034, .02), '#5a2a68', ink=0, seg=8, rings=6)

    def ar(f, g=None, fl=None):
        """f(i) lifts an arm, g(i) curls its tip, fl(i) flame size."""
        o = {}
        for i in range(N):
            a = TAU * (i + .5) / N
            ax = (math.cos(a), 0, -math.sin(a))
            o[f'arm{i}'] = dict(r=about(ax, -f(i)))
            o[f'tip{i}'] = dict(r=about(ax, -(g(i) if g else 0)))
            o[f'fl{i}'] = dict(s=fl(i) if fl else 1)
        return o
    fk = lambda t, k=1: (lambda i: k * (1 + .14 * sn(t, 4, i * .37)))
    m.clip('idle', 2.8, lambda t: add(ar(lambda i: 4 * sn(t, 1, i / 8), lambda i: 5 * sn(t, 1, i / 8 - .15), fk(t)), {'body': dict(p=(0, .03 * sn(t), 0)), 'head': dict(s=(1 - .015 * sn(t), 1 + .02 * sn(t), 1), r=(0, 7 * sn(t, 1, .2), 0))}, blink(t, .3, .75)))

    def jet(t, A, pit, k=1):
        s_ = sn(t)
        return add(ar(lambda i: -A * .5 + A * s_, lambda i: A * .8 * sn(t, 1, -.16), fk(t, k)), {'body': dict(p=(0, .07 * sn(t, 1, .2), 0), r=(pit, 0, 0)), 'head': dict(s=(1 + .05 * s_, 1 - .06 * s_, 1 + .05 * s_), r=(-pit * .5, 0, 0))})
    m.clip('walk', 1.1, lambda t: jet(t, 13, 6))
    m.clip('run', .62, lambda t: jet(t, 22, 18))
    m.clip('carry', 1.1, lambda t: jet(t, 10, 2))
    m.clip('sleep', 4, lambda t: add(ar(lambda i: -14 + 2 * sn(t), lambda i: 20, fk(t, .25)), SHUT, {'body': dict(p=(0, -.2, 0)), 'head': dict(r=(6, 0, 10), s=(1 + .03 * sn(t), 1 + .03 * sn(t), 1))}))
    m.clip('eat', 1.5, lambda t: add(ar(lambda i: 20 * up(t, 2) if i in (0, 7) else 3 * sn(t, 1, i / 8), lambda i: 70 if i in (0, 7) else 0, fk(t)), {'head': dict(r=(8 + 6 * sn(t, 4), 0, 0))}))
    m.clip('attack', .85, lambda t: add(ar(lambda i: key(t, (0, 0), (.36, 46), (.52, -30), (1, 0)), lambda i: key(t, (0, 0), (.36, 30), (.55, -34), (1, 0)), lambda i: key(t, (0, 1), (.36, .5), (.52, 2.2), (1, 1))), {'body': dict(p=(0, key(t, (0, 0), (.36, .26), (.52, -.2), (1, 0)), 0), r=(0, 60 * key(t, (0, 0), (.36, -.4), (.6, 1), (1, 0)), 0))}), False)
    m.clip('hit', .45, lambda t: add(ar(lambda i: 24 * up(t, .5), lambda i: 20 * up(t, .5), lambda i: 1 - .6 * up(t, .5)), {'body': dict(r=(-20 * up(t, .5), 0, 9 * up(t, .5)), p=(0, 0, -.18 * up(t, .5))), 'eyes': dict(s=(1, 1 - .75 * up(t, .5), 1))}), False)
    m.clip('dazed', 2.2, lambda t: add(ar(lambda i: -8 + 9 * sn(t, 1, i / 4), lambda i: 10 * sn(t, 1, i / 4), fk(t, .5)), {'body': dict(r=(6 * sn(t), 0, 11 * cs(t)), p=(0, -.1, 0)), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}))
    m.clip('happy', 1, lambda t: add(ar(lambda i: 24 * sn(t, 2, i / 2), lambda i: 20 * sn(t, 2, i / 2), fk(t, 1.4)), {'body': dict(r=(0, 360 * t, 0), p=(0, .16 * abs(sn(t)), 0)), 'eyes': dict(s=(1.1, .35, 1))}))
    m.clip('kindle', 2, lambda t: add(ar(lambda i: 26 * max(0, 1 - abs(((t * 8 - i) % 8) - 1)) + (-20 if i in (0, 7) else 0), lambda i: -26 if i in (0, 7) else 0, lambda i: .8 + 1.1 * max(0, 1 - ((t * 8 - i) % 8) / 3)), {'body': dict(r=(12, 0, 0), p=(0, -.04 + .02 * sn(t, 2), .05)), 'head': dict(r=(-6, 8 * sn(t), 0))}))
    m.clip('guard', 4, lambda t: add(ar(lambda i: 14, lambda i: 6 * sn(t, 1, i / 8), fk(t, 1.25)), {'body': dict(r=(0, 40 * sn(t), 0), p=(0, .1 + .02 * sn(t, 2), 0))}))
    m.clip('work', 1.1, lambda t: jet(t, 10, 2))
    return m


@creature
def aquirazza():
    """A ray sewn as a kite: crossed spars, four coloured quarters, bows down the string."""
    m = Model('aquirazza', ink=.018)
    m.voxel, m.tris = .05, 420
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .34, 0))
    m.bone('head', (0, .36, .5), 'body')
    m.bone('eyes', (0, .44, .66), 'head')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('wing' + n, (sx * .22, .34, .05), 'body')
        m.bone('tip' + n, (sx * .75, .42, .02), 'wing' + n)
    for i in range(5):
        m.bone(f'tail{i or ""}', (0, .34 + .02 * i, -.78 - .3 * i), 'body' if i == 0 else f'tail{(i - 1) or ""}')
    A, B, C, D, cream, wood = '#ef6f6c', '#ffc95a', '#4fb3ae', '#5f7fd0', '#fff6e6', '#b9814c'
    m.ball((0, .34, .12), (.24, .12, .5), D, 'body')
    m.ball((0, .36, .56), (.2, .12, .2), D, 'head')
    ca, cb, cc, cd, cw = map(rgb, (A, B, C, D, cream))

    # kite sail: a curved diamond with a rim, two sided
    def quarter(p):
        if p.z > .05:
            return ca if p.x > 0 else cb
        return cc if p.x > 0 else cd
    T_, BK, W = .92, -.82, 1.34

    def sail(bm):
        n, rows = 8, []
        for i in range(-n, n + 1):
            x = i / n * W
            u = min(1, abs(x) / W)
            zf, zb = T_ * (1 - u) ** .85 + .02, BK * (1 - u) ** .8 + .02
            row = []
            for j in range(7):
                v = j / 6
                z = zf + (zb - zf) * v
                y = .36 + .3 * u ** 1.5 + .07 * math.sin(v * math.pi) * (1 - u)
                row.append((x, y, z))
            rows.append(row)
        for off, fl in ((.028, 0), (-.028, 1)):
            vs = [[bm.verts.new(V((x, y + off * (1 - abs(x) / W * .7), z))) for x, y, z in r] for r in rows]
            for a, b in zip(vs, vs[1:]):
                for j in range(6):
                    f = (a[j], b[j], b[j + 1], a[j + 1])
                    bm.faces.new(f[::-1] if fl else f)
            if fl == 0:
                keep = vs
        for a, b in ((keep, vs),):
            for r0, r1, q0, q1 in zip(a, a[1:], b, b[1:]):
                bm.faces.new((r1[0], r0[0], q0[0], q1[0]))
                bm.faces.new((r0[-1], r1[-1], q1[-1], q0[-1]))
    wb = lambda p: (lambda u, L: [('body', 1)] if u < .18 else [('body', 1 - (u - .18) / .2), ('wing' + L, (u - .18) / .2)] if u < .38 else [('wing' + L, 1)] if u < .68 else [('wing' + L, 1 - (u - .68) / .3), ('tip' + L, (u - .68) / .3)] if u < .98 else [('tip' + L, 1)])(abs(p.x), 'L' if p.x > 0 else 'R')

    def pnt(p, n, c):
        u = abs(p.x) / W
        if n.y < -.2:
            return mix(quarter(p), cw, .65)
        zf, zb = T_ * max(0, 1 - u) ** .85, BK * max(0, 1 - u) ** .8
        if p.z > zf - .1 or p.z < zb + .1:
            return cw
        return quarter(p)
    m.part('body', cream, sail, bend=wb, paint=pnt, smooth=True)
    m.tube('body', [(0, .47, .8), (0, .49, .3), (0, .47, -.3), (0, .4, -.8)], .022, wood, sides=6, ink=.01)
    m.tube('body', [(sx * x * W, .4 + .3 * x ** 1.5 + .07 * (1 - x), .06) for sx, x in ((-1, .97), (-1, .7), (-1, .4), (1, 0), (1, .4), (1, .7), (1, .97))], .02, wood, sides=6, ink=.01, bend=wb)
    m.egg('body', (0, .495, .06), (.055, .03, .055), '#fff6e6', seg=9, rings=6, ink=.01)
    for sx in (-1, 1):  # head fins like curled paper corners
        m.tube('head', [(sx * .14, .37, .74), (sx * .17, .36, .9), (sx * .11, .34, 1.0)], [.06, .045, .012], D, sides=7, flat=.6)
        m.egg('tip' + ('L' if sx > 0 else 'R'), (sx * W, .68, .02), .045, B if sx > 0 else A, seg=8, rings=6, ink=.01)
    m.eyes('eyes', (0, .455, .68), .042, .125, yaw=34, blush=('head', .165, .39, .69, .03))
    m.tube('head', [(-.05, .31, .755), (0, .3, .765), (.05, .31, .755)], .008, '#2b2440', sides=4, ink=0)
    for i in range(5):
        b = f'tail{i or ""}'
        p0, p1 = Vector((0, .36 + .02 * i, -.76 - .3 * i)), Vector((0, .38 + .02 * i, -1.08 - .3 * i))
        m.tube(b, [p0, p1], .013, cream, sides=5, ink=.007)
        col = (A, B, C, D, A)[i]
        for sx in (-1, 1):
            m.lathe(b, p1.lerp(p0, .3) + Vector((sx * .055, 0, 0)), [(.012, -.05), (.05, .045), (.012, .05)], col, r3=(0, 0, -sx * 90), sides=6, smooth=False, ink=.008)

    def fl(t, A, k=1, pit=0, base=0, roll=0, tw=14):
        o = {'body': dict(p=(0, -.06 * A / 20 * sn(t, k, .02), 0), r=(pit + 3 * sn(t, k, .2), 0, roll)), 'head': dict(r=(-pit * .5, 0, 0))}
        w, q = base + A * sn(t, k), A * 1.1 * sn(t, k, -.17)
        o.update(wingL=dict(r=(0, 0, w)), wingR=dict(r=(0, 0, -w)), tipL=dict(r=(0, 0, q)), tipR=dict(r=(0, 0, -q)))
        for i in range(5):
            o[f'tail{i or ""}'] = dict(r=(tw * .5 * sn(t, 1, -.1 * i), tw * sn(t, 1, .1 - .14 * i), 0))
        return o
    m.clip('idle', 2.6, lambda t: add(fl(t, 12), blink(t, .3, .8)))
    m.clip('walk', 1.3, lambda t: fl(t, 18, 1, 3))
    m.clip('run', .85, lambda t: fl(t, 27, 1, 9, 4, 0, 18))
    m.clip('carry', 1.3, lambda t: fl(t, 16, 1, 0))
    m.clip('sleep', 4.4, lambda t: add(fl(t, 3, 1, 0, -20, 0, 4), SHUT, {'body': dict(p=(0, -.2, 0)), 'head': dict(r=(10, 0, 0))}))
    m.clip('eat', 1.5, lambda t: add(fl(t, 10, 1, 18), {'head': dict(r=(14 + 10 * sn(t, 4), 0, 0))}))
    m.clip('attack', .75, lambda t: add(fl(t, 0, 1, key(t, (0, 0), (.35, -26), (.55, 14), (1, 0)), key(t, (0, 0), (.35, 46), (.52, -34), (1, 0))), {'body': dict(p=(0, .1 * up(t, .8), .4 * key(t, (0, 0), (.35, -.6), (.55, 1), (1, 0)))), 'tail': dict(r=(key(t, (0, 0), (.35, 30), (.6, -60), (1, 0)), 0, 0))}), False)
    m.clip('hit', .45, lambda t: add(fl(t, 0, 1, 0, 30 * up(t, .5)), {'body': dict(r=(-20 * up(t, .5), 0, 18 * up(t, .5)), p=(0, 0, -.2 * up(t, .5))), 'eyes': dict(s=(1, 1 - .75 * up(t, .5), 1))}), False)
    m.clip('dazed', 2.2, lambda t: add(fl(t, 7, 2, 0, -8), {'body': dict(r=(6 * sn(t), 0, 15 * cs(t)), p=(0, -.12, 0)), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}))
    m.clip('happy', 1.2, lambda t: add(fl(t, 20, 2), {'body': dict(r=(0, 0, 360 * smooth(t)), p=(0, .3 * up(t, .5), 0)), 'eyes': dict(s=(1.1, .35, 1))}))
    water = lambda t: add(fl(t, 24, 2, 14, 6), {'body': dict(r=(0, 18 * sn(t), 16 * sn(t)))})
    m.clip('water', 1.7, water)
    m.clip('work', 1.7, water)
    return m


@creature
def organodrago():
    """A dragon with the parish organ on its back: ranked pipes, keyboard throat, bellows wings."""
    m = Model('organodrago', ink=.026)
    m.voxel, m.tris = .078, 1300
    quad_bones(m, .82, .52, -.6, .4, (0, 1.42, .72), (0, 2.05, 1.18), (0, 1.02, -.9), body=(0, 1.05, 0), shin=.42)
    m.bone('jaw', (0, 1.95, 1.3), 'head')
    for i in range(1, 4):
        m.bone(f'tail{i + 1}', (0, .96 - .14 * i, -.9 - .44 * i), 'tail' if i == 1 else f'tail{i}')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('wing' + n, (sx * .4, 1.5, .28), 'body')
        m.bone('tip' + n, (sx * 1.3, 1.95, .1), 'wing' + n)
    scale, belly, brass, wood = '#5b4a8c', '#e9d7b8', '#e8b64c', '#7a4a34'
    m.ball((0, 1.12, .28), (.5, .5, .56), scale, 'body')
    m.ball((0, 1.08, -.45), (.48, .46, .56), scale, 'body')
    m.caps((0, 1.32, .6), (0, 1.98, 1.06), .32, .2, scale, 'neck')
    m.ball((0, 2.14, 1.2), (.28, .25, .29), scale, 'head')
    m.caps((0, 2.1, 1.36), (0, 2.05, 1.72), .18, .14, scale, 'head')
    pts = [(0, 1.02, -.86), (0, .82, -1.34), (0, .66, -1.78), (0, .56, -2.2), (0, .62, -2.55)]
    for i in range(4):
        r = [.33, .24, .17, .1, .05]
        m.caps(pts[i], pts[i + 1], r[i], r[i + 1], scale, 'tail' if i == 0 else f'tail{i + 1}')
    for n, sx, z in (('FL', 1, .52), ('FR', -1, .52), ('BL', 1, -.6), ('BR', -1, -.6)):
        x = sx * .42
        m.caps((x * .9, 1.0, z), (x * 1.05, .46, z + .05), .25 if n[0] == 'B' else .21, .14, scale, 'leg' + n)
        m.caps((x * 1.05, .44, z + .04), (x * 1.05, .14, z), .14, .13, scale, 'shin' + n)
        m.egg('shin' + n, (x * 1.05, .085, z + .1), (.17, .085, .22), scale, seg=10, rings=6)
        for j in (-1, 0, 1):
            m.tube('shin' + n, [(x * 1.05 + j * .095, .1, z + .26), (x * 1.05 + j * .105, .025, z + .37)], [.045, .008], brass, sides=6, ink=.012)
    bl = rgb(belly)
    li = rgb('#7f6bb8')
    m.painter = lambda p, n, c: (bl if n.y < -.45 and p.y > .6 else li if int(p.z * 7 + 60) % 3 == 0 and n.y > .3 and p.z < .6 else c)
    # organ case on the back and three ranks of pipes, tallest in the middle
    m.box('body', (0, 1.55, -.2), (.86, .3, .98), wood, bevel=.05, taper=.92)
    m.box('body', (0, 1.7, -.2), (.86, .05, .98), brass, bevel=.012, ink=.014)
    st, hi = rgb('#d7dfe8'), rgb('#ffffff')
    for row, z in enumerate((.12, -.2, -.52)):
        for i in range(-3, 4):
            if row != 1 and abs(i) == 3:
                continue
            H = (1.0 if row == 1 else .72) * (1 - .1 * abs(i)) + .08
            r = .056 - .004 * abs(i)
            x = i * .118
            y0 = 1.68
            m.lathe('body', (x, y0, z), [(r * .45, 0), (r, .13), (r, H), (r * .72, H), (r * .72, H - .08)], '#d7dfe8', sides=9, cap=False, ink=.012, paint=lambda p, n, c, x=x: hi if p.x - x > .01 and n.z > .2 else st)
            m.box('body', (x, y0 + .2, z + r * .9), (r * 1.1, .05, .02), '#2b2440', bevel=0, ink=0)
            m.lathe('body', (x, y0 + H * .62, z), [(r + .003, -.012), (r + .008, 0), (r + .003, .012)], brass, sides=9, cap=False, ink=0)
    # keyboard down the chest
    for i in range(9):
        t = i / 8
        p = Vector((0, 1.08, .83)).lerp(Vector((0, 1.72, 1.19)), t)
        p.z += .035 - .1 * (t - .5) ** 2
        b = 'body' if t < .25 else 'neck'
        m.box(b, p, (.3, .062, .05), '#fffdf4', r3=(-28, 0, 0), bevel=.008, ink=.009)
        if i % 7 not in (2, 6):
            m.box(b, p + Vector((.06, .035, .02)), (.16, .03, .05), '#2b2440', r3=(-28, 0, 0), bevel=.004, ink=0)
    # head: pipe horns, music-stand brow, teeth
    for sx in (-1, 1):
        for k, (dx, L) in enumerate(((.1, .5), (.19, .36))):
            a = Vector((sx * dx, 2.32, 1.1))
            d = Vector((sx * (.12 + .2 * k), .62, -.72)).normalized()
            m.tube('head', [a - d * .06, a + d * L * .85], [.04, .048], '#d7dfe8', sides=8, ink=.012)
            m.lathe('head', a + d * L * .85, [(.048, 0), (.085, .09), (.07, .09), (.03, .02)], brass, r3=(-49, sx * (9 + 14 * k), 0), sides=9, cap=False, ink=.012)
        m.egg('head', (sx * .07, 2.16, 1.83), (.028, .022, .02), '#2b2440', ink=0, seg=6, rings=5)
        m.tube('head', [(sx * .1, 2.0, 1.76), (sx * .105, 1.92, 1.77)], [.026, .004], '#fffaf0', sides=6, ink=.008)
        m.egg('head', (sx * .3, 2.2, 1.04), (.13, .07, .035), '#7f6bb8', r3=(0, sx * 40, sx * 22), seg=8, rings=6, ink=.014)
    m.caps((0, 1.93, 1.34), (0, 1.92, 1.62), .12, .095, belly, 'jaw')
    m.eyes('eyes', (0, 2.2, 1.4), .055, .17, yaw=38, col='#241433', blush=('head', .2, 2.05, 1.42, .045))
    for sx in (-1, 1):
        m.egg('eyes', (sx * .172, 2.248, 1.392), (.075, .035, .05), scale, r3=(0, sx * 38, sx * -16), ink=0, seg=9, rings=6)
    # bellows wings: brass struts, pleated leather
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        root, el, tip = Vector((sx * .38, 1.5, .28)), Vector((sx * 1.3, 1.97, .16)), Vector((sx * 2.15, 1.72, -.1))
        wbend = lambda p, L=L: (lambda k: [('wing' + L, 1)] if k <= 0 else [('tip' + L, 1)] if k >= 1 else [('wing' + L, 1 - k), ('tip' + L, k)])((abs(p.x) - 1.2) / .2)
        m.tube('wing' + L, [root, el], [.075, .05], brass, sides=7)
        m.tube('tip' + L, [el, tip], [.05, .02], brass, sides=7)
        m.egg('tip' + L, el, .075, wood, seg=9, rings=7)

        def web(bm, root=root, el=el, tip=tip):
            top = []
            n = 12
            for i in range(n + 1):
                t = i / n
                top.append(root.lerp(el, t * 2) if t < .5 else el.lerp(tip, t * 2 - 1))
            rows = []
            for i, p in enumerate(top):
                t = i / n
                dep = (.95 - .55 * t) * (1 - .1 * (i % 2 == 0))
                zz = .06 if i % 2 else -.06
                rows.append([p + Vector((0, -.02 + zz * .5 * k, -dep * k)) + Vector((0, -.28 * k * k, 0)) + Vector((0, zz * k, 0)) for k in (0, .34, .68, 1)])
            for off in (.008, -.008):
                vs = [[bm.verts.new(V(q + Vector((0, off, 0)))) for q in r] for r in rows]
                for a, b in zip(vs, vs[1:]):
                    for j in range(3):
                        f = (a[j], b[j], b[j + 1], a[j + 1])
                        bm.faces.new(f if off > 0 else f[::-1])
        m.part('wing' + L, '#c8586a', web, smooth=False, ink=0, bend=wbend, paint=lambda p, n, c: rgb('#c8586a') if int(abs(p.x) * 6.7) % 2 else rgb('#e98a7c'))
    m.lathe('tail4', (0, .6, -2.52), [(.05, 0), (.14, .2), (.115, .2), (.03, .04)], brass, r3=(-76, 0, 0), sides=10, cap=False)
    g = Quad(m, stride=20, bob=.05, low=.5, two=True, sway=3)

    def wings(a, b=0):
        return {'wingL': dict(r=(0, 0, a)), 'wingR': dict(r=(0, 0, -a)), 'tipL': dict(r=(0, 0, b)), 'tipR': dict(r=(0, 0, -b))}
    FOLD = {'wingL': dict(r=(0, 62, 26)), 'wingR': dict(r=(0, -62, -26)), 'tipL': dict(r=(0, 34, -58)), 'tipR': dict(r=(0, -34, 58))}
    tl = lambda t, A=8: {f'tail{i or ""}': dict(r=(2, A * sn(t, 1, -.12 * i), 0)) for i in (0, 2, 3, 4)}
    ex = lambda t, n: add(tl(t), wings(-8 - 34 * sn(t), -26 * sn(t, 1, -.16)) if n == 'run' else wings(24 * sn(t, 2), 20 * sn(t, 2, -.2)) if n == 'happy' else FOLD, {'jaw': dict(r=(4 + 3 * sn(t), 0, 0))})
    g.all(walk=1.3, run=.8, idle=4, skip=('attack',), extra=ex)

    def roar(t, a=.34, b=.8):
        k = key(t, (0, 0), (a * .8, -1), (a + .1, 1), (b, 1), (1, 0))
        o = max(0, k)
        return add(tl(t), {'body': dict(r=(-10 * o + 5 * min(0, k), 0, 0), s=(1 + .05 * max(0, -k), 1 + .03 * max(0, -k), 1)), 'neck': dict(r=(22 * k, 0, 0)), 'head': dict(r=(-16 * o, 0, 2.5 * sn(t, 9) * o)), 'jaw': dict(r=(38 * o, 0, 0)), 'legFL': dict(r=(6 * o, 0, 0)), 'legFR': dict(r=(6 * o, 0, 0))}, wings(34 * o - 10, 16 * o))
    m.clip('attack', 1.05, roar, False)
    m.clip('kindle', 1.9, lambda t: add(roar(t), {'neck': dict(r=(12, 0, 0))}))
    m.clip('guard', 4.4, lambda t: add(tl(t), {'neck': dict(r=(-10, 22 * sn(t), 0)), 'head': dict(r=(4, 20 * sn(t, 1, -.08), 0)), 'body': dict(s=(1 + .015 * sn(t, 2), 1, 1))}, wings(10 + 6 * sn(t), 10), blink(t, .4, .8)))
    m.clip('sing', 2.8, lambda t: add(tl(t, 14), {'neck': dict(r=(-16 + 8 * sn(t), 0, 9 * sn(t))), 'head': dict(r=(-14, 0, 8 * sn(t, 1, .1))), 'jaw': dict(r=(18 + 14 * sn(t, 3), 0, 0)), 'body': dict(s=(1 + .03 * sn(t, 2), 1 + .02 * sn(t, 2), 1)), 'eyes': dict(s=(1, .2, 1))}, wings(4 + 22 * sn(t, 2), 14 * sn(t, 2, -.15))))
    m.clip('work', 1.3, lambda t: add(g.walk(t), FOLD, tl(t)))
    return m


# ---- living stains
@creature
def macchia():
    """A blot of ink that learned to hop. No creature inside: just wash it away."""
    m = Model('macchia', ink=.016)
    m.voxel, m.tris = .045, 520
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .1, 0))
    m.bone('head', (0, .42, 0), 'body')
    m.bone('eyes', (0, .46, .3), 'head')
    m.bone('tail', (0, .7, -.05), 'head')
    ink = '#4b3a7e'
    m.ball((0, .2, 0), (.42, .17, .4), ink, 'body')
    m.ball((0, .38, 0), (.33, .29, .31), ink, 'head')
    m.caps((0, .6, 0), (.03, .84, -.1), .13, .035, ink, 'tail')
    for a, r, l in ((20, .1, .42), (95, .12, .44), (160, .09, .45), (230, .13, .43), (300, .1, .45)):
        q = math.radians(a)
        m.ball((math.sin(q) * l, .09, math.cos(q) * l), (r, .08, r), ink, 'body')
    gl = rgb('#7d68c4')
    m.painter = lambda p, n, c: mix(c, gl, max(0, n.y) * .7)
    m.egg('head', (-.13, .58, .2), (.05, .026, .03), '#d9ceff', r3=(-40, -20, 30), ink=0, seg=8, rings=5, flag=.6)
    for sx in (-1, 1):
        m.egg('eyes', (sx * .12, .44, .275), (.072, .085, .04), '#fff8ea', r3=(-6, sx * 22, sx * 14), seg=10, rings=7, ink=0, flag=.7)
        m.egg('eyes', (sx * .108, .43, .312), (.028, .036, .016), '#2b2440', r3=(0, sx * 22, 0), ink=0, seg=7, rings=5)
        m.egg('eyes', (sx * .13, .525, .262), (.09, .038, .05), ink, r3=(0, sx * 22, sx * 24), ink=0, seg=8, rings=5)
    m.plate('head', [(-.09, .02), (-.05, -.02), (-.02, .015), (.02, -.02), (.05, .015), (.09, -.01), (.07, -.05), (-.07, -.05)], .02, '#1f1738', at=(0, .31, .312), r3=(4, 0, 0), ink=0)

    def sq(y, w=None):
        w = 1 / math.sqrt(max(y, .2)) if w is None else w
        return {'body': dict(s=(w, y, w)), 'tail': dict(r=(14 * (1 - y) * 6, 0, 0))}

    def hop(t, H, lean):
        h = up(t, 1)
        return add(sq(1 + .24 * h - .3 * up(t, 1, .5)), {'body': dict(p=(0, H * h, 0), r=(lean * cs(t), 0, 0)), 'tail': dict(r=(-34 * cs(t, 1, .1), 0, 0))})
    m.clip('idle', 1.8, lambda t: add(sq(1 + .06 * sn(t)), {'tail': dict(r=(6 * sn(t), 0, 14 * sn(t, 1, .2)))}, blink(t, .5)))
    m.clip('walk', .7, lambda t: hop(t, .12, 6))
    m.clip('run', .5, lambda t: hop(t, .3, 12))
    m.clip('attack', .7, lambda t: add(sq(key(t, (0, 1), (.36, .58), (.52, 1.42), (.72, .84), (1, 1))), {'body': dict(p=(0, .22 * up(t, .8), .4 * key(t, (0, 0), (.36, -.3), (.55, 1), (1, 0))), r=(key(t, (0, 0), (.36, -12), (.55, 26), (1, 0)), 0, 0))}), False)
    m.clip('hit', .4, lambda t: add(sq(1 - .34 * up(t, .5)), {'body': dict(p=(0, 0, -.2 * up(t, .5))), 'eyes': dict(s=(1.1, 1 - .8 * up(t, .5), 1))}), False)
    m.clip('dazed', 1.6, lambda t: add(sq(.7 + .08 * sn(t)), {'eyes': dict(s=(1, .4, 1))}))
    return m


@creature
def strappo():
    """A scrap torn off a page. It folds itself into a bird, badly."""
    m = Model('strappo', ink=.012)
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .5, 0))
    m.bone('head', (0, .58, .26), 'body')
    m.bone('eyes', (0, .66, .34), 'head')
    m.bone('tail', (0, .5, -.24), 'body')
    m.bone('wingL', (.06, .54, 0), 'body')
    m.bone('wingR', (-.06, .54, 0), 'body')
    paper, ln, ink = '#e4dff2', rgb('#9aa0d0'), rgb('#4b3a7e')

    def ruled(p, n, c):
        return ink if (p - Vector((.3, .6, .05))).length < .15 or (p - Vector((-.42, .62, -.1))).length < .11 else ln if int(p.z * 26 + 60) % 4 == 0 else c

    def solid(tri):
        def b(bm):
            for f in tri:
                bm.faces.new([bm.verts.new(V(p)) for p in f])
            bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.001)
        return b
    k, bl, bk = (0, .3, .02), (.09, .56, .26), (0, .52, -.42)
    br, tp = (-.09, .56, .26), (0, .66, .0)
    m.part('body', paper, solid([(k, bl, bk), (k, bk, br), (tp, bk, bl), (tp, br, bk), (tp, bl, br), (k, br, bl)]), smooth=False, paint=ruled)
    m.part('head', paper, solid([((.075, .56, .22), (-.075, .56, .22), (0, .8, .3)), ((.075, .56, .22), (0, .8, .3), (0, .62, .62)), ((-.075, .56, .22), (0, .62, .62), (0, .8, .3)), ((.075, .56, .22), (0, .62, .62), (-.075, .56, .22))]), smooth=False)
    m.plate('tail', [(-.03, 0), (.03, 0), (.12, .32), (.05, .26), (0, .36), (-.06, .27), (-.12, .33)], .014, paper, at=(0, .54, -.22), r3=(-66, 0, 0), paint=ruled, ink=.01)
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        o = [(0, .2), (.3, .26), (.52, .16), (.6, .02), (.5, -.03), (.52, -.14), (.38, -.12), (.33, -.24), (.2, -.16), (.1, -.26), (0, -.2)]
        m.plate('wing' + L, [(sx * x, z) for x, z in o], .014, paper, at=(sx * .05, .58, .02), r3=(90, 0, 0), paint=ruled, ink=.011)
        m.egg('eyes', (sx * .05, .685, .36), (.022, .034, .02), '#2b2440', r3=(0, sx * 40, sx * 20), ink=0, seg=8, rings=6)

    def fl(t, A, k=1, pit=0, b=8):
        w = b + A * sn(t, k)
        return {'wingL': dict(r=(0, 0, w)), 'wingR': dict(r=(0, 0, -w)), 'body': dict(p=(0, -.05 * sn(t, k, .05), 0), r=(pit, 0, 5 * sn(t))), 'tail': dict(r=(12 * sn(t, k, -.2), 0, 0)), 'head': dict(r=(-pit * .6, 6 * sn(t), 0))}
    m.clip('idle', 1, lambda t: fl(t, 26, 2))
    m.clip('walk', .8, lambda t: fl(t, 32, 2, 8))
    m.clip('run', .5, lambda t: fl(t, 42, 1, 18))
    m.clip('attack', .65, lambda t: add(fl(t, 0, 1, key(t, (0, 0), (.36, -34), (.55, 40), (1, 0)), key(t, (0, 8), (.36, 58), (.52, -20), (1, 8))), {'body': dict(p=(0, key(t, (0, 0), (.36, .22), (.55, -.3), (1, 0)), .5 * key(t, (0, 0), (.36, -.3), (.55, 1), (1, 0))))}), False)
    m.clip('hit', .4, lambda t: {'body': dict(r=(-30 * up(t, .5), 60 * up(t, .5), 40 * up(t, .5)), p=(0, 0, -.25 * up(t, .5)))}, False)
    m.clip('dazed', 1.6, lambda t: add(fl(t, 8, 1), {'body': dict(p=(0, -.2, 0), r=(0, 0, 20 * sn(t)))}))
    return m


@creature
def gommone():
    """A giant two-tone eraser with fists. Slow, stubborn, leaves crumbs."""
    m = Model('gommone', ink=.024)
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .42, 0))
    m.bone('head', (0, 1.1, 0), 'body')
    m.bone('eyes', (0, 1.38, .33), 'head')
    m.bone('tail', (0, .8, -.3), 'body')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * .62, 1.15, 0), 'body')
        m.bone('hand' + n, (sx * .84, .68, .1), 'arm' + n)
        m.bone('leg' + n, (sx * .28, .4, 0), 'body')
    pink, blue, band = '#f19aa6', '#6f8fc4', '#fff6e8'
    smu = [(.3, 1.75, .3, .16), (-.4, 1.0, .33, .13), (.42, .7, .3, .12), (-.2, 1.85, .1, .18), (.1, .6, -.33, .2)]
    dk = rgb('#5a4a7c')

    def smudge(p, n, c):
        for x, y, z, r in smu:
            d = (p - Vector((x, y, z))).length
            if d < r:
                return mix(dk, c, d / r * .6)
        return c

    def slab(y0, y1, col, bone, w0, w1, d):
        def b(bm):
            rows = []
            for i in range(5):
                t = i / 4
                y, w = y0 + (y1 - y0) * t, w0 + (w1 - w0) * t
                rows.append([bm.verts.new(V((sx * w * k, y, sz * d * q))) for sx, sz, k, q in ((1, 1, .86, 1), (1, 1, 1, .8), (1, -1, 1, .8), (1, -1, .86, 1), (-1, -1, .86, 1), (-1, -1, 1, .8), (-1, 1, 1, .8), (-1, 1, .86, 1))])
            for a, c in zip(rows, rows[1:]):
                for j in range(8):
                    bm.faces.new((a[j], a[(j + 1) % 8], c[(j + 1) % 8], c[j]))
            bm.faces.new(rows[0][::-1])
            bm.faces.new(rows[-1])
        m.part(bone, col, b, smooth=False, paint=smudge)
    slab(.36, .92, blue, 'body', .56, .6, .33)
    slab(.9, 1.2, band, 'body', .625, .63, .355)
    slab(1.18, 1.86, pink, 'head', .6, .57, .33)
    m.egg('head', (0, 1.86, 0), (.55, .17, .31), pink, seg=14, rings=8, paint=smudge)
    m.box('body', (0, 1.05, .36), (.7, .05, .012), '#6f8fc4', bevel=0, ink=0)
    m.box('body', (0, .985, .36), (.5, .03, .012), '#6f8fc4', bevel=0, ink=0)
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        m.tube('arm' + L, [(sx * .58, 1.15, 0), (sx * .8, .98, .03), (sx * .84, .66, .1)], [.13, .115, .1], pink if sx > 0 else blue, sides=8, smooth=False)
        m.box('hand' + L, (sx * .85, .5, .14), (.34, .34, .36), pink if sx > 0 else blue, bevel=.07, r3=(0, sx * 10, 0))
        m.box('leg' + L, (sx * .28, .2, .02), (.3, .42, .34), blue, bevel=.05, taper=.9)
        m.egg('eyes', (sx * .19, 1.42, .335), (.09, .1, .03), '#fff8ea', ink=.01, seg=10, rings=7, flag=.7)
        m.egg('eyes', (sx * .175, 1.4, .362), (.04, .05, .014), '#2b2440', ink=0, seg=8, rings=6)
        m.box('eyes', (sx * .19, 1.545, .35), (.26, .06, .07), '#5a4a7c', r3=(0, 0, sx * 17), bevel=.015, ink=.01)
    m.tube('head', [(-.17, 1.235, .345), (-.06, 1.26, .35), (.06, 1.25, .35), (.17, 1.225, .345)], .018, '#5a4a7c', sides=5, ink=0)
    g = Biped(m, stride=20, bob=.05, low=.2, sway=10, arm=26)
    ease = lambda t, n: {'handL': dict(r=(-14, 0, 0)), 'handR': dict(r=(-14, 0, 0))}
    g.all(walk=1.2, run=.95, skip=('sleep', 'eat', 'attack', 'carry', 'happy'), extra=ease)
    a = lambda t: key(t, (0, 0), (.42, -165), (.56, -34), (.7, -30), (1, 0))
    m.clip('attack', 1.1, lambda t: add(g.arms(a(t), a(t), -6), {'body': dict(r=(key(t, (0, 0), (.42, -14), (.56, 30), (.7, 26), (1, 0)), 0, 0), p=(0, key(t, (0, 0), (.42, .08), (.56, -.06), (1, 0)), .15 * up(t, .7))), 'legL': dict(r=(key(t, (0, 0), (.42, 14), (.56, -30), (.7, -26), (1, 0)), 0, 0)), 'legR': dict(r=(key(t, (0, 0), (.42, 14), (.56, -30), (.7, -26), (1, 0)), 0, 0))}), False)
    return m


@creature
def silenzio():
    """The Silence: a sheet of blank paper three men tall. Look under the hem: a child's shoes."""
    m = Model('silenzio', ink=.034)
    m.voxel, m.tris = .13, 1500
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, 1.0, 0))
    m.bone('head', (0, 2.9, .1), 'body')
    m.bone('eyes', (0, 3.35, .5), 'head')
    m.bone('tail', (0, .9, -.4), 'body')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * .75, 2.6, 0), 'body')
        m.bone('hand' + n, (sx * 1.5, 1.75, .4), 'arm' + n)
        m.bone('leg' + n, (sx * .17, .3, .1), 'root')
    N = 8
    for i in range(N):
        a = TAU * i / N
        m.bone(f'hem{i}', (math.sin(a) * .8, 1.3, math.cos(a) * .8), 'body')
    paper, line = rgb('#f2f0ea'), rgb('#b9cbe6')

    def cloak(bm):
        S, rows = 32, []
        prof = [(3.98, .06), (3.86, .34), (3.6, .52), (3.25, .58), (2.95, .52), (2.7, .72), (2.3, .9), (1.8, 1.0), (1.3, 1.12), (.8, 1.26), (.36, 1.4)]
        for i, (y, r) in enumerate(prof):
            k = i / (len(prof) - 1)
            row = []
            for j in range(S):
                a = TAU * j / S
                f = (1 if j % 4 < 2 else -1) * .1 * k ** 1.6
                yy = y + (.16 * math.sin(j * 2.4) - .02 * (j % 4) if i == len(prof) - 1 else 0)
                row.append(bm.verts.new(V((math.sin(a) * r * (1 + f), yy, math.cos(a) * r * (.86 + f)))))
            rows.append(row)
        top = bm.verts.new(V((.08, 4.05, 0)))
        for j in range(S):
            k = (j + 1) % S
            bm.faces.new((top, rows[0][k], rows[0][j]))
            for a, b in zip(rows, rows[1:]):
                bm.faces.new((a[j], a[k], b[k], b[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    def cw(p):
        if p.y > 2.85:
            k = min(1, (p.y - 2.85) / .3)
            return [('head', k), ('body', 1 - k)] if k < 1 else [('head', 1)]
        if p.y > 1.5:
            return [('body', 1)]
        k = min(1, (1.5 - p.y) / .8)
        a = (math.atan2(p.x, p.z) / TAU * N) % N
        i, f = int(a) % N, a - int(a)
        return [('body', 1 - k), (f'hem{i}', k * (1 - f)), (f'hem{(i + 1) % N}', k * f)] if k < 1 else [(f'hem{i}', 1 - f), (f'hem{(i + 1) % N}', f)]

    def cp(p, n, c):
        if abs((p.y * 5.2) % 1 - .5) < .1 and p.y < 3.0:
            return line
        if abs(p.x - .52) < .035 and p.z > 0 and p.y < 2.9:
            return rgb('#f0b4b4')
        return paper
    bb = bmesh.new()
    cloak(bb)
    bb.normal_update()
    m.parts.append((bb, 'body', paper, .03, 1.0, False, cp, cw))
    ib = bmesh.new()  # lining, seen only from under the hem
    cloak(ib)
    ib.normal_update()
    for v, n in [(v, v.normal.copy()) for v in ib.verts]:
        v.co -= n * .05
    bmesh.ops.reverse_faces(ib, faces=ib.faces[:])
    ib.normal_update()
    m.parts.append((ib, 'body', rgb('#8f8aa8'), 0, 1.0, False, None, cw))
    # hollow eyes: circles scribbled over and over
    rnd = random.Random(8)
    for sx in (-1, 1):
        for q in range(5):
            r = .15 + .02 * q
            o = Vector((sx * .21 + rnd.uniform(-.02, .02), 3.36 + rnd.uniform(-.02, .02), .515))
            m.tube('eyes', [o + Vector((math.cos(a) * r * rnd.uniform(.8, 1.05), math.sin(a) * r * 1.25 * rnd.uniform(.8, 1.05), -.13 * abs(math.cos(a) * r + sx * .2) * 1.2 + .008 * q)) for a in [TAU * i / 11 + q for i in range(12)]], .014, '#3b3650', sides=4, ink=0)
        m.egg('eyes', (sx * .21, 3.36, .47), (.12, .15, .03), '#3b3650', r3=(0, sx * 20, 0), ink=0, seg=10, rings=6)
        m.egg('eyes', (sx * .21, 3.34, .508), (.028, .034, .012), '#ffffff', ink=0, seg=7, rings=5, flag=.5)
        L = 'L' if sx > 0 else 'R'
        # sleeves and folded-paper hands
        m.tube('arm' + L, [(sx * .6, 2.62, 0), (sx * 1.1, 2.3, .15), (sx * 1.5, 1.8, .38)], [.26, .28, .4], '#f2f0ea', sides=9, smooth=False, ink=.03, paint=lambda p, n, c: line if abs((p.y * 5.2) % 1 - .5) < .1 else paper)
        for j in range(4):
            d = Vector((sx * (.12 + .16 * (j - 1.5) * sx), -1, .35 + .1 * (j % 2))).normalized()
            b = Vector((sx * 1.52 + (j - 1.5) * .15, 1.74, .42))
            m.tube('hand' + L, [b, b + d * .34, b + d * .62 + Vector((0, 0, .12))], [.1, .085, .015], '#ffffff', sides=4, smooth=False, ink=.022)
        # the child underneath
        m.egg('leg' + L, (sx * .16, .09, .2), (.1, .09, .17), '#2f7f86', seg=10, rings=6, ink=.016)
        m.tube('leg' + L, [(sx * .15, .12, .1), (sx * .15, .6, .06)], .065, '#4a4458', sides=7, ink=.014)
        m.tube('leg' + L, [(sx * .16, .17, .26), (sx * .16 + .05, .2, .29)], .012, '#fff', sides=4, ink=0)
    m.tube('head', [(-.1, 3.05, .53), (.0, 3.08, .54), (.1, 3.05, .53)], .016, '#3b3650', sides=4, ink=0)
    # a corner of the page still folded, like a dog-ear
    m.plate('head', [(0, 0), (.34, .06), (.06, .34)], .03, '#dfe6f2', at=(.12, 3.82, .22), r3=(-30, 20, -20), ink=.02)

    def drift(t, A=6, k=1):
        o = {}
        for i in range(N):
            a = TAU * i / N
            o[f'hem{i}'] = dict(r=about((math.cos(a), 0, -math.sin(a)), A * sn(t, k, i * .19)))
        return o

    def arms(l, r=None, z=0):
        r = l if r is None else r
        return {'armL': dict(r=(l, 0, z)), 'armR': dict(r=(r, 0, -z))}
    step = lambda t, A: {'legL': dict(r=(-A * sn(t, 2), 0, 0)), 'legR': dict(r=(A * sn(t, 2), 0, 0))}
    m.clip('idle', 4, lambda t: add(drift(t), arms(4 * sn(t), 4 * sn(t, 1, .3), 3), {'body': dict(p=(0, .06 * sn(t), 0)), 'head': dict(r=(4, 6 * sn(t, 1, .2), 5 * sn(t)))}, blink(t, .6)))
    m.clip('walk', 2, lambda t: add(drift(t, 10), step(t, 16), arms(-18 + 9 * sn(t), -18 - 9 * sn(t)), {'body': dict(p=(0, .08 * sn(t, 2), 0), r=(5, 0, 3 * sn(t))), 'head': dict(r=(2, 0, -4 * sn(t)))}))
    m.clip('run', 1.2, lambda t: add(drift(t, 16), step(t, 30), arms(-40, -40, 12), {'body': dict(p=(0, .1 * sn(t, 2), 0), r=(13, 0, 3 * sn(t)))}))
    m.clip('attack', 1.25, lambda t: add(drift(t, 14), arms(key(t, (0, 0), (.42, -150), (.55, -26), (.7, -22), (1, 0)), None, key(t, (0, 0), (.42, 20), (.55, -14), (1, 0))), {'body': dict(r=(key(t, (0, 0), (.42, -10), (.55, 20), (.7, 18), (1, 0)), 0, 0), p=(0, key(t, (0, 0), (.42, .3), (.55, -.1), (1, 0)), 0)), 'head': dict(r=(key(t, (0, 0), (.42, -14), (.55, 14), (1, 0)), 0, 0)), 'eyes': dict(s=key(t, (0, 1), (.42, 1.3), (1, 1)))}), False)
    m.clip('hit', .5, lambda t: add(drift(t, 20, 2), arms(-20 * up(t, .5), None, 20 * up(t, .5)), {'body': dict(r=(-9 * up(t, .5), 0, 4 * up(t, .5))), 'eyes': dict(s=(1, 1 - .7 * up(t, .5), 1))}), False)
    m.clip('dazed', 4, lambda t: add(drift(t, 3), arms(-34, -34, -14), {'body': dict(p=(0, -.34 + .02 * sn(t), 0), s=(1.03, .9, 1.03), r=(5, 0, 2 * sn(t))), 'head': dict(r=(24, 0, 4 * sn(t))), 'eyes': dict(s=(1, .45, 1))}))
    m.clip('happy', 2, lambda t: add(drift(t, 12, 2), arms(-60, -60, 10), {'body': dict(p=(0, .15 * abs(sn(t)), 0))}))
    return m
