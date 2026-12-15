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
def base():
 box(0,.08,0,2.1,.16,1.65,'edge')
 box(0,.18,0,2,.07,1.55,'light')
 box(0,.24,0,1.91,.07,1.47,'stone')
 for i in range(13):
  box(-.84+i*.14,.12,.832,.055,.055,.015,'gold')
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
def corte():
 box(-.47,.45,-.20,.69,.39,.69,'stone')
 box(-.47,.67,-.20,.76,.08,.75,'light')
 rod((-.47,.71,-.20),(-.47,.77,-.20),.22,'gold',20)
 for i in range(8):
  a=i*2*pi/8;x=-.47+.19*cos(a);z=-.20+.19*sin(a)
  rod((x,.76,z),(x,.91 if i%2==0 else .86,z),.026,'gold',8,.009)
 person(.37,.02)
def partenza():
 person(-.40,0)
 box(.42,.52,.06,.51,.49,.32,'wood')
 for x in (.24,.60): box(x,.52,.06,.046,.51,.34,'gold')
 rod((.30,.78,.06),(.54,.78,.06),.035,'wood')
 rod((.67,.33,-.33),(.60,1.46,-.33),.027,'wood')
 rod((.13,.37,-.29),(.47,.37,-.29),.105,'linen')
 rod((.29,.37,-.29),(.32,.37,-.29),.11,'red')
def stirone():
 box(0,.30,0,1.8,.07,1.23,'water')
 for x in [-.73,-.49,-.25,0,.25,.49,.73]:
  y=.39+.14*(1-abs(x)/.75)
  box(x,y,0,.23,.10,.65,'wood')
 for z in (-.35,.35):
  rod((-.78,.40,z),(0,.55,z),.045,'edge')
  rod((0,.55,z),(.78,.40,z),.045,'edge')
  for x in (-.7,0,.7):
   y=.43+.14*(1-abs(x)/.75)
   rod((x,y,z),(x,y+.29,z),.025,'wood')
  rod((-.7,.76,z),(0,.90,z),.022,'wood')
  rod((0,.90,z),(.7,.76,z),.022,'wood')
 for x in (-.73,.73):
  for z in (-.55,.55): oval(x,.35,z,.12,.07,.10,'stone')
def memoria():
 box(0,.39,0,1.23,.23,.90,'edge')
 box(0,.56,0,1.10,.14,.80,'light')
 box(0,.97,0,.68,.72,.44,'stone')
 box(0,1.35,0,.83,.11,.57,'light')
 box(0,1.44,0,.57,.10,.40,'stone')
 box(0,1.04,.23,.46,.40,.03,'edge')
 rod((0,.91,.26),(0,1.20,.26),.025,'gold')
 rod((-.12,1.10,.26),(.12,1.10,.26),.025,'gold')
 for x in (-.73,.73):
  rod((x,.29,0),(x,.48,0),.09,'gold',12,.06)
  rod((x,.48,0),(x,.58,0),.035,'red',8,.005)
def rilievi():
 box(0,.36,0,1.48,.18,.80,'edge')
 box(0,.92,-.10,1.33,1.02,.37,'stone')
 box(0,1.46,-.10,1.53,.14,.50,'light')
 for x in (-.57,.57):
  rod((x,.46,.13),(x,1.37,.13),.07,'light')
  box(x,1.33,.13,.20,.14,.20,'light')
 # Low relief figure in a round frame.
 rod((0,1.19,.10),(0,1.19,.16),.15,'gold',20)
 oval(0,1.18,.19,.085,.11,.045,'light')
 rod((0,.65,.16),(0,1.07,.16),.18,'light',12,.10)
 for y in (.55,.60):
  box(0,y,.16,.75,.025,.04,'edge')
def finish(name,fn,pedestal=True):
 global verts,faces,pigments
 verts=[];faces=[];pigments=[]
 if pedestal: base()
 fn()
 if not pedestal: verts=[(x,y,z-.26) for x,y,z in verts]
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces);mesh.update()
 attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
 for poly,col in zip(mesh.polygons,pigments):
  for i in poly.loop_indices: attr.data[i].color=col
 obj=bpy.data.objects.new('journey_'+name,mesh);bpy.context.collection.objects.link(obj)
 obj.data.materials.append(paint)
for name,fn in [('corte',corte),('partenza',partenza),('stirone',stirone),('memoria',memoria),('rilievi',rilievi)]:
 finish(name,fn)
finish('guida',lambda:person(0,0),False)
os.makedirs('art',exist_ok=True);os.makedirs('public/models',exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/donnino-journey.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/models/donnino-journey.glb'),export_format='GLB',export_yup=True)
