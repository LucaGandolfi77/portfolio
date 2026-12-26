"""Render dramatic Blender EEVEE PWA icons for Ember Meridian."""
import os
import sys
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_ring, make_mesh_obj, mat_glow, reset_scene
import bmesh


def render_icons(icons_dir, thumbs_dir=None):
    os.makedirs(icons_dir, exist_ok=True)
    reset_scene()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    # Deep space world background
    world = bpy.data.worlds.new("SpaceWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.012, 0.018, 0.055, 1.0)
    bg.inputs["Strength"].default_value = 1.0

    # Backdrop Jump Gate ring
    gate_mat = mat_glow("#38bdf8", "IconGate", strength=6.0)
    bm_gate = bmesh.new()
    add_ring(bm_gate, (0, 2.2, -0.4), radius=2.6, thick=0.14, segments=32, sides=6, axis="Y")
    make_mesh_obj("IconGate", bm_gate, gate_mat)

    # Hero ship: the current flagship model
    glb = os.path.join(os.path.dirname(icons_dir), "assets", "models", "ships", "goliath.glb")
    bpy.ops.import_scene.gltf(filepath=glb)
    for obj in list(bpy.context.selected_objects):
        if obj.parent is None:
            obj.location = (0, -0.3, 0.05)
            obj.rotation_mode = "XYZ"
            obj.rotation_euler = (0.75, -0.3, -0.5)
            obj.scale = (0.95, 0.95, 0.95)

    # Lighting
    key = bpy.data.lights.new("KeyLight", type="AREA")
    key.energy = 260
    key.color = (0.7, 0.88, 1.0)
    key_obj = bpy.data.objects.new("KeyLight", key)
    scene.collection.objects.link(key_obj)
    key_obj.location = (-3.5, -4.0, 4.5)
    key_obj.rotation_euler = (0.8, 0.0, -0.7)

    rim = bpy.data.lights.new("RimLight", type="AREA")
    rim.energy = 180
    rim.color = (1.0, 0.45, 0.25)
    rim_obj = bpy.data.objects.new("RimLight", rim)
    scene.collection.objects.link(rim_obj)
    rim_obj.location = (3.5, 2.5, 2.0)
    rim_obj.rotation_euler = (1.2, 0.0, 2.3)

    # Camera
    cam_data = bpy.data.cameras.new("IconCam")
    cam_data.lens = 38
    cam_obj = bpy.data.objects.new("IconCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0, -5.2, 1.6)
    cam_obj.rotation_euler = (1.28, 0.0, 0.0)
    scene.camera = cam_obj

    for fname, res in [("icon-512.png", 512), ("icon-maskable-512.png", 512), ("icon-192.png", 192)]:
        scene.render.resolution_x = res
        scene.render.resolution_y = res
        scene.render.filepath = os.path.join(icons_dir, fname)
        bpy.ops.render.render(write_still=True)
    print(f"[blender] Rendered PWA icons -> {icons_dir}")


if __name__ == "__main__":
    render_icons(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons"))
