"""Renders the PWA icons from the cruiser model against a sunset sky.
Run: blender -b --factory-startup -P games/aether-dreadnoughts/blender/build_icons.py"""
import math
import os
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "icons")
GLB = os.path.join(HERE, "..", "assets", "models", "airships", "cruiser_tesla.glb")


def render(size, name, margin):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.film_transparent = False
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = (0.95, 0.42, 0.12, 1); bg.inputs["Strength"].default_value = 1.1
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 5; sun.color = (1, 0.75, 0.5)
    so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(55), 0, math.radians(-40))
    fill = bpy.data.lights.new("fill", "SUN"); fill.energy = 1.5; fill.color = (0.6, 0.7, 1)
    fo = bpy.data.objects.new("fill", fill); sc.collection.objects.link(fo); fo.rotation_euler = (math.radians(60), 0, math.radians(140))
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = 150 * margin
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
    co.location = Vector((95, -80, 45)); direction = Vector((0, 0, 6)) - co.location
    co.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)


os.makedirs(OUT, exist_ok=True)
render(512, "icon-512.png", 1.0)
render(192, "icon-192.png", 1.0)
render(512, "icon-maskable.png", 1.35)
