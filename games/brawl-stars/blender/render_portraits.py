"""Renders the six lobby portraits from the brawlers.blend file.

Usage: blender -b -P render_portraits.py
"""
import bpy
import os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
BLEND = os.path.join(HERE, 'src', 'brawlers.blend')
OUT = os.path.join(ROOT, 'icons')

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
try:
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
except Exception:
    scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'

# Materials: use the baked vertex colours. Team parts get a blue portrait tint.
def vertex_material(mat, tint=None):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.7
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    if tint:
        mix = nt.nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Fac'].default_value = 1.0
        mix.inputs['Color2'].default_value = tint
        nt.links.new(vc.outputs['Color'], mix.inputs['Color1'])
        nt.links.new(mix.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

for mat in bpy.data.materials:
    if mat.name == 'Skin':
        vertex_material(mat)
    elif mat.name == 'Team':
        vertex_material(mat, (0.12, 0.45, 0.95, 1.0))

# soft studio lights
def area(name, loc, energy, size, color):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.shape = 'DISK'
    data.size = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector((0, 0, 1.1)) - obj.location).to_track_quat('-Z', 'Y').to_euler()

area('Key', (2.8, 4.2, 4.8), 900, 3.0, (1.0, 0.92, 0.82))
area('Fill', (-3.2, 2.6, 2.2), 420, 2.4, (0.62, 0.78, 1.0))
area('Rim', (0.0, -3.5, 3.8), 650, 2.0, (1.0, 0.55, 0.35))
world = bpy.data.worlds.new('PortraitWorld') if not bpy.data.worlds else bpy.data.worlds[0]
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs['Color'].default_value = (0.02, 0.025, 0.05, 1)
    bg.inputs['Strength'].default_value = 0.6

# camera in front of the brawlers (game z negative = Blender y positive)
cam_data = bpy.data.cameras.new('PortraitCam')
cam = bpy.data.objects.new('PortraitCam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 2.35
cam.location = Vector((2.15, 3.2, 1.55))
target = Vector((0, 0, 0.95))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()

os.makedirs(OUT, exist_ok=True)
ids = ['rocco', 'vex', 'lumen', 'mara', 'pip', 'nyx']
for bid in ids:
    for o in scene.objects:
        if o.type == 'MESH' and o.name.startswith('Brawler_'):
            o.hide_render = o.name != 'Brawler_' + bid.capitalize()
    scene.render.filepath = os.path.join(OUT, f'brawler-{bid}.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', scene.render.filepath)
