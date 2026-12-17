"""Procedural OTTAGONO moka pot (3 cups, cast aluminium + black bakelite) for Blender 5.x.

Local coords: Z up, base at z=0, spout towards -X, handle/hinge towards +X,
safety valve and stamping on the front flat (-Y).
"""
import bpy
import math
from mathutils import Vector, Matrix

from mokalib import (
    ensure_collection, empty, mesh_object, add_bevel, loft_rings, box, rounded_box,
    lathe, cylinder, torus, revolve_solid, prism_polygon, add_text,
    FONT_BOLD, FONT_REGULAR,
)
from moka_materials import M

# ---------------- key dimensions ----------------
H_BOILER = 0.0755
Z_WAIST = 0.0780
Z_RIM = 0.1410
HINGE_PIVOT = Vector((0.0390, 0.0, 0.1410))
Z_COFFEE_REST = 0.1030
Z_COFFEE_FULL = 0.1372
LID_OPEN_DEG = 104.0

# octagon: flat sides at 0,45,90... deg (so flats face +X/-X/+Y/-Y)
def oct_ring(af, z, cx=0.0, cy=0.0):
    R = af / (2.0 * math.cos(math.pi / 8.0))
    pts = []
    for k in range(8):
        a = math.pi / 8.0 + k * math.pi / 4.0
        pts.append((cx + R * math.cos(a), cy + R * math.sin(a), z))
    return pts


def oct_loft(name, sections, coll, mat, parent=None, cx=0.0, cy=0.0,
             cap_bottom=True, cap_top=True, bevel=0.0022, bevel_segs=3):
    rings = [oct_ring(af, z, cx=cx, cy=cy) for (z, af) in sections]
    obj = loft_rings(name, rings, coll, mat=mat, parent=parent,
                     cap_bottom=cap_bottom, cap_top=cap_top, smooth=True)
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=bevel_segs, angle=22.0, harden=True, weighted=True)
    return obj


def catmull_rom(pts, per_seg=8):
    pts = [Vector(p) for p in pts]
    out = []
    n = len(pts)
    for i in range(n - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n - 1, i + 2)]
        for k in range(per_seg):
            t = k / per_seg
            t2, t3 = t * t, t * t * t
            p = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                       (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append(p)
    out.append(pts[-1])
    return out


def build_case(coll, root):
    # ---------------- boiler (lower chamber)
    boiler_sections = [
        (0.0000, 0.0788), (0.0038, 0.0808), (0.0120, 0.0824),
        (0.0260, 0.0850), (0.0420, 0.0882), (0.0560, 0.0906),
        (0.0640, 0.0914), (0.0685, 0.0903), (0.0722, 0.0838),
        (0.0750, 0.0740),
    ]
    boiler = oct_loft("Boiler", boiler_sections, coll, M("Al_Cast"), parent=root,
                      bevel=0.0015, bevel_segs=3)
    # small base foot ring / recess plate
    oct_loft("Base_Foot", [(0.0000, 0.0790), (0.0025, 0.0798), (0.0052, 0.0806)],
             coll, M("Al_Cast"), parent=root, bevel=0.0012, bevel_segs=2)
    # dark stamped ring on the bottom rim
    box("Base_Seam", (0.062, 0.062, 0.0006), (0, 0, 0.0004), coll,
        mat=M("Rubber_Dark"), parent=root)

    # ---------------- gasket at the waist
    oct_loft("Gasket", [(0.0748, 0.0768), (0.0760, 0.0800), (0.0784, 0.0800),
                        (0.0794, 0.0768)], coll, M("Rubber_Dark"), parent=root,
             bevel=0.0010, bevel_segs=2)

    # ---------------- upper chamber with hollow interior (open under the lid)
    outer = [
        (0.0786, 0.0732), (0.0805, 0.0768), (0.0845, 0.0830),
        (0.0905, 0.0888), (0.0990, 0.0914), (0.1090, 0.0916),
        (0.1200, 0.0900), (0.1290, 0.0864), (0.1352, 0.0802),
        (0.1390, 0.0726), (0.1410, 0.0688),
    ]
    inner = [
        (0.1410, 0.0594), (0.1360, 0.0606), (0.1280, 0.0628),
        (0.1160, 0.0632), (0.1040, 0.0592), (0.0960, 0.0480),
        (0.0930, 0.0340), (0.0930, 0.0200),
    ]
    rings = [oct_ring(af, z) for (z, af) in outer] + [oct_ring(af, z) for (z, af) in inner]
    upper = loft_rings("UpperChamber", rings, coll, mat=M("Al_Cast"), parent=root,
                       cap_bottom=True, cap_top=True, smooth=True)
    add_bevel(upper, width=0.0015, segments=3, angle=30.0, harden=True, weighted=True)

    # polished collar rim around the chamber opening
    rim_ring = loft_rings("Chamber_Rim", [oct_ring(0.0708, 0.1400), oct_ring(0.0716, 0.1416),
                                          oct_ring(0.0692, 0.1422), oct_ring(0.0686, 0.1408)],
                          coll, mat=M("Al_Machined"), parent=root, cap_bottom=False,
                          cap_top=False, smooth=True)
    sol = rim_ring.modifiers.new("Solidify", 'SOLIDIFY'); sol.thickness = 0.0012; sol.offset = 0.0
    add_bevel(rim_ring, width=0.0007, segments=2, angle=30.0)

    # ---------------- spout (-X side, V pouring lip)
    sv = [
        (-0.0340, -0.0125, 0.1278), (-0.0340, 0.0125, 0.1278),
        (-0.0335, -0.0118, 0.1412), (-0.0335, 0.0118, 0.1412),
        (-0.0610, -0.0040, 0.1316), (-0.0610, 0.0040, 0.1316),
        (-0.0605, -0.0036, 0.1392), (-0.0605, 0.0036, 0.1392),
    ]
    sf = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    spout = mesh_object("Spout", sv, sf, coll, mat=M("Al_Cast"), parent=root,
                        smooth=True, sharp_angle=38.0, recalc=True)
    add_bevel(spout, width=0.0011, segments=2, angle=28.0)

    # ---------------- safety valve on the front flat (-Y)
    valve = empty("Valve_Root", coll, loc=(0.010, -0.0432, 0.0335), parent=root, size=0.012)
    valve.rotation_euler = (math.pi / 2.0, 0.0, 0.0)   # local +Z -> world -Y
    cylinder("Valve_Hex", 0.0066, 0.0028, (0, 0, 0.0014), 'Z', coll, mat=M("Brass"),
             parent=valve, segs=6, chamfer=0.0)
    cylinder("Valve_Neck", 0.0042, 0.0044, (0, 0, 0.0047), 'Z', coll, mat=M("Brass"),
             parent=valve, segs=32, chamfer=0.0006)
    cylinder("Valve_Cap", 0.0052, 0.0017, (0, 0, 0.0078), 'Z', coll, mat=M("Brass"),
             parent=valve, segs=40, chamfer=0.0006)
    cylinder("Valve_Pin", 0.0015, 0.0032, (0, 0, 0.0101), 'Z', coll, mat=M("Brass"),
             parent=valve, segs=20, chamfer=0.0003)
    cylinder("Valve_Hole", 0.00055, 0.0004, (0, 0, 0.0118), 'Z', coll,
             mat=M("Ink_Engrave"), parent=valve, segs=12)

    # ---------------- stamped lettering on the boiler front flat
    add_text("Stamp_Brand", "OTTAGONO", 0.0072, (0.0, -0.04615, 0.0592), M("Ink_Engrave"),
             coll, parent=root, rot=(math.pi / 2.0, 0, 0), font=FONT_BOLD,
             align_x='CENTER', align_y='CENTER', extrude=0.00006, spacing=1.10,
             max_width=0.0500)
    add_text("Stamp_Size", "3 TAZZE  -  ALLUMINIO", 0.0030, (0.0, -0.04525, 0.0518),
             M("Ink_Engrave"), coll, parent=root, rot=(math.pi / 2.0, 0, 0), font=FONT_BOLD,
             align_x='CENTER', align_y='CENTER', extrude=0.00005, spacing=1.10,
             max_width=0.0370)

    # ---------------- handle (black bakelite D-loop on +X)
    path_xz = [
        (0.0360, 0.1248), (0.0500, 0.1292), (0.0700, 0.1302), (0.0880, 0.1226),
        (0.0968, 0.1090), (0.0940, 0.0960), (0.0810, 0.0872), (0.0600, 0.0852),
        (0.0410, 0.0888), (0.0310, 0.0920),
    ]
    pts = catmull_rom([(x, 0.0, z) for (x, z) in path_xz], per_seg=7)
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        u = i / (n - 1.0)
        # taper toward both ends
        endw = min(1.0, min(u, 1.0 - u) * 6.0 + 0.30)
        half_depth = 0.0086 * (0.72 + 0.28 * endw)
        half_thick = 0.0068 * (0.68 + 0.32 * min(1.0, min(u, 1.0 - u) * 5.0 + 0.40))
        t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        nrm = Vector((-t.z, 0.0, t.x))
        ring = []
        for k in range(22):
            a = 2.0 * math.pi * k / 22
            c, s = math.cos(a), math.sin(a)
            py = half_depth * math.copysign(abs(c) ** (2.0 / 2.6), c)
            pn = half_thick * math.copysign(abs(s) ** (2.0 / 2.6), s)
            q = p + Vector((0, py, 0)) + nrm * pn
            ring.append((q.x, q.y, q.z))
        rings.append(ring)
    handle = loft_rings("Handle", rings, coll, mat=M("Bakelite"), parent=root,
                        cap_bottom=True, cap_top=True, smooth=True)
    sub = handle.modifiers.new("Subdivision", 'SUBSURF'); sub.levels = 1; sub.render_levels = 2
    # metal collar/bosses at the two handle roots (satin aluminium, slightly proud of chamber)
    for (bz, ang) in ((0.1248, 0.0), (0.0894, 0.0)):
        pass
    # additive blending: small rounded bosses on the chamber side
    rounded_box("Handle_Boss_Top", (0.010, 0.020, 0.012), (0.0412, 0.0, 0.1252), coll,
                mat=M("Bakelite"), parent=root, bevel=0.0025, segments=3)
    rounded_box("Handle_Boss_Bot", (0.010, 0.020, 0.013), (0.0410, 0.0, 0.0898), coll,
                mat=M("Bakelite"), parent=root, bevel=0.0025, segments=3)
    # tiny polished rivets on the bosses (front/back)
    for i, bz in enumerate((0.1252, 0.0898)):
        for sy in (-1, 1):
            cylinder(f"Handle_Rivet_{i}_{sy}", 0.0021, 0.0008, (0.0412, sy * 0.0104, bz),
                     'Y', coll, mat=M("Al_Machined"), parent=root, segs=20, chamfer=0.00025)

    # ---------------- hinge (static barrel on body)
    cylinder("Hinge_Barrel", 0.0036, 0.0430, HINGE_PIVOT, 'Y', coll,
             mat=M("Al_Machined"), parent=root, segs=32, chamfer=0.0006)
    for sy in (-1, 1):
        cylinder(f"Hinge_PinCap_{sy}", 0.0022, 0.0012,
                 (HINGE_PIVOT.x, sy * 0.0220, HINGE_PIVOT.z), 'Y', coll,
                 mat=M("Al_Machined"), parent=root, segs=24, chamfer=0.0003)

    return {}


def build_lid(coll, root):
    """Hinged lid (octagonal dome) + bakelite knob, pivoting around HINGE_PIVOT."""
    lr = empty("Lid_Root", coll, loc=HINGE_PIVOT, parent=root, size=0.04)
    cx = -HINGE_PIVOT.x
    cz = -HINGE_PIVOT.z
    lid_sections = [
        (0.1392, 0.0716), (0.1420, 0.0718), (0.1458, 0.0652),
        (0.1496, 0.0572), (0.1518, 0.0502), (0.1526, 0.0450),
    ]
    lid = oct_loft("Lid", [(z + cz, af) for (z, af) in lid_sections], coll, M("Al_Cast"),
                   parent=lr, cx=cx, cy=0.0, bevel=0.0015, bevel_segs=3)
    # lid rim underside lip (static on lid, decorative)
    # two hinge knuckles on the lid
    for sy in (-1, 1):
        cylinder(f"Lid_Knuckle_{sy}", 0.0040, 0.0095, (0.0, sy * 0.0162, 0.0), 'Y', coll,
                 mat=M("Al_Machined"), parent=lr, segs=28, chamfer=0.0006)
    # brass washer + bakelite knob
    cylinder("Knob_Washer", 0.0086, 0.0009, (cx, 0.0, 0.1524 + cz + 0.0002), 'Z', coll,
             mat=M("Brass"), parent=lr, segs=40, chamfer=0.00025)
    knob_profile = [
        (0.0, 0.1528 + cz), (0.0064, 0.1528 + cz), (0.0084, 0.1548 + cz),
        (0.0066, 0.1582 + cz), (0.0044, 0.1624 + cz), (0.0048, 0.1672 + cz),
        (0.0069, 0.1722 + cz), (0.0065, 0.1762 + cz), (0.0044, 0.1794 + cz),
        (0.0020, 0.1808 + cz), (0.0, 0.1812 + cz),
    ]
    knob = revolve_solid("Lid_Knob", knob_profile, 48, coll, mat=M("Bakelite"), parent=lr,
                         loc=(cx, 0.0, 0.0), sharp_angle=46.0)
    return {'lid': lr}


def build_coffee(coll, root):
    cr = empty("Coffee_Root", coll, loc=(0.0, 0.0, Z_COFFEE_REST), parent=root, size=0.03)
    # radial coffee disc with subtle concentric ripple rings
    R = 0.0302
    segs = 64
    rings = 7
    verts = [(0.0, 0.0, 0.0008)]
    for j in range(1, rings + 1):
        f = j / rings
        r = R * f
        z = 0.0006 * (1.0 - f * f) + 0.00028 * math.sin(f * math.pi * 4.0) * (f ** 0.5)
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            verts.append((r * math.cos(a), r * math.sin(a), z))
    faces = []
    for i in range(segs):
        faces.append((0, 1 + i, 1 + (i + 1) % segs))
    for j in range(rings - 1):
        r0 = 1 + j * segs
        r1 = 1 + (j + 1) * segs
        for i in range(segs):
            faces.append((r0 + i, r1 + i, r1 + (i + 1) % segs, r0 + (i + 1) % segs))
    disc = mesh_object("Coffee_Surface", verts, faces, coll, mat=M("Coffee_Crema"),
                       parent=cr, smooth=True, recalc=False)
    # dark side wall just below the surface (hides any gap at the chamber wall during rise)
    cylinder("Coffee_Skirt", 0.0300, 0.012, (0, 0, -0.0065), 'Z', coll,
             mat=M("Ink_Engrave"), parent=cr, segs=64)
    cr.scale = (0.86, 0.86, 1.0)
    return {'coffee': cr, 'coffee_disc': disc}


def build_moka():
    coll = ensure_collection("MOKA_OTTAGONO")
    for obj in list(coll.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    root = empty("OTTAGONO_Root", coll, loc=(0, 0, 0), size=0.06, display_type='ARROWS')
    build_case(coll, root)
    lid = build_lid(coll, root)
    coffee = build_coffee(coll, root)
    # lids/coffee default pose: closed, coffee low
    lid['lid'].rotation_mode = 'XYZ'
    info = {
        'collection': coll,
        'root': root,
        'lid': lid['lid'],
        'coffee': coffee['coffee'],
        'coffee_disc': coffee['coffee_disc'],
        'hinge_pivot': HINGE_PIVOT,
        'coffee_rest': Z_COFFEE_REST,
        'coffee_full': Z_COFFEE_FULL,
        'lid_open_deg': LID_OPEN_DEG,
    }
    return info
