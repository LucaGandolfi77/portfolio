"""Reruns (the enemies: photocopied people-shaped leftovers of things unsaid) and Echoes (the allies). One small glb each.
blender -b -P make_echoes.py [-- name ...]. Every model has pivots Root > Body (bobbed by the game) and a glowing speech-bubble 'Face' (tinted by mood)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

PAPER, INK, CREAM = '#efe8d4', '#14233f', '#f4ead2'
def face(body, loc=(0, -0.3, 0.7), s=1.0, color='#fffbe8', eyes=True, mood='flat'):
    f = pivot('Face', loc, body)
    sph('Bubble', 0.26 * s, color, (0, 0, 0), f, scale=(1.25, 0.45, 0.95), seg=(14, 8), emit=color, rot=(0, 0, 0))
    wedge('Tail', (0.14 * s, 0.08 * s, 0.16 * s), color, (-0.08 * s, -0.01, -0.24 * s), f, rot=(0, 0, 0))
    if eyes:
        for sx in (-1, 1): sph('Eye', 0.032 * s, INK, (sx * 0.1 * s, -0.11 * s, 0.03 * s), f, scale=(0.8, 0.4, 1.2), seg=(6, 5))
        box('Mouth', (0.12 * s if mood == 'flat' else 0.08 * s, 0.01, 0.018 * s), INK, (0, -0.11 * s, -0.07 * s), f)
    return f

def legs(body, color, z=0.0, spread=0.14, h=0.35, shoe='#e8e4d8'):
    for s, n in ((-1, 'LegL'), (1, 'LegR')):
        p = pivot(n, (s * spread, 0, z), body); cyl(n + 'M', 0.06, h, color, (0, 0, -h / 2), p, seg=8); box(n + 'S', (0.13, 0.2, 0.07), shoe, (0, -0.04, -h), p, bevel=0.02)
def arms(body, color, z=0.6, spread=0.3, h=0.35, hand=PAPER):
    for s, n in ((-1, 'ArmL'), (1, 'ArmR')):
        p = pivot(n, (s * spread, 0, z), body); cyl(n + 'M', 0.05, h, color, (0, 0, -h / 2), p, seg=8); sph(n + 'H', 0.07, hand, (0, 0, -h), p, seg=(7, 5))
def base(name, role='enemy', scale=1.0, tier='normal'):
    root = pivot(name, extras={'role': role, 'id': name, 'tier': tier}); body = pivot('Body', (0, 0, 0), root); return root, body

M = {}
def model(fn): M[fn.__name__] = fn; return fn

# ---------------- gym ----------------
@model
def dodgeling(b):
    sph('Ball', 0.45, '#d9482b', (0, 0, 0.75), b, seg=(14, 10)); [ring('Seam', 0.45, 0.012, '#f4ead2', (0, 0, 0.75), b, rot=(r, 0, 0), major=24, minor=4) for r in (0, 90)]
    face(b, (0, -0.4, 0.8), 0.9); legs(b, PAPER, 0.3, 0.17, 0.3); arms(b, PAPER, 0.7, 0.46, 0.3, '#d9482b')
@model
def whistle_wraith(b):
    sph('Whistle', 0.34, '#c8ccd6', (0, 0, 0.9), b, scale=(1.5, 0.9, 1), seg=(14, 8)); cyl('Mouth', 0.14, 0.36, '#c8ccd6', (0.5, 0, 0.9), b, rot=(0, 90, 0), seg=10); sph('Hole', 0.08, '#14233f', (0.1, -0.2, 1.05), b, seg=(6, 4))
    cyl('Cord', 0.02, 0.6, '#e0553a', (-0.45, 0, 0.55), b, rot=(0, 20, 0), seg=5); wedge('Scarf', (0.5, 0.05, 0.3), '#e0553a', (-0.5, 0, 0.35), b); face(b, (0, -0.32, 0.92), 0.9)
@model
def cone_head(b):
    cyl('Cone', 0.34, 0.9, '#f08a24', (0, 0, 0.85), b, r2=0.1, seg=12); cyl('Stripe', 0.26, 0.12, '#f4f1e6', (0, 0, 0.8), b, r2=0.22, seg=12); box('Base', (0.8, 0.8, 0.06), '#f08a24', (0, 0, 0.42), b, bevel=0.01)
    legs(b, PAPER, 0.42, 0.15, 0.32, '#f4f1e6'); face(b, (0, -0.3, 0.9), 0.75)
@model
def rim_rat(b):
    sph('Body', 0.35, PAPER, (0, 0.05, 0.4), b, scale=(1, 1.4, 0.9)); sph('Head', 0.22, PAPER, (0, -0.4, 0.45), b); [sph('Ear', 0.12, '#f2a8a8', (s * 0.15, -0.35, 0.68), b, scale=(1, 0.3, 1.2)) for s in (-1, 1)]
    ring('Rim', 0.3, 0.025, '#e0553a', (0, 0.0, 0.95), b, major=20); [cyl('Net', 0.01, 0.35, '#f4f1e6', (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.75), b, r2=0.01, seg=3) for a in (0, 1.57, 3.14, 4.71)]
    cyl('Tail', 0.025, 0.7, '#f2a8a8', (0, 0.6, 0.3), b, rot=(70, 0, 0), seg=5); face(b, (0, -0.52, 0.62), 0.6)
@model
def bleacher_brute(b):
    [box('Bench', (1.5 - i * 0.2, 0.5, 0.18), '#b9854a', (0, 0.1 * i, 0.3 + i * 0.4), b, bevel=0.03) for i in range(4)]; [box('Leg', (0.1, 0.1, 1.5), '#8a9099', (s * 0.62, 0.1, 0.8), b) for s in (-1, 1)]
    arms(b, '#b9854a', 1.5, 0.95, 0.9, PAPER); face(b, (0, -0.4, 1.55), 1.1); cyl('Pole', 0.04, 0.5, '#e0553a', (0, 0, 2.2), b, seg=5); box('Flag', (0.5, 0.02, 0.3), '#e0553a', (0.25, 0, 2.3), b)
@model
def overtime(b):   # boss: a walking scoreboard-clock with a whistle
    box('Board', (3.2, 0.5, 2.2), '#22252f', (0, 0, 2.6), b, bevel=0.08); box('Rim', (3.4, 0.4, 2.4), '#a8482f', (0, 0.12, 2.6), b, bevel=0.1)
    [box('Digit', (0.42, 0.05, 0.7), '#ffcc33', (x, -0.28, 2.9), b, emit='#ffcc33') for x in (-1.0, -0.4, 0.4, 1.0)]; sph('Colon', 0.06, '#ffcc33', (0, -0.3, 3.0), b, emit='#ffcc33', seg=(5, 4)); sph('Colon2', 0.06, '#ffcc33', (0, -0.3, 2.75), b, emit='#ffcc33', seg=(5, 4))
    ring('Clock', 0.6, 0.07, PAPER, (0, -0.3, 2.05), b, rot=(90, 0, 0)); box('Hand', (0.06, 0.05, 0.5), '#c4412b', (0, -0.36, 2.2), b); box('Hand2', (0.05, 0.05, 0.4), '#c4412b', (0.2, -0.36, 2.05), b, rot=(0, 70, 0))
    legs(b, '#22252f', 1.4, 0.7, 1.3, '#f2c230'); arms(b, '#22252f', 2.9, 1.8, 1.4, PAPER); cyl('Whistle', 0.18, 0.55, '#c8ccd6', (0, -0.55, 1.7), b, rot=(90, 0, 0), seg=10); face(b, (0, -0.45, 1.5), 1.3)
# ---------------- cafeteria ----------------
@model
def tray_troll(b):
    [box('Tray', (0.75, 0.55, 0.06), c, (0, 0, 0.35 + i * 0.28), b, bevel=0.025) for i, c in enumerate(['#5fb59f', '#e0553a', '#5fb59f', '#f2c230'])]; face(b, (0, -0.33, 0.7), 0.8); legs(b, PAPER, 0.3, 0.2, 0.28); arms(b, PAPER, 0.8, 0.45, 0.35)
    cyl('Fork', 0.025, 0.7, '#c8ccd6', (0.6, -0.1, 1.0), b, rot=(0, 10, 0), seg=5)
@model
def mystery_meat(b):
    sph('Blob', 0.5, '#9a5a44', (0, 0, 0.5), b, scale=(1.2, 1.1, 0.85), seg=(12, 8)); [sph('Lump', 0.15, '#7a3f2f', (x, -0.3, 0.7 + z), b, seg=(6, 5)) for x, z in ((0.3, 0.1), (-0.3, 0), (0.1, 0.25))]
    sph('Gravy', 0.4, '#6a4a2a', (0, 0, 0.1), b, scale=(1.6, 1.4, 0.2), seg=(10, 5)); face(b, (0, -0.52, 0.55), 0.85); cyl('Fork', 0.03, 0.9, '#c8ccd6', (0.4, 0, 1.1), b, rot=(0, -12, 0), seg=5)
@model
def lunch_bell(b):
    sph('Dome', 0.45, '#e8c04a', (0, 0, 0.7), b, scale=(1, 1, 0.95), seg=(14, 9)); cyl('Skirt', 0.52, 0.2, '#e8c04a', (0, 0, 0.35), b, r2=0.45, seg=14); sph('Clapper', 0.1, '#6a4a2a', (0, 0, 0.2), b, seg=(6, 5)); cyl('Handle', 0.04, 0.2, '#6a4a2a', (0, 0, 1.2), b, seg=6)
    face(b, (0, -0.4, 0.7), 0.8); legs(b, PAPER, 0.2, 0.15, 0.2); arms(b, PAPER, 0.55, 0.5, 0.25)
@model
def milk_carton(b):
    box('Carton', (0.55, 0.55, 0.8), '#f4f1e6', (0, 0, 0.8), b, bevel=0.03); wedge('Top', (0.55, 0.55, 0.3), '#5fa8e0', (0, 0, 1.35), b); box('Band', (0.57, 0.57, 0.18), '#5fa8e0', (0, 0, 0.55), b)
    cyl('Straw', 0.03, 0.5, '#e0553a', (0.1, 0, 1.7), b, rot=(0, 15, 0), seg=5); face(b, (0, -0.3, 0.85), 0.75); legs(b, PAPER, 0.4, 0.15, 0.3); arms(b, PAPER, 0.8, 0.38, 0.3)
@model
def sloppy_giant(b):
    cyl('Pot', 0.8, 1.3, '#8a9099', (0, 0, 1.3), b, r2=0.65, seg=14); ring('Lip', 0.8, 0.05, '#c8ccd6', (0, 0, 1.95), b); sph('Soup', 0.7, '#e0553a', (0, 0, 1.95), b, scale=(1, 1, 0.12), seg=(12, 5))
    cyl('Ladle', 0.05, 1.8, '#c8ccd6', (0.9, -0.2, 1.7), b, rot=(0, 18, 0), seg=6); sph('Scoop', 0.22, '#c8ccd6', (1.2, -0.2, 2.55), b, scale=(1, 1, 0.5), seg=(8, 5)); arms(b, PAPER, 1.4, 0.9, 0.7); legs(b, '#8a9099', 0.7, 0.4, 0.7); face(b, (0, -0.7, 1.3), 1.2)
@model
def table_king(b):   # boss: a throne of tables and trays with a crown of forks
    box('Throne', (2.6, 1.2, 0.5), '#e8e4d8', (0, 0, 0.5), b, bevel=0.06); box('Back', (2.6, 0.3, 3.0), '#5fb59f', (0, 0.5, 2.0), b, bevel=0.08); [box('Tray', (2.0, 0.9, 0.08), c, (0, -0.1, 0.8 + i * 0.12), b, bevel=0.02) for i, c in enumerate(['#e0553a', '#f2c230'])]
    [cyl('Prong', 0.07, 1.0, '#c8ccd6', (x, 0.5, 3.8), b, r2=0.04, seg=6) for x in (-1.0, -0.5, 0, 0.5, 1.0)]; box('Crown', (2.4, 0.3, 0.25), '#c8ccd6', (0, 0.5, 3.4), b, bevel=0.04)
    sph('Torso', 0.8, '#e0553a', (0, 0, 1.8), b, scale=(1.1, 0.8, 1.1)); arms(b, '#e0553a', 2.2, 1.1, 1.2, PAPER); face(b, (0, -0.65, 2.6), 1.3)
# ---------------- auditorium ----------------
@model
def heckler(b):
    cyl('Mega', 0.3, 0.9, '#d9482b', (0, -0.1, 0.9), b, r2=0.12, rot=(-90, 0, 0), seg=12); cyl('Bell', 0.45, 0.4, '#d9482b', (0, -0.65, 0.9), b, r2=0.2, rot=(-90, 0, 0), seg=12); box('Handle', (0.12, 0.12, 0.35), '#22252f', (0, 0.2, 0.62), b, bevel=0.03)
    face(b, (0, 0.1, 1.35), 0.8); arms(b, PAPER, 0.8, 0.45, 0.3)
@model
def spotlight_moth(b):
    cyl('Lamp', 0.3, 0.7, '#22252f', (0, 0, 0.9), b, r2=0.4, rot=(-90, 0, 0), seg=12); sph('Lens', 0.34, '#fff2b0', (0, -0.38, 0.9), b, scale=(1, 0.3, 1), emit='#fff2b0', seg=(10, 6)); [sph('Wing', 0.4, '#f2c230', (s * 0.6, 0.3, 1.1), b, scale=(1, 0.1, 1.3), seg=(8, 6)) for s in (-1, 1)]
    [cyl('Ant', 0.015, 0.35, '#22252f', (s * 0.1, -0.1, 1.45), b, rot=(0, s * 25, 0), seg=4) for s in (-1, 1)]; face(b, (0, 0.2, 0.9), 0.5, eyes=False)
@model
def prompter(b):
    box('Book', (0.7, 0.18, 0.95), '#8c2f4a', (0, 0, 0.9), b, bevel=0.04); box('Pages', (0.64, 0.14, 0.88), PAPER, (0.02, 0.01, 0.9), b); sph('Ear', 0.16, '#f2c8a8', (0.45, -0.05, 1.0), b, scale=(0.5, 0.3, 1), seg=(6, 5))
    sph('Hood', 0.4, '#3a1423', (0, 0.15, 1.45), b, scale=(1, 0.8, 0.8)); face(b, (0, -0.15, 0.95), 0.75); legs(b, '#3a1423', 0.45, 0.14, 0.4); arms(b, '#3a1423', 0.9, 0.42, 0.3)
@model
def curtain_cat(b):
    sph('Body', 0.45, '#8c2f4a', (0, 0.1, 0.5), b, scale=(1, 1.4, 0.9)); sph('Head', 0.3, '#8c2f4a', (0, -0.45, 0.65), b); [cyl('Ear', 0.12, 0.2, '#8c2f4a', (s * 0.17, -0.45, 0.98), b, r2=0.01, seg=4) for s in (-1, 1)]
    box('Tassel', (0.5, 0.05, 0.12), '#f2c230', (0, -0.1, 0.9), b); cyl('Tail', 0.07, 0.9, '#8c2f4a', (0, 0.75, 0.7), b, rot=(-40, 0, 0), seg=6); face(b, (0, -0.72, 0.65), 0.6)
@model
def stagehand_golem(b):
    [box('Crate', (1.0 - i * 0.12, 1.0 - i * 0.12, 0.7), '#b9854a', (0, 0, 0.45 + i * 0.7), b, bevel=0.04) for i in range(3)]; ring('Rope', 0.6, 0.04, '#e8d8a8', (0, 0, 1.2), b, major=14); arms(b, '#b9854a', 1.8, 0.8, 0.9); legs(b, '#3a1423', 0.1, 0.3, 0.1); face(b, (0, -0.5, 1.9), 1.1)
    cyl('Hook', 0.04, 0.9, '#c8ccd6', (-1.0, 0, 1.2), b, seg=5)
@model
def diva(b):   # boss: a towering mic-and-gown figure made of curtain and light
    cyl('Gown', 1.7, 2.6, '#8c2f4a', (0, 0, 1.3), b, r2=0.7, seg=18); [box('Fold', (0.15, 0.1, 2.4), '#6b2338', (math.cos(a) * 1.15, math.sin(a) * 1.15, 1.3), b, rot=(0, 0, math.degrees(a))) for a in [i * 0.9 for i in range(7)]]
    sph('Torso', 0.7, '#f2c230', (0, 0, 3.1), b, scale=(1, 0.8, 1.1), emit='#c8982a', seg=(12, 8)); cyl('MicStand', 0.05, 2.2, '#c8ccd6', (-1.5, -0.6, 1.2), b, seg=6); sph('Mic', 0.22, '#22252f', (-1.5, -0.6, 2.4), b, seg=(8, 6))
    arms(b, '#f2c230', 3.4, 1.0, 1.4, PAPER); cyl('Halo', 1.0, 0.05, '#fff2b0', (0, 0.4, 4.6), b, emit='#fff2b0', seg=20); face(b, (0, -0.58, 3.5), 1.4)
# ---------------- field ----------------
@model
def cleat_crawler(b):
    sph('Shoe', 0.45, '#f4f1e6', (0, -0.1, 0.5), b, scale=(0.8, 1.5, 0.8), seg=(12, 8)); [cyl('Stud', 0.05, 0.18, '#3d7a45', (x, y, 0.1), b, seg=5) for x in (-0.18, 0.18) for y in (-0.5, 0, 0.5)]
    [cyl('Lace', 0.02, 0.5, '#22252f', (0, -0.1 - i * 0.18, 0.88), b, rot=(0, 90, 0), seg=4) for i in range(3)]; [cyl('Leg', 0.03, 0.6, '#22252f', (s * 0.45, y, 0.35), b, rot=(0, s * 50, 0), seg=4) for s in (-1, 1) for y in (-0.3, 0.3)]; face(b, (0, -0.75, 0.55), 0.55)
@model
def mascot_mimic(b):   # a sad costume suit with nobody inside: deliberately NOT Scrap (square head, no ears, hollow grin)
    box('Head', (0.9, 0.8, 0.8), '#c85a2a', (0, 0, 1.4), b, bevel=0.15); box('Jaw', (0.8, 0.5, 0.2), '#22252f', (0, -0.25, 1.1), b, bevel=0.04); [box('Tooth', (0.1, 0.05, 0.12), '#f4f1e6', (x, -0.5, 1.15), b) for x in (-0.28, -0.1, 0.1, 0.28)]
    [sph('Eye', 0.14, '#fff2b0', (s * 0.22, -0.4, 1.55), b, scale=(1, 0.4, 1), emit='#fff2b0', seg=(6, 5)) for s in (-1, 1)]; sph('Body', 0.45, '#c85a2a', (0, 0, 0.6), b, scale=(1.1, 0.9, 1.2)); arms(b, '#c85a2a', 0.85, 0.5, 0.5, '#f4f1e6'); legs(b, '#c85a2a', 0.2, 0.2, 0.2)
@model
def drum_major(b):
    cyl('Drum', 0.45, 0.6, '#e0553a', (0, 0, 0.75), b, seg=14); ring('Hoop', 0.46, 0.03, '#c8ccd6', (0, 0, 1.05), b, major=16); ring('Hoop', 0.46, 0.03, '#c8ccd6', (0, 0, 0.45), b, major=16); cyl('Hat', 0.28, 0.5, '#14233f', (0, 0, 1.4), b, r2=0.22, seg=10); sph('Plume', 0.1, '#f4f1e6', (0, 0, 1.72), b, seg=(6, 5))
    cyl('Baton', 0.025, 1.0, '#f2c230', (0.6, -0.15, 1.2), b, rot=(0, -15, 0), seg=5); face(b, (0, -0.42, 0.8), 0.75); legs(b, PAPER, 0.45, 0.15, 0.4, '#14233f'); arms(b, '#e0553a', 0.9, 0.5, 0.3)
@model
def yard_marker(b):
    cyl('Post', 0.22, 1.4, '#f4f1e6', (0, 0, 0.8), b, r2=0.16, seg=10); box('Plate', (0.8, 0.12, 0.6), '#22252f', (0, -0.22, 1.5), b, bevel=0.03); box('Num', (0.4, 0.02, 0.4), '#f4f1e6', (0, -0.29, 1.5), b); [box('Chain', (0.05, 0.05, 0.5), '#8a9099', (s * 0.5, 0, 0.5), b) for s in (-1, 1)]
    legs(b, PAPER, 0.15, 0.12, 0.15); arms(b, PAPER, 0.95, 0.3, 0.3); face(b, (0, -0.2, 0.9), 0.7)
@model
def scoreboard_spectre(b):
    box('Board', (1.8, 0.35, 1.3), '#22252f', (0, 0, 2.0), b, bevel=0.06); [box('Digit', (0.3, 0.04, 0.5), '#a8d8ff', (x, -0.2, 2.1), b, emit='#a8d8ff') for x in (-0.6, -0.2, 0.2, 0.6)]; cyl('Post', 0.12, 1.3, '#8a9099', (0, 0, 0.65), b, seg=8)
    arms(b, '#8a9099', 1.5, 1.0, 0.8); face(b, (0, -0.28, 1.5), 0.9); [cyl('Bulb', 0.06, 0.06, '#fff2b0', (x, -0.2, 2.8), b, rot=(90, 0, 0), emit='#fff2b0', seg=6) for x in (-0.6, -0.2, 0.2, 0.6)]
@model
def bigman(b):   # final boss: Principal Dunbar's replayed night: a stadium-light titan with a conductor's baton and a cracked clarinet
    [cyl('Tower', 0.28, 5.0, '#3a4560', (s * 1.1, 0, 2.5), b, seg=8) for s in (-1, 1)]; box('Rack', (3.4, 0.4, 1.2), '#22252f', (0, 0, 5.3), b, bevel=0.06)
    [cyl('Lamp', 0.16, 0.1, '#e9f4ff', (x, -0.25, y), b, rot=(90, 0, 0), emit='#e9f4ff', seg=10) for x in (-1.2, -0.6, 0, 0.6, 1.2) for y in (4.95, 5.4, 5.7)]
    sph('Torso', 1.0, '#1d2c4d', (0, 0, 2.3), b, scale=(1, 0.8, 1.3), seg=(12, 8)); [box('Button', (0.12, 0.05, 0.12), '#f2c230', (0, -0.78, 2.3 + z * 0.45), b) for z in (-1, 0, 1)]
    arms(b, '#1d2c4d', 3.0, 1.3, 1.8, PAPER); cyl('Baton', 0.05, 1.8, '#f4f1e6', (-1.7, -0.3, 1.4), b, rot=(0, 20, 0), seg=6); cyl('Clarinet', 0.07, 1.2, '#22252f', (1.7, -0.3, 1.3), b, rot=(0, -20, 0), seg=6)
    box('Field', (6, 6, 0.1), '#3d7a45', (0, -1, 0.05), b); face(b, (0, -0.85, 3.2), 1.6)
# ---------------- ally Echoes ----------------
@model
def sir_rally(b):   # Tank's Echo: a cheering knight of foam and pom-poms
    sph('Body', 0.55, '#2f6fd6', (0, 0, 0.9), b, scale=(1, 0.8, 1.2)); sph('Helm', 0.38, '#f4f1e6', (0, 0, 1.7), b, scale=(1, 1, 1.1)); box('Visor', (0.5, 0.1, 0.14), '#14233f', (0, -0.33, 1.7), b, bevel=0.03); cyl('Plume', 0.06, 0.5, '#e0553a', (0, 0, 2.2), b, r2=0.12, seg=6)
    arms(b, '#2f6fd6', 1.3, 0.7, 0.7, '#f4f1e6'); [sph('Pom', 0.2, '#f2c230', (s * 0.7, -0.1, 0.55), b, seg=(7, 5)) for s in (-1, 1)]; legs(b, '#14233f', 0.35, 0.2, 0.35)
@model
def footnote_fury(b):   # Priya's Echo: a winged scroll of angry citations
    cyl('Scroll', 0.3, 1.1, '#f4ead2', (0, 0, 1.0), b, rot=(0, 90, 0), seg=12); [cyl('Roll', 0.2, 0.1, '#8c2f4a', (s * 0.58, 0, 1.0), b, rot=(0, 90, 0), seg=10) for s in (-1, 1)]; [box('Wing', (0.9, 0.05, 0.5), '#7b4bb8', (s * 0.9, 0.1, 1.3), b, rot=(0, 0, s * 20), bevel=0.02) for s in (-1, 1)]
    [box('Line', (0.7, 0.01, 0.025), '#14233f', (0, -0.31, 0.85 + i * 0.12), b) for i in range(4)]; face(b, (0, -0.33, 1.05), 0.6, color='#fff2b0')
@model
def cut_paste_kid(b):   # Raven's Echo: scissors with a collage grin
    [box('Blade', (0.12, 0.04, 1.1), '#c8ccd6', (s * 0.14, 0, 1.45), b, rot=(0, 0, s * 12), bevel=0.01) for s in (-1, 1)]; [ring('Handle', 0.22, 0.05, '#e0553a', (s * 0.2, 0, 0.5), b, rot=(90, 0, 0)) for s in (-1, 1)]
    box('Scrap', (0.5, 0.03, 0.4), '#f2c230', (0.4, -0.1, 0.9), b, rot=(0, 20, 10)); box('Scrap', (0.4, 0.03, 0.5), '#5fb59f', (-0.4, -0.1, 1.2), b, rot=(0, -15, -10)); face(b, (0, -0.1, 0.9), 0.6)
@model
def griot(b):   # Amara's Echo: a talking-drum spirit
    cyl('Drum', 0.4, 0.9, '#a8723a', (0, 0, 0.9), b, r2=0.22, seg=12); cyl('Head', 0.43, 0.06, '#f4ead2', (0, 0, 1.38), b, seg=14); cyl('Head2', 0.28, 0.06, '#f4ead2', (0, 0, 0.42), b, seg=12); [cyl('Cord', 0.015, 0.95, '#e0553a', (math.cos(a) * 0.32, math.sin(a) * 0.32, 0.9), b, seg=3) for a in (0, 1.05, 2.1, 3.14, 4.19, 5.24)]
    cyl('Stick', 0.03, 0.7, '#2f9e6a', (0.5, -0.1, 1.4), b, rot=(0, 25, 0), seg=5); face(b, (0, -0.38, 0.95), 0.6, color='#ffe9b0'); [sph('Note', 0.06, '#2f9e6a', (s * 0.5, -0.2, 1.9), b, emit='#2f9e6a', seg=(5, 4)) for s in (-1, 1)]
@model
def pep_squad(b):
    [sph('Pom', 0.3, c, (s * 0.5, -0.05, 0.9), b, seg=(8, 6)) for s, c in ((-1, '#e0508c'), (1, '#f2c230'))]; sph('Body', 0.35, '#f4f1e6', (0, 0, 0.7), b, scale=(1, 0.8, 1.2)); face(b, (0, -0.26, 0.8), 0.65); legs(b, '#f4f1e6', 0.3, 0.12, 0.3); [cyl('Streamer', 0.01, 0.9, c, (s * 0.2, 0.1, 1.5), b, rot=(0, s * 20, 0), seg=3) for s, c in ((-1, '#e0508c'), (1, '#2f6fd6'))]
@model
def letterjack(b):
    box('Jacket', (0.9, 0.5, 1.1), '#14233f', (0, 0, 0.9), b, bevel=0.1); box('Sleeve', (0.28, 0.3, 0.9), '#f4f1e6', (-0.6, 0, 0.9), b, bevel=0.06); box('Sleeve', (0.28, 0.3, 0.9), '#f4f1e6', (0.6, 0, 0.9), b, bevel=0.06); box('Letter', (0.28, 0.02, 0.3), '#f2c230', (-0.2, -0.26, 1.1), b)
    face(b, (0, -0.3, 1.3), 0.6, color='#fffbe8'); legs(b, '#14233f', 0.35, 0.2, 0.35)
@model
def mixtape_muse(b):
    box('Tape', (0.9, 0.12, 0.6), '#e0553a', (0, 0, 0.9), b, bevel=0.04); [cyl('Reel', 0.15, 0.04, '#f4f1e6', (s * 0.22, -0.07, 0.95), b, rot=(90, 0, 0), seg=10) for s in (-1, 1)]; box('Label', (0.7, 0.01, 0.2), '#f4ead2', (0, -0.07, 0.72), b)
    [cyl('Ribbon', 0.01, 1.0, '#22252f', (s * 0.3, -0.05, 0.4), b, rot=(0, s * 15, 0), seg=3) for s in (-1, 1)]; face(b, (0, -0.1, 1.35), 0.55); [sph('Note', 0.05, '#2f9e6a', (s * 0.6, -0.1, 1.5), b, emit='#2f9e6a', seg=(5, 4)) for s in (-1, 1)]
@model
def hall_monitor(b):
    box('Sash', (0.6, 0.4, 1.0), '#f2c230', (0, 0, 0.95), b, bevel=0.1); sph('Badge', 0.12, '#c8ccd6', (0.15, -0.22, 1.2), b, scale=(1, 0.3, 1), seg=(7, 5)); sph('Head', 0.32, PAPER, (0, 0, 1.75), b); face(b, (0, -0.22, 1.75), 0.6); cyl('Whistle', 0.05, 0.2, '#c8ccd6', (-0.15, -0.28, 1.3), b, rot=(90, 0, 0), seg=6)
    legs(b, '#14233f', 0.45, 0.14, 0.4)
@model
def honor_roll(b):
    cyl('Cup', 0.3, 0.55, '#f2c230', (0, 0, 1.0), b, r2=0.45, seg=12); [ring('Handle', 0.2, 0.03, '#f2c230', (s * 0.5, 0, 1.05), b, rot=(0, 0, 0)) for s in (-1, 1)]; cyl('Stem', 0.07, 0.3, '#f2c230', (0, 0, 0.6), b, seg=8); box('Base', (0.55, 0.55, 0.12), '#14233f', (0, 0, 0.35), b, bevel=0.03)
    sph('Star', 0.14, '#fffbe8', (0, 0, 1.55), b, emit='#fffbe8', seg=(6, 4)); face(b, (0, -0.4, 1.0), 0.5, color='#fff7d8')
@model
def pop_quiz(b):
    box('Sheet', (0.8, 0.04, 1.0), PAPER, (0, 0, 0.95), b, rot=(0, 0, 4)); [box('Line', (0.55, 0.01, 0.025), '#14233f', (0, -0.03, 0.7 + i * 0.12), b) for i in range(5)]; sph('Mark', 0.17, '#e0553a', (0.2, -0.04, 1.2), b, scale=(1, 0.1, 1), emit='#e0553a', seg=(7, 5))
    face(b, (0, -0.05, 1.2), 0.55); legs(b, '#14233f', 0.5, 0.12, 0.45); arms(b, PAPER, 0.9, 0.45, 0.3)
@model
def bus_ghost(b):   # a little school-bus spirit, the cheerful one
    box('Bus', (1.1, 0.55, 0.65), '#f7b500', (0, 0, 0.75), b, bevel=0.1); [box('Win', (0.18, 0.02, 0.2), '#14233f', (-0.38 + i * 0.25, -0.28, 0.9), b) for i in range(4)]; box('Stripe', (1.12, 0.56, 0.05), '#14233f', (0, 0, 0.65), b); [cyl('Wheel', 0.14, 0.1, '#22252f', (x, y, 0.35), b, rot=(0, 90, 0), seg=8) for x in (-0.38, 0.38) for y in (-0.0,)]
    [cyl('Light', 0.06, 0.05, '#fffbe8', (s * 0.4, -0.29, 0.62), b, rot=(90, 0, 0), emit='#fffbe8', seg=6) for s in (-1, 1)]; face(b, (0, -0.1, 1.35), 0.5)

# ---------------- the Bell Tower (spring) ----------------
@model
def sticky_note(b):   # a yellow note with a curled corner and a pin, wearing its unsent message
    box('Note', (0.85, 0.05, 0.85), '#f7d94a', (0, 0, 0.95), b, bevel=0.01); wedge('Curl', (0.3, 0.05, 0.3), '#e0b82a', (0.28, -0.03, 0.62), b, rot=(0, 0, 180))
    [box('Line', (0.55 - i * 0.08, 0.01, 0.025), INK, (-0.05, -0.04, 1.2 - i * 0.14), b) for i in range(4)]; sph('Pin', 0.07, '#e0553a', (0, -0.05, 1.32), b, seg=(6, 5))
    face(b, (0, -0.06, 0.85), 0.55); legs(b, '#e0b82a', 0.5, 0.12, 0.4); arms(b, PAPER, 0.95, 0.5, 0.3)
@model
def pendulum(b):   # a clock pendulum on a rod, swinging a face
    box('Case', (0.5, 0.35, 1.7), '#6a4a2a', (0, 0.35, 1.0), b, bevel=0.04); cyl('Rod', 0.03, 1.5, '#c8ccd6', (0, -0.05, 1.2), b, seg=5)
    cyl('Bob', 0.42, 0.14, '#f2c230', (0, -0.05, 0.62), b, rot=(90, 0, 0), seg=18); ring('Rim', 0.42, 0.04, '#a8821a', (0, -0.12, 0.62), b, rot=(90, 0, 0), major=20)
    face(b, (0, -0.2, 0.62), 0.7); [cyl('Gear', 0.18, 0.05, '#c8ccd6', (0, 0.18, 1.7), b, rot=(90, 0, 0), seg=10)]; legs(b, '#6a4a2a', 0.15, 0.14, 0.15)
@model
def stone_bobcat(b):   # a gargoyle off the tower ledge: stone, square-jawed, definitely NOT a mascot
    box('Body', (0.9, 1.1, 0.8), '#8b8e99', (0, 0.1, 0.55), b, bevel=0.12); box('Head', (0.8, 0.7, 0.65), '#9a9da8', (0, -0.55, 1.0), b, bevel=0.1); [wedge('Ear', (0.22, 0.1, 0.35), '#8b8e99', (s * 0.28, -0.5, 1.5), b, rot=(0, 0, 0)) for s in (-1, 1)]
    [box('Wing', (0.7, 0.1, 0.9), '#767a86', (s * 0.75, 0.3, 1.0), b, rot=(0, s * 20, s * 25), bevel=0.03) for s in (-1, 1)]; [box('Paw', (0.25, 0.4, 0.15), '#8b8e99', (s * 0.3, -0.7, 0.1), b, bevel=0.03) for s in (-1, 1)]
    [sph('Eye', 0.09, '#fff2b0', (s * 0.2, -0.9, 1.1), b, scale=(1, 0.4, 1), emit='#fff2b0', seg=(6, 5)) for s in (-1, 1)]; box('Grin', (0.45, 0.05, 0.08), '#22252f', (0, -0.9, 0.82), b)
@model
def bullhorn(b):   # a tripod PA horn cluster that only knows one volume
    [cyl('Leg', 0.03, 1.3, '#22252f', (math.cos(a) * 0.3, math.sin(a) * 0.3, 0.6), b, rot=(math.degrees(math.sin(a)) * 0.0 + 12 * math.sin(a), -12 * math.cos(a), 0), seg=5) for a in (0, 2.1, 4.2)]
    [cyl('Horn', 0.1, 0.55, '#d9482b', (s * 0.3, -0.15, 1.45), b, r2=0.3, rot=(-90, 0, 0), seg=12) for s in (-1, 0, 1)]; box('Amp', (0.5, 0.4, 0.4), '#22252f', (0, 0.12, 1.3), b, bevel=0.04)
    face(b, (0, -0.25, 1.05), 0.6, color='#fff2b0'); [ring('Wave', 0.22 + i * 0.12, 0.012, '#fff2b0', (0, -0.55 - i * 0.12, 1.45), b, rot=(90, 0, 0), major=16, minor=3) for i in range(2)]
@model
def prefect_clock(b):   # elite: a hall prefect that is also a very angry wall clock
    cyl('Clock', 0.8, 0.28, '#f4ead2', (0, 0, 1.7), b, rot=(90, 0, 0), seg=24); ring('Frame', 0.82, 0.1, '#8c2f4a', (0, -0.04, 1.7), b, rot=(90, 0, 0), major=28, minor=8)
    box('Hand', (0.07, 0.04, 0.55), '#14233f', (0, -0.18, 1.95), b); box('Hand', (0.06, 0.04, 0.4), '#14233f', (0.2, -0.18, 1.7), b, rot=(0, 70, 0)); [sph('Tick', 0.04, '#14233f', (math.sin(a) * 0.65, -0.16, 1.7 + math.cos(a) * 0.65), b, seg=(4, 3)) for a in [i * math.pi / 6 for i in range(12)]]
    box('Sash', (0.4, 0.05, 1.2), '#f2c230', (0, -0.05, 0.75), b, bevel=0.03, rot=(0, 0, 12)); face(b, (0, -0.25, 1.45), 0.9); arms(b, '#14233f', 1.1, 1.0, 0.8, PAPER); legs(b, '#14233f', 0.7, 0.2, 0.7, '#f2c230')
@model
def last_bell(b):   # final boss: the Tower's own bell, cracked, wrapped in rope and unsaid goodbyes
    cyl('Bell', 1.15, 2.6, '#c9a13a', (0, 0, 2.2), b, r2=0.45, seg=24); cyl('Lip', 1.35, 0.35, '#a8821a', (0, 0, 0.95), b, r2=1.18, seg=24); sph('Crown', 0.5, '#c9a13a', (0, 0, 3.6), b, scale=(1, 1, 0.6), seg=(10, 6))
    box('Crack', (0.07, 0.05, 2.2), '#22252f', (0.35, -0.95, 2.0), b, rot=(0, 0, 14)); sph('Clapper', 0.28, '#6a4a2a', (0, 0, 0.7), b, seg=(8, 6)); cyl('Yoke', 0.12, 3.4, '#6a4a2a', (0, 0, 3.9), b, rot=(0, 90, 0), seg=8)
    [cyl('Post', 0.12, 4.2, '#6a4a2a', (s * 1.6, 0, 2.1), b, seg=8) for s in (-1, 1)]; [cyl('Gear', 0.5, 0.1, '#c8ccd6', (s * 1.1, -0.2, 3.9), b, rot=(90, 0, 0), seg=12) for s in (-1, 1)]; [sph('Note', 0.09, '#fff2b0', (math.cos(a) * 1.7, -0.3, 1.2 + (a % 2) * 1.5), b, emit='#fff2b0', seg=(5, 4)) for a in (0.5, 1.7, 2.9, 4.1, 5.3)]
    cyl('Rope', 0.05, 1.8, '#e8d8a8', (0.5, -0.3, 0.7), b, rot=(0, 15, 0), seg=5); face(b, (0, -1.12, 2.4), 1.6)

# ---------------- spring side places: the Stacks (library), the Deep End (pool), the Studio (art room) ----------------
@model
def overdue_notice(b):   # a pink slip with a stamp and a very long list of fines
    box('Slip', (0.8, 0.05, 1.1), '#f4b8c8', (0, 0, 1.0), b, bevel=0.01); [box('Line', (0.55 - (i % 2) * 0.15, 0.01, 0.03), INK, (-0.05, -0.04, 1.4 - i * 0.13), b) for i in range(6)]
    cyl('Stamp', 0.14, 0.12, '#d9482b', (0.2, -0.08, 0.7), b, rot=(90, 0, 0), seg=10); face(b, (0, -0.06, 0.95), 0.5); legs(b, '#c8869a', 0.5, 0.12, 0.45); arms(b, '#f4b8c8', 1.0, 0.5, 0.3)
@model
def card_catalog(b):   # a drawer cabinet that opens its mouths
    box('Cab', (0.9, 0.6, 1.2), '#7a5232', (0, 0.05, 0.75), b, bevel=0.05); [box('Drawer', (0.4, 0.04, 0.3), '#8a6a3a', (-0.22 + (i % 2) * 0.44, -0.27, 0.45 + (i // 2) * 0.35), b, bevel=0.02) for i in range(6)]; [box('Knob', (0.1, 0.03, 0.05), '#d9b04a', (-0.22 + (i % 2) * 0.44, -0.3, 0.45 + (i // 2) * 0.35), b) for i in range(6)]
    [box('Card', (0.18, 0.02, 0.26), '#f4f1e6', (-0.3 + i * 0.3, -0.31, 1.45), b, rot=(0, 0, 10 * (i - 1))) for i in range(3)]; face(b, (0, -0.32, 1.05), 0.6); legs(b, '#5a3a22', 0.15, 0.25, 0.15)
@model
def shush_ghost(b):   # a bedsheet librarian with a finger on its lips
    cyl('Sheet', 0.55, 1.5, '#f4f1e6', (0, 0, 0.85), b, r2=0.3, seg=14); sph('Head', 0.4, '#f4f1e6', (0, 0, 1.65), b, seg=(10, 8)); [sph('Rim', 0.1, '#f4f1e6', (-0.45 + i * 0.3, 0, 0.18), b, scale=(1, 1, 0.6), seg=(6, 4)) for i in range(4)]
    [ring('Lens', 0.1, 0.015, '#8a6a3a', (s_ * 0.16, -0.35, 1.75), b, rot=(90, 0, 0)) for s_ in (-1, 1)]; box('Finger', (0.05, 0.05, 0.28), '#f4f1e6', (0, -0.42, 1.5), b); face(b, (0, -0.4, 1.55), 0.6)
@model
def book_cart(b):   # elite: a rolling cart stacked with banned books and an angry bell
    box('Frame', (1.5, 0.8, 0.9), '#8a6a3a', (0, 0, 0.7), b, bevel=0.05); [box('Stack', (1.3, 0.6, 0.12), ('#8c2f4a', '#2f6fd6', '#2ea89b', '#d9b04a')[i], (0, 0, 1.2 + i * 0.12), b, bevel=0.02) for i in range(4)]; [cyl('Wheel', 0.18, 0.1, '#22252f', (x_, -0.35, 0.2), b, rot=(0, 90, 0), seg=10) for x_ in (-0.6, 0.6)]
    cyl('Bell', 0.14, 0.2, '#d9b04a', (0.5, 0, 1.85), b, r2=0.05, seg=8); face(b, (0, -0.45, 0.85), 0.9); arms(b, '#8a6a3a', 1.1, 0.85, 0.7, '#d9b04a')
@model
def final_draft(b):   # boss: a typewriter-throned tower of crumpled pages with a red pen for a spine
    box('Base', (2.0, 1.6, 0.8), '#22252f', (0, 0, 0.45), b, bevel=0.1); [box('Key', (0.22, 0.2, 0.1), '#f4f1e6', (-0.8 + i * 0.4, -0.55, 0.9), b, bevel=0.03) for i in range(5)]; box('Roll', (1.8, 0.3, 0.3), '#6a4a2a', (0, 0.4, 1.3), b)
    [box('Page', (1.4 - i * 0.1, 0.05, 1.0), '#f4f1e6', (0, 0.35, 1.7 + i * 0.25), b, rot=(0, 0, (i * 37) % 20 - 10), bevel=0.01) for i in range(6)]; cyl('RedPen', 0.05, 2.6, '#d9482b', (0.9, 0.2, 2.2), b, rot=(0, 18, 0), seg=6); sph('Blot', 0.2, '#d9482b', (0.8, -0.3, 1.4), b, scale=(1, 0.3, 1), seg=(6, 4))
    [box('Scrap', (0.3, 0.02, 0.3), '#e8e4d8', (math.cos(a) * 1.4, -0.3 + math.sin(a) * 0.3, 1.0 + (i % 3) * 0.5), b, rot=(0, 0, a * 20)) for i, a in enumerate((0.3, 1.4, 2.5, 3.6, 4.7, 5.8))]; face(b, (0, -0.85, 1.2), 1.4)
@model
def kickboard(b):   # a foam kickboard that kicks back
    box('Board', (0.9, 0.18, 1.1), '#f2c230', (0, 0, 0.95), b, bevel=0.08); box('Stripe', (0.92, 0.2, 0.14), '#2f6fd6', (0, 0, 0.7), b, bevel=0.04); face(b, (0, -0.12, 1.0), 0.6); legs(b, '#2f6fd6', 0.4, 0.14, 0.4); arms(b, '#f2c230', 0.9, 0.55, 0.3)
@model
def lane_rope(b):   # a lane divider coiled like a snake with floats for scales
    [sph('Float', 0.2, ('#e0553a', '#f4f1e6', '#2f6fd6')[i % 3], (math.cos(i * 0.9) * 0.55, math.sin(i * 0.9) * 0.4, 0.25 + i * 0.1), b, seg=(8, 6)) for i in range(9)]; cyl('Cord', 0.04, 1.4, '#c8ccd6', (0, 0, 0.6), b, seg=5); sph('Head', 0.28, '#e0553a', (0, -0.5, 1.2), b, scale=(1, 1.2, 0.9), seg=(8, 6)); face(b, (0, -0.72, 1.2), 0.6)
@model
def drain_eel(b):   # an eel coming out of a drain cover
    cyl('Drain', 0.5, 0.1, '#8a9099', (0, 0, 0.06), b, seg=14); [box('Slot', (0.7, 0.04, 0.06), '#22252f', (0, 0, 0.12), b, rot=(0, 0, i * 60)) for i in range(3)]; [sph('Seg', 0.24 - i * 0.02, '#2f8a78', (0, -0.1 * i, 0.5 + i * 0.3), b, seg=(8, 6)) for i in range(5)]; face(b, (0, -0.35, 1.9), 0.7)
@model
def lifeguard_chair(b):   # elite: a lifeguard tower with a whistle, a megaphone and zero patience
    box('Seat', (0.8, 0.8, 0.1), '#e0553a', (0, 0, 1.8), b, bevel=0.03); [cyl('Leg', 0.07, 1.8, '#e8f4f8', (x_ * 0.35, y_ * 0.35, 0.9), b, seg=6) for x_ in (-1, 1) for y_ in (-1, 1)]; box('Back', (0.8, 0.08, 0.8), '#e0553a', (0, 0.4, 2.3), b, bevel=0.03)
    cyl('Umbrella', 0.9, 0.12, '#f4f1e6', (0, 0, 3.1), b, r2=0.1, seg=12); cyl('Mast', 0.04, 1.2, '#8a9099', (0, 0, 2.5), b, seg=5); cyl('Horn', 0.1, 0.35, '#f2c230', (0.45, -0.1, 2.0), b, r2=0.22, rot=(-90, 0, 0), seg=10); face(b, (0, -0.42, 2.15), 0.9)
@model
def deep_end(b):   # boss: the pool's own dark water, risen up as a wave with a lane rope grin and a drowned clock
    sph('Wave', 1.4, '#1f6f8a', (0, 0, 1.6), b, scale=(1.2, 0.8, 1.2), seg=(14, 10)); [sph('Crest', 0.5, '#7ac4d8', (-1.1 + i * 0.55, -0.3, 2.9 + (i % 2) * 0.3), b, seg=(8, 6)) for i in range(5)]; cyl('Pool', 1.8, 0.3, '#2f8aa8', (0, 0, 0.2), b, seg=20)
    [ring('Ripple', 1.2 + i * 0.5, 0.05, '#e8f4f8', (0, 0, 0.35), b, major=24, minor=3) for i in range(2)]; [sph('Float', 0.16, ('#e0553a', '#f4f1e6')[i % 2], (-1.3 + i * 0.4, -1.0, 0.5), b, seg=(6, 4)) for i in range(7)]; cyl('Clock', 0.3, 0.1, '#f4ead2', (1.0, -0.8, 1.6), b, rot=(90, 0, 0), seg=14); face(b, (0, -1.1, 1.7), 1.7)
@model
def smudge(b):   # a living thumbprint of wet paint
    sph('Blob', 0.6, '#2f6fd6', (0, 0, 0.7), b, scale=(1.1, 0.9, 1.0), seg=(10, 8)); [sph('Drip', 0.12, '#2f6fd6', (-0.35 + i * 0.35, -0.2, 0.15 + (i % 2) * 0.1), b, scale=(1, 1, 1.4), seg=(6, 4)) for i in range(3)]; [ring('Whorl', 0.12 + i * 0.1, 0.02, '#14233f', (0, -0.58, 0.8), b, rot=(90, 0, 0), major=14, minor=3) for i in range(3)]; face(b, (0, -0.58, 0.8), 0.7)
@model
def easel_stand(b):   # a three-legged easel carrying its own half-finished portrait
    [cyl('Leg', 0.04, 1.9, '#8a6a3a', (math.cos(a) * 0.5, math.sin(a) * 0.4, 0.95), b, rot=(math.sin(a) * 10, -math.cos(a) * 10, 0), seg=5) for a in (0.3, 2.4, 4.5)]; box('Canvas', (0.95, 0.06, 1.15), '#f4f1e6', (0, -0.12, 1.3), b, bevel=0.01)
    sph('Daub', 0.25, '#e0553a', (-0.2, -0.17, 1.55), b, scale=(1, 0.2, 0.8), seg=(6, 4)); sph('Daub', 0.18, '#f2c230', (0.2, -0.17, 1.1), b, scale=(1, 0.2, 0.8), seg=(6, 4)); face(b, (0, -0.17, 1.3), 0.7)
@model
def paint_tube(b):   # a squeezed tube of paint wearing its own cap like a hat
    cyl('Tube', 0.3, 1.2, '#e0553a', (0, 0, 0.85), b, r2=0.22, seg=12); box('Crimp', (0.6, 0.08, 0.25), '#c8ccd6', (0, 0, 0.2), b, bevel=0.02); cyl('Cap', 0.12, 0.2, '#f4f1e6', (0, 0, 1.55), b, seg=8); sph('Glob', 0.18, '#e0553a', (0, 0, 1.75), b, seg=(6, 5)); face(b, (0, -0.28, 0.9), 0.6); legs(b, '#c8ccd6', 0.3, 0.12, 0.3); arms(b, '#e0553a', 1.0, 0.35, 0.3)
@model
def mannequin(b):   # elite: a tailor's dummy in a painter's smock, with a palette for a shield and a brush for a spear
    cyl('Torso', 0.35, 1.0, '#e8dcc4', (0, 0, 1.2), b, r2=0.28, seg=10); sph('Head', 0.24, '#e8dcc4', (0, 0, 1.95), b, seg=(8, 6)); cyl('Pole', 0.04, 0.9, '#8a6a3a', (0, 0, 0.45), b, seg=5); cyl('Base', 0.4, 0.06, '#8a6a3a', (0, 0, 0.03), b, seg=10)
    box('Smock', (0.8, 0.5, 0.7), '#f4f1e6', (0, 0, 1.2), b, bevel=0.1); [sph('Stain', 0.08, c_, (-0.2 + i * 0.2, -0.26, 1.1 + i * 0.1), b, scale=(1, 0.3, 1), seg=(5, 4)) for i, c_ in enumerate(('#2f6fd6', '#e0553a', '#f2c230'))]; cyl('Brush', 0.03, 1.8, '#8a6a3a', (0.7, -0.1, 1.4), b, rot=(0, 10, 0), seg=5); face(b, (0, -0.28, 1.9), 0.6)
    cyl('Palette', 0.4, 0.05, '#c4724a', (-0.65, -0.2, 1.3), b, rot=(90, 0, 0), seg=10)
@model
def blank_canvas(b):   # boss: a gigantic empty canvas, with the paint of everything it refused to paint dripping off its frame
    box('Frame', (2.4, 0.3, 3.0), '#6a4a2a', (0, 0, 1.9), b, bevel=0.1); box('Canvas', (2.0, 0.1, 2.6), '#f8f4ea', (0, -0.18, 1.9), b, emit='#f4f1e6'); [cyl('Leg', 0.07, 1.9, '#6a4a2a', (s_ * 0.9, 0.3, 0.6), b, rot=(10, 0, 0), seg=6) for s_ in (-1, 1)]
    [box('Drip', (0.12, 0.08, 0.5 + (i % 3) * 0.3), c_, (-1.0 + i * 0.4, -0.2, 0.7 - (i % 3) * 0.1), b) for i, c_ in enumerate(('#2f6fd6', '#e0553a', '#f2c230', '#2ea89b', '#7b4bb8', '#e0553a'))]; box('Mouth', (0.9, 0.04, 0.12), '#d8d0bc', (0, -0.23, 1.5), b); [sph('Eye', 0.14, '#d8d0bc', (s_ * 0.45, -0.23, 2.2), b, scale=(1, 0.2, 1.3), seg=(6, 5)) for s_ in (-1, 1)]; sph('Lone', 0.1, '#14233f', (0.3, -0.23, 2.6), b, scale=(1, 0.2, 1), seg=(5, 4))

if __name__ == '__main__':
    want = args() or list(M)
    for k in want:
        reset(); root, body = base(k, 'echo' if k in ('sir_rally', 'footnote_fury', 'cut_paste_kid', 'griot', 'pep_squad', 'letterjack', 'mixtape_muse', 'hall_monitor', 'honor_roll', 'pop_quiz', 'bus_ghost') else 'enemy',
                                tier='boss' if k in ('overtime', 'table_king', 'diva', 'bigman', 'last_bell', 'final_draft', 'deep_end', 'blank_canvas') else 'elite' if k in ('bleacher_brute', 'sloppy_giant', 'stagehand_golem', 'scoreboard_spectre', 'prefect_clock', 'book_cart', 'lifeguard_chair', 'mannequin') else 'normal')
        M[k](body); export(os.path.join(OUT, 'e_' + k + '.glb'))
