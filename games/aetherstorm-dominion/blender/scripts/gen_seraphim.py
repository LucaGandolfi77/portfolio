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

SERAPHIM_PALETTE = {
    "primary": (0.88, 0.88, 0.92, 1.0),
    "secondary": (0.68, 0.08, 0.20, 1.0),
    "trim": (0.90, 0.72, 0.24, 1.0),
    "emissive": (1.0, 0.82, 0.28, 1.0),
}


def build_seraph_humanoid(mats, scale=1.0, winged=False, is_hero=False, flamer=False):
    arm = create_humanoid_armature("Rig_Humanoid_v1", scale=scale)
    s = scale
    parts = [
        (add_part_box("SeraphPelvis", (0, 0, 0.92 * s), (0.28 * s, 0.18 * s, 0.16 * s), mats["secondary"]), "Pelvis"),
        (add_part_box("SeraphChest", (0, 0, 1.32 * s), (0.32 * s, 0.22 * s, 0.34 * s), mats["primary"]), "Chest"),
        (add_part_box("SeraphHelm", (0, 0, 1.62 * s), (0.19 * s, 0.21 * s, 0.22 * s), mats["primary"]), "Head"),
        (add_part_box("SeraphVisor", (0, -0.11 * s, 1.63 * s), (0.14 * s, 0.03 * s, 0.04 * s), mats["emissive"]), "Head"),
    ]
    if winged or is_hero:
        for sx in (-1, 1):
            parts.append((add_part_box(f"WingMain_{sx}", (sx * 0.44 * s, 0.22 * s, 1.48 * s), (0.68 * s, 0.04 * s, 0.34 * s), mats["trim"], (0, sx * -0.25, 0)), "Chest"))
            parts.append((add_part_box(f"WingTip_{sx}", (sx * 0.76 * s, 0.24 * s, 1.56 * s), (0.36 * s, 0.03 * s, 0.18 * s), mats["emissive"], (0, sx * -0.35, 0)), "Chest"))
    if is_hero:
        parts.append((add_part_cyl("SaintHalo", (0, 0.1 * s, 1.85 * s), 0.26 * s, 0.04 * s, mats["emissive"], (math.pi / 2, 0, 0)), "Head"))

    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_box(f"SPaul_{side}", (sx * 0.25 * s, 0, 1.43 * s), (0.15 * s, 0.18 * s, 0.15 * s), mats["trim"]), f"Shoulder_{side}"))
        parts.append((add_part_cyl(f"SArm_{side}", (sx * 0.27 * s, 0, 1.24 * s), 0.06 * s, 0.24 * s, mats["primary"]), f"UpperArm_{side}"))
        parts.append((add_part_box(f"SFore_{side}", (sx * 0.30 * s, -0.08 * s, 1.02 * s), (0.10 * s, 0.12 * s, 0.24 * s), mats["secondary"]), f"Forearm_{side}"))
        parts.append((add_part_cyl(f"SThigh_{side}", (sx * 0.12 * s, 0, 0.68 * s), 0.07 * s, 0.34 * s, mats["primary"]), f"Thigh_{side}"))
        parts.append((add_part_box(f"SGreave_{side}", (sx * 0.13 * s, 0, 0.3 * s), (0.12 * s, 0.14 * s, 0.36 * s), mats["primary"]), f"Shin_{side}"))

    if flamer:
        parts.append((add_part_box("HolyFlamer", (0.32 * s, -0.36 * s, 0.92 * s), (0.10 * s, 0.48 * s, 0.14 * s), mats["trim"]), "Hand_R"))
        parts.append((add_part_cyl("FlamerNozzle", (0.32 * s, -0.62 * s, 0.92 * s), 0.04 * s, 0.14 * s, mats["emissive"], (math.pi / 2, 0, 0)), "Hand_R"))
    else:
        parts.append((add_part_box("SeraphBlade", (0.32 * s, -0.44 * s, 0.95 * s), (0.04 * s, 0.62 * s, 0.08 * s), mats["emissive"]), "Hand_R"))

    bind_parts_to_armature(arm, parts, "Mesh_SeraphUnit")
    apply_humanoid_animations(arm)
    return arm


def build_penitent_walker(mats):
    arm_data = bpy.data.armatures.new("Rig_Penitent_Data")
    arm = bpy.data.objects.new("Rig_Penitent", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    root = eb.new("Root"); root.head = (0, 0, 0); root.tail = (0, 0.3, 0)
    hull = eb.new("Hull"); hull.head = (0, 0, 1.2); hull.tail = (0, 0, 2.2); hull.parent = root
    legL = eb.new("Leg_L"); legL.head = (-0.5, 0, 1.1); legL.tail = (-0.5, 0, 0.1); legL.parent = root
    legR = eb.new("Leg_R"); legR.head = (0.5, 0, 1.1); legR.tail = (0.5, 0, 0.1); legR.parent = root
    bpy.ops.object.mode_set(mode="OBJECT")

    parts = [
        (add_part_box("PenitentHull", (0, 0, 1.7), (0.95, 0.85, 0.9), mats["primary"]), "Hull"),
        (add_part_box("PenitentHalo", (0, 0.2, 2.35), (1.1, 0.12, 0.5), mats["trim"]), "Hull"),
        (add_part_box("PenitentTorchL", (-0.8, -0.4, 1.65), (0.28, 0.85, 0.28), mats["emissive"]), "Hull"),
        (add_part_box("PenitentTorchR", (0.8, -0.4, 1.65), (0.28, 0.85, 0.28), mats["emissive"]), "Hull"),
        (add_part_box("PenLegL", (-0.48, 0, 0.58), (0.3, 0.36, 1.0), mats["secondary"]), "Leg_L"),
        (add_part_box("PenLegR", (0.48, 0, 0.58), (0.3, 0.36, 1.0), mats["secondary"]), "Leg_R"),
    ]
    bind_parts_to_armature(arm, parts, "Mesh_PenitentWalker")
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    _push_nla_action(arm, "Idle", 24, lambda a: _key(a, 1, {"Hull": (0, 0, 0)}) or _key(a, 24, {"Hull": (0, 0, 0)}))
    _push_nla_action(arm, "Run", 16, lambda a: (
        _key(a, 1, {"Leg_L": (-22, 0, 0), "Leg_R": (22, 0, 0)}),
        _key(a, 8, {"Leg_L": (22, 0, 0), "Leg_R": (-22, 0, 0)}),
        _key(a, 16, {"Leg_L": (-22, 0, 0), "Leg_R": (22, 0, 0)}),
    ))
    bpy.ops.object.mode_set(mode="OBJECT")


def build_seraph_bomber(mats):
    add_part_box("SeraphBody", (0, 0, 0.4), (0.7, 2.1, 0.45), mats["primary"])
    add_part_box("SeraphWingL", (-1.1, 0.1, 0.45), (1.7, 0.65, 0.07), mats["trim"], (0, 0, -0.15))
    add_part_box("SeraphWingR", (1.1, 0.1, 0.45), (1.7, 0.65, 0.07), mats["trim"], (0, 0, 0.15))
    add_part_box("SeraphBeacon", (0, -0.6, 0.58), (0.35, 0.5, 0.25), mats["emissive"])


def build_seraph_building(mats, kind):
    if kind == "hq":
        add_part_box("CathedralBase", (0, 0, 0.4), (3.2, 3.2, 0.8), mats["primary"])
        add_part_cone("CathedralSpire", (0, 0, 2.0), 1.1, 0.15, 2.6, mats["secondary"], verts=6)
        add_part_box("CathedralFlame", (0, 0, 3.5), (0.45, 0.45, 0.55), mats["emissive"], (0.3, 0.3, 0.4))
    elif kind == "barracks":
        add_part_box("ChapelBase", (0, 0, 0.65), (2.3, 2.1, 1.2), mats["primary"])
        add_part_box("ChapelArch", (0, -0.8, 1.0), (1.0, 0.2, 1.2), mats["trim"])
        add_part_box("ChapelGlow", (0, 0, 1.5), (0.6, 0.6, 0.4), mats["emissive"])
    elif kind == "generator":
        add_part_cyl("BrazierBase", (0, 0, 0.45), 0.9, 0.8, mats["primary"], verts=8)
        add_part_cone("BrazierFlame", (0, 0, 1.3), 0.5, 0.08, 1.1, mats["emissive"], verts=8)
    elif kind == "turret":
        add_part_cyl("SanctumPost", (0, 0, 0.5), 0.7, 1.0, mats["primary"], verts=8)
        add_part_box("SanctumGun", (0, -0.35, 1.1), (0.55, 0.95, 0.38), mats["trim"])


def build_all_seraphim(root_dir):
    specs = [
        ("seraph_sister", lambda m: build_seraph_humanoid(m, 0.98, False, False, True)),
        ("seraph_angel", lambda m: build_seraph_humanoid(m, 1.06, True, False, False)),
        ("seraph_canoness", lambda m: build_seraph_humanoid(m, 1.25, True, True, False)),
        ("seraph_walker", build_penitent_walker),
        ("seraph_bomber", build_seraph_bomber),
        ("seraph_hq", lambda m: build_seraph_building(m, "hq")),
        ("seraph_barracks", lambda m: build_seraph_building(m, "barracks")),
        ("seraph_generator", lambda m: build_seraph_building(m, "generator")),
        ("seraph_turret", lambda m: build_seraph_building(m, "turret")),
    ]
    for name, fn in specs:
        reset_scene()
        mats = create_faction_materials(SERAPHIM_PALETTE)
        fn(mats)
        blend_path = os.path.join(root_dir, "blender", "src", f"{name}.blend")
        glb_path = os.path.join(root_dir, "public", "models", "factions", "seraphim", f"{name}.glb")
        save_blend_and_export_glb(blend_path, glb_path)
        print(f"[seraphim] built {name}.glb")
