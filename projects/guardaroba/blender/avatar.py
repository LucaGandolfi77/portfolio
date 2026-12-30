"""Original adult avatars: bodies lofted from ring sections, fused, rendered from the front as tintable grey layers.
  Blender -b --factory-startup -P avatar.py -- OUT [body ...]     writes body-*.png (shade), body-*-id.png (parts), bodies.json
Centimetres. x to the avatar's left on screen right, z up, camera on -y.
"""
import bpy, sys, os, math, json
import numpy as np
from mathutils import Vector, Matrix
CM = .01
# Half-widths and half-depths (cm) of an adult around 170 cm; each body overrides what differs.
BASE = dict(h=170, neck=(5.4, 5.6), sh=19, chest=(14.6, 10.2), under=(13.4, 9.6), waist=(12.2, 8.6), belly=0, hip=(16.6, 10.6), thigh=8.3, knee=5.3, calf=5.3, ankle=3.3, arm=4.5, fore=3.7, wrist=2.5, bust=0, bx=6.6, trap=1.5, foot=1, jaw=1)
BODIES = {
 'aria':  dict(BASE, h=168, sh=17.6, chest=(13.6, 9.6), under=(12.4, 8.9), waist=(11.2, 8), hip=(17, 10.8), bust=5.2, arm=3.9, fore=3.2, wrist=2.25, thigh=8.4, trap=1, foot=.92, jaw=.9, neck=(4.7, 5)),
 'noor':  dict(BASE, h=160, sh=18.6, chest=(16.6, 12), under=(16, 11.6), waist=(16.2, 12), belly=2.5, hip=(21, 13.5), bust=7, bx=7.6, arm=5.4, fore=4.2, wrist=2.6, thigh=11, knee=6.6, calf=6.3, ankle=3.7, trap=1.2, foot=.92, jaw=.95, neck=(5.2, 5.5)),
 'teo':   dict(BASE, h=180, sh=22, chest=(17, 11.4), under=(15.8, 10.8), waist=(14.2, 9.6), hip=(16.4, 10.4), arm=5.2, fore=4.2, wrist=2.9, thigh=8.9, knee=5.8, calf=5.8, ankle=3.6, trap=3, foot=1.08, neck=(6.1, 6.3), jaw=1.08),
 'bruno': dict(BASE, h=174, sh=22.4, chest=(19.4, 14), under=(19.2, 14.4), waist=(19.4, 14), belly=3, hip=(19.4, 13.4), arm=6.1, fore=4.8, wrist=3.1, thigh=10.4, knee=6.5, calf=6.3, ankle=3.9, trap=2.8, foot=1.08, neck=(6.9, 7), jaw=1.12, bust=2.6, bx=8.5),
 'sasha': dict(BASE, h=173, sh=19.2, chest=(14, 9.6), under=(13, 9), waist=(12, 8.2), hip=(15.2, 9.8), arm=4.1, fore=3.4, wrist=2.4, thigh=7.6, knee=5, calf=5, bust=1.6, trap=1.7, neck=(5, 5.3), jaw=.98),
 'manichino': dict(BASE, h=172, sh=19.4, chest=(14.4, 9.8), waist=(12, 8.4), hip=(16.2, 10.4), bust=2.8, neck=(5.1, 5.3)),
}
SP = 12.5  # arm angle, degrees

def catmull(rows, n):
    a = np.array(rows, float); m = len(a); out = []
    for t in np.linspace(0, m-1, n):
        i = min(int(t), m-2); f = t-i; p0, p1, p2, p3 = a[max(i-1, 0)], a[i], a[i+1], a[min(i+2, m-1)]
        out.append(.5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f**3))
    return np.array(out)

def loft(rows, n=48, k=40, power=2.0):
    """rows: (x, y, z, rx, ry); rings perpendicular to z, or to the path for limbs."""
    r = catmull(rows, n); V, F = [], []
    for i, (x, y, z, rx, ry) in enumerate(r):
        d = r[min(i+1, n-1), :3]-r[max(i-1, 0), :3]; d = Vector(d).normalized(); d = -d if d.z > 0 else d
        X = Vector((1, 0, 0)); X = (X-d*X.dot(d)).normalized(); Y = d.cross(X)
        for j in range(k):
            a = 2*math.pi*j/k; c, s = math.cos(a), math.sin(a); e = 2/power
            V.append(Vector((x, y, z))+X*max(rx, .05)*math.copysign(abs(c)**e, c)+Y*max(ry, .05)*math.copysign(abs(s)**e, s))
    for i in range(n-1):
        for j in range(k): F.append((i*k+j, i*k+(j+1) % k, (i+1)*k+(j+1) % k, (i+1)*k+j))
    F.append(tuple(range(k))); F.append(tuple(range((n-1)*k, n*k))[::-1]); return mesh(V, F)

def ball(c, r, seg=32):
    V, F = [], []; n = seg//2
    for i in range(n+1):
        for j in range(seg): a, b = math.pi*i/n, 2*math.pi*j/seg; V.append((c[0]+r[0]*math.sin(a)*math.cos(b), c[1]+r[1]*math.sin(a)*math.sin(b), c[2]+r[2]*math.cos(a)))
    for i in range(n):
        for j in range(seg): F.append((i*seg+j, i*seg+(j+1) % seg, (i+1)*seg+(j+1) % seg, (i+1)*seg+j))
    return mesh(V, F)

def mesh(V, F):
    me = bpy.data.meshes.new('p'); me.from_pydata([tuple(v) for v in V], [], F); o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; [x.select_set(False) for x in bpy.context.selected_objects]; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.001); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o

def fuse(parts, voxel, smooth, name):
    [x.select_set(False) for x in bpy.context.selected_objects]; [p.select_set(True) for p in parts]; bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join(); o = bpy.context.object; o.name = name; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = smooth; bpy.ops.object.convert(target='MESH'); return bpy.context.object

def levels(b):
    """Heights and joints shared with the app."""
    H = b['h']; head = 22.6; top = H; chin = top-head; sh = H*.822; c = H*.47; a = math.radians(SP); L = H*.335
    S = (b['sh']-b['arm']*.72, sh-b['arm']*.75)
    P = lambda t: (S[0]+math.sin(a)*L*t, S[1]-math.cos(a)*L*t)
    return dict(top=top, chin=chin, neckBase=H*.845, shoulder=sh, armpit=H*.752, chest=H*.735, under=H*.69, waist=H*.625, hip=H*.515, crotch=c, knee=H*.285, ankle=H*.05, joint=S, elbow=P(.53), wrist=P(1), hand=P(1.32), legx=b['hip'][0]*.52, kneex=b['hip'][0]*.50+.3, anklex=b['hip'][0]*.46+1.1)

def head(b, v):
    j = b['jaw']; z0 = v['chin']; y = -1.2
    rows = [(0, y-2.6, z0-.3, 2.2*j, 2.4), (0, y-2.2, z0+.9, 4.1*j, 4.4), (0, y-1.2, z0+3.4, 5.9*j, 6.9), (0, y-.4, z0+6.6, 6.9*(j*.5+.5), 8.4), (0, y, z0+10.5, 7.3, 9.1), (0, y+.4, z0+14.5, 7.55, 9.5), (0, y+.6, z0+18, 7.0, 8.9), (0, y+.6, z0+20.6, 5.2, 6.7), (0, y+.6, z0+22.2, 2.6, 3.4), (0, y+.6, z0+22.6, .2, .3)]
    parts = [loft(rows, 60, 48, 2.15)]
    parts += [loft([(0, y-8.4, z0+12.0, .7, .6), (0, y-8.8, z0+10, .75, 1.0), (0, y-9.6, z0+8, .95, 1.4), (0, y-9.0, z0+7.2, 1.35, 1.0), (0, y-8.6, z0+6.7, .9, .6)], 24, 20)]
    parts += [ball((s*7.35, y+1.2, z0+9.6), (1.0, 1.7, 2.9)) for s in (1, -1)] + [ball((s*1.15, y-8.9, z0+7.35), (.75, .8, .62)) for s in (1, -1)]
    parts += [ball((0, y-7.4, z0+4.35), (2.25, 1.5, .62)), ball((0, y-7.3, z0+3.5), (1.9, 1.5, .72))]
    return parts

def hand(b, v, s):
    """Relaxed hand, back of the hand turned outwards, seen from the front."""
    a = math.radians(SP); w = Vector((v['wrist'][0], 0, v['wrist'][1])); d = Vector((math.sin(a)*.6, -.10, -1)).normalized(); r = b['wrist']; n = Vector((-1, 0, .1)).normalized(); f = Vector((0, -1, 0))
    k = b['wrist']/2.6; P = lambda along, fwd, inn: w+d*along*k+f*fwd*k+n*inn*k; R = lambda p, x, y: (s*p.x, p.y, p.z, x*k, y*k); out = []
    out.append(loft([R(P(-3, 0, 0), 1.9, 1.9), R(P(.6, 0, 0), 2.2, 2.5), R(P(4.5, 0, .2), 2.0, 4.0), R(P(8, 0, .5), 1.7, 4.1), R(P(10, 0, .8), 1.2, 3.6)], 24, 24))
    for i, (fw, ln, rd) in enumerate([(3.0, 6.6, .86), (1.1, 7.6, .90), (-.9, 7.0, .86), (-2.7, 5.4, .75)]):
        out.append(loft([R(P(8.4, fw, .5), rd*1.1, rd), R(P(9.6+ln*.4, fw*1.02, .95), rd*1.02, rd), R(P(9.6+ln*.75, fw*.98, 1.9), rd*.95, rd*.95), R(P(9.2+ln, fw*.92, 2.9), rd*.6, rd*.6)], 18, 16))
    out.append(loft([R(P(2, 2.6, .6), 1.3, 1.4), R(P(5, 4.6, 1.5), 1.15, 1.15), R(P(7.6, 5.4, 2.3), 1.0, 1.0), R(P(10, 5.3, 2.9), .6, .6)], 16, 16)); return out

def build(b):
    v = levels(b); H = b['h']; T = []
    n = b['neck']; cx, cy = b['chest']; hx, hy = b['hip']; wx, wy = b['waist']; ux, uy = b['under']; by = b['belly']
    T.append(loft([(0, .3, v['crotch']-3, hx*.55, hy*.6), (0, .4, v['crotch']+2, hx*.93, hy*.95), (0, .4, v['hip']+2, hx, hy), (0, .1-by*.5, (v['hip']+v['waist'])/2+1, (hx+wx)/2+by*.35, (hy+wy)/2+by*.7), (0, -by*.35, v['waist'], wx+by*.1, wy+by*.5), (0, 0, v['under'], ux, uy), (0, 0, v['chest']+1, cx, cy), (0, .4, v['armpit']+4, cx*.98, cy*.9), (0, .8, v['shoulder']-4.5, b['sh']*.93, cy*.68), (0, 1, v['shoulder']-1.2, b['sh']*.74+b['trap']*.3, cy*.56), (0, 1.2, v['shoulder']+1.6, n[0]*1.45+b['trap'], cy*.5), (0, 1.1, v['neckBase']+1.2, n[0]*1.12, n[1]*1.1)], 90, 64, 2.3))
    T.append(loft([(0, 1.2, v['shoulder']-3, n[0]*1.25, n[1]*1.15), (0, .9, v['neckBase'], n[0]*1.04, n[1]), (0, .2, v['chin']+1, n[0]*.96, n[1]*.98), (0, 0, v['chin']+6, n[0]*.95, n[1])], 30, 40))
    if b['bust']:
        q = b['bust']; T += [ball((s*b['bx'], -cy*.62-q*.25, v['chest']-1.2), (q*1.02+1.2, q*.95+1.5, q*.98+1)) for s in (1, -1)]
    legs, arms, hands, feet = [], [], [], []
    for s in (1, -1):
        X = lambda x: s*x
        legs.append(loft([(X(v['legx']*.95), .4, v['crotch']+7, b['thigh']*.98, b['thigh']*1.12), (X(v['legx']), .2, v['crotch']-2, b['thigh'], b['thigh']*1.1), (X(v['legx']+.2), 0, (v['crotch']+v['knee'])/2+2, b['thigh']*.86, b['thigh']*.96), (X(v['kneex']), -.3, v['knee']+3, b['knee']*1.1, b['knee']*1.14), (X(v['kneex']+.1), 0, v['knee']-4, b['knee']*.99, b['knee']*1.03), (X(v['kneex']+.5), 1.2, v['knee']-H*.075, b['calf']*1.02, b['calf']*1.12), (X(v['anklex']-.1), .9, H*.115, b['ankle']*1.18, b['ankle']*1.3), (X(v['anklex']), .8, v['ankle']+1, b['ankle'], b['ankle']*1.15), (X(v['anklex']), .8, 2.5, b['ankle']*1.05, b['ankle']*1.3)], 90, 40))
        J, E, W = v['joint'], v['elbow'], v['wrist']; A = b['arm']; mix = lambda p, q, t: (p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t)
        g = lambda p, y, rx, ry: (X(p[0]), y, p[1], rx, ry); m1, m2 = mix(J, E, .3), mix(E, W, .28)
        arms.append(loft([g((J[0]-.6, J[1]+A*.35), .8, A*.6, A*.65), g((J[0]-.25, J[1]-A*.1), .8, A*.97, A*1.03), g(m1, .7, A*.98, A*1.08), g(mix(J, E, .7), .6, A*.84, A*.95), g(E, .5, A*.76, A*.82), g(m2, .2, b['fore']*1.02, b['fore']*1.05), g(mix(E, W, .7), 0, b['fore']*.80, b['fore']*.86), g(W, -.1, b['wrist'], b['wrist']*1.02)], 80, 36))
        T.append(ball((X(J[0]-.35), .8, J[1]-A*.12), (A*1.0, A*1.05, A*1.0)))
        hands += hand(b, v, s)
        # feet turned out, toes towards the viewer; the camera looks slightly down so they read
        k = b['foot']; t = math.radians(24); D = Vector((s*math.sin(t), -math.cos(t), 0)); o = Vector((X(v['anklex']), .8, 0)); q = lambda f, z, rx, rz: (*(o+D*f*k)[:2], z*k, rx*k, rz*k)
        ft = [q(-5.2, 3, 1.6, 1.6), q(-4, 3.4, 2.9, 3.2), q(0, 4.2, 3.3, 4.1), q(5, 3.4, 3.6, 3.2), q(10, 2.4, 4.3, 2.2), q(14.5, 1.7, 4.5, 1.6), q(17.5, 1.4, 3.6, 1.3), q(19, 1.2, 1.4, .8)]
        r = catmull(ft, 40); V, F = [], []; Sx = Vector((math.cos(t), s*math.sin(t), 0))
        for x, y, z, rx, rz in r:
            for j in range(28): a2 = 2*math.pi*j/28; V.append(Vector((x, y, z))+Sx*rx*math.cos(a2)+Vector((0, 0, 1))*rz*math.sin(a2))
        for i in range(39):
            for j in range(28): F.append((i*28+j, i*28+(j+1) % 28, (i+1)*28+(j+1) % 28, (i+1)*28+j))
        F += [tuple(range(28)), tuple(range(39*28, 40*28))]; feet.append(mesh(V, F))
    body = fuse(T+legs+arms, .55, 34, 'body'); h2 = fuse(hands, .24, 3, 'hands'); f2 = fuse(feet, .4, 5, 'feet'); hd = fuse(head(b, v), .26, 6, 'head')
    return v, [body, h2, f2, hd]

def material(name, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if emit: nt.nodes.remove(b); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*emit, 1); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
    else: b.inputs['Base Color'].default_value = (.62, .62, .62, 1); b.inputs['Roughness'].default_value = .55; b.inputs['Specular IOR Level'].default_value = .3; b.inputs['Subsurface Weight'].default_value = 0
    return m

VIEW = (100, 200); PX = 7  # cm framed, pixels per cm; floor line 8 cm from the bottom
TILT = 7.0
def stage():
    sc = bpy.context.scene; sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = .42
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = VIEW[1]; cam.data.clip_end = 2000
    a = math.radians(TILT); piv = Vector((0, 0, VIEW[1]/2-8)); cam.location = piv+Vector((0, -600*math.cos(a), 600*math.sin(a))); cam.rotation_euler = (math.pi/2-a, 0, 0)
    for loc, e, size in (((-190, -260, 300), 1.05e6, 130), ((230, -240, 170), 2.6e5, 200), ((60, 220, 260), 6e5, 120)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 100))-o.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = VIEW[0]*PX, VIEW[1]*PX; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_percentage = int(100*float(os.environ.get('Q', 1))); return sc

def shot(sc, path, samples=48):
    sc.cycles.samples = samples; sc.cycles.use_denoising = samples > 8; sc.render.filepath = path; bpy.ops.render.render(write_still=True)

def screen(p):
    """Body centimetres (x, y depth, z) -> picture centimetres from the bottom centre."""
    a = math.radians(TILT); c = VIEW[1]/2; z = p[2]-(c-8); return [round(p[0], 2), round(c+z*math.cos(a)+p[1]*math.sin(a), 2)]

if __name__ == '__main__':
    out, *names = sys.argv[sys.argv.index('--')+1:]; os.makedirs(out, exist_ok=True)
    for name in names or list(BODIES):
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = stage(); b = BODIES[name]; v = levels(b)
        if not os.environ.get('JSON'):
            v, obs = build(b); clay = material('clay')
            for o in obs: o.data.materials.clear(); o.data.materials.append(clay)
            shot(sc, f'{out}/body-{name}.png')
        L = {}
        for k in ('top', 'chin', 'neckBase', 'shoulder', 'armpit', 'chest', 'under', 'waist', 'hip', 'crotch', 'knee', 'ankle'): L[k] = screen((0, 0, v[k]))[1]
        for k in ('joint', 'elbow', 'wrist', 'hand'): L[k] = screen((v[k][0], 0, v[k][1]))
        t = math.radians(24); L['toe'] = screen((v['anklex']+math.sin(t)*17*b['foot'], .8-math.cos(t)*17*b['foot'], 1.4)); L['heel'] = screen((v['anklex']-math.sin(t)*4*b['foot'], .8+math.cos(t)*4*b['foot'], 0)); L['ank'] = screen((v['anklex'], .8, v['ankle']))
        Z = lambda z: screen((0, 0, z))[1]; hx, wx, by = b['hip'][0], b['waist'][0], b['belly']
        L['w'] = [[Z(z), round(x, 2)] for z, x in ((v['shoulder'], b['sh']), (v['armpit'], b['chest'][0]), (v['chest'], b['chest'][0]), (v['under'], b['under'][0]), (v['waist'], wx+by*.1), ((v['hip']+v['waist'])/2+1, (hx+wx)/2+by*.35), (v['hip']+2, hx), (v['crotch']-4, hx))]
        L['legx'] = round(v['legx'], 2); L['kneex'] = round(v['kneex'], 2); L['neck'] = b['neck'][0]; L['sh'] = b['sh']; L['h'] = b['h']; L['wristR'] = b['wrist']; L['armR'] = b['arm']
        J = f'{out}/bodies.json'; D = json.load(open(J)) if os.path.exists(J) else {}; D[name] = L; json.dump(D, open(J, 'w')); print('DONE', name, flush=True)
