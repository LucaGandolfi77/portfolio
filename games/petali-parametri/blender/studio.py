"""Rebuild Aurelio's study: blender -b -t 6 -P blender/studio.py -- cover musa primo aurelio"""
import bpy as b, math, sys, random
from math import sin, cos, pi
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'art'
random.seed(8)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=7
s.cycles.use_denoising=True
s.cycles.max_bounces=4
s.world=b.data.worlds.new('Night')
s.world.color=(.075,.055,.16)
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='WEBP'
s.render.image_settings.quality=93
def mat(hexcol,rough=.52,emit=0,metal=0):
    m=b.data.materials.new(hexcol)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    col=[(i/255)**2.2 for i in bytes.fromhex(hexcol)]+[1]
    p['Base Color'].default_value=col
    p['Roughness'].default_value=rough
    p['Metallic'].default_value=metal
    p['Emission Color'].default_value=col
    p['Emission Strength'].default_value=emit
    return m
fur=mat('ffdfb4'); ivory=mat('fff5db'); ginger=mat('dc7f43'); pink=mat('f8838c')
ink=mat('2b142a',.19); eye=mat('190f22',.14); glint=mat('fff5e2',emit=2)
berry=mat('b3274b'); rose=mat('ed5470'); gold=mat('ffa23b',.32,0,.4)
green=mat('57995e'); mint=mat('8bc673'); petal=mat('ffefd1')
pot=mat('c1513e'); clay=mat('f47b52'); soil=mat('361730')
wall=mat('302444'); wood=mat('783e40'); edge=mat('451f31'); brass=mat('bf7944',.32,0,.55)
paper=mat('edc597'); pc=mat('b09898'); key=mat('eed2b7')
night=mat('463588',emit=.65); star=mat('ffbd5b',emit=6); glow=mat('ff6884',emit=5)
def finish(m,r=None,bev=0):
    o=b.context.object
    o.data.materials.append(m)
    if r:o.rotation_euler=r
    if bev:
        mod=o.modifiers.new('Soft edges','BEVEL');mod.width=bev;mod.segments=5
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o
def ball(pos,scale,m,r=None):
    b.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,location=pos)
    o=finish(m,r);o.scale=scale
    for p in o.data.polygons:p.use_smooth=True
    return o
def box(pos,size,m,bev=.025,r=None):
    b.ops.mesh.primitive_cube_add(size=1,location=pos)
    b.context.object.dimensions=size
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(m,r,bev)
def cone(pos,a,h,m,bottom=None,bevel=.02,r=None):
    b.ops.mesh.primitive_cone_add(vertices=64,radius1=a if bottom is None else bottom,radius2=a,depth=h,location=pos)
    return finish(m,r,bevel)
def line(pts,w,m):
    curve=b.data.curves.new('Stroke','CURVE');curve.dimensions='3D';curve.bevel_depth=w;curve.bevel_resolution=4
    sp=curve.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for pt,xyz in zip(sp.bezier_points,pts):
        pt.co=xyz;pt.handle_left_type=pt.handle_right_type='AUTO'
    o=b.data.objects.new('Stroke',curve);s.collection.objects.link(o);curve.materials.append(m)
def light(pos,target,color,power,size):
    b.ops.object.light_add(type='AREA',location=pos)
    a=b.context.object;a.data.energy=power;a.data.color=color;a.data.shape='DISK';a.data.size=size
    a.rotation_euler=(Vector(target)-a.location).to_track_quat('-Z','Y').to_euler()
# Musa, curled tail and bell
line([(1,.35,.32),(.03,.24,.25),(-.58,-.16,.22),(-.68,-.65,.27),(-.42,-.9,.45)],.203,ginger)
ball((-.42,-.9,.45),(.204,)*3,ginger)
ball((1,.08,.91),(.86,.74,.96),fur)
ball((1,-.38,.8),(.61,.44,.74),ivory)
for d in (-1,1):
    ball((1+d*.65,-.08,.41),(.42,.52,.408),fur)
    ball((1+d*.38,-.61,.62),(.252,.27,.54),fur,(0,-d*.14,0))
    ball((1+d*.43,-.72,.218),(.293,.384,.219),ivory)
    for t in [-.07,.07]:
        line([(1+d*.43+t,-1.082,.15),(1+d*.43+t,-1.105,.218)],.009,ginger)
ball((1,-.09,1.36),(.81,.8,.205),berry)
ball((1,-.897,1.25),(.155,)*3,gold)
ball((1,-1.04,1.225),(.042,.014,.04),ink)
# Face the flower
before=set(s.objects)
ball((0,0,0),(1.205,.974,1.025),fur)
for d in [-1,1]:
    cone((d*.79,.01,.891),.082,1.054,fur,.544,.092,(0,.27*d,0))
    cone((d*.802,-.224,.915),.048,.733,pink,.351,.07,(.255,.27*d,0))
    ball((d*.405,-.904,.112),(.17,.089,.215),eye)
    ball((d*.405-.044,-.984,.197),(.048,.019,.055),glint)
    ball((d*.405+.044,-.985,.069),(.021,.012,.022),glint)
    ball((d*.667,-.795,-.105),(.167,.035,.086),pink,(0,0,.55*d))
    ball((d*.127,-.936,-.12),(.222,.098,.16),ivory)
    line([(0,-1.049,-.117),(.073*d,-1.046,-.189),(.162*d,-1.035,-.155)],.014,ink)
    for j in range(2):
        line([(d*.797,-.72,-.175-.09*j),(d*1.345,-.65,-.117-.21*j)],.012,edge)
for i in [-1,0,1]:
    ball((i*.226,-.571,.75+abs(i)*.047),(.088,.064,.238),ginger,(-.63,.18*i,0))
ball((0,-1.048,-.067),(.092,.055,.064),pot)
head=b.data.objects.new('Musa',None);s.collection.objects.link(head)
for o in set(s.objects)-before-{head}:o.parent=head
head.location=(1,-.17,2.127);head.rotation_euler=(-.085,.095,.34)
# Primo
x=3.48
cone((x,0,.483),.576,.93,pot,.398,.05)
cone((x,0,.886),.626,.232,clay,bevel=.044)
cone((x,0,.99),.56,.04,soil)
cone((x,0,.68),.539,.038,gold)
line([(x,0,.95),(x+.012,0,1.45),(x-.19,0,1.942)],.06,green)
for d in [-1,1]:
    ball((x+d*.316,-.035,1.32+d*.079),(.437,.115,.194),mint if d>0 else green,(.25,-d*.58,0))
    line([(x,-.12,1.12+d*.079),(x+d*.51,-.137,1.47+d*.079)],.014,green)
before=set(s.objects)
for i in range(12):
    a=2*pi*i/12
    ball((.589*sin(a),.02,.589*cos(a)),(.171,.125,.36),petal,(0,a,0))
ball((0,-.076,0),(.484,.26,.483),mat('ffb31e'))
for d in [-1,1]:
    ball((d*.17,-.319,.043),(.043,.029,.076),ink)
    ball((d*.178,-.345,.066),(.013,)*3,glint)
    ball((d*.264,-.295,-.043),(.074,.022,.04),rose)
line([(-.077,-.334,-.057),(0,-.336,-.106),(.077,-.334,-.057)],.014,ink)
flower=b.data.objects.new('Primo',None);s.collection.objects.link(flower)
for o in set(s.objects)-before-{flower}:o.parent=flower
flower.location=(x-.155,-.06,2.23);flower.rotation_euler=(.08,-.14,-.46)
# Desk and CRT
for j in range(-5,6):box((0,j*1.08,-.157),(19,1.078,.31),wood,.017)
box((2.61,2.63,2.03),(4.31,2.09,4.01),pc,.262)
box((2.61,1.564,2.32),(3.93,.36,2.982),edge,.178)
box((2.61,1.437,2.32),(3.62,.35,2.71),mat('35204e',emit=.46),.17)
for j,row in enumerate(['0110110','1111111','1111111','0111110','0011100','0001000']):
    for i,c in enumerate(row):
        if c=='1':box((2.29+i*.115,1.249,3.552-j*.115),(.112,.026,.112),glow,.008)
for i in range(6):box((4.015+i*.073,1.55,.521),(.039,.08,.29),edge)
box((3.56,1.51,.49),(.55,.21,.23),key)
ball((3.24,1.51,.49),(.055,)*3,star)
# Fountain pen
for u,h,r,m in [(0,1.58,.068,ink),(.68,.09,.074,brass),(.79,.07,.07,brass),(-.57,.049,.072,gold)]:
    cone((3.45+u*.88,-2.36+u*.479,.103),r,h,m,bevel=.008,r=(0,pi/2,.5))
cone((2.644,-2.803,.103),.068,.26,gold,.002,.003,(0,pi/2,.5))
# Moonlit study
box((0,6,3),(30,.24,16),wall)
box((1,5.63,4.5),(7,.36,7),edge)
box((1,5.4,4.5),(6.68,.16,6.69),night)
for i in range(52):
    rad=random.uniform(.009,.039)
    ball((random.uniform(-2.2,4.2),5.24,random.uniform(2,7)),(rad,)*3,glint)
ball((-.59,5.18,4.59),(.418,.061,.418),star)
for z in [3.84,5.82]:box((1,5.09,z),(6.8,.18,.099),edge)
for xx in [-1.57,.82,3.12]:box((xx,5.09,4.5),(.116,.18,7),edge)
books=[mat(c) for c in ['635080','9a394e','485989','366575','bb6951']]
for side in [-1,1]:
    for j in range(4):
        box((side*6,4.37,j*1.93),(5.15,1.48,.142),edge)
        for k in range(12):
            xx=side*(3.74+k*.418)
            h=random.uniform(1,1.745);z=j*1.93
            box((xx,4.44,z+h/2),(.408,1.24,h),random.choice(books),.058)
            for dz in [.26,h-.22]:box((xx,3.81,z+dz),(.39,.03,.046),brass)
# Fairy lights
pts=[]
for i in range(25):
    xx=-7+.63*i;z=5.52-.93*sin(xx*1.01)
    pts.append((xx,3.45,z))
    ball((xx,3.45,z-.071),(.064,.064,.091),star)
line(pts,.014,edge)
# Poetry, books and scattered petals
for i in range(3):
    for dz,m,h in [(0,books[i],.06),(.137,paper,.212),(.274,books[i],.06)]:
        box((5.56,.53,.031+i*.314+dz),(2.14,1.87,h),m,.022,(0,0,i*.16))
for i in range(4):
    a=i*.14-.35
    box((1.28,-2.36,.017+i*.015),(2.93,1.74,.015),paper,.005,(0,0,a))
for j in range(8):
    length=random.uniform(.69,1.88)
    box((.13+length/2,-1.838-j*.141,.073),(length,.022,.004),wood,.002,(0,0,.075))
for i in range(62):
    xx=random.uniform(-2.57,6)
    yy=random.uniform(-3.9,.211)
    if yy>-1.2 and -.9<xx<4.2:continue
    ball((xx,yy,.12 if -.39<xx<2.96 else .046),(.138,.074,.035),random.choice([pink,rose,petal]),(0,.15,i))
light((-1,-4,6),(1,0,1),(1,.57,.34),365,4)
light((5,-3,3),(2,0,2),(1,.44,.29),159,3)
light((1,3,6),(1,0,1),(.41,.44,1),1175,3)
light((2.8,1.1,3.45),(2,0,2),(1,.085,.197),165,1.6)
light((-.66,2.65,4.07),(1,0,1),(1,.52,.18),625,2)
b.ops.object.camera_add()
cam=s.camera=b.context.object
def shot(name,pos,target,lens,w,h,aperture):
    cam.location=pos;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens;cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(Vector(target)-cam.location).length-.71
    cam.data.dof.aperture_fstop=aperture
    s.render.resolution_x=w;s.render.resolution_y=h
    s.render.filepath=str((Path('/private/tmp') if name=='preview' else out)/(name+'.webp'))
    b.ops.render.render(write_still=True)
args=sys.argv[sys.argv.index('--')+1:]
if 'preview' in args:
    s.cycles.samples=3
    shot('preview',(0,-14,4.85),(0,0,1.82),46,960,540,.34)
if 'cover' in args:shot('cover',(0,-14,4.85),(0,0,1.82),46,1920,1080,.34)
if 'musa' in args:shot('musa',(4,-9,3.31),(1,0,2),59,1200,750,.65)
if 'primo' in args:shot('primo',(.8,-8,3.56),(3.33,0,1.86),56,1200,750,.62)
if 'aurelio' in args:shot('aurelio',(4,-6,5.1),(2.78,1.2,3.16),61,1200,750,.53)
