"""blender --background --factory-startup --python blender/preview.py -- machine lampionaia out.png [clip:t clip:t ...]"""
import importlib
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from cs import scene
from cs.geo import bake_ao

a = sys.argv[sys.argv.index('--') + 1:]
kind, name, out, want = a[0], a[1], a[2], a[3:]
mod = importlib.import_module(f'cs.{name}')
lod = 1 if 'lod1' in want else 0
want = [w for w in want if w != 'lod1']
R = mod.R
mesh = mod.build(lod).finish()
bake_ao(mesh, rays=16, dist=.45)
print('verts', len(mesh['pos']), 'tris', len(mesh['idx']) // 3)
cols = 6
rows = (len(want) + cols - 1) // cols
size = max(R.data['height'], R.data['radius'] * 2.6) * 1.12
scene.reset(1500, int(1500 / cols * rows * 1.12))
scene.floor()
for i, w in enumerate(want):
    name_, _, t = w.partition(':')
    hide = ()
    if '-' in name_:
        name_, _, h = name_.partition('-')
        hide = [R.parts[k] for k in h.split('-')] if h != 'all' else list(R.parts.values())
    pose = R.clips[name_]['fn'](float(t or 0))
    W, P = R.world(pose)
    _, _, Sc = R.local(pose)
    q, n = scene.skin(mesh, W, P, R.rest, Sc)
    x, z = (i % cols - (cols - 1) / 2) * size, (i // cols) * size * 1.35
    scene.add(mesh, q, n, at=(x, 0, -z), yaw=-.75 if i % 2 else -.55, hide=hide)
scene.light('SUN', (4, -6, 9), 3.2, (1, .9, .78))
scene.light('SUN', (-6, 3, 5), 1.0, (.5, .65, 1))
H = size * 1.35 * (rows - 1) / 2
scene.camera((0, -30, 13 + H * .2), (0, H, size * .42), ortho=size * cols * 1.02)
scene.shoot(out, 24)
