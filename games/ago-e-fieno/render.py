"""blender -b -t 4 -P render.py"""
import bpy as b, math, random, os
from math import sin,cos,pi
from random import uniform as u,choice
random.seed(13)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=10
s.cycles.use_denoising=True
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=1280
s.render.resolution_percentage=100
s.view_settings.view_transform='Khronos PBR Neutral'
s.world=b.data.worlds.new("Sky")
s.world.color=(.53,.61,.7)
b.ops.object.camera_add(location=(0,0,20))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=16
b.ops.object.light_add(type='AREA',location=(-7,9,16))
light=b.context.object
light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
light.data.energy=4300
light.data.shape='DISK'
light.data.size=8
mats={}
def paint(o,c):
    if c not in mats:
        m=b.data.materials.new(c)
        m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,)
        m.node_tree.nodes.get("Principled BSDF").inputs[0].default_value=m.diffuse_color
        mats[c]=m
    o.data.materials.append(mats[c])
def ball(x,y,z,a,w,h,c,r=0):
    b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=(X+x,Y+y,z))
    o=b.context.object
    o.scale=(a,w,h)
    o.rotation_euler.z=r
    paint(o,c)
    for p in o.data.polygons:p.use_smooth=True
def line(points,w,c):
    d=b.data.curves.new('Filo','CURVE')
    d.dimensions='3D'
    d.bevel_depth=w
    d.bevel_resolution=1
    sp=d.splines.new('POLY')
    sp.points.add(len(points)-1)
    for p,(x,y,z,t) in zip(sp.points,points):p.co=(X+x,Y+y,z,1);p.radius=t
    o=b.data.objects.new('Stelo',d)
    s.collection.objects.link(o)
    paint(o,c)
gold='db891b f3ad28 ffcd46 ffe18a c57814 ffc345'.split()
green='599a35 89b82f 398453 286941 6ba335'.split()
for i in range(16):
    X=-6+i%4*4
    Y=6-i//4*4
    if i<8:
        for j in range(8 if i<6 else 2):
            y=u(-.39,.39)
            z=j*.115
            a=u(-.32,.32)
            x=u(1.13,1.66)
            c=choice(gold if i!=5 else green)
            line([(-x,y-a,z,.7),(-.3,y,z,1),(.48,y+a*.5,z,1),(u(1.1,1.67),y+a+u(-.35,.35),z,.23)],u(.055,.108),c)
        if i in (0,2,6):
            for j in range(6):
                for k in (-1,1):
                    ball(.04+j*.24,k*.154,1,.28,.126,.14,choice(gold[1:4]),k*.62)
            ball(1.48,0,1,.26,.13,.14,'ffcf55')
    elif i in (8,9):
        for j in range(10):
            a=j*pi/5
            ball(.88*cos(a),.88*sin(a),j%2*.1,.74,.31,.19,'fff9da' if i==8 else 'ff7849',a)
        ball(0,0,.26,.62,.62,.42,'f6a013')
        for j in range(9):ball(.34*cos(j*.7),.34*sin(j*.7),.6,.09,.09,.08,'ffd52d')
    elif i==10:
        for j in range(3):
            for k in (-1,1):
                a=j*2*pi/3+k*.32
                ball(.86*cos(a),.86*sin(a),.1,.84,.48,.29,green[j],a)
    elif i==11:
        ink='231725'
        ball(1,0,0,.66,.85,.58,ink)
        for k in (-1,1):
            for j in range(3):ball(j*.77-.99,k*.95,0,.16,.46,.14,ink,j-.9)
            ball(1.27,k*.45,.45,.17,.15,.12,'fff4cf')
        ball(-.22,0,.2,1.29,1.2,.9,'ed3012')
        line([(-.22+1.29*cos(j*pi/20),0,.2+.9*sin(j*pi/20),1) for j in range(21)],.043,ink)
        for k in (-1,1):
            for x,y in [(-.83,.43),(-.12,.8),(.46,.45)]:
                ball(x,y*k,.2+.9*math.sqrt(1-((x+.22)/1.29)**2-(y/1.2)**2),.204,.19,.09,ink)
    elif i==12:
        line([(-1.72,0,0,.04),(1,0,0,1)],.108,'cce8ff')
        line([(1.24+.4*cos(j*pi/20),.153*sin(j*pi/20),0,1) for j in range(41)],.082,'daeaff')
        line([(1.33,.5,-.2,1),(1.24,0,.16,1),(1,-.44,.2,1),(.5,-.64,.2,1),(-.51,-.47,.2,1),(-1,-.79,.2,.6)],.067,'ff2a13')
    elif i==13:
        for j in range(5):
            a=(j-2)*.57
            ball(.82*cos(a),.82*sin(a),j*.13,.91,.32,.2,choice(green),a)
    else:
        for j in range(15):
            a=u(0,6.28)
            ball(.84*cos(a),.84*sin(a),j*.06,u(.53,.98),.16,.14,choice(green),a)
s.render.filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'prato.png')
b.ops.render.render(write_still=True)
