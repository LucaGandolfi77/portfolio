import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from cs import scene, city, city2
from cs.geo import bake_ao
a = sys.argv[sys.argv.index('--') + 1:]
out, names = a[0], a[1:]
lod = 1 if 'lod1' in names else 0
names = [n for n in names if n != 'lod1']
scene.reset(1700, 900, strength=1.0); scene.floor(200)
x = 0
for n in names:
    if n == 'house':
        for f in range(4):
            for i in range(4):
                k = ['st_door', 'st_shop', 'st_ground', 'st_ground'][i] if f == 0 else 'st_balcony' if f == 1 else 'st_win'
                for q in ([k] if f == 0 else [k, 'st_band']):
                    m = city.build(q, lod); bake_ao(m, rays=12, dist=.4, ground=lambda p: False); scene.add(m, at=(x + 1.5 + i * 3, 0 if f == 0 else .8 + f * 3.2, 0))
        for i in range(4):
            for q in ('st_cornice', 'rf_dormer' if i % 2 else 'rf_bay', 'rf_edge'):
                m = city.build(q, lod); bake_ao(m, rays=12, dist=.4, ground=lambda p: False); scene.add(m, at=(x + 1.5 + i * 3, 4 + 9.6, 0))
        x += 13; continue
    m = city.build(n, lod); w = np.ptp(m['pos'][:, 0]) + .6
    print(n, 'tris', len(m['idx']) // 3)
    bake_ao(m, rays=12, dist=.4, ground=lambda p: n in city.PROPS)
    scene.add(m, at=(x + w / 2, 0, 0)); x += w
scene.light('SUN', (5, -8, 9), 3.4, (1, .9, .78)); scene.light('SUN', (-6, -2, 4), .8, (.5, .65, 1))
scene.camera((x / 2 + x * .15, -40, 14), (x / 2, 0, x * .16), ortho=x * 1.05)
scene.shoot(out, 24)
