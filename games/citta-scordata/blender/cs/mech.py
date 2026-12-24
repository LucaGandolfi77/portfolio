"""Machine rigs: bone trees, clips written as small functions, and what they all share (attack timing, collapse)."""
import json
import math
import os
import numpy as np
from .geo import Geo, WOOD, BRASS
from .rig import euler, sample, v

DATA = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'machines.json')))
S = lambda x: math.sin(2 * math.pi * x)
C = lambda x: math.cos(2 * math.pi * x)


def K(t, *keys):
    """Value at t from (time, value[, ease]) keys; smooth unless an ease is named."""
    return sample([(k[0], float(k[1]), k[2] if len(k) > 2 else 's') for k in keys], t, False, 0.0)


class Rig:
    def __init__(self, name, bones):
        self.name, self.data = name, DATA[name]
        self.names = [b[0] for b in bones]
        self.parent = [-1 if b[1] is None else self.names.index(b[1]) for b in bones]
        self.rest = np.array([b[2] for b in bones], float)
        self.index = {n: i for i, n in enumerate(self.names)}
        self.clips = {}
        self.spin = {}
        self.parts = {k: i + 1 for i, k in enumerate(self.data['parts'])}
        self.sockets = {}     # part -> bone it hangs on

    def geo(self, lod=0):
        g = Geo(lod)
        g.bones = self.index
        return g

    def clip(self, name, dur, loop=True, **meta):
        def deco(fn):
            self.clips[name] = dict(dur=dur, loop=loop, fn=fn, **meta)
            return fn
        return deco

    def attack(self, aid):
        """Decorator: the clip of an attack. fn(t, w, h): t 0..1 over the whole gesture, blow between w and h."""
        a = next(q for q in self.data['attacks'] if q['id'] == aid)
        tot = a['wind'] + a['act'] + a['rec']
        w, h = a['wind'] / tot, (a['wind'] + a['act']) / tot

        def deco(fn):
            self.clips[a['clip']] = dict(dur=tot, loop=False, fn=lambda t: fn(t, w, h), hit=w)
            return fn
        return deco

    def local(self, pose):
        """pose: {bone: (rx, ry, rz[, dx, dy, dz[, scale]])} -> local rotation matrices, offsets, scales"""
        n = len(self.names)
        R, T, Sc = [np.eye(3)] * n, np.zeros((n, 3)), np.ones(n)
        for b, p in pose.items():
            i = self.index[b]
            R[i] = euler(p[0], p[1], p[2])
            if len(p) > 3:
                T[i] = p[3:6]
            if len(p) > 6:
                Sc[i] = p[6]
        return R, T, Sc

    def world(self, pose):
        R, T, _ = self.local(pose)
        W, P = [None] * len(R), [None] * len(R)
        for i, q in enumerate(self.parent):
            if q < 0:
                W[i], P[i] = R[i], self.rest[i] + T[i]
            else:
                W[i] = W[q] @ R[i]
                P[i] = P[q] + W[q] @ (self.rest[i] - self.rest[q] + T[i])
        return W, P

    def socket_rows(self, frames=9):
        """Where each removable part is during each clip, for the simulation."""
        out = {}
        for name, c in self.clips.items():
            n = frames if c['dur'] > .5 else 5
            rows = {k: [] for k in self.parts}
            for f in range(n):
                t = f / n if c['loop'] else f / (n - 1)
                W, P = self.world(c['fn'](t))
                for k in self.parts:
                    b = self.index[self.sockets[k]]
                    q = P[b] + W[b] @ (np.array(self.data['parts'][k]['pos'], float) - self.rest[b])
                    rows[k] += [round(float(x), 3) for x in q]
            out[name] = dict(n=n, dur=round(c['dur'], 4), loop=c['loop'], p=rows)
        return out


def add(*poses):
    """Sums poses bone by bone (small angles)."""
    out = {}
    for p in poses:
        for b, q in p.items():
            q = tuple(q) + (0,) * (6 - len(q)) + (1,) if len(q) < 7 else tuple(q)
            o = out.get(b)
            out[b] = q if o is None else tuple(x + y for x, y in zip(o[:6], q[:6])) + (o[6] * q[6],)
    return out


def scaled(p, k):
    return {b: tuple(x * k for x in q[:6]) + ((1 + (q[6] - 1) * k,) if len(q) > 6 else ()) for b, q in p.items()}


def basics(R, body='body', fall=None, loose=(), size=1.0, base=None):
    """stagger, collapse, rise, burst: the same grammar for all, each with its own final pose. base: pose under everything."""
    base = base or (lambda t: {})
    fall = fall or {body: (12, 0, 8, 0, -.2, 0)}
    k = 1 / size

    @R.clip('stagger', 1.0, loop=False)
    def _(t):
        e = K(t, (0, 0), (.1, 1, 'out'), (.6, .5), (1, 0))
        p = {body: (-9 * e * k, 10 * e * S(1.5 * t) * k, 9 * e * S(1.7 * t + .1) * k, 0, .03 * e, -.12 * e)}
        for i, b in enumerate(loose):
            p[b] = (18 * e * S(1.6 * t + i * .37), 0, 16 * e * S(1.9 * t + i * .23))
        return add(base(0), p)

    @R.clip('collapse', .9, loop=False)
    def _(t):
        a = K(t, (0, 0), (.45, 1, 'in'), (.6, .86, 'out'), (.78, 1))
        b = K(t, (0, 0), (.2, 0), (.7, 1, 'in'), (.82, .9, 'out'), (1, 1))
        return add(base(0), {n: tuple(x * (a if n == body else b) for x in q) for n, q in fall.items()})

    R.clip('rise', .9, loop=False)(lambda t: R.clips['collapse']['fn'](1 - t))

    @R.clip('burst', 1.7, loop=False)
    def _(t):
        e = t * t
        p = {body: (4 * e * S(13 * t) * k, 5 * e * S(9 * t) * k, 6 * e * S(15 * t) * k, 0, .06 * e * abs(S(12 * t)), 0, 1 + .09 * e)}
        for i, b in enumerate(loose):
            p[b] = (24 * e * S(11 * t + i * .3), 0, 24 * e * S(13 * t + i * .4), 0, 0, 0, 1 + .12 * e)
        return add(base(0), p)


def horn(g, at, L, r0, r1, bone, color, inner=0x7c2b1e, n=12, up=0.0):
    """A flaring horn that points towards +Z from `at`, open and dark inside."""
    n = g.seg(n)
    x0, y0, z0 = at
    prof = [(0, 0), (.35, .06), (.6, .2), (.8, .45), (.93, .78), (1, 1)]
    ring = lambda r, z, y, c=None: [g.vert((x0 + math.cos(2 * math.pi * i / n) * r, y + math.sin(2 * math.pi * i / n) * r, z), c, bone) for i in range(n)]
    out = [ring(r0 + (r1 - r0) * k, z0 + L * z, y0 + up * z) for z, k in prof]
    ins = [ring((r0 + (r1 - r0) * k) * .9, z0 + L * z, y0 + up * z, inner) for z, k in reversed(prof)]
    rows = out + ins
    for a, b in zip(rows[:-1], rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(a[i], a[j], b[j], b[i])


def wheel(g, at, R, w, bone, rim=0x3b2a20, spoke=0xb8863c, spokes=10, hub=.1, mat=WOOD, tyre=None):
    """Spoked wheel turning around X."""
    x, y, z = at
    g.set(tyre or rim, mat, None, bone, 40)
    g.torus(at, R - w * .5, w * .5, n=22 if R > .5 else 14, m=6, axis='x')
    g.set(spoke, BRASS if mat != WOOD else WOOD)
    for i in range(spokes if not g.lod else max(5, spokes // 2)):
        a = 2 * math.pi * i / (spokes if not g.lod else max(5, spokes // 2))
        g.tube((x, y + math.cos(a) * hub * .6, z + math.sin(a) * hub * .6), (x, y + math.cos(a) * (R - w), z + math.sin(a) * (R - w)), w * .22, w * .18, n=4, caps=False)
    g.set(0xc99a4e, BRASS)
    g.lathe([(hub * .5, -w * 1.1), (hub, -w * .6), (hub, w * .6), (hub * .5, w * 1.1)], n=10, axis='x', at=at)


