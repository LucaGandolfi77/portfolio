"""Build 4 new iconic DarkOrbit enemy GLB models:
- uber_boss.glb (crowned crimson/gold Über elite alien)
- blacklight_invoke.glb (fractal obsidian/white/cyan Blacklight alien)
- ice_meteoroid.glb (faceted glowing frost crystal meteoroid)
- emperor_kristallon.glb (colossal golden-violet crystal monarch with orbiting shields)
"""
import math
import os
import sys
import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere, export_glb, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALIENS_DIR = os.path.join(BASE_DIR, "assets", "models", "aliens")


def build_uber_boss(out_dir):
    reset_scene()
    root = make_empty("UberBoss")
    armor = mat_hull("#450a0a", "MAT_Primary", metallic=0.82, roughness=0.26)
    gold = mat_hull("#eab308", "MAT_Accent", metallic=0.9, roughness=0.22)
    glow = mat_glow("#f43f5e", "MAT_Glow", strength=5.5)

    bm_b = bmesh.new()
    add_sphere(bm_b, (0, 0, 0), (1.15, 1.45, 0.72), subdivisions=2)
    for s in (-1, 1):
        add_box(bm_b, (s * 1.35, -0.1, 0), (1.1, 1.5, 0.24), bevel=0.05, rot_euler=(0, 0, s * -0.35))
        add_cone(bm_b, (s * 1.4, 0.55, 0), (s * 1.9, 1.65, 0), 0.24, 0.04, segments=6)
    make_mesh_obj("UberHull", bm_b, armor, parent=root)

    bm_c = bmesh.new()
    add_ring(bm_c, (0, 0, 0.35), radius=1.25, thick=0.11, segments=16, sides=6)
    for i in range(6):
        a = (i / 6) * TAU
        add_cone(bm_c, (math.cos(a) * 1.15, math.sin(a) * 1.15, 0.35),
                 (math.cos(a) * 1.55, math.sin(a) * 1.55, 0.95), 0.16, 0.02, segments=5)
    crown = make_mesh_obj("UberCrown", bm_c, gold, parent=root)

    bm_g = bmesh.new()
    add_sphere(bm_g, (0, 0.45, 0.22), (0.48, 0.62, 0.42), subdivisions=2)
    core = make_mesh_obj("UberCore", bm_g, glow, parent=root)

    for f, a, sc in [(1, 0.0, 0.92), (24, math.pi, 1.2), (48, TAU, 0.92)]:
        key_rot(crown, f, (0, 0, a))
        key_scale(core, f, (sc, sc, sc))
    push_nla_action([crown, core], "Idle")
    export_glb(os.path.join(out_dir, "uber_boss.glb"))


def build_blacklight_invoke(out_dir):
    reset_scene()
    root = make_empty("BlacklightInvoke")
    white = mat_hull("#e2e8f0", "MAT_Primary", metallic=0.72, roughness=0.22)
    obsidian = mat_hull("#0f172a", "MAT_Accent", metallic=0.88, roughness=0.24)
    cyan = mat_glow("#22d3ee", "MAT_Glow", strength=5.8)

    bm_core = bmesh.new()
    add_cone(bm_core, (0, -1.35, 0), (0, 1.65, 0), 0.85, 0.15, segments=4)
    add_box(bm_core, (0, 0, 0), (1.45, 1.45, 0.65), bevel=0.08, rot_euler=(0, 0, math.pi / 4))
    make_mesh_obj("BLCore", bm_core, obsidian, parent=root)

    # Floating white geometric fractal blades
    bm_blades = bmesh.new()
    for i in range(4):
        a = (i / 4) * TAU + math.pi / 4
        px, py = math.cos(a) * 1.65, math.sin(a) * 1.65
        add_box(bm_blades, (px, py, 0.12), (0.42, 1.25, 0.22), bevel=0.04, rot_euler=(0, 0, a))
    blades = make_mesh_obj("BLBlades", bm_blades, white, parent=root)

    bm_g = bmesh.new()
    add_ring(bm_g, (0, 0, 0.15), radius=1.28, thick=0.08, segments=24, sides=6)
    add_sphere(bm_g, (0, 0.25, 0.38), (0.4, 0.4, 0.4), subdivisions=2)
    halo = make_mesh_obj("BLHalo", bm_g, cyan, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(blades, f, (0, 0, -a))
        key_rot(halo, f, (0, 0, a))
    push_nla_action([blades, halo], "Idle")
    export_glb(os.path.join(out_dir, "blacklight_invoke.glb"))


def build_ice_meteoroid(out_dir):
    reset_scene()
    root = make_empty("IceMeteoroid")
    ice = mat_hull("#7dd3fc", "MAT_Primary", metallic=0.35, roughness=0.14)
    deep_ice = mat_hull("#0284c7", "MAT_Accent", metallic=0.55, roughness=0.22)
    frost_glow = mat_glow("#e0f2fe", "MAT_Glow", strength=4.8)

    bm_body = bmesh.new()
    add_sphere(bm_body, (0, 0, 0), (1.55, 1.48, 1.35), subdivisions=1)
    for i in range(8):
        a = (i / 8) * TAU
        z = 0.35 if i % 2 == 0 else -0.35
        add_cone(bm_body, (math.cos(a) * 1.0, math.sin(a) * 1.0, z),
                 (math.cos(a) * 2.25, math.sin(a) * 2.25, z * 1.8), 0.45, 0.03, segments=5)
    body = make_mesh_obj("IceCore", bm_body, ice, parent=root)

    bm_shards = bmesh.new()
    for i in range(6):
        a = (i / 6) * TAU
        add_cone(bm_shards, (math.cos(a) * 2.35, math.sin(a) * 2.35, -0.35),
                 (math.cos(a) * 2.35, math.sin(a) * 2.35, 0.55), 0.24, 0.04, segments=4)
    shards = make_mesh_obj("IceOrbit", bm_shards, deep_ice, parent=root)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0, 0), radius=1.95, thick=0.07, segments=24, sides=5)
    ring = make_mesh_obj("FrostRing", bm_r, frost_glow, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(body, f, (a * 0.25, 0, a * 0.5))
        key_rot(shards, f, (0, 0, -a))
        key_rot(ring, f, (a * 0.5, a, 0))
    push_nla_action([body, shards, ring], "Idle")
    export_glb(os.path.join(out_dir, "ice_meteoroid.glb"))


def build_emperor_kristallon(out_dir):
    reset_scene()
    root = make_empty("EmperorKristallon")
    royal = mat_hull("#4c1d95", "MAT_Primary", metallic=0.82, roughness=0.2)
    gold = mat_hull("#facc15", "MAT_Accent", metallic=0.92, roughness=0.18)
    glow = mat_glow("#38bdf8", "MAT_Glow", strength=5.6)

    bm_k = bmesh.new()
    add_sphere(bm_k, (0, 0, 0), (1.7, 1.7, 1.15), subdivisions=1)
    for i in range(6):
        a = (i / 6) * TAU
        add_cone(bm_k, (math.cos(a) * 1.1, math.sin(a) * 1.1, 0),
                 (math.cos(a) * 2.75, math.sin(a) * 2.75, 0.15), 0.52, 0.04, segments=5)
    body = make_mesh_obj("EmpBody", bm_k, royal, parent=root)

    bm_g = bmesh.new()
    add_ring(bm_g, (0, 0, 0.2), radius=2.3, thick=0.14, segments=12, sides=6)
    for i in range(6):
        a = (i / 6) * TAU + math.pi / 6
        add_box(bm_g, (math.cos(a) * 2.45, math.sin(a) * 2.45, 0.2), (0.48, 0.72, 0.26), bevel=0.04, rot_euler=(0, 0, a))
    shields = make_mesh_obj("EmpShields", bm_g, gold, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0, 0.55), (0.72, 0.72, 0.72), subdivisions=2)
    core = make_mesh_obj("EmpCore", bm_c, glow, parent=root)

    for f, a, sc in [(1, 0.0, 0.9), (24, math.pi, 1.25), (48, TAU, 0.9)]:
        key_rot(body, f, (0, 0, a * 0.5))
        key_rot(shields, f, (0, 0, -a))
        key_scale(core, f, (sc, sc, sc))
    push_nla_action([body, shields, core], "Idle")
    export_glb(os.path.join(out_dir, "emperor_kristallon.glb"))


if __name__ == "__main__":
    build_uber_boss(ALIENS_DIR)
    build_blacklight_invoke(ALIENS_DIR)
    build_ice_meteoroid(ALIENS_DIR)
    build_emperor_kristallon(ALIENS_DIR)
    print("[blender] Built uber_boss, blacklight_invoke, ice_meteoroid & emperor_kristallon!")
