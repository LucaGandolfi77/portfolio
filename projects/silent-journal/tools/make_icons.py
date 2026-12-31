#!/usr/bin/env python3
"""Convert Blender renders to WebP and generate Silent Journal 3D icons + OG."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
ASSETS = PROJECT / 'assets'
ICONS = PROJECT / 'icons'
for folder in (ASSETS, ICONS):
    folder.mkdir(parents=True, exist_ok=True)

VIOLET = '#b39afc'
ROSE = '#f0abfc'
MINT = '#5eead4'
AMBER = '#fbbf24'
CYAN = '#7dd3fc'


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
    base = gradient(S, hex_rgb('#2a1c4d'), hex_rgb('#0a0714'))
    base = radial_glow(base, (int(S * 0.12), int(S * 0.08)), int(S * 0.58), hex_rgb(VIOLET), 0.52)
    base = radial_glow(base, (int(S * 0.94), int(S * 0.16)), int(S * 0.5), hex_rgb(ROSE), 0.46)
    base = radial_glow(base, (int(S * 0.55), int(S * 1.02)), int(S * 0.55), hex_rgb(MINT), 0.3)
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
                             outline=(255, 255, 255, 110), width=max(3, int(S * 0.005)))
        canvas = Image.alpha_composite(canvas, ring)
    else:
        d = ImageDraw.Draw(canvas)
        d.ellipse((S * 0.24, S * 0.24, S * 0.76, S * 0.76), fill=(*hex_rgb(VIOLET), 255))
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
        row = lerp(hex_rgb('#1f143c'), hex_rgb('#080512'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-200, -240, 520, 400), fill=hex_rgb(VIOLET))
    d.ellipse((820, -220, 1420, 380), fill=hex_rgb(ROSE))
    d.ellipse((320, 380, 980, 940), fill=hex_rgb(MINT))
    layer = layer.filter(ImageFilter.GaussianBlur(160))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.3)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((44, 40, W - 44, H - 40), radius=44, fill=(255, 255, 255, 18), outline=(255, 255, 255, 85), width=2)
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
        ImageDraw.Draw(frame).rounded_rectangle((0, 0, tw - 1, th - 1), radius=30, outline=(255, 255, 255, 160), width=3)
        canvas.alpha_composite(frame, (632, 106))

    text = ImageDraw.Draw(canvas)
    eyebrow_f = font(19)
    title_f = font(58)
    sub_f = font(24)
    body_f = font(20)
    small_f = font(17)
    text.text((86, 92), 'BLENDER 3D  ·  ENCRYPTED JOURNAL', font=eyebrow_f, fill=(*hex_rgb(VIOLET), 255))
    text.text((82, 128), 'Silent', font=title_f, fill=(255, 255, 255, 255))
    text.text((82, 190), 'Journal 3D', font=title_f, fill=(*hex_rgb(ROSE), 255))
    text.text((86, 274), 'A private diary encrypted on your device', font=sub_f, fill=(235, 228, 255, 255))
    text.text((86, 326), 'AES-256-GCM · PBKDF2-SHA256 · local only', font=body_f, fill=(186, 170, 224, 255))
    text.text((86, 358), 'Blender 3D vault · edit, search, lock', font=body_f, fill=(186, 170, 224, 255))
    text.text((86, 390), 'Liquid Glass · EN/IT · offline PWA', font=body_f, fill=(186, 170, 224, 255))
    chips = ['Three.js local', 'WebCrypto', 'Offline PWA']
    chip_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    chip_draw = ImageDraw.Draw(chip_layer)
    chip_pos = []
    x, y = 86, 448
    for chip in chips:
        bbox = text.textbbox((0, 0), chip, font=small_f)
        w = bbox[2] - bbox[0] + 28
        chip_draw.rounded_rectangle((x, y, x + w, y + 36), radius=18, fill=(255, 255, 255, 32), outline=(255, 255, 255, 125), width=2)
        chip_pos.append((x, chip))
        x += w + 10
    canvas = Image.alpha_composite(canvas, chip_layer)
    text = ImageDraw.Draw(canvas)
    for cx, chip in chip_pos:
        text.text((cx + 14, y + 8), chip, font=small_f, fill=(243, 238, 255, 255))
    badge = make_icon(112, False)
    canvas.alpha_composite(badge, (586, 400))
    text.text((86, 536), 'Zero server · zero tracking · passes never leave the browser', font=small_f, fill=(146, 132, 180, 255))
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def build_icon_svg():
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Silent Journal 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2d1e55"/>
      <stop offset=".55" stop-color="#17102f"/>
      <stop offset="1" stop-color="#080512"/>
    </linearGradient>
    <radialGradient id="g1" cx="16%" cy="10%" r="78%">
      <stop offset="0" stop-color="{VIOLET}" stop-opacity=".62"/>
      <stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="90%" cy="16%" r="66%">
      <stop offset="0" stop-color="{ROSE}" stop-opacity=".52"/>
      <stop offset="1" stop-color="{ROSE}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="book" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f5edff"/>
      <stop offset=".5" stop-color="{VIOLET}"/>
      <stop offset="1" stop-color="{ROSE}"/>
    </linearGradient>
    <linearGradient id="lock" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e9d5ff"/>
      <stop offset=".55" stop-color="{ROSE}"/>
      <stop offset="1" stop-color="{VIOLET}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#g1)"/>
  <rect width="64" height="64" rx="15" fill="url(#g2)"/>
  <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="13.8" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>
  <ellipse cx="32" cy="50" rx="23" ry="6.5" fill="{VIOLET}" opacity=".16"/>
  <path d="M12 36.5c5.5-2.6 12-2.2 20 .7 8-2.9 14.5-3.3 20-.7v10.2c-5.5-2.4-12-2-20 .8-8-2.8-14.5-3.2-20-.8z" fill="{VIOLET}" fill-opacity=".2" stroke="url(#book)" stroke-width="2" stroke-linejoin="round"/>
  <path d="M32 37.2v10.3" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>
  <path d="M16 39.5c4-1.4 8.2-1.2 12.5.5M16 43c4-1.4 8.2-1.2 12.5.5M35.5 40c4.3-1.7 8.5-1.9 12.5-.5M35.5 43.5c4.3-1.7 8.5-1.9 12.5-.5" stroke="{ROSE}" stroke-width="1" opacity=".65" fill="none" stroke-linecap="round"/>
  <rect x="23.5" y="21" width="17" height="13.5" rx="4" fill="url(#lock)" fill-opacity=".28" stroke="url(#lock)" stroke-width="2.2"/>
  <path d="M26.8 21v-3.2a5.2 5.2 0 0 1 10.4 0V21" fill="none" stroke="url(#lock)" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="32" cy="26.6" r="2.1" fill="#fff" opacity=".95"/>
  <path d="M32 27.8v3.4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".95"/>
  <ellipse cx="32" cy="31" rx="25" ry="7" fill="none" stroke="{MINT}" stroke-width=".9" opacity=".55" transform="rotate(-16 32 31)"/>
  <circle cx="8.5" cy="32" r="2.2" fill="{MINT}"/>
  <circle cx="55" cy="20" r="2" fill="{AMBER}"/>
  <circle cx="55.5" cy="41" r="1.8" fill="{CYAN}"/>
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
    bg = Image.new('RGB', mask.size, hex_rgb('#0d091b'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#0d091b'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    build_icon_svg()
    print('assets', sorted(p.name for p in ASSETS.iterdir()))
    print('icons', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
