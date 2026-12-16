"""Build original low-poly Casa Lexel & Sir models and export a GLB."""
import bpy
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,color):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.roughness=.82;return m
plaster=mat('intonaco pesca',(.78,.53,.38)); wall=mat('intonaco interno',(.86,.75,.59)); roof=mat('coppi terracotta',(.42,.18,.12));wood=mat('noce caldo',(.29,.16,.09));tile=mat('graniglia',(.58,.48,.36));grass=mat('giardino',(.26,.36,.19));path=mat('pietra vialetto',(.48,.43,.36));teal=mat('persiana petrolio',(.08,.27,.25));yellow=mat('lime',(.76,.94,.30));denim=mat('denim',(.11,.22,.33));skin=mat('pelle',(.72,.43,.28))
def cube(name,loc,scale,material,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('bordi morbidi','BEVEL');mod.width=bevel;mod.segments=2;o.modifiers.new('normali morbide','WEIGHTED_NORMAL')
 return o
# House floor plan in metres, with its front wall omitted for third-person exploration.
cube('Terreno giardino',(0,0,-.18),(32,28,.25),grass);cube('Pavimento interno',(0,0,.02),(14,10,.18),tile);cube('Vialetto',(0,7,.01),(14,4,.2),path);cube('Terrazza',(-5,5.8,.12),(4,2.4,.18),path)
cube('Muro nord',(0,5,1.35),(14,.22,2.7),plaster);cube('Muro ovest',(-7,0,1.35),(.22,10,2.7),plaster);cube('Muro est',(7,0,1.35),(.22,10,2.7),plaster)
rooms=[('Camera Sir',-4,2,5,3,wood),('Bagno',-4,-1.2,3,2,tile),('Corridoio',0,-.2,1.5,6,path),('Camera Lexel',-3.5,-3.6,6,2.6,wood),('Salone',3,1,6,4,wall),('Sala sport',4,4,5,2,teal),('Cucina',3,-3.6,6,2.6,wall),('Mansarda',-3.8,4,5,2,roof)]
for n,x,y,sx,sy,m in rooms:cube('Pavimento '+n,(x,y,.15),(sx,sy,.14),m)
for x,y,sx,sy in [(-1.35,2.2,.14,4.7),(-5.4,-.1,3.2,.14),(.1,-3.05,13.4,.14),(1.2,-1.9,.14,2.3),(0,3.15,.14,3.4)]:cube('Tramezzo',(x,y,.5),(sx,sy,.9),wall)
cube('Letto camera Sir',(-4.4,2,.48),(2.3,1.4,.55),wood,.08);cube('Materasso Sir',(-4.4,2,.8),(2.15,1.3,.16),wall,.08);cube('Letto Lexel',(-4,-3.7,.48),(2.5,1.35,.55),wood,.08);cube('Frigorifero',(5,-4,.95),(.9,.9,1.8),teal,.08);cube('Mobile bagno',(-5,-1.4,.65),(1.5,.65,1.1),wood,.06);cube('Tavolo salone',(3,1,.65),(2.1,1.2,.18),wood,.06)
for x,y in [(2.1,.5),(3.8,.5),(2.1,1.5),(3.8,1.5)]:cube('Sedia',(x,y,.42),(.38,.38,.8),wood,.04)
for x,y in [(-6.86,3),(6.86,3),(-6.86,-2),(6.86,-2)]:cube('Persiana',(x,y,1.8),(.15,1.15,1.1),teal,.025)
for x in [-5.7,-4.7,-3.7]:cube('Aiola orto',(x,-7,.2),(.85,2.3,.35),wood,.04)
for i in range(5):cube('Catasta legna',(-8.2+i*.5,1,.45),(.45,2,.35),wood,.05)
for i in range(5):cube('Mattonella da raccogliere',(8+i*.35,-4,.16),(.3,.35,.12),roof,.02)
for name,x,shirt in [('Lexel',0,yellow),('Sir',1.8,denim)]:
 cube(name+'_corpo',(x,0,1),(.62,.42,.9),shirt,.12);bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.27,location=(x,0,1.65));bpy.context.object.name=name+'_testa';bpy.context.object.data.materials.append(skin)
 for side in [-1,1]:cube(name+'_gamba',(x+side*.17,0,.42),(.18,.22,.65),denim,.07);cube(name+'_braccio',(x+side*.4,0,1.03),(.17,.2,.65),shirt,.07)
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='games/casa-lexel-sir/models/casa-scene.glb',export_format='GLB',use_selection=True,export_apply=True)
print('Exported Casa Lexel & Sir Blender scene')
