"""blender -b -P build.py -- <outdir> [c_name | a_rig | gear ...]: raw GLB files. Nothing named = everything."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import cast, gear
a = sys.argv[sys.argv.index('--') + 1:]; out, only = a[0], a[1:]; want = lambda n: not only or n in only; stats = {}
for n, fn in cast.CAST.items():
    if not want('c_' + n): continue
    reset(); rig = cast.rig_of(n); p = Part(); fn(p); occlude(p); me = make_mesh(n, p); bind(me, rig, p); stats[n] = sum(len(q) - 2 for q in p.f); export(f'{out}/c_{n}.glb', [rig, me])
for n, (mk, mv) in cast.CLIPS.items():
    if not want('a_' + n): continue
    reset(); rig = mk(); mv(rig); p = Part()
    for b in rig.data.bones: p.add([(0, 0, 0), (.0001, 0, 0), (0, .0001, 0)], [(0, 1, 2)], 'black', 0, b.name)
    me = make_mesh('skin', p); bind(me, rig, p); export(f'{out}/a_{n}.glb', [rig, me], anims=True)
if want('gear'):
    reset(); objs = []
    for n, fn in gear.GEAR.items(): p = Part(); fn(p); occlude(p, far=.15); stats['g_' + n] = sum(len(q) - 2 for q in p.f); objs.append(make_mesh('g_' + n, p))
    export(f'{out}/gear.glb', objs)
print('BUILT', json.dumps(stats))
