"""Hair, beard and headscarf for the avatars' common head, as grey tintable layers.
  Blender -b --factory-startup -P hair.py -- OUT [style ...]   -> hair-STYLE-front.png, hair-STYLE-back.png
The front layer is rendered with the head cut out of it; the back layer goes behind the body."""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
import avatar as A
B = A.BODIES['sasha']; V = A.levels(B); Z0 = V['chin']; Y0 = -1.2
PROF = np.array([(0, 6.2, 7.2), (3.4, 6.4, 7.6), (6.6, 7.0, 8.6), (10.5, 7.35, 9.2), (14.5, 7.6, 9.55), (18, 7.05, 8.95), (20.6, 5.3, 6.8), (22.2, 2.7, 3.5), (22.65, .05, .05)])
def skull(z):
    z = max(0, z); return np.interp(z, PROF[:, 0], PROF[:, 1]), np.interp(z, PROF[:, 0], PROF[:, 2])
S = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))

def shell(limit, thick, groove=.16, waves=64, n=70, m=300, noise=0, smooth=2, part=0):
    """limit(th) lowest height over the chin; thick(th, z) cm; th = 0 in front, +-pi at the back."""
    P = np.zeros((n, m, 3)); r = np.random.default_rng(3); ph = r.uniform(0, 6, 8)
    for j in range(m):
        th = 2*math.pi*j/m-math.pi; lo = limit(th)
        for i in range(n):
            t = i/(n-1); a = t*math.pi/2; z = lo+(22.65-lo)*(math.sin(a) if lo > 9 else (t*1.25 if t < .55 else .6875+.3125*math.sin((t-.55)/.45*math.pi/2)))
            rx, ry = skull(z); k = thick(th, z); d = groove*(.6*math.sin(th*waves+1.4*math.sin(z*.33+ph[0])+part*z*.5)+.4*math.sin(th*waves*.43+z*.35+ph[1]))*min(1, (1-t)*6)
            if noise: d += noise*(math.sin(th*17+z*1.3+ph[2])*math.sin(z*1.9+th*5+ph[3])+.6*math.sin(th*31+ph[4])*math.sin(z*3.1+ph[5]))
            x = math.sin(th)*(rx+k+d); y = -math.cos(th)*(ry+k+d); P[i, j] = (x, Y0+.6*t+y, Z0+z+(k*.75+d)*S(.55, 1, t))
    return sheet(P, True, smooth)

def sheet(P, cyc=False, smooth=1, thick=.5):
    n, m, _ = P.shape; F = [(i*m+j, i*m+(j+1) % m, (i+1)*m+(j+1) % m, (i+1)*m+j) for i in range(n-1) for j in range(m if cyc else m-1)]
    me = bpy.data.meshes.new('h'); me.from_pydata(P.reshape(-1, 3).tolist(), [], F); o = bpy.data.objects.new('h', me); bpy.context.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    if smooth: s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth
    if thick: s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
    return o

def strand(pts, r, seg=60, k=14, twist=0, lumps=0):
    c = A.catmull([(*p, r, r) for p in pts], seg); P = np.zeros((seg, k, 3))
    for i in range(seg):
        d = Vector(c[min(i+1, seg-1), :3]-c[max(i-1, 0), :3]).normalized(); X = Vector((1, 0, 0)); X = (X-d*X.dot(d)).normalized(); Y = d.cross(X); t = i/(seg-1); R = r*(1-.55*S(.8, 1, t))*(1+lumps*math.sin(i*1.1))
        for j in range(k): a = 2*math.pi*j/k+twist*i; q = 1+(.16*math.cos(3*a) if twist else 0); P[i, j] = Vector(c[i, :3])+(X*math.cos(a)+Y*math.sin(a))*R*q
    return sheet(P, True, 0, 0)

def curtain(th0, th1, z1, out, wave=.0, n=60, m=160, groove=.16, taper=.0):
    """Long hair hanging from the crown between two angles, down to height z1 over the chin."""
    P = np.zeros((n, m, 3))
    for j in range(m):
        th = th0+(th1-th0)*j/(m-1)
        for i in range(n):
            t = i/(n-1); z = 17+(z1-17)*t; rx, ry = skull(max(z, 9)); k = out(t); e = S(0, .12, j/(m-1))*S(0, .12, 1-j/(m-1)); g = groove*math.sin(j*.9+math.sin(t*5)*1.2)+wave*math.sin(t*11+th*2)
            P[i, j] = (math.sin(th)*(rx+k+g)*(1-taper*t), Y0-math.cos(th)*(ry*.92+k*.7+g)+1.5*t, Z0+z+(1-e)*2.5*t)
    return sheet(P, False, 1)

front = lambda f, side, back: (lambda th: (lambda a: f+(side-f)*S(.75, 1.25, a) if a < 1.35 else side+(back-side)*S(1.9, 2.5, a))(abs(th)))
def st_rasati(): return [shell(front(17.6, 9.5, 5), lambda th, z: .28, .03, 90)], []
def st_corti(): return [shell(front(17.4, 9, 4.5), lambda th, z: .7+1.5*S(16, 21, z)+1.1*math.exp(-(th/.7)**2)*S(16, 19, z), .2, 46, part=1.2)], []
def st_ciuffo():
    q = shell(front(17.8, 9.5, 5), lambda th, z: .45+2.6*S(16.5, 21, z)*(1.05+.35*math.sin(th+.4)), .26, 30, part=2.2); return [q], []
def st_ricci():
    return [shell(front(16.6, 7, 3), lambda th, z: 3.6+1.2*S(12, 20, z)-1.6*math.exp(-(th/.8)**2)*(1-S(17, 20, z)), .15, 40, noise=.62, smooth=0)], []
def st_caschetto():
    lim = lambda th: (lambda a: 15.4 if a < .55 else 15.4+(-1.2-15.4)*S(.55, .95, a))(abs(th)); return [shell(lim, lambda th, z: .9+1.1*S(18, 6, z)*0+1.5*(1-S(2, 14, z))*S(.6, 1.2, abs(th)), .16, 58)], []
def st_lunghi():
    lim = lambda th: (lambda a: 17.6 if a < .22 else 17.6+(-7-17.6)*S(.22, 1.12, a))(abs(th)); c = shell(lim, lambda th, z: .8+1.3*(1-S(-6, 13, z)), .17, 58)
    return [c], [curtain(.9, 2*math.pi-.9, -30, lambda t: 1.6+3.2*math.sin(min(1, t*1.4)*math.pi/2), .3, m=220, taper=.06)]
def st_raccolti():
    c = shell(front(17.6, 10, 6), lambda th, z: .55+.4*S(18, 21, z), .13, 60); b = A.ball((0, Y0+1.2, Z0+25.6), (4.3, 4.3, 3.6), 64)
    for v in b.data.vertices: p = v.co-Vector((0, Y0+1.2, Z0+25.6)); a = math.atan2(p.y, p.x); v.co += p.normalized()*.22*math.sin(a*9+p.z*2.2)
    [setattr(p, 'use_smooth', True) for p in b.data.polygons]; return [c, b], []
def st_trecce():
    c = shell(front(17.6, 10, 5), lambda th, z: .5, .22, 26); f, b = [c], []
    for k in range(30):
        th = 1.05+(2*math.pi-2.1)*k/29; s = math.sin(th); co = -math.cos(th); rx, ry = skull(12); q = [(s*rx*.98, Y0+co*ry*.98, Z0+13.5), (s*(rx+1.2), Y0+co*(ry+1), Z0+7), (s*(rx+1.7), Y0+co*(ry+.6)+.5, Z0-3), (s*(rx+2.4), Y0+co*(ry)+1.5, Z0-15-3*math.sin(k*2.3)), (s*(rx+2.3), Y0+co*ry+2, Z0-25-3*math.sin(k*1.7))]
        o = strand(q, .62, 70, 14, .35, .10); (f if abs(th-math.pi) > 1.75 else b).append(o)
    return f, b
def st_foulard():
    lim = lambda th: (lambda a: 18.6 if a < .5 else 18.6+(-1.5-18.6)*S(.5, .98, a))(abs(th)); c = shell(lim, lambda th, z: .95+.5*(1-S(0, 12, z)), .10, 9, smooth=4)
    P = np.array([[(math.sin(a)*(7.6+5.2*t**1.6+.35*math.sin(a*7+t*5)), Y0+.6-math.cos(a)*(8.2+1.5*t+.35*math.sin(a*5+t*7)), Z0+1.2-9.5*t-1.6*math.cos(a)*t) for a in np.linspace(0, 2*math.pi, 160, endpoint=False)] for t in np.linspace(0, 1, 40)]); return [c, sheet(P, True, 3)], []
def st_barba():
    P = np.zeros((40, 90, 3))
    for j in range(90):
        th = (j/89-.5)*2*1.42; a = abs(th)
        for i in range(40):
            t = i/39; hi = 1.6+8.2*S(.25, 1.3, a); lo = -1.6+7.5*S(.7, 1.42, a); z = hi+(lo-hi)*t; rx, ry = skull(max(z, 0)); jw = np.interp(z, [-2, 0, 3.4, 6.6, 10.5], [.52, .62, .90, .98, 1]); k = .5*math.sin(math.pi*min(1, t*1.15+.05))+.12*math.sin(j*1.3+t*4); P[i, j] = (math.sin(th)*(rx*jw+k), Y0-math.cos(th)*(ry*jw*.98+k+.35), Z0+z)
    return [sheet(P, False, 1)], []

if __name__ == '__main__':
    out, *names = sys.argv[sys.argv.index('--')+1:]; os.makedirs(out, exist_ok=True)
    for name in names or [k[3:] for k in globals() if k.startswith('st_')]:
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = A.stage(); clay = A.material('clay'); clay.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5
        hd = A.fuse(A.head(B, V)+[A.loft([(0, 1.2, V['shoulder']-3, 6.2, 6), (0, .9, V['neckBase'], 5.2, 5.4), (0, .2, Z0+1, 4.8, 5.2), (0, 0, Z0+6, 4.7, 5.2)], 30, 40)], .3, 5, 'head'); hd.is_holdout = True
        fr, bk = globals()['st_'+name]()
        for o in fr+bk: o.data.materials.append(clay)
        for o in bk: o.hide_render = True
        A.shot(sc, f'{out}/hair-{name}-front.png', 40)
        if bk:
            for o in bk: o.hide_render = False
            for o in fr+[hd]: o.hide_render = True
            A.shot(sc, f'{out}/hair-{name}-back.png', 40)
        print('DONE', name, flush=True)
    json.dump({'chin': A.screen((0, 0, Z0))[1]}, open(f'{out}/hair.json', 'w'))
