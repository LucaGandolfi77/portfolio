#!/usr/bin/env python3
"""
CARTA E SALE — EDIZIONE MANGA: inchiostro e screentone.

Trasforma i render di blender/render_manga.py (PNG in blender/manga-raw/)
in tavole e sprite in bianco e nero con:
  - tre toni: carta avorio, retino a puntini a 45°, nero pieno;
  - contorni a inchiostro (Sobel sulla luminanza);
  - grana carta leggerissima;
  - pioggia/fulmine disegnati per il capitolo del temporale.

Uso:
    python3 blender/manga_ink.py                 # tutto
    python3 blender/manga_ink.py --preview f.png # solo un file di prova

Dipende da Pillow + numpy (Python di sistema, non quello di Blender).
"""
from __future__ import annotations

import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
RAW = os.path.join(HERE, "manga-raw")
OUT = os.path.join(ROOT, "public", "manga")
SPRITES_OUT = os.path.join(OUT, "sprites")

PAPER = np.array([0.957, 0.941, 0.894], dtype=np.float32)  # #f4f0e4 avorio
INK = np.array([0.070, 0.070, 0.075], dtype=np.float32)  # #121213 inchiostro

PLATES = [
    "plate-title",
    "plate-bassaMarea",
    "plate-paese",
    "plate-temporale",
    "plate-tavola",
    "plate-ultimaGuardia",
    "plate-insert-barattoli",
    "plate-insert-lente",
    "plate-insert-fortuna",
    "plate-insert-lanterna",
    "plate-ending-archive",
    "plate-ending-release",
    "plate-ending-community",
]

SPRITES = []
for _cid in ("vittoria", "ada", "rina", "elia", "nino", "lia"):
    for _mood in ("neutral", "warm"):
        SPRITES.append(f"sprite-{_cid}-{_mood}")


# --------------------------------------------------------------- helpers

def _box_blur(a: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0:
        return a
    k = radius * 2 + 1
    pad = np.pad(a, ((radius, radius), (radius, radius)), mode="edge")
    c = np.cumsum(pad, axis=0, dtype=np.float32)
    c = np.vstack([np.zeros((1, c.shape[1]), dtype=np.float32), c])
    a0 = (c[k:] - c[:-k]) / k
    c = np.cumsum(a0, axis=1, dtype=np.float32)
    c = np.hstack([np.zeros((c.shape[0], 1), dtype=np.float32), c])
    return (c[:, k:] - c[:, :-k]) / k


def _sobel(lum: np.ndarray) -> np.ndarray:
    p = np.pad(lum, 1, mode="edge")
    gx = (p[0:-2, 2:] + 2 * p[1:-1, 2:] + p[2:, 2:]) - (p[0:-2, 0:-2] + 2 * p[1:-1, 0:-2] + p[2:, 0:-2])
    gy = (p[2:, 0:-2] + 2 * p[2:, 1:-1] + p[2:, 2:]) - (p[0:-2, 0:-2] + 2 * p[0:-2, 1:-1] + p[0:-2, 2:])
    return np.sqrt(gx * gx + gy * gy)


def _smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _halftone_mask(h: int, w: int, density: np.ndarray, period: float = 7.0) -> np.ndarray:
    """Retini a puntini con reticolo ruotato di 45°: i punti crescono con la
    densità (0 = carta, 1 = nero pieno)."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = (xx + yy) * (0.70710678 / period)
    v = (xx - yy) * (0.70710678 / period)
    field = 0.5 + 0.5 * np.cos(2 * np.pi * u) * np.cos(2 * np.pi * v)
    # densità media di nero prodotta dal campo a soglia d: max(0, d - field)
    return np.clip((density - field) * 2.6 + 0.5, 0.0, 1.0)


def _paper_grain(h: int, w: int, seed: int = 7) -> np.ndarray:
    """Grana carta a bassa frequenza (compressa bene dal WebP)."""
    rng = np.random.default_rng(seed)
    coarse = rng.standard_normal((h // 24 + 2, w // 24 + 2)).astype(np.float32)
    coarse_img = Image.fromarray(np.clip(coarse * 40 + 128, 0, 255).astype(np.uint8))
    coarse_img = coarse_img.resize((w, h), Image.Resampling.BICUBIC)
    coarse_img = coarse_img.filter(ImageFilter.GaussianBlur(w / 320))
    return (np.asarray(coarse_img, dtype=np.float32) - 128) / 128 * 0.055


# --------------------------------------------------------------- ink core

def ink_tone(lum: np.ndarray, *, dark: float = 0.25, light: float = 0.82, period: float = 7.0) -> tuple[np.ndarray, np.ndarray]:
    """Da luminanza 0..1 a (inchiostro_nero 0..1, retino 0..1)."""
    sm = _box_blur(lum, 1)
    # curve di contrasto: schiaccia i grigi estremi e allarga i mezzitoni
    norm = _smoothstep(dark - 0.09, light + 0.06, sm)
    # mezzitoni con retino: densità alta dove è scuro
    density = np.clip((1.0 - norm) * 1.15 - 0.12, 0.0, 1.0)
    ink = np.where(sm < dark, 1.0, 0.0).astype(np.float32)
    dots = _halftone_mask(lum.shape[0], lum.shape[1], density, period)
    dots = np.where((sm >= dark) & (sm < light), dots, 0.0).astype(np.float32)
    return ink, dots


def ink_edges(lum: np.ndarray, low: float = 0.085, high: float = 0.26, radius: int = 1) -> np.ndarray:
    sm = _box_blur(lum, radius)
    g = _sobel(sm)
    return _smoothstep(low, high, g)


def apply_ink(lum: np.ndarray, *, dark: float = 0.25, light: float = 0.82, period: float = 7.0,
              edge_low: float = 0.085, edge_high: float = 0.26, edge_radius: int = 1,
              grain: bool = True, seed: int = 7) -> np.ndarray:
    """Restituisce un'immagine RGB float 0..1 in stile manga ink."""
    h, w = lum.shape
    # leggera normalizzazione ai percentili per scene buie o chiare
    lo, hi = np.percentile(lum, [2, 98])
    if hi - lo > 1e-4:
        norm = np.clip((lum - lo) / (hi - lo), 0.0, 1.0)
    else:
        norm = lum
    ink, dots = ink_tone(norm, dark=dark, light=light, period=period)
    edges = ink_edges(norm, edge_low, edge_high, edge_radius)
    # linea d'inchiostro piena; un filo di bianco accanto stacca le figure scure
    black = np.clip(np.maximum(ink, dots * 0.94), 0.0, 1.0)
    black = np.clip(np.maximum(black, edges * 0.96), 0.0, 1.0)
    rgb = PAPER[None, None, :] * (1.0 - black[..., None]) + INK[None, None, :] * black[..., None]
    if grain:
        g = _paper_grain(h, w, seed)[..., None]
        rgb = np.clip(rgb + g * (1.0 - black[..., None]) * 0.7 + g * black[..., None] * 0.22, 0.0, 1.0)
    return rgb


# --------------------------------------------------------------- effects

def _draw_lightning(rgb: np.ndarray, seed: int = 3) -> np.ndarray:
    """Fulmine a zig-zag bianco nel cielo (capitolo del temporale)."""
    h, w = rgb.shape[:2]
    rng = np.random.default_rng(seed)
    pts = [(int(w * 0.66), int(h * 0.03))]
    x, y = pts[0]
    while y < h * 0.42:
        x += int(rng.integers(-26, 27))
        y += int(rng.integers(22, 36))
        pts.append((x, y))
    img = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    d.line(pts, fill=255, width=max(4, w // 260))
    # ramo secondario
    branch = [pts[len(pts) // 2]]
    bx, by = branch[0]
    for _ in range(3):
        bx += int(rng.integers(18, 42))
        by += int(rng.integers(16, 30))
        branch.append((bx, by))
    d.line(branch, fill=220, width=max(2, w // 420))
    mask = np.asarray(img, dtype=np.float32) / 255.0
    glow = np.asarray(img.filter(ImageFilter.GaussianBlur(w / 220)), dtype=np.float32) / 255.0
    # il fulmine scolpisce il cielo scuro: bianco pieno + alone che schiarisce
    rgb = rgb * (1.0 - mask[..., None]) + PAPER[None, None, :] * mask[..., None]
    rgb = np.clip(rgb + glow[..., None] * 0.30, 0.0, 1.0)
    return rgb


def _draw_rain(rgb: np.ndarray, seed: int = 11, strength: float = 0.55) -> np.ndarray:
    h, w = rgb.shape[:2]
    rng = np.random.default_rng(seed)
    img = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    count = int(w * h / 1400)
    for _ in range(count):
        x = int(rng.integers(-60, w + 20))
        y = int(rng.integers(0, h))
        length = int(rng.integers(26, 70))
        d.line([(x, y), (x - int(length * 0.32), y + length)], fill=int(rng.integers(120, 255)), width=2)
    mask = np.asarray(img.filter(ImageFilter.GaussianBlur(0.6)), dtype=np.float32) / 255.0
    lum = rgb.mean(axis=2)
    # pioggia chiara sul nero, inchiostro scuro sulla carta chiara
    light = mask * np.clip(1.0 - lum, 0.0, 1.0) * strength
    dark = mask * np.clip(lum, 0.0, 1.0) * strength * 0.45
    rgb = np.clip(rgb * (1.0 - light[..., None]) + PAPER[None, None, :] * light[..., None], 0.0, 1.0)
    rgb = np.clip(rgb * (1.0 - dark[..., None]) + INK[None, None, :] * dark[..., None], 0.0, 1.0)
    return rgb


def _frame_ink(rgb: np.ndarray, inset: float = 0.0) -> np.ndarray:
    """Cornice a inchiostro sottile e mirino tipografico d'angolo."""
    h, w = rgb.shape[:2]
    m = max(2, int(w * 0.0045))
    inner = max(12, int(w * 0.016))
    rgb = rgb.copy()
    rgb[:inner, :, :] = PAPER
    rgb[-inner:, :, :] = PAPER
    rgb[:, :inner, :] = PAPER
    rgb[:, -inner:, :] = PAPER
    rgb[inner:inner + m, inner:-inner, :] = INK
    rgb[-inner - m:-inner, inner:-inner, :] = INK
    rgb[inner:-inner, inner:inner + m, :] = INK
    rgb[inner:-inner, -inner - m:-inner, :] = INK
    return rgb


# --------------------------------------------------------------- plate

def convert_plate(name: str, raw_path: str | None = None, out_path: str | None = None) -> None:
    raw_path = raw_path or os.path.join(RAW, f"{name}.png")
    out_path = out_path or os.path.join(OUT, f"{name}.webp")
    img = Image.open(raw_path).convert("RGB")
    # Tavole a 1280x720: nitide su desktop e leggere su mobile (~60-250 kB).
    img = img.resize((1280, 720), Image.Resampling.LANCZOS)
    arr = np.asarray(img, dtype=np.float32) / 255.0
    lum = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]
    lum = _box_blur(lum, 2)
    night = (
        name.startswith(("plate-ultimaGuardia", "plate-ending-archive", "plate-ending-community",
                         "plate-insert-lente", "plate-insert-lanterna"))
    )
    if name.startswith("plate-temporale"):
        rgb = apply_ink(lum, dark=0.26, light=0.80, edge_low=0.075, edge_high=0.23, period=8.0, grain=False, seed=21)
        rgb = _draw_lightning(rgb)
        rgb = _draw_rain(rgb, seed=11, strength=0.55)
    elif night:
        # scene notturne: alza i mezzitoni e lascia il cielo in retino scuro
        lift = np.clip(lum, 0.0, 1.0) ** 0.62
        rgb = apply_ink(lift, dark=0.17, light=0.66, edge_low=0.05, edge_high=0.18, period=8.0, grain=False, seed=31)
    else:
        rgb = apply_ink(lum, dark=0.25, light=0.82, edge_low=0.075, edge_high=0.23, period=8.0, grain=False, seed=17)
    rgb = _frame_ink(rgb)
    save_webp(rgb, out_path, quality=62)
    print(f"[carta-manga] wrote {out_path} ({os.path.getsize(out_path)} bytes)", flush=True)


# --------------------------------------------------------------- sprite

def convert_sprite(name: str, raw_path: str | None = None, out_path: str | None = None) -> None:
    raw_path = raw_path or os.path.join(RAW, f"{name}.png")
    out_path = out_path or os.path.join(SPRITES_OUT, f"{name}.webp")
    img = Image.open(raw_path).convert("RGBA")
    w, h = img.size
    arr = np.asarray(img, dtype=np.float32) / 255.0
    alpha = arr[..., 3]
    # ritaglio del bordo trasparente con un margine
    ys, xs = np.where(alpha > 0.06)
    if len(xs) == 0:
        raise RuntimeError(f"empty sprite {name}")
    x0, x1 = max(0, xs.min() - 14), min(w, xs.max() + 15)
    y0, y1 = max(0, ys.min() - 14), min(h, ys.max() + 15)
    arr = arr[y0:y1, x0:x1]
    alpha = arr[..., 3]
    h, w = alpha.shape
    rgb_src = arr[..., :3]
    lum = 0.2126 * rgb_src[..., 0] + 0.7152 * rgb_src[..., 1] + 0.0722 * rgb_src[..., 2]
    # dentro la sagoma: normalizza sulla parte opaca
    solid = alpha > 0.5
    if solid.any():
        lo, hi = np.percentile(lum[solid], [4, 96])
        if hi - lo > 1e-4:
            norm = np.clip((lum - lo) / (hi - lo), 0.0, 1.0)
        else:
            norm = lum
    else:
        norm = lum
    norm = _box_blur(norm, 1)
    ink, dots = ink_tone(norm, dark=0.26, light=0.74, period=5.0)
    edges = ink_edges(norm, 0.08, 0.24, 1)
    # contorno esterno dalla sagoma: dilatazione - sagoma
    a_img = Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8))
    dil = np.asarray(a_img.filter(ImageFilter.MaxFilter(5)), dtype=np.float32) / 255.0
    ero = np.asarray(a_img.filter(ImageFilter.MinFilter(3)), dtype=np.float32) / 255.0
    outline = np.clip(dil - ero, 0.0, 1.0)
    a_fill = np.clip(dil * 1.25, 0.0, 1.0)
    # riempimento carta, nero pieno, retino, contorni
    black = np.clip(np.maximum(ink, dots * 0.93), 0.0, 1.0)
    black = np.clip(np.maximum(black, edges * 0.95), 0.0, 1.0)
    black = np.clip(np.maximum(black, outline), 0.0, 1.0)
    paper = np.array([0.968, 0.953, 0.910], dtype=np.float32)
    rgb = paper[None, None, :] * (1.0 - black[..., None]) + INK[None, None, :] * black[..., None]
    # grana leggerissima
    g = _paper_grain(h, w, 5)[..., None]
    rgb = np.clip(rgb + g * 0.7 * (1.0 - black[..., None]), 0.0, 1.0)
    out = np.concatenate([rgb, a_fill[..., None]], axis=2)
    save_webp(out, out_path, quality=80, alpha=True)
    print(f"[carta-manga] wrote {out_path} ({os.path.getsize(out_path)} bytes)", flush=True)


# --------------------------------------------------------------- io

def save_webp(rgb_or_rgba: np.ndarray, path: str, quality: int = 84, alpha: bool = False) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = np.clip(rgb_or_rgba * 255.0 + 0.5, 0, 255).astype(np.uint8)
    if alpha:
        img = Image.fromarray(data, mode="RGBA")
    else:
        img = Image.fromarray(data, mode="RGB")
    img.save(path, "WEBP", quality=quality, method=6)


def write_manifest() -> None:
    os.makedirs(OUT, exist_ok=True)
    manifest = {
        "edition": "manga-ink",
        "paper": "#f4f0e4",
        "ink": "#121213",
        "plates": {name: f"manga/{name}.webp" for name in PLATES if os.path.exists(os.path.join(OUT, f"{name}.webp"))},
        "sprites": {
            name: f"manga/sprites/{name}.webp"
            for name in SPRITES
            if os.path.exists(os.path.join(SPRITES_OUT, f"{name}.webp"))
        },
    }
    path = os.path.join(OUT, "manifest.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    print(f"[carta-manga] wrote {path}", flush=True)


def main(argv: list[str]) -> None:
    if "--preview" in argv:
        raw = argv[argv.index("--preview") + 1]
        out = os.path.join("/tmp/opencode", "manga-ink-preview.webp")
        convert_plate("preview", raw, out)
        return
    only = argv[argv.index("--only") + 1].split(",") if "--only" in argv else None
    for name in PLATES:
        if only and not any(part in name for part in only):
            continue
        raw = os.path.join(RAW, f"{name}.png")
        if os.path.exists(raw):
            convert_plate(name)
        else:
            print(f"[carta-manga] skip {name} (no raw)", flush=True)
    for name in SPRITES:
        if only and not any(part in name for part in only):
            continue
        raw = os.path.join(RAW, f"{name}.png")
        if os.path.exists(raw):
            convert_sprite(name)
        else:
            print(f"[carta-manga] skip {name} (no raw)", flush=True)
    write_manifest()


if __name__ == "__main__":
    main(sys.argv[1:])
