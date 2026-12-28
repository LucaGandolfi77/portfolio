"""Building places. Written in the game's own axes (x east, y up, z south); turned into Blender's at the end.
Every vertex carries: tiling uv, a tint, and in the alpha a surface id: 0..15 a layer of the texture atlas, 16..31 a kind from lib.py."""
import numpy as np
import bpy, math, random, json, os
from mathutils import Vector, Matrix
import lib
from lib import Part, col, PAL
MARBLE, DARK, PARQUET, DAMASK, GILT, PANEL, WINDOW, CARPET, BRICK, IRON, COBBLE, ICE_, PLANK, PLATE, ASHLAR, SNOW = range(16)
AVG = [(0.732, 0.703, 0.66), (0.111, 0.098, 0.102), (0.292, 0.134, 0.056), (0.201, 0.024, 0.032), (0.806, 0.527, 0.188), (0.368, 0.488, 0.518), (0.17, 0.246, 0.384), (0.336, 0.086, 0.045), (0.244, 0.106, 0.075), (0.15, 0.141, 0.149), (0.161, 0.17, 0.198), (0.361, 0.515, 0.629), (0.189, 0.103, 0.05), (0.646, 0.406, 0.141), (0.322, 0.307, 0.301), (0.784, 0.842, 0.933)]
TILE = [1.6, 1.6, 2.0, 1.5, .8, 1.5, 1.4, 1.6, 1.3, 1.6, 2.2, 5.0, 1.6, 1.5, 2.0, 5.0]   # metres per repeat
V = Vector; TAU = 2 * math.pi
class Shell:
    def __init__(s): s.v, s.f, s.uv, s.c, s.k, s.g = [], [], [], [], [], []; s.lights = []; s.glow = []; s.group = 'w'
    def face(s, pts, k, tint=(1, 1, 1), uv=None, flip=False):
        """pts anticlockwise seen from the visible side"""
        pts = [V(p) for p in pts]; n = len(s.v); nrm = (pts[1] - pts[0]).cross(pts[2] - pts[0]); a = [abs(x) for x in nrm]; T = TILE[k] if k < 16 else 1
        if uv is None: uv = [(p.x / T, -p.z / T) for p in pts] if a[1] >= max(a[0], a[2]) else [((p.z if a[0] > a[2] else p.x) / T, p.y / T) for p in pts]
        s.v += pts; s.f.append(tuple(range(n, n + len(pts)))[::-1 if flip else 1]); s.uv += uv; s.c += [tuple(tint)] * len(pts); s.k += [k] * len(pts); s.g.append(s.group)
    def grid(s, o, u, w, nu, nw, k, tint=(1, 1, 1)):
        """a rectangle cut up finely enough for its uv; o corner, u and w edges"""
        o, u, w = V(o), V(u), V(w)
        for i in range(nu):
            for j in range(nw): s.face([o + u * i / nu + w * j / nw, o + u * (i + 1) / nu + w * j / nw, o + u * (i + 1) / nu + w * (j + 1) / nw, o + u * i / nu + w * (j + 1) / nw], k, tint)
    def floor(s, x0, z0, x1, z1, k, tint=(1, 1, 1), y=0.0): s.grid((x0, y, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1), max(1, round((x1 - x0) / 3)), max(1, round((z1 - z0) / 3)), k, tint)
    def box(s, c, d, k, tint=(1, 1, 1), yaw=0.0, bottom=False):
        x, y, z = d[0] / 2, d[1] / 2, d[2] / 2; R = Matrix.Rotation(yaw, 3, 'Y'); P = lambda a, b, e: V(c) + R @ V((a * x, b * y, e * z))
        F = [((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)), ((1, -1, -1), (-1, -1, -1), (-1, 1, -1), (1, 1, -1)), ((1, -1, 1), (1, -1, -1), (1, 1, -1), (1, 1, 1)), ((-1, -1, -1), (-1, -1, 1), (-1, 1, 1), (-1, 1, -1)), ((-1, 1, 1), (1, 1, 1), (1, 1, -1), (-1, 1, -1))] + ([((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1))] if bottom else [])
        for q in F: s.face([P(*e) for e in q], k, tint)
    def lathe(s, c, prof, k, tint=(1, 1, 1), n=16, a0=0.0, a1=TAU, flat=None):
        """prof: (radius, height[, kind, tint]) from the ground up, turned round c"""
        c = V(c); T = TILE[k] if k < 16 else 1; ln = 0
        for i in range(len(prof) - 1):
            (r0, y0), (r1, y1) = prof[i][:2], prof[i + 1][:2]; kk = prof[i][2] if len(prof[i]) > 2 else k; tt = prof[i][3] if len(prof[i]) > 3 else tint; dl = math.hypot(r1 - r0, y1 - y0); per = max(1, round(TAU * max(r0, r1) / T))
            for j in range(n):
                A, B = a0 + (a1 - a0) * j / n, a0 + (a1 - a0) * (j + 1) / n; q = [c + V((math.sin(A) * r0, y0, math.cos(A) * r0)), c + V((math.sin(B) * r0, y0, math.cos(B) * r0)), c + V((math.sin(B) * r1, y1, math.cos(B) * r1)), c + V((math.sin(A) * r1, y1, math.cos(A) * r1))]
                u0, u1 = per * j / n * (a1 - a0) / TAU, per * (j + 1) / n * (a1 - a0) / TAU; uv = [(u0, ln / T), (u1, ln / T), (u1, (ln + dl) / T), (u0, (ln + dl) / T)]
                if r0 < 1e-4: q = q[1:]; uv = uv[1:]
                elif r1 < 1e-4: q = q[:3]; uv = uv[:3]
                s.face(q, kk, tt, uv)
            ln += dl
    def profile(s, a, b, prof, k, tint=(1, 1, 1)):
        """a moulding along a wall from a to b (x, z); the wall is on the left hand looking a to b... prof: (out, y)"""
        a, b = V((a[0], 0, a[1])), V((b[0], 0, b[1])); d = (b - a).normalized(); o = V((-d.z, 0, d.x))
        for i in range(len(prof) - 1): (o0, y0), (o1, y1) = prof[i], prof[i + 1]; s.face([a + o * o0 + V((0, y0, 0)), b + o * o0 + V((0, y0, 0)), b + o * o1 + V((0, y1, 0)), a + o * o1 + V((0, y1, 0))], k, tint)
    def part(s, p, at=(0, 0, 0), yaw=0.0, sc=1.0, tint=1.0):
        """a Part from lib.py (z up, facing -y) standing in the room"""
        n = len(s.v); R = Matrix.Rotation(yaw, 3, 'Y'); at = V(at)
        s.v += [at + R @ V((q.x, q.z, -q.y)) * sc for q in p.v]; s.f += [tuple(i + n for i in f) for f in p.f]; s.uv += [(q.x * .5, q.z * .5) for q in p.v]; s.c += [tuple(x * tint for x in c[:3]) for c in p.c]; s.k += [16 + k for k in p.k]; s.g += [s.group] * len(p.f)
    def light(s, at, c, w, r=.15, glow=0.0, flick=1.0): s.lights.append(dict(p=[round(x, 2) for x in at], c=c, w=w, r=r, f=flick)); glow and s.glow.append([*[round(x, 2) for x in at], *c, glow])
    # ---- walls: a run from a to b with the room on its right... seen from inside
    def wall(s, a, b, H, bay=None, top=True):
        """dresses a wall: skirting, panel, dado rail, damask, cornice. bay(i, centre, yaw, width) decorates each bay"""
        a3, b3 = V((a[0], 0, a[1])), V((b[0], 0, b[1])); L = (b3 - a3).length; d = (b3 - a3) / L
        def strip(y0, y1, k, tint=(1, 1, 1), o=0.0):
            nrm = V((-d.z, 0, d.x)) * o; n = max(1, round(L / 3)); s.grid(a3 + nrm + V((0, y0, 0)), b3 - a3, (0, y1 - y0, 0), n, 1, k, tint)
        strip(0, 1.05, PANEL, (.55, .62, .70)); strip(1.05, H, DAMASK); s.profile(a, b, [(0, 0), (.09, 0), (.09, .16), (.04, .22), (0, .22)], MARBLE, (.8, .8, .8)); s.profile(a, b, [(0, 1.0), (.07, 1.02), (.07, 1.09), (0, 1.12)], GILT); 
        if top: s.profile(a, b, [(0, H - .62), (.06, H - .60), (.06, H - .52), (.16, H - .34), (.28, H - .22), (.34, H - .10), (.34, H), (0, H + .001)], GILT, (.95, .92, .88)); s.profile(a, b, [(0, H - .80), (.035, H - .78), (.035, H - .74), (0, H - .72)], GILT)
        return a3, d, L, V((-d.z, 0, d.x)), math.atan2(-d.z, d.x) * 1.0
    def bays(s, w, n, fn):
        a, d, L, o, _ = w; yaw = math.atan2(o.x, o.z)
        for i in range(n): fn(s, i, a + d * L * (i + .5) / n, yaw, L / n, d, o)
def pilaster(s, at, yaw, H, w=.46, dep=.14, k=MARBLE):
    R = Matrix.Rotation(yaw, 3, 'Y'); B = lambda y0, y1, ww, dd, kk, t=(1, 1, 1): s.box(V(at) + R @ V((0, 0, dd / 2)) + V((0, (y0 + y1) / 2, 0)), (ww, y1 - y0, dd), kk, t, yaw)
    B(0, .34, w * 1.25, dep * 1.4, k, (.75, .75, .78)); B(.34, H - 1.05, w, dep, k); B(H - 1.05, H - .97, w * 1.12, dep * 1.2, GILT); B(H - .97, H - .70, w * 1.16, dep * 1.25, GILT, (.9, .85, .8)); B(H - .70, H - .60, w * 1.34, dep * 1.5, GILT)
def window(s, at, yaw, w=1.7, y0=.95, y1=4.3, glowc=(.42, .60, 1.0), power=26):
    """a tall arched window with night behind it; it throws cold light into the room"""
    R = Matrix.Rotation(yaw, 3, 'Y'); at = V(at); P = lambda x, y, z=.03: at + R @ V((x, y, z)); r = w / 2; ys = y1 - r; n = 10; arc = [(math.cos(math.pi * i / n) * r, ys + math.sin(math.pi * i / n) * r) for i in range(n + 1)]; pts = [(-r, y0), (r, y0)] + arc
    s.face([P(x, y) for x, y in pts], WINDOW, (1, 1, 1), [(x / 1.4 + .5, (y - y0) / 1.4) for x, y in pts])
    out = [(r, y0)] + arc + [(-r, y0)]
    for q in range(len(out) - 1):
        (x0, a0), (x1, a1) = out[q], out[q + 1]; g = lambda x, y, e: (x * (1 + e / r), y if y <= ys + 1e-6 else ys + (y - ys) * (1 + e / r))
        for (e0, z0), (e1, z1) in (((0, .03), (0, .12)), ((0, .12), (.13, .12)), ((.13, .12), (.17, .0))): A, B, C, D = g(x0, a0, e0), g(x1, a1, e0), g(x1, a1, e1), g(x0, a0, e1); s.face([P(*A, z0), P(*D, z1), P(*C, z1), P(*B, z0)], GILT)
    s.box(P(0, y0 - .06, .12), (w + .5, .12, .30), MARBLE, (.9, .9, .9), yaw); s.light(P(0, (y0 + y1) / 2, .5), glowc, power, .9, 0, 0); s.shafts = getattr(s, 'shafts', []); q = P(0, y1 - .6, .1); s.shafts.append([round(x, 2) for x in q] + [round(yaw, 3), w])
def curtain(s, at, yaw, x, y0, y1, w=.55, side=1):
    R = Matrix.Rotation(yaw, 3, 'Y'); n = 14; rows = [(y1, 1.0), (y1 * .6 + y0 * .4, .80), (y0 + 1.25, .40), (y0 + .9, .52), (y0, .72)]; g = []
    for y, k in rows: g.append([V(at) + R @ V((x + side * (w * k * i / n - w * .5), y, .16 + .055 * math.sin(i * 2.4))) for i in range(n + 1)])
    for a, b in zip(g, g[1:]):
        for i in range(n): q = [b[i], b[i + 1], a[i + 1], a[i]]; t = .55 + .45 * math.sin(i * 2.4 + .8); s.face(q if side > 0 else q[::-1], 16 + lib.VELVET, tuple(c * t for c in col('velvet')))
    s.box(V(at) + R @ V((x - side * w * .22, y0 + 1.22, .20)), (w * .55, .07, .16), GILT, (1, 1, 1), yaw)
def column(s, x, z, r=.42, H=6.0, k=MARBLE, tint=(1, 1, 1)):
    s.lathe((x, 0, z), [(r * 1.45, 0), (r * 1.45, .20), (r * 1.25, .26), (r * 1.28, .34, GILT), (r * 1.05, .42), (r, .55), (r * .94, H - .95, GILT), (r * 1.06, H - .90, GILT), (r * 1.02, H - .80, GILT, (.8, .75, .7)), (r * 1.35, H - .42, GILT), (r * 1.55, H - .30, MARBLE), (r * 1.6, H - .10, MARBLE), (0, H - .10)], k, tint, 20)
def sconce(s, at, yaw, c=(1.0, .60, .26), w=34, k=1.0):
    """gaslight on a brass arm"""
    p = Part(); v, f = lib.tube([(0, 0, 0), (0, -.10, -.06), (0, -.24, -.02), (0, -.26, .08)], [.035, .018, .016, .030], 8); p.add(v, f, 'brass', lib.BRASS, 'x'); v, f = lib.box((0, -.01, 0), (.14, .03, .30), bevel=.01); p.add(v, f, 'brassd', lib.BRASS, 'x'); v, f = lib.loft([lib.ring((0, -.26, z), r, r, 12) for z, r in ((.08, .045), (.12, .10), (.22, .125), (.32, .095), (.36, .05))]); p.add(v, f, (1.0, .66, .34), lib.GLOW, 'x')
    s.part(p, at, yaw, k); R = Matrix.Rotation(yaw, 3, 'Y'); s.light(V(at) + R @ V((0, .22, .40)), c, w, .12, 1.1)
def chandelier(s, at, k=1.0, c=(1.0, .62, .30), w=170, arms=10):
    p = Part(); v, f = lib.tube([(0, 0, 1.9), (0, 0, .5)], .018, 6); p.add(v, f, 'brassd', lib.BRASS, 'x'); v, f = lib.loft([lib.ring((0, 0, z), r, r, 14) for z, r in ((-.34, .02), (-.28, .07), (-.16, .16), (0, .10), (.14, .20), (.28, .11), (.5, .05))]); p.add(v, f, 'brass', lib.BRASS, 'x')
    for lay, (R0, z0, n) in enumerate(((.95, 0, arms), (.55, .34, arms // 2))):
        for i in range(n):
            a = TAU * (i + lay * .5) / n; d = V((math.cos(a), math.sin(a), 0)); v, f = lib.tube([d * .10 + V((0, 0, z0 + .05)), d * R0 * .5 + V((0, 0, z0 - .16)), d * R0 * .92 + V((0, 0, z0 - .06)), d * R0 + V((0, 0, z0 + .06))], .017, 6); p.add(v, f, 'brass', lib.BRASS, 'x'); v, f = lib.tube([d * R0 + V((0, 0, z0 + .05)), d * R0 + V((0, 0, z0 + .09))], [.05, .035], 8); p.add(v, f, 'copper', lib.COPPER, 'x'); v, f = lib.ball(d * R0 + V((0, 0, z0 + .17)), (.052, .052, .080), 8, 6); p.add(v, f, (1.0, .70, .38), lib.GLOW, 'x')
            v, f = lib.ball(d * R0 * .78 + V((0, 0, z0 - .22)), (.022, .022, .045), 6, 5); p.add(v, f, (.6, .75, .95), lib.GLASS, 'x')
    lib.cog if False else None; s.part(p, at, 0, k); s.light(V(at) + V((0, .1 * k, 0)), c, w, .7 * k, 2.6 * k)
def wheel(s, c, r, t, teeth, k, tint, yaw=0.0, flat=False, spokes=6):
    """a big still cog as decoration; flat = lying on the floor"""
    from folk import cog
    p = Part(); cog(p, (0, 0, 0), (0, 0, 1) if flat else (0, 1, 0), r, t, teeth, tint, k, 'x', .74)
    for i in range(spokes): a = math.pi * i / spokes; v, f = lib.box((0, 0, 0), (r * 1.6, r * .11, t * .7) if flat else (r * 1.6, t * .7, r * .11), rot=Matrix.Rotation(a, 3, 'Z' if flat else 'Y')); p.add(v, f, tint, k, 'x')
    v, f = lib.tube([(0, 0, -t * .8), (0, 0, t * .8)] if flat else [(0, -t * .8, 0), (0, t * .8, 0)], r * .20, 16); p.add(v, f, 'copper', lib.COPPER, 'x'); s.part(p, c, yaw)

# ------------------------------------------------------------------ to Blender, and the bake
def ob(s, name, faces):
    used = {}; vs, fs, li = [], [], []
    for q in faces:
        g = []
        for i in s.f[q]:
            if i not in used: used[i] = len(vs); vs.append(i)
            g.append(used[i]); li.append(i)
        fs.append(g)
    me = bpy.data.meshes.new(name); me.from_pydata([(s.v[i].x, -s.v[i].z, s.v[i].y) for i in vs], [], fs); ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', [x for i in vs for x in (*[min(1, c) for c in s.c[i]], (s.k[i] + .5) / 32)])
    uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', [x for i in li for x in s.uv[i]]); me.uv_layers.new(name='Light')
    al = me.color_attributes.new('Albedo', 'FLOAT_COLOR', 'POINT'); al.data.foreach_set('color', [x for i in vs for x in (*[a * b for a, b in zip(s.c[i], AVG[s.k[i]] if s.k[i] < 16 else (1, 1, 1))], 1)])
    em = me.attributes.new('Emit', 'FLOAT', 'POINT'); em.data.foreach_set('value', [3.0 if s.k[i] in (16 + lib.GLOW, 16 + lib.OCCULT, 16 + lib.HEAT) else (.9 if s.k[i] == WINDOW else 0) for i in vs])
    for q in me.polygons: q.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(35)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def material():
    m = bpy.data.materials.new('place'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Albedo'; nt.links.new(a.outputs[0], b.inputs['Base Color']); e = nt.nodes.new('ShaderNodeAttribute'); e.attribute_name = 'Emit'; nt.links.new(a.outputs[0], b.inputs['Emission Color']); nt.links.new(e.outputs['Fac'], b.inputs['Emission Strength']); return m
def cycles(samples):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.sample_clamp_indirect = 3; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
def despeckle(a):
    """stray bright samples: no texel may outshine the middle of its neighbours by much; then a light blur that never crosses into the empty black"""
    l = a.max(-1); near = np.stack([np.roll(np.roll(l, i, 0), j, 1) for i in (-2, 0, 2) for j in (-2, 0, 2)]); near = np.where(near <= 0, l[None], near); m = np.partition(near, 4, axis=0)[4]; k = np.where(l > m * 1.25 + .01, (m * 1.25 + .01) / np.maximum(l, 1e-6), 1); a = a * k[..., None]
    w = (l > 0).astype(np.float32); s = np.zeros_like(a); n = np.zeros_like(w)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): q = (2 - abs(i)) * (2 - abs(j)); ww = np.roll(np.roll(w, i, 0), j, 1) * q; s += np.roll(np.roll(a, i, 0), j, 1) * ww[..., None]; n += ww
    return np.where(w[..., None] > 0, s / np.maximum(n, 1e-6)[..., None], 0)
def unwrap(obs, cut=.10, share=.80):
    """floors and walls get most of the light map; the thousand small mouldings share a strip"""
    big = {}
    for o in obs: a = np.empty(len(o.data.polygons), np.float32); o.data.polygons.foreach_get('area', a); big[o.name] = a > cut
    for pick in (True, False):
        bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.object and bpy.context.object.mode != 'OBJECT' else None
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True); me = o.data; me.vertices.foreach_set('select', np.zeros(len(me.vertices), bool)); me.edges.foreach_set('select', np.zeros(len(me.edges), bool)); me.polygons.foreach_set('select', big[o.name] == pick)
        bpy.context.view_layer.objects.active = obs[0]; bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0008, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        for o in obs:   # what is far away gets little of the light map
            if o.name[:2] in ('bg', 'mv'): me = o.data; u = me.uv_layers['Light'].data; b = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', b); b *= .22; u.foreach_set('uv', b)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0012 if pick else .0009, rotate=False); bpy.ops.object.mode_set(mode='OBJECT')
        for o in obs:
            me = o.data; u = me.uv_layers['Light'].data; b = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', b); b = b.reshape(-1, 2); n = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', n); f = np.repeat(big[o.name] == pick, n)
            b[f, 1] = b[f, 1] * (share - .004) if pick else share + b[f, 1] * (1 - share); u.foreach_set('uv', b.ravel())
def bake(s, out, name, size=2048, samples=48, sky=(.02, .03, .06), env_at=None):
    """one object per group; one light map for the whole place"""
    groups = {}
    for i, g in enumerate(s.g): groups.setdefault(g, []).append(i)
    m = material(); obs = []
    for g, fs in groups.items(): o = ob(s, g, fs); o.data.materials.append(m); obs.append(o)
    for o in obs: o.data.uv_layers.active = o.data.uv_layers['Light']
    unwrap(obs)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*sky, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
    for l in s.lights: d = bpy.data.lights.new('l', 'POINT'); d.energy = l['w'] * 1.0; d.color = l['c']; d.shadow_soft_size = l['r']; q = bpy.data.objects.new('l', d); q.location = (l['p'][0], -l['p'][2], l['p'][1]); bpy.context.scene.collection.objects.link(q)
    cycles(samples); im = bpy.data.images.new('light', size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.nodes.active = t
    sc = bpy.context.scene; sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 6; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, use_clear=True)
    import numpy as np
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4); np.nan_to_num(a, copy=False); lum = a[..., :3].max(-1); print('LIGHT mean', float(lum[lum > 0].mean()), 'p99', float(np.percentile(lum[lum > 0], 99)))
    a[..., :3] = despeckle(a[..., :3]); a[..., :3] = np.sqrt(np.clip(a[..., :3] / 4.0, 0, 1)); a[..., 3] = 1; o8 = bpy.data.images.new('o', size, size); o8.colorspace_settings.name = 'Non-Color'; o8.pixels.foreach_set(a.ravel()); o8.filepath_raw = f'{out}/{name}_light.png'; o8.file_format = 'PNG'; o8.save()
    # what the brass sees: a round picture from the middle of each zone
    nt.nodes.remove(t)
    for i, at in enumerate(env_at or []):
        c = bpy.data.cameras.new('e'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; co = bpy.data.objects.new('e', c); co.location = (at[0], -at[2], at[1]); co.rotation_euler = (math.radians(90), 0, 0); sc.collection.objects.link(co); sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = 512, 256; sc.cycles.samples = 48; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'OPEN_EXR'; f = f'{out}/{name}_env{i}.exr'; sc.render.filepath = f; bpy.ops.render.render(write_still=True)
        e = bpy.data.images.load(f); b = np.empty(512 * 256 * 4, np.float32); e.pixels.foreach_get(b); b = b.reshape(256, 512, 4); b[..., :3] = np.sqrt(np.clip(b[..., :3] / 4.0, 0, 1)); b[..., 3] = 1; q = bpy.data.images.new('q', 512, 256); q.colorspace_settings.name = 'Non-Color'; q.pixels.foreach_set(b.ravel()); q.filepath_raw = f'{out}/{name}_env{i}.png'; q.file_format = 'PNG'; q.save()
    for o in obs:
        o.data.attributes.remove(o.data.attributes['Albedo']); o.data.attributes.remove(o.data.attributes['Emit']); o.data.color_attributes.active_color = o.data.color_attributes['Color']; o.data.color_attributes.render_color_index = 0
    lib.export(f'{out}/p_{name}.glb', obs); json.dump(dict(lights=s.lights, glow=s.glow, shafts=getattr(s, 'shafts', []), spin=getattr(s, 'spin', [])), open(f'{out}/{name}.json', 'w')); print('PLACE', name, 'tris', sum(len(f) - 2 for f in s.f), 'objects', len(obs), 'lights', len(s.lights))
def shot(name, out, cam, at, fov=42, res=(1100, 620), samples=48):
    sc = bpy.context.scene; c = bpy.data.cameras.new('s'); c.angle = math.radians(fov); o = bpy.data.objects.new('s', c); o.location = (cam[0], -cam[2], cam[1]); o.rotation_euler = (V((at[0], -at[2], at[1])) - V(o.location)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = res; sc.cycles.samples = samples; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 1.0; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = f'{out}/{name}.jpg'; bpy.ops.render.render(write_still=True)
