"""Builds all Blender-sculpted monuments and environment props for Oak Hill Cemetery.

Every model is sculpted twice from one function (see kit.py): the dense version is baked in Cycles onto the
light one. Exports, next to the textures they share:
  - tombs.glb + textures/tombs_{color,normal,orm}.webp : the Spoon River monuments (George Gray's marble boat
    with furled sail, Chase Henry's urn with flowering weed, Judge Somers' unmarked sunken stone, Knowlt
    Hoheimer's winged figure on granite, Fiddler Jones's stone, the Oak Hill entrance arch ...)
  - props.glb + textures/props_{color,normal,orm}.webp : landmarks, trees, lamps, fences, benches, offerings.

`-- <models dir> [tombs|props] [--draft]` builds one library, or bakes small for a quick look.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Vector  # noqa: E402

from common import TAU, compact, export, out_dir, reset, rot  # noqa: E402
from kit import cell, clamp, gauss, lerp, library, smooth  # noqa: E402
from sculpts import (BRASS, GRANITE, GRANITE_DK, IRON, LIME, LIME_DK, MARBLE, MARBLE_HI, SAND, SAND_DK, angel, ashlar,  # noqa: E402
                     braid, cornice, drape, lantern, letters, moss, plinth, roof, sprig, tablet, urn)

DRAFT = "--draft" in sys.argv


# ---------------------------------------------------------------------------
# 1. TOMBS & MONUMENTS: every mesh centred at the origin, z = 0 ground
# ---------------------------------------------------------------------------

def hill_arch(m):
    """Grand Oak Hill Cemetery entrance monument ("The Hill")."""
    for s in (1, -1):
        x = s * 1.95
        m.tf.translation.x = x
        plinth(m, 0, 0.42, 0.47, GRANITE_DK, "granite", lip=0.07)
        ashlar(m, (0, 0, 1.38), (0.72, 0.72, 1.98), LIME, 0.28, 0.42)
        cornice(m, 2.34, 0.26, 0.37, LIME_DK, "limestone", out=0.09)
        m.density = 1.4
        m.lathe((0, 0, 2.60), [(0.20, 0), (0.20, 0.03), (0.13, 0.06), (0.10, 0.11), (0.20, 0.17), (0.235, 0.26), (0.21, 0.35), (0.12, 0.44), (0.07, 0.47), (0.085, 0.50), (0.05, 0.54), (0.004, 0.56)],
                MARBLE, "marble", (14, 64), curve=14, wave=(lambda a, t, h: 1 + 0.03 * math.sin(a * 12) * gauss(t, 0.45, 0.18)) if m.hi else None, cap=False)
        m.density = 1.0
        m.tf.translation.x = 0
        m.sweep([(x - s * 0.34, 0, 2.08), (x - s * 0.42, 0, 2.18), (x - s * 0.50, 0, 2.17), (x - s * 0.50, 0, 2.10)], 0.014, IRON, "iron", sides=(5, 12), steps=(5, 16))
        lantern(m, (x - s * 0.50, 0, 2.11), 0.78)
    quarter = rot(math.pi / 2, 0, 0)
    m.ring((0, 0, 2.45), 1.95, 0.042, IRON, seg=(30, 90), sides=(6, 16), a1=math.pi, r=quarter)
    m.ring((0, 0, 2.45), 1.66, 0.030, IRON, seg=(28, 90), sides=(5, 16), a1=math.pi, r=quarter)
    for k in range(1, 14):
        a = math.pi * k / 14
        o = Vector((math.cos(a), 0, math.sin(a)))
        c = Vector((0, 0, 2.45))
        m.rod(c + o * 1.66, c + o * 1.95, 0.013, IRON, sides=(4, 10))
        if k % 2:            # scrolls between the hoops
            q = c + Vector((math.cos(a + math.pi / 28), 0, math.sin(a + math.pi / 28))) * 1.805
            m.ring(q, 0.075, 0.011, IRON, seg=(9, 30), sides=(4, 10), r=quarter)
        m.lathe(c + o * 1.985, [(0.022, 0), (0.030, 0.03), (0.004, 0.14)], IRON, "iron", (4, 12), r=rot(0, math.pi / 2 - a, 0), cap=False)
    m.density = 2.2
    m.box((0, -0.005, 4.24), (1.50, 0.07, 0.36), IRON, "iron", 0.02)
    m.box((0, -0.045, 4.24), (1.36, 0.03, 0.26), "6b4f22", "brass", 0.008)
    if m.hi:
        letters(m, "OAK HILL", 0.20, (0, -0.062, 4.24), 0.006, "f0c468", "brass")
    m.density = 1.0
    # low memorial lectern beneath the arch
    m.prism((0, -0.35, 0), 0.54, 0.34, [(0, 0), (0, 0.12), (-0.03, 0.17), (-0.06, 0.18)], GRANITE_DK, "granite")
    m.box((0, -0.35, 0.45), (0.82, 0.42, 0.62), LIME, "limestone", 0.02, rot(0.12, 0, 0))


def headstone_arch(m):
    """Classic Illinois round-topped limestone headstone with a willow carved in the lunette."""
    plinth(m, 0, 0.20, 0.53, LIME_DK, "limestone", hy=0.28, lip=0.05)
    plinth(m, 0.20, 0.10, 0.45, LIME_DK, "limestone", hy=0.21, lip=0.04)
    hw, seg = 0.39, m.n(10, 48)
    out = [(-hw, 0), (hw, 0), (hw, 0.86), (hw - 0.05, 0.90)]
    out += [(math.cos(math.pi * i / seg) * (hw - 0.05), 0.90 + math.sin(math.pi * i / seg) * 0.29) for i in range(1, seg)]
    out += [(-hw + 0.05, 0.90), (-hw, 0.86)]
    m.slab(out, 0.20, LIME, "limestone", (0, 0, 0.28), 0.018)
    tablet(m, (0, -0.105, 0.84), (0.56, 0.02, 0.64), MARBLE)
    if m.hi:       # the willow and its urn
        y, z = -0.104, 1.20
        m.sweep([(0.02, y, z - 0.02), (0.03, y, z + 0.07), (0.0, y, z + 0.16)], [0.014, 0.010, 0.006], LIME, "limestone")
        for k in range(11):
            x = (k - 5) * 0.040
            h = 0.175 - 2.2 * x * x
            m.sweep([(0.01, y, z + 0.13), (x * 0.6, y - 0.004, z + h), (x, y - 0.005, z + h - 0.04), (x * 1.18, y, z + h - 0.13)], [0.005, 0.009, 0.010, 0.004], LIME, "limestone")
        m.ball((-0.10, y, z + 0.015), (0.028, 0.014, 0.030), LIME, "limestone")
        ring = [(math.cos(math.pi * i / 24) * 0.305, y, 1.18 + math.sin(math.pi * i / 24) * 0.255) for i in range(25)]
        m.sweep(ring, 0.009, LIME, "limestone", steps=(8, 60))
    moss(m, [(-0.38, -0.22, 0.17, 0.10), (0.36, 0.20, 0.17, 0.11), (0.44, -0.20, 0.06, 0.13)])


def headstone_gothic(m):
    """Pointed Gothic Revival headstone with a trefoil and ivy."""
    plinth(m, 0, 0.22, 0.56, GRANITE_DK, "granite", hy=0.29, lip=0.05)
    plinth(m, 0.22, 0.12, 0.46, GRANITE, "granite", hy=0.22, lip=0.05)
    hw, seg = 0.38, m.n(7, 26)
    right = [(hw * (2 * math.cos(t) - 1), 0.92 + hw * 2 * math.sin(t) * 0.82) for t in [math.pi / 3 * i / seg for i in range(seg + 1)]]
    out = [(-hw, 0), (hw, 0)] + right + [(-x, z) for x, z in reversed(right[:-1])]
    m.slab(out, 0.22, LIME, "limestone", (0, 0, 0.30), 0.022)
    tablet(m, (0, -0.115, 0.90), (0.50, 0.02, 0.70), MARBLE)
    if m.hi:
        y = -0.113
        for k in range(3):
            a = math.pi / 2 + k * TAU / 3
            m.ring((math.cos(a) * 0.052, y, 1.43 + math.sin(a) * 0.052), 0.050, 0.011, LIME, "limestone", r=rot(math.pi / 2, 0, 0))
        m.ring((0, y, 1.43), 0.122, 0.010, LIME, "limestone", r=rot(math.pi / 2, 0, 0))
        edge = [(x * 0.86, y, 0.30 + 0.92 + (z - 0.92) * 0.88) for x, z in right]
        m.sweep(edge, 0.010, LIME, "limestone", steps=(8, 50))
        m.sweep([(-x, a, z) for x, a, z in edge], 0.010, LIME, "limestone", steps=(8, 50))
        for s in (1, -1):
            sprig(m, (s * 0.315, y + 0.003, 0.50), (s * 0.315, y + 0.003, 1.20), 8, 0.026, LIME, bend=0.012 * s)
    # finial cross
    m.box((0, 0, 1.845), (0.045, 0.05, 0.20), LIME, "limestone", 0.008)
    m.box((0, 0, 1.870), (0.13, 0.05, 0.042), LIME, "limestone", 0.008)
    moss(m, [(0.34, -0.24, 0.19, 0.11), (-0.44, -0.18, 0.05, 0.12)])


def obelisk(m):
    """Tall marble obelisk on a stepped pedestal (prominent townsfolk)."""
    plinth(m, 0, 0.28, 0.64, GRANITE_DK, "granite", lip=0.06)
    plinth(m, 0.28, 0.30, 0.49, GRANITE, "granite", lip=0.07)
    m.prism((0, 0, 0.57), 0.36, 0.36, [(0.03, 0), (0.03, 0.04), (0, 0.07), (0, 0.50), (0.015, 0.52)], MARBLE, "marble", 0.014)
    cornice(m, 1.09, 0.11, 0.36, MARBLE_HI, "marble", out=0.045)
    tablet(m, (0, -0.37, 0.86), (0.48, 0.02, 0.38), MARBLE_HI)
    m.prism((0, 0, 1.20), 0.265, 0.265, [(0.02, 0), (0.02, 0.05), (0, 0.08), (-0.130, 1.60), (-0.263, 1.90)], MARBLE, "marble", 0.007)
    if m.hi:       # a laurel wreath and a ruled border on the shaft
        slope = lambda z: -(0.265 - 0.130 * (z - 1.28) / 1.52)
        for k in range(18):
            a = TAU * k / 18
            z = 1.66 + math.sin(a) * 0.115
            m.ball((math.cos(a) * 0.115, slope(z) - 0.002, z), (0.034, 0.011, 0.014), MARBLE_HI, "marble", r=rot(0, -(a + 1.25), 0))
        for s in (1, -1):
            m.rod((s * 0.215, slope(1.36), 1.36), (s * 0.118, slope(2.66), 2.66), 0.006, MARBLE, "marble")
            sprig(m, (s * 0.02, slope(1.53) - 0.002, 1.53), (s * 0.10, slope(1.45) - 0.002, 1.45), 3, 0.022, MARBLE_HI, "marble", 0.01)


def urn_weed(m):
    """Chase Henry's EXACT monument: "a marble block, topped by an urn, / Wherein Nature, in a mood ironical, /
    Has sown a flowering weed"."""
    plinth(m, 0, 0.24, 0.59, GRANITE_DK, "granite", lip=0.07)
    m.prism((0, 0, 0.22), 0.42, 0.42, [(0.04, 0), (0.04, 0.05), (0, 0.09), (0, 0.90), (0.01, 0.92)], MARBLE, "marble", 0.016)
    tablet(m, (0, -0.43, 0.68), (0.60, 0.02, 0.58), MARBLE_HI)
    cornice(m, 1.13, 0.14, 0.42, MARBLE_HI, "marble", out=0.06)
    if m.hi:
        for s in (1, -1):
            sprig(m, (s * 0.36, -0.421, 0.42), (s * 0.36, -0.421, 0.95), 7, 0.026, MARBLE, "marble", 0.01 * s)
    m.density = 1.7
    urn(m, 1.27, 1.08, open_=True)
    m.density = 1.0
    # the weed, in rude health
    m.ball((0, 0, 1.90), (0.20, 0.20, 0.03), "3a2f22", "moss", seg=(10, 20), rings=(4, 8))
    c = (0, 0, 1.75)
    for k in range(9):
        a = k * TAU / 9 + 0.2
        d = Vector((math.cos(a), math.sin(a), 0))
        m.card(d * 0.05 + Vector((0, 0, 1.88)), Vector((-d.y, d.x, 0)) * 0.15, d * (0.34 + 0.06 * (k % 3)) + Vector((0, 0, 0.34 - 0.10 * (k % 2))), cell("weed"), "e8f0d0", c, 0.5, bend=-0.16)
    for k, (x, y, h) in enumerate(((0.06, -0.05, 0.56), (-0.10, 0.04, 0.42), (0.13, 0.08, 0.38), (-0.03, -0.12, 0.34))):
        top = Vector((x * 1.5, y * 1.5, 1.90 + h))
        m.limb([(x * 0.3, y * 0.3, 1.88), (x, y, 1.90 + h * 0.5), tuple(top)], [0.011, 0.009, 0.006], sides=4, steps=3, tint=0.5)
        for q in range(2):
            a = 0.5 * k + q * math.pi / 2
            m.card(top - Vector((0, 0, 0.10)) + Vector((0, -0.01, 0)), Vector((math.cos(a), math.sin(a), 0)) * 0.10, (0, -0.02, 0.20), cell("bloom"), "ffffff", c, 0.3)
        m.card(top + Vector((0, 0.10, 0.012)), (0.10, 0, 0), (0, -0.20, 0.02), cell("bloom"), "ffffff", c, 0.8)


def unmarked_stone(m):
    """Judge Somers' EXACT grave: "I lie here unmarked, forgotten". A sunken rough slab swallowed by the turf."""
    def rock(c, s, seed, tilt):
        f = lambda u, v: (
            lambda d: Vector((d.x * s[0], d.y * s[1], d.z * s[2])) * (
                1 + 0.10 * math.sin(d.x * 5 + seed) * math.cos(d.y * 4 + seed * 2) + 0.06 * math.sin(d.z * 9 + d.x * 7 + seed)
                + (0.022 * math.sin(d.x * 23 + 5 * d.z + seed) * math.sin(d.z * 19 - 4 * d.y) if m.hi else 0))
        )(_cube(u, v))
        m.grid(f, (16, 110), (11, 80), GRANITE, "rock", closed=True, cap0=True, cap1=True, r=tilt, at=c)
    m.density = 1.4
    rock((0, 0, 0.05), (0.50, 0.27, 0.16), 1.0, rot(0.10, 0.08, -0.08))
    rock((0.02, 0.03, 0.34), (0.35, 0.10, 0.33), 4.0, rot(0.20, 0.13, -0.10))
    m.density = 1.0
    moss(m, [(-0.28, -0.16, 0.10, 0.17), (0.30, 0.10, 0.09, 0.19), (0.05, -0.22, 0.06, 0.20), (-0.10, 0.10, 0.60, 0.07)])
    for k in range(7):
        a = k * 0.9
        m.card((math.cos(a) * 0.44, math.sin(a) * 0.28, -0.02), Vector((-math.sin(a), math.cos(a), 0)) * 0.24, (0, 0, 0.34), cell(("grass_a", "grass_b", "weed")[k % 3]), "dfe6c8", (0, 0, -0.5), 1.0)
    for x, y, r in ((0.28, -0.10, 0.5), (-0.20, -0.14, -0.4)):       # ivy climbing where a name should be
        m.card((x * 0.8, y - 0.02, 0.02), (0.20, 0.02, 0), (r * 0.10, 0.10, 0.52), cell("ivy"), "ffffff", (0, 1, 0), 0.2)


def _cube(u, v):
    """A rounded block from a sphere's parameters."""
    a, e = TAU * u, (v - 0.5) * math.pi * 0.98
    d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
    k = (abs(d.x) ** 5 + abs(d.y) ** 5 + abs(d.z) ** 5) ** (-1 / 5)
    return d * k


def boat_monument(m):
    """George Gray's EXACT monument: "The marble which was chiseled for me- / A boat with a furled sail at rest in a harbor."."""
    plinth(m, 0, 0.24, 0.68, GRANITE_DK, "granite", hy=0.43, lip=0.06)
    m.prism((0, 0, 0.22), 0.57, 0.34, [(0.04, 0), (0.04, 0.05), (0, 0.08), (0, 0.58), (0.01, 0.60)], MARBLE, "marble", 0.016)
    cornice(m, 0.80, 0.10, 0.57, MARBLE_HI, "marble", hy=0.34, out=0.04)
    tablet(m, (0, -0.35, 0.56), (0.82, 0.02, 0.42), MARBLE_HI)
    m.density = 1.8

    def sea(u, v):
        x, y = lerp(-0.57, 0.57, u), lerp(-0.34, 0.34, v)
        edge = smooth(0, 0.06, min(u, 1 - u)) * smooth(0, 0.08, min(v, 1 - v))
        w = 0.5 + 0.5 * math.sin(x * 21 + 2.2 * math.sin(y * 9) + 0.6)
        w = w ** 1.8 * 0.040 + (0.006 * math.sin(x * 60 + y * 31) + 0.005 * math.sin(y * 70 - x * 22) if m.hi else 0)
        near = gauss((x / 0.50) ** 2 + (y / 0.20) ** 2, 1.0, 0.35) * 0.018        # the water laps at the hull
        return Vector((x, y, 0.895 + edge * (0.012 + w + near)))
    m.grid(sea, (17, 150), (8, 90), "cfd0c8", "marble", look=(0, 0, 1))

    def hull(u, v):
        # u runs round the section from rail to rail under the keel, v from stern to bow
        t = lerp(-1, 1, v)
        beam = 0.185 * (1 - abs(t) ** (2.6 if t > 0 else 4.0)) ** 0.75 * (0.86 if t < 0 else 1) + 0.004
        sheer = 1.115 + 0.085 * max(0, t) ** 2.4 + 0.045 * max(0, -t) ** 2.4
        keel = 0.925 + 0.10 * max(0, t) ** 5
        a = math.pi * u
        y = -math.cos(a) * beam
        z = lerp(sheer, keel, math.sin(a) ** 0.75)
        k = 0
        if m.hi:          # lapped planks
            k = 0.006 * ((math.sin(a) * 5) % 1)
        return Vector((t * (0.50 + 0.03 * (z - 0.9) * (1 if t > 0 else -1) * 4), y * (1 + k * 4), z - k * 0.5))
    m.grid(hull, (13, 110), (13, 90), MARBLE_HI, "marble", look=(0, 0, -1))
    m.grid(lambda u, v: Vector((lerp(-0.47, 0.49, v), lerp(-1, 1, u) * 0.165 * (1 - abs(lerp(-1, 1, v)) ** 3) ** 0.75, 1.085 + 0.05 * max(0, lerp(-1, 1, v)) ** 2.4)), (4, 30), (9, 60), "c9c2b2", "marble", look=(0, 0, 1))
    for s in (1, -1):        # gunwale
        pts = []
        for i in range(9):
            t = lerp(-0.99, 0.99, i / 8)
            beam = 0.185 * (1 - abs(t) ** (2.6 if t > 0 else 4.0)) ** 0.75 * (0.86 if t < 0 else 1) + 0.004
            pts.append((t * 0.50, s * beam, 1.120 + 0.085 * max(0, t) ** 2.4 + 0.045 * max(0, -t) ** 2.4))
        m.sweep(pts, 0.011, MARBLE, "marble", sides=(4, 12), steps=(10, 60))
    for x in (-0.24, 0.20):
        m.box((x, 0, 1.108), (0.07, 0.30, 0.018), MARBLE, "marble", 0.004)
    m.sweep([(-0.49, 0, 1.17), (-0.525, 0, 1.06), (-0.52, 0, 0.94)], [0.014, 0.022, 0.020], MARBLE, "marble", flat=0.4, side=(1, 0, 0))    # rudder
    # mast, boom and the furled sail lashed along it
    m.rod((0.06, 0, 1.06), (0.06, 0, 1.99), 0.022, MARBLE, "marble", 0.013, (7, 20))
    m.ball((0.06, 0, 2.00), 0.020, MARBLE, "marble", seg=(7, 16), rings=(5, 10))
    m.rod((0.06, 0, 1.30), (-0.44, 0, 1.27), 0.015, MARBLE, "marble", 0.011, (6, 16))
    lash = lambda t, a: -0.20 * sum(gauss(t, c, 0.022) for c in (0.16, 0.36, 0.56, 0.76)) + (0.07 * math.sin(a * 5 + t * 22) + 0.035 * math.sin(a * 11 - t * 40) if m.hi else 0)
    m.sweep([(0.045, 0, 1.40), (-0.08, 0, 1.368), (-0.25, 0, 1.345), (-0.38, 0, 1.325), (-0.45, 0, 1.305)], [0.058, 0.070, 0.064, 0.050, 0.022], MARBLE_HI, "marble", sides=(8, 60), steps=(13, 120), wave=lash)
    if m.hi:
        for t, x in ((0, -0.035), (1, -0.135), (2, -0.235), (3, -0.335)):
            m.ring((x, 0, 1.358 - 0.014 * t), 0.060 - 0.005 * t, 0.007, LIME_DK, "marble", r=rot(0, math.pi / 2, 0))
    for a, b in (((0.06, 0, 1.93), (0.50, 0, 1.20)), ((0.06, 0, 1.93), (-0.47, 0, 1.17)), ((0.06, 0, 1.80), (0.02, 0.17, 1.12)), ((0.06, 0, 1.80), (0.02, -0.17, 1.12))):
        m.rod(a, b, 0.0055, "b9b3a4", "marble", sides=(3, 8))
    m.density = 1.0


def angel_pedestal(m):
    """Knowlt Hoheimer's EXACT monument: "this marble figure with wings, / And this granite pedestal /
    Bearing the words, 'Pro Patria.'"."""
    plinth(m, 0, 0.28, 0.62, GRANITE_DK, "granite", lip=0.07)
    m.prism((0, 0, 0.26), 0.43, 0.43, [(0.05, 0), (0.05, 0.05), (0.02, 0.09), (0, 0.11), (0, 1.00), (0.02, 1.04)], GRANITE, "granite", 0.016)
    cornice(m, 1.28, 0.15, 0.43, GRANITE_DK, "granite", out=0.07)
    tablet(m, (0, -0.44, 0.78), (0.58, 0.025, 0.44), MARBLE)
    if m.hi:
        for s in (1, -1):
            sprig(m, (s * 0.04, -0.431, 1.09), (s * 0.30, -0.431, 1.13), 6, 0.026, GRANITE, "granite", 0.02 * s)
    m.lathe((0, 0, 1.43), [(0.30, 0), (0.30, 0.035), (0.26, 0.05), (0.25, 0.07)], MARBLE, "marble", (14, 64))
    angel(m, 1.48, 0.98)


def fiddle_stone(m):
    """Fiddler Jones's warm sandstone with a fiddle carved in relief, and clover at its foot."""
    plinth(m, 0, 0.18, 0.54, SAND_DK, "sandstone", hy=0.28, lip=0.05)
    hw, seg = 0.42, m.n(12, 52)
    out = [(-hw, 0), (hw, 0)] + [(math.cos(math.pi * i / seg) * hw, 0.92 + math.sin(math.pi * i / seg) * 0.33) for i in range(seg + 1)]
    m.slab(out, 0.22, SAND, "sandstone", (0, 0, 0.17), 0.022)
    m.density = 2.0
    shape = [(0.000, 0.0), (0.070, 0.005), (0.105, 0.045), (0.100, 0.095), (0.064, 0.135), (0.062, 0.165), (0.088, 0.200), (0.086, 0.245), (0.050, 0.275), (0.014, 0.285)]
    from kit import catmull
    y0 = -0.110

    def body(u, v):
        t = u * 2 if u < 0.5 else 2 - u * 2
        x, z = catmull(shape, t)
        s = 1 if u < 0.5 else -1
        k = 1 - v
        belly = 0.022 * (1 - k ** 3) + 0.018 * (v > 0.001)
        return Vector((s * max(0, x) * k ** 0.6, y0 - belly, 0.60 + lerp(0.145, z, k ** 0.6)))
    wood = "9a6a3c"
    m.grid(body, (24, 140), (4, 30), wood, "sandstone", closed=True, look=(0, -1, 0))
    m.box((0, y0 - 0.020, 1.00), (0.030, 0.030, 0.25), "7c5330", "sandstone", 0.006)
    m.sweep([(0, y0 - 0.016, 1.12), (0, y0 - 0.022, 1.155), (0, y0 - 0.034, 1.170), (0, y0 - 0.040, 1.152)], [0.017, 0.016, 0.018, 0.010], "7c5330", "sandstone", sides=(6, 20))
    m.sweep([(-0.17, y0 - 0.020, 0.58), (0.0, y0 - 0.056, 0.82), (0.19, y0 - 0.018, 1.08)], [0.007, 0.006, 0.007], "b58a55", "sandstone", sides=(4, 10), steps=(4, 24))
    if m.hi:
        for s in (1, -1):
            m.sweep([(s * 0.030, y0 - 0.040, 0.69), (s * 0.042, y0 - 0.040, 0.72), (s * 0.034, y0 - 0.041, 0.755), (s * 0.044, y0 - 0.040, 0.785)], 0.0045, "3a2614", "sandstone")
            for k in range(2):
                m.rod((s * 0.014, y0 - 0.030, 1.13 + k * 0.022), (s * 0.040, y0 - 0.030, 1.135 + k * 0.022), 0.006, "5d3d22", "sandstone")
        for k in range(4):
            m.rod(((k - 1.5) * 0.006, y0 - 0.044, 0.64), ((k - 1.5) * 0.005, y0 - 0.037, 1.12), 0.0014, "e0c48a", "sandstone")
        m.box((0, y0 - 0.044, 0.72), (0.050, 0.012, 0.010), "5d3d22", "sandstone", 0.002)
        m.density = 1
        ring = [(math.cos(math.pi * i / 24) * 0.355, -0.113, 1.09 + math.sin(math.pi * i / 24) * 0.27) for i in range(25)]
        m.sweep([(0.355, -0.113, 0.30), *ring, (-0.355, -0.113, 0.30)], 0.010, SAND, "sandstone", steps=(8, 90))
    m.density = 1.0
    for x, y, a in ((-0.38, -0.34, 0.2), (0.34, -0.36, -0.3), (0.10, -0.40, 0.1), (-0.60, 0.05, 1.5), (0.60, 0.0, 1.4)):
        for q in (0, math.pi / 2):
            m.card((x, y, -0.01), Vector((math.cos(a + q), math.sin(a + q), 0)) * 0.15, (0, 0, 0.24), cell("aster" if q else "weed"), "ffffff", (x, y, -0.4), 1.0)


def poet_pedestal(m):
    """Fluted column with a draped urn (Petit the Poet, Minerva Jones and others)."""
    plinth(m, 0, 0.22, 0.53, LIME_DK, "limestone", lip=0.07)
    m.prism((0, 0, 0.20), 0.38, 0.38, [(0.03, 0), (0.03, 0.03), (0, 0.06), (0, 0.38), (0.012, 0.40)], LIME, "limestone", 0.014)
    cornice(m, 0.59, 0.07, 0.38, LIME, "limestone", out=0.03)
    tablet(m, (0, -0.39, 0.42), (0.52, 0.02, 0.28), MARBLE_HI)
    flute = (lambda a, t, h: 1 - 0.060 * max(0, math.cos(a * 16)) ** 0.7 * smooth(0.03, 0.07, t) * smooth(0.98, 0.94, t)) if m.hi else None
    m.lathe((0, 0, 0.66), [(0.30, 0), (0.30, 0.04), (0.265, 0.055), (0.285, 0.085), (0.265, 0.115), (0.235, 0.125)], MARBLE, "marble", (16, 80), cap=False)
    m.lathe((0, 0, 0.785), [(0.232, 0), (0.230, 0.03), (0.226, 0.25), (0.216, 0.50), (0.205, 0.66), (0.205, 0.68)], MARBLE, "marble", (16, 192), wave=flute, cap=False)
    m.lathe((0, 0, 1.465), [(0.215, 0), (0.225, 0.012), (0.21, 0.025), (0.255, 0.06), (0.265, 0.075)], MARBLE, "marble", (16, 80), cap=False)
    m.prism((0, 0, 1.54), 0.285, 0.285, [(0, 0), (0, 0.03), (0.015, 0.035), (0.015, 0.06)], MARBLE_HI, "marble", 0.01)
    m.density = 1.7
    urn(m, 1.60, 0.86)
    env = lambda z: 0.86 * (0.06 if z > 2.285 else lerp(0.235, 0.05, smooth(2.13, 2.29, z)) if z > 2.12 else 0.246)
    hem = lambda a: 1.98 - 0.26 * gauss(math.atan2(math.sin(a + 1.1), math.cos(a + 1.1)), 0, 0.75) - 0.15 * gauss(math.atan2(math.sin(a - 2.2), math.cos(a - 2.2)), 0, 0.5)
    drape(m, env, 2.30, hem, "d8d1c4", depth=0.018)
    m.density = 1.0


def celtic(m, z, arm, half, d, top, foot, ring_r, color, hi_c, y_scale=1.0, notch=0.06):
    """Outline and wheel of a Celtic cross centred at height z."""
    n = m.n(3, 12)
    out = []
    w = half
    quad = lambda cx, cz, a0: [(cx + math.cos(a0 - math.pi / 2 * i / n) * notch, cz + math.sin(a0 - math.pi / 2 * i / n) * notch) for i in range(n + 1)]
    flare = 1.16
    out += [(-w * 1.22, foot), (w * 1.22, foot)]
    out += quad(w + notch, z - w - notch, math.pi)[::1][:1] + quad(w + notch, z - w - notch, math.pi)[1:]
    out += [(arm, z - w * flare), (arm, z + w * flare)]
    out += quad(w + notch, z + w + notch, 3 * math.pi / 2)
    out += [(w * flare, top), (-w * flare, top)]
    out += quad(-w - notch, z + w + notch, 0)
    out += [(-arm, z + w * flare), (-arm, z - w * flare)]
    out += quad(-w - notch, z - w - notch, math.pi / 2)
    m.slab(out, d, color, "limestone", bevel=0.014 * y_scale)
    t = ring_r * 0.20
    m.lathe((0, 0, z), [(ring_r - t, -d * 0.32), (ring_r + t, -d * 0.32), (ring_r + t, d * 0.32), (ring_r - t, d * 0.32), (ring_r - t, -d * 0.32)], hi_c, "limestone", (24, 120), r=rot(math.pi / 2, 0, 0), cap=False)


def celtic_cross_stone(m):
    """Carved limestone ring-cross headstone with knotwork and a name tablet across the shaft."""
    plinth(m, 0, 0.20, 0.51, GRANITE_DK, "granite", hy=0.29, lip=0.05)
    plinth(m, 0.20, 0.14, 0.39, LIME_DK, "limestone", hy=0.22, lip=0.07)
    celtic(m, 1.38, 0.43, 0.118, 0.18, 1.82, 0.32, 0.275, LIME, MARBLE)
    y = -0.090
    if m.hi:
        braid(m, (0, y, 0.95), (0, y, 1.24), 0.062, 3, 2, LIME)
        braid(m, (0, y, 1.52), (0, y, 1.77), 0.066, 3, 2, LIME)
        braid(m, (0, y, 0.34), (0, y, 0.45), 0.085, 3, 1, LIME)
        for s in (1, -1):
            braid(m, (s * 0.13, y, 1.38), (s * 0.40, y, 1.38), 0.066, 3, 2, LIME)
        for a in range(4):
            pts = [(math.cos(a * math.pi / 2 + q) * 0.275, -0.058, 1.38 + math.sin(a * math.pi / 2 + q) * 0.275) for q in [0.50 + 0.57 * i / 10 for i in range(11)]]
            m.sweep(pts, 0.012, MARBLE, "limestone", steps=(4, 24))
    m.density = 1.5
    m.lathe((0, y, 1.38), [(0.098, 0.0), (0.098, 0.014), (0.082, 0.018), (0.066, 0.022), (0.056, 0.038), (0.030, 0.052), (0.001, 0.056)], MARBLE_HI, "limestone", (12, 56), r=rot(math.pi / 2, 0, 0), cap=False,
            wave=(lambda a, t, h: 1 + 0.05 * math.sin(a * 8 + t * 9) * gauss(t, 0.5, 0.2)) if m.hi else None)
    m.density = 1.0
    tablet(m, (0, -0.095, 0.68), (0.60, 0.07, 0.44), MARBLE)
    moss(m, [(-0.36, -0.22, 0.17, 0.10), (0.44, 0.10, 0.10, 0.13)])


def open_book_stone(m):
    """Marble lectern with an open stone book (writers, the Spooniad, the Epilogue)."""
    plinth(m, 0, 0.22, 0.55, GRANITE_DK, "granite", hy=0.36, lip=0.07)
    m.prism((0, 0, 0.20), 0.32, 0.22, [(0.05, 0), (0.05, 0.04), (0.015, 0.08), (0, 0.10), (0, 0.66), (0.03, 0.69)], LIME, "limestone", 0.016)
    lean = rot(0.24, 0, 0)
    m.box((0, 0, 0.945), (0.86, 0.58, 0.075), MARBLE, "marble", 0.018, lean)
    m.density = 1.6
    top = Vector((0, -0.01, 0.985))

    def leafs(s):
        def page(u, v):
            x = u * 0.385
            swell = 0.052 * math.sin(min(1, u * 1.25) * math.pi * 0.62) * (1 - 0.35 * u) + 0.010
            z = swell + (0.0016 * math.sin(x * 260) * (u > 0.93) if m.hi else 0)
            return lean @ Vector((s * x, (v - 0.5) * 0.47, z)) + top
        m.grid(page, (7, 90), (2, 60), MARBLE_HI, "marble", look=(0, 0, 1))
        for e in (-1, 1):       # the block of leaves, seen from its edges
            m.grid(lambda u, v, e=e: lean @ Vector((s * u * 0.385, e * 0.235 * (1 + (0.004 * math.sin(v * 60) if m.hi else 0)),
                                                    v * (0.052 * math.sin(min(1, u * 1.25) * math.pi * 0.62) * (1 - 0.35 * u) + 0.010))) + top, (7, 60), (2, 30), MARBLE, "marble", look=(0, e, 0))
        m.grid(lambda u, v: lean @ Vector((s * 0.385, (u - 0.5) * 0.47, v * 0.046)) + top, (2, 30), (2, 30), MARBLE, "marble", look=(s, 0, 0))
        if m.hi:                # lines of verse
            for k in range(11):
                v = 0.90 - k * 0.073
                w = m.rnd.uniform(0.55, 0.92)
                pts = [page(lerp(0.13, w, i / 6), v) + lean @ Vector((0, 0, -0.0005)) for i in range(7)]
                m.sweep([tuple(p) for p in pts], 0.0042, "7f7a70", "marble", steps=(4, 20), flat=0.5)
    leafs(1)
    leafs(-1)
    ribbon = [lean @ Vector((0.015, y, z)) + top for y, z in ((0.20, 0.020), (0.0, 0.020), (-0.20, 0.022), (-0.255, 0.0), (-0.262, -0.07))]
    m.sweep([tuple(p) for p in ribbon], [0.014] * 5, BRASS, "brass", sides=(4, 12), flat=0.25, side=(1, 0, 0), steps=(6, 30))
    m.density = 1.0
    if m.hi:
        for s in (1, -1):
            sprig(m, (s * 0.285, -0.221, 0.32), (s * 0.285, -0.221, 0.80), 6, 0.020, LIME, bend=0.006)
    moss(m, [(0.42, -0.26, 0.19, 0.10)])


TOMBS = [hill_arch, headstone_arch, headstone_gothic, obelisk, urn_weed, unmarked_stone, boat_monument, angel_pedestal,
         fiddle_stone, poet_pedestal, celtic_cross_stone, open_book_stone]
TOMBS_FAR = {"headstone_arch": 0.45, "headstone_gothic": 0.45, "obelisk": 0.7, "angel_pedestal": 0.16, "fiddle_stone": 0.28,
             "poet_pedestal": 0.22, "celtic_cross_stone": 0.38, "open_book_stone": 0.45}


# ---------------------------------------------------------------------------
# 2. TREES AND PLANTS
# ---------------------------------------------------------------------------

def _shell(n, rnd, low=-0.5):
    """Even points on a sphere, without the underside."""
    out = []
    for i in range(n):
        z = lerp(0.98, low, (i + 0.5) / n)
        a = i * 2.39996 + rnd.uniform(-0.2, 0.2)
        r = math.sqrt(max(0, 1 - z * z))
        out.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
    return out


def _leafy(m, lobe, size, count, cells, tints, heart, droop=0.25):
    """Covers an ellipsoidal lobe of the crown with outward-looking leaf cards."""
    c, s = Vector(lobe[0]), Vector(lobe[1])
    for i, d in enumerate(_shell(count, m.rnd)):
        k = m.rnd.uniform(0.72, 1.06)
        p = c + Vector((d.x * s.x, d.y * s.y, d.z * s.z)) * k
        out = (d + Vector((m.rnd.uniform(-0.5, 0.5), m.rnd.uniform(-0.5, 0.5), m.rnd.uniform(-0.2, 0.5)))).normalized()
        u = out.cross(Vector((0, 0, 1)))
        u = u.normalized() if u.length > 0.1 else Vector((1, 0, 0))
        v = u.cross(out).normalized()
        a = m.rnd.uniform(-0.6, 0.6)
        u, v = u * math.cos(a) + v * math.sin(a), v * math.cos(a) - u * math.sin(a)
        h = size * m.rnd.uniform(0.85, 1.25)
        shade = (0.62 + 0.38 * smooth(-0.6, 0.7, d.z)) * m.rnd.uniform(0.86, 1.1)       # the underside of the crown is darker
        t = tints[i % len(tints)]
        t = "".join(f"{int(clamp(int(t[j:j + 2], 16) / 255 * shade) * 255):02x}" for j in (0, 2, 4))
        m.card(p - v * h * 0.5, u * h * 0.5, v * h, cell(cells[i % len(cells)]), t, heart, 0.30)


def autumn_oak(m):
    """Spreading Illinois autumn oak (also placed beside Doc Hill's grave)."""
    root = lambda t, a: 1 + 0.62 * max(0, 1 - t * 3.4) ** 2 * (0.75 + 0.55 * math.cos(a * 5))
    m.limb([(0, 0, -0.12), (0.02, 0.0, 0.5), (0.06, 0.03, 1.3), (0.05, 0.02, 2.2)], [0.46, 0.34, 0.29, 0.27], sides=15, steps=8, flare=root)
    lobes = [((0.0, 0.0, 4.55), (1.45, 1.40, 1.00), ("d8824a", "c9683a", "e3a052")), ((1.55, 0.50, 3.70), (1.25, 1.15, 0.90), ("e0974c", "d27b3e", "e8b560")),
             ((-1.45, 0.72, 3.80), (1.30, 1.20, 0.92), ("b9502f", "c86238", "a8432b")), ((0.32, -1.45, 3.60), (1.20, 1.20, 0.86), ("e8b25a", "dc9446", "efc672")),
             ((-0.72, -1.15, 3.95), (1.10, 1.05, 0.84), ("c4603a", "b5532f", "d98848")), ((0.85, 1.30, 3.90), (1.12, 1.10, 0.82), ("d07a40", "c56a36", "e0994e"))]
    for k, (c, s, tints) in enumerate(lobes):
        c = Vector(c)
        a = Vector((0.05, 0.02, 1.75 + 0.10 * k))
        mid = a.lerp(c, 0.5) + Vector((0, 0, -0.10))
        m.limb([tuple(a), tuple(a.lerp(c, 0.22) + Vector((0, 0, 0.12))), tuple(mid), tuple(c)], [0.17, 0.13, 0.095, 0.045], sides=8, steps=6)
        for j in range(4):
            d = Vector((math.cos(j * 1.7 + k), math.sin(j * 1.7 + k), 0.35))
            m.limb([tuple(mid.lerp(c, 0.2 * j)), tuple(mid.lerp(c, 0.5) + d * 0.5), tuple(c + Vector((d.x * s[0], d.y * s[1], d.z * s[2])) * 0.85)], [0.05, 0.035, 0.012], sides=5, steps=3)
        _leafy(m, (c, s), 0.68, 78, ("oak_a", "oak_b"), tints, (0, 0, 3.2))


def pine_tree(m):
    """Tall whispering pine ("While Homer and Whitman roared in the pines")."""
    m.limb([(0, 0, -0.1), (0.02, 0, 1.6), (-0.02, 0.02, 3.6), (0, 0, 6.1)], [0.27, 0.19, 0.12, 0.02], sides=10, steps=8, tint=0.8, flare=lambda t, a: 1 + 0.5 * max(0, 1 - t * 6) ** 2)
    tiers = 15
    for i in range(tiers):
        t = i / (tiers - 1)
        z = lerp(1.45, 5.85, t ** 0.92)
        reach = lerp(1.95, 0.34, t ** 0.85) * m.rnd.uniform(0.9, 1.08)
        n = round(lerp(9, 5, t))
        for k in range(n):
            a = TAU * (k + 0.5 * (i % 2)) / n + m.rnd.uniform(-0.15, 0.15)
            d = Vector((math.cos(a), math.sin(a), 0))
            side = Vector((-d.y, d.x, 0))
            l = reach * m.rnd.uniform(0.85, 1.1)
            up = d * l + Vector((0, 0, lerp(-0.30, 0.10, t) * l))
            roll = m.rnd.uniform(-0.35, 0.35)
            w = (side * math.cos(roll) + Vector((0, 0, 1)) * math.sin(roll)) * l * 0.44
            g = m.rnd.uniform(0.75, 1.1)
            tint = "".join(f"{int(clamp(q * g) * 255):02x}" for q in (0.98, 0.90, 0.74))
            m.card(Vector((0, 0, z)) + d * 0.04, w, up, cell("pine"), tint, (0, 0, z - 1.2), 0.5, bend=-0.10)
            if k % 2 == 0:
                m.card(Vector((0, 0, z - 0.05)) + d * 0.1, Vector((0, 0, 1)) * l * 0.26 + side * 0.1 * l, up * 0.92, cell("pine"), tint, (0, 0, z - 1.2), 0.5)
    for q in range(3):
        a = q * math.pi / 3
        m.card((0, 0, 5.55), Vector((math.cos(a), math.sin(a), 0)) * 0.28, (0, 0, 0.95), cell("pine_tip"), "f0e8c4", (0, 0, 4), 0.5)


def weeping_willow(m):
    """Graceful weeping willow for Anne Rutledge and Lovers' Grove."""
    m.limb([(0, 0, -0.1), (0.04, -0.02, 0.8), (0.16, -0.08, 1.6), (0.18, -0.08, 2.3)], [0.38, 0.29, 0.24, 0.22], sides=12, steps=7, flare=lambda t, a: 1 + 0.55 * max(0, 1 - t * 4) ** 2 * (0.8 + 0.4 * math.cos(a * 4)))
    heart = Vector((0.15, -0.05, 2.9))
    for k in range(7):
        a = TAU * k / 7 + 0.3
        d = Vector((math.cos(a), math.sin(a), 0))
        r = 1.1 + 0.25 * (k % 2)
        m.limb([(0.18, -0.08, 2.05), tuple(heart + d * r * 0.35 + Vector((0, 0, 0.25))), tuple(heart + d * r * 0.8 + Vector((0, 0, 0.80))), tuple(heart + d * r * 1.25 + Vector((0, 0, 0.55)))],
               [0.14, 0.10, 0.06, 0.02], sides=7, steps=5)
    _leafy(m, (heart + Vector((0, 0, 0.55)), (1.62, 1.50, 0.80)), 0.72, 84, ("green",), ("b9cf8e", "a8bf7c", "c9d79a"), heart)
    for ring, (r, n, top, lo0) in enumerate(((1.72, 24, 3.40, 0.45), (1.35, 20, 3.75, 0.80), (0.85, 12, 3.9, 1.5))):
        for k in range(n):
            a = TAU * (k + 0.5 * ring) / n + m.rnd.uniform(-0.1, 0.1)
            d = Vector((math.cos(a), math.sin(a), 0))
            rr = r * m.rnd.uniform(0.9, 1.12)
            crown = 0.22 * math.sin(a * 3 + 0.8) + 0.14 * math.sin(a * 5 + 2)     # boughs of uneven reach
            rr *= 1 + 0.7 * crown
            z1 = top + crown + m.rnd.uniform(-0.15, 0.15)
            z0 = lo0 + 0.9 * m.rnd.random() ** 1.5 + 1.1 * crown
            w = Vector((-d.y, d.x, 0)) * 0.46 * m.rnd.uniform(0.85, 1.15) + d * m.rnd.uniform(-0.2, 0.2)
            base = Vector((heart.x, heart.y, 0)) + d * (rr + 0.16)
            g = m.rnd.uniform(0.78, 1.08)
            tint = "".join(f"{int(clamp(q * g) * 255):02x}" for q in (0.86, 0.93, 0.70))
            m.card(base + Vector((0, 0, z0)), w, Vector((0, 0, z1 - z0)) - d * 0.18, cell("willow"), tint, (heart.x, heart.y, 1.5), 0.25, bend=0.05)


def cypress(m):
    """Slender cemetery cypress."""
    m.limb([(0, 0, -0.1), (0, 0, 0.5), (0, 0, 1.2)], [0.16, 0.12, 0.09], sides=8, steps=3, tint=0.7)
    prof = lambda z: 0.60 * math.sin(clamp((z - 0.35) / 4.45) ** 0.62 * math.pi) ** 0.8 + 0.03
    for k in range(3):            # a dark heart, so that the sky never shows through
        a = k * math.pi / 3
        m.card((0, 0, 0.55), Vector((math.cos(a), math.sin(a), 0)) * 0.42, (0, 0, 3.7), cell("cypress"), "55543c", (0, 0, 1.5), 0.2)
    for i in range(13):
        z = 0.42 + i * 0.315
        n = 7 if i < 10 else 5
        for k in range(n):
            a = TAU * (k + 0.5 * (i % 2)) / n + m.rnd.uniform(-0.2, 0.2)
            d = Vector((math.cos(a), math.sin(a), 0))
            r = prof(z + 0.3) * m.rnd.uniform(0.80, 1.0)
            h = 1.0 * m.rnd.uniform(0.85, 1.15)
            w = Vector((-d.y, d.x, 0)) * 0.33 + d * m.rnd.uniform(-0.12, 0.12)
            g = m.rnd.uniform(0.72, 1.12)
            tint = "".join(f"{int(clamp(q * g) * 255):02x}" for q in (0.96, 0.88, 0.70))
            m.card(Vector((0, 0, z - 0.1)) + d * r * 0.86, w, Vector((0, 0, h)) + d * (prof(z + h) - prof(z + 0.1)) * 0.8, cell("cypress"), tint, (0, 0, z - 0.5), 0.25)
    for k in range(2):
        a = k * math.pi / 2
        m.card((0, 0, 4.05), Vector((math.cos(a), math.sin(a), 0)) * 0.16, (0, 0, 0.85), cell("cypress"), "ece2b8", (0, 0, 3), 0.5)


def wild_weeds(m):
    """Prairie weeds, goldenrod and asters (Anne Rutledge and the meadow edges)."""
    kinds = ("goldenrod", "aster", "weed", "goldenrod", "grass_a", "aster", "weed", "grass_b", "grass_c")
    for k, kind in enumerate(kinds):
        a = k * 2.4
        r = 0.05 + 0.030 * k
        h = {"goldenrod": 0.62, "aster": 0.46, "weed": 0.34}.get(kind, 0.52) * m.rnd.uniform(0.9, 1.15)
        for q in range(2):
            b = a + q * math.pi / 2
            m.card((math.cos(a) * r, math.sin(a) * r, -0.02), Vector((math.cos(b), math.sin(b), 0)) * h * 0.5, (math.cos(a) * 0.05, math.sin(a) * 0.05, h), cell(kind), "ffffff", (0, 0, -0.6), 0.9)


# ---------------------------------------------------------------------------
# 3. IRONWORK, FURNITURE AND LANDMARKS
# ---------------------------------------------------------------------------

def lantern_post(m):
    """Cast-iron cemetery lamp post of 1915 with a shepherd's crook."""
    flute = (lambda a, t, h: 1 - 0.10 * max(0, math.cos(a * 8)) ** 2) if m.hi else None
    m.lathe((0, 0, 0), [(0.17, 0), (0.17, 0.05), (0.135, 0.08), (0.12, 0.22), (0.10, 0.34), (0.075, 0.42), (0.095, 0.46), (0.095, 0.49), (0.06, 0.53)], IRON, "iron", (8, 48), wave=flute)
    m.lathe((0, 0, 0.53), [(0.050, 0), (0.042, 1.1), (0.036, 2.2)], IRON, "iron", (7, 48), wave=flute, cap=False)
    for z, r in ((1.20, 0.062), (2.30, 0.056), (2.72, 0.060)):
        m.lathe((0, 0, z), [(0.040, -0.035), (r, -0.015), (r, 0.015), (0.038, 0.035)], IRON, "iron", (7, 32), cap=False)
    m.sweep([(0, 0, 2.70), (0.0, 0, 2.95), (0.10, 0, 3.12), (0.28, 0, 3.17), (0.45, 0, 3.10), (0.52, 0, 2.96)], [0.034, 0.030, 0.026, 0.024, 0.022, 0.018], IRON, "iron", sides=(6, 20), steps=(10, 40))
    m.sweep([(0.03, 0, 2.62), (0.16, 0, 2.66), (0.25, 0, 2.82), (0.20, 0, 2.97), (0.10, 0, 2.94), (0.12, 0, 2.86)], [0.013] * 5 + [0.009], IRON, "iron", sides=(4, 12), steps=(9, 40))
    lantern(m, (0.52, 0, 2.97), 1.0)


def iron_fence(m):
    """3.0 m wrought-iron cemetery fence segment with a stone post."""
    m.tf.translation.x = -1.5
    plinth(m, 0, 0.16, 0.21, LIME_DK, "limestone", lip=0.04)
    m.box((0, 0, 0.66), (0.33, 0.33, 1.04), LIME, "limestone", 0.016)
    cornice(m, 1.17, 0.09, 0.165, LIME_DK, "limestone", out=0.045)
    m.prism((0, 0, 1.26), 0.17, 0.17, [(0, 0), (-0.165, 0.10)], LIME_DK, "limestone", 0.006)
    m.tf.translation.x = 0
    for z in (0.28, 1.00, 1.10):
        m.box((0.08, 0, z), (2.84, 0.020, 0.032), IRON, "iron", 0)
    for k in range(13):
        x = -1.20 + k * 0.208
        tall = 0.09 if k % 2 else 0.0
        m.box((x, 0, 0.65 + tall / 2), (0.020, 0.020, 1.10 + tall), IRON, "iron", 0)
        m.lathe((x, 0, 1.20 + tall), [(0.012, 0), (0.030, 0.035), (0.026, 0.055), (0.002, 0.145)], IRON, "iron", (4, 16), cap=False)
    if not m.hi:
        return
    for k in range(12):           # collars and rings: only the sculpt needs them round
        m.ring((-1.096 + k * 0.208, 0, 1.05), 0.040, 0.007, IRON, r=rot(math.pi / 2, 0, 0))


def stone_bench(m):
    """Carved limestone cemetery bench with scrolled legs."""
    for s in (1, -1):
        out = [(-0.21, 0), (0.21, 0), (0.21, 0.06), (0.15, 0.11), (0.125, 0.22), (0.15, 0.33), (0.21, 0.39), (0.21, 0.455), (-0.21, 0.455), (-0.21, 0.39), (-0.15, 0.33), (-0.125, 0.22), (-0.15, 0.11), (-0.21, 0.06)]
        m.slab(out, 0.17, LIME_DK, "limestone", (0, 0, 0), 0.014, rot(0, 0, math.pi / 2))
        m.parts["atlas"][0].verts.ensure_lookup_table()
        last = len(out) * (4 if not m.hi else 8)
        for v in m.parts["atlas"][0].verts[-last:]:
            v.co.x += s * 0.64
    m.prism((0, 0, 0.445), 0.86, 0.25, [(-0.02, 0), (0, 0.02), (0.02, 0.05), (0.02, 0.10), (0.008, 0.112)], LIME, "limestone", 0.03)
    moss(m, [(0.62, -0.14, 0.548, 0.10), (-0.70, 0.12, 0.545, 0.08)])


def chisel_bench(m):
    """Richard Bone's stonecutter bench: heavy trestle, a half-lettered slab, mallet and chisels."""
    wood, wood_dk = "7a5a40", "5a3f2c"
    for k in range(3):
        m.box((0, (k - 1) * 0.215, 0.735), (1.14, 0.205, 0.06), wood, "wood", 0.008)
    for sx in (1, -1):
        for sy in (1, -1):
            m.box((sx * 0.46, sy * 0.25, 0.35), (0.10, 0.10, 0.72), wood_dk, "wood", 0.01, rot(sy * 0.05, -sx * 0.05, 0))
        m.box((sx * 0.46, 0, 0.60), (0.08, 0.56, 0.10), wood_dk, "wood", 0.008)
    m.box((0, 0, 0.24), (0.94, 0.07, 0.09), wood_dk, "wood", 0.008)
    m.density = 1.6
    tilt = rot(-0.42, 0, 0.06)
    m.box((-0.14, 0.04, 0.90), (0.60, 0.085, 0.40), "e2ddd0", "marble", 0.012, tilt)
    m.box((-0.14, 0.17, 0.82), (0.42, 0.08, 0.12), wood_dk, "wood", 0.008)
    if m.hi:
        for k, (x, w) in enumerate(((-0.10, 0.36), (-0.03, 0.26), (0.04, 0.10))):
            q = tilt @ Vector((-0.06 if k < 2 else -0.14, -0.046, 0.10 - k * 0.085)) + Vector((-0.14, 0.04, 0.90))
            letters(m, ("SACRED", "TO THE ME", "MO")[k], 0.062, q, 0.003, "b5ae9f", "marble")
        for k in range(26):       # marble chips
            m.ball((m.rnd.uniform(-0.5, 0.5), m.rnd.uniform(-0.30, -0.06), 0.768), (0.012, 0.010, 0.006), "e6e1d5", "marble", seg=(5, 6), rings=(3, 4))
    m.sweep([(0.26, -0.20, 0.800), (0.34, -0.10, 0.800), (0.42, 0.02, 0.805)], [0.015, 0.013, 0.014], "8a6242", "wood", sides=(5, 14), steps=(3, 12))
    m.lathe((0.45, 0.06, 0.815), [(0.046, -0.065), (0.056, -0.04), (0.058, 0.04), (0.048, 0.065)], "9a7350", "wood", (9, 32), r=rot(0, math.pi / 2, 0.9))
    for k in range(3):
        m.sweep([(0.06 + k * 0.05, -0.26, 0.778), (0.10 + k * 0.05, -0.10, 0.778)], [0.008, 0.010], "6a7078", "iron", sides=(4, 10), straight=True)
    m.density = 1.0


def candle_offering(m):
    """Vigil candle and wildflowers left by the player at a tomb."""
    m.density = 3.0
    m.lathe((0, 0, 0), [(0.07, 0), (0.105, 0.012), (0.115, 0.026), (0.108, 0.028), (0.07, 0.016)], BRASS, "brass", (12, 48))
    drip = (lambda a, t, h: 1 + 0.10 * max(0, math.sin(a * 3 + 1) * math.sin(a * 5)) * smooth(0.2, 0.9, t)) if m.hi else None
    m.lathe((0, 0, 0.014), [(0.060, 0), (0.052, 0.02), (0.049, 0.12), (0.050, 0.205), (0.046, 0.222), (0.030, 0.212)], "f2ead7", "wax", (10, 60), wave=drip)
    m.rod((0, 0, 0.222), (0, 0, 0.246), 0.003, "241c18", "iron", sides=(3, 6))
    m.lathe((0, 0, 0.236), [(0.004, 0), (0.021, 0.022), (0.018, 0.045), (0.007, 0.078), (0.001, 0.098)], "ffcf66", "glow", (8, 8), cap=False)
    m.lathe((0, 0, 0.238), [(0.003, 0), (0.011, 0.016), (0.001, 0.050)], "fff6d6", "glow", (6, 6), cap=False)
    m.density = 1.0
    for k, kind in enumerate(("aster", "goldenrod", "bloom")):
        a = -0.5 + k * 0.5
        d = Vector((math.cos(a), math.sin(a), 0))
        m.card(d * 0.10 + Vector((0, 0, 0.018 + 0.012 * k)), Vector((-d.y, d.x, 0.12)) * 0.085, d * 0.24 + Vector((0, 0, 0.05)), cell(kind), "ffffff", (0.1, 0, -0.3), 0.8)


def stone_fountain(m):
    """Tiered limestone fountain."""
    m.lathe((0, 0, 0), [(2.55, 0), (2.55, 0.10), (2.48, 0.13), (2.42, 0.20), (2.30, 0.22)], LIME_DK, "limestone", (28, 128), cap=False)
    panel = (lambda a, t, h: 1 - 0.006 * (abs(math.sin(a * 12)) < 0.10) - 0.008 * (abs(math.sin(a * 12)) < 0.86) * (0.30 < t < 0.55)) if m.hi else None
    m.lathe((0, 0, 0.20), [(2.34, 0), (2.34, 0.05), (2.27, 0.08), (2.27, 0.36), (2.36, 0.40), (2.43, 0.44), (2.45, 0.50), (2.42, 0.555), (2.20, 0.575), (2.03, 0.555), (2.00, 0.50), (2.00, 0.20)],
            LIME, "limestone", (28, 360), wave=panel, cap=False)
    m.lathe((0, 0, 0.58), [(2.02, 0), (0.30, 0.0)], "2f4c5e", "water", (20, 96), cap=False)
    gad = lambda n, amp: (lambda a, t, h: 1 + amp * (abs(math.sin(a * n)) - 0.5)) if m.hi else None
    m.lathe((0, 0, 0.50), [(0.56, 0), (0.56, 0.12), (0.46, 0.18), (0.40, 0.24), (0.33, 0.42), (0.30, 0.66), (0.34, 0.80), (0.42, 0.88), (0.42, 0.93)], LIME, "limestone", (16, 160), curve=10, wave=gad(8, 0.05), cap=False)
    m.lathe((0, 0, 1.40), [(0.36, 0), (0.62, 0.06), (0.95, 0.15), (1.17, 0.235), (1.20, 0.27), (1.16, 0.29), (1.06, 0.265), (1.00, 0.22)], "cfc8b8", "limestone", (22, 200), wave=gad(14, 0.035), cap=False)
    m.lathe((0, 0, 1.655), [(1.07, 0), (0.18, 0.004)], "38586a", "water", (18, 64), cap=False)
    m.lathe((0, 0, 1.62), [(0.26, 0), (0.24, 0.10), (0.16, 0.22), (0.13, 0.48), (0.17, 0.66), (0.22, 0.72)], LIME, "limestone", (12, 96), curve=8, wave=gad(6, 0.05), cap=False)
    m.lathe((0, 0, 2.32), [(0.18, 0), (0.40, 0.06), (0.56, 0.145), (0.575, 0.17), (0.53, 0.18), (0.44, 0.14)], MARBLE, "limestone", (16, 120), wave=gad(9, 0.035), cap=False)
    m.lathe((0, 0, 2.445), [(0.46, 0), (0.05, 0.002)], "38586a", "water", (14, 48), cap=False)
    m.density = 1.5
    m.lathe((0, 0, 2.42), [(0.13, 0), (0.10, 0.05), (0.16, 0.14), (0.175, 0.24), (0.12, 0.34), (0.05, 0.42), (0.015, 0.47), (0.002, 0.48)], MARBLE, "limestone", (12, 72), curve=8, wave=gad(6, 0.07), cap=False)
    m.density = 1.0
    if m.hi:
        for k in range(12):
            a = TAU * k / 12 + TAU / 24
            m.ball((math.cos(a) * 2.275, math.sin(a) * 2.275, 0.43), (0.09, 0.09, 0.09), LIME, "limestone")


def hillside_chapel(m):
    """19th-century stone cemetery chapel: ashlar walls, slates, a rose window and lancets lit from within."""
    m.prism((0, 0, 0), 2.80, 3.70, [(0.10, 0), (0.10, 0.20), (0, 0.24), (0, 0.44), (-0.06, 0.46)], "6a6e74", "granite", 0.03)
    ashlar(m, (0, 0, 2.02), (5.1, 6.8, 3.20), LIME, 0.32, 0.62)
    cornice(m, 3.50, 0.16, 2.55, LIME_DK, "limestone", hy=3.40, out=0.08)
    # gables
    for s in (1, -1):
        m.slab([(-2.60, 0), (2.60, 0), (0.0, 1.78)], 0.30, LIME, "limestone", (0, s * 3.27, 3.62), 0.02)
        m.slab([(-2.98, -0.30), (-2.72, -0.30), (0, 1.60), (2.72, -0.30), (2.98, -0.30), (0, 1.90)], 0.34, LIME_DK, "limestone", (0, s * 3.44, 3.76), 0.02)
    for s in (1, -1):
        roof(m, (s * 3.06, -3.60, 3.50), (s * 3.06, 3.60, 3.50), (0, -3.60, 5.60), (0, 3.60, 5.60), 0.12, "46505c", rows=13)
    m.rod((0, -3.62, 5.60), (0, 3.62, 5.60), 0.07, "39414c", "lead", sides=(6, 12))
    # corner buttresses
    for sx in (1, -1):
        for sy in (-1, 1):
            m.prism((sx * 2.62, sy * 3.38, 0.42), 0.20, 0.20, [(0.08, 0), (0.08, 1.15), (0.0, 1.40), (0.0, 2.50), (-0.14, 2.85)], LIME_DK, "limestone", 0.02)
        for wy in (-0.85, 0.85):
            m.prism((sx * 2.62, wy, 0.42), 0.16, 0.16, [(0.08, 0), (0.08, 1.05), (0.0, 1.30), (0.0, 2.30), (-0.12, 2.60)], LIME_DK, "limestone", 0.02)
    m.box((0, -3.45, 5.95), (0.11, 0.11, 0.86), MARBLE, "marble", 0.012)
    m.box((0, -3.45, 6.10), (0.46, 0.11, 0.11), MARBLE, "marble", 0.012)
    # doorway: planked door, iron straps, moulded arch and steps
    seg = m.n(6, 24)
    ogive = lambda w, h0, h1, k=1.0: [(-w, 0), (w, 0)] + [(w * (1.5 * math.cos(t) - 0.5), h0 + (h1 - h0) * math.sin(t) / math.sin(math.acos(1 / 3))) for t in [math.acos(1 / 3) * i / seg for i in range(seg + 1)]] \
        + [(-w * (1.5 * math.cos(t) - 0.5), h0 + (h1 - h0) * math.sin(t) / math.sin(math.acos(1 / 3))) for t in [math.acos(1 / 3) * i / seg for i in range(seg - 1, -1, -1)]]
    m.slab(ogive(0.92, 1.45, 2.62), 0.30, LIME_DK, "limestone", (0, -3.42, 0.44), 0.05)
    m.density = 1.4
    m.slab(ogive(0.70, 1.40, 2.34), 0.12, "4a3324", "wood", (0, -3.53, 0.46), 0.02)
    if m.hi:
        for k in range(7):
            m.box((-0.60 + k * 0.20, -3.595, 1.25), (0.185, 0.03, 1.58), ("4a3324", "553b2a", "3f2b1e")[k % 3], "wood", 0.008)
        for z in (0.95, 1.75):
            m.box((0, -3.615, z), (1.30, 0.02, 0.07), IRON, "iron", 0.006)
        m.ring((0.12, -3.63, 1.35), 0.06, 0.012, BRASS, "brass", r=rot(math.pi / 2, 0, 0))
    for k in range(3):
        m.box((0, -3.86 - k * 0.24, 0.36 - k * 0.14), (2.0 + k * 0.3, 0.50, 0.14), "75797e", "granite", 0.015)
    # rose window
    m.density = 1.2
    m.lathe((0, -3.42, 4.20), [(0.62, 0), (0.62, 0.05), (0.52, 0.07), (0.50, 0.02)], LIME_DK, "limestone", (18, 72), r=rot(math.pi / 2, 0, 0), cap=False)
    m.lathe((0, -3.43, 4.20), [(0.51, 0.0), (0.002, 0.0)], "ffc864", "glow", (18, 18), r=rot(math.pi / 2, 0, 0), cap=False)
    for k in range(6):
        a = TAU * k / 6
        m.rod((math.cos(a) * 0.12, -3.455, 4.20 + math.sin(a) * 0.12), (math.cos(a) * 0.51, -3.455, 4.20 + math.sin(a) * 0.51), 0.022, LIME_DK, "limestone", sides=(4, 10))
    m.ring((0, -3.455, 4.20), 0.13, 0.022, LIME_DK, "limestone", seg=(10, 36), sides=(4, 10), r=rot(math.pi / 2, 0, 0))
    # lancets
    for s in (1, -1):
        for wy in (-1.75, 0.0, 1.75):
            m.tf = rot(0, 0, s * math.pi / 2)
            # in this frame -Y looks out of the wall
            x = wy * s
            m.slab(ogive(0.40, 1.22, 1.86), 0.14, LIME_DK, "limestone", (x, -2.57, 1.30), 0.03)
            pane = ogive(0.27, 1.12, 1.66)
            m.slab(pane, 0.02, "ffc25a", "glow", (x, -2.645, 1.38), 0.002)
            m.rod((x, -2.655, 1.38), (x, -2.655, 3.02), 0.018, "3a3d42", "lead", sides=(4, 8))
            for z in (1.80, 2.22):
                m.rod((x - 0.27, -2.655, z), (x + 0.27, -2.655, z), 0.012, "3a3d42", "lead", sides=(4, 8))
            m.tf = rot()
    m.density = 1.0


def sundial(m):
    """Garden sundial with a brass dial and gnomon."""
    for k, (r, z) in enumerate(((0.80, 0), (0.62, 0.13))):
        m.lathe((0, 0, z), [(r, 0), (r, 0.10), (r - 0.03, 0.13)], "6a6e74", "granite", (8, 8))
    flute = (lambda a, t, h: 1 - 0.07 * max(0, math.cos(a * 10)) ** 0.8 * smooth(0.12, 0.2, t) * smooth(0.9, 0.8, t)) if m.hi else None
    m.lathe((0, 0, 0.26), [(0.29, 0), (0.29, 0.05), (0.22, 0.10), (0.20, 0.16), (0.215, 0.35), (0.19, 0.75), (0.17, 0.90), (0.25, 0.98), (0.27, 1.0)], "d6d0c2", "marble", (14, 120), wave=flute, cap=False)
    m.lathe((0, 0, 1.24), [(0.28, 0), (0.42, 0.05), (0.46, 0.08), (0.46, 0.13), (0.44, 0.145)], "e2dccd", "marble", (18, 72))
    m.density = 2.4
    m.lathe((0, 0, 1.385), [(0.38, 0), (0.38, 0.018), (0.37, 0.022)], BRASS, "brass", (20, 72))
    if m.hi:
        for k in range(24):
            a = TAU * k / 24
            r0 = 0.27 if k % 2 == 0 else 0.31
            m.rod((math.cos(a) * r0, math.sin(a) * r0, 1.408), (math.cos(a) * 0.345, math.sin(a) * 0.345, 1.408), 0.004, "7a5a24", "brass")
        m.ring((0, 0, 1.408), 0.355, 0.004, "7a5a24", "brass")
        m.ring((0, 0, 1.408), 0.25, 0.004, "7a5a24", "brass")
    m.slab([(-0.24, 0), (0.20, 0), (0.20, 0.03), (0.16, 0.30), (0.12, 0.30), (0.04, 0.16)], 0.014, BRASS, "brass", (0, 0, 1.405), 0.003, rot(0, 0, -math.pi / 2))
    m.density = 1.0


def weeping_angel_statue(m):
    """Monumental marble weeping angel, face in her hands."""
    m.lathe((0, 0, 0), [(1.38, 0), (1.38, 0.14), (1.30, 0.17), (1.26, 0.18), (1.26, 0.30), (1.20, 0.34)], GRANITE_DK, "granite", (8, 8))
    m.prism((0, 0, 0.34), 0.70, 0.70, [(0.10, 0), (0.10, 0.10), (0.03, 0.18), (0, 0.22), (0, 0.98), (0.03, 1.04)], GRANITE, "granite", 0.02)
    cornice(m, 1.38, 0.20, 0.72, MARBLE, "marble", out=0.09)
    if m.hi:
        m.ring((0, -0.70, 0.94), 0.20, 0.022, GRANITE, "granite", r=rot(math.pi / 2, 0, 0))
        for s in (1, -1):
            sprig(m, (s * 0.05, -0.702, 0.68), (s * 0.48, -0.702, 1.16), 9, 0.04, GRANITE, "granite", 0.10 * s)
        letters(m, "REST", 0.13, (0, -0.702, 0.94), 0.006, GRANITE, "granite")
    m.density = 1.6
    m.lathe((0, 0, 1.58), [(0.46, 0), (0.46, 0.05), (0.42, 0.08)], MARBLE, "marble", (16, 72))
    d = m.density
    angel(m, 1.65, 1.62, weep=True, color="e6e0d3", hi="f0ebe0")
    m.density = 1.0


def mausoleum(m):
    """Doric granite and marble family mausoleum."""
    for k in range(3):
        m.box((0, -0.10 - 0.10 * (2 - k), 0.07 + k * 0.135), (5.3 - k * 0.28, 5.6 - k * 0.30, 0.14), "5d6268", "granite", 0.02)
    ashlar(m, (0, 0.30, 1.88), (4.2, 4.1, 2.98), "a5a298", 0.42, 0.80)
    flute = (lambda a, t, h: 1 - 0.055 * max(0, math.cos(a * 16)) ** 0.7) if m.hi else None
    for x in (-1.85, -0.72, 0.72, 1.85):
        m.lathe((x, -2.15, 0.41), [(0.275, 0), (0.275, 0.06), (0.245, 0.09), (0.235, 0.12)], MARBLE, "marble", (14, 56), cap=False)
        m.lathe((x, -2.15, 0.53), [(0.228, 0), (0.225, 0.8), (0.210, 1.7), (0.190, 2.60)], MARBLE, "marble", (14, 160), wave=flute, cap=False)
        m.lathe((x, -2.15, 3.13), [(0.20, 0), (0.205, 0.02), (0.195, 0.04), (0.26, 0.11)], MARBLE, "marble", (14, 56), cap=False)
        m.box((x, -2.15, 3.29), (0.56, 0.56, 0.11), MARBLE_HI, "marble", 0.014)
    m.prism((0, -0.12, 3.34), 2.28, 2.30, [(0, 0), (0, 0.16), (0.03, 0.17), (0.03, 0.34), (0.14, 0.38), (0.20, 0.42), (0.20, 0.48)], "d3cdc0", "marble", 0.02)
    if m.hi:       # triglyphs
        for k in range(13):
            for g in (-1, 0, 1):
                m.box((-2.16 + k * 0.36 + g * 0.045, -2.455, 3.60), (0.032, 0.03, 0.15), MARBLE, "marble", 0.006)
    for s in (1, -1):
        m.slab([(-2.42, 0), (2.42, 0), (0, 0.90)], 0.22, "d3cdc0", "marble", (0, -0.12 + s * 2.26, 3.80), 0.02)
        roof(m, (s * 2.66, -2.68, 3.80), (s * 2.66, 2.44, 3.80), (0, -2.68, 4.80), (0, 2.44, 4.80), 0.12, "7a7f86", "slate", rows=7, width=0.55)
    m.slab([(-2.66, 0), (-2.40, -0.02), (0, 0.88), (2.40, -0.02), (2.66, 0), (0, 1.0)], 0.12, MARBLE_HI, "marble", (0, -2.64, 3.82), 0.015)
    if m.hi:
        m.ring((0, -2.50, 4.14), 0.17, 0.03, MARBLE_HI, "marble", r=rot(math.pi / 2, 0, 0))
        for s in (1, -1):
            sprig(m, (s * 0.25, -2.495, 4.06), (s * 1.15, -2.495, 3.92), 10, 0.055, MARBLE_HI, "marble", 0.06 * s)
    # bronze doors in a marble frame
    m.box((0, -1.80, 1.66), (1.74, 0.20, 2.54), MARBLE, "marble", 0.02)
    m.box((0, -1.90, 3.00), (2.0, 0.24, 0.16), MARBLE_HI, "marble", 0.02)
    m.density = 1.4
    for s in (1, -1):
        m.box((s * 0.34, -1.90, 1.60), (0.655, 0.07, 2.30), "4d4230", "brass", 0.012)
        if m.hi:
            for k in range(3):
                m.box((s * 0.34, -1.942, 0.86 + k * 0.73), (0.50, 0.02, 0.60), "5a4c34", "brass", 0.008)
                m.box((s * 0.34, -1.955, 0.86 + k * 0.73), (0.36, 0.02, 0.46), "4d4230", "brass", 0.008)
            m.ring((s * 0.08, -1.97, 1.58), 0.05, 0.011, BRASS, "brass", r=rot(math.pi / 2, 0, 0))
    m.density = 1.0


def celtic_cross_landmark(m):
    """3.5 m monumental Celtic cross on a stepped knoll base."""
    plinth(m, 0, 0.26, 0.98, GRANITE_DK, "granite", lip=0.06)
    plinth(m, 0.26, 0.24, 0.80, GRANITE_DK, "granite", lip=0.06)
    m.prism((0, 0, 0.50), 0.58, 0.48, [(0.06, 0), (0.06, 0.06), (0, 0.10), (-0.05, 0.50), (-0.12, 0.56)], LIME_DK, "limestone", 0.02)
    celtic(m, 2.75, 0.74, 0.185, 0.28, 3.52, 1.02, 0.47, LIME, MARBLE, 1.6, notch=0.09)
    if m.hi:
        y = -0.14
        for a, b, w in (((0, y, 1.10), (0, y, 1.62), 0.11), ((0, y, 1.72), (0, y, 2.22), 0.105), ((0, y, 3.00), (0, y, 3.46), 0.10)):
            braid(m, a, b, w, 3, 3, LIME, thick=0.019)
        for s in (1, -1):
            braid(m, (s * 0.24, y, 2.75), (s * 0.70, y, 2.75), 0.105, 3, 3, LIME, thick=0.019)
        m.box((0, y, 1.67), (0.40, 0.03, 0.03), LIME, "limestone", 0.008)
        m.box((0, y, 2.28), (0.38, 0.03, 0.03), LIME, "limestone", 0.008)
    m.lathe((0, -0.14, 2.75), [(0.16, 0), (0.16, 0.02), (0.13, 0.028), (0.10, 0.034), (0.085, 0.06), (0.04, 0.082), (0.001, 0.088)], MARBLE, "limestone", (14, 64), r=rot(math.pi / 2, 0, 0), cap=False)
    moss(m, [(-0.70, -0.66, 0.24, 0.20), (0.50, -0.78, 0.22, 0.22)])


def gazebo(m):
    """Wrought-iron and cedar River Pavilion overlooking Spoon River."""
    m.lathe((0, 0, 0), [(2.98, 0), (2.98, 0.14), (2.92, 0.17), (2.86, 0.18), (2.86, 0.30), (2.80, 0.33)], "7f7c72", "limestone", (6, 6), cap=False)
    m.lathe((0, 0, 0.33), [(2.80, 0), (0.01, 0.005)], LIME, "limestone", (6, 6), cap=False)
    if m.hi:        # paving
        for i in range(-9, 10):
            for j in range(-9, 10):
                x, y = (i + 0.5 * (j % 2)) * 0.34, j * 0.30
                if math.hypot(x, y) < 2.25:
                    m.box((x, y, 0.335), (0.325, 0.285, 0.03), ("b0aa9a", "a49e90", "bab4a4")[(i * 3 + j) % 3], "limestone", 0.008)
    for k in range(6):
        a = k * TAU / 6 + math.pi / 6
        p = Vector((math.cos(a) * 2.45, math.sin(a) * 2.45, 0))
        flute = (lambda q, t, h: 1 - 0.10 * max(0, math.cos(q * 6)) ** 2) if m.hi else None
        m.lathe(p, [(0.13, 0.32), (0.13, 0.42), (0.085, 0.48), (0.065, 0.56), (0.058, 1.8), (0.055, 2.72), (0.09, 2.78), (0.10, 2.86), (0.13, 2.95), (0.13, 3.02)], IRON, "iron", (7, 40), wave=flute, cap=False)
        b = (k + 1) * TAU / 6 + math.pi / 6
        q = Vector((math.cos(b) * 2.45, math.sin(b) * 2.45, 0))
        for s, e in ((p, q), (q, p)):           # lacy brackets under the eaves
            d = (e - s).normalized()
            pts = [s + d * x + Vector((0, 0, z)) for x, z in ((0.05, 2.35), (0.22, 2.52), (0.36, 2.74), (0.62, 2.93))]
            m.sweep([tuple(v) for v in pts], [0.018, 0.016, 0.015, 0.014], IRON, "iron", sides=(4, 12), steps=(4, 20))
            m.ring(s + d * 0.20 + Vector((0, 0, 2.80)), 0.105, 0.013, IRON, seg=(9, 30), sides=(3, 10), r=rot(0, 0, math.atan2(d.y, d.x)) @ rot(math.pi / 2, 0, 0))
        m.rod(p + Vector((0, 0, 2.98)), q + Vector((0, 0, 2.98)), 0.045, IRON, sides=(4, 12))
        if k in (0, 1, 5) or False:
            pass
        if 0 <= k <= 2 or k == 5:           # railing, open towards the avenue
            if k == 4:
                continue
            for z in (0.48, 1.18):
                m.rod(p + Vector((0, 0, z)), q + Vector((0, 0, z)), 0.020, IRON, sides=(4, 10))
            for j in range(1, 12):
                v = p.lerp(q, j / 12)
                m.rod(v + Vector((0, 0, 0.48)), v + Vector((0, 0, 1.18)), 0.010, IRON, sides=(3, 8))
        # roof facet, with a cedar fascia
        r0 = 2.98
        e0, e1 = Vector((math.cos(a) * r0, math.sin(a) * r0, 2.98)), Vector((math.cos(b) * r0, math.sin(b) * r0, 2.98))
        t0, t1 = Vector((math.cos(a) * 0.34, math.sin(a) * 0.34, 4.32)), Vector((math.cos(b) * 0.34, math.sin(b) * 0.34, 4.32))
        roof(m, e0, e1, t0, t1, 0.07, "566069", "slate", rows=10, width=0.34)
        m.rod(e0 + Vector((0, 0, 0.02)), t0 + Vector((0, 0, 0.02)), 0.04, "3d4650", "lead", sides=(4, 10))
    m.lathe((0, 0, 4.26), [(0.40, 0), (0.36, 0.10), (0.20, 0.16), (0.10, 0.22), (0.16, 0.34), (0.10, 0.46), (0.03, 0.56), (0.015, 0.82), (0.002, 0.90)], BRASS, "brass", (10, 48), cap=False)
    m.rod((0, 0, 4.25), (0, 0, 3.05), 0.014, IRON, sides=(4, 10))
    lantern(m, (0, 0, 3.12), 1.25)


def stone_bridge(m):
    """Arched mossy limestone footbridge over a hillside brook."""
    n = m.n(12, 44)
    deck = lambda x: 0.24 + (1 - (x / 2.95) ** 2) * 0.60
    xs = [lerp(-2.95, 2.95, i / n) for i in range(n + 1)]
    under = [(lerp(1.55, -1.55, i / n), 0.05 + 0.50 * math.sqrt(max(0, 1 - (lerp(1.55, -1.55, i / n) / 1.56) ** 2))) for i in range(n + 1)]
    m.slab([(-2.95, 0), (-1.56, 0), *under[::-1], (1.56, 0), (2.95, 0), *[(x, deck(x)) for x in reversed(xs)]], 2.40, LIME, "limestone", (0, 0, 0), 0.02)
    for s in (1, -1):
        rail = [(x, deck(x) - 0.02) for x in xs] + [(x, deck(x) + 0.62) for x in reversed(xs)]
        m.slab(rail, 0.24, LIME_DK, "limestone", (0, s * 1.08, 0), 0.02)
        cap = [(x * 1.01, deck(x) + 0.61) for x in xs] + [(x * 1.01, deck(x) + 0.71) for x in reversed(xs)]
        m.slab(cap, 0.34, LIME, "limestone", (0, s * 1.08, 0), 0.02)
        if m.hi:
            for side in (1, -1):
                y = s * 1.08 + side * 0.13
                for c in range(2):
                    for k in range(15):
                        x = -2.72 + (k + 0.5 * c) * 0.38
                        if abs(x) < 2.8:
                            m.box((x, y, deck(x) + 0.15 + c * 0.29), (0.36, 0.05, 0.27), ("958f80", "a39c8c", "88836f")[(k + c) % 3], "limestone", 0.014, rot(0, 2 * x / 2.95 ** 2 * 0.60, 0))
            for k in range(13):           # voussoirs around the arch
                t = math.pi * (k + 0.5) / 13
                m.box((math.cos(t) * 1.68, s * 1.205, 0.05 + math.sin(t) * 0.60), (0.24, 0.05, 0.27), ("a8a292", "b5ae9d")[k % 2], "limestone", 0.014, rot(0, math.pi / 2 - t if False else -t + math.pi / 2, 0))
            for k in range(20):
                for j in range(5):
                    x = -2.8 + k * 0.295
                    m.box((x, -0.80 + j * 0.40, deck(x) - 0.005), (0.275, 0.38, 0.05), ("9d9788", "aba595", "8f8a7c", "a7a18f")[(k * 3 + j) % 4], "limestone", 0.014, rot(0, 2 * x / 2.95 ** 2 * 0.60, 0))
    for s in (1, -1):
        for e in (1, -1):
            m.tf.translation = (e * 2.86, s * 1.08, 0)
            m.prism((0, 0, 0), 0.20, 0.20, [(0.03, 0), (0.03, 0.10), (0, 0.13), (0, 0.98), (0.04, 1.02), (0.04, 1.08), (-0.18, 1.20)], LIME, "limestone", 0.014)
            m.tf.translation = (0, 0, 0)
    m.grid(lambda u, v: Vector((lerp(-1.1, 1.1, u) + 0.12 * math.sin(v * 9), lerp(-2.7, 2.7, v), 0.045)), (4, 30), (9, 60), "2f4650", "water", look=(0, 0, 1))
    for k in range(5):
        m.card((1.25 * (-1) ** k, -1.9 + k * 0.9, -0.02), (0.05, 0.28, 0), (0, 0, 0.5), cell("grass_a" if k % 2 else "grass_c"), "ffffff", (0, 0, -1), 1.0)
    moss(m, [(-2.2, -1.22, 0.55, 0.16), (1.9, 1.20, 0.60, 0.18), (0.5, -1.10, 1.52, 0.16)])


PROPS = [autumn_oak, pine_tree, weeping_willow, cypress, lantern_post, iron_fence, stone_bench, chisel_bench, wild_weeds, candle_offering,
         stone_fountain, hillside_chapel, sundial, weeping_angel_statue, mausoleum, celtic_cross_landmark, gazebo, stone_bridge]
PROPS_FAR = {"iron_fence": 0.45, "lantern_post": 0.4}


if __name__ == "__main__":
    args = [a for a in sys.argv[sys.argv.index("--") + 2:] if not a.startswith("--")]
    for file, models, far, ao in (("tombs", TOMBS, TOMBS_FAR, 0.45), ("props", PROPS, PROPS_FAR, 0.6)):
        if args and file not in args:
            continue
        reset()
        library({f.__name__: f for f in models}, file, 512 if DRAFT else 2048, ao, far)
        export(f"{file}.glb", animations=False)
        compact(os.path.join(out_dir(), f"{file}.glb"))
