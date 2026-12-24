"""blender --background --factory-startup --python blender/build_folk.py -- --out public/models [--only cats,salso]

One small pack for each people: the kit worn over the common bodies and the monument.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from ck import folk, folk_history, wonders, wonders_history, pack as pk
from ck.geo import bake_ao, thin

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out_dir = argv[argv.index('--out') + 1] if '--out' in argv else 'public/models'
only = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
KITS = {**folk.FOLK, **folk_history.HISTORY}
MONUMENTS = {**wonders.WONDERS, **wonders_history.HISTORY}
SCALE, WSCALE = 2.7, 9.0


def kit(p, make):
    lods = []
    for lod in (0, 1, 2):
        mesh = make(lod).finish() if lod < 2 else thin(make(2), .30, .10).finish()
        assert np.abs(mesh['pos']).max() < SCALE
        bake_ao(mesh, compat=lambda q: {q} if q >= 6 else {0, q}, ground=lambda q: False, rays=(32, 20, 10)[lod])
        lods.append(pk.skinned(p, mesh, SCALE))
    return dict(scale=SCALE, lods=lods)


def monument(p, make):
    lods, top = [], 0
    for lod in (0, 1):
        mesh = make(lod).finish()
        assert np.abs(mesh['pos']).max() < WSCALE
        still = np.array([d['kind'] not in (1, 2, 3) for d in mesh['pieces']])[mesh['piece']]
        mesh['part'] = np.where(still, 0, 100)
        bake_ao(mesh, compat=lambda q: {q}, ground=lambda q: q < 100, dist=1.5, rays=(32, 20)[lod], strength=.85)
        mesh['ao'] = .34 + .66 * mesh['ao']
        lods.append(pk.prop(p, mesh, WSCALE))
        top = max(top, float(mesh['pos'][still][:, 1].max()))
    return dict(scale=WSCALE, h=round(top, 2), lods=lods)


os.makedirs(out_dir, exist_ok=True)
total = 0
for name, make in MONUMENTS.items():
    if only and name not in only:
        continue
    p = pk.Pack()
    if name in KITS:
        p.header['kit'] = kit(p, KITS[name])
    p.header['monument'] = monument(p, make)
    path = os.path.join(out_dir, f'folk_{name}.ckp')
    p.write(path)
    total += os.path.getsize(path)
    print('FOLK', name, 'kit', [l['tris'] for l in p.header.get('kit', dict(lods=[]))['lods']], 'monument', [l['tris'] for l in p.header['monument']['lods']], 'h', p.header['monument']['h'], os.path.getsize(path))
print('FOLK total', total)
