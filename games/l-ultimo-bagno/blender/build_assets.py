"""Blender 5.3 procedural 3D asset builder for L'ULTIMO BAGNO.

Generates stylized, sculpted art-house low-poly GLB models matching the film's
nocturnal Italian palette (sodium amber, weathered travertine, cast iron,
aged timber, cypress greens).

Usage:
  blender -b --factory-startup --python blender/build_assets.py -- public/assets/models
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def out_dir():
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1]
    return "public/assets/models"


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    _mats.clear()
    return scene


def G(x, y, z):
    """Map Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (x, -z, y)


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


_mats = {}


def mat(name, color, rough=0.78, metal=0.05, emit=None, emit_strength=2.0, alpha=1.0):
    key = (name, color, rough, metal, emit, emit_strength, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexrgb(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            try:
                m.blend_method = "BLEND"
            except Exception:
                pass
    if emit:
        b.inputs["Emission Color"].default_value = hexrgb(emit) if isinstance(emit, str) else emit
        b.inputs["Emission Strength"].default_value = emit_strength
    _mats[key] = m
    return m


def make_mesh(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = G(*loc)
    obj.rotation_euler = Euler((rot[0], -rot[2], rot[1]), "XYZ")
    obj.scale = (scale[0], scale[2], scale[1])
    if material:
        obj.data.materials.append(material)
    return obj


def bm_box(wx, hy, dz, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(wx, dz, hy), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    return bm


def bm_cyl(r_top, r_bot, height, segs=12):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    return bm


def bm_sphere(rx=1.0, ry=1.0, rz=1.0, segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def bm_ico(radius=1.0, subdivisions=1, scale=(1.0, 1.0, 1.0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    bmesh.ops.scale(bm, vec=(scale[0], scale[2], scale[1]), verts=bm.verts)
    return bm


def bm_torus(major_r=1.0, minor_r=0.1, major_segs=20, minor_segs=8):
    bm = bmesh.new()
    for i in range(major_segs):
        theta = 2.0 * math.pi * i / major_segs
        ct, st = math.cos(theta), math.sin(theta)
        for j in range(minor_segs):
            phi = 2.0 * math.pi * j / minor_segs
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            bm.verts.new((r * ct, r * st, minor_r * sp))
    bm.verts.ensure_lookup_table()
    verts = bm.verts[:]
    for i in range(major_segs):
        ni = (i + 1) % major_segs
        for j in range(minor_segs):
            nj = (j + 1) % minor_segs
            bm.faces.new(
                (
                    verts[i * minor_segs + j],
                    verts[ni * minor_segs + j],
                    verts[ni * minor_segs + nj],
                    verts[i * minor_segs + nj],
                )
            )
    return bm


def bm_tube_along(points, radii, segs=8):
    """Create a tapered segmented tube along 3D points (in Three.js Y-up coords)."""
    bm = bmesh.new()
    rings = []
    bpts = [Vector(G(*p)) for p in points]
    for idx, p in enumerate(bpts):
        if idx == 0:
            tangent = (bpts[1] - bpts[0]).normalized()
        elif idx == len(bpts) - 1:
            tangent = (bpts[-1] - bpts[-2]).normalized()
        else:
            tangent = (bpts[idx + 1] - bpts[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        normal = side.cross(tangent).normalized()
        r = radii[idx]
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            offset = (side * math.cos(a) + normal * math.sin(a)) * r
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r1, r2 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))
    # Cap ends
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        for p in o.data.polygons:
            n += max(1, len(p.vertices) - 2)
    return n


def export_glb(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_skins=False,
        export_cameras=False,
        export_lights=False,
    )
    print(f"[blender] exported {os.path.basename(path)} ({os.path.getsize(path)} B, {tri_count()} tris)")


# ---------------------------------------------------------------------------
# 1. Classic Italian Wrought-Iron Street Lamp (unit height ~3.8m)
# ---------------------------------------------------------------------------
def build_lamp(target):
    reset()
    iron = mat("cast_iron", "#232629", rough=0.62, metal=0.72)
    iron_dark = mat("iron_dark", "#17191c", rough=0.7, metal=0.65)
    brass = mat("brass", "#a6854d", rough=0.42, metal=0.78)
    bulb = mat("lamp_bulb", "#ffd28a", rough=0.2, metal=0.0, emit="#ffbc64", emit_strength=3.6)

    # Octagonal stepped plinth
    make_mesh("plinth_base", bm_cyl(0.24, 0.28, 0.16, 8), iron_dark, loc=(0, 0.08, 0))
    make_mesh("plinth_mid", bm_cyl(0.15, 0.22, 0.42, 8), iron, loc=(0, 0.37, 0))
    make_mesh("plinth_collar", bm_cyl(0.16, 0.17, 0.08, 8), brass, loc=(0, 0.62, 0))

    # Tapered fluted shaft
    make_mesh("shaft", bm_cyl(0.052, 0.095, 2.55, 10), iron, loc=(0, 1.93, 0), smooth=True)
    make_mesh("upper_collar", bm_cyl(0.105, 0.075, 0.11, 10), brass, loc=(0, 3.22, 0))

    # Cross bar (ladder rest, iconic on Italian lamps)
    make_mesh("ladder_bar", bm_cyl(0.016, 0.016, 0.42, 6), iron_dark, loc=(0, 3.06, 0), rot=(0, 0, math.pi / 2))
    for s in (-1, 1):
        make_mesh(f"ladder_knob_{s}", bm_sphere(0.028, 0.028, 0.028, 8, 6), brass, loc=(s * 0.22, 3.06, 0))

    # Hexagonal lantern base & roof
    make_mesh("lantern_base", bm_cyl(0.18, 0.09, 0.10, 6), iron_dark, loc=(0, 3.31, 0))
    make_mesh("lantern_glass", bm_cyl(0.20, 0.145, 0.36, 6), bulb, loc=(0, 3.53, 0))

    # 6 lantern corner ribs
    for i in range(6):
        a = i * math.pi / 3.0
        p0 = (math.cos(a) * 0.155, 3.35, math.sin(a) * 0.155)
        p1 = (math.cos(a) * 0.215, 3.72, math.sin(a) * 0.215)
        make_mesh(f"rib_{i}", bm_tube_along([p0, p1], [0.012, 0.012], 5), iron_dark)

    # Lantern dome & finial
    make_mesh("lantern_hood", bm_cyl(0.07, 0.26, 0.16, 6), iron_dark, loc=(0, 3.79, 0))
    make_mesh("lantern_cap", bm_cyl(0.02, 0.075, 0.10, 6), brass, loc=(0, 3.92, 0))
    make_mesh("finial", bm_sphere(0.032, 0.045, 0.032, 8, 6), brass, loc=(0, 4.0, 0))

    export_glb(target)


# ---------------------------------------------------------------------------
# 2. Italian Stone Drinking Fountain ("Nasone" / Fontanella)
# ---------------------------------------------------------------------------
def build_fountain(target):
    reset()
    stone = mat("travertine", "#8a8376", rough=0.92, metal=0.0)
    stone_wet = mat("travertine_wet", "#57534b", rough=0.38, metal=0.05)
    iron = mat("fountain_iron", "#313638", rough=0.58, metal=0.68)
    brass = mat("spout_brass", "#b89552", rough=0.32, metal=0.85)
    water = mat("water_glint", "#7da3b8", rough=0.12, metal=0.15, emit="#3d5e75", emit_strength=0.65, alpha=0.82)

    # Stepped base & wet stone drain grate
    make_mesh("step_low", bm_cyl(0.68, 0.72, 0.10, 8), stone, loc=(0, 0.05, 0))
    make_mesh("basin_rim", bm_cyl(0.46, 0.48, 0.22, 8), stone, loc=(0, 0.21, 0))
    make_mesh("basin_inner", bm_cyl(0.36, 0.36, 0.04, 8), water, loc=(0, 0.30, 0))
    make_mesh("puddle", bm_cyl(0.92, 0.92, 0.008, 14), stone_wet, loc=(0.14, 0.004, 0.18))

    # Cast-iron / stone column (classic Roman nasone silhouette)
    make_mesh("column_base", bm_cyl(0.20, 0.24, 0.26, 10), iron, loc=(0, 0.44, -0.18))
    make_mesh("column_body", bm_cyl(0.16, 0.19, 0.78, 10), iron, loc=(0, 0.96, -0.18), smooth=True)
    make_mesh("column_ring", bm_cyl(0.185, 0.185, 0.05, 10), brass, loc=(0, 1.32, -0.18))
    make_mesh("column_cap", bm_sphere(0.165, 0.12, 0.165, 10, 6), iron, loc=(0, 1.38, -0.18), smooth=True)
    make_mesh("cap_knob", bm_sphere(0.045, 0.06, 0.045, 8, 6), brass, loc=(0, 1.52, -0.18))

    # Curved brass spout ("naso")
    spout_pts = [
        (0, 1.02, -0.02),
        (0, 1.00, 0.12),
        (0, 0.93, 0.20),
        (0, 0.85, 0.22),
    ]
    make_mesh("spout", bm_tube_along(spout_pts, [0.032, 0.024, 0.02, 0.018], 8), brass, smooth=True)

    # Endless thin water trickle (pure Beckettian hydraulic torment)
    trickle_pts = [
        (0, 0.85, 0.22),
        (0, 0.62, 0.23),
        (0, 0.31, 0.22),
    ]
    make_mesh("trickle", bm_tube_along(trickle_pts, [0.011, 0.009, 0.014], 6), water, smooth=True)

    export_glb(target)


# ---------------------------------------------------------------------------
# 3. Sculpted Italian Park/Piazza Bench
# ---------------------------------------------------------------------------
def build_bench(target):
    reset()
    iron = mat("bench_iron", "#202326", rough=0.58, metal=0.72)
    wood = mat("bench_wood", "#634932", rough=0.86, metal=0.0)
    wood_hi = mat("bench_wood_hi", "#73563b", rough=0.84, metal=0.0)

    # 3 seat slats & 3 curved backrest slats
    seat_z = [-0.14, 0.01, 0.16]
    for idx, z in enumerate(seat_z):
        m = wood_hi if idx == 1 else wood
        make_mesh(f"seat_{idx}", bm_box(1.86, 0.042, 0.115, bevel=0.008), m, loc=(0, 0.45 + idx * 0.006, z))

    back_specs = [
        (0.64, -0.22, -0.18),
        (0.79, -0.26, -0.20),
        (0.94, -0.30, -0.22),
    ]
    for idx, (y, z, rx) in enumerate(back_specs):
        m = wood_hi if idx == 2 else wood
        make_mesh(f"back_{idx}", bm_box(1.86, 0.038, 0.105, bevel=0.008), m, loc=(0, y, z), rot=(rx, 0, 0))

    # Sculpted wrought-iron side frames + scrolled armrests
    for side in (-0.78, 0.78):
        # Front leg
        make_mesh(
            f"fleg_{side}",
            bm_tube_along([(side, 0.0, 0.20), (side, 0.24, 0.18), (side, 0.45, 0.17)], [0.024, 0.022, 0.022], 6),
            iron,
        )
        # Back leg + backrest spine
        make_mesh(
            f"bleg_{side}",
            bm_tube_along(
                [(side, 0.0, -0.22), (side, 0.44, -0.18), (side, 0.72, -0.24), (side, 0.98, -0.31)],
                [0.024, 0.022, 0.02, 0.018],
                6,
            ),
            iron,
        )
        # Armrest scroll
        make_mesh(
            f"arm_{side}",
            bm_tube_along(
                [(side, 0.45, 0.18), (side, 0.62, 0.20), (side, 0.65, 0.02), (side, 0.62, -0.21)],
                [0.018, 0.018, 0.02, 0.018],
                6,
            ),
            iron,
        )

    # Under-seat tie bar
    make_mesh("tie_bar", bm_cyl(0.015, 0.015, 1.56, 6), iron, loc=(0, 0.26, 0), rot=(0, 0, math.pi / 2))

    export_glb(target)


# ---------------------------------------------------------------------------
# 4. Vintage Parked Italian Vespa Scooter
# ---------------------------------------------------------------------------
def build_vespa(target):
    reset()
    body = mat("vespa_paint", "#5b736c", rough=0.38, metal=0.25)  # muted vintage sage-teal
    chrome = mat("vespa_chrome", "#b8bdc2", rough=0.24, metal=0.88)
    rubber = mat("vespa_rubber", "#1d1f21", rough=0.92, metal=0.0)
    leather = mat("vespa_saddle", "#4a2c1e", rough=0.72, metal=0.05)
    headlamp = mat("vespa_lamp", "#f5e3ba", rough=0.18, metal=0.1, emit="#e6be78", emit_strength=0.55)
    taillamp = mat("vespa_tail", "#8a221c", rough=0.25, metal=0.0, emit="#8a221c", emit_strength=0.45)

    # Wheels (front z=+0.60, rear z=-0.54) — upright tires with axle along X
    for name, z in (("front_wheel", 0.60), ("rear_wheel", -0.54)):
        make_mesh(f"{name}_tire", bm_torus(0.20, 0.064, 18, 8), rubber, loc=(0, 0.26, z), rot=(0, 0, math.pi / 2), smooth=True)
        make_mesh(f"{name}_rim", bm_cyl(0.145, 0.145, 0.08, 12), chrome, loc=(0, 0.26, z), rot=(0, 0, math.pi / 2))

    # Floorboard & frame spine
    make_mesh("floorboard", bm_box(0.36, 0.05, 0.62, bevel=0.015), body, loc=(0, 0.24, 0.06))
    make_mesh("leg_shield", bm_box(0.42, 0.66, 0.08, bevel=0.025), body, loc=(0, 0.58, 0.42), rot=(-0.24, 0, 0))
    make_mesh("front_fender", bm_sphere(0.11, 0.14, 0.24, 10, 6), body, loc=(0, 0.44, 0.62), smooth=True)
    make_mesh("steering_col", bm_cyl(0.032, 0.036, 0.72, 8), chrome, loc=(0, 0.64, 0.49), rot=(-0.22, 0, 0))

    # Rear sculpted body + iconic side cowls
    make_mesh("rear_body", bm_sphere(0.22, 0.24, 0.46, 12, 8), body, loc=(0, 0.52, -0.44), smooth=True)
    for s in (-1, 1):
        make_mesh(f"cowl_{s}", bm_sphere(0.11, 0.18, 0.34, 10, 6), body, loc=(s * 0.19, 0.48, -0.48), smooth=True)

    # Stitched leather saddle
    make_mesh("saddle", bm_box(0.26, 0.11, 0.56, bevel=0.04), leather, loc=(0, 0.78, -0.34), rot=(-0.05, 0, 0), smooth=True)

    # Handlebars, headlight & mirrors
    make_mesh("handlebar", bm_cyl(0.02, 0.02, 0.64, 8), chrome, loc=(0, 0.99, 0.40), rot=(0, 0, math.pi / 2))
    for s in (-1, 1):
        make_mesh(f"grip_{s}", bm_cyl(0.026, 0.026, 0.13, 8), rubber, loc=(s * 0.30, 0.99, 0.40), rot=(0, 0, math.pi / 2))
    make_mesh("headlamp_housing", bm_sphere(0.09, 0.085, 0.10, 10, 6), body, loc=(0, 1.03, 0.46), smooth=True)
    make_mesh("headlamp_lens", bm_cyl(0.072, 0.072, 0.03, 12), headlamp, loc=(0, 1.03, 0.54), rot=(math.pi / 2, 0, 0))
    make_mesh("taillamp", bm_box(0.07, 0.09, 0.05, bevel=0.01), taillamp, loc=(0, 0.62, -0.88))

    # Kickstand
    make_mesh("kickstand", bm_cyl(0.012, 0.012, 0.28, 6), chrome, loc=(-0.16, 0.12, -0.05), rot=(0, 0, 0.42))

    export_glb(target)


# ---------------------------------------------------------------------------
# 5. Closed Bar Bistro Set (Table + Leaning Folded Chairs + Leftover Cup)
# ---------------------------------------------------------------------------
def build_bistro_set(target):
    reset()
    iron = mat("bistro_iron", "#242629", rough=0.52, metal=0.72)
    marble = mat("bistro_marble", "#c9c2b2", rough=0.35, metal=0.05)
    brass = mat("bistro_brass", "#a8864a", rough=0.38, metal=0.8)
    cup = mat("espresso_cup", "#e0d9cc", rough=0.25, metal=0.0)

    # Round marble bistro table
    make_mesh("table_top", bm_cyl(0.42, 0.42, 0.032, 16), marble, loc=(0, 0.74, 0))
    make_mesh("table_rim", bm_torus(0.42, 0.016, 20, 6), brass, loc=(0, 0.74, 0))
    make_mesh("table_stem", bm_cyl(0.032, 0.042, 0.68, 8), iron, loc=(0, 0.39, 0))
    for i in range(3):
        a = i * 2.0 * math.pi / 3.0
        pts = [(0, 0.16, 0), (math.cos(a) * 0.22, 0.09, math.sin(a) * 0.22), (math.cos(a) * 0.34, 0.015, math.sin(a) * 0.34)]
        make_mesh(f"table_foot_{i}", bm_tube_along(pts, [0.02, 0.018, 0.016], 6), iron)

    # Forgotten espresso cup & saucer
    make_mesh("saucer", bm_cyl(0.07, 0.05, 0.012, 12), cup, loc=(0.12, 0.762, 0.08))
    make_mesh("cup", bm_cyl(0.038, 0.028, 0.055, 10), cup, loc=(0.12, 0.795, 0.08))

    # Two café chairs tilted against the table (universal sign of "closed")
    for idx, (cx, cz, ry, tilt) in enumerate(((-0.56, 0.12, 0.25, -0.34), (0.55, -0.14, math.pi - 0.35, -0.32))):
        # Seat
        make_mesh(f"c{idx}_seat", bm_cyl(0.20, 0.20, 0.024, 12), iron, loc=(cx, 0.46, cz), rot=(0, ry, tilt))
        # Backrest hoop
        make_mesh(
            f"c{idx}_back",
            bm_torus(0.18, 0.014, 14, 6),
            iron,
            loc=(cx - math.cos(ry) * 0.14, 0.74, cz + math.sin(ry) * 0.14),
            rot=(0, ry + math.pi / 2, 0),
        )
        # 4 slender legs
        for lx, lz in ((-0.13, -0.13), (0.13, -0.13), (-0.13, 0.13), (0.13, 0.13)):
            rx = lx * math.cos(ry) - lz * math.sin(ry)
            rz = lx * math.sin(ry) + lz * math.cos(ry)
            make_mesh(
                f"c{idx}_leg_{lx}_{lz}",
                bm_cyl(0.012, 0.012, 0.46, 5),
                iron,
                loc=(cx + rx, 0.23, cz + rz),
            )

    export_glb(target)


# ---------------------------------------------------------------------------
# 6. 35mm Cinema Camera on Tripod (Act V Film Crew)
# ---------------------------------------------------------------------------
def build_cinema_camera(target):
    reset()
    body = mat("cam_body", "#1b1d20", rough=0.45, metal=0.55)
    metal = mat("cam_metal", "#454a50", rough=0.35, metal=0.78)
    wood = mat("tripod_wood", "#5a422c", rough=0.76, metal=0.05)
    glass = mat("lens_glass", "#2a4560", rough=0.1, metal=0.2, emit="#1c3550", emit_strength=0.4)
    tally = mat("tally_red", "#e03528", rough=0.2, metal=0.0, emit="#ff3020", emit_strength=4.0)

    # Tripod legs + head
    make_mesh("tripod_head", bm_cyl(0.11, 0.13, 0.12, 10), metal, loc=(0, 1.12, 0))
    for i in range(3):
        a = i * 2.0 * math.pi / 3.0 + 0.3
        p0 = (math.cos(a) * 0.44, 0.0, math.sin(a) * 0.44)
        p1 = (math.cos(a) * 0.08, 1.10, math.sin(a) * 0.08)
        make_mesh(f"leg_{i}", bm_tube_along([p0, p1], [0.022, 0.026], 6), wood)
    make_mesh("pan_handle", bm_cyl(0.012, 0.012, 0.42, 6), metal, loc=(-0.14, 1.08, -0.22), rot=(0.65, 0, 0))

    # Camera body + matte box + lens + dual film magazines
    make_mesh("cam_chassis", bm_box(0.28, 0.28, 0.46, bevel=0.02), body, loc=(0, 1.32, 0.02))
    make_mesh("lens_barrel", bm_cyl(0.075, 0.082, 0.26, 14), metal, loc=(0, 1.31, 0.34), rot=(math.pi / 2, 0, 0), smooth=True)
    make_mesh("lens_front", bm_cyl(0.068, 0.068, 0.02, 14), glass, loc=(0, 1.31, 0.47), rot=(math.pi / 2, 0, 0))
    make_mesh("matte_box", bm_box(0.26, 0.20, 0.14, bevel=0.01), body, loc=(0, 1.31, 0.49))

    # Iconic twin 35mm Mickey-Mouse film magazines on top
    for idx, z in enumerate((-0.09, 0.12)):
        make_mesh(f"mag_{idx}", bm_cyl(0.145, 0.145, 0.068, 16), body, loc=(0, 1.59, z), rot=(0, 0, math.pi / 2), smooth=True)
        make_mesh(f"mag_hub_{idx}", bm_cyl(0.04, 0.04, 0.078, 10), metal, loc=(0, 1.59, z), rot=(0, 0, math.pi / 2))

    # Side viewfinder + red recording tally LED
    make_mesh("viewfinder", bm_cyl(0.026, 0.032, 0.24, 8), metal, loc=(0.18, 1.35, -0.14), rot=(math.pi / 2, 0, 0))
    make_mesh("tally_led", bm_sphere(0.022, 0.022, 0.022, 8, 6), tally, loc=(0, 1.48, 0.24))

    export_glb(target)


# ---------------------------------------------------------------------------
# 7. Brass & Enamel Equatorial Telescope (Act IV Astronomers)
# ---------------------------------------------------------------------------
def build_telescope(target):
    reset()
    wood = mat("tele_wood", "#593e29", rough=0.78, metal=0.05)
    brass = mat("tele_brass", "#c49c54", rough=0.34, metal=0.84)
    enamel = mat("tele_enamel", "#d4cfc2", rough=0.36, metal=0.18)
    dark = mat("tele_dark", "#24272b", rough=0.55, metal=0.65)

    # Wooden tripod
    make_mesh("mount_hub", bm_cyl(0.08, 0.10, 0.16, 10), dark, loc=(0, 1.08, 0))
    for i in range(3):
        a = i * 2.0 * math.pi / 3.0
        p0 = (math.cos(a) * 0.42, 0.0, math.sin(a) * 0.42)
        p1 = (math.cos(a) * 0.07, 1.06, math.sin(a) * 0.07)
        make_mesh(f"tleg_{i}", bm_tube_along([p0, p1], [0.02, 0.024], 6), wood)

    # Counterweight shaft + weight
    make_mesh("cw_rod", bm_cyl(0.012, 0.012, 0.36, 6), dark, loc=(0, 1.00, -0.18), rot=(-0.6, 0, 0))
    make_mesh("cw_disk", bm_cyl(0.065, 0.065, 0.06, 10), dark, loc=(0, 0.88, -0.26), rot=(-0.6, 0, 0))

    # Optical tube aimed up at the stars
    pitch = -0.68
    make_mesh("tube_main", bm_cyl(0.062, 0.052, 1.08, 14), enamel, loc=(0, 1.38, 0.14), rot=(math.pi / 2 + pitch, 0, 0), smooth=True)
    make_mesh("dew_shield", bm_cyl(0.072, 0.066, 0.24, 14), brass, loc=(0, 1.74, 0.56), rot=(math.pi / 2 + pitch, 0, 0), smooth=True)
    make_mesh("eyepiece", bm_cyl(0.024, 0.032, 0.18, 10), brass, loc=(0, 1.02, -0.32), rot=(math.pi / 2 + pitch, 0, 0))
    make_mesh("finder_scope", bm_cyl(0.018, 0.018, 0.32, 8), brass, loc=(0.075, 1.48, 0.16), rot=(math.pi / 2 + pitch, 0, 0))

    export_glb(target)


# ---------------------------------------------------------------------------
# 8. Beckettian Solitary Gnarled Tree (Godot-inspired silhouette)
# ---------------------------------------------------------------------------
def build_gnarled_tree(target):
    reset()
    bark = mat("bark", "#3f3227", rough=0.95, metal=0.0)
    bark_dark = mat("bark_dark", "#2e241c", rough=0.96, metal=0.0)
    leaf1 = mat("leaf_deep", "#273828", rough=0.9, metal=0.0)
    leaf2 = mat("leaf_mid", "#334731", rough=0.88, metal=0.0)
    leaf3 = mat("leaf_sage", "#44573d", rough=0.86, metal=0.0)

    # Twisted trunk
    trunk_pts = [
        (0.0, 0.0, 0.0),
        (0.08, 0.65, 0.04),
        (-0.06, 1.45, -0.05),
        (0.05, 2.25, 0.06),
        (-0.04, 2.85, 0.0),
    ]
    make_mesh("trunk", bm_tube_along(trunk_pts, [0.34, 0.26, 0.21, 0.16, 0.12], 9), bark)

    # Exposed clutching roots
    for i in range(4):
        a = i * math.pi / 2.0 + 0.4
        rpts = [
            (math.cos(a) * 0.20, 0.24, math.sin(a) * 0.20),
            (math.cos(a) * 0.52, 0.07, math.sin(a) * 0.52),
            (math.cos(a) * 0.78, 0.0, math.sin(a) * 0.78),
        ]
        make_mesh(f"root_{i}", bm_tube_along(rpts, [0.11, 0.065, 0.03], 6), bark_dark)

    # Three sculptural Beckettian limbs reaching outward
    branches = [
        ([(0.02, 2.15, 0.03), (0.65, 2.65, 0.35), (1.28, 3.02, 0.52)], [0.12, 0.08, 0.04]),
        ([(-0.03, 2.35, -0.02), (-0.78, 2.80, -0.26), (-1.45, 3.12, -0.35)], [0.11, 0.075, 0.038]),
        ([(0.0, 2.65, 0.02), (0.18, 3.35, -0.52), (0.28, 3.72, -0.92)], [0.10, 0.065, 0.035]),
    ]
    for idx, (pts, rads) in enumerate(branches):
        make_mesh(f"branch_{idx}", bm_tube_along(pts, rads, 7), bark)

    # Sculpted low-poly nocturnal foliage clouds
    clusters = [
        ((0.0, 3.55, 0.0), 1.05, (1.2, 0.78, 1.15), leaf1),
        ((1.15, 3.18, 0.45), 0.78, (1.15, 0.72, 1.0), leaf2),
        ((-1.25, 3.22, -0.28), 0.84, (1.1, 0.75, 1.05), leaf2),
        ((0.28, 3.85, -0.82), 0.74, (1.05, 0.72, 1.0), leaf3),
        ((-0.42, 3.92, 0.55), 0.66, (1.0, 0.68, 0.95), leaf3),
        ((0.68, 3.68, -0.18), 0.62, (1.0, 0.7, 0.9), leaf1),
    ]
    for idx, (pos, rad, sc, m) in enumerate(clusters):
        make_mesh(f"canopy_{idx}", bm_ico(rad, subdivisions=1, scale=sc), m, loc=pos)

    export_glb(target)


# ---------------------------------------------------------------------------
# 9. Slender Italian Cypress Tree
# ---------------------------------------------------------------------------
def build_cypress(target):
    reset()
    trunk = mat("cyp_trunk", "#382c22", rough=0.95, metal=0.0)
    f1 = mat("cyp_dark", "#1f2e21", rough=0.92, metal=0.0)
    f2 = mat("cyp_mid", "#2b3d2b", rough=0.9, metal=0.0)

    make_mesh("cyp_stem", bm_cyl(0.08, 0.14, 1.2, 7), trunk, loc=(0, 0.6, 0))
    tiers = [
        (1.6, 0.56, 0.34, 1.5, f1),
        (2.8, 0.48, 0.28, 1.6, f2),
        (4.0, 0.36, 0.18, 1.6, f1),
        (5.1, 0.22, 0.03, 1.5, f2),
    ]
    for idx, (y, rb, rt, h, m) in enumerate(tiers):
        make_mesh(f"tier_{idx}", bm_cyl(rt, rb, h, 8), m, loc=(0, y, 0), rot=(0, idx * 0.4, 0))

    export_glb(target)


# ---------------------------------------------------------------------------
# 10. Silent Nocturnal Stray Cat (Beckett/Fellini Observer)
# ---------------------------------------------------------------------------
def build_stray_cat(target):
    reset()
    fur = mat("cat_fur", "#1a1c20", rough=0.88, metal=0.0)
    fur_chest = mat("cat_chest", "#2a2d33", rough=0.88, metal=0.0)
    eye = mat("cat_eye", "#f0b848", rough=0.15, metal=0.0, emit="#ffba3b", emit_strength=2.8)

    # Seated body
    make_mesh("cat_body", bm_sphere(0.11, 0.16, 0.13, 10, 8), fur, loc=(0, 0.16, 0), smooth=True)
    make_mesh("cat_chest", bm_sphere(0.08, 0.11, 0.08, 8, 6), fur_chest, loc=(0, 0.21, 0.06), smooth=True)
    # Head & pointed ears
    make_mesh("cat_head", bm_sphere(0.085, 0.08, 0.085, 10, 8), fur, loc=(0, 0.35, 0.05), smooth=True)
    for s in (-1, 1):
        make_mesh(f"ear_{s}", bm_cyl(0.004, 0.03, 0.075, 4), fur, loc=(s * 0.052, 0.43, 0.04), rot=(0, 0, -s * 0.22))
        make_mesh(f"eye_{s}", bm_sphere(0.014, 0.012, 0.01, 6, 4), eye, loc=(s * 0.032, 0.36, 0.125))
    # Front paws
    for s in (-1, 1):
        make_mesh(f"paw_{s}", bm_cyl(0.022, 0.026, 0.14, 6), fur, loc=(s * 0.042, 0.07, 0.085))
    # Curled tail
    tail_pts = [
        (0, 0.05, -0.10),
        (0.09, 0.06, -0.18),
        (0.18, 0.12, -0.12),
        (0.16, 0.18, -0.02),
    ]
    make_mesh("tail", bm_tube_along(tail_pts, [0.024, 0.02, 0.017, 0.014], 6), fur, smooth=True)

    export_glb(target)


def main():
    dest = out_dir()
    os.makedirs(dest, exist_ok=True)
    builders = [
        ("lamp.glb", build_lamp),
        ("fountain.glb", build_fountain),
        ("bench.glb", build_bench),
        ("vespa.glb", build_vespa),
        ("bistro_set.glb", build_bistro_set),
        ("cinema_camera.glb", build_cinema_camera),
        ("telescope.glb", build_telescope),
        ("gnarled_tree.glb", build_gnarled_tree),
        ("cypress.glb", build_cypress),
        ("stray_cat.glb", build_stray_cat),
    ]
    for filename, fn in builders:
        fn(os.path.join(dest, filename))
    print(f"[blender] built {len(builders)} GLB models in {dest}")


if __name__ == "__main__":
    main()
