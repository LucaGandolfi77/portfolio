"""Build P.E.T. 10 companion, Clan Battle Station (CBS), and Spaceball .glb models."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere, export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def build_pet10(out_dir):
    reset_scene()
    root = make_empty("PET10")
    hull = mat_hull("#e2e8f0", "MAT_Primary", metallic=0.82, roughness=0.28)
    accent = mat_hull("#f59e0b", "MAT_Accent", metallic=0.75, roughness=0.3)
    glow = mat_glow("#38bdf8", "MAT_Glow", strength=4.2)

    bm_h = bmesh.new()
    add_cone(bm_h, (0, -0.45, 0), (0, 0.72, 0), 0.36, 0.05, segments=6)
    add_box(bm_h, (0, -0.1, 0), (0.68, 0.52, 0.22), bevel=0.04)
    make_mesh_obj("PetBody", bm_h, hull, parent=root)

    bm_w = bmesh.new()
    for s in (-1, 1):
        add_box(bm_w, (s * 0.56, -0.18, 0), (0.45, 0.32, 0.08), bevel=0.02, rot_euler=(0, 0, s * -0.35))
    make_mesh_obj("PetFins", bm_w, accent, parent=root)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, -0.05, 0.14), radius=0.48, thick=0.05, segments=18, sides=5)
    halo = make_mesh_obj("PetHalo", bm_r, glow, parent=root)

    for f, a, dz in [(1, 0.0, 0.0), (24, math.pi, 0.12), (48, TAU, 0.0)]:
        key_rot(halo, f, (0, 0, a))
        key_loc(root, f, (0, 0, dz))
    push_nla_action([root, halo], "Idle")
    export_glb(os.path.join(out_dir, "pet10.glb"))


def build_cbs(out_dir):
    reset_scene()
    root = make_empty("ClanBattleStation")
    metal = mat_hull("#64748b", "MAT_Primary", metallic=0.75, roughness=0.36)
    accent = mat_hull("#38bdf8", "MAT_Accent", metallic=0.7, roughness=0.32)
    glow = mat_glow("#facc15", "MAT_Glow", strength=4.0)

    bm_hub = bmesh.new()
    add_sphere(bm_hub, (0, 0, 0), (1.6, 1.6, 1.3), subdivisions=2)
    add_ring(bm_hub, (0, 0, 0), radius=3.1, thick=0.35, segments=16, sides=6)
    hub = make_mesh_obj("CbsHub", bm_hub, metal, parent=root)

    bm_mod = bmesh.new()
    for i in range(4):
        a = (i / 4) * TAU
        px, py = math.cos(a) * 3.2, math.sin(a) * 3.2
        add_box(bm_mod, (px, py, 0.3), (0.85, 0.85, 0.7), bevel=0.05)
        add_cone(bm_mod, (px, py, 0.45), (px + math.cos(a) * 0.9, py + math.sin(a) * 0.9, 0.45), 0.14, 0.05, segments=6)
    turrets = make_mesh_obj("CbsModules", bm_mod, accent, parent=root)

    bm_core = bmesh.new()
    add_sphere(bm_core, (0, 0, 1.6), (0.45, 0.45, 0.45), subdivisions=2)
    core = make_mesh_obj("CbsBeacon", bm_core, glow, parent=root)

    for f, a, s in [(1, 0.0, 0.9), (24, math.pi * 0.5, 1.3), (48, math.pi, 0.9)]:
        key_rot(turrets, f, (0, 0, a))
        key_scale(core, f, (s, s, s))
    push_nla_action([hub, turrets, core], "Idle")
    export_glb(os.path.join(out_dir, "cbs_station.glb"))


def build_spaceball(out_dir):
    reset_scene()
    root = make_empty("Spaceball")
    gold = mat_hull("#eab308", "BallGold", metallic=0.9, roughness=0.22)
    glow = mat_glow("#fef08a", "BallGlow", strength=4.8)

    bm_s = bmesh.new()
    add_sphere(bm_s, (0, 0, 0), (1.75, 1.75, 1.75), subdivisions=3)
    ball = make_mesh_obj("SpaceballCore", bm_s, gold, parent=root)

    bm_r1 = bmesh.new()
    add_ring(bm_r1, (0, 0, 0), radius=2.15, thick=0.12, segments=28, sides=5, axis="Z")
    r1 = make_mesh_obj("BallRing1", bm_r1, glow, parent=root)

    bm_r2 = bmesh.new()
    add_ring(bm_r2, (0, 0, 0), radius=2.15, thick=0.12, segments=28, sides=5, axis="X")
    r2 = make_mesh_obj("BallRing2", bm_r2, glow, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(ball, f, (a * 0.5, a, 0))
        key_rot(r1, f, (0, 0, a))
        key_rot(r2, f, (0, -a, 0))
    push_nla_action([ball, r1, r2], "Idle")
    export_glb(os.path.join(out_dir, "spaceball.glb"))


def build_all_extras(base_dir):
    build_pet10(os.path.join(base_dir, "ships"))
    build_cbs(os.path.join(base_dir, "structures"))
    build_spaceball(os.path.join(base_dir, "structures"))
    print("[blender] Built P.E.T. 10, Clan Battle Station, and Spaceball models")
