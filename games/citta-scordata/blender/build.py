"""Writes models/*.csp and the part sockets the simulation reads.

  blender --background --factory-startup --python blender/build.py -- hero people city <machine> ...
Run scripts/build-models.sh to do everything.
"""
import importlib
import json
import os
import sys
import time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from cs import pack
from cs.geo import bake_ao, thin
from cs.rig import quat

OUT = os.path.join(HERE, '..', 'models')
os.makedirs(OUT, exist_ok=True)
LACE = 99


def finish(g, **ao):
    m = g.finish()
    bake_ao(m, **ao)
    return m


def machine(name):
    R = importlib.import_module('cs.' + name).R
    build = importlib.import_module('cs.' + name).build
    p = pack.Pack()
    big = max(R.data['radius'], R.data['height'] / 3)
    m0 = finish(build(0), rays=22, dist=min(1.2, .35 + big * .3))
    g1 = build(1)
    if len(g1.f) * 1.7 > 2600:
        g1 = thin(g1, 2200 / (len(g1.f) * 1.8), tiny=.10)
    m1 = finish(g1, rays=14, dist=min(1.2, .35 + big * .3))
    clips = {}
    n = len(R.names)
    span = 6.0
    for cn, c in R.clips.items():
        f = max(4, min(30, int(round(c['dur'] * (20 if c['dur'] < 1.6 else 12)))) + 1)
        Q, T, S = np.zeros((f, n, 4)), np.zeros((f, n, 3)), np.ones((f, n))
        for i in range(f):
            t = i / (f - 1)
            rr, tt, ss = R.local(c['fn'](t % 1.0 if c['loop'] else t))
            Q[i] = [quat(q) for q in rr]
            T[i], S[i] = tt, ss
        mv = [int(b) for b in np.nonzero(np.abs(T).max((0, 2)) > 1e-4)[0]]
        sc = [int(b) for b in np.nonzero(np.abs(S - 1).max(0) > 1e-4)[0]]
        d = dict(f=f, dur=round(c['dur'], 4), loop=int(c['loop']), q=pack.quats(p, Q))
        if mv:
            d['mv'], d['t'] = mv, pack.moves(p, T[:, mv], span)
        if sc:
            d['sc'], d['s'] = sc, pack.moves(p, S[:, sc][:, :, None], span)
        for k in ('stride', 'hit'):
            if c.get(k):
                d[k] = round(float(c[k]), 4)
        clips[cn] = d
    p.header = dict(kind=name, bones=R.names, parent=R.parent, rest=[round(float(x), 4) for x in R.rest.ravel()], span=span, clips=clips,
                    parts=R.parts, sockets=R.sockets, spin={k: v for k, v in R.spin.items()}, lod=[pack.mesh(p, m0, skinned=True), pack.mesh(p, m1, skinned=True)])
    raw = p.write(os.path.join(OUT, name + '.csp'))
    rows = R.socket_rows()
    for cn, c in R.clips.items():
        if c.get('stride'):
            rows[cn]['stride'] = round(float(c['stride']), 4)
    with open(os.path.join(HERE, 'sockets', name + '.json'), 'w') as f:
        json.dump(rows, f, separators=(',', ':'))
    print('BUILT', name, len(m0['pos']), 'verts', len(m0['idx']) // 3, '+', len(m1['idx']) // 3, 'tris', raw, '->', os.path.getsize(os.path.join(OUT, name + '.csp')))


def people(name, builders, clips_mod, only=None, crowd=False):
    """builders: {id: fn(lod) -> Geo}. All share one skeleton and one set of clips."""
    from cs.rig import HUMAN_BONES, PARENT, REST
    from cs.human import PART
    p = pack.Pack()
    tools = set(PART.values())
    cp = lambda q: ({q} if q in tools else set(range(64)) - tools)
    who = {}
    for k, fn in builders.items():
        m0 = finish(fn(1 if crowd else 0), rays=22, dist=.35, compat=cp, ground=lambda q: q not in tools)
        g1 = thin(fn(1), .30 if crowd else .55, tiny=.08 if crowd else .05)
        m1 = finish(g1, rays=12, dist=.35, compat=cp, ground=lambda q: q not in tools)
        who[k] = [pack.mesh(p, m0, skinned=True), pack.mesh(p, m1, skinned=True)]
        print('person', k, len(m0['pos']), len(m0['idx']) // 3, len(m1['idx']) // 3)
    p.header = dict(kind=name, who=who, parts=PART)
    if clips_mod:
        clips = {}
        for cn, c in clips_mod.CLIPS.items():
            if (cn not in only) if only else (cn in clips_mod.STREET):
                continue
            Q, T = clips_mod.bake(cn)
            clips[cn] = dict(f=len(Q), dur=c['dur'], loop=int(c['loop']), stride=c['stride'], upper=int(c['upper']), q=pack.quats(p, Q), t=pack.moves(p, T, 3.0))
        p.header.update(bones=HUMAN_BONES, parent=[-1 if PARENT[b] is None else HUMAN_BONES.index(PARENT[b]) for b in HUMAN_BONES], rest=[round(float(x), 4) for b in HUMAN_BONES for x in REST[b]], span=3.0, clips=clips)
    raw = p.write(os.path.join(OUT, name + '.csp'))
    print('BUILT', name, raw, '->', os.path.getsize(os.path.join(OUT, name + '.csp')))


def city():
    from cs import city as C, city2
    p = pack.Pack()
    out = {}
    for kind, table in (('modules', C.MODULES), ('props', C.PROPS)):
        out[kind] = {}
        for n, fn in table.items():
            lods = []
            for lod in (0, 1):
                m = C.build(n, lod)
                bake_ao(m, rays=22 if lod == 0 else 14, dist=.45, ground=(lambda q: True) if kind == 'props' else (lambda q: False))
                if kind == 'modules':       # big plain wall quads would smear the shade of a sill over a metre
                    flat = (m['nor'][:, 2] > .98) & (np.abs(m['pos'][:, 2]) < 1e-3)
                    m['ao'][flat] = .96
                m['ao'][m['part'] == LACE] = 0
                keep = m['part'] != LACE
                m['ao'][keep] = np.maximum(m['ao'][keep], .10)
                lods.append(pack.mesh(p, m, seed=True))
            out[kind][n] = lods
    p.header = dict(kind='city', **out)
    raw = p.write(os.path.join(OUT, 'city.csp'))
    print('BUILT city', raw, '->', os.path.getsize(os.path.join(OUT, 'city.csp')))


if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, 'sockets'), exist_ok=True)
    for name in sys.argv[sys.argv.index('--') + 1:]:
        t0 = time.time()
        if name == 'city':
            city()
        elif name == 'hero':
            from cs import hero, clips
            people('hero', dict(colombe=hero.build), clips)
        elif name == 'people':
            from cs import cast
            people('people', {k: (lambda lod, k=k: cast.build(k, lod)) for k in cast.WHO}, None)
        elif name == 'crowd':
            from cs import crowd, clips
            people('crowd', {k: (lambda lod, k=k: crowd.build(k, lod)) for k in crowd.WHO}, clips, only=clips.STREET, crowd=True)
        else:
            machine(name)
        print('  %.1f s' % (time.time() - t0))
