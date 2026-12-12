"""
build_monuments.py — Generates all photo-accurate Blender 5.3 PBR .glb models
for BORGO SAN DONNINO (Fidenza) into public/models/.

Run via:
  blender --background --python games/borgo-pwa/scripts/blender/build_monuments.py
"""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
from common import MeshBuilder, build_palette, export_glb, reset_scene

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "public", "models"))


# =============================================================================
# 1. DUOMO DI SAN DONNINO (Cattedrale di Fidenza)
#    Front (West facade) faces Blender -Y (= Three.js +Z).
#    Footprint: ~29.5m wide (X) x 51m deep (Y).
# =============================================================================
def build_duomo():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.22)

    nave_w = 12.6
    aisle_total_w = 24.4
    body_len = 41.0
    facade_y = -22.5
    body_cy = -2.0  # body spans y = -22.5 .. +18.5

    # --- Basilica body: lower side aisles & upper clerestory nave ---
    mb.box_base("brick_warm", aisle_total_w, body_len, 10.2, 0.0, body_cy, 0.0)
    mb.box_base("sandstone", aisle_total_w + 0.35, body_len + 0.3, 1.4, 0.0, body_cy, 0.0)
    # Sloped side aisle terracotta roofs (sloping DOWN outward to the eaves)
    for side in (-1, 1):
        ax = side * (nave_w * 0.5 + (aisle_total_w - nave_w) * 0.25)
        span = (aisle_total_w - nave_w) * 0.5 + 0.6
        mb.box(
            "roof_terracotta", span + 0.4, body_len + 0.8, 0.28,
            ax, body_cy, 10.9,
            ry=side * 0.26,
        )
    # Central raised clerestory nave + gable terracotta roof
    mb.box_base("brick_warm", nave_w, body_len + 0.6, 16.0, 0.0, body_cy, 0.0)
    mb.prism_gable("brick_warm", nave_w, body_len + 0.4, 3.6, 0.0, body_cy, 16.0)
    mb.gable_roof_shell("roof_terracotta", nave_w + 1.4, body_len + 1.2, 3.8, 0.26, 0.0, body_cy, 15.95)
    # Side buttresses & arched clerestory + aisle windows
    for i in range(7):
        wy = facade_y + 5.0 + i * 5.2
        for side in (-1, 1):
            mb.box_base("brick_warm", 0.7, 0.9, 9.8, side * (aisle_total_w * 0.5 + 0.25), wy, 0.0)
            mb.box("glass_dark", 0.18, 1.1, 2.2, side * (aisle_total_w * 0.5 + 0.04), wy + 2.4, 6.2)
            mb.box("sandstone", 0.24, 1.4, 0.22, side * (aisle_total_w * 0.5 + 0.08), wy + 2.4, 5.05)
            # Clerestory windows
            mb.box("glass_dark", 0.18, 1.0, 2.0, side * (nave_w * 0.5 + 0.05), wy + 2.4, 13.6)

    # --- East semicircular Romanesque apse with dwarf gallery (loggetta) ---
    apse_y = body_cy + body_len * 0.5
    apse_r = 6.2
    mb.cyl("brick_warm", apse_r, apse_r, 11.4, 18, 0.0, apse_y, 5.7)
    mb.cyl("sandstone", apse_r + 0.25, apse_r + 0.25, 1.5, 18, 0.0, apse_y, 0.75)
    # Dwarf gallery arcade around apse top
    mb.cyl("stone_dark", apse_r - 0.55, apse_r - 0.55, 2.3, 18, 0.0, apse_y, 12.5)
    for k in range(11):
        ang = -math.pi * 0.45 + (k / 10.0) * math.pi * 0.9
        px = math.sin(ang) * (apse_r - 0.1)
        py = apse_y + math.cos(ang) * (apse_r - 0.1)
        mb.cyl("stone_cream", 0.14, 0.14, 2.1, 8, px, py, 12.45)
    mb.cyl("sandstone", apse_r + 0.35, apse_r + 0.35, 0.5, 18, 0.0, apse_y, 13.85)
    mb.cyl("roof_terracotta", apse_r + 0.55, 0.15, 3.0, 18, 0.0, apse_y, 15.6)

    # --- WEST FACADE (Benedetto Antelami Romanesque masterpiece) ---
    # Bichrome two-tone: lower register carved pale sandstone (0..8.0m), upper unfinished brick gable (8.0..18.2m)
    fac_w = 21.8
    mb.box_base("sandstone", fac_w, 1.6, 8.0, 0.0, facade_y - 0.4, 0.0)
    mb.box_base("brick_warm", fac_w, 1.5, 7.2, 0.0, facade_y - 0.35, 8.0)
    mb.prism_gable("brick_warm", fac_w, 1.5, 4.4, 0.0, facade_y - 0.35, 15.2)
    mb.gable_roof_shell("roof_terracotta", fac_w + 1.0, 2.2, 4.5, 0.28, 0.0, facade_y - 0.35, 15.15)
    # Stone stringcourse & Antelami narrative relief frieze band across facade
    mb.box_base("stone_cream", fac_w + 0.5, 1.85, 0.48, 0.0, facade_y - 0.5, 7.8)
    mb.box_base("stone_cream", fac_w + 0.3, 1.75, 0.55, 0.0, facade_y - 0.48, 4.8)
    # Broad front stone steps
    mb.box_base("stone_grey", 19.6, 2.8, 0.32, 0.0, facade_y - 2.3, 0.0)
    mb.box_base("stone_cream", 18.6, 1.9, 0.28, 0.0, facade_y - 1.9, 0.32)

    # Recessed central circular brick oculus + gable slit + cross finial
    oc_y = facade_y - 1.12
    mb.cyl("sandstone", 2.05, 2.05, 0.36, 20, 0.0, oc_y, 12.2, rx=math.pi * 0.5)
    mb.cyl("glass_dark", 1.55, 1.55, 0.42, 20, 0.0, oc_y - 0.04, 12.2, rx=math.pi * 0.5)
    mb.box("brick_red", 0.45, 0.25, 1.6, 0.0, oc_y - 0.05, 16.5)
    mb.box_base("iron", 0.14, 0.14, 1.8, 0.0, facade_y - 0.4, 19.6)
    mb.box("iron", 1.1, 0.12, 0.14, 0.0, facade_y - 0.4, 20.85)

    # Central Antelami Portal with gabled prothyrum & RED VERONA MARBLE LEONI STILOFORI!
    py_front = facade_y - 1.25
    # Deep arched dark wood portal door
    mb.box_base("wood_dark", 3.1, 0.4, 4.4, 0.0, facade_y - 1.05, 0.6)
    mb.arch_ring("stone_cream", 1.55, 2.15, 0.65, 0.0, facade_y - 1.25, 4.6, pointed=False, segs=14)
    # Projecting prothyrum gable canopy
    mb.box_base("stone_cream", 4.6, 2.3, 0.55, 0.0, py_front - 1.05, 6.2)
    mb.prism_gable("sandstone", 4.7, 2.4, 1.9, 0.0, py_front - 1.05, 6.75)
    mb.gable_roof_shell("roof_terracotta", 5.1, 2.6, 2.0, 0.18, 0.0, py_front - 1.05, 6.72)
    mb.arch_ring("stone_cream", 1.65, 2.15, 2.2, 0.0, py_front - 1.05, 5.2, pointed=False, segs=12)
    # Two red-marble crouching stilofori lions supporting the prothyrum columns
    for side in (-1, 1):
        lx = side * 1.95
        ly = py_front - 1.85
        # Pedestal plinth
        mb.box_base("stone_grey", 0.95, 1.85, 0.55, lx, ly, 0.6)
        # Sculpted lion body, chest/mane, head, paws (Verona red marble)
        mb.box_base("verona_marble", 0.68, 1.45, 0.68, lx, ly, 1.15)
        mb.sphere("verona_marble", 0.42, lx, ly - 0.52, 1.68, sx=0.9, sy=0.95, sz=1.05, u=10, v=8)
        mb.box_base("verona_marble", 0.56, 0.45, 0.24, lx, ly - 0.78, 1.15)
        # Prothyrum marble column rising from lion's back!
        mb.column("stone_cream", "sandstone", 0.20, 4.25, lx, ly + 0.05, 1.85, segs=10)
        # Rear engaged columns
        mb.column("sandstone", "stone_cream", 0.20, 5.6, lx, facade_y - 1.25, 0.6, segs=10)

    # Two Antelami prophet statue niches (David & Ezekiel) flanking central portal
    for side in (-1, 1):
        nx = side * 4.15
        mb.box_base("stone_dark", 1.1, 0.35, 2.8, nx, facade_y - 1.15, 2.0)
        mb.arch_ring("stone_cream", 0.55, 0.78, 0.42, nx, facade_y - 1.25, 4.5, pointed=False, segs=10)
        # Sculpted standing prophet figure inside niche
        mb.cyl("stone_cream", 0.26, 0.22, 1.85, 8, nx, facade_y - 1.26, 3.05)
        mb.sphere("stone_cream", 0.22, nx, facade_y - 1.26, 4.15, u=8, v=6)

    # Two side portals (Vita & Morte) with smaller gabled prothyrums
    for side in (-1, 1):
        sx = side * 7.2
        mb.box_base("wood_dark", 2.0, 0.35, 3.4, sx, facade_y - 1.05, 0.6)
        mb.arch_ring("stone_cream", 1.0, 1.42, 0.52, sx, facade_y - 1.25, 3.7, pointed=False, segs=10)
        mb.box_base("stone_cream", 3.1, 1.65, 0.42, sx, py_front - 0.72, 5.1)
        mb.prism_gable("sandstone", 3.2, 1.75, 1.25, sx, py_front - 0.72, 5.52)
        mb.gable_roof_shell("roof_terracotta", 3.5, 1.9, 1.32, 0.15, sx, py_front - 0.72, 5.5)
        for cside in (-1, 1):
            mb.box_base("stone_grey", 0.55, 0.7, 0.75, sx + cside * 1.25, py_front - 1.25, 0.6)
            mb.column("stone_cream", "sandstone", 0.15, 3.75, sx + cside * 1.25, py_front - 1.25, 1.35, segs=8)

    # --- TWIN SYMMETRICAL FACADE TOWERS (Torre del Folletto & Torre del Trabucco) ---
    for side in (-1, 1):
        tx = side * 12.2
        ty = facade_y - 0.5
        tw = 4.6
        # Lower sandstone base matching facade + upper brick square shaft
        mb.box_base("sandstone", tw, tw, 8.2, tx, ty, 0.0)
        mb.box_base("brick_warm", tw - 0.12, tw - 0.12, 10.6, tx, ty, 8.2)
        mb.box_base("sandstone", tw + 0.35, tw + 0.35, 0.42, tx, ty, 8.0)
        mb.box_base("sandstone", tw + 0.30, tw + 0.30, 0.45, tx, ty, 18.6)
        # Narrow Romanesque tower windows & belfry arches
        for wz in (11.2, 15.8):
            mb.box("glass_dark", 0.85, 0.22, 1.9, tx, ty - tw * 0.5 - 0.02, wz)
            mb.box("glass_dark", 0.22, 0.85, 1.9, tx + side * (tw * 0.5 + 0.02), ty, wz)
            mb.arch_ring("sandstone", 0.42, 0.62, 0.26, tx, ty - tw * 0.5 - 0.04, wz + 0.9, segs=8)
        # Octagonal brick drum (z = 19.05 .. 22.8) + small arched openings
        mb.cyl("brick_warm", 2.05, 1.98, 3.8, 8, tx, ty, 20.95, rz=math.pi / 8.0)
        mb.cyl("sandstone", 2.18, 2.18, 0.32, 8, tx, ty, 22.9, rz=math.pi / 8.0)
        for k in range(8):
            ang = k * (math.pi / 4.0)
            wx = tx + math.cos(ang) * 1.92
            wy = ty + math.sin(ang) * 1.92
            mb.box("glass_dark", 0.48, 0.18, 1.25, wx, wy, 21.1, rz=ang + math.pi * 0.5)
        # Conical terracotta spire + iron cross
        mb.cyl("roof_terracotta", 2.25, 0.08, 4.6, 8, tx, ty, 25.3, rz=math.pi / 8.0)
        mb.box_base("iron", 0.1, 0.1, 1.5, tx, ty, 27.5)
        mb.box("iron", 0.85, 0.1, 0.1, tx, ty, 28.5)

    mb.build_objects("Duomo")
    export_glb(os.path.join(OUT_DIR, "duomo.glb"))


# =============================================================================
# 2. PALAZZO COMUNALE DI FIDENZA (Piazza Garibaldi, 1 — 1875 Girolamo Magnani)
#    Front facade (5 Gothic arches, 4 bifore, balcony, clock, Ghibelline merlons)
#    faces Blender -Y (= Three.js +Z, rotated NNE onto Piazza Garibaldi).
#    Footprint: 31.4m wide (X) x 42.8m deep (Y), with open inner courtyard!
# =============================================================================
def build_palazzo_comunale():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.25)

    W = 31.4
    D = 42.8
    fy = -D * 0.5  # -21.4 (North Piazza Garibaldi facade)
    by = D * 0.5   # +21.4 (South Piazza Verdi rear)

    # --- Open Courtyard Hollow Massing (4 wings in warm red Emilian brick) ---
    # Front wing behind open portico: y = -17.4 .. -9.8 (depth 7.6m, upper floor overhangs portico to fy!)
    mb.box_base("brick_red", W, 7.6, 14.0, 0.0, fy + 7.8, 0.0)
    # Upper front facade wall above portico (z = 6.2 .. 14.0, y = fy .. fy+4.2)
    mb.box_base("brick_red", W, 4.2, 7.8, 0.0, fy + 2.1, 6.2)
    # White-plastered portico vaulted ceiling underside & inner portico floor
    mb.box_base("plaster_white", W - 1.2, 3.8, 0.3, 0.0, fy + 2.1, 5.95)
    mb.box_base("stone_grey", W, 4.4, 0.16, 0.0, fy + 2.0, 0.0)
    # Side wings (left & right around inner courtyard)
    wing_w = 8.4
    side_len = D - 17.5
    for side in (-1, 1):
        sx = side * (W * 0.5 - wing_w * 0.5)
        mb.box_base("brick_red", wing_w, side_len, 13.4, sx, 2.2, 0.0)
        mb.hip_roof("roof_terracotta", wing_w + 0.6, side_len + 0.8, 2.6, 0.65, sx, 2.2, 13.4)
        # Side facade windows
        for i in range(6):
            wy = fy + 10.5 + i * 5.2
            for wz in (3.0, 8.8):
                mb.box("glass_dark", 0.2, 1.35, 2.1, side * (W * 0.5 + 0.04), wy, wz)
                mb.box("stone_cream", 0.26, 1.6, 0.2, side * (W * 0.5 + 0.07), wy, wz - 1.12)
    # Rear wing (south side toward Piazza Verdi)
    mb.box_base("brick_red", W, 9.2, 13.4, 0.0, by - 4.6, 0.0)
    mb.hip_roof("roof_terracotta", W + 0.6, 9.8, 2.8, 0.65, 0.0, by - 4.6, 13.4)
    # Front pitched roof tucked behind Ghibelline merlons
    mb.hip_roof("roof_terracotta", W - 0.8, 10.6, 2.6, 0.7, 0.0, fy + 6.4, 13.95)
    # Inner courtyard stone paving
    mb.box_base("stone_grey", W - wing_w * 2 + 0.4, side_len + 1.0, 0.14, 0.0, 2.0, 0.0)

    # --- 5 WIDE POINTED GOTHIC PORTICO ARCHES (exact from photo!) ---
    bay_w = 5.6
    pier_w = 1.28
    # 6 massive brick piers with stone bases & capitals
    for i in range(6):
        px = -2.5 * bay_w + i * bay_w
        mb.box_base("stone_grey", pier_w + 0.26, 1.48, 0.85, px, fy + 0.65, 0.0)
        mb.box_base("brick_red", pier_w, 1.25, 2.85, px, fy + 0.65, 0.85)
        mb.box_base("stone_cream", pier_w + 0.28, 1.45, 0.34, px, fy + 0.65, 3.70)
    # Outer corner end walls flanking arcade
    for side in (-1, 1):
        mb.box_base("brick_red", 1.35, 1.35, 6.2, side * (W * 0.5 - 0.68), fy + 0.65, 0.0)
    # 5 pointed ogival archivolts + masonry spandrels filling to z=6.2
    for i in range(5):
        bx = -2.0 * bay_w + i * bay_w
        r_in = (bay_w - pier_w) * 0.5  # 2.16m
        mb.arch_ring("brick_warm", r_in, r_in + 0.42, 1.32, bx, fy + 0.65, 3.72, pointed=True, segs=12)
        mb.arch_spandrel("brick_red", bay_w, r_in, 2.55, 1.22, bx, fy + 0.65, 3.72, pointed=True, segs=10)
    # Recessed inner portico central ogival municipal doorway + side arches
    mb.box_base("wood_dark", 2.8, 0.35, 4.1, 0.0, fy + 4.05, 0.16)
    mb.arch_ring("stone_cream", 1.4, 1.75, 0.45, 0.0, fy + 3.95, 3.5, pointed=True, segs=10)
    for bx in (-bay_w, bay_w, -2 * bay_w, 2 * bay_w):
        mb.box_base("glass_dark", 2.0, 0.25, 3.2, bx, fy + 4.05, 0.7)
        mb.arch_ring("brick_warm", 1.0, 1.25, 0.35, bx, fy + 3.98, 3.3, pointed=False, segs=8)

    # --- Corbel-arch terracotta stringcourse above arcade ---
    mb.box_base("brick_warm", W + 0.5, 0.55, 0.45, 0.0, fy - 0.08, 6.25)
    for k in range(36):
        cx = -W * 0.48 + (k / 35.0) * (W * 0.96)
        mb.box_base("stone_cream", 0.22, 0.36, 0.32, cx, fy - 0.14, 5.98)

    # --- PIANO NOBILE: 4 Ornate Gothic Bifore + Central Balcony & Protiro Canopy ---
    for bx in (-2.0 * bay_w, -1.0 * bay_w, 1.0 * bay_w, 2.0 * bay_w):
        mb.bifora("brick_warm", "stone_cream", "glass_dark", 2.65, 3.95, bx, fy - 0.04, 7.55)
    # Central portafinestra + projecting stone balustrade balcony + twin-column Gothic canopy
    mb.box_base("glass_dark", 1.85, 0.25, 3.6, 0.0, fy + 0.05, 7.2)
    mb.arch_ring("stone_cream", 0.95, 1.25, 0.32, 0.0, fy - 0.08, 10.2, pointed=False, segs=10)
    # Stone balcony slab + corbels + balustrade
    mb.box_base("stone_cream", 3.4, 1.35, 0.28, 0.0, fy - 0.65, 6.85)
    for bx in (-1.2, 0.0, 1.2):
        mb.box_base("stone_grey", 0.32, 1.1, 0.55, bx, fy - 0.52, 6.32)
    mb.box_base("stone_cream", 3.3, 0.18, 0.18, 0.0, fy - 1.22, 7.95)
    for k in range(9):
        bx = -1.45 + (k / 8.0) * 2.9
        mb.cyl("stone_cream", 0.06, 0.06, 0.85, 6, bx, fy - 1.22, 7.52)
    # Twin marble columns & pointed Gothic canopy framing municipal crest above balcony
    for side in (-1, 1):
        mb.column("stone_cream", "stone_grey", 0.13, 3.3, side * 1.25, fy - 0.98, 7.95, segs=8)
    mb.prism_gable("brick_warm", 3.1, 1.1, 1.3, 0.0, fy - 0.65, 11.25)
    mb.box("stone_cream", 1.15, 0.22, 1.4, 0.0, fy - 0.18, 12.1)  # Civic coat-of-arms relief

    # --- Top Corbel Cornice + GHIBELLINE SWALLOWTAIL MERLONS ---
    mb.box_base("brick_warm", W + 0.55, 0.65, 0.5, 0.0, fy - 0.12, 13.65)
    mb.merlon_row("brick_red", W - 4.4, 17, 0.0, fy + 0.22, 14.15, height=1.22, depth=0.48, swallowtail=True)

    # --- RAISED CENTRAL CLOCK PEDIMENT + WHITE ROMAN-NUMERAL DIAL ---
    mb.box_base("brick_red", 6.2, 2.2, 4.2, 0.0, fy + 0.85, 13.9)
    mb.box_base("brick_warm", 6.5, 2.4, 0.35, 0.0, fy + 0.85, 17.95)
    mb.merlon_row("brick_red", 6.2, 5, 0.0, fy - 0.05, 18.3, height=1.1, depth=0.45, swallowtail=True)
    # White circular clock dial facing Piazza Garibaldi (-Y)
    mb.cyl("stone_cream", 1.42, 1.42, 0.26, 20, 0.0, fy - 0.28, 16.05, rx=math.pi * 0.5)
    mb.cyl("clock_dial", 1.24, 1.24, 0.30, 20, 0.0, fy - 0.32, 16.05, rx=math.pi * 0.5)
    # Small decorative flagpole on clock crest
    mb.cyl("iron", 0.04, 0.03, 2.2, 6, 0.0, fy + 0.8, 19.6)

    # --- TWO SYMMETRICAL CORNER TURRETS (open belfry + hipped terracotta roof) ---
    for side in (-1, 1):
        tx = side * (W * 0.5 - 1.65)
        ty = fy + 1.5
        mb.box_base("brick_red", 3.3, 3.3, 2.0, tx, ty, 13.9)
        for cx in (-1.2, 1.2):
            for cy in (-1.2, 1.2):
                mb.box_base("brick_red", 0.82, 0.82, 2.5, tx + cx, ty + cy, 15.9)
        mb.box_base("brick_warm", 3.55, 3.55, 0.38, tx, ty, 18.3)
        mb.hip_roof("roof_terracotta", 3.9, 3.9, 1.4, 0.15, tx, ty, 18.65)

    mb.build_objects("PalazzoComunale")
    export_glb(os.path.join(OUT_DIR, "palazzo_comunale.glb"))


# =============================================================================
# 3. TEATRO GIROLAMO MAGNANI (Piazza Giuseppe Verdi, 1 — Nicola Bettoli)
#    Neoclassical front facade faces Blender -Y (= Three.js +Z, rotated SE onto Piazza Verdi).
#    Footprint: 19.2m wide (X) x 51.0m deep (Y).
# =============================================================================
def build_teatro_magnani():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.25)

    W = 19.2
    D = 51.0
    fy = -D * 0.5  # -25.5 (Piazza Verdi facade)

    # --- Main body & raised stage fly-tower ---
    # Ground floor rusticated stone (bugnato) around full perimeter
    mb.box_base("stone_grey", W, D - 3.2, 6.4, 0.0, 1.6, 0.0)
    # Upper warm salmon-apricot neoclassical stucco
    mb.box_base("teatro_salmon", W, D, 7.6, 0.0, 0.0, 6.4)
    # Corner pilasters + projecting stone stringcourse + upper cornice
    mb.box_base("stone_cream", W + 0.55, D + 0.5, 0.45, 0.0, 0.0, 6.35)
    mb.box_base("stone_cream", W + 0.65, D + 0.55, 0.52, 0.0, 0.0, 13.75)
    # Pitched terracotta auditorium roof + taller stage fly-tower at rear (+Y)
    mb.prism_gable("teatro_salmon", W, D, 3.5, 0.0, 0.0, 14.2)
    mb.gable_roof_shell("roof_terracotta", W + 1.0, D + 0.8, 3.65, 0.25, 0.0, 0.0, 14.15)
    mb.box_base("teatro_salmon", W - 1.2, 13.5, 4.4, 0.0, D * 0.5 - 8.5, 14.0)
    mb.hip_roof("roof_terracotta", W - 0.6, 14.1, 2.2, 0.45, 0.0, D * 0.5 - 8.5, 18.4)

    # Side neoclassical wall pilasters & tall windows
    for i in range(9):
        wy = fy + 6.0 + i * 4.8
        for side in (-1, 1):
            mb.box_base("stone_cream", 0.24, 0.65, 7.3, side * (W * 0.5 + 0.06), wy, 6.6)
            if i < 8:
                mb.box("glass_dark", 0.16, 1.3, 2.5, side * (W * 0.5 + 0.03), wy + 2.4, 10.1)
                mb.box("stone_cream", 0.22, 1.55, 0.2, side * (W * 0.5 + 0.06), wy + 2.4, 8.8)

    # --- NEOCLASSICAL FRONT FACADE ON PIAZZA VERDI (exact from photo!) ---
    # 5 ground-floor rusticated stone arches (3 central open portico, 2 outer blind/poster arches)
    bay_w = 3.45
    pier_w = 0.92
    # Open portico floor & plaster soffit behind central 3 arches
    mb.box_base("stone_cream", bay_w * 3.1, 3.6, 0.18, 0.0, fy + 1.7, 0.0)
    mb.box_base("plaster_white", bay_w * 3.1, 3.4, 0.25, 0.0, fy + 1.7, 6.1)
    # 6 rusticated stone piers across facade
    for i in range(6):
        px = -2.5 * bay_w + i * bay_w
        mb.box_base("stone_grey", pier_w, 1.15, 4.0, px, fy + 0.55, 0.0)
        mb.box_base("stone_cream", pier_w + 0.16, 1.32, 0.26, px, fy + 0.55, 3.92)
    for side in (-1, 1):
        mb.box_base("stone_grey", 1.0, 1.12, 6.4, side * (W * 0.5 - 0.50), fy + 0.55, 0.0)
    # 5 round arches & rusticated spandrels
    for i in range(5):
        bx = -2.0 * bay_w + i * bay_w
        r_in = (bay_w - pier_w) * 0.5
        mb.arch_ring("stone_cream", r_in, r_in + 0.34, 1.25, bx, fy + 0.55, 3.95, pointed=False, segs=12)
        mb.arch_spandrel("stone_grey", bay_w, r_in, 2.45, 1.12, bx, fy + 0.55, 3.95, pointed=False, segs=10)
        if i in (0, 4):
            # Outer arches have arched glass window + framed red theatre poster board
            mb.box_base("glass_dark", r_in * 1.9, 0.25, 4.9, bx, fy + 0.9, 0.5)
            mb.box_base("velvet_red", 1.15, 0.14, 1.75, bx, fy + 0.72, 1.65)
            mb.box_base("gold", 1.28, 0.1, 1.88, bx, fy + 0.76, 1.58)
        else:
            # Central 3 open portico bays lead to warm wood-and-glass foyer doors
            mb.box_base("wood_dark", 1.9, 0.25, 3.8, bx, fy + 3.25, 0.18)
            mb.box_base("glass_warm", 1.4, 0.28, 2.2, bx, fy + 3.22, 1.45)

    # Upper floor: 5 tall neoclassical windows + 3 central stone balustrades + semicircular lunettes with musician medallions!
    for i in range(5):
        bx = -2.0 * bay_w + i * bay_w
        # Tall window with cream frame & lintel
        mb.box_base("stone_cream", 1.85, 0.24, 3.7, bx, fy - 0.06, 7.45)
        mb.box_base("glass_dark", 1.42, 0.28, 3.25, bx, fy - 0.1, 7.65)
        mb.box_base("stone_cream", 2.15, 0.36, 0.26, bx, fy - 0.14, 11.15)
        # Central 3 windows have stone balustrades
        if i in (1, 2, 3):
            mb.box_base("stone_cream", 1.9, 0.26, 0.14, bx, fy - 0.2, 8.35)
            for k in range(5):
                mb.cyl("stone_cream", 0.045, 0.045, 0.78, 6, bx - 0.65 + k * 0.325, fy - 0.2, 7.9)
        # Semicircular lunette with sculpted circular composer medallion inside
        mb.arch_ring("stone_cream", 0.78, 1.02, 0.26, bx, fy - 0.08, 11.45, pointed=False, segs=10)
        mb.cyl("stone_cream", 0.42, 0.42, 0.22, 12, bx, fy - 0.12, 11.95, rx=math.pi * 0.5)
        mb.sphere("plaster_white", 0.26, bx, fy - 0.22, 11.95, sx=0.85, sy=0.45, sz=1.0, u=8, v=6)
    # Municipal coat of arms above center window
    mb.box("stone_cream", 1.35, 0.28, 1.55, 0.0, fy - 0.18, 12.8)
    mb.box("gold", 0.82, 0.32, 0.95, 0.0, fy - 0.2, 12.8)

    # Grand classical triangular pediment with sculpted lyre + sun-rays bas-relief
    mb.box_base("stone_cream", W + 0.9, 0.9, 0.46, 0.0, fy - 0.22, 13.85)
    mb.gable_roof_shell("stone_cream", W + 1.1, 1.0, 3.65, 0.38, 0.0, fy - 0.28, 14.15)
    # Tympanum relief (lyre & radiating sun beams in cream stone)
    mb.cyl("plaster_white", 0.65, 0.65, 0.28, 12, 0.0, fy - 0.15, 15.65, rx=math.pi * 0.5)
    for k in range(7):
        ang = -1.1 + (k / 6.0) * 2.2
        mb.box("plaster_white", 0.14, 0.22, 1.8, math.sin(ang) * 1.15, fy - 0.14, 15.4 + math.cos(ang) * 0.75, ry=ang)
    # Twin classical ornamental urns/planters flanking entrance on Piazza Verdi
    for side in (-1, 1):
        mb.box_base("stone_dark", 0.9, 0.9, 0.85, side * 5.2, fy - 1.2, 0.0)

    mb.build_objects("TeatroMagnani")
    export_glb(os.path.join(OUT_DIR, "teatro_magnani.glb"))


# =============================================================================
# 4. PORTA DI SAN DONNINO / TORRE MEDIEVALE (1364 — Bernabò Visconti)
#    Outer face toward Piazza Grandi / Ponte Romano faces Blender -Y.
#    Walkable pointed Gothic vaulted archway runs completely through Y!
#    Footprint: 8.2m wide (X) x 6.6m deep (Y) x 17.5m tall.
# =============================================================================
def build_porta_sandonnino():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.28)

    W = 8.2
    D = 6.6
    arch_w = 3.9
    pier_w = (W - arch_w) * 0.5  # 2.15m

    # Two massive square brick piers flanking the walkable vaulted archway (0..3.05m springline)
    for side in (-1, 1):
        px = side * (arch_w * 0.5 + pier_w * 0.5)
        mb.box_base("stone_dark", pier_w + 0.12, D + 0.12, 0.85, px, 0.0, 0.0)
        mb.box_base("brick_tan", pier_w, D, 2.20, px, 0.0, 0.85)
    # Pointed Gothic vaulted archway (front, back, and inner spandrel from 3.05..6.15m)
    r_in = arch_w * 0.5
    mb.arch_ring("brick_warm", r_in, r_in + 0.42, D + 0.16, 0.0, 0.0, 3.05, pointed=True, segs=12)
    mb.arch_spandrel("brick_tan", W, r_in, 3.10, D, 0.0, 0.0, 3.05, pointed=True, segs=10)

    # Solid weathered tan-brick medieval tower shaft (z = 6.1 .. 13.0 m)
    mb.box_base("brick_tan", W, D, 6.9, 0.0, 0.0, 6.1)
    # Sparse medieval segmental-arch windows (exact from photo!)
    for wx in (-1.75, 1.75):
        mb.box("glass_dark", 0.95, 0.25, 1.45, wx, -D * 0.5 - 0.04, 10.6)
        mb.arch_ring("brick_warm", 0.48, 0.68, 0.28, wx, -D * 0.5 - 0.06, 11.1, segs=8)
    # Inner face window + side windows
    mb.box("glass_dark", 1.0, 0.25, 1.5, 1.4, D * 0.5 + 0.04, 10.2)
    for side in (-1, 1):
        mb.box("glass_dark", 0.25, 0.9, 1.4, side * (W * 0.5 + 0.04), 0.0, 10.4)
    # Brick sawtooth cornice (a denti di sega) on exterior & sides at z = 12.6m
    mb.box_base("brick_warm", W + 0.36, D + 0.36, 0.34, 0.0, 0.0, 12.65)
    for k in range(16):
        cx = -W * 0.46 + (k / 15.0) * (W * 0.92)
        mb.box("brick_tan", 0.26, 0.26, 0.26, cx, -D * 0.5 - 0.14, 12.55, rz=math.pi * 0.25)

    # Open crenellated gallery supporting the hipped roof (exact from photo: 3 sky embrasures per side!)
    # 4 corner brick piers + intermediate piers (Ghibelline front/sides, Guelph rear)
    for cx in (-W * 0.5 + 0.65, W * 0.5 - 0.65):
        for cy in (-D * 0.5 + 0.65, D * 0.5 - 0.65):
            mb.box_base("brick_tan", 1.25, 1.25, 2.35, cx, cy, 13.0)
    # Intermediate piers along front/back (forming 3 open sky embrasures) & sides (2 embrasures)
    for ix in (-1.35, 1.35):
        mb.box_base("brick_tan", 0.92, 0.72, 2.35, ix, -D * 0.5 + 0.45, 13.0)
        mb.box_base("brick_tan", 0.92, 0.72, 2.35, ix,  D * 0.5 - 0.45, 13.0)
    for side in (-1, 1):
        mb.box_base("brick_tan", 0.72, 0.95, 2.35, side * (W * 0.5 - 0.45), 0.0, 13.0)
    # Parapet wall apron beneath embrasures (inset slightly so zero coplanar z-fighting with corner piers)
    mb.box_base("brick_tan", W - 2.6, 0.52, 0.65, 0.0, -D * 0.5 + 0.36, 13.0)
    mb.box_base("brick_tan", W - 2.6, 0.52, 0.65, 0.0,  D * 0.5 - 0.36, 13.0)
    mb.box_base("brick_tan", 0.52, D - 2.6, 0.65, -W * 0.5 + 0.36, 0.0, 13.0)
    mb.box_base("brick_tan", 0.52, D - 2.6, 0.65,  W * 0.5 - 0.36, 0.0, 13.0)

    # Projecting 4-sloped hipped terracotta tile roof resting on the brick piers
    mb.box_base("wood_dark", W + 0.9, D + 0.9, 0.22, 0.0, 0.0, 15.3)
    mb.hip_roof("roof_terracotta", W + 1.3, D + 1.3, 2.45, 0.25, 0.0, 0.0, 15.5)

    # Dark wrought-iron pedestrian bridge railings inside archway (Ponte Romano walkway)
    for side in (-1, 1):
        rx = side * 1.72
        mb.box_base("iron", 0.06, D + 3.2, 0.06, rx, -0.8, 1.02)
        for k in range(9):
            mb.box_base("iron", 0.05, 0.05, 1.02, rx, -D * 0.5 - 1.8 + k * 1.1, 0.0)

    mb.build_objects("PortaSanDonnino")
    export_glb(os.path.join(OUT_DIR, "porta_sandonnino.glb"))


# =============================================================================
# 5. STAZIONE DI FIDENZA (Piazza della Repubblica — Giallo Parma 15-bay facade)
#    Front plaza facade faces Blender -Y (= Three.js +Z, rotated SSW onto Piazza della Repubblica).
#    Footprint: 70.0m wide (X) x 13.2m deep (Y) x 11.2m tall.
# =============================================================================
def build_stazione_fidenza():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.25)

    W = 70.0
    D = 13.2
    fy = -D * 0.5  # -6.6 (Piazza della Repubblica front)
    by = D * 0.5   # +6.6 (Track 1 platform rear)

    # 5-part symmetrical massing: End (9.5m) - Wing (17.5m) - Center (16.0m) - Wing (17.5m) - End (9.5m)
    sections = [
        (-30.25, 9.5, D + 0.6, 10.6),   # Left end pavilion (2 bays)
        (-16.75, 17.5, D, 10.2),        # Left wing (4 bays)
        (0.0,    16.0, D + 1.0, 11.0),  # Central pavilion (3 bays)
        (16.75,  17.5, D, 10.2),        # Right wing (4 bays)
        (30.25,  9.5, D + 0.6, 10.6),   # Right end pavilion (2 bays)
    ]
    for sx, sw, sd, sh in sections:
        # Grey stone plinth
        mb.box_base("stone_grey", sw + 0.16, sd + 0.16, 0.95, sx, 0.0, 0.0)
        # Bright Giallo Parma stucco body
        mb.box_base("giallo_parma", sw, sd, sh - 0.95, sx, 0.0, 0.95)
        # Crisp off-white horizontal stringcourse & bracketed eaves cornice
        mb.box_base("plaster_white", sw + 0.35, sd + 0.35, 0.36, sx, 0.0, 5.15)
        mb.box_base("plaster_white", sw + 0.65, sd + 0.65, 0.45, sx, 0.0, sh - 0.35)
        # Low-pitched terracotta hip roof
        mb.hip_roof("roof_terracotta", sw + 0.8, sd + 0.8, 1.9, 0.68, sx, 0.0, sh + 0.08)

    # Raised white-trimmed central attic parapet with round station clock!
    mb.box_base("giallo_parma", 12.0, 1.2, 2.0, 0.0, fy - 0.1, 11.0)
    mb.box_base("plaster_white", 12.4, 1.4, 0.32, 0.0, fy - 0.1, 12.95)
    mb.box_base("plaster_white", 7.8, 0.2, 1.05, 0.0, fy - 0.68, 11.35)  # Sign fascia
    mb.cyl("stone_cream", 0.92, 0.92, 0.25, 16, 0.0, fy - 0.72, 13.55, rx=math.pi * 0.5)
    mb.cyl("clock_dial", 0.78, 0.78, 0.30, 16, 0.0, fy - 0.76, 13.55, rx=math.pi * 0.5)

    # 15 symmetrical bays on BOTH front (plaza) and rear (track) elevations: 2 + 4 + 3 + 4 + 2
    bay_xs = [
        -32.4, -28.1,                       # Left pavilion (2)
        -22.8, -18.8, -14.7, -10.7,         # Left wing (4)
        -4.4, 0.0, 4.4,                     # Central pavilion (3)
        10.7, 14.7, 18.8, 22.8,             # Right wing (4)
        28.1, 32.4,                         # Right pavilion (2)
    ]
    for idx, bx in enumerate(bay_xs):
        is_center = idx in (6, 7, 8)
        is_end = idx in (0, 1, 13, 14)
        off_y = 0.5 if is_center else (0.3 if is_end else 0.0)
        for face_sign in (-1, 1):
            wy = face_sign * (D * 0.5 + off_y)
            # Ground-floor round-arched doorway/window + white surround
            mb.box_base("plaster_white", 2.45, 0.24, 3.6, bx, wy + face_sign * 0.04, 0.95)
            mb.box_base("glass_dark" if not is_center else "glass_warm", 1.85, 0.28, 3.3, bx, wy + face_sign * 0.08, 0.95)
            mb.arch_ring("plaster_white", 0.95, 1.24, 0.26, bx, wy + face_sign * 0.06, 3.9, segs=10)
            # Upper-floor rectangular window with white surround & mini cornice
            mb.box_base("plaster_white", 2.15, 0.22, 2.85, bx, wy + face_sign * 0.04, 6.2)
            mb.box_base("glass_dark", 1.55, 0.26, 2.35, bx, wy + face_sign * 0.08, 6.45)
            mb.box_base("plaster_white", 2.45, 0.34, 0.24, bx, wy + face_sign * 0.1, 9.05)

    # White vertical pilasters accenting section corners
    for px in (-34.8, -25.6, -8.0, -2.2, 2.2, 8.0, 25.6, 34.8):
        off_y = 0.52 if abs(px) <= 8.1 else 0.32
        for face_sign in (-1, 1):
            mb.box_base("plaster_white", 0.65, 0.28, 9.6, px, face_sign * (D * 0.5 + off_y), 0.95)

    # Sleek modern dark steel-and-glass entrance canopy over the 3 central plaza arches
    mb.box_base("iron", 14.2, 3.4, 0.18, 0.0, fy - 2.1, 4.45)
    mb.box_base("glass_blue", 13.6, 2.9, 0.08, 0.0, fy - 2.1, 4.58)
    for cx in (-6.6, -2.2, 2.2, 6.6):
        mb.cyl("iron", 0.11, 0.11, 4.45, 8, cx, fy - 3.4, 2.225)

    # Full-length trackside platform canopy along rear (+Y)
    mb.box_base("iron", 66.0, 4.6, 0.22, 0.0, by + 2.5, 4.35)
    mb.box_base("roof_slate", 66.4, 4.9, 0.16, 0.0, by + 2.5, 4.55)
    for k in range(11):
        cx = -30.0 + k * 6.0
        mb.cyl("iron", 0.12, 0.14, 4.35, 8, cx, by + 3.6, 2.175)

    mb.build_objects("StazioneFidenza")
    export_glb(os.path.join(OUT_DIR, "stazione_fidenza.glb"))


# =============================================================================
# 6. SANTUARIO DELLA GRAN MADRE DI DIO (Via Giosuè Carducci — 1722 Baroque)
#    Pale ivory two-tier Jesuit Baroque facade faces Blender -Y (NNE onto Via Carducci).
#    Buff-brick nave, large cylindrical brick TIBURIO dome with conical terracotta roof,
#    and Fidenza's tallest brick campanile with pierced octagonal belfry!
#    Footprint: 22.5m wide (X) x 49.0m long (Y).
# =============================================================================
def build_gran_madre():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.22)

    W = 21.8
    D = 47.0
    fy = -D * 0.5  # -23.5 (North Via Carducci Baroque facade)

    # --- Buff-brick Baroque nave & side chapels ---
    mb.box_base("brick_tan", W, D - 4.0, 15.2, 0.0, 2.0, 0.0)
    mb.box_base("stone_grey", W + 0.4, D - 3.6, 1.3, 0.0, 2.0, 0.0)
    mb.box_base("stone_cream", W + 0.55, D - 3.4, 0.45, 0.0, 2.0, 15.0)
    mb.prism_gable("brick_tan", W, D - 4.0, 3.6, 0.0, 2.0, 15.4)
    mb.gable_roof_shell("roof_terracotta", W + 1.0, D - 3.2, 3.75, 0.28, 0.0, 2.0, 15.35)
    # High west & east nave brick windows + horizontal brick band
    mb.box_base("stone_cream", W + 0.35, D - 3.6, 0.35, 0.0, 2.0, 8.6)
    for i in range(5):
        wy = fy + 7.5 + i * 7.2
        for side in (-1, 1):
            mb.box("glass_dark", 0.22, 2.2, 3.2, side * (W * 0.5 + 0.05), wy, 11.8)
            mb.box("stone_cream", 0.26, 2.5, 0.26, side * (W * 0.5 + 0.08), wy, 10.1)

    # --- TWO-TIER JESUIT BAROQUE NORTH FACADE (exact from photo!) ---
    # Wide stone entry staircase
    for s in range(4):
        mb.box_base("stone_grey", 17.5 - s * 0.5, 3.6 - s * 0.65, 0.22, 0.0, fy - 1.4 + s * 0.3, s * 0.22)
    # Lower tier pale ivory-cream stucco (z = 0.8 .. 11.4 m)
    mb.box_base("baroque_ivory", W + 0.4, 1.8, 10.6, 0.0, fy + 0.4, 0.8)
    # 6 paired Composite pilasters dividing 5 bays
    for px in (-9.6, -5.2, -2.5, 2.5, 5.2, 9.6):
        mb.box_base("stone_cream", 0.95, 0.55, 10.2, px, fy - 0.55, 0.9)
        mb.box_base("stone_cream", 1.22, 0.72, 0.55, px, fy - 0.6, 10.6)
    # Central portal with broken pediment & marble consecration plaque
    mb.box_base("wood_dark", 2.9, 0.35, 4.8, 0.0, fy - 0.45, 0.9)
    mb.box_base("stone_cream", 3.6, 0.55, 0.42, 0.0, fy - 0.65, 5.8)
    for side in (-1, 1):
        mb.box("stone_cream", 1.5, 0.52, 0.38, side * 1.1, fy - 0.68, 6.55, ry=-side * 0.42)
    mb.box_base("plaster_white", 2.4, 0.25, 1.65, 0.0, fy - 0.58, 7.6)
    # Two side portals + pedimented windows above
    for side in (-1, 1):
        sx = side * 3.85
        mb.box_base("wood_dark", 1.75, 0.3, 3.4, sx, fy - 0.45, 0.9)
        mb.box_base("glass_dark", 1.35, 0.25, 2.2, sx, fy - 0.5, 6.2)
        mb.box_base("stone_cream", 1.75, 0.36, 0.24, sx, fy - 0.56, 8.5)
        # Outer round-headed niches
        mb.box_base("stone_dark", 1.25, 0.28, 3.2, side * 7.4, fy - 0.48, 2.8)
        mb.arch_ring("stone_cream", 0.62, 0.82, 0.32, side * 7.4, fy - 0.55, 5.8, segs=10)

    # Deep projecting Baroque entablature cornice
    mb.box_base("stone_cream", W + 1.4, 2.5, 0.95, 0.0, fy + 0.15, 11.2)

    # Upper Baroque tier (3 central bays + curved broken pediment + sweeping volutes & urns!)
    mb.box_base("baroque_ivory", 11.8, 1.6, 7.2, 0.0, fy + 0.4, 12.15)
    for px in (-5.2, -2.5, 2.5, 5.2):
        mb.box_base("stone_cream", 0.85, 0.48, 6.9, px, fy - 0.48, 12.2)
    # Large central arched window
    mb.box_base("glass_dark", 2.6, 0.28, 4.2, 0.0, fy - 0.42, 13.6)
    mb.arch_ring("stone_cream", 1.32, 1.65, 0.36, 0.0, fy - 0.48, 17.2, segs=10)
    # Curved/triangular upper pediment + stone cross
    mb.box_base("stone_cream", 12.6, 2.1, 0.65, 0.0, fy + 0.25, 19.2)
    mb.prism_gable("baroque_ivory", 12.2, 1.6, 2.6, 0.0, fy + 0.4, 19.85)
    mb.gable_roof_shell("stone_cream", 12.8, 2.0, 2.7, 0.32, 0.0, fy + 0.25, 19.8)
    mb.box_base("iron", 0.14, 0.14, 2.2, 0.0, fy + 0.2, 22.5)
    mb.box("iron", 1.15, 0.12, 0.14, 0.0, fy + 0.2, 23.9)
    # Sweeping Baroque scroll volutes + corner stone urns (clean non-overlapping sloped buttress)
    for side in (-1, 1):
        mb.box("baroque_ivory", 5.8, 1.15, 2.2, side * 8.1, fy + 0.42, 14.8, ry=side * 0.78)
        mb.box("stone_cream", 6.1, 1.32, 0.38, side * 8.2, fy + 0.36, 15.85, ry=side * 0.78)
        mb.box_base("baroque_ivory", 4.6, 1.10, 3.2, side * 8.1, fy + 0.45, 12.15)
        mb.cyl("stone_cream", 0.42, 0.22, 1.3, 8, side * 10.1, fy + 0.2, 12.8)
        mb.sphere("stone_cream", 0.36, side * 10.1, fy + 0.2, 13.55, u=8, v=6)

    # --- GRAND CYLINDRICAL BRICK TIBURIO DOME + CONICAL ROOF + LANTERN (exact from photo!) ---
    dome_y = 10.5
    dome_r = 7.4
    mb.cyl("brick_tan", dome_r, dome_r, 8.6, 20, 0.0, dome_y, 19.2)
    mb.cyl("stone_cream", dome_r + 0.35, dome_r + 0.35, 0.55, 20, 0.0, dome_y, 23.55)
    # Clerestory arched windows all around the cylindrical drum
    for k in range(12):
        ang = (k / 12.0) * math.pi * 2.0
        wx = math.cos(ang) * (dome_r + 0.04)
        wy = dome_y + math.sin(ang) * (dome_r + 0.04)
        mb.box("glass_dark", 0.22, 1.45, 2.5, wx, wy, 20.4, rz=ang)
        mb.box("stone_cream", 0.28, 1.7, 0.24, wx, wy, 19.1, rz=ang)
    # Shallow conical terracotta roof + tall octagonal brick lantern cupola
    mb.cyl("roof_terracotta", dome_r + 0.65, 2.1, 3.2, 20, 0.0, dome_y, 25.4)
    mb.cyl("brick_tan", 1.95, 1.85, 3.6, 8, 0.0, dome_y, 28.6)
    for k in range(8):
        ang = (k / 8.0) * math.pi * 2.0
        mb.box("glass_dark", 0.16, 0.72, 1.8, math.cos(ang) * 1.9, dome_y + math.sin(ang) * 1.9, 28.7, rz=ang)
    mb.dome_hemi("roof_terracotta", 2.05, 0.0, dome_y, 30.4, u=12, v=6, sz=0.95)
    mb.box_base("iron", 0.12, 0.12, 2.0, 0.0, dome_y, 32.2)
    mb.box("iron", 1.0, 0.1, 0.12, 0.0, dome_y, 33.4)

    # --- FIDENZA'S TALLEST CAMPANILE (square brick shaft + pierced octagonal belfry!) ---
    tx, ty = 8.4, 21.0
    mb.box_base("brick_tan", 4.6, 4.6, 23.5, tx, ty, 0.0)
    for bz in (9.0, 16.5, 23.3):
        mb.box_base("stone_cream", 4.95, 4.95, 0.42, tx, ty, bz)
    # Pierced tall octagonal brick belfry (23.7 .. 33.5 m)
    mb.cyl("brick_tan", 2.15, 2.05, 9.6, 8, tx, ty, 28.5, rz=math.pi / 8.0)
    mb.cyl("stone_cream", 2.35, 2.35, 0.45, 8, tx, ty, 33.4, rz=math.pi / 8.0)
    for k in range(8):
        ang = (k / 8.0) * math.pi * 2.0
        mb.box("glass_dark", 0.22, 0.95, 4.8, tx + math.cos(ang) * 2.05, ty + math.sin(ang) * 2.05, 28.8, rz=ang)
    # Small octagonal cupola + finial cross
    mb.dome_hemi("roof_terracotta", 2.25, tx, ty, 33.6, u=10, v=6, sz=1.15)
    mb.box_base("iron", 0.1, 0.1, 2.0, tx, ty, 36.1)
    mb.box("iron", 0.95, 0.1, 0.1, tx, ty, 37.3)

    mb.build_objects("GranMadre")
    export_glb(os.path.join(OUT_DIR, "gran_madre.glb"))


# =============================================================================
# 7. CHIESA DI SAN PIETRO APOSTOLO (Piazza Don Vincenzo Gioberti — 1613)
#    Front Baroque facade faces Blender -Y (= Three.js +Z, rotated NE onto Piazza Gioberti).
#    Footprint: 15.0m wide (X) x 27.5m long (Y).
# =============================================================================
def build_san_pietro():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.24)

    W = 14.8
    D = 27.5
    fy = -D * 0.5

    mb.box_base("ochre_wall", W, D, 11.4, 0.0, 0.0, 0.0)
    mb.box_base("stone_grey", W + 0.3, D + 0.3, 1.1, 0.0, 0.0, 0.0)
    mb.prism_gable("ochre_wall", W, D, 3.2, 0.0, 0.0, 11.4)
    mb.gable_roof_shell("roof_terracotta", W + 0.9, D + 0.8, 3.35, 0.24, 0.0, 0.0, 11.35)

    # Baroque front facade with 4 pilasters, stone portal, arched window, pediment
    mb.box_base("stone_grey", 6.2, 1.8, 0.36, 0.0, fy - 0.9, 0.0)
    for px in (-6.6, -2.8, 2.8, 6.6):
        mb.box_base("stone_cream", 0.82, 0.42, 10.6, px, fy - 0.18, 0.7)
    mb.box_base("stone_cream", W + 0.7, 0.75, 0.52, 0.0, fy - 0.25, 11.2)
    mb.gable_roof_shell("stone_cream", W + 0.8, 0.85, 3.35, 0.32, 0.0, fy - 0.25, 11.55)
    mb.box_base("wood_dark", 2.3, 0.3, 4.0, 0.0, fy - 0.08, 0.36)
    mb.box_base("stone_cream", 2.9, 0.42, 0.35, 0.0, fy - 0.16, 4.4)
    mb.box_base("glass_dark", 2.0, 0.25, 3.0, 0.0, fy - 0.1, 6.5)
    mb.arch_ring("stone_cream", 1.0, 1.3, 0.32, 0.0, fy - 0.14, 9.0, segs=10)
    mb.box_base("iron", 0.12, 0.12, 1.6, 0.0, fy - 0.15, 14.9)
    mb.box("iron", 0.9, 0.1, 0.12, 0.0, fy - 0.15, 15.9)

    # Slender brick bell tower at SE corner
    tx, ty = 6.2, D * 0.5 - 2.4
    mb.box_base("brick_warm", 3.2, 3.2, 18.5, tx, ty, 0.0)
    mb.box_base("stone_cream", 3.5, 3.5, 0.36, tx, ty, 14.8)
    mb.box_base("stone_cream", 3.5, 3.5, 0.36, tx, ty, 18.3)
    for dx, dy in ((0, -1.62), (0, 1.62), (-1.62, 0), (1.62, 0)):
        mb.box("glass_dark", 1.1 if dx == 0 else 0.18, 1.1 if dy == 0 else 0.18, 2.2, tx + dx, ty + dy, 16.6)
    mb.hip_roof("roof_terracotta", 3.7, 3.7, 2.5, 0.05, tx, ty, 18.6)

    mb.build_objects("ChiesaSanPietro")
    export_glb(os.path.join(OUT_DIR, "san_pietro.glb"))


# =============================================================================
# 8. OBELISCO A GIUSEPPE GARIBALDI (1884 — Piazza Garibaldi)
#    Photo-accurate from step_4_shot_1.png: 3 stepped pale-grey stone steps,
#    molded square pedestal with bronze Garibaldi portrait medallion & laurel plaque,
#    tapering stone obelisk shaft & pyramidion (~12.6m tall).
# =============================================================================
def build_obelisco():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.45)

    # 3 stepped square stone plinths
    mb.box_base("stone_grey", 3.9, 3.9, 0.28, 0.0, 0.0, 0.0)
    mb.box_base("stone_cream", 3.2, 3.2, 0.28, 0.0, 0.0, 0.28)
    mb.box_base("stone_grey", 2.5, 2.5, 0.28, 0.0, 0.0, 0.56)

    # Square molded pedestal (z = 0.84 .. 3.05 m)
    mb.box_base("stone_cream", 1.85, 1.85, 0.35, 0.0, 0.0, 0.84)
    mb.box_base("stone_grey", 1.56, 1.56, 1.55, 0.0, 0.0, 1.19)
    mb.box_base("stone_cream", 1.92, 1.92, 0.32, 0.0, 0.0, 2.74)
    # Dark bronze Garibaldi medallion & inscription plaques on all 4 pedestal faces
    for ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
        nx, ny = math.sin(ang) * 0.81, -math.cos(ang) * 0.81
        mb.box("bronze", 0.92, 0.08, 0.65, nx, ny, 1.72, rz=ang)
        if ang == 0.0:
            # Garibaldi portrait bronze medallion relief on front face
            mb.cyl("bronze", 0.34, 0.34, 0.14, 16, 0.0, -0.83, 2.30, rx=math.pi * 0.5)
            mb.sphere("gold", 0.18, 0.0, -0.88, 2.30, sx=0.85, sy=0.4, sz=1.05, u=8, v=6)

    # Tapering square stone obelisk shaft (3.06 .. 11.4 m) + pyramidion (11.4 .. 12.6 m)
    mb.cyl("stone_cream", 0.78, 0.36, 8.35, 4, 0.0, 0.0, 3.06 + 4.175, rz=math.pi * 0.25)
    mb.cyl("stone_grey", 0.36, 0.02, 1.22, 4, 0.0, 0.0, 11.41 + 0.61, rz=math.pi * 0.25)

    mb.build_objects("ObeliscoGaribaldi")
    export_glb(os.path.join(OUT_DIR, "obelisco_garibaldi.glb"))


# =============================================================================
# 9. CAMPANILE DEL DUOMO (Bell Quest Tower at BELL_TOWER = (-235, 30))
#    Romanesque stone & brick tower with OPEN 4-arch belfry so the animated
#    bronze bell swings visibly at y=17.2m, topped by octagonal spire & cross!
# =============================================================================
def build_campanile():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.28)

    W = 4.4
    # Stepped stone base & Romanesque sandstone/brick shaft up to belfry floor (z = 0 .. 15.8m)
    mb.box_base("stone_dark", W + 0.8, W + 0.8, 0.65, 0.0, 0.0, 0.0)
    mb.box_base("sandstone", W, W, 6.2, 0.0, 0.0, 0.65)
    mb.box_base("brick_warm", W - 0.1, W - 0.1, 9.0, 0.0, 0.0, 6.85)
    # Corner pilasters & horizontal stringcourses
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box_base("sandstone", 0.58, 0.58, 15.2, sx * (W * 0.5 - 0.22), sy * (W * 0.5 - 0.22), 0.65)
    for bz in (6.7, 11.4, 15.7):
        mb.box_base("stone_cream", W + 0.36, W + 0.36, 0.34, 0.0, 0.0, bz)
    # Recessed wooden tower door & vertical arrow slits
    mb.box_base("wood_dark", 1.35, 0.25, 2.5, 0.0, -W * 0.5 - 0.04, 0.65)
    mb.arch_ring("stone_cream", 0.68, 0.92, 0.3, 0.0, -W * 0.5 - 0.06, 2.9, segs=8)
    for wz in (9.0, 13.4):
        for ang in (0, math.pi * 0.5, math.pi, math.pi * 1.5):
            mb.box("glass_dark", 0.55, 0.16, 1.35, math.sin(ang) * (W * 0.5), -math.cos(ang) * (W * 0.5), wz, rz=ang)

    # OPEN 4-ARCH BELFRY CELL (z = 16.0 .. 19.8m) — hollow inside for the swinging bell!
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box_base("sandstone", 0.85, 0.85, 3.8, sx * (W * 0.5 - 0.42), sy * (W * 0.5 - 0.42), 16.0)
    for ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
        nx, ny = math.sin(ang) * (W * 0.5 - 0.38), -math.cos(ang) * (W * 0.5 - 0.38)
        mb.arch_ring("stone_cream", 1.22, 1.52, 0.72, nx, ny, 18.2, segs=10, rz=ang)
    # Cornice, octagonal brick drum & conical terracotta spire
    mb.box_base("stone_cream", W + 0.5, W + 0.5, 0.45, 0.0, 0.0, 19.75)
    mb.cyl("brick_warm", 1.92, 1.85, 1.8, 8, 0.0, 0.0, 21.1, rz=math.pi / 8.0)
    mb.cyl("roof_terracotta", 2.15, 0.08, 3.9, 8, 0.0, 0.0, 23.95, rz=math.pi / 8.0)
    mb.box_base("iron", 0.1, 0.1, 1.6, 0.0, 0.0, 25.8)
    mb.box("iron", 0.85, 0.1, 0.1, 0.0, 0.0, 26.85)

    mb.build_objects("CampanileDuomo")
    export_glb(os.path.join(OUT_DIR, "campanile_duomo.glb"))


# =============================================================================
# 10. BAR & CAFFÈ DEHORS STOREFRONT (Modular Italian Café Front + Awning + Tables)
#     Faces Blender -Y (= Three.js +Z, oriented outward from building wall!).
# =============================================================================
def build_bar_dehors():
    reset_scene()
    pal = build_palette()
    mb = MeshBuilder(pal, uv_scale=0.5)

    # Carved dark wood café shopfront with warm lit glass door & flanking vitrines (against wall y=0)
    mb.box_base("wood_dark", 5.2, 0.22, 3.35, 0.0, 0.0, 0.0)
    mb.box_base("stone_cream", 5.4, 0.28, 0.26, 0.0, -0.02, 3.32)
    # Central warm glowing glass café double door
    mb.box_base("glass_warm", 1.55, 0.26, 2.35, 0.0, -0.02, 0.35)
    mb.box_base("wood_dark", 0.08, 0.30, 2.45, 0.0, -0.03, 0.35)
    mb.box_base("brass", 0.06, 0.08, 0.32, -0.14, -0.18, 1.15)
    mb.box_base("brass", 0.06, 0.08, 0.32,  0.14, -0.18, 1.15)
    # Two flanking café display windows
    for side in (-1, 1):
        mb.box_base("glass_warm", 1.25, 0.26, 1.65, side * 1.72, -0.02, 1.05)
        mb.box_base("stone_cream", 1.4, 0.32, 0.14, side * 1.72, -0.05, 0.94)
        # Terracotta olive/boxwood planter beside door
        mb.cyl("brick_red", 0.22, 0.28, 0.42, 10, side * 1.08, -0.45, 0.21)
        mb.sphere("shrub_green", 0.34, side * 1.08, -0.45, 0.65, sx=1.0, sy=1.0, sz=1.15, u=8, v=6)

    # Sloped striped Italian café awning projecting 1.85m out over sidewalk (sloping DOWN forward)
    mb.box("awning_red", 5.3, 1.95, 0.08, 0.0, -0.98, 2.92, rx=0.32)
    # Front scalloped valance & wrought-iron support arms
    mb.box_base("awning_red", 5.3, 0.06, 0.28, 0.0, -1.9, 2.34)
    for side in (-1, 1):
        mb.box("iron", 0.05, 1.85, 0.05, side * 2.52, -0.95, 2.58, rx=0.06)
        mb.box("iron", 0.06, 0.22, 0.22, side * 2.48, -0.12, 2.42)
    # Warm brass café wall lantern above door
    mb.box_base("iron", 0.06, 0.32, 0.06, 0.0, -0.22, 3.12)
    mb.sphere("glass_warm", 0.16, 0.0, -0.35, 2.98, u=8, v=6)

    # Two sidewalk marble-top bistro tables with ceramic espresso cups & iron chairs!
    for side in (-1, 1):
        tx = side * 1.95
        ty = -1.45
        mb.cyl("iron", 0.24, 0.08, 0.08, 10, tx, ty, 0.04)
        mb.cyl("iron", 0.04, 0.04, 0.72, 8, tx, ty, 0.4)
        mb.cyl("stone_cream", 0.42, 0.42, 0.05, 14, tx, ty, 0.76)
        # Espresso cup + saucer + brioche on table
        mb.cyl("ceramic_white", 0.07, 0.05, 0.02, 8, tx - 0.12, ty + 0.08, 0.79)
        mb.cyl("ceramic_white", 0.038, 0.045, 0.065, 8, tx - 0.12, ty + 0.08, 0.83)
        mb.sphere("pastry_gold", 0.065, tx + 0.12, ty - 0.06, 0.82, sx=1.35, sy=0.75, sz=0.65, u=8, v=6)
        # Two curved bistro chairs flanking each table
        for cs in (-1, 1):
            cx = tx + cs * 0.62
            mb.cyl("wood_warm", 0.20, 0.20, 0.04, 10, cx, ty, 0.46)
            for lx in (-0.13, 0.13):
                for ly in (-0.13, 0.13):
                    mb.cyl("iron", 0.018, 0.018, 0.45, 5, cx + lx, ty + ly, 0.225)
            mb.box_base("iron", 0.04, 0.32, 0.42, cx + cs * 0.18, ty, 0.46)

    mb.build_objects("BarDehors")
    export_glb(os.path.join(OUT_DIR, "bar_dehors.glb"))


# =============================================================================
# 11. HERO PROPS PACK (Named sub-groups for Interiors & City: EspressoMachine,
#     PastryCase, ChurchAltar, Chandelier, StreetLamp, VintageCar)
# =============================================================================
def build_hero_props():
    reset_scene()
    pal = build_palette()

    def make_group(name):
        empty = bpy.data.objects.new(name, None)
        bpy.context.collection.objects.link(empty)
        return empty

    # --- A. Vintage Italian Brass Espresso Machine ---
    g_esp = make_group("EspressoMachine")
    mb = MeshBuilder(pal, uv_scale=1.0)
    mb.box_base("chrome", 0.92, 0.56, 0.48, 0.0, 0.0, 0.0)
    mb.box_base("brass", 0.96, 0.58, 0.08, 0.0, 0.0, 0.46)
    mb.box_base("iron", 0.88, 0.24, 0.06, 0.0, -0.22, 0.0)
    # 2 group heads, portafilters, steam wands, cup warmer stack
    for gx in (-0.24, 0.24):
        mb.cyl("brass", 0.075, 0.085, 0.14, 10, gx, -0.26, 0.34)
        mb.cyl("iron", 0.02, 0.02, 0.18, 6, gx, -0.36, 0.28, rx=1.2)
        mb.cyl("ceramic_white", 0.045, 0.052, 0.07, 8, gx, -0.24, 0.10)
    # Brass dome finial & stacked white espresso cups on top
    mb.dome_hemi("brass", 0.18, 0.0, 0.06, 0.54, u=12, v=6, sz=0.85)
    mb.sphere("gold", 0.045, 0.0, 0.06, 0.72, u=8, v=6)
    for cx in (-0.32, -0.18, 0.22, 0.34):
        mb.cyl("ceramic_white", 0.04, 0.045, 0.07, 8, cx, 0.1, 0.575)
        mb.cyl("ceramic_white", 0.04, 0.045, 0.07, 8, cx, 0.1, 0.645)
    mb.build_objects("EspressoMachine", parent=g_esp)

    # --- B. Italian Pasticceria Glass Pastry Display Case ---
    g_pas = make_group("PastryCase")
    mb = MeshBuilder(pal, uv_scale=0.8)
    mb.box_base("wood_warm", 1.85, 0.82, 0.72, 0.0, 0.0, 0.0)
    mb.box_base("stone_cream", 1.92, 0.88, 0.08, 0.0, 0.0, 0.72)
    # Brass frame + glass top shelf
    for sx in (-0.88, 0.88):
        for sy in (-0.36, 0.36):
            mb.box_base("brass", 0.04, 0.04, 0.62, sx, sy, 0.80)
    mb.box_base("glass_blue", 1.76, 0.72, 0.04, 0.0, 0.0, 1.38)
    mb.box_base("glass_blue", 1.76, 0.66, 0.03, 0.0, 0.0, 1.10)
    # Rows of golden brioches, berry tarts, chocolate cakes!
    for i, px in enumerate((-0.62, -0.32, 0.0, 0.32, 0.62)):
        mb.sphere("pastry_gold", 0.09, px, -0.12, 0.86, sx=1.35, sy=0.8, sz=0.65, u=8, v=6)
        mb.cyl("pastry_pink" if i % 2 == 0 else "pastry_choc", 0.11, 0.11, 0.08, 10, px, 0.12, 0.84)
        mb.cyl("pastry_choc" if i % 2 == 0 else "pastry_gold", 0.12, 0.10, 0.10, 10, px, 0.0, 1.17)
    mb.build_objects("PastryCase", parent=g_pas)

    # --- C. Baroque/Romanesque High Church Altar + Golden Cross & Candlesticks ---
    g_alt = make_group("ChurchAltar")
    mb = MeshBuilder(pal, uv_scale=0.5)
    mb.box_base("stone_grey", 4.6, 2.2, 0.24, 0.0, 0.0, 0.0)
    mb.box_base("stone_cream", 3.6, 1.35, 1.12, 0.0, 0.0, 0.24)
    mb.box_base("plaster_white", 3.85, 1.52, 0.12, 0.0, 0.0, 1.36)
    mb.box_base("gold", 2.2, 0.12, 0.72, 0.0, -0.68, 0.42)
    # Tabernacle + golden cross + 6 brass candlesticks with glowing flames
    mb.box_base("gold", 0.72, 0.56, 0.85, 0.0, 0.25, 1.48)
    mb.dome_hemi("gold", 0.34, 0.0, 0.25, 2.33, u=10, v=6)
    mb.box_base("gold", 0.09, 0.09, 1.25, 0.0, 0.25, 2.65)
    mb.box("gold", 0.68, 0.08, 0.09, 0.0, 0.25, 3.55)
    for cx in (-1.45, -1.05, -0.65, 0.65, 1.05, 1.45):
        mb.cyl("brass", 0.08, 0.04, 0.48, 8, cx, 0.18, 1.72)
        mb.cyl("ceramic_white", 0.032, 0.032, 0.32, 8, cx, 0.18, 2.12)
        mb.sphere("glass_warm", 0.05, cx, 0.18, 2.32, sx=0.7, sy=0.7, sz=1.5, u=6, v=6)
    mb.build_objects("ChurchAltar", parent=g_alt)

    # --- D. Crystal & Gold Chandelier (Teatro Magnani & Caffè Nuovo) ---
    g_cha = make_group("Chandelier")
    mb = MeshBuilder(pal, uv_scale=1.0)
    mb.cyl("brass", 0.05, 0.05, 1.4, 8, 0.0, 0.0, 0.7)
    mb.cyl("gold", 0.95, 0.85, 0.14, 16, 0.0, 0.0, -0.05)
    mb.cyl("gold", 0.58, 0.52, 0.10, 14, 0.0, 0.0, -0.35)
    mb.sphere("glass_warm", 0.22, 0.0, 0.0, -0.58, u=10, v=8)
    for k in range(10):
        ang = (k / 10.0) * math.pi * 2.0
        mb.cyl("brass", 0.03, 0.03, 0.24, 6, math.cos(ang) * 0.92, math.sin(ang) * 0.92, 0.12)
        mb.sphere("glass_warm", 0.085, math.cos(ang) * 0.92, math.sin(ang) * 0.92, 0.28, u=6, v=6)
    mb.build_objects("Chandelier", parent=g_cha)

    # --- E. Carved Italian Stone Fountain (Piazza Garibaldi North) ---
    g_fnt = make_group("FountainBasin")
    mb = MeshBuilder(pal, uv_scale=0.5)
    mb.cyl("stone_grey", 2.45, 2.35, 0.55, 16, 0.0, 0.0, 0.275)
    mb.cyl("stone_cream", 2.58, 2.52, 0.14, 16, 0.0, 0.0, 0.60)
    mb.cyl("glass_blue", 2.18, 2.18, 0.06, 16, 0.0, 0.0, 0.52)
    mb.cyl("stone_cream", 0.45, 0.32, 1.45, 12, 0.0, 0.0, 1.25)
    mb.cyl("stone_cream", 0.72, 1.05, 0.28, 14, 0.0, 0.0, 2.02)
    mb.cyl("stone_cream", 0.24, 0.16, 0.72, 10, 0.0, 0.0, 2.48)
    mb.sphere("stone_cream", 0.22, 0.0, 0.0, 2.92, u=10, v=8)
    mb.build_objects("FountainBasin", parent=g_fnt)

    # --- F. Sculpted Vintage Italian City Car Body (Fiat-500-inspired silhouette) ---
    # Oriented facing Blender -Y (= Three.js +Z forward!)
    g_car = make_group("VintageCarBody")
    mb = MeshBuilder(pal, uv_scale=1.0)
    # Lower rounded chassis & fenders
    mb.box_base("car_paint", 1.66, 3.28, 0.52, 0.0, 0.0, 0.28)
    mb.sphere("car_paint", 0.78, 0.0, -1.25, 0.52, sx=1.02, sy=0.68, sz=0.38, u=12, v=8)
    mb.sphere("car_paint", 0.78, 0.0,  1.22, 0.54, sx=1.02, sy=0.72, sz=0.40, u=12, v=8)
    # Rounded cabin & roof dome
    mb.box_base("car_paint", 1.44, 1.62, 0.52, 0.0, 0.14, 0.76)
    mb.sphere("car_paint", 0.74, 0.0, 0.14, 1.24, sx=0.98, sy=1.18, sz=0.22, u=12, v=8)
    # Windshield, rear glass & side windows
    mb.box("glass_dark", 1.32, 0.10, 0.44, 0.0, -0.66, 1.02, rx=-0.32)
    mb.box("glass_dark", 1.30, 0.10, 0.42, 0.0,  0.94, 1.02, rx=0.34)
    for side in (-1, 1):
        mb.box("glass_dark", 0.08, 1.28, 0.38, side * 0.71, 0.14, 1.02)
        mb.sphere("chrome", 0.08, side * 0.80, -0.45, 0.88, u=8, v=6)  # Wing mirror
    # Chrome bumpers, front grill trim, round headlights & ruby taillights
    mb.box_base("chrome", 1.56, 0.16, 0.14, 0.0, -1.72, 0.32)
    mb.box_base("chrome", 1.56, 0.16, 0.14, 0.0,  1.70, 0.32)
    mb.box("chrome", 0.72, 0.06, 0.14, 0.0, -1.72, 0.56)
    for side in (-1, 1):
        mb.cyl("chrome", 0.16, 0.16, 0.12, 12, side * 0.56, -1.66, 0.62, rx=math.pi * 0.5)
        mb.cyl("glass_warm", 0.12, 0.12, 0.14, 12, side * 0.56, -1.69, 0.62, rx=math.pi * 0.5)
        mb.box("velvet_red", 0.18, 0.08, 0.24, side * 0.60, 1.66, 0.62)
    mb.build_objects("VintageCarBody", parent=g_car)

    export_glb(os.path.join(OUT_DIR, "hero_props.glb"))


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    builders = [
        build_duomo,
        build_palazzo_comunale,
        build_teatro_magnani,
        build_porta_sandonnino,
        build_stazione_fidenza,
        build_gran_madre,
        build_san_pietro,
        build_obelisco,
        build_campanile,
        build_bar_dehors,
        build_hero_props,
    ]
    for fn in builders:
        fn()
    print(f"All {len(builders)} Blender models generated in {OUT_DIR}")


if __name__ == "__main__":
    main()
