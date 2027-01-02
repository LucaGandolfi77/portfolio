"""Seamless PBR tiles baked in Cycles from real dense geometry: the block wall and one ground per theme.

Each tile is modelled as blades, pebbles, blocks or plates on a 10 x 10 patch whose edges wrap, then
baked onto a flat square: colour multiplied by ambient occlusion, and a tangent normal map.

blender --background --factory-startup --python build_tiles.py -- <out dir> [stone|royal|neon|forest|ocean ...]
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *   # noqa: E402,F403

L = 10.0


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


class Patch:
    """Coloured triangle soup that repeats across the patch edges."""

    def __init__(self, seed):
        self.v, self.f, self.c = [], [], []
        self.r = random.Random(seed)
        self.waves = [(self.r.randint(-k, k), self.r.randint(-k, k), self.r.random() * TAU, 1 / k) for k in (1, 2, 2, 3, 4, 5, 6, 7) for _ in range(2)]

    def relief(self, x, y):
        return sum(a * math.sin(TAU * (i * x + j * y) / L + p) for i, j, p, a in self.waves) / 3.0

    def add(self, verts, faces, color, wrap=True):
        xs, ys = [p[0] for p in verts], [p[1] for p in verts]
        for ox in ((-L, 0, L) if wrap else (0,)):
            for oy in ((-L, 0, L) if wrap else (0,)):
                if max(xs) + ox < -.3 or min(xs) + ox > L + .3 or max(ys) + oy < -.3 or min(ys) + oy > L + .3:
                    continue
                b = len(self.v)
                for p in verts:
                    self.v.append((p[0] + ox, p[1] + oy, p[2]))
                    self.c.append(color(p) if callable(color) else color)
                self.f += [[b + i for i in f] for f in faces]

    def ground(self, amp, color, n=160):
        verts = [(i * (L + 1) / n - .5, j * (L + 1) / n - .5) for j in range(n + 1) for i in range(n + 1)]
        self.add([(x, y, amp * self.relief(x, y)) for x, y in verts],
                 [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)],
                 color, wrap=False)

    def blade(self, x, y, z, h, w, lean, turn, color):
        dx, dy = math.cos(turn), math.sin(turn)
        pts, faces = [], []
        for k in range(4):
            t = k / 3
            ww = w * (1 - t) ** .7
            cx, cy, cz = x + dx * lean * t * t, y + dy * lean * t * t, z + h * (t - .25 * t * t)
            pts += [(cx - dy * ww, cy + dx * ww, cz), (cx + dx * ww * .3, cy + dy * ww * .3, cz + ww * .5), (cx + dy * ww, cy - dx * ww, cz)]
        for k in range(3):
            a = k * 3
            faces += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        shade = [[c * s for c in color] for s in (.45, .7, .95, 1.15)]
        self.add(pts, faces, lambda p, pts=pts: shade[pts.index(p) // 3])

    def stone(self, x, y, z, r, color, flat=.55, seed=0, sub=3, squash=1.0, turn=0.0):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        o = V((seed * 3.1, seed * 1.7, 5))
        ca, sa = math.cos(turn), math.sin(turn)
        pts = []
        for v in bm.verts:
            n = v.co.normalized()
            q = 1 + .28 * noise.noise(n * 1.3 + o) + .05 * noise.noise(n * 6 + o)
            px, py = n.x * q * r, n.y * q * r * squash
            pts.append((x + px * ca - py * sa, y + px * sa + py * ca, z + n.z * q * r * flat))
        bm.verts.index_update()
        self.add(pts, [[v.index for v in f.verts] for f in bm.faces], color)
        bm.free()

    def mesh(self):
        me = bpy.data.meshes.new("patch")
        me.from_pydata(self.v, [], self.f)
        for p in me.polygons:
            p.use_smooth = True
        a = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", [x for c in self.c for x in (*c[:3], 1.0)])
        o = bpy.data.objects.new("patch", me)
        bpy.context.scene.collection.objects.link(o)
        m = bpy.data.materials.new("patch")
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        at = nt.nodes.new("ShaderNodeAttribute")
        at.attribute_name = "Col"
        em = nt.nodes.new("ShaderNodeEmission")
        ou = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(at.outputs["Color"], em.inputs["Color"])
        nt.links.new(em.outputs[0], ou.inputs[0])
        me.materials.append(m)
        return o


def mix(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


def royal():
    p, r = Patch(3), random.Random(3)
    d, g1, g2, g3 = lin("#2c2a4c"), lin("#3e5a78"), lin("#4f7488"), lin("#5b5a8c")
    p.ground(.35, lambda q: d)
    for i in range(26):
        p.stone(r.random() * L, r.random() * L, 0, .18 + .34 * r.random() ** 2, mix(lin("#6d6c96"), lin("#4c4b70"), r.random()), .6, i, 3, .8, r.random() * 6)
    for _ in range(5200):
        x, y = r.random() * L, r.random() * L
        c = mix(g1, g2, r.random()) if r.random() < .8 else g3
        p.blade(x, y, .35 * p.relief(x, y) - .05, .28 + .38 * r.random(), .035 + .03 * r.random(), .15 + .35 * r.random(), r.random() * TAU, c)
    return p, 512


def forest():
    p, r = Patch(5), random.Random(5)
    p.ground(.5, lambda q: mix(lin("#2a3a20"), lin("#3f5a2a"), smooth01(-.4, .5, q[2])))
    for i in range(20):
        p.stone(r.random() * L, r.random() * L, .1, .2 + .4 * r.random() ** 2, mix(lin("#7d8a70"), lin("#56644f"), r.random()), .55, i, 3, .8, r.random() * 6)
    for _ in range(3600):
        x, y = r.random() * L, r.random() * L
        p.blade(x, y, .5 * p.relief(x, y) - .05, .22 + .34 * r.random(), .05 + .05 * r.random(), .18 + .3 * r.random(), r.random() * TAU,
                mix(lin("#5d8a3c"), lin("#8fbf55"), r.random()))
    for _ in range(300):      # clover and fallen leaves
        x, y, t = r.random() * L, r.random() * L, r.random() * TAU
        c = mix(lin("#a8d468"), lin("#d9b45a"), (r.random() < .18) * 1.0)
        for k in range(3):
            a = t + TAU * k / 3
            p.stone(x + math.cos(a) * .10, y + math.sin(a) * .10, .5 * p.relief(x, y) + .34, .11, c, .18, k, 1)
    return p, 512


def ocean():
    p, r = Patch(7), random.Random(7)

    def h(x, y):
        w = .55 * p.relief(x, y)
        s = math.sin(TAU * (4 * y + x) / L + 1.5 * math.sin(TAU * x / L) + w * 2.0)
        return .22 * (1 - abs(s)) ** 1.5 + .22 * w
    n = 220
    verts = [(i * (L + 1) / n - .5, j * (L + 1) / n - .5) for j in range(n + 1) for i in range(n + 1)]
    lo, hi = lin("#3b6d7c"), lin("#8fb7a8")
    p.add([(x, y, h(x, y)) for x, y in verts],
          [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)],
          lambda q: mix(lo, hi, smooth01(-.1, .28, q[2])), wrap=False)
    for i in range(34):
        x, y = r.random() * L, r.random() * L
        p.stone(x, y, h(x, y), .09 + .26 * r.random() ** 2, mix(lin("#5d8a98"), lin("#d8c9a0"), r.random()), .5, i, 3, .8, r.random() * 6)
    for _ in range(420):
        x, y = r.random() * L, r.random() * L
        p.stone(x, y, h(x, y), .03 + .03 * r.random(), mix(lin("#c9dccb"), lin("#2f5a68"), r.random()), .8, 1, 1)
    return p, 512


def plates(p, cells, lift, gap, bevel, color, n=10, rough=.03):
    """Rounded tiles: cells are (x0, y0, x1, y1)."""
    for i, (x0, y0, x1, y1) in enumerate(cells):
        x0, y0, x1, y1 = x0 + gap, y0 + gap, x1 - gap, y1 - gap
        hgt, col, tilt = lift(i), color(i), (p.r.uniform(-1, 1) * .04, p.r.uniform(-1, 1) * .04)
        nx, ny = max(6, round((x1 - x0) * n)), max(6, round((y1 - y0) * n))
        pts = []
        for b in range(ny + 1):
            for a in range(nx + 1):
                u, v = a / nx, b / ny
                u, v = (1 - math.cos(u * math.pi)) / 2 * .35 + u * .65, (1 - math.cos(v * math.pi)) / 2 * .35 + v * .65
                x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * v
                ex, ey = min(x - x0, x1 - x), min(y - y0, y1 - y)
                e = bevel - math.hypot(max(0, bevel - ex), max(0, bevel - ey))
                e = max(0, min(1, e / bevel))
                round_up = math.sqrt(max(0, 1 - (1 - e) ** 2))
                q = V((x * .9 + i * 13, y * .9, i * 2.0))
                d, _ = noise.voronoi(q * .9)
                crack = smooth01(.06, 0, d[1] - d[0]) * (1 if (i * 7) % 3 == 0 else .15)
                z = (hgt + .30) * round_up - .30 + rough * (2.4 * noise.fractal(q * 1.7, .8, 2.1, 5) - 3.0 * crack) + tilt[0] * (x - x0) + tilt[1] * (y - y0)
                pts.append((x, y, z))
        faces = [(b * (nx + 1) + a, b * (nx + 1) + a + 1, (b + 1) * (nx + 1) + a + 1, (b + 1) * (nx + 1) + a) for b in range(ny) for a in range(nx)]
        p.add(pts, faces, lambda q, col=col, i=i: [c * (1 + .22 * noise.fractal(V((q[0] * 1.3 + i * 9, q[1] * 1.3, 2)), .8, 2, 4)) for c in col])


def neon():
    p = Patch(11)
    glow = lin("#19d7ff")
    p.ground(0, lambda q: glow, n=20)
    for k in range(len(p.v)):
        p.v[k] = (p.v[k][0], p.v[k][1], -.28)
    cells = [(i * 2.5, j * 2.5, i * 2.5 + 2.5, j * 2.5 + 2.5) for i in range(4) for j in range(4)]
    a, b = lin("#3a1f5e"), lin("#4d2a78")
    plates(p, cells, lambda i: .02 + .05 * (i * 5 % 4), .07, .16, lambda i: mix(a, b, (i * 7 % 5) / 4), rough=.012)
    return p, 512


def stone():
    p = Patch(13)
    p.ground(.1, lambda q: [.10, .10, .10])
    for k in range(len(p.v)):
        p.v[k] = (p.v[k][0], p.v[k][1], p.v[k][2] - .22)
    cells = []
    for row, cuts in enumerate(((0, 3.6, 6.4, 10), (-1.7, 1.9, 4.9, 8.3), (.6, 3.3, 7.1, 10.6), (-1.1, 2.6, 5.9, 8.9))):
        for i in range(3):
            cells.append((cuts[i], row * 2.5, cuts[i + 1], row * 2.5 + 2.5))
    plates(p, cells, lambda i: .10 + .10 * (i * 5 % 7) / 6, .055, .26, lambda i: [(.50 + .26 * (i * 7 % 11) / 10) * t for t in (1, .985, 1.03)], n=34, rough=.045)
    return p, 1024


def bake(name):
    import numpy as np
    reset()
    patch, size = globals()[name]()
    high = patch.mesh()
    me = bpy.data.meshes.new("flat")
    me.from_pydata([(0, 0, 0), (L, 0, 0), (L, L, 0), (0, L, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for lp, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp.uv = c
    flat = bpy.data.objects.new("flat", me)
    bpy.context.scene.collection.objects.link(flat)
    imgs = {}
    for kind, samples in (("EMIT", 8), ("NORMAL", 8), ("AO", 48)):
        cycles(samples)
        img = new_image(f"{name}_{kind}", size, (.5, .5, 1))
        flat.data.materials.clear()
        flat.data.materials.append(image_material("b", img))
        bpy.ops.object.select_all(action="DESELECT")
        high.select_set(True)
        flat.select_set(True)
        bpy.context.view_layer.objects.active = flat
        b = bpy.context.scene.render.bake
        b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin = True, 2.0, 0, 0
        if bpy.context.scene.world is None:
            bpy.context.scene.world = bpy.data.worlds.new("w")
        bpy.context.scene.world.light_settings.distance = 1.0
        bpy.ops.object.bake(type=kind, **({"normal_space": "TANGENT"} if kind == "NORMAL" else {}))
        imgs[kind] = img
    px = lambda i: np.array(i.pixels[:], "f4").reshape(-1, 4)
    col, occ = px(imgs["EMIT"]), px(imgs["AO"])[:, :1]
    c = np.clip(col[:, :3] * (.35 + .65 * occ), 0, 1)
    col[:, :3] = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - .055)
    final = new_image(name, size, (0, 0, 0))
    final.pixels.foreach_set(col.ravel())
    tex = os.path.join(out_dir(), "..", "textures")
    save_webp(final, os.path.join(tex, f"{name}_color.webp"), 82)
    save_webp(imgs["NORMAL"], os.path.join(tex, f"{name}_normal.webp"), 84)
    print("KS tile", name, "mean", [round(float(x), 3) for x in c.mean(0)])


if __name__ == "__main__":
    for n in [a for a in sys.argv[sys.argv.index("--") + 2:] if not a.startswith("-")] or ["stone", "royal", "neon", "forest", "ocean"]:
        bake(n)
