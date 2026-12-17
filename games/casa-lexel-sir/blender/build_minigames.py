"""Build the touch-sized 3D workbench props for Casa Lexel & Sir."""
import bpy
import math
from mathutils import Matrix

OUT = 'games/casa-lexel-sir/models/minigames-kit.glb'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def material(name, color, roughness=.72, metallic=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    return m

M = {
 'plaster': material('Avorio intonaco',(.79,.70,.56)), 'wood': material('Noce miele',(.34,.17,.075)),
 'oak': material('Rovere chiaro',(.55,.32,.13)), 'linen': material('Lino crema',(.91,.83,.68)),
 'sage': material('Salvia',(.29,.48,.34)), 'teal': material('Ottanio',(.045,.31,.32),.34),
 'lime': material('Lime guida',(.72,.94,.31),.35), 'orange': material('Arancio guida',(.96,.36,.10)),
 'red': material('Rosso rame',(.72,.13,.09),.4), 'blue': material('Blu smalto',(.12,.34,.72),.4),
 'yellow': material('Giallo sole',(.96,.72,.16),.4), 'green': material('Verde sicurezza',(.13,.5,.26),.45),
 'metal': material('Acciaio satinato',(.47,.56,.58),.28,.72), 'brass': material('Ottone caldo',(.68,.42,.13),.29,.62),
 'glass': material('Vetro azzurro',(.28,.64,.72),.2), 'paper': material('Carta avorio',(.89,.82,.67)),
 'comicred': material('Fumetto rubino',(.65,.12,.19)), 'comicblue': material('Fumetto oceano',(.12,.28,.62)),
 'comicgold': material('Fumetto oro',(.91,.57,.11)), 'comicpurple': material('Fumetto prugna',(.38,.16,.48)),
 'soil': material('Terra umida',(.21,.12,.065)), 'weed': material('Erbaccia',(.2,.48,.13)),
 'flower': material('Fiore',(.92,.28,.4)), 'dirt': material('Fango',(.19,.105,.055)),
 'stone': material('Pietra chiara',(.52,.49,.42)), 'crack': material('Crepa',(.11,.075,.05)),
 'paint': material('Salvia pittura',(.43,.64,.37)), 'dark': material('Grafite',(.045,.055,.052)),
 'foodred': material('Pomodoro',(.86,.14,.08)), 'foodgreen': material('Verdura',(.21,.53,.2)),
 'foodyellow': material('Pasta secca',(.96,.75,.32)), 'foodwhite': material('Farina',(.92,.88,.76)),
 'fruit': material('Frutta',(.91,.36,.11)), 'skin': material('Legno vivo',(.7,.47,.25)),
 'water': material('Acqua pulita',(.18,.62,.78),.2,.12), 'citrus': material('Foglia agrume',(.35,.68,.18)),
 'cream': material('Smalto panna',(.94,.88,.72),.34), 'tileblue': material('Ceramica blu',(.12,.38,.48),.3),
 'bread': material('Pagnotta dorata',(.67,.34,.11),.82),
}

def empty(name, parent=None, loc=(0,0,0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.empty_display_type = 'PLAIN_AXES'
    if parent:
        o.parent = parent
        o.location = loc
    else:
        o.location = loc
    return o

def finish_mesh(obj, name, parent, loc, mat, bevel=0):
    obj.name = name
    if mat: obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
        obj.location = loc
    if bevel:
        mod = obj.modifiers.new('Bordi morbidi', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        obj.modifiers.new('Normali pulite', 'WEIGHTED_NORMAL')
    return obj

def cube(name,parent,loc,size,mat,bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0,0,0))
    o=bpy.context.object
    o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish_mesh(o,name,parent,loc,mat,bevel)

def sphere(name,parent,loc,scale,mat,segments=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=max(12,segments//2), radius=1, location=(0,0,0))
    o=bpy.context.object;o.scale=scale
    for f in o.data.polygons:f.use_smooth=True
    return finish_mesh(o,name,parent,loc,mat)

def cylinder(name,parent,loc,radius,depth,mat,vertices=32,rotation=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=(0,0,0))
    o=bpy.context.object;o.rotation_euler=rotation
    return finish_mesh(o,name,parent,loc,mat,min(radius*.16,depth*.1))

def torus(name,parent,loc,radius,minor,mat):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=minor,major_segments=40,minor_segments=10,location=(0,0,0))
    o=bpy.context.object
    for f in o.data.polygons:f.use_smooth=True
    return finish_mesh(o,name,parent,loc,mat)

def rod(name,parent,a,b,radius,mat):
    mid=tuple((a[i]+b[i])/2 for i in range(3));vec=tuple(b[i]-a[i] for i in range(3))
    length=math.sqrt(sum(v*v for v in vec))
    ob=cylinder(name,parent,mid,radius,length,mat,16)
    ob.rotation_euler[1]=math.atan2(vec[0],vec[2])
    ob.rotation_euler[0]=-math.atan2(vec[1],math.sqrt(vec[0]**2+vec[2]**2))
    return ob

def shard(name,parent,loc,size,mat,seed=0):
    """A small faceted ceramic fragment, with an irregular silhouette."""
    w,h,t=size
    points=[(-w*.54,-h*.35),(-w*.18,-h*.58),(w*.48,-h*.42),(w*.57,h*.2),(w*.05,h*.56),(-w*.46,h*.36)]
    points=[(x+(seed%3-1)*w*.025,y+((seed+i)%3-1)*h*.025) for i,(x,y) in enumerate(points)]
    verts=[(x,y,-t/2) for x,y in points]+[(x,y,t/2) for x,y in points]
    faces=[]
    for i in range(len(points)):
        j=(i+1)%len(points);faces.append((i,j,j+len(points),i+len(points)))
    faces.extend([tuple(range(len(points))),tuple(range(len(points),len(points)*2))])
    mesh=bpy.data.meshes.new(name+'_mesh');mesh.from_pydata(verts,[],faces);mesh.materials.append(mat);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(obj)
    if parent:obj.parent=parent;obj.location=loc
    bevel=obj.modifiers.new('Schegge levigate','BEVEL');bevel.width=min(t*.12,.025);bevel.segments=2
    obj.modifiers.new('Normali pulite','WEIGHTED_NORMAL')
    return obj

def stage(code, floor_mat='linen', wall_mat='plaster'):
    root=empty(f'{code}_ROOT')
    cube(f'{code}_FLOOR',root,(0,0,-.12),(7.2,5.25,.24),M[floor_mat],.12)
    cube(f'{code}_WALL',root,(0,2.53,1.42),(7.2,.18,2.84),M[wall_mat],.08)
    # A thin, warm wood skirting board grounds the wall without reading as a
    # floating stripe. The active task props provide floor scale and texture.
    if code!='M16':
        cube(f'{code}_WALL_TRIM',root,(0,2.415,.12),(7.14,.085,.18),M['oak'],.035)
        cube(f'{code}_WALL_TRIM_CAP',root,(0,2.365,.2),(7.14,.025,.035),M['wood'],.012)
    return root

def prop(code,key,root,loc):
    return empty(f'{code}_ITEM_{key}',root,loc)

def slot(code,key,root,loc,radius=.43):
    marker=torus(f'{code}_SLOT_{key}',root,(loc[0],loc[1],.025),radius,.035,M['lime'])
    cylinder(f'{code}_SLOT_CORE_{key}',root,(loc[0],loc[1],.006),radius*.78,.018,M['sage'],32)
    return marker

def slot3d(code,key,root,loc,radius=.26,rotation=0):
    marker=torus(f'{code}_SLOT_{key}',root,loc,radius,.035,M['lime'])
    marker.rotation_euler[0]=math.pi/2
    marker.rotation_euler[2]=rotation
    return marker

def slot_height(code,key,root,loc,radius=.3):
    marker=torus(f'{code}_SLOT_{key}',root,loc,radius,.035,M['lime'])
    cylinder(f'{code}_SLOT_CORE_{key}',root,(loc[0],loc[1],loc[2]-.018),radius*.78,.018,M['sage'],32)
    return marker

def label(code,key,root,loc,size,mat='dark'):
    # A tiny bevelled sign gives the scene readable physical wayfinding.
    cube(f'{code}_LABEL_{key}',root,loc,(size*1.35,.12,.26),M[mat],.035)

def number_mark(parent,name,loc,number,mat):
    cube(name+'_tab',parent,(loc[0],loc[1],loc[2]+.025),(.22,.15,.035),mat,.025)
    # Distinct stripe count remains readable at phone scale without texture maps.
    for i in range(number):cube(f'{name}_stripe_{i}',parent,(loc[0]-.065+i*.043,loc[1],loc[2]+.047),(.018,.075,.012),M['linen'],.004)

# M01 — put Sir's bed in the safe, open corner.
r=stage('M01','wood');label('M01','BEDROOM',r,(0,-2.39,2.25),1.2)
bed=prop('M01','BED',r,(-2.2,-.55,.02));cube('M01_bed_base',bed,(0,0,.26),(1.72,2.05,.42),M['wood'],.1);cube('M01_mattress',bed,(0,-.04,.52),(1.61,1.91,.2),M['linen'],.11);cube('M01_blanket',bed,(0,-.47,.65),(1.56,1.05,.08),M['sage'],.055);cube('M01_headboard',bed,(0,.97,.78),(1.8,.12,1.05),M['oak'],.07)
for x in [-.42,.42]:cube(f'M01_pillow_{x}',bed,(x,.48,.66),(.58,.42,.13),M['cream'],.09)
for x in [-.72,.72]:cube(f'M01_bed_leg_{x}',bed,(x,.72,.08),(.12,.12,.2),M['dark'],.025)
cube('M01_rug',r,(-2.2,-.48,.018),(2.15,2.35,.035),M['teal'],.09)
for x in [-3.15,-1.25]:cube(f'M01_rug_border_{x}',r,(x,-.48,.04),(.035,2.18,.012),M['brass'],.01)
cube('M01_nightstand',r,(-.65,.88,.4),(.72,.62,.75),M['oak'],.08);cube('M01_nightstand_drawer',r,(-.65,.55,.49),(.55,.055,.27),M['wood'],.03);sphere('M01_nightstand_knob',r,(-.65,.5,.49),(.055,.04,.055),M['brass'],16)
cylinder('M01_lamp_base',r,(-.65,.88,.81),.19,.08,M['brass']);cylinder('M01_lamp_stem',r,(-.65,.88,1.0),.035,.34,M['metal']);sphere('M01_lamp_shade',r,(-.65,.88,1.2),(.22,.22,.16),M['yellow'])
cube('M01_doorway',r,(0,-2.38,1.0),(1.05,.07,1.95),M['teal'],.04);slot('M01','SLEEP_ZONE',r,(1.6,.72),.85);slot('M01','CLEAR_PATH',r,(0,1.8),.54)

# M02 — route three curved pipe pieces into the under-sink connections.
r=stage('M02','stone');label('M02','BAGNO',r,(0,-2.39,2.25),1.0,'teal')
cube('M02_sink',r,(0,-1.55,1.23),(2.15,.84,.18),M['linen'],.14);cube('M02_sink_stand',r,(0,-1.55,.59),(1.65,.58,1.15),M['teal'],.12);cylinder('M02_faucet',r,(0,-1.65,1.68),.075,.6,M['metal']);sphere('M02_faucet_top',r,(0,-1.65,1.98),(.25,.16,.09),M['metal'])
cube('M02_basin_inset',r,(0,-1.55,1.335),(1.42,.49,.035),M['stone'],.17);cube('M02_basin_water',r,(0,-1.55,1.36),(.86,.2,.018),M['water'],.09)
rod('M02_faucet_spout',r,(0,-1.65,1.96),(0,-1.27,1.96),.045,M['metal']);rod('M02_faucet_tip',r,(0,-1.27,1.96),(0,-1.27,1.82),.045,M['metal'])
for i,(x,col) in enumerate([(-.24,'blue'),(.24,'red')]):
 cylinder(f'M02_tap_{i}',r,(x,-1.67,1.77),.1,.08,M[col],24,(math.pi/2,0,0));cube(f'M02_vanity_door_{i}',r,(x,-1.855,.61),(.72,.055,.88),M['cream'],.045);sphere(f'M02_vanity_handle_{i}',r,(x,-1.9,.65),(.045,.035,.045),M['brass'],12)
for i,(x,y) in enumerate([(-.52,-.72),(0,.2),(.52,1.12)],1):
 p=prop('M02',f'PIPE_{i}',r,(x,y,.18));rod(f'M02_pipe_{i}_a',p,(-.23,0,0),(0,0,.38),.075,M['metal']);rod(f'M02_pipe_{i}_b',p,(0,0,.38),(.23,0,.38),.075,M['metal']);torus(f'M02_pipe_{i}_coupler',p,(0,0,.38),.10,.025,M['brass'])
 slot('M02',f'PIPE_{i}',r,(-.78+i*.78,-1.15),.3)

# M03 — arrange three training stations in a safe circuit.
r=stage('M03','sage');label('M03','SALA SPORT',r,(0,-2.39,2.25),1.35,'teal')
for key,loc,col in [('BIKE',(-2,-.4),'teal'),('MAT',(0,.8),'orange'),('WEIGHTS',(2,-.35),'blue')]:
 x,y=loc;p=prop('M03',key,r,(x,y,.03))
 if key=='BIKE':
  torus('M03_bike_wheel',p,(0,-.12,.42),.42,.065,M['dark']);rod('M03_bike_frame1',p,(0,-.12,.42),(.18,.48,.82),.065,M['metal']);rod('M03_bike_frame2',p,(0,.53,.75),(.18,.48,.82),.055,M['metal']);cube('M03_bike_seat',p,(.18,.53,.88),(.42,.2,.12),M['dark'],.05);cube('M03_bike_bar',p,(.18,.83,.8),(.55,.1,.1),M['brass'],.04)
 elif key=='MAT':
  cube('M03_yoga_mat',p,(0,0,.055),(.95,1.6,.11),M['orange'],.09);sphere('M03_ball',p,(0,.2,.34),(.38,.38,.38),M['teal'])
 else:
  for xx in [-.36,.36]:cube('M03_dumbbell_bar',p,(xx,0,.17),(.5,.12,.12),M['metal'],.04)
  for xx in [-.62,-.48,.48,.62]:cylinder('M03_dumbbell_plate',p,(xx,0,.17),.16,.11,M['blue'],24,(math.pi/2,0,0))
 slot('M03',key,r,(x,y,.0),.7)

# M04 — connect the refrigerator's three leads to their colour-coded terminals.
r=stage('M04','linen');label('M04','FRIGO',r,(0,-2.39,2.25),.95,'teal')
cube('M04_fridge_shell',r,(-1.78,-1.28,1.13),(1.42,1.1,2.22),M['teal'],.16);cube('M04_fridge_door',r,(-1.78,-1.87,1.18),(1.28,.12,2.0),M['linen'],.12);cube('M04_door_handle',r,(-1.31,-1.96,1.18),(.07,.1,.68),M['brass'],.03)
cube('M04_fridge_badge',r,(-1.78,-1.946,1.89),(.3,.025,.11),M['teal'],.025)
for z in [.48,.93,1.38]:
 cube(f'M04_fridge_shelf_{z}',r,(-1.78,-.72,z),(1.13,.68,.055),M['metal'],.025)
for x,z,col in [(-2.05,.66,'fruit'),(-1.63,.66,'foodgreen'),(-2.04,1.1,'foodred'),(-1.62,1.1,'foodyellow')]:sphere(f'M04_fridge_food_{x}_{z}',r,(x,-.86,z),(.14,.14,.15),M[col],16)
for i,col in enumerate(['red','blue','green']):
 cube(f'M04_wire_guide_{col}',r,(.05+i*.72,-1.59,.48),(.42,.055,.1),M[col],.025)
 rod(f'M04_wire_curve_{col}',r,(-.12+i*.54,-1.61,.66),(-.12+i*.54,-1.61,.83+i*.12),.025,M[col])
cube('M04_circuit_panel',r,(1.1,-1.5,1.25),(2.15,.18,1.3),M['dark'],.1)
for i,(key,col) in enumerate([('RED','red'),('BLUE','blue'),('GREEN','green')]):
 x=-.12+i*1.2
 socket=cylinder(f'M04_SOCKET_{key}',r,(x,-1.61,1.32),.22,.08,M[col],32,(math.pi/2,0,0));
 p=prop('M04',key,r,(x,-1.05,.55));sphere(f'M04_wire_{key}_plug',p,(0,0,0),(.18,.14,.18),M[col]);rod(f'M04_wire_{key}_lead',p,(0,0,0),(0,.62,0),.07,M[col]);cube(f'M04_wire_{key}_end',p,(0,.69,0),(.19,.15,.19),M[col],.06)
 slot3d('M04',key,r,(x,-1.18,1.32),.27)

# M05 — wash the path, with large dirt spots that are easy to hit by touch.
r=stage('M05','stone');label('M05','PULIVAPOR',r,(0,-2.39,2.25),1.25,'teal')
for row in range(3):
 for col in range(4):
  x=-2.28+col*1.52;y=-1.35+row*1.18
  cube(f'M05_paver_{row}_{col}',r,(x,y,.015),(1.43,1.08,.07),M['linen'] if (row+col)%2 else M['stone'],.08)
for i,(x,y) in enumerate([(-2,-1),(-.7,-1),(1,-1),(2,-1),(-1.6,.15),(.1,.15),(1.9,.15),(-.8,1.3),(1.2,1.3)],1):
 p=empty(f'M05_DIRT_{i:02d}',r,(x,y,.08));sphere(f'M05_mud_{i:02d}',p,(0,0,0),(.3,.22,.035),M['dirt'],20)
washer=prop('M05','WASHER',r,(-2.8,1.9,.18));cylinder('M05_washer_body',washer,(0,0,.25),.22,.5,M['teal']);rod('M05_washer_lance',washer,(0,0,.38),(.48,.04,.65),.045,M['metal']);rod('M05_washer_hose',washer,(0,0,.08),(-.4,.4,.06),.035,M['dark'])
cube('M05_washer_top',washer,(0,0,.52),(.36,.35,.12),M['cream'],.045);cube('M05_washer_switch',washer,(.14,-.16,.54),(.09,.045,.045),M['orange'],.02)
for x in [-.17,.17]:cylinder(f'M05_washer_wheel_{x}',washer,(x,.16,.12),.095,.055,M['dark'],20,(math.pi/2,0,0))
rod('M05_washer_grip',washer,(0,0,.52),(-.18,0,.82),.04,M['teal']);torus('M05_washer_hose_loop',washer,(-.18,.22,.13),.18,.025,M['dark'])
for i,(x,y) in enumerate([(-2,-1),(-.7,-1),(1,-1),(2,-1),(-1.6,.15),(.1,.15),(1.9,.15),(-.8,1.3),(1.2,1.3)]):
 for j in range(3):sphere(f'M05_water_bead_{i}_{j}',r,(x-.12+j*.12,y+.28,.08),(.035,.035,.028),M['water'],12)

# M06 — rubble to the waste skip, while intact pieces stay on the ground.
r=stage('M06','stone');label('M06','GIARDINO',r,(0,-2.39,2.25),1.2,'teal')
cube('M06_skip_body',r,(2.3,1.5,.44),(1.7,1.15,.82),M['teal'],.14);cube('M06_skip_lip',r,(2.3,1.5,.9),(1.88,1.32,.12),M['metal'],.06)
for i in range(6):
 x=-2.6+(i%3)*1.25;y=-1.25+(i//3)*1.35
 p=prop('M06',f'TILE_{i+1}',r,(x,y,.12));
 shard(f'M06_tile_{i+1}_a',p,(-.15,-.02,0),(.42,.34,.15),M['red'],i).rotation_euler[2]=.12*i
 shard(f'M06_tile_{i+1}_b',p,(.17,.05,-.015),(.31,.28,.13),M['tileblue'],i+1).rotation_euler[2]=-.08*i
 sphere(f'M06_tile_{i+1}_chip',p,(.13,.08,.06),(.09,.07,.045),M['cream'],16)
 slot('M06',f'TILE_{i+1}',r,(1.8+(i%2)*.52,1.1+(i//2)*.32),.19)
for i in range(2):cube(f'M06_intact_{i}',r,(-2.2+i*1.2,2,.15),(.72,.64,.2),M['stone'],.07)

# M07 — carry each log to a stable, interlocking rack slot.
r=stage('M07','wood');label('M07','LEGNAIA',r,(0,-2.39,2.25),1.15)
for x in [-2.2,2.2]:cube('M07_rack_upright',r,(x,1,.65),(.2,2.15,1.3),M['teal'],.08)
for z in [.38,.9]:cube('M07_rack_rail',r,(0,1,z),(4.5,2.1,.16),M['oak'],.07)
for i in range(5):
 p=prop('M07',f'LOG_{i+1}',r,(-2+i*1.05,-1.28,.3));cylinder(f'M07_log_{i+1}',p,(0,0,.08),.19,1.25,M['skin'],24,(0,math.pi/2,0));cylinder(f'M07_endgrain_{i+1}',p,(.64,0,.08),.16,.025,M['oak'],24,(0,math.pi/2,0))
 slot('M07',f'LOG_{i+1}',r,(-2+i*1.0,.95),.39)

# M08 — separate keep, donate and recycle piles in the attic.
r=stage('M08','wood','teal');label('M08','SOFFITTA',r,(0,-2.39,2.25),1.3)
for key,x,col in [('RICICLO',-2.25,'blue'),('DONAZIONE',0,'orange'),('CONSERVA',2.25,'green')]:
 cube(f'M08_bin_{key}',r,(x,1.72,.38),(1.85,1.28,.72),M[col],.12);label('M08',key,r,(x,1.04,.79),.8,col)
for i,(key,loc,slotkey,slotloc) in enumerate([
 ('BOX',(-2.35,-1.4,.2),'RECYCLE_1',(-2.7,.95)),('SHIRT',(-1.15,-1.35,.2),'DONATE_1',(-.3,.95)),('LAMP',(.05,-1.42,.2),'RECYCLE_2',(-1.9,1.7)),
 ('ALBUM',(1.2,-1.4,.2),'KEEP_1',(2.15,.95)),('PAPER',(2.45,-1.35,.2),'RECYCLE_3',(-2.15,1.7)),('BLANKET',(-.2,.85,.2),'DONATE_2',(.4,1.7))]):
 p=prop('M08',key,r,loc)
 if key=='BOX':cube('M08_box',p,(0,0,.2),(.66,.62,.48),M['oak'],.06)
 elif key=='SHIRT':cube('M08_shirt',p,(0,0,.24),(.48,.18,.5),M['orange'],.11)
 elif key=='LAMP':cylinder('M08_lamp_base',p,(0,0,.08),.22,.14,M['metal']);sphere('M08_lamp_shade',p,(0,0,.42),(.31,.31,.28),M['linen'])
 elif key=='ALBUM':cube('M08_album',p,(0,0,.18),(.52,.14,.38),M['red'],.035)
 elif key=='PAPER':cube('M08_paper',p,(0,0,.12),(.6,.52,.06),M['linen'],.02)
 else:sphere('M08_blanket',p,(0,0,.18),(.4,.36,.17),M['sage'])
 slot('M08',slotkey,r,slotloc,.22)

# M09 — identify copper, then move it to the scale to negotiate the best offer.
r=stage('M09','stone');label('M09','ROTTAMAI',r,(0,-2.39,2.25),1.2,'teal')
cube('M09_scale_base',r,(2,1.25,.22),(1.5,1.25,.44),M['dark'],.12);cylinder('M09_scale_plate',r,(2,1.25,.54),.65,.12,M['metal']);cube('M09_scale_display',r,(2,1.92,.88),(.88,.16,.42),M['teal'],.08)
for i,(key,x,matkey) in enumerate([('COPPER',-2.3,'brass'),('IRON',-.8,'metal'),('TIN',.5,'metal')]):
 p=prop('M09',key,r,(x,-.75,.16));cube(f'M09_scrap_{key}',p,(0,0,.2),(.72,.55,.3),M[matkey],.12);cylinder(f'M09_ring_{key}',p,(.1,.06,.42),.17,.08,M[matkey],32,(math.pi/2,0,0))
 slot_height('M09',key,r,(2,1.25,.62),.52)

# M10 — order the four collectible comic books from 01 through 04.
r=stage('M10','wood','plaster');label('M10','MANGAFE',r,(0,-2.39,2.25),1.2,'teal')
cube('M10_shelf_top',r,(0,-.95,1.42),(4.5,.76,.18),M['wood'],.06);cube('M10_shelf_bottom',r,(0,-.95,.56),(4.5,.76,.18),M['wood'],.06);cube('M10_shelf_back',r,(0,-.56,1.02),(4.5,.14,.76),M['oak'],.04)
for x in [-2.12,-.72,.72,2.12]:cube(f'M10_shelf_divider_{x}',r,(x,-.94,1.0),(.065,.58,.68),M['brass'],.022)
for x in [-2.18,2.18]:cube(f'M10_shelf_side_{x}',r,(x,-.95,1.02),(.12,.78,.88),M['wood'],.04)
for i,(num,col,x,y) in enumerate([(1,'comicblue',-2.25,-.65),(2,'comicgold',-.75,-.1),(3,'comicpurple',.75,.48),(4,'comicred',2.25,1.08)],1):
 slot_height('M10',f'BOOK_{num}',r,(x,-.95,1.56),.39)
 number_mark(r,f'M10_slotnum_{num}',(x,-.95,1.64),num,M['teal'])
 p=prop('M10',f'BOOK_{num}',r,(-2.5+(i-1)*1.55,y,1.56));cube(f'M10_cover_{num}',p,(0,0,.2),(.58,.13,.83),M[col],.045);cube(f'M10_spine_{num}',p,(-.25,0,.2),(.08,.15,.83),M['linen'],.018);cube(f'M10_cover_art_{num}',p,(0,.075,.29),(.34,.025,.27),M['orange'] if i%2 else M['teal'],.04);number_mark(p,f'M10_number_{num}',(0,.1,.58),num,M['linen'])
 cube(f'M10_cover_title_{num}',p,(0,.08,.51),(.37,.025,.055),M['cream'],.015)
 sphere(f'M10_cover_hero_{num}',p,(0,.098,.25),(.13,.027,.12),M['yellow'] if i%2 else M['red'],16)
 for stripe in range(3):cube(f'M10_cover_stripe_{num}_{stripe}',p,(-.12+stripe*.12,.098,.03),(.065,.02,.025),M['cream'],.008)
 cube(f'M10_spine_mark_{num}',p,(-.251,-.005,.2),(.018,.04,.55),M['orange'],.006)

# M11 — polish an antique cabinet and set it on the auction plinth.
r=stage('M11','wood','plaster');label('M11','MERCATO',r,(0,-2.39,2.25),1.0,'teal')
cab=prop('M11','CABINET',r,(-.25,-.65,.03));cube('M11_cabinet_body',cab,(0,0,.78),(2.2,.9,1.52),M['oak'],.1);cube('M11_cabinet_top',cab,(0,0,1.58),(2.45,1.05,.18),M['wood'],.08)
for x in [-.5,.5]:cube('M11_cabinet_door',cab,(x,-.48,.88),(.82,.09,1.03),M['wood'],.055);sphere('M11_cabinet_knob',cab,(x+.18,-.56,.9),(.055,.055,.055),M['brass'])
rag=prop('M11','CLOTH',r,(-2.3,1.65,1.72));cube('M11_cloth',rag,(0,0,.12),(.62,.42,.09),M['orange'],.08)
cube('M11_auction_plinth',r,(2.25,1.3,.37),(1.65,1.65,.74),M['teal'],.14);slot('M11','CABINET',r,(2.25,1.3),.78)
for i,(x,y) in enumerate([(-.8,-1.1),(-.2,-1.1),(.4,-1.1),(1,-1.1),(-.55,-.75),(.15,-.75),(.85,-.75)],1):sphere(f'M11_DIRT_{i:02d}',r,(x,y,1.68),(.18,.13,.035),M['dirt'],16)

# M12 — pull seven weeds into the compost pot, leaving flowers in place.
r=stage('M12','sage');label('M12','ORTO',r,(0,-2.39,2.25),.85,'teal')
cube('M12_planter',r,(0,.2,.16),(5.5,2.6,.3),M['soil'],.16)
for i in range(12):
 x=-2.35+(i%4)*1.55;y=-.62+(i//4)*.85
 if i in [0,2,4,7,9]:
  p=empty(f'M12_FLOWER_{i}',r,(x,y,.3));rod(f'M12_stem_{i}',p,(0,0,0),(0,0,.42),.035,M['green']);sphere(f'M12_bloom_{i}',p,(0,0,.47),(.19,.19,.16),M['flower'],16)
 else:
  p=empty(f'M12_WEED_{i}',r,(x,y,.3));rod(f'M12_weed_stem_{i}',p,(0,0,0),(.04,.04,.39),.035,M['weed']);sphere(f'M12_leaf_{i}a',p,(-.13,0,.2),(.18,.06,.08),M['weed']);sphere(f'M12_leaf_{i}b',p,(.15,0,.28),(.17,.06,.08),M['weed'])
cube('M12_compost_bin',r,(2.55,1.25,.45),(1.35,1.35,.9),M['teal'],.14)

# M13 — one continuous swipe across each blind slat.
r=stage('M13','wood','plaster');label('M13','TAPPARELLE',r,(0,-2.39,2.25),1.35,'teal')
for row in range(6):
 z=.58+row*.31
 cube(f'M13_SLAT_{row+1}',r,(0,-1.3,z),(4.2,.12,.19),M['teal'],.05)
 cylinder(f'M13_START_{row+1}',r,(-2.3,-1.3,z),.075,.08,M['orange']);cylinder(f'M13_END_{row+1}',r,(2.3,-1.3,z),.075,.08,M['lime'])
cube('M13_window_frame',r,(0,-1.3,1.32),(4.5,.22,2.25),M['wood'],.11)
for x in [-2.05,2.05]:cube(f'M13_window_jamb_{x}',r,(x,-1.43,1.32),(.11,.18,2.2),M['oak'],.04)
cube('M13_window_header',r,(0,-1.43,2.38),(4.25,.18,.12),M['oak'],.045)
for x in [-1.9,1.9]:
 rod(f'M13_pullcord_{x}',r,(x,-1.56,.55),(x,-1.56,.31),.018,M['brass']);sphere(f'M13_pull_{x}',r,(x,-1.56,.28),(.055,.055,.095),M['orange'],12)
cube('M13_blind_roller',r,(0,-1.28,2.46),(4.0,.22,.15),M['metal'],.06)

# M14 — paint ten wall tiles with smooth roller strokes.
r=stage('M14','stone','plaster');label('M14','CORRIDOIO',r,(0,-2.39,2.25),1.3,'teal')
for row in range(2):
 for col in range(5):
  x=-2.0+col*1.0;z=.72+row*.86
  cube(f'M14_PANEL_{row*5+col+1}',r,(x,2.39,z),(.91,.055,.78),M['linen'],.035)
roller=prop('M14','ROLLER',r,(-2.5,2.16,.42));cylinder('M14_roller_handle',roller,(0,0,.08),.065,.72,M['oak']);cylinder('M14_roller_sleeve',roller,(0,0,.55),.14,.47,M['linen']);rod('M14_roller_bend',roller,(0,0,.36),(.12,0,.53),.035,M['metal'])
for i in range(4):cube(f'M14_sleeve_rib_{i}',roller,(0,-.115,.38+i*.11),(.19,.035,.025),M['cream'],.01)
cube('M14_paint_tray',r,(-2.05,1.65,.08),(.98,.64,.12),M['dark'],.07);cube('M14_tray_paint',r,(-2.05,1.65,.15),(.72,.4,.035),M['paint'],.04)
for x in [-2.46,-1.64]:cube(f'M14_tray_rim_{x}',r,(x,1.65,.19),(.07,.55,.09),M['metal'],.025)
for i in range(5):sphere(f'M14_paint_speck_{i}',r,(-1.3+i*.3,1.2,.03),(.035,.025,.018),M['paint'],12)

# M15 — trace six raised guide points along the jagged plaster crack.
r=stage('M15','linen','plaster');label('M15','STUCCO',r,(0,-2.39,2.25),.9,'teal')
for i in range(5):
 a=(-1.5+i*.62,2.38,.75+i*.25);b=(-1.18+i*.62,2.38,.98+i*.25);rod(f'M15_CRACK_{i}',r,a,b,.035,M['crack'])
for i in range(4):
 a=(-1.08+i*.56,2.375,1.0+i*.25);b=(-.9+i*.56,2.375,1.15+i*.25);rod(f'M15_CRACK_BRANCH_{i}',r,a,b,.022,M['crack'])
for i,(x,z) in enumerate([(-1.5,.75),(-.88,1.0),(-.25,1.25),(.38,1.5),(1.01,1.75),(1.64,2.0)],1):sphere(f'M15_POINT_{i}',r,(x,2.3,z),(.14,.08,.14),M['lime'],16)
trowel=prop('M15','TROWEL',r,(-2,1.45,.18));cube('M15_trowel_blade',trowel,(0,0,.08),(.52,.28,.12),M['metal'],.06);rod('M15_trowel_handle',trowel,(0,0,.1),(0,0,.55),.055,M['oak'])
cube('M15_putty_tub',r,(-2.0,1.3,.24),(.48,.48,.48),M['cream'],.09);cube('M15_putty_lid',r,(-2.0,1.3,.5),(.51,.51,.07),M['teal'],.035)
for i in range(3):sphere(f'M15_putty_blob_{i}',r,(-1.35+i*.16,1.35,.025),(.09,.07,.025),M['linen'],12)

# M16 — fit three separate wood lengths into warm, numbered wall grooves.
r=stage('M16','wood','plaster');label('M16','BATTISCOPA',r,(0,-2.39,2.25),1.4,'wood')
for i,(x,angle) in enumerate([(-1.55,0),(0,math.pi/2),(1.55,0)],1):
 # A named invisible anchor handles snapping; the visible wood groove is the target.
 anchor=empty(f'M16_SLOT_BOARD_{i}',r,(x,2.35,.1));anchor.rotation_euler[2]=angle
 guide=empty(f'M16_GUIDE_{i}',r,(x,2.36,.12));guide.rotation_euler[2]=angle
 cube(f'M16_channel_{i}',guide,(0,0,0),(1.28,.075,.22),M['dark'],.025)
 cube(f'M16_channel_inner_{i}',guide,(0,-.06,.01),(1.15,.045,.14),M['oak'],.018)
 for side in (-1,1):
  cube(f'M16_channel_end_{i}_{side}',guide,(side*.66,-.02,.02),(.045,.11,.25),M['brass'],.015)
  sphere(f'M16_channel_mark_{i}_{side}',guide,(side*.66,-.09,.02),(.035,.025,.035),M['lime'],12)
  cylinder(f'M16_screw_{i}_{side}',guide,(side*.66,-.085,.02),.025,.018,M['metal'],12,(math.pi/2,0,0))
 p=prop('M16',f'BOARD_{i}',r,(-2.4+(i-1)*1.2,1.1,.08))
 cube(f'M16_board_{i}',p,(0,0,.16),(1.35,.16,.32),M['oak'],.055)
 cube(f'M16_board_top_{i}',p,(0,0,.34),(1.35,.18,.06),M['wood'],.025)
 for grain in (-.075,0,.075):cube(f'M16_board_grain_{i}_{grain}',p,(grain,0,.327),(.012,.13,.012),M['skin'],.004)
 for nail_x in (-.54,.54):
  cylinder(f'M16_board_nail_{i}_{nail_x}',p,(nail_x,-.086,.16),.025,.018,M['brass'],12,(math.pi/2,0,0))
 # Little split ends in the empty groove explain why the loose pieces need fitting.
 for side in (-1,1):
  chip=cube(f'M16_split_end_{i}_{side}',guide,(side*.73,.01,.02),(.12,.08,.17),M['oak'],.018)
  chip.rotation_euler[1]=side*.18
 # Small numbered tags replace the floating blue guide blocks.
 cube(f'M16_number_tag_{i}',r,(x,2.31,.43),(.26,.06,.16),M['linen'],.025)
 for dot in range(i):sphere(f'M16_number_mark_{i}_{dot}',r,(x-.045*dot,2.27,.43),(.025,.018,.025),M['orange'],12)
# A handsaw and tape measure add context without obscuring the draggable boards.
saw=prop('M16','SAW',r,(-2.45,.25,.09));cube('M16_saw_blade',saw,(0,0,.13),(.65,.12,.025),M['metal'],.012);cube('M16_saw_handle',saw,(.33,0,.16),(.23,.18,.11),M['oak'],.045)
for i in range(5):cube(f'M16_saw_tooth_{i}',saw,(-.27+i*.105,0,.11),(.035,.12,.035),M['linen'],.008)
tape=prop('M16','TAPE',r,(-1.55,.18,.09));cylinder('M16_tape_case',tape,(0,0,.1),.16,.11,M['yellow'],20);cylinder('M16_tape_button',tape,(0,-.065,.11),.055,.018,M['dark'],16)

# M17 — point each security camera at an entrance and keep the cable in reach.
r=stage('M17','stone','plaster');label('M17','SICUREZZA',r,(0,-2.39,2.25),1.2,'teal')
for i,(x,y,angle) in enumerate([(-2.1,-1.65,0),(0,-1.65,math.pi/2),(2.1,-1.65,math.pi)],1):
 y=2.15
 cube(f'M17_mount_{i}',r,(x,y,1.8),(.62,.15,.62),M['oak'],.08);sphere(f'M17_lens_{i}',r,(x,y-.12,1.8),(.22,.13,.22),M['glass']);cylinder(f'M17_wall_socket_{i}',r,(x,y,1.8),.18,.18,M['brass'],24,(math.pi/2,0,0))
 p=prop('M17',f'CAMERA_{i}',r,(-2.4+(i-1)*2.1,-2.02,.95));cube(f'M17_cam_body_{i}',p,(0,0,.16),(.58,.44,.38),M['teal'],.09);cylinder(f'M17_cam_lens_{i}',p,(0,-.25,.16),.13,.14,M['glass'],24,(math.pi/2,0,0));cube(f'M17_cam_foot_{i}',p,(0,.08,-.13),(.23,.22,.11),M['metal'],.035)
 sphere(f'M17_cam_status_{i}',p,(.21,-.28,.29),(.035,.025,.035),M['orange'],12)
 rod(f'M17_cam_cable_{i}',p,(0,.13,-.13),(.08,.42,-.22),.025,M['dark']);rod(f'M17_cam_cable_end_{i}',p,(.08,.42,-.22),(.27,.44,-.22),.025,M['dark'])
 slot3d('M17',f'CAMERA_{i}',r,(x,y-.12,1.8),.34,angle)

# M18 — put each crystal back into its numbered chandelier loop.
r=stage('M18','linen','plaster');label('M18','LAMPADARIO',r,(0,-2.39,2.25),1.35,'teal')
torus('M18_chandelier_ring',r,(0,.2,1.95),1.0,.085,M['brass'])
for i in range(5):
 angle=2*math.pi*i/5;x=math.cos(angle)*1.0;y=.2+math.sin(angle)*1.0
 rod(f'M18_chain_{i}',r,(x,y,1.9),(x,y,1.2),.035,M['brass']);sphere(f'M18_holder_{i}',r,(x,y,1.12),(.21,.21,.17),M['brass'])
 cylinder(f'M18_socket_{i}',r,(x,y,1.03),.12,.11,M['cream'],20);sphere(f'M18_bulb_{i}',r,(x,y,.94),(.105,.105,.15),M['yellow'],16)
 p=prop('M18',f'CRYSTAL_{i+1}',r,(math.cos(angle)*2.65,.2+math.sin(angle),1.12));sphere(f'M18_crystal_{i}',p,(0,0,.16),(.18,.18,.35),M['glass'],24);torus(f'M18_crystal_loop_{i}',p,(0,0,.45),.12,.025,M['brass'])
 for cut in [-.08,.08]:cube(f'M18_crystal_facet_{i}_{cut}',p,(cut,-.125,.16),(.035,.022,.38),M['cream'],.01)
 slot_height('M18',f'CRYSTAL_{i+1}',r,(x,y,1.12),.25)

# Side activity — collect the list in the basket, respecting the budget.
r=stage('GROCERY','stone','sage');label('GROCERY','SPESA',r,(0,-2.39,2.25),.95,'teal')
cube('GROCERY_shelf_back',r,(-.72,.35,1.08),(4.85,.18,2.05),M['oak'],.08)
for z in [.48,1.2,1.9]:
 cube(f'GROCERY_shelf_{z}',r,(-.72,.1,z),(4.85,.78,.13),M['wood'],.05)
 for x in [-3.02,1.58]:cube(f'GROCERY_bracket_{z}_{x}',r,(x,.28,z-.17),(.11,.35,.3),M['metal'],.025)
for x in [-3.08,1.64]:cube(f'GROCERY_shelf_upright_{x}',r,(x,.23,1.1),(.12,.25,2.08),M['teal'],.045)
cube('GROCERY_basket_base',r,(2.15,1.4,.24),(1.65,1.25,.2),M['teal'],.08)
for x in [1.4,2.9]:cube('GROCERY_basket_side',r,(x,1.4,.62),(.12,1.25,.68),M['teal'],.05)
for y in [.85,1.95]:cube('GROCERY_basket_edge',r,(2.15,y,.62),(1.62,.1,.68),M['teal'],.05)
for i,(key,matkey) in enumerate([('BREAD','oak'),('MILK','linen'),('PASTA','foodyellow'),('TOMATO','foodred'),('FRUIT','fruit'),('EGGS','linen'),('CANDY','comicpurple'),('SODA','blue'),('CANDLE','yellow')]):
 x=-2.5+(i%3)*1.3;y=-1.25+(i//3)*1.15;p=prop('GROCERY',key,r,(x,y,.15))
 if key in ['MILK','SODA']:
  cube(f'GROCERY_{key}_body',p,(0,0,.35),(.38,.36,.68),M[matkey],.08);cube(f'GROCERY_{key}_cap',p,(0,0,.72),(.18,.18,.12),M['orange'] if key=='SODA' else M['cream'],.03)
  cube(f'GROCERY_{key}_label',p,(0,-.187,.34),(.25,.018,.22),M['blue'] if key=='MILK' else M['orange'],.018)
  if key=='MILK':cube('GROCERY_MILK_CARTON_TOP',p,(0,0,.72),(.27,.29,.12),M['cream'],.035)
 elif key=='BREAD':
  sphere('GROCERY_BREAD',p,(0,0,.22),(.45,.3,.22),M['bread'])
  for j in range(3):cube(f'GROCERY_BREAD_SCORE_{j}',p,(-.15+j*.15,-.02,.405),(.025,.25,.016),M['cream'],.008)
 elif key=='PASTA':
  cube('GROCERY_PASTA_BOX',p,(0,0,.18),(.52,.38,.34),M['foodyellow'],.055);cube('GROCERY_PASTA_WINDOW',p,(0,-.197,.18),(.28,.018,.19),M['cream'],.018)
  for j in range(4):cylinder(f'GROCERY_PASTA_PENNE_{j}',p,(-.09+j*.06,-.22,.18),.018,.12,M['yellow'],12,(0,math.pi/2,0))
 elif key=='TOMATO':
  sphere('GROCERY_TOMATO',p,(0,0,.24),(.27,.27,.25),M[matkey]);cylinder('GROCERY_TOMATO_STEM',p,(0,0,.48),.035,.08,M['green'],12)
  for j in range(5):rod(f'GROCERY_TOMATO_LEAF_{j}',p,(0,0,.47),(.1*math.cos(j*math.tau/5),.1*math.sin(j*math.tau/5),.52),.016,M['citrus'])
 elif key=='FRUIT':
  sphere('GROCERY_FRUIT',p,(0,0,.24),(.25,.25,.27),M[matkey]);rod('GROCERY_FRUIT_STEM',p,(0,0,.47),(0,0,.57),.025,M['oak']);sphere('GROCERY_FRUIT_LEAF',p,(.08,0,.52),(.095,.045,.025),M['citrus'],12)
 elif key=='EGGS':
  cube('GROCERY_EGGS_CARTON',p,(0,0,.16),(.5,.4,.24),M['teal'],.06);cube('GROCERY_EGGS_LID',p,(0,0,.3),(.48,.37,.09),M['cream'],.045)
  for ex in [-.14,0,.14]:
   for ey in [-.08,.08]:sphere(f'GROCERY_EGG_{ex}_{ey}',p,(ex,ey,.38),(.055,.055,.085),M['linen'],12)
 elif key=='CANDY':
  cube('GROCERY_CANDY_BOX',p,(0,0,.14),(.48,.28,.25),M[matkey],.04);cube('GROCERY_CANDY_BAND',p,(0,-.15,.14),(.18,.025,.27),M['yellow'],.015)
 else:
  cylinder('GROCERY_CANDLE',p,(0,0,.22),.15,.44,M[matkey],24);cylinder('GROCERY_CANDLE_WICK',p,(0,0,.46),.018,.06,M['dark'],12)
  sphere('GROCERY_CANDLE_FLAME',p,(0,0,.51),(.04,.04,.075),M['orange'],12)
slot_height('GROCERY',key,r,(2.15+(i%2)*.32,1.25+(i//2)*.22,.62),.13)

# Side activity — drag ingredients into the cooking stations in recipe order.
r=stage('LUNCH','wood','sage');label('LUNCH','PRANZO',r,(0,-2.39,2.25),1.0,'teal')
for key,x in [('CUTTING',-1.6),('PAN',0),('PLATE',1.65)]:
 if key=='PAN':
  cylinder('LUNCH_pan',r,(x,.78,.28),.75,.18,M['metal'],40);cylinder('LUNCH_pan_inside',r,(x,.78,.38),.62,.035,M['dark'],40);rod('LUNCH_pan_handle',r,(x,.78,.28),(x+1,.78,.28),.09,M['metal'])
  for side in [-1,1]:cylinder(f'LUNCH_pan_rivet_{side}',r,(x+side*.22,.78,.4),.035,.03,M['brass'],12)
 elif key=='PLATE':
  cylinder('LUNCH_plate',r,(x,.78,.14),.75,.13,M['linen'],48);torus('LUNCH_plate_rim',r,(x,.78,.22),.58,.035,M['brass'])
 else:
  cube('LUNCH_board',r,(x,.78,.18),(1.5,1.1,.13),M['oak'],.08)
  for gx in [-.55,-.4,-.25,.25,.4,.55]:cube(f'LUNCH_board_grain_{gx}',r,(x+gx,.78,.25),(.012,.9,.008),M['skin'],.003)
for i,(key,matkey) in enumerate([('VEG','foodgreen'),('TOMATO','foodred'),('PASTA','foodyellow'),('SAUCE','foodred'),('BREAD','oak')]):
 p=prop('LUNCH',key,r,(-2.55+i*1.25,-.95,.15))
 if key=='VEG':
  for leaf in range(4):sphere(f'LUNCH_VEG_LEAF_{leaf}',p,((leaf%2)*.14-.07,(leaf//2)*.12-.06,.24),(.17,.13,.09),M['foodgreen'],16)
  rod('LUNCH_VEG_STEM',p,(0,0,.17),(0,0,.38),.025,M['cream'])
 elif key=='TOMATO':
  sphere('LUNCH_TOMATO',p,(0,0,.22),(.28,.27,.23),M[matkey],20);cylinder('LUNCH_TOMATO_STEM',p,(0,0,.44),.025,.06,M['green'],12)
 elif key=='PASTA':
  for strand in range(5):cylinder(f'LUNCH_PASTA_{strand}',p,((strand-2)*.06,0,.21),.025,.5,M[matkey],12,(math.pi/2,0,0))
 elif key=='SAUCE':
  cylinder('LUNCH_SAUCE_JAR',p,(0,0,.22),.18,.38,M['foodred'],24);cylinder('LUNCH_SAUCE_LID',p,(0,0,.43),.2,.06,M['brass'],24);cube('LUNCH_SAUCE_LABEL',p,(0,-.17,.23),(.18,.02,.12),M['cream'],.015)
 else:
  sphere('LUNCH_BREAD_LOAF',p,(0,0,.22),(.32,.23,.22),M['oak'],20)
  for cut in [-.09,0,.09]:cube(f'LUNCH_BREAD_SCORE_{cut}',p,(cut,-.01,.41),(.025,.16,.012),M['cream'],.006)
 slot_height('LUNCH',key,r,(-1.6+(i%3)*.95,.7+(i//3)*.55,.32),.24)

# Export a single small asset library; the runtime clones only the active scene.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_apply=True,export_cameras=False,export_lights=False)
print(f'Exported Blender minigame kit: {OUT} ({len(bpy.context.scene.objects)} objects)')
