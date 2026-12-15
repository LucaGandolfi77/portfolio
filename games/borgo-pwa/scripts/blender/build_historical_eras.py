"""Build the original historical architecture library for Borgo PWA.
Run from the project root: blender -b -t 2 -P scripts/blender/build_historical_eras.py
Coordinates in this script use game space (X, height, Z). Each named root is a
separate editable model. The GLB preserves roots for placement in the game.
"""
import bpy, math, os
from math import sin, cos, pi
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0

def linear(v):
    v /= 255
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4

colors = {
 'wood':0x795133, 'beam':0x523925, 'reed':0xb99a60, 'clay':0xa75e3b,
 'tile':0x9d5036, 'stone':0xc4ad8b, 'light':0xe1cba5, 'brick':0xa96d50,
 'plaster':0xd2b68d, 'glass':0x506c75, 'dark':0x49392e, 'bronze':0x9e7940,
 'green':0x55715c, 'cream':0xe2d2b2, 'red':0xa74639, 'blue':0x497689,
 'orange':0xd18541, 'steel':0x788589, 'solar':0x345975, 'leaf':0x709451,
 'pink':0xb88b8a, 'white':0xe9e1d1
}
materials = {}
for key, value in colors.items():
    c = tuple(linear((value >> n) & 255) for n in (16,8,0)) + (1,)
    m = bpy.data.materials.new(key)
    m.diffuse_color = c
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = c
    bs.inputs['Roughness'].default_value = .3 if key in ('glass','solar','steel') else .78
    bs.inputs['Metallic'].default_value = .6 if key in ('steel','bronze') else .02
    materials[key] = m

# A single vertex-colour material keeps each placed model to one draw call.
paint=bpy.data.materials.new('Historical pigments')
paint.use_nodes=True
bs=paint.node_tree.nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.76
bs.inputs['Metallic'].default_value=.08
vc=paint.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'
paint.node_tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])

def xyz(v): return (v[0], -v[2], v[1])
verts=[]; faces=[]; indices=[]
def emit(v, f, mat):
    off=len(verts)
    verts.extend(xyz(p) for p in v)
    faces.extend(tuple(off+i for i in face) for face in f)
    indices.extend([list(materials).index(mat)]*len(f))
def box(x,y,z,w,h,d,m):
    a,b,c=w/2,h/2,d/2
    v=[(x+u*a,y+v*b,z+t*c) for u,v,t in
       [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
        (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    emit(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],m)
def rod(a,b,r,m,n=10,r2=None):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.cross(Vector((0,1,0)))
    if u.length < .01: u=axis.cross(Vector((1,0,0)))
    u.normalize(); v=axis.cross(u).normalized()
    r2=r if r2 is None else r2
    pts=[tuple(p+rr*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n)))
         for p,rr in ((a,r),(b,r2)) for i in range(n)]
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    emit(pts,fs,m)
def roof(w,d,y,rise,mat):
    v=[(-w/2,y,-d/2),(w/2,y,-d/2),(w/2,y+rise,0),(-w/2,y+rise,0),
       (-w/2,y,d/2),(w/2,y,d/2)]
    emit(v,[(0,1,2,3),(3,2,5,4),(0,3,4),(1,5,2)],mat)
    rod((-w/2,y+rise,0),(w/2,y+rise,0),.09,mat)
    for i in range(1,7):
        z=d/2*i/7; yy=y+rise*(1-i/7)
        for s in (-1,1):
            rod((-w/2,yy,s*z),(w/2,yy,s*z),.025,mat,6)
def arch(x,y,z,r,thick,mat):
    for i in range(12):
        a=pi*i/12; b=pi*(i+1)/12
        rod((x+r*cos(a),y+r*sin(a),z),(x+r*cos(b),y+r*sin(b),z),thick,mat,8)
def panel(points,mat):
    emit(points,[tuple(range(len(points)))],mat)

def voussoirs(x,y,z,r,width,depth,mat,count=13):
    # Individual radial stones leave narrow mortar joints.
    for i in range(count):
        a=pi*(i+.035)/count; b=pi*(i+.965)/count
        v=[(x+rr*cos(t),y+rr*sin(t),zz)
           for zz in (z-depth/2,z+depth/2)
           for rr,t in ((r,a),(r+width,a),(r+width,b),(r,b))]
        emit(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

def round_window(x,y,z,r):
    rod((x,y,z-.025),(x,y,z+.025),r,'dark',32)
    voussoirs(x,y,z+.06,r,.13,.14,'light',20)
    rod((x,y,z+.04),(x,y,z+.15),r*.17,'stone',12)
    for i in range(10):
        a=2*pi*i/10
        rod((x+r*.2*cos(a),y+r*.2*sin(a),z+.11),
            (x+r*.94*cos(a),y+r*.94*sin(a),z+.11),r*.045,'stone',6)

# Compact, original lettering drawn as flat pigment on the shop fascia.
glyphs={
 'A':['01110','10001','10001','11111','10001','10001','10001'],
 'C':['01111','10000','10000','10000','10000','10000','01111'],
 'D':['11110','10001','10001','10001','10001','10001','11110'],
 'E':['11111','10000','10000','11110','10000','10000','11111'],
 'F':['11111','10000','10000','11110','10000','10000','10000'],
 'G':['01111','10000','10000','10111','10001','10001','01111'],
 'I':['11111','00100','00100','00100','00100','00100','11111'],
 'L':['10000','10000','10000','10000','10000','10000','11111'],
 'M':['10001','11011','10101','10101','10001','10001','10001'],
 'N':['10001','11001','11001','10101','10011','10011','10001'],
 'O':['01110','10001','10001','10001','10001','10001','01110'],
 'P':['11110','10001','10001','11110','10000','10000','10000'],
 'R':['11110','10001','10001','11110','10100','10010','10001'],
 'S':['01111','10000','10000','01110','00001','00001','11110'],
 'T':['11111','00100','00100','00100','00100','00100','00100'],
 'U':['10001','10001','10001','10001','10001','10001','01110'],
 'V':['10001','10001','10001','10001','10001','01010','00100'],
}
def lettering(word,x,y,z,height,mat):
    unit=height/7; left=x-(len(word)*6-1)*unit/2
    for k,ch in enumerate(word):
        for row,line in enumerate(glyphs.get(ch,[])):
            for col,on in enumerate(line):
                if on=='1':
                    xx=left+(k*6+col)*unit; yy=y+(6-row)*unit
                    panel([(xx,yy,z),(xx+unit*.91,yy,z),
                           (xx+unit*.91,yy+unit*.91,z),(xx,yy+unit*.91,z)],mat)

def pot(x,y,z,r=.22):
    rod((x,y,z),(x,y+.32,z),r*.65,'clay',12,r)
    rod((x,y+.32,z),(x,y+.37,z),r*1.08,'clay',12)
    rod((x,y+.371,z),(x,y+.374,z),r*.73,'dark',12)
def hut(stilt):
    base=1.05 if stilt else .12
    if stilt:
        for x in (-2.25,2.25):
            for z in (-1.75,1.75):
                rod((x,0,z),(x,base,z),.16,'beam')
        box(0,base,0,5.9,.18,4.6,'wood')
        for x in (-2.25,2.25):
            rod((x,.15,-1.75),(x,.9,1.75),.08,'beam')
        for z in (-1.75,1.75):
            rod((-2.25,.25,z),(2.25,.9,z),.07,'beam')
        for x in (-2.25,0,2.25):
            box(x,base-.12,0,.2,.22,4.7,'beam')
    box(0,base+1.25,0,5.3,2.5,4.0,'reed')
    for x in (-2.6,2.6):
        for z in (-1.98,1.98): box(x,base+1.25,z,.17,2.6,.17,'beam')
    for j in range(1,13):
        y=base+j*.19
        box(0,y,2.015,5.25,.035,.035,'wood')
        box(2.665,y,0,.035,.035,3.98,'wood')
    box(0,base+.95,2.045,.95,1.9,.08,'beam')
    box(0,base+2.42,2.05,5.5,.16,.17,'wood')
    for x in (-2.45,-1.85,-1.25,1.25,1.85,2.45):
        box(x,base+1.23,2.045,.055,2.35,.055,'reed' if stilt else 'beam')
    for x in (-2.68,2.68):
        rod((x,base+.14,-1.9),(x,base+2.38,1.9),.055,'wood',6)
    roof(6.1,4.9,base+2.5,1.45,'reed' if stilt else 'clay')
    # Layered thatch or clay courses follow the roof slopes.
    for row in range(1,6):
        zz=2.45*row/6; yy=base+2.5+1.45*(1-row/6)
        for side in (-1,1):
            for col in range(9):
                xx=-2.7+col*.66+(row%2)*.12
                rod((xx,yy+.018,side*zz),(xx,yy-.20,side*(zz+.34)),
                    .018,'wood' if stilt else 'tile',5)

    for x in (-1.7,-1.25): pot(x,base+.10,2.15,.16)
def roman():
    box(0,.12,0,12.4,.24,7.5,'stone')
    box(0,2.05,-.65,11.8,3.9,5.7,'plaster')
    for z in (-3.52,2.24):
        box(0,.52,z,11.8,.22,.11,'brick')
    roof(12.6,7.9,4.05,1.5,'tile')
    for x in [-5,-3,-1,1,3,5]:
        box(x,.34,3.1,.65,.25,.65,'light')
        rod((x,.45,3.1),(x,3.65,3.1),.22,'light',12,.19)
        box(x,3.73,3.1,.58,.24,.58,'stone')
        rod((x,.47,3.1),(x,.60,3.1),.29,'stone',12)
        rod((x,3.43,3.1),(x,3.57,3.1),.26,'light',12)
    box(0,3.98,3.12,12.3,.28,.8,'light')
    for x in (-4,-2,2,4):
        box(x,1.9,2.23,.9,1.2,.09,'dark')
        box(x,1.25,2.27,1.14,.15,.2,'stone')
    box(0,1.3,2.25,1.3,2.6,.12,'wood')
    for x in (-4.2,4.2): pot(x,.25,3.65)
    for x in range(-5,6):
        box(x,3.86,3.56,.12,.14,.12,'brick')
def church(tower):
    h=6.2 if tower else 5.2
    box(0,.15,0,12.5,.3,7.5,'stone')
    box(0,h/2+.2,0,11.5,h,6.8,'stone')
    roof(12.4,7.6,h+.2,2,'tile')
    box(0,1.55,3.44,1.7,2.8,.12,'wood')
    voussoirs(0,2.65,3.56,.86,.27,.25,'light')
    arch(0,2.65,3.53,1.16,.075,'stone')
    for x in (-1,1): box(x,1.45,3.52,.23,2.5,.22,'light')
    for x in (-3.7,3.7):
        box(x,3.35,3.45,.75,1.45,.10,'dark')
        arch(x,4.02,3.52,.44,.12,'light')
    if tower:
        round_window(0,4.78,3.57,.70)
        for x in (-5.35,-2.15,2.15,5.35):
            box(x,3.15,3.48,.24,5.7,.22,'light')
            box(x,.55,3.52,.46,.38,.34,'stone')
        for x in (-4.65,-3.65,-2.65,2.65,3.65,4.65):
            voussoirs(x,5.55,3.55,.29,.12,.17,'light',9)
            box(x,5.19,3.51,.10,.65,.16,'stone')
        for y in (1.0,2.0,3.0,4.0,5.0,6.0):
            box(0,y,-3.43,11.4,.065,.09,'brick')
    else:
        # A modest early church, with a small opening and plain facade.
        rod((0,4.45,3.42),(0,4.45,3.58),.32,'dark',16)
        voussoirs(0,4.45,3.6,.32,.13,.12,'light',11)
    if tower:
        box(-5.3,4.8,-1.6,2.8,9.6,2.8,'brick')
        for x in (-6.05,-4.55):
            box(x,8.5,-.17,.54,1.2,.12,'dark')
            arch(x,9.0,-.08,.32,.10,'light')
        box(-5.3,9.65,-1.6,3.2,.25,3.2,'light')
        rod((-5.3,9.8,-1.6),(-5.3,11.5,-1.6),2.1,'tile',4,0)
def shop(style):
    modern=style in ('fifties','seventies','nineties','future')
    wall={'ottocento':'plaster','fifties':'cream','seventies':'orange',
          'nineties':'pink','future':'light'}[style]
    box(0,.1,0,9,.2,6.8,'stone')
    box(0,3.5,0,8.5,6.8,6.2,wall)
    if style=='ottocento':
        roof(9,6.8,6.9,1.3,'tile')
        for y in (.45,.85,1.25,1.65,2.05,2.45):
            for x in (-4.05,4.05): box(x,y,3.16,.34,.32,.16,'stone')
        for x in (-2.9,-1.45,0,1.45,2.9):
            voussoirs(x,5.68,3.23,.43,.13,.13,'light',9)
        for y in (3.72,6.72,6.93):
            box(0,y,3.24,8.85,.13,.34,'light')
        for x in (-3.8,-2.18,-.72,.72,2.18,3.8):
            box(x,5.15,3.15,.12,2.5,.15,'stone')
    else:
        box(0,6.95,0,9,.25,6.7,'stone')
    for x in (-2.9,-1.45,0,1.45,2.9):
        box(x,4.95,3.14,.92,1.55,.1,'glass')
        box(x,4.15,3.23,1.14,.13,.25,'light')
        if style=='ottocento':
            for dx in (-.6,.6): box(x+dx,4.95,3.18,.2,1.6,.13,'green')
    for x in (-2.55,2.55):
        box(x,1.55,3.15,2.5,2.55,.12,'glass')
        for dx in (-1.25,0,1.25): box(x+dx,1.55,3.24,.09,2.6,.12,'wood')
    box(0,1.32,3.18,1.2,2.4,.12,'wood')
    box(0,2.95,3.24,8,.52,.18,{'ottocento':'wood','fifties':'green',
        'seventies':'red','nineties':'blue','future':'solar'}[style])
    lettering({'ottocento':'CAFFE','fifties':'CAFFE','seventies':'CINEMA',
               'nineties':'VIDEO','future':'GIARDINO'}[style],0,2.78,3.345,.34,'cream')
    if style=='fifties':
        for x in (-3.4,-2.7,-2,-1.3,1.3,2,2.7,3.4):
            box(x,.42,3.25,.58,.38,.12,'green')
        box(0,2.55,3.44,8.1,.12,.65,'cream')
    if style in ('seventies','nineties'):
        box(0,2.7,3.65,8.2,.14,.95,'orange' if style=='seventies' else 'blue')
        for x in range(-3,4):
            box(x,1.55,3.28,.45,.65,.06,['red','cream','green'][x%3])
        if style=='seventies':
            for i in range(17):
                rod((-3.8+i*.475,2.64,4.12),(-3.8+i*.475,2.64,4.16),.055,'light',8)
        else:
            for x in (-3.3,-2.8,-2.3,-1.8,1.8,2.3,2.8,3.3):
                for y in (.9,1.4,1.9):
                    box(x,y,3.29,.34,.32,.05,'cream')
                    box(x,y+.04,3.32,.22,.12,.03,'blue')
    if style=='fifties':
        rod((3.5,7,0),(3.5,8.6,0),.04,'steel')
        box(3.5,8.3,0,1.2,.05,.05,'steel')
    if style=='future':
        box(0,7.25,0,7.6,.45,5.5,'leaf')
        for x in (-2.5,0,2.5):
            box(x,7.65,0,1.9,.16,3.3,'solar')
            for z in (-1.1,0,1.1): box(x,7.745,z,1.82,.025,.035,'steel')
            box(x,7.745,0,.035,.025,3.2,'steel')
        for x in (-3.4,3.4):
            box(x,7.65,2.35,.65,.5,.65,'stone')
            rod((x,7.9,2.35),(x,8.55,2.35),.29,'leaf',8,.12)
def domus():
    box(0,.1,0,7,.2,6,'stone')
    for x in (-3,3):
        box(x,1.9,0,1,3.6,5.8,'plaster')
    box(0,1.9,-2.5,5,3.6,1,'plaster')
    box(0,1.9,2.5,5,3.6,1,'plaster')
    box(0,1.95,3.04,1.2,2.5,.10,'wood')
    # Sloping tiled roofs surround the open atrium.
    outer=[(-3.65,3.8,-3.15),(3.65,3.8,-3.15),(3.65,3.8,3.15),(-3.65,3.8,3.15)]
    inner=[(-1.95,4.35,-1.55),(1.95,4.35,-1.55),(1.95,4.35,1.55),(-1.95,4.35,1.55)]
    emit(outer+inner,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'tile')
    for i in range(4):
        rod(inner[i],inner[(i+1)%4],.08,'clay')
    for x in (-2.15,2.15):
        box(x,2.55,3.035,.74,.72,.10,'dark')
        box(x,2.95,3.10,.96,.14,.18,'light')
        box(x,2.14,3.10,.96,.13,.18,'stone')
    box(0,2.68,3.12,1.52,.23,.22,'light')
    for x in (-.72,.72): box(x,1.35,3.13,.19,2.6,.19,'stone')
    for z in (-3.03,3.03):
        box(0,.55,z,6.8,.22,.11,'brick')
        box(0,3.62,z,7,.15,.17,'light')
    for x in (-1.9,1.9):
        for z in (-1.5,1.5):
            rod((x,.28,z),(x,3.6,z),.14,'light',10,.11)
            box(x,3.58,z,.42,.18,.42,'stone')
    box(0,.23,0,3.8,.12,3.3,'light')
    for x in range(-3,4):
        for z in range(-2,3):
            box(x*.45,.31,z*.45,.33,.06,.33,'clay' if (x+z)%2 else 'bronze')

def cottage():
    box(0,.1,0,6.6,.2,5.4,'stone')
    box(0,1.5,0,6.2,2.8,5,'plaster')
    roof(6.9,5.7,2.9,1.7,'tile')
    box(0,1.15,2.55,1,2.2,.12,'wood')
    for x in (-2,2):
        box(x,1.8,2.54,.8,1,.1,'dark')
        arch(x,2.25,2.62,.45,.10,'stone')
        box(x,1.27,2.65,1.1,.14,.26,'stone')

def early_cottage():
    box(0,.15,0,6.6,.3,5.4,'stone')
    box(0,1.55,0,6.2,2.6,5,'plaster')
    for x in (-3,-1.15,1.15,3):
        box(x,1.55,2.53,.18,2.65,.18,'beam')
    box(0,2.78,2.54,6.3,.19,.2,'wood')
    box(0,1.3,2.57,1.1,2.2,.12,'wood')
    for x in (-2.05,2.05):
        box(x,1.8,2.55,.72,.92,.1,'dark')
        box(x,1.32,2.62,.92,.13,.2,'stone')
    roof(6.9,5.7,2.9,1.7,'tile')

def vessel():
    pot(0,0,0,.4)
    rod((0,.34,0),(0,.57,0),.19,'clay',14,.13)
    for x in (-.22,.22):
        rod((x,.31,0),(x*1.35,.49,0),.055,'clay')
        rod((x*1.35,.49,0),(x*.6,.55,0),.055,'clay')

def well():
    rod((0,0,0),(0,.85,0),1,'stone',12)
    rod((0,.86,0),(0,.94,0),.74,'dark',12)
    for x in (-.8,.8): box(x,1.55,0,.18,2.1,.18,'wood')
    roof(2.5,1.9,2.6,.65,'tile')

def booth():
    box(0,.09,0,1.15,.18,1.1,'stone')
    box(0,1.25,0,1.02,2.3,.96,'red')
    box(0,1.42,.49,.78,1.5,.04,'glass')
    for x in (-.4,0,.4): box(x,1.42,.52,.06,1.6,.06,'red')
    box(0,2.46,0,1.18,.18,1.13,'red')

def arcade():
    box(0,.1,0,.92,.2,.9,'dark')
    box(0,.75,0,.85,1.3,.75,'blue')
    box(0,1.55,-.10,.88,.68,.59,'dark')
    box(0,1.59,.205,.67,.47,.06,'glass')
    box(0,1.22,.30,.95,.15,.57,'red')
    rod((-.22,1.3,.36),(-.22,1.48,.36),.035,'steel')
    rod((-.22,1.46,.36),(-.22,1.55,.36),.08,'red')
    for x in (.06,.21,.36):
        rod((x,1.30,.38),(x,1.35,.38),.052,'orange')
    box(0,1.96,.04,.96,.25,.73,'orange')
    box(0,.7,.39,.2,.28,.05,'steel')
    box(0,.76,.42,.12,.035,.03,'dark')

def finish(name, index):
    global verts,faces,indices
    root=bpy.data.objects.new('hist_'+name,None)
    bpy.context.collection.objects.link(root)
    root.location=xyz(((index%4)*19,0,(index//4)*17))
    root.empty_display_size=.3
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces); mesh.update()
    obj=bpy.data.objects.new(name+'_mesh',mesh)
    bpy.context.collection.objects.link(obj); obj.parent=root
    mesh.materials.append(paint)
    color=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
    pigments=list(materials.values())
    for poly,mi in zip(mesh.polygons,indices):
        for loop in poly.loop_indices:
            color.data[loop].color=pigments[mi].diffuse_color
    mesh.color_attributes.active_color=color
    bevel=obj.modifiers.new('Hand finished edges','BEVEL')
    bevel.width=.018; bevel.segments=1; bevel.limit_method='ANGLE'
    normal=obj.modifiers.new('Weighted corners','WEIGHTED_NORMAL')
    normal.keep_sharp=True
    verts=[]; faces=[]; indices=[]

models=[
 ('bronze_hut',lambda:hut(True)),('iron_hut',lambda:hut(False)),
 ('roman_portico',roman),('donnino_church',lambda:church(False)),
 ('medieval_church',lambda:church(True)),('roman_domus',domus),
 ('ottocento_shop',lambda:shop('ottocento')),('fifties_shop',lambda:shop('fifties')),
 ('seventies_shop',lambda:shop('seventies')),('nineties_shop',lambda:shop('nineties')),
 ('future_hall',lambda:shop('future')),
 ('medieval_cottage',cottage),('donnino_cottage',early_cottage),
 ('roman_amphora',vessel),('medieval_well',well),('nineties_booth',booth),('eighties_arcade',arcade)]
for i,(name,build) in enumerate(models):
    build(); finish(name,i)
os.makedirs('art',exist_ok=True); os.makedirs('public/models',exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/historical-eras.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/models/historical-eras.glb'),
    export_format='GLB',export_yup=True,export_apply=True)
