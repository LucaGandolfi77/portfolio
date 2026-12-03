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

SCRAP_PALETTE = {
    "primary": (0.24, 0.36, 0.14, 1.0),
    "secondary": (0.64, 0.28, 0.10, 1.0),
    "trim": (0.88, 0.72, 0.14, 1.0),
    "emissive": (1.0, 0.42, 0.08, 1.0),
}


def build_scrap_humanoid(mats, scale=1.0, flamer=False, is_boss=False):
    arm = create_humanoid_armature("Rig_Humanoid_v1", scale=scale)
    s = scale
    parts = [
        (add_part_box("ScrapPelvis", (0, 0, 0.88 * s), (0.36 * s, 0.24 * s, 0.18 * s), mats["secondary"]), "Pelvis"),
        (add_part_box("ScrapChest", (0, 0, 1.28 * s), (0.46 * s, 0.30 * s, 0.38 * s), mats["primary"]), "Chest"),
        (add_part_box("ScrapJaw", (0, -0.14 * s, 1.56 * s), (0.24 * s, 0.10 * s, 0.10 * s), mats["trim"]), "Head"),
        (add_part_box("ScrapHead", (0, 0, 1.62 * s), (0.24 * s, 0.24 * s, 0.22 * s), mats["primary"]), "Head"),
        (add_part_box("ScrapEyes", (0, -0.12 * s, 1.66 * s), (0.14 * s, 0.03 * s, 0.04 * s), mats["emissive"]), "Head"),
    ]
    if flamer:
        parts.append((add_part_cyl("FuelTankL", (-0.12 * s, 0.20 * s, 1.34 * s), 0.09 * s, 0.36 * s, mats["trim"]), "Chest"))
        parts.append((add_part_cyl("FuelTankR", (0.12 * s, 0.20 * s, 1.34 * s), 0.09 * s, 0.36 * s, mats["trim"]), "Chest"))
    if is_boss:
        parts.append((add_part_box("BossBanner", (0, 0.22 * s, 1.85 * s), (0.45 * s, 0.05 * s, 0.55 * s), mats["trim"]), "Chest"))

    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts.append((add_part_box(f"ScrapPlate_{side}", (sx * 0.32 * s, 0, 1.44 * s), (0.22 * s, 0.24 * s, 0.20 * s), mats["secondary" if side == "L" else "trim"]), f"Shoulder_{side}"))
        parts.append((add_part_cyl(f"ScrapArm_{side}", (sx * 0.32 * s, 0, 1.22 * s), 0.09 * s, 0.26 * s, mats["primary"]), f"UpperArm_{side}"))
        parts.append((add_part_box(f"ScrapFist_{side}", (sx * 0.34 * s, -0.08 * s, 1.00 * s), (0.15 * s, 0.16 * s, 0.25 * s), mats["steel"]), f"Forearm_{side}"))
        parts.append((add_part_cyl(f"ScrapThigh_{side}", (sx * 0.14 * s, 0, 0.66 * s), 0.095 * s, 0.34 * s, mats["primary"]), f"Thigh_{side}"))
        parts.append((add_part_box(f"ScrapBoot_{side}", (sx * 0.15 * s, -0.04 * s, 0.22 * s), (0.18 * s, 0.22 * s, 0.40 * s), mats["steel"]), f"Shin_{side}"))

    if is_boss:
        parts.append((add_part_box("PowerKlaw", (-0.36 * s, -0.32 * s, 0.96 * s), (0.20 * s, 0.54 * s, 0.24 * s), mats["trim"]), "Hand_L"))
        parts.append((add_part_box("BigShoota", (0.36 * s, -0.36 * s, 0.92 * s), (0.12 * s, 0.52 * s, 0.16 * s), mats["steel"]), "Hand_R"))
    else:
        parts.append((add_part_box("SluggaBody", (0.35 * s, -0.32 * s, 0.92 * s), (0.10 * s, 0.40 * s, 0.14 * s), mats["steel"]), "Hand_R"))

    bind_parts_to_armature(arm, parts, "Mesh_ScrapUnit")
    apply_humanoid_animations(arm)
    return arm


def build_killa_rig(mats):
    arm_data = bpy.data.armatures.new("Rig_Killa_Data")
    arm = bpy.data.objects.new("Rig_Killa", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    root = eb.new("Root"); root.head = (0, 0, 0); root.tail = (0, 0.3, 0)
    hull = eb.new("Hull"); hull.head = (0, 0, 1.1); hull.tail = (0, 0, 2.1); hull.parent = root
    legL = eb.new("Leg_L"); legL.head = (-0.5, 0, 1.0); legL.tail = (-0.5, 0, 0.1); legL.parent = root
    legR = eb.new("Leg_R"); legR.head = (0.5, 0, 1.0); legR.tail = (0.5, 0, 0.1); legR.parent = root
    bpy.ops.object.mode_set(mode="OBJECT")

    parts = [
        (add_part_cyl("BoilerBody", (0, 0, 1.65), 0.72, 1.05, mats["secondary"], verts=10), "Hull"),
        (add_part_box("BoilerFace", (0, -0.68, 1.7), (0.65, 0.12, 0.42), mats["trim"]), "Hull"),
        (add_part_box("BoilerSlit", (0, -0.75, 1.75), (0.42, 0.04, 0.08), mats["emissive"]), "Hull"),
        (add_part_cyl("SmokeStackL", (-0.35, 0.35, 2.35), 0.1, 0.65, mats["steel"]), "Hull"),
        (add_part_cyl("SmokeStackR", (0.35, 0.35, 2.35), 0.1, 0.65, mats["steel"]), "Hull"),
        (add_part_box("KillaSawL", (-0.92, -0.35, 1.55), (0.28, 0.85, 0.28), mats["trim"]), "Hull"),
        (add_part_box("KillaKannonR", (0.92, -0.4, 1.55), (0.28, 0.9, 0.28), mats["steel"]), "Hull"),
        (add_part_box("KillaLegL", (-0.52, 0, 0.55), (0.38, 0.46, 0.95), mats["primary"]), "Leg_L"),
        (add_part_box("KillaLegR", (0.52, 0, 0.55), (0.38, 0.46, 0.95), mats["primary"]), "Leg_R"),
    ]
    bind_parts_to_armature(arm, parts, "Mesh_KillaRig")
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    _push_nla_action(arm, "Idle", 24, lambda a: _key(a, 1, {"Hull": (0, 0, 0)}) or _key(a, 24, {"Hull": (0, 0, 0)}))
    _push_nla_action(arm, "Run", 16, lambda a: (
        _key(a, 1, {"Leg_L": (-24, 0, 0), "Leg_R": (24, 0, 0), "Hull": (5, 0, 6)}),
        _key(a, 8, {"Leg_L": (24, 0, 0), "Leg_R": (-24, 0, 0), "Hull": (5, 0, -6)}),
        _key(a, 16, {"Leg_L": (-24, 0, 0), "Leg_R": (24, 0, 0), "Hull": (5, 0, 6)}),
    ))
    bpy.ops.object.mode_set(mode="OBJECT")


def build_skiff(mats):
    add_part_box("SkiffHull", (0, 0, 0.4), (0.85, 2.0, 0.45), mats["secondary"])
    add_part_box("SkiffWing", (0, 0.1, 0.48), (2.5, 0.75, 0.1), mats["trim"])
    add_part_cyl("JetL", (-0.55, 0.95, 0.45), 0.18, 0.55, mats["emissive"], (math.pi / 2, 0, 0))
    add_part_cyl("JetR", (0.55, 0.95, 0.45), 0.18, 0.55, mats["emissive"], (math.pi / 2, 0, 0))


def build_scrap_building(mats, kind):
    if kind == "hq":
        add_part_box("ScrapFort", (0, 0, 0.5), (3.3, 3.1, 1.0), mats["steel"])
        add_part_box("ScrapTower", (0.2, 0.1, 1.5), (1.8, 1.8, 1.3), mats["secondary"])
        add_part_box("ScrapTotem", (0, -0.9, 2.3), (1.4, 0.2, 0.7), mats["trim"])
        add_part_cyl("ScrapChimney", (-0.8, 0.8, 2.1), 0.25, 1.4, mats["emissive"])
    elif kind == "barracks":
        add_part_box("HutBase", (0, 0, 0.65), (2.4, 2.2, 1.2), mats["secondary"])
        add_part_box("HutRoof", (0, 0, 1.4), (2.6, 2.4, 0.24), mats["trim"], (0.08, 0, 0))
    elif kind == "generator":
        add_part_cyl("Boiler", (0, 0, 0.8), 0.85, 1.4, mats["secondary"], verts=10)
        add_part_cyl("FlamePipe", (0, 0, 1.65), 0.28, 0.6, mats["emissive"], verts=8)
    elif kind == "turret":
        add_part_box("ScrapPost", (0, 0, 0.5), (1.2, 1.2, 1.0), mats["steel"])
        add_part_box("ScrapGun", (0, -0.3, 1.1), (0.65, 1.0, 0.42), mats["trim"])


def build_all_scrap_horde(root_dir):
    specs = [
        ("scrap_boy", lambda m: build_scrap_humanoid(m, 1.0, False, False)),
        ("scrap_burner", lambda m: build_scrap_humanoid(m, 1.04, True, False)),
        ("scrap_warboss", lambda m: build_scrap_humanoid(m, 1.32, False, True)),
        ("scrap_killa_rig", build_killa_rig),
        ("scrap_skiff", build_skiff),
        ("scrap_hq", lambda m: build_scrap_building(m, "hq")),
        ("scrap_barracks", lambda m: build_scrap_building(m, "barracks")),
        ("scrap_generator", lambda m: build_scrap_building(m, "generator")),
        ("scrap_turret", lambda m: build_scrap_building(m, "turret")),
    ]
    for name, fn in specs:
        reset_scene()
        mats = create_faction_materials(SCRAP_PALETTE)
        fn(mats)
        blend_path = os.path.join(root_dir, "blender", "src", f"{name}.blend")
        glb_path = os.path.join(root_dir, "public", "models", "factions", "scrap_horde", f"{name}.glb")
        save_blend_and_export_glb(blend_path, glb_path)
        print(f"[scrap_horde] built {name}.glb")


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_all_scrap_horde(project_root)
