"""blender -b -P look_moves.py -- out.png model clip[@t,t,...] ... : a strip of poses. WIDE=metres per figure, YAW=radians"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import people as H, kinds
a = sys.argv[sys.argv.index('--') + 1:]
out, who, clips = a[0], a[1], a[2:]
W = float(os.environ.get('WIDE', '1.75')); HI = float(os.environ.get('HIGH', '2.35'))
reset()
kind, fn = kinds.MODELS[who]; rig, mk = kinds.RIGS[kind](); p = Part(); fn(p)
if who == 'hero': H.arm(p, 'R', 'khopesh'); H.arm(p, 'L', 'buckler')
print(who, sum(len(q) - 2 for q in p.f), 'tris')
me = make_mesh(who, p); bind(me, rig, p); mk(rig)
shots = []
for c in clips:
    n, _, t = c.partition('@'); act = bpy.data.actions[n]
    shots += [(n, x) for x in ([float(x) for x in t.split(',')] if t else [act.frame_range[1] / 30 * k / 4 for k in range(5)])]
per = int(os.environ.get('PER', '8'))
for i, (n, t) in enumerate(shots):
    act = bpy.data.actions[n]; ad = rig.animation_data_create(); ad.action = act
    if hasattr(ad, 'action_slot') and act.slots: ad.action_slot = act.slots[0]
    f = 1 + t * 30; bpy.context.scene.frame_set(int(f), subframe=f % 1); dg = bpy.context.evaluated_depsgraph_get()
    m = bpy.data.meshes.new_from_object(me.evaluated_get(dg)); o = bpy.data.objects.new(f'{n}{t}', m); bpy.context.scene.collection.objects.link(o)
    o.location = ((i % per - (per - 1) / 2) * W, 0, -(i // per) * HI); o.rotation_euler.z = float(os.environ.get('YAW', '0.75'))
rows = (len(shots) + per - 1) // per; me.hide_render = True
ppm = 1750 / (per * W); hh = HI * rows
light_scene((1750, int(hh * ppm)), ((0, -40, HI * .5 - (rows - 1) * HI / 2 + 7), (0, 0, HI * .45 - (rows - 1) * HI / 2)), 26)
bpy.data.objects['floor'].hide_render = True
c = bpy.context.scene.camera.data; c.type = 'ORTHO'; c.ortho_scale = max(per * W, 0)
shoot(out)
