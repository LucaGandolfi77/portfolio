"""Builds the two ship classes of SCIA DI FUOCO: the Kaldra-class destroyer and the Venturo-class frigate.
Both are original, generic modern warship shapes.

Run from the repository root:
  blender -b --factory-startup -P games/scia-di-fuoco/blender/build_ships.py -- games/scia-di-fuoco/public/models

Node tree of every .glb (the game looks these names up):
  Hull_Main                 origin at the centre of flotation, waterline at height 0
    Turret_Main             pivot on the turret's rotation axis (yaw, horizontal training)
      Barrel_Main           pivot on the trunnion (elevation)
        Muzzle_Point        empty at the muzzle
    VLS_Launchers           vertical launch cells
      Missile_Spawn_01..NN  empties just above the cells
    Radar_Top               spins continuously around the vertical axis
    CIWS_Point              empty at the close-in weapon mount
    Helipad_Point           empty in the middle of the flight deck
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C  # noqa: E402

SPECS = {
    "destroyer_kaldra": dict(
        length=52.0, beam=7.4, deck=2.9, draft=1.9, sheer=1.5, stations=56,
        funnels=2, vls_rows=8, vls_cols=4, rail_step=1.15, mast=9.0, turret_scale=1.0),
    "frigate_venturo": dict(
        length=41.0, beam=6.0, deck=2.4, draft=1.6, sheer=1.2, stations=50,
        funnels=1, vls_rows=6, vls_cols=3, rail_step=1.0, mast=7.4, turret_scale=0.82),
}


def smooth(a, b, t):
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def half_beam(s, t):
    """Half width of the deck at t (0 = stern, 1 = bow)."""
    w = s["beam"] / 2
    if t < 0.25:
        return w * (0.80 + 0.20 * smooth(0, 0.25, t))
    if t < 0.58:
        return w
    k = (t - 0.58) / 0.42
    return w * max(0.015, 1 - k ** 1.75)


def deck_height(s, t):
    return s["deck"] + s["sheer"] * smooth(0.55, 1.0, t)


def hull(p, s):
    L, n = s["length"], s["stations"]
    rows = []
    for i in range(n + 1):
        t = i / n
        z = -L / 2 + L * t
        b = half_beam(s, t)
        y_top = deck_height(s, t)
        rake = smooth(0.82, 1.0, t)          # the stem leans forward towards the deck
        keel = -s["draft"] * (1 - 0.75 * smooth(0.86, 1.0, t)) * (0.55 + 0.45 * smooth(0.0, 0.18, t))
        profile = [
            (0.0, keel), (b * 0.45, keel * 0.93), (b * 0.74, keel * 0.68), (b * 0.88, keel * 0.36),
            (b * 0.93, -0.28), (b * 0.955, 0.32), (b * 0.975, y_top * 0.46), (b * 1.0, y_top * 0.74),
            (b * 1.025, y_top),
        ]
        rows.append([(x, y, z + rake * max(0.0, y) / y_top * 1.6 - rake * 1.2) for x, y in profile])
    bands = ["keel", "keel", "keel", "keel", "boot", "hull", "hull", "hull"]
    for i in range(n):
        a, b = rows[i], rows[i + 1]
        for k, swatch in enumerate(bands):
            # starboard side (-x) and port side (+x), wound outwards
            pa = [a[k], a[k + 1], b[k + 1], b[k]]
            p.emit(pa, [(0, 1, 2, 3)], swatch)
            ma = [(-v[0], v[1], v[2]) for v in (a[k], b[k], b[k + 1], a[k + 1])]
            p.emit(ma, [(0, 1, 2, 3)], swatch)
        # deck, split down the middle so the baked occlusion has vertices to work with
        la, lb = a[-1], b[-1]
        ca, cb = (0.0, la[1] + 0.06, la[2]), (0.0, lb[1] + 0.06, lb[2])
        p.emit([la, ca, cb, lb], [(0, 1, 2, 3)], "deck")
        p.emit([ca, (-la[0], la[1], la[2]), (-lb[0], lb[1], lb[2]), cb], [(0, 1, 2, 3)], "deck")
    # transom
    stern = rows[0]
    for k, swatch in enumerate(bands):
        x0, y0, z = stern[k]
        x1, y1, _ = stern[k + 1]
        p.emit([(x0, y0, z), (-x0, y0, z), (-x1, y1, z), (x1, y1, z)], [(0, 1, 2, 3)], swatch)
    # bulbous bow and sonar dome
    p.ball((0, -s["draft"] * 0.68, L / 2 - 4.4), (0.62, 0.62, 2.6), "keel", lat=8, lon=12)


def railings(p, s):
    """Guard rails along both deck edges, leaving the flight deck open."""
    L = s["length"]
    z = -L / 2 + L * 0.22
    prev = None
    while z < L / 2 - 1.2:
        t = (z + L / 2) / L
        x = half_beam(s, t) * 1.0
        y = deck_height(s, t)
        for side in (-1, 1):
            p.cyl((side * x, y, z), (side * x, y + 0.75, z), 0.035, "steel", sides=4, caps=False)
        if prev:
            px, py, pz = prev
            for side in (-1, 1):
                for h in (0.42, 0.74):
                    p.cyl((side * px, py + h, pz), (side * x, y + h, z), 0.022, "steel", sides=3, caps=False)
        prev = (x, y, z)
        z += s["rail_step"]


def deck_clutter(p, s):
    L, d = s["length"], s["deck"]
    # bollards and fairleads
    for t in (0.16, 0.3, 0.45, 0.66, 0.84, 0.92):
        z = -L / 2 + L * t
        x = half_beam(s, t) - 0.35
        y = deck_height(s, t)
        for side in (-1, 1):
            for dz in (-0.22, 0.22):
                p.cyl((side * x, y, z + dz), (side * x, y + 0.34, z + dz), 0.11, "gun", sides=8)
    # anchor, chain and capstans on the forecastle
    t = 0.9
    z = -L / 2 + L * t
    y = deck_height(s, t)
    for side in (-1, 1):
        p.cyl((side * 0.45, y, z), (side * 0.45, y + 0.4, z), 0.28, "gun", sides=12)
        for i in range(10):
            p.box((side * 0.45 * (1 - i * 0.05), y + 0.1, z + 0.35 + i * 0.22), (0.14, 0.08, 0.16), "funnel")
        p.box((side * (half_beam(s, 0.9) + 0.08), y - 0.9, z), (0.18, 0.9, 0.55), "funnel")
    # jackstaff at the bow
    p.cyl((0, deck_height(s, 0.99), L / 2 - 0.5), (0, deck_height(s, 0.99) + 1.8, L / 2 - 0.5), 0.04, "steel", sides=5)
    # life raft canisters along the sides
    for i in range(6):
        z = -L * 0.2 + i * 1.5
        for side in (-1, 1):
            x = side * (half_beam(s, (z + L / 2) / L) - 0.45)
            p.cyl((x, d + 0.42, z - 0.45), (x, d + 0.42, z + 0.45), 0.3, "white", sides=10)
            p.box((x, d + 0.1, z), (0.5, 0.2, 0.5), "gun")


def superstructure(p, s):
    L, d, beam = s["length"], s["deck"], s["beam"]
    # forward deckhouse and bridge
    z0, z1 = L * 0.02, L * 0.17
    p.frustum(d, d + 2.3, z0, z1, beam * 0.80, beam * 0.66, "super", front=1.1, back=0.25, top="deck")
    p.frustum(d + 2.3, d + 3.9, z0 + 0.6, z1 - 1.4, beam * 0.62, beam * 0.50, "super", front=0.75, back=0.2, top="deck")
    # bridge windows
    wy, wz = d + 3.25, z1 - 1.4 - 0.75 * (3.25 - 2.3) / 1.6 + 0.06
    count = 9
    wide = beam * 0.53
    for i in range(count):
        x = -wide / 2 + (i + 0.5) * wide / count
        p.box((x, wy, wz), (wide / count * 0.82, 0.55, 0.12), "glass")
    for side in (-1, 1):
        for i in range(4):
            p.box((side * (beam * 0.285), wy, wz - 0.65 - i * 0.7), (0.14, 0.5, 0.52), "glass")
        # bridge wings
        p.box((side * (beam * 0.40), d + 2.5, wz - 0.9), (1.2, 0.16, 1.3), "deck")
        p.box((side * (beam * 0.40 + 0.55), d + 2.9, wz - 0.9), (0.1, 0.7, 1.3), "super")
        # fixed phased array panels, octagons on the deckhouse faces
        p.cyl((side * beam * 0.355, d + 1.4, z0 + 1.7), (side * beam * 0.395, d + 1.4, z0 + 1.7), 0.95, "radome", sides=8)
        p.cyl((side * beam * 0.36, d + 1.4, z0 + 1.7), (side * beam * 0.405, d + 1.4, z0 + 1.7), 0.72, "super", sides=8)
        # doors and portholes
        for zz in (z0 + 0.9, z1 - 2.2):
            p.box((side * beam * 0.388, d + 0.85, zz), (0.12, 1.4, 0.7), "gun")
        for i in range(5):
            zz = z0 + 2.9 + i * 0.75
            p.cyl((side * beam * 0.37, d + 1.55, zz), (side * beam * 0.40, d + 1.55, zz), 0.14, "glass", sides=10)

    # main mast: tapered tower with lattice braces and yards
    mz = z0 + 0.9
    base_y, top_y = d + 3.9, d + 3.9 + s["mast"]
    p.frustum(base_y, base_y + s["mast"] * 0.45, mz - 1.2, mz + 1.2, 2.0, 1.05, "super", front=0.7, back=0.45)
    legs = [(-0.5, -0.45), (0.5, -0.45), (0.5, 0.45), (-0.5, 0.45)]
    y_a = base_y + s["mast"] * 0.45
    levels = 5
    for li in range(levels):
        k0, k1 = li / levels, (li + 1) / levels
        y0, y1 = y_a + (top_y - y_a) * k0, y_a + (top_y - y_a) * k1
        s0, s1 = 1 - 0.6 * k0, 1 - 0.6 * k1
        for j in range(4):
            a, b = legs[j], legs[(j + 1) % 4]
            p.cyl((a[0] * s0, y0, mz + a[1] * s0), (a[0] * s1, y1, mz + a[1] * s1), 0.07, "steel", sides=5, caps=False)
            p.cyl((a[0] * s0, y0, mz + a[1] * s0), (b[0] * s1, y1, mz + b[1] * s1), 0.04, "steel", sides=4, caps=False)
            p.cyl((a[0] * s1, y1, mz + a[1] * s1), (b[0] * s1, y1, mz + b[1] * s1), 0.045, "steel", sides=4, caps=False)
    for h, span in ((0.55, 4.4), (0.8, 3.0)):
        y = base_y + s["mast"] * h
        p.box((0, y, mz), (span, 0.12, 0.16), "steel")
        for side in (-1, 1):
            p.ball((side * span / 2, y + 0.28, mz), (0.22, 0.3, 0.22), "radome", lat=5, lon=8)
            p.cyl((side * span * 0.36, y, mz), (side * span * 0.36, y - 0.8, mz), 0.03, "steel", sides=4)
    p.box((0, top_y + 0.08, mz), (0.9, 0.16, 0.9), "gun")
    # flag
    p.box((0, base_y + s["mast"] * 0.7, mz - 0.95), (0.06, 0.7, 1.1), "red")

    # satcom domes on the bridge roof
    for side in (-1, 1):
        p.cyl((side * 1.15, d + 3.9, z0 + 2.7), (side * 1.15, d + 4.4, z0 + 2.7), 0.25, "super", sides=10)
        p.ball((side * 1.15, d + 4.85, z0 + 2.7), (0.58, 0.58, 0.58), "radome", lat=8, lon=14)
    # fire-control director
    p.cyl((0, d + 3.9, z1 - 2.6), (0, d + 4.6, z1 - 2.6), 0.35, "super", sides=12)
    p.ball((0, d + 4.85, z1 - 2.6), (0.5, 0.35, 0.5), "gun", lat=6, lon=12)
    # whip antennae
    for x, z, h in ((-1.6, z0 + 0.4, 4.5), (1.6, z0 + 0.4, 4.5), (-1.3, z0 + 3.6, 3.2), (1.3, z0 + 3.6, 3.2)):
        p.cyl((x, d + 3.9, z), (x * 1.12, d + 3.9 + h, z - 0.5), 0.045, "steel", sides=5, r2=0.015)

    # funnels
    fz = [-L * 0.06, -L * 0.16] if s["funnels"] == 2 else [-L * 0.09]
    for z in fz:
        p.frustum(d, d + 1.5, z - 2.1, z + 2.1, beam * 0.66, beam * 0.56, "super", front=0.3, back=0.2, top="deck")
        p.frustum(d + 1.5, d + 4.1, z - 1.25, z + 1.25, beam * 0.38, beam * 0.27, "super", front=0.65, back=0.1)
        p.frustum(d + 4.1, d + 4.65, z - 1.15, z + 0.6, beam * 0.28, beam * 0.25, "funnel", front=0.12)
        for dz in (-0.75, -0.15, 0.4):
            for side in (-0.35, 0.35):
                p.cyl((side, d + 4.4, z + dz), (side, d + 5.0, z + dz - 0.18), 0.19, "funnel", sides=10)
        for side in (-1, 1):
            for i in range(7):
                p.box((side * (beam * 0.325), d + 0.35 + i * 0.16, z), (0.06, 0.07, 2.4), "funnel")

    # boats on davits between the funnels and the hangar
    bz = -L * 0.11 if s["funnels"] == 2 else -L * 0.015
    for side in (-1, 1):
        x = side * (beam * 0.40)
        p.ball((x, d + 1.75, bz), (0.52, 0.4, 1.75), "boat", lat=8, lon=14)
        p.box((x, d + 2.0, bz - 0.2), (0.62, 0.16, 2.1), "funnel")
        for dz in (-1.1, 1.1):
            p.cyl((x - side * 0.8, d, bz + dz), (x - side * 0.3, d + 2.55, bz + dz), 0.09, "steel", sides=8)
            p.cyl((x - side * 0.3, d + 2.55, bz + dz), (x, d + 2.1, bz + dz), 0.06, "steel", sides=6)

    # torpedo tubes
    for side in (-1, 1):
        z = L * 0.19 if s["funnels"] == 2 else -L * 0.17
        x = side * (half_beam(s, (z + L / 2) / L) - 0.75)
        for i, (dx, dy) in enumerate(((-0.2, 0), (0.2, 0), (0, 0.33))):
            p.cyl((x + dx, d + 0.45 + dy, z - 1.1), (x + dx, d + 0.45 + dy, z + 1.1), 0.18, "hull", sides=10)
            p.cyl((x + dx, d + 0.45 + dy, z + 1.1), (x + dx, d + 0.45 + dy, z + 1.2), 0.2, "gun", sides=10)

    # hangar
    h0, h1 = -L * 0.29, -L * 0.21
    p.frustum(d, d + 2.9, h0, h1, beam * 0.74, beam * 0.62, "super", front=0.35, top="deck")
    for i in range(8):
        p.box((0, d + 0.2 + i * 0.28, h0 - 0.04), (beam * 0.46, 0.2, 0.08), "hatch")
    for side in (-1, 1):
        p.box((side * beam * 0.27, d + 2.2, h0 - 0.1), (0.35, 0.35, 0.12), "yellow")
        # decoy launchers on the hangar roof
        base = (side * beam * 0.22, d + 2.9, h0 + 1.0)
        p.box((base[0], base[1] + 0.2, base[2]), (0.7, 0.4, 0.9), "gun")
        for i in range(3):
            for j in range(2):
                a = (base[0] - 0.2 + j * 0.4, base[1] + 0.4, base[2] - 0.28 + i * 0.28)
                p.cyl(a, (a[0] + side * 0.35, a[1] + 0.45, a[2]), 0.1, "steel", sides=8)

    # close-in weapon system on the hangar roof
    cz = h0 + 2.7
    p.cyl((0, d + 2.9, cz), (0, d + 3.4, cz), 0.55, "super", sides=14)
    p.box((0, d + 3.75, cz), (0.9, 0.7, 0.8), "super")
    p.ball((0, d + 4.55, cz), (0.48, 0.75, 0.48), "radome", lat=8, lon=14)
    for i in range(6):
        a = i / 6 * C.TAU
        x, y = math.cos(a) * 0.12, d + 3.75 + math.sin(a) * 0.12
        p.cyl((x, y, cz - 0.4), (x, y, cz - 1.7), 0.04, "gun", sides=6)

    # flight deck with markings, nets and lights
    f0, f1 = -L / 2 + 0.35, h0 - 0.5
    wide = beam * 0.74
    p.emit([(-wide / 2, d + 0.12, f0), (-wide / 2, d + 0.12, f1), (wide / 2, d + 0.12, f1), (wide / 2, d + 0.12, f0)],
           [(0, 1, 2, 3)], "helipad", fit=True)
    z = f0 + 0.3
    while z < f1:
        for side in (-1, 1):
            x = side * half_beam(s, (z + L / 2) / L)
            p.box((x + side * 0.4, d - 0.02, z), (0.8, 0.06, 0.07), "steel")
            p.box((x - side * 0.25, d + 0.14, z), (0.14, 0.08, 0.14), "yellow")
        z += 0.8
    return (0.0, d + 0.12, (f0 + f1) / 2), (0.0, d + 3.75, cz), (0.0, top_y + 0.16, mz)


def turret(s):
    """Faceted stealth gun mount; returns the two pieces and their pivots."""
    L, k = s["length"], s["turret_scale"]
    z = L * 0.315
    y = deck_height(s, (z + L / 2) / L) + 0.1
    pivot = (0.0, y, z)
    t = C.Piece("Turret_Main")
    t.cyl((0, y - 0.1, z), (0, y + 0.3 * k, z), 1.7 * k, "gun", sides=24)
    t.frustum(y + 0.3 * k, y + 1.15 * k, z - 1.65 * k, z + 1.75 * k, 2.9 * k, 2.5 * k, "super", front=0.7 * k, back=0.15 * k)
    t.frustum(y + 1.15 * k, y + 1.75 * k, z - 1.5 * k, z + 1.05 * k, 2.5 * k, 1.5 * k, "super", front=0.7 * k, back=0.35 * k)
    t.box((0.55 * k, y + 1.85 * k, z - 0.5 * k), (0.45 * k, 0.2 * k, 0.45 * k), "gun")
    for side in (-1, 1):
        t.box((side * 1.4 * k, y + 0.75 * k, z - 0.6 * k), (0.1, 0.5 * k, 0.8 * k), "hatch")

    trunnion = (0.0, y + 0.9 * k, z + 1.05 * k)
    b = C.Piece("Barrel_Main")
    ty, tz = trunnion[1], trunnion[2]
    b.box((0, ty, tz + 0.15 * k), (0.8 * k, 0.65 * k, 0.9 * k), "gun")
    b.cyl((0, ty, tz + 0.5 * k), (0, ty, tz + 1.8 * k), 0.27 * k, "hull", sides=16, r2=0.21 * k)
    b.cyl((0, ty, tz + 1.8 * k), (0, ty, tz + 4.9 * k), 0.17 * k, "gun", sides=16, r2=0.13 * k)
    b.cyl((0, ty, tz + 4.9 * k), (0, ty, tz + 5.35 * k), 0.2 * k, "gun", sides=16)
    muzzle = (0.0, ty, tz + 5.4 * k)
    return t, pivot, b, trunnion, muzzle


def vls(s):
    L, beam = s["length"], s["beam"]
    rows, cols = s["vls_rows"], s["vls_cols"]
    z0 = L * 0.178
    cell_w, cell_l = beam * 0.52 / cols, L * 0.085 / rows
    z = z0 + rows * cell_l / 2
    y = deck_height(s, (z + L / 2) / L) + 0.04
    v = C.Piece("VLS_Launchers")
    v.box((0, y + 0.18, z), (cols * cell_w + 0.4, 0.36, rows * cell_l + 0.4), "gun", top="deck")
    spawns = []
    for r in range(rows):
        for c in range(cols):
            x = -cols * cell_w / 2 + (c + 0.5) * cell_w
            zz = z0 + (r + 0.5) * cell_l
            v.box((x, y + 0.42, zz), (cell_w * 0.82, 0.12, cell_l * 0.82), "super", top="hatch")
            v.box((x, y + 0.5, zz - cell_l * 0.3), (cell_w * 0.5, 0.07, cell_l * 0.1), "yellow")
    # eight launch points spread over the cells
    for i in range(8):
        r = int(i * rows / 8)
        c = (i % cols)
        spawns.append((-cols * cell_w / 2 + (c + 0.5) * cell_w, y + 0.65, z0 + (r + 0.5) * cell_l))
    return v, (0.0, y, z), spawns


def radar(s, pivot):
    x, y, z = pivot
    r = C.Piece("Radar_Top")
    r.cyl((x, y, z), (x, y + 0.55, z), 0.16, "gun", sides=10)
    r.box((x, y + 0.65, z), (0.5, 0.25, 0.4), "gun")
    # curved search antenna built from angled slats
    for i in range(-4, 5):
        a = i / 4 * 0.5
        px = x + math.sin(a) * 2.2
        pz = z + (1 - math.cos(a)) * 2.2 + 0.1
        r.box((px, y + 1.15, pz), (0.3, 0.85 - abs(i) * 0.05, 0.1), "radome", turn=-a)
    r.cyl((x, y + 0.75, z), (x, y + 1.15, z - 0.65), 0.05, "steel", sides=6)
    r.box((x, y + 1.15, z - 0.7), (0.28, 0.22, 0.22), "red")
    return r


def build(name, spec, folder):
    C.reset()
    hull_piece = C.Piece("Hull_Main")
    hull(hull_piece, spec)
    railings(hull_piece, spec)
    deck_clutter(hull_piece, spec)
    helipad, ciws, mast_top = superstructure(hull_piece, spec)
    root = hull_piece.build()

    t, t_pivot, b, b_pivot, muzzle = turret(spec)
    turret_obj = t.build(t_pivot, root)
    barrel_obj = b.build(b_pivot, turret_obj, t_pivot)
    C.empty("Muzzle_Point", muzzle, barrel_obj, b_pivot)

    v, v_pivot, spawns = vls(spec)
    vls_obj = v.build(v_pivot, root)
    for i, pos in enumerate(spawns):
        C.empty(f"Missile_Spawn_{i + 1:02d}", pos, vls_obj, v_pivot)

    radar_obj = radar(spec, mast_top).build(mast_top, root)
    C.empty("CIWS_Point", ciws, root)
    C.empty("Helipad_Point", helipad, root)

    meshes = [root, turret_obj, barrel_obj, vls_obj, radar_obj]
    C.bake_vertex_ao(meshes)
    tris = C.triangle_count(meshes)
    path = os.path.join(folder, f"{name}.glb")
    size = C.export_glb(path)
    print(f"SHIP {json.dumps(dict(name=name, triangles=tris, bytes=size))}")
    if not 10000 <= tris <= 15000:
        raise SystemExit(f"{name}: {tris} triangles, outside the 10,000-15,000 budget")


if __name__ == "__main__":
    folder = C.out_dir()
    for ship_name, ship_spec in SPECS.items():
        build(ship_name, ship_spec, folder)
