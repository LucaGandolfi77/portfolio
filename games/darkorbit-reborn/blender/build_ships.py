"""Build 8 animated player ships + orbiting Iris drone as .glb files."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def _animate_ship(root, thrusters, wings=None):
    """Create Idle (hover + thruster pulse) and Boost (flare + wing sweep) NLA clips."""
    animated = [root] + thrusters + (wings or [])

    # Clip 1: Idle (frames 1..48)
    for f, dz, s in [(1, 0.0, 0.9), (24, 0.08, 1.15), (48, 0.0, 0.9)]:
        key_loc(root, f, (0, 0, dz))
        for t in thrusters:
            key_scale(t, f, (1.0, s, 1.0))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, 0.0), (24, 0.04 * sign), (48, 0.0)]:
                key_rot(w, f, (0, 0, rz))
    push_nla_action(animated, "Idle")

    # Clip 2: Boost (frames 1..24)
    for f, s in [(1, 1.5), (12, 2.2), (24, 1.5)]:
        for t in thrusters:
            key_scale(t, f, (1.15, s, 1.15))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, -0.18 * sign), (12, -0.22 * sign), (24, -0.18 * sign)]:
                key_rot(w, f, (0, 0, rz))
    push_nla_action(animated, "Boost")


def _build_thruster(parent, pos, r, length, glow_mat):
    bm = bmesh.new()
    add_cone(bm, (0, 0, 0), (0, -length, 0), r, 0.02, segments=8)
    return make_mesh_obj("Thruster", bm, glow_mat, parent=parent, location=pos)


def build_ship(spec, out_dir):
    reset_scene()
    root = make_empty(f"Ship_{spec['id']}")
    hull_mat = mat_hull(spec["hull"], f"Hull_{spec['id']}")
    trim_mat = mat_hull(spec["trim"], f"Trim_{spec['id']}", metallic=0.8, roughness=0.25)
    cockpit_mat = mat_glow(spec["cockpit"], f"Cockpit_{spec['id']}", strength=2.2)
    glow_mat = mat_glow(spec["glow"], f"Glow_{spec['id']}", strength=3.8)

    # Fuselage
    bm_hull = bmesh.new()
    L = spec["len"]
    W = spec["width"]
    H = spec["height"]
    add_cone(bm_hull, (0, -L * 0.45, 0), (0, L * 0.65, 0), W * 0.34, W * 0.06, segments=6)
    add_box(bm_hull, (0, -L * 0.1, 0), (W * 0.52, L * 0.55, H), bevel=0.05)
    if spec.get("twin_hull"):
        for s in (-1, 1):
            add_box(bm_hull, (s * W * 0.42, 0.05, -0.04), (W * 0.24, L * 0.85, H * 0.85), bevel=0.04)
    if spec.get("turrets"):
        for s in (-1, 1):
            add_box(bm_hull, (s * W * 0.35, L * 0.12, H * 0.55), (0.22, 0.38, 0.16), bevel=0.03)
    make_mesh_obj("Fuselage", bm_hull, hull_mat, parent=root)

    # Cockpit
    bm_cock = bmesh.new()
    add_sphere(bm_cock, (0, L * 0.15, H * 0.48), (W * 0.16, L * 0.22, H * 0.42), subdivisions=2)
    make_mesh_obj("Cockpit", bm_cock, cockpit_mat, parent=root)

    # Wings (animated pivots)
    wings = []
    wing_span = spec["wing_span"]
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * wing_span * 0.45, -L * 0.1, -0.02),
                (wing_span * 0.9, L * 0.36, 0.09), bevel=0.02, rot_euler=(0, 0, s * spec["sweep"]))
        add_box(bm_w, (s * wing_span * 0.88, 0.05, 0.02),
                (0.12, L * 0.45, 0.16), bevel=0.02)
        w_obj = make_mesh_obj(f"Wing_{'R' if s > 0 else 'L'}", bm_w, trim_mat, parent=root,
                              location=(s * W * 0.22, 0, 0))
        wings.append(w_obj)

    # Thrusters
    thrusters = []
    for tx in spec["thrusters"]:
        thrusters.append(_build_thruster(root, (tx * W, -L * 0.45, 0), 0.14, 0.65, glow_mat))

    _animate_ship(root, thrusters, wings)
    export_glb(os.path.join(out_dir, f"{spec['id']}.glb"))


def build_drone(out_dir):
    reset_scene()
    root = make_empty("Drone_Iris")
    hull = mat_hull("#cbd5e1", "DroneHull", metallic=0.8, roughness=0.25)
    glow = mat_glow("#38bdf8", "DroneGlow", strength=4.0)

    bm_body = bmesh.new()
    add_sphere(bm_body, (0, 0, 0), (0.28, 0.32, 0.18), subdivisions=2)
    add_cone(bm_body, (0, 0.1, 0), (0, 0.52, 0), 0.1, 0.02, segments=6)
    make_mesh_obj("DroneBody", bm_body, hull, parent=root)

    bm_ring = bmesh.new()
    add_ring(bm_ring, (0, 0, 0), radius=0.42, thick=0.04, segments=16, sides=5)
    ring_obj = make_mesh_obj("DroneRing", bm_ring, glow, parent=root)

    for f, rz, dz in [(1, 0.0, 0.0), (24, math.pi, 0.08), (48, TAU, 0.0)]:
        key_rot(ring_obj, f, (0, 0, rz))
        key_loc(root, f, (0, 0, dz))
    push_nla_action([root, ring_obj], "Idle")
    export_glb(os.path.join(out_dir, "drone_iris.glb"))


SHIP_SPECS = [
    {"id": "phoenix",   "len": 1.5, "width": 0.7, "height": 0.28, "wing_span": 0.75, "sweep": -0.35, "hull": "#94a3b8", "trim": "#475569", "cockpit": "#38bdf8", "glow": "#38bdf8", "thrusters": [0]},
    {"id": "liberator", "len": 1.8, "width": 0.9, "height": 0.34, "wing_span": 1.05, "sweep": -0.25, "hull": "#60a5fa", "trim": "#1e3a8a", "cockpit": "#bae6fd", "glow": "#60a5fa", "thrusters": [-0.22, 0.22]},
    {"id": "piranha",   "len": 1.9, "width": 0.85,"height": 0.30, "wing_span": 1.15, "sweep": 0.28,  "hull": "#34d399", "trim": "#065f46", "cockpit": "#a7f3d0", "glow": "#34d399", "thrusters": [-0.2, 0.2]},
    {"id": "vengeance", "len": 2.1, "width": 0.80,"height": 0.28, "wing_span": 1.25, "sweep": -0.45, "hull": "#a78bfa", "trim": "#4c1d95", "cockpit": "#fde047", "glow": "#c084fc", "thrusters": [-0.18, 0.18]},
    {"id": "bigboy",    "len": 2.2, "width": 1.25,"height": 0.48, "wing_span": 0.95, "sweep": -0.10, "hull": "#fb923c", "trim": "#7c2d12", "cockpit": "#fed7aa", "glow": "#f97316", "thrusters": [-0.36, 0.36], "twin_hull": True},
    {"id": "hecate",    "len": 2.3, "width": 1.15,"height": 0.45, "wing_span": 1.10, "sweep": 0.12,  "hull": "#f472b6", "trim": "#831843", "cockpit": "#fbcfe8", "glow": "#ec4899", "thrusters": [-0.3, 0, 0.3]},
    {"id": "goliath",   "len": 2.5, "width": 1.30,"height": 0.50, "wing_span": 1.45, "sweep": -0.20, "hull": "#e2e8f0", "trim": "#b91c1c", "cockpit": "#38bdf8", "glow": "#f59e0b", "thrusters": [-0.35, 0, 0.35], "twin_hull": True},
    {"id": "citadel",   "len": 2.8, "width": 1.60,"height": 0.62, "wing_span": 1.35, "sweep": -0.08, "hull": "#fbbf24", "trim": "#451a03", "cockpit": "#7dd3fc", "glow": "#ef4444", "thrusters": [-0.45, -0.15, 0.15, 0.45], "twin_hull": True, "turrets": True},
]


def build_all_ships(base_dir):
    out_dir = os.path.join(base_dir, "ships")
    for spec in SHIP_SPECS:
        build_ship(spec, out_dir)
    build_drone(out_dir)
    print(f"[blender] Built {len(SHIP_SPECS) + 1} ship/drone models -> {out_dir}")
