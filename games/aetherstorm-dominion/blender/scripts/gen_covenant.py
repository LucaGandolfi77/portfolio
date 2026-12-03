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
from anim_library import apply_humanoid_animations, save_blend_and_export_glb

COVENANT_PALETTE = {
    "primary": (0.12, 0.24, 0.56, 1.0),
    "secondary": (0.82, 0.84, 0.88, 1.0),
    "trim": (0.88, 0.66, 0.2, 1.0),
    "emissive": (0.22, 0.78, 1.0, 1.0),
}


def build_humanoid_base(mats, scale=1.0, is_hero=False, jump_pack=False, weapon="bolter"):
    arm = create_humanoid_armature("Rig_Humanoid_v1", scale=scale)
    s = scale
    parts = []

    # Torso & Pelvis
    parts.append((add_part_box("PelvisArmor", (0, 0, 0.92 * s), (0.32 * s, 0.22 * s, 0.16 * s), mats["primary"]), "Pelvis"))
    parts.append((add_part_box("ChestArmor", (0, 0, 1.32 * s), (0.38 * s, 0.26 * s, 0.34 * s), mats["primary"]), "Chest"))
    parts.append((add_part_box("ChestAquila", (0, -0.14 * s, 1.35 * s), (0.24 * s, 0.04 * s, 0.1 * s), mats["trim"]), "Chest"))

    # Power Pack / Jump Pack
    if jump_pack:
        parts.append((add_part_box("JumpCore", (0, 0.19 * s, 1.34 * s), (0.28 * s, 0.16 * s, 0.3 * s), mats["secondary"]), "Chest"))
        for side in (-1, 1):
            parts.append((add_part_cone(f"Thruster_{side}", (side * 0.16 * s, 0.22 * s, 1.28 * s), 0.07 * s, 0.11 * s, 0.28 * s, mats["trim"], (0.25, 0, 0)), "Chest"))
            parts.append((add_part_cyl(f"ThrusterGlow_{side}", (side * 0.16 * s, 0.25 * s, 1.13 * s), 0.05 * s, 0.06 * s, mats["emissive"]), "Chest"))
    else:
        parts.append((add_part_box("PowerPack", (0, 0.17 * s, 1.34 * s), (0.24 * s, 0.12 * s, 0.24 * s), mats["secondary"]), "Chest"))
        parts.append((add_part_cyl("PackVent", (0, 0.19 * s, 1.46 * s), 0.04 * s, 0.08 * s, mats["emissive"], (0, math.pi / 2, 0)), "Chest"))

    # Head & Crest
    parts.append((add_part_box("Helm", (0, 0, 1.62 * s), (0.21 * s, 0.23 * s, 0.23 * s), mats["secondary" if is_hero else "primary"]), "Head"))
    parts.append((add_part_box("Visor", (0, -0.12 * s, 1.63 * s), (0.16 * s, 0.03 * s, 0.05 * s), mats["emissive"]), "Head"))
    if is_hero:
        parts.append((add_part_box("HeroCrest", (0, 0.02 * s, 1.79 * s), (0.05 * s, 0.26 * s, 0.12 * s), mats["trim"]), "Head"))
        parts.append((add_part_box("HeroCape", (0, 0.24 * s, 0.98 * s), (0.42 * s, 0.04 * s, 0.78 * s), mats["secondary"], (-0.12, 0, 0)), "Chest"))

    # Arms & Pauldrons
    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_box(f"Pauldron_{side}", (sx * 0.28 * s, 0, 1.43 * s), (0.18 * s, 0.22 * s, 0.18 * s), mats["trim" if is_hero else "primary"]), f"Shoulder_{side}"))
        parts.append((add_part_cyl(f"UpperArm_{side}", (sx * 0.30 * s, 0, 1.24 * s), 0.075 * s, 0.24 * s, mats["steel"]), f"UpperArm_{side}"))
        parts.append((add_part_box(f"Forearm_{side}", (sx * 0.33 * s, -0.08 * s, 1.02 * s), (0.12 * s, 0.14 * s, 0.24 * s), mats["primary"]), f"Forearm_{side}"))

    # Legs & Greaves
    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_cyl(f"Thigh_{side}", (sx * 0.13 * s, 0, 0.68 * s), 0.085 * s, 0.34 * s, mats["primary"]), f"Thigh_{side}"))
        parts.append((add_part_box(f"Greave_{side}", (sx * 0.14 * s, 0, 0.3 * s), (0.14 * s, 0.16 * s, 0.36 * s), mats["primary"]), f"Shin_{side}"))
        parts.append((add_part_box(f"Boot_{side}", (sx * 0.14 * s, -0.06 * s, 0.06 * s), (0.15 * s, 0.24 * s, 0.11 * s), mats["trim" if is_hero else "steel"]), f"Foot_{side}"))

    # Weapon in Right Hand
    if weapon == "bolter":
        parts.append((add_part_box("BolterBody", (0.34 * s, -0.34 * s, 0.90 * s), (0.09 * s, 0.42 * s, 0.15 * s), mats["steel"]), "Hand_R"))
        parts.append((add_part_cyl("BolterBarrel", (0.34 * s, -0.58 * s, 0.92 * s), 0.028 * s, 0.14 * s, mats["trim"], (math.pi / 2, 0, 0)), "Hand_R"))
    elif weapon == "blade":
        parts.append((add_part_box("RelicBlade", (0.34 * s, -0.46 * s, 0.96 * s), (0.04 * s, 0.68 * s, 0.09 * s), mats["emissive"]), "Hand_R"))
        parts.append((add_part_box("SwordHilt", (0.34 * s, -0.18 * s, 0.90 * s), (0.14 * s, 0.06 * s, 0.06 * s), mats["trim"]), "Hand_R"))
        parts.append((add_part_box("StormShield", (-0.34 * s, -0.22 * s, 0.98 * s), (0.06 * s, 0.28 * s, 0.46 * s), mats["trim"]), "Hand_L"))

    bind_parts_to_armature(arm, parts, "Mesh_CovenantUnit")
    apply_humanoid_animations(arm)
    return arm


def build_dread_walker(mats):
    arm_data = bpy.data.armatures.new("Rig_Walker_Data")
    arm = bpy.data.objects.new("Rig_Walker", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def b(n, h, t, p=None):
        bn = eb.new(n)
        bn.head = h
        bn.tail = t
        if p:
            bn.parent = p
        return bn

    root = b("Root", (0, 0, 0), (0, 0.3, 0))
    pelvis = b("Pelvis", (0, 0, 1.1), (0, 0, 1.35), root)
    hull = b("Hull", (0, 0, 1.35), (0, 0, 2.2), pelvis)
    b("Arm_L", (-0.9, 0, 1.8), (-0.9, -0.5, 1.8), hull)
    b("Arm_R", (0.9, 0, 1.8), (0.9, -0.5, 1.8), hull)
    b("Leg_L", (-0.52, 0, 1.1), (-0.52, 0, 0.1), pelvis)
    b("Leg_R", (0.52, 0, 1.1), (0.52, 0, 0.1), pelvis)
    bpy.ops.object.mode_set(mode="OBJECT")

    parts = [
        (add_part_box("WalkerHull", (0, 0, 1.85), (1.15, 0.95, 0.95), mats["primary"]), "Hull"),
        (add_part_box("WalkerSarcophagus", (0, -0.49, 1.85), (0.46, 0.1, 0.56), mats["trim"]), "Hull"),
        (add_part_box("WalkerVisor", (0, -0.54, 1.98), (0.34, 0.04, 0.08), mats["emissive"]), "Hull"),
        (add_part_box("WalkerPelvis", (0, 0, 1.15), (0.85, 0.55, 0.28), mats["steel"]), "Pelvis"),
        (add_part_box("WalkerCannonR", (0.88, -0.35, 1.75), (0.36, 0.95, 0.36), mats["secondary"]), "Arm_R"),
        (add_part_cyl("WalkerBarrelR1", (0.8, -0.95, 1.82), 0.06, 0.45, mats["steel"], (math.pi / 2, 0, 0)), "Arm_R"),
        (add_part_cyl("WalkerBarrelR2", (0.96, -0.95, 1.82), 0.06, 0.45, mats["steel"], (math.pi / 2, 0, 0)), "Arm_R"),
        (add_part_box("WalkerClawL", (-0.88, -0.3, 1.72), (0.38, 0.8, 0.38), mats["trim"]), "Arm_L"),
        (add_part_box("WalkerLegL", (-0.52, 0, 0.6), (0.36, 0.42, 1.0), mats["primary"]), "Leg_L"),
        (add_part_box("WalkerLegR", (0.52, 0, 0.6), (0.36, 0.42, 1.0), mats["primary"]), "Leg_R"),
        (add_part_box("WalkerFootL", (-0.52, -0.1, 0.1), (0.48, 0.62, 0.2), mats["steel"]), "Leg_L"),
        (add_part_box("WalkerFootR", (0.52, -0.1, 0.1), (0.48, 0.62, 0.2), mats["steel"]), "Leg_R"),
    ]
    bind_parts_to_armature(arm, parts, "Mesh_DreadWalker")

    # Simple Walk & Fire animations
    from anim_library import _push_nla_action, _key
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    _push_nla_action(arm, "Idle", 24, lambda a: _key(a, 1, {"Hull": (0, 0, 0)}) or _key(a, 24, {"Hull": (0, 0, 0)}))
    _push_nla_action(arm, "Run", 20, lambda a: (
        _key(a, 1, {"Leg_L": (-22, 0, 0), "Leg_R": (22, 0, 0), "Hull": (4, 0, 4)}),
        _key(a, 10, {"Leg_L": (22, 0, 0), "Leg_R": (-22, 0, 0), "Hull": (4, 0, -4)}),
        _key(a, 20, {"Leg_L": (-22, 0, 0), "Leg_R": (22, 0, 0), "Hull": (4, 0, 4)}),
    ))
    _push_nla_action(arm, "Shoot_Stand", 12, lambda a: (
        _key(a, 1, {"Arm_R": (0, 0, 0)}),
        _key(a, 4, {"Arm_R": (8, 0, 0), "Hull": (-4, 0, 0)}),
        _key(a, 12, {"Arm_R": (0, 0, 0), "Hull": (0, 0, 0)}),
    ))
    _push_nla_action(arm, "Melee_A", 14, lambda a: (
        _key(a, 1, {"Arm_L": (-45, 0, 0), "Hull": (0, 0, 15)}),
        _key(a, 7, {"Arm_L": (25, 0, 0), "Hull": (10, 0, -18)}),
        _key(a, 14, {"Arm_L": (0, 0, 0), "Hull": (0, 0, 0)}),
    ))
    bpy.ops.object.mode_set(mode="OBJECT")


def build_gunship(mats):
    add_part_box("Fuselage", (0, 0, 0.4), (0.65, 2.2, 0.52), mats["primary"])
    add_part_box("Cockpit", (0, -0.78, 0.56), (0.48, 0.72, 0.3), mats["emissive"])
    add_part_box("WingL", (-1.15, 0.15, 0.45), (1.7, 0.65, 0.08), mats["secondary"], (0, 0, -0.18))
    add_part_box("WingR", (1.15, 0.15, 0.45), (1.7, 0.65, 0.08), mats["secondary"], (0, 0, 0.18))
    add_part_cyl("TurbineL", (-0.92, 0.1, 0.36), 0.18, 0.75, mats["trim"], (math.pi / 2, 0, 0))
    add_part_cyl("TurbineR", (0.92, 0.1, 0.36), 0.18, 0.75, mats["trim"], (math.pi / 2, 0, 0))
    add_part_box("TailFin", (0, 1.02, 0.78), (0.08, 0.45, 0.56), mats["trim"])


def build_building(mats, kind):
    if kind == "hq":
        add_part_box("Base", (0, 0, 0.4), (3.4, 3.4, 0.8), mats["steel"])
        add_part_box("Keep", (0, 0, 1.35), (2.2, 2.2, 1.3), mats["primary"])
        add_part_box("Spire", (0, 0, 2.45), (0.85, 0.85, 1.1), mats["secondary"])
        add_part_box("AetherBeacon", (0, 0, 3.2), (0.42, 0.42, 0.42), mats["emissive"])
        for sx in (-1.3, 1.3):
            for sy in (-1.3, 1.3):
                add_part_box(f"Bastion_{sx}_{sy}", (sx, sy, 0.9), (0.75, 0.75, 1.2), mats["trim"])
    elif kind == "barracks":
        add_part_box("Pad", (0, 0, 0.25), (2.6, 2.4, 0.5), mats["steel"])
        add_part_box("Hall", (0, 0.15, 0.95), (2.1, 1.8, 1.1), mats["primary"])
        add_part_box("Gate", (0, -0.82, 0.72), (1.1, 0.25, 0.85), mats["trim"])
        add_part_box("Sign", (0, -0.86, 1.35), (0.7, 0.1, 0.22), mats["emissive"])
    elif kind == "generator":
        add_part_cyl("GenBase", (0, 0, 0.25), 1.05, 0.5, mats["steel"], verts=12)
        add_part_cyl("GenCore", (0, 0, 1.05), 0.45, 1.4, mats["emissive"], verts=12)
        add_part_cyl("GenRing1", (0, 0, 0.8), 0.72, 0.14, mats["trim"], verts=12)
        add_part_cyl("GenRing2", (0, 0, 1.3), 0.72, 0.14, mats["trim"], verts=12)
    elif kind == "turret":
        add_part_cyl("TurretBase", (0, 0, 0.35), 0.75, 0.7, mats["steel"], verts=8)
        add_part_box("TurretHead", (0, 0, 0.95), (0.75, 0.85, 0.48), mats["primary"])
        add_part_cyl("BarrelL", (-0.16, -0.62, 0.95), 0.06, 0.7, mats["trim"], (math.pi / 2, 0, 0))
        add_part_cyl("BarrelR", (0.16, -0.62, 0.95), 0.06, 0.7, mats["trim"], (math.pi / 2, 0, 0))


def build_all_covenant(root_dir):
    specs = [
        ("covenant_vanguard", lambda m: build_humanoid_base(m, 1.0, False, False, "bolter")),
        ("covenant_paladin", lambda m: build_humanoid_base(m, 1.05, False, True, "blade")),
        ("covenant_marshal", lambda m: build_humanoid_base(m, 1.24, True, False, "blade")),
        ("covenant_walker", build_dread_walker),
        ("covenant_gunship", build_gunship),
        ("covenant_hq", lambda m: build_building(m, "hq")),
        ("covenant_barracks", lambda m: build_building(m, "barracks")),
        ("covenant_generator", lambda m: build_building(m, "generator")),
        ("covenant_turret", lambda m: build_building(m, "turret")),
    ]
    for name, fn in specs:
        reset_scene()
        mats = create_faction_materials(COVENANT_PALETTE)
        fn(mats)
        blend_path = os.path.join(root_dir, "blender", "src", f"{name}.blend")
        glb_path = os.path.join(root_dir, "public", "models", "factions", "covenant", f"{name}.glb")
        save_blend_and_export_glb(blend_path, glb_path)
        print(f"[covenant] built {name}.glb")


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_all_covenant(project_root)
