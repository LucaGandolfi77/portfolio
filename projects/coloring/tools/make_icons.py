#!/usr/bin/env python3
"""Generate Coloring Studio PWA icons and Open Graph card from Blender renders.

Usage: python3 projects/coloring/tools/make_icons.py
Inputs: assets/blender/state-active.webp, assets/blender/hero.webp
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "blender" / "state-active.webp"
HERO = ROOT / "assets" / "blender" / "hero.webp"
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)


def lerp(a, b, t):
    return int(a + (b - a) * t)


def make_bg(size):
    small = 160
    img = Image.new("RGB", (small, small))
    px = img.load()
    for y in range(small):
        for x in range(small):
            u = x / (small - 1)
            t = y / (small - 1)
            r = lerp(8, 20, t) + int(22 * u)
            g = lerp(6, 12, t) + int(10 * u)
            b = lerp(32, 68, t) + int(26 * (1 - u))
            d1 = ((u - 0.22) ** 2 + (t - 0.18) ** 2) ** 0.5
            d2 = ((u - 0.84) ** 2 + (t - 0.78) ** 2) ** 0.5
            d3 = ((u - 0.8) ** 2 + (t - 0.16) ** 2) ** 0.5
            d4 = ((u - 0.12) ** 2 + (t - 0.84) ** 2) ** 0.5
            a1 = max(0.0, 1 - d1 / 0.58) ** 2
            a2 = max(0.0, 1 - d2 / 0.60) ** 2
            a3 = max(0.0, 1 - d3 / 0.55) ** 2
            a4 = max(0.0, 1 - d4 / 0.5) ** 2
            r = min(255, int(r + 35 * a1 + 175 * a2 + 100 * a3 + 150 * a4))
            g = min(255, int(g + 150 * a1 + 45 * a2 + 80 * a3 + 75 * a4))
            b = min(255, int(b + 180 * a1 + 120 * a2 + 170 * a3 + 140 * a4))
            px[x, y] = (r, g, b)
    return img.filter(ImageFilter.GaussianBlur(1.2)).resize((size, size), Image.LANCZOS).convert("RGBA")


def icon(size, ratio=0.82):
    base = make_bg(size)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
    base.putalpha(mask)
    model = Image.open(SRC).convert("RGBA")
    bbox = model.getbbox()
    if bbox:
        model = model.crop(bbox)
    target_h = int(size * ratio)
    target_w = int(model.width * target_h / model.height)
    max_w = int(size * 0.88)
    if target_w > max_w:
        target_w = max_w
        target_h = int(model.height * target_w / model.width)
    model = model.resize((target_w, target_h), Image.LANCZOS)
    halo = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(halo)
    cx, cy = size // 2, int(size * 0.5)
    r = int(size * 0.33)
    d.ellipse((cx - r, cy - int(r * 0.9), cx + r, cy + int(r * 0.9)), fill=(255, 110, 175, 85))
    d.ellipse((cx - int(r * 0.8), cy - int(r * 0.5), cx + int(r * 0.9), cy + int(r * 0.9)), fill=(70, 210, 255, 70))
    halo = halo.filter(ImageFilter.GaussianBlur(size * 0.07))
    base = Image.alpha_composite(base, halo)
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - target_w) // 2
    y = (size - target_h) // 2 + int(size * 0.01)
    sh = Image.new("RGBA", model.size, (0, 0, 0, 0))
    sh.paste((0, 0, 0, 170), (0, 0), model.split()[3])
    shadow.paste(sh, (x, y + int(size * 0.03)), sh)
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.028))
    base = Image.alpha_composite(base, shadow)
    base.alpha_composite(model, (x, y))
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim)
    inset = max(2, size // 80)
    rd.rounded_rectangle((inset, inset, size - inset - 1, size - inset - 1), radius=int(size * 0.22),
                         outline=(255, 255, 255, 70), width=max(2, size // 160))
    base = Image.alpha_composite(base, rim)
    return base


def load_font(size, bold=False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/Library/Fonts/Arial Bold.ttf" if bold else "/Library/Fonts/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def make_og():
    width, height = 1200, 630
    base = make_bg(320).resize((width, height), Image.LANCZOS).convert("RGB")
    shade = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    px = shade.load()
    for x in range(width):
        alpha = int(225 * max(0.0, 1 - x / 780))
        for y in range(height):
            px[x, y] = (5, 6, 24, alpha)
    base = Image.alpha_composite(base.convert("RGBA"), shade)
    if HERO.exists():
        hero = Image.open(HERO).convert("RGB")
        target_w, target_h = 720, height
        src_ratio = target_w / target_h
        hw, hh = hero.size
        crop_w = int(hh * src_ratio)
        if crop_w > hw:
            crop_w = hw
            crop_h = int(crop_w / src_ratio)
            top = max(0, (hh - crop_h) // 2)
            crop = hero.crop((0, top, crop_w, top + crop_h))
        else:
            left = max(0, (hw - crop_w) // 2)
            crop = hero.crop((left, 0, left + crop_w, hh))
        crop = crop.resize((target_w, target_h), Image.LANCZOS)
        mask = Image.new("L", (target_w, target_h), 0)
        mpx = mask.load()
        for x in range(target_w):
            a = int(255 * min(1.0, x / 200))
            for y in range(target_h):
                mpx[x, y] = a
        base.paste(crop, (width - target_w, 0), mask)
    draw = ImageDraw.Draw(base)
    draw.text((64, 146), "COLORING", font=load_font(74, True), fill=(248, 245, 255))
    draw.text((64, 222), "ATELIER", font=load_font(74, True), fill=(255, 143, 181))
    draw.rectangle((66, 320, 238, 325), fill=(79, 216, 255))
    draw.text((64, 348), "72 disegni · palette · pennelli · foto", font=load_font(28, True), fill=(228, 224, 246))
    draw.text((64, 396), "Riempimento, pipetta, arcobaleno, spray, autosave", font=load_font(21), fill=(176, 170, 204))
    draw.text((64, 428), "Color Atelier Mk II in vetro · generato con Blender · offline PWA", font=load_font(21), fill=(176, 170, 204))
    base.convert("RGB").save(OUT / "og-image.png", optimize=True)


if __name__ == "__main__":
    icon(192, 0.84).convert("RGB").save(OUT / "icon-192.png", optimize=True)
    icon(512, 0.84).convert("RGB").save(OUT / "icon-512.png", optimize=True)
    icon(512, 0.7).convert("RGB").save(OUT / "icon-maskable-512.png", optimize=True)
    icon(180, 0.82).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
    make_og()
    print("icons and og-image written to", OUT)
