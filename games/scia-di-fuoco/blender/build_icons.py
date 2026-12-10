"""Renders the PWA icons from the destroyer model.
Run from the repository root:
  blender -b --factory-startup -P games/scia-di-fuoco/blender/build_icons.py
"""
import math
import os
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "icons")
GLB = os.path.join(HERE, "..", "public", "models", "destroyer_kaldra.glb")


def flat(name, colour, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*colour, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def render(size, name, zoom):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.9, 0.23, 0.05, 1)
    bg.inputs["Strength"].default_value = 0.85
    # sea
    bpy.ops.mesh.primitive_plane_add(size=900, location=(0, 0, -0.05))
    bpy.context.object.data.materials.append(flat("sea", (0.008, 0.045, 0.085)))
    # wake
    for side in (-1, 1):
        mesh = bpy.data.meshes.new("wake")
        mesh.from_pydata([(0, 18, 0.05), (side * 3.5, 24, 0.05), (side * 22, 90, 0.05), (side * 12, 90, 0.05)], [], [(0, 1, 2, 3)])
        obj = bpy.data.objects.new("wake", mesh)
        mesh.materials.append(flat("foam", (0.75, 0.85, 0.9)))
        sc.collection.objects.link(obj)
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 4.5
    sun.color = (1, 0.82, 0.6)
    so = bpy.data.objects.new("sun", sun)
    sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(58), 0, math.radians(30))
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = 44 * zoom
    co = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(co)
    sc.camera = co
    co.location = Vector((52, -78, 34))
    co.rotation_euler = (Vector((0, -2, 5)) - co.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(OUT, name)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 100
    bpy.ops.render.render(write_still=True)


os.makedirs(OUT, exist_ok=True)
render(512, "icon-512.png", 1.0)
render(192, "icon-192.png", 1.0)
render(512, "icon-maskable.png", 1.35)
