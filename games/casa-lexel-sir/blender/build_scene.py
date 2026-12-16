"""Build the detailed, softened Casa Lexel & Sir scene and export its GLB."""
import bpy, math, random
random.seed(47)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,color,rough=.82):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.roughness=rough
 if not m.node_tree:m.use_nodes=True
 principled=m.node_tree.nodes.get('Principled BSDF')
 if principled:principled.inputs['Base Color'].default_value=(*color,1);principled.inputs['Roughness'].default_value=rough
 return m
plaster=mat('intonaco pesca',(.78,.53,.38)); wall=mat('intonaco interno',(.86,.75,.59)); roof=mat('coppi terracotta',(.42,.18,.12));wood=mat('noce caldo',(.29,.16,.09));oak=mat('rovere chiaro',(.55,.32,.13));tile=mat('graniglia',(.58,.48,.36));grass=mat('giardino',(.26,.36,.19));path=mat('pietra vialetto',(.48,.43,.36));teal=mat('persiana petrolio',(.08,.27,.25));yellow=mat('lime',(.76,.94,.30));denim=mat('denim',(.11,.22,.33));skin=mat('pelle',(.72,.43,.28))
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
rooms=[('Camera Sir',-4,1.55,5,2.9,wood),('Bagno',-4,-1.2,3,2,teal),('Corridoio',0,-.2,1.25,4.2,path),('Camera Lexel',-3.65,-3.65,6,2.48,wood),('Salone',3.65,.6,6,4.7,wood),('Sala sport',4,4,5,2,teal),('Cucina',3.65,-3.65,6,2.48,tile),('Mansarda',-3.8,4,5,2,roof)]
for n,x,y,sx,sy,m in rooms:cube('Pavimento '+n,(x,y,.15),(sx,sy,.14),m)
for x,y,sx,sy in [(-1.35,2.2,.14,4.7),(-5.4,-.1,3.2,.14),(-4,-2.35,5.8,.14),(4,-2.35,5.8,.14),(1.2,-1.9,.14,2.3),(0,3.15,.14,3.4)]:cube('Tramezzo',(x,y,.5),(sx,sy,.9),wall)
fabric=mat('tessuto salvia',(.38,.49,.39));cream=mat('lino chiaro',(.89,.82,.67));glass=mat('vetro azzurro',(.30,.58,.61),.22);brass=mat('ottone spazzolato',(.68,.46,.18),.35);paper=mat('copertine fumetti',(.75,.23,.13));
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
for x,y,sx,sy in [(-5.4,-.08,3.2,.08),(-1.35,2.2,.16,4.7),(-4,-2.35,5.8,.08),(4,-2.35,5.8,.08),(1.2,-1.9,.08,2.3),(0,3.15,.08,3.4)]:cube('Battiscopa interno',(x,y,.27),(sx,sy,.14),wood,.025)
# Subtle paving joints, stepping stones and leafy shrubs break up the large lawn.
for i in range(7):cube('Giunto pavé',(0,5.25+i*.58,.125),(13.7,.025,.02),cream,.009)
for x,y in [(-10,6.2),(-9,4.7),(9,6.5),(10,4.8),(10,-1.2)]:
 cylinder('Vaso giardino',(x,y,.25),.34,.48,roof);sphere('Arbusto',(x,y,.74),(.55,.48,.62),fabric)
 for dx,dy in [(-.22,0),(.18,.1),(0,-.2)]:sphere('Foglia arbusto',(x+dx,y+dy,.95),(.27,.25,.32),grass,24,16)
for x,y in [(-8,6),(-6.6,6),(-5.2,6),(-3.8,6),(4.5,6),(6,6)]:sphere('Pietra vialetto',(x,y,.16),(.38,.28,.1),path,24,16)
for i in range(5):cube('Catasta legna',(-8.2+i*.5,1,.45),(.45,2,.35),wood,.05)
for i in range(5):cube('Mattonella da raccogliere',(8+i*.35,-4,.16),(.3,.35,.12),roof,.02)
# Garden avenue and terracotta rooftops beyond the lot
leaf=mat('cipresso',(.038,.125,.065))
olive=mat('olivo',(.135,.262,.122))
coral=mat('geranio',(.85,.067,.036))
ink=mat('grafite',(.018,.021,.029))
white=mat('cotone',(.9,.84,.72))
cube('Passaggio',(0,-9,.025),(2.65,8,.15),path)
for side in [-1,1]:
 for i in range(5):
  x=side*(8.9+i*.95)
  y=-6-i*1.17
  cylinder('Tronco',(x,y,1.2),.12,2.5,wood,12)
  sphere('Cipresso',(x,y,2.8),(.65,.65,2.3+random.random()),leaf,12,10)
 for i in range(9):
  x=side*(1.9+i*.71)
  sphere('Siepe',(x,-5.85,.29),(.54,.51,.42+random.random()*.18),olive,12,8)
  for j in range(4):
   sphere('Fiori',(x+random.uniform(-.35,.35),-6.15,.59+random.random()*.18),(.087,.084,.093),coral if i%3 else white,8,6)
for i in range(16):
 a=i*math.pi/8
 x,y=math.sin(a)*24,math.cos(a)*24
 h=random.uniform(3.8,7.1)
 cube('Villa',(x,y,h/2),(6,5,h),[wall,plaster,tile][i%3],0)
 for side in (-1,1):
  cube('Falda',(x,y+side*1.36,h+.46),(6.55,3,.18),roof,0).rotation_euler.x=-side*.34
  for j in (-2,0,2):
   cube('Scuri',(x+j,y+side*2.52,h-1.6),(1,.1,1.62),teal,0)
 x,y=math.sin(a+.16)*18,math.cos(a+.16)*18
 cylinder('Pino',(x,y,2.55),.18,5.2,wood,12)
 for j in range(6):
  sphere('Fronda',(x+1.45*math.sin(j),y+1.45*math.cos(j),random.uniform(4.5,5.7)),(2,1.9,1.32),leaf if j%2 else olive,12,8)
# Merge scenery by material to limit mobile draw calls.
for material in list(bpy.data.materials):
 parts=[o for o in bpy.context.scene.objects if o.name.split('.')[0] in ('Villa','Falda','Scuri','Pino','Fronda','Siepe','Fiori','Tronco','Cipresso') and o.active_material==material]
 if len(parts)>1:
  bpy.ops.object.select_all(action='DESELECT')
  for ob in parts:ob.select_set(True)
  bpy.context.view_layer.objects.active=parts[0]
  bpy.ops.object.join()
  bpy.context.object.name='Borgo_'+material.name
# Rounded silhouettes with independent limbs for runtime animation.
for name,x,shirt in [('Lexel',0,mat('giacca senape',(.88,.365,.035))),('Sir',1.8,teal)]:
 def body(part,dx,y,z,w,d,h,m):
  return sphere(name+'_'+part,(x+dx,y,z),(w,d,h),m,20,14)
 hair=mat(name+' capelli',(.048,.024,.016) if name=='Lexel' else (.146,.063,.029))
 body('bacino',0,0,.856,.206,.143,.138,denim)
 body('giacca',0,0,1.14,.235,.164,.337,shirt)
 body('orlo',0,0,.952,.223,.149,.121,shirt)
 body('spalle',0,0,1.334,.276,.153,.143,shirt)
 body('collo',0,0,1.475,.095,.104,.116,skin)
 body('testa',0,0,1.649,.154,.157,.21,skin)
 body('naso',0,-.153,1.632,.027,.039,.037,skin)
 body('capelli',0,.034,1.747,.168,.168,.15,hair)
 body('nuca',0,.111,1.654,.146,.069,.132,hair)
 for i in range(7):
  body('ciocca',.114*math.sin(i),.105*math.cos(i),1.817+.016*math.sin(i*3),.074,.089,.073,hair)
 body('cappuccio',0,.128,1.346,.205,.117,.119,shirt)
 for side in (-1,1):
  body('orecchio',side*.149,0,1.642,.025,.034,.045,skin)
  body('occhio',side*.061,-.144,1.671,.015,.013,.019,ink)
  body('sopracciglio',side*.061,-.139,1.706,.034,.012,.008,hair)
  body('braccio',side*.257,0,1.208,.085,.097,.223,shirt).rotation_euler.y=-side*.13
  body('braccio',side*.29,-.028,.989,.067,.079,.185,shirt)
  body('braccio',side*.292,-.049,.82,.057,.061,.099,skin)
  body('gamba',side*.104,0,.66,.108,.122,.277,denim)
  body('gamba',side*.112,.012,.326,.082,.091,.266,denim)
  body('gamba',side*.112,-.048,.101,.091,.161,.085,ink)
  body('gamba',side*.112,-.05,.048,.095,.166,.037,white)
 if name=='Sir':
  cube(name+'_zaino',(x,.187,1.155),(.355,.176,.43),wood,.07)
  cube(name+'_tasca',(x,.283,1.074),(.283,.067,.179),roof,.03)
 else:
  body('chignon',0,.162,1.833,.104,.1,.105,hair)
  body('borsa',0,.176,1.149,.176,.075,.09,ink).rotation_euler.y=.38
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
itemcube('comodino','scocca',(0,0,.48),(.82,.72,.92),wood,.06);itemcube('comodino','piano',(0,0,.97),(.9,.78,.1),cream,.035)
for z in [.33,.61]:
 itemcube('comodino',f'cassetto_{z}',(0,-.375,z),(.68,.055,.22),oak,.025);itemcylinder('comodino',f'pomello_{z}',(0,-.42,z),.035,.07,brass)
for x in [-.31,.31]:
 for y in [-.25,.25]:itemcube('comodino',f'piede_{x}_{y}',(x,y,.11),(.1,.1,.22),wood,.025)
itemcube('poltrona','seduta',(0,-.02,.52),(1.08,.88,.25),fabric,.12);itemcube('poltrona','schienale',(0,.34,1.02),(1.08,.24,.92),fabric,.12)
for x in [-.49,.49]:itemcube('poltrona',f'bracciolo_{x}',(x,-.02,.78),(.18,.84,.48),fabric,.09)
for x in [-.39,.39]:
 for y in [-.3,.3]:itemcube('poltrona',f'piede_{x}_{y}',(x,y,.2),(.09,.1,.4),wood,.025)
itemcube('poltrona','cuscino',(0,-.14,.68),(.62,.54,.11),cream,.05)
itemcylinder('lampada','base',(0,0,.1),.31,.18,brass);itemcylinder('lampada','stelo',(0,0,.95),.055,1.6,wood)
itemcylinder('lampada','snodo',(0,0,1.78),.16,.16,brass);itemcube('lampada','paralume',(0,0,2.02),(.58,.58,.5),cream,.16)
itemcube('madia','corpo',(0,0,.72),(1.8,.62,1.34),wood,.055);itemcube('madia','piano',(0,0,1.43),(1.94,.72,.12),cream,.04)
for x in [-.52,0,.52]:
 itemcube('madia',f'anta_{x}',(x,-.33,.75),(.48,.055,.91),oak,.025);itemcylinder('madia',f'maniglia_{x}',(x+.16,-.39,.75),.026,.08,brass)
for x in [-.67,.67]:
 for y in [-.2,.2]:itemcube('madia',f'piede_{x}_{y}',(x,y,.12),(.12,.12,.24),wood,.025)
mirror=mat('specchio argentato',(.56,.72,.75),.2);mirror.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value=.72
itemcube('specchio','piede',(0,0,.12),(1.0,.48,.2),wood,.06);itemcube('specchio','cornice',(0,0,1.2),(1.05,.14,1.94),brass,.18);itemcube('specchio','vetro',(0,-.081,1.2),(.79,.055,1.66),mirror,.1)
itemcylinder('pouf','base',(0,0,.28),.58,.5,fabric);itemcylinder('pouf','bordo',(0,0,.53),.56,.1,cream)
# A wall-ready Blender frame; the editor swaps the canvas material for the user's drawing.
for z in [-.55,.55]:itemcube('quadro',f'cornice_h_{z}',(0,-.05,z),(1.5,.12,.1),wood,.03)
for x in [-.7,.7]:itemcube('quadro',f'cornice_v_{x}',(x,-.05,0),(.1,.12,1.2),wood,.03)
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-.066,0),rotation=(math.pi/2,0,0));picture=bpy.context.object;picture.name='CATALOG_quadro_canvas';picture.dimensions=(1.28,.96,0);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);picture.data.materials.append(cream)
# Visible jagged crack decals double as repair targets in restoration mode.
crackmat=mat('intonaco scuro crepe',(.26,.17,.13),.95)
def crack(code,x,y,z):
 points=[(x,z),(x+.07,z+.13),(x-.04,z+.27),(x+.08,z+.39),(x+.02,z+.55)]
 for i in range(len(points)-1):
  a,b=points[i],points[i+1];dx=b[0]-a[0];dz=b[1]-a[1];segment=cube(f'Crack_{code}_{i}',((a[0]+b[0])/2,y,(a[1]+b[1])/2),(.026,.035,(dx*dx+dz*dz)**.5),crackmat,.006);segment.rotation_euler[1]=__import__('math').atan2(dx,dz)
crack('01',-2.2,4.87,.72);crack('02',1.2,4.87,1.28);crack('03',-2.8,-2.43,.31)
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='games/casa-lexel-sir/models/casa-scene.glb',export_format='GLB',use_selection=True,export_apply=True)
print('Exported Casa Lexel & Sir Blender scene')
