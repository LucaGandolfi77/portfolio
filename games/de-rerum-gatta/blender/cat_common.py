"""The cats of De Rerum Gatta — one shared rig, eighteen palettes, one cozy soul.

Every cat is built from soft primitives and vertex colours, weighted to a small
expressive armature. The Gatta Filosofa carries the full acting set; the other
seventeen cats share the core clips (idle, purr, blink, happy, curious, sleep,
sit) so the garden can fill with them without melting a phone.

Run:
  blender -b --factory-startup --python-exit-code 1 -P blender/build_gatta.py -- models
  blender -b --factory-startup --python-exit-code 1 -P blender/build_cats.py -- models/cats
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from common import Piece, action, armature, export, reset, rot, TAU  # noqa: E402

# Blender Z-up; cats face -Y. glTF turns this into Three.js Y-up facing +Z.
CAT_BONES = [
    ("root", (0, 0, 0), (0, 0, 0.10), None),
    ("hips", (0, 0, 0.25), (0, 0, 0.38), "root"),
    ("spine", (0, 0, 0.38), (0, 0, 0.50), "hips"),
    ("chest", (0, 0, 0.50), (0, -0.02, 0.58), "spine"),
    ("neck", (0, -0.04, 0.56), (0, -0.08, 0.64), "chest"),
    ("head", (0, -0.08, 0.64), (0, -0.10, 0.80), "neck"),
    ("ear.L", (0.10, -0.04, 0.78), (0.15, -0.01, 0.91), "head"),
    ("ear.R", (-0.10, -0.04, 0.78), (-0.15, -0.01, 0.91), "head"),
    ("jaw", (0, -0.18, 0.63), (0, -0.30, 0.61), "head"),
    ("eye.L", (0.07, -0.19, 0.72), (0.07, -0.27, 0.72), "head"),
    ("eye.R", (-0.07, -0.19, 0.72), (-0.07, -0.27, 0.72), "head"),
    ("tail.1", (0, 0.20, 0.34), (0, 0.32, 0.40), "hips"),
    ("tail.2", (0, 0.32, 0.40), (0, 0.43, 0.46), "tail.1"),
    ("tail.3", (0, 0.43, 0.46), (0, 0.52, 0.40), "tail.2"),
    ("tail.4", (0, 0.52, 0.40), (0, 0.50, 0.28), "tail.3"),
    ("leg.FL", (0.12, -0.14, 0.28), (0.12, -0.16, 0.04), "spine"),
    ("leg.FR", (-0.12, -0.14, 0.28), (-0.12, -0.16, 0.04), "spine"),
    ("leg.BL", (0.14, 0.10, 0.28), (0.14, 0.12, 0.04), "hips"),
    ("leg.BR", (-0.14, 0.10, 0.28), (-0.14, 0.12, 0.04), "hips"),
]


# ---------------------------------------------------------------------------
# Palettes and personalities
# ---------------------------------------------------------------------------

GATTA = {
    "id": "gatta", "name": "La Gatta Filosofa",
    "fur": "f1e4cc", "belly": "fff8ea", "mark": "d8c3a1",
    "eyeL": "6f9e6f", "eyeR": "6f9e6f", "nose": "d98c9c", "ear": "e7b4bd",
    "neck": "scarf", "neckColor": "9db89b", "acc": "moon",
    "shape": (1.08, 1.0, 0.98), "socks": True, "tabby": False, "patch": False, "fluff": True,
}

CATS = [
    {"id": "fibonacci", "name": "Felicetto Fibonacci", "fur": "d99a5b", "belly": "f6e5c8", "mark": "b97842", "eyeL": "6f8f58", "eyeR": "6f8f58", "nose": "c97d8a", "ear": "e5aeb4", "neck": "collar", "neckColor": "d4a853", "acc": "glasses", "shape": (1.10, 1.02, 0.94), "socks": True, "tabby": True, "patch": False, "fluff": False},
    {"id": "pitagora", "name": "Micetto Pitagora", "fur": "f2e8db", "belly": "fffaf0", "mark": "c98b54", "eyeL": "5e9db8", "eyeR": "5e9db8", "nose": "d98c9c", "ear": "e7b4bd", "neck": "bow", "neckColor": "e8a0b4", "acc": "lyre", "shape": (0.96, 1.0, 1.04), "socks": False, "tabby": False, "patch": True, "fluff": True},
    {"id": "euclide", "name": "Micio Euclide", "fur": "a9b6c4", "belly": "dfe5ea", "mark": "7a8b9e", "eyeL": "6f9e6f", "eyeR": "6f9e6f", "nose": "c98b9a", "ear": "c9aab4", "neck": "collar", "neckColor": "b8a7d8", "acc": "compass", "shape": (0.94, 1.0, 1.02), "socks": True, "tabby": False, "patch": False, "fluff": False},
    {"id": "calcolo", "name": "Micetto Leibniz", "fur": "35333b", "belly": "f1ece2", "mark": "e8dfd0", "eyeL": "b7c96b", "eyeR": "b7c96b", "nose": "c9808e", "ear": "b98c98", "neck": "collar", "neckColor": "f1ece2", "acc": "quill", "shape": (0.94, 1.0, 1.08), "socks": True, "tabby": False, "patch": False, "fluff": False},
    {"id": "statistica", "name": "Micia Gauss", "fur": "b9a99a", "belly": "efe4d6", "mark": "8a7768", "eyeL": "5e8fb8", "eyeR": "5e8fb8", "nose": "c98b9a", "ear": "d0adb4", "neck": "collar", "neckColor": "9db89b", "acc": "notebook", "shape": (1.02, 1.0, 0.98), "socks": False, "tabby": True, "patch": False, "fluff": False},
    {"id": "galilea", "name": "Gatta Galilea", "fur": "f0dfc8", "belly": "fff8ea", "mark": "c08048", "eyeL": "d8a953", "eyeR": "d8a953", "nose": "d98c9c", "ear": "e7b4bd", "neck": "collar", "neckColor": "e8a0b4", "acc": "pendulum", "shape": (0.98, 1.0, 1.02), "socks": True, "tabby": False, "patch": True, "fluff": False},
    {"id": "newton", "name": "Micio Newton", "fur": "e08a4e", "belly": "f6dfc4", "mark": "b86434", "eyeL": "6f8f58", "eyeR": "6f8f58", "nose": "c97d8a", "ear": "e5aeb4", "neck": "collar", "neckColor": "b05268", "acc": "apple", "shape": (1.06, 1.0, 0.96), "socks": False, "tabby": True, "patch": False, "fluff": False},
    {"id": "keplero", "name": "Micio Keplero", "fur": "3f4357", "belly": "e8e4d8", "mark": "d4a853", "eyeL": "d8a953", "eyeR": "d8a953", "nose": "c9808e", "ear": "b98c98", "neck": "collar", "neckColor": "d4a853", "acc": "star", "shape": (0.94, 1.0, 1.06), "socks": True, "tabby": False, "patch": False, "fluff": True},
    {"id": "maxwell", "name": "Micio Maxwell", "fur": "2d2b35", "belly": "f1ece2", "mark": "b8a7d8", "eyeL": "5e9db8", "eyeR": "8fb36b", "nose": "c9808e", "ear": "b98c98", "neck": "collar", "neckColor": "d8d0e8", "acc": "prism", "shape": (0.96, 1.0, 1.04), "socks": True, "tabby": False, "patch": False, "fluff": True},
    {"id": "faraday", "name": "Micio Faraday", "fur": "8c6448", "belly": "e8d6bd", "mark": "5e412f", "eyeL": "d8a953", "eyeR": "d8a953", "nose": "c97d8a", "ear": "d0adb4", "neck": "collar", "neckColor": "c47a5a", "acc": "magnet", "shape": (1.02, 1.0, 1.0), "socks": True, "tabby": True, "patch": False, "fluff": False},
    {"id": "schrodinger", "name": "Micia Schrödinger", "fur": "5a5868", "belly": "f1ece2", "mark": "2d2b35", "eyeL": "9db86f", "eyeR": "9db86f", "nose": "c9808e", "ear": "b98c98", "neck": "collar", "neckColor": "b8a7d8", "acc": "box", "shape": (1.02, 1.0, 0.96), "socks": True, "tabby": False, "patch": True, "fluff": True},
    {"id": "eratostene", "name": "Gatta Eratostene", "fur": "c9a77a", "belly": "f1e2c8", "mark": "a37b4f", "eyeL": "6f8f58", "eyeR": "6f8f58", "nose": "c97d8a", "ear": "d8b0a8", "neck": "collar", "neckColor": "d4a853", "acc": "sunhat", "shape": (1.0, 1.0, 1.0), "socks": False, "tabby": True, "patch": False, "fluff": False},
    {"id": "pascal", "name": "Gatta Pascal", "fur": "e8ded0", "belly": "fffaf0", "mark": "4a4452", "eyeL": "d8a953", "eyeR": "d8a953", "nose": "d98c9c", "ear": "e7b4bd", "neck": "bow", "neckColor": "b05268", "acc": "dice", "shape": (1.02, 1.0, 1.0), "socks": True, "tabby": False, "patch": True, "fluff": True},
    {"id": "termodinamica", "name": "Gatto Clausius", "fur": "e5e9ed", "belly": "ffffff", "mark": "b9c9d6", "eyeL": "6e9ec4", "eyeR": "6e9ec4", "nose": "c98b9a", "ear": "d0c0c8", "neck": "scarf", "neckColor": "b9c9d6", "acc": "icicle", "shape": (0.98, 1.0, 1.02), "socks": True, "tabby": False, "patch": False, "fluff": True},
    {"id": "archimede", "name": "Gatto Archimede", "fur": "9aa7b0", "belly": "e8eef2", "mark": "6e7f8c", "eyeL": "5e9db8", "eyeR": "5e9db8", "nose": "c98b9a", "ear": "d0b4bc", "neck": "collar", "neckColor": "7fb3a8", "acc": "lily", "shape": (1.10, 1.04, 0.94), "socks": True, "tabby": False, "patch": False, "fluff": False},
    {"id": "einstein", "name": "Gatto Einstein", "fur": "a8a49c", "belly": "e8e4dc", "mark": "f1ece2", "eyeL": "8c6b4a", "eyeR": "8c6b4a", "nose": "c98b9a", "ear": "d0b4bc", "neck": "scarf", "neckColor": "c47a5a", "acc": "clock", "shape": (1.0, 1.0, 1.0), "socks": False, "tabby": False, "patch": False, "fluff": True},
    {"id": "lorenz", "name": "Micio Lorenz", "fur": "6e5a48", "belly": "e8dcc8", "mark": "d4a853", "eyeL": "8fb36b", "eyeR": "8fb36b", "nose": "c97d8a", "ear": "d0adb4", "neck": "collar", "neckColor": "7fb3c4", "acc": "butterfly", "shape": (0.94, 1.0, 1.06), "socks": True, "tabby": True, "patch": False, "fluff": False},
]


# ---------------------------------------------------------------------------
# Mesh construction
# ---------------------------------------------------------------------------

def _acc(p, cfg):
    """A signature little object, always readable at portrait distance."""
    acc = cfg.get("acc")
    head, chest = "head", "chest"
    metal = "d4a853"
    if acc == "glasses":
        for s in (1, -1):
            p.torus((s * 0.075, -0.248, 0.735), 0.042, 0.006, metal, seg=12, sides=4,
                    r=rot(math.pi * 0.5, 0, 0), mat="glow", bone=head)
        p.box((0, -0.252, 0.735), (0.055, 0.008, 0.008), metal, mat="glow", bone=head)
    elif acc == "lyre":
        p.torus((0, -0.19, 0.54), 0.055, 0.007, metal, seg=14, sides=4,
                arc=math.pi * 1.25, r=rot(math.pi * 0.5, 0, 0), mat="glow", bone=chest)
        for x in (-0.028, 0, 0.028):
            p.tube((x, -0.195, 0.49), (x, -0.195, 0.58), 0.003, "f1e2c8", sides=4, bone=chest)
    elif acc == "compass":
        p.tube((0, -0.20, 0.56), (-0.05, -0.20, 0.48), 0.006, metal, sides=4, mat="glow", bone=chest)
        p.tube((0, -0.20, 0.56), (0.05, -0.20, 0.48), 0.006, metal, sides=4, mat="glow", bone=chest)
        p.ball((0, -0.20, 0.56), 0.012, metal, seg=8, rings=5, mat="glow", bone=chest)
    elif acc == "quill":
        p.blade((0.10, -0.02, 0.80), (0.22, -0.04, 0.96), 0.038, "f1ece2", thick=0.006, curve=0.03, bone=head)
        p.tube((0.10, -0.02, 0.80), (0.18, -0.03, 0.90), 0.004, metal, sides=4, mat="glow", bone=head)
    elif acc == "notebook":
        p.box((0, -0.195, 0.53), (0.07, 0.018, 0.09), "f1ece2", bevel=0.006, bone=chest)
        p.box((0.026, -0.207, 0.53), (0.008, 0.005, 0.09), "b05268", bone=chest)
    elif acc == "pendulum":
        p.tube((0, -0.19, 0.56), (0, -0.19, 0.44), 0.004, metal, sides=4, mat="glow", bone=chest)
        p.ball((0, -0.19, 0.42), 0.025, metal, seg=10, rings=6, mat="glow", bone=chest)
    elif acc == "apple":
        p.ball((0.12, -0.02, 0.87), (0.042, 0.038, 0.042), "c94f42", seg=10, rings=7, bone=head)
        p.blade((0.13, -0.03, 0.90), (0.18, -0.05, 0.96), 0.026, "6f8f58", thick=0.005, bone=head)
    elif acc == "star":
        p.star((0, -0.195, 0.55), 0.045, 0.008, metal, points=5, mat="glow", bone=chest)
    elif acc == "prism":
        p.tube((0, -0.19, 0.50), (0, -0.19, 0.59), 0.032, "d8c7f0", r2=0.032, sides=3,
               glow=True, bone=chest)
        p.ball((0, -0.19, 0.55), 0.012, "fff2c2", seg=6, rings=4, glow=True, bone=chest)
    elif acc == "magnet":
        p.box((-0.022, -0.20, 0.54), (0.018, 0.02, 0.075), "c94f42", bevel=0.004, bone=chest)
        p.box((0.022, -0.20, 0.54), (0.018, 0.02, 0.075), "5e7fb8", bevel=0.004, bone=chest)
        p.box((0, -0.20, 0.58), (0.062, 0.02, 0.018), "d4a853", bevel=0.004, mat="glow", bone=chest)
    elif acc == "box":
        p.box((0, -0.20, 0.53), (0.065, 0.035, 0.065), "b8a7d8", bevel=0.01, bone=chest)
        p.box((0, -0.22, 0.53), (0.012, 0.006, 0.025), "d4a853", mat="glow", bone=chest)
    elif acc == "sunhat":
        p.torus((0, -0.01, 0.84), 0.24, 0.012, "d4b06a", seg=20, sides=5, bone=head)
        p.dome((0, 0.0, 0.84), (0.15, 0.15, 0.10), "d4b06a", seg=14, rings=7, bone=head)
        p.torus((0, 0.0, 0.86), 0.15, 0.01, "b05268", seg=18, sides=4, bone=head)
    elif acc == "dice":
        p.box((0, -0.20, 0.53), (0.05, 0.05, 0.05), "f1ece2", bevel=0.008, bone=chest)
        for x, z in ((-0.012, 0.545), (0.012, 0.545), (0, 0.515)):
            p.ball((x, -0.228, z), 0.006, "35333b", seg=6, rings=4, bone=chest)
    elif acc == "icicle":
        p.tube((0, -0.20, 0.58), (0, -0.20, 0.46), 0.022, "cfe8ff", r2=0.002, sides=6,
               glow=True, bone=chest)
    elif acc == "lily":
        for i in range(5):
            a = TAU * i / 5
            p.petal((math.cos(a) * 0.045, -0.205, 0.53 + math.sin(a) * 0.018),
                    (0.035, 0.018, 0.05), "f4b8c8", r=rot(0, 0, a), bone=chest)
        p.ball((0, -0.21, 0.53), 0.018, "f2d49b", seg=8, rings=5, mat="glow", bone=chest)
    elif acc == "clock":
        p.tube((0, -0.20, 0.54), (0, -0.23, 0.54), 0.05, metal, r2=0.05, sides=16,
               mat="glow", bone=chest)
        p.box((0, -0.235, 0.54), (0.006, 0.004, 0.036), "4a4452", bone=chest)
        p.box((0.018, -0.235, 0.54), (0.036, 0.004, 0.006), "4a4452", bone=chest)
    elif acc == "butterfly":
        for s in (1, -1):
            p.petal((s * 0.06, -0.02, 0.88), (0.045, 0.018, 0.06), "b8a7d8",
                    r=rot(0.2, 0, s * 0.5), bone=head)
            p.petal((s * 0.045, -0.035, 0.85), (0.03, 0.012, 0.04), "e8a0b4",
                    r=rot(0.2, 0, s * 0.5), bone=head)
        p.tube((0, -0.04, 0.86), (0, -0.08, 0.86), 0.006, "4a4452", sides=4, bone=head)
    elif acc == "moon":
        p.torus((0, -0.195, 0.54), 0.042, 0.007, metal, seg=14, sides=4,
                arc=math.pi * 1.55, r=rot(math.pi * 0.5, 0, 0.3), mat="glow", bone=chest)


def build_cat(cfg, filename, full=False):
    reset()
    rig = armature("cat_rig", CAT_BONES)
    p = Piece("cat_" + cfg["id"], default_mat="fur")

    fur = cfg["fur"]
    belly = cfg["belly"]
    mark = cfg["mark"]
    eye_l = cfg.get("eyeL", "6f8f58")
    eye_r = cfg.get("eyeR", eye_l)
    nose = cfg.get("nose", "d98c9c")
    ear = cfg.get("ear", "e7b4bd")
    neck_color = cfg.get("neckColor", "d4a853")
    sx, sy, sz = cfg.get("shape", (1.0, 1.0, 1.0))
    socks = cfg.get("socks", False)
    tabby = cfg.get("tabby", False)
    patch = cfg.get("patch", False)
    fluff = cfg.get("fluff", False)

    # Body and chest
    p.ball((0, 0, 0.34), (0.20 * sx, 0.26 * sy, 0.20 * sz), fur, seg=16, rings=10, bone="spine")
    p.ball((0, -0.06, 0.47), (0.18 * sx, 0.17 * sy, 0.15 * sz), fur, seg=14, rings=9, bone="chest")
    p.ball((0, -0.145, 0.37), (0.115, 0.045, 0.13), belly, seg=12, rings=8, bone="spine")
    if fluff:
        p.ball((0, -0.18, 0.45), (0.10, 0.035, 0.08), belly, seg=10, rings=6, bone="chest")
        p.ball((0, -0.02, 0.50), (0.06, 0.03, 0.06), belly, seg=8, rings=5, bone="chest")

    # Head, muzzle, nose, cheeks and mouth
    p.ball((0, -0.08, 0.70), (0.185, 0.175, 0.155), fur, seg=18, rings=12, bone="head")
    p.ball((0, -0.225, 0.675), (0.085, 0.055, 0.055), belly, seg=12, rings=8, bone="head")
    p.ball((0, -0.278, 0.692), (0.022, 0.016, 0.013), nose, seg=8, rings=5, bone="head")
    p.ball((0, -0.285, 0.665), (0.012, 0.008, 0.006), "7a5450", seg=6, rings=4, bone="jaw")
    for s in (1, -1):
        p.ball((s * 0.112, -0.205, 0.675), (0.032, 0.022, 0.022), nose, seg=7, rings=5, bone="head")
        # eyes: white/iris, pupil, highlight
        p.ball((s * 0.075, -0.232, 0.735), (0.035, 0.025, 0.038), eye_l if s > 0 else eye_r,
               seg=12, rings=8, bone="eye.L" if s > 0 else "eye.R")
        p.ball((s * 0.075, -0.255, 0.735), (0.015, 0.010, 0.020), "2d2b35",
               seg=8, rings=5, bone="eye.L" if s > 0 else "eye.R")
        p.ball((s * 0.083, -0.263, 0.744), 0.006, "fff8ea",
               seg=6, rings=4, glow=True, bone="eye.L" if s > 0 else "eye.R")

    # Ears (triangular cones with pink inner ear) and head patch
    for s, side in ((1, "L"), (-1, "R")):
        p.tube((s * 0.10, -0.04, 0.785), (s * 0.155, -0.005, 0.91), 0.055, fur,
               r2=0.006, sides=4, bone=f"ear.{side}")
        p.tube((s * 0.10, -0.045, 0.79), (s * 0.145, -0.008, 0.895), 0.030, ear,
               r2=0.004, sides=4, bone=f"ear.{side}")
    if patch:
        p.ball((0.055, -0.02, 0.79), (0.075, 0.06, 0.035), mark, seg=10, rings=6, bone="head")
        p.ball((-0.12, -0.04, 0.72), (0.045, 0.04, 0.035), mark, seg=8, rings=5, bone="head")

    # Whiskers
    for s in (1, -1):
        for dz, dx in ((0.00, 0.20), (0.012, 0.18), (-0.012, 0.18)):
            p.tube((s * 0.065, -0.265, 0.675 + dz), (s * dx, -0.285, 0.675 + dz * 1.8),
                   0.0035, "4a4452", sides=3, bone="head")

    # Legs and paws (socks optional)
    paw = belly if socks else fur
    for s, front, back in ((1, "L", None), (-1, "R", None)):
        p.tube((s * 0.12, -0.13, 0.30), (s * 0.12, -0.15, 0.08), 0.045, fur,
               r2=0.040, sides=8, bone=f"leg.F{front}")
        p.ball((s * 0.12, -0.17, 0.06), (0.055, 0.075, 0.035), paw, seg=10, rings=6, bone=f"leg.F{front}")
        p.tube((s * 0.14, 0.10, 0.30), (s * 0.14, 0.12, 0.08), 0.055, fur,
               r2=0.048, sides=8, bone=f"leg.B{front}")
        p.ball((s * 0.14, 0.14, 0.06), (0.06, 0.08, 0.038), paw, seg=10, rings=6, bone=f"leg.B{front}")

    # Tail: four tapered segments, optionally striped and tipped
    tail_pts = [(0, 0.20, 0.34), (0, 0.32, 0.40), (0, 0.43, 0.46), (0, 0.52, 0.40), (0, 0.50, 0.28)]
    tail_radii = [0.045, 0.036, 0.028, 0.018, 0.010]
    for i in range(4):
        c = mark if (tabby and i % 2 == 1) else fur
        p.tube(tail_pts[i], tail_pts[i + 1], tail_radii[i], c,
               r2=tail_radii[i + 1], sides=8, bone=f"tail.{i + 1}")
    p.ball(tail_pts[-1], 0.022, mark if (tabby or cfg.get("tailTip", False)) else fur,
           seg=8, rings=5, bone="tail.4")

    # Neck decoration: scarf, collar or bow
    if cfg.get("neck") == "scarf":
        p.torus((0, -0.03, 0.585), 0.125, 0.030, neck_color, seg=18, sides=6, bone="chest")
        p.blade((0.06, -0.145, 0.565), (0.09, -0.19, 0.40), 0.050, neck_color, thick=0.012, curve=0.02, bone="chest")
        p.blade((-0.05, 0.09, 0.57), (-0.09, 0.16, 0.40), 0.048, neck_color, thick=0.011, curve=0.02, bone="chest")
    elif cfg.get("neck") == "bow":
        p.ball((0, -0.185, 0.57), 0.020, neck_color, seg=8, rings=5, bone="chest")
        p.petal((-0.055, -0.185, 0.57), (0.040, 0.020, 0.045), neck_color, r=rot(0, 0, -0.3), bone="chest")
        p.petal((0.055, -0.185, 0.57), (0.040, 0.020, 0.045), neck_color, r=rot(0, 0, 0.3), bone="chest")
    else:
        p.torus((0, -0.03, 0.585), 0.125, 0.018, neck_color, seg=18, sides=5, bone="chest")
        p.ball((0, -0.18, 0.565), 0.018, "d4a853", seg=8, rings=5, mat="glow", bone="chest")

    _acc(p, cfg)
    p.build(parent=rig)
    add_animations(rig, full=full)
    export(filename, animations=True)


# ---------------------------------------------------------------------------
# The acting set
# ---------------------------------------------------------------------------

def _wave(length, amp, phase=0.0, axis=2):
    keys = []
    steps = 4
    for i in range(steps + 1):
        f = round(length * i / steps)
        v = amp * math.sin(phase + TAU * i / steps)
        r = [0.0, 0.0, 0.0]
        r[axis] = v
        keys.append((f, tuple(r)))
    return keys


def add_animations(rig, full=False):
    # idle: breathing, a slow tail, a curious ear
    action(rig, "idle", 48, {
        "spine": [(0, (0.01, 0, 0)), (24, (0.035, 0, 0.012)), (48, (0.01, 0, 0))],
        "chest": [(0, (0, 0, 0)), (24, (0.02, 0, 0)), (48, (0, 0, 0))],
        "head": _wave(48, 0.09, 0.5, axis=2),
        "ear.L": [(0, (0, 0, 0)), (12, (0, 0, 0)), (16, (0.12, 0, 0.2)), (20, (0, 0, 0)), (48, (0, 0, 0))],
        "ear.R": [(0, (0, 0, 0)), (30, (0, 0, 0)), (34, (0.12, 0, -0.2)), (38, (0, 0, 0)), (48, (0, 0, 0))],
        "tail.1": _wave(48, 0.16, 0.0, axis=2),
        "tail.2": _wave(48, 0.22, 0.7, axis=2),
        "tail.3": _wave(48, 0.26, 1.4, axis=2),
        "tail.4": _wave(48, 0.30, 2.1, axis=2),
    }, loc={"hips": [(0, (0, 0, 0)), (24, (0, 0, -0.012)), (48, (0, 0, 0))]})

    # purr: a low, contented shiver
    action(rig, "purr", 24, {
        "spine": [(0, (0.01, 0, 0)), (6, (0.02, 0, 0.01)), (12, (0.01, 0, 0)), (18, (0.02, 0, -0.01)), (24, (0.01, 0, 0))],
        "head": [(0, (0.02, 0, 0)), (12, (0.04, 0, 0.03)), (24, (0.02, 0, 0))],
        "tail.1": _wave(24, 0.10, 0.0, axis=2),
        "tail.2": _wave(24, 0.16, 0.8, axis=2),
        "tail.3": _wave(24, 0.20, 1.6, axis=2),
        "tail.4": _wave(24, 0.24, 2.4, axis=2),
    }, loc={"hips": [(0, (0, 0, 0)), (6, (0, 0, -0.006)), (12, (0, 0, 0)), (18, (0, 0, -0.006)), (24, (0, 0, 0))]},
       scale={"eye.L": [(0, (1, 1, 1)), (12, (1, 0.88, 1)), (24, (1, 1, 1))],
              "eye.R": [(0, (1, 1, 1)), (12, (1, 0.88, 1)), (24, (1, 1, 1))]})

    # blink: the eye bones flatten for a couple of frames
    action(rig, "blink", 12, {
        "head": [(0, (0, 0, 0)), (6, (0.01, 0, 0)), (12, (0, 0, 0))],
    }, scale={
        "eye.L": [(0, (1, 1, 1)), (3, (1, 0.06, 1)), (5, (1, 0.06, 1)), (8, (1, 1, 1)), (12, (1, 1, 1))],
        "eye.R": [(0, (1, 1, 1)), (3, (1, 0.06, 1)), (5, (1, 0.06, 1)), (8, (1, 1, 1)), (12, (1, 1, 1))],
    })

    # happy: ears forward, tail high, a little bounce
    action(rig, "happy", 36, {
        "spine": [(0, (0.03, 0, 0)), (12, (0.06, 0, 0.02)), (24, (0.03, 0, 0)), (36, (0.03, 0, 0))],
        "head": [(0, (-0.04, 0, 0.05)), (12, (-0.06, 0, 0.12)), (24, (-0.04, 0, 0.05)), (36, (-0.04, 0, 0.05))],
        "ear.L": [(0, (0.10, 0, 0.10)), (36, (0.10, 0, 0.10))],
        "ear.R": [(0, (0.10, 0, -0.10)), (36, (0.10, 0, -0.10))],
        "tail.1": _wave(36, 0.22, 0.2, axis=2),
        "tail.2": _wave(36, 0.30, 1.0, axis=2),
        "tail.3": _wave(36, 0.34, 1.8, axis=2),
        "tail.4": _wave(36, 0.38, 2.6, axis=2),
        "jaw": [(0, (0, 0, 0)), (12, (0.10, 0, 0)), (24, (0, 0, 0)), (36, (0, 0, 0))],
    }, loc={"hips": [(0, (0, 0, 0)), (12, (0, 0, 0.035)), (24, (0, 0, 0)), (36, (0, 0, 0))]},
       scale={"eye.L": [(0, (1, 1, 1)), (12, (1, 0.72, 1)), (36, (1, 0.72, 1))],
              "eye.R": [(0, (1, 1, 1)), (12, (1, 0.72, 1)), (36, (1, 0.72, 1))]})

    # curious: head tilts, one ear listens, tail asks a question
    action(rig, "curious", 48, {
        "head": [(0, (0, 0, 0)), (12, (-0.05, 0, 0.22)), (24, (-0.02, 0, 0.05)), (36, (-0.05, 0, -0.18)), (48, (0, 0, 0))],
        "ear.L": [(0, (0, 0, 0)), (12, (0.18, 0, 0.15)), (24, (0, 0, 0)), (48, (0, 0, 0))],
        "ear.R": [(0, (0, 0, 0)), (28, (0.18, 0, -0.15)), (40, (0, 0, 0)), (48, (0, 0, 0))],
        "tail.1": _wave(48, 0.14, 0.5, axis=2),
        "tail.2": _wave(48, 0.22, 1.3, axis=2),
        "tail.3": _wave(48, 0.28, 2.1, axis=2),
        "tail.4": _wave(48, 0.34, 2.9, axis=2),
    })

    # sleep: curled, eyes closed, breath slow
    action(rig, "sleep", 72, {
        "spine": [(0, (0.06, 0, 0)), (36, (0.09, 0, 0.02)), (72, (0.06, 0, 0))],
        "head": [(0, (0.24, 0, -0.10)), (36, (0.26, 0, 0.04)), (72, (0.24, 0, -0.10))],
        "tail.1": [(0, (0, 0, 0.10)), (36, (0, 0, -0.04)), (72, (0, 0, 0.10))],
        "tail.2": [(0, (0, 0, 0.18)), (36, (0, 0, -0.08)), (72, (0, 0, 0.18))],
        "tail.3": [(0, (0, 0, 0.22)), (36, (0, 0, -0.10)), (72, (0, 0, 0.22))],
        "tail.4": [(0, (0, 0, 0.26)), (36, (0, 0, -0.12)), (72, (0, 0, 0.26))],
        "leg.FL": [(0, (-0.35, 0, 0)), (72, (-0.35, 0, 0))],
        "leg.FR": [(0, (-0.35, 0, 0)), (72, (-0.35, 0, 0))],
    }, loc={"hips": [(0, (0, 0, -0.08)), (36, (0, 0, -0.09)), (72, (0, 0, -0.08))]},
       scale={"eye.L": [(0, (1, 0.18, 1)), (72, (1, 0.18, 1))],
              "eye.R": [(0, (1, 0.18, 1)), (72, (1, 0.18, 1))]})

    # sit: lowered hips, tail curled around the paws
    action(rig, "sit", 48, {
        "spine": [(0, (0.03, 0, 0)), (24, (0.06, 0, 0.02)), (48, (0.03, 0, 0))],
        "head": [(0, (-0.02, 0, 0.03)), (24, (0.01, 0, -0.02)), (48, (-0.02, 0, 0.03))],
        "leg.BL": [(0, (0.55, 0, 0)), (48, (0.55, 0, 0))],
        "leg.BR": [(0, (0.55, 0, 0)), (48, (0.55, 0, 0))],
        "leg.FL": [(0, (-0.10, 0, 0)), (48, (-0.10, 0, 0))],
        "leg.FR": [(0, (-0.10, 0, 0)), (48, (-0.10, 0, 0))],
        "tail.1": _wave(48, 0.18, 0.0, axis=2),
        "tail.2": _wave(48, 0.24, 0.8, axis=2),
        "tail.3": _wave(48, 0.30, 1.6, axis=2),
        "tail.4": _wave(48, 0.36, 2.4, axis=2),
    }, loc={"hips": [(0, (0, 0, -0.12)), (48, (0, 0, -0.12))]})

    if not full:
        return

    # stretch: front paws forward, back arched, tail up
    action(rig, "stretch", 48, {
        "spine": [(0, (0.02, 0, 0)), (16, (0.28, 0, 0)), (32, (0.04, 0, 0)), (48, (0.02, 0, 0))],
        "head": [(0, (0.02, 0, 0)), (16, (0.22, 0, 0)), (32, (0.02, 0, 0)), (48, (0.02, 0, 0))],
        "leg.FL": [(0, (0, 0, 0)), (16, (-0.85, 0, 0)), (32, (-0.10, 0, 0)), (48, (0, 0, 0))],
        "leg.FR": [(0, (0, 0, 0)), (16, (-0.85, 0, 0)), (32, (-0.10, 0, 0)), (48, (0, 0, 0))],
        "tail.1": [(0, (0, 0, 0)), (16, (0, 0, 0.18)), (32, (0, 0, -0.06)), (48, (0, 0, 0))],
        "tail.2": [(0, (0, 0, 0)), (16, (0, 0, 0.28)), (32, (0, 0, -0.08)), (48, (0, 0, 0))],
    }, loc={"hips": [(0, (0, 0, 0)), (16, (0, 0, 0.04)), (32, (0, 0, -0.10)), (48, (0, 0, 0))]})

    # walk: a soft garden patrol
    action(rig, "walk", 24, {
        "hips": [(0, (0, 0, 0.05)), (12, (0, 0, -0.05)), (24, (0, 0, 0.05))],
        "spine": [(0, (0.02, 0, -0.03)), (12, (0.02, 0, 0.03)), (24, (0.02, 0, -0.03))],
        "head": [(0, (-0.01, 0, 0.02)), (12, (-0.01, 0, -0.02)), (24, (-0.01, 0, 0.02))],
        "leg.FL": [(0, (-0.30, 0, 0)), (12, (0.28, 0, 0)), (24, (-0.30, 0, 0))],
        "leg.FR": [(0, (0.28, 0, 0)), (12, (-0.30, 0, 0)), (24, (0.28, 0, 0))],
        "leg.BL": [(0, (0.26, 0, 0)), (12, (-0.24, 0, 0)), (24, (0.26, 0, 0))],
        "leg.BR": [(0, (-0.24, 0, 0)), (12, (0.26, 0, 0)), (24, (-0.24, 0, 0))],
        "tail.1": _wave(24, 0.16, 0.2, axis=2),
        "tail.2": _wave(24, 0.22, 1.0, axis=2),
        "tail.3": _wave(24, 0.28, 1.8, axis=2),
        "tail.4": _wave(24, 0.34, 2.6, axis=2),
    }, loc={"hips": [(0, (0, 0, 0)), (6, (0, 0, 0.025)), (12, (0, 0, 0)), (18, (0, 0, 0.025)), (24, (0, 0, 0))]})

    # wave: a paw hello
    action(rig, "wave", 36, {
        "spine": [(0, (0.02, 0, 0)), (36, (0.02, 0, 0))],
        "head": [(0, (-0.02, 0, 0.05)), (12, (-0.04, 0, 0.12)), (36, (-0.02, 0, 0.05))],
        "leg.FL": [(0, (-0.10, 0, 0)), (10, (-1.15, 0, 0.15)), (18, (-1.10, 0, -0.10)), (26, (-1.15, 0, 0.15)), (36, (-0.10, 0, 0))],
        "tail.1": _wave(36, 0.18, 0.0, axis=2),
        "tail.2": _wave(36, 0.24, 0.8, axis=2),
        "tail.3": _wave(36, 0.30, 1.6, axis=2),
        "tail.4": _wave(36, 0.36, 2.4, axis=2),
    }, loc={"hips": [(0, (0, 0, 0)), (18, (0, 0, 0.02)), (36, (0, 0, 0))]})

    # reading: head bowed over a letter, eyes scanning
    action(rig, "reading", 48, {
        "spine": [(0, (0.03, 0, 0)), (24, (0.06, 0, 0)), (48, (0.03, 0, 0))],
        "head": [(0, (0.18, 0, -0.06)), (16, (0.22, 0, 0.04)), (32, (0.18, 0, 0.08)), (48, (0.18, 0, -0.06))],
        "eye.L": [(0, (0, 0, 0)), (12, (0, 0, 0.12)), (24, (0, 0, -0.06)), (36, (0, 0, 0.10)), (48, (0, 0, 0))],
        "eye.R": [(0, (0, 0, 0)), (12, (0, 0, 0.10)), (24, (0, 0, -0.08)), (36, (0, 0, 0.08)), (48, (0, 0, 0))],
        "tail.1": _wave(48, 0.10, 0.4, axis=2),
        "tail.2": _wave(48, 0.16, 1.2, axis=2),
        "tail.3": _wave(48, 0.22, 2.0, axis=2),
        "tail.4": _wave(48, 0.28, 2.8, axis=2),
    }, loc={"hips": [(0, (0, 0, -0.10)), (48, (0, 0, -0.10))]})
