import bpy, os
from mathutils import Vector
s=bpy.context.scene
bpy.ops.object.camera_add(location=(32,-44,44))
cam=bpy.context.object; cam.rotation_euler=(Vector((13,-10,0))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=43; s.camera=cam

s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=8
s.cycles.use_denoising=True
s.world.color=(.35,.35,.35)
bpy.ops.object.light_add(type='AREA',location=(7,-4,18))
bpy.context.object.data.energy=6500;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=15
bpy.ops.mesh.primitive_plane_add(size=200,location=(12,-10,-.04))
m=bpy.data.materials.new('floor');m.diffuse_color=(.22,.25,.27,1);m.use_nodes=True
m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.22,.25,.27,1)
bpy.context.object.data.materials.append(m)
s.render.resolution_x=1400;s.render.resolution_y=900;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.filepath=os.path.abspath('art/transport-preview.png')
bpy.ops.render.render(write_still=True)
