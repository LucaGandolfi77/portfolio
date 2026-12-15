"""Generate editable walk/run actions and sample local X rotations for Borgo."""
import bpy, math, json, pathlib
from math import pi, sin, cos, acos, atan2, hypot
root=pathlib.Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.frame_start=1
scene.frame_end=32
scene.render.fps=32
data=bpy.data.armatures.new('Borgo')
rig=bpy.data.objects.new('Borgo',data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,x,z,end,parent=None):
 b=data.edit_bones.new(name)
 b.head=(x,0,z); b.tail=(x,0,end)
 if parent: b.parent=data.edit_bones[parent]
 b.align_roll((0,1,0) if end<z else (0,-1,0))
bone('spine',0,.86,1.48)
bone('head',0,1.48,1.78,'spine')
for tag,x in [('L',-.12),('R',.12)]:
 bone('hip.'+tag,x,.86,.44)
 bone('knee.'+tag,x,.44,0,'hip.'+tag)
 bone('arm.'+tag,2*x,1.43,1.13,'spine')
 bone('elbow.'+tag,2*x,1.13,.81,'arm.'+tag)
bpy.ops.object.mode_set(mode='POSE')
rig.animation_data_create()
out={}
for name,run in [('walk',False),('run',True)]:
 action=bpy.data.actions.new(name)
 action.use_fake_user=True
 rig.animation_data.action=action
 def pose(key,angle):
  b=rig.pose.bones[key]
  b.rotation_mode='XYZ'
  b.rotation_euler.x=angle
  b.keyframe_insert(data_path='rotation_euler',index=0,frame=f)
 for f in range(1,34):
  phase=(f-1)*pi/16
  tilt=(.135 if run else .035)+.007*cos(2*phase)
  pose('spine',tilt);pose('head',-tilt*.75)
  bob=(-.064-.043*cos(phase*2) if run else -.034+.028*cos(phase*2))
  rig.location.z=bob
  rig.keyframe_insert(data_path='location',index=2,frame=f)
  for tag,offset in [('L',0),('R',pi)]:
   u=((phase+offset)/(2*pi)+(.16 if run else .25))%1
   contact=.32 if run else .5
   stride=.36 if run else .345
   if u<contact:
    z=stride*(1-2*u/contact);lift=0
   else:
    t=(u-contact)/(1-contact)
    z=-stride*cos(pi*t)
    lift=(.33 if run else .135)*sin(pi*t)**2*(1+.36*cos(pi*t))
   h=.86+bob-lift
   knee=acos(max(-1,min(1,(hypot(h,z)**2-.42**2-.44**2)/(2*.42*.44))))
   hip=-atan2(z,h)-atan2(.44*sin(knee),.42+.44*cos(knee))
   pose('hip.'+tag,hip);pose('knee.'+tag,knee)
   pose('arm.'+tag,(.64 if run else .39)*z/stride+.12)
   pose('elbow.'+tag,(-1.15 if run else -.36)+.12*sin(phase+offset))
 frames=[]
 for f in range(1,33):
  scene.frame_set(f)
  frames.append([round(v,5) for v in [rig.location.z]+[b.rotation_euler.x for b in rig.pose.bones]])
 out[name]=frames
out['channels']=['bounce']+list(rig.pose.bones.keys())
assert out['walk']!=out['run']
(root/'src/animation/gaits.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/borgo-gaits.blend'))
