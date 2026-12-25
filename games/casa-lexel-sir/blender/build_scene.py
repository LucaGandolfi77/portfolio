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
for x,y,sx,sy in [(-5.4,-.08,3.2,.08),(-4,-2.35,5.8,.08),(4,-2.35,5.8,.08),(1.2,-1.9,.08,2.3),(0,3.15,.08,3.4)]:cube('Battiscopa interno',(x,y,.27),(sx,sy,.14),wood,.025)
# The M16 wall has a real, visible gap at its mission marker. Keep the two
# installed lengths in place and let the mission props show the broken ends.
cube('Battiscopa interno',(-1.35,2.62,.27),(.16,3.86,.14),wood,.025)
# Subtle paving joints, stepping stones and leafy shrubs break up the large lawn.
for i in range(7):cube('Giunto pavé',(0,5.25+i*.58,.125),(13.7,.025,.02),cream,.009)
for x,y in [(-10,6.2),(-9,4.7),(9,6.5),(10,4.8),(10,-1.2)]:
 cylinder('Vaso giardino',(x,y,.25),.34,.48,roof);sphere('Arbusto',(x,y,.74),(.55,.48,.62),fabric)
 for dx,dy in [(-.22,0),(.18,.1),(0,-.2)]:sphere('Foglia arbusto',(x+dx,y+dy,.95),(.27,.25,.32),grass,24,16)
for x,y in [(-8,6),(-6.6,6),(-5.2,6),(-3.8,6),(4.5,6),(6,6)]:sphere('Pietra vialetto',(x,y,.16),(.38,.28,.1),path,24,16)
for i in range(5):cube(f'MISSION_M07_Catasta legna {i+1}',(-8.2+i*.5,1,.45),(.45,2,.35),wood,.05)
for i in range(5):cube(f'MISSION_M06_Mattonella da raccogliere {i+1}',(8+i*.35,-4,.16),(.3,.35,.12),roof,.02)
# Mission dressing: small, themed Blender props point to every nearby task.
# Coordinates here use Three.js world space (x, z); Blender stores depth on Y.
rust=mat('ferro ossidato',(.30,.20,.13),.42);steel=mat('acciaio opaco',(.40,.47,.47),.36);dust=mat('polvere chiara',(.66,.56,.42));paperbox=mat('cartone avana',(.53,.36,.19));rubber=mat('gomma grafite',(.08,.095,.085));greenpaint=mat('vernice verde salvia',(.39,.55,.31));stain=mat('aloni grigi',(.34,.34,.29));
def mloc(x,z,h):return (x,-z,h)
def mbox(mid,part,x,z,h,size,material,bevel=.025):return cube(f'MISSION_{mid}_{part}',mloc(x,z,h),size,material,bevel)
def msphere(mid,part,x,z,h,size,material):return sphere(f'MISSION_{mid}_{part}',mloc(x,z,h),size,material,20,12)
def mcylinder(mid,part,x,z,h,radius,depth,material,vertices=20):return cylinder(f'MISSION_{mid}_{part}',mloc(x,z,h),radius,depth,material,vertices)

# Camera di Sir: a folded sheet pack and a labelled linen box, without placing the bed.
mbox('M01','scatola-biancheria',-4,-2,.19,(.78,.6,.36),paperbox)
mbox('M01','pacco-lenzuola',-3.98,-2,.42,(.55,.46,.12),cream,.07)
for dx in (-.22,.22):mbox('M01',f'etichetta-{dx}',-4+dx,-2.31,.2,(.1,.015,.1),brass,.008)

# Bagno: replacement U-trap, worn faucet handles and a service wrench.
mcylinder('M02','scarico',-5,1.4,.28,.045,.58,steel)
for dz in (.04,.19):mbox('M02',f'tubo-{dz}',-5,1.4+dz,.26,(.44,.05,.05),steel,.02)
mbox('M02','rubinetto',-5,1.4,.5,(.22,.1,.07),brass,.025)
mbox('M02','chiave',-4.62,1.26,.11,(.38,.07,.045),steel,.025)

# Sala sport: a rolled mat and two compact weights near the equipment area.
mcylinder('M03','tappetino-arrotolato',4,-4,.16,.13,.62,teal)
for i,x in enumerate((3.55,4.38),1):
 mcylinder('M03',f'manubrio-{i}',x,-4.55,.16,.12,.17,steel)
 mcylinder('M03',f'impugnatura-{i}',x,-4.55,.16,.045,.28,rubber)

# Cucina: open compressor grille, loose screw and an unplugged connector.
mbox('M04','griglia-frigo',5,4,.13,(.6,.38,.08),steel,.025)
for i in range(4):mbox('M04',f'aletta-{i}',4.78+i*.14,4,.18,(.035,.33,.045),rubber,.01)
mcylinder('M04','connettore',5.38,4.22,.12,.075,.09,brass)

# Vialetto: compact pressure washer with hose, lance and a dirty tile patch.
mbox('M05','pulivapor-corpo',0,-7,.35,(.58,.42,.55),teal,.08)
for x in (-.21,.21):mcylinder('M05',f'ruota-{x}',x,-7.12,.13,.13,.09,rubber)
mbox('M05','serbatoio',0,-7,.67,(.31,.27,.15),cream,.04)
mcylinder('M05','tubo-arrotolato',.4,-7,.18,.23,.06,rubber)
mbox('M05','lancia',.57,-6.82,.35,(.06,.42,.055),steel,.025)
for i in range(5):mbox('M05',f'alone-pavimento-{i}',-.55+i*.23,-7.53,.115,(.19,.12,.012),stain,.018)

# Giardino: a few cracked, irregular tile pieces beside the existing tile pile.
for i,(dx,dz,rot) in enumerate([(-.18,0,.2),(.12,.06,-.3),(.28,-.12,.4),(-.08,-.2,-.18)],1):
 shard=mbox('M06',f'mattonella-rotta-{i}',8+dx,4+dz,.1+i*.012,(.34,.27,.07),roof,.012);shard.rotation_euler[2]=rot
mbox('M06','polvere',8.18,4.12,.07,(.42,.3,.035),dust,.04)

# Legnaia: a strap and cut ends make the existing stack read as a pickup task.
mbox('M07','cinghia',-8.2,-1,.48,(.08,1.92,.025),brass,.01)
for i in range(3):mcylinder('M07',f'anello-legno-{i}',-8.35+i*.32,-2.05,.47,.11,.015,oak,16)

# Mansarda: labelled storage cartons, a folded cloth and dust motes.
for i,(x,z,w,h) in enumerate([(-4.42,-4,.58,.48),(-3.78,-4,.48,.4),(-4.08,-3.48,.45,.36)],1):
 mbox('M08',f'scatola-{i}',x,z,.2+h/2,(w,.52,h),paperbox,.04)
 mbox('M08',f'nastro-{i}',x,z-.27,.2+h/2,(.045,.012,h*.86),cream,.006)
for i in range(4):msphere('M08',f'polvere-{i}',-4.55+i*.28,-3.63,.37+(i%2)*.13,(.035,.025,.025),dust)

# Ferrivecchi: bent pipe, old hub and a scuffed enamel can.
mcylinder('M09','tubo-ruggine',6.82,2,.14,.075,.82,rust,16).rotation_euler[1]=math.pi/2
mcylinder('M09','cerchione',7.4,2,.22,.3,.12,steel,28)
mcylinder('M09','mozzo',7.4,2,.22,.12,.14,rust,20)
mbox('M09','latta-schiacciata',6.96,2.42,.16,(.38,.28,.25),rust,.055)
for i in range(3):mcylinder('M09',f'vite-{i}',7.05+i*.17,1.79,.08,.028,.045,steel,12)

# Fumetti: bright spines and numbered issue tabs near the sorting point.
for i,(x,z,c) in enumerate([(-4,3.7,'comicred'),(-3.96,3.7,'comicblue'),(-3.92,3.7,'comicgold'),(-3.88,3.7,'comicpurple')],1):
 mbox('M10',f'fumetto-{i}',x,z,.14+i*.11,(.52,.38,.08),[paper,roof,teal,brass][i-1],.012)
 mbox('M10',f'dorso-{i}',x-.24,z,.19+i*.11,(.025,.34,.035),cream,.006)

# Mobili antichi: a small carved side table with brass pulls, set beside the attic boxes.
mbox('M11','tavolino-antico',-2.95,-4,.43,(.72,.5,.13),wood,.055)
for x in (-3.22,-2.68):mbox('M11',f'gamba-{x}',x,-4,.22,(.07,.42,.42),wood,.025)
mbox('M11','cassetto',-2.95,-4.27,.39,(.43,.04,.16),oak,.02)
mcylinder('M11','pomello',-2.95,-4.31,.39,.035,.06,brass,16)
mbox('M11','targhetta-lotto',-2.7,-3.68,.54,(.27,.12,.035),cream,.012)

# Orto: leaf clusters along the existing raised beds, with flowers kept separate.
for i,x in enumerate((-5.42,-5.08,-4.75),1):
 leaf=msphere('M12',f'erbaccia-{i}',x,7,.35,(.07,.06,.22),grass);leaf.rotation_euler[1]=(-1)**i*.4
 rodstart=mloc(x,7,.13);rodend=mloc(x+.12,7,.49)
 a=tuple((rodstart[k]+rodend[k])/2 for k in range(3));vec=tuple(rodend[k]-rodstart[k] for k in range(3));weed=cylinder(f'MISSION_M12_gambo-{i}',a,.024,math.sqrt(sum(v*v for v in vec)),greenpaint,12);weed.rotation_euler[1]=math.atan2(vec[0],vec[2])

# Tapparella: dusty louvres and a small cleaning brush near the window.
for i in range(5):mbox('M13',f'louvre-{i}',-6,1,.35+i*.12,(.08,.72,.035),teal,.012)
mbox('M13','spazzola',-5.62,1.13,.14,(.38,.12,.1),wood,.035)
for i in range(5):mbox('M13',f'filo-spazzola-{i}',-5.45+i*.07,1.13,.085,(.025,.08,.06),cream,.006)

# Corridoio: a paint pot, lid and a ready roller; the empty can signals the work.
mcylinder('M14','barattolo-vernice',.58,0,.23,.18,.42,greenpaint,24)
mcylinder('M14','coperchio',.58,0,.45,.19,.035,steel,24)
mbox('M14','rullo-pronto',.95,.2,.3,(.38,.07,.08),cream,.04)
mcylinder('M14','manico-rullo',1.1,.2,.18,.025,.23,wood,12)

# Crepe: a plaster chip board with a fine zig-zag crack and fallen dust.
mbox('M15','intonaco-scheggiato',2,0,.61,(.78,.1,.92),plaster,.035)
for i,(dx,dz) in enumerate([(-.08,0),(.04,.13),(-.03,.25),(.1,.4),(.02,.55)],1):
 mbox('M15',f'crepa-{i}',2+dx,0,.3+dz,(.018,.045,.17),stain,.004)
for i in range(4):msphere('M15',f'calcinaccio-{i}',1.72+i*.14,.16,.09,(.07,.07,.045),dust)

# Battiscopa: an unmistakable broken section, two cracked ends and wood splinters.
for i,(y,length,angle) in enumerate([(.02,.42,-.16),(.48,.34,.2)],1):
 piece=cube(f'MISSION_M16_battiscopa-rotto-{i}',(-1.35,y,.27),(.16,length,.14),oak,.018);piece.rotation_euler[0]=angle
 chip=cube(f'MISSION_M16_scheggia-{i}',(-1.23,y,.35),(.11,.18,.065),cream,.008);chip.rotation_euler[2]=(-1)**i*.42
for i,(x,y,scale) in enumerate([(-1.08,.12,.14),(-1.2,.3,.11),(-1.02,.46,.12),(-1.32,.56,.09)],1):
 chip=msphere('M16',f'frammento-{i}',x,-y,.075,(scale,scale*.78,.035),oak);chip.rotation_euler[2]=i*.42
# A snapped length lies on the floor, making the repair point visible from a distance.
fallen=cube('MISSION_M16_tratto-a-terra',(-1.9,-.08,.055),(.14,.9,.07),oak,.015);fallen.rotation_euler[2]=-.12
for i in range(3):cube(f'MISSION_M16_scheggia-chiara-{i}',(-1.8+i*.1,.02+i*.06,.045),(.08,.15,.025),cream,.006)
# This replacement piece appears only after the baseboard mission is complete.
restored=cube('RESTORED_M16_battiscopa',(-1.35,.24,.27),(.16,.76,.14),oak,.02)

# Esterno: a camera kit, cable clips and a small weatherproof mount at the gate.
mbox('M17','scatola-camera',7,6,.17,(.52,.38,.3),paperbox,.035)
mbox('M17','supporto-muro',6.72,6,.62,(.16,.22,.5),steel,.04)
mcylinder('M17','obiettivo',6.68,6,.63,.085,.12,glass,20)
for i in range(3):mcylinder('M17',f'clip-cavo-{i}',7.25+i*.12,5.85,.13,.035,.07,brass,12)
mbox('M17','cavo',7.38,6.08,.13,(.52,.035,.035),rubber,.015)

# Lampadario: polish spray and folded cloth directly below the fixture.
mbox('M18','flacone-lucidante',3,-1,.22,(.16,.16,.38),glass,.045)
mcylinder('M18','spruzzino',3,-1,.44,.07,.07,cream,16)
mbox('M18','panno',3.3,-1,.095,(.42,.32,.045),cream,.035)
mbox('M18','scala-pedana',3.75,-1,.12,(.52,.36,.18),wood,.035)
# Join each mission's set dressing into a compact mesh while retaining its
# separate material slots. The runtime can then hide one whole clue per task.
for index in range(1,19):
 mission=f'M{index:02d}'
 parts=[ob for ob in bpy.context.scene.objects if ob.type=='MESH' and ob.name.startswith(f'MISSION_{mission}_')]
 if len(parts)<2:continue
 for ob in parts:
  bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
  for modifier in list(ob.modifiers):bpy.ops.object.modifier_apply(modifier=modifier.name)
 bpy.ops.object.select_all(action='DESELECT')
 for ob in parts:ob.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();bpy.context.object.name=f'MISSION_{mission}_CLUSTER'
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
