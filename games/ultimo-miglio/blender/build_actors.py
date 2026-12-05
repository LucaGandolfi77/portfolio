"""Vehicles and people. Each root is an empty named like the model; moving parts are children."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa

TYRE, METAL, DARK, GLASS, CHROME = "#25232a", "#c3c9d1", "#3b3440", "#8fc7e8", "#e7ebf0"
SIDE = rot(y=math.pi / 2)


def wheel(root, name, pos, radius, width, spokes=False):
    p = Piece(f"{root.name}_wheel{name}")
    x, y, z = pos
    if spokes:
        p.torus(pos, radius, width, TYRE, seg=16, r=SIDE)
        for i in range(6):
            a = math.pi * i / 6
            d = Vector((0, math.cos(a), math.sin(a))) * radius
            p.tube(Vector(pos) - d, Vector(pos) + d, 0.012, METAL, sides=4)
    else:
        p.tube((x - width / 2, y, z), (x + width / 2, y, z), radius, TYRE, sides=12)
        p.tube((x - width / 2 - 0.02, y, z), (x + width / 2 + 0.02, y, z), radius * 0.55, CHROME, sides=8)
        p.box(pos, (width + 0.08, radius * 0.9, 0.07), DARK)
    p.build(root, pos)


def bike():
    root = empty("bike")
    for n, y in (("F", -0.62), ("B", 0.62)):
        wheel(root, n, (0, y, 0.36), 0.34, 0.04, spokes=True)
    p = Piece("bike_body")
    red = "#d8483c"
    pts = {"bb": (0, 0.08, 0.34), "seat": (0, 0.24, 0.84), "head": (0, -0.38, 0.86), "rear": (0, 0.62, 0.36), "front": (0, -0.62, 0.36)}
    for a, b in (("bb", "seat"), ("bb", "head"), ("seat", "head"), ("bb", "rear"), ("seat", "rear"), ("head", "front")):
        p.tube(pts[a], pts[b], 0.035, red, sides=6)
    p.box((0, 0.27, 0.9), (0.16, 0.34, 0.07), DARK, bevel=0.02)
    p.tube((0, -0.38, 0.86), (0, -0.36, 1.08), 0.025, METAL)
    p.tube((-0.3, -0.36, 1.08), (0.3, -0.36, 1.08), 0.025, DARK)
    p.box((0, 0.66, 1.05), (0.56, 0.46, 0.46), "#f2a33a", bevel=0.04)
    p.box((0, 0.66, 1.29), (0.58, 0.48, 0.06), "#c97c22")
    p.ball((0, 0.9, 1.07), (0.12, 0.02, 0.12), "#fff3d6")
    p.build(root)


def scooter(name, body, trim, police=False):
    root = empty(name)
    for n, y in (("F", -0.7), ("B", 0.62)):
        wheel(root, n, (0, y, 0.26), 0.26, 0.14)
    p = Piece(f"{name}_body")
    p.box((0, 0.5, 0.55), (0.46, 0.8, 0.42), body, bevel=0.14)
    p.box((0, -0.08, 0.34), (0.42, 0.6, 0.12), DARK, bevel=0.03)
    p.box((0, -0.5, 0.66), (0.46, 0.16, 0.8), body, bevel=0.07, r=rot(x=-0.2))
    p.box((0, -0.7, 0.55), (0.22, 0.34, 0.12), body, bevel=0.05)
    p.box((0, 0.36, 0.84), (0.34, 0.66, 0.13), DARK, bevel=0.05)
    p.tube((0, -0.56, 1.0), (0, -0.52, 1.18), 0.04, METAL)
    p.tube((-0.32, -0.52, 1.18), (0.32, -0.52, 1.18), 0.03, DARK)
    p.ball((0, -0.6, 1.14), (0.12, 0.09, 0.1), "#fff0b8")
    p.box((0, 0.93, 0.6), (0.3, 0.05, 0.1), "#ff5a4a")
    if police:
        p.box((0, 0.74, 1.03), (0.44, 0.34, 0.3), trim, bevel=0.05)
        p.tube((0, 0.74, 1.18), (0, 0.74, 1.4), 0.03, METAL)
        p.ball((0, 0.74, 1.46), 0.09, "#3f8cff")
    else:
        p.box((0, 0.8, 1.14), (0.54, 0.46, 0.46), trim, bevel=0.05)
        p.ball((0, 1.04, 1.16), (0.12, 0.02, 0.12), "#fff3d6")
    p.build(root)


def car(name, paint, roof=None, taxi_sign=None):
    root = empty(name)
    for n, x, y in (("FL", -0.88, -1.28), ("FR", 0.88, -1.28), ("BL", -0.88, 1.28), ("BR", 0.88, 1.28)):
        wheel(root, n, (x, y, 0.38), 0.38, 0.26)
    p = Piece(f"{name}_body")
    p.box((0, 0, 0.7), (1.8, 4.0, 0.62), paint, bevel=0.18)
    p.poly([(-0.9, 0.98), (1.55, 0.98), (1.2, 1.68), (-0.35, 1.68)], GLASS, 1.56, axis="x")
    p.box((0, 0.42, 1.72), (1.66, 1.7, 0.13), roof or paint, bevel=0.05)
    for y, z, a in ((-0.62, 1.33, 0.9), (0.45, 1.33, 0), (1.38, 1.33, -0.46)):
        for x in (-0.8, 0.8):
            p.box((x, y, z), (0.09, 0.1, 0.82), roof or paint, r=rot(x=-a))
    for s in (-1, 1):
        p.ball((s * 0.6, -2.0, 0.76), (0.2, 0.07, 0.14), "#fff0b8")
        p.box((s * 0.65, 2.01, 0.78), (0.34, 0.05, 0.14), "#ff5a4a")
        p.box((s * 1.0, -0.75, 1.1), (0.18, 0.12, 0.14), paint)
    for y in (-2.03, 2.03):
        p.box((0, y, 0.48), (1.84, 0.14, 0.22), DARK, bevel=0.04)
    p.box((0, -2.02, 0.74), (0.6, 0.06, 0.22), DARK)
    if taxi_sign:
        p.box((0, 0.4, 1.9), (0.7, 0.3, 0.22), taxi_sign)
    p.build(root)


def van():
    root = empty("van")
    for n, x, y in (("FL", -0.98, -1.65), ("FR", 0.98, -1.65), ("BL", -0.98, 1.6), ("BR", 0.98, 1.6)):
        wheel(root, n, (x, y, 0.42), 0.42, 0.28)
    p = Piece("van_body")
    cream, green = "#f2ecdd", "#3f7a5f"
    p.box((0, 0.7, 1.65), (2.05, 3.5, 2.1), cream, bevel=0.2)
    p.box((0, -1.75, 1.2), (2.0, 1.45, 1.2), green, bevel=0.22)
    p.poly([(-2.35, 1.7), (-1.1, 1.7), (-1.1, 2.4), (-1.95, 2.4)], GLASS, 1.8, axis="x")
    p.box((0, -1.5, 2.45), (1.9, 0.95, 0.14), green, bevel=0.05)
    p.box((0, 0.7, 1.1), (2.09, 3.4, 0.3), green)
    for s in (-1, 1):
        p.ball((s * 0.68, -2.46, 1.15), (0.2, 0.07, 0.16), "#fff0b8")
        p.box((s * 0.75, 2.47, 1.0), (0.3, 0.05, 0.3), "#ff5a4a")
        # a little gear-and-wing badge for Oreste's workshop
        p.tube((s * 1.03, 0.7, 1.85), (s * 1.06, 0.7, 1.85), 0.35, "#d9772f", sides=10)
        for k in (-1, 1):
            p.box((s * 1.05, 0.7 + k * 0.65, 1.95), (0.03, 0.7, 0.18), "#d9772f", r=rot(x=k * 0.2))
    p.box((0, -2.48, 0.62), (2.05, 0.14, 0.26), DARK, bevel=0.04)
    p.box((0, 2.48, 0.62), (2.05, 0.14, 0.26), DARK, bevel=0.04)
    p.build(root)


def bus():
    root = empty("bus")
    for n, x, y in (("FL", -1.05, -2.4), ("FR", 1.05, -2.4), ("BL", -1.05, 2.3), ("BR", 1.05, 2.3)):
        wheel(root, n, (x, y, 0.46), 0.46, 0.3)
    p = Piece("bus_body")
    p.box((0, 0, 1.75), (2.3, 7.2, 2.5), "#e2a32f", bevel=0.25)
    for y in (-2.6, -1.3, 0, 1.3, 2.6):
        p.box((0, y, 2.2), (2.34, 1.05, 0.95), GLASS)
    p.box((0, -3.6, 2.1), (2.0, 0.08, 1.3), GLASS)
    p.box((0, 0, 1.4), (2.35, 7.0, 0.18), "#c9463d")
    p.build(root)


def plane():
    root = empty("plane")
    white, red = "#f4efe3", "#d8483c"
    for n, x, y in (("L", -1.35, -0.7), ("R", 1.35, -0.7)):
        wheel(root, n, (x, y, 0.34), 0.34, 0.22)
    wheel(root, "T", (0, 3.55, 0.18), 0.18, 0.1)
    p = Piece("plane_body")
    p.tube((0, -2.5, 1.35), (0, -1.2, 1.45), 0.5, red, r2=0.76, sides=12, smooth=True)
    p.tube((0, -1.2, 1.45), (0, 0.9, 1.45), 0.76, white, sides=12, smooth=True)
    p.tube((0, 0.9, 1.45), (0, 4.0, 1.5), 0.76, white, r2=0.14, sides=12, smooth=True)
    p.dome((0, -0.15, 1.95), (0.55, 1.0, 0.65), GLASS)
    p.box((0, -0.55, 2.7), (11, 1.55, 0.16), red, bevel=0.07)
    for s in (-1, 1):
        p.box((s * 4.9, -0.55, 2.71), (1.0, 1.58, 0.18), white, bevel=0.05)
        p.tube((s * 0.65, -0.55, 1.35), (s * 2.6, -0.55, 2.65), 0.07, METAL)
        p.tube((s * 0.45, -0.7, 1.0), (s * 1.35, -0.7, 0.34), 0.09, METAL)
        p.box((s * 1.2, 3.55, 1.65), (2.2, 0.9, 0.1), red, bevel=0.04)
    p.poly([(2.9, 1.6), (4.0, 1.6), (4.15, 3.3), (3.55, 3.3)], red, 0.12, axis="x")
    p.tube((0, 3.5, 1.2), (0, 3.55, 0.2), 0.05, METAL)
    p.box((0, 0.4, 1.4), (1.56, 2.2, 0.14), red)
    p.build(root)
    p = Piece("plane_prop")
    for a in (0, math.pi):
        p.box((math.sin(a) * 0.65, -2.66, 1.35 + math.cos(a) * 0.65), (0.2, 0.07, 1.25), "#6b4a33", bevel=0.03, r=rot(y=a))
    p.ball((0, -2.68, 1.35), (0.22, 0.3, 0.22), CHROME)
    p.build(root, (0, -2.66, 1.35))


# ---- people: hips at z=0.9, parts pivot on their joints ----
def person(name, skin, top, legs, hair, style, extra=None, shoes="#3b3440", scale=1.0):
    root = empty(name)
    p = Piece(f"{name}_body")
    p.box((0, 0, 1.22), (0.52, 0.32, 0.62), top, bevel=0.12)
    p.box((0, 0, 0.9), (0.46, 0.3, 0.18), legs, bevel=0.05)
    p.tube((0, 0, 1.5), (0, 0, 1.6), 0.08, skin)
    if extra == "apron":
        p.box((0, -0.17, 1.05), (0.4, 0.03, 0.6), "#f6efe2")
    if extra == "vest":
        for s in (-1, 1):
            p.box((s * 0.15, -0.165, 1.26), (0.16, 0.03, 0.5), "#e8e23a")
    if extra == "tie":
        p.box((0, -0.165, 1.3), (0.09, 0.03, 0.38), "#c9463d")
        for z in (1.38, 1.2):
            p.ball((0.14, -0.17, z), 0.035, "#e8c15a", 6, 4)
    if extra == "scarf":
        p.torus((0, 0, 1.52), 0.13, 0.06, "#e8533d")
        p.box((0.1, -0.18, 1.34), (0.12, 0.04, 0.32), "#e8533d")
    if extra == "bag":
        p.box((0, 0.3, 1.25), (0.44, 0.3, 0.48), "#f2a33a", bevel=0.05)
    p.build(root, (0, 0, 0.9))
    p = Piece(f"{name}_head")
    p.ball((0, 0, 1.82), (0.25, 0.24, 0.26), skin, 14, 10)
    for s in (-1, 1):
        p.ball((s * 0.09, -0.225, 1.85), (0.035, 0.02, 0.045), "#2a2330", 8, 5)
        p.box((s * 0.09, -0.235, 1.925), (0.09, 0.02, 0.022), hair)
        p.ball((s * 0.25, 0, 1.81), (0.04, 0.05, 0.07), skin, 6, 4)
    p.ball((0, -0.245, 1.79), (0.04, 0.045, 0.05), skin, 8, 5)
    p.box((0, -0.222, 1.72), (0.1, 0.02, 0.022), "#9c4a48")
    if style != "bald":
        p.dome((0, 0.025, 1.86), (0.275, 0.27, 0.25), hair, cut=0.1)
        p.ball((0, 0.09, 1.83), (0.25, 0.19, 0.22), hair)
    if style == "bun":
        p.ball((0, 0.16, 2.12), 0.13, hair)
    if style == "tail":
        for s in (-1, 1):
            p.box((s * 0.235, -0.07, 1.86), (0.07, 0.16, 0.24), hair, bevel=0.03)
        p.ball((0.08, -0.19, 2.02), (0.16, 0.08, 0.07), hair)
        p.ball((0, 0.3, 1.86), (0.1, 0.14, 0.2), hair)
        p.torus((0, 0.24, 1.98), 0.07, 0.03, "#e8533d", r=rot(x=1.2))
    if style == "long":
        p.box((0, 0.13, 1.65), (0.46, 0.18, 0.46), hair, bevel=0.08)
    if style == "curly":
        for i in range(12):
            a = TAU * i / 12
            p.ball((math.cos(a) * 0.2, 0.04 + math.sin(a) * 0.18, 2.03), 0.11, hair, 7, 5)
    if style == "bald":
        p.ball((0, 0.12, 1.78), (0.24, 0.17, 0.14), hair)
        p.box((0, -0.24, 1.745), (0.22, 0.05, 0.06), hair, bevel=0.02)
    if style == "cap":
        p.dome((0, 0, 1.93), (0.28, 0.28, 0.2), "#2f5f9e")
        p.box((0, -0.27, 1.95), (0.3, 0.2, 0.04), "#1f3f6a")
        p.ball((0, -0.27, 2.04), 0.045, "#e8c15a", 6, 4)
        p.box((0, -0.245, 1.745), (0.2, 0.04, 0.05), hair, bevel=0.015)
    if style == "helmet":
        p.dome((0, 0.02, 1.9), (0.3, 0.3, 0.25), "#e8533d")
        p.box((0, 0.02, 1.93), (0.08, 0.6, 0.12), "#f6efe2", bevel=0.03)
    if name in ("oreste", "adele"):
        for s in (-1, 1):
            p.torus((s * 0.09, -0.255, 1.85), 0.065, 0.011, "#3b3440", seg=10, sides=4, r=rot(x=math.pi / 2))
    p.build(root, (0, 0, 1.6))
    for side, s in (("L", 1), ("R", -1)):
        p = Piece(f"{name}_arm{side}")
        p.tube((s * 0.33, 0, 1.46), (s * 0.38, 0, 1.12), 0.095, top, r2=0.08)
        p.ball((s * 0.31, 0, 1.45), 0.1, top)
        p.tube((s * 0.38, 0, 1.12), (s * 0.4, 0, 0.88), 0.07, skin, r2=0.06)
        p.ball((s * 0.4, 0, 0.84), 0.075, skin, 8, 5)
        p.build(root, (s * 0.31, 0, 1.45))
        p = Piece(f"{name}_leg{side}")
        p.tube((s * 0.13, 0, 0.9), (s * 0.14, 0, 0.12), 0.12, legs, r2=0.09)
        p.box((s * 0.14, -0.06, 0.08), (0.2, 0.34, 0.16), shoes, bevel=0.05)
        p.build(root, (s * 0.13, 0, 0.9))
    root.scale = (scale,) * 3


PEOPLE = {
    "nina": ("#e8b08a", "#2f8f8a", "#3d4f7a", "#5a2f22", "tail", "bag"),
    "samira": ("#b9805c", "#c9463d", "#4a3f55", "#231a1e", "bun", "apron"),
    "oreste": ("#d9a57c", "#5d87a8", "#4d5866", "#d9d6d0", "bald", None),
    "dario": ("#efc29a", "#2c2a31", "#6b7a8c", "#e0a830", "curly", "vest"),
    "ermanno": ("#e6b18f", "#2f5f9e", "#25344f", "#6b4a33", "cap", "tie"),
    "vera": ("#8d5a40", "#8a6038", "#4a4a3a", "#1e1718", "long", "scarf"),
    "adele": ("#eac0a0", "#8e4d78", "#5c5470", "#ece9e4", "bun", "scarf"),
    "walker_a": ("#e8b08a", "#e2a32f", "#4d5866", "#3a2a20", "long", None),
    "walker_b": ("#a56f50", "#7ab648", "#3d4f7a", "#1e1718", "curly", None),
    "walker_c": ("#efc7a8", "#8e6fc4", "#6b5a48", "#b5793f", "bun", None),
}


def people():
    for name, a in PEOPLE.items():
        person(name, *a)


if __name__ == "__main__":
    reset()
    bike()
    scooter("scooter", "#2f8f8a", "#f2a33a")
    scooter("warden", "#f2f2f2", "#2f5f9e", police=True)
    scooter("rival", "#2c2a31", "#e0a830")
    car("car", "#e8b84a", "#f6efe2")
    car("traffic_a", "#c9463d")
    car("traffic_b", "#4f7fbf")
    car("traffic_c", "#8da18f", "#f6efe2", "#ffd23f")
    van()
    bus()
    plane()
    export("vehicles.glb")
    reset()
    people()
    export("people.glb")
