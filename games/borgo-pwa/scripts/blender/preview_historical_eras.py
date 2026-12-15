"""Render a CPU preview of selected historical models from the saved Blender file.
Run with: blender -b art/historical-eras.blend -t 4 -P scripts/blender/preview_historical_eras.py
"""
import bpy, os, math
from mathutils import Vector
scene=bpy.context.scene
names=['bronze_hut','roman_domus','medieval_church',
       'ottocento_shop','seventies_shop','future_hall']
for obj in list(scene.objects):
    if obj.type=='EMPTY' and obj.name.startswith('hist_'):
        name=obj.name[5:]
        if name in names:
            i=names.index(name)
            obj.location=((i%3)*16, -(i//3)*14, 0)
        else:
            obj.hide_render=True
            for child in obj.children_recursive: child.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=200,location=(16,-7,-.08))
ground=bpy.context.object
mat=bpy.data.materials.new('Preview ground');mat.diffuse_color=(.22,.25,.19,1)
ground.data.materials.append(mat)
bpy.ops.object.light_add(type='SUN',location=(0,-20,35))
bpy.context.object.rotation_euler=(math.radians(30),math.radians(-25),math.radians(-20))
bpy.context.object.data.energy=3
scene.world.color=(.35,.35,.35)
bpy.ops.object.camera_add(location=(43,-63,43))
cam=bpy.context.object
cam.rotation_euler=(Vector((16,-7,3))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=57;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_x=1440;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=os.path.abspath('art/historical-eras-preview.png')
bpy.ops.render.render(write_still=True)
