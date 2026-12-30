#!/usr/bin/env python3
"""Generate Payamazadi PWA icons from the Blender Shamseh still (Pillow).

Usage:
  python3 projects/payamazadi/tools/make_icons.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / 'assets' / 'payam'
ICONS = PROJECT / 'icons'
ICONS.mkdir(parents=True, exist_ok=True)


def vertical_gradient(size, top, bottom):
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        px_row = (
            int(top[0] + (bottom[0] - top[0]) * t),
            int(top[1] + (bottom[1] - top[1]) * t),
            int(top[2] + (bottom[2] - top[2]) * t),
        )
        for x in range(size):
            px[x, y] = px_row
    return img


def radial_glow(base, center, radius, color, strength=0.55):
    size = base.size[0]
    glow = Image.new('RGB', (size, size), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = center
    gd.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    glow = glow.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, glow), strength)


def make_icon(art, size, maskable=False):
    S = 1024
    base = vertical_gradient(S, (8, 22, 48), (20, 38, 92))
    base = radial_glow(base, (int(S * 0.2), int(S * 0.14)), int(S * 0.5), (30, 150, 170), 0.6)
    base = radial_glow(base, (int(S * 0.86), int(S * 0.2)), int(S * 0.44), (40, 64, 170), 0.55)
    base = radial_glow(base, (int(S * 0.5), int(S * 0.96)), int(S * 0.44), (220, 150, 50), 0.32)

    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 52
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=220, fill=(255, 255, 255, 20), outline=(238, 202, 120, 90), width=5)
    canvas = Image.alpha_composite(canvas, plate)

    target = int(S * (0.64 if maskable else 0.84))
    ratio = min(target / art.width, target / art.height)
    resized = art.resize((max(1, int(art.width * ratio)), max(1, int(art.height * ratio))), Image.LANCZOS)

    halo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((S * 0.15, S * 0.18, S * 0.85, S * 0.82), fill=(90, 200, 210, 72))
    halo = halo.filter(ImageFilter.GaussianBlur(90))
    canvas = Image.alpha_composite(canvas, halo)

    alpha = resized.getchannel('A')
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shadow.paste((2, 8, 22, 155), (0, 0), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    shifted = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shifted.paste(shadow, (0, 24 if not maskable else 16), shadow)
    canvas = Image.alpha_composite(canvas, shifted)

    x = (S - resized.width) // 2
    y = (S - resized.height) // 2
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    layer.paste(resized, (x, y), resized)
    canvas = Image.alpha_composite(canvas, layer)
    return canvas.resize((size, size), Image.LANCZOS)


def main():
    art = Image.open(ASSETS / 'state-idle.webp').convert('RGBA')
    make_icon(art, 512).save(ICONS / 'icon-512.png', optimize=True)
    make_icon(art, 192).save(ICONS / 'icon-192.png', optimize=True)
    maskable = make_icon(art, 512, maskable=True)
    bg = Image.new('RGB', maskable.size, (8, 22, 48))
    bg.paste(maskable, (0, 0), maskable)
    bg.save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(art, 180)
    bg = Image.new('RGB', apple.size, (8, 22, 48))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)

    og = Image.open(ASSETS / 'og.webp').convert('RGB')
    if og.size != (1200, 630):
        og = og.resize((1200, 630), Image.LANCZOS)
    og.save(ICONS / 'og-image.png', optimize=True)

    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Payamazadi">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#071a30"/>
      <stop offset=".55" stop-color="#123a63"/>
      <stop offset="1" stop-color="#1b2f7a"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffe3a1"/>
      <stop offset="1" stop-color="#e9a93b"/>
    </linearGradient>
    <linearGradient id="teal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ff3ef"/>
      <stop offset="1" stop-color="#2aa7b5"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="url(#gold)" stroke-opacity=".7" stroke-width="1"/>
  <g transform="translate(32 32)">
    <rect x="-15" y="-15" width="30" height="30" rx="4" fill="none" stroke="url(#teal)" stroke-width="2.6"/>
    <rect x="-15" y="-15" width="30" height="30" rx="4" fill="none" stroke="url(#teal)" stroke-width="2.6" transform="rotate(45)"/>
    <circle r="7" fill="none" stroke="url(#gold)" stroke-width="2.2"/>
    <circle r="2.8" fill="#fff7dd"/>
  </g>
  <path d="M14 17h12M14 21h8M38 44h12M42 48h8" stroke="#fff7dd" stroke-width="2" stroke-linecap="round" opacity=".85"/>
</svg>
'''
    (PROJECT / 'icon.svg').write_text(svg)
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
