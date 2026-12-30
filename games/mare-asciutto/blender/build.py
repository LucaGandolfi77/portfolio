"""blender -b -P build.py -- <outdir> [name ...]: raw GLB files and the hit boxes. Names: vehicles, comuni, secca, porto, cose, people, a_gente. Nothing named = everything but people."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib, skin, props, vehicles, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; out, only = a[0], a[1:]; want = lambda n: not only or n in only; stats = {}; hits = {}
SKIN = '--piatto' not in only; only = [n for n in only if n != '--piatto']; SIZE = dict(mani=(2048, 2048), comuni=(2048, 1024), porto=(1536, 1024), secca=(1024, 1024), cose=(1536, 1024))
def nodes(n, fn, far):
    """a model as a list of pieces; the ones that change when modelled in detail get their double"""
    r = fn(); get = lambda r: r.n if hasattr(r, 'n') else {'b': (r, Vector())}; lo = get(r); hi = {}
    if SKIN: lib.DETAIL = True; hi = get(fn()); lib.DETAIL = False
    return r, [dict(key=f'{n}__{k}', lo=p, at=Vector(at), hi=hi[k][0] if k in hi and len(hi[k][0].v) != len(p.v) else None, far=far) for k, (p, at) in lo.items()]
def finish(name, items, U, spread=False, weight=None, bare=()):
    """occlusion in the vertices, pictures, and one GLB"""
    obs = []; x = 0; its = []
    if SKIN:
        last = None; off = Vector()
        for i in items:
            t = i['key'].split('__')[0]
            if spread and t != last: P = [q + j['at'] for j in items if j['key'].split('__')[0] == t for q in j['lo'].v]; off = Vector((x - min(q.x for q in P), 0, 0)); x += max(q.x for q in P) - min(q.x for q in P) + 3 * U; last = t
            if t not in bare: its.append({**i, 'at': i['at'] + off})
        uv = skin.bake(name, its, out, U, *SIZE.get(name, (1024, 1024)), weight=weight)
    for i in items:
        p = i['lo']; painted = SKIN and i['key'] in uv; painted or occlude(p, rays=14, far=i['far']); o = make_mesh(i['key'], p); o.location = i['at']; obs.append(o); stats[i['key'].split('__')[0]] = stats.get(i['key'].split('__')[0], 0) + sum(len(q) - 2 for q in p.f)
        if SKIN: skin.dress(o, uv[i['key']] if i['key'] in uv else np.full((len(o.data.loops), 2), -1, np.float32))
    export(f'{out}/{name}.glb', obs)
SETS = dict(comuni='relitto relitto2 ancora scoglio0 scoglio1 scoglio2 boa molo', secca='faro pozzo', porto='diga gru baracca0 baracca1 pompa torretta')
for n, fn in vehicles.FLEET.items():
    if want(n): reset(); r, its = nodes(n, fn, .9); hits[n] = r.hits; finish(n, its, 1.0)
UNIT = dict(comuni=2.4, secca=1.6, porto=1.8)
for s, names in SETS.items():
    if want(s): reset(); its = []; skin.PLATES[0] = s != 'secca'; [its.extend(nodes(n, props.BIG[n], 9 if n == 'diga' else 2.2)[1]) for n in names.split()]; finish(s, its, UNIT[s], True, lambda k: {'relitto': .8, 'gru': .6}.get(k.split('__')[0], 1), ('diga',))
if want('cose'): reset(); its = []; [its.extend(nodes(n, fn, .3)[1]) for n, fn in props.SMALL.items()]; finish('cose', its, .7, True, lambda k: {'boccia': .8, 'lucchetto': 2.5, 'bottiglia': 1.6, 'parapetto': 1.5}.get(k.split('__')[0], 1), ('cespuglio0', 'cespuglio1', 'cespuglio2'))
if want('mani'):
    import hands; reset(); its = []; [its.extend(nodes(n, fn, .06)[1]) for n, fn in hands.PARTS.items()]; finish('mani', its, .05, True, lambda k: hands.PAPER.get(k.split('__')[0], 1))
if hits:
    import fcntl; lock = open(f'{out}/.lock', 'w'); fcntl.flock(lock, fcntl.LOCK_EX)   # several of these may be running
    f = f'{out}/hits.json'; H = json.load(open(f)) if os.path.exists(f) else {}; H.update(hits); json.dump(H, open(f, 'w'))
if any(n.startswith(('p_', 'a_')) for n in only) or 'people' in only: import people; people.build(out, only, stats, SKIN)
print('BUILT', json.dumps(stats))
