"""blender -b -t 6 -P render.py"""
import bpy as b, math, random, os
from math import sin,cos,pi
from random import uniform as u
random.seed(13)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=10
s.cycles.use_denoising=True
s.cycles.max_bounces=4
s.render.film_transparent=True
s.render.resolution_x=1680
s.render.resolution_y=900
s.render.image_settings.file_format='WEBP'
s.render.image_settings.quality=93
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Studio')
s.world.color=(.54,.52,.48)
def mat(name,c,rough=.5,grain=None):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes; link=m.node_tree.links.new
 p=n.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough
 if grain:
  tex=n.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=5
  scale=n.new('ShaderNodeVectorMath');scale.operation='MULTIPLY';scale.inputs[1].default_value=grain
  link(n.new('ShaderNodeTexCoord').outputs['Generated'],scale.inputs[0]);link(scale.outputs[0],tex.inputs[0])
  ramp=n.new('ShaderNodeValToRGB')
  for el,k,t in zip(ramp.color_ramp.elements,[.55,1.35],[.27,.72]):
   el.color=(*(i*k for i in c),1);el.position=t
  link(tex.outputs[0],ramp.inputs[0]);link(ramp.outputs[0],p.inputs[0])
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.23;bump.inputs['Distance'].default_value=.035
  link(tex.outputs[0],bump.inputs['Height']);link(bump.outputs[0],p.inputs['Normal'])
 return m
wood=mat('Faggio',(.61,.285,.10),.5,(.65,10,3))
oak=mat('Ciliegio',(.4,.13,.035),.45,(.8,7,5))
cream=mat('Porcellana',(.95,.83,.62),.23)
red=mat('Corallo',(.64,.075,.026),.26)
green=mat('Salvia',(.048,.18,.115),.22)
leaf=mat('Erbe',(.08,.26,.034))
shell=mat('Guscio',(.73,.32,.115))
flour=mat('Farina',(.98,.89,.73),.9,(13,13,6))
white=mat('Albume',(.96,.54,.085),.15)
yellow=mat('Tuorlo',(1,.235,.006),.19)
pasta=mat('Sfoglia',(.99,.576,.095),.52,(9,9,3))
filling=mat('Ripieno',(.42,.156,.046),.8,(2,2,2))
broth=mat('Brodo',(.7,.235,.023),.14)
def finish(m):
 o=b.context.object;o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 return o
def ball(x,y,z,a,d,h,m):
 b.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=(x,y,z))
 o=finish(m);o.scale=(a,d,h);return o
def box(x,y,z,a,d,h,r,m):
 b.ops.mesh.primitive_cube_add(location=(x,y,z));o=finish(m);o.dimensions=(a,d,h);b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('Bordi','BEVEL');mod.width=r;mod.segments=8
 o.modifiers.new('Normali','WEIGHTED_NORMAL');return o
def lathe(x,y,z,profile,m,wave=lambda a,r,h:0):
 v=[];f=[];N=128
 for i,(r,h) in enumerate(profile):
  for j in range(N):
   a=2*pi*j/N;t=r+wave(a,r,h)
   v.append((t*cos(a),t*sin(a),h))
   k=i*N+j;l=i*N+(j+1)%N
   if i:f.append((k-N,l-N,l,k))
 mesh=b.data.meshes.new(m.name);mesh.from_pydata(v,[],f);o=b.data.objects.new(m.name,mesh);s.collection.objects.link(o);o.location=(x,y,z);b.context.view_layer.objects.active=o;return finish(m)
def ring(x,y,z,r,w,m):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=96,location=(x,y,z));return finish(m)
def render(name,keep=False):
 s.render.filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'art',name+'.webp')
 b.ops.render.render(write_still=True)
 if keep:return
 for o in list(s.objects):
  if o.type=='MESH':b.data.objects.remove(o,do_unlink=True)
b.ops.object.camera_add(location=(0,-10,17.32),rotation=(pi/6,0,0))
s.camera=b.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=14
b.ops.object.light_add(type='AREA',location=(-4,3,8));L=b.context.object.data;L.energy=1200;L.shape='DISK';L.size=5
b.ops.object.light_add(type='AREA',location=(4,-4,6));L=b.context.object.data;L.energy=420;L.size=4
def bowl(x,y,m):
 lathe(x,y,0,[(0,0),(.62,0),(.74,.06),(.95,.34),(1.08,.7),(1.075,.77),(1,.78),(.94,.52),(.75,.27),(0,.22)],m)
 ring(x,y,.76,1.04,.046,cream)
def sprig(x,y,a):
 ball(x,y,.065,.028,1,.028,oak).rotation_euler.z=-a
 for i in range(-4,5):
  for side in [-1,1]:
   t=i*.18;d=.105*side
   ball(x+t*sin(a)+d*cos(a),y+t*cos(a)-d*sin(a),.105,.068,.23,.043,leaf).rotation_euler.z=-a-side*.58
box(0,-.17,.19,8.15,5.86,.42,.205,wood)
# folded striped linen
for i in range(2):
 o=box(4.87,-.59,.05+i*.13,2.52,4.52,.144,.07,cream);o.rotation_euler.z=-.34
for t in [-1.04,-.91,.91,1.04]:
 box(4.87+t*cos(.34),-.59-t*sin(.34),.253,.055,4.4,.01,.004,red).rotation_euler.z=-.34
bowl(-5.12,.96,red)
for x,y,a in [(-5.57,1.14,-.38),(-4.74,1.25,.25),(-5.05,.51,1.25)]:
 o=ball(x,y,.91,.401,.56,.414,shell);o.rotation_euler.z=a
sprig(-5.16,-1.62,-.52);sprig(-5.49,-1.83,-.95)
sprig(5.36,2.66,1.15)
for i in range(105):
 a=u(0,6.28);r=u(1.7,3.55);size=u(.009,.058)
 ball(r*cos(a),r*.69*sin(a)-.23,.41,size,size,size*.46,cream)
render('board',True)
s.render.resolution_y=1560
# Recompose the props above and below the board on portrait screens.
for o in s.objects:
 if o.type!='MESH':continue
 x,y,z=o.location
 if x<-4 and y>0:
  o.location.x+=3.05;o.location.y+=3.15
 elif x<-4:
  o.location.x+=7.05;o.location.y+=6.12;o.rotation_euler.z+=.7
 elif x>4 and y>2.32:
  o.hide_render=True
 elif x>4 or o.data.materials[0]==red:
  o.location.x=y+.59;o.location.y=-4.25-(x-4.87);o.rotation_euler.z-=pi/2
render('portrait')
s.render.resolution_y=900
def roller(x,y,angle):
 o=lathe(x,y,.78,[(.001,-3.15),(.135,-3.15),(.175,-3.07),(.16,-2.62),(.1,-2.32),(.12,-2.2),(.37,-2.18),(.42,-2.1),(.42,2.1),(.37,2.18),(.12,2.2),(.1,2.32),(.16,2.62),(.175,3.07),(.135,3.15),(.001,3.15)],oak)
 o.rotation_euler=(pi/2,0,angle)
roller(5.17,-.37,-.35);render('roller')
s.render.resolution_y=1560
roller(0,-4.5,1.35);render('horizontal')
s.render.resolution_y=900
def irregular(a,r,h):return (.052*sin(7*a)+.083*cos(4*a)+.04*sin(19*a)+.022*cos(43*a))*min(1,r)
lathe(0,-.4,.42,[(2.28,0),(2.04,.08),(1.71,.31),(1.44,.58),(1.27,.62),(1.12,.55),(.96,.18),(0,.1)],flour,irregular)
ball(0,-.4,.72,1.077,1.077,.13,white)
for x,y in [(-.45,-.21),(.39,-.13),(.035,-.84)]:ball(x,y,.86,.368,.362,.246,yellow)
render('eggs')
ball(0,-.42,.94,1.56,1.36,.74,pasta);render('dough')
o=lathe(0,-.18,.41,[(0,0),(2.93,0),(2.97,.05),(2.93,.11),(0,.12)],pasta,irregular);o.scale.y=.8
render('sheet')
roller(0,-.55,pi/2);render('pin')
s.render.resolution_x=s.render.resolution_y=512
s.camera.data.ortho_scale=1.44
ball(0,-.23,.4,.32,.32,.28,filling);render('filling')
def anolino(x,y,z,r=1):
 o=lathe(x,y,z,[(0,0),(.49,0),(.52,.05),(.51,.095),(.36,.1),(.31,.14),(.26,.26),(.17,.32),(0,.35)],pasta,lambda a,r,h:.023*cos(24*a) if r>.45 else 0)
 o.scale=(r,r,r)
anolino(0,-.1,0);render('anolino')
s.render.resolution_x=1680;s.render.resolution_y=900;s.camera.data.ortho_scale=14
for pot in [True,False]:
 m=red if pot else cream
 lathe(0,-.55,0,[(0,0),(1.88,0),(2.23,.23),(2.48,1.35),(2.45,1.45),(2.31,1.45),(2.16,.52),(0,.32)],m)
 ring(0,-.55,1.44,2.4,.085,green)
 if pot:
  for x in [-2.58,2.58]:ring(x,-.55,1.18,.48,.14,red).scale.y=1.27
 else:ring(0,-.55,1.38,2.327,.03,red)
 ball(0,-.55,1.13,2.32,2.32,.081,broth)
 for i in range(60):
  a=u(0,6.28);r=u(.1,2.26);w=u(.018,.087)
  ball(r*cos(a),r*sin(a)-.55,1.205,w,w,.013,white)
 if not pot:
  for i in range(5):anolino(1.45*cos(i*1.257),1.45*sin(i*1.257)-.55,1.21,1.28)
  anolino(0,-.55,1.22,1.26)
  for i in range(40):ball(u(-1.45,1.45),u(-2,.9),1.5,.04,.067,.028,leaf).rotation_euler.z=u(0,6)
 render('pot' if pot else 'soup')
