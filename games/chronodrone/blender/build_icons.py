"""Renders the CHRONODRONE icons: a quad seen from above, flying through the time crack.
Run: blender -b --factory-startup -P games/chronodrone/blender/build_icons.py
"""
import math
import os
import bpy

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


def mat(color, emit=0.0):
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Roughness"].default_value = 0.4
    b.inputs["Emission Color"].default_value = srgb(color)
    b.inputs["Emission Strength"].default_value = emit
    return m


def done(material):
    o = bpy.context.object
    o.data.materials.append(material)
    return o


def torus(loc, major, minor, material, segments=48):
    bpy.ops.mesh.primitive_torus_add(location=loc, major_radius=major, minor_radius=minor, major_segments=segments)
    return done(material)


def box(loc, size, material, turn=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, 0, turn))
    o = done(material)
    o.scale = size
    bevel = o.modifiers.new("bevel", "BEVEL")
    bevel.width = 0.06
    return o


def build(zoom):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    world = scene.world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = srgb("0b1128")

    for i, (color, radius) in enumerate((("4de8ff", 2.35), ("9a7bff", 1.95), ("ff6bb0", 1.6))):
        torus((0, 0, -1.0 - i * 0.1), radius, 0.07, mat(color, 1.6), 9 + i * 2)
    frame, body, motor = mat("c9d4ee"), mat("ff6bb0"), mat("1b2440")
    for turn in (math.pi / 4, -math.pi / 4):
        box((0, 0, 0), (2.7, 0.2, 0.14), frame, turn)
    box((0, 0, 0.18), (0.62, 0.95, 0.28), body)
    box((0, 0.55, 0.22), (0.3, 0.22, 0.26), motor)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 0.95, sy * 0.95
            bpy.ops.mesh.primitive_cylinder_add(location=(x, y, 0.1), radius=0.2, depth=0.3)
            done(motor)
            torus((x, y, 0.28), 0.56, 0.045, mat("4de8ff", 0.9))
            box((x, y, 0.3), (1.0, 0.1, 0.03), frame, sx * sy * 0.5)

    camera = bpy.data.cameras.new("c")
    camera.type = "ORTHO"
    camera.ortho_scale = zoom
    eye = bpy.data.objects.new("c", camera)
    eye.location = (0, 0, 10)
    scene.collection.objects.link(eye)
    scene.camera = eye
    light = bpy.data.lights.new("s", "SUN")
    light.energy = 3
    sun = bpy.data.objects.new("s", light)
    sun.rotation_euler = (math.radians(-35), math.radians(25), 0)
    scene.collection.objects.link(sun)
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    return scene


def render(scene, name, size):
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)


s = build(5.2)
render(s, "icon-512.png", 512)
render(s, "icon-192.png", 192)
render(build(6.6), "icon-maskable.png", 512)   # extra margin for the safe zone
