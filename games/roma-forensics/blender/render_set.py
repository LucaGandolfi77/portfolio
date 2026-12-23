"""Preview of a baked set from its shots, unlit, as the game shows it. ./bl.sh render_set.py name out.png"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
name, out = args()[:2]; sc = reset(); bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, f'set_{name}.glb')); sc.render.engine = 'BLENDER_EEVEE'; sc.view_settings.view_transform = 'Standard'; sc.eevee.taa_render_samples = 4
sc.render.resolution_x, sc.render.resolution_y = 390, 700; shots = sorted([o for o in sc.objects if o.name.startswith('shot_')], key=lambda o: o.name); n = 0
for ob in sc.objects:
    if ob.type == 'MESH' and ob.name.startswith('sky'):
        k = bpy.data.materials.new('k'); k.use_nodes = True; nt = k.node_tree; e = nt.nodes.new('ShaderNodeEmission'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = ob.data.color_attributes[0].name; nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0]); ob.data.materials.clear(); ob.data.materials.append(k)
for md in ('scena', 'servizio'):
    m = bpy.data.materials.new('u' + md); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(BAKE, f'{name}_{md}.png')); e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
    for ob in sc.objects:
        if ob.type == 'MESH':
            if ob.name.startswith('set'): ob.data.materials.clear(); ob.data.materials.append(m)
    for s in shots:
        c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); c.location = s.matrix_world.translation; tg = s['target']; T = Vector((tg[0], -tg[2], tg[1])); c.rotation_euler = (c.location - T).to_track_quat('Z', 'Y').to_euler(); c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(s['fov']); sc.camera = c
        sc.render.filepath = os.path.join(TMP, 'tmp', 'setp', f'{n:03d}.png'); bpy.ops.render.render(write_still=True); n += 1
k = len(shots); os.system(f'ffmpeg -v error -y -start_number 0 -i "{TMP}/tmp/setp/%03d.png" -frames:v 1 -vf "tile={k}x2" "{out}"')
