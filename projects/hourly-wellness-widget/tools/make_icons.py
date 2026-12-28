#!/usr/bin/env python3
"""Generate local PWA icons for Hourly Wellness (liquid glass orb).

Usage: python3 projects/hourly-wellness-widget/tools/make_icons.py
Requires Pillow. No external assets.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import math

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)
SS = 4


def lerp(a, b, t):
    return int(round(a + (b - a) * t))


def gradient_bg(size):
    small = 128
    img = Image.new("RGB", (small, small))
    px = img.load()
    for y in range(small):
        for x in range(small):
            u, v = x / (small - 1), y / (small - 1)
            t = min(1.0, max(0.0, (u + v) / 2))
            r = lerp(8, 16, t)
            g = lerp(18, 40, t)
            b = lerp(63, 108, t)
            # violet glow top-right, cyan top-left, mint bottom
            d1 = math.hypot(u - 0.12, v - 0.06)
            d2 = math.hypot(u - 0.88, v - 0.22)
            d3 = math.hypot(u - 0.4, v - 1.0)
            a1 = max(0, 1 - d1 / 0.62) ** 2
            a2 = max(0, 1 - d2 / 0.6) ** 2
            a3 = max(0, 1 - d3 / 0.55) ** 2
            r = min(255, int(r + 22 * a1 + 86 * a2 + 14 * a3))
            g = min(255, int(g + 140 * a1 + 54 * a2 + 120 * a3))
            b = min(255, int(b + 160 * a1 + 150 * a2 + 110 * a3))
            px[x, y] = (r, g, b)
    return img.filter(ImageFilter.GaussianBlur(1.2)).resize((size, size), Image.LANCZOS).convert("RGBA")


def draw_icon(size, scale=1.0, rounded=True, maskable=False):
    W = size * SS
    img = gradient_bg(W)
    d = ImageDraw.Draw(img, "RGBA")
    cx = cy = W / 2
    u = W / 512

    def box(x0, y0, x1, y1):
        return [cx + (x0 - 256) * u * scale, cy + (y0 - 256) * u * scale,
                cx + (x1 - 256) * u * scale, cy + (y1 - 256) * u * scale]

    # soft halo
    halo = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse(box(70, 70, 442, 442), fill=(110, 231, 255, 75))
    img = Image.alpha_composite(img, halo.filter(ImageFilter.GaussianBlur(46 * u * scale)))
    d = ImageDraw.Draw(img, "RGBA")

    # outer subtle ring + gradient progress arc (approximate with segments)
    outer = box(90, 90, 422, 422)
    d.ellipse(outer, outline=(255, 255, 255, 34), width=int(12 * u * scale))
    steps = 72
    for i in range(int(steps * 0.78)):
        t0 = -90 + (i / steps) * 360
        t1 = -90 + ((i + 1) / steps) * 360 + 2
        a0, a1 = math.radians(t0), math.radians(t1)
        r = 166 * u * scale
        x0, y0 = cx + r * math.cos(a0), cy + r * math.sin(a0)
        x1, y1 = cx + r * math.cos(a1), cy + r * math.sin(a1)
        k = i / max(1, steps * 0.78)
        col = (lerp(154, 185, k), lerp(242, 171, k), lerp(255, 255, k), 255) if k < 0.55 else (255, lerp(171, 198, (k - 0.55) / 0.45), lerp(255, 184, (k - 0.55) / 0.45), 255)
        d.line([x0, y0, x1, y1], fill=col, width=int(17 * u * scale))
        rr = 8.5 * u * scale
        d.ellipse([x0 - rr, y0 - rr, x0 + rr, y0 + rr], fill=col)

    # inner glass orb
    orb = box(144, 144, 368, 368)
    d.ellipse(orb, fill=(170, 225, 255, 70), outline=(255, 255, 255, 130), width=int(6 * u * scale))
    # highlight
    d.ellipse(box(176, 168, 262, 232), fill=(255, 255, 255, 70))
    # breath leaf (two merged lobes) + upward arrow
    tri = box(196, 262, 316, 332)
    d.polygon([(tri[0], tri[1]), (tri[2], tri[1]), ((tri[0] + tri[2]) / 2, tri[3])], fill=(174, 220, 255, 235))
    d.ellipse(box(184, 236, 262, 320), fill=(154, 242, 255, 235))
    d.ellipse(box(250, 236, 328, 320), fill=(185, 171, 255, 235))
    d.polygon([(cx, cy - 98 * u * scale), (cx - 20 * u * scale, cy - 78 * u * scale), (cx - 7 * u * scale, cy - 78 * u * scale),
               (cx - 7 * u * scale, cy - 14 * u * scale), (cx + 7 * u * scale, cy - 14 * u * scale), (cx + 7 * u * scale, cy - 78 * u * scale),
               (cx + 20 * u * scale, cy - 78 * u * scale)], fill=(7, 18, 46, 235))

    # accents
    d.ellipse(box(372, 100, 414, 142), fill=(255, 179, 138, 245))
    d.ellipse(box(96, 370, 122, 396), fill=(143, 245, 206, 245))

    if rounded and not maskable:
        mask = Image.new("L", (W, W), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, W - 1, W - 1], radius=int(112 * u), fill=255)
        img.putalpha(mask)
    img = img.resize((size, size), Image.LANCZOS)
    return img


draw_icon(192, scale=0.94).save(OUT / "icon-192.png", optimize=True)
draw_icon(512, scale=0.94).save(OUT / "icon-512.png", optimize=True)
draw_icon(512, scale=0.78, rounded=False, maskable=True).save(OUT / "icon-maskable-512.png", optimize=True)
draw_icon(180, scale=0.94, rounded=False, maskable=True).save(OUT / "apple-touch-icon.png", optimize=True)
print("icons written to", OUT)
