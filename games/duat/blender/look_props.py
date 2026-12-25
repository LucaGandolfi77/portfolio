import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import props
a = sys.argv[sys.argv.index('--') + 1:]; reset(); names = a[1:] or list(props.PROPS); per = 10; tot = 0
for i, n in enumerate(names):
    p = Part(); props.PROPS[n](p); o = make_mesh(n, p); r = max(max(abs(v.x), abs(v.y)) for v in p.v); h = max(v.z for v in p.v); s = min(1.35 / r, 2.6 / h); o.scale = (s, s, s); o.rotation_euler.z = .5; o.location = ((i % per - 4.5) * 3.1, 0, -(i // per) * 3.2); t = sum(len(q) - 2 for q in p.f); tot += t; print(n, t)
rows = (len(names) + per - 1) // per
light_scene((1800, int(1800 / 31 * 3.2 * rows)), ((0, -60, 14 - (rows - 1) * 1.6 + 1.2), (0, 0, 1.2 - (rows - 1) * 1.6)), 20); bpy.data.objects['floor'].hide_render = True
c = bpy.context.scene.camera.data; c.type = 'ORTHO'; c.ortho_scale = 31; shoot(a[0]); print('TOTAL', tot)
