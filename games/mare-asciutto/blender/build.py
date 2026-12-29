"""blender -b -P build.py -- <outdir> [name ...]: raw GLB files and the hit boxes. Names: vehicles, comuni, secca, porto, cose, people, a_gente. Nothing named = everything but people."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import props, vehicles
a = sys.argv[sys.argv.index('--') + 1:]; out, only = a[0], a[1:]; want = lambda n: not only or n in only; stats = {}; hits = {}
def nodes(n, r, far):
    parts = r.n if hasattr(r, 'n') else {'b': (r, Vector())}; obs = []; tris = 0
    for k, (p, at) in parts.items(): occlude(p, rays=14, far=far); o = make_mesh(f'{n}__{k}', p); o.location = at; obs.append(o); tris += sum(len(q) - 2 for q in p.f)
    stats[n] = tris; return obs
SETS = dict(comuni='relitto relitto2 ancora scoglio0 scoglio1 scoglio2 boa molo', secca='faro pozzo', porto='diga gru baracca0 baracca1 pompa torretta')
for n, fn in vehicles.FLEET.items():
    if want(n): reset(); r = fn(); hits[n] = r.hits; export(f'{out}/{n}.glb', nodes(n, r, .9))
for s, names in SETS.items():
    if want(s): reset(); obs = []; [obs.extend(nodes(n, props.BIG[n](), 9 if n == 'diga' else 2.2)) for n in names.split()]; export(f'{out}/{s}.glb', obs)
if want('cose'): reset(); obs = []; [obs.extend(nodes(n, fn(), .3)) for n, fn in props.SMALL.items()]; export(f'{out}/cose.glb', obs)
if want('mani'):
    import hands; reset(); obs = []; [obs.extend(nodes(n, fn(), .06)) for n, fn in hands.PARTS.items()]; export(f'{out}/mani.glb', obs)
if hits: f = f'{out}/hits.json'; H = json.load(open(f)) if os.path.exists(f) else {}; H.update(hits); json.dump(H, open(f, 'w'))
if any(n.startswith(('p_', 'a_')) for n in only) or 'people' in only: import people; people.build(out, only, stats)
print('BUILT', json.dumps(stats))
