"""blender -b -t 4 -P blender/fleet.py
Ships face Blender +Y (glTF -Z). Distances are arcade world units.
One vertex-coloured mesh per rigid assembly keeps the draw count low.
"""
import bpy, bmesh, math, random, sys
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi
out=Path(__file__).resolve().parents[1]/'models'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(304)
verts=[]; faces=[]; colors=[]
def add(v,f,col):
    start=len(verts)
    verts.extend(v)
    faces.extend(tuple(i+start for i in loop) for loop in f)
    colors.extend([tuple((n/255)**2.2 for n in bytes.fromhex(col))+(1,)]*len(v))
def loft(loops,c):
    n=len(loops[0])
    fs=[list(reversed(range(n))),list(range(n*(len(loops)-1),n*len(loops)))]
    for j in range(len(loops)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            fs.append([a,b,b+n,a+n])
    add(sum(loops,[]),fs,c)
def box(x,y,z,w,l,h,c,t=1,shift=0):
    loft([[(x+i*w*k/2,y+j*l*k/2+off,zz) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
          for k,zz,off in [(1,z-h/2,0),(t,z+h/2,shift)]],c)
def rod(a,b,r,c,r2=None,n=8):
    a=Vector(a);b=Vector(b);d=(b-a).normalized()
    u=d.orthogonal().normalized();v=d.cross(u)
    loft([[p+(u*cos(i*2*pi/n)+v*sin(i*2*pi/n))*radius for i in range(n)]
          for p,radius in [(a,r),(b,r if r2 is None else r2)]],c)
def tube(x,y,z,r,h,c,r2=None,n=12):
    rod((x,y,z),(x,y,z+h),r,c,r2,n)
def finish(name,origin=(0,0,0)):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([Vector(p)-Vector(origin) for p in verts],[],faces)
    mesh.update()
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh);bm.free()
    attribute=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for slot,col in zip(attribute.data,colors):slot.color=col
    obj=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(obj)
    obj.location=origin
    verts.clear();faces.clear();colors.clear()
    return obj
def export(name):
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_yup=True,
        export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_animations=False)
    for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)

steel='8aa4b6'; pale='c8d6dc';dark='213044';black='101f2a';deck='465969'
white='f5f4dd'; red='df3824';orange='ff952b';glass='14374b'
def ship(kind,trim):
    fast=kind in ('fast','lampo','raider')
    heavy=kind in ('heavy','titan','fortress')
    scout=kind in ('sniper','orion','rocket')
    w=1.28 if fast else 1.99 if heavy else 1.62
    stations=[(-6,.73),(-4.95,.96),(-2,1),(1,1),(3,.89),(4.9,.55),(6.36,.018)]
    def ring(z,k):
        return [(s*w*b*k,y*(.95+.05*k),z+max(0,y-3)*.094) for s,seq in [(1,stations),(-1,stations[::-1])] for y,b in seq]
    for z,a,end,b,c in [(-.82,.64,.19,.94,'ad3727'),(.19,.94,.33,.96,black),(.33,.96,1.14,1,'536d85' if kind=='flagship' else '465060'),(1.14,1,1.22,1,pale),(1.22,1,1.235,.99,deck)]:
        loft([ring(z,a),ring(end,b)],c)
    # rails and hull stripes
    for s in (-1,1):
        for (y,r),(yy,rr) in zip(stations,stations[1:]):
            a=Vector((s*w*r*.98,y,1.25+max(0,y-3)*.094))
            b=Vector((s*w*rr*.98,yy,1.25+max(0,yy-3)*.094))
            rod(a+Vector((0,0,.24)),b+Vector((0,0,.24)),.016,pale,n=5)
            for i in range(3):
                p=a.lerp(b,i/3)
                rod(p,p+Vector((0,0,.24)),.017,steel,n=5)
        for y in [-1.6,-1.23,1.83]:
            rod((s*w*.962,y-.35,.4),(s*w,y,1.14),.116,trim,n=6)
        for i in range(8):
            rod((s*w*.97,-1.86+i*.4,.92),(s*w,-1.86+i*.4,.92),.054,black)
        # rescue boats
        box(s*(w-.24),-.92,1.54,.35,1.37,.28,orange,.67)
        box(s*(w-.24),-.92,1.706,.29,.8,.104,white)
        for y in [-1.28,-.58]:
            box(s*(w-.24),y,1.56,.36,.078,.31,dark,.72)
    box(0,-.17,1.55,2*w-.84,5.3,.65,steel,.84)
    box(0,-.14,1.91,2*w-.98,4.84,.12,dark)
    box(0,1.06,2.38,1.88,2.24,.91,steel,.77,-.16)
    box(0,1.04,2.89,2.24,1.7,.18,pale)
    box(0,1,3.16,1.93,1.49,.38,glass,1.05)
    for x in [-.94,-.57,-.19,.19,.57,.94]:
        box(x,1.756,3.16,.053,.085,.38,pale)
    for s in [-1,1]:
        for y in [.29,.74,1.22,1.68]:box(s*.992,y,3.16,.09,.062,.38,pale)
        box(s*.81,.38,2.33,.16,.68,.43,dark)
        for j in range(4):box(s*.9,.16+j*.15,2.33,.04,.055,.4,steel)
        for j in range(5):box(s*(w-.556),-.74+j*.43,1.61,.12,.25,.19,black)
    box(0,.99,3.4,2.16,1.71,.15,pale)
    box(0,.99,3.5,1.89,1.55,.064,trim)
    # mast, rigging, aerials
    box(0,.73,4.18,.88,.95,1.4,steel,.37,-.14)
    box(0,.59,4.87,1.35,.67,.12,black)
    tube(0,.54,4.9,.125,1.18,dark,.067)
    for s in [-1,1]:
        rod((0,.55,4.12),(s*1.14,.55,4.57),.048,dark)
        rod((s*1.14,.55,4.55),(s*1.14,.55,5.31),.019,dark)
        rod((s*1.14,.55,4.56),(0,.55,4.56),.052,dark)
        rod((0,.55,5.82),(s*1.14,.55,4.56),.009,black,n=4)
        rod((s*.95,-2.14,1.95),(0,.55,5.44),.012,black,n=4)
        tube(s*.79,1.43,3.49,.108,.26,white)
    box(.04,.04,5.74,.067,.9,.42,trim)
    box(.05,-.38,5.74,.079,.13,.42,white)
    # funnels with caps and vents
    for y in ([-.79,-1.89] if heavy else [-1.06]):
        box(0,y,2.56,1.12,1.04,1.26,deck,.85,-.22)
        box(0,y-.205,3.11,1,.95,.25,trim)
        box(0,y-.24,3.32,1.05,.99,.22,black)
        for x in [-.23,.23]:tube(x,y-.24,3.42,.19,.084,dark)
    if fast:
        for x in [-.87,.87]:
            rod((x,-4.8,1.38),(x,-3.23,1.82),.25,dark)
            rod((x,-4.82,1.38),(x,-4.62,1.43),.27,trim)
    if scout:
        tube(0,-2.36,1.95,.16,2.31,steel)
        rod((0,-2.36,4.24),(0,-2.04,4.55),.15,pale,.82,14)
    # aft landing circle or missile bank
    if not heavy:
        for i in range(28):
            a=i*pi/14;b=(i+1)*pi/14
            rod((cos(a),-4.58+sin(a),1.25),(cos(b),-4.58+sin(b),1.25),.027,white,n=4)
        for x in [-.35,.35]:box(x,-4.58,1.255,.115,1.04,.02,white)
        box(0,-4.58,1.255,.69,.122,.02,white)
    if scout or heavy:
        for x in [-.93,.93]:
            for j in range(4):
                rod((x,-2.75+j*.35,2.1),(x*1.77,-2.75+j*.35,2.77),.154,trim)
    # Deck fittings and anchor winches
    for s in [-1,1]:
        tube(s*.29,5.04,1.43,.111,.17,dark)
        box(s*.25,-5.7,1.28,.34,.12,.09,trim)
    if kind in ('fortress','titan'):
        for side in (-1,1):
            for y in (-3.4,-1.7,0,1.7):
                box(side*1.65,y,1.14,.42,1.56,.63,trim,.72)
                tube(side*1.65,y,1.5,.18,.3,dark)
    if kind in ('rocket','raider','orion','fortress'):
        for x in (-.6,0,.6):
            rod((x,-5.43,1.5),(x,-3.82,2.4),.28,dark)
            rod((x,-3.82,2.4),(x,-3.48,2.59),.24,trim,.02)
    if kind=='lampo':
        for y in (-3.3,-4.1,-4.9):
            box(0,y,1.44,.95,.48,.35,trim,.7)
    finish('Hull')
    box(0,.54,5.27,1.58,.16,.34,dark)
    for j in range(10):box(-.68+.15*j,.63,5.27,.039,.037,.31,pale)
    finish('Radar',(0,.54,5.27))
    for j,y in enumerate([3.56,-4.48] if heavy else [3.56]):
        z=1.31 if y>0 else 1.24
        tube(0,y,z,.72,.21,dark)
        box(0,y,z+.51,1.4,1.44,.63,steel,.73,-.12)
        box(0,y-.13,z+.831,1.02,1.04,.043,pale)
        box(0,y+.34,z+.65,1.12,.115,.22,trim)
        turret=finish('Battery'+str(j),(0,y,z))
        for x in ([-.34,0,.34] if heavy else [0] if fast else [-.21,.21]):
            length=2.57 if scout else 1.97
            rod((x,y+.4,z+.54),(x,y+length,z+.71),.097,dark,.065)
            rod((x,y+length-.24,z+.686),(x,y+length,z+.71),.083,black)
        barrels=finish('Barrels'+str(j),(0,y,z))
        barrels.parent=turret
        barrels.location=(0,0,0)
    export(kind)

for kind,trim in [('flagship','179bfd'),('normal','f44429'),('fast','ff991a'),('heavy','b9202b'),('sniper','a878ff'),
                  ('lampo','10efbe'),('titan','ffb638'),('orion','79caff'),
                  ('rocket','e64123'),('raider','ff5726'),('fortress','e91037')]:
    if '--new-only' not in sys.argv or kind in ('lampo','titan','orion','rocket','raider','fortress'):
        ship(kind,trim)

def island(beacon):
    # Tiered basalt cliffs and wind-bent conifers
    tube(0,0,-1.6,9.9,2.16,'745f57',9,17)
    tube(0,0,.42,9.1,.62,'797047',8.52,17)
    for i in range(27):
        a=i*2*pi/27;r=rng.uniform(6.7,8.1)
        h=rng.uniform(1.3,3.3)
        tube(r*cos(a),r*sin(a),-.8,1.94,h,rng.choice(['586069','45525d','747679']),1.08,6)
    if beacon:
        tube(0,0,.9,2.9,.86,deck,2.31)
        for i in range(5):tube(0,0,1.72+i*1.13,1.6-.12*i,1.14,red if i%2 else white,1.48-.12*i)
        tube(0,0,7.36,1.47,.36,dark)
        tube(0,0,7.72,.87,1.32,'ffca4f')
        for i in range(8):tube(.89*cos(i*pi/4),.89*sin(i*pi/4),7.72,.05,1.32,black)
        tube(0,0,9,1.18,1.07,red,.09)
        box(2,0,2.29,2.8,2.3,2.55,white)
        box(2,0,3.82,3.1,2.74,.82,red,.67)
    else:
        for i in range(9):tube(rng.uniform(-3,3),rng.uniform(-3,3),.8,3.77,rng.uniform(3,8),deck,.72,6)
    for i in range(57):
        a=rng.random()*pi*2;r=rng.uniform(3.9,7.15)
        x,y=r*cos(a),r*sin(a);h=rng.uniform(1.34,4.38)
        tube(x,y,.91,.12,h*.58,'473531',n=5)
        for j,c in enumerate(['153f3d','216050','438064']):
            tube(x,y,1.1+h*(.12+j*.2),h*(.226-j*.031),h*.5,c,.03,7)
    finish('Beacon' if beacon else 'Reef')
    export('beacon' if beacon else 'reef')
if '--ships-only' not in sys.argv and '--new-only' not in sys.argv: island(True);island(False)
