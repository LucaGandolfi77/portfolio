#!/usr/bin/env python3
"""Generate PWA icons for Walkie Talkie from the Blender-rendered still.

Usage: python3 projects/walkietalkie/tools/make_icons.py
Requires Pillow (PIL). Inputs: assets/walkie/state-listening.webp.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "walkie" / "state-listening.webp"
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)


def make_bg(size):
    """Deep navy/violet/cyan liquid gradient with soft light pools."""
    small = 160
    img = Image.new("RGB", (small, small))
    px = img.load()
    for y in range(small):
        for x in range(small):
            t = y / (small - 1)
            u = x / (small - 1)
            r = int(8 + 24 * u + 28 * t * u + 26 * max(0, t - 0.55))
            g = int(12 + 20 * (1 - t) + 16 * t)
            b = int(42 + 70 * t + 46 * (1 - u))
            # cyan glow top-left, violet glow top-right, coral whisper bottom
            d1 = ((u - 0.22) ** 2 + (t - 0.22) ** 2) ** 0.5
            d2 = ((u - 0.86) ** 2 + (t - 0.28) ** 2) ** 0.5
            d3 = ((u - 0.52) ** 2 + (t - 1.05) ** 2) ** 0.5
            add1 = max(0.0, 1 - d1 / 0.55) ** 2
            add2 = max(0.0, 1 - d2 / 0.58) ** 2
            add3 = max(0.0, 1 - d3 / 0.55) ** 2
            r = min(255, int(r + 18 * add1 + 78 * add2 + 90 * add3))
            g = min(255, int(g + 128 * add1 + 48 * add2 + 24 * add3))
            b = min(255, int(b + 150 * add1 + 140 * add2 + 70 * add3))
            px[x, y] = (r, g, b)
    img = img.filter(ImageFilter.GaussianBlur(1.4)).resize((size, size), Image.LANCZOS)
    return img.convert("RGBA")


def icon(size, model_height_ratio, glow=True):
    base = make_bg(size)
    model = Image.open(SRC).convert("RGBA")
    bbox = model.getbbox()
    if bbox:
        model = model.crop(bbox)
    target_h = int(size * model_height_ratio)
    target_w = int(model.width * target_h / model.height)
    model = model.resize((target_w, target_h), Image.LANCZOS)

    if glow:
        halo = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        d = ImageDraw.Draw(halo)
        cx, cy = size // 2, int(size * 0.52)
        r = int(size * 0.3)
        d.ellipse((cx - r, cy - int(r * 0.9), cx + r, cy + int(r * 0.9)), fill=(110, 231, 255, 70))
        halo = halo.filter(ImageFilter.GaussianBlur(size * 0.07))
        base = Image.alpha_composite(base, halo)

    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - target_w) // 2
    y = (size - target_h) // 2 + int(size * 0.01)
    sh = Image.new("RGBA", model.size, (0, 0, 0, 0))
    sh.paste((0, 0, 0, 150), (0, 0), model.split()[3])
    shadow.paste(sh, (x, y + int(size * 0.035)), sh)
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.028))
    base = Image.alpha_composite(base, shadow)
    base.alpha_composite(model, (x, y))

    # Subtle glass rim
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim)
    inset = max(2, size // 80)
    rd.rounded_rectangle((inset, inset, size - inset - 1, size - inset - 1), radius=int(size * 0.22),
                         outline=(255, 255, 255, 70), width=max(2, size // 160))
    base = Image.alpha_composite(base, rim)
    return base.convert("RGB")


icon(192, 0.78).save(OUT / "icon-192.png", optimize=True)
icon(512, 0.78).save(OUT / "icon-512.png", optimize=True)
icon(512, 0.62).save(OUT / "icon-maskable-512.png", optimize=True)
icon(180, 0.76).save(OUT / "apple-touch-icon.png", optimize=True)
print("icons written to", OUT)
