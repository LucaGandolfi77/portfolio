"""Builds all Blender-sculpted monuments and environment props for Oak Hill Cemetery.

Exports:
  - tombs.glb : 10 bespoke Spoon River monuments (including George Gray's marble boat with
                furled sail, Chase Henry's urn with flowering weed, Judge Somers' unmarked
                sunken stone, Knowlt Hoheimer's winged angel pedestal, Fiddler Jones's stone,
                and the Oak Hill entrance arch).
  - props.glb : Illinois autumn oaks, whispering pines, weeping willows, cypresses, vintage
                lantern posts, wrought-iron fencing, stone bench, chisel bench, wild weeds,
                and vigil candle + wildflower offerings.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, export, reset, rot, scale_m, TAU  # noqa: E402


# ---------------------------------------------------------------------------
# 1. TOMBS & MONUMENTS (tombs.glb) — every mesh centered at origin, z = 0 ground
# ---------------------------------------------------------------------------

def build_tombs():
    reset()

    limestone = "b8b4a8"
    limestone_dk = "8b887e"
    marble = "dfd9cc"
    marble_hi = "ece7dc"
    granite = "6f7378"
    granite_dk = "51565c"
    sandstone = "c4a882"
    sandstone_dk = "9e8360"
    moss = "556b49"
    iron = "23262c"
    brass = "cfa04b"

    # 1. hill_arch — Grand Oak Hill Cemetery entrance monument ("The Hill")
    p = Piece("hill_arch")
    for s in (1, -1):
        px = s * 1.95
        p.box((px, 0, 0.20), (0.92, 0.92, 0.40), granite_dk, bevel=0.03)
        p.box((px, 0, 1.38), (0.72, 0.72, 2.00), limestone, bevel=0.03)
        p.box((px, 0, 2.48), (0.88, 0.88, 0.24), limestone_dk, bevel=0.03)
        # Stone finial urn atop each pillar
        p.tube((px, 0, 2.60), (px, 0, 2.74), 0.14, marble, r2=0.22, sides=12)
        p.ball((px, 0, 2.86), (0.22, 0.22, 0.20), marble, seg=12, rings=8)
        p.tube((px, 0, 3.04), (px, 0, 3.16), 0.12, marble, r2=0.02, sides=10)
        # Hanging lantern on inner side of pillars
        lx = px - s * 0.46
        p.tube((px - s * 0.34, 0, 2.15), (lx, 0, 2.15), 0.022, iron, sides=6, mat="metal")
        p.tube((lx, 0, 2.15), (lx, 0, 2.02), 0.015, iron, sides=6, mat="metal")
        p.tube((lx, 0, 2.02), (lx, 0, 1.94), 0.04, iron, r2=0.11, sides=8, mat="metal")
        p.tube((lx, 0, 1.94), (lx, 0, 1.72), 0.085, "ffca6b", r2=0.068, sides=8, glow=True)
        p.tube((lx, 0, 1.72), (lx, 0, 1.66), 0.09, iron, r2=0.05, sides=8, mat="metal")
    # Wrought-iron arch overhead
    p.torus((0, 0, 2.45), 1.95, 0.055, iron, seg=24, sides=6, arc=math.pi, r=rot(math.pi * 0.5, 0, 0), mat="metal")
    p.torus((0, 0, 2.45), 1.68, 0.038, iron, seg=24, sides=6, arc=math.pi, r=rot(math.pi * 0.5, 0, 0), mat="metal")
    for k in range(1, 10):
        a = math.pi * (k / 10.0)
        p.tube((math.cos(a) * 1.68, 0, 2.45 + math.sin(a) * 1.68),
               (math.cos(a) * 1.95, 0, 2.45 + math.sin(a) * 1.95), 0.018, iron, sides=5, mat="metal")
    # Bronze plaque at the crest of the arch
    p.box((0, -0.02, 4.24), (1.45, 0.08, 0.34), iron, bevel=0.02, mat="metal")
    p.box((0, -0.055, 4.24), (1.28, 0.03, 0.22), brass, bevel=0.01, mat="metal")
    # Low memorial lectern stone just beside the right pillar
    p.box((0, -0.35, 0.08), (1.05, 0.65, 0.16), granite_dk, bevel=0.02)
    p.box((0, -0.35, 0.45), (0.82, 0.42, 0.62), limestone, bevel=0.02, r=rot(0.12, 0, 0))
    p.build()

    # 2. headstone_arch — Classic Illinois rounded limestone headstone
    p = Piece("headstone_arch")
    p.box((0, 0, 0.10), (1.06, 0.56, 0.20), limestone_dk, bevel=0.025)
    p.box((0, 0, 0.24), (0.90, 0.42, 0.12), limestone_dk, bevel=0.02)
    p.arch_slab((0, 0, 0.28), 0.78, 0.20, 1.18, limestone, arch_h=0.30, segs=12)
    # Recessed carved face tablet
    p.box((0, -0.105, 0.84), (0.56, 0.02, 0.64), marble, bevel=0.01)
    # Subtle moss tufts on base
    p.ball((-0.38, -0.18, 0.20), (0.14, 0.10, 0.05), moss, seg=8, rings=5)
    p.ball((0.36, 0.16, 0.18), (0.16, 0.11, 0.05), moss, seg=8, rings=5)
    p.build()

    # 3. headstone_gothic — Pointed Gothic Revival headstone
    p = Piece("headstone_gothic")
    p.box((0, 0, 0.11), (1.12, 0.58, 0.22), granite_dk, bevel=0.03)
    p.box((0, 0, 0.26), (0.92, 0.44, 0.12), granite, bevel=0.02)
    p.gothic_slab((0, 0, 0.30), 0.76, 0.22, 1.46, limestone, point_h=0.52, segs=6)
    p.box((0, -0.115, 0.90), (0.50, 0.02, 0.70), marble, bevel=0.01)
    p.torus((0, -0.12, 1.38), 0.11, 0.018, limestone_dk, seg=14, sides=5, r=rot(math.pi * 0.5, 0, 0))
    p.ball((0.32, -0.20, 0.22), (0.15, 0.09, 0.05), moss, seg=8, rings=5)
    p.build()

    # 4. obelisk — Tall marble obelisk on stepped pedestal (prominent townsfolk)
    p = Piece("obelisk")
    p.box((0, 0, 0.14), (1.28, 1.28, 0.28), granite_dk, bevel=0.03)
    p.box((0, 0, 0.42), (0.98, 0.98, 0.32), granite, bevel=0.03)
    p.box((0, 0, 0.86), (0.72, 0.72, 0.58), marble, bevel=0.025)
    p.box((0, -0.37, 0.86), (0.48, 0.02, 0.38), marble_hi, bevel=0.01)
    p.tube((0, 0, 1.14), (0, 0, 2.75), 0.34, marble, r2=0.18, sides=4, cap=True)
    p.tube((0, 0, 2.75), (0, 0, 3.10), 0.18, marble_hi, r2=0.005, sides=4, cap=True)
    p.build()

    # 5. urn_weed — Chase Henry's EXACT monument: "a marble block, topped by an urn,
    #    Wherein Nature, in a mood ironical, Has sown a flowering weed"
    p = Piece("urn_weed")
    p.box((0, 0, 0.12), (1.18, 1.18, 0.24), granite_dk, bevel=0.03)
    p.box((0, 0, 0.68), (0.84, 0.84, 0.92), marble, bevel=0.03)
    p.box((0, -0.43, 0.68), (0.60, 0.02, 0.58), marble_hi, bevel=0.01)
    p.box((0, 0, 1.20), (0.94, 0.94, 0.14), marble_hi, bevel=0.025)
    # Classical urn atop the marble block
    p.tube((0, 0, 1.27), (0, 0, 1.42), 0.22, marble, r2=0.12, sides=14)
    p.ball((0, 0, 1.62), (0.28, 0.28, 0.24), marble_hi, seg=14, rings=10)
    p.tube((0, 0, 1.76), (0, 0, 1.92), 0.18, marble, r2=0.25, sides=14)
    p.torus((0, 0, 1.92), 0.24, 0.032, marble_hi, seg=16, sides=6)
    # Flowering weed sprouting triumphantly from inside the urn!
    stem_c = "4d783d"
    petal_c = "e8c547"
    p.tube((0, 0, 1.88), (0.06, -0.04, 2.34), 0.018, stem_c, r2=0.012, sides=6)
    p.tube((0, 0, 1.90), (-0.08, 0.05, 2.24), 0.016, stem_c, r2=0.010, sides=6)
    for ang in (0.3, 1.6, 2.8, 4.1, 5.4):
        p.blade((0, 0, 1.94), (math.cos(ang) * 0.30, math.sin(ang) * 0.30, 2.12), 0.065, "5c8a47", curve=0.06)
    for fx, fy, fz in ((0.06, -0.04, 2.36), (-0.08, 0.05, 2.26), (0.14, 0.06, 2.18)):
        p.ball((fx, fy, fz), 0.04, "8a5220", seg=8, rings=5)
        for k in range(6):
            a = k * (TAU / 6.0)
            p.ball((fx + math.cos(a) * 0.065, fy + math.sin(a) * 0.065, fz + 0.01), (0.038, 0.025, 0.014),
                   petal_c, seg=6, rings=4, r=rot(0, 0, a))
    p.build()

    # 6. unmarked_stone — Judge Somers' EXACT grave: "I lie here unmarked, forgotten"
    p = Piece("unmarked_stone")
    # Sunken tilted weathered slab half-swallowed by moss and turf
    p.box((0, 0, 0.14), (0.86, 0.42, 0.22), granite_dk, bevel=0.03, r=rot(0.14, 0.09, -0.08))
    p.box((0.02, 0.02, 0.38), (0.64, 0.16, 0.44), granite, bevel=0.025, r=rot(0.18, 0.11, -0.08))
    p.ball((-0.26, -0.14, 0.18), (0.18, 0.14, 0.07), moss, seg=8, rings=5)
    p.ball((0.28, 0.12, 0.14), (0.20, 0.14, 0.06), moss, seg=8, rings=5)
    for k in range(5):
        a = k * 1.25
        p.blade((math.cos(a) * 0.34, math.sin(a) * 0.22, 0.02),
                (math.cos(a) * 0.40, math.sin(a) * 0.26, 0.36), 0.035, "4d6342", curve=0.04)
    p.build()

    # 7. boat_monument — George Gray's EXACT monument:
    #    "The marble which was chiseled for me— / A boat with a furled sail at rest in a harbor."
    p = Piece("boat_monument")
    p.box((0, 0, 0.12), (1.36, 0.86, 0.24), granite_dk, bevel=0.03)
    p.box((0, 0, 0.56), (1.14, 0.68, 0.68), marble, bevel=0.03)
    p.box((0, -0.35, 0.56), (0.82, 0.02, 0.42), marble_hi, bevel=0.01)
    # Carved marble harbor waves atop the plinth
    for k in range(5):
        wx = -0.40 + k * 0.20
        p.ball((wx, 0, 0.92), (0.16, 0.28, 0.06), "cfc9bc", seg=10, rings=6)
    # Sculpted marble boat hull resting on the harbor plinth
    p.ball((0, 0, 1.06), (0.50, 0.20, 0.14), marble_hi, seg=14, rings=8)
    p.box((0, 0, 1.14), (0.84, 0.28, 0.06), marble, bevel=0.02)
    # Raised bow and stern curves
    p.tube((0.36, 0, 1.06), (0.56, 0, 1.24), 0.08, marble_hi, r2=0.02, sides=8)
    p.tube((-0.36, 0, 1.06), (-0.48, 0, 1.20), 0.09, marble_hi, r2=0.04, sides=8)
    # Mast + furled sail bound tightly along the boom!
    p.tube((0.04, 0, 1.12), (0.04, 0, 1.98), 0.028, marble, r2=0.018, sides=8)
    p.tube((0.04, 0, 1.32), (-0.42, 0, 1.28), 0.024, marble, r2=0.018, sides=8)  # boom
    # Furled sail (draped marble roll wrapped along the mast & boom)
    p.tube((0.04, -0.02, 1.35), (-0.38, -0.02, 1.31), 0.068, marble_hi, r2=0.045, sides=10)
    for k in range(3):
        t = 0.22 + k * 0.28
        p.torus((0.04 - t * 0.40, -0.02, 1.35 - t * 0.04), 0.062, 0.012, limestone_dk, seg=10, sides=5, r=rot(0, math.pi * 0.5, 0))
    p.build()

    # 8. angel_pedestal — Knowlt Hoheimer's EXACT monument:
    #    "this marble figure with wings, / And this granite pedestal / Bearing the words, 'Pro Patria.'"
    p = Piece("angel_pedestal")
    p.box((0, 0, 0.14), (1.24, 1.24, 0.28), granite_dk, bevel=0.03)
    p.box((0, 0, 0.78), (0.86, 0.86, 1.04), granite, bevel=0.03)
    p.box((0, -0.44, 0.78), (0.58, 0.025, 0.44), marble, bevel=0.01)  # "Pro Patria" tablet
    p.box((0, 0, 1.36), (0.96, 0.96, 0.14), granite_dk, bevel=0.025)
    # Marble winged figure standing atop the granite pedestal
    p.tube((0, 0, 1.43), (0, 0, 2.28), 0.24, marble, r2=0.14, sides=12)  # draped robe
    p.ball((0, 0, 2.46), (0.11, 0.12, 0.13), marble_hi, seg=12, rings=8)  # bowed head
    # Folded arms in mourning
    for s in (1, -1):
        p.tube((s * 0.14, 0, 2.26), (s * 0.06, -0.14, 2.04), 0.045, marble_hi, r2=0.038, sides=8)
        # Sculpted sweeping marble wings!
        p.blade((s * 0.10, 0.08, 2.28), (s * 0.56, 0.28, 2.66), 0.15, marble_hi, thick=0.028, curve=0.08, segs=6)
        p.blade((s * 0.10, 0.08, 2.18), (s * 0.48, 0.24, 1.82), 0.14, marble, thick=0.024, curve=0.06, segs=6)
    p.build()

    # 9. fiddle_stone — Fiddler Jones's warm sandstone stone with carved fiddle & clover
    p = Piece("fiddle_stone")
    p.box((0, 0, 0.10), (1.08, 0.56, 0.20), sandstone_dk, bevel=0.025)
    p.arch_slab((0, 0, 0.18), 0.84, 0.22, 1.24, sandstone, arch_h=0.32, segs=12)
    # Carved relief fiddle on the front face
    wood = "8a512a"
    p.ball((0, -0.125, 0.68), (0.12, 0.028, 0.11), wood, seg=10, rings=6)
    p.ball((0, -0.125, 0.84), (0.095, 0.028, 0.09), wood, seg=10, rings=6)
    p.box((0, -0.125, 0.98), (0.028, 0.022, 0.22), "52301a", bevel=0.005)
    p.tube((-0.14, -0.14, 0.64), (0.16, -0.14, 1.06), 0.008, brass, sides=5, mat="metal")  # bow
    # Wild clover blossoms at the foot
    for cx, cy in ((-0.36, -0.22), (0.32, -0.24), (0.18, -0.26)):
        p.ball((cx, cy, 0.14), (0.08, 0.08, 0.04), "4e7844", seg=6, rings=4)
        p.ball((cx, cy, 0.20), 0.032, "e8dce0", seg=6, rings=4)
    p.build()

    # 10. poet_pedestal — Classical fluted column / draped urn (Anne Rutledge, Petit, Minerva, Richard Bone)
    p = Piece("poet_pedestal")
    p.box((0, 0, 0.11), (1.06, 1.06, 0.22), limestone_dk, bevel=0.03)
    p.box((0, 0, 0.42), (0.76, 0.76, 0.42), limestone, bevel=0.025)
    p.box((0, -0.39, 0.42), (0.52, 0.02, 0.28), marble_hi, bevel=0.01)
    p.tube((0, 0, 0.63), (0, 0, 1.48), 0.24, marble, r2=0.22, sides=12)
    p.box((0, 0, 1.54), (0.62, 0.62, 0.12), marble_hi, bevel=0.02)
    # Draped classical urn
    p.tube((0, 0, 1.60), (0, 0, 1.72), 0.16, marble, r2=0.09, sides=12)
    p.ball((0, 0, 1.88), (0.20, 0.20, 0.19), marble_hi, seg=12, rings=8)
    p.tube((0, 0, 2.02), (0, 0, 2.12), 0.13, marble, r2=0.17, sides=12)
    # Sculpted cloth drape across the urn
    p.blade((0.12, -0.14, 2.02), (0.24, -0.22, 1.52), 0.11, "d2cbc0", thick=0.016, curve=0.05)
    p.build()

    # 11. celtic_cross_stone — Carved limestone Celtic ring-cross headstone
    p = Piece("celtic_cross_stone")
    p.box((0, 0, 0.11), (1.02, 0.58, 0.22), granite_dk, bevel=0.025)
    p.box((0, 0, 0.27), (0.78, 0.44, 0.14), limestone_dk, bevel=0.02)
    p.box((0, 0, 1.05), (0.28, 0.18, 1.48), limestone, bevel=0.02)   # vertical shaft
    p.box((0, 0, 1.38), (0.86, 0.18, 0.24), limestone, bevel=0.02)   # horizontal crossbar
    p.torus((0, 0, 1.38), 0.27, 0.055, marble, seg=18, sides=6, r=rot(math.pi * 0.5, 0, 0))
    p.ball((0, -0.10, 1.38), (0.09, 0.04, 0.09), marble_hi, seg=8, rings=5)
    p.box((0, -0.095, 0.68), (0.60, 0.07, 0.44), marble, bevel=0.012)  # name tablet across the shaft
    p.ball((-0.34, -0.18, 0.22), (0.14, 0.10, 0.05), moss, seg=8, rings=5)
    p.build()

    # 12. open_book_stone — Sculpted marble lectern with an open stone book (writers, Spooniad, Epilogue)
    p = Piece("open_book_stone")
    p.box((0, 0, 0.12), (1.10, 0.72, 0.24), granite_dk, bevel=0.025)
    p.box((0, 0, 0.56), (0.64, 0.44, 0.68), limestone, bevel=0.025)
    p.box((0, 0, 0.94), (0.84, 0.56, 0.10), marble, bevel=0.02, r=rot(0.24, 0, 0))
    # Left and right open marble pages resting angled atop the lectern
    p.box((-0.21, -0.02, 1.04), (0.38, 0.44, 0.07), marble_hi, bevel=0.015, r=rot(0.24, 0.14, 0))
    p.box((0.21, -0.02, 1.04), (0.38, 0.44, 0.07), marble_hi, bevel=0.015, r=rot(0.24, -0.14, 0))
    p.tube((0, -0.22, 0.97), (0, 0.18, 1.06), 0.024, brass, sides=6, mat="metal")  # gilded spine
    p.build()

    export("tombs.glb", animations=False)


# ---------------------------------------------------------------------------
# 2. ENVIRONMENT PROPS & VEGETATION (props.glb)
# ---------------------------------------------------------------------------

def build_props():
    reset()

    bark = "4a382c"
    bark_dk = "33261e"
    iron = "22252b"
    limestone = "a8a498"
    limestone_dk = "7d7a70"

    # 1. autumn_oak — Spreading Illinois autumn oak (also placed beside Doc Hill's grave!)
    p = Piece("autumn_oak")
    p.tube((0, 0, 0), (0.05, 0.02, 2.3), 0.42, bark, r2=0.28, sides=10)
    # Flared roots
    for k in range(5):
        a = k * (TAU / 5.0) + 0.2
        p.tube((0, 0, 0.45), (math.cos(a) * 0.78, math.sin(a) * 0.78, 0.0), 0.16, bark_dk, r2=0.06, sides=6)
    branches = [
        ((0.05, 0.02, 2.1), (1.35, 0.45, 3.35), 0.18, 0.07),
        ((0.05, 0.02, 2.2), (-1.25, 0.65, 3.45), 0.18, 0.07),
        ((0.05, 0.02, 2.0), (0.25, -1.35, 3.25), 0.17, 0.07),
        ((0.05, 0.02, 2.3), (-0.55, -0.95, 3.65), 0.15, 0.06),
        ((0.05, 0.02, 2.3), (0.10, 0.35, 4.15), 0.16, 0.06),
    ]
    for a, b, r1, r2 in branches:
        p.tube(a, b, r1, bark, r2=r2, sides=7)
    # Rich autumn canopy clusters (russet, burnt amber, deep crimson, gold)
    canopy = [
        ((0.0, 0.0, 4.45), (1.55, 1.45, 1.05), "a64b2a"),
        ((1.45, 0.50, 3.65), (1.20, 1.10, 0.88), "c46d2d"),
        ((-1.35, 0.70, 3.75), (1.25, 1.15, 0.90), "8c3824"),
        ((0.30, -1.40, 3.55), (1.15, 1.15, 0.85), "d48c35"),
        ((-0.65, -1.05, 3.95), (1.10, 1.00, 0.82), "9c4328"),
        ((0.85, 1.25, 3.85), (1.05, 1.05, 0.80), "b55d2c"),
    ]
    for c, s, col in canopy:
        p.ball(c, s, col, seg=10, rings=7, mat="cloth")
    p.build()

    # 2. pine_tree — Tall whispering pine ("While Homer and Whitman roared in the pines")
    p = Piece("pine_tree")
    p.tube((0, 0, 0), (0, 0, 5.4), 0.26, bark_dk, r2=0.06, sides=8)
    tiers = [
        (1.65, 1.55, 1.50, "243d31"),
        (2.55, 1.32, 1.45, "2b4739"),
        (3.45, 1.08, 1.38, "243d31"),
        (4.30, 0.82, 1.28, "325242"),
        (5.05, 0.56, 1.15, "2b4739"),
    ]
    for z, rad, h, col in tiers:
        p.tube((0, 0, z), (0, 0, z + h), rad, col, r2=0.04, sides=9, mat="cloth")
    p.build()

    # 3. weeping_willow — Graceful weeping willow for Anne Rutledge & Lovers' Grove
    p = Piece("weeping_willow")
    p.tube((0, 0, 0), (0.18, -0.08, 2.2), 0.34, bark, r2=0.22, sides=9)
    p.tube((0.18, -0.08, 2.1), (0.65, 0.15, 3.1), 0.16, bark, r2=0.08, sides=7)
    p.tube((0.18, -0.08, 2.1), (-0.55, -0.25, 3.0), 0.15, bark, r2=0.08, sides=7)
    p.ball((0.15, -0.05, 3.55), (1.65, 1.65, 0.95), "4a6144", seg=12, rings=8, mat="cloth")
    # Hanging willow curtains draping gracefully toward the ground
    for k in range(14):
        a = k * (TAU / 14.0)
        rad = 1.15 + (k % 3) * 0.22
        top = (0.15 + math.cos(a) * rad, -0.05 + math.sin(a) * rad, 3.40)
        bot = (0.15 + math.cos(a) * (rad + 0.18), -0.05 + math.sin(a) * (rad + 0.18), 0.65 + (k % 3) * 0.25)
        col = "5a734f" if k % 2 == 0 else "465c3e"
        p.blade(top, bot, 0.16, col, thick=0.015, curve=0.10, segs=5, mat="cloth")
    p.build()

    # 4. cypress — Slender cemetery cypress
    p = Piece("cypress")
    p.tube((0, 0, 0), (0, 0, 0.9), 0.14, bark_dk, r2=0.10, sides=7)
    p.ball((0, 0, 2.25), (0.58, 0.58, 1.65), "263b30", seg=10, rings=8, mat="cloth")
    p.tube((0, 0, 3.1), (0, 0, 4.6), 0.42, "2e473a", r2=0.03, sides=9, mat="cloth")
    p.build()

    # 5. lantern_post — Vintage 1915 wrought-iron cemetery lamp post
    p = Piece("lantern_post")
    p.tube((0, 0, 0), (0, 0, 0.55), 0.14, iron, r2=0.08, sides=8, mat="metal")
    p.tube((0, 0, 0.55), (0, 0, 2.85), 0.055, iron, r2=0.04, sides=8, mat="metal")
    # Curved shepherd's crook arm
    p.torus((0.26, 0, 2.85), 0.26, 0.028, iron, seg=12, sides=5, arc=math.pi, r=rot(math.pi * 0.5, 0, 0), mat="metal")
    # Lantern housing & warm glowing glass
    lx = 0.52
    p.tube((lx, 0, 2.85), (lx, 0, 2.74), 0.018, iron, sides=6, mat="metal")
    p.tube((lx, 0, 2.74), (lx, 0, 2.64), 0.04, iron, r2=0.15, sides=8, mat="metal")
    p.tube((lx, 0, 2.64), (lx, 0, 2.34), 0.11, "ffd078", r2=0.085, sides=8, glow=True)
    p.tube((lx, 0, 2.34), (lx, 0, 2.26), 0.11, iron, r2=0.05, sides=8, mat="metal")
    p.build()

    # 6. iron_fence — 3.0m wrought-iron cemetery fence segment with stone post
    p = Piece("iron_fence")
    p.box((-1.5, 0, 0.62), (0.34, 0.34, 1.24), limestone, bevel=0.02)
    p.box((-1.5, 0, 1.28), (0.42, 0.42, 0.10), limestone_dk, bevel=0.02)
    p.box((0, 0, 0.28), (3.0, 0.04, 0.05), iron, mat="metal")
    p.box((0, 0, 1.04), (3.0, 0.04, 0.05), iron, mat="metal")
    for k in range(13):
        x = -1.26 + k * 0.21
        p.tube((x, 0, 0.12), (x, 0, 1.18), 0.015, iron, sides=5, mat="metal")
        p.tube((x, 0, 1.18), (x, 0, 1.28), 0.024, iron, r2=0.002, sides=4, mat="metal")
    p.build()

    # 7. stone_bench — Mossy carved limestone cemetery bench
    p = Piece("stone_bench")
    for s in (1, -1):
        p.box((s * 0.66, 0, 0.24), (0.20, 0.44, 0.48), limestone_dk, bevel=0.02)
    p.box((0, 0, 0.50), (1.76, 0.54, 0.11), limestone, bevel=0.025)
    p.ball((0.58, -0.18, 0.56), (0.14, 0.10, 0.03), "556b49", seg=7, rings=4)
    p.build()

    # 8. chisel_bench — Richard Bone's stonecutter bench & mallet
    p = Piece("chisel_bench")
    p.box((0, 0, 0.38), (1.10, 0.66, 0.76), "6b4d37", bevel=0.02)
    p.box((-0.12, 0, 0.88), (0.58, 0.34, 0.24), "dcd6c8", bevel=0.02)  # half-carved marble slab
    # Wooden mallet & iron chisel
    p.tube((0.30, -0.14, 0.80), (0.44, 0.14, 0.80), 0.016, "5c3c24", sides=6)
    p.tube((0.40, 0.12, 0.82), (0.48, 0.06, 0.82), 0.048, "7d5536", sides=8)
    p.tube((0.20, -0.18, 0.78), (0.26, 0.06, 0.78), 0.012, "525861", r2=0.005, sides=6, mat="metal")
    p.build()

    # 9. wild_weeds — Prairie weeds & goldenrod / asters (Anne Rutledge & meadow edges)
    p = Piece("wild_weeds")
    for k in range(7):
        a = k * (TAU / 7.0) + 0.3
        r = 0.08 + (k % 3) * 0.08
        h = 0.34 + (k % 3) * 0.10
        col = "4e6942" if k % 2 == 0 else "647a49"
        p.blade((math.cos(a) * r, math.sin(a) * r, 0.0),
                (math.cos(a) * (r + 0.14), math.sin(a) * (r + 0.14), h), 0.036, col, curve=0.06, mat="cloth")
    for bx, by, bz, col in ((0.12, -0.06, 0.42, "e6c255"), (-0.10, 0.09, 0.38, "b89cd9"), (0.02, 0.13, 0.34, "f0e8d5")):
        p.ball((bx, by, bz), 0.036, col, seg=6, rings=4, mat="cloth")
    p.build()

    # 10. candle_offering — Glowing vigil candle & wildflowers placed by the player at a tomb
    p = Piece("candle_offering")
    # Small brass saucer + dripping cream wax candle + glowing flame
    p.tube((0, 0, 0.0), (0, 0, 0.025), 0.10, "c79a44", r2=0.11, sides=10, mat="metal")
    p.tube((0, 0, 0.025), (0, 0, 0.24), 0.052, "f2ead7", r2=0.048, sides=10)
    p.ball((0, 0, 0.285), (0.024, 0.024, 0.055), "ffcf66", seg=8, rings=6, glow=True)
    p.ball((0, 0, 0.275), (0.014, 0.014, 0.032), "fff6d6", seg=6, rings=4, glow=True)
    # Tiny bouquet of wildflowers resting beside the candle
    for k, col in enumerate(("d6a8e8", "f2cb57", "f5efe4")):
        ang = 0.35 + k * 0.45
        p.tube((0.10, -0.02, 0.03), (0.18 + math.cos(ang) * 0.14, math.sin(ang) * 0.12, 0.08), 0.010, "4a703e", sides=5)
        p.ball((0.18 + math.cos(ang) * 0.15, math.sin(ang) * 0.13, 0.09), 0.032, col, seg=6, rings=4, mat="cloth")
    p.build()

    # 11. stone_fountain — Tiered limestone cemetery fountain with shimmering twilight water
    p = Piece("stone_fountain")
    p.tube((0, 0, 0.0), (0, 0, 0.22), 2.55, limestone_dk, r2=2.45, sides=12)
    p.torus((0, 0, 0.52), 2.25, 0.26, limestone, seg=18, sides=8)
    p.tube((0, 0, 0.22), (0, 0, 0.48), 2.15, "3a5a74", r2=2.15, sides=14, mat="metal")  # basin water
    # Central fluted pedestal & upper bowl
    p.tube((0, 0, 0.46), (0, 0, 1.48), 0.46, limestone, r2=0.32, sides=12)
    p.tube((0, 0, 1.42), (0, 0, 1.66), 0.34, "cfc8b8", r2=1.18, sides=14)
    p.tube((0, 0, 1.60), (0, 0, 1.66), 1.02, "4a708c", r2=1.02, sides=14, mat="metal")
    p.tube((0, 0, 1.66), (0, 0, 2.38), 0.22, limestone, r2=0.14, sides=10)
    p.tube((0, 0, 2.32), (0, 0, 2.48), 0.18, "dfd9cc", r2=0.58, sides=12)
    p.ball((0, 0, 2.66), (0.16, 0.16, 0.24), "dfd9cc", seg=10, rings=7)
    p.build()

    # 12. hillside_chapel — Atmospheric 19th-century stone cemetery chapel with glowing amber windows
    p = Piece("hillside_chapel")
    p.box((0, 0, 0.22), (5.8, 7.6, 0.44), "5b5f66", bevel=0.04)  # stone foundation
    p.box((0, 0, 2.04), (5.1, 6.8, 3.24), limestone, bevel=0.04)  # nave walls
    # Pitched slate roof (two angled slabs)
    p.box((-1.52, 0, 4.35), (3.45, 7.4, 0.24), "2c3340", bevel=0.02, r=rot(0, -0.58, 0))
    p.box((1.52, 0, 4.35), (3.45, 7.4, 0.24), "2c3340", bevel=0.02, r=rot(0, 0.58, 0))
    # Front & back gable triangles (approximated with stepped peak stone)
    for gy in (-3.35, 3.35):
        p.tube((0, gy, 3.65), (0, gy, 5.15), 2.55, limestone, r2=0.08, sides=4)
    # Stone belfry cross on front ridge
    p.box((0, -3.45, 5.55), (0.14, 0.14, 0.85), "dfd9cc", bevel=0.01)
    p.box((0, -3.45, 5.72), (0.48, 0.14, 0.14), "dfd9cc", bevel=0.01)
    # Recessed bronze arched entrance door on front (-Y)
    p.box((0, -3.42, 1.38), (1.42, 0.18, 2.08), "3e2c22", bevel=0.02)
    p.torus((0, -3.45, 2.40), 0.72, 0.08, limestone_dk, seg=14, sides=5, arc=math.pi, r=rot(math.pi * 0.5, 0, 0))
    # Glowing amber lancet stained-glass windows along both sides + rose window in front
    for s in (1, -1):
        for wy in (-1.7, 0.0, 1.7):
            p.box((s * 2.58, wy, 2.15), (0.06, 0.62, 1.48), "ffcb6b", glow=True)
            p.box((s * 2.60, wy, 2.15), (0.05, 0.08, 1.48), iron, mat="metal")
    p.ball((0, -3.44, 3.35), (0.48, 0.08, 0.48), "ffd47a", seg=12, rings=8, glow=True)
    p.torus((0, -3.48, 3.35), 0.50, 0.06, limestone_dk, seg=16, sides=5, r=rot(math.pi * 0.5, 0, 0))
    p.build()

    # 13. sundial — Classical marble garden sundial with brass gnomon
    p = Piece("sundial")
    p.tube((0, 0, 0.0), (0, 0, 0.24), 0.78, "5b5f66", r2=0.68, sides=8)
    p.tube((0, 0, 0.24), (0, 0, 1.24), 0.26, "d6d0c2", r2=0.20, sides=12)
    p.tube((0, 0, 1.24), (0, 0, 1.38), 0.44, "e2dccd", r2=0.46, sides=14)
    p.tube((0, 0, 1.38), (0, 0, 1.43), 0.38, "cfa04b", r2=0.38, sides=16, mat="metal")
    p.blade((0, 0.14, 1.42), (0, -0.18, 1.74), 0.04, "cfa04b", thick=0.012, mat="metal")
    p.build()

    # 14. weeping_angel_statue — Tall monumental marble weeping angel centerpiece
    p = Piece("weeping_angel_statue")
    p.tube((0, 0, 0.0), (0, 0, 0.34), 1.38, "51565c", r2=1.24, sides=8)
    p.box((0, 0, 0.92), (1.42, 1.42, 0.92), "787d82", bevel=0.04)
    p.box((0, 0, 1.48), (1.58, 1.58, 0.20), "dfd9cc", bevel=0.03)
    # Tall graceful marble angel draped on pedestal
    p.tube((0, 0, 1.58), (0, 0, 2.92), 0.38, "e6e0d3", r2=0.22, sides=14)
    p.ball((0, -0.06, 3.16), (0.17, 0.18, 0.20), "f0ebe0", seg=12, rings=8)
    for s in (1, -1):
        p.tube((s * 0.22, 0, 2.86), (s * 0.08, -0.22, 2.52), 0.068, "e6e0d3", r2=0.055, sides=8)
        p.blade((s * 0.16, 0.12, 2.94), (s * 0.95, 0.45, 3.55), 0.24, "f0ebe0", thick=0.04, curve=0.14, segs=6)
        p.blade((s * 0.16, 0.12, 2.74), (s * 0.82, 0.38, 2.02), 0.22, "dfd9cc", thick=0.035, curve=0.10, segs=6)
    p.build()

    # 15. mausoleum — Classical Doric granite & marble family mausoleum
    p = Piece("mausoleum")
    p.box((0, 0, 0.20), (5.2, 5.4, 0.40), "51565c", bevel=0.04)
    p.box((0, 0.25, 1.88), (4.2, 4.2, 2.96), "9d9a91", bevel=0.04)
    # 4 classical Doric columns along the front portico
    for cx in (-1.85, -0.72, 0.72, 1.85):
        p.tube((cx, -2.15, 0.40), (cx, -2.15, 3.30), 0.22, "dfd9cc", r2=0.19, sides=12)
        p.box((cx, -2.15, 3.34), (0.52, 0.52, 0.14), "ece7dc", bevel=0.02)
    # Entablature & classical triangular roof pediment
    p.box((0, -0.15, 3.56), (5.0, 5.0, 0.36), "cfc9bc", bevel=0.03)
    p.box((-1.32, -0.15, 4.18), (2.95, 5.2, 0.22), "6f7378", bevel=0.02, r=rot(0, -0.36, 0))
    p.box((1.32, -0.15, 4.18), (2.95, 5.2, 0.22), "6f7378", bevel=0.02, r=rot(0, 0.36, 0))
    # Recessed dark bronze vault doors with iron bars
    p.box((0, -1.86, 1.56), (1.36, 0.14, 2.28), "2a2e33", bevel=0.02, mat="metal")
    p.build()

    # 16. celtic_cross_landmark — Tall 3.5m monumental stone Celtic Cross on a stepped knoll base
    p = Piece("celtic_cross_landmark")
    p.box((0, 0, 0.22), (1.85, 1.85, 0.44), "51565c", bevel=0.04)
    p.box((0, 0, 0.68), (1.28, 1.28, 0.52), limestone_dk, bevel=0.03)
    p.box((0, 0, 2.15), (0.42, 0.28, 2.60), limestone, bevel=0.03)
    p.box((0, 0, 2.75), (1.42, 0.28, 0.36), limestone, bevel=0.03)
    p.torus((0, 0, 2.75), 0.44, 0.085, "dfd9cc", seg=20, sides=6, r=rot(math.pi * 0.5, 0, 0))
    p.build()

    # 17. gazebo — Vintage wrought-iron & cedar River Pavilion overlooking Spoon River
    p = Piece("gazebo")
    p.tube((0, 0, 0.0), (0, 0, 0.32), 2.95, "757268", r2=2.85, sides=6)
    p.tube((0, 0, 0.30), (0, 0, 0.36), 2.65, "a8a498", r2=2.65, sides=6)
    for k in range(6):
        a = k * (TAU / 6.0) + math.pi / 6.0
        px, py = math.cos(a) * 2.45, math.sin(a) * 2.45
        p.tube((px, py, 0.32), (px, py, 3.05), 0.075, iron, r2=0.065, sides=8, mat="metal")
    # Ornate iron railing on back half
    p.torus((0, 0, 3.05), 2.45, 0.065, iron, seg=18, sides=6, mat="metal")
    # Domed cedar & iron pavilion roof + glowing central chandelier lantern
    p.tube((0, 0, 3.05), (0, 0, 4.35), 2.85, "323a46", r2=0.22, sides=6)
    p.ball((0, 0, 4.46), 0.18, "cfa04b", seg=10, rings=6, mat="metal")
    p.tube((0, 0, 3.55), (0, 0, 2.85), 0.02, iron, sides=5, mat="metal")
    p.tube((0, 0, 2.85), (0, 0, 2.48), 0.15, "ffcf70", r2=0.12, sides=10, glow=True)
    p.build()

    # 18. stone_bridge — Arched mossy limestone footbridge over a hillside brook
    p = Piece("stone_bridge")
    # Arched deck
    for i in range(9):
        t = (i - 4) / 4.0
        x = t * 2.6
        z = 0.24 + (1.0 - t * t) * 0.56
        tilt = -t * 0.35
        p.box((x, 0, z), (0.72, 2.4, 0.28), limestone, bevel=0.02, r=rot(0, tilt, 0))
        for s in (1, -1):
            p.box((x, s * 1.08, z + 0.42), (0.68, 0.22, 0.62), limestone_dk, bevel=0.02, r=rot(0, tilt, 0))
    # Dark misty stream shimmer beneath the arch
    p.box((0, 0, 0.04), (2.2, 5.2, 0.06), "274059", mat="metal")
    p.build()

    export("props.glb", animations=False)


if __name__ == "__main__":
    build_tombs()
    build_props()
