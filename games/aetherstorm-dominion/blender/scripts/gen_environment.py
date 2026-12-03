import os
import sys
import math
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from rig_humanoid import reset_scene, get_or_create_material, add_part_box, add_part_cyl, add_part_cone
from anim_library import save_blend_and_export_glb


def build_environment(root_dir):
    def mats():
        return {
            "stone": get_or_create_material("MAT_EnvStone", (0.26, 0.29, 0.34, 1.0), metallic=0.1, roughness=0.82),
            "steel": get_or_create_material("MAT_DarkSteel", (0.16, 0.18, 0.22, 1.0), metallic=0.72, roughness=0.4),
            "gold": get_or_create_material("MAT_Trim", (0.85, 0.64, 0.18, 1.0), metallic=0.85, roughness=0.3),
            "aether": get_or_create_material(
                "MAT_Emissive",
                (0.22, 0.78, 1.0, 1.0),
                metallic=0.1,
                roughness=0.2,
                emission_rgba=(0.22, 0.78, 1.0, 1.0),
                emission_strength=3.0,
            ),
        }

    # 1. Strategic Point Beacon
    reset_scene()
    m = mats()
    add_part_cyl("BeaconBase", (0, 0, 0.14), 1.05, 0.28, m["steel"], verts=12)
    add_part_cyl("BeaconPillar", (0, 0, 1.1), 0.22, 1.8, m["gold"], verts=8)
    add_part_box("BeaconCrystal", (0, 0, 2.35), (0.38, 0.38, 0.62), m["aether"], (0.3, 0.3, 0.78))
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "src", "env_strategic_point.blend"),
        os.path.join(root_dir, "public", "models", "core", "env_strategic_point.glb"),
    )

    # 2. Relic Shrine
    reset_scene()
    m = mats()
    add_part_cyl("RelicPad", (0, 0, 0.2), 1.45, 0.4, m["stone"], verts=8)
    add_part_cone("RelicObelisk", (0, 0, 1.65), 0.56, 0.18, 2.5, m["steel"], verts=6)
    add_part_box("RelicCore", (0, 0, 3.1), (0.52, 0.52, 0.52), m["aether"], (0.6, 0.5, 0.3))
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "src", "env_relic_shrine.blend"),
        os.path.join(root_dir, "public", "models", "core", "env_relic_shrine.glb"),
    )

    # 3. Heavy Cover Ruin Wall
    reset_scene()
    m = mats()
    add_part_box("RuinWallA", (-0.6, 0, 0.55), (1.35, 0.35, 1.1), m["stone"], (0, 0, 0.14))
    add_part_box("RuinWallB", (0.65, 0.1, 0.4), (1.1, 0.35, 0.8), m["stone"], (0, 0, -0.22))
    add_part_box("RuinPillar", (-1.1, 0, 0.9), (0.42, 0.42, 1.8), m["steel"])
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "src", "env_cover_ruin.blend"),
        os.path.join(root_dir, "public", "models", "core", "env_cover_ruin.glb"),
    )

    # 4. Light Cover Crater Ring
    reset_scene()
    m = mats()
    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        add_part_box(
            f"CraterLip_{i}",
            (math.cos(ang) * 1.45, math.sin(ang) * 1.45, 0.18),
            (0.85, 0.42, 0.34),
            m["stone"],
            (0.15, 0, ang + math.pi / 2),
        )
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "src", "env_cover_crater.blend"),
        os.path.join(root_dir, "public", "models", "core", "env_cover_crater.glb"),
    )
    print("[env] built all environment cover & capture props")


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_environment(project_root)
