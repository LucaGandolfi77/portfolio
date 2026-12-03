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

VOID_PALETTE = {
    "primary": (0.45, 0.06, 0.14, 1.0),
    "secondary": (0.12, 0.10, 0.16, 1.0),
    "trim": (0.72, 0.56, 0.28, 1.0),
    "emissive": (0.95, 0.18, 0.85, 1.0),
}


def build_void_humanoid(mats, scale=1.0, horned=False, is_hero=False, weapon="rift_staff"):
    arm = create_humanoid_armature("Rig_Humanoid_v1", scale=scale)
    s = scale
    parts = [
        (add_part_box("VoidPelvis", (0, 0, 0.92 * s), (0.28 * s, 0.20 * s, 0.16 * s), mats["secondary"]), "Pelvis"),
        (add_part_box("VoidChest", (0, 0, 1.32 * s), (0.34 * s, 0.24 * s, 0.34 * s), mats["primary"]), "Chest"),
        (add_part_box("VoidCore", (0, -0.13 * s, 1.33 * s), (0.14 * s, 0.04 * s, 0.14 * s), mats["emissive"], (0, 0.78, 0)), "Chest"),
        (add_part_box("VoidHelm", (0, 0, 1.62 * s), (0.19 * s, 0.22 * s, 0.24 * s), mats["secondary"]), "Head"),
        (add_part_box("VoidEyes", (0, -0.11 * s, 1.63 * s), (0.14 * s, 0.03 * s, 0.04 * s), mats["emissive"]), "Head"),
    ]
    if horned or is_hero:
        for sx in (-1, 1):
            parts.append((add_part_cone(f"Horn_{sx}", (sx * 0.11 * s, 0, 1.82 * s), 0.04 * s, 0.008 * s, 0.28 * s, mats["trim"], (0, sx * 0.35, 0)), "Head"))
    if is_hero:
        parts.append((add_part_cone("ArchonSpire", (0, 0.22 * s, 1.56 * s), 0.14 * s, 0.02 * s, 0.6 * s, mats["trim"]), "Chest"))

    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_cone(f"VoidPauldron_{side}", (sx * 0.27 * s, 0, 1.44 * s), 0.14 * s, 0.04 * s, 0.22 * s, mats["primary"], (0, sx * 0.4, 0)), f"Shoulder_{side}"))
        parts.append((add_part_cyl(f"VoidArm_{side}", (sx * 0.30 * s, 0, 1.24 * s), 0.065 * s, 0.24 * s, mats["steel"]), f"UpperArm_{side}"))
        parts.append((add_part_box(f"VoidGauntlet_{side}", (sx * 0.33 * s, -0.08 * s, 1.02 * s), (0.11 * s, 0.13 * s, 0.24 * s), mats["primary"]), f"Forearm_{side}"))
        parts.append((add_part_cyl(f"VoidThigh_{side}", (sx * 0.13 * s, 0, 0.68 * s), 0.075 * s, 0.34 * s, mats["secondary"]), f"Thigh_{side}"))
        parts.append((add_part_box(f"VoidGreave_{side}", (sx * 0.14 * s, 0, 0.3 * s), (0.12 * s, 0.15 * s, 0.36 * s), mats["primary"]), f"Shin_{side}"))
        parts.append((add_part_box(f"VoidBoot_{side}", (sx * 0.14 * s, -0.06 * s, 0.06 * s), (0.14 * s, 0.23 * s, 0.10 * s), mats["trim"]), f"Foot_{side}"))

    if weapon == "rift_staff":
        parts.append((add_part_cyl("StaffShaft", (0.34 * s, -0.24 * s, 1.0 * s), 0.028 * s, 1.25 * s, mats["trim"]), "Hand_R"))
        parts.append((add_part_box("StaffOrb", (0.34 * s, -0.24 * s, 1.66 * s), (0.12 * s, 0.12 * s, 0.12 * s), mats["emissive"], (0.5, 0.5, 0)), "Hand_R"))
    else:
        parts.append((add_part_box("RiftClawR", (0.34 * s, -0.34 * s, 0.92 * s), (0.08 * s, 0.52 * s, 0.12 * s), mats["emissive"]), "Hand_R"))
        parts.append((add_part_box("RiftClawL", (-0.34 * s, -0.34 * s, 0.92 * s), (0.08 * s, 0.52 * s, 0.12 * s), mats["emissive"]), "Hand_L"))

    bind_parts_to_armature(arm, parts, "Mesh_VoidUnit")
    apply_humanoid_animations(arm)
    return arm


def build_abyssal_stalker(mats):
    arm_data = bpy.data.armatures.new("Rig_Stalker_Data")
    arm = bpy.data.objects.new("Rig_Stalker", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    root = eb.new("Root"); root.head = (0, 0, 0); root.tail = (0, 0.3, 0)
    hull = eb.new("Hull"); hull.head = (0, 0, 1.4); hull.tail = (0, 0, 2.3); hull.parent = root
    for n, h, t in [
        ("Leg_FL", (-0.8, -0.4, 1.3), (-1.1, -0.7, 0.1)),
        ("Leg_FR", (0.8, -0.4, 1.3), (1.1, -0.7, 0.1)),
        ("Leg_BL", (-0.8, 0.5, 1.3), (-1.1, 0.8, 0.1)),
        ("Leg_BR", (0.8, 0.5, 1.3), (1.1, 0.8, 0.1)),
    ]:
        bn = eb.new(n); bn.head = h; bn.tail = t; bn.parent = hull
    bpy.ops.object.mode_set(mode="OBJECT")

    parts = [
        (add_part_box("StalkerBody", (0, 0, 1.55), (1.05, 1.35, 0.65), mats["primary"]), "Hull"),
        (add_part_cone("StalkerHead", (0, -0.82, 1.65), 0.38, 0.08, 0.6, mats["trim"], (math.pi / 2, 0, 0)), "Hull"),
        (add_part_box("StalkerCore", (0, 0, 1.95), (0.45, 0.45, 0.35), mats["emissive"]), "Hull"),
        (add_part_cone("LegFL", (-0.95, -0.55, 0.7), 0.18, 0.05, 1.35, mats["secondary"]), "Leg_FL"),
        (add_part_cone("LegFR", (0.95, -0.55, 0.7), 0.18, 0.05, 1.35, mats["secondary"]), "Leg_FR"),
        (add_part_cone("LegBL", (-0.95, 0.65, 0.7), 0.18, 0.05, 1.35, mats["secondary"]), "Leg_BL"),
        (add_part_cone("LegBR", (0.95, 0.65, 0.7), 0.18, 0.05, 1.35, mats["secondary"]), "Leg_BR"),
    ]
    bind_parts_to_armature(arm, parts, "Mesh_AbyssalStalker")
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    _push_nla_action(arm, "Idle", 24, lambda a: _key(a, 1, {"Hull": (0, 0, 0)}) or _key(a, 24, {"Hull": (0, 0, 0)}))
    _push_nla_action(arm, "Run", 16, lambda a: (
        _key(a, 1, {"Leg_FL": (-18, 0, 0), "Leg_BR": (-18, 0, 0), "Leg_FR": (18, 0, 0), "Leg_BL": (18, 0, 0)}),
        _key(a, 8, {"Leg_FL": (18, 0, 0), "Leg_BR": (18, 0, 0), "Leg_FR": (-18, 0, 0), "Leg_BL": (-18, 0, 0)}),
        _key(a, 16, {"Leg_FL": (-18, 0, 0), "Leg_BR": (-18, 0, 0), "Leg_FR": (18, 0, 0), "Leg_BL": (18, 0, 0)}),
    ))
    bpy.ops.object.mode_set(mode="OBJECT")


def build_banshee(mats):
    add_part_cone("BansheeHull", (0, -0.2, 0.4), 0.45, 0.08, 2.2, mats["primary"], (math.pi / 2, 0, 0))
    add_part_box("BansheeWingL", (-1.0, 0.25, 0.45), (1.7, 0.55, 0.06), mats["secondary"], (0, 0, 0.35))
    add_part_box("BansheeWingR", (1.0, 0.25, 0.45), (1.7, 0.55, 0.06), mats["secondary"], (0, 0, -0.35))
    add_part_box("BansheeCore", (0, 0.2, 0.56), (0.32, 0.5, 0.22), mats["emissive"])


def build_void_building(mats, kind):
    if kind == "hq":
        add_part_cyl("VoidBase", (0, 0, 0.35), 1.85, 0.7, mats["secondary"], verts=6)
        add_part_cone("VoidSpire", (0, 0, 1.9), 0.95, 0.12, 2.8, mats["primary"], verts=6)
        add_part_box("VoidPortal", (0, 0, 3.25), (0.55, 0.55, 0.55), mats["emissive"], (0.5, 0.5, 0.5))
    elif kind == "barracks":
        add_part_cyl("ShrinePad", (0, 0, 0.25), 1.4, 0.5, mats["secondary"], verts=6)
        add_part_cone("ShrineHornL", (-0.65, 0, 1.3), 0.3, 0.05, 1.8, mats["primary"])
        add_part_cone("ShrineHornR", (0.65, 0, 1.3), 0.3, 0.05, 1.8, mats["primary"])
        add_part_box("ShrineOrb", (0, 0, 1.3), (0.45, 0.45, 0.45), mats["emissive"])
    elif kind == "generator":
        add_part_cyl("RiftBase", (0, 0, 0.25), 1.0, 0.5, mats["secondary"], verts=6)
        add_part_cone("RiftCoil", (0, 0, 1.15), 0.52, 0.18, 1.6, mats["emissive"], verts=6)
    elif kind == "turret":
        add_part_cyl("SpireBase", (0, 0, 0.4), 0.72, 0.8, mats["secondary"], verts=6)
        add_part_cone("SpireHead", (0, 0, 1.15), 0.45, 0.1, 0.9, mats["emissive"], (math.pi / 2, 0, 0))


def build_all_void_choir(root_dir):
    specs = [
        ("void_cultist", lambda m: build_void_humanoid(m, 0.96, False, False, "rift_staff")),
        ("void_reaver", lambda m: build_void_humanoid(m, 1.06, True, False, "claws")),
        ("void_archon", lambda m: build_void_humanoid(m, 1.24, True, True, "rift_staff")),
        ("void_stalker", build_abyssal_stalker),
        ("void_banshee", build_banshee),
        ("void_hq", lambda m: build_void_building(m, "hq")),
        ("void_barracks", lambda m: build_void_building(m, "barracks")),
        ("void_generator", lambda m: build_void_building(m, "generator")),
        ("void_turret", lambda m: build_void_building(m, "turret")),
    ]
    for name, fn in specs:
        reset_scene()
        mats = create_faction_materials(VOID_PALETTE)
        fn(mats)
        blend_path = os.path.join(root_dir, "blender", "src", f"{name}.blend")
        glb_path = os.path.join(root_dir, "public", "models", "factions", "void_choir", f"{name}.glb")
        save_blend_and_export_glb(blend_path, glb_path)
        print(f"[void_choir] built {name}.glb")


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_all_void_choir(project_root)
