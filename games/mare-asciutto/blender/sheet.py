"""blender -b -P sheet.py -- out.png module.DICT name [name ...]: contact sheet of raw parts, for checking the modelling"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import importlib
a = sys.argv[sys.argv.index('--') + 1:]; out, md = a[0], a[1].split('.'); D = getattr(importlib.import_module(md[0]), md[1]); names = a[2:] or list(D); reset(); x = 0; tot = {}
ROUGH = {STEEL: (.45, .8), BRASS: (.35, .9), COPPER: (.4, .85), GLASS: (.08, .3), LEATHER: (.75, 0), PAINT: (.55, .1)}
def shade(ob):
    m = bpy.data.materials.get('v') or bpy.data.materials.new('v'); m.use_nodes = True; nt = m.node_tree
    if not nt.nodes.get('att'): n = nt.nodes.new('ShaderNodeVertexColor'); n.name = 'att'; n.layer_name = 'Color'; b = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); nt.links.new(n.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .6
    ob.data.materials.clear(); ob.data.materials.append(m)
for n in names:
    r = D[n](); obs = []; parts = r.n if hasattr(r, 'n') else {'body': (r, Vector())}
    for k, (p, at) in parts.items(): o = make_mesh(f'{n}_{k}', p); o.location = at; shade(o); obs.append(o)
    bpy.context.view_layer.update(); lo = min((o.matrix_world @ Vector(c)).x for o in obs for c in o.bound_box); hi = max((o.matrix_world @ Vector(c)).x for o in obs for c in o.bound_box); ln = max((o.matrix_world @ Vector(c)).y for o in obs for c in o.bound_box) - min((o.matrix_world @ Vector(c)).y for o in obs for c in o.bound_box); w = max(hi - lo, ln * .75)
    for o in obs: o.matrix_world = Matrix.Translation((x + w / 2, 0, 0)) @ Matrix.Rotation(math.radians(-52), 4, 'Z') @ o.matrix_world
    x += w * 1.12; tot[n] = sum(len(q) - 2 for p, _ in parts.values() for q in p.f)
bpy.context.view_layer.update(); obs = [o for o in bpy.data.objects if o.type == 'MESH']; top = max((o.matrix_world @ Vector(c)).z for o in obs for c in o.bound_box)
bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.data.materials.new('g'); g.use_nodes = True; next(q for q in g.node_tree.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.62, .5, .36, 1); bpy.context.object.data.materials.append(g)
s = bpy.data.lights.new('s', 'SUN'); s.energy = 4; s.angle = .02; so = bpy.data.objects.new('s', s); so.rotation_euler = (.9, .1, .6); bpy.context.scene.collection.objects.link(so)
wd = bpy.data.worlds.new('w'); bpy.context.scene.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.55, .7, .9, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .7
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = x * 1.02; co = bpy.data.objects.new('c', c); co.location = (x / 2, -60, 22); co.rotation_euler = (math.radians(72), 0, 0); bpy.context.scene.collection.objects.link(co); co.location.z = top * .42 + 60 * math.cos(math.radians(72)) / math.sin(math.radians(72)); sc = bpy.context.scene; sc.camera = co
sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in sc.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'; sc.render.resolution_x = 1800; sc.render.resolution_y = int(1800 * min(1, (top * 1.25 + 4) / x)); sc.view_settings.view_transform = 'AgX'; sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('SHEET', tot)
