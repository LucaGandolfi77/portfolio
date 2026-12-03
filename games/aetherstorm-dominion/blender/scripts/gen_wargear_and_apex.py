import os
import sys
import math
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from rig_humanoid import (
    reset_scene,
    get_or_create_material,
    create_faction_materials,
    add_part_box,
    add_part_cyl,
    add_part_cone,
)
from anim_library import save_blend_and_export_glb


def build_wargear_and_props(root_dir):
    palette = {
        "primary": (0.2, 0.35, 0.7, 1.0),
        "secondary": (0.85, 0.85, 0.9, 1.0),
        "trim": (0.9, 0.68, 0.2, 1.0),
        "emissive": (0.25, 0.85, 1.0, 1.0),
    }

    wargear_specs = {
        "wargear_helm": lambda m: add_part_box("HaloCrest", (0, 0, 0.14), (0.34, 0.08, 0.22), m["trim"]),
        "wargear_pauldrons": lambda m: add_part_box("RelicPauldron", (0, 0, 0.06), (0.48, 0.24, 0.14), m["trim"]),
        "wargear_banner": lambda m: (
            add_part_cyl("BannerPole", (0, 0.08, 0.45), 0.025, 0.95, m["trim"]),
            add_part_box("BannerCloth", (0, 0.1, 0.72), (0.42, 0.04, 0.45), m["emissive"]),
        ),
        "wargear_relic_blade": lambda m: add_part_box("SunBlade", (0, -0.25, 0.08), (0.06, 0.78, 0.10), m["emissive"]),
        "wargear_heavy_cannon": lambda m: add_part_box("WristPlasma", (0, -0.18, 0.08), (0.14, 0.42, 0.14), m["trim"]),
        "wargear_jump_pack": lambda m: (
            add_part_cone("JetL", (-0.18, 0.1, 0.05), 0.09, 0.14, 0.34, m["trim"]),
            add_part_cone("JetR", (0.18, 0.1, 0.05), 0.09, 0.14, 0.34, m["trim"]),
        ),
        "wargear_aegis_shield": lambda m: add_part_box("AegisBuckler", (0, -0.08, 0.08), (0.08, 0.38, 0.56), m["emissive"]),
        "wargear_servo_skull": lambda m: (
            add_part_box("ServoDrone", (0.35, 0.1, 0.42), (0.16, 0.16, 0.16), m["secondary"]),
            add_part_box("ServoEye", (0.35, 0.01, 0.42), (0.08, 0.04, 0.06), m["emissive"]),
        ),
    }

    for name, fn in wargear_specs.items():
        reset_scene()
        m = create_faction_materials(palette)
        fn(m)
        save_blend_and_export_glb(
            os.path.join(root_dir, "blender", "src", f"{name}.blend"),
            os.path.join(root_dir, "public", "models", "core", f"{name}.glb"),
        )

    # Extra Environment Props: Wreckage & Rock Spire
    reset_scene()
    steel = get_or_create_material("MAT_DarkSteel", (0.18, 0.18, 0.2, 1.0), metallic=0.8, roughness=0.45)
    ember = get_or_create_material("MAT_Emissive", (1.0, 0.35, 0.05, 1.0), emission_rgba=(1.0, 0.35, 0.05, 1.0), emission_strength=2.2)
    add_part_box("WreckHull", (0, 0, 0.28), (1.3, 0.9, 0.45), steel, (0.15, 0.2, 0.4))
    add_part_box("WreckEmber", (0.1, 0, 0.48), (0.4, 0.4, 0.15), ember)
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "src", "env_wreckage.blend"),
        os.path.join(root_dir, "public", "models", "core", "env_wreckage.glb"),
    )

    reset_scene()
    stone = get_or_create_material("MAT_EnvStone", (0.28, 0.30, 0.35, 1.0), roughness=0.85)
    add_part_cone("RockSpireA", (0, 0, 1.1), 0.85, 0.15, 2.2, stone, verts=6)
    add_part_cone("RockSpireB", (0.55, 0.3, 0.7), 0.55, 0.1, 1.4, stone, (0.15, -0.2, 0), verts=6)
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "src", "env_rock_spire.blend"),
        os.path.join(root_dir, "public", "models", "core", "env_rock_spire.glb"),
    )

    # Tier-3 Apex Super-Units
    apex_specs = [
        ("covenant", "covenant_titan", (0.14, 0.26, 0.58, 1.0), (0.88, 0.66, 0.2, 1.0), (0.22, 0.78, 1.0, 1.0)),
        ("void_choir", "void_daemon_prince", (0.48, 0.06, 0.14, 1.0), (0.72, 0.56, 0.28, 1.0), (0.95, 0.18, 0.85, 1.0)),
        ("scrap_horde", "scrap_gargant", (0.64, 0.28, 0.10, 1.0), (0.88, 0.72, 0.14, 1.0), (1.0, 0.42, 0.08, 1.0)),
        ("seraphim", "seraph_saint", (0.88, 0.88, 0.92, 1.0), (0.90, 0.72, 0.24, 1.0), (1.0, 0.82, 0.28, 1.0)),
        ("corsairs", "corsair_phantom", (0.06, 0.42, 0.46, 1.0), (0.78, 0.62, 0.24, 1.0), (0.18, 0.95, 0.88, 1.0)),
    ]
    for fac, name, c_pri, c_trim, c_emi in apex_specs:
        reset_scene()
        m = create_faction_materials({"primary": c_pri, "secondary": (0.2, 0.22, 0.26, 1.0), "trim": c_trim, "emissive": c_emi})
        add_part_box("ApexBody", (0, 0, 2.1), (1.6, 1.3, 1.6), m["primary"])
        add_part_box("ApexShoulders", (0, 0, 2.7), (2.5, 1.1, 0.7), m["trim"])
        add_part_box("ApexCore", (0, -0.68, 2.2), (0.6, 0.12, 0.6), m["emissive"])
        add_part_box("ApexArmL", (-1.4, -0.5, 1.9), (0.45, 1.4, 0.45), m["secondary"])
        add_part_box("ApexArmR", (1.4, -0.5, 1.9), (0.45, 1.4, 0.45), m["emissive"])
        add_part_box("ApexLegL", (-0.65, 0, 0.75), (0.5, 0.55, 1.5), m["primary"])
        add_part_box("ApexLegR", (0.65, 0, 0.75), (0.5, 0.55, 1.5), m["primary"])
        save_blend_and_export_glb(
            os.path.join(root_dir, "blender", "src", f"{name}.blend"),
            os.path.join(root_dir, "public", "models", "factions", fac, f"{name}.glb"),
        )
    print("[extra] built wargear, props, and 5 Tier-3 Apex titans")
