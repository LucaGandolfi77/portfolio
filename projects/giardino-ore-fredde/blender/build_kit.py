"""
Giardino delle Ore Fredde — Blender prop kit (headless).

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
        print(f"[giardino-kit] testo '{text}' saltato: {exc}")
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

def build_greenhouse():
    p = Prop("greenhouse")
    w, d, base = 3.9, 2.6, 0.72
    H = 2.05
    p.add(box(w, base, d), "stone", y=base / 2, bevel=0.04)
    p.add(box(w + 0.14, 0.14, d + 0.14), "stone_dark", y=0.07, bevel=0.02)
    for k in range(9):
        xx = -w / 2 + 0.22 + k * (w - 0.44) / 8
        p.add(box(0.05, base * 0.55, 0.03), "stone_dark", x=xx, y=base * 0.5, z=d / 2 + 0.015)
        p.add(box(0.05, base * 0.45, 0.03), "stone_dark", x=xx + 0.12, y=base * 0.72, z=d / 2 + 0.015)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.11, H, 0.11), "paint_blue", x=sx * (w / 2 - 0.06), y=base + H / 2, z=sz * (d / 2 - 0.06), bevel=0.015)
    for xx in (-w / 6, w / 6):
        for sz in (-1, 1):
            p.add(box(0.07, H, 0.07), "paint_blue", x=xx, y=base + H / 2, z=sz * (d / 2 - 0.06), bevel=0.01)
    for zz in (-d / 6, d / 6):
        for sx in (-1, 1):
            p.add(box(0.07, H, 0.07), "paint_blue", x=sx * (w / 2 - 0.06), y=base + H / 2, z=zz, bevel=0.01)
    for yy in (base + 0.06, base + H / 2, base + H - 0.05):
        for sz in (-1, 1):
            p.add(box(w, 0.09, 0.1), "paint_blue", y=yy, z=sz * (d / 2 - 0.06), bevel=0.015)
        for sx in (-1, 1):
            p.add(box(0.1, 0.09, d), "paint_blue", x=sx * (w / 2 - 0.06), y=yy, bevel=0.015)
    gh = H - 0.2
    gy = base + H / 2
    for sz in (-1, 1):
        p.add(box(w - 0.2, gh, 0.025), "glass", y=gy, z=sz * (d / 2 - 0.07))
    for sx in (-1, 1):
        p.add(box(0.025, gh, d - 0.2), "glass", x=sx * (w / 2 - 0.07), y=gy)
    ridge = base + H + 1.05
    ang = math.atan2(1.05, d / 2 + 0.2)
    slope = math.hypot(d / 2 + 0.3, 1.05)
    for sz in (-1, 1):
        p.add(box(w + 0.06, 0.055, slope), "glass_lab", y=base + H + 0.5, z=sz * (d / 4 + 0.08), rx=sz * ang)
        for xx in (-w / 3, -w / 6, 0, w / 6, w / 3):
            p.add(box(0.065, 0.075, slope), "paint_blue", x=xx, y=base + H + 0.53, z=sz * (d / 4 + 0.08), rx=sz * ang)
    p.add(box(w + 0.16, 0.1, 0.16), "copper", y=ridge + 0.04, bevel=0.02)
    p.add(cyl(0.14, 0.17, 0.34, 8), "paint_blue", x=w / 4, y=ridge + 0.26)
    p.add(cone(0.27, 0.24, 8), "copper", x=w / 4, y=ridge + 0.56)
    p.add(cyl(0.05, 0.05, w + 0.2, 8), "copper", y=base + 0.03, z=d / 2 + 0.09, rz=math.pi / 2)
    p.add(tube([(-w / 2 - 0.02, base, d / 2 + 0.09), (-w / 2 - 0.1, base * 0.6, d / 2 + 0.02),
                (-w / 2 - 0.1, 0.14, d / 2 + 0.02)], 0.045, 6), "copper")
    p.add(box(0.92, H - 0.2, 0.08), "paint_blue", x=-0.55, y=base + (H - 0.2) / 2, z=d / 2 + 0.02, bevel=0.02)
    p.add(box(0.72, H - 0.58, 0.04), "glass_lab", x=-0.55, y=base + (H - 0.2) / 2 + 0.04, z=d / 2 + 0.065)
    p.add(box(0.045, H - 0.5, 0.09), "wood_dark", x=-0.55, y=base + (H - 0.2) / 2, z=d / 2 + 0.05)
    p.add(sphere(0.04, 8, 6), "brass", x=-0.24, y=base + 1.0, z=d / 2 + 0.1)
    add_text(p, "SERRA 1924", size=0.115, depth=0.03, mat="white_enamel", x=-0.55, y=base + H - 0.32, z=d / 2 + 0.04)
    # bancone e vasi interni
    p.add(box(2.0, 0.08, 0.62), "wood_light", x=0.55, y=0.95, z=0.1)
    for sx in (-0.3, 1.4):
        for sz in (-0.15, 0.35):
            p.add(box(0.08, 0.9, 0.08), "wood_dark", x=sx, y=0.45, z=sz)
    for i, xx in enumerate((-0.05, 0.38, 0.8, 1.18)):
        p.add(cyl(0.12, 0.09, 0.2, 10), "terracotta", x=xx, y=1.08, z=0.1)
        p.add(ico(0.12, 1, 0.22, seed=10 + i), "accent_glow" if i % 2 else "foliage", x=xx, y=1.27, z=0.1, sy=0.8)
    for yy in (1.38, 1.86):
        p.add(box(1.75, 0.05, 0.22), "wood_light", x=0.55, y=yy, z=-d / 2 + 0.2)
        for k in range(5):
            p.add(cyl(0.055, 0.045, 0.12, 8), "white_enamel" if k % 2 else "terracotta",
                  x=-0.12 + k * 0.34, y=yy + 0.1, z=-d / 2 + 0.2)
    add_lamp(p, 0.35, base + H - 0.34, 0.0, 0.78)
    for k in range(8):
        p.add(ico(0.15, 1, 0.28, seed=30 + k), "foliage_dark" if k % 2 else "foliage",
              x=-w / 2 + 0.02, y=0.45 + k * 0.3, z=d / 4 + 0.06 * math.sin(k * 1.7))
    return p.build()


def build_pear_tree():
    p = Prop("pearTree")
    p.add(lathe([(0.5, 0.0), (0.42, 0.12), (0.3, 0.28), (0.25, 1.0), (0.22, 2.1), (0.17, 2.55), (0.05, 2.7)], 12),
          "trunk", x=0, y=0)
    p.add(tube([(0, 2.2, 0), (0.35, 2.7, 0.15), (0.95, 3.2, 0.2), (1.35, 3.7, 0.15)], lambda t: 0.16 * (1 - t * 0.55), 8), "trunk")
    p.add(tube([(0, 2.35, 0), (-0.3, 2.9, -0.2), (-0.95, 3.3, -0.3), (-1.4, 3.8, -0.25)], lambda t: 0.15 * (1 - t * 0.55), 8), "trunk")
    p.add(tube([(0.02, 2.5, 0), (0.15, 3.0, -0.4), (0.35, 3.6, -0.85), (0.4, 4.0, -1.0)], lambda t: 0.12 * (1 - t * 0.5), 8), "trunk")
    p.add(tube([(0, 2.4, 0), (-0.2, 2.9, 0.4), (-0.35, 3.4, 0.85), (-0.5, 3.85, 1.05)], lambda t: 0.11 * (1 - t * 0.5), 8), "trunk")
    for k in range(10):
        a = k * 2.2
        p.add(tube([(0.1, 0.14, 0), (math.cos(a) * 0.45, 0.04, math.sin(a) * 0.45),
                    (math.cos(a) * 0.78, -0.02, math.sin(a) * 0.78)], lambda t: 0.12 * (1 - t * 0.8), 6), "trunk")
    clusters = [(0.95, 4.25, 0.2, 1.25), (-1.0, 4.3, -0.3, 1.15), (0.35, 4.75, -0.85, 1.1),
                (-0.5, 4.65, 0.95, 1.05), (0.55, 4.95, 0.25, 1.0), (-0.25, 5.15, -0.1, 0.92)]
    for i, (x, y, z, r) in enumerate(clusters):
        p.add(ico(r, 2, 0.2, seed=50 + i), "foliage" if i % 2 else "foliage_dark", x=x, y=y, z=z, sy=0.82)
    for k in range(9):
        a = k * 1.4
        p.add(sphere(0.13, 8, 6), "gold_glow", x=math.cos(a) * 0.95, y=3.75 + (k % 3) * 0.28, z=math.sin(a) * 0.85, sy=1.15)
    # birdhouse sul tronco
    p.add(box(0.36, 0.34, 0.36), "wood_light", x=-0.42, y=2.35, z=0.12, bevel=0.02)
    p.add(box(0.46, 0.06, 0.46), "wood_dark", x=-0.42, y=2.56, z=0.12, rz=0.0)
    p.add(cyl(0.01, 0.22, 0.16, 4), "terracotta", x=-0.42, y=2.68, z=0.12, ry=math.pi / 4)
    p.add(cyl(0.06, 0.06, 0.05, 8), "eye_dark", x=-0.42, y=2.36, z=0.31, rx=math.pi / 2)
    p.add(cyl(0.014, 0.014, 0.2, 5), "wood_dark", x=-0.42, y=2.2, z=0.34, rx=math.pi / 2)
    # tutore di legno e corda
    p.add(cyl(0.05, 0.06, 2.2, 7), "wood_light", x=0.42, y=1.1, z=0.25, rz=-0.12)
    p.add(torus(0.3, 0.03, 12, 5), "rope", y=1.6, z=0.02, rx=0.1)
    return p.build()


def build_flower_beds():
    p = Prop("flowerBeds")
    beds = [(-1.1, 0.0, 2.2, 1.25), (1.15, 0.55, 1.75, 1.2), (-0.15, -1.45, 1.8, 1.0)]
    petals = ["accent_glow", "gold_glow", "white_enamel", "accent", "cloth2"]
    for bi, (cx, cz, w, d) in enumerate(beds):
        p.add(box(w, 0.2, 0.08), "wood", x=cx, y=0.26, z=cz + d / 2, bevel=0.015)
        p.add(box(w, 0.2, 0.08), "wood", x=cx, y=0.26, z=cz - d / 2, bevel=0.015)
        p.add(box(0.08, 0.2, d), "wood", x=cx - w / 2, y=0.26, z=cz, bevel=0.015)
        p.add(box(0.08, 0.2, d), "wood", x=cx + w / 2, y=0.26, z=cz, bevel=0.015)
        p.add(box(w - 0.12, 0.07, d - 0.12), "soil", x=cx, y=0.31, z=cz)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.add(box(0.1, 0.36, 0.1), "wood_dark", x=cx + sx * (w / 2 - 0.05), y=0.18, z=cz + sz * (d / 2 - 0.05))
        for k in range(9):
            px = cx + ((k % 5) - 2) * (w / 5.6)
            pz = cz + ((k // 5) - 0.3) * (d / 2.6)
            h = 0.22 + (k % 3) * 0.07
            p.add(cyl(0.012, 0.018, h, 4), "foliage_dark", x=px, y=0.34 + h / 2, z=pz)
            p.add(ico(0.085, 1, 0.12, seed=60 + k + bi * 9), petals[(k + bi) % len(petals)], x=px, y=0.38 + h, z=pz, sy=0.75)
    # etichette di legno
    for bi, (cx, cz, w, d) in enumerate(beds):
        p.add(cyl(0.022, 0.028, 0.36, 5), "wood_light", x=cx + w / 2 - 0.02, y=0.36, z=cz + d / 2 - 0.02)
        p.add(box(0.3, 0.16, 0.035), "white_enamel", x=cx + w / 2 - 0.02, y=0.52, z=cz + d / 2 - 0.01, ry=0.18, bevel=0.01)
    return p.build()


def build_beehives():
    p = Prop("beehives")
    for i, (x, z) in enumerate(((-1.0, 0.15), (0.0, -0.22), (1.0, 0.18))):
        p.add(box(0.44, 0.24, 0.44), "wood_dark", x=x, y=0.12, z=z)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.add(box(0.07, 0.26, 0.07), "wood", x=x + sx * 0.2, y=0.13, z=z + sz * 0.2, bevel=0.01)
        col = ["canvas_blue", "white_enamel", "paint_blue"][i]
        for k in range(3):
            p.add(box(0.62, 0.28, 0.56), col, x=x, y=0.43 + k * 0.28, z=z, bevel=0.025)
            p.add(box(0.64, 0.035, 0.58), "wood_light", x=x, y=0.58 + k * 0.28, z=z)
        p.add(box(0.72, 0.08, 0.66), "wood_dark", x=x, y=1.28, z=z, bevel=0.02)
        p.add(box(0.68, 0.1, 0.6), "copper", x=x, y=1.36, z=z, bevel=0.04)
        p.add(box(0.24, 0.035, 0.1), "wood_light", x=x, y=0.3, z=z + 0.32, bevel=0.01)
        p.add(box(0.18, 0.05, 0.03), "eye_dark", x=x, y=0.36, z=z + 0.29)
        p.add(box(0.6, 0.045, 0.05), "accent", x=x, y=0.5, z=z + 0.29)
    # fiorellini davanti alle arnie
    for k in range(8):
        p.add(cyl(0.012, 0.016, 0.2, 4), "foliage_dark", x=-1.25 + k * 0.36, y=0.1, z=0.65 + 0.12 * math.sin(k))
        p.add(ico(0.06, 1, 0.15, seed=80 + k), "gold_glow" if k % 2 else "accent_glow", x=-1.25 + k * 0.36, y=0.24, z=0.65 + 0.12 * math.sin(k), sy=0.7)
    return p.build()


def build_bee_hotel():
    p = Prop("beeHotel")
    p.add(box(0.14, 1.35, 0.14), "wood_dark", y=0.68, bevel=0.02)
    p.add(box(0.5, 0.08, 0.5), "stone_dark", y=0.04)
    p.add(box(1.05, 0.98, 0.24), "wood_light", y=1.72, bevel=0.03)
    p.add(box(0.94, 0.88, 0.06), "wood_dark", y=1.72, z=0.1)
    p.add(box(1.2, 0.1, 0.38), "terracotta", y=2.27, bevel=0.03)
    p.add(cyl(0.0, 0.66, 0.22, 4), "terracotta", y=2.42, ry=math.pi / 4)
    for row in range(4):
        for col in range(6):
            xx = -0.36 + col * 0.144
            yy = 1.36 + row * 0.19
            p.add(cyl(0.055, 0.055, 0.2, 8), "wood_light", x=xx, y=yy, z=0.15, rx=math.pi / 2)
            p.add(cyl(0.036, 0.036, 0.205, 8), "ink", x=xx, y=yy, z=0.152, rx=math.pi / 2)
    p.add(box(0.34, 0.34, 0.3), "wood", x=0.42, y=2.45, z=0.12, bevel=0.03)
    p.add(box(0.42, 0.06, 0.4), "roof", x=0.42, y=2.65, z=0.12)
    return p.build()


def build_compost():
    p = Prop("compost")
    w, d, h = 1.25, 0.95, 0.98
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.1, h, 0.1), "wood_dark", x=sx * (w / 2 - 0.05), y=h / 2, z=sz * (d / 2 - 0.05), bevel=0.015)
    for i in range(5):
        yy = 0.16 + i * 0.18
        p.add(box(w, 0.13, 0.045), "wood_light" if i % 2 else "wood", y=yy, z=d / 2 - 0.04, bevel=0.012)
        p.add(box(w, 0.13, 0.045), "wood_light" if i % 2 else "wood", y=yy, z=-d / 2 + 0.04, bevel=0.012)
        p.add(box(0.045, 0.13, d - 0.12), "wood", x=w / 2 - 0.04, y=yy, bevel=0.012)
        p.add(box(0.045, 0.13, d - 0.12), "wood", x=-w / 2 + 0.04, y=yy, bevel=0.012)
    p.add(ico(0.5, 2, 0.25, seed=12), "soil", y=0.6, sy=0.55, sz=0.78)
    p.add(ico(0.3, 1, 0.3, seed=13), "trunk", x=0.25, y=0.82, z=0.1, sy=0.6)
    p.add(box(1.36, 0.09, 1.06), "wood_dark", y=h + 0.02, bevel=0.02)
    p.add(box(1.3, 0.04, 0.12), "copper", y=h + 0.08, z=0.2)
    p.add(box(1.3, 0.04, 0.12), "copper", y=h + 0.08, z=-0.2)
    return p.build()


def build_wheelbarrow():
    p = Prop("wheelbarrow")
    p.add(box(0.95, 0.07, 0.62), "wood_light", x=0.02, y=0.5, bevel=0.02)
    for sz in (-1, 1):
        p.add(box(1.05, 0.3, 0.06), "wood", x=0, y=0.68, z=sz * 0.3, rx=sz * 0.18, bevel=0.015)
    p.add(box(0.86, 0.3, 0.06), "wood", x=0.47, y=0.68, z=0, rx=0.0, rz=0.14, bevel=0.015)
    p.add(box(0.08, 0.3, 0.62), "wood", x=0.42, y=0.66, bevel=0.015)
    p.add(ico(0.34, 2, 0.22, seed=16), "soil", x=0.02, y=0.76, sy=0.45, sz=0.82)
    for i, (xx, zz) in enumerate(((-0.16, 0.1), (0.12, -0.08), (0.24, 0.14))):
        p.add(ico(0.12, 1, 0.25, seed=17 + i), "foliage" if i % 2 else "accent_glow", x=xx, y=0.9, z=zz, sy=0.8)
        p.add(cyl(0.11, 0.085, 0.16, 9), "terracotta", x=xx, y=0.82, z=zz)
    for sz in (-1, 1):
        p.add(tube([(-0.48, 0.62, sz * 0.24), (-0.02, 0.56, sz * 0.3), (0.5, 0.52, sz * 0.29),
                    (0.92, 0.58, sz * 0.32)], 0.03, 6), "wood_dark")
        p.add(tube([(0.58, 0.42, sz * 0.3), (0.42, 0.14, sz * 0.26)], 0.025, 6), "dark_metal")
    p.add(torus(0.22, 0.07, 18, 7), "dark_metal", x=0.62, y=0.25, z=0, ry=math.pi / 2)
    for k in range(6):
        a = k / 6 * TAU
        p.add(tube([(0.62, 0.25, 0), (0.62, 0.25 + math.cos(a) * 0.2, math.sin(a) * 0.2)], 0.015, 4), "metal_mid")
    return p.build()


def build_seed_table():
    p = Prop("seedTable")
    p.add(box(2.0, 0.08, 0.9), "wood_light", y=0.92, bevel=0.03)
    for sx in (-0.86, 0.86):
        for sz in (-0.34, 0.34):
            p.add(box(0.1, 0.9, 0.1), "wood", x=sx, y=0.45, z=sz, bevel=0.015)
        p.add(box(0.08, 0.08, 0.72), "wood", x=sx, y=0.2, z=0)
    p.add(box(1.7, 0.05, 0.56), "wood", y=0.5, z=0)
    for i in range(4):
        xx = -0.62 + i * 0.41
        p.add(box(0.36, 0.24, 0.5), "wood", x=xx, y=0.67, bevel=0.02)
        p.add(box(0.26, 0.13, 0.03), "wood_light", x=xx, y=0.68, z=0.26, bevel=0.01)
        p.add(sphere(0.035, 8, 6), "brass", x=xx, y=0.68, z=0.29)
        p.add(box(0.14, 0.06, 0.015), "white_enamel", x=xx, y=0.72, z=0.28)
    for i in range(5):
        pack = p.add(box(0.26, 0.04, 0.34), "paper" if i % 2 else "white_enamel", x=-0.68 + i * 0.33, y=0.985, z=-0.14, ry=(i - 2) * 0.14)
    for i, xx in enumerate((-0.5, -0.1, 0.32)):
        p.add(cyl(0.11, 0.085, 0.18, 10), "terracotta", x=xx, y=1.05, z=0.24)
        p.add(ico(0.1, 1, 0.25, seed=20 + i), "accent_glow" if i == 1 else "foliage", x=xx, y=1.2, z=0.24, sy=0.8)
    # vasetto con matita e etichette
    p.add(cyl(0.08, 0.07, 0.2, 10), "paint_blue", x=0.82, y=1.06, z=0.2)
    p.add(cyl(0.02, 0.02, 0.3, 6), "gold", x=0.8, y=1.25, z=0.2, rz=0.28)
    p.add(cyl(0.02, 0.02, 0.28, 6), "wood_dark", x=0.86, y=1.24, z=0.16, rz=-0.2)
    return p.build()


def build_seed_box():
    p = Prop("seedBox")
    p.add(box(0.78, 0.42, 0.56), "wood_light", y=0.21, bevel=0.03)
    p.add(box(0.82, 0.07, 0.6), "wood_dark", y=0.44, bevel=0.02)
    for yy in (0.16, 0.3):
        p.add(box(0.7, 0.11, 0.04), "wood", y=yy, z=0.29, bevel=0.01)
        p.add(box(0.2, 0.05, 0.02), "white_enamel", y=yy, z=0.315)
        p.add(sphere(0.03, 8, 6), "brass", y=yy, z=0.33)
    for i in range(4):
        p.add(box(0.16, 0.035, 0.24), "paper" if i % 2 else "white_enamel", x=-0.26 + i * 0.18, y=0.5, z=0.02, ry=(i - 1.5) * 0.22)
    p.add(box(0.2, 0.06, 0.26), "accent", x=0.0, y=0.48, z=-0.12, ry=0.2)
    return p.build()


def build_bench():
    p = Prop("bench")
    for i in range(4):
        p.add(box(1.85, 0.07, 0.13), "wood_light", y=0.52, z=-0.2 + i * 0.15, bevel=0.02)
    for i in range(3):
        p.add(box(1.85, 0.11, 0.055), "wood_light", y=0.76 + i * 0.15, z=0.27, rx=-0.12, bevel=0.02)
    for sx in (-0.78, 0.78):
        p.add(box(0.08, 0.52, 0.08), "dark_metal", x=sx, y=0.26, z=0.2)
        p.add(box(0.08, 0.52, 0.08), "dark_metal", x=sx, y=0.26, z=-0.2)
        p.add(box(0.08, 0.06, 0.52), "dark_metal", x=sx, y=0.5, z=0)
        p.add(box(0.08, 0.56, 0.07), "dark_metal", x=sx, y=0.78, z=0.27, rx=-0.12)
        p.add(tube([(sx, 0.52, 0.24), (sx, 0.64, 0.28), (sx * 0.96, 0.66, 0.12), (sx * 0.96, 0.54, 0.0)], 0.035, 6), "dark_metal")
    for xx, cup, saucer in ((-0.38, "white_enamel", "paint_blue"), (0.34, "accent", "white_enamel")):
        p.add(lathe([(0.075, 0.0), (0.07, 0.03), (0.085, 0.1), (0.078, 0.12), (0.062, 0.11), (0.05, 0.03)], 12), cup, x=xx, y=0.58, z=0.03)
        p.add(torus(0.04, 0.012, 10, 5), cup, x=xx + 0.085, y=0.63, z=0.03, rx=0.2)
        p.add(cyl(0.115, 0.11, 0.018, 12), saucer, x=xx, y=0.575, z=0.03)
        p.add(cyl(0.062, 0.062, 0.008, 12), "trunk", x=xx, y=0.68, z=0.03)
    return p.build()


def build_lantern():
    p = Prop("lantern")
    p.add(cyl(0.17, 0.2, 0.09, 4), "dark_metal", y=0.055, ry=math.pi / 4)
    p.add(lathe([(0.001, 0.11), (0.09, 0.12), (0.125, 0.22), (0.115, 0.38), (0.07, 0.46), (0.001, 0.47)], 12), "lamp_glow", y=0.08)
    for k in range(4):
        a = k / 4 * TAU + math.pi / 4
        p.add(tube([(math.cos(a) * 0.13, 0.12, math.sin(a) * 0.13), (math.cos(a) * 0.14, 0.46, math.sin(a) * 0.14)], 0.014, 5), "dark_metal")
    p.add(torus(0.14, 0.014, 16, 5), "dark_metal", y=0.47, rx=math.pi / 2)
    p.add(cone(0.23, 0.18, 4), "dark_metal", y=0.61, ry=math.pi / 4)
    p.add(sphere(0.035, 8, 6), "brass", y=0.72)
    p.add(torus(0.11, 0.016, 14, 5), "brass", y=0.83, rx=0.2)
    return p.build()


def build_lantern_post():
    p = Prop("lanternPost")
    p.add(lathe([(0.24, 0.0), (0.2, 0.08), (0.12, 0.3), (0.085, 0.45), (0.07, 1.2), (0.06, 2.6)], 10), "dark_metal")
    p.add(torus(0.13, 0.03, 14, 5), "brass", y=0.42, rx=math.pi / 2)
    p.add(tube([(0.02, 2.55, 0), (0.28, 2.8, 0), (0.56, 2.82, 0), (0.62, 2.66, 0)], 0.035, 6), "dark_metal")
    add_lantern(p, 0.62, 2.06, 0.0, 1.0)
    return p.build()


def build_stone_wall():
    p = Prop("stoneWall")
    tones = ["stone", "stone_dark", "rock", "stone"]
    for row in range(3):
        n = 6 - row
        for i in range(n):
            w = 0.58 + ((i + row) % 2) * 0.2
            x = (i - (n - 1) / 2) * 0.63
            p.add(box(w, 0.3, 0.46), tones[(i + row) % len(tones)], x=x, y=0.15 + row * 0.3,
                  z=0.03 * ((i * 3 + row) % 3 - 1), ry=0.04 * ((i * 5 + row) % 3 - 1), bevel=0.045)
    for i in range(5):
        p.add(ico(0.17, 1, 0.3, seed=90 + i), "foliage" if i % 2 else "foliage_dark",
              x=-1.25 + i * 0.62, y=0.98, z=0.06, sx=1.35, sy=0.5, sz=0.9)
    for i in range(3):
        p.add(ico(0.2, 1, 0.15, seed=95 + i), "rock", x=-1.3 + i * 1.25, y=0.12, z=0.36, sy=0.7)
    return p.build()


def build_garden_arch():
    p = Prop("gardenArch")
    for sx in (-1, 1):
        p.add(box(0.17, 2.15, 0.17), "wood_dark", x=sx * 1.2, y=1.08, z=0, bevel=0.025)
        p.add(cyl(0.05, 0.2, 0.5, 8), "wood_dark", x=sx * 1.2, y=2.35, z=0)
        p.add(tube([(sx * 0.24, 2.92, 0), (sx * 0.86, 3.08, 0), (sx * 1.2, 2.8, 0)], 0.07, 7), "wood")
    p.add(tube([(-0.9, 3.08, 0), (-0.4, 3.28, 0), (0.4, 3.28, 0), (0.9, 3.08, 0)], 0.075, 7), "wood")
    p.add(box(0.16, 0.95, 0.09), "wood_dark", y=2.95)
    for k in range(10):
        xx = -1.2 + k * 0.267
        yy = 3.02 + math.sin(k / 9 * math.pi) * 0.26 + (k % 2) * 0.05
        p.add(ico(0.16, 1, 0.3, seed=100 + k), "foliage" if k % 2 else "foliage_dark", x=xx, y=yy, z=0.05 * math.sin(k * 2.1), sy=0.8)
    for k in range(8):
        yy = 0.4 + (k % 4) * 0.45
        sx = -1 if k < 4 else 1
        p.add(ico(0.14, 1, 0.3, seed=110 + k), "foliage_dark" if k % 2 else "foliage",
              x=sx * (1.16 - (k % 4) * 0.015), y=yy, z=0.1 * math.sin(k * 1.9), sx=0.9, sy=1.0, sz=0.9)
    add_lantern(p, -0.72, 2.02, 0.1, 0.72)
    add_lantern(p, 0.72, 2.02, 0.1, 0.72)
    # cancelletto di ferro socchiuso
    for sx in (-1, 1):
        for k in range(4):
            p.add(cyl(0.018, 0.018, 0.95 - (k % 2) * 0.12, 5), "dark_metal",
                  x=sx * (0.52 - k * 0.12), y=0.75 + (k % 2) * 0.06, z=0.05, rz=sx * 0.06)
        p.add(box(0.5, 0.04, 0.04), "dark_metal", x=sx * 0.33, y=0.55, z=0.05)
        p.add(box(0.5, 0.04, 0.04), "dark_metal", x=sx * 0.33, y=1.0, z=0.05)
    return p.build()


def build_funicular_car():
    p = Prop("funicularCar")
    body = "accent"
    cream = "white_enamel"
    p.add(box(1.9, 0.32, 2.36), "dark_metal", y=0.38, bevel=0.04)
    p.add(box(1.82, 1.15, 2.3), body, y=1.1, bevel=0.08)
    p.add(box(1.9, 0.16, 2.38), cream, y=1.74, bevel=0.04)
    p.add(box(1.86, 0.12, 2.34), cream, y=0.62, bevel=0.02)
    p.add(box(1.32, 0.28, 2.36), body, y=2.05, bevel=0.04)
    p.add(box(1.96, 0.1, 2.46), "wood_dark", y=2.22, bevel=0.03)
    for i in range(3):
        zz = -0.72 + i * 0.72
        for sx in (-1, 1):
            p.add(box(0.05, 0.62, 0.52), "glass", x=sx * 0.92, y=1.3, z=zz)
            p.add(box(0.06, 0.68, 0.07), cream, x=sx * 0.935, y=1.3, z=zz + 0.27)
            p.add(box(0.06, 0.68, 0.07), cream, x=sx * 0.935, y=1.3, z=zz - 0.27)
    add_text(p, "COLLE", size=0.13, depth=0.03, mat="dark_metal", x=0, y=1.47, z=1.17)
    p.add(box(0.5, 0.52, 0.06), "glass", x=0, y=1.3, z=1.17)
    p.add(box(0.58, 0.6, 0.07), cream, x=0, y=1.3, z=1.15)
    p.add(box(0.5, 0.46, 0.08), "glass", x=0, y=1.3, z=1.165)
    for sx in (-1, 1):
        p.add(cyl(0.04, 0.04, 0.06, 8), "gold_glow", x=sx * 0.72, y=1.75, z=1.16, rx=math.pi / 2)
        p.add(sphere(0.09, 8, 6), "gold_glow", x=sx * 0.62, y=0.72, z=1.16)
    for zz in (-0.78, 0.78):
        p.add(cyl(0.08, 0.08, 2.02, 8), "dark_metal", y=0.26, z=zz, rz=math.pi / 2)
        for sx in (-0.94, 0.94):
            p.add(torus(0.23, 0.06, 16, 7), "dark_metal", x=sx, y=0.24, z=zz, ry=math.pi / 2)
            p.add(cyl(0.1, 0.1, 0.14, 8), "metal_mid", x=sx, y=0.24, z=zz, rz=math.pi / 2)
    p.add(box(0.12, 0.2, 0.3), "dark_metal", y=0.16, z=1.28)
    p.add(box(0.5, 0.08, 0.6), "dark_metal", y=0.13, z=1.42)
    return p.build()


def build_station():
    p = Prop("station")
    p.add(box(3.8, 0.26, 2.3), "stone", y=0.13, bevel=0.04)
    p.add(box(3.6, 0.1, 0.18), "stone_dark", y=0.3, z=1.05)
    for zz in (0.85, 1.2):
        p.add(box(4.4, 0.085, 0.1), "dark_metal", y=0.34, z=zz)
    for k in range(9):
        p.add(box(0.2, 0.06, 1.0), "wood_dark", x=-2.0 + k * 0.5, y=0.28, z=1.02)
    for sx in (-1.65, 1.65):
        for zz in (-0.75, 0.55):
            p.add(box(0.11, 2.15, 0.11), "wood_dark", x=sx, y=1.32, z=zz, bevel=0.02)
    ridge = 2.65
    for sz in (-1, 1):
        p.add(box(3.9, 0.08, 1.0), "terracotta", y=ridge, z=sz * 0.34, rx=sz * 0.42)
        for i in range(12):
            p.add(cyl(0.045, 0.055, 1.0, 6), "terracotta", x=-1.8 + i * 0.33, y=ridge + 0.04, z=sz * 0.34, rx=sz * (math.pi / 2 + 0.42))
    p.add(box(3.95, 0.08, 0.12), "copper", y=ridge + 0.23, bevel=0.02)
    p.add(box(1.3, 0.07, 0.4), "wood_light", x=-0.6, y=0.62, z=-0.45, bevel=0.02)
    for sx in (-1.05, -0.15):
        p.add(box(0.08, 0.44, 0.34), "dark_metal", x=sx, y=0.44, z=-0.45)
    p.add(box(1.3, 0.45, 0.07), "wood_light", x=-0.6, y=1.0, z=-0.66, rx=-0.15)
    add_lantern(p, 1.15, 1.95, -0.5, 0.82)
    p.add(box(1.2, 0.36, 0.07), "paint_blue", x=0.9, y=1.95, z=-0.74)
    add_text(p, "FUNICOLARE", size=0.095, depth=0.025, mat="white_enamel", x=0.9, y=1.95, z=-0.70)
    p.add(box(0.42, 0.42, 0.36), "wood", x=1.35, y=0.54, z=0.1, bevel=0.03)
    p.add(lathe([(0.17, 0), (0.23, 0.12), (0.24, 0.34), (0.18, 0.46)], 10), "terracotta", x=1.35, y=0.76, z=0.1)
    return p.build()


def build_noticeboard():
    p = Prop("noticeboard")
    for sx in (-0.62, 0.62):
        p.add(box(0.11, 1.95, 0.11), "wood_dark", x=sx, y=0.98, z=0, bevel=0.02)
    p.add(box(1.42, 1.05, 0.12), "wood", y=1.42, z=0, bevel=0.03)
    p.add(box(1.3, 0.92, 0.05), "wood_light", y=1.42, z=0.07)
    p.add(box(1.6, 0.09, 0.42), "wood_dark", y=2.02, z=0.04, bevel=0.02)
    for sz in (-1, 1):
        p.add(box(1.6, 0.06, 0.34), "terracotta", y=2.14, z=0.04, rx=sz * 0.42 * sz)
    add_text(p, "ORE FREDDE", size=0.1, depth=0.025, mat="ink", x=0, y=1.78, z=0.1)
    papers = [(-0.36, 1.5, 0.05, "paper"), (0.08, 1.52, -0.06, "white_enamel"), (0.42, 1.44, 0.09, "paper"),
              (-0.12, 1.18, -0.04, "canvas_blue"), (0.3, 1.14, 0.04, "paper"), (-0.36, 1.2, 0.07, "white_enamel")]
    for xx, yy, rz, mm in papers:
        p.add(box(0.27, 0.34, 0.02), mm, x=xx, y=yy, z=0.105, rz=rz)
        p.add(sphere(0.025, 8, 6), "accent_glow" if mm == "paper" else "brass", x=xx, y=yy + 0.13, z=0.12)
        for k in range(3):
            p.add(box(0.16, 0.016, 0.012), "ink", x=xx, y=yy + 0.05 - k * 0.055, z=0.118, rz=rz)
    return p.build()


def build_signpost():
    p = Prop("signpost")
    p.add(cyl(0.07, 0.1, 2.15, 8), "wood_dark", y=1.05)
    p.add(lathe([(0.2, 0), (0.16, 0.08), (0.1, 0.2)], 8), "stone_dark", y=0)
    for yy, rz, text, sx in ((1.82, 0.08, "SERRA", 0.35), (1.52, -0.1, "PERO", 0.3), (1.22, 0.05, "VALLE", -0.34)):
        p.add(box(1.02, 0.24, 0.07), "wood_light", x=sx, y=yy, z=0.06, rz=rz, bevel=0.02)
        add_text(p, text, size=0.075, depth=0.02, mat="ink", x=sx + (0.12 if sx > 0 else -0.12) * -1, y=yy + 0.03, z=0.105, rz=rz)
    p.add(box(0.44, 0.5, 0.07), "wood_light", y=2.16, z=0.05, bevel=0.02)
    p.add(ico(0.12, 1, 0.3, seed=120), "foliage", x=0.05, y=2.2, z=0.12, sy=0.8)
    return p.build()


def build_crates():
    p = Prop("crates")
    for i, (x, y, z, ry, s) in enumerate(((0, 0.31, 0, 0.05, 1.0), (0.14, 0.93, 0.06, 0.35, 0.82), (-0.72, 0.21, 0.42, -0.45, 0.66))):
        w, h, d = 0.8 * s, 0.62 * s, 0.7 * s
        p.add(box(w, h, d), "wood_light", x=x, y=y, z=z, ry=ry, bevel=0.03)
        p.add(box(w + 0.04, 0.07 * s, d + 0.04), "wood", x=x, y=y + h / 2 - 0.02, z=z, ry=ry)
        for k in range(2):
            for sz in (-1, 1):
                p.add(box(w, 0.05 * s, 0.035), "wood_dark", x=x, y=y - h / 4 + k * h / 2, z=z + sz * (d / 2 + 0.01), ry=ry)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.add(box(0.07 * s, h + 0.02, 0.07 * s), "wood_dark", x=x + sx * (w / 2 - 0.02) * math.cos(ry), y=y, z=z + sz * (d / 2 - 0.02) * math.cos(ry))
    for k in range(4):
        p.add(box(0.2, 0.04, 0.28), "paper" if k % 2 else "white_enamel", x=0.08 + 0.11 * k, y=1.25, z=0.08 - 0.03 * k, ry=0.35 + (k - 1.5) * 0.2)
    p.add(cyl(0.13, 0.1, 0.2, 10), "terracotta", x=-0.7, y=0.62, z=0.42)
    p.add(ico(0.12, 1, 0.25, seed=130), "accent_glow", x=-0.7, y=0.77, z=0.42, sy=0.8)
    return p.build()


def build_watering_can():
    p = Prop("wateringCan")
    p.add(lathe([(0.2, 0.02), (0.25, 0.06), (0.23, 0.36), (0.19, 0.42), (0.2, 0.46)], 14), "paint_blue")
    p.add(torus(0.2, 0.022, 16, 5), "paint_blue", y=0.45, rx=math.pi / 2)
    p.add(tube([(0.2, 0.28, 0), (0.48, 0.4, 0), (0.76, 0.56, 0)], lambda t: 0.045 - t * 0.02, 7), "paint_blue")
    p.add(lathe([(0.05, 0.0), (0.13, 0.04), (0.14, 0.07)], 12), "brass", x=0.77, y=0.57, z=0, rz=-0.55)
    p.add(torus(0.19, 0.025, 16, 6), "dark_metal", x=-0.24, y=0.32, z=0, ry=0.1)
    p.add(ico(0.18, 1, 0.2, seed=131), "glass_lab", x=0, y=0.5, z=0, sy=0.2)
    return p.build()


def build_rocks():
    p = Prop("rocks")
    for i, (x, z, r) in enumerate(((-0.55, 0.1, 0.42), (0.25, -0.15, 0.52), (0.58, 0.32, 0.3), (-0.1, 0.45, 0.34))):
        p.add(ico(r, 1, 0.28, seed=140 + i), "rock" if i % 2 else "stone_dark", x=x, y=r * 0.55, z=z, sy=0.72)
    for i in range(4):
        p.add(ico(0.16, 1, 0.3, seed=150 + i), "foliage_dark" if i % 2 else "foliage", x=-0.6 + i * 0.38, y=0.28, z=-0.15 + (i % 2) * 0.35, sy=0.6)
    return p.build()


def build_grass_tufts():
    p = Prop("grassTufts")
    rnd = random.Random(7)
    for i in range(22):
        a = i * 0.95
        r = 0.25 + (i % 5) * 0.28
        x, z = math.cos(a) * r, math.sin(a) * r
        h = 0.28 + (i % 4) * 0.09
        p.add(cone(0.055, h, 4), "foliage" if i % 2 else "foliage_dark", x=x, y=h / 2, z=z,
              rz=(rnd.random() - 0.5) * 0.5, rx=(rnd.random() - 0.5) * 0.5)
    return p.build()


def build_ferns():
    p = Prop("ferns")
    for i in range(9):
        a = i / 9 * TAU
        length = 0.55 + (i % 3) * 0.12
        pts = [(0.05 * math.cos(a), 0.04, 0.05 * math.sin(a)),
               (0.25 * math.cos(a), 0.35, 0.25 * math.sin(a)),
               (0.5 * math.cos(a), 0.44, 0.5 * math.sin(a)),
               (length * math.cos(a), 0.28, length * math.sin(a))]
        p.add(tube(pts, lambda t: 0.03 * (1 - t * 0.7), 5), "foliage" if i % 2 else "foliage_dark")
        for k in range(3):
            tt = 0.3 + k * 0.22
            bx, bz = math.cos(a) * length * tt, math.sin(a) * length * tt
            p.add(ico(0.13 - k * 0.02, 1, 0.3, seed=160 + i * 4 + k), "foliage" if (i + k) % 2 else "foliage_dark",
                  x=bx + 0.12 * math.cos(a + 1.2), y=0.38 - k * 0.05, z=bz + 0.12 * math.sin(a + 1.2), sy=0.35, sz=0.8)
    return p.build()


def build_ivy_patch():
    p = Prop("ivyPatch")
    rnd = random.Random(5)
    for i in range(22):
        xx = (i % 5 - 2) * 0.28 + (rnd.random() - 0.5) * 0.08
        yy = 0.18 + (i // 5) * 0.3 + (rnd.random() - 0.5) * 0.08
        p.add(ico(0.17 + (i % 3) * 0.025, 1, 0.3, seed=170 + i), "foliage" if i % 2 else "foliage_dark",
              x=xx, y=yy, z=0.05 * math.sin(i * 1.7), sx=1.1, sy=0.85, sz=0.42)
    for i in range(4):
        p.add(tube([(-0.6 + i * 0.4, 0.05, 0.03), (-0.55 + i * 0.4 + 0.1 * math.sin(i), 0.7, 0.03),
                    (-0.7 + i * 0.4, 1.35, 0.03)], 0.018, 4), "trunk")
    return p.build()


def build_birdhouse():
    p = Prop("birdhouse")
    p.add(lathe([(0.22, 0), (0.12, 0.08), (0.065, 1.0), (0.06, 1.85)], 8), "wood_dark")
    p.add(box(0.42, 0.42, 0.44), "wood_light", y=1.95, bevel=0.025)
    p.add(cyl(0.0, 0.47, 0.35, 4), "terracotta", y=2.3, ry=math.pi / 4)
    p.add(torus(0.07, 0.02, 12, 5), "wood_dark", y=1.98, z=0.22)
    p.add(cyl(0.065, 0.065, 0.03, 10), "eye_dark", y=1.98, z=0.23, rx=math.pi / 2)
    p.add(cyl(0.015, 0.015, 0.2, 5), "wood", y=1.8, z=0.3, rx=math.pi / 2)
    return p.build()


def build_rain_barrel():
    p = Prop("rainBarrel")
    p.add(lathe([(0.4, 0.0), (0.46, 0.1), (0.5, 0.55), (0.46, 1.05), (0.42, 1.15)], 16), "wood")
    for yy in (0.22, 0.58, 0.95):
        p.add(torus(0.47 + 0.015 * (1 if yy == 0.58 else 0), 0.03, 20, 6), "copper", y=yy, rx=math.pi / 2)
    p.add(cyl(0.4, 0.4, 0.035, 16), "glass_lab", y=1.14)
    p.add(torus(0.42, 0.035, 20, 6), "wood_dark", y=1.16, rx=math.pi / 2)
    p.add(tube([(-0.24, 1.15, 0), (-0.28, 1.5, 0), (-0.12, 1.75, 0), (0.2, 1.82, 0), (0.36, 1.7, 0)], 0.04, 6), "copper")
    p.add(cyl(0.035, 0.035, 0.18, 6), "brass", x=0.42, y=0.38, z=0.34, rx=math.pi / 2)
    p.add(box(0.06, 0.16, 0.06), "brass", x=0.42, y=0.28, z=0.43)
    return p.build()


def build_fence():
    p = Prop("fence")
    for i in range(7):
        xx = (i - 3) * 0.42
        h = 0.95 + (i % 2) * 0.08
        p.add(box(0.1, h, 0.1), "wood", x=xx, y=h / 2, bevel=0.018)
        p.add(cyl(0.0, 0.08, 0.15, 4), "wood", x=xx, y=h + 0.06)
    for yy in (0.36, 0.72):
        p.add(box(2.65, 0.09, 0.055), "wood_light", y=yy, z=0.045, bevel=0.015)
    for xx in (-1.1, 0.7):
        p.add(ico(0.16, 1, 0.3, seed=180 + int(xx * 10)), "foliage_dark", x=xx, y=0.85, z=0.1, sx=1.2, sy=0.6, sz=0.8)
    return p.build()


CHAR_IDS = ["nella", "sami", "rosa", "mira", "teo"]

CHAR_STYLE = {
    "nella": dict(jaw=0.99, hair="bob", hat=None, coat="jacket", skirt=False, shoes="boots"),
    "sami": dict(jaw=1.04, hair="short", hat="beanie", coat="knit", skirt=False, beard=True, shoes="boots"),
    "rosa": dict(jaw=0.97, hair="bun", hat=None, coat="long", skirt=True, shoes="low"),
    "mira": dict(jaw=1.0, hair="braids", hat=None, coat="raincoat", skirt=False, shoes="boots"),
    "teo": dict(jaw=1.0, hair="short", hat="cap", coat="jacket", skirt=False, shoes="boots"),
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
    "nella": dict(face=0.97, nose=0.95, eye=1.02, lip=1.0, age=0),
    "sami": dict(face=1.05, nose=1.12, eye=0.98, lip=0.95, age=0),
    "rosa": dict(face=0.97, nose=1.03, eye=0.93, lip=0.9, age=2),
    "mira": dict(face=1.0, nose=0.84, eye=1.16, lip=1.02, age=0),
    "teo": dict(face=0.99, nose=1.06, eye=1.0, lip=0.96, age=1),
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
        bt = 0.011 if cid == "sami" else 0.0085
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
        bw = {"nella": 0.96, "sami": 1.06, "rosa": 0.99, "mira": 0.92, "teo": 1.02}[cid]
        p.add(cyl(0.24 * bw, 0.32 * bw, 0.62, 16), "cloth", x=0, y=1.05, z=0)
        p.add(box(0.48 * bw, 0.52, 0.29), "cloth2", x=0, y=1.09, z=0, bevel=0.05)
        p.add(sphere(0.27, 14, 9), "cloth2", x=0, y=1.27, z=0, sx=1.15 * bw, sy=0.55, sz=0.85)
        p.add(torus(0.13, 0.035, 16, 6), "cloth2", x=0, y=1.38, z=0)
        p.add(cyl(0.30 * bw, 0.33 * bw, 0.09, 16), "pants", x=0, y=0.78, z=0)
        # colletto e cintura
        for sx, rz in ((-1, 0.55), (1, -0.55)):
            p.add(box(0.22, 0.028, 0.05), "cloth2", x=sx * 0.08, y=1.33, z=0.135, rz=rz, bevel=0.005)
        p.add(cyl(0.315, 0.335, 0.05, 12), "gold_glow" if cid == "mira" else "accent", x=0, y=0.74, z=0)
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
        if cid == "sami":
            p.add(tube([(-0.2, 1.3, 0.14), (0.14, 0.86, 0.16)], 0.028, 6), "rope")
            p.add(cyl(0.05, 0.05, 0.18, 10), "gold", x=0.18, y=0.82, z=0.2, rz=0.4)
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
        if cid == "nella":
            p.add(box(0.085, 0.025, 0.03), "cloth2", x=0, y=-0.56, z=0.065, rz=0.1)
            p.add(torus(0.058, 0.012, 12, 5), "gold", x=0, y=-0.55, z=0)
        elif cid == "teo":
            p.add(cyl(0.065, 0.06, 0.03, 12), "cloth2", x=0, y=-0.59, z=0)
            p.add(torus(0.064, 0.014, 14, 6), "cloth2", x=0, y=-0.46, z=0)
        elif cid == "rosa":
            p.add(torus(0.062, 0.012, 12, 5), "gold", x=0, y=-0.565, z=0)
        elif cid == "mira":
            p.add(cyl(0.062, 0.06, 0.03, 12), "gold_glow", x=0, y=-0.59, z=0)
        elif cid == "sami":
            p.add(torus(0.06, 0.016, 14, 6), "rope", x=0, y=-0.58, z=0)
        elif cid == "rosa":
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
            p.add(torus(0.082, 0.016, 12, 5), "gold_glow" if cid == "mira" else "cloth2", x=0, y=-0.5, z=0)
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
                p.add(box(0.075, 0.012, 0.016), "gold_glow" if cid == "mira" else "cloth2",
                      x=0, y=-0.685 - k * 0.018, z=0.06 + k * 0.05)
        return p.build()
    return build


def build_nella_satchel():
    p = Prop("char-nella-satchel")
    p.add(box(0.34, 0.3, 0.14), "canvas_blue", x=0.32, y=0.96, z=0.06, ry=0.2, bevel=0.04)
    p.add(box(0.35, 0.1, 0.15), "wood_light", x=0.32, y=1.12, z=0.06, ry=0.2, bevel=0.03)
    p.add(sphere(0.035, 8, 6), "brass", x=0.37, y=1.03, z=0.14)
    p.add(tube([(-0.2, 1.34, 0.12), (0.0, 1.38, 0.17), (0.2, 1.26, 0.13), (0.31, 1.1, 0.07)], 0.03, 5), "canvas_blue")
    for k in range(3):
        p.add(box(0.16, 0.04, 0.22), "paper" if k % 2 else "white_enamel", x=0.32, y=1.28 + k * 0.02, z=0.03, ry=0.2 + (k - 1) * 0.18)
    return p.build()


def build_mira_notebook():
    p = Prop("char-mira-notebook")
    p.add(box(0.2, 0.26, 0.035), "accent", x=0.0, y=-0.64, z=0.12, rx=-0.28, bevel=0.01)
    p.add(box(0.17, 0.22, 0.02), "paper_white", x=0.0, y=-0.64, z=0.142, rx=-0.28)
    for k in range(3):
        p.add(box(0.12, 0.012, 0.012), "ink", x=0.0, y=-0.6 - k * 0.04, z=0.156 - k * 0.01, rx=-0.28)
    p.add(cyl(0.01, 0.012, 0.18, 5), "wood_light", x=0.06, y=-0.62, z=0.15, rz=0.5, rx=-0.28)
    return p.build()


def build_teo_lantern():
    p = Prop("char-teo-lantern")
    p.add(torus(0.06, 0.012, 10, 5), "brass", x=0, y=-0.66, z=0.06)
    p.add(cyl(0.012, 0.012, 0.3, 5), "dark_metal", x=0, y=-0.78, z=0.06)
    p.add(lathe([(0.001, 0.0), (0.07, 0.02), (0.085, 0.12), (0.065, 0.2), (0.001, 0.22)], 10), "gold_glow", x=0, y=-0.95, z=0.06)
    p.add(cyl(0.075, 0.09, 0.05, 8), "dark_metal", x=0, y=-0.73, z=0.06)
    p.add(cyl(0.01, 0.01, 0.17, 4), "dark_metal", x=0.085, y=-0.87, z=0.06)
    p.add(cyl(0.01, 0.01, 0.17, 4), "dark_metal", x=-0.085, y=-0.87, z=0.06)
    p.add(cyl(0.085, 0.075, 0.04, 8), "dark_metal", x=0, y=-1.03, z=0.06)
    return p.build()


def _char_builders():
    out = []
    for cid in CHAR_IDS:
        out += [_char_torso(cid), _char_head(cid), _char_arm(cid), _char_leg(cid)]
    out += [build_nella_satchel, build_mira_notebook, build_teo_lantern]
    return out


BUILDERS = [
    build_greenhouse, build_pear_tree, build_flower_beds, build_beehives,
    build_bee_hotel, build_compost, build_wheelbarrow, build_seed_table,
    build_seed_box, build_bench, build_lantern, build_lantern_post,
    build_stone_wall, build_garden_arch, build_funicular_car, build_station,
    build_noticeboard, build_signpost, build_crates, build_watering_can,
    build_rocks, build_grass_tufts, build_ferns, build_ivy_patch,
    build_birdhouse, build_rain_barrel, build_fence,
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
        print(f"[giardino-kit] AO bake fallita per {ob.name}: {e}")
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
    print(f"[giardino-kit] baked AO for {len(obs)} objects", flush=True)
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
    print(f"[giardino-kit] wrote {OUT} ({len(obs)} objects, {total} polygons, {os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()


