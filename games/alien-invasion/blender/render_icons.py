"""Renders PWA icons (512, 192) and transparent alien portrait from models/alien.glb."""
import bpy
import os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
GLB = os.path.join(ROOT, 'models', 'alien.glb')
OUT = os.path.join(ROOT, 'icons')
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

# Remove DroneRoot so only AlienRoot is framed
drone = bpy.data.objects.get('DroneRoot')
if drone:
    for c in list(drone.children_recursive):
        bpy.data.objects.remove(c, do_unlink=True)
    bpy.data.objects.remove(drone, do_unlink=True)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24
scene.cycles.use_denoising = False

scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'

# World background (deep space obsidian)
world = bpy.data.worlds.new('SpaceWorld')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs['Color'].default_value = (0.02, 0.03, 0.07, 1.0)
    bg.inputs['Strength'].default_value = 1.0

# Camera
cam_data = bpy.data.cameras.new('IconCam')
cam_data.lens = 42
cam_obj = bpy.data.objects.new('IconCam', cam_data)
bpy.context.collection.objects.link(cam_obj)
cam_obj.location = Vector((1.85, -2.05, 1.65))
direction = Vector((0.0, 0.0, 0.55)) - cam_obj.location
cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam_obj

# Lights: key cyan, rim magenta, fill green
def add_light(name, ltype, loc, energy, color):
    ld = bpy.data.lights.new(name, type=ltype)
    ld.energy = energy
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = Vector(loc)
    d = Vector((0, 0, 0.5)) - lo.location
    lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

add_light('KeyLight', 'AREA', (2.5, -2.5, 3.5), 180.0, (0.6, 0.95, 1.0))
add_light('RimLight', 'AREA', (-2.8, 2.2, 2.4), 220.0, (0.0, 1.0, 0.65))
add_light('FillLight', 'AREA', (-2.0, -2.0, 1.5), 80.0, (0.95, 0.25, 0.55))

# 1. Transparent portrait
scene.render.film_transparent = True
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.filepath = os.path.join(OUT, 'alien-portrait.png')
bpy.ops.render.render(write_still=True)

# 2. Opaque PWA icon 512x512
scene.render.film_transparent = False
scene.render.filepath = os.path.join(OUT, 'icon-512.png')
bpy.ops.render.render(write_still=True)

# 3. Opaque PWA icon 192x192
scene.render.resolution_x = 192
scene.render.resolution_y = 192
scene.render.filepath = os.path.join(OUT, 'icon-192.png')
bpy.ops.render.render(write_still=True)

print('rendered icons in', OUT)
