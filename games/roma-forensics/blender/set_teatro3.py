"""Case 4: Stage 3, shut since the fire of 1954. Charred timber, a broken roof, and forty electric votive lights."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear import *
begin(); rng = np.random.default_rng(54)
char = mat('char', '#2c2622', '#120f0d', 7, 6, contrast=(.3, .7), bump=.3); ash = mat('ash', '#6a645c', '#3d3833', 1.4, 8); brick = mat('brick', '#a06a50', '#6a4030', 3, 7, kind='brick', size=(.34, .12), mortar=.012, mortarc=(.3, .26, .22)); plast = mat('plast', '#b3a68c', '#6e6452', 1.3, 8, contrast=(.35, .6)); soot = mat('sootw', '#5a5046', '#1e1916', 1.1, 8, contrast=(.35, .62)); boards = mat('sboards', '#a08a70', '#6a5846', 5, kind='planks', size=(2, .18), mortar=.008, mortarc=(.12, .1, .09)); grey = mat('sgrey', '#8a8a84', '#5e5e58', 5); paint = mat('paint', '#7f8f9a', '#4e5a62', 2, 7); gold = BRASS(); rust = mat('rust', '#8a5434', '#4e3022', 6, 6); black = BLACK(); wood = WD()
# --- A: the stage, seen from the great door ---
dens(.6); sheet(boards, [[(x, y, .015 * math.sin(x * 3 + y * 2)) for x in np.linspace(-4.6, 4.6, 8)] for y in np.linspace(-8, 6.4, 12)], d=.8)
for s in (-1, 1): box(brick, (.12, 14.6, 6), (s * 4.6, -.8, 3), d=.4); [box(plast, (.34, .5, 6), (s * 4.45, y, 3), d=.35) for y in (-6, -2, 2, 6)]
box(soot, (9.4, .12, 6.4), (0, 6.3, 3.2), d=.45); box(brick, (9.4, .12, 6), (0, -8.2, 3), d=.2)
for y in (-6.2, -3.4, -.6, 2.2, 5.0):   # trusses, two of them down
    if y in (-.6,): beam(char, (-4.5, y, 5.7), (.8, y + .3, 3.2), .16, .22); beam(char, (4.5, y, 5.7), (1.9, y, 5.6), .16, .22); continue
    beam(char, (-4.6, y, 5.6), (4.6, y, 5.6), .15, .2); 
    for x in (-3, -1, 1, 3): beam(char, (x, y, 5.6), (x + .9, y, 6.3), .08, d=.4)
    beam(char, (-4.6, y, 6.3), (4.6, y, 6.3), .12, d=.4)
for i in range(15):
    x = -4.2 + i * .6
    for y0, y1 in ((-8, -2.4), (2.4, 6.3)):
        if rng.uniform() > .16: box(char, (.56, y1 - y0, .04), (x, (y0 + y1) / 2 + rng.uniform(-.4, .4), 6.42), (0, rng.uniform(-3, 3), 0), d=.35)
beam(char, (-2.9, -1.6, 0), (-1.0, .6, 1.9), .13, .17); beam(char, (2.7, -2.6, 0), (3.9, .2, 2.7), .12, .16); beam(char, (-3.6, 1.2, .08), (-1.2, 2.0, .1), .15); beam(char, (2.0, .8, .08), (3.8, 1.6, .12), .14)
def flat(x, y, rz, w, h, m, seed):   # burnt scenery flat: ragged top, bare battens
    r = np.random.default_rng(seed); n = count(); pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 - w * i / 9, h * (.55 + .45 * r.uniform()) * (1 - .25 * abs(i / 9 - .5))) for i in range(10)]; prism(m, pts, .03, (0, 0, 0), d=.7)
    for bx in (-w / 2 + .05, 0, w / 2 - .05): box(char, (.07, .05, h * r.uniform(.75, 1.05)), (bx, .05, h * .45))
    group_from(n, (x, y, 0), rz)
flat(-3.0, 3.6, 28, 2.2, 3.6, paint, 1); flat(3.0, 3.5, -30, 2.3, 3.9, paint, 2); flat(-3.6, -.6, 62, 1.8, 3.0, plast, 3); flat(3.7, -1.2, -66, 1.7, 2.6, plast, 4)
# altar: five steps up to a painted niche, votive lights on every step
ax, ay = 0, 4.3; dens(1.0); st = mat('altar', '#7d7264', '#3a322b', 2, 7)
for i in range(5): box(st, (3.0 - i * .22, 1.6 - i * .3, .24), (ax, ay + .8 - (1.6 - i * .3) / 2 + .0, .12 + i * .24), d=1.15)
box(st, (1.9, .2, 2.6), (ax, ay + .95, 2.4), d=.8); prism(black, [(-.5, 0), (.5, 0), (.5, 1.2)] + [(.5 * math.cos(math.radians(a)), 1.2 + .5 * math.sin(math.radians(a))) for a in range(20, 180, 20)] + [(-.5, 1.2)], .02, (ax, ay + .84, 1.35)); rob = mat('statue', '#8a8f94', '#4a4c4e', 4)
lathe(rob, [(.0, 0), (.19, .0), (.16, .4), (.13, .75), (.15, .85), (.07, .93), (.06, .97), (.08, 1.05), (.07, 1.13), (0, 1.17)], (ax, ay + .72, 1.34), 14)
on, off = [], []
for i in range(5):
    y = ay + .8 - (1.6 - i * .3) + .1; k = 9 - i
    for j in range(k):
        x = ax + (j - (k - 1) / 2) * .3 + rng.uniform(-.03, .03); (on if (i * 7 + j * 3) % 4 == 0 else off).append((x, y, .24 + i * .24))
dl = mat('lumdead', '#5a1a14', '#26100c', 14); em = mat('em_scena_lum', '#ff3a1c', kind='flat', emit=5)
for q in off + on:
    lathe(em if q in on else dl, [(0, 0), (.034, 0), (.036, .05), (.04, .09)], q, 8, d=1.6); lathe(gold if q in on else char, [(.042, .09), (.036, .106), (.02, .122), (0, .126)], q, 8, d=1.6)
for q in on: lamp('scena', 'POINT', (q[0], q[1] - .09, q[2] + .08), 2.4, '#ff5a2a', size=.03)
cable(black, [(-1.3, ay - .75, .02), (-.6, ay - .95, .02), (.3, ay - .9, .02), (1.2, ay - 1.1, .02), (2.6, ay - 1.6, .02), (4.3, ay - 2.2, .02)], .014, .8)
fl = mat('flowers', '#e8dcc0', '#c9b48a', 18); [lathe(fl, [(0, 0), (.03, .012), (.036, .03), (0, .034)], (.62 + .05 * math.cos(a), ay - .98 + .05 * math.sin(a * 2), .05 + .02 * (i % 3)), 7, d=2) for i, a in enumerate(np.linspace(0, 6, 8))]; [rod(mat('stem', '#4a6a3a', kind='flat'), (.62, ay - .98, .05), (.82 + .02 * i, ay - 1.2 + .03 * i, .02), .005, 4, 2) for i in range(4)]
rod(mat('bluech', '#4a8ab8', kind='flat'), (-.78, ay - 1.0, .022), (-.7, ay - .97, .022), .012, 6, 4); lathe(black, [(.03, 0), (.055, 0), (.055, .022), (.03, .022), (.03, 0)], (-.6, ay - 1.02, .01), 14, d=3)
camera((-1.55, -4.6, 0), 200); lathe(grey, [(0, .01), (.09, .01), (.12, .05), (.105, .05), (.08, .02), (0, .02)], (1.0, -5.0, 0), 14, d=1.6)
# --- B: the film store, to the left ---
bx = -8; dens(.8); sheet(ash, [[(x, y, 0) for x in (bx - 1.7, bx, bx + 1.7)] for y in (-5, -1, 2.2)], d=.8); cone = mat('conewall', '#b3a68c', '#8a7d66', 1.3, 8, contrast=(.35, .6)); box(cone, (3.5, .1, 3.2), (bx, 2.2, 1.6), d=1.25); box(brick, (.1, 7.3, 3.2), (bx - 1.7, -1.4, 1.6), d=.5); box(brick, (.1, 7.3, 3.2), (bx + 1.7, -1.4, 1.6), d=.5); box(char, (3.5, 7.3, .1), (bx, -1.4, 3.2), d=.3); box(brick, (3.5, .1, 3.2), (bx, -5.1, 1.6), d=.2)
# the soot cone, vertex by vertex: narrow at the bins, wide at the ceiling
ox = bx + .42
def soften(m, ox, z0=.6, top=3.1):   # darken a wall material inside a V that starts at (ox, z0)
    nt = m.node_tree; N, L = nt.nodes, nt.links; M = lambda op, a, b=0: (lambda n: ([L.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b))], setattr(n, 'operation', op), n.outputs[0])[2])(N.new('ShaderNodeMath'))
    g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sp.inputs[0]); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.5; nz.inputs['Detail'].default_value = 6; L.new(g.outputs['Position'], nz.inputs['Vector'])
    h = M('MAXIMUM', M('DIVIDE', M('SUBTRACT', sp.outputs[2], z0), top - z0), 0); w = M('ADD', M('MULTIPLY', M('POWER', h, 1.25), 1.15), .2); d = M('DIVIDE', M('ABSOLUTE', M('SUBTRACT', sp.outputs[0], ox)), w); d = M('ADD', d, M('MULTIPLY', M('SUBTRACT', nz.outputs[0], .5), .5))
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .3, (.055, .045, .038, 1); e[1].position, e[1].color = 1.12, (1, 1, 1, 1); L.new(M('ADD', d, M('MULTIPLY', M('LESS_THAN', sp.outputs[2], z0 - .02), 9)), r.inputs[0])
    b = N['Principled BSDF']; old = b.inputs['Base Color'].links[0].from_socket; x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(old, x.inputs[6]); L.new(r.outputs[0], x.inputs[7]); L.new(x.outputs[2], b.inputs['Base Color'])
soften(cone, ox)
for i, x in enumerate((bx + .2, bx + .68)): box(rust, (.42, .5, .62), (x, 1.82, .31), (0, 0, -4 + i * 7), d=1.4); box(black, (.36, .44, .01), (x, 1.82, .625), (0, 0, -4 + i * 7))
[cable(mat('burntfilm', '#1a1512', '#3a2a1e', 12), [(bx + .3 + .1 * k, 1.75, .6), (bx + .36 + .12 * k, 1.5, .62 - .05 * k), (bx + .25 + .16 * k, 1.42, .3), (bx + .4 + .2 * k, 1.3, .02), (bx + .1 + .3 * k, 1.05, .02)], .014, 1) for k in range(3)]
for z in (.5, 1.1, 1.7): box(rust, (1.0, .36, .04), (bx - .95, 1.92, z), d=1.2)
for x in (bx - 1.42, bx - .48): box(rust, (.04, .36, 1.9), (x, 1.92, .95), d=.8)
for z, xs in ((.52, (-1.25, -.95, -.67)), (1.12, (-1.22, -.92)), (1.72, (-1.1,))): [([cyl(mat('canm', '#8f8a7a', '#5e5a4e', 10), .135, .035, (bx + x, 1.9, z + .02 + .038 * q), d=1.3, seg=16) for q in range(2 + int(abs(x) * 7) % 3)]) for x in xs]
cyl(mat('canm', '#8f8a7a'), .15, .04, (bx - .62, 1.1, .02), d=2, seg=18); box(PAPER(), (.16, .1, .004), (bx - .62, 1.08, .043), (0, 0, 14), d=3)
lathe(mat('brown', '#6a3a1a', '#4a2610', 8), [(0, 0), (.075, 0), (.08, .2), (.03, .27), (.03, .32), (0, .32)], (bx - .1, 1.72, .0), 12, d=2); box(PAPER(), (.09, .004, .1), (bx - .1, 1.638, .1), d=3)
# --- C: the emergency exit, to the right ---
cx = 8; sheet(ash, [[(x, y, 0) for x in (cx - 1.7, cx, cx + 1.7)] for y in (-5, -1, 2.2)], d=.8); box(brick, (.1, 7.3, 3.4), (cx - 1.7, -1.4, 1.7), d=.5); box(brick, (.1, 7.3, 3.4), (cx + 1.7, -1.4, 1.7), d=.5); box(char, (3.5, 7.3, .1), (cx, -1.4, 3.4), d=.3); box(brick, (3.5, .1, 3.4), (cx, -5.1, 1.7), d=.2)
for s in (-1, 1): box(soot, (.75, .12, 3.4), (cx + s * 1.36, 2.2, 1.7), d=1.0)
box(soot, (2.0, .12, .95), (cx, 2.2, 2.9), d=1.0); dr = mat('door', '#3a2f28', '#17120f', 1.8, 8)
for s in (-1, 1): box(dr, (.97, .07, 2.4), (cx + s * .495, 2.2, 1.2), d=1.6); box(rust, (.06, .05, .34), (cx + s * .16, 2.14, 1.2), d=2); [box(rust, (.9, .03, .06), (cx + s * .495, 2.155, z), d=1.4) for z in (.4, 2.0)]
cl = mat('cleanm', '#a07e58', '#8a6a48', 8)
for i in range(-4, 5): t = [(cx + i * .1 + (.066 if i % 2 else .07) * math.cos(a), 2.155, 1.2 - .012 * (16 - i * i) * .5 + (.018 if i % 2 else .036) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 10)]; g_ = Geo(); g_.tube(t, [.009] * 10, '#fff', seg=4, cap=(False, False)); me = bpy.data.meshes.new('cm'); me.from_pydata(g_.v, [], g_.f); o = bpy.data.objects.new('cm', me); bpy.context.scene.collection.objects.link(o); me.materials.append(cl); o['dens'] = 3; o['static'] = 1
box(mat('exitsign', '#5a7a5e', '#2f4634', 5), (.9, .04, .2), (cx, 2.12, 2.66), d=1.6); [box(mat('exl', '#d8d4c4', kind='flat'), (.07, .02, .1), (cx - .32 + i * .11, 2.095, 2.66), d=2) for i in range(6)]
box(rust, (.5, .32, .3), (cx - .75, 1.3, .15), (0, 0, 12), d=1.5); box(black, (.44, .26, .01), (cx - .75, 1.3, .302), (0, 0, 12))
for i in range(9): a = i * .75; cyl(STEEL(), .034, .014, (cx - .75 + .13 * math.cos(a), 1.3 + .07 * math.sin(a), .32), (70 * (i % 2), 0, i * 40), d=3, seg=8)
box(gold, (.09, .035, .1), (cx - .6, 1.2, .35), (20, 0, 20), d=3); chair((cx + .95, .6, 0), -150, dr)
# --- D: the switch room ---
sx = 14; sheet(ash, [[(x, y, 0) for x in (sx - 1.6, sx, sx + 1.6)] for y in (-4.6, -1, 1.8)], d=.7); box(plast, (3.3, .1, 3.0), (sx, 1.8, 1.5), d=1.1); box(plast, (.1, 6.5, 3), (sx - 1.6, -1.4, 1.5), d=.5); box(plast, (.1, 6.5, 3), (sx + 1.6, -1.4, 1.5), d=.5); box(char, (3.3, 6.5, .1), (sx, -1.4, 3.0), d=.3); box(plast, (3.3, .1, 3), (sx, -4.7, 1.5), d=.2)
mar = mat('slab', '#8a8f90', '#5a6062', 4); box(mar, (1.25, .06, .95), (sx - .1, 1.72, 1.72), d=1.6); box(rust, (1.35, .05, 1.05), (sx - .1, 1.75, 1.72))
for i in range(4):
    x = sx - .52 + i * .28; [box(gold, (.05, .05, .05), (x, 1.68, z), d=2.4) for z in (1.42, 1.78)]; beam(gold, (x - .015, 1.665, 1.44), (x - .015, 1.52 if i else 1.5, 1.24), .02, .014, d=2.4); beam(gold, (x + .015, 1.665, 1.44), (x + .015, 1.52, 1.24), .02, .014, d=2.4); box(black, (.08, .03, .03), (x, 1.51, 1.22), d=2.4)
[cyl(mat('gauge', '#ddd4bc', kind='flat'), .085, .03, (sx - .4 + i * .32, 1.68, 2.05), (90, 0, 0), d=2.4, seg=18) for i in range(3)]; [rod(black, (sx - .4 + i * .32, 1.66, 2.02), (sx - .45 + i * .32, 1.66, 2.07), .005, 4, 2) for i in range(3)]
cyl(black, .17, .05, (sx + .72, 1.72, 2.15), (90, 0, 0), d=2, seg=22); cyl(mat('gauge', '#ddd4bc'), .15, .02, (sx + .72, 1.69, 2.15), (90, 0, 0), d=2.4, seg=22); hand = lambda deg, L: rod(black, (sx + .72, 1.675, 2.15), (sx + .72 + L * math.sin(math.radians(deg)), 1.675, 2.15 + L * math.cos(math.radians(deg))), .007, 5, 3); hand(341, .075); hand(132, .12)
table((sx, 1.05, 0), (1.5, .6, .78), 0, wood); box(PAPER(), (.22, .3, .008), (sx - .45, 1.0, .785), (0, 0, 9), d=3); box(PAPER(), (.21, .29, .008), (sx - .02, 1.04, .785), (0, 0, -7), d=3); box(mat('folder', '#a5703a', '#8a5a2c', 9), (.3, .36, .012), (sx + .42, 1.04, .79), (0, 0, 6), d=2.4); box(mat('photo', '#cfcac0', '#5a5650', 16), (.18, .13, .006), (sx + .4, .98, .8), (0, 0, 14), d=3)
rod(IRON(), (sx - .66, 1.2, .78), (sx - .66, 1.2, 1.12), .012); lathe(mat('lampg', '#2f5a4a', '#1f4034', 9), [(.02, .1), (.05, .1), (.13, 0), (.125, 0)], (sx - .62, 1.12, 1.1), 14, d=1.5); lathe(mat('em_both_dl', '#ffe0a0', kind='flat', emit=9), [(0, -.02), (.03, 0), (.02, .03), (0, .04)], (sx - .62, 1.12, 1.11), 8)
sky('#0f1c36', '#263f66', '#4f6680', sun=(-.4, -.2, .8), glow='#c8d6ea')
# --- light: moon through the roof, red votive glow; working light on a stand ---
lamp('scena', 'SUN', (-3, -3.5, 9), 1.5, '#9dbcf0', (0, .6, 0), .02); lamp('scena', 'AREA', (0, -.2, 6.0), 300, '#7fa4e0', (0, 1.6, 0), 3.0); lamp('scena', 'SPOT', (0, -7.6, 4.2), 650, '#8fb0e4', (0, 0, 0), .8, 95); lamp('scena', 'AREA', (bx, -.5, 3.0), 70, '#86a8e0', (bx, 1.6, .8), 1.0); lamp('scena', 'AREA', (cx, -.3, 3.1), 75, '#86a8e0', (cx, 1.9, 1.0), 1.0); lamp('scena', 'POINT', (bx - .3, .4, 1.3), 14, '#ff8a4a', size=.2); lamp('scena', 'POINT', (cx + .5, .7, 1.7), 13, '#ff8a4a', size=.2)
lamp('both', 'SPOT', (sx - .62, 1.1, 1.08), 26, '#ffd89a', (sx - .4, 1.0, .78), .05, 140, .5); lamp('scena', 'AREA', (sx, -.8, 2.8), 50, '#8fb0e0', (sx, 1.5, 1.2), 1.0); world('scena', '#20345a', .5)
arc((3.6, -5.4, 0), 150, 4, 2.4, 'servizio'); lamp('servizio', 'SPOT', (3.5, -5.2, 2.5), 900, '#fff0d4', (0, 3.4, 1.2), .3, 80); lamp('servizio', 'AREA', (0, -2, 5.2), 700, '#f2f0e6', (0, .5, 0), 3); [lamp('servizio', 'AREA', (x, -.6, 2.95), 120, '#f6f0e2', (x, 1.4, .9), 1.2) for x in (bx, cx, sx)]; world('servizio', '#a8adb4', .6)
shot(1, (0, -7.4, 1.6), (0, 3.4, 2.15), 60); shot(2, (0, 1.15, 1.62), (0, 4.7, .98), 60); shot(3, (bx - .05, -1.9, 1.6), (bx - .05, 2.1, 1.05), 60); shot(4, (cx - .05, -1.9, 1.6), (cx - .05, 2.1, 1.1), 60); shot(5, (sx + .05, -1.75, 1.6), (sx + .05, 1.6, 1.22), 60)
spot('quaranta', (-.75, -3.4, 0), (0, -7, 0)); spot('primo', (1.15, 2.4, 0), (0, -6, 0)); spot('rovere', (.95, -2.4, 0), (0, -7, 0)); spot('alba', (sx + .95, .55, 0), (sx, -1.7, 0)); spot('banti', (cx + 1.0, 1.35, 0), (cx, -1.9, 0)); spot('fiore', (bx + 1.1, .95, 0), (bx, -1.9, 0)); spot('nello', (-1.25, .8, 0), (0, -7, 0)); spot('livia', (-.45, 3.0, 0), (0, -2, 0))
poi('lumini', (0, ay - .7, .36)); poi('flowers', (.64, ay - 1.0, .09)); poi('chalk', (-.68, ay - 1.0, .06)); poi('cat', (1.0, -5.0, .1)); poi('smoke', (ox, 2.12, 1.55)); poi('can', (bx - .62, 1.1, .08)); poi('solvent', (bx - .1, 1.64, .2)); poi('door', (cx, 2.1, 1.2)); poi('chain', (cx - .75, 1.28, .38)); poi('breaker', (sx - .38, 1.62, 1.4)); poi('clock', (sx + .72, 1.66, 2.15)); poi('bulletin', (sx - .45, 1.0, .82)); poi('policy', (sx - .02, 1.04, .82)); poi('photo', (sx + .41, 1.0, .83))
finish('teatro3', 2048, {'scena': 1.0, 'servizio': .1})
