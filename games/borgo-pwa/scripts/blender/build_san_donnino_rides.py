"""Build the articulated San Donnino fairground in Blender 5.x.
Run with blender -b -t 4 -P scripts/blender/build_san_donnino_rides.py
Coordinates are game metres (x, height, z). Each ride faces +z.
"""
import bpy
from math import sin, cos, pi, tau, radians
from mathutils import Vector, Euler
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0

RED=0xb84237; CREAM=0xf5dfaa; GOLD=0xd9a349; BLUE=0x326b99
TEAL=0x347a72; PINK=0xd16b83; PURPLE=0x635491; IRON=0x344653
STEEL=0x899ca1; DARK=0x26323b; WOOD=0x87523b; WHITE=0xf5ead2
PALETTE=[RED,GOLD,TEAL,BLUE,PINK,PURPLE]

def enamel(name,lit=False):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    nodes=mat.node_tree.nodes;shader=nodes.get('Principled BSDF')
    color=nodes.new('ShaderNodeVertexColor');color.layer_name='Tint'
    mat.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.48
    shader.inputs['Metallic'].default_value=.18
    if lit:
        shader.inputs['Emission Color'].default_value=(1,.55,.18,1)
        shader.inputs['Emission Strength'].default_value=.8
    return mat

def xyz(p):return (p[0],-p[2],p[1])
def linear(v):
    s=v/255
    return s/12.92 if s<=.04045 else ((s+.055)/1.055)**2.4
def rgba(c):return tuple(linear((c>>k)&255) for k in (16,8,0))+(1,)
ENAMEL=enamel('Smalto colorato');LAMPS=enamel('Lampadine ambra',True)
def empty(name,pos=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,None); scene.collection.objects.link(o)
    o.empty_display_size=.18; o.parent=parent; o.location=xyz(pos)
    return o

class Batch:
    def __init__(self):self.v=[];self.f=[];self.c=[];self.s=[]
    def shape(self,verts,faces,color,smooth=False):
        n=len(self.v);self.v.extend(xyz(p) for p in verts)
        self.f.extend(tuple(n+i for i in f) for f in faces)
        self.c.extend([rgba(color)]*len(verts));self.s.extend([smooth]*len(faces))
    def box(self,p,size,c,yaw=0):
        x,y,z=p; w,h,d=size
        pts=[]
        for yy in (-h/2,h/2):
            for xx,zz in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)):
                pts.append((x+xx*cos(yaw)+zz*sin(yaw),y+yy,z-xx*sin(yaw)+zz*cos(yaw)))
        faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        self.shape(pts,[tuple(reversed(f)) for f in faces],c)
    def rod(self,a,b,r,c,n=8,r2=None):
        a=Vector(a);b=Vector(b); axis=(b-a).normalized()
        u=axis.orthogonal().normalized();v=axis.cross(u).normalized()
        pts=[p+rr*(cos(tau*i/n)*u+sin(tau*i/n)*v) for p,rr in ((a,r),(b,r if r2 is None else r2)) for i in range(n)]
        faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        faces.extend([tuple(reversed(range(n))),tuple(range(n,2*n))]);self.shape(pts,faces,c,True)
    def line(self,pts,r,c,n=6):
        for a,b in zip(pts,pts[1:]):self.rod(a,b,r,c,n)
    def ring(self,p,r,t,c,plane='xy',n=48):
        x,y,z=p
        def at(a):
            if plane=='xy':return (x+r*cos(a),y+r*sin(a),z)
            if plane=='xz':return (x+r*cos(a),y,z+r*sin(a))
            return (x,y+r*cos(a),z+r*sin(a))
        self.line([at(tau*i/n) for i in range(n+1)],t,c,6)
    def ball(self,p,s,c,n=10,m=6):
        x,y,z=p; a,b,d=s
        pts=[(x+a*sin(pi*j/m)*cos(tau*i/n),y+b*cos(pi*j/m),z+d*sin(pi*j/m)*sin(tau*i/n)) for j in range(m+1) for i in range(n)]
        faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(m) for i in range(n)]
        self.shape(pts,faces,c,True)
    def cone(self,x,y,z,r,h,c,n=16,top=0):
        self.rod((x,y,z),(x,y+h,z),r,c,n,top)
    def finish(self,name,parent):
        if not self.v:return
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.v,[],self.f)
        mesh.polygons.foreach_set('use_smooth',self.s)
        attr=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
        attr.data.foreach_set('color',[v for row in self.c for v in row]);mesh.color_attributes.active_color=attr
        mesh.materials.append(LAMPS if name.endswith('_Glow') else ENAMEL)
        mesh.update();o=bpy.data.objects.new(name,mesh);scene.collection.objects.link(o);o.parent=parent
        return o

class Part:
    def __init__(self,name,parent=None,pos=(0,0,0)):
        self.root=empty(name,pos,parent);self.body=Batch();self.lamps=Batch();self.name=name
    def finish(self):
        self.body.finish(self.name+'_Enamel',self.root)
        self.lamps.finish(self.name+'_Glow',self.root)
        return self.root

def deck(m,w,d):
    m.box((0,.15,0),(w,.3,d),IRON)
    m.box((0,.34,0),(w-.15,.12,d-.15),WOOD)
    for x in [-w/2+.18,w/2-.18]:
        for z in [-d/2+.18,d/2-.18]:m.box((x,.4,z),(.25,.15,.25),STEEL)

def trim_lamps(part,pts):
    for p in pts:part.lamps.ball(p,(.09,.09,.09),CREAM,8,4)

def fence(m,points,height=1.05):
    for x,z in points:m.rod((x,.38,z),(x,height+.38,z),.045,GOLD)
    for y in (.78,height+.38):m.line([(x,y,z) for x,z in points],.035,IRON)

# Ferris wheel, fixed A frames, rotating wheel and ten upright cabins.
p=Part('RideFerris');m=p.body;deck(m,17,7)
for z in (-2.35,2.35):
    for x in (-5.5,5.5):
        m.rod((x,.42,z),(0,8.35,z*.52),.19,RED,10)
        m.rod((x,.45,z),(x*.4,4.7,z*.75),.075,CREAM)
    m.rod((-3.1,3.8,z*.85),(3.1,3.8,z*.85),.11,GOLD)
    m.rod((0,8.2,z-.18),(0,8.2,z+.18),.48,GOLD,16)
m.rod((0,8.2,-2.6),(0,8.2,2.6),.21,STEEL,12)
for x in (-7.8,7.8):fence(m,[(x,-2.8),(x,-1.4),(x,0),(x,1.4),(x,2.8)])
p.finish()
r=Part('FerrisRotor',p.root,(0,8.2,0));m=r.body
for z in (-.68,.68):
    for rad in (5.8,6.12):m.ring((0,0,z),rad,.095,CREAM,'xy',60)
    for i in range(10):
        a=tau*i/10;x=6*cos(a);y=6*sin(a)
        m.rod((0,0,z),(x,y,z),.065,BLUE,8)
        b=a+tau/10;m.rod((x,y,z),(6*cos(b),6*sin(b),-z),.04,GOLD,6)
    trim_lamps(r,[(6.2*cos(tau*i/50),6.2*sin(tau*i/50),z) for i in range(50)])
m.rod((0,0,-.95),(0,0,.95),.39,RED,16);r.finish()
for i in range(10):
    a=tau*i/10
    c=Part('FerrisCabin%02d'%i,r.root,(6*cos(a),6*sin(a),0));m=c.body
    m.rod((0,0,-.74),(0,0,.74),.085,GOLD)
    for z in (-.68,.68):
        m.rod((0,0,z),(0,-.65,z),.045,IRON)
        m.rod((-.62,-.69,z),(-.62,-1.52,z),.045,CREAM)
        m.rod((.62,-.69,z),(.62,-1.52,z),.045,CREAM)
    m.box((0,-1.52,0),(1.38,.2,1.45),PALETTE[i%6])
    m.box((0,-1.28,0),(1.25,.12,1.28),WOOD)
    m.box((0,-1.08,-.67),(1.3,.57,.10),PALETTE[i%6])
    m.box((0,-.64,0),(1.55,.15,1.55),CREAM)
    trim_lamps(c,[(x,-.55,.7) for x in (-.5,0,.5)])
    c.finish()

# Giant slide with a broad curved chute, side rails and a stair tower.
p=Part('RideSlide');m=p.body;deck(m,13,4)
for x in (-5.4,-3.3):
    for z in (-1.35,1.35):m.rod((x,.4,z),(x,5.9,z),.115,BLUE)
m.box((-4.4,5.82,0),(2.8,.22,3.1),GOLD)
for i in range(12):
    x=-6.1+i*.15;y=.55+i*.44
    m.box((x,y,1.65),(.75,.11,1.15),STEEL)
for z in (1.1,2.2):
    m.rod((-6.35,1.35,z),(-4.3,6.6,z),.055,RED)
# Sloped ribbon with gently undulating profile, plus raised sides.
pts=[]
for i in range(33):
    t=i/32;x=-3.4+9.4*t;y=.65+5.25*(1-t)**1.55+.24*sin(t*pi*3)*(1-t)
    pts.extend([(x,y,-1.25),(x,y,1.25)])
    if i:
        old=pts[-4:-2];now=pts[-2:]
        m.shape(old+now,[(0,1,3,2)],TEAL if i%16<8 else BLUE)
m.box((6,.51,0),(1,.16,2.6),GOLD)
for z in (-1.28,1.28):
    rail=[]
    for i in range(33):
        t=i/32;rail.append((-3.4+9.4*t,1.15+5.25*(1-t)**1.55+.24*sin(t*pi*3)*(1-t),z))
    m.line(rail,.11,RED)
    for j in (0,10,20):
        x,y,zz=rail[j];m.rod((x,.4,zz),(x,y-.5,zz),.075,IRON)
for z in (-1.45,1.45):fence(m,[(-5.65,z),(-4.4,z),(-3.15,z)],.95)
trim_lamps(p,[(-5.5+i*.35,6.05,-1.5) for i in range(7)]);p.finish()

# Rotating barrel ride. The tubs rotate on their own vertical pivots.
p=Part('RideBarrels');m=p.body;deck(m,10,9)
m.cone(0,.4,0,3.85,.35,IRON,40,3.85);m.ring((0,.77,0),3.7,.1,GOLD,'xz')
p.finish();r=Part('BarrelsRotor',p.root,(0,.77,0));m=r.body
m.cone(0,0,0,3.5,.18,RED,40,3.5)
m.cone(0,.15,0,.48,1.25,GOLD,12,.3)
for i in range(36):
    a=tau*i/36;m.box((3.2*cos(a),.2,3.2*sin(a)),(.22,.04,.22),CREAM if i%2 else BLUE,a)
trim_lamps(r,[(3.48*cos(tau*i/36),.23,3.48*sin(tau*i/36)) for i in range(36)]);r.finish()
for i in range(3):
    a=tau*i/3;c=Part('BarrelPod%02d'%i,r.root,(2.25*cos(a),.2,2.25*sin(a)));m=c.body
    m.cone(0,0,0,.82,.16,IRON,20,.82)
    for j in range(16):
        b=tau*j/16;x=.77*cos(b);z=.77*sin(b)
        m.box((x,.58,z),(.27,.88,.13),WOOD if j%2 else 0xa86839,-b+pi/2)
    for y in (.25,.88,1.06):m.ring((0,y,0),.81,.045,STEEL,'xz',24)
    m.cone(0,.28,0,.62,.12,CREAM,20,.62)
    m.rod((0,.4,0),(0,1.03,0),.045,IRON);m.ring((0,1.03,0),.25,.04,GOLD,'xz',16)
    c.finish()

# Two rotating cage cabins, with a fixed gantry and closed lattice shells.
p=Part('RideCages');m=p.body;deck(m,12,8)
for z in (-2.8,2.8):
    for x in (-3.8,3.8):m.rod((x,.4,z),(0,3.7,z),.17,BLUE,10)
    m.rod((-2,2.05,z),(2,2.05,z),.09,CREAM)
    m.rod((0,3.7,z-.22),(0,3.7,z+.22),.34,GOLD,12)
m.rod((0,3.7,-3.1),(0,3.7,3.1),.18,STEEL)
p.finish();r=Part('CagesRotor',p.root,(0,3.7,0));m=r.body
for z in (-1.35,1.35):
    m.rod((0,0,z),(0,0,z*1.6),.21,GOLD)
    m.rod((-2.2,0,z),(2.2,0,z),.13,RED)
for x in (-2.2,2.2):
    for z in (-1.15,1.15):m.rod((x,0,0),(x,0,z),.095,GOLD)
    # Cage hoops and longitudinal bars surround a seated cabin.
    for z in (-.95,0,.95):m.ring((x,0,z),1.02,.04,STEEL,'xy',20)
    for j in range(12):
        a=tau*j/12;m.rod((x+1.02*cos(a),1.02*sin(a),-.95),(x+1.02*cos(a),1.02*sin(a),.95),.032,STEEL,6)
    m.box((x,-.55,0),(1.35,.17,1.5),RED)
    m.box((x,-.15,-.72),(1.3,.7,.14),CREAM)
    trim_lamps(r,[(x+1.08*cos(tau*j/12),1.08*sin(tau*j/12),1) for j in range(12)])
r.finish()

# Carousel with a striped canopy and carved horses on brass poles.
p=Part('RideCarousel');m=p.body;deck(m,11,11)
m.cone(0,.4,0,5,.25,IRON,48,5);m.ring((0,.68,0),4.8,.09,GOLD,'xz',48)
p.finish();r=Part('CarouselRotor',p.root,(0,.69,0));m=r.body
m.cone(0,0,0,4.6,.12,RED,48,4.6)
m.cone(0,.1,0,.62,3.4,GOLD,16,.45)
for i in range(12):
    a=tau*i/12;b=tau*(i+1)/12
    pts=[(0,4.8,0),(4.9*cos(a),3.45,4.9*sin(a)),(4.9*cos(b),3.45,4.9*sin(b))]
    m.shape(pts,[(0,2,1)],CREAM if i%2 else RED)
    m.rod(pts[1],pts[2],.085,GOLD)
    x=3.35*cos(a);z=3.35*sin(a)
    m.rod((x,.12,z),(x,3.8,z),.047,GOLD)
    # Painted horse body, neck, muzzle, legs, saddle and tail.
    m.ball((x,1.45,z),(.64,.32,.27),WHITE)
    m.rod((x+.38,1.48,z),(x+.52,1.92,z),.17,WHITE,8,.12)
    m.ball((x+.63,1.94,z),(.30,.18,.16),CREAM)
    m.box((x,1.72,z),(.48,.16,.47),BLUE if i%2 else RED)
    for xx in (-.4,.4):
        for zz in (-.16,.16):m.rod((x+xx,1.27,z+zz),(x+xx*.8,.79,z+zz),.065,WHITE,7,.045)
    m.rod((x-.54,1.46,z),(x-.79,1.16,z),.085,WOOD,7,.03)
trim_lamps(r,[(4.85*cos(tau*i/48),3.4,4.85*sin(tau*i/48)) for i in range(48)])
m.cone(0,4.75,0,.19,.5,GOLD,12,0);r.finish()

# Bumper car arena, striped perimeter and three independently moving cars.
p=Part('RideBumper');m=p.body;deck(m,17,11)
m.box((0,.44,0),(15.7,.12,9.7),DARK)
for z in (-5.1,5.1):
    for i in range(17):m.box((-8+i,.85,z),(.98,.75,.22),RED if i%2 else CREAM)
for x in (-8.2,8.2):
    for i in range(10):m.box((x,.85,-4.5+i),(.22,.75,.98),RED if i%2 else CREAM)
for x in (-8,0,8):
    for z in (-5,5):m.rod((x,.4,z),(x,3.8,z),.075,BLUE)
for z in (-5,5):m.rod((-8,3.8,z),(8,3.8,z),.07,BLUE)
trim_lamps(p,[(x,3.8,z) for z in (-5,5) for x in range(-8,9)]);p.finish()
for i in range(3):
    c=Part('BumperCar%02d'%i,p.root,((i-1)*3.1,.48,(-1 if i%2 else 1)*1.5));m=c.body
    m.ball((0,.36,0),(.86,.21,1.15),DARK,16,6)
    m.box((0,.59,0),(1.23,.29,1.72),PALETTE[i])
    m.ball((0,.72,.56),(.61,.20,.46),PALETTE[i],12,5)
    m.box((0,.85,-.37),(.84,.24,.63),CREAM)
    m.box((0,1.01,-.66),(.86,.51,.16),PALETTE[i])
    m.rod((0,.76,.13),(0,1.08,.29),.045,IRON);m.ring((0,1.09,.29),.19,.035,GOLD,'xz',16)
    m.rod((-.49,.7,-.7),(-.49,3.2,-.7),.033,STEEL)
    trim_lamps(c,[(-.4,.76,.91),(.4,.76,.91)]);c.finish()

# Cotton candy booth, with a spinning sugar bowl and display of finished candy.
p=Part('FairCotton');m=p.body;deck(m,8,5)
m.box((0,.9,-.35),(6.8,1.05,2),PINK)
m.box((0,1.48,-.35),(7.1,.18,2.2),CREAM)
for x in (-3.5,3.5):
    for z in (-2,2):m.rod((x,.4,z),(x,3.65,z),.075,GOLD)
for i in range(12):
    x=-3.6+i*.65;m.box((x,3.65,0),(.66,.16,4.6),PINK if i%2 else CREAM)
    m.box((x,3.43,2.27),(.65,.35,.1),PINK if i%2 else CREAM)
for x in (1.3,1.9,2.5):
    m.rod((x,1.57,-.3),(x,2.5,-.3),.035,WOOD)
    m.ball((x,2.55,-.3),(.28,.42,.28),PINK,12,8)
m.cone(-1.6,1.57,-.3,.68,.22,STEEL,24,.75)
m.ring((-1.6,1.82,-.3),.74,.07,GOLD,'xz',28)
trim_lamps(p,[(x,3.31,2.31) for x in [-3.4+i*.34 for i in range(21)]])
p.finish()
r=Part('CottonRotor',p.root,(-1.6,1.78,-.3))
r.body.cone(0,0,0,.24,.14,RED,16,.22)
r.body.rod((-.48,.08,0),(.48,.08,0),.035,STEEL)
r.finish()

# Arcade pavilion. Roof and cabinets are separate objects for visibility and interaction.
p=Part('FairArcade');m=p.body
m.box((0,.025,0),(22,.05,11),IRON)
m.box((0,.055,0),(21.7,.04,10.7),DARK)
m.box((0,2.15,-5.22),(22,3.5,.28),PURPLE)
for x in (-10.75,10.75):
    m.box((x,2.15,0),(.28,3.5,10.5),PURPLE)
    for z in (-4.8,0,4.8):m.box((x,2.2,z),(.4,3.7,.25),GOLD)
for x in (-10.6,-2.5,2.5,10.6):
    m.box((x,2.1,5.1),(.26,3.6,.26),BLUE)
m.box((0,3.68,5.1),(21.5,.35,.3),GOLD)
for x in range(-10,11):
    m.box((x,1.8,-5.04),(.08,2.5,.05),GOLD if x%2 else BLUE)
trim_lamps(p,[(x,3.9,5.27) for x in [-10+i*.5 for i in range(41)]])
p.finish()
roof=Part('ArcadeRoof',p.root);m=roof.body
for i in range(22):
    x=-10.5+i
    for side in (-1,1):
        pts=[(x-.5,4,side*5.7),(x+.5,4,side*5.7),(x+.5,5.2,0),(x-.5,5.2,0)]
        m.shape(pts,[(0,1,2,3),(3,2,1,0)],BLUE if i%2 else PURPLE)
m.rod((-11,5.2,0),(11,5.2,0),.09,GOLD)
roof.finish()
for i,(name,x) in enumerate([('ArcadeCabinetStirone',-7.5),('ArcadeCabinetSegnali',-3.5),('ArcadeCabinetPortici',.5)]):
    c=Part(name,p.root,(x,.08,-2.8));m=c.body
    m.box((0,.09,0),(2,.18,1.7),DARK)
    m.box((0,1.48,-.22),(1.72,2.8,1.25),[RED,BLUE,TEAL][i])
    m.box((0,1.75,.43),(1.48,1.12,.08),DARK)
    c.lamps.box((0,1.75,.49),(1.24,.85,.025),[TEAL,GOLD,PINK][i])
    # Raised pixel motifs make the cabinets legible in the editable Blender scene.
    for row in range(4):
        for col in range(7):
            if (row+col+i)%3:
                c.lamps.box((-.48+col*.16,1.46+row*.18,.515),(.10,.09,.014),[GOLD,WHITE,TEAL][(row+i)%3])
    m.box((.58,.78,.43),(.22,.32,.045),STEEL)
    m.box((.58,.81,.46),(.035,.18,.025),DARK)
    m.box((-.42,.48,.43),(.55,.18,.045),DARK)

    m.box((0,1.13,.53),(1.9,.18,.78),DARK)
    m.rod((-.48,1.21,.56),(-.48,1.48,.56),.04,STEEL)
    m.ball((-.48,1.49,.56),(.11,.11,.11),RED)
    for j in range(3):m.cone(.12+j*.23,1.23,.58,.09,.08,[GOLD,RED,TEAL][j],10,.09)
    m.box((0,2.85,.42),(1.9,.42,.3),DARK)
    trim_lamps(c,[(x,2.86,.6) for x in [-.7,-.35,0,.35,.7]])
    c.finish()
c=Part('CoinPusherCabinet',p.root,(6.4,.08,-2.8));m=c.body
m.box((0,.13,0),(3.1,.26,2),DARK)
m.box((0,.69,0),(2.9,1,1.85),RED)
m.box((0,1.23,0),(2.65,.12,1.72),STEEL)
for x in (-1.35,1.35):m.box((x,1.72,0),(.12,1,1.8),GOLD)
m.box((0,1.73,-.84),(2.7,.95,.1),PURPLE)
for row in range(4):
    for col in range(7):
        m.cone(-1.05+col*.34,1.3+row*.025,-.55+row*.34,.13,.055,GOLD,12,.13)
m.box((0,.78,1),(1.7,.16,.18),DARK)
m.box((0,1.12,.96),(.7,.19,.09),STEEL)
m.box((0,1.15,1.02),(.34,.035,.035),DARK)
m.box((0,.48,.98),(1.55,.28,.1),STEEL)
m.box((0,.5,1.04),(1.25,.13,.06),DARK)

trim_lamps(c,[(x,2.2,.82) for x in [-1.25+i*.25 for i in range(11)]])
c.finish()

# Keep the assemblies separate and editable in the saved project.
for name,x in [('RideFerris',0),('RideSlide',24),('RideBarrels',44),('RideCages',62),('RideCarousel',82),('RideBumper',106),('FairCotton',130),('FairArcade',160)]:
    bpy.data.objects[name].location=xyz((x,0,0))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active.region_3d
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.shading.show_cavity=True
            view.view_location=Vector(xyz((80,3,0)))
            view.view_distance=165
            view.view_rotation=Euler((radians(62),0,radians(12))).to_quaternion()
scene.world=bpy.data.worlds.new('Fairground studio') if not scene.world else scene.world
for folder in (ROOT/'art',ROOT/'public/models'):folder.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/san-donnino-rides.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/san-donnino-rides.glb'),export_format='GLB',
    export_yup=True,export_materials='NONE',export_vertex_color='ACTIVE',
    export_active_vertex_color_when_no_material=True,export_texcoords=False,export_normals=True)
