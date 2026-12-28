"""Mesh kit for the condominium. Everything is written in game space: metres, y up, -z is "ahead".
A Part collects faces with a colour and a pattern id (drawn by the shader, see js/view/shade.js)."""
import bpy, bmesh, math, json, struct, os, random
from mathutils import Vector, Matrix, Euler
import numpy as np
OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'assets'))
TMP = os.environ.get('BUILD_TMP', '/Volumes/PortableSSD/portfolio-wait-for-rider-tmp/build')
PAT = dict(plain=0, cement=1, planks=2, paper=3, terrazzo=4, tiles=5, stucco=6, cobble=7, wood=8, cloth=9, glass=10, metal=11)
rad = math.radians
def hexc(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]

class Part:
    def __init__(s, name, at=(0, 0, 0), parent=None, rot=(0, 0, 0), kind='dyn'):
        s.name, s.at, s.parent, s.rot, s.kind = name, Vector(at), parent, rot, kind; s.v, s.f, s.c, s.sm = [], [], [], []; s.M = Matrix()
    def put(s, vs, fs, col, pat='plain', smooth=False, emit=0):
        o = len(s.v); s.v += [s.M @ Vector(v) for v in vs]; flip = s.M.determinant() < 0
        c = (*hexc(col), PAT[pat], emit)
        for f in fs: s.f.append([o + i for i in (reversed(f) if flip else f)]); s.c.append(c); s.sm.append(smooth)
        return s
    def box(s, size, at=(0, 0, 0), col='#888888', pat='plain', bev=.012, rot=(0, 0, 0), base=False, emit=0, seg=1):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        b = min(bev, *(q * .45 for q in size))
        if b > .0005: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, affect='EDGES', profile=.6)
        T = Matrix.Translation(Vector(at) + Vector((0, size[1] / 2 if base else 0, 0))) @ Euler([rad(a) for a in rot]).to_matrix().to_4x4()
        bm.verts.index_update(); s.put([T @ v.co for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], col, pat, seg > 1, emit); bm.free(); return s
    def lathe(s, prof, at=(0, 0, 0), col='#888888', pat='plain', n=16, rot=(0, 0, 0), smooth=True, emit=0, cap=True, sx=1, sz=1):
        T = Matrix.Translation(at) @ Euler([rad(a) for a in rot]).to_matrix().to_4x4()
        vs = [T @ Vector((math.cos(2 * math.pi * i / n) * r * sx, y, math.sin(2 * math.pi * i / n) * r * sz)) for r, y in prof for i in range(n)]
        fs = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(len(prof) - 1) for i in range(n)]
        if cap: fs += [list(range(n)), [(len(prof) - 1) * n + i for i in range(n)][::-1]]
        return s.put(vs, fs, col, pat, smooth, emit)
    def cyl(s, r, h, at=(0, 0, 0), col='#888888', r1=None, **k): return s.lathe([(r, 0), (r if r1 is None else r1, h)], at, col, **k)
    def ball(s, r, at=(0, 0, 0), col='#888888', n=16, m=10, rot=(0, 0, 0), pat='plain', e=1.0, emit=0):
        """ellipsoid (r may be a triple); e < 1 squares it like a cushion"""
        rx, ry, rz = r if hasattr(r, '__len__') else (r, r, r); p = lambda c: math.copysign(abs(c) ** e, c)
        T = Matrix.Translation(at) @ Euler([rad(a) for a in rot]).to_matrix().to_4x4(); vs = []
        for j in range(m + 1):
            b = -math.pi / 2 + math.pi * j / m
            for i in range(n): a = 2 * math.pi * i / n; vs.append(T @ Vector((p(math.cos(b)) * p(math.cos(a)) * rx, p(math.sin(b)) * ry, p(math.cos(b)) * p(math.sin(a)) * rz)))
        return s.put(vs, [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m) for i in range(n)], col, pat, True, emit)
    def tube(s, pts, r, col='#888888', n=8, pat='plain', emit=0):
        pts = [Vector(p) for p in pts]; vs, fs = [], []; R = r if callable(r) else (lambda t: r)
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = t.cross(Vector((0, 1, 0)) if abs(t.y) < .95 else Vector((1, 0, 0))).normalized(); b = a.cross(t); q = R(i / (len(pts) - 1))
            vs += [p + (a * math.cos(2 * math.pi * j / n) + b * math.sin(2 * math.pi * j / n)) * q for j in range(n)]
        for i in range(len(pts) - 1): fs += [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for j in range(n)]
        return s.put(vs, fs + [list(range(n))[::-1], [(len(pts) - 1) * n + j for j in range(n)]], col, pat, True, emit)
    def quad(s, a, b, c, d, col, pat='plain', emit=0, div=1):
        """a b c d counter-clockwise seen from the front; div splits it so that baked light has room"""
        a, b, c, d = map(Vector, (a, b, c, d)); vs = [a.lerp(b, i / div).lerp(d.lerp(c, i / div), j / div) for j in range(div + 1) for i in range(div + 1)]; w = div + 1
        return s.put(vs, [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(div) for i in range(div)], col, pat, False, emit)
    def wall(s, a, b, h, col, pat='plain', holes=(), y0=0):
        """vertical wall from a to b (x, z), front on the left hand side when walking a -> b seen from above; holes = (t0, t1, y0, y1)"""
        a, b = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1])); L = (b - a).length; d = (b - a) / L
        xs = sorted({0, L, *[q for o in holes for q in o[:2]]}); ys = sorted({y0, h, *[q for o in holes for q in o[2:]]})
        for i in range(len(xs) - 1):
            for j in range(len(ys) - 1):
                mx, my = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
                if any(o[0] < mx < o[1] and o[2] < my < o[3] for o in holes): continue
                P = lambda t, y: a + d * t + Vector((0, y, 0)); s.quad(P(xs[i], ys[j]), P(xs[i + 1], ys[j]), P(xs[i + 1], ys[j + 1]), P(xs[i], ys[j + 1]), col, pat)
        return s
    def tris(s): return sum(len(f) - 2 for f in s.f)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes = True; sc.cycles.max_bounces = 4; sc.cycles.sample_clamp_indirect = 1.2
    if os.environ.get('GPU', '1') == '1':
        try:
            c = bpy.context.preferences.addons['cycles'].preferences; c.compute_device_type = 'METAL'; c.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in c.devices]; sc.cycles.device = 'GPU'
        except Exception as e: print('CPU only', e)
    return sc

def to_object(p):
    me = bpy.data.meshes.new(p.name); me.from_pydata([tuple(v) for v in p.v], [], p.f); me.update()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); A = np.empty((len(me.loops), 4), np.float32); X = np.zeros((len(me.loops), 3), np.float32)
    for f, c in zip(me.polygons, p.c):
        for l in f.loop_indices: A[l] = (*c[:3], 1); X[l] = (*c[3:], 0)
    ca.data.foreach_set('color', A.ravel()); me.polygons.foreach_set('use_smooth', p.sm)
    ex = me.attributes.new('Ex', 'FLOAT_VECTOR', 'CORNER'); ex.data.foreach_set('vector', X.ravel())
    o = bpy.data.objects.new(p.name, me); bpy.context.scene.collection.objects.link(o); p.obj = o; return o

def material():
    m = bpy.data.materials.new('bake'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; g = t.nodes.new('ShaderNodeGamma'); g.inputs[1].default_value = 2.2; t.links.new(a.outputs['Color'], g.inputs[0]); t.links.new(g.outputs[0], b.inputs['Base Color'])
    im = t.nodes.new('ShaderNodeTexImage'); im.name = 'target'; return m

def light(kind, at, power, size=.2, col=(1, 1, 1), look=None, spot=None):
    d = bpy.data.lights.new('l', kind); d.energy = power; d.color = col
    if kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    if spot: d.spot_size = rad(spot); d.spot_blend = .6
    o = bpy.data.objects.new('l', d); o.location = at; bpy.context.scene.collection.objects.link(o)
    if look: o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o

def smooth_map(a, k=1):
    for _ in range(k):
        p = np.pad(a, 1, mode='edge'); a = (p[1:-1, 1:-1] * 4 + (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) * 2 + p[:-2, :-2] + p[2:, 2:] + p[:-2, 2:] + p[2:, :-2]) / 16
    return a

def bake_place(name, static, blockers, groups, size=1024, samples=96, gain=(1, 1, 1), ao_dist=1.2):
    """Four grey pictures in one: three switchable lamp groups and the open sky."""
    sc = bpy.context.scene; m = material(); o = to_object(static); o.data.materials.append(m)
    for b in blockers:
        q = b.obj if hasattr(b, 'obj') else to_object(b); q.matrix_world = world(b); q.data.materials.append(m)
    uv = o.data.uv_layers.new(name='LM'); o.data.uv_layers.active = uv; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=rad(60), island_margin=.0025, area_weight=0); bpy.ops.object.mode_set(mode='OBJECT')
    im = bpy.data.images.new('bk', size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; n = m.node_tree.nodes['target']; n.image = im; m.node_tree.nodes.active = n
    sc.cycles.samples = samples; out = np.zeros((size * 2, size * 2), np.float32); bg = sc.world.node_tree.nodes['Background']
    for gi in range(4):
        ls = [light(**l) for l in groups[gi]] if gi < 3 else []; bg.inputs[1].default_value = 1 if gi == 3 else 0; bg.inputs[0].default_value = (1, 1, 1, 1)
        if gi == 3: sc.world.light_settings.distance = ao_dist; bpy.ops.object.bake(type='AO', margin=8)
        else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=8)
        for l in ls: bpy.data.objects.remove(l)
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[:, :, :3].mean(2)
        a = smooth_map(a, 1); a = np.sqrt(np.clip(a * (gain[gi] if gi < 3 else 1), 0, 1)); print('BAKE', name, gi, 'mean', round(float(a.mean()), 3), 'p99', round(float(np.quantile(a, .99)), 3))
        x, y = gi % 2, gi // 2; out[y * size:(y + 1) * size, x * size:(x + 1) * size] = a
    img = bpy.data.images.new('out', size * 2, size * 2); img.colorspace_settings.name = 'Non-Color'; px = np.ones((size * 2, size * 2, 4), np.float32); px[:, :, :3] = out[:, :, None]; img.pixels.foreach_set(px.ravel())
    s = sc.render.image_settings; s.file_format = 'WEBP'; s.color_mode = 'RGB'; s.quality = 84; sc.view_settings.view_transform = 'Raw'; img.save_render(os.path.join(OUT, name + '.webp'), scene=sc)
    print('LM', name, os.path.getsize(os.path.join(OUT, name + '.webp')))

def world(p):
    M = Matrix.Translation(p.at) @ Euler([rad(a) for a in p.rot]).to_matrix().to_4x4()
    return world(p.parent) @ M if p.parent else M

def vertex_ao(parts, samples=20):
    """Occlusion painted into the colours of things that move."""
    sc = bpy.context.scene; m = material(); sc.cycles.samples = samples; sc.world.light_settings.distance = .5
    for p in parts:
        if not p.f: continue
        o = p.obj if hasattr(p, 'obj') else to_object(p); o.matrix_world = world(p); o.data.materials.clear(); o.data.materials.append(m)
    bpy.context.view_layer.update()
    for p in parts:
        if not p.f: continue
        o = p.obj; ca = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = ca
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        A = np.empty(len(o.data.loops) * 4, np.float32); o.data.color_attributes['AO'].data.foreach_get('color', A); a = np.clip(A.reshape(-1, 4)[:, 0] * 1.1, 0, 1)
        V = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', V); s = np.bincount(V, a, len(o.data.vertices)) / np.maximum(1, np.bincount(V, minlength=len(o.data.vertices)))
        p.ao = s[V]

def write(file, parts, spots=(), extra=None):
    """header length · JSON header · blobs. 20 bytes a vertex: position u16x4 (w = pattern), normal i8x4 (w = glow), colour u8x4 (w = occlusion), light uv u16x2"""
    head = dict(nodes=[], spots=[dict(s) for s in spots], **(extra or {})); blobs = []; off = 0; total = 0
    for p in parts:
        node = dict(n=p.name, t=[round(x, 4) for x in p.at], p=parts.index(p.parent) if p.parent else -1, k=p.kind); q = Euler([rad(a) for a in p.rot]).to_quaternion(); node['q'] = [round(x, 5) for x in (q.x, q.y, q.z, q.w)]
        if p.f:
            o = p.obj if hasattr(p, 'obj') else to_object(p); me = o.data; me.calc_loop_triangles(); L = len(me.loops); P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); V = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', V)
            N = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); C = np.empty(L * 4, np.float32); me.color_attributes['Col'].data.foreach_get('color', C); C = C.reshape(-1, 4); X = np.empty(L * 3, np.float32); me.attributes['Ex'].data.foreach_get('vector', X); X = X.reshape(-1, 3)
            U = np.zeros(L * 2, np.float32)
            if 'LM' in me.uv_layers: me.uv_layers['LM'].data.foreach_get('uv', U)
            U = U.reshape(-1, 2); lo = P.min(0); ex = np.maximum(P.max(0) - lo, 1e-4); ao = getattr(p, 'ao', np.ones(L))
            rec = np.zeros(L, np.dtype([('p', '<u2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('u', '<u2', 2)])); rec['p'][:, :3] = np.round((P[V] - lo) / ex * 65535); rec['p'][:, 3] = X[:, 0]
            rec['n'][:, :3] = np.round(N * 127); rec['n'][:, 3] = np.clip(np.round(X[:, 1] * 127), 0, 127); rec['c'][:, :3] = np.round(C[:, :3] * 255); rec['c'][:, 3] = np.round(ao * 255); rec['u'] = np.round(np.clip(U, 0, 1) * 65535)
            uq, inv = np.unique(rec, return_inverse=True); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T); I = inv.reshape(-1)[T]; it = '<u2' if len(uq) < 65536 else '<u4'
            vb, ib = uq.tobytes(), I.astype(it).tobytes(); ib += b'\0' * (-len(ib) % 4); node['m'] = dict(v=[off, len(uq)], i=[off + len(vb), len(I), 2 if it == '<u2' else 4], lo=[round(float(x), 5) for x in lo], ex=[round(float(x), 5) for x in ex]); blobs += [vb, ib]; off += len(vb) + len(ib); total += len(I) // 3
        head['nodes'].append(node)
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); path = os.path.join(OUT, file)
    with open(path, 'wb') as f: f.write(struct.pack('<I', len(j))); f.write(j); [f.write(b) for b in blobs]
    print('WROTE', file, os.path.getsize(path), 'bytes', total, 'tris', len(parts), 'nodes')
