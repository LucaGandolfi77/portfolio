"""Builds the rigged and animated characters of Spoon River: Voices on the Hill.

Exports:
  - walker.glb : The 1915 Chronicler / Lantern-Bearer (11 bones, clips: idle, walk, read, bow)
  - spirit.glb : Floating poetic Echo / Soul Wisp (3 bones, clips: hover, rise)
  - raven.glb  : Oak Hill cemetery raven (5 bones, clips: idle, caw)
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, action, armature, export, reset, rot, scale_m, TAU  # noqa: E402


# ---------------------------------------------------------------------------
# 1. THE CHRONICLER (WALKER) — 1915 lantern-bearer walking among the tombs
# ---------------------------------------------------------------------------

WALKER_BONES = [
    ("root", (0, 0, 0), (0, 0, 0.2), None),
    ("hips", (0, 0, 0.84), (0, 0, 1.02), "root"),
    ("spine", (0, 0, 1.02), (0, 0, 1.38), "hips"),
    ("head", (0, 0, 1.38), (0, 0, 1.68), "spine"),
    ("arm.L", (0.22, 0, 1.32), (0.25, 0, 1.02), "spine"),
    ("forearm.L", (0.25, 0, 1.02), (0.26, -0.04, 0.74), "arm.L"),
    ("arm.R", (-0.22, 0, 1.32), (-0.25, 0, 1.02), "spine"),
    ("forearm.R", (-0.25, 0, 1.02), (-0.26, -0.08, 0.78), "arm.R"),
    ("lantern", (-0.26, -0.11, 0.76), (-0.26, -0.11, 0.46), "forearm.R"),
    ("leg.L", (0.10, 0, 0.84), (0.10, 0, 0.04), "hips"),
    ("leg.R", (-0.10, 0, 0.84), (-0.10, 0, 0.04), "hips"),
]


def build_walker():
    reset()
    rig = armature("walker_rig", WALKER_BONES)
    p = Piece("walker", default_mat="cloth")

    coat = "293241"      # deep midnight-slate woolen overcoat
    coat_in = "1d232e"   # dark lining
    scarf = "b85d38"     # warm autumn rust scarf
    scarf_hi = "d47a4c"  # scarf weave highlight
    shirt = "dfd6c5"     # cream collar
    pants = "1f2229"     # charcoal trousers
    boot = "3d261a"      # oiled leather boots
    satchel = "6e4328"   # worn leather journal satchel
    brass = "d4a34a"     # brass lantern frame & buckles
    skin = "ebd0b6"      # warm lantern-lit skin
    hair = "3b2920"      # dark chestnut hair
    hat = "2b2421"       # charcoal felt trilby
    hat_band = "8f4528"  # rust hat ribbon
    flame = "ffcb6b"     # glowing lantern glass core

    # Legs & boots
    for s, side in ((1, "L"), (-1, "R")):
        leg = f"leg.{side}"
        x = s * 0.10
        p.tube((x, 0, 0.84), (x, 0, 0.22), 0.072, pants, r2=0.056, sides=10, bone=leg)
        p.tube((x, 0, 0.24), (x, 0, 0.02), 0.062, boot, r2=0.066, sides=10, bone=leg)
        p.ball((x, -0.055, 0.048), (0.062, 0.105, 0.046), boot, seg=10, rings=6, bone=leg)

    # Flared 1915 overcoat skirt (hips) + torso (spine)
    p.tube((0, 0, 0.96), (0, 0, 0.44), 0.19, coat, r2=0.28, sides=14, cap=False, bone="hips")
    p.tube((0, 0, 0.96), (0, 0, 0.45), 0.175, coat_in, r2=0.265, sides=14, cap=False, bone="hips")
    p.torus((0, 0, 0.92), 0.195, 0.024, boot, seg=18, sides=6, bone="hips")
    p.box((0, -0.205, 0.92), (0.06, 0.025, 0.05), brass, bevel=0.008, mat="metal", bone="hips")

    # Leather chronicler satchel on left hip
    p.box((0.22, 0.02, 0.78), (0.09, 0.21, 0.19), satchel, bevel=0.02, bone="hips")
    p.box((0.265, 0.02, 0.80), (0.015, 0.045, 0.045), brass, mat="metal", bone="hips")
    p.tube((-0.14, -0.12, 1.34), (0.22, -0.05, 0.85), 0.014, satchel, sides=6, bone="spine")
    p.tube((-0.14, 0.12, 1.34), (0.22, 0.09, 0.85), 0.014, satchel, sides=6, bone="spine")

    # Upper torso, lapels, brass buttons, waistcoat
    p.tube((0, 0, 0.95), (0, 0, 1.34), 0.185, coat, r2=0.205, sides=14, bone="spine")
    p.box((0, -0.175, 1.16), (0.11, 0.05, 0.28), shirt, bone="spine")
    for s in (1, -1):
        p.blade((s * 0.08, -0.19, 1.33), (s * 0.13, -0.195, 1.04), 0.052, coat, thick=0.015, curve=0.01, bone="spine")
        for k in range(3):
            p.ball((s * 0.085, -0.205, 1.22 - k * 0.09), 0.014, brass, seg=6, rings=4, mat="metal", bone="spine")

    # Autumn wool scarf around neck with trailing drape
    p.torus((0, 0, 1.355), 0.125, 0.045, scarf, seg=18, sides=8, bone="spine")
    p.blade((0.06, -0.13, 1.35), (0.09, -0.19, 0.98), 0.058, scarf, thick=0.016, curve=0.025, bone="spine")
    p.blade((0.06, -0.135, 1.33), (0.085, -0.195, 1.06), 0.032, scarf_hi, thick=0.012, curve=0.02, bone="spine")
    p.blade((-0.05, 0.13, 1.35), (-0.09, 0.21, 1.02), 0.052, scarf, thick=0.015, curve=0.03, bone="spine")

    # Left arm (relaxed / holding a pocket notebook)
    p.ball((0.22, 0, 1.31), 0.075, coat, seg=10, rings=6, bone="spine")
    p.tube((0.22, 0, 1.31), (0.25, 0, 1.02), 0.064, coat, r2=0.056, sides=10, bone="arm.L")
    p.tube((0.25, 0, 1.02), (0.26, -0.04, 0.77), 0.054, coat, r2=0.048, sides=10, bone="forearm.L")
    p.torus((0.26, -0.04, 0.78), 0.05, 0.014, coat_in, seg=10, sides=5, bone="forearm.L")
    p.ball((0.26, -0.045, 0.73), 0.045, skin, seg=8, rings=6, bone="forearm.L")

    # Right arm (holds the glowing brass lantern)
    p.ball((-0.22, 0, 1.31), 0.075, coat, seg=10, rings=6, bone="spine")
    p.tube((-0.22, 0, 1.31), (-0.25, 0, 1.02), 0.064, coat, r2=0.056, sides=10, bone="arm.R")
    p.tube((-0.25, 0, 1.02), (-0.26, -0.08, 0.80), 0.054, coat, r2=0.048, sides=10, bone="forearm.R")
    p.torus((-0.26, -0.08, 0.81), 0.05, 0.014, coat_in, seg=10, sides=5, bone="forearm.R")
    p.ball((-0.26, -0.10, 0.76), 0.045, skin, seg=8, rings=6, bone="forearm.R")

    # Brass Oil Lantern (on dedicated `lantern` bone so it swings naturally!)
    lx, ly, lz = -0.26, -0.11, 0.74
    # Bail handle ring
    p.torus((lx, ly, lz - 0.02), 0.055, 0.008, brass, seg=14, sides=5, r=rot(math.pi * 0.5, 0, 0), mat="metal", bone="lantern")
    # Lantern cap & chimney
    p.tube((lx, ly, lz - 0.06), (lx, ly, lz - 0.11), 0.032, brass, r2=0.082, sides=10, mat="metal", bone="lantern")
    # Glowing amber glass chamber
    p.tube((lx, ly, lz - 0.11), (lx, ly, lz - 0.27), 0.062, flame, r2=0.054, sides=10, glow=True, bone="lantern")
    p.ball((lx, ly, lz - 0.19), (0.028, 0.028, 0.045), "fff2c2", seg=8, rings=6, glow=True, bone="lantern")
    # Four wrought-brass guard bars
    for k in range(4):
        a = k * math.pi * 0.5 + math.pi * 0.25
        ox, oy = math.cos(a) * 0.072, math.sin(a) * 0.072
        p.tube((lx + ox, ly + oy, lz - 0.10), (lx + ox * 0.9, ly + oy * 0.9, lz - 0.28), 0.007, brass, sides=5, mat="metal", bone="lantern")
    # Lantern base reservoir
    p.tube((lx, ly, lz - 0.27), (lx, ly, lz - 0.32), 0.078, brass, r2=0.088, sides=10, mat="metal", bone="lantern")

    # Head, stylized gentle features, hair, and 1915 felt trilby hat
    p.tube((0, 0, 1.36), (0, 0, 1.44), 0.06, skin, r2=0.055, sides=10, bone="head")
    p.ball((0, 0, 1.53), (0.125, 0.132, 0.145), skin, seg=16, rings=12, bone="head")
    # Subtle stylized eyes & brows
    for s in (1, -1):
        p.ball((s * 0.048, -0.118, 1.535), (0.017, 0.010, 0.019), "1c1a24", seg=8, rings=6, bone="head")
        p.box((s * 0.048, -0.122, 1.568), (0.042, 0.012, 0.010), hair, bone="head")
        p.ball((s * 0.125, 0.0, 1.525), (0.022, 0.024, 0.032), skin, seg=6, rings=4, bone="head")
    p.ball((0, -0.132, 1.515), (0.016, 0.022, 0.024), skin, seg=6, rings=4, bone="head")  # nose
    # Hair & trilby hat
    p.ball((0, 0.025, 1.56), (0.134, 0.134, 0.13), hair, seg=14, rings=10, bone="head")
    p.ball((0, 0.0, 1.62), (0.23, 0.26, 0.018), hat, seg=20, rings=6, r=rot(-0.08, 0, 0), bone="head")  # brim
    p.dome((0, 0.01, 1.62), (0.142, 0.16, 0.135), hat, seg=16, rings=10, r=rot(-0.08, 0, 0), bone="head")  # crown
    p.torus((0, 0.01, 1.645), 0.143, 0.014, hat_band, seg=20, sides=5, r=rot(-0.08, 0, 0) @ scale_m(1.0, 1.1, 1.0), bone="head")

    p.build(parent=rig)

    # --- Animations (24 fps) ---
    # Note: In Blender, positive rx leans spine forward (-Y), swings arms/legs back (+Y), negative rx lifts forward (-Y).

    # 1. idle (48 frames = 2.0s): soft breathing, gentle lantern sway, contemplative gaze
    action(rig, "idle", 48, {
        "spine": [(0, (0.02, 0, 0)), (24, (0.05, 0, 0.02)), (48, (0.02, 0, 0))],
        "head": [(0, (0.03, 0, -0.05)), (16, (0.01, 0, 0.06)), (34, (0.04, 0, 0.02)), (48, (0.03, 0, -0.05))],
        "arm.L": [(0, (0.04, 0, -0.06)), (24, (0.08, 0, -0.08)), (48, (0.04, 0, -0.06))],
        "forearm.L": [(0, (-0.18, 0, 0)), (24, (-0.22, 0, 0)), (48, (-0.18, 0, 0))],
        "arm.R": [(0, (-0.24, 0, 0.06)), (24, (-0.28, 0, 0.08)), (48, (-0.24, 0, 0.06))],
        "forearm.R": [(0, (-0.42, 0, 0)), (24, (-0.46, 0, 0)), (48, (-0.42, 0, 0))],
        "lantern": [(0, (0.64, 0, 0.04)), (12, (0.68, 0.06, 0.0)), (24, (0.72, 0, -0.05)), (36, (0.68, -0.06, 0.0)), (48, (0.64, 0, 0.04))],
    }, loc={
        "hips": [(0, (0, 0, 0)), (24, (0, 0, -0.012)), (48, (0, 0, 0))],
    })

    # 2. walk (24 frames = 1.0s): smooth rhythmic grave-path stroll
    action(rig, "walk", 24, {
        "hips": [(0, (0, 0, 0.06)), (12, (0, 0, -0.06)), (24, (0, 0, 0.06))],
        "spine": [(0, (0.07, 0, -0.05)), (12, (0.07, 0, 0.05)), (24, (0.07, 0, -0.05))],
        "head": [(0, (-0.02, 0, 0.03)), (12, (-0.02, 0, -0.03)), (24, (-0.02, 0, 0.03))],
        "leg.L": [(0, (-0.46, 0, 0)), (6, (0.02, 0, 0)), (12, (0.44, 0, 0)), (18, (-0.04, 0, 0)), (24, (-0.46, 0, 0))],
        "leg.R": [(0, (0.44, 0, 0)), (6, (-0.04, 0, 0)), (12, (-0.46, 0, 0)), (18, (0.02, 0, 0)), (24, (0.44, 0, 0))],
        "arm.L": [(0, (0.34, 0, -0.08)), (12, (-0.34, 0, -0.08)), (24, (0.34, 0, -0.08))],
        "forearm.L": [(0, (-0.28, 0, 0)), (12, (-0.42, 0, 0)), (24, (-0.28, 0, 0))],
        "arm.R": [(0, (-0.46, 0, 0.08)), (12, (-0.30, 0, 0.06)), (24, (-0.46, 0, 0.08))],
        "forearm.R": [(0, (-0.52, 0, 0)), (12, (-0.64, 0, 0)), (24, (-0.52, 0, 0))],
        "lantern": [(0, (0.94, 0.08, 0)), (6, (0.88, 0.0, 0.06)), (12, (0.90, -0.08, 0)), (18, (0.88, 0.0, -0.06)), (24, (0.94, 0.08, 0))],
    }, loc={
        "hips": [(0, (0, 0, 0.022)), (6, (0, 0, -0.024)), (12, (0, 0, 0.022)), (18, (0, 0, -0.024)), (24, (0, 0, 0.022))],
    })

    # 3. read (48 frames = 2.0s): lifts the brass lantern high to illuminate a carved epitaph
    action(rig, "read", 48, {
        "spine": [(0, (0.09, 0, -0.05)), (24, (0.12, 0, -0.04)), (48, (0.09, 0, -0.05))],
        "head": [(0, (0.14, 0, -0.04)), (24, (0.18, 0, 0.04)), (48, (0.14, 0, -0.04))],
        "arm.L": [(0, (-0.22, 0, -0.10)), (24, (-0.26, 0, -0.10)), (48, (-0.22, 0, -0.10))],
        "forearm.L": [(0, (-0.55, 0, 0.15)), (24, (-0.60, 0, 0.15)), (48, (-0.55, 0, 0.15))],
        "arm.R": [(0, (-0.88, 0, 0.14)), (24, (-0.94, 0, 0.12)), (48, (-0.88, 0, 0.14))],
        "forearm.R": [(0, (-0.58, 0, -0.12)), (24, (-0.54, 0, -0.10)), (48, (-0.58, 0, -0.12))],
        "lantern": [(0, (1.42, 0.04, 0)), (16, (1.46, -0.05, 0.03)), (32, (1.44, 0.05, -0.03)), (48, (1.42, 0.04, 0))],
    })

    # 4. bow (36 frames = 1.5s): respectful bow while placing a remembrance candle & flower
    action(rig, "bow", 36, {
        "spine": [(0, (0.04, 0, 0)), (14, (0.42, 0, 0)), (22, (0.40, 0, 0)), (36, (0.04, 0, 0))],
        "head": [(0, (0.04, 0, 0)), (14, (0.28, 0, 0)), (22, (0.26, 0, 0)), (36, (0.04, 0, 0))],
        "arm.L": [(0, (-0.1, 0, -0.06)), (14, (-0.85, 0, -0.12)), (22, (-0.82, 0, -0.12)), (36, (-0.1, 0, -0.06))],
        "forearm.L": [(0, (-0.2, 0, 0)), (14, (-0.25, 0, 0.1)), (22, (-0.25, 0, 0.1)), (36, (-0.2, 0, 0))],
        "arm.R": [(0, (-0.24, 0, 0.06)), (14, (-0.36, 0, 0.18)), (22, (-0.36, 0, 0.18)), (36, (-0.24, 0, 0.06))],
        "forearm.R": [(0, (-0.42, 0, 0)), (14, (-0.32, 0, 0)), (22, (-0.32, 0, 0)), (36, (-0.42, 0, 0))],
        "lantern": [(0, (0.64, 0, 0)), (14, (0.28, 0, -0.12)), (22, (0.28, 0, -0.12)), (36, (0.64, 0, 0))],
    }, loc={
        "hips": [(0, (0, 0, 0)), (14, (0, 0, -0.12)), (22, (0, 0, -0.12)), (36, (0, 0, 0))],
    })

    # 5. sit (72 frames = 3.0s): seated peacefully on a limestone cemetery bench with glowing lantern
    action(rig, "sit", 72, {
        "hips": [(0, (-0.04, 0, 0)), (36, (-0.06, 0, 0)), (72, (-0.04, 0, 0))],
        "spine": [(0, (0.06, 0, 0)), (36, (0.09, 0, 0.02)), (72, (0.06, 0, 0))],
        "head": [(0, (0.04, 0, -0.10)), (24, (0.0, 0, 0.14)), (50, (0.05, 0, 0.04)), (72, (0.04, 0, -0.10))],
        "leg.L": [(0, (-1.28, 0, -0.06)), (36, (-1.26, 0, -0.06)), (72, (-1.28, 0, -0.06))],
        "leg.R": [(0, (-1.28, 0, 0.06)), (36, (-1.30, 0, 0.06)), (72, (-1.28, 0, 0.06))],
        "arm.L": [(0, (-0.34, 0, -0.06)), (36, (-0.36, 0, -0.08)), (72, (-0.34, 0, -0.06))],
        "forearm.L": [(0, (-0.58, 0, 0.16)), (36, (-0.54, 0, 0.16)), (72, (-0.58, 0, 0.16))],
        "arm.R": [(0, (-0.38, 0, 0.12)), (36, (-0.42, 0, 0.14)), (72, (-0.38, 0, 0.12))],
        "forearm.R": [(0, (-0.54, 0, -0.08)), (36, (-0.50, 0, -0.08)), (72, (-0.54, 0, -0.08))],
        "lantern": [(0, (0.90, 0.03, 0)), (24, (0.94, -0.04, 0)), (48, (0.92, 0.04, 0)), (72, (0.90, 0.03, 0))],
    }, loc={
        "hips": [(0, (0, 0.04, -0.34)), (36, (0, 0.04, -0.35)), (72, (0, 0.04, -0.34))],
    })

    export("walker.glb", animations=True)


# ---------------------------------------------------------------------------
# 2. SPIRIT ECHO — glowing poetic wisp hovering beside tombs & guiding paths
# ---------------------------------------------------------------------------

SPIRIT_BONES = [
    ("root", (0, 0, 0), (0, 0, 0.3), None),
    ("core", (0, 0, 0.9), (0, 0, 1.35), "root"),
    ("halo", (0, 0, 1.15), (0, 0, 1.45), "core"),
]


def build_spirit():
    reset()
    rig = armature("spirit_rig", SPIRIT_BONES)
    p = Piece("spirit", default_mat="glow")

    # Luminous inner heart & tapered spectral tail
    p.ball((0, 0, 1.15), (0.11, 0.11, 0.16), "fff3d1", seg=14, rings=10, glow=True, bone="core")
    p.tube((0, 0, 1.08), (0, 0, 0.42), 0.11, "b8d8f8", r2=0.015, sides=12, glow=True, bone="core")
    # Orbiting calligraphic spirit ribbons on halo bone
    for k in range(3):
        a = k * (TAU / 3.0)
        c1 = (math.cos(a) * 0.20, math.sin(a) * 0.20, 1.24)
        c2 = (math.cos(a + 1.3) * 0.26, math.sin(a + 1.3) * 0.26, 0.78)
        p.blade(c1, c2, 0.032, "e6c88a" if k == 0 else "9ec4e8", thick=0.008, curve=0.09, glow=True, bone="halo")
    p.torus((0, 0, 1.18), 0.22, 0.010, "e6c88a", seg=20, sides=5, r=rot(0.45, 0.25, 0), glow=True, bone="halo")

    p.build(parent=rig)

    action(rig, "hover", 48, {
        "core": [(0, (0, 0, 0)), (24, (0.06, 0, 0.2)), (48, (0, 0, 0))],
        "halo": [(0, (0, 0, 0)), (24, (0.12, 0.08, math.pi)), (48, (0, 0, TAU))],
    }, loc={
        "core": [(0, (0, 0, 0)), (24, (0, 0, 0.18)), (48, (0, 0, 0))],
    })

    action(rig, "rise", 36, {
        "core": [(0, (0, 0, 0)), (18, (0, 0, math.pi)), (36, (0, 0, TAU))],
        "halo": [(0, (0, 0, 0)), (18, (0.25, 0, -math.pi)), (36, (0, 0, -TAU))],
    }, loc={
        "core": [(0, (0, 0, 0)), (18, (0, 0, 0.45)), (36, (0, 0, 0.08))],
    })

    export("spirit.glb", animations=True)


# ---------------------------------------------------------------------------
# 3. OAK HILL RAVEN — perched sentinel on gates and monuments
# ---------------------------------------------------------------------------

RAVEN_BONES = [
    ("root", (0, 0, 0), (0, 0, 0.1), None),
    ("body", (0, 0, 0.16), (0, -0.1, 0.34), "root"),
    ("head", (0, -0.09, 0.34), (0, -0.16, 0.44), "body"),
    ("wing.L", (0.07, 0.0, 0.26), (0.10, 0.18, 0.16), "body"),
    ("wing.R", (-0.07, 0.0, 0.26), (-0.10, 0.18, 0.16), "body"),
]


def build_raven():
    reset()
    rig = armature("raven_rig", RAVEN_BONES)
    p = Piece("raven", default_mat="cloth")

    feather = "181b26"
    sheen = "252b3d"
    beak = "2a282c"
    eye = "f0c264"

    # Claws
    for s in (1, -1):
        p.tube((s * 0.04, 0, 0.15), (s * 0.04, -0.01, 0.01), 0.012, beak, sides=6, bone="root")
        p.tube((s * 0.04, 0.02, 0.01), (s * 0.04, -0.05, 0.01), 0.008, beak, sides=5, bone="root")
    # Body & tail
    p.ball((0, 0.01, 0.23), (0.085, 0.145, 0.095), feather, seg=12, rings=8, r=rot(0.45, 0, 0), bone="body")
    p.blade((0, 0.11, 0.17), (0, 0.32, 0.07), 0.065, sheen, thick=0.012, curve=-0.02, bone="body")
    # Folded wings
    for s, side in ((1, "L"), (-1, "R")):
        p.ball((s * 0.075, 0.04, 0.22), (0.032, 0.14, 0.07), sheen, seg=10, rings=6, r=rot(0.35, 0, s * -0.12), bone=f"wing.{side}")
    # Head, beak & amber eyes
    p.ball((0, -0.095, 0.355), (0.058, 0.068, 0.062), feather, seg=12, rings=8, bone="head")
    p.tube((0, -0.145, 0.352), (0, -0.255, 0.335), 0.022, beak, r2=0.004, sides=6, bone="head")
    for s in (1, -1):
        p.ball((s * 0.044, -0.125, 0.368), 0.011, eye, seg=6, rings=4, glow=True, bone="head")

    p.build(parent=rig)

    action(rig, "idle", 72, {
        "body": [(0, (0, 0, 0)), (36, (0.04, 0, 0)), (72, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (16, (0.05, 0.22, 0.35)), (34, (0.05, 0.22, 0.35)), (48, (-0.04, -0.18, -0.28)), (72, (0, 0, 0))],
    })

    action(rig, "caw", 36, {
        "body": [(0, (0, 0, 0)), (10, (-0.18, 0, 0)), (22, (-0.14, 0, 0)), (36, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (10, (-0.34, 0, 0)), (22, (-0.28, 0, 0)), (36, (0, 0, 0))],
        "wing.L": [(0, (0, 0, 0)), (10, (0.1, -0.45, -0.4)), (22, (0.05, -0.2, -0.2)), (36, (0, 0, 0))],
        "wing.R": [(0, (0, 0, 0)), (10, (0.1, 0.45, 0.4)), (22, (0.05, 0.2, 0.2)), (36, (0, 0, 0))],
    })

    export("raven.glb", animations=True)


if __name__ == "__main__":
    build_walker()
    build_spirit()
    build_raven()
