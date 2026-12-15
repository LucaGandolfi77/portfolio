"""Render the two walkable cathedral interiors from the generated .blend.
Run blender -b art/fidenza-cattedrale.blend -t 4 -P scripts/blender/preview_fidenza_cathedral.py
"""
import bpy
from mathutils import Vector
from math import radians
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=8
scene.cycles.use_denoising=True
scene.render.resolution_x=1100
scene.render.resolution_y=720
scene.render.resolution_percentage=100
scene.world.color=(.12,.12,.12)
def aim(obj,point): obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
def lamp(pos,target,power,size,color):
 data=bpy.data.lights.new('Preview light','AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=color
 obj=bpy.data.objects.new('Preview light',data);scene.collection.objects.link(obj);obj.location=pos;aim(obj,target);return obj
def wall(loc,scale):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
 obj=bpy.context.object;obj.scale=scale
 mat=bpy.data.materials.get('Preview stone') or bpy.data.materials.new('Preview stone')
 mat.diffuse_color=(.42,.34,.23,1);obj.data.materials.append(mat);return obj
camdata=bpy.data.cameras.new('Preview camera');cam=bpy.data.objects.new('Preview camera',camdata)
scene.collection.objects.link(cam);scene.camera=cam
for name,x,dimensions,position,target,power in [
 ('nave',0,(22.8,56,25),(0,-24,2.1),(0,15,8.5),3000),
 ('crypt',40,(11.5,24,3.8),(40,-10,1.65),(40,8,1.8),450)]:
 bpy.data.objects['CathedralNave'].hide_render=name!='nave'
 bpy.data.objects['CathedralCrypt'].hide_render=name!='crypt'
 w,d,h=dimensions
 objects=[]
 for side in (-1,1):
  objects.append(wall((x+side*(w/2+.1),0,h/2),(.2,d,h)))
 objects.append(wall((x,d/2+.1,h/2),(w,.2,h)))
 for y in (-d*.35,0,d*.35):
  objects.append(lamp((x,y,h*.8),(x,y,0),power, min(w/2,5),(1,.82,.59)))
 cam.location=position;aim(cam,target);camdata.lens=19 if name=='nave' else 17
 scene.render.filepath='//fidenza-'+name+'-preview.png'
 bpy.ops.render.render(write_still=True)
 for obj in objects:bpy.data.objects.remove(obj,do_unlink=True)
