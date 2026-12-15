"""Original articulated Borgo vehicles. Run from the project root with Blender 4.x."""
import bpy, math, os
from mathutils import Vector
from math import sin, cos, pi
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0

def xyz(p): return (p[0], -p[2], p[1])
colors = {
 'paint':(.65,.12,.06,1), 'rubber':(.025,.028,.03,1), 'metal':(.48,.53,.55,1),
 'dark':(.065,.085,.09,1), 'glass':(.14,.29,.34,1), 'seat':(.21,.105,.065,1),
 'light':(.95,.83,.5,1), 'brake':(.7,.025,.012,1), 'amber':(.95,.32,.025,1),
 'cream':(.8,.71,.52,1), 'green':(.12,.29,.18,1), 'blue':(.08,.2,.3,1)}
mats={}
for k,c in colors.items():
 m=bpy.data.materials.new(k); m.diffuse_color=c; m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=c
 bs.inputs['Roughness'].default_value=.28 if k in ['metal','glass'] else .62
 bs.inputs['Metallic'].default_value=.72 if k=='metal' else .05
 if k in ['light','brake','amber']:
  bs.inputs['Emission Color'].default_value=c
  bs.inputs['Emission Strength'].default_value=.25 if k=='light' else .04
 mats[k]=m
root=None; joints={}; batches={}; index=0
def joint(name,p=(0,0,0),parent=None):
 o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o)
 o.parent=parent or root
 prev=joints.get(o.parent.name,(None,(0,0,0)))[1]
 o.location=xyz(tuple(p[i]-prev[i] for i in range(3)))
 o.empty_display_size=.12; joints[o.name]=(o,p)
 return o.name
def emit(v,f,mat,j=None):
 j=j or root.name; key=(j,mat)
 if key not in batches: batches[key]=[[],[]]
 vs,fs=batches[key]; n=len(vs); pivot=joints[j][1]
 vs.extend(xyz(tuple(p[i]-pivot[i] for i in range(3))) for p in v)
 fs.extend(tuple(n+i for i in face) for face in f)
def box(c,s,m,j=None):
 x,y,z=c; a,b,d=[q/2 for q in s]
 v=[(x+u*a,y+v*b,z+w*d) for u,v,w in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 emit(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],m,j)
def rod(a,b,r,m,j=None,n=10):
 a,b=Vector(a),Vector(b); axis=(b-a).normalized()
 u=axis.cross(Vector((0,1,0)))
 if u.length<.01: u=axis.cross(Vector((1,0,0)))
 u.normalize(); v=axis.cross(u).normalized()
 verts=[tuple(p+r*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))) for p in [a,b] for i in range(n)]
 faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
 faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 emit(verts,faces,m,j)
def oval(c,s,m,j=None):
 v=[]; f=[]; n=16; rings=8
 for t in range(rings+1):
  a=pi*t/rings
  for i in range(n):
   b=2*pi*i/n; v.append((c[0]+s[0]*sin(a)*cos(b),c[1]+s[1]*cos(a),c[2]+s[2]*sin(a)*sin(b)))
 for t in range(rings):
  for i in range(n):
   a=t*n+i; b=t*n+(i+1)%n; f.append((a,b,b+n,a+n))
 emit(v,f,m,j)
def wheel(x,y,z,r,steer=False,spokes=False):
 global index
 index+=1; q=str(index); p=(x,y,z)
 sus=joint('suspension_'+q,p)
 st=joint('steer_'+q,p,bpy.data.objects[sus]) if steer else sus
 w=joint('wheel_'+q,p,bpy.data.objects[st])
 if spokes and r<.4:
  # Open rim and tyre, with a circular cross section around the axle.
  v=[]; f=[]; n=24; k=8
  for a in range(n):
   t=2*pi*a/n
   for b in range(k):
    u=2*pi*b/k; rr=r*.88+r*.12*cos(u)
    v.append((x+r*.12*sin(u),y+rr*cos(t),z+rr*sin(t)))
  for a in range(n):
   for b in range(k):
    f.append((a*k+b,((a+1)%n)*k+b,((a+1)%n)*k+(b+1)%k,a*k+(b+1)%k))
  emit(v,f,'rubber',w)
  rod((x-.06,y,z),(x+.06,y,z),r*.17,'metal',w,12)
 else:
  rod((x-.095,y,z),(x+.095,y,z),r,'rubber',w,24)
  rod((x-.101,y,z),(x+.101,y,z),r*.64,'metal',w,20)
  rod((x-.11,y,z),(x+.11,y,z),r*.24,'dark',w,12)
 if spokes:
  for a in range(8):
   t=2*pi*a/8
   for side in ([-.012,.012] if r<.4 else [-.105,.105]):
    rod((x+side,y,z),(x+side,y+r*.59*cos(t),z+r*.59*sin(t)),.012,'dark',w,6)
def lights(width,y,z):
 for side,lab in [(-1,'left'),(1,'right')]:
  box((side*width*.36,y,z),(.23,.18,.07),'light')
  box((side*width*.36,y,-z),(.22,.15,.07),'brake',joint('brake_'+lab))
  box((side*width*.48,y+.08,-z),(.13,.12,.08),'amber',joint('indicator_'+lab))
def bike_frame(kind):
 tandem=kind=='tandem'; scooter=kind in ['scooter60','moped80']
 length=1.1 if tandem else .78
 rad=.24 if kind=='scooter60' else .28 if scooter else .34
 wheel(0,rad,-length,rad,False,not scooter); wheel(0,rad,length,rad,True,not scooter)
 rear=(0,rad,-length); front=(0,rad,length); seat=(0,.88,-length*.42); head=(0,.99,length*.68); base=(0,.38,-.1)
 for a,b in [(rear,seat),(seat,base),(base,rear),(base,head),(head,seat),(head,front)]:
  rod(a,b,.038 if scooter else .025,'paint')
 rod(head,(0,1.15,length*.7),.026,'metal')
 rod((-.36,1.15,length*.7),(.36,1.15,length*.7),.025,'metal')
 for s in [-1,1]:
  rod((s*.25,1.15,length*.7),(s*.39,1.15,length*.7),.041,'rubber')
 box((0,.93,-length*.42),(.32,.11,.43),'seat')
 if tandem: box((0,.93,-length*.88),(.3,.11,.35),'seat')
 if scooter:
  oval((0,.58,-length*.5),(.23,.27,.39),'paint')
  box((0,.29,.08),(.44,.07,.63),'paint')
  oval((0,.65,length*.7),(.22,.37,.11),'paint')
  oval((0,1.08,length*.76),(.16,.14,.12),'light')
 else:
  crank=joint('crank',(0,.39,-.06))
  rod((-.19,.39,-.06),(.19,.39,-.06),.035,'metal',crank)
  for s in [-1,1]:
   rod((s*.18,.39,-.06),(s*.18,.39+s*.14,-.06),.02,'metal',crank)
   box((s*.22,.39+s*.14,-.06),(.12,.04,.16),'rubber',crank)
 box((0,.73,-length-.08),(.12,.09,.08),'brake',joint('brake_rear'))
def road(kind):
 dims={
 'motocarro':(1.25,2.8,1.65, .31), 'bus':(2.35,7.2,2.8,.47),
 'taxi':(1.8,3.8,1.55,.34), 'van':(1.95,4.4,2.25,.38),
 'garbage':(2.25,5.6,2.65,.48), 'tractor':(1.8,3.0,2.2,.58)}
 w,l,h,r=dims[kind]; front=l/2; rear=-l/2
 box((0,r+.12,0),(w*.87,.22,l*.94),'dark')
 if kind=='motocarro':
  for side in [-1,1]: wheel(side*w*.42,r,-l*.31,r,False,True)
  wheel(0,r,l*.34,r,True,True)
 else:
  for side in [-1,1]:
   for z in [-l*.31,l*.31]:
    wr=r*.64 if kind=='tractor' and z>0 else r
    wheel(side*w*.45,wr,z,wr,z>0,True)
 box((0,r+.28,0),(w,.45,l*.95),'paint')
 cabinZ=front-l*.27; cabinL=l*.45
 # A hollow cabin leaves room for the driver and opening doors.
 box((0,r+.52,cabinZ),(w*.92,.17,cabinL),'dark')
 box((0,h-.31,cabinZ+cabinL/2),(w*.84,.48,.035),'glass')
 box((0,(h+r+.5)/2,cabinZ-cabinL/2),(w*.94,h-r-.5,.07),'paint')
 for side in [-1,1]:
  box((side*w*.45,h-.32,cabinZ+cabinL/2),(.07,.6,.07),'paint')
  box((side*w*.23,r+.72,cabinZ-.12),(w*.34,.16,cabinL*.4),'seat')
  box((side*w*.23,r+.96,cabinZ-cabinL*.27),(w*.34,.5,.13),'seat')
 box((0,h+.025,cabinZ),(w*.98,.08,cabinL*1.03),'paint')
 for side,lab in [(-1,'left'),(1,'right')]:
  door=joint('door_'+lab,(side*w*.48,r+.48,cabinZ+cabinL*.4))
  box((side*w*.48,r+.77,cabinZ),(.045,.48,cabinL*.84),'paint',door)
  box((side*w*.505,h-.32,cabinZ),(.035,.41,cabinL*.69),'glass',door)
  box((side*w*.53,h-.62,cabinZ-.15),(.055,.055,.22),'metal',door)
  rod((side*w*.48,h-.38,front-.25),(side*(w*.5+.18),h-.37,front-.25),.025,'metal')
  box((side*(w*.5+.18),h-.36,front-.25),(.1,.18,.2),'dark')
  box((side*w*.32,r+.35,front*.98),(w*.22,.15,.09),'light')
  box((side*w*.34,r+.32,rear*.98),(.18,.16,.09),'brake',joint('brake_'+lab))
  ind=joint('indicator_'+lab)
  box((side*w*.47,r+.42,front*.94),(.13,.1,.09),'amber',ind)
  box((side*w*.47,r+.42,rear*.94),(.13,.1,.09),'amber',ind)
 if kind in ['bus','van','garbage']:
  end=cabinZ-cabinL/2
  length=end-rear
  if length>0:
   center=(end+rear)/2
   box((0,(h+r+.42)/2,center),(w*.98,h-r-.42,length),'paint')
   box((0,h+.025,center),(w,.08,length),'paint')
   if kind=='bus':
    for side in [-1,1]:
     for k in range(6):
      z=rear+length*(k+.5)/6
      box((side*w*.496,h-.43,z),(.035,.55,length/6*.86),'glass')
    box((0,r+.55,0),(w*1.01,.12,l*.92),'cream')
   if kind=='garbage':
    for z in [rear+.2,center,end-.15]:
     box((0,h*.72,z),(w*1.015,.09,.08),'metal')
 elif kind=='motocarro':
  z=(rear+cabinZ-cabinL/2)/2; ln=cabinZ-cabinL/2-rear
  box((0,r+.58,z),(w,.12,ln),'metal')
  for side in [-1,1]: box((side*w*.47,r+.82,z),(.08,.46,ln),'paint')
 elif kind=='taxi':
  box((0,h+.16,cabinZ),(.4,.2,.22),'light')
 elif kind=='tractor':
  rod((0,r+.5,front*.7),(0,h+.38,front*.7),.065,'dark')
  box((0,h+.38,front*.7),(.18,.09,.18),'metal')
def hull(sections,m):
 # Sections are (longitudinal position, half-width, lower edge, upper edge).
 v=[]; f=[]
 for z,w,lo,hi in sections:
  v.extend([(-w,lo,z),(w,lo,z),(w,hi,z),(-w,hi,z)])
 f.append((3,2,1,0))
 for i in range(len(sections)-1):
  a=i*4
  for k in range(4): f.append((a+k,a+(k+1)%4,a+(k+1)%4+4,a+k+4))
 a=(len(sections)-1)*4; f.append((a,a+1,a+2,a+3))
 emit(v,f,m)
def taxi():
 for x in [-.81,.81]:
  for z in [-1.17,1.18]: wheel(x,.34,z,.34,z>0,True)
 hull([(-1.9,.76,.35,.77),(-1.62,.9,.29,.88),(-.78,.9,.29,.93),
       (.7,.9,.29,.91),(1.72,.87,.32,.82),(1.9,.72,.37,.73)],'paint')
 box((0,.93,-.1),(1.42,.09,1.65),'dark')
 box((0,1.48,-.17),(1.42,.10,1.18),'paint')
 # Sloped windscreen and rear window, framed with brightwork.
 for za,zb in [(.72,.39),(-.98,-.73)]:
  emit([(-.72,.96,za),(.72,.96,za),(.65,1.45,zb),(-.65,1.45,zb)],[(0,1,2,3)],'glass')
  for side in [-1,1]:
   rod((side*.72,.94,za),(side*.65,1.48,zb),.038,'paint')
  rod((-.72,.96,za),(.72,.96,za),.022,'metal')
 for side,lab in [(-1,'left'),(1,'right')]:
  door=joint('door_'+lab,(side*.79,.94,.65))
  box((side*.84,.99,-.04),(.07,.22,1.37),'paint',door)
  emit([(side*.76,1.1,.61),(side*.76,1.1,-.82),
        (side*.65,1.44,-.7),(side*.65,1.44,.37)],[(0,1,2,3)],'glass',door)
  rod((side*.76,1.1,-.24),(side*.65,1.46,-.24),.029,'dark',door)
  box((side*.89,1.07,-.43),(.05,.045,.19),'metal',door)
  rod((side*.78,1.06,.62),(side*.99,1.1,.6),.024,'metal')
  oval((side*1.01,1.12,.6),(.07,.09,.13),'metal')
  box((side*.9,.77,0),(.025,.035,3.2),'metal')
  box((side*.59,.7,1.88),(.34,.17,.07),'light')
  box((side*.6,.65,-1.89),(.27,.15,.07),'brake',joint('brake_'+lab))
  box((side*.82,.69,-1.87),(.12,.12,.07),'amber',joint('indicator_'+lab))
 box((0,1.58,-.12),(.42,.16,.23),'cream')
def tractor():
 for side in [-1,1]:
  wheel(side*.77,.58,-.9,.58,False,True)
  wheel(side*.67,.37,1.0,.37,True,True)
 box((0,.57,0),(1.05,.2,2.7),'dark')
 hull([(-.15,.42,.67,1.29),(1.2,.43,.67,1.32),(1.43,.34,.72,1.18)],'paint')
 box((0,1.0,1.44),(.56,.36,.04),'dark')
 for k in range(5): box(((k-2)*.095,1.0,1.47),(.026,.29,.025),'metal')
 box((0,.85,-.75),(.9,.12,.85),'paint')
 box((0,1.1,-.75),(.45,.13,.43),'seat')
 box((0,1.31,-.94),(.46,.36,.1),'seat')
 rod((0,.9,-.15),(0,1.4,.02),.043,'dark')
 rod((-.22,1.4,.02),(.22,1.4,.02),.035,'dark')
 for side in [-1,1]:
  box((side*.75,1.19,-.9),(.5,.12,1.12),'paint')
  rod((side*.51,.8,-1.16),(side*.51,2.12,-1.16),.055,'dark')
  box((side*.25,1.2,1.42),(.18,.15,.08),'light')
  box((side*.75,1.1,-1.44),(.13,.12,.07),'brake',joint('brake_'+('left' if side<0 else 'right')))
 rod((-.51,2.12,-1.16),(.51,2.12,-1.16),.055,'dark')
 rod((.3,1.2,.75),(.3,1.95,.75),.057,'dark')

def trim_bike(kind):
 tandem=kind=='tandem'; scooter=kind in ['scooter60','moped80']
 length=1.1 if tandem else .78
 rad=.24 if kind=='scooter60' else .28 if scooter else .34
 # Curved mudguards, chain guards and characteristic frame fittings.
 for z in [-length,length]:
  for i in range(10):
   a=-1.05+i*.21; b=a+.21
   rod((0,rad+(rad+.045)*cos(a),z+(rad+.045)*sin(a)),
       (0,rad+(rad+.045)*cos(b),z+(rad+.045)*sin(b)),
       .045 if scooter else .017,'paint' if scooter else 'metal',n=8)
 if scooter:
  for side in [-1,1]:
   rod((side*.17,.49,-length*.65),(side*.2,.68,-length*.25),.025,'metal')
   rod((side*.27,1.15,length*.7),(side*.36,1.36,length*.67),.017,'metal')
   oval((side*.36,1.36,length*.67),(.105,.066,.032),'metal')
  if kind=='scooter60':
   oval((0,.63,length*.72),(.26,.39,.12),'paint')
   rod((-.22,.32,.2),(.22,.32,.2),.024,'metal')
  else:
   box((0,.65,-.18),(.25,.25,.37),'dark')
   rod((.19,.4,-.7),(.19,.4,-.18),.055,'metal')
 else:
  rod((0,.39,-.06),(0,.39,-length),.015,'dark')
  rod((-.12,.39,-.06),(.12,.39,-.06),.08,'metal')
  if tandem:
   rod((0,.4,-.75),(0,.9,-.85),.025,'paint')
   rod((0,.9,-.85),(0,1.08,-.62),.023,'metal')
   rod((-.26,1.08,-.62),(.26,1.08,-.62),.024,'rubber')

def trim_road(kind,w,l,h,r):
 front=l/2; rear=-l/2
 # Grilles, front bumpers and registration plates.
 box((0,r+.12,front*.98),(w*.95,.12,.13),'metal')
 box((0,r+.12,rear*.98),(w*.93,.12,.13),'dark')
 box((0,r+.32,front),(w*.34,.19,.035),'dark')
 for k in range(4):
  box((0,r+.25+k*.045,front+.02),(w*.31,.012,.02),'metal')
 box((0,r+.13,rear-.07),(.32,.11,.025),'cream')
 if kind=='bus':
  box((0,h-.08,front+.018),(w*.63,.16,.04),'dark')
  for k in range(7):
   box(((k-3)*w*.065,h-.08,front+.043),(.06,.065,.016),'light')
  box((0,h+.1,-.4),(w*.6,.17,1.3),'cream')
  for side in [-1,1]:
   for k in range(5):
    box((side*w*.505,r+.6,-l*.38+k*l*.13),(.035,.035,.16),'metal')
 if kind=='garbage':
  for x in [-w*.32,w*.32]:
   rod((x,r+.25,rear-.14),(x,h*.75,rear-.14),.07,'metal')
  box((0,r+.55,rear-.2),(w*.85,.18,.27),'dark')
  box((0,h+.12,front*.55),(.24,.2,.24),'amber')
 if kind=='tractor':
  for x in [-w*.36,w*.36]:
   rod((x,h-.2,-l*.24),(x,h+.35,-l*.24),.055,'dark')
   box((x,r*2+.09,-l*.31),(.43,.11,r*1.7),'paint')
  rod((-w*.36,h+.35,-l*.24),(w*.36,h+.35,-l*.24),.06,'dark')
 if kind=='taxi':
  box((0,h+.17,front*.45),(.36,.15,.18),'cream')
 if kind=='motocarro':
  for z in [rear+.2,rear+.55]:
   box((0,r+.65,z),(w*.8,.045,.045),'dark')

def dashboard(kind):
 eye={'motocarro':(0,1.65,.45),'bus':(-.68,2.25,2.7),'taxi':(-.42,1.35,.3),
      'van':(-.42,1.7,.85),'garbage':(-.5,2.05,1.8),'tractor':(0,2.05,.2)}
 x,y,z=eye[kind]
 box((x,y-.35,z+.31),(.68,.13,.28),'dark')
 for k in [-1,0,1]:
  rod((x+k*.15,y-.26,z+.2),(x+k*.15,y-.24,z+.2),.052,'cream',n=12)
 wheel=joint('cockpit_wheel',(x,y-.27,z+.08))
 for i in range(20):
  a=2*pi*i/20; b=2*pi*(i+1)/20
  rod((x+.17*cos(a),y-.27+.15*sin(a),z+.08),
      (x+.17*cos(b),y-.27+.15*sin(b),z+.08),.018,'rubber',wheel,n=6)
 for i in range(3):
  a=2*pi*i/3
  rod((x,y-.27,z+.08),(x+.15*cos(a),y-.27+.14*sin(a),z+.08),.017,'metal',wheel)

def board(kind):
 if kind=='skateboard':
  box((0,.18,0),(.25,.06,.8),'paint')
  box((0,.216,0),(.23,.012,.72),'rubber')
  for z in [-.26,.26]:
   for x in [-.15,.15]: wheel(x,.07,z,.065)
 else:
  wheel(0,.13,-.45,.13); wheel(0,.13,.45,.13,True)
  box((0,.18,0),(.19,.055,.75),'paint')
  rod((0,.13,.45),(0,1.08,.32),.036,'metal')
  rod((-.32,1.08,.32),(.32,1.08,.32),.036,'rubber')
def finish():
 for (j,m),(v,f) in batches.items():
  mesh=bpy.data.meshes.new(m); mesh.from_pydata(v,[],f); mesh.update()
  obj=bpy.data.objects.new(m+'_'+j,mesh); bpy.context.collection.objects.link(obj)
  obj.parent=joints[j][0]; obj.data.materials.append(mats[m])
  bevel=obj.modifiers.new('Soft manufactured edges','BEVEL'); bevel.width=.018; bevel.segments=2
  bevel.limit_method='ANGLE'
  norm=obj.modifiers.new('Corner normals','WEIGHTED_NORMAL'); norm.keep_sharp=True
ids=['scooter60','moped80','motocarro','bus','taxi','van','garbage','tractor','roadbike','tandem','skateboard','kick']
for i,kind in enumerate(ids):
 root=bpy.data.objects.new('Transport_'+kind,None); bpy.context.collection.objects.link(root)
 root.location=xyz(((i%4)*9,0,(i//4)*10))
 joints={root.name:(root,(0,0,0))}; batches={}; index=0
 if kind in ['scooter60','moped80','roadbike','tandem']:
  bike_frame(kind); trim_bike(kind)
 elif kind in ['skateboard','kick']: board(kind)
 else:
  if kind=='taxi': taxi()
  elif kind=='tractor': tractor()
  else: road(kind)
  w,l,h,r={'motocarro':(1.25,2.8,1.65,.31),'bus':(2.35,7.2,2.8,.47),
   'taxi':(1.8,3.8,1.55,.34),'van':(1.95,4.4,2.25,.38),
   'garbage':(2.25,5.6,2.65,.48),'tractor':(1.8,3.0,2.2,.58)}[kind]
  if kind not in ['taxi','tractor']: trim_road(kind,w,l,h,r)
  dashboard(kind)
 finish()
 # Give the editable Blender collection its own coordinated paint palette.
 hexes={'scooter60':0xc65136,'moped80':0x457a88,'motocarro':0x718054,
        'bus':0x718054,'taxi':0xe3d7bd,'van':0xe3bd64,'garbage':0x718054,
        'tractor':0xc65136,'roadbike':0x457a88,'tandem':0xe3bd64,
        'skateboard':0x554967,'kick':0xc65136}
 c=hexes[kind]
 def linear(v):
  v=v/255
  return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 rgba=tuple(linear((c>>shift)&255) for shift in [16,8,0])+(1,)
 paint=mats['paint'].copy();paint.name='paint_'+kind;paint.diffuse_color=rgba
 paint.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=rgba
 for obj in root.children_recursive:
  if obj.type=='MESH' and obj.data.materials and obj.data.materials[0]==mats['paint']:
   obj.data.materials[0]=paint
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/transport-collection.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/models/transport-collection.glb'),
 export_format='GLB',export_yup=True,export_apply=True)
