"""Render a studio sheet of selected historical models from the saved library."""
import bpy, math, os, sys
from mathutils import Vector

scene=bpy.context.scene
people='--people' in sys.argv
names=([ 'hist_person_'+s+suffix for s in ('bronze','iron','roman','donnino','medieval','ottocento',
          'fifties','seventies','eighties','nineties','future') for suffix in ('','_alt') ] if people else
       ['hist_bronze_store','hist_roman_taberna','hist_medieval_hall','hist_ottocento_theatre',
        'hist_fifties_station','hist_seventies_cinema','hist_nineties_video','hist_future_garden'])
roots=[o for o in scene.objects if o.type=='EMPTY' and o.name.startswith('hist_')]
for obj in roots:
    if obj.name in names:
        i=names.index(obj.name)
        obj.location=((i%6)*2.1,-(i//6)*3.3,0) if people else ((i%4)*13,-(i//4)*13,0)
    else:
        obj.hide_render=True
        for child in obj.children_recursive: child.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=150,location=(5,-2,-.04))
mat=bpy.data.materials.new('Studio ground');mat.diffuse_color=(.18,.21,.17,1)
bpy.context.object.data.materials.append(mat)
bpy.ops.object.camera_add(location=(18,-25,19) if people else (37,-46,35))
cam=bpy.context.object;cam.rotation_euler=(Vector((5,-4.95,1.0) if people else (19,-6.5,2.5))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=24 if people else 55;scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(0,-20,35))
bpy.context.object.rotation_euler=(math.radians(30),math.radians(-25),math.radians(-20))
bpy.context.object.data.energy=3
scene.world.color=(.35,.35,.35)
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=6
scene.render.resolution_x=1200;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=os.path.abspath('art/historical-people-preview.png' if people else 'art/historical-eras-detail-preview.png')
bpy.ops.render.render(write_still=True)
