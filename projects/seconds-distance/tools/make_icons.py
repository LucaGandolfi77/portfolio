#!/usr/bin/env python3
"""Generate Seconds Distance liquid-glass icons and OG image with Pillow.

Usage:
  python3 projects/seconds-distance/tools/make_icons.py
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


def arc_points(cx, cy, rx, ry, rotation_deg, start_deg, sweep_deg, steps=180):
    pts = []
    rot = math.radians(rotation_deg)
    cos_r, sin_r = math.cos(rot), math.sin(rot)
    for i in range(steps + 1):
        a = math.radians(start_deg + sweep_deg * (i / steps))
        x = math.cos(a) * rx
        y = math.sin(a) * ry
        pts.append((cx + x * cos_r - y * sin_r, cy + x * sin_r + y * cos_r))
    return pts


def draw_gradient_arc(canvas, cx, cy, rx, ry, width, start, sweep, rotation=0, segments=220):
    colors = [hex_rgb(CYAN), hex_rgb(VIOLET), hex_rgb(GOLD)]
    draw = ImageDraw.Draw(canvas)
    rot = math.radians(rotation)
    cos_r, sin_r = math.cos(rot), math.sin(rot)
    for i in range(segments):
        t0 = i / segments
        t1 = (i + 1.15) / segments
        a0 = math.radians(start + sweep * t0)
        a1 = math.radians(start + sweep * min(1.0, t1))
        p0 = (cx + math.cos(a0) * rx * cos_r - math.sin(a0) * ry * sin_r,
              cy + math.cos(a0) * rx * sin_r + math.sin(a0) * ry * cos_r)
        p1 = (cx + math.cos(a1) * rx * cos_r - math.sin(a1) * ry * sin_r,
              cy + math.cos(a1) * rx * sin_r + math.sin(a1) * ry * cos_r)
        if t0 < 0.5:
            color = lerp(colors[0], colors[1], t0 / 0.5)
        else:
            color = lerp(colors[1], colors[2], (t0 - 0.5) / 0.5)
        draw.line([p0, p1], fill=(*color, 255), width=width)
        for pt in (p0, p1):
            r = width / 2
            draw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=(*color, 255))


def draw_orb(canvas, size, maskable=False):
    S = size
    scale = 0.78 if maskable else 1.0
    cx = cy = S / 2
    unit = S * scale

    # Outer dotted orbit.
    track = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    td = ImageDraw.Draw(track)
    outer = unit * 0.345
    td.ellipse((cx - outer, cy - outer, cx + outer, cy + outer), outline=(255, 255, 255, 54), width=max(4, int(unit * 0.007)))
    for i in range(36):
        a = math.radians(i * 10)
        x = cx + math.cos(a) * outer
        y = cy + math.sin(a) * outer
        r = max(2, int(unit * 0.006))
        td.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 95))
    canvas.alpha_composite(track)

    # Soft glow behind arc.
    glow_layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_layer)
    rmid = unit * 0.30
    gd.ellipse((cx - rmid, cy - rmid, cx + rmid, cy + rmid), outline=(110, 231, 255, 150), width=int(unit * 0.07))
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(S * 0.035))
    canvas.alpha_composite(glow_layer)

    # Gradient time arc (300° around) with soft round caps.
    draw_gradient_arc(canvas, cx, cy, unit * 0.30, unit * 0.30, max(8, int(unit * 0.052)), -90, 300)

    # Orbit ellipse crossing the core.
    draw_gradient_arc(canvas, cx, cy, unit * 0.44, unit * 0.17, max(3, int(unit * 0.015)), 0, 360, rotation=-26, segments=150)

    # Glass core disc.
    core = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    cd = ImageDraw.Draw(core)
    inner = unit * 0.185
    cd.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=(255, 255, 255, 34), outline=(255, 255, 255, 105), width=max(2, int(unit * 0.006)))
    core = core.filter(ImageFilter.GaussianBlur(S * 0.0015))
    canvas.alpha_composite(core)

    # Clock hands inside the core.
    hand = max(6, int(unit * 0.024))
    d = ImageDraw.Draw(canvas)
    d.line((cx, cy, cx, cy - inner * 0.55), fill=(242, 247, 255, 245), width=hand)
    d.line((cx, cy, cx + inner * 0.42, cy + inner * 0.18), fill=(242, 247, 255, 245), width=hand)
    r = hand * 0.6
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 255, 255, 255))

    # Orbiting bodies.
    for angle, orbit_r, color, radius in [
        (-90, unit * 0.30, GOLD, unit * 0.026),
        (-26 + 32, unit * 0.44, MINT, unit * 0.022),
    ]:
        if orbit_r == unit * 0.44:
            rot = math.radians(-26)
            a = math.radians(angle)
            x = math.cos(a) * orbit_r * math.cos(rot) - math.sin(a) * unit * 0.17 * math.sin(rot)
            y = math.cos(a) * orbit_r * math.sin(rot) + math.sin(a) * unit * 0.17 * math.cos(rot)
        else:
            a = math.radians(angle)
            x = math.cos(a) * orbit_r
            y = math.sin(a) * orbit_r
        d.ellipse((cx + x - radius, cy + y - radius, cx + x + radius, cy + y + radius), fill=(*hex_rgb(color), 255))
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
    canvas = draw_orb(canvas, S, maskable=maskable)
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
        title_font = ImageFont.truetype(bold_path, 72) if bold_path else ImageFont.load_default()
        sub_font = ImageFont.truetype(bold_path, 30) if bold_path else ImageFont.load_default()
        small_font = ImageFont.truetype(bold_path, 23) if bold_path else ImageFont.load_default()
    except Exception:
        title_font = sub_font = small_font = ImageFont.load_default()

    text.text((600, 200), 'Seconds Distance', font=title_font, fill=(244, 249, 255, 255))
    text.text((604, 298), 'Time between moments', font=sub_font, fill=(170, 190, 230, 255))
    text.text((604, 350), '259,200 seconds  ·  3 days  ·  72 hours', font=small_font, fill=(140, 215, 235, 255))
    chips = ['Live countdown', 'Planets', 'Made of', 'Offline PWA']
    x = 604
    y = 400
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

    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Seconds Distance">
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
  <ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(-26 32 32)" fill="none" stroke="#ffffff" stroke-opacity=".34" stroke-width="1.2"/>
  <circle cx="32" cy="32" r="11" fill="#ffffff" fill-opacity=".1" stroke="#ffffff" stroke-opacity=".35" stroke-width=".8"/>
  <path d="M32 32v-6.5M32 32l4.8 2.6" stroke="#f4f9ff" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="32" cy="13" r="2.4" fill="#ffd166"/>
  <circle cx="53" cy="22" r="1.9" fill="#62f5b5"/>
</svg>
''')
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
