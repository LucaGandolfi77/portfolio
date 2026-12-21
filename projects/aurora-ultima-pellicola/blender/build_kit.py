"""
Aurora — L'ultima pellicola — Blender prop kit (headless).

    blender -b --factory-startup --python blender/build_kit.py   (npm run kit)

Builds blender/kit.raw.glb (packed by scripts/pack-kit.mjs into
public/models/kit-aurora.glb): the Cinema Aurora, its piazza, the booth and
the hall props, plus the segmented characters (Ada, Ettore, Nino, Pia, Mimo).
Every top-level object is named like the factory in src/world/props.ts /
characters.ts and shares origin, scale and footprint with the procedural
fallback. Shapes are written in the game frame (x right, y up, z front) and
converted to Blender vertices (x, -z, y) on merge. Materials keep the names
retinted at runtime (accent, accent_glow, wall, roof, stone, foliage, cloth,
cloth2, skin, hair, pants, velvet, brass, neon, screen_glow).

Deterministic: every run produces the same kit. Animated systems (rain,
dust, smoke, projector beam, flickering neon) stay procedural in props.ts.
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
RNG = random.Random(11)


def lin(hexv):
    """sRGB hex to linear RGBA."""
    out = []
    for s in (16, 8, 0):
        c = ((hexv >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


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

    # metallo: spazzolatura orizzontale e micro-graffi
    brush = 0.6 * _periodic_noise(size, 2, 64, 71) + 0.4 * _periodic_noise(size, 4, 120, 72)
    scratches = np.clip((_periodic_noise(size, 40, 2, 73) - 0.86) * 6.0, 0.0, 1.0)
    detail = 0.84 + 0.14 * brush - 0.10 * scratches
    out["metal"] = (detail, 0.35 * brush + 0.25 * scratches, 1.4)

    # pelle: pori e rughe sottili
    pores = _periodic_noise(size, 48, 48, 74)
    creases = 0.6 * _periodic_noise(size, 6, 5, 75) + 0.4 * _periodic_noise(size, 14, 12, 76)
    detail = 0.82 + 0.13 * pores + 0.08 * creases
    out["leather"] = (detail, 0.65 * creases + 0.35 * pores, 2.2)

    # pelle umana: variazioni minime
    soft = 0.6 * _periodic_noise(size, 5, 5, 77) + 0.4 * _periodic_noise(size, 16, 16, 78)
    detail = 0.92 + 0.07 * soft + 0.02 * _periodic_noise(size, 64, 64, 79)
    out["skin"] = (detail, 0.4 * soft, 0.7)

    # capelli: ciocche verticali con flusso morbido
    flow = _periodic_noise(size, 3, 2, 80)
    strands = 0.5 + 0.5 * np.cos(TAU * (X * 26 + 0.9 * flow))
    fine_hair = _periodic_noise(size, 96, 8, 81)
    detail = 0.8 + 0.16 * strands + 0.05 * fine_hair
    out["hair"] = (detail, 0.7 * strands + 0.3 * fine_hair, 2.0)

    # velluto: pelo fitto con riflesso morbido
    nap = 0.6 * _periodic_noise(size, 96, 96, 82) + 0.4 * _periodic_noise(size, 32, 32, 83)
    sheen = 0.5 + 0.5 * np.cos(TAU * (X * 5 + 0.35 * flow))
    detail = 0.86 + 0.09 * nap + 0.04 * sheen
    out["velvet"] = (detail, 0.8 * nap + 0.2 * sheen, 1.2)
    return out


def _floor_patterns(size=512):
    """Pavimenti dedicati (dettaglio, height, normal strength, roughness)."""
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(u, u, indexing="xy")
    out = {}

    # assi di legno: sei file, giunti di testa sfalsati, venature e usura
    rows = 6
    row_f = np.floor(Y * rows)
    fy = Y * rows - row_f
    grain = np.zeros_like(X)
    tone = np.zeros_like(X)
    for r in range(rows):
        mask = row_f == r
        rng = np.random.default_rng(90 + r)
        warp = _periodic_noise(size, 3, 2, 95 + r)
        g = 0.5 + 0.5 * np.sin(TAU * (X * (7 + r % 3) + 0.55 * warp + 0.08 * np.sin(TAU * (fy + r))))
        fine = _periodic_noise(size, 2, 48, 100 + r)
        grain = np.where(mask, 0.62 * g + 0.38 * fine, grain)
        tone = np.where(mask, 0.82 + 0.18 * rng.random(), tone)
        for jx in ((0.12 + 0.31 * r) % 0.92, (0.6 + 0.17 * r) % 0.88):
            dx = np.abs(X - jx)
            dx = np.minimum(dx, 1.0 - dx)
            joint = np.clip(1.0 - dx / 0.006, 0.0, 1.0)
            grain = np.where(mask, np.minimum(grain, 1.0 - 0.55 * joint), grain)
    edge_y = np.minimum(fy, 1.0 - fy)
    seam_y = np.clip(edge_y / 0.035, 0.0, 1.0)
    seam_y = seam_y * seam_y * (3 - 2 * seam_y)
    wear = _periodic_noise(size, 3, 3, 105)
    detail = 0.62 + 0.30 * grain * (0.7 + 0.3 * seam_y) + 0.06 * wear - 0.22 * (1 - seam_y)
    detail *= (0.9 + 0.12 * tone)
    height = 0.35 * seam_y + 0.65 * grain * seam_y
    rough = 0.5 + 0.28 * (1 - grain) + 0.2 * (1 - seam_y) + 0.06 * (wear - 0.5)
    out["wood"] = (np.clip(detail, 0, 1), np.clip(height, 0, 1), 3.6, np.clip(rough, 0.2, 1.0))

    # moquette: trama fitta, pelo e percorsi consumati
    threads = 72.0
    wx = 0.5 + 0.5 * np.cos(TAU * X * threads)
    wy = 0.5 + 0.5 * np.cos(TAU * Y * threads)
    weave = np.where((np.floor(X * threads) + np.floor(Y * threads)) % 2 == 0, wx, wy)
    tuft = _periodic_noise(size, 110, 110, 111)
    wear = _periodic_noise(size, 3, 2, 112)
    detail = 0.72 + 0.14 * weave + 0.1 * tuft + 0.06 * wear
    height = 0.5 * weave + 0.5 * tuft
    rough = 0.86 + 0.1 * tuft
    out["carpet"] = (np.clip(detail, 0, 1), np.clip(height, 0, 1), 1.4, np.clip(rough, 0.7, 1.0))

    # ciottoli: sassi arrotondati con giunti di malta (griglia periodica)
    cols = 5
    rows_c = 5
    rng = np.random.default_rng(121)
    sites = []
    for cy in range(rows_c):
        for cx in range(cols):
            sites.append(((cx + 0.5 + (rng.random() - 0.5) * 0.45) / cols,
                          (cy + 0.5 + (rng.random() - 0.5) * 0.45) / rows_c,
                          rng.random()))
    f1 = np.full_like(X, 9.0)
    f2 = np.full_like(X, 9.0)
    tone = np.zeros_like(X)
    for sx, sy, st in sites:
        dx = np.abs(X - sx)
        dx = np.minimum(dx, 1.0 - dx)
        dy = np.abs(Y - sy)
        dy = np.minimum(dy, 1.0 - dy)
        d = np.sqrt((dx * cols) ** 2 + (dy * rows_c) ** 2)
        closer = d < f1
        f2 = np.where(closer, f1, np.minimum(f2, d))
        tone = np.where(closer, st, tone)
        f1 = np.where(closer, d, f1)
    edge = np.clip((f2 - f1 - 0.08) / 0.22, 0.0, 1.0)
    edge = edge * edge * (3 - 2 * edge)
    grout_noise = _periodic_noise(size, 40, 40, 122)
    stone_round = np.clip(1.0 - f1 / 0.85, 0.0, 1.0) ** 0.6
    detail = 0.42 + edge * (0.34 + 0.22 * tone) + 0.05 * grout_noise
    height = edge * (0.55 + 0.35 * stone_round) + 0.1 * grout_noise * edge
    rough = 0.9 - edge * (0.18 + 0.14 * tone) + 0.05 * grout_noise
    out["cobble"] = (np.clip(detail, 0, 1), np.clip(height, 0, 1), 5.5, np.clip(rough, 0.35, 1.0))
    return out


def _save_art(name, data, root, non_color=False):
    """Salva un array numpy come WebP (fallback PNG) in public/art."""
    h, w = data.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    if data.ndim == 2:
        data = np.repeat(data[..., None], 3, axis=2)
    rgba[..., :3] = np.clip(data, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    path = os.path.join(root, name + ".webp")
    img.filepath_raw = path
    img.file_format = 'WEBP'
    try:
        img.save()
    except Exception:
        path = os.path.join(root, name + ".png")
        img.filepath_raw = path
        img.file_format = 'PNG'
        img.save()
    bpy.data.images.remove(img)
    return path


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
    # Pavimenti dedicati e mappe di rugosità runtime (fuori dal GLB).
    for key, (detail, height, k, rough) in _floor_patterns(512).items():
        _save_art(f"floor-{key}-detail", detail, root, non_color=False)
        _save_art(f"floor-{key}-normal", _normal_from_height(height, k), root, non_color=True)
        _save_art(f"floor-{key}-rough", rough, root, non_color=True)
    orm = {
        "orm-metal": 0.30 + 0.34 * _periodic_noise(256, 2, 64, 131) + 0.1 * _periodic_noise(256, 10, 10, 132),
        "orm-wood": 0.48 + 0.30 * _periodic_noise(256, 3, 40, 133) + 0.08 * _periodic_noise(256, 12, 12, 134),
        "orm-velvet": 0.86 + 0.10 * _periodic_noise(256, 40, 40, 135),
        "orm-leather": 0.55 + 0.28 * _periodic_noise(256, 24, 24, 136),
    }
    for name, data in orm.items():
        _save_art(name, np.clip(data, 0.05, 0.99), root, non_color=True)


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


# ------------------------------------------------------------ AURORA materials

# Names accent/accent_glow/wall/roof/stone/foliage/cloth/cloth2/skin/hair/
# pants/velvet/brass/neon/screen_glow are retinted at runtime (src/world/kit.ts).
make_mat("accent", 0xB83A34, 0.85)
make_mat("accent_glow", 0xF2A65A, 0.4, emission=0xF2A65A, estr=1.6)
make_mat("wall", 0xD8C29B, 0.95)
make_mat("wall_dark", 0x4A2A34, 0.95)
make_mat("roof", 0x6B2F2C, 0.78)
make_mat("stone", 0x8F8678, 0.95)
make_mat("stone_dark", 0x766F63, 0.95)
make_mat("foliage", 0x5F7A52, 0.92)
make_mat("foliage_dark", 0x4C6645, 0.92)
make_mat("wood", 0x4A3228, 0.85)
make_mat("wood_light", 0x6A4A32, 0.85)
make_mat("wood_dark", 0x2A1C16, 0.85)
make_mat("ink_wood", 0x3A241C, 0.82)
make_mat("paper", 0xF1E4CC, 0.9)
make_mat("paper_warm", 0xE4D2AE, 0.9)
make_mat("film", 0x5A3A2A, 0.78)
make_mat("tin", 0x8A8F96, 0.45, metal=0.5)
make_mat("iron", 0x22262E, 0.6, metal=0.35)
make_mat("chrome", 0xB9BFC4, 0.35, metal=0.6)
make_mat("leather", 0x7A4A2E, 0.8)
make_mat("dark", 0x1A1C22, 0.6, metal=0.25)
make_mat("velvet", 0xB83A34, 0.96)
make_mat("velvet_dark", 0x8F2A2C, 0.96)
make_mat("brass", 0xC9964A, 0.4, metal=0.55)
make_mat("gold", 0xD9A441, 0.45, metal=0.3)
make_mat("gold_glow", 0xF2B45E, 0.4, emission=0xF2B45E, estr=1.0)
make_mat("neon", 0xF2A65A, 0.35, emission=0xF2A65A, estr=2.0)
make_mat("screen_glow", 0xF4EAD2, 0.85, emission=0xFFE4B0, estr=0.55)
make_mat("window_glow", 0xFFC878, 0.4, emission=0xFFC878, estr=1.3)
make_mat("bulb_glow", 0xFFD9A0, 0.35, emission=0xFFD9A0, estr=1.6)
make_mat("glass", 0x2F4A5A, 0.2, metal=0.2, alpha=0.5)
make_mat("glass_warm", 0xFFF0CC, 0.2, emission=0xFFD58A, estr=1.8)
make_mat("water", 0x4A6A8A, 0.15, metal=0.35)
make_mat("green_shade", 0x3D4F3A, 0.7)
make_mat("white", 0xE9DFC8, 0.85)
make_mat("bronze", 0xB98A45, 0.5, metal=0.4)
# Personaggi: cloth/cloth2/skin/hair/pants vengono ritinti per personaggio.
make_mat("skin", 0xE8C6A6, 0.7)
make_mat("hair", 0x2A2018, 0.85)
make_mat("cloth", 0xD8C7A3, 0.85)
make_mat("cloth2", 0x9A4A3C, 0.85)
make_mat("pants", 0x2E3A4A, 0.9)
make_mat("shoe_dark", 0x241C16, 0.7)
make_mat("eye_white", 0xDAD3C6, 0.42)
make_mat("iris", 0x2E211B, 0.32)
make_mat("lip", 0xB05C52, 0.58)

SURFACE_FAMILY = (
    ("wall", "plaster", 0.45), ("wall_dark", "plaster", 0.42),
    ("roof", "roof", 0.85), ("stone", "stone", 0.8), ("stone_dark", "stone", 0.8),
    ("wood", "wood", 0.55), ("wood_dark", "wood", 0.55), ("wood_light", "wood", 0.5),
    ("ink_wood", "wood", 0.5), ("leather", "leather", 0.5),
    ("paper", "paper", 0.28), ("paper_warm", "paper", 0.22), ("screen_glow", "paper", 0.2),
    ("accent", "fabric", 0.2), ("velvet", "velvet", 0.4), ("velvet_dark", "velvet", 0.4),
    ("cloth", "fabric", 0.24), ("cloth2", "fabric", 0.24), ("pants", "fabric", 0.2),
    ("skin", "skin", 0.25), ("hair", "hair", 0.75),
    ("brass", "metal", 0.35), ("brass_glow", "metal", 0.3), ("gold", "metal", 0.3),
    ("gold_glow", "metal", 0.3), ("tin", "metal", 0.4), ("iron", "metal", 0.45),
    ("chrome", "metal", 0.25), ("bronze", "metal", 0.35), ("dark", "metal", 0.35),
    ("shoe_dark", "leather", 0.45),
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



# ------------------------------------------------------------ Aurora helpers

def B(p, mat, w, h, d, x=0, y=0, z=0, **kw):
    p.add(box(w, h, d), mat, x=x, y=y, z=z, **kw)


def C(p, mat, rt, rb, h, seg=10, x=0, y=0, z=0, **kw):
    p.add(cyl(rt, rb, h, seg), mat, x=x, y=y, z=z, **kw)


def S(p, mat, r, x=0, y=0, z=0, **kw):
    p.add(sphere(r, 10, 8), mat, x=x, y=y, z=z, **kw)


def TG(p, mat, R, r, x=0, y=0, z=0, seg=16, sides=6, **kw):
    p.add(torus(R, r, seg, sides), mat, x=x, y=y, z=z, **kw)


def TB(p, mat, pts, r, seg=6):
    p.add(tube(pts, r, seg), mat)


# ------------------------------------------------------------ piazza props

def build_cinema_facade():
    p = Prop("cinemaFacade")
    # Zoccolo, corpo e cornici.
    B(p, "stone", 13.0, 0.7, 2.8, 0, 0.35, 0, bevel=0.04)
    B(p, "wall", 12.6, 6.1, 2.4, 0, 3.6, 0, bevel=0.04)
    B(p, "paper_warm", 13.1, 0.22, 2.7, 0, 4.15, 0, bevel=0.03)
    B(p, "roof", 13.3, 0.4, 2.9, 0, 6.85, 0, bevel=0.05)
    B(p, "paper_warm", 13.1, 0.16, 2.7, 0, 6.56, 0, bevel=0.02)
    # Frontone centrale.
    B(p, "paper_warm", 6.4, 0.55, 0.5, 0, 7.32, 0.9, bevel=0.03)
    B(p, "wall", 5.2, 0.5, 0.44, 0, 7.78, 0.9, bevel=0.03)
    B(p, "roof", 6.8, 0.2, 0.62, 0, 8.1, 0.9, bevel=0.04)
    # Paraste.
    for sx in (-1, 1):
        B(p, "paper_warm", 0.44, 6.1, 0.32, sx * 6.15, 3.6, 1.22, bevel=0.03)
        B(p, "stone", 0.6, 0.55, 0.5, sx * 6.15, 0.28, 1.32, bevel=0.04)
    # Gradini e porte.
    B(p, "stone", 5.4, 0.24, 1.3, 0, 0.12, 1.75, bevel=0.03)
    B(p, "stone_dark", 5.0, 0.16, 0.9, 0, 0.3, 1.55, bevel=0.03)
    for dx in (-1.35, 0, 1.35):
        B(p, "wood", 1.1, 2.55, 0.14, dx, 1.68, 1.24, bevel=0.02)
        B(p, "wood_light", 0.86, 0.95, 0.06, dx, 2.35, 1.33, bevel=0.015)
        B(p, "wood_light", 0.86, 1.05, 0.06, dx, 1.05, 1.33, bevel=0.015)
        S(p, "brass", 0.06, dx + 0.36, 1.45, 1.39)
    # Sportello del proiettore.
    B(p, "dark", 1.9, 1.5, 0.12, 0, 6.0, 1.22, bevel=0.02)
    B(p, "paper_warm", 2.1, 0.14, 0.22, 0, 6.83, 1.26)
    B(p, "paper_warm", 2.1, 0.14, 0.22, 0, 5.17, 1.26)
    # Pensilina marquee.
    B(p, "ink_wood", 8.4, 0.42, 1.7, 0, 5.08, 1.85, bevel=0.04)
    B(p, "brass", 8.6, 0.16, 1.84, 0, 5.34, 1.85, bevel=0.03)
    for i in range(11):
        S(p, "bulb_glow", 0.07, -4.0 + i * 0.8, 4.84, 2.62)
    # Locandine.
    for i, sx in ((0, 4.6), (1, -4.6)):
        B(p, "wood_dark", 1.45, 2.0, 0.12, sx, 2.4, 1.25, bevel=0.02)
        B(p, "accent" if i == 0 else "paper_warm", 1.22, 1.74, 0.05, sx, 2.4, 1.33)
        B(p, "gold", 0.66, 0.2, 0.04, sx, 2.86, 1.37)
        B(p, "gold", 0.44, 0.08, 0.04, sx, 2.54, 1.37)
    # Applique.
    for sx in (-1, 1):
        B(p, "brass", 0.14, 0.34, 0.16, sx * 2.65, 3.1, 1.28, bevel=0.02)
        B(p, "window_glow", 0.1, 0.2, 0.1, sx * 2.65, 3.1, 1.4)
    return p.build()


def build_marquee_sign():
    p = Prop("marqueeSign")
    B(p, "ink_wood", 7.4, 1.12, 0.26, 0, 0, 0, bevel=0.03)
    B(p, "brass", 7.7, 0.12, 0.38, 0, 0.62, 0, bevel=0.02)
    B(p, "brass", 7.7, 0.12, 0.38, 0, -0.62, 0, bevel=0.02)
    B(p, "brass", 0.14, 1.24, 0.38, -3.78, 0, 0, bevel=0.02)
    B(p, "brass", 0.14, 1.24, 0.38, 3.78, 0, 0, bevel=0.02)
    B(p, "accent_glow", 7.0, 0.06, 0.06, 0, 0.48, 0.16)
    for i in range(14):
        x = -3.4 + i * 0.523
        S(p, "bulb_glow", 0.055, x, 0.62, 0.2)
        S(p, "bulb_glow", 0.055, x, -0.62, 0.2)
    return p.build()


def _add_stroke(p, w, h, x, y, rz=0.0, z=0.2):
    p.add(box(w, h, 0.08), "neon", x=x, y=y, z=z, rz=rz)


def _letter_builder(index, char):
    def build():
        p = Prop(f"letter-{index}-{char}")
        ox = (index - 2.5) * 1.06
        H = 0.74
        T = 0.09
        half = H / 2

        def st(w, h, lx, ly, rz=0.0):
            _add_stroke(p, w, h, ox + lx, ly, rz)

        if char == "A":
            st(T, H * 1.05, -0.2, 0, -0.32)
            st(T, H * 1.05, 0.2, 0, 0.32)
            st(0.5, T, 0, -0.1)
        elif char == "U":
            st(T, H, -0.25, 0)
            st(T, H, 0.25, 0)
            st(0.56, T * 1.4, 0, -half + 0.05)
        elif char == "R":
            st(T, H, -0.26, 0)
            st(0.46, T, -0.05, half - 0.04)
            st(0.46, T, -0.05, 0.02)
            st(T, H * 0.5, 0.19, half * 0.52)
            st(T, H * 0.56, 0.16, -half * 0.42, 0.36)
        elif char == "O":
            st(0.56, T, 0, half - 0.05)
            st(0.56, T, 0, -half + 0.05)
            st(T, H, -0.26, 0)
            st(T, H, 0.26, 0)
        elif char == "I":
            st(T, H, 0, 0)
        return p.build()
    return build


def build_ticket_booth():
    p = Prop("ticketBooth")
    B(p, "stone", 2.3, 0.24, 2.1, 0, 0.12, 0, bevel=0.04)
    B(p, "ink_wood", 1.9, 1.0, 1.7, 0, 0.74, 0, bevel=0.05)
    B(p, "wall", 1.9, 1.42, 1.7, 0, 1.95, 0, bevel=0.05)
    B(p, "paper_warm", 2.12, 0.18, 1.92, 0, 2.56, 0, bevel=0.03)
    p.add(cone(1.72, 0.9, 4), "roof", x=0, y=3.1, z=0, ry=math.pi / 4, sx=1.0, sz=0.96, bevel=0.02)
    S(p, "brass", 0.1, 0, 3.62, 0)
    B(p, "dark", 1.42, 0.92, 0.12, 0, 2.0, 0.84, bevel=0.02)
    B(p, "window_glow", 1.24, 0.76, 0.06, 0, 2.0, 0.9)
    B(p, "ink_wood", 1.6, 0.12, 0.42, 0, 1.44, 0.98, bevel=0.02)
    for i in range(3):
        B(p, "brass", 0.04, 0.8, 0.05, -0.36 + i * 0.36, 2.0, 0.95)
    B(p, "accent", 1.3, 0.4, 0.06, 0, 0.78, 0.87, bevel=0.02)
    B(p, "dark", 1.5, 0.34, 0.08, 0, 2.86, 0.96, bevel=0.02)
    B(p, "neon", 1.28, 0.1, 0.04, 0, 2.86, 1.0)
    B(p, "neon", 0.86, 0.08, 0.04, -0.1, 2.74, 1.0)
    B(p, "window_glow", 0.12, 0.2, 0.12, 1.02, 2.2, 0.3)
    B(p, "brass", 0.16, 0.08, 0.16, 1.02, 2.34, 0.3)
    return p.build()


def build_street_lamp():
    p = Prop("streetLamp")
    B(p, "stone", 0.52, 0.28, 0.52, 0, 0.14, 0, bevel=0.04)
    C(p, "iron", 0.07, 0.12, 3.5, 6, 0, 2.0, 0)
    C(p, "brass", 0.14, 0.14, 0.16, 6, 0, 3.62, 0)
    TB(p, "iron", [(0, 3.5, 0), (0.34, 3.95, 0), (0.34, 4.06, 0)], 0.045, 5)
    C(p, "brass", 0.1, 0.26, 0.16, 6, 0.34, 4.34, 0)
    S(p, "window_glow", 0.24, 0.34, 4.1, 0)
    C(p, "iron", 0.02, 0.02, 0.14, 5, 0.34, 4.46, 0)
    return p.build()


def build_fountain():
    p = Prop("fountain")
    C(p, "stone_dark", 2.1, 2.2, 0.35, 12, 0, 0.18, 0)
    TG(p, "stone", 2.0, 0.2, 0, 0.56, 0, seg=18, sides=7)
    B(p, "stone_dark", 3.9, 0.3, 3.9, 0, 0.16, 0, bevel=0.04)
    C(p, "water", 1.78, 1.78, 0.1, 16, 0, 0.52, 0)
    C(p, "stone", 0.3, 0.44, 1.1, 8, 0, 1.0, 0)
    C(p, "stone", 0.78, 0.58, 0.22, 10, 0, 1.56, 0)
    C(p, "water", 0.58, 0.58, 0.07, 12, 0, 1.69, 0)
    C(p, "brass", 0.1, 0.14, 0.5, 7, 0, 1.94, 0)
    S(p, "brass", 0.16, 0, 2.2, 0)
    p.add(cyl(0.02, 0.1, 1.1, 6), "glass", x=0, y=2.0, z=0)
    return p.build()


def build_bicycle():
    p = Prop("bicycle")
    for x in (-0.56, 0.56):
        p.add(torus(0.34, 0.04, 16, 6), "dark", x=x, y=0.38, z=0, rx=math.pi / 2)
        p.add(torus(0.29, 0.015, 14, 5), "chrome", x=x, y=0.38, z=0, rx=math.pi / 2)
        for i in range(6):
            a = i / 6 * TAU
            TB(p, "chrome", [(x, 0.38, 0), (x + math.cos(a) * 0.29, 0.38 + math.sin(a) * 0.29, 0)], 0.008, 4)
    for a, b in (((-0.56, 0.38, 0), (-0.12, 0.72, 0)), ((-0.12, 0.72, 0), (0.36, 0.78, 0)),
                 ((-0.12, 0.72, 0), (0.02, 0.36, 0)), ((0.02, 0.36, 0), (0.36, 0.78, 0)),
                 ((0.36, 0.78, 0), (0.56, 0.38, 0)), ((0.02, 0.36, 0), (-0.56, 0.38, 0))):
        TB(p, "cloth", [a, b], 0.028, 6)
    TB(p, "chrome", [(0.36, 0.78, 0), (0.42, 1.02, 0)], 0.026, 6)
    TB(p, "chrome", [(0.26, 1.02, 0), (0.54, 1.04, 0)], 0.022, 6)
    TB(p, "chrome", [(-0.12, 0.72, 0), (-0.14, 0.92, 0)], 0.022, 6)
    B(p, "leather", 0.3, 0.07, 0.16, -0.14, 0.95, 0)
    B(p, "chrome", 0.5, 0.05, 0.28, -0.56, 0.82, 0)
    B(p, "wood_light", 0.46, 0.3, 0.34, -0.56, 1.0, 0, bevel=0.02)
    B(p, "bulb_glow", 0.08, 0.04, 0.1, 0.57, 0.86, 0.1)
    return p.build()


def build_poster_board():
    p = Prop("posterBoard")
    for sx in (-1.1, 1.1):
        B(p, "wood_dark", 0.14, 2.7, 0.14, sx, 1.35, 0, bevel=0.02)
    B(p, "wood_dark", 2.7, 2.1, 0.16, 0, 1.72, 0, bevel=0.03)
    B(p, "paper_warm", 2.44, 1.84, 0.05, 0, 1.72, 0.1)
    for x, mat in ((-0.86, "accent"), (-0.28, "wall_dark"), (0.3, "paper_warm"), (0.88, "accent")):
        B(p, mat, 0.52, 0.74, 0.04, x, 2.18, 0.15)
        B(p, "gold", 0.34, 0.07, 0.03, x, 2.44, 0.18)
        B(p, "gold", 0.24, 0.05, 0.03, x, 2.26, 0.18)
    B(p, "paper", 1.9, 0.42, 0.04, 0, 1.16, 0.15)
    B(p, "accent", 1.5, 0.06, 0.03, 0, 1.24, 0.18)
    B(p, "dark", 1.3, 0.05, 0.03, 0, 1.1, 0.18)
    return p.build()


def build_bench():
    p = Prop("bench")
    B(p, "wood_light", 2.36, 0.1, 0.58, 0, 0.48, 0, bevel=0.03)
    B(p, "wood_light", 2.24, 0.09, 0.2, 0, 0.2, 0)
    B(p, "wood_light", 2.24, 0.09, 0.2, 0, 0.32, 0)
    for y in (0.66, 0.82, 0.98):
        B(p, "wood_light", 2.3, 0.11, 0.07, 0, y, -0.32 - (y - 0.66) * 0.14, rx=-0.12, bevel=0.02)
    for sx in (-1.08, 1.08):
        B(p, "iron", 0.08, 1.02, 0.08, sx, 0.54, 0.26)
        B(p, "iron", 0.08, 1.02, 0.08, sx, 0.54, -0.34)
        B(p, "iron", 0.9, 0.07, 0.08, sx, 0.88, 0.2)
    return p.build()


def build_plane_tree():
    p = Prop("planeTree")
    C(p, "wood", 0.24, 0.36, 3.3, 7, 0, 1.65, 0)
    TB(p, "wood", [(0, 2.9, 0), (-0.9, 4.2, 0.3)], 0.14, 6)
    TB(p, "wood", [(0, 3.0, 0), (1.0, 4.3, -0.2)], 0.13, 6)
    TB(p, "wood", [(0, 3.2, 0), (0.1, 4.6, 0.7)], 0.12, 6)
    for x, y, z, r, mat in ((0, 5.0, 0, 1.7, "foliage"), (-1.3, 4.6, 0.4, 1.2, "foliage_dark"),
                            (1.25, 4.7, -0.2, 1.3, "foliage"), (0.3, 4.4, 1.1, 1.1, "foliage_dark"),
                            (-0.3, 4.3, -1.0, 1.15, "foliage"), (0.5, 5.7, 0.2, 1.0, "foliage")):
        p.add(ico(r, 1, 0.08, seed=int((x + 3) * 10)), mat, x=x, y=y, z=z)
    return p.build()


def build_church_tower():
    p = Prop("churchTower")
    B(p, "stone", 3.6, 3.2, 3.6, 0, 1.6, 0, bevel=0.06)
    B(p, "wall", 2.9, 9.8, 2.9, 0, 7.9, 0, bevel=0.05)
    for y in (4.2, 6.4, 8.6, 11.2):
        B(p, "paper_warm", 3.16, 0.2, 3.16, 0, y, 0, bevel=0.03)
    for x, z, ry in ((0, 1.46, 0), (0, -1.46, 0), (1.46, 0, math.pi / 2), (-1.46, 0, math.pi / 2)):
        B(p, "dark", 1.0, 1.9, 0.12, x, 12.2, z, ry=ry)
        B(p, "bronze", 0.28, 0.5, 0.16, x * 1.04, 12.0, z * 1.04, ry=ry)
    B(p, "paper_warm", 3.4, 0.36, 3.4, 0, 13.3, 0, bevel=0.04)
    p.add(cone(2.35, 4.4, 4), "roof", x=0, y=15.7, z=0, ry=math.pi / 4, bevel=0.03)
    B(p, "bronze", 0.08, 1.2, 0.08, 0, 18.4, 0)
    B(p, "bronze", 0.55, 0.08, 0.08, 0, 18.55, 0)
    C(p, "window_glow", 0.46, 0.46, 0.08, 14, 0, 10.2, 1.5, rx=math.pi / 2)
    return p.build()


def build_distant_houses():
    p = Prop("distantHouses")
    specs = [(-10.4, 4.4, 3.1, 2.6), (-6.4, 3.6, 2.6, 3.2), (-2.9, 5.0, 3.4, 2.8),
             (0.9, 3.4, 3.0, 2.2), (4.6, 4.6, 3.3, 2.8), (8.6, 3.8, 3.2, 2.5), (11.8, 4.0, 2.4, 2.4)]
    for idx, (x, w, h, d) in enumerate(specs):
        wall = "wall" if idx % 2 == 0 else "wall_dark"
        B(p, wall, w, h, d, x, h / 2, 0, bevel=0.04)
        p.add(cone(max(w, d) * 0.72, 1.5, 4), "roof", x=x, y=h + 0.75, z=0, ry=math.pi / 4, bevel=0.02)
        for wx in (-1, 1):
            for wy in range(2):
                if (idx + wy + abs(wx)) % 3 == 0:
                    continue
                B(p, "window_glow", 0.34, 0.5, 0.08, x + wx * (w * 0.24), 1.3 + wy * 1.15 + h * 0.12, d / 2 + 0.02)
    return p.build()


# ------------------------------------------------------------ cabina props

def build_projector():
    p = Prop("projector")
    B(p, "dark", 1.34, 0.2, 1.1, 0, 0.1, 0, bevel=0.03)
    for sx in (-0.5, 0.5):
        for sz in (-0.4, 0.4):
            C(p, "brass", 0.07, 0.09, 0.18, 6, sx, 0.09, sz)
    B(p, "ink_wood", 1.22, 0.86, 0.96, 0, 0.63, 0, bevel=0.04)
    B(p, "dark", 1.06, 0.5, 0.08, 0, 0.66, 0.49, bevel=0.02)
    B(p, "brass", 0.2, 0.08, 0.03, 0, 0.7, 0.54)
    B(p, "dark", 1.18, 0.46, 0.86, 0, 1.3, 0, bevel=0.04)
    B(p, "brass", 1.24, 0.08, 0.92, 0, 1.56, 0, bevel=0.02)
    # Lanterna dietro e caminetto.
    B(p, "brass", 0.78, 0.74, 0.52, 0, 1.36, -0.42, bevel=0.04)
    for i in range(4):
        B(p, "dark", 0.06, 0.5, 0.05, -0.24 + i * 0.16, 1.36, -0.69)
    C(p, "dark", 0.1, 0.12, 0.42, 8, 0.26, 1.9, -0.42)
    C(p, "brass", 0.14, 0.1, 0.12, 8, 0.26, 2.14, -0.42)
    # Obiettivo verso +z (rx=PI/2 ruota l'asse del cilindro da Y a Z).
    C(p, "dark", 0.15, 0.2, 0.48, 10, 0, 1.32, 0.66, rx=math.pi / 2)
    C(p, "brass", 0.19, 0.19, 0.08, 10, 0, 1.32, 0.62, rx=math.pi / 2)
    C(p, "glass_warm", 0.12, 0.12, 0.04, 10, 0, 1.32, 0.92, rx=math.pi / 2)
    TG(p, "brass", 0.2, 0.03, 0.68, 1.05, 0.2, seg=14, sides=6, ry=math.pi / 2)
    B(p, "brass", 0.06, 0.06, 0.2, 0.68, 1.05, 0.2)
    # Due bobine in alto (dischi orizzontali).
    for x, y, r in ((-0.36, 2.02, 0.42), (0.38, 1.98, 0.38)):
        C(p, "dark", r, r, 0.05, 16, x, y - 0.04, 0)
        C(p, "film", r * 0.74, r * 0.74, 0.07, 14, x, y - 0.04, 0)
        C(p, "brass", 0.11, 0.11, 0.1, 8, x, y - 0.04, 0)
        TG(p, "brass", r, 0.025, x, y - 0.04, 0, seg=16, sides=5)
        B(p, "dark", 0.05, 0.36, 0.05, x, y - 0.28, 0)
    B(p, "film", 0.62, 0.035, 0.08, 0.08, 1.73, 0.05)
    return p.build()


def build_reel_cabinet():
    p = Prop("reelCabinet")
    B(p, "wood_dark", 3.0, 2.6, 0.14, 0, 1.3, -0.4)
    B(p, "wood_dark", 0.12, 2.6, 0.86, -1.44, 1.3, 0)
    B(p, "wood_dark", 0.12, 2.6, 0.86, 1.44, 1.3, 0)
    B(p, "wood", 3.0, 0.14, 0.9, 0, 2.62, 0, bevel=0.02)
    B(p, "wood_dark", 3.0, 0.24, 0.9, 0, 0.12, 0)
    for y in (0.66, 1.14, 1.62, 2.1):
        B(p, "wood", 2.8, 0.07, 0.84, 0, y, 0)
    for row, y in enumerate((0.36, 0.86, 1.34, 1.82, 2.34)):
        for i in range(7):
            x = -1.2 + i * 0.4
            if (i + row) % 4 == 0:
                B(p, "accent" if (i == 2 and row == 4) else "tin", 0.3, 0.26, 0.5, x, y + 0.13, 0.02)
            elif (i + row) % 3 == 0:
                B(p, "accent", 0.26, 0.32, 0.26, x, y + 0.16, 0.04)
            else:
                C(p, "film", 0.16, 0.16, 0.18, 10, x, y + 0.2, 0.02, rx=math.pi / 2)
                TG(p, "tin" if i % 2 else "brass", 0.17, 0.025, x, y + 0.2, 0.11, seg=12, sides=5, rx=math.pi / 2)
    for sx in (-1, 1):
        S(p, "brass", 0.055, sx * 0.74, 1.4, 0.46)
    B(p, "accent", 0.42, 0.14, 0.03, -0.85, 2.36, 0.46)
    B(p, "dark", 0.5, 0.2, 0.06, 0.3, 0.3, 0.44)
    return p.build()


def build_film_reel():
    p = Prop("filmReel")
    C(p, "tin", 0.42, 0.42, 0.025, 18, 0, 0.04, 0)
    C(p, "film", 0.33, 0.33, 0.055, 16, 0, 0.08, 0)
    C(p, "brass", 0.1, 0.1, 0.11, 10, 0, 0.09, 0)
    C(p, "tin", 0.42, 0.42, 0.025, 18, 0, 0.14, 0)
    for i in range(3):
        a = i / 3 * TAU
        B(p, "dark", 0.14, 0.02, 0.1, math.cos(a) * 0.24, 0.16, math.sin(a) * 0.24, ry=-a)
    B(p, "film", 0.5, 0.012, 0.07, 0.36, 0.03, 0.1, ry=0.35)
    B(p, "accent", 0.16, 0.026, 0.05, -0.24, 0.162, 0.22, ry=0.5)
    return p.build()


def build_booth_window():
    p = Prop("boothWindow")
    B(p, "wood_dark", 1.7, 0.14, 0.16, 0, 0.68, 0)
    B(p, "wood_dark", 1.7, 0.14, 0.16, 0, -0.68, 0)
    B(p, "wood_dark", 0.14, 1.5, 0.16, -0.78, 0, 0)
    B(p, "wood_dark", 0.14, 1.5, 0.16, 0.78, 0, 0)
    B(p, "glass_warm", 1.42, 1.22, 0.06, 0, 0, 0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            B(p, "brass", 0.14, 0.14, 0.18, sx * 0.78, sy * 0.68, 0.02)
    B(p, "wood_dark", 0.05, 1.22, 0.05, 0, 0, 0.04)
    return p.build()


def build_desk_lamp():
    p = Prop("deskLamp")
    B(p, "ink_wood", 2.1, 0.08, 1.0, 0, 0.8, 0, bevel=0.02)
    B(p, "wood_dark", 1.86, 0.2, 0.84, 0, 0.68, 0, bevel=0.02)
    B(p, "ink_wood", 0.6, 0.16, 0.04, 0, 0.68, 0.44)
    S(p, "brass", 0.045, 0, 0.68, 0.47)
    for sx in (-0.92, 0.92):
        for sz in (-0.4, 0.4):
            B(p, "wood_dark", 0.1, 0.72, 0.1, sx, 0.36, sz)
    C(p, "brass", 0.2, 0.24, 0.07, 10, -0.62, 0.88, -0.1)
    C(p, "brass", 0.035, 0.045, 0.5, 6, -0.62, 1.14, -0.1)
    TB(p, "brass", [(-0.62, 1.36, -0.1), (-0.46, 1.54, 0.06)], 0.03, 5)
    p.add(cone(0.28, 0.24, 10), "green_shade", x=-0.42, y=1.48, z=0.1, rx=0.35, rz=-0.25)
    S(p, "bulb_glow", 0.075, -0.4, 1.39, 0.1)
    B(p, "wood_dark", 0.44, 0.56, 0.05, 0.34, 1.14, -0.02, rx=-0.14, bevel=0.015)
    B(p, "paper", 0.34, 0.44, 0.02, 0.34, 1.15, 0.02, rx=-0.14)
    B(p, "film", 0.16, 0.2, 0.01, 0.34, 1.17, 0.04, rx=-0.14)
    B(p, "wood_dark", 0.06, 0.04, 0.22, 0.34, 0.86, -0.1)
    C(p, "foliage", 0.05, 0.06, 0.16, 7, 0.78, 0.92, -0.18)
    C(p, "dark", 0.035, 0.035, 0.07, 7, 0.78, 1.035, -0.18)
    B(p, "paper", 0.44, 0.015, 0.32, 0.1, 0.85, 0.2, ry=0.25)
    B(p, "paper", 0.35, 0.012, 0.26, -0.22, 0.86, 0.26, ry=-0.2)
    return p.build()


# ------------------------------------------------------------ sala props

def build_screen_frame():
    p = Prop("screenFrame")
    B(p, "wood_dark", 9.6, 5.4, 0.12, 0, 4.05, -0.2)
    B(p, "screen_glow", 9.24, 5.04, 0.06, 0, 4.05, -0.12)
    B(p, "brass", 9.7, 0.18, 0.26, 0, 6.82, -0.1)
    B(p, "brass", 9.7, 0.18, 0.26, 0, 1.28, -0.1)
    for sx in (-1, 1):
        for i in range(5):
            B(p, "velvet" if i % 2 == 0 else "velvet_dark", 0.42, 6.1, 0.34,
              sx * (4.78 + i * 0.42), 3.92, 0.22 + (i % 2) * 0.06, bevel=0.04)
        B(p, "velvet", 0.86, 6.2, 0.4, sx * 5.85, 3.92, 0.24, bevel=0.05)
        B(p, "gold", 0.22, 6.3, 0.08, sx * 4.68, 3.95, 0.52)
    B(p, "velvet", 11.9, 0.78, 0.46, 0, 6.98, 0.2, bevel=0.05)
    for i in range(8):
        x = -5.2 + i * 1.49
        p.add(sphere(0.36, 10, 6), "velvet_dark", x=x, y=6.5, z=0.34, sx=1.6, sy=0.72, sz=0.5)
    B(p, "gold", 12.0, 0.16, 0.56, 0, 7.36, 0.22)
    B(p, "gold", 12.0, 0.12, 0.56, 0, 6.6, 0.46)
    return p.build()


def build_piano():
    p = Prop("piano")
    B(p, "ink_wood", 1.9, 0.98, 0.66, 0, 0.52, -0.12, bevel=0.04)
    B(p, "wood_light", 1.86, 0.54, 0.38, 0, 1.26, -0.28, bevel=0.04)
    B(p, "ink_wood", 2.0, 0.1, 0.78, 0, 1.55, -0.18, bevel=0.03)
    B(p, "ink_wood", 1.76, 0.12, 0.42, 0, 0.9, 0.34, bevel=0.02)
    for i in range(18):
        B(p, "white", 0.08, 0.035, 0.28, -0.68 + i * 0.08, 0.975, 0.42)
    for i in range(12):
        if i % 7 in (2, 6):
            continue
        B(p, "dark", 0.05, 0.04, 0.17, -0.64 + i * 0.12, 1.0, 0.37)
    B(p, "ink_wood", 1.8, 0.08, 0.14, 0, 0.87, 0.56)
    B(p, "ink_wood", 0.9, 0.42, 0.04, 0, 1.32, 0.0, rx=-0.22)
    B(p, "paper", 0.62, 0.28, 0.02, 0, 1.34, 0.04, rx=-0.22)
    for sx in (-1, 1):
        B(p, "brass", 0.08, 0.34, 0.06, sx * 0.78, 1.68, -0.08)
        S(p, "bulb_glow", 0.07, sx * 0.78, 1.9, -0.08)
    B(p, "brass", 0.72, 0.1, 0.22, 0, 0.12, 0.32)
    for x in (-0.16, 0, 0.16):
        B(p, "brass", 0.09, 0.04, 0.2, x, 0.09, 0.46)
    B(p, "wood_light", 0.76, 0.09, 0.42, 0, 0.56, 0.92, bevel=0.03)
    for sx in (-0.3, 0.3):
        for sz in (0.82, 1.02):
            B(p, "ink_wood", 0.07, 0.54, 0.07, sx, 0.29, sz)
    return p.build()


def build_seat_row():
    p = Prop("seatRow")
    for x in (-0.8, 0, 0.8):
        B(p, "velvet", 0.62, 0.16, 0.6, x, 0.56, 0.06, bevel=0.06)
        B(p, "velvet_dark", 0.62, 0.16, 0.56, x, 0.47, 0.08, bevel=0.05)
        B(p, "velvet", 0.62, 0.74, 0.16, x, 0.96, -0.3, rx=-0.12, bevel=0.06)
        B(p, "velvet_dark", 0.54, 0.5, 0.06, x, 1.0, -0.39, rx=-0.12, bevel=0.03)
    B(p, "ink_wood", 2.42, 0.34, 0.72, 0, 0.24, -0.02, bevel=0.03)
    B(p, "ink_wood", 2.46, 0.1, 0.86, 0, 0.08, 0, bevel=0.02)
    for x in (-1.2, -0.4, 0.4, 1.2):
        B(p, "ink_wood", 0.09, 0.62, 0.62, x, 0.68, 0, bevel=0.02)
        B(p, "ink_wood", 0.13, 0.07, 0.72, x, 0.99, 0, bevel=0.02)
        S(p, "brass", 0.035, x, 0.88, 0.34)
    return p.build()


def build_wall_clock():
    p = Prop("wallClock")
    # Orologio nel piano XY (game frame), rivolto verso +z.
    p.add(torus(0.44, 0.06, 20, 7), "ink_wood", x=0, y=0, z=0, rx=math.pi / 2)
    p.add(torus(0.36, 0.02, 20, 5), "brass", x=0, y=0, z=0.04, rx=math.pi / 2)
    C(p, "paper", 0.39, 0.39, 0.06, 20, 0, 0, 0, rx=math.pi / 2)
    for i in range(12):
        a = i / 12 * TAU
        B(p, "dark", 0.035 if i % 3 == 0 else 0.02, 0.1 if i % 3 == 0 else 0.06, 0.02,
          math.sin(a) * 0.31, math.cos(a) * 0.31, 0.05, rz=-a)
    B(p, "dark", 0.035, 0.2, 0.025, 0.05, 0.09, 0.07, rz=-0.5)
    B(p, "dark", 0.028, 0.29, 0.025, 0.02, 0.13, 0.075, rz=-0.15)
    S(p, "brass", 0.045, 0, 0, 0.09)
    return p.build()


def build_crate():
    p = Prop("crate")
    B(p, "wood_light", 0.92, 0.6, 0.62, 0, 0.32, 0, bevel=0.02)
    for y in (0.06, 0.32, 0.58):
        B(p, "wood_light", 0.96, 0.07, 0.66, 0, y, 0, bevel=0.01)
    for sx in (-0.42, 0.42):
        for sz in (-0.27, 0.27):
            B(p, "iron", 0.08, 0.62, 0.08, sx, 0.32, sz)
    B(p, "wood_dark", 0.6, 0.06, 0.4, 0, 0.65, 0, ry=0.2)
    C(p, "tin", 0.2, 0.2, 0.1, 12, 0.14, 0.7, 0.05)
    return p.build()


# ------------------------------------------------------------ characters

CHAR_IDS = ["ada", "ettore", "nino", "pia", "mimo"]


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


def add_face(p, jaw=1.0):
    p.add(cyl(0.082, 0.1, 0.2, 12), "skin", x=0, y=-0.1, z=-0.01)
    prof = [(0.0, -0.165), (0.058, -0.158), (0.098, -0.132), (0.124 * jaw, -0.092),
            (0.144 * jaw, -0.035), (0.158, 0.03), (0.168, 0.09), (0.164, 0.15),
            (0.14, 0.208), (0.094, 0.252), (0.045, 0.27), (0.0, 0.274)]
    p.add(lathe(prof, 18), "skin", x=0, y=0, z=0, sz=0.92)
    for sx in (-1, 1):
        p.add(sphere(0.05, 10, 7), "skin", x=sx * 0.168, y=0.025, z=-0.012, sx=0.34, sy=1.0, sz=0.68)
        p.add(sphere(0.033, 12, 8), "eye_white", x=sx * 0.062, y=0.05, z=0.142, sx=1.02, sy=0.72, sz=0.42)
        p.add(sphere(0.0175, 10, 7), "iris", x=sx * 0.062, y=0.05, z=0.16, sx=1.0, sy=1.0, sz=0.45)
        p.add(sphere(0.005, 6, 5), "eye_white", x=sx * 0.056, y=0.057, z=0.168)
        p.add(tube([(sx * 0.026, 0.076, 0.151), (sx * 0.064, 0.09, 0.156), (sx * 0.1, 0.07, 0.141)], 0.0065, 5), "hair")
        p.add(tube([(sx * 0.024, 0.108, 0.156), (sx * 0.064, 0.119, 0.158), (sx * 0.104, 0.108, 0.144)],
                   lambda t: 0.0085 * (1 - t * 0.55), 5), "hair")
    p.add(tube([(0, 0.07, 0.152), (0, 0.02, 0.176), (0, -0.018, 0.183), (0, -0.034, 0.164)],
               lambda t: 0.013 + 0.012 * math.sin(t * math.pi * 0.85), 7), "skin")
    for sx in (-1, 1):
        p.add(sphere(0.014, 7, 5), "skin", x=sx * 0.019, y=-0.034, z=0.162, sx=0.85, sy=0.7, sz=0.75)
    p.add(tube([(-0.04, -0.074, 0.15), (-0.018, -0.066, 0.164), (0, -0.07, 0.167),
                (0.018, -0.066, 0.164), (0.04, -0.074, 0.15)], 0.0085, 6), "lip")
    p.add(tube([(-0.03, -0.086, 0.154), (0, -0.092, 0.164), (0.03, -0.086, 0.154)],
               lambda t: 0.009 + 0.004 * math.sin(t * math.pi), 6), "lip")


def add_glasses(p, y=0.05, z=0.185):
    for sx in (-1, 1):
        p.add(torus(0.05, 0.008, 16, 5), "dark", x=sx * 0.064, y=y, z=z, rx=math.pi / 2, sx=1.05)
        p.add(tube([(sx * 0.112, y + 0.005, z - 0.005), (sx * 0.165, y + 0.01, z - 0.05), (sx * 0.18, y + 0.005, z - 0.16)], 0.006, 4), "dark")
    p.add(tube([(-0.022, y + 0.012, z + 0.003), (0, y + 0.018, z + 0.007), (0.022, y + 0.012, z + 0.003)], 0.006, 4), "dark")


def _head_builder(cid):
    def build():
        p = Prop(f"char-{cid}-head")
        add_face(p, jaw={"ettore": 1.04, "pia": 0.95, "mimo": 0.97}.get(cid, 1.0))
        p.add(sphere(0.2, 18, 10), "hair", x=0, y=0.165, z=-0.052, sx=0.99, sy=1.0, sz=0.98)
        for sx in (-1, 1):
            hair_lock(p, [(sx * 0.165, 0.17, 0.02), (sx * 0.185, 0.06, 0.035), (sx * 0.175, -0.05, 0.025)], 0.04, 0.014)
        if cid == "ada":
            hair_lock(p, [(0.04, 0.275, 0.1), (0.09, 0.21, 0.15), (0.135, 0.11, 0.115)], 0.042, 0.012)
            hair_lock(p, [(-0.04, 0.275, 0.105), (-0.09, 0.21, 0.15), (-0.135, 0.115, 0.115)], 0.04, 0.012)
            # Treccia laterale con nastro color rame.
            hair_lock(p, [(0.11, 0.06, -0.06), (0.16, -0.16, -0.03), (0.17, -0.42, 0.02), (0.15, -0.62, 0.03)], 0.055, 0.018, 8)
            p.add(torus(0.035, 0.012, 12, 5), "accent", x=0.15, y=-0.54, z=0.035, rx=0.2)
            p.add(sphere(0.04, 8, 6), "accent", x=0.15, y=-0.6, z=0.03)
        elif cid == "ettore":
            # Capelli grigi radi, baffi, occhiali rotondi.
            hair_lock(p, [(0.05, 0.27, 0.1), (0.09, 0.22, 0.14), (0.125, 0.13, 0.12)], 0.03, 0.012)
            hair_lock(p, [(0.0, -0.045, 0.165), (0.045, -0.055, 0.16), (0.085, -0.08, 0.14)], 0.016, 0.007)
            hair_lock(p, [(0.0, -0.045, 0.165), (-0.045, -0.055, 0.16), (-0.085, -0.08, 0.14)], 0.016, 0.007)
            add_glasses(p, 0.048, 0.19)
        elif cid == "nino":
            # Coppola da meccanico e ciuffi scuri.
            p.add(cyl(0.185, 0.2, 0.09, 10), "pants", x=0.01, y=0.245, z=0.02, rx=0.08)
            B(p, "pants", 0.26, 0.035, 0.22, 0.02, 0.232, 0.18, rx=0.1)
            hair_lock(p, [(0.09, 0.2, 0.12), (0.14, 0.14, 0.11), (0.15, 0.05, 0.08)], 0.03, 0.012)
            hair_lock(p, [(-0.09, 0.2, 0.12), (-0.14, 0.14, 0.11), (-0.15, 0.05, 0.08)], 0.03, 0.012)
        elif cid == "pia":
            # Chignon grigio, spillone e occhiali.
            p.add(sphere(0.115, 14, 9), "hair", x=0.01, y=0.3, z=-0.095, sx=1.0, sy=0.82, sz=1.0)
            p.add(torus(0.07, 0.022, 14, 6), "hair", x=0.01, y=0.29, z=-0.095, rx=0.45)
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.11, 0.26, 0.05), (sx * 0.155, 0.14, 0.07), (sx * 0.14, 0.02, 0.06)], 0.035, 0.012)
            hair_lock(p, [(0.0, 0.275, 0.1), (0.055, 0.235, 0.135), (0.1, 0.17, 0.12)], 0.032, 0.011)
            p.add(cyl(0.011, 0.011, 0.32, 6), "brass", x=0.12, y=0.27, z=-0.07, rz=0.7)
            p.add(sphere(0.024, 8, 6), "gold_glow", x=0.235, y=0.325, z=-0.07)
            add_glasses(p, 0.05, 0.188)
        elif cid == "mimo":
            # Capelli bianchi laterali, baffi folti, farfallino.
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.13, 0.22, 0.02), (sx * 0.185, 0.09, 0.0), (sx * 0.175, -0.06, -0.01)], 0.045, 0.014)
            hair_lock(p, [(0.01, 0.28, 0.08), (0.04, 0.24, 0.13), (0.08, 0.17, 0.13)], 0.03, 0.012)
            hair_lock(p, [(0.0, -0.048, 0.166), (0.05, -0.058, 0.16), (0.1, -0.085, 0.135)], 0.02, 0.008)
            hair_lock(p, [(0.0, -0.048, 0.166), (-0.05, -0.058, 0.16), (-0.1, -0.085, 0.135)], 0.02, 0.008)
        return p.build()
    return build


def _torso_builder(cid):
    def build():
        p = Prop(f"char-{cid}-torso")
        # Base: camicia e giacca.
        p.add(cyl(0.24, 0.32, 0.62, 12), "cloth", x=0, y=1.05, z=0)
        p.add(box(0.48, 0.52, 0.29), "cloth2", x=0, y=1.09, z=0, bevel=0.05)
        p.add(sphere(0.27, 12, 8), "cloth2", x=0, y=1.27, z=0, sx=1.15, sy=0.55, sz=0.85)
        p.add(torus(0.13, 0.035, 14, 6), "cloth2", x=0, y=1.38, z=0)
        p.add(cyl(0.3, 0.33, 0.09, 12), "pants", x=0, y=0.78, z=0)
        for sx, rz in ((-1, 0.55), (1, -0.55)):
            p.add(box(0.2, 0.03, 0.05), "cloth", x=sx * 0.08, y=1.33, z=0.14, rz=rz, bevel=0.005)
        if cid == "ada":
            # Gonna a pieghe e cardigan color ruggine.
            p.add(lathe([(0.31, 0.42), (0.42, 0.74), (0.34, 0.96)], 12), "pants", x=0, y=0, z=0)
            for sx, rz in ((-1, 0.25), (1, -0.25)):
                p.add(box(0.14, 0.5, 0.04), "cloth2", x=sx * 0.12, y=1.1, z=0.16, rz=rz, bevel=0.01)
            p.add(box(0.09, 0.09, 0.04), "accent", x=0.08, y=1.12, z=0.18, bevel=0.01)
            p.add(tube([(0.08, 1.08, 0.18), (0.14, 0.94, 0.21), (0.12, 0.82, 0.2)], 0.014, 5), "accent")
            p.add(lathe([(0.29, 0.4), (0.4, 0.42)], 12), "cloth2", x=0, y=0, z=0)
        elif cid == "ettore":
            # Gilet con bottoni e catenella dell'orologio.
            p.add(box(0.4, 0.56, 0.06), "cloth", x=0, y=1.06, z=0.15, bevel=0.03)
            for y in (0.9, 1.04, 1.18):
                p.add(sphere(0.022, 8, 6), "brass", x=0, y=y, z=0.19)
            p.add(tube([(0.02, 1.02, 0.2), (0.14, 0.96, 0.19), (0.2, 1.0, 0.12)], 0.008, 4), "brass")
            p.add(box(0.1, 0.12, 0.03), "brass", x=0.2, y=0.98, z=0.13)
            p.add(box(0.06, 0.2, 0.02), "white", x=-0.1, y=1.32, z=0.17, rz=0.3)
        elif cid == "nino":
            # Salopette da meccanico.
            p.add(box(0.36, 0.42, 0.05), "pants", x=0, y=1.02, z=0.16, bevel=0.02)
            p.add(box(0.32, 0.22, 0.04), "pants", x=0, y=1.24, z=0.15, bevel=0.02)
            for sx in (-1, 1):
                p.add(box(0.075, 0.36, 0.035), "pants", x=sx * 0.14, y=1.27, z=0.155, rz=-sx * 0.12, bevel=0.01)
                p.add(sphere(0.024, 8, 6), "brass", x=sx * 0.14, y=1.13, z=0.19)
            p.add(box(0.14, 0.12, 0.03), "cloth2", x=-0.06, y=1.02, z=0.2)
        elif cid == "pia":
            # Abito scuro con scialle chiaro e spilla.
            p.add(lathe([(0.3, 0.3), (0.46, 0.72), (0.34, 0.98)], 12), "cloth", x=0, y=0, z=0)
            p.add(lathe([(0.28, 1.24), (0.4, 1.36), (0.3, 1.44)], 12), "cloth2", x=0, y=0, z=0)
            for sx in (-1, 1):
                p.add(box(0.16, 0.6, 0.05), "cloth2", x=sx * 0.15, y=1.08, z=0.145, rz=-sx * 0.2, bevel=0.015)
            p.add(sphere(0.045, 8, 6), "gold_glow", x=0, y=1.3, z=0.26)
            p.add(torus(0.06, 0.015, 12, 5), "brass", x=0, y=1.3, z=0.26, rx=0.2)
        elif cid == "mimo":
            # Cardigan con tasche e farfallino.
            for sx in (-1, 1):
                p.add(box(0.12, 0.5, 0.04), "cloth", x=sx * 0.12, y=1.08, z=0.155, rz=-sx * 0.2, bevel=0.01)
                p.add(box(0.11, 0.1, 0.03), "cloth2", x=sx * 0.14, y=0.88, z=0.17, bevel=0.01)
            p.add(box(0.12, 0.05, 0.035), "accent", x=0, y=1.36, z=0.165, rz=0.5)
            p.add(box(0.12, 0.05, 0.035), "accent", x=0, y=1.36, z=0.165, rz=-0.5)
            p.add(sphere(0.03, 8, 6), "accent", x=0, y=1.36, z=0.175)
            p.add(box(0.035, 0.4, 0.025), "cloth2", x=0, y=1.1, z=0.165)
            for y in (0.96, 1.08, 1.2):
                p.add(sphere(0.02, 7, 5), "brass", x=0, y=y, z=0.19)
        return p.build()
    return build


def _arm_builder(cid):
    def build():
        p = Prop(f"char-{cid}-arm")
        p.add(sphere(0.096, 14, 10), "cloth2" if cid in ("ada", "pia") else "cloth", x=0, y=-0.02, z=0, sy=0.9)
        p.add(cyl(0.09, 0.07, 0.36, 14), "cloth2" if cid in ("ada", "pia") else "cloth", x=0, y=-0.2, z=0)
        p.add(torus(0.082, 0.015, 14, 5), "cloth", x=0.006, y=-0.17, z=0, rz=0.12)
        p.add(sphere(0.072, 12, 9), "cloth", x=0, y=-0.39, z=0)
        p.add(cyl(0.066, 0.054, 0.2, 12), "cloth", x=0, y=-0.48, z=0)
        p.add(torus(0.06, 0.017, 14, 6), "cloth", x=0, y=-0.575, z=0)
        if cid == "ada":
            p.add(torus(0.062, 0.012, 12, 5), "brass", x=0, y=-0.56, z=0)
            p.add(box(0.08, 0.025, 0.03), "cloth", x=0, y=-0.52, z=0.07, rz=0.1)
        elif cid == "nino":
            # Maniche rimboccate: avambraccio scoperto.
            p.add(cyl(0.06, 0.055, 0.24, 12), "skin", x=0, y=-0.48, z=0)
            p.add(torus(0.066, 0.02, 14, 6), "pants", x=0, y=-0.37, z=0)
        elif cid == "pia":
            p.add(torus(0.062, 0.012, 12, 5), "brass", x=0, y=-0.56, z=0)
        elif cid == "mimo":
            p.add(torus(0.06, 0.016, 14, 6), "cloth2", x=0, y=-0.56, z=0)
        elif cid == "ettore":
            p.add(torus(0.062, 0.014, 14, 6), "white", x=0, y=-0.56, z=0)
        p.add(cyl(0.046, 0.052, 0.11, 12), "skin", x=0, y=-0.62, z=0)
        add_hand(p, 0, -0.675, 0.004, s=0.92, mat_name="skin")
        return p.build()
    return build


def _leg_builder(cid):
    def build():
        p = Prop(f"char-{cid}-leg")
        if cid in ("ada", "pia"):
            # Gamba con calza scura e scarpa con fibbia (sotto la gonna).
            p.add(cyl(0.075, 0.06, 0.56, 14), "pants", x=0, y=-0.3, z=0)
            p.add(cyl(0.048, 0.052, 0.12, 12), "skin", x=0, y=-0.64, z=0)
            p.add(box(0.115, 0.075, 0.21), "shoe_dark", x=0, y=-0.725, z=0.03, bevel=0.03)
            p.add(sphere(0.058, 12, 8), "shoe_dark", x=0, y=-0.735, z=0.145, sx=0.98, sy=0.68, sz=1.0)
            p.add(box(0.135, 0.03, 0.3), "dark", x=0, y=-0.776, z=0.035, bevel=0.01)
            p.add(torus(0.05, 0.011, 12, 5), "brass", x=0, y=-0.7, z=0.08, rx=math.pi / 2)
            return p.build()
        p.add(cyl(0.1, 0.075, 0.66, 14), "pants", x=0, y=-0.33, z=0)
        p.add(torus(0.09, 0.014, 14, 5), "pants", x=0.004, y=-0.2, z=0.01, rx=0.1)
        p.add(sphere(0.076, 12, 9), "pants", x=0, y=-0.36, z=0.015, sy=0.9)
        p.add(torus(0.074, 0.014, 14, 5), "pants", x=-0.003, y=-0.52, z=0.01, rx=-0.08)
        p.add(torus(0.08, 0.018, 14, 5), "pants", x=0, y=-0.63, z=0)
        p.add(cyl(0.045, 0.05, 0.09, 12), "skin", x=0, y=-0.68, z=0)
        p.add(box(0.125, 0.08, 0.21), "shoe_dark", x=0, y=-0.725, z=0.03, bevel=0.03)
        p.add(sphere(0.062, 12, 8), "shoe_dark", x=0, y=-0.735, z=0.145, sx=0.98, sy=0.68, sz=1.0)
        p.add(box(0.115, 0.075, 0.08), "shoe_dark", x=0, y=-0.725, z=-0.075, bevel=0.025)
        p.add(box(0.14, 0.032, 0.31), "eye_white", x=0, y=-0.778, z=0.035, bevel=0.01)
        for k in range(3):
            p.add(box(0.07, 0.012, 0.016), "brass", x=0, y=-0.685 - k * 0.018, z=0.06 + k * 0.05)
        return p.build()
    return build


def _char_builders():
    out = []
    for cid in CHAR_IDS:
        out += [_torso_builder(cid), _head_builder(cid), _arm_builder(cid), _leg_builder(cid)]
    return out


LETTERS = [(i, ch) for i, ch in enumerate("AURORA")]

BUILDERS = [
    build_cinema_facade, build_marquee_sign, build_ticket_booth, build_street_lamp,
    build_fountain, build_bicycle, build_poster_board, build_bench, build_plane_tree,
    build_church_tower, build_distant_houses, build_projector, build_reel_cabinet,
    build_film_reel, build_booth_window, build_desk_lamp, build_screen_frame,
    build_piano, build_seat_row, build_wall_clock, build_crate,
] + [_letter_builder(i, ch) for i, ch in LETTERS] + _char_builders()


def bake_ao(ob, ground=True):
    """AO in Cycles (target VERTEX_COLORS) dentro l'attributo 'Col' di shade
    grigio 0.45..1; i materiali restano, il colore è moltiplicato dai vertici
    a runtime. Gli altri oggetti sono nascosti."""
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
        print(f"[aurora-kit] AO bake fallita per {ob.name}: {e}")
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
        bake_ao(ob, ground=not (ob.name.startswith('char-') or ob.name.startswith('letter-')))
    print(f"[aurora-kit] baked AO for {len(obs)} objects", flush=True)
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
    print(f"[aurora-kit] wrote {OUT} ({len(obs)} objects, {total} polygons, {os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()
