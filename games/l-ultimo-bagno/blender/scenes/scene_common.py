"""Shared Blender 5.3 helpers for scene-by-scene dioramas of L'ULTIMO BAGNO."""
import math
import os
import random
import sys
import bmesh
import bpy
from mathutils import Euler, Vector


def out_dir():
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1]
    return "public/assets/models"


_mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    _mats.clear()


def G(x, y, z):
    """Map Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (x, -z, y)


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def mat(name, color, rough=0.86, metal=0.04, emit=None, emit_strength=1.5, alpha=1.0):
    key = (name, color, rough, metal, emit, emit_strength, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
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
        b.inputs["Emission Color"].default_value = hexrgb(emit) if isinstance(emit, str) else emit
        b.inputs["Emission Strength"].default_value = emit_strength
    _mats[key] = m
    return m


def make_mesh(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = G(*loc)
    obj.rotation_euler = Euler((rot[0], -rot[2], rot[1]), "XYZ")
    obj.scale = (scale[0], scale[2], scale[1])
    if material:
        obj.data.materials.append(material)
    return obj


def bm_box(wx, hy, dz, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(wx, dz, hy), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    return bm


def bm_cyl(r_top, r_bot, height, segs=12):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    return bm


def bm_sphere(rx=1.0, ry=1.0, rz=1.0, segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def bm_terrain_grid(width, depth, segs_x, segs_z, height_fn):
    """Build a sculpted terrain mesh in Three.js Y-up coords."""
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
            v1 = grid[iz][ix]
            v2 = grid[iz][ix + 1]
            v3 = grid[iz + 1][ix + 1]
            v4 = grid[iz + 1][ix]
            bm.faces.new((v1, v4, v3, v2))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_arch_span(span_w, arch_h, depth, thickness=0.45, segs=10):
    """Build a semicircular stone arch bridge spanning along X, centered at X=0, springline at Y=0."""
    bm = bmesh.new()
    r_in = span_w * 0.5
    r_out = r_in + thickness
    hz = depth * 0.5
    rings_front = []
    rings_back = []
    for i in range(segs + 1):
        a = math.pi * (i / segs)
        ca, sa = math.cos(a), math.sin(a)
        xi, yi = ca * r_in, sa * arch_h
        xo, yo = ca * r_out, sa * (arch_h + thickness)
        # Flat top spandrel above the arch
        yt = arch_h + thickness + 0.35
        rings_front.append((bm.verts.new(G(xi, yi, hz)), bm.verts.new(G(xo, yt, hz))))
        rings_back.append((bm.verts.new(G(xi, yi, -hz)), bm.verts.new(G(xo, yt, -hz))))
    for i in range(segs):
        fi0, fo0 = rings_front[i]
        fi1, fo1 = rings_front[i + 1]
        bi0, bo0 = rings_back[i]
        bi1, bo1 = rings_back[i + 1]
        # Front face, back face, inner intrados, top face
        bm.faces.new((fi0, fo0, fo1, fi1))
        bm.faces.new((bi0, bi1, bo1, bo0))
        bm.faces.new((fi0, fi1, bi1, bi0))
        bm.faces.new((fo0, bo0, bo1, fo1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_tube_along(points, radii, segs=7):
    bm = bmesh.new()
    rings = []
    bpts = [Vector(G(*p)) for p in points]
    for idx, p in enumerate(bpts):
        if idx == 0:
            tangent = (bpts[1] - bpts[0]).normalized()
        elif idx == len(bpts) - 1:
            tangent = (bpts[-1] - bpts[-2]).normalized()
        else:
            tangent = (bpts[idx + 1] - bpts[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        normal = side.cross(tangent).normalized()
        r = radii[idx]
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            offset = (side * math.cos(a) + normal * math.sin(a)) * r
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r1, r2 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        for p in o.data.polygons:
            n += max(1, len(p.vertices) - 2)
    return n


def export_glb(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_skins=False,
        export_cameras=False,
        export_lights=False,
    )
    print(f"[blender-scene] exported {os.path.basename(path)} ({os.path.getsize(path)} B, {tri_count()} tris)")
