"""
Generate high-craft stylized 3D environment models, Gothic architecture,
animated shrines, and the Tower of Tolls (.glb) for Echoes of the Last Dawn
using Blender 5.3+.

Usage:
  blender --background --python generate_environments.py
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models", "env"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r = ((h >> 16) & 0xFF) / 255.0
    g = ((h >> 8) & 0xFF) / 255.0
    b = (h & 0xFF) / 255.0
    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b))


def make_mat(name, color, roughness=0.82, metallic=0.05, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_mesh(bm_fn, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None, smooth=True):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bm_fn(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def bm_box(sx, sy, sz, bevel=0.02, segs=2):
    def fn(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
    return fn


def bm_lathe(profile, segs=16, cap_bot=True, cap_top=True, flute_amp=0.0, flute_freq=8):
    def fn(bm):
        rings = []
        for idx, (r, z) in enumerate(profile):
            ring = []
            fl = flute_amp if (0 < idx < len(profile) - 1) else 0.0
            for i in range(segs):
                a = (i / segs) * math.pi * 2
                rr = max(0.001, r * (1.0 + fl * math.cos(a * flute_freq)))
                ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
            rings.append(ring)
        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
        if cap_bot and profile[0][0] > 0.002:
            bm.faces.new(list(reversed(rings[0])))
        if cap_top and profile[-1][0] > 0.002:
            bm.faces.new(rings[-1])
    return fn


def bm_torus(major_r, minor_r, segs=24, minor_segs=8, axis='Z'):
    def fn(bm):
        rings = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(minor_segs):
                b = (j / minor_segs) * math.pi * 2
                r = major_r + minor_r * math.cos(b)
                w = minor_r * math.sin(b)
                if axis == 'Z':
                    ring.append(bm.verts.new((r * ca, r * sa, w)))
                else:
                    ring.append(bm.verts.new((r * ca, w, r * sa)))
            rings.append(ring)
        for i in range(segs):
            ni = (i + 1) % segs
            for j in range(minor_segs):
                nj = (j + 1) % minor_segs
                bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    return fn


def bm_sphere(rx, ry, rz, segs=14, rings=10):
    def fn(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    return fn


def bm_crystal(r=0.22, h=0.72, sides=6):
    def fn(bm):
        top_r, bot_r = [], []
        for i in range(sides):
            a = (i / sides) * math.pi * 2
            top_r.append(bm.verts.new((r * math.cos(a), r * math.sin(a), h * 0.22)))
            bot_r.append(bm.verts.new((r * 0.85 * math.cos(a), r * 0.85 * math.sin(a), -h * 0.22)))
        vt = bm.verts.new((0, 0, h * 0.56))
        vb = bm.verts.new((0, 0, -h * 0.50))
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((bot_r[i], bot_r[ni], top_r[ni], top_r[i]))
            bm.faces.new((top_r[i], top_r[ni], vt))
            bm.faces.new((bot_r[ni], bot_r[i], vb))
    return fn


def bm_cathedral_bell(scale=1.0):
    prof = [
        (0.68 * scale, -0.55 * scale),
        (0.56 * scale, -0.38 * scale),
        (0.42 * scale, -0.10 * scale),
        (0.35 * scale,  0.25 * scale),
        (0.28 * scale,  0.46 * scale),
        (0.14 * scale,  0.56 * scale),
    ]
    return bm_lathe(prof, segs=24)


def bm_pointed_arch_rib(span_half=1.35, rise=1.55, thick_x=0.38, thick_y=0.52, steps=10):
    """True Gothic pointed arch rib spanning from (-span_half, 0, 0) to (+span_half, 0, 0) peaking at (0, 0, rise)."""
    def fn(bm):
        def add_half(sign):
            rings = []
            for s in range(steps + 1):
                t = s / steps
                # Smooth pointed Gothic curve
                x = sign * span_half * math.cos(t * math.pi * 0.5) ** 1.15
                z = rise * math.sin(t * math.pi * 0.5) ** 0.92
                # Approximate tangent for normal
                t2 = min(1.0, t + 0.02)
                x2 = sign * span_half * math.cos(t2 * math.pi * 0.5) ** 1.15
                z2 = rise * math.sin(t2 * math.pi * 0.5) ** 0.92
                dx, dz = x2 - x, z2 - z
                L = math.hypot(dx, dz) or 1.0
                nx, nz = (-dz / L) * sign, (dx / L) * sign
                hx, hy = thick_x * 0.5, thick_y * 0.5
                v0 = bm.verts.new((x - nx * hx, -hy, z - nz * hx))
                v1 = bm.verts.new((x + nx * hx, -hy, z + nz * hx))
                v2 = bm.verts.new((x + nx * hx,  hy, z + nz * hx))
                v3 = bm.verts.new((x - nx * hx,  hy, z - nz * hx))
                rings.append((v0, v1, v2, v3))
            for k in range(len(rings) - 1):
                a, b = rings[k], rings[k + 1]
                for i in range(4):
                    ni = (i + 1) % 4
                    bm.faces.new((a[i], a[ni], b[ni], b[i]))
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        add_half(-1)
        add_half(1)
    return fn


def bm_branch(points, radii, segs=7):
    """Tapered multi-segment organic branch/trunk along 3D points."""
    def fn(bm):
        rings = []
        for idx, (pt, rad) in enumerate(zip(points, radii)):
            p = Vector(pt)
            if idx < len(points) - 1:
                tangent = (Vector(points[idx + 1]) - p).normalized()
            else:
                tangent = (p - Vector(points[idx - 1])).normalized()
            ref = Vector((0, 1, 0)) if abs(tangent.y) < 0.9 else Vector((1, 0, 0))
            u = tangent.cross(ref).normalized()
            v = tangent.cross(u).normalized()
            ring = []
            for i in range(segs):
                a = (i / segs) * math.pi * 2
                pos = p + (u * math.cos(a) + v * math.sin(a)) * rad
                ring.append(bm.verts.new(pos))
            rings.append(ring)
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((a[i], a[ni], b[ni], b[i]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return fn


def bm_displaced_rock(radius=0.85, subdiv=2, seed=1.0):
    """Deterministic stratified angular basalt boulder."""
    def fn(bm):
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
        for v in bm.verts:
            x, y, z = v.co.x, v.co.y, v.co.z
            n1 = math.sin(x * 3.1 + seed) * math.cos(y * 2.7 - seed)
            n2 = math.sin(z * 4.5 + x * 1.9 + seed * 2.0) * 0.5
            strata = math.sin(z * 8.0) * 0.06
            disp = 1.0 + 0.18 * n1 + 0.12 * n2 + strata
            v.co.x *= disp * 1.12
            v.co.y *= disp * 0.94
            v.co.z *= disp * 0.78
            if v.co.z < -radius * 0.35:
                v.co.z = -radius * 0.35
    return fn


def export_glb(filename, animate=False):
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_animations=animate,
        export_nla_strips=animate,
        export_yup=True,
    )
    print(f"Exported {out_path}")


# ═══════════════════════════════════════════════════════════
# 1. LA TORRE DEI RINTOCCHI (Monumental Gothic Cathedral Bell Tower)
# ═══════════════════════════════════════════════════════════

def build_tower():
    clear_scene()
    stone = make_mat("TowerStone", hex_rgb(0x1b2032), roughness=0.90)
    trim = make_mat("TowerTrim", hex_rgb(0x2c344e), roughness=0.78)
    slate = make_mat("TowerSlate", hex_rgb(0x131726), roughness=0.75, metallic=0.15)
    gold = make_mat("TowerGold", hex_rgb(0xe0ba62), roughness=0.25, metallic=0.92)
    glow = make_mat("TowerGlow", hex_rgb(0xffe096), roughness=0.15, emission=hex_rgb(0xffb44c), emission_strength=3.2)
    rose_glow = make_mat("RoseGlow", hex_rgb(0xd8b4ff), roughness=0.15, emission=hex_rgb(0xf2d389), emission_strength=2.6)

    # Stepped octagonal plinth & fluted shaft
    plinth_prof = [(2.8, 0.0), (2.7, 0.45), (2.35, 0.55), (2.25, 1.35), (1.95, 1.55)]
    add_mesh(bm_lathe(plinth_prof, 8), "BasePlinth", trim, smooth=False)

    shaft_prof = [(1.92, 1.5), (1.72, 4.5), (1.58, 7.6)]
    add_mesh(bm_lathe(shaft_prof, 8), "TowerShaft", stone, smooth=False)

    # Belt courses / stone rings
    for zh, rad in [(3.2, 1.92), (5.5, 1.76), (7.6, 1.88)]:
        add_mesh(bm_lathe([(rad, -0.14), (rad + 0.14, 0.0), (rad, 0.14)], 8), f"Course_{zh}", trim, loc=(0, 0, zh), smooth=False)

    # 4 Gothic Flying Buttresses with pinnacles
    for i in range(4):
        a = i * (math.pi / 2) + math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        add_mesh(bm_box(0.55, 0.85, 4.6, 0.04), f"ButtressPier_{i}", trim, loc=(ca * 2.25, sa * 2.25, 2.3), rot=(0, 0, a), smooth=False)
        # Pinnacle spire atop buttress
        add_mesh(bm_lathe([(0.34, 0.0), (0.04, 1.45)], 6), f"Pinnacle_{i}", trim, loc=(ca * 2.25, sa * 2.25, 4.6), smooth=False)
        add_mesh(bm_sphere(0.08, 0.08, 0.08, 8, 6), f"PinOrb_{i}", gold, loc=(ca * 2.25, sa * 2.25, 6.1))
        # Flying arch strut connecting pier to upper shaft
        add_mesh(bm_box(0.28, 0.95, 0.36, 0.02), f"FlyingStrut_{i}", trim, loc=(ca * 1.95, sa * 1.95, 4.1), rot=(0, math.radians(-28), a), smooth=False)

    # Front Glowing Lancet Windows + Gothic Rose Window / Clock
    for zh, sc in [(3.9, 1.0), (5.8, 0.82)]:
        add_mesh(bm_box(0.54 * sc, 0.14, 1.25 * sc, 0.02), f"WinFrame_{zh}", trim, loc=(0, -1.72, zh), smooth=False)
        add_mesh(bm_box(0.38 * sc, 0.18, 1.05 * sc, 0.01), f"WinGlass_{zh}", glow, loc=(0, -1.74, zh), smooth=False)
    # Rose Window / Astronomical Clock
    add_mesh(bm_torus(0.68, 0.08, 24, 8, axis='Y'), "RoseFrame", gold, loc=(0, -1.66, 6.65))
    add_mesh(bm_lathe([(0.62, -0.04), (0.62, 0.04)], 20), "RoseGlass", rose_glow, loc=(0, -1.63, 6.65), rot=(math.radians(90), 0, 0))
    for k in range(6):
        ang = (k / 6) * math.pi
        add_mesh(bm_box(1.22, 0.08, 0.05, 0.005), f"RoseSpoke_{k}", gold, loc=(0, -1.69, 6.65), rot=(0, ang, 0), smooth=False)

    # Vaulted Belfry with 8 Columns & Corner Pinnacles
    add_mesh(bm_lathe([(2.05, -0.22), (1.92, 0.22)], 8), "BelfryFloor", trim, loc=(0, 0, 7.85), smooth=False)
    for i in range(8):
        a = (i / 8) * math.pi * 2 + math.pi / 8
        px, py = math.cos(a) * 1.48, math.sin(a) * 1.48
        add_mesh(bm_lathe([(0.17, -1.25), (0.14, 1.25)], 8), f"BelfryCol_{i}", trim, loc=(px, py, 9.25), smooth=False)
    add_mesh(bm_lathe([(2.05, -0.18), (2.20, 0.18)], 8), "BelfryCrown", trim, loc=(0, 0, 10.6), smooth=False)
    for i in range(4):
        a = i * (math.pi / 2) + math.pi / 4
        add_mesh(bm_lathe([(0.24, 0.0), (0.03, 1.35)], 6), f"RoofPin_{i}", trim, loc=(math.cos(a) * 1.82, math.sin(a) * 1.82, 10.75), smooth=False)

    # Ribbed Spire & Golden Astronomical Finial
    add_mesh(bm_lathe([(1.92, 0.0), (1.15, 2.2), (0.06, 5.2)], 8), "Spire", slate, loc=(0, 0, 10.75), smooth=False)
    add_mesh(bm_lathe([(0.06, 0.0), (0.02, 1.5)], 8), "FinialPole", gold, loc=(0, 0, 15.85))
    add_mesh(bm_torus(0.32, 0.035, 20, 8, axis='Y'), "FinialHalo", gold, loc=(0, 0, 16.85))
    add_mesh(bm_sphere(0.14, 0.14, 0.14, 12, 8), "FinialOrb", glow, loc=(0, 0, 16.85))

    # Swinging Cathedral Bronze Bell inside Belfry
    bell = add_mesh(bm_cathedral_bell(1.25), "TowerBell", gold, loc=(0, 0, 9.35))
    add_mesh(bm_sphere(0.20, 0.20, 0.20, 10, 8), "TowerClapper", glow, loc=(0, 0, -0.68), parent=bell)

    bell.animation_data_create()
    act = bpy.data.actions.new("BellSway")
    bell.animation_data.action = act
    for f, ang in [(1, -10), (25, 10), (49, -10)]:
        bell.rotation_euler = Euler((math.radians(ang), 0, 0), 'XYZ')
        bell.keyframe_insert(data_path="rotation_euler", frame=f)
    track = bell.animation_data.nla_tracks.new()
    track.name = "Idle"
    track.strips.new("Idle", 1, act)
    bell.animation_data.action = None

    export_glb("tower.glb", animate=True)


# ═══════════════════════════════════════════════════════════
# 2. GOTHIC ARCHITECTURE & ENVIRONMENT PROPS
# ═══════════════════════════════════════════════════════════

def build_pillar():
    clear_scene()
    stone = make_mat("Stone", hex_rgb(0x252b40), roughness=0.86)
    trim = make_mat("StoneTrim", hex_rgb(0x343c58), roughness=0.78)
    gold = make_mat("RuneGold", hex_rgb(0xe0be6a), roughness=0.25, metallic=0.9, emission=hex_rgb(0xd4af5a), emission_strength=0.45)
    add_mesh(bm_box(1.10, 1.10, 0.24, 0.03), "PlinthBase", trim, loc=(0, 0, 0.12), smooth=False)
    add_mesh(bm_lathe([(0.48, 0.0), (0.42, 0.18), (0.36, 0.26)], 12), "BaseMolding", trim, loc=(0, 0, 0.24))
    add_mesh(bm_lathe([(0.36, 0.0), (0.33, 1.25), (0.30, 2.55)], 16, flute_amp=0.06, flute_freq=8), "FlutedShaft", stone, loc=(0, 0, 0.48))
    add_mesh(bm_torus(0.35, 0.035, 20, 8, axis='Z'), "RuneRingBot", gold, loc=(0, 0, 0.95))
    add_mesh(bm_torus(0.32, 0.038, 20, 8, axis='Z'), "RuneRingTop", gold, loc=(0, 0, 2.82))
    add_mesh(bm_lathe([(0.31, 0.0), (0.48, 0.28), (0.52, 0.36)], 12), "Capital", trim, loc=(0, 0, 2.98))
    add_mesh(bm_box(1.06, 1.06, 0.18, 0.02), "Abacus", trim, loc=(0, 0, 3.40), smooth=False)
    export_glb("prop_pillar.glb")


def build_arch():
    clear_scene()
    stone = make_mat("ArchStone", hex_rgb(0x212638), roughness=0.88)
    trim = make_mat("ArchTrim", hex_rgb(0x323952), roughness=0.80)
    gold = make_mat("ArchGold", hex_rgb(0xd8b460), roughness=0.3, metallic=0.85)
    for sx in (-1.35, 1.35):
        add_mesh(bm_box(0.84, 0.84, 0.30, 0.03), f"Base_{sx}", trim, loc=(sx, 0, 0.15), smooth=False)
        add_mesh(bm_box(0.58, 0.62, 2.55, 0.04), f"Pier_{sx}", stone, loc=(sx, 0, 1.52), smooth=False)
        add_mesh(bm_box(0.76, 0.78, 0.24, 0.03), f"Cap_{sx}", trim, loc=(sx, 0, 2.85), smooth=False)
    add_mesh(bm_pointed_arch_rib(1.35, 1.55, 0.42, 0.56, steps=12), "GothicArch", stone, loc=(0, 0, 2.92))
    add_mesh(bm_box(0.42, 0.72, 0.52, 0.03), "Keystone", trim, loc=(0, 0, 4.42), smooth=False)
    add_mesh(bm_crystal(0.10, 0.36, 4), "ArchFinial", gold, loc=(0, 0, 4.82), smooth=False)
    export_glb("prop_arch.glb")


def build_tree_dead():
    clear_scene()
    bark = make_mat("GnarledBark", hex_rgb(0x241e2c), roughness=0.94)
    frost = make_mat("FrostTwig", hex_rgb(0x6e82a8), roughness=0.72)
    # Main twisted trunk
    trunk_pts = [(0, 0, 0), (0.05, 0.03, 0.65), (-0.08, 0.06, 1.35), (0.04, -0.04, 2.05), (0.14, 0.06, 2.65)]
    trunk_r = [0.28, 0.21, 0.17, 0.13, 0.08]
    add_mesh(bm_branch(trunk_pts, trunk_r, 8), "Trunk", bark)
    # Flared roots
    for i in range(4):
        a = i * (math.pi / 2) + 0.3
        r_pts = [(math.cos(a) * 0.15, math.sin(a) * 0.15, 0.38), (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.12), (math.cos(a) * 0.72, math.sin(a) * 0.72, -0.02)]
        add_mesh(bm_branch(r_pts, [0.11, 0.07, 0.025], 6), f"Root_{i}", bark)
    # Crooked main limbs & forks
    branches = [
        ([( -0.06, 0.05, 1.45), (-0.52, -0.10, 1.95), (-0.98, 0.08, 2.38), (-1.28, 0.16, 2.75)], [0.11, 0.075, 0.045, 0.014]),
        ([( -0.52, -0.10, 1.95), (-0.65, -0.45, 2.48), (-0.82, -0.62, 2.90)], [0.06, 0.036, 0.012]),
        ([(  0.04, -0.02, 1.95), (0.58, 0.18, 2.42), (1.02, 0.04, 2.86), (1.35, -0.12, 3.12)], [0.10, 0.065, 0.038, 0.012]),
        ([(  0.58, 0.18, 2.42), (0.55, 0.62, 2.95), (0.68, 0.85, 3.30)], [0.055, 0.032, 0.01]),
        ([(  0.12, 0.05, 2.55), (-0.18, 0.36, 3.12), (-0.32, 0.52, 3.55)], [0.07, 0.04, 0.012]),
        ([(  0.12, 0.05, 2.55), (0.34, -0.32, 3.15), (0.48, -0.50, 3.50)], [0.065, 0.038, 0.01]),
    ]
    for idx, (pts, rads) in enumerate(branches):
        add_mesh(bm_branch(pts, rads, 6), f"Branch_{idx}", bark)
        # Frost crystal accent at twig tip
        tip = pts[-1]
        add_mesh(bm_crystal(0.05, 0.16, 4), f"Frost_{idx}", frost, loc=tip, smooth=False)
    export_glb("prop_tree_dead.glb")


def build_pine_snow():
    clear_scene()
    bark = make_mat("PineBark", hex_rgb(0x2b2128), roughness=0.95)
    pine = make_mat("PineNeedles", hex_rgb(0x1b2a3c), roughness=0.86)
    snow = make_mat("AlpineSnow", hex_rgb(0xd8e4f8), roughness=0.72)
    add_mesh(bm_lathe([(0.22, 0.0), (0.14, 1.4), (0.05, 3.6)], 8), "Trunk", bark, smooth=False)
    tiers = [
        (1.15, 1.18, 1.10),
        (1.85, 0.98, 1.00),
        (2.48, 0.78, 0.90),
        (3.05, 0.56, 0.82),
        (3.52, 0.36, 0.72),
    ]
    for i, (z, r, h) in enumerate(tiers):
        prof = [(r, -h * 0.45), (r * 0.78, -h * 0.20), (r * 0.32, h * 0.22), (0.03, h * 0.52)]
        add_mesh(bm_lathe(prof, 12, flute_amp=0.14, flute_freq=6), f"Bough_{i}", pine, loc=(0, 0, z), rot=(0, 0, i * 0.55), smooth=False)
        s_prof = [(r * 0.82, -h * 0.16), (r * 0.52, h * 0.10), (0.03, h * 0.55)]
        add_mesh(bm_lathe(s_prof, 12, flute_amp=0.12, flute_freq=6), f"Snow_{i}", snow, loc=(0, 0, z + 0.05), rot=(0, 0, i * 0.55), smooth=False)
    export_glb("prop_pine_snow.glb")


def build_rock():
    clear_scene()
    rock = make_mat("Basalt", hex_rgb(0x1d2132), roughness=0.92)
    vein = make_mat("FrostVein", hex_rgb(0x3a4668), roughness=0.65, metallic=0.15)
    add_mesh(bm_displaced_rock(0.95, 2, 1.2), "RockMain", rock, loc=(0, 0.40, 0), smooth=False)
    add_mesh(bm_displaced_rock(0.62, 2, 3.7), "RockSide", rock, loc=(0.74, 0.24, 0.28), smooth=False)
    add_mesh(bm_displaced_rock(0.45, 2, 5.4), "RockLow", vein, loc=(-0.62, 0.18, -0.25), smooth=False)
    export_glb("prop_rock.glb")


def build_candelabra():
    clear_scene()
    iron = make_mat("WroughtIron", hex_rgb(0x1b1e28), roughness=0.42, metallic=0.88)
    gold = make_mat("BrassRing", hex_rgb(0xd4af5a), roughness=0.30, metallic=0.9)
    wax = make_mat("DrippingWax", hex_rgb(0xe6d5b8), roughness=0.78)
    flame = make_mat("CandleFlame", hex_rgb(0xffe094), roughness=0.15, emission=hex_rgb(0xffa630), emission_strength=3.6)

    base_prof = [(0.26, 0.0), (0.22, 0.08), (0.11, 0.16), (0.05, 0.26)]
    add_mesh(bm_lathe(base_prof, 12), "StandBase", iron)
    stem_prof = [(0.048, 0.24), (0.036, 0.55), (0.062, 0.65), (0.034, 0.74), (0.042, 1.05)]
    add_mesh(bm_lathe(stem_prof, 12), "Stem", iron)
    add_mesh(bm_torus(0.065, 0.014, 16, 6, axis='Z'), "CollarRing", gold, loc=(0, 0, 0.65))

    # Scrolled gothic iron arms
    for sx in (-1, 1):
        arm_pts = [(0, 0, 0.92), (sx * 0.14, 0, 0.86), (sx * 0.26, 0, 0.96), (sx * 0.28, 0, 1.08)]
        add_mesh(bm_branch(arm_pts, [0.022, 0.018, 0.016, 0.018], 8), f"Arm_{sx}", iron)

    for cx, cz, ch in [(-0.28, 1.08, 0.22), (0.0, 1.05, 0.30), (0.28, 1.08, 0.22)]:
        add_mesh(bm_lathe([(0.072, 0.0), (0.052, 0.03)], 12), f"Cup_{cx}", gold, loc=(cx, 0, cz))
        add_mesh(bm_lathe([(0.038, 0.0), (0.035, ch * 0.8), (0.030, ch)], 10), f"Candle_{cx}", wax, loc=(cx, 0, cz + 0.02))
        f_prof = [(0.008, 0.0), (0.034, 0.035), (0.022, 0.085), (0.003, 0.13)]
        add_mesh(bm_lathe(f_prof, 10), f"Flame_{cx}", flame, loc=(cx, 0, cz + ch + 0.03))
    export_glb("prop_candelabra.glb")


def build_easel():
    clear_scene()
    wood = make_mat("BaroqueWood", hex_rgb(0x3e2a20), roughness=0.68)
    gold = make_mat("GildedFrame", hex_rgb(0xe0bc62), roughness=0.28, metallic=0.88)
    canvas = make_mat("ChiaroscuroCanvas", hex_rgb(0x28243c), roughness=0.82)
    accent = make_mat("CanvasGlow", hex_rgb(0xc8b2e8), roughness=0.4, emission=hex_rgb(0xa892d8), emission_strength=0.65)
    add_mesh(bm_box(0.065, 0.065, 1.85, 0.008), "LegL", wood, loc=(-0.42, 0, 0.88), rot=(math.radians(8), math.radians(-8), 0))
    add_mesh(bm_box(0.065, 0.065, 1.85, 0.008), "LegR", wood, loc=(0.42, 0, 0.88), rot=(math.radians(8), math.radians(8), 0))
    add_mesh(bm_box(0.065, 0.065, 1.82, 0.008), "LegBack", wood, loc=(0, 0.42, 0.84), rot=(math.radians(-18), 0, 0))
    add_mesh(bm_box(1.08, 0.10, 0.08, 0.01), "Ledge", wood, loc=(0, -0.09, 0.72), rot=(math.radians(8), 0, 0))
    # Ornate frame & glowing chiaroscuro portrait silhouette
    add_mesh(bm_box(1.04, 0.09, 1.32, 0.018), "OuterFrame", gold, loc=(0, -0.06, 1.38), rot=(math.radians(8), 0, 0))
    add_mesh(bm_box(0.86, 0.10, 1.14, 0.008), "Canvas", canvas, loc=(0, -0.068, 1.38), rot=(math.radians(8), 0, 0))
    add_mesh(bm_sphere(0.18, 0.03, 0.24, 12, 8), "PortraitSilhouette", accent, loc=(0, -0.115, 1.48), rot=(math.radians(8), 0, 0))
    export_glb("prop_easel.glb")


def build_memorial():
    clear_scene()
    stone = make_mat("SteleStone", hex_rgb(0x252b3e), roughness=0.86)
    trim = make_mat("SteleTrim", hex_rgb(0x343c56), roughness=0.78)
    gold = make_mat("NameEpitaph", hex_rgb(0xe8c870), roughness=0.25, metallic=0.85, emission=hex_rgb(0xd4af5a), emission_strength=0.75)
    flame = make_mat("VigilFlame", hex_rgb(0xffe094), roughness=0.15, emission=hex_rgb(0xffa834), emission_strength=3.0)
    wax = make_mat("VigilWax", hex_rgb(0xe6d5b8), roughness=0.8)

    add_mesh(bm_box(0.92, 0.56, 0.22, 0.03), "SteleBase", trim, loc=(0, 0, 0.11), smooth=False)
    add_mesh(bm_box(0.64, 0.28, 1.18, 0.03), "SteleBody", stone, loc=(0, 0, 0.78), smooth=False)
    add_mesh(bm_lathe([(0.44, 0.0), (0.04, 0.48)], 4), "SteleGable", trim, loc=(0, 0, 1.35), rot=(0, 0, math.pi / 4), smooth=False)
    add_mesh(bm_box(0.42, 0.30, 0.32, 0.008), "EpitaphPlaque", gold, loc=(0, 0, 0.92), smooth=False)
    for cx in (-0.30, 0.30):
        add_mesh(bm_lathe([(0.038, 0.0), (0.034, 0.18)], 8), f"VigilWax_{cx}", wax, loc=(cx, -0.22, 0.22))
        add_mesh(bm_sphere(0.025, 0.025, 0.05, 8, 6), f"VigilFlame_{cx}", flame, loc=(cx, -0.22, 0.44))
    export_glb("prop_memorial.glb")


def build_summit_bell():
    clear_scene()
    stone = make_mat("AltarStone", hex_rgb(0x242a3e), roughness=0.82)
    trim = make_mat("AltarTrim", hex_rgb(0x36405c), roughness=0.75)
    gold = make_mat("SummitGold", hex_rgb(0xe8c468), roughness=0.22, metallic=0.94)
    glow = make_mat("SummitCore", hex_rgb(0xfff0b0), roughness=0.12, emission=hex_rgb(0xf4d480), emission_strength=3.5)

    # 3-tier circular stone altar steps
    add_mesh(bm_lathe([(2.2, 0.0), (2.15, 0.22)], 16), "Step1", stone, smooth=False)
    add_mesh(bm_lathe([(1.85, 0.22), (1.80, 0.44)], 16), "Step2", trim, smooth=False)
    add_mesh(bm_lathe([(1.50, 0.44), (1.45, 0.64)], 16), "Step3", stone, smooth=False)

    # Twin gothic piers + pointed arch crest
    for sx in (-1.45, 1.45):
        add_mesh(bm_box(0.46, 0.48, 3.8, 0.03), f"ShrinePier_{sx}", stone, loc=(sx, 0, 2.35), smooth=False)
        add_mesh(bm_lathe([(0.32, 0.0), (0.03, 0.95)], 6), f"ShrinePin_{sx}", gold, loc=(sx, 0, 4.25), smooth=False)
    add_mesh(bm_box(3.45, 0.48, 0.36, 0.04), "Beam", gold, loc=(0, 0, 4.25), smooth=False)
    add_mesh(bm_torus(0.55, 0.04, 24, 8, axis='Y'), "CrestHalo", gold, loc=(0, 0, 4.95))

    # Giant Cathedral Great Bell + glowing Memory Heart clapper
    bell = add_mesh(bm_cathedral_bell(1.72), "GreatBell", gold, loc=(0, 0, 3.15))
    add_mesh(bm_crystal(0.24, 0.56, 8), "StrikerHeart", glow, loc=(0, 0, -0.92), parent=bell, smooth=False)

    bell.animation_data_create()
    act = bpy.data.actions.new("GreatBellSway")
    bell.animation_data.action = act
    for f, ang in [(1, -7), (30, 7), (60, -7)]:
        bell.rotation_euler = Euler((math.radians(ang), 0, 0), 'XYZ')
        bell.keyframe_insert(data_path="rotation_euler", frame=f)
    track = bell.animation_data.nla_tracks.new()
    track.name = "Idle"
    track.strips.new("Idle", 1, act)
    bell.animation_data.action = None

    export_glb("prop_summit_bell.glb", animate=True)


# ═══════════════════════════════════════════════════════════
# 3. BRAND-NEW PROPS FOR RICH ARENA ATMOSPHERE & EXPLORATION
# ═══════════════════════════════════════════════════════════

def build_brazier():
    clear_scene()
    stone = make_mat("BrazierStone", hex_rgb(0x262a3a), roughness=0.88)
    iron = make_mat("BrazierIron", hex_rgb(0x1c1e28), roughness=0.45, metallic=0.85)
    ember = make_mat("EmberBed", hex_rgb(0xff6b24), roughness=0.4, emission=hex_rgb(0xff5a18), emission_strength=2.8)
    flame = make_mat("BrazierFlame", hex_rgb(0xffd878), roughness=0.15, emission=hex_rgb(0xffa430), emission_strength=3.8)

    ped_prof = [(0.54, 0.0), (0.48, 0.16), (0.28, 0.45), (0.26, 0.72), (0.52, 0.92), (0.58, 1.06)]
    add_mesh(bm_lathe(ped_prof, 8), "Pedestal", stone, smooth=False)
    add_mesh(bm_torus(0.56, 0.045, 16, 8, axis='Z'), "IronRim", iron, loc=(0, 0, 1.08))
    add_mesh(bm_sphere(0.46, 0.46, 0.16, 12, 8), "Embers", ember, loc=(0, 0, 1.06))
    # Sculpted flame tongues
    for idx, (fx, fy, fh, fr) in enumerate([(0, 0, 0.52, 0.18), (0.16, 0.08, 0.36, 0.12), (-0.15, -0.06, 0.38, 0.13), (0.04, -0.15, 0.30, 0.10)]):
        f_prof = [(0.02, 0.0), (fr, fh * 0.25), (fr * 0.65, fh * 0.65), (0.01, fh)]
        add_mesh(bm_lathe(f_prof, 8), f"FlameTongue_{idx}", flame, loc=(fx, fy, 1.12))
    export_glb("prop_brazier.glb")


def build_lantern_post():
    clear_scene()
    iron = make_mat("PostIron", hex_rgb(0x1c202c), roughness=0.42, metallic=0.88)
    gold = make_mat("PostGold", hex_rgb(0xd8b45c), roughness=0.28, metallic=0.90)
    glass = make_mat("PostGlass", hex_rgb(0xffe6a0), roughness=0.12, emission=hex_rgb(0xffba48), emission_strength=3.4)

    add_mesh(bm_lathe([(0.32, 0.0), (0.26, 0.22), (0.12, 0.55), (0.08, 2.75)], 10), "PostShaft", iron)
    arm_pts = [(0, 0, 2.70), (0, -0.25, 3.05), (0, -0.62, 3.12), (0, -0.78, 2.95)]
    add_mesh(bm_branch(arm_pts, [0.055, 0.042, 0.036, 0.028], 8), "HookArm", iron)
    add_mesh(bm_lathe([(0.16, -0.18), (0.22, 0.0), (0.18, 0.18)], 6), "LanternGlass", glass, loc=(0, -0.78, 2.66), smooth=False)
    add_mesh(bm_lathe([(0.26, 0.0), (0.14, 0.12), (0.03, 0.24)], 6), "LanternRoof", iron, loc=(0, -0.78, 2.84), smooth=False)
    add_mesh(bm_torus(0.20, 0.02, 12, 6, axis='Z'), "LanternBand", gold, loc=(0, -0.78, 2.82))
    export_glb("prop_lantern_post.glb")


def build_banner():
    clear_scene()
    iron = make_mat("BannerIron", hex_rgb(0x202432), roughness=0.45, metallic=0.88)
    gold = make_mat("BannerGold", hex_rgb(0xdcb860), roughness=0.26, metallic=0.92)
    cloth = make_mat("BannerCloth", hex_rgb(0x6e242c), roughness=0.78)

    add_mesh(bm_lathe([(0.24, 0.0), (0.12, 0.18), (0.05, 3.45)], 10), "Pole", iron)
    add_mesh(bm_crystal(0.09, 0.36, 4), "SpearTip", gold, loc=(0, 0, 3.60), smooth=False)
    add_mesh(bm_box(1.18, 0.06, 0.06, 0.01), "Crossbar", gold, loc=(0, -0.06, 3.15))

    # Tapered tattered banner cloth with gentle sway
    def bm_banner_cloth(bm):
        segs_z, segs_x = 8, 6
        grid_f, grid_b = [], []
        for iz in range(segs_z + 1):
            tz = iz / segs_z
            z = -tz * 2.15
            w = 0.98 * (1.0 - 0.18 * tz)
            wave = math.sin(tz * math.pi * 1.4) * 0.08 * tz
            rf, rb = [], []
            for ix in range(segs_x + 1):
                tx = (ix / segs_x) * 2 - 1
                x = tx * w * 0.5
                # swallowtail notch at bottom
                notch = -0.32 * (1.0 - abs(tx)) if iz == segs_z else 0.0
                rf.append(bm.verts.new((x, wave - 0.012, z - notch)))
                rb.append(bm.verts.new((x, wave + 0.012, z - notch)))
            grid_f.append(rf)
            grid_b.append(rb)
        for iz in range(segs_z):
            for ix in range(segs_x):
                bm.faces.new((grid_f[iz][ix], grid_f[iz][ix+1], grid_f[iz+1][ix+1], grid_f[iz+1][ix]))
                bm.faces.new((grid_b[iz][ix+1], grid_b[iz][ix], grid_b[iz+1][ix], grid_b[iz+1][ix+1]))

    banner = add_mesh(bm_banner_cloth, "BannerCloth", cloth, loc=(0, -0.06, 3.12))
    banner.animation_data_create()
    act = bpy.data.actions.new("BannerWave")
    banner.animation_data.action = act
    for f, ang in [(1, -4), (25, 5), (49, -4)]:
        banner.rotation_euler = Euler((math.radians(ang), 0, 0), 'XYZ')
        banner.keyframe_insert(data_path="rotation_euler", frame=f)
    track = banner.animation_data.nla_tracks.new()
    track.name = "Idle"
    track.strips.new("Idle", 1, act)
    banner.animation_data.action = None

    export_glb("prop_banner.glb", animate=True)


def build_crystal():
    """Floating Memory Shard collectible for exploration."""
    clear_scene()
    gold = make_mat("ShardRing", hex_rgb(0xf2d389), roughness=0.2, metallic=0.92, emission=hex_rgb(0xd4af5a), emission_strength=0.6)
    core = make_mat("ShardCrystal", hex_rgb(0x88f0ec), roughness=0.1, metallic=0.2, emission=hex_rgb(0x7ae6e4), emission_strength=3.2)

    shard = add_mesh(bm_crystal(0.24, 0.78, 6), "MemoryCrystal", core, loc=(0, 0, 1.15), smooth=False)
    ring = add_mesh(bm_torus(0.46, 0.025, 24, 8, axis='Y'), "ShardOrbit", gold, loc=(0, 0, 0), parent=shard)

    shard.animation_data_create()
    act = bpy.data.actions.new("ShardFloat")
    shard.animation_data.action = act
    for f, dz, rz in [(1, 1.10, 0), (30, 1.32, 180), (60, 1.10, 360)]:
        shard.location = Vector((0, 0, dz))
        shard.rotation_euler = Euler((0, 0, math.radians(rz)), 'XYZ')
        shard.keyframe_insert(data_path="location", frame=f)
        shard.keyframe_insert(data_path="rotation_euler", frame=f)
    track = shard.animation_data.nla_tracks.new()
    track.name = "Idle"
    track.strips.new("Idle", 1, act)
    shard.animation_data.action = None

    export_glb("prop_crystal.glb", animate=True)


if __name__ == "__main__":
    build_tower()
    build_pillar()
    build_arch()
    build_tree_dead()
    build_pine_snow()
    build_rock()
    build_candelabra()
    build_easel()
    build_memorial()
    build_summit_bell()
    build_brazier()
    build_lantern_post()
    build_banner()
    build_crystal()
    print("ALL_ENVIRONMENTS_DONE")
