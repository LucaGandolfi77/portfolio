"""Shared helpers for the SCIA DI FUOCO Blender scripts (headless, see scripts in this folder).

Everything is authored in GAME axes (x = port, y = up, z = bow) and converted with `at()` to Blender's
Z-up, so the glTF export (+Y up) lands exactly where three.js expects it: bow along +Z, waterline y = 0.

Look: one texture atlas (1024², 4 x 4 swatches) + one packed ORM map with the same layout
(R = occlusion, G = roughness, B = metallic). Ambient occlusion of the whole model is baked into
vertex colours (COLOR_0), so the game needs no shadow map on the ships themselves.
"""
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau
ATLAS_SIZE = 1024
GRID = 4
CELL = ATLAS_SIZE // GRID
TILE_METRES = 9.0   # one swatch covers about this many metres

# name: (cell index, sRGB colour, roughness, metallic, pattern)
SWATCHES = {
    "hull":    (0, "7e8a94", 0.55, 0.35, "panels"),
    "super":   (1, "a3adb4", 0.60, 0.25, "panels"),
    "deck":    (2, "4a5258", 0.90, 0.05, "nonskid"),
    "keel":    (3, "7a2e26", 0.75, 0.10, "grime"),
    "boot":    (4, "17191c", 0.70, 0.15, "grime"),
    "glass":   (5, "1d3a4c", 0.12, 0.70, "glass"),
    "radome":  (6, "d9dee0", 0.45, 0.05, "flat"),
    "gun":     (7, "3a4046", 0.38, 0.80, "panels"),
    "helipad": (8, "3d454b", 0.88, 0.05, "helipad"),
    "hatch":   (9, "59636b", 0.55, 0.45, "hatch"),
    "boat":    (10, "d8662a", 0.65, 0.00, "grime"),
    "yellow":  (11, "d9b23a", 0.60, 0.05, "flat"),
    "funnel":  (12, "23272b", 0.70, 0.30, "grime"),
    "white":   (13, "e6e8e6", 0.55, 0.00, "flat"),
    "red":     (14, "b8352c", 0.55, 0.05, "flat"),
    "steel":   (15, "8f979d", 0.35, 0.85, "flat"),
}


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def at(x, y, z):
    """A point in game axes -> Blender axes."""
    return Vector((x, -z, y))


def hex_rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


# --------------------------------------------------------------------------- atlas

def _paint_cell(pattern, colour, rough, metal, rng):
    n = CELL
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    base = np.ones((n, n, 3), np.float32) * hex_rgb(colour)
    ao = np.ones((n, n), np.float32)
    rgh = np.full((n, n), rough, np.float32)
    met = np.full((n, n), metal, np.float32)

    # soft large-scale mottling, shared by every swatch
    coarse = rng.random((9, 9)).astype(np.float32)
    ix = xx / n * 8
    iy = yy / n * 8
    x0 = ix.astype(int)
    y0 = iy.astype(int)
    fx = ix - x0
    fy = iy - y0
    mottle = (coarse[y0, x0] * (1 - fx) * (1 - fy) + coarse[y0, x0 + 1] * fx * (1 - fy)
              + coarse[y0 + 1, x0] * (1 - fx) * fy + coarse[y0 + 1, x0 + 1] * fx * fy)
    base *= (0.94 + 0.12 * mottle)[..., None]

    if pattern == "panels":
        pw, ph = 64, 42
        row = (yy // ph).astype(int)
        lx = (xx + (row % 2) * pw // 2) % pw
        seam = (lx < 2) | (yy % ph < 2)
        base[seam] *= 0.72
        ao[seam] = 0.75
        rgh[seam] = 0.85
        rivet = ((lx % 8 < 2) & ((yy % ph == 5) | (yy % ph == 6)))
        base[rivet] *= 1.18
        streak = rng.random(n).astype(np.float32)
        base *= (1 - 0.10 * (streak[None, :] > 0.93) * ((yy % ph) / ph))[..., None]
    elif pattern == "nonskid":
        speck = rng.random((n, n)).astype(np.float32)
        base *= (0.88 + 0.24 * speck)[..., None]
        seam = (xx % 85 < 2) | (yy % 85 < 2)
        base[seam] *= 0.75
        ao[seam] = 0.8
    elif pattern == "grime":
        streak = rng.random(n).astype(np.float32)
        base *= (0.86 + 0.2 * streak[None, :] * np.ones((n, 1), np.float32))[..., None]
        ao = 0.9 + 0.1 * mottle
    elif pattern == "glass":
        grad = yy / n
        base = base * (0.7 + 0.8 * grad)[..., None]
        frame = (xx % 32 < 3) | (yy % 128 < 3)
        base[frame] = hex_rgb("6d767c")
        rgh[frame] = 0.6
    elif pattern == "helipad":
        speck = rng.random((n, n)).astype(np.float32)
        base *= (0.9 + 0.2 * speck)[..., None]
        cx = cy = (n - 1) / 2
        r = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        mark = ((r > n * 0.34) & (r < n * 0.38))
        h = ((np.abs(xx - cx + n * 0.11) < n * 0.025) | (np.abs(xx - cx - n * 0.11) < n * 0.025)) & (np.abs(yy - cy) < n * 0.18)
        bar = (np.abs(yy - cy) < n * 0.025) & (np.abs(xx - cx) < n * 0.11)
        edge = (xx < 7) | (xx > n - 8) | (yy < 7) | (yy > n - 8)
        base[mark | h | bar] = hex_rgb("e8e6da")
        base[edge] = hex_rgb("d9b23a")
    elif pattern == "hatch":
        lx, ly = xx % 64, yy % 64
        rim = (lx < 6) | (lx > 57) | (ly < 6) | (ly > 57)
        base[rim] *= 0.55
        ao[rim] = 0.65
        centre = (np.abs(lx - 32) < 3) & (np.abs(ly - 32) < 18)
        base[centre] *= 1.35

    return np.clip(base, 0, 1), np.clip(ao, 0, 1), rgh, met


def build_atlas(seed=7):
    rng = np.random.default_rng(seed)
    base = np.ones((ATLAS_SIZE, ATLAS_SIZE, 4), np.float32)
    orm = np.ones((ATLAS_SIZE, ATLAS_SIZE, 4), np.float32)
    for index, colour, rough, metal, pattern in SWATCHES.values():
        cx, cy = index % GRID, index // GRID
        b, ao, rgh, met = _paint_cell(pattern, colour, rough, metal, rng)
        ys, xs = slice(cy * CELL, (cy + 1) * CELL), slice(cx * CELL, (cx + 1) * CELL)
        base[ys, xs, :3] = b
        orm[ys, xs, 0] = ao
        orm[ys, xs, 1] = rgh
        orm[ys, xs, 2] = met

    def image(name, data, colorspace, size):
        img = bpy.data.images.new(name, ATLAS_SIZE, ATLAS_SIZE, alpha=False)
        img.colorspace_settings.name = colorspace
        img.pixels.foreach_set(data.ravel())
        if size != ATLAS_SIZE:
            img.scale(size, size)
        img.pack()
        return img

    return image("fleet_atlas", base, "sRGB", 1024), image("fleet_orm", orm, "Non-Color", 512)


def atlas_material():
    m = bpy.data.materials.get("FleetAtlas")
    if m:
        return m
    base_img, orm_img = build_atlas()
    m = bpy.data.materials.new("FleetAtlas")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = base_img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    orm = nt.nodes.new("ShaderNodeTexImage")
    orm.image = orm_img
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    # The glTF exporter reads occlusion from a node group with this exact name.
    group = bpy.data.node_groups.get("glTF Material Output")
    if not group:
        group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    node = nt.nodes.new("ShaderNodeGroup")
    node.node_tree = group
    nt.links.new(sep.outputs["Red"], node.inputs["Occlusion"])
    return m


# --------------------------------------------------------------------------- geometry

class Piece:
    """Collects faces, each tagged with an atlas swatch, and builds one mesh object."""

    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []   # (indices, swatch, fit_uv)

    def emit(self, verts, faces, swatch, fit=False):
        """verts in game axes; faces wound counter-clockwise seen from outside."""
        n = len(self.verts)
        self.verts.extend(tuple(v) for v in verts)
        for f in faces:
            self.faces.append((tuple(i + n for i in f), swatch, fit))

    # --- primitives ------------------------------------------------------
    def hexa(self, pts, swatch, top=None):
        """Eight corners: bottom ring (-x-z, +x-z, +x+z, -x+z) then the same on top."""
        quads = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        for k, q in enumerate(quads):
            self.emit([pts[i] for i in q], [(0, 1, 2, 3)], top if (top and k == 1) else swatch)

    def box(self, c, size, swatch, top=None, turn=0.0):
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
        co, si = math.cos(turn), math.sin(turn)
        pts = []
        for dy in (-sy, sy):
            for dx, dz in ((-sx, -sz), (sx, -sz), (sx, sz), (-sx, sz)):
                pts.append((c[0] + dx * co + dz * si, c[1] + dy, c[2] - dx * si + dz * co))
        self.hexa(pts, swatch, top)

    def frustum(self, y0, y1, z0, z1, w0, w1, swatch, back=0.0, front=0.0, top=None, x=0.0):
        """Sloped deckhouse: width w0 at the bottom and w1 on top; `back` / `front` pull the top ends in."""
        pts = [(x - w0 / 2, y0, z0), (x + w0 / 2, y0, z0), (x + w0 / 2, y0, z1), (x - w0 / 2, y0, z1),
               (x - w1 / 2, y1, z0 + back), (x + w1 / 2, y1, z0 + back),
               (x + w1 / 2, y1, z1 - front), (x - w1 / 2, y1, z1 - front)]
        self.hexa(pts, swatch, top)

    def cyl(self, a, b, r, swatch, sides=8, r2=None, caps=True):
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
        u = axis.cross(ref).normalized()
        v = axis.cross(u).normalized()
        r2 = r if r2 is None else r2
        ring = []
        for end, rad in ((a, r), (b, r2)):
            for i in range(sides):
                t = i / sides * TAU
                ring.append(end + u * (math.cos(t) * rad) + v * (math.sin(t) * rad))
        faces = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
        if caps:
            faces.append(tuple(range(sides - 1, -1, -1)))
            faces.append(tuple(range(sides, 2 * sides)))
        self.emit(ring, faces, swatch)

    def ball(self, c, radii, swatch, lat=6, lon=10, half=False):
        verts = []
        span = math.pi / 2 if half else math.pi
        for i in range(lat + 1):
            p = i / lat * span
            for j in range(lon):
                t = j / lon * TAU
                verts.append((c[0] + radii[0] * math.sin(p) * math.cos(t), c[1] + radii[1] * math.cos(p),
                              c[2] + radii[2] * math.sin(p) * math.sin(t)))
        faces = []
        for i in range(lat):
            for j in range(lon):
                a, b = i * lon + j, i * lon + (j + 1) % lon
                if i == 0:
                    faces.append((a, b + lon, a + lon))
                elif not half and i == lat - 1:
                    faces.append((a, b, a + lon))
                else:
                    faces.append((a, b, b + lon, a + lon))
        self.emit(verts, faces, swatch)

    # --- build -----------------------------------------------------------
    def build(self, origin=(0, 0, 0), parent=None, parent_origin=(0, 0, 0)):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        o = Vector(origin)
        for indices, swatch, fit in self.faces:
            pts = [Vector(self.verts[i]) for i in indices]
            verts = [bm.verts.new(at(*(p - o))) for p in pts]
            try:
                face = bm.faces.new(verts)
            except ValueError:
                continue
            for loop, uv in zip(face.loops, face_uvs(pts, swatch, fit)):
                loop[uv_layer].uv = uv
        bm.normal_update()
        mesh = bpy.data.meshes.new(self.name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(atlas_material())
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = at(*(o - Vector(parent_origin)))
        if parent:
            obj.parent = parent
        return obj


def face_uvs(pts, swatch, fit):
    """Planar projection along the face's dominant axis, placed inside the swatch cell."""
    normal = Vector((0, 0, 0))
    for i in range(len(pts)):
        p, q = pts[i], pts[(i + 1) % len(pts)]
        normal += Vector(((p.y - q.y) * (p.z + q.z), (p.z - q.z) * (p.x + q.x), (p.x - q.x) * (p.y + q.y)))
    ax, ay, az = abs(normal.x), abs(normal.y), abs(normal.z)
    if ay >= ax and ay >= az:
        flat = [(p.x, p.z) for p in pts]
    elif ax >= az:
        flat = [(p.z, p.y) for p in pts]
    else:
        flat = [(p.x, p.y) for p in pts]
    us = [f[0] for f in flat]
    vs = [f[1] for f in flat]
    du = max(us) - min(us)
    dv = max(vs) - min(vs)
    if fit:
        su, sv = max(du, 1e-4), max(dv, 1e-4)
        ou = ov = 0.0
    else:
        su = sv = max(TILE_METRES, du, dv)
        ou = (min(us) / TILE_METRES) % max(1e-4, 1 - du / su) if du < su else 0.0
        ov = (min(vs) / TILE_METRES) % max(1e-4, 1 - dv / sv) if dv < sv else 0.0
    index = SWATCHES[swatch][0]
    cx, cy = index % GRID, index // GRID
    pad = 3 / ATLAS_SIZE
    inner = 1 / GRID - 2 * pad
    out = []
    for u, v in flat:
        lu = min(1.0, max(0.0, ou + (u - min(us)) / su))
        lv = min(1.0, max(0.0, ov + (v - min(vs)) / sv))
        out.append((cx / GRID + pad + lu * inner, cy / GRID + pad + lv * inner))
    return out


def empty(name, pos, parent, parent_origin=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.5
    bpy.context.scene.collection.objects.link(obj)
    obj.location = at(*(Vector(pos) - Vector(parent_origin)))
    obj.parent = parent
    return obj


def bake_vertex_ao(objects, rays=20, reach=4.0, strength=0.7):
    """Cheap ambient occlusion: cast rays from every face corner and store the result in colour layer 'Col'."""
    bpy.context.view_layer.update()
    verts, polys = [], []
    for obj in objects:
        base = len(verts)
        verts.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in obj.data.polygons)
    tree = BVHTree.FromPolygons(verts, polys)
    rng = random.Random(3)
    dirs = []
    while len(dirs) < rays * 2:
        d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
        if 0.05 < d.length <= 1:
            dirs.append(d.normalized())

    for obj in objects:
        mesh = obj.data
        attr = mesh.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        mw = obj.matrix_world
        cache = {}
        for poly in mesh.polygons:
            n = (mw.to_3x3() @ poly.normal).normalized()
            centre = mw @ poly.center
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2))
                if key not in cache:
                    p = (mw @ mesh.vertices[vi].co).lerp(centre, 0.12) + n * 0.04
                    hit = total = 0
                    for d in dirs:
                        if d.dot(n) <= 0.1:
                            continue
                        total += 1
                        loc, _, _, dist = tree.ray_cast(p, d, reach)
                        if loc is not None:
                            hit += 1 - 0.6 * dist / reach
                        if total >= rays:
                            break
                    ao = 1 - strength * (hit / max(total, 1))
                    cache[key] = max(0.28, min(1.0, ao))
                v = cache[key]
                attr.data[li].color = (v, v, v, 1.0)
        mesh.color_attributes.active_color = attr
        mesh.color_attributes.render_color_index = 0


def triangle_count(objects):
    return sum(len(p.vertices) - 2 for o in objects if o.type == "MESH" for p in o.data.polygons)


def export_glb(path, textured=True):
    """glTF 2.0 binary with Draco geometry and WebP textures. KTX2 needs `toktx`, which is not installed."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    args = dict(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_color_quantization=8,
        export_image_format="WEBP" if textured else "AUTO",
        export_image_quality=82,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True,
    )
    bpy.ops.export_scene.gltf(**{k: v for k, v in args.items() if k in props})
    return os.path.getsize(path)
