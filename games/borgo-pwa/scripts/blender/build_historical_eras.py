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
 'pink':0xb88b8a, 'white':0xe9e1d1,
 'skin':0xb9805b, 'skinlight':0xd2a17a, 'hair':0x49332a, 'linen':0xc9b58e, 'cloth':0x697a65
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
 'H':['10001','10001','10001','11111','10001','10001','10001'],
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
        # Romanesque façade studies: carved portal, blind arcades and relief panels.
        for x in (-1.68,1.68):
            rod((x,.28,3.64),(x,2.77,3.64),.12,'light',10,.10)
            box(x,2.76,3.64,.35,.19,.36,'stone')
        for x in (-4.65,-3.65,-2.65,2.65,3.65,4.65):
            box(x,2.25,3.49,.62,1.05,.14,'stone')
            box(x,2.25,3.58,.44,.78,.08,'light')
        for x in (-4.8,-3.6,-2.4,2.4,3.6,4.8):
            voussoirs(x,3.95,3.59,.43,.12,.17,'light',9)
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

# Additional period architecture and street objects. All models use game-space
# coordinates and share the vertex-pigment material used by the original library.
def raised_store():
    for x in (-2.3,0,2.3):
        for z in (-1.6,1.6):
            rod((x,0,z),(x,1.15,z),.17,'beam')
    box(0,1.08,0,5.7,.22,4.4,'wood')
    box(0,2.25,-.4,4.8,2.2,3.3,'reed')
    for x in (-2.35,-1.15,0,1.15,2.35):
        box(x,2.25,1.27,.13,2.25,.13,'beam')
    for y in (1.5,1.9,2.3,2.7,3.1):
        box(0,y,1.28,4.8,.035,.045,'wood')
    roof(6.1,4.8,3.4,1.5,'reed')
    for x in (-2.6,2.6):
        rod((x,1.15,2),(x,3.45,2),.12,'wood')
    for i in range(7):
        box(0,1.06-i*.16,2.25+i*.27,1.3,.12,.3,'wood')

def round_workshop():
    rod((0,.1,0),(0,2.5,0),2.65,'clay',20)
    rod((0,2.5,0),(0,4.1,0),3.05,'reed',20,.27)
    for i in range(18):
        a=2*pi*i/18
        rod((3.0*cos(a),2.52,3.0*sin(a)),(.3*cos(a),4.09,.3*sin(a)),.045,'wood',6)
    box(0,1.12,2.63,1.05,2.12,.13,'beam')
    for x in (-1.5,1.5): box(x,1.4,2.15,.45,.6,.18,'dark')

def roman_taberna():
    box(0,.1,0,7.4,.2,6,'stone')
    box(0,1.9,-.85,7,3.6,3.9,'plaster')
    roof(7.7,6.1,3.7,1.3,'tile')
    for x in (-3,-1,1,3):
        rod((x,.2,2.55),(x,3.65,2.55),.18,'light',12,.15)
        box(x,3.58,2.55,.47,.2,.47,'stone')
    box(0,3.63,2.55,7.4,.22,.55,'light')
    for x in (-2.1,2.1):
        box(x,1.0,1.13,1.65,1.6,.15,'dark')
        box(x,.57,1.38,1.7,.65,.55,'brick')
        box(x,.93,1.38,1.85,.13,.65,'stone')
    box(0,1.3,1.14,1.15,2.6,.12,'wood')

def pilgrim_house():
    cottage()
    for x in (-2.65,0,2.65):
        box(x,1.25,3.1,.24,2.5,.24,'wood')
    box(0,2.45,3.1,6.4,.21,.23,'beam')
    box(0,2.7,2.8,6.7,.18,1.65,'tile')
    for x in (-2.65,2.65):
        rod((x,.3,3.1),(x*.70,2.4,3.1),.065,'wood',8)

def timber_hall():
    box(0,.12,0,7.3,.24,5.9,'stone')
    box(0,2.2,-.25,6.9,4.2,5.1,'plaster')
    roof(7.6,6.1,4.3,1.7,'tile')
    for x in (-3.35,-1.1,1.1,3.35):
        box(x,2.2,2.33,.16,4.15,.16,'beam')
    for y in (.4,2.3,4.15): box(0,y,2.35,7,.16,.18,'wood')
    for x in (-2.2,2.2):
        rod((x-.9,2.4,2.42),(x+.9,4.05,2.42),.07,'beam')
        box(x,1.45,2.36,.8,1.2,.12,'dark')
        voussoirs(x,1.99,2.44,.41,.13,.15,'light',9)
    box(0,1.1,2.4,1.2,2.2,.13,'wood')

def arcade_palazzo():
    shop('ottocento')
    for x in (-3.3,-1.65,0,1.65,3.3):
        box(x,2.68,3.35,.20,.42,.27,'light')
    box(0,7.12,0,9.3,.19,7.0,'stone')
    for x in (-3.6,3.6):
        box(x,7.6,-1,.55,.9,.55,'brick')

def postwar_bar():
    shop('fifties')
    for x in (-3.65,-2.8,-1.95,1.95,2.8,3.65):
        box(x,.45,3.25,.63,.40,.12,'blue')
    box(0,2.48,3.72,8.4,.13,1.25,'cream')
    for x in (-3.9,3.9): rod((x,1.9,3.24),(x,2.46,4.23),.045,'steel')

def cinema():
    shop('seventies')
    box(0,3.3,3.55,8.35,.85,.7,'red')
    lettering('CINEMA',0,3.06,3.91,.54,'cream')
    for x in (-3.8,3.8):
        box(x,1.55,3.32,.48,1.58,.15,'orange')
        box(x,1.55,3.42,.34,1.25,.04,'blue')
    for i in range(20):
        x=-3.9+i*.41
        rod((x,2.83,4.09),(x,2.83,4.15),.065,'light',8)

def video_shop():
    shop('nineties')
    box(0,3.27,3.48,8.35,.72,.44,'blue')
    lettering('VIDEO',0,3.02,3.72,.49,'cream')
    for x in (-3,-2.5,-2,2,2.5,3):
        for y in (.85,1.35,1.85):
            box(x,y,3.34,.38,.38,.08,['red','cream','green'][int(abs(x)*2)%3])

def garden_hall():
    shop('future')
    for x in (-3.3,3.3):
        box(x,7.5,0,.7,.5,4.5,'stone')
        for z in (-1.6,0,1.6):
            rod((x,7.7,z),(x,8.6,z),.07,'wood')
            rod((x,8.1,z),(x,9.0,z),.56,'leaf',9,.12)
    box(0,3.3,3.55,8.2,.18,.9,'solar')

def bridge(wooden):
    if wooden:
        for i in range(20):
            box(-4.75+i*.5,.1,0,.47,.20,5.8,'wood' if i%3 else 'beam')
        for z in (-2.7,2.7):
            for x in (-4.5,-2.25,0,2.25,4.5):
                rod((x,0,z),(x,1.1,z),.12,'beam')
            rod((-4.7,1.02,z),(4.7,1.02,z),.095,'wood')
    else:
        for i in range(20):
            box(-4.75+i*.5,.12,0,.48,.24,5.8,'stone' if i%3 else 'light')
        for z in (-2.72,2.72):
            box(0,.50,z,10,.76,.35,'stone')
            box(0,.91,z,10,.14,.46,'light')
        for x in (-3.8,0,3.8):
            box(x,-.45,0,.8,.9,5.5,'stone')

def kiln():
    rod((0,0,0),(0,.2,0),1.25,'stone',18)
    rod((0,.2,0),(0,1.55,0),1.08,'clay',20,.75)
    rod((0,1.55,0),(0,1.8,0),.78,'brick',20,.6)
    box(0,.63,1.0,.62,.75,.22,'dark')
    voussoirs(0,.96,1.1,.32,.16,.18,'brick',10)

def milestone():
    rod((0,0,0),(0,.18,0),.54,'stone',12)
    rod((0,.18,0),(0,1.55,0),.36,'light',12,.32)
    rod((0,1.55,0),(0,1.78,0),.32,'light',12,.18)
    for y in (.9,1.1,1.3): box(0,y,.32,.30,.035,.04,'stone')

def gas_lamp():
    rod((0,0,0),(0,.18,0),.38,'steel',12)
    rod((0,.18,0),(0,.65,0),.23,'dark',12,.12)
    rod((0,.65,0),(0,3.15,0),.10,'dark',10,.055)
    box(0,3.19,0,.52,.12,.52,'steel')
    box(0,3.52,0,.39,.56,.39,'cream')
    for x in (-.21,.21):
        for z in (-.21,.21): box(x,3.52,z,.045,.60,.045,'dark')
    rod((0,3.83,0),(0,4.08,0),.4,'dark',4,.08)

def bicycle():
    for x in (-.63,.63):
        wheel_ring(x,.37,0,.35,.035,'dark')
        rod((x,.37,-.05),(x,.37,.05),.07,'steel',10)
        for i in range(8):
            a=2*pi*i/8
            rod((x,.37,.06),(x+.32*cos(a),.37+.32*sin(a),.02),.012,'cream',5)
    pts=[(-.63,.37,0),(-.22,.93,0),(.07,.37,0),(.43,.91,0),(.63,.37,0)]
    for a,b in ((0,1),(1,2),(2,0),(1,3),(3,2),(3,4)):
        rod(pts[a],pts[b],.035,'green',7)
    box(-.22,1.0,0,.30,.09,.19,'dark')
    rod((.43,.91,0),(.43,1.15,0),.035,'steel')
    rod((.43,1.15,-.25),(.43,1.15,.25),.035,'steel')

def scooter():
    for x in (-.62,.62):
        rod((x,.29,-.12),(x,.29,.12),.28,'dark',14)
        rod((x,.29,-.14),(x,.29,.14),.15,'steel',12)
    box(-.26,.53,0,.73,.47,.47,'orange')
    box(-.27,.81,0,.67,.15,.43,'dark')
    box(.11,.29,0,.83,.11,.45,'cream')
    box(.44,.67,0,.15,.75,.45,'orange')
    rod((.48,.35,0),(.47,1.16,0),.05,'steel')
    rod((.47,1.16,-.29),(.47,1.16,.29),.045,'steel')
    rod((.51,1.10,0),(.65,1.10,0),.13,'cream',12)

def video_rack():
    box(0,.1,0,1.65,.2,.63,'dark')
    for x in (-.76,.76): box(x,1.08,0,.12,2,.56,'blue')
    for y in (.3,.76,1.22,1.68,2.08):
        box(0,y,0,1.6,.08,.56,'wood')
    for y in (.52,.98,1.44,1.87):
        for i in range(8):
            x=-.64+i*.18
            box(x,y,.10,.14,.33,.24,['red','blue','cream','green'][i%4])
            box(x,y+.045,.225,.10,.15,.02,'light')

def solar_tree():
    rod((0,0,0),(0,.18,0),.85,'stone',16)
    rod((0,.18,0),(0,2.9,0),.14,'steel',12,.085)
    for i in range(5):
        a=2*pi*i/5; x=1.15*cos(a); z=1.15*sin(a)
        rod((0,2.1,0),(x,2.95,z),.065,'steel')
        box(x,3.06,z,.89,.12,1.05,'solar')
        for dx in (-.28,0,.28): box(x+dx,3.13,z,.018,.018,.99,'steel')
        box(x,3.13,z,.85,.018,.025,'steel')

def wheel_ring(x,y,z,r,thick,mat):
    for i in range(24):
        a,b=2*pi*i/24,2*pi*(i+1)/24
        rod((x+r*cos(a),y+r*sin(a),z),(x+r*cos(b),y+r*sin(b),z),thick,mat,6)

def carriage():
    for x in (-1.0,1.0):
        for z in (-.77,.77):
            wheel_ring(x,.46,z,.42,.045,'dark')
            rod((x,.46,z-.07),(x,.46,z+.07),.10,'bronze',10)
            for i in range(8):
                a=2*pi*i/8
                rod((x,.46,z),(x+.39*cos(a),.46+.39*sin(a),z),.025,'wood',6)
    box(0,.82,0,2.7,.19,1.5,'beam')
    box(.2,1.24,0,1.72,.75,1.38,'wood')
    box(.2,1.64,0,1.82,.12,1.46,'dark')
    for z in (-.70,.70):
        box(.2,1.82,z,1.55,.33,.06,'glass')
        for x in (-.58,.2,.98): box(x,1.81,z,.075,.42,.10,'wood')
    box(.2,2.03,0,1.95,.16,1.52,'dark')
    for z in (-.42,.42): rod((1.1,.69,z),(2.55,.62,z),.055,'wood')

def weaving_rack():
    for x in (-.8,.8): box(x,1.0,0,.13,2,.15,'beam')
    for y in (.22,1.88): box(0,y,0,1.8,.13,.16,'wood')
    for i in range(12):
        x=-.68+i*.124
        rod((x,.28,0),(x,1.82,0),.012,'reed',5)
    box(0,.98,0,1.6,.12,.19,'wood')

def eighties_fascia():
    box(0,0,0,5.4,.62,.22,'blue')
    for y in (-.25,.25): box(0,y,.13,5.22,.045,.04,'orange')
    lettering('SALA GIOCHI',0,-.18,.15,.37,'cream')
    for x in (-2.52,2.52):
        box(x,0,.15,.12,.35,.035,'red')

def theatre():
    box(0,.15,0,15,.3,9,'stone')
    box(0,3.8,-.7,14,7.3,6.6,'plaster')
    roof(14.8,8.2,7.5,1.6,'tile')
    for x in (-5.9,-3.5,-1.2,1.2,3.5,5.9):
        box(x,.42,3.85,.85,.30,.85,'light')
        rod((x,.57,3.85),(x,5.5,3.85),.29,'light',14,.24)
        box(x,5.52,3.85,.76,.25,.76,'stone')
    box(0,5.78,3.85,14.4,.42,1.05,'light')
    box(0,6.18,3.85,14.7,.22,1.15,'stone')
    panel([(-6.9,6.3,4.39),(6.9,6.3,4.39),(0,8.35,4.39)],'light')
    for x in (-6.9,6.9): rod((x,6.3,4.45),(0,8.35,4.45),.13,'stone')
    round_window(0,6.95,4.42,.34)
    for x in (-4.7,-2.35,0,2.35,4.7):
        box(x,1.85,2.63,1.3,3.0,.13,'wood')
        voussoirs(x,3.25,2.73,.65,.17,.18,'light',11)
    for x in (-5.8,5.8):
        box(x,4.6,2.63,1.2,1.4,.1,'glass')
        box(x,3.86,2.72,1.5,.15,.25,'stone')
    for i in range(3): box(0,.05+i*.07,4.75-i*.22,14.8,.12,1.1,'stone')

def postwar_station():
    box(0,.12,0,13,.24,7,'stone')
    box(0,2.4,-.2,12.5,4.6,6.2,'cream')
    box(0,4.8,0,13,.27,7,'stone')
    box(0,2.45,3.12,12,2.55,.12,'glass')
    for x in range(-5,6):
        box(x,2.45,3.22,.09,2.65,.15,'steel')
    box(0,3.8,3.7,12.8,.16,1.3,'green')
    box(-4,5.5,0,2.1,1.4,2.1,'light')
    rod((-4,5.55,1.04),(-4,5.55,1.13),.70,'dark',20)
    rod((-4,5.55,1.13),(-4,5.55,1.16),.58,'cream',20)
    box(-4,5.79,1.19,.06,.5,.04,'dark')
    box(-3.8,5.55,1.19,.42,.05,.04,'dark')

# Small period furnishings, built as independent editable roots.
def fishing_dryer():
    for x in (-.8,.8):
        rod((x,0,0),(x,1.9,0),.075,'wood',8)
        rod((x,.2,-.4),(x,.9,0),.045,'beam',7)
    rod((-.9,1.85,0),(.9,1.85,0),.065,'wood',8)
    for i in range(10):
        x=-.76+i*1.52/9
        rod((x,1.8,0),(x,.8,.03),.012,'reed',5)
    for i in range(7):
        y=.8+i/6
        rod((-.76,y,.02),(.76,y,.02),.012,'reed',5)

def iron_market():
    for x in (-1,1):
        for z in (-.65,.65): rod((x,0,z),(x,2.1,z),.07,'wood',8)
    box(0,.82,0,2.15,.12,1.4,'wood')
    box(0,2.13,0,2.4,.09,1.65,'reed')
    for x in (-.7,0,.7):
        rod((x,.9,0),(x,1.1,0),.2,'clay',10,.14)

def roman_fountain():
    rod((0,.03,0),(0,.2,0),.95,'stone',24)
    rod((0,.2,0),(0,.68,0),.82,'light',24)
    rod((0,.68,0),(0,.72,0),.68,'glass',24)
    rod((0,.72,0),(0,1.45,0),.19,'stone',12,.12)
    box(0,1.46,0,.5,.18,.5,'light')

def pilgrim_marker():
    box(0,.12,0,.95,.24,.95,'stone')
    box(0,.37,0,.7,.27,.7,'light')
    rod((0,.5,0),(0,1.65,0),.21,'stone',8,.15)
    box(0,1.87,0,.17,.55,.18,'light')
    box(0,1.93,0,.65,.16,.18,'light')

def medieval_stall():
    for x in (-1.1,1.1):
        for z in (-.7,.7): rod((x,0,z),(x,2.1,z),.07,'wood',8)
    box(0,.87,0,2.35,.14,1.5,'wood')
    box(0,2.16,0,2.55,.12,1.7,'red')
    for x in (-.8,-.4,0,.4,.8):
        rod((x,.95,0),(x,1.11,0),.14,'clay',8,.18)

def news_kiosk():
    box(0,.12,0,1.7,.24,1.25,'stone')
    box(0,.8,0,1.5,1.3,1.05,'green')
    for x in (-.5,0,.5):
        box(x,1.23,.54,.42,.55,.06,'cream')
        for y in (1.13,1.24,1.35): box(x,y,.58,.31,.025,.02,'dark')
    box(0,1.95,0,1.85,.2,1.4,'green')
    box(0,2.1,0,1.55,.15,1.15,'bronze')

def phone_booth():
    box(0,.09,0,1.05,.18,1.05,'stone')
    for x in (-.45,.45):
        for z in (-.45,.45): box(x,1.12,z,.09,2.1,.09,'steel')
    box(0,2.23,0,1.08,.2,1.08,'red')
    box(0,1.15,-.43,.8,1.9,.05,'glass')
    box(0,1.43,-.33,.46,.58,.19,'green')
    rod((-.16,1.5,-.2),(.16,1.5,-.2),.055,'dark',8)

def vending():
    box(0,.12,0,1.0,.24,.7,'steel')
    box(0,1.04,0,.9,1.85,.62,'orange')
    box(-.12,1.28,.32,.54,1.05,.035,'glass')
    for x in (-.27,-.02):
        for y in (.92,1.22,1.52): box(x,y,.35,.13,.22,.05,'cream')
    box(.32,1.3,.33,.13,.42,.06,'steel')
    box(0,.47,.33,.55,.16,.05,'dark')

def cash_machine():
    box(0,.1,0,1.0,.2,.7,'stone')
    box(0,1.02,0,.82,1.8,.57,'steel')
    box(0,1.5,.30,.62,.48,.06,'dark')
    box(0,1.52,.34,.49,.33,.04,'solar')
    box(0,1.12,.36,.48,.09,.18,'dark')
    for x in (-.14,0,.14):
        for y in (.97,1.05): box(x,y,.37,.075,.05,.04,'light')
    box(0,.72,.3,.38,.07,.07,'dark')

def solar_bench():
    for x in (-.8,.8):
        box(x,.25,0,.16,.5,.7,'steel')
    box(0,.52,0,2.15,.14,.8,'light')
    box(0,.87,-.37,2.15,.62,.12,'green')
    box(0,1.2,-.37,2.2,.09,.22,'solar')
    for x in (-.9,-.45,0,.45,.9):
        box(x,.88,-.295,.025,.48,.03,'light')

models=[
 ('bronze_hut',lambda:hut(True)),('iron_hut',lambda:hut(False)),
 ('roman_portico',roman),('donnino_church',lambda:church(False)),
 ('medieval_church',lambda:church(True)),('roman_domus',domus),
 ('ottocento_shop',lambda:shop('ottocento')),('fifties_shop',lambda:shop('fifties')),
 ('seventies_shop',lambda:shop('seventies')),('nineties_shop',lambda:shop('nineties')),
 ('future_hall',lambda:shop('future')),
 ('medieval_cottage',cottage),('donnino_cottage',early_cottage),
 ('roman_amphora',vessel),('medieval_well',well),('nineties_booth',booth),('eighties_arcade',arcade),
 ('bronze_store',raised_store),('iron_workshop',round_workshop),
 ('roman_taberna',roman_taberna),('donnino_hospice',pilgrim_house),
 ('medieval_hall',timber_hall),('ottocento_palazzo',arcade_palazzo),
 ('fifties_bar',postwar_bar),('seventies_cinema',cinema),
 ('nineties_video',video_shop),('future_garden',garden_hall),
 ('roman_bridge',lambda:bridge(False)),('timber_bridge',lambda:bridge(True)),
 ('iron_kiln',kiln),('roman_milestone',milestone),('gas_lamp',gas_lamp),
 ('fifties_bicycle',bicycle),('seventies_scooter',scooter),
 ('nineties_rack',video_rack),('future_solar_tree',solar_tree),
 ('eighties_scooter',scooter),('eighties_video',video_rack),
 ('ottocento_carriage',carriage),('bronze_loom',weaving_rack),
 ('eighties_fascia',eighties_fascia),('ottocento_theatre',theatre),
 ('fifties_station',postwar_station),
 ('bronze_fishing_dryer',fishing_dryer),('iron_market',iron_market),
 ('roman_fountain',roman_fountain),('donnino_marker',pilgrim_marker),
 ('medieval_stall',medieval_stall),('ottocento_kiosk',news_kiosk),
 ('fifties_phone',phone_booth),('seventies_vending',vending),
 ('nineties_atm',cash_machine),('future_bench',solar_bench)]
for i,(name,build) in enumerate(models):
    build(); finish(name,i)
# Articulated figures. Each joint has a single vertex-painted mesh, and the
# pivots are exported as named empties for the runtime walk cycle.
def ellipsoid(x,y,z,rx,ry,rz,mat):
    v=[]
    for j in range(7):
        a=pi*j/6
        for i in range(12):
            b=2*pi*i/12
            v.append((x+rx*sin(a)*cos(b),y+ry*cos(a),z+rz*sin(a)*sin(b)))
    f=[(j*12+i,j*12+(i+1)%12,(j+1)*12+(i+1)%12,(j+1)*12+i)
       for j in range(6) for i in range(12)]
    emit(v,f,mat)

def person(style,index,variant=False):
    global verts,faces,indices
    tag=style+('_alt' if variant else '')
    root=bpy.data.objects.new('hist_person_'+tag,None)
    bpy.context.collection.objects.link(root)
    root.location=xyz(((index%4)*19,0,(index//4)*17))
    outfits={
      'bronze':('linen','wood','reed'), 'iron':('cloth','wood','linen'),
      'roman':('cream','red','bronze'), 'donnino':('linen','beam','stone'),
      'medieval':('green','wood','linen'), 'ottocento':('dark','wood','cream'),
      'fifties':('blue','dark','cream'), 'seventies':('orange','wood','cream'),
      'eighties':('blue','red','orange'),
      'nineties':('green','dark','pink'), 'future':('white','blue','leaf')
    }
    cloth,trim,accent=outfits[style]
    if variant:
        cloth,trim,accent={
          'bronze':('reed','wood','clay'),'iron':('brick','linen','wood'),
          'roman':('linen','bronze','red'),'donnino':('stone','wood','linen'),
          'medieval':('blue','linen','wood'),'ottocento':('green','dark','pink'),
          'fifties':('pink','cream','green'),'seventies':('green','cream','orange'),
          'eighties':('pink','blue','cream'),'nineties':('blue','dark','orange'),
          'future':('leaf','white','solar')
        }[style]
    pivots={}
    def part(label,pivot,parent,parentpivot,build):
        global verts,faces,indices
        joint=bpy.data.objects.new('p_'+tag+'_'+label,None)
        bpy.context.collection.objects.link(joint); joint.parent=parent
        joint.location=Vector(xyz(pivot))-Vector(xyz(parentpivot))
        build()
        mesh=bpy.data.meshes.new(style+'_'+label)
        offset=Vector(xyz(pivot))
        mesh.from_pydata([Vector(v)-offset for v in verts],[],faces);mesh.update()
        obj=bpy.data.objects.new(style+'_'+label+'_mesh',mesh)
        bpy.context.collection.objects.link(obj);obj.parent=joint
        mesh.materials.append(paint)
        col=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
        pigments=list(materials.values())
        for poly,mi in zip(mesh.polygons,indices):
            for loop in poly.loop_indices: col.data[loop].color=pigments[mi].diffuse_color
        mesh.color_attributes.active_color=col
        verts=[];faces=[];indices=[]
        return joint
    def body():
        ellipsoid(0,1.17,0,.235,.30,.145,cloth)
        rod((0,.94,0),(0,1.03,0),.19,trim,12,.18)
        if style in ('bronze','iron','roman','donnino','medieval'):
            rod((0,.69,0),(0,.96,0),.245,cloth,12,.18)
            rod((0,.70,0),(0,.74,0),.245,accent,12)
        else:
            box(0,1.18,.13,.035,.43,.045,accent)
            box(0,1.34,.14,.12,.08,.04,accent)
        rod((0,1.40,0),(0,1.51,0),.075,'skin',10)
        if style in ('donnino','medieval'):
            box(0,1.26,-.14,.36,.43,.10,trim)
        if variant:
            rod((0,.55,0),(0,.97,0),.30,cloth,12,.18)
            rod((0,.55,0),(0,.59,0),.30,accent,12)
        if style=='future':
            box(0,1.25,-.16,.27,.39,.17,accent)
    torso=part('body',(0,.93,0),root,(0,0,0),body)
    def head():
        ellipsoid(0,1.63,.01,.139,.18,.14,'skinlight')
        ellipsoid(0,1.73,-.035,.145,.105,.145,'hair')
        for x in (-.053,.053): ellipsoid(x,1.66,.139,.021,.017,.013,'dark')
        ellipsoid(0,1.62,.15,.035,.042,.04,'skin')
        if variant:
            ellipsoid(0,1.62,-.105,.145,.20,.095,'hair')
            ellipsoid(0,1.76,-.10,.105,.10,.10,'hair')
        elif style in ('donnino','medieval'):
            rod((0,1.72,0),(0,1.78,0),.19,trim,12,.14)
            ellipsoid(0,1.78,-.01,.14,.09,.14,trim)
        elif style=='roman':
            rod((0,1.75,0),(0,1.80,0),.145,'bronze',12)
        elif style=='ottocento':
            rod((0,1.75,0),(0,1.78,0),.22,'dark',14)
            rod((0,1.78,0),(0,1.98,0),.14,'dark',12,.15)
        elif style=='fifties':
            ellipsoid(0,1.77,-.035,.15,.08,.14,accent)
        elif style=='eighties':
            rod((0,1.70,0),(0,1.73,0),.145,'red',12)
        elif style=='future':
            box(0,1.68,.145,.26,.055,.05,'solar')
    part('head',(0,1.48,0),torso,(0,.93,0),head)
    for side,label in ((-1,'left'),(1,'right')):
        x=side*.205
        upper=part(label+'_arm',(x,1.36,0),torso,(0,.93,0),
          lambda x=x:rod((x,1.36,0),(x*1.14,1.08,0),.087,cloth,10,.065))
        def hand(x=x):
            rod((x*1.14,1.08,0),(x*1.18,.87,0),.065,cloth,10,.05)
            ellipsoid(x*1.18,.83,.01,.053,.085,.055,'skin')
        part(label+'_forearm',(x*1.14,1.08,0),upper,(x,1.36,0),hand)
        lx=side*.105
        thigh=part(label+'_leg',(lx,.92,0),root,(0,0,0),
          lambda lx=lx:rod((lx,.92,0),(lx,.52,0),.093,trim,10,.069))
        def shin(lx=lx):
            rod((lx,.52,0),(lx,.12,0),.069,trim,10,.055)
            box(lx,.08,.065,.14,.15,.30,'dark')
        part(label+'_shin',(lx,.52,0),thigh,(lx,.92,0),shin)

for i,style in enumerate(('bronze','iron','roman','donnino','medieval','ottocento',
                           'fifties','seventies','eighties','nineties','future')):
    person(style,len(models)+i)
    person(style,len(models)+11+i,True)
os.makedirs('art',exist_ok=True); os.makedirs('public/models',exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/historical-eras.blend'))
# Export a temporary master, then partition it into runtime period packs.
import tempfile, runpy
with tempfile.TemporaryDirectory() as tmp:
    master=os.path.join(tmp,'historical-eras.glb')
    bpy.ops.export_scene.gltf(filepath=master,export_format='GLB',export_yup=True,export_apply=True)
    split=runpy.run_path(os.path.abspath('scripts/split_historical_glb.py'))
    from pathlib import Path
    split['partition'](Path(master),Path('public/models/history'))
