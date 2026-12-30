#!/usr/bin/env python3
"""The Royal Derby — PWA icons, Open Graph image, favicon and weather tokens.

Usage:
  python3 projects/horse-simulator/tools/make_icons.py

Reads assets/derby/icon-source.png and assets/derby/hero.webp and writes:
  icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
  icons/apple-touch-icon.png, icons/og-image.png, icon.svg,
  assets/derby/og.webp, assets/derby/weather/{sun,cloud,rain,wind}.webp
"""
import math
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / 'assets' / 'derby'
ICONS = PROJECT / 'icons'
WEATHER = ASSETS / 'weather'
ICONS.mkdir(parents=True, exist_ok=True)
WEATHER.mkdir(parents=True, exist_ok=True)

SANS = [
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/System/Library/Fonts/Supplemental/Arial.ttf',
    '/Library/Fonts/Arial Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
]
SERIF = [
    '/System/Library/Fonts/Supplemental/Georgia Bold.ttf',
    '/System/Library/Fonts/Supplemental/Georgia.ttf',
    '/Library/Fonts/Georgia Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
]


def load_font(size, serif=False):
    for path in (SERIF if serif else SANS) + SANS:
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
    glow = Image.new('RGB', base.size, (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = center
    gd.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
    glow = glow.filter(ImageFilter.GaussianBlur(radius * 0.55))
    return Image.blend(base, ImageChops.screen(base, glow), strength)


def make_icon(art, size, maskable=False):
    S = 1024
    base = vertical_gradient(S, (5, 30, 25), (12, 27, 52))
    base = radial_glow(base, (int(S * 0.18), int(S * 0.14)), int(S * 0.56), (34, 190, 150), 0.5)
    base = radial_glow(base, (int(S * 0.88), int(S * 0.22)), int(S * 0.48), (190, 150, 70), 0.35)
    base = radial_glow(base, (int(S * 0.5), int(S * 0.98)), int(S * 0.46), (140, 40, 60), 0.22)

    canvas = base.convert('RGBA')
    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pad = 54
    pd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=210, fill=(255, 255, 255, 22),
                         outline=(255, 255, 255, 82), width=5)
    canvas = Image.alpha_composite(canvas, plate)

    target = int(S * (0.66 if maskable else 0.84))
    ratio = min(target / art.width, target / art.height)
    art_resized = art.resize((max(1, int(art.width * ratio)), max(1, int(art.height * ratio))), Image.LANCZOS)

    halo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((S * 0.16, S * 0.14, S * 0.84, S * 0.82), fill=(255, 205, 110, 46))
    halo = halo.filter(ImageFilter.GaussianBlur(95))
    canvas = Image.alpha_composite(canvas, halo)

    alpha = art_resized.getchannel('A')
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shadow.paste((2, 10, 9, 170), (0, 0), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    shifted = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    shifted.paste(shadow, (0, 30 if not maskable else 18), shadow)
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
    target_w, target_h = 1200, 630
    ratio = max(target_w / hero.width, target_h / hero.height)
    resized = hero.resize((int(hero.width * ratio), int(hero.height * ratio)), Image.LANCZOS)
    left = resized.width - target_w
    top = resized.height - target_h
    og = resized.crop((int(left * 0.35), int(top * 0.45), int(left * 0.35) + target_w, int(top * 0.45) + target_h))

    shade = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for x in range(target_w):
        t = x / target_w
        a = int(242 * max(0.0, 1 - t / 0.64) ** 1.2)
        sd.line((x, 0, x, target_h), fill=(3, 14, 11, a))
    bottom = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bottom)
    for y in range(target_h):
        t = y / target_h
        a = int(110 * max(0.0, t - 0.58) / 0.42)
        bd.line((0, y, target_w, y), fill=(2, 8, 7, a))
    og = Image.alpha_composite(og.convert('RGBA'), shade)
    og = Image.alpha_composite(og, bottom)

    plate = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pd.rounded_rectangle((44, 70, 604, 560), radius=34, fill=(255, 255, 255, 18), outline=(255, 255, 255, 48), width=2)
    og = Image.alpha_composite(og, plate)
    draw = ImageDraw.Draw(og)

    draw.text((78, 102), 'BLENDER 3D  ·  LIQUID GLASS', font=load_font(19), fill=(142, 235, 205, 255))
    draw.text((74, 132), 'THE ROYAL DERBY', font=load_font(64, serif=True), fill=(248, 246, 236, 255))
    draw.text((78, 214), 'Liquid Glass Meeting', font=load_font(30, serif=True), fill=(255, 210, 122, 255))
    lines = [
        'Bet on the meeting, watch the 2D race and replay',
        'the Blender 3D photo finish in slow motion.'
    ]
    for i, line in enumerate(lines):
        draw.text((78, 276 + i * 31), line, font=load_font(20), fill=(206, 231, 222, 255))
    draw.rounded_rectangle((78, 372, 322, 418), radius=23, fill=(232, 190, 96, 255))
    draw.text((104, 382), 'ENTER THE MEETING', font=load_font(19), fill=(10, 32, 24, 255))
    draw.text((78, 446), 'Ascot · Epsom · Newmarket', font=load_font(17), fill=(170, 205, 196, 255))
    draw.text((78, 474), 'Three.js r170 · offline PWA · IT / EN', font=load_font(17), fill=(142, 180, 172, 255))

    if og.size != (target_w, target_h):
        og = og.resize((target_w, target_h), Image.LANCZOS)
    return og.convert('RGB')


def write_svg():
    (PROJECT / 'icon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="The Royal Derby">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#05211b"/>
      <stop offset=".52" stop-color="#0b2f36"/>
      <stop offset="1" stop-color="#14284d"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff0bc"/>
      <stop offset=".5" stop-color="#e0b75a"/>
      <stop offset="1" stop-color="#a27627"/>
    </linearGradient>
    <radialGradient id="glow" cx=".24" cy=".2" r=".7">
      <stop offset="0" stop-color="#58e6bb" stop-opacity=".45"/>
      <stop offset="1" stop-color="#58e6bb" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#glow)"/>
  <rect x="4" y="4" width="56" height="56" rx="12" fill="none" stroke="#ffffff" stroke-opacity=".3" stroke-width=".8"/>
  <path d="M22.4 44.5 A15 15 0 1 1 41.6 44.5" fill="none" stroke="#5a3f10" stroke-width="7.4" stroke-linecap="round" opacity=".55"/>
  <path d="M22.4 44.5 A15 15 0 1 1 41.6 44.5" fill="none" stroke="url(#gold)" stroke-width="5.6" stroke-linecap="round"/>
  <path d="M23.4 42.6 A14 14 0 1 1 40.6 42.6" fill="none" stroke="#fff6d8" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>
  <circle cx="22.4" cy="44.5" r="3" fill="#67efc0" stroke="#fff6d8" stroke-width="1"/>
  <circle cx="41.6" cy="44.5" r="3" fill="#67efc0" stroke="#fff6d8" stroke-width="1"/>
  <circle cx="32" cy="33" r="4.4" fill="#67efc0" stroke="url(#gold)" stroke-width="1.8"/>
  <path d="M26.5 15.2 28 10.4l4 3.1 4-3.1 1.5 4.8z" fill="url(#gold)" stroke="#6b4a14" stroke-width=".7" stroke-linejoin="round"/>
  <rect x="26.2" y="14.2" width="11.6" height="2.6" rx="1.1" fill="url(#gold)" stroke="#6b4a14" stroke-width=".5"/>
</svg>
''')


def weather_icon(kind):
    S = 512
    base = vertical_gradient(S, (11, 48, 42), (14, 34, 64))
    base = radial_glow(base, (int(S * 0.3), int(S * 0.22)), int(S * 0.5), (60, 190, 160), 0.5)
    canvas = base.convert('RGBA')
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse((16, 16, S - 16, S - 16), fill=255)
    canvas.putalpha(mask)

    plate = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plate)
    pd.ellipse((18, 18, S - 18, S - 18), outline=(240, 204, 126, 235), width=14)
    pd.arc((52, 52, S - 52, S - 52), 205, 285, fill=(255, 255, 255, 130), width=10)
    canvas = Image.alpha_composite(canvas, plate)

    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)

    if kind == 'sun':
        gd.ellipse((170, 170, 342, 342), fill=(255, 208, 118, 110))
        canvas = Image.alpha_composite(canvas, glow.filter(ImageFilter.GaussianBlur(40)))
        d = ImageDraw.Draw(canvas)
        d.ellipse((186, 186, 326, 326), fill=(255, 214, 130, 255), outline=(255, 242, 205, 255), width=5)
        for i in range(8):
            a = i * math.pi / 4
            x1, y1 = 256 + math.cos(a) * 100, 256 + math.sin(a) * 100
            x2, y2 = 256 + math.cos(a) * 146, 256 + math.sin(a) * 146
            d.line((x1, y1, x2, y2), fill=(255, 224, 150, 255), width=16)
            d.ellipse((x2 - 12, y2 - 12, x2 + 12, y2 + 12), fill=(255, 240, 200, 255))
    elif kind == 'cloud':
        gd.ellipse((120, 160, 400, 380), fill=(190, 235, 255, 90))
        canvas = Image.alpha_composite(canvas, glow.filter(ImageFilter.GaussianBlur(46)))
        d = ImageDraw.Draw(canvas)
        cream = (242, 248, 246, 255)
        d.ellipse((142, 218, 296, 354), fill=cream)
        d.ellipse((218, 166, 396, 336), fill=cream)
        d.ellipse((266, 228, 396, 356), fill=cream)
        d.rounded_rectangle((150, 286, 392, 360), radius=36, fill=cream)
        d.arc((170, 238, 290, 340), 190, 300, fill=(255, 214, 130, 235), width=9)
    elif kind == 'rain':
        d = ImageDraw.Draw(canvas)
        cream = (238, 246, 246, 255)
        d.ellipse((146, 158, 286, 286), fill=cream)
        d.ellipse((214, 120, 374, 278), fill=cream)
        d.ellipse((270, 176, 388, 292), fill=cream)
        d.rounded_rectangle((152, 214, 382, 288), radius=34, fill=cream)
        for i, x in enumerate((190, 260, 330)):
            y = 320 + (i % 2) * 26
            d.line((x + 18, y, x - 14, y + 74), fill=(124, 226, 255, 255), width=18)
            d.ellipse((x - 22, y + 58, x + 6, y + 86), fill=(185, 240, 255, 255))
    else:
        d = ImageDraw.Draw(canvas)
        mint = (220, 248, 238, 255)
        gold = (255, 220, 144, 255)
        for i, (y, length, color) in enumerate(((176, 250, gold), (256, 300, mint), (336, 220, mint))):
            x0 = 122 + (i % 2) * 14
            d.line((x0, y, x0 + length, y), fill=color, width=22)
            d.arc((x0 + length - 44, y - 66, x0 + length + 46, y + 24), 250, 80, fill=color, width=22)
            d.ellipse((x0 + length + 14, y - 74, x0 + length + 58, y - 30), fill=color)
    out = canvas.resize((128, 128), Image.LANCZOS)
    out.save(WEATHER / (kind + '.webp'), 'WEBP', quality=88, method=6)


def main():
    art = Image.open(ASSETS / 'icon-source.png').convert('RGBA')
    make_icon(art, 512, maskable=False).save(ICONS / 'icon-512.png', optimize=True)
    make_icon(art, 192, maskable=False).save(ICONS / 'icon-192.png', optimize=True)
    make_icon(art, 512, maskable=True).convert('RGB').save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(art, 180, maskable=False)
    if apple.mode == 'RGBA':
        bg = Image.new('RGB', apple.size, (5, 30, 25))
        bg.paste(apple, (0, 0), apple)
        apple = bg
    apple.save(ICONS / 'apple-touch-icon.png', optimize=True)

    og = make_og()
    og.save(ICONS / 'og-image.png', optimize=True)
    og.save(ASSETS / 'og.webp', 'WEBP', quality=85, method=6)
    write_svg()
    for kind in ('sun', 'cloud', 'rain', 'wind'):
        weather_icon(kind)
    print('icons written:', sorted(p.name for p in ICONS.iterdir()))
    print('weather written:', sorted(p.name for p in WEATHER.iterdir()))


if __name__ == '__main__':
    main()
