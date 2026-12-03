import os
import sys
import math
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from rig_humanoid import (
    reset_scene,
    create_faction_materials,
    create_humanoid_armature,
    add_part_box,
    add_part_cyl,
    add_part_cone,
    bind_parts_to_armature,
)
from anim_library import apply_humanoid_animations, save_blend_and_export_glb, _push_nla_action, _key

CORSAIR_PALETTE = {
    "primary": (0.06, 0.42, 0.46, 1.0),
    "secondary": (0.86, 0.88, 0.84, 1.0),
    "trim": (0.78, 0.62, 0.24, 1.0),
    "emissive": (0.18, 0.95, 0.88, 1.0),
}


def build_corsair_humanoid(mats, scale=1.0, blade=False, is_hero=False):
    arm = create_humanoid_armature("Rig_Humanoid_v1", scale=scale)
    s = scale
    parts = [
        (add_part_box("CorsairPelvis", (0, 0, 0.92 * s), (0.24 * s, 0.16 * s, 0.15 * s), mats["secondary"]), "Pelvis"),
        (add_part_box("CorsairChest", (0, 0, 1.32 * s), (0.30 * s, 0.20 * s, 0.34 * s), mats["primary"]), "Chest"),
        (add_part_cone("CorsairHelm", (0, 0, 1.72 * s), 0.12 * s, 0.02 * s, 0.42 * s, mats["secondary"]), "Head"),
        (add_part_box("CorsairVisor", (0, -0.10 * s, 1.62 * s), (0.13 * s, 0.03 * s, 0.04 * s), mats["emissive"]), "Head"),
    ]
    if is_hero:
        parts.append((add_part_box("FarseerMantle", (0, 0.18 * s, 1.1 * s), (0.38 * s, 0.04 * s, 0.72 * s), mats["trim"]), "Chest"))

    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_cone(f"CPaul_{side}", (sx * 0.24 * s, 0, 1.44 * s), 0.12 * s, 0.02 * s, 0.24 * s, mats["trim"], (0, sx * 0.5, 0)), f"Shoulder_{side}"))
        parts.append((add_part_cyl(f"CArm_{side}", (sx * 0.26 * s, 0, 1.24 * s), 0.055 * s, 0.24 * s, mats["primary"]), f"UpperArm_{side}"))
        parts.append((add_part_box(f"CFore_{side}", (sx * 0.29 * s, -0.08 * s, 1.02 * s), (0.09 * s, 0.11 * s, 0.24 * s), mats["secondary"]), f"Forearm_{side}"))
        parts.append((add_part_cyl(f"CThigh_{side}", (sx * 0.11 * s, 0, 0.68 * s), 0.06 * s, 0.34 * s, mats["primary"]), f"Thigh_{side}"))
        parts.append((add_part_box(f"CGreave_{side}", (sx * 0.12 * s, 0, 0.3 * s), (0.10 * s, 0.13 * s, 0.36 * s), mats["secondary"]), f"Shin_{side}"))

    if blade:
        parts.append((add_part_box("ScorpionBlade", (0.31 * s, -0.42 * s, 0.94 * s), (0.04 * s, 0.58 * s, 0.08 * s), mats["emissive"]), "Hand_R"))
    else:
        parts.append((add_part_box("ShurikenCatapult", (0.31 * s, -0.36 * s, 0.92 * s), (0.07 * s, 0.48 * s, 0.12 * s), mats["secondary"]), "Hand_R"))

    bind_parts_to_armature(arm, parts, "Mesh_CorsairUnit")
    apply_humanoid_animations(arm)
    return arm


def build_wraithlord(mats):
    arm_data = bpy.data.armatures.new("Rig_Wraithlord_Data")
    arm = bpy.data.objects.new("Rig_Wraithlord", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    root = eb.new("Root"); root.head = (0, 0, 0); root.tail = (0, 0.3, 0)
    hull = eb.new("Hull"); hull.head = (0, 0, 1.3); hull.tail = (0, 0, 2.5); hull.parent = root
    legL = eb.new("Leg_L"); legL.head = (-0.42, 0, 1.2); legL.tail = (-0.42, 0, 0.1); legL.parent = root
    legR = eb.new("Leg_R"); legR.head = (0.42, 0, 1.2); legR.tail = (0.42, 0, 0.1); legR.parent = root
    bpy.ops.object.mode_set(mode="OBJECT")

    parts = [
        (add_part_box("WraithTorso", (0, 0, 1.85), (0.78, 0.62, 1.0), mats["primary"]), "Hull"),
        (add_part_cone("WraithHead", (0, 0, 2.7), 0.28, 0.06, 0.72, mats["secondary"]), "Hull"),
        (add_part_box("WraithGlaive", (0.72, -0.4, 1.8), (0.12, 1.15, 0.18), mats["emissive"]), "Hull"),
        (add_part_box("WraithCannon", (-0.72, -0.35, 1.9), (0.18, 0.95, 0.22), mats["trim"]), "Hull"),
        (add_part_cyl("WL_LegL", (-0.42, 0, 0.65), 0.16, 1.15, mats["secondary"]), "Leg_L"),
        (add_part_cyl("WL_LegR", (0.42, 0, 0.65), 0.16, 1.15, mats["secondary"]), "Leg_R"),
    ]
    bind_parts_to_armature(arm, parts, "Mesh_Wraithlord")
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    _push_nla_action(arm, "Idle", 24, lambda a: _key(a, 1, {"Hull": (0, 0, 0)}) or _key(a, 24, {"Hull": (0, 0, 0)}))
    _push_nla_action(arm, "Run", 16, lambda a: (
        _key(a, 1, {"Leg_L": (-20, 0, 0), "Leg_R": (20, 0, 0)}),
        _key(a, 8, {"Leg_L": (20, 0, 0), "Leg_R": (-20, 0, 0)}),
        _key(a, 16, {"Leg_L": (-20, 0, 0), "Leg_R": (20, 0, 0)}),
    ))
    bpy.ops.object.mode_set(mode="OBJECT")


def build_nightwing(mats):
    add_part_cone("NightHull", (0, -0.2, 0.4), 0.42, 0.06, 2.3, mats["secondary"], (math.pi / 2, 0, 0))
    add_part_box("NightWingL", (-1.1, 0.2, 0.44), (1.8, 0.5, 0.06), mats["primary"], (0, 0, 0.32))
    add_part_box("NightWingR", (1.1, 0.2, 0.44), (1.8, 0.5, 0.06), mats["primary"], (0, 0, -0.32))
    add_part_box("NightCore", (0, 0.1, 0.56), (0.3, 0.45, 0.2), mats["emissive"])


def build_corsair_building(mats, kind):
    if kind == "hq":
        add_part_cyl("WebPad", (0, 0, 0.25), 1.8, 0.5, mats["secondary"], verts=12)
        add_part_cone("WebArchL", (-0.9, 0, 1.6), 0.32, 0.06, 2.4, mats["primary"], (0, -0.22, 0))
        add_part_cone("WebArchR", (0.9, 0, 1.6), 0.32, 0.06, 2.4, mats["primary"], (0, 0.22, 0))
        add_part_box("WebPortal", (0, 0, 1.5), (1.0, 0.14, 1.6), mats["emissive"])
    elif kind == "barracks":
        add_part_cyl("AspectPad", (0, 0, 0.25), 1.35, 0.5, mats["secondary"], verts=10)
        add_part_cone("AspectSpire", (0, 0, 1.4), 0.75, 0.1, 2.0, mats["primary"])
        add_part_box("AspectGem", (0, 0, 2.55), (0.32, 0.32, 0.45), mats["emissive"])
    elif kind == "generator":
        add_part_cyl("WarpBase", (0, 0, 0.3), 0.9, 0.6, mats["primary"], verts=10)
        add_part_box("WarpRing", (0, 0, 1.2), (0.85, 0.2, 0.85), mats["emissive"], (0, 0.78, 0))
    elif kind == "turret":
        add_part_cyl("CorsTurretBase", (0, 0, 0.45), 0.65, 0.9, mats["secondary"], verts=8)
        add_part_cone("CorsLance", (0, -0.4, 1.1), 0.28, 0.05, 1.1, mats["emissive"], (math.pi / 2, 0, 0))


def build_all_corsairs(root_dir):
    specs = [
        ("corsair_guardian", lambda m: build_corsair_humanoid(m, 0.98, False, False)),
        ("corsair_scorpion", lambda m: build_corsair_humanoid(m, 1.04, True, False)),
        ("corsair_farseer", lambda m: build_corsair_humanoid(m, 1.22, True, True)),
        ("corsair_wraithlord", build_wraithlord),
        ("corsair_nightwing", build_nightwing),
        ("corsair_hq", lambda m: build_corsair_building(m, "hq")),
        ("corsair_barracks", lambda m: build_corsair_building(m, "barracks")),
        ("corsair_generator", lambda m: build_corsair_building(m, "generator")),
        ("corsair_turret", lambda m: build_corsair_building(m, "turret")),
    ]
    for name, fn in specs:
        reset_scene()
        mats = create_faction_materials(CORSAIR_PALETTE)
        fn(mats)
        blend_path = os.path.join(root_dir, "blender", "src", f"{name}.blend")
        glb_path = os.path.join(root_dir, "public", "models", "factions", "corsairs", f"{name}.glb")
        save_blend_and_export_glb(blend_path, glb_path)
        print(f"[corsairs] built {name}.glb")
