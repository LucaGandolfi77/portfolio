"""Export articulated low-poly 3D .glb models (player, 6 shades-wearing bouncers, props, pickups) for Three.js TPS mode."""
import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_capsule
)
from render_player import build_player
from render_enemies import build_bouncer
from render_props_and_icons import (
    build_bollard, build_crate, build_barrel, build_table, build_planter, build_velvet, build_van
)

MODELS_DIR = os.path.join(SCRIPT_DIR, "..", "models")


def export_glb(out_path):
    """Export current scene to a compact binary .glb with Y-up conversion for Three.js."""
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=False,
        export_animations=False,
    )
    kb = os.path.getsize(out_path) / 1024.0
    print(f"[GLB OK] {os.path.basename(out_path)} ({kb:.1f} KB)")


def build_pickup_medkit():
    white = make_mat("MedWhite", (0.96, 0.98, 1.0), roughness=0.25)
    red = make_mat("MedRed", (0.98, 0.14, 0.18), roughness=0.22, emission=(1.0, 0.16, 0.20), emission_strength=1.4)
    metal = make_mat("MedHandle", (0.35, 0.38, 0.45), roughness=0.3, metallic=0.8)
    r = make_empty("PickupRoot", (0, 0, 0.32))
    add_box("Box", (0.78, 0.60, 0.42), (0, 0, 0), mat=white, parent=r, bevel=0.06)
    add_box("CrossA", (0.44, 0.16, 0.08), (0, 0, 0.22), mat=red, parent=r, bevel=0.02)
    add_box("CrossB", (0.16, 0.44, 0.08), (0, 0, 0.22), mat=red, parent=r, bevel=0.02)
    add_box("Handle", (0.28, 0.08, 0.09), (0, 0.32, 0.06), mat=metal, parent=r, bevel=0.02)


def build_pickup_overdrive():
    dark = make_mat("OdDark", (0.14, 0.12, 0.16), roughness=0.35, metallic=0.5)
    amber = make_mat("OdAmber", (1.0, 0.62, 0.08), roughness=0.18, metallic=0.3, emission=(1.0, 0.55, 0.05), emission_strength=1.8)
    r = make_empty("PickupRoot", (0, 0, 0.32))
    add_box("AmmoBox", (0.76, 0.56, 0.44), (0, 0, 0), mat=dark, parent=r, bevel=0.06)
    add_box("Bolt1", (0.14, 0.30, 0.08), (-0.05, 0.07, 0.23), (0, 0, math.radians(-26)), mat=amber, parent=r, bevel=0.015)
    add_box("Bolt2", (0.14, 0.30, 0.08), (0.05, -0.07, 0.23), (0, 0, math.radians(-26)), mat=amber, parent=r, bevel=0.015)
    add_box("Rim", (0.80, 0.60, 0.09), (0, 0, 0.14), mat=amber, parent=r, bevel=0.02)


def build_pickup_piercing():
    steel = make_mat("ApSteel", (0.20, 0.25, 0.34), roughness=0.22, metallic=0.92)
    cyan = make_mat("ApCyan", (0.10, 0.88, 1.0), roughness=0.15, emission=(0.12, 0.88, 1.0), emission_strength=2.0)
    r = make_empty("PickupRoot", (0, 0, 0.34))
    for idx, ox in enumerate((-0.20, 0.0, 0.20)):
        add_cylinder(f"Shell_{idx}", 0.085, 0.085, 0.38, (ox, 0.07, 0.0), (math.pi / 2, 0, 0), mat=steel, parent=r, segs=12)
        add_cylinder(f"Tip_{idx}", 0.085, 0.015, 0.26, (ox, -0.24, 0.0), (math.pi / 2, 0, 0), mat=cyan, parent=r, segs=12)
    add_box("Clip", (0.64, 0.16, 0.11), (0, 0.18, 0), mat=cyan, parent=r, bevel=0.03)


def build_pickup_speed():
    lime = make_mat("SpLime", (0.22, 0.98, 0.42), roughness=0.20, emission=(0.18, 0.95, 0.38), emission_strength=1.8)
    white = make_mat("SpWhite", (0.95, 0.98, 1.0), roughness=0.28)
    dark = make_mat("SpDark", (0.10, 0.16, 0.14), roughness=0.35)
    r = make_empty("PickupRoot", (0, 0, 0.34))
    add_cylinder("Can", 0.26, 0.26, 0.56, (0, 0, 0), (0, math.radians(20), 0), mat=dark, parent=r, segs=14)
    add_cylinder("Core", 0.28, 0.28, 0.28, (0, 0, 0), (0, math.radians(20), 0), mat=lime, parent=r, segs=14)
    for side in (-1, 1):
        add_box(f"Wing_{side}", (0.30, 0.08, 0.18), (side * 0.28, 0.0, 0.08), (0, side * math.radians(-22), side * math.radians(18)), mat=white, parent=r, bevel=0.02)


def main():
    os.makedirs(MODELS_DIR, exist_ok=True)

    # Optional filter: blender -b -P export_glb_models.py -- bouncer_titan bouncer_boss
    only = set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set()

    # 1. Protagonist with ALL 3 upgradeable weapons (Bat, Katana, AK-47) inside GunMount!
    if not only or "player" in only:
        clear_scene()
        parts = build_player(weapon="all")
        parts["torso"].rotation_euler = (math.radians(4), 0, 0)
        export_glb(os.path.join(MODELS_DIR, "player.glb"))

    # 2. All 9 Lucone bouncer outfits + the Lucone Colossus doorman boss
    for variant in ("classic", "enforcer", "master", "vip", "tracksuit", "chef", "biker", "samurai", "titan", "boss"):
        if only and f"bouncer_{variant}" not in only:
            continue
        clear_scene()
        parts = build_bouncer(variant)
        parts["torso"].rotation_euler = (math.radians(6), 0, 0)
        parts["head"].rotation_euler = (math.radians(-6), 0, 0)
        export_glb(os.path.join(MODELS_DIR, f"bouncer_{variant}.glb"))

    if only:
        print("[SELECTED GLB EXPORTS COMPLETE]")
        return

    # 3. 3D Urban Courtyard Props (including new breakable Barrel, Cocktail Table & Terrace Planter!)
    for fname, fn in [
        ("prop_bollard.glb", build_bollard),
        ("prop_crate.glb", build_crate),
        ("prop_barrel.glb", build_barrel),
        ("prop_table.glb", build_table),
        ("prop_planter.glb", build_planter),
        ("prop_velvet.glb", lambda: build_velvet(False)),
        ("prop_van.glb", lambda: build_van(False)),
    ]:
        clear_scene()
        fn()
        export_glb(os.path.join(MODELS_DIR, fname))

    # 4. 3D Glowing Pickups
    for fname, fn in [
        ("pickup_medkit.glb", build_pickup_medkit),
        ("pickup_overdrive.glb", build_pickup_overdrive),
        ("pickup_piercing.glb", build_pickup_piercing),
        ("pickup_speed.glb", build_pickup_speed),
    ]:
        clear_scene()
        fn()
        export_glb(os.path.join(MODELS_DIR, fname))

    print("[ALL GLB EXPORTS COMPLETE]")


if __name__ == "__main__":
    main()
