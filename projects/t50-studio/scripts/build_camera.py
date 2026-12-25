"""Procedural T-50 mirrorless camera (inspired by Fujifilm X-T50) for Blender 5.x.

Coordinate system (camera local, parented to T50_Root):
  +X = viewer's right when looking at the front; -Y = front (lens points to -Y);
  +Z = up; camera base rests at Z = 0.
All dimensions are in metres.
"""
import bpy
import math
from mathutils import Vector

from t50lib import (
    ensure_collection, empty, mesh_object, add_bevel, superellipse_pts,
    superellipse_loft, loft_rings, box, rounded_box, lathe, cylinder, torus,
    knurled_ring, spherical_cap_y, add_text, add_arc_text,
    FONT_BOLD, FONT_REGULAR, FONT_NARROW, FONT_MONO,
)
from t50_materials import M

# Core dimensions
LENS_Z = 0.0340
TOP_Z = 0.0662
DIAL_Z = TOP_Z
LEATHER_A = 0.0626
LEATHER_B = 0.0246
LEATHER_N = 3.6
LEATHER_T = 0.0012


def back_y(x):
    f = min(1.0, abs(x) / LEATHER_A)
    return LEATHER_B * (1.0 - f ** LEATHER_N) ** (1.0 / LEATHER_N) + LEATHER_T


def fit_size(text, base, max_width, factor=0.60):
    if not text or max_width is None:
        return base
    return min(base, max_width / (max(1, len(text)) * factor))


# ----------------------------------------------------------------------------
# Generic sub-assemblies
# ----------------------------------------------------------------------------

def make_dial(coll, root, name, x, y, radius, height, items, label_radius,
              base_size, n_around, mat_knurl=None, mat_top=None,
              item_colors=None, top_z=DIAL_Z, condense=0.80):
    """Rotating dial with knurled rim, chamfered top and engraved scale."""
    mat_knurl = mat_knurl or M("AL_Machined")
    mat_top = mat_top or M("AL_DialFace")
    d = empty(name, coll, loc=(x, y, top_z), parent=root, size=radius)
    R = radius
    h = height
    # recessed dark base collar
    cylinder(f"{name}_Base", R + 0.00045, 0.0010, (0, 0, 0.00050), 'Z', coll,
             mat=M("AL_Dark"), parent=d, segs=64, chamfer=0.0002)
    # knurled side wall
    knurled_ring(f"{name}_Knurl", R, 0.00030, h, n_around, 3, 'diamond', 'Z',
                 (0, 0, 0.0010 + h / 2.0), coll, mat=mat_knurl, parent=d,
                 inner_radius=R - 0.002, close_ends=True, per_cycle=4,
                 sharp_angle=30.0)
    # top cap (chamfered disc)
    dtop = 0.00085
    c = 0.00028
    r_t = R * 0.985
    prof = [(r_t - c, -dtop / 2), (r_t, -dtop / 2 + c),
            (r_t, dtop / 2 - c), (r_t - c, dtop / 2)]
    ztc = 0.0010 + h + dtop / 2.0
    lathe(f"{name}_Top", prof, 80, 'Z', coll, mat=mat_top, parent=d,
          loc=(0, 0, ztc), cap_start=True, cap_end=True, sharp_angle=40)
    z_top = 0.0010 + h + dtop
    # subtle engraved circle
    r_ring = max(label_radius - 0.00055, 0.0015)
    ring_prof = [(r_ring - 0.00010, -0.000015), (r_ring - 0.00010, 0.000020),
                 (r_ring + 0.00010, 0.000020), (r_ring + 0.00010, -0.000015)]
    lathe(f"{name}_Ring", ring_prof, 72, 'Z', coll, mat=M("Ink_Grey"), parent=d,
          loc=(0, 0, z_top + 0.000015), closed_profile=True)
    N = len(items)
    spacing = 2.0 * math.pi * label_radius / max(1, N)
    for i, (kind, label) in enumerate(items):
        a = 2.0 * math.pi * i / N
        lx, ly = label_radius * math.sin(a), -label_radius * math.cos(a)
        if kind == 'dot':
            cylinder(f"{name}_Dot{i:02d}", 0.00026, 0.00008, (lx, ly, z_top + 0.00007),
                     'Z', coll, mat=M("Ink_Dark"), parent=d, segs=12)
            continue
        mat = M("Ink_Engrave")
        if item_colors and i in item_colors:
            mat = M(item_colors[i])
        size = fit_size(label, base_size, spacing * 0.82, factor=0.57 * condense)
        add_text(f"{name}_Lbl{i:02d}", label, size, (lx, ly, z_top + 0.00016),
                 mat, coll, parent=d, rot=(0, 0, a), font=FONT_BOLD,
                 align_x='CENTER', align_y='CENTER', extrude=0.000015,
                 scale_x=condense)
    # central engraved model/series legend
    if label_radius > 0.0075:
        add_text(f"{name}_CenterA", "FILM", 0.00205, (0, 0.00125, z_top + 0.00016),
                 M("Ink_Engrave"), coll, parent=d, rot=(0, 0, 0), font=FONT_BOLD,
                 align_x='CENTER', align_y='CENTER', extrude=0.000018)
        add_text(f"{name}_CenterB", "SIMULATION", 0.00136, (0, -0.00155, z_top + 0.00016),
                 M("Ink_Engrave"), coll, parent=d, rot=(0, 0, 0), font=FONT_BOLD,
                 align_x='CENTER', align_y='CENTER', extrude=0.000018, spacing=1.0,
                 scale_x=0.82)
    elif label_radius > 0.0060:
        add_text(f"{name}_CenterA", "SHUTTER", 0.00146, (0, 0.0001, z_top + 0.00016),
                 M("Ink_Engrave"), coll, parent=d, rot=(0, 0, 0), font=FONT_BOLD,
                 align_x='CENTER', align_y='CENTER', extrude=0.000018, scale_x=0.82)
    else:
        add_text(f"{name}_CenterA", "EV", 0.00166, (0, 0.0001, z_top + 0.00016),
                 M("Ink_Engrave"), coll, parent=d, rot=(0, 0, 0), font=FONT_BOLD,
                 align_x='CENTER', align_y='CENTER', extrude=0.000018)
    # tiny index tick on the dial edge (front)
    cylinder(f"{name}_Tick", 0.00042, 0.00006,
             (0, -(R * 0.86), z_top + 0.00006), 'Z', coll,
             mat=M("Ink_Orange"), parent=d, segs=14)
    return d


def make_button(coll, root, name, x, y, z, r, depth, axis='Y', mat=None,
                base_mat=None):
    """Small push button with a thin base ring (axis = protrusion direction)."""
    mat = mat or M("AL_Dark")
    base_mat = base_mat or M("Steel_Dark")
    if axis == 'Y':
        cylinder(f"{name}_Ring", r * 1.28, 0.0009, (x, y + 0.0002, z), 'Y', coll,
                 mat=base_mat, parent=root, segs=32, chamfer=0.0002)
        cylinder(f"{name}", r, depth, (x, y + depth / 2.0, z), 'Y', coll,
                 mat=mat, parent=root, segs=32, chamfer=r * 0.22)
    elif axis == 'Z':
        cylinder(f"{name}_Ring", r * 1.28, 0.0007, (x, y, z + 0.0001), 'Z', coll,
                 mat=base_mat, parent=root, segs=32, chamfer=0.00018)
        cylinder(f"{name}", r, depth, (x, y, z + depth / 2.0), 'Z', coll,
                 mat=mat, parent=root, segs=32, chamfer=r * 0.22)


def wrap_patch(name, sections, th0_deg, th1_deg, n_theta, coll, mat, parent,
               thickness=0.0012, bevel=0.00035):
    """Open superellipse wrap around the body back/sides, solidified outward."""
    rings = []
    for (z, a, b, n) in sections:
        pts = []
        for i in range(n_theta + 1):
            th = math.radians(th0_deg + (th1_deg - th0_deg) * i / n_theta)
            c, s = math.cos(th), math.sin(th)
            x = a * math.copysign(abs(c) ** (2.0 / n), c)
            y = b * math.copysign(abs(s) ** (2.0 / n), s)
            pts.append((x, y, z))
        rings.append(pts)
    R, C = len(rings), n_theta + 1
    verts = [p for ring in rings for p in ring]
    faces = []
    for r in range(R - 1):
        for i in range(C - 1):
            a = r * C + i
            b = r * C + i + 1
            c = (r + 1) * C + i + 1
            d = (r + 1) * C + i
            faces.append((a, b, c, d))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=True, recalc=False)
    sol = obj.modifiers.new("Leather_Thickness", 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 1.0
    sol.use_even_offset = True
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=2, angle=40)
    return obj


# ----------------------------------------------------------------------------
# Body, plates, grip, leather
# ----------------------------------------------------------------------------

def build_body(coll, root):
    # main satin aluminium monocoque
    body = superellipse_loft("Body_Core", [
        (0.0072, 0.0606, 0.0226, 3.8, 0, 0),
        (0.0100, 0.0614, 0.0235, 3.65, 0, 0),
        (0.0220, 0.0620, 0.0240, 3.6, 0, 0),
        (0.0380, 0.0620, 0.0240, 3.6, 0, 0),
        (0.0500, 0.0618, 0.0238, 3.62, 0, 0),
        (0.0562, 0.0604, 0.0230, 3.8, 0, 0),
    ], coll, mat=M("AL_SatinBody"), parent=root, count=120, sharp_angle=46)
    add_bevel(body, width=0.00045, segments=2, angle=32)

    # bottom plate (satin aluminium)
    bottom = superellipse_loft("Bottom_Plate", [
        (0.0000, 0.0586, 0.0206, 4.0, 0, 0),
        (0.0005, 0.0602, 0.0222, 3.9, 0, 0),
        (0.0022, 0.0614, 0.0234, 3.8, 0, 0),
        (0.0058, 0.0620, 0.0240, 3.7, 0, 0),
        (0.0068, 0.0619, 0.0239, 3.7, 0, 0),
    ], coll, mat=M("AL_Satin"), parent=root, count=120, sharp_angle=42)
    add_bevel(bottom, width=0.00055, segments=3, angle=30)

    # dark seam between bottom plate and body
    superellipse_loft("Seam_Bottom", [
        (0.0067, 0.0612, 0.0232, 3.7, 0, 0),
        (0.0078, 0.0612, 0.0232, 3.7, 0, 0),
    ], coll, mat=M("Seam"), parent=root, count=96, sharp_angle=50)

    # dark seam between body and top plate
    superellipse_loft("Seam_Top", [
        (0.0560, 0.0601, 0.0227, 3.8, 0, 0),
        (0.0575, 0.0601, 0.0227, 3.8, 0, 0),
    ], coll, mat=M("Seam"), parent=root, count=96, sharp_angle=50)

    # top plate with sloped shoulders
    top = superellipse_loft("Top_Plate", [
        (0.0572, 0.0615, 0.0242, 3.85, 0, 0),
        (0.0580, 0.0625, 0.0248, 3.65, 0, 0),
        (0.0602, 0.0624, 0.0247, 3.65, 0, 0),
        (0.0632, 0.0610, 0.0238, 3.8, 0, 0),
        (0.0652, 0.0593, 0.0226, 4.0, 0, 0),
        (0.0662, 0.0576, 0.0213, 4.2, 0, 0),
    ], coll, mat=M("AL_Satin"), parent=root, count=120, sharp_angle=46)
    add_bevel(top, width=0.00045, segments=3, angle=28)

    # leatherette wrap around back and both ends (front centre stays aluminium)
    wrap_patch("Leatherette_Wrap", [
        (0.0094, 0.0618, 0.0238, 3.9),
        (0.0110, 0.0624, 0.0244, 3.75),
        (0.0190, 0.0626, 0.0246, 3.65),
        (0.0320, 0.0626, 0.0246, 3.6),
        (0.0450, 0.0625, 0.0245, 3.65),
        (0.0505, 0.0622, 0.0242, 3.75),
        (0.0522, 0.0616, 0.0236, 3.9),
    ], -27.0, 207.0, 110, coll, M("Leatherette"), root,
        thickness=LEATHER_T, bevel=0.00035)

    # --- sculpted rubber grip (viewer's left / photographer's right)
    rings = []
    nz = 22
    for k in range(nz + 1):
        u = k / nz
        z = 0.0055 + u * 0.0505
        bulge = 0.0105 + 0.0115 * (math.sin(math.pi * (u ** 0.82)) ** 1.18)
        front = -0.0218 - bulge
        back = -0.0160
        half_w = 0.0102 + 0.0028 * (math.sin(math.pi * min(1.0, u * 1.07)) ** 0.75)
        cx = -0.0472 + 0.0008 * math.sin(math.pi * u)
        cy = (front + back) / 2.0
        b = (back - front) / 2.0
        rings.append(superellipse_pts(half_w, b, n=2.55, count=64, z=z, cx=cx, cy=cy))
    grip = loft_rings("Grip_Rubber", rings, coll, mat=M("Rubber_Grip"), parent=root,
                      cap_bottom=True, cap_top=True, smooth=True)
    # smooth the organic grip a little
    sub = grip.modifiers.new("Subdivision", 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 2

    # satin aluminium top cap extending over the grip / front command dial
    grip_cap = superellipse_loft("Grip_TopCap", [
        (0.0540, 0.0132, 0.0078, 3.2, -0.0472, -0.0252),
        (0.0565, 0.0142, 0.0098, 3.0, -0.0472, -0.0242),
        (0.0600, 0.0140, 0.0094, 3.2, -0.0470, -0.0218),
        (0.0638, 0.0137, 0.0080, 3.6, -0.0466, -0.0178),
        (0.0662, 0.0130, 0.0066, 4.0, -0.0462, -0.0148),
    ], coll, mat=M("AL_Satin"), parent=root, count=64, sharp_angle=44)
    add_bevel(grip_cap, width=0.0005, segments=2, angle=32)

    # front thumb/finger notch under the dial (dark recess behind front command dial)
    rounded_box("FrontCmd_Recess", (0.0105, 0.0070, 0.0088),
                (-0.0462, -0.0298, 0.0578), coll, mat=M("Seam"),
                parent=root, bevel=0.0022, segments=3)

    # front command dial, axis X, partially recessed in the grip cap
    fcx, fcy, fcz = -0.0462, -0.0335, 0.0576
    knurled_ring("FrontCmd_Knurl", 0.0064, 0.00032, 0.0080, 46, 3, 'diamond', 'X',
                 (fcx, fcy, fcz), coll, mat=M("AL_Dark"), parent=root,
                 inner_radius=0.0048, close_ends=True, per_cycle=4, sharp_angle=30)
    cylinder("FrontCmd_Core", 0.0056, 0.0078, (fcx, fcy, fcz), 'X', coll,
             mat=M("AL_DarkMatte"), parent=root, segs=48, chamfer=0.0005)

    # front contact / structural accents (silver already covers rest)
    return {'root': root}


# ----------------------------------------------------------------------------
# Top plate: EVF hump, dials, shutter, hot shoe
# ----------------------------------------------------------------------------

def build_evf_and_top(coll, root):
    # EVF hump - faceted rounded pentagonal prism
    evf = superellipse_loft("EVF_Housing", [
        (0.0638, 0.0242, 0.0208, 4.5, 0, 0.0),
        (0.0672, 0.0239, 0.0207, 4.5, 0, 0.0),
        (0.0730, 0.0228, 0.0205, 4.3, 0, 0.0),
        (0.0792, 0.0210, 0.0200, 4.0, 0, 0.0),
        (0.0840, 0.0188, 0.0188, 4.0, 0, 0.0),
        (0.0863, 0.0172, 0.0175, 4.2, 0, 0.0),
        (0.0869, 0.0160, 0.0163, 4.4, 0, 0.0),
    ], coll, mat=M("AL_Satin"), parent=root, count=88, sharp_angle=44)
    add_bevel(evf, width=0.00045, segments=3, angle=28)

    # logo on the front face of the EVF
    add_text("Logo_EVF_T50", "T-50", 0.0086, (0.0, -0.02045, 0.0788), M("Ink_Dark"),
             coll, parent=root, rot=(math.radians(90), 0, 0), font=FONT_BOLD,
             spacing=1.05, extrude=0.00005, max_width=0.030)
    # thin decorative groove below logo
    box("EVF_Groove", (0.026, 0.0003, 0.00035), (0.0, -0.01995, 0.0722), coll,
        mat=M("Ink_Grey"), parent=root, bevel=0.0001, segments=1)

    # hot shoe
    box("HotShoe_Base", (0.0215, 0.0215, 0.0011), (0, -0.001, 0.08725), coll,
        mat=M("Steel_Dark"), parent=root, bevel=0.0003, segments=2)
    for sx in (-1, 1):
        box(f"HotShoe_Rail_{'L' if sx < 0 else 'R'}", (0.0030, 0.0200, 0.0022),
            (sx * 0.0078, -0.001, 0.08875), coll, mat=M("Steel"), parent=root,
            bevel=0.00045, segments=2)
        box(f"HotShoe_Lip_{'L' if sx < 0 else 'R'}", (0.0036, 0.0200, 0.00055),
            (sx * 0.0065, -0.001, 0.08995), coll, mat=M("Steel"), parent=root,
            bevel=0.00018, segments=2)
    box("HotShoe_ContactPlate", (0.0062, 0.0090, 0.0006), (0, -0.001, 0.08795),
        coll, mat=M("Plastic_Black"), parent=root, bevel=0.0002, segments=2)
    for (dx, dy) in [(-0.0017, -0.0025), (0.0017, -0.0025), (-0.0017, 0.0012),
                     (0.0017, 0.0012), (0.0, 0.0031)]:
        cylinder(f"HotShoe_Contact_{dx:.3f}_{dy:.3f}".replace('-', 'm').replace('.', 'p'),
                 0.00052, 0.00028, (dx, -0.001 + dy, 0.08835), 'Z', coll,
                 mat=M("Gold_Contact"), parent=root, segs=16)
    # flash pop-up seam on top of hump
    box("Flash_Door_Seam", (0.0250, 0.00045, 0.00022), (0, 0.0126, 0.08695),
        coll, mat=M("Seam"), parent=root, bevel=0.0001, segments=1)

    # rear eyecup (rubber frame) and EVF glass
    zc = 0.0765
    def ring_xz(ax, az, n, y, cx=0.0, cz=zc, count=72):
        pts = []
        for i in range(count):
            th = 2 * math.pi * i / count
            c, s = math.cos(th), math.sin(th)
            x = ax * math.copysign(abs(c) ** (2.0 / n), c)
            z = az * math.copysign(abs(s) ** (2.0 / n), s)
            pts.append((cx + x, y, cz + z))
        return pts

    def closed_frames(name, profiles, mat, count=72, sharp=42):
        rings = [ring_xz(ax, az, n, y, count=count) for (ax, az, n, y) in profiles]
        R, N = len(rings), len(rings[0])
        verts = [p for r in rings for p in r]
        faces = []
        for k in range(R):
            k2 = (k + 1) % R
            for i in range(N):
                a = k * N + i
                b = k * N + (i + 1) % N
                c = k2 * N + (i + 1) % N
                d = k2 * N + i
                faces.append((a, b, c, d))
        # cap inside the first/last? this closed profile is a torus-like ring
        obj = mesh_object(name, verts, faces, coll, mat=mat, parent=root,
                          smooth=True, sharp_angle=sharp, recalc=True)
        return obj

    # rubber eyecup: outer 38x26mm, inner 30x19mm, protrudes 10mm
    closed_frames("EVF_Eyecup", [
        (0.0185, 0.0124, 4.0, 0.0168),
        (0.0202, 0.0138, 4.0, 0.0246),
        (0.0192, 0.0126, 4.0, 0.0262),
        (0.0158, 0.0101, 4.0, 0.0258),
        (0.0148, 0.0092, 4.0, 0.0200),
    ], M("Rubber_Soft"), count=80, sharp=50)
    # inner plastic bezel
    closed_frames("EVF_Bezel", [
        (0.0158, 0.0101, 4.0, 0.0202),
        (0.0152, 0.0095, 4.0, 0.0209),
        (0.0140, 0.0087, 4.0, 0.0209),
        (0.0140, 0.0087, 4.0, 0.0202),
    ], M("Plastic_Black"), count=72, sharp=45)
    # eyepiece display and cover glass (sit just outside the hump rear face)
    pts2 = ring_xz(0.0136, 0.0083, 4.0, 0.02072, count=64)
    mesh_object("EVF_Display", pts2, [tuple(reversed(range(len(pts2))))], coll,
                mat=M("UI_Panel"), parent=root, smooth=True)
    pts = ring_xz(0.0139, 0.0086, 4.0, 0.02092, count=64)
    mesh_object("EVF_Glass", pts, [tuple(reversed(range(len(pts))))], coll,
                mat=M("LCD_Cover"), parent=root, smooth=True)

    # diopter wheel on the right flank of the hump (+X)
    knurled_ring("EVF_Diopter", 0.0036, 0.00024, 0.0030, 22, 1, 'straight', 'X',
                 (0.0224, 0.0055, 0.0745), coll, mat=M("AL_Machined"), parent=root,
                 inner_radius=0.0026, close_ends=True, per_cycle=4, sharp_angle=32)
    cylinder("EVF_DiopterCore", 0.0030, 0.0030, (0.0224, 0.0055, 0.0745), 'X', coll,
             mat=M("AL_Dark"), parent=root, segs=32, chamfer=0.0003)

    # --- Dials
    film_items = [('lbl', 'STD'), ('lbl', 'VIV'), ('lbl', 'AST'), ('lbl', 'CHR'),
                  ('lbl', 'RA'), ('lbl', 'CN'), ('lbl', 'NN'), ('lbl', 'ET'),
                  ('lbl', 'ACR'), ('lbl', 'F1'), ('lbl', 'F2'), ('lbl', 'C')]
    film_cx, film_cy = 0.0378, 0.0040
    film_r = 0.0128
    film = make_dial(coll, root, "Dial_FilmSim", film_cx, film_cy, film_r, 0.0063,
                     film_items, 0.00925, 0.00260, 76)

    shutter_items = [('lbl', 'A')] + [('lbl', s) for s in
                     ["4000", "2000", "1000", "500", "250", "125", "60", "30", "15", "8", "4"]]
    shutter = make_dial(coll, root, "Dial_Shutter", -0.0310, 0.0100, 0.0098, 0.0056,
                        shutter_items, 0.00735, 0.00180, 60,
                        item_colors={0: "Ink_Orange"})

    exp_labels = ["-3", "-2", "-1", "0", "+1", "+2", "+3"]
    exp_items = []
    for i, lab in enumerate(exp_labels):
        exp_items.append(('lbl', lab))
        if i < len(exp_labels) - 1:
            exp_items.append(('dot', ''))
    exp = make_dial(coll, root, "Dial_Exposure", -0.0490, 0.0115, 0.0062, 0.0046,
                    exp_items, 0.00475, 0.00172, 38)

    # fixed index marks on the top plate (front of each dial)
    box("Index_Film", (0.0009, 0.0022, 0.00014), (film_cx, film_cy - film_r - 0.0016, DIAL_Z + 0.00008),
        coll, mat=M("Ink_Orange"), parent=root, bevel=0.00004, segments=1)
    box("Index_Shutter", (0.0009, 0.0022, 0.00014), (-0.0310, 0.0100 - 0.0098 - 0.0017, DIAL_Z + 0.00008),
        coll, mat=M("Ink_Orange"), parent=root, bevel=0.00004, segments=1)
    box("Index_Exposure", (0.0008, 0.0018, 0.00014), (-0.0490, 0.0115 - 0.0062 - 0.0014, DIAL_Z + 0.00008),
        coll, mat=M("Ink_Dark"), parent=root, bevel=0.00004, segments=1)

    # film pop-up flash lever next to film dial
    box("Flash_Lever_Base", (0.0092, 0.0040, 0.0010), (film_cx, -0.0148, DIAL_Z + 0.0004),
        coll, mat=M("AL_Dark"), parent=root, bevel=0.0007, segments=2)
    box("Flash_Lever_Tab", (0.0062, 0.0024, 0.0014), (film_cx, -0.0158, DIAL_Z + 0.0014),
        coll, mat=M("AL_Dark"), parent=root, bevel=0.0005, segments=2)
    for k in range(5):
        box(f"Flash_Lever_Ridge{k}", (0.0048, 0.00038, 0.00030),
            (film_cx, -0.0164 + k * 0.00055, DIAL_Z + 0.0022), coll,
            mat=M("AL_DarkMatte"), parent=root, bevel=0.00008, segments=1)

    # --- Shutter button with power collar
    bx, by = -0.0485, -0.0120
    knurled_ring("Shutter_PowerCollar", 0.0070, 0.00022, 0.0019, 44, 3, 'diamond', 'Z',
                 (bx, by, DIAL_Z + 0.0010), coll, mat=M("AL_Dark"), parent=root,
                 inner_radius=0.0048, close_ends=True, per_cycle=4, sharp_angle=30)
    cylinder("PowerCollar_Top", 0.0067, 0.0005, (bx, by, DIAL_Z + 0.00215), 'Z', coll,
             mat=M("AL_Dark"), parent=root, segs=48, chamfer=0.00015)
    cylinder("Shutter_Collar", 0.0055, 0.0017, (bx, by, DIAL_Z + 0.0032), 'Z', coll,
             mat=M("AL_Machined"), parent=root, segs=48, chamfer=0.00035)
    prof = [(0.0039, -0.0022), (0.0046, -0.0018), (0.0046, 0.0016), (0.0041, 0.0021),
            (0.0020, 0.00225)]
    lathe("Shutter_Button", prof, 48, 'Z', coll, mat=M("AL_Satin"), parent=root,
          loc=(bx, by, DIAL_Z + 0.0062), cap_start=True, cap_end=True, sharp_angle=40)
    cylinder("Shutter_Thread", 0.00105, 0.0004, (bx, by, DIAL_Z + 0.0085), 'Z', coll,
             mat=M("Dial_Back"), parent=root, segs=24)
    # ON / OFF micro markings on top plate around collar
    add_text("Shutter_ON", "ON", 0.0011, (bx + 0.0082, by + 0.0022, DIAL_Z + 0.00015),
             M("Ink_Dark"), coll, parent=root, rot=(0, 0, math.radians(-25)),
             font=FONT_BOLD, extrude=0.00001)
    add_text("Shutter_OFF", "OFF", 0.0011, (bx - 0.0085, by + 0.0008, DIAL_Z + 0.00015),
             M("Ink_Dark"), coll, parent=root, rot=(0, 0, math.radians(205)),
             font=FONT_BOLD, extrude=0.00001)

    # Fn button
    make_button(coll, root, "Button_Fn", -0.0405, -0.0032, DIAL_Z, 0.0019, 0.0014,
                axis='Z', mat=M("AL_Dark"), base_mat=M("AL_Machined"))
    add_text("Label_Fn", "Fn", 0.00125, (-0.0405, -0.0064, DIAL_Z + 0.00015), M("Ink_Dark"),
             coll, parent=root, font=FONT_BOLD, extrude=0.00001)

    # top plate front logo / tagline on viewer right
    add_text("Logo_Body_T50", "T-50", 0.0050, (0.0365, -0.02442, 0.0610), M("Ink_Dark"),
             coll, parent=root, rot=(math.radians(90), 0, 0), font=FONT_BOLD,
             spacing=1.04, extrude=0.00004, max_width=0.0175)
    # short thin accent line on top plate face
    box("TopPlate_FrontLine", (0.0120, 0.00025, 0.00032), (0.0365, -0.02465, 0.0645),
        coll, mat=M("Ink_Grey"), parent=root, bevel=0.00008, segments=1)

    return {'film': film, 'shutter': shutter, 'exposure': exp}


# ----------------------------------------------------------------------------
# Front details
# ----------------------------------------------------------------------------

def build_front(coll, root):
    # machined mount collar on body (lens root sits inside)
    collar_prof = [
        (0.0322, -0.0222), (0.0360, -0.0222), (0.0370, -0.0232),
        (0.0370, -0.0252), (0.0352, -0.0268), (0.0315, -0.0268),
        (0.0315, -0.0222),
    ]
    lathe("Body_MountCollar", collar_prof, 96, 'Y', coll, mat=M("AL_Machined"),
          parent=root, loc=(0, 0, LENS_Z), closed_profile=True, sharp_angle=36)

    # lens release button (viewer right, below mount)
    rx, rz = 0.0400, 0.0292
    cylinder("LensRelease_Bezel", 0.0040, 0.0020, (rx, -0.0238, rz), 'Y', coll,
             mat=M("AL_Satin"), parent=root, segs=36, chamfer=0.0004)
    cylinder("LensRelease_Button", 0.0028, 0.0028, (rx, -0.0252, rz), 'Y', coll,
             mat=M("AL_Dark"), parent=root, segs=36, chamfer=0.0006)

    # self-timer / AF assist lamp (viewer left of mount)
    lx, lz = -0.0280, 0.0528
    lamp_prof = [(0.0026, -0.0008), (0.0032, -0.0004), (0.0032, 0.0008),
                 (0.0026, 0.0012), (0.0023, 0.0012), (0.0023, -0.0008)]
    lathe("SelfTimer_Bezel", lamp_prof, 36, 'Y', coll, mat=M("AL_Satin"), parent=root,
          loc=(lx, -0.0237, lz), closed_profile=True, sharp_angle=40)
    # slightly domed amber window
    spherical_cap_y("SelfTimer_Lamp", 0.00215, 0.0006, -0.0246, coll,
                    mat=M("Glass_Amber"), parent=root, loc=(lx, 0.0, lz),
                    segs=32, rings=5)

    # small silver nameplate strip under logo on EVF front? skip
    # tiny AF assist micro-lamp right of mount? not needed
    return {}


# ----------------------------------------------------------------------------
# Lens: T 18-55mm F2.8-4 OIS (original brand-neutral design)
# ----------------------------------------------------------------------------

def build_lens(coll, root):
    lens_root = empty("Lens_Root", coll, loc=(0, 0, LENS_Z), parent=root, size=0.04)
    # --- mount flange (silver machined) + steel bayonet ring
    flange_prof = [
        (0.0268, -0.0238), (0.0316, -0.0238), (0.0324, -0.0245),
        (0.0324, -0.0258), (0.0314, -0.0266), (0.0272, -0.0266),
    ]
    lathe("Lens_MountFlange", flange_prof, 96, 'Y', coll, mat=M("AL_Machined"),
          parent=lens_root, closed_profile=True, sharp_angle=36)
    bayonet_prof = [
        (0.0276, -0.0260), (0.0298, -0.0260), (0.0304, -0.0267),
        (0.0304, -0.0290), (0.0296, -0.0298), (0.0276, -0.0298),
    ]
    lathe("Lens_Bayonet", bayonet_prof, 96, 'Y', coll, mat=M("Steel"),
          parent=lens_root, closed_profile=True, sharp_angle=36)
    cylinder("Lens_MountPlate", 0.0280, 0.0006, (0, -0.02655, 0), 'Y', coll,
             mat=M("Dial_Back"), parent=lens_root, segs=64)
    # red mount index dot on flange top
    cylinder("Lens_IndexDot", 0.00085, 0.00045, (0, -0.02675, 0.0318), 'Y', coll,
             mat=M("Ink_Red"), parent=lens_root, segs=20)

    # --- rear barrel (static)
    rear_prof = [
        (0.0296, -0.0296), (0.0305, -0.0304), (0.0305, -0.0334),
        (0.0311, -0.0338), (0.0311, -0.0356), (0.0305, -0.0360),
        (0.0305, -0.0418), (0.0312, -0.0422), (0.0312, -0.0446), (0.0308, -0.0450),
    ]
    lathe("Lens_RearBarrel", rear_prof, 96, 'Y', coll, mat=M("AL_Dark"),
          parent=lens_root, cap_start=False, cap_end=False, sharp_angle=34)

    # --- aperture ring (rotating)
    ap_c = -0.0475
    ap_w = 0.0062
    ap_ring = empty("Aperture_Ring", coll, loc=(0, ap_c, 0), parent=lens_root, size=0.03)
    knurled_ring("Aperture_Knurl", 0.0318, 0.00030, ap_w, 86, 2, 'diamond', 'Y',
                 (0, 0, 0), coll, mat=M("AL_Dark"), parent=ap_ring,
                 inner_radius=0.0300, close_ends=True, per_cycle=4, sharp_angle=31)
    cylinder("Aperture_Core", 0.0302, ap_w, (0, 0, 0), 'Y', coll,
             mat=M("AL_DarkMatte"), parent=ap_ring, segs=96)
    # smooth scale band toward the rear edge, carries f-numbers
    cylinder("Aperture_ScaleBand", 0.03215, 0.0018, (0, -ap_w / 2.0 + 0.0009, 0), 'Y',
             coll, mat=M("AL_DarkMatte"), parent=ap_ring, segs=96, chamfer=0.0002)
    add_arc_text("ApertureLbl", "2.8   4   5.6   8   11   16   22", 0.03235, 0.00205,
                 -ap_w / 2.0 + 0.0010, M("Ink_White"), coll, parent=ap_ring,
                 font=FONT_BOLD, arc='top', center_deg=0.0, letter_spacing=0.10)
    # orange index on the ring top
    box("Aperture_Index", (0.0009, 0.0020, 0.00025), (0.0, -ap_w / 2.0 + 0.0008, 0.03245),
        coll, mat=M("Ink_Orange"), parent=ap_ring, bevel=0.00008, segments=1)

    # --- static mid barrel
    mid_prof = [
        (0.0308, -0.0503), (0.0312, -0.0508), (0.0312, -0.0520),
        (0.0316, -0.0523), (0.0316, -0.0536), (0.0312, -0.0539), (0.0312, -0.0558),
    ]
    lathe("Lens_MidBarrel", mid_prof, 96, 'Y', coll, mat=M("AL_Dark"),
          parent=lens_root, cap_start=False, cap_end=False, sharp_angle=34)
    # zoom focal scale just ahead of the mid barrel (fixed)
    add_arc_text("ZoomLbl", "18   24   35   55", 0.03145, 0.0021, -0.0538,
                 M("Ink_White"), coll, parent=lens_root, font=FONT_BOLD,
                 arc='top', center_deg=0.0, letter_spacing=0.10)

    # --- zoom ring (rotating), ribbed elastomer
    zm_c = -0.0618
    zm_w = 0.0120
    zoom_ring = empty("Zoom_Ring", coll, loc=(0, zm_c, 0), parent=lens_root, size=0.035)
    knurled_ring("Zoom_Ribs", 0.0332, 0.00055, zm_w, 112, 1, 'straight', 'Y',
                 (0, 0, 0), coll, mat=M("Rubber_Lens"), parent=zoom_ring,
                 inner_radius=0.0312, close_ends=True, per_cycle=4, sharp_angle=34)
    cylinder("Zoom_Core", 0.0314, zm_w, (0, 0, 0), 'Y', coll,
             mat=M("AL_DarkMatte"), parent=zoom_ring, segs=96)

    # --- static connector ring
    conn_prof = [
        (0.0312, -0.0674), (0.0326, -0.0678), (0.0326, -0.0702), (0.0316, -0.0706),
    ]
    lathe("Lens_Connector", conn_prof, 96, 'Y', coll, mat=M("AL_Dark"),
          parent=lens_root, cap_start=False, cap_end=False, sharp_angle=34)

    # --- satin machined silver ring
    silver_prof = [
        (0.0312, -0.0704), (0.0330, -0.0704), (0.0342, -0.0712),
        (0.0342, -0.0732), (0.0332, -0.0739), (0.0312, -0.0739),
    ]
    lathe("Lens_SilverRing", silver_prof, 96, 'Y', coll, mat=M("AL_Satin"),
          parent=lens_root, closed_profile=True, sharp_angle=34)

    # --- focus ring (rotating), silver diamond knurl
    fo_c = -0.0790
    fo_w = 0.0104
    focus_ring = empty("Focus_Ring", coll, loc=(0, fo_c, 0), parent=lens_root, size=0.035)
    knurled_ring("Focus_Knurl", 0.0342, 0.00036, fo_w, 124, 2, 'diamond', 'Y',
                 (0, 0, 0), coll, mat=M("AL_Machined"), parent=focus_ring,
                 inner_radius=0.0320, close_ends=True, per_cycle=4, sharp_angle=30)
    cylinder("Focus_Core", 0.0322, fo_w, (0, 0, 0), 'Y', coll,
             mat=M("AL_DarkMatte"), parent=focus_ring, segs=96)

    # --- front barrel with inner step and text ring
    front_prof = [
        (0.0322, -0.0838), (0.0340, -0.0844), (0.0342, -0.0852),
        (0.0342, -0.0918), (0.0337, -0.0926), (0.0337, -0.1008),
        (0.0331, -0.1024), (0.0298, -0.1024), (0.0294, -0.0992),
        (0.0282, -0.0962), (0.0262, -0.0962), (0.0262, -0.0838),
    ]
    lathe("Lens_FrontBarrel", front_prof, 120, 'Y', coll, mat=M("AL_Dark"),
          parent=lens_root, closed_profile=True, sharp_angle=34)
    # fine decorative grooves on outer front barrel
    for gy in (-0.0898, -0.0912):
        r_g = 0.03425
        gp = [(r_g - 0.00012, -0.00014), (r_g + 0.00006, -0.00008),
              (r_g + 0.00006, 0.00008), (r_g - 0.00012, 0.00014)]
        lathe(f"Lens_Groove_{gy:.4f}".replace('-', 'm').replace('.', 'p'), gp, 120, 'Y',
              coll, mat=M("AL_DarkMatte"), parent=lens_root, loc=(0, gy, 0),
              closed_profile=True)
    # inner matte lens seat
    seat_prof = [
        (0.0266, -0.0962), (0.0266, -0.0932), (0.0258, -0.0922),
        (0.0258, -0.0872), (0.0250, -0.0862), (0.0250, -0.0974),
        (0.0266, -0.0974),
    ]
    lathe("Lens_Seat", seat_prof, 96, 'Y', coll, mat=M("AL_DarkMatte"),
          parent=lens_root, closed_profile=True, sharp_angle=36)

    # white lettering on the front annulus
    add_arc_text("FrontTxt_Top", "T 18-55mm 1:2.8-4 OIS", 0.03055, 0.00172, -0.10260,
                 M("Ink_White"), coll, parent=lens_root, font=FONT_BOLD,
                 arc='top', center_deg=0.0, letter_spacing=0.12)
    add_arc_text("FrontTxt_Bottom", "ASPHERICAL  *  O62  *  SUPER EBC", 0.03045, 0.00156,
                 -0.10260, M("Ink_White"), coll, parent=lens_root, font=FONT_BOLD,
                 arc='bottom', center_deg=0.0, letter_spacing=0.11)
    # tiny orange dot marking on front rim
    cylinder("Lens_FrontDot", 0.00062, 0.00022, (0.0306, -0.10252, 0.0), 'Y', coll,
             mat=M("Ink_Orange"), parent=lens_root, segs=16)

    # distance scale on front barrel rim (static) just ahead of focus ring
    add_arc_text("DistLbl", "0.3  0.5  1  2  inf", 0.03415, 0.00172, -0.08455,
                 M("Ink_White"), coll, parent=lens_root, font=FONT_BOLD,
                 arc='top', center_deg=0.0, letter_spacing=0.11)

    # --- inner optics
    # dark backing disc deep inside
    cylinder("Lens_InnerBack", 0.0245, 0.0008, (0, -0.0695, 0), 'Y', coll,
             mat=M("Dial_Back"), parent=lens_root, segs=64)
    # iris: nine overlapping blades at y = -0.0750
    iris_y = -0.0750
    for i in range(9):
        a0 = 2.0 * math.pi * i / 9.0
        pts_rz = [(0.0062, -0.38), (0.0178, -0.55), (0.0188, 0.30), (0.0068, 0.46)]
        verts = []
        for (r, da) in pts_rz:
            ang = a0 + da
            verts.append((r * math.cos(ang), iris_y, r * math.sin(ang)))
        mesh_object(f"Lens_Iris_Blade{i}", verts, [(0, 1, 2, 3)], coll,
                    mat=M("Steel_Dark") if i % 2 == 0 else M("AL_DarkMatte"),
                    parent=lens_root, smooth=False, recalc=False)
    # iris outer housing ring
    iris_housing = [
        (0.0205, -0.0730), (0.0246, -0.0730), (0.0246, -0.0750),
        (0.0205, -0.0750),
    ]
    lathe("Lens_IrisHousing", iris_housing, 72, 'Y', coll, mat=M("AL_DarkMatte"),
          parent=lens_root, closed_profile=True, sharp_angle=36)
    # concentric inner barrel steps visible through the front element
    def inner_ring(nm, r_in, r_out, yc, w, mat, c=0.00025):
        prof = [(r_in, -w / 2), (r_out - c, -w / 2), (r_out, -w / 2 + c),
                (r_out, w / 2 - c), (r_out - c, w / 2), (r_in, w / 2)]
        return lathe(nm, prof, 96, 'Y', coll, mat=mat, parent=lens_root,
                     loc=(0, yc, 0), closed_profile=True, sharp_angle=34)
    inner_ring("Lens_InnerRingA", 0.0216, 0.0247, -0.0952, 0.0016, M("AL_Dark"))
    inner_ring("Lens_InnerRingB", 0.0189, 0.0226, -0.0898, 0.0015, M("AL_DarkMatte"))
    inner_ring("Lens_InnerRingC", 0.0168, 0.0204, -0.0838, 0.0013, M("Steel_Dark"))
    # middle glass element
    spherical_cap_y("Lens_Element2", 0.0180, 0.0026, -0.0798, coll,
                    mat=M("Glass_Inner"), parent=lens_root, segs=64, rings=10)
    # rear-most element (very subtle)
    spherical_cap_y("Lens_Element3", 0.0150, 0.0020, -0.0718, coll,
                    mat=M("Glass_Inner"), parent=lens_root, segs=48, rings=8)
    # front element, bulging through the front annulus
    spherical_cap_y("Lens_FrontGlass", 0.0252, 0.0064, -0.0980, coll,
                    mat=M("Glass_Coated"), parent=lens_root, segs=96, rings=18)
    # thin rubber ring hiding the glass edge
    lip_prof = [
        (0.0248, -0.0972), (0.0264, -0.0972), (0.0264, -0.0996),
        (0.0252, -0.1004), (0.0248, -0.1004),
    ]
    lathe("Lens_GlassSeatRing", lip_prof, 96, 'Y', coll, mat=M("AL_DarkMatte"),
          parent=lens_root, closed_profile=True, sharp_angle=38)

    return {'lens_root': lens_root, 'aperture': ap_ring, 'zoom': zoom_ring,
            'focus': focus_ring}


# ----------------------------------------------------------------------------
# Rear: LCD UI, controls, thumb rest
# ----------------------------------------------------------------------------

def ui_rect(name, u, v, w, h, y, mat, coll, parent, cx=0.008, cz=0.0350):
    """Axis-aligned emissive rectangle on the rear LCD. (u,v) = rear-view coords."""
    x0 = cx - (u + w / 2.0)
    x1 = cx - (u - w / 2.0)
    z0, z1 = cz + v - h / 2.0, cz + v + h / 2.0
    verts = [(x0, y, z0), (x0, y, z1), (x1, y, z1), (x1, y, z0)]
    return mesh_object(name, verts, [(0, 1, 2, 3)], coll, mat=mat, parent=parent,
                       smooth=False, recalc=False)


def ui_poly(name, uvs, y, mat, coll, parent, cx=0.008, cz=0.0350):
    verts = [(cx - (u + cx * 0), y, cz + v) for (u, v) in uvs]
    verts = [(cx - u, y, cz + v) for (u, v) in uvs]
    faces = []
    for i in range(1, len(uvs) - 1):
        faces.append((0, i + 1, i))
    return mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                       smooth=False, recalc=False)


def ui_text(name, text, u, v, y, size, mat, coll, parent, font=FONT_BOLD,
            align_x='CENTER', max_width=None):
    return add_text(name, text, size, (0.008 - u, y, 0.0350 + v), mat, coll,
                    parent=parent, basis=((-1, 0, 0), (0, 0, 1)), font=font,
                    align_x=align_x, align_y='CENTER', extrude=0.000008,
                    max_width=max_width)


def build_rear(coll, root):
    # screen base coordinates
    scx, scz = 0.008, 0.0350
    bez_y = back_y(scx) + 0.0018
    bezel = rounded_box("LCD_Bezel", (0.0620, 0.0032, 0.0410), (scx, bez_y, scz), coll,
                        mat=M("Plastic_Black"), parent=root, bevel=0.0022, segments=4)
    # satin metal trim around the LCD back plate (slim frame)
    rounded_box("LCD_Trim", (0.0634, 0.0011, 0.0424), (scx, bez_y - 0.0008, scz), coll,
                mat=M("AL_Dark"), parent=root, bevel=0.0026, segments=3)
    y_glass = bez_y + 0.00162
    # dark glass backing
    ui_rect("LCD_GlassBase", 0.0, 0.0, 0.0548, 0.0338, y_glass + 0.00002,
            M("UI_Panel"), coll, root, cx=scx, cz=scz)
    y = y_glass + 0.00012
    HW, HH = 0.0274, 0.0169

    # --- stylised "live view" landscape inside the UI
    # sky gradient plane (mesh object with Generated coords: Z gradient)
    # plane spans u in [-HW, HW], v in [-0.0010, HH]
    v0, v1 = -0.0010, HH
    sk_x0, sk_x1 = scx - HW, scx + HW
    mesh_object("LCD_Sky", [
        (sk_x0, y + 0.00001, scz + v0), (sk_x0, y + 0.00001, scz + v1),
        (sk_x1, y + 0.00001, scz + v1), (sk_x1, y + 0.00001, scz + v0),
    ], [(0, 1, 2, 3)], coll, mat=M("UI_Sky"), parent=root, smooth=False, recalc=False)
    # water below horizon
    ui_rect("LCD_Water", 0.0, (v0 - HH) / 2.0 + 0.0004, 2 * HW, HH + v0 - 0.0008,
            y + 0.00002, M("UI_Water"), coll, root, cx=scx, cz=scz)
    # sun disc
    sun_u, sun_v, sun_r = 0.0060, 0.0042, 0.0028
    segs = 28
    sv = [(scx - (sun_u + sun_r * math.cos(2 * math.pi * i / segs)),
           y + 0.00005, scz + sun_v + sun_r * math.sin(2 * math.pi * i / segs))
          for i in range(segs)]
    mesh_object("LCD_Sun", sv, [tuple(range(segs))], coll, mat=M("UI_Sun"),
                parent=root, smooth=False, recalc=False)

    # mountain silhouettes (far / mid / near) in rear-view coords (u,v)
    far = [(-HW, 0.0020), (-0.0200, 0.0042), (-0.0150, 0.0058), (-0.0105, 0.0049),
           (-0.0045, 0.0072), (0.0005, 0.0060), (0.0060, 0.0080), (0.0110, 0.0062),
           (0.0165, 0.0070), (0.0215, 0.0052), (HW, 0.0060), (HW, -0.0022), (-HW, -0.0022)]
    ui_poly("LCD_MtnFar", far, y + 0.00008, M("UI_Mountain_Far"), coll, root, cx=scx, cz=scz)
    mid = [(-HW, -0.0014), (-0.0215, 0.0008), (-0.0165, 0.0028), (-0.0120, 0.0018),
           (-0.0060, 0.0042), (-0.0010, 0.0024), (0.0040, 0.0046), (0.0098, 0.0026),
           (0.0150, 0.0036), (0.0210, 0.0016), (HW, 0.0022), (HW, -0.0028), (-HW, -0.0028)]
    ui_poly("LCD_MtnMid", mid, y + 0.00011, M("UI_Mountain_Mid"), coll, root, cx=scx, cz=scz)
    near = [(-HW, -0.0044), (-0.0200, -0.0026), (-0.0125, -0.0004), (-0.0070, -0.0020),
            (-0.0015, 0.0008), (0.0040, -0.0016), (0.0100, 0.0006), (0.0165, -0.0018),
            (0.0220, -0.0006), (HW, -0.0026), (HW, -0.0028), (-HW, -0.0028)]
    ui_poly("LCD_MtnNear", near, y + 0.00014, M("UI_Mountain_Near"), coll, root, cx=scx, cz=scz)
    # water reflection shimmer lines
    for k in range(4):
        ui_rect(f"LCD_WaterLine{k}", -0.006 + k * 0.0045, -0.0040 - k * 0.0016,
                0.012 - k * 0.0014, 0.00028, y + 0.00015, M("UI_Mountain_Far"),
                coll, root, cx=scx, cz=scz)

    # --- top info bar
    bar_top_v = HH - 0.0030
    ui_rect("LCD_TopBar", 0.0, HH - 0.0015, 2 * HW, 0.0030, y + 0.00017,
            M("UI_Bg"), coll, root, cx=scx, cz=scz)
    ui_text("LCD_TopBrand", "T-50", -0.0232, bar_top_v, y + 0.00022, 0.00175,
            M("UI_White"), coll, root, font=FONT_BOLD, align_x='CENTER')
    ui_text("LCD_TopMode", "M", -0.0138, bar_top_v, y + 0.00022, 0.00155,
            M("UI_Amber"), coll, root, font=FONT_BOLD)
    ui_text("LCD_TopShutter", "1/250", -0.0066, bar_top_v, y + 0.00022, 0.00145,
            M("UI_White"), coll, root, font=FONT_BOLD)
    ui_text("LCD_TopAperture", "F2.8", 0.0032, bar_top_v, y + 0.00022, 0.00145,
            M("UI_White"), coll, root, font=FONT_BOLD)
    ui_text("LCD_TopISO", "ISO 400", 0.0128, bar_top_v, y + 0.00022, 0.00135,
            M("UI_White"), coll, root, font=FONT_BOLD)
    # battery icon: outline + 3 bars
    bu, bv = 0.0242, bar_top_v
    ui_rect("LCD_BattOut", bu, bv, 0.0040, 0.0019, y + 0.00021, M("UI_White"), coll, root, cx=scx, cz=scz)
    ui_rect("LCD_BattIn", bu, bv, 0.0034, 0.0013, y + 0.00023, M("UI_Bg"), coll, root, cx=scx, cz=scz)
    for k in range(3):
        ui_rect(f"LCD_BattBar{k}", bu - 0.0009 + k * 0.0009, bv, 0.00062, 0.00095,
                y + 0.00025, M("UI_Green"), coll, root, cx=scx, cz=scz)
    ui_rect("LCD_BattTip", bu + 0.0022, bv, 0.00035, 0.0008, y + 0.00021, M("UI_White"),
            coll, root, cx=scx, cz=scz)

    # --- bottom info bar
    bar_bot_v = -HH + 0.00155
    ui_rect("LCD_BottomBar", 0.0, -HH + 0.00155, 2 * HW, 0.0031, y + 0.00018,
            M("UI_Bg"), coll, root, cx=scx, cz=scz)
    ui_text("LCD_BotSim", "REALA ACE", -0.0198, bar_bot_v, y + 0.00023, 0.00135,
            M("UI_Amber"), coll, root, font=FONT_BOLD)
    ui_text("LCD_BotAF", "AF-S", -0.0072, bar_bot_v, y + 0.00023, 0.00135,
            M("UI_White"), coll, root, font=FONT_BOLD)
    ui_text("LCD_BotFrames", "128/999", 0.0188, bar_bot_v, y + 0.00023, 0.00135,
            M("UI_White"), coll, root, font=FONT_BOLD)
    # record dot
    rd = [(scx - (0.0125 + 0.00045 * math.cos(2 * math.pi * i / 14)),
           y + 0.00023, scz + bar_bot_v + 0.00045 * math.sin(2 * math.pi * i / 14))
          for i in range(14)]
    mesh_object("LCD_RecDot", rd, [tuple(range(14))], coll, mat=M("UI_Red"), parent=root,
                smooth=False, recalc=False)

    # --- focus brackets + level gauge
    fb_y = y + 0.00027
    for sx in (-1, 1):
        for sz in (-1, 1):
            cu, cv = sx * 0.0092, sz * 0.0054
            # horizontal + vertical L
            ui_rect(f"LCD_FB_{sx}_{sz}_h", cu - sx * 0.0010, cv, 0.0020, 0.00022,
                    fb_y, M("UI_White"), coll, root, cx=scx, cz=scz)
            ui_rect(f"LCD_FB_{sx}_{sz}_v", cu, cv - sz * 0.0010, 0.00022, 0.0020,
                    fb_y, M("UI_White"), coll, root, cx=scx, cz=scz)
    # tiny centre cross
    ui_rect("LCD_CrossH", 0.0, 0.0, 0.0018, 0.00018, fb_y, M("UI_Dim"), coll, root, cx=scx, cz=scz)
    ui_rect("LCD_CrossV", 0.0, 0.0, 0.00018, 0.0018, fb_y, M("UI_Dim"), coll, root, cx=scx, cz=scz)
    # left vertical exposure scale
    ui_rect("LCD_ExpScale", -0.0256, 0.0, 0.00022, 0.0100, y + 0.00025, M("UI_Dim"),
            coll, root, cx=scx, cz=scz)
    ui_rect("LCD_ExpMark", -0.0248, 0.0012, 0.0009, 0.00028, y + 0.00028, M("UI_Amber"),
            coll, root, cx=scx, cz=scz)
    # histogram-like tiny bars at right-middle
    for k, hh in enumerate((0.0012, 0.0022, 0.0030, 0.0024, 0.0036, 0.0028, 0.0016)):
        ui_rect(f"LCD_Hist{k}", 0.0215 + k * 0.00065, 0.0064 - 0.0002, 0.00040, hh,
                y + 0.00025, M("UI_Cyan") if k % 2 else M("UI_Dim"), coll, root, cx=scx, cz=scz)

    # glossy cover glass in front of UI
    ui_rect("LCD_CoverGlass", 0.0, 0.0, 0.0562, 0.0352, y_glass + 0.00045,
            M("LCD_Cover"), coll, root, cx=scx, cz=scz)

    # tilt hinge barrels and seam under screen
    for hx in (-0.017, 0.033):
        cylinder(f"LCD_Hinge_{hx:.3f}".replace('-', 'm').replace('.', 'p'),
                 0.0022, 0.012, (hx, bez_y - 0.0012, scz - 0.0210), 'X', coll,
                 mat=M("Steel_Dark"), parent=root, segs=24)

    # --- rear controls
    def rear_btn(name, x, z, r, depth=0.0022, mat=None):
        yy = back_y(x) + 0.0012
        make_button(coll, root, name, x, yy + 0.0005, z, r, depth, axis='Y',
                    mat=mat or M("AL_Dark"), base_mat=M("Steel_Dark"))

    buttons = [
        ("Button_Q", -0.0532, 0.0502, 0.0023, "Q"),
        ("Button_AFON", -0.0532, 0.0420, 0.0025, "AF-ON"),
        ("Button_Menu", -0.0532, 0.0240, 0.0030, "MENU/OK"),
        ("Button_Disp", -0.0532, 0.0154, 0.0027, "DISP/BACK"),
    ]
    for (nm, x, z, r, lab) in buttons:
        rear_btn(nm, x, z, r)
        lx = -0.0442
        ly = back_y(lx) + 0.00125
        add_text(f"Label_{nm}", lab, 0.00145, (lx, ly, z), M("Ink_White"), coll,
                 parent=root, basis=((-1, 0, 0), (0, 0, 1)), font=FONT_BOLD,
                 align_x='CENTER', extrude=0.000012,
                 max_width=0.0098)

    # AF joystick
    jx, jz = -0.0382, 0.0328
    jy = back_y(jx) + 0.0012
    cylinder("Joystick_Base", 0.0048, 0.0010, (jx, jy + 0.0005, jz), 'Y', coll,
             mat=M("AL_Dark"), parent=root, segs=36, chamfer=0.0003)
    cylinder("Joystick_Stem", 0.0027, 0.0032, (jx, jy + 0.0022, jz), 'Y', coll,
             mat=M("AL_DarkMatte"), parent=root, segs=32, chamfer=0.0003)
    cylinder("Joystick_Cap", 0.0033, 0.0018, (jx, jy + 0.0040, jz), 'Y', coll,
             mat=M("Rubber_Grip"), parent=root, segs=36, chamfer=0.0008)
    add_text("Label_Joystick", "AF", 0.00145, (-0.0442, back_y(-0.0442) + 0.00125, jz),
             M("Ink_White"), coll, parent=root, basis=((-1, 0, 0), (0, 0, 1)),
             font=FONT_BOLD, extrude=0.000012)

    # rear command dial peeking from the top/rear junction
    rcx, rcy, rcz = -0.0340, 0.0148, 0.0628
    knurled_ring("RearCmd_Knurl", 0.0052, 0.00028, 0.0082, 34, 2, 'diamond', 'X',
                 (rcx, rcy, rcz), coll, mat=M("AL_Dark"), parent=root,
                 inner_radius=0.0040, close_ends=True, per_cycle=4, sharp_angle=30)
    cylinder("RearCmd_Core", 0.0046, 0.0080, (rcx, rcy, rcz), 'X', coll,
             mat=M("AL_DarkMatte"), parent=root, segs=40, chamfer=0.0004)

    # rubber thumb rest along the right-rear shoulder
    tr_rings = []
    for k in range(14):
        u = k / 13.0
        z = 0.0440 + u * 0.0120
        cy = 0.0242 + 0.0032 * math.sin(math.pi * u) + 0.0010 * u
        a = 0.0088 - 0.0012 * u
        b = 0.0036 + 0.0008 * math.sin(math.pi * u)
        tr_rings.append(superellipse_pts(a, b, n=2.6, count=40, z=z,
                                         cx=-0.0482, cy=cy))
    tr = loft_rings("ThumbRest", tr_rings, coll, mat=M("Rubber_Grip"), parent=root,
                    cap_bottom=True, cap_top=True, smooth=True)
    sub = tr.modifiers.new("Subdivision", 'SUBSURF'); sub.levels = 1; sub.render_levels = 2

    # speaker slots on the leather (top-left of the rear from viewer behind)
    for k in range(5):
        sx = 0.0458
        zz = 0.0500 - k * 0.0011
        yy = back_y(sx) + 0.00015
        box(f"SpeakerSlot{k}", (0.0040, 0.00035, 0.00045), (sx, yy, zz), coll,
            mat=M("Seam"), parent=root, bevel=0.00012, segments=1)

    # small status LED near EVF
    led_x, led_z = 0.0235, 0.0535
    cylinder("Rear_LED", 0.00075, 0.0006, (led_x, back_y(led_x) + 0.0008, led_z), 'Y',
             coll, mat=M("UI_Red"), parent=root, segs=16)

    return {}


# ----------------------------------------------------------------------------
# Sides & small details
# ----------------------------------------------------------------------------

def build_sides(coll, root):
    # strap lugs at both ends
    for sx in (-1, 1):
        x = sx * 0.0660
        z = 0.0538
        y = -0.0025
        tab = rounded_box(f"Lug_Tab_{'R' if sx > 0 else 'L'}", (0.0075, 0.0060, 0.0078),
                          (sx * 0.0620, y, z - 0.0015), coll, mat=M("AL_Satin"),
                          parent=root, bevel=0.0014, segments=3,
                          rot=(0, math.radians(sx * -20), 0))
        torus(f"Lug_Ring_{'R' if sx > 0 else 'L'}", 0.0040, 0.00105,
              (sx * 0.0662, y, z), coll, mat=M("Steel"), parent=root,
              major_segments=36, minor_segments=10, rot=(math.radians(90), 0, 0))

    # port door on the +X flank (over the leather wrap)
    px = 0.0638
    rounded_box("PortDoor", (0.0014, 0.0195, 0.0235), (px, 0.0055, 0.0335), coll,
                mat=M("AL_Dark"), parent=root, bevel=0.0024, segments=3)
    box("Port_USB", (0.0005, 0.0078, 0.0022), (px + 0.0008, 0.0055, 0.0382), coll,
        mat=M("Seam"), parent=root, bevel=0.0006, segments=2)
    box("Port_HDMI", (0.0005, 0.0092, 0.0032), (px + 0.0008, 0.0055, 0.0318), coll,
        mat=M("Seam"), parent=root, bevel=0.0007, segments=2)
    # tiny raised grip ridge on port door
    box("PortDoor_Ridge", (0.0005, 0.0012, 0.0070), (px + 0.0008, -0.0015, 0.0335), coll,
        mat=M("AL_Machined"), parent=root, bevel=0.0002, segments=1)
    # embossed labels on the side, facing +X
    add_text("PortLabel_USB", "USB-C", 0.00165, (px + 0.00095, 0.0055, 0.0409),
             M("Ink_White"), coll, parent=root, basis=((0, -1, 0), (0, 0, 1)),
             font=FONT_BOLD, extrude=0.00001)
    add_text("PortLabel_HDMI", "HDMI", 0.00165, (px + 0.00095, 0.0055, 0.0283),
             M("Ink_White"), coll, parent=root, basis=((0, -1, 0), (0, 0, 1)),
             font=FONT_BOLD, extrude=0.00001)

    # tiny decorative vents on the other flank (over leather, subtle)
    for k in range(6):
        yy = -0.004 + k * 0.0022
        box(f"SideVent_{k}", (0.00035, 0.0011, 0.0032), (-0.0635, yy, 0.0448), coll,
            mat=M("Seam"), parent=root, bevel=0.00012, segments=1)

    # front microphone pinhole cluster (near top-left of front face)
    for k in range(3):
        cylinder(f"MicHole_{k}", 0.00045, 0.00035,
                 (0.0300 + k * 0.0018, -0.0240, 0.0508), 'Y', coll,
                 mat=M("Seam"), parent=root, segs=12)
    return {}


# ----------------------------------------------------------------------------
# Entry point
# ----------------------------------------------------------------------------

def build_camera():
    coll = ensure_collection("CAMERA_T50")
    # clear existing camera collection content on rebuild
    for obj in list(coll.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    root = empty("T50_Root", coll, loc=(0, 0, 0), size=0.05, display_type='ARROWS')

    build_body(coll, root)
    top = build_evf_and_top(coll, root)
    build_front(coll, root)
    lens = build_lens(coll, root)
    rear = build_rear(coll, root)
    sides = build_sides(coll, root)

    info = {
        'collection': coll,
        'root': root,
        'film_dial': top['film'],
        'shutter_dial': top['shutter'],
        'exposure_dial': top['exposure'],
        'aperture_ring': lens['aperture'],
        'zoom_ring': lens['zoom'],
        'focus_ring': lens['focus'],
        'lens_root': lens['lens_root'],
    }
    return info
