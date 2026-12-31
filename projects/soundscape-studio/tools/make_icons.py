#!/usr/bin/env python3
"""Convert Blender renders to WebP and generate Soundscape Studio 3D icons + OG."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
ASSETS = PROJECT / 'assets'
ICONS = PROJECT / 'icons'
for folder in (ASSETS, ICONS):
    folder.mkdir(parents=True, exist_ok=True)

MINT = '#6ee7b7'
TEAL = '#2dd4bf'
CYAN = '#22d3ee'
AMBER = '#fbbf24'
VIOLET = '#a78bfa'
INK = '#061712'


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
    base = gradient(S, hex_rgb('#123c31'), hex_rgb('#071813'))
    base = radial_glow(base, (int(S * 0.14), int(S * 0.08)), int(S * 0.56), hex_rgb(TEAL), 0.52)
    base = radial_glow(base, (int(S * 0.92), int(S * 0.2)), int(S * 0.52), hex_rgb(CYAN), 0.42)
    base = radial_glow(base, (int(S * 0.25), int(S * 1.02)), int(S * 0.5), hex_rgb(AMBER), 0.36)
    canvas = base.convert('RGBA')
    src = RENDERS / 'icon.png'
    if src.exists():
        pic = Image.open(src).convert('RGB')
        inner = int(S * (0.74 if maskable else 0.88))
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
        d.ellipse((S * 0.24, S * 0.24, S * 0.76, S * 0.76), fill=(*hex_rgb(TEAL), 255))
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
        row = lerp(hex_rgb('#123c31'), hex_rgb('#06130f'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-200, -220, 520, 420), fill=hex_rgb(TEAL))
    d.ellipse((820, -220, 1420, 380), fill=hex_rgb(CYAN))
    d.ellipse((240, 380, 920, 940), fill=hex_rgb(AMBER))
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
    text.text((86, 92), 'BLENDER 3D  ·  PROCEDURAL AUDIO', font=eyebrow_f, fill=(*hex_rgb(MINT), 255))
    text.text((82, 128), 'Soundscape', font=title_f, fill=(255, 255, 255, 255))
    text.text((82, 190), 'Studio 3D', font=title_f, fill=(*hex_rgb(CYAN), 255))
    text.text((86, 274), 'An ambient atelier with a living glass garden', font=sub_f, fill=(214, 250, 238, 255))
    text.text((86, 326), '6 procedural layers · zero audio files', font=body_f, fill=(176, 214, 200, 255))
    text.text((86, 358), 'Tone mixer · Pomodoro timer · saved mixes', font=body_f, fill=(176, 214, 200, 255))
    text.text((86, 390), 'Liquid Glass UI · EN/IT · offline PWA', font=body_f, fill=(176, 214, 200, 255))
    chips = ['Three.js local', 'Web Audio API', 'Offline PWA']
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
        text.text((cx + 14, y + 8), chip, font=small_f, fill=(240, 255, 250, 255))
    badge = make_icon(112, False)
    canvas.alpha_composite(badge, (586, 400))
    text.text((86, 536), 'Local-first · no account · no tracking', font=small_f, fill=(140, 170, 158, 255))
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def build_icon_svg():
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Soundscape Studio 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#194f40"/>
      <stop offset=".55" stop-color="#0d2a22"/>
      <stop offset="1" stop-color="#06130f"/>
    </linearGradient>
    <radialGradient id="g1" cx="18%" cy="10%" r="75%">
      <stop offset="0" stop-color="{TEAL}" stop-opacity=".6"/>
      <stop offset="1" stop-color="{TEAL}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="88%" cy="18%" r="65%">
      <stop offset="0" stop-color="{CYAN}" stop-opacity=".45"/>
      <stop offset="1" stop-color="{CYAN}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="moss" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8fe3b0"/>
      <stop offset="1" stop-color="#3f9f7c"/>
    </linearGradient>
    <linearGradient id="orb" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#c7f9ff"/>
      <stop offset="1" stop-color="#38bdf8"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#g1)"/>
  <rect width="64" height="64" rx="15" fill="url(#g2)"/>
  <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="13.8" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>
  <ellipse cx="32" cy="38" rx="23" ry="11.5" fill="#0d241d" opacity=".9"/>
  <ellipse cx="32" cy="34" rx="22" ry="10" fill="#263b37"/>
  <ellipse cx="32" cy="32.4" rx="21" ry="9" fill="url(#moss)"/>
  <ellipse cx="32" cy="33" rx="20" ry="8" fill="none" stroke="#d6fff0" stroke-opacity=".55" stroke-width="1.1"/>
  <path d="M18 31.5 21.2 24l3.2 7.5h-1.8L20 26.5l-1.6 5zM55 31.5 52.8 25l-2.6 6.5h1.5l1.1-3 1.2 3z" fill="#1f7a5a" stroke="#a7f3d0" stroke-width=".5"/>
  <rect x="20.7" y="31" width="1" height="2.6" fill="#6b4a34"/>
  <rect x="52.4" y="31" width="1" height="2.4" fill="#6b4a34"/>
  <circle cx="41" cy="25.5" r="4.6" fill="url(#orb)" opacity=".92"/>
  <ellipse cx="41" cy="25.5" rx="7.6" ry="2.8" fill="none" stroke="{AMBER}" stroke-width="1.2" transform="rotate(-20 41 25.5)"/>
  <ellipse cx="41" cy="25.5" rx="6.4" ry="2.2" fill="none" stroke="{VIOLET}" stroke-width="1" transform="rotate(28 41 25.5)"/>
  <path d="M10 39c4-2.4 8 1.4 12-1s8 1.2 12-1 8 1.5 12-1" fill="none" stroke="#67e8f9" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
  <path d="M13 23.5a4 4 0 0 1 7.2-2.4 3.6 3.6 0 0 1 3.4 5H15a3 3 0 0 1-2-2.6z" fill="#e2f7ff" opacity=".92"/>
  <path d="M16 26.5v3M19 26.5v2.4" stroke="#7dd3fc" stroke-width="1.2" stroke-linecap="round"/>
  <circle cx="26.5" cy="27.2" r="1.4" fill="{AMBER}"/>
  <path d="M26.5 23.5c.5 1.5 1.9 2 1.9 3.7a1.9 1.9 0 0 1-3.8 0c0-.9.4-1.4.9-1.9.2.7.7.9 1 .5 0-.9-.4-1.4 0-2.3z" fill="#fb923c" opacity=".9"/>
  <circle cx="46" cy="14" r="2.3" fill="#fff3c4"/>
  <circle cx="49.5" cy="11.5" r=".7" fill="#e0f2fe"/>
  <circle cx="12" cy="14" r=".8" fill="#d9f99d"/>
  <circle cx="51" cy="38" r=".7" fill="#d9f99d"/>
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
    bg = Image.new('RGB', mask.size, hex_rgb('#0a1f19'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#0a1f19'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    build_icon_svg()
    print('assets', sorted(p.name for p in ASSETS.iterdir()))
    print('icons', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
