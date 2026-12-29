#!/usr/bin/env python3
"""Generate IQOS Timer liquid-glass icons and OG image with Pillow.

Usage:
  python3 projects/iqos-timer/tools/make_icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ICONS = PROJECT / 'icons'
ICONS.mkdir(parents=True, exist_ok=True)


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


def draw_ring(canvas, size, maskable=False):
    S = size
    scale = 0.72 if maskable else 0.86
    cx = cy = S / 2
    radius = S * 0.33 * scale / 0.86 if not maskable else S * 0.29
    width = max(8, int(S * 0.062))
    bbox = (cx - radius, cy - radius, cx + radius, cy + radius)

    # Soft glow behind ring.
    glow_layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_layer)
    gd.ellipse((bbox[0] - width, bbox[1] - width, bbox[2] + width, bbox[3] + width), outline=(110, 231, 255, 170), width=width * 2)
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(S * 0.035))
    canvas.alpha_composite(glow_layer)

    # Gradient progress arc (~76% of circle) starting at top.
    start = -90
    sweep = 272
    segments = 220
    colors = [hex_rgb('#6ee7ff'), hex_rgb('#a594ff'), hex_rgb('#ffd166')]
    draw = ImageDraw.Draw(canvas)
    for i in range(segments):
        t0 = i / segments
        t1 = (i + 1.15) / segments
        a0 = math.radians(start + sweep * t0)
        a1 = math.radians(start + sweep * min(1, t1))
        if t0 < 0.5:
            color = lerp(colors[0], colors[1], t0 / 0.5)
        else:
            color = lerp(colors[1], colors[2], (t0 - 0.5) / 0.5)
        pts = [
            (cx + math.cos(a0) * radius, cy + math.sin(a0) * radius),
            (cx + math.cos(a1) * radius, cy + math.sin(a1) * radius),
        ]
        draw.line(pts, fill=(*color, 255), width=width)
        for pt in pts:
            r = width / 2
            draw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=(*color, 255))

    # Faint full track behind gap (drawn under the arc with low alpha).
    track = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    td = ImageDraw.Draw(track)
    td.ellipse(bbox, outline=(255, 255, 255, 38), width=width)
    canvas.alpha_composite(track)

    # Glass inner disc.
    inner = radius - width * 0.95
    disc = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    dd = ImageDraw.Draw(disc)
    dd.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=(255, 255, 255, 28), outline=(255, 255, 255, 90), width=max(2, S // 320))
    disc = disc.filter(ImageFilter.GaussianBlur(S * 0.002))
    canvas.alpha_composite(disc)

    # Clock hands.
    hand_w = max(6, int(S * 0.032))
    draw = ImageDraw.Draw(canvas)
    draw.line((cx, cy, cx, cy - inner * 0.46), fill=(242, 247, 255, 245), width=hand_w)
    draw.line((cx, cy, cx + inner * 0.36, cy + inner * 0.16), fill=(242, 247, 255, 245), width=hand_w)
    r = hand_w / 2
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 255, 255, 255))
    dot_r = inner * 0.075
    dot_x = cx + math.cos(math.radians(start)) * radius
    dot_y = cy + math.sin(math.radians(start)) * radius
    draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=(255, 209, 102, 255))
    return canvas


def make_icon(size, maskable=False):
    S = 1024
    base = gradient(S, hex_rgb('#08112b'), hex_rgb('#1c2459'))
    base = glow(base, (int(S * 0.16), int(S * 0.12)), int(S * 0.52), hex_rgb('#1e9fc7'), 0.55)
    base = glow(base, (int(S * 0.88), int(S * 0.2)), int(S * 0.46), hex_rgb('#6b4ce0'), 0.5)
    base = glow(base, (int(S * 0.5), int(S * 1.0)), int(S * 0.44), hex_rgb('#e6a23c'), 0.32)
    canvas = base.convert('RGBA')

    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 52
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=220, fill=(255, 255, 255, 22), outline=(255, 255, 255, 84), width=5)
    canvas = Image.alpha_composite(canvas, plate)
    canvas = draw_ring(canvas, S, maskable=maskable)
    result = canvas.resize((size, size), Image.LANCZOS)
    return result


def draw_og():
    W, H = 1200, 630
    base = Image.new('RGB', (W, H))
    px = base.load()
    for y in range(H):
        t = y / (H - 1)
        row = lerp(hex_rgb('#070b24'), hex_rgb('#141a44'), t)
        for x in range(W):
            px[x, y] = row
    # Radial glows on wide canvas.
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-180, -220, 520, 420), fill=hex_rgb('#1b8fb5'))
    d.ellipse((820, -180, 1420, 380), fill=hex_rgb('#6946d8'))
    d.ellipse((350, 420, 900, 920), fill=hex_rgb('#d08f2f'))
    layer = layer.filter(ImageFilter.GaussianBlur(160))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.5)
    canvas = base.convert('RGBA')

    # Glass card.
    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((70, 62, W - 70, H - 62), radius=54, fill=(255, 255, 255, 22), outline=(255, 255, 255, 86), width=3)
    canvas = Image.alpha_composite(canvas, card)

    # Ring artwork sized to canvas.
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
        title_font = ImageFont.truetype(bold_path, 78) if bold_path else ImageFont.load_default()
        sub_font = ImageFont.truetype(bold_path, 30) if bold_path else ImageFont.load_default()
        small_font = ImageFont.truetype(bold_path, 24) if bold_path else ImageFont.load_default()
    except Exception:
        title_font = sub_font = small_font = ImageFont.load_default()

    text.text((610, 215), 'IQOS Timer', font=title_font, fill=(244, 249, 255, 255))
    text.text((614, 315), 'Mindful Timing', font=sub_font, fill=(170, 190, 230, 255))
    chips = ['Countdown', 'Daily slots', 'History', 'Offline PWA']
    x = 614
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=small_font)
        w = bbox[2] - bbox[0] + 34
        text.rounded_rectangle((x, 392, x + w, 444), radius=26, fill=(255, 255, 255, 22), outline=(255, 255, 255, 74), width=2)
        text.text((x + 17, 405), chip, font=small_font, fill=(220, 235, 255, 255))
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

    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="IQOS Timer">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#08112b"/>
      <stop offset=".6" stop-color="#172051"/>
      <stop offset="1" stop-color="#2d2270"/>
    </linearGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6ee7ff"/>
      <stop offset=".52" stop-color="#a594ff"/>
      <stop offset="1" stop-color="#ffd166"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <rect x="4" y="4" width="56" height="56" rx="13" fill="none" stroke="#ffffff" stroke-opacity=".24" stroke-width=".8"/>
  <circle cx="32" cy="33" r="18" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="4.4"/>
  <path d="M32 15a18 18 0 1 1-12.4 31" fill="none" stroke="url(#ring)" stroke-width="4.6" stroke-linecap="round"/>
  <circle cx="32" cy="33" r="12" fill="#ffffff" fill-opacity=".08" stroke="#ffffff" stroke-opacity=".28" stroke-width=".8"/>
  <path d="M32 33V25M32 33l6 3.4" stroke="#f4f9ff" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="32" cy="33" r="1.6" fill="#fff7dd"/>
  <circle cx="32" cy="15" r="2.4" fill="#ffd166"/>
</svg>
''')
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
