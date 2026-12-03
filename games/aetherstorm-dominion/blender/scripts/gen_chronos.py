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

CHRONOS_PALETTE = {
    "primary": (0.10, 0.12, 0.15, 1.0),
    "secondary": (0.28, 0.32, 0.36, 1.0),
    "trim": (0.76, 0.65, 0.32, 1.0),
    "emissive": (0.12, 0.96, 0.56, 1.0),
}


def build_chronos_humanoid(mats, scale=1.0, wraith=False, is_hero=False):
    arm = create_humanoid_armature("Rig_Humanoid_v1", scale=scale)
    s = scale
    parts = [
        (add_part_box("ChrPelvis", (0, 0, 0.92 * s), (0.24 * s, 0.16 * s, 0.14 * s), mats["secondary"]), "Pelvis"),
        (add_part_cone("ChrChest", (0, 0, 1.32 * s), 0.14 * s, 0.24 * s, 0.38 * s, mats["primary"], verts=6), "Chest"),
        (add_part_box("ChrCore", (0, -0.14 * s, 1.34 * s), (0.10 * s, 0.04 * s, 0.16 * s), mats["emissive"]), "Chest"),
        (add_part_box("ChrHead", (0, 0, 1.64 * s), (0.17 * s, 0.19 * s, 0.22 * s), mats["secondary"]), "Head"),
        (add_part_box("ChrEyes", (0, -0.10 * s, 1.65 * s), (0.13 * s, 0.03 * s, 0.04 * s), mats["emissive"]), "Head"),
    ]
    if is_hero:
        parts.append((add_part_box("CrownArc", (0, 0, 1.82 * s), (0.34 * s, 0.05 * s, 0.14 * s), mats["trim"]), "Head"))
        parts.append((add_part_box("SovereignCloak", (0, 0.18 * s, 1.05 * s), (0.36 * s, 0.03 * s, 0.75 * s), mats["trim"]), "Chest"))

    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_box(f"ChrPauldron_{side}", (sx * 0.26 * s, 0, 1.44 * s), (0.16 * s, 0.18 * s, 0.10 * s), mats["trim" if is_hero else "primary"]), f"Shoulder_{side}"))
        parts.append((add_part_cyl(f"ChrArm_{side}", (sx * 0.28 * s, 0, 1.24 * s), 0.05 * s, 0.24 * s, mats["steel"]), f"UpperArm_{side}"))
        parts.append((add_part_box(f"ChrForearm_{side}", (sx * 0.31 * s, -0.08 * s, 1.02 * s), (0.09 * s, 0.11 * s, 0.24 * s), mats["secondary"]), f"Forearm_{side}"))
        if not wraith:
            parts.append((add_part_cyl(f"ChrThigh_{side}", (sx * 0.12 * s, 0, 0.68 * s), 0.06 * s, 0.34 * s, mats["steel"]), f"Thigh_{side}"))
            parts.append((add_part_box(f"ChrShin_{side}", (sx * 0.13 * s, 0, 0.3 * s), (0.10 * s, 0.12 * s, 0.36 * s), mats["primary"]), f"Shin_{side}"))

    if wraith:
        parts.append((add_part_cone("WraithTail", (0, 0.12 * s, 0.56 * s), 0.22 * s, 0.04 * s, 0.72 * s, mats["primary"], (0.3, 0, 0)), "Pelvis"))
        parts.append((add_part_box("PhaseBladeR", (0.32 * s, -0.34 * s, 0.94 * s), (0.04 * s, 0.58 * s, 0.08 * s), mats["emissive"]), "Hand_R"))
    else:
        parts.append((add_part_box("GaussRifle", (0.32 * s, -0.36 * s, 0.92 * s), (0.07 * s, 0.52 * s, 0.12 * s), mats["primary"]), "Hand_R"))
        parts.append((add_part_cyl("GaussRod", (0.32 * s, -0.42 * s, 0.94 * s), 0.025 * s, 0.42 * s, mats["emissive"], (math.pi / 2, 0, 0)), "Hand_R"))

    bind_parts_to_armature(arm, parts, "Mesh_ChronosUnit")
    apply_humanoid_animations(arm)
    return arm


def build_monolith(mats):
    add_part_cone("MonolithBody", (0, 0, 1.65), 1.45, 0.75, 2.7, mats["primary"], verts=4)
    add_part_box("MonolithGate", (0, -0.95, 1.05), (0.72, 0.12, 1.15), mats["emissive"])
    add_part_box("MonolithCrystal", (0, 0, 3.35), (0.45, 0.45, 0.68), mats["emissive"], (0.4, 0.4, 0.78))
    add_part_box("MonolithTrim", (0, 0, 2.95), (1.2, 1.2, 0.16), mats["trim"])


def build_skimmer(mats):
    add_part_cone("SkimmerHull", (0, -0.1, 0.45), 0.65, 0.12, 2.3, mats["primary"], (math.pi / 2, 0, 0), verts=4)
    add_part_box("SkimmerCrescent", (0, 0.1, 0.5), (2.4, 0.45, 0.08), mats["trim"])
    add_part_box("SkimmerCore", (0, -0.1, 0.62), (0.34, 0.6, 0.18), mats["emissive"])


def build_chronos_building(mats, kind):
    if kind == "hq":
        add_part_cyl("ChrPad", (0, 0, 0.25), 1.8, 0.5, mats["secondary"], verts=4)
        add_part_cone("ChrPyramid", (0, 0, 1.65), 1.35, 0.2, 2.4, mats["primary"], verts=4)
        add_part_box("ChrApex", (0, 0, 3.1), (0.42, 0.42, 0.42), mats["emissive"], (0.5, 0.5, 0))
    elif kind == "barracks":
        add_part_box("GateBase", (0, 0, 0.25), (2.4, 2.0, 0.5), mats["secondary"])
        add_part_box("GatePillarL", (-0.85, 0, 1.2), (0.45, 0.55, 1.8), mats["primary"])
        add_part_box("GatePillarR", (0.85, 0, 1.2), (0.45, 0.55, 1.8), mats["primary"])
        add_part_box("GatePortal", (0, 0, 1.2), (1.1, 0.12, 1.5), mats["emissive"])
    elif kind == "generator":
        add_part_cyl("GenPlinth", (0, 0, 0.25), 0.95, 0.5, mats["primary"], verts=4)
        add_part_box("GenCrystal", (0, 0, 1.25), (0.55, 0.55, 1.2), mats["emissive"], (0, 0, 0.78))
    elif kind == "turret":
        add_part_cone("ChrTurret", (0, 0, 0.7), 0.75, 0.25, 1.3, mats["primary"], verts=4)
        add_part_box("ChrTurretOrb", (0, 0, 1.55), (0.36, 0.36, 0.36), mats["emissive"])


def build_all_chronos(root_dir):
    specs = [
        ("chronos_warrior", lambda m: build_chronos_humanoid(m, 1.0, False, False)),
        ("chronos_wraith", lambda m: build_chronos_humanoid(m, 1.08, True, False)),
        ("chronos_sovereign", lambda m: build_chronos_humanoid(m, 1.26, False, True)),
        ("chronos_monolith", build_monolith),
        ("chronos_skimmer", build_skimmer),
        ("chronos_hq", lambda m: build_chronos_building(m, "hq")),
        ("chronos_barracks", lambda m: build_chronos_building(m, "barracks")),
        ("chronos_generator", lambda m: build_chronos_building(m, "generator")),
        ("chronos_turret", lambda m: build_chronos_building(m, "turret")),
    ]
    for name, fn in specs:
        reset_scene()
        mats = create_faction_materials(CHRONOS_PALETTE)
        fn(mats)
        blend_path = os.path.join(root_dir, "blender", "src", f"{name}.blend")
        glb_path = os.path.join(root_dir, "public", "models", "factions", "chronos", f"{name}.glb")
        save_blend_and_export_glb(blend_path, glb_path)
        print(f"[chronos] built {name}.glb")


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_all_chronos(project_root)
