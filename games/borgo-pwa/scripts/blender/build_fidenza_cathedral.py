"""Build an interpretive, low-poly study of Fidenza Cathedral and its crypt.
Run from the project root with blender -b -t 2 -P scripts/blender/build_fidenza_cathedral.py.
Game coordinates are X, height, Z. The models are independent GLB roots.
"""
import bpy, math, os
from math import sin, cos, pi
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
palette={'stone':(190,172,140),'light':(218,201,169),'brick':(145,104,75),
 'mortar':(150,133,109),'floor':(171,157,133),'dark':(83,71,55),
 'wood':(111,75,43),'gold':(178,140,68),'glass':(107,134,139),
 'red':(139,72,48),'silver':(177,181,173)}
def linear(v):
 v=v/255
 return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
colors={k:tuple(linear(v) for v in c)+(1,) for k,c in palette.items()}
paint=bpy.data.materials.new('Pietra e pigmenti della Cattedrale')
paint.use_nodes=True
bs=paint.node_tree.nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.85
vc=paint.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Color'
paint.node_tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
verts=[];faces=[];pig=[]
def xyz(p):return (p[0],-p[2],p[1])
def emit(v,f,c):
 n=len(verts);verts.extend(xyz(p) for p in v)
 faces.extend(tuple(n+i for i in face) for face in f);pig.extend([c]*len(f))
def box(x,y,z,w,h,d,c):
 a,b,e=w/2,h/2,d/2
 v=[(x+u*a,y+t*b,z+s*e) for u,t,s in
    [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 emit(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
def rod(a,b,r,c,n=8,r2=None):
 a,b=Vector(a),Vector(b);axis=(b-a).normalized()
 u=axis.cross(Vector((0,1,0)))
 if u.length<.01:u=axis.cross(Vector((1,0,0)))
 u.normalize();v=axis.cross(u).normalized();r2=r if r2 is None else r2
 pts=[tuple(p+rr*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))) for p,rr in ((a,r),(b,r2)) for i in range(n)]
 emit(pts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+
      [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],c)
def curve(points,r,c):
 for a,b in zip(points,points[1:]):rod(a,b,r,c,6)
def pointed(a,b,height,r,c):
 # Horizontal endpoints at the spring line, quadratic half arches.
 a,b=Vector(a),Vector(b);mid=(a+b)/2
 pts=[]
 for i in range(17):
  t=i/8 if i<=8 else (16-i)/8
  start=a if i<=8 else b
  p=(1-t)**2*start+2*(1-t)*t*(start*.35+mid*.65)+t*t*(mid+Vector((0,height,0)))
  pts.append(tuple(p))
 curve(pts,r,c)
def round_arch(x,y,z,r,axis,c):
 pts=[]
 for i in range(17):
  a=pi*i/16
  pts.append((x+(r*cos(a) if axis=='x' else 0),y+r*sin(a),z+(r*cos(a) if axis=='z' else 0)))
 curve(pts,.075,c)
def column(x,z,height,r):
 box(x,.18,z,r*3.1,.36,r*3.1,'mortar')
 box(x,.39,z,r*2.7,.12,r*2.7,'light')
 rod((x,.45,z),(x,height-.55,z),r,'stone',12,r*.88)
 rod((x,height-.6,z),(x,height-.35,z),r*1.02,'light',12,r*1.38)
 box(x,height-.22,z,r*3.0,.38,r*3.0,'light')
 # Alternating leaf-like facets on the capital.
 for j in range(8):
  a=2*pi*j/8
  rod((x+r*.86*cos(a),height-.57,z+r*.86*sin(a)),
      (x+r*1.32*cos(a),height-.19,z+r*1.32*sin(a)),r*.14,'stone',5,r*.08)
def vault(x0,x1,z0,z1,spring,rise,c):
 # A shallow pointed web between the ribs.
 v=[]
 for z in (z0,z1):
  for i in range(13):
   t=i/12;x=x0+(x1-x0)*t
   y=spring+rise*(1-abs(2*t-1)**1.55)
   v.append((x,y,z))
 emit(v,[(i,i+1,i+14,i+13) for i in range(12)],c)
def tiles(w,d):
 box(0,.035,0,w,.07,d,'floor')
 for ix in range(int(w/1.1)):
  for iz in range(int(d/1.4)):
   x=-w/2+.55+ix*1.1;z=-d/2+.7+iz*1.4
   box(x,.083,z,1.08,.025,1.38,'floor' if (ix+iz*3)%5 else 'mortar')
def finish(name,offset):
 global verts,faces,pig
 root=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(root)
 root.location=(offset,0,0)
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 obj=bpy.data.objects.new(name+'_mesh',mesh);bpy.context.collection.objects.link(obj);obj.parent=root
 mesh.materials.append(paint)
 col=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
 for p,c in zip(mesh.polygons,pig):
  for i in p.loop_indices:col.data[i].color=colors[c]
 mesh.color_attributes.active_color=col
 verts=[];faces=[];pig=[]

# Three naves, alternating bundled piers, quadrifore and a raised presbytery.
tiles(22.8,56)
for side in (-1,1):
 x=side*4.25
 for i,z in enumerate((-20,-12,-4,4,12,20)):
  r=.63 if i%2==0 else .42
  column(x,z,13.2,r)
  if i%2==0:
   for dz in (-.58,.58):
    rod((x,.43,z+dz),(x,12.7,z+dz),.20,'light',9)
 for z in (-16,-8,0,8,16):
  pointed((x,13.15,z-4),(x,13.15,z+4),5.4,.15,'light')
  # Fill the spandrel above the pointed opening.
  for k in range(16):
   za=z-4+k*.5;zb=za+.5
   ya=13.15+5.4*(1-abs((za-z)/4)**1.55)
   yb=13.15+5.4*(1-abs((zb-z)/4)**1.55)
   emit([(x,ya,za),(x,yb,zb),(x,20.2,zb),(x,20.2,za)],[(0,1,2,3)],'stone')

  # Stone gallery above the main arcade, with recessed paired lights.
  box(x,19.1,z,.44,2.1,8,'stone')
  for j in range(4):
   zz=z-3+j*2
   box(x-side*.24,19.1,zz,.07,1.38,1.35,'dark')
   rod((x-side*.29,18.42,zz-.77),(x-side*.29,19.3,zz-.77),.095,'light',8)
   rod((x-side*.29,18.42,zz+.77),(x-side*.29,19.3,zz+.77),.095,'light',8)
   round_arch(x-side*.29,19.3,zz,.77,'z','light')
  box(x,20.15,z,.55,.3,8,'light')
 for z in (-24,-16,-8,0,8,16,24):
  column(side*10.9,z,7.1,.23)
  pointed((side*4.25,7.1,z),(side*10.9,7.1,z),3.7,.11,'light')
 for z in (-20,-12,-4,4,12,20):
  box(side*11.26,5.1,z,.10,3.8,1.25,'dark')
  box(side*11.18,5.1,z,.10,3.35,.93,'glass')
  vault(min(side*4.25,side*10.9),max(side*4.25,side*10.9),z-4,z+4,7.1,3.7,'stone')
for z in (-24,-16,-8,0,8,16,24):
 pointed((-4.25,18.6,z),(4.25,18.6,z),5.5,.16,'light')
 for x in (-4.25,4.25):
  rod((x,13.2,z),(x,18.6,z),.14,'stone')
for z in (-20,-12,-4,4,12,20):
 vault(-4.25,4.25,z-4,z+4,18.6,5.5,'stone')
 for s in (-1,1):
  curve([(-4.25+8.5*t,18.6+5.5*(1-abs(2*t-1)**1.55),
          z+s*(4-8*t)) for t in [i/16 for i in range(17)]],.095,'light')
# Fine ashlar joints and carved relief panels along the lateral walls.
for side in (-1,1):
 for y in (.55,1.15,1.75,2.35,2.95,3.55,4.15,4.75,5.35,5.95,6.55):
  box(side*11.30,y,0,.045,.025,55.2,'mortar')
 for z in (-20,-12,-4,4,12,20):
  box(side*11.23,1.9,z,.14,1.65,1.9,'light')
  box(side*11.13,1.9,z,.07,1.4,1.65,'stone')
  # Low relief figures are an interpretive guide panel.
  for dz in (-.48,0,.48):
   rod((side*11.06,2.28,z+dz),(side*10.99,2.28,z+dz),.13,'light',10)
   rod((side*11.04,1.52,z+dz),(side*11.04,2.12,z+dz),.14,'light',8,.085)
# Rose window and an inlaid cross at the sanctuary end.
rod((0,11,-27.32),(0,11,-27.22),2.1,'dark',40)
for i in range(32):
 a=2*pi*i/32;b=2*pi*(i+1)/32
 rod((2.12*cos(a),11+2.12*sin(a),-27.15),(2.12*cos(b),11+2.12*sin(b),-27.15),.13,'light',7)
for i in range(12):
 a=2*pi*i/12
 rod((.4*cos(a),11+.4*sin(a),-27.10),(1.96*cos(a),11+1.96*sin(a),-27.10),.075,'light',7)
box(0,5.7,-27.26,.24,2.1,.12,'gold')
box(0,6.0,-27.25,1.25,.23,.13,'gold')
# Wood benches leave the centre and the two crypt approaches open.
for side in (-1,1):
 for z in (-8,-4,0,4,8,12,16):
  box(side*2.35,.48,z,2.1,.13,.55,'wood')
  box(side*2.35,.77,z+.23,2.1,.48,.10,'wood')
  for dx in (-.8,.8):box(side*2.35+dx,.26,z,.11,.45,.45,'dark')
for i in range(4):
 box(0,.12+i*.16,-17-i*.43,8.0,.20,1.0,'light')
box(0,.40,-22,8,.75,7,'stone')
box(0,1.14,-23,3.4,.25,1.5,'light')
for x in (-1.25,1.25):box(x,.82,-23,.35,.55,1.1,'stone')
box(0,2.2,-27.5,8,4.4,.25,'stone')
for side in (-1,1):
 # Steps and stone surrounds at the crypt entrances.
 for i in range(5):box(side*8.1,.08,-13-i*.33,2.0,.08,.28,'mortar')
 for dx in (-1.05,1.05):box(side*8.1+dx,.35,-14,.18,.7,2.4,'light')
finish('CathedralNave',0)

# The present-day crypt, elongated with two rows of columns and three aisles.
tiles(11.5,24)
for x in (-2.25,2.25):
 for z in (-9,-4.5,0,4.5,9):column(x,z,2.65,.29)
 for z in (-6.75,-2.25,2.25,6.75):
  pointed((x,2.65,z-2.25),(x,2.65,z+2.25),.86,.095,'light')
for z in (-9,-4.5,0,4.5,9):
 pointed((-2.25,2.65,z),(2.25,2.65,z),.87,.10,'light')
 for x0,x1 in ((-5.6,-2.25),(-2.25,2.25),(2.25,5.6)):
  vault(x0,x1,max(-12,z-2.25),min(12,z+2.25),2.65,.88,'stone')
for side in (-1,1):
 for z in (-9,-6,-3,0,3,6,9):
  box(side*5.61,1.35,z,.12,1.3,1.0,'mortar')
  # Abstract relief rosettes on the lateral walls.
  for i in range(8):
   a=2*pi*i/8
   rod((side*5.52,1.35,z),(side*5.52,1.35+.37*sin(a),z+.37*cos(a)),.045,'light',5)
# Sandstone altar, silver urn housed below its slab.
for x in (-1.3,1.3):box(x,.72,-9,.45,1.4,1.1,'stone')
box(0,1.48,-9,3.65,.24,1.55,'light')
box(0,.25,-9,2.05,.14,.87,'silver')
box(0,.63,-9,1.8,.62,.73,'silver')
box(0,.96,-9,1.93,.12,.8,'silver')
for x in [i*.18 for i in range(-4,5)]:
 rod((x,.39,-8.625),(x,.87,-8.625),.025,'light',6)
for x in (-1.3,1.3):
 box(x,1.3,-8.42,.35,.08,.08,'gold')
for x in (-1.3,1.3):
 for sign in (-1,1):rod((x,1.0,-8.43),(x+sign*.16,1.28,-8.43),.045,'gold',6)
finish('CathedralCrypt',40)
os.makedirs('art',exist_ok=True);os.makedirs('public/models',exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/fidenza-cattedrale.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/models/fidenza-cattedrale.glb'),
 export_format='GLB',export_yup=True)
