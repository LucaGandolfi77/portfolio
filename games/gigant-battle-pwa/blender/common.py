import math
import os
import bpy
import numpy as np


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_eevee(samples=16, transparent=True):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.eevee.taa_render_samples = samples
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.42, 0.46, 0.56, 1.0)
        bg.inputs["Strength"].default_value = 0.85
    return scene


def hex_to_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (r ** 2.2, g ** 2.2, b ** 2.2, alpha)


def make_mat(name, hex_color, roughness=0.45, metallic=0.0, emission=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = hex_to_rgba(hex_color, alpha)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = emission
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    return mat


def make_toon_mat(name, hex_color, emission=0.0, metallic=0.0):
    """Vibrant stepped cel-shading material in Blender EEVEE for Guilty Gear / Smash Brawl readability."""
    if emission > 0.35 or metallic > 0.5:
        return make_mat(name, hex_color, roughness=0.22, metallic=metallic, emission=emission)

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit_out = nt.nodes.new("ShaderNodeEmission")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs["Factor"].default_value = 1.0

    rgba = hex_to_rgba(hex_color, 1.0)
    # Slightly darker shadow band, crisp midtone, bright highlight band
    ramp.color_ramp.interpolation = 'CONSTANT'
    e0 = ramp.color_ramp.elements[0]
    e0.position = 0.0
    e0.color = (0.48, 0.46, 0.56, 1.0)
    e1 = ramp.color_ramp.elements[1]
    e1.position = 0.34
    e1.color = (0.95, 0.95, 0.98, 1.0)
    e2 = ramp.color_ramp.elements.new(0.76)
    e2.color = (1.28, 1.25, 1.22, 1.0)

    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    mix.inputs[6].default_value = rgba  # A
    emit_out.inputs["Strength"].default_value = 1.05 + emission

    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mix.inputs[7])  # B
    nt.links.new(mix.outputs[2], emit_out.inputs["Color"])
    nt.links.new(emit_out.outputs["Emission"], out.inputs["Surface"])
    return mat


def get_outline_mat():
    mat = bpy.data.materials.get("InkOutline")
    if mat:
        return mat
    mat = bpy.data.materials.new(name="InkOutline")
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.012, 0.014, 0.025, 1.0)
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_ink_outline(obj, thickness=0.026):
    """Inverted-hull 3D ink outline using backface-culled flipped Solidify modifier."""
    if obj.type != 'MESH':
        return
    outline_mat = get_outline_mat()
    if len(obj.data.materials) == 0:
        return
    obj.data.materials.append(outline_mat)
    mod = obj.modifiers.new(name="InkOutline", type='SOLIDIFY')
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = 1
    mod.use_rim = False


def add_three_point_lights(key_energy=450.0, fill_energy=220.0, rim_energy=350.0, rim_color=(0.75, 0.9, 1.0)):
    def add_light(name, ltype, loc, rot, energy, color=(1.0, 1.0, 1.0), size=2.5):
        data = bpy.data.lights.new(name=name, type=ltype)
        data.energy = energy
        data.color = color
        if ltype == 'AREA':
            data.size = size
        obj = bpy.data.objects.new(name=name, object_data=data)
        bpy.context.collection.objects.link(obj)
        obj.location = loc
        obj.rotation_euler = rot
        return obj

    add_light("KeyLight", 'AREA', (3.0, -3.5, 4.2), (math.radians(52), 0, math.radians(38)), key_energy, (1.0, 0.96, 0.9), 3.0)
    add_light("FillLight", 'AREA', (-3.2, -2.5, 2.2), (math.radians(65), 0, math.radians(-48)), fill_energy, (0.75, 0.85, 1.0), 4.0)
    add_light("RimLight", 'AREA', (-1.5, 3.2, 3.6), (math.radians(-55), 0, math.radians(160)), rim_energy, rim_color, 2.5)


def add_ortho_camera(loc=(0, -5.5, 1.0), ortho_scale=2.55, rot=(math.radians(90), 0, 0)):
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = loc
    cam_obj.rotation_euler = rot
    bpy.context.scene.camera = cam_obj
    return cam_obj


def add_persp_camera(loc=(0, -6.0, 1.8), target=(0, 0, 1.0), lens=42):
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.type = 'PERSP'
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = loc
    direction = (target[0] - loc[0], target[1] - loc[1], target[2] - loc[2])
    from mathutils import Vector
    rot_quat = Vector(direction).to_track_quat('-Z', 'Y')
    cam_obj.rotation_euler = rot_quat.to_euler()
    bpy.context.scene.camera = cam_obj
    return cam_obj


def render_to_array(scene, tmp_path):
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp_path)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    return arr


def save_rgba_array(arr, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    h, w, _ = arr.shape
    out_img = bpy.data.images.new("PackedSheet", width=w, height=h, alpha=True)
    out_img.pixels.foreach_set(arr.ravel())
    out_img.filepath_raw = out_path
    out_img.file_format = 'PNG'
    out_img.save()
    bpy.data.images.remove(out_img)


def pack_grid(frames, cols=5, rows=4):
    """Pack list of (h, w, 4) float32 RGBA arrays into a grid (row 0 at top in image coords)."""
    fh, fw, _ = frames[0].shape
    sheet = np.zeros((rows * fh, cols * fw, 4), dtype=np.float32)
    for idx, frame in enumerate(frames):
        r = idx // cols
        c = idx % cols
        y0 = (rows - 1 - r) * fh
        x0 = c * fw
        sheet[y0:y0 + fh, x0:x0 + fw, :] = frame
    return sheet


def pack_strip(frames):
    return pack_grid(frames, cols=len(frames), rows=1)
