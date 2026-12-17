"""
Seta e Silicio — Blender prop kit (headless).

    blender -b --factory-startup --python blender/build_kit.py   (npm run kit)

Builds blender/kit.raw.glb (packed by scripts/pack-kit.mjs into
public/models/kit-suzhou.glb). Every top-level object is one prop of
src/world/props.ts, modelled again in Blender with bevelled edges and more
parts, at the same origin/scale/footprint as the procedural version so the
hard-coded placements and obstacles in world.ts stay valid.

Shapes are written in the game's frame (x right, y up, z towards the viewer,
like props.ts) and converted to Blender vertices (x, -z, y) on merge, the
same convention as games/bucio/blender/build_kit.py. Materials keep the
names accent / accent_glow / wall / roof / stone / foliage so the runtime
(src/world/kit.ts) can retint them per chapter.

Deterministic: every run produces the same kit. Animated systems (water,
koi, rain, lantern river, maglev, sky) stay procedural in props.ts.
"""
import bpy
import bmesh
import math
import os
import random
from mathutils import Matrix, Vector

try:
    import numpy as np
except Exception:  # pragma: no cover - Blender bundles numpy
    np = None

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "kit.raw.glb")
TEX_DIR = os.path.join(HERE, "textures")
TAU = math.pi * 2
RNG = random.Random(7)


def lin(hexv):
    """sRGB hex to linear RGBA."""
    out = []
    for s in (16, 8, 0):
        c = ((hexv >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


# ------------------------------------------------------------ materials

def make_mat(name, hexv, rough=0.9, metal=0.0, emission=None, estr=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = lin(hexv)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "DITHERED"
        except Exception:
            pass
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = lin(emission)
        bsdf.inputs["Emission Strength"].default_value = estr
    return m


# Names accent/accent_glow/wall/roof/stone/foliage are retinted at runtime.
make_mat("accent", 0xB35A43, 0.85)
make_mat("accent_glow", 0xB94B3F, 0.4, emission=0xB94B3F, estr=1.6)
make_mat("wall", 0xE8DDC8, 0.95)
make_mat("roof", 0x3C4544, 0.85)
make_mat("stone", 0x8F8A7B, 0.95)
make_mat("foliage", 0x6F8F62, 0.9)
make_mat("foliage_dark", 0x526E4A, 0.95)
make_mat("stone_dark", 0x55584F, 0.95)
make_mat("wood", 0x5A4433, 0.9)
make_mat("wood_light", 0x8B5B3D, 0.85)
make_mat("wood_dark", 0x3A2E24, 0.9)
make_mat("paper", 0xF0DFB8, 0.9, emission=0xF0DFB8, estr=0.12)
make_mat("paper_white", 0xE9DFC7, 0.9)
make_mat("silk", 0xF4E6C8, 0.7, emission=0xF4E6C8, estr=0.08)
make_mat("gold", 0xD9A441, 0.5, metal=0.25)
make_mat("gold_glow", 0xF2C15E, 0.4, emission=0xF2C15E, estr=0.9)
make_mat("window_glow", 0xF2C15E, 0.4, emission=0xF2C15E, estr=0.9)
make_mat("window_cool", 0x9FD7DF, 0.4, emission=0x9FD7DF, estr=0.7)
make_mat("glass_dark", 0x2B3A44, 0.35, metal=0.2)
make_mat("glass", 0x8FC4C3, 0.2, metal=0.1, alpha=0.36)
make_mat("glass_lab", 0x9EDBD2, 0.15, metal=0.1, alpha=0.22)
make_mat("teal_glow", 0x73B7A8, 0.4, emission=0x73B7A8, estr=0.9)
make_mat("cyan_glow", 0x77D6C9, 0.35, emission=0x77D6C9, estr=1.4)
make_mat("clinic_wall", 0xE4EEEA, 0.9)
make_mat("frame_metal", 0x6F7B73, 0.5, metal=0.3)
make_mat("dark_metal", 0x252B30, 0.6, metal=0.3)
make_mat("bike_yellow", 0xE3C04F, 0.7)
make_mat("ink", 0x1E2A38, 0.6)
make_mat("trunk", 0x5D4938, 0.95)
make_mat("pot", 0x6B4B36, 0.9)
make_mat("soil", 0x33261C, 1.0)
make_mat("sky_a", 0x2D3C49, 0.85)
make_mat("sky_b", 0x3A4A56, 0.85)
make_mat("sky_c", 0x26343F, 0.85)
make_mat("rock", 0x777466, 0.95)
# Personaggi (Fase 2): cloth/cloth2/skin/hair/pants sono ritinteggiati per
# personaggio a runtime con la palette procedurale di characters.ts.
make_mat("skin", 0xE8C6A6, 0.7)
make_mat("hair", 0x191C20, 0.85)
make_mat("cloth", 0x2F6F6B, 0.85)
make_mat("cloth2", 0x397F78, 0.85)
make_mat("pants", 0x273B4A, 0.9)
make_mat("shoe_dark", 0x241C16, 0.7)
make_mat("eye_dark", 0x201715, 0.5)
make_mat("metal_light", 0xD7E2E6, 0.35, metal=0.45)
make_mat("metal_mid", 0xB9C8CE, 0.4, metal=0.4)
make_mat("joint_dark", 0x3B4B4E, 0.5, metal=0.4)


# ------------------------------------------------------------ surface detail (PBR)

def make_surface_normal(size=256):
    """Normal map tileable e deterministico per il micro-dettaglio delle
    superfici (intonaco, pietra, tegole, legno). R non-colore: i valori
    restano lineari dentro il GLB."""
    img = bpy.data.images.new("surface_normal", size, size, alpha=False)
    img.colorspace_settings.name = 'Non-Color'
    if np is None:
        return img
    u = np.linspace(0.0, 1.0, size, endpoint=False)
    X, Y = np.meshgrid(u, u, indexing="xy")
    # Somma di onde a frequenze intere: tileable per costruzione.
    h = (np.sin(TAU * (3 * X + 2 * Y)) * 0.42
         + np.sin(TAU * (7 * X - 5 * Y) + 1.3) * 0.28
         + np.sin(TAU * (13 * X + 11 * Y) + 2.1) * 0.16
         + np.sin(TAU * (23 * X - 19 * Y) + 0.7) * 0.09)
    rng = np.random.default_rng(7)
    h += (rng.random((size, size)) - 0.5) * 0.05
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
    k = 6.0
    n = np.stack([-dx * k, -dy * k, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = n * 0.5 + 0.5
    img.pixels.foreach_set(rgba.ravel())
    os.makedirs(TEX_DIR, exist_ok=True)
    path = os.path.join(TEX_DIR, "surface_normal.png")
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    img.pack()
    return img


SURFACE_IMG = make_surface_normal()


def add_surface_detail(name, scale=1.5, strength=0.3):
    """Aggiunge la normal map procedurale a un materiale, con UV in metri:
    il dettaglio è quindi coerente fra prop di dimensioni diverse."""
    m = bpy.data.materials.get(name)
    if not m or not m.use_nodes:
        return
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if not bsdf:
        return
    uv = nt.nodes.new('ShaderNodeUVMap')
    uv.uv_map = "UVMap"
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (scale, scale, 1.0)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = SURFACE_IMG
    tex.interpolation = 'Linear'
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = strength
    nt.links.new(uv.outputs['UV'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
    nt.links.new(tex.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])


for _name, _scale, _strength in (
    ("wall", 1.2, 0.22), ("stone", 1.6, 0.30), ("stone_dark", 1.8, 0.30),
    ("roof", 2.4, 0.34), ("wood", 2.0, 0.24), ("wood_dark", 2.0, 0.26),
    ("wood_light", 2.0, 0.22), ("trunk", 2.0, 0.30), ("rock", 1.4, 0.34),
    ("clinic_wall", 1.2, 0.18), ("frame_metal", 2.5, 0.14), ("paper", 1.0, 0.10),
):
    add_surface_detail(_name, _scale, _strength)


# ------------------------------------------------------------ primitives (game frame: x, y up, z front)

def lathe(profile, seg=12):
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, y, 0))] * seg)
        else:
            rings.append([bm.verts.new((r * math.cos(TAU * i / seg), y,
                                        r * math.sin(TAU * i / seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            vs = []
            for v in (a[i], a[j], b[j], b[i]):
                if v not in vs:
                    vs.append(v)
            if len(vs) >= 3:
                bm.faces.new(vs)
    if profile[0][0] > 1e-6:
        bm.faces.new(rings[0])
    if profile[-1][0] > 1e-6:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def box(w, h, d):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    return bm


def cyl(rt, rb, h, seg=12):
    return lathe([(rb, -h / 2), (rt, h / 2)], seg)


def cone(r, h, seg=12):
    return lathe([(r, -h / 2), (0.0, h / 2)], seg)


def sphere(r, seg=12, rings=8):
    prof = [(r * math.sin(math.pi * k / rings), -r * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
    return lathe(prof, seg)


def ico(r, sub=2, jitter=0.0, seed=0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if jitter > 0:
        rnd = random.Random(seed)
        for v in bm.verts:
            f = 1.0 + rnd.uniform(-jitter, jitter)
            v.co = v.co * f
    return bm


def torus(R, r, seg=20, sides=8):
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = TAU * i / seg
        c = Vector((R * math.cos(a), 0, R * math.sin(a)))
        rings.append([bm.verts.new(c + Vector((r * math.cos(TAU * k / sides) * math.cos(a),
                                               r * math.sin(TAU * k / sides),
                                               r * math.cos(TAU * k / sides) * math.sin(a))))
                      for k in range(sides)])
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for k in range(sides):
            bm.faces.new((a[k], b[k], b[(k + 1) % sides], a[(k + 1) % sides]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _frames(path):
    pts = [Vector(p) for p in path]
    tans = []
    for i in range(len(pts)):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        d = b - a
        tans.append(d.normalized() if d.length > 1e-9 else Vector((0, 1, 0)))
    up = Vector((0, 1, 0)) if abs(tans[0].y) < 0.9 else Vector((1, 0, 0))
    n = tans[0].cross(up).normalized()
    frames = []
    for t in tans:
        n = (n - t * n.dot(t))
        if n.length < 1e-9:
            n = Vector((1, 0, 0)) - t * t.x
        n = n.normalized()
        frames.append((t, n, t.cross(n).normalized()))
    return pts, frames


def tube(path, radius, seg=8):
    pts, frames = _frames(path)
    bm = bmesh.new()
    rings = []
    for i, (p, (t, n, b)) in enumerate(zip(pts, frames)):
        rr = radius(i / (len(pts) - 1)) if callable(radius) else radius
        rings.append([bm.verts.new(p + (n * math.cos(TAU * k / seg) + b * math.sin(TAU * k / seg)) * rr)
                      for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _matrix(o):
    sx = o.get('sx', o.get('s', 1))
    sy = o.get('sy', o.get('s', 1))
    sz = o.get('sz', o.get('s', 1))
    S = Matrix.Diagonal((sx, sy, sz, 1))
    R = (Matrix.Rotation(o.get('rz', 0), 4, 'Z') @ Matrix.Rotation(o.get('ry', 0), 4, 'Y')
         @ Matrix.Rotation(o.get('rx', 0), 4, 'X'))
    T = Matrix.Translation((o.get('x', 0), o.get('y', 0), o.get('z', 0)))
    return T @ R @ S


def box_uvs(me, scale=1.0):
    """UV a proiezione box in metri: la normal map procedurale si ripete con
    la stessa densità su tutti i prop, indipendentemente dalla loro scala."""
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if axis == 0:
                u, v = co.y, co.z
            elif axis == 1:
                u, v = co.x, co.z
            else:
                u, v = co.x, co.y
            uv.data[li].uv = (u * scale, v * scale)
    return uv


# ------------------------------------------------------------ prop assembler

class Prop:
    """One prop: bmesh parts in the game frame merged into one mesh object
    named like the prop, with one material slot per material used."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def add(self, src, mat, bevel=0.0, seg=1, angle=0.55, **o):
        bmesh.ops.transform(src, matrix=_matrix(o), verts=src.verts)
        if bevel > 0:
            edges = [e for e in src.edges if e.is_manifold and e.calc_face_angle(0) > angle]
            if edges:
                try:
                    bmesh.ops.bevel(src, geom=edges, offset=bevel, offset_type='OFFSET',
                                    segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
                except Exception:
                    pass
        bmesh.ops.recalc_face_normals(src, faces=src.faces)
        if mat not in self.mats:
            self.mats.append(mat)
        slot = self.mats.index(mat)
        mapping = {}
        for f in src.faces:
            vs = []
            for v in f.verts:
                nv = mapping.get(v.index)
                if nv is None:
                    p = v.co
                    nv = self.bm.verts.new((p.x, -p.z, p.y))  # game frame -> Blender
                    mapping[v.index] = nv
                vs.append(nv)
            if len(set(vs)) >= 3:
                nf = self.bm.faces.new(vs)
                nf.material_index = slot
        src.free()
        return self

    def build(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(bpy.data.materials[m])
        for p in me.polygons:
            p.use_smooth = True
        try:
            me.set_sharp_from_angle(angle=math.radians(38))
        except Exception:
            pass
        box_uvs(me)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


# ------------------------------------------------------------ shared bits

def add_lantern(p, cx, cy, cz, s=1.0):
    """Hanging lantern (procedural createLantern at scale 1, richer profile)."""
    prof = [(0.001, -0.15), (0.12, -0.12), (0.19, -0.04), (0.20, 0.03), (0.14, 0.11), (0.001, 0.15)]
    p.add(lathe(prof, 12), "accent_glow", x=cx, y=cy, z=cz, sx=s, sy=s, sz=s)
    p.add(cyl(0.09 * s, 0.09 * s, 0.05 * s, 8), "gold", x=cx, y=cy + 0.16 * s, z=cz)
    p.add(cyl(0.11 * s, 0.13 * s, 0.04 * s, 8), "gold", x=cx, y=cy - 0.16 * s, z=cz)
    for dx in (-0.03, 0.0, 0.03):
        p.add(cyl(0.008 * s, 0.008 * s, 0.22 * s, 4), "gold",
              x=cx + dx * s, y=cy - 0.28 * s, z=cz)


# ------------------------------------------------------------ builders (game frame)

def build_house():
    # nominal createHouse(5, 4.2, 3.4): front is +z
    p = Prop("house")
    W, D, H = 5.0, 4.2, 3.4
    p.add(box(W + 0.3, 0.25, D + 0.3), "stone", x=0, y=0.12, z=0, bevel=0.04)
    p.add(box(W, H, D), "wall", x=0, y=H / 2 + 0.2, z=0, bevel=0.03)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.16, H, 0.16), "wood", x=sx * (W / 2 - 0.02), y=H / 2 + 0.2, z=sz * (D / 2 - 0.02), bevel=0.02)
    # layered flat roofs + eaves + ridge, like the procedural house
    p.add(box(W * 1.18, 0.16, D * 1.22), "roof", x=0, y=H + 0.24, z=0, bevel=0.03)
    p.add(box(W * 1.05, 0.2, D * 1.1), "roof", x=0, y=H + 0.42, z=0, bevel=0.03)
    for sx, rz in ((-1, -0.16), (1, 0.16)):
        p.add(box(W * 0.2, 0.14, D * 1.28), "roof", x=sx * W * 0.58, y=H + 0.22, z=0, rz=rz, bevel=0.02)
    p.add(box(0.14, 0.18, D * 1.3), "roof", x=0, y=H + 0.62, z=0, bevel=0.02)
    for iz in range(-2, 3):
        p.add(box(0.3, 0.1, 0.34), "roof", x=0, y=H + 0.74, z=iz * 1.0, bevel=0.02)
    # front window with frame bars and sill
    p.add(box(W * 0.42, H * 0.28, 0.06), "window_glow", x=0, y=H * 0.58 + 0.2, z=D / 2 + 0.04)
    for dx in (-W * 0.22, 0, W * 0.22):
        p.add(box(0.07, H * 0.28, 0.05), "wood_dark", x=dx, y=H * 0.58 + 0.2, z=D / 2 + 0.08)
    p.add(box(W * 0.48, 0.07, 0.05), "wood_dark", x=0, y=H * 0.58 + 0.2, z=D / 2 + 0.08)
    p.add(box(W * 0.52, 0.09, 0.16), "wood", x=0, y=H * 0.58 - H * 0.17, z=D / 2 + 0.08, bevel=0.02)
    # door, step, knob
    p.add(box(0.95, 2.0, 0.07), "wood_dark", x=0, y=1.2, z=D / 2 + 0.04, bevel=0.02)
    p.add(box(1.25, 0.14, 0.55), "stone", x=0, y=0.07, z=D / 2 + 0.3, bevel=0.03)
    p.add(sphere(0.05, 8, 6), "gold", x=0.32, y=1.2, z=D / 2 + 0.1)
    # side windows
    for sx in (-1, 1):
        p.add(box(0.06, 0.8, 1.1), "window_glow", x=sx * (W / 2 + 0.03), y=2.1, z=0.4)
    # hanging lantern by the door
    p.add(tube([(1.7, 2.85, D / 2), (1.7, 2.85, D / 2 + 0.45), (1.7, 2.72, D / 2 + 0.45)], 0.025, 6), "wood_dark")
    add_lantern(p, 1.7, 2.62, D / 2 + 0.45, 0.34)
    # Dettaglio v3: coppi sul tetto, travetti di gronda, angoli rialzati,
    # reticolo completo della finestra, fascia dipinta sotto la gronda.
    for iz in range(-2, 3):
        p.add(cyl(0.045, 0.045, W * 1.16, 6), "roof", x=0, y=H + 0.55, z=iz * 0.92, rz=math.pi / 2)
    p.add(cyl(0.06, 0.06, D * 1.32, 6), "roof", x=0, y=H + 0.76, z=0, rx=math.pi / 2)
    for dx in range(-2, 3):
        p.add(box(0.08, 0.08, 0.55), "wood_dark", x=dx * 1.02, y=H + 0.18, z=D / 2 + 0.28, rx=0.1)
        p.add(box(0.08, 0.08, 0.55), "wood_dark", x=dx * 1.02, y=H + 0.18, z=-D / 2 - 0.28, rx=-0.1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(cone(0.07, 0.34, 5), "roof", x=sx * W * 0.6, y=H + 0.5, z=sz * D * 0.6,
                  rx=-sz * 0.6, rz=sx * 1.1)
        p.add(box(0.24, H * 0.1, 0.05), "accent", x=sx * W * 0.34, y=H * 0.86, z=D / 2 + 0.05)
    for dx in (-W * 0.14, W * 0.14):
        p.add(box(0.05, H * 0.28, 0.05), "wood_dark", x=dx, y=H * 0.58 + 0.2, z=D / 2 + 0.1)
    p.add(box(W * 0.46, 0.05, 0.05), "wood_dark", x=0, y=H * 0.47 + 0.2, z=D / 2 + 0.1)
    p.add(torus(0.05, 0.012, 10, 5), "gold", x=0.32, y=1.02, z=D / 2 + 0.11, rx=math.pi / 2)
    return p.build()


def build_bridge():
    # origin at bridge centre; world.ts places the group at z=-9
    p = Prop("bridge")
    for i in range(9):
        z = -4 + i
        y = 0.4 + math.sin(i / 8 * math.pi) * 1.4
        slope = math.atan2(1.4 * math.pi / 8 * math.cos(i / 8 * math.pi), 1.0)
        p.add(box(3.8, 0.28, 1.05), "stone", x=0, y=y, z=z, rx=slope, bevel=0.04)
        for sx in (-1.85, 1.85):
            p.add(cyl(0.09, 0.09, 0.9, 6), "wood_dark", x=sx, y=y + 0.55, z=z)
            p.add(sphere(0.11, 8, 6), "gold", x=sx, y=y + 1.05, z=z)
    for sx in (-1.85, 1.85):
        pts = [(sx, 1.55 + math.sin(i / 8 * math.pi) * 1.4, -4 + i) for i in range(9)]
        p.add(tube(pts, 0.055, 6), "accent")
        pts2 = [(sx, 1.15 + math.sin(i / 8 * math.pi) * 1.4, -4 + i) for i in range(9)]
        p.add(tube(pts2, 0.035, 6), "accent")
        low = [(sx, 0.18 + math.sin(i / 8 * math.pi) * 1.4, -4 + i) for i in range(9)]
        p.add(tube(low, 0.09, 6), "stone_dark")
    # Dettaglio v3: giunti del ponte, balaustre a pilastrini, conci dell'arco.
    for i in range(9):
        z = -4 + i
        y = 0.4 + math.sin(i / 8 * math.pi) * 1.4
        p.add(box(3.62, 0.05, 0.07), "stone_dark", x=0, y=y - 0.16, z=z - 0.5, bevel=0.01)
        p.add(box(3.6, 0.14, 0.3), "stone", x=0, y=y - 0.24, z=z, bevel=0.02)
    for i in range(17):
        z = -4 + i * 0.5
        y = 0.4 + math.sin(max(0, min(8, i / 2)) / 8 * math.pi) * 1.4
        for sx in (-1.85, 1.85):
            p.add(box(0.055, 0.62, 0.055), "stone", x=sx, y=y + 0.32, z=z, bevel=0.008)
    for sx in (-1.85, 1.85):
        for z in (-4.4, 4.4):
            p.add(cyl(0.16, 0.18, 0.3, 8), "stone", x=sx, y=0.55, z=z)
            p.add(sphere(0.17, 10, 8), "stone", x=sx, y=0.78, z=z, sy=0.85)
    return p.build()


def build_embankment():
    p = Prop("embankment")
    for zc in (-5.6, -12.4):
        p.add(box(58, 0.7, 1.2), "stone", x=0, y=0.15, z=zc, bevel=0.03)
        p.add(box(58, 0.35, 0.6), "stone_dark", x=0, y=0.55, z=zc, bevel=0.02)
        # sloped water face
        p.add(box(58, 0.9, 0.18), "stone_dark", x=0, y=0.05, z=zc + (0.85 if zc == -5.6 else -0.85),
                rx=(0.5 if zc == -5.6 else -0.5))
        for k in range(-9, 10):
            x = k * 2.9
            p.add(box(0.1, 0.72, 1.26), "stone_dark", x=x, y=0.2, z=zc)
            if k % 2 == 0:
                p.add(box(0.45, 0.55, 1.25), "stone", x=x + 1.45, y=0.75, z=zc, bevel=0.03)
                # anello d'ormeggio e muschio sulla pietra
                p.add(torus(0.09, 0.02, 10, 5), "gold", x=x + 1.45, y=0.52, z=zc + 0.66, rx=math.pi / 2)
                p.add(ico(0.12, 1, 0.2, seed=k + 60), "foliage_dark", x=x + 1.2, y=0.8, z=zc + 0.5, sy=0.5)
        # gradini verso l'acqua
        for k in range(3):
            p.add(box(1.4, 0.16, 0.4), "stone", x=4.6, y=0.42 - k * 0.14, z=zc + (0.7 + k * 0.38) * (1 if zc < -8 else -1), bevel=0.02)
    return p.build()


def build_stone_path():
    p = Prop("stonePath")
    p.add(box(3.4, 0.04, 22), "stone", x=0, y=0.02, z=2, bevel=0.01)
    for i in range(9):
        p.add(box(3.6, 0.05, 0.18), "stone_dark", x=0, y=0.03, z=-7 + i * 2.4)
    rnd = random.Random(23)
    for i in range(19):
        z = -8.5 + i * 1.15
        for sx in (-1.85, 1.85):
            r = 0.09 + rnd.uniform(0, 0.05)
            p.add(ico(r, 1, 0.15, seed=i * 3 + (1 if sx > 0 else 2)), "stone",
                  x=sx + rnd.uniform(-0.05, 0.05), y=0.035, z=z, sy=0.55,
                  rx=rnd.uniform(0, 3), rz=rnd.uniform(0, 3))
    return p.build()


def build_skyline():
    p = Prop("skyline")
    cols = ["sky_a", "sky_b", "sky_c"]
    for i in range(15):
        x = -32 + i * 4.6
        h = 5 + ((i * 37) % 9)
        z = -27 - (i % 3) * 3
        p.add(box(2.8, h, 2.8), cols[i % 3], x=x, y=h / 2, z=z, bevel=0.04)
        p.add(box(1.2, 0.5, 1.2), cols[i % 3], x=x, y=h + 0.25, z=z, bevel=0.03)
        if i % 4 == 0:
            p.add(cyl(0.02, 0.03, 1.6, 5), "stone_dark", x=x, y=h + 1.2, z=z)
            p.add(sphere(0.09, 6, 5), "window_cool", x=x, y=h + 2.0, z=z)
        win_mat = "window_cool" if i % 2 else "window_glow"
        for row in range(int(h / 1.4)):
            for col in range(2):
                if (i * 7 + row * 3 + col) % 4 == 3:
                    wm = "glass_dark"
                else:
                    wm = win_mat
                p.add(box(0.34, 0.16, 0.05), wm,
                      x=x - 0.55 + col * 1.1, y=1 + row * 1.3, z=z + 1.43)
        # Dettaglio v3: serbatoi, antenne, balconi, passerelle fra i blocchi.
        if i % 2 == 0:
            p.add(cyl(0.42, 0.42, 0.9, 8), "stone_dark", x=x + 0.6, y=h + 0.95, z=z - 0.4)
            p.add(cyl(0.46, 0.46, 0.08, 8), "frame_metal", x=x + 0.6, y=h + 1.44, z=z - 0.4)
        if i % 3 == 1:
            p.add(cyl(0.03, 0.05, 2.2, 5), "stone_dark", x=x - 0.8, y=h + 1.35, z=z)
            p.add(sphere(0.08, 6, 5), "accent_glow", x=x - 0.8, y=h + 2.5, z=z)
        if i % 3 == 2:
            p.add(box(2.2, 0.1, 0.9), "frame_metal", x=x, y=h * 0.62, z=z + 1.3, bevel=0.02)
            p.add(box(2.0, 0.5, 0.06), "cyan_glow", x=x, y=h * 0.62 + 0.35, z=z + 1.7)
    # passerelle sospese fra torri vicine
    for i in (2, 6, 10):
        x = -32 + i * 4.6
        p.add(box(4.6, 0.08, 0.5), "frame_metal", x=x + 2.3, y=3.2 + i * 0.3, z=-26 - (i % 3) * 3, bevel=0.02)
    return p.build()


def build_lantern():
    p = Prop("lantern")
    add_lantern(p, 0, 0, 0, 1.0)
    return p.build()


def build_lantern_post():
    p = Prop("lanternPost")
    p.add(box(0.4, 0.18, 0.4), "stone", x=0, y=0.09, z=0, bevel=0.03)
    p.add(cyl(0.055, 0.085, 2.3, 6), "wood_dark", x=0, y=1.25, z=0)
    p.add(box(0.78, 0.08, 0.08), "wood_dark", x=0.32, y=2.28, z=0, rz=0.06, bevel=0.01)
    p.add(tube([(0, 1.95, 0), (0.45, 2.18, 0)], 0.025, 5), "wood_dark")
    add_lantern(p, 0.62, 1.98, 0, 0.7)
    return p.build()


def build_bush():
    p = Prop("bush")
    prof = [(0.20, 0.0), (0.26, 0.03), (0.30, 0.22), (0.34, 0.32), (0.30, 0.36)]
    p.add(lathe(prof, 9), "pot", x=0, y=0, z=0)
    p.add(cyl(0.27, 0.27, 0.05, 9), "soil", x=0, y=0.36, z=0)
    p.add(ico(0.37, 2, 0.12, seed=5), "foliage", x=-0.13, y=0.62, z=0, sy=1.1)
    p.add(ico(0.31, 2, 0.12, seed=9), "foliage_dark", x=0.21, y=0.56, z=0.06, sy=0.95)
    p.add(ico(0.24, 2, 0.15, seed=13), "foliage", x=0.02, y=0.82, z=-0.1, sy=0.9)
    for i in range(5):
        a = i * 1.35
        p.add(ico(0.065, 1, 0.1, seed=20 + i), "accent" if i % 2 == 0 else "gold_glow",
              x=math.cos(a) * 0.32, y=0.72 + (i % 2) * 0.14, z=math.sin(a) * 0.3 + 0.1)
    return p.build()


def build_willow():
    p = Prop("willow")
    trunk_pts = [(0, -0.1, 0), (0.10, 1.1, 0.04), (-0.04, 2.25, -0.03)]
    p.add(tube(trunk_pts, lambda t: 0.24 - 0.12 * t, 7), "trunk")
    p.add(cyl(0.34, 0.44, 0.22, 7), "stone_dark", x=0, y=0.08, z=0)
    for i in range(7):
        a = i / 7 * TAU
        ex, ez = math.cos(a) * 1.4, math.sin(a) * 1.4
        mx, mz = math.cos(a) * 0.8, math.sin(a) * 0.8
        curve = []
        for k in range(6):
            t = k / 5
            bx = (1 - t) ** 2 * 0 + 2 * (1 - t) * t * mx + t * t * ex
            by = (1 - t) ** 2 * 2.3 + 2 * (1 - t) * t * 2.05 + t * t * 0.95
            bz = (1 - t) ** 2 * 0 + 2 * (1 - t) * t * mz + t * t * ez
            curve.append((bx, by, bz))
        p.add(tube(curve, lambda t: 0.03 * (1 - t) + 0.008, 5), "trunk")
        mat = "foliage" if i % 2 else "foliage_dark"
        p.add(ico(0.34, 1, 0.15, seed=30 + i), mat, x=ex, y=0.8, z=ez, sy=1.45, ry=a)
        p.add(ico(0.22, 1, 0.15, seed=40 + i), "foliage_dark" if i % 2 else "foliage",
              x=mx * 1.15, y=1.45, z=mz * 1.15, sy=1.3, ry=a + 0.5)
        # v3: fronde pendule che scendono dai rami (salice piangente).
        for j in range(3):
            t = 0.4 + j * 0.25
            bx = 2 * (1 - t) * t * mx + t * t * ex
            by = (1 - t) ** 2 * 2.3 + 2 * (1 - t) * t * 2.05 + t * t * 0.95
            bz = 2 * (1 - t) * t * mz + t * t * ez
            drop = 0.65 + j * 0.3
            p.add(tube([(bx, by, bz), (bx + 0.06, by - drop * 0.5, bz + 0.03),
                        (bx + 0.02, by - drop, bz + 0.07)], 0.012, 4), "trunk")
            p.add(ico(0.1, 1, 0.22, seed=60 + i * 3 + j), mat,
                  x=bx + 0.02, y=by - drop, z=bz + 0.07, sy=1.8)
    p.add(ico(1.15, 2, 0.07, seed=3), "foliage", x=0, y=2.8, z=0, sy=0.72)
    return p.build()


def build_tea_house():
    p = Prop("teaHouse")
    p.add(box(6.6, 0.2, 4.3), "wood", x=0, y=0.1, z=0, bevel=0.03)
    p.add(box(7.0, 0.12, 4.7), "wood_dark", x=0, y=0.24, z=0, bevel=0.02)
    for sx in (-2.8, 2.8):
        for sz in (-1.6, 1.6):
            p.add(box(0.2, 3.1, 0.2), "wood", x=sx, y=1.7, z=sz, bevel=0.02)
    # paper screens back and sides
    p.add(box(5.4, 2.2, 0.06), "paper", x=0, y=1.6, z=-1.62)
    for sx in (-2.82, 2.82):
        p.add(box(0.06, 2.2, 3.0), "paper", x=sx, y=1.6, z=0)
    for dx in (-1.8, 0, 1.8):
        p.add(box(0.07, 2.2, 0.05), "wood_dark", x=dx, y=1.6, z=-1.58)
    # double eave roofs
    p.add(box(7.8, 0.16, 5.1), "roof", x=0, y=3.25, z=0, bevel=0.03)
    p.add(box(7.2, 0.2, 4.8), "roof", x=0, y=3.42, z=0, bevel=0.03)
    p.add(box(7.5, 0.12, 0.3), "roof", x=0, y=3.55, z=0, bevel=0.02)
    # counter, cloth and stools
    p.add(box(2.4, 0.8, 0.7), "wood", x=0, y=0.65, z=1.2, bevel=0.03)
    p.add(box(1.6, 0.06, 0.8), "paper_white", x=0, y=1.08, z=1.2)
    for sx in (-1.1, 1.1):
        p.add(cyl(0.22, 0.26, 0.45, 8), "wood_light", x=sx, y=0.42, z=1.95)
    # steps front
    p.add(box(2.0, 0.14, 0.5), "stone", x=0, y=0.07, z=2.25, bevel=0.03)
    for x in (-2.2, 0, 2.2):
        p.add(tube([(x, 3.1, 1.85), (x, 3.1, 2.2)], 0.02, 5), "wood_dark")
        add_lantern(p, x, 2.78, 2.2, 0.7)
    # Dettaglio v3: coppi e travi del doppio tetto, suppellettili da tè,
    # cuscini, menù e lampada interna.
    for iz in range(-2, 3):
        p.add(cyl(0.05, 0.05, 7.0, 6), "roof", x=0, y=3.52, z=iz * 0.95, rz=math.pi / 2)
    for dx in range(-3, 4):
        p.add(box(0.09, 0.09, 0.7), "wood_dark", x=dx * 1.0, y=3.08, z=2.0, rx=0.14)
    p.add(cyl(0.07, 0.07, 4.8, 6), "roof", x=0, y=3.68, z=0, rx=math.pi / 2)
    # teiera, tazze, vassoio
    p.add(sphere(0.14, 10, 8), "accent", x=-0.4, y=1.16, z=1.2, sy=0.8)
    p.add(tube([(-0.28, 1.18, 1.2), (-0.12, 1.3, 1.22)], 0.025, 5), "accent")
    p.add(torus(0.08, 0.015, 10, 5), "accent", x=-0.52, y=1.2, z=1.2, ry=math.pi / 2)
    for k in range(3):
        p.add(cyl(0.05, 0.035, 0.07, 8), "paper_white", x=0.1 + k * 0.16, y=1.15, z=1.18)
    p.add(box(0.9, 0.03, 0.5), "wood_light", x=-0.15, y=1.12, z=1.2, bevel=0.01)
    for sx in (-1.1, 1.1):
        p.add(box(0.42, 0.12, 0.42), "accent", x=sx, y=0.36, z=1.95, bevel=0.05)
    # menù appeso e lanterna interna
    p.add(box(0.34, 0.5, 0.03), "paper_white", x=2.0, y=2.5, z=1.7)
    for k in range(3):
        p.add(box(0.24, 0.02, 0.02), "ink", x=2.0, y=2.62 - k * 0.1, z=1.72)
    add_lantern(p, 0.0, 2.55, 0.0, 0.55)
    return p.build()


def build_calligraphy_table():
    p = Prop("calligraphyTable")
    p.add(box(2.4, 0.12, 1.1), "wood_light", x=0, y=0.82, z=0, bevel=0.03)
    for sx in (-0.95, 0.95):
        for sz in (-0.38, 0.38):
            p.add(box(0.11, 0.8, 0.11), "wood", x=sx, y=0.4, z=sz, bevel=0.02)
    p.add(box(2.1, 0.06, 0.85), "wood", x=0, y=0.22, z=0)
    p.add(box(1.6, 0.03, 0.7), "paper_white", x=-0.1, y=0.9, z=0, ry=0.06)
    p.add(box(0.28, 0.07, 0.2), "paper", x=-0.95, y=0.92, z=-0.25, ry=0.3)
    p.add(box(0.22, 0.06, 0.14), "ink", x=-0.45, y=0.93, z=0.22, bevel=0.01)
    p.add(tube([(0.18, 0.96, -0.05), (0.38, 1.02, 0.12), (0.58, 0.97, 0.26)], 0.025, 6), "wood_light")
    p.add(cone(0.03, 0.12, 6), "ink", x=0.16, y=0.95, z=-0.07, rz=0.9)
    # paper roll along back edge (axis x)
    p.add(cyl(0.055, 0.055, 1.5, 10), "paper_white", x=-0.2, y=0.95, z=-0.42, rz=math.pi / 2)
    for sx in (-0.55, 0.75):
        p.add(cyl(0.06, 0.08, 0.16, 8), "ink", x=sx, y=0.96, z=0.32)
    return p.build()


def build_clinic():
    p = Prop("clinic")
    p.add(box(4.7, 0.25, 3.7), "stone", x=0, y=0.12, z=0, bevel=0.04)
    p.add(box(4.4, 3.0, 3.4), "clinic_wall", x=0, y=1.65, z=0, bevel=0.05)
    p.add(box(4.7, 0.22, 3.7), "frame_metal", x=0, y=3.22, z=0, bevel=0.03)
    p.add(box(2.0, 1.4, 0.08), "glass", x=-0.8, y=1.45, z=1.73)
    p.add(box(0.95, 2.1, 0.08), "glass", x=1.35, y=1.3, z=1.73)
    p.add(box(2.2, 0.12, 0.35), "teal_glow", x=-0.4, y=2.55, z=1.78, bevel=0.02)
    p.add(box(0.8, 0.22, 0.07), "teal_glow", x=0, y=2.5, z=1.79)
    p.add(box(0.22, 0.8, 0.07), "teal_glow", x=0, y=2.5, z=1.79)
    p.add(box(4.5, 0.1, 0.7), "teal_glow", x=0, y=2.32, z=1.95, rx=0.18, bevel=0.02)
    p.add(box(1.3, 0.18, 0.6), "stone", x=0.6, y=0.09, z=2.05, bevel=0.03)
    for sx in (-1, 1):
        p.add(box(0.06, 0.9, 1.2), "glass", x=sx * 2.22, y=1.9, z=0.3)
    return p.build()


def build_lab_pavilion():
    p = Prop("labPavilion")
    p.add(box(8.2, 0.22, 6.2), "frame_metal", x=0, y=0.11, z=0, bevel=0.04)
    p.add(box(7.6, 0.06, 5.6), "cyan_glow", x=0, y=0.24, z=0)
    for sx in (-3.8, 3.8):
        for sz in (-2.8, 2.8):
            p.add(box(0.17, 3.6, 0.17), "frame_metal", x=sx, y=1.9, z=sz, bevel=0.02)
    p.add(box(8.1, 0.18, 6.1), "frame_metal", x=0, y=3.75, z=0, bevel=0.03)
    p.add(box(7.6, 0.08, 5.6), "glass_lab", x=0, y=3.62, z=0)
    p.add(box(7.6, 2.6, 0.05), "glass_lab", x=0, y=1.9, z=-2.82)
    for sx in (-3.82, 3.82):
        p.add(box(0.05, 2.6, 5.6), "glass_lab", x=sx, y=1.9, z=0)
    for x in (-2.5, 0, 2.5):
        p.add(torus(0.7, 0.03, 24, 6), "cyan_glow", x=x, y=2.2, z=0)
        p.add(cyl(0.015, 0.015, 1.9, 5), "cyan_glow", x=x, y=1.2, z=0)
    p.add(cyl(0.3, 0.42, 1.1, 10), "frame_metal", x=0, y=0.75, z=0)
    p.add(ico(0.26, 1, 0.08, seed=4), "gold_glow", x=0, y=1.55, z=0)
    p.add(torus(1.1, 0.035, 28, 6), "cyan_glow", x=0, y=0.3, z=0)
    return p.build()


def build_loom():
    p = Prop("loom")
    for sx in (-1.1, 1.1):
        p.add(box(0.13, 1.85, 0.13), "wood", x=sx, y=0.92, z=-0.45, bevel=0.02)
        p.add(box(0.13, 1.85, 0.13), "wood", x=sx, y=0.92, z=0.45, bevel=0.02)
        p.add(box(0.12, 0.12, 1.05), "wood", x=sx, y=1.78, z=0)
        p.add(box(0.12, 0.12, 1.05), "wood", x=sx, y=0.28, z=0)
    p.add(cyl(0.055, 0.055, 2.3, 8), "wood_light", x=0, y=1.78, z=0, rz=math.pi / 2)
    p.add(cyl(0.055, 0.055, 2.3, 8), "wood_light", x=0, y=0.28, z=0, rz=math.pi / 2)
    # warp threads
    for i in range(13):
        x = -1.0 + i * (2.0 / 12)
        p.add(cyl(0.012, 0.012, 1.45, 4), "paper_white", x=x, y=1.03, z=0)
    # woven silk lower half with accent stripe
    p.add(box(2.0, 0.62, 0.035), "silk", x=0, y=0.62, z=0.05)
    p.add(box(2.0, 0.09, 0.04), "accent", x=0, y=0.82, z=0.06)
    p.add(box(2.2, 0.1, 0.9), "wood", x=0, y=0.12, z=0.25, bevel=0.02)
    p.add(box(1.8, 0.5, 0.35), "wood_light", x=0, y=0.42, z=0.72, bevel=0.03)
    # shuttle
    p.add(box(0.42, 0.05, 0.09), "wood_dark", x=0.7, y=1.02, z=0.12, ry=0.3, bevel=0.02)
    return p.build()


def build_delivery_bike():
    # length along x, like the procedural bike
    p = Prop("deliveryBike")
    rear, front = (-0.55, 0.24, 0), (0.55, 0.24, 0)
    seat, head, crank = (-0.32, 0.78, 0), (0.42, 0.82, 0), (0.0, 0.32, 0)
    for hub in (rear, front):
        p.add(torus(0.22, 0.04, 18, 6), "dark_metal", x=hub[0], y=hub[1], z=hub[2], rz=math.pi / 2)
        p.add(sphere(0.055, 8, 6), "gold", x=hub[0], y=hub[1], z=hub[2])
        for k in range(3):
            a = k * TAU / 3 + hub[0]
            rim = (hub[0], hub[1] + 0.2 * math.cos(a), hub[2] + 0.2 * math.sin(a))
            p.add(tube([hub, rim], 0.012, 5), "dark_metal")
    p.add(tube([rear, seat], 0.03, 6), "bike_yellow")
    p.add(tube([seat, head], 0.03, 6), "bike_yellow")
    p.add(tube([head, front], 0.028, 6), "bike_yellow")
    p.add(tube([head, crank], 0.032, 6), "bike_yellow")
    p.add(tube([crank, rear], 0.028, 6), "bike_yellow")
    p.add(tube([(head[0] - 0.05, 0.95, -0.22), (head[0] - 0.05, 0.95, 0.22)], 0.022, 6), "dark_metal")
    p.add(box(0.34, 0.08, 0.2), "dark_metal", x=seat[0], y=seat[1] + 0.08, z=0, bevel=0.02)
    p.add(box(0.55, 0.5, 0.45), "bike_yellow", x=0.52, y=0.78, z=0, bevel=0.04)
    p.add(box(0.58, 0.08, 0.48), "dark_metal", x=0.52, y=1.06, z=0, bevel=0.02)
    p.add(torus(0.11, 0.02, 14, 5), "dark_metal", x=crank[0], y=crank[1], z=0.1, rx=0)
    return p.build()


def build_rocks():
    p = Prop("rocks")
    rnd = random.Random(11)
    for i in range(9):
        x = rnd.uniform(-8, 8)
        z = rnd.uniform(-9, 9)
        r = 0.3 + (i % 4) * 0.08
        p.add(ico(r, 1, 0.18, seed=50 + i), "rock",
              x=x, y=0.1, z=z, sy=0.7, rx=rnd.uniform(0, 3), ry=rnd.uniform(0, 3), rz=rnd.uniform(0, 3))
    return p.build()


def build_sampan():
    # Barca sul canale, prua verso +x, lunghezza ~3.6 come la procedurale.
    p = Prop("sampan")
    hull_pts = [(-1.7, 0.32, 0), (-1.2, 0.18, 0.42), (-0.4, 0.10, 0.52), (0.5, 0.10, 0.5), (1.3, 0.16, 0.34), (1.8, 0.34, 0)]
    for side_z in (1, -1):
        path = [(x, y, z * side_z) for x, y, z in hull_pts]
        p.add(tube(path, 0.05, 5), "wood_dark")
    for k in range(7):
        t = k / 6
        x = -1.7 + t * 3.5
        hw = 0.42 * math.sin(math.pi * min(1.0, max(0.05, t * 1.15)))
        p.add(box(0.42, 0.06, hw * 2), "wood", x=x, y=0.34, z=0, bevel=0.02)
    p.add(box(1.4, 0.4, 0.9), "paper", x=-0.35, y=0.6, z=0, bevel=0.04)
    p.add(lathe([(0.55, 0.0), (0.62, 0.12), (0.2, 0.3), (0.0, 0.32)], 10), "roof", x=-0.35, y=0.8, z=0)
    p.add(cyl(0.015, 0.015, 1.6, 5), "wood_dark", x=1.35, y=0.5, z=-0.3, rz=0.5)
    p.add(box(0.5, 0.03, 0.18), "wood_dark", x=2.1, y=0.16, z=-0.3, rz=0.35)
    add_lantern(p, 1.35, 1.35, -0.28, 0.4)
    p.add(ico(0.3, 1, 0.12, seed=77), "foliage", x=-0.3, y=0.42, z=0.35, sy=0.5)
    # Dettaglio v3: centine della copertura, ceste di carico, pertica, corde.
    for k in range(4):
        p.add(torus(0.62, 0.022, 16, 5), "wood_light", x=-0.35, y=0.82, z=0, ry=k * 0.35, rx=math.pi / 2)
    p.add(box(0.5, 0.34, 0.4), "wood_light", x=0.55, y=0.5, z=0.16, bevel=0.03, ry=0.2)
    p.add(cyl(0.16, 0.12, 0.22, 8), "wood_light", x=0.55, y=0.78, z=0.16)
    p.add(cyl(0.02, 0.02, 2.2, 5), "wood_dark", x=0.9, y=0.7, z=-0.4, rz=1.0)
    p.add(tube([(-1.2, 0.42, 0.3), (-0.2, 0.38, 0.5), (0.6, 0.4, 0.45)], 0.012, 4), "paper_white")
    p.add(tube([(-1.2, 0.42, -0.3), (-0.2, 0.38, -0.5), (0.6, 0.4, -0.45)], 0.012, 4), "paper_white")
    p.add(ico(0.16, 1, 0.2, seed=78), "foliage_dark", x=-0.9, y=0.44, z=-0.3, sy=0.5)
    return p.build()


# ------------------------------------------------------------ nuovi prop di scena (v3)

def build_stone_lantern():
    p = Prop("stoneLantern")
    p.add(box(0.5, 0.14, 0.5), "stone", y=0.07, bevel=0.03)
    p.add(cyl(0.14, 0.2, 0.16, 8), "stone", y=0.2)
    p.add(cyl(0.07, 0.09, 0.7, 8), "stone", y=0.6)
    p.add(cyl(0.22, 0.16, 0.08, 8), "stone", y=0.98)
    p.add(box(0.32, 0.26, 0.32), "stone", y=1.15, bevel=0.02)
    p.add(box(0.22, 0.18, 0.22), "window_glow", y=1.15)
    p.add(lathe([(0.34, 0.0), (0.26, 0.1), (0.05, 0.2), (0.0, 0.22)], 8), "stone", y=1.3)
    p.add(sphere(0.06, 8, 6), "stone", y=1.55)
    p.add(cone(0.045, 0.12, 6), "stone", y=1.64)
    p.add(ico(0.1, 1, 0.2, seed=51), "foliage_dark", x=0.18, y=0.08, z=0.18, sy=0.5)
    return p.build()


def build_garden_wall():
    p = Prop("gardenWall")
    p.add(box(7.6, 0.22, 0.5), "stone", y=0.11, bevel=0.02)
    p.add(box(7.4, 2.2, 0.32), "wall", y=1.32, bevel=0.02)
    # cappello di tegole
    p.add(box(7.8, 0.12, 0.55), "roof", y=2.5, bevel=0.02)
    p.add(box(7.6, 0.1, 0.4), "roof", y=2.62, bevel=0.02)
    p.add(cyl(0.06, 0.06, 7.7, 5), "roof", y=2.7, rz=math.pi / 2)
    for ix in range(-3, 4):
        for sz in (-1, 1):
            p.add(cyl(0.05, 0.05, 0.5, 5), "roof", x=ix * 1.1, y=2.6, z=sz * 0.2, rx=math.pi / 2)
    # finestra reticolata con carta dietro
    p.add(box(1.3, 0.9, 0.05), "paper", x=-1.9, y=1.5, z=0.17)
    for k in range(-2, 3):
        p.add(box(0.05, 0.9, 0.06), "wood_dark", x=-1.9 + k * 0.28, y=1.5, z=0.18)
    p.add(box(1.3, 0.05, 0.06), "wood_dark", x=-1.9, y=1.5, z=0.18)
    p.add(box(1.4, 0.07, 0.1), "wood", x=-1.9, y=1.02, z=0.18, bevel=0.01)
    # porta lunare (apertura scura + cornice)
    p.add(cyl(0.62, 0.62, 0.06, 20), "ink", x=2.1, y=1.3, z=0.12, rx=math.pi / 2)
    p.add(torus(0.64, 0.06, 20, 6), "stone_dark", x=2.1, y=1.3, z=0.16, rx=math.pi / 2)
    p.add(box(1.1, 0.12, 0.1), "stone", x=2.1, y=0.62, z=0.3, bevel=0.02)
    p.add(ico(0.16, 1, 0.2, seed=52), "foliage_dark", x=3.2, y=2.3, z=0.1, sy=0.6)
    return p.build()


def build_bamboo():
    p = Prop("bamboo")
    rnd = random.Random(13)
    for i in range(6):
        a = i / 6 * TAU
        bx = math.cos(a) * (0.2 + rnd.uniform(0, 0.5))
        bz = math.sin(a) * (0.2 + rnd.uniform(0, 0.5))
        h = 3.4 + rnd.uniform(0, 1.8)
        lean = (rnd.uniform(-0.35, 0.35), rnd.uniform(-0.2, 0.2))
        nseg = 6
        for s in range(nseg):
            y0 = h * s / nseg
            x0 = bx + lean[0] * (s / nseg) ** 1.5
            z0 = bz + lean[1] * (s / nseg) ** 1.5
            p.add(cyl(0.045 - s * 0.004, 0.055 - s * 0.004, h / nseg - 0.03, 6), "foliage",
                  x=x0, y=y0 + h / nseg / 2, z=z0)
            p.add(torus(0.05, 0.012, 8, 4), "foliage_dark", x=x0, y=y0 + h / nseg, z=z0)
        for k in range(5):
            yy = h * (0.5 + 0.12 * k)
            ang = rnd.uniform(0, TAU)
            p.add(ico(0.28, 1, 0.25, seed=i * 7 + k), "foliage" if k % 2 else "foliage_dark",
                  x=bx + lean[0] + math.cos(ang) * 0.35, y=yy, z=bz + lean[1] + math.sin(ang) * 0.35,
                  sx=1.5, sy=0.35, sz=0.7, ry=ang)
    p.add(ico(0.5, 1, 0.15, seed=99), "foliage_dark", y=0.12, sy=0.4)
    return p.build()


def build_lotus():
    p = Prop("lotus")
    rnd = random.Random(17)
    for i in range(7):
        r = 0.25 + rnd.uniform(0, 0.2)
        x, z = rnd.uniform(-1.1, 1.1), rnd.uniform(-1.1, 1.1)
        p.add(cyl(r, r * 1.02, 0.02, 9), "foliage" if i % 2 else "foliage_dark",
              x=x, y=0.16, z=z, ry=rnd.uniform(0, 3), bevel=0.008)
    for i in range(3):
        a = i / 3 * TAU + 0.4
        x, z = math.cos(a) * 0.7, math.sin(a) * 0.7
        p.add(cyl(0.02, 0.02, 0.5, 4), "foliage_dark", x=x, y=0.4, z=z)
        for k in range(5):
            ang = k / 5 * TAU
            p.add(ico(0.09, 1, 0.2, seed=80 + i * 5 + k), "accent",
                  x=x + math.cos(ang) * 0.08, y=0.65, z=z + math.sin(ang) * 0.08, sy=1.4)
        p.add(ico(0.05, 1), "gold_glow", x=x, y=0.68, z=z)
        p.add(cyl(0.05, 0.07, 0.05, 6), "foliage_dark", x=x, y=0.62, z=z)
    return p.build()


def build_banner():
    p = Prop("banner")
    p.add(box(0.4, 0.16, 0.4), "stone", y=0.08, bevel=0.02)
    p.add(cyl(0.05, 0.07, 3.2, 6), "wood_dark", y=1.68)
    p.add(box(0.9, 0.06, 0.06), "wood_dark", x=0.42, y=3.2, rz=0.04, bevel=0.01)
    p.add(box(0.62, 1.9, 0.03), "accent", x=0.62, y=2.2, bevel=0.01)
    p.add(box(0.62, 0.06, 0.05), "gold", x=0.62, y=3.14)
    p.add(box(0.5, 0.5, 0.04), "paper_white", x=0.62, y=2.4, z=0.03)
    p.add(torus(0.08, 0.012, 10, 5), "gold", x=0.62, y=1.24, z=0.0, rx=math.pi / 2)
    for k in range(3):
        px = 0.56 + k * 0.06
        p.add(tube([(px, 1.22, 0), (px, 1.05, 0.02), (px, 0.95, 0)], 0.008, 4), "accent")
    return p.build()


def build_pagoda():
    p = Prop("pagoda")
    p.add(box(2.6, 0.3, 2.6), "stone", y=0.15, bevel=0.03)
    for tier in range(5):
        y = 0.3 + tier * 1.5
        s = 1.0 - tier * 0.14
        p.add(box(1.6 * s, 1.0, 1.6 * s), "wall", y=y + 0.5, bevel=0.02)
        p.add(box(0.5 * s, 0.7 * s, 0.06), "window_glow", x=0, y=y + 0.55, z=0.82 * s)
        p.add(lathe([(1.5 * s, 0.0), (1.1 * s, 0.22), (0.35 * s, 0.45), (0.0, 0.5)], 4),
              "roof", y=y + 1.0, ry=math.pi / 4)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.add(cone(0.05, 0.3, 4), "roof", x=sx * 1.3 * s, y=y + 1.18, z=sz * 1.3 * s,
                      rz=sx * 1.0, rx=-sz * 0.6)
        for sx in (-1, 1):
            p.add(cyl(0.02, 0.02, 0.5, 4), "gold", x=sx * 1.55 * s, y=y + 1.05, z=0, rz=math.pi / 2)
    p.add(cyl(0.02, 0.06, 1.2, 6), "gold", y=8.0)
    for k in range(3):
        p.add(sphere(0.07, 8, 6), "gold", y=8.2 + k * 0.18)
    return p.build()


def build_grass_tufts():
    # Scatter deterministico sulle rive: niente sentiero, stagno koi, spawn.
    p = Prop("grassTufts")
    rnd = random.Random(31)
    placed = 0
    attempts = 0
    while placed < 150 and attempts < 3000:
        attempts += 1
        x = rnd.uniform(-24, 24)
        z = rnd.uniform(-4.8, 11.5)
        if abs(x) < 2.4:
            continue
        if math.hypot(x, z - 1) < 1.8:
            continue
        if math.hypot(x, z) < 3.4:
            continue
        for b in range(3):
            h = rnd.uniform(0.16, 0.3)
            p.add(cone(0.032, h, 5), "foliage" if (placed + b) % 2 else "foliage_dark",
                  x=x + rnd.uniform(-0.05, 0.05), y=h / 2, z=z + rnd.uniform(-0.05, 0.05),
                  rx=rnd.uniform(-0.25, 0.25), rz=rnd.uniform(-0.25, 0.25))
        if placed % 9 == 0:
            p.add(ico(0.035, 1, 0.1, seed=placed), "accent" if placed % 18 == 0 else "gold_glow",
                  x=x, y=0.3, z=z)
        placed += 1
    return p.build()


def build_lily_pads():
    p = Prop("lilyPads")
    rnd = random.Random(41)
    spots = []
    attempts = 0
    while len(spots) < 14 and attempts < 500:
        attempts += 1
        x = rnd.uniform(-20, 20)
        z = rnd.uniform(-11.4, -6.8)
        if abs(x) < 2.4:
            continue
        if any(math.hypot(x - sx, z - sz) < 1.1 for sx, sz in spots):
            continue
        spots.append((x, z))
    for i, (x, z) in enumerate(spots):
        r = rnd.uniform(0.18, 0.34)
        p.add(cyl(r, r * 1.05, 0.025, 9), "foliage" if i % 2 else "foliage_dark",
              x=x, y=0.16, z=z, ry=rnd.uniform(0, 3), bevel=0.008)
        if i % 5 == 2:
            p.add(ico(0.07, 1, 0.1, seed=70 + i), "accent", x=x, y=0.23, z=z, sy=0.8)
    return p.build()


# ------------------------------------------------------------ characters (segmented parts)
# One node per rig part: char-<id>-torso/-head/-arm/-leg. Origins match the
# rig pivots in characters.ts (head group at y1.46, arms at (±0.3,1.26,0),
# legs at (±0.12,0.78,0)); geometry is written relative to those pivots.

CHAR_IDS = ["mei", "nainai", "hao7", "chen", "feng", "shen", "zhou"]


def _char_torso(cid):
    def build():
        p = Prop(f"char-{cid}-torso")
        p.add(cyl(0.24, 0.32, 0.62, 12), "cloth", x=0, y=1.05, z=0)
        p.add(box(0.48, 0.52, 0.29), "cloth2", x=0, y=1.09, z=0, bevel=0.05)
        p.add(sphere(0.27, 12, 8), "cloth2", x=0, y=1.27, z=0, sx=1.15, sy=0.55, sz=0.85)
        p.add(torus(0.13, 0.035, 14, 6), "cloth2", x=0, y=1.38, z=0)
        p.add(cyl(0.30, 0.33, 0.09, 12), "pants", x=0, y=0.78, z=0)
        # v3: colletto 交领 incrociato, cintura annodata con nappe, orlo ricamato.
        for sx, rz in ((-1, 0.55), (1, -0.55)):
            p.add(box(0.22, 0.028, 0.05), "cloth2", x=sx * 0.08, y=1.33, z=0.135, rz=rz, bevel=0.005)
            p.add(box(0.18, 0.02, 0.04), "gold", x=sx * 0.1, y=1.36, z=0.14, rz=rz)
        p.add(box(0.12, 0.06, 0.05), "accent", x=0.05, y=1.02, z=0.165, bevel=0.01)
        p.add(tube([(0.05, 1.0, 0.165), (0.1, 0.84, 0.18), (0.05, 0.68, 0.16)], 0.011, 4), "accent")
        p.add(cyl(0.315, 0.335, 0.05, 12), "accent", x=0, y=0.74, z=0)
        if cid in ("mei", "nainai", "shen", "zhou"):
            p.add(lathe([(0.36, 0.60), (0.40, 0.76), (0.34, 0.94)], 12), "cloth2", x=0, y=0, z=0)
        if cid == "mei":
            p.add(tube([(-0.18, 1.32, 0.15), (0.16, 0.88, 0.17)], 0.028, 6), "pants")
            p.add(box(0.16, 0.2, 0.08), "pants", x=0.24, y=0.88, z=0.1, bevel=0.02)
        elif cid == "nainai":
            p.add(lathe([(0.31, 1.02), (0.39, 1.20), (0.35, 1.34)], 12), "cloth", x=0, y=0, z=0)
            p.add(sphere(0.05, 8, 6), "gold", x=0, y=1.12, z=0.24)
        elif cid == "hao7":
            p.add(box(0.38, 0.24, 0.26), "metal_mid", x=0, y=1.20, z=0.02, bevel=0.03)
            p.add(torus(0.12, 0.025, 16, 6), "cyan_glow", x=0, y=1.16, z=0.19, rx=math.pi / 2)
            for wy in (0.84, 0.94):
                p.add(cyl(0.29, 0.29, 0.05, 12), "metal_mid", x=0, y=wy, z=0)
            p.add(cyl(0.09, 0.11, 0.14, 10), "joint_dark", x=0, y=1.36, z=0)
            for sx in (-1, 1):
                p.add(cyl(0.09, 0.09, 0.06, 10), "metal_mid", x=sx * 0.29, y=1.27, z=0, rz=math.pi / 2)
        elif cid == "chen":
            p.add(box(0.4, 0.55, 0.05), "cloth2", x=0, y=0.95, z=0.16, bevel=0.02)
            p.add(box(0.18, 0.24, 0.1), "wood_light", x=0.3, y=0.85, z=0.06, ry=0.2, bevel=0.02)
            p.add(cyl(0.045, 0.045, 0.4, 8), "wood_light", x=-0.28, y=1.05, z=0.08, rz=0.5)
        elif cid == "feng":
            p.add(box(0.34, 0.18, 0.12), "pants", x=0, y=1.18, z=0.19, bevel=0.02)
            p.add(box(0.12, 0.05, 0.03), "cyan_glow", x=0, y=1.18, z=0.26)
            p.add(tube([(-0.2, 1.32, 0.16), (0.14, 0.86, 0.18)], 0.025, 6), "pants")
            p.add(box(0.3, 0.34, 0.12), "pants", x=-0.31, y=0.88, z=0.04, ry=0.15, bevel=0.03)
        elif cid == "shen":
            p.add(box(0.18, 0.26, 0.03), "teal_glow", x=0, y=1.10, z=0.17)
        elif cid == "zhou":
            p.add(box(0.16, 0.34, 0.03), "window_cool", x=0, y=1.10, z=0.17)
        return p.build()
    return build


def _char_head(cid):
    def build():
        p = Prop(f"char-{cid}-head")
        if cid == "hao7":
            p.add(sphere(0.19, 14, 10), "metal_light", x=0, y=0.08, z=0, sx=0.95, sy=1.05, sz=0.95)
            # Il visore è un nodo a parte (char-hao7-visor), pulsato a runtime.
            p.add(box(0.14, 0.025, 0.03), "cyan_glow", x=0, y=-0.05, z=0.18)
            p.add(cyl(0.012, 0.012, 0.3, 6), "metal_mid", x=0, y=0.38, z=-0.02)
            p.add(sphere(0.04, 8, 6), "gold_glow", x=0, y=0.54, z=-0.02)
            for sx in (-1, 1):
                p.add(cyl(0.07, 0.07, 0.05, 10), "metal_mid", x=sx * 0.19, y=0.05, z=0, rz=math.pi / 2)
                p.add(cyl(0.035, 0.035, 0.06, 8), "cyan_glow", x=sx * 0.2, y=0.05, z=0, rz=math.pi / 2)
            return p.build()
        # neck, face, ears, eyes, brows, nose, mouth (procedural proportions)
        p.add(cyl(0.09, 0.11, 0.18, 10), "skin", x=0, y=-0.10, z=0)
        p.add(sphere(0.185, 14, 10), "skin", x=0, y=0.05, z=0, sx=0.94, sy=1.08, sz=0.96)
        for sx in (-1, 1):
            p.add(sphere(0.045, 8, 6), "skin", x=sx * 0.17, y=0.03, z=0, sx=0.5, sy=0.85, sz=0.7)
            p.add(sphere(0.021, 8, 6), "eye_dark", x=sx * 0.062, y=0.05, z=0.162, sx=1, sy=1.35, sz=0.5)
            p.add(box(0.07, 0.018, 0.02), "hair", x=sx * 0.062, y=0.105, z=0.165, rz=-sx * 0.15)
        p.add(sphere(0.028, 8, 6), "skin", x=0, y=0.0, z=0.172, sx=0.8, sy=1.1, sz=0.7)
        p.add(box(0.055, 0.014, 0.015), "eye_dark", x=0, y=-0.055, z=0.168)
        # v3: labbra, palpebre e ciocche laterali di capelli.
        p.add(box(0.045, 0.012, 0.012), "accent", x=0, y=-0.072, z=0.166)
        for sx in (-1, 1):
            p.add(box(0.066, 0.01, 0.014), "eye_dark", x=sx * 0.062, y=0.082, z=0.16, rz=-sx * 0.1)
            p.add(sphere(0.05, 8, 6), "hair", x=sx * 0.155, y=0.1, z=-0.03, sx=0.6, sy=1.6, sz=0.8)
        # hair cap, offset back so the face stays visible
        p.add(sphere(0.195, 14, 9), "hair", x=0, y=0.16, z=-0.05, sx=0.98, sy=1.0, sz=0.98)
        if cid == "mei":
            # La coda è un nodo a parte (char-mei-ponytail), animata a runtime.
            p.add(sphere(0.045, 8, 6), "gold", x=0.03, y=0.29, z=-0.15)
            p.add(box(0.13, 0.03, 0.04), "gold_glow", x=0, y=0.25, z=0.10, rz=0.2)
        elif cid == "nainai":
            p.add(sphere(0.11, 10, 8), "hair", x=0.02, y=0.30, z=-0.08, sy=0.8)
            p.add(cyl(0.012, 0.012, 0.3, 5), "gold", x=0.13, y=0.24, z=-0.05, rz=0.7)
        elif cid == "chen":
            p.add(sphere(0.13, 12, 8), "hair", x=0, y=-0.13, z=0.10, sx=0.85, sy=1.3, sz=0.65)
            p.add(box(0.14, 0.03, 0.03), "hair", x=0, y=-0.03, z=0.175)
        elif cid == "shen":
            p.add(sphere(0.085, 10, 8), "hair", x=0, y=0.31, z=-0.09, sy=0.85)
        elif cid == "zhou":
            for sx in (-1, 1):
                p.add(torus(0.05, 0.009, 12, 5), "joint_dark", x=sx * 0.065, y=0.05, z=0.185, rx=math.pi / 2)
            p.add(box(0.05, 0.015, 0.015), "joint_dark", x=0, y=0.06, z=0.185)
        elif cid == "feng":
            p.add(box(0.24, 0.045, 0.03), "cyan_glow", x=0, y=0.16, z=0.175, rz=0.06)
        return p.build()
    return build


def _char_arm(cid):
    def build():
        p = Prop(f"char-{cid}-arm")
        if cid == "hao7":
            p.add(cyl(0.085, 0.065, 0.4, 10), "metal_light", x=0, y=-0.2, z=0)
            p.add(sphere(0.065, 10, 8), "joint_dark", x=0, y=-0.42, z=0)
            p.add(cyl(0.055, 0.05, 0.24, 10), "metal_mid", x=0, y=-0.5, z=0)
            p.add(sphere(0.062, 10, 8), "metal_light", x=0, y=-0.64, z=0, sy=1.15)
            return p.build()
        p.add(sphere(0.095, 10, 8), "cloth", x=0, y=-0.02, z=0, sy=0.9)
        p.add(cyl(0.09, 0.065, 0.36, 10), "cloth", x=0, y=-0.2, z=0)
        p.add(torus(0.068, 0.02, 12, 6), "cloth2", x=0, y=-0.39, z=0)
        p.add(cyl(0.052, 0.06, 0.2, 10), "skin", x=0, y=-0.48, z=0)
        p.add(sphere(0.06, 10, 8), "skin", x=0, y=-0.59, z=0, sx=0.85, sy=1.2, sz=0.85)
        p.add(sphere(0.02, 6, 5), "gold", x=0, y=-0.37, z=0.07)
        p.add(box(0.1, 0.02, 0.03), "cloth2", x=0, y=-0.3, z=0.075, rz=0.1)
        return p.build()
    return build


def _char_leg(cid):
    def build():
        p = Prop(f"char-{cid}-leg")
        if cid == "hao7":
            p.add(cyl(0.09, 0.07, 0.36, 10), "metal_light", x=0, y=-0.18, z=0)
            p.add(sphere(0.07, 10, 8), "joint_dark", x=0, y=-0.38, z=0)
            p.add(cyl(0.06, 0.055, 0.3, 10), "metal_mid", x=0, y=-0.54, z=0)
            p.add(box(0.14, 0.09, 0.28), "metal_light", x=0, y=-0.735, z=0.05, bevel=0.03)
            p.add(box(0.15, 0.035, 0.3), "joint_dark", x=0, y=-0.775, z=0.05)
            return p.build()
        p.add(cyl(0.10, 0.075, 0.66, 10), "pants", x=0, y=-0.33, z=0)
        p.add(sphere(0.075, 10, 8), "pants", x=0, y=-0.36, z=0.015, sy=0.9)
        p.add(box(0.13, 0.09, 0.27), "shoe_dark", x=0, y=-0.735, z=0.045, bevel=0.03)
        p.add(box(0.14, 0.035, 0.29), "eye_dark", x=0, y=-0.775, z=0.045, bevel=0.01)
        return p.build()
    return build


def build_mei_ponytail():
    p = Prop("char-mei-ponytail")
    p.add(tube([(0.03, 0.0, -0.16), (0.10, -0.22, -0.27), (0.12, -0.5, -0.23)],
               lambda t: 0.055 - 0.025 * t, 7), "hair")
    p.add(sphere(0.05, 8, 6), "gold", x=0.03, y=0.01, z=-0.15)
    return p.build()


def build_hao7_visor():
    p = Prop("char-hao7-visor")
    p.add(box(0.27, 0.1, 0.07), "cyan_glow", x=0, y=0.10, z=0.16, bevel=0.02)
    p.add(box(0.14, 0.025, 0.03), "cyan_glow", x=0, y=-0.05, z=0.18)
    return p.build()


def build_chen_exo():
    p = Prop("char-chen-exo")
    p.add(torus(0.11, 0.028, 14, 6), "gold", x=0, y=-0.2, z=0)
    p.add(tube([(0.1, -0.05, 0), (0.11, -0.35, 0)], 0.018, 5), "gold")
    return p.build()


def _char_builders():
    out = []
    for cid in CHAR_IDS:
        out += [_char_torso(cid), _char_head(cid), _char_arm(cid), _char_leg(cid)]
    out += [build_chen_exo, build_mei_ponytail, build_hao7_visor]
    return out


BUILDERS = [
    build_embankment, build_stone_path, build_bridge, build_skyline,
    build_house, build_willow, build_lantern, build_lantern_post, build_bush,
    build_tea_house, build_calligraphy_table, build_clinic, build_lab_pavilion,
    build_loom, build_delivery_bike, build_rocks, build_grass_tufts, build_lily_pads,
    build_sampan, build_stone_lantern, build_garden_wall, build_bamboo,
    build_lotus, build_banner, build_pagoda,
] + _char_builders()


def bake_ao(ob, ground=True):
    """AO in Cycles (target VERTEX_COLORS) dentro l'attributo 'Col' di shade
    grigio 0.45..1, come games/bucio: i materiali restano, il colore è
    moltiplicato dai vertici a runtime. Gli altri oggetti sono nascosti."""
    sc = bpy.context.scene
    me = ob.data
    if 'Col' in me.color_attributes:
        return
    attr = me.color_attributes.new('AO', 'BYTE_COLOR', 'POINT')
    me.color_attributes.active_color = attr
    bake_mat = bpy.data.materials.get('bake') or bpy.data.materials.new('bake')
    bake_mat.use_nodes = True
    me.materials.append(bake_mat)
    bake_slot = len(me.materials) - 1
    for o in sc.objects:
        o.hide_render = not (o is ob or (ground and o.name == '__ground'))
        o.select_set(o is ob)
    bpy.context.view_layer.objects.active = ob
    diag = ob.dimensions.length if ob.dimensions.length > 0 else 1.0
    sc.world.light_settings.distance = min(max(diag * 0.3, 0.3), 2.5)
    try:
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        shades = [0.45 + 0.55 * attr.data[i].color[0] for i in range(len(me.vertices))]
    except Exception as e:
        print(f"[seta-kit] AO bake fallita per {ob.name}: {e}")
        shades = [1.0] * len(me.vertices)
    out = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, k in enumerate(shades):
        out.data[i].color = (k, k, k, 1.0)
    me.color_attributes.remove(attr)
    me.color_attributes.active_color = out
    try:
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
    except Exception:
        pass
    try:
        me.materials.pop(index=bake_slot)
    except Exception:
        pass


def main():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 32
    sc.cycles.use_denoising = False
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    # Piano di terra per l'AO di contatto (Blender: z=0 è y=0 del gioco).
    gm = bpy.data.meshes.new('__ground')
    gb = bmesh.new()
    bmesh.ops.create_grid(gb, x_segments=1, y_segments=1, size=90)
    gb.to_mesh(gm)
    gb.free()
    ground = bpy.data.objects.new('__ground', gm)
    sc.collection.objects.link(ground)
    ground.location.z = -0.02
    gm.materials.append(bpy.data.materials.new('g'))

    obs = []
    for builder in BUILDERS:
        ob = builder()
        obs.append(ob)
        bake_ao(ob, ground=not ob.name.startswith('char-'))
    print(f"[seta-kit] baked AO for {len(obs)} objects", flush=True)
    bpy.data.objects.remove(ground)
    for o in sc.objects:
        o.hide_render = False
        o.select_set(o in obs)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True,
                              export_apply=True, export_cameras=False, export_lights=False,
                              export_normals=True, export_texcoords=True,
                              export_vertex_color='NAME', export_vertex_color_name='Col',
                              export_all_vertex_colors=False)
    total = sum(len(o.data.polygons) for o in obs)
    print(f"[seta-kit] wrote {OUT} ({len(obs)} objects, {total} polygons, {os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()

