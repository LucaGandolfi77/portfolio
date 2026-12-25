"""blender ... --python blender/preview_people.py -- <module> <out.png> clip:t[:tool][:yaw] ... | face"""
import importlib, os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from cs import scene, clips
from cs.geo import bake_ao
from cs.human import PART
from cs.rig import HUMAN_BONES, REST

a = sys.argv[sys.argv.index('--') + 1:]
name, out, want = a[0], a[1], a[2:]
who = None
if '.' in name:
    name, who = name.split('.')
mod = importlib.import_module('cs.' + name)
lod = 1 if 'lod1' in want else 0
want = [w for w in want if w != 'lod1']
mesh = (mod.build(lod) if who is None else mod.build(who, lod)).finish()
tools = set(PART.values())
bake_ao(mesh, rays=16, dist=.35, compat=lambda p: {p} if p in tools else set(range(64)) - tools, ground=lambda p: p not in tools)
print('verts', len(mesh['pos']), 'tris', len(mesh['idx']) // 3)
rest = np.array([REST[b] for b in HUMAN_BONES])


def pose(name, t):
    s = clips.solve(name, t)
    return [s[b][0] for b in HUMAN_BONES], np.array([s[b][1] for b in HUMAN_BONES])


if want[0] == 'face':
    scene.reset(1400, 800)
    W, P = pose('idle', 0)
    q, n = scene.skin(mesh, W, P, rest)
    for i, yaw in enumerate((-.45, -1.5, 0.05, 2.6)):
        scene.add(mesh, q, n, at=(i * .62 - .93, 0, 0), yaw=yaw, hide=tools)
    scene.light('SUN', (3, -6, 5), 3, (1, .9, .78)); scene.light('SUN', (-6, 2, 3), 1.6, (.5, .65, 1))
    scene.camera((0, -12, 1.62), (0, 0, 1.5), ortho=2.5)
else:
    cols = min(len(want), 8); rows = (len(want) + cols - 1) // cols
    scene.reset(1700, int(1700 / cols * rows * 1.55)); scene.floor()
    for i, w in enumerate(want):
        f = w.split(':'); cl, t, tool, yaw = f[0], float(f[1]), f[2] if len(f) > 2 else '', float(f[3]) if len(f) > 3 else -.6
        W, P = pose(cl, t)
        q, n = scene.skin(mesh, W, P, rest)
        scene.add(mesh, q, n, at=((i % cols - (cols - 1) / 2) * 1.35, 0, -(i // cols) * 4.6), yaw=yaw, hide=tools - {PART.get(tool, 0)})
    scene.light('SUN', (4, -6, 7), 3.2, (1, .9, .78)); scene.light('SUN', (-6, 2, 4), 1.2, (.5, .65, 1))
    H = 4.6 * (rows - 1) / 2
    scene.camera((0, H - 24, 9.5), (0, H, .95), ortho=1.35 * cols)
scene.shoot(out, 24)
