"""Build the detailed, softened Casa Lexel & Sir scene and export its GLB."""
import bpy
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,color,rough=.82):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.roughness=rough
 principled=m.node_tree.nodes.get('Principled BSDF')
 if principled:principled.inputs['Base Color'].default_value=(*color,1);principled.inputs['Roughness'].default_value=rough
 return m
plaster=mat('intonaco pesca',(.78,.53,.38)); wall=mat('intonaco interno',(.86,.75,.59)); roof=mat('coppi terracotta',(.42,.18,.12));wood=mat('noce caldo',(.29,.16,.09));tile=mat('graniglia',(.58,.48,.36));grass=mat('giardino',(.26,.36,.19));path=mat('pietra vialetto',(.48,.43,.36));teal=mat('persiana petrolio',(.08,.27,.25));yellow=mat('lime',(.76,.94,.30));denim=mat('denim',(.11,.22,.33));skin=mat('pelle',(.72,.43,.28))
def cube(name,loc,scale,material,bevel=.035):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('bordi smussati','BEVEL');mod.width=min(bevel,min(scale)*.22);mod.segments=4;o.modifiers.new('normali morbide','WEIGHTED_NORMAL')
 return o
def sphere(name,loc,scale,material,segments=32,rings=20):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,radius=1,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(material)
 for face in o.data.polygons:face.use_smooth=True
 return o
def cylinder(name,loc,radius,depth,material,vertices=32):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=loc);o=bpy.context.object;o.name=name;o.data.materials.append(material)
 bevel=o.modifiers.new('bordo arrotondato','BEVEL');bevel.width=min(radius*.22,depth*.12);bevel.segments=3;o.modifiers.new('normali morbide','WEIGHTED_NORMAL')
 return o
# House floor plan in metres, with its front wall omitted for third-person exploration.
cube('Terreno giardino',(0,0,-.18),(32,28,.25),grass);cube('Pavimento interno',(0,0,.02),(14,10,.18),tile);cube('Vialetto',(0,7,.01),(14,4,.2),path);cube('Terrazza',(-5,5.8,.12),(4,2.4,.18),path)
cube('Muro nord',(0,5,1.35),(14,.22,2.7),plaster);cube('Muro ovest',(-7,0,1.35),(.22,10,2.7),plaster);cube('Muro est',(7,0,1.35),(.22,10,2.7),plaster)
rooms=[('Camera Sir',-4,2,5,3,wood),('Bagno',-4,-1.2,3,2,tile),('Corridoio',0,-.2,1.5,6,path),('Camera Lexel',-3.5,-3.6,6,2.6,wood),('Salone',3,1,6,4,wall),('Sala sport',4,4,5,2,teal),('Cucina',3,-3.6,6,2.6,wall),('Mansarda',-3.8,4,5,2,roof)]
for n,x,y,sx,sy,m in rooms:cube('Pavimento '+n,(x,y,.15),(sx,sy,.14),m)
for x,y,sx,sy in [(-1.35,2.2,.14,4.7),(-5.4,-.1,3.2,.14),(.1,-3.05,13.4,.14),(1.2,-1.9,.14,2.3),(0,3.15,.14,3.4)]:cube('Tramezzo',(x,y,.5),(sx,sy,.9),wall)
cube('Letto camera Sir',(-4.4,2,.48),(2.3,1.4,.55),wood,.08);cube('Materasso Sir',(-4.4,2,.8),(2.15,1.3,.16),wall,.08);cube('Letto Lexel',(-4,-3.7,.48),(2.5,1.35,.55),wood,.08);cube('Frigorifero',(5,-4,.95),(.9,.9,1.8),teal,.08);cube('Mobile bagno',(-5,-1.4,.65),(1.5,.65,1.1),wood,.06);cube('Tavolo salone',(3,1,.65),(2.1,1.2,.18),wood,.06)
for x,y in [(2.1,.5),(3.8,.5),(2.1,1.5),(3.8,1.5)]:cube('Sedia',(x,y,.42),(.38,.38,.8),wood,.04)
# Everyday details that give rooms scale and make mission locations recognizable.
fabric=mat('tessuto salvia',(.38,.49,.39));cream=mat('lino chiaro',(.89,.82,.67));glass=mat('vetro azzurro',(.30,.58,.61),.22);brass=mat('ottone spazzolato',(.68,.46,.18),.35);paper=mat('copertine fumetti',(.75,.23,.13));
cube('Tappeto salone',(3,1,.28),(3.2,2.4,.08),fabric,.04);cube('Tappeto camera Sir',(-4.1,1,.27),(2.4,1.8,.08),cream,.04)
cube('Divano salone',(4.8,1.8,.55),(2.3,.85,.85),fabric,.12);cube('Cuscino divano',(4.8,1.35,1.02),(.65,.18,.38),cream,.05)
cube('Mensola fumetti',(-5.6,-3.7,1.25),(.25,2.2,2.2),wood,.04)
for i in range(6):
 cube('Fumetto colorato',(-5.38,-4.55+i*.32,.8+i%2*.18),(.12,.25,.58),paper if i%2 else teal,.015)
cube('Credenza cucina',(3.5,-4.45,.65),(3,.55,1.1),wood,.06);cube('Piano cucina',(3.5,-4.45,1.24),(3.15,.62,.12),cream,.03)
cube('Forno cucina',(2.4,-4.1,.65),(.75,.07,.55),teal,.035);cube('Maniglia frigorifero',(5.34,-4.2,1.05),(.045,.07,.48),brass,.02)
cube('Lavabo bagno',(-5,-1.4,1.25),(.85,.58,.12),cream,.035);cube('Specchio bagno',(-6.3,-1.3,1.75),(.07,.9,1.05),glass,.035)
for x in [2,3.8]:
 bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.035,depth=.24,location=(x,1,.15));bpy.context.object.name='Gamba tavolo ottone';bpy.context.object.data.materials.append(brass)
# Picture frames, lamps, books and plants add small points of color to the pale interiors.
for x,y in [(-6.82,3.5),(6.82,2.5),(6.82,-2.8)]:
 cube('Cornice quadro',(x,y,1.65),(.07,.82,.65),wood,.025);cube('Stampa botanica',(x+(.045 if x<0 else -.045),y,1.65),(.025,.68,.51),fabric,.01)
for x,y in [(-5.7,3.6),(5.7,2.3),(2.2,-2.8)]:
 cube('Vaso in terracotta',(x,y,.42),(.42,.42,.42),roof,.06);cube('Pianta foglie',(x,y,.86),(.16,.16,.62),grass,.05)
for x,y in [(-3.5,2),(3,1)]:
 bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.12,depth=.12,location=(x,y,2.55));bpy.context.object.name='Rosone lampadario';bpy.context.object.data.materials.append(brass)
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.32,location=(x,y,2.22));bpy.context.object.name='Paralume vetro';bpy.context.object.data.materials.append(cream)
# Door frames and visible glazing on the shutters.
for x,y in [(-6.86,3),(6.86,3),(-6.86,-2),(6.86,-2)]:cube('Persiana',(x,y,1.8),(.15,1.15,1.1),teal,.025)
for x,y in [(-6.72,3),(6.72,3),(-6.72,-2),(6.72,-2)]:cube('Vetro finestra',(x,y,1.8),(.06,.9,.82),glass,.015)
for x in [-6,-4.9,-3.8]:cube('Aiola orto',(x,-7,.2),(.85,2.3,.35),wood,.04)
# Window trim, door panels and baseboards make the cutaway read as a finished home.
for x,y in [(-6.72,3),(6.72,3),(-6.72,-2),(6.72,-2)]:
 cube('Traverso finestra',(x,y,2.38),(.2,1.3,.12),cream,.035);cube('Davanzale',(x,y,1.22),(.27,1.35,.13),cream,.035)
 for side in [-1,1]:cube('Montante finestra',(x,y+side*.59,1.8),(.2,.1,1.02),cream,.025)
cube('Porta ingresso',(2.3,4.87,1.25),(1.05,.12,2.35),wood,.06);cube('Inserto porta',(2.3,4.78,1.42),(.72,.055,1.32),teal,.035);sphere('Pomello porta',(2.66,4.69,1.25),(.055,.055,.055),brass,20,12)
for x,y,sx,sy in [(-5.4,-.08,3.2,.08),(-1.35,2.2,.08,4.7),(.1,-3.05,13.4,.08),(1.2,-1.9,.08,2.3),(0,3.15,.08,3.4)]:cube('Battiscopa interno',(x,y,.27),(sx,sy,.14),wood,.025)
# Subtle paving joints, stepping stones and leafy shrubs break up the large lawn.
for i in range(7):cube('Giunto pavé',(0,5.25+i*.58,.125),(13.7,.025,.02),cream,.009)
for x,y in [(-10,6.2),(-9,4.7),(9,6.5),(10,4.8),(10,-1.2)]:
 cylinder('Vaso giardino',(x,y,.25),.34,.48,roof);sphere('Arbusto',(x,y,.74),(.55,.48,.62),fabric)
 for dx,dy in [(-.22,0),(.18,.1),(0,-.2)]:sphere('Foglia arbusto',(x+dx,y+dy,.95),(.27,.25,.32),grass,24,16)
for x,y in [(-8,6),(-6.6,6),(-5.2,6),(-3.8,6),(4.5,6),(6,6)]:sphere('Pietra vialetto',(x,y,.16),(.38,.28,.1),path,24,16)
for i in range(5):cube('Catasta legna',(-8.2+i*.5,1,.45),(.45,2,.35),wood,.05)
for i in range(5):cube('Mattonella da raccogliere',(8+i*.35,-4,.16),(.3,.35,.12),roof,.02)
for name,x,shirt in [('Lexel',0,yellow),('Sir',1.8,denim)]:
 cube(name+'_corpo',(x,0,1),(.62,.42,.9),shirt,.12);bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.27,location=(x,0,1.65));bpy.context.object.name=name+'_testa';bpy.context.object.data.materials.append(skin)
 hairmat=mat(name+' capelli',(.16,.105,.07));shoe=mat(name+' scarpe',(.13,.16,.17));detail=mat(name+' dettagli',(.94,.77,.48))
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.275,location=(x,.015,1.76));bpy.context.object.name=name+'_capelli';bpy.context.object.scale=(1,1,.48);bpy.context.object.data.materials.append(hairmat)
 # Eyes point toward the open front of the house (negative Blender Y).
 for side in [-1,1]:
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.026,location=(x+side*.075,-.245,1.68));bpy.context.object.name=name+'_occhio';bpy.context.object.data.materials.append(shoe)
  cube(name+'_gamba',(x+side*.17,0,.42),(.18,.22,.65),denim,.07);cube(name+'_braccio',(x+side*.4,0,1.03),(.17,.2,.65),shirt,.07);cube(name+'_scarpa',(x+side*.17,-.07,.105),(.25,.38,.16),shoe,.045)
 cube(name+'_colletto',(x,-.02,1.39),(.25,.45,.12),detail,.035)
 cube(name+'_stemma',(x,-.22,1.12),(.17,.035,.16),detail,.025)
 if name=='Sir':cube(name+'_zaino',(x,.27,1.08),(.44,.24,.55),teal,.08)
# Movable catalog pieces are authored around the origin; the game clones them
# into the rooms only after the player selects and places them.
def itemcube(item,part,loc,scale,material,bevel=.045):return cube(f'CATALOG_{item}_{part}',loc,scale,material,bevel)
def itemcylinder(item,part,loc,radius,depth,material):
 ob=cylinder(f'CATALOG_{item}_{part}',loc,radius,depth,material);return ob
itemcube('letto','base',(0,0,.26),(1.72,2.1,.42),wood);itemcube('letto','materasso',(0,-.02,.52),(1.62,1.96,.2),cream);itemcube('letto','testiera',(0,.98,.85),(1.8,.12,1.1),wood);itemcube('letto','coperta',(0,-.22,.65),(1.56,1.35,.09),fabric);itemcube('letto','cuscino',(.43,-.72,.68),(.62,.42,.12),cream)
itemcube('divano','base',(0,0,.28),(2.2,.92,.46),wood);itemcube('divano','seduta',(0,-.12,.57),(2.05,.68,.22),fabric);itemcube('divano','schienale',(0,.34,.91),(2.12,.23,.78),fabric);itemcube('divano','bracciolo_sx',(-1.02,-.04,.68),(.22,.88,.62),fabric);itemcube('divano','bracciolo_dx',(1.02,-.04,.68),(.22,.88,.62),fabric);itemcube('divano','cuscino_sx',(-.48,-.18,.72),(.68,.48,.12),cream);itemcube('divano','cuscino_dx',(.48,-.18,.72),(.68,.48,.12),cream)
itemcube('tavolo','piano',(0,0,.78),(1.8,1.1,.14),wood)
for x in [-.76,.76]:
 for y in [-.4,.4]:itemcube('tavolo',f'gamba_{x}_{y}',(x,y,.39),(.09,.09,.72),brass)
itemcube('sedia','seduta',(0,0,.47),(.48,.48,.12),wood);itemcube('sedia','schienale',(0,.2,.91),(.48,.1,.76),fabric)
for x in [-.18,.18]:
 for y in [-.18,.18]:itemcube('sedia',f'gamba_{x}_{y}',(x,y,.23),(.055,.055,.46),wood)
itemcube('libreria','fianchi',(-.48,0,1.05),(.09,.36,2.1),wood);itemcube('libreria','lato_dx',(.48,0,1.05),(.09,.36,2.1),wood)
for z in [.12,.72,1.32,1.98]:itemcube('libreria',f'ripiano_{z}',(0,0,z),(.98,.4,.09),wood)
for i in range(8):itemcube('libreria',f'libro_{i}',(-.32+(i%4)*.2,-.08,.46+(i//4)*.6),(.14,.24,.46),paper if i%2 else teal,.018)
itemcube('armadio','corpo',(0,0,1.1),(1.35,.65,2.2),wood);itemcube('armadio','anta_sx',(-.33,-.34,1.1),(.62,.055,2.05),cream);itemcube('armadio','anta_dx',(.33,-.34,1.1),(.62,.055,2.05),cream)
for x in [-.22,.22]:itemcylinder('armadio',f'maniglia_{x}',(x,-.4,1.1),.025,.18,brass)
itemcylinder('pianta','vaso',(0,0,.3),.3,.58,roof);sphere('CATALOG_pianta_chioma',(0,0,.97),(.53,.48,.58),grass,32,20);sphere('CATALOG_pianta_foglia_sx',(-.25,0,1.22),(.27,.26,.4),fabric,28,18);sphere('CATALOG_pianta_foglia_dx',(.24,.08,1.28),(.28,.26,.42),fabric,28,18)
itemcube('frigo','corpo',(0,0,.95),(.9,.84,1.9),teal);itemcube('frigo','sportello',(0,-.43,1.0),(.8,.055,1.72),cream);itemcube('frigo','maniglia',(.31,-.49,1.02),(.045,.045,.55),brass)
itemcube('scrivania','piano',(0,0,.78),(1.6,.75,.13),wood)
for x in [-.68,.68]:
 for y in [-.28,.28]:itemcube('scrivania',f'gamba_{x}_{y}',(x,y,.38),(.08,.08,.72),wood)
itemcube('palestra','tappetino',(0,0,.045),(1.1,2.1,.09),teal,.08)
for x in [-.42,.42]:
 itemcylinder('palestra',f'asta_{x}',(x,-.55,.18),.045,.52,brass)
 for y in [-.55,.55]:itemcylinder('palestra',f'peso_{x}_{y}',(x,y,.18),.13,.16,denim)
itemcube('tappeto','bordo',(0,0,.035),(2.5,1.8,.06),teal,.12);itemcube('tappeto','centro',(0,0,.07),(2.3,1.6,.035),fabric,.12)
# Visible jagged crack decals double as repair targets in restoration mode.
crackmat=mat('intonaco scuro crepe',(.26,.17,.13),.95)
def crack(code,x,y,z):
 points=[(x,z),(x+.07,z+.13),(x-.04,z+.27),(x+.08,z+.39),(x+.02,z+.55)]
 for i in range(len(points)-1):
  a,b=points[i],points[i+1];dx=b[0]-a[0];dz=b[1]-a[1];segment=cube(f'Crack_{code}_{i}',((a[0]+b[0])/2,y,(a[1]+b[1])/2),(.026,.035,(dx*dx+dz*dz)**.5),crackmat,.006);segment.rotation_euler[1]=__import__('math').atan2(dx,dz)
crack('01',-2.2,4.87,.72);crack('02',1.2,4.87,1.28);crack('03',-.5,3.055,.56)
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='games/casa-lexel-sir/models/casa-scene.glb',export_format='GLB',use_selection=True,export_apply=True)
print('Exported Casa Lexel & Sir Blender scene')
