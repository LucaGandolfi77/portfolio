"""Five foil pack editions: All, Olympus, Asgard, Duat, Celestial Jade."""
import math
import os
import sys

import bmesh
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, parent, reset, rot  # noqa: E402

EDITIONS = {
    "all": dict(base="#264a4a", panel="#173232", accent="#e0b35a", seal="#6e2a28", crest="#e0b35a"),
    "olympus": dict(base="#2c4a72", panel="#1c3352", accent="#f0cf7a", seal="#7a3430", crest="#f5df9c"),
    "asgard": dict(base="#2f5c66", panel="#1e4149", accent="#cfe2ec", seal="#4a2022", crest="#a8d8e8"),
    "duat": dict(base="#3a2a2a", panel="#271a1a", accent="#e0a24a", seal="#6e2a28", crest="#f0c46a"),
    "jade": dict(base="#2e5a4a", panel="#1d3d31", accent="#e8a6a0", seal="#6e2a28", crest="#8fd0b0"),
}


def add_crest(piece, style, color, y, z):
    if style == "olympus":
        piece.tube((0, y, z + 0.2), (0, y, z - 0.24), 0.055, color, r2=0.02, sides=4, mat="metal")
        piece.tube((-0.2, y, z + 0.03), (0.2, y, z + 0.03), 0.04, color, sides=4, mat="metal")
        piece.tube((-0.18, y, z + 0.16), (-0.2, y, z - 0.1), 0.03, color, sides=4, mat="metal")
        piece.tube((0.18, y, z + 0.16), (0.2, y, z - 0.1), 0.03, color, sides=4, mat="metal")
    elif style == "asgard":
        piece.box((0, y, z), (0.38, 0.03, 0.24), color, bevel=0.015, mat="metal")
        piece.tube((0, y, z - 0.1), (0, y, z - 0.38), 0.045, color, sides=6, mat="metal")
        piece.box((0, y, z + 0.2), (0.2, 0.03, 0.08), color, bevel=0.01, mat="metal")
    elif style == "duat":
        piece.torus((0, y, z + 0.14), 0.15, 0.04, color, seg=16, sides=6, r=rot(math.pi / 2, 0, 0), mat="metal")
        piece.tube((0, y, z - 0.02), (0, y, z - 0.34), 0.045, color, sides=6, mat="metal")
        piece.tube((-0.16, y, z + 0.02), (0.16, y, z + 0.02), 0.045, color, sides=6, mat="metal")
    elif style == "jade":
        for i in range(5):
            a = (i - 2) * 0.38
            piece.petal((math.sin(a) * 0.16, y, z + math.cos(a) * 0.12), (0.1, 0.02, 0.2), color,
                        r=rot(0, a, 0), mat="jade")
        piece.ball((0, y, z + 0.02), (0.06, 0.02, 0.06), "#f0d890", seg=10, rings=5, mat="glow")
    else:
        piece.star((0, y, z), 0.23, 0.035, color, points=5, r=rot(math.pi / 2, 0, 0), mat="metal")
        piece.torus((0, y, z), 0.28, 0.02, color, seg=20, sides=5, r=rot(math.pi / 2, 0, 0), mat="metal")


def make_pack(edition, spec):
    root = empty(f"pack_{edition}")
    body_piece = Piece(f"pack_{edition}_body", "cloth")

    # Pillowy foil body
    body_piece.box((0, 0, 0), (1.46, 0.24, 2.16), spec["base"], bevel=0.05)
    body_piece.ball((0, -0.12, 0), (0.7, 0.06, 1.02), spec["base"], seg=18, rings=12)
    body_piece.ball((0, 0.12, 0), (0.68, 0.05, 1.0), spec["panel"], seg=16, rings=10)
    # Front inset panel
    body_piece.box((0, -0.145, 0.02), (1.18, 0.02, 1.7), spec["panel"], bevel=0.02)
    body_piece.box((0, -0.16, 0.02), (1.02, 0.012, 1.54), spec["base"], bevel=0.015)
    # Edge foil
    body_piece.box((-0.7, 0, 0), (0.05, 0.2, 2.04), spec["accent"], bevel=0.008, mat="metal")
    body_piece.box((0.7, 0, 0), (0.05, 0.2, 2.04), spec["accent"], bevel=0.008, mat="metal")
    body_piece.box((0, 0, -1.04), (1.3, 0.2, 0.06), spec["accent"], bevel=0.008, mat="metal")
    # Crimp ridges
    for z in (-0.9, 0.9):
        body_piece.box((0, -0.06, z), (1.3, 0.05, 0.035), spec["accent"], bevel=0.005, mat="metal")
    # Crest and wax seal
    add_crest(body_piece, edition, spec["crest"], -0.245, 0.28)
    body_piece.tube((0, -0.26, 0.82), (0, -0.26, 0.88), 0.11, spec["seal"], sides=14, mat="ceramic")
    body_piece.star((0, -0.275, 0.85), 0.07, 0.02, spec["accent"], points=5, r=rot(math.pi / 2, 0, 0), mat="metal")
    # Tiny edition ribbon
    body_piece.box((0.48, -0.235, -0.72), (0.2, 0.02, 0.08), spec["accent"], bevel=0.005, mat="metal")
    body_piece.build(parent=root, name=f"pack_{edition}_body")

    # Tear strip with horizontal subdivisions so Three.js can curl it.
    strip = Piece(f"pack_{edition}_strip", "metal")
    tmp = bmesh.new()
    segs = 20
    width, depth, height = 1.48, 0.08, 0.22
    x0, x1 = -width / 2, width / 2
    y0, y1 = -depth / 2, depth / 2
    z0, z1 = -height / 2, height / 2
    rows = []
    for i in range(segs + 1):
        x = x0 + (x1 - x0) * i / segs
        rows.append([
            tmp.verts.new((x, y0, z0)),
            tmp.verts.new((x, y1, z0)),
            tmp.verts.new((x, y1, z1)),
            tmp.verts.new((x, y0, z1)),
        ])
    for i in range(segs):
        a, b = rows[i], rows[i + 1]
        for j in range(4):
            k = (j + 1) % 4
            tmp.faces.new((a[j], a[k], b[k], b[j]))
    tmp.faces.new(rows[0][::-1])
    tmp.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
    strip.add(tmp, spec["accent"], Matrix.Translation((0, -0.01, 1.14)), mat="metal", smooth=False)
    # Little foil grip tab in the middle
    strip.box((0.38, -0.075, 1.14), (0.18, 0.02, 0.07), spec["crest"], bevel=0.005, mat="metal")
    strip.build(parent=root, name=f"pack_{edition}_strip")
    return root


def build():
    reset()
    for edition, spec in EDITIONS.items():
        make_pack(edition, spec)
    export("packs.glb")


if __name__ == "__main__":
    build()
    print("Built packs.glb")
