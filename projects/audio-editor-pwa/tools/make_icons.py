#!/usr/bin/env python3
"""Generate Audio Editor PWA icons from the Blender Audio Prism still (Pillow).

Usage:
  python3 projects/audio-editor-pwa/tools/make_icons.py

Reads assets/audio/state-idle.webp + assets/audio/og.webp and writes
icons/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png,
icons/og-image.png and icon.svg.
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / 'assets' / 'audio'
ICONS = PROJECT / 'icons'
ICONS.mkdir(parents=True, exist_ok=True)


def vertical_gradient(size, top, bottom):
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(top[0] + (bottom[0] - top[0]) * t)
        g = int(top[1] + (bottom[1] - top[1]) * t)
        b = int(top[2] + (bottom[2] - top[2]) * t)
        for x in range(size):
            px[x, y] = (r, g, b)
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
    base = vertical_gradient(S, (10, 18, 48), (36, 26, 92))
    base = radial_glow(base, (int(S * 0.18), int(S * 0.12)), int(S * 0.52), (28, 150, 220), 0.55)
    base = radial_glow(base, (int(S * 0.88), int(S * 0.22)), int(S * 0.44), (118, 78, 232), 0.5)
    base = radial_glow(base, (int(S * 0.5), int(S * 0.96)), int(S * 0.46), (230, 90, 140), 0.28)

    canvas = base.convert('RGBA')
    # Soft inner plate.
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 54
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=210, fill=(255, 255, 255, 26), outline=(255, 255, 255, 72), width=5)
    canvas = Image.alpha_composite(canvas, plate)

    # Artwork scale: maskable keeps the prism inside the 80% safe zone.
    target = int(S * (0.66 if maskable else 0.84))
    ratio = min(target / art.width, target / art.height)
    art_resized = art.resize((max(1, int(art.width * ratio)), max(1, int(art.height * ratio))), Image.LANCZOS)

    # Cyan/violet halo behind the artwork.
    halo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((S * 0.16, S * 0.2, S * 0.84, S * 0.8), fill=(80, 190, 255, 70))
    halo = halo.filter(ImageFilter.GaussianBlur(90))
    canvas = Image.alpha_composite(canvas, halo)

    # Drop shadow from artwork alpha.
    alpha = art_resized.getchannel('A')
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shadow.paste((4, 8, 24, 150), (0, 0), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(26))
    offset_y = 28 if not maskable else 18
    shifted = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shifted.paste(shadow, (0, offset_y), shadow)
    canvas = Image.alpha_composite(canvas, shifted)

    x = (S - art_resized.width) // 2
    y = (S - art_resized.height) // 2
    if maskable:
        y = int(S * 0.5 - art_resized.height * 0.52)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    layer.paste(art_resized, (x, y), art_resized)
    canvas = Image.alpha_composite(canvas, layer)

    if maskable:
        # Full-bleed corners for adaptive masks.
        final = canvas.convert('RGB')
    else:
        final = canvas
    return final.resize((size, size), Image.LANCZOS)


def main():
    art = Image.open(ASSETS / 'state-idle.webp').convert('RGBA')
    icon512 = make_icon(art, 512, maskable=False)
    icon512.save(ICONS / 'icon-512.png', optimize=True)
    icon192 = make_icon(art, 192, maskable=False)
    icon192.save(ICONS / 'icon-192.png', optimize=True)
    maskable = make_icon(art, 512, maskable=True)
    maskable.convert('RGB').save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(art, 180, maskable=False)
    if apple.mode == 'RGBA':
        bg = Image.new('RGB', apple.size, (10, 18, 48))
        bg.paste(apple, (0, 0), apple)
        apple = bg
    apple.save(ICONS / 'apple-touch-icon.png', optimize=True)

    og = Image.open(ASSETS / 'og.webp').convert('RGB')
    if og.size != (1200, 630):
        og = og.resize((1200, 630), Image.LANCZOS)
    og.save(ICONS / 'og-image.png', optimize=True)

    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Audio Editor">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1438"/>
      <stop offset=".55" stop-color="#1b2a6e"/>
      <stop offset="1" stop-color="#3a2a8e"/>
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ff2ff"/>
      <stop offset=".5" stop-color="#b3a4ff"/>
      <stop offset="1" stop-color="#ff9fb0"/>
    </linearGradient>
    <linearGradient id="mint" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ff2ff"/>
      <stop offset="1" stop-color="#62f5b5"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width=".8"/>
  <g fill="url(#bar)">
    <rect x="14" y="28" width="4" height="10" rx="2"/>
    <rect x="20" y="22" width="4" height="22" rx="2"/>
    <rect x="26" y="17" width="4" height="32" rx="2"/>
    <rect x="32" y="23" width="4" height="20" rx="2"/>
    <rect x="38" y="19" width="4" height="28" rx="2"/>
    <rect x="44" y="26" width="4" height="14" rx="2"/>
  </g>
  <rect x="36.5" y="11" width="2.6" height="42" rx="1.3" fill="url(#mint)"/>
  <circle cx="37.8" cy="12" r="2.8" fill="#8ff2ff"/>
  <circle cx="14" cy="50" r="5.2" fill="#0d1b45" stroke="#8ff2ff" stroke-width="2"/>
  <path d="M14 50 16.4 47.4" stroke="#8ff2ff" stroke-width="1.8" stroke-linecap="round"/>
</svg>
''')
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
