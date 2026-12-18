#!/usr/bin/env python3
"""
Cena della Ditta 2026 — Red Curtain Edition.

Builds the real-time 3D theatre architecture (`assets/models/cdd-theatre.glb`)
and renders the 2D backdrops/icons in the Instagram/Fidenza stage style:
red velvet curtain, sulphur-yellow outlined marquee type, black & cream,
gold footlights, Fidenza arcade backdrop and banquet tables.

Usage:
    Blender -b --factory-startup --python tools/blender/cdd_stage.py -- all
    Blender -b --factory-startup --python tools/blender/cdd_stage.py -- stage hub_icon
"""
import math
import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)
import bpy  # noqa: E402
import cdd_assets as base  # noqa: E402

TAU = math.tau
GAME = base.GAME
CDD_DIR = os.path.join(base.ROOT, "games", "cdd")
MODEL_DIR = os.path.join(CDD_DIR, "assets", "models")
BG_DIR = base.BG_DIR
ICON_DIR = base.ICON_DIR


def pick_font(*candidates):
    for path in candidates:
        if path and os.path.exists(path):
            return path
    return None


FONT_BLACK = pick_font(
    "C:/Windows/Fonts/impact.ttf",
    "C:/Windows/Fonts/ariblk.ttf",
    "/System/Library/Fonts/Supplemental/Impact.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
)
FONT_SERIF = pick_font(
    "C:/Windows/Fonts/georgiab.ttf",
    "C:/Windows/Fonts/georgia.ttf",
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
)
FONT_SERIF_IT = pick_font(
    "C:/Windows/Fonts/georgiai.ttf",
    "/System/Library/Fonts/Supplemental/Georgia Italic.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf",
)


_MAT_CACHE = {}


def mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0, double=False):
    if name in _MAT_CACHE:
        return _MAT_CACHE[name]
    material = base.make_mat(name, color, roughness=roughness, metallic=metallic,
                             emission=emission, emission_strength=emission_strength)
    if double:
        material.use_backface_culling = False
    _MAT_CACHE[name] = material
    return material


def mesh_obj(name, verts, faces, material, parent=None):
    mesh = bpy.data.meshes.new(name + "Mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    base.assign(obj, material)
    if parent is not None:
        obj.parent = parent
    return obj


# ---------------------------------------------------------------------------
# 3D theatre architecture (GLB)
# ---------------------------------------------------------------------------

_GROUPS = {}


def grp(name):
    if name not in _GROUPS:
        empty = bpy.data.objects.new("GRP_" + name, None)
        empty.empty_display_size = 0.25
        bpy.context.collection.objects.link(empty)
        if "root" in _GROUPS:
            empty.parent = _GROUPS["root"]
        _GROUPS[name] = empty
    return _GROUPS[name]


def put(obj, parent):
    obj.parent = parent
    return obj


def g_box(name, loc, size, material, group, bevel=0.0, rot=(0, 0, 0)):
    """Beveled cube with a single bevel segment (3 segments tripled the GLB)."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    base.assign(obj, material)
    if bevel > 0:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = "ANGLE"
    return put(obj, group)


def g_cyl(name, loc, radius, depth, material, group, rot=(0, 0, 0), vertices=20):
    return put(base.cylinder(name, loc, radius, depth, material, rot=rot, vertices=vertices), group)


def g_sphere(name, loc, scale, material, group, segments=16, rings=8):
    return put(base.sphere(name, loc, scale, material, segments=segments, rings=rings), group)


def g_cone(name, loc, r1, r2, depth, material, group, rot=(0, 0, 0), vertices=18):
    return put(base.cone(name, loc, r1, r2, depth, material, rot=rot, vertices=vertices), group)


def g_torus(name, loc, major, minor, material, group, rot=(0, 0, 0), major_segments=24, minor_segments=6):
    return put(base.torus(name, loc, major, minor, material, rot=rot,
                          major_segments=major_segments, minor_segments=minor_segments), group)


def g_text(name, body, loc, size, material, group, font=None, extrude=0.02, rot=(math.radians(90), 0, 0), align="CENTER", resolution=2):
    base.clear_objects  # keep base import explicitly used
    bpy.ops.object.select_all(action="DESELECT")
    obj = base.text_obj(name, body, loc, size, material, font_path=font, rot=rot, align_x=align, extrude=extrude)
    # Blender's default curve resolution (12) turned the marquee subtitle into
    # ~37k triangles; 2-3 subdivisions keep the letters crisp at a fraction.
    obj.data.resolution_u = resolution
    obj.data.render_resolution_u = resolution
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.view_layer.objects.active
    obj.parent = group
    return obj


def arch_points(cx, z0, width, h_rect, segments=12):
    r = width / 2.0
    pts = [(cx - r, z0), (cx + r, z0), (cx + r, z0 + h_rect)]
    for i in range(1, segments):
        a = math.pi * i / segments
        pts.append((cx + r * math.cos(a), z0 + h_rect + r * math.sin(a)))
    pts.append((cx - r, z0 + h_rect))
    return pts


def arch_panel(name, cx, y, z0, width, h_rect, material, group):
    pts = arch_points(cx, z0, width, h_rect)
    verts = [(x, y, z) for x, z in pts]
    return mesh_obj(name, verts, [tuple(range(len(verts)))], material, group)


def curtain_mesh(name, sign, material, group, folds=16, rows=20):
    verts, faces = [], []
    for r in range(rows + 1):
        v = r / rows
        z = 0.70 + v * (6.42 - 0.70)
        if z <= 2.55:
            t = (z - 0.70) / (2.55 - 0.70)
            inner = 2.30 + (4.15 - 2.30) * (1.0 - (1.0 - t) ** 1.55)
        else:
            t = (z - 2.55) / (6.42 - 2.55)
            inner = 4.15 + (4.98 - 4.15) * (t ** 0.8)
        outer = 5.82 - 0.05 * math.sin(v * 8.0)
        for c in range(folds + 1):
            u = c / folds
            x = inner + (outer - inner) * u
            amp = 0.17 * (0.42 + 0.58 * abs(z - 2.55) / 3.2)
            y = 2.34 + amp * math.sin(u * TAU * 3.5 + v * 2.2) + 0.12 * (1.0 - u)
            verts.append((sign * x, y, z))
    for r in range(rows):
        for c in range(folds):
            a = r * (folds + 1) + c
            b = a + 1
            d = a + folds + 1
            e = d + 1
            faces.append((a, b, e, d) if sign > 0 else (a, d, e, b))
    obj = mesh_obj(name, verts, faces, material, group)
    base.smooth(obj)
    return obj


def valance_mesh(name, material, group, columns=60, rows=4):
    verts, faces = [], []
    left, right = -5.78, 5.78
    top_z = 6.48
    for r in range(rows + 1):
        v = r / rows
        for c in range(columns + 1):
            u = c / columns
            x = left + (right - left) * u
            bottom_z = 6.10 - 0.55 * abs(math.sin(math.pi * 5.0 * u))
            z = top_z - (top_z - bottom_z) * v
            y = 2.06 + 0.12 * math.sin(u * TAU * 7.0) + 0.06 * math.cos(v * math.pi)
            verts.append((x, y, z))
    for r in range(rows):
        for c in range(columns):
            a = r * (columns + 1) + c
            b = a + 1
            d = a + columns + 1
            e = d + 1
            faces.append((a, d, e, b))
    obj = mesh_obj(name, verts, faces, material, group)
    base.smooth(obj)
    return obj


def build_table(parent, cx, cy, width, depth, z0=0.70, chairs=True):
    top = z0 + 0.78
    cream = mat("CDD_Cloth", (0.86, 0.80, 0.66), 0.78)
    cream_hi = mat("CDD_ClothHi", (0.95, 0.90, 0.78), 0.7)
    red = mat("CDD_RunnerRed", (0.52, 0.025, 0.04), 0.7)
    gold = mat("CDD_Gold", (0.86, 0.58, 0.13), 0.28, 0.72)
    wood_dark = mat("CDD_TableWood", (0.10, 0.045, 0.028), 0.58)
    g_box("TableTop", (cx, cy, top - 0.06), (width + 0.10, depth + 0.10, 0.10), wood_dark, parent)
    g_box("TableCloth", (cx, cy, top), (width + 0.24, depth + 0.24, 0.055), cream, parent, bevel=0.02)
    for sx in (-1, 1):
        g_box("ClothSide", (cx + sx * (width / 2 + 0.10), cy, top - 0.23), (0.045, depth + 0.22, 0.42), cream, parent)
    g_box("RunnerMain", (cx, cy, top + 0.038), (width + 0.22, 0.36, 0.022), red, parent)
    for sx in (-1, 1):
        g_box("RunnerTrim", (cx, cy + sx * 0.19, top + 0.042), (width + 0.22, 0.035, 0.026), gold, parent)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g_cyl("TableLeg", (cx + sx * (width / 2 - 0.18), cy + sy * (depth / 2 - 0.16), z0 + 0.38),
                  0.055, 0.76, gold, parent, vertices=12)
    count = 5
    for i in range(count):
        px = cx - width / 2 + 0.5 + i * (width - 1.0) / (count - 1)
        for sy in (-1, 1):
            py = cy + sy * depth * 0.27
            g_cyl("Plate", (px, py, top + 0.075), 0.17, 0.025, cream_hi, parent, vertices=18)
            g_torus("PlateRim", (px, py, top + 0.092), 0.165, 0.012, gold, parent, major_segments=14, minor_segments=4)
            g_cyl("GlassStem", (px + 0.10, py - sy * 0.10, top + 0.15), 0.015, 0.16, gold, parent, vertices=8)
            g_cone("GlassBowl", (px + 0.10, py - sy * 0.10, top + 0.26), 0.05, 0.08, 0.15,
                   mat("CDD_WineGlass", (0.78, 0.10, 0.12), 0.2, 0.15), parent, vertices=12)
    # centrepiece: panettone + bottles + candles
    pan = mat("CDD_Panettone", (0.74, 0.49, 0.22), 0.75)
    pan_top = mat("CDD_PanettoneCrust", (0.46, 0.25, 0.10), 0.8)
    for bx in (-1.15, 1.10):
        g_cyl("PanBase", (cx + bx, cy, top + 0.15), 0.20, 0.22, pan, parent, vertices=18)
        g_cone("PanTop", (cx + bx, cy, top + 0.34), 0.20, 0.07, 0.18, pan_top, parent, vertices=18)
    for bx, col in ((-0.55, (0.05, 0.16, 0.07)), (0.55, (0.03, 0.10, 0.06))):
        bottle = mat("CDD_Bottle", col, 0.22)
        g_cyl("Bottle", (cx + bx, cy, top + 0.20), 0.065, 0.38, bottle, parent, vertices=14)
        g_cyl("BottleNeck", (cx + bx, cy, top + 0.44), 0.028, 0.14, bottle, parent, vertices=10)
        g_cyl("BottleFoil", (cx + bx, cy, top + 0.53), 0.035, 0.07, gold, parent, vertices=10)
    flame = mat("CDD_CandleFlame", (1.0, 0.78, 0.25), 0.2, 0.0, emission=(1.0, 0.62, 0.12), emission_strength=3.5)
    wax = mat("CDD_Candle", (0.94, 0.88, 0.74), 0.6)
    for bx in (-1.75, 0.0, 1.75):
        g_cyl("Candle", (cx + bx, cy, top + 0.19), 0.04, 0.30, wax, parent, vertices=12)
        g_sphere("CandleFlame", (cx + bx, cy, top + 0.39), (0.035, 0.035, 0.075), flame, parent, segments=8, rings=4)
    if not chairs:
        return
    seat_mat = mat("CDD_VelvetSeat", (0.46, 0.02, 0.035), 0.75)
    frame = mat("CDD_ChairGold", (0.82, 0.55, 0.12), 0.3, 0.65)
    for sx in (-1, 1):
        for side in (-1, 1):
            chair_y = cy + side * (depth / 2 + 0.38)
            chair_x = cx + sx * (width * 0.26)
            g_box("ChairSeat", (chair_x, chair_y, z0 + 0.50), (0.44, 0.42, 0.10), seat_mat, parent, bevel=0.04)
            g_box("ChairBack", (chair_x, chair_y + side * 0.19, z0 + 0.86), (0.44, 0.08, 0.68), seat_mat, parent, bevel=0.04)
            for lx in (-1, 1):
                for ly in (-1, 1):
                    g_cyl("ChairLeg", (chair_x + lx * 0.17, chair_y + ly * 0.15, z0 + 0.27), 0.028, 0.44, frame, parent, vertices=8)
            g_box("ChairCrown", (chair_x, chair_y + side * 0.19, z0 + 1.21), (0.48, 0.09, 0.07), frame, parent, bevel=0.02)


def build_stage_glb():
    base.clear_objects()
    _GROUPS.clear()
    _MAT_CACHE.clear()
    root = bpy.data.objects.new("cdd_theatre_root", None)
    root.empty_display_size = 0.4
    bpy.context.collection.objects.link(root)
    _GROUPS["root"] = root

    # Palette: Instagram/Fidenza red-curtain theatre (linear RGB)
    velvet = mat("CDD_Velvet", (0.16, 0.003, 0.008), 0.86, double=True)
    velvet_deep = mat("CDD_VelvetDeep", (0.05, 0.001, 0.003), 0.92, double=True)
    crimson = mat("CDD_Crimson", (0.30, 0.008, 0.012), 0.6)
    gold = mat("CDD_Gold", (0.66, 0.34, 0.045), 0.28, 0.75)
    brass = mat("CDD_Brass", (0.35, 0.19, 0.04), 0.4, 0.65)
    yellow = mat("CDD_Yellow", (0.95, 0.56, 0.008), 0.32, 0.0, emission=(1.0, 0.52, 0.01), emission_strength=0.55)
    cream = mat("CDD_Cream", (0.82, 0.72, 0.52), 0.72)
    plaster = mat("CDD_Plaster", (0.55, 0.35, 0.19), 0.82)
    plaster_dark = mat("CDD_PlasterDark", (0.15, 0.075, 0.038), 0.85)
    wood_floor = mat("CDD_Floor", (0.035, 0.014, 0.007), 0.55)
    black = mat("CDD_Black", (0.004, 0.003, 0.004), 0.78)
    bulb = mat("CDD_Bulb", (1.0, 0.62, 0.14), 0.22, 0.0, emission=(1.0, 0.55, 0.10), emission_strength=4.0)
    mirror = mat("CDD_Mirror", (0.55, 0.57, 0.60), 0.12, 1.0)
    warm_glow = mat("CDD_Glow", (0.55, 0.22, 0.045), 0.6, 0.0, emission=(1.0, 0.36, 0.06), emission_strength=1.25, double=True)
    silhouette = mat("CDD_Silhouette", (0.04, 0.012, 0.008), 0.85)

    stage = grp("Stage")
    g_box("Deck", (0, 1.75, 0.35), (12.6, 4.9, 0.70), wood_floor, stage, bevel=0.06)
    g_box("DeckFront", (0, -0.60, 0.34), (12.6, 0.16, 0.66), brass, stage, bevel=0.03)
    g_box("DeckRunner", (0, -0.10, 0.712), (2.4, 1.05, 0.03), crimson, stage, bevel=0.02)
    for sx in (-1, 1):
        g_box("RunnerEdge", (sx * 1.22, -0.10, 0.718), (0.05, 1.05, 0.035), gold, stage)
    g_box("Step", (0, -0.86, 0.22), (3.4, 0.52, 0.44), wood_floor, stage, bevel=0.04)
    g_box("StepEdge", (0, -1.12, 0.38), (3.2, 0.06, 0.08), gold, stage, bevel=0.02)
    # Footlights along the apron
    for i in range(9):
        fx = -5.4 + i * 1.35
        g_cyl("FootStem", (fx, -0.53, 0.82), 0.055, 0.28, brass, stage, vertices=10)
        g_sphere("FootShell", (fx, -0.50, 1.03), (0.17, 0.12, 0.13), gold, stage, segments=10, rings=6)
        g_sphere("FootLamp", (fx, -0.61, 1.02), (0.10, 0.035, 0.085), bulb, stage, segments=8, rings=4)

    arch = grp("Arch")
    # Back wall and arcade
    g_box("BackWall", (0, 4.55, 3.9), (14.2, 0.35, 6.8), velvet_deep, arch)
    for cx in (-3.6, 0.0, 3.6):
        arch_panel("ArchFrame", cx, 4.34, 1.02, 2.72, 2.55, gold, arch)
        arch_panel("ArchGlow", cx, 4.29, 1.14, 2.34, 2.48, warm_glow, arch)
        for sx in (-1, 1):
            g_box("ArchCol", (cx + sx * 1.45, 4.27, 2.65), (0.28, 0.24, 3.4), plaster, arch, bevel=0.04)
            g_box("ArchCap", (cx + sx * 1.45, 4.22, 4.36), (0.40, 0.32, 0.14), gold, arch, bevel=0.03)
            g_box("ArchBase", (cx + sx * 1.45, 4.22, 0.98), (0.40, 0.32, 0.16), gold, arch, bevel=0.03)
    # Fidenza skyline silhouette in the central arch
    g_box("FidenzaTower", (-0.20, 4.24, 2.80), (0.55, 0.06, 2.4), silhouette, arch)
    g_cone("FidenzaRoof", (-0.20, 4.24, 4.36), 0.50, 0.04, 0.46, silhouette, arch, rot=(0, 0, 0), vertices=4)
    g_box("FidenzaRoofBase", (-0.20, 4.24, 4.08), (0.78, 0.08, 0.10), silhouette, arch)
    for bx, bw, bh in ((-1.05, 0.95, 1.45), (0.20, 1.15, 1.10), (1.05, 0.70, 1.75)):
        g_box("FidenzaHouse", (bx, 4.24, 1.16 + bh / 2), (bw, 0.06, bh), silhouette, arch)
    for wx, wz in ((-0.20, 3.15), (-0.20, 2.35), (-1.05, 1.75), (0.20, 1.55)):
        g_box("FidenzaWindow", (wx, 4.20, wz), (0.14, 0.02, 0.22), warm_glow, arch)
    # Proscenium columns & entablature
    for sx in (-1, 1):
        g_box("ColumnShaft", (sx * 6.02, 1.90, 3.52), (0.92, 0.8, 5.65), plaster, arch, bevel=0.05)
        g_box("ColumnBase", (sx * 6.02, 1.90, 0.86), (1.18, 1.02, 0.34), gold, arch, bevel=0.05)
        g_box("ColumnCap", (sx * 6.02, 1.90, 6.26), (1.24, 1.05, 0.32), gold, arch, bevel=0.05)
        for k in range(4):
            g_box("ColumnFlute", (sx * 6.02, 1.47, 1.65 + k * 1.12), (0.14, 0.08, 0.95), gold, arch)
        g_box("InnerTrim", (sx * 5.42, 2.02, 3.62), (0.20, 0.30, 5.85), gold, arch, bevel=0.04)
        for k in range(5):
            g_sphere("TrimStud", (sx * 5.42, 1.84, 1.25 + k * 1.18), (0.07, 0.05, 0.07), bulb, arch, segments=6, rings=4)
    g_box("Entablature", (0, 1.90, 6.58), (13.6, 1.05, 0.78), plaster, arch, bevel=0.06)
    g_box("EntabGoldUpper", (0, 1.34, 6.93), (13.7, 0.16, 0.14), gold, arch, bevel=0.03)
    g_box("EntabGoldLower", (0, 1.34, 6.22), (13.2, 0.14, 0.12), gold, arch, bevel=0.03)
    for i in range(23):
        dx = -6.4 + i * 0.58
        g_box("Dentil", (dx, 1.34, 6.43), (0.22, 0.10, 0.20), cream, arch, bevel=0.02)
    # Side wing panels with arched niches
    for sx in (-1, 1):
        g_box("Wing", (sx * 6.85, 3.2, 3.4), (0.35, 2.8, 6.4), plaster_dark, arch)
        arch_panel("WingNiche", sx * 6.68, 3.05, 1.8, 1.1, 1.9, gold, arch)
        arch_panel("WingNicheGlow", sx * 6.65, 3.05, 1.95, 0.85, 1.78, warm_glow, arch)

    drapes = grp("Drapes")
    curtain_mesh("CurtainL", -1, velvet, drapes)
    curtain_mesh("CurtainR", 1, velvet, drapes)
    valance_mesh("CurtainTop", velvet, drapes)
    g_box("ValanceTrim", (0, 2.00, 6.10), (11.6, 0.09, 0.11), gold, drapes, bevel=0.02)
    for i in range(7):
        tx = -5.62 + i * 1.87
        g_cyl("TasselCord", (tx, 1.99, 5.92), 0.022, 0.34, gold, drapes, vertices=6)
        g_cone("Tassel", (tx, 1.99, 5.57), 0.07, 0.11, 0.36, gold, drapes, vertices=10)
        g_sphere("TasselKnot", (tx, 1.99, 5.78), (0.075, 0.075, 0.075), gold, drapes, segments=8, rings=5)
    for sx in (-1, 1):
        g_torus("Tieback", (sx * 4.87, 2.34, 2.55), 0.66, 0.065, gold, drapes,
                rot=(math.radians(74), 0, sx * 0.18), major_segments=20, minor_segments=6)
        g_cyl("TieTasselCord", (sx * 4.28, 2.12, 2.34), 0.022, 0.36, gold, drapes, vertices=6)
        g_cone("TieTassel", (sx * 4.28, 2.12, 1.98), 0.07, 0.11, 0.38, gold, drapes, vertices=10)

    marquee = grp("Marquee")
    # Black board with yellow lettering and bulbs, like the Instagram '26 title card
    g_box("MarqueeFrame", (0, 1.27, 6.59), (7.95, 0.20, 1.22), gold, marquee, bevel=0.07)
    g_box("MarqueeBoard", (0, 1.16, 6.59), (7.42, 0.12, 0.96), black, marquee, bevel=0.04)
    g_text("MarqueeTitle", "FIDENZA  '26", (0, 1.07, 6.64), 0.48, yellow, marquee, font=FONT_BLACK, extrude=0.03, resolution=2)
    # The small subtitle line ("19 DICEMBRE 2026 · VIA MICHELE LEONI") was ~37k
    # triangles as Blender text; stage3d.js draws it as a crisp canvas texture
    # plane instead, keeping the GLB light (see Stage3D.addMarqueeSubtitle).
    for i, bx in enumerate([-3.55 + j * 0.395 for j in range(19)]):
        g_sphere("BulbTop", (bx, 1.05, 7.10), (0.052, 0.052, 0.052), bulb, marquee, segments=8, rings=5)
        g_sphere("BulbBot", (bx, 1.05, 6.08), (0.052, 0.052, 0.052), bulb, marquee, segments=8, rings=5)
    for side in (-1, 1):
        for j in range(4):
            bz = 6.27 + j * 0.215
            g_sphere("BulbSide", (side * 3.96, 1.05, bz), (0.052, 0.052, 0.052), bulb, marquee, segments=8, rings=5)

    rig = grp("Rig")
    g_box("Truss", (0, 1.30, 7.50), (12.0, 0.18, 0.18), black, rig)
    for sx in (-1, 1):
        g_cyl("TrussHanger", (sx * 5.3, 1.30, 7.26), 0.035, 0.44, brass, rig, vertices=8)
    for i in range(4):
        rx = -4.2 + i * 2.8
        g_cyl("SpotCan", (rx, 0.85, 7.25), 0.17, 0.38, black, rig, rot=(math.radians(62), 0, 0), vertices=14)
        g_sphere("SpotLens", (rx, 0.68, 7.08), (0.13, 0.10, 0.13), bulb, rig, segments=8, rings=4)
    # Warm string lights across the top
    for side in (-1, 1):
        for i in range(7):
            t = i / 6
            lx = side * (1.4 + t * 4.4)
            lz = 6.92 - math.sin(t * math.pi) * 0.68
            g_sphere("StringLamp", (lx, 1.55, lz), (0.055, 0.055, 0.055), bulb, rig, segments=6, rings=3)
    g_sphere("DiscoBall", (0, 2.15, 6.35), (0.26, 0.26, 0.26), mirror, grp("Disco"), segments=20, rings=10)
    g_cyl("DiscoCord", (0, 2.15, 6.72), 0.015, 0.42, black, rig, vertices=6)

    tables = grp("Tables")
    build_table(tables, 0.0, 0.70, 4.9, 1.10, 0.70, chairs=True)
    # side cocktail tables at the wings
    for sx in (-1, 1):
        tx = sx * 4.15
        g_cyl("CocktailTop", (tx, 0.25, 1.44), 0.44, 0.07, cream, tables, vertices=20)
        g_torus("CocktailRim", (tx, 0.25, 1.48), 0.44, 0.025, gold, tables, major_segments=16, minor_segments=4)
        g_cyl("CocktailStem", (tx, 0.25, 1.05), 0.055, 0.74, gold, tables, vertices=10)
        g_cyl("CocktailBase", (tx, 0.25, 0.73), 0.24, 0.06, gold, tables, vertices=16)
        g_cyl("CocktailBottle", (tx - 0.12, 0.25, 1.66), 0.065, 0.36, mat("CDD_GreenGlass", (0.04, 0.16, 0.07), 0.22), tables, vertices=12)
        g_cyl("CocktailFoil", (tx - 0.12, 0.25, 1.88), 0.036, 0.07, gold, tables, vertices=8)
        g_cone("CocktailGlass", (tx + 0.16, 0.25, 1.62), 0.06, 0.09, 0.16,
               mat("CDD_WineGlass", (0.78, 0.10, 0.12), 0.2, 0.15), tables, vertices=12)
        g_cyl("CocktailCandle", (tx + 0.02, 0.08, 1.58), 0.035, 0.22,
              mat("CDD_Candle", (0.94, 0.88, 0.74), 0.6), tables, vertices=10)
        g_sphere("CocktailFlame", (tx + 0.02, 0.08, 1.74), (0.03, 0.03, 0.07),
                 mat("CDD_CandleFlame", (1.0, 0.78, 0.25), 0.2, 0.0, emission=(1.0, 0.62, 0.12), emission_strength=3.5),
                 tables, segments=6, rings=3)

    # Stair/aisle candles along apron edges
    for sx in (-1, 1):
        for i in range(3):
            px = sx * (4.9 + i * 0.62)
            py = -0.20 + i * 0.25
            g_cyl("AisleCandle", (px, py, 0.88), 0.035, 0.28, mat("CDD_Candle", (0.94, 0.88, 0.74), 0.6), stage, vertices=10)
            g_sphere("AisleFlame", (px, py, 1.06), (0.03, 0.03, 0.07),
                     mat("CDD_CandleFlame", (1.0, 0.78, 0.25), 0.2, 0.0, emission=(1.0, 0.62, 0.12), emission_strength=3.5),
                     stage, segments=6, rings=3)

    # Collapse each architectural group into a few multi-material meshes:
    # lower draw calls in Three.js and a much lighter GLB.
    for group_name, group in list(_GROUPS.items()):
        if group_name == "root":
            continue
        members = [o for o in bpy.context.scene.objects
                   if o.type == "MESH" and o.parent is group and o.name not in ("DiscoBall",)]
        if not members:
            continue
        for obj in members:
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            for modifier in list(obj.modifiers):
                try:
                    bpy.ops.object.modifier_apply(modifier=modifier.name)
                except Exception:
                    pass
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.select_all(action="DESELECT")
        for obj in members:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = members[0]
        bpy.ops.object.join()
        merged = bpy.context.view_layer.objects.active
        merged.name = "CDD_" + group_name
        merged.data.name = "CDD_" + group_name + "_mesh"

    os.makedirs(MODEL_DIR, exist_ok=True)
    out = os.path.join(MODEL_DIR, "cdd-theatre.glb")
    export_kwargs = dict(
        filepath=out,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )
    try:
        # No textures are used: skip UVs to keep the GLB small.
        bpy.ops.export_scene.gltf(export_texcoords=False, **export_kwargs)
    except TypeError:
        bpy.ops.export_scene.gltf(**export_kwargs)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    tris = sum(len(o.data.polygons) for o in meshes)
    print("[cdd_stage] wrote %s · %d meshes · ~%d tris · %.0f KB" % (
        out, len(meshes), tris, os.path.getsize(out) / 1024.0))


# ---------------------------------------------------------------------------
# 2D backdrops (Blender renders, fallback + minigame scenes)
# ---------------------------------------------------------------------------

def bg_palette():
    return {
        "red": mat("BG_Red", (0.16, 0.003, 0.008), 0.85),
        "red_dark": mat("BG_RedDark", (0.045, 0.001, 0.0025), 0.9),
        "crimson": mat("BG_Crimson", (0.30, 0.008, 0.012), 0.55),
        "gold": mat("BG_Gold", (0.66, 0.34, 0.045), 0.28, 0.65),
        "yellow": mat("BG_Yellow", (0.95, 0.50, 0.006), 0.34, 0.0, emission=None, emission_strength=0.0),
        "cream": mat("BG_Cream", (0.82, 0.72, 0.52), 0.72),
        "plaster": mat("BG_Plaster", (0.50, 0.32, 0.17), 0.82),
        "wood": mat("BG_Wood", (0.04, 0.016, 0.008), 0.55),
        "black": mat("BG_Black", (0.005, 0.004, 0.005), 0.8),
        "bulb": mat("BG_Bulb", (1.0, 0.66, 0.16), 0.22, 0.0, emission=(1.0, 0.5, 0.1), emission_strength=4.0),
        "glow": mat("BG_Glow", (0.42, 0.11, 0.02), 0.6, 0.0, emission=(1.0, 0.26, 0.035), emission_strength=0.45),
    }


def curtain_wall(p, width, height, y, folds=23, z0=0.0):
    for i in range(folds):
        x = -width / 2 + (i + 0.5) * width / folds
        col = p["red"] if i % 2 == 0 else p["red_dark"]
        base.cylinder("CurtainFold", (x, y + 0.04 * math.sin(i * 1.9), z0 + height / 2),
                      0.37, height, col, vertices=16)
    base.box("CurtainValance", (0, y - 0.10, height - 0.38), (width + 0.5, 0.55, 0.78), p["red"], bevel=0.12)
    base.box("ValanceTrim", (0, y - 0.40, height - 0.83), (width + 0.5, 0.08, 0.11), p["gold"])
    for i in range(int(width / 1.5) + 1):
        tx = -width / 2 + i * 1.5
        if abs(tx) <= width / 2:
            base.cone("ValTassel", (tx, y - 0.42, height - 1.05), 0.065, 0.10, 0.34, p["gold"], vertices=10)
    for sx in (-1, 1):
        x = sx * (width / 2 + 0.18)
        base.box("StageColumn", (x, y - 0.22, height / 2), (0.78, 0.72, height), p["plaster"], bevel=0.06)
        base.box("StageColumnBase", (x, y - 0.22, 0.25), (1.0, 0.9, 0.32), p["gold"], bevel=0.05)
        base.box("StageColumnCap", (x, y - 0.22, height - 0.42), (1.0, 0.9, 0.30), p["gold"], bevel=0.05)


def sign_board(p, text, sub, z, y=4.55, width=6.6, size=0.55, sub_size=0.14):
    base.box("SignFrame", (0, y + 0.06, z), (width + 0.36, 0.16, 1.16), p["gold"], bevel=0.06)
    base.box("SignBoard", (0, y - 0.02, z), (width, 0.12, 0.92), p["black"], bevel=0.04)
    base.text_obj("SignText", text, (0, y - 0.10, z + 0.12), size, p["yellow"],
                  font_path=FONT_BLACK, align_x="CENTER", extrude=0.012)
    base.text_obj("SignSub", sub, (0, y - 0.10, z - 0.27), sub_size, p["cream"],
                  font_path=FONT_SERIF, align_x="CENTER", extrude=0.008)
    for i in range(13):
        bx = -(width / 2 + 0.10) + i * (width + 0.20) / 12
        base.sphere("SignBulbT", (bx, y - 0.14, z + 0.53), (0.045, 0.045, 0.045), p["bulb"], segments=8, rings=5)
        base.sphere("SignBulbB", (bx, y - 0.14, z - 0.53), (0.045, 0.045, 0.045), p["bulb"], segments=8, rings=5)


def warm_stage_lights():
    base.add_light("KeyFront", (0, -5.5, 5.6), 420, (1.0, 0.68, 0.36), 5.0, (0, 2.5, 1.8))
    base.add_light("WarmLeft", (-5.0, 1.0, 4.6), 260, (1.0, 0.46, 0.22), 4.0, (-1.5, 3.0, 2.2))
    base.add_light("WarmRight", (5.0, 1.0, 4.6), 220, (1.0, 0.55, 0.38), 4.0, (1.5, 3.0, 2.2))
    base.add_light("FootGlow", (0, -2.2, 0.9), 110, (1.0, 0.66, 0.25), 3.0, (0, 2.5, 1.5))


def footlights(p, y, z=0.22, count=9, span=11.2):
    for i in range(count):
        fx = -span / 2 + i * span / (count - 1)
        base.sphere("FootShell", (fx, y, z), (0.16, 0.12, 0.12), p["gold"], segments=12, rings=6)
        base.sphere("FootBulb", (fx, y - 0.08, z + 0.01), (0.09, 0.04, 0.08), p["bulb"], segments=10, rings=5)


def bg_hub():
    """Fallback / poster backdrop: red curtain stage, Fidenza arcade, '26 marquee."""
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = bg_palette()
    base.room_shell(w=15, d=12, h=7.4, wall_mat=p["black"], floor_mat=p["wood"])
    base.box("StageDeck", (0, 1.4, 0.22), (12.6, 4.6, 0.44), p["wood"], bevel=0.05)
    base.box("StageLip", (0, -0.85, 0.30), (12.6, 0.16, 0.26), p["gold"], bevel=0.03)
    # red curtain wall behind the Fidenza arcade
    curtain_wall(p, 12.4, 6.55, 4.45, folds=21, z0=0.0)
    # warm Fidenza arcade set into the curtain, like glowing theatre backdrops
    for cx in (-3.55, 0.0, 3.55):
        arch_panel("BgArchFrame", cx, 4.08, 1.12, 2.75, 2.42, p["gold"], None)
        arch_panel("BgArchGlow", cx, 4.04, 1.25, 2.38, 2.35, p["glow"], None)
    for cx in (-3.55, 0.0, 3.55):
        for sx in (-1, 1):
            base.box("BgArchCol", (cx + sx * 1.42, 4.0, 2.35), (0.30, 0.25, 2.9), p["plaster"], bevel=0.04)
            base.box("BgArchCap", (cx + sx * 1.42, 3.95, 3.82), (0.40, 0.30, 0.18), p["gold"], bevel=0.03)
    # Fidenza silhouette in the central arch
    base.box("BgTower", (-0.15, 4.0, 2.80), (0.55, 0.08, 2.3), p["black"])
    base.cone("BgTowerRoof", (-0.15, 4.0, 4.15), 0.5, 0.04, 0.46, p["black"], rot=(0, 0, 0), vertices=4)
    for bx, bw, bh in ((-1.05, 0.9, 1.35), (0.25, 1.1, 1.0), (1.02, 0.62, 1.6)):
        base.box("BgHouse", (bx, 4.0, 1.30 + bh / 2), (bw, 0.08, bh), p["black"])
    for wx, wz in ((-0.15, 3.5), (-0.15, 2.8), (-1.05, 1.72), (0.25, 1.42)):
        base.box("BgWindow", (wx, 3.94, wz), (0.13, 0.02, 0.20), p["glow"])
    # Marquee board in front of the valance
    sign_board(p, "CENA DELLA DITTA", "'26  ·  FIDENZA  ·  19 DICEMBRE 2026", 5.72, y=2.35, width=6.8, size=0.60, sub_size=0.15)
    # Footlights + banquet table in front
    for i in range(9):
        fx = -5.2 + i * 1.3
        base.cylinder("FootPost", (fx, -0.80, 0.44), 0.055, 0.26, p["gold"], vertices=10)
        base.sphere("FootShell", (fx, -0.78, 0.64), (0.17, 0.12, 0.13), p["gold"], segments=14, rings=6)
        base.sphere("FootLamp", (fx, -0.86, 0.63), (0.10, 0.035, 0.085), p["bulb"], segments=10, rings=5)
    base.box("HubTableTop", (0, 0.25, 0.95), (5.2, 1.1, 0.10), p["wood"], bevel=0.04)
    base.box("HubTableCloth", (0, 0.25, 1.02), (5.38, 1.24, 0.06), p["cream"], bevel=0.02)
    base.box("HubRunner", (0, 0.25, 1.06), (5.38, 0.38, 0.025), p["crimson"])
    base.box("HubRunnerTrim", (0, 0.07, 1.065), (5.38, 0.035, 0.03), p["gold"])
    base.box("HubRunnerTrim2", (0, 0.43, 1.065), (5.38, 0.035, 0.03), p["gold"])
    for i in range(4):
        px = -1.9 + i * 1.25
        for sy in (-0.24, 0.24):
            base.cylinder("HubPlate", (px, 0.25 + sy, 1.10), 0.18, 0.025, p["cream"], vertices=18)
            base.torus("HubPlateRim", (px, 0.25 + sy, 1.11), 0.18, 0.014, p["gold"], major_segments=18, minor_segments=5)
    for px in (-1.4, 1.35):
        base.cylinder("HubPanBase", (px, 0.25, 1.25), 0.21, 0.24, mat("BG_Pan", (0.74, 0.49, 0.22), 0.75), vertices=18)
        base.cone("HubPanTop", (px, 0.25, 1.46), 0.21, 0.07, 0.20, mat("BG_PanTop", (0.46, 0.25, 0.10), 0.8), vertices=18)
    for px, col in ((-0.55, (0.04, 0.15, 0.07)), (0.55, (0.03, 0.10, 0.06))):
        bottle = mat("BG_Bottle", col, 0.22)
        base.cylinder("HubBottle", (px, 0.25, 1.22), 0.065, 0.40, bottle, vertices=14)
        base.cylinder("HubBottleNeck", (px, 0.25, 1.47), 0.03, 0.14, bottle, vertices=10)
        base.cylinder("HubBottleFoil", (px, 0.25, 1.57), 0.04, 0.07, p["gold"], vertices=10)
    warm_stage_lights()
    base.bg_camera((0, -8.0, 3.4), (0, 2.5, 3.25), 34)
    base.render_to(os.path.join(BG_DIR, "hub.webp"), 1600, 1000, False, 32)


def bg_table():
    """Runner backdrop: theatre aisle, red carpet, golden footlights, curtains."""
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = bg_palette()
    base.room_shell(w=15, d=12, h=6.6, wall_mat=p["black"], floor_mat=p["wood"])
    curtain_wall(p, 13.4, 6.0, 4.7, folds=23)
    for sx in (-1, 1):
        # gold wall lamps / columns receding into the room
        for k in range(3):
            z = 1.0 + k * 1.25
            base.box("Wainscot", (sx * 6.4, -1.0 + k * 0.9, 0.65), (0.22, 4.6, 1.3), p["wood"])
            base.box("Rail", (sx * 6.28, -1.0 + k * 0.9, 1.34), (0.1, 4.6, 0.1), p["gold"])
    # perspective red carpet / stage aisle
    base.box("AisleCarpet", (0, 0.5, 0.015), (5.0, 9.0, 0.03), p["crimson"])
    for sx in (-1, 1):
        base.box("AisleEdge", (sx * 2.55, 0.5, 0.03), (0.10, 9.0, 0.035), p["gold"])
    for i in range(6):
        y = -3.6 + i * 1.15
        for sx in (-1, 1):
            base.cylinder("AislePost", (sx * 3.15, y, 0.36), 0.055, 0.72, p["gold"], vertices=10)
            base.sphere("AisleLamp", (sx * 3.15, y, 0.80), (0.14, 0.10, 0.13), p["bulb"], segments=12, rings=6)
    # running table silhouettes left/right
    for sx in (-1, 1):
        base.box("LongTable", (sx * 4.8, 0.0, 0.84), (2.5, 6.4, 0.10), p["wood"], bevel=0.03)
        base.box("LongCloth", (sx * 4.8, 0.0, 0.92), (2.55, 6.5, 0.035), p["cream"], bevel=0.01)
        base.box("LongRunner", (sx * 4.8, 0.0, 0.945), (2.55, 0.38, 0.022), p["crimson"])
        for i in range(5):
            ty = -2.4 + i * 1.2
            base.cylinder("TPlate", (sx * 4.5, ty, 0.97), 0.17, 0.025, p["cream"], vertices=16)
            base.torus("TPlateRim", (sx * 4.5, ty, 0.985), 0.17, 0.012, p["gold"], major_segments=16, minor_segments=5)
    sign_board(p, "NON SALTARE SUI TAVOLI", "REGOLA #1  ·  CENA DELLA DITTA '26", 5.10, y=2.35, width=8.2, size=0.52, sub_size=0.14)
    footlights(p, 2.8, z=0.22, count=9, span=10.8)
    warm_stage_lights()
    base.bg_camera((0, -8.0, 3.2), (0, 3.1, 3.10), 34)
    base.render_to(os.path.join(BG_DIR, "table.webp"), 1600, 1000, False, 32)


def bg_throw():
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = bg_palette()
    base.room_shell(w=13, d=11, h=5.6, wall_mat=p["black"], floor_mat=p["wood"])
    curtain_wall(p, 12.6, 5.2, 4.9, folds=21)
    # counter
    base.box("Counter", (0, -1.6, 0.62), (10.4, 2.8, 1.24), p["wood"], bevel=0.06)
    base.box("CounterTop", (0, -1.6, 1.28), (10.6, 2.95, 0.10), p["crimson"], bevel=0.04)
    base.box("CounterTrim", (0, -2.96, 1.24), (10.6, 0.10, 0.14), p["gold"], bevel=0.03)
    # target shelves with ceramic plates, jars, baskets
    for shelf_i, sz in enumerate((2.15, 3.15)):
        base.box("TargetShelf", (0, 4.72, sz), (8.6, 0.22, 0.10), p["gold"], bevel=0.03)
        for i in range(5):
            sx = -3.2 + i * 1.6
            if shelf_i == 0:
                base.cylinder("TargetPlate", (sx, 4.58, sz + 0.26), 0.24, 0.035, p["cream"], rot=(math.radians(90), 0, 0), vertices=20)
                base.torus("TargetPlateRim", (sx, 4.55, sz + 0.26), 0.24, 0.025, p["gold"], rot=(math.radians(90), 0, 0), major_segments=20, minor_segments=5)
            else:
                base.cylinder("TargetJar", (sx, 4.58, sz + 0.28), 0.17, 0.44, p["crimson"], vertices=16)
                base.sphere("TargetJarLid", (sx, 4.58, sz + 0.52), (0.18, 0.16, 0.05), p["gold"], segments=14, rings=6)
    sign_board(p, "USA & GETTA", "PIATTI DI CARTA  ·  CENA DELLA DITTA '26", 4.20, y=2.35, width=6.6, size=0.60, sub_size=0.14)
    for i in range(8):
        fx = -4.9 + i * 1.4
        base.sphere("FootShell", (fx, 3.0, 0.87), (0.15, 0.11, 0.12), p["gold"], segments=12, rings=6)
        base.sphere("FootLamp", (fx, 2.9, 0.87), (0.09, 0.035, 0.08), p["bulb"], segments=10, rings=5)
    warm_stage_lights()
    base.bg_camera((0, -7.5, 3.05), (0, 3.0, 2.65), 35)
    base.render_to(os.path.join(BG_DIR, "throw.webp"), 1600, 1000, False, 32)


def bg_raffle():
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = bg_palette()
    base.room_shell(w=14, d=11, h=6.0, wall_mat=p["black"], floor_mat=p["wood"])
    curtain_wall(p, 12.8, 5.6, 4.7, folds=23)
    base.box("Stage", (0, 1.0, 0.32), (10.6, 5.6, 0.64), p["wood"], bevel=0.05)
    base.box("StageRim", (0, -1.8, 0.66), (10.6, 0.12, 0.10), p["gold"])
    # giant raffle drum silhouette on left, gift table on right
    base.cylinder("RaffleDrum", (-3.35, 1.8, 1.62), 0.62, 1.04, p["crimson"], vertices=28)
    base.cylinder("DrumBase", (-3.35, 1.8, 1.10), 0.66, 0.08, p["gold"], vertices=28)
    base.cylinder("DrumTop", (-3.35, 1.8, 2.16), 0.66, 0.08, p["gold"], vertices=28)
    base.torus("DrumRing", (-3.35, 1.8, 1.62), 0.62, 0.045, p["gold"], major_segments=28, minor_segments=6)
    base.box("PrizeTable", (3.35, 1.8, 1.34), (2.4, 1.15, 0.10), p["gold"], bevel=0.04)
    base.box("PrizeCloth", (3.35, 1.8, 1.41), (2.45, 1.2, 0.03), p["cream"], bevel=0.01)
    base.box("GiftBox", (3.0, 1.7, 1.68), (0.48, 0.42, 0.48), p["crimson"], bevel=0.04)
    base.box("GiftRibbon", (3.0, 1.47, 1.68), (0.08, 0.025, 0.5), p["gold"])
    base.cylinder("PrizeBottle", (3.85, 1.8, 1.70), 0.07, 0.42, mat("BG_Bottle", (0.04, 0.15, 0.07), 0.22), vertices=14)
    base.cylinder("PrizeFoil", (3.85, 1.8, 1.93), 0.04, 0.07, p["gold"], vertices=10)
    sign_board(p, "RIFFA", "BIGLIETTI  ·  CENA DELLA DITTA '26", 4.80, y=2.35, width=5.2, size=0.78, sub_size=0.15)
    for i in range(8):
        fx = -4.5 + i * 1.3
        base.sphere("FootShell", (fx, -1.62, 0.86), (0.15, 0.11, 0.12), p["gold"], segments=12, rings=6)
        base.sphere("FootLamp", (fx, -1.72, 0.86), (0.09, 0.035, 0.08), p["bulb"], segments=10, rings=5)
    warm_stage_lights()
    base.bg_camera((0, -7.8, 3.25), (0, 3.0, 3.05), 34)
    base.render_to(os.path.join(BG_DIR, "raffle.webp"), 1600, 1000, False, 32)


def bg_runway():
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = bg_palette()
    base.room_shell(w=14, d=12, h=6.2, wall_mat=p["black"], floor_mat=p["wood"])
    curtain_wall(p, 13.0, 5.7, 4.7, folds=23)
    # red carpet runway with gold trim and footlights
    base.box("Runway", (0, 0.8, 0.08), (3.7, 10.4, 0.16), p["crimson"], bevel=0.04)
    for sx in (-1, 1):
        base.box("RunwayEdge", (sx * 1.86, 0.8, 0.17), (0.10, 10.4, 0.06), p["gold"])
        for i in range(6):
            y = -3.5 + i * 1.45
            base.cylinder("RunwayPost", (sx * 2.35, y, 0.46), 0.05, 0.8, p["gold"], vertices=10)
            base.sphere("RunwayLamp", (sx * 2.35, y, 0.93), (0.14, 0.10, 0.13), p["bulb"], segments=12, rings=6)
    # judge table right side
    base.box("JudgeTable", (3.65, 1.4, 0.94), (2.4, 1.2, 0.10), p["wood"], bevel=0.04)
    base.box("JudgeCloth", (3.65, 1.4, 1.01), (2.46, 1.26, 0.035), p["cream"], bevel=0.01)
    base.box("JudgeRunner", (3.65, 1.4, 1.035), (2.46, 0.34, 0.02), p["crimson"])
    for px in (3.0, 3.65, 4.3):
        base.cylinder("JudgeGlass", (px, 1.55, 1.15), 0.045, 0.16, p["gold"], vertices=12)
        base.box("JudgeCard", (px, 1.22, 1.08), (0.28, 0.02, 0.20), p["gold"], rot=(math.radians(-20), 0, 0))
    sign_board(p, "MIGLIOR OUTFIT", "LA GIURIA HA L'ULTIMA PAROLA", 4.85, y=2.35, width=6.2, size=0.55, sub_size=0.14)
    warm_stage_lights()
    base.bg_camera((0, -7.8, 3.25), (0, 2.8, 3.00), 34)
    base.render_to(os.path.join(BG_DIR, "runway.webp"), 1600, 1000, False, 32)


def bg_dj():
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = bg_palette()
    purple = mat("BG_Purple", (0.10, 0.02, 0.13), 0.75)
    purple_deep = mat("BG_PurpleDeep", (0.045, 0.012, 0.075), 0.85)
    base.room_shell(w=14, d=12, h=6.2, wall_mat=purple_deep, floor_mat=purple_deep)
    # red curtain sides and back
    for sx in (-1, 1):
        base.box("DjCurtain", (sx * 5.15, 4.55, 3.15), (2.6, 0.45, 6.2), p["red"], bevel=0.08)
        for k in range(4):
            base.cylinder("DjFold", (sx * (4.2 + k * 0.48), 4.33, 3.1), 0.20, 5.9, p["red_dark"], vertices=14)
    base.box("DjBack", (0, 4.9, 3.1), (8.4, 0.25, 6.2), p["black"])
    # dance floor checker tiles, gold + crimson + dark
    for i in range(-4, 5):
        for j in range(0, 6):
            col = p["crimson"] if (i + j) % 2 else purple
            base.box("DjTile", (i * 1.05, -2.0 + j * 1.03, 0.02), (0.96, 0.95, 0.04), col, bevel=0.01)
    # booth and speakers
    base.box("DjBooth", (0, 2.7, 1.02), (4.8, 1.15, 2.0), p["black"], bevel=0.05)
    base.box("DjBoothTop", (0, 2.7, 2.06), (5.0, 1.3, 0.12), p["gold"], bevel=0.04)
    base.box("DjBoothFront", (0, 2.1, 1.05), (4.5, 0.06, 1.3), p["crimson"], bevel=0.03)
    for x in (-1.05, 1.05):
        base.cylinder("Turntable", (x, 2.55, 2.16), 0.42, 0.06, p["black"], vertices=28)
        base.cylinder("Vinyl", (x, 2.55, 2.21), 0.34, 0.025, mat("BG_Vinyl", (0.02, 0.02, 0.025), 0.25), vertices=28)
        base.torus("VinylRing", (x, 2.55, 2.23), 0.22, 0.014, p["yellow"], major_segments=28, minor_segments=5)
    for x in (-4.0, 4.0):
        base.box("DjSpeaker", (x, 2.7, 1.15), (1.15, 0.85, 2.3), p["black"], bevel=0.05)
        for z in (0.62, 1.48):
            base.cylinder("SpeakerCone", (x, 2.25, z), 0.30, 0.07, p["gold"], rot=(math.radians(90), 0, 0), vertices=24)
            base.cylinder("SpeakerCore", (x, 2.20, z), 0.13, 0.05, p["crimson"], rot=(math.radians(90), 0, 0), vertices=18)
    # marquee DJ sign in front of the valance
    base.box("DjSignFrame", (0, 2.15, 4.92), (5.2, 0.18, 1.25), p["gold"], bevel=0.06)
    base.box("DjSignBoard", (0, 2.05, 4.92), (4.85, 0.12, 0.98), p["black"], bevel=0.04)
    base.text_obj("DjSignText", "DJ SET", (0, 1.95, 5.01), 0.66, p["yellow"], font_path=FONT_BLACK, extrude=0.015)
    base.text_obj("DjSignSub", "DOPO CENA  ·  CENA DELLA DITTA '26", (0, 1.95, 4.59), 0.15, p["cream"], font_path=FONT_SERIF, extrude=0.008)
    # disco ball + string lights
    base.sphere("DjDisco", (0, 2.5, 5.15), (0.40, 0.40, 0.40),
                mat("BG_Mirror", (0.78, 0.80, 0.82), 0.12, 1.0), segments=28, rings=14)
    base.cylinder("DjDiscoCord", (0, 2.5, 5.72), 0.02, 0.75, p["black"], vertices=8)
    pts = [(-5.8, 4.2, 5.0), (-2.8, 3.8, 5.25), (0, 4.0, 5.0), (2.8, 3.8, 5.25), (5.8, 4.2, 5.0)]
    base.string_lights(pts, p["bulb"])
    base.add_light("DjKey", (-3.2, -1.5, 4.7), 420, (0.44, 0.36, 1.0), 4.0, (0, 2.2, 1.8))
    base.add_light("DjWarm", (3.0, 1.0, 4.2), 320, (1.0, 0.22, 0.16), 3.5, (0, 3.0, 2.0))
    base.add_light("DjFront", (0, -4.2, 3.0), 200, (1.0, 0.62, 0.28), 4.0, (0, 2.4, 1.8))
    base.bg_camera((0, -8.0, 3.3), (0, 3.1, 3.05), 35)
    base.render_to(os.path.join(BG_DIR, "dj.webp"), 1600, 1000, False, 32)


def render_icon():
    """Red-curtain PWA icon with condensed yellow CDD '26 block letters."""
    base.clear_objects()
    base.setup_render(512, 512, False, 40)
    p = bg_palette()
    base.box("IconBack", (0, 2.2, 0.5), (12, 0.2, 12), p["red_dark"])
    # theatre curtain folds filling the icon
    for i in range(9):
        x = -2.3 + i * 0.58
        col = p["red"] if i % 2 == 0 else p["red_dark"]
        base.cylinder("IconFold", (x, 1.9, 0.5), 0.32, 5.4, col, vertices=16)
    base.box("IconValance", (0, 1.72, 2.12), (5.6, 0.45, 0.82), p["red"], bevel=0.12)
    base.box("IconTrim", (0, 1.48, 1.68), (5.6, 0.09, 0.12), p["gold"])
    # Icon uses the flat poster palette: Standard transform keeps the yellow sulphur-bright.
    try:
        bpy.context.scene.view_settings.view_transform = "Standard"
        bpy.context.scene.view_settings.look = "Medium High Contrast"
    except Exception:
        pass
    base.box("IconStage", (0, 0.5, -1.25), (5.6, 2.5, 0.72), p["wood"], bevel=0.04)
    # black sign + yellow block lettering with offset white/black layers for sticker look
    base.box("IconSignFrame", (0, 0.92, 0.30), (4.95, 0.16, 2.95), p["gold"], bevel=0.10)
    base.box("IconSign", (0, 0.80, 0.30), (4.65, 0.22, 2.65), p["black"], bevel=0.10)
    white = mat("IconWhite", (0.90, 0.86, 0.78), 0.5)
    base.text_obj("IconTextWhite", "CDD", (0, 0.60, 0.80), 1.78, white, font_path=FONT_BLACK, extrude=0.01)
    base.text_obj("IconTextInk", "CDD", (0, 0.56, 0.80), 1.64, p["black"], font_path=FONT_BLACK, extrude=0.02)
    base.text_obj("IconTextFill", "CDD", (0, 0.52, 0.80), 1.58, p["yellow"], font_path=FONT_BLACK, extrude=0.025)
    base.text_obj("IconTextYear", "'26", (0, 0.48, -0.34), 0.92, p["yellow"], font_path=FONT_BLACK, extrude=0.02)
    base.text_obj("IconTextSub", "FIDENZA", (0, 0.46, -0.86), 0.21, p["cream"], font_path=FONT_SERIF, extrude=0.01)
    bpy.ops.object.camera_add(location=(0, -8.5, 0.5))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 5.35
    base.look_at(cam, (0, 0, 0.32))
    bpy.context.scene.camera = cam
    base.add_light("IconKey", (-2.5, -4.0, 3.4), 160, (1.0, 0.72, 0.42), 3.0, (0, 0, 0.2))
    base.add_light("IconFill", (2.8, -2.0, 2.0), 90, (1.0, 0.45, 0.35), 3.0, (0, 0, 0.2))
    base.render_to(os.path.join(ICON_DIR, "icon-512.png"), 512, 512, False, 40)
    img = bpy.data.images.load(os.path.join(ICON_DIR, "icon-512.png"))
    img.scale(192, 192)
    img.filepath_raw = os.path.join(ICON_DIR, "icon-192.png")
    img.file_format = "PNG"
    img.save()
    # Maskable version keeps the sign inside the safe zone
    cam.data.ortho_scale = 6.3
    base.render_to(os.path.join(ICON_DIR, "icon-maskable.png"), 512, 512, False, 40)


TARGETS = {
    "stage": build_stage_glb,
    "hub": bg_hub,
    "table": bg_table,
    "throw": bg_throw,
    "raffle": bg_raffle,
    "runway": bg_runway,
    "dj": bg_dj,
    "icons": render_icon,
}


def run(args):
    selected = list(TARGETS.keys()) if "all" in args else [t for t in args if t in TARGETS]
    print("[cdd_stage] targets:", selected)
    for name in selected:
        print("[cdd_stage] building", name)
        TARGETS[name]()
    print("[cdd_stage] done")


if __name__ == "__main__":
    argv = sys.argv
    cli = argv[argv.index("--") + 1:] if "--" in argv else ["all"]
    run(cli)
