"""Prop kit of the Neon Paws levels (1.10.0). Sizes and centres are in GAME coordinates (x right, y up, z towards the camera).

Two layers, kept strictly apart: GAMEPLAY (colliders and data nodes, exactly what the layout code in make_level.py asks for) and ART (what you
see, built by art.py). solid() always writes a collider of the given size; the look is chosen from the name and the palette, or left to
dress.py when the name is in SKIP. Data travels as glTF extras: kind = solid | knock | interact | pickup | checkpoint | spawn | ..."""
import math, random
import numpy as np
from art import *

A = Art(7); NODES, COLL, MOV, SKIP = [], [], {}, set()
PAL = {'brick': '#b5624c', 'concrete': '#b9aea6', 'metal': '#6f8a99', 'rust': '#b8683f', 'wood': '#a8703f', 'plant': '#4f8a4c', 'terracotta': '#cf6a45', 'cushion': '#e0607e', 'cloth': '#4f78a8', 'rose': '#e58a9e', 'sun': '#eab04a',
    'lily': '#f7ecd8', 'lilac': '#8f6fb8', 'cap': '#d9566a', 'stalk': '#efe0cc', 'robot': '#d9b98c', 'dark': '#4a4058'}
LAY = {'brick': 'brick', 'concrete': 'paving', 'metal': 'metal', 'rust': 'copper', 'wood': 'wood', 'plant': 'moss', 'cushion': 'cloth', 'cloth': 'cloth', 'rose': 'cloth', 'lilac': 'cloth'}
LEDGE = '#f1dcae'                                                              # the one colour of every edge Pip can climb to
KEY = lambda n: any(n == k or (k.endswith('*') and n.startswith(k[:-1])) for k in SKIP)

# ---------------------------------------------------------------- gameplay layer
def empty(name, center, extras=None, parent=None): NODES.append((name, center, extras or {}))
def point(name, pos, kind, extras=None): empty(name, pos, {'kind': kind, **(extras or {})})
def light(name, pos, color, intensity=12, dist=12):
    point(name, pos, 'light', {'color': color, 'intensity': intensity, 'dist': dist}); A.lamp(pos, color, intensity * 1.6, .25)
class movable:
    """Everything drawn inside belongs to one node the story can move, show or hide."""
    def __init__(s, name, center, extras): s.n = {'name': name, 'pos': tuple(center), 'extras': dict(extras), 'for': extras.get('for') or None, 'door': extras.get('door')}
    def __enter__(s): s.o = A.node; A.node = s.n; return s
    def __exit__(s, *_): A.node = s.o
def node_for(name, center, extras): return movable(name, center, {k: v for k, v in extras.items() if k in ('for', 'door', 'id') or (k == 'kind' and v == 'knock')}) if extras and (extras.get('for') or extras.get('door') or extras.get('kind') == 'knock') else None
class nothing:
    def __enter__(s): return s
    def __exit__(s, *_): pass

def solid(name, size, center, pal='concrete', extras=None, is_solid=True):
    ex = {**({'kind': 'solid'} if is_solid else {}), **(extras or {})}
    if ex.get('kind') == 'solid': COLL.append((name, center, size, {**{k: v for k, v in ex.items()}, 'hidden': 1}))
    if ex.get('hidden') or KEY(name): return
    with node_for(name + ('_art' if ex.get('kind') == 'solid' else ''), center, ex) or nothing(): look(name, size, center, pal, ex)
def deco(name, size, center, pal='concrete', extras=None): return solid(name, size, center, pal, extras, is_solid=False)

LOOKS = {}                                                                      # name prefix -> drawing function(size, centre, colour): little things with a shape of their own (dress.py)
def hook(name, size, c, col):
    k = max((k for k in LOOKS if name.startswith(k)), key=len, default=None)
    if k: LOOKS[k](size, c, col)
    return k
def look(name, size, c, pal, ex):
    """The default look of a block, by name first and by palette otherwise."""
    if hook(name, size, c, PAL[pal]): return
    n = name.lower(); w, h, d = size; col = PAL[pal]; small = max(size) < .75; low = c[1] - h / 2 < .02; sk = 'y' if low else ''
    if pal == 'wood' and any(k in n for k in ('crate', 'step', 'stool', 'chair', 'perch')) or 'crate' in n: return crate(size, c, seed=sum(map(ord, name)))
    if 'planter' in n or 'bed' in n: return planter(size, c)
    if 'post' == n or n.startswith('post'): return scratch_post(size, c) if d == w and h <= 1.05 else A.box(size, c, col, LAY.get(pal, 'plaster'), 1.0, skip=sk)
    if 'bench' in n or 'jetty' in n or 'rack' in n: return bench(size, c)
    if 'barrel' in n: return barrel(size, c)
    if 'hedge' in n: return hedge(size, c)
    if 'cushion' in n or 'pile' in n: return cushion(size, c, col)
    if 'counter' in n or 'desk' in n or 'table' in n or 'trolley' in n or 'shelf' in n: return cabinet(size, c, col if pal == 'wood' else '#b98a5c')
    if 'picnic' == n or 'rug' in n or 'scarf' in n: return rug(size, c, n)
    if pal == 'concrete' or 'ledge' in n or 'platform' in n: return stone(size, c)
    if pal == 'plant': return hedge(size, c)
    if small: return A.box(size, c, col, LAY.get(pal, 'plaster'), .7, skip=sk)
    if pal == 'rust': A.box(size, c, col, 'copper', 1.0, skip=sk); return lip(size, c)
    if pal == 'metal': A.box(size, c, col, 'metal', 1.0, skip=sk); return
    A.box(size, c, col, LAY.get(pal, 'plaster'), 1.0, skip=sk)

# ---------------------------------------------------------------- the building blocks of the look
def lip(size, c, over=.02, t=.05):
    """A light, worn rim around the top: the sign for "you can stand here"."""
    w, h, d = size; y = c[1] + h / 2 - t / 2 + .002
    for s in (-1, 1): A.box((w + over * 2, t, .06), (c[0], y, c[2] + s * (d / 2 - .02)), LEDGE, 'wood', .7, bevel=.012); A.box((.06, t, d - .08), (c[0] + s * (w / 2 - .02), y, c[2]), LEDGE, 'wood', .7, bevel=.012)
def crate(size, c, seed=1, col=None):
    w, h, d = size; R = random.Random(seed); col = col or R.choice(('#a8703f', '#b98049', '#96643c', '#a87b52')); t = .07; A.box((w - .05, h - .02, d - .05), (c[0], c[1] - .008, c[2]), col, 'wood', 1.0, bevel=0, skip='y')
    f = mix(col, '#5a3622', .35)
    for sx in (-1, 1):
        for sz in (-1, 1): A.box((t, h - t, t), (c[0] + sx * (w / 2 - t / 2), c[1] - t / 2, c[2] + sz * (d / 2 - t / 2)), f, 'wood', .7, bevel=.01, skip='y')
    for s in (-1, 1):
        A.box((w - 2 * t, t, .035), (c[0], c[1] - h / 2 + t / 2 + .01, c[2] + s * (d / 2 - .018)), f, 'wood', .7, bevel=0); A.box((.035, t, d - 2 * t), (c[0] + s * (w / 2 - .018), c[1] - h / 2 + t / 2 + .01, c[2]), f, 'wood', .7, bevel=0)
    lip(size, c, 0, .07); k = min(.5, h * .55, w * .5)
    if h > .5: A.decal('stencil', (c[0], c[1], c[2] + d / 2 - .02), k, k, sub=(.08, .08, .92, .92))
    if h > .5: A.decal('stencil', (c[0] + w / 2 - .02, c[1], c[2]), k, k, math.pi / 2, sub=(.08, .08, .92, .92))
def stone(size, c, col='#a99f9b', layer='paving'):
    w, h, d = size; low = 'y' if c[1] - h / 2 < .02 else ''; A.box((w - .06, h - .1, d - .06), (c[0], c[1] - .05, c[2]), col, layer, 1.6, bevel=.03, skip=low + 'Y'); A.box((w, .1, d), (c[0], c[1] + h / 2 - .05, c[2]), mix(LEDGE, col, .25), 'paving', 1.6, bevel=.03, edge=.45)
def planter(size, c, col='#a8653f'):
    w, h, d = size; y0 = c[1] - h / 2
    for s in (-1, 1): A.box((w, h, .08), (c[0], c[1], c[2] + s * (d / 2 - .04)), col, 'wood', 1.0, bevel=.015, skip='y'); A.box((.08, h, d - .16), (c[0] + s * (w / 2 - .04), c[1], c[2]), col, 'wood', 1.0, bevel=.015, skip='y')
    A.box((w - .12, .04, d - .12), (c[0], y0 + h - .06, c[2]), '#4a3428', 'moss', 1.0, bevel=0, skip='xXyzZ'); lip(size, c, .015, .05)
def bench(size, c, col='#b07a48'):
    w, h, d = size; top = c[1] + h / 2; n = max(2, int(min(w, d) / .22)); lon = w >= d
    for i in range(n): k = (i + .5) / n - .5; A.box((w, .07, d / n - .025) if lon else (w / n - .025, .07, d), (c[0], top - .035, c[2] + k * d) if lon else (c[0] + k * w, top - .035, c[2]), mix(col, LEDGE, .35 + .12 * (i % 2)), 'wood', 1.0, bevel=.014)
    if h > .14:
        for sx in (-1, 1):
            for sz in (-1, 1): A.box((.1, h - .07, .1), (c[0] + sx * (w / 2 - .14), c[1] - .035, c[2] + sz * (d / 2 - .1)), '#5b6d78', 'metal', .7, bevel=.012, skip='y')
        A.box((w - .3, .05, .05) if lon else (.05, .05, d - .3), (c[0], c[1] - h * .2, c[2]), '#5b6d78', 'metal', .7, bevel=0)
def barrel(size, c, col='#a8573c'):
    w, h, d = size; r = min(w, d) / 2; A.lathe([(0, -h / 2), (r * .86, -h / 2), (r * .98, -h * .2), (r, 0), (r * .98, h * .2), (r * .88, h / 2 - .02), (r * .82, h / 2), (0, h / 2)], c, col, 14, 'wood', .7)
    for y in (-.3, .3): A.lathe([(r * .985, y * h - .03), (r * 1.01, y * h - .03), (r * 1.01, y * h + .03), (r * .985, y * h + .03)], c, '#4f5f6b', 14, 'metal', .7)
    A.lathe([(r * .7, h / 2), (r * .9, h / 2 + .005), (r * .92, h / 2 - .03)], c, LEDGE, 14, 'wood', .7)
def hedge(size, c, cols=('#3f7d4c', '#5b9c56', '#7fb35c')):
    w, h, d = size; A.box((w - .1, h - .06, d + .02), (c[0], c[1] - .03, c[2]), '#3f7a50', 'moss', 1.0, bevel=.12, skip='y'); R = A.rnd; n = int((w * d + 2 * h * (w + d)) * 9); long = w < d; L = max(w, d); s = (-1 if c[0] > 0 else 1) if long else (-1 if c[2] > 0 else 1)
    o = A.cast; A.cast = False                                                                   # two sheets that are never drawn, just off the hedge: the leaves take their light from them
    with A.at(c, (math.pi / 2 * s if long else (0 if s > 0 else math.pi))): off = min(w, d) / 2; top = A.quad('soft', (-L / 2, h / 2 + .15, -off), (L / 2, h / 2 + .15, -off), (L / 2, h / 2 + .15, off), (-L / 2, h / 2 + .15, off), cols[0], layer='moss', dens=.4); face = A.quad('soft', (-L / 2, h / 2, off + .2), (L / 2, h / 2, off + .2), (L / 2, -h / 2, off + .2), (-L / 2, -h / 2, off + .2), cols[0], layer='moss', dens=.4)
    top.emit = face.emit = -1; A.cast = o
    for _ in range(min(n, 110)):
        up = R.random() < .4; x, y, z = (R.random() - .5) * w, (R.random() - .5) * h, (R.random() - .5) * d; t = z / d if long else x / w; hu = .5 + t * (-s if long else s)
        if up: p, nn = (x, h / 2 - .04, z), (0, 1, 0)
        elif long: p, nn = (s * (w / 2 - .06), y, z), (s, .4, 0)
        else: p, nn = (x, y, s * (d / 2 - .02)), (0, .4, s)
        A.leaf(np.array(p) + c, np.array(nn) + ((R.random() - .5), R.random() * .5, (R.random() - .5)), .16 + .1 * R.random(), R.choice(cols), top if up else face, hu, .5 if up else .5 - y / h, .3, nn)
def cushion(size, c, col):
    w, h, d = size; A.ball(1, (c[0], c[1] - h * .1, c[2]), col, (w / 2, h * .62, d / 2), 18, 8, layer='cloth', scale=.7, dens=1.4); A.tube([(c[0] + math.cos(a) * w * .5, c[1] - h * .1, c[2] + math.sin(a) * d * .5) for a in np.linspace(0, 2 * math.pi, 17)], .022, mix(col, '#fff3dc', .6), 5, 1, smooth=False, caps=False, layer='cloth', scale=.7)
    A.ball(.045, (c[0], c[1] + h * .5, c[2]), '#ffe2a8', (1, .5, 1), 8, 4)
def cabinet(size, c, col='#a8703f'):
    w, h, d = size; top = c[1] + h / 2; A.box((w - .08, h - .08, d - .08), (c[0], c[1] - .04, c[2]), mix(col, '#7a4a34', .25), 'wood', 1.0, bevel=.02, skip='yY'); A.box((w, .08, d), (c[0], top - .04, c[2]), mix(LEDGE, col, .3), 'wood', 1.0, bevel=.022, edge=.4)
    A.box((w - .04, .09, d - .04), (c[0], c[1] - h / 2 + .045, c[2]), '#4d3a3a', 'wood', 1.0, bevel=0, skip='yY')
    if h < .5: return
    for ax, L, D in ((0, w, d), (1, d, w)):
        n = max(1, round(L / .75)); pw = (L - .2) / n
        for s in (-1, 1):
            for i in range(n):
                k = -L / 2 + .1 + pw * (i + .5); pc = (c[0] + k, c[1] - .02, c[2] + s * (D / 2 - .035)) if ax == 0 else (c[0] + s * (D / 2 - .035), c[1] - .02, c[2] + k); A.box((pw - .08, h - .3, .03) if ax == 0 else (.03, h - .3, pw - .08), pc, mix(col, '#e8b27a', .28), 'wood', .7, bevel=.012)
                kb = (pc[0], pc[1] + h * .22, pc[2] + s * .03) if ax == 0 else (pc[0] + s * .03, pc[1] + h * .22, pc[2]); A.ball(.022, kb, '#e8b45a', seg=6, rings=3)
def rug(size, c, n=''):
    w, h, d = size; cell = 'check' if 'picnic' in n or 'scarf' in n else 'rug1' if 'mid' in n else 'rug0'; A.box((w, h, d), c, '#7a4a52', 'cloth', .7, bevel=0, skip='yY'); A.decal(cell, (c[0], c[1] + h / 2, c[2]), w, d, pitch=-math.pi / 2)
def scratch_post(size, c):
    w, h, d = size; y0 = c[1] - h / 2; A.box((w + .25, .06, d + .25), (c[0], y0 + .03, c[2]), '#8a5a3a', 'wood', .7, skip='y')
    A.lathe([(w * .38, y0 + .06), (w * .38, y0 + h - .1)], (c[0], 0, c[2]), '#d9b27a', 12, 'cloth', .7)
    for i in range(int(h / .075)): y = y0 + .1 + i * .075; A.lathe([(w * .38, y - .03), (w * .45, y), (w * .38, y + .03)], (c[0], 0, c[2]), '#e6c38c' if i % 4 else '#d9566a', 10, 'cloth', .7, dens=.4)
    A.ball(w * .5, (c[0], y0 + h - .06, c[2]), '#e0607e', (1, .4, 1), 12, 5, layer='cloth', scale=.7)

def neon_bar(name, size, center, color='pink', extras=None):
    if KEY(name): return
    ax = int(np.argmax(size)); r = min(.045, max(.012, sorted(size)[1] / 2.4)); L = size[ax] / 2; u = np.zeros(3); u[ax] = 1; c = np.array(center, float); mv = node_for(name, center, extras)
    with mv or nothing():
        if hook(name, size, center, NEON[color]): return
        if sorted(size)[1] > .3: A.box(size, c, '#2c3448', 'metal', .7, bevel=.02); A.quad('neon', *[c + p for p in screen_pts(size)], NEON[color], emit=0); return
        A.neon([c - u * (L - .04), c + u * (L - .04)], color, r, 1, smooth=False)
        for s in (-1, 1): A.box(tuple(.06 if i == ax else r * 3.4 for i in range(3)), c + u * s * (L - .03), '#4a5a68', 'metal', .7, bevel=.01)
        if not (extras or {}).get('for'):
            for i in range(max(1, round(L * 2 / 1.2))): A.glow(c + u * (-L + (i + .5) * 2 * L / max(1, round(L * 2 / 1.2))), color, .8, .8)
def screen_pts(size):
    w, h, d = np.array(size) / 2 + .004; return [(-w, h, d), (w, h, d), (w, -h, d), (-w, -h, d)] if d <= w else [(w, h, d), (w, h, -d), (w, -h, -d), (w, -h, d)]
def neon_ball(name, r, center, color='yellow', scale=(1, 1, 1), extras=None):
    if KEY(name): return
    with node_for(name, center, extras) or nothing():
        if hook(name, (r * 2 * scale[0], r * 2 * scale[1], r * 2 * scale[2]), center, NEON[color]): return
        A.ball(r, center, NEON[color], scale, 12, 7, group='neon', dens=.2)
    if not (extras or {}).get('for'): A.glow(center, color, min(2.0, r * 5 + .25), .8)
def lantern(name, x, y, z, color='yellow'):
    """A stitched cloth lantern with a wooden ring, on a cord; it sways a little."""
    if KEY(name): return
    c = NEON[color]; r = .19; A.lathe([(r * .45, -r * 1.05), (r * .95, -r * .55), (r * 1.08, 0), (r * .95, r * .55), (r * .45, r * 1.05)], (x, y, z), mix(c, '#fff0d0', .25), 10, group='neon', dens=.2, sway=.25)
    for s in (-1, 1): A.lathe([(r * .3, s * r * 1.05 - .025), (r * .52, s * r * 1.05 - .025), (r * .52, s * r * 1.05 + .025), (r * .3, s * r * 1.05 + .025)], (x, y, z), '#7a4a34', 8, 'wood', .7, dens=.5)
    A.tube([(x, y + r, z), (x, y + .95, z)], .008, '#3a3048', 4, 1, smooth=False, dens=.3); A.tube([(x, y - r * 1.05, z), (x, y - r * 1.05 - .16, z)], .012, c, 4, 1, smooth=False, dens=.3, r1=.03); A.glow((x, y, z), color, 1.15, .9); A.lamp((x, y - .3, z), color, 9, .15)
def string_lights(name, x0, z0, x1, z1, y, n=9, sag=0.25, colors=('yellow', 'pink', 'cyan')):
    if KEY(name): return
    f = lambda t: (x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t); A.tube([f(t) for t in np.linspace(0, 1, 9)], .009, '#332b44', 4, 1, smooth=False, dens=.15)
    for i in range(n): p = np.array(f(i / (n - 1))); A.box((.03, .05, .03), p - (0, .03, 0), '#332b44', bevel=0, dens=.3); A.bulb(p - (0, .09, 0), colors[i % len(colors)], .045, .34)
    for t in (.25, .75): A.lamp(np.array(f(t)) - (0, .15, 0), colors[0], 7, .3)
def pot(name, center, extras=None):
    if KEY(name): return
    c = np.array(center, float)
    with node_for(name, center, extras or {}) or nothing(): A.lathe([(0, -.18), (.12, -.18), (.17, .08), (.17, .1), (.205, .1), (.205, .18), (.17, .18), (.165, .13), (0, .13)], c, '#cf6a45', 12, 'plaster', .7, cols=['#a84f36', '#b5573a', '#cf6a45', '#cf6a45', '#e08a5c', '#e08a5c', '#e08a5c', '#4a3428', '#4a3428']); [A.leaf(c + (0, .13, 0), (math.sin(a) * .7, 1.1, math.cos(a) * .7), .24, '#5b9c56', A.p[-1 - i], .5, .1, .3) for i, a in enumerate((0, 1.3, 2.5, 3.8, 5))] if (extras or {}).get('kind') == 'knock' else None
def bush(name, center, r=0.45):
    if not KEY(name): A.bush((center[0], center[1] + .1, center[2]), r, 55, flowers=('#ff9ab8', '#ffd76a', '#fff0d8'), nf=9)
def pipe_x(name, length, center, r=0.08, pal='metal'):
    if KEY(name): return
    x, y, z = center; L = length / 2; col = PAL[pal] if pal != 'dark' else '#332b44'
    if r <= .05: A.tube([(x - L, y + .1, z), (x - L / 2, y - .1, z), (x, y - .18, z), (x + L / 2, y - .1, z), (x + L, y + .1, z)], .014, col, 5, 2, dens=.2); return
    A.tube([(x - L, y, z), (x + L, y, z)], r, col, 10, 1, smooth=False, layer='copper' if pal == 'rust' else 'metal', scale=1.0, caps=False)
    for i in range(int(length / 2.4) + 1): A.tube([(x - L + .3 + i * 2.4, y, z), (x - L + .42 + i * 2.4, y, z)], r * 1.22, mix(col, '#fff3dc', .15), 10, 1, smooth=False, layer='metal', scale=.7)
def pipe_v(name, h, center, r=0.08, pal='metal', extras=None):
    if KEY(name): return
    x, y, z = center; col = PAL[pal]
    with node_for(name, center, extras or {}) or nothing():
        if r < .03: A.tube([(x, y - h / 2, z), (x + .01, y, z), (x, y + h / 2, z)], r, col, 5, 2, group='solid' if extras else 'soft', layer='moss' if not extras else 'plaster', sway=0 if extras else [0, 0, .1, .2, .3], dens=.4); return
        A.tube([(x, y - h / 2, z), (x, y + h / 2, z)], r, col, 9, 1, smooth=False, layer='copper' if pal == 'rust' else 'metal', scale=1.0, caps=False)
        for i in range(max(1, int(h / 1.6))): yy = y - h / 2 + .4 + i * 1.6; A.tube([(x, yy, z), (x, yy + .1, z)], r * 1.25, mix(col, '#fff3dc', .18), 9, 1, smooth=False, layer='metal', scale=.7)
def floor(name, w, d, center, base='#9a8f8c', noise=0.25, seed=1): FLOOR.update(w=w, d=d, c=center)
FLOOR = {}
def robot(name, x, z, sit=True, accent='cyan'):
    """A Tinker that is switched off: it sleeps on a crate until its street has light again."""
    h = 0.0 if sit else 0.35; solid(name + '_legs', (0.7, 0.3, 0.5), (x, 0.15 + h, z), 'rust', {'hidden': 1}); solid(name + '_body', (0.8, 0.8, 0.55), (x, 0.7 + h, z), 'robot', {'hidden': 1})
    crate((.7, .3, .5), (x, .15, z), 3); A.lathe([(0, 0), (.24, 0), (.33, .16), (.31, .44), (.2, .56), (0, .58)], (x, .3, z), '#c9a37a' if accent == 'cyan' else '#7fa596', 14, 'copper', .7); A.box((.34, .3, .05), (x, .56, z + .3), '#6a4a4a', 'cloth', .7, bevel=.02)
    A.ball(.055, (x, .6, z + .33), NEON[accent], (1, 1, .4), 8, 4, group='neon'); A.glow((x, .6, z + .36), accent, .3, .5)
    with A.at((x, 1.02, z + .05), R=rotx(.35)): A.lathe([(0, -.2), (.2, -.17), (.25, 0), (.22, .16), (.1, .24), (0, .25)], (0, .05, 0), '#e6d3b4' if accent == 'cyan' else '#b8cdb8', 14, 'plaster', .7); A.box((.3, .14, .05), (0, .04, .22), '#3d3450', bevel=.02); [A.box((.09, .014, .02), (q * .075, .03, .255), NEON[accent], bevel=0) for q in (-1, 1)]; A.tube([(0, .28, 0), (.03, .4, 0), (.1, .44, 0)], .012, '#8a6a4a', 5, 3)
    for s in (-1, 1): A.tube([(x + s * .3, .74, z), (x + s * .42, .5, z + .1), (x + s * .3, .34, z + .26)], .055, '#8a6a58', 7, 4, layer='copper', scale=.7); A.tube([(x + s * .16, .34, z + .15), (x + s * .18, .34, z + .42), (x + s * .18, .08, z + .46)], .07, '#8a6a58', 7, 4, layer='copper', scale=.7); A.box((.16, .09, .26), (x + s * .18, .045, z + .52), '#5a4a58', bevel=.03)

# ---------------------------------------------------------------- composed things
def awning(w, d, y, z, cols=('#e0607e', '#fff0d8'), drop=.32, n=None, x=0.0, yaw=0.0, base=(0, 0, 0)):
    """A sewn cloth awning with a scalloped edge that moves in the draught (local frame: the wall is at z = 0, it comes out towards +z)."""
    n = n or max(4, round(w / .4)); s = w / n
    with A.at(base, yaw):
        for i in range(n):
            x0 = x - w / 2 + i * s; c = cols[i % len(cols)]; P, N, S = [], [], []
            for k, (t, hh) in enumerate(((0, 0), (.5, -drop * .42), (1, -drop))): P.append([(x0 + s * q, y + hh, z + d * t) for q in (0, .5, 1)]); N.append([(0, 1, .35)] * 3); S.append([.1 * t] * 3)
            A.add('soft', P, N, c, 'cloth', .7, sway=S); P = [[(x0 + s * q, y - drop, z + d) for q in (0, .25, .5, .75, 1)], [(x0 + s * q, y - drop - .1 - .09 * math.sin(math.pi * q), z + d + .01) for q in (0, .25, .5, .75, 1)]]; A.add('soft', P, np.broadcast_to((0, .2, 1), (2, 5, 3)), mix(c, '#5a2f4a', .12), 'cloth', .7, sway=[[.1] * 5, [.45] * 5])
        for sx in (-1, 1): A.tube([(x + sx * (w / 2 - .03), y - .5, z), (x + sx * (w / 2 - .03), y - drop, z + d - .04)], .018, '#5b6d78', 5, 1, smooth=False)
def stall(name, cx, cz, w, d, top, pal='wood', awning_='pink', **k):
    solid(name + '_counter', (w, top, d), (cx, top / 2, cz), pal, None)
    c = {'pink': ('#e0607e', '#fff0d8'), 'cyan': ('#2f8f96', '#fff0d8')}.get(awning_, ('#eab04a', '#fff0d8'))
    for s in (-1, 1):
        for q in (-1, 1): A.cyl(.045, 2.6, (cx + s * (w / 2 - .1), 1.3, cz + q * (d / 2 - .1)), '#8a5a3a', seg=8, layer='wood', scale=1.0)
    awning(w + .5, d * .5 + .55, 2.95, 0, c, .4, base=(cx, 0, cz)); awning(w + .5, d * .5 + .55, 2.95, 0, c, .4, base=(cx, 0, cz), yaw=math.pi); A.box((w + .3, .08, .08), (cx, 2.97, cz), '#8a5a3a', 'wood')
    for i in range(3): lantern(f'{name}_l{i}', cx + (i - 1) * w * .36, 2.2, cz + .1, ('yellow', 'pink', 'yellow')[i])
    A.lamp((cx, 2.2, cz), 'yellow', 40, .4)
def flowers(name, cx, cz, w, d, y, seed=1, n=6, kinds=('rose', 'sun', 'lily', 'lilac'), extras=None):
    if KEY(name): return
    r = random.Random(seed); C = {'rose': '#ff8fae', 'sun': '#ffcf4a', 'lily': '#fff4e0', 'lilac': '#b894f0'}
    with node_for(name, (cx, y, cz), extras or {}) or nothing():
        host = A.quad('soft', (cx - w / 2, y + .01, cz - d / 2), (cx + w / 2, y + .01, cz - d / 2), (cx + w / 2, y + .01, cz + d / 2), (cx - w / 2, y + .01, cz + d / 2), '#4a3a2c', n=(0, 1, 0), layer='moss', nu=2, nv=2)
        for i in range(int(n * 1.6)):
            u, v = r.random(), r.random(); x, z = cx + (u - .5) * (w - .16), cz + (v - .5) * (d - .16); h = .16 + r.random() * .22
            for k in range(3): a = r.random() * 6.28; A.leaf((x, y, z), (math.sin(a) * .5, 1, math.cos(a) * .5), h * (.8 + .4 * r.random()), r.choice(('#4f8a4c', '#6fa858')), host, u, v, .35)
            A.blossom((x, y + h, z), .05 + r.random() * .035, C[kinds[(i + seed) % len(kinds)]], host, u, v, (r.random() - .5, 1, r.random() * .8))
def mushroom(name, x, z, s=1.0, color='cap'):
    if KEY(name): return
    c = {'cap': 'pink', 'blue': 'cyan', 'gold': 'yellow'}.get(color, 'pink'); q = NEON[c]
    for dx, dz, k in ((0, 0, 1), (.24, .1, .55), (-.18, .16, .42)):
        k *= s; X, Z = x + dx * s, z + dz * s; A.lathe([(.06 * k, 0), (.045 * k, .18 * k), (.05 * k, .36 * k)], (X, 0, Z), '#f3e2c8', 8, dens=1.2); A.lathe([(.05 * k, .33 * k), (.2 * k, .33 * k), (.235 * k, .38 * k), (.19 * k, .49 * k), (.1 * k, .56 * k), (0, .575 * k)], (X, 0, Z), mix(q, '#ffffff', .1), 11, group='neon', cols=[mix(q, '#fff', .55) if False else '#fff0d8', '#fff0d8', q, q, q, q])
    A.glow((x, .4 * s, z), c, 1.1 * s, .8); A.lamp((x, .28 * s, z + .1), c, 7 * s, .15)
def jukebox(name, cx, cz):
    solid(name, (1.2, 1.7, 0.7), (cx, 0.85, cz), 'rust', {'hidden': 1}); f = cz - .35
    A.box((1.2, 1.15, .7), (cx, .575, cz), '#8a3f4a', 'wood', 1.0, bevel=.06, skip='y'); A.lathe([(.6, -.35), (.6, .35)], (cx, 1.12, cz), '#a84a56', 14, 'wood', 1.0, R=rotx(math.pi / 2), a0=math.pi / 2, a1=1.5 * math.pi); A.quad('solid', *[(cx + x, y, f - .003) for x, y in ((.55, 1.6), (-.55, 1.6), (-.55, .2), (.55, .2))], '#e8b45a', layer='metal')
    A.neon([(cx + .5, .25, f - .04), (cx + .5, 1.12, f - .04), (cx + .36, 1.5, f - .04), (cx, 1.66, f - .04), (cx - .36, 1.5, f - .04), (cx - .5, 1.12, f - .04), (cx - .5, .25, f - .04)], 'pink', .03, 4, 1.4)
    with movable(name + '_screen', (cx, 1.2, cz - .37), {'for': 'jukebox_on'}): A.decal('rose', (cx, 1.2, f - .012), .74, .74, math.pi, 1.0); A.neon([(cx + .34, .5, f - .04), (cx, .44, f - .04), (cx - .34, .5, f - .04)], 'yellow', .025)
def shard(name, x, y, z, ident):
    """A memory: a glowing button with a loop of thread."""
    with movable(name, (x, y + .2, z), {'for': ident}): A.lathe([(0, -.035), (.13, -.035), (.15, 0), (.13, .035), (.1, .02), (0, .02)], (x, y + .22, z), NEON['green'], 14, group='neon', R=rotx(math.pi / 2)); A.neon([(x - .04, y + .28, z + .03), (x + .1, y + .42, z + .03), (x + .02, y + .5, z), (x - .08, y + .42, z), (x + .04, y + .27, z + .03)], 'white', .012, 3)
def prop_box(name, x, y, z, ident, pal='wood', size=(0.34, 0.26, 0.26)):
    with movable(name, (x, y + size[1] / 2, z), {'for': ident}):
        if ident == 'cable': [A.lathe([(.13, k * .05), (.19, k * .05 + .025), (.13, k * .05 + .05)], (x, y, z), '#e0607e' if k % 2 else '#3d8f96', 14, 'cloth', .7) for k in range(3)]
        elif ident == 'paint': A.cyl(.13, .26, (x, y + .13, z), '#8fa3b0', seg=12, layer='metal', scale=.7); A.lathe([(0, .262), (.115, .262)], (x, y, z), '#ff7fa0', 12); A.tube([(x - .13, y + .2, z), (x, y + .38, z), (x + .13, y + .2, z)], .008, '#5b6d78', 4); A.tube([(x + .03, y + .24, z), (x + .13, y + .42, z + .05)], .015, '#b98049', 5, 1, smooth=False)
        else: A.box((.34, .2, .24), (x, y + .1, z), '#7f3f56', 'wood', .7, bevel=.025); A.box((.34, .03, .24), (x, y + .27, z - .1), '#a8566f', 'wood', .7, R=rotx(-1.0)); A.ball(.045, (x, y + .24, z), '#ffd76a', (1, 1.6, 1), 8, 5); A.ball(.03, (x, y + .33, z), '#fff0d8', seg=8, rings=4); A.tube([(x + .17, y + .1, z), (x + .24, y + .1, z), (x + .24, y + .17, z)], .01, '#e8b45a', 5, 1, smooth=False)
def npc_blocker(name, x, z): solid(name, (0.7, 1.8, 0.6), (x, 0.9, z), 'dark', {'hidden': 1})
def uv_lamp(name, x, z, r):
    """A UV lamp post: mites never enter its circle (extras kind=uvlamp, r in metres). The circle is drawn on the ground."""
    solid(name + '_post', (0.3, 2.6, 0.3), (x, 1.3, z), 'metal', {'hidden': 1}); A.lathe([(.24, 0), (.24, .12), (.12, .22), (.075, .4), (.06, 1.9), (.12, 2.0), (.12, 2.06), (.05, 2.12), (.05, 2.6)], (x, 0, z), '#5b6d78', 12, 'metal', .7)
    A.lathe([(.16, 2.14), (.24, 2.3), (.24, 2.62), (.16, 2.78), (0, 2.82)], (x, 0, z), '#b58cff', 12, group='neon'); A.lathe([(0, 2.98), (.3, 2.74), (.34, 2.72)], (x, 0, z), '#8a5a3a', 12, 'copper', .7); A.glow((x, 2.45, z), 'violet', 2.0); A.lamp((x, 2.2, z), 'violet', 90, .2)
    A.neon([(x + r * math.cos(a), .012, z + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 33)], 'violet', .014, 1, smooth=False, seg=4); return point(name, (x, 0, z), 'uvlamp', {'r': r})
def valve(name, x, z):
    A.cyl(.1, 1.1, (x, .55, z), '#b8683f', seg=10, layer='copper', scale=.7); A.cyl(.17, .1, (x, .05, z), '#8a5a3a', seg=10, layer='copper', scale=.7); ring = [(x + .27 * math.cos(a), 1.15 + .27 * math.sin(a), z + .14) for a in np.linspace(0, 2 * math.pi, 17)]; A.neon(ring, 'yellow', .035, 1, smooth=False, halo=1.2)
    for a in (0, math.pi / 3, 2 * math.pi / 3): A.tube([(x - .26 * math.cos(a), 1.15 - .26 * math.sin(a), z + .14), (x + .26 * math.cos(a), 1.15 + .26 * math.sin(a), z + .14)], .018, '#d9566a', 6, 1, smooth=False)
    A.tube([(x, 1.15, z), (x, 1.15, z + .17)], .05, '#e8b45a', 8, 1, smooth=False)
def gate(name, cx, cz, w, h, d, ident):
    COLL.append((name, (cx, h / 2, cz), (w, h, d), {'kind': 'solid', 'door': ident, 'open': 1, 'hidden': 1}))
    with movable(name + '_art', (cx, h / 2, cz), {'door': ident}):
        for i in range(4): A.box((w, h / 4 - .03, d * .7), (cx, h / 8 + i * h / 4, cz), '#b8683f' if i % 2 else '#a85c3a', 'copper', 1.6, bevel=.03)
        for x in np.linspace(-w / 2 + .3, w / 2 - .3, 5): A.box((.16, h, d), (cx + x, h / 2, cz), '#5b6d78', 'metal', 1.0, bevel=.02)
def nest(name, x, z, face=1):
    if KEY(name): return
    s = face; A.lathe([(.62, 0), (.6, .3), (.45, .75), (.2, .98), (0, 1.02)], (x - s * .1, 0, z), '#6a5560', 14, 'moss', .7, wobble=.12)
    for q in (-.28, .1, .34): A.ball(.06, (x + s * .42, .4 + .25 * abs(q), z + q), NEON['red'], (.6, 1, 1), 7, 4, group='neon')
    A.glow((x + s * .5, .5, z), 'red', .9, .6)
def yarn_ball(name, x, y, z, ident, pal='cushion', r=0.16):
    with movable(name, (x, y + r, z), {'for': ident}): yarn(x, y, z, r, PAL[pal])
def yarn(x, y, z, r, col, lo=False):
    if lo: A.ball(r * .95, (x, y + r, z), col, seg=8, rings=5, layer='cloth', scale=.7); [A.tube([np.array((x, y + r, z)) + rotz(.5 + i * 1.3) @ np.array((r * math.cos(a), 0, r * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 9)], r * .1, mix(col, '#fff3dc', .25), 4, 1, smooth=False, caps=False, dens=.6) for i in range(2)]; return
    A.ball(r * .95, (x, y + r, z), mix(col, '#5a2040', .2), seg=12, rings=7, layer='cloth', scale=.7)
    for i in range(5):
        m = rotz(.5 + i * 1.2) @ rotx(i * .9); A.tube([np.array((x, y + r, z)) + m @ np.array((r * math.cos(a), r * .32 * (i % 3 - 1), r * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 11)], r * .085, mix(col, '#fff3dc', .12 * (i % 3)), 5, 1, smooth=False, caps=False, dens=.6)
def drop_prop(name, x, y, z, ident, pal='metal', r=0.14):
    col = PAL[pal]
    with movable(name, (x, y + r, z), {'for': ident}):
        if ident == 'can': A.lathe([(0, 0), (.13, 0), (.13, .22), (.1, .24), (.1, .25)], (x, y, z), col, 12, 'metal', .7); A.tube([(x + .12, y + .05, z), (x + .24, y + .14, z), (x + .3, y + .28, z)], .022, col, 6); A.lathe([(.02, 0), (.05, .05)], (x + .3, y + .27, z), '#e8b45a', 8); A.tube([(x - .12, y + .2, z), (x - .22, y + .16, z), (x - .12, y + .04, z)], .014, '#e8b45a', 5); A.tube([(x - .09, y + .24, z), (x, y + .36, z), (x + .09, y + .24, z)], .014, '#e8b45a', 5)
        elif ident == 'flour': A.lathe([(0, 0), (.17, 0), (.2, .1), (.18, .24), (.08, .3), (.12, .37), (.05, .36)], (x, y, z), '#f0e2c4', 12, 'cloth', .7); A.decal('s_bread', (x, y + .15, z + .195), .17, .17); A.tube([(x + .085 * math.cos(a), y + .3, z + .085 * math.sin(a)) for a in np.linspace(0, 6.283, 9)], .014, '#d9566a', 5, 1, smooth=False, caps=False)
        else: A.lathe([(0, 0), (.1, 0), (.14, .08), (.13, .18), (.075, .25), (.09, .32), (.085, .32), (.06, .26)], (x, y, z), '#fff4e4', 12, 'glaze', .7); A.tube([(x - .08, y + .28, z), (x - .19, y + .22, z), (x - .12, y + .1, z)], .016, '#7fa5c8', 5); A.lathe([(.142, .1), (.142, .13)], (x, y, z), '#4f78a8', 12)
def armchair(name, cx, cz, face=1, pal='cloth'):
    col = PAL[pal]; solid(name + '_seat', (1.1, 0.45, 1.0), (cx, 0.225, cz), pal, {'hidden': 1}); A.box((1.16, .3, .98), (cx, .22, cz), mix(col, '#5a2f4a', .25), 'cloth', .7, bevel=.09, skip='y'); A.ball(1, (cx, .38, cz + face * .05), col, (.46, .13, .42), 14, 6, layer='cloth', scale=.7)
    A.box((1.12, .78, .26), (cx, .72, cz - face * .4), col, 'cloth', .7, bevel=.12)
    for s in (-1, 1): A.box((.22, .36, .92), (cx + s * .5, .5, cz), col, 'cloth', .7, bevel=.1); A.lathe([(0, 0), (.04, 0), (.05, .08)], (cx + s * .46, 0, cz + face * .4), '#8a5a3a', 8)
    for i in (-1, 0, 1): A.ball(.028, (cx + i * .3, .84, cz - face * .265), '#ffe2a8', seg=7, rings=4)
def table_round(name, cx, cz, r=0.55, h=0.6, pal='wood'):
    COLL.append((name + '_top', (cx, h, cz), (r * 2 * .9749, .08, r * 2), {'kind': 'solid', 'hidden': 1})); COLL.append((name + '_leg', (cx, h / 2, cz), (.16, h, .16), {'kind': 'solid', 'hidden': 1}))
    A.lathe([(0, h - .04), (r - .03, h - .04), (r, h - .02), (r, h + .02), (r - .03, h + .04), (0, h + .04)], (cx, 0, cz), LEDGE, 20, 'wood', 1.0, cols=['#8a5a3a'] * 2 + ['#b98049', LEDGE, '#d9a468', '#d9a468']); A.lathe([(.26, 0), (.25, .04), (.07, .1), (.045, .3), (.08, h - .06)], (cx, 0, cz), '#6a4a4a', 10, 'metal', .7)
    A.cyl(.055, .09, (cx + .16, h + .085, cz - .1), '#7fc4c0', seg=9); A.lathe([(.0, h + .045), (.09, h + .05)], (cx + .16, 0, cz - .1), '#fff4e4', 9); A.lathe([(.05, 0), (.06, .09), (.03, .13)], (cx - .14, h + .04, cz + .06), '#e58a9e', 9); core = A.p[-1]; [A.leaf((cx - .14, h + .15, cz + .06), (math.sin(a) * .6, 1, math.cos(a) * .6), .13, '#6fa858', core, .5, .1, .2) for a in (0, 2, 4)]; A.blossom((cx - .14, h + .29, cz + .06), .05, '#ffcf4a', core)

# ---------------------------------------------------------------- architecture
def facade(base, yaw, L, H, col='#c98d6a', seed=1, dado='#2f7f86', win_every=2.6, first=3.9, rows=2, arch=False, signs=(), low_depth=.0, brick='#a5614d', cornice='#e8c89a', dark=.3, step=3.3, doors=(), awn=True):
    """A lived-in house front. Local frame: x along the wall from 0 to L, +z out of the wall, y up. Nothing below 2.4 m comes out more than a few centimetres,
    so what Pip sees is what Pip can walk along."""
    R = random.Random(seed); pick = lambda *a: R.choice(a)
    with A.at(base, yaw):
        n = max(1, round(L / 5)); seg = L / n
        for i in range(n):
            x = (i + .5) * seg; c = mix(col, pick('#d9a06a', '#a8606a', '#c9b07a', '#8f7a92'), .35 * R.random()); q = dict(nu=1, nv=1); A.quad('solid', (x - seg / 2, H, 0), (x + seg / 2, H, 0), (x + seg / 2, 1.18, 0), (x - seg / 2, 1.18, 0), c, layer=pick('plaster', 'plaster', 'brick'), scale=2.6 if i % 2 else 1.6, dens=.8)
        A.quad('solid', (0, 1.1, .035), (L, 1.1, .035), (L, .22, .035), (0, .22, .035), dado, layer='glaze', scale=1.6, dens=1.2); A.box((L, .1, .07), (L / 2, 1.15, .02), cornice, 'wood', 1.0, bevel=.02, skip='xXz'); A.quad('solid', (0, .24, .05), (L, .24, .05), (L, 0, .05), (0, 0, .05), '#6f6a72', layer='paving', scale=1.6); A.quad('solid', (0, .24, 0), (L, .24, 0), (L, .24, .05), (0, .24, .05), '#8a848a', layer='plaster')
        A.quad('solid', (0, .72, .0365), (L, .72, .0365), (L, .52, .0365), (0, .52, .0365), '#f0d9b0', layer='majolica', scale=.7)
        for y in ([3.25] if H > 4 else []): A.box((L, .16, .14), (L / 2, y, .05), cornice, 'plaster', 1.0, bevel=.03, skip='xXz'); A.box((L, .06, .2), (L / 2, y + .11, .08), mix(cornice, '#fff3dc', .4), 'plaster', 1.0, bevel=.015, skip='xXz')
        for i in range(n + 1): A.box((.26, H, .09), (min(L - .13, max(.13, i * seg)), H / 2, .02), mix(cornice, col, .45), 'plaster', 1.0, bevel=.025, skip='yYz')
        for r in range(rows):
            y = first + 1.0 + r * step; m = max(1, int(L / win_every)); g = L / m
            if y + 1 > H: break
            for i in range(m):
                x = (i + .5) * g + (R.random() - .5) * .3; k = R.randrange(8); lit = k != 6 and R.random() < .72; w = 1.0; h = 1.75
                A.decal(f'win{k if lit else 6}', (x, y, .02), w, h, emit=(.95 - .35 * R.random()) if lit else .06); A.box((w + .24, .09, .26), (x, y - h / 2 - .02, .1), cornice, 'plaster', 1.0, bevel=.02)
                for s in (-1, 1):
                    if R.random() < .8: A.box((.36, h * .8, .045), (x + s * (w / 2 + .2), y - .06, .05), pick('#2f7f86', '#cf6a45', '#4f8a4c', '#7a4a78'), 'wood', .7, bevel=.012, skip='z')
                f = R.random()
                if f < .34: A.box((w + .1, .2, .24), (x, y - h / 2 + .1, .2), '#b5573a', 'wood', .7, bevel=.02); box = A.p[-1]; [A.leaf((x + (R.random() - .5) * w, y - h / 2 + .18, .22 + R.random() * .08), (R.random() - .5, .6 - R.random(), .7), .2 + .1 * R.random(), pick('#4f8a4c', '#6fa858', '#7fb35c'), box, .5, .3, .4) for _ in range(12)]
                elif f < .5 and awn: awning(w + .4, .55, y + h / 2 + .12, 0, (pick('#e0607e', '#2f8f96', '#eab04a'), '#fff0d8'), .22, base=(x, 0, .02))
                elif f < .66 and r == 0: laundry_line(x, y - h / 2 + .1, g * .9, R)
        for x, cell in doors: A.box((1.16, 2.24, .1), (x, 1.12, .02), cornice, 'plaster', 1.0, bevel=.03, skip='yz'); A.decal(cell, (x, 1.06, .075), .98, 2.1, emit=0); A.box((1.3, .07, .36), (x, 2.32, .14), '#8a5a3a', 'wood', .7); A.bulb((x, 2.2, .2), 'yellow', .06, .8); A.lamp((x, 2.05, .4), 'yellow', 22, .15)
        for x, y, cell, w in signs: h = w * CELLS[cell][3] * 1.0 / CELLS[cell][2]; A.box((w + .06, h + .06, .06), (x, y, .07), '#5a4038', 'wood', .7, bevel=.015, skip='z'); A.decal(cell, (x, y, .105), w, h)
def laundry_line(x, y, w, R, z=.45):
    P = [(x - w / 2, y + .1, z), (x, y - .06, z), (x + w / 2, y + .1, z)]; A.tube(P, .007, '#e8dcc8', 4, 3, dens=.3); q = x - w / 2 + .12
    while q < x + w / 2 - .3:
        k = .24 + R.random() * .22; h = .3 + R.random() * .35; c = R.choice(('#f7ecd8', '#e58a9e', '#7fb5c8', '#eab04a', '#8fc4a0')); yy = y + .0; A.add('soft', [[(q, yy, z), (q + k, yy, z)], [(q, yy - h * .5, z + .02), (q + k, yy - h * .5, z + .02)], [(q + .01, yy - h, z), (q + k - .01, yy - h, z)]], np.broadcast_to((0, .15, 1), (3, 2, 3)), c, 'cloth', .7, sway=[[0, 0], [.4, .4], [.9, .9]]); q += k + .07
def street_lamp(x, z, h=3.0, side=1, power=60, color='yellow'):
    """A wall lamp on a curled bracket (nothing at cat height)."""
    A.tube([(x, h - .5, z), (x + side * .18, h - .1, z), (x + side * .5, h + .1, z), (x + side * .62, h - .08, z)], .024, '#3f4d5a', 6, 5, layer='metal'); X = x + side * .62; A.lathe([(.17, 0), (.1, .1), (.03, .16), (0, .17)], (X, h - .24, z), '#3d6f78', 12, 'metal', .7); A.ball(.095, (X, h - .29, z), NEON[color], seg=9, rings=6, group='neon'); A.glow((X, h - .3, z), color, 1.5); A.lamp((X, h - .42, z), color, power, .12)
def arch(x0, x1, z, spring, thick=.5, col='#c98d6a', depth=.6, y1=None, trim='#e8c89a', layer='brick', n=12):
    """A round arch across the way: from x0 to x1, springing at height `spring`, filled up to y1."""
    r = (x1 - x0) / 2; cx = (x0 + x1) / 2; y1 = y1 or spring + r + thick
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n; p, q = [np.array((cx - math.cos(t) * r, spring + math.sin(t) * r)) for t in (a, b)]; o1, o2 = [np.array((cx - math.cos(t) * (r + .22), spring + math.sin(t) * (r + .22))) for t in (a, b)]
        for s in (1, -1):
            zz = z + s * depth / 2; f = lambda e: (e[0], e[1], zz + s * .04); k = [f(o1), f(o2), f(q), f(p)]; k = k if s > 0 else [k[1], k[0], k[3], k[2]]; A.quad('solid', *k, mix(trim, '#c9a070', .3 * (i % 2)), layer='plaster', n=(0, 0, s)); t1, t2 = (p[0], y1, zz), (q[0], y1, zz); k = [t1, t2, (q[0], q[1], zz), (p[0], p[1], zz)]; k = k if s > 0 else [k[1], k[0], k[3], k[2]]; A.quad('solid', *k, col, layer=layer, scale=1.6, n=(0, 0, s))
        mid = (a + b) / 2; A.quad('solid', (p[0], p[1], z + depth / 2 + .04), (q[0], q[1], z + depth / 2 + .04), (q[0], q[1], z - depth / 2 - .04), (p[0], p[1], z - depth / 2 - .04), trim, layer='plaster', n=(math.cos(mid), -math.sin(mid), 0))
    A.quad('solid', (x0, y1, z - depth / 2), (x1, y1, z - depth / 2), (x1, y1, z + depth / 2), (x0, y1, z + depth / 2), trim, n=(0, 1, 0))
def skyline(ring, seed=1, h=(8, 20), w=(4, 8), emit=.55, base=-3, tint=('#ffffff', '#d8d8ff', '#ffe0d0'), roofs=('#7a4a5e', '#3f5f7a', '#8a5a4a')):
    """Far houses standing around the place: ring = list of (x, z, yaw, width) spans."""
    R = random.Random(seed)
    for x, z, yaw, L in ring:
        q = 0
        with A.at((x, 0, z), yaw):
            while q < L:
                W = w[0] + R.random() * (w[1] - w[0]); H = h[0] + R.random() * (h[1] - h[0]); zz = -R.random() * 2.5; c = R.randrange(2); reps = max(1, round(H / 5)); u0 = R.randrange(5) / 8
                for k in range(reps): y0, y1 = base + (H - base) * k / reps, base + (H - base) * (k + 1) / reps; A.decal(f'far{c}', (q + W / 2, (y0 + y1) / 2, zz), W, y1 - y0, emit=emit * (.7 + .3 * R.random()), tint=R.choice(tint), dens=.12, sub=(u0, 0, u0 + min(.375, round(W / 2.2) / 8), 1))
                rc = R.choice(roofs); f = R.random()
                if f < .4: A.lathe([(W * .5, 0), (W * .42, W * .25), (W * .2, W * .42), (.12, W * .5), (.08, W * .7), (0, W * .72)], (q + W / 2, H, zz - W * .3), rc, 10, 'scales', 2.6, dens=.12)
                elif f < .75: A.quad('solid', (q + W * .5, H + W * .4, zz - .4), (q + W * .5, H + W * .4, zz - .4), (q + W, H, zz + .1), (q, H, zz + .1), rc, n=(0, .5, .8), layer='scales', scale=2.6, dens=.12)
                else: A.box((W * .3, 2.2, .8), (q + W * .5, H + 1, zz - .4), rc, 'brick', 2.6, bevel=0, dens=.12)
                q += W * .96

# ---------------------------------------------------------------- writing the file
def finish(path, sky, wet=0.0, seed=1, quick=False, size=1024, samples=80):
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
    add_probe(); pack_d = pack(A.p, size); r = PROBE['p'].rect; PROBE['rect'] = {'u': r[0] + .5, 'v': r[1] + .5, 'rot': int(r[4]), 'size': size}; probes = probe_grid(size); lm = os.path.join(HERE, '..', 'textures', 'light-' + os.path.basename(path).replace('level-', '').replace('.glb', '.webp')); rng = bake(A, lm, sky, size, samples, quick); g = GLB()
    for n, p, s, ex in COLL: g.collider(n, p, s, ex)
    for n, p, ex in NODES: g.node(n, p, ex)
    tris = {}
    for grp in ('solid', 'soft', 'decal', 'neon', 'glass'):
        ps = [p for p in A.p if p.group == grp and p.node is None and p.emit != -1 and p is not PROBE.get('p')]
        if ps: tris[grp] = g.art('Art_' + grp, grp, ps, extras={'art': grp})
    mv = {}
    for p in A.p:
        if p.node: mv.setdefault((p.node['name'], p.group), []).append(p)
    seen = {}
    for (n, grp), ps in mv.items(): k = seen.get(n, 0); seen[n] = k + 1; tris['mov'] = tris.get('mov', 0) + g.art(n + (f'_{grp}' if k else ''), grp, ps, ps[0].node['pos'], {**({'part': ps[0].node['extras']['kind'], 'id': ps[0].node['extras']['id']} if k and 'kind' in ps[0].node['extras'] else ps[0].node['extras']), 'art': grp}, quant=False)
    g.node('Glows', (0, 0, 0), {'kind': 'glows', 'list': [v for q in A.glows for v in q]}); g.node('LightMap', (0, 0, 0), {'kind': 'lightmap', 'a': rng[0], 'b': rng[1], 'probe': probes, 'wet': wet, **{k: v for k, v in sky.items() if k in ('look',)}, 'steam': [v for q in A.steam for v in q], 'drips': [v for q in A.drips for v in q]})
    n = g.save(path); print('LEVEL', os.path.basename(path), n, 'bytes', tris, 'total', sum(tris.values()), 'texels/m', round(pack_d, 1), 'glows', len(A.glows), 'lamps', len(A.lamps))
PROBE = {}
def probe_grid(size):
    """An invisible sheet a cat's height above whatever ground is there; its light tells the game how bright the air is at every step."""
    b = next(e for n, p, e in NODES if e.get('kind') == 'bounds'); st = .5; nx, nz = int((b['maxx'] - b['minx']) / st) + 1, int((b['maxz'] - b['minz']) / st) + 1; return {'x': b['minx'], 'z': b['minz'], 's': st, 'nx': nx, 'nz': nz, **PROBE.get('rect', {})}
def add_probe():
    b = next(e for n, p, e in NODES if e.get('kind') == 'bounds'); st = .5; nx, nz = int((b['maxx'] - b['minx']) / st) + 1, int((b['maxz'] - b['minz']) / st) + 1; P = np.zeros((nz, nx, 3))
    for j in range(nz):
        for i in range(nx):
            x, z = b['minx'] + i * st, b['minz'] + j * st; y = 0
            for n, p, s, e in COLL:
                if e.get('door') or (e.get('hidden') and n.startswith('Block_')): continue
                if abs(x - p[0]) < s[0] / 2 + .05 and abs(z - p[2]) < s[2] / 2 + .05: y = max(y, p[1] + s[1] / 2)
            P[j, i] = (x, y + .3, z)
    o = A.node, A.cast; A.node, A.cast = None, False; q = A.add('solid', P, np.broadcast_to((0, 1, 0), P.shape), '#ffffff', lm=(1, 1)); A.node, A.cast = o; q.fixed = (nx, nz); U, V = np.meshgrid(np.linspace(0, 1, nx), np.linspace(0, 1, nz)); q.lu, q.lv = U.ravel(), V.ravel(); PROBE['p'] = q; return q
