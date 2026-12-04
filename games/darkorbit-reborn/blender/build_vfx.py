"""Build animated Instant Shield & Smartbomb 3D VFX .glb models."""
import math
import os
import bmesh
from common import (
    TAU, add_ring, add_sphere, export_glb, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, push_nla_action, reset_scene,
)


def build_instant_shield(out_dir):
    reset_scene()
    root = make_empty("InstantShield")
    gold_glow = mat_glow("#facc15", "ShieldGold", strength=4.5)
    cyan_glow = mat_glow("#38bdf8", "ShieldCyan", strength=3.8)

    bm_dome = bmesh.new()
    add_sphere(bm_dome, (0, 0, 0), (1.85, 1.85, 1.85), subdivisions=2)
    dome = make_mesh_obj("ShieldDome", bm_dome, gold_glow, parent=root)

    bm_r1 = bmesh.new()
    add_ring(bm_r1, (0, 0, 0), radius=2.15, thick=0.07, segments=24, sides=5, axis="Z")
    r1 = make_mesh_obj("ShieldRingA", bm_r1, cyan_glow, parent=root)

    bm_r2 = bmesh.new()
    add_ring(bm_r2, (0, 0, 0), radius=2.15, thick=0.07, segments=24, sides=5, axis="X")
    r2 = make_mesh_obj("ShieldRingB", bm_r2, gold_glow, parent=root)

    for f, a, s in [(1, 0.0, 0.94), (24, math.pi, 1.06), (48, TAU, 0.94)]:
        key_rot(r1, f, (0.3, 0.0, a))
        key_rot(r2, f, (0.0, a, -0.3))
        key_scale(dome, f, (s, s, s))
    push_nla_action([dome, r1, r2], "Idle")
    export_glb(os.path.join(out_dir, "instant_shield.glb"))


def build_smart_bomb(out_dir):
    reset_scene()
    root = make_empty("SmartBomb")
    core_mat = mat_glow("#f43f5e", "BombCore", strength=5.5)
    wave_mat = mat_glow("#fb923c", "BombWave", strength=4.5)

    bm_core = bmesh.new()
    add_sphere(bm_core, (0, 0, 0), (1.0, 1.0, 1.0), subdivisions=2)
    core = make_mesh_obj("BombCore", bm_core, core_mat, parent=root)

    bm_w1 = bmesh.new()
    add_ring(bm_w1, (0, 0, 0), radius=1.8, thick=0.16, segments=32, sides=5, axis="Z")
    w1 = make_mesh_obj("BombWave1", bm_w1, wave_mat, parent=root)

    bm_w2 = bmesh.new()
    add_ring(bm_w2, (0, 0, 0), radius=2.6, thick=0.12, segments=32, sides=5, axis="Z")
    w2 = make_mesh_obj("BombWave2", bm_w2, core_mat, parent=root)

    for f, s1, s2, a in [(1, 0.3, 0.2, 0.0), (12, 2.8, 2.2, math.pi), (24, 5.2, 4.5, TAU)]:
        key_scale(w1, f, (s1, s1, 1.0))
        key_scale(w2, f, (s2, s2, 1.0))
        key_scale(core, f, (max(0.2, 2.2 - s1 * 0.35), max(0.2, 2.2 - s1 * 0.35), max(0.2, 2.2 - s1 * 0.35)))
        key_rot(w1, f, (0, 0, a))
    push_nla_action([core, w1, w2], "Burst")
    export_glb(os.path.join(out_dir, "smart_bomb.glb"))


def build_all_vfx(base_dir):
    out_dir = os.path.join(base_dir, "vfx")
    build_instant_shield(out_dir)
    build_smart_bomb(out_dir)
    print(f"[blender] Built 2 VFX models -> {out_dir}")
