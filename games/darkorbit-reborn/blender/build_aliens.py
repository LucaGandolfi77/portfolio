"""Build enhanced DarkOrbit aliens, 5 Pirate ships, and multi-part Giant Dreadnought models."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def _animate_alien(root, spinners, core=None):
    animated = [root] + spinners + ([core] if core else [])
    for f, dz, s in [(1, 0.0, 0.95), (24, 0.14, 1.22), (48, 0.0, 0.95)]:
        key_loc(root, f, (0, 0, dz))
        if core:
            key_scale(core, f, (s, s, s))
    for idx, sp in enumerate(spinners):
        dir_sign = 1 if idx % 2 == 0 else -1
        for f, a in [(1, 0.0), (24, math.pi * dir_sign), (48, TAU * dir_sign)]:
            key_rot(sp, f, (0, 0, a))
    push_nla_action(animated, "Idle")

    for f, sy, cs in [(1, 1.0, 1.0), (8, 1.25, 1.48), (16, 1.0, 1.0)]:
        key_scale(root, f, (1.0, sy, 1.0))
        if core:
            key_scale(core, f, (cs, cs, cs))
    push_nla_action(animated, "Attack")


def build_alien(spec, out_dir):
    reset_scene()
    root = make_empty(f"Alien_{spec['id']}")
    body_mat = mat_hull(spec["body"], f"ABody_{spec['id']}", metallic=0.6, roughness=0.35)
    trim_mat = mat_hull("#1e293b", f"ATrim_{spec['id']}", metallic=0.75, roughness=0.4)
    glow_mat = mat_glow(spec["glow"], f"AGlow_{spec['id']}", strength=3.8)

    R = spec["radius"]
    bm_core = bmesh.new()
    add_sphere(bm_core, (0, 0, 0), (R * 0.45, R * 0.45, R * 0.45), subdivisions=2)
    core = make_mesh_obj("Core", bm_core, glow_mat, parent=root)

    spinners = []
    style = spec["style"]
    if style == "saucer":
        bm_s = bmesh.new()
        add_ring(bm_s, (0, 0, 0), radius=R * 0.88, thick=R * 0.15, segments=16, sides=6)
        for i in range(spec["blades"]):
            a = (i / spec["blades"]) * TAU
            p0 = (math.cos(a) * R * 0.55, math.sin(a) * R * 0.55, 0)
            p1 = (math.cos(a) * R * 1.45, math.sin(a) * R * 1.45, 0)
            add_cone(bm_s, p0, p1, R * 0.18, 0.02, segments=6)
        spinners.append(make_mesh_obj("OuterRing", bm_s, body_mat, parent=root))
        bm_in = bmesh.new()
        add_ring(bm_in, (0, 0, R * 0.22), radius=R * 0.55, thick=R * 0.06, segments=12, sides=4)
        spinners.append(make_mesh_obj("InnerHalo", bm_in, trim_mat, parent=root))
    elif style == "crystal":
        bm_c = bmesh.new()
        add_cone(bm_c, (0, 0, -R * 1.05), (0, 0, R * 1.05), R * 0.70, 0.04, segments=6)
        for i in range(6):
            a = (i / 6) * TAU
            add_box(bm_c, (math.cos(a) * R * 0.95, math.sin(a) * R * 0.95, 0),
                    (R * 0.24, R * 0.24, R * 0.82), bevel=0.02, rot_euler=(0.35, 0.2, a))
        spinners.append(make_mesh_obj("CrystalShell", bm_c, body_mat, parent=root))
    elif style == "cube":
        bm_cube = bmesh.new()
        add_box(bm_cube, (0, 0, 0), (R * 1.15, R * 1.15, R * 1.15), bevel=0.09)
        for s in (-1, 1):
            add_box(bm_cube, (s * R * 0.65, 0, 0), (R * 0.14, R * 0.85, R * 0.85), bevel=0.02)
            add_box(bm_cube, (0, s * R * 0.65, 0), (R * 0.85, R * 0.14, R * 0.85), bevel=0.02)
        spinners.append(make_mesh_obj("CubeArmor", bm_cube, body_mat, parent=root))
        bm_r = bmesh.new()
        add_ring(bm_r, (0, 0, 0), radius=R * 1.32, thick=R * 0.09, segments=20, sides=4)
        spinners.append(make_mesh_obj("ShieldRing", bm_r, glow_mat, parent=root))
    elif style == "boss":
        for idx, rad in enumerate((R * 0.88, R * 1.28, R * 1.55)):
            bm_r = bmesh.new()
            add_ring(bm_r, (0, 0, 0), radius=rad, thick=R * 0.09, segments=24, sides=6,
                     axis=["Z", "X", "Y"][idx])
            spinners.append(make_mesh_obj(f"BossRing_{idx}", bm_r, body_mat if idx == 0 else glow_mat, parent=root))
    elif style == "pirate":
        # Menacing angular pirate warship hull
        bm_p = bmesh.new()
        add_cone(bm_p, (0, -R * 0.85, 0), (0, R * 1.45, 0), R * 0.45, 0.04, segments=6)
        add_box(bm_p, (0, -R * 0.1, 0), (R * 0.95, R * 1.05, R * 0.36), bevel=0.05)
        for s in (-1, 1):
            add_box(bm_p, (s * R * 0.85, 0.05, -0.04), (R * 0.92, R * 0.55, R * 0.14), bevel=0.03, rot_euler=(0, 0, s * 0.35))
            add_cone(bm_p, (s * R * 1.15, 0.1, 0), (s * R * 1.05, R * 1.35, 0), R * 0.15, 0.02, segments=6)
        make_mesh_obj("PirateHull", bm_p, body_mat, parent=root)
        bm_t = bmesh.new()
        add_cone(bm_t, (0, -R * 0.85, 0), (0, -R * 1.45, 0), R * 0.22, 0.02, segments=8)
        spinners.append(make_mesh_obj("PirateDrive", bm_t, glow_mat, parent=root))
    else:  # insectoid / cruiser
        bm_in = bmesh.new()
        add_box(bm_in, (0, 0, 0), (R * 0.95, R * 1.35, R * 0.52), bevel=0.07)
        for s in (-1, 1):
            add_cone(bm_in, (s * R * 0.45, R * 0.3, 0), (s * R * 0.82, R * 1.35, 0), R * 0.20, 0.02, segments=6)
            add_box(bm_in, (s * R * 0.72, -R * 0.2, 0), (R * 0.55, R * 0.35, R * 0.16), bevel=0.02, rot_euler=(0, 0, s * -0.4))
        make_mesh_obj("Carapace", bm_in, body_mat, parent=root)
        bm_r = bmesh.new()
        add_ring(bm_r, (0, 0, R * 0.22), radius=R * 0.68, thick=R * 0.06, segments=14, sides=4)
        spinners.append(make_mesh_obj("Halo", bm_r, glow_mat, parent=root))

    _animate_alien(root, spinners, core)
    export_glb(os.path.join(out_dir, f"{spec['id']}.glb"))


def build_giant_dreadnought(base_dir):
    """Build gigantic multi-section Dreadnought Mothership + destructible Shield Generator Node."""
    out_dir = os.path.join(base_dir, "structures")

    # 1. Giant Dreadnought Titan Hull
    reset_scene()
    root = make_empty("DreadnoughtTitan")
    hull = mat_hull("#1e293b", "DreadHull", metallic=0.82, roughness=0.32)
    armor = mat_hull("#475569", "DreadArmor", metallic=0.78, roughness=0.36)
    glow = mat_glow("#f43f5e", "DreadCore", strength=4.6)
    cyan = mat_glow("#38bdf8", "DreadShield", strength=3.6)

    bm_h = bmesh.new()
    # Massive central spine & armored wings
    add_box(bm_h, (0, 0, 0), (3.6, 8.8, 1.8), bevel=0.22)
    add_cone(bm_h, (0, 4.0, 0), (0, 7.2, 0), 1.9, 0.35, segments=8)
    for s in (-1, 1):
        add_box(bm_h, (s * 3.8, -0.4, -0.1), (4.2, 5.4, 1.1), bevel=0.18, rot_euler=(0, 0, s * -0.18))
        add_box(bm_h, (s * 5.8, 0.4, 0.15), (1.2, 4.8, 1.3), bevel=0.14)
    make_mesh_obj("TitanHull", bm_h, hull, parent=root)

    bm_a = bmesh.new()
    add_box(bm_a, (0, -1.8, 1.25), (2.0, 3.6, 0.9), bevel=0.12)
    for s in (-1, 1):
        add_box(bm_a, (s * 2.4, 2.2, 0.75), (1.1, 2.2, 0.55), bevel=0.08)
    make_mesh_obj("TitanSuperstructure", bm_a, armor, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.6, 1.2), (1.15, 1.15, 0.75), subdivisions=2)
    for tx in (-2.4, -1.2, 0, 1.2, 2.4):
        add_cone(bm_c, (tx, -4.4, 0), (tx, -6.2, 0), 0.45, 0.06, segments=8)
    core = make_mesh_obj("TitanCore", bm_c, glow, parent=root)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0.6, 1.25), radius=2.1, thick=0.16, segments=28, sides=5)
    ring = make_mesh_obj("TitanReactorRing", bm_r, cyan, parent=root)

    for f, a, s in [(1, 0.0, 0.95), (24, math.pi, 1.12), (48, TAU, 0.95)]:
        key_rot(ring, f, (0, 0, a))
        key_scale(core, f, (s, s, s))
    push_nla_action([ring, core], "Idle")
    export_glb(os.path.join(out_dir, "dreadnought_titan.glb"))

    # 2. Destructible Shield Generator Node mounted on the Dreadnought
    reset_scene()
    nroot = make_empty("ShieldNode")
    nmetal = mat_hull("#334155", "NodeMetal", metallic=0.8, roughness=0.35)
    nglow = mat_glow("#38bdf8", "NodeGlow", strength=5.0)
    bm_nm = bmesh.new()
    add_box(bm_nm, (0, 0, 0), (1.0, 1.0, 0.7), bevel=0.08)
    make_mesh_obj("NodeBase", bm_nm, nmetal, parent=nroot)
    bm_ng = bmesh.new()
    add_sphere(bm_ng, (0, 0, 0.45), (0.55, 0.55, 0.55), subdivisions=2)
    add_ring(bm_ng, (0, 0, 0.45), radius=0.88, thick=0.09, segments=18, sides=5)
    nring = make_mesh_obj("NodeCore", bm_ng, nglow, parent=nroot)
    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(nring, f, (0, 0, a))
    push_nla_action([nring], "Idle")
    export_glb(os.path.join(out_dir, "dreadnought_node.glb"))
    print(f"[blender] Built Giant Dreadnought + Shield Node -> {out_dir}")


ALIEN_SPECS = [
    {"id": "streuner",    "radius": 0.78, "style": "saucer",  "blades": 4, "body": "#4ade80", "glow": "#bbf7d0"},
    {"id": "lordakia",    "radius": 0.92, "style": "insect",  "blades": 4, "body": "#fb923c", "glow": "#fde047"},
    {"id": "saimon",      "radius": 1.04, "style": "saucer",  "blades": 3, "body": "#f87171", "glow": "#fca5a5"},
    {"id": "mordon",      "radius": 1.18, "style": "insect",  "blades": 4, "body": "#94a3b8", "glow": "#38bdf8"},
    {"id": "devolarium",  "radius": 1.38, "style": "insect",  "blades": 6, "body": "#a855f7", "glow": "#f0abfc"},
    {"id": "sibelon",     "radius": 1.54, "style": "saucer",  "blades": 6, "body": "#eab308", "glow": "#fef08a"},
    {"id": "kristallin",  "radius": 1.12, "style": "crystal", "blades": 4, "body": "#38bdf8", "glow": "#e0f2fe"},
    {"id": "kristallon",  "radius": 1.68, "style": "crystal", "blades": 6, "body": "#06b6d4", "glow": "#67e8f9"},
    {"id": "cubikon",     "radius": 1.90, "style": "cube",    "blades": 4, "body": "#64748b", "glow": "#f472b6"},
    {"id": "protegit",    "radius": 0.58, "style": "saucer",  "blades": 3, "body": "#f472b6", "glow": "#fbcfe8"},
    {"id": "singularitas","radius": 2.15, "style": "boss",    "blades": 8, "body": "#1e1b4b", "glow": "#ff2d55"},
    # 5 Pirate ships!
    {"id": "interceptor", "radius": 0.85, "style": "pirate",  "blades": 2, "body": "#1f2937", "glow": "#ef4444"},
    {"id": "barracuda",   "radius": 1.05, "style": "pirate",  "blades": 2, "body": "#431407", "glow": "#f97316"},
    {"id": "saboteur",    "radius": 1.25, "style": "pirate",  "blades": 3, "body": "#2e1065", "glow": "#c084fc"},
    {"id": "annihilator", "radius": 1.60, "style": "pirate",  "blades": 4, "body": "#111827", "glow": "#f43f5e"},
    {"id": "battleray",   "radius": 2.10, "style": "pirate",  "blades": 6, "body": "#0f172a", "glow": "#facc15"},
]


def build_all_aliens(base_dir):
    out_dir = os.path.join(base_dir, "aliens")
    for spec in ALIEN_SPECS:
        build_alien(spec, out_dir)
    build_giant_dreadnought(base_dir)
    print(f"[blender] Built {len(ALIEN_SPECS)} enhanced alien/pirate models + Dreadnought -> {out_dir}")
