"""Modular prop kit for the Neon Paws levels. All sizes/centres are in GAME coordinates (x right, y up, z to the camera).
Every prop is a low-poly mesh with a baked vertical colour gradient (cheap ambient occlusion). Data for the game
travels as glTF extras: kind = solid | knock | interact | pickup | checkpoint | spawn | trigger | light | bounds | door."""
import math
import bpy
from common import mat, box, cyl, sphere, empty, plane, bmesh, make, G, paint_noise, hexrgb, vc

BASE = mat('Base', '#ffffff', 0.85, vcol=True)
NEON = {c: mat('Neon_' + c, '#101010', 0.4, emit=h) for c, h in {'pink': '#ff9fc4', 'cyan': '#8fe8ff', 'yellow': '#ffe08a', 'green': '#b4f08a', 'violet': '#c6a8ff'}.items()}
PAL = {  # (bottom, top) vertex colours: warm, soft, sunlit pastels
    'brick': ('#b9786f', '#eab3a2'), 'concrete': ('#b9aabf', '#efe3ef'), 'metal': ('#93a4bf', '#d7e3f4'), 'rust': ('#cc805c', '#f6bb90'),
    'wood': ('#b07a4e', '#eebd8a'), 'plant': ('#5fa65e', '#aee082'), 'terracotta': ('#cc6a44', '#f79b72'), 'cushion': ('#f070a6', '#ffbad6'),
    'cloth': ('#7890dc', '#b2c6f8'), 'rose': ('#f2709e', '#ffc2d8'), 'sun': ('#f2b52e', '#ffe58a'), 'lily': ('#f0e6f8', '#ffffff'), 'lilac': ('#a07ad8', '#d9c0ff'), 'cap': ('#e27a8e', '#ffb8c4'), 'stalk': ('#d8c8d8', '#fff0f4'), 'robot': ('#cfa982', '#f6dcb2'), 'dark': ('#75648a', '#a392b8'),
}

def solid(name, size, center, pal='concrete', extras=None, is_solid=True):
    ex = {'kind': 'solid'} if is_solid else {}
    ex.update(extras or {})
    return box(name, size, center, BASE, ex, vcol=PAL[pal])

def deco(name, size, center, pal='concrete', extras=None):
    return solid(name, size, center, pal, extras, is_solid=False)

def neon_bar(name, size, center, color='pink', extras=None):
    return box(name, size, center, NEON[color], extras)

def pot(name, center, extras):
    o = cyl(name, 0.2, 0.36, center, BASE, extras, seg=10, r2=0.15)
    paint(o, 'terracotta'); return o

def bush(name, center, r=0.45):
    o = sphere(name, r, center, BASE, scale=(1, 0.8, 1), seg=(8, 5))
    paint(o, 'plant'); return o

def paint(o, pal):
    from common import color_layer
    bm = bmesh.new(); bm.from_mesh(o.data); layer = color_layer(bm)
    lo, hi = PAL[pal]; cb, ct = vc(lo), vc(hi); zs = [v.co.z for v in bm.verts]; z0, z1 = min(zs), max(zs)
    for f in bm.faces:
        for l in f.loops:
            t = 0 if z1 == z0 else (l.vert.co.z - z0) / (z1 - z0); l[layer] = tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(3)) + (1.0,)
    bm.to_mesh(o.data); bm.free()
    ca = o.data.color_attributes; ca.active_color = ca['Col']; ca.render_color_index = list(ca).index(ca['Col'])

def pipe_x(name, length, center, r=0.08, pal='metal'):
    """A horizontal pipe along game x (decoration)."""
    o = cyl(name, r, length, G_free(center), BASE, seg=8)
    o.rotation_euler = (0, math.pi / 2, 0); paint(o, pal); return o

def pipe_v(name, h, center, r=0.08, pal='metal', extras=None):
    o = cyl(name, r, h, center, BASE, extras, seg=8); paint(o, pal); return o

def G_free(c): return c

def floor(name, w, d, center, base='#3a3050', noise=0.25, seed=1):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=max(1, int(w // 1.5)), y_segments=max(1, int(d // 1.5)), size=0.5)
    bmesh.ops.scale(bm, vec=(w, d, 1), verts=bm.verts)
    paint_noise(bm, base, noise, seed)
    return make(name, bm, BASE, G(*center))

def robot(name, x, z, sit=True, accent='cyan'):
    """A static Tinker: boxy body, head with a neon eye. Animated Tinkers arrive in M3."""
    h = 0.0 if sit else 0.35
    solid(name + '_legs', (0.7, 0.3, 0.5), (x, 0.15 + h, z), 'rust')
    solid(name + '_body', (0.8, 0.8, 0.55), (x, 0.7 + h, z), 'robot')
    deco(name + '_head', (0.5, 0.42, 0.45), (x, 1.3 + h, z), 'metal')
    neon_bar(name + '_eye', (0.34, 0.1, 0.05), (x, 1.32 + h, z + 0.24), accent)

SOFT = {'#ff3fa4': '#ffa0c0', '#34e1ff': '#9fe6ff', '#a05cff': '#c9a8ff', '#ffb060': '#ffc585', '#ff7a3a': '#ffab70', '#ffd9a0': '#ffe2b4', '#ffd23f': '#ffe08a', '#7cff3a': '#b8f08a'}
def light(name, pos, color, intensity=12, dist=12):
    return empty(name, pos, {'kind': 'light', 'color': SOFT.get(color, color), 'intensity': intensity, 'dist': dist})

def point(name, pos, kind, extras=None):
    ex = {'kind': kind}; ex.update(extras or {}); return empty(name, pos, ex)

# ---------------------------------------------------------------- M3 additions
def stall(name, cx, cz, w, d, top, pal='wood', awning='pink'):
    """A market counter with a striped awning on two poles."""
    solid(name + '_counter', (w, top, d), (cx, top / 2, cz), pal)
    for s in (-1, 1): deco(name + f'_pole{s}', (0.12, 2.6, 0.12), (cx + s * (w / 2 - 0.1), 1.3, cz - d / 2 + 0.1), 'metal')
    neon_bar(name + '_awning', (w + 0.4, 0.14, d + 0.9), (cx, 2.65, cz - 0.2), awning)

def neon_ball(name, r, center, color='yellow', scale=(1, 1, 1), extras=None):
    return sphere(name, r, center, NEON[color], scale=scale, extras=extras, seg=(10, 7))

def lantern(name, x, y, z, color='yellow'):
    """A round paper lantern on a cord."""
    neon_ball(name, 0.17, (x, y, z), color, (1, 1.15, 1)); deco(name + '_cord', (0.02, 0.8, 0.02), (x, y + 0.55, z), 'dark')

def flowers(name, cx, cz, w, d, y, seed=1, n=6, kinds=('rose', 'sun', 'lily', 'lilac'), extras=None):
    """A little bed of flowers on top of a planter (decoration only)."""
    import random
    r = random.Random(seed)
    for i in range(n):
        x, z = cx + (r.random() - 0.5) * (w - 0.3), cz + (r.random() - 0.5) * (d - 0.3); h = 0.16 + r.random() * 0.16
        pipe_v(f'{name}_s{i}', h, (x, y + h / 2, z), 0.012, 'plant', extras)
        o = sphere(f'{name}_f{i}', 0.065 + r.random() * 0.03, (x, y + h + 0.04, z), BASE, extras=extras, scale=(1, 0.7, 1), seg=(8, 5)); paint(o, kinds[(i + seed) % len(kinds)])

def string_lights(name, x0, z0, x1, z1, y, n=9, sag=0.25, colors=('yellow', 'pink', 'cyan')):
    """A swag of tiny glowing bulbs between two points (the glow halos make it sparkle)."""
    for i in range(n):
        t = i / (n - 1); x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t; yy = y - sag * 4 * t * (1 - t)
        neon_ball(f'{name}_{i}', 0.07, (x, yy, z), colors[i % len(colors)])

def mushroom(name, x, z, s=1.0, color='cap'):
    """A soft mushroom; the cap is a gentle glow, so the cave feels like a nightlight."""
    o = cyl(name + '_stalk', 0.07 * s, 0.35 * s, (x, 0.175 * s, z), BASE, seg=8, r2=0.05 * s); paint(o, 'stalk')
    neon_ball(name + '_cap', 0.2 * s, (x, 0.38 * s, z), {'cap': 'pink', 'blue': 'cyan', 'gold': 'yellow'}.get(color, 'pink'), (1, 0.62, 1))


def jukebox(name, cx, cz):
    solid(name, (1.2, 1.7, 0.7), (cx, 0.85, cz), 'rust'); neon_bar(name + '_screen', (0.8, 0.5, 0.04), (cx - 0.0, 1.2, cz - 0.37), 'cyan', {'for': 'jukebox_on'})
    neon_bar(name + '_top', (1.0, 0.1, 0.5), (cx, 1.75, cz), 'pink')

def shard(name, x, y, z, ident):
    return neon_bar(name, (0.2, 0.28, 0.2), (x, y + 0.2, z), 'green', {'for': ident})

def prop_box(name, x, y, z, ident, pal='wood', size=(0.34, 0.26, 0.26)):
    return deco(name, size, (x, y + size[1] / 2, z), pal, {'for': ident})

def npc_blocker(name, x, z):
    solid(name, (0.7, 1.8, 0.6), (x, 0.9, z), 'dark', {'hidden': 1})

# ---------------------------------------------------------------- M4 additions (Undercroft)
def uv_lamp(name, x, z, r):
    """A UV lamp post: mites never enter its radius (extras kind=uvlamp, r in metres)."""
    solid(name + '_post', (0.3, 2.6, 0.3), (x, 1.3, z), 'metal'); neon_bar(name + '_tube', (0.5, 0.14, 0.14), (x, 2.5, z), 'violet'); neon_bar(name + '_glow', (0.14, 0.9, 0.14), (x, 1.8, z + 0.2), 'violet')
    return point(name, (x, 0, z), 'uvlamp', {'r': r})

def valve(name, x, z):
    deco(name + '_post', (0.2, 1.2, 0.2), (x, 0.6, z), 'rust'); neon_bar(name + '_wheel', (0.55, 0.55, 0.1), (x, 1.15, z + 0.12), 'yellow')

def gate(name, cx, cz, w, h, d, ident):
    """A floodgate that starts OPEN (not solid until the valve closes it): extras door + open."""
    return solid(name, (w, h, d), (cx, h / 2, cz), 'rust', {'door': ident, 'open': 1})

def nest(name, x, z, face=1):
    deco(name, (0.6, 1.0, 1.6), (x, 0.5, z), 'dark'); neon_bar(name + '_eyes', (0.05, 0.12, 0.5), (x - face * 0.28, 0.6, z), 'pink')


# ---------------------------------------------------------------- v1.3 additions (the cosy epilogue: Firefly Garden, Yarn Cafe)
def yarn_ball(name, x, y, z, ident, pal='cushion', r=0.16):
    """A ball of yarn you can pick up."""
    o = sphere(name, r, (x, y + r, z), BASE, extras={'for': ident}, seg=(10, 7)); paint(o, pal); return o

def drop_prop(name, x, y, z, ident, pal='metal', r=0.14):
    """A small round-bellied thing (a watering can, a milk jug): a sphere with a lid."""
    o = sphere(name, r, (x, y + r, z), BASE, extras={'for': ident}, scale=(1, 1.1, 1), seg=(10, 7)); paint(o, pal)
    deco(name + '_lid', (r * 1.2, 0.06, r * 1.2), (x, y + r * 2.15, z), pal, {'for': ident}); return o

def armchair(name, cx, cz, face=1, pal='cloth'):
    """A chunky armchair: seat, back and two arms (solid, low)."""
    solid(name + '_seat', (1.1, 0.45, 1.0), (cx, 0.225, cz), pal)
    deco(name + '_back', (1.1, 0.7, 0.22), (cx, 0.8, cz - face * 0.4), pal)
    for s in (-1, 1): deco(name + f'_arm{s}', (0.22, 0.35, 1.0), (cx + s * 0.55, 0.62, cz), pal)

def table_round(name, cx, cz, r=0.55, h=0.6, pal='wood'):
    o = cyl(name + '_top', r, 0.08, (cx, h, cz), BASE, {'kind': 'solid'}, seg=14); paint(o, pal)
    solid(name + '_leg', (0.16, h, 0.16), (cx, h / 2, cz), pal)
