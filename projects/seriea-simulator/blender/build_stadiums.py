"""Campanile - three grounds, the ball and the goal. Headless:
  blender -b -P build_stadiums.py -- OUTDIR [SAVEDIR]
Blender x,y = pitch x,y in metres, z up. One flat-shaded mesh per ground; vertex colour rgb = paint x baked light,
alpha: 1 plain, 0.75 home colour A, 0.5 home colour B, 0.25 lamp/window that lights up in the evening.
Rows of seats go out as `extras` and the game fills them with an instanced crowd.
"""
import bpy, bmesh, math, sys, json, random, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; SAVE = A[1] if len(A) > 1 else None
V = Vector; pi = math.pi
def lin(h, a=1.0):
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)
class Build:
    def __init__(s): s.v = []; s.f = []; s.c = []; s.rows = []; s.rnd = random.Random(7); s.ao = []
    def quad(s, pts, col, a=1.0, ao=True):
        i = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(i, i + len(pts)))); s.c.append(lin(col, a) if isinstance(col, str) else (*col[:3], a)); s.ao.append(ao)
    def box(s, c, size, col, rot=0, a=1.0, top=None, bottom=False, taper=1.0):
        x, y, z = (q / 2 for q in size); R = Matrix.Rotation(rot, 3, 'Z'); C = V(c)
        P = [C + R @ V((sx * x * (taper if sz > 0 else 1), sy * y * (taper if sz > 0 else 1), sz * z)) for sz in (-1, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): s.quad([P[i] for i in q], col, a)
        s.quad([P[i] for i in (4, 5, 6, 7)], top or col, a)
        if bottom: s.quad([P[i] for i in (3, 2, 1, 0)], col, a)
    def prism(s, c, r0, r1, h, n, col, a=1.0, cap=True, rot=0, capcol=None):
        C = V(c); lo = [C + V((math.cos(rot + 2 * pi * i / n) * r0, math.sin(rot + 2 * pi * i / n) * r0, 0)) for i in range(n)]
        if r1 <= 0: hi = C + V((0, 0, h)); [s.quad([lo[i], lo[(i + 1) % n], hi], col, a) for i in range(n)]; return
        hi = [C + V((math.cos(rot + 2 * pi * i / n) * r1, math.sin(rot + 2 * pi * i / n) * r1, h)) for i in range(n)]
        for i in range(n): j = (i + 1) % n; s.quad([lo[i], lo[j], hi[j], hi[i]], col, a)
        if cap: s.quad(hi, capcol or col, a)
    def beam(s, p, q, w, col, a=1.0):
        p, q = V(p), V(q); d = (q - p).normalized(); u = d.cross(V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))).normalized() * w / 2; n = d.cross(u)
        c = [u + n, -u + n, -u - n, u - n]
        for i in range(4): j = (i + 1) % 4; s.quad([p + c[i], p + c[j], q + c[j], q + c[i]], col, a)
    def house(s, x, y, z, w, d, h, wall, roof='#b4573a', rot=0, win=True):
        s.box((x, y, z + h / 2), (w, d, h), wall, rot); R = Matrix.Rotation(rot, 3, 'Z'); C = V((x, y, z + h)); rh = min(w, d) * .28; o = .35
        p = lambda a, b, c: C + R @ V((a, b, c)); W, D = w / 2 + o, d / 2 + o
        s.quad([p(-W, -D, -.1), p(W, -D, -.1), p(W, 0, rh), p(-W, 0, rh)], roof); s.quad([p(W, D, -.1), p(-W, D, -.1), p(-W, 0, rh), p(W, 0, rh)], roof)
        for q in (-1, 1): s.quad([p(q * w / 2, -d / 2 * q, 0), p(q * w / 2, d / 2 * q, 0), p(q * w / 2, 0, rh * .9)], wall)
        if win:
            for side in (-1, 1):
                for i in range(max(1, int(w // 2.6))):
                    for j in range(max(1, int(h // 3))):
                        X = -w / 2 + (i + .5) * w / max(1, int(w // 2.6)); Z = -h + 1.7 + j * 2.9; Y = side * (d / 2 + .03)
                        q = [p(X - .45, Y, Z - .65), p(X + .45, Y, Z - .65), p(X + .45, Y, Z + .65), p(X - .45, Y, Z + .65)]
                        s.quad(q if side < 0 else q[::-1], '#4b5563', .25 if s.rnd.random() < .6 else 1, False)
                        for e in (-1, 1): # shutters
                            q = [p(X + e * .68 - .2, Y * 1.002, Z - .65), p(X + e * .68 + .2, Y * 1.002, Z - .65), p(X + e * .68 + .2, Y * 1.002, Z + .65), p(X + e * .68 - .2, Y * 1.002, Z + .65)]
                            s.quad(q if side < 0 else q[::-1], s.shut, 1, False)
    shut = '#3f6b57'
    def cypress(s, x, y, z=0, h=9): s.prism((x, y, z), .16, .16, .8, 5, '#5b4636', cap=False); s.prism((x, y, z + .6), .55 * h / 9, 1.05 * h / 9, h * .3, 7, '#2f5a3a', cap=False); s.prism((x, y, z + .6 + h * .3), 1.05 * h / 9, 0, h * .7, 7, '#386a42')
    def pine(s, x, y, z=0, h=9):
        s.prism((x, y, z), .32, .2, h * .72, 6, '#7a5a42', cap=False); s.prism((x, y, z + h * .66), 1.2, 3.4, h * .13, 9, '#3c6b3c', cap=False); s.prism((x, y, z + h * .79), 3.4, 1.4, h * .15, 9, '#4d8047', capcol='#58904f')
    def bush(s, x, y, z, r, col='#4f7f42'): s.prism((x, y, z), r, r * .8, r * .7, 7, col, cap=False); s.prism((x, y, z + r * .7), r * .8, r * .3, r * .5, 7, col)
    def tower(s, x, y, z, w, h, wall, trim, roof, spire=6, bell=True, rot=0):
        s.box((x, y, z + h / 2), (w, w, h), wall, rot, taper=.94); R = Matrix.Rotation(rot, 3, 'Z'); W = w * .94
        for k in (.34, .66): s.box((x, y, z + h * k), (w * 1.02, w * 1.02, .35), trim, rot)
        s.box((x, y, z + h + .25), (W * 1.16, W * 1.16, .5), trim, rot, bottom=True); b = h * .17
        for sx in (-1, 1):
            for sy in (-1, 1): c = V((x, y, z + h + .5 + b / 2)) + R @ V((sx * W * .39, sy * W * .39, 0)); s.box(c, (W * .22, W * .22, b), wall, rot)
        if bell: s.prism((x, y, z + h + .5 + b * .30), W * .24, W * .11, b * .42, 9, '#b08a3c'); s.beam((x - W * .4, y, z + h + .5 + b * .78), (x + W * .4, y, z + h + .5 + b * .78), .2, '#5b4636')
        s.box((x, y, z + h + .7 + b), (W * 1.16, W * 1.16, .4), trim, rot, bottom=True); s.prism((x, y, z + h + .9 + b), W * .78, 0, spire, 4 if spire < 9 else 8, roof, rot=rot + pi / 4)
        s.beam((x, y, z + h + .9 + b + spire - .1), (x, y, z + h + 2.4 + b + spire), .1, '#c9a24b'); 
        for side in range(4): # clock
            a = rot + side * pi / 2; n = V((math.sin(a), -math.cos(a), 0)); u = V((math.cos(a), math.sin(a), 0)); c = V((x, y, z + h * .86)) + n * (w * .485)
            s.quad([c + u * math.cos(t) * w * .27 + V((0, 0, 1)) * math.sin(t) * w * .27 for t in [2 * pi * i / 10 for i in range(10)]], '#f4ead2', .25, False)
            s.quad([c + n * .05 + u * -.06, c + n * .05 + u * .06, c + n * .05 + u * .06 + V((0, 0, w * .2)), c + n * .05 - u * .06 + V((0, 0, w * .2))], '#2b2b2b', 1, False)
    def stand(s, a, b, rows, base=.9, rise=.42, deep=.82, col='#c9c4b8', seat=None, back=True, sec=0, wall=None):
        """Front line a->b (pitch on the left of the walk direction). Records seat rows."""
        a, b = V((*a, 0)), V((*b, 0)); L = (b - a).length; u = (b - a) / L; n = V((u.y, -u.x, 0)); Z = V((0, 0, 1))
        s.quad([a, b, b + Z * base, a + Z * base], wall or col, 1)
        for r in range(rows):
            p, q = a + n * deep * r, b + n * deep * r; z = base + rise * r
            s.quad([p + Z * z, q + Z * z, q + n * deep + Z * z, p + n * deep + Z * z], col)
            if r < rows - 1: s.quad([p + n * deep + Z * z, q + n * deep + Z * z, q + n * deep + Z * (z + rise), p + n * deep + Z * (z + rise)], '#ffffff' if seat else col, .75 if seat == 'A' else .5 if seat == 'B' else 1)
            s.rows.append([round(c, 2) for c in (*(p + n * deep * .5).xy, z, *(q + n * deep * .5).xy, z)])
        e = rows * deep; zt = base + rise * (rows - 1)
        for p, sg in ((a, -1), (b, 1)):
            pts = [p, p + n * e, p + n * e + Z * zt, p + Z * base]; s.quad(pts if sg < 0 else pts[::-1], col)
        if back:
            h = zt + 1.3; p, q = a + n * e, b + n * e
            s.quad([p + Z * zt, q + Z * zt, q + Z * h, p + Z * h], wall or col); s.quad([q, p, p + Z * h, q + Z * h], wall or col); s.quad([p + Z * h, q + Z * h, q + n * .25 + Z * h, p + n * .25 + Z * h], wall or col)
        return n, e, zt, L, u
    def roof(s, a, b, back, front, h0, h1, col, post='#e9e4d8', accent=.75, every=9):
        a, b = V((*a, 0)), V((*b, 0)); L = (b - a).length; u = (b - a) / L; n = V((u.y, -u.x, 0)); Z = V((0, 0, 1))
        P = [a + n * front + Z * h1, b + n * front + Z * h1, b + n * back + Z * h0, a + n * back + Z * h0]
        s.quad(P, col, 1, False); s.quad([p - Z * .18 for p in P][::-1], '#8d8778'); s.quad([P[0] - Z * .75, P[1] - Z * .75, P[1], P[0]], '#ffffff', accent, False)
        k = int(L // every)
        for i in range(k + 1):
            p = a + u * L * i / k; s.beam(p + n * (back - .3), p + n * (back - .3) + Z * h0, .3, post); s.beam(p + n * (back - .3) + Z * (h0 - 2), p + n * (front + back) * .5 + Z * ((h0 + h1) / 2 - .15), .16, post)
    def boards(s, y=56.2, x=38.2):
        """Low advertising-style boards painted in the club's colours, no words."""
        def run(p, q, n):
            p, q = V((*p, 0)), V((*q, 0)); k = max(1, round((q - p).length / 6)); 
            for i in range(k):
                a, b = p + (q - p) * i / k, p + (q - p) * (i + .97) / k; s.quad([a, b, b + V((0, 0, .85)), a + V((0, 0, .85))], '#ffffff', .75 if i % 2 else .5); s.quad([b, a, a + V((0, 0, .85)), b + V((0, 0, .85))], '#6d6a62')
        run((-x, -y), (-x, y), 0); run((x, y), (x, -y), 0); run((-x, y), (-6, y), 0); run((6, y), (x, y), 0); run((-6, y + 1.4), (6, y + 1.4), 0); run((x, -y), (6, -y), 0); run((-6, -y), (-x, -y), 0); run((6, -y - 1.4), (-6, -y - 1.4), 0)
    def ground(s, r, col, hole=(40.5, 58.5)):
        X, Y = hole; n = 40; ring = []
        for i in range(n):
            a = 2 * pi * i / n; ring.append((math.cos(a) * r, math.sin(a) * r, -.06))
        def inner(i):
            a = 2 * pi * i / n; c, q = math.cos(a), math.sin(a); k = min(X / abs(c) if abs(c) > 1e-6 else 1e9, Y / abs(q) if abs(q) > 1e-6 else 1e9); return (c * k, q * k, -.06)
        for i in range(n): j = (i + 1) % n; s.quad([inner(i), ring[i], ring[j], inner(j)], col, 1, True)
    def hills(s, r0, r1, h, col, n=44, seed=1, gap=None, tint=None):
        rnd = random.Random(seed); hs = [h * (.45 + .55 * rnd.random()) for _ in range(n)]
        for _ in range(2): hs = [(hs[i - 1] + 2 * hs[i] + hs[(i + 1) % n]) / 4 for i in range(n)]
        P = lambda i, r, z: (math.cos(2 * pi * i / n) * r, math.sin(2 * pi * i / n) * r, z)
        for i in range(n):
            j = (i + 1) % n; am = (i + .5) / n * 360
            if gap and gap[0] < am < gap[1]: continue
            m = .5 + .15 * math.sin(i * 1.7); 
            s.quad([P(i, r0, -.5), P(j, r0, -.5), P(j, r0 + (r1 - r0) * .5, hs[j] * .62), P(i, r0 + (r1 - r0) * .5, hs[i] * .62)], col, 1, False); s.quad([P(i, r0 + (r1 - r0) * .5, hs[i] * .62), P(j, r0 + (r1 - r0) * .5, hs[j] * .62), P(j, r1, hs[j]), P(i, r1, hs[i])], tint or col, 1, False)
    def lamp(s, x, y, h=24, tx=0, ty=0):
        s.beam((x, y, 0), (x, y, h), .5, '#b9bcc0'); d = (V((tx, ty, 0)) - V((x, y, 0))).normalized(); u = V((-d.y, d.x, 0)); c = V((x, y, h)) + d * .5
        s.quad([c - u * 2.4 + V((0, 0, -1.4)), c + u * 2.4 + V((0, 0, -1.4)), c + u * 2.4 - d * .5 + V((0, 0, 1.4)), c - u * 2.4 - d * .5 + V((0, 0, 1.4))][::-1], '#fffbe8', .25, False)
        s.quad([c - u * 2.5 + V((0, 0, -1.5)) - d * .1, c + u * 2.5 + V((0, 0, -1.5)) - d * .1, c + u * 2.5 - d * .6 + V((0, 0, 1.5)), c - u * 2.5 - d * .6 + V((0, 0, 1.5))], '#8a8d91', 1, False)
    def dugouts(s, x=-37.4):
        for y in (-9, 9): s.box((x - 1.2, y, 1.1), (1.4, 6, 2.0), '#dfe6ea', a=.75, bottom=True); s.box((x - .45, y, .45), (.5, 5.4, .45), '#ffffff', a=.5)
    def mesh(s, name, extras, light=True, rays=20):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        tree = BVHTree.FromPolygons([V(p) for p in s.v], s.f); dirs = []
        for i in range(rays): z = 1 - (i + .5) / rays; r = math.sqrt(1 - z * z); a = i * 2.39996; dirs.append(V((r * math.cos(a), r * math.sin(a), z)))
        for p, c, ao in zip(me.polygons, s.c, s.ao):
            q = V((0, 0, 1)).rotation_difference(p.normal); cen = p.center
            for li in p.loop_indices:
                k = 1.0
                if light and ao:
                    w = me.vertices[me.loops[li].vertex_index].co; o0 = w + (cen - w) * .06 + p.normal * .03
                    k = 1 - .62 * sum(1 for d in dirs if tree.ray_cast(o0, q @ d, 9)[0]) / rays
                at.data[li].color = (c[0] * k, c[1] * k, c[2] * k, c[3])
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bm.to_mesh(me); bm.free()
        m = bpy.data.materials.new(name); me.materials.append(m)
        for k, v in extras.items(): o[k] = json.dumps(v)
        o['rows'] = json.dumps(s.rows); print('MESH', name, 'faces', len(s.f), 'rows', len(s.rows)); return o
def export(name):
    f = os.path.join(OUT, name + '.glb'); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_extras=True, export_animations=False, export_texcoords=False, export_normals=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT')
    print('GLB', name, os.path.getsize(f) // 1024, 'KB')
    if SAVE: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAVE, name + '.blend'))
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)

# ------------------------------------------------------------------ 1. Borgo: a ground under the bell tower
def borgo():
    fresh(); b = Build(); b.ground(330, '#7da35a'); b.boards(); b.dugouts()
    st = '#d8c9a8'; w = '#c8ae84'
    b.stand((-41, 34), (-41, -34), 9, col=st, seat='A', wall=w); b.roof((-41, 34), (-41, -34), 7.9, -.6, 7.2, 8.4, '#a85a3c', '#6b4f38')
    b.stand((41, -40), (41, 40), 5, col=st, seat='B', wall=w); b.stand((26, 60), (-26, 60), 5, col=st, seat='A', wall=w); b.stand((-20, -60), (20, -60), 4, col=st, seat='B', wall=w)
    for x, y in ((-50, 52), (50, 52), (-50, -52), (50, -52)): b.lamp(x, y, 21)
    # the village climbs behind the far goal
    walls = ['#e8cf9f', '#e3b98a', '#d99a73', '#efe0bd', '#d8a47f', '#f0d3a8', '#cf8d6d']; r = random.Random(4); b.shut = '#47705c'
    for row, (y, z, n) in enumerate(((80, 0, 9), (91, 3.6, 9), (102, 7.4, 8), (113, 11, 6))):
        if z: b.box((0, y + 7, z / 2), (118 - row * 14, 17, z), '#b8a67a', top='#86a35c')
        for i in range(n):
            x = (i - (n - 1) / 2) * 11.6 + r.uniform(-1.5, 1.5)
            if abs(x - 13) < 8 and row in (1, 2): continue
            b.house(x, y + r.uniform(-1, 1), z, r.uniform(7.5, 10.5), r.uniform(7, 9), r.uniform(5.5, 10), r.choice(walls), r.choice(('#b4573a', '#a84e35', '#c0674a')), r.choice((0, 0, pi / 2)) + r.uniform(-.1, .1))
    b.tower(13, 97, 3.6, 6.4, 30, '#dcbf8e', '#f1e6cc', '#a84e35', 8); b.house(22, 99, 3.6, 13, 18, 10, '#ead7b0', rot=pi / 2)
    for x, y, h in ((-34, 68, 9), (-30, 69, 11), (34, 68, 10), (38, 70, 8), (-60, 30, 10), (-61, 22, 12), (-60, 14, 9), (58, 28, 11), (59, 18, 9), (58, -20, 12), (-60, -25, 10), (30, -72, 10), (24, -74, 12), (-28, -72, 11)): b.cypress(x, y, 0, h)
    for i in range(16): a = r.uniform(3.4, 6.0); q = r.uniform(74, 108); b.bush(math.cos(a) * q, math.sin(a) * q, 0, r.uniform(1.6, 3.4), r.choice(('#6f9550', '#4f7f42', '#8fa85a')))
    for i in range(6): b.house(-78 - i % 2 * 12, -52 + i * 17, 0, 9, 8, 6, r.choice(walls), rot=.3 * i)
    # vineyard rows on the right
    for i in range(9): b.box((66 + i * 5, -4, .7), (1.1, 74, 1.4), '#5c8a3f', top='#76a04c')
    b.hills(170, 300, 46, '#8fae6a', seed=3, tint='#9dbb84'); b.hills(290, 420, 88, '#8ca8a0', seed=8, tint='#a5bcc0')
    b.mesh('borgo', {'info': {'name': 'borgo'}}); export('borgo')
# ------------------------------------------------------------------ 2. Porto: terraces above the sea
def porto():
    fresh(); b = Build(); b.ground(120, '#c9b98f'); b.boards(); b.dugouts(); st = '#f0ece0'; w = '#e7dcc4'; r = random.Random(9); b.shut = '#3b7a9a'
    b.stand((-41, 40), (-41, -40), 10, col=st, seat='A', wall=w)
    n = 14
    for i in range(n + 1): # white arcade above the main stand
        y = 40 - 80 * i / n; b.box((-49.8, y, 6.8), (.9, .9, 4.4), '#fffaf0')
        if i < n:
            y1 = y - 80 / n; pts = [(-49.8, y + (y1 - y) * t, 8 + 1.1 * math.sin(pi * t)) for t in (0, .25, .5, .75, 1)]
            for p, q in zip(pts, pts[1:]): b.quad([p, q, (q[0], q[1], 9.6), (p[0], p[1], 9.6)], '#fffaf0'); b.quad([(p[0], p[1], 9.6), (q[0], q[1], 9.6), q, p], '#efe6d2')
    b.box((-48.4, 0, 9.8), (4.4, 82, .4), '#ffffff', a=.75, bottom=True)
    b.stand((41, -36), (41, 36), 4, col=st, seat='B', wall=w); b.stand((28, 60), (-28, 60), 4, col=st, seat='A', wall=w); b.stand((-24, -60), (24, -60), 6, col=st, seat='B', wall=w)
    for x, y in ((-54, 54), (47, 52), (-54, -54), (47, -52)): b.lamp(x, y, 22)
    # sea: from the right side round behind the far goal
    N = 26
    for i in range(N):
        a0, a1 = -1.15 + 3.05 * i / N, -1.15 + 3.05 * (i + 1) / N
        for q0, q1, c in ((78, 130, '#4fb3bf'), (130, 230, '#2f93b5'), (230, 430, '#2a7ba8')):
            P = lambda a, q: (math.cos(a) * q, math.sin(a) * q, .02 if q > 79 else -.02); b.quad([P(a0, q0), P(a0, q1), P(a1, q1), P(a1, q0)], c, 1, False)
    b.box((8, 86, .8), (120, 5, 1.7), '#cbbd9d', rot=.05); b.box((60, 40, .8), (5, 90, 1.7), '#cbbd9d')
    x, y = 24, 97; b.prism((x, y, -1), 9, 7, 3.4, 9, '#a39a86'); b.prism((x, y, 2), 3.2, 2.2, 21, 12, '#fdfaf2')
    for k in (0, 1, 2): b.prism((x, y, 5.5 + k * 6), 3.12 - k * .28, 2.98 - k * .28, 2.6, 12, '#ffffff', .75, cap=False)
    b.prism((x, y, 23), 3, 3, .5, 12, '#5a6670'); b.prism((x, y, 23.5), 1.7, 1.7, 2.6, 8, '#fff2b0', .25); b.prism((x, y, 26.1), 2.2, 0, 2.2, 10, '#c8523c')
    cols = ['#f4c9a2', '#f2a98a', '#fbe3b0', '#e88f78', '#f7f0dd', '#a9d0d6', '#f0b45e']
    for i in range(10): b.house(-24 - i * 7.4, 84 + i * 1.4 + (i % 2) * 2, 0, 7, 8, 7 + (i * 5) % 6, cols[i % 7], rot=.02 * i)
    for i in range(8): b.house(-34 - i * 8, 97 + i * 2, 4, 7.6, 8, 7 + (i * 3) % 5, cols[(i + 3) % 7], rot=.05)
    b.box((-62, 104, 2), (74, 16, 4), '#c5b48c'); b.tower(-31, 95, 2, 5, 23, '#f7ecd2', '#ffffff', '#3b7a9a', 5)
    for i in range(7): b.house(-76, -50 + i * 13, 0, 9, 8, 7 + i % 3 * 2, cols[i % 7], rot=pi / 2)
    for x, y, h in ((-58, 62, 11), (-64, 48, 13), (-60, -62, 12), (-34, -74, 13), (-8, -78, 11), (20, -75, 12), (-66, 30, 10)): b.pine(x, y, 0, h)
    for i in range(9): # boats
        a = -.7 + i * .27; q = 104 + (i * 37) % 40; x, y = math.cos(a) * q, math.sin(a) * q; t = i * 1.3; b.box((x, y, .5), (4.6, 1.7, .9), '#ffffff', t, a=.5 if i % 2 else 1); b.beam((x, y, .8), (x, y, 7), .12, '#7a5a42'); d = V((math.cos(t), math.sin(t), 0)); b.quad([V((x, y, 1.4)), V((x, y, 1.4)) + d * 2.4, V((x, y, 6.8))], '#fff7e6', 1, False); b.quad([V((x, y, 6.8)), V((x, y, 1.4)) + d * 2.4, V((x, y, 1.4))], '#fff7e6', 1, False)
    b.hills(200, 320, 70, '#7fa07a', seed=5, gap=(-1, 118), tint='#93ad9a'); b.hills(330, 420, 58, '#87a9bd', seed=12, gap=(-1, 60), tint='#9dbccb')
    b.mesh('porto', {'info': {'name': 'porto'}}); export('porto')
# ------------------------------------------------------------------ 3. Arena: the big brick bowl
def arena():
    fresh(); b = Build(); b.ground(300, '#a9a08d'); b.boards(); b.dugouts(); st = '#cfc8bb'; br = '#b9694a'; r = random.Random(2)
    def side(a, c, rows, seat):
        n, e, zt, L, u = b.stand(a, c, rows, col=st, seat=seat, wall=br); A, C = V((*a, 0)), V((*c, 0)); o = e + 1.5; p, q = A + n * o, C + n * o
        b.stand(p.xy, q.xy, 7, base=zt + 2.6, rise=.55, col=st, seat='B' if seat == 'A' else 'A', wall=br); H = zt + 2.6 + .55 * 6 + 1.3; k = round(L / 6.2); P, Q = p + n * 5.85, q + n * 5.85
        for i in range(k): # brick arcade outside
            s0, s1 = P + (Q - P) * i / k, P + (Q - P) * (i + 1) / k; m = (s0 + s1) / 2
            for lv in (0, 1):
                z0 = lv * H * .5; arch = [m + u * math.cos(t) * 1.7 + V((0, 0, z0 + H * .26 + math.sin(t) * 1.7)) for t in [pi * j / 6 for j in range(7)]]; b.quad(([m + u * 1.7 + V((0, 0, z0 + .2))] + arch + [m - u * 1.7 + V((0, 0, z0 + .2))])[::-1] if False else [x + n * .06 for x in ([m + u * 1.7 + V((0, 0, z0 + .2))] + arch + [m - u * 1.7 + V((0, 0, z0 + .2))])][::-1], '#5b3a30', .25 if (i + lv) % 3 == 0 else 1, False)
        b.roof(p.xy, q.xy, 6.2, -3.4, H + 5.2, H + 6.6, '#e6e0d3', '#8a4c36', .75, 12.4)
    side((-41, 50), (-41, -50), 9, 'A'); side((41, -50), (41, 50), 9, 'B'); side((34, 60), (-34, 60), 8, 'A'); side((-34, -60), (34, -60), 8, 'B')
    for sx in (-1, 1): # corner towers
        for sy in (-1, 1): b.prism((sx * 51, sy * 70, 0), 6.2, 6.2, 19, 10, br, capcol='#d8cdb8'); b.prism((sx * 51, sy * 70, 19), 6.6, 6.6, .9, 10, '#e6d9c0'); b.lamp(sx * 49, sy * 67, 33)
    b.tower(-30, 100, 0, 8, 38, '#c47a57', '#efe2c8', '#4f7a78', 12); b.prism((14, 104, 0), 12, 12, 15, 12, '#e3cfa8'); b.prism((14, 104, 15), 12.5, 12.5, 1, 12, '#f3e8d0'); 
    for i, (z, r0, r1) in enumerate(((16, 11.6, 10.4), (20, 10.4, 7.4), (23.6, 7.4, 2.2))): b.prism((14, 104, z), r0, r1, 4 if i < 2 else 2.6, 12, '#5f9490', capcol='#efe2c8')
    b.prism((14, 104, 26), 1.7, 1.5, 3, 8, '#f3e8d0'); b.prism((14, 104, 29), 2, 0, 3, 8, '#5f9490')
    walls = ['#e2b88b', '#d99a73', '#eed9b2', '#cf8d6d']
    for i in range(20): a = .35 + i * .31; q = 122 + (i * 29) % 26; b.house(math.cos(a) * q, math.sin(a) * q, 0, 13, 11, 10 + (i * 7) % 9, walls[i % 4], rot=a, win=i < 9)
    for i in range(14): a = .2 + i * .45; b.pine(math.cos(a) * 104, math.sin(a) * 106, 0, 10 + i % 4)
    b.hills(200, 340, 40, '#8aa583', seed=21, tint='#9fb6a4'); b.hills(330, 440, 74, '#93abb8', seed=6, tint='#aabfca')
    b.mesh('arena', {'info': {'name': 'arena'}}, rays=14); export('arena')
# ------------------------------------------------------------------ ball and goal
def kit():
    fresh(); sc = bpy.context.scene
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1); bmesh.ops.bevel(bm, geom=list(bm.verts), offset=.36, segments=1, affect='VERTICES')
    pent = {f.index for f in bm.faces}; bm.faces.ensure_lookup_table(); five = [len(f.verts) == 5 for f in bm.faces]
    lay = bm.loops.layers.float_color.new('Col'); w, k, g = lin('#fbfaf5'), lin('#e0552f'), lin('#c9c4b8')
    faces = list(bm.faces)
    for f, is5 in zip(faces, five):
        r = bmesh.ops.inset_individual(bm, faces=[f], thickness=.045, depth=0)
        for lp in f.loops: lp[lay] = k if is5 else w
        for q in r['faces']:
            for lp in q.loops: lp[lay] = g
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .25], cuts=1, use_grid_fill=True)
    for v in bm.verts: v.co = v.co.normalized() * .11
    me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); me.color_attributes.active_color = me.color_attributes['Col']
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new('ball', me); sc.collection.objects.link(o); me.materials.append(bpy.data.materials.new('ball'))
    b = Build(); W, H, R = 3.72, 2.5, .06; n = 8 # frame
    def rod(p, q, r, col='#ffffff'):
        p, q = V(p), V(q); d = (q - p).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); ring = lambda c: [c + u * math.cos(2 * pi * i / n) * r + v * math.sin(2 * pi * i / n) * r for i in range(n)]; a, z = ring(p), ring(q)
        for i in range(n): j = (i + 1) % n; b.quad([a[i], a[j], z[j], z[i]], col)
    for s in (-1, 1): rod((s * W, 0, 0), (s * W, 0, H + R), R); rod((s * W, 0, H), (s * W, .9, H), .03, '#cfd4d8'); rod((s * W, .9, H), (s * W, 2, .03), .03, '#cfd4d8'); rod((s * W, 0, .03), (s * W, 2, .03), .03, '#cfd4d8')
    rod((-W, 0, H), (W, 0, H), R); rod((-W, 2, .03), (W, 2, .03), .03, '#cfd4d8'); b.mesh('goal', {}, light=False)
    # net: a fine grid the shader can push; uv.x marks how free each point is
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UV'); nx, nz = 22, 12
    prof = [(0, H), (.9, H), (2, 0)]
    def at(t):
        L = [math.dist(prof[i], prof[i + 1]) for i in range(2)]; d = t * sum(L)
        for i in range(2):
            if d <= L[i] or i == 1: k = min(1, d / L[i]); return (prof[i][0] + (prof[i + 1][0] - prof[i][0]) * k, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * k)
            d -= L[i]
    def grid(fn, a, c, su, sv):
        g = [[bm.verts.new(fn(i / a, j / c)) for i in range(a + 1)] for j in range(c + 1)]
        for j in range(c):
            for i in range(a):
                f = bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
                for lp, (x, y) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[uv].uv = (x / a * su, y / c * sv)
    grid(lambda u, v: (-W + 2 * W * u, at(v)[0], at(v)[1]), nx, nz, 7.44, 3.6)
    for s in (-1, 1): grid(lambda u, v, s=s: (s * W, u * (.9 + 1.1 * (1 - v)) , H * v), 6, 8, 2, 2.5)
    me = bpy.data.meshes.new('net'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('net', me); sc.collection.objects.link(o); me.materials.append(bpy.data.materials.new('net'))
    f = os.path.join(OUT, 'kit.glb'); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_animations=False, export_normals=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True); print('GLB kit', os.path.getsize(f) // 1024, 'KB')
which = A[2].split(',') if len(A) > 2 else ['borgo', 'porto', 'arena', 'kit']
for w in which: globals()[w]()
