#!/usr/bin/env python3
"""Streaming — PWA icons, Open Graph image and favicon from the Blender Cinema Prism renders.

Usage:
  python3 projects/streaming/tools/make_icons.py

Reads assets/cinema/icon-source.png + assets/cinema/hero.webp and writes:
  icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
  icons/apple-touch-icon.png, icons/og-image.png, assets/cinema/og.webp, icon.svg
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / 'assets' / 'cinema'
ICONS = PROJECT / 'icons'
ICONS.mkdir(parents=True, exist_ok=True)

FONT_CANDIDATES = [
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/System/Library/Fonts/Supplemental/Arial.ttf',
    '/System/Library/Fonts/Helvetica.ttc',
    '/Library/Fonts/Arial Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
]


def load_font(size):
    for path in FONT_CANDIDATES:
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
    size = base.size[0]
    glow = Image.new('RGB', (size, size), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = center
    gd.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    glow = glow.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, glow), strength)


def make_icon(art, size, maskable=False):
    S = 1024
    base = vertical_gradient(S, (12, 14, 44), (38, 28, 96))
    base = radial_glow(base, (int(S * 0.16), int(S * 0.12)), int(S * 0.55), (30, 150, 220), 0.55)
    base = radial_glow(base, (int(S * 0.9), int(S * 0.2)), int(S * 0.46), (255, 96, 160), 0.42)
    base = radial_glow(base, (int(S * 0.5), int(S * 0.96)), int(S * 0.48), (255, 190, 90), 0.22)

    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 54
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=210, fill=(255, 255, 255, 24), outline=(255, 255, 255, 78), width=5)
    canvas = Image.alpha_composite(canvas, plate)

    target = int(S * (0.68 if maskable else 0.86))
    ratio = min(target / art.width, target / art.height)
    art_resized = art.resize((max(1, int(art.width * ratio)), max(1, int(art.height * ratio))), Image.LANCZOS)

    halo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((S * 0.15, S * 0.2, S * 0.85, S * 0.8), fill=(86, 196, 255, 64))
    halo = halo.filter(ImageFilter.GaussianBlur(90))
    canvas = Image.alpha_composite(canvas, halo)

    alpha = art_resized.getchannel('A')
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shadow.paste((4, 8, 26, 160), (0, 0), alpha)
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

    final = canvas.convert('RGB') if maskable else canvas
    return final.resize((size, size), Image.LANCZOS)


def make_og():
    hero = Image.open(ASSETS / 'hero.webp').convert('RGB')
    # Cover-crop to 1200x630, keeping the Cinema Prism on the right.
    target_w, target_h = 1200, 630
    ratio = max(target_w / hero.width, target_h / hero.height)
    resized = hero.resize((int(hero.width * ratio), int(hero.height * ratio)), Image.LANCZOS)
    left = resized.width - target_w
    top = resized.height - target_h
    og = resized.crop((int(left * 0.62), int(top * 0.5), int(left * 0.62) + target_w, int(top * 0.5) + target_h))

    shade = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for x in range(target_w):
        t = x / target_w
        a = int(232 * max(0.0, 1 - t / 0.62) ** 1.25)
        sd.line((x, 0, x, target_h), fill=(7, 9, 28, a))
    bottom = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bottom)
    for y in range(target_h):
        t = y / target_h
        a = int(120 * max(0.0, t - 0.55) / 0.45)
        bd.line((0, y, target_w, y), fill=(5, 7, 20, a))
    og = Image.alpha_composite(og.convert('RGBA'), shade)
    og = Image.alpha_composite(og, bottom)
    draw = ImageDraw.Draw(og)

    # Soft glass plate behind the text.
    plate = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pd.rounded_rectangle((44, 92, 548, 538), radius=34, fill=(255, 255, 255, 20), outline=(255, 255, 255, 46), width=2)
    og = Image.alpha_composite(og, plate)
    draw = ImageDraw.Draw(og)

    draw.text((78, 122), 'BLENDER 3D · LIQUID GLASS', font=load_font(20), fill=(140, 226, 255, 255))
    draw.text((74, 156), 'STREAMING', font=load_font(86), fill=(244, 248, 255, 255))
    draw.text((78, 268), 'Free films & public archives', font=load_font(30), fill=(255, 214, 140, 255))
    lines = [
        'Internet Archive collections, search filters,',
        'queue, favorites and resume — offline PWA.'
    ]
    for i, line in enumerate(lines):
        draw.text((78, 330 + i * 32), line, font=load_font(22), fill=(200, 212, 238, 255))
    draw.rounded_rectangle((78, 440, 258, 484), radius=22, fill=(90, 217, 255, 255))
    draw.text((104, 449), 'PLAY NOW', font=load_font(22), fill=(6, 16, 36, 255))
    draw.text((78, 506), 'archive.org · IT / EN · PWA', font=load_font(18), fill=(160, 178, 214, 255))

    if og.size != (target_w, target_h):
        og = og.resize((target_w, target_h), Image.LANCZOS)
    return og.convert('RGB')


def write_svg():
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Streaming">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1036"/>
      <stop offset=".55" stop-color="#1d2a72"/>
      <stop offset="1" stop-color="#5a2a8e"/>
    </linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8ff2ff"/>
      <stop offset=".55" stop-color="#7ad4ff"/>
      <stop offset="1" stop-color="#ff8fbc"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width=".8"/>
  <rect x="10" y="14" width="44" height="32" rx="7" fill="#ffffff" fill-opacity=".08" stroke="url(#g)" stroke-width="2"/>
  <circle cx="44" cy="30" r="9.5" fill="none" stroke="url(#g)" stroke-width="2.4"/>
  <circle cx="44" cy="30" r="2.6" fill="#8ff2ff"/>
  <g stroke="#8ff2ff" stroke-width="1.6" stroke-linecap="round">
    <path d="M44 30V21.5"/><path d="M44 30l6-5"/><path d="M44 30l-7-4.4"/>
  </g>
  <path d="M19 22.5 29 30 19 37.5z" fill="url(#g)"/>
  <circle cx="16" cy="20" r="1.3" fill="#ffd166"/><circle cx="24" cy="18" r="1.3" fill="#ff8fbc"/>
  <circle cx="32" cy="18" r="1.3" fill="#8ff2ff"/><circle cx="16" cy="40" r="1.3" fill="#8bf0c0"/>
  <rect x="10" y="50" width="44" height="4" rx="2" fill="url(#g)" fill-opacity=".55"/>
</svg>
''')


def main():
    art = Image.open(ASSETS / 'icon-source.png').convert('RGBA')
    icon512 = make_icon(art, 512, maskable=False)
    icon512.save(ICONS / 'icon-512.png', optimize=True)
    make_icon(art, 192, maskable=False).save(ICONS / 'icon-192.png', optimize=True)
    make_icon(art, 512, maskable=True).convert('RGB').save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(art, 180, maskable=False)
    if apple.mode == 'RGBA':
        bg = Image.new('RGB', apple.size, (10, 14, 44))
        bg.paste(apple, (0, 0), apple)
        apple = bg
    apple.save(ICONS / 'apple-touch-icon.png', optimize=True)

    og = make_og()
    og.save(ICONS / 'og-image.png', optimize=True)
    og.save(ASSETS / 'og.webp', 'WEBP', quality=84, method=6)
    write_svg()
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
