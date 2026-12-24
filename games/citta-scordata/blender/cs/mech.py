"""Machine rigs: bone trees, clips written as small functions, and what they all share (attack timing, collapse)."""
import json
import math
import os
import numpy as np
from .geo import Geo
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
