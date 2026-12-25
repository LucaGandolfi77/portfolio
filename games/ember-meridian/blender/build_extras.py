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


def build_leviathan_head(out_dir):
    """Articulated Space Leviathan Boss Head with animated snapping mandibles & plasma maw."""
    reset_scene()
    root = make_empty("LeviathanHead")
    armor = mat_hull("#1e1b4b", "MAT_Primary", metallic=0.82, roughness=0.28)
    plates = mat_hull("#4c1d95", "MAT_Accent", metallic=0.72, roughness=0.32)
    glow = mat_glow("#f43f5e", "MAT_Glow", strength=5.0)
    eye_glow = mat_glow("#facc15", "MAT_Eyes", strength=5.5)

    # Armored serpentine cranium (nose points +Y)
    bm_h = bmesh.new()
    add_cone(bm_h, (0, -1.6, 0), (0, 2.2, 0), 1.45, 0.45, segments=8)
    add_box(bm_h, (0, -0.3, 0.25), (2.2, 2.4, 0.85), bevel=0.14)
    # Dorsal ridge spikes
    for i in range(4):
        y = -1.2 + i * 0.85
        add_cone(bm_h, (0, y, 0.6), (0, y - 0.35, 1.45 - i * 0.12), 0.24, 0.03, segments=5)
    make_mesh_obj("LevSkull", bm_h, armor, parent=root)

    # Cheek armor fins
    bm_p = bmesh.new()
    for s in (-1, 1):
        add_box(bm_p, (s * 1.45, -0.45, 0.05), (0.95, 1.85, 0.36), bevel=0.06, rot_euler=(0, 0, s * -0.28))
        add_cone(bm_p, (s * 1.65, -1.1, 0.1), (s * 2.5, -2.0, 0.2), 0.28, 0.04, segments=6)
    make_mesh_obj("LevCheeks", bm_p, plates, parent=root)

    # Animated snapping left & right mandibles
    mandibles = []
    for s, name in [(-1, "JawLeft"), (1, "JawRight")]:
        jaw_pivot = make_empty(name + "Pivot", parent=root, location=(s * 0.72, 1.45, -0.05))
        bm_j = bmesh.new()
        add_cone(bm_j, (0, 0, 0), (s * 0.48, 1.45, 0), 0.34, 0.06, segments=6)
        add_cone(bm_j, (s * 0.48, 1.45, 0), (s * 0.08, 2.25, 0), 0.18, 0.02, segments=6)
        make_mesh_obj(name, bm_j, plates, parent=jaw_pivot)
        mandibles.append((s, jaw_pivot))

    # Glowing plasma maw core + 4 predator eyes
    bm_maw = bmesh.new()
    add_sphere(bm_maw, (0, 1.65, 0), (0.55, 0.65, 0.48), subdivisions=2)
    maw = make_mesh_obj("LevMaw", bm_maw, glow, parent=root)

    bm_eyes = bmesh.new()
    for s in (-1, 1):
        add_sphere(bm_eyes, (s * 0.72, 0.95, 0.48), (0.2, 0.26, 0.16), subdivisions=2)
        add_sphere(bm_eyes, (s * 0.96, 0.35, 0.44), (0.16, 0.22, 0.14), subdivisions=2)
    make_mesh_obj("LevEyes", bm_eyes, eye_glow, parent=root)

    for f, ang, sc in [(1, 0.0, 0.9), (24, 0.24, 1.25), (48, 0.0, 0.9)]:
        for s, piv in mandibles:
            key_rot(piv, f, (0, 0, s * -ang))
        key_scale(maw, f, (sc, sc, sc))
    push_nla_action([m[1] for m in mandibles] + [maw], "Idle")
    export_glb(os.path.join(out_dir, "leviathan_head.glb"))


def build_leviathan_segment(out_dir):
    """Articulated Space Leviathan armored body segment with glowing side plasma nodes."""
    reset_scene()
    root = make_empty("LeviathanSegment")
    armor = mat_hull("#1e1b4b", "MAT_Primary", metallic=0.8, roughness=0.3)
    plates = mat_hull("#6d28d9", "MAT_Accent", metallic=0.72, roughness=0.34)
    glow = mat_glow("#38bdf8", "MAT_Glow", strength=4.6)

    bm_b = bmesh.new()
    add_sphere(bm_b, (0, 0, 0), (1.25, 1.35, 0.92), subdivisions=2)
    add_ring(bm_b, (0, 0, 0), radius=1.22, thick=0.22, segments=12, sides=6, axis="Y")
    make_mesh_obj("SegBody", bm_b, armor, parent=root)

    bm_f = bmesh.new()
    for s in (-1, 1):
        add_cone(bm_f, (s * 1.1, 0.15, 0), (s * 2.15, -0.55, 0.15), 0.32, 0.04, segments=6)
    add_cone(bm_f, (0, 0, 0.78), (0, -0.3, 1.48), 0.22, 0.03, segments=5)
    make_mesh_obj("SegSpines", bm_f, plates, parent=root)

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_sphere(bm_g, (s * 1.15, 0.2, 0.2), (0.28, 0.34, 0.28), subdivisions=2)
    nodes = make_mesh_obj("SegNodes", bm_g, glow, parent=root)

    for f, sc in [(1, 0.88), (24, 1.2), (48, 0.88)]:
        key_scale(nodes, f, (sc, sc, sc))
    push_nla_action([nodes], "Idle")
    export_glb(os.path.join(out_dir, "leviathan_segment.glb"))


def build_beacon(out_dir):
    """Capturable Sector Control Orbital Beacon with tintable faction crystal & spinning halo."""
    reset_scene()
    root = make_empty("SectorBeacon")
    metal = mat_hull("#334155", "MAT_Primary", metallic=0.82, roughness=0.3)
    accent = mat_hull("#38bdf8", "MAT_Accent", metallic=0.5, roughness=0.2)
    glow = mat_glow("#e2e8f0", "MAT_Glow", strength=4.2)

    bm_base = bmesh.new()
    add_cone(bm_base, (0, 0, -1.6), (0, 0, 1.8), 0.9, 0.18, segments=8)
    for i in range(4):
        a = (i / 4) * TAU
        add_box(bm_base, (math.cos(a) * 1.15, math.sin(a) * 1.15, -0.4), (0.35, 0.35, 1.4), bevel=0.04)
    make_mesh_obj("BeaconTower", bm_base, metal, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0, 2.25), (0.65, 0.65, 0.95), subdivisions=1)
    add_ring(bm_c, (0, 0, 0.2), radius=1.95, thick=0.14, segments=24, sides=6)
    crystal = make_mesh_obj("BeaconCrystal", bm_c, accent, parent=root)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0, 2.25), radius=1.2, thick=0.07, segments=24, sides=5, axis="X")
    halo = make_mesh_obj("BeaconHalo", bm_r, glow, parent=root)

    for f, a, dz in [(1, 0.0, 0.0), (24, math.pi, 0.2), (48, TAU, 0.0)]:
        key_rot(crystal, f, (0, 0, a))
        key_rot(halo, f, (0, a, -a))
        key_loc(crystal, f, (0, 0, dz))
    push_nla_action([crystal, halo], "Idle")
    export_glb(os.path.join(out_dir, "beacon.glb"))


def build_all_extras(base_dir):
    build_pet10(os.path.join(base_dir, "ships"))
    build_cbs(os.path.join(base_dir, "structures"))
    build_spaceball(os.path.join(base_dir, "structures"))
    build_leviathan_head(os.path.join(base_dir, "aliens"))
    build_leviathan_segment(os.path.join(base_dir, "aliens"))
    build_beacon(os.path.join(base_dir, "structures"))
    print("[blender] Built P.E.T. 10, CBS, Spaceball, Space Leviathan & Sector Beacon models")
