"""Render transparent warm portraits for each Orlog boss."""

import bpy
import math
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOSSES = [f'b{i}' for i in range(1, 11)]
OUT = os.path.join(BASE, 'models', 'portraits')


def render_one(boss_id):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    glb = os.path.join(BASE, 'models', 'bosses', boss_id + '.glb')
    bpy.ops.import_scene.gltf(filepath=glb)

    cam_data = bpy.data.cameras.new('PortraitCam')
    cam = bpy.data.objects.new('PortraitCam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    target = bpy.data.objects.new('PortraitTarget', None)
    scene.collection.objects.link(target)
    target.location = (0, 0, 1.34)
    constraint = cam.constraints.new(type='TRACK_TO')
    constraint.target = target
    constraint.track_axis = 'TRACK_NEGATIVE_Z'
    constraint.up_axis = 'UP_Y'
    cam.location = (0, -3.4, 1.5)
    cam_data.lens = 62

    for name, loc, energy, color in [
        ('Key', (2.4, 2.5, 2.8), 650, (1.0, 0.72, 0.42)),
        ('Fill', (-2.2, 2.0, 1.8), 300, (0.6, 0.75, 1.0)),
        ('Rim', (0.4, -1.8, 2.8), 500, (1.0, 0.5, 0.22)),
    ]:
        light_data = bpy.data.lights.new(name, 'POINT')
        light_data.energy = energy
        light_data.color = color
        light_data.shadow_soft_size = 1.5
        light = bpy.data.objects.new(name, light_data)
        scene.collection.objects.link(light)
        light.location = loc

    world = bpy.data.worlds.new('PortraitWorld')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.08, 0.04, 0.02, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.4

    os.makedirs(OUT, exist_ok=True)
    scene.render.filepath = os.path.join(OUT, boss_id + '.png')
    bpy.ops.render.render(write_still=True)
    print('portrait', boss_id)


if __name__ == '__main__':
    for boss_id in BOSSES:
        render_one(boss_id)
