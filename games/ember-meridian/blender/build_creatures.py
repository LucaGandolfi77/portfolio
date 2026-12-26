"""Build the aliens and pirate craft of Ember Meridian.

Run:  blender -b --python blender/build_creatures.py -- [model ...]
Nose +Y, dorsal +Z. Static geometry is one mesh per material; only limbs that move are separate.
Every model is scaled to the radius the engine expects (hitboxes come from data.js, not from here).
"""
import math
import os
import random
import sys
from contextlib import contextmanager

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_fleet import Ship  # noqa: E402
from common import (  # noqa: E402
    TAU, add_cone, add_ring, add_sphere, export_glb, key_rot, key_scale, make_mesh_obj, mat_glow, mat_hull, push_nla_action,
)

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "models", "aliens")


class Creature(Ship):
    def __init__(self, sid, radius, hull, trim, eye, glow, dark="#1c2433", metal=0.25, rough=0.42):
        super().__init__(sid, hull, trim, eye, glow)
        self.mats["hull"] = mat_hull(hull, "MAT_Primary", metallic=metal, roughness=rough)
        self.mats["trim"] = mat_hull(trim, "MAT_Accent", metallic=metal, roughness=rough)
        self.mats["dark"] = mat_hull(dark, "MAT_DarkMetal", metallic=0.35, roughness=0.55)
        self.mats["cock"] = mat_glow(eye, "MAT_Cockpit", strength=1.6)
        self.radius = radius
        self.movers = []

    @contextmanager
    def limb(self, pivot, swing, beats=1, phase=0.0):
        """Geometry added inside is relative to `pivot` and sways by `swing` (radians per axis)."""
        keep, self.bm = self.bm, {k: bmesh.new() for k in self.mats}
        yield
        self.movers.append((self.bm, pivot, swing, beats, phase))
        self.bm = keep

    def tube(self, mat, pts, r0, r1=None, n=7, bulge=0.0):
        """Tapered tube through points."""
        bm = self.bm[mat]
        r1 = r0 * 0.15 if r1 is None else r1
        pts = [Vector(p) for p in pts]
        rings = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0, 0, 1)))
            u = u.normalized() if u.length > 1e-3 else Vector((1, 0, 0))
            v = d.cross(u)
            f = i / (len(pts) - 1)
            r = r0 + (r1 - r0) * f + bulge * math.sin(f * math.pi)
            rings.append([bm.verts.new(p + (u * math.cos(k / n * TAU) + v * math.sin(k / n * TAU)) * r) for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n):
                bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])

    def arc(self, mat, p0, p1, p2, r0, r1=None, steps=7, **kw):
        """Tube along a quadratic curve."""
        p0, p1, p2 = Vector(p0), Vector(p1), Vector(p2)
        self.tube(mat, [(1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2 for t in (i / steps for i in range(steps + 1))], r0, r1, **kw)

    def ball(self, mat, c, r, sub=2):
        add_sphere(self.bm[mat], c, r if isinstance(r, tuple) else (r, r, r), subdivisions=sub)

    def spike(self, mat, p0, p1, r, seg=6):
        add_cone(self.bm[mat], p0, p1, r, 0.004, segments=seg)

    def plate(self, mat, pts, **kw):
        self.wing(mat, pts, mirror=False, **kw)

    def _mesh(self, bms, name, loc=(0, 0, 0)):
        out = []
        for k, bm in bms.items():
            if not bm.verts:
                bm.free()
                continue
            obj = make_mesh_obj(f"{name}_{k}", bm, self.mats[k], parent=self.root, location=loc)
            obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
            obj.data.set_sharp_from_angle(angle=math.radians(38))
            out.append(obj)
        return out

    def finish(self):
        self._mesh(self.bm, self.sid)
        moving = []
        for i, (bms, pivot, swing, beats, phase) in enumerate(self.movers):
            for obj in self._mesh(bms, f"Limb{i}", pivot):
                moving.append(obj)
                steps = 8 * beats
                for f in range(steps + 1):
                    a = math.sin((f / 8 + phase) * TAU)
                    key_rot(obj, 1 + round(f * 48 / steps), tuple(s * a for s in swing))
        for th in self.thrusters:
            moving.append(th)
            for f, k in ((1, 0.85), (13, 1.2), (25, 0.9), (37, 1.15), (48, 0.85)):
                key_scale(th, f, (1, k, 1))
        if moving:
            push_nla_action(moving, "Idle")
        bpy.context.scene.frame_set(1)
        bpy.context.view_layer.update()
        ext = max(max(abs((o.matrix_world @ v.co)[i]) for i in (0, 1)) for o in bpy.data.objects if o.type == "MESH" for v in o.data.vertices)
        k = self.radius / ext
        self.root.scale = (k, k, k)
        export_glb(os.path.join(OUT, f"{self.sid}.glb"))


SIDES = (1, -1)


def streuner():  # Skitterling: hooked mite
    c = Creature("streuner", 1.13, "#c8643a", "#6d2a1f", "#ffe08a", "#ffb347")
    c.loft("hull", [(-0.75, 0.12, 0.1, 0.08), (-0.45, 0.42, 0.3, 0.14), (0.0, 0.5, 0.36, 0.16), (0.35, 0.36, 0.26, 0.13), (0.55, 0.16, 0.12, 0.08)], n=18, sq=2.2)
    c.loft("trim", [(0.3, 0.3, 0.2, 0.12), (0.52, 0.32, 0.2, 0.13), (0.78, 0.2, 0.12, 0.1), (0.88, 0.06, 0.04, 0.04)], n=14, sq=2.3)
    for y, w in ((-0.38, 0.4), (-0.12, 0.48), (0.14, 0.45)):
        c.arc("trim", (-w, y, 0.1), (0, y - 0.1, 0.62), (w, y, 0.1), 0.035, 0.035)
    for s in SIDES:
        c.ball("cock", (s * 0.17, 0.72, 0.13), 0.075)
        c.arc("dark", (s * 0.12, 0.8, 0), (s * 0.42, 1.05, 0), (s * 0.08, 1.25, 0), 0.06)
        with c.limb((s * 0.35, 0, 0), (0, 0, 0.2 * s), beats=2, phase=0 if s > 0 else 0.5):
            for y, ey in ((0.3, 0.7), (0.0, 0.05), (-0.3, -0.65)):
                c.tube("trim", [(0, y, 0), (s * 0.35, y + (ey - y) * 0.5, 0.24), (s * 0.62, ey, 0.05), (s * 0.68, ey + 0.12, -0.18)], 0.075, 0.015)
    c.ball("glow", (0, -0.62, 0.12), (0.14, 0.2, 0.12))
    c.finish()


def lordakia():  # Lanternjaw: deep-dark angler
    c = Creature("lordakia", 1.25, "#2f7d7a", "#123f4a", "#ffd27a", "#ffb02e")
    c.loft("hull", [(-1.0, 0.07, 0.1, 0.08), (-0.6, 0.2, 0.22, 0.16), (-0.1, 0.44, 0.4, 0.26), (0.35, 0.55, 0.44, 0.24), (0.7, 0.46, 0.3, 0.1), (0.92, 0.3, 0.12, 0.02)], n=20, sq=2.2)
    c.loft("trim", [(0.1, 0.44, 0.05, 0.2, -0.12), (0.6, 0.58, 0.05, 0.2, -0.14), (1.0, 0.46, 0.04, 0.13, -0.14), (1.2, 0.22, 0.03, 0.06, -0.12)], n=18, sq=2.6)
    for i in range(-3, 4):
        c.spike("cock", (i * 0.13, 1.1 - abs(i) * 0.05, -0.1), (i * 0.15, 1.16 - abs(i) * 0.05, 0.2), 0.035)
    c.arc("dark", (0, 0.35, 0.4), (0, 0.75, 1.0), (0, 1.35, 0.42), 0.05, 0.02)
    c.ball("glow", (0, 1.38, 0.38), 0.13)
    for s in SIDES:
        c.ball("cock", (s * 0.34, 0.62, 0.26), 0.07)
        with c.limb((s * 0.45, 0.05, 0), (0, 0.35 * s, 0)):
            c.plate("trim", [(0, 0.18), (s * 0.45, 0.1), (s * 0.62, -0.32), (s * 0.3, -0.3), (0, -0.2)], thick=0.04)
        c.strip(0.36, -0.1, 0.27, 0.4, rot=-0.45) if s > 0 else None
    c.fin("trim", 0.0, -0.75, 0.15, 0.32, z=0.28, sweep=0.35, mirror=False)
    with c.limb((0, -0.9, 0), (0, 0, 0.4), beats=2):
        c.plate("trim", [(-0.05, 0.08), (0.05, 0.08), (0.42, -0.52), (0.12, -0.32), (0, -0.42), (-0.12, -0.32), (-0.42, -0.52)], thick=0.05)
    c.finish()


def saimon():  # Glassray: gliding ray that charges
    c = Creature("saimon", 1.51, "#4aa3d8", "#1d3f86", "#e0fbff", "#7df9ff", metal=0.35, rough=0.25)
    c.loft("hull", [(-0.7, 0.08, 0.07, 0.06), (-0.3, 0.26, 0.2, 0.13), (0.25, 0.3, 0.24, 0.14), (0.7, 0.2, 0.13, 0.1), (0.85, 0.12, 0.05, 0.05)], n=18, sq=2.2)
    for s in SIDES:
        with c.limb((s * 0.2, 0, 0), (0, 0.3 * s, 0)):
            c.plate("hull", [(0, 0.55), (s * 0.55, 0.42), (s * 1.2, -0.05), (s * 1.42, -0.5), (s * 0.95, -0.38), (s * 0.45, -0.5), (0, -0.45)], thick=0.12, tip=0.12, inset=0.1)
            c.plate("trim", [(s * 0.1, 0.4), (s * 0.55, 0.3), (s * 1.05, -0.05), (s * 0.55, 0.05), (s * 0.12, 0.1)], z=0.07, thick=0.06, tip=0.3)
            for i in range(4):
                c.arc("glow", (s * (0.2 + i * 0.22), 0.12 - i * 0.07, 0.125 - i * 0.02), (s * (0.26 + i * 0.22), -0.1 - i * 0.06, 0.13 - i * 0.02), (s * (0.24 + i * 0.22), -0.3 - i * 0.02, 0.1 - i * 0.02), 0.016, 0.01, steps=4, n=5)
        c.arc("trim", (s * 0.14, 0.75, 0), (s * 0.34, 1.0, 0), (s * 0.16, 1.18, 0.02), 0.075, 0.03)
        c.ball("cock", (s * 0.2, 0.62, 0.12), 0.05)
    with c.limb((0, -0.65, 0), (0, 0, 0.28)):
        c.tube("trim", [(0, 0.1, 0), (0, -0.35, 0.02), (0, -0.75, 0.0), (0, -1.0, 0.02)], 0.07, 0.015)
        c.spike("glow", (0, -0.95, 0.02), (0, -1.25, 0.05), 0.045)
    c.finish()


def mordon():  # Ironmaw: armoured beetle with moving jaws
    c = Creature("mordon", 1.6, "#6f7d8f", "#a5392f", "#ffb199", "#ff5a36", metal=0.55, rough=0.36)
    for s in SIDES:
        c.loft("hull", [(-1.05, 0.08, 0.08, 0.1), (-0.75, 0.3, 0.32, 0.2), (-0.2, 0.38, 0.44, 0.22), (0.18, 0.3, 0.36, 0.2)], n=16, sq=2.4, x=s * 0.28)
        c.arc("trim", (s * 0.06, 0.18, 0.4), (s * 0.12, -0.45, 0.6), (s * 0.1, -1.0, 0.16), 0.045, 0.02)
        for y in (-0.62, -0.3, 0.0):
            c.ball("glow", (s * 0.42, y, 0.36 - abs(y + 0.25) * 0.14), (0.06, 0.1, 0.05), sub=1)
        for y, ey in ((0.1, 0.3), (-0.3, -0.35), (-0.65, -1.0)):
            c.tube("dark", [(s * 0.5, y, 0), (s * 0.85, (y + ey) / 2, 0.12), (s * 1.05, ey, -0.14)], 0.085, 0.02)
        with c.limb((s * 0.32, 0.72, 0), (0, 0, 0.22 * s), beats=1):
            c.arc("trim", (0, 0, 0), (s * 0.55, 0.45, 0.04), (-s * 0.16, 0.92, 0), 0.15, 0.03, steps=9)
            c.spike("dark", (s * 0.18, 0.45, 0), (-s * 0.08, 0.5, 0), 0.06)
            c.spike("dark", (s * 0.12, 0.65, 0), (-s * 0.1, 0.68, 0), 0.05)
        c.ball("cock", (s * 0.28, 0.72, 0.18), 0.065)
    c.loft("trim", [(0.1, 0.5, 0.36, 0.2), (0.35, 0.56, 0.36, 0.22), (0.62, 0.42, 0.26, 0.17), (0.85, 0.24, 0.12, 0.1)], n=18, sq=2.8)
    c.spike("dark", (0, 0.5, 0.28), (0, 0.85, 0.72), 0.1)
    c.finish()


def devolarium():  # Thornback: spined drifter
    c = Creature("devolarium", 1.87, "#6d9a4a", "#d9cfa3", "#f5ffb0", "#b6ff4d")
    rnd = random.Random(5)
    c.loft("hull", [(-0.95, 0.2, 0.14, 0.1), (-0.6, 0.62, 0.44, 0.2), (0.0, 0.8, 0.58, 0.24), (0.5, 0.62, 0.42, 0.2), (0.8, 0.28, 0.18, 0.12)], n=24, sq=2.1)
    for ring, (n, rr, z, l) in enumerate(((11, 0.72, 0.16, 0.55), (8, 0.48, 0.4, 0.6), (4, 0.2, 0.52, 0.62))):
        for i in range(n):
            a = (i + ring * 0.5) / n * TAU
            d = Vector((math.cos(a) * rr, math.sin(a) * rr * 1.05, z))
            up = Vector((math.cos(a), math.sin(a), 0.45 + ring * 0.6)).normalized()
            c.spike("trim", d - up * 0.05, d + up * l * rnd.uniform(0.8, 1.15), 0.085 - ring * 0.01, seg=7)
    for i in range(6):
        a = (i + 0.5) / 6 * TAU
        c.ball("glow", (math.cos(a) * 0.6, math.sin(a) * 0.62, 0.31), 0.07, sub=1)
    c.loft("trim", [(0.7, 0.2, 0.14, 0.1), (0.98, 0.25, 0.17, 0.12), (1.22, 0.14, 0.09, 0.07), (1.34, 0.05, 0.03, 0.03)], n=14)
    for s in SIDES:
        c.ball("cock", (s * 0.17, 1.12, 0.1), 0.055)
        for y, r in ((0.45, 1), (-0.55, -1)):
            with c.limb((s * 0.6, y, -0.02), (0, 0.15 * s, 0.25 * s), phase=0.0 if r > 0 else 0.5):
                c.plate("hull", [(0, 0.15), (s * 0.4, r * 0.32 + 0.08), (s * 0.72, r * 0.42), (s * 0.5, r * 0.2 - 0.1), (0, -0.15)], thick=0.07, tip=0.4)
    c.finish()


def sibelon():  # Gravehulk: huge segmented trilobite
    c = Creature("sibelon", 2.23, "#5a5470", "#8d2f4c", "#ff9db5", "#ff3f6e", metal=0.4)
    for i in range(7):
        y = 0.35 - i * 0.25
        w = 0.78 - i * 0.085
        h = 0.42 - i * 0.035
        c.loft("hull", [(y - 0.2, w * 0.86, h * 0.8, 0.14), (y, w, h, 0.17), (y + 0.09, w * 0.84, h * 0.82, 0.14)], n=20, sq=2.4)
        for s in SIDES:
            c.tube("trim", [(s * w * 0.8, y, 0.06), (s * (w + 0.2), y - 0.07, 0.05), (s * (w + 0.36), y - 0.26, -0.1)], 0.085, 0.02)
            if i % 2 == 0:
                c.ball("glow", (s * w * 0.55, y + 0.02, h * 0.8), (0.055, 0.08, 0.05), sub=1)
    c.plate("trim", [(-1.12, -0.35), (-1.02, 0.35), (-0.55, 0.88), (0, 1.05), (0.55, 0.88), (1.02, 0.35), (1.12, -0.35), (0.72, 0.18), (0, 0.42), (-0.72, 0.18)], z=0.08, thick=0.2, tip=0.45, inset=0.12)
    c.loft("hull", [(0.3, 0.5, 0.4, 0.15), (0.6, 0.52, 0.42, 0.15), (0.88, 0.3, 0.25, 0.1), (1.0, 0.12, 0.1, 0.05)], n=18)
    for s in SIDES:
        for x, y in ((0.2, 0.86), (0.36, 0.72), (0.5, 0.55)):
            c.ball("cock", (s * x, y, 0.3), 0.06, sub=1)
        c.arc("dark", (s * 0.28, 0.92, 0), (s * 0.5, 1.35, 0.15), (s * 0.95, 1.4, 0), 0.05, 0.012)
    with c.limb((0, -1.2, 0), (0.12, 0, 0.18)):
        c.tube("trim", [(0, 0.1, 0.05), (0, -0.3, 0.1), (0, -0.62, 0.02)], 0.16, 0.02)
        for s in SIDES:
            c.tube("dark", [(s * 0.08, 0, 0.03), (s * 0.3, -0.25, 0.05), (s * 0.4, -0.55, 0)], 0.07, 0.012)
    c.finish()


def kristallin():  # Needlewing: fast dragonfly
    c = Creature("kristallin", 1.29, "#d25fa8", "#5b2a86", "#ffd9f4", "#ff7ae0", metal=0.4, rough=0.25)
    c.loft("hull", [(-0.1, 0.12, 0.12, 0.1), (0.2, 0.24, 0.24, 0.16), (0.5, 0.2, 0.2, 0.14), (0.66, 0.1, 0.1, 0.08)], n=16)
    for i in range(6):
        y = -0.12 - i * 0.2
        c.loft("trim" if i % 2 else "hull", [(y - 0.18, 0.06 - i * 0.003, 0.06, 0.05), (y - 0.05, 0.1 - i * 0.008, 0.1 - i * 0.008, 0.07), (y, 0.075, 0.07, 0.05)], n=10)
    c.spike("glow", (0, -1.28, 0), (0, -1.62, 0), 0.05)
    for s in SIDES:
        c.ball("cock", (s * 0.13, 0.74, 0.07), (0.12, 0.13, 0.11))
        c.spike("dark", (s * 0.05, 0.85, -0.02), (s * 0.02, 1.2, -0.04), 0.035)
        with c.limb((s * 0.14, 0.3, 0.14), (0, 0.42 * s, 0), beats=3):
            c.plate("hull", [(0, 0.06), (s * 0.5, 0.34), (s * 1.25, 0.42), (s * 1.3, 0.28), (s * 0.7, 0.08), (0, -0.06)], thick=0.03, tip=0.4)
        with c.limb((s * 0.14, 0.12, 0.12), (0, 0.42 * s, 0), beats=3, phase=0.5):
            c.plate("trim", [(0, 0.05), (s * 0.6, -0.08), (s * 1.12, -0.42), (s * 1.02, -0.56), (s * 0.5, -0.3), (0, -0.08)], thick=0.03, tip=0.4)
        for y in (0.4, 0.25):
            c.tube("dark", [(s * 0.12, y, -0.08), (s * 0.32, y + 0.2, -0.16), (s * 0.24, y + 0.42, -0.22)], 0.03, 0.01, n=5)
    c.finish()


def spider(sid, radius, hull, trim, eye, glow, queen=False):
    c = Creature(sid, radius, hull, trim, eye, glow, metal=0.4, rough=0.3)
    k = 1.25 if queen else 1.0
    c.loft("hull", [(-1.1 * k, 0.1, 0.1, 0.08), (-0.85 * k, 0.42 * k, 0.42 * k, 0.2), (-0.45, 0.52 * k, 0.55 * k, 0.24), (-0.1, 0.3, 0.3, 0.16), (0.02, 0.12, 0.12, 0.1)], n=20, sq=2.1)
    c.loft("trim", [(-0.08, 0.16, 0.14, 0.1), (0.15, 0.34, 0.24, 0.15), (0.45, 0.3, 0.2, 0.14), (0.66, 0.12, 0.08, 0.07)], n=16, sq=2.3)
    for i, y in enumerate((-0.85, -0.62, -0.4)):
        w = (0.2, 0.28, 0.2)[i] * k
        c.arc("glow", (-w, y * k + 0.1, 0.43 * k), (0, y * k - 0.08, 0.68 * k), (w, y * k + 0.1, 0.43 * k), 0.035, 0.035, steps=5)
    for s in SIDES:
        for x, y, r in ((0.07, 0.62, 0.05), (0.18, 0.53, 0.04), (0.1, 0.5, 0.035)):
            c.ball("cock", (s * x, y, 0.17), r, sub=1)
        c.arc("dark", (s * 0.1, 0.62, 0), (s * 0.24, 0.85, 0), (s * 0.06, 0.98, -0.04), 0.06, 0.015)
        for grp in (0, 1):
            with c.limb((s * 0.25, 0.2, 0), (0, 0, 0.13 * s), beats=1, phase=grp * 0.5):
                for i in range(grp, 4, 2):
                    a = math.radians(62 - i * 38)
                    d = Vector((s * math.cos(a), math.sin(a), 0))
                    L = 1.32 if i in (0, 3) else 1.12
                    c.tube("trim", [(0, 0.06 - i * 0.04, 0), d * 0.45 * L + Vector((0, 0, 0.42)), d * 0.98 * L + Vector((0, 0, 0.12)), d * 1.18 * L + Vector((0, 0, -0.3))], 0.08, 0.018)
                    c.ball("hull", tuple(d * 0.45 * L + Vector((0, 0, 0.42))), 0.085, sub=1)
    if queen:
        for i in range(7):
            a = math.radians(-60 + i * 20)
            c.spike("cock", (math.sin(a) * 0.22, 0.2 + math.cos(a) * 0.08, 0.18), (math.sin(a) * 0.5, 0.05 + math.cos(a) * 0.12, 0.62 + 0.2 * math.cos(a)), 0.05)
        for s in SIDES:
            c.plate("cock", [(s * 0.35, -0.35), (s * 0.95, -0.95), (s * 1.0, -1.5), (s * 0.7, -1.2), (s * 0.4, -0.85)], z=0.2, thick=0.05, tip=0.3)
    c.finish()


def kristallon():
    spider("kristallon", 1.93, "#3f4a9c", "#22264f", "#ffd08a", "#ff9a3c")


def emperor_kristallon():
    spider("emperor_kristallon", 2.75, "#7a2342", "#2c1326", "#ffd45e", "#ffc02e", queen=True)


def cubikon():  # Brood Spire: living hive mound
    c = Creature("cubikon", 2.68, "#a8687e", "#5c2f45", "#ffe1a8", "#ff8ad1", rough=0.5)
    rnd = random.Random(9)
    for i, (r, z) in enumerate(((1.0, 0.0), (0.82, 0.3), (0.6, 0.58), (0.38, 0.84), (0.18, 1.05))):
        add_ring(c.bm["hull" if i % 2 == 0 else "trim"], (0, 0, z), radius=r * 0.72, thick=r * 0.34, segments=22, sides=8)
    c.ball("dark", (0, 0, 0.1), (0.7, 0.7, 0.7))
    c.ball("glow", (0, 0, 1.12), 0.2)
    for ring, (n, r, z) in enumerate(((9, 0.98, 0.16), (7, 0.76, 0.46), (5, 0.52, 0.72))):
        for i in range(n):
            a = (i + ring * 0.4) / n * TAU
            p = (math.cos(a) * r, math.sin(a) * r, z)
            add_ring(c.bm["trim"], p, radius=0.13, thick=0.045, segments=10, sides=5)
            c.ball("glow" if rnd.random() < 0.65 else "cock", p, (0.1, 0.1, 0.09), sub=1)
    for i in range(7):
        a = i / 7 * TAU
        with c.limb((math.cos(a) * 0.9, math.sin(a) * 0.9, -0.05), (0, 0, 0.16), phase=i / 7):
            d, t = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            c.arc("hull", (0, 0, 0), d * 0.6 + t * 0.25 + Vector((0, 0, 0.2)), d * 0.95 - t * 0.35 + Vector((0, 0, -0.1)), 0.2, 0.03, steps=8)
    c.finish()


def protegit():  # Broodling: stinger wasp
    c = Creature("protegit", 0.84, "#e08aa8", "#6b2f4c", "#fff0b8", "#ff8ad1")
    c.loft("hull", [(-0.62, 0.05, 0.05, 0.05), (-0.35, 0.24, 0.22, 0.16), (0.0, 0.2, 0.18, 0.13), (0.12, 0.1, 0.1, 0.08)], n=14, sq=2.1)
    c.loft("trim", [(0.06, 0.1, 0.1, 0.08), (0.28, 0.22, 0.18, 0.13), (0.5, 0.15, 0.11, 0.09), (0.6, 0.05, 0.04, 0.04)], n=14)
    c.spike("glow", (0, -0.58, 0), (0, -0.98, 0.02), 0.06)
    for y in (-0.42, -0.24):
        c.arc("trim", (-0.2, y, 0.05), (0, y - 0.03, 0.36), (0.2, y, 0.05), 0.03, 0.03, steps=5)
    for s in SIDES:
        c.ball("cock", (s * 0.12, 0.45, 0.09), 0.065, sub=1)
        c.arc("dark", (s * 0.06, 0.55, 0), (s * 0.22, 0.76, 0), (s * 0.05, 0.88, 0), 0.04)
        with c.limb((s * 0.12, 0.2, 0.12), (0, 0.5 * s, 0), beats=3):
            c.plate("hull", [(0, 0.06), (s * 0.55, 0.12), (s * 0.82, -0.18), (s * 0.45, -0.24), (0, -0.08)], thick=0.03, tip=0.4)
    c.finish()


def singularitas():  # Hollow Regent: crowned void with a trailing mantle
    c = Creature("singularitas", 3.3, "#3a2b63", "#c9a86a", "#ffe9b0", "#a86bff", metal=0.5, rough=0.3)
    c.ball("dark", (0, 0, 0.1), 0.62, sub=3)
    add_ring(c.bm["glow"], (0, 0, 0.1), radius=0.82, thick=0.045, segments=48, sides=6)
    for i in range(9):
        a = math.radians(90 + (i - 4) * 24)
        l = 0.62 + 0.42 * math.cos((i - 4) / 4 * 1.3)
        p = Vector((math.cos(a), math.sin(a), 0))
        c.tube("trim", [p * 0.98 + Vector((0, 0, 0.1)), p * (0.98 + l * 0.55) + Vector((0, 0, 0.3)), p * (0.98 + l) + Vector((0, 0, 0.14))], 0.12, 0.012, n=5)
    for s in SIDES:
        c.arc("hull", (s * 0.1, 1.05, 0.1), (s * 1.25, 1.0, 0.2), (s * 1.0, -0.55, 0.1), 0.17, 0.1, steps=12, n=8)
        c.ball("cock", (s * 0.26, 0.42, 0.52), (0.1, 0.16, 0.07))
        c.arc("cock", (s * 0.95, 0.7, 0.36), (s * 1.12, 0.2, 0.42), (s * 1.0, -0.4, 0.26), 0.025, 0.02, steps=6, n=5)
        for i in range(3):
            with c.limb((s * (0.3 + i * 0.32), -0.55, 0.05), (0, 0, 0.13), phase=i * 0.22 + (0.5 if s < 0 else 0)):
                L = 1.65 - i * 0.32
                c.arc("hull" if i % 2 == 0 else "trim", (0, 0, 0), (s * 0.35, -L * 0.5, 0.12), (s * (0.05 + i * 0.12), -L, -0.05), 0.15 - i * 0.025, 0.015, steps=9)
    with c.limb((0, 0, 0.1), (0.35, 0.35, 0), beats=1):
        add_ring(c.bm["glow"], (0, 0, 0), radius=0.7, thick=0.02, segments=40, sides=5, axis="Y")
    c.finish()


def umbral_stalker():  # hooded hunter with scythe arms
    c = Creature("umbral_stalker", 1.5, "#23425c", "#0f1d2e", "#c8fbff", "#28e0ff", metal=0.5, rough=0.28)
    c.loft("hull", [(-0.7, 0.08, 0.08, 0.06), (-0.3, 0.24, 0.2, 0.14), (0.2, 0.32, 0.3, 0.16), (0.6, 0.22, 0.2, 0.1), (0.95, 0.02, 0.03, 0.02)], n=16, sq=2.0)
    c.ball("cock", (0, 0.62, 0.17), (0.1, 0.17, 0.06))
    for s in SIDES:
        with c.limb((s * 0.24, 0.2, 0), (0, 0, 0.16 * s)):
            c.tube("trim", [(0, 0, 0), (s * 0.45, -0.1, 0.14), (s * 0.72, 0.15, 0.1)], 0.1, 0.07)
            c.plate("hull", [(s * 0.66, 0.05), (s * 0.95, 0.4), (s * 0.78, 1.1), (s * 0.72, 0.65), (s * 0.58, 0.3)], z=0.1, thick=0.05, tip=0.4, inset=0.04)
            c.arc("glow", (s * 0.88, 0.38, 0.13), (s * 0.92, 0.7, 0.13), (s * 0.78, 1.05, 0.12), 0.018, 0.01, steps=5, n=5)
        for i in range(2):
            with c.limb((s * (0.06 + i * 0.12), -0.55, 0), (0, 0, 0.22), phase=i * 0.3 + (0.5 if s < 0 else 0)):
                c.arc("trim", (0, 0.05, 0), (s * 0.3, -0.35, 0.05), (s * 0.08, -0.85 + i * 0.2, 0), 0.07, 0.01)
    c.finish()


def blacklight_invoke():  # Umbral Herald: bell and tentacles
    c = Creature("blacklight_invoke", 1.73, "#2f5d86", "#15233f", "#d5fbff", "#28e0ff", metal=0.4, rough=0.25)
    c.loft("hull", [(-0.5, 0.86, 0.1, 0.08), (-0.35, 0.92, 0.3, 0.1), (0.1, 0.8, 0.5, 0.12), (0.55, 0.52, 0.42, 0.1), (0.85, 0.2, 0.18, 0.06)], n=26, sq=2.1)
    for i in range(7):
        x = (i - 3) * 0.26
        c.arc("glow", (x, -0.42, 0.24 - abs(x) * 0.1), (x * 0.9, 0.2, 0.68 - abs(x) * 0.42), (x * 0.25, 0.8, 0.2), 0.024, 0.012, steps=8, n=5)
        c.spike("trim", (x * 1.05, -0.45, 0.05), (x * 1.2, -0.68 - 0.1 * (i % 2), 0.0), 0.11)
    c.ball("cock", (0, 0.72, 0.28), (0.14, 0.12, 0.07))
    for i in range(6):
        x = (i - 2.5) * 0.27
        with c.limb((x, -0.45, 0), (0, 0, 0.2), phase=i / 6):
            c.tube("trim" if i % 2 else "hull", [(0, 0.1, 0), (0.1, -0.35, 0.06), (-0.08, -0.75, 0), (0.05, -1.15 + abs(x) * 0.3, 0.03)], 0.075, 0.012)
            c.ball("glow", (0.05, -1.15 + abs(x) * 0.3, 0.03), 0.05, sub=1)
    c.finish()


def umbral_colossus():  # horned leviathan-class body
    c = Creature("umbral_colossus", 2.4, "#1f3550", "#6fb7c9", "#e4feff", "#28e0ff", metal=0.5, rough=0.32)
    c.loft("hull", [(-1.35, 0.1, 0.12, 0.1), (-0.95, 0.3, 0.3, 0.2), (-0.3, 0.66, 0.52, 0.3), (0.35, 0.78, 0.56, 0.32), (0.85, 0.56, 0.36, 0.22), (1.1, 0.3, 0.16, 0.12)], n=24, sq=2.5)
    for i in range(5):
        y = 0.55 - i * 0.36
        w = (0.62, 0.7, 0.6, 0.42, 0.26)[i]
        c.arc("trim", (-w, y, 0.2), (0, y - 0.2, 1.0 - i * 0.12), (w, y, 0.2), 0.075, 0.075, steps=8)
        c.spike("trim", (0, y - 0.05, 0.5 - i * 0.05), (0, y - 0.38, 0.86 - i * 0.09), 0.11)
    for s in SIDES:
        c.arc("trim", (s * 0.4, 0.85, 0.12), (s * 1.0, 1.1, 0.35), (s * 0.62, 1.72, 0.1), 0.16, 0.02, steps=9)
        c.arc("trim", (s * 0.6, 0.5, 0.05), (s * 1.3, 0.62, 0.2), (s * 1.18, 1.2, 0), 0.13, 0.02, steps=9)
        for x, y in ((0.14, 1.06), (0.3, 0.98), (0.44, 0.84)):
            c.ball("cock", (s * x, y, 0.2), 0.055, sub=1)
        c.arc("glow", (s * 0.6, 0.5, 0.36), (s * 0.78, -0.1, 0.36), (s * 0.4, -0.75, 0.24), 0.03, 0.015, steps=8, n=5)
        for y, L in ((0.1, 1.0), (-0.6, 0.66)):
            with c.limb((s * 0.6 * (1 if y > 0 else 0.7), y, 0), (0, 0.22 * s, 0.1 * s), phase=0 if y > 0 else 0.35):
                c.plate("hull", [(0, 0.24), (s * 0.6 * L, 0.1), (s * 1.1 * L, -0.5), (s * 0.6 * L, -0.4), (0, -0.25)], thick=0.11, tip=0.25, inset=0.08)
    with c.limb((0, -1.25, 0), (0, 0, 0.25)):
        c.plate("trim", [(-0.08, 0.1), (0.08, 0.1), (0.62, -0.62), (0.18, -0.42), (0, -0.55), (-0.18, -0.42), (-0.62, -0.62)], thick=0.07)
    c.finish()


def shard(c, mat, p, d, r, l, seg=6):
    """Faceted ice crystal: short root, long tip."""
    p, d = Vector(p), Vector(d).normalized()
    add_cone(c.bm[mat], p, p + d * l * 0.35, r * 0.6, r, segments=seg)
    add_cone(c.bm[mat], p + d * l * 0.35, p + d * l, r, r * 0.06, segments=seg)


def ice_meteoroid():  # Rimeheart: frozen heart bristling with crystals
    c = Creature("ice_meteoroid", 2.59, "#a9dcf2", "#5b8fc4", "#ffffff", "#9beaff", metal=0.1, rough=0.12)
    rnd = random.Random(21)
    c.ball("glow", (0, 0, 0.12), 0.5)
    for i in range(26):
        z = 1 - (i + 0.5) / 26 * 1.35
        a = i * 2.39996
        q = math.sqrt(max(0, 1 - z * z))
        d = (math.cos(a) * q, math.sin(a) * q, z)
        shard(c, "hull" if i % 3 else "trim", Vector(d) * 0.3, d, rnd.uniform(0.12, 0.24), rnd.uniform(0.75, 1.45), seg=5 + i % 2)
    for i in range(3):
        a = i / 3 * TAU
        with c.limb((math.cos(a) * 1.45, math.sin(a) * 1.45, 0.1), (0.5, 0.5, 0.6), phase=i / 3):
            shard(c, "trim", (0, 0, -0.18), (0.2, 0.1, 1), 0.13, 0.5)
    c.finish()


def rimeshard():  # Rimeshard: splinter that broke off
    c = Creature("rimeshard", 1.3, "#c4ecfb", "#5b8fc4", "#ffffff", "#9beaff", metal=0.1, rough=0.12)
    shard(c, "hull", (0, -0.45, 0), (0, 1, 0.02), 0.24, 1.6)
    for s in SIDES:
        shard(c, "trim", (s * 0.08, -0.3, 0.02), (s * 0.75, 0.55, 0.1), 0.14, 0.95)
        shard(c, "hull", (s * 0.06, -0.3, 0.02), (s * 0.6, -0.9, 0.12), 0.12, 0.75)
    shard(c, "trim", (0, -0.2, 0.05), (0, -0.35, 1), 0.13, 0.55)
    c.ball("glow", (0, -0.25, 0.08), 0.2)
    c.finish()


# --- Pirates: welded-together human craft, soot black with rust and red lamps ---
def pirate(sid, radius):
    return Creature(sid, radius, "#6a5a50", "#a83a22", "#ffd9a0", "#ff5a2a", dark="#22242a", metal=0.6, rough=0.5)


def interceptor():  # Cutlass: one long curved blade
    c = pirate("interceptor", 1.23)
    c.loft("hull", [(-0.7, 0.16, 0.13, 0.12), (-0.2, 0.24, 0.2, 0.14), (0.4, 0.16, 0.13, 0.1), (0.9, 0.04, 0.03, 0.03)])
    c.plate("trim", [(0.12, 0.35), (0.6, 0.45), (1.0, 0.9), (1.12, 0.35), (0.9, -0.25), (0.5, -0.5), (0.12, -0.45)], thick=0.06, inset=0.05)
    c.plate("hull", [(-0.12, 0.1), (-0.62, -0.25), (-0.72, -0.75), (-0.5, -0.6), (-0.12, -0.5)], thick=0.06)
    c.box("dark", (-0.4, -0.1, 0.05), (0.16, 0.5, 0.16))
    c.gun(-0.4, 0.25, 0.05, 0.5, mirror=False)
    c.canopy(0.25, 0.12, 0.1, 0.26)
    c.fin("trim", 0.0, -0.75, -0.3, 0.34, z=0.12, mirror=False)
    c.engine(0, -0.75, 0.15, length=0.35)
    c.engine(0.42, -0.55, 0.09, length=0.3, flame=0.4, mirror=False)
    c.finish()


def barracuda():  # Ramhook: engine with a prow
    c = pirate("barracuda", 1.52)
    c.loft("hull", [(-0.95, 0.24, 0.18, 0.16), (-0.4, 0.34, 0.26, 0.18), (0.3, 0.26, 0.2, 0.15), (0.7, 0.2, 0.15, 0.13)], sq=3.4)
    c.loft("trim", [(0.6, 0.24, 0.2, 0.16), (0.85, 0.26, 0.2, 0.16), (1.25, 0.12, 0.1, 0.08), (1.62, 0.015, 0.015, 0.015)], n=10, sq=2.0)
    for s in SIDES:
        c.arc("trim", (s * 0.22, 0.75, 0), (s * 0.85, 0.95, 0), (s * 0.5, 1.5, 0), 0.1, 0.015, steps=9)
        c.box("dark", (s * 0.42, -0.45, 0), (0.2, 0.75, 0.22), bevel=0.04)
        for y in (-0.65, -0.4, -0.15):
            c.box("trim", (s * 0.42, y, 0.13), (0.22, 0.06, 0.05), bevel=0.01)
    c.wing("hull", [(0.48, 0.05), (0.9, -0.4), (0.95, -0.95), (0.48, -0.75)], thick=0.06)
    c.canopy(-0.05, 0.22, 0.1, 0.2)
    c.engine(0.0, -1.0, 0.2, length=0.3, flame=0.9)
    c.engine(0.42, -0.9, 0.14, length=0.3, flame=0.8)
    c.finish()


def saboteur():  # Snarejack: net ring held by three arms
    c = pirate("saboteur", 1.81)
    c.loft("hull", [(-1.0, 0.2, 0.16, 0.14), (-0.55, 0.34, 0.26, 0.18), (0.0, 0.3, 0.22, 0.16), (0.35, 0.16, 0.12, 0.1)], sq=3.0)
    add_ring(c.bm["trim"], (0, 0.75, 0), radius=0.62, thick=0.085, segments=28, sides=8)
    add_ring(c.bm["glow"], (0, 0.75, 0.04), radius=0.5, thick=0.022, segments=28, sides=5)
    for a in (-90, 150, 30):
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        c.tube("dark", [Vector((0, 0.75, 0.02)) + d * 0.08, Vector((0, 0.75, 0.02)) + d * 0.6], 0.04, 0.03, n=6)
    c.ball("cock", (0, 0.75, 0.04), 0.13)
    c.wing("hull", [(0.25, -0.05), (0.95, -0.25), (1.2, -0.75), (1.1, -1.0), (0.25, -0.75)], thick=0.07)
    c.wing("trim", [(1.0, 0.1), (1.18, 0.05), (1.3, -1.1), (1.08, -0.95)], z=0.03, thick=0.07)
    c.box("dark", (0.6, -0.45, 0.12), (0.3, 0.3, 0.12), mirror=True)
    for s in SIDES:
        c.ball("glow", (s * 0.6, -0.45, 0.2), 0.08, sub=1)
    c.canopy(-0.1, 0.22, 0.1, 0.22)
    c.engine(0.17, -1.05, 0.14, length=0.3)
    c.finish()


def annihilator():  # Blackmast: gun barge with three masts
    c = pirate("annihilator", 2.32)
    c.loft("hull", [(-1.3, 0.3, 0.2, 0.18), (-1.0, 0.5, 0.3, 0.24), (0.4, 0.48, 0.28, 0.22), (1.0, 0.3, 0.18, 0.16), (1.5, 0.05, 0.05, 0.05)], n=20, sq=3.8)
    c.wing("trim", [(0.45, 0.7), (0.85, 0.35), (0.95, -0.7), (0.8, -1.25), (0.45, -1.1)], thick=0.16, tip=0.7, inset=0.07)
    for y, h in ((0.45, 0.5), (-0.2, 0.7), (-0.85, 0.55)):
        c.tube("dark", [(0, y, 0.2), (0, y - 0.05, 0.2 + h)], 0.06, 0.03, n=8)
        c.wing("trim", [(0.0, y + 0.02), (0.55 + h * 0.2, y - 0.1), (0.62 + h * 0.2, y - 0.32), (0.0, y - 0.22)], z=0.18 + h * 0.75, thick=0.03, dihedral=-0.08)
        c.ball("glow", (0, y - 0.05, 0.24 + h), 0.06, sub=1)
        c.gun(0.78, y, 0.12, 0.5, r=0.055)
        for s in SIDES:
            c.box("dark", (s * 1.0, y, 0.0), (0.24, 0.14, 0.14), bevel=0.02)
            c.box("glow", (s * 1.13, y, 0.0), (0.02, 0.08, 0.08), bevel=0)
    c.canopy(0.85, 0.16, 0.13, 0.24)
    c.engine(0.2, -1.38, 0.17, length=0.3, flame=0.8)
    c.engine(0.68, -1.2, 0.13, length=0.3)
    c.finish()


def battleray():  # Corsair Carrack: twin-hull carrier with a lit flight deck
    c = pirate("battleray", 3.05)
    for s in SIDES:
        c.loft("hull", [(-1.5, 0.2, 0.18, 0.18), (-1.2, 0.36, 0.3, 0.26), (0.6, 0.34, 0.28, 0.24), (1.3, 0.2, 0.18, 0.16), (1.75, 0.03, 0.03, 0.03)], n=18, sq=3.8, x=s * 0.8)
        c.plate("trim", [(s * 1.05, 0.9), (s * 1.42, 0.35), (s * 1.5, -1.0), (s * 1.3, -1.45), (s * 1.05, -1.2)], thick=0.13, tip=0.7, inset=0.07)
        for y in (0.7, 0.1, -0.5):
            add_cone(c.bm["dark"], (s * 0.8, y, 0.24), (s * 0.8, y, 0.38), 0.17, 0.14, segments=12)
            c.box("trim", (s * 0.8, y, 0.42), (0.2, 0.24, 0.1), bevel=0.03)
            for o in (-0.05, 0.05):
                add_cone(c.bm["dark"], (s * 0.8 + o, y + 0.1, 0.42), (s * 0.8 + o, y + 0.46, 0.42), 0.028, 0.022, segments=8)
    c.box("dark", (0, -0.2, -0.02), (1.1, 2.0, 0.14), bevel=0.02)
    for i in range(6):
        c.box("glow", (0.32, 0.6 - i * 0.28, 0.06), (0.04, 0.16, 0.015), bevel=0, mirror=True)
        c.box("glow", (0, 0.6 - i * 0.28, 0.06), (0.14, 0.03, 0.015), bevel=0)
    c.loft("hull", [(-1.35, 0.3, 0.2, 0.1, 0.15), (-1.1, 0.42, 0.4, 0.1, 0.15), (-0.8, 0.36, 0.36, 0.1, 0.15), (-0.68, 0.24, 0.14, 0.08, 0.15)], n=16, sq=4)
    c.box("cock", (0, -0.72, 0.36), (0.42, 0.06, 0.07), bevel=0.01)
    for s in SIDES:
        c.tube("dark", [(s * 0.2, -1.1, 0.5), (s * 0.24, -1.2, 1.0)], 0.04, 0.02, n=6)
        c.arc("trim", (s * 0.72, 1.4, 0), (s * 0.5, 1.75, 0), (s * 0.12, 1.55, 0), 0.09, 0.02)
    c.engine(0.8, -1.6, 0.22, length=0.3, flame=0.8)
    c.engine(0.3, -1.4, 0.14, length=0.3, flame=0.6)
    c.finish()


MODELS = [
    streuner, lordakia, saimon, mordon, devolarium, sibelon, kristallin, kristallon, cubikon, protegit, singularitas,
    emperor_kristallon, umbral_stalker, blacklight_invoke, umbral_colossus, ice_meteoroid, rimeshard,
    interceptor, barracuda, saboteur, annihilator, battleray,
]


def build_all_creatures(only=()):
    for fn in MODELS:
        if not only or fn.__name__ in only:
            fn()


if __name__ == "__main__":
    build_all_creatures(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ())
