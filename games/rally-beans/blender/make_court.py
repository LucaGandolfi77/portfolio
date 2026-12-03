"""Builds a court and exports models/court-<id>.glb.   python3 make_court.py --court hard|clay
The court is DATA for the game (js/assets.js): custom properties become glTF extras.
  CourtInfo      {id, name, surface, gravity, sky_top, sky_horizon, fog, base, half, service, net_height, wall_z}
  role 'net'     net, band and posts (shown in Quick Match)       role 'wall'  the rebound wall (shown in Wall Marathon)
  role 'line'    painted lines                                     role 'sky'   the sky dome (the game shades it flat)
  spawn          'player' | 'opponent' | 'marathon-player' markers   crowd: true  where little spectator Beans stand
Light is baked into vertex colours ('Col'); the game adds one directional light for the Bean shadows only.
Budgets: < 25k triangles, < 2 MB."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

BASE, HALF, SVC, NETH, WALLZ = 11.885, 4.115, 6.4, 0.914, -6.0
THEMES = {
    'hard': dict(id='hard', name='Rooftop Hard Court', surface='hard', apron='#3d7a5a', outer='#2b69a6', inner='#2f79bb',
                 sky_top='#3b3470', sky_horizon='#ff9f73', fog='#f2a981', seed=7),
    'clay': dict(id='clay', name='Clay Piazza', surface='clay', apron='#b9a688', outer='#b4572f', inner='#c4643a',
                 sky_top='#6fb4ec', sky_horizon='#eaf5ff', fog='#dcebf7', seed=11),
}
T = THEMES[opt('--court', 'hard')]
rnd = random.Random(T['seed'])
reset()
white = mat('Line', '#ffffff', 0.5)

# ---------- floor: three coloured planes (apron / outer court / singles court), noise + edge shading baked in ----------
def floor(name, w, d, y, base, seed, edge=None, noise=0.06, nx=1, ny=1):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=0.5); scaled(bm, w, d, 1)
    paint_noise(bm, base, noise, seed, edge)
    return make(name, bm, mat(name, '#ffffff', 0.9, vcol=True), G(0, y, 0), {'role': 'floor'})
floor('Apron', 14, 30, 0.0, T['apron'], 1, edge=(7, 15, 0.45), noise=0.1, nx=14, ny=30)
floor('CourtOuter', 11.2, 28, 0.006, T['outer'], 2, noise=0.05, nx=4, ny=10)
floor('CourtInner', 2 * HALF, 2 * BASE, 0.012, T['inner'], 3, noise=0.05, nx=4, ny=10)

LT = 0.07
def line(name, x, z, sx, sz): box(name, (sx, 0.01, sz), (x, 0.02, z), white, {'role': 'line'})
for s in (-1, 1):
    line(f'Sideline_{s}', s * HALF, 0, LT, 2 * BASE + LT); line(f'Baseline_{s}', 0, s * BASE, 2 * HALF, LT)
    line(f'ServiceLine_{s}', 0, s * SVC, 2 * HALF, LT); line(f'CenterMark_{s}', 0, s * BASE, LT, 0.4)
line('CenterService', 0, 0, LT, 2 * SVC)

# ---------- net (Quick Match) ----------
img = bpy.data.images.new('NetTexture', 256, 32, alpha=True)
px = []
for y in range(32):
    for x in range(256):
        a = 0.62 if (x % 8 < 1 or y % 8 < 1) else 0.0
        px += [1, 1, 1, a]
img.pixels = px; img.pack()
nm = bpy.data.materials.new('NetMesh'); nm.use_nodes = True; nt = nm.node_tree; b = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
try: nm.surface_render_method = 'BLENDED'
except Exception: nm.blend_method = 'BLEND'
NET = {'role': 'net'}
mesh = plane('Net_Mesh', 12.8, NETH, (0, NETH / 2, 0), nm, NET)
# rotate the quad to stand upright facing z: plane() builds it flat, so stand it up
mesh.rotation_euler = (math.radians(90), 0, 0)
box('Net_Band', (12.8, 0.07, 0.03), (0, NETH - 0.035, 0), mat('NetBand', '#ffffff', 0.5), NET)
for s in (-1, 1): cyl(f'Net_Post_{s}', 0.05, NETH + 0.15, (s * 6.4, (NETH + 0.15) / 2, 0), mat('Post', '#222222', 0.6), NET, seg=8)

# ---------- rebound wall (Wall Marathon) ----------
WALL = {'role': 'wall'}
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); scaled(bm, 13, 0.2, 4.5); paint_height(bm, '#162634', '#34536e')
make('Wall_Panel', bm, mat('WallPanel', '#ffffff', 0.95, vcol=True), G(0, 2.25, WALLZ - 0.12), WALL)
box('Wall_Tin', (13, 0.92, 0.02), (0, 0.46, WALLZ - 0.015), mat('Tin', '#c8513a', 0.8), WALL)
box('Wall_TinLine', (13, 0.07, 0.02), (0, 0.92, WALLZ - 0.012), white, WALL)
for s in (-1, 1): box(f'Wall_Post_{s}', (0.2, 4.8, 0.4), (s * 6.6, 2.4, WALLZ - 0.1), mat('WallPost', '#14212c', 0.7), WALL)

# ---------- scenery: one merged mesh per kind, vertex-coloured (baked light) ----------
def add_box(bm, center, size, bottom, top, rot=0):
    ret = bmesh.ops.create_cube(bm, size=1.0); vs = ret['verts']
    bmesh.ops.scale(bm, vec=(size[0], size[2], size[1]), verts=vs)
    if rot: bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rot, 3, 'Z'), verts=vs)
    c = G(*center); bmesh.ops.translate(bm, vec=c, verts=vs)
    layer = color_layer(bm); zs = [v.co.z for v in vs]; lo, hi = min(zs), max(zs); cb, ct = hexrgb(bottom), hexrgb(top)
    for f in {f for v in vs for f in v.link_faces}:
        for l in f.loops:
            t = (l.vert.co.z - lo) / ((hi - lo) or 1)
            l[layer] = tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(3)) + (1,)
def add_cone(bm, center, r1, r2, h, seg, bottom, top, rot=0):
    ret = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h); vs = ret['verts']
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'X'), verts=vs)   # stand it up along game y
    if rot: bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rot, 3, 'Z'), verts=vs)
    bmesh.ops.translate(bm, vec=G(*center), verts=vs)
    layer = color_layer(bm); zs = [v.co.z for v in vs]; lo, hi = min(zs), max(zs); cb, ct = hexrgb(bottom), hexrgb(top)
    for f in {f for v in vs for f in v.link_faces}:
        for l in f.loops:
            t = (l.vert.co.z - lo) / ((hi - lo) or 1); l[layer] = tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(3)) + (1,)
def add_sphere(bm, center, r, sc, bottom, top):
    try: ret = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=r)
    except TypeError: ret = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, diameter=r)
    vs = ret['verts']; bmesh.ops.scale(bm, vec=(sc[0], sc[2], sc[1]), verts=vs); bmesh.ops.translate(bm, vec=G(*center), verts=vs)
    layer = color_layer(bm); zs = [v.co.z for v in vs]; lo, hi = min(zs), max(zs); cb, ct = hexrgb(bottom), hexrgb(top)
    for f in {f for v in vs for f in v.link_faces}:
        for l in f.loops:
            t = (l.vert.co.z - lo) / ((hi - lo) or 1); l[layer] = tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(3)) + (1,)
def add_quad(bm, center, w, h, facing='z+'):
    """A window quad (game coordinates). facing: 'z+' / 'z-' / 'x+' / 'x-' = the direction the glass looks at."""
    x, y, z = center; ax, sg = facing[0], (1 if facing[1] == '+' else -1)
    pts = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    if ax == 'z': vs = [bm.verts.new(G(x + dx * w / 2, y + dy * h / 2, z)) for dx, dy in (pts if sg > 0 else pts[::-1])]
    else: vs = [bm.verts.new(G(x, y + dy * h / 2, z + dx * w / 2)) for dx, dy in (pts[::-1] if sg > 0 else pts)]
    bm.faces.new(vs)

scen = bmesh.new(); wins = bmesh.new()
if T['id'] == 'hard':
    # parapet around the roof
    for s in (-1, 1): add_box(scen, (s * 7.4, 0.55, 0), (0.5, 1.1, 31), '#8d7f6b', '#d8c7a6')
    add_box(scen, (0, 0.55, -15.4), (15.3, 1.1, 0.5), '#8d7f6b', '#d8c7a6'); add_box(scen, (0, 0.55, 15.4), (15.3, 1.1, 0.5), '#8d7f6b', '#d8c7a6')
    # a skyline of dusk-coloured towers with a few lit windows
    pal = [('#2a2850', '#4d4486'), ('#352c5e', '#5d4c92'), ('#24234a', '#463d7c'), ('#3a2f66', '#6b5499')]
    for i in range(46):
        side = i % 3
        if side == 0: x, z = rnd.uniform(-70, 70), rnd.uniform(-95, -48)
        else: x, z = (1 if side == 1 else -1) * rnd.uniform(24, 70), rnd.uniform(-60, 20)
        w, d, h = rnd.uniform(6, 14), rnd.uniform(6, 12), rnd.uniform(10, 46)
        lo, hi = rnd.choice(pal); add_box(scen, (x, h / 2 - 3, z), (w, h + 6, d), lo, hi)
        for _ in range(rnd.randint(3, 8)):
            if side == 0: add_quad(wins, (x + rnd.uniform(-w / 2 + 1, w / 2 - 1), rnd.uniform(3, h - 2), z + d / 2 + 0.03), 0.9, 1.2, 'z+')
            else:
                sgn = -1 if side == 1 else 1                       # towers on the right look left, and vice versa
                add_quad(wins, (x + sgn * (w / 2 + 0.03), rnd.uniform(3, h - 2), z + rnd.uniform(-d / 2 + 1, d / 2 - 1)), 0.9, 1.2, 'x-' if sgn < 0 else 'x+')
    crowd_x = [(-7.9, z) for z in (-8, -4, 0, 4, 8)] + [(7.9, z) for z in (-7, -3, 1, 5, 9)]
else:
    # arcaded palazzo walls on both long sides, a far building and a bell tower
    for s in (-1, 1):
        add_box(scen, (s * 12.5, 4, -2), (1.2, 8, 44), '#b98a58', '#ecc995'); add_box(scen, (s * 12.5, 8.4, -2), (1.8, 0.8, 44), '#a3402d', '#c2573f')
        for k in range(-9, 10):
            add_quad(wins, (s * 11.88, 2.2, k * 2.2 - 2), 1.0, 2.4, 'x-' if s > 0 else 'x+'); add_quad(wins, (s * 11.88, 6.0, k * 2.2 - 2), 0.9, 1.4, 'x-' if s > 0 else 'x+')
    add_box(scen, (0, 4.5, -26), (34, 9, 3), '#b98a58', '#ecc995'); add_box(scen, (0, 9.4, -26), (35, 0.8, 3.6), '#a3402d', '#c2573f')
    add_box(scen, (7, 10, -27.5), (4.4, 20, 4.4), '#a87a4d', '#e6c18c'); add_box(scen, (7, 18.6, -27.5), (3.0, 2.4, 3.0), '#2b2018', '#3b2c22')
    add_cone(scen, (7, 22.6, -27.5), 3.6, 0.0, 4.4, 4, '#8f2f20', '#c4553b', rot=math.radians(45))
    for k in range(-7, 8):
        add_quad(wins, (k * 2.2, 3.4, -24.46), 1.0, 2.2, 'z+'); add_quad(wins, (k * 2.2, 7.0, -24.46), 0.9, 1.4, 'z+')
    for (tx, tz) in ((-8.6, -12.5), (8.6, -12.5), (-8.6, 12.5), (8.6, 12.5), (-8.6, 0), (8.6, 0)):
        add_cone(scen, (tx, 1.3, tz), 0.22, 0.12, 2.6, 8, '#4a3224', '#6b4a35')
        add_sphere(scen, (tx, 3.5, tz), 1.5, (1, 1, 1.25), '#2f5f33', '#5da255')
    crowd_x = [(-8.0, z) for z in (-9, -5, -1, 3, 7)] + [(8.0, z) for z in (-8, -4, 0, 4, 8)]
make('Scenery', scen, mat('Scenery', '#ffffff', 0.95, vcol=True))
if len(wins.faces): make('Scenery_Windows', wins, mat('Windows' + T['id'], '#ffd88a' if T['id'] == 'hard' else '#3a2a22', 0.6, emit='#ffcb6b' if T['id'] == 'hard' else None))
else: wins.free()

# ---------- sky dome (the game shades it flat), spawns, crowd, info ----------
bm = bmesh.new()
try: bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=150)
except TypeError: bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, diameter=150)
paint_height(bm, T["sky_horizon"], T["sky_top"], lo=-5, hi=90)
make('Sky', bm, mat('Sky', '#ffffff', 1.0, vcol=True), (0, 0, 0), {'role': 'sky'})
empty('Spawn_Player', (0, 0, 12.6), {'spawn': 'player'}); empty('Spawn_Opponent', (0, 0, -12.6), {'spawn': 'opponent'})
empty('Spawn_MarathonPlayer', (0, 0, 7.0), {'spawn': 'marathon-player'})
for i, (x, z) in enumerate(crowd_x): empty(f'Crowd_{i}', (x, 0, z), {'crowd': True})
empty('CourtInfo', (0, 0, 0), {'role': 'info', 'id': T['id'], 'name': T['name'], 'surface': T['surface'], 'gravity': 9.81,
      'sky_top': T['sky_top'], 'sky_horizon': T['sky_horizon'], 'fog': T['fog'], 'base': BASE, 'half': HALF, 'service': SVC,
      'net_height': NETH, 'wall_z': WALLZ})
out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', f"court-{T['id']}.glb"))
export(out)
