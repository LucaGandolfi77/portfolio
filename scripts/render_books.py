"""Run from the repository root with blender -b -t 6 -P scripts/render_books.py."""
import bpy as b
from math import pi, cos, sin
from mathutils import Vector
import os

b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 12
s.cycles.use_denoising = True
s.render.film_transparent = True
s.render.resolution_x, s.render.resolution_y = 1400, 980
s.world = b.data.worlds.new('Studio')
s.world.color = (.32,.26,.4)
font = b.data.fonts.load(os.environ.get('BOOK_FONT','/System/Library/Fonts/Supplemental/Georgia.ttf'))

def material(color, metal=0, grain=0):
    m=b.data.materials.new(str(color))
    m.use_nodes=True
    nodes=m.node_tree.nodes
    surface=nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value=(*color,1)
    surface.inputs['Metallic'].default_value=metal
    surface.inputs['Roughness'].default_value=.32 if metal else .52
    if grain:
        texture=nodes.new('ShaderNodeTexNoise')
        texture.inputs['Scale'].default_value=grain
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.32
        bump.inputs['Distance'].default_value=.012
        m.node_tree.links.new(texture.outputs[0],bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs[0],surface.inputs['Normal'])
    return m

gold=material((1,.56,.16),.72)
paper=material((.96,.72,.44),0,100)
edge=material((.52,.29,.12))
def box(x,y,z,w,d,h,m,r=.002,angle=0):
    b.ops.mesh.primitive_cube_add(size=1)
    o=b.context.object
    o.dimensions=(w,d,h)
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.parent=root
    o.location=(x,y,z)
    o.rotation_euler.z=angle
    o.data.materials.append(m)
    mod=o.modifiers.new('Rounded','BEVEL')
    mod.width=r
    mod.segments=6
    mod.harden_normals=True
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o

def label(text,y,z,size,flat=False):
    b.ops.object.text_add()
    o=b.context.object
    o.parent=root
    o.location=(0,y,z)
    o.rotation_euler.x=0 if flat else pi/2
    t=o.data
    t.font=font
    t.body=text
    t.align_x=t.align_y='CENTER'
    t.size=size
    t.space_character=1.15
    t.extrude=.002
    t.materials.append(gold)

z=0
for i,(title,color,w,h,angle) in enumerate([
    ('GUERRA E PACE',(.028,.045,.155),5,.79,-.08),
    ('IL CONTE DI MONTECRISTO',(.265,.024,.044),4.8,.68,.18),
    ('DELITTO E CASTIGO',(.008,.108,.103),4.48,.69,-.17)]):
    b.ops.object.empty_add()
    root=b.context.object
    root.location.z=z+h/2
    root.rotation_euler.z=angle
    leather=material(color,0,85)
    a=w/2
    d=w*.32
    for side in (-1,1):
        box(0,0,side*(h/2-.039),w,2*d,.078,leather,.032)
        for offset in (.16,.21):
            box(0,side*(d-offset),h/2,w-offset*2,.013,.008,gold)
            box(side*(a-offset),0,h/2,.013,2*(d-offset),.008,gold)
    box(0,.04,0,w-.14,2*d-.24,h-.154,paper,.025)
    for n in range(1,27):
        box(a-.069,0,(n/27-.5)*(h-.18),.002,2*d-.22,.0025,edge)
    box(0,-d+.075,0,w,.35,h,leather,.16)
    for side in (-1,1):
        for off in (.22,.29,.63,.69):
            box(side*(a-off),-d+.07,0,.033,.36,h+.004,gold,.016)
        for sign in (-1,1):
            box(side*(a-.46),-d-.102,0,.14,.012,.014,gold).rotation_euler.y=sign*pi/4
        box(0,-d-.102,side*(h/2-.19),w-1.6,.01,.009,gold)
    label(title,-d-.105,0,.19 if i==1 else .23)
    if i==2:
        for n in range(48):
            t=n*pi/24
            box(.64*cos(t),.64*sin(t),h/2,.62 if n%4==0 else .38,.018,.009,gold,angle=t)
        label('LG',0,h/2,.32,True)
    z+=h

def aim(o):
    o.rotation_euler=(Vector((0,0,1.05))-o.location).to_track_quat('-Z','Y').to_euler()
for pos,power,tint,size in [
    ((-4,-4,6),750,(1,.82,.65),4),((5,-3,4),460,(.72,.8,1),4),
    ((1,4,4),950,(1,.55,.25),3),((0,-6,1),160,(1,.84,.64),3)]:
    b.ops.object.light_add(type='AREA',location=pos)
    lamp=b.context.object
    lamp.data.energy=power
    lamp.data.color=tint
    lamp.data.size=size
    aim(lamp)
b.ops.object.camera_add(location=(5,-12,5.9))
s.camera=b.context.object
aim(s.camera)
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=6.55
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=93
s.render.filepath=os.path.abspath('assets/images/books/stack.webp')
b.ops.render.render(write_still=True)
