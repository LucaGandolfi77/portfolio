"""blender --background --factory-startup --python blender/build_props.py -- --out public/models [--only house,mill]"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from ck import buildings, nature, pack as pk
from ck.geo import bake_ao

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out_dir = argv[argv.index('--out') + 1] if '--out' in argv else 'public/models'
only = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
SCAFFOLD, FLAG, SAIL, STOCK, CROP = 1, 2, 3, 5, 7


def bake(p, name, make, lods, scale, big):
    entry = dict(scale=scale, lods=[])
    top = 0
    for lod in range(lods):
        mesh = make(lod).finish()
        assert np.abs(mesh['pos']).max() < scale, (name, np.abs(mesh['pos']).max(0))
        # things that move or come and go must not leave their shade on the rest
        kinds = np.array([d['kind'] for d in mesh['pieces']])
        ages = np.array([d['age'] for d in mesh['pieces']])
        loose = np.isin(kinds, (SCAFFOLD, FLAG, SAIL) + (() if name in ('gold', 'stone') else (STOCK, CROP)))
        group = np.where(loose, 100 + kinds, ages)
        mesh['part'] = group[mesh['piece']]
        compat = lambda g: {g} if g >= 100 else {0, g} if g else {0}
        bake_ao(mesh, compat=compat, ground=lambda g: g < 100, dist=1.5 if big else .7, rays=(32, 20, 10)[lod], strength=.85)
        mesh['ao'] = .34 + .66 * mesh['ao']     # large flat panels only have corners, which are always the darkest spots
        entry['lods'].append(pk.prop(p, mesh, scale))
        top = max(top, float(mesh['pos'][~loose[mesh['piece']]][:, 1].max()) if (~loose[mesh['piece']]).any() else 0)
    entry['h'] = round(top, 2)
    p.header['props'][name] = entry
    print(name, [(l['n'], l['tris']) for l in entry['lods']], 'h', entry['h'])


def main():
    t0 = time.time()
    p = pk.Pack()
    p.header['props'] = {}
    for name, make in buildings.BUILDINGS.items():
        if not only or name in only:
            bake(p, name, make, 2, 9.0, True)
    for name, make in nature.NATURE.items():
        if not only or name in only:
            bake(p, name, make, 3 if name.startswith(('tree', 'berry', 'gold', 'stone')) else 2, 6.0, False)
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, 'props.ckp')
    raw = p.write(path)
    print('wrote', path, raw, '->', os.path.getsize(path), f'{time.time() - t0:.1f}s')


main()
