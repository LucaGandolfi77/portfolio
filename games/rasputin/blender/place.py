"""blender -b -P place.py -- <outdir> <place> [size] [samples] [shots]: geometry, light map, reflections and lamps of one place"""
import sys, os, json, importlib
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from shell import *
a = sys.argv[sys.argv.index('--') + 1:]; out, name = a[0], a[1]; size = int(a[2]) if len(a) > 2 else 2048; smp = int(a[3]) if len(a) > 3 else 48
lib.reset(); m = importlib.import_module(name); Z = next(p for p in json.load(open(H + '/places.json')) if p['id'] == name); s = m.build(Z)
if len(a) > 4:
    groups = sorted(set(s.g)); mt = material()
    for g in groups: o = ob(s, g, [i for i, x in enumerate(s.g) if x == g]); o.data.materials.append(mt)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.02, .03, .06, 1)
    for l in s.lights: d = bpy.data.lights.new('l', 'POINT'); d.energy = l['w']; d.color = l['c']; d.shadow_soft_size = l['r']; q = bpy.data.objects.new('l', d); q.location = (l['p'][0], -l['p'][2], l['p'][1]); bpy.context.scene.collection.objects.link(q)
    cycles(smp); print('PLACE', name, 'tris', sum(len(f) - 2 for f in s.f), 'lights', len(s.lights))
    for i, (c, t) in enumerate(m.SHOTS): shot(f'{name}_{i}', out, c, t, res=(800, 450), samples=smp)
else: bake(s, out, name, size, smp, getattr(m, 'SKY', (.02, .03, .06)), m.ENV)
