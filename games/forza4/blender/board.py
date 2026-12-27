"""The board, the two kinds of piece and the table: board.glb, pieces.glb, table.glb.
blender -b --factory-startup -P blender/board.py"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
sc = reset()
COLS, ROWS, BASE = 7, 6, .7        # cell centre = (col - 3, row + BASE + .5)
RAD, SEG = .405, 36

def pierced(y0, y1, material):
    """Front plate: 42 round windows with a soft lip."""
    vs, fs = [], []
    lip = [(RAD + .05, 0), (RAD + .016, .012), (RAD, .045)]
    def add(p): vs.append(p); return len(vs) - 1
    for r in range(ROWS):
        for c in range(COLS):
            cx, cz = c - 3, r + BASE + .5; ring = []
            for i in range(SEG):
                a = 2 * math.pi * i / SEG; ca, sa = math.cos(a), math.sin(a)
                k = .5 / max(abs(ca), abs(sa))
                row = [add((cx + ca * k, y0, cz + sa * k))]
                row += [add((cx + ca * q, y0 + d, cz + sa * q)) for q, d in lip]
                row.append(add((cx + ca * RAD, y1, cz + sa * RAD)))
                ring.append(row)
            for i in range(SEG):
                a, b = ring[i], ring[(i + 1) % SEG]
                for k in range(4): fs.append((a[k], b[k], b[k + 1], a[k + 1]))
            # square corners
            for q in range(4):
                i = SEG // 8 + q * SEG // 4
                if SEG % 8: 
                    j = i + 1; sx = 1 if q in (0, 3) else -1; sz = 1 if q in (0, 1) else -1
                    fs.append((ring[i][0], ring[j % SEG][0], add((cx + .5 * sx, y0, cz + .5 * sz))))
    return mesh('plate', vs, fs, material)

walnut = wood('walnut', '#3a2318', '#74492f', 1.0, grain='Z')
deep = wood('deep', '#38231a', '#5a3b2b', 1.0, grain='Z')
larch = wood('larch', '#7a4c2a', '#b98151', .8, grain='Z')
larchx = wood('larchx', '#7a4c2a', '#b98151', .8, grain='X')
brass = mat('brass', '#c79a4e', .3, 1)
rope = mat('rope', '#c9b28a', .95)

plate = pierced(-.24, -.17, walnut); sharp(plate, 50)
back = box('back', (7.02, .08, 6.02), (0, .24, BASE + 3), deep, .01, 1)
posts = [box('post', (.42, .62, 6.75), (s * 3.71, 0, BASE + 3.1), larch, .07, 3) for s in (-1, 1)]
caps = [box('cap', (.5, .7, .16), (s * 3.71, 0, BASE + 6.53), larchx, .05, 2) for s in (-1, 1)]

# Base beam: its upper edge is a carved mountain ridge that laps over the plate.
ridge = [(-3.95, .1), (-3.4, .02), (-2.9, .16), (-2.45, .05), (-1.9, .22), (-1.5, .1), (-1.05, .26), (-.62, .12), (0, .34), (.5, .14), (.95, .24), (1.4, .07), (2, .2), (2.5, .04), (3, .15), (3.45, .02), (3.95, .1)]
vs, fs = [], []; n = len(ridge)
for y in (-.4, -.25):
    for x, z in ridge: vs.append((x, y, BASE + z * .8 - .14))
    for x, z in ridge: vs.append((x, y, .3))
for i in range(n - 1):
    a = i; fs += [(a, a + 1, n + a + 1, n + a), (2 * n + a, 3 * n + a, 3 * n + a + 1, 2 * n + a + 1), (a, 2 * n + a, 2 * n + a + 1, a + 1)]
fs += [(0, n, 3 * n, 2 * n), (n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1)]
rid = mesh('ridge', vs, fs, larchx, smooth=False)
m = rid.modifiers.new('b', 'BEVEL'); m.width = .025; m.segments = 2; apply_mods(rid)
beam = box('beam', (8.1, .8, .5), (0, .05, .42), larchx, .08, 3)
floor = box('sill', (7.05, .46, .12), (0, 0, BASE - .06), deep, .01, 1)
feet = [box('foot', (.62, 2.3, .3), (s * 3.45, .05, .15), larch, .09, 3) for s in (-1, 1)]

def coil(cx, z0, turns=4):
    vs, fs = [], []; S, K = 20, 6; W, D, r = .235, .335, .045
    for t in range(turns):
        for i in range(S):
            a = 2 * math.pi * i / S; e = .35
            x = W * math.copysign(abs(math.cos(a)) ** e, math.cos(a)); y = D * math.copysign(abs(math.sin(a)) ** e, math.sin(a))
            nn = Vector((math.cos(a), math.sin(a), 0))
            for k in range(K):
                b = 2 * math.pi * k / K
                vs.append((cx + x + nn.x * r * math.cos(b), y + nn.y * r * math.cos(b), z0 + t * .085 + r * math.sin(b)))
        o = t * S * K
        for i in range(S):
            for k in range(K):
                fs.append((o + i * K + k, o + ((i + 1) % S) * K + k, o + ((i + 1) % S) * K + (k + 1) % K, o + i * K + (k + 1) % K))
    return mesh('rope', vs, fs, rope)
ropes = [coil(s * 3.71, z) for s in (-1, 1) for z in (BASE + .72, BASE + 5.6)]
studs = []
for s in (-1, 1):
    for z in (1.05, BASE + 6.27):
        o = lathe('stud', [(0, .06), (.05, .055), (.085, .03), (.1, 0)], 14, brass); o.data.transform(Matrix.Translation((s * 3.71, -.31, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X')); studs.append(o)

wooden = join([plate, back, *posts, *caps, rid, beam, floor, *feet, *ropes], 'board')
sharp(wooden, 40)
# ground catcher for contact shadows in the bake
g = box('g', (30, 30, .1), (0, 0, -.05), larchx, 0)
im = bake_albedo(wooden, 2048, 'board-albedo', .85)
im.scale(1024, 1024); set_mat(wooden, textured('board', im, .74))
metal = join(studs, 'studs')
bpy.data.objects.remove(g)
export([wooden, metal], 'board.glb', q=86)

# --- pieces: centred on the origin, facing -Y -------------------------------------------------
R, H = .44, .125                     # half thickness
def star(points, r0, r1, z, up):
    """Raised star, centre ridge up, like a cut crystal."""
    vs = [(0, 0, z + up)]; n = points * 2
    for i in range(n):
        a = math.pi / 2 + math.pi * i / points; r = r1 if i % 2 else r0
        vs.append((r * math.cos(a), r * math.sin(a), z))
    return vs, [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
quartz = mat('quartz', '#efe6d6', .34)
gold = mat('inlay', '#b5813c', .35, .9)
prof = [(0, -H * .7), (.31, -H * .7), (.335, -H), (.40, -H), (.425, -H * .86), (R, -H * .5), (R, H * .5), (.425, H * .86), (.40, H), (.335, H), (.31, H * .7), (0, H * .7)]
disc = lathe('disc', prof, 40, quartz); sharp(disc, 30)
parts = [disc]
for sgn in (1, -1):
    vs, fs = star(6, .275, .095, H * .7 * sgn, .062 * sgn); parts.append(mesh('star', vs, fs, gold, smooth=False))
q = join(parts, 'quartz'); q.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))

enamel = mat('enamel', '#1f9d92', .16)
rim = mat('rim', '#d9e6df', .3)
prof = [(.135, -H * .55), (.165, -H * .95), (.215, -H), (.235, -H * .72), (.265, -H * .72), (.285, -H), (.385, -H), (.425, -H * .8), (R, -H * .4), (R, H * .4), (.425, H * .8), (.385, H), (.285, H), (.265, H * .72), (.235, H * .72), (.215, H), (.165, H * .95), (.135, H * .55)]
e = lathe('enamel', prof, 40, enamel, close=True); sharp(e, 34)
e.data.materials.append(rim)
for p in e.data.polygons:
    r = math.hypot(p.center.x, p.center.y)
    if .234 < r < .268: p.material_index = 1
e.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
export([q, e], 'pieces.glb')

# --- table with a felt runner, lantern and two bowls ------------------------------------------
top = wood('top', '#5a3924', '#83573a', .42, .6, 'X')
felt = mat('felt', '#5b2f3a', .97)
felt2 = mat('felt2', '#d8c7a4', .97)
planks = [box('plank', (40, 2.36, .3), (0, -8.2 + i * 2.4, -.17), top, .04, 2) for i in range(-4, 6)]
for i, p in enumerate(planks): p.data.transform(Matrix.Translation((i * 3.7 % 2, 0, 0)))
run = [box('runner', (9.6, 4.6, .05), (0, -.6, 0), felt, .02, 1)]
for y in (-2.62, -2.42, 1.42): run.append(box('stripe', (9.6, .07, .056), (0, y, .001), felt2, .01, 1))
bowls = []
for s in (1,):
    b = lathe('bowl', [(0, .06), (.42, .08), (.72, .3), (.86, .62), (.93, .62), (.82, .24), (.5, 0), (0, 0)], 40, larch); b.data.transform(Matrix.Translation((0, 0, .02))); bowls.append(b)
bowl = bowls[0]; bowl.location = (0, -30, 0); bpy.context.view_layer.update()
tab = join(planks + run, 'table'); sharp(tab, 40)
helper = [bpy.data.objects['board']]; 
im = bake_albedo(tab, 2048, 'table-albedo', .9)
im.scale(1024, 1024); set_mat(tab, textured('table', im, .72))
iron = mat('iron', '#2a2422', .45, .8); wax = mat('wax', '#f3e3c0', .6); flame = mat('flame', '#ffd08a', .5, emit=('#ffb45e', 6))
L = [lathe('l', [(0, 0), (.62, 0), (.66, .06), (.6, .16), (0, .16)], 24, iron), lathe('l', [(.6, 1.72), (.66, 1.78), (.3, 2.12), (.12, 2.2), (0, 2.2)], 24, iron)]
L += [box('l', (.05, .05, 1.6), (.56 * math.cos(a), .56 * math.sin(a), .95), iron, .01, 1) for a in [math.pi / 4 + k * math.pi / 2 for k in range(4)]]
hoop = lathe('l', [(.26 + .03 * math.cos(b), .03 * math.sin(b)) for b in [k * math.pi / 3 for k in range(6)]], 20, iron, 'Y', close=True); hoop.data.transform(Matrix.Translation((0, 0, 2.42))); L.append(hoop)
L.append(lathe('l', [(0, .16), (.24, .16), (.24, .78), (.19, .82), (0, .78)], 20, wax))
lan = join(L, 'lantern'); sharp(lan, 40)
fl = lathe('flame', [(0, 0), (.07, .08), (.085, .16), (.05, .3), (0, .46)], 12, flame); fl.location = (0, 0, .84); fl.parent = lan
lan.location = (-6, 1.6, .02)
bowl.name = 'bowl'; bowl.location = (2.75, -3.5, 0); set_mat(bowl, mat('bowlwood', '#8a5a37', .5)); sharp(bowl, 40)
export([tab, lan, bowl], 'table.glb', q=80)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, 'board.blend'))
