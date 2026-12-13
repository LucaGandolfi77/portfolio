"""Quick look at a .glb with vertex colours (Workbench, no GPU).  blender -b -P preview.py -- model.glb out.png [yaw_deg] [pitch_deg] [dist] [size]"""
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
yaw = math.radians(float(a[2])) if len(a) > 2 else math.radians(35)
pit = math.radians(float(a[3])) if len(a) > 3 else math.radians(20)
dist = float(a[4]) if len(a) > 4 else 9
size = int(a[5]) if len(a) > 5 else 800
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
if 'props' in src:
    objs = sorted([o for o in bpy.context.scene.objects if o.parent is None and o.type == 'MESH' and o.name != 'windmill_blades'], key=lambda o: o.name)
    for i, o in enumerate(objs):
        o.location = ((i % 6) * 16 - 40, -(i // 6) * 20, 0)
        if o.name == 'windmill':
            b = bpy.data.objects.get('windmill_blades')
            if b: b.parent = None; b.location = o.location + Vector((0, -1.6, 5.0))
sc.render.engine = 'BLENDER_WORKBENCH'
sc.view_settings.view_transform = 'Standard'
sh = sc.display.shading
sh.light = 'FLAT'; sh.color_type = 'VERTEX'; sh.show_cavity = False
sc.render.resolution_x = sc.render.resolution_y = size
sc.render.film_transparent = False
w = bpy.data.worlds.new('w'); w.color = (0.62, 0.78, 0.95); sc.world = w
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 50
tgt = Vector((0, 0, 1.0 if 'props' in src else 0))
if len(a) > 6: tgt = Vector((float(a[6]), float(a[7]), float(a[8])))
cam.location = tgt + Vector((math.sin(yaw) * math.cos(pit), -math.cos(yaw) * math.cos(pit), math.sin(pit))) * dist
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
