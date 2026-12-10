import math
import os
import sys
import tempfile
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_eevee, make_mat, make_toon_mat, add_ink_outline,
    add_three_point_lights, add_ortho_camera, add_persp_camera,
    render_to_array, save_rgba_array, pack_grid
)

OUT_SPRITES = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "assets", "fighters"))
OUT_PORTRAITS = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "assets", "portraits"))

FIGHTERS = [
    {"id": "rubber",    "body": "#e8473f", "accent": "#f7d34a", "hair": "#2b1810", "skin": "#f0c39a", "legs": "#2540a8", "trim": "#ffffff", "scale": (1.0, 1.0, 1.0)},
    {"id": "blade",     "body": "#1e5b3b", "accent": "#e9f0f5", "hair": "#1c4a28", "skin": "#e8b68c", "legs": "#152c20", "trim": "#9fe8bd", "scale": (1.02, 1.0, 1.02)},
    {"id": "storm",     "body": "#e8a13a", "accent": "#4a7fd8", "hair": "#d94f2b", "skin": "#efc4a0", "legs": "#263a63", "trim": "#8fd8ff", "scale": (0.94, 0.94, 0.98)},
    {"id": "iron",      "body": "#e9eef5", "accent": "#d8342f", "hair": "#d8d8d0", "skin": "#e5b58d", "legs": "#22252c", "trim": "#ff9a6b", "scale": (1.05, 1.02, 1.04)},
    {"id": "tiny",      "body": "#d98cc4", "accent": "#f5f0d0", "hair": "#a4562b", "skin": "#f2cfae", "legs": "#6a3f7a", "trim": "#ffd7ef", "scale": (0.85, 0.88, 0.78)},
    {"id": "cyborg",    "body": "#4a5a72", "accent": "#f4c542", "hair": "#20242b", "skin": "#c99572", "legs": "#2b3342", "trim": "#7fe4ff", "scale": (1.22, 1.15, 1.10)},
    {"id": "bone",      "body": "#dfe4ef", "accent": "#8b4fd8", "hair": "#1b1b24", "skin": "#e8e8e0", "legs": "#3a2b58", "trim": "#c79fff", "scale": (0.92, 0.92, 1.08)},
    {"id": "hunter",    "body": "#2c6e78", "accent": "#f0d060", "hair": "#e8e8e8", "skin": "#d8a478", "legs": "#1c3a42", "trim": "#ffe9a0", "scale": (1.05, 1.02, 1.03)},
    {"id": "specter",   "body": "#5b6c9c", "accent": "#b8c8ff", "hair": "#1c2038", "skin": "#cfd8ee", "legs": "#2b3358", "trim": "#9fb4ff", "scale": (1.0, 0.96, 1.04)},
    {"id": "desert",    "body": "#c98a3e", "accent": "#f6df9e", "hair": "#33231a", "skin": "#d9a06e", "legs": "#7a4a2c", "trim": "#fff0bf", "scale": (0.95, 0.95, 1.0)},
    {"id": "guns",      "body": "#3d4a63", "accent": "#f0c542", "hair": "#20242c", "skin": "#e0b08c", "legs": "#222a3a", "trim": "#ffdf8a", "scale": (0.96, 0.96, 1.0)},
    {"id": "giant",     "body": "#7a5c44", "accent": "#ffa63a", "hair": "#2a2018", "skin": "#c68f68", "legs": "#3c2e24", "trim": "#ffd08a", "scale": (1.26, 1.20, 1.14)},
    {"id": "moon",      "body": "#7a6bbf", "accent": "#e9e2ff", "hair": "#d8d0f5", "skin": "#e8c6b0", "legs": "#3a3264", "trim": "#cbbcff", "scale": (0.94, 0.94, 1.0)},
    {"id": "venom",     "body": "#2c4a3a", "accent": "#8ce06a", "hair": "#141c18", "skin": "#b9a08c", "legs": "#1a2a22", "trim": "#b8ff9a", "scale": (0.95, 0.95, 0.98)},
    {"id": "berserker", "body": "#2a6f8a", "accent": "#7fe4ff", "hair": "#c94f2e", "skin": "#c98f70", "legs": "#1a3a4c", "trim": "#bff4ff", "scale": (1.18, 1.12, 1.08)},
    {"id": "gold",      "body": "#d9a92f", "accent": "#fff2a8", "hair": "#2a2014", "skin": "#e8b98c", "legs": "#4a3218", "trim": "#fff8d0", "scale": (1.06, 1.02, 1.05)},
]


def add_part(name, prim, loc, scale, mat, parent=None, rot=(0, 0, 0), outline=0.024):
    if prim == 'CUBE':
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    elif prim == 'SPHERE':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.5, location=loc, rotation=rot)
    elif prim == 'CYL':
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.5, depth=1.0, location=loc, rotation=rot)
    elif prim == 'CONE':
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.5, radius2=0.05, depth=1.0, location=loc, rotation=rot)
    elif prim == 'TORUS':
        bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.14, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    if outline > 0:
        add_ink_outline(obj, outline)
    if parent:
        obj.parent = parent
    return obj


def make_pivot(name, loc, parent=None):
    emp = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(emp)
    emp.location = loc
    if parent:
        emp.parent = parent
    return emp


def build_fighter(f):
    fid = f["id"]
    m_body = make_toon_mat("Body", f["body"])
    m_acc = make_toon_mat("Accent", f["accent"])
    m_hair = make_toon_mat("Hair", f["hair"])
    m_skin = make_toon_mat("Skin", f["skin"])
    m_legs = make_toon_mat("Legs", f["legs"])
    m_trim = make_mat("Trim", f["trim"], roughness=0.18, emission=1.15)
    m_eye = make_mat("Eye", "#11131a", roughness=0.1)
    m_boot = make_toon_mat("Boot", "#202330")
    m_metal = make_mat("Metal", "#dce6f2", roughness=0.18, metallic=0.88)

    root = make_pivot("Root", (0, 0, 0))
    root.scale = f["scale"]

    torso = make_pivot("Torso", (0, 0, 0.72), root)
    add_part("Chest", 'CUBE', (0, 0, 0.28), (0.42, 0.50, 0.56), m_body, torso)
    add_part("Belt", 'CUBE', (0, 0, 0.06), (0.46, 0.54, 0.13), m_acc, torso, outline=0.02)
    add_part("CoreTrim", 'CUBE', (0.19, 0, 0.30), (0.10, 0.22, 0.34), m_trim, torso, outline=0.0)

    head = make_pivot("Head", (0, 0, 0.60), torso)
    add_part("Skull", 'SPHERE', (0, 0, 0.20), (0.43, 0.43, 0.45), m_skin, head)
    add_part("HairTop", 'SPHERE', (-0.02, 0, 0.26), (0.46, 0.46, 0.38), m_hair, head)
    add_part("EyeL", 'SPHERE', (0.195, -0.09, 0.20), (0.06, 0.07, 0.09), m_eye, head, outline=0.0)
    add_part("EyeR", 'SPHERE', (0.195, 0.09, 0.20), (0.06, 0.07, 0.09), m_eye, head, outline=0.0)

    arm_l = make_pivot("ArmL", (0, -0.32, 0.48), torso)
    add_part("UpperL", 'CYL', (0, 0, -0.18), (0.16, 0.16, 0.38), m_skin, arm_l)
    add_part("FistL", 'SPHERE', (0, 0, -0.39), (0.21, 0.21, 0.21), m_acc, arm_l)

    arm_r = make_pivot("ArmR", (0, 0.32, 0.48), torso)
    add_part("UpperR", 'CYL', (0, 0, -0.18), (0.16, 0.16, 0.38), m_skin, arm_r)
    add_part("FistR", 'SPHERE', (0, 0, -0.39), (0.21, 0.21, 0.21), m_acc, arm_r)

    leg_l = make_pivot("LegL", (0, -0.14, 0.70), root)
    add_part("ThighL", 'CYL', (0, 0, -0.28), (0.18, 0.18, 0.56), m_legs, leg_l)
    add_part("BootL", 'CUBE', (0.04, 0, -0.58), (0.27, 0.21, 0.16), m_boot, leg_l)

    leg_r = make_pivot("LegR", (0, 0.14, 0.70), root)
    add_part("ThighR", 'CYL', (0, 0, -0.28), (0.18, 0.18, 0.56), m_legs, leg_r)
    add_part("BootR", 'CUBE', (0.04, 0, -0.58), (0.27, 0.21, 0.16), m_boot, leg_r)

    # Signature Archetype Accessories & Weapons with ink outlines!
    if fid == "rubber":
        add_part("StrawBrim", 'CYL', (0, 0, 0.37), (0.70, 0.70, 0.06), m_acc, head)
        add_part("StrawCrown", 'CYL', (0, 0, 0.45), (0.43, 0.43, 0.16), m_acc, head)
        add_part("HatBand", 'CYL', (0, 0, 0.40), (0.45, 0.45, 0.05), m_body, head, outline=0.0)
    elif fid == "blade":
        add_part("Bandana", 'CYL', (0, 0, 0.31), (0.46, 0.46, 0.12), m_body, head)
        add_part("KatanaR", 'CUBE', (0.34, 0, -0.38), (0.76, 0.045, 0.065), m_metal, arm_r, (0, math.radians(-15), 0), outline=0.014)
        add_part("KatanaL", 'CUBE', (0.28, 0, -0.38), (0.68, 0.045, 0.065), m_metal, arm_l, (0, math.radians(-10), 0), outline=0.014)
        add_part("MouthBlade", 'CUBE', (0.42, 0, 0.11), (0.58, 0.04, 0.055), m_metal, head, outline=0.012)
    elif fid == "storm":
        add_part("Staff", 'CYL', (0.12, 0, -0.22), (0.065, 0.065, 1.08), m_acc, arm_r, (0, math.radians(15), 0), outline=0.015)
        add_part("Orb", 'SPHERE', (0.26, 0, 0.33), (0.24, 0.24, 0.24), m_trim, arm_r, outline=0.0)
    elif fid == "iron":
        add_part("FlameLeg", 'SPHERE', (0.04, 0, -0.52), (0.30, 0.26, 0.26), m_trim, leg_r, outline=0.0)
        add_part("Collar", 'CYL', (0, 0, 0.56), (0.47, 0.55, 0.11), m_acc, torso)
    elif fid == "tiny":
        add_part("DocHat", 'CYL', (0, 0, 0.44), (0.47, 0.47, 0.24), m_body, head)
        add_part("AntlerL", 'CONE', (0, -0.24, 0.46), (0.09, 0.09, 0.28), m_hair, head, (math.radians(-30), 0, 0), outline=0.015)
        add_part("AntlerR", 'CONE', (0, 0.24, 0.46), (0.09, 0.09, 0.28), m_hair, head, (math.radians(30), 0, 0), outline=0.015)
    elif fid == "cyborg":
        add_part("ShoulderL", 'SPHERE', (0, -0.36, 0.52), (0.32, 0.32, 0.30), m_acc, torso)
        add_part("ShoulderR", 'SPHERE', (0, 0.36, 0.52), (0.32, 0.32, 0.30), m_acc, torso)
        add_part("Cannon", 'CYL', (0.12, 0, -0.36), (0.25, 0.25, 0.44), m_metal, arm_r, (0, math.radians(90), 0), outline=0.02)
        add_part("Visor", 'CUBE', (0.195, 0, 0.21), (0.12, 0.35, 0.09), m_trim, head, outline=0.0)
    elif fid == "bone":
        add_part("Afro", 'SPHERE', (-0.02, 0, 0.34), (0.58, 0.58, 0.54), m_hair, head)
        add_part("TopHat", 'CYL', (0, 0, 0.62), (0.35, 0.35, 0.28), m_acc, head)
        add_part("Cane", 'CUBE', (0.30, 0, -0.38), (0.70, 0.045, 0.055), m_trim, arm_r, outline=0.012)
    elif fid == "hunter":
        add_part("FurCollar", 'TORUS', (0, 0, 0.54), (0.56, 0.62, 0.35), m_hair, torso)
        add_part("BladeR", 'CUBE', (0.28, 0, -0.38), (0.60, 0.055, 0.075), m_trim, arm_r, outline=0.014)
    elif fid == "specter":
        add_part("Helm", 'CONE', (0, 0, 0.40), (0.50, 0.50, 0.40), m_acc, head)
        add_part("Cape", 'CUBE', (-0.26, 0, 0.20), (0.09, 0.55, 0.74), m_body, torso, (0, math.radians(15), 0))
        add_part("Greatsword", 'CUBE', (0.38, 0, -0.38), (0.86, 0.055, 0.12), m_trim, arm_r, outline=0.015)
    elif fid == "desert":
        add_part("Crown", 'TORUS', (0, 0, 0.38), (0.43, 0.43, 0.28), m_acc, head)
        add_part("Scepter", 'CYL', (0.10, 0, -0.25), (0.065, 0.065, 0.98), m_acc, arm_r, outline=0.015)
    elif fid == "guns":
        add_part("Tricorn", 'CONE', (0, 0, 0.44), (0.64, 0.64, 0.23), m_body, head)
        add_part("PistolR", 'CUBE', (0.22, 0, -0.36), (0.36, 0.07, 0.15), m_metal, arm_r, outline=0.016)
        add_part("PistolL", 'CUBE', (0.22, 0, -0.36), (0.36, 0.07, 0.15), m_metal, arm_l, outline=0.016)
    elif fid == "giant":
        add_part("Goggles", 'CUBE', (0.195, 0, 0.22), (0.10, 0.37, 0.13), m_acc, head, outline=0.014)
        add_part("WrenchHandle", 'CYL', (0.28, 0, -0.38), (0.09, 0.09, 0.88), m_metal, arm_r, (0, math.radians(90), 0), outline=0.018)
        add_part("WrenchHead", 'CUBE', (0.68, 0, -0.38), (0.25, 0.19, 0.30), m_acc, arm_r)
    elif fid == "moon":
        add_part("Crescent", 'TORUS', (0, 0, 0.46), (0.33, 0.33, 0.26), m_trim, head, (0, math.radians(90), 0), outline=0.015)
        add_part("MoonStaff", 'CYL', (0.14, 0, -0.20), (0.065, 0.065, 1.02), m_acc, arm_r, outline=0.015)
    elif fid == "venom":
        add_part("Hood", 'CONE', (-0.04, 0, 0.36), (0.52, 0.52, 0.40), m_body, head, (0, math.radians(-18), 0))
        add_part("DaggerR", 'CONE', (0.25, 0, -0.38), (0.09, 0.09, 0.45), m_trim, arm_r, (0, math.radians(90), 0), outline=0.014)
        add_part("DaggerL", 'CONE', (0.25, 0, -0.38), (0.09, 0.09, 0.45), m_trim, arm_l, (0, math.radians(90), 0), outline=0.014)
    elif fid == "berserker":
        add_part("SpikeL", 'CONE', (0, -0.38, 0.58), (0.24, 0.24, 0.38), m_acc, torso, (math.radians(-30), 0, 0))
        add_part("SpikeR", 'CONE', (0, 0.38, 0.58), (0.24, 0.24, 0.38), m_acc, torso, (math.radians(30), 0, 0))
        add_part("Trident", 'CYL', (0.24, 0, -0.35), (0.075, 0.075, 1.12), m_trim, arm_r, (0, math.radians(65), 0), outline=0.015)
    elif fid == "gold":
        add_part("AdmiralCoat", 'CUBE', (-0.18, 0, 0.24), (0.14, 0.60, 0.70), m_body, torso, (0, math.radians(12), 0))
        add_part("GoldCrown", 'CYL', (0, 0, 0.44), (0.45, 0.45, 0.19), m_trim, head, outline=0.016)
        add_part("Cutlass", 'CUBE', (0.35, 0, -0.38), (0.78, 0.055, 0.10), m_trim, arm_r, outline=0.015)

    return {"root": root, "torso": torso, "head": head, "arm_l": arm_l, "arm_r": arm_r, "leg_l": leg_l, "leg_r": leg_r}


def apply_pose(rig, pose_name):
    for k in ("torso", "head", "arm_l", "arm_r", "leg_l", "leg_r"):
        rig[k].rotation_euler = (0, 0, 0)
    rig["torso"].location = (0, 0, 0.72)

    if pose_name == "idle0":
        rig["arm_l"].rotation_euler = (0, math.radians(15), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(-20), 0)
    elif pose_name == "idle1":
        rig["torso"].location = (0, 0, 0.67)
        rig["arm_l"].rotation_euler = (0, math.radians(24), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(-10), 0)
    elif pose_name == "run0":
        rig["torso"].rotation_euler = (0, math.radians(16), 0)
        rig["leg_l"].rotation_euler = (0, math.radians(38), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-38), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(-45), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(45), 0)
    elif pose_name == "run1":
        rig["torso"].rotation_euler = (0, math.radians(16), 0)
        rig["torso"].location = (0, 0, 0.77)
        rig["leg_l"].rotation_euler = (0, math.radians(12), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-12), 0)
    elif pose_name == "run2":
        rig["torso"].rotation_euler = (0, math.radians(16), 0)
        rig["leg_l"].rotation_euler = (0, math.radians(-38), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(38), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(45), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(-45), 0)
    elif pose_name == "run3":
        rig["torso"].rotation_euler = (0, math.radians(16), 0)
        rig["torso"].location = (0, 0, 0.77)
        rig["leg_l"].rotation_euler = (0, math.radians(-12), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(12), 0)
    elif pose_name == "jump":
        rig["torso"].location = (0, 0, 0.86)
        rig["leg_l"].rotation_euler = (0, math.radians(-32), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(22), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(-115), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(-135), 0)
    elif pose_name == "fall":
        rig["torso"].location = (0, 0, 0.78)
        rig["leg_l"].rotation_euler = (0, math.radians(26), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-18), 0)
        rig["arm_l"].rotation_euler = (math.radians(-38), math.radians(-85), 0)
        rig["arm_r"].rotation_euler = (math.radians(38), math.radians(-85), 0)
    elif pose_name == "light1":
        rig["torso"].rotation_euler = (0, math.radians(18), math.radians(14))
        rig["arm_r"].rotation_euler = (0, math.radians(-88), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(35), 0)
    elif pose_name == "light2":
        rig["torso"].rotation_euler = (0, math.radians(22), math.radians(-18))
        rig["arm_l"].rotation_euler = (0, math.radians(-95), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(40), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-28), 0)
    elif pose_name == "light3":
        rig["torso"].rotation_euler = (0, math.radians(26), math.radians(22))
        rig["arm_r"].rotation_euler = (0, math.radians(-105), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-58), 0)
        rig["leg_l"].rotation_euler = (0, math.radians(30), 0)
    elif pose_name == "heavy":
        rig["torso"].rotation_euler = (0, math.radians(-14), math.radians(16))
        rig["torso"].location = (0, 0, 0.80)
        rig["arm_r"].rotation_euler = (0, math.radians(-148), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(-120), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-30), 0)
    elif pose_name == "aerial":
        rig["torso"].rotation_euler = (0, math.radians(28), 0)
        rig["torso"].location = (0, 0, 0.84)
        rig["leg_r"].rotation_euler = (0, math.radians(-82), 0)
        rig["leg_l"].rotation_euler = (0, math.radians(42), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(-98), 0)
    elif pose_name == "special":
        rig["torso"].rotation_euler = (0, math.radians(10), 0)
        rig["torso"].location = (0, 0, 0.78)
        rig["arm_l"].rotation_euler = (math.radians(15), math.radians(-92), 0)
        rig["arm_r"].rotation_euler = (math.radians(-15), math.radians(-92), 0)
        rig["leg_l"].rotation_euler = (0, math.radians(25), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-25), 0)
    elif pose_name == "hurt":
        rig["torso"].rotation_euler = (0, math.radians(-30), 0)
        rig["head"].rotation_euler = (0, math.radians(-20), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(-60), 0)
        rig["arm_r"].rotation_euler = (0, math.radians(-60), 0)
    elif pose_name == "block":
        rig["torso"].location = (0, 0, 0.63)
        rig["arm_l"].rotation_euler = (math.radians(28), math.radians(-72), 0)
        rig["arm_r"].rotation_euler = (math.radians(-28), math.radians(-72), 0)
    elif pose_name == "dodge":
        rig["torso"].rotation_euler = (0, math.radians(38), 0)
        rig["torso"].location = (0, 0, 0.56)
        rig["leg_l"].rotation_euler = (0, math.radians(42), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-42), 0)
    elif pose_name == "ko":
        rig["torso"].rotation_euler = (0, math.radians(-80), 0)
        rig["torso"].location = (-0.2, 0, 0.36)
        rig["leg_l"].rotation_euler = (0, math.radians(-72), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-66), 0)
    elif pose_name == "victory0":
        rig["arm_r"].rotation_euler = (0, math.radians(-158), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(20), 0)
        rig["head"].rotation_euler = (0, math.radians(-8), 0)
    elif pose_name == "victory1":
        rig["torso"].location = (0, 0, 0.84)
        rig["arm_r"].rotation_euler = (0, math.radians(-165), 0)
        rig["arm_l"].rotation_euler = (0, math.radians(-155), 0)
        rig["leg_l"].rotation_euler = (0, math.radians(15), 0)
        rig["leg_r"].rotation_euler = (0, math.radians(-15), 0)


POSES = [
    "idle0", "idle1", "run0", "run1", "run2",
    "run3", "jump", "fall", "light1", "light2",
    "light3", "heavy", "aerial", "special", "hurt",
    "block", "dodge", "ko", "victory0", "victory1"
]


def render_fighter(f, tmp_dir):
    clear_scene()
    scene = setup_eevee(samples=10, transparent=True)
    add_three_point_lights(key_energy=480.0, fill_energy=240.0, rim_energy=380.0)
    rig = build_fighter(f)

    # 1. Sprite Sheet (20 poses @ 128x128 -> 640x512, 5x4 grid)
    scene.render.resolution_x = 128
    scene.render.resolution_y = 128
    add_ortho_camera(loc=(0.0, -5.5, 1.05), ortho_scale=2.78)
    tmp_frame = os.path.join(tmp_dir, "frame.png")
    frames = []
    for p in POSES:
        apply_pose(rig, p)
        frames.append(render_to_array(scene, tmp_frame))
    sheet = pack_grid(frames, cols=5, rows=4)
    save_rgba_array(sheet, os.path.join(OUT_SPRITES, f"{f['id']}.png"))

    # 2. Bust Portrait (160x160 3/4 cel-shaded + ink outlined)
    apply_pose(rig, "victory0")
    scene.render.resolution_x = 160
    scene.render.resolution_y = 160
    add_persp_camera(loc=(1.65, -2.05, 1.55), target=(0.0, 0.0, 1.32), lens=50)
    scene.render.filepath = os.path.join(OUT_PORTRAITS, f"{f['id']}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    os.makedirs(OUT_PORTRAITS, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp_dir:
        for f in FIGHTERS:
            render_fighter(f, tmp_dir)
            print("Rendered cel-shaded fighter:", f["id"])
    print("All 16 cel-shaded 5x4 fighters & portraits rendered!")
