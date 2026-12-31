"""Original garments: flat patterns in cm, sewn front to back, dropped on a table with
procedural creases, then photographed on several backgrounds with an exact alpha as ground truth.
  Blender -b --factory-startup -P garments.py -- OUT [name ...]      (one photo set per name)
"""
import bpy, sys, os, math, json, random
import numpy as np
from mathutils import Vector, geometry
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from patterns import GARMENTS, PHOTOS
from objects import OBJECTS

CM = 0.01

# ---------- outlines ----------
def flatten(path, step=1.6):
    """[(x,y)] start, then ('L',x,y,tag) or ('Q',cx,cy,x,y,tag) -> points and tag of the edge that follows."""
    pts, tags = [path[0]], []
    for seg in path[1:]:
        x0, y0 = pts[-1]
        if seg[0] == 'L':
            _, x, y, tag = seg; n = max(1, round(math.hypot(x-x0, y-y0)/step))
            for i in range(1, n+1): pts.append((x0+(x-x0)*i/n, y0+(y-y0)*i/n)); tags.append(tag)
        else:
            _, cx, cy, x, y, tag = seg; n = max(3, round((math.hypot(cx-x0, cy-y0)+math.hypot(x-cx, y-cy))/step))
            for i in range(1, n+1):
                t = i/n; a, b, c = (1-t)**2, 2*t*(1-t), t*t
                pts.append((a*x0+b*cx+c*x, a*y0+b*cy+c*y)); tags.append(tag)
    return pts, tags

def mirror(pts, tags):
    """Half outline from the top centre to the bottom centre -> closed outline."""
    left = [(-x, y) for x, y in pts[1:-1]][::-1]
    return pts + left, tags + tags[::-1]

def inside(P, poly):
    """Even-odd test for an array of points."""
    c = np.zeros(len(P), bool); x, y = P[:, 0], P[:, 1]
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i-1]
        if y1 != y2: c ^= ((y1 > y) != (y2 > y)) & (x < (x2-x1)*(y-y1)/(y2-y1)+x1)
    return c

def seg_dist(P, poly):
    a = np.array(poly); b = np.roll(a, -1, 0); best = np.full(len(P), 1e9)
    for p, q in zip(a, b):
        d = q-p; t = np.clip(((P-p)@d)/max(d@d, 1e-9), 0, 1); best = np.minimum(best, np.hypot(*(p+t[:, None]*d-P).T))
    return best

def triangulate(poly, step):
    n = len(poly); lo, hi = np.min(poly, 0), np.max(poly, 0); r = np.random.default_rng(3)
    ys = np.arange(lo[1], hi[1], step*.866); xs = np.arange(lo[0], hi[0]+step, step)
    Q = np.array([(x+(i % 2)*step/2, y) for i, y in enumerate(ys) for x in xs])+r.uniform(-.15, .15, (len(ys)*len(xs), 2))*step
    Q = Q[inside(Q, poly)]; Q = Q[seg_dist(Q, poly) > step*.55]
    v, _, f, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in poly]+[Vector(p) for p in Q], [(i, (i+1) % n) for i in range(n)], [list(range(n))], 1, 1e-5)
    return [tuple(p) for p in v], [list(t) for t in f]

def folds(P, g):
    """Height in cm of the creases left by handling: long soft ridges, steep on one side, plus slow waves."""
    r = np.random.default_rng(g.get('seed', 5)); w = g.get('wrinkle', 1); h = np.zeros(len(P)); lo, hi = P.min(0), P.max(0); size = hi-lo
    spots = [(P[r.integers(len(P))], r.uniform(0, math.pi), r.uniform(5, 13), r.uniform(.35, 1)) for _ in range(int(9+size.prod()/420))]
    for x, y, th in g.get('folds', []):
        for k in range(4): spots += [((s*x+r.normal()*2, y+r.normal()*2.5-k), (th if s > 0 else math.pi-th)+r.normal()*.22, r.uniform(7, 15), r.uniform(.8, 1.5)) for s in (1, -1)]
    for c, th, L, a in spots:
        d = P-np.array(c); u = d[:, 0]*math.cos(th)+d[:, 1]*math.sin(th); v = -d[:, 0]*math.sin(th)+d[:, 1]*math.cos(th)+r.normal()*.012*u*u
        W = r.uniform(.9, 2.6); v = np.where(v > 0, v/W, v/(W*.42)); h += a*np.exp(-(u/L)**2-np.abs(v)**1.7)*.62
    for _ in range(5):
        k = r.normal(size=2)*.09; h += .22*np.sin(P@k+r.uniform(0, 6))
    return h*w

# ---------- materials ----------
def image_mat(name, img, rough=.85, bump=None, sheen=.3, scale=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; t.extension = 'REPEAT'
    nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Specular IOR Level'].default_value = .25
    if bump:
        w = nt.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = bump; c = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(c.outputs['Object'], w.inputs['Vector'])
        k = nt.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value = .25; k.inputs['Distance'].default_value = .002
        nt.links.new(w.outputs[0], k.inputs['Height']); nt.links.new(k.outputs[0], b.inputs['Normal'])
    return m

def to_image(name, arr):
    h, w, _ = arr.shape; im = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(arr, 0, 1); im.pixels.foreach_set(px.ravel()); im.pack(); return im

def noise2(h, w, cells, seed):
    r = np.random.default_rng(seed); g = r.random((cells+2, cells+2)); y = np.linspace(0, cells, h, endpoint=False); x = np.linspace(0, cells, w, endpoint=False)
    yi, xi = y.astype(int), x.astype(int); fy, fx = y-yi, x-xi; fy = (fy*fy*(3-2*fy))[:, None]; fx = (fx*fx*(3-2*fx))[None]
    a = g[yi][:, xi]; b = g[yi][:, xi+1]; c = g[yi+1][:, xi]; d = g[yi+1][:, xi+1]
    return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy

class Canvas:
    """Paint in pattern centimetres."""
    def __init__(s, box, color, px=16):
        s.x0, s.y0, x1, y1 = box; s.w = int((x1-s.x0)*px); s.h = int((y1-s.y0)*px); s.px = px
        s.a = np.ones((s.h, s.w, 3), np.float32)*np.array(color, np.float32)
        s.X, s.Y = np.meshgrid(s.x0+(np.arange(s.w)+.5)/px, s.y0+(np.arange(s.h)+.5)/px)
        s.a *= (1+.05*(noise2(s.h, s.w, 90, 1)-.5)+.06*(noise2(s.h, s.w, 14, 2)-.5))[..., None]
    def mix(s, m, c): m = np.clip(m, 0, 1)[..., None]; s.a = s.a*(1-m)+np.array(c, np.float32)*m
    def line(s, p, q, w, c, k=1):
        (ax, ay), (bx, by) = p, q; dx, dy = bx-ax, by-ay; t = np.clip(((s.X-ax)*dx+(s.Y-ay)*dy)/max(dx*dx+dy*dy, 1e-6), 0, 1)
        d = np.hypot(s.X-ax-t*dx, s.Y-ay-t*dy); s.mix(k*np.clip((w/2-d)*s.px+.5, 0, 1), c)
    def poly(s, pts, w, c, k=1):
        for p, q in zip(pts, pts[1:]): s.line(p, q, w, c, k)
    def stripes(s, period, w, c, vertical=False, off=0):
        d = np.abs(((s.X if vertical else s.Y)+off) % period-period/2); s.mix((w/2-d)*s.px+.5, c)
    def dots(s, period, r, c):
        row = np.floor(s.Y/period); x = (s.X+(row % 2)*period/2) % period-period/2; y = s.Y % period-period/2
        s.mix((r-np.hypot(x, y))*s.px+.5, c)

# ---------- cloth ----------
def build(name, g):
    step = g.get('step', 1.0)
    polys = []
    for side in ('front', 'back'):
        pts, tags = flatten(g[side] if side in g else g['front'], step)
        if g.get('mirror', True): pts, tags = mirror(pts, tags)
        else: pts, tags = pts[:-1], tags
        polys.append((pts, tags))
    verts, faces, uv, sew = [], [], [], {}
    box = [min(p[0] for p in polys[0][0])-2, min(p[1] for p in polys[0][0])-2, max(p[0] for p in polys[0][0])+2, max(max(p[1] for p in q[0]) for q in polys)+2]
    for k, (pts, tags) in enumerate(polys):
        v, f = triangulate(pts, step); idx = []; V = np.array(v); D = seg_dist(V, pts); F = folds(V, g)*(1-np.exp(-D/1.6))
        r = np.random.default_rng(g.get('seed', 5)); kk = r.normal(size=(5, 2))*.16; wob = sum(np.sin(V@q+i)*.16 for i, q in enumerate(kk))*g.get('wrinkle', 1)
        closed = set()
        for i, t in enumerate(tags):
            if t == 's': closed.add(i); closed.add((i+1) % len(pts))
        for i, p in enumerate(v):
            key = (round(p[0], 2), round(p[1], 2)) if i < len(pts) and i in closed else None
            if k and key in sew: idx.append(sew[key]); continue
            z = 1.1*(1-math.exp(-D[i]/2.2))+max(F[i], -.5)+.9 if not k else .5*math.exp(-D[i]/2)
            if key: sew[key] = len(verts); z = .55
            idx.append(len(verts)); verts.append((p[0]+wob[i], p[1]+wob[-i-1]*0, z))
        faces += [([idx[a] for a in (t if not k else t[::-1])], k, [v[a] for a in (t if not k else t[::-1])]) for t in f]
    me = bpy.data.meshes.new(name); me.from_pydata([(x*CM, y*CM, z*CM+.01) for x, y, z in verts], [], [f[0] for f in faces])
    u = me.uv_layers.new(name='uv')
    for poly, (_, k, co) in zip(me.polygons, faces):
        poly.material_index = k; poly.use_smooth = True
        for li, (x, y) in zip(poly.loop_indices, co): u.data[li].uv = ((x-box[0])/(box[2]-box[0]), (y-box[1])/(box[3]-box[1]))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    c = Canvas(box, g['color']); g['paint'](c) if 'paint' in g else None
    # darker, stitched edges on hems and cuffs
    pts, tags = polys[0]
    for i, t in enumerate(tags):
        if t == 'o': c.line(pts[i], pts[(i+1) % len(pts)], .35, [v*.72 for v in g['color']], .5)
    me.materials.append(image_mat(name, to_image(name, c.a), g.get('rough', .85), g.get('weave', 420), g.get('sheen', .3)))
    b = Canvas(box, [v*.8 for v in g['color']], 4); me.materials.append(image_mat(name+'b', to_image(name+'b', b.a), .9, 420))
    return ob, polys[0][0]

def finish(ob, g):
    sm = ob.modifiers.new('sm', 'SMOOTH'); sm.factor = .5; sm.iterations = 2
    sb = ob.modifiers.new('sub', 'SUBSURF'); sb.levels = sb.render_levels = 1
    so = ob.modifiers.new('sol', 'SOLIDIFY'); so.thickness = g.get('thick', .0012); so.offset = 1
    bpy.context.view_layer.update()

def applique(ob, base, poly, lift, thick, mat, name='ap', step=.8):
    """A flat piece (collar, pocket, button band) laid on the simulated cloth."""
    dg = bpy.context.evaluated_depsgraph_get(); bvh = BVHTree.FromObject(ob, dg)
    pts, _ = flatten([poly[0]]+[('L', x, y, 's') for x, y in poly[1:]]+[('L', *poly[0], 's')], step)
    v, f = triangulate(pts[:-1], step); out = []
    for x, y in v:
        h = [bvh.ray_cast(Vector(((x+dx)*CM, (y+dy)*CM, 1)), Vector((0, 0, -1)))[0] for dx in (-.6, 0, .6) for dy in (-.6, 0, .6)]
        z = max([p.z for p in h if p] or [.004]); out.append((x*CM, y*CM, z+lift*CM))
    me = bpy.data.meshes.new(name); me.from_pydata(out, [], f); [setattr(p, 'use_smooth', True) for p in me.polygons]
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
    a = o.modifiers.new('sm', 'SMOOTH'); a.iterations = 3; b = o.modifiers.new('so', 'SOLIDIFY'); b.thickness = thick*CM; b.offset = 1
    c = o.modifiers.new('bv', 'BEVEL'); c.width = min(.12, thick*.45)*CM; c.segments = 2; c.limit_method = 'ANGLE'
    bpy.context.view_layer.update(); return o

def flat_mat(name, color, rough=.8, metal=0, cache={}):
    k = (tuple(color), rough, metal)
    if k in cache: return cache[k]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[c**2.2 for c in color], 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if not metal:
        w = m.node_tree.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 420; k2 = m.node_tree.nodes.new('ShaderNodeBump')
        c = m.node_tree.nodes.new('ShaderNodeTexCoord'); m.node_tree.links.new(c.outputs['Object'], w.inputs['Vector'])
        k2.inputs['Strength'].default_value = .2; k2.inputs['Distance'].default_value = .002
        m.node_tree.links.new(w.outputs[0], k2.inputs['Height']); m.node_tree.links.new(k2.outputs[0], b.inputs['Normal'])
    cache[k] = m; return m

# ---------- backgrounds ----------
def background(kind):
    n = 1024; Y, X = np.mgrid[0:n, 0:n]/n; g = lambda c, s: noise2(n, n, c, s)[..., None]
    solid = lambda c: np.ones((n, n, 3))*np.array(c); bumpy = 0; size = 2.6
    if kind in ('wood', 'darkwood'):
        base = np.array([.50, .30, .15] if kind == 'wood' else [.13, .07, .04]); p = np.floor(X*24); off = np.sin(p*7.3)*.5; q = np.floor(Y*2.2+off)
        tone = .75+.5*np.modf(np.abs(np.sin(p*12.9+q*78.2))*43.7)[0]; grain = noise2(n, n, 6, 3)
        gr = np.sin((X*24-p)*18+grain*9+q*3)*.08; a = base*(tone+gr)[..., None]
        gap = np.minimum((X*24) % 1, 1-(X*24) % 1) < .014; a[gap] *= .35
    elif kind == 'white': a = solid([.80, .80, .79]); bumpy = 1
    elif kind == 'stripes': a = solid([.82, .80, .75]); a[((X*26) % 1) < .3] = [.25, .36, .52]; bumpy = 1
    elif kind == 'floral':
        a = solid([.80, .76, .68]); r = np.random.default_rng(4)
        for _ in range(260):
            cx, cy, s = r.random(), r.random(), r.uniform(.012, .03); c = [[.62, .2, .22], [.2, .38, .24], [.75, .52, .2], [.3, .35, .55]][r.integers(4)]
            d = np.hypot(X-cx, Y-cy); th = np.arctan2(Y-cy, X-cx); a[d < s*(.7+.3*np.cos(th*5))] = c
        bumpy = 1
    elif kind == 'carpet': a = np.array([.34, .33, .33])*(.6+.8*np.random.default_rng(2).random((n, n, 1)))
    elif kind == 'tile':
        a = np.array([.62, .59, .54])*(.9+.2*g(9, 5)); t = np.minimum(np.minimum((X*7) % 1, 1-(X*7) % 1), np.minimum((Y*7) % 1, 1-(Y*7) % 1)) < .02; a[t] = [.35, .33, .3]
    elif kind == 'blue': a = solid([.18, .27, .38]); bumpy = 1
    else: a = solid([.72, .69, .62])*(.97+.06*g(5, 8))  # wall
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=220, y_subdivisions=220, size=size); o = bpy.context.object; o.name = 'bg'
    if bumpy:
        r = np.random.default_rng(12); co = np.array([v.co for v in o.data.vertices]); z = np.zeros(len(co))
        for _ in range(26):
            k = r.normal(size=2); k /= np.linalg.norm(k); f = r.uniform(4, 15); p = r.uniform(0, 6)
            z += (1-np.abs(np.sin(co[:, 0]*k[0]*f+co[:, 1]*k[1]*f+p+1.2*np.sin(co[:, 0]*3+p))))**3*r.uniform(.2, 1)*4/f
        z -= z.min(); z = z/z.max()*.03
        for v, h in zip(o.data.vertices, z): v.co.z = h-.024
    [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    o.data.materials.append(image_mat('bg', to_image('bg', a), .35 if 'wood' in kind or kind == 'tile' else .9, None, .1)); return o

def tube(name, pts, r, mat, cyclic=False):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('NURBS')
    s.points.add(len(pts)-1); s.use_cyclic_u = cyclic; s.use_endpoint_u = not cyclic; s.order_u = 3
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(mat); return o

def hanger(top):
    m = flat_mat('h', (.45, .27, .13), .4); y = top*CM
    return [tube('h1', [(-.19, y-.085, .006), (-.1, y-.035, .008), (0, y+.012, .008), (.1, y-.035, .008), (.19, y-.085, .006)], .007, m),
            tube('h2', [(0, y+.01, .01), (0, y+.05, .01), (.03, y+.075, .01), (.035, y+.11, .01), (0, y+.125, .01), (-.03, y+.1, .01)], .002, flat_mat('hk', (.6, .6, .6), .25, 1))]

# ---------- photo ----------
def shoot(out, name, i, objs, center, span, bg, light='soft', tilt=0, rot=0, hang=None, save_cut=False):
    sc = bpy.context.scene; extra = [background(bg)]
    if hang: up = hanger(hang); extra += up; extra[0].location.z = -.03; [setattr(o.location, 'z', -.013) for o in up]
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 32; cam.data.sensor_width = 24; cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 32
    d = span*CM*1.0; piv = Vector((center[0]*CM, center[1]*CM, 0))
    a = math.radians(tilt); cam.location = piv+Vector((0, -math.sin(a)*d, math.cos(a)*d)); cam.rotation_euler = (a, 0, math.radians(rot))
    w = sc.world; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .97, .93, 1)
    L = {'soft': (.75, 34, (1, .96, .9), .7), 'hard': (.5, 42, (1, .93, .82), .2), 'dim': (.12, 8, (1, .85, .65), .6), 'cool': (.75, 28, (.85, .93, 1), .6)}[light]
    w.node_tree.nodes['Background'].inputs[1].default_value = L[0]
    ld = bpy.data.lights.new('key', 'AREA'); ld.energy = L[1]; ld.color = L[2]; ld.size = L[3]; lo = bpy.data.objects.new('key', ld); sc.collection.objects.link(lo)
    lo.location = piv+Vector((-1.3, .95, .85)); lo.rotation_euler = (piv-lo.location).to_track_quat('-Z', 'Y').to_euler()
    q = float(os.environ.get('Q', 1)); sc.render.resolution_percentage = int(100*q); sc.render.resolution_x, sc.render.resolution_y = 900, 1200; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .75 if light != 'dim' else .3
    if q < 1 and i: [bpy.data.objects.remove(o) for o in extra+[cam, lo]]; return
    base = f'{out}/{name}-{i}'; sc.cycles.samples = 32 if q == 1 else 12; sc.cycles.use_denoising = True; sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88; sc.render.filepath = base+'.jpg'; bpy.ops.render.render(write_still=True)
    for o in extra: o.hide_render = True
    sc.cycles.samples = 24 if not save_cut else 64; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = base+'-truth.png'; bpy.ops.render.render(write_still=True)
    sc.render.image_settings.color_mode = 'RGB'
    for o in extra+[cam, lo]: bpy.data.objects.remove(o)

def main():
    out, *names = sys.argv[sys.argv.index('--')+1:]; os.makedirs(out, exist_ok=True)
    for name in names or list(PHOTOS):
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.world = bpy.data.worlds.new('w'); sc.render.engine = 'CYCLES'
        flat_mat.__defaults__[-1].clear()
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
        import garments as G
        if name in GARMENTS:
            g = GARMENTS[name]; ob, poly = build(name, g); finish(ob, g)
            if 'extra' in g: g['extra'](G, ob, poly)
            ys = [q[1] for q in poly]; xs = [q[0] for q in poly]; center = (0, (min(ys)+max(ys))/2); span = max((max(ys)-min(ys))*1.16, (max(xs)-min(xs))*1.16*4/3)
        else: center, span = OBJECTS[name](G)
        for i, ph in enumerate(PHOTOS[name]): shoot(out, name, i, None, center, span, **ph)
        print('DONE', name, flush=True)
sys.modules['garments'] = sys.modules[__name__]
if __name__ == '__main__': main()
