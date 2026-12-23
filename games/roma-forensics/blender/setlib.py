"""Sets: procedural materials, primitives, two lightings, and the bake to one atlas per lighting."""
from lib import *
import time

QUICK = bool(os.environ.get('QUICK'))
_M = {}
def begin():
    sc = reset(); _M.clear(); sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'   # Metal would first compile and cache its kernels on the internal disk
    c.samples = 12 if QUICK else 96; c.use_denoising = True; c.max_bounces = 5; c.diffuse_bounces = 4; c.glossy_bounces = 1; c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    return sc

def mat(name, color, color2=None, scale=6, detail=4, kind='noise', emit=0, contrast=(.35, .65), bump=0, **k):
    """kind: flat | noise | planks | pave | brick | stripes | marble | dirt. color2 is the second tone."""
    if name in _M: return _M[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = 0
    c1 = rgb(color) + (1,); c2 = (rgb(color2) if color2 else mix(color, '#000000', .35)) + (1,)
    tc = N.new('ShaderNodeTexCoord'); vec = tc.outputs['Object']; mp = N.new('ShaderNodeMapping'); L.new(vec, mp.inputs[0]); mp.inputs['Scale'].default_value = k.get('stretch', (1, 1, 1)); vec = mp.outputs[0]
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(vec, n.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = contrast; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = c2, c1; L.new(n.outputs[0], r.inputs[0]); out = r.outputs[0]
    if kind == 'flat':
        b.inputs['Base Color'].default_value = c1; out = None
    if kind in ('brick', 'pave', 'planks'):
        t = N.new('ShaderNodeTexBrick'); L.new(vec, t.inputs['Vector']); sz = k.get('size', (.5, .25)); t.inputs['Scale'].default_value = 1; t.inputs['Brick Width'].default_value = sz[0]; t.inputs['Row Height'].default_value = sz[1]
        t.inputs['Mortar Size'].default_value = k.get('mortar', .012); t.inputs['Mortar Smooth'].default_value = .3; t.offset = k.get('offset', .5)
        t.inputs['Color1'].default_value = (1, 1, 1, 1); t.inputs['Color2'].default_value = (.62, .62, .62, 1); t.inputs['Mortar'].default_value = tuple(k.get('mortarc', (.18, .16, .14))) + (1,)
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(out, x.inputs[6]); L.new(t.outputs['Color'], x.inputs[7]); out = x.outputs[2]
    if kind == 'stripes':
        w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = k.get('freq', 4); w.bands_direction = k.get('axis', 'X'); L.new(vec, w.inputs['Vector']); r2 = N.new('ShaderNodeValToRGB'); r2.color_ramp.interpolation = 'CONSTANT'; r2.color_ramp.elements[1].position = .5
        r2.color_ramp.elements[0].color, r2.color_ramp.elements[1].color = c1, c2; L.new(w.outputs[0], r2.inputs[0]); out = r2.outputs[0]
    if out: L.new(out, b.inputs['Base Color'])
    if emit:
        b.inputs['Emission Color'].default_value = c1; b.inputs['Emission Strength'].default_value = emit
    if bump:
        bm = N.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; L.new(n.outputs[0], bm.inputs['Height']); L.new(bm.outputs[0], b.inputs['Normal'])
    _M[name] = m; return m

DENS = [1.0]
def dens(v): DENS[0] = v
def _obj(name, bm, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False, d=None):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o.location = loc; o.rotation_euler = tuple(math.radians(a) for a in rot); o['dens'] = d or DENS[0]; o['static'] = 1; return o
def box(m, size, loc, rot=(0, 0, 0), bevel=0, d=None, bottom=False):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    if not bottom and loc[2] - size[2] / 2 < .02 and not any(rot[:2]):
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < -size[2] / 2 + 1e-4 and f.normal.z < -.9], context='FACES')
    return _obj('box', bm, m, loc, rot, d=d)
def cyl(m, r, h, loc, rot=(0, 0, 0), r2=None, seg=14, d=None, caps=True, smooth=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h); o = _obj('cyl', bm, m, loc, rot, d=d)
    for p in o.data.polygons: p.use_smooth = smooth and len(p.vertices) == 4
    return o
def lathe(m, prof, loc, seg=18, rot=(0, 0, 0), d=None, a0=0, a1=360):
    """prof: [(r, z)...] turned round Z."""
    bm = bmesh.new(); rows = []; full = a1 - a0 >= 360; n = seg if full else seg + 1
    for r, z in prof: rows.append([bm.verts.new((r * math.cos(math.radians(a0 + (a1 - a0) * i / seg)), r * math.sin(math.radians(a0 + (a1 - a0) * i / seg)), z)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(seg): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); o = _obj('lathe', bm, m, loc, rot, True, d); return o
def prism(m, pts, depth, loc, rot=(0, 0, 0), d=None):
    """Outline in XZ extruded along Y."""
    bm = bmesh.new(); a = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]; b = [bm.verts.new((x, depth / 2, z)) for x, z in pts]; bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((a[i], b[i], b[j], a[j]))
    return _obj('prism', bm, m, loc, rot, d=d)
def sheet(m, rows, d=None, smooth=True, thick=0):
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(V, V[1:]):
        for i in range(len(a) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    return _obj('sheet', bm, m, smooth=smooth, d=d)
def beam(m, a, b, w, h=None, d=None):
    a, b = Vector(a), Vector(b); v = b - a; o = box(m, (w, h or w, v.length), (0, 0, 9)); o.location = (a + b) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = v.to_track_quat('Z', 'Y'); 
    if d: o['dens'] = d
    return o
def rod(m, a, b, r, seg=7, d=None):
    a, b = Vector(a), Vector(b); v = b - a; o = cyl(m, r, v.length, (0, 0, 0), seg=seg, d=d); o.location = (a + b) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = v.to_track_quat('Z', 'Y'); return o
def cable(m, pts, r=.012, d=.4):
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(4): t = k / 4; out.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(P[-1])
    g = Geo(); g.tube(out, [r] * len(out), '#111', seg=5, cap=(False, False)); me = bpy.data.meshes.new('cable'); me.from_pydata(g.v, [], g.f); o = bpy.data.objects.new('cable', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o['dens'] = d; o['static'] = 1
    for p in me.polygons: p.use_smooth = True
    return o
def group_from(n0, loc, rz=0, s=1):
    """Move everything created since index n0 as one piece."""
    M_ = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Scale(s, 4); bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects)[n0:]: o.matrix_world = M_ @ o.matrix_world
def count(): return len(bpy.context.scene.objects)

def mark(name, loc, **ex):
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); o.location = loc
    for k, v in ex.items(): o[k] = v
    return o
def shot(i, pos, target, fov=52): mark(f'shot_{i}', pos, target=[target[0], target[2], -target[1]], fov=fov)
def spot(pid, loc, face):
    """Where a person stands and the point they look at."""
    v = Vector(face) - Vector(loc); mark(f'spot_{pid}', loc, ry=math.atan2(v.x, -v.y))
def poi(i, loc): mark(f'poi_{i}', loc)

# lights belong to a mode: 'scena', 'servizio' or both
def lamp(mode, kind, loc, power, color='#fff', target=None, size=.5, angle=50, blend=.4):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = rgb(color); o = bpy.data.objects.new(f'L_{mode}', l); bpy.context.scene.collection.objects.link(o); o.location = loc; o['mode'] = mode
    if kind == 'AREA': l.size = size
    elif kind == 'SPOT': l.spot_size = math.radians(angle); l.spot_blend = blend; l.shadow_soft_size = size
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    if target: o.rotation_euler = (Vector(loc) - Vector(target)).to_track_quat('Z', 'Y').to_euler()
    return o
def world(mode, color, strength): 
    w = bpy.data.worlds.new('W_' + mode); w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = rgb(color) + (1,); b.inputs[1].default_value = strength

def finish(name, size=2048, exposure=None):
    """Join, unwrap, bake both lightings, export geometry (raw GLB) and textures (PNG on the SSD, WebP in models/)."""
    sc = bpy.context.scene; t0 = time.time(); exposure = exposure or {}
    if QUICK: size = 1024
    st = [o for o in sc.objects if o.type == 'MESH' and o.get('static')]
    for o in st:
        a = o.data.attributes.new('dens', 'FLOAT', 'FACE'); a.data.foreach_set('value', [o.get('dens', 1.0)] * len(o.data.polygons))
    bpy.ops.object.select_all(action='DESELECT')
    for o in st: o.select_set(True)
    bpy.context.view_layer.objects.active = st[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = 'set'
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UV'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    uv = o.data.uv_layers['UV'].uv; dn = o.data.attributes['dens'].data
    for p in o.data.polygons:
        k = dn[p.index].value
        for li in p.loop_indices: uv[li].vector *= k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=2.5 / size, margin_method='FRACTION', shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons); print(name, 'tris', tris, 'unwrap', round(time.time() - t0, 1))
    for x in sc.objects:
        if x.type == 'MESH' and x is not o: x.hide_render = True   # the sky dome must not shade the set
    modes = sorted({x['mode'] for x in sc.objects if x.type == 'LIGHT' and x['mode'] != 'both'}, reverse=False); sc.render.bake.margin = 6; sc.render.bake.use_pass_glossy = False
    for md in modes:
        for x in sc.objects:
            if x.type == 'LIGHT': x.hide_render = x['mode'] not in (md, 'both')
        for m in bpy.data.materials:   # emissive materials can belong to one lighting: name them 'em_scena...' / 'em_servizio...'
            if m.name.startswith('em_') and m.node_tree:
                b = m.node_tree.nodes['Principled BSDF']; s0 = m.get('s0', b.inputs['Emission Strength'].default_value); m['s0'] = s0; b.inputs['Emission Strength'].default_value = s0 if m.name.startswith('em_' + md) or m.name.startswith('em_both') else 0
        sc.world = bpy.data.worlds.get('W_' + md); img = bpy.data.images.new(f'{name}_{md}', size, size, float_buffer=True)
        for m in o.data.materials:
            n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; n.select = True
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; t1 = time.time(); bpy.ops.object.bake(type='COMBINED')
        for m in o.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes.active)
        sc.view_settings.exposure = exposure.get(md, 0); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; p = os.path.join(BAKE, f'{name}_{md}.png'); img.save_render(p, scene=sc)
        os.system(f'cwebp -quiet -q 82 -m 6 -sharp_yuv "{p}" -o "{os.path.join(GAME, "models", f"set_{name}_{md}.webp")}"'); print(' baked', md, round(time.time() - t1, 1), 's')
    for a in ('dens',): o.data.attributes.remove(o.data.attributes[a])
    if not QUICK or os.environ.get('BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, 'blend', f'set_{name}.blend'), compress=True)
    for x in sc.objects: x.hide_render = False
    m = bpy.data.materials.new('baked'); o.data.materials.clear(); o.data.materials.append(m)
    for x in list(sc.objects):
        if x.type == 'LIGHT': bpy.data.objects.remove(x)
    export(os.path.join(RAW, f'set_{name}.glb'), export_normals=False)
