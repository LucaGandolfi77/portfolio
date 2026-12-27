"""blender -b -P icon.py -- <out folder> : the app icon, 512 and the maskable one: the man, his eyes lit, in front of a brass gauge"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import cast
out = sys.argv[sys.argv.index('--') + 1]; reset(); p = Part(); cast.CAST['hero'](p); occlude(p, 12); make_mesh('hero', p); light_scene((512, 512), fov=26); s = bpy.context.scene; s.eevee.taa_render_samples = 48; s.render.film_transparent = False
for o in list(s.objects):
    if o.type == 'MESH' and o.name != 'hero': o.hide_render = True
def mat(name, c, em=0, metal=0, rough=.4):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if em: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = em
    return m
C = (-.115, .40, 1.625); back = mat('back', (.030, .010, .055), .8); brass = mat('brass', (.95, .55, .16), .12, .9, .3); red = mat('red', (.9, .06, .03), 2.6); ame = mat('ame', (.45, .16, 1.0), 3.2)
def add(o, m): o.data.materials.append(m); return o
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 1.2, 1.6), rotation=(math.pi / 2, 0, 0)); add(bpy.context.object, back)
bpy.ops.mesh.primitive_torus_add(major_radius=.375, minor_radius=.028, major_segments=96, location=C, rotation=(math.pi / 2, 0, 0)); add(bpy.context.object, brass)
for i in range(25):
    a = math.radians(225 - i * 270 / 24); r = .305; big = i % 4 == 0; bpy.ops.mesh.primitive_cube_add(size=1, location=(C[0] + math.cos(a) * r, C[1], C[2] + math.sin(a) * r), rotation=(0, -a, 0)); o = bpy.context.object; o.scale = (.075 if big else .045, .012, .016 if big else .009); add(o, red if i >= 18 else ame if big else brass)
r = math.radians(16); eye = (math.sin(r) * 1.42, -math.cos(r) * 1.42, 1.66); aim((eye, (0, 0, 1.615)))
for o in s.objects:
    if o.type == 'LIGHT': o.data.energy *= .5
s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.render.filepath = f'{out}/icon-512.png'; bpy.ops.render.render(write_still=True)
s.camera.data.angle *= 1.22; s.render.filepath = f'{out}/icon-maskable.png'; bpy.ops.render.render(write_still=True)
