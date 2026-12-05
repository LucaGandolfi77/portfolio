"""Blender-rendered characters and dialogue portraits for Scarlius.

Outputs:
- assets/chars/<id>/<clip>_<n>.webp  (300x450, transparent)
- assets/portraits/<id>_<mood>.webp  (320x320, transparent)

The character is a low-poly 3D marionette rendered as a sprite sequence.
The same rig is used for the dialogue busts, so every portrait matches the
in-room character.
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from common import (  # noqa: E402
    Piece, action, armature, assets_dir, add_area, add_point, reset,
    render_still, setup_camera, setup_render, setup_world,
)

INK = "#0c0716"
SKIN = "#f2c49a"
SKIN_WARM = "#e8a878"
HAIR_DARK = "#241833"
HAIR_BLUE = "#16c9d8"
HAIR_RED = "#c9391c"
APRON = "#3a2450"
SHIRT_THOMAS = "#8a6bff"
PANTS_THOMAS = "#211733"
SHOE = "#141020"
SHIRT_LUCA = "#0fbf9c"
PANTS_LUCA = "#0d2a3a"
SHIRT_DAVIDE = "#ffd166"
PANTS_DAVIDE = "#1d1a33"
CAP_DAVIDE = "#ff2e88"
TANK_ERCOLE = "#ff2e88"
PANTS_ERCOLE = "#3a1024"
TOWEL = "#e0b35a"
GOLD = "#e0b35a"
PINK = "#ff2e88"
CYAN = "#3dfcff"
GREEN = "#3ddc97"
WHITE = "#fff4dc"
BLACK = "#0e0912"
PHONE = "#8ef0ff"


def make_actions(rig, person):
    """Four gameplay clips plus four dialogue moods."""
    a = {}
    a["idle"] = action(rig, "idle", 4, {
        "body": [(0, (0, 0, 0)), (2, (0.025, 0, 0.018)), (4, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (2, (0.02, 0.06, 0.02)), (4, (0, 0, 0))],
        "arm.L": [(0, (0, 0, 0)), (2, (0.04, 0, 0.03)), (4, (0, 0, 0))],
        "arm.R": [(0, (0, 0, 0)), (2, (-0.04, 0, -0.03)), (4, (0, 0, 0))],
        "leg.L": [(0, (0, 0, 0)), (4, (0, 0, 0))],
        "leg.R": [(0, (0, 0, 0)), (4, (0, 0, 0))],
    })
    a["talk"] = action(rig, "talk", 4, {
        "body": [(0, (0, 0, 0)), (1, (0.04, 0, 0.01)), (2, (0, 0, -0.01)), (3, (0.02, 0, 0.01)), (4, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (1, (-0.05, 0.08, 0.04)), (2, (0.05, -0.04, -0.02)), (3, (-0.02, 0.03, 0)), (4, (0, 0, 0))],
        "arm.R": [(0, (0, 0, 0)), (1, (-0.2, 0, -0.25)), (2, (0.1, 0, 0.1)), (3, (-0.1, 0, -0.15)), (4, (0, 0, 0))],
        "arm.L": [(0, (0, 0, 0)), (2, (0.1, 0, 0.12)), (4, (0, 0, 0))],
        "mouth": [(0, (0, 0, 0)), (1, (0.1, 0, 0)), (2, (0, 0, 0)), (3, (0.06, 0, 0)), (4, (0, 0, 0))],
    }, scale={
        "mouth": [(0, (1, 1, 1)), (1, (1.25, 1, 1.35)), (2, (1, 1, 1)), (3, (1.18, 1, 1.25)), (4, (1, 1, 1))],
    })
    a["react"] = action(rig, "react", 4, {
        "body": [(0, (0, 0, 0)), (1, (-0.1, 0, 0.03)), (2, (0.12, 0, -0.02)), (3, (-0.04, 0, 0.01)), (4, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (1, (-0.12, 0.1, 0)), (2, (0.1, -0.06, 0.1)), (3, (-0.05, 0.04, -0.04)), (4, (0, 0, 0))],
        "arm.L": [(0, (0, 0, 0)), (1, (0.4, 0, 0.55)), (2, (0.6, 0, 0.3)), (4, (0, 0, 0))],
        "arm.R": [(0, (0, 0, 0)), (1, (-0.4, 0, -0.55)), (2, (-0.6, 0, -0.3)), (4, (0, 0, 0))],
    }, loc={
        "root": [(0, (0, 0, 0)), (1, (0, 0, 0.1)), (2, (0, 0, 0)), (4, (0, 0, 0))],
    })
    if person == "thomas":
        a["signature"] = action(rig, "signature", 4, {
            "body": [(0, (0, 0, 0)), (1, (-0.12, 0, 0.1)), (2, (-0.05, 0, 0.02)), (3, (-0.1, 0, 0.08)), (4, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (1, (0.08, 0.08, 0)), (2, (0.02, -0.05, 0)), (4, (0, 0, 0))],
            "arm.R": [(0, (0, 0, 0)), (1, (-0.65, 0, -0.3)), (2, (-0.15, 0, -0.1)), (3, (-0.55, 0, -0.2)), (4, (0, 0, 0))],
            "arm.L": [(0, (0, 0, 0)), (2, (0.12, 0, 0.12)), (4, (0, 0, 0))],
        })
    elif person == "luca":
        a["signature"] = action(rig, "signature", 4, {
            "body": [(0, (0, 0, 0)), (1, (0.08, 0, -0.02)), (2, (-0.06, 0, 0.03)), (3, (0.04, 0, 0)), (4, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (1, (0.06, -0.16, 0.1)), (2, (-0.04, 0.1, -0.05)), (4, (0, 0, 0))],
            "arm.R": [(0, (0, 0, 0)), (1, (-1.0, 0, -0.55)), (2, (-1.2, 0, 0.1)), (3, (-0.4, 0, -0.1)), (4, (0, 0, 0))],
            "arm.L": [(0, (0, 0, 0)), (1, (0.3, 0, 0.3)), (3, (0.1, 0, 0.1)), (4, (0, 0, 0))],
        })
    elif person == "davide":
        a["signature"] = action(rig, "signature", 4, {
            "body": [(0, (0.0, 0, 0)), (1, (0.26, 0, -0.05)), (2, (-0.16, 0, 0.1)), (3, (0.06, 0, 0)), (4, (0, 0, 0))],
            "head": [(0, (0.25, 0, 0)), (1, (-0.15, 0, 0)), (2, (0.18, 0.05, 0)), (3, (-0.04, 0, 0)), (4, (0.2, 0, 0))],
            "arm.R": [(0, (0, 0, 0)), (1, (-0.4, 0, -0.5)), (2, (-0.8, 0, 0.2)), (4, (0, 0, 0))],
            "arm.L": [(0, (0, 0, 0)), (1, (0.2, 0, 0.25)), (2, (0.6, 0, 0.3)), (4, (0, 0, 0))],
            "mouth": [(0, (0, 0, 0)), (1, (0.2, 0, 0)), (2, (0, 0, 0)), (4, (0, 0, 0))],
        }, scale={
            "mouth": [(0, (1, 1, 1)), (1, (1.3, 1, 1.5)), (2, (1, 1, 1)), (4, (1, 1, 1))],
        })
    else:
        a["signature"] = action(rig, "signature", 4, {
            "body": [(0, (0, 0, 0)), (1, (0.12, 0, 0.03)), (2, (-0.14, 0, 0)), (3, (0.08, 0, 0.02)), (4, (0, 0, 0))],
            "head": [(0, (0, 0, 0)), (1, (0.1, 0.2, 0.1)), (2, (-0.08, -0.2, -0.1)), (4, (0, 0, 0))],
            "arm.L": [(0, (0, 0, 0)), (1, (0.7, 0, 0.6)), (2, (0.2, 0, 0.2)), (3, (0.7, 0, 0.6)), (4, (0, 0, 0))],
            "arm.R": [(0, (0, 0, 0)), (1, (-0.7, 0, -0.6)), (2, (-0.2, 0, -0.2)), (3, (-0.7, 0, -0.6)), (4, (0, 0, 0))],
        })

    # Dialogue moods: neutral, happy, annoyed, shocked.
    a["portrait_neutral"] = action(rig, "portrait_neutral", 2, {
        "head": [(0, (0, 0, 0)), (2, (0, 0, 0))],
    })
    a["portrait_happy"] = action(rig, "portrait_happy", 2, {
        "head": [(0, (-0.04, 0.08, 0.06)), (2, (-0.04, 0.08, 0.06))],
        "mouth": [(0, (0, 0, 0)), (2, (0, 0, 0))],
    }, scale={
        "mouth": [(0, (1.35, 1, 1.35)), (2, (1.35, 1, 1.35))],
        "eyes": [(0, (1, 1, 1)), (2, (1, 1, 1))],
    })
    a["portrait_annoyed"] = action(rig, "portrait_annoyed", 2, {
        "head": [(0, (0.08, -0.06, -0.04)), (2, (0.08, -0.06, -0.04))],
        "mouth": [(0, (0, 0, 0)), (2, (0, 0, 0))],
    }, scale={
        "mouth": [(0, (0.9, 1, 0.65)), (2, (0.9, 1, 0.65))],
    })
    a["portrait_shock"] = action(rig, "portrait_shock", 2, {
        "head": [(0, (-0.08, 0, 0)), (2, (-0.08, 0, 0))],
        "mouth": [(0, (0, 0, 0)), (2, (0, 0, 0))],
    }, scale={
        "mouth": [(0, (1.15, 1, 1.7)), (2, (1.15, 1, 1.7))],
        "eyes": [(0, (1.2, 1.2, 1.2)), (2, (1.2, 1.2, 1.2))],
    })
    return a


def add_character_geometry(piece, person):
    """Build a friendly low-poly bar regular in local Z-up space."""
    # Shoes and legs
    for sx, bone in ((-1, "leg.L"), (1, "leg.R")):
        piece.ball((sx * 0.11, -0.01, 0.08), (0.12, 0.18, 0.08), SHOE,
                   seg=12, rings=6, bone=bone)
        piece.tube((sx * 0.1, 0, 0.12), (sx * 0.1, 0, 0.48), 0.085, PANTS_THOMAS if person == "thomas" else
                   PANTS_LUCA if person == "luca" else PANTS_DAVIDE if person == "davide" else PANTS_ERCOLE,
                   sides=10, bone=bone)
    # Torso
    shirt = SHIRT_THOMAS if person == "thomas" else SHIRT_LUCA if person == "luca" else SHIRT_DAVIDE if person == "davide" else TANK_ERCOLE
    piece.ball((0, 0, 0.74), (0.28, 0.22, 0.34), shirt, seg=18, rings=10, bone="body")
    if person == "thomas":
        piece.box((0, -0.2, 0.72), (0.36, 0.04, 0.5), APRON, bevel=0.02, bone="body")
        piece.box((0, -0.22, 0.5), (0.32, 0.02, 0.2), "#5a4478", bevel=0.01, bone="body")
        piece.torus((0, 0, 0.5), 0.1, 0.018, GOLD, seg=12, sides=5, r=None, bone="body", mat="metal")
    elif person == "luca":
        piece.box((0, -0.2, 0.75), (0.26, 0.03, 0.35), "#0b6b80", bevel=0.02, bone="body")
        piece.tube((0, -0.22, 0.86), (0, -0.22, 0.62), 0.02, GOLD, sides=4, bone="body", mat="metal")
    elif person == "davide":
        piece.box((0, -0.2, 0.72), (0.4, 0.04, 0.2), "#c4901f", bevel=0.02, bone="body")
        piece.tube((0, -0.22, 0.9), (0, -0.22, 0.55), 0.018, WHITE, sides=4, bone="body")
    else:
        piece.torus((0, -0.02, 0.96), 0.16, 0.035, TOWEL, seg=16, sides=6, r=None, bone="body", mat="cloth")
        piece.box((0, 0.16, 0.73), (0.28, 0.04, 0.35), TOWEL, bevel=0.025, bone="body")
    # Arms
    for sx, bone in ((-1, "arm.L"), (1, "arm.R")):
        piece.ball((sx * 0.3, 0, 0.9), (0.12, 0.14, 0.12), shirt if person != "ercole" else skin_for(person),
                   seg=14, rings=8, bone=bone)
        piece.tube((sx * 0.32, 0, 0.86), (sx * 0.4, -0.01, 0.57), 0.075, shirt,
                   r2=0.06, sides=9, bone=bone)
        piece.ball((sx * 0.41, -0.02, 0.54), (0.08, 0.08, 0.09), skin_for(person),
                   seg=12, rings=7, bone=bone)
    # Neck and head
    piece.tube((0, 0, 0.98), (0, 0, 1.1), 0.1, skin_for(person), sides=10, bone="body")
    piece.ball((0, -0.01, 1.28), (0.25, 0.23, 0.26), skin_for(person),
               seg=20, rings=12, bone="head")
    # Ears
    for sx in (-1, 1):
        piece.ball((sx * 0.24, -0.01, 1.28), (0.05, 0.04, 0.08), skin_for(person),
                   seg=10, rings=6, bone="head")
    add_hair(piece, person)
    # Face: eyes, brows, nose, mouth
    for sx in (-1, 1):
        piece.ball((sx * 0.095, -0.205, 1.305), (0.078, 0.028, 0.083), WHITE,
                   seg=14, rings=8, bone="eyes")
        piece.ball((sx * 0.095, -0.231, 1.305), (0.036, 0.014, 0.043), BLACK,
                   seg=10, rings=6, bone="eyes")
        piece.ball((sx * 0.095, -0.243, 1.312), (0.013, 0.006, 0.013), GOLD,
                   seg=6, rings=4, bone="eyes", mat="glow")
        piece.box((sx * 0.1, -0.228, 1.382), (0.13, 0.016, 0.024), hair_for(person),
                  bevel=0.005, bone="head", r=None)
    piece.tube((0, -0.19, 1.26), (0, -0.26, 1.23), 0.035, skin_for(person), r2=0.02, sides=6, bone="head")
    piece.box((0, -0.225, 1.145), (0.095, 0.02, 0.022), "#6a2630", bevel=0.008, bone="mouth")
    # Character-specific face and prop details
    if person == "thomas":
        for sx in (-1, 1):
            piece.torus((sx * 0.095, -0.245, 1.305), 0.085, 0.009, GOLD, seg=16, sides=4,
                        r=rot_x(), bone="head", mat="metal")
        piece.tube((-0.02, -0.25, 1.305), (0.02, -0.25, 1.305), 0.006, GOLD,
                   sides=4, bone="head", mat="metal")
        piece.box((0, -0.2, 0.86), (0.3, 0.03, 0.04), "#5a4478", bevel=0.01, bone="body")
        # Rag in the left hand
        piece.ball((-0.43, -0.05, 0.52), (0.08, 0.04, 0.14), "#d9c18f", seg=8, rings=5, bone="arm.L")
    elif person == "luca":
        # Bottle in the right hand
        piece.tube((0.44, -0.02, 0.5), (0.44, -0.02, 0.74), 0.045, GREEN, sides=8, bone="arm.R")
        piece.tube((0.44, -0.02, 0.74), (0.44, -0.02, 0.82), 0.02, GREEN, sides=6, bone="arm.R")
        piece.tube((0.44, -0.02, 0.8), (0.44, -0.02, 0.84), 0.023, GOLD, sides=6, bone="arm.R", mat="metal")
        piece.torus((0.44, -0.02, 0.6), 0.045, 0.01, CYAN, seg=10, sides=4, r=None, bone="arm.R", mat="glow")
    elif person == "davide":
        piece.dome((0, 0, 1.38), (0.27, 0.25, 0.16), CAP_DAVIDE, cut=0.02, seg=18, rings=9, bone="head")
        piece.box((0, -0.25, 1.41), (0.46, 0.18, 0.035), CAP_DAVIDE, bevel=0.015, bone="head")
        # Phone in left hand
        piece.box((-0.44, -0.03, 0.6), (0.08, 0.02, 0.14), WHITE, bevel=0.01, bone="arm.L")
        piece.box((-0.44, -0.045, 0.61), (0.06, 0.01, 0.1), PHONE, bone="arm.L", mat="glow")
    else:
        # Headphones and beard
        piece.torus((0, 0, 1.32), 0.27, 0.035, BLACK, seg=18, sides=6,
                    r=rot_x(), bone="head", mat="metal")
        for sx in (-1, 1):
            piece.ball((sx * 0.26, -0.01, 1.28), (0.07, 0.06, 0.12), BLACK,
                       seg=10, rings=6, bone="head", mat="metal")
        piece.ball((0, -0.19, 1.1), (0.2, 0.055, 0.13), HAIR_RED, seg=14, rings=8, bone="head")
        piece.ball((0, -0.245, 1.13), (0.085, 0.018, 0.026), "#6a2630", seg=10, rings=6, bone="mouth")
        # Towel over shoulder
        piece.box((0.2, 0.0, 0.98), (0.08, 0.3, 0.38), TOWEL, bevel=0.02, bone="body")


def rot_x():
    from mathutils import Euler
    return Euler((math.pi / 2, 0, 0)).to_matrix().to_4x4()


def skin_for(person):
    return SKIN_WARM if person == "davide" else SKIN


def hair_for(person):
    return HAIR_BLUE if person == "luca" else HAIR_RED if person == "ercole" else HAIR_DARK


def add_hair(piece, person):
    hair = hair_for(person)
    if person == "davide":
        # Cap is built separately; a small dark hairline peeks out.
        piece.box((0, -0.2, 1.36), (0.34, 0.03, 0.035), HAIR_DARK, bevel=0.008, bone="head")
        return
    if person == "luca":
        piece.dome((0, 0, 1.33), (0.27, 0.25, 0.23), hair, cut=0.12, seg=18, rings=9, bone="head")
        piece.tube((0.01, 0.02, 1.5), (0.03, 0.05, 1.62), 0.075, hair, r2=0.008, sides=6, bone="head")
        piece.box((-0.02, -0.22, 1.4), (0.3, 0.035, 0.06), hair, bevel=0.025, bone="head")
        return
    if person == "ercole":
        piece.dome((0, 0, 1.32), (0.29, 0.27, 0.22), hair, cut=0.08, seg=18, rings=9, bone="head")
        for i in range(7):
            a = -1.1 + i * 0.36
            piece.tube((math.sin(a) * 0.16, 0.0, 1.45),
                       (math.sin(a) * 0.23, 0.03, 1.58 + (i % 2) * 0.04),
                       0.055, hair, r2=0.006, sides=5, bone="head")
        piece.box((0, -0.22, 1.38), (0.4, 0.04, 0.06), hair, bevel=0.02, bone="head")
        return
    # Thomas: side-parted dark hair, fringe over the forehead.
    piece.dome((0, 0, 1.32), (0.27, 0.25, 0.22), hair, cut=0.1, seg=18, rings=9, bone="head")
    piece.box((-0.05, -0.215, 1.39), (0.32, 0.035, 0.07), hair, bevel=0.025, bone="head")
    piece.ball((-0.14, -0.15, 1.4), (0.11, 0.07, 0.06), hair, seg=10, rings=6, bone="head")

def build_character(person):
    reset()
    setup_world(INK, 0.22)
    setup_camera((1.1, -7.0, 1.35), (0, 0, 0.84), ortho_scale=1.5)
    add_area("Key", (-2.2, -3.0, 3.0), 380, "#ffd8a0", size=3.0, target=(0, 0, 1.0))
    add_area("Fill", (2.2, -2.0, 2.0), 180, CYAN, size=2.2, target=(0, 0, 1.0))
    add_area("Rim", (0.2, 2.0, 2.7), 260, PINK, size=2.2, target=(0, 0, 1.0))
    add_point("FaceGlow", (0.0, -1.2, 1.6), 45, "#ffe0b0", radius=0.5)

    rig = armature(person.capitalize() + "Rig", [
        ("root", (0, 0, 0), (0, 0, 0.1), None),
        ("body", (0, 0, 0.1), (0, 0, 0.9), "root"),
        ("head", (0, 0, 0.9), (0, 0, 1.5), "body"),
        ("eyes", (0, -0.1, 1.3), (0, -0.2, 1.3), "head"),
        ("mouth", (0, -0.12, 1.16), (0, -0.2, 1.16), "head"),
        ("arm.L", (-0.22, 0, 0.9), (-0.4, 0, 0.55), "body"),
        ("arm.R", (0.22, 0, 0.9), (0.4, 0, 0.55), "body"),
        ("leg.L", (-0.1, 0, 0.45), (-0.1, 0, 0.05), "root"),
        ("leg.R", (0.1, 0, 0.45), (0.1, 0, 0.05), "root"),
    ])
    piece = Piece(person + "Mesh", "cloth")
    add_character_geometry(piece, person)
    piece.build(parent=rig, name=person + "Mesh")
    actions = make_actions(rig, person)

    char_dir = assets_dir("chars", person)
    setup_render(300, 450, transparent=True, quality=90, samples=16)
    rig.animation_data_create()
    for clip in ("idle", "talk", "react", "signature"):
        rig.animation_data.action = actions[clip]
        for i in range(4):
            bpy.context.scene.frame_set(i)
            render_still(os.path.join(char_dir, f"{clip}_{i}.webp"))

    # Close-up dialogue busts
    setup_camera((0.45, -6.0, 1.36), (0, 0, 1.28), ortho_scale=0.72)
    setup_render(320, 320, transparent=True, quality=90, samples=16)
    bpy.context.scene.frame_set(0)
    for mood in ("neutral", "happy", "annoyed", "shock"):
        rig.animation_data.action = actions["portrait_" + mood]
        bpy.context.scene.frame_set(0)
        render_still(os.path.join(assets_dir("portraits"), f"{person}_{mood}.webp"))
    rig.animation_data.action = None
    print("Rendered character", person)


def main():
    for person in ("thomas", "luca", "davide", "ercole"):
        build_character(person)


if __name__ == "__main__":
    main()
