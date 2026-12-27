"""blender -b -P look.py -- <out folder> name[:height[:closeup height]] ... : pictures of several models in one run"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import cast
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]
for spec in a[1:]:
    q = spec.split(':'); name = q[0]; h = float(q[1]) if len(q) > 1 else 1.0; close = float(q[2]) if len(q) > 2 else 0
    reset(); p = Part(); {**cast.CAST, **cast.FACES}[name](p); print('TRIS', name, sum(len(f) - 2 for f in p.f)); occlude(p, 12); make_mesh(name, p); light_scene((440, 500), fov=26); bpy.context.scene.eevee.taa_render_samples = 16
    views = [(0, 0), (40, 0), (180, 0)] + ([(25, close)] if close else [(90, 0)])
    for i, (ang, c) in enumerate(views):
        r = math.radians(ang); d = 4.9 * h / (3.4 if c else 1); z = c or .98 * h; aim(((math.sin(r) * d, -math.cos(r) * d, z + (.12 if c else .5) * h), (0, 0, z))); shoot(f'{out}/{name}_{i}.png')
