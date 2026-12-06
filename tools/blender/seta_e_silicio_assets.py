#!/usr/bin/env python3
"""
SETA E SILICIO - Blender asset bakery.

Builds the three hero props used by games/seta-e-silicio-pwa:
  * silk_loom.glb      - the double-sided heron loom
  * lantern_gate.glb   - a Suzhou moon-gate with hanging lanterns
  * memory_tree.glb    - the mulberry of threads in the garden

The models are deliberately low-poly and flat-shaded to match the game's
procedural world. They use Principled materials, emissive silk threads and
clearcoat / metallic accents; no textures and no external assets.

The script never resets the user's scene: everything lives in the
"SETA_E_SILICIO" collection, other objects are untouched, and only the
collection is selected for each GLB export.

Usage (inside Blender):
    import runpy
    runpy.run_path("tools/blender/seta_e_silicio_assets.py", run_name="__main__")

Or from a terminal:
    blender -b --factory-startup -P tools/blender/seta_e_silicio_assets.py

Writes to games/seta-e-silicio-pwa/public/models/.
"""

import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

try:
    HERE = os.path.dirname(os.path.abspath(__file__))
except NameError:  # exec() without __file__
    probe = os.path.abspath(os.getcwd())
    HERE = None
    while True:
        candidate = os.path.join(probe, "tools", "blender")
        if os.path.isdir(candidate):
            HERE = candidate
            break
        parent = os.path.dirname(probe)
        if parent == probe:
            break
        probe = parent
    if HERE is None:
        raise RuntimeError("Run from the portfolio root, or use runpy.run_path() with the script path.")

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "games", "seta-e-silicio-pwa", "public", "models")
TAU = math.tau
COL = None
MATS = {}


# ───────────────────────────── materials ─────────────────────────────

def lin(hexcolor):
    h = hexcolor.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


def mat(name, color, rough=0.55, metal=0.0, emit=None, strength=0.0, coat=0.0, alpha=1.0):
    key = (name, color, rough, metal, emit, strength, coat, alpha)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new("seta|" + name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat:
        for field in ("Coat Weight", "Clearcoat"):
            if field in b.inputs:
                b.inputs[field].default_value = coat
                break
        if "Coat Roughness" in b.inputs:
            b.inputs["Coat Roughness"].default_value = 0.08
    if emit:
        b.inputs["Emission Color"].default_value = lin(emit)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    m.use_backface_culling = False
    MATS[key] = m
    return m


WOOD = lambda: mat("wood", "#4b3024", 0.62, 0.0, coat=0.25)
WOOD_LIGHT = lambda: mat("wood_light", "#704936", 0.55, 0.0)
LACQUER = lambda: mat("lacquer", "#211411", 0.32, 0.05, coat=0.7)
GOLD = lambda: mat("gold", "#d9a441", 0.24, 1.0, coat=0.35)
BRASS = lambda: mat("brass", "#b98543", 0.3, 0.8)
SILK = lambda: mat("silk", "#f1e3c2", 0.38, 0.08, coat=0.4)
SILK_DARK = lambda: mat("silk_dark", "#cbbf9e", 0.5, 0.03)
HERON = lambda: mat("heron", "#cffff5", 0.3, 0.05, emit="#58efd9", strength=2.4)
HERON_DARK = lambda: mat("heron_dark", "#2f7f78", 0.4, 0.0, emit="#2e8b82", strength=0.6)
THREAD = lambda: mat("thread", "#f9d991", 0.2, 0.0, emit="#f2c15e", strength=4.0)
THREAD_JADE = lambda: mat("thread_jade", "#9ff6e6", 0.2, 0.0, emit="#58efd9", strength=3.2)
COCOON = lambda: mat("cocoon", "#fff1c7", 0.3, 0.0, emit="#ffd479", strength=2.2)
LANTERN = lambda: mat("lantern", "#d9553e", 0.35, 0.0, emit="#ff5b3e", strength=2.6)
LANTERN_WARM = lambda: mat("lantern_warm", "#f0b35a", 0.35, 0.0, emit="#ffbe63", strength=2.4)
ROOF = lambda: mat("roof", "#20383d", 0.68, 0.05, coat=0.25)
STONE = lambda: mat("stone", "#7b786b", 0.9, 0.0)
STONE_DARK = lambda: mat("stone_dark", "#55564f", 0.92, 0.0)
LEAF_A = lambda: mat("leaf_a", "#4f7a5a", 0.92, 0.0)
LEAF_B = lambda: mat("leaf_b", "#6f9f6f", 0.9, 0.0)
LEAF_C = lambda: mat("leaf_c", "#8fbd83", 0.88, 0.0)
WATER = lambda: mat("water", "#3f8b8c", 0.16, 0.45)
PLAQUE = lambda: mat("plaque", "#1b3035", 0.35, 0.3, coat=0.6)
INK = lambda: mat("ink", "#162025", 0.6, 0.1)


# ───────────────────────────── helpers ─────────────────────────────

def setup_collection():
    global COL
    COL = bpy.data.collections.get("SETA_E_SILICIO")
    if COL is None:
        COL = bpy.data.collections.new("SETA_E_SILICIO")
        bpy.context.scene.collection.children.link(COL)
    COL.hide_viewport = False
    COL.hide_render = False
    for ob in list(COL.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.context.view_layer.update()


def link(obj, parent=None, name=None):
    if name:
        obj.name = name
    COL.objects.link(obj)
    if parent:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def add_mesh(name, bm, material, smooth=False, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    obj = bpy.data.objects.new(name, me)
    return link(obj, parent, name)


def empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.3
    obj.location = location
    return link(obj, parent, name)


def box(name, center, size, material, bevel=0.02, parent=None, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=Vector(size))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2,
                        affect="EDGES", profile=0.65)
    return add_mesh(name, bm, material, smooth, parent)


def sphere(name, center, radius, material, subdiv=2, parent=None, scale=(1, 1, 1), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    bmesh.ops.scale(bm, verts=bm.verts, vec=Vector(scale))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    return add_mesh(name, bm, material, smooth, parent)


def cylinder(name, center, radius, depth, material, segments=12, parent=None,
             smooth=True, axis="Z", cap=True, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=segments,
                          radius1=radius, radius2=radius if r2 is None else r2,
                          depth=depth)
    if axis == "X":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    elif axis == "Y":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    return add_mesh(name, bm, material, smooth, parent)


def cone_between(name, a, b, r1, r2, material, segments=10, parent=None, smooth=True):
    a, b = Vector(a), Vector(b)
    d = b - a
    if d.length < 1e-6:
        return None
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                          radius1=r1, radius2=r2, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    return add_mesh(name, bm, material, smooth, parent)


def torus(name, center, major, minor, material, segments=32, ring=8, parent=None, axis="Z"):
    bm = bmesh.new()
    rows = []
    for i in range(segments):
        a = TAU * i / segments
        ca, sa = math.cos(a), math.sin(a)
        row = []
        for j in range(ring):
            b = TAU * j / ring
            rr = major + minor * math.cos(b)
            row.append(bm.verts.new((rr * ca, rr * sa, minor * math.sin(b))))
        rows.append(row)
    for i in range(segments):
        a, b = rows[i], rows[(i + 1) % segments]
        for j in range(ring):
            bm.faces.new((a[j], a[(j + 1) % ring], b[(j + 1) % ring], b[j]))
    if axis == "X":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    elif axis == "Y":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    return add_mesh(name, bm, material, True, parent)


def tube(name, points, radius, material, sides=5, parent=None):
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        d = b - a
        if d.length < 1e-6:
            continue
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=sides,
                              radius1=radius, radius2=radius, depth=d.length)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=Matrix.Translation((a + b) / 2) @ rot,
                            verts=tmp.verts)
        me = bpy.data.meshes.new("tmp")
        tmp.to_mesh(me)
        tmp.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    return add_mesh(name, bm, material, True, parent)


def cloth(name, width, depth, z, material, parent=None, wave=0.012):
    bm = bmesh.new()
    cols, rows = 10, 6
    grid = []
    for j in range(rows + 1):
        v = j / rows
        row = []
        for i in range(cols + 1):
            u = i / cols
            x = (u - 0.5) * width
            y = (v - 0.5) * depth
            zz = z + math.sin(u * math.pi * 2.4) * wave + math.cos(v * math.pi * 1.6) * wave * 0.6
            row.append(bm.verts.new((x, y, zz)))
        grid.append(row)
    for j in range(rows):
        for i in range(cols):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    return add_mesh(name, bm, material, True, parent)


def flat_shape(name, points, z, material, parent=None, smooth=False):
    bm = bmesh.new()
    verts = [bm.verts.new((x, y, z)) for x, y in points]
    bm.faces.new(verts)
    return add_mesh(name, bm, material, smooth, parent)


def roof_shell(name, half_x, half_y, eave_z, rise, material, parent=None):
    """Closed low-poly gable roof with a curved ridge and upturned x ends."""
    nx, ny = 8, 4
    top, bottom = [], []
    for j in range(ny + 1):
        v = j / ny
        y = (v - 0.5) * 2 * half_y
        row_t, row_b = [], []
        for i in range(nx + 1):
            u = i / nx
            x = (u - 0.5) * 2 * half_x
            z = eave_z + rise * (1 - abs(y) / half_y) + 0.1 * (abs(x) / half_x) ** 2.5
            row_t.append((x, y, z))
            row_b.append((x, y, z - 0.12))
        top.append(row_t)
        bottom.append(row_b)
    bm = bmesh.new()
    vt = [[bm.verts.new(p) for p in row] for row in top]
    vb = [[bm.verts.new(p) for p in row] for row in bottom]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((vt[j][i], vt[j][i + 1], vt[j + 1][i + 1], vt[j + 1][i]))
            bm.faces.new((vb[j + 1][i], vb[j + 1][i + 1], vb[j][i + 1], vb[j][i]))
    for i in range(nx):
        bm.faces.new((vt[0][i], vt[0][i + 1], vb[0][i + 1], vb[0][i]))
        bm.faces.new((vt[ny][i + 1], vt[ny][i], vb[ny][i], vb[ny][i + 1]))
    for j in range(ny):
        bm.faces.new((vt[j][0], vb[j][0], vb[j + 1][0], vt[j + 1][0]))
        bm.faces.new((vt[j][nx], vt[j + 1][nx], vb[j + 1][nx], vb[j][nx]))
    return add_mesh(name, bm, material, False, parent)


def join(objs, name, parent=None):
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    if parent and obj.parent is None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def export(root, filename):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in COL.objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    path = os.path.join(OUT, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_normals=True,
        export_texcoords=False,
        export_cameras=False,
        export_lights=False,
    )
    tris = sum(
        sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons)
        for ob in COL.objects if ob.type == "MESH"
    )
    print("GLB", path, os.path.getsize(path), "bytes,", tris, "triangles,", len(COL.objects), "objects")


# ───────────────────────────── 1. silk loom ─────────────────────────────

def build_loom():
    root = empty("silk_loom")
    static = []

    # base rails and feet
    for y in (-0.62, 0.62):
        static.append(box("rail", (0, y, 0.1), (3.0, 0.16, 0.2), WOOD(), 0.03, root))
        for x in (-1.25, 1.25):
            static.append(box("foot", (x, y, 0.08), (0.32, 0.34, 0.16), LACQUER(), 0.03, root))

    # uprights and crossbeams
    for x in (-1.3, 1.3):
        for y in (-0.58, 0.58):
            static.append(box("post", (x, y, 1.08), (0.14, 0.14, 2.0), WOOD(), 0.018, root))
            static.append(box("post_cap", (x, y, 2.1), (0.2, 0.2, 0.08), GOLD(), 0.02, root))
        static.append(box("brace", (x, 0, 1.55), (0.1, 1.1, 0.1), WOOD_LIGHT(), 0.012, root))
    for z, size in ((0.55, (2.9, 0.16, 0.16)), (2.02, (3.1, 0.18, 0.18))):
        static.append(box("beam", (0, 0, z), size, WOOD(), 0.025, root))

    # upper heddle frame
    for x in (-1.0, 1.0):
        static.append(box("heddle_side", (x, 0.2, 1.62), (0.08, 0.1, 0.62), WOOD_LIGHT(), 0.01, root))
    static.append(box("heddle_top", (0, 0.2, 1.94), (2.08, 0.1, 0.08), WOOD_LIGHT(), 0.01, root))
    static.append(box("heddle_bottom", (0, 0.2, 1.3), (2.08, 0.1, 0.08), WOOD_LIGHT(), 0.01, root))

    # warp threads (joined into one thin mesh)
    warps = []
    for i in range(18):
        x = -0.94 + i * 0.11
        warps.append(cylinder("warp", (x, 0.22, 1.58), 0.007, 0.72, SILK_DARK(), 4, root, True, "Z"))
    static.append(join(warps, "warp_threads", root))

    # rollers
    static.append(cylinder("roller_front", (0, -0.68, 1.05), 0.075, 2.55, WOOD_LIGHT(), 12, root, True, "X"))
    static.append(cylinder("roller_back", (0, 0.68, 1.05), 0.075, 2.55, WOOD_LIGHT(), 12, root, True, "X"))
    for x in (-1.32, 1.32):
        static.append(cylinder("roller_knob", (x, -0.68, 1.05), 0.11, 0.12, GOLD(), 10, root, True, "X"))
        static.append(cylinder("roller_knob", (x, 0.68, 1.05), 0.11, 0.12, GOLD(), 10, root, True, "X"))

    # silk cloth and gold border
    static.append(cloth("silk", 2.12, 1.14, 1.12, SILK(), root, 0.014))
    for y in (-0.58, 0.58):
        static.append(box("silk_edge", (0, y, 1.125), (2.16, 0.025, 0.018), GOLD(), 0.006, root))
    for x in (-1.06, 1.06):
        static.append(box("silk_edge", (x, 0, 1.125), (0.025, 1.16, 0.018), GOLD(), 0.006, root))

    # two-sided heron: body, neck, head, beak, wings, legs, tail
    heron_parts = []
    heron_parts.append(sphere("heron_body", (0, 0, 1.145), 0.2, HERON(), 2, root, (1.7, 0.75, 0.22)))
    heron_parts.append(tube("heron_neck", [
        (0.27, 0.02, 1.15), (0.38, 0.12, 1.25), (0.36, 0.25, 1.38),
        (0.43, 0.33, 1.47), (0.52, 0.35, 1.48)
    ], 0.026, HERON(), 5, root))
    heron_parts.append(sphere("heron_head", (0.54, 0.35, 1.48), 0.06, HERON(), 1, root))
    heron_parts.append(sphere("heron_eye", (0.56, 0.33, 1.51), 0.015, INK(), 1, root))
    heron_parts.append(cone_between("heron_beak", (0.59, 0.35, 1.48), (0.78, 0.36, 1.46),
                                    0.032, 0.003, GOLD(), 6, root))
    heron_parts.append(flat_shape("heron_wing_a", [
        (0.02, -0.02), (-0.18, 0.24), (-0.34, 0.12), (-0.2, -0.08)
    ], 1.165, HERON(), root))
    heron_parts.append(flat_shape("heron_wing_b", [
        (0.02, 0.02), (-0.18, -0.24), (-0.34, -0.12), (-0.2, 0.08)
    ], 1.165, HERON(), root))
    heron_parts.append(flat_shape("heron_tail", [
        (-0.25, 0.0), (-0.42, 0.1), (-0.5, 0.02), (-0.4, -0.08)
    ], 1.16, HERON(), root))
    for y in (-0.05, 0.05):
        heron_parts.append(tube("heron_leg", [
            (0.08, y, 1.12), (0.03, y * 1.5, 1.02), (-0.04, y * 1.8, 0.98)
        ], 0.011, GOLD(), 4, root))
    static.append(join(heron_parts, "heron_top", root))

    # a darker mirror heron under the cloth: the "other side"
    mirror = []
    mirror.append(sphere("heron_under_body", (0, 0, 1.092), 0.19, HERON_DARK(), 2, root, (1.65, 0.7, 0.12)))
    mirror.append(tube("heron_under_neck", [
        (0.27, 0.02, 1.09), (0.38, 0.12, 1.02), (0.36, 0.25, 0.94),
        (0.43, 0.33, 0.9), (0.52, 0.35, 0.9)
    ], 0.022, HERON_DARK(), 5, root))
    mirror.append(sphere("heron_under_head", (0.54, 0.35, 0.9), 0.055, HERON_DARK(), 1, root))
    mirror.append(flat_shape("heron_under_wing", [
        (0.02, -0.02), (-0.18, 0.22), (-0.32, 0.1), (-0.18, -0.08)
    ], 1.085, HERON_DARK(), root))
    static.append(join(mirror, "heron_under", root))

    # shuttle, bobbins and tray
    static.append(box("shuttle", (0.58, 0.05, 1.16), (0.55, 0.16, 0.05), WOOD_LIGHT(), 0.025, root))
    static.append(box("bobbin_tray", (-1.5, 0.45, 0.3), (0.62, 0.38, 0.06), WOOD(), 0.02, root))
    bobbins = []
    for i in range(4):
        x = -1.7 + i * 0.14
        bobbins.append(cylinder("bobbin", (x, 0.45, 0.4), 0.045, 0.16, SILK_DARK(), 8, root))
        bobbins.append(cylinder("bobbin_thread", (x, 0.45, 0.46), 0.05, 0.08, THREAD_JADE(), 8, root))
    static.append(join(bobbins, "bobbins", root))

    # pedals
    for x in (-0.45, 0.45):
        pedal = box("pedal", (x, 0.95, 0.22), (0.32, 0.6, 0.07), WOOD_LIGHT(), 0.02, root)
        pedal.rotation_euler = (0.24, 0, 0)
        static.append(pedal)

    # the memory threads rising from the loom
    thread_paths = [
        [(-1.2, 0.1, 2.1), (-1.35, 0.05, 2.55), (-1.1, -0.05, 2.95), (-1.25, 0.1, 3.25)],
        [(-0.6, -0.1, 2.15), (-0.7, -0.2, 2.6), (-0.45, -0.1, 2.9), (-0.55, -0.25, 3.15)],
        [(0.0, 0.15, 2.2), (0.1, 0.25, 2.7), (-0.05, 0.1, 3.05), (0.05, 0.2, 3.35)],
        [(0.65, -0.05, 2.15), (0.8, -0.15, 2.55), (0.55, -0.05, 2.95), (0.7, -0.15, 3.2)],
        [(1.2, 0.1, 2.1), (1.35, 0.0, 2.5), (1.1, 0.15, 2.9), (1.25, 0.05, 3.15)],
    ]
    threads = [tube("memory_thread", path, 0.009, THREAD(), 4, root) for path in thread_paths]
    static.append(join(threads, "memory_threads", root))

    # floating cocoons: origin at the cocoon centre, so the game can bob them
    for i, path in enumerate(thread_paths):
        x, y, z = path[-1]
        co = sphere("anim_cocoon_%d" % i, (0, 0, 0), 0.085, COCOON(), 2, root,
                    (0.72, 1.25, 0.72), True)
        co.location = (x, y, z)

    # a small brass plaque on the top beam
    static.append(box("plaque", (0, -0.13, 2.02), (0.7, 0.05, 0.18), GOLD(), 0.012, root))
    static.append(box("plaque_ink", (0, -0.16, 2.02), (0.58, 0.02, 0.1), PLAQUE(), 0.006, root))

    join(static, "loom_static", root)
    return root


# ───────────────────────────── 2. lantern gate ─────────────────────────────

def build_gate():
    root = empty("lantern_gate")
    static = []

    # stone plinths and posts
    for x in (-2.0, 2.0):
        static.append(box("plinth", (x, 0, 0.18), (0.72, 0.8, 0.36), STONE(), 0.04, root))
        static.append(box("plinth_top", (x, 0, 0.4), (0.62, 0.7, 0.1), STONE_DARK(), 0.02, root))
        static.append(box("post", (x, 0, 1.95), (0.24, 0.24, 3.1), WOOD(), 0.02, root))
        static.append(box("post_band", (x, 0, 2.55), (0.32, 0.32, 0.12), GOLD(), 0.02, root))
        static.append(box("post_band", (x, 0, 0.72), (0.32, 0.32, 0.1), GOLD(), 0.02, root))

    # beams
    static.append(box("beam_low", (0, 0, 2.75), (4.8, 0.24, 0.2), WOOD(), 0.025, root))
    static.append(box("beam_top", (0, 0, 3.18), (5.0, 0.26, 0.22), WOOD(), 0.025, root))
    for x in (-2.35, 2.35):
        static.append(box("beam_end", (x, 0, 3.02), (0.24, 0.3, 0.5), LACQUER(), 0.02, root))

    # curved gable roof with upturned horns
    static.append(roof_shell("roof", 2.95, 1.0, 3.28, 0.55, ROOF(), root))
    static.append(box("roof_ridge", (0, 0, 3.86), (5.95, 0.12, 0.1), LACQUER(), 0.015, root))
    for x in (-2.98, 2.98):
        static.append(box("roof_ridge_cap", (x, 0, 3.86), (0.12, 0.18, 0.14), GOLD(), 0.015, root))
    for x in (-1, 1):
        for y in (-1, 1):
            static.append(tube("roof_horn", [
                (x * 2.95, y * 1.0, 3.3),
                (x * 3.02, y * 1.04, 3.38),
                (x * 3.08, y * 1.08, 3.55)
            ], 0.035, GOLD(), 5, root))
    for x in (-1.5, 0.0, 1.5):
        static.append(tube("roof_rib", [
            (x, -0.99, 3.28 + 0.1 * (abs(x) / 2.95) ** 2.5),
            (x, 0, 3.83 + 0.1 * (abs(x) / 2.95) ** 2.5),
            (x, 0.99, 3.28 + 0.1 * (abs(x) / 2.95) ** 2.5)
        ], 0.012, BRASS(), 4, root))

    # central plaque and emblem
    static.append(box("plaque_frame", (0, -0.15, 2.95), (1.35, 0.08, 0.6), GOLD(), 0.02, root))
    static.append(box("plaque_ink", (0, -0.2, 2.95), (1.15, 0.03, 0.44), PLAQUE(), 0.01, root))
    static.append(torus("emblem", (0, -0.23, 2.95), 0.16, 0.018, HERON(), 24, 6, root, "Y"))
    static.append(torus("emblem_two", (0, -0.23, 2.95), 0.1, 0.014, GOLD(), 20, 6, root, "Y"))

    # silk banners on the outer posts
    for x in (-2.38, 2.38):
        banner = box("banner", (x, -0.05, 2.2), (0.28, 0.03, 1.3), SILK(), 0.006, root)
        banner.rotation_euler = (0.04, 0, 0.03 if x > 0 else -0.03)
        static.append(banner)
        static.append(box("banner_trim", (x, -0.07, 2.82), (0.32, 0.035, 0.08), GOLD(), 0.006, root))
        static.append(box("banner_trim", (x, -0.07, 1.58), (0.32, 0.035, 0.06), GOLD(), 0.006, root))

    # hanging lanterns: separate animated nodes
    lantern_positions = [
        (-1.55, 2.55, 0.95), (-0.78, 2.5, 0.82), (0.0, 2.58, 1.0),
        (0.78, 2.5, 0.82), (1.55, 2.55, 0.95), (0.0, 2.2, 0.72)
    ]
    for i, (x, z, scale) in enumerate(lantern_positions):
        parts = []
        parts.append(cylinder("lantern_body", (0, 0, 0), 0.17 * scale, 0.26 * scale,
                              LANTERN() if i % 2 == 0 else LANTERN_WARM(), 10, root, True))
        parts.append(cylinder("lantern_cap", (0, 0, 0.15 * scale), 0.09 * scale,
                              0.04 * scale, GOLD(), 8, root, True))
        parts.append(cylinder("lantern_base", (0, 0, -0.15 * scale), 0.08 * scale,
                              0.035 * scale, GOLD(), 8, root, True))
        parts.append(cylinder("lantern_tassel", (0, 0, -0.3 * scale), 0.012 * scale,
                              0.22 * scale, GOLD(), 4, root, True))
        lan = join(parts, "anim_lantern_%d" % i, root)
        lan.location = (x, -0.05, z)
        # a short hanging cord
        static.append(tube("lantern_cord", [(x, -0.05, z + 0.2), (x, -0.05, 3.1)],
                           0.012, GOLD(), 4, root))

    join(static, "gate_static", root)
    return root


# ───────────────────────────── 3. memory tree ─────────────────────────────

def build_tree():
    root = empty("memory_tree")
    static = []

    # roots and trunk
    for i in range(6):
        a = TAU * i / 6
        static.append(cone_between(
            "root", (0, 0, 0.12),
            (math.cos(a) * 0.7, math.sin(a) * 0.7, 0.02),
            0.14, 0.04, WOOD(), 7, root, False
        ))
    trunk_points = [
        (0, 0, 0.0), (0.05, 0.02, 0.55), (-0.08, 0.06, 1.1),
        (0.04, -0.04, 1.65), (-0.02, 0.03, 2.1), (0.06, 0.0, 2.45)
    ]
    for i in range(len(trunk_points) - 1):
        r1 = 0.26 - i * 0.035
        r2 = 0.26 - (i + 1) * 0.035
        static.append(cone_between("trunk", trunk_points[i], trunk_points[i + 1],
                                   max(0.07, r1), max(0.06, r2), WOOD(), 9, root, True))

    # branches and leaf clusters
    branch_data = [
        ((-0.02, 0.03, 1.8), (-1.15, -0.25, 2.9), 0.1, 0.045),
        ((0.02, -0.02, 1.9), (1.05, 0.3, 3.0), 0.1, 0.04),
        ((0.0, 0.04, 2.1), (-0.45, 1.05, 3.25), 0.09, 0.035),
        ((0.02, 0.0, 2.2), (0.55, -0.9, 3.4), 0.085, 0.03),
        ((0.02, 0.0, 2.3), (0.1, 0.1, 3.65), 0.08, 0.03),
        ((-0.05, 0.02, 1.95), (-0.8, 0.6, 3.1), 0.08, 0.03),
        ((0.0, 0.03, 2.0), (0.9, -0.5, 2.9), 0.08, 0.03),
    ]
    leaf_points = []
    for a, b, r1, r2 in branch_data:
        static.append(cone_between("branch", a, b, r1, r2, WOOD(), 7, root, True))
        leaf_points.append(b)
    leaf_points += [
        (-0.85, -0.6, 3.35), (0.8, 0.65, 3.5), (-1.2, 0.5, 3.0),
        (1.15, -0.45, 3.15), (-0.35, -1.0, 3.25), (0.35, 1.0, 3.3),
        (0.0, 0.0, 3.95), (-0.55, 0.1, 3.7), (0.5, 0.05, 3.75)
    ]
    leaves = []
    for i, (x, y, z) in enumerate(leaf_points):
        m = (LEAF_A(), LEAF_B(), LEAF_C())[i % 3]
        s = 0.55 + (i % 4) * 0.08
        leaves.append(sphere("leaf", (x, y, z), s, m, 1, root, (1.1, 0.9, 0.75), False))
    static.append(join(leaves, "crown", root))

    # stone shrine at the base
    static.append(cylinder("shrine", (0, 0, 0.06), 0.85, 0.12, STONE(), 16, root, False))
    static.append(cylinder("shrine_bowl", (0, 0, 0.22), 0.3, 0.18, STONE_DARK(), 12, root, True))
    static.append(cylinder("shrine_water", (0, 0, 0.31), 0.24, 0.02, WATER(), 12, root, True))
    static.append(torus("shrine_ring", (0, 0, 0.13), 0.72, 0.03, GOLD(), 32, 6, root, "Z"))
    static.append(box("shrine_plaque", (0, -0.48, 0.42), (0.5, 0.06, 0.24), GOLD(), 0.012, root))
    static.append(box("shrine_plaque_ink", (0, -0.52, 0.42), (0.4, 0.02, 0.15), PLAQUE(), 0.006, root))

    # hanging threads and cocoons
    thread_data = [
        ((-1.0, -0.3, 2.85), (-1.25, -0.5, 1.9), (-1.1, -0.65, 1.45)),
        ((1.0, 0.3, 2.95), (1.25, 0.45, 1.95), (1.15, 0.6, 1.55)),
        ((-0.5, 1.0, 3.1), (-0.75, 1.25, 2.2), (-0.55, 1.35, 1.7)),
        ((0.55, -0.9, 3.15), (0.7, -1.15, 2.15), (0.55, -1.25, 1.75)),
        ((-0.5, 0.1, 3.6), (-0.7, 0.2, 2.7), (-0.55, 0.15, 2.2)),
        ((0.45, 0.05, 3.65), (0.65, -0.05, 2.8), (0.5, -0.1, 2.35)),
        ((-1.2, 0.4, 2.95), (-1.4, 0.5, 2.1), (-1.25, 0.55, 1.7)),
        ((1.1, -0.4, 2.9), (1.3, -0.55, 2.0), (1.2, -0.65, 1.55)),
    ]
    threads = []
    for i, path in enumerate(thread_data):
        threads.append(tube("hanging_thread", path, 0.009, THREAD_JADE(), 4, root))
        end = path[-1]
        co = sphere("anim_cocoon_%d" % i, (0, 0, 0), 0.09, COCOON(), 2, root,
                    (0.75, 1.35, 0.75), True)
        co.location = end
    static.append(join(threads, "hanging_threads", root))

    # a few floating silk leaves
    for i, (x, y, z) in enumerate(((-1.8, 0.4, 2.6), (1.6, -0.6, 2.3), (0.2, 1.7, 2.7))):
        leaf = flat_shape("silk_leaf", [
            (0, 0), (0.22, 0.08), (0.34, 0), (0.2, -0.1)
        ], 0, HERON(), root)
        leaf.location = (x, y, z)
        leaf.rotation_euler = (0.4, i * 0.6, 0.2)
        static.append(leaf)

    join(static, "tree_static", root)
    return root


# ───────────────────────────── main ─────────────────────────────

def build_all():
    setup_collection()
    loom = build_loom()
    bpy.context.view_layer.update()
    export(loom, "silk_loom.glb")

    setup_collection()
    gate = build_gate()
    bpy.context.view_layer.update()
    export(gate, "lantern_gate.glb")

    setup_collection()
    tree = build_tree()
    bpy.context.view_layer.update()
    export(tree, "memory_tree.glb")

    print("SETA assets complete.")
    print("Collection objects:", len(COL.objects))


def main():
    build_all()


if __name__ == "__main__":
    main()
