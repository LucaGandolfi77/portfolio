#!/usr/bin/env python3
"""Generate WebLinux liquid-glass icons and OG image with Pillow.

Usage:
  python3 projects/web-linux/tools/make_icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ICONS = PROJECT / 'icons'
ICONS.mkdir(parents=True, exist_ok=True)

CYAN = '#6ee7ff'
VIOLET = '#a594ff'
GOLD = '#ffd166'
MINT = '#62f5b5'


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


def draw_gradient_arc(canvas, cx, cy, radius, width, start, sweep, segments=220):
    colors = [hex_rgb(CYAN), hex_rgb(VIOLET), hex_rgb(GOLD)]
    draw = ImageDraw.Draw(canvas)
    for i in range(segments):
        t0 = i / segments
        t1 = (i + 1.15) / segments
        a0 = math.radians(start + sweep * t0)
        a1 = math.radians(start + sweep * min(1.0, t1))
        p0 = (cx + math.cos(a0) * radius, cy + math.sin(a0) * radius)
        p1 = (cx + math.cos(a1) * radius, cy + math.sin(a1) * radius)
        color = lerp(colors[0], colors[1], t0 / 0.5) if t0 < 0.5 else lerp(colors[1], colors[2], (t0 - 0.5) / 0.5)
        draw.line([p0, p1], fill=(*color, 255), width=width)
        for pt in (p0, p1):
            r = width / 2
            draw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=(*color, 255))


def draw_terminal_badge(canvas, size, maskable=False):
    S = size
    scale = 0.78 if maskable else 1.0
    unit = S * scale
    cx = cy = S / 2

    # Dotted orbit ring.
    track = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    td = ImageDraw.Draw(track)
    outer = unit * 0.345
    td.ellipse((cx - outer, cy - outer, cx + outer, cy + outer), outline=(255, 255, 255, 52), width=max(4, int(unit * 0.007)))
    for i in range(40):
        a = math.radians(i * 9)
        x = cx + math.cos(a) * outer
        y = cy + math.sin(a) * outer
        r = max(2, int(unit * 0.006))
        td.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 92))
    canvas.alpha_composite(track)

    # Gradient ring.
    glow_layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_layer)
    rmid = unit * 0.285
    gd.ellipse((cx - rmid, cy - rmid, cx + rmid, cy + rmid), outline=(110, 231, 255, 150), width=int(unit * 0.065))
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(S * 0.035))
    canvas.alpha_composite(glow_layer)
    draw_gradient_arc(canvas, cx, cy, unit * 0.285, max(8, int(unit * 0.048)), -90, 300)

    # Glass terminal window.
    win_w, win_h = unit * 0.46, unit * 0.34
    x0, y0 = cx - win_w / 2, cy - win_h / 2
    x1, y1 = cx + win_w / 2, cy + win_h / 2
    win = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    wd = ImageDraw.Draw(win)
    wd.rounded_rectangle((x0, y0, x1, y1), radius=unit * 0.045, fill=(255, 255, 255, 32), outline=(255, 255, 255, 130), width=max(3, int(unit * 0.006)))
    wd.rounded_rectangle((x0 + unit * 0.02, y0 + unit * 0.02, x1 - unit * 0.02, y1 - unit * 0.02), radius=unit * 0.03, fill=(8, 16, 32, 120))
    canvas.alpha_composite(win)

    # Prompt glyph >_
    d = ImageDraw.Draw(canvas)
    stroke = max(8, int(unit * 0.032))
    px = x0 + win_w * 0.22
    py = y0 + win_h * 0.34
    d.line([(px, py), (px + win_w * 0.12, py + win_h * 0.17), (px, py + win_h * 0.34)], fill=(*hex_rgb(CYAN), 255), width=stroke, joint='curve')
    d.line([(px + win_w * 0.2, py + win_h * 0.34), (px + win_w * 0.43, py + win_h * 0.34)], fill=(*hex_rgb(GOLD), 255), width=stroke)
    for pt in [(px, py), (px + win_w * 0.12, py + win_h * 0.17), (px, py + win_h * 0.34)]:
        r = stroke / 2
        d.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=(*hex_rgb(CYAN), 255))

    # Orbiting bodies.
    for angle, color, radius in [(-90, GOLD, unit * 0.026), (120, MINT, unit * 0.020)]:
        a = math.radians(angle)
        x = cx + math.cos(a) * unit * 0.285
        y = cy + math.sin(a) * unit * 0.285
        d.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(*hex_rgb(color), 255))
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
    canvas = draw_terminal_badge(canvas, S, maskable=maskable)
    return canvas.resize((size, size), Image.LANCZOS)


def draw_og():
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
    d.ellipse((-180, -220, 520, 420), fill=hex_rgb('#1b8fb5'))
    d.ellipse((820, -180, 1420, 380), fill=hex_rgb('#6946d8'))
    d.ellipse((350, 420, 900, 920), fill=hex_rgb('#d08f2f'))
    layer = layer.filter(ImageFilter.GaussianBlur(160))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.5)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((70, 62, W - 70, H - 62), radius=54, fill=(255, 255, 255, 22), outline=(255, 255, 255, 86), width=3)
    canvas = Image.alpha_composite(canvas, card)

    ring_size = 430
    ring_img = make_icon(512, False).resize((ring_size, ring_size), Image.LANCZOS)
    canvas.alpha_composite(ring_img, (130, (H - ring_size) // 2))

    text = ImageDraw.Draw(canvas)
    font_candidates = [
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/Library/Fonts/Arial.ttf',
    ]
    bold_path = next((p for p in font_candidates if Path(p).exists()), None)
    try:
        title_font = ImageFont.truetype(bold_path, 76) if bold_path else ImageFont.load_default()
        sub_font = ImageFont.truetype(bold_path, 30) if bold_path else ImageFont.load_default()
        small_font = ImageFont.truetype(bold_path, 23) if bold_path else ImageFont.load_default()
    except Exception:
        title_font = sub_font = small_font = ImageFont.load_default()

    text.text((600, 190), 'WebLinux', font=title_font, fill=(244, 249, 255, 255))
    text.text((604, 292), 'Choose your kernel · Linux x86 in the browser', font=sub_font, fill=(170, 190, 230, 255))
    text.text((604, 342), '~% uname -a  ·  boot manager  ·  Liquid Glass', font=small_font, fill=(140, 215, 235, 255))
    chips = ['Linux 6.8', 'Linux 4', 'KolibriOS', 'FreeDOS', 'Custom / Heavy']
    x = 604
    y = 398
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=small_font)
        w = bbox[2] - bbox[0] + 32
        if x + w > W - 110:
            x = 604
            y += 56
        text.rounded_rectangle((x, y, x + w, y + 46), radius=24, fill=(255, 255, 255, 22), outline=(255, 255, 255, 74), width=2)
        text.text((x + 16, y + 11), chip, font=small_font, fill=(220, 235, 255, 255))
        x += w + 12
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def main():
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
    draw_og()

    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="WebLinux">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#08112b"/>
      <stop offset=".6" stop-color="#172051"/>
      <stop offset="1" stop-color="#2d2270"/>
    </linearGradient>
    <linearGradient id="arc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6ee7ff"/>
      <stop offset=".55" stop-color="#a594ff"/>
      <stop offset="1" stop-color="#ffd166"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".24" stroke-width=".8"/>
  <circle cx="32" cy="32" r="19" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="1"/>
  <path d="M32 13a19 19 0 1 1-16.4 28.5" fill="none" stroke="url(#arc)" stroke-width="4" stroke-linecap="round"/>
  <rect x="17" y="21" width="30" height="22" rx="5" fill="#ffffff" fill-opacity=".1" stroke="#ffffff" stroke-opacity=".38" stroke-width=".9"/>
  <path d="M23 28l5 4-5 4M30 36h8" fill="none" stroke="#f4f9ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="32" cy="13" r="2.4" fill="#ffd166"/>
  <circle cx="51" cy="42" r="1.9" fill="#62f5b5"/>
</svg>
''')
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
