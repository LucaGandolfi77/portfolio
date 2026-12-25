"""blender --background --factory-startup --python blender/build_units.py -- --out public/models [--only villager]

Bakes every character: meshes (two levels of detail, vertex colours with ambient occlusion) and all skeletal clips.
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from ck import beasts, clips, horse, people, ram, pack as pk
from ck.geo import bake_ao, thin
from ck.rig import HUMAN_BONES, REST, solve_human, bake

FPS, HIT_FPS = 16, 26
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out_dir = argv[argv.index('--out') + 1] if '--out' in argv else 'public/models'

TOOLS = {people.PART[k] for k in ('axe', 'pick', 'hammer', 'sickle', 'basket', 'logs', 'sackgold', 'sackstone', 'club', 'weapon', 'shield')}


HEAD, HAIR = people.PART['skull'], people.PART['hair']
PAIRS = {people.PART[a]: people.PART[b] for a, b in (('tier1', 'helm1'), ('tier2', 'helm2'), ('tier3', 'helm3'), ('varA', 'hatA'), ('varB', 'hatB'))}
PAIRS.update({b: a for a, b in PAIRS.items()})


def compat(pid):
    if pid in TOOLS:
        return {pid}
    return {0, HEAD} if pid in (0, HEAD) else {0, HEAD, pid, PAIRS.get(pid, pid)}


def bake_clips(table, bones, solver, rest):
    rows, meta = [], {}
    for name, c in table.items():
        n = max(2, int(round(c['dur'] * (HIT_FPS if c['hit'] is not None else FPS))))
        if c['stride']:
            n = 20
        start = len(rows)
        for i in range(n + 1):
            rows.append(bake(solver(c, i / n), bones, rest))
        meta[name] = dict(start=start, n=n, dur=c['dur'], loop=c['loop'])
        if c['stride']:
            meta[name]['stride'] = c['stride']
        if c['hit'] is not None:
            meta[name]['hit'] = c['hit']
            s = solver(c, c['hit'])
            if table is clips.CLIPS:
                r, q, _ = s['toolR']
                tip = {'chop': .66, 'mine': .72, 'hammer': .40, 'hammer_low': .40, 'club': .85, 'm_slash': .8, 'm_thrust': .82, 's_thrust': 1.5}.get(name, 0) * 1.12
                meta[name]['reach'] = round(float((q + r @ np.array([0, tip, 0]))[2]), 3)
                meta[name]['height'] = round(float((q + r @ np.array([0, tip, 0]))[1]), 3)
    return rows, meta


RIGS = dict(
    human=(clips.CLIPS, HUMAN_BONES, lambda c, t: solve_human(clips.pose_at(c, t)), REST),
    mounted=(horse.CLIPS_M, HUMAN_BONES + horse.HORSE_BONES, horse.solve_mounted, {**REST, **horse.QREST}),
    animal=(horse.CLIPS_Q, horse.HORSE_BONES, horse.solve_animal, horse.QREST),
    ram=(ram.CLIPS_R, ram.RAM_BONES, ram.solve_ram, ram.RREST),
)
UNITS = people.UNITS + [('scout', beasts.cavalry, 'mounted'), ('ram', beasts.ram, 'ram'), ('deer', beasts.deer, 'animal'), ('sheep', beasts.sheep, 'animal')]
# what the simulation needs to know about the gestures: seconds, moment of contact, ground covered per cycle
TIMES = {'human': 'human', 'mounted': 'mounted', 'ram': 'ram', 'animal': 'animal'}


def main():
    t0 = time.time()
    p = pk.Pack()
    p.header['units'], p.header['rigs'] = {}, {}
    only = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
    times = {}
    for rig, (table, bones, solver, rest) in RIGS.items():
        rows, meta = bake_clips(table, bones, solver, rest)
        p.header['rigs'][rig] = dict(anim=pk.animation(p, rows, len(bones)), clips=meta, rest=[[round(float(x), 4) for x in rest[b]] for b in bones])
        times[rig] = {n: {k: m[k] for k in ('dur', 'hit', 'stride') if k in m} for n, m in meta.items()}
        print(rig, 'frames', len(rows), 'bones', len(bones))
    for name, make, rig in UNITS:
        if only and name not in only:
            continue
        entry = dict(rig=rig, scale=2.7, lods=[])
        for lod in (0, 1, 2):
            mesh = make(lod).finish() if lod < 2 else thin(make(2), .16, .12).finish()
            bake_ao(mesh, compat=compat, ground=lambda q: q not in TOOLS, rays=(32, 20, 10)[lod])
            assert np.abs(mesh['pos']).max() < 2.7, (name, np.abs(mesh['pos']).max(0))
            entry['lods'].append(pk.skinned(p, mesh, 2.7))
        p.header['units'][name] = entry
        print(name, [(l['n'], l['tris']) for l in entry['lods']])
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, 'units.ckp')
    raw = p.write(path)
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'core', 'clipTimes.json'), 'w') as f:
        json.dump(times, f, separators=(',', ':'), sort_keys=True)
        f.write('\n')
    print('wrote', path, raw, '->', os.path.getsize(path), f'{time.time() - t0:.1f}s')


main()
