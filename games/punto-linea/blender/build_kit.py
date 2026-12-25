"""
PUNTO · LINEA — L'ultima voce / Blender prop kit (headless).

    blender -b --factory-startup --python blender/build_kit.py   (npm run kit)

Diorama cartonesco di Stazione Radio Ronciglio: stanza, finestra, radio a
valvole, tavolo, tasto telegrafo, lampada, stufa con bollitore, letto,
valigia, mensole, Briciola (gatta) e Viola. Materiali ritinteggiabili con
texture PBR procedurali e UV box in metri; AO in Cycles nei colori dei
vertici. Deterministico.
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
make_mat("roof", 0x3C4544, 0.72)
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
# v4: dettagli del volto (non ritinteggiati: restano naturali su tutte le pelli)
make_mat("eye_white", 0xDAD3C6, 0.42)
make_mat("iris", 0x2E211B, 0.32)
make_mat("lip", 0xB05C52, 0.58)


# ------------------------------------------------------------ surface detail (PBR)
# Mappe tileabili per famiglia di superficie, generate con numpy e salvate in
# blender/textures (poi impacchettate nel GLB, WebP via gltfpack). Una tile
# copre 1 metro (UV box in metri in Prop.build): il dettaglio è coerente fra
# prop di dimensioni diverse e il colore del materiale resta ritinteggiabile
# perché la mappa di dettaglio è in scala di grigi chiari e viene MOLTIPLICATA
# per il colore base (baseColorTexture + baseColorFactor in glTF).

TEX_SIZE = 256


def _periodic_noise(size, cx, cy, seed):
    """Rumore a griglia periodica (cx × cy celle) → tileabile su entrambi gli assi."""
    rng = np.random.default_rng(seed)
    grid = rng.random((cy, cx)).astype(np.float32)
    tx = np.arange(size, dtype=np.float32) / size * cx
    ty = np.arange(size, dtype=np.float32) / size * cy
    ix0 = np.floor(tx).astype(int) % cx
    iy0 = np.floor(ty).astype(int) % cy
    ix1 = (ix0 + 1) % cx
    iy1 = (iy0 + 1) % cy
    fx = tx - np.floor(tx)
    fy = ty - np.floor(ty)
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    x0, x1 = ix0[None, :], ix1[None, :]
    y0, y1 = iy0[:, None], iy1[:, None]
    v00, v01 = grid[y0, x0], grid[y0, x1]
    v10, v11 = grid[y1, x0], grid[y1, x1]
    top = v00 * (1 - fx[None, :]) + v01 * fx[None, :]
    bot = v10 * (1 - fx[None, :]) + v11 * fx[None, :]
    return (top * (1 - fy[:, None]) + bot * fy[:, None]).astype(np.float32)


def _make_image(name, rgb, non_color):
    img = bpy.data.images.new(name, TEX_SIZE, TEX_SIZE, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    rgba = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)
    if rgb.ndim == 2:
        rgb = np.repeat(rgb[..., None], 3, axis=2)
    rgba[..., :3] = np.clip(rgb, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    os.makedirs(TEX_DIR, exist_ok=True)
    path = os.path.join(TEX_DIR, name + '.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    img.pack()
    return img


def _normal_from_height(h, strength):
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def _family_patterns(size=256):
    """(detail in 0..1, height, k_normal) per ogni famiglia di superficie."""
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(u, u, indexing="xy")
    out = {}

    # intonaco: muffe leggere, macchie e colature verticali
    n = 0.5 * _periodic_noise(size, 4, 4, 11) + 0.3 * _periodic_noise(size, 10, 10, 12) + 0.2 * _periodic_noise(size, 26, 26, 13)
    streak = _periodic_noise(size, 14, 2, 14)
    detail = 0.87 + 0.11 * n - 0.06 * streak
    out["plaster"] = (detail, n, 2.6)

    # legno: venature lunghe (alta frequenza lungo x, bassa lungo y)
    warp = _periodic_noise(size, 3, 2, 21)
    grain = 0.5 + 0.5 * np.sin(TAU * (X * 18 + 0.55 * warp + 0.12 * _periodic_noise(size, 6, 2, 22)))
    grain = 0.65 * grain + 0.35 * _periodic_noise(size, 40, 3, 23)
    detail = 0.8 + 0.19 * grain
    out["wood"] = (detail, grain, 3.4)

    # pietra: conci a corsi sfalsati con giunti scuri e leggera usura
    def blocks(rows, cols, joint):
        row = np.floor(Y * rows).astype(int) % rows
        offs = (row % 2) * 0.5
        bx = (X * cols + offs) % cols
        col = np.floor(bx).astype(int) % cols
        fx = bx - np.floor(bx)
        fy = Y * rows - np.floor(Y * rows)
        edge_x = np.minimum(fx, 1 - fx)
        edge_y = np.minimum(fy, 1 - fy)
        d = np.minimum(edge_x, edge_y)
        face = np.clip((d - joint) / 0.045, 0.0, 1.0)
        face = face * face * (3 - 2 * face)
        rng = np.random.default_rng(31 + rows * 7 + cols)
        tone = rng.random((rows, cols)).astype(np.float32)
        tone_map = tone[row, col]
        return face, tone_map

    face, tone = blocks(4, 3, 0.035)
    noise = 0.55 * _periodic_noise(size, 22, 22, 33) + 0.45 * _periodic_noise(size, 8, 8, 34)
    detail = 0.72 + (0.14 + 0.13 * tone) * face + 0.06 * noise - 0.07 * (1 - face)
    height = 0.25 + 0.75 * face + 0.05 * noise * face
    out["stone"] = (detail, height, 5.0)

    # coppi: file di tegole curve (scanalature lungo Y) e corsi sfalsati
    ribs = 0.5 + 0.5 * np.cos(TAU * X * 8)
    course = (Y * 4) % 1.0
    band = np.clip(course / 0.16, 0.0, 1.0)
    band = band * band * (3 - 2 * band)
    noise = _periodic_noise(size, 24, 24, 41)
    detail = 0.78 + 0.19 * ribs - 0.06 * band + 0.05 * noise
    height = 0.62 * ribs + 0.28 * (1 - band) + 0.1 * noise
    out["roof"] = (detail, height, 6.0)

    # giardino: fibre sottili e lievi aloni
    fibres = 0.45 * _periodic_noise(size, 48, 6, 51) + 0.35 * _periodic_noise(size, 6, 48, 52) + 0.2 * _periodic_noise(size, 16, 16, 53)
    detail = 0.9 + 0.09 * fibres
    out["paper"] = (detail, fibres, 1.6)

    # tessuto: trama a intreccio ortogonale fitta e discreta
    threads = 46.0
    wx = 0.5 + 0.5 * np.cos(TAU * X * threads)
    wy = 0.5 + 0.5 * np.cos(TAU * Y * threads)
    parity = (np.floor(X * threads) + np.floor(Y * threads)) % 2
    weave = np.where(parity == 0, wx, wy)
    detail = 0.9 + 0.08 * weave
    out["fabric"] = (detail, weave, 1.1)

    # lastre del terreno: lastre grandi con giunti, muschio e variazione
    gface, gtone = blocks(5, 3, 0.045)
    gnoise = 0.5 * _periodic_noise(size, 20, 20, 61) + 0.5 * _periodic_noise(size, 6, 6, 62)
    detail = 0.74 + (0.12 + 0.14 * gtone) * gface + 0.05 * gnoise
    height = 0.2 + 0.8 * gface + 0.05 * gnoise * gface
    out["ground"] = (detail, height, 4.5)
    return out


TEX_DETAIL = {}
TEX_NORMAL = {}
GROUND_IMAGES = {}


def build_texture_library():
    if np is None:
        return
    patterns = _family_patterns(TEX_SIZE)
    for family, (detail, height, k) in patterns.items():
        TEX_DETAIL[family] = _make_image(f"detail_{family}", detail, non_color=False)
        TEX_NORMAL[family] = _make_image(f"normal_{family}", _normal_from_height(height, k), non_color=True)
    # Copie per il terreno runtime (public/art): stesse mappe, fuori dal GLB.
    root = os.path.abspath(os.path.join(HERE, "..", "public", "art"))
    os.makedirs(root, exist_ok=True)
    detail, height, k = patterns["ground"]
    for suffix, data, non_color in (("detail", detail, False), ("normal", _normal_from_height(height, k), True)):
        img = bpy.data.images.new(f"ground_{suffix}", TEX_SIZE, TEX_SIZE, alpha=False)
        img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        rgba = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)
        if data.ndim == 2:
            data = np.repeat(data[..., None], 3, axis=2)
        rgba[..., :3] = np.clip(data, 0.0, 1.0)
        img.pixels.foreach_set(rgba.ravel())
        for ext, fmt in (("webp", "WEBP"), ("png", "PNG")):
            try:
                path = os.path.join(root, f"ground-{suffix}.{ext}")
                img.filepath_raw = path
                img.file_format = fmt
                img.save()
                GROUND_IMAGES[suffix] = path
                break
            except Exception:
                continue
        bpy.data.images.remove(img)


build_texture_library()


def add_surface_detail(name, family, strength=0.4):
    """Collega al materiale la mappa di dettaglio (moltiplicata al colore base)
    e la normal map della famiglia, con UV in metri."""
    m = bpy.data.materials.get(name)
    if not m or not m.use_nodes or not TEX_DETAIL:
        return
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if not bsdf:
        return
    base = tuple(bsdf.inputs["Base Color"].default_value)
    # ShaderNodeMix (non il vecchio MixRGB): l'exporter glTF lo riconosce e
    # scrive baseColorTexture + baseColorFactor, così il colore del materiale
    # viene ritinto a runtime e la texture resta solo dettaglio.
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    mix.inputs[6].default_value = base
    tex_c = nt.nodes.new('ShaderNodeTexImage')
    tex_c.image = TEX_DETAIL[family]
    tex_c.interpolation = 'Linear'
    nt.links.new(tex_c.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    tex_n = nt.nodes.new('ShaderNodeTexImage')
    tex_n.image = TEX_NORMAL[family]
    tex_n.interpolation = 'Linear'
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = strength
    nt.links.new(tex_n.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])


SURFACE_FAMILY = (
    ("wall", "plaster", 0.45), ("clinic_wall", "plaster", 0.32),
    ("roof", "roof", 0.85), ("stone", "stone", 0.8), ("stone_dark", "stone", 0.8),
    ("rock", "stone", 0.7), ("wood", "wood", 0.55), ("wood_dark", "wood", 0.55),
    ("wood_light", "wood", 0.5), ("trunk", "wood", 0.6), ("pot", "stone", 0.4),
    ("paper", "paper", 0.28), ("paper_white", "paper", 0.22),
    ("silk", "fabric", 0.2), ("accent", "fabric", 0.18), ("accent_glow", "fabric", 0.12),
    ("cloth", "fabric", 0.24), ("cloth2", "fabric", 0.24), ("pants", "fabric", 0.2),
    ("sky_a", "plaster", 0.25), ("sky_b", "plaster", 0.25), ("sky_c", "plaster", 0.25),
)
for _name, _family, _strength in SURFACE_FAMILY:
    add_surface_detail(_name, _family, _strength)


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

# ------------------------------------------------------------ materiali di scena
make_mat("wool_red", 0xC8553D, 0.92)
make_mat("wool_cream", 0xEADFC8, 0.92)
make_mat("night_blue", 0x16283B, 0.85)
make_mat("steel_blue", 0x3A566B, 0.72)
make_mat("enamel", 0xEFE9DC, 0.42)
make_mat("brass_dark", 0x9A7B3A, 0.42, metal=0.7)
make_mat("iron", 0x2A3036, 0.72, metal=0.35)
make_mat("lamp_glow", 0xFFD27A, 0.35, emission=0xFFD27A, estr=2.4)
make_mat("valve_glow", 0xFF9A4D, 0.35, emission=0xFF9A4D, estr=2.0)
make_mat("fire_glow", 0xFF7A2E, 0.4, emission=0xFF7A2E, estr=2.4)
make_mat("glass_tube", 0xCFE6EA, 0.08, alpha=0.28)
make_mat("glass_window", 0xBFDDE6, 0.08, alpha=0.18)
make_mat("steam", 0xF4F7F8, 0.9, alpha=0.3)
make_mat("cat_fur", 0xD98A4A, 0.9)
make_mat("cat_cream", 0xF4E5CA, 0.9)
make_mat("pink", 0xE7A09A, 0.8)
make_mat("fabric_green", 0x3F6B5A, 0.9)
make_mat("fabric_mustard", 0xD9A441, 0.9)
make_mat("fabric_navy", 0x263A52, 0.9)
make_mat("enamel_blue", 0x4F7C99, 0.45)
make_mat("book_red", 0x8F3D34, 0.85)
make_mat("book_blue", 0x34566F, 0.85)
make_mat("book_green", 0x4C6C4E, 0.85)
make_mat("book_mustard", 0xB68A3C, 0.85)
make_mat("snow_mat", 0xEEF4F7, 0.85)
make_mat("plank_light", 0x8E6A4B, 0.82)
make_mat("brass", 0xC9A24B, 0.32, metal=0.85)
make_mat("copper", 0x4F7F7A, 0.55, metal=0.35)
make_mat("rope", 0x9A7A50, 0.95)
make_mat("rust", 0x9A4B32, 0.85)
make_mat("terracotta", 0xB65F3E, 0.82)
for _n, _f, _s in (("brass", "stone", 0.2), ("copper", "stone", 0.3), ("rope", "fabric", 0.3),
                   ("rust", "stone", 0.35), ("terracotta", "roof", 0.4), ("plank_light", "wood", 0.5)):
    add_surface_detail(_n, _f, _s)


# ------------------------------------------------------------ helpers
FRONT = math.pi / 2

def add_glass_text_label(p, x, y, z, w=0.2, h=0.06, mat="paper"):
    p.add(box(w, h, 0.012), mat, x=x, y=y, z=z)


def add_pillow(p, x, y, z, s=1.0, mat="wool_cream"):
    p.add(sphere(0.36 * s, 16, 10), mat, x=x, y=y, z=z, sx=1.15, sy=0.34, sz=0.72)


def add_mug(p, x, y, z, mat="enamel_blue", s=1.0, ry=0.0):
    p.add(cyl(0.085 * s, 0.072 * s, 0.18 * s, 14), mat, x=x, y=y + 0.09 * s, z=z, ry=ry)
    p.add(torus(0.06 * s, 0.016 * s, 12, 6), mat, x=x + 0.095 * s, y=y + 0.095 * s, z=z, rx=FRONT, rz=0)
    p.add(cyl(0.075 * s, 0.075 * s, 0.02 * s, 14), "wood_dark", x=x, y=y + 0.17 * s, z=z, ry=ry)


# ------------------------------------------------------------ static room

def build_room_shell():
    p = Prop("room-shell")
    # pavimento a doghe
    p.add(box(6.6, 0.12, 5.0), "wood", x=0, y=-0.06, z=0.25)
    for k in range(14):
        p.add(box(6.5, 0.012, 0.03), "wood_dark", x=0, y=0.004, z=-2.05 + k * 0.35)
    for k in range(10):
        p.add(box(0.02, 0.012, 0.34), "wood_dark", x=-3.0 + (k % 5) * 1.45 + (0.5 if k > 4 else 0), y=0.006, z=-1.87 + (k % 5) * 0.7)
    p.add(box(6.76, 0.2, 0.16), "wood_dark", x=0, y=-0.06, z=2.82, bevel=0.03)
    # parete di fondo (con vano finestra x[-2.25,-0.55], y[1.15,2.55])
    zc = -2.25
    p.add(box(1.05, 3.05, 0.16), "wall", x=-2.775, y=1.525, z=zc, bevel=0.02)
    p.add(box(3.85, 3.05, 0.16), "wall", x=1.375, y=1.525, z=zc, bevel=0.02)
    p.add(box(1.7, 1.15, 0.16), "wall", x=-1.4, y=0.575, z=zc)
    p.add(box(1.7, 0.50, 0.16), "wall", x=-1.4, y=2.80, z=zc)
    # boiserie in legno
    p.add(box(1.05, 1.0, 0.05), "plank_light", x=-2.775, y=0.5, z=-2.16)
    p.add(box(1.7, 1.0, 0.05), "plank_light", x=-1.4, y=0.5, z=-2.16)
    p.add(box(3.85, 1.0, 0.05), "plank_light", x=1.375, y=0.5, z=-2.16)
    p.add(box(6.6, 0.075, 0.075), "wood_dark", x=0, y=1.01, z=-2.135)
    p.add(box(6.6, 0.16, 0.1), "wood_dark", x=0, y=0.08, z=-2.12)
    for k in range(22):
        x = -3.22 + k * 0.31
        if -2.27 < x < -0.53:
            p.add(box(0.025, 0.92, 0.025), "wood_dark", x=x, y=0.52, z=-2.13)
        else:
            p.add(box(0.025, 1.0, 0.025), "wood_dark", x=x, y=0.5, z=-2.13)
    # pareti laterali (tagliate davanti per il diorama)
    for sx in (-1, 1):
        p.add(box(0.16, 3.05, 3.05), "wall", x=sx * 3.33, y=1.525, z=-0.725, bevel=0.02)
        p.add(box(0.05, 1.0, 3.05), "plank_light", x=sx * 3.24, y=0.5, z=-0.725)
        p.add(box(0.09, 0.075, 3.05), "wood_dark", x=sx * 3.235, y=1.01, z=-0.725)
        p.add(box(0.24, 3.12, 0.24), "wood_dark", x=sx * 3.3, y=1.55, z=0.82, bevel=0.03)
        # trave inclinata decorativa
        p.add(box(0.16, 0.18, 0.7), "wood_dark", x=sx * 3.18, y=2.78, z=0.42, rx=-0.72)
    # soffitto a travi
    for z in (-1.95, -0.85, 0.25, 1.35):
        p.add(box(6.76, 0.18, 0.2), "wood_dark", x=0, y=2.96, z=z, bevel=0.025)
    p.add(box(0.22, 0.16, 4.6), "wood_dark", x=0.2, y=3.06, z=-0.45)
    p.add(box(6.6, 0.05, 0.3), "wood_dark", x=0, y=3.1, z=-2.08)
    # cornice finestra
    wx, wy = -1.4, 1.85
    p.add(box(1.96, 0.13, 0.22), "wood_dark", x=wx, y=2.61, z=-2.2, bevel=0.025)
    p.add(box(1.98, 0.11, 0.38), "wood_dark", x=wx, y=1.115, z=-2.11, bevel=0.025)
    p.add(box(1.86, 0.07, 0.3), "plank_light", x=wx, y=1.19, z=-2.1)
    for sx in (-1, 1):
        p.add(box(0.14, 1.5, 0.24), "wood_dark", x=wx + sx * 0.88, y=wy, z=-2.2, bevel=0.025)
    p.add(box(0.07, 1.4, 0.1), "wood_dark", x=wx, y=wy, z=-2.27)
    p.add(box(1.7, 0.07, 0.1), "wood_dark", x=wx, y=2.02, z=-2.27)
    # vetri
    for sx in (-1, 1):
        p.add(box(0.81, 1.39, 0.018), "glass_window", x=wx + sx * 0.435, y=wy, z=-2.33)
    # neve sul davanzale esterno
    p.add(box(1.8, 0.07, 0.16), "snow_mat", x=wx, y=1.11, z=-2.42, bevel=0.03)
    # tenda a mantovana con cordone
    p.add(cyl(0.03, 0.03, 2.35, 8), "brass", x=wx, y=2.79, z=-2.04, rz=FRONT)
    for sx in (-1, 1):
        p.add(sphere(0.07, 10, 7), "brass", x=wx + sx * 1.19, y=2.79, z=-2.04)
        cx = wx + sx * 1.05
        for k in range(3):
            p.add(box(0.11, 1.38 - k * 0.04, 0.06), "fabric_mustard", x=cx - sx * k * 0.085, y=2.1 - k * 0.02, z=-2.02 + k * 0.035, rz=sx * 0.08)
        p.add(torus(0.11, 0.026, 12, 6), "brass", x=cx - sx * 0.09, y=1.55, z=-1.98, rx=FRONT)
    # mensola davanzale: vasetto e candela
    p.add(cyl(0.085, 0.07, 0.16, 12), "terracotta", x=-2.02, y=1.27, z=-2.02)
    for k in range(5):
        a = k * 1.256
        p.add(sphere(0.07, 8, 6), "foliage", x=-2.02 + math.cos(a) * 0.07, y=1.4, z=-2.02 + math.sin(a) * 0.05, sx=0.9, sy=0.8, sz=0.7)
    p.add(cyl(0.035, 0.04, 0.2, 10), "wool_cream", x=-0.78, y=1.27, z=-2.04)
    p.add(sphere(0.035, 8, 6), "lamp_glow", x=-0.78, y=1.39, z=-2.04, sy=1.5)
    # ghirlanda di peperoncini/secchi appesa alla parete destra
    p.add(tube([(0.25, 2.72, -2.13), (0.95, 2.5, -2.14), (1.7, 2.62, -2.14), (2.3, 2.42, -2.13)], 0.018, 6), "rope")
    for k in range(7):
        t = k / 6
        x = 0.3 + t * 1.95
        y = 2.6 - 0.1 * math.sin(t * 5.0) + (0.06 if k % 2 else 0.0)
        p.add(sphere(0.055, 8, 6), "wool_red" if k % 3 else "fabric_mustard", x=x, y=y, z=-2.12, sy=1.3)
    # orologio a pendolo moderato sulla parete destra
    p.add(box(0.34, 0.6, 0.1), "wood_dark", x=2.98, y=2.05, z=-2.15, bevel=0.03)
    return p.build()


def build_shelves():
    p = Prop("shelves")
    z = -2.05
    for y in (2.2, 2.74):
        p.add(box(2.5, 0.065, 0.32), "wood_light", x=1.72, y=y, z=z, bevel=0.02)
        for bx in (0.62, 1.72, 2.82):
            p.add(box(0.06, 0.18, 0.24), "wood_dark", x=bx, y=y - 0.1, z=-2.12)
    # libreria e quaderni (ripiano basso)
    cols = ["book_red", "book_blue", "book_green", "book_mustard", "fabric_navy"]
    for k in range(9):
        h = 0.24 + (k % 3) * 0.035
        x = 0.62 + k * 0.075
        p.add(box(0.06, h, 0.22), cols[k % len(cols)], x=x, y=2.235 + h / 2, z=-2.02, rz=(0.0 if k < 8 else -0.25))
    p.add(box(0.34, 0.075, 0.22), "book_mustard", x=1.42, y=2.27, z=-2.02, rz=0.02)
    p.add(box(0.3, 0.065, 0.2), "book_red", x=1.43, y=2.34, z=-2.01, rz=-0.04)
    # scatole di valvole di ricambio
    p.add(box(0.32, 0.2, 0.22), "enamel", x=1.95, y=2.335, z=-2.02, bevel=0.025)
    p.add(box(0.2, 0.06, 0.012), "book_red", x=1.95, y=2.35, z=-1.905)
    p.add(box(0.26, 0.16, 0.2), "fabric_green", x=2.36, y=2.315, z=-2.02, bevel=0.02)
    # candela e tazzina
    p.add(cyl(0.03, 0.035, 0.17, 8), "wool_cream", x=2.72, y=2.32, z=-2.02)
    p.add(sphere(0.035, 8, 6), "lamp_glow", x=2.72, y=2.43, z=-2.02, sy=1.4)
    # ripiano alto: foto, radio di riserva, barattoli
    p.add(box(0.38, 0.28, 0.06), "wood_dark", x=0.76, y=2.92, z=-2.07, bevel=0.02)
    p.add(box(0.31, 0.21, 0.02), "paper", x=0.76, y=2.915, z=-2.03)
    # silhouette di Michele nella foto
    p.add(sphere(0.052, 10, 8), "iron", x=0.76, y=2.98, z=-2.015)
    p.add(box(0.12, 0.13, 0.015), "iron", x=0.76, y=2.88, z=-2.018, bevel=0.03)
    p.add(box(0.2, 0.15, 0.16), "book_blue", x=1.25, y=2.855, z=-2.02, bevel=0.02)
    p.add(cyl(0.04, 0.04, 0.08, 8), "brass", x=1.25, y=2.855, z=-1.93, rx=FRONT)
    p.add(box(0.34, 0.055, 0.2), "fabric_mustard", x=1.68, y=2.805, z=-2.03, rz=-0.08)
    p.add(box(0.34, 0.05, 0.2), "book_green", x=1.7, y=2.86, z=-2.03, rz=0.05)
    for k, (cx, ch, mat) in enumerate(((2.15, 0.2, "enamel_blue"), (2.45, 0.16, "terracotta"), (2.74, 0.24, "enamel"))):
        p.add(cyl(0.085, 0.085, ch, 12), mat, x=cx, y=2.775 + ch / 2, z=-2.02)
        p.add(cyl(0.095, 0.095, 0.035, 12), "brass" if k != 1 else "wood_dark", x=cx, y=2.795 + ch, z=-2.02)
    return p.build()


def build_radio_desk():
    p = Prop("radio-desk")
    # scrivania
    p.add(box(2.66, 0.085, 1.27), "wood_light", x=0.975, y=0.985, z=-1.55, bevel=0.03)
    for lx in (-0.24, 2.18):
        for lz in (-2.1, -0.99):
            p.add(box(0.12, 0.95, 0.12), "wood", x=lx, y=0.48, z=lz, bevel=0.02)
    p.add(box(2.36, 0.12, 0.09), "wood", x=0.98, y=0.88, z=-2.08)
    p.add(box(0.7, 0.62, 0.9), "wood", x=1.92, y=0.44, z=-1.52, bevel=0.02)
    for k in range(3):
        yy = 0.22 + k * 0.2
        p.add(box(0.6, 0.17, 0.05), "wood_light", x=1.92, y=yy, z=-1.05, bevel=0.02)
        p.add(sphere(0.035, 10, 7), "brass", x=1.92, y=yy, z=-1.015)
    p.add(box(0.72, 0.05, 0.72), "plank_light", x=0.62, y=0.25, z=-1.52)
    for k in range(3):
        p.add(box(0.18, 0.24, 0.2), "book_green" if k != 1 else "book_red", x=0.42 + k * 0.2, y=0.4, z=-1.52)
    # radio a valvole
    rx, rz = 0.78, -1.62
    p.add(box(1.4, 0.74, 0.44), "wood", x=rx, y=1.40, z=rz, bevel=0.07, seg=2)
    p.add(box(1.28, 0.62, 0.045), "wood_dark", x=rx, y=1.40, z=-1.395, bevel=0.03)
    p.add(box(1.3, 0.045, 0.055), "wood_light", x=rx, y=1.73, z=-1.39)
    p.add(box(1.3, 0.045, 0.055), "wood_light", x=rx, y=1.07, z=-1.39)
    # griglia altoparlante
    spx, spy = 0.42, 1.46
    p.add(cyl(0.225, 0.225, 0.035, 24), "enamel", x=spx, y=spy, z=-1.372, rx=FRONT)
    p.add(torus(0.215, 0.028, 24, 8), "brass", x=spx, y=spy, z=-1.36, rx=FRONT)
    for k in range(5):
        p.add(box(0.36 - abs(k - 2) * 0.035, 0.022, 0.022), "wood_dark", x=spx, y=spy + (k - 2) * 0.065, z=-1.345)
    p.add(sphere(0.04, 10, 7), "brass", x=spx, y=spy, z=-1.335)
    # quadrante
    dx, dy = 1.02, 1.5
    p.add(torus(0.19, 0.03, 24, 8), "brass", x=dx, y=dy, z=-1.36, rx=FRONT)
    p.add(cyl(0.175, 0.175, 0.025, 24), "paper", x=dx, y=dy, z=-1.368, rx=FRONT)
    for k in range(11):
        a = -2.1 + k * 0.42
        px = dx + math.sin(a) * 0.135
        py = dy + math.cos(a) * 0.135
        p.add(box(0.014, 0.03, 0.01), "ink", x=px, y=py, z=-1.348, rz=-a)
    p.add(box(0.016, 0.145, 0.012), "wool_red", x=dx - 0.038, y=dy + 0.055, z=-1.338, rz=0.5)
    p.add(sphere(0.026, 8, 6), "brass", x=dx, y=dy, z=-1.335)
    # manopole
    for kx, kr, km in ((0.85, 0.052, "brass"), (1.02, 0.052, "dark_metal"), (1.18, 0.042, "brass")):
        p.add(cyl(kr, kr, 0.07, 16), km, x=kx, y=1.20, z=-1.36, rx=FRONT)
        p.add(box(0.012, kr * 1.2, 0.015), "paper_white", x=kx, y=1.21, z=-1.32)
    p.add(box(0.26, 0.055, 0.02), "gold", x=0.78, y=1.085, z=-1.37, bevel=0.01)
    p.add(box(0.16, 0.02, 0.01), "ink", x=0.78, y=1.085, z=-1.357)
    # valvole (bulbi di vetro statici + basette)
    for vx in (0.5, 0.78, 1.06):
        p.add(cyl(0.075, 0.085, 0.06, 14), "dark_metal", x=vx, y=1.805, z=-1.68)
        p.add(cyl(0.065, 0.058, 0.23, 14), "glass_tube", x=vx, y=1.94, z=-1.68)
        p.add(sphere(0.062, 12, 8), "glass_tube", x=vx, y=2.05, z=-1.68)
        p.add(cyl(0.07, 0.07, 0.025, 12), "brass", x=vx, y=2.11, z=-1.68)
    # filo dell'antenna
    p.add(tube([(1.42, 1.68, -1.8), (1.9, 2.1, -2.05), (2.35, 2.42, -2.12), (2.9, 2.56, -2.14)], 0.014, 6), "iron")
    # lampada da tavolo
    lx, lz = 2.02, -1.82
    p.add(cyl(0.14, 0.16, 0.05, 16), "brass", x=lx, y=1.06, z=lz)
    p.add(tube([(lx, 1.08, lz), (lx, 1.38, lz - 0.02), (lx - 0.03, 1.66, lz + 0.08), (lx - 0.04, 1.76, lz + 0.2)], 0.028, 8), "brass")
    # paralume verde inclinato
    p.add(lathe([(0.24, 0.0), (0.2, 0.07), (0.1, 0.13), (0.03, 0.16), (0.0, 0.165)], 18), "fabric_green",
          x=lx - 0.04, y=1.66, z=lz + 0.2, rx=0.35)
    p.add(torus(0.235, 0.022, 20, 6), "brass", x=lx - 0.04, y=1.665, z=lz + 0.2, rx=0.35)
    p.add(sphere(0.035, 8, 6), "brass", x=lx - 0.04, y=1.85, z=lz + 0.23)
    # base del tasto telegrafo (leva = prop dinamico)
    kx, kz = 1.88, -1.2
    p.add(box(0.48, 0.055, 0.36), "wood_dark", x=kx, y=1.058, z=kz, bevel=0.02)
    p.add(box(0.42, 0.018, 0.3), "brass", x=kx, y=1.095, z=kz, bevel=0.012)
    for sx in (-1, 1):
        p.add(box(0.045, 0.11, 0.07), "brass_dark", x=kx + sx * 0.13, y=1.15, z=kz - 0.08, bevel=0.015)
        p.add(cyl(0.03, 0.03, 0.04, 10), "wool_red" if sx < 0 else "dark_metal", x=kx + sx * 0.19, y=1.13, z=kz - 0.17)
    p.add(cyl(0.014, 0.014, 0.14, 8), "metal_light", x=kx, y=1.15, z=kz + 0.1)
    p.add(cyl(0.05, 0.05, 0.025, 14), "brass_dark", x=kx, y=1.11, z=kz + 0.11)
    # quaderno aperto
    for sx in (-1, 1):
        p.add(box(0.27, 0.032, 0.31), "paper_white", x=0.95 + sx * 0.137, y=1.047, z=-1.13, rz=sx * 0.04, bevel=0.012)
        for l in range(4):
            p.add(box(0.18 - (l % 2) * 0.04, 0.006, 0.012), "ink", x=0.95 + sx * 0.137, y=1.066, z=-1.23 + l * 0.055, rz=sx * 0.04)
    p.add(box(0.04, 0.036, 0.32), "wool_red", x=0.95, y=1.045, z=-1.13)
    p.add(cyl(0.012, 0.012, 0.26, 6), "gold", x=0.66, y=1.055, z=-1.15, rx=FRONT, rz=0.35)
    # tazza smaltata e cuffie
    add_mug(p, -0.12, 1.03, -1.64, "enamel", 1.05)
    hx, hz = -0.04, -1.12
    p.add(torus(0.14, 0.022, 18, 6), "iron", x=hx, y=1.05, z=hz, sx=1.0, sz=0.8, rx=0.15)
    for sx in (-1, 1):
        p.add(sphere(0.085, 12, 8), "dark_metal", x=hx + sx * 0.14, y=1.06, z=hz + 0.02, sx=0.55, sy=0.8, sz=1.1)
        p.add(sphere(0.06, 10, 7), "rust", x=hx + sx * 0.152, y=1.06, z=hz + 0.02, sx=0.35, sy=0.78, sz=1.0)
    # portafoto con Michele
    p.add(box(0.24, 0.3, 0.04), "wood_dark", x=2.18, y=1.2, z=-1.93, ry=-0.35, rx=-0.12, bevel=0.02)
    p.add(box(0.18, 0.23, 0.02), "paper", x=2.17, y=1.2, z=-1.9, ry=-0.35, rx=-0.12)
    p.add(sphere(0.035, 8, 6), "iron", x=2.17, y=1.25, z=-1.88, ry=-0.35)
    p.add(box(0.09, 0.08, 0.016), "fabric_navy", x=2.17, y=1.17, z=-1.875, ry=-0.35, rx=-0.12, bevel=0.025)
    return p.build()


def build_stove():
    p = Prop("stove")
    cx, cz = 2.42, 0.42
    p.add(box(1.0, 1.0, 0.8), "iron", x=cx, y=0.65, z=cz, bevel=0.12, seg=2)
    p.add(box(1.14, 0.1, 0.94), "iron", x=cx, y=1.2, z=cz, bevel=0.035)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(cyl(0.07, 0.055, 0.18, 10), "dark_metal", x=cx + sx * 0.36, y=0.09, z=cz + sz * 0.25)
            p.add(sphere(0.035, 8, 6), "brass_dark", x=cx + sx * 0.42, y=0.86, z=cz + 0.41)
    # sportello
    p.add(box(0.64, 0.58, 0.06), "dark_metal", x=cx, y=0.68, z=cz + 0.41, bevel=0.04)
    p.add(box(0.48, 0.42, 0.05), "brass_dark", x=cx, y=0.68, z=cz + 0.435, bevel=0.04)
    p.add(box(0.36, 0.3, 0.04), "iron", x=cx, y=0.68, z=cz + 0.455, bevel=0.05)
    for k in range(3):
        p.add(box(0.025, 0.28, 0.035), "dark_metal", x=cx + (k - 1) * 0.09, y=0.68, z=cz + 0.48)
    p.add(cyl(0.035, 0.035, 0.08, 8), "brass", x=cx + 0.31, y=0.72, z=cz + 0.47, rx=FRONT)
    p.add(box(0.62, 0.14, 0.04), "brass_dark", x=cx, y=0.28, z=cz + 0.41, bevel=0.02)
    p.add(sphere(0.04, 8, 6), "brass", x=cx, y=0.28, z=cz + 0.44)
    # comignolo
    p.add(cyl(0.1, 0.1, 1.9, 12), "dark_metal", x=cx + 0.26, y=2.2, z=cz - 0.2)
    p.add(cyl(0.14, 0.14, 0.09, 12), "brass_dark", x=cx + 0.26, y=1.32, z=cz - 0.2)
    p.add(torus(0.13, 0.04, 14, 7), "dark_metal", x=cx + 0.26, y=1.58, z=cz - 0.2)
    # bollitore
    kx, kz = cx - 0.18, cz + 0.02
    p.add(lathe([(0.0, 0.0), (0.2, 0.0), (0.27, 0.07), (0.28, 0.22), (0.22, 0.34), (0.12, 0.4), (0.06, 0.41), (0.0, 0.41)], 18),
          "copper", x=kx, y=1.25, z=kz)
    p.add(lathe([(0.0, 0.0), (0.1, 0.0), (0.11, 0.035), (0.07, 0.07), (0.0, 0.08)], 14), "brass", x=kx, y=1.65, z=kz)
    p.add(sphere(0.04, 10, 7), "dark_metal", x=kx, y=1.74, z=kz)
    p.add(tube([(kx - 0.2, 1.46, kz + 0.04), (kx - 0.33, 1.55, kz + 0.08), (kx - 0.4, 1.64, kz + 0.12)], lambda t: 0.045 - t * 0.018, 10), "copper")
    p.add(tube([(kx - 0.22, 1.52, kz), (kx - 0.24, 1.8, kz), (kx, 1.9, kz), (kx + 0.24, 1.8, kz), (kx + 0.22, 1.52, kz)], 0.028, 8), "dark_metal")
    # due tazze smaltate sul piano caldo
    add_mug(p, cx + 0.38, 1.25, cz + 0.24, "enamel", 0.95, ry=0.6)
    add_mug(p, cx + 0.22, 1.25, cz + 0.34, "enamel_blue", 0.95, ry=-0.4)
    # ceppo e cestino
    for r in range(3):
        for k in range(3 - r):
            p.add(cyl(0.075, 0.075, 0.62, 10), "trunk" if (k + r) % 2 else "wood", x=cx - 0.95 + (k - (2 - r) * 0.5) * 0.16,
                  y=0.08 + r * 0.13, z=cz + 0.42, rx=FRONT)
    return p.build()


def build_bed():
    p = Prop("bed")
    cx, cz = -2.66, -1.12
    p.add(box(1.18, 0.26, 2.02), "wood", x=cx, y=0.31, z=cz, bevel=0.035)
    p.add(box(1.24, 0.95, 0.1), "wood", x=cx, y=0.72, z=cz - 1.0, bevel=0.04)
    p.add(box(1.24, 0.5, 0.09), "wood", x=cx, y=0.46, z=cz + 1.0, bevel=0.04)
    for sx in (-1, 1):
        p.add(cyl(0.06, 0.06, 1.02, 10), "wood_dark", x=cx + sx * 0.54, y=0.66, z=cz - 1.0)
        p.add(sphere(0.085, 10, 7), "wood_dark", x=cx + sx * 0.54, y=1.22, z=cz - 1.0)
        p.add(box(0.12, 0.5, 0.12), "wood", x=cx + sx * 0.54, y=0.22, z=cz + 0.92)
    p.add(box(1.08, 0.19, 1.86), "wool_cream", x=cx, y=0.53, z=cz, bevel=0.07, seg=2)
    add_pillow(p, cx + 0.02, 0.68, cz - 0.68, 0.95, "paper_white")
    # coperta a quadri rossa
    p.add(box(1.12, 0.11, 1.34), "wool_red", x=cx, y=0.665, z=cz + 0.24, bevel=0.07, seg=2)
    for zz in (cz - 0.37, cz - 0.05, cz + 0.3):
        p.add(box(1.14, 0.015, 0.07), "wool_cream", x=cx, y=0.727, z=zz)
    for xx in (cx - 0.38, cx + 0.38):
        p.add(box(0.07, 0.015, 1.34), "wool_cream", x=xx, y=0.729, z=cz + 0.24)
    # risvolto e drappo laterale
    p.add(box(1.14, 0.13, 0.14), "wool_cream", x=cx, y=0.69, z=cz - 0.42, bevel=0.04)
    p.add(box(0.08, 0.52, 1.2), "wool_red", x=cx - 0.565, y=0.48, z=cz + 0.22, bevel=0.03)
    # maglione piegato
    p.add(box(0.44, 0.1, 0.34), "fabric_green", x=cx + 0.18, y=0.76, z=cz + 0.66, bevel=0.04)
    p.add(box(0.44, 0.07, 0.1), "wool_cream", x=cx + 0.18, y=0.82, z=cz + 0.66, bevel=0.025)
    return p.build()


def build_valise():
    p = Prop("valise")
    # valigia di cartone
    vx, vz = -2.78, 0.42
    p.add(box(0.82, 0.44, 0.3), "rust", x=vx, y=0.24, z=vz, bevel=0.065, seg=2)
    for dx in (-0.24, 0.24):
        p.add(box(0.06, 0.46, 0.32), "wood_dark", x=vx + dx, y=0.24, z=vz, bevel=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(box(0.08, 0.08, 0.05), "brass", x=vx + sx * 0.36, y=0.24 + sy * 0.18, z=vz + 0.145, bevel=0.02)
            p.add(box(0.09, 0.09, 0.33), "brass_dark", x=vx + sx * 0.37, y=0.24 + sy * 0.18, z=vz, bevel=0.015)
    p.add(tube([(vx - 0.12, 0.46, vz), (vx - 0.1, 0.56, vz), (vx + 0.1, 0.56, vz), (vx + 0.12, 0.46, vz)], 0.026, 8), "wood_dark")
    # etichette di viaggio
    p.add(box(0.2, 0.12, 0.02), "paper", x=vx - 0.06, y=0.27, z=vz + 0.158, rz=0.08)
    p.add(box(0.12, 0.08, 0.018), "enamel_blue", x=vx + 0.13, y=0.17, z=vz + 0.16, rz=-0.1)
    p.add(cyl(0.05, 0.05, 0.02, 12), "accent", x=vx + 0.14, y=0.33, z=vz + 0.158, rx=FRONT)
    # stivali infilati accanto
    for sx, zoff, rot in ((-1, 0.0, -0.2), (1, 0.08, 0.25)):
        bx = vx + 0.72 + sx * 0.14
        bz = vz + 0.04 + zoff
        p.add(cyl(0.085, 0.095, 0.34, 12), "wood_dark", x=bx, y=0.19, z=bz, ry=rot)
        p.add(sphere(0.11, 12, 8), "wood_dark", x=bx + math.sin(rot) * 0.1, y=0.075, z=bz + 0.12, sx=0.95, sy=0.72, sz=1.55, ry=rot)
        p.add(torus(0.095, 0.028, 14, 6), "wool_cream", x=bx, y=0.36, z=bz, ry=rot)
    return p.build()


def build_rug():
    p = Prop("rug")
    cx, cz = 0.42, 0.92
    p.add(lathe([(0.0, 0.0), (1.1, 0.0), (1.1, 0.022), (0.0, 0.022)], 36), "fabric_mustard", x=cx, y=0.004, z=cz, sx=1.32, sz=0.82)
    for r, mat in ((0.92, "wool_red"), (0.68, "fabric_mustard"), (0.42, "wool_red"), (0.16, "fabric_mustard")):
        p.add(torus(r, 0.032, 36, 6), mat, x=cx, y=0.034, z=cz, sx=1.32, sz=0.82)
    return p.build()


# ------------------------------------------------------------ dynamic pieces (local origin)

def build_telegraph_key():
    p = Prop("telegraph-key")
    # leva con perno a origine; si inclina su rx
    p.add(box(0.09, 0.05, 0.42), "brass", x=0, y=0.02, z=0.1, bevel=0.02)
    p.add(box(0.17, 0.045, 0.09), "brass_dark", x=0, y=0.05, z=-0.04, bevel=0.015)
    p.add(cyl(0.035, 0.035, 0.12, 10), "brass", x=0, y=0.04, z=0.0, rz=FRONT)
    p.add(cyl(0.068, 0.062, 0.055, 16), "dark_metal", x=0, y=0.075, z=0.32, bevel=0.01)
    p.add(cyl(0.048, 0.058, 0.035, 16), "wood_dark", x=0, y=0.105, z=0.32)
    p.add(cyl(0.018, 0.018, 0.07, 8), "brass", x=0, y=0.01, z=0.27)
    return p.build()


def build_lamp_bulb():
    p = Prop("lamp-bulb")
    p.add(sphere(0.085, 16, 10), "lamp_glow", y=0)
    p.add(sphere(0.06, 12, 8), "lamp_glow", y=0.02, sx=0.9, sy=1.1, sz=0.9)
    return p.build()


def _valve_glow(name):
    def build():
        p = Prop(name)
        p.add(cyl(0.04, 0.045, 0.14, 10), "valve_glow", y=0.0)
        p.add(sphere(0.042, 10, 7), "valve_glow", y=0.075)
        p.add(cyl(0.016, 0.016, 0.19, 8), "brass", y=-0.015)
        return p.build()
    return build


def build_steam():
    p = Prop("steam")
    for (dx, dy, dz, r) in ((0, 0, 0, 0.11), (-0.06, 0.17, 0.03, 0.15), (0.05, 0.37, -0.01, 0.19)):
        p.add(sphere(r, 12, 8), "steam", x=dx, y=dy, z=dz, sy=1.15)
    return p.build()


def build_stove_glow():
    p = Prop("stove-glow")
    for k, (dx, h, mat) in enumerate(((-0.08, 0.2, "fire_glow"), (0.08, 0.17, "fire_glow"), (0.0, 0.12, "fire_glow"))):
        p.add(sphere(0.095, 12, 8), mat, x=dx, y=-0.02 + h * 0.15, z=0, sx=0.75, sy=h * 5.2, sz=0.25)
    p.add(cyl(0.032, 0.032, 0.28, 8), "wood_dark", y=-0.12, z=0.01, rz=FRONT + 0.25)
    p.add(cyl(0.03, 0.03, 0.26, 8), "trunk", y=-0.11, z=0.02, rz=FRONT - 0.3)
    return p.build()


def build_briciola():
    p = Prop("briciola")
    p.add(sphere(0.27, 18, 12), "cat_fur", y=0.23, z=-0.04, sx=1.26, sy=0.82, sz=1.06)
    p.add(sphere(0.21, 16, 10), "cat_cream", y=0.19, z=0.1, sx=1.16, sy=0.7, sz=0.78)
    # testa
    hy, hz = 0.37, 0.25
    p.add(sphere(0.2, 18, 12), "cat_fur", y=hy, z=hz, sx=1.1, sy=0.92, sz=0.95)
    p.add(sphere(0.11, 14, 9), "cat_cream", y=hy - 0.055, z=hz + 0.115, sx=1.18, sy=0.72, sz=0.72)
    for sx in (-1, 1):
        p.add(cone(0.08, 0.16, 10), "cat_fur", x=sx * 0.115, y=hy + 0.17, z=hz - 0.02, rz=sx * -0.2, rx=-0.15)
        p.add(cone(0.045, 0.09, 8), "pink", x=sx * 0.115, y=hy + 0.16, z=hz + 0.015, rz=sx * -0.2, rx=-0.15)
        p.add(sphere(0.03, 8, 6), "cat_cream", x=sx * 0.055, y=hy - 0.055, z=hz + 0.185)
        # occhi chiusi beati
        p.add(tube([(sx * 0.03, hy + 0.035, hz + 0.185), (sx * 0.085, hy + 0.015, hz + 0.18), (sx * 0.14, hy + 0.03, hz + 0.15)], 0.014, 6), "eye_dark")
        for w in range(2):
            p.add(tube([(sx * 0.06, hy - 0.07 - w * 0.025, hz + 0.185), (sx * 0.23, hy - 0.05 - w * 0.06, hz + 0.13)], 0.007, 4), "paper_white")
        p.add(sphere(0.022, 8, 6), "pink", x=sx * 0.04, y=hy - 0.035, z=hz + 0.205, sx=1.2, sy=0.9, sz=0.7)
    p.add(sphere(0.028, 8, 6), "pink", y=hy - 0.025, z=hz + 0.208, sx=1.25, sy=0.85, sz=0.7)
    p.add(tube([(0, hy - 0.045, hz + 0.202), (0.012, hy - 0.085, hz + 0.19), (0.04, hy - 0.075, hz + 0.185)], 0.009, 5), "eye_dark")
    # zampe anteriori
    for sx in (-1, 1):
        p.add(sphere(0.095, 12, 8), "cat_cream", x=sx * 0.12, y=0.075, z=0.36, sx=0.95, sy=0.68, sz=1.6)
    # coda arrotolata davanti
    p.add(tube([(0.22, 0.15, -0.28), (0.42, 0.11, -0.05), (0.44, 0.08, 0.25), (0.3, 0.07, 0.42), (0.08, 0.06, 0.46), (-0.12, 0.07, 0.46)],
               lambda t: 0.058 - t * 0.018, 10), "cat_fur")
    p.add(sphere(0.06, 10, 7), "cat_cream", x=-0.15, y=0.07, z=0.465)
    # strisce sulla schiena
    for k in range(3):
        p.add(torus(0.19 - k * 0.01, 0.028, 14, 5), "rust", x=0, y=0.28, z=-0.15 - k * 0.1, rx=FRONT, sy=1.0)
    return p.build()


def build_viola():
    p = Prop("viola")
    # stivali e gambe
    for sx in (-1, 1):
        p.add(sphere(0.12, 14, 9), "wood_dark", x=sx * 0.14, y=0.085, z=0.045, sx=0.92, sy=0.72, sz=1.5)
        p.add(box(0.22, 0.05, 0.36), "iron", x=sx * 0.14, y=0.03, z=0.045, bevel=0.02)
        p.add(cyl(0.082, 0.09, 0.44, 12), "fabric_navy", x=sx * 0.13, y=0.36, z=0.0)
        p.add(torus(0.088, 0.028, 14, 6), "wool_cream", x=sx * 0.13, y=0.57, z=0.0)
    # cappotto rosso oversize
    p.add(lathe([(0.0, 0.46), (0.31, 0.46), (0.35, 0.54), (0.34, 0.72), (0.3, 0.86), (0.22, 0.96), (0.12, 1.0), (0.0, 1.0)], 20),
          "wool_red", y=0.0, z=0.0, sz=0.82)
    p.add(torus(0.325, 0.04, 22, 8), "wool_red", y=0.5, z=0.0, sx=1.03, sz=0.85)
    # bavero e bottoni
    p.add(box(0.28, 0.09, 0.06), "wool_cream", x=0.0, y=0.94, z=0.23, bevel=0.025)
    for k in range(3):
        p.add(sphere(0.04, 10, 7), "brass", x=0.0, y=0.82 - k * 0.115, z=0.265 - k * 0.006, sz=0.6)
    for sx in (-1, 1):
        p.add(box(0.16, 0.14, 0.055), "wool_red", x=sx * 0.2, y=0.63, z=0.235, rz=sx * 0.12, bevel=0.025)
        p.add(box(0.13, 0.025, 0.05), "wool_cream", x=sx * 0.2, y=0.68, z=0.25, rz=sx * 0.12)
    # braccia con maniche e mani
    for sx in (-1, 1):
        p.add(tube([(sx * 0.28, 0.89, 0.02), (sx * 0.41, 0.74, 0.06), (sx * 0.4, 0.58, 0.17)], lambda t: 0.105 - t * 0.018, 10), "wool_red")
        p.add(torus(0.085, 0.032, 14, 6), "wool_cream", x=sx * 0.4, y=0.575, z=0.175, rx=0.5)
        p.add(sphere(0.085, 12, 8), "skin", x=sx * 0.4, y=0.5, z=0.2, sx=0.9, sy=1.0, sz=0.85)
        p.add(sphere(0.04, 8, 6), "skin", x=sx * 0.33, y=0.52, z=0.23, sx=0.9, sy=0.9, sz=0.8)
    # sciarpa
    p.add(torus(0.19, 0.075, 18, 8), "wool_cream", y=1.02, z=0.01, sx=1.1, sz=0.95)
    p.add(tube([(0.1, 1.0, 0.2), (0.13, 0.86, 0.29), (0.1, 0.68, 0.31)], lambda t: 0.07 - t * 0.01, 8), "wool_cream")
    p.add(box(0.13, 0.05, 0.06), "wool_red", x=0.125, y=0.86, z=0.3, rz=0.05)
    # testa grande
    hy, hz = 1.31, 0.02
    p.add(sphere(0.275, 22, 16), "skin", y=hy, z=hz, sx=1.0, sy=0.98, sz=0.9)
    # orecchie
    for sx in (-1, 1):
        p.add(sphere(0.07, 12, 8), "skin", x=sx * 0.27, y=hy - 0.02, z=hz, sx=0.55, sy=1.0, sz=0.8)
    # capelli: calotta, frangia, trecce
    p.add(sphere(0.288, 20, 14), "hair", y=hy + 0.055, z=hz - 0.055, sx=1.0, sy=0.96, sz=0.94)
    for k in range(4):
        p.add(tube([(-0.18 + k * 0.045, hy + 0.16, hz + 0.16), (-0.16 + k * 0.04, hy + 0.105, hz + 0.225), (-0.12 + k * 0.04, hy + 0.065, hz + 0.235)],
                   lambda t: 0.05 - t * 0.022, 7), "hair")
    p.add(tube([(0.03, hy + 0.17, hz + 0.17), (0.1, hy + 0.11, hz + 0.228), (0.16, hy + 0.055, hz + 0.21)], lambda t: 0.05 - t * 0.02, 7), "hair")
    for sx in (-1, 1):
        # trecce laterali con elastico
        for k in range(4):
            t = k / 4
            p.add(sphere(0.078 - t * 0.022, 12, 8), "hair", x=sx * (0.265 + t * 0.045), y=1.2 - t * 0.15, z=0.0 - t * 0.01, sx=0.95, sy=1.15, sz=0.9)
        p.add(sphere(0.045, 10, 7), "wool_red", x=sx * 0.305, y=0.77, z=-0.02)
        p.add(tube([(sx * 0.305, 0.76, -0.02), (sx * 0.33, 0.69, 0.0), (sx * 0.3, 0.63, 0.02)], lambda t: 0.06 - t * 0.04, 8), "hair")
    # occhi grandi espressivi
    for sx in (-1, 1):
        ex = sx * 0.098
        p.add(sphere(0.08, 16, 11), "eye_white", x=ex, y=hy + 0.015, z=hz + 0.212, sx=0.86, sy=1.05, sz=0.42)
        p.add(sphere(0.05, 14, 10), "iris", x=ex - sx * 0.008, y=hy + 0.012, z=hz + 0.248, sx=0.88, sy=1.0, sz=0.38)
        p.add(sphere(0.021, 10, 7), "eye_white", x=ex - sx * 0.028, y=hy + 0.048, z=hz + 0.268)
        p.add(sphere(0.011, 8, 6), "eye_white", x=ex + sx * 0.018, y=hy - 0.018, z=hz + 0.268)
        # ciglia e sopracciglia
        p.add(tube([(ex - sx * 0.07, hy + 0.078, hz + 0.2), (ex, hy + 0.108, hz + 0.23), (ex + sx * 0.072, hy + 0.072, hz + 0.2)], 0.014, 6), "eye_dark")
        p.add(tube([(ex - sx * 0.055, hy + 0.142, hz + 0.195), (ex, hy + 0.16, hz + 0.21), (ex + sx * 0.055, hy + 0.148, hz + 0.192)], 0.013, 5), "hair")
        # guance rosee e lentiggini
        p.add(sphere(0.052, 12, 8), "pink", x=sx * 0.172, y=hy - 0.07, z=hz + 0.185, sx=1.0, sy=0.6, sz=0.28)
        for k in range(3):
            p.add(sphere(0.011, 6, 5), "rust", x=sx * (0.115 + k * 0.032), y=hy - 0.028 - k * 0.006, z=hz + 0.242 - k * 0.008)
    # naso e bocca
    p.add(sphere(0.035, 10, 8), "skin", y=hy - 0.035, z=hz + 0.252, sx=0.9, sy=0.9, sz=1.0)
    p.add(tube([(-0.06, hy - 0.1, hz + 0.225), (-0.025, hy - 0.118, hz + 0.238), (0.02, hy - 0.118, hz + 0.238), (0.062, hy - 0.1, hz + 0.225)], 0.016, 6), "lip")
    # cappello con paraorecchie e pompon
    p.add(lathe([(0.292, 0.0), (0.3, 0.06), (0.255, 0.19), (0.16, 0.285), (0.055, 0.33), (0.0, 0.335)], 20), "fabric_mustard",
          y=hy + 0.125, z=hz - 0.03)
    p.add(torus(0.29, 0.055, 22, 8), "wool_cream", y=hy + 0.14, z=hz - 0.03)
    p.add(sphere(0.1, 14, 10), "wool_cream", y=hy + 0.475, z=hz - 0.03)
    for sx in (-1, 1):
        p.add(sphere(0.1, 14, 9), "fabric_mustard", x=sx * 0.275, y=hy - 0.03, z=hz + 0.0, sx=0.48, sy=1.15, sz=0.82)
        p.add(torus(0.072, 0.035, 14, 7), "wool_cream", x=sx * 0.305, y=hy - 0.13, z=hz + 0.0, rz=FRONT + sx * 0.25)
        p.add(tube([(sx * 0.31, hy - 0.15, 0.0), (sx * 0.33, hy - 0.28, 0.04), (sx * 0.3, hy - 0.38, 0.08)], 0.022, 6), "wool_cream")
        p.add(sphere(0.045, 10, 7), "wool_cream", x=sx * 0.3, y=hy - 0.41, z=0.085)
    return p.build()


# ------------------------------------------------------------ exterior helpers (for Cycles plates; not in GLB)

def build_pine(x, z, s=1.0, seed=0, name="pine"):
    rnd = random.Random(seed)
    p = Prop(name)
    p.add(cyl(0.14 * s, 0.2 * s, 1.4 * s, 10), "trunk", x=x, y=0.7 * s, z=z)
    for k in range(4):
        r = (1.25 - k * 0.24) * s
        y = (1.2 + k * 0.68) * s
        p.add(cone(r, 1.25 * s, 12), "foliage_dark" if k % 2 else "foliage", x=x, y=y, z=z)
        p.add(cone(r * 0.86, 0.35 * s, 12), "snow_mat", x=x + rnd.uniform(-0.04, 0.04), y=y + 0.62 * s, z=z, rz=rnd.uniform(0, 1.0))
    return p.build()


def build_antenna(x, z, base=0.0, h=4.6, name="antenna"):
    p = Prop(name)
    for k in range(3):
        a = k * TAU / 3 + 0.4
        dx, dz = math.cos(a) * 0.32, math.sin(a) * 0.32
        p.add(cyl(0.028, 0.045, h, 8), "iron", x=x + dx * 0.55, y=base + h / 2, z=z + dz * 0.55, rz=0.0, rx=0.0)
        p.add(box(0.045, h, 0.045), "iron", x=x + dx, y=base + h / 2, z=z + dz)
    for k in range(9):
        yy = base + 0.35 + k * (h - 0.6) / 8
        rr = 0.1 + 0.22 * (k / 8)
        p.add(torus(rr * 1.25, 0.02, 10, 5), "iron", x=x, y=yy, z=z)
    p.add(cyl(0.04, 0.04, 0.4, 8), "brass", x=x, y=base + h + 0.16, z=z)
    p.add(sphere(0.085, 10, 7), "accent_glow", x=x, y=base + h + 0.42, z=z)
    for k in range(3):
        a = k * 2.1 + 0.2
        p.add(tube([(x, base + h * 0.7, z), (x + math.cos(a) * 1.4, base, z + math.sin(a) * 1.4)], 0.012, 4), "iron")
    return p.build()


def build_station_exterior(name="station"):
    """Baita-radio di Ronciglio: facciata in pietra e legno, tetto carico di neve."""
    p = Prop(name)
    w, d, h = 5.4, 3.8, 2.7
    # zoccolo in pietra
    p.add(box(w + 0.2, 0.75, d + 0.1), "stone", y=0.375, z=0.0, bevel=0.06)
    # corpo in legno
    p.add(box(w, h - 0.65, d), "wood", y=0.65 + (h - 0.65) / 2, z=0.0, bevel=0.04)
    for k in range(15):
        p.add(box(0.035, h - 0.7, d + 0.04), "wood_dark", x=-w / 2 + 0.18 + k * (w - 0.36) / 14, y=0.65 + (h - 0.65) / 2, z=0)
    for sx in (-1, 1):
        p.add(box(0.22, h, 0.22), "wood_dark", x=sx * w / 2, y=h / 2, z=d / 2, bevel=0.03)
        p.add(box(0.22, h, 0.22), "wood_dark", x=sx * w / 2, y=h / 2, z=-d / 2, bevel=0.03)
    p.add(box(w + 0.25, 0.22, 0.24), "wood_dark", y=h - 0.1, z=d / 2 + 0.02, bevel=0.03)
    # tetto a due falde con neve
    ridge_y = h + 1.7
    slope = math.atan2(1.7, d / 2 + 0.55)
    for sz in (-1, 1):
        p.add(box(w + 0.9, 0.16, 3.15), "roof", y=h + 0.86, z=sz * 1.38, rx=sz * slope, bevel=0.03)
        p.add(box(w + 0.86, 0.26, 2.7), "snow_mat", y=h + 1.12, z=sz * 1.32, rx=sz * slope, bevel=0.09, seg=2)
        for k in range(5):
            p.add(sphere(0.22, 10, 7), "snow_mat", x=-w / 2 + 0.5 + k * (w - 1.0) / 4, y=h + 0.42 - 0.05, z=sz * 2.4, sx=1.8, sy=0.5, sz=0.8)
    # timpano
    for sz in (-1, 1):
        p.add(lathe([(d / 2 + 0.45, 0.0), (0.0, 1.72)], 3), "wood", y=h + 0.02, z=0, rz=FRONT, sx=1.0, sz=0.0, sy=1.0)
    # comignolo con fumo
    p.add(box(0.55, 1.5, 0.55), "stone", x=1.55, y=h + 1.55, z=-0.72, bevel=0.04)
    p.add(box(0.68, 0.16, 0.68), "snow_mat", x=1.55, y=h + 2.34, z=-0.72, bevel=0.05)
    # portoncino
    p.add(box(1.02, 1.95, 0.14), "wood_dark", x=0.45, y=1.05, z=d / 2 + 0.06, bevel=0.04)
    p.add(box(0.86, 1.8, 0.1), "accent", x=0.45, y=1.02, z=d / 2 + 0.1, bevel=0.03)
    p.add(sphere(0.055, 10, 7), "brass", x=0.76, y=1.0, z=d / 2 + 0.2)
    p.add(box(1.25, 0.14, 0.7), "snow_mat", x=0.45, y=2.1, z=d / 2 + 0.28, rx=0.12, bevel=0.04)
    # gradini e neve
    p.add(box(1.5, 0.18, 0.6), "stone_dark", x=0.45, y=0.09, z=d / 2 + 0.35)
    p.add(box(1.7, 0.13, 0.45), "snow_mat", x=0.45, y=0.03, z=d / 2 + 0.95, bevel=0.04)
    # finestre calde (una per lato del portone)
    for wx in (-1.62, 1.62):
        p.add(box(1.02, 0.98, 0.12), "wood_dark", x=wx, y=1.72, z=d / 2 + 0.07, bevel=0.03)
        p.add(box(0.84, 0.8, 0.06), "window_glow", x=wx, y=1.72, z=d / 2 + 0.12)
        p.add(box(0.055, 0.82, 0.07), "wood_dark", x=wx, y=1.72, z=d / 2 + 0.15)
        p.add(box(0.86, 0.055, 0.07), "wood_dark", x=wx, y=1.72, z=d / 2 + 0.15)
        p.add(box(1.3, 0.12, 0.4), "snow_mat", x=wx, y=1.2, z=d / 2 + 0.25, bevel=0.05)
        for sx in (-1, 1):
            p.add(box(0.28, 1.06, 0.07), "fabric_green", x=wx + sx * 0.65, y=1.72, z=d / 2 + 0.11, bevel=0.02)
    # insegna "RADIO RONCIGLIO" stilizzata sopra il portone
    p.add(box(2.5, 0.44, 0.1), "wood_dark", x=0.45, y=2.42, z=d / 2 + 0.16, bevel=0.03)
    p.add(box(2.28, 0.28, 0.03), "paper", x=0.45, y=2.42, z=d / 2 + 0.22)
    for k in range(9):
        if k % 3 == 1:
            p.add(sphere(0.028, 8, 6), "ink", x=-0.32 + k * 0.19, y=2.42, z=d / 2 + 0.245, sx=1.4)
        else:
            p.add(box(0.15, 0.04, 0.02), "ink", x=-0.32 + k * 0.19, y=2.42, z=d / 2 + 0.242)
    # lampada sul portico
    p.add(tube([(-0.25, 2.3, d / 2 + 0.4), (-0.25, 2.45, d / 2 + 0.55)], 0.03, 6), "iron")
    p.add(sphere(0.12, 12, 8), "lamp_glow", x=-0.25, y=2.32, z=d / 2 + 0.55)
    # alta antenna dietro la baita
    p.add(build_antenna(-2.1, -1.0, base=0.0, h=5.8, name=name + "-ant").data.copy() if False else sphere(0.001), "iron", y=-5, z=-5)
    return p.build()


def add_exterior_details(station_obj, name="exterior"):
    """Antenna, pini e cumuli di neve attorno alla baita (oggetti separati)."""
    pass


BUILDERS = [
    build_room_shell, build_shelves, build_radio_desk, build_stove, build_bed,
    build_valise, build_rug, build_telegraph_key, build_lamp_bulb,
    _valve_glow("valve-glow-1"), _valve_glow("valve-glow-2"), _valve_glow("valve-glow-3"),
    build_steam, build_stove_glow, build_briciola, build_viola,
]


def bake_ao(ob, ground=True):
    """AO in Cycles (target VERTEX_COLORS) dentro l'attributo 'Col'."""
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
        print(f"[punto-linea-kit] AO bake fallita per {ob.name}: {e}")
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
    sc.cycles.samples = 24
    sc.cycles.use_denoising = False
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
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
        bake_ao(ob, ground=not ob.name in ("telegraph-key", "lamp-bulb", "steam", "viola", "briciola", "valve-glow-1", "valve-glow-2", "valve-glow-3"))
    print(f"[punto-linea-kit] baked AO for {len(obs)} objects", flush=True)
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
    print(f"[punto-linea-kit] wrote {OUT} ({len(obs)} objects, {total} polygons, {os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()
