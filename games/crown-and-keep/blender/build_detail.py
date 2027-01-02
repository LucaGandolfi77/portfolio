"""blender --background --factory-startup --python blender/build_detail.py -- --out public/textures [--only shingle,leaf] [--size 512]

Detail textures shared by every model. Each surface is a dense sculpt of one square tile (up to half a million faces: single
shingles, straws, leaves, chisel marks), baked with Cycles onto a flat square: normals, ambient occlusion, roughness and how
much lighter or darker each element is. Tiles repeat without a seam: noise is periodic and whatever crosses a side comes back
from the other one.

detail_normal.webp: normal x of every tile, then normal y. detail_maps.webp, half size: occlusion, roughness (for leaves:
where there is a leaf), tone. Grey tiles, four across, in the order of SURFACES.
"""
import math
import os
import random
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from ck.geo import SURFACES

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda name, other: argv[argv.index(name) + 1] if name in argv else other
out_dir, only, SIZE = opt('--out', 'public/textures'), opt('--only', ''), int(opt('--size', '512'))
GRID = 448


# ───────────── sculpting ─────────────
def noise(seed, fx, fy, spread=.6, n=GRID):
    """Periodic noise around fx, fy waves a tile; 0 mean, deviation 1."""
    rng = np.random.default_rng(seed)
    u, v = np.meshgrid(np.fft.fftfreq(n, 1 / n), np.fft.fftfreq(n, 1 / n))
    q = np.sqrt((u / fx) ** 2 + (v / fy) ** 2)
    f = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-((q - .6) / spread) ** 2)).real
    return (f - f.mean()) / f.std()


def grid():
    return np.meshgrid((np.arange(GRID) + .5) / GRID, (np.arange(GRID) + .5) / GRID)


def field(height, tone=0., rough=.8):
    """A sculpted sheet from a height map."""
    n = GRID
    i = np.arange(n + 1)
    x, y = np.meshgrid(i / n, i / n)
    wrap = lambda a: (np.broadcast_to(a, (n, n)))[np.ix_(i % n, i % n)].reshape(-1)
    k = np.arange((n + 1) * n).reshape(n, n + 1)[:, :-1].reshape(-1)
    return dict(p=np.column_stack([x.reshape(-1), y.reshape(-1), wrap(height)]), f=np.column_stack([k, k + 1, k + n + 2, k + n + 1]),
                tone=wrap(np.asarray(tone, float)), rough=wrap(np.asarray(rough, float)))


def sheet(w, l, nu, nv, shape, turn, at, tone, rough):
    """A small curved plate: shape(u, v) -> (x scale, z), u across -1..1, v along 0..1."""
    u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv))
    sx, z = shape(u, v)
    x, y = u * sx * w / 2, v * l
    c, s = math.cos(turn), math.sin(turn)
    p = np.column_stack([(x * c - y * s).reshape(-1) + at[0], (x * s + y * c).reshape(-1) + at[1], z.reshape(-1) + at[2]])
    k = np.arange(nu * (nv - 1)).reshape(nv - 1, nu)[:, :-1].reshape(-1)
    f = np.column_stack([k, k + 1, k + nu + 1, k + nu])
    return dict(p=p, f=f if l > 0 else f[:, ::-1], tone=np.full(len(p), float(tone)), rough=np.full(len(p), float(rough)))


def floor(rough):
    return dict(p=np.array([(-.5, -.5, 0), (1.5, -.5, 0), (1.5, 1.5, 0), (-.5, 1.5, 0)], float), f=np.array([(0, 1, 2, 3)]), tone=np.full(4, -1.), rough=np.full(4, float(rough)))


def join(parts):
    """All the pieces, with copies of those that cross a side."""
    out, base = dict(p=[], f=[], tone=[], rough=[]), 0
    for q in parts:
        lo, hi = q['p'].min(0), q['p'].max(0)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if (len(q['p']) == 4 and (dx or dy)) or hi[0] + dx < -.06 or lo[0] + dx > 1.06 or hi[1] + dy < -.06 or lo[1] + dy > 1.06:
                    continue
                out['p'].append(q['p'] + (dx, dy, 0)), out['f'].append(q['f'] + base), out['tone'].append(q['tone']), out['rough'].append(q['rough'])
                base += len(q['p'])
    return {k: np.concatenate(v) for k, v in out.items()}


def cells(seed, n, squash=1.0):
    """Distance to the edge between irregular cells, and a number for each cell."""
    rng = np.random.default_rng(seed)
    x, y = grid()
    d1, d2, who = np.full_like(x, 9.), np.full_like(x, 9.), np.zeros_like(x)
    for j in range(n):
        for i in range(n):
            cx, cy, k = (i + .5 * (j % 2) + .5 + rng.uniform(-.40, .40)) / n, (j + .5 + rng.uniform(-.30, .30)) / n, rng.uniform(-1, 1)
            dx, dy = np.abs(x - cx), np.abs(y - cy)
            dx, dy = np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy) * squash
            d = np.sqrt(dx ** 2 + dy ** 2) * n
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            who, d1 = np.where(near, k, who), np.where(near, d, d1)
    return d2 - d1, who


step = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))


def wood():
    x, _ = grid()
    bend = noise(1, 2, 1) * .012
    rings = np.sin((x + bend) * 2 * math.pi * 9 + noise(2, 5, 1) * 1.5)
    grain, fibre = noise(3, 60, 2.5), noise(4, 130, 5)
    cracks = step(noise(5, 26, 1.6), 1.5, 2.3)
    return field(rings * .0035 + grain * .0026 + fibre * .0010 - cracks * .020, rings * .25 + grain * .35 - cracks * .9, .74 + grain * .05 + cracks * .2)


def stone():
    chips = noise(11, 9, 9)
    pits = step(noise(12, 42, 42), 1.5, 2.4)
    strokes = noise(13, 34, 9)
    return field(np.tanh(chips) * .010 + strokes * .0028 + noise(14, 90, 90) * .0009 - pits * .010, chips * .22 + noise(15, 5, 5) * .16 - pits * .4, .86 + chips * .04)


def plaster():
    lumps, trowel = noise(21, 5, 7), noise(22, 9, 30)
    x, y = grid()
    edge, _ = cells(23, 3)
    cracks = (1 - step(edge + noise(24, 20, 20) * .035, .0, .035)) * step(noise(25, 2, 2), .1, .8)
    return field(lumps * .006 + trowel * .0026 + noise(26, 80, 80) * .0011 - cracks * .013, noise(27, 3, 3) * .25 + lumps * .12 - cracks * .6, .93 + trowel * .02)


def thatch():
    rng, parts = random.Random(31), [floor(1)]
    for row in range(5):
        for i in range(330):
            y = 1 - (row + rng.uniform(-.10, .34)) / 5
            z = .030 + .030 * rng.random()
            lift, arc = rng.uniform(.012, .034), rng.uniform(.004, .012)
            parts.append(sheet(.009 * rng.uniform(.7, 1.4), -.30, 4, 5, lambda u, v: (1 - .4 * v, (1 - u * u) * .004 + lift * v + arc * np.sin(v * 3.1)), rng.gauss(0, .10), (rng.random(), y, z), rng.gauss(0, .55), .82))
    return join(parts)


def shingle():
    rng, parts = random.Random(41), [floor(1)]
    rows = 6
    for row in range(rows):
        x = rng.random()
        end = x + 1
        while x < end - .02:
            w = min(rng.uniform(.10, .18), end - x)
            if end - x - w < .07:
                w = end - x
            ln, tilt, cup, tone = -(1.34 + rng.uniform(-.1, .1)) / rows, rng.uniform(.030, .044), rng.uniform(-.004, .007), rng.gauss(0, .55)
            ph = rng.uniform(0, 9)
            def shape(u, v, tilt=tilt, cup=cup, ph=ph):
                edge = np.maximum(np.abs(u) - .86, 0) / .14
                foot = np.maximum(v - .93, 0) / .07
                grain = np.sin(u * 17 + ph + np.sin(v * 5 + ph)) * .0011 + np.sin(u * 41 + ph * 2) * .0006
                return np.ones_like(u) * .965, .012 + tilt * v + cup * u * u + grain - edge ** 2 * .007 - foot ** 2 * .009
            parts.append(sheet(w, ln, 34, 26, shape, rng.gauss(0, .016), (x + w / 2, 1 - row / rows, 0), tone, .78 + rng.uniform(-.06, .06)))
            x += w
    return join(parts)


def leaf():
    rng, parts = random.Random(51), [floor(0)]
    for i in range(330):
        ln, tilt = rng.uniform(.10, .165), rng.uniform(-.02, .05)
        def shape(u, v, tilt=tilt):
            w = np.sin(np.clip(v, .02, .98) ** .8 * math.pi) ** .75
            return w, tilt * v + np.abs(u) * w * .020 - (v - .5) ** 2 * .05 + .012
        parts.append(sheet(ln * .62, ln, 9, 10, shape, rng.gauss(math.pi, .95), (rng.random(), rng.random(), .01 + .085 * (i / 330)), rng.gauss(.15, .45) + i / 330 * .4, 1))
    return join(parts)


def needle():
    rng, parts = random.Random(61), [floor(0)]
    for i in range(95):
        x, y, turn, ln, z = rng.random(), rng.random(), rng.gauss(math.pi, .35), rng.uniform(.20, .30), .01 + .07 * i / 95
        tone = rng.gauss(.1, .4) + i / 95 * .4
        ax, ay = -math.sin(turn), math.cos(turn)
        for j in range(22):
            t, side = (j + .5) / 22, 1 if j % 2 else -1
            size = ln * .36 * (1 - .65 * t)
            parts.append(sheet(.011, size, 3, 4, lambda u, v: (1 - .8 * v, (1 - u * u) * .004 + .012 * v - .018 * v * v), turn + side * rng.uniform(.75, 1.0), (x + ax * ln * t, y + ay * ln * t, z), tone, 1))
        parts.append(sheet(.012, ln, 3, 4, lambda u, v: (1 - .7 * v, (1 - u * u) * .006 + .004 * np.ones_like(v)), turn, (x, y, z), tone - .6, 1))
    return join(parts)


def bark():
    ridges = np.abs(noise(71, 8, 2.2)) + np.abs(noise(72, 15, 4)) * .5
    return field(np.minimum(ridges, 1.3) * .030 + noise(73, 50, 24) * .0022, np.clip(ridges, 0, 1.6) * .9 - .8, .92)


def rock():
    edge, who = cells(81, 4)
    planes = noise(82, 3, 3) * .022 + np.abs(noise(83, 7, 7)) * .012
    cracks = 1 - step(edge + noise(84, 14, 14) * .05, 0, .09)
    return field(planes + noise(85, 30, 30) * .0032 + noise(86, 90, 90) * .0012 - cracks * .018, noise(87, 4, 4) * .4 + who * .2 - cracks * .6, .84 + noise(88, 8, 8) * .05)


def cloth():
    x, y = grid()
    n = 26
    a, b = np.sin(x * math.pi * n), np.sin(y * math.pi * n)
    over = np.sign(a * b)
    weave = np.where(over > 0, np.abs(a) ** .6 * (1 - .35 * np.abs(b)), np.abs(b) ** .6 * (1 - .35 * np.abs(a)))
    return field(weave * .009 + noise(91, 3, 3) * .006, noise(92, 40, 40) * .2 + noise(93, 3, 3) * .25, .95)


def metal():
    dents = noise(101, 7, 7)
    scratches = step(noise(102, 3, 120), 1.9, 2.6) + step(noise(103, 120, 4), 2.1, 2.8)
    return field(dents * .0055 - scratches * .003 + noise(104, 60, 60) * .0005, noise(105, 5, 5) * .35 + scratches * .5, .36 + noise(106, 6, 6) * .09 + scratches * .22)


def paving():
    edge, who = cells(111, 6, 1.15)
    flat = step(edge + noise(112, 24, 24) * .02, .03, .30)
    return field(flat * .040 + who * flat * .007 + noise(113, 26, 26) * .0026 + noise(114, 80, 80) * .0010, who * .55 * flat - (1 - flat) * .9, .88 - flat * .06)


MAKE = dict(wood=wood, stone=stone, plaster=plaster, thatch=thatch, shingle=shingle, leaf=leaf, needle=needle, bark=bark, rock=rock, cloth=cloth, metal=metal, paving=paving)


# ───────────── baking ─────────────
def high(data):
    me = bpy.data.meshes.new('sculpt')
    p, f = data['p'], data['f']
    me.vertices.add(len(p)), me.loops.add(len(f) * 4), me.polygons.add(len(f))
    me.vertices.foreach_set('co', p.astype(np.float32).reshape(-1))
    me.loops.foreach_set('vertex_index', f.astype(np.int32).reshape(-1))
    me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 4)
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.update(calc_edges=True)
    a = me.attributes.new('maps', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', np.column_stack([np.clip(.5 + data['tone'] * .25, 0, 1), np.clip(data['rough'], 0, 1), np.zeros(len(p))]).astype(np.float32).reshape(-1))
    return me


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.threads_mode, sc.render.threads = 'FIXED', max(4, (os.cpu_count() or 8) // 2)
    sc.cycles.use_denoising = False
    sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = .09
    sc.view_settings.view_transform = 'Raw'
    bake = sc.render.bake
    bake.use_selected_to_active, bake.cage_extrusion, bake.max_ray_distance, bake.margin = True, .5, 0, 0
    mat = bpy.data.materials.new('sculpt')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    attr, emit, end = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
    attr.attribute_name = 'maps'
    nt.links.new(attr.outputs['Vector'], emit.inputs['Color']), nt.links.new(emit.outputs[0], end.inputs[0])
    me = bpy.data.meshes.new('flat')
    me.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = q
    low = bpy.data.objects.new('flat', me)
    sc.collection.objects.link(low)
    flat = bpy.data.materials.new('flat')
    flat.use_nodes = True
    image = bpy.data.images.new('bake', SIZE, SIZE, float_buffer=True, is_data=True)
    node = flat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    flat.node_tree.nodes.active = node
    me.materials.append(flat)
    return sc, mat, low, image


def shoot(sc, low, image, kind, samples):
    sc.cycles.samples = samples
    bpy.ops.object.bake(type=kind)
    a = np.empty(SIZE * SIZE * 4, np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(SIZE, SIZE, 4).copy()


def half(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def level(a):
    """Open places are white: the tile darkens its own hollows, not the whole wall."""
    return np.clip(a / np.percentile(a, 70), 0, 1)


def even(a):
    """Neutral on the whole: the colour stays the one chosen for the model."""
    return np.clip(a - a.mean() + .5, 0, 1)


def save(path, tiles, quality):
    s = tiles[0].shape[0]
    rows = (len(tiles) + 3) // 4
    sheet_ = np.full((rows * s, 4 * s), .5, np.float32)
    for i, t in enumerate(tiles):       # the first tile at the top left, its own first row lowest, as the game reads it
        r, c = divmod(i, 4)
        sheet_[(rows - 1 - r) * s:(rows - r) * s, c * s:(c + 1) * s] = t[::-1]
    img = bpy.data.images.new('sheet', 4 * s, rows * s, is_data=True)
    img.pixels.foreach_set(np.repeat(np.clip(sheet_, 0, 1)[..., None], 4, 2).reshape(-1))
    st = bpy.context.scene.render.image_settings
    st.file_format, st.color_mode, st.quality = 'WEBP', 'RGB', quality
    img.save_render(path)
    print('wrote', path, os.path.getsize(path))


def main():
    t0 = time.time()
    sc, mat, low, image = setup()
    nx, ny, ao, rough, tone = [], [], [], [], []
    for name in SURFACES[1:]:
        if only and name not in only.split(','):
            for k in (nx, ny, ao, rough, tone):
                k.append(np.full((SIZE, SIZE) if k in (nx, ny) else (SIZE // 2, SIZE // 2), .5, np.float32))
            continue
        me = high(MAKE[name]())
        me.materials.append(mat)
        obs = []
        sheetlike = len(me.vertices) == (GRID + 1) ** 2
        for dx in ((-1, 0, 1) if sheetlike else (0,)):
            for dy in ((-1, 0, 1) if sheetlike else (0,)):
                ob = bpy.data.objects.new('sculpt', me)
                ob.location = (dx, dy, 0)
                sc.collection.objects.link(ob)
                obs.append(ob)
        for ob in obs:
            ob.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        n = shoot(sc, low, image, 'NORMAL', 12)
        a = shoot(sc, low, image, 'AO', 48)
        e = shoot(sc, low, image, 'EMIT', 4)
        nx.append(n[..., 0]), ny.append(n[..., 1]), ao.append(level(half(a[..., 0]))), tone.append(even(half(e[..., 0]))), rough.append(half(e[..., 1]))
        print(f'{name:9} faces {len(me.polygons):7}  ao {ao[-1].min():.2f}..{ao[-1].mean():.2f}  tilt {np.abs(n[..., :2] - .5).mean():.3f}  {time.time() - t0:.0f}s', flush=True)
        for ob in obs:
            bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
    os.makedirs(out_dir, exist_ok=True)
    save(os.path.join(out_dir, 'detail_normal.webp'), nx + ny, 45)
    save(os.path.join(out_dir, 'detail_maps.webp'), ao + rough + tone, 55)


main()
