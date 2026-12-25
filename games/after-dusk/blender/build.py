"""blender -b --factory-startup --python blender/build.py -- <outdir> [zone[:chunk,chunk]] ... [--draft]
Models every zone from layout.py, bakes each chunk's light into four channels (three lamp groups + sky) and writes
<zone>.adk (geometry) and <zone>-<chunk>.lm (raw grey, 2x2 panels). scripts/pack.mjs compresses the maps."""
import sys, os, math, json, gzip, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Matrix, Vector, noise as mn
import layout, props
from kit import Kit, AVG
from textures import LAYERS

args = sys.argv[sys.argv.index('--') + 1:]; DRAFT = '--draft' in args; args = [a for a in args if a != '--draft']
OUT = args[0]; WANT = {a.split(':')[0]: (a.split(':')[1].split(',') if ':' in a else None) for a in args[1:]} or {z: None for z in layout.ZONES}
os.makedirs(OUT, exist_ok=True)
RES = {'house': 512, 'street': 640, 'orsi': 512, 'woods': 256, 'exchange': 640}
SPP = 48 if DRAFT else 224
C = bpy.context


def structure(k, op, a):
    T = .15
    if op == 'floor': k.put([(a['x0'], a['y'], a['z0']), (a['x0'], a['y'], a['z1']), (a['x1'], a['y'], a['z1']), (a['x1'], a['y'], a['z0'])], [[0, 1, 2, 3]], a['mat'], a['tint'], smooth=False)
    if op == 'ceil': k.put([(a['x0'], a['y'], a['z0']), (a['x1'], a['y'], a['z0']), (a['x1'], a['y'], a['z1']), (a['x0'], a['y'], a['z1'])], [[0, 1, 2, 3]], a['mat'], a['tint'], smooth=False)
    if op == 'kerb': k.box(a['x1'] - a['x0'], .09, .14, ((a['x0'] + a['x1']) / 2, .02, a['z']), 'paving', (.9, .9, .9), bev=.015)
    if op == 'terrain':
        s = .5; nx, nz = int((a['x1'] - a['x0']) / s), int((a['z1'] - a['z0']) / s); P = a['path']; vs, vt, fs = [], [], []
        for j in range(nz + 1):
            for i in range(nx + 1):
                x, z = a['x0'] + i * s, a['z0'] + j * s; d = min(math.hypot(x - p, z - q) for p, q in P); yard = 20.2 < x < 31.8 and 2.6 < z < 14.4; n = mn.noise(Vector((x * .35, z * .35, 0))); w = 0 if yard else min(1, max(0, (d - .5) / 1.6)); w = w * w * (3 - 2 * w)
                vs.append((x, w * (.10 + .22 * n + .06 * mn.noise(Vector((x * 1.3, z * 1.3, 4)))) - .02, z)); m = min(1, max(0, (d - .55 + n * .4) / .7)); vt.append(tuple(np.array((1.15, .9, .75)) * (1 - m) + np.array((.8, .9, .8)) * m) if not yard else (1.2, 1.15, 1.1))
        for j in range(nz):
            for i in range(nx): q = j * (nx + 1) + i; fs.append([q, q + nx + 1, q + nx + 2, q + 1])
        gr = [f for f in fs if not (20.2 < vs[f[0]][0] < 31.8 and 2.6 <= vs[f[0]][2] < 14.4)]; ya = [f for f in fs if f not in gr] if a['x1'] > 20 and a['z0'] < 15 else []
        k.put(vs, gr, 'grass', vt=vt); ya and k.put(vs, ya, 'paving', vt=vt)
    if op == 'wall':
        sd, at, h, mat, tint, dado = a['side'], a['at'], a['h'], a['mat'], a['tint'], a['dado']; sg = {'n': 1, 's': -1, 'w': 1, 'e': -1}[sd]; ns = sd in 'ns'
        P = lambda t, y, off=0: (t, y, at + sg * off) if ns else (at + sg * off, y, t)
        def rect(t0, t1, y0, y1, mat, tint, off=0):
            if t1 - t0 < .004 or y1 - y0 < .004: return
            q = [P(t0, y0, off), P(t1, y0, off), P(t1, y1, off), P(t0, y1, off)]; k.put(q, [[0, 1, 2, 3] if sd in 'ne' else [3, 2, 1, 0]], mat, tint, smooth=False)
        ts = sorted({a['a0'], a['a1'], *[v for o in a['ops'] for v in o[:2]]}); D = .95
        for t0, t1 in zip(ts, ts[1:]):
            o = next((o for o in a['ops'] if o[0] <= t0 + 1e-6 and o[1] >= t1 - 1e-6), None); spans = [(0, h)] if not o else [(0, o[2]), (o[3], h)]
            for y0, y1 in spans:
                if dado and y0 < D: rect(t0, t1, y0, min(y1, D), dado, (.75, .62, .5) if dado == 'wood' else (.8, .95, .88), .004); y0 = D if y1 > D else y1
                rect(t0, t1, y0, y1, mat, tint)
            if not o or o[2] > .05:   # skirting, dado rail, cornice
                L, m = t1 - t0, (t0 + t1) / 2; bar = lambda hh, d, y, tn: k.box(*((L, hh, d) if ns else (d, hh, L)), P(m, y, d / 2), 'wood', tn, bev=.004)
                bar(.1, .018, .05, (.8, .72, .62)); (dado and not o) and bar(.045, .026, D, (.6, .5, .42))
        L, m = a['a1'] - a['a0'], (a['a0'] + a['a1']) / 2; k.box(*((L, .06, .05) if ns else (.05, .06, L)), P(m, h - .03, .025), 'plaster', (.95, .93, .88), bev=.02)
        for o in a['ops']:   # reveals, half the wall each side
            y0, y1 = max(o[2], 0), o[3]
            for t, s in ((o[0], 1), (o[1], -1)): q = [P(t, y0), P(t, y0, -T / 2), P(t, y1, -T / 2), P(t, y1)]; k.put(q, [[0, 1, 2, 3], [3, 2, 1, 0]], 'plaster', tint, smooth=False)
            q = [P(o[0], y1), P(o[1], y1), P(o[1], y1, -T / 2), P(o[0], y1, -T / 2)]; k.put(q, [[0, 1, 2, 3], [3, 2, 1, 0]], 'plaster', tint, smooth=False)
            q = [P(o[0], y0), P(o[1], y0), P(o[1], y0, -T / 2), P(o[0], y0, -T / 2)]; k.put(q, [[0, 1, 2, 3], [3, 2, 1, 0]], 'wood', (.6, .5, .4), smooth=False)


def mesh_of(name, b):
    me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in b.v], [], b.f)
    uv = me.uv_layers.new(name='uv0'); uv.data.foreach_set('uv', np.array([c for f in b.uv for p in f for c in p], 'f'))
    col = me.color_attributes.new('bk', 'FLOAT_COLOR', 'CORNER'); buf = []
    for (L, e, t), f in zip(b.at, b.f):
        for i in range(len(f)): c = t[i] if isinstance(t, list) else t; q = AVG[LAYERS[L]]; buf += [min(.9, c[0] * q), min(.9, c[1] * q), min(.9, c[2] * q), 1]
    col.data.foreach_set('color', np.array(buf, 'f')); me.polygons.foreach_set('use_smooth', b.sm); me.set_sharp_from_angle(angle=math.radians(38)); me.update()
    ob = bpy.data.objects.new(name, me); C.scene.collection.objects.link(ob); return ob


def material(img=None):
    m = bpy.data.materials.new('bake'); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); o = n.new('ShaderNodeOutputMaterial'); d = n.new('ShaderNodeBsdfDiffuse'); a = n.new('ShaderNodeVertexColor'); a.layer_name = 'bk'; m.node_tree.links.new(a.outputs[0], d.inputs[0]); m.node_tree.links.new(d.outputs[0], o.inputs[0])
    if img: t = n.new('ShaderNodeTexImage'); t.image = img; n.active = t
    return m


def lamp(L):
    x, y, z = L['p']; kind = L['kind']
    if kind == 'street': d = bpy.data.lights.new(L['id'], 'SPOT'); d.spot_size = 2.5; d.spot_blend = .75; d.shadow_soft_size = .16; y -= .02
    elif kind == 'tube': d = bpy.data.lights.new(L['id'], 'AREA'); d.shape = 'RECTANGLE'; d.size = 1.2; d.size_y = .2
    else: d = bpy.data.lights.new(L['id'], 'POINT'); d.shadow_soft_size = {'tv': .22, 'neon': .4, 'candle': .03}.get(kind, .07)
    d.energy = L['power']; o = bpy.data.objects.new(L['id'], d); o.location = (x, -z, y); C.scene.collection.objects.link(o); o.hide_render = True; return o


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.engine = 'CYCLES'; p = C.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'; s.cycles.samples = SPP; s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 4; s.cycles.sample_clamp_indirect = 1.2; s.render.bake.margin = 6; s.render.bake.use_pass_direct = True; s.render.bake.use_pass_indirect = True; s.render.bake.use_pass_color = False
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0; s.view_settings.view_transform = 'Raw'
    return w.node_tree.nodes['Background'].inputs[1]


def select(o): [x.select_set(False) for x in C.view_layer.objects]; o.select_set(True); C.view_layer.objects.active = o


def blur(a, cov):   # one gentle pass, inside the islands only
    k = np.array([1, 2, 1]) / 4.; w = cov.astype('f'); num = a * w[..., None]
    for ax in (0, 1): num = k[0] * np.roll(num, 1, ax) + k[1] * num + k[2] * np.roll(num, -1, ax); w = k[0] * np.roll(w, 1, ax) + k[1] * w + k[2] * np.roll(w, -1, ax)
    return np.where(cov[..., None], num / np.maximum(w, 1e-4)[..., None], a)


def enc(v, s): return (np.sqrt(np.clip(v / s, 0, 1)) * 255 + .5).astype('uint8')


def zone(name, only):
    sky = setup(); z = layout.ZONES[name](); t0 = time.time(); kits = {}; groups = {c['name']: c['groups'] for c in z.chunks}; lights = {l['id']: l for l in z.lights}
    for ch, op, a in z.geo:
        k = kits.setdefault(ch, Kit()); k.b = k.lit; k.M = Matrix()
        if op == 'prop':
            o = dict(a['o']); kind = a['kind']; k.M = Matrix.Translation((a['x'], a['y'], a['z'])) @ Matrix.Rotation(math.radians(a['rot']), 4, 'Y')
            if kind in ('streetlamp', 'flood'):
                near = min(z.lights, key=lambda l: math.hypot(l['p'][0] - a['x'], l['p'][2] - a['z']) if l['kind'] == 'street' else 1e9); o['e'] = groups[ch].index(near['id']) + 1 if near['id'] in groups[ch] else 0
            if kind in props.VLIT or name == 'woods': k.b = k.vlit
            props.build(k, kind, o)
        else:
            if op == 'terrain': k.b = k.vlit
            structure(k, op, a)
    obs = {}
    for ch, k in kits.items():
        for tag, b in (('L', k.lit), ('V', k.vlit)):
            if b.f: obs[ch, tag] = mesh_of(f'{ch}{tag}', b); obs[ch, tag].data.materials.append(material())
    lamps = {i: lamp(l) for i, l in lights.items()}; print(f'{name}: {sum(len(o.data.polygons) for o in obs.values())} faces modelled in {time.time() - t0:.0f} s', flush=True)
    outdoor = z.env['outdoor']; sun = bpy.data.lights.new('moon', 'SUN'); sun.angle = .02; so = bpy.data.objects.new('moon', sun); so.rotation_euler = (math.radians(52), 0, math.radians(-38 if name != 'orsi' else 40)); C.scene.collection.objects.link(so)
    R = RES[name]; head = {'zone': name, 'chunks': []}; blob = bytearray()

    def bake_all(ob, grab, G):
        out = []
        for g in (list(G) + [None] * 3)[:3] + ['sky']:
            for l in lamps.values(): l.hide_render = True
            so.hide_render = g != 'sky'; sky.default_value = 0; sun.energy = 0
            if g is None: out.append(None); continue
            if g == 'sky': sky.default_value = 1 if outdoor else 1.6; sun.energy = .9 if outdoor else 3.2
            else: lamps[g].hide_render = False
            select(ob); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = grab()
            if g == 'sky' and not outdoor: sky.default_value = 0; bpy.ops.object.bake(type='AO'); a = a + .16 * grab()
            out.append(a)
        return out

    for c in z.chunks:
        ch = c['name']; t1 = time.time()
        if only and ch not in only: continue
        entry = {'name': ch, 'groups': c['groups'], 'parts': []}
        for tag in ('L', 'V'):
            ob = obs.get((ch, tag))
            if not ob: continue
            me = ob.data; b = kits[ch].lit if tag == 'L' else kits[ch].vlit; nl = len(me.loops); vc = None; uv1 = None
            if tag == 'L':
                me.uv_layers.new(name='uv1'); me.uv_layers.active = me.uv_layers['uv1']; me.uv_layers['uv1'].active_render = True; select(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
                bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=1.6 / R, shape_method='AABB', scale=True); bpy.ops.object.mode_set(mode='OBJECT')
                uv1 = np.empty(nl * 2, 'f'); me.uv_layers['uv1'].data.foreach_get('uv', uv1); uv1 = uv1.reshape(-1, 2)
                img = bpy.data.images.new('lm', R, R, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'; me.materials[0] = material(img); C.scene.render.bake.target = 'IMAGE_TEXTURES'
                def grab():
                    q = np.empty(R * R * 4, 'f'); img.pixels.foreach_get(q); q = q.reshape(R, R, 4); return q[..., :3] @ np.array([.3, .59, .11], 'f')
                raw = bake_all(ob, grab, c['groups']); st = np.stack([r if r is not None else np.zeros((R, R), 'f') for r in raw], -1); st = blur(st, st.sum(-1) > 1e-7)
                sc = [max(1e-3, float(np.percentile(st[..., i][st[..., i] > 1e-5], 99.7)) * 1.15) if (st[..., i] > 1e-5).any() else 1e-3 for i in range(4)]; e = np.stack([enc(st[..., i], sc[i]) for i in range(4)], -1)
                np.concatenate([np.concatenate([e[..., 0], e[..., 1]], 1), np.concatenate([e[..., 2], e[..., 3]], 1)], 0).tofile(f'{OUT}/{name}-{ch}.lm'); bpy.data.images.remove(img); me.uv_layers.active = me.uv_layers['uv0']
            else:
                C.scene.render.bake.target = 'VERTEX_COLORS'; me.color_attributes.new('vl', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = me.color_attributes['vl']
                vi = np.empty(nl, 'i'); me.loops.foreach_get('vertex_index', vi); nv = len(me.vertices)
                def grab():
                    q = np.empty(nl * 4, 'f'); me.color_attributes['vl'].data.foreach_get('color', q); q = q.reshape(-1, 4)[:, :3] @ np.array([.3, .59, .11], 'f'); return (np.bincount(vi, q, nv) / np.maximum(1, np.bincount(vi, minlength=nv)))[vi]
                raw = bake_all(ob, grab, c['groups']); st = np.stack([r if r is not None else np.zeros(nl, 'f') for r in raw], -1); sc = [max(1e-3, float(np.percentile(st[:, i], 99.7)) * 1.15) for i in range(4)]; vc = np.stack([enc(st[:, i], sc[i]) for i in range(4)], -1)
            # corners -> vertices
            tri = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('loops', tri); cn = np.empty(nl * 3, 'f'); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]
            vi = np.empty(nl, 'i'); me.loops.foreach_get('vertex_index', vi); P = np.array(b.v, 'f')[vi]; uv0 = np.empty(nl * 2, 'f'); me.uv_layers['uv0'].data.foreach_get('uv', uv0); uv0 = uv0.reshape(-1, 2)
            at = np.empty((nl, 4), 'uint8'); o = 0
            for (L, em, t), f in zip(b.at, b.f):
                for i in range(len(f)): cc = t[i] if isinstance(t, list) else t; at[o] = [min(255, int(max(0, x) * 160)) for x in cc] + [L + 32 * em]; o += 1
            lo, hi = P.min(0), P.max(0); ext = np.maximum(hi - lo, 1e-3); q = np.zeros((nl, 4), 'uint16'); q[:, :3] = np.round((P - lo) / ext * 65535); n8 = np.zeros((nl, 4), 'int8'); n8[:, :3] = np.round(cn * 127); u16 = np.clip(np.round(uv0 * 512), -32767, 32767).astype('int16')
            x2 = (np.clip(uv1, 0, 1) * 65535).round().astype('uint16').view('uint8').reshape(-1, 4) if tag == 'L' else vc
            rec = np.concatenate([q.view('uint8').reshape(nl, 8), n8.view('uint8').reshape(nl, 4), u16.view('uint8').reshape(nl, 4), at, x2], 1); un, inv = np.unique(rec.view([('', 'V24')]).ravel(), return_inverse=True); idx = inv.ravel()[tri].astype('uint32')
            # vertices in order of first use: better compression and cache use
            _, first = np.unique(idx, return_index=True); order = idx[np.sort(first)]; rm = np.empty(len(un), 'uint32'); rm[order] = np.arange(len(order)); idx = rm[idx]; vb = un[order].tobytes(); small = len(order) < 65536; ib = idx.astype('uint16' if small else 'uint32').tobytes(); ib += b'\0' * (-len(ib) % 4)
            part = {'tag': tag, 'nv': len(order), 'ni': len(idx), 'i32': not small, 'lo': [round(float(x), 4) for x in lo], 'ext': [round(float(x), 4) for x in ext], 'ls': [round(x, 5) for x in sc], 'off': len(blob)}; blob.extend(vb); part['ioff'] = len(blob); blob.extend(ib); entry['parts'].append(part)
        head['chunks'].append(entry); print(f'  {ch}: {sum(p["ni"] // 3 for p in entry["parts"])} tris, {time.time() - t1:.0f} s', flush=True)
    if only: return
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{OUT}/{name}.adk', 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + j + bytes(blob), 9, mtime=0)); print(f'{name}.adk {os.path.getsize(f"{OUT}/{name}.adk") // 1024} kB', flush=True)


for n, only in WANT.items(): zone(n, only)
