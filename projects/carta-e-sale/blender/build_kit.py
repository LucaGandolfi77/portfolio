"""
Carta e Sale — Blender prop kit (headless).

    blender -b --factory-startup --python blender/build_kit.py   (npm run kit)

Isola di Sale: faro di Punta Sale, casa del guardiano, laboratorio ottico,
emporio, molo, gozzi, salina, gabbiani e i sei personaggi (vittoria, ada,
rina, elia, nino, lia). Ogni oggetto di primo livello è un prop di
src/world/props.ts o una parte del rig di src/world/characters.ts.
Materiali ritinteggiabili (accent, wall, roof, stone, foliage, cloth,
cloth2, skin, hair, pants) con texture PBR procedurali e UV box in metri;
AO in Cycles nei colori dei vertici. Deterministico.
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

    # carta: fibre sottili e lievi aloni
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


def tiled_roof(p, cx, cy, cz, w, d, h, ribs=True, upturn=0.24):
    """Tetto a padiglione cinese v4: falde curve (concave verso il colmo),
    file di coppi lungo la pendenza, colmo con testate rialzate, gronda e
    angoli a 翘角. `cy` è la quota della gronda, `h` l'alzata del colmo;
    il colmo corre lungo x, le falde scendono verso ±z."""
    segs = 4
    for sz in (1, -1):
        pts = []
        for k in range(segs + 1):
            t = k / segs
            z = cz + sz * (d / 2) * t
            y = cy + h * (1 - t) ** 1.35
            pts.append((z, y))
        for k in range(segs):
            z0, y0 = pts[k]
            z1, y1 = pts[k + 1]
            dz = z1 - z0
            dy = y1 - y0
            length = math.hypot(dz, dy) * 1.06
            ang = math.atan2(-dy, abs(dz))
            p.add(box(w, 0.075, length), "roof", x=cx, y=(y0 + y1) / 2, z=(z0 + z1) / 2,
                  rx=sz * ang, bevel=0.015)
        # fascia di gronda
        p.add(box(w + 0.06, 0.085, 0.1), "roof", x=cx, y=cy - 0.02, z=cz + sz * (d / 2 + 0.02), bevel=0.015)
        # coppi lungo la pendenza
        if ribs:
            n = max(5, int(w / 0.38))
            for i in range(n):
                x = cx - w / 2 + 0.16 + i * (w - 0.32) / max(1, n - 1)
                path = []
                for k in range(segs + 1):
                    t = k / segs
                    path.append((x, cy + h * (1 - t) ** 1.35 + 0.045, cz + sz * (d / 2) * t))
                p.add(tube(path, 0.042, 4), "roof")
        # angoli rialzati (翘角)
        for sx in (-1, 1):
            ex = cx + sx * w / 2
            ez = cz + sz * d / 2
            p.add(tube([(ex, cy + 0.05, ez),
                        (ex + sx * 0.16, cy + 0.15, ez + sz * 0.1),
                        (ex + sx * 0.27, cy + 0.33, ez + sz * 0.15)], lambda t: 0.045 - 0.028 * t, 5), "roof")
            p.add(sphere(0.04, 8, 6), "roof", x=ex + sx * 0.275, y=cy + 0.345, z=ez + sz * 0.155)
    # colmo con testate rialzate e decorazioni
    ridge_y = cy + h
    p.add(tube([(cx - w / 2 - 0.24, ridge_y + 0.2, cz), (cx - w / 2, ridge_y + 0.07, cz),
                (cx, ridge_y + 0.1, cz), (cx + w / 2, ridge_y + 0.07, cz),
                (cx + w / 2 + 0.24, ridge_y + 0.2, cz)], 0.078, 6), "roof")
    for sx in (-1, 1):
        p.add(sphere(0.075, 10, 7), "roof", x=cx + sx * (w / 2 + 0.26), y=ridge_y + 0.25, z=cz)
        p.add(cone(0.055, 0.2, 5), "roof", x=cx + sx * (w / 2 + 0.3), y=ridge_y + 0.42, z=cz, rz=-sx * 0.35)
    for k in range(-2, 3):
        p.add(box(0.1, 0.12, 0.16), "roof", x=cx + k * (w / 3.4), y=ridge_y + 0.11, z=cz, bevel=0.015)
    # travetti di gronda su entrambi i lati
    for k in range(-3, 4):
        p.add(box(0.07, 0.07, 0.42), "wood_dark", x=cx + k * (w / 7.2), y=cy - 0.1, z=cz + d / 2 + 0.16, rx=0.12)
        p.add(box(0.07, 0.07, 0.42), "wood_dark", x=cx + k * (w / 7.2), y=cy - 0.1, z=cz - d / 2 - 0.16, rx=-0.12)




# ------------------------------------------------------------ materiali extra (isola)

make_mat("salt", 0xEDE4D2, 0.9)
make_mat("lamp_glow", 0xFFD27A, 0.35, emission=0xFFD27A, estr=2.2)
make_mat("rope", 0x9A7A50, 0.95)
make_mat("rust", 0x9A4B32, 0.85)
make_mat("sea_glass", 0x86BDB8, 0.12, alpha=0.4)
make_mat("terracotta", 0xB65F3E, 0.82)
make_mat("copper", 0x4F7F7A, 0.55, metal=0.35)
make_mat("brass", 0xC9A24B, 0.32, metal=0.85)
make_mat("paint_blue", 0x3E6B7A, 0.7)
make_mat("canvas_blue", 0x5C8FA3, 0.9)
make_mat("glass_lens", 0xBFE6E0, 0.05, alpha=0.32)
make_mat("white_enamel", 0xEFE9DC, 0.55)
for _n, _f, _s in (("salt", "plaster", 0.25), ("rope", "fabric", 0.35), ("rust", "stone", 0.35),
                   ("terracotta", "roof", 0.5), ("copper", "stone", 0.3),
                   ("paint_blue", "wood", 0.35), ("canvas_blue", "fabric", 0.25)):
    add_surface_detail(_n, _f, _s)


def loft(sections, mat, p, **o):
    """Scafo per sezioni trasversali (liste di punti): carena dei gozzi."""
    bm = bmesh.new()
    rings = [[bm.verts.new(v) for v in sec] for sec in sections]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        c = sum((v.co for v in ring), Vector((0, 0, 0))) / len(ring)
        cv = bm.verts.new(c)
        for i in range(n - 1):
            tri = (cv, ring[i + 1], ring[i]) if flip else (cv, ring[i], ring[i + 1])
            bm.faces.new(tri)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p.add(bm, mat, **o)


def add_lamp(p, cx, cy, cz, s=1.0):
    """Lampada calda da esterno/molo: gancio, cappello, vetro luminoso."""
    p.add(torus(0.07 * s, 0.015 * s, 10, 5), "gold", x=cx, y=cy + 0.22 * s, z=cz)
    p.add(cyl(0.03 * s, 0.1 * s, 0.08 * s, 8), "dark_metal", x=cx, y=cy + 0.16 * s, z=cz)
    p.add(lathe([(0.001, -0.17), (0.1, -0.14), (0.15, -0.04), (0.15, 0.05), (0.08, 0.13), (0.001, 0.16)], 12),
          "lamp_glow", x=cx, y=cy, z=cz, sx=s, sy=s, sz=s)
    p.add(cyl(0.1 * s, 0.12 * s, 0.035 * s, 10), "dark_metal", x=cx, y=cy - 0.19 * s, z=cz)
    for dx in (-0.14, 0.0, 0.14):
        p.add(cyl(0.01 * s, 0.01 * s, 0.26 * s, 4), "dark_metal", x=cx + dx * s, y=cy - 0.02 * s, z=cz)
    p.add(torus(0.15 * s, 0.018 * s, 12, 5), "gold", x=cx, y=cy + 0.03 * s, z=cz)


def add_jar(p, x, y, z, s=1.0, label=True, lid="gold"):
    """Barattolo di sale con lettera: vetro, sale, coperchio, etichetta."""
    prof = [(0.001, 0.0), (0.105, 0.0), (0.125, 0.05), (0.13, 0.27), (0.105, 0.34), (0.09, 0.36), (0.001, 0.36)]
    p.add(lathe(prof, 12), "glass", x=x, y=y, z=z, s=s)
    salt_prof = [(0.001, 0.02), (0.095, 0.02), (0.11, 0.07), (0.112, 0.25), (0.001, 0.27)]
    p.add(lathe(salt_prof, 10), "salt", x=x, y=y, z=z, s=s)
    p.add(cyl(0.095 * s, 0.105 * s, 0.05 * s, 10), lid, x=x, y=y + 0.385 * s, z=z)
    if label:
        p.add(box(0.11 * s, 0.085 * s, 0.012 * s), "paper_white", x=x, y=y + 0.17 * s, z=z + 0.125 * s)
        p.add(box(0.075 * s, 0.012 * s, 0.008 * s), "ink", x=x, y=y + 0.18 * s, z=z + 0.133 * s)


def add_gull(p, x, y, z, ry=0.0, s=1.0, pose=0):
    """Gabbiano più preciso: petto, collo, testa, occhi, becco a due pezzi,
    ali a strati con punte scure, coda a ventaglio, zampe palmate."""
    cr, sr = math.cos(ry), math.sin(ry)

    def at(lx, ly, lz=0.0):
        return (x + lx * cr + lz * sr, y + ly, z - lx * sr + lz * cr)

    def add(src, mat, lx, ly, lz=0.0, **o):
        px, py, pz = at(lx, ly, lz)
        p.add(src, mat, x=px, y=py, z=pz, ry=ry, **o)

    head_lx = 0.23
    head_ly = 0.41 if pose != 1 else 0.31
    add(sphere(0.17 * s, 14, 9), "paper_white", -0.02 * s, 0.28 * s, 0, sx=1.55, sy=0.86, sz=0.84)
    add(sphere(0.125 * s, 12, 8), "paper_white", 0.1 * s, 0.27 * s, 0, sx=1.05, sy=0.9, sz=0.85)
    add(cyl(0.062 * s, 0.082 * s, 0.14 * s, 10), "paper_white", 0.18 * s, 0.36 * s, 0, rz=-0.5)
    add(sphere(0.085 * s, 12, 9), "paper_white", head_lx * s, head_ly * s, 0, sx=1.05, sy=0.95, sz=0.95)
    for sz in (-1, 1):
        add(sphere(0.017 * s, 7, 5), "eye_dark", (head_lx + 0.035) * s, (head_ly + 0.025) * s, sz * 0.06 * s)
    add(cone(0.036 * s, 0.15 * s, 7), "gold", (head_lx + 0.14) * s, (head_ly - 0.005) * s, 0, rz=-math.pi / 2)
    add(cone(0.022 * s, 0.07 * s, 6), "rust", (head_lx + 0.235) * s, (head_ly - 0.04) * s, 0, rz=-math.pi / 2 - 0.25)
    # ali a strati con punte scure
    for side in (-1, 1):
        add(sphere(0.13 * s, 12, 8), "paper_white", -0.05 * s, 0.3 * s, side * 0.13 * s, sx=1.65, sy=0.32, sz=0.55,
            rz=0.0)
        for k in range(3):
            add(box((0.3 - k * 0.05) * s, 0.032 * s, (0.11 - k * 0.02) * s), "paper_white",
                (-0.12 - k * 0.05) * s, (0.3 - k * 0.015) * s, side * (0.14 + k * 0.025) * s,
                rz=0.05, rx=side * 0.04)
        add(box(0.14 * s, 0.036 * s, 0.09 * s), "stone_dark", -0.33 * s, 0.27 * s, side * 0.17 * s, rz=0.18)
    # coda a ventaglio
    for k in range(3):
        add(box(0.17 * s, 0.03 * s, 0.065 * s), "stone_dark", -0.31 * s, 0.27 * s, (k - 1) * 0.065 * s, rz=0.08 - (k - 1) * 0.1)
    # zampe palmate
    for side in (-1, 1):
        add(cyl(0.013 * s, 0.013 * s, 0.17 * s, 5), "gold", 0.0, 0.11 * s, side * 0.055 * s)
        add(sphere(0.045 * s, 8, 5), "gold", 0.035 * s, 0.02 * s, side * 0.065 * s, sx=1.5, sy=0.28, sz=0.9)


def add_text(p, text, size=0.14, depth=0.006, mat="ink", x=0.0, y=0.0, z=0.0, ry=0.0, rz=0.0, rx=0.0):
    """Scritta in mesh (Font Blender -> bmesh, risoluzione bassa) nel piano XY
    del gioco, rivolta verso +z: targhe, insegne, nomi delle barche."""
    curve = bpy.data.curves.new("txt", 'FONT')
    curve.body = text
    curve.size = size
    curve.extrude = depth
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.resolution_u = 2
    ob = bpy.data.objects.new("txt", curve)
    bpy.context.scene.collection.objects.link(ob)
    try:
        dg = bpy.context.evaluated_depsgraph_get()
        ev = ob.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(ev)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0006)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if len(bm.faces) > 0:
            p.add(bm, mat, x=x, y=y, z=z, rx=rx, ry=ry, rz=rz)
        else:
            bm.free()
        bpy.data.meshes.remove(me)
    except Exception as exc:
        print(f"[carta-kit] testo '{text}' saltato: {exc}")
    finally:
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.curves.remove(curve)


def gable_wall(p, cx, cy, cz, w, d, h, mat="wall"):
    half = d / 2
    secs = []
    for sx in (-1, 1):
        x = cx + sx * w / 2
        secs.append([(x, cy, cz - half), (x, cy, cz + half), (x, cy + h, cz)])
    loft(secs, mat, p)


def coppi_roof(p, cx, cy, cz, w, d, h, overhang=0.35, tile_mat="terracotta", gutter=True, rows=0.32):
    """Tetto a due falde con file di coppi in terracotta, colmo, gronda e
    pluviale: sostituisce il tetto cinese per l'isola italiana."""
    half = d / 2
    ang = math.atan2(h, half)
    slope = math.hypot(half, h)
    ridge_y = cy + h
    p.add(box(w + 2 * overhang + 0.04, 0.09, 0.2), "wood_dark", x=cx, y=ridge_y + 0.02, z=cz, bevel=0.02)
    for sz in (1, -1):
        zc = cz + sz * half / 2
        yc = cy + h / 2
        p.add(box(w + 2 * overhang, 0.08, slope + 0.14), "wood_dark", x=cx, y=yc, z=zc, rx=sz * ang, bevel=0.02)
        n = max(4, int((w + 2 * overhang - 0.18) / rows))
        step = (w + 2 * overhang - 0.24) / max(1, n - 1)
        for i in range(n):
            xx = cx - (w / 2 + overhang - 0.12) + i * step
            p.add(cyl(0.068, 0.082, slope + 0.1, 6), tile_mat, x=xx, y=yc + 0.068, z=zc,
                  rx=sz * (math.pi / 2 + ang))
        # fascia di gronda e canale di gronda
        p.add(box(w + 2 * overhang + 0.06, 0.14, 0.07), "wood_dark", x=cx, y=cy - 0.02,
              z=cz + sz * (half + overhang - 0.02), bevel=0.015)
        if gutter:
            p.add(cyl(0.055, 0.055, w + 2 * overhang + 0.08, 8), "copper", x=cx, y=cy - 0.1,
                  z=cz + sz * (half + overhang + 0.04), rz=math.pi / 2)
    # colmo a coppi
    n_r = max(3, int((w + 0.3) / 0.44))
    for i in range(n_r):
        xx = cx - (w / 2 + 0.12) + i * (w + 0.24) / max(1, n_r - 1)
        p.add(cyl(0.105, 0.105, 0.42, 8), tile_mat, x=xx, y=ridge_y + 0.1, z=cz, rz=math.pi / 2)
    # testate di colmo
    for sx in (-1, 1):
        p.add(sphere(0.11, 8, 6), tile_mat, x=cx + sx * (w / 2 + overhang - 0.02), y=ridge_y + 0.1, z=cz)
    # pluviale laterale
    if gutter:
        p.add(tube([(cx - w / 2 - overhang + 0.12, cy - 0.1, cz + half + overhang + 0.04),
                    (cx - w / 2 - 0.12, cy - h * 0.55, cz + half - 0.02),
                    (cx - w / 2 - 0.12, 0.12, cz + half - 0.02)], 0.045, 6), "copper")


def add_fence(p, x0, z0, x1, z1, posts=4, h=0.85, mat="wood"):
    for i in range(posts):
        t = i / max(1, posts - 1)
        x = x0 + (x1 - x0) * t
        z = z0 + (z1 - z0) * t
        p.add(box(0.09, h, 0.09), mat, x=x, y=h / 2, z=z, bevel=0.015)
        p.add(box(0.12, 0.04, 0.12), mat, x=x, y=h + 0.02, z=z)
    for yy in (h * 0.42, h * 0.78):
        ang = math.atan2(x1 - x0, z1 - z0)
        length = math.hypot(x1 - x0, z1 - z0)
        p.add(box(0.05, 0.07, length), mat, x=(x0 + x1) / 2, y=yy, z=(z0 + z1) / 2, ry=ang)


# ------------------------------------------------------------ builders (game frame)

def build_lighthouse():
    """Faro di Punta Sale: torre a fasce con porta ad arco in conci, finestre
    incorniciate, galleria con balaustri, sala della lanterna con lente di
    Fresnel, cupola in rame a nervature, banderuola e targa incisa."""
    p = Prop("lighthouse")
    # basamento a tre ordini e gradini d'ingresso
    p.add(cyl(2.95, 3.15, 0.45, 24), "stone_dark", y=0.22, bevel=0.05)
    p.add(cyl(2.5, 2.72, 0.35, 24), "stone", y=0.55, bevel=0.04)
    p.add(cyl(2.16, 2.24, 0.16, 24), "stone_dark", y=0.78, bevel=0.02)
    for k in range(3):
        p.add(box(2.0 - k * 0.22, 0.15, 0.72 - k * 0.16), "stone",
              x=0, y=0.075 + k * 0.15, z=2.86 - k * 0.15, bevel=0.025)
    # torre con entasi (più segmenti), zoccolo e fasce
    prof = [(2.04, 0.82), (1.98, 1.5), (1.9, 2.5), (1.8, 3.6), (1.68, 4.7), (1.57, 5.8), (1.47, 6.9),
            (1.38, 7.8), (1.3, 8.26)]
    p.add(lathe(prof, 24), "wall", y=0)
    p.add(cyl(2.1, 2.14, 0.95, 24), "stone", y=1.28, bevel=0.02)
    for k in range(24):
        a = k / 24 * TAU
        p.add(box(0.3, 0.86, 0.05), "stone_dark", x=math.cos(a) * 2.115, y=1.28, z=math.sin(a) * 2.115, ry=-a + math.pi / 2)
    for yy, r0, r1 in ((2.7, 1.9, 1.86), (4.75, 1.68, 1.64), (6.65, 1.5, 1.46)):
        p.add(cyl(r1, r0, 0.58, 24), "accent", y=yy)
    # porta con cornice, conci ad arco, doghe e cardini
    p.add(box(1.42, 2.3, 0.24), "stone", x=0, y=1.66, z=1.99, bevel=0.03)
    p.add(box(1.04, 1.98, 0.14), "wood_dark", x=0, y=1.5, z=2.08, bevel=0.025)
    for k in range(4):
        p.add(box(0.2, 1.86, 0.035), "paint_blue", x=-0.33 + k * 0.22, y=1.5, z=2.16, bevel=0.008)
    for yy in (0.9, 2.02):
        p.add(box(0.95, 0.08, 0.03), "dark_metal", x=0, y=yy, z=2.185)
    for yy in (0.6, 1.3):
        p.add(cyl(0.035, 0.035, 0.3, 6), "dark_metal", x=-0.44, y=yy, z=2.19)
    p.add(torus(0.064, 0.017, 12, 6), "brass", x=0.34, y=1.35, z=2.2, rx=math.pi / 2)
    arch_y, arch_r = 2.6, 0.66
    for k in range(7):
        a = k / 6 * math.pi
        p.add(box(0.28, 0.24, 0.24), "stone", x=math.cos(a) * arch_r, y=arch_y + math.sin(a) * arch_r,
              z=1.99, rz=a - math.pi / 2, bevel=0.025)
    p.add(box(0.22, 0.34, 0.26), "stone", x=0, y=arch_y + arch_r + 0.08, z=2.0, bevel=0.025)
    p.add(box(1.3, 0.16, 0.06), "window_glow", x=0, y=1.86, z=2.14)
    p.add(box(1.38, 0.22, 0.09), "stone", x=0, y=1.7, z=2.16, bevel=0.02)
    p.add(tube([(1.35, 3.45, 1.66), (1.35, 3.5, 2.12), (1.35, 3.34, 2.12)], 0.025, 5), "dark_metal")
    add_lamp(p, 1.35, 3.1, 2.12, 0.58)
    # targa in pietra con testo
    p.add(box(1.5, 0.34, 0.09), "paper_white", x=-0.15, y=3.62, z=1.63, bevel=0.02)
    add_text(p, "FARO DI PUNTA SALE", size=0.095, depth=0.004, mat="ink", x=-0.15, y=3.67, z=1.685)
    add_text(p, "1897", size=0.075, depth=0.004, mat="ink", x=-0.15, y=3.55, z=1.685)
    # finestre con cornice in pietra, davanzale e scuri
    for yy, zz, hh in ((3.1, 1.78, 0.66), (5.4, 1.51, 0.6), (6.9, 1.41, 0.56)):
        p.add(box(0.5, hh + 0.2, 0.1), "stone", x=0, y=yy, z=zz + 0.02, bevel=0.02)
        p.add(box(0.3, hh, 0.07), "window_glow", x=0, y=yy, z=zz + 0.08)
        p.add(box(0.04, hh, 0.07), "wood_dark", x=0, y=yy, z=zz + 0.11)
        p.add(box(0.3, 0.04, 0.07), "wood_dark", x=0, y=yy, z=zz + 0.11)
        p.add(box(0.62, 0.08, 0.16), "stone", x=0, y=yy - hh / 2 - 0.13, z=zz + 0.1, bevel=0.02)
        for sx in (-1, 1):
            px = sx * 0.38
            p.add(box(0.16, hh + 0.04, 0.05), "paint_blue", x=px, y=yy, z=zz + 0.09, ry=-sx * 0.35, bevel=0.01)
    for sx in (-1, 1):
        for yy, r in ((3.9, 1.72), (6.2, 1.48)):
            p.add(box(0.08, 0.5, 0.36), "glass_dark", x=sx * r, y=yy, z=0)
            p.add(box(0.04, 0.62, 0.46), "stone", x=sx * (r + 0.01), y=yy, z=0)
            p.add(box(0.12, 0.07, 0.54), "stone", x=sx * (r + 0.04), y=yy - 0.32, z=0)
    # galleria con mensole, balaustri torniti e ringhiera doppia
    p.add(cyl(2.22, 1.84, 0.26, 24), "stone_dark", y=8.33, bevel=0.03)
    p.add(cyl(2.26, 2.26, 0.1, 24), "stone", y=8.49)
    for k in range(16):
        a = k / 16 * TAU
        x, z = math.cos(a) * 2.08, math.sin(a) * 2.08
        p.add(cyl(0.035, 0.042, 0.8, 6), "wood_dark", x=x, y=8.94, z=z)
        p.add(sphere(0.055, 7, 5), "wood_dark", x=x, y=8.86, z=z)
        p.add(box(0.18, 0.14, 0.3), "stone", x=math.cos(a) * 1.82, y=8.06, z=math.sin(a) * 1.82, ry=-a)
        if k % 2 == 0:
            p.add(box(0.06, 0.1, 0.52), "stone", x=math.cos(a) * 2.0, y=8.22, z=math.sin(a) * 2.0, ry=-a)
    p.add(torus(2.08, 0.045, 28, 6), "wood_dark", y=9.36)
    p.add(torus(2.08, 0.03, 28, 5), "wood_dark", y=8.92)
    # sala della lanterna
    p.add(cyl(1.34, 1.4, 0.26, 20), "dark_metal", y=8.58)
    p.add(cyl(1.2, 1.2, 1.58, 20), "glass", y=9.5)
    for k in range(10):
        a = k / 10 * TAU
        p.add(box(0.075, 1.64, 0.075), "frame_metal", x=math.cos(a) * 1.21, y=9.5, z=math.sin(a) * 1.21, ry=-a)
    p.add(torus(1.22, 0.055, 24, 6), "frame_metal", y=8.75)
    p.add(torus(1.22, 0.055, 24, 6), "frame_metal", y=10.24)
    p.add(torus(1.2, 0.025, 24, 5), "frame_metal", y=9.5)
    # lente di Fresnel: piedistallo in ottone, anelli di prismi, cuore luminoso
    p.add(cyl(0.54, 0.64, 0.2, 16), "brass", y=8.82)
    p.add(cyl(0.34, 0.44, 0.24, 14), "brass", y=9.02)
    p.add(cyl(0.34, 0.4, 1.05, 14), "gold_glow", y=9.62)
    for yy, rr in ((9.18, 0.78), (9.42, 0.88), (9.66, 0.88), (9.9, 0.76)):
        p.add(torus(rr, 0.095, 24, 8), "sea_glass", y=yy)
        p.add(torus(rr + 0.01, 0.025, 24, 5), "brass", y=yy + 0.11)
    for k in range(12):
        a = k / 12 * TAU + 0.15
        p.add(box(0.2, 0.54, 0.06), "glass_lens", x=math.cos(a) * 0.63, y=9.54, z=math.sin(a) * 0.63, ry=-a + math.pi / 2)
        p.add(box(0.05, 0.66, 0.05), "brass", x=math.cos(a) * 0.91, y=9.54, z=math.sin(a) * 0.91)
    p.add(sphere(0.2, 14, 9), "lamp_glow", y=9.54)
    p.add(cyl(0.44, 0.52, 0.16, 14), "dark_metal", y=10.19)
    p.add(cyl(0.06, 0.06, 0.5, 8), "brass", x=0.32, y=9.82, z=0.0, rz=0.0)
    # cupola in rame con nervature, sfera, banderuola e parafulmine
    p.add(lathe([(1.64, 0.0), (1.5, 0.2), (1.0, 0.56), (0.38, 0.88), (0.001, 1.0)], 24), "copper", y=10.34)
    for k in range(8):
        a = k / 8 * TAU
        pts = []
        for t in (0.0, 0.25, 0.5, 0.75, 1.0):
            rr = 1.62 * (1 - t) ** 0.7 + 0.05
            yy = 10.36 + t * 0.96
            pts.append((math.cos(a) * rr, yy, math.sin(a) * rr))
        p.add(tube(pts, 0.032, 5), "copper")
    p.add(cyl(0.11, 0.15, 0.3, 10), "brass", y=11.48)
    p.add(sphere(0.17, 12, 8), "gold", y=11.78)
    p.add(cyl(0.02, 0.025, 1.05, 6), "dark_metal", y=12.45)
    p.add(box(0.62, 0.05, 0.03), "dark_metal", x=0.16, y=12.78, z=0)
    p.add(box(0.2, 0.22, 0.03), "dark_metal", x=0.5, y=12.78, z=0, rz=0.4)
    p.add(sphere(0.055, 8, 6), "rust", y=13.02)
    # scogliere di base e lanterna di servizio
    for k in range(5):
        a = -0.4 + k * 0.2
        p.add(ico(0.36 + (k % 2) * 0.1, 1, 0.22, seed=10 + k), "rock",
              x=math.cos(a) * 3.05, y=0.12, z=math.sin(a) * 3.05, sy=0.6)
    return p.build()


def build_keeper_house():
    """Casa del guardiano: calce bianca, tetto in coppi di terracotta,
    comignolo, veranda, persiane a doghe, targa in mesh."""
    p = Prop("keeperHouse")
    W, D, H = 4.8, 3.8, 2.55
    top = 0.48 + H  # 3.03
    p.add(box(W + 0.52, 0.22, D + 0.52), "stone_dark", y=0.11, bevel=0.04)
    p.add(box(W + 0.22, 0.34, D + 0.22), "stone", y=0.37, bevel=0.03)
    p.add(box(W, H, D), "wall", y=0.48 + H / 2, bevel=0.04)
    p.add(box(W + 0.07, 0.62, D + 0.07), "stone", y=0.86, bevel=0.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for k in range(4):
                bw = 0.5 if k % 2 == 0 else 0.34
                p.add(box(bw, 0.44, 0.1), "stone",
                      x=sx * (W / 2 - bw / 2 + 0.065), y=0.68 + k * 0.62,
                      z=sz * (D / 2 + 0.03), bevel=0.025)
                p.add(box(0.1, 0.44, bw), "stone",
                      x=sx * (W / 2 + 0.03), y=0.68 + k * 0.62,
                      z=sz * (D / 2 - bw / 2 + 0.065), bevel=0.025)
    # tetto a due falde in coppi di terracotta con timpani
    gable_wall(p, 0, top - 0.02, 0, W, D, 1.22, "wall")
    coppi_roof(p, 0, top - 0.02, 0, W, D, 1.22, overhang=0.38, tile_mat="terracotta")
    # comignolo con cappa e due fumaioli
    p.add(box(0.62, 1.75, 0.62), "stone", x=1.5, y=3.78, z=-0.65, bevel=0.04)
    p.add(box(0.8, 0.12, 0.8), "stone_dark", x=1.5, y=4.66, z=-0.65, bevel=0.02)
    for dx in (-0.15, 0.15):
        p.add(cyl(0.1, 0.13, 0.36, 10), "terracotta", x=1.5 + dx, y=4.9, z=-0.65)
    p.add(box(0.22, 0.08, 0.22), "terracotta", x=1.5, y=5.1, z=-0.65)
    # porta in legno a doghe con cardini, maniglia e soglia
    door_x = -1.05
    p.add(box(1.26, 2.26, 0.12), "stone", x=door_x, y=1.62, z=D / 2 + 0.04, bevel=0.03)
    p.add(box(1.02, 2.04, 0.1), "wood_dark", x=door_x, y=1.55, z=D / 2 + 0.1, bevel=0.02)
    for k in range(4):
        p.add(box(0.19, 1.88, 0.035), "paint_blue", x=door_x - 0.33 + k * 0.22, y=1.55, z=D / 2 + 0.158, bevel=0.008)
    for yy in (0.95, 2.12):
        p.add(box(0.9, 0.09, 0.03), "dark_metal", x=door_x, y=yy, z=D / 2 + 0.185)
    for yy in (0.55, 1.25):
        p.add(cyl(0.035, 0.035, 0.28, 6), "dark_metal", x=door_x - 0.42, y=yy, z=D / 2 + 0.19)
    p.add(torus(0.06, 0.016, 12, 6), "brass", x=door_x + 0.32, y=1.42, z=D / 2 + 0.2, rx=math.pi / 2)
    p.add(box(1.65, 0.16, 0.76), "stone", x=door_x, y=0.08, z=D / 2 + 0.52, bevel=0.03)
    p.add(box(1.34, 0.13, 0.48), "stone", x=door_x, y=0.25, z=D / 2 + 0.3, bevel=0.03)
    # pensilina in coppi sopra la porta
    for sx in (-0.78, 0.78):
        p.add(box(0.11, 2.42, 0.11), "wood", x=door_x + sx, y=1.44, z=D / 2 + 0.78, bevel=0.02)
    p.add(box(1.9, 0.09, 1.0), "wood_dark", x=door_x, y=2.7, z=D / 2 + 0.46, rx=0.16, bevel=0.02)
    for k in range(6):
        p.add(cyl(0.06, 0.068, 1.02, 6), "terracotta", x=door_x - 0.78 + k * 0.31, y=2.78, z=D / 2 + 0.46,
              rx=math.pi / 2 - 0.16)
    # targa con testo in mesh
    p.add(box(1.25, 0.24, 0.05), "paper_white", x=door_x, y=2.72, z=D / 2 + 0.085, bevel=0.01)
    add_text(p, "CASA DEL GUARDIANO", size=0.075, depth=0.004, mat="ink", x=door_x, y=2.72, z=D / 2 + 0.115)
    add_lamp(p, door_x + 0.86, 2.06, D / 2 + 0.18, 0.46)
    # finestra grande con cornice in pietra, persiane a doghe e cassetta fiori
    win_x = 1.1
    p.add(box(1.56, 1.26, 0.12), "stone", x=win_x, y=2.02, z=D / 2 + 0.04, bevel=0.02)
    p.add(box(1.24, 0.96, 0.07), "window_glow", x=win_x, y=2.02, z=D / 2 + 0.09)
    p.add(box(0.055, 0.96, 0.07), "wood", x=win_x, y=2.02, z=D / 2 + 0.125)
    p.add(box(1.24, 0.055, 0.07), "wood", x=win_x, y=2.02, z=D / 2 + 0.125)
    for sx in (-1, 1):
        px = win_x + sx * 0.94
        p.add(box(0.42, 1.1, 0.055), "paint_blue", x=px, y=2.02, z=D / 2 + 0.12, ry=sx * 0.16, bevel=0.015)
        for k in range(5):
            p.add(box(0.34, 0.045, 0.025), "paint_blue", x=px - sx * 0.02, y=1.62 + k * 0.2,
                  z=D / 2 + 0.155, ry=sx * 0.16)
        p.add(box(0.46, 0.06, 0.09), "wood_dark", x=px, y=2.6, z=D / 2 + 0.13, ry=sx * 0.16)
    p.add(box(1.72, 0.1, 0.26), "stone", x=win_x, y=1.38, z=D / 2 + 0.17, bevel=0.02)
    p.add(box(1.3, 0.16, 0.2), "terracotta", x=win_x, y=1.5, z=D / 2 + 0.2, bevel=0.02)
    for k in range(5):
        p.add(ico(0.1, 1, 0.2, seed=20 + k), "foliage", x=win_x - 0.48 + k * 0.24, y=1.64, z=D / 2 + 0.22, sy=0.8)
        p.add(sphere(0.055, 7, 5), "accent" if k % 2 else "gold_glow", x=win_x - 0.44 + k * 0.24, y=1.76, z=D / 2 + 0.24)
    # seconda finestra piccola a sinistra
    p.add(box(0.86, 0.86, 0.1), "stone", x=-2.05, y=2.05, z=D / 2 + 0.04, bevel=0.02)
    p.add(box(0.62, 0.62, 0.06), "window_glow", x=-2.05, y=2.05, z=D / 2 + 0.08)
    p.add(box(0.04, 0.62, 0.06), "wood", x=-2.05, y=2.05, z=D / 2 + 0.11)
    p.add(box(0.62, 0.04, 0.06), "wood", x=-2.05, y=2.05, z=D / 2 + 0.11)
    p.add(box(1.0, 0.08, 0.2), "stone", x=-2.05, y=1.58, z=D / 2 + 0.12, bevel=0.02)
    # finestre laterali e retro con davanzale
    for sx in (-1, 1):
        p.add(box(0.09, 0.98, 1.18), "stone", x=sx * (W / 2 + 0.025), y=2.05, z=0.2, bevel=0.015)
        p.add(box(0.09, 0.82, 1.0), "window_glow", x=sx * (W / 2 + 0.065), y=2.05, z=0.2)
        for dz in (-0.34, 0, 0.34):
            p.add(box(0.06, 0.9, 0.05), "paint_blue", x=sx * (W / 2 + 0.1), y=2.05, z=0.2 + dz)
        p.add(box(0.14, 0.08, 1.34), "stone", x=sx * (W / 2 + 0.1), y=1.54, z=0.2)
    for k in range(3):
        p.add(box(1.6, 0.06, 0.06), "paint_blue", x=0, y=1.9 + k * 0.16, z=-D / 2 - 0.06)
    p.add(box(1.76, 0.08, 0.14), "stone", x=0, y=1.78, z=-D / 2 - 0.07)
    # abbaino e antenna
    p.add(box(0.92, 0.4, 0.92), "wood", x=-0.85, y=3.98, z=-0.5, bevel=0.03)
    p.add(box(0.74, 0.3, 0.06), "window_glow", x=-0.85, y=3.98, z=0.0)
    p.add(box(0.1, 0.34, 0.04), "wood", x=-0.85, y=3.98, z=0.04)
    p.add(cyl(0.022, 0.028, 1.85, 5), "dark_metal", x=-1.95, y=4.38, z=-1.1)
    for k in range(3):
        p.add(box(0.74 - k * 0.16, 0.03, 0.03), "dark_metal", x=-1.95, y=4.55 + k * 0.28, z=-1.1)
    # botte della pioggia, reti, cassetta postale e fiori di campo
    p.add(lathe([(0.3, 0.0), (0.34, 0.1), (0.35, 0.55), (0.3, 0.65)], 14), "wood", x=-2.35, y=0.02, z=2.38)
    for yy in (0.16, 0.5):
        p.add(torus(0.345, 0.022, 16, 6), "dark_metal", x=-2.35, y=yy, z=2.38)
    p.add(cyl(0.31, 0.31, 0.04, 14), "sea_glass", x=-2.35, y=0.62, z=2.38)
    p.add(ico(0.26, 2, 0.2, seed=31), "rope", x=2.0, y=0.58, z=2.16, sy=0.72)
    p.add(box(0.3, 0.34, 0.16), "paint_blue", x=door_x + 0.98, y=1.42, z=D / 2 + 0.12, bevel=0.02)
    p.add(box(0.26, 0.03, 0.02), "ink", x=door_x + 0.98, y=1.56, z=D / 2 + 0.21)
    p.add(sphere(0.03, 8, 6), "brass", x=door_x + 0.98, y=1.45, z=D / 2 + 0.21)
    for k, (x, z) in enumerate(((-2.25, 2.0), (-2.6, 1.7), (2.5, 1.9))):
        p.add(ico(0.18, 1, 0.22, seed=40 + k), "foliage", x=x, y=0.16, z=z, sy=0.7)
        p.add(sphere(0.05, 7, 5), "gold_glow" if k % 2 else "accent", x=x + 0.06, y=0.3, z=z + 0.08)
    return p.build()


def build_lens_workshop():
    """Laboratorio ottico: banco dei prismi, mensole di lenti, tavola di luce."""
    p = Prop("lensWorkshop")
    p.add(box(3.9, 0.16, 3.1), "wood", y=0.08, z=0, bevel=0.03)
    p.add(box(3.5, 0.1, 2.7), "wood_light", y=0.2, z=-0.1)
    for sx in (-1.65, 1.65):
        for sz in (-1.25, 1.1):
            p.add(box(0.14, 2.5, 0.14), "wood", x=sx, y=1.45, z=sz, bevel=0.025)
            p.add(box(0.22, 0.1, 0.22), "stone", x=sx, y=0.27, z=sz)
    p.add(box(3.3, 2.1, 0.12), "wall", y=1.45, z=-1.3, bevel=0.02)
    p.add(box(0.12, 1.5, 2.4), "wall", x=-1.66, y=1.15, z=-0.1)
    for sx in (-1.66, 1.66):
        p.add(box(0.13, 0.13, 2.8), "wood", x=sx, y=2.68, z=-0.05, bevel=0.02)
    for sz in (-1.3, 1.12):
        p.add(box(3.55, 0.14, 0.14), "wood", y=2.68, z=sz, bevel=0.02)
    # tetto inclinato con lucernario
    p.add(box(4.1, 0.11, 3.25), "roof", y=2.92, z=-0.05, rx=0.14, bevel=0.03)
    p.add(box(1.8, 0.06, 1.0), "glass_lab", x=0.4, y=3.12, z=-0.1, rx=0.14)
    for k in range(4):
        p.add(box(0.06, 0.09, 1.1), "frame_metal", x=-0.35 + k * 0.5, y=3.14, z=-0.1, rx=0.14)
    # scaffale posteriore con lenti e prismi
    for k in range(3):
        p.add(box(3.0, 0.07, 0.42), "wood_light", y=1.0 + k * 0.58, z=-1.05, bevel=0.015)
    for k in range(7):
        x = -1.2 + k * 0.4
        if k % 3 == 0:
            p.add(cyl(0.15, 0.15, 0.04, 14), "sea_glass", x=x, y=1.22, z=-1.02, rx=math.pi / 2, rz=0.3)
            p.add(torus(0.15, 0.025, 14, 5), "gold", x=x, y=1.22, z=-0.99, rz=0.3)
        elif k % 3 == 1:
            p.add(box(0.2, 0.26, 0.2), "glass", x=x, y=1.35, z=-1.0, ry=0.5, bevel=0.03)
            p.add(box(0.15, 0.2, 0.15), "sea_glass", x=x, y=1.34, z=-1.0, ry=0.5)
        else:
            p.add(cyl(0.1, 0.12, 0.24, 10), "gold", x=x, y=1.34, z=-1.02)
            p.add(sphere(0.08, 8, 6), "glass_dark", x=x, y=1.5, z=-1.02)
    # banco di lavoro e tavola di luce (davanti)
    p.add(box(3.1, 0.12, 0.85), "wood_light", y=1.02, z=0.72, bevel=0.03)
    for x in (-1.4, 0, 1.4):
        p.add(box(0.12, 0.86, 0.7), "wood", x=x, y=0.58, z=0.72, bevel=0.02)
    # dispositivo: base, pannello inclinato, sensore, prismi, luce calda
    p.add(box(1.05, 0.14, 0.62), "dark_metal", x=0.75, y=1.14, z=0.74, bevel=0.03)
    p.add(box(0.86, 0.52, 0.05), "glass", x=0.75, y=1.42, z=0.6, rx=-0.5)
    p.add(box(0.76, 0.42, 0.03), "lamp_glow", x=0.75, y=1.42, z=0.625, rx=-0.5)
    for k in range(3):
        p.add(box(0.13, 0.2, 0.13), "sea_glass", x=0.42 + k * 0.28, y=1.36, z=0.92, ry=0.6)
        p.add(box(0.1, 0.16, 0.1), "glass", x=0.42 + k * 0.28, y=1.36, z=0.92, ry=0.6)
    p.add(sphere(0.07, 8, 6), "lamp_glow", x=1.22, y=1.32, z=0.84)
    p.add(tube([(1.22, 1.3, 0.84), (1.42, 1.2, 0.8), (1.5, 1.1, 0.74)], 0.02, 5), "gold")
    # lente grande sul banco sinistro e attrezzi
    p.add(cyl(0.3, 0.3, 0.06, 16), "sea_glass", x=-0.85, y=1.28, z=0.68, rx=1.1)
    p.add(torus(0.3, 0.035, 16, 5), "gold", x=-0.85, y=1.28, z=0.68, rx=1.1)
    p.add(box(0.5, 0.09, 0.3), "wood", x=-0.85, y=1.11, z=0.72, bevel=0.02)
    for k in range(3):
        p.add(cyl(0.016, 0.016, 0.36, 5), "frame_metal", x=-1.42, y=1.2, z=0.62 + k * 0.06, rz=0.5 + k * 0.2)
    # lanterna appesa e insegna
    p.add(tube([(0, 2.6, 0.3), (0, 2.3, 0.3)], 0.018, 4), "dark_metal")
    add_lamp(p, 0, 2.05, 0.3, 0.6)
    p.add(box(1.1, 0.34, 0.07), "wood_dark", x=-0.8, y=2.5, z=1.16, bevel=0.02)
    p.add(box(0.9, 0.22, 0.03), "paper_white", x=-0.8, y=2.5, z=1.21)
    add_text(p, "OTTICA", size=0.15, depth=0.005, mat="ink", x=-0.8, y=2.5, z=1.235)
    # controventi, travi di copertura e attrezzi appesi
    for sx in (-1.65, 1.65):
        p.add(tube([(sx, 0.3, -1.25), (sx, 2.66, 1.1)], 0.045, 5), "wood")
        p.add(tube([(sx, 0.3, 1.1), (sx, 2.66, -1.25)], 0.045, 5), "wood")
    for k in range(5):
        x = -1.4 + k * 0.7
        p.add(tube([(x, 2.72, -1.2), (x, 3.02, 1.05)], 0.04, 5), "wood_dark")
    for k in range(4):
        zz = -0.8 + k * 0.55
        p.add(tube([(-1.62, 2.72, zz), (1.62, 3.02, zz)], 0.04, 5), "wood_dark")
    # riga di cassetti e attrezzi sul banco
    for k in range(3):
        p.add(box(0.52, 0.14, 0.05), "wood", x=-0.55 + k * 0.56, y=0.78, z=1.16, bevel=0.015)
        p.add(sphere(0.025, 7, 5), "brass", x=-0.55 + k * 0.56, y=0.78, z=1.2)
    p.add(tube([(1.35, 2.6, 1.15), (1.35, 2.15, 1.15)], 0.015, 4), "dark_metal")
    p.add(torus(0.14, 0.03, 12, 5), "brass", x=1.35, y=2.0, z=1.15, rx=math.pi / 2)
    p.add(cyl(0.02, 0.02, 0.5, 5), "brass", x=1.35, y=2.1, z=1.15)
    for k in range(3):
        p.add(cyl(0.035, 0.045, 0.12, 8), "glass_lens", x=1.62, y=2.25 + k * 0.14, z=1.1, rz=0.2)
    # cassa di lenti e sgabello
    p.add(box(0.62, 0.42, 0.5), "wood", x=-1.5, y=0.46, z=1.55, bevel=0.03)
    p.add(box(0.54, 0.08, 0.04), "paper_white", x=-1.5, y=0.52, z=1.81)
    p.add(cyl(0.22, 0.25, 0.08, 10), "wood_light", x=1.75, y=0.64, z=1.45)
    for k in range(3):
        a = k / 3 * TAU
        p.add(cyl(0.03, 0.03, 0.56, 5), "wood", x=1.75 + math.cos(a) * 0.17, y=0.36, z=1.45 + math.sin(a) * 0.17)
    return p.build()


def build_shop():
    """Emporio di Rina: tenda a righe, bancone, barattoli, casse e insegna."""
    p = Prop("shop")
    W, D, H = 3.6, 2.8, 2.45
    p.add(box(W + 0.4, 0.22, D + 0.4), "stone_dark", y=0.11, bevel=0.04)
    p.add(box(W, H, D), "wall", y=0.22 + H / 2, bevel=0.04)
    gable_wall(p, 0, 0.22 + H, 0, W, D, 0.95, "wall")
    coppi_roof(p, 0, 0.22 + H, 0, W, D, 0.95, overhang=0.3, rows=0.34)
    p.add(box(0.8, 0.7, 0.8), "stone", x=1.0, y=H + 0.95, z=-0.5, bevel=0.03)
    p.add(cyl(0.25, 0.3, 0.3, 8), "terracotta", x=1.0, y=H + 1.44, z=-0.5)
    # vetrina/bancone sul fronte
    p.add(box(2.2, 1.15, 0.09), "wood_dark", x=-0.3, y=1.55, z=D / 2 + 0.05, bevel=0.02)
    p.add(box(2.0, 0.95, 0.06), "window_glow", x=-0.3, y=1.55, z=D / 2 + 0.09)
    p.add(box(2.3, 0.13, 0.5), "wood", x=-0.3, y=0.94, z=D / 2 + 0.28, bevel=0.03)
    p.add(box(2.0, 0.06, 0.35), "wood_light", x=-0.3, y=1.02, z=D / 2 + 0.3)
    for k in range(4):
        p.add(box(0.055, 1.0, 0.06), "wood", x=-1.15 + k * 0.57, y=1.55, z=D / 2 + 0.11)
    # porta a destra
    p.add(box(1.0, 2.0, 0.1), "wood", x=1.25, y=1.2, z=D / 2 + 0.05, bevel=0.02)
    p.add(box(0.8, 1.82, 0.08), "wood_dark", x=1.25, y=1.18, z=D / 2 + 0.1, bevel=0.02)
    p.add(box(0.36, 0.6, 0.04), "window_glow", x=1.25, y=1.55, z=D / 2 + 0.15)
    p.add(sphere(0.045, 8, 6), "gold", x=0.98, y=1.16, z=D / 2 + 0.16)
    # tenda a righe verde/crema con frangia
    for k in range(8):
        x = -1.9 + k * 0.5
        mat_a = "accent" if k % 2 else "paper_white"
        p.add(box(0.5, 0.05, 1.15), mat_a, x=x + 0.25, y=2.52, z=D / 2 + 0.55, rx=0.3)
        p.add(cyl(0.16, 0.16, 0.5, 10), mat_a, x=x + 0.25, y=2.24, z=D / 2 + 1.07, rx=0.3)
        p.add(cyl(0.02, 0.02, 0.14, 5), "wood_dark", x=x + 0.25, y=2.35, z=D / 2 + 1.12)
    p.add(tube([(-1.95, 2.82, D / 2 + 0.02), (0, 2.68, D / 2 + 1.02), (1.95, 2.82, D / 2 + 0.02)], 0.035, 6), "wood_dark")
    for sx in (-1.9, 1.9):
        p.add(cyl(0.05, 0.06, 2.6, 7), "wood_dark", x=sx, y=1.34, z=D / 2 + 0.98)
        p.add(box(0.14, 0.08, 0.14), "stone", x=sx, y=0.05, z=D / 2 + 0.98)
    # scaffale esterno con barattoli e casse
    for k in range(3):
        p.add(box(2.6, 0.06, 0.36), "wood_light", x=-0.25, y=0.55 + k * 0.42, z=D / 2 + 0.26, bevel=0.015)
    for k in range(6):
        add_jar(p, -1.25 + k * 0.4, 0.58, D / 2 + 0.26, 0.72 + (k % 2) * 0.08, label=(k % 2 == 0), lid="gold" if k % 2 else "rust")
    for k in range(5):
        p.add(cyl(0.08, 0.09, 0.2, 8), "paper_white" if k % 2 else "accent", x=-1.1 + k * 0.46, y=1.46, z=D / 2 + 0.26)
    # insegna appesa con pesce
    p.add(tube([(-1.5, 2.55, D / 2 + 0.1), (-1.5, 2.55, D / 2 + 0.55)], 0.02, 4), "dark_metal")
    p.add(box(1.05, 0.46, 0.07), "paint_blue", x=-1.5, y=2.22, z=D / 2 + 0.55, bevel=0.025)
    add_text(p, "EMPORIO", size=0.15, depth=0.006, mat="paper_white", x=-1.5, y=2.26, z=D / 2 + 0.595)
    p.add(sphere(0.09, 10, 7), "paper_white", x=-1.5, y=2.08, z=D / 2 + 0.595, sx=1.5, sy=0.55, sz=0.25)
    p.add(cone(0.07, 0.12, 4), "paper_white", x=-1.33, y=2.08, z=D / 2 + 0.595, rz=math.pi / 2)
    for sx in (-1.0, 1.0):
        p.add(cyl(0.018, 0.018, 0.42, 5), "dark_metal", x=-1.5 + sx * 0.52, y=2.78, z=D / 2 + 0.55)
    # casse, barile, zoccolo e lanterna
    for k in range(3):
        p.add(box(0.62, 0.42, 0.5), "wood_light" if k != 1 else "wood", x=2.05 + (k % 2) * 0.06,
              y=0.24 + k * 0.42, z=1.75, ry=0.1 * k, bevel=0.03)
    p.add(lathe([(0.28, 0.0), (0.34, 0.12), (0.34, 0.62), (0.28, 0.74)], 12), "wood", x=-2.25, y=0.02, z=1.65)
    for yy in (0.16, 0.58):
        p.add(torus(0.335, 0.024, 14, 5), "dark_metal", x=-2.25, y=yy + 0.05, z=1.65)
    p.add(tube([(0.9, 2.75, D / 2 + 0.95), (0.9, 2.55, D / 2 + 0.95)], 0.02, 4), "dark_metal")
    add_lamp(p, 0.9, 2.32, D / 2 + 0.95, 0.42)
    # bilancia in ottone e cartello del pesce del giorno
    p.add(cyl(0.05, 0.09, 0.06, 10), "brass", x=-0.15, y=1.08, z=D / 2 + 0.3)
    p.add(cyl(0.022, 0.025, 0.42, 8), "brass", x=-0.15, y=1.3, z=D / 2 + 0.3)
    p.add(box(0.66, 0.035, 0.05), "brass", x=-0.15, y=1.5, z=D / 2 + 0.3)
    for sx in (-0.32, 0.02):
        p.add(torus(0.11, 0.018, 14, 5), "brass", x=-0.15 + sx, y=1.4, z=D / 2 + 0.3, rz=0.0, rx=math.pi / 2)
        p.add(cyl(0.15, 0.15, 0.03, 12), "brass", x=-0.15 + sx, y=1.26, z=D / 2 + 0.3)
    p.add(box(0.42, 0.3, 0.04), "wood_dark", x=1.82, y=1.72, z=D / 2 + 0.06, rz=-0.06)
    p.add(box(0.36, 0.24, 0.02), "ink", x=1.82, y=1.72, z=D / 2 + 0.09, rz=-0.06)
    p.add(bell_text := box(0.3, 0.035, 0.015), "paper_white", x=1.82, y=1.78, z=D / 2 + 0.105, rz=-0.06)
    p.add(box(0.24, 0.03, 0.015), "paper_white", x=1.83, y=1.7, z=D / 2 + 0.105, rz=-0.06)
    p.add(cyl(0.028, 0.04, 0.07, 8), "brass", x=1.25, y=2.0, z=D / 2 + 0.18)
    for k in range(2):
        p.add(box(0.7, 0.9, 0.07), "accent" if k == 0 else "cloth", x=-2.15 + k * 0.02, y=1.55,
              z=D / 2 + 0.14 + k * 0.04, ry=0.05)
    return p.build()


def build_pier():
    """Pontile in legno che entra in mare, con pali, scaletta, lampada e corde."""
    p = Prop("pier")
    length = 6.4
    for i in range(13):
        z = i * 0.5
        p.add(box(2.5, 0.09, 0.42), "wood" if i % 3 else "wood_light", x=0.0, y=0.42 + (0.015 if i % 2 else 0), z=z, bevel=0.02)
    for sx in (-0.85, 0.85):
        p.add(box(0.16, 0.2, length + 0.3), "wood_dark", x=sx, y=0.3, z=length / 2, bevel=0.02)
    for i in range(5):
        z = 0.4 + i * 1.45
        for sx in (-1.15, 1.15):
            p.add(cyl(0.11, 0.14, 2.6, 8), "wood_dark", x=sx, y=-0.65, z=z)
            p.add(torus(0.14, 0.03, 10, 5), "rope", x=sx, y=0.62, z=z)
        p.add(box(2.5, 0.09, 0.1), "wood_dark", x=0, y=0.3, z=z, bevel=0.01)
        if i % 2 == 0:
            p.add(tube([(-1.15, 0.2, z), (1.15, 1.25, z + 0.5)], 0.035, 5), "wood_dark")
    # pali d'ormeggio e scaletta a prua
    for sx in (-1.15, 1.15):
        z = length - 0.2
        p.add(cyl(0.13, 0.17, 1.7, 8), "wood_dark", x=sx, y=1.05, z=z)
        p.add(sphere(0.16, 10, 7), "wood_dark", x=sx, y=1.95, z=z, sy=0.8)
        p.add(torus(0.24, 0.04, 14, 5), "rope", x=sx, y=1.5, z=z, rx=math.pi / 2)
    for k in range(3):
        p.add(box(0.85, 0.06, 0.08), "wood_dark", x=0.0, y=0.05 - k * 0.25, z=length + 0.22)
    for sx in (-0.42, 0.42):
        p.add(box(0.07, 1.3, 0.07), "wood_dark", x=sx, y=0.42, z=length + 0.2)
    # lampada a palo a metà molo
    p.add(cyl(0.07, 0.085, 2.4, 8), "wood_dark", x=-1.15, y=1.62, z=3.1)
    p.add(box(0.75, 0.07, 0.07), "wood_dark", x=-0.8, y=2.72, z=3.1, rz=-0.08)
    p.add(tube([(-0.45, 2.66, 3.1), (-0.45, 2.5, 3.1)], 0.018, 4), "dark_metal")
    add_lamp(p, -0.45, 2.28, 3.1, 0.58)
    # cassa, cima arrotolata, salvagente e gabbiano sul palo
    p.add(box(0.62, 0.42, 0.48), "wood_light", x=0.55, y=0.68, z=2.2, ry=0.2, bevel=0.03)
    p.add(torus(0.2, 0.06, 16, 6), "rope", x=0.55, y=0.48, z=2.85)
    p.add(torus(0.28, 0.055, 18, 6), "accent", x=1.05, y=1.15, z=3.95, ry=0.4, rx=0.2)
    add_gull(p, 1.15, 2.05, length - 0.2, ry=0.6, s=0.85)
    return p.build()


def build_gozzo():
    """Gozzo da pesca ormeggiato: scafo a 10 sezioni, chiglia, ruota di prua,
    falchetta, ordinate, pagliolo, cabina, albero, rete, lampada, nome."""
    p = Prop("gozzo")
    xs = [-2.35, -2.05, -1.55, -0.9, -0.15, 0.6, 1.25, 1.85, 2.35, 2.62]
    beams = [0.32, 0.56, 0.78, 0.88, 0.9, 0.86, 0.78, 0.62, 0.38, 0.1]
    tops = [0.78, 0.64, 0.54, 0.48, 0.46, 0.47, 0.52, 0.62, 0.78, 1.0]
    keels = [0.36, 0.22, 0.1, 0.02, 0.0, 0.02, 0.08, 0.18, 0.36, 0.56]
    sections = []
    for x, w, t, k_ in zip(xs, beams, tops, keels):
        sections.append([(x, t, w), (x, (t + k_) * 0.5, w * 0.82), (x, k_, 0.0),
                         (x, (t + k_) * 0.5, -w * 0.82), (x, t, -w)])
    loft(sections, "wood_light", p)
    # chiglia e ruota di prua
    keel_pts = [(x, k_ - 0.02, 0) for x, k_ in zip(xs, keels)]
    p.add(tube(keel_pts, 0.06, 6), "wood_dark")
    p.add(tube([(2.55, 0.58, 0), (2.72, 0.98, 0), (2.66, 1.08, 0)], 0.055, 6), "wood_dark")
    p.add(sphere(0.06, 8, 6), "brass", x=2.67, y=1.09, z=0)
    # falchetta con bordo e specchio di poppa
    for side in (-1, 1):
        pts = [(x, t + 0.035, side * (w + 0.025)) for x, w, t in zip(xs, beams, tops)]
        p.add(tube(pts, 0.065, 7), "wood_dark")
        p.add(tube([(x, t - 0.12, side * (w + 0.05)) for x, w, t in zip(xs[1:-2], beams[1:-2], tops[1:-2])], 0.035, 5), "paint_blue")
    p.add(box(0.13, 0.6, 0.72), "wood_dark", x=-2.34, y=0.55, z=0, bevel=0.03)
    p.add(box(0.06, 0.09, 0.66), "brass", x=-2.4, y=0.86, z=0)
    # ordinate interne e pagliolo
    for k, x in enumerate((-1.6, -0.8, 0.0, 0.8, 1.6)):
        w = beams[min(range(len(xs)), key=lambda i: abs(xs[i] - x))]
        t = tops[min(range(len(xs)), key=lambda i: abs(xs[i] - x))]
        p.add(torus(w * 0.86, 0.035, 12, 5), "wood_dark", x=x, y=(t + 0.15) * 0.55, z=0, sx=0.72)
    p.add(box(3.4, 0.06, 1.36), "wood_light", x=0.05, y=0.3, z=0)
    for x in (-0.45, 1.2):
        p.add(box(0.36, 0.08, 1.58), "wood", x=x, y=0.52, z=0, bevel=0.02)
        p.add(box(0.08, 0.1, 1.64), "wood_dark", x=x - 0.06, y=0.52, z=0)
    # cabina con porta, oblò e tetto
    p.add(box(1.18, 0.94, 1.02), "wall", x=-1.3, y=0.94, z=0, bevel=0.04)
    p.add(box(1.34, 0.1, 1.16), "terracotta" if False else "roof", x=-1.3, y=1.44, z=0, bevel=0.03)
    p.add(box(0.42, 0.78, 0.05), "paint_blue", x=-1.52, y=0.86, z=0.53, bevel=0.015)
    p.add(sphere(0.03, 7, 5), "brass", x=-1.36, y=0.86, z=0.57)
    p.add(torus(0.11, 0.028, 14, 6), "brass", x=-1.05, y=1.07, z=0.53, rx=0.0)
    p.add(cyl(0.09, 0.09, 0.03, 14), "window_glow", x=-1.05, y=1.07, z=0.525, rx=math.pi / 2)
    for sx in (-1.82, -0.78):
        p.add(box(0.05, 0.9, 0.05), "paint_blue", x=sx, y=0.94, z=0.51)
    # albero, boma, sartie e lampada
    p.add(cyl(0.055, 0.075, 2.25, 8), "wood_dark", x=0.65, y=1.62, z=0)
    p.add(tube([(0.65, 2.28, 0), (0.18, 2.62, 0)], 0.035, 6), "wood_dark")
    p.add(tube([(0.65, 2.72, 0), (0.65, 1.75, 0.82), (0.62, 0.72, 0.88)], 0.016, 4), "rope")
    p.add(tube([(0.65, 2.72, 0), (0.65, 1.75, -0.82), (0.62, 0.72, -0.88)], 0.016, 4), "rope")
    p.add(tube([(0.65, 2.55, 0), (-0.32, 1.34, 0)], 0.02, 4), "rope")
    p.add(cyl(0.015, 0.015, 1.4, 4), "rope", x=-0.22, y=2.28, z=0.62, rz=0.9)
    add_lamp(p, 0.18, 2.12, 0, 0.3)
    # rete ammassata, gavitelli, cima, remo, timone
    p.add(ico(0.42, 2, 0.25, seed=41), "rope", x=1.15, y=0.54, z=0.2, sx=1.3, sy=0.5, sz=0.85)
    for k in range(4):
        p.add(sphere(0.095, 9, 6), "accent" if k % 2 else "paper_white", x=0.98 + k * 0.26, y=0.66, z=0.26 + (k % 2) * 0.16)
    p.add(torus(0.12, 0.03, 12, 5), "rope", x=2.3, y=0.93, z=0, rx=math.pi / 2)
    p.add(torus(0.14, 0.05, 14, 5), "rope", x=-0.9, y=0.42, z=0.3, rx=math.pi / 2)
    p.add(tube([(-0.7, 0.96, -0.92), (0.95, 0.74, -1.08), (1.25, 0.68, -1.12)], 0.032, 5), "wood_light")
    p.add(box(0.5, 0.045, 0.2), "wood_light", x=1.42, y=0.64, z=-1.14, rz=-0.15)
    for sx in (-0.15, 0.95):
        p.add(torus(0.05, 0.015, 10, 5), "brass", x=sx, y=0.64, z=0.88, rx=math.pi / 2)
    p.add(box(0.1, 0.9, 0.06), "wood_dark", x=-1.72, y=0.34, z=-1.12, rz=-0.25)
    p.add(box(0.44, 0.08, 0.06), "wood_dark", x=-1.5, y=0.8, z=-1.14, rz=0.15)
    add_text(p, "MAREA", size=0.16, depth=0.005, mat="ink", x=-1.3, y=1.2, z=0.545)
    return p.build()


def build_fortune():
    """La barca di papà, tirata a secco: fasciame, ordinate, rete, nome."""
    p = Prop("fortune")
    xs = [-2.15, -1.6, -0.8, 0.1, 0.95, 1.7, 2.2]
    beams = [0.44, 0.7, 0.82, 0.82, 0.72, 0.52, 0.14]
    tops = [0.76, 0.62, 0.52, 0.52, 0.6, 0.74, 0.98]
    keels = [0.34, 0.24, 0.2, 0.2, 0.24, 0.34, 0.52]
    sections = []
    for x, w, t, k_ in zip(xs, beams, tops, keels):
        sections.append([(x, (t + k_) * 0.5, w), (x, (t + k_) * 0.5, w * 0.8), (x, k_, 0.0),
                         (x, (t + k_) * 0.5, -w * 0.8), (x, (t + k_) * 0.5, -w)])
    loft(sections, "wood", p)
    for side in (-1, 1):
        pts = [(x, t + 0.02, side * (w + 0.02)) for x, w, t in zip(xs, beams, tops)]
        p.add(tube(pts, 0.06, 6), "wood_dark")
    p.add(box(0.12, 0.5, 0.9), "wood_dark", x=-2.15, y=0.55, bevel=0.03)
    # ordinate scoperchiate e asse mancante
    for k in range(4):
        x = 0.1 + k * 0.42
        p.add(torus(0.62 - k * 0.06, 0.04, 14, 5), "wood_dark", x=x, y=0.62, z=0, ry=math.pi / 2, sx=0.8)
    p.add(box(0.5, 0.1, 1.1), "wood_dark", x=1.55, y=0.42, z=0)
    # sostegni di legno sotto la chiglia
    for x in (-1.25, 1.05):
        p.add(box(1.0, 0.16, 1.85), "wood_dark", x=x, y=0.1, z=0, bevel=0.03)
        for sx in (-0.36, 0.36):
            p.add(box(0.16, 0.44, 0.16), "wood", x=x + sx, y=0.3, z=0.66, bevel=0.02)
            p.add(box(0.16, 0.44, 0.16), "wood", x=x + sx, y=0.3, z=-0.66, bevel=0.02)
    # rete drappeggiata, muschio, corda, ancora e fanale spento
    p.add(ico(0.6, 1, 0.25, seed=51), "rope", x=0.3, y=0.72, z=0.1, sx=1.6, sy=0.4, sz=0.9)
    p.add(ico(0.3, 1, 0.25, seed=52), "rope", x=1.5, y=0.68, z=-0.5, sy=0.6)
    for k in range(4):
        p.add(ico(0.14, 1, 0.25, seed=60 + k), "foliage_dark", x=-1.2 + k * 0.8, y=0.26, z=0.72 if k % 2 else -0.72, sy=0.5)
    p.add(torus(0.18, 0.05, 14, 5), "rope", x=-1.6, y=0.45, z=0.45)
    p.add(torus(0.15, 0.035, 12, 5), "dark_metal", x=-1.55, y=0.3, z=-0.55, rx=math.pi / 2)
    p.add(box(0.45, 0.06, 0.06), "dark_metal", x=-1.55, y=0.3, z=-0.55)
    p.add(tube([(-1.55, 0.42, -0.55), (-1.25, 0.7, -0.55)], 0.03, 5), "dark_metal")
    p.add(cyl(0.09, 0.11, 0.24, 8), "dark_metal", x=-0.35, y=0.92, z=0.2)
    p.add(cyl(0.07, 0.08, 0.16, 8), "glass_dark", x=-0.35, y=1.06, z=0.2)
    # telo cerato, cima, muschio e nome intagliato
    p.add(tube([(-1.7, 1.06, -0.12), (-0.6, 0.86, 0.18), (0.45, 0.82, 0.1), (1.35, 0.94, -0.1)], 0.02, 5), "cloth")
    p.add(box(1.15, 0.03, 0.9), "cloth", x=-0.35, y=0.93, z=0.0, rx=0.16, rz=0.05)
    p.add(box(0.62, 0.16, 0.05), "paint_blue", x=-0.5, y=0.58, z=0.9, bevel=0.02)
    add_text(p, "FORTUNA", size=0.12, depth=0.006, mat="paper_white", x=-0.5, y=0.58, z=0.932)
    # remo appoggiato
    p.add(tube([(-1.0, 1.02, 0.55), (0.9, 0.52, 0.92)], 0.035, 5), "wood_light")
    p.add(box(0.34, 0.05, 0.24), "wood_light", x=1.02, y=0.5, z=0.94, rz=-0.25)
    return p.build()


def build_salt_pan():
    """Salina: vasche poco profonde con croste di sale e argini di pietra."""
    p = Prop("saltPan")
    for k, (cx, cz, w, d) in enumerate(((-1.05, 0.0, 1.5, 1.25), (0.65, -0.25, 1.3, 1.1), (0.1, 0.95, 1.25, 1.0))):
        p.add(box(w, 0.24, d), "stone_dark", x=cx, y=0.12, z=cz, bevel=0.03)
        p.add(box(w - 0.22, 0.06, d - 0.22), "sea_glass", x=cx, y=0.24, z=cz)
        for i in range(3):
            p.add(ico(0.22 + (i % 2) * 0.08, 1, 0.22, seed=70 + k * 4 + i), "salt",
                  x=cx - 0.3 + i * 0.3, y=0.3, z=cz + ((i % 2) - 0.5) * 0.25, sy=0.55)
        p.add(box(w + 0.18, 0.16, 0.16), "stone", x=cx, y=0.08, z=cz - d / 2 - 0.02, bevel=0.025)
    p.add(box(0.25, 0.1, 2.5), "wood", x=-0.25, y=0.14, z=0.0, ry=0.35, bevel=0.02)
    p.add(tube([(1.25, 0.28, 1.15), (1.6, 0.9, 1.35)], 0.025, 5), "wood_light")
    p.add(box(0.42, 0.05, 0.10), "wood_light", x=1.62, y=0.92, z=1.36, rz=-0.5)
    for k in range(3):
        p.add(box(0.04, 0.10, 0.08), "wood_light", x=1.48 + k * 0.1, y=0.96, z=1.3, rz=-0.5)
    return p.build()


def build_bench():
    p = Prop("bench")
    for sx in (-0.72, 0.72):
        p.add(box(0.12, 0.5, 0.52), "wood_dark", x=sx, y=0.25, z=0, bevel=0.02)
        p.add(box(0.12, 0.62, 0.1), "wood_dark", x=sx, y=0.72, z=-0.22, rx=-0.12, bevel=0.02)
        p.add(box(0.14, 0.08, 0.56), "wood", x=sx, y=0.56, z=0.0, bevel=0.02)
    for k in range(3):
        p.add(box(1.78, 0.07, 0.15), "wood_light", y=0.52, z=-0.16 + k * 0.17, bevel=0.015)
    for k in range(2):
        p.add(box(1.78, 0.13, 0.06), "wood_light", y=0.72 + k * 0.2, z=-0.26, rx=-0.12, bevel=0.015)
    p.add(box(1.25, 0.08, 0.06), "paper_white", y=0.92, z=-0.29, rx=-0.12)
    p.add(cyl(0.035, 0.04, 0.32, 6), "cloth", x=-0.45, y=0.7, z=-0.05, rz=0.25)
    return p.build()


def build_net_rack():
    p = Prop("netRack")
    for z in (-0.8, 0.8):
        for sx in (-0.5, 0.5):
            p.add(tube([(sx, 0.0, z), (0, 1.85, z)], 0.05, 6), "wood")
        p.add(box(1.18, 0.09, 0.09), "wood_dark", y=1.05, z=z, bevel=0.02)
    p.add(cyl(0.07, 0.07, 2.35, 7), "wood_dark", y=1.88, z=0, rz=math.pi / 2)
    for k in range(9):
        zz = -0.8 + k * 0.2
        p.add(tube([(-0.85, 1.86, zz), (-0.3, 1.15, zz + 0.05), (0.25, 1.0, zz), (0.85, 1.6, zz)], 0.018, 4), "rope")
    for k in range(4):
        yy = 1.05 + k * 0.2
        p.add(tube([(-0.85, yy, -0.8), (-0.2, yy - 0.08, 0), (0.85, yy, 0.8)], 0.015, 4), "rope")
    for k in range(4):
        p.add(sphere(0.1, 8, 6), "accent" if k % 2 else "paper_white", x=-0.7 + k * 0.45, y=0.98 + (k % 2) * 0.06, z=0.25)
    p.add(lathe([(0.22, 0.0), (0.27, 0.1), (0.27, 0.42), (0.22, 0.5)], 10), "wood", x=0.95, y=0.02, z=0.55)
    p.add(torus(0.26, 0.02, 12, 5), "dark_metal", x=0.95, y=0.28, z=0.55)
    p.add(ico(0.3, 1, 0.2, seed=81), "rope", x=-0.95, y=0.26, z=0.5, sy=0.7)
    return p.build()


def build_crates():
    p = Prop("crates")
    for k in range(4):
        x = -0.48 + (k % 2) * 0.72
        y = 0.26 + (k // 2) * 0.48
        ry = 0.08 * (k - 1.5)
        p.add(box(0.68, 0.44, 0.52), "wood_light" if k % 2 else "wood", x=x, y=y, z=0, ry=ry, bevel=0.03)
        for j in range(3):
            p.add(box(0.6, 0.035, 0.03), "wood_dark", x=x, y=y + 0.13 - j * 0.13, z=0.27, ry=ry)
    p.add(box(0.7, 0.05, 0.52), "wood_dark", x=-0.48, y=0.68, z=0, ry=0.1)
    for k in range(4):
        p.add(sphere(0.11, 8, 6), "paper_white" if k % 2 else "accent", x=-0.68 + k * 0.15, y=0.76, z=0.05 + (k % 2) * 0.1, sy=0.7, sx=1.5)
    p.add(lathe([(0.25, 0.0), (0.3, 0.1), (0.3, 0.58), (0.25, 0.68)], 12), "wood", x=0.95, y=0.02, z=0.15)
    for yy in (0.14, 0.56):
        p.add(torus(0.295, 0.022, 14, 5), "dark_metal", x=0.95, y=yy, z=0.15)
    p.add(torus(0.22, 0.05, 14, 6), "rope", x=0.2, y=0.46, z=0.62, rx=math.pi / 2)
    add_jar(p, -0.95, 0.0, 0.55, 0.8)
    return p.build()


def build_jar_shelf():
    p = Prop("jarShelf")
    for sx in (-0.62, 0.62):
        p.add(box(0.1, 1.95, 0.12), "wood", x=sx, y=0.98, z=-0.14, bevel=0.02)
        p.add(box(0.1, 1.95, 0.12), "wood", x=sx, y=0.98, z=0.18, bevel=0.02)
    for k in range(4):
        p.add(box(1.42, 0.07, 0.42), "wood_light", y=0.36 + k * 0.5, z=0.02, bevel=0.02)
        p.add(box(1.3, 0.05, 0.04), "wood_dark", y=0.31 + k * 0.5, z=0.22)
    p.add(box(1.5, 0.1, 0.46), "wood_dark", y=1.98, z=0.02, bevel=0.02)
    years = ("2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025")
    for k in range(9):
        col = k % 3
        row = k // 3
        add_jar(p, -0.42 + col * 0.42, 0.41 + row * 0.5, 0.06, 0.78, label=True, lid="gold" if k % 2 else "rust")
    p.add(cyl(0.04, 0.05, 0.18, 8), "paper_white", x=0.5, y=1.72, z=0.08)
    p.add(ico(0.12, 1, 0.15, seed=88), "paper_white", x=-0.45, y=1.75, z=0.06, sy=0.4, sx=1.4)
    return p.build()


def build_lantern():
    p = Prop("lantern")
    p.add(cyl(0.22, 0.27, 0.14, 10), "stone_dark", y=0.07, bevel=0.02)
    p.add(cyl(0.035, 0.05, 0.72, 8), "dark_metal", y=0.46)
    p.add(cyl(0.14, 0.18, 0.06, 10), "gold", y=0.25)
    add_lamp(p, 0, 1.02, 0, 0.62)
    p.add(torus(0.24, 0.022, 14, 5), "dark_metal", y=0.88)
    return p.build()


def build_lamp_post():
    p = Prop("lampPost")
    p.add(box(0.44, 0.18, 0.44), "stone", y=0.09, bevel=0.03)
    p.add(box(0.34, 0.14, 0.34), "stone_dark", y=0.24, bevel=0.02)
    p.add(cyl(0.075, 0.1, 2.55, 8), "wood_dark", y=1.55)
    for yy in (0.55, 1.5, 2.45):
        p.add(torus(0.095, 0.022, 10, 5), "rope", y=yy)
    p.add(box(0.85, 0.09, 0.09), "wood_dark", x=0.35, y=2.72, rz=0.1, bevel=0.015)
    p.add(tube([(0.68, 2.66, 0), (0.68, 2.5, 0)], 0.02, 4), "dark_metal")
    add_lamp(p, 0.68, 2.24, 0, 0.62)
    p.add(sphere(0.07, 8, 6), "rust", x=0, y=2.86, z=0)
    p.add(cone(0.07, 0.14, 6), "rust", y=2.96)
    return p.build()


def build_rocks():
    p = Prop("rocks")
    rnd = random.Random(12)
    for i in range(10):
        a = i / 10 * TAU + rnd.uniform(-0.2, 0.2)
        r = 0.55 + rnd.uniform(0, 0.35)
        x, z = math.cos(a) * r, math.sin(a) * r
        p.add(ico(0.3 + rnd.uniform(0, 0.22), 1, 0.22, seed=90 + i), "rock",
              x=x, y=0.16, z=z, sy=0.62, rx=rnd.uniform(0, 2), rz=rnd.uniform(0, 2), ry=rnd.uniform(0, 2))
        if i % 3 == 0:
            p.add(ico(0.12, 1, 0.2, seed=110 + i), "stone_dark", x=x + 0.2, y=0.24, z=z - 0.12, sy=0.6)
        if i % 4 == 1:
            for k in range(2):
                p.add(sphere(0.055, 7, 5), "paper_white", x=x - 0.12 + k * 0.15, y=0.3, z=z + 0.14, sy=0.7)
    return p.build()


def build_sea_grass():
    p = Prop("seaGrass")
    rnd = random.Random(33)
    placed = 0
    attempts = 0
    while placed < 55 and attempts < 1200:
        attempts += 1
        x = rnd.uniform(-9.6, 9.6)
        z = rnd.uniform(-3.2, 9.8)
        if math.hypot(x, z - 1.5) < 2.6:
            continue
        if abs(x) < 1.7 and -4 < z < 10:
            continue
        if math.hypot(x - 4.7, z + 1.0) < 2.3 or math.hypot(x + 4.6, z + 0.6) < 3.2 or math.hypot(x + 6.2, z - 5.0) < 2.5 or math.hypot(x - 0.0, z + 5.2) < 3.0:
            continue
        for b in range(3):
            h = rnd.uniform(0.24, 0.52)
            lean = rnd.uniform(-0.18, 0.18)
            p.add(tube([(x + b * 0.05 - 0.05, 0.02, z), (x + b * 0.05 - 0.05 + lean, h * 0.6, z + lean * 0.5),
                        (x + b * 0.05 - 0.05 + lean * 1.8, h, z + lean * 1.1)], 0.022, 4),
                  "foliage" if (placed + b) % 3 else "foliage_dark")
        if placed % 7 == 0:
            p.add(sphere(0.045, 7, 5), "paper_white" if placed % 14 else "gold_glow", x=x, y=0.42, z=z)
        placed += 1
    return p.build()


def build_gulls():
    p = Prop("gulls")
    add_gull(p, -0.5, 0.0, 0.0, ry=0.4, s=1.0)
    add_gull(p, 0.45, 0.0, 0.35, ry=-0.7, s=0.9)
    add_gull(p, 0.15, 0.28, -0.35, ry=1.9, s=0.82)
    p.add(ico(0.3, 1, 0.2, seed=120), "rock", x=0.15, y=0.1, z=-0.35, sy=0.55)
    return p.build()


def build_driftwood():
    p = Prop("driftwood")
    p.add(tube([(-0.9, 0.1, 0.1), (-0.2, 0.16, -0.1), (0.5, 0.12, 0.15), (1.0, 0.2, 0.05)],
               lambda t: 0.09 - 0.04 * t, 7), "wood_light")
    p.add(tube([(-0.4, 0.08, -0.5), (0.1, 0.12, -0.2), (0.3, 0.1, 0.4)], lambda t: 0.06 - 0.03 * t, 6), "wood")
    p.add(tube([(0.6, 0.06, -0.45), (0.85, 0.09, -0.1)], 0.035, 6), "wood_dark")
    for k, (x, z, c) in enumerate(((-0.5, 0.55, "paper_white"), (0.45, 0.6, "accent"), (0.05, 0.72, "paper_white"), (0.9, -0.35, "gold_glow"))):
        p.add(ico(0.085, 1, 0.15, seed=130 + k), c, x=x, y=0.07, z=z, sy=0.55)
    # stella marina
    for k in range(5):
        a = k / 5 * TAU
        p.add(cone(0.05, 0.2, 4), "accent", x=-0.35 + math.cos(a) * 0.08, y=0.05, z=-0.25 + math.sin(a) * 0.08, rz=math.pi / 2, ry=-a)
    p.add(ico(0.14, 1, 0.2, seed=140), "foliage_dark", x=0.75, y=0.1, z=0.15, sy=0.55)
    return p.build()


def build_clothesline():
    p = Prop("clothesline")
    for sx in (-1.8, 1.8):
        p.add(cyl(0.07, 0.09, 2.25, 7), "wood", x=sx, y=1.12, z=0)
        p.add(box(0.24, 0.08, 0.24), "stone", x=sx, y=0.05, z=0)
        p.add(box(0.08, 0.08, 0.42), "wood_dark", x=sx, y=2.15, z=0)
    p.add(tube([(-1.8, 2.12, 0), (-0.9, 1.94, 0.04), (0, 1.9, 0), (0.9, 1.94, -0.03), (1.8, 2.12, 0)], 0.018, 5), "rope")
    for k, (x, w, mat, d) in enumerate(((-1.05, 0.58, "paper_white", 1.0), (-0.35, 0.42, "accent", 0.82), (0.35, 0.6, "cloth", 1.05), (1.05, 0.46, "paper_white", 0.78))):
        p.add(box(w, d, 0.025), mat, x=x, y=1.88 - d / 2, z=0.01, ry=0.04 * k, rz=0.03 * (k - 1.5))
        for sx in (-w * 0.32, w * 0.32):
            p.add(box(0.025, 0.09, 0.035), "wood_light", x=x + sx, y=1.92, z=0.02)
    p.add(ico(0.2, 1, 0.2, seed=151), "rope", x=1.45, y=1.86, z=0.0, sy=0.9)
    return p.build()


def build_buoys():
    p = Prop("buoys")
    cols = ("accent", "paper_white", "gold_glow", "rust")
    for k in range(4):
        x = -0.45 + k * 0.3
        z = -0.2 + (k % 2) * 0.35
        p.add(sphere(0.16 + (k % 2) * 0.04, 12, 8), cols[k], x=x, y=0.2 + (k % 2) * 0.04, z=z, sy=1.15)
        p.add(cyl(0.04, 0.055, 0.14, 8), "dark_metal", x=x, y=0.4 + (k % 2) * 0.06, z=z)
        p.add(torus(0.06, 0.015, 8, 5), "rope", x=x, y=0.49 + (k % 2) * 0.06, z=z, rx=math.pi / 2)
    p.add(box(0.62, 0.42, 0.5), "wood_dark", x=0.95, y=0.22, z=0.2, ry=0.2, bevel=0.03)
    p.add(torus(0.25, 0.04, 14, 5), "rope", x=-0.95, y=0.05, z=0.35)
    p.add(torus(0.2, 0.04, 14, 5), "rope", x=-0.95, y=0.12, z=0.35)
    return p.build()


def build_signpost():
    p = Prop("signpost")
    p.add(ico(0.26, 1, 0.2, seed=160), "rock", x=0, y=0.1, z=0.05, sy=0.55)
    p.add(cyl(0.075, 0.095, 2.15, 8), "wood_dark", y=1.08)
    p.add(box(1.35, 0.32, 0.08), "wood_light", x=0.38, y=1.85, z=0.08, bevel=0.025)
    p.add(box(0.28, 0.32, 0.1), "wood_light", x=1.05, y=1.85, z=0.08, ry=0.0, rz=0.7)
    p.add(box(1.15, 0.28, 0.08), "wood_light", x=-0.32, y=1.43, z=0.08, bevel=0.025)
    p.add(box(0.24, 0.28, 0.1), "wood_light", x=-0.9, y=1.43, z=0.08, rz=0.7)
    for k in range(2):
        p.add(box(0.82, 0.04, 0.02), "ink", x=0.38, y=1.9 - k * 0.11, z=0.125)
        p.add(box(0.7, 0.04, 0.02), "ink", x=-0.32, y=1.48 - k * 0.1, z=0.125)
    p.add(sphere(0.09, 10, 7), "gold", y=2.3, z=0)
    p.add(box(0.34, 0.16, 0.06), "paper_white", x=0, y=1.1, z=0.09)
    return p.build()


def build_tide_pools():
    p = Prop("tidePools")
    pools = ((-0.85, 0.15, 0.62), (0.55, -0.35, 0.48), (0.2, 0.75, 0.42))
    for k, (cx, cz, r) in enumerate(pools):
        p.add(torus(r, 0.15, 18, 6), "stone_dark", x=cx, y=0.08, z=cz, ry=0.3 * k, sx=1.0, sz=0.82)
        p.add(cyl(r - 0.04, r - 0.04, 0.05, 16), "sea_glass", x=cx, y=0.1, z=cz)
        for j in range(4):
            a = j * 1.6 + k
            p.add(ico(0.08, 1, 0.2, seed=170 + k * 4 + j), "accent" if j % 2 else "gold_glow",
                  x=cx + math.cos(a) * r * 0.45, y=0.14, z=cz + math.sin(a) * r * 0.38, sy=0.5)
        if k == 0:
            for j in range(5):
                a = j / 5 * TAU
                p.add(cone(0.04, 0.15, 4), "accent", x=cx + math.cos(a) * 0.07, y=0.16, z=cz + math.sin(a) * 0.07, rz=math.pi / 2, ry=-a)
    p.add(ico(0.22, 1, 0.22, seed=180), "rock", x=-0.2, y=0.16, z=-0.7, sy=0.6)
    return p.build()


# ------------------------------------------------------------ personaggi (v4, 6 id)

CHAR_IDS = ["vittoria", "ada", "rina", "elia", "nino", "lia"]

CHAR_STYLE = {
    "vittoria": dict(jaw=1.0, hair="bob", hat=None, coat="jacket", skirt=False, shoes="boots"),
    "ada": dict(jaw=0.96, hair="bun", hat=None, coat="long", skirt=True, shoes="low"),
    "rina": dict(jaw=1.03, hair="curls", hat="bandana", coat="apron", skirt=True, shoes="clogs"),
    "elia": dict(jaw=1.0, hair="short", hat="cap", coat="knit", skirt=False, shoes="boots"),
    "nino": dict(jaw=1.02, hair="short", hat="beanie", coat="fisher", skirt=False, beard=True, shoes="boots"),
    "lia": dict(jaw=0.97, hair="braids", hat=None, coat="raincoat", skirt=False, shoes="boots"),
}


def hair_lock(p, pts, r0=0.042, r1=0.014, side_seg=6, mat="hair"):
    p.add(tube(pts, lambda t: r0 * (1 - t) + r1 * t, side_seg), mat)


def add_hand(p, x, y, z, side=1, s=1.0, mat_name="skin"):
    p.add(sphere(0.05 * s, 10, 7), mat_name, x=x, y=y, z=z, sx=0.78, sy=1.05, sz=0.46)
    for k in range(4):
        fx = x + (k - 1.5) * 0.021 * s
        length = (0.082 - abs(k - 1.35) * 0.011) * s
        p.add(tube([(fx, y + 0.03 * s, z + 0.004 * s),
                    (fx + 0.003 * side * s, y + 0.03 * s - length * 0.6, z + 0.014 * s),
                    (fx + 0.002 * side * s, y + 0.03 * s - length, z + 0.026 * s)], 0.0082 * s, 5), mat_name)
    p.add(tube([(x + 0.03 * s * side, y - 0.002 * s, z + 0.022 * s),
                (x + 0.042 * s * side, y + 0.028 * s, z + 0.048 * s),
                (x + 0.036 * s * side, y + 0.058 * s, z + 0.054 * s)], 0.0102 * s, 5), mat_name)


FACE_VARIANTS = {
    "vittoria": dict(face=0.97, nose=0.92, eye=1.02, lip=1.0, age=0),
    "ada": dict(face=0.98, nose=1.04, eye=0.94, lip=0.9, age=1),
    "rina": dict(face=1.05, nose=1.08, eye=1.0, lip=1.05, age=1),
    "elia": dict(face=0.96, nose=1.1, eye=0.98, lip=0.95, age=0),
    "nino": dict(face=1.04, nose=1.15, eye=0.92, lip=0.9, age=2),
    "lia": dict(face=1.02, nose=0.86, eye=1.14, lip=1.0, age=0),
}


def add_face_v4(p, cid, jaw=1.0):
    """Volto v2: cranio e mascella con variazioni per personaggio, occhi con
    palpebre e ciglia, sopracciglia, naso a dorso, labbra, orecchie, rughe."""
    var = FACE_VARIANTS.get(cid, dict(face=1.0, nose=1.0, eye=1.0, lip=1.0, age=0))
    fw = var["face"]
    nw = var["nose"]
    ew = var["eye"]
    lw = var["lip"]
    p.add(cyl(0.082, 0.1, 0.2, 14), "skin", x=0, y=-0.1, z=-0.01)
    prof = [(0.0, -0.165), (0.058, -0.158), (0.098, -0.132), (0.124 * jaw, -0.092),
            (0.144 * jaw, -0.035), (0.158, 0.03), (0.168, 0.09), (0.164, 0.15),
            (0.14, 0.208), (0.094, 0.252), (0.045, 0.27), (0.0, 0.274)]
    p.add(lathe(prof, 20), "skin", x=0, y=0, z=0, sx=fw, sz=0.92)
    for sx in (-1, 1):
        # orecchie con padiglione e incavo
        p.add(sphere(0.05, 12, 8), "skin", x=sx * 0.168 * fw, y=0.025, z=-0.012, sx=0.34, sy=1.0, sz=0.68)
        p.add(sphere(0.026, 9, 7), "skin", x=sx * 0.182 * fw, y=0.028, z=0.004, sx=0.42, sy=1.12, sz=0.6)
        p.add(sphere(0.013, 7, 5), "eye_dark" if var["age"] == 0 else "skin", x=sx * 0.176 * fw, y=0.028, z=0.018,
              sx=0.4, sy=1.0, sz=0.35)
        # occhio: sclera, iride, luce, palpebra superiore con ciglia, inferiore
        ex = sx * 0.062 * fw
        p.add(sphere(0.033, 14, 9), "eye_white", x=ex, y=0.05, z=0.142, sx=1.02, sy=0.72 * ew, sz=0.42)
        p.add(sphere(0.0175, 12, 8), "iris", x=ex, y=0.05, z=0.16, sx=1.0, sy=1.0 * ew, sz=0.45)
        p.add(sphere(0.0055, 6, 5), "eye_white", x=sx * 0.056 * fw, y=0.057, z=0.168)
        p.add(tube([(sx * 0.028 * fw, 0.072, 0.152), (ex, 0.086, 0.157), (sx * 0.1 * fw, 0.068, 0.142)], 0.006, 6), "hair")
        p.add(tube([(sx * 0.03 * fw, 0.075, 0.153), (ex, 0.066, 0.156), (sx * 0.096 * fw, 0.066, 0.145)],
                   0.0028, 5), "hair")
        p.add(tube([(sx * 0.032 * fw, 0.032, 0.151), (ex, 0.026, 0.154), (sx * 0.094 * fw, 0.036, 0.142)],
                   0.0035, 5), "skin")
        # sopracciglio (più folto per Nino)
        bt = 0.011 if cid == "nino" else 0.0085
        p.add(tube([(sx * 0.024 * fw, 0.106, 0.156), (ex, 0.118 * (0.9 + 0.1 * ew), 0.158),
                    (sx * 0.104 * fw, 0.106, 0.144)], lambda t: bt * (1 - t * 0.55), 6), "hair")
        # zigomi
        p.add(sphere(0.045, 12, 8), "skin", x=sx * 0.088 * fw, y=-0.005, z=0.108, sx=0.7, sy=0.65, sz=0.42)
    # naso: dorso, punta, narici
    p.add(tube([(0, 0.07, 0.152), (0, 0.02, 0.176), (0, -0.018, 0.183 + 0.02 * (nw - 1)), (0, -0.034, 0.164)],
               lambda t: (0.012 + 0.011 * math.sin(t * math.pi * 0.85)) * nw, 8), "skin")
    for sx in (-1, 1):
        p.add(sphere(0.014 * nw, 8, 6), "skin", x=sx * 0.02 * nw, y=-0.034, z=0.162, sx=0.85, sy=0.7, sz=0.75)
        p.add(sphere(0.007, 6, 4), "eye_dark", x=sx * 0.014 * nw, y=-0.039, z=0.166, sx=0.8, sy=0.6, sz=0.4)
    # labbra
    p.add(tube([(-0.04 * lw, -0.074, 0.15), (-0.018 * lw, -0.066, 0.164), (0, -0.07, 0.167),
                (0.018 * lw, -0.066, 0.164), (0.04 * lw, -0.074, 0.15)], 0.0085 * lw, 6), "lip")
    p.add(tube([(-0.03 * lw, -0.086, 0.154), (0, -0.092, 0.164), (0.03 * lw, -0.086, 0.154)],
               lambda t: (0.009 + 0.004 * math.sin(t * math.pi)) * lw, 6), "lip")
    # rughe e segni dell'età (solo geometria leggera)
    if var["age"] >= 1:
        for sx in (-1, 1):
            p.add(tube([(sx * 0.09 * fw, 0.045, 0.147), (sx * 0.12 * fw, 0.055, 0.132)], 0.003, 4), "lip")
            p.add(tube([(sx * 0.09 * fw, 0.036, 0.147), (sx * 0.12 * fw, 0.03, 0.132)], 0.003, 4), "lip")
            p.add(tube([(sx * 0.02, 0.05, 0.165), (sx * 0.028, 0.03, 0.16)], 0.003, 4), "lip")
    if var["age"] >= 2:
        for k in range(2):
            p.add(tube([(-0.07 + k * 0.02, 0.155 + k * 0.022, 0.13), (0.07 - k * 0.02, 0.155 + k * 0.022, 0.13)],
                       0.0035, 4), "lip")
    return


def _char_head(cid):
    def build():
        p = Prop(f"char-{cid}-head")
        st = CHAR_STYLE[cid]
        add_face_v4(p, cid, jaw=st["jaw"])
        hair = st["hair"]
        hat = st["hat"]
        p.add(sphere(0.2, 18, 10), "hair", x=0, y=0.165, z=-0.052, sx=0.99, sy=1.0, sz=0.98)
        if hair == "bob":
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.13, 0.25, 0.04), (sx * 0.17, 0.12, 0.07), (sx * 0.175, -0.02, 0.05),
                              (sx * 0.16, -0.14, 0.03)], 0.05, 0.02)
                hair_lock(p, [(sx * 0.165, 0.16, 0.01), (sx * 0.19, 0.04, 0.02), (sx * 0.18, -0.08, 0.02)], 0.04, 0.014)
            hair_lock(p, [(0.02, 0.285, 0.1), (0.07, 0.225, 0.15), (0.12, 0.145, 0.125)], 0.042, 0.012)
            hair_lock(p, [(-0.01, 0.285, 0.105), (-0.06, 0.235, 0.152), (-0.12, 0.155, 0.12)], 0.042, 0.012)
        elif hair == "bun":
            p.add(sphere(0.112, 14, 9), "hair", x=0.01, y=0.295, z=-0.09, sy=0.82)
            p.add(torus(0.07, 0.02, 14, 6), "hair", x=0.01, y=0.285, z=-0.09, rx=0.45)
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.11, 0.26, 0.05), (sx * 0.158, 0.14, 0.07), (sx * 0.148, 0.02, 0.06)], 0.036, 0.012)
            hair_lock(p, [(0.0, 0.275, 0.1), (0.055, 0.235, 0.135), (0.1, 0.175, 0.12)], 0.032, 0.011)
            hair_lock(p, [(0.0, 0.275, 0.1), (-0.055, 0.235, 0.135), (-0.1, 0.175, 0.12)], 0.032, 0.011)
            p.add(cyl(0.01, 0.01, 0.28, 6), "gold", x=0.12, y=0.27, z=-0.07, rz=0.7)
            p.add(sphere(0.022, 8, 6), "gold_glow", x=0.22, y=0.315, z=-0.07)
        elif hair == "curls":
            for k in range(8):
                a = k / 8 * TAU
                p.add(sphere(0.07, 9, 6), "hair", x=math.cos(a) * 0.16, y=0.13 + (k % 2) * 0.05,
                      z=math.sin(a) * 0.13 - 0.02)
        elif hair == "short":
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.13, 0.25, 0.04), (sx * 0.17, 0.13, 0.05), (sx * 0.165, 0.02, 0.03)], 0.04, 0.015)
            for k in range(3):
                hair_lock(p, [(0.04 * (k - 1), 0.28, 0.08), (0.06 * (k - 1), 0.25, 0.14), (0.075 * (k - 1), 0.2, 0.15)],
                          0.034, 0.012)
        elif hair == "braids":
            for sx in (-1, 1):
                for k in range(4):
                    t = k / 4
                    hair_lock(p, [(sx * 0.14, 0.24 - t * 0.18, 0.03 + t * 0.005),
                                  (sx * 0.175, 0.16 - t * 0.22, 0.03),
                                  (sx * 0.155, 0.08 - t * 0.24, 0.03)], 0.038, 0.028)
                p.add(sphere(0.03, 8, 6), "accent", x=sx * 0.155, y=-0.04, z=0.03)
                hair_lock(p, [(sx * 0.15, -0.05, 0.03), (sx * 0.16, -0.14, 0.035), (sx * 0.145, -0.2, 0.03)], 0.028, 0.01)
            hair_lock(p, [(0.03, 0.285, 0.1), (0.075, 0.23, 0.148), (0.11, 0.16, 0.13)], 0.038, 0.012)
            hair_lock(p, [(-0.02, 0.285, 0.105), (-0.06, 0.235, 0.15), (-0.115, 0.16, 0.125)], 0.038, 0.012)
        if hat == "bandana":
            p.add(lathe([(0.19, 0.2), (0.205, 0.27), (0.14, 0.335), (0.0, 0.35)], 16), "cloth2", x=0, y=0.02, z=-0.03)
            p.add(sphere(0.06, 9, 6), "cloth2", x=0.08, y=0.2, z=-0.21)
            p.add(sphere(0.05, 9, 6), "cloth2", x=-0.06, y=0.17, z=-0.21)
            p.add(box(0.12, 0.04, 0.03), "cloth2", x=0.02, y=0.19, z=-0.215)
        elif hat == "cap":
            p.add(lathe([(0.2, 0.0), (0.205, 0.09), (0.13, 0.16), (0.0, 0.18)], 16), "cloth2", x=0, y=0.22, z=-0.02)
            p.add(box(0.3, 0.035, 0.19), "cloth2", x=0, y=0.22, z=0.2, rx=-0.12)
            p.add(cyl(0.207, 0.21, 0.035, 16), "accent", y=0.245, z=-0.02)
            p.add(sphere(0.03, 8, 6), "gold", y=0.4, z=-0.02)
        elif hat == "beanie":
            p.add(lathe([(0.205, 0.0), (0.21, 0.12), (0.15, 0.24), (0.05, 0.28), (0.0, 0.285)], 16),
                  "cloth2", x=0, y=0.2, z=-0.03)
            p.add(torus(0.205, 0.035, 16, 6), "cloth2", x=0, y=0.215, z=-0.03)
            p.add(torus(0.205, 0.025, 16, 5), "accent", x=0, y=0.26, z=-0.03)
            p.add(sphere(0.06, 9, 6), "cloth2", y=0.49, z=-0.03)
        if st.get("beard"):
            for k in range(5):
                sx = (k - 2) / 2
                hair_lock(p, [(sx * 0.085, -0.05, 0.1), (sx * 0.075, -0.115, 0.125), (sx * 0.045, -0.19, 0.115)],
                          0.036, 0.014)
            hair_lock(p, [(0.0, -0.065, 0.145), (0.0, -0.15, 0.14), (0.0, -0.235, 0.105)], 0.045, 0.016)
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.012, -0.058, 0.157), (sx * 0.04, -0.068, 0.15), (sx * 0.066, -0.09, 0.132)], 0.012, 0.006)
                hair_lock(p, [(sx * 0.03, 0.125, 0.155), (sx * 0.065, 0.138, 0.157), (sx * 0.108, 0.126, 0.143)],
                          0.011, 0.007)
        return p.build()
    return build


def _char_torso(cid):
    def build():
        p = Prop(f"char-{cid}-torso")
        st = CHAR_STYLE[cid]
        bw = {"vittoria": 0.95, "ada": 0.98, "rina": 1.09, "elia": 1.01, "nino": 1.07, "lia": 1.01}[cid]
        p.add(cyl(0.24 * bw, 0.32 * bw, 0.62, 16), "cloth", x=0, y=1.05, z=0)
        p.add(box(0.48 * bw, 0.52, 0.29), "cloth2", x=0, y=1.09, z=0, bevel=0.05)
        p.add(sphere(0.27, 14, 9), "cloth2", x=0, y=1.27, z=0, sx=1.15 * bw, sy=0.55, sz=0.85)
        p.add(torus(0.13, 0.035, 16, 6), "cloth2", x=0, y=1.38, z=0)
        p.add(cyl(0.30 * bw, 0.33 * bw, 0.09, 16), "pants", x=0, y=0.78, z=0)
        # colletto e cintura
        for sx, rz in ((-1, 0.55), (1, -0.55)):
            p.add(box(0.22, 0.028, 0.05), "cloth2", x=sx * 0.08, y=1.33, z=0.135, rz=rz, bevel=0.005)
        p.add(cyl(0.315, 0.335, 0.05, 12), "accent" if cid != "lia" else "gold_glow", x=0, y=0.74, z=0)
        if st["coat"] == "long":
            p.add(lathe([(0.36, 0.58), (0.42, 0.78), (0.35, 0.96)], 14), "cloth", x=0, y=0, z=0)
            for k in range(3):
                p.add(sphere(0.03, 8, 6), "gold", x=0.02, y=1.2 - k * 0.14, z=0.19)
            p.add(torus(0.145, 0.045, 14, 6), "cloth2", x=0, y=1.4, z=0.01)
            p.add(box(0.16, 0.42, 0.04), "cloth2", x=-0.12, y=1.14, z=0.16, rz=0.45, bevel=0.01)
            p.add(box(0.14, 0.4, 0.035), "cloth2", x=0.17, y=1.0, z=0.16, rz=-0.08)
            p.add(sphere(0.045, 9, 6), "gold_glow", x=-0.02, y=1.38, z=0.18)
        elif st["coat"] == "apron":
            p.add(lathe([(0.35, 0.6), (0.4, 0.78), (0.34, 0.95)], 14), "cloth", x=0, y=0, z=0)
            p.add(box(0.44, 0.72, 0.04), "cloth2", x=0, y=0.98, z=0.17, bevel=0.015)
            p.add(box(0.4, 0.28, 0.035), "cloth2", x=0, y=1.12, z=0.18)
            for sx in (-1, 1):
                p.add(tube([(sx * 0.16, 1.26, 0.13), (sx * 0.19, 1.36, 0.02), (sx * 0.14, 1.3, -0.12)], 0.02, 5), "cloth2")
            p.add(box(0.2, 0.16, 0.03), "paper_white", x=0, y=1.02, z=0.195)
        elif st["coat"] == "jacket":
            for sx, rz in ((-1, 0.55), (1, -0.55)):
                p.add(box(0.2, 0.42, 0.045), "cloth", x=sx * 0.14, y=1.12, z=0.145, rz=rz, bevel=0.01)
            p.add(box(0.03, 0.5, 0.025), "gold", x=0, y=1.1, z=0.172)
            for k in range(3):
                p.add(sphere(0.02, 7, 5), "gold", x=0, y=1.26 - k * 0.14, z=0.185)
            p.add(torus(0.14, 0.04, 14, 6), "cloth2", x=0, y=1.4, z=0)
            p.add(box(0.16, 0.23, 0.035), "cloth2", x=0.12, y=1.08, z=0.17, rz=-0.2, ry=-0.4)
            p.add(tube([(-0.18, 1.32, 0.12), (0.1, 0.9, 0.17)], 0.026, 6), "cloth2")
        elif st["coat"] == "knit":
            p.add(torus(0.15, 0.05, 14, 6), "cloth2", x=0, y=1.4, z=0)
            for k in range(4):
                p.add(box(0.025, 0.03, 0.02), "gold", x=0, y=1.3 - k * 0.12, z=0.17)
            p.add(box(0.34, 0.14, 0.26), "cloth2", x=0, y=1.3, z=-0.12, bevel=0.04)
            p.add(box(0.42, 0.08, 0.04), "cloth2", x=0, y=0.86, z=0.16)
            for sx in (-1, 1):
                p.add(box(0.1, 0.5, 0.02), "cloth2", x=sx * 0.13, y=1.08, z=0.165, rz=sx * 0.25)
        elif st["coat"] == "fisher":
            p.add(lathe([(0.36, 0.6), (0.41, 0.82), (0.34, 0.97)], 14), "cloth", x=0, y=0, z=0)
            for k in range(3):
                p.add(torus(0.035, 0.014, 10, 5), "gold", x=0.02, y=1.25 - k * 0.17, z=0.175, rx=math.pi / 2)
                p.add(cyl(0.03, 0.03, 0.05, 6), "gold", x=0.02, y=1.25 - k * 0.17, z=0.19)
            p.add(torus(0.15, 0.05, 14, 6), "cloth2", x=0, y=1.4, z=0)
            p.add(box(0.16, 0.34, 0.04), "cloth2", x=-0.14, y=1.1, z=0.165, rz=0.28)
            p.add(box(0.14, 0.3, 0.035), "cloth2", x=0.16, y=1.08, z=0.165, rz=-0.28)
        elif st["coat"] == "raincoat":
            p.add(lathe([(0.35, 0.62), (0.39, 0.8), (0.34, 0.95)], 14), "cloth", x=0, y=0, z=0)
            for k in range(4):
                p.add(sphere(0.024, 7, 5), "gold_glow", x=0, y=1.27 - k * 0.13, z=0.17)
                p.add(box(0.03, 0.06, 0.02), "gold_glow", x=0, y=1.27 - k * 0.13, z=0.165)
            p.add(box(0.36, 0.06, 0.04), "gold_glow", x=0, y=0.88, z=0.16)
            p.add(box(0.18, 0.2, 0.03), "cloth2", x=0, y=1.0, z=0.165)
            for sx in (-1, 1):
                p.add(box(0.1, 0.06, 0.03), "gold_glow", x=sx * 0.16, y=1.16, z=0.153, rz=-sx * 0.3)
            p.add(torus(0.15, 0.055, 14, 6), "cloth2", x=0, y=1.4, z=0)
        if cid == "nino":
            p.add(tube([(-0.2, 1.3, 0.14), (0.14, 0.86, 0.16)], 0.028, 6), "rope")
        # cuciture, pieghe e dettagli di sartoria v2
        if st["coat"] == "jacket":
            for sx in (-1, 1):
                p.add(box(0.13, 0.05, 0.03), "cloth2", x=sx * 0.15, y=0.92, z=0.16, rz=sx * 0.08, bevel=0.008)
            p.add(box(0.035, 0.09, 0.02), "brass", x=0, y=1.32, z=0.19)
        elif st["coat"] in ("long", "fisher"):
            for k in range(5):
                p.add(box(0.02, 0.26, 0.02), "cloth", x=-0.14 + k * 0.07, y=0.84, z=0.175 if k % 2 else 0.18)
            for sx in (-1, 1):
                p.add(box(0.12, 0.035, 0.03), "cloth2", x=sx * 0.16, y=1.02, z=0.165, rz=sx * 0.35)
        elif st["coat"] == "knit":
            for k in range(5):
                p.add(tube([(-0.16 + k * 0.08, 0.88 + abs(k - 2) * 0.02, 0.16),
                            (-0.16 + k * 0.08, 1.28, 0.17)], 0.008, 4), "cloth2")
        elif st["coat"] == "apron":
            p.add(box(0.28, 0.16, 0.03), "cloth2", x=0.02, y=0.86, z=0.195, bevel=0.01)
            p.add(box(0.14, 0.05, 0.04), "paper_white", x=0.02, y=0.9, z=0.205)
            p.add(tube([(0.14, 0.96, 0.21), (0.26, 0.9, 0.22)], 0.012, 4), "wood_light")
        elif st["coat"] == "raincoat":
            for sx in (-1, 1):
                p.add(sphere(0.13, 10, 7), "cloth", x=sx * 0.15, y=1.33, z=-0.12, sx=1.0, sy=0.7, sz=0.6)
            p.add(torus(0.075, 0.035, 12, 5), "cloth2", x=0.02, y=1.41, z=0.02, rx=0.35)
        return p.build()
    return build


def _char_arm(cid):
    def build():
        p = Prop(f"char-{cid}-arm")
        st = CHAR_STYLE[cid]
        p.add(sphere(0.096, 14, 10), "cloth", x=0, y=-0.02, z=0, sy=0.9)
        p.add(cyl(0.09, 0.07, 0.36, 14), "cloth", x=0, y=-0.2, z=0)
        p.add(torus(0.082, 0.015, 14, 5), "cloth", x=0.006, y=-0.17, z=0, rz=0.12)
        p.add(sphere(0.072, 12, 9), "cloth", x=0, y=-0.39, z=0)
        p.add(cyl(0.066, 0.054, 0.2, 12), "cloth", x=0, y=-0.48, z=0)
        p.add(torus(0.06, 0.017, 14, 6), "cloth2", x=0, y=-0.575, z=0)
        p.add(torus(0.066, 0.016, 14, 6), "cloth2", x=0, y=-0.4, z=0)
        if st["shoes"] == "clogs":
            p.add(torus(0.062, 0.02, 14, 6), "cloth2", x=0, y=-0.45, z=0)
        p.add(cyl(0.046, 0.052, 0.11, 12), "skin", x=0, y=-0.62, z=0)
        add_hand(p, 0, -0.675, 0.004, s=0.92, mat_name="skin")
        if cid == "vittoria":
            p.add(box(0.085, 0.025, 0.03), "cloth2", x=0, y=-0.56, z=0.065, rz=0.1)
            p.add(torus(0.058, 0.012, 12, 5), "gold", x=0, y=-0.55, z=0)
        elif cid == "elia":
            p.add(cyl(0.065, 0.06, 0.03, 12), "cloth2", x=0, y=-0.59, z=0)
            p.add(torus(0.064, 0.014, 14, 6), "cloth2", x=0, y=-0.46, z=0)
        elif cid == "ada":
            p.add(torus(0.062, 0.012, 12, 5), "gold", x=0, y=-0.565, z=0)
        elif cid == "lia":
            p.add(cyl(0.062, 0.06, 0.03, 12), "gold_glow", x=0, y=-0.59, z=0)
        elif cid == "nino":
            p.add(torus(0.06, 0.016, 14, 6), "rope", x=0, y=-0.58, z=0)
        elif cid == "rina":
            p.add(cyl(0.068, 0.06, 0.03, 12), "cloth2", x=0, y=-0.5, z=0)
        return p.build()
    return build


def _char_leg(cid):
    def build():
        p = Prop(f"char-{cid}-leg")
        st = CHAR_STYLE[cid]
        p.add(cyl(0.10, 0.075, 0.66, 14), "pants", x=0, y=-0.33, z=0)
        p.add(torus(0.09, 0.014, 14, 5), "pants", x=0.004, y=-0.2, z=0.01, rx=0.1)
        p.add(sphere(0.076, 12, 9), "pants", x=0, y=-0.36, z=0.015, sy=0.9)
        p.add(torus(0.074, 0.014, 14, 5), "pants", x=-0.003, y=-0.52, z=0.01, rx=-0.08)
        if st["skirt"]:
            p.add(lathe([(0.085, -0.5), (0.11, -0.3), (0.13, -0.18)], 12), "cloth", x=0, y=0, z=0)
        if st["shoes"] == "boots":
            p.add(cyl(0.075, 0.085, 0.22, 12), "shoe_dark", x=0, y=-0.6, z=0, bevel=0)
            p.add(torus(0.082, 0.016, 12, 5), "cloth2" if cid != "lia" else "gold_glow", x=0, y=-0.5, z=0)
        else:
            p.add(cyl(0.045, 0.05, 0.09, 12), "skin", x=0, y=-0.68, z=0)
        if st["shoes"] == "clogs":
            p.add(box(0.13, 0.07, 0.24), "wood_light", x=0, y=-0.73, z=0.04, bevel=0.03)
            p.add(box(0.12, 0.07, 0.18), "cloth2", x=0, y=-0.67, z=0.02, bevel=0.03)
        else:
            p.add(box(0.125, 0.08, 0.21), "shoe_dark", x=0, y=-0.725, z=0.03, bevel=0.03)
            p.add(sphere(0.062, 12, 8), "shoe_dark", x=0, y=-0.735, z=0.145, sx=0.98, sy=0.68, sz=1.0)
            p.add(box(0.115, 0.075, 0.08), "shoe_dark", x=0, y=-0.725, z=-0.075, bevel=0.025)
            p.add(box(0.14, 0.032, 0.31), "eye_dark", x=0, y=-0.778, z=0.035, bevel=0.01)
            for k in range(3):
                p.add(box(0.075, 0.012, 0.016), "gold_glow" if cid == "lia" else "cloth2",
                      x=0, y=-0.685 - k * 0.018, z=0.06 + k * 0.05)
        return p.build()
    return build


def build_vittoria_satchel():
    p = Prop("char-vittoria-satchel")
    p.add(box(0.26, 0.22, 0.12), "wood_light", x=0.29, y=1.0, z=0.04, ry=0.25, bevel=0.04)
    p.add(box(0.27, 0.07, 0.13), "wood", x=0.29, y=1.09, z=0.04, ry=0.25, bevel=0.03)
    p.add(sphere(0.03, 8, 6), "gold", x=0.3, y=1.02, z=0.11)
    p.add(tube([(-0.19, 1.33, 0.13), (-0.02, 1.34, 0.18), (0.16, 1.24, 0.13), (0.26, 1.08, 0.08)], 0.026, 5), "wood")
    p.add(cyl(0.07, 0.07, 0.24, 10), "dark_metal", x=0.42, y=0.98, z=0.0, rz=0.3)
    p.add(cyl(0.055, 0.055, 0.26, 10), "glass_dark", x=0.42, y=0.98, z=0.0, rz=0.3)
    return p.build()


def build_lia_torch():
    p = Prop("char-lia-torch")
    p.add(cyl(0.028, 0.032, 0.28, 8), "dark_metal", x=0, y=-0.72, z=0.08, rx=0.25)
    p.add(cyl(0.06, 0.035, 0.11, 10), "gold_glow", x=0, y=-0.585, z=0.115, rx=0.25)
    p.add(cyl(0.07, 0.07, 0.025, 10), "dark_metal", x=0, y=-0.535, z=0.13)
    p.add(torus(0.032, 0.01, 10, 5), "rope", x=0, y=-0.8, z=0.06)
    return p.build()


def _char_builders():
    out = []
    for cid in CHAR_IDS:
        out += [_char_torso(cid), _char_head(cid), _char_arm(cid), _char_leg(cid)]
    out += [build_vittoria_satchel, build_lia_torch]
    return out


BUILDERS = [
    build_lighthouse, build_keeper_house, build_lens_workshop, build_shop,
    build_pier, build_gozzo, build_fortune, build_salt_pan, build_bench,
    build_net_rack, build_crates, build_jar_shelf, build_lantern,
    build_lamp_post, build_rocks, build_sea_grass, build_gulls,
    build_driftwood, build_clothesline, build_buoys, build_signpost,
    build_tide_pools,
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
        print(f"[carta-kit] AO bake fallita per {ob.name}: {e}")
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
    print(f"[carta-kit] baked AO for {len(obs)} objects", flush=True)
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
    print(f"[carta-kit] wrote {OUT} ({len(obs)} objects, {total} polygons, {os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()


