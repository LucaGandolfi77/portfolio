"""Builds the four drop crates: assets/models/crates/{cardboard,acrylic,flight,vault}.glb.

  blender -b --factory-startup --python-exit-code 1 -P blender/build_crates.py -- <data dir> <assets dir>

Node names are the contract with src/render/crates.js (it animates these by name):
  cardboard: lid, tissue_l, tissue_r     acrylic: front, led     flight: lid, dial_0..2, latch_l, latch_r
  vault: door, wheel
Each animated node is an empty-pivot-style parent whose origin sits on its hinge.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
import common as C  # noqa: E402


def box(name, size, loc, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(loc[0], -loc[2], loc[1]))
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    if parent:
        o.parent = parent
    return o


def pivot(name, loc, parent=None):
    o = bpy.data.objects.new(name, None)
    o.location = (loc[0], -loc[2], loc[1])
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def hinged(name, size, centre, hinge, mat):
    """A box whose parent empty sits on the hinge, so the game can rotate the parent."""
    p = pivot(name, hinge)
    b = box(name + "_mesh", size, (centre[0], centre[1], centre[2]), mat)
    b.parent = p
    b.location = (centre[0] - hinge[0], -(centre[2] - hinge[2]), centre[1] - hinge[1])
    return p


def cardboard():
    card = C.material("card", "#e8671e", 0.85)
    inner = C.material("inner", "#c9783e", 0.95)
    tis = C.material("tissue", "#f7f4ee", 0.9)
    box("base", (1, 0.36, 0.62), (0, 0.18, 0), card)
    box("floor", (0.94, 0.02, 0.56), (0, 0.04, 0), inner)
    hinged("lid", (1.03, 0.1, 0.65), (0, 0.37, 0), (0, 0.33, -0.325), card)
    box("tissue_l", (0.5, 0.01, 0.6), (-0.24, 0.355, 0), tis)
    box("tissue_r", (0.5, 0.01, 0.6), (0.24, 0.358, 0), tis)


def acrylic():
    blk = C.material("black", "#111114", 0.4, 0.3)
    clr = C.material("clear", "#ffffff", 0.05, 0.0, alpha=0.22)
    led = C.material("led", "#7cf0ff", 0.3)
    box("base", (1.04, 0.06, 0.64), (0, 0.03, 0), blk)
    box("top", (1.04, 0.04, 0.64), (0, 0.6, 0), blk)
    box("back", (1, 0.54, 0.01), (0, 0.33, -0.31), clr)
    box("side_l", (0.01, 0.54, 0.62), (-0.5, 0.33, 0), clr)
    box("side_r", (0.01, 0.54, 0.62), (0.5, 0.33, 0), clr)
    box("led", (0.96, 0.012, 0.012), (0, 0.575, 0.28), led)
    hinged("front", (1, 0.54, 0.01), (0, 0.33, 0.31), (0, 0.06, 0.31), clr)


def flight():
    alu = C.material("alu", "#c9cdd2", 0.32, 0.95)
    dark = C.material("dark", "#18181b", 0.5, 0.4)
    box("base", (1.02, 0.3, 0.64), (0, 0.15, 0), alu)
    box("rib", (1.05, 0.03, 0.67), (0, 0.3, 0), dark)
    hinged("lid", (1.02, 0.16, 0.64), (0, 0.39, 0), (0, 0.31, -0.32), alu)
    box("plate", (0.3, 0.1, 0.03), (0, 0.24, 0.33), dark)
    for i in range(3):
        box(f"dial_{i}", (0.05, 0.06, 0.06), (-0.07 + i * 0.07, 0.24, 0.355), alu)
    for n, x in (("latch_l", -0.34), ("latch_r", 0.34)):
        hinged(n, (0.1, 0.12, 0.03), (x, 0.3, 0.335), (x, 0.25, 0.335), dark)


def vault():
    steel = C.material("steel", "#2d3036", 0.35, 0.9)
    brass = C.material("brass", "#c8a24a", 0.25, 1.0)
    box("base", (1.3, 1.3, 0.5), (0, 0.65, -0.3), steel)
    hinged("door", (1.0, 1.0, 0.12), (0, 0.65, 0.02), (-0.52, 0.65, 0.02), steel)
    w = pivot("wheel", (0.0, 0.65, 0.12))
    for i in range(4):
        s = box(f"spoke_{i}", (0.4, 0.025, 0.025), (0, 0.65, 0.12), brass)
        s.parent = w
        s.rotation_euler[1] = i * 0.785398


BUILDERS = {"cardboard": cardboard, "acrylic": acrylic, "flight": flight, "vault": vault}


def main():
    _, assets_dir = C.args()
    mp = os.path.join(assets_dir, "manifest.json")
    manifest = C.load_json(mp) if os.path.exists(mp) else {"version": 1, "shoes": {}, "crates": {}, "textures": {}}
    for name, fn in BUILDERS.items():
        C.reset()
        fn()
        meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        tris = C.triangle_count(meshes)
        rel = f"models/crates/{name}.glb"
        out = os.path.join(assets_dir, rel)
        C.export_glb(out)
        manifest["crates"][name] = {"file": rel, "tris": tris, "bytes": os.path.getsize(out)}
        print(f"{name}: {tris} tris, {os.path.getsize(out)} bytes")
    with open(mp, "w") as f:
        json.dump(manifest, f, indent=2, sort_keys=True)


main()
