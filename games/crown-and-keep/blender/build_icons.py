"""blender --background --factory-startup --python blender/build_icons.py -- --out public/icons

Renders the app icons: a stone keep wearing a crown. The maskable versions leave the margin that phones cut away.
"""
import math
import os
import sys

import bpy

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out = os.path.abspath(argv[argv.index('--out') + 1] if '--out' in argv else 'public/icons')

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, rough=.8, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


STONE, PALE = material('stone', (.50, .47, .42)), material('pale', (.66, .62, .54))
DARK, WOOD = material('dark', (.03, .035, .04)), material('wood', (.22, .10, .045))
GOLD = material('gold', (.95, .58, .13), .28, .85)
BLUE = material('blue', (.03, .16, .62), .7)
GEM = material('gem', (.55, .03, .04), .15)


def finish(ob, mat, bevel=.03):
    ob.data.materials.append(mat)
    if bevel:
        mod = ob.modifiers.new('b', 'BEVEL')
        mod.width, mod.segments = bevel, 2
    return ob


def box(size, at, mat, turn=0.0, bevel=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, turn))
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(ob, mat, bevel)


def ring(radius, z, count, size, mat):
    for i in range(count):
        a = i / count * math.tau
        box(size, (math.cos(a) * radius, math.sin(a) * radius, z), mat, a)


bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=1.12, radius2=.98, depth=2.1, location=(0, 0, 1.05))
finish(bpy.context.object, STONE, .02)
for row in range(7):
    radius = 1.115 - row * .02
    for i in range(14):
        if (i * 5 + row * 3) % 4 == 0:
            a = (i + (row % 2) * .5) / 14 * math.tau
            box((.07, .36, .2), (math.cos(a) * radius, math.sin(a) * radius, .22 + row * .28), PALE, a, .02)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.2, depth=.24, location=(0, 0, 2.16))
finish(bpy.context.object, PALE)
ring(1.08, 2.42, 12, (.24, .36, .36), STONE)

front = -math.pi / 2
box((.62, .2, .8), (0, -1.06, .42), DARK, 0, .02)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.31, depth=.2, location=(0, -1.06, .82), rotation=(math.pi / 2, 0, 0))
finish(bpy.context.object, DARK, 0)
for x in (-.2, 0, .2):
    box((.17, .1, .92), (x, -1.13, .47), WOOD, 0, .02)
for side in (-1, 1):
    a = front + side * .62
    box((.08, .34, .95), (math.cos(a) * 1.1, math.sin(a) * 1.1, 1.42), BLUE, a, .01)
    box((.1, .42, .07), (math.cos(a) * 1.11, math.sin(a) * 1.11, 1.92), GOLD, a, .01)

# the crown: a band and eight points, each with a pearl
R, POINTS, STEPS = .86, 8, 96
verts, faces = [], []
for i in range(STEPS):
    a = i / STEPS * math.tau + front
    phase = abs((i / STEPS * POINTS + .5) % 1 - .5) * 2
    top = .42 + (1 - phase) * .62
    for r, z in ((R, 0), (R + .02 + top * .14, top), (R - .07 + top * .14, top), (R - .08, 0)):
        verts.append((math.cos(a) * r, math.sin(a) * r, z + 2.62))
for i in range(STEPS):
    j = (i + 1) % STEPS
    for k in range(4):
        faces.append((i * 4 + k, j * 4 + k, j * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4))
mesh = bpy.data.meshes.new('crown')
mesh.from_pydata(verts, [], faces)
crown = bpy.data.objects.new('crown', mesh)
scene.collection.objects.link(crown)
finish(crown, GOLD, 0)
for z in (2.68, 2.98):
    bpy.ops.mesh.primitive_torus_add(major_radius=R + .03 + (z - 2.62) * .14, minor_radius=.05, major_segments=64, location=(0, 0, z))
    finish(bpy.context.object, GOLD, 0)
for i in range(POINTS):
    a = i / POINTS * math.tau + front
    for r, z, size, mat in ((R + .18, 3.7, .1, GOLD), (R + .05, 2.83, .085, GEM if i % 2 == 0 else BLUE)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=size, location=(math.cos(a) * r, math.sin(a) * r, z))
        bpy.ops.object.shade_smooth()
        finish(bpy.context.object, mat, 0)

bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
finish(bpy.context.object, material('ground', (.07, .19, .11), 1), 0)


def light(kind, at, energy, color, size):
    data = bpy.data.lights.new(kind, 'AREA')
    data.energy, data.color, data.size = energy, color, size
    ob = bpy.data.objects.new(kind, data)
    ob.location = at
    ob.constraints.new('TRACK_TO').target = crown_target
    scene.collection.objects.link(ob)


crown_target = bpy.data.objects.new('target', None)
crown_target.location = (0, 0, 1.86)
scene.collection.objects.link(crown_target)
light('key', (-5, -6, 8), 1100, (1, .87, .68), 2.5)
light('fill', (6, -5, 3), 260, (.6, .78, 1), 5)
light('rim', (3, 6, 6), 900, (1, .8, .5), 3)
world = bpy.data.worlds.new('w')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.05, .13, .1, 1)
scene.world = world

camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
camera.data.type = 'ORTHO'
camera.location = (0, -11, 5.2)
camera.constraints.new('TRACK_TO').target = crown_target
scene.collection.objects.link(camera)
scene.camera = camera
scene.render.engine = 'CYCLES'
scene.cycles.samples, scene.cycles.use_denoising = 96, True
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 100
for scale, targets in ((4.5, (('icon-512', 512), ('icon-192', 192), ('apple-touch-icon', 180))), (5.7, (('maskable-512', 512), ('maskable-192', 192)))):
    camera.data.ortho_scale = scale
    for name, size in targets:
        scene.render.resolution_x = scene.render.resolution_y = size
        scene.render.filepath = os.path.join(out, name + '.png')
        bpy.ops.render.render(write_still=True)
