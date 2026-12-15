"""Shared Blender 5.x scene, lighting, modeling, and sprite-sheet utilities."""
import math
import os
import tempfile
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Euler, Matrix


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_scene(res_x=128, res_y=128, samples=16, ortho_scale=3.2, cam_z_center=0.95):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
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

    # Punchy arcade colors
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'Medium High Contrast'
    scene.view_settings.exposure = 0.15

    # Soft twilight-arcade ambient world
    world = bpy.data.worlds.new("ArcadeWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.24, 0.28, 0.42, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    # Orthographic 2.5D angled top-down camera (38 deg from vertical = 52 deg elevation)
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

    # 3-point vibrant stylized arcade lighting
    # 1. Warm key sun from top-front-left
    key_data = bpy.data.lights.new("KeyLight", type='SUN')
    key_data.energy = 3.4
    key_data.color = (1.0, 0.96, 0.88)
    key_data.angle = math.radians(10.0)
    key_obj = bpy.data.objects.new("KeyLight", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = (math.radians(36), math.radians(-28), math.radians(24))

    # 2. Cool cyan/blue rim light from back-right so dark suits/hoodies pop cleanly
    rim_data = bpy.data.lights.new("RimLight", type='SUN')
    rim_data.energy = 2.0
    rim_data.color = (0.45, 0.78, 1.0)
    rim_data.angle = math.radians(15.0)
    rim_obj = bpy.data.objects.new("RimLight", rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.rotation_euler = (math.radians(-48), math.radians(34), math.radians(-145))

    # 3. Soft warm fill from front-bottom-right for face & glasses gleam
    fill_data = bpy.data.lights.new("FillLight", type='AREA')
    fill_data.energy = 110.0
    fill_data.size = 5.0
    fill_data.color = (1.0, 0.88, 0.78)
    fill_obj = bpy.data.objects.new("FillLight", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.location = (3.5, -5.5, 4.5)
    direction = Vector((0, 0, cam_z_center)) - fill_obj.location
    fill_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

    return scene, cam_obj


def make_mat(name, color, roughness=0.45, metallic=0.0, specular=0.5, emission=None, emission_strength=0.0, coat=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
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
        if "Coat Weight" in bsdf.inputs and coat > 0:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emission is not None and emission_strength > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
                bsdf.inputs["Emission Strength"].default_value = emission_strength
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


def add_sphere(name, radius=0.2, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=20, rings=12):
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
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.35), segments=2, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_cylinder(name, radius1=0.1, radius2=0.1, depth=0.4, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=18):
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


def add_capsule(name, radius=0.1, length=0.4, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=16):
    """Vertical capsule centered at loc along local Z axis."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    half = max(0.01, length * 0.5)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=segs, radius1=radius, radius2=radius, depth=length)
    res_top = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=8, radius=radius)
    bmesh.ops.translate(bm, vec=(0, 0, half), verts=res_top['verts'])
    res_bot = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=8, radius=radius)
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


def add_glasses(parent, head_radius=0.22, style="wraparound", frame_color=(0.05, 0.05, 0.07),
                lens_color=(0.04, 0.06, 0.12), lens_emission=(0.12, 0.28, 0.48), lens_emit_str=0.35,
                glint_color=(0.85, 0.96, 1.0), y_offset=None, z_offset=0.02, scale_mul=1.0):
    """
    Build unmistakable stylized 3D glasses/sunglasses mounted on the front (-Y) of a character's head.
    Styles: 'wraparound', 'aviator', 'round', 'tactical', 'retro', 'boss'
    """
    g_root = make_empty(f"Glasses_{style}", (0, 0, z_offset), parent=parent)
    y_front = y_offset if y_offset is not None else -(head_radius * 0.96)
    s = scale_mul

    frame_mat = make_mat(f"GFrame_{style}", frame_color, roughness=0.22, metallic=0.85)
    lens_mat = make_mat(f"GLens_{style}", lens_color, roughness=0.04, metallic=0.65, specular=1.0,
                        emission=lens_emission, emission_strength=lens_emit_str, coat=1.0)
    glint_mat = make_mat(f"GGlint_{style}", glint_color, roughness=0.05, metallic=0.0,
                         emission=glint_color, emission_strength=2.2)

    if style == "wraparound":
        # Sleek club-bouncer dark shades with thick upper brow bar & bright diagonal lens glint
        add_box("ShadesBrow", (0.34 * s, 0.06 * s, 0.032 * s), (0, y_front - 0.012 * s, 0.042 * s), mat=frame_mat, parent=g_root, bevel=0.008)
        for side in (-1, 1):
            lx = side * 0.088 * s
            add_box(f"Lens_{side}", (0.14 * s, 0.045 * s, 0.088 * s), (lx, y_front - 0.01 * s, 0.0), (0, 0, side * -0.14), mat=lens_mat, parent=g_root, bevel=0.015)
            add_box(f"Rim_{side}", (0.152 * s, 0.032 * s, 0.098 * s), (lx, y_front + 0.006 * s, 0.0), (0, 0, side * -0.14), mat=frame_mat, parent=g_root, bevel=0.012)
            # Crisp arcade specular glint bar on lens
            add_box(f"Glint_{side}", (0.065 * s, 0.012 * s, 0.018 * s), (lx - 0.02 * s, y_front - 0.036 * s, 0.018 * s), (0, math.radians(24), side * -0.14), mat=glint_mat, parent=g_root, bevel=0.003)
            # Side temple arms
            add_box(f"Arm_{side}", (0.025 * s, 0.24 * s, 0.032 * s), (side * 0.165 * s, y_front + 0.11 * s, 0.015 * s), mat=frame_mat, parent=g_root, bevel=0.006)
        add_box("Bridge", (0.06 * s, 0.04 * s, 0.028 * s), (0, y_front - 0.015 * s, 0.022 * s), mat=frame_mat, parent=g_root, bevel=0.006)

    elif style == "aviator":
        # Teardrop sporty tinted aviators with double bridge
        add_box("TopBar", (0.31 * s, 0.028 * s, 0.018 * s), (0, y_front - 0.018 * s, 0.052 * s), mat=frame_mat, parent=g_root, bevel=0.004)
        add_box("MidBar", (0.08 * s, 0.025 * s, 0.015 * s), (0, y_front - 0.016 * s, 0.022 * s), mat=frame_mat, parent=g_root, bevel=0.004)
        for side in (-1, 1):
            lx = side * 0.092 * s
            add_sphere(f"AviLens_{side}", radius=0.078 * s, scale=(1.02, 0.35, 0.92), loc=(lx, y_front - 0.012 * s, -0.006 * s), rot=(0, 0, side * -0.12), mat=lens_mat, parent=g_root)
            add_sphere(f"AviRim_{side}", radius=0.085 * s, scale=(1.04, 0.28, 0.94), loc=(lx, y_front + 0.004 * s, -0.006 * s), rot=(0, 0, side * -0.12), mat=frame_mat, parent=g_root)
            add_box(f"AviGlint_{side}", (0.055 * s, 0.012 * s, 0.018 * s), (lx - 0.015 * s, y_front - 0.042 * s, 0.018 * s), (0, math.radians(28), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"AviArm_{side}", (0.02 * s, 0.25 * s, 0.022 * s), (side * 0.17 * s, y_front + 0.11 * s, 0.018 * s), mat=frame_mat, parent=g_root, bevel=0.004)

    elif style == "round":
        # Classic martial-arts grandmaster round dark shades with gold rim
        add_cylinder("RoundBridge", 0.012 * s, 0.012 * s, 0.09 * s, (0, y_front - 0.015 * s, 0.01 * s), (0, math.pi / 2, 0), mat=frame_mat, parent=g_root)
        for side in (-1, 1):
            lx = side * 0.088 * s
            add_cylinder(f"RoundRim_{side}", 0.078 * s, 0.078 * s, 0.028 * s, (lx, y_front - 0.002 * s, 0.0), (math.pi / 2, 0, side * -0.1), mat=frame_mat, parent=g_root)
            add_cylinder(f"RoundLens_{side}", 0.068 * s, 0.068 * s, 0.036 * s, (lx, y_front - 0.008 * s, 0.0), (math.pi / 2, 0, side * -0.1), mat=lens_mat, parent=g_root)
            add_box(f"RoundGlint_{side}", (0.05 * s, 0.012 * s, 0.016 * s), (lx - 0.012 * s, y_front - 0.032 * s, 0.018 * s), (0, math.radians(30), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"RoundArm_{side}", (0.018 * s, 0.25 * s, 0.018 * s), (side * 0.165 * s, y_front + 0.115 * s, 0.01 * s), mat=frame_mat, parent=g_root, bevel=0.004)

    elif style == "tactical":
        # Heavy single-shield ballistic tactical visor glasses with amber/gold reflective shield
        add_box("TacFrame", (0.37 * s, 0.07 * s, 0.115 * s), (0, y_front + 0.004 * s, 0.005 * s), mat=frame_mat, parent=g_root, bevel=0.018)
        add_box("TacShield", (0.33 * s, 0.065 * s, 0.088 * s), (0, y_front - 0.018 * s, 0.005 * s), mat=lens_mat, parent=g_root, bevel=0.016)
        add_box("TacGlintL", (0.11 * s, 0.014 * s, 0.022 * s), (-0.07 * s, y_front - 0.052 * s, 0.016 * s), (0, math.radians(22), 0), mat=glint_mat, parent=g_root, bevel=0.004)
        add_box("TacGlintR", (0.06 * s, 0.014 * s, 0.02 * s), (0.085 * s, y_front - 0.052 * s, 0.016 * s), (0, math.radians(22), 0), mat=glint_mat, parent=g_root, bevel=0.004)
        for side in (-1, 1):
            add_box(f"TacStrap_{side}", (0.035 * s, 0.28 * s, 0.055 * s), (side * 0.185 * s, y_front + 0.13 * s, 0.01 * s), mat=frame_mat, parent=g_root, bevel=0.008)

    elif style == "retro":
        # Chunky 80s/90s gold-framed rectangular tinted shades
        add_box("RetroTop", (0.35 * s, 0.045 * s, 0.028 * s), (0, y_front - 0.016 * s, 0.048 * s), mat=frame_mat, parent=g_root, bevel=0.007)
        for side in (-1, 1):
            lx = side * 0.092 * s
            add_box(f"RetroRim_{side}", (0.155 * s, 0.04 * s, 0.105 * s), (lx, y_front, 0.0), (0, 0, side * -0.08), mat=frame_mat, parent=g_root, bevel=0.012)
            add_box(f"RetroLens_{side}", (0.132 * s, 0.048 * s, 0.082 * s), (lx, y_front - 0.01 * s, 0.0), (0, 0, side * -0.08), mat=lens_mat, parent=g_root, bevel=0.009)
            add_box(f"RetroGlint_{side}", (0.06 * s, 0.012 * s, 0.018 * s), (lx - 0.015 * s, y_front - 0.038 * s, 0.018 * s), (0, math.radians(26), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"RetroArm_{side}", (0.024 * s, 0.24 * s, 0.032 * s), (side * 0.172 * s, y_front + 0.11 * s, 0.014 * s), mat=frame_mat, parent=g_root, bevel=0.005)

    elif style == "boss":
        # Oversized imposing gold-rimmed mirrored grandmaster sunglasses with bold cyber-flare
        add_box("BossBrow", (0.42 * s, 0.065 * s, 0.04 * s), (0, y_front - 0.02 * s, 0.056 * s), mat=frame_mat, parent=g_root, bevel=0.01)
        for side in (-1, 1):
            lx = side * 0.108 * s
            add_box(f"BossRim_{side}", (0.185 * s, 0.052 * s, 0.125 * s), (lx, y_front, 0.0), (0, 0, side * -0.15), mat=frame_mat, parent=g_root, bevel=0.016)
            add_box(f"BossLens_{side}", (0.158 * s, 0.062 * s, 0.10 * s), (lx, y_front - 0.014 * s, 0.0), (0, 0, side * -0.15), mat=lens_mat, parent=g_root, bevel=0.012)
            add_box(f"BossGlint_{side}", (0.085 * s, 0.016 * s, 0.024 * s), (lx - 0.018 * s, y_front - 0.048 * s, 0.02 * s), (0, math.radians(24), side * -0.15), mat=glint_mat, parent=g_root, bevel=0.004)
            add_box(f"BossArm_{side}", (0.032 * s, 0.28 * s, 0.044 * s), (side * 0.205 * s, y_front + 0.12 * s, 0.018 * s), mat=frame_mat, parent=g_root, bevel=0.008)

    return g_root


def load_png_rgba(path):
    """Load a rendered PNG into a (H, W, 4) float32 numpy array (top-down row order)."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    # Flip vertically so row 0 is top of image
    return np.flipud(arr)


def save_png_rgba(arr_top_down, out_path):
    """Save a (H, W, 4) float32 numpy array (top-down) to PNG using Blender's image saver."""
    h, w, _ = arr_top_down.shape
    flipped = np.flipud(np.clip(arr_top_down, 0.0, 1.0)).astype(np.float32)
    img = bpy.data.images.new("OutSheet", width=w, height=h, alpha=True, float_buffer=False)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = out_path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def add_arcade_outline(rgba, thickness=2, outline_rgb=(0.04, 0.05, 0.09)):
    """Add crisp dark comic/arcade silhouette outline around non-transparent pixels."""
    h, w, _ = rgba.shape
    alpha = rgba[:, :, 3]
    dilated = alpha.copy()
    # Circular-ish morphological dilation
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
    # Porter-Duff source-over: foreground (rgba) OVER outline layer (outline_rgb, out_alpha)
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
    """
    Render a grid of (num_dirs rows x num_frames cols) sprites.
    Row r corresponds to canvas angle = r * (2*pi / num_dirs), where 0 = East (+X), pi/2 = South (-Y in Blender).
    """
    sheet = np.zeros((num_dirs * cell_h, num_frames * cell_w, 4), dtype=np.float32)
    tmp_path = os.path.join(tempfile.gettempdir(), f"agy_render_{os.getpid()}.png")
    for d in range(num_dirs):
        canvas_angle = d * (2.0 * math.pi / num_dirs)
        # Model faces -Y; canvas angle 0 (+X) => rot_z = +pi/2; canvas angle pi/2 (-Y) => rot_z = 0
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
