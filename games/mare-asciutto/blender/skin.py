"""The paint shop. Every model gets an unwrap and two baked pictures: colour (paint, chips, rust, grain, dirt in the corners) and
relief (R G tangent normal, B roughness). Edges are rounded by the bevel node, so a plain box looks machined; bodies, hands and rocks
are modelled a second time with far more detail (lib.DETAIL) and that detail is baked onto the light one."""
import lib, numpy as np
from lib import *

class Net:
    """a few words for writing node graphs"""
    def __init__(s, nt): s.nt = nt
    def n(s, t, ins=(), out=0, **kw):
        q = s.nt.nodes.new('ShaderNode' + t)
        for k, v in kw.items(): setattr(q, k, v)
        for i, v in (ins.items() if isinstance(ins, dict) else enumerate(ins)):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[out]
    def m(s, op, a, b=None, c=None): return s.n('Math', (a, b, c), operation=op)
    def add(s, a, b): return s.m('ADD', a, b)
    def mul(s, a, b): return s.m('MULTIPLY', a, b)
    def inv(s, a): return s.m('SUBTRACT', 1.0, a)
    def ss(s, lo, hi, v): return s.n('MapRange', {0: v, 1: lo, 2: hi, 3: 0.0, 4: 1.0}, interpolation_type='SMOOTHSTEP')
    def noise(s, P, k, d=4, r=.55): return s.n('TexNoise', {'Vector': P, 'Scale': k, 'Detail': d, 'Roughness': r}, out='Fac' if 'Fac' in _outs() else 0)
    def vm(s, op, a, b=None, out=0, scale=None):
        q = s.nt.nodes.new('ShaderNodeVectorMath'); q.operation = op
        for i, v in ((0, a), (1, b)):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        if scale is not None:
            if isinstance(scale, bpy.types.NodeSocket): s.nt.links.new(scale, q.inputs['Scale'])
            else: q.inputs['Scale'].default_value = scale
        return q.outputs['Value' if op == 'DOT_PRODUCT' else 'Vector']
    def mix(s, f, a, b, blend='MIX'):
        q = s.nt.nodes.new('ShaderNodeMixRGB'); q.blend_type = blend
        for i, v in ((0, f), (1, a), (2, b)):
            if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
        return q.outputs[0]
    def scale(s, c, k): return s.vm('SCALE', c, scale=k)
def _outs(): return ('Fac',) if bpy.app.version < (5, 0, 0) else ()

PLATES = [True]; WEAVE = [True]
def recipe(kind, U):
    """a material for one kind; U is the size of things in metres-of-a-vehicle"""
    m = bpy.data.materials.new(f'k{kind}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = Net(nt); A = lambda n, o: N.n('Attribute', out=o, attribute_name=n)
    C = A('Color', 'Color'); ax = A('ax', 'Vector'); bx = A('bx', 'Vector'); big = A('big', 'Fac'); geo = nt.nodes.new('ShaderNodeNewGeometry'); P = geo.outputs['Position']; Nn = geo.outputs['Normal']; sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(P, sep.inputs[0]); z = sep.outputs[2]; sn = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(Nn, sn.inputs[0]); nz = sn.outputs[2]
    ao = N.n('AmbientOcclusion', {'Distance': .55 * U}, out='AO', samples=10, only_local=True); cav = N.n('AmbientOcclusion', {'Distance': .11 * U}, out='AO', samples=8, only_local=True)
    bev = N.n('Bevel', {'Radius': .020 * U}, samples=8); wide = N.n('Bevel', {'Radius': .034 * U}, samples=8)
    edge = N.mul(N.ss(.004, .14, N.inv(N.vm('DOT_PRODUCT', wide, geo.outputs['True Normal']))), N.ss(.55, .9, cav))
    big_ = N.noise(P, 1.7 / U, 4); mid = N.noise(P, 8 / U, 5, .6); fine = N.noise(P, 42 / U, 4, .65); down = N.noise(N.vm('MULTIPLY', P, (1, 1, .10)), 11 / U, 4)
    along = N.vm('SUBTRACT', P, N.vm('SCALE', ax, scale=N.mul(N.vm('DOT_PRODUCT', P, ax), .95)))
    shut = N.add(.34, N.mul(.66, N.ss(.05, .85, ao))); col = N.scale(C, N.add(.80, N.mul(.40, big_))); rough = .6; h = N.mul(fine, .0014 * U)
    if kind == PAINT:
        # plates and rivets on anything large and upright
        s = N.vm('DOT_PRODUCT', P, ax); sc_ = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(C, sc_.inputs[0]); wall = N.mul(N.mul(big, N.ss(.75, .55, N.m('ABSOLUTE', nz))), N.mul(N.ss(.56, .48, sc_.outputs[2]), 1.0 if PLATES[0] else 0.0)); px, pz, r = 1.15 * U, .46 * U, .016 * U
        gz = N.m('PINGPONG', z, pz / 2); gx = N.m('PINGPONG', s, px / 2); seam = N.m('MAXIMUM', N.ss(.009 * U, .002 * U, gz), N.ss(.009 * U, .002 * U, gx))
        dot = lambda a, b: N.ss(r, r * .55, N.m('SQRT', N.add(N.m('POWER', N.m('SUBTRACT', a, .045 * U), 2.0), N.m('POWER', N.m('PINGPONG', b, .055 * U), 2.0)))); riv = N.m('MAXIMUM', dot(gz, s), dot(gx, z)); seam = N.mul(seam, wall); riv = N.mul(riv, wall)
        chip = N.ss(.60, .68, N.add(N.mul(edge, .42), N.add(N.mul(mid, .62), N.mul(seam, .16)))); low = N.inv(ao)
        rust = N.ss(.56, .74, N.add(N.mul(big_, .52), N.add(N.mul(mid, .34), N.add(N.mul(low, .42), N.mul(N.add(seam, riv), .10))))); run = N.mul(N.ss(.55, .75, down), N.mul(.55, N.ss(.4, .62, big_)))
        col = N.mix(N.mul(N.ss(.1, .9, nz), .16), col, N.mix(.5, col, (.62, .54, .42))); rc = N.mix(N.ss(.35, .65, fine), (.13, .042, .018), (.36, .135, .045)); col = N.mix(run, col, N.mix(.55, col, (.20, .075, .032))); col = N.mix(N.mul(rust, .82), col, rc); col = N.mix(chip, col, N.mix(N.ss(.4, .6, fine), (.10, .055, .035), (.26, .23, .21))); col = N.mix(N.mul(seam, .7), col, (.035, .024, .018))
        rough = N.add(.42, N.add(N.mul(rust, .42), N.mul(mid, .16))); h = N.add(h, N.add(N.mul(riv, .013 * U), N.add(N.mul(seam, -.009 * U), N.add(N.mul(chip, -.004 * U), N.mul(N.mul(rust, mid), .006 * U)))))
    elif kind in (BRASS, STEEL, COPPER):
        scr = N.ss(.60, .68, N.noise(N.vm('SUBTRACT', P, N.vm('SCALE', bx, scale=N.mul(N.vm('DOT_PRODUCT', P, bx), .97))), 60 / U, 2)); lath = N.noise(along if kind == STEEL else P, 70 / U, 3); tar = N.ss(.40, .78, N.add(N.mul(N.inv(ao), .75), N.mul(mid, .55)))
        pat = {BRASS: (.105, .085, .040), STEEL: (.10, .052, .030), COPPER: (.085, .13, .095)}[kind]; col = N.scale(col, N.add(.80, N.mul(lath, .36))); col = N.mix(N.mul(tar, .78), col, pat); col = N.mix(N.mul(edge, .55), col, N.scale(C, 1.9)); col = N.mix(N.mul(scr, .30), col, N.scale(C, 1.6))
        rough = N.add(.23, N.add(N.mul(tar, .42), N.add(N.mul(mid, .18), N.mul(scr, -.08)))); h = N.add(N.mul(lath, .0010 * U), N.add(N.mul(scr, -.0022 * U), N.mul(mid, .0026 * U)))
    elif kind == WOOD:
        warp = N.vm('ADD', along, N.vm('SCALE', N.n('TexNoise', {'Vector': P, 'Scale': 3.2 / U}, out='Color'), scale=.055 * U)); g = N.noise(warp, 26 / U, 6, .62); pore = N.ss(.57, .66, N.noise(along, 105 / U, 3)); ring = N.m('PINGPONG', N.add(N.mul(N.noise(warp, 7 / U, 2), 5.0), N.mul(big_, 1.4)), .5)
        t = N.add(N.vm('DOT_PRODUCT', P, bx), N.vm('DOT_PRODUCT', P, N.vm('CROSS_PRODUCT', ax, bx))); gap = N.mul(big, N.ss(.012 * U, .003 * U, N.m('PINGPONG', t, .115 * U))); tone = N.n('TexWhiteNoise', {'W': N.m('FLOOR', N.m('DIVIDE', t, .23 * U))}, noise_dimensions='1D')
        col = N.scale(col, N.add(.55, N.add(N.mul(g, .62), N.mul(ring, .34)))); col = N.scale(col, N.add(1.0, N.mul(big, N.mul(N.m('SUBTRACT', tone, .5), .42)))); col = N.mix(N.mul(pore, .6), col, N.scale(C, .22)); col = N.mix(N.mul(edge, .5), col, N.mix(.45, N.scale(C, 1.7), (.55, .46, .34))); col = N.mix(gap, col, (.018, .012, .008))
        rough = N.add(.50, N.add(N.mul(g, .26), N.mul(edge, .15))); h = N.add(N.mul(g, .006 * U), N.add(N.mul(pore, -.005 * U), N.mul(gap, -.014 * U)))
    elif kind in (CLOTH, VELVET):
        a, b = N.vm('DOT_PRODUCT', P, ax), N.vm('DOT_PRODUCT', P, bx); w = .022 * U; pan = N.mul(big, N.ss(.013 * U, .004 * U, N.m('PINGPONG', b, .31 * U))); weave = N.mul(N.m('PINGPONG', N.m('DIVIDE', a, w), .5), N.m('PINGPONG', N.add(N.m('DIVIDE', b, w), .5), .5)); fold = N.noise(along, 3.4 / U, 3, .5); weave = N.mul(weave, N.inv(big)) if WEAVE[0] else N.mul(fine, .25)
        stain = N.ss(.52, .72, N.add(N.mul(big_, .6), N.mul(mid, .35))); col = N.scale(col, N.add(.84, N.add(N.mul(fold, .22), N.mul(weave, .30)))); col = N.mix(N.mul(stain, .22), col, N.mix(.6, N.scale(C, .5), (.22, .15, .09))); col = N.mix(N.mul(edge, .30), col, N.scale(C, 1.35)); col = N.mix(N.mul(pan, .55), col, N.scale(C, .42)); rough = .88; h = N.add(N.mul(weave, .008 * U), N.add(N.mul(fold, .030 * U), N.mul(pan, .010 * U)))
    elif kind == LEATHER:
        cell = N.n('TexVoronoi', {'Vector': P, 'Scale': 46 / U}, out='Distance', feature='F1'); cr = N.ss(.62, .72, N.noise(P, 16 / U, 5, .7)); col = N.mix(N.mul(edge, .55), col, N.add(0, 0) if False else N.mix(.35, N.scale(C, 2.2), (.36, .24, .15))); col = N.mix(N.mul(cr, .45), col, N.scale(C, .45)); dust = N.ss(.45, .8, N.add(N.mul(big_, .6), N.mul(fine, .3))); col = N.mix(N.mul(dust, .20), col, (.40, .30, .20)); rough = N.add(.48, N.mul(mid, .30)); h = N.add(N.mul(cell, -.006 * U), N.mul(cr, -.007 * U))
    elif kind == SKIN:
        red = N.ss(.42, .68, mid); col = N.mix(N.mul(red, .22), C, N.vm('MULTIPLY', C, (1.12, .74, .70))); col = N.scale(col, N.add(.90, N.mul(fine, .2))); shut = N.add(.52, N.mul(.48, N.ss(.05, .85, ao))); rough = N.add(.46, N.mul(fine, .2)); h = N.add(N.mul(fine, .0022 * U), N.mul(N.noise(along, 34 / U, 3), .0040 * U))
    elif kind == HAIR:
        st = N.noise(along, 60 / U, 3, .7); col = N.scale(C, N.add(.40, N.mul(st, 1.25))); rough = .5; h = N.mul(st, .014 * U)
    elif kind == ROCK:
        bed = N.noise(N.vm('MULTIPLY', P, (.22, .22, 2.6)), 2.4 / U, 6, .65); ck = N.n('TexVoronoi', {'Vector': N.vm('ADD', P, N.vm('SCALE', N.n('TexNoise', {'Vector': P, 'Scale': 2 / U}, out='Color'), scale=.5 * U)), 'Scale': 1.5 / U}, out='Distance', feature='DISTANCE_TO_EDGE'); crack = N.mul(N.ss(.045, .0, ck), N.ss(.42, .6, big_))
        col = N.scale(C, N.add(.42, N.add(N.mul(bed, .72), N.mul(fine, .44)))); col = N.mix(N.mul(N.ss(.5, .7, bed), .35), col, N.vm('MULTIPLY', C, (1.45, 1.15, .82))); col = N.mix(N.mul(crack, .8), col, N.scale(C, .22)); col = N.mix(N.mul(N.ss(.5, .95, nz), .28), col, (.58, .43, .27)); rough = .9; h = N.add(N.mul(bed, .070 * U), N.add(N.mul(crack, -.045 * U), N.mul(mid, .030 * U)))
    elif kind == PORCELAIN: col = N.scale(C, N.add(.74, N.add(N.mul(big_, .3), N.mul(fine, .2)))); rough = N.add(.34, N.mul(mid, .25)); h = N.add(N.mul(fine, .003 * U), N.mul(mid, .010 * U))
    else: col = C; rough = {EYE: .08, GLASS: .1, GLOW: .5}.get(kind, .6); h = 0.0; shut = 1.0 if kind == GLOW else N.add(.6, N.mul(.4, ao))
    col = N.scale(col, shut); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(col, e.inputs[0]); e.name = 'col'; e2 = nt.nodes.new('ShaderNodeEmission'); e2.name = 'rou'
    rs = rough if isinstance(rough, bpy.types.NodeSocket) else N.add(rough, 0.0); nt.links.new(rs, e2.inputs[0]); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1
    if 'Distance' in bp.inputs: bp.inputs['Distance'].default_value = 1
    if isinstance(h, bpy.types.NodeSocket): nt.links.new(h, bp.inputs['Height'])
    nt.links.new(bev, bp.inputs['Normal']); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.name = 'nor'; nt.links.new(bp.outputs[0], d.inputs['Normal']); nt.nodes.new('ShaderNodeOutputMaterial').name = 'out'; t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'tex'; nt.nodes.active = t; return m

def comps(part):
    """grain of every loose piece: its long axis, its second axis, and whether it is large"""
    n = len(part.v); up = list(range(n))
    def f(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for q in part.f:
        a = f(q[0])
        for i in q[1:]: up[f(i)] = a
    G = {}
    for i in range(n): G.setdefault(f(i), []).append(i)
    ax = np.zeros((n, 3)); bx = np.zeros((n, 3)); ext = np.zeros(n); P = np.array([tuple(q) for q in part.v])
    for g in G.values():
        q = P[g]; c = q - q.mean(0); lo, hi = q.min(0), q.max(0); d = hi - lo
        if len(g) < 30 and True: w, E = np.linalg.eigh(c.T @ c + np.diag([1e-9, 2e-9, 3e-9])); a, b = E[:, 2], E[:, 1]
        else: w, E = np.linalg.eigh(c.T @ c + np.diag([1e-9, 2e-9, 3e-9])); a, b = E[:, 2], E[:, 1]
        for k in (a, b):   # straight things have straight grain
            j = np.abs(k).argmax()
            if abs(k[j]) > .97: k[:] = 0; k[j] = 1
        ax[g] = a; bx[g] = b; s = np.sort(np.array([np.ptp(q @ a), np.ptp(q @ b)])); ext[g] = s[0]
    return ax, bx, ext

def solidify(name, items, U):
    """items: (Part, offset). One mesh, with the attributes the recipes read"""
    V_, F_, C_, K_, AX, BX, BG = [], [], [], [], [], [], []
    for p, at in items:
        o = len(V_); a, b, e = comps(p); V_ += [q + at for q in p.v]; F_ += [tuple(i + o for i in q) for q in p.f]; C_ += p.c; K_ += p.k; AX.append(a); BX.append(b); BG.append(e > .62 * U)
    me = bpy.data.meshes.new(name); me.from_pydata(V_, [], F_); me.update(); ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.array([tuple(c[:3]) for c in C_]), np.ones(len(C_))].astype(np.float32).ravel())
    for n, a in (('ax', AX), ('bx', BX)): me.attributes.new(n, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.concatenate(a).astype(np.float32).ravel())
    me.attributes.new('big', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(BG).astype(np.float32)); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    kinds = sorted({K_[q[0]] for q in F_}); ix = {k: i for i, k in enumerate(kinds)}
    for k in kinds: me.materials.append(bpy.data.materials.get(f'k{k}') or recipe(k, U))
    me.polygons.foreach_set('material_index', [ix[K_[q[0]]] for q in F_]); me.polygons.foreach_set('use_smooth', [True] * len(F_)); me.set_sharp_from_angle(angle=math.radians(38)); sh = me.attributes.get('sharp_edge')
    if sh:
        for e in me.edges:
            if sh.data[e.index].value and all(K_[i] == HAIR for i in e.vertices): sh.data[e.index].value = False
    return ob

def bake(name, items, out, U=1.0, size=1024, size2=None, samples=8, weight=None, angle=66):
    """items: dicts {key, lo: Part, hi: Part or None, at: Vector}. Returns key -> uv per loop. Twins (the same wheel six times) share one island"""
    if os.environ.get('MARE_DRAFT'): size //= 2; size2 = (size2 or size * 2) // 2; samples = 3
    seen, uniq, twin = {}, [], {}
    for it in items:
        c = sum((Vector(q) for q in it['lo'].v), Vector()) / len(it['lo'].v); h = (len(it['lo'].v), len(it['lo'].f), tuple(round(x, 4) for q in it['lo'].v[::7] for x in q), tuple(round(x, 3) for x in it['lo'].c[0]))
        if h in seen: twin[it['key']] = seen[h]
        else: seen[h] = it['key']; uniq.append(it)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('MARE_SAMPLES', samples)); sc.cycles.use_denoising = False
    import time; t0 = time.time(); say = lambda *a: print('SKIN', name, *a, round(time.time() - t0, 1), flush=True)
    if os.environ.get('MARE_GPU') != '1': sc.cycles.device = 'CPU'
    else:
      try: pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pr.devices]; sc.cycles.device = 'GPU'
      except Exception as e: print('CPU', e)
    lo = solidify('lo', [(i['lo'], i['at']) for i in uniq], U); me = lo.data; me.uv_layers.new(name='UVMap'); bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=.3, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    # what the eye never gets close to is given less paper
    span, k = [], 0
    for i in uniq: n = sum(len(q) for q in i['lo'].f); span.append((i, k, n)); k += n
    if weight:
        a = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', a); a = a.reshape(-1, 2)
        for i, s, n in span: a[s:s + n] *= weight(i['key'])
        me.uv_layers['UVMap'].data.foreach_set('uv', a.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=2.2 / size, margin_method='FRACTION', shape_method='CONCAVE', rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    a = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', a); a = a.reshape(-1, 2); res = {i['key']: a[s:s + n].copy() for i, s, n in span}
    say('uv range', a.min(0), a.max(0), 'loops', len(a), 'jobs', [(i['key'], bool(i.get('hi'))) for i in uniq][:9])
    for k, v in twin.items(): res[k] = res[v]
    # two crews: those that keep their shape, and those with a detailed double
    A = [i for i in uniq if not i.get('hi')]; B = [i for i in uniq if i.get('hi')]; bpy.data.objects.remove(lo); jobs = []
    for tag, L in (('A', A), ('B', B)):
        if not L: continue
        o = solidify('lo' + tag, [(i['lo'], i['at']) for i in L], U); o.data.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate([res[i['key']] for i in L]).ravel()); jobs.append((o, solidify('hiB', [(i['hi'], i['at']) for i in L], U) if tag == 'B' else None))
    pics = {}; say('uv')
    for mode, S in (('col', size), ('rou', size2 or size), ('nor', size2 or size)):
        im = bpy.data.images.new(f'{name}_{mode}', S, S, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
        for m in bpy.data.materials:
            if m.name[0] == 'k' and m.use_nodes: nt = m.node_tree; nt.nodes['tex'].image = im; nt.nodes.active = nt.nodes['tex']; nt.links.new(nt.nodes[mode].outputs[0], nt.nodes['out'].inputs[0])
        for i, (o, hi) in enumerate(jobs):
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            if hi: hi.select_set(True)
            bpy.ops.object.bake(type='NORMAL' if mode == 'nor' else 'EMIT', margin=5, use_clear=i == 0, use_selected_to_active=bool(hi), cage_extrusion=.05 * U if hi else 0, max_ray_distance=.16 * U if hi else 0)
        q = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(q); pics[mode] = q.reshape(S, S, 4); say(mode)
    c = np.clip(pics['col'][..., :3], 0, 1); c = heal(c, c.sum(-1) <= 0); c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); n = pics['nor'][..., :3].copy(); n[..., 2] = np.clip(pics['rou'][..., 0], 0, 1); n = heal(n, np.abs(n[..., :2]).sum(-1) < .02); n[(np.abs(n[..., :2]).sum(-1) < .02)] = (.5, .5, .6)
    for tag, q, ql in (('c', c, 82), ('n', n, 88)):
        S = q.shape[0]; im = bpy.data.images.new(f'{name}_{tag}', S, S, alpha=False); im.colorspace_settings.name = 'Non-Color'; w = np.ones((S, S, 4), np.float32); w[..., :3] = q; im.pixels.foreach_set(w.ravel()); im.filepath_raw = f'{out}/{name}_{tag}.png'; im.file_format = 'PNG'; im.save()
    for o, hi in jobs:
        bpy.data.objects.remove(o)
        if hi: bpy.data.objects.remove(hi)
    print('SKIN', name, 'filled', round(float((np.abs(pics['col'][..., :3]).sum(-1) > 0).mean()), 2)); return res

def heal(a, hole, n=40):
    """texels whose ray found nothing borrow from their neighbours"""
    for _ in range(n):
        if not hole.any(): break
        ok = (~hole).astype(np.float32); t = np.zeros_like(a); w = np.zeros(hole.shape, np.float32)
        for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)): t += np.roll(a * ok[..., None], d, ax); w += np.roll(ok, d, ax)
        f = hole & (w > 0); a[f] = t[f] / w[f][:, None]; hole = hole & ~f
    return a
def dress(ob, uv):
    """the second UV set; round numbers and plain vertices pack into far fewer bytes"""
    me = ob.data; me.uv_layers.new(name='Atlas').data.foreach_set('uv', (np.round(uv * 4096) / 4096).astype(np.float32).ravel())
    if uv.min() >= 0: me.color_attributes['Color'].data.foreach_set('color', np.ones(len(me.vertices) * 4, np.float32))
