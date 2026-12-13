"""Preview renders: blender -b -P render_glb.py -- out_prefix a.glb b.glb ...  -> out_prefix_0.png ... (3/4 view, grey backdrop)."""
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; prefix, files = a[0], a[1:]
for i, f in enumerate(files):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 420; sc.render.resolution_y = 480
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.78, 0.85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.2; sc.world = w
    bpy.ops.import_scene.gltf(filepath=f)
    pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (mn + mx) / 2; size = max((mx - mn).x, (mx - mn).y, (mx - mn).z)
    bpy.ops.object.light_add(type='SUN'); L = bpy.context.object; L.data.energy = 3.0; L.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    bpy.ops.object.empty_add(location=c); tgt = bpy.context.object
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = size * 1.3
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = c + Vector((-0.55, -1.0, 0.45)).normalized() * 30
    tc = co.constraints.new('TRACK_TO'); tc.target = tgt; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
    sc.camera = co; sc.render.filepath = '%s_%d.png' % (prefix, i); bpy.ops.render.render(write_still=True)
print('PREVIEW DONE')
