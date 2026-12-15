"""Render a studio preview of the editable fairground pack in Blender."""
import bpy
from mathutils import Vector
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'art/san-donnino-rides.blend'))
scene=bpy.context.scene
# Arrange the eight assemblies in two rows for the studio image.
for name,x,y in [('RideCages',-39,-13),('RideSlide',-15,-13),('RideBarrels',9,-13),('FairCotton',33,-13),
                 ('RideFerris',-39,15),('RideCarousel',-15,15),('RideBumper',9,15),('FairArcade',36,15)]:
    bpy.data.objects[name].location=(x,y,0)
# A neutral floor and studio lights are added only for the preview.
bpy.ops.mesh.primitive_plane_add(size=220,location=(0,0,-.06))
floor=bpy.context.object
mat=bpy.data.materials.new('Studio floor');mat.use_nodes=True
mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.17,.20,.23,1)
floor.data.materials.append(mat)
def aim(obj,p):obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
def area(pos,power,size,color):
    bpy.ops.object.light_add(type='AREA',location=pos)
    o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;aim(o,(0,0,2))
area((-12,-28,48),62000,36,(1,.81,.62))
area((25,24,34),40000,30,(.58,.76,1))
bpy.ops.object.camera_add(location=(22,-100,85))
cam=bpy.context.object;aim(cam,(0,0,3));cam.data.type='ORTHO';cam.data.ortho_scale=115;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=True
scene.render.resolution_x=1600;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
scene.world.color=(.2,.2,.2)
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(ROOT/'art/san-donnino-rides-preview.png')
bpy.ops.render.render(write_still=True)

# A cutaway view of the arcade shows the playable cabinets and token pusher.
for obj in [bpy.data.objects['ArcadeRoof'], *bpy.data.objects['ArcadeRoof'].children_recursive]:obj.hide_render=True
bpy.ops.object.light_add(type='AREA',location=(36,8,15))
fill=bpy.context.object;fill.data.energy=9000;fill.data.shape='DISK';fill.data.size=12
fill.data.color=(1,.76,.49);aim(fill,(36,15,1))
cam.location=(47,-8,18);aim(cam,(36,15,1.8));cam.data.ortho_scale=32
scene.render.resolution_x=1400;scene.render.resolution_y=900
scene.render.filepath=str(ROOT/'art/san-donnino-arcade-preview.png')
bpy.ops.render.render(write_still=True)
