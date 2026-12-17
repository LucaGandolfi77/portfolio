"""Shared Blender 5.x realistic PBR materials, sculpted anatomical helpers, and sprite/GLB utilities."""
import math
import os
import tempfile
import bpy
import bmesh
import numpy as np
from mathutils import Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_scene(res_x=128, res_y=128, samples=16, ortho_scale=3.2, cam_z_center=0.95):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 65

    # Natural cinematic color management (eliminates plastic over-saturated highlights!)
    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        scene.view_settings.view_transform = 'Standard'
        scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.22

    # Subtle urban dusk ambient dome
    world = bpy.data.worlds.new("UrbanWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.19, 0.22, 0.30, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    # Orthographic 2.5D angled top-down camera (38 deg from vertical)
    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("IsoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    tilt = math.radians(38.0)
    dist = 12.0
    cam_obj.location = (0.0, -dist * math.sin(tilt), cam_z_center + dist * math.cos(tilt))
    cam_obj.rotation_euler = (tilt, 0.0, 0.0)

    # Soft realistic 3-point urban lighting (broad light angles prevent shiny plastic hotspots)
    key_data = bpy.data.lights.new("KeyLight", type='SUN')
    key_data.energy = 3.1
    key_data.color = (1.0, 0.94, 0.86)
    key_data.angle = math.radians(22.0)
    key_obj = bpy.data.objects.new("KeyLight", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = (math.radians(38), math.radians(-30), math.radians(22))

    rim_data = bpy.data.lights.new("RimLight", type='SUN')
    rim_data.energy = 1.65
    rim_data.color = (0.55, 0.78, 1.0)
    rim_data.angle = math.radians(24.0)
    rim_obj = bpy.data.objects.new("RimLight", rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.rotation_euler = (math.radians(-46), math.radians(32), math.radians(-148))

    fill_data = bpy.data.lights.new("FillLight", type='AREA')
    fill_data.energy = 95.0
    fill_data.size = 7.5
    fill_data.color = (0.95, 0.90, 0.85)
    fill_obj = bpy.data.objects.new("FillLight", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.location = (3.8, -5.8, 4.6)
    direction = Vector((0, 0, cam_z_center)) - fill_obj.location
    fill_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

    return scene, cam_obj


def make_mat(name, color, roughness=0.72, metallic=0.0, specular=0.22,
             emission=None, emission_strength=0.0, coat=0.0, kind=None):
    """
    Create realistic, non-plastic PBR materials tuned for both Blender Cycles and Three.js glTF export.
    Optional `kind`: 'skin', 'fabric', 'denim', 'leather', 'wood', 'metal', 'gold', 'fur', 'glass'
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    if kind == 'skin':
        roughness, metallic, specular, coat = 0.72, 0.0, 0.24, 0.0
    elif kind == 'fabric':
        roughness, metallic, specular, coat = 0.92, 0.0, 0.08, 0.0
    elif kind == 'denim':
        roughness, metallic, specular, coat = 0.90, 0.0, 0.10, 0.0
    elif kind == 'leather':
        roughness, metallic, specular, coat = 0.56, 0.05, 0.34, 0.06
    elif kind == 'wood':
        roughness, metallic, specular, coat = 0.66, 0.0, 0.22, 0.0
    elif kind == 'metal':
        roughness, metallic, specular, coat = 0.26, 0.92, 0.70, 0.0
    elif kind == 'gold':
        roughness, metallic, specular, coat = 0.24, 0.95, 0.78, 0.10
    elif kind == 'fur':
        roughness, metallic, specular, coat = 0.95, 0.0, 0.05, 0.0
    elif kind == 'glass':
        roughness, metallic, specular, coat = 0.05, 0.55, 0.96, 0.96

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = specular
        if "Subsurface Weight" in bsdf.inputs and kind == 'skin':
            bsdf.inputs["Subsurface Weight"].default_value = 0.16
            if "Subsurface Scale" in bsdf.inputs:
                bsdf.inputs["Subsurface Scale"].default_value = 0.015
        if "Sheen Weight" in bsdf.inputs and kind in ('fabric', 'denim', 'fur'):
            bsdf.inputs["Sheen Weight"].default_value = 0.52 if kind == 'fur' else 0.30
            bsdf.inputs["Sheen Roughness"].default_value = 0.72
        if "Coat Weight" in bsdf.inputs and coat > 0:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emission is not None and emission_strength > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
                bsdf.inputs["Emission Strength"].default_value = emission_strength

        # Richer procedural micro-surface bump & color variation for realistic Cycles renders
        if kind in ('skin', 'fabric', 'denim', 'leather', 'wood', 'fur'):
            tex_coord = nt.nodes.new("ShaderNodeTexCoord")
            noise = nt.nodes.new("ShaderNodeTexNoise")
            bump = nt.nodes.new("ShaderNodeBump")
            noise.inputs["Scale"].default_value = 54.0 if kind in ('fabric', 'denim', 'fur') else 28.0
            noise.inputs["Detail"].default_value = 6.0
            noise.inputs["Roughness"].default_value = 0.65
            bump.inputs["Strength"].default_value = 0.18 if kind in ('fur', 'denim', 'fabric', 'wood') else 0.08
            bump.inputs["Distance"].default_value = 0.016
            nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
            nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def link_obj(obj, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def make_empty(name, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    obj.rotation_euler = rotation
    return link_obj(obj, parent)


def set_smooth(mesh):
    for poly in mesh.polygons:
        poly.use_smooth = True


def add_sphere(name, radius=0.2, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=24, rings=16):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_box(name, size=(0.2, 0.2, 0.2), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, bevel=0.02):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.35), segments=3, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_cylinder(name, radius1=0.1, radius2=0.1, depth=0.4, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=24):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius1, radius2=radius2, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_tapered_limb(name, r_top=0.11, r_bot=0.08, length=0.38, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=20):
    """Anatomically tapered limb segment (broader at top joint, slimmer toward knee/wrist/ankle) with rounded caps."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    half = max(0.01, length * 0.5)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=segs, radius1=r_bot, radius2=r_top, depth=length)
    res_top = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=10, radius=r_top)
    bmesh.ops.translate(bm, vec=(0, 0, half), verts=res_top['verts'])
    res_bot = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=10, radius=r_bot)
    bmesh.ops.translate(bm, vec=(0, 0, -half), verts=res_bot['verts'])
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_capsule(name, radius=0.1, length=0.4, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=14):
    return add_tapered_limb(name, radius, radius, length, loc, rot, mat, parent, segs)


def add_sculpted_head(parent, radius=0.20, skin_mat=None, brow_mat=None, scale_body=1.0, heavy_jaw=True, add_mouth=True):
    """Build a realistic anatomically proportioned head with cheekbones, brow ridge, nose, chin, ears."""
    sb = scale_body
    # Cranium (elongated realistic oval, not a toy ball)
    add_sphere("Skull", radius=radius, scale=(0.88, 0.98, 1.10), loc=(0, 0.01, 0.06 * sb), mat=skin_mat, parent=parent)
    # Sculpted cheekbones & jaw/chin
    jaw_w = (0.27 if heavy_jaw else 0.20) * sb
    add_box("Jaw", (jaw_w, 0.24 * sb, 0.16 * sb), (0, -0.045 * sb, -0.03 * sb), mat=skin_mat, parent=parent, bevel=0.055)
    add_sphere("Chin", radius=0.075 * sb, scale=(1.15 if heavy_jaw else 0.85, 0.9, 0.8), loc=(0, -radius * 0.72, -0.105 * sb), mat=skin_mat, parent=parent)
    # Brow ridge & realistic nose bridge
    add_box("BrowRidge", (radius * 1.48, 0.06 * sb, 0.045 * sb), (0, -radius * 0.84, 0.095 * sb), mat=skin_mat, parent=parent, bevel=0.018)
    add_box("Nose", (0.048 * sb, 0.075 * sb, 0.095 * sb), (0, -radius * 0.98, 0.025 * sb), (math.radians(-12), 0, 0), mat=skin_mat, parent=parent, bevel=0.016)
    # Sculpted ears
    add_sphere("EarL", 0.048 * sb, (0.45, 0.72, 1.15), (radius * 0.88, 0.02, 0.04 * sb), mat=skin_mat, parent=parent)
    add_sphere("EarR", 0.048 * sb, (0.45, 0.72, 1.15), (-radius * 0.88, 0.02, 0.04 * sb), mat=skin_mat, parent=parent)
    if add_mouth and brow_mat is not None:
        add_box("Mouth", (0.095 * sb, 0.022 * sb, 0.018 * sb), (0, -radius * 0.88, -0.055 * sb), mat=brow_mat, parent=parent, bevel=0.005)


def add_glasses(parent, head_radius=0.22, style="wraparound", frame_color=(0.05, 0.05, 0.07),
                lens_color=(0.04, 0.06, 0.12), lens_emission=(0.12, 0.28, 0.48), lens_emit_str=0.35,
                glint_color=(0.85, 0.96, 1.0), y_offset=None, z_offset=0.02, scale_mul=1.0):
    """Build sleek realistic 3D glasses/sunglasses mounted on the front (-Y) of a character's head."""
    g_root = make_empty(f"Glasses_{style}", (0, 0, z_offset), parent=parent)
    y_front = y_offset if y_offset is not None else -(head_radius * 0.95)
    s = scale_mul

    frame_mat = make_mat(f"GFrame_{style}", frame_color, kind='metal')
    lens_mat = make_mat(f"GLens_{style}", lens_color, kind='glass',
                        emission=lens_emission, emission_strength=lens_emit_str)
    glint_mat = make_mat(f"GGlint_{style}", glint_color, roughness=0.05, metallic=0.0,
                         emission=glint_color, emission_strength=1.8)

    if style == "wraparound":
        add_box("ShadesBrow", (0.33 * s, 0.055 * s, 0.028 * s), (0, y_front - 0.012 * s, 0.04 * s), mat=frame_mat, parent=g_root, bevel=0.007)
        for side in (-1, 1):
            lx = side * 0.085 * s
            add_box(f"Lens_{side}", (0.135 * s, 0.04 * s, 0.082 * s), (lx, y_front - 0.01 * s, 0.0), (0, 0, side * -0.14), mat=lens_mat, parent=g_root, bevel=0.014)
            add_box(f"Rim_{side}", (0.148 * s, 0.028 * s, 0.092 * s), (lx, y_front + 0.006 * s, 0.0), (0, 0, side * -0.14), mat=frame_mat, parent=g_root, bevel=0.011)
            add_box(f"Glint_{side}", (0.058 * s, 0.01 * s, 0.015 * s), (lx - 0.018 * s, y_front - 0.032 * s, 0.016 * s), (0, math.radians(24), side * -0.14), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"Arm_{side}", (0.022 * s, 0.23 * s, 0.028 * s), (side * 0.16 * s, y_front + 0.105 * s, 0.014 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box("Bridge", (0.055 * s, 0.036 * s, 0.024 * s), (0, y_front - 0.014 * s, 0.02 * s), mat=frame_mat, parent=g_root, bevel=0.005)

    elif style == "aviator":
        add_box("TopBar", (0.30 * s, 0.024 * s, 0.016 * s), (0, y_front - 0.016 * s, 0.048 * s), mat=frame_mat, parent=g_root, bevel=0.004)
        add_box("MidBar", (0.075 * s, 0.022 * s, 0.014 * s), (0, y_front - 0.014 * s, 0.02 * s), mat=frame_mat, parent=g_root, bevel=0.004)
        for side in (-1, 1):
            lx = side * 0.088 * s
            add_sphere(f"AviLens_{side}", radius=0.074 * s, scale=(1.02, 0.34, 0.90), loc=(lx, y_front - 0.012 * s, -0.006 * s), rot=(0, 0, side * -0.12), mat=lens_mat, parent=g_root)
            add_sphere(f"AviRim_{side}", radius=0.081 * s, scale=(1.04, 0.26, 0.92), loc=(lx, y_front + 0.004 * s, -0.006 * s), rot=(0, 0, side * -0.12), mat=frame_mat, parent=g_root)
            add_box(f"AviGlint_{side}", (0.05 * s, 0.01 * s, 0.015 * s), (lx - 0.014 * s, y_front - 0.038 * s, 0.016 * s), (0, math.radians(28), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"AviArm_{side}", (0.018 * s, 0.24 * s, 0.02 * s), (side * 0.165 * s, y_front + 0.105 * s, 0.016 * s), mat=frame_mat, parent=g_root, bevel=0.004)

    elif style == "round":
        add_cylinder("RoundBridge", 0.011 * s, 0.011 * s, 0.085 * s, (0, y_front - 0.014 * s, 0.01 * s), (0, math.pi / 2, 0), mat=frame_mat, parent=g_root)
        for side in (-1, 1):
            lx = side * 0.084 * s
            add_cylinder(f"RoundRim_{side}", 0.074 * s, 0.074 * s, 0.026 * s, (lx, y_front - 0.002 * s, 0.0), (math.pi / 2, 0, side * -0.1), mat=frame_mat, parent=g_root)
            add_cylinder(f"RoundLens_{side}", 0.064 * s, 0.064 * s, 0.034 * s, (lx, y_front - 0.008 * s, 0.0), (math.pi / 2, 0, side * -0.1), mat=lens_mat, parent=g_root)
            add_box(f"RoundGlint_{side}", (0.046 * s, 0.01 * s, 0.014 * s), (lx - 0.012 * s, y_front - 0.029 * s, 0.016 * s), (0, math.radians(30), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"RoundArm_{side}", (0.016 * s, 0.24 * s, 0.016 * s), (side * 0.16 * s, y_front + 0.11 * s, 0.01 * s), mat=frame_mat, parent=g_root, bevel=0.004)

    elif style == "tactical":
        add_box("TacFrame", (0.36 * s, 0.065 * s, 0.11 * s), (0, y_front + 0.004 * s, 0.005 * s), mat=frame_mat, parent=g_root, bevel=0.016)
        add_box("TacShield", (0.32 * s, 0.06 * s, 0.084 * s), (0, y_front - 0.016 * s, 0.005 * s), mat=lens_mat, parent=g_root, bevel=0.014)
        add_box("TacGlintL", (0.10 * s, 0.012 * s, 0.018 * s), (-0.07 * s, y_front - 0.048 * s, 0.015 * s), (0, math.radians(22), 0), mat=glint_mat, parent=g_root, bevel=0.003)
        add_box("TacGlintR", (0.055 * s, 0.012 * s, 0.016 * s), (0.08 * s, y_front - 0.048 * s, 0.015 * s), (0, math.radians(22), 0), mat=glint_mat, parent=g_root, bevel=0.003)
        for side in (-1, 1):
            add_box(f"TacStrap_{side}", (0.032 * s, 0.26 * s, 0.05 * s), (side * 0.18 * s, y_front + 0.12 * s, 0.01 * s), mat=frame_mat, parent=g_root, bevel=0.007)

    elif style == "retro":
        add_box("RetroTop", (0.34 * s, 0.042 * s, 0.025 * s), (0, y_front - 0.015 * s, 0.044 * s), mat=frame_mat, parent=g_root, bevel=0.006)
        for side in (-1, 1):
            lx = side * 0.088 * s
            add_box(f"RetroRim_{side}", (0.148 * s, 0.036 * s, 0.098 * s), (lx, y_front, 0.0), (0, 0, side * -0.08), mat=frame_mat, parent=g_root, bevel=0.011)
            add_box(f"RetroLens_{side}", (0.126 * s, 0.044 * s, 0.078 * s), (lx, y_front - 0.01 * s, 0.0), (0, 0, side * -0.08), mat=lens_mat, parent=g_root, bevel=0.008)
            add_box(f"RetroGlint_{side}", (0.054 * s, 0.01 * s, 0.015 * s), (lx - 0.014 * s, y_front - 0.035 * s, 0.016 * s), (0, math.radians(26), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"RetroArm_{side}", (0.022 * s, 0.23 * s, 0.028 * s), (side * 0.166 * s, y_front + 0.105 * s, 0.014 * s), mat=frame_mat, parent=g_root, bevel=0.005)

    elif style == "boss":
        add_box("BossBrow", (0.42 * s, 0.062 * s, 0.038 * s), (0, y_front - 0.02 * s, 0.054 * s), mat=frame_mat, parent=g_root, bevel=0.01)
        for side in (-1, 1):
            lx = side * 0.106 * s
            add_box(f"BossRim_{side}", (0.18 * s, 0.05 * s, 0.12 * s), (lx, y_front, 0.0), (0, 0, side * -0.14), mat=frame_mat, parent=g_root, bevel=0.015)
            add_box(f"BossLens_{side}", (0.154 * s, 0.058 * s, 0.096 * s), (lx, y_front - 0.014 * s, 0.0), (0, 0, side * -0.14), mat=lens_mat, parent=g_root, bevel=0.011)
            add_box(f"BossGlint_{side}", (0.08 * s, 0.014 * s, 0.02 * s), (lx - 0.018 * s, y_front - 0.045 * s, 0.018 * s), (0, math.radians(24), side * -0.14), mat=glint_mat, parent=g_root, bevel=0.004)
            add_box(f"BossArm_{side}", (0.03 * s, 0.27 * s, 0.04 * s), (side * 0.20 * s, y_front + 0.12 * s, 0.016 * s), mat=frame_mat, parent=g_root, bevel=0.008)

    return g_root


def load_png_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    return np.flipud(arr)


def save_png_rgba(arr_top_down, out_path):
    h, w, _ = arr_top_down.shape
    flipped = np.flipud(np.clip(arr_top_down, 0.0, 1.0)).astype(np.float32)
    img = bpy.data.images.new("OutSheet", width=w, height=h, alpha=True, float_buffer=False)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = out_path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def add_arcade_outline(rgba, thickness=2, outline_rgb=(0.04, 0.05, 0.08)):
    h, w, _ = rgba.shape
    alpha = rgba[:, :, 3]
    dilated = alpha.copy()
    for dy in range(-thickness, thickness + 1):
        for dx in range(-thickness, thickness + 1):
            if dx * dx + dy * dy > thickness * thickness + 1:
                continue
            shifted = np.zeros_like(alpha)
            src_y0 = max(0, -dy)
            src_y1 = min(h, h - dy)
            src_x0 = max(0, -dx)
            src_x1 = min(w, w - dx)
            dst_y0 = max(0, dy)
            dst_y1 = min(h, h + dy)
            dst_x0 = max(0, dx)
            dst_x1 = min(w, w + dx)
            shifted[dst_y0:dst_y1, dst_x0:dst_x1] = alpha[src_y0:src_y1, src_x0:src_x1]
            dilated = np.maximum(dilated, shifted)

    out_alpha = np.clip(dilated * 1.15, 0.0, 1.0)
    fg_a = alpha[:, :, None]
    bg_a = out_alpha[:, :, None]
    out_a = fg_a + bg_a * (1.0 - fg_a)
    bg_rgb = np.array(outline_rgb, dtype=np.float32)[None, None, :]
    fg_rgb = rgba[:, :, :3]
    safe_a = np.maximum(out_a, 1e-6)
    comp_rgb = (fg_rgb * fg_a + bg_rgb * bg_a * (1.0 - fg_a)) / safe_a
    result = np.zeros_like(rgba)
    result[:, :, :3] = np.where(out_a > 1e-5, comp_rgb, 0.0)
    result[:, :, 3] = out_a[:, :, 0]
    return result


def render_frame_to_array(scene, tmp_path, outline_px=2):
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    arr = load_png_rgba(tmp_path)
    if outline_px > 0:
        arr = add_arcade_outline(arr, thickness=outline_px)
    return arr


def render_spritesheet(scene, root_obj, pose_fn, num_dirs, num_frames, cell_w, cell_h, out_path, outline_px=2):
    sheet = np.zeros((num_dirs * cell_h, num_frames * cell_w, 4), dtype=np.float32)
    tmp_path = os.path.join(tempfile.gettempdir(), f"agy_render_{os.getpid()}.png")
    for d in range(num_dirs):
        canvas_angle = d * (2.0 * math.pi / num_dirs)
        root_obj.rotation_euler = (0.0, 0.0, (math.pi / 2.0) - canvas_angle)
        for f in range(num_frames):
            pose_fn(f)
            bpy.context.view_layer.update()
            frame_arr = render_frame_to_array(scene, tmp_path, outline_px=outline_px)
            y0 = d * cell_h
            x0 = f * cell_w
            sheet[y0:y0 + cell_h, x0:x0 + cell_w, :] = frame_arr
    if os.path.exists(tmp_path):
        os.remove(tmp_path)
    save_png_rgba(sheet, out_path)
    print(f"[OK] Saved sprite sheet {out_path} ({sheet.shape[1]}x{sheet.shape[0]})")
