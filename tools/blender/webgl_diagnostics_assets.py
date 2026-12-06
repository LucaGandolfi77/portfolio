#!/usr/bin/env python3
"""
WEBGL DIAGNOSTICS - Blender asset bakery.

Builds the hero model used by games/webgl-diagnostics:
  * a stylized "GPU core" monument: octagonal PCB, circuit traces, SMD parts,
    a faceted transmission crystal and an emissive core inside it.

The script never resets the user's scene: everything lives in the
"WEBGL_DIAGNOSTICS" collection, other objects are left untouched, and only the
collection is selected for the GLB export.

Usage (inside Blender):
    exec(open("tools/blender/webgl_diagnostics_assets.py").read())
    main()

Or from a terminal:
    blender -b --factory-startup -P tools/blender/webgl_diagnostics_assets.py

Writes games/webgl-diagnostics/assets/gpu-core.glb (Y up after export) and
prints the node hierarchy + triangle count.
"""

import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

try:
    HERE = os.path.dirname(os.path.abspath(__file__))
except NameError:  # exec() without __file__
    # Walk up from the working directory until the repository layout appears.
    probe = os.path.abspath(os.getcwd())
    HERE = None
    while True:
        candidate = os.path.join(probe, "tools", "blender")
        if os.path.isdir(candidate):
            HERE = candidate
            break
        parent = os.path.dirname(probe)
        if parent == probe:
            break
        probe = parent
    if HERE is None:
        raise RuntimeError("Run from the portfolio root, or use runpy.run_path() with the script path.")
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "games", "webgl-diagnostics", "assets", "gpu-core.glb")
TAU = math.tau
COL = None
MATS = {}


# ─────────────────────────── materials ───────────────────────────

def lin(hexcolor):
    h = hexcolor.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


def mat(name, color, rough=0.4, metal=0.0, emit=None, strength=0.0,
        transmission=0.0, ior=1.45, coat=0.0, alpha=1.0):
    key = (name, color, rough, metal, emit, strength, transmission, ior, coat, alpha)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new("wgl|" + name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.06
    if transmission:
        for field in ("Transmission Weight", "Transmission"):
            if field in b.inputs:
                b.inputs[field].default_value = transmission
                break
        b.inputs["IOR"].default_value = ior
    if emit:
        b.inputs["Emission Color"].default_value = lin(emit)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        m.blend_method = "BLEND"
    MATS[key] = m
    return m


PCB = lambda: mat("pcb", "#0b1b26", 0.32, 0.35, coat=0.7)
PCB_DARK = lambda: mat("pcb_dark", "#061019", 0.55, 0.15)
GOLD = lambda: mat("gold", "#e0ac55", 0.22, 1.0, coat=0.4)
COPPER = lambda: mat("copper", "#c9793f", 0.3, 1.0)
TRACE = lambda: mat("trace", "#052e35", 0.28, 0.35, emit="#34f5d6", strength=6.0)
TRACE_VIOLET = lambda: mat("trace_violet", "#1b0b33", 0.3, 0.3, emit="#a97bff", strength=5.0)
CERAMIC = lambda: mat("ceramic", "#d9e6ea", 0.5, 0.05)
CHIP = lambda: mat("chip", "#0a1118", 0.35, 0.55, coat=0.5)
CRYSTAL = lambda: mat("crystal", "#b9f6ff", 0.03, 0.0, transmission=1.0, ior=1.46, coat=0.6)
CORE = lambda: mat("core", "#3b0a67", 0.2, 0.0, emit="#8b3dff", strength=2.2)
CORE_HOT = lambda: mat("core_hot", "#29014a", 0.15, 0.0, emit="#2de2ff", strength=4.0)
SHARD_C = lambda: mat("shard_cyan", "#0a2b33", 0.18, 0.7, emit="#5ef2ff", strength=3.0, coat=0.6)
SHARD_V = lambda: mat("shard_violet", "#22103d", 0.18, 0.7, emit="#b388ff", strength=3.4, coat=0.6)


# ─────────────────────────── scene helpers ───────────────────────────

def setup_collection():
    global COL
    COL = bpy.data.collections.get("WEBGL_DIAGNOSTICS")
    if COL is None:
        COL = bpy.data.collections.new("WEBGL_DIAGNOSTICS")
        bpy.context.scene.collection.children.link(COL)
    # A previous cleanup may have hidden the collection; a rerun must be able
    # to select and export its objects.
    COL.hide_viewport = False
    COL.hide_render = False
    for ob in list(COL.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.context.view_layer.update()


def link(obj, parent=None, name=None):
    if name:
        obj.name = name
    COL.objects.link(obj)
    if parent:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def add_mesh(name, bm, material, smooth=True, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    obj = bpy.data.objects.new(name, me)
    return link(obj, parent, name)


def uv_sphere(name, center, radius, material, subdiv=2, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    return add_mesh(name, bm, material, True, parent)


def box(name, center, size, material, bevel=0.0, parent=None, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=Vector(size))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2,
                        affect="EDGES", profile=0.6)
    return add_mesh(name, bm, material, smooth, parent)


def cylinder(name, center, radius, depth, material, segments=24, parent=None,
             smooth=True, cap=True, axis="Z"):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, segments=segments, radius1=radius,
                          radius2=radius, depth=depth)
    if axis == "X":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    elif axis == "Y":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    return add_mesh(name, bm, material, smooth, parent)


def torus(name, z, major, minor, material, segments=64, ring=12, parent=None):
    bm = bmesh.new()
    rows = []
    for i in range(segments):
        a = TAU * i / segments
        ca, sa = math.cos(a), math.sin(a)
        row = []
        for j in range(ring):
            b = TAU * j / ring
            rr = major + minor * math.cos(b)
            row.append(bm.verts.new((rr * ca, rr * sa, z + minor * math.sin(b))))
        rows.append(row)
    for i in range(segments):
        a, b = rows[i], rows[(i + 1) % segments]
        for j in range(ring):
            bm.faces.new((a[j], a[(j + 1) % ring], b[(j + 1) % ring], b[j]))
    return add_mesh(name, bm, material, True, parent)


def octagon_plate(name, radius, height, z, material, bevel=0.06, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8,
                          radius1=radius, radius2=radius * 0.986, depth=height)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, 0, z)))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3,
                        affect="EDGES", profile=0.7)
    obj = add_mesh(name, bm, material, False, parent)
    # flat octagon sides, smooth only the bevel: leave flat, it reads as machined.
    return obj


def tube(name, points, radius, material, sides=8, parent=None):
    """Polyline tube built from small cylinders plus joint spheres."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        d = b - a
        if d.length < 1e-6:
            continue
        bm2 = bmesh.new()
        bmesh.ops.create_cone(bm2, cap_ends=True, segments=sides, radius1=radius,
                              radius2=radius, depth=d.length)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm2, matrix=Matrix.Translation((a + b) / 2) @ rot,
                            verts=bm2.verts)
        tmp = bpy.data.meshes.new("tmp")
        bm2.to_mesh(tmp)
        bm2.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    for p in pts:
        bm2 = bmesh.new()
        bmesh.ops.create_icosphere(bm2, subdivisions=1, radius=radius * 1.05)
        bmesh.ops.translate(bm2, verts=bm2.verts, vec=p)
        tmp = bpy.data.meshes.new("tmp")
        bm2.to_mesh(tmp)
        bm2.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    return add_mesh(name, bm, material, True, parent)


def gem(name, z0, radius, shoulder, apex, sides, material, parent=None):
    """Faceted crystal: bottom point, widest belt, shoulder, top apex."""
    bm = bmesh.new()
    bottom = bm.verts.new((0, 0, z0))
    belt_lo = []
    belt_hi = []
    for i in range(sides):
        a = TAU * i / sides
        belt_lo.append(bm.verts.new((math.cos(a) * radius, math.sin(a) * radius, shoulder[0])))
        belt_hi.append(bm.verts.new((math.cos(a) * radius * 0.94, math.sin(a) * radius * 0.94, shoulder[1])))
    top = bm.verts.new((0, 0, apex))
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((bottom, belt_lo[j], belt_lo[i]))
        bm.faces.new((belt_lo[i], belt_lo[j], belt_hi[j], belt_hi[i]))
        bm.faces.new((belt_hi[i], belt_hi[j], top))
    return add_mesh(name, bm, material, False, parent)


def octa(name, center, size, material, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=0, radius=size)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    return add_mesh(name, bm, material, False, parent)


# ─────────────────────────── the model ───────────────────────────

def build():
    root = bpy.data.objects.new("gpu_core", None)
    root.empty_display_size = 0.4
    link(root)

    # 1. board and back plate
    octagon_plate("board", 2.42, 0.24, 0.0, PCB(), bevel=0.075, parent=root)
    octagon_plate("board_inset", 2.12, 0.06, 0.16, PCB_DARK(), bevel=0.035, parent=root)
    torus("edge_ring", 0.13, 2.20, 0.045, GOLD(), segments=72, ring=10, parent=root)

    # 2. radial + concentric circuit traces, kept as one mesh per family
    trace_pts = []
    for i in range(8):
        a = TAU * i / 8 + math.pi / 8
        trace_pts.append([
            (math.cos(a) * 0.86, math.sin(a) * 0.86, 0.205),
            (math.cos(a) * 1.16, math.sin(a) * 1.16, 0.205),
            (math.cos(a) * 1.48, math.sin(a) * 1.48, 0.205),
            (math.cos(a) * 1.72, math.sin(a) * 1.72, 0.205),
        ])
    for pts in trace_pts:
        tube("trace_%d" % trace_pts.index(pts), pts, 0.018, TRACE(), sides=6, parent=root)

    for r in (1.42, 1.66, 1.98):
        pts = [(math.cos(TAU * i / 8 + math.pi / 8) * r,
                math.sin(TAU * i / 8 + math.pi / 8) * r, 0.205) for i in range(9)]
        tube("ring_trace_%.2f" % r, pts, 0.013, TRACE(), sides=6, parent=root)

    for i in range(8):
        a = TAU * i / 8 + math.pi / 8
        for k, r in enumerate((1.24, 1.54, 1.82)):
            node = (math.cos(a) * r, math.sin(a) * r, 0.212)
            if k == 1:
                uv_sphere("via_%d_%d" % (i, k), node, 0.034, TRACE_VIOLET(), 1, root)
            else:
                cylinder("via_%d_%d" % (i, k), node, 0.026, 0.012, GOLD(), 10, root)

    # 3. SMD components around the die
    comps = []
    for i in range(8):
        a = TAU * i / 8 + math.pi / 8
        r = 1.86
        c = (math.cos(a) * r, math.sin(a) * r, 0.24)
        comps.append(box("smd_%d" % i, c, (0.26, 0.15, 0.09), CHIP(), bevel=0.014, parent=root))
        comps.append(box("smd_pad_%d" % i,
                         (c[0], c[1], c[2] + 0.055), (0.13, 0.07, 0.02), GOLD(),
                         bevel=0.006, parent=root))
    for i in range(16):
        a = TAU * i / 16
        r = 2.08 if i % 2 == 0 else 1.72
        c = (math.cos(a) * r, math.sin(a) * r, 0.23)
        comps.append(cylinder("cap_%d" % i, c, 0.055, 0.1, CERAMIC(), 12, root))
        comps.append(cylinder("cap_top_%d" % i, (c[0], c[1], c[2] + 0.055), 0.058,
                              0.02, GOLD(), 12, root))

    # 4. mounting hardware on the octagon corners
    for i in range(8):
        a = TAU * i / 8
        r = 2.26
        c = (math.cos(a) * r, math.sin(a) * r, 0.14)
        cylinder("screw_ring_%d" % i, c, 0.095, 0.035, GOLD(), 16, root)
        cylinder("screw_%d" % i, (c[0], c[1], c[2] + 0.02), 0.052, 0.05, PCB_DARK(), 12, root)

    # 5. glowing die cradle
    torus("glow_ring", 0.235, 0.94, 0.028, TRACE(), segments=64, ring=10, parent=root)
    torus("cradle_ring", 0.27, 1.06, 0.055, GOLD(), segments=48, ring=12, parent=root)
    cylinder("die_socket", (0, 0, 0.23), 0.83, 0.12, PCB_DARK(), 32, root)
    for i in range(8):
        a = TAU * i / 8
        c = (math.cos(a) * 1.02, math.sin(a) * 1.02, 0.26)
        box("socket_pad_%d" % i, c, (0.18, 0.09, 0.06), GOLD(), bevel=0.012, parent=root)

    # 6. crystal + inner core
    gem("crystal", 0.26, 0.66, (0.52, 1.05), 1.62, 8, CRYSTAL(), parent=root)
    uv_sphere("core", (0, 0, 0.78), 0.30, CORE(), 3, root)
    uv_sphere("core_hot", (0, 0, 0.78), 0.14, CORE_HOT(), 2, root)
    # a thin gold equator keeps the crystal readable when transmission is subtle
    torus("crystal_belt", 0.55, 0.67, 0.016, GOLD(), segments=8, ring=6, parent=root)

    # 7. reactor rings (animated by three.js)
    for i, (z, r, tilt, material) in enumerate((
            (1.02, 0.98, 0.16, GOLD()),
            (0.62, 1.08, -0.12, TRACE_VIOLET()),
    )):
        ring = torus("orbit_ring_%d" % i, z, r, 0.019, material,
                     segments=72, ring=8, parent=root)
        ring.rotation_euler = (tilt, 0.0, 0.0)

    # 8. orbital shards (animated by three.js)
    for i in range(7):
        a = TAU * i / 7 + 0.35
        r = 1.48 + (i % 3) * 0.12
        z = 0.78 + (i % 4) * 0.22
        mat = SHARD_C() if i % 2 == 0 else SHARD_V()
        sh = octa("shard_%d" % i, (math.cos(a) * r, math.sin(a) * r, z),
                  0.12 + (i % 3) * 0.03, mat, parent=root)
        sh.rotation_euler = (a * 1.7, a * 0.9, a * 1.3)

    return root


def join_static():
    """Bake the board, traces and components into one multi-material mesh.

    The shards, the two reactor rings and the crystal/core stay separate so
    three.js can animate them; everything else only costs one node.
    """
    keep = {"core", "core_hot", "crystal"}
    static = [o for o in COL.objects
              if o.type == "MESH"
              and o.name not in keep
              and not o.name.startswith("shard_")
              and not o.name.startswith("orbit_ring_")]
    if len(static) < 2:
        return
    bpy.ops.object.select_all(action="DESELECT")
    for ob in static:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = static[0]
    bpy.ops.object.join()
    merged = bpy.context.view_layer.objects.active
    merged.name = "base"
    merged.data.name = "base"


def export(root):
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    join_static()
    bpy.ops.object.select_all(action="DESELECT")
    for ob in COL.objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_normals=True,
        export_texcoords=False,
        export_cameras=False,
        export_lights=False,
    )
    tris = 0
    for ob in COL.objects:
        if ob.type == "MESH":
            tris += sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons)
    print("GLB:", OUT)
    print("size:", os.path.getsize(OUT), "bytes —", tris, "triangles,",
          len([o for o in COL.objects if o.type == "MESH"]), "meshes")
    print("nodes:", ", ".join(sorted(o.name for o in COL.objects if o.parent == root)))


def main():
    setup_collection()
    root = build()
    bpy.context.view_layer.update()
    export(root)
    bpy.ops.object.select_all(action="DESELECT")


if __name__ == "__main__":
    main()
