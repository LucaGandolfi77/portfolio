"""Shared Blender 5.3 helpers for L'INVENTARIO DELLA LUNA.

All helper coordinates are expressed in the film's Three.js frame:
x = right, y = up, z = toward the camera. Geometry is authored in Blender's
Z-up frame and converted on export by the glTF exporter.

Usage inside build scripts:
  blender -b --factory-startup --python blender/build_xxx.py -- public/assets/models
"""
import json
import math
import os
import re
import struct
import sys
import zlib

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

_mats = {}

# Modelling tolerances. Characters and props are seen from a hand's breadth,
# dioramas from several metres: each build script calls configure() once.
_style = {
    "tol": 0.0009,      # max chord error (m) of curved primitives
    "bevel": 0.010,     # cap for the automatic bevel of plain boxes
    "ao": 0.32,         # reach (m) of the baked ambient occlusion
    "ao_strength": 0.82,
    "max_segs": 44,
}


_defaults = dict(_style)


def configure(**kw):
    """Script-wide defaults."""
    _defaults.update(kw)
    _style.update(kw)


def _segs(radius, authored, floor=8):
    """Segment count that keeps the chord error under the style tolerance."""
    r = max(1e-4, abs(radius))
    ratio = min(0.9, _style["tol"] / r)
    n = math.pi / math.acos(1.0 - ratio)
    return int(max(floor, min(_style["max_segs"], max(n, authored * 0.75))) + 0.999) // 2 * 2


def _hash(text):
    return (zlib.crc32(text.encode()) & 0xFFFF) / 65535.0


# Surface families: the runtime (src/scene/surfaces.ts) dresses each of them
# with its own grain, bump and roughness. First match on the material name wins.
_SURFACES = (
    ("skin", r"skin|blush"),
    ("glass", r"glass|vial$|_hi$|liq"),
    ("wood", r"wood|bark|frame|cork|mill(band)|raft"),
    ("leather", r"leather|satchel|cover|cuoio"),
    ("velvet", r"ox|navy|indigo|crimson|verm|teal|rose|purple|red|tatter|cape|cloth|sail|lacquer"),
    ("cloth", r"cream|moss|brown|burlap|awning|tie$|paperd?cloth"),
    ("paper", r"paper|page|label|parch|card|face|ivory|letter"),
    ("fiber", r"straw|hay|rope|twine|hair|smoke|white|mane"),
    ("foliage", r"leaf|meadow|grass|seaweed|lichen|flower|fl\d|pumpkin|apple|dry"),
    ("stone", r"stone|rock|basalt|earth|dirt|soil|path|hill|regolith|plaster|roof|pot|plinth|tower|marble|crater|sand|belly"),
)


def _surface(name, metal, emit, emit_strength, alpha):
    tail = name.split("_", 1)[-1].lower()
    if alpha < 1.0:
        return "glass"
    if emit and emit_strength >= 0.8:
        return "glow"
    if metal >= 0.35:
        return "metal"
    for kind, pattern in _SURFACES:
        if re.search(pattern, tail):
            return kind
    return "paint"


def out_dir(default="public/assets/models"):
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        if args:
            return args[0]
    return default


def wanted(name, *args):
    """True when no filter was given, or when it names this builder."""
    names = sys.argv[sys.argv.index("--") + 2 :] if "--" in sys.argv else []
    label = "_".join([name, *(str(a) for a in args[:1])])
    return not names or any(n in label for n in names)


def reset(**style):
    """Empty scene; keyword arguments override the script-wide style for this model."""
    _style.clear()
    _style.update(_defaults)
    _style.update(style)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    _mats.clear()


def G(x, y, z):
    """Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (x, -z, y)


def Grot(rx, ry, rz):
    """Convert authored rotations (about Three x, y, z) to Blender Euler."""
    return (rx, -rz, ry)


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def mat(name, color, rough=0.8, metal=0.05, emit=None, emit_strength=2.0, alpha=1.0, surf=None):
    """Create (or reuse) a Principled BSDF material."""
    key = (name, color, rough, metal, emit, emit_strength, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if b is not None:
        b.inputs["Base Color"].default_value = hexrgb(color) if isinstance(color, str) else color
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if alpha < 1.0:
            b.inputs["Alpha"].default_value = alpha
            try:
                m.surface_render_method = "BLENDED"
            except Exception:
                try:
                    m.blend_method = "BLEND"
                except Exception:
                    pass
        if emit:
            b.inputs["Emission Color"].default_value = (
                hexrgb(emit) if isinstance(emit, str) else emit
            )
            b.inputs["Emission Strength"].default_value = emit_strength
    m["gltf"] = json.dumps({
        "color": list(hexrgb(color) if isinstance(color, str) else color)[:3] + [alpha],
        "rough": rough,
        "metal": metal,
        "emit": list(hexrgb(emit) if isinstance(emit, str) else emit)[:3] if emit else None,
        "strength": emit_strength,
        "surf": surf or _surface(name, metal, emit, emit_strength, alpha),
    })
    _mats[key] = m
    return m


# ---------------------------------------------------------------------------
# bmesh primitives (all built in Blender local frame, dimensions authored in
# Three.js terms: width x, height y(up), depth z)
# ---------------------------------------------------------------------------


def bm_box(wx, hy, dz, bevel=0.0):
    """Box with rounded edges; plain boxes get a small bevel that catches light."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(wx, dz, hy), verts=bm.verts)
    small = min(abs(wx), abs(hy), abs(dz))
    size = min(bevel if bevel > 0 else min(_style["bevel"], small * 0.16), small * 0.46)
    if size > _style["tol"] * 0.8:
        segs = 1 if size < _style["tol"] * 5 else 2 if size < _style["tol"] * 40 else 3
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=size, segments=segs, profile=0.5, affect="EDGES")
    return bm


def bm_cyl(r_top, r_bot, height, segs=12, cap=True, faceted=False):
    """Cylinder / cone with softened rims (kept faceted for cut glass)."""
    if not faceted:
        segs = _segs(max(r_top, r_bot), segs)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    if cap and not faceted:
        for z, r in ((height / 2, r_top), (-height / 2, r_bot)):
            size = min(r * 0.16, abs(height) * 0.16, _style["bevel"] * 1.5)
            if size < _style["tol"] * 1.2:
                continue
            rim = [e for e in bm.edges if all(abs(v.co.z - z) < 1e-6 for v in e.verts)]
            if rim:
                bmesh.ops.bevel(bm, geom=rim, offset=size, segments=1, affect="EDGES")
    return bm


def bm_sphere(rx=1.0, ry=1.0, rz=1.0, segs=12, rings=8):
    n = _segs(max(rx, ry, rz), segs)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, int(n * 0.6)), radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def _wobble(p, seed):
    """Cheap smooth 3D noise in [-1, 1] for organic silhouettes."""
    x, y, z = p
    return (
        math.sin(x * 2.1 + seed) * math.cos(y * 2.7 - seed * 1.3)
        + math.sin(z * 2.4 + seed * 2.1 + x * 1.3)
        + 0.5 * math.sin(y * 5.1 + z * 4.3 + seed * 3.7)
    ) / 2.5


def bm_ico(radius=1.0, subdiv=1, scale=(1.0, 1.0, 1.0), rough=0.0, seed=0.0):
    """Rounded nugget; `rough` displaces it into rock, foliage or cloud."""
    r = max(scale) * radius
    level = 3 if _segs(r, 8) >= 22 or rough else 2
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=max(subdiv, level), radius=radius)
    if rough:
        for v in bm.verts:
            v.co *= 1.0 + rough * _wobble(v.co * (1.6 / radius), seed)
    bmesh.ops.scale(bm, vec=(scale[0], scale[2], scale[1]), verts=bm.verts)
    return bm


def bm_torus(major_r, minor_r, major_seg=20, minor_seg=6, arc=math.tau):
    """Torus in the Blender XY plane (authored horizontal ring around Y up)."""
    major_seg = max(12, int(_segs(major_r, major_seg) * max(0.35, arc / math.tau)))
    minor_seg = max(6, min(12, _segs(minor_r, minor_seg, 6)))
    bm = bmesh.new()
    verts = []
    closed = abs(arc - math.tau) < 1e-4
    count = major_seg if closed else major_seg + 1
    for i in range(count):
        a = arc * (i / major_seg)
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(minor_seg):
            b = math.tau * (j / minor_seg)
            r = major_r + minor_r * math.cos(b)
            ring.append(bm.verts.new((r * ca, r * sa, minor_r * math.sin(b))))
        verts.append(ring)
    for i in range(count if closed else count - 1):
        r0 = verts[i]
        r1 = verts[(i + 1) % count]
        for j in range(minor_seg):
            j1 = (j + 1) % minor_seg
            bm.faces.new((r0[j], r1[j], r1[j1], r0[j1]))
    if not closed:
        bm.faces.new(verts[0])
        bm.faces.new(list(reversed(verts[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_plane(wx, dz):
    bm = bmesh.new()
    x, z = wx / 2, dz / 2
    v = [bm.verts.new(p) for p in [(-x, -z, 0), (x, -z, 0), (x, z, 0), (-x, z, 0)]]
    bm.faces.new(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_terrain(width, depth, segs_x, segs_z, height_fn, color_fn=None, mats=None):
    """Build terrain in authored Three coords; returns (object) directly."""
    bm = bmesh.new()
    grid = []
    for iz in range(segs_z + 1):
        row = []
        z = (iz / segs_z - 0.5) * depth
        for ix in range(segs_x + 1):
            x = (ix / segs_x - 0.5) * width
            y = height_fn(x, z)
            row.append(bm.verts.new(G(x, y, z)))
        grid.append(row)
    for iz in range(segs_z):
        for ix in range(segs_x):
            v1, v2, v3, v4 = grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]
            f = bm.faces.new((v1, v4, v3, v2))
            if mats:
                cx = (ix + 0.5) / segs_x - 0.5
                cz = (iz + 0.5) / segs_z - 0.5
                idx = color_fn(cx, cz) if color_fn else 0
                f.material_index = max(0, min(len(mats) - 1, idx))
    # an open sheet has no inside: the ground must face the sky, or it is culled
    bm.normal_update()
    down = [f for f in bm.faces if f.normal.z < 0]
    if down:
        bmesh.ops.reverse_faces(bm, faces=down)
    return bm


# ---------------------------------------------------------------------------
# object creation
# ---------------------------------------------------------------------------


def make_mesh(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False, parent=None, normals="angle"):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    # how export_glb shades it: "soft" = area-weighted, "angle" = split at 42°, "flat"
    ob["normals"] = normals
    bpy.context.collection.objects.link(ob)
    ob.location = G(*loc)
    ob.rotation_euler = Euler(Grot(*rot), "XYZ")
    ob.scale = (scale[0], scale[2], scale[1])
    if material:
        ob.data.materials.append(material)
    if parent is not None:
        ob.parent = parent
    return ob


def make_mesh_multi(name, bm, materials, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False, parent=None, normals="soft"):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    # how export_glb shades it: "soft" = area-weighted, "angle" = split at 42°, "flat"
    ob["normals"] = normals
    bpy.context.collection.objects.link(ob)
    ob.location = G(*loc)
    ob.rotation_euler = Euler(Grot(*rot), "XYZ")
    ob.scale = (scale[0], scale[2], scale[1])
    for m in materials:
        ob.data.materials.append(m)
    if parent is not None:
        ob.parent = parent
    return ob


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ob)
    ob.empty_display_size = 0.2
    ob.location = G(*loc)
    ob.rotation_euler = Euler(Grot(*rot), "XYZ")
    if parent is not None:
        ob.parent = parent
    return ob


def box(name, dims, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, smooth=False, parent=None):
    return make_mesh(name, bm_box(dims[0], dims[1], dims[2], bevel), material, loc, rot, parent=parent, normals="soft")


def cyl(name, r_top, r_bot, height, material, loc=(0, 0, 0), rot=(0, 0, 0), segs=12, smooth=False, parent=None):
    faceted = not smooth and segs <= 8 and max(r_top, r_bot) > _style["tol"] * 40
    bm = bm_cyl(r_top, r_bot, height, segs, faceted=faceted)
    if re.search(r"Sleeve|Forearm|Arm|Shin|Thigh|Leg", name) and _style["ao"] < 0.6:
        for f in (-0.3, 0.0, 0.3):  # rings that carry the baked shade along the limb
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, f * height), plane_no=(0, 0, 1))
    return make_mesh(name, bm, material, loc, rot, parent=parent, normals="flat" if faceted else "angle")


_ROUGH = (
    (r"Rock|Stone|Boulder|Rubble|Shard|Rim\d|Debris", 0.16),
    (r"Leaf|Canopy|Foliage|Crown|Bush|Shrub|Hedge|Tree|Moss", 0.13),
    (r"Cloud|Puff|Smoke|Hay|Foam", 0.10),
)


def sphere(name, rx, ry, rz, material, loc=(0, 0, 0), rot=(0, 0, 0), segs=12, rings=8, ico=False, subdiv=1, smooth=False, parent=None):
    rough = 0.0
    if max(rx, ry, rz) > 0.1:
        rough = next((k for pattern, k in _ROUGH if re.search(pattern, name)), 0.0)
    if "Puff" in name and _style["tol"] < 0.002:
        rough = 0.0  # sleeve puffs are cloth, not clouds
    if ico or rough:
        bm = bm_ico(1.0, subdiv, (rx, ry, rz), rough, _hash(name) * 40)
    else:
        bm = bm_sphere(rx, ry, rz, segs, rings)
    return make_mesh(name, bm, material, loc, rot, parent=parent, normals="soft")


def torus(name, major_r, minor_r, material, loc=(0, 0, 0), rot=(0, 0, 0), major_seg=20, minor_seg=6, arc=math.tau, parent=None, smooth=False):
    return make_mesh(name, bm_torus(major_r, minor_r, major_seg, minor_seg, arc), material, loc, rot, smooth=smooth, parent=parent)


def plane(name, wx, dz, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    return make_mesh(name, bm_plane(wx, dz), material, loc, rot, parent=parent)


def cone(name, radius, height, material, loc=(0, 0, 0), rot=(0, 0, 0), segs=10, parent=None, smooth=False):
    faceted = segs <= 6 and radius > 0.6
    bm = bm_cyl(0.0, radius, height, segs, faceted=faceted)
    return make_mesh(name, bm, material, loc, rot, parent=parent, normals="flat" if faceted else "angle")


def bm_star(points, r_outer, r_inner, thickness, inner_shift=0.0):
    """Cut n-pointed star in the authored XY plane: ridges rise to the centre."""
    bm = bmesh.new()
    front, back = [], []
    total = points * 2
    edge = thickness * 0.22
    for i in range(total):
        a = (i / total) * math.tau + math.pi / 2
        r = r_outer if i % 2 == 0 else r_inner
        x = math.cos(a) * r + (inner_shift if i % 2 == 0 else 0.0)
        y = math.sin(a) * r
        front.append(bm.verts.new(G(x, y, edge)))
        back.append(bm.verts.new(G(x, y, -edge)))
    dome = max(thickness * 0.9, r_inner * 0.35)
    cf = bm.verts.new(G(inner_shift * 0.3, 0, dome))
    cb = bm.verts.new(G(inner_shift * 0.3, 0, -dome))
    for i in range(total):
        j = (i + 1) % total
        bm.faces.new((cf, front[i], front[j]))
        bm.faces.new((cb, back[j], back[i]))
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def star(name, points, r_outer, r_inner, thickness, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False):
    return make_mesh(name, bm_star(points, r_outer, r_inner, thickness), material, loc, rot, parent=parent, normals="flat")


def bm_leaf(length, width, thickness, tip=0.35, bend=0.07):
    """Leaf / feather pointing +Y: domed blade with a midrib and a soft bend."""
    bm = bmesh.new()
    small = length < _style["tol"] * 220
    rows = 6 if small else 10
    cols = 4 if small else 6
    grid_f, grid_b = [], []
    for i in range(rows + 1):
        t = i / rows
        # half width: quick swell, long taper to the tip
        w = width * 0.5 * (math.sin(math.pi * min(1.0, t / (tip * 2)) / 2) if t < tip else
                           math.cos(math.pi / 2 * ((t - tip) / (1 - tip)) ** 1.35))
        w = max(w, width * (0.10 if i == 0 else 0.015))
        z0 = -bend * length * (t * t)
        rowf, rowb = [], []
        for j in range(cols + 1):
            u = j / cols * 2 - 1
            dome = (1 - u * u) * thickness * 0.55
            rib = thickness * 0.4 * max(0.0, 1 - abs(u) * cols / 2) * (1 - t * 0.8)
            cup = -abs(u) ** 1.5 * w * 0.16
            p = (u * w, t * length, z0 + cup)
            rowf.append(bm.verts.new(G(p[0], p[1], p[2] + dome + rib + thickness * 0.05)))
            rowb.append(bm.verts.new(G(p[0], p[1], p[2] - dome * 0.6 - thickness * 0.05)))
        grid_f.append(rowf)
        grid_b.append(rowb)
    for i in range(rows):
        for j in range(cols):
            bm.faces.new((grid_f[i][j], grid_f[i][j + 1], grid_f[i + 1][j + 1], grid_f[i + 1][j]))
            bm.faces.new((grid_b[i][j], grid_b[i + 1][j], grid_b[i + 1][j + 1], grid_b[i][j + 1]))
        for j in (0, cols):
            bm.faces.new((grid_f[i][j], grid_f[i + 1][j], grid_b[i + 1][j], grid_b[i][j]))
    for i in (0, rows):
        for j in range(cols):
            bm.faces.new((grid_f[i][j], grid_f[i][j + 1], grid_b[i][j + 1], grid_b[i][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def leaf(name, length, width, thickness, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False, bend=0.07):
    return make_mesh(name, bm_leaf(length, width, thickness, bend=bend), material, loc, rot, parent=parent, normals="angle")


def crescent(name, outer_r, inner_r, thickness, material, loc=(0, 0, 0), rot=(0, 0, 0), arc_start=-2.2, arc_end=2.2, segs=14, parent=None, smooth=False):
    """Crescent moon in the authored XY plane: oval section tapering to the horns."""
    segs = max(segs * 2, 28)
    ring = 14
    mid = (outer_r + inner_r) / 2
    half = (outer_r - inner_r) / 2
    bm = bmesh.new()
    loops = []
    for i in range(segs + 1):
        t = i / segs
        a = arc_start + (arc_end - arc_start) * t
        taper = max(0.05, math.sin(math.pi * t) ** 0.55)
        # horns hug the outer circle, like a real moon
        c = mid + half * (1 - taper) * 0.75
        row = []
        for j in range(ring):
            b = math.tau * j / ring
            r = c + half * taper * math.cos(b)
            z = thickness / 2 * taper * math.sin(b)
            row.append(bm.verts.new(G(math.cos(a) * r, math.sin(a) * r, z)))
        loops.append(row)
    for i in range(segs):
        for j in range(ring):
            k = (j + 1) % ring
            bm.faces.new((loops[i][j], loops[i + 1][j], loops[i + 1][k], loops[i][k]))
    bm.faces.new(loops[0])
    bm.faces.new(list(reversed(loops[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material, loc, rot, parent=parent, normals="soft")


# ---------------------------------------------------------------------------
# sculpting helpers: swept tubes, cloth, organic fusion
# ---------------------------------------------------------------------------


def _spline(pts, values, steps):
    """Catmull-Rom resampling of 3D points with a value (radius) each."""
    out = []
    n = len(pts)
    for s in range(steps + 1):
        f = s / steps * (n - 1)
        i = min(int(f), n - 2)
        t = f - i
        p = [Vector(pts[max(0, min(n - 1, i + k))]) for k in (-1, 0, 1, 2)]
        c = 0.5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t
                   + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3)
        ease = t * t * (3 - 2 * t)
        out.append((c, values[i] * (1 - ease) + values[i + 1] * ease))
    return out


def tube(name, pts, radii, material, parent=None, steps=None, ring=None, flat=1.0):
    """Tapered tube swept along authored points; `flat` squashes the section."""
    steps = steps or max(6, (len(pts) - 1) * 6)
    ring = ring or max(6, min(16, _segs(max(radii), 8)))
    path = _spline(pts, radii, steps)
    bm = bmesh.new()
    rows = []
    side = None
    for i, (c, r) in enumerate(path):
        ahead = path[min(i + 1, steps)][0] - path[max(i - 1, 0)][0]
        d = ahead.normalized() if ahead.length > 1e-9 else Vector((0, 1, 0))
        if side is None:
            side = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))).normalized()
        else:
            side = (side - d * side.dot(d)).normalized()
        up = d.cross(side)
        row = []
        for j in range(ring):
            b = math.tau * j / ring
            p = c + side * (math.cos(b) * r) + up * (math.sin(b) * r * flat)
            row.append(bm.verts.new(G(p.x, p.y, p.z)))
        rows.append(row)
    for i in range(steps):
        for j in range(ring):
            k = (j + 1) % ring
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k]))
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material, parent=parent, normals="angle")


def _fold(theta, folds, seed):
    """Drapery profile: rounded crests, tighter valleys, no two alike."""
    a = theta * folds + 0.55 * math.sin(theta * 2 + seed) + seed
    crest = 0.5 + 0.5 * math.cos(a)
    return crest ** 0.7 * 2 - 1 + 0.28 * math.sin(theta * (folds * 2 + 1) + seed * 2.3)


def drape(name, profile, material, folds=11, depth=0.03, seed=1.0, trim=None, trim_rows=1, squash=1.0, parent=None, loc=(0, 0, 0), jag=0.0):
    """Robe / skirt: lathe of (y, radius) from top to bottom with growing folds."""
    ring = 72 if _style["tol"] < 0.002 else 48
    sub = 4
    pts = _spline([(p[1], p[0], 0) for p in profile], [0] * len(profile), (len(profile) - 1) * sub)
    rows = [(c.x, c.y) for c, _ in pts]
    top, bottom = rows[0][1], rows[-1][1]
    bm = bmesh.new()
    grid = []
    for i, (r, y) in enumerate(rows):
        w = max(0.0, min(1.0, (top - y) / max(1e-6, top - bottom)))
        line = []
        for j in range(ring):
            th = math.tau * j / ring
            f = _fold(th, folds, seed)
            rr = r + depth * f * (0.12 + 0.88 * w ** 0.8)
            yy = y
            if jag and i == len(rows) - 1:
                yy += jag * (0.5 + 0.5 * math.sin(th * 9 + seed * 5) * math.cos(th * 5 + seed))
            line.append(bm.verts.new(G(math.sin(th) * rr, yy, math.cos(th) * rr * squash)))
        grid.append(line)
    # turn the hem inwards so the cloth has a visible thickness
    lining = []
    for v in grid[-1]:
        lining.append(bm.verts.new((v.co.x * 0.93, v.co.y * 0.93, v.co.z + 0.012)))
    deep = [bm.verts.new((v.co.x * 0.8, v.co.y * 0.8, v.co.z + (top - bottom) * 0.35)) for v in grid[-1]]
    grid += [lining, deep]
    body = len(rows) - 1
    for i in range(len(grid) - 1):
        for j in range(ring):
            k = (j + 1) % ring
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][k], grid[i][k]))
            if trim and body - trim_rows <= i <= body:
                f.material_index = 1
    bm.faces.new(grid[0])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh_multi(name, bm, [material] + ([trim] if trim else []), loc=loc, parent=parent, normals="soft")


def cape(name, width_top, width_bottom, length, material, parent=None, loc=(0, 0, 0), folds=5, depth=0.035, wrap=0.10, flare=0.16, trim=None, jag=0.0, seed=1.0, thickness=0.014):
    """Hanging cloak: hugs the shoulders, falls backwards, folds deepen downwards."""
    nu, nv = 40, 18
    bm = bmesh.new()
    grid = []
    for i in range(nv + 1):
        v = i / nv
        half = (width_top * (1 - v) + width_bottom * v) / 2 * (1 + 0.05 * math.sin(v * math.pi))
        line = []
        for j in range(nu + 1):
            u = j / nu * 2 - 1
            f = _fold(u * math.pi, folds, seed) * (0.15 + 0.85 * v)
            x = u * half
            z = wrap * (u * u) * (1.15 - 0.6 * v) - flare * (v ** 1.25) - depth * f
            y = -length * v - 0.03 * length * (u * u) * v
            if jag and v > 0.6:
                tear = 0.5 + 0.5 * math.sin(u * 9.0 + seed * 4) * math.cos(u * 5.3 + seed)
                y += jag * length * tear * ((v - 0.6) / 0.4) ** 1.5
            line.append(bm.verts.new(G(x, y, z)))
        grid.append(line)
    for i in range(nv):
        for j in range(nu):
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
            if trim and (i == nv - 1 or j in (0, nu - 1)):
                f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    return make_mesh_multi(name, bm, [material] + ([trim] if trim else []), loc=loc, parent=parent, normals="soft")


def ribbon(name, pts, width, material, parent=None, thickness=0.02, trim=None, taper=1.0):
    """Band of cloth following authored points, its width along X."""
    path = _spline(pts, [1.0] * len(pts), max(8, (len(pts) - 1) * 6))
    n = len(path) - 1
    xs = (-1.0, -0.8, 0.0, 0.8, 1.0)
    bm = bmesh.new()
    rows = []
    for i, (c, _) in enumerate(path):
        half = width / 2 * (1 + (taper - 1) * i / n)
        rows.append([bm.verts.new(G(c.x + x * half, c.y, c.z - abs(x) ** 2 * width * 0.05)) for x in xs])
    for i in range(n):
        for j in range(len(xs) - 1):
            f = bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
            if trim and (j in (0, len(xs) - 2) or i in (0, n - 1)):
                f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    return make_mesh_multi(name, bm, [material] + ([trim] if trim else []), parent=parent, normals="angle")


def sheet(name, rows, material, thickness=0.02, parent=None, normals="angle"):
    """Solid panel through a grid of authored points (hull strakes, canopy gores, flaps)."""
    bm = bmesh.new()
    grid = [[bm.verts.new(G(*q)) for q in row] for row in rows]
    for a, b in zip(grid, grid[1:]):
        for j in range(len(a) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material, parent=parent, normals=normals)


def wrap(pattern, radius, front):
    """Rolls flat labels modelled at z=front around an upright vessel of that radius."""
    for o in find(pattern):
        me = o.data.copy()
        me.transform(o.matrix_basis)
        o.matrix_basis = Matrix.Identity(4)
        bm = bmesh.new()
        bm.from_mesh(me)
        for _ in range(3):
            wide = [e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > radius * 0.16]
            if not wide:
                break
            bmesh.ops.subdivide_edges(bm, edges=wide, cuts=1)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        for v in bm.verts:
            a = v.co.x / radius
            r = radius + (-v.co.y - front)
            v.co.x, v.co.y = math.sin(a) * r, -math.cos(a) * r
        bm.to_mesh(me)
        bm.free()
        o.data = me


def rough(pattern, amp, size, cuts=1):
    """Weathers rocks and carved stones with two octaves of noise."""
    for o in find(pattern):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for _ in range(cuts):
            bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > size * 0.45], cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.normal_update()
        seed = o.location * 3.7
        shift = {}
        for v in bm.verts:
            q = v.co / size + seed
            shift[v] = v.normal * amp * (noise.noise(q) + 0.45 * noise.noise(q * 2.3))
        for v, d in shift.items():
            v.co += d
        bm.to_mesh(o.data)
        bm.free()


def foliate(pattern, density, size, limit=420):
    """Covers canopy blobs with small folded leaves; the blob stays as the shaded core."""
    for n, o in enumerate(find(pattern)):
        rx, ry, rz = (max(1e-3, d / 2) for d in o.dimensions)
        centre = o.matrix_world.translation if o.parent else o.location
        count = min(limit, int(density * (rx * ry * rz) ** (2 / 3) * 12.6))
        bm = bmesh.new()
        for i in range(count):
            u = 1 - 1.75 * (i + 0.5) / count  # skip the hidden underside
            a = i * 2.399963 + n
            r = math.sqrt(max(0.0, 1 - u * u))
            d = Vector((math.cos(a) * r, math.sin(a) * r, u))
            at = Vector((d.x * rx, d.y * ry, d.z * rz)) * (0.97 + 0.07 * _hash(f"{n}.{i}"))
            out = Vector((d.x / rx, d.y / ry, d.z / rz)).normalized()
            side = out.cross(Vector((0, 0, 1)))
            side = side.normalized() if side.length > 0.1 else Vector((1, 0, 0))
            down = side.cross(out)
            spin = (_hash(f"{i}/{n}") - 0.5) * 2.4
            along = side * math.sin(spin) + down * math.cos(spin)
            tip = (along + out * 0.55).normalized()
            wide = tip.cross(out).normalized()
            k = size * (0.7 + 0.6 * _hash(f"{n}-{i}"))
            at = Vector(centre) + at
            q = [at - tip * k * 0.4, at + wide * k * 0.36 + out * k * 0.14, at + tip * k * 0.8, at - wide * k * 0.36 + out * k * 0.14]
            vs = [bm.verts.new(c) for c in q]
            f = bm.faces.new(vs)
            f.normal_update()
            if f.normal.dot(out) < 0:
                f.normal_flip()
        ob = make_mesh(f"{o.name}_Leaves", bm, o.data.materials[0], parent=None, normals="soft")
        ob.name = f"{o.name}_Leaves"


def tufts(pattern, blades=6, spread=0.55):
    """Turns single grass cones into tufts of bent blades."""
    for n, o in enumerate(find(pattern)):
        h = o.dimensions.z
        foot = o.location - Vector((0, 0, h / 2))
        material = o.data.materials[0]
        name = o.name
        bpy.data.objects.remove(o, do_unlink=True)
        bm = bmesh.new()
        for i in range(blades):
            a = i * 2.4 + n
            tall = h * (0.7 + 0.6 * _hash(f"{n}:{i}"))
            d = Vector((math.cos(a), math.sin(a), 0))
            w = Vector((-d.y, d.x, 0)) * h * 0.06
            low = foot + d * h * 0.1
            mid = low + d * tall * spread * 0.3 + Vector((0, 0, tall * 0.6))
            top = low + d * tall * spread * 0.9 + Vector((0, 0, tall))
            for flip in (1, -1):
                v = [bm.verts.new(c) for c in (low - w * flip, low + w * flip, mid + w * 0.8 * flip, mid - w * 0.8 * flip, top)]
                bm.faces.new((v[0], v[1], v[2], v[3]))
                bm.faces.new((v[3], v[2], v[4]))
        make_mesh(name, bm, material, normals="soft")


def find(pattern):
    return [o for o in bpy.data.objects if re.search(pattern, o.name)]


def drop(pattern):
    """Remove superseded parts."""
    for o in find(pattern):
        bpy.data.objects.remove(o, do_unlink=True)


def fuse(name, pattern, voxel=0.011, smooth=4, tris=5000, tints=(), material=None):
    """Melt every matching primitive into one continuous sculpted surface.

    tints: (pattern, colour, reach) - parts whose colour is kept as a soft
    vertex-colour stain on the fused skin (blushed cheeks, darker muzzles).
    """
    parts = [o for o in find(pattern) if o.type == "MESH"]
    if not parts:
        raise RuntimeError(f"fuse({name}): nothing matches {pattern}")
    bpy.context.view_layer.update()
    parent = parts[0].parent
    inv = parent.matrix_world.inverted() if parent else Matrix.Identity(4)
    material = material or parts[0].data.materials[0]
    base = json.loads(material["gltf"])["color"]
    stains = []
    for pat, colour, reach in tints:
        ratio = [min(1.0, c / max(1e-3, b)) for c, b in zip(hexrgb(colour)[:3], base)]
        for o in parts:
            if re.search(pat, o.name):
                m = inv @ o.matrix_world
                size = max(o.dimensions) / 2 * reach
                stains.append((m.translation.copy(), size, ratio))
    bm = bmesh.new()
    for o in parts:
        me = o.data.copy()
        me.transform(inv @ o.matrix_world)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new("melt", "REMESH")
    mod.mode = "VOXEL"
    mod.voxel_size = voxel
    if smooth:
        mod = ob.modifiers.new("relax", "SMOOTH")
        mod.factor = 0.5
        mod.iterations = smooth
    dg = bpy.context.evaluated_depsgraph_get()
    count = sum(len(p.vertices) - 2 for p in ob.evaluated_get(dg).to_mesh().polygons)
    if count > tris:
        mod = ob.modifiers.new("thin", "DECIMATE")
        mod.ratio = tris / count
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    final = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = final
    final.name = name
    final.materials.clear()
    final.materials.append(material)
    if stains:
        attr = final.attributes.new("tint", "FLOAT_COLOR", "POINT")
        for i, v in enumerate(final.vertices):
            col = [1.0, 1.0, 1.0]
            for centre, size, ratio in stains:
                d = (v.co - centre).length / max(1e-6, size)
                w = 0.62 * max(0.0, 1 - d * d) ** 1.2
                col = [c * (1 - w + w * r) for c, r in zip(col, ratio)]
            attr.data[i].color = (*col, 1.0)
    ob["normals"] = "soft"
    for o in parts:
        bpy.data.objects.remove(o, do_unlink=True)
    if parent is not None:
        ob.parent = parent
    ob.name = name
    return ob


# ---------------------------------------------------------------------------
# export: static parts merged per pivot and material, baked occlusion, metre UVs
# ---------------------------------------------------------------------------

# Parts the runtime animates or looks up by name keep their own node.
KEEP = re.compile(
    r"_(EyeWhite|Eye|Iris|Pupil|EyeGlint|Eyelid|Brow)-?1$|^Dim_(Eye(Glow|Iris|Pupil|Spark|LowerLid|BrowRidge)|MouthGlow|LowerJaw)$"
    r"|_(Mouth|Smile|LowerLip|MoonBrow)$|(Barattolo|Ampolla)_Core$|^Shore_Stack(Band)?6$|Carro_Wheel[LR]$|Barca_Oar[LR]$"
)

LIMB = re.compile(r"(Arm|Leg|Wing)[LR]\d?$|_(Cape|Tail)$|Oar[LR]$|Wheel[LR]$")

UV_SCALE = 256.0  # texcoords are signed shorts: metres * 256 (see surfaces.ts)
_TO_GLTF = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def _trs(m):
    t, q, s = (_TO_GLTF @ m @ _TO_GLTF.inverted()).decompose()
    return {"translation": list(t), "rotation": [q.x, q.y, q.z, q.w], "scale": list(s)}


def _part(ob):
    """Corner-level arrays of one object in its local frame, plus per-vertex data."""
    me = ob.data
    mode = ob.get("normals", "angle")
    nv, nl, np_ = len(me.vertices), len(me.loops), len(me.polygons)
    co = np.empty(nv * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    pn = np.empty(np_ * 3)
    me.polygons.foreach_get("normal", pn)
    pn = pn.reshape(-1, 3)
    area = np.empty(np_)
    me.polygons.foreach_get("area", area)
    total = np.empty(np_, dtype=np.int64)
    me.polygons.foreach_get("loop_total", total)
    mi = np.empty(np_, dtype=np.int64)
    me.polygons.foreach_get("material_index", mi)
    lv = np.empty(nl, dtype=np.int64)
    me.loops.foreach_get("vertex_index", lv)
    lp = np.repeat(np.arange(np_), total)
    vn = np.zeros((nv, 3))
    np.add.at(vn, lv, pn[lp] * area[lp][:, None])
    vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-12)[:, None]
    if mode == "soft":
        ln = vn[lv]
    elif mode == "flat":
        ln = pn[lp]
    else:
        me.polygons.foreach_set("use_smooth", np.ones(np_, dtype=bool))
        me.set_sharp_from_angle(angle=math.radians(42))
        ln = np.empty(nl * 3)
        me.corner_normals.foreach_get("vector", ln)
        ln = ln.reshape(-1, 3)
    # box projection in metres, grain (U) along the longest side of the part
    scaled = co * np.abs(np.array(ob.scale))
    ext = scaled.max(0) - scaled.min(0) if nv else np.ones(3)
    long_axis = int(np.argmax(ext * np.array([1.0, 1.0, 1.02])))
    dom = np.argmax(np.abs(pn), axis=1)[lp]
    u_axis = np.where(dom == long_axis, (long_axis + 1) % 3, long_axis)
    v_axis = 3 - dom - u_axis
    offset = _hash(ob.name) * 7.0
    uv = np.stack([scaled[lv, u_axis] + offset, scaled[lv, v_axis] + offset * 1.7], axis=1)
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get("loops", tri)
    tint = np.ones((nv, 3))
    if "tint" in me.attributes:
        raw = np.empty(nv * 4)
        me.attributes["tint"].data.foreach_get("color", raw)
        tint = raw.reshape(-1, 4)[:, :3]
    return {"co": co, "vn": vn, "lv": lv, "ln": ln, "uv": uv, "tri": tri.reshape(-1, 3), "mi": mi[lp], "tint": tint}


def _occlusion(points, normals, tree):
    """Hemisphere occlusion per vertex; buried vertices borrow a neutral value."""
    reach = _style["ao"]
    rays = []
    count = 18
    for i in range(count):
        u = (i + 0.5) / count
        a = i * 2.399963
        r = math.sqrt(u)
        rays.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
    out = np.ones(len(points))
    buried = np.zeros(len(points), dtype=bool)
    eps = reach * 0.012
    for i, (p, n) in enumerate(zip(points, normals)):
        n = Vector(n)
        if n.length < 0.5:
            continue
        t = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized()
        b = n.cross(t)
        start = Vector(p) + n * eps
        shade = 0.0
        inside = 0
        for x, y, z in rays:
            d = t * x + b * y + n * z
            loc, nor, idx, dist = tree.ray_cast(start, d, reach)
            if loc is None:
                continue
            if nor.dot(d) > 0:
                inside += 1
            else:
                shade += 1.0 - 0.65 * dist / reach
        if inside > count * 0.4:
            buried[i] = True
        else:
            out[i] = 1.0 - _style["ao_strength"] * min(1.0, shade / count) ** 0.9
    out[buried] = np.nan
    return out


def export_glb(filename, out_path):
    """Write a compact GLB (KHR_mesh_quantization) from the current scene."""
    bpy.context.view_layer.update()
    path = os.path.join(out_path, filename)
    os.makedirs(out_path, exist_ok=True)
    objects = [o for o in bpy.data.objects if o.type in ("MESH", "EMPTY")]
    meshes = [o for o in objects if o.type == "MESH"]

    def owner(ob):
        node = ob
        while node is not None and node.type == "MESH" and not KEEP.search(node.name):
            node = node.parent
        return node

    for o in meshes:
        if not o.data.materials:
            raise RuntimeError(f"{filename}: {o.name} has no material")
    parts = {o: _part(o) for o in meshes}

    # --- occlusion against every opaque, unlit surface of the model
    # Limbs, wings and cloaks move away from the body: shading each of them only
    # against itself avoids dark stains when an arm is raised.
    def rig(ob):
        node = ob.parent
        while node is not None:
            if node.type == "EMPTY" and LIMB.search(node.name):
                return node
            node = node.parent
        return None

    soup = {}
    for o in meshes:
        info = json.loads(o.data.materials[0]["gltf"])
        if info["color"][3] < 1 or (info["emit"] and info["strength"] >= 0.8):
            continue
        p = parts[o]
        m = np.array(o.matrix_world)
        bag = soup.setdefault(rig(o), {"v": [], "t": [], "n": 0})
        bag["v"].append(p["co"] @ m[:3, :3].T + m[:3, 3])
        bag["t"].append(p["lv"][p["tri"]] + bag["n"])
        bag["n"] += len(p["co"])
    trees = {k: BVHTree.FromPolygons(np.concatenate(b["v"]).tolist(), np.concatenate(b["t"]).tolist()) for k, b in soup.items()}
    for o in meshes:
        tree = trees.get(rig(o))
        p = parts[o]
        info = json.loads(o.data.materials[0]["gltf"])
        m = np.array(o.matrix_world)
        if tree is None or (info["emit"] and info["strength"] >= 0.8) or info["color"][3] < 1:
            ao = np.ones(len(p["co"]))
        else:
            nm = np.linalg.inv(m[:3, :3]).T
            wn = p["vn"] @ nm.T
            wn /= np.maximum(np.linalg.norm(wn, axis=1), 1e-12)[:, None]
            ao = _occlusion((p["co"] @ m[:3, :3].T + m[:3, 3]).tolist(), wn.tolist(), tree)
            seen = ~np.isnan(ao)
            # long shapes only have vertices at their hidden ends: when nearly all
            # are buried the visible middle must not inherit their darkness
            ao[~seen] = ao[seen].mean() * 0.85 if seen.mean() > 0.2 else 0.94
        # each plank, page or stone gets its own slight value shift
        spread = {"wood": 0.16, "stone": 0.12, "paper": 0.07, "foliage": 0.14, "leather": 0.08}.get(info["surf"], 0.0)
        shift = 1.0 - spread * _hash(o.name)
        # shadowed creases go slightly cool, never grey
        col = p["tint"] * (ao * shift)[:, None] ** np.array([1.06, 1.0, 0.9])
        p["col"] = np.clip(col, 0, 1)

    # --- gather corners per (node, material)
    groups = {}
    for o in meshes:
        own = owner(o)
        rel = Matrix.Identity(4) if own is o else (own.matrix_world.inverted() if own else Matrix.Identity(4)) @ o.matrix_world
        m = np.array(_TO_GLTF @ rel)
        p = parts[o]
        pos = p["co"] @ m[:3, :3].T + m[:3, 3]
        nor = p["ln"] @ np.linalg.inv(m[:3, :3])
        nor /= np.maximum(np.linalg.norm(nor, axis=1), 1e-12)[:, None]
        tri = p["tri"]
        if np.linalg.det(m[:3, :3]) < 0:
            tri = tri[:, ::-1]
        for k, material in enumerate(o.data.materials):
            sel = tri[p["mi"][tri[:, 0]] == k].reshape(-1)
            if len(sel) == 0:
                continue
            groups.setdefault(own, {}).setdefault(material, []).append(
                (pos[p["lv"][sel]], nor[sel], p["uv"][sel], p["col"][p["lv"][sel]]))

    doc = {
        "asset": {"version": "2.0", "generator": "L'inventario della luna - blender/common.py"},
        "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "materials": [],
        "accessors": [], "bufferViews": [],
        "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
    }
    blob = bytearray()

    def accessor(arr, ctype, kind, normalized=False, target=34962, stride=None, bounds=False):
        while len(blob) % 4:
            blob.append(0)
        view = {"buffer": 0, "byteOffset": len(blob), "byteLength": arr.nbytes, "target": target}
        if stride:
            view["byteStride"] = stride
        blob.extend(arr.tobytes())
        doc["bufferViews"].append(view)
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[kind]
        acc = {"bufferView": len(doc["bufferViews"]) - 1, "componentType": ctype, "count": len(arr) if arr.ndim > 1 else arr.size, "type": kind}
        if normalized:
            acc["normalized"] = True
        if bounds:
            acc["min"] = arr[:, :width].min(0).tolist()
            acc["max"] = arr[:, :width].max(0).tolist()
        doc["accessors"].append(acc)
        return len(doc["accessors"]) - 1

    mat_index = {}

    def material_id(m):
        if m.name in mat_index:
            return mat_index[m.name]
        info = json.loads(m["gltf"])
        entry = {
            "name": m.name,
            "pbrMetallicRoughness": {"baseColorFactor": info["color"], "roughnessFactor": info["rough"], "metallicFactor": info["metal"]},
            "extras": {"surf": info["surf"]},
        }
        if info["color"][3] < 1:
            entry["alphaMode"] = "BLEND"
        if info["emit"]:
            k = info["strength"]
            entry["emissiveFactor"] = [min(1.0, c * min(1.0, k)) for c in info["emit"]]
            if k > 1:
                entry["extensions"] = {"KHR_materials_emissive_strength": {"emissiveStrength": k}}
                if "KHR_materials_emissive_strength" not in doc["extensionsUsed"]:
                    doc["extensionsUsed"].append("KHR_materials_emissive_strength")
        doc["materials"].append(entry)
        mat_index[m.name] = len(doc["materials"]) - 1
        return mat_index[m.name]

    stats = [0, 0, 0]

    def mesh_id(label, by_material, quantize):
        """Returns (mesh index, node transform undoing the quantisation or None)."""
        everything = np.concatenate([c[0] for lst in by_material.values() for c in lst])
        lo, hi = everything.min(0), everything.max(0)
        centre = (lo + hi) / 2
        half = float((hi - lo).max() / 2) or 1.0
        quantize = quantize and half < 24
        prims = []
        for m, chunks in by_material.items():
            pos, nor, uv, col = (np.concatenate([c[k] for c in chunks]) for k in range(4))
            n = len(pos)
            if quantize:
                qp = np.zeros((n, 4), dtype=np.int16)
                qp[:, :3] = np.round((pos - centre) / half * 32767)
            else:
                qp = pos.astype(np.float32)
            qn = np.zeros((n, 4), dtype=np.int8)
            qn[:, :3] = np.round(np.clip(nor, -1, 1) * 127)
            qt = np.round(np.clip(uv * UV_SCALE, -32767, 32767)).astype(np.int16)
            qc = np.full((n, 4), 255, dtype=np.uint8)
            qc[:, :3] = np.round(col * 255)
            row = np.concatenate([a.view(np.uint8).reshape(n, -1) for a in (qp, qn, qt, qc)], axis=1)
            _, first, inverse = np.unique(np.ascontiguousarray(row).view(f"V{row.shape[1]}").ravel(), return_index=True, return_inverse=True)
            order = np.argsort(first)
            rank = np.empty_like(order)
            rank[order] = np.arange(len(order))
            keep = first[order]
            idx = rank[inverse.ravel()].reshape(-1, 3)
            idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])].reshape(-1)
            attrs = {
                "POSITION": accessor(qp[keep], 5122, "VEC3", True, stride=8, bounds=True) if quantize else accessor(qp[keep], 5126, "VEC3", bounds=True),
                "NORMAL": accessor(qn[keep], 5120, "VEC3", True, stride=4),
                "TEXCOORD_0": accessor(qt[keep], 5122, "VEC2"),
                "COLOR_0": accessor(qc[keep], 5121, "VEC4", True),
            }
            wide = len(keep) > 65535
            indices = accessor(idx.astype(np.uint32 if wide else np.uint16), 5125 if wide else 5123, "SCALAR", target=34963)
            prims.append({"attributes": attrs, "indices": indices, "material": material_id(m)})
            stats[0] += len(idx) // 3
            stats[1] += len(keep)
            stats[2] += 1
        doc["meshes"].append({"name": label, "primitives": prims})
        fix = {"translation": centre.tolist(), "scale": [half] * 3} if quantize else None
        return len(doc["meshes"]) - 1, fix

    # --- nodes
    nodes = [o for o in objects if o.type == "EMPTY" or KEEP.search(o.name)]
    index = {o: i for i, o in enumerate(nodes)}
    doc["nodes"] = [{} for _ in nodes]
    for o in nodes:
        up = o.parent
        while up is not None and up not in index:
            up = up.parent
        local = (up.matrix_world.inverted() if up else Matrix.Identity(4)) @ o.matrix_world
        doc["nodes"][index[o]].update(name=o.name, **_trs(local))
        if up is None:
            doc["scenes"][0]["nodes"].append(index[o])
        else:
            doc["nodes"][index[up]].setdefault("children", []).append(index[o])
    stem = os.path.splitext(filename)[0]
    for own, by_material in groups.items():
        if own is not None and own.type == "MESH":
            doc["nodes"][index[own]]["mesh"] = mesh_id(own.name, by_material, False)[0]
            continue
        label = f"{own.name}__static" if own else f"{stem}__static"
        mid, fix = mesh_id(label, by_material, True)
        doc["nodes"].append({"name": label, "mesh": mid, **(fix or {})})
        child = len(doc["nodes"]) - 1
        if own is None:
            doc["scenes"][0]["nodes"].append(child)
        else:
            doc["nodes"][index[own]].setdefault("children", []).append(child)

    while len(blob) % 4:
        blob.append(0)
    doc["buffers"] = [{"byteLength": len(blob)}]
    head = json.dumps(doc, separators=(",", ":"), default=float).encode()
    head += b" " * (-len(head) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(head) + len(blob)))
        f.write(struct.pack("<II", len(head), 0x4E4F534A) + head)
        f.write(struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
    print(f"[glb] {filename}: {os.path.getsize(path) / 1024:.1f} KB, {stats[0]} tris, {stats[1]} verts, {stats[2]} draws")
    return path
