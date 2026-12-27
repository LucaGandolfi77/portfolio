"""The eighteen animals of the notebook, in the same painted-wood manner, each with its own skeleton and clips.

    blender -b --factory-startup -P blender/fauna.py -- <out dir> [--shots <dir>] [ids...]
Clips: idle, move, flee (and what each does best inside idle).
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403


def S(t, k=1, o=0):
    return math.sin(math.tau * (t * k + o))


def ease(a, b, v):
    t = max(0, min(1, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def win(t, a, b, c, d):
    return ease(a, b, t) * (1 - ease(c, d, t))


def two(a, b, y0, y1):
    a, b = rgb(a), rgb(b)
    return lambda p, n, c: tuple(q * (1 + .05 * math.sin(p.z * 60 + p.y * 40)) for q in mix(a, b, ease(y0, y1, p.y)))


def wader(id, leg, body, neck, bill, back, belly, wing, legc, billc, headc=None, cap=None, curve=0.0, eye='#2a2320', big=1.0, bent=False):
    """leg length, body (half length, half height), neck length, bill length."""
    m = Model(id)
    L, (bl, bh) = leg, body
    y = L + bh * .6
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, y, 0))
    m.bone('neck1', (0, y + bh * .35, bl * .72), 'body')
    m.bone('neck2', (0, y + bh * .35 + neck * .5, bl * .95), 'neck1')
    hy, hz = y + bh * .35 + neck, bl * .95
    m.bone('head', (0, hy, hz), 'neck2')
    m.egg('body', (0, y, 0), (bh * .82, bh, bl), back, r3=(-10, 0, 0), seg=14, rings=9, paint=two(belly, back, y - bh * .7, y + bh * .25))
    m.egg('body', (0, y + bh * .1, -bl * 1.02), (bh * .4, bh * .24, bl * .45), wing, r3=(14, 0, 0), seg=8, rings=6)
    r = bh * .3
    m.tube('neck1', [(0, y + bh * .1, bl * .55), (0, y + bh * .5 + neck * .12, bl * .86), (0, y + bh * .35 + neck * .5, bl * .95)], [r * 1.7, r * 1.05, r * .72], belly if headc is None else headc, sides=9, bend=lambda p: [('body', max(.001, 1 - ease(y, y + bh * .7, p.y))), ('neck1', ease(y, y + bh * .7, p.y))])
    m.tube('neck2', [(0, y + bh * .35 + neck * .46, bl * .95), (0, hy, hz)], [r * .72, r * .66], headc or belly, sides=9)
    hr = max(r * .95, .034 * big)
    m.egg('head', (0, hy + hr * .4, hz + hr * .4), (hr * .85, hr * .95, hr * 1.25), headc or belly, seg=11, rings=8)
    b0 = Vector((0, hy + hr * .35, hz + hr * 1.3))
    pts = [b0 + Vector((0, curve * (i / 4) ** 2 * bill, bill * i / 4 * (1 if not bent else 1 - .25 * (i / 4) ** 2))) for i in range(5)]
    m.tube('head', pts, [hr * (.62 if bent else .4), hr * (.6 if bent else .32), hr * (.52 if bent else .24), hr * (.34 if bent else .15), .003], billc, sides=6, paint=(lambda p, n, c: rgb('#2a2320') if p.z > b0.z + bill * .52 else c) if bent else None)
    for sx in (-1, 1):
        m.egg('head', (sx * hr * .74, hy + hr * .62, hz + hr * .75), (.008 * big, .011 * big, .011 * big), eye, seg=6, rings=5)
    if cap:
        m.egg('head', (0, hy + hr * .85, hz + hr * .1), (hr * .72, hr * .62, hr * 1.15), cap, seg=9, rings=6)
        if id == 'airone':
            m.tube('head', [(0, hy + hr * .9, hz - hr * .6), (0, hy + hr * .5, hz - hr * 3.2)], [hr * .3, .003], cap, sides=5)
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('wing' + n, (sx * bh * .62, y + bh * .4, bl * .3), 'body')
        m.egg('wing' + n, (sx * bh * .78, y + bh * .08, -bl * .28), (bh * .17, bh * .62, bl * .92), wing, r3=(-7, sx * -5, 0), seg=10, rings=7)
        m.bone('leg' + n, (sx * bh * .34, L, 0), 'body')
        m.bone('shin' + n, (sx * bh * .34, L * .52, -.012), 'leg' + n)
        m.tube('leg' + n, [(sx * bh * .34, L + bh * .25, 0), (sx * bh * .34, L * .52, -.012)], [.016 * big, .011 * big], legc, sides=6)
        m.egg('shin' + n, (sx * bh * .34, L * .52, -.012), (.017 * big,) * 3, legc, seg=6, rings=5)
        m.tube('shin' + n, [(sx * bh * .34, L * .52, -.012), (sx * bh * .34, .01, 0)], [.011 * big, .01 * big], legc, sides=6)
        for a in (-28, 0, 28):
            m.tube('shin' + n, [(sx * bh * .34, .012, 0), (sx * bh * .34 + math.sin(math.radians(a)) * .085 * big, .006, math.cos(math.radians(a)) * .085 * big)], [.009 * big, .004], legc, sides=4)

    def idle(t):
        if bent:  # flamingo: head down, sifting
            k = .82 + .18 * S(t, 1)
            return {'body': dict(r=(12 * k, 0, 0)), 'neck1': dict(r=(92 * k, 0, 0)), 'neck2': dict(r=(58 * k, 4 * S(t, 2), 0)), 'head': dict(r=(12 + 5 * S(t, 3), 6 * S(t, 2), 0)), 'legR': dict(r=(-8, 0, 0)), 'shinR': dict(r=(10, 0, 0))}
        d = win(t, .52, .6, .74, .84)
        return {'body': dict(p=(0, .006 * S(t), 0), r=(14 * d, 0, 0)), 'neck1': dict(r=(-14 + 70 * d + 2 * S(t), 0, 0)), 'neck2': dict(r=(22 + 12 * d, 0, 0)), 'head': dict(r=(-8 + 14 * d + 5 * S(t, 4) * d, 16 * win(t, .12, .16, .32, .38) - 14 * win(t, .4, .43, .48, .52), 0)),
                'wingL': dict(r=(0, 0, 2 * S(t))), 'wingR': dict(r=(0, 0, -2 * S(t)))}

    def move(t):
        o = {'body': dict(p=(0, .01 * abs(S(t)), 0), r=(3, 0, 1.5 * S(t))), 'neck1': dict(r=(-10 + 9 * S(t, 2), 0, 0)), 'neck2': dict(r=(16 - 9 * S(t, 2), 0, 0)), 'head': dict(r=(-6, 0, 0))}
        for n, q in (('L', 0), ('R', .5)):
            o['leg' + n] = dict(r=(-26 * S(t, 1, q), 0, 0))
            o['shin' + n] = dict(r=(8 + 52 * max(0, S(t, 1, q + .25)), 0, 0))
        return o

    def flee(t):
        a, c = S(t), S(t, 1, -.2)
        return {'body': dict(p=(0, .1 * -a, 0), r=(16, 0, 0)), 'neck1': dict(r=(34, 0, 0)), 'neck2': dict(r=(12, 0, 0)), 'head': dict(r=(-52, 0, 0)), 'wingL': dict(r=(0, -78, 62 * a + 74), s=(1, 1, 1.7)), 'wingR': dict(r=(0, 78, -62 * a - 74), s=(1, 1, 1.7)),
                'legL': dict(r=(68 + 4 * c, 0, 0)), 'legR': dict(r=(62 + 4 * c, 0, 0)), 'shinL': dict(r=(6, 0, 0)), 'shinR': dict(r=(9, 0, 0))}
    m.clip('idle', 4.2, idle)
    m.clip('move', 1.3, move)
    m.clip('flee', .55, flee)
    return m


def perched(id, s, back, belly, wing, bill, billc, spread=False, tail=.5, cheek=None):
    m = Model(id)
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .09 * s, 0))
    m.bone('head', (0, .33 * s, .035 * s), 'body')
    m.egg('body', (0, .19 * s, 0), (.085 * s, .15 * s, .1 * s), back, r3=(24, 0, 0), seg=12, rings=9, paint=lambda p, n, c: rgb(belly) if n.z > .25 and p.z > 0 else rgb(back))
    m.tube('body', [(0, .12 * s, -.07 * s), (0, -.02 * s, -.17 * s * (1 + tail * .3))], [.045 * s, .03 * s], wing, sides=5, flat=.4)
    m.egg('head', (0, .385 * s, .05 * s), (.068 * s, .072 * s, .08 * s), back, seg=11, rings=8)
    m.tube('head', [(0, .385 * s, .11 * s), (0, .38 * s, (.11 + bill) * s)], [.021 * s, .003], billc, sides=6)
    if spread:
        m.tube('head', [(0, .3 * s, .03 * s), (0, .24 * s, .05 * s)], [.045 * s, .06 * s], back, sides=8)
        m.tube('head', [(0, .37 * s, (.105 + bill) * s), (0, .345 * s, (.115 + bill) * s)], [.01 * s, .004], billc, sides=5)
    if cheek:
        for sx in (-1, 1):
            m.egg('head', (sx * .05 * s, .37 * s, .06 * s), (.024 * s, .026 * s, .035 * s), cheek, seg=7, rings=5)
        m.egg('head', (0, .335 * s, .085 * s), (.04 * s, .024 * s, .035 * s), '#f4ead6', seg=7, rings=5)
    for sx in (-1, 1):
        m.egg('head', (sx * .055 * s, .405 * s, .085 * s), (.01 * s, .013 * s, .013 * s), '#2a2320', seg=6, rings=5)
        n = 'L' if sx > 0 else 'R'
        m.bone('wing' + n, (sx * .07 * s, .27 * s, .01 * s), 'body')
        m.egg('wing' + n, (sx * .088 * s, .165 * s, -.025 * s), (.022 * s, .125 * s, .075 * s), wing, r3=(22, 0, 0), seg=9, rings=7)
        m.tube('body', [(sx * .03 * s, .08 * s, .01 * s), (sx * .032 * s, 0, .02 * s), (sx * .034 * s, 0, .06 * s)], .009 * s, billc if not spread else '#3a3632', sides=5)

    def idle(t):
        h = 34 * win(t, .1, .13, .34, .38) - 40 * win(t, .5, .54, .72, .77)
        o = {'body': dict(r=(2 * S(t), 0, 0)), 'head': dict(r=(6 * win(t, .8, .84, .9, .95), h, 6 * S(t, 2)))}
        if spread:
            for n, q in (('L', 1), ('R', -1)):
                o['wing' + n] = dict(r=(6 * S(t, 2), q * 24, q * (102 + 5 * S(t, 3))), s=(1, 1.5, 1.5))
        return o

    def flee(t):
        a = S(t)
        return {'body': dict(p=(0, .05 * -a * s, 0), r=(52, 0, 0)), 'head': dict(r=(-46, 0, 0)), 'wingL': dict(r=(0, 0, 60 * a + 88), s=(1, 1.7, 1.4)), 'wingR': dict(r=(0, 0, -60 * a - 88), s=(1, 1.7, 1.4))}
    m.clip('idle', 4.0, idle)
    m.clip('move', 4.0, idle)
    m.clip('flee', .3, flee)
    return m


def granchio():
    m = Model('granchio')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .1, 0))
    m.egg('body', (0, .11, 0), (.17, .062, .125), '#7a8a4a', seg=14, rings=8, paint=lambda p, n, c: tuple(q * (1 + .15 * math.sin(p.x * 60) * math.sin(p.z * 60)) for q in (rgb('#d9b98a') if n.y < -.2 else c)))
    for sx, n in ((1, 'L'), (-1, 'R')):
        m.tube('body', [(sx * .045, .15, .1), (sx * .05, .205, .115)], .009, '#7a8a4a', sides=5)
        m.egg('body', (sx * .05, .215, .118), (.017, .02, .017), '#2a2320', seg=7, rings=5)
        for i in range(4):
            z = .07 - i * .055
            b = m.bone(f'leg{n}{i}', (sx * .14, .1, z), 'body')
            m.tube(b, [(sx * .13, .1, z), (sx * .235, .15, z * 1.5), (sx * .3, .0, z * 1.9)], [.017, .014, .005], '#94603e', sides=5)
        c = m.bone('claw' + n, (sx * .13, .11, .1), 'body')
        m.tube(c, [(sx * .12, .11, .09), (sx * .2, .13, .16), (sx * .15, .13, .22)], [.02, .023, .028], '#a8503c', sides=6)
        big = 1.25 if sx > 0 else 1
        m.egg(c, (sx * .125, .135, .25), (.04 * big, .033 * big, .055 * big), '#b4472f', r3=(0, -sx * 30, 0), seg=9, rings=6)
        t = m.bone('tip' + n, (sx * .11, .15, .28), c)
        m.tube(t, [(sx * .115, .155, .28), (sx * .08, .165, .35)], [.018 * big, .004], '#c9674a', sides=5)
        m.tube(c, [(sx * .1, .12, .28), (sx * .07, .125, .35)], [.02 * big, .004], '#c9674a', sides=5)

    def legs(t, k, o):
        for sx, n in ((1, 'L'), (-1, 'R')):
            for i in range(4):
                a = S(t, k, i * .5 + (0 if sx > 0 else .25))
                o[f'leg{n}{i}'] = dict(r=(0, 0, sx * 14 * max(0, a)), p=(sx * .02 * S(t, k, i * .5 + .25), 0, 0))
        return o
    m.clip('idle', 3.6, lambda t: {'body': dict(p=(0, .006 * S(t), 0)), 'clawL': dict(r=(-26 * win(t, .3, .4, .55, .65), 0, 0)), 'clawR': dict(r=(-10 * S(t, 2), 0, 0)), 'tipL': dict(r=(-22 * abs(S(t, 3)), 0, 0)), 'tipR': dict(r=(-16 * abs(S(t, 2, .2)), 0, 0))})
    m.clip('move', .5, lambda t: legs(t, 1, {'body': dict(p=(0, .012 * abs(S(t)), 0), r=(0, 90, 0))}))
    m.clip('flee', .28, lambda t: legs(t, 1, {'body': dict(p=(0, .02 * abs(S(t)), 0), r=(0, 90, 0)), 'clawL': dict(r=(-48, 0, 0)), 'clawR': dict(r=(-48, 0, 0))}))
    return m


def spine(id, pts, radii, col, belly, n, amp, waves, fin=None, extra=None, jump=False, upright=False, dur=1.4):
    """Fish, eel and seahorse: a tube on a chain of bones."""
    m = Model(id)
    m.bone('root', (0, 0, 0))
    m.bone('body', tuple(pts[0]))
    P = [Vector(p) for p in pts]
    names = ['body']
    for i in range(1, n):
        q = i / n * (len(P) - 1)
        k = int(q)
        names.append(m.bone(f's{i}', tuple(P[k].lerp(P[k + 1], q - k)), names[-1]))
    at = [Vector(m.bones[b][0]) for b in names]

    def w(p):
        ds = sorted(((p - a).length, b) for a, b in zip(at, names))[:2]
        t = [1 / (d + .008) ** 2 for d, _ in ds]
        return [(b, x / sum(t)) for (_, b), x in zip(ds, t)]
    m.tube('body', pts, radii, col, sides=10, bend=w, paint=lambda p, nn, c: mix(rgb(belly), rgb(col), ease(-.35, .25, nn.y)))
    if extra:
        extra(m, w)

    def swim(k, sp):
        def f(t):
            o = {'root': dict(p=(0, 0, 0))}
            for i, b in enumerate(names):
                a = amp * k * (.35 + i / n) * S(t, 1, -i / n * waves)
                o[b] = dict(r=(a if upright else 0, 0 if upright else a, 0))
            if jump and sp:
                h = win(t, .0, .35, .4, .8)
                o['body'] = dict(r=(-60 * (1 - ease(0, .75, t) * 2), 0, 0), p=(0, .95 * h, 0))
            return o
        return f
    if jump:  # the mullet leaps once per cycle
        def leap(t):
            if t < .62:
                return swim(1, False)((t / .62 * 3) % 1)
            u = (t - .62) / .38
            o = swim(1.3, False)((u * 3) % 1)
            o['body'] = dict(r=(-62 + 124 * u, 0, 0), p=(0, 1.25 * math.sin(math.pi * u), 0))
            return o
        m.clip('idle', 4.6, leap)
    else:
        m.clip('idle', dur * 1.6, swim(.7, False))
    m.clip('move', dur, swim(1, False))
    m.clip('flee', dur * .4, swim(1.4, False))
    return m


def cefalo():
    def x(m, w):
        m.plate('s4', [(0, 0), (-.13, .13), (-.09, 0), (-.13, -.12)], .012, '#6d7f86', at=(0, 0, -.33), r3=(0, -90, 0), bend=w)
        m.plate('s2', [(.06, 0), (0, .09), (-.06, .0)], .01, '#6d7f86', at=(0, .06, .02), r3=(0, -90, 0), bend=w)
        for sx in (-1, 1):
            m.egg('body', (sx * .042, .02, .27), (.008, .015, .015), '#f4ead6', seg=7, rings=5)
            m.egg('body', (sx * .047, .02, .273), (.006, .009, .009), '#2a2320', seg=6, rings=5)
    return spine('cefalo', [(0, 0, .33), (0, 0, .24), (0, 0, .08), (0, 0, -.1), (0, 0, -.24), (0, 0, -.34)], [.02, .055, .075, .062, .035, .018], '#8ea6b0', '#eef0ea', 5, 15, .8, extra=x, jump=True, dur=.8)


def anguilla():
    def x(m, w):
        m.tube('body', [(0, .045, .2), (0, .062, -.1), (0, .05, -.5), (0, .02, -.72)], [.004, .03, .028, .005], '#4c5a3c', sides=5, flat=.25, up=(1, 0, 0), bend=w)
        for sx in (-1, 1):
            m.egg('body', (sx * .03, .02, .4), (.007, .01, .01), '#e8c65a', seg=6, rings=5)
    return spine('anguilla', [(0, 0, .46), (0, 0, .36), (0, 0, .1), (0, 0, -.2), (0, 0, -.5), (0, 0, -.74)], [.02, .045, .05, .046, .032, .008], '#5a6a44', '#e3d9b0', 8, 24, 1.3, extra=x, dur=1.3)


def cavalluccio():
    pts = [(0, .3, .02), (0, .24, .045), (0, .14, .04), (0, .04, 0), (0, -.06, .0), (0, -.12, .04), (0, -.1, .085), (0, -.065, .07)]

    def x(m, w):
        m.egg('body', (0, .34, .05), (.034, .038, .045), '#dba24a', seg=9, rings=7)
        m.tube('body', [(0, .335, .085), (0, .315, .15)], [.017, .012], '#dba24a', sides=7)
        for i in range(4):
            m.tube('body', [(0, .37 - i * .035, .02 - i * .012), (0, .41 - i * .045, -.012 - i * .012)], [.012, .002], '#b4472f', sides=4)
        f = m.bone('fin', (0, .14, 0), 's2')
        m.plate(f, [(0, -.045), (-.06, -.02), (-.065, .03), (0, .05)], .008, '#f0cf8a', at=(0, .15, .0), r3=(0, -90, 0))
        for sx in (-1, 1):
            m.egg('body', (sx * .03, .35, .066), (.007, .011, .011), '#2a2320', seg=6, rings=5)
    m = spine('cavalluccio', pts, [.03, .036, .046, .035, .024, .017, .012, .006], '#dba24a', '#f0cf8a', 6, 5, .6, extra=x, upright=True, dur=2.4)
    for i, (n, d, fn, lp) in enumerate(m.clips):
        m.clips[i] = (n, d, lambda t, fn=fn: {**fn(t), 'root': dict(p=(0, .03 * S(t), 0)), 'fin': dict(r=(0, 26 * S(t, 12), 0))}, lp)
    return m


def medusa():
    m = Model('medusa')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, 0, 0))
    m.lathe('body', (0, 0, 0), [(.2, -.05), (.26, -.02), (.27, .04), (.22, .15), (.12, .22), (0, .24)], '#e9e4f0', sides=16, paint=lambda p, n, c: rgb('#6b62a8') if p.y < .0 else c)
    m.lathe('body', (0, 0, 0), [(.2, -.05), (.12, .02), (0, .04)], '#c9bfe0', sides=16)
    for i in range(8):
        a = math.tau * i / 8
        b = m.bone(f'arm{i}', (math.sin(a) * .09, -.02, math.cos(a) * .09), 'body')
        m.tube(b, [(math.sin(a) * .08, 0, math.cos(a) * .08), (math.sin(a) * .11, -.14, math.cos(a) * .11), (math.sin(a) * .07, -.3, math.cos(a) * .07)], [.03, .042, .012], '#d9d2e8' if i % 2 else '#a99ccf', sides=6)

    def f(t):
        k = S(t)
        o = {'root': dict(p=(0, .05 * S(t, 1, -.2), 0)), 'body': dict(s=(1 + .09 * k, 1 - .1 * k, 1 + .09 * k), r=(5 * S(t, 1, .3), 0, 4 * S(t)))}
        for i in range(8):
            a = math.tau * i / 8
            q = -16 * S(t, 1, -.15) - 6
            o[f'arm{i}'] = dict(r=(q * math.cos(a), 0, -q * math.sin(a)))
        return o
    for n in ('idle', 'move', 'flee'):
        m.clip(n, 2.6, f)
    return m


def testuggine():
    m = Model('testuggine')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .06, 0))
    m.bone('neck', (0, .09, .13), 'body')
    m.lathe('body', (0, .05, 0), [(.15, -.02), (.19, .0), (.185, .035), (.13, .1), (.06, .128), (0, .132)], '#4c5a34', sides=12, smooth=False, paint=lambda p, n, c: rgb('#e8c65a') if (math.sin(p.x * 90) * math.sin(p.z * 80)) > .78 else c)
    m.lathe('body', (0, .03, 0), [(.0, 0), (.16, .0), (.17, .02)], '#d9b45a', sides=12)
    m.tube('neck', [(0, .08, .12), (0, .13, .23)], [.036, .03], '#5a5a3a', sides=8)
    m.egg('neck', (0, .15, .255), (.034, .032, .045), '#5a5a3a', seg=9, rings=7, paint=lambda p, n, c: rgb('#e8c65a') if math.sin(p.y * 200) > .5 else c)
    for sx in (-1, 1):
        m.egg('neck', (sx * .029, .16, .27), (.006, .009, .009), '#2a2320', seg=6, rings=5)
        for k, z in (('F', .11), ('B', -.11)):
            b = m.bone(f'leg{k}{"L" if sx > 0 else "R"}', (sx * .12, .06, z), 'body')
            m.tube(b, [(sx * .1, .05, z), (sx * .2, .035, z * 1.35), (sx * .235, .008, z * 1.6)], [.03, .026, .018], '#5a5a3a', sides=6)
    m.tube('body', [(0, .04, -.16), (0, .015, -.27)], [.018, .003], '#5a5a3a', sides=5)
    wk = lambda k: (lambda t: {'body': dict(p=(0, .006, 0), r=(0, 5 * S(t), 3 * S(t))), 'neck': dict(r=(-8, -6 * S(t), 0)), 'legFL': dict(r=(0, k * S(t), 0)), 'legBR': dict(r=(0, -k * S(t), 0)), 'legFR': dict(r=(0, k * S(t), 0)), 'legBL': dict(r=(0, -k * S(t), 0))})  # noqa: E731
    m.clip('idle', 5, lambda t: {'neck': dict(r=(-24 + 4 * S(t), 22 * win(t, .3, .36, .5, .56) - 18 * win(t, .65, .7, .8, .86), 0), p=(0, 0, .02)), 'legBL': dict(r=(0, 12 + 8 * win(t, .1, .14, .2, .24), 0)), 'legBR': dict(r=(0, -12, 0))})
    m.clip('move', 1.6, wk(26))
    m.clip('flee', .7, wk(34))
    return m


def libellula():
    m = Model('libellula')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, 0, 0))
    m.egg('body', (0, 0, .05), (.022, .026, .04), '#2f7f86', seg=8, rings=6)
    m.tube('body', [(0, 0, .02), (0, .008, -.1), (0, 0, -.22)], [.014, .011, .012], '#d8743a', sides=6, paint=lambda p, n, c: rgb('#2a2320') if math.sin(p.z * 150) > .6 else c)
    for sx in (-1, 1):
        m.egg('body', (sx * .018, .008, .095), (.018, .02, .018), '#b4472f', seg=7, rings=6)
        for k, z, y in (('F', .055, 10), ('B', .025, -14)):
            b = m.bone(f'w{k}{"L" if sx > 0 else "R"}', (sx * .015, .02, z), 'body')
            m.egg(b, (sx * .125, .022, z + sx * 0 - (.02 if k == 'B' else -.01)), (.115, .0028, .026), '#dff0ee', r3=(0, sx * y, 0), seg=8, rings=4, flag=.5)

    def f(t, k=1):
        o = {'root': dict(p=(.03 * S(t), .03 * S(t, 2), .02 * S(t, 1, .25)))}
        a = 34 * S(t, 24 * k)
        o.update({'wFL': dict(r=(0, 0, a)), 'wFR': dict(r=(0, 0, -a)), 'wBL': dict(r=(0, 0, -a)), 'wBR': dict(r=(0, 0, a))})
        return o
    m.clip('idle', 2, f)
    m.clip('move', 2, f)
    m.clip('flee', 1, lambda t: f(t, .5))
    return m


def lontra():
    m = Model('lontra')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .17, -.12))
    m.bone('chest', (0, .19, .12), 'body')
    m.bone('head', (0, .27, .3), 'chest')
    m.bone('tail1', (0, .15, -.32), 'body')
    m.bone('tail2', (0, .1, -.55), 'tail1')
    B, C = '#6b4a34', '#d9b98f'
    w = lambda p: [('body', max(.001, 1 - ease(-.08, .12, p.z))), ('chest', ease(-.08, .12, p.z))]  # noqa: E731
    pt = lambda p, n, c: mix(rgb(C), rgb(B), ease(-.6, .1, n.y)) if p.z > .05 else rgb(B)  # noqa: E731
    m.tube('body', [(0, .16, -.36), (0, .18, -.24), (0, .19, -.02), (0, .19, .16), (0, .24, .28), (0, .27, .32)], [.05, .105, .1, .095, .075, .06], B, sides=11, bend=w, paint=pt)
    m.egg('head', (0, .3, .37), (.075, .068, .09), B, seg=11, rings=8, paint=pt)
    m.egg('head', (0, .28, .445), (.045, .032, .035), C, seg=9, rings=6)
    m.egg('head', (0, .3, .475), (.016, .012, .012), '#2a2320', seg=7, rings=5)
    m.tube('tail1', [(0, .16, -.32), (0, .1, -.55)], [.055, .036], B, sides=8)
    m.tube('tail2', [(0, .1, -.55), (0, .07, -.82)], [.036, .008], B, sides=8)
    for sx, n in ((1, 'L'), (-1, 'R')):
        m.egg('head', (sx * .06, .35, .34), (.018, .018, .012), B, seg=7, rings=5)
        m.egg('head', (sx * .045, .32, .43), (.009, .012, .01), '#2a2320', seg=6, rings=5)
        for k, z, b in (('F', .14, 'chest'), ('B', -.24, 'body')):
            q = m.bone('leg' + k + n, (sx * .07, .14, z), b)
            m.tube(q, [(sx * .07, .15, z), (sx * .085, .04, z), (sx * .085, .015, z + .06)], [.034, .024, .02], B, sides=7)

    def idle(t):  # sits up, looks round
        k = win(t, .15, .28, .78, .92)
        return {'body': dict(r=(-34 * k, 0, 0), p=(0, .02 * k, 0)), 'chest': dict(r=(-26 * k, 0, 0)), 'head': dict(r=(48 * k + 3 * S(t, 2), 34 * win(t, .35, .4, .5, .54) - 30 * win(t, .56, .6, .7, .74), 0)), 'tail1': dict(r=(24 * k, 6 * S(t), 0)),
                'legFL': dict(r=(-30 * k, 0, 0)), 'legFR': dict(r=(-38 * k, 0, 0)), 'legBL': dict(r=(34 * k, 0, 0)), 'legBR': dict(r=(34 * k, 0, 0))}

    def run(k):
        return lambda t: {'body': dict(p=(0, .035 * k * abs(S(t)), 0), r=(9 * k * S(t), 0, 0)), 'chest': dict(r=(-14 * k * S(t), 0, 0)), 'head': dict(r=(6 * k * S(t), 0, 0)), 'tail1': dict(r=(-8 * S(t, 1, .2), 10 * S(t), 0)), 'tail2': dict(r=(-8 * S(t, 1, .1), 12 * S(t, 1, -.2), 0)),
                          'legFL': dict(r=(-38 * k * S(t), 0, 0)), 'legFR': dict(r=(-38 * k * S(t, 1, .12), 0, 0)), 'legBL': dict(r=(38 * k * S(t), 0, 0)), 'legBR': dict(r=(38 * k * S(t, 1, .12), 0, 0))}
    m.clip('idle', 5, idle)
    m.clip('move', .8, run(.7))
    m.clip('flee', .42, run(1.1))
    return m


def delfino():
    pts = [(0, .02, .78), (0, .03, .6), (0, .04, .3), (0, .03, 0), (0, .02, -.35), (0, .0, -.7), (0, -.01, -.92)]

    def x(m, w):
        m.egg('body', (0, .06, .72), (.105, .1, .15), '#6f8894', seg=14, rings=10, paint=lambda p, n, c: mix(rgb('#e6e8e2'), rgb('#6f8894'), ease(-.3, .3, n.y)))
        m.tube('body', [(0, .025, .82), (0, .012, .92), (0, .008, 1.0)], [.056, .04, .022], '#6f8894', sides=9, flat=.7, paint=lambda p, n, c: mix(rgb('#e6e8e2'), rgb('#6f8894'), ease(-.2, .3, n.y)))
        m.tube('body', [(-.045, .012, .88), (0, .006, 1.0), (.045, .012, .88)], .004, '#3d4d58', sides=4)
        for sx in (-1, 1):
            m.egg('body', (sx * .094, .06, .755), (.007, .012, .014), '#1d2226', seg=7, rings=5)
            m.plate('s1' if False else 'body', [(0, 0), (.1, -.05), (.26, -.2), (.2, -.2), (.03, -.13)], .022, '#5f7886', at=(sx * .12, -.03, .36), r3=(70, 90 - sx * 90, 0), bend=w)
        m.plate('s2', [(.14, 0), (.02, .17), (-.12, .23), (-.07, .1), (-.1, 0)], .022, '#5f7886', at=(0, .15, .02), r3=(0, -90, 0), bend=w)
        m.plate('s5', [(0, .1), (.12, .02), (.27, -.13), (.1, -.08), (0, -.04), (-.1, -.08), (-.27, -.13), (-.12, .02)], .022, '#5f7886', at=(0, -.01, -.92), r3=(90, 0, 0), bend=w)
    m = spine('delfino', pts, [.07, .13, .17, .165, .12, .06, .03], '#6f8894', '#e6e8e2', 6, 9, .5, extra=x, upright=True, dur=1.5)

    def leap(t):  # swims, then one clean arc out of the water
        o = {}
        k = 1 if t < .6 else 1.4
        for i, b in enumerate(('body', 's1', 's2', 's3', 's4', 's5')):
            o[b] = dict(r=(7 * k * (.3 + i / 6) * S(t, 5, -i / 6 * .5), 0, 0))
        if t < .62:
            o['body'] = dict(r=(6 * S(t, 2.0), 0, 0), p=(0, -.12 + .1 * S(t, 2.0, .2), 0))
        else:
            u = (t - .62) / .38
            o['body'] = dict(r=(-58 + 116 * u, 0, 0), p=(0, 1.35 * math.sin(math.pi * u) - .12, 0))
        return o
    m.clips[0] = ('idle', 5.2, leap, True)
    return m


def stella():
    m = Model('stella')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .03, 0))
    m.egg('body', (0, .035, 0), (.075, .042, .075), '#d9663c', seg=10, rings=7)
    for i in range(5):
        a = math.tau * i / 5
        x, z = math.sin(a), math.cos(a)
        b = m.bone(f'ray{i}', (x * .05, .03, z * .05), 'body')
        m.tube(b, [(x * .03, .035, z * .03), (x * .12, .034, z * .12), (x * .21, .022, z * .21), (x * .25, .014, z * .25)], [.05, .042, .026, .006], '#d9663c', sides=8, flat=.7, up=(0, 1, 0), paint=lambda p, n, c: mix(rgb('#f0c08a'), c, ease(-.3, .3, n.y)))
        for k in range(4):
            q = .05 + k * .048
            m.egg(b, (x * q, .066 - .009 * k, z * q), (.0085, .008, .0085), '#f6d9a8', seg=5, rings=4)

    def f(t):
        o = {'body': dict(r=(0, 4 * S(t), 0))}
        for i in range(5):
            a = math.tau * i / 5
            q = -9 - 9 * S(t, 1, i / 5)
            o[f'ray{i}'] = dict(r=(q * math.cos(a), 0, -q * math.sin(a)))
        return o
    for n, d in (('idle', 5), ('move', 3), ('flee', 1.4)):
        m.clip(n, d, f)
    return m


def cigno():
    m = Model('cigno')
    m.bone('root', (0, 0, 0))
    m.bone('body', (0, .1, 0))
    m.bone('neck1', (0, .2, .24), 'body')
    m.bone('neck2', (0, .46, .33), 'neck1')
    m.bone('head', (0, .68, .3), 'neck2')
    W = '#f7f4ec'
    sh = lambda p, n, c: mix(rgb('#d3d6d2'), rgb(W), ease(-.5, .35, n.y))  # noqa: E731
    m.egg('body', (0, .12, 0), (.18, .15, .34), W, seg=16, rings=11, paint=sh, r3=(-6, 0, 0))
    m.tube('body', [(0, .2, -.24), (0, .29, -.42)], [.09, .015], W, sides=8, flat=.6)
    nk = lambda p: [('body', max(.001, 1 - ease(.16, .3, p.y))), ('neck1', ease(.16, .3, p.y) * (1 - ease(.38, .52, p.y))), ('neck2', ease(.38, .52, p.y))]  # noqa: E731
    m.tube('neck1', [(0, .12, .2), (0, .24, .31), (0, .38, .35), (0, .52, .32), (0, .63, .27), (0, .7, .28)], [.1, .06, .045, .04, .038, .04], W, sides=10, bend=nk)
    m.egg('head', (0, .71, .32), (.045, .048, .07), W, seg=11, rings=8)
    m.tube('head', [(0, .7, .37), (0, .685, .43), (0, .672, .485)], [.026, .021, .012], '#e0803a', sides=8, flat=.75)
    m.egg('head', (0, .728, .378), (.017, .02, .02), '#2a2320', seg=7, rings=5)
    for sx, n in ((1, 'L'), (-1, 'R')):
        m.egg('head', (sx * .037, .725, .35), (.006, .009, .01), '#2a2320', seg=6, rings=5)
        b = m.bone('wing' + n, (sx * .12, .22, .12), 'body')
        m.egg(b, (sx * .15, .19, -.06), (.05, .12, .29), W, r3=(9, sx * -7, sx * -10), seg=12, rings=8, paint=sh)
        for i in range(5):
            m.egg(b, (sx * (.165 - .012 * i), .27 - .028 * i, -.2 - .035 * i), (.018, .034, .13), '#fffdf6' if i % 2 else '#e6e6df', r3=(14, sx * -8, 0), seg=7, rings=5)
        l = m.bone('leg' + n, (sx * .08, .03, -.05), 'body')
        m.tube(l, [(sx * .08, .04, -.05), (sx * .08, -.1, -.1)], .016, '#3a3632', sides=5)
        m.plate(l, [(0, 0), (.05, -.1), (-.05, -.1)], .008, '#3a3632', at=(sx * .08, -.1, -.1), r3=(60, 0, 0))

    def idle(t):  # preens, then looks about
        d = win(t, .5, .58, .78, .86)
        return {'body': dict(p=(0, .012 * S(t, 2), 0), r=(1.5 * S(t, 2), 0, 0)), 'neck1': dict(r=(-6 + 34 * d, 6 * S(t), 0)), 'neck2': dict(r=(4 + 62 * d, 26 * d, 0)), 'head': dict(r=(8 * S(t, 2) * (1 - d) + 26 * d, 22 * win(t, .1, .16, .34, .42), 0)),
                'wingL': dict(r=(0, 0, 4 + 5 * d)), 'wingR': dict(r=(0, 0, -4 - 5 * d))}

    def move(t):
        return {'body': dict(p=(0, .008 * S(t, 2), 0)), 'neck1': dict(r=(-4 + 4 * S(t), 0, 0)), 'neck2': dict(r=(6 - 5 * S(t), 0, 0)), 'wingL': dict(r=(0, -6, 12)), 'wingR': dict(r=(0, 6, -12)), 'legL': dict(r=(30 * S(t), 0, 0)), 'legR': dict(r=(-30 * S(t), 0, 0))}

    def flee(t):
        a = S(t)
        return {'body': dict(p=(0, .08 - .05 * a, 0), r=(-4, 0, 0)), 'neck1': dict(r=(42, 0, 0)), 'neck2': dict(r=(26, 0, 0)), 'head': dict(r=(-60, 0, 0)), 'wingL': dict(r=(0, -30, 60 + 44 * a), s=(1, 1.9, 1.3)), 'wingR': dict(r=(0, 30, -60 - 44 * a), s=(1, 1.9, 1.3))}
    m.clip('idle', 5, idle)
    m.clip('move', 1.8, move)
    m.clip('flee', .5, flee)
    return m


def gufo():
    m = perched('gufo', 1.05, '#b08a5a', '#ead9b4', '#8a6640', .012, '#2a2320', tail=.1)
    s = 1.05
    m.lathe('head', (0, .395 * s, .085 * s), [(.082 * s, 0), (.078 * s, .018), (.03 * s, .034), (0, .036)], '#ead9b4', r3=(90, 0, 0), sides=16, paint=lambda p, n, c: rgb('#8a6640') if math.hypot(p.x, p.y - .395 * s) > .072 * s else c)
    for sx in (-1, 1):
        m.egg('head', (sx * .032 * s, .405 * s, .117 * s), (.021 * s, .022 * s, .01 * s), '#2a2320', seg=10, rings=6)
        m.egg('head', (sx * .032 * s, .405 * s, .1235 * s), (.0155 * s, .0165 * s, .008 * s), '#e8c040', seg=9, rings=6)
        m.egg('head', (sx * .032 * s, .405 * s, .130 * s), (.008 * s, .009 * s, .005 * s), '#1a1614', seg=7, rings=5)
        m.tube('head', [(sx * .03 * s, .455 * s, .06 * s), (sx * .042 * s, .5 * s, .05 * s)], [.014 * s, .003], '#8a6640', sides=5)
    for i in range(12):
        a, y = (i % 4 - 1.5) * .34, .13 + (i // 4) * .05
        m.egg('body', (math.sin(a) * .082 * s, (y + .012 * (i % 2)) * s, math.cos(a) * .1 * s), (.007 * s, .017 * s, .006 * s), '#8a6640', seg=5, rings=4)
    m.tube('head', [(0, .395 * s, .118 * s), (0, .372 * s, .135 * s)], [.013 * s, .003], '#3a3230', sides=6)
    return m


ALL = {
    'airone': lambda: wader('airone', .52, (.23, .125), .46, .19, '#8d9aa3', '#e6e4dc', '#6a7884', '#b08a4a', '#dba24a', cap='#2f3438', big=1.25),
    'avocetta': lambda: wader('avocetta', .27, (.15, .078), .16, .15, '#f7f3ea', '#ffffff', '#2f3438', '#8ea6b8', '#2a2320', cap='#2a2320', curve=.55),
    'cavaliere': lambda: wader('cavaliere', .42, (.125, .064), .15, .11, '#f7f3ea', '#ffffff', '#2a2320', '#e0707c', '#2a2320', cap='#5a5654', eye='#8a2f2a'),
    'fenicottero': lambda: wader('fenicottero', .72, (.24, .14), .62, .13, '#f0a7a0', '#f7c9c0', '#e0707c', '#e0808a', '#f4ead6', headc='#f3b7ae', curve=-1.1, big=1.4, bent=True),
    'martino': lambda: perched('martino', .72, '#2f86b0', '#e0803a', '#23688f', .15, '#2a2320', cheek='#e0803a'),
    'cormorano': lambda: perched('cormorano', 1.5, '#33403c', '#3d4a46', '#27312f', .1, '#c9a24a', spread=True),
    'granchio': granchio, 'cefalo': cefalo, 'anguilla': anguilla, 'cavalluccio': cavalluccio, 'medusa': medusa, 'testuggine': testuggine, 'libellula': libellula, 'lontra': lontra,
    'delfino': delfino, 'stella': stella, 'cigno': cigno, 'gufo': gufo
}


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    out = args[0]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    ids = [a for a in args[1:] if a in ALL] or list(ALL)
    for id in ids:
        reset()
        m = ALL[id]()
        ob = m.build(True)
        occlude(ob, reach=.16, ground=False, rays=20)
        print(m.report())
        if shots:
            cam = stage((300, 300), (.62, .72, .72))
            bb = [Vector(c) for c in ob.bound_box]
            c = sum(bb, Vector()) / 8
            for n, _, fn, _ in m.clips:
                m.arm.animation_data.action = None
                m.pose(fn, .3)
                bpy.context.view_layer.update()
                shoot(cam, f'{shots}/f-{list(ALL).index(id):02d}-{["idle", "move", "flee"].index(n)}.png', (c.x, c.z, -c.y), (bb[6] - bb[0]).length * 1.15, 50, 14)
            m.pose(lambda t: {}, 0)
        m.export(f'{out}/{id}.raw.glb')


main()
