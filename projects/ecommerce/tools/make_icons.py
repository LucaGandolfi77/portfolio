#!/usr/bin/env python3
"""Matcha Gacha — generate PWA icons from the Blender chest render (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "blender" / "chests" / "jade-open.webp"
OUT = ROOT / "icons"
OUT.mkdir(parents=True, exist_ok=True)


def rounded_mask(size, radius):
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def make_icon(size):
    scale = 2
    s = size * scale
    bg = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(bg)
    for y in range(s):
        t = y / max(1, s - 1)
        r = int(8 + 12 * t)
        g = int(36 + 44 * t)
        b = int(24 + 24 * t)
        draw.line((0, y, s, y), fill=(r, g, b, 255))
    glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((s * 0.12, s * 0.08, s * 0.88, s * 0.84), fill=(143, 224, 122, 120))
    glow = glow.filter(ImageFilter.GaussianBlur(s * 0.12))
    bg.alpha_composite(glow)
    chest = Image.open(SRC).convert("RGBA")
    target = int(s * 0.82)
    chest.thumbnail((target, target), Image.LANCZOS)
    cx = (s - chest.width) // 2
    cy = (s - chest.height) // 2 + int(s * 0.03)
    bg.alpha_composite(chest, (cx, cy))
    draw = ImageDraw.Draw(bg)
    draw.rounded_rectangle((s * 0.035, s * 0.035, s * 0.965, s * 0.965), radius=s * 0.2,
                           outline=(244, 201, 93, 190), width=max(2, int(s * 0.018)))
    mask = rounded_mask(s, int(s * 0.22))
    bg.putalpha(mask)
    return bg.resize((size, size), Image.LANCZOS)


for size in (192, 512):
    img = make_icon(size)
    path = OUT / f"icon-{size}.png"
    img.save(path, "PNG")
    print("icon", path, path.stat().st_size)
