#!/usr/bin/env python3
"""Convert Blender renders to WebP and generate People Simulator 3D icons + OG."""
import json
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
RENDERS = PROJECT / 'blender' / 'renders'
TOPO = PROJECT / 'data' / 'us-states-10m.json'
ASSETS = PROJECT / 'assets'
ICONS = PROJECT / 'icons'
for folder in (ASSETS, ICONS):
    folder.mkdir(parents=True, exist_ok=True)

CYAN = '#22d3ee'
VIOLET = '#a78bfa'
PINK = '#f472b6'
GOLD = '#ffd166'
MINT = '#34d399'
INK = '#081226'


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
    # base aurora square
    S = 1024
    base = gradient(S, hex_rgb('#0b1730'), hex_rgb('#080f20'))
    base = radial_glow(base, (int(S * 0.15), int(S * 0.1)), int(S * 0.55), hex_rgb(CYAN), 0.55)
    base = radial_glow(base, (int(S * 0.92), int(S * 0.22)), int(S * 0.5), hex_rgb(VIOLET), 0.5)
    base = radial_glow(base, (int(S * 0.5), int(S * 1.03)), int(S * 0.55), hex_rgb(PINK), 0.4)
    canvas = base.convert('RGBA')
    src = RENDERS / 'icon.png'
    if src.exists():
        pic = Image.open(src).convert('RGB')
        inner = int(S * (0.72 if maskable else 0.86))
        pic = pic.resize((inner, inner), Image.LANCZOS).convert('RGBA')
        # soft rounded crop of the render
        rm = Image.new('L', (inner, inner), 0)
        ImageDraw.Draw(rm).rounded_rectangle((0, 0, inner - 1, inner - 1), radius=int(inner * 0.22), fill=255)
        # vignette the render edges into the icon bg with a gradient alpha mask
        alpha = rm
        pos = ((S - inner) // 2, (S - inner) // 2)
        canvas.paste(pic, pos, alpha)
        # glass ring border around the render
        ring = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        rd = ImageDraw.Draw(ring)
        pad = pos[0]
        rd.rounded_rectangle((pad, pad, S - pad, S - pad), radius=int(inner * 0.22),
                             outline=(255, 255, 255, 120), width=max(3, int(S * 0.005)))
        canvas = Image.alpha_composite(canvas, ring)
    else:
        d = ImageDraw.Draw(canvas)
        d.ellipse((S * 0.25, S * 0.25, S * 0.75, S * 0.75), fill=(*hex_rgb(CYAN), 255))
    # rounded corners for non-maskable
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
        row = lerp(hex_rgb('#0b1730'), hex_rgb('#070d1c'), t)
        for x in range(W):
            px[x, y] = row
    layer = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-200, -220, 520, 420), fill=hex_rgb(CYAN))
    d.ellipse((820, -220, 1420, 380), fill=hex_rgb(VIOLET))
    d.ellipse((240, 380, 920, 940), fill=hex_rgb(PINK))
    layer = layer.filter(ImageFilter.GaussianBlur(160))
    base = Image.blend(base, ImageChops.screen(base, layer), 0.34)
    canvas = base.convert('RGBA')

    card = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((44, 40, W - 44, H - 40), radius=44, fill=(255, 255, 255, 22), outline=(255, 255, 255, 90), width=2)
    canvas = Image.alpha_composite(canvas, card)

    # hero render on the right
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
    text.text((86, 92), 'BLENDER 3D  ·  COHORT OBSERVATORY', font=eyebrow_f, fill=(*hex_rgb(CYAN), 255))
    text.text((82, 128), 'People', font=title_f, fill=(255, 255, 255, 255))
    text.text((82, 190), 'Simulator 3D', font=title_f, fill=(*hex_rgb(CYAN), 255))
    text.text((86, 274), 'A living model of a day in the United States', font=sub_f, fill=(224, 242, 254, 255))
    text.text((86, 326), '51 states · 3 cohorts · 13 activities · 6 events', font=body_f, fill=(186, 203, 232, 255))
    text.text((86, 358), 'Extruded USA map built with Blender 5.3', font=body_f, fill=(186, 203, 232, 255))
    text.text((86, 390), 'Liquid Glass UI · EN/IT · offline PWA', font=body_f, fill=(186, 203, 232, 255))
    chips = ['Three.js local', 'Liquid Glass', 'Blender GLB']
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
    # badge icon bottom-left of hero
    badge_size = 112
    icon = make_icon(badge_size, False)
    canvas.alpha_composite(icon, (586, 400))
    text.text((86, 536), 'Local-first · no account · no tracking', font=small_f, fill=(148, 163, 184, 255))
    canvas.convert('RGB').save(ICONS / 'og-image.png', optimize=True)


def build_icon_svg():
    """Vector emblem: projected US silhouette from TopoJSON + ring + cohort dots."""
    topo = json.loads(TOPO.read_text(encoding='utf8'))
    tr = topo['transform']
    sx, sy = tr['scale']
    tx, ty = tr['translate']
    arcs = []
    for arc in topo['arcs']:
        x = y = 0.0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def albers(lon, lat, lon0, phi0, phi1, phi2):
        lam, phi = math.radians(lon), math.radians(lat)
        p1, p2, p0, l0 = map(math.radians, (phi1, phi2, phi0, lon0))
        n = (math.sin(p1) + math.sin(p2)) / 2
        C = math.cos(p1) ** 2 + 2 * n * math.sin(p1)
        rho = math.sqrt(max(0, C - 2 * n * math.sin(phi))) / n
        rho0 = math.sqrt(max(0, C - 2 * n * math.sin(p0))) / n
        th = n * (lam - l0)
        return rho * math.sin(th), rho0 - rho * math.cos(th)

    skip = {'Alaska', 'Hawaii', 'American Samoa', 'Guam', 'Commonwealth of the Northern Mariana Islands', 'Puerto Rico', 'United States Virgin Islands'}

    def ring(ids):
        pts = []
        for ai in ids:
            seq = arcs[ai] if ai >= 0 else list(reversed(arcs[-ai - 1]))
            if pts and abs(pts[-1][0] - seq[0][0]) < 1e-9 and abs(pts[-1][1] - seq[0][1]) < 1e-9:
                pts.extend(seq[1:])
            else:
                pts.extend(seq)
        if len(pts) > 1 and abs(pts[0][0] - pts[-1][0]) < 1e-9 and abs(pts[0][1] - pts[-1][1]) < 1e-9:
            pts = pts[:-1]
        return pts

    raw = []
    bounds = [1e9, -1e9, 1e9, -1e9]
    for g in topo['objects']['states']['geometries']:
        name = g['properties']['name']
        if name in skip:
            continue
        polys = g['arcs'] if g.get('type') == 'MultiPolygon' else [g['arcs']]
        for poly in polys:
            pts = ring(poly[0])
            if len(pts) < 3:
                continue
            proj = []
            for lon, lat in pts:
                x, y = albers(lon, lat, -96, 37.5, 29.5, 45.5)
                proj.append((x, y))
                bounds[0] = min(bounds[0], x); bounds[1] = max(bounds[1], x)
                bounds[2] = min(bounds[2], y); bounds[3] = max(bounds[3], y)
            raw.append(proj)
    # fit silhouette into 64x64 icon coords: x 10..54, y centered around 24..44
    target_w = 44
    scale = target_w / (bounds[1] - bounds[0])
    mx = (bounds[0] + bounds[1]) / 2
    my = (bounds[2] + bounds[3]) / 2
    def rdp(pts, eps):
        if len(pts) < 3:
            return pts
        ax, ay = pts[0]
        bx, by = pts[-1]
        dx, dy = bx - ax, by - ay
        den = math.hypot(dx, dy) or 1.0
        best_i, best_d = 0, -1.0
        for i in range(1, len(pts) - 1):
            px, py = pts[i]
            d = abs(dx * (ay - py) - (ax - px) * dy) / den
            if d > best_d:
                best_i, best_d = i, d
        if best_d <= eps:
            return [pts[0], pts[-1]]
        left = rdp(pts[:best_i + 1], eps)
        right = rdp(pts[best_i:], eps)
        return left[:-1] + right

    subpaths = []
    for proj in raw:
        px_pts = [(32 + (x - mx) * scale, 33 - (y - my) * scale) for x, y in proj]
        area = 0.0
        for i in range(len(px_pts)):
            x1, y1 = px_pts[i]
            x2, y2 = px_pts[(i + 1) % len(px_pts)]
            area += x1 * y2 - x2 * y1
        if abs(area) / 2 < 0.35:
            continue
        simple = rdp(px_pts, 0.32)
        if len(simple) < 3:
            continue
        subpaths.append(''.join(f"{'M' if i == 0 else 'L'}{x:.1f} {y:.1f}" for i, (x, y) in enumerate(simple)) + 'Z')
    map_paths = f'<path d="{" ".join(subpaths)}"/>'
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="People Simulator 3D">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#122447"/>
      <stop offset=".52" stop-color="#0b1730"/>
      <stop offset="1" stop-color="#171334"/>
    </linearGradient>
    <radialGradient id="g1" cx="18%" cy="12%" r="70%">
      <stop offset="0" stop-color="{CYAN}" stop-opacity=".65"/>
      <stop offset="1" stop-color="{CYAN}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="88%" cy="22%" r="65%">
      <stop offset="0" stop-color="{VIOLET}" stop-opacity=".6"/>
      <stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="map" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#67e8f9"/>
      <stop offset=".5" stop-color="#a78bfa"/>
      <stop offset="1" stop-color="#f472b6"/>
    </linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".8"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect width="64" height="64" rx="15" fill="url(#g1)"/>
  <rect width="64" height="64" rx="15" fill="url(#g2)"/>
  <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="13.8" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="1"/>
  <g fill="url(#map)" fill-opacity=".94" stroke="#0b1730" stroke-width=".35" stroke-linejoin="round">
    {map_paths}
  </g>
  <ellipse cx="42" cy="40" rx="9" ry="5.4" fill="none" stroke="{GOLD}" stroke-width="1.5" stroke-opacity=".95"/>
  <g>
    <circle cx="21" cy="44" r="2.4" fill="{CYAN}"/>
    <circle cx="27.5" cy="48" r="2" fill="{PINK}"/>
    <circle cx="33" cy="44.5" r="1.8" fill="{MINT}"/>
  </g>
  <rect x="7" y="6" width="50" height="14" rx="7" fill="url(#shine)" opacity=".07"/>
</svg>
'''
    (PROJECT / 'icon.svg').write_text(svg)


def main():
    convert_renders()
    icon = make_icon(1024, False)
    icon.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-512.png', optimize=True)
    icon.resize((192, 192), Image.LANCZOS).save(ICONS / 'icon-192.png', optimize=True)
    mask = make_icon(1024, True)
    bg = Image.new('RGB', mask.size, hex_rgb('#0a1328'))
    bg.paste(mask, (0, 0), mask)
    bg.resize((512, 512), Image.LANCZOS).save(ICONS / 'icon-maskable-512.png', optimize=True)
    apple = make_icon(180, False)
    bg = Image.new('RGB', apple.size, hex_rgb('#0a1328'))
    bg.paste(apple, (0, 0), apple)
    bg.save(ICONS / 'apple-touch-icon.png', optimize=True)
    make_og()
    build_icon_svg()
    print('assets', sorted(p.name for p in ASSETS.iterdir()))
    print('icons', sorted(p.name for p in ICONS.iterdir()))


if __name__ == '__main__':
    main()
