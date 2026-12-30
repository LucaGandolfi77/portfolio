#!/usr/bin/env python3
"""Convert Blender table renders to WebP previews and generate PWA icons + OG image.

Usage:
  python3 games/pinball-classic/tools/make_icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
ASSETS = PROJECT / 'assets'
ICONS = PROJECT / 'icons'
ASSETS.mkdir(parents=True, exist_ok=True)
ICONS.mkdir(parents=True, exist_ok=True)

CYAN = '#6ee7ff'
VIOLET = '#a594ff'
GOLD = '#ffd166'
MINT = '#62f5b5'
PINK = '#ff8fc4'


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size, top, bottom):
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        row = lerp(top, bottom, t)
        for x in range(size):
            px[x, y] = row
    return img


def glow(base, center, radius, color, strength=0.55):
    size = base.size[0]
    layer = Image.new('RGB', (size, size), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    d.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, layer), strength)


def make_ball(canvas, size, maskable=False):
    S = size
    scale = 0.78 if maskable else 1.0
    unit = S * scale
    cx = cy = S / 2
    d = ImageDraw.Draw(canvas)
    # Flanking neon flippers.
    for side in (-1, 1):
        pts = [
            (cx + side * unit * 0.36, cy + unit * 0.20),
            (cx + side * unit * 0.10, cy + unit * 0.26),
            (cx + side * unit * 0.12, cy + unit * 0.30),
            (cx + side * unit * 0.37, cy + unit * 0.24),
        ]
        d.polygon(pts, fill=(*hex_rgb(GOLD if side < 0 else PINK), 245))
        d.ellipse((cx + side * unit * 0.375 - unit * 0.028, cy + unit * 0.22 - unit * 0.028,
                   cx + side * unit * 0.375 + unit * 0.028, cy + unit * 0.22 + unit * 0.028),
                  fill=(255, 255, 255, 210))
    # Chrome ball with rim glow.
    r = unit * 0.20
    glow_layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_layer)
    gd.ellipse((cx - r * 1.25, cy - r * 1.25, cx + r * 1.25, cy + r * 1.25), fill=(*hex_rgb(CYAN), 90))
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(S * 0.03))
    canvas.alpha_composite(glow_layer)
    ball = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(ball)
    bd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(225, 238, 255, 255))
    bd.ellipse((cx - r * 0.78, cy - r * 0.86, cx + r * 0.18, cy - r * 0.06), fill=(255, 255, 255, 235))
    bd.ellipse((cx - r * 0.1, cy - r * 0.28, cx + r * 0.75, cy + r * 0.55), fill=(86, 118, 168, 150))
    bd.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(255, 255, 255, 160), width=max(2, int(unit * 0.008)))
    canvas.alpha_composite(ball)
    # Orbit ring.
    ring = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    orbit_r = unit * 0.34
    rd.ellipse((cx - orbit_r, cy - orbit_r * 0.52, cx + orbit_r, cy + orbit_r * 0.52), outline=(*hex_rgb(VIOLET), 150), width=max(4, int(unit * 0.014)))
    rd.ellipse((cx + orbit_r * 0.82, cy - orbit_r * 0.22, cx + orbit_r * 0.90, cy - orbit_r * 0.14), fill=(*hex_rgb(GOLD), 255))
    ring = ring.filter(ImageFilter.GaussianBlur(S * 0.001))
    canvas.alpha_composite(ring)
    return canvas


def make_icon(size, maskable=False):
    S = 1024
    base = gradient(S, hex_rgb('#08112b'), hex_rgb('#1c2459'))
    base = glow(base, (int(S * 0.15), int(S * 0.12)), int(S * 0.52), hex_rgb('#1e9fc7'), 0.55)
    base = glow(base, (int(S * 0.88), int(S * 0.2)), int(S * 0.46), hex_rgb('#6b4ce0'), 0.5)
    base = glow(base, (int(S * 0.5), int(S * 1.0)), int(S * 0.44), hex_rgb('#e6a23c'), 0.32)
    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 52
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=220, fill=(255, 255, 255, 22), outline=(255, 255, 255, 84), width=5)
    canvas = Image.alpha_composite(canvas, plate)
    canvas = make_ball(canvas, S, maskable=maskable)
    return canvas.resize((size, size), Image.LANCZOS)


def convert_previews():
    for name in ['orbital', 'clockwork', 'abyssal', 'vinyl']:
        src = RENDERS / f'{name}.png'
        if not src.exists():
            continue
        im = Image.open(src).convert('RGB')
        im.save(ASSETS / f'{name}.webp', 'WEBP', quality=84, method=6)
    hero_src = RENDERS / 'orbital.png'
    if hero_src.exists():
        im = Image.open(hero_src).convert('RGB')
        # Wide glass hero crop.
        w, h = im.size
        target_ratio = 16 / 9
        crop_h = int(w / target_ratio)
        top = int(h * 0.12)
        crop = im.crop((0, top, w, min(h, top + crop_h)))
        crop.resize((1200, 675), Image.LANCZOS).save(ASSETS / 'hero.webp', 'WEBP', quality=84, method=6)


def make_og():
    W, H = 1200, 630
    base = Image.new('RGB', (W, H))
    px = base.load()
    for y in range(H):
        t = y / (H - 1)
        row = lerp(hex_rgb('#070b24'), hex_rgb('#141a44'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-180, -240, 560, 420), fill=hex_rgb('#1b8fb5'))
    d.ellipse((800, -200, 1440, 400), fill=hex_rgb('#6946d8'))
    d.ellipse((320, 420, 940, 960), fill=hex_rgb('#d08f2f'))
    layer = layer.filter(ImageFilter.GaussianBlur(170))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.5)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((60, 56, W - 60, H - 56), radius=52, fill=(255, 255, 255, 20), outline=(255, 255, 255, 82), width=3)
    canvas = Image.alpha_composite(canvas, card)

    # Table preview thumbnails on the right.
    thumbs = ['orbital', 'clockwork', 'abyssal', 'vinyl']
    positions = [(800, 120), (990, 120), (800, 330), (990, 330)]
    for name, (x, y) in zip(thumbs, positions):
        p = ASSETS / f'{name}.webp'
        if not p.exists():
            continue
        pic = Image.open(p).convert('RGBA').resize((160, 200), Image.LANCZOS)
        mask = Image.new('L', (160, 200), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, 160, 200), radius=22, fill=255)
        canvas.paste(pic, (x, y), mask)
        shine = Image.new('RGBA', (160, 200), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shine)
        sd.rounded_rectangle((0, 0, 160, 200), radius=22, outline=(255, 255, 255, 120), width=2)
        canvas.alpha_composite(shine, (x, y))

    # Icon badge.
    badge = make_icon(180, False).convert('RGBA')
    badge_mask = Image.new('L', (180, 180), 0)
    ImageDraw.Draw(badge_mask).rounded_rectangle((0, 0, 180, 180), radius=38, fill=255)
    canvas.paste(badge, (130, 120), badge_mask)

    text = ImageDraw.Draw(canvas)
    font_candidates = [
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/Library/Fonts/Arial.ttf',
    ]
    bold = next((p for p in font_candidates if Path(p).exists()), None)
    try:
        title_font = ImageFont.truetype(bold, 66) if bold else ImageFont.load_default()
        sub_font = ImageFont.truetype(bold, 28) if bold else ImageFont.load_default()
        small_font = ImageFont.truetype(bold, 22) if bold else ImageFont.load_default()
    except Exception:
        title_font = sub_font = small_font = ImageFont.load_default()

    text.text((112, 340), 'Pinball Classic', font=title_font, fill=(244, 249, 255, 255))
    text.text((116, 418), '3D Glass Cabinet', font=sub_font, fill=(170, 215, 255, 255))
    text.text((116, 466), '4 Blender tables · unique rules & moves', font=small_font, fill=(160, 186, 232, 255))
    chips = ['Orbital Cadet', 'Clockwork', 'Abyssal Pearl', 'Vinyl Rush']
    x = 116
    y = 512
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=small_font)
        w = bbox[2] - bbox[0] + 28
        if x + w > 760:
            x = 116
            y += 42
        text.rounded_rectangle((x, y, x + w, y + 36), radius=18, fill=(18, 28, 68, 235), outline=(255, 255, 255, 120), width=2)
        text.text((x + 14, y + 6), chip, font=small_font, fill=(224, 238, 255, 255))
        x += w + 8
    canvas.convert('RGB').save(ASSETS / 'og.webp', 'WEBP', quality=88, method=6)


def main():
    convert_previews()
    icon = make_icon(1024, False)
    icon.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-512.png', optimize=True)
    icon.resize((192, 192), Image.LANCZOS).save(ICONS / 'icon-192.png', optimize=True)
    mask = make_icon(1024, True)
    bg = Image.new('RGB', mask.size, hex_rgb('#08112b'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#08112b'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Pinball Classic 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#08112b"/>
      <stop offset=".6" stop-color="#172051"/>
      <stop offset="1" stop-color="#2d2270"/>
    </linearGradient>
    <radialGradient id="ball" cx="36%" cy="30%" r="72%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".55" stop-color="#c8dcff"/>
      <stop offset="1" stop-color="#55709f"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".24" stroke-width=".8"/>
  <ellipse cx="32" cy="32" rx="24" ry="11" fill="none" stroke="#a594ff" stroke-opacity=".55" stroke-width="1.6"/>
  <circle cx="32" cy="32" r="12" fill="url(#ball)" stroke="#ffffff" stroke-opacity=".6" stroke-width="1"/>
  <path d="M15 48c7 2 12 1 16-2" fill="none" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/>
  <path d="M49 48c-7 2-12 1-16-2" fill="none" stroke="#ff8fc4" stroke-width="4" stroke-linecap="round"/>
  <circle cx="54.5" cy="25" r="2.2" fill="#ffd166"/>
</svg>
''')
    print('assets written:', sorted(p.name for p in ASSETS.iterdir()), sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
