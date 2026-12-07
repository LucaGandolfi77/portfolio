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
scene.cycles.samples = 32
scene.cycles.use_denoising = False

scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'


def lin(h):
    h = h.lstrip('#')
    f = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4))


# Warm lilac world (acts as the icon background); ambient light is bright and soft
world = bpy.data.worlds.new('SpaceWorld')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = lin('#b9a6f0') + (1.0,)
bg.inputs['Strength'].default_value = 1.1

# Low poly backdrop: peach planet + butter moon + faceted stars (rendered only in opaque icons)
def flat_mat(name, hexcol):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(hexcol) + (1.0,)
    b.inputs['Roughness'].default_value = 1.0
    return m

backdrop = []
def ico(name, loc, r, hexcol, sub=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(flat_mat(name + 'M', hexcol))
    for poly in o.data.polygons:
        poly.use_smooth = False
    backdrop.append(o)

ico('Planet', (1.9, 3.4, 0.8), 1.2, '#ff9a76')
ico('Moon', (-1.9, 2.4, 1.5), 0.5, '#ffe29a')
ico('Rock1', (-2.0, 1.6, 0.1), 0.28, '#8f7fd0', 0)
ico('Rock2', (2.2, 1.0, 0.9), 0.22, '#8f7fd0', 0)

# Camera (pulled back so the alien sits inside the maskable safe zone)
cam_data = bpy.data.cameras.new('IconCam')
cam_data.lens = 52
cam_obj = bpy.data.objects.new('IconCam', cam_data)
bpy.context.collection.objects.link(cam_obj)
cam_obj.location = Vector((2.1, -2.6, 1.9))
direction = Vector((0.0, 0.1, 0.55)) - cam_obj.location
cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam_obj


def add_light(name, ltype, loc, energy, color):
    ld = bpy.data.lights.new(name, type=ltype)
    ld.energy = energy
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = Vector(loc)
    d = Vector((0, 0, 0.5)) - lo.location
    lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

add_light('KeyLight', 'AREA', (-2.5, -2.5, 4.0), 260.0, (1.0, 0.93, 0.82))
add_light('FillLight', 'AREA', (3.0, -1.5, 2.0), 90.0, (0.85, 0.85, 1.0))

# 1. Transparent portrait (no backdrop)
for o in backdrop:
    o.hide_render = True
scene.render.film_transparent = True
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.filepath = os.path.join(OUT, 'alien-portrait.png')
bpy.ops.render.render(write_still=True)

# 2. Opaque PWA icon 512x512 and 3. 192x192
for o in backdrop:
    o.hide_render = False
scene.render.film_transparent = False
scene.render.filepath = os.path.join(OUT, 'icon-512.png')
bpy.ops.render.render(write_still=True)

scene.render.resolution_x = 192
scene.render.resolution_y = 192
scene.render.filepath = os.path.join(OUT, 'icon-192.png')
bpy.ops.render.render(write_still=True)

print('rendered icons in', OUT)
