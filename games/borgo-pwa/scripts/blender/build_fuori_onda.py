"""Original Fuori Onda props. Run from the project root with Blender in background."""
import bpy
import math
from mathutils import Quaternion

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def material(name, color, metallic=0, rough=.42):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metallic
    p.inputs['Roughness'].default_value=rough
    return m
red=material('Smaltato rosso',(.43,.035,.025))
cream=material('Avorio',(.83,.69,.43))
black=material('Gomma antracite',(.028,.033,.039))
metal=material('Cromo satinato',(.48,.53,.55),.75)
wood=material('Noce',(.20,.08,.035))
green=material('Verde segnale',(.05,.4,.19))
root=None
def group(name):
    global root
    root=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(root)
def finish(obj,name,mat):
    obj.name=name
    obj.data.materials.append(mat)
    obj.parent=root
    return obj
def box(name,loc,dim,mat,bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object
    o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    finish(o,name,mat)
    if bevel:
        b=o.modifiers.new('Bordi lavorati','BEVEL');b.width=bevel;b.segments=2
        n=o.modifiers.new('Normali','WEIGHTED_NORMAL')
    return o
def disc(name,loc,r,depth,mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=depth,location=loc,rotation=(math.pi/2,0,0))
    return finish(bpy.context.object,name,mat)
# Blender front is -Y, up is +Z.
group('FO_Radio')
box('Scocca',(0,0,.19),(.64,.19,.38),red,.045)
box('Pannello',(0,-.101,.2),(.56,.022,.28),cream)
box('Scala',( .10,-.12,.27),(.25,.02,.08),black,.01)
for i in range(9): box('Tacca',(-.005+i*.026,-.135,.27),(.006,.008,.035),cream,.002)
for x in [-.20,.20]: disc('Manopola',(x,-.135,.12),.046,.045,metal)
for i in range(6): box('Griglia',(-.10+i*.04,-.126,.19),(.018,.012,.055),black,.004)
box('Maniglia',(0,0,.405),(.40,.055,.038),black)
for x in [-.18,.18]: box('Supporto',(x,0,.38),(.034,.055,.06),metal)
group('FO_Tape')
box('Custodia',(0,0,.08),(.30,.055,.16),black,.012)
box('Etichetta',(0,-.031,.106),(.25,.009,.075),cream,.008)
for x in [-.073,.073]:
    disc('Bobina',(x,-.043,.08),.035,.012,metal)
    disc('Foro',(x,-.052,.08),.014,.012,black)
for i in range(3): box('Riga',(0,-.038,.12+i*.012),(.13,.006,.003),red,.001)
group('FO_Mixer')
box('Telaio',(0,0,.10),(.72,.42,.20),black)
box('Piano',(0,0,.207),(.68,.39,.025),metal)
for i in range(6):
    x=-.26+i*.104
    box('Corsa',(x,0,.224),(.014,.22,.012),black,.004)
    box('Fader',(x,-.04+(i%3)*.035,.24),(.054,.036,.03),cream,.008)
    box('Spia',(x,.145,.228),(.025,.025,.014),green if i%2 else red,.005)
group('FO_Piano')
box('Cassa',(0,0,1.05),(1.8,.72,.72),wood,.06)
box('Tastiera',(0,-.45,.82),(1.65,.31,.14),black)
for i in range(21):
    x=-.77+i*.077
    box('Tasto',(x,-.47,.90),(.073,.25,.06),cream,.004)
    if i%7 in (0,1,3,4,5): box('Diesis',(x+.036,-.40,.947),(.036,.14,.05),black,.004)
for x in [-.73,.73]:
    for y in [-.24,.24]: box('Gamba',(x,y,.39),(.10,.10,.78),wood)
group('FO_Stage')
box('Pedana',(0,0,.20),(3.2,2.1,.4),wood)
for x in [-1.4,1.4]:
    box('Colonna',(x,.75,1.45),(.09,.09,2.5),metal)
box('Trave',(0,.75,2.65),(3,.12,.12),metal)
for i in range(5):
    box('Lampada',(-1.15+i*.575,.70,2.48),(.26,.22,.25),red)
    disc('Lente',(-1.15+i*.575,.57,2.48),.09,.025,cream)

# Three reusable installations for the post-story town.
def cylinder(name,loc,r,depth,mat,rotation=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=depth,location=loc,rotation=rotation)
    return finish(bpy.context.object,name,mat)

group('FO_PublicMic')
cylinder('Base',(0,0,.065),.34,.13,black)
cylinder('Asta',(0,0,.83),.028,1.52,metal)
cylinder('Capsula',(0,-.055,1.62),.065,.25,black,(math.pi/3,0,0))
for i in range(4):
    cylinder('Griglia',(0,-.09-i*.014,1.65+i*.017),.068,.009,metal,(math.pi/3,0,0))
box('Leggio',(.66,0,.42),(.62,.47,.84),wood,.035)
box('Piano',(.66,0,.86),(.69,.53,.06),cream,.018)
box('Spia',(.66,-.247,.65),(.26,.025,.055),green,.009)

group('FO_MobileStudio')
box('Telaio',(0,0,.42),(1.5,.72,.56),black,.06)
for x in [-.55,.55]:
    for y in [-.35,.35]:
        cylinder('Ruota',(x,y,.15),.14,.09,black,(math.pi/2,0,0))
        cylinder('Mozzo',(x,y*1.14,.15),.065,.035,metal,(math.pi/2,0,0))
box('Piano',(0,0,.73),(1.57,.79,.10),cream)
box('Mixer',(-.12,0,.81),(1.15,.62,.08),metal)
for i in range(5):
    x=-.55+i*.21
    box('Corsa',(x,0,.86),(.018,.39,.02),black,.004)
    box('Fader',(x,-.12+(i%3)*.10,.88),(.08,.055,.04),cream,.006)
cylinder('Asta',(.58,.13,1.18),.025,.73,metal)
cylinder('Spia',(.58,.13,1.55),.065,.12,green)

group('FO_ArchiveCart')
box('Cassa',(0,0,.43),(1.12,.66,.42),wood,.035)
for x in [-.42,.42]:
    for y in [-.3,.3]:
        cylinder('Ruota',(x,y,.15),.14,.08,black,(math.pi/2,0,0))
box('Registratore',(0,0,.75),(.88,.49,.25),black)
box('Pannello',(0,0,.89),(.82,.43,.045),metal)
for x in [-.22,.22]:
    cylinder('Bobina',(x,0,.94),.15,.04,cream)
    cylinder('Perno',(x,0,.965),.045,.025,red)
box('Spia',(0,-.25,.78),(.22,.025,.06),green,.008)

# Merge by material inside each prop to keep runtime draw calls low.
for parent in [o for o in bpy.data.objects if o.type=='EMPTY' and o.name.startswith('FO_')]:
    by_material={}
    for obj in list(parent.children):
        if obj.type!='MESH': continue
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True);bpy.context.view_layer.objects.active=obj
        bpy.ops.object.convert(target='MESH')
        obj=bpy.context.object
        key=obj.data.materials[0].name
        by_material.setdefault(key,[]).append(obj)
    for material_name, objects in by_material.items():
        if len(objects)<2: continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects: obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.join()
        bpy.context.object.name=parent.name+'_'+material_name
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath='art/fuori-onda.blend')
bpy.ops.export_scene.gltf(filepath='public/models/fuori-onda.glb',export_format='GLB',export_apply=True)
