#!/usr/bin/env python3
"""Convert Blender renders to WebP and generate Crochet Studio 3D icons + OG image.

Usage:
  python3 projects/croquet/tools/make_icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
ASSETS = PROJECT / 'assets'
STITCH_ASSETS = ASSETS / 'stitches'
ICONS = PROJECT / 'icons'
for folder in (ASSETS, STITCH_ASSETS, ICONS):
    folder.mkdir(parents=True, exist_ok=True)

PINK = '#f2a7b3'
ROSE = '#ee8fa4'
MINT = '#8fd6bb'
LAV = '#b7a6ec'
SKY = '#9ccfe8'
PEACH = '#ffbf94'
GOLD = '#ffd166'
WOOD = '#c98d54'
INK = '#463b34'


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
    hero = RENDERS / 'hero.png'
    if hero.exists():
        im = Image.open(hero).convert('RGB')
        im.save(ASSETS / 'hero.webp', 'WEBP', quality=85, method=6)
    for stitch in ['knot', 'chain', 'slst', 'sc', 'hdc', 'dc', 'magic']:
        src = RENDERS / 'stitches' / f'{stitch}.png'
        if not src.exists():
            continue
        im = Image.open(src)
        if im.mode == 'RGBA':
            flat = Image.new('RGB', im.size, hex_rgb('#f8ece2'))
            flat.paste(im, (0, 0), im)
            im = flat
        else:
            im = im.convert('RGB')
        im = im.resize((420, 420), Image.LANCZOS)
        im.save(STITCH_ASSETS / f'{stitch}.webp', 'WEBP', quality=82, method=6)


def draw_icon(canvas, S, maskable=False):
    scale = 0.7 if maskable else 0.92
    u = S * scale
    cx, cy = S / 2, S / 2
    # Yarn ball
    br = u * 0.24
    bx, by = cx - u * 0.08, cy + u * 0.04
    d = ImageDraw.Draw(canvas)
    # soft shadow/glow behind ball
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((bx - br * 1.2, by - br * 1.2, bx + br * 1.2, by + br * 1.2), fill=(*hex_rgb(ROSE), 90))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.035))
    canvas.alpha_composite(glow)
    # ball fill
    d.ellipse((bx - br, by - br, bx + br, by + br), fill=(*hex_rgb(PINK), 255))
    # yarn strands clipped to circle
    ball_layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(ball_layer)
    for off in (-0.62, -0.3, 0.0, 0.3, 0.62):
        bd.arc((bx - br * 1.35 + off * br, by - br * 1.15, bx + br * 1.35 + off * br, by + br * 1.15),
               200, 340, fill=(*hex_rgb(ROSE), 220), width=max(4, int(S * 0.014)))
        bd.arc((bx - br * 1.15, by - br * 1.35 + off * br, bx + br * 1.15, by + br * 1.35 + off * br),
               20, 160, fill=(255, 255, 255, 150), width=max(3, int(S * 0.011)))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).ellipse((bx - br, by - br, bx + br, by + br), fill=255)
    clipped = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    clipped.paste(ball_layer, (0, 0), mask)
    canvas.alpha_composite(clipped)
    d.ellipse((bx - br, by - br, bx + br, by + br), outline=(*hex_rgb(ROSE), 255), width=max(5, int(S * 0.012)))
    # highlight
    d.ellipse((bx - br * 0.62, by - br * 0.72, bx - br * 0.12, by - br * 0.24), fill=(255, 255, 255, 95))
    # loose yarn strand curling away to bottom-right
    pts = []
    for i in range(32):
        t = i / 31
        ang = math.pi * 0.22 + t * math.pi * 1.25
        r = br * (1.05 + t * 0.75)
        pts.append((bx + math.cos(ang) * r * 0.95 + t * u * 0.12, by + math.sin(ang) * r * 0.78 + t * u * 0.12))
    d.line(pts, fill=(*hex_rgb(ROSE), 245), width=max(6, int(S * 0.02)), joint='curve')
    # hook (steel hook + wooden handle)
    hx, hy = cx + u * 0.16, cy - u * 0.02
    d.line([(hx + u * 0.28, hy - u * 0.26), (hx - u * 0.02, hy + u * 0.08), (hx - u * 0.10, hy + u * 0.15)],
           fill=(*hex_rgb(WOOD), 255), width=max(12, int(S * 0.045)), joint='curve')
    d.line([(hx - u * 0.01, hy + u * 0.08), (hx - u * 0.14, hy + u * 0.17)], fill=(230, 238, 248, 255),
           width=max(7, int(S * 0.022)), joint='curve')
    d.arc((hx - u * 0.21, hy + u * 0.05, hx - u * 0.06, hy + u * 0.22), 130, 350, fill=(230, 238, 248, 255),
          width=max(6, int(S * 0.02)))
    # spark
    sx, sy = cx + u * 0.27, cy - u * 0.25
    d.ellipse((sx - u * 0.022, sy - u * 0.022, sx + u * 0.022, sy + u * 0.022), fill=(255, 255, 255, 235))
    return canvas


def make_icon(size, maskable=False):
    S = 1024
    base = gradient(S, hex_rgb('#fff0e6'), hex_rgb('#f6cad8'))
    base = add_glow(base, (int(S * 0.12), int(S * 0.12)), int(S * 0.5), hex_rgb('#ffc9b0'), 0.55)
    base = add_glow(base, (int(S * 0.9), int(S * 0.18)), int(S * 0.45), hex_rgb('#d9b8f0'), 0.45)
    base = add_glow(base, (int(S * 0.5), int(S * 1.02)), int(S * 0.48), hex_rgb('#9fe3cc'), 0.4)
    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 56
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=230, fill=(255, 255, 255, 64), outline=(255, 255, 255, 190), width=6)
    canvas = Image.alpha_composite(canvas, plate)
    canvas = draw_icon(canvas, S, maskable=maskable)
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
        row = lerp(hex_rgb('#fff2e8'), hex_rgb('#f4d5df'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-160, -220, 520, 400), fill=hex_rgb('#ffc9ad'))
    d.ellipse((840, -200, 1440, 380), fill=hex_rgb('#d7b4ee'))
    d.ellipse((300, 420, 960, 960), fill=hex_rgb('#98dfc8'))
    layer = layer.filter(ImageFilter.GaussianBlur(170))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.34)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((52, 46, W - 52, H - 46), radius=48, fill=(255, 255, 255, 72), outline=(255, 255, 255, 205), width=3)
    canvas = Image.alpha_composite(canvas, card)

    hero = RENDERS / 'hero.png'
    if hero.exists():
        pic = Image.open(hero).convert('RGB')
        target_w, target_h = 420, 470
        ratio = max(target_w / pic.width, target_h / pic.height)
        resized = pic.resize((int(pic.width * ratio), int(pic.height * ratio)), Image.LANCZOS)
        left = (resized.width - target_w) // 2
        top = (resized.height - target_h) // 2
        crop = resized.crop((left, top, left + target_w, top + target_h)).convert('RGBA')
        mask = Image.new('L', (target_w, target_h), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, target_w, target_h), radius=32, fill=255)
        canvas.paste(crop, (724, 80), mask)
        frame = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
        ImageDraw.Draw(frame).rounded_rectangle((0, 0, target_w - 1, target_h - 1), radius=32, outline=(255, 255, 255, 220), width=4)
        canvas.alpha_composite(frame, (724, 80))

    badge = make_icon(148, False).convert('RGBA')
    mask = Image.new('L', (148, 148), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 148, 148), radius=34, fill=255)
    canvas.paste(badge, (96, 92), mask)

    text = ImageDraw.Draw(canvas)
    title_font = font(64)
    sub_font = font(27)
    small = font(22)
    tiny = font(18)
    text.text((92, 258), 'Crochet Studio 3D', font=title_font, fill=(*hex_rgb(INK), 255))
    text.text((96, 334), 'Guided stitches · 3D Blender atelier · rhythm practice', font=sub_font, fill=(176, 88, 104, 255))
    text.text((96, 380), '7 stitches · 25 interactive steps · 3 game modes', font=small, fill=(86, 68, 60, 255))
    text.text((96, 412), 'Real-time Three.js yarn · local records · EN/IT · PWA offline', font=small, fill=(112, 92, 84, 255))
    chips = ['Blender 5.3 · GLB', 'Liquid Glass', 'Offline PWA']
    x, y = 96, 468
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=tiny)
        w = bbox[2] - bbox[0] + 30
        text.rounded_rectangle((x, y, x + w, y + 38), radius=19, fill=(255, 255, 255, 190), outline=(255, 255, 255, 235), width=2)
        text.text((x + 15, y + 8), chip, font=tiny, fill=(*hex_rgb(INK), 255))
        x += w + 9
    text.text((96, 540), 'Cozy crochet practice · no yarn was harmed', font=tiny, fill=(120, 100, 92, 255))
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def main():
    convert_renders()
    icon = make_icon(1024, False)
    icon.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-512.png', optimize=True)
    icon.resize((192, 192), Image.LANCZOS).save(ICONS / 'icon-192.png', optimize=True)
    mask = make_icon(1024, True)
    bg = Image.new('RGB', mask.size, hex_rgb('#fbe7dc'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#fbe7dc'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Crochet Studio 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff1e7"/>
      <stop offset=".55" stop-color="#f9d3de"/>
      <stop offset="1" stop-color="#e4cdf2"/>
    </linearGradient>
    <radialGradient id="ball" cx="34%" cy="30%" r="75%">
      <stop offset="0" stop-color="#ffd3d9"/>
      <stop offset=".6" stop-color="#f2a7b3"/>
      <stop offset="1" stop-color="#e57f96"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="1"/>
  <circle cx="27" cy="34" r="15" fill="url(#ball)" stroke="#e07d94" stroke-width="1.4"/>
  <path d="M15 30c6 4 16 5 24 2M14 36c7 4 17 4 26 0M19 22c3 6 3 16-1 23M28 20c2 7 1 18-3 26" fill="none" stroke="#c9627b" stroke-opacity=".65" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M45 15 34 29l-4 4" fill="none" stroke="#c98d54" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M34 29c-2 3-5 4-7 2" fill="none" stroke="#eef3fb" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M39 45c5 2 9 0 11-4" fill="none" stroke="#ee8fa4" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="49" cy="17" r="1.6" fill="#fff"/>
</svg>
''')
    print('assets', sorted(p.name for p in ASSETS.iterdir()))
    print('stitches', sorted(p.name for p in STITCH_ASSETS.iterdir()))
    print('icons', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
