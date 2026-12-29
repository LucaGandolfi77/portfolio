#!/usr/bin/env python3
"""Generate DUMB//PHONE PWA icons and the Open Graph card from Blender renders.

Usage: python3 projects/dumb-phone/tools/make_icons.py
Requires Pillow (PIL). Inputs: graphics/icon-source.png, graphics/hero.webp.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "graphics" / "icon-source.png"
HERO = ROOT / "graphics" / "hero.webp"
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)


def lerp(a, b, t):
    return int(a + (b - a) * t)


def make_bg(size):
    """Deep navy gradient with cyan and coral light pools."""
    small = 160
    img = Image.new("RGB", (small, small))
    px = img.load()
    for y in range(small):
        for x in range(small):
            u = x / (small - 1)
            t = y / (small - 1)
            r = lerp(8, 20, t) + int(14 * u)
            g = lerp(13, 24, t) + int(10 * u)
            b = lerp(30, 60, t) + int(28 * (1 - u))
            d1 = ((u - 0.25) ** 2 + (t - 0.18) ** 2) ** 0.5
            d2 = ((u - 0.84) ** 2 + (t - 0.78) ** 2) ** 0.5
            d3 = ((u - 0.78) ** 2 + (t - 0.16) ** 2) ** 0.5
            a1 = max(0.0, 1 - d1 / 0.58) ** 2
            a2 = max(0.0, 1 - d2 / 0.60) ** 2
            a3 = max(0.0, 1 - d3 / 0.55) ** 2
            r = min(255, int(r + 30 * a1 + 150 * a2 + 70 * a3))
            g = min(255, int(g + 135 * a1 + 40 * a2 + 60 * a3))
            b = min(255, int(b + 170 * a1 + 90 * a2 + 150 * a3))
            px[x, y] = (r, g, b)
    return img.filter(ImageFilter.GaussianBlur(1.2)).resize((size, size), Image.LANCZOS).convert("RGBA")


def icon(size, height_ratio, glow=True, rounded=True):
    base = make_bg(size)
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
        base.putalpha(mask)
    model = Image.open(SRC).convert("RGBA")
    bbox = model.getbbox()
    if bbox:
        model = model.crop(bbox)
    target_h = int(size * height_ratio)
    target_w = int(model.width * target_h / model.height)
    model = model.resize((target_w, target_h), Image.LANCZOS)

    if glow:
        halo = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        d = ImageDraw.Draw(halo)
        cx, cy = size // 2, int(size * 0.52)
        r = int(size * 0.33)
        d.ellipse((cx - r, cy - int(r * 0.9), cx + r, cy + int(r * 0.9)), fill=(110, 190, 255, 60))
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

    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim)
    inset = max(2, size // 80)
    rd.rounded_rectangle((inset, inset, size - inset - 1, size - inset - 1), radius=int(size * 0.22),
                         outline=(255, 255, 255, 60), width=max(2, size // 160))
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
    # darken the left half for the title
    shade = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    px = shade.load()
    for x in range(width):
        alpha = int(215 * max(0.0, 1 - x / 760))
        for y in range(height):
            px[x, y] = (5, 8, 16, alpha)
    base = Image.alpha_composite(base.convert("RGBA"), shade)

    if HERO.exists():
        hero = Image.open(HERO).convert("RGB")
        # crop the hero to the right portion so the lineup sits on the right
        target_w, target_h = 760, height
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
    draw.text((64, 196), "DUMB//PHONE", font=load_font(64, True), fill=(238, 244, 255))
    draw.rectangle((66, 282, 218, 287), fill=(159, 232, 112))
    draw.text((64, 310), "Classic Feature Phone", font=load_font(31, True), fill=(214, 226, 246))
    draw.text((64, 362), "Five Blender-rendered handsets", font=load_font(21), fill=(160, 178, 209))
    draw.text((64, 392), "Live 3D Device Studio", font=load_font(21), fill=(160, 178, 209))
    draw.text((64, 422), "Offline PWA · No network", font=load_font(21), fill=(160, 178, 209))
    base.convert("RGB").save(OUT / "og-image.png", optimize=True)


icon(192, 0.78).convert("RGB").save(OUT / "icon-192.png", optimize=True)
icon(512, 0.78).convert("RGB").save(OUT / "icon-512.png", optimize=True)
icon(512, 0.66).convert("RGB").save(OUT / "icon-maskable-512.png", optimize=True)
icon(180, 0.76).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
make_og()
print("icons and og-image written to", OUT)
