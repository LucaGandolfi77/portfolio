"""The creatures of Lina's notebook: each is an animal fused with something from her house.

    blender -b --factory-startup -P blender/creatures.py -- <out dir> [ids...] [--shots <dir>]
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from gaits import *  # noqa: E402,F403
import kit  # noqa: E402

ALL = {}


def creature(fn):
    ALL[fn.__name__] = fn
    return fn


def quad_bones(m, h, zf, zb, x, neck, head, tail, body=None, shin=None):
    m.bone('root', (0, 0, 0))
    m.bone('body', body or (0, h, 0))
    m.bone('neck', neck, 'body')
    m.bone('head', head, 'neck')
    m.bone('eyes', head, 'head')
    m.bone('tail', tail, 'body')
    for n, sx, z in (('FL', 1, zf), ('FR', -1, zf), ('BL', 1, zb), ('BR', -1, zb)):
        m.bone('leg' + n, (sx * x, h, z), 'body')
        if shin:
            m.bone('shin' + n, (sx * x, shin, z), 'leg' + n)


def legs(m, h, zf, zb, x, r, col, foot, rf=None):
    for n, sx, z in (('FL', 1, zf), ('FR', -1, zf), ('BL', 1, zb), ('BR', -1, zb)):
        m.tube('leg' + n, [(sx * x, h, z), (sx * x, h * .45, z), (sx * x, .05, z)], [r, r * .85, r * .9], col, sides=9)
        m.egg('leg' + n, (sx * x, .055, z + r * .25), (r * 1.15, .06, r * 1.35), foot, seg=9, rings=6)


@creature
def truciolo():
    """A lamb whose fleece is pencil shavings. Graphite nose, two sharpened horns."""
    m = Model('truciolo', ink=.013)
    m.voxel, m.tris = .035, 620
    quad_bones(m, .3, .15, -.17, .12, (0, .47, .2), (0, .56, .27), (0, .46, -.32), body=(0, .34, 0))
    wood, face = '#f0c795', '#fbe7cf'
    m.ball((0, .43, -.03), (.21, .19, .27), '#f6d9ae', 'body')
    m.ball((0, .56, .31), (.135, .14, .16), face, 'head')
    m.ball((0, .5, .43), (.085, .07, .075), face, 'head')
    m.caps((0, .47, .16), (0, .55, .27), .11, .1, face, 'neck')
    legs(m, .3, .15, -.17, .12, .05, face, '#4a4458')
    # shavings: scalloped conical curls with a painted rim
    import random
    rnd = random.Random(4)
    rims = ['#ef6f6c', '#f6b545', '#54b8a6', '#5a8fd6', '#ef6f6c', '#b583d6']
    k = 0
    for lat, count, tilt in ((82, 1, 0), (52, 6, 0), (16, 9, 0), (-18, 8, 0)):
        for i in range(count):
            a = TAU * (i + (.5 if lat == 16 else 0)) / count + .2
            la = math.radians(lat)
            d = Vector((math.cos(la) * math.sin(a), math.sin(la), math.cos(la) * math.cos(a)))
            if d.z > .72 and lat < 60 and lat > -60:
                continue
            c = Vector((d.x * .19, .43 + d.y * .175, -.03 + d.z * .25))
            col = rims[k % len(rims)]
            k += 1
            fr = frame(d)
            R = rnd.uniform(.085, .105)
            sides = 8

            def curl(bm, c=c, d=d, fr=fr, R=R):
                rows = []
                for r, h in ((.02, .012), (R * .95, .062), (R * 1.02, .046), (R * .55, -.02)):
                    row = []
                    for j in range(sides):
                        an = TAU * j / sides
                        rr = r * (1 + (.09 * (1 if j % 2 else -1) if r > R * .8 else 0))
                        row.append(bm.verts.new(V(c + fr[0] * math.cos(an) * rr + fr[1] * math.sin(an) * rr + d * h)))
                    rows.append(row)
                for a_, b_ in zip(rows, rows[1:]):
                    for j in range(sides):
                        bm.faces.new((a_[j], a_[(j + 1) % sides], b_[(j + 1) % sides], b_[j]))
                bm.faces.new(rows[0][::-1])
            rc, wd = rgb(col), rgb(wood)
            m.part('body', col, curl, ink=.01, smooth=False, paint=lambda p, n, cc, c=c, R=R, rc=rc, wd=wd: rc if (p - c).length > R * .86 else wd)
    # ears, horns (pencil tips), nose, tail stub
    for sx in (-1, 1):
        m.egg('head', (sx * .155, .575, .27), (.075, .032, .045), face, r3=(0, 0, sx * -18), seg=9, rings=6)
        b, t = Vector((sx * .065, .67, .27)), Vector((sx * .1, .83, .22))
        m.tube('head', [b, b.lerp(t, .5)], [.036, .036], '#e2574c', sides=6, smooth=False)
        m.tube('head', [b.lerp(t, .5), b.lerp(t, .86)], [.036, .012], wood, sides=6, smooth=False)
        m.tube('head', [b.lerp(t, .84), t.lerp(b, -.04)], [.0125, .002], '#3a3548', sides=6, ink=.006)
    m.egg('head', (0, .52, .497), (.038, .028, .026), '#3a3548', seg=8, rings=6, ink=.006)
    m.tube('head', [(0, .497, .5), (0, .478, .497), (.022, .47, .485)], .005, '#3a3548', sides=4, ink=0)
    m.eyes('eyes', (0, .575, .43), .034, .075, yaw=26, blush=('head', .1, .525, .435, .028))
    m.tube('tail', [(0, .46, -.28), (0, .5, -.38)], [.03, .034], '#f29aa4', sides=8)
    g = Quad(m, stride=30, bob=.02, low=.2, sway=5)
    g.all(walk=.55, run=.4)
    # sniffing for lost drawings, and a full-body shake that sends shavings flying
    m.clip('work', 1.4, lambda t: add(g.walk(t * 2 % 1), {'neck': dict(r=(34, 0, 0)), 'head': dict(r=(10 + 6 * sn(t, 6), 22 * sn(t), 0))}))
    m.clip('attack', .6, lambda t: add({'body': dict(p=(0, .22 * sn(min(1, t * 1.1), .5), .3 * key(t, (0, 0), (.25, -.3), (.55, 1), (1, 0))), r=(key(t, (0, 0), (.3, -20), (.55, 28), (1, 0)), 0, 0))},
                                       {'neck': dict(r=(key(t, (0, 0), (.3, -10), (.5, 40), (1, 0)), 0, 0))}), False)
    return m


@creature
def forbicervo():
    """A stag whose antlers are two pairs of open shears. It fells trees by nodding."""
    m = Model('forbicervo', ink=.02)
    m.voxel, m.tris = .05, 1150
    h = .82
    quad_bones(m, h, .36, -.42, .17, (0, 1.12, .42), (0, 1.5, .6), (0, 1.12, -.6), body=(0, .95, 0), shin=.42)
    coat, cream, dark = '#c96f3f', '#f7dcb4', '#5b3442'
    m.ball((0, 1.0, .28), (.23, .27, .3), coat, 'body')
    m.ball((0, 1.02, -.3), (.215, .235, .31), coat, 'body')
    m.ball((0, 1.0, 0), (.19, .2, .34), coat, 'body')
    m.caps((0, 1.12, .4), (0, 1.46, .56), .175, .13, coat, 'neck')
    m.ball((0, 1.02, .5), (.15, .17, .12), cream, 'body')
    m.ball((0, 1.6, .68), (.19, .19, .21), coat, 'head')
    m.caps((0, 1.55, .8), (0, 1.52, .99), .12, .088, cream, 'head')
    for n, sx, z in (('FL', 1, .36), ('FR', -1, .36), ('BL', 1, -.42), ('BR', -1, -.42)):
        x = sx * .15
        if n[0] == 'B':
            m.ball((x, .9, z), (.1, .2, .15), coat, 'leg' + n)
        m.caps((x, .84, z), (x * 1.08, .44, z), .085, .05, coat, 'leg' + n)
        m.caps((x * 1.08, .42, z), (x * 1.08, .13, z), .047, .042, cream, 'shin' + n)
        m.lathe('shin' + n, (x * 1.08, 0, z + .01), [(.062, 0), (.052, .1), (.045, .12)], dark, sides=8, ink=.012)
    m.painter = lambda p, n, c: mix(c, rgb(cream), .95 if (n.y < -.55 and p.y > .7 and p.y < 1.0) else 0)
    # scarf-like collar: a strip of tailor's tape
    m.lathe('neck', (0, 1.24, .475), [(.2, -.035), (.195, .04)], '#f3cf55', r3=(28, 0, 0), sides=14, cap=False, ink=.012,
            paint=lambda p, n, c: rgb('#3a3548') if (math.atan2(p.x, p.z - .47) * 9 % 1) < .16 else c)
    # shears: handles are the pedicles, blades sweep up and out
    steel, handle = '#dfe6ee', '#d8433f'
    for sx in (-1, 1):
        m.bone('horn' + ('L' if sx > 0 else 'R'), (sx * .06, 1.76, .64), 'head')
        b = 'horn' + ('L' if sx > 0 else 'R')
        m.tube(b, [(sx * .06, 1.74, .66), (sx * .1, 1.8, .63), (sx * .15, 1.84, .6)], [.036, .034, .034], handle, sides=8)
        m.tube(b, [(sx * (.15 + .055 * math.cos(a)), 1.9 + .06 * math.sin(a), .6) for a in [TAU * i / 12 - 1.57 for i in range(13)]], .02, handle, sides=6)
        piv = Vector((sx * .2, 1.98, .59))
        m.egg(b, piv, (.034, .034, .05), '#f3cf55', seg=8, rings=6, ink=.01)
        for (dx, dy, dz, w, L) in ((.55, .85, .12, .085, .56), (.02, 1, -.12, .075, .5)):
            d = Vector((sx * dx, dy, dz)).normalized()
            side = Vector((0, 0, 1)).cross(d).normalized() * sx

            def blade(bm, d=d, side=side, w=w, L=L):
                pts = []
                for t, a, c in ((-.12, .3, .3), (0, .7, .5), (.3, 1, .35), (.65, .75, .2), (1, .06, -.06)):
                    q = piv + d * (t * L) + side * (.1 * t * t)
                    pts.append((q + side * w * a, q - side * w * c))
                n = Vector((0, 0, .012))
                f = [[bm.verts.new(V(p + n * s_)) for p in pr] for pr in pts for s_ in (1,)]
                k_ = [[bm.verts.new(V(p - n)) for p in pr] for pr in pts]
                for a_, b_ in zip(f, f[1:]):
                    bm.faces.new((a_[0], a_[1], b_[1], b_[0]))
                for a_, b_ in zip(k_, k_[1:]):
                    bm.faces.new((a_[1], a_[0], b_[0], b_[1]))
                for i in (0, 1):
                    for a_, b_, c_, e_ in zip(f, f[1:], k_, k_[1:]):
                        bm.faces.new((a_[i], b_[i], e_[i], c_[i]))
                bm.faces.new((f[0][0], f[0][1], k_[0][1], k_[0][0]))
                bm.faces.new((f[-1][0], f[-1][1], k_[-1][1], k_[-1][0]))
            m.part(b, steel, blade, smooth=False, ink=.013)
        m.egg('head', (sx * .27, 1.67, .58), (.13, .05, .07), coat, r3=(0, sx * 15, sx * -14), seg=9, rings=6)
    m.egg('head', (0, 1.565, 1.075), (.05, .04, .034), '#3a2a3a', seg=8, rings=6, ink=.007)
    m.eyes('eyes', (0, 1.65, .82), .05, .128, yaw=38, blush=('head', .145, 1.555, .83, .036))
    m.tube('tail', [(0, 1.12, -.56), (0, 1.2, -.68), (0, 1.12, -.74)], [.06, .07, .02], cream, sides=8)
    g = Quad(m, stride=24, bob=.03, low=.55, two=True, sway=2)
    g.all(walk=1.0, run=.62)

    def snip(a):
        return {'hornL': dict(r=(0, 0, a)), 'hornR': dict(r=(0, 0, -a))}

    def chop(t):
        k = key(t, (0, -.6), (.3, -1), (.46, 1), (.58, .85), (1, -.6))
        return add({'body': dict(r=(5 * k, 0, 0), p=(0, -.02, .1 * k)), 'neck': dict(r=(4 + 34 * k, 0, 0)), 'head': dict(r=(18 + 20 * k, 0, 0)), 'legFL': dict(r=(-10 - 6 * k, 0, 0)), 'shinFL': dict(r=(10, 0, 0)), 'legBL': dict(r=(8, 0, 0)), 'legBR': dict(r=(14, 0, 0)),
                    'tail': dict(r=(-12 * k, 0, 0))}, snip(key(t, (0, 0), (.34, -14), (.47, 15), (.6, 4), (1, 0))))
    m.clip('chop', 1.0, chop)
    m.clip('attack', .75, lambda t: add(g.attack(t), {'neck': dict(r=(key(t, (0, 0), (.3, -12), (.5, 44), (1, 0)), 0, 0))}, snip(key(t, (0, 0), (.35, -16), (.52, 16), (1, 0)))), False)
    return m


@creature
def fornasso():
    """A badger with a cast-iron stove for a belly and a chimney between its ears."""
    m = Model('fornasso', ink=.018)
    m.voxel, m.tris = .045, 950
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .42, 0))
    m.bone('head', (0, .98, .06), 'body')
    m.bone('eyes', (0, 1.1, .2), 'head')
    m.bone('jaw', (0, .98, .2), 'head')
    m.bone('door', (.16, .55, .36), 'body')
    m.bone('fire', (0, .52, .3), 'body')
    m.bone('tail', (0, .4, -.32), 'body')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * .33, .8, .05), 'body')
        m.bone('leg' + n, (sx * .17, .3, .02), 'body')
    fur, white, iron = '#6d6478', '#fff4e2', '#3f4656'
    m.ball((0, .56, -.02), (.37, .42, .34), fur, 'body')
    m.ball((0, .8, 0), (.29, .25, .25), fur, 'body')
    m.ball((0, 1.1, .08), (.25, .21, .23), white, 'head')
    m.caps((0, 1.05, .24), (0, 1.02, .4), .115, .075, white, 'head')
    for sx in (-1, 1):
        L = 'L' if sx > 0 else 'R'
        m.ball((sx * .2, 1.27, .03), (.075, .075, .05), fur, 'head')
        m.caps((sx * .3, .8, .04), (sx * .43, .5, .12), .1, .085, fur, 'arm' + L)
        m.ball((sx * .44, .46, .14), (.095, .085, .1), '#3a3444', 'arm' + L)
        m.caps((sx * .17, .3, .02), (sx * .18, .1, .04), .13, .11, fur, 'leg' + L)
        m.egg('leg' + L, (sx * .18, .07, .09), (.12, .075, .17), '#3a3444', seg=10, rings=6)
        for j in (-1, 0, 1):
            m.tube('arm' + L, [(sx * .44 + j * .045, .43, .21), (sx * .44 + j * .05, .39, .27)], [.018, .004], '#f6ead2', sides=5, ink=.006)
    fc, dk = rgb(fur), rgb('#2e2838')

    def paint(p, n, c):
        if p.y > .93 and p.z > -.1:
            ax = abs(p.x)
            lo, hi = .05 + max(0, p.z - .25) * .02, .15
            if lo < ax < hi and p.z > .02:
                return dk
        return c
    m.painter = paint
    # stove: ring, dark mouth, embers, hinged door with grille
    m.lathe('body', (0, .52, .285), [(.235, 0), (.24, .05), (.2, .075), (.175, .06)], iron, r3=(84, 0, 0), sides=18, cap=False)
    m.egg('fire', (0, .52, .3), (.175, .175, .03), '#ff8a2b', r3=(-6, 0, 0), ink=0, flag=.5, seg=14, rings=6,
          paint=lambda p, n, c: mix(rgb('#ffe27a'), rgb('#f2541b'), min(1, max(0, (p.y - .42) / .2))))
    for i in range(3):
        a = -.5 + i * .5
        m.tube('fire', [(a * .16, .4, .33), (a * .14, .5 + .03 * (i == 1), .335), (a * .1, .58 + .05 * (i == 1), .33)], [.045, .035, .003], '#ffd95a', sides=6, ink=0, flag=.5)
    m.lathe('door', (0, .52, .37), [(.001, 0), (.165, 0), (.17, .025), (.001, .03)], iron, r3=(84, 0, 0), sides=16, ink=.012)
    for i in range(-1, 2):
        m.box('door', (i * .075, .52, .402), (.028, .17, .014), '#ffb046', r3=(-6, 0, 0), bevel=0, ink=0, flag=.5)
    m.egg('door', (-.135, .53, .415), (.022, .035, .022), '#e8b64c', seg=8, rings=6, ink=.008)
    for y in (.32, .72):
        m.lathe('body', (0, y, -.01), [(.375 if y > .5 else .37, -.014), (.385 if y > .5 else .38, 0), (.375, .014)], '#e8b64c', sides=20, cap=False, ink=0) if False else None
    # chimney
    m.lathe('head', (0, 1.26, -.02), [(.075, 0), (.07, .16), (.1, .165), (.1, .2), (.055, .2), (.05, .1)], iron, r3=(-8, 0, 0), sides=12, cap=False)
    m.egg('head', (0, 1.045, .475), (.045, .036, .03), '#2b2438', seg=9, rings=6, ink=.008)
    m.box('jaw', (0, .965, .345), (.09, .035, .12), '#f3dcc4', bevel=.012, ink=.01)
    m.eyes('eyes', (0, 1.13, .285), .034, .105, yaw=24, col='#120d1c')
    for sx in (-1, 1):
        m.egg('eyes', (sx * .1, 1.13, .272), (.043, .05, .02), '#fff4e2', r3=(0, sx * 22, 0), ink=0, seg=10, rings=6)
        m.egg('head', (sx * .175, 1.045, .245), (.034, .022, .014), '#ff9aa8', r3=(0, sx * 40, 0), ink=0, seg=8, rings=5)
    m.tube('tail', [(0, .4, -.3), (0, .42, -.44), (0, .5, -.54)], [.075, .1, .03], fur, sides=9)
    g = Biped(m, stride=26, bob=.03, low=.26, sway=8, arm=26)
    g.neck = 'head'
    fl = lambda t, k=1: {'fire': dict(s=(1, 1 + .08 * k * sn(t, 5), 1))}
    for n, d, lp in (('idle', 3, 1), ('walk', .85, 1), ('run', .55, 1), ('sleep', 3.6, 1), ('eat', 1.6, 1), ('attack', .8, 0), ('hit', .45, 0), ('dazed', 2.2, 1), ('happy', .9, 1), ('carry', .95, 1)):
        m.clip(n, d, (lambda f, k: lambda t: add(f(t), fl(t, k)))(getattr(g, n), .3 if n == 'sleep' else 1), bool(lp))

    def kindle(t):
        puff = key(t, (0, 0), (.35, -1), (.55, 1), (.85, .8), (1, 0))
        return add({'door': dict(r=(0, 105, 0)), 'body': dict(r=(8 * puff, 0, 0), s=(1 + .08 * max(0, -puff), 1 + .05 * max(0, -puff), 1 + .06 * max(0, -puff))), 'head': dict(r=(-14 * min(0, puff) * -1 + 10 * max(0, puff), 0, 0)),
                    'fire': dict(s=1 + .22 * max(0, puff)), 'legL': dict(r=(-6, 0, 6)), 'legR': dict(r=(-6, 0, -6)), 'eyes': dict(s=(1, 1 - .6 * max(0, puff), 1))}, g.arms(-30 - 25 * puff, -30 - 25 * puff, 22))
    m.clip('kindle', 1.5, kindle)
    m.clip('attack', .8, lambda t: kindle(key(t, (0, 0), (.35, .35), (.55, .55), (1, 1))), False)
    return m


@creature
def dondolo():
    """A rocking horse that got tired of staying in one room. Gallops by rocking."""
    m = Model('dondolo', ink=.02)
    m.voxel, m.tris = .05, 1000
    quad_bones(m, .95, .4, -.4, .19, (0, 1.32, .42), (0, 1.78, .72), (0, 1.3, -.55), body=(0, 1.1, 0))
    m.bone('rock', (0, .1, 0), 'root')
    m.bones['body'] = (Vector((0, 1.1, 0)), 'rock')
    paintc, cream, red, gold = '#f3ead8', '#fffaf0', '#d9473f', '#f0b93a'
    m.ball((0, 1.16, .26), (.25, .27, .32), paintc, 'body')
    m.ball((0, 1.17, -.3), (.255, .265, .32), paintc, 'body')
    m.ball((0, 1.14, 0), (.22, .22, .34), paintc, 'body')
    m.caps((0, 1.28, .4), (0, 1.74, .66), .19, .13, paintc, 'neck')
    m.ball((0, 1.82, .74), (.135, .15, .17), paintc, 'head')
    m.caps((0, 1.79, .82), (0, 1.66, 1.02), .11, .09, '#f6c9b8', 'head')
    spots = [(.2, 1.3, -.34, .085), (-.21, 1.22, -.22, .07), (.22, 1.12, -.12, .06), (-.2, 1.3, -.48, .06), (-.22, 1.1, .3, .07), (.2, 1.28, .3, .06), (.15, 1.06, -.45, .055), (-.17, 1.02, -.38, .05)]
    bl = rgb('#5f8fc9')

    def paint(p, n, c):
        for x, y, z, r in spots:
            if (p - Vector((x, y, z))).length < r * 1.25:
                return bl
        return c
    m.painter = paint
    for n, sx, z in (('FL', 1, .4), ('FR', -1, .4), ('BL', 1, -.42), ('BR', -1, -.42)):
        zz = z + (.2 if z > 0 else -.2)
        m.tube('leg' + n, [(sx * .15, 1.08, z), (sx * .2, .7, z + (.12 if z > 0 else -.02)), (sx * .22, .24, zz)], [.11, .068, .055], paintc, sides=9)
        m.lathe('leg' + n, (sx * .22, .15, zz), [(.08, 0), (.066, .12)], '#4b3b52', sides=9)
    # rockers
    for sx in (-1, 1):
        pts = [(sx * .23, .075 + .30 * (z / 1.05) ** 4 + .09 * (z / 1.05) ** 2, z) for z in [-1.05 + 2.1 * i / 14 for i in range(15)]]
        m.tube('rock', pts, [.03] + [.052] * 13 + [.03], red, sides=6, smooth=False, flat=1.3, up=(0, 1, 0))
        for z in (-1.05, 1.05):
            m.egg('rock', (sx * .23, .47, z), .06, gold, seg=9, rings=7)
    for z in (-.3, .3):
        m.tube('rock', [(-.23, .1, z), (.23, .1, z)], .035, gold, sides=7)
    # saddle, bridle, yarn mane
    m.egg('body', (0, 1.385, -.02), (.2, .06, .26), red, seg=12, rings=8)
    m.egg('body', (0, 1.44, -.24), (.17, .09, .05), red, seg=10, rings=7)
    m.lathe('body', (0, 1.16, -.02), [(.262, -.06), (.27, 0), (.262, .06)], gold, r3=(90, 0, 0), sides=18, cap=False, ink=.01)
    m.lathe('head', (0, 1.7, .965), [(.112, -.025), (.112, .025)], red, r3=(58, 0, 0), sides=12, cap=False, ink=.01)
    yarn = ['#e58a2f', '#f0a63c', '#d97325']
    for i in range(9):
        t = i / 8
        c = Vector((0, 1.97, .7)).lerp(Vector((0, 1.38, .2)), t)
        b = 'head' if t < .25 else 'neck'
        for sx in (-1, 1):
            m.tube(b, [c, c + Vector((sx * .1, .06, -.05)), c + Vector((sx * .17, -.06, -.06)), c + Vector((sx * .17, -.2, -.05))], [.04, .055, .05, .012], yarn[i % 3], sides=6, ink=.011)
    m.tube('head', [(0, 1.96, .76), (.02, 2.03, .84), (-.01, 1.95, .92)], [.05, .055, .012], yarn[0], sides=7, ink=.011)
    for sx in (-1, 1):
        m.tube('head', [(sx * .075, 1.93, .7), (sx * .1, 2.07, .69)], [.045, .006], paintc, sides=7)
        m.egg('head', (sx * .045, 1.665, 1.085), (.014, .018, .012), '#6b4350', seg=6, rings=5, ink=0)
    for i in range(6):
        a = TAU * i / 6
        o = Vector((math.cos(a) * .05, math.sin(a) * .05, 0))
        m.tube('tail', [Vector((0, 1.3, -.56)) + o * .4, Vector((0, 1.36, -.74)) + o, Vector((0, 1.12, -.88)) + o * 1.5, Vector((0, .8, -.86)) + o], [.03, .055, .055, .01], yarn[i % 3], sides=6, ink=.011)
    m.lathe('tail', (0, 1.33, -.62), [(.075, -.03), (.075, .03)], red, r3=(80, 0, 0), sides=10, cap=False, ink=.01)
    m.eyes('eyes', (0, 1.85, .87), .036, .1, yaw=52, blush=('head', .115, 1.76, .87, .03))
    g = Quad(m, stride=8, bob=.0, low=.0, sway=0)

    def rock(a, y=0):
        return {'rock': dict(r=(a, 0, 0), p=(0, y, 0))}

    def gal(t, A, hop, lead=0):
        return add(rock(A * sn(t), hop * max(0, cs(t, 1, .1))), {'neck': dict(r=(-A * .8 * sn(t, 1, .12) + lead, 0, 0)), 'head': dict(r=(-A * .4 * sn(t, 1, .2), 0, 0)), 'tail': dict(r=(-14 - A * 1.6 * sn(t, 1, .3), 0, 0)),
                   'legFL': dict(r=(-A * .5 * cs(t), 0, 0)), 'legFR': dict(r=(-A * .5 * cs(t), 0, 0))})
    m.clip('idle', 3, lambda t: add(rock(2.2 * sn(t)), {'head': dict(r=(3 * sn(t, 1, .2), 8 * sn(t, 1, .6), 0)), 'tail': dict(r=(0, 14 * sn(t, 2), 0))}, blink(t, .3, .75)))
    m.clip('walk', .8, lambda t: gal(t, 9, .06))
    m.clip('run', .5, lambda t: gal(t, 16, .26, 8))
    m.clip('carry', .9, lambda t: gal(t, 7, .04))
    m.clip('sleep', 3.6, lambda t: add(rock(6 + 1.2 * sn(t)), SHUT, {'neck': dict(r=(34, 0, 0)), 'head': dict(r=(16 + 2 * sn(t), 0, 6))}))
    m.clip('eat', 1.6, lambda t: add(rock(9), {'neck': dict(r=(46 + 5 * sn(t, 4), 0, 0)), 'head': dict(r=(6 + 9 * sn(t, 4, .1), 0, 0)), 'tail': dict(r=(0, 20 * sn(t, 3), 0))}))
    m.clip('attack', .8, lambda t: add(rock(key(t, (0, 0), (.35, -26), (.55, 24), (1, 0)), key(t, (0, 0), (.35, .1), (.5, .2), (.6, 0), (1, 0))), {'legFL': dict(r=(key(t, (0, 0), (.35, -50), (.55, 10), (1, 0)), 0, 0)), 'legFR': dict(r=(key(t, (0, 0), (.38, -35), (.55, 10), (1, 0)), 0, 0))}), False)
    m.clip('hit', .45, lambda t: add(rock(key(t, (0, 0), (.2, -18), (.6, 8), (1, 0))), {'eyes': dict(s=(1.1, key(t, (0, 1), (.2, .25), (1, 1)), 1))}), False)
    m.clip('dazed', 2.2, lambda t: add(rock(8 * sn(t)), {'rock': dict(r=(0, 0, 5 * cs(t))), 'head': dict(r=(10, 9 * cs(t), 9 * sn(t))), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}))
    m.clip('happy', .8, lambda t: add(gal(t, 18, .3), {'eyes': dict(s=(1.1, .35, 1)), 'tail': dict(r=(-20, 30 * sn(t, 2), 0))}))
    m.clip('work', .8, lambda t: gal(t, 8, .05))
    return m


def outline(m):
    """Side silhouette of the rest pose as a closed loop the player will trace: [[x, y]...] in 0..1."""
    import mathutils
    me = m.ob.data
    N = 56
    pts = [(-v.co.y, v.co.z) for v in me.vertices]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    sc = (N - 9) / max(x1 - x0, y1 - y0)
    ox, oy = (N - (x1 - x0) * sc) / 2, (N - (y1 - y0) * sc) / 2
    g = [[0] * N for _ in range(N)]
    q = [((p[0] - x0) * sc + ox, (p[1] - y0) * sc + oy) for p in pts]
    for poly in me.polygons:
        a, b, c = (q[i] for i in poly.vertices)
        for iy in range(max(0, int(min(a[1], b[1], c[1])) - 1), min(N, int(max(a[1], b[1], c[1])) + 2)):
            for ix in range(max(0, int(min(a[0], b[0], c[0])) - 1), min(N, int(max(a[0], b[0], c[0])) + 2)):
                if not g[iy][ix] and mathutils.geometry.intersect_point_tri_2d((ix + .5, iy + .5), a, b, c):
                    g[iy][ix] = 1
    for _ in range(2):  # close small gaps so the line stays drawable
        g = [[1 if any(g[max(0, min(N - 1, y + dy))][max(0, min(N - 1, x + dx))] for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))) else 0 for x in range(N)] for y in range(N)]
    g = [[1 if all(g[max(0, min(N - 1, y + dy))][max(0, min(N - 1, x + dx))] for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))) else 0 for x in range(N)] for y in range(N)]
    # Moore boundary walk
    st = next((x, y) for y in range(N) for x in range(N) if g[y][x])
    ring = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    cur, d, loop = st, 0, [st]
    for _ in range(4000):
        for k in range(8):
            e = (d + 5 + k) % 8 if loop[1:] else k
            x, y = cur[0] + ring[e][0], cur[1] + ring[e][1]
            if 0 <= x < N and 0 <= y < N and g[y][x]:
                cur, d = (x, y), e
                break
        if cur == st:
            break
        loop.append(cur)
    # smooth + resample to a readable number of anchors
    n = len(loop)
    sm = [(sum(loop[(i + j) % n][0] for j in range(-2, 3)) / 5, sum(loop[(i + j) % n][1] for j in range(-2, 3)) / 5) for i in range(n)]
    L = [0]
    for i in range(n):
        a, b = sm[i], sm[(i + 1) % n]
        L.append(L[-1] + math.dist(a, b))
    out, K = [], 40
    for k in range(K):
        t = L[-1] * k / K
        i = next(i for i in range(n) if L[i + 1] >= t)
        f = (t - L[i]) / max(L[i + 1] - L[i], 1e-6)
        a, b = sm[i], sm[(i + 1) % n]
        out.append([round((a[0] + (b[0] - a[0]) * f) / N, 3), round(1 - (a[1] + (b[1] - a[1]) * f) / N, 3)])
    return out


def main(table, argv, after=None):
    out = argv[0]
    shots = argv[argv.index('--shots') + 1] if '--shots' in argv else None
    ids = [a for a in argv[1:] if a in table] or list(table)
    meta = {}
    for i in ids:
        reset()
        m = table[i]()
        m.build()
        print('BUILT', m.report())
        if after:
            meta[i] = after(m)
        m.export(f'{out}/{i}.raw.glb')
        if shots:
            cam = kit.stage((360, 360))
            bb = [Vector(b) for b in m.ob.bound_box]
            h = max(b.z for b in bb)
            sz = max(h, max(b.y for b in bb) - min(b.y for b in bb), max(b.x for b in bb) - min(b.x for b in bb)) * 1.3
            m.arm.animation_data.action = None
            names = [c[0] for c in m.clips]
            seq = [('rest', None, 0, 32), ('side', None, 0, 90), ('front', None, 0, 0), ('back', None, 0, 205)]
            for c in ('walk', 'run', 'chop', 'swing1', 'draw', 'glide', 'ride', 'mine', 'water', 'kindle', 'craft', 'sow', 'sing', 'guard', 'work', 'attack', 'sleep', 'happy', 'fly', 'swim'):
                if c in names and len(seq) < 12:
                    seq.append((c, next(x for x in m.clips if x[0] == c)[2], .47 if c != 'walk' else .25, 50))
            for k, (n, fn, t, yaw) in enumerate(seq):
                m.pose(fn or (lambda t: {}), t)
                kit.shoot(cam, f'{shots}/{i}_{k:02d}.png', (0, h * .5, 0), sz, yaw=yaw)
    return meta


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    meta = main(ALL, argv, after=outline)
    p = f'{argv[0]}/outlines.json'
    old = json.load(open(p)) if os.path.exists(p) else {}
    old.update(meta)
    json.dump(old, open(p, 'w'))
