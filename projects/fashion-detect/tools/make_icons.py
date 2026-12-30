#!/usr/bin/env python3
"""Fashion Detect — PWA icons, Open Graph image and favicon from the Blender Atelier Prism renders.

Usage:
  python3 projects/fashion-detect/tools/make_icons.py

Reads assets/fashion/icon-source.png + assets/fashion/hero.webp and writes:
  icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
  icons/apple-touch-icon.png, icons/og-image.png, assets/fashion/og.webp, icon.svg
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / 'assets' / 'fashion'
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
    # Cover-crop to 1200x630, keeping the Atelier Prism in frame.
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
    draw.text((74, 154), 'FASHION', font=load_font(84), fill=(244, 248, 255, 255))
    draw.text((74, 232), 'DETECT', font=load_font(84), fill=(244, 248, 255, 255))
    draw.text((78, 336), 'Local CLIP garment analysis', font=load_font(28), fill=(255, 214, 140, 255))
    lines = [
        'Zero-shot categories, colour palette and',
        'demo product matches — on-device PWA.'
    ]
    for i, line in enumerate(lines):
        draw.text((78, 388 + i * 30), line, font=load_font(21), fill=(200, 212, 238, 255))
    draw.rounded_rectangle((78, 470, 350, 514), radius=22, fill=(90, 217, 255, 255))
    draw.text((102, 479), 'ANALYSE A GARMENT', font=load_font(18), fill=(6, 16, 36, 255))
    draw.text((78, 548), 'CLIP ViT-B/32 · IT / EN · PWA', font=load_font(17), fill=(160, 178, 214, 255))

    if og.size != (target_w, target_h):
        og = og.resize((target_w, target_h), Image.LANCZOS)
    return og.convert('RGB')


def write_svg():
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Fashion Detect">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1036"/>
      <stop offset=".55" stop-color="#241a6e"/>
      <stop offset="1" stop-color="#7a2a72"/>
    </linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8ff2ff"/>
      <stop offset=".55" stop-color="#b59aff"/>
      <stop offset="1" stop-color="#ff8fbc"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width=".8"/>
  <path d="M19 22c0-3 8-3 8 0l13 5" fill="none" stroke="url(#g)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M32 27c4-5 11-2 11 5 0 4-3 7-5 11l-6 11-6-11c-2-4-5-7-5-11 0-7 7-10 11-5z" fill="#ffffff" fill-opacity=".12" stroke="url(#g)" stroke-width="2"/>
  <circle cx="32" cy="33" r="3" fill="#8ff2ff"/>
  <path d="M13 46c4 7 9 9 19 9s15-2 19-9" fill="none" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/>
  <circle cx="16" cy="16" r="1.4" fill="#ffd166"/><circle cx="48" cy="14" r="1.4" fill="#ff8fbc"/>
  <circle cx="51" cy="40" r="1.4" fill="#8ff2ff"/>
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
