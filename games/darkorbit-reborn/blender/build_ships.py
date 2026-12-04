"""Build 8 accurately sculpted, silhouette-distinct DarkOrbit ships + Iris drone."""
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
    for f, dz, s in [(1, 0.0, 0.88), (24, 0.07, 1.16), (48, 0.0, 0.88)]:
        key_loc(root, f, (0, 0, dz))
        for t in thrusters:
            key_scale(t, f, (1.0, s, 1.0))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, 0.0), (24, 0.03 * sign), (48, 0.0)]:
                key_rot(w, f, (0, 0, rz))
    if turret:
        for f, rz in [(1, -0.35), (24, 0.35), (48, -0.35)]:
            key_rot(turret, f, (0, 0, rz))
    push_nla_action(animated, "Idle")

    for f, s in [(1, 1.5), (12, 2.2), (24, 1.5)]:
        for t in thrusters:
            key_scale(t, f, (1.15, s, 1.15))
    push_nla_action(animated, "Boost")


def _thruster(parent, pos, r, length, glow_mat):
    bm = bmesh.new()
    add_cone(bm, (0, 0, 0), (0, -length, 0), r, 0.015, segments=10)
    return make_mesh_obj("Thruster", bm, glow_mat, parent=parent, location=pos)


def _mats(hull_hex, trim_hex, cockpit_hex, glow_hex):
    return (
        mat_hull(hull_hex, "MAT_Primary", metallic=0.78, roughness=0.30),
        mat_hull(trim_hex, "MAT_Accent", metallic=0.84, roughness=0.24),
        mat_hull("#1e293b", "MAT_DarkMetal", metallic=0.72, roughness=0.42),
        mat_glow(cockpit_hex, "MAT_Cockpit", strength=2.6),
        mat_glow(glow_hex, "MAT_Glow", strength=4.2),
    )


def build_phoenix(out_dir):
    reset_scene()
    root = make_empty("Ship_phoenix")
    hull, trim, dark, cock, glow = _mats("#cbd5e1", "#334155", "#38bdf8", "#38bdf8")

    bm = bmesh.new()
    add_cone(bm, (0, -0.7, 0), (0, 1.25, 0), 0.32, 0.03, segments=6)
    add_box(bm, (0, -0.15, 0.05), (0.42, 0.85, 0.24), bevel=0.04)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.28, 0.16), (0.14, 0.34, 0.12), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    bm_d = bmesh.new()
    add_cone(bm_d, (-0.18, 0.3, -0.02), (-0.18, 0.92, -0.02), 0.03, 0.015, segments=6)
    add_cone(bm_d, (0.18, 0.3, -0.02), (0.18, 0.92, -0.02), 0.03, 0.015, segments=6)
    make_mesh_obj("Cannons", bm_d, dark, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.42, -0.22, -0.02), (0.78, 0.42, 0.07), bevel=0.02, rot_euler=(0, 0, s * -0.42))
        add_box(bm_w, (s * 0.78, -0.32, 0.04), (0.08, 0.46, 0.18), bevel=0.02)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.18, 0, 0)))

    _animate_ship(root, [_thruster(root, (0, -0.72, 0), 0.14, 0.6, glow)], wings)
    export_glb(os.path.join(out_dir, "phoenix.glb"))


def build_liberator(out_dir):
    reset_scene()
    root = make_empty("Ship_liberator")
    hull, trim, dark, cock, glow = _mats("#60a5fa", "#1e3a8a", "#bae6fd", "#38bdf8")

    bm = bmesh.new()
    add_box(bm, (0, -0.05, 0), (0.58, 1.35, 0.30), bevel=0.06)
    for s in (-1, 1):
        add_cone(bm, (s * 0.24, 0.2, 0), (s * 0.24, 1.38, 0), 0.16, 0.03, segments=6)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.15, 0.18), (0.20, 0.34, 0.15), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    bm_d = bmesh.new()
    add_box(bm_d, (0, -0.35, 0.18), (0.34, 0.55, 0.12), bevel=0.03)
    make_mesh_obj("Spine", bm_d, dark, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.52, -0.15, -0.02), (0.95, 0.54, 0.08), bevel=0.02, rot_euler=(0, 0, s * -0.22))
        add_cone(bm_w, (s * 0.96, -0.35, 0), (s * 0.96, 0.45, 0), 0.08, 0.02, segments=6)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.25, 0, 0)))

    thr = [_thruster(root, (-0.26, -0.74, 0), 0.14, 0.65, glow), _thruster(root, (0.26, -0.74, 0), 0.14, 0.65, glow)]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "liberator.glb"))


def build_piranha(out_dir):
    reset_scene()
    root = make_empty("Ship_piranha")
    hull, trim, dark, cock, glow = _mats("#34d399", "#065f46", "#a7f3d0", "#10b981")

    bm = bmesh.new()
    add_cone(bm, (0, -0.82, 0), (0, 1.38, 0), 0.40, 0.04, segments=8)
    add_box(bm, (0, -0.1, 0), (0.55, 1.1, 0.28), bevel=0.05)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.35, 0.16), (0.16, 0.38, 0.12), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    # Forward-swept predatory wings!
    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.58, 0.12, -0.02), (1.15, 0.42, 0.08), bevel=0.02, rot_euler=(0, 0, s * 0.38))
        add_cone(bm_w, (s * 1.05, 0.15, 0), (s * 1.05, 0.98, 0), 0.09, 0.015, segments=6)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.24, -0.1, 0)))

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.42, -0.58, 0), (0.20, 0.56, 0.20), bevel=0.03)
    make_mesh_obj("Nacelles", bm_d, dark, parent=root)

    thr = [_thruster(root, (-0.42, -0.86, 0), 0.13, 0.72, glow), _thruster(root, (0.42, -0.86, 0), 0.13, 0.72, glow)]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "piranha.glb"))


def build_vengeance(out_dir):
    """Iconic razor-thin needle nose + swept twin delta wings."""
    reset_scene()
    root = make_empty("Ship_vengeance")
    hull, trim, dark, cock, glow = _mats("#a78bfa", "#3b0764", "#fde047", "#c084fc")

    bm = bmesh.new()
    add_cone(bm, (0, -0.85, 0), (0, 1.72, 0), 0.34, 0.02, segments=8)
    add_box(bm, (0, -0.25, 0), (0.48, 1.15, 0.24), bevel=0.05)
    add_box(bm, (0, 0.1, 0.13), (0.16, 1.05, 0.10), bevel=0.02)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.22, 0.16), (0.14, 0.42, 0.10), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.65, -0.35, -0.02), (1.35, 0.46, 0.06), bevel=0.02, rot_euler=(0, 0, s * -0.52))
        add_box(bm_w, (s * 1.18, -0.62, 0.02), (0.10, 0.68, 0.18), bevel=0.02)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.18, 0, 0)))

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_cone(bm_d, (s * 0.34, 0.1, -0.04), (s * 0.34, 1.02, -0.04), 0.045, 0.015, segments=6)
    make_mesh_obj("Blasters", bm_d, dark, parent=root)

    thr = [_thruster(root, (-0.18, -0.88, 0), 0.13, 0.85, glow), _thruster(root, (0.18, -0.88, 0), 0.13, 0.85, glow)]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "vengeance.glb"))


def build_bigboy(out_dir):
    """Bulky dual-hull armored cruiser."""
    reset_scene()
    root = make_empty("Ship_bigboy")
    hull, trim, dark, cock, glow = _mats("#fb923c", "#7c2d12", "#fed7aa", "#f97316")

    bm = bmesh.new()
    add_box(bm, (0, -0.1, 0), (0.85, 1.45, 0.46), bevel=0.07)
    for s in (-1, 1):
        add_box(bm, (s * 0.62, 0.08, -0.02), (0.44, 1.88, 0.42), bevel=0.06)
        add_cone(bm, (s * 0.62, 0.98, -0.02), (s * 0.62, 1.38, -0.02), 0.22, 0.06, segments=6)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_box(bm_c, (0, 0.32, 0.26), (0.44, 0.36, 0.18), bevel=0.04)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.62, -0.25, 0.24), (0.28, 0.85, 0.14), bevel=0.03)
    make_mesh_obj("ArmorPlates", bm_d, dark, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.35, -0.32, 0), (0.62, 0.58, 0.14), bevel=0.03, rot_euler=(0, 0, s * -0.15))
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.78, 0, 0)))

    thr = [_thruster(root, (-0.62, -0.92, 0), 0.20, 0.75, glow), _thruster(root, (0.62, -0.92, 0), 0.20, 0.75, glow)]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "bigboy.glb"))


def build_hecate(out_dir):
    """Hexagonal stealth cruiser with glowing dorsal core & rotating turret."""
    reset_scene()
    root = make_empty("Ship_hecate")
    hull, trim, dark, cock, glow = _mats("#f472b6", "#831843", "#fbcfe8", "#ec4899")

    bm = bmesh.new()
    add_cone(bm, (0, -0.9, 0), (0, 1.55, 0), 0.62, 0.08, segments=6)
    add_box(bm, (0, -0.1, 0), (1.05, 1.35, 0.40), bevel=0.08)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.42, 0.22), (0.24, 0.36, 0.14), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    bm_tur = bmesh.new()
    add_box(bm_tur, (0, 0, 0), (0.34, 0.38, 0.18), bevel=0.03)
    add_cone(bm_tur, (-0.09, 0.12, 0.02), (-0.09, 0.62, 0.02), 0.04, 0.02, segments=6)
    add_cone(bm_tur, (0.09, 0.12, 0.02), (0.09, 0.62, 0.02), 0.04, 0.02, segments=6)
    turret = make_mesh_obj("TopTurret", bm_tur, dark, parent=root, location=(0, -0.25, 0.28))

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.56, 0.05, -0.02), (1.08, 0.62, 0.12), bevel=0.03, rot_euler=(0, 0, s * 0.18))
        add_cone(bm_w, (s * 1.04, 0.1, 0), (s * 0.95, 1.15, 0), 0.14, 0.03, segments=6)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.42, -0.1, 0)))

    thr = [
        _thruster(root, (-0.42, -0.92, 0), 0.15, 0.72, glow),
        _thruster(root, (0.0, -0.95, 0), 0.18, 0.80, glow),
        _thruster(root, (0.42, -0.92, 0), 0.15, 0.72, glow),
    ]
    _animate_ship(root, thr, wings, turret)
    export_glb(os.path.join(out_dir, "hecate.glb"))


def build_goliath(out_dir):
    """Iconic DarkOrbit Goliath flagship: sculpted pincer prow, wide double-tiered wings, 3 thrusters."""
    reset_scene()
    root = make_empty("Ship_goliath")
    hull, trim, dark, cock, glow = _mats("#e2e8f0", "#b91c1c", "#38bdf8", "#f59e0b")

    bm = bmesh.new()
    # Sculpted central fuselage + armored dorsal crest
    add_box(bm, (0, -0.15, 0), (1.02, 1.72, 0.48), bevel=0.08)
    add_cone(bm, (0, 0.35, 0), (0, 1.55, 0), 0.44, 0.08, segments=8)
    add_box(bm, (0, -0.25, 0.28), (0.48, 1.15, 0.22), bevel=0.05)
    # Iconic Goliath forward pincer horns
    for s in (-1, 1):
        add_box(bm, (s * 0.56, 0.62, -0.02), (0.30, 1.25, 0.28), bevel=0.05)
        add_cone(bm, (s * 0.56, 1.18, -0.02), (s * 0.42, 1.82, -0.02), 0.16, 0.025, segments=6)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.42, 0.28), (0.24, 0.42, 0.16), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cock, parent=root)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.85, 0.15, -0.04), (0.22, 0.92, 0.16), bevel=0.03)
        add_cone(bm_d, (s * 0.85, 0.58, -0.04), (s * 0.85, 1.18, -0.04), 0.06, 0.02, segments=6)
    make_mesh_obj("LaserPods", bm_d, dark, parent=root)

    bm_tur = bmesh.new()
    add_box(bm_tur, (0, 0, 0), (0.36, 0.40, 0.18), bevel=0.03)
    add_cone(bm_tur, (-0.10, 0.15, 0.02), (-0.10, 0.65, 0.02), 0.045, 0.02, segments=6)
    add_cone(bm_tur, (0.10, 0.15, 0.02), (0.10, 0.65, 0.02), 0.045, 0.02, segments=6)
    turret = make_mesh_obj("TopTurret", bm_tur, trim, parent=root, location=(0, -0.35, 0.44))

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.72, -0.18, -0.03), (1.42, 0.78, 0.12), bevel=0.03, rot_euler=(0, 0, s * -0.18))
        add_box(bm_w, (s * 1.38, -0.10, 0.04), (0.20, 1.05, 0.24), bevel=0.03)
        add_cone(bm_w, (s * 1.38, 0.40, 0.04), (s * 1.38, 0.92, 0.04), 0.09, 0.02, segments=6)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.42, 0, 0)))

    thr = [
        _thruster(root, (-0.52, -1.04, 0), 0.18, 0.85, glow),
        _thruster(root, (0.0, -1.08, 0), 0.22, 0.95, glow),
        _thruster(root, (0.52, -1.04, 0), 0.18, 0.85, glow),
    ]
    _animate_ship(root, thr, wings, turret)
    export_glb(os.path.join(out_dir, "goliath.glb"))


def build_citadel(out_dir):
    """Massive triple-hull dreadnought fortress with twin turrets & 4 heavy engines."""
    reset_scene()
    root = make_empty("Ship_citadel")
    hull, trim, dark, cock, glow = _mats("#fbbf24", "#451a03", "#7dd3fc", "#ef4444")

    bm = bmesh.new()
    add_box(bm, (0, -0.1, 0), (1.35, 2.35, 0.62), bevel=0.09)
    add_box(bm, (0, -0.35, 0.42), (0.78, 1.25, 0.34), bevel=0.06)
    for s in (-1, 1):
        add_box(bm, (s * 0.96, 0.12, -0.04), (0.56, 2.45, 0.54), bevel=0.07)
        add_cone(bm, (s * 0.96, 1.30, -0.04), (s * 0.82, 1.88, -0.04), 0.28, 0.06, segments=6)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    bm_c = bmesh.new()
    add_box(bm_c, (0, 0.18, 0.56), (0.54, 0.32, 0.18), bevel=0.03)
    make_mesh_obj("Bridge", bm_c, cock, parent=root)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 1.28, -0.15, 0.05), (0.18, 1.75, 0.42), bevel=0.04)
    make_mesh_obj("ShieldPlates", bm_d, dark, parent=root)

    bm_tur = bmesh.new()
    add_box(bm_tur, (0, 0, 0), (0.48, 0.52, 0.24), bevel=0.04)
    add_cone(bm_tur, (-0.14, 0.20, 0.04), (-0.14, 0.85, 0.04), 0.06, 0.025, segments=6)
    add_cone(bm_tur, (0.14, 0.20, 0.04), (0.14, 0.85, 0.04), 0.06, 0.025, segments=6)
    turret = make_mesh_obj("MainTurret", bm_tur, trim, parent=root, location=(0, 0.68, 0.38))

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.45, -0.35, -0.02), (0.85, 1.15, 0.18), bevel=0.04, rot_euler=(0, 0, s * -0.10))
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 1.15, 0, 0)))

    thr = [
        _thruster(root, (-0.96, -1.24, 0), 0.22, 0.90, glow),
        _thruster(root, (-0.34, -1.28, 0), 0.22, 0.95, glow),
        _thruster(root, (0.34, -1.28, 0), 0.22, 0.95, glow),
        _thruster(root, (0.96, -1.24, 0), 0.22, 0.90, glow),
    ]
    _animate_ship(root, thr, wings, turret)
    export_glb(os.path.join(out_dir, "citadel.glb"))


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
    {"id": "phoenix"}, {"id": "liberator"}, {"id": "piranha"}, {"id": "vengeance"},
    {"id": "bigboy"}, {"id": "hecate"}, {"id": "goliath"}, {"id": "citadel"},
]


def build_all_ships(base_dir):
    out_dir = os.path.join(base_dir, "ships")
    build_phoenix(out_dir)
    build_liberator(out_dir)
    build_piranha(out_dir)
    build_vengeance(out_dir)
    build_bigboy(out_dir)
    build_hecate(out_dir)
    build_goliath(out_dir)
    build_citadel(out_dir)
    build_drone(out_dir)
    print(f"[blender] Built 8 accurately sculpted unique ships + Iris drone -> {out_dir}")
