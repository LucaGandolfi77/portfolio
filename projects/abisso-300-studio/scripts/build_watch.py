"""Procedural ABISSO 300 diver chronograph for Blender 5.x.

Local watch coordinates:
  dial lies in XY plane, 12 o'clock = +Y, 3 o'clock = +X, crystal faces +Z.
  Dial top surface is z = 0, case centre at origin.
All dimensions in metres (42 mm case).
"""
import bpy
import math
from mathutils import Vector, Matrix

from watchlib import (
    ensure_collection, empty, mesh_object, add_bevel, superellipse_pts,
    loft_rings, box, rounded_box, lathe, cylinder, torus, knurled_ring,
    spherical_cap_z, prism_polygon, add_text, add_arc_text,
    FONT_BOLD, FONT_REGULAR, FONT_NARROW, FONT_MONO,
)
from watch_materials import M

# ---------------- Key dimensions ----------------
R_DIAL = 0.0160
R_CRYSTAL = 0.0171
R_BEZEL_OUT = 0.0222
Z_BEZEL_TOP = 0.0044

# Bracelet loop (local YZ plane)
LOOP_AY = 0.0315
LOOP_AZ = 0.0315
LOOP_ZC = -0.0335
LOOP_N = 2.8
LOOP_TH0 = math.radians(44.0)
CLASP_LEN = 0.0225
N_LINKS_SIDE = 12

# Hero static pose (clockwise angles in degrees from 12 o'clock)
POSE_HOUR_DEG = (10.0 + 9.5 / 60.0) * 30.0      # 10:09:30
POSE_MIN_DEG = 9.5 * 6.0
POSE_CHRONO_DEG = 228.0                          # 38 s
POSE_SMALL_SEC_DEG = 252.0                       # 42 s
POSE_MIN_COUNT_DEG = 204.0                       # 17 min
POSE_HOUR_COUNT_DEG = 165.0                      # 5.5 h


# ============================================================================
# Helpers
# ============================================================================

def _fit(text, base, max_width, factor=0.60):
    if not text or max_width is None:
        return base
    return min(base, max_width / (max(1, len(text)) * factor))


def dial_xy(r, theta):
    """theta measured clockwise from 12 o'clock (+Y)."""
    return r * math.sin(theta), r * math.cos(theta)


def dial_rot(theta):
    return math.pi - theta


def add_dial_text(name, text, size, x, y, z, mat, coll, parent=None,
                  font=FONT_BOLD, spacing=1.0, rot_z=None, max_width=None,
                  extrude=0.000025, scale_x=1.0):
    return add_text(name, text, size, (x, y, z), mat, coll, parent=parent,
                    rot=(0, 0, 0.0 if rot_z is None else rot_z), font=font,
                    align_x='CENTER', align_y='CENTER', extrude=extrude,
                    spacing=spacing, max_width=max_width, scale_x=scale_x)


def radial_box(name, r_in, r_out, theta, width, z_top, thickness, coll, mat,
               parent, bevel=0.0, segments=1):
    rmid = 0.5 * (r_in + r_out)
    x, y = dial_xy(rmid, theta)
    obj = box(name, (width, r_out - r_in, thickness), (x, y, z_top - thickness / 2.0),
              coll, mat=mat, parent=parent, bevel=bevel, segments=segments,
              rot=(0, 0, dial_rot(theta)))
    return obj


def basis_rot(x_axis, y_axis, z_axis):
    Mx = Matrix(((x_axis.x, y_axis.x, z_axis.x),
                 (x_axis.y, y_axis.y, z_axis.y),
                 (x_axis.z, y_axis.z, z_axis.z)))
    return Mx.to_euler()


def loop_point(alpha):
    p = 2.0 / LOOP_N
    s, c = math.sin(alpha), math.cos(alpha)
    y = LOOP_AY * math.copysign(abs(s) ** p, s)
    z = LOOP_ZC + LOOP_AZ * math.copysign(abs(c) ** p, c)
    return Vector((0.0, y, z))


def _make_loop_table(samples=600):
    a0, a1 = LOOP_TH0, 2.0 * math.pi - LOOP_TH0
    pts = [loop_point(a0 + (a1 - a0) * i / samples) for i in range(samples + 1)]
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + (pts[i] - pts[i - 1]).length)
    return pts, cum


_LOOP_PTS, _LOOP_CUM = _make_loop_table()
LOOP_LENGTH = _LOOP_CUM[-1]


def loop_at_s(s):
    s = max(0.0, min(LOOP_LENGTH, s))
    lo, hi = 0, len(_LOOP_CUM) - 1
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if _LOOP_CUM[mid] <= s:
            lo = mid
        else:
            hi = mid
    t = 0.0 if _LOOP_CUM[hi] == _LOOP_CUM[lo] else (s - _LOOP_CUM[lo]) / (_LOOP_CUM[hi] - _LOOP_CUM[lo])
    p = _LOOP_PTS[lo].lerp(_LOOP_PTS[hi], t)
    n = Vector((0.0, p.y, p.z - LOOP_ZC))
    if n.length < 1e-9:
        n = Vector((0.0, 0.0, -1.0))
    n.normalize()
    X = Vector((1.0, 0.0, 0.0))
    T = n.cross(X).normalized()
    return p, X, T, n


def loop_lowest_local_z():
    # minimum z over the bracelet path (in watch-local coords)
    return min(p.z for p in _LOOP_PTS)


# ============================================================================
# Case, lugs, crown, pushers, caseback
# ============================================================================

def build_case(coll, root):
    # ---- Case middle (brushed steel, stepped/bevelled profile)
    band_prof = [
        (0.0194, -0.0072), (0.0203, -0.0066), (0.0208, -0.0054),
        (0.0209, -0.0022), (0.0209, 0.0000), (0.0204, 0.0008),
        (0.0193, 0.0011), (0.0180, 0.0011), (0.0180, -0.0072),
    ]
    latch = lathe("Case_Band", band_prof, 128, 'Z', coll, mat=M("Steel_Brushed"),
                  parent=root, closed_profile=True, sharp_angle=34)
    add_bevel(latch, width=0.00032, segments=2, angle=28)

    # polished chamfer line below bezel
    cham_prof = [
        (0.0202, 0.0004), (0.0211, 0.0007), (0.0211, 0.0015),
        (0.0205, 0.0019), (0.0196, 0.0015), (0.0202, 0.0004),
    ]
    lathe("Case_BezelChamfer", cham_prof, 128, 'Z', coll, mat=M("Steel_Polished"),
          parent=root, closed_profile=True, sharp_angle=30)

    # ---- Caseback (screw-down solid steel with engravings)
    cylinder("Caseback_Main", 0.0196, 0.0016, (0, 0, -0.0081), 'Z', coll,
             mat=M("Steel_Satin"), parent=root, segs=128, chamfer=0.0006)
    cylinder("Caseback_Step", 0.0168, 0.0008, (0, 0, -0.0092), 'Z', coll,
             mat=M("Steel_Satin"), parent=root, segs=128, chamfer=0.0004)
    # decorative circular grooves on caseback face (-Z)
    for rr, ww in ((0.0152, 0.00018), (0.0118, 0.00014), (0.0074, 0.00014)):
        gp = [(rr - 0.00008, -0.00008), (rr + 0.00008, -0.00008),
              (rr + 0.00008, 0.00008), (rr - 0.00008, 0.00008)]
        lathe(f"Caseback_Ring_{rr:.4f}".replace('.', 'p'), gp, 96, 'Z', coll,
              mat=M("Steel_Brushed"), parent=root, loc=(0, 0, -0.00966),
              closed_profile=True)
    # tiny caseback screws around perimeter
    for k in range(6):
        ang = math.radians(30 + k * 60)
        sx, sy = 0.0176 * math.cos(ang), 0.0176 * math.sin(ang)
        cylinder(f"Caseback_Screw{k}", 0.00085, 0.00045, (sx, sy, -0.00948), 'Z', coll,
                 mat=M("Steel_Polished"), parent=root, segs=20, chamfer=0.00018)
        box(f"Caseback_ScrewSlot{k}", (0.0011, 0.00016, 0.0001), (sx, sy, -0.00973),
            coll, mat=M("Seam"), parent=root, rot=(0, 0, ang + 0.5))
    # caseback engravings (face -Z)
    cb_z = -0.00964
    add_text("Caseback_Txt_Brand", "ABISSO 300", 0.00195, (0, 0.0022, cb_z),
             M("Ink_Cream"), coll, parent=root, rot=(math.radians(180), 0, 0),
             font=FONT_BOLD, align_x='CENTER', align_y='CENTER', extrude=0.00003, spacing=1.08)
    add_text("Caseback_Txt_Chrono", "AUTOMATIC CHRONOMETER", 0.00095, (0, -0.0004, cb_z),
             M("Ink_Cream"), coll, parent=root, rot=(math.radians(180), 0, 0),
             font=FONT_BOLD, align_x='CENTER', align_y='CENTER', extrude=0.000025,
             max_width=0.0135)
    add_text("Caseback_Txt_Diver", "300 m / 1000 ft   -   42 mm", 0.0009, (0, -0.0027, cb_z),
             M("Ink_Cream"), coll, parent=root, rot=(math.radians(180), 0, 0),
             font=FONT_BOLD, align_x='CENTER', align_y='CENTER', extrude=0.000025,
             max_width=0.0120)
    add_text("Caseback_Txt_No", "N. 0042   -   SAPPHIRE   -   STEEL", 0.00082, (0, -0.0049, cb_z),
             M("Ink_Cream"), coll, parent=root, rot=(math.radians(180), 0, 0),
             font=FONT_BOLD, align_x='CENTER', align_y='CENTER', extrude=0.000025,
             max_width=0.0130)
    add_text("Caseback_Txt_It", "FONDO CHIUSO  -  ABISSO 300", 0.00072, (0, -0.0068, cb_z),
             M("Ink_Cream"), coll, parent=root, rot=(math.radians(180), 0, 0),
             font=FONT_BOLD, align_x='CENTER', align_y='CENTER', extrude=0.000025,
             max_width=0.0115)

    # ---- Sculpted lugs (four)
    for sx in (-1, 1):
        for sy in (-1, 1):
            rings = []
            nseg = 28
            steps = 9
            for k in range(steps + 1):
                u = k / steps
                y = sy * (0.0170 + 0.0084 * u)
                hw = 0.00225 - 0.00080 * (u ** 1.35)
                hh = 0.00355 - 0.00155 * u
                zc = -0.0023 - 0.0023 * u
                cx = sx * 0.01015
                pts = []
                for i in range(nseg):
                    t = 2.0 * math.pi * i / nseg
                    c, s = math.cos(t), math.sin(t)
                    px = hw * math.copysign(abs(c) ** (2.0 / 3.2), c)
                    pz = hh * math.copysign(abs(s) ** (2.0 / 3.2), s)
                    pts.append((cx + px, y, zc + pz))
                rings.append(pts)
            lug = loft_rings(f"Lug_{'P' if sx > 0 else 'N'}{'T' if sy > 0 else 'B'}",
                             rings, coll, mat=M("Steel_Brushed"), parent=root)
            sub = lug.modifiers.new("Subdivision", 'SUBSURF')
            sub.levels = 1
            sub.render_levels = 2
            # polished lug screw / pin head
            cylinder(f"LugPin_{sx}_{sy}", 0.00070, 0.00035,
                     (sx * 0.01175, sy * 0.0222, -0.0043), 'X', coll,
                     mat=M("Steel_Polished"), parent=root, segs=24, chamfer=0.00015)

    # ---- Crown guards
    for sy, rz in ((1, math.radians(-13)), (-1, math.radians(13))):
        g = rounded_box(f"CrownGuard_{'T' if sy > 0 else 'B'}", (0.0054, 0.0040, 0.0058),
                        (0.0202, sy * 0.0054, -0.0028), coll, mat=M("Steel_Brushed"),
                        parent=root, bevel=0.0017, segments=3, rot=(0, 0, rz))

    # ---- Crown (3 o'clock, +X) with knurled grip and polished cap
    crown = empty("Crown_Root", coll, loc=(0, 0, -0.0024), parent=root, size=0.006)
    cylinder("Crown_Stem", 0.0022, 0.0022, (0.0204, 0, 0), 'X', coll,
             mat=M("Steel_Polished"), parent=crown, segs=40, chamfer=0.0002)
    cylinder("Crown_Gasket", 0.0031, 0.00045, (0.0211, 0, 0), 'X', coll,
             mat=M("Rubber_Black"), parent=crown, segs=48, chamfer=0.00012)
    knurled_ring("Crown_Knurl", 0.00345, 0.00032, 0.0034, 34, 1, 'straight', 'X',
                 (0.0232, 0, 0), coll, mat=M("Steel_Brushed"), parent=crown,
                 inner_radius=0.0028, close_ends=True, per_cycle=4, sharp_angle=30)
    cylinder("Crown_Collar", 0.00325, 0.00055, (0.0252, 0, 0), 'X', coll,
             mat=M("Steel_Polished"), parent=crown, segs=48, chamfer=0.0002)
    cylinder("Crown_Cap", 0.0030, 0.00085, (0.02585, 0, 0), 'X', coll,
             mat=M("Steel_Polished"), parent=crown, segs=56, chamfer=0.0004)
    cylinder("Crown_EmblemDisc", 0.0015, 0.00018, (0.02630, 0, 0), 'X', coll,
             mat=M("Steel_Brushed"), parent=crown, segs=32, chamfer=0.00006)
    for k in range(3):
        ang = math.radians(90 + k * 120)
        cylinder(f"Crown_EmblemDot{k}", 0.00028, 0.00014,
                 (0.02640, 0.00070 * math.cos(ang), 0.00070 * math.sin(ang)), 'X',
                 coll, mat=M("Ink_Cream"), parent=crown, segs=12)

    # ---- Chronograph pushers (2H at +30 deg, 4H at -30 deg from +X)
    def make_pusher(name, angle_deg, moving=True):
        pr = empty(f"{name}_Root", coll, loc=(0, 0, -0.0022), parent=root, size=0.006)
        pr.rotation_euler = (0, 0, math.radians(angle_deg))
        cylinder(f"{name}_Tube", 0.00245, 0.0020, (0.0207, 0, 0), 'X', coll,
                 mat=M("Steel_Polished"), parent=pr, segs=40, chamfer=0.0003)
        cylinder(f"{name}_Collar", 0.0028, 0.0009, (0.0214, 0, 0), 'X', coll,
                 mat=M("Steel_Brushed"), parent=pr, segs=40, chamfer=0.0002)
        group = empty(f"{name}_Moving", coll, loc=(0, 0, 0), parent=pr, size=0.005) if moving else pr
        cylinder(f"{name}_Stem", 0.00145, 0.0042, (0.0230, 0, 0), 'X', coll,
                 mat=M("Steel_Polished"), parent=group, segs=32, chamfer=0.0002)
        cylinder(f"{name}_Gasket", 0.0018, 0.00035, (0.0220, 0, 0), 'X', coll,
                 mat=M("Rubber_Black"), parent=group, segs=32, chamfer=0.0001)
        cylinder(f"{name}_Cap", 0.00215, 0.0016, (0.0247, 0, 0), 'X', coll,
                 mat=M("Steel_Polished"), parent=group, segs=44, chamfer=0.00055)
        return pr, group

    pr2, grp2 = make_pusher("Pusher_2H", 30.0, moving=True)
    pr4, grp4 = make_pusher("Pusher_4H", -30.0, moving=False)

    # ---- Helium valve at 9 o'clock (-X)
    hv = empty("HeliumValve_Root", coll, loc=(0, 0, -0.0046), parent=root, size=0.005)
    hv.rotation_euler = (0, 0, math.pi)
    knurled_ring("HeliumValve_Knurl", 0.00215, 0.00022, 0.0015, 22, 1, 'straight', 'X',
                 (0.0211, 0, 0), coll, mat=M("Steel_Polished"), parent=hv,
                 inner_radius=0.0016, close_ends=True, per_cycle=4, sharp_angle=30)
    cylinder("HeliumValve_Cap", 0.00185, 0.0006, (0.0221, 0, 0), 'X', coll,
             mat=M("Steel_Polished"), parent=hv, segs=32, chamfer=0.00025)
    cylinder("HeliumValve_Dot", 0.00055, 0.0002, (0.02245, 0, 0), 'X', coll,
             mat=M("Ink_Copper"), parent=hv, segs=16)

    return {'crown': crown, 'pusher2_moving': grp2}


# ============================================================================
# Bezel (rotating) + crystal
# ============================================================================

def build_bezel_and_crystal(coll, root):
    bez = empty("Bezel_Root", coll, loc=(0, 0, 0), parent=root, size=0.04)

    # coin-edge grip ring
    knurled_ring("Bezel_CoinEdge", 0.0214, 0.00036, 0.0027, 84, 1, 'straight', 'Z',
                 (0, 0, 0.0020), coll, mat=M("Steel_Brushed"), parent=bez,
                 inner_radius=0.0196, close_ends=True, per_cycle=4, sharp_angle=31)

    # main polished bezel body
    body_prof = [
        (0.0194, 0.0005), (0.0222, 0.0008), (0.0224, 0.0014),
        (0.0224, 0.0024), (0.0220, 0.0033), (0.0213, 0.0039),
        (0.0206, 0.0040), (0.0182, 0.0040), (0.0174, 0.0036),
        (0.0170, 0.0028), (0.0170, 0.0012), (0.0194, 0.0005),
    ]
    lathe("Bezel_Body", body_prof, 128, 'Z', coll, mat=M("Steel_Polished"),
          parent=bez, closed_profile=True, sharp_angle=30)
    # finer polished inner lip around crystal
    lip_prof = [
        (0.0170, 0.0028), (0.0178, 0.00375), (0.0178, 0.00405),
        (0.01705, 0.0037), (0.0168, 0.0028), (0.0170, 0.0028),
    ]
    lathe("Bezel_InnerLip", lip_prof, 128, 'Z', coll, mat=M("Steel_Polished"),
          parent=bez, closed_profile=True, sharp_angle=30)

    # ceramic insert with etched scale
    cer_prof = [
        (0.0179, 0.00382), (0.0212, 0.00382), (0.02132, 0.00415),
        (0.02105, 0.00445), (0.01810, 0.00445), (0.0179, 0.00415),
    ]
    lathe("Bezel_Ceramic", cer_prof, 128, 'Z', coll, mat=M("Ceramic_Green"),
          parent=bez, closed_profile=True, sharp_angle=32)
    zt = 0.00447

    # minute track on the outer part of the insert
    for m in range(1, 60):
        th = math.radians(m * 6.0)
        if m % 5 == 0:
            radial_box(f"Bezel_Tick5_{m:02d}", 0.01955, 0.02070, th, 0.00034,
                       zt, 0.000045, coll, M("Ink_Cream"), bez, bevel=0.00004)
        else:
            radial_box(f"Bezel_Tick_{m:02d}", 0.02015, 0.02070, th, 0.00018,
                       zt, 0.000045, coll, M("Ink_Cream"), bez, bevel=0.00003)
    # numerals 10..50
    for num, m in (("10", 10), ("20", 20), ("30", 30), ("40", 40), ("50", 50)):
        th = math.radians(m * 6.0)
        x, y = dial_xy(0.01915, th)
        add_dial_text(f"Bezel_Num_{num}", num, 0.00175, x, y, zt + 0.000015,
                      M("Ink_Cream"), coll, parent=bez, font=FONT_BOLD,
                      spacing=1.0, rot_z=dial_rot(th), extrude=0.000035,
                      max_width=0.00245)

    # 12 o'clock lume triangle + pip
    tri_pts = [(-0.00155, 0.02075), (0.00155, 0.02075), (0.0, 0.01835)]
    prism_polygon("Bezel_Triangle", tri_pts, zt - 0.00001, zt + 0.00005, coll,
                  mat=M("Ink_Cream"), parent=bez, smooth=False, sharp_angle=30)
    # small lume pip circle near outer edge below triangle
    px_, py_ = dial_xy(0.0190, 0.0)
    cylinder("Bezel_PipRim", 0.00095, 0.00008, (px_, py_, zt + 0.00002), 'Z', coll,
             mat=M("Steel_Polished"), parent=bez, segs=32)
    cylinder("Bezel_Pip", 0.00072, 0.00009, (px_, py_, zt + 0.000055), 'Z', coll,
             mat=M("Lume_Cream"), parent=bez, segs=32)

    # small copper accent triangle at 12 on outer edge (orientation cue)
    tri2 = [(-0.00055, 0.02165), (0.00055, 0.02165), (0.0, 0.02105)]
    prism_polygon("Bezel_TriangleAccent", tri2, zt - 0.00001, zt + 0.000045, coll,
                  mat=M("Ink_Copper"), parent=bez, smooth=False, sharp_angle=30)

    # crystal (fixed to case, not rotating with the bezel)
    spherical_cap_z("Crystal", R_CRYSTAL, 0.0012, 0.00355, coll,
                    mat=M("Crystal_Sapphire"), parent=root, segs=128, rings=20)
    # chapter ring / rehaut between dial and crystal
    rehaut_prof = [
        (0.0154, 0.00025), (0.0170, 0.00165), (0.01702, 0.0031),
        (0.01665, 0.0031), (0.0159, 0.00065), (0.0154, 0.00025),
    ]
    lathe("Rehaut", rehaut_prof, 128, 'Z', coll, mat=M("Rehaut"),
          parent=root, closed_profile=True, sharp_angle=32)

    return {'bezel': bez}


# ============================================================================
# Dial: sunburst base, minute track, indices, subdials, date, hands
# ============================================================================

def _hand_poly(name, pts, z0, thickness, mat, coll, parent, bevel=0.00007, segments=2):
    return prism_polygon(name, pts, z0, z0 + thickness, coll, mat=mat, parent=parent,
                         smooth=True, sharp_angle=38, bevel=bevel, segments=segments)


def build_dial(coll, root):
    # ---- dial base disc
    cylinder("Dial_Base", 0.01615, 0.0010, (0, 0, -0.0005), 'Z', coll,
             mat=M("Dial_Sunburst"), parent=root, segs=160, chamfer=0.00025)

    # ---- minute track (60 ticks)
    for m in range(60):
        th = math.radians(m * 6.0)
        if m % 5 == 0:
            radial_box(f"Dial_MinTick5_{m:02d}", 0.01480, 0.01572, th, 0.00028,
                       0.000075, 0.000045, coll, M("Ink_Cream"), root, bevel=0.000035)
        else:
            radial_box(f"Dial_MinTick_{m:02d}", 0.01505, 0.01562, th, 0.00014,
                       0.000075, 0.000045, coll, M("Ink_Cream"), root, bevel=0.00003)

    # ---- applied indices (baton, polished frame + lume inlay)
    idx_angles = [0, 30, 60, 120, 150, 210, 240, 300, 330]
    for deg in idx_angles:
        th = math.radians(deg)
        if deg == 0:
            offs = [(-0.00115, 0.0, 0.0), (0.00115, 0.0, 0.0)]
        else:
            offs = [(0.0, 0.0, th)]
        for k, (ox, oy, rot_override) in enumerate(offs):
            r_mid = 0.01325
            if deg == 0:
                cx, cy, rz = ox, r_mid, 0.0
            else:
                cx, cy = dial_xy(r_mid, th)
                rz = dial_rot(th)
            nm = f"Index_{deg:03d}_{k}"
            frame = box(nm + "_Frame", (0.00155, 0.00300, 0.00056),
                        (cx, cy, 0.00028), coll, mat=M("Steel_Polished"), parent=root,
                        bevel=0.00022, segments=2, rot=(0, 0, rz))
            lume = box(nm + "_Lume", (0.00086, 0.00218, 0.00013),
                       (cx, cy, 0.00059), coll, mat=M("Lume_Cream"), parent=root,
                       bevel=0.00009, segments=2, rot=(0, 0, rz))

    # ---- subdials (3h, 6h, 9h)
    subdials = [
        ("SmallSeconds", -0.0079, 0.0, ["60", "20", "40"], 12, POSE_SMALL_SEC_DEG),
        ("MinCounter", 0.0079, 0.0, ["30", "10", "20"], 12, POSE_MIN_COUNT_DEG),
        ("HourCounter", 0.0, -0.0080, ["12", "3", "6", "9"], 12, POSE_HOUR_COUNT_DEG),
    ]
    sub_empty = {}
    for (nm, cx, cy, nums, nticks, pose_deg) in subdials:
        R = 0.00458
        cylinder(f"Sub_{nm}_Base", R, 0.00028, (cx, cy, 0.00014), 'Z', coll,
                 mat=M("Dial_Subdial"), parent=root, segs=72, chamfer=0.00005)
        rim_prof = [(R - 0.00012, -0.00016), (R + 0.00026, -0.00016),
                    (R + 0.00026, 0.00014), (R + 0.00008, 0.00024),
                    (R - 0.00012, 0.00024)]
        lathe(f"Sub_{nm}_Rim", rim_prof, 80, 'Z', coll, mat=M("Steel_Polished"),
              parent=root, loc=(cx, cy, 0.00042), closed_profile=True, sharp_angle=32)
        # ticks around subdial
        for m in range(nticks):
            th = math.radians(m * 360.0 / nticks)
            r0 = R - (0.00086 if m % 3 == 0 else 0.00062)
            r1 = R - 0.00028
            x0, y0 = dial_xy(r0, th)
            x1, y1 = dial_xy(r1, th)
            rmid = 0.5 * (r0 + r1)
            px, py = cx + rmid * math.sin(th), cy + rmid * math.cos(th)
            box(f"Sub_{nm}_Tick{m:02d}", (0.00014 if m % 3 else 0.00020, r1 - r0, 0.000045),
                (px, py, 0.00031), coll, mat=M("Ink_Cream"), parent=root,
                rot=(0, 0, dial_rot(th)))
        # numerals
        if len(nums) == 3:
            angles = [0.0, 2.0 * math.pi / 3.0, 4.0 * math.pi / 3.0]
        else:
            angles = [0.0, math.pi / 2.0, math.pi, 3.0 * math.pi / 2.0]
        rnum = R - 0.00185
        for i, (txt, th) in enumerate(zip(nums, angles)):
            px = cx + rnum * math.sin(th)
            py = cy + rnum * math.cos(th)
            add_dial_text(f"Sub_{nm}_Num{i}", txt, 0.00082, px, py, 0.00031,
                          M("Ink_Cream"), coll, parent=root, font=FONT_BOLD,
                          rot_z=0.0, extrude=0.00002, max_width=0.00145)
        # subdial hand (on its own empty for animation)
        he = empty(f"Hand_{nm}", coll, loc=(cx, cy, 0.0), parent=root, size=0.004)
        hpts = [(-0.00017, -0.00070), (0.00017, -0.00070), (0.00009, 0.00305),
                (0.0000, 0.00365), (-0.00009, 0.00305)]
        _hand_poly(f"Hand_{nm}_Mesh", hpts, 0.00058, 0.00022, M("Steel_Polished"),
                   coll, he, bevel=0.00004)
        cylinder(f"Hand_{nm}_Pivot", 0.00038, 0.00034, (0, 0, 0.00082), 'Z', coll,
                 mat=M("Steel_Polished"), parent=he, segs=20, chamfer=0.00008)
        he.rotation_euler = (0, 0, -math.radians(pose_deg))
        sub_empty[nm] = he

    # ---- date window at 4:30
    th_d = math.radians(135.0)
    dx_, dy_ = dial_xy(0.0114, th_d)
    dg = empty("Date_Group", coll, loc=(dx_, dy_, 0.0), parent=root, size=0.004)
    dg.rotation_euler = (0, 0, dial_rot(th_d))
    # recessed date card
    box("Date_Card", (0.00255, 0.00195, 0.00012), (0, 0, 0.00031), coll,
        mat=M("Date_Card"), parent=dg)
    add_text("Date_Number", "28", 0.00142, (0, -0.00002, 0.000385), M("Ink_Black"),
             coll, parent=dg, rot=(0, 0, 0), font=FONT_BOLD, align_x='CENTER',
             align_y='CENTER', extrude=0.00002, spacing=0.98, max_width=0.00185)
    # polished frame around opening
    fw, fh, bw, bh = 0.00355, 0.00285, 0.00058, 0.00052
    for (sx, sy, ox, oy) in [(fw, bh, 0, (fh - bh) / 2), (fw, bh, 0, -(fh - bh) / 2),
                             (bw, fh, (fw - bw) / 2, 0), (bw, fh, -(fw - bw) / 2, 0)]:
        box(f"Date_Frame_{ox:.4f}_{oy:.4f}".replace('.', 'p').replace('-', 'm'),
            (sx, sy, 0.00042), (ox, oy, 0.00042), coll, mat=M("Steel_Polished"),
            parent=dg, bevel=0.00014, segments=2)

    # ---- dial texts: brand and technical lines
    add_dial_text("Dial_Brand", "ABISSO", 0.00168, 0.0, 0.00965, 0.00005,
                  M("Ink_Cream"), coll, parent=root, font=FONT_BOLD,
                  spacing=1.16, extrude=0.000045, max_width=0.0088)
    add_dial_text("Dial_300", "300", 0.00128, 0.0, 0.00812, 0.00005,
                  M("Ink_Copper"), coll, parent=root, font=FONT_BOLD,
                  spacing=1.16, extrude=0.000045, max_width=0.0040)
    add_dial_text("Dial_Chrono", "AUTOMATIC CHRONOMETER", 0.00086, 0.0, 0.00440,
                  0.00005, M("Ink_Cream"), coll, parent=root, font=FONT_BOLD,
                  spacing=1.08, extrude=0.00003, max_width=0.0105)
    add_dial_text("Dial_Diver", "300 m / 1000 ft", 0.00078, 0.0, 0.00315,
                  0.00005, M("Ink_Cream"), coll, parent=root, font=FONT_BOLD,
                  spacing=1.06, extrude=0.00003, max_width=0.0058)
    add_dial_text("Dial_Swiss", "SWISS MADE", 0.00074, 0.0, -0.01435, 0.00005,
                  M("Ink_Cream"), coll, parent=root, font=FONT_BOLD,
                  spacing=1.10, extrude=0.00003, max_width=0.0048)

    # ---- main hands -------------------------------------------------------
    # hour hand
    hh = empty("Hand_Hour", coll, loc=(0, 0, 0), parent=root, size=0.012)
    hour_pts = [(-0.00086, -0.0021), (0.00086, -0.0021), (0.00126, -0.0005),
                (0.00105, 0.0053), (0.00056, 0.0067), (0.0, 0.0076),
                (-0.00056, 0.0067), (-0.00105, 0.0053), (-0.00126, -0.0005)]
    _hand_poly("Hand_Hour_Mesh", hour_pts, 0.00074, 0.00030, M("Steel_Polished"), coll, hh)
    hour_lume = [(-0.00040, 0.0017), (0.00040, 0.0017), (0.00032, 0.0053),
                 (0.0, 0.0066), (-0.00032, 0.0053)]
    _hand_poly("Hand_Hour_Lume", hour_lume, 0.00104, 0.00006, M("Lume_Cream"), coll, hh,
               bevel=0.00003)
    hh.rotation_euler = (0, 0, -math.radians(POSE_HOUR_DEG))

    # minute hand
    mh = empty("Hand_Minute", coll, loc=(0, 0, 0), parent=root, size=0.014)
    min_pts = [(-0.00066, -0.0022), (0.00066, -0.0022), (0.00096, -0.0005),
               (0.00074, 0.0094), (0.00032, 0.0104), (0.0, 0.0114),
               (-0.00032, 0.0104), (-0.00074, 0.0094), (-0.00096, -0.0005)]
    _hand_poly("Hand_Minute_Mesh", min_pts, 0.00112, 0.00028, M("Steel_Polished"), coll, mh)
    min_lume = [(-0.00030, 0.0023), (0.00030, 0.0023), (0.00023, 0.0092),
                (0.0, 0.01015), (-0.00023, 0.0092)]
    _hand_poly("Hand_Minute_Lume", min_lume, 0.00140, 0.00006, M("Lume_Cream"), coll, mh,
               bevel=0.00003)
    mh.rotation_euler = (0, 0, -math.radians(POSE_MIN_DEG))

    # chronograph central seconds hand
    ch = empty("Hand_Chrono", coll, loc=(0, 0, 0), parent=root, size=0.016)
    chr_pts = [(-0.00010, -0.0036), (0.00010, -0.0036), (0.000085, 0.0124),
               (0.00034, 0.0133), (0.0, 0.0151), (-0.00034, 0.0133),
               (-0.000085, 0.0124)]
    _hand_poly("Hand_Chrono_Mesh", chr_pts, 0.00156, 0.00022, M("Steel_Polished"), coll, ch,
               bevel=0.000045)
    tip_pts = [(-0.00020, 0.0128), (0.0, 0.01505), (0.00020, 0.0128)]
    _hand_poly("Hand_Chrono_Tip", tip_pts, 0.00179, 0.000055, M("Ink_Copper"), coll, ch,
               bevel=0.00003)
    cylinder("Hand_Chrono_Counterweight", 0.00125, 0.00024, (0, -0.00335, 0.00166), 'Z',
             coll, mat=M("Steel_Polished"), parent=ch, segs=40, chamfer=0.00008)
    ch.rotation_euler = (0, 0, -math.radians(POSE_CHRONO_DEG))

    # centre pinion cap
    cylinder("Hands_CenterCap", 0.00088, 0.00046, (0, 0, 0.00196), 'Z', coll,
             mat=M("Steel_Polished"), parent=root, segs=40, chamfer=0.00018)
    cylinder("Hands_CenterPin", 0.00034, 0.00020, (0, 0, 0.00224), 'Z', coll,
             mat=M("Steel_Brushed"), parent=root, segs=20, chamfer=0.00006)

    return {
        'small_seconds': sub_empty['SmallSeconds'],
        'min_counter': sub_empty['MinCounter'],
        'hour_counter': sub_empty['HourCounter'],
        'chrono': ch, 'hour': hh, 'minute': mh,
    }


# ============================================================================
# Bracelet loop + clasp
# ============================================================================

def build_bracelet(coll, root):
    L = LOOP_LENGTH
    s_c0 = L / 2.0 - CLASP_LEN / 2.0
    s_c1 = L / 2.0 + CLASP_LEN / 2.0
    end_len = 0.0034

    def add_link(name, s, ds, total_w, mat, thickness, radial_off, bevel, length_trim=0.00055):
        p, X, T, Nout = loop_at_s(s)
        cw = total_w * 0.30
        gap = 0.00045
        ow = (total_w - cw - 2 * gap) / 2.0
        ln = max(0.0010, ds - length_trim)
        rot = basis_rot(X, T, Nout)
        loc = p + Nout * radial_off
        # outer links (x = +/-)
        for sx in (-1, 1):
            box(f"{name}_Outer{'R' if sx > 0 else 'L'}", (ow, ln, thickness),
                (loc.x + sx * (cw / 2.0 + gap + ow / 2.0), loc.y, loc.z), coll,
                mat=mat, parent=root, bevel=bevel, segments=2, rot=rot)
        # polished centre link
        box(f"{name}_Center", (cw, ln + 0.00015, thickness + 0.00025),
            (loc.x, loc.y, loc.z), coll, mat=M("Steel_Polished"), parent=root,
            bevel=bevel + 0.00008, segments=2, rot=rot)

    widths = lambda s: 0.0208 - 0.0022 * min(1.0, min(s, L - s) / ((L / 2.0) - CLASP_LEN / 2.0))

    # end links at the lugs
    for s in (0.0017, L - 0.0017):
        p, X, T, Nout = loop_at_s(s)
        rot = basis_rot(X, T, Nout)
        box(f"Bracelet_EndLink_{'Top' if s < L / 2 else 'Bottom'}",
            (0.0205, end_len - 0.0002, 0.0031), (p.x, p.y, p.z), coll,
            mat=M("Steel_Brushed"), parent=root, bevel=0.0010, segments=3, rot=rot)

    # regular links
    for side, (sa, sb) in enumerate(((end_len + 0.0002, s_c0 - 0.0002),
                                     (s_c1 + 0.0002, L - end_len - 0.0002))):
        ds = (sb - sa) / N_LINKS_SIDE
        for k in range(N_LINKS_SIDE):
            s_c = sa + (k + 0.5) * ds
            # slight taper also in thickness toward clasp
            add_link(f"Link_{side}_{k:02d}", s_c, ds, widths(s_c),
                     M("Steel_Brushed"), 0.00235, 0.0, 0.00060)

    # folding clasp at the bottom
    p, X, T, Nout = loop_at_s(L / 2.0)
    rot = basis_rot(X, T, Nout)
    cr = empty("Clasp_Root", coll, loc=p, parent=root, size=0.02)
    cr.rotation_euler = rot
    rounded_box("Clasp_Body", (0.0212, CLASP_LEN - 0.0008, 0.0042), (0, 0, 0), coll,
                mat=M("Steel_Clasp"), parent=cr, bevel=0.0012, segments=3)
    rounded_box("Clasp_FlipLock", (0.0118, 0.0132, 0.0009), (0, 0.0012, 0.00245), coll,
                mat=M("Steel_Clasp"), parent=cr, bevel=0.00055, segments=3)
    for sx in (-1, 1):
        cylinder(f"Clasp_Pusher_{'R' if sx > 0 else 'L'}", 0.00155, 0.0016,
                 (sx * 0.0110, -0.0022, 0.0006), 'X', coll, mat=M("Steel_Polished"),
                 parent=cr, segs=28, chamfer=0.0003)
    rounded_box("Clasp_SafetyBar", (0.0080, 0.0038, 0.0007), (0, -0.0082, 0.00235), coll,
                mat=M("Steel_Brushed"), parent=cr, bevel=0.0003, segments=2)
    add_text("Clasp_Engraving", "ABISSO 300", 0.00175, (0, -0.0006, 0.00294),
             M("Ink_Cream"), coll, parent=cr, rot=(0, 0, math.radians(180)), font=FONT_BOLD,
             align_x='CENTER', align_y='CENTER', extrude=0.000025, spacing=1.08,
             max_width=0.0095)
    add_text("Clasp_SteelTxt", "STAINLESS STEEL", 0.00088, (0, 0.0038, 0.00294),
             M("Ink_Cream"), coll, parent=cr, rot=(0, 0, math.radians(180)), font=FONT_BOLD,
             align_x='CENTER', align_y='CENTER', extrude=0.00002, max_width=0.0085)
    return {'clasp': cr}


# ============================================================================
# Entry point
# ============================================================================

def build_watch():
    coll = ensure_collection("WATCH_ABISSO")
    for obj in list(coll.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    root = empty("ABISSO_Root", coll, loc=(0, 0, 0), size=0.05, display_type='ARROWS')

    case = build_case(coll, root)
    bez = build_bezel_and_crystal(coll, root)
    dial = build_dial(coll, root)
    brac = build_bracelet(coll, root)

    info = {
        'collection': coll,
        'root': root,
        'bezel': bez['bezel'],
        'crystal': None,
        'chrono': dial['chrono'],
        'hour': dial['hour'],
        'minute': dial['minute'],
        'small_seconds': dial['small_seconds'],
        'min_counter': dial['min_counter'],
        'hour_counter': dial['hour_counter'],
        'crown': case['crown'],
        'pusher2_moving': case['pusher2_moving'],
        'clasp': brac['clasp'],
        'loop_length': LOOP_LENGTH,
    }
    return info
