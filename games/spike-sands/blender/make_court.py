"""Builds a beach-volley court with its beach: models/court-<id>.glb, id = day | sunset | night.

Run:  python3 make_court.py --beach day
Game coordinates: x right, y up, z towards the home team (the camera side); the net is on z = 0, the court is 8 x 16 m
(x in [-4, 4], z in [-8, 8]). Data nodes (glTF extras) read by js/world.js:
  CourtInfo   role:'info'  id, name, w, l, net (2.43), sky, fog, sun / ambient colours and intensity
  Sea         role:'sea' (the game draws moving water on it)      Palms, Flags  role:'sway' (moved by the wind)
  Fan_*       role:'fan', part: shirt | skin | hair: one spectator, drawn many times on the places listed in Seats.seats
  Serve_*     serve:'home' | 'away'      Cam_*  cam:'wide' | 'side' | 'low' (with look_at)
Scenery is merged into a few vertex-coloured meshes so a beach is a handful of draw calls."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

BEACHES = {
    'day': dict(isle=('#5f9a7a', '#8fc0a0'), leaf=('#2f7a34', '#58ad48', '#a8dc6a'), name='Coral Point', sand='#f7d998', sand2='#edc67c', wet='#c9a56c', sea=('#0a62b8', '#35d6dc'), sky_top='#1f78e0', sky_horizon='#a8dcff', fog='#cfeaff',
                sun='#fff4dc', sun_i=2.6, amb='#bcdcff', amb_i=1.1, tape='#2c62d8', lamps=False),
    'sunset': dict(isle=('#6a4a78', '#a86a80'), leaf=('#2f5a3c', '#5f8a48', '#d8b060'), name='Amber Bay', sand='#f2c48c', sand2='#d9a46e', wet='#a8704e', sea=('#4a3a78', '#e08a6a'), sky_top='#4a3a8c', sky_horizon='#ffb070', fog='#f5b98a',
                   sun='#ffb27a', sun_i=2.2, amb='#c79ad8', amb_i=0.9, tape='#e0412e', lamps=False),
    'night': dict(isle=('#0f1c38', '#1c2f54'), leaf=('#1f4a40', '#377a5c', '#6fb08a'), name='Moon Lagoon', sand='#bcae98', sand2='#8f8a8c', wet='#6f6a66', sea=('#0a1a3c', '#2a5688'), sky_top='#050914', sky_horizon='#1d2a52', fog='#14203f',
                  sun='#cfdcff', sun_i=0.7, amb='#4a5a9a', amb_i=0.7, tape='#2cd1d8', lamps=True),
}
B_ID = opt('--beach', 'day'); T = BEACHES[B_ID]
rnd = random.Random(7 + len(B_ID))
reset()
HW, HL, NETH = 4.0, 8.0, 2.43

from mathutils import noise as mnoise
# ---------- sand: one plane, flat where people play, low dunes around it and a slope into the sea; colours are per vertex, so nothing looks tiled ----------
SHORE = -33.0
def sand_h(x, z):
    d = max(abs(x) - 11.5, abs(z) - 12.5, 0.0); k = min(1.0, d / 10)
    h = k * (0.32 * mnoise.noise(V3(x * 0.09, z * 0.09, 3)) + 0.14 * mnoise.noise(V3(x * 0.25, z * 0.25, 9)) + 0.16)
    if z < SHORE + 9: h += -0.95 * ((SHORE + 9 - z) / 14) ** 1.3
    return h
V3 = lambda x, y, z: Vector((x, y, z))
mixc = lambda a, b, t: tuple(a[i] + (b[i] - a[i]) * max(0.0, min(1.0, t)) for i in range(3)) + (1.0,)
bm = bmesh.new(); xs = [-70, -58, -48, -40, -34] + [-30 + i for i in range(61)] + [34, 40, 48, 58, 70]; zs = [-46 + i for i in range(73)] + [30, 34, 40, 48, 60]
gridv = [[bm.verts.new(G(x, sand_h(x, z), z)) for x in xs] for z in zs]; lay = color_layer(bm); c1, c2, wet = hexrgb(T['sand']), hexrgb(T['sand2']), hexrgb(T['wet'])
def sand_c(x, z):
    court = 1 - max(0.0, min(1.0, (max(abs(x) - 6.5, abs(z) - 10.5) + 1.5) / 5)); n = mnoise.noise(V3(x * 0.16, z * 0.16, 1)) * 0.5 + mnoise.noise(V3(x * 0.6, z * 0.6, 5)) * 0.25
    c = mixc(c2, c1, 0.45 + court * 0.5 + n * 0.5); return mixc(c, wet, (SHORE + 5.5 + n * 3 - z) / 3.5)
for a_, b_ in zip(gridv, gridv[1:]):
    for i in range(len(xs) - 1):
        f = bm.faces.new((a_[i], b_[i], b_[i + 1], a_[i + 1])); f.smooth = True
        for l in f.loops: l[lay] = sand_c(l.vert.co.x, -l.vert.co.y)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
make('Sand', bm, mat('Sand', '#ffffff', 0.95, vcol=True), extras={'role': 'floor'})
plane('Sea', 420, 190, (0, -0.42, SHORE - 95 + 4), mat('Sea', T['sea'][0], 0.2), {'role': 'sea', 'deep': T['sea'][0], 'shallow': T['sea'][1], 'shore': SHORE})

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

def smooth_new(bm, n0):
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n0:]: f.smooth = True
def add_tube(bm, pts, radii, seg, bottom, top=None):
    """A bent round tube through points in game space (trunks, poles, arms)."""
    rows = []; vs = []; n0 = len(bm.faces)
    for i, (p, r) in enumerate(zip(pts, radii)):
        d = Vector(G(*pts[min(i + 1, len(pts) - 1)])) - Vector(G(*pts[max(i - 1, 0)])); q = d.to_track_quat('Z', 'Y')
        row = [bm.verts.new(Vector(G(*p)) + q @ Vector((math.cos(math.tau * k / seg) * r, math.sin(math.tau * k / seg) * r, 0))) for k in range(seg)]; rows.append(row); vs += row
    for a_, b_ in zip(rows, rows[1:]):
        for k in range(seg): bm.faces.new((a_[k], a_[(k + 1) % seg], b_[(k + 1) % seg], b_[k]))
    bm.faces.new(rows[-1]); paint(bm, vs, bottom, top or bottom); smooth_new(bm, n0)
def add_quad(bm, pts, cols):
    f = bm.faces.new([bm.verts.new(G(*p)) for p in pts]); layer = color_layer(bm)
    for l, c in zip(f.loops, cols): l[layer] = hexrgb(c) if isinstance(c, str) else c
    return f
SHIRTS = ('#e8433a', '#f5b829', '#2f8fe0', '#2fbf8a', '#f07ab8', '#ffffff', '#7a5af0', '#ff8a3d')
SKINS = ('#f0c8a0', '#c98b5e', '#9a6644', '#ffd9b8', '#74492f')
HAIRS = ('#2a1a12', '#6a4224', '#e8c25a', '#17100c', '#b8502a', '#8a8a8a')
CORAL, WHITE_, WOOD, WOOD2 = '#ff5a3c', '#fbf6ea', '#a9805a', '#d6b48c'

scen = bmesh.new(); palms = bmesh.new(); flags = bmesh.new()
# islands and boats on the horizon
for x, z, w, h in ((-70, -120, 26, 9), (-46, -128, 16, 5), (62, -124, 34, 12), (95, -118, 20, 6)):
    n0 = len(scen.faces); add_sphere(scen, (x, -1.2, z), 1.0, (w, h, 8), T['isle'][0], T['isle'][1], seg=(18, 8)); smooth_new(scen, n0)
    for v in list(scen.verts)[-(18 * 7 + 2):]: v.co.z += mnoise.noise(v.co * 0.13) * h * 0.35 if v.co.z > 0 else 0
for x, z, c in ((-22, -70, CORAL), (14, -88, WHITE_), (38, -62, '#ffc83d')):
    add_box(scen, (x, 0.0, z), (3.2, 0.6, 1.0), '#7a4a2a', '#c98b5e'); add_box(scen, (x, 3.0, z), (0.09, 5.6, 0.09), '#6a4a30')
    add_quad(scen, [(x + 0.12, 0.7, z), (x + 2.1, 0.8, z), (x + 0.12, 5.6, z)], [c] * 3); add_quad(scen, [(x + 0.12, 5.6, z - 0.01), (x + 2.1, 0.8, z - 0.01), (x + 0.12, 0.7, z - 0.01)], [c] * 3)
    add_quad(scen, [(x - 0.12, 5.0, z), (x - 1.5, 0.9, z), (x - 0.12, 0.8, z)], [WHITE_] * 3)

def palm(px, pz, h, lean, rot):
    """A curved, ringed trunk and drooping fronds with leaflets."""
    y0 = sand_h(px, pz) - 0.1; n = 9; pts = []; rr = []
    for q in range(n + 1): t = q / n; pts.append((px + math.cos(rot) * lean * t * t, y0 + h * t, pz + math.sin(rot) * lean * t * t)); rr.append((0.24 - 0.11 * t) * (1.14 if q % 2 else 0.94))
    add_tube(palms, pts, rr, 8, '#7d5a3a', '#b08a5e'); top = pts[-1]
    for q in range(3): a = q * 2.1; add_sphere(palms, (top[0] + math.cos(a) * 0.2, top[1] - 0.12, top[2] + math.sin(a) * 0.2), 0.14, (1, 1, 1), '#5a3b1e', '#8a5a30', seg=(7, 5))
    g0, g1, g2 = (hexrgb(c) for c in T['leaf'])
    for q in range(11):
        a = q * math.tau / 11 + rnd.uniform(-0.15, 0.15); L = rnd.uniform(2.3, 3.0); up = rnd.uniform(0.35, 0.95) if q % 2 else rnd.uniform(0.05, 0.35); S_ = 7; prev = None; ca, sa = math.cos(a), math.sin(a)
        for k in range(S_ + 1):
            t = k / S_; r = L * t; y = top[1] + 0.1 + up * math.sin(t * 2.2) * 1.1 - 1.9 * t * t; w = 0.44 * math.sin(math.pi * min(1, 0.12 + t * 0.9)) ** 0.8 * (1 if k < S_ else 0.1)
            c = (top[0] + ca * r, y, top[2] + sa * r); l_ = (c[0] - sa * w, y - w * 0.55, c[2] + ca * w); r_ = (c[0] + sa * w, y - w * 0.55, c[2] - ca * w)
            if prev:
                pc, pl, pr = prev; m1 = mixc(g0, g1, t); m0 = mixc(g0, g1, t - 0.14); e1 = mixc(g1, g2, t)
                # leaflets: each side is a comb of slanted blades, so the frond has a feathered edge
                for far0, far1 in ((pl, l_), (pr, r_)):
                    mid = tuple((far0[i] + far1[i]) / 2 for i in range(3)); inn = tuple((pc[i] + c[i]) / 2 for i in range(3)); tip0 = tuple(mid[i] + (far1[i] - pc[i]) * 0.22 for i in range(3)); tip1 = tuple(far1[i] + (far1[i] - c[i]) * 0.10 for i in range(3))
                    add_quad(palms, [pc, tip0, inn], [m0, e1, m1]); add_quad(palms, [inn, tip1, c], [m0, e1, m1])
            prev = (c, l_, r_)
for px, pz, h, lean, rot in ((-13.6, -13.5, 7.6, 1.6, 0.4), (-16.2, -17, 6.4, 1.2, 2.6), (13.8, -14.5, 7.8, 1.8, 2.8), (16.6, -11.5, 6.2, 1.4, 0.2), (18.5, -19, 8.2, 1.5, 3.4), (-19.5, -8, 7.2, 1.3, 0.9), (-14.8, 9, 7.0, 1.2, 5.6), (15.2, 10, 7.4, 1.4, 3.9), (-9.5, -24, 6.8, 1.7, 0.7), (10.2, -25, 7.2, 1.9, 2.2)): palm(px, pz, h, lean, rot)

# umbrellas with two-colour panels, loungers and towels
UMB = ((-12.2, -11, '#e8433a'), (12.6, -10, '#2f8fe0'), (-11.2, -17.5, '#f5b829'), (11.4, -18.5, '#2fbf8a'), (-7.2, -21.5, '#f07ab8'), (7.8, -22.5, '#ff8a3d'), (-12.8, 11.5, '#2f8fe0'), (12.6, 12.4, '#e8433a'), (2.6, -25, '#7a5af0'), (-2.8, -23.6, '#2f8fe0'))
for ux, uz, c in UMB:
    y0 = sand_h(ux, uz); tilt = rnd.uniform(-0.12, 0.12); topy = y0 + 2.45; add_tube(scen, [(ux, y0 - 0.1, uz), (ux + tilt, topy, uz)], [0.028, 0.024], 6, '#e8e2d6'); N = 12
    for k in range(N):
        a0, a1 = k * math.tau / N, (k + 1) * math.tau / N; cc = c if k % 2 else WHITE_; dk = mixc(hexrgb(cc), (0.1, 0.08, 0.12, 1), 0.25); P = lambda a, r, y: (ux + tilt + math.cos(a) * r, y, uz + math.sin(a) * r)
        add_quad(scen, [P(a0, 0.0, topy + 0.02), P(a1, 0.85, topy - 0.2), P(a0, 0.85, topy - 0.2)], [cc] * 3); add_quad(scen, [P(a0, 0.85, topy - 0.2), P(a1, 0.85, topy - 0.2), P(a1, 1.45, topy - 0.52), P(a0, 1.45, topy - 0.52)], [cc] * 4)
        add_quad(scen, [P(a0, 1.45, topy - 0.52), P(a1, 1.45, topy - 0.52), P((a0 + a1) / 2, 1.44, topy - 0.68)], [cc] * 3)
        add_quad(scen, [P(a0, 0.0, topy - 0.03), P(a0, 1.43, topy - 0.54), P(a1, 1.43, topy - 0.54)], [dk] * 3)
    add_box(scen, (ux + 0.9, y0 + 0.02, uz + 0.5), (0.85, 0.03, 1.8), c, c, rot=0.25); add_box(scen, (ux + 0.9, y0 + 0.04, uz + 0.5), (0.5, 0.03, 1.82), WHITE_, WHITE_, rot=0.25)
    add_box(scen, (ux - 0.9, y0 + 0.3, uz + 0.35), (0.62, 0.06, 1.5), WOOD, WOOD2, rot=-0.1); add_box(scen, (ux - 0.86, y0 + 0.52, uz - 0.45), (0.62, 0.5, 0.07), WOOD, WOOD2, rot=-0.1)
    for lx in (-0.25, 0.25): add_box(scen, (ux - 0.9 + lx, y0 + 0.13, uz + 0.9), (0.05, 0.3, 0.05), WOOD); add_box(scen, (ux - 0.9 + lx, y0 + 0.13, uz - 0.2), (0.05, 0.3, 0.05), WOOD)

# side stands: open wooden steps with coloured seat cushions, banners along the front. The crowd itself is drawn by the game (Fan_* on Seats)
seats = []
for s in (-1, 1):
    for r in range(4):
        x = s * (7.5 + r * 0.92); y = 0.42 + r * 0.46
        add_box(scen, (x, y, 0), (0.86, 0.07, 18), WOOD, WOOD2); add_box(scen, (x + s * 0.43, y - 0.2, 0), (0.05, 0.36, 18), '#6f5238', '#8f6b48')
        for k in range(19):
            z = -8.6 + k * 0.955; sh = SHIRTS[(k * 3 + r * 5 + (s > 0)) % 4]
            add_box(scen, (x, y + 0.055, z), (0.52, 0.05, 0.62), T['tape'] if (k + r) % 2 else WHITE_, T['tape'] if (k + r) % 2 else WHITE_)
            if rnd.random() > 0.14: seats.append([round(x, 2), round(y + 0.08, 2), round(z + rnd.uniform(-0.08, 0.08), 2), s, rnd.randrange(8), rnd.randrange(5), rnd.randrange(6), round(rnd.uniform(0.92, 1.08), 2)])
    for z in (-9, -4.5, 0, 4.5, 9):
        for r in range(4): add_box(scen, (s * (7.5 + r * 0.92), (0.4 + r * 0.46) / 2, z), (0.08, 0.4 + r * 0.46, 0.08), '#5f452e', '#7d5c3e')
    # banner boards facing the court, with the name of the game
    for k in range(4):
        z = -6.9 + k * 4.6; c = (T['tape'], CORAL, '#ffc83d', '#1f9f8a')[k]
        add_box(scen, (s * 6.72, 0.32, z), (0.06, 0.62, 4.5), c, c); add_box(scen, (s * 6.72, 0.66, z), (0.09, 0.05, 4.5), WHITE_)
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = ('SPIKE SANDS', T['name'].upper(), 'BEACH TOUR', 'SPIKE SANDS')[k]; cu.size = 0.46; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 2
        ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); tm = bmesh.new(); tm.from_mesh(me); layer = color_layer(scen); vm = {}
        for v in tm.verts: vm[v] = scen.verts.new(G(s * 6.68, 0.33 + v.co.y, z + s * v.co.x * 1.0))
        for f in tm.faces:
            nf = scen.faces.new([vm[v] for v in f.verts])
            for l in nf.loops: l[layer] = hexrgb(WHITE_ if k != 2 else '#123a55')
        tm.free(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
seat_rows = seats

# beach bar huts with pitched thatch roofs and striped awnings; a lifeguard tower; surfboards; a referee stand with the referee
def hut(hx, hz, face, c):
    y0 = sand_h(hx, hz) - 0.05; add_box(scen, (hx, y0 + 1.2, hz), (3.4, 2.4, 2.8), '#d9b98a', '#f3dfba'); add_box(scen, (hx, y0 + 1.55, hz + 1.42), (2.6, 0.9, 0.06), '#4a3424', '#6a4c34'); add_box(scen, (hx, y0 + 1.05, hz + 1.55), (3.0, 0.1, 0.5), WOOD, WOOD2)
    for sgn in (-1, 1): add_quad(scen, [(hx - 2.1, y0 + 2.35, hz + sgn * 1.9), (hx + 2.1, y0 + 2.35, hz + sgn * 1.9), (hx + 1.7, y0 + 3.7, hz), (hx - 1.7, y0 + 3.7, hz)][::sgn], ['#a8824e', '#a8824e', '#dcb878', '#dcb878'][::sgn])
    for sx in (-1, 1): add_quad(scen, [(hx + sx * 2.1, y0 + 2.35, hz + 1.9), (hx + sx * 2.1, y0 + 2.35, hz - 1.9), (hx + sx * 1.7, y0 + 3.7, hz)][::sx], ['#96723f', '#96723f', '#c8a468'][::sx])
    for q in range(8): x0 = hx - 1.6 + q * 0.4; cc = c if q % 2 else WHITE_; add_quad(scen, [(x0, y0 + 1.95, hz + 2.3), (x0 + 0.4, y0 + 1.95, hz + 2.3), (x0 + 0.4, y0 + 2.3, hz + 1.43), (x0, y0 + 2.3, hz + 1.43)], [cc] * 4)
hut(-17.5, -20.5, 1, CORAL); hut(17.8, -22.5, 1, T['tape'])
lx, lz = -5.6, -26.5; ly = sand_h(lx, lz)
for ax in (-0.8, 0.8):
    for az in (-0.8, 0.8): add_tube(scen, [(lx + ax * 1.25, ly - 0.2, lz + az * 1.25), (lx + ax, ly + 2.0, lz + az)], [0.07, 0.06], 6, '#c8c2b4', '#f3eee2')
add_box(scen, (lx, ly + 2.05, lz), (2.3, 0.12, 2.3), WOOD, WOOD2); add_box(scen, (lx, ly + 2.75, lz), (1.6, 1.3, 1.6), '#e8443a', '#ff6a50'); add_box(scen, (lx, ly + 3.05, lz + 0.81), (1.1, 0.5, 0.04), '#2a4a5e', '#7ab8d8'); add_box(scen, (lx, ly + 3.48, lz), (2.2, 0.12, 2.2), '#d8d4ca', WHITE_)
for q in range(6): add_box(scen, (lx, ly + 0.25 + q * 0.34, lz + 1.9 - q * 0.15), (0.9, 0.05, 0.1), WOOD, WOOD2)
for k, (sx, sz, c, d) in enumerate(((9.6, -20.2, CORAL, WHITE_), (10.3, -20.5, '#ffc83d', CORAL), (11.0, -20.3, '#3ec6e0', WHITE_), (-10.4, -20.6, '#2fbf8a', '#ffc83d'), (-11.1, -20.3, WHITE_, CORAL))):
    n0 = len(scen.faces); y0 = sand_h(sx, sz); add_sphere(scen, (sx, y0 + 0.95, sz), 1.0, (0.28, 1.15, 0.05), c, d, seg=(12, 10)); smooth_new(scen, n0)
rx = 5.75
for ax in (-0.34, 0.34):
    for az in (-0.34, 0.34): add_tube(scen, [(rx + ax * 1.35, 0, az * 1.35), (rx + ax, 1.45, az)], [0.032, 0.03], 6, '#d8dce2', '#ffffff')
add_box(scen, (rx, 1.48, 0), (0.85, 0.07, 0.85), T['tape'], T['tape']); add_box(scen, (rx + 0.36, 1.95, 0), (0.06, 0.8, 0.7), T['tape'], T['tape'])
for q in range(3): add_box(scen, (rx - 0.42 + q * 0.03, 0.35 + q * 0.36, 0), (0.05, 0.05, 0.75), '#c8ccd4')
n0 = len(scen.faces)
add_sphere(scen, (rx + 0.05, 2.03, 0), 0.24, (0.85, 1.35, 1.0), '#1f3f66', '#2f5f96'); add_sphere(scen, (rx, 2.47, 0), 0.125, (0.95, 1.1, 0.95), '#e0b48c', '#f0c8a0'); add_sphere(scen, (rx, 2.53, 0), 0.135, (1, 0.75, 1), WHITE_, WHITE_); add_box(scen, (rx - 0.15, 2.52, 0), (0.16, 0.02, 0.2), WHITE_)
for az in (-1, 1): add_tube(scen, [(rx, 2.2, az * 0.22), (rx - 0.16, 1.98, az * 0.28), (rx - 0.34, 1.92, az * 0.2)], [0.055, 0.048, 0.04], 6, '#f0c8a0'); add_tube(scen, [(rx, 1.72, az * 0.12), (rx - 0.42, 1.7, az * 0.13), (rx - 0.44, 1.2, az * 0.13)], [0.09, 0.075, 0.05], 6, '#f3f3f3', '#ffffff')
smooth_new(scen, n0)
# a ball rack and spare balls by the referee, corner flags
for k, (bx, bz) in enumerate(((5.6, 1.5), (5.9, 1.75), (5.55, 1.95))): n0 = len(scen.faces); add_sphere(scen, (bx, 0.105, bz), 0.105, (1, 1, 1), ('#ffd23c', '#2f6fe0', '#f8f8f2')[k], ('#ffe27a', '#6f9ff0', '#ffffff')[k], seg=(10, 7)); smooth_new(scen, n0)
for sx in (-1, 1):
    for sz in (-1, 1):
        fx, fz = sx * 6.3, sz * 10.4; add_tube(scen, [(fx, 0, fz), (fx, 3.4, fz)], [0.035, 0.028], 6, '#dfe3e8', '#ffffff'); c = CORAL if sx * sz > 0 else T['tape']; prev = None
        for k in range(7):
            t = k / 6; w = 0.42 * (1 - t * 0.35); cur = ((fx + 0.03 + t * 1.15, 3.32, fz), (fx + 0.03 + t * 1.15, 3.32 - 2 * w, fz))
            if prev: add_quad(flags, [prev[1], cur[1], cur[0], prev[0]], [c] * 4)
            prev = cur
if B_ID != 'day':                                                                      # strings of warm bulbs behind the far baseline and along the stands
    bulbs = bmesh.new(); posts = [(-11.8, -12.6), (-6, -13.2), (0, -13.4), (6, -13.2), (11.8, -12.6)]
    for (ax, az), (bx, bz) in zip(posts, posts[1:]):
        add_tube(scen, [(ax, 0, az), (ax, 3.9, az)], [0.05, 0.04], 6, '#5f452e', '#8a6a48'); cable = []
        for k in range(11): t = k / 10; q = (ax + (bx - ax) * t, 3.85 - 0.75 * 4 * t * (1 - t), az + (bz - az) * t); cable.append(q); (add_sphere(bulbs, (q[0], q[1] - 0.09, q[2]), 0.075, (1, 1.2, 1), '#ffffff', '#ffffff', seg=(7, 5)) if 0 < k < 10 else None)
        add_tube(scen, cable, [0.012] * 11, 4, '#2a2a2e')
    add_tube(scen, [(11.8, 0, -12.6), (11.8, 3.9, -12.6)], [0.05, 0.04], 6, '#5f452e', '#8a6a48')
    make('Bulbs', bulbs, mat('Bulb', '#ffe2a8', 0.4, emit='#ffcf7a'), extras={'role': 'glow'})
make('Palms', palms, mat('Palms', '#ffffff', 0.85, vcol=True), extras={'role': 'sway', 'k': 0.012}); make('Flags', flags, mat('Flags', '#ffffff', 0.8, vcol=True), extras={'role': 'sway', 'k': 0.0})

# one spectator, sitting, looking to -z; the game tints and repeats it
fs, fk, fh = bmesh.new(), bmesh.new(), bmesh.new()
add_sphere(fs, (0, 0.3, 0), 0.2, (0.85, 1.35, 0.62), '#cfcfcf', '#ffffff', seg=(10, 7))
for sx in (-1, 1):
    add_tube(fs, [(sx * 0.08, 0.09, 0.0), (sx * 0.1, 0.1, -0.3), (sx * 0.1, 0.06, -0.33)], [0.075, 0.065, 0.05], 6, '#707a88', '#8a94a2'); add_tube(fk, [(sx * 0.1, 0.09, -0.32), (sx * 0.1, -0.28, -0.3)], [0.045, 0.036], 5, '#e8e8e8', '#ffffff')
    add_tube(fk, [(sx * 0.185, 0.47, 0.0), (sx * 0.215, 0.27, -0.04), (sx * 0.17, 0.14, -0.22)], [0.045, 0.036, 0.032], 5, '#f0f0f0', '#ffffff'); add_sphere(fs, (sx * 0.165, 0.45, 0), 0.07, (1, 1, 1), '#f0f0f0', '#ffffff', seg=(7, 5))
add_sphere(fk, (0, 0.69, -0.01), 0.108, (0.92, 1.12, 0.98), '#f0f0f0', '#ffffff', seg=(10, 7)); add_tube(fk, [(0, 0.48, 0), (0, 0.62, 0)], [0.05, 0.045], 6, '#e0e0e0')
add_sphere(fh, (0, 0.735, 0.018), 0.117, (0.96, 0.92, 1.0), '#d8d8d8', '#ffffff', seg=(10, 6))
for nm_, bm_ in (('shirt', fs), ('skin', fk), ('hair', fh)):
    for f in bm_.faces: f.smooth = True
    make('Fan_' + nm_, bm_, mat('Fan', '#ffffff', 0.85, vcol=True), extras={'role': 'fan', 'part': nm_})
empty('Seats', (0, 0, 0), {'role': 'seats', 'seats': json.dumps(seat_rows, separators=(',', ':')), 'shirts': ','.join(SHIRTS), 'skins': ','.join(SKINS), 'hairs': ','.join(HAIRS)})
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
