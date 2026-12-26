"""Build the player fleet: lofted hulls, chamfered wings, engines and surface detail.

Run:  blender -b --python blender/build_fleet.py -- [ship ...]
Nose +Y, dorsal +Z. Static parts are merged per material to keep draw calls low.
"""
import math
import os
import sys
import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (  # noqa: E402
    TAU, add_box, add_cone, add_ring, add_sphere, export_glb, make_empty, make_mesh_obj, mat_glow, mat_hull, reset_scene,
)
from build_ships import _animate_ship  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "models", "ships")


class Ship:
    """Collects geometry per material, then writes one mesh for each."""

    def __init__(self, sid, primary, accent, cockpit, glow):
        reset_scene()
        self.sid = sid
        self.root = make_empty(f"Ship_{sid}")
        self.mats = {
            "hull": mat_hull(primary, "MAT_Primary", metallic=0.45, roughness=0.38),
            "trim": mat_hull(accent, "MAT_Accent", metallic=0.5, roughness=0.34),
            "dark": mat_hull("#273449", "MAT_DarkMetal", metallic=0.6, roughness=0.5),
            "cock": mat_glow(cockpit, "MAT_Cockpit", strength=0.55),
            "glow": mat_glow(glow, "MAT_Glow", strength=2.2),
        }
        self.bm = {k: bmesh.new() for k in self.mats}
        self.thrusters = []

    # --- shapes ---
    def loft(self, mat, sections, n=16, sq=2.6, x=0.0):
        """Hull skin through (y, half_width, top, bottom[, z]) sections."""
        bm = self.bm[mat]
        rings = []
        for sec in sections:
            y, w, top, bot = sec[:4]
            z = sec[4] if len(sec) > 4 else 0.0
            ring = []
            for i in range(n):
                a = i / n * TAU
                c, s = math.cos(a), math.sin(a)
                px = math.copysign(abs(c) ** (2 / sq), c) * w
                pz = math.copysign(abs(s) ** (2 / sq), s) * (top if s > 0 else bot)
                ring.append(bm.verts.new((x + px, y, z + pz)))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])

    def wing(self, mat, pts, z=0.0, thick=0.07, tip=0.35, dihedral=0.0, inset=0.055, mirror=True):
        """Chamfered plate from a plan outline; thins out and rises toward the tip."""
        bm = self.bm[mat]
        xs = [abs(p[0]) for p in pts]
        x0, x1 = min(xs), max(xs)
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        for s in ((1, -1) if mirror else (1,)):
            mid, top, bot = [], [], []
            for px, py in pts:
                f = (abs(px) - x0) / max(1e-4, x1 - x0)
                t = thick * (1 - f * (1 - tip))
                h = z + f * dihedral
                d = math.hypot(px - cx, py - cy) or 1
                ix, iy = px - (px - cx) / d * inset, py - (py - cy) / d * inset
                mid.append(bm.verts.new((s * px, py, h)))
                top.append(bm.verts.new((s * ix, iy, h + t)))
                bot.append(bm.verts.new((s * ix, iy, h - t)))
            n = len(pts)
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((mid[i], mid[j], top[j], top[i]))
                bm.faces.new((mid[j], mid[i], bot[i], bot[j]))
            bm.faces.new(top)
            bm.faces.new(bot)

    def fin(self, mat, x, y0, y1, h, z=0.1, lean=0.0, sweep=0.25, thick=0.035, mirror=True):
        bm = self.bm[mat]
        for s in ((1, -1) if mirror else (1,)):
            top = [(y0 - sweep, h), (y0 - sweep + (y1 - y0) * 0.4, h)]
            prof = [(y0, 0), (y1, 0), (top[1][0], top[1][1]), (top[0][0], top[0][1])]
            sides = []
            for off in (-thick, thick):
                sides.append([bm.verts.new((s * (x + lean * pz + off * (1 - 0.6 * pz / h)), py, z + pz)) for py, pz in prof])
            a, b = sides
            bm.faces.new(a)
            bm.faces.new(b)
            for i in range(4):
                j = (i + 1) % 4
                bm.faces.new((a[i], a[j], b[j], b[i]))

    def box(self, mat, c, size, bevel=0.02, rot=None, mirror=False):
        for s in ((1, -1) if mirror else (1,)):
            r = (rot[0], s * rot[1], s * rot[2]) if rot else None
            add_box(self.bm[mat], (s * c[0], c[1], c[2]), size, bevel=bevel, rot_euler=r)

    def canopy(self, y, z, w=0.13, l=0.34, h=0.11):
        self.loft("dark", [(y - l * 1.12, w * 0.5, 0.02, 0.02, z), (y - l * 0.3, w * 1.22, h * 0.55, 0.03, z), (y + l * 0.5, w * 0.95, h * 0.4, 0.03, z), (y + l * 1.12, w * 0.3, 0.02, 0.02, z)], n=12, sq=2.2)
        self.loft("cock", [(y - l, w * 0.2, 0.02, 0.01, z), (y - l * 0.45, w * 0.9, h, 0.01, z + 0.01), (y + l * 0.2, w, h * 0.92, 0.01, z + 0.01), (y + l, w * 0.18, 0.02, 0.01, z)], n=12, sq=2.0)

    def engine(self, x, y, r, z=0.0, length=0.5, flame=0.6, mirror=True):
        for s in ((1, -1) if mirror and x else (1,)):
            px = s * x
            self.loft("dark", [(y + length, r * 0.7, r * 0.7, r * 0.7, z), (y + length * 0.6, r * 1.08, r * 1.08, r * 1.08, z), (y + 0.06, r * 1.0, r * 1.0, r * 1.0, z), (y - 0.05, r * 0.82, r * 0.82, r * 0.82, z)], n=14, sq=2.0, x=px)
            add_ring(self.bm["trim"], (px, y + 0.03, z), radius=r * 1.0, thick=r * 0.13, segments=16, sides=5, axis="Y")
            add_cone(self.bm["glow"], (px, y - 0.045, z), (px, y - 0.075, z), r * 0.72, r * 0.6, segments=14)
            bm = bmesh.new()
            add_cone(bm, (0, 0, 0), (0, -flame, 0), r * 0.55, 0.012, segments=10)
            self.thrusters.append(make_mesh_obj("Thruster", bm, self.mats["glow"], parent=self.root, location=(px, y - 0.06, z)))

    def gun(self, x, y, z=0.0, l=0.5, r=0.035, mirror=True):
        for s in ((1, -1) if mirror and x else (1,)):
            self.box("dark", (s * x, y, z), (r * 3.4, l * 0.45, r * 3), bevel=r * 0.7)
            add_cone(self.bm["dark"], (s * x, y, z), (s * x, y + l, z), r, r * 0.75, segments=8)
            add_cone(self.bm["glow"], (s * x, y + l, z), (s * x, y + l + 0.03, z), r * 0.62, r * 0.4, segments=8)

    def strip(self, x, y, z, l, w=0.022, rot=0.0, mirror=True):
        self.box("glow", (x, y, z), (w, l, 0.018), bevel=0.0, rot=(0, 0, rot), mirror=mirror and x != 0)

    def finish(self):
        parts = []
        for k, bm in self.bm.items():
            if not bm.verts:
                bm.free()
                continue
            obj = make_mesh_obj(f"{self.sid}_{k}", bm, self.mats[k], parent=self.root)
            parts.append(obj)
        for obj in parts:
            for poly in obj.data.polygons:
                poly.use_smooth = True
            obj.data.set_sharp_from_angle(angle=math.radians(34))
        _animate_ship(self.root, self.thrusters)
        export_glb(os.path.join(OUT, f"{self.sid}.glb"))


def phoenix():  # light starter dart
    s = Ship("phoenix", "#d5dee9", "#3b82c4", "#38bdf8", "#38bdf8")
    s.loft("hull", [(-0.85, 0.16, 0.13, 0.11), (-0.45, 0.27, 0.2, 0.15), (0.1, 0.25, 0.19, 0.14), (0.7, 0.14, 0.11, 0.09), (1.3, 0.025, 0.02, 0.02, -0.03)])
    s.wing("hull", [(0.2, 0.35), (0.62, -0.1), (1.12, -0.62), (1.06, -0.8), (0.2, -0.62)], thick=0.055, dihedral=-0.05)
    s.wing("trim", [(0.62, -0.13), (1.13, -0.6), (1.2, -0.95), (1.0, -0.8), (0.66, -0.5)], z=0.02, thick=0.06)
    s.fin("trim", 0.17, -0.85, -0.3, 0.36, lean=0.5)
    s.canopy(0.28, 0.14)
    s.box("dark", (0.25, 0.05, 0.02), (0.11, 0.5, 0.15), rot=(0, 0, 0.12), mirror=True)
    s.gun(0.56, 0.02, -0.03, 0.42)
    s.strip(0.72, -0.42, 0.075, 0.42, rot=0.75)
    s.engine(0, -0.9, 0.15, length=0.4)
    s.engine(0.24, -0.72, 0.075, length=0.3, flame=0.35)
    s.finish()


def liberator():  # twin-boom fighter
    s = Ship("liberator", "#7fb2ee", "#1f4fa3", "#bae6fd", "#38bdf8")
    s.loft("hull", [(-0.6, 0.18, 0.14, 0.1), (-0.1, 0.25, 0.21, 0.14), (0.45, 0.2, 0.16, 0.12), (1.05, 0.06, 0.04, 0.04)])
    for sx in (-1, 1):
        s.loft("hull", [(-0.95, 0.12, 0.13, 0.12), (-0.4, 0.17, 0.17, 0.15), (0.4, 0.14, 0.14, 0.12), (1.1, 0.07, 0.06, 0.06), (1.42, 0.015, 0.015, 0.015)], n=14, x=sx * 0.55)
        s.loft("trim", [(0.55, 0.142, 0.142, 0.122), (0.72, 0.13, 0.13, 0.112)], n=14, x=sx * 0.55)
    s.wing("trim", [(0.1, 0.3), (0.55, 0.12), (0.55, -0.6), (0.1, -0.42)], thick=0.07)
    s.wing("hull", [(0.6, 0.28), (1.3, -0.22), (1.38, -0.62), (0.6, -0.62)], thick=0.055, dihedral=0.1)
    s.wing("trim", [(1.2, 0.02), (1.36, 0.0), (1.42, -0.8), (1.22, -0.72)], z=0.1, thick=0.05)
    s.fin("trim", 0.55, -0.95, -0.42, 0.34, z=0.12, lean=-0.25)
    s.wing("dark", [(0.0, -0.78), (0.55, -0.7), (0.55, -0.9), (0.0, -0.94)], z=0.05, thick=0.035)
    s.canopy(0.3, 0.16, 0.13, 0.36)
    s.gun(0.95, 0.0, 0.03, 0.55)
    s.strip(0.95, -0.4, 0.1, 0.36, rot=1.25)
    s.engine(0.55, -1.02, 0.125, length=0.35)
    s.finish()


def piranha():  # forward-swept hunter
    s = Ship("piranha", "#4fc79a", "#0b6b52", "#d9f99d", "#34f5b0")
    s.loft("hull", [(-0.95, 0.17, 0.13, 0.12), (-0.5, 0.33, 0.23, 0.16), (0.1, 0.3, 0.22, 0.16), (0.62, 0.2, 0.15, 0.12), (1.0, 0.16, 0.08, 0.1)])
    for sx in (-1, 1):  # split jaw nose
        s.loft("trim", [(0.55, 0.09, 0.1, 0.1), (1.05, 0.075, 0.07, 0.08), (1.55, 0.012, 0.012, 0.012)], n=10, x=sx * 0.15)
    s.wing("hull", [(0.24, -0.1), (1.18, 0.62), (1.34, 0.98), (1.24, 0.42), (0.62, -0.62), (0.24, -0.72)], thick=0.065, dihedral=0.06)
    s.wing("trim", [(1.0, 0.4), (1.34, 1.02), (1.3, 0.3), (1.02, 0.02)], z=0.06, thick=0.055)
    s.wing("trim", [(0.2, -0.62), (0.72, -1.02), (0.66, -1.2), (0.16, -0.92)], thick=0.045, dihedral=0.12)
    for i in range(3):
        s.fin("dark", 0.0, -0.75 + i * 0.36, -0.5 + i * 0.36, 0.2 - i * 0.035, z=0.18, sweep=0.14, mirror=False)
    s.canopy(0.52, 0.13, 0.11, 0.26)
    s.gun(0.8, 0.3, -0.05, 0.5)
    s.strip(0.62, -0.02, 0.095, 0.5, rot=-0.9)
    s.engine(0.17, -1.0, 0.13, length=0.35)
    s.finish()


def vengeance():  # fast duelist, long nose and four blades
    s = Ship("vengeance", "#d65353", "#5b1220", "#fecaca", "#fb7a3c")
    s.loft("hull", [(-0.95, 0.15, 0.13, 0.12), (-0.5, 0.25, 0.2, 0.15), (0.2, 0.2, 0.16, 0.12), (1.0, 0.1, 0.07, 0.06), (1.75, 0.012, 0.012, 0.012, -0.02)], sq=2.2)
    s.wing("trim", [(0.18, 0.2), (0.5, 0.05), (1.3, -0.95), (1.2, -1.12), (0.5, -0.62), (0.18, -0.6)], thick=0.06, dihedral=0.2)
    s.wing("hull", [(0.18, -0.05), (0.95, -0.62), (1.02, -0.88), (0.18, -0.55)], z=-0.05, thick=0.05, dihedral=-0.18)
    s.wing("hull", [(0.12, 0.92), (0.42, 0.62), (0.42, 0.52), (0.14, 0.6)], z=0.0, thick=0.03)
    s.fin("hull", 0.13, -1.0, -0.4, 0.42, lean=0.35, sweep=0.35)
    s.canopy(0.4, 0.12, 0.1, 0.4)
    s.loft("dark", [(-0.62, 0.09, 0.09, 0.08), (0.1, 0.1, 0.1, 0.09), (0.16, 0.07, 0.07, 0.07)], n=10, x=0.27)
    s.loft("dark", [(-0.62, 0.09, 0.09, 0.08), (0.1, 0.1, 0.1, 0.09), (0.16, 0.07, 0.07, 0.07)], n=10, x=-0.27)
    s.gun(0.62, -0.1, 0.06, 0.62)
    s.strip(0.82, -0.52, 0.17, 0.5, rot=0.68)
    s.engine(0.13, -1.0, 0.115, length=0.35, flame=0.8)
    s.finish()


def bigboy():  # armoured gun hauler
    s = Ship("bigboy", "#e0a93f", "#6b4a1a", "#fef3c7", "#ffb020")
    s.loft("hull", [(-1.05, 0.34, 0.24, 0.2), (-0.7, 0.5, 0.33, 0.26), (0.3, 0.48, 0.31, 0.25), (0.85, 0.36, 0.22, 0.2), (1.2, 0.24, 0.12, 0.13)], sq=4.2, n=20)
    for sx in (-1, 1):
        s.loft("trim", [(-0.95, 0.17, 0.2, 0.2), (-0.7, 0.23, 0.26, 0.24), (0.5, 0.22, 0.25, 0.23), (0.95, 0.12, 0.12, 0.13)], n=16, sq=3.6, x=sx * 0.82)
        for y in (-0.45, 0.0, 0.42):
            s.box("hull", (sx * 0.86, y, 0.2), (0.3, 0.32, 0.12), bevel=0.035)
    s.box("dark", (0.6, -0.1, 0), (0.24, 0.9, 0.24), mirror=True)
    s.wing("hull", [(0.98, 0.42), (1.36, 0.15), (1.36, -0.5), (0.98, -0.78)], thick=0.08)
    s.box("dark", (0, -0.45, 0.33), (0.5, 0.62, 0.1), bevel=0.03)
    for y in (-0.62, -0.45, -0.28):
        s.box("glow", (0, y, 0.385), (0.34, 0.035, 0.02), bevel=0)
    s.canopy(0.66, 0.24, 0.17, 0.28, 0.12)
    s.gun(0.82, 0.92, 0, 0.42, r=0.055)
    s.gun(0.2, 1.1, -0.05, 0.36, r=0.04)
    s.strip(1.2, -0.17, 0.08, 0.5)
    s.engine(0.24, -1.1, 0.17, length=0.35)
    s.engine(0.82, -1.0, 0.14, length=0.35, flame=0.5)
    s.finish()


def hecate():  # crescent wing around a drive core
    s = Ship("hecate", "#a586e8", "#3d2478", "#f5d0fe", "#d05cff")
    s.loft("hull", [(-0.8, 0.18, 0.13, 0.12), (-0.35, 0.36, 0.23, 0.17), (0.2, 0.31, 0.2, 0.15), (0.72, 0.13, 0.09, 0.08), (1.08, 0.02, 0.02, 0.02)])
    s.wing("hull", [(0.22, 0.12), (0.75, 0.16), (1.18, 0.5), (1.42, 1.1), (1.5, 0.42), (1.3, -0.22), (0.85, -0.62), (0.22, -0.66)], thick=0.075, dihedral=0.05)
    s.wing("trim", [(1.1, 0.3), (1.43, 1.16), (1.56, 0.36), (1.32, -0.28)], z=0.05, thick=0.065)
    s.wing("trim", [(0.3, -0.5), (0.8, -0.58), (0.98, -1.12), (0.62, -0.88), (0.3, -0.74)], z=0.0, thick=0.05, dihedral=0.08)
    add_ring(s.bm["dark"], (0, -0.28, 0.2), radius=0.25, thick=0.05, segments=28, sides=6)
    add_sphere(s.bm["glow"], (0, -0.28, 0.2), (0.15, 0.15, 0.1), subdivisions=2)
    s.canopy(0.38, 0.14, 0.12, 0.26)
    s.gun(1.05, 0.42, 0.0, 0.5)
    s.strip(0.78, -0.08, 0.105, 0.6, rot=-1.15)
    s.engine(0.17, -0.85, 0.12, length=0.3)
    s.engine(0.62, -0.68, 0.085, length=0.3, flame=0.4)
    s.finish()


def spearhead():  # sensor needle
    s = Ship("spearhead", "#54b8a8", "#123c44", "#99f6e4", "#2dffe0")
    s.loft("hull", [(-1.0, 0.13, 0.11, 0.1), (-0.5, 0.22, 0.16, 0.12), (0.3, 0.16, 0.12, 0.1), (1.2, 0.07, 0.05, 0.05), (2.0, 0.01, 0.01, 0.01)], sq=2.0)
    s.wing("trim", [(0.14, -0.12), (0.92, -0.95), (0.9, -1.15), (0.5, -0.92), (0.14, -0.82)], thick=0.045, dihedral=-0.08)
    s.wing("hull", [(0.1, 0.95), (0.48, 0.55), (0.5, 0.4), (0.12, 0.5)], thick=0.03, dihedral=0.05)
    s.fin("trim", 0.08, -1.0, -0.45, 0.38, lean=0.7, sweep=0.3)
    s.loft("dark", [(-0.75, 0.05, 0.05, 0.05, 0.24), (-0.55, 0.16, 0.06, 0.05, 0.24), (-0.25, 0.16, 0.06, 0.05, 0.24), (-0.05, 0.05, 0.03, 0.03, 0.24)], n=16, sq=2.0)
    s.box("dark", (0, -0.4, 0.17), (0.06, 0.2, 0.12))
    add_ring(s.bm["glow"], (0, -0.4, 0.29), radius=0.1, thick=0.014, segments=20, sides=4)
    s.canopy(0.35, 0.09, 0.085, 0.34, 0.09)
    s.gun(0.5, -0.45, -0.03, 0.42, r=0.028)
    for y in (0.85, 1.05, 1.25):
        add_ring(s.bm["dark"], (0, y, 0), radius=0.115 - (y - 0.85) * 0.07, thick=0.018, segments=16, sides=5, axis="Y")
    s.strip(0.52, -0.62, 0.04, 0.45, rot=0.75)
    s.engine(0, -1.05, 0.13, length=0.3, flame=0.9)
    s.finish()


def goliath():  # heavy arrowhead cruiser
    s = Ship("goliath", "#c3ccd8", "#b3382f", "#fde68a", "#ff8a3c")
    s.loft("hull", [(-1.15, 0.3, 0.22, 0.2), (-0.75, 0.5, 0.34, 0.26), (0.1, 0.46, 0.33, 0.24), (0.85, 0.28, 0.21, 0.17), (1.45, 0.1, 0.07, 0.08), (1.7, 0.03, 0.02, 0.03)], n=20, sq=3.0)
    s.wing("hull", [(0.38, 0.55), (0.95, 0.12), (1.72, -0.5), (1.82, -1.02), (1.2, -0.86), (0.38, -0.95)], thick=0.12, tip=0.45, dihedral=0.0, inset=0.09)
    s.wing("trim", [(0.62, 0.42), (0.98, 0.16), (1.7, -0.42), (1.76, -0.66), (1.0, -0.08), (0.62, 0.14)], z=0.05, thick=0.1, tip=0.5)
    s.wing("trim", [(1.62, -0.3), (1.86, -0.42), (1.98, -1.35), (1.72, -1.12)], z=0.02, thick=0.09)
    for sx in (-1, 1):
        s.loft("dark", [(-1.0, 0.14, 0.15, 0.13), (-0.2, 0.18, 0.19, 0.15), (0.3, 0.15, 0.15, 0.12), (0.42, 0.1, 0.1, 0.09)], n=14, sq=3.0, x=sx * 0.72)
    s.box("trim", (0, 0.95, 0.17), (0.2, 0.55, 0.1), bevel=0.03)
    s.box("dark", (0, -0.55, 0.33), (0.44, 0.7, 0.13), bevel=0.04)
    s.box("hull", (0, -0.62, 0.43), (0.26, 0.42, 0.12), bevel=0.04)
    s.fin("trim", 0.32, -1.2, -0.6, 0.42, z=0.24, lean=0.35, sweep=0.3, thick=0.05)
    s.canopy(0.34, 0.27, 0.16, 0.36, 0.13)
    s.gun(0.72, 0.4, 0.02, 0.62, r=0.05)
    s.gun(1.32, -0.22, 0.0, 0.62, r=0.045)
    s.strip(1.15, -0.5, 0.125, 0.75, w=0.03, rot=0.95)
    s.strip(0.24, 0.55, 0.2, 0.4)
    s.engine(0.2, -1.22, 0.17, length=0.4, flame=0.8)
    s.engine(0.72, -1.08, 0.14, length=0.35, flame=0.6)
    s.finish()


def aegis():  # support cruiser with shield arcs
    s = Ship("aegis", "#dbe5ee", "#1597c9", "#7dd3fc", "#4affa0")
    s.loft("hull", [(-1.05, 0.26, 0.2, 0.18), (-0.6, 0.44, 0.29, 0.22), (0.3, 0.42, 0.28, 0.21), (0.95, 0.27, 0.18, 0.15), (1.45, 0.08, 0.05, 0.06)], n=20, sq=2.4)
    s.wing("dark", [(0.35, 0.28), (0.98, 0.2), (0.98, -0.42), (0.35, -0.52)], thick=0.08)
    s.wing("trim", [(0.86, 0.95), (1.16, 0.72), (1.42, 0.1), (1.4, -0.55), (1.1, -1.1), (0.88, -1.2), (1.08, -0.5), (1.1, 0.1)], z=0.04, thick=0.12, tip=0.7, inset=0.05)
    s.wing("hull", [(0.92, 0.5), (1.12, 0.36), (1.2, -0.1), (1.12, -0.6), (0.92, -0.72)], z=0.07, thick=0.11, tip=0.8)
    add_ring(s.bm["dark"], (0, -0.35, 0.28), radius=0.31, thick=0.055, segments=32, sides=6)
    add_ring(s.bm["glow"], (0, -0.35, 0.32), radius=0.23, thick=0.022, segments=28, sides=5)
    s.box("glow", (0, -0.35, 0.31), (0.07, 0.25, 0.04), bevel=0.0)
    s.box("glow", (0, -0.35, 0.31), (0.25, 0.07, 0.04), bevel=0.0)
    s.canopy(0.52, 0.22, 0.16, 0.32, 0.12)
    s.gun(0.55, 0.35, -0.04, 0.5, r=0.04)
    s.strip(1.27, 0.38, 0.13, 0.5, w=0.028, rot=0.36)
    s.strip(1.26, -0.72, 0.13, 0.4, w=0.028, rot=-0.42)
    s.engine(0.19, -1.12, 0.15, length=0.35)
    s.engine(0.55, -0.72, 0.1, length=0.35, flame=0.4)
    s.finish()


def citadel():  # fortress: stepped armour and turrets
    s = Ship("citadel", "#8fa3b8", "#c98a1e", "#fef08a", "#ffc53d")
    s.loft("hull", [(-1.5, 0.42, 0.24, 0.24), (-1.15, 0.68, 0.34, 0.3), (0.45, 0.66, 0.33, 0.29), (1.1, 0.46, 0.24, 0.22), (1.6, 0.26, 0.1, 0.14)], n=24, sq=4.6)
    s.loft("trim", [(-1.0, 0.36, 0.12, 0.1, 0.36), (-0.85, 0.44, 0.17, 0.1, 0.36), (0.2, 0.42, 0.16, 0.1, 0.36), (0.42, 0.28, 0.06, 0.08, 0.36)], n=20, sq=4.6)
    s.wing("hull", [(0.62, 0.85), (1.18, 0.55), (1.32, -0.35), (1.3, -1.1), (0.62, -1.35)], thick=0.18, tip=0.7, inset=0.1)
    s.wing("trim", [(1.14, 0.62), (1.42, 0.42), (1.56, -0.4), (1.5, -1.25), (1.24, -1.05), (1.26, -0.3)], z=0.02, thick=0.16, tip=0.8, inset=0.06)
    for sx in (-1, 1):
        for y in (0.32, -0.55):
            add_cone(s.bm["dark"], (sx * 0.93, y, 0.12), (sx * 0.93, y, 0.27), 0.22, 0.18, segments=12)
            s.box("hull", (sx * 0.93, y, 0.31), (0.24, 0.27, 0.13), bevel=0.04)
            for o in (-0.055, 0.055):
                add_cone(s.bm["dark"], (sx * 0.93 + o, y + 0.1, 0.32), (sx * 0.93 + o, y + 0.52, 0.32), 0.03, 0.024, segments=8)
    s.box("dark", (0, -0.55, 0.54), (0.42, 0.55, 0.1), bevel=0.03)
    s.box("hull", (0, -0.62, 0.62), (0.2, 0.3, 0.12), bevel=0.03)
    for y in (-0.75, -0.6, -0.45):
        s.box("glow", (0.17, y, 0.592), (0.05, 0.06, 0.02), bevel=0, mirror=True)
    s.canopy(0.72, 0.3, 0.2, 0.3, 0.12)
    s.gun(0.24, 1.42, -0.03, 0.42, r=0.055)
    s.strip(0.55, 0.0, 0.325, 0.9, w=0.03)
    s.strip(1.43, -0.42, 0.16, 0.9, w=0.03)
    s.engine(0.25, -1.56, 0.19, length=0.35, flame=0.8)
    s.engine(0.95, -1.28, 0.15, length=0.35, flame=0.55)
    s.finish()


FLEET = [phoenix, liberator, piranha, vengeance, bigboy, hecate, spearhead, goliath, aegis, citadel]

if __name__ == "__main__":
    wanted = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for build in FLEET:
        if not wanted or build.__name__ in wanted:
            build()
