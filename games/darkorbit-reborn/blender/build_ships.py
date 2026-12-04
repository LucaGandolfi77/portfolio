"""Build 8 high-detail sculpted ships (with MAT_Primary / MAT_Accent), Iris drone & debris shards."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def _animate_ship(root, thrusters, wings=None, turret=None):
    animated = [root] + thrusters + (wings or []) + ([turret] if turret else [])

    for f, dz, s in [(1, 0.0, 0.9), (24, 0.08, 1.15), (48, 0.0, 0.9)]:
        key_loc(root, f, (0, 0, dz))
        for t in thrusters:
            key_scale(t, f, (1.0, s, 1.0))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, 0.0), (24, 0.04 * sign), (48, 0.0)]:
                key_rot(w, f, (0, 0, rz))
    if turret:
        for f, rz in [(1, -0.3), (24, 0.3), (48, -0.3)]:
            key_rot(turret, f, (0, 0, rz))
    push_nla_action(animated, "Idle")

    for f, s in [(1, 1.6), (12, 2.3), (24, 1.6)]:
        for t in thrusters:
            key_scale(t, f, (1.18, s, 1.18))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, -0.2 * sign), (12, -0.24 * sign), (24, -0.2 * sign)]:
                key_rot(w, f, (0, 0, rz))
    push_nla_action(animated, "Boost")


def _build_thruster(parent, pos, r, length, glow_mat):
    bm = bmesh.new()
    add_cone(bm, (0, 0, 0), (0, -length, 0), r, 0.02, segments=10)
    return make_mesh_obj("Thruster", bm, glow_mat, parent=parent, location=pos)


def build_ship(spec, out_dir):
    reset_scene()
    root = make_empty(f"Ship_{spec['id']}")
    hull_mat = mat_hull(spec["hull"], "MAT_Primary", metallic=0.75, roughness=0.32)
    trim_mat = mat_hull(spec["trim"], "MAT_Accent", metallic=0.82, roughness=0.25)
    dark_mat = mat_hull("#1e293b", "MAT_DarkMetal", metallic=0.7, roughness=0.45)
    cockpit_mat = mat_glow(spec["cockpit"], "MAT_Cockpit", strength=2.4)
    glow_mat = mat_glow(spec["glow"], "MAT_Glow", strength=4.0)

    L, W, H = spec["len"], spec["width"], spec["height"]

    # Main sculpted fuselage + armor plates + intakes
    bm_hull = bmesh.new()
    add_cone(bm_hull, (0, -L * 0.48, 0), (0, L * 0.72, 0), W * 0.36, W * 0.05, segments=8)
    add_box(bm_hull, (0, -L * 0.08, 0), (W * 0.56, L * 0.58, H), bevel=0.06)
    add_box(bm_hull, (0, -L * 0.14, H * 0.45), (W * 0.34, L * 0.42, H * 0.25), bevel=0.04)
    if spec.get("twin_hull"):
        for s in (-1, 1):
            add_box(bm_hull, (s * W * 0.44, 0.08, -0.04), (W * 0.26, L * 0.88, H * 0.85), bevel=0.05)
            add_cone(bm_hull, (s * W * 0.44, L * 0.48, -0.04), (s * W * 0.44, L * 0.74, -0.04), W * 0.12, 0.02, segments=6)
    make_mesh_obj("Fuselage", bm_hull, hull_mat, parent=root)

    # Dark metal greebles & laser barrels
    bm_dark = bmesh.new()
    for s in (-1, 1):
        add_box(bm_dark, (s * W * 0.26, L * 0.22, -0.02), (0.08, L * 0.42, 0.08), bevel=0.01)
        add_cone(bm_dark, (s * W * 0.32, L * 0.35, 0), (s * W * 0.32, L * 0.62, 0), 0.04, 0.02, segments=6)
    make_mesh_obj("Greebles", bm_dark, dark_mat, parent=root)

    # Turret on heavy ships
    turret = None
    if spec.get("turrets"):
        bm_tur = bmesh.new()
        add_box(bm_tur, (0, 0, 0), (0.34, 0.38, 0.18), bevel=0.03)
        add_cone(bm_tur, (-0.08, 0.12, 0.02), (-0.08, 0.55, 0.02), 0.04, 0.02, segments=6)
        add_cone(bm_tur, (0.08, 0.12, 0.02), (0.08, 0.55, 0.02), 0.04, 0.02, segments=6)
        turret = make_mesh_obj("TopTurret", bm_tur, trim_mat, parent=root, location=(0, -L * 0.05, H * 0.62))

    # Cockpit canopy
    bm_cock = bmesh.new()
    add_sphere(bm_cock, (0, L * 0.18, H * 0.52), (W * 0.16, L * 0.24, H * 0.42), subdivisions=2)
    make_mesh_obj("Cockpit", bm_cock, cockpit_mat, parent=root)

    # Articulated wings + glowing wingtip strips
    wings = []
    wing_span = spec["wing_span"]
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * wing_span * 0.46, -L * 0.08, -0.02),
                (wing_span * 0.92, L * 0.38, 0.10), bevel=0.03, rot_euler=(0, 0, s * spec["sweep"]))
        add_box(bm_w, (s * wing_span * 0.90, 0.04, 0.03), (0.14, L * 0.48, 0.18), bevel=0.02)
        w_obj = make_mesh_obj(f"Wing_{'R' if s > 0 else 'L'}", bm_w, trim_mat, parent=root,
                              location=(s * W * 0.22, 0, 0))
        wings.append(w_obj)

    thrusters = []
    for tx in spec["thrusters"]:
        thrusters.append(_build_thruster(root, (tx * W, -L * 0.48, 0), 0.15, 0.7, glow_mat))

    _animate_ship(root, thrusters, wings, turret)
    export_glb(os.path.join(out_dir, f"{spec['id']}.glb"))


def build_drone(out_dir):
    reset_scene()
    root = make_empty("Drone_Iris")
    hull = mat_hull("#cbd5e1", "MAT_Primary", metallic=0.85, roughness=0.24)
    glow = mat_glow("#38bdf8", "MAT_Glow", strength=4.2)

    bm_body = bmesh.new()
    add_sphere(bm_body, (0, 0, 0), (0.28, 0.34, 0.18), subdivisions=2)
    add_cone(bm_body, (0, 0.1, 0), (0, 0.56, 0), 0.11, 0.02, segments=6)
    make_mesh_obj("DroneBody", bm_body, hull, parent=root)

    bm_ring = bmesh.new()
    add_ring(bm_ring, (0, 0, 0), radius=0.44, thick=0.045, segments=18, sides=5)
    ring_obj = make_mesh_obj("DroneRing", bm_ring, glow, parent=root)

    for f, rz, dz in [(1, 0.0, 0.0), (24, math.pi, 0.08), (48, TAU, 0.0)]:
        key_rot(ring_obj, f, (0, 0, rz))
        key_loc(root, f, (0, 0, dz))
    push_nla_action([root, ring_obj], "Idle")
    export_glb(os.path.join(out_dir, "drone_iris.glb"))


SHIP_SPECS = [
    {"id": "phoenix",   "len": 1.5, "width": 0.72,"height": 0.28, "wing_span": 0.78, "sweep": -0.35, "hull": "#94a3b8", "trim": "#475569", "cockpit": "#38bdf8", "glow": "#38bdf8", "thrusters": [0]},
    {"id": "liberator", "len": 1.8, "width": 0.92,"height": 0.34, "wing_span": 1.08, "sweep": -0.25, "hull": "#60a5fa", "trim": "#1e3a8a", "cockpit": "#bae6fd", "glow": "#60a5fa", "thrusters": [-0.22, 0.22]},
    {"id": "piranha",   "len": 1.9, "width": 0.86,"height": 0.30, "wing_span": 1.18, "sweep": 0.28,  "hull": "#34d399", "trim": "#065f46", "cockpit": "#a7f3d0", "glow": "#34d399", "thrusters": [-0.2, 0.2]},
    {"id": "vengeance", "len": 2.1, "width": 0.82,"height": 0.28, "wing_span": 1.28, "sweep": -0.45, "hull": "#a78bfa", "trim": "#4c1d95", "cockpit": "#fde047", "glow": "#c084fc", "thrusters": [-0.18, 0.18]},
    {"id": "bigboy",    "len": 2.2, "width": 1.26,"height": 0.48, "wing_span": 0.98, "sweep": -0.10, "hull": "#fb923c", "trim": "#7c2d12", "cockpit": "#fed7aa", "glow": "#f97316", "thrusters": [-0.36, 0.36], "twin_hull": True},
    {"id": "hecate",    "len": 2.3, "width": 1.18,"height": 0.46, "wing_span": 1.12, "sweep": 0.12,  "hull": "#f472b6", "trim": "#831843", "cockpit": "#fbcfe8", "glow": "#ec4899", "thrusters": [-0.3, 0, 0.3], "turrets": True},
    {"id": "goliath",   "len": 2.5, "width": 1.32,"height": 0.52, "wing_span": 1.48, "sweep": -0.20, "hull": "#e2e8f0", "trim": "#b91c1c", "cockpit": "#38bdf8", "glow": "#f59e0b", "thrusters": [-0.35, 0, 0.35], "twin_hull": True, "turrets": True},
    {"id": "citadel",   "len": 2.8, "width": 1.62,"height": 0.64, "wing_span": 1.38, "sweep": -0.08, "hull": "#fbbf24", "trim": "#451a03", "cockpit": "#7dd3fc", "glow": "#ef4444", "thrusters": [-0.45, -0.15, 0.15, 0.45], "twin_hull": True, "turrets": True},
]


def build_all_ships(base_dir):
    out_dir = os.path.join(base_dir, "ships")
    for spec in SHIP_SPECS:
        build_ship(spec, out_dir)
    build_drone(out_dir)
    print(f"[blender] Built {len(SHIP_SPECS) + 1} sculpted ship/drone models -> {out_dir}")
