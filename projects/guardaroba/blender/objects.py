"""Shoes and accessories modelled directly. Each function builds the object lying on z=0 and returns (centre cm, span cm)."""
import bpy, math
import numpy as np
from mathutils import Vector, Matrix
CM = .01

def grid(name, P, mats, matid=None, keep=None, cyc=False, thick=0, sub=1):
    n, m, _ = P.shape; f, mi = [], []
    for i in range(n-1):
        for j in range(m if cyc else m-1):
            if keep is None or keep(i, j): k = (j+1) % m; f.append((i*m+j, i*m+k, (i+1)*m+k, (i+1)*m+j)); mi.append(matid(i, j) if matid else 0)
    me = bpy.data.meshes.new(name); me.from_pydata((P.reshape(-1, 3)*CM).tolist(), [], f); [me.materials.append(x) for x in mats]
    for p, k in zip(me.polygons, mi): p.material_index = k; p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if thick: a = o.modifiers.new('s', 'SOLIDIFY'); a.thickness = thick*CM; a.offset = 0
    if sub: a = o.modifiers.new('u', 'SUBSURF'); a.levels = a.render_levels = sub
    return o

def interp(t, xs, ys):
    return np.interp(t, xs, ys)
def smooth(a, k=5):
    p = np.pad(a, k, mode='edge'); return np.convolve(p, np.ones(2*k+1)/(2*k+1), 'valid')

def shoe(G, upper, sole, inner, kind='sneaker', lace=None, L=28, shaft=0, side=1):
    """y = length (toe at +y), x = width, z = up. side=1 is the right foot."""
    n, m = 110, 61; t = np.linspace(0, 1, n); e = np.sqrt(np.clip(1-np.abs(2*t-1)**7, 0, 1))
    w = smooth(interp(t, [0, .2, .45, .72, .9, 1], [3.1, 3.5, 3.4, 4.9, 4.5, 3.6]), 7)*np.clip(e, .3, 1); off = smooth(interp(t, [0, .3, .6, .8, 1], [0, .2, -.1, -.5, -1.2]), 4)*side
    top = {'sneaker': ([0, .12, .3, .45, .62, .8, .93, 1], [8.2, 8.4, 6.8, 7.6, 6.4, 4.6, 3.8, 1.5]), 'loafer': ([0, .12, .35, .5, .7, .9, 1], [6.8, 6.5, 5, 6.2, 5, 3.6, 1.2]), 'boot': ([0, .3, .45, .62, .8, .93, 1], [11, 11, 9.5, 7, 5, 4, 1.5])}[kind]
    h = smooth(interp(t, *top), 3); sh = 2.6 if kind != 'loafer' else 1.6
    a = np.linspace(0, math.pi, m); P = np.zeros((n, m, 3)); c, s = np.cos(a), np.sin(a)
    for i in range(n): P[i, :, 0] = off[i]+w[i]*np.sign(c)*np.abs(c)**.8; P[i, :, 1] = t[i]*L; P[i, :, 2] = sh+h[i]*np.abs(s)**.62
    lo, hi = {'sneaker': (.03, .46), 'loafer': (.03, .52), 'boot': (.02, .40)}[kind]
    def opening(i, j):
        u = (t[i]-(lo+hi)/2)/((hi-lo)/2); v = (a[j]-math.pi/2)/(.62 if kind != 'boot' else .75); return u*u+v*v < 1
    def tongue(i, j): return 1 if (kind == 'sneaker' and hi-.03 < t[i] < .74 and abs(a[j]-math.pi/2) < .3) else (2 if (kind == 'sneaker' and (t[i] > .9 or t[i] < .06)) else 0)
    objs = [grid('upper', P, [upper, inner, lace or upper], tongue, lambda i, j: not opening(i, j), thick=.35)]
    # insole
    Q = np.zeros((n, 9, 3)); k = np.linspace(-1, 1, 9)
    for i in range(n): Q[i, :, 0] = off[i]+w[i]*.9*k; Q[i, :, 1] = t[i]*L; Q[i, :, 2] = sh+.5
    objs.append(grid('insole', Q, [inner], sub=0))
    S = np.zeros((n, 14, 3)); prof = [(0, 0), (1.05, 0), (1.09, .3), (1.09, .8), (1.03, 1.05), (.9, 1.05), (0, 1.05)]
    prof = prof+[(-x, z) for x, z in prof[::-1]]
    for i in range(n):
        for j, (x, z) in enumerate(prof): S[i, j] = (off[i]+x*(w[i]+.15), (t[i]-.5)*L*1.03+L/2, z*sh)
    objs.append(grid('sole', S, [sole], cyc=True, sub=1))
    if kind == 'sneaker':
        for q in range(6):
            i = int((.48+q*.045)*n); g = lambda ang, up: (float(off[i]+w[i]*np.sign(math.cos(ang))*abs(math.cos(ang))**.8)*CM, t[i]*L*CM, float(sh+h[i]*abs(math.sin(ang))**.62+up)*CM)
            objs.append(G.tube('lace', [g(1.0, .1), g(1.25, .5), g(1.57, .7), g(1.9, .5), g(2.14, .1)], .0028, lace))
        for s2 in (1, -1): objs.append(G.tube('bow', [(0, L*.47*CM, .115), (s2*.02, L*.45*CM, .118), (s2*.035, L*.40*CM, .10), (s2*.015, L*.43*CM, .115), (0, L*.47*CM, .115)], .0022, lace))
    if kind == 'loafer': objs.append(grid('strap', np.array([[(off[66]+w[66]*1.02*math.cos(b)*.98, L*(.6+.035*r), sh+h[66]*1.06*abs(math.sin(b))**.62) for b in np.linspace(.5, 2.64, 14)] for r in (-1, 1)]), [upper], thick=.3))
    if shaft:
        r = 18; b = np.linspace(0, 2*math.pi, 28, endpoint=False); T = np.zeros((r, 28, 3))
        for i in range(r):
            z = i/(r-1); T[i, :, 0] = (3.7+1.3*z)*np.cos(b); T[i, :, 1] = L*.21+(5.6-.2*math.sin(z*3)+.5*z)*np.sin(b); T[i, :, 2] = sh+6+z*shaft
        objs.append(grid('shaft', T, [upper], cyc=True, thick=.4))
    em = bpy.data.objects.new('shoe', None); bpy.context.collection.objects.link(em)
    for o in objs: o.parent = em
    return em

def sneakers(G):
    u = G.flat_mat('u', (.80, .78, .73), .6); s = G.flat_mat('s', (.85, .83, .78), .5); i = G.flat_mat('i', (.45, .50, .42), .9); l = G.flat_mat('l', (.42, .47, .38), .9)
    a = shoe(G, u, s, i, lace=l, side=1); b = shoe(G, u, s, i, lace=l, side=-1); a.location = (.065, -.14, 0); b.location = (-.065, -.14, 0); a.rotation_euler.z = -.06; b.rotation_euler.z = .05; return (0, 0), 48
def loafers(G):
    u = G.flat_mat('u', (.20, .06, .035), .25); s = G.flat_mat('s', (.04, .025, .02), .5); i = G.flat_mat('i', (.50, .34, .20), .7)
    a = shoe(G, u, s, i, 'loafer', side=1); b = shoe(G, u, s, i, 'loafer', side=-1); a.location = (.062, -.14, 0); b.location = (-.062, -.14, 0); a.rotation_euler.z = -.1; return (0, 0), 48
def boots(G):
    """Seen from the side: lying on their side for the camera above."""
    u = G.flat_mat('u', (.045, .03, .025), .35); s = G.flat_mat('s', (.015, .012, .01), .6); i = G.flat_mat('i', (.3, .22, .15), .9)
    for k, dx in ((1, 0), (-1, 0)):
        b = shoe(G, u, s, i, 'boot', side=k, shaft=15); b.matrix_world = Matrix.Translation((.15 if k == 1 else .13, -.12 if k == 1 else -.10, .05 if k == 1 else .0)) @ Matrix(((0, -1, 0, 0), (0, 0, 1, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))
    return (0, 0), 50
def bag(G):
    m = G.flat_mat('leather', (.30, .13, .055), .4); d = G.flat_mat('dark', (.10, .04, .02), .4); br = G.flat_mat('br', (.7, .5, .22), .25, 1)
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (.32, .25, .10); o.location = (0, -.04, .05); bpy.ops.object.transform_apply(scale=True)
    for v in o.data.vertices:
        if v.co.y > 0: v.co.x *= .86
    b = o.modifiers.new('b', 'BEVEL'); b.width = .035; b.segments = 6; o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    f = grid('flap', np.array([[(x*(14.3+.6*r/9), 9.2-r*1.75-(1.3*math.cos(x*1.5) if r > 7 else 0), 10.5-.02*r*r+.5*(r == 0)*-1) for x in np.linspace(-1, 1, 24)] for r in range(10)]), [m], thick=.35)
    G.tube('strap', [(-.12, .08, .07), (-.13, .16, .06), (-.08, .24, .05), (0, .265, .05), (.08, .24, .05), (.13, .16, .06), (.12, .08, .07)], .006, d)
    bpy.ops.mesh.primitive_cylinder_add(radius=.014, depth=.012, location=(0, -.07, .106)); bpy.context.object.data.materials.append(br)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(.0, -.095, .104), scale=(.022, .05, .006)); bpy.context.object.data.materials.append(d); return (0, 5), 54
def hat(G):
    m = G.flat_mat('felt', (.36, .27, .19), .95); d = G.flat_mat('band', (.05, .035, .03), .5); b = np.linspace(0, 2*math.pi, 64, endpoint=False)
    # front view: x = width, y = height, z = depth towards the camera
    pr = [(17.5, 0), (16, .1), (12, .5), (9.4, .9), (9.1, 2), (9, 4), (8.7, 8), (8.2, 11), (7, 12.6), (4, 13), (.2, 12.4)]
    T = np.array([[(r*math.cos(a), y+(.9*(r/17.5)**4*math.cos(2*a)*1.8 if r > 9.5 else 0)-(.9*max(0, 1-abs(math.cos(a))*2) if y > 11 else 0), r*1.18*math.sin(a)+20) for a in b] for r, y in pr]); grid('hat', T, [m], cyc=True, thick=.3, sub=2)
    B = np.array([[(r*math.cos(a), y, r*1.18*math.sin(a)+20) for a in b] for r, y in ((9.45, 1), (9.35, 2.4), (9.2, 3.9))]); grid('band', B, [d], cyc=True, thick=.15); return (0, 6), 74
def beanie(G):
    m = G.flat_mat('wool', (.55, .33, .09), .97); b = np.linspace(0, 2*math.pi, 160, endpoint=False); rows = []
    for y in np.linspace(0, 1, 26):
        r = 9.6*math.sqrt(max(0, 1-max(0, (y-.3)/.7)**2.4)); rows.append([((r+.22*math.cos(a*32))*math.cos(a), y*19+4, (r+.22*math.cos(a*32))*math.sin(a)*1.0+10) for a in b])
    grid('beanie', np.array(rows), [m], cyc=True, sub=1)
    c = [[((10+.35*math.sin(k*math.pi/7)*2+.3*math.cos(a*32))*math.cos(a), k+3, (10+.35*math.sin(k*math.pi/7)*2+.3*math.cos(a*32))*math.sin(a)+10) for a in b] for k in range(8)]; grid('cuff', np.array(c), [m], cyc=True, thick=.5); return (0, 13), 50
def glasses(G):
    m = G.flat_mat('acetate', (.06, .025, .012), .15)
    for s in (1, -1): G.tube('rim', [((s*3.35+2.35*math.copysign(abs(math.cos(a))**.8, math.cos(a)))*CM, (1.95*math.copysign(abs(math.sin(a))**.8, math.sin(a)))*CM, .012) for a in np.linspace(0, 2*math.pi, 30, endpoint=False)], .0024, m, True)
    G.tube('br', [(-.011, .004, .012), (0, .008, .013), (.011, .004, .012)], .0022, m); [G.tube('t', [(s*.057, .009, .012), (s*.066, .010, .010), (s*.067, .010, .004)], .0024, m) for s in (1, -1)]; return (0, 0), 21
def necklace(G):
    g = G.flat_mat('gold', (.83, .58, .22), .22, 1); n = 74
    for i in range(n):
        a = -math.pi*1.42+i/(n-1)*math.pi*1.84; a = math.pi/2+.25+(2*math.pi-.5)*i/(n-1); x = 7.2*math.cos(a); y = 9*math.sin(a)*(1.12 if math.sin(a) < 0 else 1)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.0022, location=(x*CM, y*CM, .003)); bpy.context.object.data.materials.append(g)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=.011, location=(0, -.113, .006)); o = bpy.context.object; o.scale.z = .45; o.data.materials.append(G.flat_mat('st', (.03, .20, .17), .1)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    G.tube('bz', [(.0115*math.cos(a), -.113+.0115*math.sin(a), .005) for a in np.linspace(0, 6.28, 20, endpoint=False)], .0014, g, True); return (0, -1), 30
def belt(G):
    m = G.flat_mat('l', (.26, .12, .05), .4); br = G.flat_mat('b', (.75, .6, .35), .25, 1)
    grid('b', np.array([[(x, y+.25*math.sin(x/16), .4) for y in (-1.6, -1.4, 1.4, 1.6)] for x in np.linspace(-46, 46, 60)]), [m], thick=.35, sub=1); G.tube('bk', [(x*CM, y*CM, .009) for x, y in [(-49.5, -2.3), (-45, -2.3), (-45, 2.3), (-49.5, 2.3)]], .003, br, True); G.tube('pin', [(-.49, 0, .012), (-.445, 0, .012)], .002, br)
    for k in range(5): bpy.ops.mesh.primitive_cylinder_add(radius=.0025, depth=.006, location=((30+k*2.6)*CM, .003, .006)); bpy.context.object.data.materials.append(G.flat_mat('hole', (.03, .02, .01)))
    return (0, 0), 135
OBJECTS = dict(sneakers=sneakers, loafers=loafers, boots=boots, bag=bag, hat=hat, beanie=beanie, glasses=glasses, necklace=necklace, belt=belt)
