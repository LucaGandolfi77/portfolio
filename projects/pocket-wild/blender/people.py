"""Humans of Pocket Wild: the player, Mira, Lina and the seven-year-old.

    blender -b --factory-startup -P blender/people.py -- <out dir> [ids...] [--shots <dir>]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from gaits import *  # noqa: E402,F403
from creatures import main  # noqa: E402

SKIN = '#f4cba6'


def human(name, coat, trim, trousers, boots, hair, skin=SKIN, scarf=None, satchel=False, skirt=0, hairdo='mop', glasses=False, ink=.014):
    m = Model(name, ink=ink)
    m.voxel, m.tris = .032, 900
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .5, 0))
    m.bone('chest', (0, .62, 0), 'body')
    m.bone('head', (0, .88, .01), 'chest')
    m.bone('eyes', (0, 1.08, .2), 'head')
    m.bone('hair', (0, 1.2, -.08), 'head')
    m.bone('scarf1', (.04, .87, -.13), 'chest')
    m.bone('scarf2', (.06, .72, -.24), 'scarf1')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * .15, .8, 0), 'chest')
        m.bone('fore' + n, (sx * .23, .65, .0), 'arm' + n)
        m.bone('hand' + n, (sx * .29, .5, .02), 'fore' + n)
        m.bone('leg' + n, (sx * .085, .46, 0), 'body')
        m.bone('shin' + n, (sx * .09, .26, .0), 'leg' + n)
    # coat: fused body with flared hem
    m.ball((0, .76, 0), (.155, .13, .12), coat, 'chest')
    m.caps((0, .7, 0), (0, .5, 0), .135, .165, coat, 'body')
    m.ball((0, .46, 0), (.185, .08, .155), coat, 'body')
    if skirt:
        m.ball((0, .36, 0), (.21, .12, .18), coat, 'body')
    for n, sx in (('L', 1), ('R', -1)):
        m.caps((sx * .14, .8, 0), (sx * .23, .65, 0), .065, .06, coat, 'arm' + n)
        m.caps((sx * .23, .65, 0), (sx * .28, .54, .015), .062, .066, coat, 'fore' + n)
        m.caps((sx * .085, .46, 0), (sx * .09, .28, 0), .075, .066, trousers, 'leg' + n)
        m.caps((sx * .09, .26, 0), (sx * .092, .13, 0), .066, .062, trousers, 'shin' + n)
        m.egg('hand' + n, (sx * .295, .49, .02), (.052, .056, .052), skin, seg=9, rings=7)
        m.lathe('fore' + n, (sx * .283, .535, .016), [(.071, -.012), (.071, .02)], trim, r3=(0, 0, sx * 25), sides=10, cap=False, ink=.008)
        m.egg('shin' + n, (sx * .095, .06, .035), (.075, .066, .115), boots, seg=10, rings=7)
        m.lathe('shin' + n, (sx * .093, .13, 0), [(.075, -.05), (.078, .05), (.05, .055)], boots, sides=10)
    # head: big, soft, a little wider than tall
    m.egg('head', (0, 1.09, .01), (.215, .205, .195), skin, seg=18, rings=12)
    for sx in (-1, 1):
        m.egg('head', (sx * .212, 1.065, .0), (.032, .045, .03), skin, seg=8, rings=6)
    m.egg('head', (0, 1.045, .207), (.018, .015, .016), '#eeb08c', ink=0, seg=7, rings=5)
    m.tube('head', [(-.024, .998, .19), (0, .99, .194), (.026, .999, .189)], .0055, '#7a3b45', sides=4, ink=0)
    m.eyes('eyes', (0, 1.075, .183), .03, .08, yaw=24, blush=('head', .13, 1.025, .152, .03))
    for sx in (-1, 1):
        m.tube('head', [(sx * .055, 1.142, .186), (sx * .085, 1.15, .175), (sx * .115, 1.143, .155)], [.004, .009, .004], hair, sides=5, ink=0)
    # hair: overlapping locks around a cap
    m.egg('head', (0, 1.135, -.03), (.222, .195, .2), hair, seg=16, rings=10)
    if hairdo == 'mop':
        locks = [(-.16, 1.22, .13, -.21, 1.1, .16), (-.09, 1.27, .16, -.12, 1.15, .222), (0, 1.29, .17, -.01, 1.17, .232), (.08, 1.27, .16, .1, 1.155, .226), (.16, 1.22, .12, .21, 1.09, .155),
                 (.2, 1.16, -.02, .25, 1.0, -.02), (-.2, 1.16, -.02, -.25, 1.0, -.02), (.12, 1.14, -.17, .15, .96, -.2), (-.12, 1.14, -.17, -.15, .96, -.2), (0, 1.14, -.2, 0, .95, -.235)]
        for i, (a, b, c, d, e, f) in enumerate(locks):
            m.tube('head', [(a, b, c), ((a + d) / 2 * 1.04, (b + e) / 2 + .02, (c + f) / 2 * 1.06), (d, e, f)], [.06, .058, .01], hair, sides=7, ink=.01)
        m.tube('hair', [(0, 1.3, -.05), (.03, 1.41, -.08), (.1, 1.44, -.12)], [.05, .035, .006], hair, sides=7, ink=.01)
        m.tube('hair', [(-.03, 1.3, -.06), (-.05, 1.39, -.12), (-.02, 1.43, -.19)], [.045, .03, .005], hair, sides=7, ink=.01)
    else:
        for i in range(7):
            x = -.16 + i * .053
            m.tube('head', [(x * .8, 1.28 - abs(x) * .3, .12), (x, 1.21 - abs(x) * .25, .2 - abs(x) * .3), (x * 1.08, 1.165 - abs(x) * .3, .212 - abs(x) * .42)], [.05, .042, .01], hair, sides=6, ink=.009)
        if hairdo == 'braids':
            for sx in (-1, 1):
                for i in range(5):
                    m.egg('head', (sx * (.225 + .012 * i), 1.04 - i * .062, .0 + .012 * i), (.046 - i * .003, .044, .044 - i * .003), hair, seg=8, rings=6, ink=.009)
                m.egg('head', (sx * .28, .755, .055), (.03, .04, .03), trim, seg=7, rings=5, ink=.008)
        if hairdo == 'bun':
            m.egg('hair', (0, 1.36, -.1), (.11, .1, .11), hair, seg=12, rings=8)
            m.tube('hair', [(-.17, 1.4, -.1), (.17, 1.33, -.1)], .012, '#a4683a', sides=5, ink=.006)
    if glasses:
        for sx in (-1, 1):
            m.tube('head', [(sx * .083 + .058 * math.cos(a), 1.072 + .058 * math.sin(a), .205 - abs(math.cos(a) * sx + 1) * .006) for a in [TAU * i / 14 for i in range(15)]], .008, '#c9973a', sides=5, ink=0)
        m.tube('head', [(-.028, 1.08, .212), (.028, 1.08, .212)], .007, '#c9973a', sides=4, ink=0)
    # coat details: toggles, pocket flaps, hem trim
    for i, y in enumerate((.76, .67, .58)):
        z = .118 + i * .012
        m.tube('chest' if i == 0 else 'body', [(-.03, y, z + .012), (.03, y, z + .012)], .011, '#f6e7c6', sides=6, ink=.006)
    for sx in (-1, 1):
        m.box('body', (sx * .1, .54, .138), (.075, .05, .02), trim, r3=(-6, sx * 28, 0), bevel=.006, ink=.007)
    if scarf:
        def strip(p, n, c):
            return rgb('#f4e3c3') if (p.y * 13) % 1 < .3 else c
        m.lathe('chest', (0, .875, .005), [(.1, -.045), (.135, -.02), (.14, .02), (.11, .05)], scarf, r3=(8, 0, 0), sides=14, cap=False)
        m.tube('scarf1', [(.05, .89, -.1), (.07, .84, -.17), (.06, .72, -.23)], [.055, .06, .06], scarf, sides=7, flat=.35, up=(1, 0, 0), paint=strip)
        m.tube('scarf2', [(.06, .73, -.23), (.05, .58, -.27), (.045, .44, -.28)], [.06, .065, .07], scarf, sides=7, flat=.35, up=(1, 0, 0), paint=strip)
    if satchel:
        m.box('body', (.2, .52, -.03), (.07, .16, .19), '#d99a3d', r3=(0, 0, 8), bevel=.02)
        m.box('body', (.238, .555, -.03), (.02, .09, .2), '#b8762c', r3=(0, 0, 8), bevel=.008, ink=.008)
        m.tube('chest', [(.2, .6, -.03), (.1, .8, -.1), (-.06, .87, -.06), (-.12, .8, .08), (.02, .68, .145), (.18, .58, .06)], .014, '#8b5a2b', sides=5, flat=2, ink=.006)
    return m


def moves(m):
    """Shared clip set. Positive arm pitch swings back; `z` lifts the arm sideways."""
    def arms(l=(0, 0, 0), r=(0, 0, 0), fl=(0, 0, 0), fr=(0, 0, 0)):
        return {'armL': dict(r=l), 'armR': dict(r=r), 'foreL': dict(r=fl), 'foreR': dict(r=fr)}

    def legsf(a, b, la=0, lb=0):
        return {'legL': dict(r=(a, 0, 0)), 'legR': dict(r=(b, 0, 0)), 'shinL': dict(r=(la, 0, 0)), 'shinR': dict(r=(lb, 0, 0))}

    def tailing(t, k=1, lift=0):
        return {'scarf1': dict(r=(lift + 5 * k * sn(t, 1, .1), 6 * k * sn(t, 1, .3), 0)), 'scarf2': dict(r=(lift * .3 + 9 * k * sn(t, 1, .0), 8 * k * sn(t), 0)), 'hair': dict(r=(-4 * k * sn(t, 2, .2), 0, 3 * sn(t)))}

    def idle(t):
        b = sn(t)
        return add({'chest': dict(s=(1 + .012 * b, 1 + .012 * b, 1), r=(1 * b, 0, 0)), 'head': dict(r=(1.5 * sn(t, 1, .3), 6 * sn(t, 1, .15), 2 * sn(t)))}, arms((3 * b, 0, -4), (3 * b, 0, 4), (-10, 0, 0), (-10, 0, 0)), tailing(t, .6), blink(t, .22, .74))

    def walk(t):
        a = 32 * sn(t)
        return add({'body': dict(p=(0, .025 * abs(cs(t)) - .01, 0), r=(3, 5 * sn(t), 2 * cs(t))), 'chest': dict(r=(2, -9 * sn(t), 0)), 'head': dict(r=(-3, 4 * sn(t), 0))}, legsf(-a, a, 34 * up(t, 1, .28), 34 * up(t, 1, .78)),
                   arms((a * .9, 0, -5), (-a * .9, 0, 5), (-18, 0, 0), (-18, 0, 0)), tailing(t, 1, 12))

    def run(t):
        a = 56 * sn(t)
        return add({'body': dict(p=(0, .07 * abs(cs(t)) - .02, 0), r=(15, 8 * sn(t), 3 * cs(t))), 'chest': dict(r=(4, -16 * sn(t), 0)), 'head': dict(r=(-14, 7 * sn(t), 0))}, legsf(-a - 6, a - 6, 78 * up(t, 1, .3) + 6, 78 * up(t, 1, .8) + 6),
                   arms((a * .95, 0, -8), (-a * .95, 0, 8), (-72, 0, 0), (-72, 0, 0)), tailing(t, 1.5, 52))

    def air(t):
        return add({'body': dict(r=(6, 0, 0)), 'head': dict(r=(-6, 0, 0))}, legsf(-42, 18, 60, 40), arms((-40, 0, 62), (-40, 0, -62), (-20, 0, 0), (-20, 0, 0)), tailing(t, 1.5, -30))

    def glide(t):
        return add({'body': dict(r=(22 + 3 * sn(t), 0, 4 * sn(t))), 'head': dict(r=(-22, 0, 0))}, legsf(28 + 6 * sn(t), 20 - 6 * sn(t), 26, 34), arms((-172, 0, 8), (-172, 0, -8), (-8, 0, 0), (-8, 0, 0)), tailing(t, 2, 60))

    def swim(t):
        a = sn(t)
        return add({'body': dict(r=(66, 0, 5 * a), p=(0, -.12, 0)), 'head': dict(r=(-56, 0, 0))}, legsf(14 * sn(t, 2), -14 * sn(t, 2), 18, 18), arms((-150 + 70 * a, 0, 24 + 22 * a), (-150 + 70 * a, 0, -24 - 22 * a), (-16, 0, 0), (-16, 0, 0)), tailing(t, 1, 10))

    def ride(t):
        b = sn(t)
        return add({'body': dict(r=(10 + 3 * b, 0, 0), p=(0, .02 * b, 0)), 'chest': dict(r=(4 - 4 * b, 0, 0)), 'head': dict(r=(-10, 0, 0)), 'legL': dict(r=(-66, 0, 34)), 'legR': dict(r=(-66, 0, -34)), 'shinL': dict(r=(62, 0, 0)), 'shinR': dict(r=(62, 0, 0))},
                   arms((-48, 0, -4), (-48, 0, 4), (-30, 0, 0), (-30, 0, 0)), tailing(t, 1.3, 42))

    def strike(a0, a1, y0, y1, z0=0, z1=0, both=True, lean=16):
        def f(t):
            k = key(t, (0, 0), (.28, -1), (.5, 1), (.7, .9), (1, 0))
            q = key(t, (0, -25), (.28, a0), (.5, a1), (.7, a1 + 6), (1, -25))
            y = key(t, (0, 0), (.28, y0), (.5, y1), (.72, y1), (1, 0))
            z = key(t, (0, 0), (.28, z0), (.5, z1), (.72, z1), (1, 0))
            return add({'body': dict(r=(lean * k * .5, y * .45, 0), p=(0, -.03 * abs(k), .05 * k)), 'chest': dict(r=(lean * k * .5, y * .55, 0)), 'head': dict(r=(-lean * k * .5, -y * .6, 0))}, legsf(-16 - 14 * k, 14 + 12 * k, 14, 12),
                       arms((q if both else 10, 0, -14 if both else 6), (q, 0, z), (-28, 0, 0), (-28, 0, 0)), tailing(t, 1.4, 24 * k))
        return f

    def draw(t):
        return add({'body': dict(r=(4, 0, 0)), 'chest': dict(r=(8, 0, 0)), 'head': dict(r=(18 + 4 * sn(t, 1), 8 * sn(t, 2), 0))}, arms((-52, 0, -16), (-50 + 5 * sn(t, 3), 14 * sn(t, 2), 16), (-64, 0, 0), (-66 + 8 * sn(t, 4), 0, 0)), tailing(t, .8), legsf(-6, 8, 4, 6))

    def gather(t):
        k = .5 - .5 * cs(t)
        return add({'body': dict(r=(34, 0, 0), p=(0, -.14, 0)), 'chest': dict(r=(14, 6 * sn(t, 2), 0)), 'head': dict(r=(-10, 0, 0))}, legsf(-62, -20, 78, 72), arms((-52 - 14 * sn(t, 2), 0, -8), (-52 + 14 * sn(t, 2), 0, 8), (-20 - 20 * k, 0, 0), (-20 - 20 * k, 0, 0)), tailing(t, 1, 10))

    def throw(t):
        a = key(t, (0, -20), (.35, 60), (.55, -150), (.75, -60), (1, -20))
        return add({'body': dict(r=(key(t, (0, 0), (.35, -8), (.55, 14), (1, 0)), key(t, (0, 0), (.35, -30), (.55, 24), (1, 0)), 0))}, legsf(-20, 18, 8, 12), arms((-40, 0, -6), (a, 0, 12), (-14, 0, 0), (-50, 0, 0)), tailing(t, 1.2, 10))

    def hit(t):
        k = key(t, (0, 0), (.2, 1), (1, 0))
        return add({'body': dict(r=(-20 * k, 12 * k, 0), p=(0, 0, -.12 * k)), 'head': dict(r=(-12 * k, 0, 8 * k)), 'eyes': dict(s=(1, 1 - .85 * k, 1))}, arms((-50 * k, 0, 30 * k), (-50 * k, 0, -30 * k), (-30, 0, 0), (-30, 0, 0)), legsf(-20 * k, 14 * k), tailing(t, 1))

    def faint(t):
        k = key(t, (0, 0), (.35, .3), (.7, 1), (1, 1))
        return add({'body': dict(r=(-86 * k, 0, 0), p=(0, -.36 * k, -.1 * k)), 'head': dict(r=(-6 * k, 12 * k, 0)), 'eyes': dict(s=(1, 1 - .9 * k, 1))}, arms((-20 * k, 0, 66 * k), (-20 * k, 0, -66 * k)), legsf(-10 * k, 6 * k, 10 * k, 0))

    def sleep(t):
        b = sn(t)
        return add({'body': dict(r=(-88, 0, 0), p=(0, -.36, 0)), 'chest': dict(s=(1 + .03 * b, 1, 1 + .04 * b)), 'head': dict(r=(4, 16, 0))}, SHUT, arms((-24, 0, -8), (-24, 0, 8), (-70, 0, 0), (-70, 0, 0)), legsf(-6, 4, 8, 4))

    def dodge(t):
        a = 360 * smooth(t)
        k = sn(t, .5)
        return add({'body': dict(r=(a, 0, 0), p=(0, -.12 * k, 0))}, legsf(-95 * k, -95 * k, 110 * k, 110 * k), arms((-70 * k, 0, -8), (-70 * k, 0, 8), (-90 * k, 0, 0), (-90 * k, 0, 0)), {'head': dict(r=(34 * k, 0, 0))})

    def happy(t):
        j = abs(sn(t))
        return add({'body': dict(p=(0, .2 * j, 0), r=(0, 0, 5 * sn(t)))}, arms((-165, 0, 16 * sn(t, 2)), (-165, 0, -16 * sn(t, 2)), (-14, 0, 0), (-14, 0, 0)), legsf(-26 * j, 20 * j, 40 * j, 30 * j), {'eyes': dict(s=(1.1, .4, 1))}, tailing(t, 1.4, 20 * j))

    def pet(t):
        return add({'body': dict(r=(22, 0, 0), p=(0, -.07, 0)), 'head': dict(r=(-6, 0, 6)), 'eyes': dict(s=(1.05, .45, 1))}, legsf(-34, -8, 46, 34), arms((10, 0, -6), (-74 + 10 * sn(t, 2), 14 * sn(t, 1), 8), (-20, 0, 0), (-16, 0, 0)), tailing(t, .6, 8))

    def eat(t):
        return add(idle(t), {'head': dict(r=(8 + 5 * sn(t, 4), 0, 0))}, arms((-46, 0, -14), (-46, 0, 14), (-86 + 6 * sn(t, 4), 0, 0), (-86 + 6 * sn(t, 4), 0, 0)))

    def sit(t):
        return add({'body': dict(p=(0, -.33, 0)), 'head': dict(r=(8 + 2 * sn(t), 8 * sn(t, 1, .2), 0)), 'legL': dict(r=(-88, 0, 10)), 'legR': dict(r=(-88, 0, -10)), 'shinL': dict(r=(20, 0, 0)), 'shinR': dict(r=(26, 0, 0))}, arms((-34, 0, -12), (-34, 0, 12), (-44, 0, 0), (-44, 0, 0)), blink(t, .4), tailing(t, .4))

    for n, d, f, lp in (('idle', 3.2, idle, 1), ('walk', .72, walk, 1), ('run', .5, run, 1), ('air', .8, air, 1), ('glide', 1.6, glide, 1), ('swim', 1.3, swim, 1), ('ride', .5, ride, 1),
                        ('swing1', .46, strike(-110, -48, -62, 58, -40, 30), 0), ('swing2', .46, strike(-70, -60, 66, -56, 40, -40), 0), ('swing3', .62, strike(-190, -28, -8, 8, lean=30), 0),
                        ('chop', .8, strike(-150, -52, -52, 34, -20, 10), 0), ('mine', .8, strike(-185, -34, -10, 6, lean=26), 0), ('throw', .55, throw, 0), ('draw', 1.6, draw, 1), ('gather', .8, gather, 1), ('hit', .4, hit, 0), ('faint', 1.2, faint, 0),
                        ('sleep', 3.6, sleep, 1), ('dodge', .45, dodge, 0), ('happy', .8, happy, 1), ('pet', 1.4, pet, 1), ('eat', 1.4, eat, 1), ('sit', 3, sit, 1)):
        m.clip(n, d, f, bool(lp))
    return m


def npc_moves(m):
    moves(m)
    m.clips = [c for c in m.clips if c[0] in ('idle', 'walk', 'draw', 'sit', 'happy', 'run')]
    return m


P = {
    'eroe': lambda: moves(human('eroe', '#2f8494', '#e9b44c', '#4b4a68', '#8a5233', '#5b3a34', scarf='#d8433f', satchel=True)),
    'mira': lambda: npc_moves(human('mira', '#7a5aa6', '#e7a8b8', '#5a4a6a', '#5b3b3b', '#d9d3e2', skirt=1, hairdo='bun', glasses=True, scarf='#e7c067')),
    'lina': lambda: npc_moves(human('lina', '#f3e6c9', '#ef8f8a', '#f3e6c9', '#e0777d', '#a5552f', skirt=1, hairdo='braids')),
    'bimbo': lambda: npc_moves(human('bimbo', '#eef1f6', '#c9d3e2', '#dfe5ee', '#c4cbdb', '#b9bfd2', skin='#f3f1f4')),
}

if __name__ == '__main__':
    main(P, sys.argv[sys.argv.index('--') + 1:])
