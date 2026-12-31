#!/usr/bin/env python3
"""Convert Blender renders to WebP and generate Privacy Audit 3D icons + OG."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
ASSETS = PROJECT / 'assets'
ICONS = PROJECT / 'icons'
for folder in (ASSETS, ICONS):
    folder.mkdir(parents=True, exist_ok=True)

CYAN = '#5bc8e8'
TEAL = '#5eead4'
VIOLET = '#a98bff'
AMBER = '#fbbf24'
MINT = '#6ee7b7'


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


def radial_glow(base, center, radius, color, strength=0.5):
    size = base.size[0]
    layer = Image.new('RGB', (size, size), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    d.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, layer), strength)


def rounded_mask(size, radius):
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def convert_renders():
    hero = RENDERS / 'hero.png'
    if hero.exists():
        Image.open(hero).convert('RGB').save(ASSETS / 'hero.webp', 'WEBP', quality=86, method=6)


def make_icon(size, maskable=False):
    S = 1024
    base = gradient(S, hex_rgb('#1b2850'), hex_rgb('#080d1e'))
    base = radial_glow(base, (int(S * 0.14), int(S * 0.1)), int(S * 0.55), hex_rgb(CYAN), 0.5)
    base = radial_glow(base, (int(S * 0.92), int(S * 0.2)), int(S * 0.5), hex_rgb(VIOLET), 0.48)
    base = radial_glow(base, (int(S * 0.4), int(S * 1.02)), int(S * 0.5), hex_rgb(TEAL), 0.36)
    canvas = base.convert('RGBA')
    src = RENDERS / 'icon.png'
    if src.exists():
        pic = Image.open(src).convert('RGB')
        inner = int(S * (0.76 if maskable else 0.9))
        pic = pic.resize((inner, inner), Image.LANCZOS).convert('RGBA')
        rm = Image.new('L', (inner, inner), 0)
        ImageDraw.Draw(rm).rounded_rectangle((0, 0, inner - 1, inner - 1), radius=int(inner * 0.23), fill=255)
        pos = ((S - inner) // 2, (S - inner) // 2)
        canvas.paste(pic, pos, rm)
        ring = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        rd = ImageDraw.Draw(ring)
        pad = pos[0]
        rd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=int(inner * 0.23),
                             outline=(255, 255, 255, 115), width=max(3, int(S * 0.005)))
        canvas = Image.alpha_composite(canvas, ring)
    else:
        d = ImageDraw.Draw(canvas)
        d.ellipse((S * 0.24, S * 0.24, S * 0.76, S * 0.76), fill=(*hex_rgb(CYAN), 255))
    if not maskable:
        out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        out.paste(canvas, (0, 0), rounded_mask(S, int(S * 0.225)))
        return out.resize((size, size), Image.LANCZOS)
    return canvas.resize((size, size), Image.LANCZOS)


def font_paths():
    return [
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/Library/Fonts/Arial.ttf',
    ]


def font(size):
    for path in font_paths():
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def make_og():
    W, H = 1200, 630
    base = Image.new('RGB', (W, H))
    px = base.load()
    for y in range(H):
        t = y / (H - 1)
        row = lerp(hex_rgb('#16234a'), hex_rgb('#070c1c'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-200, -220, 520, 420), fill=hex_rgb(CYAN))
    d.ellipse((820, -220, 1420, 380), fill=hex_rgb(VIOLET))
    d.ellipse((240, 380, 920, 940), fill=hex_rgb(TEAL))
    layer = layer.filter(ImageFilter.GaussianBlur(160))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.32)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((44, 40, W - 44, H - 40), radius=44, fill=(255, 255, 255, 20), outline=(255, 255, 255, 88), width=2)
    canvas = Image.alpha_composite(canvas, card)

    hero = RENDERS / 'hero.png'
    if hero.exists():
        pic = Image.open(hero).convert('RGB')
        tw, th = 520, 420
        ratio = max(tw / pic.width, th / pic.height)
        resized = pic.resize((int(pic.width * ratio), int(pic.height * ratio)), Image.LANCZOS)
        left = (resized.width - tw) // 2
        top = (resized.height - th) // 2
        crop = resized.crop((left, top, left + tw, top + th)).convert('RGBA')
        mask = Image.new('L', (tw, th), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, tw - 1, th - 1), radius=30, fill=255)
        canvas.paste(crop, (632, 106), mask)
        frame = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
        ImageDraw.Draw(frame).rounded_rectangle((0, 0, tw - 1, th - 1), radius=30, outline=(255, 255, 255, 165), width=3)
        canvas.alpha_composite(frame, (632, 106))

    text = ImageDraw.Draw(canvas)
    eyebrow_f = font(19)
    title_f = font(58)
    sub_f = font(24)
    body_f = font(20)
    small_f = font(17)
    text.text((86, 92), 'BLENDER 3D  ·  LOCAL DATA TRANSPARENCY', font=eyebrow_f, fill=(*hex_rgb(CYAN), 255))
    text.text((82, 128), 'Privacy', font=title_f, fill=(255, 255, 255, 255))
    text.text((82, 190), 'Audit 3D', font=title_f, fill=(*hex_rgb(CYAN), 255))
    text.text((86, 274), 'See what your browser remembers — all on your device', font=sub_f, fill=(224, 242, 254, 255))
    text.text((86, 326), 'Cookies · localStorage · IndexedDB · permissions', font=body_f, fill=(186, 203, 232, 255))
    text.text((86, 358), 'Blender 3D scanner · live privacy score', font=body_f, fill=(186, 203, 232, 255))
    text.text((86, 390), 'Granular cleanup · redacted export · EN/IT', font=body_f, fill=(186, 203, 232, 255))
    chips = ['Three.js local', 'Liquid Glass', 'Offline PWA']
    chip_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    chip_draw = ImageDraw.Draw(chip_layer)
    chip_pos = []
    x, y = 86, 448
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=small_f)
        w = bbox[2] - bbox[0] + 28
        chip_draw.rounded_rectangle((x, y, x + w, y + 36), radius=18, fill=(255, 255, 255, 36), outline=(255, 255, 255, 130), width=2)
        chip_pos.append((x, chip))
        x += w + 10
    canvas = Image.alpha_composite(canvas, chip_layer)
    text = ImageDraw.Draw(canvas)
    for cx, chip in chip_pos:
        text.text((cx + 14, y + 8), chip, font=small_f, fill=(240, 249, 255, 255))
    badge = make_icon(112, False)
    canvas.alpha_composite(badge, (586, 400))
    text.text((86, 536), 'Local-first · no account · no tracking', font=small_f, fill=(148, 163, 184, 255))
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def build_icon_svg():
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Privacy Audit 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1b2b56"/>
      <stop offset=".55" stop-color="#101a36"/>
      <stop offset="1" stop-color="#070c1c"/>
    </linearGradient>
    <radialGradient id="g1" cx="18%" cy="10%" r="75%">
      <stop offset="0" stop-color="{CYAN}" stop-opacity=".6"/>
      <stop offset="1" stop-color="{CYAN}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="88%" cy="18%" r="65%">
      <stop offset="0" stop-color="{VIOLET}" stop-opacity=".55"/>
      <stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shield" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#a5f3fc"/>
      <stop offset=".55" stop-color="{CYAN}"/>
      <stop offset="1" stop-color="{VIOLET}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#g1)"/>
  <rect width="64" height="64" rx="15" fill="url(#g2)"/>
  <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="13.8" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>
  <ellipse cx="32" cy="48" rx="23" ry="7" fill="{CYAN}" opacity=".14"/>
  <ellipse cx="32" cy="47.5" rx="20" ry="5.4" fill="none" stroke="{CYAN}" stroke-width="1.1" opacity=".6"/>
  <path d="M32 11 47 17v12.2c0 9.2-6.2 15.6-15 19.8-8.8-4.2-15-10.6-15-19.8V17z" fill="url(#shield)" fill-opacity=".22" stroke="url(#shield)" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="m25.5 31.5 4.6 4.8 8.8-9.3" fill="none" stroke="#d6fff7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <ellipse cx="32" cy="33" rx="24" ry="7.2" fill="none" stroke="{CYAN}" stroke-width="1" opacity=".62" transform="rotate(-18 32 33)"/>
  <ellipse cx="32" cy="33" rx="20" ry="5.4" fill="none" stroke="{VIOLET}" stroke-width=".9" opacity=".7" transform="rotate(24 32 33)"/>
  <circle cx="9.5" cy="36" r="2.4" fill="{AMBER}"/>
  <rect x="51" y="21.5" width="4.6" height="3.2" rx=".8" fill="#60a5fa"/>
  <circle cx="9.8" cy="19.5" r="2" fill="none" stroke="{MINT}" stroke-width="1.5"/>
  <rect x="48.5" y="42" width="5.2" height="3.4" rx="1" fill="{VIOLET}"/>
  <rect x="7" y="6" width="50" height="14" rx="7" fill="#fff" opacity=".05"/>
</svg>
'''
    (PROJECT / 'icon.svg').write_text(svg)


def main():
    convert_renders()
    icon = make_icon(1024, False)
    icon.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-512.png', optimize=True)
    icon.resize((192, 192), Image.LANCZOS).save(ICONS / 'icon-192.png', optimize=True)
    mask = make_icon(1024, True)
    bg = Image.new('RGB', mask.size, hex_rgb('#0c142c'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#0c142c'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    build_icon_svg()
    print('assets', sorted(p.name for p in ASSETS.iterdir()))
    print('icons', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
