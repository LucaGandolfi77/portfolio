"""Original, stylised narrative miniatures. Run from the project root with Blender -b -P."""
import bpy, math, os
from mathutils import Vector
from math import sin, cos, pi

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
palette={'stone':0xc3aa86,'edge':0x866b50,'light':0xe2cba3,'gold':0xd4a347,
 'red':0x893e38,'blue':0x47687d,'skin':0xc18a65,'hair':0x493126,
 'wood':0x755036,'dark':0x403b35,'water':0x568b8b,'linen':0xd7c5a2,'green':0x677b54}
def linear(v):
 v=v/255
 return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
colors={k:tuple(linear((v>>s)&255) for s in (16,8,0))+(1,) for k,v in palette.items()}
paint=bpy.data.materials.new('Pigmenti della memoria')
paint.use_nodes=True
bs=paint.node_tree.nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.78
vc=paint.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Color'
paint.node_tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
verts=[]; faces=[]; pigments=[]
def emit(v,f,c):
 off=len(verts)
 verts.extend((x,-z,y) for x,y,z in v)
 faces.extend(tuple(off+i for i in face) for face in f)
 pigments.extend([colors[c]]*len(f))
def box(x,y,z,w,h,d,c):
 a,b,e=w/2,h/2,d/2
 v=[(x+u*a,y+t*b,z+s*e) for u,t,s in
    [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 emit(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],c)
def rod(a,b,r,c,n=12,r2=None):
 a,b=Vector(a),Vector(b); axis=(b-a).normalized()
 u=axis.cross(Vector((0,1,0)))
 if u.length<.01: u=axis.cross(Vector((1,0,0)))
 u.normalize(); v=axis.cross(u).normalized();r2=r if r2 is None else r2
 pts=[tuple(p+rr*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))) for p,rr in ((a,r),(b,r2)) for i in range(n)]
 emit(pts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+
      [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],c)
def oval(x,y,z,rx,ry,rz,c):
 n=12;m=8
 pts=[(x+rx*sin(pi*j/m)*cos(2*pi*i/n),y+ry*cos(pi*j/m),
       z+rz*sin(pi*j/m)*sin(2*pi*i/n)) for j in range(m+1) for i in range(n)]
 emit(pts,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
           for j in range(m) for i in range(n)],c)
def person(x,z):
 # A clothed miniature with a layered mantle, face, hair and sandals.
 for side in (-1,1):
  xx=x+side*.085
  rod((xx,.31,z),(xx,.77,z),.065,'linen',10,.074)
  oval(xx,.31,z+.045,.074,.045,.14,'wood')
 rod((x,.65,z),(x,1.23,z),.24,'linen',16,.16)
 rod((x,.67,z-.035),(x,1.25,z-.035),.27,'red',16,.19)
 rod((x,1.05,z),(x,1.09,z),.205,'gold',16)
 for side in (-1,1):
  a=(x+side*.17,1.19,z); b=(x+side*.26,.96,z+.045)
  rod(a,b,.085,'red',10,.065)
  rod(b,(x+side*.23,.84,z+.10),.047,'skin')
  oval(x+side*.23,.83,z+.10,.05,.065,.05,'skin')
 rod((x,1.18,z),(x,1.33,z),.07,'skin')
 oval(x,1.46,z,.145,.19,.15,'skin')
 oval(x,1.56,z-.035,.155,.115,.15,'hair')
 for i in range(9):
  a=pi+i*pi/8
  oval(x+.13*cos(a),1.52,z+.11*sin(a),.045,.06,.045,'hair')
 oval(x,1.46,z+.15,.037,.045,.046,'skin')
 for side in (-1,1):
  oval(x+side*.056,1.49,z+.136,.022,.018,.012,'dark')
 rod((x-.04,1.39,z+.14),(x+.04,1.39,z+.14),.009,'red',8)
def exhibit():
 box(0,.08,0,5.8,.16,3.8,'edge')
 box(0,.18,0,5.6,.08,3.6,'light')
 box(0,.24,0,5.45,.06,3.45,'stone')
 box(0,.285,0,2.7,.035,3.36,'water')
 # Ripples on the Stirone.
 for x in (-1.20,-.85,.85,1.20):
  for z in (-1.4,-.9,.9,1.4):
   rod((x-.10,.31,z),(x+.10,.31,z),.012,'light',8)
 # The bridge is an artistic miniature, with voussoirs and timber parapets.
 for i in range(19):
  x=-2.05+i*4.1/18
  y=.48+.26*(1-(x/2.1)**2)
  box(x,y,0,.225,.15,1.05,'light' if i%3 else 'stone')
  for z in (-.52,.52):
   box(x,y+.08,z,.22,.11,.14,'stone')
 for z in (-.48,.48):
  for x in (-1.9,-1.25,-.6,0,.6,1.25,1.9):
   y=.56+.26*(1-(x/2.1)**2)
   rod((x,y,z),(x,y+.32,z),.035,'wood')
  for i in range(12):
   a=-1.9+i*3.8/12;b=-1.9+(i+1)*3.8/12
   rod((a,.88+.26*(1-(a/2.1)**2),z),(b,.88+.26*(1-(b/2.1)**2),z),.025,'wood')
 # Stone outline of the place of burial on the far bank.
 box(2.42,.39,0,.53,.23,.90,'edge')
 box(2.42,.56,0,.43,.12,.76,'light')
 rod((2.42,.62,0),(2.42,.97,0),.035,'gold')
 rod((2.29,.85,0),(2.55,.85,0),.03,'gold')
def apparition():
 person(0,0)
 # A halo conveys the miracle without depicting the martyrdom.
 for i in range(32):
  a=i*2*pi/32;b=(i+1)*2*pi/32
  rod((.21*cos(a),1.48+.21*sin(a),-.09),(.21*cos(b),1.48+.21*sin(b),-.09),.014,'gold',8)
def finish(name,fn,shift=0):
 global verts,faces,pigments
 verts=[];faces=[];pigments=[]
 fn()
 if shift: verts=[(x,y,z+shift) for x,y,z in verts]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
 for poly,col in zip(mesh.polygons,pigments):
  for i in poly.loop_indices: attr.data[i].color=col
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
 obj.data.materials.append(paint)
finish('miracle_bridge',exhibit)
finish('miracle_donnino',apparition,-.26)
os.makedirs('art',exist_ok=True);os.makedirs('public/models',exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/donnino-miracle.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/models/donnino-miracle.glb'),export_format='GLB',export_yup=True)
