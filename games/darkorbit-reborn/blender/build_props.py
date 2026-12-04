"""Build animated ore asteroids, bonus boxes, and cargo canisters."""
import math
import os
import random
import bmesh
from common import (
    TAU, add_box, add_ring, add_sphere,
    export_glb, key_loc, key_rot,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)

ORE_SPECS = [
    ("prometium", "#ef4444"),
    ("endurium",  "#38bdf8"),
    ("terbium",   "#facc15"),
    ("palladium", "#c084fc"),
    ("seprom",    "#f472b6"),
]


def build_asteroid(ore_id, glow_hex, out_dir):
    reset_scene()
    rng = random.Random(hash(ore_id) & 0xFFFF)
    root = make_empty(f"Asteroid_{ore_id}")
    rock_mat = mat_hull("#475569", "RockMat", metallic=0.2, roughness=0.85)
    vein_mat = mat_glow(glow_hex, f"OreGlow_{ore_id}", strength=3.4)

    bm_rock = bmesh.new()
    bmesh.ops.create_icosphere(bm_rock, subdivisions=2, radius=1.0)
    for v in bm_rock.verts:
        jitter = 0.78 + rng.random() * 0.42
        v.co *= jitter
    rock = make_mesh_obj("RockBody", bm_rock, rock_mat, parent=root)

    bm_veins = bmesh.new()
    for _ in range(5):
        p = (rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(-0.5, 0.5))
        add_box(bm_veins, p, (0.34, 0.22, 0.22), bevel=0.02,
                rot_euler=(rng.random() * 3, rng.random() * 3, rng.random() * 3))
    veins = make_mesh_obj("OreVeins", bm_veins, vein_mat, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(rock, f, (a * 0.25, a * 0.5, a))
        key_rot(veins, f, (a * 0.25, a * 0.5, a))
    push_nla_action([rock, veins], "Idle")
    export_glb(os.path.join(out_dir, f"asteroid_{ore_id}.glb"))


def build_box(name, body_hex, glow_hex, out_dir):
    reset_scene()
    root = make_empty(name)
    body_mat = mat_hull(body_hex, f"BoxBody_{name}", metallic=0.7, roughness=0.3)
    glow_mat = mat_glow(glow_hex, f"BoxGlow_{name}", strength=3.8)

    bm_b = bmesh.new()
    add_box(bm_b, (0, 0, 0), (0.85, 0.85, 0.65), bevel=0.06)
    box_obj = make_mesh_obj("Crate", bm_b, body_mat, parent=root)

    bm_g = bmesh.new()
    add_ring(bm_g, (0, 0, 0), radius=0.68, thick=0.06, segments=12, sides=4)
    halo = make_mesh_obj("CrateHalo", bm_g, glow_mat, parent=root)

    for f, a, dz in [(1, 0.0, 0.0), (24, math.pi, 0.16), (48, TAU, 0.0)]:
        key_rot(box_obj, f, (0, 0, a))
        key_rot(halo, f, (0.3, 0.0, -a))
        key_loc(root, f, (0, 0, dz))
    push_nla_action([root, box_obj, halo], "Idle")
    export_glb(os.path.join(out_dir, f"{name}.glb"))


def build_all_props(base_dir):
    out_dir = os.path.join(base_dir, "props")
    for ore_id, hex_c in ORE_SPECS:
        build_asteroid(ore_id, hex_c, out_dir)
    build_box("bonus_box", "#1e293b", "#38bdf8", out_dir)
    build_box("cargo_box", "#422006", "#fbbf24", out_dir)
    print(f"[blender] Built {len(ORE_SPECS) + 2} prop models -> {out_dir}")
