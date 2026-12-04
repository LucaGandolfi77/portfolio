"""Peso Massimo — los 29 objetos del gabinete, construidos con primitivas.

Cada función arma un objeto centrado cerca del origen (z≈0.9) y deja que la
cámara ortográfica lo encuadre. Nada de texturas: sólo materiales planos,
aristas vivas y pequeñas luces de emisión.
"""
import bpy
import math
import random
from mathutils import Vector
from scene_utils import (
    INK, PAPER, PAPER_WARM, BRASS, BRASS_LIGHT, BRASS_DARK, MAROON, MAROON_DEEP,
    WINE, RED, SAGE, TEAL, TEAL_DARK, GOLD, CREAM, ORANGE, PURPLE, BLUE, PINK,
    WOOD, WOOD_DARK, IRON, GLASS, NIGHT,
    cube, sphere, ico, cyl, cone, torus, plane, star, text, tube, group, parent,
    apply_glass, mat,
)

R = math.radians


def _smile(z, y, x=0.0, r=0.22, color=INK):
    for i, (dx, dz) in enumerate(((-0.12, 0.03), (-0.04, -0.02), (0.04, -0.02), (0.12, 0.03))):
        sphere(f"smile-{i}", (x + dx, y, z + dz), 0.035, color, seg=8, ring=6)


# ── 1. barattolo di lucciole ───────────────────────────────────
def lucciole():
    cyl("base", (0, 0, 0.07), 0.5, 0.12, BRASS_DARK, verts=16, bevel=0.02)
    cyl("base-top", (0, 0, 0.15), 0.47, 0.05, BRASS, verts=16)
    for i in range(8):
        a = i * math.tau / 8
        o = cyl(f"rib-{i}", (math.cos(a) * 0.47, math.sin(a) * 0.47, 0.8), 0.035, 1.25, GLASS, verts=6, smooth=True, rough=0.15)
        apply_glass(o, 0.55, "#d8ebe5", 0.1)
    torus("rim-low", (0, 0, 0.24), 0.47, 0.028, GLASS, major=20, minor=6)
    torus("rim-high", (0, 0, 1.39), 0.42, 0.028, GLASS, major=20, minor=6)
    torus("rim-mid", (0, 0, 0.82), 0.48, 0.022, BRASS, major=20, minor=6)
    cyl("neck", (0, 0, 1.44), 0.27, 0.12, GLASS, verts=16)
    cyl("cork", (0, 0, 1.52), 0.23, 0.14, "#b98a54", verts=12, bevel=0.02)
    torus("handle", (0.58, 0, 0.88), 0.27, 0.045, BRASS, rot=(0, R(90), 0), major=16, minor=6)
    # lucciole
    random.seed(3)
    for i in range(24):
        a = random.random() * math.tau
        rr = random.random() * 0.35
        x, y = math.cos(a) * rr, math.sin(a) * rr
        z = 0.32 + random.random() * 0.9
        sphere(f"fly-{i}", (x, y, z), 0.025 + random.random() * 0.018, "#ffe08a", seg=8, ring=6, emission=4.5)
    sphere("fly-glow", (0, 0, 0.85), 0.4, "#ffe08a", seg=12, ring=8, emission=0.35)
    cube("label", (0, -0.49, 0.58), (0.46, 0.02, 0.28), PAPER, bevel=0.01)
    _smile(0.55, -0.505, 0, 0.02, BRASS_DARK)


# ── 2. orologio del capitano ───────────────────────────────────
def orologio():
    g = group("watch", rot=(R(58), R(0), R(10)))
    parts = []
    parts.append(cyl("case", (0, 0, 0.16), 0.86, 0.22, BRASS, verts=28, bevel=0.03, metal=0.5, rough=0.35))
    parts.append(cyl("case-low", (0, 0, 0.03), 0.82, 0.08, BRASS_DARK, verts=28, metal=0.45))
    parts.append(cyl("face", (0, 0, 0.29), 0.72, 0.035, CREAM, verts=28))
    parts.append(torus("bezel", (0, 0, 0.31), 0.78, 0.045, BRASS_LIGHT, major=28, minor=8, metal=0.6, rough=0.3))
    for i in range(12):
        a = i * math.tau / 12
        r = 0.61
        parts.append(cube(f"tick-{i}", (math.cos(a) * r, math.sin(a) * r, 0.315), (0.028, 0.12, 0.012), INK if i % 3 == 0 else BRASS_DARK, rot=(0, 0, a)))
    parts.append(cube("hand-h", (0.12, 0, 0.33), (0.06, 0.36, 0.015), INK, rot=(0, 0, R(25))))
    parts.append(cube("hand-m", (-0.08, 0.14, 0.335), (0.04, 0.46, 0.014), INK, rot=(0, 0, R(115))))
    parts.append(cyl("pin", (0, 0, 0.345), 0.05, 0.03, BRASS_DARK, verts=12))
    parts.append(cyl("crown", (0, 0.9, 0.17), 0.1, 0.14, BRASS, verts=12, rot=(R(90), 0, 0)))
    parts.append(torus("loop", (0, 1.06, 0.17), 0.13, 0.035, BRASS, rot=(R(90), 0, 0), major=14, minor=5, metal=0.5))
    # catena corta, raccolta accanto alla cassa
    for i in range(6):
        x = -0.92 - i * 0.07
        y = 0.42 + math.sin(i * 0.9) * 0.12
        z = 0.14 + i * 0.015
        parts.append(torus(f"link-{i}", (x, y, z), 0.07, 0.017, BRASS, rot=(R(90), 0, i * 0.4), major=12, minor=5, metal=0.5))
    parent(parts, g)


# ── 3. teiera stregata ─────────────────────────────────────────
def teiera():
    g = group("teapot", rot=(0, 0, R(-6)))
    parts = []
    parts.append(sphere("body", (0, 0, 0.62), 0.62, TEAL, scale=(1, 1, 0.82)))
    parts.append(sphere("lid", (0, 0, 1.13), 0.38, TEAL_DARK, scale=(1, 1, 0.42)))
    parts.append(sphere("knob", (0, 0, 1.34), 0.1, GOLD, seg=10, ring=6))
    parts.append(cyl("neck", (0, 0, 1.04), 0.28, 0.16, TEAL_DARK, verts=12))
    parts.append(cone("spout", (0.72, 0, 0.78), 0.17, 0.055, 0.65, TEAL, rot=(0, R(-55), 0)))
    parts.append(torus("handle", (-0.72, 0, 0.72), 0.42, 0.07, TEAL_DARK, rot=(0, R(90), 0), scale=(1, 1, 1.2)))
    parts.append(sphere("eye1", (0.22, -0.54, 0.7), 0.055, INK, seg=8, ring=6))
    parts.append(sphere("eye2", (-0.12, -0.56, 0.7), 0.055, INK, seg=8, ring=6))
    parts.append(sphere("cheek1", (0.34, -0.52, 0.57), 0.07, "#d97d6a", seg=8, ring=6))
    parts.append(sphere("cheek2", (-0.28, -0.54, 0.57), 0.07, "#d97d6a", seg=8, ring=6))
    parts.append(torus("trim", (0, 0, 1.02), 0.34, 0.025, GOLD, major=20, minor=6))
    parts.append(torus("base", (0, 0, 0.2), 0.35, 0.035, GOLD, major=20, minor=6))
    parent(parts, g)
    _smile(0.58, -0.555, 0.04, 0.02, "#5b2f2a")


# ── 4. sfera di cristallo ──────────────────────────────────────
def sfera():
    cyl("base", (0, 0, 0.1), 0.62, 0.16, BRASS_DARK, verts=20, bevel=0.03)
    cyl("base2", (0, 0, 0.21), 0.48, 0.08, BRASS, verts=20)
    for i in range(3):
        a = i * math.tau / 3 + 0.5
        tube(f"claw-{i}", (math.cos(a) * 0.42, math.sin(a) * 0.42, 0.24), (math.cos(a) * 0.62, math.sin(a) * 0.62, 0.72), 0.065, BRASS, metal=0.55, rough=0.3)
    sphere("ball", (0, 0, 1.24), 0.87, "#b7d8e4", seg=24, ring=16, smooth=True, rough=0.08, emission=0.08)
    sphere("gleam", (-0.3, -0.55, 1.5), 0.22, "#eef9f8", seg=12, ring=8, scale=(0.55, 0.4, 0.9), smooth=True, emission=0.6)
    torus("meridian", (0, 0, 1.24), 0.88, 0.02, BRASS_LIGHT, rot=(R(20), 0, 0), major=28, minor=5, metal=0.4)
    torus("equator", (0, 0, 1.24), 0.88, 0.018, BRASS_LIGHT, major=28, minor=5, metal=0.4)
    for i, (x, y, z, r) in enumerate(((-0.55, -0.5, 1.85, 0.06), (0.62, -0.28, 1.55, 0.045), (0.3, -0.7, 0.98, 0.04))):
        star(f"star-{i}", (x, y, z), r, r * 0.45, 0.02, "#ffe6a4", emission=4.0)


# ── 5. nave in bottiglia ───────────────────────────────────────
def nave():
    g = group("bottle", rot=(0, 0, R(-8)))
    parts = []
    body = cyl("bottle-body", (0, 0, 1.0), 0.6, 2.0, GLASS, verts=24, rot=(0, R(90), 0), smooth=True, rough=0.08)
    apply_glass(body, 0.10, "#cfe4e0", 0.05)
    parts.append(body)
    for x in (-0.96, 0.0, 0.96):
        parts.append(torus(f"hoop-{x}", (x, 0, 1.49), 0.61, 0.028, GLASS, rot=(0, R(90), 0), major=20, minor=6))
    parts.append(cyl("neck", (1.22, 0, 1.49), 0.21, 0.34, GLASS, verts=14, rot=(0, R(90), 0)))
    parts.append(cyl("cork", (1.42, 0, 1.49), 0.17, 0.14, "#b98a54", verts=10, rot=(0, R(90), 0)))
    parts.append(torus("lip", (1.07, 0, 1.49), 0.22, 0.03, BRASS_LIGHT, rot=(0, R(90), 0), major=16, minor=5, metal=0.5))
    parts.append(cube("stand", (0, 0, 0.18), (2.2, 0.75, 0.2), WOOD, bevel=0.04))
    parts.append(cube("stand-top", (0, 0, 0.3), (1.9, 0.55, 0.06), WOOD_DARK, bevel=0.02))
    # nave dentro la bottiglia, scala ridotta per non bucare il vetro
    parts.append(sphere("hull", (-0.05, 0, 1.02), 0.3, "#6b3f27", scale=(1.5, 0.5, 0.5)))
    parts.append(cube("deck", (-0.05, 0, 1.18), (0.8, 0.28, 0.06), WOOD, bevel=0.01))
    for i, x in enumerate((-0.42, -0.02, 0.38)):
        h = 0.34 - abs(x) * 0.08
        parts.append(cyl(f"mast-{i}", (x, 0, 1.2 + h / 2), 0.016, h, WOOD_DARK, verts=6))
        parts.append(cube(f"sail-{i}", (x, 0, 1.28 + h * 0.3), (0.24 - abs(x) * 0.06, 0.02, h * 0.65), CREAM, bevel=0.005))
        parts.append(cube(f"flag-{i}", (x + 0.09, 0, 1.25 + h * 0.8), (0.1, 0.02, 0.06), RED))
    parts.append(cube("sea", (-0.15, 0, 0.84), (1.15, 0.28, 0.05), "#2f6f75", bevel=0.02))
    parts.append(cube("shine", (-0.5, -0.59, 1.05), (0.9, 0.012, 0.06), "#f8fdfa", rot=(0, R(8), 0), bevel=0.01))
    parent(parts, g)


# ── 6. zucca lanterna ─────────────────────────────────────────
def zucca():
    g = group("pumpkin", rot=(0, 0, R(-4)))
    parts = []
    parts.append(sphere("body", (0, 0, 0.75), 0.68, ORANGE, scale=(1, 1, 0.8)))
    for i in range(7):
        a = i * math.tau / 7
        parts.append(sphere(f"rib-{i}", (math.cos(a) * 0.48, math.sin(a) * 0.48, 0.75), 0.34, "#c9652f", scale=(0.5, 0.5, 0.72)))
    parts.append(cyl("stem", (0.05, 0.05, 1.38), 0.08, 0.35, "#4f6b39", verts=8, rot=(R(10), R(-12), 0)))
    parts.append(cube("leaf", (0.3, 0.0, 1.44), (0.45, 0.18, 0.02), "#5f7d43", rot=(0, R(20), R(-10)), bevel=0.01))
    # faccia intagliata
    for i, (x, z, s) in enumerate(((-0.25, 0.9, 0.13), (0.25, 0.9, 0.13))):
        parts.append(cone(f"eye-{i}", (x, -0.63, z), s, s, 0.03, INK, verts=3, rot=(R(90), 0, R(180))))
    for i, (x, z, s) in enumerate(((-0.28, 0.6, 0.1), (0.0, 0.56, 0.1), (0.28, 0.6, 0.1))):
        parts.append(cone(f"mouth-{i}", (x, -0.655, z), s, s, 0.03, INK, verts=3, rot=(R(90), 0, R(180))))
    sphere("candle", (0, 0.1, 0.65), 0.12, "#ffd27a", seg=10, ring=8, emission=5.0)
    parent(parts, g)


# ── 7. elmo del cavaliere timido ──────────────────────────────
def elmo():
    g = group("helmet", rot=(0, 0, R(-8)))
    parts = []
    # secchio del cavaliere, con visiera e cimiero
    parts.append(cone("helm", (0, 0, 1.15), 0.62, 0.54, 1.0, "#8993a1", verts=18, smooth=False, rough=0.35, metal=0.35))
    parts.append(cyl("helm-top", (0, 0, 1.66), 0.54, 0.08, "#6f7987", verts=18, bevel=0.02, rough=0.35, metal=0.35))
    parts.append(cube("visor", (0, -0.47, 1.28), (0.96, 0.16, 0.32), "#5e6876", bevel=0.08, rough=0.3, metal=0.4))
    parts.append(cube("slit", (0, -0.56, 1.33), (0.68, 0.03, 0.06), INK, bevel=0.01))
    parts.append(cube("nose", (0, -0.57, 1.13), (0.07, 0.04, 0.4), BRASS, bevel=0.01, metal=0.5))
    parts.append(cube("cross-bar", (0, -0.575, 1.2), (0.4, 0.03, 0.055), BRASS, bevel=0.01, metal=0.5))
    parts.append(torus("helm-band", (0, 0, 1.62), 0.55, 0.03, BRASS, major=22, minor=5, metal=0.5))
    for i in range(2):
        parts.append(sphere(f"breath-{i}", (0.22 + i * 0.08, -0.575, 1.17), 0.025, INK, seg=8, ring=6))
    parts.append(cone("neck", (0, 0.05, 0.7), 0.6, 0.44, 0.34, "#5e6876", verts=14, rough=0.4, metal=0.3))
    for i in range(6):
        a = i * math.tau / 6
        parts.append(sphere(f"rivet-{i}", (math.cos(a) * 0.55, -0.12, 1.36 + math.sin(a) * 0.15), 0.035, BRASS_LIGHT, seg=8, ring=6, metal=0.5))
    for i in range(3):
        parts.append(sphere(f"plume-{i}", (0.04 + i * 0.09, 0.18, 1.82 + i * 0.13), 0.14, "#a33a3a", scale=(0.55, 0.8, 1.45), rot=(R(15), 0, 0), smooth=True))
    parts.append(cyl("plume-base", (0.1, 0.18, 1.7), 0.08, 0.22, BRASS, verts=10))
    parts.append(cube("plinth", (0, 0, 0.18), (0.9, 0.7, 0.2), WOOD, bevel=0.03))
    parts.append(cube("note", (0.15, -0.58, 0.45), (0.32, 0.02, 0.22), PAPER, rot=(R(-10), 0, R(-6)), bevel=0.005))
    _smile(0.45, -0.6, 0.15, 0.01, BRASS_DARK)
    parent(parts, g)


# ── 8. incudine da tasca ──────────────────────────────────────
def incudine():
    g = group("anvil", rot=(0, 0, R(8)))
    parts = []
    parts.append(cyl("stump", (0, 0, 0.14), 0.6, 0.28, WOOD, verts=10, bevel=0.02))
    parts.append(cube("base", (0, 0, 0.38), (0.8, 0.48, 0.18), IRON, bevel=0.03, rough=0.55, metal=0.55))
    parts.append(cube("waist", (0, 0, 0.62), (0.46, 0.34, 0.32), "#3e4249", bevel=0.04, rough=0.5, metal=0.6))
    parts.append(cube("body", (0, 0, 0.9), (1.2, 0.42, 0.28), IRON, bevel=0.05, rough=0.45, metal=0.65))
    parts.append(cone("horn", (0.78, 0, 0.92), 0.22, 0.03, 0.46, IRON, verts=12, rot=(0, R(90), 0), rough=0.45, metal=0.65))
    parts.append(cube("heel", (-0.72, 0, 0.9), (0.3, 0.4, 0.24), IRON, bevel=0.04, rough=0.45, metal=0.65))
    parts.append(tube("hammer-handle", (-0.2, -0.3, 1.05), (0.25, -0.7, 1.35), 0.035, WOOD, metal=0, rough=0.8))
    parts.append(cube("hammer-head", (0.28, -0.75, 1.38), (0.32, 0.16, 0.16), IRON, rot=(0, 0, R(-25)), bevel=0.02, rough=0.45, metal=0.65))
    parent(parts, g)


# ── 9. cuore d'ottone ─────────────────────────────────────────
def cuore():
    g = group("heart", rot=(0, 0, R(-4)))
    parts = []
    # silhouette a cuore, estrusa: si legge subito
    pts = []
    for i in range(48):
        a = i / 48 * math.tau
        x = 16 * math.sin(a) ** 3
        y = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
        pts.append((x / 16 * 0.86, y / 16 * 0.86, 0))
    mesh = bpy.data.meshes.new("heart-mesh")
    mesh.from_pydata(pts, [], [tuple(range(48))])
    mesh.update()
    heart = bpy.data.objects.new("heart", mesh)
    bpy.context.scene.collection.objects.link(heart)
    heart.location = (0, 0, 1.2)
    heart.rotation_euler = (R(90), 0, 0)
    heart.data.materials.append(mat(BRASS, rough=0.3, metal=0.55))
    sol = heart.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = 0.22
    sol.offset = 0
    bev = heart.modifiers.new("bevel", "BEVEL")
    bev.width = 0.035
    bev.segments = 3
    parts.append(heart)
    # ingranaggi sul petto
    for i, (x, z, r) in enumerate(((-0.2, 1.32, 0.16), (0.22, 1.12, 0.13), (0.0, 1.02, 0.1))):
        parts.append(torus(f"gear-{i}", (x, -0.15, z), r, 0.028, BRASS_DARK, rot=(R(90), 0, 0), major=14, minor=5, metal=0.6))
        for j in range(7):
            a = j * math.tau / 7
            parts.append(cube(f"tooth-{i}-{j}", (x + math.cos(a) * (r + 0.035), -0.15, z + math.sin(a) * (r + 0.035)), (0.05, 0.035, 0.045), BRASS_DARK, rot=(0, R(90), a), metal=0.6))
    parts.append(cyl("key-shaft", (-0.9, -0.05, 1.35), 0.055, 0.4, BRASS, verts=8, rot=(0, R(90), 0), metal=0.6))
    parts.append(torus("key-ring", (-1.12, -0.05, 1.35), 0.18, 0.05, BRASS, rot=(0, R(90), 0), major=16, minor=6, metal=0.6))
    parts.append(cube("key-bit", (-0.72, -0.05, 1.28), (0.12, 0.08, 0.12), BRASS, bevel=0.01, metal=0.55))
    # rivetti sul bordo
    for i in range(8):
        a = i * math.tau / 8
        parts.append(sphere(f"rivet-{i}", (math.cos(a) * 0.55, -0.12, 1.2 + math.sin(a) * 0.55), 0.035, BRASS_LIGHT, seg=8, ring=6, metal=0.5))
    parent(parts, g)


# ── 10. uovo di drago ─────────────────────────────────────────
def uovo():
    g = group("egg", rot=(0, 0, R(8)))
    parts = []
    parts.append(cyl("nest", (0, 0, 0.16), 0.72, 0.24, "#6b4a2f", verts=12, bevel=0.03))
    for i in range(9):
        a = i * math.tau / 9
        parts.append(cyl(f"twig-{i}", (math.cos(a) * 0.62, math.sin(a) * 0.62, 0.3), 0.035, 0.8, WOOD_DARK, verts=6, rot=(0, R(80), a), smooth=True))
    parts.append(sphere("egg", (0, 0, 1.08), 0.58, "#c7d3ae", scale=(1, 0.95, 1.38), seg=20, ring=14, smooth=True, rough=0.6))
    # scaglie
    random.seed(11)
    for i in range(22):
        a = random.random() * math.tau
        z = 0.62 + random.random() * 0.9
        rr = 0.55 * math.sqrt(max(0.05, 1 - ((z - 1.08) / 0.8) ** 2))
        x, y = math.cos(a) * rr, math.sin(a) * rr
        s = sphere(f"scale-{i}", (x, y, z), 0.075, "#8da277", seg=8, ring=6, scale=(1, 0.4, 1))
    # crepa
    for i in range(5):
        x = -0.12 + i * 0.06
        z = 1.42 - i * 0.07
        cube(f"crack-{i}", (x, -0.56, z), (0.035, 0.02, 0.13), "#5f6f4a", rot=(0, R(20 * (i % 2 * 2 - 1)), 0), bevel=0)
    sphere("glow", (0, -0.15, 1.0), 0.2, "#ffd27a", emission=2.0, seg=10, ring=8)
    parent(parts, g)


# ── 11. meteorite da salotto ──────────────────────────────────
def meteorite():
    parts = []
    parts.append(cyl("stand", (0, 0, 0.12), 0.62, 0.18, WOOD, verts=12, bevel=0.03))
    parts.append(torus("ring", (0, 0, 0.31), 0.47, 0.045, BRASS, major=20, minor=6, metal=0.5))
    parts.append(ico("rock", (0, 0, 1.05), 0.86, "#5d5148", subdiv=2, scale=(1, 0.9, 0.8), smooth=False, rough=0.95))
    random.seed(5)
    for i in range(8):
        a = random.random() * math.tau
        z = 0.7 + random.random() * 0.7
        rr = 0.7 * math.sqrt(max(0.05, 1 - ((z - 1.05) / 0.9) ** 2))
        x, y = math.cos(a) * rr, math.sin(a) * rr
        sphere(f"crater-{i}", (x, y, z), 0.1 + random.random() * 0.07, "#3f3731", seg=10, ring=7, scale=(1, 0.5, 1))
    for i in range(7):
        a = random.random() * math.tau
        z = 0.7 + random.random() * 0.7
        rr = 0.68 * math.sqrt(max(0.05, 1 - ((z - 1.05) / 0.9) ** 2))
        sphere(f"fleck-{i}", (math.cos(a) * rr, math.sin(a) * rr, z), 0.025, BRASS_LIGHT, emission=1.5)
    cube("plaque", (0, -0.58, 0.27), (0.42, 0.02, 0.18), BRASS, rot=(R(15), 0, 0), bevel=0.005, metal=0.5)


# ── 12. pianoforte in miniatura ───────────────────────────────
def pianoforte():
    g = group("piano", rot=(0, 0, R(-10)))
    parts = []
    parts.append(cube("body", (0, 0, 1.05), (1.55, 0.95, 0.26), "#3b2620", bevel=0.08))
    parts.append(cube("lid", (0, 0.18, 1.4), (1.55, 0.95, 0.035), "#4b3028", rot=(R(-22), 0, 0), bevel=0.01))
    parts.append(cube("keybed", (0, -0.55, 0.98), (1.38, 0.22, 0.08), CREAM, bevel=0.02))
    for i in range(9):
        parts.append(cube(f"white-{i}", (-0.59 + i * 0.145, -0.66, 1.03), (0.12, 0.09, 0.025), CREAM, bevel=0.005))
    for i in range(6):
        parts.append(cube(f"black-{i}", (-0.5 + i * 0.145, -0.64, 1.07), (0.055, 0.06, 0.035), INK, bevel=0.002))
    for i, (x, y) in enumerate(((-0.56, -0.28), (0.56, -0.28), (0.0, 0.32))):
        parts.append(cyl(f"leg-{i}", (x, y, 0.58), 0.055, 0.72, "#2f1e19", verts=8))
    parts.append(cyl("pedals", (0, -0.2, 0.25), 0.16, 0.04, BRASS, verts=12, rot=(R(90), 0, 0)))
    parts.append(cube("bench", (0, -1.05, 0.45), (0.7, 0.3, 0.08), "#3b2620", bevel=0.02))
    for x in (-0.26, 0.26):
        parts.append(cyl("bench-leg", (x, -1.05, 0.22), 0.03, 0.44, "#2f1e19", verts=6))
    parts.append(star("logo", (0, -0.06, 1.2), 0.11, 0.05, 0.015, BRASS_LIGHT, rot=(R(90), 0, 0)))
    parent(parts, g)


# ── 13. campana del silenzio ──────────────────────────────────
def campana():
    g = group("bell", rot=(0, 0, R(5)))
    parts = []
    parts.append(cube("yoke", (0, 0, 2.05), (1.0, 0.26, 0.22), WOOD, bevel=0.04))
    parts.append(cyl("yoke-cap", (0, 0, 2.05), 0.12, 0.3, BRASS, verts=10, rot=(0, R(90), 0)))
    parts.append(cone("bell", (0, 0, 1.18), 0.74, 0.34, 1.0, BRASS, verts=20, smooth=True, rough=0.3, metal=0.55))
    parts.append(torus("lip", (0, 0, 0.67), 0.74, 0.07, BRASS_LIGHT, major=24, minor=7, metal=0.6, rough=0.28))
    parts.append(torus("waist", (0, 0, 1.0), 0.58, 0.025, BRASS_DARK, major=24, minor=5, metal=0.5))
    parts.append(sphere("clapper", (0, 0, 0.52), 0.16, "#5a3c1b", seg=12, ring=8, smooth=True, rough=0.4))
    parts.append(cyl("crown", (0, 0, 1.72), 0.13, 0.16, BRASS, verts=10))
    parts.append(torus("crown-ring", (0, 0, 1.86), 0.14, 0.035, BRASS_LIGHT, major=14, minor=5, metal=0.6))
    parts.append(tube("rope", (0.42, 0, 2.0), (0.78, 0.0, 1.35), 0.035, "#b99a6a", metal=0, rough=0.9))
    for i in range(6):
        parts.append(sphere(f"note-{i}", (-0.8 + i * 0.32, -0.12, 2.35 + math.sin(i) * 0.12), 0.05, "#f7e8b8", emission=2.2))
    parent(parts, g)


# ── 14. boccetta di risate ────────────────────────────────────
def risate():
    parts = []
    parts.append(sphere("flask", (0, 0, 0.9), 0.62, "#d8c26a", scale=(1, 1, 0.95), seg=18, ring=12, smooth=True, rough=0.2, emission=0.06))
    apply_glass(parts[-1], 0.62, "#e8d78a", 0.18)
    parts.append(cyl("neck", (0, 0, 1.48), 0.24, 0.22, "#d8c26a", verts=14))
    apply_glass(parts[-1], 0.62, "#e8d78a", 0.18)
    parts.append(cyl("cork", (0, 0, 1.65), 0.2, 0.16, "#b98a54", verts=12, bevel=0.02))
    parts.append(torus("collar", (0, 0, 1.4), 0.25, 0.035, BRASS, major=16, minor=6))
    parts.append(cube("label", (0, -0.58, 0.86), (0.5, 0.02, 0.38), CREAM, bevel=0.02))
    _smile(0.88, -0.6, 0, 0.02, "#7a5a1e")
    sphere("eye-l", (-0.12, -0.6, 1.0), 0.035, INK)
    sphere("eye-r", (0.12, -0.6, 1.0), 0.035, INK)
    random.seed(9)
    for i in range(9):
        a = random.random() * math.tau
        rr = 0.2 + random.random() * 0.52
        z = 1.7 + random.random() * 0.7
        x, y = math.cos(a) * rr, math.sin(a) * rr
        sphere(f"bubble-{i}", (x, y, z), 0.04 + random.random() * 0.045, "#ffe08a", emission=3.5)
    for i in range(3):
        star(f"laugh-star-{i}", (0.55 + i * 0.16, -0.2, 1.9 + i * 0.12), 0.1, 0.045, 0.015, "#ffe6a4", emission=3.0, rot=(0, 0, i))


# ── 15. piuma di uccello gigante ──────────────────────────────
def piuma():
    g = group("feather", rot=(R(12), R(24), R(-34)))
    parts = []
    parts.append(cyl("quill", (0, 0, 0), 0.055, 2.8, "#e8ddc4", verts=8, smooth=True))
    parts.append(cone("quill-tip", (0, 0, -1.48), 0.055, 0.005, 0.32, "#d8c8a6", verts=8))
    for i in range(18):
        t = i / 17
        z = -1.2 + t * 2.25
        length = 0.15 + math.sin(t * math.pi) * 0.72
        for side in (-1, 1):
            x = side * length * 0.55
            o = cube(f"barb-{i}-{side}", (x, 0, z), (length, 0.025, 0.075), "#f2e6cf", rot=(0, side * R(22), side * R(18)), bevel=0.01)
            parts.append(o)
    for i in range(5):
        z = 0.7 + i * 0.16
        parts.append(cube(f"mark-{i}", (0, -0.06, z), (0.12, 0.01, 0.05), "#9fb6bf", rot=(0, 0, R(12))))
    parent(parts, g)


# ── 16. chiave di bronzo ──────────────────────────────────────
def chiave():
    g = group("key", rot=(R(78), R(6), R(-18)))
    parts = []
    parts.append(torus("bow", (-0.78, 0, 0.05), 0.36, 0.09, BRASS, major=20, minor=7, metal=0.55, rough=0.3))
    for i in range(3):
        a = i * math.tau / 3
        parts.append(tube(f"spoke-{i}", (-0.78, 0, 0.05), (-0.78 + math.cos(a) * 0.29, 0, 0.05 + math.sin(a) * 0.29), 0.038, BRASS, metal=0.55, rough=0.3))
    parts.append(cyl("shaft", (-0.05, 0, 0.05), 0.085, 1.3, BRASS, verts=10, rot=(0, R(90), 0), smooth=True, metal=0.55, rough=0.3))
    parts.append(torus("collar", (0.34, 0, 0.05), 0.13, 0.04, BRASS_LIGHT, rot=(0, R(90), 0), major=14, minor=5, metal=0.6))
    for i, (x, h) in enumerate(((0.62, 0.2), (0.8, 0.28), (0.98, 0.16))):
        parts.append(cube(f"tooth-{i}", (x, 0, -0.08 - h / 2), (0.12, 0.09, h), BRASS, bevel=0.01, metal=0.55))
    parts.append(cone("tip", (1.18, 0, 0.05), 0.085, 0.015, 0.22, BRASS, verts=8, rot=(0, R(90), 0), metal=0.55))
    parts.append(tube("cord", (-0.98, 0, 0.18), (-1.08, 0.05, -0.5), 0.022, "#8d2f2f", metal=0, rough=0.9))
    for i in range(4):
        parts.append(sphere(f"tassel-{i}", (-1.07 + i * 0.045, 0.05, -0.6 - i * 0.05), 0.065, "#a33a3a", scale=(0.55, 0.55, 1.2), smooth=True))
    parent(parts, g)


# ── 17. teschio del poeta ─────────────────────────────────────
def teschio():
    g = group("skull", rot=(0, 0, R(-8)))
    parts = []
    parts.append(cube("book-1", (0, 0, 0.12), (1.25, 0.85, 0.18), "#5b2d2a", bevel=0.02))
    parts.append(cube("book-2", (0.05, 0, 0.3), (1.1, 0.75, 0.16), "#3b4f55", bevel=0.02))
    parts.append(cube("pages", (0.05, -0.35, 0.3), (1.0, 0.04, 0.12), CREAM, bevel=0.01))
    parts.append(sphere("cranium", (0, 0, 1.0), 0.56, "#d8cdb4", scale=(1, 0.92, 0.95), seg=20, ring=14, smooth=True, rough=0.7))
    parts.append(cube("jaw", (0, -0.28, 0.55), (0.58, 0.4, 0.28), "#c9bea4", bevel=0.08, rough=0.72))
    for i, x in enumerate((-0.25, 0.25)):
        parts.append(sphere(f"eye-{i}", (x, -0.43, 1.06), 0.17, "#2b211c", scale=(1, 0.55, 1.1), seg=12, ring=8))
        parts.append(sphere(f"eye-light-{i}", (x - 0.04, -0.55, 1.1), 0.035, "#ffe6a4", emission=2.5))
    parts.append(cone("nose", (0, -0.53, 0.85), 0.1, 0.03, 0.14, "#4a3b30", verts=3, rot=(R(90), 0, R(180))))
    for i in range(6):
        parts.append(cube(f"tooth-{i}", (-0.22 + i * 0.09, -0.48, 0.52), (0.06, 0.04, 0.1), CREAM, bevel=0.01))
    parts.append(torus("wreath", (0, 0, 1.25), 0.6, 0.055, "#6b7f4f", rot=(R(70), 0, 0), major=22, minor=6))
    for i in range(7):
        a = i * math.tau / 7
        parts.append(cube("laurel", (math.cos(a) * 0.6, 0.18 + math.sin(a) * 0.12, 1.25 + math.sin(a) * 0.55), (0.12, 0.03, 0.06), "#8da168", rot=(0, 0, a), bevel=0.01))
    parts.append(cyl("quill", (0.66, -0.18, 0.72), 0.025, 0.6, CREAM, rot=(0, R(20), R(-10)), verts=6))
    parent(parts, g)


# ── 18. pergamena delle maree ─────────────────────────────────
def pergamena():
    g = group("scroll", rot=(R(-6), R(3), R(4)))
    parts = []
    parts.append(cube("table", (0, 0, 0.12), (1.9, 1.35, 0.16), WOOD, bevel=0.03))
    parts.append(cube("paper", (0, 0, 0.23), (1.45, 1.0, 0.025), PAPER, bevel=0.005))
    for i in range(6):
        parts.append(cube(f"line-{i}", (-0.62 + (i % 2) * 0.03, -0.35 + i * 0.12, 0.255), (0.9 - (i % 3) * 0.12, 0.018, 0.012), "#6f5e48", rot=(0, 0, R(-2 + i)), bevel=0))
    parts.append(cyl("roll-l", (-0.78, 0, 0.26), 0.1, 1.0, "#e4d2ae", verts=12, rot=(R(90), 0, 0), smooth=True))
    parts.append(cyl("roll-r", (0.78, 0, 0.26), 0.1, 1.0, "#e4d2ae", verts=12, rot=(R(90), 0, 0), smooth=True))
    for i, x in enumerate((-0.78, 0.78)):
        parts.append(cyl(f"rod-{i}", (x, 0, 0.26), 0.035, 1.12, BRASS, verts=8, rot=(R(90), 0, 0), metal=0.5))
        parts.append(sphere(f"knob-{i}", (x, 0, 0.82), 0.08, BRASS_LIGHT, smooth=True, metal=0.55))
    parts.append(cyl("wax", (0.34, -0.35, 0.28), 0.16, 0.05, "#8d2f2f", verts=12))
    parts.append(star("seal-star", (0.34, -0.35, 0.305), 0.11, 0.05, 0.015, "#c95a4d"))
    parts.append(cyl("ink", (-0.58, -0.48, 0.35), 0.1, 0.2, "#2b2a3a", verts=10))
    parent(parts, g)


# ── 19. cassa di stelle ───────────────────────────────────────
def cassa():
    g = group("crate", rot=(0, 0, R(-4)))
    parts = []
    # cassa aperta
    parts.append(cube("box", (0, 0, 0.7), (1.8, 1.25, 1.2), WOOD, bevel=0.03))
    parts.append(cube("inner", (0, 0, 1.31), (1.55, 1.0, 0.04), "#24150f", bevel=0.01))
    for i in range(5):
        parts.append(cube(f"slat-{i}", (-0.7 + i * 0.35, -0.65, 0.7), (0.08, 0.03, 1.1), WOOD_DARK, bevel=0.005))
    for side in (-1, 1):
        parts.append(cube(f"rim-x-{side}", (0, side * 0.64, 1.3), (1.8, 0.08, 0.12), "#8a5d3b", bevel=0.01))
        parts.append(cube(f"rim-y-{side}", (side * 0.88, 0, 1.3), (0.08, 1.28, 0.12), "#8a5d3b", bevel=0.01))
    parts.append(cube("lid", (-0.15, 0.62, 1.78), (1.8, 1.1, 0.08), "#8a5d3b", rot=(R(-68), 0, 0), bevel=0.02))
    parts.append(cube("label", (0, -0.66, 0.95), (0.48, 0.02, 0.24), PAPER, bevel=0.005))
    parts.append(star("label-star", (0, -0.675, 0.99), 0.1, 0.045, 0.015, "#8d2f2f", rot=(R(90), 0, 0)))
    # stelle che escono, orientate verso la camera
    for i in range(6):
        x = -0.55 + i * 0.22
        z = 1.45 + math.sin(i * 1.3) * 0.18 + (i % 2) * 0.1
        parts.append(star(f"star-{i}", (x, -0.8, z), 0.28 - i * 0.012, 0.11, 0.045, "#ffe08a", emission=0.8, rot=(R(90), 0, R(-20 + i * 15))))
    for i in range(10):
        parts.append(sphere(f"dust-{i}", (-0.7 + i * 0.15, -0.75, 1.35 + (i % 4) * 0.14), 0.022, "#ffe6a4", emission=3.0))
    parts.append(sphere("glow", (0, 0, 1.25), 0.45, "#ffd98a", scale=(1, 0.7, 0.5), emission=0.55))
    parts.append(tube("rope", (0.8, -0.2, 0.3), (1.05, -0.35, 0.1), 0.03, "#b99a6a", metal=0, rough=0.9))
    parent(parts, g)


# ── 20. occhio di vetro del faro ──────────────────────────────
def occhio():
    g = group("lens", rot=(R(-8), 0, R(10)))
    parts = []
    parts.append(cyl("base", (0, 0, 0.1), 0.58, 0.18, BRASS, verts=16, bevel=0.03, metal=0.5))
    parts.append(cyl("post", (0, 0, 0.45), 0.16, 0.55, BRASS_DARK, verts=12, metal=0.4))
    parts.append(sphere("lens", (0, -0.1, 1.18), 0.72, "#cfe8e4", scale=(1, 0.35, 1), seg=24, ring=16, smooth=True, rough=0.08, emission=0.15))
    parts.append(torus("frame", (0, -0.1, 1.18), 0.74, 0.055, BRASS, rot=(R(90), 0, 0), major=28, minor=6, metal=0.55))
    for i in range(4):
        parts.append(torus(f"ring-{i}", (0, -0.3, 1.18), 0.2 + i * 0.14, 0.012, "#9cc8c4", rot=(R(90), 0, 0), major=28, minor=4))
    for i in range(3):
        a = -0.7 + i * 0.7
        parts.append(tube(f"arm-{i}", (math.sin(a) * 0.35, 0.1, 0.55), (math.sin(a) * 0.58, 0.1, 1.18 + math.cos(a) * 0.3), 0.045, BRASS, metal=0.5, rough=0.35))
    for i in range(4):
        a = i * math.tau / 4 + 0.4
        parts.append(cyl(f"beam-{i}", (math.cos(a) * 1.1, 0.5, 1.2 + math.sin(a) * 0.6), 0.015, 0.75, "#ffe6a4", rot=(R(90), 0, a), emission=1.5, verts=5))
    parent(parts, g)


# ── 21. scarpa del gigante ────────────────────────────────────
def scarpa():
    g = group("shoe", rot=(0, 0, R(-6)))
    parts = []
    parts.append(cube("sole", (0.05, 0, 0.16), (2.0, 0.9, 0.2), "#3f2a1e", bevel=0.09))
    parts.append(cube("heel", (-0.66, 0, 0.36), (0.5, 0.76, 0.3), "#352219", bevel=0.04))
    parts.append(sphere("foot", (0.28, 0, 0.52), 0.62, "#7a5238", scale=(1.35, 0.68, 0.75), smooth=True, rough=0.72))
    parts.append(cyl("shaft", (-0.45, 0, 0.92), 0.44, 0.95, "#6b462f", verts=16, smooth=True, rough=0.75))
    parts.append(torus("cuff", (-0.45, 0, 1.39), 0.44, 0.065, "#8a5d3b", major=20, minor=7, smooth=True))
    parts.append(sphere("toe-cap", (1.02, 0, 0.45), 0.3, "#8a5d3b", scale=(1.15, 0.85, 0.8), smooth=True))
    parts.append(cube("tongue", (-0.16, -0.37, 0.98), (0.34, 0.06, 0.6), "#5e3b26", rot=(R(-10), 0, 0), bevel=0.03))
    for i in range(4):
        z = 0.78 + i * 0.16
        parts.append(tube(f"lace-{i}", (-0.36, -0.47, z), (0.02, -0.47, z + 0.06), 0.018, "#e8d5b3", metal=0, rough=0.9))
        parts.append(sphere(f"eyelet-l-{i}", (-0.36, -0.47, z), 0.032, BRASS, metal=0.5))
        parts.append(sphere(f"eyelet-r-{i}", (0.02, -0.47, z + 0.06), 0.032, BRASS, metal=0.5))
    parts.append(cube("buckle", (-0.72, -0.38, 0.62), (0.22, 0.03, 0.18), BRASS, rot=(0, 0, R(8)), bevel=0.01, metal=0.5))
    parts.append(cube("buckle-hole", (-0.72, -0.4, 0.62), (0.13, 0.02, 0.09), "#3f2a1e", bevel=0.01))
    parts.append(cube("patch", (0.58, -0.5, 0.58), (0.3, 0.02, 0.25), "#a87954", rot=(0, 0, R(-10)), bevel=0.01))
    for i in range(4):
        parts.append(cube(f"stitch-{i}", (0.43 + i * 0.09, -0.515, 0.46), (0.03, 0.01, 0.06), "#e8d5b3", bevel=0))
    parts.append(cyl("flower-stem", (1.2, -0.2, 0.48), 0.015, 0.42, "#5f7d43", verts=5, rot=(R(12), R(-12), 0)))
    for i in range(5):
        a = i * math.tau / 5
        parts.append(sphere(f"petal-{i}", (1.2 + math.cos(a) * 0.09, -0.2 + math.sin(a) * 0.09, 0.73), 0.06, "#e8b7a2", scale=(1, 1, 0.45), smooth=True))
    sphere("flower-heart", (1.2, -0.2, 0.75), 0.045, GOLD, emission=0.4)
    parent(parts, g)


# ── 22. bilancia dei desideri ─────────────────────────────────
def bilancia():
    g = group("wish-scale", rot=(0, 0, R(-4)))
    parts = []
    parts.append(cyl("base", (0, 0, 0.15), 0.6, 0.2, BRASS_DARK, verts=16, bevel=0.03))
    parts.append(cyl("column", (0, 0, 1.0), 0.09, 1.5, BRASS, verts=10, metal=0.5, rough=0.3))
    parts.append(cyl("pivot", (0, 0, 1.78), 0.12, 0.16, BRASS_DARK, verts=12, rot=(0, R(90), 0)))
    parts.append(cube("beam", (0, 0, 1.8), (1.9, 0.09, 0.09), BRASS, bevel=0.02, metal=0.55, rough=0.3))
    parts.append(torus("finial", (0, 0, 1.93), 0.1, 0.03, BRASS_LIGHT, rot=(R(90), 0, 0), major=14, minor=5))
    for side, x in ((-1, -0.85), (1, 0.85)):
        parts.append(tube(f"chain-{side}", (x, 0, 1.75), (x, 0, 1.15), 0.018, BRASS_DARK, metal=0.4))
        parts.append(cyl(f"pan-{side}", (x, 0, 1.1), 0.3, 0.06, BRASS, verts=16, bevel=0.02, metal=0.45))
        parts.append(torus(f"pan-rim-{side}", (x, 0, 1.13), 0.3, 0.025, BRASS_LIGHT, major=18, minor=5, metal=0.5))
    # desideri: cuore sul piatto sinistro, piuma sul destro
    parts.append(sphere("wish-heart-l", (-0.93, 0, 1.25), 0.1, "#b4483f", scale=(1, 0.7, 1), smooth=True))
    parts.append(sphere("wish-heart-r", (-0.77, 0, 1.25), 0.1, "#b4483f", scale=(1, 0.7, 1), smooth=True))
    parts.append(cone("wish-heart-tip", (-0.85, 0, 1.16), 0.12, 0.01, 0.2, "#b4483f", verts=4, rot=(R(180), R(45), 0)))
    parts.append(cube("wish-feather", (0.85, 0, 1.3), (0.42, 0.02, 0.08), CREAM, rot=(0, R(-20), R(10)), bevel=0.01))
    parent(parts, g)


# ── 23. fungo lunare ──────────────────────────────────────────
def fungo():
    g = group("mushroom", rot=(0, 0, R(-5)))
    parts = []
    parts.append(cyl("log", (0, 0, 0.16), 0.62, 0.3, "#5e4430", verts=10, bevel=0.03))
    parts.append(cyl("stem", (0, 0, 0.72), 0.16, 0.8, "#d8cfb8", verts=10, smooth=True, rough=0.8))
    parts.append(sphere("cap", (0, 0, 1.18), 0.62, "#b6a8d4", scale=(1, 1, 0.55), seg=20, ring=12, smooth=True, rough=0.65))
    parts.append(cyl("gills", (0, 0, 1.05), 0.5, 0.08, "#e8ddc4", verts=20))
    for i, (x, z, r) in enumerate(((-0.38, 1.22, 0.07), (-0.2, 1.3, 0.09), (0.0, 1.33, 0.1), (0.2, 1.3, 0.09), (0.38, 1.22, 0.07))):
        sphere(f"moon-{i}", (x, -0.42, z), r, "#f4ecd0", seg=10, ring=7, emission=0.5)
    for i in range(7):
        a = i * math.tau / 7
        parts.append(cone(f"grass-{i}", (math.cos(a) * 0.55, math.sin(a) * 0.55, 0.4), 0.04, 0.005, 0.35, "#6f8a55", verts=4, rot=(R(20), R(10), a)))
    for i in range(4):
        parts.append(sphere(f"spore-{i}", (-0.3 + i * 0.2, -0.2, 1.5 + (i % 2) * 0.12), 0.025, "#e8d9ff", emission=2.4))
    parent(parts, g)


# ── 24. valigia dei viaggi mai fatti ──────────────────────────
def valigia():
    g = group("suitcase", rot=(0, R(-6), R(4)))
    parts = []
    parts.append(cube("case", (0, 0, 0.72), (1.8, 0.72, 1.2), "#7a4e35", bevel=0.08, rough=0.85))
    parts.append(cube("band-l", (-0.55, -0.38, 0.72), (0.11, 0.02, 1.18), "#5a3423", bevel=0.01))
    parts.append(cube("band-r", (0.55, -0.38, 0.72), (0.11, 0.02, 1.18), "#5a3423", bevel=0.01))
    parts.append(torus("handle", (0, -0.1, 1.38), 0.24, 0.055, "#5a3423", rot=(R(90), 0, 0), scale=(1, 1, 0.55), major=16, minor=6, smooth=True))
    parts.append(cube("tag", (0.7, -0.43, 1.05), (0.22, 0.015, 0.16), PAPER, rot=(0, 0, R(-12)), bevel=0.005))
    parts.append(star("tag-star", (0.7, -0.445, 1.05), 0.05, 0.022, 0.01, "#8d2f2f"))
    for i, (x, z, c) in enumerate(((-0.35, 0.95, "#4f9487"), (0.05, 0.62, "#c9973f"), (0.42, 0.9, "#9c3d36"), (-0.2, 0.45, "#6f9aa4"))):
        parts.append(cube(f"sticker-{i}", (x, -0.395, z), (0.22, 0.012, 0.14), c, rot=(0, 0, R(-10 + i * 8)), bevel=0.005))
    for i, x in enumerate((-0.8, 0.8)):
        parts.append(sphere(f"corner-{i}", (x, -0.38, 0.22), 0.09, BRASS, scale=(1, 0.4, 1), metal=0.5))
        parts.append(sphere(f"corner-t-{i}", (x, -0.38, 1.22), 0.09, BRASS, scale=(1, 0.4, 1), metal=0.5))
    parts.append(tube("strap", (-0.55, 0.38, 1.3), (-0.55, 0.38, 0.2), 0.025, "#4b2e20", metal=0, rough=0.9))
    parent(parts, g)


# ── 25. corvo meccanico ──────────────────────────────────────
def corvo():
    g = group("raven", rot=(0, 0, R(-10)))
    parts = []
    parts.append(cyl("perch", (0, 0, 0.16), 0.55, 0.16, WOOD, verts=12, bevel=0.02))
    parts.append(cyl("perch-post", (0, 0, 0.55), 0.07, 0.7, BRASS, verts=8, metal=0.45))
    parts.append(torus("perch-ring", (0, 0, 0.92), 0.28, 0.035, BRASS, major=18, minor=5, metal=0.5))
    parts.append(sphere("body", (0, 0, 1.2), 0.42, "#2f3440", scale=(1.2, 0.75, 0.85), seg=18, ring=12, smooth=True, rough=0.4, metal=0.2))
    parts.append(sphere("head", (0.42, 0, 1.5), 0.26, "#3a404c", scale=(1, 0.9, 0.9), seg=14, ring=10, smooth=True, rough=0.35, metal=0.25))
    parts.append(cone("beak", (0.7, 0, 1.48), 0.11, 0.01, 0.34, BRASS, verts=8, rot=(0, R(90), 0), metal=0.55, rough=0.3))
    parts.append(sphere("eye", (0.52, -0.16, 1.56), 0.045, "#ffe08a", emission=4.0))
    parts.append(cyl("eye-ring", (0.52, -0.2, 1.56), 0.07, 0.02, BRASS, verts=12, rot=(R(90), 0, 0), metal=0.5))
    # ali
    for side in (-1, 1):
        wing = cube(f"wing-{side}", (0, side * 0.45, 1.25), (0.5, 0.55, 0.06), "#252a34", rot=(side * R(28), 0, side * R(-18)), bevel=0.02, rough=0.45, metal=0.2)
        parts.append(wing)
        for i in range(3):
            parts.append(cube(f"feather-{side}-{i}", (-0.2 - i * 0.1, side * (0.63 + i * 0.03), 1.2 - i * 0.03), (0.3 - i * 0.06, 0.03, 0.08), "#3a404c", rot=(side * R(30), 0, side * R(-30)), bevel=0.005))
    parts.append(cube("tail", (-0.55, 0, 1.05), (0.45, 0.15, 0.06), "#252a34", rot=(0, R(-20), 0), bevel=0.01))
    parts.append(torus("gear", (0.1, -0.33, 1.2), 0.13, 0.03, BRASS, rot=(R(90), 0, 0), major=14, minor=5, metal=0.55))
    for i in range(6):
        a = i * math.tau / 6
        parts.append(cube(f"gear-tooth-{i}", (0.1 + math.cos(a) * 0.16, -0.33, 1.2 + math.sin(a) * 0.16), (0.04, 0.03, 0.04), BRASS, rot=(0, R(90), a), metal=0.55))
    parts.append(cyl("key", (-0.2, 0.38, 1.28), 0.04, 0.28, BRASS, rot=(0, R(90), 0), verts=6, metal=0.55))
    parts.append(torus("key-ring", (-0.38, 0.38, 1.28), 0.1, 0.03, BRASS_LIGHT, rot=(0, R(90), 0), major=12, minor=5, metal=0.55))
    for i in range(3):
        parts.append(tube(f"leg-{i}", (-0.15 + i * 0.15, 0, 0.9), (-0.15 + i * 0.15, -0.05, 0.92), 0.025, BRASS_DARK, metal=0.4))
    parent(parts, g)


# ── 26. conchiglia che contiene il mare ──────────────────────
def conchiglia():
    g = group("shell", rot=(R(-6), R(-8), R(-6)))
    parts = []
    parts.append(cyl("sand", (0, 0, 0.12), 0.66, 0.18, "#d8c49a", verts=14, bevel=0.03))
    # conchiglia a ventaglio costruita come mesh: si legge subito
    hinge = (0, 0, 0.38)
    arc = []
    for i in range(9):
        a = -1.15 + (i / 8) * 2.3
        arc.append((math.sin(a) * 0.95, 0, 0.38 + math.cos(a) * 1.05))
    verts = [hinge] + arc
    faces = [(0, i + 1, i + 2) for i in range(8)]
    mesh = bpy.data.meshes.new("scallop")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    shell = bpy.data.objects.new("scallop", mesh)
    bpy.context.scene.collection.objects.link(shell)
    shell.data.materials.append(mat("#e8cdb4", rough=0.68))
    sol = shell.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = 0.18
    sol.offset = 0
    bev = shell.modifiers.new("bevel", "BEVEL")
    bev.width = 0.03
    bev.segments = 2
    parts.append(shell)
    # costole
    for i, point in enumerate(arc):
        front = (point[0] * 0.97, -0.12, point[2] * 0.97)
        parts.append(tube(f"rib-{i}", (hinge[0], -0.12, hinge[2]), front, 0.022, "#cfa98a", metal=0, rough=0.7))
        parts.append(sphere(f"edge-{i}", (point[0], -0.06, point[2]), 0.055, "#f2e0c8", seg=10, ring=8, smooth=True))
        inner = (hinge[0] + (point[0] - hinge[0]) * 0.55, -0.13, hinge[2] + (point[2] - hinge[2]) * 0.55)
        parts.append(tube(f"rib-inner-{i}", (hinge[0], -0.13, hinge[2]), inner, 0.012, "#d9b49b", metal=0, rough=0.7))
    # cerniera e perla
    parts.append(cyl("hinge", (0, 0, 0.36), 0.16, 0.22, "#c9a87e", verts=10, rot=(R(90), 0, 0)))
    parts.append(sphere("pearl", (0.0, -0.2, 0.62), 0.14, "#f8f0e0", seg=14, ring=10, smooth=True, emission=0.5))
    parts.append(sphere("pearl-glow", (0.0, -0.3, 0.62), 0.05, "#9ed8e0", emission=2.5))
    for i in range(4):
        parts.append(sphere(f"bubble-{i}", (-0.3 + i * 0.2, -0.3, 1.5 + (i % 2) * 0.12), 0.028, "#bde8e8", emission=1.5))
    parent(parts, g)


# ── 27. clessidra al contrario ───────────────────────────────
def clessidra():
    g = group("hourglass", rot=(0, 0, R(4)))
    parts = []
    parts.append(cyl("base", (0, 0, 0.14), 0.58, 0.16, WOOD, verts=14, bevel=0.02))
    parts.append(cyl("top", (0, 0, 2.1), 0.58, 0.16, WOOD, verts=14, bevel=0.02))
    parts.append(cyl("base-ring", (0, 0, 0.24), 0.5, 0.04, BRASS, verts=18, metal=0.5))
    parts.append(cyl("top-ring", (0, 0, 2.0), 0.5, 0.04, BRASS, verts=18, metal=0.5))
    for i in range(4):
        a = i * math.tau / 4 + math.pi / 4
        parts.append(cyl(f"post-{i}", (math.cos(a) * 0.49, math.sin(a) * 0.49, 1.12), 0.035, 1.9, BRASS, verts=8, metal=0.5))
    # contorno di vetro: anelli e doghe sottili
    for z, r in ((0.7, 0.3), (0.9, 0.22), (1.06, 0.13), (1.14, 0.13), (1.3, 0.22), (1.5, 0.3)):
        parts.append(torus(f"glass-ring-{z}", (0, 0, z), r, 0.014, "#a9d8d4", major=20, minor=4, rough=0.1))
    for i in range(6):
        a = i * math.tau / 6
        x1, y1 = math.cos(a) * 0.3, math.sin(a) * 0.3
        x2, y2 = math.cos(a) * 0.13, math.sin(a) * 0.13
        parts.append(tube(f"glass-rib-top-{i}", (x1, y1, 1.5), (x2, y2, 1.1), 0.01, "#a9d8d4", metal=0, rough=0.1))
        parts.append(tube(f"glass-rib-low-{i}", (x2, y2, 1.1), (x1, y1, 0.7), 0.01, "#a9d8d4", metal=0, rough=0.1))
    # sabbia
    parts.append(cone("sand-bottom", (0, 0, 0.8), 0.3, 0.02, 0.22, "#d8b06a", verts=18))
    parts.append(cone("sand-top", (0, 0, 1.38), 0.21, 0.02, 0.13, "#d8b06a", verts=18, rot=(R(180), 0, 0)))
    for i in range(10):
        parts.append(sphere(f"up-{i}", (math.sin(i * 0.8) * 0.02, 0, 0.92 + i * 0.048), 0.022, "#ffe08a", emission=2.2))
    parts.append(star("reverse", (0, -0.5, 1.1), 0.09, 0.04, 0.012, BRASS_LIGHT, rot=(R(90), 0, 0)))
    parent(parts, g)


# ── 28. bomba di carnevale ───────────────────────────────────
def bomba():
    g = group("bomb", rot=(0, 0, R(-6)))
    parts = []
    parts.append(sphere("ball", (0, 0, 0.9), 0.68, "#7c2f30", seg=20, ring=14, smooth=True, rough=0.35, metal=0.15))
    parts.append(torus("band", (0, 0, 0.9), 0.68, 0.055, GOLD, rot=(R(90), 0, 0), scale=(1, 1, 0.6), major=22, minor=6, metal=0.5))
    parts.append(cyl("cap", (0, 0, 1.55), 0.2, 0.28, "#3b2a1c", verts=12))
    parts.append(cone("party-hat", (0, 0, 1.85), 0.35, 0.02, 0.55, TEAL, verts=12))
    for i in range(4):
        a = i * math.tau / 4
        parts.append(sphere(f"hat-dot-{i}", (math.cos(a) * 0.2, math.sin(a) * 0.2, 1.75), 0.04, GOLD, emission=0.5))
    # miccia a spirale
    for i in range(4):
        parts.append(tube(f"fuse-{i}", (0.35 + i * 0.12, 0, 1.55 - i * 0.05), (0.45 + i * 0.12, 0.08, 1.4 - i * 0.1), 0.025, "#b99a6a", metal=0, rough=0.9))
    parts.append(sphere("spark", (0.82, 0.1, 1.15), 0.09, "#ffe08a", emission=6.0))
    for i in range(7):
        a = i * math.tau / 7
        parts.append(star(f"confetti-{i}", (math.cos(a) * (0.85 + (i % 3) * 0.12), math.sin(a) * 0.3, 1.4 + (i % 4) * 0.15), 0.09, 0.04, 0.01, [GOLD, TEAL, CREAM, PINK][i % 4], rot=(0, 0, a)))
    _smile(0.92, -0.67, 0, 0.02, GOLD)
    sphere("eye-l", (-0.2, -0.68, 1.05), 0.04, GOLD, emission=1.0)
    sphere("eye-r", (0.2, -0.68, 1.05), 0.04, GOLD, emission=1.0)
    parent(parts, g)


# ── 29. giradischi dei ricordi ───────────────────────────────
def giradischi():
    g = group("gramophone", rot=(0, 0, R(-6)))
    parts = []
    parts.append(cube("box", (0, 0, 0.38), (1.8, 1.2, 0.5), WOOD, bevel=0.05))
    parts.append(cube("top", (0, 0, 0.65), (1.7, 1.1, 0.06), WOOD_DARK, bevel=0.02))
    parts.append(cyl("platter", (-0.25, 0, 0.73), 0.5, 0.06, "#25252b", verts=24, bevel=0.01))
    parts.append(cyl("record", (-0.25, 0, 0.77), 0.4, 0.02, "#0f0f12", verts=24))
    parts.append(torus("record-label", (-0.25, 0, 0.79), 0.13, 0.02, "#9c3d36", major=14, minor=4))
    parts.append(tube("tone-arm", (0.1, -0.2, 0.82), (0.42, 0.1, 1.02), 0.035, BRASS, metal=0.55))
    parts.append(cyl("horn-base", (0.35, 0.1, 1.05), 0.1, 0.3, BRASS, verts=10, metal=0.5))
    parts.append(cone("horn", (0.55, 0.2, 1.55), 0.12, 0.62, 1.0, BRASS, verts=20, rot=(R(-35), R(25), 0), smooth=True, metal=0.55, rough=0.3))
    parts.append(torus("horn-lip", (0.78, 0.33, 1.98), 0.62, 0.05, BRASS_LIGHT, rot=(R(90), R(-35), R(25)), major=24, minor=6, metal=0.6))
    parts.append(cyl("crank", (-0.9, 0.45, 0.55), 0.04, 0.3, BRASS, rot=(0, R(90), 0), verts=6, metal=0.5))
    parts.append(torus("crank-ring", (-1.05, 0.45, 0.55), 0.1, 0.028, BRASS, rot=(0, R(90), 0), major=12, minor=5, metal=0.55))
    for i in range(4):
        z = 1.15 + i * 0.22
        sphere(f"note-head-{i}", (0.05 + i * 0.18, 0.02, z), 0.06, GOLD, emission=1.2)
        parts.append(cyl(f"note-stem-{i}", (0.1 + i * 0.18, 0.02, z + 0.12), 0.012, 0.28, GOLD, verts=5, emission=0.8))
    parent(parts, g)


BUILDERS = {
    "lucciole": lucciole,
    "orologio": orologio,
    "teiera": teiera,
    "sfera": sfera,
    "nave": nave,
    "zucca": zucca,
    "elmo": elmo,
    "incudine": incudine,
    "cuore": cuore,
    "uovo": uovo,
    "meteorite": meteorite,
    "pianoforte": pianoforte,
    "campana": campana,
    "risate": risate,
    "piuma": piuma,
    "chiave": chiave,
    "teschio": teschio,
    "pergamena": pergamena,
    "cassa": cassa,
    "occhio": occhio,
    "scarpa": scarpa,
    "bilancia": bilancia,
    "fungo": fungo,
    "valigia": valigia,
    "corvo": corvo,
    "conchiglia": conchiglia,
    "clessidra": clessidra,
    "bomba": bomba,
    "giradischi": giradischi,
}
