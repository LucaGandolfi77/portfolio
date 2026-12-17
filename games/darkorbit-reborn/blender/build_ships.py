"""Build 8 richly sculpted, high-detail DarkOrbit ships + Iris drone with layered armor,
recessed metallic canopy frames, cowled plasma thrusters, laser housings & nav lights."""
import math
import os
import sys
import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def _animate_ship(root, thrusters, wings=None, turret=None):
    animated = [root] + thrusters + (wings or []) + ([turret] if turret else [])
    for f, dz, s in [(1, 0.0, 0.88), (24, 0.06, 1.15), (48, 0.0, 0.88)]:
        key_loc(root, f, (0, 0, dz))
        for t in thrusters:
            key_scale(t, f, (1.0, s, 1.0))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, 0.0), (24, 0.022 * sign), (48, 0.0)]:
                key_rot(w, f, (0, 0, rz))
    if turret:
        for f, rz in [(1, -0.35), (24, 0.35), (48, -0.35)]:
            key_rot(turret, f, (0, 0, rz))
    push_nla_action(animated, "Idle")

    for f, s in [(1, 1.45), (12, 2.15), (24, 1.45)]:
        for t in thrusters:
            key_scale(t, f, (1.12, s, 1.12))
    push_nla_action(animated, "Boost")


def _engine_assembly(parent, pos, r, length, dark_mat, glow_mat, idx=0):
    """Armored metallic engine cowling + plasma ring + animated thruster plume."""
    bm_c = bmesh.new()
    add_cone(bm_c, (0, 0.24, 0), (0, -0.08, 0), r * 1.38, r * 1.15, segments=12)
    add_ring(bm_c, (0, -0.06, 0), radius=r * 1.05, thick=r * 0.18, segments=14, sides=6, axis="Y")
    make_mesh_obj(f"Cowling_{idx}", bm_c, dark_mat, parent=parent, location=pos)

    bm_t = bmesh.new()
    add_cone(bm_t, (0, -0.04, 0), (0, -length, 0), r * 0.88, 0.015, segments=12)
    return make_mesh_obj(f"Thruster_{idx}", bm_t, glow_mat, parent=parent, location=pos)


def _cockpit_assembly(parent, loc, scale, cock_mat, frame_mat):
    """Recessed glossy canopy surrounded by sculpted metallic frame & nose sensor."""
    bm_f = bmesh.new()
    add_sphere(bm_f, (0, -0.02, -0.025), (scale[0] * 1.24, scale[1] * 1.16, scale[2] * 0.92), subdivisions=2)
    make_mesh_obj("CanopyFrame", bm_f, frame_mat, parent=parent, location=loc)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0, 0.015), scale, subdivisions=3)
    make_mesh_obj("Cockpit", bm_c, cock_mat, parent=parent, location=loc)


def _nav_lights(parent, x_off, y_off, z_off=0.06, r=0.055):
    """Subtle red (port) and green (starboard) wingtip navigation beacons."""
    red_mat = mat_glow("#ef4444", "MAT_NavRed", strength=2.6)
    grn_mat = mat_glow("#22c55e", "MAT_NavGreen", strength=2.6)
    bm_l = bmesh.new()
    add_sphere(bm_l, (-x_off, y_off, z_off), (r, r, r), subdivisions=2)
    make_mesh_obj("NavPort", bm_l, red_mat, parent=parent)
    bm_r = bmesh.new()
    add_sphere(bm_r, (x_off, y_off, z_off), (r, r, r), subdivisions=2)
    make_mesh_obj("NavStbd", bm_r, grn_mat, parent=parent)


def _mats(hull_hex, trim_hex, cockpit_hex, glow_hex):
    return (
        mat_hull(hull_hex, "MAT_Primary", metallic=0.84, roughness=0.24),
        mat_hull(trim_hex, "MAT_Accent", metallic=0.86, roughness=0.22),
        mat_hull("#0f172a", "MAT_DarkMetal", metallic=0.80, roughness=0.36),
        mat_glow(cockpit_hex, "MAT_Cockpit", strength=2.2),
        mat_glow(glow_hex, "MAT_Glow", strength=3.2),
    )


def build_phoenix(out_dir):
    reset_scene()
    root = make_empty("Ship_phoenix")
    hull, trim, dark, cock, glow = _mats("#dce4f0", "#334155", "#38bdf8", "#38bdf8")

    bm = bmesh.new()
    add_cone(bm, (0, -0.74, 0), (0, 1.32, 0), 0.34, 0.025, segments=12)
    add_box(bm, (0, -0.15, 0.04), (0.46, 0.92, 0.24), bevel=0.05)
    add_box(bm, (0, -0.25, 0.16), (0.14, 0.72, 0.14), bevel=0.03)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.28, 0.17), (0.14, 0.34, 0.11), cock, dark)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.24, 0.25, -0.02), (0.09, 0.42, 0.09), bevel=0.02)
        add_cone(bm_d, (s * 0.24, 0.44, -0.02), (s * 0.24, 1.02, -0.02), 0.032, 0.012, segments=8)
        add_box(bm_d, (s * 0.28, -0.35, 0.08), (0.12, 0.32, 0.08), bevel=0.02)
    make_mesh_obj("Cannons", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    add_box(bm_g, (0, -0.08, 0.23), (0.05, 0.54, 0.03), bevel=0.008)
    make_mesh_obj("AccentStrip", bm_g, glow, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.46, -0.22, -0.02), (0.86, 0.44, 0.07), bevel=0.02, rot_euler=(0, 0, s * -0.44))
        add_box(bm_w, (s * 0.84, -0.34, 0.04), (0.09, 0.52, 0.20), bevel=0.02)
        add_cone(bm_w, (s * 0.84, -0.08, 0.04), (s * 0.84, 0.28, 0.04), 0.045, 0.012, segments=8)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.18, 0, 0)))

    _nav_lights(root, 1.02, -0.34, 0.10)
    _animate_ship(root, [_engine_assembly(root, (0, -0.74, 0), 0.14, 0.56, dark, glow, 0)], wings)
    export_glb(os.path.join(out_dir, "phoenix.glb"))


def build_liberator(out_dir):
    reset_scene()
    root = make_empty("Ship_liberator")
    hull, trim, dark, cock, glow = _mats("#60a5fa", "#1e3a8a", "#bae6fd", "#38bdf8")

    bm = bmesh.new()
    add_box(bm, (0, -0.08, 0), (0.64, 1.38, 0.30), bevel=0.07)
    add_cone(bm, (0, 0.45, 0.02), (0, 1.30, 0.02), 0.28, 0.05, segments=12)
    for s in (-1, 1):
        add_cone(bm, (s * 0.28, 0.18, -0.01), (s * 0.28, 1.46, -0.01), 0.16, 0.025, segments=10)
        add_box(bm, (s * 0.30, -0.32, 0.12), (0.16, 0.62, 0.12), bevel=0.03)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.18, 0.19), (0.20, 0.36, 0.13), cock, dark)

    bm_d = bmesh.new()
    add_box(bm_d, (0, -0.38, 0.18), (0.36, 0.64, 0.12), bevel=0.03)
    for s in (-1, 1):
        add_box(bm_d, (s * 0.58, 0.12, -0.03), (0.14, 0.56, 0.10), bevel=0.02)
        add_cone(bm_d, (s * 0.58, 0.38, -0.03), (s * 0.58, 0.88, -0.03), 0.04, 0.015, segments=8)
    make_mesh_obj("Spine", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_box(bm_g, (s * 0.28, 0.42, 0.10), (0.04, 0.46, 0.03), bevel=0.008)
    make_mesh_obj("GlowTrim", bm_g, glow, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.55, -0.15, -0.02), (1.02, 0.56, 0.08), bevel=0.025, rot_euler=(0, 0, s * -0.24))
        add_box(bm_w, (s * 1.02, -0.16, 0.03), (0.12, 0.68, 0.16), bevel=0.025)
        add_cone(bm_w, (s * 1.02, 0.18, 0.03), (s * 1.02, 0.68, 0.03), 0.06, 0.016, segments=8)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.25, 0, 0)))

    _nav_lights(root, 1.28, -0.16, 0.10)
    thr = [
        _engine_assembly(root, (-0.28, -0.76, 0), 0.14, 0.62, dark, glow, 0),
        _engine_assembly(root, (0.28, -0.76, 0), 0.14, 0.62, dark, glow, 1),
    ]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "liberator.glb"))


def build_piranha(out_dir):
    reset_scene()
    root = make_empty("Ship_piranha")
    hull, trim, dark, cock, glow = _mats("#34d399", "#065f46", "#a7f3d0", "#10b981")

    bm = bmesh.new()
    add_cone(bm, (0, -0.84, 0), (0, 1.48, 0), 0.40, 0.03, segments=12)
    add_box(bm, (0, -0.12, 0), (0.58, 1.15, 0.28), bevel=0.06)
    add_box(bm, (0, -0.35, 0.18), (0.14, 0.68, 0.16), bevel=0.03)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.34, 0.17), (0.17, 0.40, 0.11), cock, dark)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.62, 0.14, -0.02), (1.22, 0.44, 0.08), bevel=0.025, rot_euler=(0, 0, s * 0.40))
        add_box(bm_w, (s * 1.08, 0.32, 0.02), (0.14, 0.65, 0.14), bevel=0.025)
        add_cone(bm_w, (s * 1.08, 0.62, 0.02), (s * 1.08, 1.16, 0.02), 0.075, 0.015, segments=10)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.24, -0.1, 0)))

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.44, -0.58, 0), (0.24, 0.64, 0.22), bevel=0.035)
        add_box(bm_d, (s * 0.34, 0.25, 0.09), (0.10, 0.42, 0.06), bevel=0.015)
    make_mesh_obj("Nacelles", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_box(bm_g, (s * 0.44, -0.34, 0.12), (0.06, 0.44, 0.03), bevel=0.008)
    make_mesh_obj("GlowVents", bm_g, glow, parent=root)

    _nav_lights(root, 1.32, 0.25, 0.09)
    thr = [
        _engine_assembly(root, (-0.44, -0.90, 0), 0.14, 0.70, dark, glow, 0),
        _engine_assembly(root, (0.44, -0.90, 0), 0.14, 0.70, dark, glow, 1),
    ]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "piranha.glb"))


def build_vengeance(out_dir):
    """Iconic razor-thin interceptor: elongated needle prow, swept twin delta blades, armored intakes."""
    reset_scene()
    root = make_empty("Ship_vengeance")
    hull, trim, dark, cock, glow = _mats("#a78bfa", "#3b0764", "#fde047", "#c084fc")

    bm = bmesh.new()
    add_cone(bm, (0, -0.88, 0), (0, 1.82, 0), 0.36, 0.02, segments=14)
    add_box(bm, (0, -0.26, 0), (0.54, 1.22, 0.25), bevel=0.06)
    add_box(bm, (0, 0.12, 0.14), (0.16, 1.18, 0.11), bevel=0.025)
    for s in (-1, 1):
        add_box(bm, (s * 0.32, -0.36, 0.04), (0.20, 0.76, 0.18), bevel=0.035)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.26, 0.18), (0.14, 0.44, 0.10), cock, dark)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.68, -0.36, -0.02), (1.42, 0.48, 0.065), bevel=0.02, rot_euler=(0, 0, s * -0.52))
        add_box(bm_w, (s * 0.44, -0.05, 0.01), (0.64, 0.26, 0.05), bevel=0.015, rot_euler=(0, 0, s * -0.32))
        add_box(bm_w, (s * 1.24, -0.64, 0.02), (0.11, 0.78, 0.20), bevel=0.025)
        add_cone(bm_w, (s * 1.24, -0.26, 0.02), (s * 1.24, 0.28, 0.02), 0.055, 0.012, segments=8)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.18, 0, 0)))

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.36, 0.15, -0.04), (0.11, 0.56, 0.09), bevel=0.02)
        add_cone(bm_d, (s * 0.36, 0.42, -0.04), (s * 0.36, 1.12, -0.04), 0.045, 0.014, segments=8)
    make_mesh_obj("Blasters", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_box(bm_g, (s * 0.32, -0.32, 0.14), (0.045, 0.58, 0.03), bevel=0.008)
    make_mesh_obj("PlasmaStrips", bm_g, glow, parent=root)

    _nav_lights(root, 1.42, -0.64, 0.11)
    thr = [
        _engine_assembly(root, (-0.22, -0.92, 0), 0.13, 0.80, dark, glow, 0),
        _engine_assembly(root, (0.22, -0.92, 0), 0.13, 0.80, dark, glow, 1),
    ]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "vengeance.glb"))


def build_bigboy(out_dir):
    """Heavy dual-catamaran armored battlecruiser with layered plating."""
    reset_scene()
    root = make_empty("Ship_bigboy")
    hull, trim, dark, cock, glow = _mats("#fb923c", "#7c2d12", "#fed7aa", "#f97316")

    bm = bmesh.new()
    add_box(bm, (0, -0.10, 0), (0.90, 1.50, 0.46), bevel=0.07)
    for s in (-1, 1):
        add_box(bm, (s * 0.65, 0.08, -0.02), (0.48, 1.94, 0.42), bevel=0.065)
        add_cone(bm, (s * 0.65, 1.00, -0.02), (s * 0.65, 1.48, -0.02), 0.23, 0.055, segments=10)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.34, 0.28), (0.28, 0.24, 0.14), cock, dark)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.65, -0.25, 0.23), (0.30, 0.92, 0.12), bevel=0.03)
        add_box(bm_d, (s * 0.65, 0.56, 0.19), (0.22, 0.45, 0.08), bevel=0.02)
        add_cone(bm_d, (s * 0.92, 0.32, 0.0), (s * 0.92, 1.05, 0.0), 0.055, 0.018, segments=8)
    make_mesh_obj("ArmorPlates", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_box(bm_g, (s * 0.65, -0.22, 0.30), (0.06, 0.62, 0.03), bevel=0.008)
    make_mesh_obj("GlowVents", bm_g, glow, parent=root)

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.38, -0.32, 0), (0.68, 0.64, 0.14), bevel=0.03, rot_euler=(0, 0, s * -0.16))
        add_box(bm_w, (s * 0.72, -0.35, 0.04), (0.12, 0.74, 0.22), bevel=0.025)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.78, 0, 0)))

    _nav_lights(root, 1.50, -0.35, 0.13)
    thr = [
        _engine_assembly(root, (-0.65, -0.96, 0), 0.20, 0.72, dark, glow, 0),
        _engine_assembly(root, (0.65, -0.96, 0), 0.20, 0.72, dark, glow, 1),
    ]
    _animate_ship(root, thr, wings)
    export_glb(os.path.join(out_dir, "bigboy.glb"))


def build_hecate(out_dir):
    """Angular stealth assault cruiser with glowing dorsal core & rotating twin turret."""
    reset_scene()
    root = make_empty("Ship_hecate")
    hull, trim, dark, cock, glow = _mats("#f472b6", "#831843", "#fbcfe8", "#ec4899")

    bm = bmesh.new()
    add_cone(bm, (0, -0.92, 0), (0, 1.62, 0), 0.64, 0.06, segments=10)
    add_box(bm, (0, -0.10, 0), (1.08, 1.40, 0.40), bevel=0.08)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.45, 0.23), (0.24, 0.38, 0.13), cock, dark)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.56, -0.28, 0.16), (0.24, 0.82, 0.12), bevel=0.03)
    make_mesh_obj("HullArmor", bm_d, dark, parent=root)

    bm_tur = bmesh.new()
    add_box(bm_tur, (0, 0, 0), (0.36, 0.40, 0.18), bevel=0.035)
    add_cone(bm_tur, (-0.09, 0.14, 0.02), (-0.09, 0.68, 0.02), 0.042, 0.018, segments=8)
    add_cone(bm_tur, (0.09, 0.14, 0.02), (0.09, 0.68, 0.02), 0.042, 0.018, segments=8)
    turret = make_mesh_obj("TopTurret", bm_tur, dark, parent=root, location=(0, -0.25, 0.28))

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.58, 0.05, -0.02), (1.14, 0.66, 0.12), bevel=0.03, rot_euler=(0, 0, s * 0.18))
        add_box(bm_w, (s * 1.06, 0.18, 0.02), (0.18, 0.84, 0.16), bevel=0.03)
        add_cone(bm_w, (s * 1.06, 0.58, 0.02), (s * 0.98, 1.24, 0.02), 0.11, 0.022, segments=10)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.42, -0.1, 0)))

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_box(bm_g, (s * 0.56, -0.25, 0.23), (0.05, 0.58, 0.03), bevel=0.008)
    make_mesh_obj("GlowLines", bm_g, glow, parent=root)

    _nav_lights(root, 1.48, 0.16, 0.10)
    thr = [
        _engine_assembly(root, (-0.44, -0.96, 0), 0.15, 0.68, dark, glow, 0),
        _engine_assembly(root, (0.0, -0.99, 0), 0.18, 0.78, dark, glow, 1),
        _engine_assembly(root, (0.44, -0.96, 0), 0.15, 0.68, dark, glow, 2),
    ]
    _animate_ship(root, thr, wings, turret)
    export_glb(os.path.join(out_dir, "hecate.glb"))


def build_goliath(out_dir):
    """Iconic DarkOrbit Goliath flagship: sculpted twin pincers, curved double-tiered gull-wings,
    recessed armored plates, dorsal turret, plasma vents & 3 cowled heavy engines."""
    reset_scene()
    root = make_empty("Ship_goliath")
    hull, trim, dark, cock, glow = _mats("#e2e8f0", "#b91c1c", "#38bdf8", "#f59e0b")

    bm = bmesh.new()
    add_box(bm, (0, -0.14, 0), (1.06, 1.78, 0.48), bevel=0.09)
    add_cone(bm, (0, 0.35, 0.02), (0, 1.66, 0.02), 0.46, 0.07, segments=14)
    add_box(bm, (0, -0.24, 0.28), (0.52, 1.24, 0.22), bevel=0.05)
    # Iconic sculpted Goliath forward pincer mandibles
    for s in (-1, 1):
        add_box(bm, (s * 0.58, 0.62, -0.02), (0.34, 1.32, 0.28), bevel=0.06)
        add_cone(bm, (s * 0.58, 1.22, -0.02), (s * 0.42, 1.94, -0.02), 0.17, 0.022, segments=12)
        add_box(bm, (s * 0.46, -0.68, 0.14), (0.28, 0.52, 0.18), bevel=0.04)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.46, 0.30), (0.25, 0.44, 0.15), cock, dark)

    bm_d = bmesh.new()
    # Recessed dark titanium weapon pods, intake vents & wing root ribs
    for s in (-1, 1):
        add_box(bm_d, (s * 0.88, 0.16, -0.03), (0.24, 1.02, 0.16), bevel=0.035)
        add_cone(bm_d, (s * 0.88, 0.64, -0.03), (s * 0.88, 1.32, -0.03), 0.062, 0.018, segments=10)
        add_box(bm_d, (s * 0.58, 0.52, 0.14), (0.16, 0.72, 0.06), bevel=0.015)
        add_box(bm_d, (s * 0.38, -0.58, 0.28), (0.16, 0.58, 0.08), bevel=0.02)
    make_mesh_obj("LaserPods", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    # Glowing plasma reactor intake lines along pincers & wing roots
    for s in (-1, 1):
        add_box(bm_g, (s * 0.58, 0.68, 0.17), (0.045, 0.62, 0.025), bevel=0.008)
        add_box(bm_g, (s * 1.12, -0.18, 0.06), (0.05, 0.54, 0.03), bevel=0.008)
    make_mesh_obj("PlasmaTrim", bm_g, glow, parent=root)

    bm_tur = bmesh.new()
    add_box(bm_tur, (0, 0, 0), (0.38, 0.44, 0.18), bevel=0.04)
    add_cone(bm_tur, (-0.10, 0.16, 0.02), (-0.10, 0.72, 0.02), 0.045, 0.018, segments=8)
    add_cone(bm_tur, (0.10, 0.16, 0.02), (0.10, 0.72, 0.02), 0.045, 0.018, segments=8)
    turret = make_mesh_obj("TopTurret", bm_tur, trim, parent=root, location=(0, -0.34, 0.44))

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        # Swept double-tiered Goliath gull-wing + heavy armored wingtip laser pod
        add_box(bm_w, (s * 0.74, -0.18, -0.03), (1.48, 0.82, 0.12), bevel=0.035, rot_euler=(0, 0, s * -0.20))
        add_box(bm_w, (s * 0.56, -0.04, 0.06), (0.86, 0.46, 0.08), bevel=0.025, rot_euler=(0, 0, s * -0.14))
        add_box(bm_w, (s * 1.44, -0.12, 0.04), (0.22, 1.16, 0.25), bevel=0.04)
        add_cone(bm_w, (s * 1.44, 0.44, 0.04), (s * 1.44, 1.06, 0.04), 0.095, 0.02, segments=10)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 0.42, 0, 0)))

    _nav_lights(root, 1.88, -0.12, 0.16, 0.065)
    thr = [
        _engine_assembly(root, (-0.54, -1.06, 0), 0.18, 0.82, dark, glow, 0),
        _engine_assembly(root, (0.0, -1.10, 0), 0.22, 0.92, dark, glow, 1),
        _engine_assembly(root, (0.54, -1.06, 0), 0.18, 0.82, dark, glow, 2),
    ]
    _animate_ship(root, thr, wings, turret)
    export_glb(os.path.join(out_dir, "goliath.glb"))


def build_citadel(out_dir):
    """Massive triple-hull armored fortress with side shield emitters, heavy twin turret & 4 cowled engines."""
    reset_scene()
    root = make_empty("Ship_citadel")
    hull, trim, dark, cock, glow = _mats("#fbbf24", "#451a03", "#7dd3fc", "#ef4444")

    bm = bmesh.new()
    add_box(bm, (0, -0.10, 0), (1.38, 2.40, 0.62), bevel=0.10)
    add_box(bm, (0, -0.35, 0.42), (0.82, 1.32, 0.34), bevel=0.06)
    for s in (-1, 1):
        add_box(bm, (s * 0.98, 0.12, -0.04), (0.58, 2.52, 0.54), bevel=0.08)
        add_cone(bm, (s * 0.98, 1.34, -0.04), (s * 0.82, 1.98, -0.04), 0.29, 0.055, segments=12)
    make_mesh_obj("Fuselage", bm, hull, parent=root)

    _cockpit_assembly(root, (0, 0.20, 0.58), (0.34, 0.22, 0.14), cock, dark)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 1.30, -0.15, 0.05), (0.22, 1.85, 0.42), bevel=0.045)
        add_box(bm_d, (s * 0.98, 0.18, 0.28), (0.32, 1.48, 0.12), bevel=0.03)
    make_mesh_obj("ShieldPlates", bm_d, dark, parent=root)

    bm_g = bmesh.new()
    for s in (-1, 1):
        add_box(bm_g, (s * 0.98, 0.18, 0.36), (0.07, 1.18, 0.035), bevel=0.01)
    make_mesh_obj("FortressStrips", bm_g, glow, parent=root)

    bm_tur = bmesh.new()
    add_box(bm_tur, (0, 0, 0), (0.50, 0.54, 0.24), bevel=0.045)
    add_cone(bm_tur, (-0.14, 0.22, 0.04), (-0.14, 0.92, 0.04), 0.062, 0.022, segments=10)
    add_cone(bm_tur, (0.14, 0.22, 0.04), (0.14, 0.92, 0.04), 0.062, 0.022, segments=10)
    turret = make_mesh_obj("MainTurret", bm_tur, trim, parent=root, location=(0, 0.72, 0.38))

    wings = []
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.46, -0.35, -0.02), (0.90, 1.22, 0.18), bevel=0.04, rot_euler=(0, 0, s * -0.10))
        add_box(bm_w, (s * 0.92, -0.35, 0.04), (0.16, 1.05, 0.28), bevel=0.035)
        wings.append(make_mesh_obj(f"Wing_{s}", bm_w, trim, parent=root, location=(s * 1.15, 0, 0)))

    _nav_lights(root, 2.08, -0.35, 0.18, 0.07)
    thr = [
        _engine_assembly(root, (-0.98, -1.28, 0), 0.22, 0.86, dark, glow, 0),
        _engine_assembly(root, (-0.34, -1.32, 0), 0.22, 0.92, dark, glow, 1),
        _engine_assembly(root, (0.34, -1.32, 0), 0.22, 0.92, dark, glow, 2),
        _engine_assembly(root, (0.98, -1.28, 0), 0.22, 0.86, dark, glow, 3),
    ]
    _animate_ship(root, thr, wings, turret)
    export_glb(os.path.join(out_dir, "citadel.glb"))


def build_drone(out_dir):
    reset_scene()
    root = make_empty("Drone_Iris")
    hull = mat_hull("#cbd5e1", "MAT_Primary", metallic=0.86, roughness=0.22)
    dark = mat_hull("#0f172a", "MAT_DarkMetal", metallic=0.82, roughness=0.32)
    glow = mat_glow("#38bdf8", "MAT_Glow", strength=3.2)

    bm_body = bmesh.new()
    add_sphere(bm_body, (0, 0, 0), (0.28, 0.36, 0.18), subdivisions=3)
    add_cone(bm_body, (0, 0.10, 0), (0, 0.60, 0), 0.12, 0.02, segments=10)
    make_mesh_obj("DroneBody", bm_body, hull, parent=root)

    bm_f = bmesh.new()
    for s in (-1, 1):
        add_box(bm_f, (s * 0.26, -0.06, 0), (0.14, 0.30, 0.08), bevel=0.02)
    make_mesh_obj("DroneFins", bm_f, dark, parent=root)

    bm_ring = bmesh.new()
    add_ring(bm_ring, (0, 0, 0), radius=0.45, thick=0.042, segments=24, sides=6)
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
    print(f"[blender] Built 8 high-detail sculpted ships + Iris drone -> {out_dir}")


if __name__ == "__main__":
    base = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "models")
    build_all_ships(base)
