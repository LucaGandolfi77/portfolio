"""Builds a beach-volley court with its beach: models/court-<id>.glb, id = day | sunset | night.

Run:  python3 make_court.py --beach day
Game coordinates: x right, y up, z towards the home team (the camera side); the net is on z = 0, the court is 8 x 16 m
(x in [-4, 4], z in [-8, 8]). Data nodes (glTF extras) read by js/world.js:
  CourtInfo   role:'info'  id, name, w, l, net (2.43), sky, fog, sun / ambient colours and intensity
  Serve_*     serve:'home' | 'away'      Cam_*  cam:'wide' | 'side' | 'low' (with look_at)
Scenery is merged into a few vertex-coloured meshes so a beach is a handful of draw calls."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

BEACHES = {
    'day': dict(name='Coral Point', sand='#f0d9a4', sand2='#e2c588', sea=('#1b7fb0', '#46c3e6'), sky_top='#3f8ee0', sky_horizon='#bfe6ff', fog='#cfeaff',
                sun='#fff4dc', sun_i=2.6, amb='#bcdcff', amb_i=1.1, tape='#2c62d8', lamps=False),
    'sunset': dict(name='Amber Bay', sand='#f2c48c', sand2='#d9a46e', sea=('#5a3c78', '#f08a5a'), sky_top='#4a3a8c', sky_horizon='#ffb070', fog='#f5b98a',
                   sun='#ffb27a', sun_i=2.2, amb='#c79ad8', amb_i=0.9, tape='#e0412e', lamps=False),
    'night': dict(name='Moon Lagoon', sand='#c9b896', sand2='#a8977a', sea=('#0b1a3a', '#1e3d70'), sky_top='#050914', sky_horizon='#1d2a52', fog='#14203f',
                  sun='#cfdcff', sun_i=0.7, amb='#4a5a9a', amb_i=0.7, tape='#2cd1d8', lamps=True),
}
B_ID = opt('--beach', 'day'); T = BEACHES[B_ID]
rnd = random.Random(7 + len(B_ID))
reset()
HW, HL, NETH = 4.0, 8.0, 2.43

# ---------- sand: one big plane with baked noise and a darker free zone edge; the court area slightly lighter ----------
def floor(name, w, d, y, base, seed, edge=None, noise=0.06, nx=1, ny=1):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=0.5); scaled(bm, w, d, 1)
    paint_noise(bm, base, noise, seed, edge)
    return make(name, bm, mat(name, '#ffffff', 0.95, vcol=True), G(0, y, 0), {'role': 'floor'})
floor('Sand', 90, 90, 0.0, T['sand2'], 1, edge=(45, 45, 0.25), noise=0.12, nx=30, ny=30)
floor('Sand_Court', 2 * HW + 6, 2 * HL + 6, 0.005, T['sand'], 2, noise=0.08, nx=12, ny=22)

# ---------- tape lines (5 cm), net, posts and antennas ----------
tape = mat('Tape', T['tape'], 0.6)
LT = 0.05
for s in (-1, 1):
    box(f'Line_Side_{s}', (LT, 0.012, 2 * HL + LT), (s * HW, 0.012, 0), tape, {'role': 'line'})
    box(f'Line_End_{s}', (2 * HW + LT, 0.012, LT), (0, 0.012, s * HL), tape, {'role': 'line'})

img = bpy.data.images.new('NetTexture', 256, 32, alpha=True)
px = []
for y in range(32):
    for x in range(256):
        a = 0.75 if (x % 8 < 1 or y % 8 < 1) else 0.0
        px += [0.08, 0.08, 0.1, a]
img.pixels = px; img.pack()
nm = bpy.data.materials.new('NetMesh'); nm.use_nodes = True; nt = nm.node_tree; b = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha'])
try: nm.surface_render_method = 'BLENDED'
except Exception: nm.blend_method = 'BLEND'
NET = {'role': 'net'}
mesh = plane('Net_Mesh', 8.5, 1.0, (0, NETH - 0.5, 0), nm, NET); mesh.rotation_euler = (math.radians(90), 0, 0)
box('Net_Band', (8.5, 0.07, 0.03), (0, NETH - 0.035, 0), mat('NetBand', '#f4f4f4', 0.5), NET)
box('Net_BandLow', (8.5, 0.05, 0.02), (0, NETH - 1.0, 0), mat('NetBand', '#f4f4f4', 0.5), NET)
for s in (-1, 1):
    cyl(f'Net_Post_{s}', 0.06, NETH + 0.3, (s * 4.8, (NETH + 0.3) / 2, 0), mat('Post', '#2a3a4a', 0.5), NET, seg=10)
    cyl(f'Net_Pad_{s}', 0.11, 1.8, (s * 4.8, 0.9, 0), mat('Pad', T['tape'], 0.7), NET, seg=10)
    for k in range(9):                                                                    # antenna: red / white bands
        cyl(f'Antenna_{s}_{k}', 0.012, 0.2, (s * HW, NETH - 1.0 + 0.1 + k * 0.2, 0), mat('AntR', '#e0302a', 0.5) if k % 2 == 0 else mat('AntW', '#ffffff', 0.5),
            {'role': 'antenna'}, seg=6)

# ---------- scenery: merged, vertex-coloured ----------
def paint(bm, vs, bottom, top):
    layer = color_layer(bm); zs = [v.co.z for v in vs]; lo, hi = min(zs), max(zs); cb, ct = hexrgb(bottom), hexrgb(top)
    for f in {f for v in vs for f in v.link_faces}:
        for l in f.loops:
            t = (l.vert.co.z - lo) / ((hi - lo) or 1); l[layer] = tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(3)) + (1,)
def add_box(bm, center, size, bottom, top=None, rot=0):
    vs = bmesh.ops.create_cube(bm, size=1.0)['verts']; bmesh.ops.scale(bm, vec=(size[0], size[2], size[1]), verts=vs)
    if rot: bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rot, 3, 'Z'), verts=vs)
    bmesh.ops.translate(bm, vec=G(*center), verts=vs); paint(bm, vs, bottom, top or bottom)
def add_cone(bm, center, r1, r2, h, seg, bottom, top=None):
    vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)['verts']
    bmesh.ops.translate(bm, vec=G(*center), verts=vs); paint(bm, vs, bottom, top or bottom)
def add_sphere(bm, center, r, sc, bottom, top=None, seg=(10, 6)):
    vs = bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)['verts']
    bmesh.ops.scale(bm, vec=(sc[0], sc[2], sc[1]), verts=vs); bmesh.ops.translate(bm, vec=G(*center), verts=vs); paint(bm, vs, bottom, top or bottom)

scen = bmesh.new()
# the sea beyond the far baseline, with whitecaps
add_box(scen, (0, -0.35, -95), (400, 0.5, 120), T['sea'][0], T['sea'][1])
for k in range(14): add_box(scen, (rnd.uniform(-90, 90), -0.05, rnd.uniform(-80, -38)), (rnd.uniform(4, 10), 0.08, 0.6), '#d8f0fa' if B_ID != 'night' else '#4a6a9a')
# palms on both sides
for k in range(8):
    px = (-1 if k % 2 else 1) * rnd.uniform(13, 19); pz = rnd.uniform(-22, 10); lean = rnd.uniform(-0.6, 0.6)
    for q in range(5): add_cone(scen, (px + lean * q * 0.25, 0.6 + q * 1.15, pz), 0.28 - q * 0.03, 0.25 - q * 0.03, 1.2, 7, '#6b4a2b', '#9a7040')
    top = (px + lean * 1.25, 6.2, pz)
    for q in range(6):
        a = q * math.tau / 6; add_sphere(scen, (top[0] + math.cos(a) * 1.3, top[1] - 0.25, top[2] + math.sin(a) * 1.3), 1.0, (1.7, 0.22, 0.55), '#2d7a3a', '#6cc36a')
    add_sphere(scen, top, 0.4, (1, 1, 1), '#5a3b1e', '#7d5429')
# umbrellas and towels behind the side lines
for k in range(10):
    ux = (-1 if k % 2 else 1) * rnd.uniform(8, 12); uz = rnd.uniform(-12, 12); c = rnd.choice(('#e8433a', '#f5b829', '#2f8fe0', '#2fbf8a', '#f07ab8'))
    add_cone(scen, (ux, 1.1, uz), 0.03, 0.03, 2.2, 5, '#dddddd'); add_cone(scen, (ux, 2.3, uz), 1.2, 0.05, 0.45, 10, c, '#ffffff')
    add_box(scen, (ux + 0.6, 0.02, uz + 0.4), (0.8, 0.02, 1.7), c, c, rot=rnd.uniform(-0.4, 0.4))
# side stands with a crowd of little low-poly spectators
SHIRTS = ('#e8433a', '#f5b829', '#2f8fe0', '#2fbf8a', '#f07ab8', '#ffffff', '#7a5af0', '#ff8a3d')
SKINS = ('#f0c8a0', '#c98b5e', '#8a5a3c', '#ffd9b8', '#5e3b26')
for s in (-1, 1):
    for r in range(3):                                                                  # three steps
        x = s * (7.4 + r * 0.9); add_box(scen, (x, 0.25 + r * 0.45, 0), (0.9, 0.5 + r * 0.9, 18), '#7a6a58', '#a89478')
        for k in range(17):
            if rnd.random() < 0.18: continue
            z = -8 + k + rnd.uniform(-0.15, 0.15); y = 0.5 + r * 0.9; sh = rnd.choice(SHIRTS)
            add_box(scen, (x, y + 0.3, z), (0.34, 0.6, 0.3), sh, sh); add_box(scen, (x, y + 0.75, z), (0.2, 0.22, 0.2), rnd.choice(SKINS))
# beach huts far back on the sides
for hx, hz in ((-16, -14), (16.5, -12), (-17, 18), (17, 16)):
    add_box(scen, (hx, 1.4, hz), (3.2, 2.8, 3.2), '#d9c9a2', '#f6ecd2')
    for q in range(4): add_box(scen, (hx - 1.2 + q * 0.8, 3.0, hz), (0.8, 0.45, 3.8), T['tape'] if q % 2 == 0 else '#e8e8e8')
# a referee stand by the net
add_box(scen, (5.6, 0.9, 0), (0.6, 1.8, 0.6), '#8a8f98', '#c8ccd4'); add_box(scen, (5.6, 1.85, 0), (0.8, 0.1, 0.8), '#dde1e8')
if T['lamps']:                                                                         # floodlight towers
    for sx in (-1, 1):
        for sz in (-1, 1): add_box(scen, (sx * 11, 5, sz * 10), (0.25, 10, 0.25), '#3a3f4a', '#5a606e')
make('Scenery', scen, mat('Scenery', '#ffffff', 0.95, vcol=True))
if T['lamps']:
    glow = bmesh.new()
    for sx in (-1, 1):
        for sz in (-1, 1): add_box(glow, (sx * 11, 10.2, sz * 10), (1.4, 0.7, 0.4), '#ffffff', '#ffffff', rot=0)
    make('Lamps', glow, mat('Lamp', '#fff6d8', 0.3, emit='#fff1c4'))
    for sx in (-1, 1):
        for sz in (-1, 1): empty(f'Light_{sx}_{sz}', (sx * 11, 10.2, sz * 10), {'light': '#fff1d0', 'intensity': 60})

# ---------- sky dome, data nodes ----------
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=160)
paint_height(bm, T['sky_horizon'], T['sky_top'], lo=-5, hi=100)
make('Sky', bm, mat('Sky', '#ffffff', 1.0, vcol=True), (0, 0, 0), {'role': 'sky'})
if B_ID != 'day':                                                                      # a low sun or a moon over the sea
    sphere('SkyDisc', 6 if B_ID == 'sunset' else 3.5, (25 if B_ID == 'sunset' else -30, 8 if B_ID == 'sunset' else 38, -140),
           mat('Disc', '#ffd08a' if B_ID == 'sunset' else '#eef2ff', 1.0, emit='#ffb860' if B_ID == 'sunset' else '#dfe6ff'), extras={'role': 'sky'})
empty('Serve_Home', (0, 0, HL + 1.2), {'serve': 'home'}); empty('Serve_Away', (0, 0, -HL - 1.2), {'serve': 'away'})
empty('Cam_Wide', (0, 6.8, 17.5), {'cam': 'wide', 'look_at': [0, 0.8, -1.5]})
empty('Cam_Side', (14, 5.0, 0), {'cam': 'side', 'look_at': [0, 1.2, 0]})
empty('Cam_Low', (2.5, 1.4, 11), {'cam': 'low', 'look_at': [0, 2.4, 0]})
empty('CourtInfo', (0, 0, 0), {'role': 'info', 'id': B_ID, 'name': T['name'], 'w': 2 * HW, 'l': 2 * HL, 'net': NETH,
      'sky_top': T['sky_top'], 'sky_horizon': T['sky_horizon'], 'fog': T['fog'], 'sun': T['sun'], 'sun_i': T['sun_i'], 'amb': T['amb'], 'amb_i': T['amb_i']})
out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', f'court-{B_ID}.glb'))
export(out)
