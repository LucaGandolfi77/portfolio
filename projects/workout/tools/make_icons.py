#!/usr/bin/env python3
"""Pulse — PWA icons, Open Graph image and favicon from the Blender Pulse Core renders.

Usage:
  python3 projects/workout/tools/make_icons.py

Reads assets/workout/icon-source.png + assets/workout/hero.webp and writes:
  icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
  icons/apple-touch-icon.png, icons/og-image.png, assets/workout/og.webp, icon.svg
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / 'assets' / 'workout'
ICONS = PROJECT / 'icons'
ICONS.mkdir(parents=True, exist_ok=True)

SANS = [
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/System/Library/Fonts/Supplemental/Arial.ttf',
    '/Library/Fonts/Arial Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
]
DISPLAY = [
    '/System/Library/Fonts/Supplemental/Arial Black.ttf',
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
] + SANS


def load_font(size, display=False):
    for path in (DISPLAY if display else SANS):
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    try:
        return ImageFont.load_default(size)
    except Exception:
        return ImageFont.load_default()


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
    glow = Image.new('RGB', base.size, (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = center
    gd.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    glow = glow.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, glow), strength)


def make_icon(art, size, maskable=False):
    S = 1024
    base = vertical_gradient(S, (5, 7, 26), (15, 14, 52))
    base = radial_glow(base, (int(S * 0.2), int(S * 0.15)), int(S * 0.58), (34, 211, 238), 0.5)
    base = radial_glow(base, (int(S * 0.84), int(S * 0.24)), int(S * 0.5), (167, 139, 250), 0.48)
    base = radial_glow(base, (int(S * 0.72), int(S * 0.94)), int(S * 0.48), (232, 121, 249), 0.32)

    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 54
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=214, fill=(255, 255, 255, 22),
                         outline=(255, 255, 255, 86), width=5)
    canvas = Image.alpha_composite(canvas, plate)

    target = int(S * (0.66 if maskable else 0.84))
    ratio = min(target / art.width, target / art.height)
    art_resized = art.resize((max(1, int(art.width * ratio)), max(1, int(art.height * ratio))), Image.LANCZOS)

    halo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((S * 0.16, S * 0.14, S * 0.84, S * 0.82), fill=(90, 210, 255, 56))
    halo = halo.filter(ImageFilter.GaussianBlur(95))
    canvas = Image.alpha_composite(canvas, halo)

    alpha = art_resized.getchannel('A')
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shadow.paste((2, 4, 14, 175), (0, 0), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    shifted = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shifted.paste(shadow, (0, 30 if not maskable else 18), shadow)
    canvas = Image.alpha_composite(canvas, shifted)

    x = (S - art_resized.width) // 2
    y = (S - art_resized.height) // 2
    if maskable:
        y = int(S * 0.5 - art_resized.height * 0.52)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    layer.paste(art_resized, (x, y), art_resized)
    canvas = Image.alpha_composite(canvas, layer)

    final = canvas.convert('RGB') if maskable else canvas
    return final.resize((size, size), Image.LANCZOS)


def make_og():
    hero = Image.open(ASSETS / 'hero.webp').convert('RGB')
    target_w, target_h = 1200, 630
    ratio = max(target_w / hero.width, target_h / hero.height)
    resized = hero.resize((int(hero.width * ratio), int(hero.height * ratio)), Image.LANCZOS)
    left = resized.width - target_w
    top = resized.height - target_h
    og = resized.crop((int(left * 0.4), int(top * 0.45), int(left * 0.4) + target_w, int(top * 0.45) + target_h))

    shade = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for x in range(target_w):
        t = x / target_w
        a = int(236 * max(0.0, 1 - t / 0.62) ** 1.22)
        sd.line((x, 0, x, target_h), fill=(4, 6, 20, a))
    bottom = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bottom)
    for y in range(target_h):
        t = y / target_h
        a = int(130 * max(0.0, t - 0.58) / 0.42)
        bd.line((0, y, target_w, y), fill=(3, 4, 14, a))
    og = Image.alpha_composite(og.convert('RGBA'), shade)
    og = Image.alpha_composite(og, bottom)

    plate = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pd.rounded_rectangle((44, 66, 622, 566), radius=34, fill=(255, 255, 255, 18), outline=(255, 255, 255, 52), width=2)
    og = Image.alpha_composite(og, plate)
    draw = ImageDraw.Draw(og)

    draw.text((78, 98), 'BLENDER 3D  ·  LIQUID GLASS', font=load_font(19), fill=(103, 232, 249, 255))
    draw.text((72, 126), 'PULSE', font=load_font(92, display=True), fill=(247, 251, 255, 255))
    draw.text((78, 230), 'Liquid Glass Training Club', font=load_font(30, display=True), fill=(196, 181, 253, 255))
    lines = [
        'Bodyweight circuits with a drift-free timer,',
        '30 animated form guides, voice coach and PWA offline.'
    ]
    for i, line in enumerate(lines):
        draw.text((78, 288 + i * 31), line, font=load_font(20), fill=(208, 226, 255, 255))
    draw.rounded_rectangle((78, 386, 328, 432), radius=23, fill=(34, 211, 238, 255))
    draw.text((103, 396), 'START TRAINING', font=load_font(19), fill=(5, 12, 24, 255))
    draw.text((78, 460), 'Chest · Legs · Core · Back · Cardio', font=load_font(17), fill=(165, 196, 235, 255))
    draw.text((78, 488), 'Exercise GIFs © Gym visual — gymvisual.com', font=load_font(15), fill=(140, 170, 210, 255))

    if og.size != (target_w, target_h):
        og = og.resize((target_w, target_h), Image.LANCZOS)
    return og.convert('RGB')


def write_svg():
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Pulse — Liquid Glass Training Club">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#060818"/>
      <stop offset=".55" stop-color="#11143a"/>
      <stop offset="1" stop-color="#231052"/>
    </linearGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#22d3ee"/>
      <stop offset=".55" stop-color="#a78bfa"/>
      <stop offset="1" stop-color="#e879f9"/>
    </linearGradient>
    <linearGradient id="bell" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e8fbff" stop-opacity=".92"/>
      <stop offset=".5" stop-color="#5ed8ee" stop-opacity=".85"/>
      <stop offset="1" stop-color="#4c6fe0" stop-opacity=".9"/>
    </linearGradient>
    <radialGradient id="glow" cx=".22" cy=".18" r=".75">
      <stop offset="0" stop-color="#22d3ee" stop-opacity=".42"/>
      <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#glow)"/>
  <rect x="4" y="4" width="56" height="56" rx="12" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width=".8"/>
  <circle cx="32" cy="32" r="21" fill="none" stroke="url(#ring)" stroke-width="3" stroke-linecap="round" stroke-dasharray="88 44" opacity=".95"/>
  <circle cx="32" cy="32" r="21" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="1"/>
  <path d="M25.5 22.5c0-4 13-4 13 0" fill="none" stroke="#dbe7f5" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M32 20.5c-6.4 0-11 4.6-11 10.6 0 4.6 2.4 7.1 4.2 8.2v2.2c0 1.5 1.1 2.4 2.5 2.4h8.6c1.4 0 2.5-.9 2.5-2.4v-2.2c1.8-1.1 4.2-3.6 4.2-8.2 0-6-4.6-10.6-11-10.6z" fill="url(#bell)" stroke="#ffffff" stroke-opacity=".5" stroke-width="1"/>
  <ellipse cx="28" cy="29" rx="4.2" ry="5.6" fill="#ffffff" fill-opacity=".42" transform="rotate(-24 28 29)"/>
  <circle cx="32" cy="31" r="3.4" fill="#d9fbff" opacity=".9"/>
  <path d="M32 47.4l1.5 3.1 3.4.4-2.5 2.4.6 3.4-3-1.7-3 1.7.6-3.4-2.5-2.4 3.4-.4z" fill="#e879f9" opacity=".95" transform="translate(0 -5) scale(.8) translate(8 12)"/>
</svg>
''')


def main():
    art = Image.open(ASSETS / 'icon-source.png').convert('RGBA')
    make_icon(art, 512, maskable=False).save(ICONS / 'icon-512.png', optimize=True)
    make_icon(art, 192, maskable=False).save(ICONS / 'icon-192.png', optimize=True)
    make_icon(art, 512, maskable=True).convert('RGB').save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(art, 180, maskable=False)
    if apple.mode == 'RGBA':
        bg = Image.new('RGB', apple.size, (6, 8, 24))
        bg.paste(apple, (0, 0), apple)
        apple = bg
    apple.save(ICONS / 'apple-touch-icon.png', optimize=True)

    og = make_og()
    og.save(ICONS / 'og-image.png', optimize=True)
    og.save(ASSETS / 'og.webp', 'WEBP', quality=85, method=6)
    write_svg()
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
