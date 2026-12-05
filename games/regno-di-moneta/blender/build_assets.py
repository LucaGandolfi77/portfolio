"""
build_assets.py — Procedural 3D Characters, Environments & Animations for Il Regno di Moneta
Run with:
  blender -b -P games/regno-di-moneta/blender/build_assets.py
"""
import os
import math
import tempfile
import bpy
import numpy as np
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
GAME_DIR = os.path.dirname(SCRIPT_DIR)
CHARS_DIR = os.path.join(GAME_DIR, "assets", "chars")
ENVS_DIR = os.path.join(GAME_DIR, "assets", "envs")
PROPS_DIR = os.path.join(GAME_DIR, "assets", "props")

for d in (CHARS_DIR, ENVS_DIR, PROPS_DIR):
    os.makedirs(d, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission[:3], 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def set_smooth(obj):
    if obj.type == "MESH" and obj.data:
        for p in obj.data.polygons:
            p.use_smooth = True


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    return mod


def add_sphere(name, loc=(0, 0, 0), scale=(1, 1, 1), mat=None, segs=24, rings=16, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        set_smooth(obj)
    return obj


def add_cube(name, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_cyl(name, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat=None, verts=24, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        set_smooth(obj)
    return obj


def add_cone(name, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat=None, verts=24, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        set_smooth(obj)
    return obj


def add_smile(loc=(0, -0.43, 1.42), width=0.14, curve=0.04, mat=None):
    curve_data = bpy.data.curves.new("SmileCurve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.014
    curve_data.bevel_resolution = 4
    spline = curve_data.splines.new("BEZIER")
    spline.bezier_points.add(2)
    pts = [
        (loc[0] - width, loc[1], loc[2] + curve),
        (loc[0], loc[1] - 0.02, loc[2] - curve * 0.5),
        (loc[0] + width, loc[1], loc[2] + curve),
    ]
    for i, co in enumerate(pts):
        bp = spline.bezier_points[i]
        bp.co = co
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new("Smile", curve_data)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj
def add_torus(name, loc=(0, 0, 0), rot=(0, 0, 0), major_r=1.0, minor_r=0.15, scale=(1, 1, 1), mat=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=28, minor_segments=12,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def setup_render(width=512, height=512, transparent=True, samples=20):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = samples
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.view_settings.view_transform = "AgX"
    return scene


def setup_world(color_top=(0.15, 0.25, 0.45), strength=1.0):
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (*color_top, 1.0)
        bg.inputs["Strength"].default_value = strength


def add_light(name, kind="AREA", loc=(3, -3, 4), energy=180, color=(1, 1, 1), size=3.0, target=(0, 0, 1)):
    light_data = bpy.data.lights.new(name=name, type=kind)
    light_data.energy = energy
    light_data.color = color
    if kind == "AREA":
        light_data.size = size
    elif kind == "SUN":
        light_data.angle = math.radians(8)
    obj = bpy.data.objects.new(name=name, object_data=light_data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def setup_camera(loc=(0, -4.2, 1.45), target=(0, 0, 1.15), lens=45):
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = loc
    direction = Vector(target) - Vector(loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_obj
    return cam_obj


def render_to(filepath):
    bpy.context.scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)


def stitch_spritesheet(frame_paths, out_path):
    imgs = [bpy.data.images.load(p) for p in frame_paths]
    w, h = imgs[0].size[0], imgs[0].size[1]
    arrays = []
    for im in imgs:
        arr = np.array(im.pixels[:], dtype=np.float32).reshape((h, w, 4))
        arrays.append(arr)
    combined = np.concatenate(arrays, axis=1)
    sheet = bpy.data.images.new("spritesheet", width=w * len(imgs), height=h, alpha=True)
    sheet.pixels.foreach_set(combined.ravel())
    sheet.filepath_raw = out_path
    sheet.file_format = "PNG"
    sheet.save()
    for im in imgs:
        bpy.data.images.remove(im)
    bpy.data.images.remove(sheet)


# ==============================================================================
# CHARACTERS
# ==============================================================================

def add_stylized_eyes(parent_z=1.55, eye_color=(0.12, 0.25, 0.15), brow_tilt=0.0, angry=False):
    m_white = make_mat("EyeWhite", (0.98, 0.98, 0.98), roughness=0.2)
    m_iris = make_mat("EyeIris", eye_color, roughness=0.15)
    m_pupil = make_mat("EyePupil", (0.02, 0.02, 0.03), roughness=0.1)
    m_brow = make_mat("Brow", (0.25, 0.14, 0.08), roughness=0.7)

    for side in (-1, 1):
        x = side * 0.17
        add_sphere(f"EyeW_{side}", (x, -0.40, parent_z), (0.095, 0.06, 0.11), m_white)
        add_sphere(f"EyeI_{side}", (x, -0.445, parent_z), (0.055, 0.04, 0.065), m_iris)
        add_sphere(f"EyeP_{side}", (x, -0.47, parent_z), (0.03, 0.025, 0.035), m_pupil)
        add_sphere(f"EyeH_{side}", (x + 0.025, -0.485, parent_z + 0.03), (0.015, 0.01, 0.015), m_white)
        tilt = side * brow_tilt if not angry else -side * 0.28
        add_cube(f"Brow_{side}", (x, -0.43, parent_z + 0.14), (0.09, 0.03, 0.022), (0, tilt, 0), m_brow, bevel=0.008)


def build_lia(happy=False):
    clear_scene()
    setup_render(512, 512, transparent=True, samples=20)
    setup_world((0.9, 0.85, 0.75), strength=0.7)
    add_light("Key", "AREA", (2.5, -3.2, 3.8), energy=220, color=(1.0, 0.96, 0.88), size=3.0)
    add_light("Rim", "AREA", (-2.5, 2.5, 3.0), energy=160, color=(1.0, 0.85, 0.5), size=2.5)
    add_light("Fill", "AREA", (-2.5, -2.5, 1.8), energy=70, color=(0.8, 0.9, 1.0), size=3.0)

    m_skin = make_mat("Skin", (0.96, 0.77, 0.63), roughness=0.45)
    m_hair = make_mat("Hair", (0.35, 0.18, 0.09), roughness=0.55)
    m_tunic = make_mat("Tunic", (0.18, 0.58, 0.30), roughness=0.65)
    m_cream = make_mat("Cream", (0.95, 0.90, 0.78), roughness=0.7)
    m_leather = make_mat("Leather", (0.38, 0.21, 0.10), roughness=0.6)
    m_gold = make_mat("Gold", (1.0, 0.76, 0.15), roughness=0.22, metallic=0.88, emission=(1.0, 0.7, 0.1), emission_strength=0.15)
    m_blush = make_mat("Blush", (0.95, 0.55, 0.50), roughness=0.6)

    # Torso & tunic
    add_cyl("Torso", (0, 0, 0.72), (0.42, 0.32, 0.48), mat=m_tunic)
    add_sphere("Shoulders", (0, 0, 1.12), (0.44, 0.32, 0.22), m_tunic)
    add_cyl("Collar", (0, 0, 1.24), (0.24, 0.20, 0.07), mat=m_cream)
    # Leather belt & satchel strap
    add_cyl("Belt", (0, 0, 0.52), (0.43, 0.33, 0.06), mat=m_leather)
    add_cube("Buckle", (0, -0.33, 0.52), (0.08, 0.03, 0.06), mat=m_gold, bevel=0.01)
    add_cube("Strap", (0, -0.02, 0.85), (0.46, 0.34, 0.05), rot=(0, 0.65, 0), mat=m_leather, bevel=0.01)
    add_cube("Satchel", (0.44, 0.02, 0.50), (0.14, 0.18, 0.16), mat=m_leather, bevel=0.02)

    # Arms
    if happy:
        add_cyl("ArmL", (-0.55, -0.1, 1.18), (0.11, 0.11, 0.32), rot=(0.4, 0, 0.9), mat=m_cream)
        add_sphere("HandL", (-0.75, -0.25, 1.38), (0.10, 0.10, 0.10), m_skin)
        add_cyl("ArmR", (0.55, -0.1, 1.18), (0.11, 0.11, 0.32), rot=(0.4, 0, -0.9), mat=m_cream)
        add_sphere("HandR", (0.75, -0.25, 1.38), (0.10, 0.10, 0.10), m_skin)
    else:
        add_cyl("ArmL", (-0.50, 0, 0.85), (0.11, 0.11, 0.30), rot=(0, 0, -0.25), mat=m_cream)
        add_sphere("HandL", (-0.58, -0.05, 0.56), (0.10, 0.10, 0.10), m_skin)
        add_cyl("ArmR", (0.50, -0.12, 0.92), (0.11, 0.11, 0.28), rot=(0.6, 0, 0.35), mat=m_cream)
        add_sphere("HandR", (0.42, -0.32, 1.05), (0.10, 0.10, 0.10), m_skin)
        # Holding a gold coin
        add_cyl("Coin", (0.42, -0.34, 1.18), (0.12, 0.12, 0.02), rot=(1.4, 0, 0.3), mat=m_gold)

    # Neck & Head
    add_cyl("Neck", (0, 0, 1.28), (0.14, 0.14, 0.12), mat=m_skin)
    add_sphere("Head", (0, 0, 1.62), (0.46, 0.44, 0.48), m_skin)
    # Ears
    add_sphere("EarL", (-0.45, 0, 1.60), (0.08, 0.07, 0.11), m_skin)
    add_sphere("EarR", (0.45, 0, 1.60), (0.08, 0.07, 0.11), m_skin)
    # Nose & blush
    add_sphere("Nose", (0, -0.45, 1.56), (0.06, 0.06, 0.05), m_skin)
    add_sphere("BlushL", (-0.26, -0.38, 1.48), (0.07, 0.03, 0.045), m_blush)
    add_sphere("BlushR", (0.26, -0.38, 1.48), (0.07, 0.03, 0.045), m_blush)
    # Smile
    add_smile((0, -0.43, 1.43 if happy else 1.41), width=0.12, curve=0.045 if happy else 0.03,
              mat=make_mat("Mouth", (0.65, 0.22, 0.20)))

    add_stylized_eyes(1.64, eye_color=(0.15, 0.45, 0.22), brow_tilt=0.15 if happy else 0.05)

    # Hair & Bun + Gold Hairpin
    add_sphere("HairCap", (0, 0.06, 1.72), (0.49, 0.47, 0.44), m_hair)
    add_sphere("BangsL", (-0.24, -0.22, 1.94), (0.28, 0.20, 0.14), m_hair)
    add_sphere("BangsR", (0.24, -0.22, 1.94), (0.28, 0.20, 0.14), m_hair)
    add_sphere("HairBun", (0.28, 0.18, 2.08), (0.20, 0.20, 0.18), m_hair)
    add_cyl("HairCoin", (0.34, 0.02, 2.12), (0.11, 0.11, 0.02), rot=(0.4, 0.6, 0), mat=m_gold)

    setup_camera(loc=(0.35, -3.3, 1.42), target=(0, 0, 1.25), lens=45)
    out = os.path.join(CHARS_DIR, "lia_happy.png" if happy else "lia.png")
    render_to(out)
    print("Rendered:", out)


def build_bartolo():
    clear_scene()
    setup_render(512, 512, transparent=True, samples=20)
    setup_world((0.85, 0.85, 0.9), strength=0.7)
    add_light("Key", "AREA", (2.6, -3.2, 3.8), energy=220, color=(1.0, 0.95, 0.88), size=3.0)
    add_light("Rim", "AREA", (-2.5, 2.5, 3.0), energy=160, color=(0.5, 0.75, 1.0), size=2.5)
    add_light("Fill", "AREA", (-2.5, -2.5, 1.8), energy=75, color=(1.0, 0.95, 0.9), size=3.0)

    m_skin = make_mat("Skin", (0.94, 0.74, 0.62), roughness=0.5)
    m_beard = make_mat("Beard", (0.92, 0.92, 0.94), roughness=0.65)
    m_coat = make_mat("Coat", (0.13, 0.32, 0.62), roughness=0.6)
    m_gold = make_mat("Gold", (1.0, 0.78, 0.18), roughness=0.2, metallic=0.9)
    m_wood = make_mat("Wood", (0.38, 0.22, 0.10), roughness=0.65)

    # Coat & Vest
    add_cyl("Torso", (0, 0, 0.72), (0.48, 0.36, 0.50), mat=m_coat)
    add_sphere("Shoulders", (0, 0, 1.12), (0.50, 0.36, 0.22), m_coat)
    add_cyl("GoldTrim", (0, -0.05, 0.75), (0.16, 0.34, 0.45), mat=m_gold)
    add_cyl("ArmL", (-0.54, 0, 0.88), (0.12, 0.12, 0.30), rot=(0, 0, -0.2), mat=m_coat)
    add_cyl("ArmR", (0.54, -0.1, 0.92), (0.12, 0.12, 0.30), rot=(0.5, 0, 0.25), mat=m_coat)
    # Ledger book in hand
    add_cube("Ledger", (0.46, -0.30, 1.02), (0.18, 0.22, 0.05), rot=(0.4, -0.3, 0.2), mat=m_wood, bevel=0.01)

    # Head & Beard
    add_sphere("Head", (0, 0, 1.60), (0.45, 0.44, 0.46), m_skin)
    add_sphere("Nose", (0, -0.45, 1.56), (0.08, 0.08, 0.07), m_skin)
    add_sphere("BeardMain", (0, -0.26, 1.28), (0.36, 0.30, 0.34), m_beard)
    add_cone("BeardTip", (0, -0.30, 1.00), (0.24, 0.22, 0.22), rot=(math.pi, 0, 0), mat=m_beard)
    add_sphere("MustacheL", (-0.12, -0.44, 1.44), (0.14, 0.06, 0.06), m_beard)
    add_sphere("MustacheR", (0.12, -0.44, 1.44), (0.14, 0.06, 0.06), m_beard)
    add_sphere("HairBack", (0, 0.12, 1.72), (0.46, 0.40, 0.36), m_beard)

    add_stylized_eyes(1.64, eye_color=(0.18, 0.35, 0.65), brow_tilt=0.08)

    # Round golden spectacles
    add_torus("SpecL", (-0.17, -0.48, 1.64), rot=(math.radians(90), 0, 0), major_r=0.11, minor_r=0.015, mat=m_gold)
    add_torus("SpecR", (0.17, -0.48, 1.64), rot=(math.radians(90), 0, 0), major_r=0.11, minor_r=0.015, mat=m_gold)
    add_cube("SpecBridge", (0, -0.48, 1.64), (0.06, 0.015, 0.015), mat=m_gold)

    # Guild beret
    add_cyl("Beret", (0, 0.03, 1.98), (0.50, 0.48, 0.12), rot=(0.15, 0.1, 0), mat=m_coat)
    add_cyl("BeretTrim", (0, 0.03, 1.90), (0.46, 0.44, 0.04), rot=(0.15, 0.1, 0), mat=m_gold)

    setup_camera(loc=(0, -3.3, 1.40), target=(0, 0, 1.25), lens=45)
    out = os.path.join(CHARS_DIR, "bartolo.png")
    render_to(out)
    print("Rendered:", out)


def build_contabilia():
    clear_scene()
    setup_render(512, 512, transparent=True, samples=20)
    setup_world((0.4, 0.25, 0.6), strength=0.7)
    add_light("Key", "AREA", (2.5, -3.2, 3.8), energy=220, color=(0.95, 0.90, 1.0), size=3.0)
    add_light("Rim", "AREA", (-2.5, 2.5, 3.0), energy=190, color=(0.2, 0.9, 1.0), size=2.5)
    add_light("OrbGlow", "POINT", (-0.55, -0.45, 1.15), energy=60, color=(0.2, 0.9, 1.0))

    m_skin = make_mat("Skin", (0.94, 0.78, 0.68), roughness=0.45)
    m_robe = make_mat("Robe", (0.42, 0.14, 0.62), roughness=0.55)
    m_gold = make_mat("Gold", (1.0, 0.78, 0.2), roughness=0.2, metallic=0.9)
    m_orb = make_mat("Orb", (0.2, 0.9, 1.0), roughness=0.1, emission=(0.2, 0.9, 1.0), emission_strength=2.5)
    m_hair = make_mat("Hair", (0.22, 0.12, 0.35), roughness=0.5)

    # Robe & Cape
    add_cone("Robe", (0, 0, 0.75), (0.55, 0.45, 0.65), mat=m_robe)
    add_sphere("Shoulders", (0, 0, 1.12), (0.46, 0.34, 0.20), m_robe)
    add_cyl("Sash", (0, 0, 0.72), (0.38, 0.32, 0.06), mat=m_gold)
    add_cyl("ArmL", (-0.52, -0.15, 0.96), (0.11, 0.11, 0.28), rot=(0.6, 0, -0.4), mat=m_robe)
    add_cyl("ArmR", (0.52, -0.05, 0.90), (0.11, 0.11, 0.28), rot=(0.2, 0, 0.25), mat=m_robe)
    # Floating Glowing Orb
    add_sphere("Orb", (-0.56, -0.42, 1.18), (0.15, 0.15, 0.15), m_orb)
    add_torus("OrbRing", (-0.56, -0.42, 1.18), rot=(0.5, 0.4, 0), major_r=0.21, minor_r=0.015, mat=m_gold)

    # Head & Hair
    add_sphere("Head", (0, 0, 1.58), (0.43, 0.42, 0.45), m_skin)
    add_sphere("HairL", (-0.36, 0.05, 1.45), (0.16, 0.20, 0.34), m_hair)
    add_sphere("HairR", (0.36, 0.05, 1.45), (0.16, 0.20, 0.34), m_hair)
    add_sphere("Nose", (0, -0.43, 1.54), (0.055, 0.055, 0.05), m_skin)
    add_stylized_eyes(1.60, eye_color=(0.45, 0.18, 0.75), brow_tilt=0.1)
    add_smile((0, -0.41, 1.40), width=0.10, curve=0.035, mat=make_mat("Mouth", (0.7, 0.25, 0.35)))

    # Wizard Hat with Gold Emblem
    add_cyl("HatBrim", (0, 0, 1.90), (0.72, 0.72, 0.03), rot=(0.08, -0.05, 0), mat=m_robe)
    add_cone("HatCone", (0, 0.04, 2.38), (0.42, 0.42, 0.52), rot=(0.12, -0.1, 0), mat=m_robe)
    add_cyl("HatBand", (0, 0.01, 1.95), (0.44, 0.44, 0.05), rot=(0.08, -0.05, 0), mat=m_gold)
    add_cyl("HatCoin", (0, -0.38, 2.04), (0.11, 0.11, 0.02), rot=(1.4, 0, 0), mat=m_gold)

    setup_camera(loc=(0, -3.5, 1.45), target=(0, 0, 1.35), lens=45)
    out = os.path.join(CHARS_DIR, "contabilia.png")
    render_to(out)
    print("Rendered:", out)


def build_tizio():
    clear_scene()
    setup_render(512, 512, transparent=True, samples=20)
    setup_world((0.25, 0.12, 0.22), strength=0.6)
    add_light("Key", "AREA", (2.5, -3.0, 3.5), energy=200, color=(1.0, 0.85, 0.70), size=2.8)
    add_light("Rim", "AREA", (-2.5, 2.5, 3.0), energy=180, color=(0.9, 0.2, 0.35), size=2.5)

    m_skin = make_mat("Skin", (0.85, 0.75, 0.70), roughness=0.5)
    m_cloak = make_mat("Cloak", (0.14, 0.12, 0.18), roughness=0.65)
    m_crimson = make_mat("Crimson", (0.55, 0.08, 0.14), roughness=0.5)
    m_gold = make_mat("Gold", (1.0, 0.75, 0.15), roughness=0.2, metallic=0.92)
    m_paper = make_mat("Paper", (0.95, 0.88, 0.72), roughness=0.8)

    # Tall collar & cloak
    add_cone("Cloak", (0, 0, 0.75), (0.52, 0.40, 0.65), mat=m_cloak)
    add_cyl("Collar", (0, 0.12, 1.45), (0.50, 0.42, 0.32), rot=(-0.2, 0, 0), mat=m_crimson)
    add_cyl("ArmR", (0.48, -0.15, 0.92), (0.11, 0.11, 0.28), rot=(0.7, 0, 0.25), mat=m_cloak)
    # Debt scroll
    add_cyl("Scroll", (0.42, -0.35, 1.05), (0.08, 0.08, 0.26), rot=(0.4, 0.5, 0.2), mat=m_paper)
    add_sphere("Seal", (0.42, -0.43, 1.05), (0.045, 0.02, 0.045), m_crimson)

    # Head & pointed chin/goatee
    add_sphere("Head", (0, 0, 1.60), (0.41, 0.42, 0.46), m_skin)
    add_cone("Nose", (0, -0.45, 1.56), (0.05, 0.14, 0.05), rot=(math.radians(90), 0, 0), mat=m_skin)
    add_cone("Goatee", (0, -0.35, 1.15), (0.08, 0.08, 0.14), rot=(math.pi, 0, 0), mat=m_cloak)
    add_stylized_eyes(1.64, eye_color=(0.75, 0.15, 0.15), angry=True)
    # Monocle
    add_torus("Monocle", (-0.17, -0.48, 1.64), rot=(math.radians(90), 0, 0), major_r=0.11, minor_r=0.015, mat=m_gold)
    # Top hat
    add_cyl("HatBrim", (0, 0, 1.94), (0.58, 0.58, 0.03), rot=(0.05, 0.08, 0), mat=m_cloak)
    add_cyl("HatTop", (0, 0.02, 2.22), (0.36, 0.36, 0.28), rot=(0.05, 0.08, 0), mat=m_cloak)
    add_cyl("HatBand", (0, 0.01, 2.00), (0.37, 0.37, 0.05), rot=(0.05, 0.08, 0), mat=m_crimson)

    setup_camera(loc=(0, -3.4, 1.45), target=(0, 0, 1.30), lens=45)
    out = os.path.join(CHARS_DIR, "tizio.png")
    render_to(out)
    print("Rendered:", out)


def build_inflazion_and_anim():
    """Builds the 3D Dragon Inflazion, renders a still portrait + 6-frame animated spritesheet."""
    clear_scene()
    setup_render(512, 512, transparent=True, samples=20)
    setup_world((0.35, 0.10, 0.05), strength=0.6)
    add_light("Key", "AREA", (2.8, -3.5, 4.0), energy=280, color=(1.0, 0.85, 0.65), size=3.5)
    add_light("Rim", "AREA", (-2.8, 2.5, 3.2), energy=220, color=(1.0, 0.35, 0.08), size=3.0)
    fire_light = add_light("FireGlow", "POINT", (0, -1.2, 1.2), energy=120, color=(1.0, 0.45, 0.05))

    m_scale = make_mat("DragonScale", (0.78, 0.14, 0.10), roughness=0.38, metallic=0.1)
    m_belly = make_mat("DragonBelly", (0.95, 0.62, 0.18), roughness=0.45)
    m_horn = make_mat("Horn", (0.18, 0.14, 0.12), roughness=0.35)
    m_eye = make_mat("DragonEye", (1.0, 0.85, 0.1), roughness=0.1, emission=(1.0, 0.75, 0.05), emission_strength=3.0)
    m_wing = make_mat("Wing", (0.92, 0.35, 0.08), roughness=0.5)
    m_flame = make_mat("Flame", (1.0, 0.55, 0.05), roughness=0.2, emission=(1.0, 0.45, 0.02), emission_strength=4.0)

    # Root empty for bobbing animation
    root = bpy.data.objects.new("DragonRoot", None)
    bpy.context.collection.objects.link(root)

    def parent_to(obj, p=root):
        obj.parent = p
        return obj

    body = parent_to(add_sphere("Body", (0, 0.1, 0.85), (0.58, 0.52, 0.68), m_scale))
    parent_to(add_sphere("Belly", (0, -0.25, 0.80), (0.42, 0.32, 0.52), m_belly))
    parent_to(add_cyl("Neck", (0, -0.05, 1.45), (0.28, 0.28, 0.32), rot=(0.25, 0, 0), mat=m_scale))

    head = parent_to(add_sphere("Head", (0, -0.22, 1.80), (0.44, 0.52, 0.38), m_scale))
    parent_to(add_cube("Snout", (0, -0.62, 1.75), (0.26, 0.30, 0.18), mat=m_scale, bevel=0.06))
    jaw = parent_to(add_cube("Jaw", (0, -0.58, 1.56), (0.22, 0.26, 0.09), rot=(0.18, 0, 0), mat=m_belly, bevel=0.03))
    # Horns
    for s in (-1, 1):
        parent_to(add_cone(f"Horn_{s}", (s * 0.28, 0.05, 2.22), (0.10, 0.10, 0.36), rot=(-0.4, s * 0.35, 0), mat=m_horn))
        parent_to(add_sphere(f"Eye_{s}", (s * 0.24, -0.54, 1.88), (0.08, 0.06, 0.06), m_eye))
        parent_to(add_cone(f"Fang_{s}", (s * 0.14, -0.80, 1.63), (0.03, 0.03, 0.08), rot=(math.pi, 0, 0), mat=make_mat("Fang", (0.98, 0.96, 0.9))))

    # Wings (pivoted at shoulders)
    wing_pivots = []
    for s in (-1, 1):
        piv = bpy.data.objects.new(f"WingPiv_{s}", None)
        bpy.context.collection.objects.link(piv)
        piv.location = (s * 0.45, 0.25, 1.25)
        piv.parent = root
        wing_pivots.append((s, piv))
        w1 = add_cube(f"WingMain_{s}", (s * 0.68, 0.15, 0.22), (0.68, 0.04, 0.42), rot=(0.2, s * -0.25, s * 0.15), mat=m_wing, bevel=0.02)
        w1.parent = piv
        w2 = add_cube(f"WingTip_{s}", (s * 1.25, 0.20, 0.40), (0.38, 0.03, 0.32), rot=(0.2, s * -0.5, s * 0.25), mat=m_scale, bevel=0.02)
        w2.parent = piv

    # Flame puff (scales up during roar frames)
    flame = parent_to(add_sphere("FlamePuff", (0, -0.95, 1.64), (0.14, 0.22, 0.14), m_flame))

    setup_camera(loc=(1.4, -4.3, 1.55), target=(0, -0.1, 1.32), lens=42)

    # Render static portrait first
    out_still = os.path.join(CHARS_DIR, "inflazion.png")
    render_to(out_still)
    print("Rendered:", out_still)

    # Render 6-frame animated spritesheet at 256x256
    setup_render(256, 256, transparent=True, samples=16)
    tmp_dir = tempfile.mkdtemp(prefix="rdm_dragon_")
    frames = []
    num_frames = 6
    for i in range(num_frames):
        t = (i / num_frames) * 2 * math.pi
        root.location.z = math.sin(t) * 0.12
        jaw.rotation_euler.x = 0.12 + 0.18 * (0.5 + 0.5 * math.sin(t))
        f_scale = 0.6 + 0.8 * (0.5 + 0.5 * math.sin(t))
        flame.scale = (0.14 * f_scale, 0.24 * f_scale, 0.14 * f_scale)
        fire_light.data.energy = 80 + 120 * (0.5 + 0.5 * math.sin(t))
        for s, piv in wing_pivots:
            piv.rotation_euler.y = s * math.sin(t) * 0.38
            piv.rotation_euler.z = s * math.cos(t) * 0.12
        fp = os.path.join(tmp_dir, f"f_{i}.png")
        render_to(fp)
        frames.append(fp)

    sheet_path = os.path.join(CHARS_DIR, "inflazion_sheet.png")
    stitch_spritesheet(frames, sheet_path)
    print("Rendered spritesheet:", sheet_path)


def build_coin_anim():
    """Renders a 6-frame spinning 3D gold coin spritesheet."""
    clear_scene()
    setup_render(128, 128, transparent=True, samples=16)
    setup_world((0.9, 0.8, 0.6), strength=0.8)
    add_light("Key", "AREA", (2, -3, 3), energy=200, color=(1, 0.95, 0.8), size=2.5)
    add_light("Rim", "AREA", (-2, 2, 2), energy=140, color=(1, 0.85, 0.4), size=2.0)

    m_gold = make_mat("Gold", (1.0, 0.78, 0.15), roughness=0.18, metallic=0.95, emission=(1.0, 0.72, 0.1), emission_strength=0.15)
    m_rim = make_mat("GoldRim", (0.95, 0.62, 0.08), roughness=0.25, metallic=0.95)

    piv = bpy.data.objects.new("CoinPiv", None)
    bpy.context.collection.objects.link(piv)
    c1 = add_cyl("CoinBody", (0, 0, 0), (0.85, 0.85, 0.12), rot=(math.radians(90), 0, 0), mat=m_gold, verts=32)
    c1.parent = piv
    c2 = add_torus("CoinEdge", (0, 0, 0), rot=(0, 0, 0), major_r=0.85, minor_r=0.07, mat=m_rim)
    c2.parent = piv
    c3 = add_cube("CoinEmblem", (0, 0, 0), (0.28, 0.16, 0.36), mat=m_rim, bevel=0.02)
    c3.parent = piv

    setup_camera(loc=(0, -3.2, 0), target=(0, 0, 0), lens=45)
    tmp_dir = tempfile.mkdtemp(prefix="rdm_coin_")
    frames = []
    for i in range(6):
        piv.rotation_euler.z = (i / 6.0) * math.pi
        fp = os.path.join(tmp_dir, f"c_{i}.png")
        render_to(fp)
        frames.append(fp)
    out = os.path.join(PROPS_DIR, "coin_spin.png")
    stitch_spritesheet(frames, out)
    print("Rendered coin spritesheet:", out)


# ==============================================================================
# ENVIRONMENTS
# ==============================================================================

def build_env_kingdom():
    clear_scene()
    setup_render(768, 512, transparent=False, samples=20)
    setup_world((0.95, 0.68, 0.38), strength=1.1)
    add_light("Sun", "SUN", (6, -8, 10), energy=4.5, color=(1.0, 0.88, 0.68), target=(0, 4, 1))
    add_light("Fill", "AREA", (-5, -4, 4), energy=120, color=(0.55, 0.75, 1.0), size=6.0)

    m_ground = make_mat("Ground", (0.72, 0.62, 0.45), roughness=0.85)
    m_grass = make_mat("Grass", (0.25, 0.55, 0.22), roughness=0.8)
    m_stone = make_mat("Stone", (0.82, 0.76, 0.66), roughness=0.75)
    m_roof = make_mat("Roof", (0.75, 0.22, 0.18), roughness=0.6)
    m_gold = make_mat("Gold", (1.0, 0.78, 0.18), roughness=0.25, metallic=0.85)
    m_mountain = make_mat("Mtn", (0.38, 0.42, 0.55), roughness=0.9)

    add_cube("Plaza", (0, 4, -0.5), (16, 16, 0.5), mat=m_ground)
    add_cube("GrassL", (-7, 6, -0.45), (5, 14, 0.5), mat=m_grass)
    add_cube("GrassR", (7, 6, -0.45), (5, 14, 0.5), mat=m_grass)

    # Castle in background
    add_cube("Keep", (0, 10, 2.2), (1.9, 1.6, 2.2), mat=m_stone, bevel=0.05)
    add_cone("KeepRoof", (0, 10, 5.4), (2.2, 2.2, 1.8), mat=m_roof)
    add_cube("Gate", (0, 8.38, 0.9), (0.75, 0.15, 0.95), mat=make_mat("GateDark", (0.22, 0.14, 0.09)), bevel=0.04)
    for wx in (-0.9, 0.9):
        add_cube(f"Win_{wx}", (wx, 8.38, 2.8), (0.26, 0.10, 0.40), mat=make_mat("WinGlow", (1.0, 0.85, 0.35), emission=(1.0, 0.8, 0.2), emission_strength=2.0))
    for sx in (-2.5, 2.5):
        add_cyl(f"Tower_{sx}", (sx, 9.2, 2.2), (0.85, 0.85, 2.5), mat=m_stone)
        add_cone(f"TRoof_{sx}", (sx, 9.2, 5.2), (1.1, 1.1, 1.4), mat=m_roof)
        add_sphere(f"TFinial_{sx}", (sx, 9.2, 6.6), (0.18, 0.18, 0.18), m_gold)

    # Distant stylized mountains
    for mx, my, mh in [(-10, 18, 6), (-4, 20, 7.5), (5, 19, 6.8), (11, 17, 5.5)]:
        add_cone(f"Mtn_{mx}", (mx, my, mh * 0.4), (4.5, 4.5, mh), mat=m_mountain)

    # Stylized trees & floating coins
    for tx, ty in [(-4.2, 3.5), (4.5, 4.0), (-5.5, 6.5), (5.2, 7.0)]:
        add_cyl(f"Trunk_{tx}", (tx, ty, 0.8), (0.18, 0.18, 0.9), mat=make_mat("Wood", (0.4, 0.22, 0.1)))
        add_sphere(f"Crown_{tx}", (tx, ty, 2.1), (0.9, 0.9, 0.8), m_grass)

    setup_camera(loc=(0, -5.5, 2.2), target=(0, 8, 2.5), lens=32)
    render_to(os.path.join(ENVS_DIR, "kingdom.png"))
    print("Rendered kingdom.png")


def build_env_market():
    clear_scene()
    setup_render(768, 512, transparent=False, samples=20)
    setup_world((0.55, 0.78, 0.95), strength=1.0)
    add_light("Sun", "SUN", (5, -6, 9), energy=4.2, color=(1.0, 0.94, 0.82), target=(0, 3, 1))
    add_light("WarmFill", "AREA", (0, -2, 3), energy=90, color=(1.0, 0.85, 0.65), size=5.0)

    m_cobble = make_mat("Cobble", (0.62, 0.56, 0.48), roughness=0.85)
    m_wood = make_mat("Wood", (0.45, 0.25, 0.12), roughness=0.7)
    m_red = make_mat("Red", (0.85, 0.20, 0.18), roughness=0.6)
    m_gold = make_mat("Gold", (0.98, 0.78, 0.18), roughness=0.25, metallic=0.8)
    m_blue = make_mat("Blue", (0.18, 0.45, 0.80), roughness=0.6)
    m_apple = make_mat("Apple", (0.90, 0.18, 0.15), roughness=0.3)

    add_cube("Floor", (0, 3, -0.5), (14, 14, 0.5), mat=m_cobble)

    # Market stalls left and right
    for side, col in [(-1, m_red), (1, m_blue)]:
        x = side * 2.8
        add_cube(f"Counter_{side}", (x, 2.5, 0.55), (1.1, 1.8, 0.55), mat=m_wood, bevel=0.03)
        add_cyl(f"Post1_{side}", (x - 0.8 * side, 1.0, 1.4), (0.08, 0.08, 1.4), mat=m_wood)
        add_cyl(f"Post2_{side}", (x - 0.8 * side, 4.0, 1.4), (0.08, 0.08, 1.4), mat=m_wood)
        add_cube(f"Awning_{side}", (x, 2.5, 2.65), (1.3, 2.0, 0.10), rot=(0, side * 0.22, 0), mat=col, bevel=0.02)
        # Crates & apples
        add_cube(f"Crate_{side}", (x - side * 1.3, 1.5, 0.35), (0.4, 0.4, 0.35), mat=m_wood, bevel=0.02)
        for i in range(4):
            add_sphere(f"Apple_{side}_{i}", (x - side * 0.3, 1.8 + i * 0.35, 1.18), (0.13, 0.13, 0.13), m_apple)

    # Hanging coin sign in center background
    add_cyl("SignPost", (0, 6.5, 2.2), (0.12, 0.12, 2.2), mat=m_wood)
    add_cyl("CoinSign", (0, 6.2, 3.4), (0.7, 0.7, 0.08), rot=(math.radians(90), 0, 0), mat=m_gold)

    setup_camera(loc=(0, -4.2, 1.8), target=(0, 3.5, 1.5), lens=32)
    render_to(os.path.join(ENVS_DIR, "market.png"))
    print("Rendered market.png")


def build_env_forest():
    clear_scene()
    setup_render(768, 512, transparent=False, samples=20)
    setup_world((0.35, 0.65, 0.55), strength=0.9)
    add_light("Sun", "SUN", (4, -5, 8), energy=4.0, color=(1.0, 0.95, 0.75), target=(0, 3, 2))
    add_light("TreeGlow", "POINT", (0, 2.5, 3.0), energy=150, color=(1.0, 0.85, 0.25))

    m_moss = make_mat("Moss", (0.18, 0.46, 0.20), roughness=0.85)
    m_bark = make_mat("Bark", (0.35, 0.20, 0.10), roughness=0.8)
    m_leaf = make_mat("Leaf", (0.22, 0.62, 0.24), roughness=0.6)
    m_gold = make_mat("Gold", (1.0, 0.80, 0.15), roughness=0.18, metallic=0.9, emission=(1.0, 0.75, 0.1), emission_strength=0.6)

    add_cube("Floor", (0, 3, -0.5), (16, 16, 0.5), mat=m_moss)
    # Giant Money Tree
    add_cyl("HeroTrunk", (0, 3.2, 1.4), (0.55, 0.55, 1.6), mat=m_bark)
    for cx, cy, cz, r in [(0, 3.2, 3.4, 1.6), (-1.2, 3.0, 3.0, 1.1), (1.2, 3.0, 3.0, 1.1), (0, 2.8, 4.2, 1.0)]:
        add_sphere(f"Canopy_{cx}_{cz}", (cx, cy, cz), (r, r, r * 0.85), m_leaf)
    # Glowing gold coin-fruits
    for fx, fy, fz in [(-0.8, 2.0, 3.1), (0.7, 1.9, 3.3), (0.0, 1.7, 2.8), (-1.3, 2.2, 2.6), (1.1, 2.2, 2.7)]:
        add_cyl(f"CoinFruit_{fx}", (fx, fy, fz), (0.22, 0.22, 0.04), rot=(math.radians(90), 0, 0), mat=m_gold)

    # Background trees
    for tx, ty in [(-4.5, 6), (4.5, 6), (-3.0, 8.5), (3.2, 8.5)]:
        add_cyl(f"BgT_{tx}", (tx, ty, 1.2), (0.25, 0.25, 1.4), mat=m_bark)
        add_sphere(f"BgC_{tx}", (tx, ty, 2.8), (1.1, 1.1, 1.0), m_leaf)

    setup_camera(loc=(0, -4.5, 1.7), target=(0, 3.0, 2.4), lens=32)
    render_to(os.path.join(ENVS_DIR, "forest.png"))
    print("Rendered forest.png")


def build_env_alley():
    clear_scene()
    setup_render(768, 512, transparent=False, samples=20)
    setup_world((0.08, 0.05, 0.14), strength=0.8)
    add_light("Moon", "SUN", (-4, 6, 8), energy=1.6, color=(0.45, 0.55, 0.95), target=(0, 2, 1))
    add_light("Lantern", "POINT", (-1.5, 2.2, 2.6), energy=180, color=(1.0, 0.55, 0.15))

    m_stone = make_mat("DarkStone", (0.22, 0.20, 0.26), roughness=0.85)
    m_wall = make_mat("Wall", (0.28, 0.24, 0.30), roughness=0.8)
    m_iron = make_mat("Iron", (0.12, 0.12, 0.14), roughness=0.4, metallic=0.85)
    m_glow = make_mat("LanternGlow", (1.0, 0.65, 0.15), emission=(1.0, 0.55, 0.1), emission_strength=4.0)

    add_cube("Floor", (0, 4, -0.5), (12, 16, 0.5), mat=m_stone)
    add_cube("WallL", (-3.2, 4, 2.5), (0.8, 12, 3.0), mat=m_wall)
    add_cube("WallR", (3.2, 4, 2.5), (0.8, 12, 3.0), mat=m_wall)
    # Stone archway in background
    add_cube("ArchL", (-1.8, 6.5, 2.0), (0.7, 0.7, 2.2), mat=m_stone)
    add_cube("ArchR", (1.8, 6.5, 2.0), (0.7, 0.7, 2.2), mat=m_stone)
    add_cube("ArchTop", (0, 6.5, 4.2), (2.6, 0.7, 0.6), mat=m_stone)
    # Lantern
    add_cyl("LampPost", (-2.0, 2.2, 1.4), (0.08, 0.08, 1.4), mat=m_iron)
    add_sphere("LampOrb", (-1.6, 2.2, 2.6), (0.20, 0.20, 0.24), m_glow)

    setup_camera(loc=(0, -4.0, 1.6), target=(0, 5.0, 1.8), lens=32)
    render_to(os.path.join(ENVS_DIR, "alley.png"))
    print("Rendered alley.png")


def build_env_citadel():
    clear_scene()
    setup_render(768, 512, transparent=False, samples=20)
    setup_world((0.18, 0.04, 0.03), strength=0.9)
    add_light("Lava", "POINT", (0, 3.5, 0.8), energy=400, color=(1.0, 0.35, 0.05))
    add_light("Rim", "AREA", (0, 8, 5), energy=260, color=(1.0, 0.5, 0.1), size=6.0)

    m_obsidian = make_mat("Obsidian", (0.12, 0.10, 0.12), roughness=0.35, metallic=0.3)
    m_lava = make_mat("Lava", (1.0, 0.32, 0.02), roughness=0.2, emission=(1.0, 0.28, 0.02), emission_strength=3.5)
    m_gold = make_mat("Gold", (1.0, 0.75, 0.15), roughness=0.2, metallic=0.9)

    add_cube("Floor", (0, 4, -0.5), (14, 16, 0.5), mat=m_obsidian)
    add_cube("LavaRiver", (0, 5, -0.45), (1.8, 12, 0.52), mat=m_lava)

    # Obsidian treasury pillars
    for sx in (-3.0, 3.0):
        for py in (2.0, 5.5, 9.0):
            add_cyl(f"Pillar_{sx}_{py}", (sx, py, 2.4), (0.45, 0.45, 2.5), mat=m_obsidian)
            add_cyl(f"Ring_{sx}_{py}", (sx, py, 1.2), (0.50, 0.50, 0.10), mat=m_gold)

    # Gold hoard mounds
    for gx, gy in [(-1.8, 4.0), (1.8, 4.2), (0, 7.2)]:
        add_sphere(f"Hoard_{gx}", (gx, gy, 0.1), (0.9, 0.8, 0.5), m_gold)

    setup_camera(loc=(0, -4.5, 1.8), target=(0, 5.5, 1.8), lens=30)
    render_to(os.path.join(ENVS_DIR, "citadel.png"))
    print("Rendered citadel.png")


if __name__ == "__main__":
    print("=== Building Regno di Moneta 3D Assets in Blender ===")
    build_lia(happy=False)
    build_lia(happy=True)
    build_bartolo()
    build_contabilia()
    build_tizio()
    build_inflazion_and_anim()
    build_coin_anim()
    build_env_kingdom()
    build_env_market()
    build_env_forest()
    build_env_alley()
    build_env_citadel()
    print("=== All Blender assets generated! ===")
