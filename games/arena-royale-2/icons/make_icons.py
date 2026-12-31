#!/usr/bin/env python3
"""Arena Royale 2 — PWA icons from the Blender-rendered hero (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art" / "icon-hero.png"
OUT = ROOT / "icons"
OUT.mkdir(parents=True, exist_ok=True)


def make_icon(size):
    s = size
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for y in range(s):
        t = y / max(1, s - 1)
        r = int(18 + 8 * (1 - t))
        g = int(28 + 10 * (1 - t))
        b = int(58 + 22 * (1 - t))
        draw.line((0, y, s, y), fill=(r, g, b, 255))
    # storm ring
    glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    pad = int(s * 0.12)
    gd.ellipse((pad, pad, s - pad, s - pad), outline=(255, 105, 80, 235), width=max(4, int(s * 0.035)))
    gd.ellipse((int(s * 0.25), int(s * 0.25), int(s * 0.75), int(s * 0.75)), outline=(94, 224, 255, 150), width=max(2, int(s * 0.015)))
    glow = glow.filter(ImageFilter.GaussianBlur(max(1, s * 0.012)))
    img.alpha_composite(glow)
    draw = ImageDraw.Draw(img)
    pad = int(s * 0.12)
    draw.ellipse((pad, pad, s - pad, s - pad), outline=(255, 125, 95, 255), width=max(3, int(s * 0.03)))
    if SRC.exists():
        hero = Image.open(SRC).convert("RGBA")
        target = int(s * 0.78)
        hero.thumbnail((target, target), Image.LANCZOS)
        img.alpha_composite(hero, ((s - hero.width) // 2, (s - hero.height) // 2 + int(s * 0.03)))
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.2), fill=255)
    img.putalpha(mask)
    return img


for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
    icon = make_icon(size)
    icon.save(OUT / name, "PNG")
    print("generated", name)
