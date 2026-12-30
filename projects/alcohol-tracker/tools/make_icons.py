#!/usr/bin/env python3
"""Convert Blender renders to WebP and generate AlcoTracker icons + OG image.

Usage:
  python3 projects/alcohol-tracker/tools/make_icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
ASSETS = PROJECT / 'assets'
DRINK_ASSETS = ASSETS / 'drinks'
ICONS = PROJECT / 'icons'
for folder in (ASSETS, DRINK_ASSETS, ICONS):
    folder.mkdir(parents=True, exist_ok=True)

AMBER = '#ffb454'
AMBER_2 = '#ffd08a'
CORAL = '#ff6b6b'
MINT = '#5eead4'
SKY = '#7dd3fc'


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


def add_glow(base, center, radius, color, strength=0.55):
    size = base.size[0]
    layer = Image.new('RGB', (size, size), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    d.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, layer), strength)


def convert_renders():
    bar = RENDERS / 'bar.png'
    if bar.exists():
        im = Image.open(bar).convert('RGB')
        im.save(ASSETS / 'hero.webp', 'WEBP', quality=86, method=6)
    for name in ['beer', 'wine', 'sparkling', 'cocktail', 'spirits', 'shot', 'liqueur']:
        src = RENDERS / 'drinks' / f'{name}.png'
        if not src.exists():
            continue
        im = Image.open(src).convert('RGB').resize((360, 360), Image.LANCZOS)
        im.save(DRINK_ASSETS / f'{name}.webp', 'WEBP', quality=82, method=6)


def draw_glass_icon(canvas, S, maskable=False):
    scale = 0.74 if maskable else 0.94
    u = S * scale
    cx = S / 2
    cy = S / 2
    top_w = u * 0.36
    bot_w = u * 0.28
    top = cy - u * 0.31
    bottom = cy + u * 0.30
    # glass body silhouette
    body = [
        (cx - top_w, top), (cx + top_w, top),
        (cx + bot_w, bottom - u * 0.02), (cx + bot_w * 0.78, bottom),
        (cx - bot_w * 0.78, bottom), (cx - bot_w, bottom - u * 0.02)
    ]
    # liquid inside (about 62% full)
    liq_top = cy + u * 0.02
    f_top = top_w + (bot_w - top_w) * ((liq_top - top) / (bottom - top))
    f_bot = bot_w * 0.82
    liquid_mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(liquid_mask)
    md.polygon([
        (cx - f_top, liq_top), (cx + f_top, liq_top),
        (cx + bot_w * 0.78, bottom - u * 0.03), (cx - bot_w * 0.78, bottom - u * 0.03)
    ], fill=255)
    liquid = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    lp = liquid.load()
    top_rgb = hex_rgb(AMBER_2)
    bottom_rgb = hex_rgb(CORAL)
    lx0 = int(cx - top_w)
    lx1 = int(cx + top_w)
    ly0 = int(liq_top)
    ly1 = int(bottom)
    for y in range(max(0, ly0), min(S, ly1)):
        t = (y - ly0) / max(1, ly1 - ly0)
        row = lerp(top_rgb, bottom_rgb, t * 0.9)
        for x in range(max(0, lx0), min(S, lx1)):
            lp[x, y] = (*row, 235)
    liquid.putalpha(liquid_mask)
    # glow behind the glass
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((cx - u * 0.34, cy - u * 0.32, cx + u * 0.34, cy + u * 0.34), fill=(*hex_rgb(AMBER), 90))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.045))
    canvas.alpha_composite(glow)
    # liquid
    canvas.alpha_composite(liquid)
    d = ImageDraw.Draw(canvas)
    # surface ellipse highlight
    d.ellipse((cx - f_top + u * 0.02, liq_top - u * 0.035, cx + f_top - u * 0.02, liq_top + u * 0.035),
              fill=(255, 238, 205, 235))
    d.ellipse((cx - f_top + u * 0.05, liq_top - u * 0.018, cx + f_top - u * 0.09, liq_top + u * 0.018),
              fill=(255, 255, 255, 190))
    # glass wall outline
    d.line(body + [body[0]], fill=(230, 244, 255, 235), width=max(5, int(S * 0.015)), joint='curve')
    # glass reflection stripe
    d.line([(cx - top_w * 0.62, top + u * 0.08), (cx - bot_w * 0.56, bottom - u * 0.09)],
           fill=(255, 255, 255, 120), width=max(4, int(S * 0.014)))
    # limit ring around glass
    ring_y = cy - u * 0.03
    rw = u * 0.33
    d.ellipse((cx - rw, ring_y - u * 0.07, cx + rw, ring_y + u * 0.07),
              outline=(*hex_rgb(MINT), 235), width=max(5, int(S * 0.014)))
    # bubbles
    for bx, by, br in [(-0.08, 0.13, 0.022), (0.07, 0.18, 0.016), (0.02, 0.10, 0.012)]:
        d.ellipse((cx + bx * u - br * u, cy + by * u - br * u, cx + bx * u + br * u, cy + by * u + br * u),
                  outline=(255, 255, 255, 190), width=max(2, int(S * 0.005)))
    # spark accent
    sx, sy = cx + u * 0.30, top - u * 0.02
    d.ellipse((sx - u * 0.022, sy - u * 0.022, sx + u * 0.022, sy + u * 0.022), fill=(*hex_rgb(AMBER_2), 255))
    return canvas


def make_icon(size, maskable=False):
    S = 1024
    base = gradient(S, hex_rgb('#170f0a'), hex_rgb('#2a1414'))
    base = add_glow(base, (int(S * 0.12), int(S * 0.10)), int(S * 0.52), hex_rgb('#e58b2e'), 0.55)
    base = add_glow(base, (int(S * 0.9), int(S * 0.16)), int(S * 0.42), hex_rgb('#d94a4a'), 0.42)
    base = add_glow(base, (int(S * 0.5), int(S * 1.02)), int(S * 0.46), hex_rgb('#2bb8a6'), 0.34)
    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 58
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=220, fill=(255, 255, 255, 20), outline=(255, 255, 255, 80), width=5)
    canvas = Image.alpha_composite(canvas, plate)
    canvas = draw_glass_icon(canvas, S, maskable=maskable)
    return canvas.resize((size, size), Image.LANCZOS)


def font_candidates():
    return [
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/Library/Fonts/Arial.ttf',
    ]


def load_font(size, bold=True):
    for path in font_candidates():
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
        row = lerp(hex_rgb('#130d0a'), hex_rgb('#1f1214'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-180, -240, 560, 420), fill=hex_rgb('#d9842e'))
    d.ellipse((820, -220, 1460, 400), fill=hex_rgb('#c94a4a'))
    d.ellipse((300, 420, 980, 980), fill=hex_rgb('#249f90'))
    layer = layer.filter(ImageFilter.GaussianBlur(170))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.46)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((52, 48, W - 52, H - 48), radius=46, fill=(255, 255, 255, 16), outline=(255, 255, 255, 82), width=3)
    canvas = Image.alpha_composite(canvas, card)

    # Hero render on the right, rounded frame.
    hero_path = RENDERS / 'bar.png'
    if hero_path.exists():
        pic = Image.open(hero_path).convert('RGB')
        target_w, target_h = 410, 470
        ratio = max(target_w / pic.width, target_h / pic.height)
        resized = pic.resize((int(pic.width * ratio), int(pic.height * ratio)), Image.LANCZOS)
        left = (resized.width - target_w) // 2
        top = (resized.height - target_h) // 2
        crop = resized.crop((left, top, left + target_w, top + target_h)).convert('RGBA')
        mask = Image.new('L', (target_w, target_h), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, target_w, target_h), radius=30, fill=255)
        x0, y0 = 728, 80
        canvas.paste(crop, (x0, y0), mask)
        frame = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
        ImageDraw.Draw(frame).rounded_rectangle((0, 0, target_w - 1, target_h - 1), radius=30, outline=(255, 255, 255, 130), width=3)
        canvas.alpha_composite(frame, (x0, y0))

    badge = make_icon(150, False).convert('RGBA')
    mask = Image.new('L', (150, 150), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 150, 150), radius=32, fill=255)
    canvas.paste(badge, (98, 92), mask)

    text = ImageDraw.Draw(canvas)
    title_font = load_font(64)
    sub_font = load_font(28)
    small = load_font(22)
    tiny = load_font(18)
    text.text((92, 258), 'AlcoTracker 3D', font=title_font, fill=(250, 246, 240, 255))
    text.text((96, 334), 'Tasso alcolemico · bicchiere 3D Blender', font=sub_font, fill=(*hex_rgb(AMBER_2), 255))
    text.text((96, 380), 'Modello Widmark-Watson · curva, picco, limite e timeline', font=small, fill=(216, 220, 232, 255))
    text.text((96, 412), 'PWA offline · EN/IT · nessun account o tracciamento', font=small, fill=(176, 186, 204, 255))
    chips = ['Limite 0.5 / 0.0 g/L', 'Blender 5.3 · GLB', '120 Hz · curve precise']
    x = 96
    y = 468
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=tiny)
        w = bbox[2] - bbox[0] + 30
        text.rounded_rectangle((x, y, x + w, y + 38), radius=19, fill=(24, 17, 14, 232), outline=(255, 255, 255, 110), width=2)
        text.text((x + 15, y + 8), chip, font=tiny, fill=(238, 232, 220, 255))
        x += w + 9
    text.text((96, 540), 'Stima farmacocinetica: non sostituisce un etilometro.', font=tiny, fill=(160, 168, 184, 255))
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def main():
    convert_renders()
    icon = make_icon(1024, False)
    icon.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-512.png', optimize=True)
    icon.resize((192, 192), Image.LANCZOS).save(ICONS / 'icon-192.png', optimize=True)
    mask = make_icon(1024, True)
    bg = Image.new('RGB', mask.size, hex_rgb('#170f0a'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#170f0a'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="AlcoTracker 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1a100a"/>
      <stop offset=".55" stop-color="#2a1414"/>
      <stop offset="1" stop-color="#17302d"/>
    </linearGradient>
    <linearGradient id="drink" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffd08a"/>
      <stop offset="1" stop-color="#ff6b6b"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width=".8"/>
  <path d="M19 16h26l-4.4 30.2A4.6 4.6 0 0 1 36 50h-8a4.6 4.6 0 0 1-4.6-3.8z" fill="rgba(255,255,255,.06)" stroke="#e6f4ff" stroke-opacity=".85" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M21.2 33.5h21.6l-2.2 12.7A4.6 4.6 0 0 1 36 50h-8a4.6 4.6 0 0 1-4.6-3.8z" fill="url(#drink)" opacity=".92"/>
  <ellipse cx="32" cy="33.5" rx="10.8" ry="2.2" fill="#ffefd4" opacity=".9"/>
  <ellipse cx="32" cy="27" rx="15" ry="3.4" fill="none" stroke="#5eead4" stroke-width="1.8"/>
  <circle cx="35" cy="48" r="5.2" fill="#ffffff" opacity=".12"/>
  <path d="M23.5 20.5c1.2 4.2 1.5 8 1 12" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="46" cy="15.5" r="2" fill="#ffd08a"/>
</svg>
''')
    print('assets', sorted(p.name for p in ASSETS.iterdir()))
    print('drinks', sorted(p.name for p in DRINK_ASSETS.iterdir()))
    print('icons', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
