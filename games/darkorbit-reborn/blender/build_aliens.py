"""Build 10 animated DarkOrbit-inspired alien & boss .glb models."""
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

    # Idle loop (1..48)
    for f, dz, s in [(1, 0.0, 1.0), (24, 0.12, 1.18), (48, 0.0, 1.0)]:
        key_loc(root, f, (0, 0, dz))
        if core:
            key_scale(core, f, (s, s, s))
    for idx, sp in enumerate(spinners):
        dir_sign = 1 if idx % 2 == 0 else -1
        for f, a in [(1, 0.0), (24, math.pi * dir_sign), (48, TAU * dir_sign)]:
            key_rot(sp, f, (0, 0, a))
    push_nla_action(animated, "Idle")

    # Attack pulse (1..16)
    for f, sy, cs in [(1, 1.0, 1.0), (8, 1.25, 1.45), (16, 1.0, 1.0)]:
        key_scale(root, f, (1.0, sy, 1.0))
        if core:
            key_scale(core, f, (cs, cs, cs))
    push_nla_action(animated, "Attack")


def build_alien(spec, out_dir):
    reset_scene()
    root = make_empty(f"Alien_{spec['id']}")
    body_mat = mat_hull(spec["body"], f"ABody_{spec['id']}", metallic=0.45, roughness=0.4)
    glow_mat = mat_glow(spec["glow"], f"AGlow_{spec['id']}", strength=3.6)

    bm_core = bmesh.new()
    R = spec["radius"]
    add_sphere(bm_core, (0, 0, 0), (R * 0.45, R * 0.45, R * 0.45), subdivisions=2)
    core = make_mesh_obj("Core", bm_core, glow_mat, parent=root)

    spinners = []
    style = spec["style"]
    if style == "saucer":
        bm_s = bmesh.new()
        add_ring(bm_s, (0, 0, 0), radius=R * 0.85, thick=R * 0.14, segments=12, sides=5)
        for i in range(spec["blades"]):
            a = (i / spec["blades"]) * TAU
            p0 = (math.cos(a) * R * 0.6, math.sin(a) * R * 0.6, 0)
            p1 = (math.cos(a) * R * 1.35, math.sin(a) * R * 1.35, 0)
            add_cone(bm_s, p0, p1, R * 0.16, 0.02, segments=6)
        spinners.append(make_mesh_obj("OuterRing", bm_s, body_mat, parent=root))
    elif style == "crystal":
        bm_c = bmesh.new()
        add_cone(bm_c, (0, 0, -R * 0.9), (0, 0, R * 0.9), R * 0.65, 0.05, segments=5)
        for i in range(4):
            a = (i / 4) * TAU
            add_box(bm_c, (math.cos(a) * R * 0.9, math.sin(a) * R * 0.9, 0),
                    (R * 0.25, R * 0.25, R * 0.7), bevel=0.02, rot_euler=(0.3, 0.2, a))
        spinners.append(make_mesh_obj("CrystalShell", bm_c, body_mat, parent=root))
    elif style == "cube":
        bm_cube = bmesh.new()
        add_box(bm_cube, (0, 0, 0), (R * 1.1, R * 1.1, R * 1.1), bevel=0.08)
        spinners.append(make_mesh_obj("CubeArmor", bm_cube, body_mat, parent=root))
        bm_r = bmesh.new()
        add_ring(bm_r, (0, 0, 0), radius=R * 1.25, thick=R * 0.09, segments=16, sides=4)
        spinners.append(make_mesh_obj("ShieldRing", bm_r, glow_mat, parent=root))
    elif style == "boss":
        for idx, rad in enumerate((R * 0.85, R * 1.2)):
            bm_r = bmesh.new()
            add_ring(bm_r, (0, 0, 0), radius=rad, thick=R * 0.1, segments=20, sides=6,
                     axis="Z" if idx == 0 else "X")
            spinners.append(make_mesh_obj(f"BossRing_{idx}", bm_r, body_mat if idx == 0 else glow_mat, parent=root))
    else:  # insectoid / cruiser
        bm_in = bmesh.new()
        add_box(bm_in, (0, 0, 0), (R * 0.9, R * 1.3, R * 0.5), bevel=0.06)
        for s in (-1, 1):
            add_cone(bm_in, (s * R * 0.45, R * 0.3, 0), (s * R * 0.75, R * 1.25, 0), R * 0.18, 0.02, segments=6)
        make_mesh_obj("Carapace", bm_in, body_mat, parent=root)
        bm_r = bmesh.new()
        add_ring(bm_r, (0, 0, R * 0.2), radius=R * 0.65, thick=R * 0.06, segments=12, sides=4)
        spinners.append(make_mesh_obj("Halo", bm_r, glow_mat, parent=root))

    _animate_alien(root, spinners, core)
    export_glb(os.path.join(out_dir, f"{spec['id']}.glb"))


ALIEN_SPECS = [
    {"id": "streuner",    "radius": 0.75, "style": "saucer",  "blades": 4, "body": "#4ade80", "glow": "#bbf7d0"},
    {"id": "lordakia",    "radius": 0.88, "style": "insect",  "blades": 4, "body": "#fb923c", "glow": "#fde047"},
    {"id": "saimon",      "radius": 1.00, "style": "saucer",  "blades": 3, "body": "#f87171", "glow": "#fca5a5"},
    {"id": "mordon",      "radius": 1.15, "style": "insect",  "blades": 4, "body": "#94a3b8", "glow": "#38bdf8"},
    {"id": "devolarium",  "radius": 1.35, "style": "insect",  "blades": 6, "body": "#a855f7", "glow": "#f0abfc"},
    {"id": "sibelon",     "radius": 1.50, "style": "saucer",  "blades": 6, "body": "#eab308", "glow": "#fef08a"},
    {"id": "kristallin",  "radius": 1.10, "style": "crystal", "blades": 4, "body": "#38bdf8", "glow": "#e0f2fe"},
    {"id": "kristallon",  "radius": 1.65, "style": "crystal", "blades": 6, "body": "#06b6d4", "glow": "#67e8f9"},
    {"id": "cubikon",     "radius": 1.85, "style": "cube",    "blades": 4, "body": "#64748b", "glow": "#f472b6"},
    {"id": "protegit",    "radius": 0.55, "style": "saucer",  "blades": 3, "body": "#f472b6", "glow": "#fbcfe8"},
    {"id": "singularitas","radius": 2.10, "style": "boss",    "blades": 8, "body": "#1e1b4b", "glow": "#ff2d55"},
]


def build_all_aliens(base_dir):
    out_dir = os.path.join(base_dir, "aliens")
    for spec in ALIEN_SPECS:
        build_alien(spec, out_dir)
    print(f"[blender] Built {len(ALIEN_SPECS)} alien/boss models -> {out_dir}")
