"""Arrows, pickups, boulders and effects (props.glb), plus the hillside, backdrop and plants of each
theme (scene_<theme>.glb). Units are 10 game pixels; boulder and effect chunks have radius 1.

blender --background --factory-startup --python build_scenery.py -- <out dir> [props|royal|neon|forest|ocean ...]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *   # noqa: E402,F403
from build_characters import mir, star   # noqa: E402


def plain(m, dist=None, **kw):
    o = m.build(ao_dist=dist, **kw)
    o.data.uv_layers.new(name="UVMap")
    return o


# ----------------------------------------------------------------------------------------- props

def arrow():
    """Tip at the origin, shaft back along -Z: the simulation tracks the tip."""
    m = Model("arrow")
    m.loft([(0, 0, -1.95), (0, 0, -.4)], .075, "wood", 6, steps=1)
    m.lathe([(0, 0), (.25, -.50), (.20, -.58), (.09, -.50), (0, -.5)], "steel", 6, sy=.45, smooth=False)
    m.ring((0, 0, -.60), .09, .04, "gold", 7, 4)
    for k in range(3):
        m.plate([(.05, -1.95), (.30, -2.12), (.30, -1.62), (.05, -1.32)], .035, "arrow", R(0, 0, 120 * k + 90), .0)
    m.ball((0, 0, -2.0), .10, "arrow", 6, 4)
    return plain(m, ao=False)


def heart(r):
    out = []
    for i in range(24):
        t = TAU * i / 24
        out.append((r * 16 * math.sin(t) ** 3 / 16, r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16))
    return out


def props():
    out = [arrow()]
    m = Model("dot")
    m.ball((0, 0, 0), 1, "glow", 10, 7)
    out.append(plain(m, ao=False))
    m = Model("reticle")
    m.ring((0, 0, 0), 1, .07, "glow", 40, 6, R(90))
    for k in range(4):
        m.plate([(0, .72), (-.10, 1.0), (0, 1.28), (.10, 1.0)], .12, "glow", R(0, 90 * k), .02)
    m.ball((0, 0, 0), .16, "glow", 9, 6)
    out.append(plain(m, ao=False))
    m = Model("halo")
    m.ring((0, 0, 0), 2.02, .10, "gold", 40, 7, R(90))
    for k in range(8):
        a = TAU * k / 8
        m.ball((math.cos(a) * 2.02, 0, math.sin(a) * 2.02), .17, "gold", 7, 5)
    out.append(plain(m, ao=False))

    m = Model("boulder")
    m.rock((0, 0, 0), 1.0, "rock", 4, 3, .22, .8)
    for i in range(5):
        a = i * 1.35
        d = V((math.cos(a), math.sin(a), .5 * math.sin(a * 2.1))).normalized()
        m.rock(tuple(d * .74), .42, "bruteDark", i + 9, 1, .2, .7)
    out.append(plain(m, .8))
    m = Model("chunk")
    m.rock((0, 0, 0), 1.0, "white", 2, 1, .3, .8)
    out.append(plain(m, ao=False))
    m = Model("puff")
    for c, r in (((0, 0, 0), .72), ((.5, .1, .1), .5), ((-.45, -.1, .18), .52), ((.05, .1, .5), .5), ((.1, -.3, -.3), .46)):
        m.ball(c, r, "white", 9, 6)
    out.append(plain(m, 1.0, ao_min=.55))
    m = Model("splash")
    m.ball((0, 0, 0), 1.0, "white", 9, 6)
    out.append(plain(m, ao=False))
    m = Model("spark")
    m.plate(star(1.0, .34, 4), .18, "white", bevel=.04)
    out.append(plain(m, ao=False))
    m = Model("swoosh")       # one gust of wind with its curl
    path = [(-4, 0, 0), (-2, 0, .25), (0, 0, .15), (2, 0, .3), (3.4, 0, .75), (3.7, 0, 1.4), (3.1, 0, 1.75), (2.6, 0, 1.4), (2.9, 0, 1.05)]
    m.loft(path, [.01, .07, .10, .11, .10, .09, .07, .05, .01], "white", 6, steps=4, flat=.5)
    out.append(plain(m, ao=False))
    m = Model("hpback")
    m.box((0, 0, 0), (2.5, .16, .42), "black", .14, seg=2)
    out.append(plain(m, ao=False))
    m = Model("hpfill")       # grows from its left end
    m.box((.5, 0, 0), (1, .22, .24), "glow", .04, seg=1)
    out.append(plain(m, ao=False))

    # pickups, about 1.6 units in radius like the old diamonds
    m = Model("pick_multishot")
    for a, x in ((-20, -.42), (0, 0), (20, .42)):
        mm = T(x, -.1 if a == 0 else .1, 0) @ R(0, a) @ T(0, 0, .0)
        m.loft([(0, 0, -1.15), (0, 0, .75)], .10, "wood", 6, mm, steps=1)
        m.lathe([(0, 1.45), (.34, .78), (.26, .66), (.1, .74), (0, .74)], "gold", 8, mm, sy=.6, smooth=False)
        for k in range(3):
            m.plate([(.06, -1.15), (.36, -1.32), (.36, -.78), (.06, -.45)], .05, "gold", mm @ R(0, 0, 120 * k + 90), .0)
    m.ring((0, 0, -.35), .40, .14, "cape", 14, 6, sy=.8)
    m.ball((0, -.42, -.35), .20, "gem", 8, 6)
    out.append(plain(m, 1.0))
    m = Model("pick_piercing")
    m.lathe([(0, -1.15), (.62, -1.12), (.92, -.70), (.90, -.25), (.52, .25), (.30, .48), (.30, .80), (.40, .86), (.40, .98), (0, .98)], "oil", 18)
    m.ring((0, 0, .42), .34, .09, "gold", 14, 6)
    m.loft([(0, 0, .9), (0, 0, 1.32)], [.26, .22], "wood", 8, steps=1)
    m.plate([(0, .55), (-.34, -.05), (-.13, -.05), (-.13, -.5), (.13, -.5), (.13, -.05), (.34, -.05)], .16, "gold", T(0, -.90, -.42), .03)
    out.append(plain(m, 1.0, ao_min=.5))
    m = Model("pick_slow")
    for k in range(3):
        mm = R(0, 60 * k)
        m.loft([(0, 0, -1.3), (0, 0, 1.3)], .13, "frost", 6, mm, steps=1)
        for s in (-1, 1):
            m.lathe([(0, -.22), (.20, 0), (0, .30)], "frost", 6, mm @ T(0, 0, s * 1.28), smooth=False)
            for d in (-1, 1):
                m.loft([(0, 0, s * .68), (d * .42, 0, s * 1.05)], [.10, .05], "frost", 5, mm, steps=1)
    m.lathe([(0, -.34), (.40, 0), (0, .34)], "ice", 6, R(90), smooth=False)
    out.append(plain(m, 1.0, ao_min=.55))
    m = Model("pick_repair")
    m.plate(heart(1.25)[::-1], .62, "heal", T(0, 0, .12), .16)
    m.box((0, -.34, .18), (.30, .22, 1.0), "white", .06, seg=2)
    m.box((0, -.345, .22), (.95, .22, .30), "white", .06, seg=2)
    out.append(plain(m, 1.0, ao_min=.55))

    m = Model("leaf")
    m.sheet(lambda u, v: ((u - .5) * 2, .18 * math.sin(u * 3), (v - .5) * .8 * math.sin(math.pi * min(.98, u + .04))), 5, 2, .03, "leafB")
    out.append(plain(m, ao=False))
    m = Model("flame")
    for i, (x, h, r) in enumerate(((0, 2.6, .52), (-.38, 1.7, .36), (.40, 1.9, .36), (.05, 1.4, .40))):
        m.loft([(x, (i % 2) * .3, 0), (x * 1.25, 0, h * .45), (x * .8 + .1, 0, h)], [r, r * .8, .01], "ember", 8, steps=3,
               sway=lambda co: max(0, min(1, co.z / 2.6)))
    out.append(plain(m, ao=False))
    m = Model("bubble")
    m.ball((0, 0, 0), 1, "ice", 12, 8)
    m.ball((-.35, -.7, .45), (.22, .12, .16), "white", 6, 4)
    out.append(plain(m, ao=False))
    export("props.glb", out, keep_uv=())


# -------------------------------------------------------------------------------------- hillside

def fbm(x, z, s, seed):
    return noise.fractal(V((x * s + seed, seed * 2.3, z * s)), .9, 2.1, 4)


def hill(theme):
    """Slope seen face on: X across, Z up the slope, 0 = crest. B carries the trodden path."""
    cols, rows = 88, 62
    bump = {"royal": .55, "neon": .18, "forest": .75, "ocean": .65}[theme]
    m = Model("hill")
    bm = bmesh.new()
    grid = []
    for j in range(rows + 1):
        t = j / rows
        z = 7.0 - 185.0 * t ** 1.25
        row = []
        for i in range(cols + 1):
            x = -150 + 300 * i / cols
            crest = 1.5 * noise.noise(V((x * .09, 3, 1))) + .8 * noise.noise(V((x * .31, 8, 1)))
            d = z - crest
            back = 0.0 if d < 0 else d * d * .55 + d * .4
            lift = bump * fbm(x, z, .11, 4.0) * smooth01(0, -8, z)
            row.append(bm.verts.new((x, back - lift, min(z, crest + 7 * (1 - math.exp(-max(0, d) / 7)) if d > 0 else z))))
        grid.append(row)
    for j in range(rows):
        for i in range(cols):
            bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))

    def path(co):
        z = co.z
        mid = 6.5 * math.sin(z * .045 + .6)
        w = 5.5 + 2.5 * noise.noise(V((z * .07, 1, 2)))
        d = min(abs(co.x - mid), abs(co.x + 34 + 7 * math.sin(z * .05)), abs(co.x - 36 - 6 * math.sin(z * .04 + 2)))
        return max(0.0, min(1.0, smooth01(w + 2.6, w - 1.2, d + 2.2 * noise.noise(V((co.x * .22, 2, z * .22))))))
    m.add(bm, "ground", sway=path, shade=lambda co: .80 + .30 * fbm(co.x, co.z, .035, 9.0))
    o = m.build(ao_dist=5, ao_min=.5, weighted=False)
    if sum(p.normal.y for p in o.data.polygons) > 0:
        o.data.flip_normals()
    uv = o.data.uv_layers.new(name="UVMap")
    for lp in o.data.loops:
        c = o.data.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (c.x / 20.0, c.z / 20.0)
    return o


def ridge(theme, name, slot, seed, height, sharp):
    """Mountain range as a real relief, 400 units wide, its foot at z = 0."""
    m = Model(name)
    nx, ny = 96, 12
    bm = bmesh.new()
    g = []
    for j in range(ny + 1):
        y = -1 + 2 * j / ny
        row = []
        for i in range(nx + 1):
            x = -200 + 400 * i / nx
            n = noise.ridged_multi_fractal(V((x * .016 + seed, y * .55, seed)), 1.0, 2.1, 4, 1.0, 2.0) * .5
            s = .5 + .5 * noise.noise(V((x * .012 + seed * 3, 0, 1)))
            soft = .5 + .5 * math.sin(x * .05 + seed) * math.cos(x * .021 + seed * 2)
            h = (n * sharp + soft * (1 - sharp) * 1.2) * (.45 + .75 * s)
            if theme == "neon":
                h = round(h * 7) / 7 * .9 + h * .1
            env = (1 - y * y) ** (.8 if sharp > .5 else .6)
            row.append(bm.verts.new((x + 2.2 * noise.noise(V((i, j, seed))), y * 26, max(0, h) * height * env)))
        g.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    m.add(bm, slot, shade=lambda co: .55 + .55 * smooth01(0, height * .7, co.z))
    if theme == "royal":
        top = height * .60
        for k, co in enumerate(m.v):
            if co.z > top + 3.5 * noise.noise(co * .2):
                m.slot[k] = SLOT["ice"]
    if theme in ("forest", "royal") and slot == "ridgeNear":      # tree line
        for k in range(70):
            i, j = (k * 37) % nx, 2 + (k * 5) % 4
            p = g_point(m.v, nx, i, j)
            r = 1.5 + (k % 5) * .28
            if theme == "royal":
                m.lathe([(0, r * 3.6), (r * .55, r * 1.9), (r * .4, r * 1.9), (r, 0), (0, 0)], slot, 6, T(*p), smooth=False)
            else:
                m.ball((p.x, p.y, p.z + r * .7), (r * 1.5, r * 1.3, r * 1.3), slot, 7, 5)
    return plain(m, 20, ao_min=.5, weighted=False)


def g_point(v, nx, i, j):
    return v[j * (nx + 1) + i]


def moon(theme):
    m = Model("moon")
    if theme == "neon":       # banded sun of a synthwave cover
        bands = [(1.0, .02)] + [(-.06 - .165 * k, -.06 - .165 * k - .145 + .014 * k) for k in range(6)]
        for hi, lo in bands:
            n = 8 if hi == 1.0 else 2
            prof = [(0, lo)]
            for i in range(n + 1):
                z = lo + (hi - lo) * i / n
                prof.append((math.sqrt(max(0, 1 - z * z)), z))
            prof.append((0, hi))
            m.lathe(prof, "moon", 48, smooth=False, shade=lambda co: .45 + .55 * smooth01(-1, .6, co.z))
        return plain(m, ao=False, weighted=False)
    craters = []
    for i in range(26):
        a, z = i * 2.4, 1 - 2 * (i + .5) / 26
        r = math.sqrt(1 - z * z)
        craters.append((V((math.cos(a) * r, math.sin(a) * r, z)), .10 + .20 * abs(noise.noise(V((i * 1.3, 2, 2)))) * 1.6))
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    dark = {}
    for v in bm.verts:
        n = v.co.normalized()
        h, k = .004 * noise.fractal(n * 3, .8, 2, 4), 0.0
        for c, r in craters:
            d = (n - c).length / r
            if d < 1.35:
                h += r * (.07 * (smooth01(.55, 1.0, d) * smooth01(1.35, 1.0, d)) - .06 * smooth01(1.0, .55, d))
                k = max(k, smooth01(1.0, .7, d))
        v.co = n * (1 + h)
    m.add(bm, "moon", shade=lambda co: 1 - .34 * max([smooth01(1.05, .75, (co.normalized() - c).length / r) for c, r in craters])
          - .22 * smooth01(.0, .45, noise.noise(co * 1.3 + V((3, 1, 2)))))
    return plain(m, ao=False, weighted=False)


def cloud():
    m = Model("cloud")
    for i, (x, z, r) in enumerate(((-6, 0, 2.2), (-3.4, .9, 3.0), (0, 1.6, 3.7), (3.6, .8, 3.1), (6.6, 0, 2.3), (-8.6, -.5, 1.4), (9, -.5, 1.4),
                                   (1.8, -.2, 2.6), (-1.8, -.3, 2.5))):
        m.ball((x, (i % 3) * .8, z), (r, r * .8, r * .72), "ice", 14, 9)
    return plain(m, 5, ao_min=.45)


def camp():
    """The horde's camp on the ridge: tent, stakes and war totem, shared by every theme."""
    t = Model("tent")
    t.lathe([(4.4, 0), (3.5, 2.2), (2.2, 4.4), (.75, 6.6), (.2, 7.6), (0, 7.7)], "tent", 9, smooth=False)
    for i in range(9):
        a = TAU * i / 9
        t.loft([(math.cos(a) * 4.45, math.sin(a) * 4.45, 0), (math.cos(a) * 2.25, math.sin(a) * 2.25, 4.4), (math.cos(a) * -.35, math.sin(a) * -.35, 8.6)],
               .11, "wood", 5, steps=1)
    t.plate([(-1.2, 0), (1.2, 0), (.25, 4.0), (-.25, 4.0)][::-1], .2, "ember", T(0, -3.75, .1) @ R(-27), .0)
    t.ring((0, 0, 4.5), 2.25, .18, "rope", 16, 5)
    s = Model("stakes")
    for i in range(5):
        x = (i - 2) * 1.25
        s.loft([(x, .9, 0), (x * 1.05, -1.0, 2.9), (x * 1.08, -1.7, 3.9)], [.28, .24, .02], "wood", 6, steps=1)
    s.loft([(-3.2, .1, 1.1), (3.2, .1, 1.1)], .20, "wood", 6, steps=1)
    for x in (-1.25, 1.25):
        s.ring((x, .0, 1.15), .34, .10, "rope", 9, 5, R(40, 90))
    q = Model("totem")
    q.loft([(0, 0, 0), (.1, 0, 4), (0, 0, 8.6)], [.30, .24, .20], "wood", 7, steps=1)
    q.loft([(-1.8, 0, 6.6), (1.8, 0, 6.7)], .16, "wood", 6, steps=1)
    q.ball((0, -.1, 8.9), (.85, .80, .80), "bone", 12, 8)
    q.ball((0, -.6, 8.3), (.50, .45, .36), "bone", 10, 6)
    mir(lambda k: q.ball((k * .32, -.78, 8.95), (.22, .16, .25), "black", 7, 5))
    mir(lambda k: q.ball((k * .32, -.88, 8.95), .09, "ember", 6, 4))
    mir(lambda k: q.horn([(k * .6, 0, 9.3), (k * 1.5, 0, 9.7), (k * 1.7, -.1, 10.7)], .26, "bone", 7))
    q.sheet(lambda u, v: ((u - .5) * 2.6, -.2 + .1 * math.sin(u * 9) * v, 6.55 - v * (3.2 - .7 * abs(math.sin(u * 9.4)))), 9, 5, .07, "tent",
            sway=lambda co: max(0, min(1, (6.5 - co.z) / 3.2)))
    return [plain(t, 3, floor=0), plain(s, 2, floor=0), plain(q, 2, floor=0)]


def tuft(slot_a="leafA", slot_b="leafB", n=7, h=1.5, curl=.5, wide=.13, name="tuft"):
    m = Model(name)
    for i in range(n):
        a = i * 2.4
        hh = h * (.65 + .35 * ((i * 7) % 5) / 4)
        d = V((math.cos(a), math.sin(a), 0))
        m.loft([d * .15, d * (.25 + curl * .35) + V((0, 0, hh * .6)), d * (.35 + curl) + V((0, 0, hh))], [wide, wide * .8, .01],
               slot_a if i % 3 else slot_b, 4, steps=2, flat=.35, cap=False, sway=lambda co: max(0, min(1, co.z / h)),
               shade=lambda co: .45 + .55 * smooth01(0, h * .8, co.z))
    return plain(m, ao=False)


def pebbles(slot="rock"):
    m = Model("pebbles")
    for i, (x, y, r) in enumerate(((0, 0, .62), (.85, .2, .40), (-.6, .5, .34), (.3, -.65, .28))):
        m.rock((x, y, r * .42), (r, r * .9, r * .68), slot, i + 3, 1, .25, .6)
    return plain(m, 1, floor=0)


def bigrock(slot="rock", moss=None):
    m = Model("rock")
    m.rock((0, 0, 1.0), (1.9, 1.6, 1.5), slot, 6, 3, .3, .85)
    m.rock((1.7, .2, .5), (1.0, .9, .85), slot, 12, 2, .3, .85)
    m.rock((-1.6, -.4, .35), (.8, .7, .6), slot, 15, 2, .3, .85)
    if moss:
        m.ball((-.1, .1, 2.15), (1.25, 1.1, .42), moss, 12, 7)
        m.ball((1.7, .2, 1.22), (.62, .55, .24), moss, 9, 5)
    return plain(m, 2, floor=0)


def sway_z(h, lo=0.0):
    return lambda co: max(0.0, min(1.0, (co.z - lo) / h)) ** 1.5 * .6


def royal():
    out = [tuft(), pebbles(), bigrock()]
    for nm, hgt, k in (("pineA", 11, 5), ("pineB", 8, 4)):
        m = Model(nm)
        m.loft([(0, 0, 0), (0, 0, hgt * .4)], [.50, .34], "bark", 8, steps=1)
        for i in range(k):
            z = hgt * (.16 + .17 * i * 5 / k)
            r = (2.9 - 2.1 * i / k) * hgt / 11
            h = hgt * .30
            n = 11
            bm = bmesh.new()
            tip = bm.verts.new((0, 0, z + h))
            mid = [bm.verts.new((math.cos(TAU * j / n) * r * .52, math.sin(TAU * j / n) * r * .52, z + h * .38)) for j in range(n)]
            rim = [bm.verts.new((math.cos(TAU * (j + .2 * i) / n) * r * (1.0 if j % 2 else .80), math.sin(TAU * (j + .2 * i) / n) * r * (1.0 if j % 2 else .80),
                                 z - (.30 if j % 2 else -.05) * r * .5)) for j in range(n)]
            low = bm.verts.new((0, 0, z + h * .16))
            skin_rings(bm, [[tip], mid, rim, [low]])
            m.add(bm, "leafA" if i % 2 else "leafB", sway=sway_z(hgt))
        out.append(plain(m, 2.2, floor=0))
    m = Model("bush")
    for x, y, z, r in ((0, 0, .9, 1.25), (1.1, .2, .7, .9), (-1.05, .1, .7, .95), (.3, -.7, .6, .8), (-.3, .4, 1.5, .8)):
        m.rock((x, y, z), r, "leafA" if r > .9 else "leafB", int(r * 10), 2, .35)
    for i in range(7):
        a = i * 2.2
        m.ball((math.cos(a) * 1.2, -.6 - .5 * abs(math.sin(a)), 1.0 + .6 * math.sin(a * 1.7)), .16, "bloom", 6, 5)
    out.append(plain(m, 1.5, floor=0))
    m = Model("ruin")
    m.box((0, 0, .35), (2.6, 2.4, .7), "stoneLight", .14, seg=2)
    m.lathe([(.95, .7), (.98, .9), (.80, 1.1), (.76, 4.4), (.84, 4.6)], "stone", 12, smooth=False)
    m.rock((.1, 0, 4.8), (.82, .8, .5), "stone", 5, 2, .4, .5)
    m.box((2.6, -.7, .55), (2.4, 1.4, 1.1), "stone", .16, R(8, 12, 24), seg=2)
    m.ball((-.7, -.5, .75), (.7, .6, .22), "leafA", 9, 5)
    out.append(plain(m, 2, floor=0))
    m = Model("lamp")
    m.box((0, 0, .2), (1.0, 1.0, .4), "stone", .1, seg=2)
    m.loft([(0, 0, .3), (0, 0, 4.0), (.3, 0, 4.7), (1.0, 0, 4.8)], .12, "iron", 6, steps=2)
    m.lathe([(0, 4.5), (.5, 4.2), (.56, 4.05), (0, 4.05)], "iron", 8, T(1.0, 0, 0), smooth=False)
    m.lathe([(0, 3.1), (.34, 3.15), (.42, 4.05), (0, 4.05)], "ember", 8, T(1.0, 0, 0), smooth=False)
    m.ring((1, 0, 3.1), .36, .07, "iron", 8, 5)
    out.append(plain(m, 1.5, floor=0))
    return out


def neon():
    out = [tuft("leafA", "bloom", 6, 1.3, .25, .15), pebbles("rock")]

    def crystal(m, x, y, h, r, lean, turn, slot):
        m.lathe([(0, 0), (r * .8, 0), (r, h * .25), (r * .86, h * .72), (0, h)], slot, 6, T(x, y, 0) @ R(0, 0, turn) @ R(0, lean), smooth=False,
                shade=lambda co: .45 + .55 * smooth01(0, h * .8, co.z))
    for nm, sl, k in (("crystalA", "bloom", 1.0), ("crystalB", "ice", .75)):
        m = Model(nm)
        for x, y, h, r, le, tu in ((0, 0, 7.5, 1.0, 3, 0), (1.3, .2, 5.0, .75, 20, 20), (-1.2, .1, 5.6, .8, -16, -15), (.5, -1.0, 3.2, .6, 14, -70),
                                   (-.8, -.9, 2.6, .5, -18, 60)):
            crystal(m, x * k, y * k, h * k, r * k, le, tu, sl)
        out.append(plain(m, 2, floor=0, ao_min=.5, weighted=False))
    m = Model("palm")
    pts = [(.9 * math.sin(i / 8 * 1.4), 0, i * 1.15) for i in range(9)]
    for i in range(8):
        m.loft([pts[i], pts[i + 1]], [.46 - .025 * i, .36 - .02 * i], "bark", 8, steps=1)
    top = V(pts[-1])
    for i in range(9):
        a = TAU * i / 9 + .2
        d = V((math.cos(a), math.sin(a), 0))

        def frond(u, v, d=d):
            side = V((-d.y, d.x, 0))
            w = .75 * math.sin(math.pi * min(.97, u * .9 + .08))
            return top + d * (u * 4.3) + V((0, 0, 1.3 * math.sin(u * 2.2) - 2.9 * u * u - abs(v - .5) * .8 * w)) + side * (v - .5) * 2 * w
        m.sheet(frond, 6, 2, .07, "leafA" if i % 2 else "leafB", sway=lambda co: max(0, min(1, (co - top).length / 4.3)) * .8)
    m.ball(tuple(top), (.5, .5, .45), "bark", 8, 6)
    out.append(plain(m, 2, floor=0))
    m = Model("obelisk")
    m.box((0, 0, .4), (3.0, 3.0, .8), "stoneDark", .15, seg=2)
    m.lathe([(1.25, .8), (.80, 7.4), (0, 8.8)], "stone", 4, R(0, 0, 45), smooth=False)
    for z, r in ((2.2, 1.16), (4.2, 1.02), (6.2, .89)):
        m.lathe([(r, z - .12), (r * 1.08, z - .12), (r * 1.05, z + .12), (r * .97, z + .12), (r, z - .12)], "glow", 4, R(0, 0, 45), smooth=False)
    out.append(plain(m, 2, floor=0, weighted=False))
    m = Model("rock")
    m.rock((0, 0, 1.1), (1.9, 1.6, 1.6), "rock", 3, 2, .35, 1.0)
    m.rock((1.8, .1, .6), (1.1, .9, .9), "rock", 8, 1, .35, 1.0)
    m.loft([(-.9, -1.3, .9), (-.1, -1.5, 1.5), (.7, -1.35, 1.1)], .09, "glow", 5, steps=1)
    out.append(plain(m, 2, floor=0, weighted=False))
    m = Model("portal")
    m.ring((0, 0, 3.6), 3.2, .38, "stone", 28, 7, R(90))
    m.ring((0, -.32, 3.6), 3.15, .12, "glow", 28, 5, R(90))
    m.box((0, 0, .3), (4.2, 1.8, .6), "stoneDark", .12, seg=2)
    out.append(plain(m, 2, floor=0))
    return out


def forest():
    out = [tuft("leafA", "leafB", 8, 1.3, .6, .15), pebbles(), bigrock("rock", "leafA")]
    for nm, k, seed in (("oakA", 1.0, 2), ("oakB", .74, 7)):
        m = Model(nm)
        m.loft([(0, 0, 0), (.15, 0, 2.2 * k), (-.1, .05, 4.6 * k)], [.85 * k, .52 * k, .42 * k], "bark", 9, steps=2)
        for i in range(5):
            a = TAU * i / 5
            m.loft([(math.cos(a) * .5 * k, math.sin(a) * .5 * k, .5 * k), (math.cos(a) * 1.35 * k, math.sin(a) * 1.35 * k, 0)], [.32 * k, .08], "bark", 6, steps=1)
        for i, (x, y, z, r) in enumerate(((0, 0, 7.4, 2.7), (2.0, .2, 6.2, 2.0), (-2.1, .1, 6.0, 2.1), (.5, -1.3, 5.9, 1.8), (-.6, .9, 8.9, 1.7),
                                          (1.2, .4, 8.5, 1.5))):
            m.rock((x * k, y * k, z * k), (r * k, r * k, r * .86 * k), "leafA" if i % 2 else "leafB", seed + i, 2, .42, sway=sway_z(9 * k, 2))
        out.append(plain(m, 3, floor=0))
    m = Model("mushroom")
    for x, y, h, r in ((0, 0, 2.5, 1.25), (1.35, .1, 1.5, .8), (-1.1, -.3, 1.15, .65)):
        m.loft([(x, y, 0), (x + .05, y, h)], [r * .36, r * .24], "bone", 8, steps=2)
        m.lathe([(0, .80 * r), (.55 * r, .66 * r), (.95 * r, .20 * r), (1.0 * r, 0), (.8 * r, -.08 * r), (0, .10 * r)], "bloom", 15, T(x, y, h - .1))
        for i in range(6):
            a = i * 2.4
            q = .35 + .12 * (i % 3)
            m.ball((x + math.cos(a) * r * q * 1.25, y + math.sin(a) * r * q * 1.25, h - .1 + r * (.78 - q * .62)), (r * .13, r * .13, r * .08), "white", 7, 4)
    out.append(plain(m, 1.5, floor=0))
    m = Model("fern")
    for i in range(7):
        a = TAU * i / 7
        d = V((math.cos(a), math.sin(a), 0))

        def fr(u, v, d=d):
            side = V((-d.y, d.x, 0))
            w = .42 * math.sin(math.pi * min(.97, u * .88 + .1)) * (1 + .35 * math.sin(u * 30))
            return d * (.1 + u * 2.3) + V((0, 0, 2.3 * math.sin(u * 2.5) * .8)) + side * (v - .5) * 2 * w
        m.sheet(fr, 9, 2, .04, "leafB" if i % 2 else "leafA", sway=lambda co: max(0, min(1, co.length / 3)))
    out.append(plain(m, 1.5, floor=0))
    m = Model("stump")
    m.lathe([(1.7, 0), (1.25, .5), (1.12, 1.7), (1.0, 1.85), (0, 1.8)], "bark", 12, smooth=False)
    m.lathe([(0, 1.9), (.9, 1.9), (.95, 1.8)], "bone", 12, smooth=False)
    m.ring((0, 0, 1.9), .55, .05, "bark", 12, 4)
    m.loft([(1.2, -.3, 1.2), (1.9, -.5, 1.6), (2.2, -.6, 2.2)], [.28, .20, .12], "bark", 6, steps=2)
    m.ball((-.9, -.9, 1.0), (.7, .5, .35), "leafA", 9, 5)
    out.append(plain(m, 1.5, floor=0))
    m = Model("flower")
    for x, y, h in ((0, 0, 1.5), (.7, .2, 1.1), (-.5, -.3, 1.0)):
        m.loft([(x, y, 0), (x + .08, y, h)], .05, "leafB", 4, steps=1)
        for k in range(5):
            a = TAU * k / 5
            m.ball((x + .08 + math.cos(a) * .2, y - .05, h + math.sin(a) * .2), (.15, .08, .15), "bloom", 6, 4)
        m.ball((x + .08, y - .12, h), .11, "gold", 6, 4)
    out.append(plain(m, ao=False))
    return out


def ocean():
    out = [tuft("leafA", "leafB", 7, 1.9, .25, .14), pebbles(), bigrock("rock", "leafB")]
    m = Model("kelp")
    for i, (x, y, h) in enumerate(((0, 0, 11), (1.0, .4, 8.5), (-1.0, .2, 9.5), (.3, -.7, 6.5))):
        pts = [(x + .45 * math.sin(z * .9 + i), y, z) for z in [h * q / 6 for q in range(7)]]
        m.loft(pts, [.15] * 6 + [.04], "leafB", 5, steps=1, sway=sway_z(11))
        for j in range(1, 7):
            p = V(pts[j])
            s = 1 if j % 2 else -1
            m.sheet(lambda u, v, p=p, s=s: p + V((s * u * 1.7, .1 * math.sin(u * 6), u * 1.1 - .5 * u * u + (v - .5) * .62 * math.sin(math.pi * min(.97, u + .05)))),
                    4, 2, .05, "leafA", sway=sway_z(11))
    out.append(plain(m, 2, floor=0))
    m = Model("coralA")

    def branch(p, d, r, n, seed):
        q = p + d * (1.5 * r / .34)
        m.loft([p, p.lerp(q, .5) + V((.1, 0, .06)), q], [r, r * .9, r * .78], "bloom", 7, steps=1)
        if n:
            for s in (-1, 1):
                e = (d + V((s * .62, .28 * math.sin(seed + s), .22))).normalized()
                branch(q, e, r * .76, n - 1, seed * 1.7 + s)
        else:
            m.ball(q, r * 1.15, "white", 6, 4)
    branch(V((0, 0, 0)), V((0, 0, 1)), .46, 3, 1.0)
    out.append(plain(m, 1.5, floor=0))
    m = Model("coralB")
    m.ball((0, 0, .9), (1.7, 1.5, 1.4), "imp", 18, 10)
    for i in range(34):
        z = .98 - .88 * (i + .5) / 34
        a = i * 2.4
        r = math.sqrt(1 - z * z)
        m.ball((math.cos(a) * r * 1.68, math.sin(a) * r * 1.48, .9 + z * 1.38), (.26, .26, .2), "impDark", 6, 4)
    out.append(plain(m, 1.5, floor=0))
    m = Model("shell")
    for s, t in ((1, 40), (-1, -14)):
        def fan(u, v, s=s):
            a = (u - .5) * 2.5
            r = v * 1.9 + .05
            return (math.sin(a) * r, -math.cos(a) * r + 1.0, s * (.55 * math.sin(v * 2.6) + .07 * math.cos(u * 44) * v))
        m.sheet(fan, 18, 5, .10, "bone" if s > 0 else "impDark", T(0, .2, .6) @ R(t if s > 0 else 0) @ T(0, 0, 0))
    m.ball((0, .1, .85), .42, "glow", 12, 8)
    out.append(plain(m, 1.5, floor=0))
    m = Model("ruin")
    m.box((0, 0, .3), (2.6, 2.4, .6), "stoneLight", .14, seg=2)
    prof = [(.95, .6), (.80, .9), (.74, 5.6), (.95, 5.9), (1.15, 6.2), (1.15, 6.6), (0, 6.6)]
    m.lathe(prof, "stone", 14, smooth=False)
    m.loft([(-3.2, -.6, .7), (-.9, -1.4, .75)], .72, "stone", 12, steps=1)
    m.ball((.5, -.4, .8), (.8, .6, .3), "leafA", 9, 5)
    m.ball((.2, 0, 6.8), (.9, .9, .3), "leafA", 9, 5)
    out.append(plain(m, 2, floor=0))
    m = Model("starfish")
    for k in range(5):
        a = TAU * k / 5
        m.loft([(0, 0, .18), (math.cos(a) * .6, math.sin(a) * .6, .2), (math.cos(a + .1) * 1.3, math.sin(a + .1) * 1.3, .1)], [.36, .28, .06], "imp", 7, steps=2, flat=.6)
    out.append(plain(m, 1, floor=0))
    return out


RIDGES = {"royal": ((1.3, 46, 1.0), (4.1, 30, .8)), "neon": ((2.2, 42, 1.0), (5.7, 26, 1.0)),
          "forest": ((3.1, 34, .25), (6.3, 22, .15)), "ocean": ((8.2, 40, .55), (2.9, 24, .4))}


def theme_scene(theme):
    (s1, h1, k1), (s2, h2, k2) = RIDGES[theme]
    objs = [hill(theme), ridge(theme, "ridgeFar", "ridgeFar", s1, h1, k1), ridge(theme, "ridgeNear", "ridgeNear", s2, h2, k2), moon(theme), cloud()]
    objs += camp() + globals()[theme]()
    for o in objs:
        print("KS", theme, o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
    export(f"scene_{theme}.glb", objs, keep_uv=("hill",))


if __name__ == "__main__":
    for name in [a for a in sys.argv[sys.argv.index("--") + 2:] if not a.startswith("-")] or ["props", "royal", "neon", "forest", "ocean"]:
        reset()
        props() if name == "props" else theme_scene(name)
