"""blender -b -P look.py -- <out.png> <names...> : a quick picture of the cast"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import people as H, cast
a = sys.argv[sys.argv.index('--') + 1:]
out, names = a[0], a[1:]
reset()
n = len(names); per = min(n, 6); rows = (n + per - 1) // per
for i, k in enumerate(names):
    p = Part(); cast.CAST[k](p); o = make_mesh(k, p); o.location = ((i % per - (per - 1) / 2) * 1.25, (i // per) * 2.0, 0); o.rotation_euler.z = 0.35
    print(k, sum(len(q) - 2 for q in p.f), 'tris', len(p.v), 'verts')
w = per * 1.25
light_scene((min(1800, 330 * per), 640), ((0.4, -5.2 - rows * 0.5, 1.75), (0, 0, 1.0)), 2 * math.degrees(math.atan(w / 2 / 5.2)) if per > 2 else 28)
shoot(out)
