"""blender -b -P build.py -- <outdir> [names...] : every creature, the shared clips, weapons and props as raw GLB"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import people as H, kinds
a = sys.argv[sys.argv.index('--') + 1:]
out, only = a[0], a[1:]
stats = {}
want = lambda n: not only or n in only

def creature(name):
    reset(); kind, fn = kinds.MODELS[name]; rig, mk = kinds.RIGS[kind]()
    p = Part(); fn(p); me = make_mesh(name, p); bind(me, rig, p)
    stats[name] = sum(len(q) - 2 for q in p.f)
    export(f'{out}/c_{name}.glb', [rig, me])

def clips(kind):
    """the skeleton with its clips, and one triangle so that the file has a skin"""
    reset(); rig, mk = kinds.RIGS[kind](); mk(rig)
    p = Part(); b0 = rig.data.bones[0].name; p.add([(0, 0, 0), (.001, 0, 0), (0, .001, 0)], [(0, 1, 2)], 'black', 0, b0)
    for b in rig.data.bones: p.add([(0, 0, 0), (.0001, 0, 0), (0, .0001, 0)], [(0, 1, 2)], 'black', 0, b.name)
    me = make_mesh('skin', p); bind(me, rig, p)
    export(f'{out}/a_{kind}.glb', [rig, me], anims=True)

for k in kinds.MODELS:
    if want(k): creature(k)
for k in kinds.RIGS:
    if want('clips') or want('a_' + k): clips(k)
if want('props'):
    """weapons and set pieces travel together in one file, one named mesh each"""
    import props
    reset(); objs = []
    for w in ('khopesh', 'glaive', 'bow', 'buckler', 'scroll', 'arrow'):
        p = Part()
        if w == 'arrow':
            v, f = tube([(0, 0, -.4), (0, 0, .4)], .010, 5); p.add(v, f, 'wood', WOOD, 'x'); v, f = tube([(0, 0, .38), (0, 0, .5)], [.028, .001], 5); p.add(v, f, 'gold', GOLD, 'x')
            for t in range(3): v, f = box((0, 0, -.33), (.075, .004, .12), rot=t * 1.047); p.add(v, f, 'carnelian', LINEN, 'x')
        else:
            for (v, f, c, k) in H.weapon_parts(w): p.add(v, f, c, k, 'x')
        stats['w_' + w] = sum(len(q) - 2 for q in p.f); objs.append(make_mesh('w_' + w, p))
    for n, fn in props.PROPS.items():
        p = Part(); fn(p); stats['p_' + n] = sum(len(q) - 2 for q in p.f); objs.append(make_mesh('p_' + n, p))
    export(f'{out}/props.glb', objs)
json.dump(stats, open(f'{out}/stats{"_" + only[0] if only else ""}.json', 'w'), indent=1)
print('BUILT', json.dumps(stats))
