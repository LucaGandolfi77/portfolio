"""Crime scenes of Nebbia e Reperti: blender -b --factory-startup -P make_scenes.py [-- ripa isola ...]
Each scene is a cut-away set the camera orbits. Markers the game reads (empties, exported as glTF nodes):
  poi_<itemId>     where a point of interest sits (the game puts a tappable marker there)
  spot_<personId>  where a person stands (rotation Z = facing)
  cam_overview / cam_target   default camera
  light_<name>     a light, with custom props: kind (point|dir|hemi), color, intensity, distance
All venues are invented; only street names and districts are real."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import *

R = random.Random(7)

def light(name, loc, kind='point', color='#ffd9a8', intensity=1.0, distance=8.0, target=None):
    e = pivot(f'light_{name}', loc=loc, extras={'kind': kind, 'color': color, 'intensity': intensity, 'distance': distance})
    if target: e['target'] = list(target)
    return e

def poi(item, loc): return pivot(f'poi_{item}', loc=loc)
def spot(pid, loc, face=0): return pivot(f'spot_{pid}', loc=loc, rot=(0, 0, face))
def camera(loc, target): pivot('cam_overview', loc=loc); pivot('cam_target', loc=target)

def planks(x0, x1, y0, y1, z=0.0, w=0.22, cols=('#6b4a33', '#5e412d', '#74513a'), name='floor'):
    n = int((x1 - x0) / w)
    for i in range(n):
        box(f'{name}{i}', (w - 0.006, y1 - y0, 0.04), R.choice(cols), loc=(x0 + w / 2 + i * w, (y0 + y1) / 2, z - 0.02))

def wall(name, a, b, h, color, thick=0.12, z=0.0, holes=()):
    """A straight wall from a to b (x,y), height h. holes: list of (t0, t1, z0, z1) along the wall (0..1)."""
    ax, ay = a; bx, by = b; L = math.hypot(bx - ax, by - ay); ang = math.degrees(math.atan2(by - ay, bx - ax))
    cuts = sorted(holes); segs = []; t = 0.0
    for (t0, t1, z0, z1) in cuts:
        if t0 > t: segs.append((t, t0, 0, h))
        segs.append((t0, t1, 0, z0)); segs.append((t0, t1, z1, h)); t = t1
    if t < 1: segs.append((t, 1, 0, h))
    for i, (s0, s1, z0, z1) in enumerate(segs):
        if z1 - z0 < 0.01 or s1 - s0 < 0.001: continue
        mid = (s0 + s1) / 2; cx = ax + (bx - ax) * mid; cy = ay + (by - ay) * mid
        box(f'{name}_{i}', ((s1 - s0) * L, thick, z1 - z0), color, loc=(cx, cy, z + (z0 + z1) / 2), rot=(0, 0, ang))

def facade(name, x, y, w, h, color, floors=4, face=0, ringhiera=True, shutters='#3f5a46', lit=()):
    """A Milanese courtyard house front: plaster, windows with shutters, iron balconies (ringhiera)."""
    root = pivot(name, loc=(x, y, 0), rot=(0, 0, face))
    box(f'{name}_wall', (w, 0.3, h), color, loc=(0, 0, h / 2), parent=root)
    box(f'{name}_cornice', (w + 0.2, 0.5, 0.18), '#d8cdb8', loc=(0, -0.1, h), parent=root)
    fh = (h - 0.6) / floors; nwin = max(2, int(w / 1.6))
    for f in range(floors):
        z = 0.6 + f * fh + fh * 0.45
        for i in range(nwin):
            wx = -w / 2 + (i + 0.5) * w / nwin
            glow = (f, i) in lit
            box(f'{name}_w{f}_{i}', (0.62, 0.05, 1.1), '#1d2328', loc=(wx, -0.16, z), parent=root, m=mat('#f2c27a', emit='#f2a64a', strength=2.5) if glow else mat('#1d2328', rough=0.25))
            box(f'{name}_s{f}_{i}a', (0.32, 0.04, 1.14), shutters, loc=(wx - 0.48, -0.17, z), parent=root)
            box(f'{name}_s{f}_{i}b', (0.32, 0.04, 1.14), shutters, loc=(wx + 0.48, -0.17, z), parent=root)
            box(f'{name}_sill{f}_{i}', (0.8, 0.12, 0.06), '#cfc4ae', loc=(wx, -0.2, z - 0.6), parent=root)
        if ringhiera and f > 0:
            zb = 0.6 + f * fh - 0.05
            box(f'{name}_bal{f}', (w, 1.0, 0.1), '#9c9488', loc=(0, -0.65, zb), parent=root)
            box(f'{name}_rail{f}', (w, 0.03, 0.04), '#2a2d30', loc=(0, -1.13, zb + 0.95), parent=root)
            for k in range(int(w / 0.25)):
                box(f'{name}_bar{f}_{k}', (0.02, 0.02, 0.9), '#2a2d30', loc=(-w / 2 + k * 0.25 + 0.12, -1.13, zb + 0.5), parent=root)
    return root

def violin(name, loc, rot=(0, 0, 0), scale=1.0, color='#8a3e1a', parent=None):
    r = pivot(name, loc=loc, rot=rot, parent=parent)
    v = mat(color, rough=0.35)
    sph(f'{name}_lb', 0.1 * scale, color, loc=(0, 0, -0.08 * scale), parent=r, scale=(1, 0.3, 1.0), m=v)
    sph(f'{name}_ub', 0.08 * scale, color, loc=(0, 0, 0.08 * scale), parent=r, scale=(1, 0.3, 1.0), m=v)
    box(f'{name}_neck', (0.025 * scale, 0.02 * scale, 0.22 * scale), '#1b1410', loc=(0, -0.01 * scale, 0.24 * scale), parent=r)
    sph(f'{name}_scroll', 0.02 * scale, color, loc=(0, 0, 0.36 * scale), parent=r, m=v)
    box(f'{name}_tail', (0.03 * scale, 0.01, 0.1 * scale), '#1b1410', loc=(0, -0.035 * scale, -0.12 * scale), parent=r)
    return r

def stool(name, loc, color='#5a3b26'):
    cyl(f'{name}_seat', 0.18, 0.05, color, loc=(loc[0], loc[1], 0.62))
    for i in range(3):
        a = i / 3 * math.tau; limb(f'{name}_leg{i}', (loc[0] + math.cos(a) * 0.12, loc[1] + math.sin(a) * 0.12, 0.6), (loc[0] + math.cos(a) * 0.2, loc[1] + math.sin(a) * 0.2, 0), 0.018, color)

def pendant(name, loc, color='#2a2d30'):
    limb(f'{name}_cord', (loc[0], loc[1], 3.2), loc, 0.006, '#111')
    cyl(f'{name}_shade', 0.05, 0.16, color, loc=(loc[0], loc[1], loc[2] - 0.05), r2=0.2, m=mat(color, rough=0.4, metal=0.6))
    sph(f'{name}_bulb', 0.05, '#fff0c8', loc=(loc[0], loc[1], loc[2] - 0.14), m=mat('#fff0c8', emit='#ffd890', strength=6))

def evidence_bag(name, loc, rot=0, inner='#6a7a4a', label='#c8473b'):
    r = pivot(name, loc=loc, rot=(0, 0, rot))
    box(f'{name}_bag', (0.24, 0.32, 0.03), '#e8eef2', parent=r, m=mat('#dfe8ee', rough=0.15, alpha=0.6))
    box(f'{name}_strip', (0.24, 0.05, 0.032), label, loc=(0, 0.135, 0.001), parent=r)
    return r

# ------------------------------------------------------------------ case 1 — Ripa
def scene_ripa():
    reset()
    # interior floor and walls (front wall open towards the camera)
    planks(-3.6, 3.6, -2.2, 3.0)
    wall('wb', (-3.6, 3.0), (3.6, 3.0), 3.2, '#cdbb98')
    wall('wl', (-3.6, -2.2), (-3.6, 3.0), 3.2, '#c7b38f', holes=[(0.45, 0.75, 1.0, 2.3)])
    wall('wr', (3.6, -2.2), (3.6, 3.0), 3.2, '#c7b38f', holes=[(0.5, 0.72, 0.0, 2.2)])
    box('ceiling_beam1', (7.3, 0.18, 0.22), '#4a3424', loc=(0, 0.2, 3.1)); box('ceiling_beam2', (7.3, 0.18, 0.22), '#4a3424', loc=(0, 1.9, 3.1))
    box('skirting', (7.2, 0.03, 0.12), '#4a3424', loc=(0, 2.93, 0.06))
    # window on the canal (left wall), latched; misty glass
    box('win_frame_t', (0.1, 1.7, 0.08), '#3f4a40', loc=(-3.6, 0.4, 2.3)); box('win_frame_b', (0.14, 1.7, 0.1), '#d8cdb8', loc=(-3.55, 0.4, 0.98))
    box('win_mull', (0.06, 0.05, 1.3), '#3f4a40', loc=(-3.6, 0.4, 1.65))
    box('win_glass', (0.02, 1.56, 1.28), '#a9bcc0', loc=(-3.6, 0.4, 1.65), m=mat('#c9d8dc', rough=0.1, alpha=0.35))
    poi('i_window', (-3.45, 0.4, 1.5))
    # back wall: shelves with hanging violins, tool rack, the work log
    for i, x in enumerate([-2.6, -2.0, -1.4, 1.6, 2.2]):
        violin(f'hang{i}', (x, 2.88, 2.25), rot=(0, 0, 0), color=R.choice(['#8a3e1a', '#9c4f22', '#6e2f14', '#a8622e']))
        limb(f'hook{i}', (x, 2.95, 2.67), (x, 2.88, 2.62), 0.006, '#222')
    box('shelf1', (2.4, 0.32, 0.04), '#5a3b26', loc=(-2.0, 2.82, 1.55)); box('shelf2', (2.0, 0.32, 0.04), '#5a3b26', loc=(1.9, 2.82, 1.55))
    for i in range(9):
        x = -3.0 + i * 0.26; h = R.uniform(0.12, 0.26)
        cyl(f'jar{i}', 0.06, h, R.choice(['#a8622e', '#c9a04a', '#7a4a2a', '#d8cdb8']), loc=(x, 2.82, 1.57 + h / 2), m=mat(R.choice(['#b8742e', '#d6b04a', '#8a4a20']), rough=0.15, alpha=0.85))
    for i in range(5):
        box(f'clamp{i}', (0.05, 0.05, 0.3), '#7a7f84', loc=(1.2 + i * 0.25, 2.85, 1.75), m=mat('#7a7f84', rough=0.3, metal=0.8))
    box('log_board', (0.56, 0.04, 0.74), '#3a2a1e', loc=(0.1, 2.93, 1.75))
    box('log_paper', (0.46, 0.02, 0.62), '#efe6d2', loc=(0.1, 2.9, 1.73))
    for i in range(8): box(f'log_line{i}', (0.36, 0.01, 0.012), '#3a3a6a', loc=(0.1, 2.885, 1.95 - i * 0.065))
    poi('i_log', (0.1, 2.75, 1.75))
    # central workbench with the empty cello case
    box('bench_top', (2.4, 1.0, 0.08), '#7a5236', loc=(0, 0.9, 0.9), bevel=0.01)
    for x in (-1.1, 1.1):
        for y in (0.5, 1.3): box(f'bench_leg{x}{y}', (0.08, 0.08, 0.86), '#4a3424', loc=(x, y, 0.43))
    box('bench_rail', (2.2, 0.06, 0.08), '#4a3424', loc=(0, 0.9, 0.25))
    case = pivot('cello_case', loc=(-0.15, 0.95, 0.96), rot=(0, 0, 8))
    outline = [(-0.15, -0.62), (0.15, -0.62), (0.26, -0.42), (0.24, -0.18), (0.16, 0.0), (0.2, 0.22), (0.12, 0.5), (0.06, 0.64), (-0.06, 0.64), (-0.12, 0.5), (-0.2, 0.22), (-0.16, 0.0), (-0.24, -0.18), (-0.26, -0.42)]
    prism('case_shell', outline, 0.14, '#1f2a24', parent=case, m=mat('#22302a', rough=0.5))
    inner = [(x * 0.82, y * 0.88) for x, y in outline]
    prism('case_lining', inner, 0.012, '#6a1f2a', loc=(0, 0, 0.13), parent=case, m=mat('#7a2232', rough=0.9))
    lid = pivot('case_lid', loc=(0.25, 0, 0.14), parent=case, rot=(0, -100, 0))
    prism('case_lid_shell', [(x - 0.25, y) for x, y in outline], 0.05, '#1f2a24', parent=lid, m=mat('#22302a', rough=0.5))
    box('case_latch', (0.06, 0.04, 0.03), '#c9a04a', loc=(-0.25, -0.1, 0.12), parent=case, m=mat('#c9a04a', rough=0.25, metal=1.0))
    sph('latch_print', 0.012, '#f2d69a', loc=(-0.25, -0.12, 0.137), parent=case, scale=(1.4, 1, 0.3), m=mat('#ffe0a0', rough=0.05, emit='#6a5020', strength=0.4))
    poi('i_case', (-0.35, 0.85, 1.15))
    # varnish station + bow + tools on bench
    for i in range(3): cyl(f'brush{i}', 0.01, 0.22, '#c9a04a', loc=(0.6 + i * 0.05, 0.7, 0.96), rot=(90, 0, 20 + i * 8))
    cyl('varnish_pot', 0.07, 0.12, '#8a4a20', loc=(0.85, 1.1, 1.0), m=mat('#8a4a20', rough=0.1))
    limb('bow', (0.3, 1.25, 0.95), (1.0, 1.35, 0.95), 0.007, '#3a2416')
    # the bagged glove (handed over by the assessor), on a stool near the door
    stool('stool_door', (2.6, 0.3))
    evidence_bag('glove_bag', (2.6, 0.3, 0.665), rot=20)
    for i in range(4): limb(f'glove_f{i}', (2.55 + i * 0.03, 0.32, 0.69), (2.5 + i * 0.045, 0.42, 0.69), 0.012, '#6a7a4a')
    box('glove_palm', (0.12, 0.1, 0.03), '#6a7a4a', loc=(2.58, 0.27, 0.69))
    poi('i_glove', (2.6, 0.3, 0.85))
    # counter with the visitors' book (front left) and coffee table
    box('counter', (1.6, 0.6, 1.0), '#5a3b26', loc=(-2.4, -1.1, 0.5), bevel=0.02)
    box('counter_top', (1.7, 0.7, 0.05), '#3a2a1e', loc=(-2.4, -1.1, 1.02))
    box('book', (0.36, 0.26, 0.04), '#7a2a2a', loc=(-2.2, -1.05, 1.07), rot=(0, 0, -12))
    box('book_page', (0.33, 0.24, 0.006), '#efe6d2', loc=(-2.2, -1.05, 1.093), rot=(0, 0, -12))
    poi('i_visitors', (-2.2, -1.05, 1.25))
    cyl('table', 0.35, 0.04, '#4a3424', loc=(-2.6, 1.6, 0.72)); limb('table_leg', (-2.6, 1.6, 0.7), (-2.6, 1.6, 0), 0.04, '#2a2018')
    cyl('cup', 0.035, 0.06, '#f0ece4', loc=(-2.5, 1.55, 0.77), m=mat('#f0ece4', rough=0.2)); cyl('saucer', 0.065, 0.01, '#f0ece4', loc=(-2.5, 1.55, 0.745), m=mat('#f0ece4', rough=0.2))
    cyl('coffee', 0.03, 0.005, '#2a1a10', loc=(-2.5, 1.55, 0.795))
    poi('i_coffee', (-2.5, 1.55, 0.9))
    stool('stool1', (-1.0, 1.7)); stool('stool2', (1.4, 0.2))
    for i in range(18):
        sph(f'shaving{i}', 0.03, '#d8b07a', loc=(R.uniform(-1.2, 1.2), R.uniform(0.3, 1.6), 0.01), scale=(1.5, 0.6, 0.2), rot=(0, 0, R.uniform(0, 180)))
    pendant('lamp1', (-0.6, 0.9, 2.3)); pendant('lamp2', (0.6, 0.9, 2.3))
    # the back door (forced from inside: splinters on the inner side) and the courtyard
    door = pivot('door', loc=(3.6, 0.4, 0), rot=(0, 0, 70))
    box('door_leaf', (1.0, 0.06, 2.1), '#4f6150', loc=(0.5, 0, 1.05), parent=door, bevel=0.01)
    box('door_handle', (0.1, 0.05, 0.03), '#c9a04a', loc=(0.88, -0.05, 1.0), parent=door, m=mat('#c9a04a', rough=0.25, metal=1.0))
    for i in range(5): box(f'splinter{i}', (0.02, 0.04, 0.12), '#d8b07a', loc=(3.53, 1.47 + R.uniform(-0.03, 0.03), 0.9 + i * 0.07), rot=(R.uniform(-20, 20), 0, R.uniform(-30, 30)))
    poi('i_door', (3.45, 1.45, 1.2))
    # courtyard: cobbles, a wet mud strip with a print, a wall lamp with sensor
    box('court', (4.5, 6.0, 0.06), '#77736c', loc=(5.85, 0.4, -0.03), m=mat('#6f6b64', rough=0.35))
    for i in range(60): box(f'cobble{i}', (0.18, 0.18, 0.03), R.choice(['#837d74', '#6c675f', '#8e8780']), loc=(R.uniform(3.8, 8), R.uniform(-2.4, 3.2), 0.01), rot=(0, 0, R.uniform(0, 90)), bevel=0.02)
    box('mud', (1.4, 0.9, 0.012), '#4a3a2a', loc=(4.6, 0.9, 0.01), m=mat('#3f3226', rough=0.15))
    for i, (dx, dy) in enumerate([(0, 0), (0.08, 0.02), (0.13, 0.06), (0.16, 0.12)]): sph(f'print{i}', 0.05 - i * 0.004, '#2a2018', loc=(4.4 + dx * 2, 0.7 + dy * 2, 0.018), scale=(1.4, 0.8, 0.1))
    poi('i_yard', (4.55, 0.85, 0.3))
    wall('court_wall', (8.1, -2.4), (8.1, 3.2), 4.5, '#b6a688')
    facade('court_house', 6.0, 3.6, 4.6, 7.5, '#c9a27a', floors=3, face=0, lit=((1, 1),))
    box('sensor_lamp', (0.26, 0.18, 0.16), '#2a2d30', loc=(8.0, -0.6, 2.6), m=mat('#2a2d30', rough=0.4, metal=0.5))
    sph('sensor_eye', 0.04, '#7a1f1f', loc=(7.9, -0.6, 2.5), m=mat('#9a2a2a', emit='#ff4030', strength=1.5))
    sph('sensor_bulb', 0.07, '#fff0c8', loc=(7.88, -0.6, 2.62), m=mat('#fff0c8', emit='#ffe0a0', strength=3))
    poi('i_sensor', (7.85, -0.6, 2.4))
    # canal outside the window: water, embankment, houses across
    box('canal_water', (6.0, 30, 0.02), '#4f6168', loc=(-8.5, 0, -0.5), m=mat('#3f5560', rough=0.05))
    box('embank', (1.2, 30, 0.8), '#9a8f80', loc=(-5.0, 0, -0.1))
    box('embank_far', (1.2, 30, 0.8), '#9a8f80', loc=(-12.0, 0, -0.1))
    for i, (y, c) in enumerate([(-8, '#d9a77a'), (-3, '#c98f6a'), (2, '#e0c08a'), (7, '#b98a6a')]):
        facade(f'canal_house{i}', -13.4, y, 4.8, 10, c, floors=4, face=-90, lit=((2, 0),) if i == 2 else ())
    box('railing_canal', (0.04, 30, 0.04), '#2a2d30', loc=(-4.45, 0, 1.0))
    # outer front of the building (low, so the cut-away reads)
    box('front_kerb', (7.4, 0.3, 0.3), '#8a8276', loc=(0, -2.45, 0.15))
    # people
    spot('gemma', (-2.2, -0.4, 0), 20); spot('ilenia', (0.9, 1.7, 0), -20); spot('dario', (-1.6, 2.2, 0), 10)
    spot('ziliani', (5.3, -1.4, 0), -60); spot('bassi', (6.4, 1.8, 0), 30); spot('valtorta', (2.7, -1.0, 0), 50)
    spot('brivio', (-0.8, -1.6, 0), -10); spot('colombo', (0.8, -1.7, 0), 10)
    # light: cold foggy dawn through the window and the open door, warm pendants inside
    light('sky', (-8, -6, 12), 'hemi', color='#b8c7cf', intensity=0.9)
    light('window', (-6, 0.4, 3.2), 'dir', color='#cfe0ea', intensity=1.1, target=(0, 0.8, 0))
    light('pendant1', (-0.6, 0.9, 2.1), 'point', color='#ffc27a', intensity=7, distance=6)
    light('pendant2', (0.6, 0.9, 2.1), 'point', color='#ffc27a', intensity=7, distance=6)
    light('court', (7.7, -0.6, 2.5), 'point', color='#fff0d0', intensity=3, distance=7)
    camera((-1.0, -7.8, 4.6), (0.6, 0.9, 0.9))
    join_static()
    export(os.path.join(OUT, 'scene_ripa.glb'))


def chair(name, loc, rot=0, color='#2a2a2a'):
    r = pivot(name, loc=loc, rot=(0, 0, rot))
    box(f'{name}_seat', (0.44, 0.44, 0.05), color, loc=(0, 0, 0.46), parent=r)
    box(f'{name}_back', (0.44, 0.05, 0.45), color, loc=(0, 0.2, 0.7), parent=r)
    for x in (-0.19, 0.19):
        for y in (-0.19, 0.19): box(f'{name}_l{x}{y}', (0.035, 0.035, 0.46), '#1a1a1a', loc=(x, y, 0.23), parent=r)
    return r

def glass_lamp(name, loc, color='#ffd9a0', h=0.35, broken=False):
    limb(f'{name}_cord', (loc[0], loc[1], loc[2] + 1.2), (loc[0], loc[1], loc[2] + h / 2), 0.005, '#111')
    m = mat('#f6e2b8', rough=0.05, emit=color, strength=3.5, alpha=0.9)
    if broken:
        sph(f'{name}_glass', 0.13, '#f6e2b8', loc=(loc[0], loc[1], loc[2] - 0.05), scale=(1, 1, 0.6), m=m)
        for i in range(4): box(f'{name}_shard{i}', (0.05, 0.01, 0.07), '#f6e2b8', loc=(loc[0] + R.uniform(-0.1, 0.1), loc[1] + R.uniform(-0.1, 0.1), loc[2] - 0.15), rot=(R.uniform(0, 90), R.uniform(0, 90), 0), m=m)
    else:
        sph(f'{name}_glass', 0.14, '#f6e2b8', loc=loc, scale=(1, 1, h / 0.28), m=m)

# ------------------------------------------------------------------ case 2 — Isola
def scene_isola():
    reset()
    box('floor', (11, 8, 0.1), '#3d3b38', loc=(0, 0.5, -0.05), m=mat('#3a3835', rough=0.35))
    wall('wb', (-5.5, 4.5), (5.5, 4.5), 5.6, '#d9d6cf')
    wall('wl', (-5.5, -3.5), (-5.5, 4.5), 5.6, '#cfcac0', holes=[(0.3, 0.55, 0.9, 3.0)])
    wall('wr', (5.5, -3.5), (5.5, 4.5), 5.6, '#cfcac0', holes=[(0.15, 0.32, 0.0, 2.3)])
    for i in range(6): box(f'brick{i}', (11, 0.02, 0.04), '#bcb6aa', loc=(0, 4.43, 0.6 + i * 0.8))
    for x in (-3.5, 0, 3.5): box(f'beam{x}', (0.25, 8.2, 0.3), '#2a2a2a', loc=(x, 0.5, 5.5), m=mat('#2a2a2a', rough=0.5, metal=0.6))
    box('skylight', (2.2, 1.4, 0.05), '#8fa6bf', loc=(-2.5, 1.5, 5.62), m=mat('#4a6a8a', rough=0.05, alpha=0.5))
    cyl('bucket', 0.17, 0.3, '#7a7f84', loc=(-2.5, 1.5, 0.15), r2=0.2, m=mat('#7a7f84', rough=0.3, metal=0.8)); cyl('bucket_water', 0.18, 0.01, '#3f5a70', loc=(-2.5, 1.5, 0.22), m=mat('#3f5a70', rough=0.05))
    poi('i_bucket', (-2.5, 1.5, 0.5))
    # mezzanine along the back with steel railing and the prototype lamps
    box('mezz_floor', (11, 2.4, 0.2), '#2f2d2a', loc=(0, 3.3, 2.7))
    for x in (-4.5, -1.5, 1.5, 4.5): box(f'mezz_col{x}', (0.18, 0.18, 2.6), '#2a2a2a', loc=(x, 2.2, 1.3), m=mat('#2a2a2a', rough=0.5, metal=0.6))
    box('rail_top', (11, 0.05, 0.05), '#1e1e1e', loc=(0, 2.12, 3.8), m=mat('#1e1e1e', rough=0.4, metal=0.7))
    for i in range(44): box(f'rail_bar{i}', (0.025, 0.025, 1.0), '#1e1e1e', loc=(-5.4 + i * 0.25, 2.12, 3.3))
    for i, x in enumerate([-3.8, -2.2, 2.4, 3.9]): box(f'lamp_bracket{i}', (0.05, 0.3, 0.05), '#c9a04a', loc=(x, 2.0, 3.85), m=mat('#c9a04a', rough=0.3, metal=1.0)); sph(f'rail_lamp{i}', 0.12, '#f6e2b8', loc=(x, 1.85, 3.95), m=mat('#f6e2b8', rough=0.05, emit='#ffd9a0', strength=4, alpha=0.9))
    box('lamp_bracket_x', (0.05, 0.3, 0.05), '#c9a04a', loc=(0.3, 2.0, 3.85), m=mat('#c9a04a', rough=0.3, metal=1.0))
    for i in range(5): box(f'lamp_shard{i}', (0.06, 0.012, 0.08), '#f6e2b8', loc=(0.3 + R.uniform(-0.15, 0.15), 1.9 + R.uniform(-0.1, 0.1), 3.82), rot=(R.uniform(0, 80), R.uniform(0, 80), 0), m=mat('#f6e2b8', rough=0.05, alpha=0.8))
    limb('red_fibre', (0.3, 1.86, 3.87), (0.36, 1.8, 3.72), 0.004, '#c94a3a', m=mat('#c94a3a', emit='#c94a3a', strength=0.6))
    poi('i_railing', (0.3, 1.9, 3.9))
    for i in range(5): box(f'mezz_desk{i}', (1.4, 0.7, 0.05), '#e9e4da', loc=(-4 + i * 2, 3.9, 3.55))
    # service stairs on the right, down behind the bar
    for i in range(12): box(f'step{i}', (0.9, 0.3, 0.06), '#2a2a2a', loc=(4.9, 3.0 - i * 0.26, 2.6 - i * 0.22), m=mat('#2a2a2a', rough=0.5, metal=0.6))
    limb('stair_rail', (4.45, 3.0, 3.5), (4.45, 0.2, 1.0), 0.02, '#1e1e1e')
    poi('i_stairs', (4.9, 1.6, 1.6))
    # bar on the right front, buffet on the left front
    box('bar', (0.7, 3.4, 1.1), '#1c1c1c', loc=(3.8, -0.4, 0.55), bevel=0.02)
    box('bar_top', (0.9, 3.6, 0.06), '#d9d6cf', loc=(3.8, -0.4, 1.13), m=mat('#e9e6e0', rough=0.2))
    for i in range(10): cyl(f'bottle{i}', 0.04, 0.32, R.choice(['#2a5a3a', '#6a2a1a', '#e9e0c0', '#3a3a6a']), loc=(5.2, -1.9 + i * 0.33, 1.4), m=mat(R.choice(['#2a5a3a', '#7a2a1a', '#d9d0a0']), rough=0.1, alpha=0.85))
    box('shelf_bottles', (0.3, 3.6, 0.04), '#3a3a3a', loc=(5.25, -0.4, 1.22))
    for i in range(6): cyl(f'barglass{i}', 0.035, 0.12, '#e9eef0', loc=(3.7, -1.5 + i * 0.3, 1.22), m=mat('#e9eef0', rough=0.05, alpha=0.4))
    box('buffet', (2.4, 0.9, 0.05), '#e9e4da', loc=(-3.2, -2.0, 0.85))
    for x in (-4.3, -2.1): box(f'buffet_leg{x}', (0.05, 0.8, 0.82), '#2a2a2a', loc=(x, -2.0, 0.41))
    for i in range(14): box(f'canape{i}', (0.08, 0.08, 0.03), R.choice(['#e9a07a', '#f0e6c8', '#8ab07a']), loc=(-4.2 + (i % 7) * 0.3, -2.25 + (i // 7) * 0.4, 0.9))
    poi('i_buffet', (-3.2, -2.0, 1.1))
    # the landing point: chalk outline + broken wine glass splashed to the wall
    for i, (a, b2) in enumerate([((-0.6, 0.9), (0.5, 1.1)), ((0.5, 1.1), (0.7, 0.4)), ((0.7, 0.4), (0.1, 0.2)), ((0.1, 0.2), (-0.5, 0.5)), ((-0.5, 0.5), (-0.6, 0.9)), ((0.5, 1.1), (1.0, 1.5)), ((-0.6, 0.9), (-1.1, 1.3))]):
        limb(f'chalk{i}', (a[0], a[1], 0.006), (b2[0], b2[1], 0.006), 0.018, '#f0ede6', m=mat('#f0ede6', rough=0.9))
    for i in range(7): box(f'wine_shard{i}', (0.04, 0.03, 0.01), '#e9eef0', loc=(-1.2 + R.uniform(-0.25, 0.25), 1.8 + R.uniform(-0.2, 0.2), 0.008), rot=(0, 0, R.uniform(0, 90)), m=mat('#e9eef0', rough=0.05, alpha=0.5))
    sph('wine_pool', 0.35, '#5a0f18', loc=(-1.25, 1.95, 0.004), scale=(1.4, 0.7, 0.01), m=mat('#4a0c14', rough=0.05))
    poi('i_floor', (0.1, 0.8, 0.3))
    # jacket on a chair, Greta's camera on a high table, the bagged cufflink
    chair('chair_jacket', (-1.8, -0.6, 0), rot=20)
    box('jacket', (0.5, 0.12, 0.6), '#2a3040', loc=(-1.8, -0.45, 0.78), rot=(0, 0, 20), bevel=0.04)
    poi('i_jacket', (-1.8, -0.5, 1.1))
    cyl('high_table', 0.35, 0.04, '#e9e4da', loc=(1.8, -1.2, 1.08)); limb('high_table_leg', (1.8, -1.2, 1.06), (1.8, -1.2, 0), 0.04, '#2a2a2a')
    box('camera_body', (0.16, 0.09, 0.11), '#1a1a1a', loc=(1.75, -1.2, 1.16), bevel=0.01); cyl('camera_lens', 0.04, 0.08, '#2a2a2a', loc=(1.75, -1.27, 1.16), rot=(90, 0, 0))
    poi('i_camera', (1.75, -1.2, 1.35))
    cyl('evid_stand', 0.3, 0.04, '#2a2a2a', loc=(0.6, -2.0, 0.9)); limb('evid_stand_leg', (0.6, -2.0, 0.88), (0.6, -2.0, 0), 0.03, '#2a2a2a')
    evidence_bag('cufflink_bag', (0.6, -2.0, 0.94), rot=-15)
    cyl('cufflink', 0.025, 0.012, '#c9ccd0', loc=(0.6, -2.0, 0.965), m=mat('#c9ccd0', rough=0.15, metal=1.0))
    poi('i_cufflink', (0.6, -2.0, 1.15))
    # glass lamps of the collection hanging over the floor
    for i, (x, y) in enumerate([(-2.5, -0.5), (-0.5, -1.0), (1.3, 0.3), (2.6, -1.8), (-3.8, 0.8)]): glass_lamp(f'collection{i}', (x, y, 3.4), color=R.choice(['#ffd9a0', '#ffc27a', '#ffe8c0']))
    # rainy street through the left window
    box('street', (6, 30, 0.05), '#1a1f26', loc=(-9.0, 0, -0.03), m=mat('#1a2028', rough=0.08))
    facade('opposite', -12.5, 0.5, 9, 14, '#8a6a5a', floors=5, face=-90, lit=((1, 1), (2, 3), (3, 0), (4, 2)))
    cyl('street_lamp', 0.06, 4.2, '#1a1a1a', loc=(-7.0, 1.5, 2.1)); sph('street_lamp_head', 0.18, '#ffd9a0', loc=(-7.0, 1.5, 4.25), m=mat('#ffd9a0', emit='#ffb860', strength=6))
    box('front_kerb', (11.2, 0.3, 0.3), '#5a5650', loc=(0, -3.75, 0.15))
    spot('livia', (2.9, 0.6, 0), -40); spot('bruno', (4.4, -1.0, 0), -90); spot('sergio', (-3.6, -0.6, 0), 40)
    spot('greta', (1.0, -1.7, 0), 0); spot('valtorta', (-0.6, -2.6, 0), 10); spot('brivio', (-1.4, -2.7, 0), 15); spot('colombo', (-2.6, -2.4, 0), 30)
    light('sky', (0, -6, 12), 'hemi', color='#3a4a6a', intensity=0.45)
    light('street', (-7.0, 1.5, 4.0), 'point', color='#ffb860', intensity=8, distance=12)
    light('lamps', (0, -0.6, 3.2), 'point', color='#ffc98a', intensity=10, distance=10)
    light('rail', (0.3, 1.6, 3.6), 'point', color='#ffd9a0', intensity=5, distance=6)
    light('bar', (3.8, -0.4, 2.6), 'point', color='#ffb070', intensity=5, distance=6)
    camera((-1.4, -11.5, 6.8), (0.4, 0.8, 1.6))
    join_static()
    export(os.path.join(OUT, 'scene_isola.glb'))

# ------------------------------------------------------------------ case 3 — Città Studi
def scene_studi():
    reset()
    box('floor', (10, 7.5, 0.1), '#c9c3b2', loc=(0, 0.5, -0.05), m=mat('#c9c3b2', rough=0.45))
    for i in range(10):
        for j in range(8): box(f'tile{i}_{j}', (0.98, 0.93, 0.01), '#d6d0c0' if (i + j) % 2 else '#c3bdab', loc=(-4.5 + i, -2.8 + j * 0.93, 0.004))
    wall('wb', (-5, 4.25), (5, 4.25), 3.6, '#e6e1d2', holes=[(0.08, 0.28, 1.0, 3.0), (0.4, 0.6, 1.0, 3.0), (0.72, 0.92, 1.0, 3.0)])
    wall('wl', (-5, -3.25), (-5, 4.25), 3.6, '#ddd7c6')
    wall('wr', (5, -3.25), (5, 4.25), 3.6, '#ddd7c6', holes=[(0.6, 0.78, 0.0, 2.2)])
    for i, x in enumerate([-3.2, 0, 3.2]):
        box(f'sill{i}', (2.1, 0.3, 0.06), '#bdb7a6', loc=(x, 4.1, 1.0))
        box(f'winframe{i}', (0.05, 0.1, 2.0), '#6a7a6a', loc=(x, 4.25, 2.0))
    box('outside_trees', (12, 0.4, 6), '#7a9a5a', loc=(0, 9, 1.5), m=mat('#7a9a5a', rough=0.9))
    facade('opposite_inst', 0, 14, 16, 12, '#c98a5a', floors=4, face=180, ringhiera=False, shutters='#6a5a4a')
    # benches with glassware
    for b_i, (x, y) in enumerate([(-2.6, 1.5), (1.2, 1.5)]):
        box(f'bench{b_i}', (3.0, 1.1, 0.9), '#e9e9e4', loc=(x, y, 0.45), bevel=0.01)
        box(f'benchtop{b_i}', (3.1, 1.2, 0.04), '#2a2d30', loc=(x, y, 0.92), m=mat('#2a2d30', rough=0.3))
        box(f'shelf_glass{b_i}', (3.0, 0.3, 0.03), '#e9e9e4', loc=(x, y, 1.6))
        for k in range(8):
            gx = x - 1.3 + k * 0.37; kind = k % 3
            if kind == 0: cyl(f'flask{b_i}{k}', 0.08, 0.2, '#e9f2f4', loc=(gx, y + 0.1, 1.04), r2=0.025, m=mat('#e9f2f4', rough=0.05, alpha=0.45))
            elif kind == 1: cyl(f'beaker{b_i}{k}', 0.06, 0.14, '#e9f2f4', loc=(gx, y + 0.1, 1.01), m=mat('#e9f2f4', rough=0.05, alpha=0.45))
            else: cyl(f'bottle_r{b_i}{k}', 0.05, 0.2, '#8a5a2a', loc=(gx, y, 1.72), m=mat('#8a5a2a', rough=0.1, alpha=0.85))
    # Elisa's bench: thermos, printout, stool
    cyl('thermos', 0.045, 0.28, '#3a7a4a', loc=(-2.2, 1.2, 1.08), m=mat('#3a7a4a', rough=0.3, metal=0.3)); cyl('thermos_cap', 0.047, 0.06, '#e9e9e4', loc=(-2.2, 1.2, 1.25))
    poi('i_thermos', (-2.2, 1.2, 1.4))
    box('printout', (0.21, 0.297, 0.003), '#ffffff', loc=(-3.0, 1.1, 0.945), rot=(0, 0, 8))
    for i in range(6): box(f'print_line{i}', (0.16, 0.008, 0.002), '#3a3a3a', loc=(-3.0, 1.2 - i * 0.03, 0.948), rot=(0, 0, 8))
    poi('i_printout', (-3.0, 1.1, 1.1))
    stool('stool_elisa', (-2.4, 0.6), color='#3a3a3a')
    # chromatograph on a side bench (left)
    box('instr_bench', (1.0, 2.4, 0.9), '#e9e9e4', loc=(-4.4, -0.8, 0.45))
    box('chromatograph', (0.7, 0.6, 0.55), '#d9dcd9', loc=(-4.4, -0.5, 1.2), bevel=0.03)
    box('chrom_screen', (0.02, 0.35, 0.22), '#1a3a4a', loc=(-4.04, -0.5, 1.3), m=mat('#1a3a4a', emit='#3a9ac0', strength=1.2))
    box('chrom_door', (0.02, 0.4, 0.3), '#9aa0a4', loc=(-4.04, -0.9, 1.15))
    poi('i_instrument', (-4.0, -0.5, 1.6))
    # kitchenette (front right): counter, sink, kettle, mugs
    box('kitchen', (2.2, 0.7, 0.9), '#e9e4da', loc=(3.6, -2.4, 0.45))
    box('kitchen_top', (2.3, 0.75, 0.04), '#8a8a84', loc=(3.6, -2.4, 0.92), m=mat('#9a9a94', rough=0.25, metal=0.6))
    box('sink', (0.5, 0.4, 0.12), '#b9bcbd', loc=(3.2, -2.4, 0.88), m=mat('#c9cccd', rough=0.2, metal=0.9))
    limb('tap', (3.2, -2.15, 0.94), (3.2, -2.3, 1.15), 0.015, '#c9cccd', m=mat('#c9cccd', rough=0.2, metal=0.9))
    cyl('mug_m', 0.045, 0.1, '#3a8a5a', loc=(3.15, -2.45, 0.88)); box('mug_letter', (0.04, 0.005, 0.04), '#f0f0f0', loc=(3.15, -2.5, 0.89))
    cyl('kettle', 0.09, 0.22, '#e9e9e4', loc=(4.2, -2.35, 1.05), r2=0.07)
    box('fridge', (0.7, 0.7, 1.6), '#f0efe9', loc=(4.6, -1.5, 0.8), bevel=0.03)
    poi('i_sink', (3.2, -2.4, 1.1))
    # drug cabinet with its register (right wall)
    box('cabinet', (0.5, 1.2, 1.9), '#e9e9e4', loc=(4.7, 1.5, 0.95), bevel=0.02)
    box('cabinet_glass', (0.02, 1.0, 0.9), '#cfe0e6', loc=(4.44, 1.5, 1.35), m=mat('#cfe0e6', rough=0.05, alpha=0.35))
    for i in range(6): box(f'pillbox{i}', (0.2, 0.12, 0.06), R.choice(['#e9e4da', '#d94a3a', '#3a6ab0']), loc=(4.65, 1.1 + i * 0.15, 1.2 + (i % 2) * 0.3))
    box('lectern', (0.45, 0.4, 1.1), '#7a6a5a', loc=(4.1, 2.6, 0.55)); box('register_book', (0.36, 0.28, 0.04), '#2a4a7a', loc=(4.1, 2.6, 1.13), rot=(15, 0, 0))
    poi('i_register', (4.1, 2.6, 1.35))
    # committee minutes on a side table, blister bag on a trolley, the basil on the sill
    cyl('side_table', 0.3, 0.04, '#8a7a6a', loc=(-4.2, -2.6, 0.7)); limb('side_leg', (-4.2, -2.6, 0.68), (-4.2, -2.6, 0), 0.03, '#3a3a3a')
    box('minutes', (0.21, 0.297, 0.01), '#f4f0e6', loc=(-4.2, -2.6, 0.73), rot=(0, 0, -20))
    poi('i_minutes', (-4.2, -2.6, 0.95))
    box('trolley', (0.6, 0.4, 0.03), '#b9bcbd', loc=(2.3, -0.8, 0.85), m=mat('#c9cccd', rough=0.3, metal=0.8))
    for x in (2.05, 2.55):
        for y in (-0.95, -0.65): limb(f'trolley_leg{x}{y}', (x, y, 0.84), (x, y, 0.05), 0.012, '#9a9c9d')
    evidence_bag('blister_bag', (2.3, -0.8, 0.88), rot=30)
    box('blister', (0.09, 0.05, 0.01), '#c9ccd0', loc=(2.3, -0.8, 0.9), m=mat('#c9ccd0', rough=0.2, metal=0.7))
    poi('i_blister', (2.3, -0.8, 1.1))
    cyl('pot', 0.09, 0.14, '#b8623a', loc=(3.0, 4.1, 1.1), r2=0.11)
    for i in range(7): sph(f'basil{i}', 0.06, '#4a8a3a', loc=(3.0 + R.uniform(-0.08, 0.08), 4.1 + R.uniform(-0.08, 0.08), 1.25 + R.uniform(0, 0.12)), scale=(1, 0.6, 0.5))
    poi('i_plant', (3.0, 4.0, 1.45))
    box('fume_hood', (1.4, 0.8, 2.3), '#e9e9e4', loc=(0.4, 3.8, 1.15), bevel=0.02); box('hood_glass', (1.2, 0.02, 0.6), '#cfe0e6', loc=(0.4, 3.39, 1.3), m=mat('#cfe0e6', rough=0.05, alpha=0.35))
    for i in range(4): box(f'ceiling_light{i}', (1.4, 0.25, 0.05), '#ffffff', loc=(-3 + i * 2, 0.5, 3.55), m=mat('#ffffff', emit='#fff6e8', strength=2))
    box('front_kerb', (10.2, 0.3, 0.3), '#8a8478', loc=(0, -3.4, 0.15))
    spot('matteo', (-3.7, 0.2, 0), 50); spot('sormani', (0.4, 0.2, 0), 0); spot('basile', (3.6, 0.0, 0), -60)
    spot('elisa', (-1.6, -0.6, 0), 20); spot('valtorta', (2.0, -2.2, 0), -10); spot('brivio', (-0.6, -2.5, 0), 0); spot('colombo', (0.6, -2.6, 0), 0)
    light('sky', (0, -6, 12), 'hemi', color='#f2e2c4', intensity=0.8)
    light('sun', (-6, 14, 5), 'dir', color='#ffc47a', intensity=2.0, target=(0, 0, 0))
    light('fill', (0, 0.5, 3.2), 'point', color='#fff6e8', intensity=4, distance=9)
    camera((-0.8, -9.8, 5.4), (0.2, 0.6, 0.9))
    join_static()
    export(os.path.join(OUT, 'scene_studi.glb'))

# ------------------------------------------------------------------ case 4 — Brera
def scene_brera():
    reset()
    snow = mat('#e9eef4', rough=0.6)
    box('yard', (14.2, 26, 0.1), '#e9eef4', loc=(0, -6, -0.05), m=snow)
    for i in range(30): sph(f'drift{i}', R.uniform(0.2, 0.5), '#e9eef4', loc=(R.choice([-6.6, 6.6]) + R.uniform(-0.3, 0.3), R.uniform(-4, 6), 0), scale=(1.4, 1, 0.35), m=snow)
    # surrounding Brera facades with lit windows and snow on the ledges
    facade('north', 0, 7.2, 14, 13, '#c98a5a', floors=4, face=0, ringhiera=False, shutters='#5a4a3a', lit=((0, 1), (1, 4), (2, 2), (3, 6), (1, 7)))
    facade('west', -7.2, 1.0, 12, 13, '#d9b07a', floors=4, face=-90, ringhiera=True, lit=((2, 1), (3, 4)))
    facade('east', 7.2, 1.0, 12, 13, '#b97a5a', floors=4, face=90, ringhiera=True, lit=((1, 2), (2, 5)))
    for f in range(4): box(f'snow_ledge{f}', (14, 0.4, 0.06), '#f4f7fa', loc=(0, 6.75, 0.6 + f * 3.1 + 0.02), m=snow)
    # the archive: a low brick outbuilding with door, broken window, mat
    box('archive', (4.2, 3.0, 3.0), '#9a5a40', loc=(1.5, 4.3, 1.5), m=mat('#8a4a34', rough=0.9))
    box('archive_roof', (4.5, 3.3, 0.15), '#3a3430', loc=(1.5, 4.3, 3.05)); box('archive_roof_snow', (4.5, 3.3, 0.12), '#f4f7fa', loc=(1.5, 4.3, 3.18), m=snow)
    door = pivot('archive_door', loc=(0.9, 2.78, 0), rot=(0, 0, -25))
    box('door_leaf', (1.0, 0.07, 2.2), '#3f4a40', loc=(0.5, 0, 1.1), parent=door, bevel=0.01)
    box('door_dark', (1.0, 0.02, 2.2), '#0e0e10', loc=(1.4, 2.8, 1.1), m=mat('#0e0e10', rough=1))
    box('win_frame', (0.6, 0.08, 0.6), '#3f4a40', loc=(2.6, 2.77, 1.4))
    for i in range(6): box(f'win_shard{i}', (0.06, 0.01, 0.08), '#cfe0e6', loc=(2.6 + R.uniform(-0.15, 0.15), 2.95 + R.uniform(0, 0.2), 0.03), rot=(R.uniform(0, 80), 0, R.uniform(0, 90)), m=mat('#cfe0e6', rough=0.05, alpha=0.6))
    box('win_glass_left', (0.22, 0.01, 0.4), '#cfe0e6', loc=(2.45, 2.75, 1.45), m=mat('#cfe0e6', rough=0.05, alpha=0.5))
    poi('i_window', (2.6, 2.6, 1.5))
    box('doormat', (0.9, 0.55, 0.03), '#6a4a2a', loc=(1.4, 2.35, 0.02), rot=(0, 0, 4)); box('mat_dry', (0.08, 0.04, 0.005), '#3a2a1a', loc=(1.55, 2.3, 0.04))
    poi('i_mat', (1.4, 2.35, 0.3))
    for i in range(3): box(f'box_open{i}', (0.5, 0.4, 0.35), '#b08a5a', loc=(1.2 + i * 0.55, 3.6, 0.2 + (i % 2) * 0.35))
    poi('i_boxes', (1.7, 3.4, 0.8))
    box('crate', (0.6, 0.5, 0.5), '#8a6a4a', loc=(0.3, 2.3, 0.25)); box('report_pages', (0.21, 0.297, 0.01), '#f4f0e6', loc=(0.3, 2.3, 0.51), rot=(0, 0, 12))
    poi('i_report', (0.3, 2.3, 0.75))
    # footprints in the snow, gate to door and back
    for i in range(14):
        t = i / 13; x = -4.2 + t * 5.4; y = -3.6 + t * 5.6
        sph(f'fp_in{i}', 0.09, '#b9c4d2', loc=(x + (0.12 if i % 2 else -0.12), y, 0.004), scale=(0.7, 1.6, 0.05), rot=(0, 0, -44), m=mat('#aab6c6', rough=0.8))
        sph(f'fp_out{i}', 0.09, '#b9c4d2', loc=(x + 0.4 + (0.12 if i % 2 else -0.12), y - 0.3, 0.004), scale=(0.7, 1.6, 0.05), rot=(0, 0, 136), m=mat('#aab6c6', rough=0.8))
    poi('i_snow', (-1.4, -0.9, 0.3))
    # gate (portone) and porter's lodge with the coat
    box('gate_arch', (3.0, 0.6, 4.0), '#7a6a5a', loc=(-4.6, -4.6, 2.0)); box('gate_dark', (2.0, 0.62, 3.0), '#1a1a1c', loc=(-4.6, -4.6, 1.5))
    box('lodge', (2.0, 1.6, 2.6), '#d9cdb8', loc=(-5.6, -1.8, 1.3)); box('lodge_window', (0.02, 1.0, 0.8), '#ffd9a0', loc=(-4.59, -1.8, 1.5), m=mat('#ffd9a0', emit='#ffb860', strength=3))
    box('coat_hook', (0.05, 0.05, 0.2), '#2a2a2a', loc=(-4.55, -1.0, 2.1))
    box('coat', (0.12, 0.5, 1.1), '#3a3a3e', loc=(-4.52, -1.0, 1.45), bevel=0.04); box('coat_pocket', (0.02, 0.06, 0.03), '#c9a04a', loc=(-4.45, -1.1, 1.75))
    poi('i_coat', (-4.4, -1.0, 1.5))
    # courtyard camera on a bracket, the snowed-in bicycle
    limb('cam_pole', (5.6, -0.8, 0), (5.6, -0.8, 3.0), 0.05, '#2a2a2a'); box('cam_body', (0.3, 0.14, 0.14), '#e9e9e4', loc=(5.4, -0.8, 3.05), rot=(0, 15, 160), bevel=0.02)
    sph('cam_led', 0.02, '#ff3020', loc=(5.25, -0.85, 3.05), m=mat('#ff3020', emit='#ff3020', strength=4))
    poi('i_webcam', (5.4, -0.8, 2.8))
    bike = pivot('bike', loc=(-5.6, 3.2, 0), rot=(0, 0, 80))
    for x in (-0.5, 0.5): torus(f'wheel{x}', 0.33, 0.025, '#1a1a1a', loc=(x, 0, 0.35), parent=bike, rot=(90, 0, 0))
    limb('bike_frame', (-0.5, 0, 0.35), (0.3, 0, 0.75), 0.02, '#7a2a2a', parent=bike); limb('bike_frame2', (0.5, 0, 0.35), (0.0, 0, 0.75), 0.02, '#7a2a2a', parent=bike)
    box('bike_snow', (1.2, 0.2, 0.08), '#f4f7fa', loc=(0, 0, 0.82), parent=bike, m=snow)
    poi('i_bike', (-5.6, 3.2, 0.9))
    for i in range(3): cyl(f'lamp_post{i}', 0.05, 3.2, '#1a1a1a', loc=(-2 + i * 3.5, -2.8 + i * 0.5, 1.6)); sph(f'lamp_post_head{i}', 0.16, '#ffd9a0', loc=(-2 + i * 3.5, -2.8 + i * 0.5, 3.25), m=mat('#ffd9a0', emit='#ffb860', strength=6))
    spot('valtorta', (-3.2, -1.8, 0), 40); spot('sangalli', (-0.6, -2.6, 0), 0); spot('ottavio', (3.4, 1.6, 0), -40)
    spot('lucia', (-4.6, -0.2, 0), 60); spot('brivio', (0.8, -3.2, 0), -10); spot('colombo', (2.2, -3.0, 0), -20)
    light('sky', (0, -6, 12), 'hemi', color='#5a6a90', intensity=0.55)
    light('moon', (-8, -10, 14), 'dir', color='#bcd0ff', intensity=0.9, target=(0, 2, 0))
    for i in range(3): light(f'post{i}', (-2 + i * 3.5, -2.8 + i * 0.5, 3.1), 'point', color='#ffb860', intensity=6, distance=9)
    light('lodge', (-4.3, -1.8, 1.6), 'point', color='#ffb860', intensity=3, distance=5)
    camera((-1.5, -12.5, 7.5), (0.4, 0.8, 1.0))
    join_static()
    export(os.path.join(OUT, 'scene_brera.glb'))

SCENES = {'ripa': scene_ripa, 'isola': scene_isola, 'studi': scene_studi, 'brera': scene_brera}


if __name__ == '__main__':
    want = args() or list(SCENES)
    for k in want: SCENES[k]()
