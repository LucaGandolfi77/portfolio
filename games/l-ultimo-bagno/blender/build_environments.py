"""Blender 5.3 architectural & environment asset builder for L'ULTIMO BAGNO.

Generates sculpted Italian architectural structures and detailed props:
- bar_facade.glb     (classic Italian nocturnal Bar with travertine cornice, pilasters, scalloped awning, stone step)
- palazzo.glb        (historic Italian palazzo with terracotta roof, eaves, shuttered windows, wrought-iron balconies)
- bus_stop.glb       (cantilevered glass-and-iron Italian bus shelter with timetable vitrine)
- dumpster.glb       (European ribbed street dumpster with handles & caster wheels)
- shepherd_tent.glb  (canvas A-frame shepherd tent with timber ridge poles & rolled flap)
- campfire.glb       (ring of river stones, stacked charred logs, glowing ember bed)
- bicycle.glb        (vintage Italian city bike with mudguards, wicker basket, rear rack)
- bollard.glb        (carved Italian travertine & cast-iron piazza bollard)
- milestone.glb      (weathered provincial stone kilometer marker)

Usage:
  blender -b --factory-startup --python blender/build_environments.py -- public/assets/models
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Vector


def out_dir():
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1]
    return "public/assets/models"


_mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    _mats.clear()


def G(x, y, z):
    return (x, -z, y)


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def mat(name, color, rough=0.82, metal=0.05, emit=None, emit_strength=2.0, alpha=1.0):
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


def bm_torus(major_r=1.0, minor_r=0.1, major_segs=18, minor_segs=6):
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


def bm_tube_along(points, radii, segs=7):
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
    print(f"[blender-env] exported {os.path.basename(path)} ({os.path.getsize(path)} B, {tri_count()} tris)")


# ---------------------------------------------------------------------------
# 1. Classic Italian Nocturnal Bar Facade (faces +Z, width ~8.2, height ~4.8, depth ~4.4)
# ---------------------------------------------------------------------------
def build_bar_facade(target):
    reset()
    stucco = mat("bar_stucco", "#564b3e", rough=0.94, metal=0.0)
    travertine = mat("bar_travertine", "#8a806f", rough=0.88, metal=0.0)
    wood = mat("bar_wood", "#3c2b20", rough=0.82, metal=0.05)
    roof = mat("bar_roof", "#3a2923", rough=0.92, metal=0.0)
    awning_a = mat("bar_awning_red", "#6e2e29", rough=0.9, metal=0.0)
    awning_b = mat("bar_awning_cream", "#c9bea6", rough=0.9, metal=0.0)
    iron = mat("bar_iron", "#232528", rough=0.58, metal=0.72)

    # Main masonry body
    make_mesh("bar_body", bm_box(8.2, 4.5, 4.2, bevel=0.04), stucco, loc=(0, 2.25, -2.1))
    # Rusticated travertine plinth + pilasters
    make_mesh("bar_plinth", bm_box(8.36, 0.42, 4.32, bevel=0.02), travertine, loc=(0, 0.21, -2.1))
    for px in (-3.85, -2.25, 2.25, 3.85):
        make_mesh(f"pilaster_{px}", bm_box(0.32, 4.35, 0.18, bevel=0.02), travertine, loc=(px, 2.18, 0.04))
        make_mesh(f"cap_{px}", bm_box(0.42, 0.14, 0.24, bevel=0.015), travertine, loc=(px, 4.38, 0.06))

    # Molded cornice + terracotta parapet roof
    make_mesh("cornice_low", bm_box(8.6, 0.18, 4.6, bevel=0.02), travertine, loc=(0, 4.52, -2.05))
    make_mesh("cornice_top", bm_box(8.85, 0.16, 4.85, bevel=0.02), roof, loc=(0, 4.68, -2.05))

    # Side display windows with wooden mullions & stone sills
    for sx in (-3.05, 3.05):
        make_mesh(f"win_frame_{sx}", bm_box(1.15, 1.55, 0.14, bevel=0.015), wood, loc=(sx, 1.72, 0.04))
        make_mesh(f"win_sill_{sx}", bm_box(1.32, 0.12, 0.26, bevel=0.015), travertine, loc=(sx, 0.92, 0.08))

    # Striped Italian canvas awning with iron support arms
    stripe_count = 10
    aw_w = 5.4
    sw = aw_w / stripe_count
    for i in range(stripe_count):
        m = awning_a if i % 2 == 0 else awning_b
        x = -aw_w / 2 + sw * (i + 0.5)
        make_mesh(f"awning_s_{i}", bm_box(sw * 0.99, 0.055, 1.05, bevel=0.006), m, loc=(x, 3.08, 0.54), rot=(0.24, 0, 0))
        make_mesh(f"valance_{i}", bm_box(sw * 0.98, 0.22, 0.03, bevel=0.004), m, loc=(x, 2.86, 1.05))
    for ax in (-2.55, 2.55):
        make_mesh(f"aw_arm_{ax}", bm_tube_along([(ax, 2.42, 0.05), (ax, 2.96, 1.0)], [0.02, 0.018], 6), iron)

    # Travertine threshold step
    make_mesh("door_step", bm_box(4.4, 0.12, 0.65, bevel=0.02), travertine, loc=(0, 0.06, 0.25))

    export_glb(target)


# ---------------------------------------------------------------------------
# 2. Historic Italian Palazzo (unit size: width=8, height=9, depth=6)
# ---------------------------------------------------------------------------
def build_palazzo(target):
    reset()
    wall = mat("palazzo_wall", "#554e45", rough=0.94, metal=0.0)
    trim = mat("palazzo_trim", "#787063", rough=0.9, metal=0.0)
    roof = mat("palazzo_roof", "#452e27", rough=0.92, metal=0.0)
    shutter = mat("palazzo_shutter", "#2c3831", rough=0.85, metal=0.05)
    iron = mat("palazzo_iron", "#1d1f22", rough=0.58, metal=0.72)
    win_warm = mat("palazzo_win_warm", "#e5ad68", rough=0.25, metal=0.0, emit="#df9f55", emit_strength=1.45)
    win_dark = mat("palazzo_win_dark", "#151a22", rough=0.35, metal=0.1)

    # Main building volume + rusticated ground floor
    make_mesh("pal_body", bm_box(8.0, 9.0, 6.0, bevel=0.05), wall, loc=(0, 4.5, 0))
    make_mesh("pal_base", bm_box(8.18, 2.3, 6.16, bevel=0.03), trim, loc=(0, 1.15, 0))
    # Horizontal stringcourses
    for sy in (2.35, 5.6, 8.95):
        make_mesh(f"course_{sy}", bm_box(8.26, 0.18, 6.26, bevel=0.02), trim, loc=(0, sy, 0))

    # Pitched terracotta hip roof with overhanging eaves
    make_mesh("roof_eaves", bm_box(8.6, 0.22, 6.6, bevel=0.02), trim, loc=(0, 9.08, 0))
    roof_bm = bm_cyl(1.6, 5.1, 1.45, 4)
    make_mesh("roof_hip", roof_bm, roof, loc=(0, 9.88, 0), rot=(0, math.pi / 4, 0), scale=(1.18, 1.0, 0.9))

    # Shuttered windows + wrought-iron Juliet balconies on front (+Z)
    for row_idx, wy in enumerate((3.95, 7.15)):
        for col_idx, wx in enumerate((-2.4, 0.0, 2.4)):
            lit = (row_idx + col_idx) % 3 == 1
            make_mesh(f"win_{row_idx}_{col_idx}", bm_box(1.05, 1.55, 0.08), win_warm if lit else win_dark, loc=(wx, wy, 3.01))
            make_mesh(f"sill_{row_idx}_{col_idx}", bm_box(1.24, 0.12, 0.22, bevel=0.015), trim, loc=(wx, wy - 0.82, 3.08))
            make_mesh(f"lintel_{row_idx}_{col_idx}", bm_box(1.24, 0.14, 0.18, bevel=0.015), trim, loc=(wx, wy + 0.84, 3.06))
            # Open wooden shutters
            for s in (-1, 1):
                make_mesh(f"shut_{row_idx}_{col_idx}_{s}", bm_box(0.42, 1.52, 0.06), shutter, loc=(wx + s * 0.74, wy, 3.04))
            # Center Juliet balcony
            if col_idx == 1 and row_idx == 0:
                make_mesh("balc_slab", bm_box(1.75, 0.12, 0.58, bevel=0.015), trim, loc=(wx, wy - 0.86, 3.28))
                make_mesh("balc_rail", bm_box(1.72, 0.05, 0.05), iron, loc=(wx, wy - 0.18, 3.54))
                for bx in (-0.82, -0.42, 0.0, 0.42, 0.82):
                    make_mesh(f"balc_bar_{bx}", bm_cyl(0.016, 0.016, 0.68, 6), iron, loc=(wx + bx, wy - 0.52, 3.54))

    # Arched wooden entrance portal
    make_mesh("portal_frame", bm_box(1.8, 2.15, 0.16, bevel=0.02), trim, loc=(0, 1.08, 3.04))
    make_mesh("portal_door", bm_box(1.42, 1.98, 0.08), mat("pal_door", "#2c221b", rough=0.86), loc=(0, 1.0, 3.07))

    export_glb(target)


# ---------------------------------------------------------------------------
# 3. Vintage Italian Bus Stop Shelter (Act IV Road)
# ---------------------------------------------------------------------------
def build_bus_stop(target):
    reset()
    iron = mat("bus_iron", "#273036", rough=0.52, metal=0.72)
    glass = mat("bus_glass", "#506c7a", rough=0.14, metal=0.1, alpha=0.42)
    sign_bg = mat("bus_sign_bg", "#d9ceb6", rough=0.82, metal=0.0)
    roof = mat("bus_roof", "#313a40", rough=0.65, metal=0.55)

    for sx in (-1.25, 1.25):
        make_mesh(f"post_{sx}", bm_cyl(0.045, 0.055, 2.55, 8), iron, loc=(sx, 1.28, -0.45))
        make_mesh(f"arm_{sx}", bm_box(0.06, 0.08, 1.25, bevel=0.01), iron, loc=(sx, 2.52, 0.1), rot=(-0.08, 0, 0))
    # Cantilevered canopy
    make_mesh("canopy", bm_box(2.85, 0.09, 1.38, bevel=0.02), roof, loc=(0, 2.58, 0.12), rot=(-0.08, 0, 0))
    # Back glass panels + iron frame
    make_mesh("back_frame_b", bm_box(2.55, 0.08, 0.08), iron, loc=(0, 0.35, -0.45))
    make_mesh("back_frame_t", bm_box(2.55, 0.08, 0.08), iron, loc=(0, 2.25, -0.45))
    make_mesh("glass_back", bm_box(2.42, 1.82, 0.03), glass, loc=(0, 1.3, -0.45))
    # Timetable vitrine box
    make_mesh("vitrine", bm_box(0.68, 0.92, 0.09, bevel=0.01), iron, loc=(-0.55, 1.42, -0.40))
    make_mesh("timetable", bm_box(0.56, 0.78, 0.02), sign_bg, loc=(-0.55, 1.42, -0.35))
    # Bus stop lollipop pole
    make_mesh("pole_stop", bm_cyl(0.028, 0.032, 2.7, 8), iron, loc=(1.55, 1.35, 0.25))
    make_mesh("stop_disc", bm_cyl(0.24, 0.24, 0.04, 14), sign_bg, loc=(1.55, 2.58, 0.25), rot=(math.pi / 2, 0, 0))

    export_glb(target)


# ---------------------------------------------------------------------------
# 4. European Street Dumpster (Act II Alley)
# ---------------------------------------------------------------------------
def build_dumpster(target):
    reset()
    body = mat("dump_body", "#2f413a", rough=0.68, metal=0.35)
    lid = mat("dump_lid", "#1f2a26", rough=0.72, metal=0.25)
    rubber = mat("dump_wheel", "#151618", rough=0.9, metal=0.0)

    make_mesh("dump_bin", bm_box(1.52, 1.06, 0.98, bevel=0.03), body, loc=(0, 0.73, 0))
    # Vertical strengthening ribs
    for rx in (-0.52, -0.18, 0.18, 0.52):
        make_mesh(f"rib_{rx}", bm_box(0.06, 0.92, 1.04, bevel=0.01), body, loc=(rx, 0.73, 0))
    # Hinged curved lid
    make_mesh("dump_lid", bm_box(1.58, 0.14, 1.04, bevel=0.035), lid, loc=(0, 1.32, -0.02), rot=(0.04, 0, 0))
    # Side lifting trunnions
    for s in (-1, 1):
        make_mesh(f"trun_{s}", bm_cyl(0.055, 0.055, 0.16, 8), lid, loc=(s * 0.82, 0.92, 0), rot=(0, 0, math.pi / 2))
    # 4 caster wheels
    for sx in (-0.58, 0.58):
        for sz in (-0.32, 0.32):
            make_mesh(f"wheel_{sx}_{sz}", bm_cyl(0.11, 0.11, 0.07, 10), rubber, loc=(sx, 0.11, sz), rot=(0, 0, math.pi / 2))

    export_glb(target)


# ---------------------------------------------------------------------------
# 5. Shepherd Canvas A-Frame Tent (Act IV Countryside)
# ---------------------------------------------------------------------------
def build_shepherd_tent(target):
    reset()
    canvas = mat("tent_canvas", "#806d55", rough=0.95, metal=0.0)
    dark = mat("tent_interior", "#181410", rough=0.98, metal=0.0)
    wood = mat("tent_wood", "#4a3625", rough=0.9, metal=0.0)

    # A-frame prism built with bmesh
    bm = bmesh.new()
    pts = [
        (-1.05, 0, 1.1), (1.05, 0, 1.1), (0, 1.48, 1.1),
        (-1.05, 0, -1.1), (1.05, 0, -1.1), (0, 1.48, -1.1),
    ]
    v = [bm.verts.new(G(*p)) for p in pts]
    bm.faces.new((v[0], v[2], v[5], v[3]))
    bm.faces.new((v[1], v[4], v[5], v[2]))
    bm.faces.new((v[3], v[5], v[4]))
    bm.faces.new((v[0], v[3], v[4], v[1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    make_mesh("tent_body", bm, canvas)

    # Dark interior backing + rolled canvas flaps
    make_mesh("tent_dark", bm_box(0.95, 1.0, 0.06), dark, loc=(0, 0.52, 1.02))
    for s in (-1, 1):
        make_mesh(f"flap_{s}", bm_cyl(0.08, 0.11, 1.25, 8), canvas, loc=(s * 0.52, 0.56, 1.09), rot=(0, 0, s * 0.42))
    # Wooden ridge pole + end poles
    make_mesh("ridge_pole", bm_cyl(0.032, 0.032, 2.45, 7), wood, loc=(0, 1.50, 0), rot=(math.pi / 2, 0, 0))
    for sz in (-1.12, 1.12):
        make_mesh(f"end_pole_{sz}", bm_cyl(0.028, 0.035, 1.58, 7), wood, loc=(0, 0.79, sz))

    export_glb(target)


# ---------------------------------------------------------------------------
# 6. Stone-Ring Campfire with Logs & Embers (Act IV Countryside)
# ---------------------------------------------------------------------------
def build_campfire(target):
    reset()
    stone = mat("fire_stone", "#5e5a52", rough=0.96, metal=0.0)
    wood = mat("fire_wood", "#38281c", rough=0.94, metal=0.0)
    ember = mat("fire_ember", "#d4551f", rough=0.6, metal=0.0, emit="#ff6a22", emit_strength=3.2)

    # Ring of 9 river stones
    for i in range(9):
        a = i * 2.0 * math.pi / 9.0
        r = 0.52 + (i % 2) * 0.04
        make_mesh(
            f"stone_{i}",
            bm_sphere(0.14, 0.095, 0.12, 8, 6),
            stone,
            loc=(math.cos(a) * r, 0.08, math.sin(a) * r),
            rot=(0, a, 0),
        )
    # Stacked charred logs
    for i in range(4):
        a = i * math.pi / 2.0 + 0.35
        make_mesh(
            f"log_{i}",
            bm_cyl(0.055, 0.068, 0.72, 7),
            wood,
            loc=(math.cos(a) * 0.12, 0.16, math.sin(a) * 0.12),
            rot=(0.88, a, 0),
        )
    # Glowing ember mound
    make_mesh("embers", bm_sphere(0.28, 0.11, 0.28, 10, 6), ember, loc=(0, 0.08, 0))

    export_glb(target)


# ---------------------------------------------------------------------------
# 7. Vintage Italian City Bicycle (Piazza & Alley)
# ---------------------------------------------------------------------------
def build_bicycle(target):
    reset()
    frame = mat("bike_frame", "#3e524e", rough=0.45, metal=0.55)
    chrome = mat("bike_chrome", "#b4bac0", rough=0.28, metal=0.85)
    rubber = mat("bike_tire", "#181a1c", rough=0.92, metal=0.0)
    leather = mat("bike_saddle", "#5c3824", rough=0.76, metal=0.0)
    wicker = mat("bike_basket", "#9c7e52", rough=0.92, metal=0.0)

    # Upright spoked-look wheels (axle along X)
    for name, z in (("front", 0.52), ("rear", -0.52)):
        make_mesh(f"{name}_tire", bm_torus(0.32, 0.028, 22, 6), rubber, loc=(0, 0.34, z), rot=(0, 0, math.pi / 2), smooth=True)
        make_mesh(f"{name}_rim", bm_torus(0.29, 0.012, 20, 5), chrome, loc=(0, 0.34, z), rot=(0, 0, math.pi / 2), smooth=True)
        make_mesh(f"{name}_hub", bm_cyl(0.025, 0.025, 0.10, 8), chrome, loc=(0, 0.34, z), rot=(0, 0, math.pi / 2))

    # Classic step-through diamond/Italian frame tubes
    tubes = [
        ([(0, 0.34, -0.52), (0, 0.36, -0.04), (0, 0.84, -0.24)], 0.018),
        ([(0, 0.84, -0.24), (0, 0.34, -0.52)], 0.014),
        ([(0, 0.36, -0.04), (0, 0.82, 0.36)], 0.020),
        ([(0, 0.78, -0.22), (0, 0.82, 0.36)], 0.016),
        ([(0, 0.34, 0.52), (0, 0.94, 0.34)], 0.017),
    ]
    for idx, (pts, r) in enumerate(tubes):
        make_mesh(f"tube_{idx}", bm_tube_along(pts, [r] * len(pts), 6), frame)

    # Swept handlebars, leather saddle & front wicker basket
    make_mesh("bars", bm_tube_along([(-0.24, 0.96, 0.24), (-0.12, 0.98, 0.34), (0, 0.96, 0.34), (0.12, 0.98, 0.34), (0.24, 0.96, 0.24)], [0.014] * 5, 6), chrome)
    make_mesh("saddle", bm_box(0.16, 0.055, 0.24, bevel=0.02), leather, loc=(0, 0.88, -0.26), smooth=True)
    make_mesh("basket", bm_box(0.28, 0.22, 0.22, bevel=0.018), wicker, loc=(0, 0.84, 0.50))
    make_mesh("rack", bm_box(0.16, 0.02, 0.38, bevel=0.005), chrome, loc=(0, 0.70, -0.52))

    export_glb(target)


# ---------------------------------------------------------------------------
# 8. Italian Stone Bollard & Provincial Milestone
# ---------------------------------------------------------------------------
def build_bollard(target):
    reset()
    stone = mat("bol_stone", "#7a7569", rough=0.92, metal=0.0)
    iron = mat("bol_iron", "#26282b", rough=0.58, metal=0.72)

    make_mesh("bol_base", bm_cyl(0.16, 0.19, 0.16, 8), stone, loc=(0, 0.08, 0))
    make_mesh("bol_shaft", bm_cyl(0.11, 0.145, 0.58, 10), stone, loc=(0, 0.45, 0), smooth=True)
    make_mesh("bol_cap", bm_sphere(0.12, 0.09, 0.12, 10, 6), iron, loc=(0, 0.76, 0), smooth=True)
    export_glb(target)


def build_milestone(target):
    reset()
    stone = mat("mile_stone", "#968f80", rough=0.93, metal=0.0)
    base = mat("mile_base", "#6b665b", rough=0.95, metal=0.0)

    make_mesh("mile_plinth", bm_box(0.46, 0.14, 0.32, bevel=0.02), base, loc=(0, 0.07, 0))
    make_mesh("mile_body", bm_box(0.36, 0.62, 0.22, bevel=0.025), stone, loc=(0, 0.44, 0))
    make_mesh("mile_arch", bm_cyl(0.18, 0.18, 0.22, 12), stone, loc=(0, 0.74, 0), rot=(math.pi / 2, 0, 0), smooth=True)
    export_glb(target)


def main():
    dest = out_dir()
    os.makedirs(dest, exist_ok=True)
    builders = [
        ("bar_facade.glb", build_bar_facade),
        ("palazzo.glb", build_palazzo),
        ("bus_stop.glb", build_bus_stop),
        ("dumpster.glb", build_dumpster),
        ("shepherd_tent.glb", build_shepherd_tent),
        ("campfire.glb", build_campfire),
        ("bicycle.glb", build_bicycle),
        ("bollard.glb", build_bollard),
        ("milestone.glb", build_milestone),
    ]
    for filename, fn in builders:
        fn(os.path.join(dest, filename))
    print(f"[blender-env] built {len(builders)} architectural/prop GLB models in {dest}")


if __name__ == "__main__":
    main()
