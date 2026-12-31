"""blender -b -P bake.py -- <raw dir with maps and lights.json> [only ...]: sunlight that reaches the ground (one picture per mission light) and open sky (one per map)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; out, only = a[0], a[1:]; jobs = json.load(open(f'{out}/lights.json'))
for mid in sorted({j['map'] for j in jobs}):
    todo = [j for j in jobs if j['map'] == mid and (not only or j['light'] in only)]; ao = not only or 'ao' in only
    if not todo and not ao: continue
    reset(); import world; world._lib.clear(); G, J = ground(mid); [put(props.BIG, p['kind'], p['x'], p['z'], p['y'], p['rot'], p['scale'], hide=('b',) if p['kind'] == 'boa' else ()) for p in J['props']]; sc = bpy.context.scene; cycles(16); sc.cycles.use_denoising = False; sc.render.bake.margin = 0; sc.render.bake.use_clear = True; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0; w.light_settings.distance = 34
    m = G.data.materials[0]; t = m.node_tree; tex = t.nodes.new('ShaderNodeTexImage'); t.nodes.active = tex; bpy.ops.object.select_all(action='DESELECT'); G.select_set(True); bpy.context.view_layer.objects.active = G
    def shoot(kind, size, name):
        im = bpy.data.images.new(name, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; tex.image = im; bpy.ops.object.bake(type=kind); im.filepath_raw = f'{out}/{name}.png'; im.file_format = 'PNG'; im.save(); print('BAKED', name, flush=True)
    if ao: sc.cycles.samples = 48; shoot('AO', 512, f'{mid}_ao')
    sc.cycles.samples = 12
    for j in todo:
        s = bpy.data.lights.new('sun', 'SUN'); s.energy = 3; s.angle = .010; o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); d = j['dir']; o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat('Z', 'Y').to_euler(); shoot('SHADOW', 2048, f"{mid}_{j['light']}"); bpy.data.objects.remove(o)
