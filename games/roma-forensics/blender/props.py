"""Things the player holds and turns. ./bl.sh props.py [preview out.png]
Each prop is a mesh `p_<id>` that fits a unit sphere, plus an empty `d_<id>` where the telling detail is; its local +Y (glTF -Z...) is unused: the game compares the direction from the centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = {}
def prop(det): 
    def deco(fn): P[fn.__name__] = (fn, det); return fn
    return deco
R = lambda ax, d: Matrix.Rotation(math.radians(d), 3, ax)
def blade(g, x0, x1, w, t, col, spots=None, n=10):
    rows = []
    for i in range(n + 1):
        u = i / n; x = x0 + (x1 - x0) * u; k = w * (1 - max(0, (u - .72) / .28) ** 1.5) + .001; rows.append([(x, 0, k), (x, -t * (1 - u * .5), 0), (x, 0, -k), (x, t * (1 - u * .5), 0)])
    g.grid(rows, lambda r, k, p: spots(r, k, p) if spots else col, wrap=True, smooth=False)
def hilt(g, col, brass='#c79a45'):
    g.tube([(-.36, 0, 0), (-.38, 0, 0), (-.62, 0, 0), (-.78, 0, 0)], [.03, .05, .06, .048], lambda r, k, p: mix(col, '#000000', .25 * (k % 2)), seg=12); g.box((-.33, 0, 0), (.05, .1, .36), brass, bevel=.015); g.ball((-.83, 0, 0), .075, brass, seg=14); 
    for x in (-.42, -.52, -.62, -.72): g.tube([(x, 0, 0), (x + .012, 0, 0)], [.062, .062], brass, seg=12)
@prop((-.1, 0, -.9))
def dagger(g):     # the real one: ground edge, maker's mark, sticky red that has not dried
    n = lambda p: math.sin(p[0] * 31) * math.sin(p[0] * 17 + 1); blade(g, -.31, .85, .095, .022, '#b9bfc4', lambda r, k, p: '#9c1410' if p[0] > .12 + .12 * n(p) else '#c3c9ce' if k in (0, 2) else '#8f979e', 26); hilt(g, '#4a2a18'); g.ball((.62, -.012, -.105), (.05, .016, .03), '#b01812', seg=10); g.ball((.3, -.014, -.11), (.03, .012, .022), '#b01812', seg=8)
@prop((-.33, -.5, 0))
def propdagger(g):  # blunt blade that slides into the handle, spring visible at the guard
    blade(g, -.31, .82, .09, .03, '#a9adb0', lambda r, k, p: '#8f1d16' if p[0] > .45 and (r + k) % 3 else '#b1b5b7', 16); hilt(g, '#5a3a24'); g.box((-.3, 0, 0), (.02, .075, .22), '#15120f'); pts = [(-.29 + .13 * i / 60, .05 * math.cos(i * .75), .05 * math.sin(i * .75) * 2) for i in range(61)]; g.tube(pts, [.007] * 61, '#d8dde0', seg=5)
@prop((.1, 1, .1))
def tunic(g):       # torso-shaped cloth: small tear on the front, wide ragged one on the back, with splinters
    rows = []
    for i in range(22):
        z = -.85 + 1.6 * i / 21; w = .42 + .1 * smooth(.2, -.8, z) - .1 * smooth(.45, .75, z); d = .24 + .06 * smooth(.2, -.8, z); rows.append([((w + .018 * math.sin(a * 7 + z * 5)) * math.cos(a), (d + .018 * math.sin(a * 9 - z * 4)) * math.sin(a), z + .02 * math.sin(a * 5)) for a in [2 * math.pi * k / 40 for k in range(40)]])
    def col(r, k, p):
        f, b = (Vector(p) - Vector((.2, -.24, .35))).length, (Vector(p) - Vector((.1, .25, .3))).length; c = mix('#e6dcc4', '#cbbf9f', .5 + .5 * math.sin(k * 1.3)); c = mix(c, '#6b1a14', .9 * smooth(.2, .06, f)); return mix(c, '#5a1610', .95 * smooth(.32, .1, b))
    g.grid(rows, col, wrap=True)
    for s in (-1, 1):
        A = [(s * .3, 0, .62), (s * .46, 0, .5), (s * .56, 0, .3)]; g.tube(A, [(.14, .2), (.15, .19), (.16, .2)], '#d8cdb2', seg=14, cap=(True, False))
    g.tube([(-.42, 0, -.12), (.42, 0, -.12)], [.02, .02], '#7a4a26', seg=6) if False else None
    for i in range(9): a = i * .7; g.box((.1 + .09 * math.cos(a) * (1 + .3 * math.sin(i * 3)), .262, .3 + .11 * math.sin(a)), (.012, .05, .09), '#d8a45f' if i % 2 else '#e9d9b4', rot=R('Y', i * 47) @ R('X', 25))
    g.ball((.1, .24, .3), (.07, .03, .085), '#1c0a08', seg=9)
@prop((.55, 0, .9))
def plank(g):       # old and new side by side
    for i in range(3):
        c = '#e2b878' if i == 1 else '#857a6a'; y = -.36 + .36 * i; rows = [[(-.95 + 1.9 * u, y - .165, z) for u in np.linspace(0, 1, 16)] for z in (.05,)] 
        g.box((0.02 * (i - 1), y, 0), (1.9, .33, .1), c, bevel=.012)
        for k in range(7): g.box((.1 * math.sin(k * 3 + i), y - .14 + .045 * k, .0505), (1.5 - .1 * k % .4, .006, .002), mix(c, '#000000', .3))
        for x in (-.75, .75):
            for d in (-.06, .06): g.ball((x, y + d, .055), (.022, .022, .01), '#dfe5e9' if i == 1 else '#6a3a22', seg=10)
    g.ball((.55, .02, .052), (.05, .035, .004), '#6b1a14', seg=10)
def _lum(g, glass, wax, burnt=False):
    prof = [(.0, -.8), (.3, -.8), (.36, -.7), (.35, -.2), (.42, .3)]; g.grid([[(r * math.cos(a), r * math.sin(a), z) for a in [2 * math.pi * k / 24 for k in range(24)]] for r, z in prof], lambda r, k, p: mix(glass, '#ffffff', .12 * (k % 6 == 0)) if not burnt or (k * 7 + r * 3) % 5 else '#17110f', wrap=True)
    g.grid([[(r * math.cos(a), r * math.sin(a), z) for a in [2 * math.pi * k / 24 for k in range(24)]] for r, z in ((.42, .3), (.46, .36), (.38, .42), (.3, .5), (.12, .62), (0, .66))], '#b08a40' if not burnt else '#3a3026', wrap=True); g.tube([(-.05, 0, .66), (-.05, 0, .74), (.05, 0, .74), (.05, 0, .66)], [.014] * 4, '#8f6a28', seg=6)
    # underneath: a lamp socket, two screws, a stub of flex
    g.grid([[(r * math.cos(a), r * math.sin(a), z) for a in [2 * math.pi * k / 24 for k in range(24)]] for r, z in ((.3, -.8), (.2, -.78), (.18, -.7), (0, -.7))], ['#8f6a28', '#5a4a30', '#1c1814', '#1c1814'][0], wrap=True, flip=True)
    g.tube([(0, 0, -.68), (0, 0, -.84)], [.13, .13], '#e9e2d0' if not burnt else '#8a7a68', seg=16); g.tube([(0, 0, -.8), (0, 0, -.86)], [.07, .07], '#c9a24a', seg=14)
    for s in (-1, 1): g.ball((s * .1, 0, -.845), .02, '#d8dde0', seg=8)
    g.tube([(.12, .02, -.8), (.3, .1, -.86), (.42, .3, -.84), (.36, .5, -.8)], [.022] * 4, '#23201c', seg=7); g.tube([(.36, .5, -.8), (.33, .56, -.79)], [.01, .01], '#c97a3a', seg=6)
    for i, (x, z) in enumerate(((-.12, .05), (-.04, .02), (.06, .04), (.14, 0))): g.box((x, -.385 - .02 * z, z - .1), (.018, .006, .12), '#6fb0d0' if not burnt else '#4a5a60', rot=R('Y', 12 * (i - 1)))
@prop((0, 0, -1))
def lumino(g): _lum(g, '#b81c16', '#efe4cc')
@prop((0, 0, -1))
def lumino_b(g): _lum(g, '#6a1410', '#5a4a3a', True)
@prop((.35, -.6, .3))
def shard(g):       # sugar glass: thick, faintly yellow, rounded edges, a bitten corner that has begun to melt
    o = [(-.8, -.5), (-.2, -.72), (.55, -.6), (.85, -.05), (.5, .3), (.62, .68), (.05, .8), (-.5, .42)]; m = 5; pts = []
    for (a, b), (c, d) in zip(o, o[1:] + o[:1]):
        for i in range(m): pts.append((a + (c - a) * i / m, b + (d - b) * i / m))
    t = .055; rows = [[(x * k, y, z * k) for x, z in pts] for k, y in ((.97, -t), (1, -t * .4), (1, t * .4), (.97, t))]; cc = '#dfe0b6'; ids = g.grid(rows, lambda r, k, p: mix(cc, '#ffffff', .4 if r in (1, 2) else 0), wrap=True); g.fan(ids[0], (0, -t, 0), cc, flip=True); g.fan(ids[-1], (0, t, 0), cc)
    for x, z, r in ((.35, .32, .06), (.42, .24, .035), (-.2, .1, .02), (-.35, -.2, .025), (.1, -.35, .02), (.3, -.2, .015), (.0, .45, .02)): g.ball((x, -t - .002, z), (r, .014, r), '#f7f6df', seg=10)
@prop((0, 0, -1))
def strass(g):      # paste stone: foil on the back, chipped girdle
    n = 16; ring = lambda r, z, o=0: [(r * math.cos(2 * math.pi * (k + o) / n), r * math.sin(2 * math.pi * (k + o) / n), z) for k in range(n)]
    g.grid([ring(.45, .38), ring(.62, .3, .5), ring(.8, .1), ring(.82, .04)], lambda r, k, p: ['#eef4f8', '#c4d2dc', '#dce8f0'][(k + r) % 3], wrap=True, smooth=False); g.fan([g.vert(p, '#f4f8fa') for p in ring(.45, .38)], (0, 0, .38), '#f4f8fa')
    g.grid([ring(.82, .04), ring(.42, -.32, .5), ring(.03, -.66)], lambda r, k, p: '#9a8a4a' if k in (3, 4, 9) else ['#c8c4b4', '#aaa694'][k % 2], wrap=True, smooth=False, flip=False); g.ball((.7, .3, .07), (.09, .08, .05), '#8f8a80', seg=7)
@prop((.12, -.9, .1))
def mirror(g):      # hand mirror from the dressing-table scene, with a fine white scratch
    g.grid([[(r * .46 * math.cos(a), y, r * .56 * math.sin(a) + .28) for a in [2 * math.pi * k / 40 for k in range(40)]] for r, y in ((0, .06), (.7, .07), (1.05, .04), (1.12, 0), (1.05, -.04), (.94, -.05), (.92, -.03))], '#c79a45', wrap=True)
    g.grid([[(r * .43 * math.cos(a), -.034, r * .53 * math.sin(a) + .28) for a in [2 * math.pi * k / 40 for k in range(40)]] for r in (0, .5, 1)], lambda r, k, p: mix('#8fb0b8', '#eaf2f2', smooth(-.5, .6, p[0] + p[2] * .7)), wrap=True, flip=True)
    g.tube([(0, 0, -.26), (0, 0, -.4), (0, 0, -.7), (0, 0, -.95)], [(.07, .04), (.05, .04), (.065, .045), (.04, .035)], '#c79a45', seg=12); g.ball((0, 0, -.96), .06, '#c79a45')
    for i in range(14): t = i / 13; g.box((-.08 + .3 * t, -.0365, .12 + .3 * t + .03 * math.sin(t * 5)), (.03, .003, .007 + .006 * math.sin(t * 3)), '#ffffff', rot=R('Y', -46 - 12 * math.cos(t * 5)))
    for k in range(24): a = 2 * math.pi * k / 24; g.ball((.5 * math.cos(a), 0, .61 * math.sin(a) + .28), .035, '#d9b25a', seg=7, rings=5)
@prop((0, .25, -1))
def lighter(g):     # initials on the front, a smear of make-up under the base
    g.box((0, 0, -.2), (.7, .24, 1.0), '#b9bdc0', bevel=.05); g.box((0, 0, .52), (.7, .24, .4), '#c6cacd', bevel=.05); g.box((0, 0, .31), (.66, .2, .03), '#3a3c3e'); g.tube([(-.36, .05, .29), (-.36, .05, .33)], [.03, .03], '#8a8e90', seg=8)
    for x in (-.14, -.13): pass
    for a, b in (((-.17, -.32), (-.17, -.02)), ((-.17, -.32), (-.02, -.32)), ((.05, -.02), (.25, -.02)), ((.15, -.02), (.15, -.32))): m = ((a[0] + b[0]) / 2, -.125, (a[1] + b[1]) / 2); g.box(m, (max(.03, abs(a[0] - b[0])), .008, max(.03, abs(a[1] - b[1]))), '#4a4d50')
    for i in range(7): g.box((-.27 + .09 * i, -.122, -.6), (.05, .004, .02), '#8f9396')
    g.ball((.05, .02, -.7), (.24, .09, .014), '#b8703f', seg=16); g.ball((-.1, -.03, -.702), (.12, .05, .012), '#c98350', seg=12)
@prop((-1, 0, 0))
def shell(g):       # .45 case: the dent of the firing pin is on the base
    n = 26; ring = lambda r, x: [(x, r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]; b = '#c99a3f'
    g.grid([ring(.0, -.8), ring(.1, -.8), ring(.11, -.795), ring(.2, -.795), ring(.21, -.8), ring(.36, -.8), ring(.38, -.78), ring(.38, -.74), ring(.33, -.71), ring(.33, .8), ring(.29, .8), ring(.28, .2), ring(0, .1)], lambda r, k, p: ['#b5803a', '#b5803a', '#4a3418', '#c47a3f', '#4a3418', b, b, b, '#7a5a24', b, '#5a4018', '#1c140c', '#1c140c'][r], wrap=True)
    g.ball((-.795, .03, .02), (.03, .055, .05), '#2a1c0c', seg=12)
    for k in range(16): a = 2 * math.pi * k / 16; g.box((-.803, .285 * math.cos(a), .285 * math.sin(a)), (.006, .03, .012), '#8a6424', rot=R('X', math.degrees(a)))
@prop((.15, -1, .1))
def pane(g):        # window with a bullet hole that is only wax
    for x in (-.8, .8): g.box((x, 0, 0), (.13, .14, 1.8), '#5e3c24', bevel=.02)
    for z in (-.84, .84): g.box((0, 0, z), (1.7, .13, .13), '#5e3c24', bevel=.02)
    g.grid([[(x, 0, z) for x in np.linspace(-.74, .74, 9)] for z in np.linspace(-.78, .78, 9)], lambda r, k, p: mix('#4f6a78', '#a9c0c8', smooth(-1, 1, p[0] * .6 + p[2])), smooth=False); g.grid([[(x, .012, z) for x in np.linspace(-.74, .74, 3)] for z in np.linspace(-.78, .78, 3)], '#3a4e5a', flip=True)
    c = Vector((.15, -.012, .1)); g.ball(c, (.05, .012, .05), '#1a1c1e', seg=12); g.ball(c + Vector((0, .003, 0)), (.1, .008, .1), '#e9e6da', seg=14)
    for k in range(11):
        a = k * .571 + .2 * math.sin(k * 5); L = .2 + .12 * math.sin(k * 3.1) ** 2; d = Vector((math.cos(a), 0, math.sin(a))); g.box(c + d * (.06 + L / 2), (L, .006, .014), '#e4e2d6', rot=R('Y', -math.degrees(a)))
    g.ball(c + Vector((.17, -.004, -.12)), (.13, .004, .035), '#b9c4c6', rot=R('Y', 35), seg=12)
@prop((0, -1, 0))
def tape(g):        # sound reel
    n = 40; ring = lambda r, y: [(r * math.cos(2 * math.pi * k / n), y, r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for y in (-.07, .07): g.grid([ring(.14, y - .012), ring(.9, y - .012), ring(.9, y + .012), ring(.14, y + .012)], lambda r, k, p: '#c9c4b4' if k % 13 > 2 or r in (0, 3) and False else '#8f8a7c', wrap=True)
    g.grid([ring(.3, -.055), ring(.74, -.055), ring(.74, .055), ring(.3, .055)], '#5a3420', wrap=True); g.grid([ring(.14, -.085), ring(.14, .085)], '#2a2622', wrap=True)
    for k in range(3): a = k * 2.094 + .5; g.ball((.55 * math.cos(a), -.083, .55 * math.sin(a)), (.13, .004, .13), '#3a2416', seg=14)
    g.box((0, -.088, .36), (.5, .006, .16), '#efe6d0'); 
    for i in range(3): g.box((-.02, -.092, .4 - .04 * i), (.4 - .08 * i, .003, .01), '#2a4a7a')
@prop((.05, -.3, .9))
def chain(g):       # one side black with soot, the other clean, where it lay against the door
    for i in range(5):
        x = -.72 + .36 * i; f = i % 2; pts = [Vector((x + .25 * math.cos(a), 0, .13 * math.sin(a))) for a in [2 * math.pi * k / 18 for k in range(19)]]
        if f: pts = [Vector((p.x, p.z, 0)) for p in pts]
        g.tube(pts, [.045] * 19, lambda r, k, p: mix('#8f9498', '#171412', smooth(.02, -.03, p[1] - .02 * f)), seg=9, cap=(False, False))
    g.box((.05, -.02, -.3), (.42, .16, .4), '#9a7a3a', bevel=.03); g.tube([(-.08, 0, -.1), (-.08, 0, .04), (.0, 0, .12), (.1, 0, .12), (.18, 0, .04), (.18, 0, -.1)], [.03] * 6, '#a9aeb2', seg=8); g.ball((.05, -.1, -.32), (.03, .01, .05), '#15110d', seg=8)
@prop((0, -1, 0))
def can(g):         # film can with the hand-written label
    n = 40; ring = lambda r, y: [(r * math.cos(2 * math.pi * k / n), y, r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    g.grid([ring(0, -.1), ring(.8, -.1), ring(.86, -.09), ring(.88, -.02), ring(.88, .0), ring(.85, .0), ring(.85, .1), ring(0, .1)], lambda r, k, p: mix('#8f8a7a', '#6a4a2a', .7 * max(0, math.sin(k * 1.7 + r * 2)) ** 3), wrap=True); g.grid([ring(.6, -.101), ring(.62, -.106), ring(.64, -.101)], '#5a5648', wrap=True)
    g.box((0, -.105, .05), (.8, .006, .42), '#e6dabc'); g.box((0, -.11, .17), (.62, .003, .05), '#23201c'); g.box((-.05, -.11, .04), (.5, .003, .025), '#7a1f1a'); g.box((-.12, -.11, -.05), (.36, .003, .02), '#23201c')

def build(i):
    fn, det = P[i]; g = Geo(); fn(g); o = g.mesh('p_' + i, ao=30, ao_dist=.5); o.data.materials.append(vc_material()); e = bpy.data.objects.new('d_' + i, None); bpy.context.scene.collection.objects.link(e); d = Vector(det).normalized(); e.location = d; e['dir'] = [d.x, d.z, -d.y]; return o, e
if __name__ == '__main__':
    a = args(); sc = reset()
    if a and a[0] == 'preview':
        n = 0
        for i in P:
            for flip in (0, 1):
                o, e = build(i); d = Vector(P[i][1]).normalized(); x, y = n % 8 * 2.2, -(n // 8) * 2.2; ax = Vector((0, 0, 1)); o.location = (x, 0, y)
                if flip: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.rotation_difference(Vector((.1, -1, .15)).normalized())
                else: o.rotation_euler = (math.radians(15), 0, math.radians(20))
                n += 1
        c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); c.data.type = 'ORTHO'; c.data.ortho_scale = 17.6; c.location = (7.7, -20, -3.3); c.rotation_euler = (math.pi / 2, 0, 0); sc.camera = c
        for loc, e in (((-3, -5, 5), 3.5), ((6, -2, 2), 1.2)): l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e; sc.collection.objects.link(l); l.rotation_euler = Vector(loc).to_track_quat('Z', 'Y').to_euler()
        sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.2, .22, .24, 1); sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 1500, 750; sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
    else:
        for i in P: build(i)
        export(os.path.join(RAW, 'props.glb'))
