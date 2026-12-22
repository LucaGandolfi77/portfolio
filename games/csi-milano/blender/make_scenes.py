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

SCENES = {'ripa': scene_ripa}

if __name__ == '__main__':
    want = args() or list(SCENES)
    for k in want: SCENES[k]()
