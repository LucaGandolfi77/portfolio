"""Builds every Pharma-mode sprite of Tower Defense and packs them into one atlas.

    blender -b --factory-startup --python-exit-code 1 -P build_pharma.py -- <tower-defense dir>

The order of SPRITES is the order in the atlas; test/pharma.test.mjs checks the generated JSON
against js/pharma.js so the art and the game cannot drift apart. All names are invented.
"""
import math
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
import pharma_common as C
from pharma_common import (mat, sphere, cyl, cone, box, torus, capsule, tube, spikes, ico_verts,
                           point_along)

SPRITES = []


def sprite(kind):
    def deco(fn):
        SPRITES.append((fn.__name__, kind, fn))
        return fn
    return deco


def base(color, glow=1.6):
    cyl(1.12, 0.16, (0, 0, 0.08), mat("#142238", 0.5, 0.3))
    cyl(0.98, 0.05, (0, 0, 0.18), mat("#1d3050", 0.4, 0.4))
    torus(1.1, 0.045, (0, 0, 0.16), mat(color, 0.3, 0, glow))


# ------------------------------------------------------------------ towers (3/4 view)

@sprite("tower")
def t_murolisina():                                  # antibiotic: capsule + lance
    base("#4ade80")
    cyl(0.345, 0.74, (0, 0, 0.78), mat("#22c55e", 0.2))
    sphere(0.345, (0, 0, 0.42), mat("#22c55e", 0.2))
    cyl(0.347, 0.74, (0, 0, 1.52), mat("#f1f5f9", 0.2))
    sphere(0.345, (0, 0, 1.89), mat("#f1f5f9", 0.2))
    torus(0.355, 0.03, (0, 0, 1.15), mat("#064e3b", 0.4))
    for dx in (-0.6, 0.6):
        cyl(0.07, 0.5, (dx, 0, 0.45), mat("#64748b", 0.3, 0.8))


@sprite("tower")
def t_replicostat():                                 # antiviral: vial with helix
    base("#38bdf8")
    cyl(0.4, 1.1, (0, 0, 0.78), mat("#bae6fd", 0.05, 0, 0, 0.35))
    cyl(0.34, 0.62, (0, 0, 0.55), mat("#0ea5e9", 0.2, 0, 0.5))
    cyl(0.28, 0.14, (0, 0, 1.4), mat("#e2e8f0", 0.25, 0.7))
    pts = [(math.cos(a) * 0.22, math.sin(a) * 0.22, 0.3 + a * 0.12) for a in [i * 0.9 for i in range(8)]]
    tube(pts, 0.04, mat("#e0f2fe", 0.2, 0, 1.2))
    pts2 = [(-p[0], -p[1], p[2]) for p in pts]
    tube(pts2, 0.04, mat("#7dd3fc", 0.2, 0, 1.2))
    torus(0.46, 0.04, (0, 0, 0.6), mat("#38bdf8", 0.3, 0, 2.0))


@sprite("tower")
def t_termolene():                                   # antipyretic: thermometer + cooling rings
    base("#fb923c")
    sphere(0.42, (0, 0, 0.6), mat("#ef4444", 0.15, 0, 0.6))
    cyl(0.17, 1.15, (0, 0, 1.2), mat("#fee2e2", 0.1, 0, 0, 0.45))
    cyl(0.085, 0.8, (0, 0, 1.0), mat("#ef4444", 0.2, 0, 0.8))
    for i in range(5):
        cyl(0.2, 0.03, (0, 0, 0.9 + i * 0.16), mat("#7f1d1d", 0.5))
    torus(0.6, 0.055, (0, 0, 0.5), mat("#7dd3fc", 0.2, 0, 1.8))
    torus(0.82, 0.04, (0, 0, 0.3), mat("#bae6fd", 0.2, 0, 1.2))


@sprite("tower")
def t_mnemovax():                                    # vaccine: syringe over a shield disc
    base("#c084fc")
    cyl(0.62, 0.1, (0, 0, 0.3), mat("#7e22ce", 0.3, 0.4))
    torus(0.62, 0.05, (0, 0, 0.32), mat("#e9d5ff", 0.2, 0, 1.4))
    cyl(0.2, 1.0, (0, 0, 0.95), mat("#f3e8ff", 0.08, 0, 0, 0.5))
    cyl(0.14, 0.6, (0, 0, 0.8), mat("#a855f7", 0.2, 0, 0.9))
    cyl(0.32, 0.06, (0, 0, 1.47), mat("#e9d5ff", 0.3, 0.5))
    cyl(0.07, 0.5, (0, 0, 1.78), mat("#e2e8f0", 0.2, 0.9))
    cone(0.06, 0.4, (0, 0, 0.55), mat("#cbd5e1", 0.2, 0.9), rot=(math.pi, 0, 0), r2=0.0)
    for a in range(6):
        sphere(0.07, (math.cos(a * 1.05) * 0.62, math.sin(a * 1.05) * 0.62, 0.42), mat("#f5d0fe", 0.2, 0, 1.6), seg=10)


@sprite("tower")
def t_fagocita():                                    # immune system: engulfing white cell
    base("#f8fafc", 1.2)
    sphere(0.72, (0, 0, 0.88), mat("#f1f5f9", 0.45, 0, 0.1), scale=(1, 1, 0.9))
    sphere(0.38, (0.1, -0.1, 1.28), mat("#a78bfa", 0.4, 0, 0.5), scale=(1.1, 1, 0.8))
    sphere(0.26, (-0.28, 0.2, 1.2), mat("#8b5cf6", 0.4, 0, 0.5))
    for a in range(7):
        ang = a * math.tau / 7
        d = (math.cos(ang), math.sin(ang), 0)
        sphere(0.2, (d[0] * 0.78, d[1] * 0.78, 0.7), mat("#e2e8f0", 0.45), scale=(1.2, 1, 0.9))
        sphere(0.12, (d[0] * 0.98, d[1] * 0.98, 0.6), mat("#e2e8f0", 0.45))
    for k in range(5):
        sphere(0.05, (math.cos(k * 1.3) * 0.5, math.sin(k * 1.3) * 0.5, 1.45), mat("#fda4af", 0.3, 0, 0.8), seg=8)


@sprite("tower")
def t_ergolisi():                                    # antifungal: dropper bottle
    base("#2dd4bf")
    cyl(0.5, 0.95, (0, 0, 0.7), mat("#99f6e4", 0.06, 0, 0, 0.4))
    cyl(0.44, 0.55, (0, 0, 0.55), mat("#14b8a6", 0.2, 0, 0.6))
    cyl(0.2, 0.2, (0, 0, 1.28), mat("#0f766e", 0.35))
    sphere(0.22, (0, 0, 1.55), mat("#115e59", 0.4), scale=(1, 1, 1.2))
    sphere(0.1, (0, 0, 0.74), mat("#5eead4", 0.1, 0, 2.2), seg=12)
    box((0.5, 0.02, 0.36), (0, -0.505, 0.6), mat("#f0fdfa", 0.6))


@sprite("tower")
def t_lucegerm():                                    # germicidal UV lamp
    base("#a78bfa", 2.0)
    cyl(0.62, 0.22, (0, 0, 0.3), mat("#312e81", 0.3, 0.6))
    for dx in (-0.2, 0.2):
        cyl(0.11, 1.15, (dx, 0, 1.0), mat("#c4b5fd", 0.1, 0, 3.0))
        cyl(0.15, 1.1, (dx, 0, 1.0), mat("#ede9fe", 0.05, 0, 0, 0.3))
    cyl(0.44, 0.1, (0, 0, 1.62), mat("#4338ca", 0.3, 0.6))
    torus(0.5, 0.04, (0, 0, 0.3), mat("#a78bfa", 0.3, 0, 2.5))


# ------------------------------------------------------------------ enemies (top view, +X forward)

def flagella(n, radius, m, wave=0.28, length=0.7):
    for i in range(n):
        a = math.pi + (i - (n - 1) / 2) * 0.55
        sx, sy = math.cos(a) * radius, math.sin(a) * radius
        pts = [(sx, sy, 0.1)]
        for k in range(1, 6):
            t = k / 5
            pts.append((sx + math.cos(a) * length * t - math.sin(a) * math.sin(t * 7) * wave * t,
                        sy + math.sin(a) * length * t + math.cos(a) * math.sin(t * 7) * wave * t, 0.1))
        tube(pts, 0.035, m)


@sprite("enemy")
def e_coccus():
    sphere(0.82, (0, 0, 0.3), mat("#7ddc6a", 0.3, 0, 0.12), scale=(1, 1, 0.9))
    for i in range(10):
        a = i * 2.4
        r = 0.2 + (i % 3) * 0.14
        sphere(0.13, (math.cos(a) * r, math.sin(a) * r, 0.98), mat("#b9f5a8", 0.3), seg=10)
    sphere(0.28, (-0.2, 0.15, 0.55), mat("#4cb53a", 0.4), scale=(1.2, 1, 0.5))
    flagella(2, 0.74, mat("#4cb53a", 0.5), length=0.55)


@sprite("enemy")
def e_bacillus():
    capsule(0.36, 1.3, (0, 0, 0.3), mat("#e6d85c", 0.3, 0, 0.12), (0, math.pi / 2, 0))
    for i in range(6):
        sphere(0.1, (-0.5 + i * 0.2, (-1) ** i * 0.12, 0.62), mat("#fff3a3", 0.3), seg=10)
    flagella(3, 0.95, mat("#c9b93a", 0.5), wave=0.2, length=0.5)


@sprite("enemy")
def e_diplo():                                       # dividing bacterium
    skin = mat("#5ec4a8", 0.3, 0, 0.12)
    sphere(0.55, (0.5, 0, 0.3), skin, scale=(0.95, 1, 0.9))
    sphere(0.55, (-0.5, 0, 0.3), skin, scale=(0.95, 1, 0.9))
    cyl(0.2, 0.3, (0, 0, 0.3), mat("#2f9a82", 0.4), (0, math.pi / 2, 0))
    for sx in (0.5, -0.5):
        for i in range(4):
            a = i * 1.7
            sphere(0.09, (sx + math.cos(a) * 0.2, math.sin(a) * 0.2, 0.78), mat("#a9f0dc", 0.3), seg=8)


@sprite("enemy")
def e_virion():
    verts = ico_verts(1.0, 1)
    sphere(0.6, (0, 0, 0.4), mat("#f0605a", 0.28, 0, 0.35), seg=20)
    spikes((0, 0, 0.4), verts, 0.5, 0.11, mat("#ff8a65", 0.35), mat("#ffd0a0", 0.3, 0, 0.5), 0.1, inner=0.5)
    sphere(0.22, (0.1, 0.1, 0.95), mat("#ffb4a0", 0.4, 0, 0.4), seg=10)


@sprite("enemy")
def e_biofilm():
    slime = mat("#d9a441", 0.25, 0, 0.1, 0.78)
    for (x, y, s) in [(0, 0, 1.0), (0.55, 0.3, 0.7), (-0.5, 0.4, 0.75), (0.15, -0.6, 0.75), (-0.45, -0.45, 0.6),
                      (0.7, -0.3, 0.5), (-0.75, 0.0, 0.5)]:
        sphere(0.5 * s + 0.1, (x * 0.85, y * 0.85, 0.2), slime, scale=(1, 1, 0.5))
    for i, (x, y) in enumerate([(0.1, 0.2), (-0.3, -0.1), (0.5, -0.25), (-0.1, 0.55), (0.3, 0.5), (-0.55, 0.3)]):
        sphere(0.11 + (i % 3) * 0.03, (x, y, 0.42), mat("#fff1c4", 0.1, 0, 0.3, 0.7), seg=12)
    for i in range(7):
        a = i * 0.9
        sphere(0.09, (math.cos(a) * 0.55, math.sin(a) * 0.5, 0.3), mat("#7c5a12", 0.5), scale=(1.6, 1, 0.8), seg=8)


@sprite("enemy")
def e_spore():
    sphere(0.75, (0, 0, 0.35), mat("#6b7a4b", 0.25, 0.3), scale=(1.2, 0.9, 0.9))
    for k in (-0.55, -0.2, 0.2, 0.55):
        torus(0.64 * math.sqrt(max(0.05, 1 - (k / 0.9) ** 2)), 0.045, (k, 0, 0.35), mat("#39452a", 0.5),
              (0, math.pi / 2, 0), seg=28)
    sphere(0.22, (0.15, 0.15, 0.95), mat("#c5d49a", 0.3, 0, 0.6), scale=(1.4, 1, 0.6))


@sprite("enemy")
def e_fungus():
    body = mat("#c7a6e6", 0.35, 0, 0.12)
    sphere(0.5, (0, 0, 0.3), body, scale=(1, 1, 0.8))
    for i in range(7):
        a = i * math.tau / 7 + 0.3
        ex, ey = math.cos(a) * 1.15, math.sin(a) * 1.15
        mid = (math.cos(a + 0.3) * 0.75, math.sin(a + 0.3) * 0.75, 0.3)
        tube([(math.cos(a) * 0.4, math.sin(a) * 0.4, 0.3), mid, (ex, ey, 0.3)], 0.1, body)
        sphere(0.17, (ex, ey, 0.3), mat("#ead7ff", 0.3, 0, 0.3), seg=12)
        if i % 2 == 0:
            bx, by = math.cos(a - 0.4) * 0.95, math.sin(a - 0.4) * 0.95
            tube([mid, (bx, by, 0.3)], 0.06, body)
            sphere(0.1, (bx, by, 0.3), mat("#ead7ff", 0.3), seg=10)
    sphere(0.2, (0.05, 0.05, 0.75), mat("#8b5fbf", 0.4, 0, 0.6), seg=12)


@sprite("enemy")
def e_boss_mdr():                                    # multi-resistant bacterium
    capsule(0.62, 1.0, (0, 0, 0.5), mat("#7a2e3a", 0.25, 0.2, 0.15), (0, math.pi / 2, 0))
    for i in range(7):
        x = -0.9 + i * 0.3
        for sy in (-1, 1):
            cone(0.17, 0.5, (x, sy * 0.8, 0.55), mat("#e5e7eb", 0.2, 0.9), rot=(-sy * math.pi / 2, 0, 0))
    for i in range(5):
        sphere(0.14, (-0.6 + i * 0.3, 0, 1.07), mat("#ff6b81", 0.3, 0, 1.4), seg=10)
    flagella(4, 1.2, mat("#4a1c26", 0.5), wave=0.3, length=0.6)


@sprite("enemy")
def e_boss_variant():                                # mutating virus
    verts = ico_verts(1.0, 2)
    sphere(0.7, (0, 0, 0.45), mat("#6d28d9", 0.25, 0, 0.4), seg=24)
    for i, v in enumerate(verts):
        col = ("#f472b6", "#fbbf24", "#34d399", "#60a5fa")[i % 4]
        d = Vector(v).normalized()
        pos = Vector((0, 0, 0.45)) + d * 0.9
        point_along(cone(0.1, 0.45, tuple(pos), mat(col, 0.35, 0, 0.3), r2=0.04), d)
        sphere(0.09, tuple(Vector((0, 0, 0.45)) + d * 1.15), mat(col, 0.3, 0, 1.0), seg=8)
    sphere(0.3, (0, 0, 1.15), mat("#c4b5fd", 0.3, 0, 1.2), seg=12)


@sprite("enemy")
def d_rbc():                                         # red blood cell, background decoration
    torus(0.58, 0.3, (0, 0, 0.3), mat("#d6455a", 0.35, 0, 0.15))
    cyl(0.5, 0.2, (0, 0, 0.3), mat("#a82a40", 0.4))


# ------------------------------------------------------------------ ability icons

@sprite("tower")
def a_washout():
    mdrop = mat("#38bdf8", 0.15, 0, 0.8)
    sphere(0.5, (0, 0, 0.55), mdrop)
    cone(0.5, 0.9, (0, 0, 1.2), mdrop, r2=0.0, seg=24)
    torus(0.95, 0.06, (0, 0, 0.7), mat("#bae6fd", 0.2, 0, 1.4), (math.pi / 2.6, 0, 0))
    sphere(0.12, (0.2, -0.4, 0.95), mat("#ffffff", 0.1, 0, 2.0), seg=8)


@sprite("tower")
def a_inflam():
    sphere(0.55, (0, 0, 0.8), mat("#f97316", 0.3, 0, 2.0))
    for i in range(9):
        a = i * math.tau / 9
        d = (math.cos(a), 0, math.sin(a))
        pos = (d[0] * 0.95, 0, 0.8 + d[2] * 0.95)
        point_along(cone(0.13, 0.55, pos, mat("#fbbf24", 0.3, 0, 1.6), r2=0.0), d)
    sphere(0.3, (0, -0.2, 0.9), mat("#fef08a", 0.2, 0, 3.0))


@sprite("tower")
def a_booster():
    import bmesh
    pts = [(-0.1, 1.6), (-0.65, 0.75), (-0.05, 0.7), (-0.4, 0.0), (0.6, 1.0), (0.05, 1.05), (0.5, 1.6)]
    me = bpy.data.meshes.new("bolt")
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, 0, z)) for (x, z) in pts])
    ret = bmesh.ops.extrude_face_region(bm, geom=[f])
    verts = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0.35, 0), verts=verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("bolt", me)
    bpy.context.collection.objects.link(o)
    o.location = (0.0, -0.17, 0.0)
    o.data.materials.append(mat("#facc15", 0.25, 0.1, 1.8))
    cyl(0.9, 0.05, (0, 0, 0.0), mat("#854d0e", 0.5))


@sprite("tower")
def a_autoclave():
    cyl(0.62, 0.9, (0, 0, 0.55), mat("#94a3b8", 0.3, 0.9))
    sphere(0.62, (0, 0, 1.0), mat("#94a3b8", 0.3, 0.9), scale=(1, 1, 0.55))
    torus(0.63, 0.05, (0, 0, 0.78), mat("#475569", 0.4, 0.8))
    cyl(0.07, 0.3, (0.0, 0, 1.45), mat("#fbbf24", 0.3, 0.8))
    cyl(0.16, 0.06, (0, 0, 1.62), mat("#ef4444", 0.4))
    for (x, y, z, r) in [(0.1, 0, 1.9, 0.2), (0.35, 0.05, 2.1, 0.25), (-0.25, 0, 2.15, 0.2)]:
        sphere(r, (x, y, z - 0.35), mat("#f8fafc", 0.6, 0, 0.5, 0.85), seg=12)


def main():
    root = C.out_dir()
    assets = os.path.join(root, "assets")
    os.makedirs(assets, exist_ok=True)
    scene = C.reset_scene()
    tmp = tempfile.mkdtemp(prefix="td-pharma-")
    names = []
    for name, kind, fn in SPRITES:
        C.clear_scene()
        C.setup_view("tower" if kind == "tower" else "top")
        fn()
        scene.render.filepath = os.path.join(tmp, name + ".png")
        bpy.ops.render.render(write_still=True)
        names.append(name)
    C.pack_atlas(names, tmp, os.path.join(assets, "pharma-atlas.png"), os.path.join(assets, "pharma-atlas.json"))
    print("PHARMA ATLAS", len(names), "sprites")


main()
