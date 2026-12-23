"""Reusable motion for Pocket Wild creatures. A pose is {bone: dict(r=deg, p=m, s=scale)}.

Pitch > 0 nods forward (a hanging leg swings back). Left is +x.
Quad and Biped add the shared clips; each creature then adds its own work,
attack and quirks on top, so no two of them move alike.
"""
import math

T = math.tau
LEGS = ('FL', 'FR', 'BL', 'BR')


def sn(t, k=1, o=0):
    return math.sin(T * (t * k + o))


def cs(t, k=1, o=0):
    return math.cos(T * (t * k + o))


def up(t, k=1, o=0):
    return max(0, sn(t, k, o))


def smooth(x):
    x = max(0, min(1, x))
    return x * x * (3 - 2 * x)


def key(t, *pts):
    """Smooth interpolation through (time, value) pairs."""
    if t <= pts[0][0]:
        return pts[0][1]
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if t <= b:
            k = smooth((t - a) / max(b - a, 1e-6))
            if isinstance(x, tuple):
                return tuple(p + (q - p) * k for p, q in zip(x, y))
            return x + (y - x) * k
    return pts[-1][1]


def add(*ps):
    out = {}
    for p in ps:
        for b, q in p.items():
            o = out.setdefault(b, {})
            for k, v in q.items():
                if k == 's':
                    v = (v, v, v) if isinstance(v, (int, float)) else v
                    o['s'] = tuple(a * c for a, c in zip(o.get('s', (1, 1, 1)), v))
                else:
                    o[k] = tuple(a + c for a, c in zip(o.get(k, (0, 0, 0)), v))
    return out


def blink(t, *at):
    k = 1
    for a in at:
        k = min(k, max(.08, min(1, abs(t - a) / .025)))
    return {'eyes': dict(s=(1, k, 1))}


SHUT = {'eyes': dict(s=(1.08, .1, 1))}


class Quad:
    """Four legs. `two` when legs have a shin bone; `low` = how far the body drops when lying."""

    def __init__(s, m, stride=28, bob=.03, low=.2, two=False, sway=4, tail='tail', neck='neck', gallop=1.0):
        s.m, s.stride, s.bob, s.low, s.two, s.sway, s.tail, s.neck, s.gal = m, stride, bob, low, two, sway, tail, neck, gallop

    def leg(s, n, a, lift=0):
        if s.two:
            return {'leg' + n: dict(r=(a - lift * 60, 0, 0)), 'shin' + n: dict(r=(lift * 200, 0, 0))}
        return {'leg' + n: dict(r=(a, 0, 0), p=(0, lift * .4, 0))}

    def idle(s, t):
        b = sn(t)
        return add({'body': dict(s=(1 + .012 * b, 1 - .012 * b, 1 + .01 * b)), s.neck: dict(r=(2 * sn(t, 1, .2), 0, 0)),
                    'head': dict(r=(2 * sn(t, 1, .35), 5 * sn(t, 1, .1), 3 * sn(t, 1, .6))),
                    s.tail: dict(r=(4 * sn(t, 2), 10 * sn(t, 2, .1), 0))}, blink(t, .3, .82))

    def walk(s, t):
        o = {'body': dict(p=(0, s.bob * abs(sn(t)) - s.bob * .5, 0), r=(1.5 * sn(t, 2), 0, s.sway * sn(t))),
             s.neck: dict(r=(3 * sn(t, 2, .2), 0, 0)), 'head': dict(r=(-3 * sn(t, 2, .1), 0, -s.sway * .8 * sn(t))),
             s.tail: dict(r=(0, 14 * sn(t, 1, .2), 0))}
        for n, ph in (('FL', 0), ('BR', .06), ('FR', .5), ('BL', .56)):
            o.update(s.leg(n, -s.stride * sn(t, 1, ph), .16 * up(t, 1, ph + .25)))
        return o

    def run(s, t):
        g = s.stride * 1.6 * s.gal
        o = {'body': dict(p=(0, s.bob * 3.2 * sn(t, 1, .1) + s.bob, 0), r=(-9 * s.gal * cs(t, 1, .08), 0, 0), s=(1, 1 - .05 * cs(t), 1 + .06 * cs(t))),
             s.neck: dict(r=(8 * cs(t, 1, .1) + 6, 0, 0)), 'head': dict(r=(4 * cs(t, 1, .25) - 4, 0, 0)),
             s.tail: dict(r=(-22 + 14 * cs(t, 1, .3), 0, 0))}
        for n, ph in (('FL', 0), ('FR', .1), ('BL', .45), ('BR', .55)):
            o.update(s.leg(n, -g * sn(t, 1, ph), .24 * up(t, 1, ph + .25)))
        return o

    def lie(s):
        o = {'body': dict(p=(0, -s.low, 0))}
        for n in LEGS:
            f = n[0] == 'F'
            if s.two:
                o['leg' + n] = dict(r=(-70 if f else 35, 0, 0))
                o['shin' + n] = dict(r=(125 if f else -110, 0, 0))
            else:
                o['leg' + n] = dict(r=(-78 if f else 78, 0, 0), p=(0, s.low * .55, 0))
        return o

    def sleep(s, t):
        b = sn(t)
        return add(s.lie(), SHUT, {'body': dict(s=(1 + .03 * b, 1 + .035 * b, 1)), s.neck: dict(r=(26, 0, 0)), 'head': dict(r=(14 + 2 * b, 12, 10)), s.tail: dict(r=(18, 40, 0))})

    def eat(s, t):
        return {'body': dict(r=(7, 0, 0), p=(0, -.02, 0)), s.neck: dict(r=(38 + 5 * sn(t, 4), 0, 0)), 'head': dict(r=(18 + 9 * sn(t, 4, .1), 6 * sn(t), 0)),
                'jaw': dict(r=(14 * up(t, 4), 0, 0)), s.tail: dict(r=(-10, 22 * sn(t, 3), 0)), 'legFL': dict(r=(-10, 0, 0)), 'legFR': dict(r=(-10, 0, 0)), 'eyes': dict(s=(1, .85, 1))}

    def attack(s, t):
        b = key(t, (0, 0), (.32, -1), (.5, 1), (.68, .8), (1, 0))
        o = {'body': dict(p=(0, .05 * abs(b), .32 * b), r=(10 * b, 0, 0)), s.neck: dict(r=(30 * b if b > 0 else 14 * b, 0, 0)), 'head': dict(r=(18 * b, 0, 0)), s.tail: dict(r=(-26 * b, 0, 0))}
        for n in LEGS:
            o['leg' + n] = dict(r=((-34 if n[0] == 'F' else 30) * b, 0, 0))
        return o

    def hit(s, t):
        k = key(t, (0, 0), (.2, 1), (1, 0))
        return {'body': dict(p=(0, .04 * k, -.2 * k), r=(-16 * k, 0, 7 * k), s=(1 + .1 * k, 1 - .12 * k, 1)), s.neck: dict(r=(-18 * k, 0, 0)), 'head': dict(r=(-14 * k, 16 * k, 0)), 'eyes': dict(s=(1.1, 1 - .75 * k, 1))}

    def dazed(s, t):
        """Clean of the stain, wobbling, ready to be drawn."""
        return add(s.idle(t), {'body': dict(r=(4 * sn(t, 1), 0, 7 * sn(t, 1, .25)), p=(0, -s.low * .12, 0)), 'head': dict(r=(8 + 7 * sn(t, 1, .1), 9 * cs(t), 9 * sn(t, 1, .4)))},
                   {'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}, *[{'leg' + n: dict(r=(0, 0, 9 if n[1] == 'L' else -9))} for n in LEGS])

    def happy(s, t):
        j = abs(sn(t, 1))
        return add({'body': dict(p=(0, .3 * j, 0), r=(-10 * cs(t, 2), 0, 6 * sn(t)), s=(1, 1 - .1 * (1 - j) + .06 * j, 1)), 'head': dict(r=(-12, 0, 12 * sn(t))), s.tail: dict(r=(-25, 40 * sn(t, 3), 0)),
                    'eyes': dict(s=(1.1, .35, 1))}, *[{'leg' + n: dict(r=((-30 if n[0] == 'F' else 30) * j, 0, 0))} for n in LEGS])

    def carry(s, t):
        return add(s.walk(t), {'body': dict(p=(0, -.02, 0), r=(2, 0, 0)), s.neck: dict(r=(-8, 0, 0))})

    def all(s, walk=.8, run=.5, idle=3.2, skip=(), extra=None):
        for n, d, loop in (('idle', idle, 1), ('walk', walk, 1), ('run', run, 1), ('sleep', 3.6, 1), ('eat', 1.6, 1), ('attack', .7, 0), ('hit', .45, 0), ('dazed', 2.2, 1), ('happy', .9, 1), ('carry', walk * 1.15, 1)):
            if n not in skip:
                f = getattr(s, n)
                s.m.clip(n, d, (lambda f, n: lambda t: add(f(t), extra(t, n)))(f, n) if extra else f, bool(loop))


class Biped(Quad):
    """Two legs, two arms or wings (armL / armR)."""

    def __init__(s, m, arm=35, **k):
        k.setdefault('neck', 'head')
        super().__init__(m, **k)
        s.arm = arm

    def arms(s, l, r, z=0):
        return {'armL': dict(r=(l, 0, z)), 'armR': dict(r=(r, 0, -z))}

    def idle(s, t):
        b = sn(t)
        return add({'body': dict(s=(1 + .015 * b, 1 - .015 * b, 1)), 'head': dict(r=(2 * sn(t, 1, .3), 7 * sn(t, 1, .1), 3 * sn(t, 1, .55))), s.tail: dict(r=(0, 8 * sn(t, 2), 0))}, s.arms(3 * b, 3 * b, 3 + 2 * b), blink(t, .24, .7))

    def walk(s, t):
        a = s.stride
        return add({'body': dict(p=(0, s.bob * abs(sn(t)), 0), r=(3, 5 * sn(t), s.sway * cs(t))), 'head': dict(r=(-2 * sn(t, 2), -5 * sn(t), -s.sway * .8 * cs(t))), s.tail: dict(r=(0, 12 * sn(t), 0)),
                    'legL': dict(r=(-a * sn(t), 0, 0), p=(0, .09 * up(t, 1, .25), 0)), 'legR': dict(r=(a * sn(t), 0, 0), p=(0, .09 * up(t, 1, .75), 0))}, s.arms(s.arm * sn(t), -s.arm * sn(t), 6))

    def run(s, t):
        a = s.stride * 1.7
        return add({'body': dict(p=(0, s.bob * 2.4 * abs(sn(t)), 0), r=(14, 8 * sn(t), s.sway * cs(t))), 'head': dict(r=(-10, -7 * sn(t), 0)), s.tail: dict(r=(-20, 18 * sn(t), 0)),
                    'legL': dict(r=(-a * sn(t), 0, 0), p=(0, .16 * up(t, 1, .25), 0)), 'legR': dict(r=(a * sn(t), 0, 0), p=(0, .16 * up(t, 1, .75), 0))}, s.arms(s.arm * 1.6 * sn(t), -s.arm * 1.6 * sn(t), 14))

    def lie(s):
        return {'body': dict(p=(0, -s.low, 0)), 'legL': dict(r=(-82, 0, 12), p=(0, s.low * .6, 0)), 'legR': dict(r=(-82, 0, -12), p=(0, s.low * .6, 0))}

    def sleep(s, t):
        b = sn(t)
        return add(s.lie(), SHUT, {'body': dict(s=(1 + .03 * b, 1 + .03 * b, 1), r=(6, 0, 0)), 'head': dict(r=(22 + 3 * b, 0, 9))}, s.arms(-20, -20, 4))

    def eat(s, t):
        return add({'body': dict(r=(18, 0, 0)), 'head': dict(r=(16 + 12 * sn(t, 4), 0, 0)), 'jaw': dict(r=(14 * up(t, 4), 0, 0)), s.tail: dict(r=(-8, 14 * sn(t, 3), 0))}, s.arms(-62 + 10 * sn(t, 4), -62 + 10 * sn(t, 4), -8))

    def attack(s, t):
        b = key(t, (0, 0), (.32, -1), (.5, 1), (.68, .8), (1, 0))
        a = key(t, (0, 0), (.32, -130), (.5, -40), (1, 0))
        return add({'body': dict(p=(0, .04 * abs(b), .28 * b), r=(16 * b, 0, 0)), 'head': dict(r=(10 * b, 0, 0)), 'legL': dict(r=(-24 * b, 0, 0)), 'legR': dict(r=(24 * b, 0, 0))}, s.arms(a, a, 0))

    def hit(s, t):
        k = key(t, (0, 0), (.2, 1), (1, 0))
        return add({'body': dict(p=(0, .04 * k, -.2 * k), r=(-18 * k, 0, 8 * k), s=(1 + .1 * k, 1 - .12 * k, 1)), 'head': dict(r=(-14 * k, 16 * k, 0)), 'eyes': dict(s=(1.1, 1 - .75 * k, 1))}, s.arms(-40 * k, -40 * k, 30 * k))

    def dazed(s, t):
        return add(s.idle(t), {'body': dict(r=(5 * sn(t), 0, 8 * sn(t, 1, .25))), 'head': dict(r=(9 + 7 * sn(t, 1, .1), 10 * cs(t), 10 * sn(t, 1, .4))), 'eyes': dict(s=(1, .6 + .2 * sn(t, 2), 1))}, s.arms(8, 8, 10))

    def happy(s, t):
        j = abs(sn(t, 1))
        return add({'body': dict(p=(0, .26 * j, 0), r=(-5, 0, 7 * sn(t)), s=(1, 1 - .1 * (1 - j) + .06 * j, 1)), 'head': dict(r=(-10, 0, 10 * sn(t))), 'eyes': dict(s=(1.1, .35, 1)), s.tail: dict(r=(0, 30 * sn(t, 3), 0))}, s.arms(-120 - 20 * sn(t, 2), -120 - 20 * sn(t, 2), 20))

    def carry(s, t):
        return add({k: v for k, v in s.walk(t).items() if not k.startswith('arm')}, s.arms(-78, -78, -6))
