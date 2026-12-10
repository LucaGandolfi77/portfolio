"""Builds four low-poly rocky islands used as tactical cover (<= 2,000 triangles each).
Unit size: the coast sits at radius ~1, the game scales x/z by the island radius and y by its height.
Colours are vertex colours with baked occlusion, so one tiny material draws the whole island.

Run from the repository root:
  blender -b --factory-startup -P games/scia-di-fuoco/blender/build_islands.py -- games/scia-di-fuoco/public/models
"""
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector, noise  # noqa: E402
import common as C  # noqa: E402

# name: (seed, peaks as (x, z, spread, height), trees, sea stacks)
ISLANDS = {
    "island_a": (11, [(0.0, 0.05, 0.42, 1.0), (-0.45, -0.2, 0.28, 0.5)], 26, 3),
    "island_b": (23, [(-0.35, 0.2, 0.30, 0.85), (0.38, -0.18, 0.30, 0.95)], 22, 4),
    "island_c": (37, [(0.1, -0.1, 0.55, 0.62), (-0.4, 0.35, 0.2, 0.75)], 34, 2),
    "island_d": (51, [(0.0, 0.0, 0.30, 1.0), (0.42, 0.28, 0.22, 0.68), (-0.4, -0.3, 0.2, 0.45)], 16, 5),
}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


def build(name, seed, peaks, trees, stacks, folder):
    C.reset()
    rnd = random.Random(seed)
    offset = Vector((rnd.uniform(0, 50), rnd.uniform(0, 50), rnd.uniform(0, 50)))
    verts, faces, colours = [], [], []

    def height(x, z):
        h = 0.0
        for px, pz, spread, top in peaks:
            d2 = (x - px) ** 2 + (z - pz) ** 2
            h = max(h, top * math.exp(-d2 / (spread * spread) * 1.05))
        n = noise.fractal(Vector((x * 2.6, z * 2.6, 0.0)) + offset, 0.9, 2.1, 4)
        ridge = abs(noise.noise(Vector((x * 5.0, z * 5.0, 3.0)) + offset))
        return h * (0.82 + 0.36 * n) + 0.10 * ridge * min(1.0, h * 3)

    # radial grid: rings from the summit to a skirt that dips under the water
    rings, seg = 15, 48
    index = []
    for i in range(rings + 1):
        t = i / rings
        row = []
        for j in range(seg):
            a = j / seg * C.TAU
            coast = 1.0 + 0.16 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, 1.0)) + offset)
            r = t * coast
            jitter = 0.0 if i in (0, rings) else 0.022
            x = math.cos(a) * r + rnd.uniform(-jitter, jitter)
            z = math.sin(a) * r + rnd.uniform(-jitter, jitter)
            fall = max(0.0, 1 - max(0.0, (t - 0.74) / 0.26))
            shore = 0.012 + 0.11 * max(0.0, noise.noise(Vector((x * 4.2, z * 4.2, 7.0)) + offset))
            y = (height(x, z) + shore) * fall - (0.12 if i == rings else 0.0)
            row.append(len(verts))
            verts.append(Vector((x, y, z)))
            if i == 0:
                break
        index.append(row)
    for i in range(rings):
        a, b = index[i], index[i + 1]
        for j in range(seg):
            k = (j + 1) % seg
            if len(a) == 1:
                faces.append((a[0], b[k], b[j]))
            else:
                faces.append((a[j], a[k], b[k]))
                faces.append((a[j], b[k], b[j]))

    def face_colour(pts):
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized()
        y = sum(p.y for p in pts) / 3
        slope = abs(n.y)
        if y < 0.06:
            c = "c9b183" if slope > 0.7 else "6d6258"
        elif slope > 0.74 and y < 0.7:
            c = rnd.choice(["4f6e38", "5c7b3d", "46622f"])
        elif y > 0.78 and slope > 0.5:
            c = "a39d93"
        else:
            c = rnd.choice(["776b5e", "6a5f55", "857869", "5d544c"])
        return c

    out = []   # (points, hex colour)
    for f in faces:
        pts = [verts[i] for i in f]
        out.append((pts, face_colour(pts)))

    def cone(base, radius, tall, sides, colour, lean=(0.0, 0.0)):
        ring = [base + Vector((math.cos(k / sides * C.TAU) * radius, 0, math.sin(k / sides * C.TAU) * radius))
                for k in range(sides)]
        tip = base + Vector((lean[0], tall, lean[1]))
        for k in range(sides):
            out.append(([ring[k], tip, ring[(k + 1) % sides]], colour))

    placed = 0
    tries = 0
    while placed < trees and tries < 600:
        tries += 1
        a, r = rnd.uniform(0, C.TAU), rnd.uniform(0.1, 0.72)
        x, z = math.cos(a) * r, math.sin(a) * r
        y = height(x, z)
        if not 0.1 < y < 0.6:
            continue
        size = rnd.uniform(0.028, 0.05)
        cone(Vector((x, y, z)), size, size * 2.4, 6, rnd.choice(["2f4f27", "3a5c2c", "274421"]))
        cone(Vector((x, y + size, z)), size * 0.75, size * 2.0, 6, "416632")
        placed += 1

    for _ in range(stacks):
        a = rnd.uniform(0, C.TAU)
        base = Vector((math.cos(a) * 0.98, -0.06, math.sin(a) * 0.98))
        w, h = rnd.uniform(0.05, 0.1), rnd.uniform(0.16, 0.38)
        cone(base, w, h, 7, "6a5f55", lean=(rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03)))
        cone(base + Vector((w * 0.8, 0, w * 0.5)), w * 0.7, h * 0.55, 6, "776b5e")

    # build the mesh with per-corner colours, darker towards the waterline and in hollows
    bm = bmesh.new()
    col = bm.loops.layers.float_color.new("Col")
    for pts, colour in out:
        face = bm.faces.new([bm.verts.new(C.at(*p)) for p in pts])
        base = lin(colour)
        for loop, p in zip(face.loops, pts):
            near = height(p.x, p.z)
            around = sum(height(p.x + dx, p.z + dz) for dx, dz in ((0.09, 0), (-0.09, 0), (0, 0.09), (0, -0.09))) / 4
            ao = max(0.55, min(1.1, 1.0 + (near - around) * 3.0)) * (0.82 + 0.18 * min(1.0, max(0.0, p.y) * 4))
            loop[col] = (min(1, base[0] * ao), min(1, base[1] * ao), min(1, base[2] * ao), 1.0)
    bm.normal_update()
    mesh = bpy.data.meshes.new("Island_Main")
    bm.to_mesh(mesh)
    bm.free()
    attr = mesh.color_attributes["Col"]
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0
    mat = bpy.data.materials.new("IslandRock")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.95
    vc = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mat.node_tree.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new("Island_Main", mesh)
    bpy.context.scene.collection.objects.link(obj)
    tris = C.triangle_count([obj])
    size = C.export_glb(os.path.join(folder, f"{name}.glb"), textured=False)
    print(f"ISLAND {json.dumps(dict(name=name, triangles=tris, bytes=size))}")
    if tris > 2000:
        raise SystemExit(f"{name}: {tris} triangles, over the 2,000 budget")


if __name__ == "__main__":
    folder = C.out_dir()
    for island_name, spec in ISLANDS.items():
        build(island_name, *spec, folder)
