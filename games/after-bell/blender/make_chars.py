"""The playable cast and the guide, as small rigid-part chibi figures. blender -b -P make_chars.py [-- name ...]
Nodes: Root > Hips > (Torso, Head, ArmL, ArmR (> Prop), LegL, LegR). The game rotates those pivots to walk, punch, cheer."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

SK = {'me': '#e8b88a', 'tank': '#a5673f', 'priya': '#b97b52', 'raven': '#ecd0b6', 'amara': '#6a3f2a'}
def humanoid(name, skin, hair, hair_style, top, bottom, shoe, bulk=1.0, tall=1.0, extra=None, prop=None, face='#1a1a24'):
    reset(); root = pivot(name, extras={'role': 'char', 'id': name})
    hips = pivot('Hips', (0, 0, 0.58 * tall), root)
    # legs
    for s, n in ((-1, 'LegL'), (1, 'LegR')):
        p = pivot(n, (s * 0.12 * bulk, 0, 0.0), hips)
        cyl(n + 'Mesh', 0.085 * bulk, 0.52 * tall, bottom, (0, 0, -0.26 * tall), p, r2=0.07 * bulk, seg=8)
        box(n + 'Shoe', (0.15 * bulk, 0.26, 0.1), shoe, (0, -0.04, -0.54 * tall), p, bevel=0.03)
    # torso
    t = pivot('Torso', (0, 0, 0), hips)
    box('TorsoMesh', (0.46 * bulk, 0.3 * bulk, 0.5), top, (0, 0, 0.27), t, bevel=0.07)
    box('Belt', (0.47 * bulk, 0.31 * bulk, 0.06), bottom, (0, 0, 0.04), t, bevel=0.01)
    # arms
    for s, n in ((-1, 'ArmL'), (1, 'ArmR')):
        a = pivot(n, (s * 0.31 * bulk, 0, 0.47), hips)
        cyl(n + 'Mesh', 0.07 * bulk, 0.4, top, (0, 0, -0.19), a, r2=0.06 * bulk, seg=8)
        sph(n + 'Hand', 0.075, skin, (0, 0, -0.42), a, seg=(8, 6))
        if n == 'ArmR' and prop: prop(pivot('Prop', (0, -0.04, -0.42), a))
    # head
    h = pivot('Head', (0, 0, 0.58), hips); h.scale = (1.18, 1.18, 1.18)
    sph('HeadMesh', 0.3, skin, (0, 0, 0.3), h, scale=(1, 0.96, 1.02))
    for s in (-1, 1):
        sph('Eye', 0.045, face, (s * 0.115, -0.275, 0.31), h, scale=(0.8, 0.5, 1.15), seg=(8, 6))
        sph('Glint', 0.014, '#ffffff', (s * 0.105, -0.305, 0.335), h, seg=(5, 4), emit='#ffffff')
    cyl('Mouth', 0.03, 0.01, '#7a2f2f', (0, -0.285, 0.18), h, rot=(90, 0, 0), seg=8)
    sph('Blush', 0.03, '#ff9fa0', (-0.17, -0.25, 0.22), h, scale=(1, 0.3, 0.7), seg=(6, 4)); sph('Blush', 0.03, '#ff9fa0', (0.17, -0.25, 0.22), h, scale=(1, 0.3, 0.7), seg=(6, 4))
    hair_style(h, hair, skin)
    if extra: extra(root, hips, t, h)
    return root

# ---- hair styles (parented to the Head pivot; head centre is z=0.3) ----
def hs_short(h, c, skin): sph('Hair', 0.325, c, (0, 0.03, 0.34), h, scale=(1, 1, 0.95)); box('Fringe', (0.46, 0.08, 0.14), c, (0, -0.24, 0.45), h, bevel=0.04)
def hs_buzz(h, c, skin): sph('Hair', 0.31, c, (0, 0.02, 0.35), h, scale=(1, 1, 0.9))
def hs_ponytail(h, c, skin): hs_short(h, c, skin); sph('Tail', 0.11, c, (0, 0.33, 0.45), h); cyl('TailBand', 0.05, 0.1, '#e0508c', (0, 0.28, 0.48), h, rot=(60, 0, 0))
def hs_puffs(h, c, skin): hs_short(h, c, skin); [sph('Puff', 0.15, c, (s * 0.24, 0.02, 0.6), h) for s in (-1, 1)]
def hs_hood(h, c, skin):
    sph('Hair', 0.31, c, (0, 0.03, 0.34), h, scale=(1, 1, 0.92)); box('Bang', (0.52, 0.1, 0.16), c, (0.04, -0.25, 0.47), h, bevel=0.05, rot=(0, 0, 8))
    sph('Hood', 0.36, '#2b2f40', (0, 0.1, 0.27), h, scale=(1.05, 0.9, 1.0))
def hs_wrap(h, c, skin):
    sph('Hair', 0.31, c, (0, 0.02, 0.35), h, scale=(1, 1, 0.9)); cyl('Wrap', 0.325, 0.2, '#f2b81c', (0, 0.02, 0.5), h, r2=0.3, seg=14)
    sph('WrapTop', 0.3, '#f2b81c', (0, 0.02, 0.6), h, scale=(1, 1, 0.5)); sph('Knot', 0.13, '#f2b81c', (0.12, -0.02, 0.7), h, scale=(1.3, 1, 0.8))
def hs_cap(h, c, skin):
    hs_short(h, c, skin); sph('Cap', 0.335, '#14233f', (0, 0.04, 0.41), h, scale=(1, 1, 0.72)); box('Brim', (0.36, 0.2, 0.03), '#14233f', (0, -0.34, 0.5), h, bevel=0.01, rot=(-8, 0, 0))

# ---- props ----
def pr_deck(p): box('Deck', (0.16, 0.06, 0.7), '#f2b81c', (0, 0, -0.02), p, bevel=0.03); box('Grip', (0.12, 0.062, 0.6), '#22252f', (0, -0.001, -0.02), p); [cyl('Wheel', 0.04, 0.03, '#e8e4d8', (0, 0.07, z), p, rot=(0, 90, 0), seg=8) for z in (-0.25, 0.22)]
def pr_ball(p): sph('Ball', 0.15, '#f4f1e6', (0, -0.1, -0.05), p, seg=(10, 7)); [sph('Patch', 0.05, '#222', (x, -0.22, z), p, scale=(1, 0.4, 1), seg=(5, 4)) for x, z in ((0, -0.05), (0.1, 0.03), (-0.1, 0.03))]
def pr_helmet(p): sph('Helmet', 0.2, '#2f6fd6', (0, -0.1, -0.08), p, scale=(1, 1.15, 0.95)); box('Guard', (0.2, 0.05, 0.08), '#dcdcdc', (0, -0.3, -0.12), p, bevel=0.01); box('Stripe', (0.04, 0.4, 0.04), '#f4f1e6', (0, -0.1, 0.1), p)
def pr_pointer(p): cyl('Pointer', 0.018, 0.8, '#7b4bb8', (0, -0.1, 0.12), p, rot=(-20, 0, 0), seg=6); sph('Dot', 0.03, '#ff3030', (0, -0.38, 0.5), p, emit='#ff3030', seg=(6, 4))
def pr_marker(p): cyl('Marker', 0.05, 0.6, '#22252f', (0, -0.1, 0.05), p, rot=(-15, 0, 0), seg=8); cyl('Tip', 0.05, 0.1, '#ff4fa0', (0, -0.2, 0.37), p, r2=0.01, rot=(-15, 0, 0), seg=8, emit='#ff4fa0')

def extra_me(root, hips, t, h):   # backpack and jacket collar
    box('Pack', (0.34, 0.14, 0.38), '#c4412b', (0, 0.21, 0.3), t, bevel=0.04); box('Collar', (0.3, 0.2, 0.06), '#14233f', (0, 0, 0.5), t, bevel=0.02)
    box('Stripe', (0.47, 0.31, 0.04), '#14233f', (0, 0, 0.36), t)
def extra_tank(root, hips, t, h):   # jersey number and shoulder pads
    box('Num', (0.18, 0.012, 0.2), '#f4f1e6', (0, -0.16, 0.3), t); [sph('Pad', 0.14, '#2f6fd6', (s * 0.27, 0, 0.5), t, scale=(1, 1, 0.8)) for s in (-1, 1)]
def extra_priya(root, hips, t, h):  # glasses, cardigan, bun
    [ring('Lens', 0.06, 0.01, '#14233f', (s * 0.12, -0.3, 0.32), h, rot=(90, 0, 0)) for s in (-1, 1)]; box('Bridge', (0.06, 0.01, 0.01), '#14233f', (0, -0.3, 0.34), h)
    box('Cardi', (0.48, 0.32, 0.12), '#e8c0e8', (0, 0, 0.1), t, bevel=0.03); sph('Bun', 0.12, '#150f12', (0, 0.2, 0.62), h)
def extra_raven(root, hips, t, h):  # hoodie hood on the back, chain
    sph('HoodBack', 0.15, '#2b2f40', (0, 0.17, 0.5), t, scale=(1.3, 0.7, 0.7)); box('Patch', (0.1, 0.012, 0.1), '#f2b81c', (0.12, -0.16, 0.3), t, rot=(0, 0, 12))
def extra_amara(root, hips, t, h):  # bright scarf, jersey stripe
    box('Scarf', (0.34, 0.34, 0.08), '#ffd04d', (0, 0, 0.5), t, bevel=0.03); box('Stripe', (0.47, 0.31, 0.05), '#f2b81c', (0, 0, 0.2), t)

def scrap():
    reset(); root = pivot('scrap', extras={'role': 'char', 'id': 'scrap'}); hips = pivot('Hips', (0, 0, 0.45), root)
    t = pivot('Torso', (0, 0, 0), hips); sph('TorsoMesh', 0.22, '#c4412b', (0, 0, 0.18), t, scale=(1, 0.8, 1)); box('Num', (0.14, 0.01, 0.12), '#f4f1e6', (0, -0.17, 0.2), t)
    for s, n in ((-1, 'ArmL'), (1, 'ArmR')):
        a = pivot(n, (s * 0.24, 0, 0.3), hips); cyl(n + 'Mesh', 0.05, 0.25, '#c4412b', (0, 0, -0.1), a, seg=8); sph('Glove', 0.09, '#f4f1e6', (0, 0, -0.25), a, seg=(8, 6))
    for s, n in ((-1, 'LegL'), (1, 'LegR')):
        p = pivot(n, (s * 0.1, 0, 0), hips); cyl(n + 'Mesh', 0.07, 0.25, '#14233f', (0, 0, -0.12), p, seg=8); box(n + 'Shoe', (0.14, 0.24, 0.09), '#f4f1e6', (0, -0.05, -0.28), p, bevel=0.03)
    h = pivot('Head', (0, 0, 0.5), hips)
    sph('HeadMesh', 0.42, '#e8863a', (0, 0, 0.4), h, scale=(1.15, 1, 0.95))
    sph('Muzzle', 0.2, '#f4ead2', (0, -0.3, 0.27), h, scale=(1.3, 0.8, 0.8)); sph('Nose', 0.05, '#22252f', (0, -0.46, 0.34), h, seg=(6, 4))
    for s in (-1, 1):
        sph('Eye', 0.12, '#ffffff', (s * 0.17, -0.34, 0.5), h, scale=(1, 0.5, 1.1)); sph('Pupil', 0.055, '#14233f', (s * 0.17, -0.4, 0.5), h, seg=(6, 5))
        cyl('Ear', 0.15, 0.22, '#e8863a', (s * 0.3, 0.02, 0.78), h, r2=0.02, rot=(0, s * 14, 0), seg=6); cyl('EarIn', 0.08, 0.14, '#f2a888', (s * 0.3, -0.08, 0.76), h, r2=0.01, rot=(0, s * 14, 0), seg=6)
        sph('Stripe', 0.06, '#8a3a12', (s * 0.2, -0.28, 0.72), h, scale=(1, 0.4, 1.4), seg=(5, 4))
    sph('Tuft', 0.1, '#8a3a12', (0, -0.1, 0.84), h, scale=(1, 0.8, 1.3), seg=(6, 5))
    return root

CHARS = {
    'me':    lambda: humanoid('me', SK['me'], '#3a2a1c', hs_cap, '#f2b81c', '#2b3a5c', '#f4f1e6', extra=extra_me, prop=pr_deck),
    'tank':  lambda: humanoid('tank', SK['tank'], '#1a1410', hs_buzz, '#2f6fd6', '#f4f1e6', '#14233f', bulk=1.3, tall=1.05, extra=extra_tank, prop=pr_helmet),
    'priya': lambda: humanoid('priya', SK['priya'], '#150f12', hs_short, '#7b4bb8', '#2b2f40', '#f4f1e6', extra=extra_priya, prop=pr_pointer),
    'raven': lambda: humanoid('raven', SK['raven'], '#0e0e16', hs_hood, '#2b2f40', '#14141c', '#c4412b', extra=extra_raven, prop=pr_marker),
    'amara': lambda: humanoid('amara', SK['amara'], '#1a110c', hs_wrap, '#2f9e6a', '#f4ead2', '#f2b81c', extra=extra_amara, prop=pr_ball),
    'scrap': scrap,
}

def hs_bob(h, c, skin):
    hs_short(h, c, skin); [box('Side', (0.1, 0.34, 0.5), c, (s * 0.3, 0.05, 0.12), h, bevel=0.04) for s in (-1, 1)]; box('Back', (0.6, 0.12, 0.5), c, (0, 0.28, 0.2), h, bevel=0.05)
def hs_bald(h, c, skin):
    [sph('Tuft', 0.12, c, (s * 0.31, 0.05, 0.28), h, scale=(0.6, 1, 1), seg=(6, 5)) for s in (-1, 1)]; box('Brow', (0.5, 0.04, 0.03), c, (0, -0.28, 0.4), h)
def hs_curls(h, c, skin):
    hs_short(h, c, skin); [sph('Curl', 0.13, c, (math.cos(a) * 0.3, 0.05 + math.sin(a) * 0.2, 0.52 + 0.04 * (i % 2)), h, seg=(6, 5)) for i, a in enumerate([k * 0.55 for k in range(12)])]
def extra_bea(root, hips, t, h): box('Jacket', (0.5, 0.34, 0.5), '#e0508c', (0, 0, 0.27), t, bevel=0.07); box('Letter', (0.14, 0.01, 0.16), '#f4f1e6', (-0.12, -0.18, 0.38), t); [sph('Pom', 0.14, '#f2c230', (s * 0.31, -0.1, -0.2), t, seg=(6, 5)) for s in (-1,)]
def extra_abe(root, hips, t, h): box('Bib', (0.3, 0.02, 0.32), '#3d6f8a', (0, -0.16, 0.3), t); box('Mustache', (0.2, 0.04, 0.04), '#c8c8c8', (0, -0.3, 0.2), h); cyl('Mop', 0.02, 1.0, '#8a6a3a', (0.5, -0.1, 0.0), t, seg=5)
def extra_ortega(root, hips, t, h): [sph('Ring', 0.035, '#f2c230', (s * 0.3, -0.02, 0.15), h, seg=(5, 4)) for s in (-1, 1)]; box('Scarf', (0.5, 0.34, 0.08), '#f2c230', (0, 0, 0.5), t, bevel=0.03); box('Chalk', (0.04, 0.04, 0.12), '#f4f1e6', (0.3, -0.1, 0.1), t)
def extra_coach(root, hips, t, h): cyl('Whistle', 0.04, 0.08, '#c8ccd6', (0, -0.17, 0.4), t, rot=(90, 0, 0), seg=6); box('Cord', (0.02, 0.02, 0.3), '#e0553a', (0, -0.16, 0.5), t); box('Clip', (0.2, 0.03, 0.26), '#8a6a3a', (-0.35, -0.12, 0.0), t)
def extra_brock(root, hips, t, h): box('Letter', (0.2, 0.012, 0.22), '#f4f1e6', (-0.12, -0.16, 0.38), t); box('SleeveBand', (0.48, 0.32, 0.05), '#f4f1e6', (0, 0, 0.12), t)
def extra_vivian(root, hips, t, h): box('Collar', (0.46, 0.32, 0.1), '#f2c230', (0, 0, 0.5), t, bevel=0.04); [sph('Earring', 0.03, '#f2c230', (s * 0.3, -0.02, 0.12), h, seg=(5, 4)) for s in (-1, 1)]; sph('Rose', 0.08, '#c4412b', (0.2, -0.16, 0.54), t, seg=(6, 5))
def extra_dunbar(root, hips, t, h): box('Tie', (0.07, 0.02, 0.38), '#c4412b', (0, -0.16, 0.3), t); box('Shirt', (0.2, 0.01, 0.4), '#f4f1e6', (0, -0.155, 0.3), t); [ring('Lens', 0.055, 0.008, '#8a6a3a', (s * 0.12, -0.3, 0.32), h, rot=(90, 0, 0)) for s in (-1, 1)]
def extra_mom(root, hips, t, h): box('Cardi', (0.48, 0.32, 0.12), '#d98a6a', (0, 0, 0.1), t, bevel=0.03); sph('Pearl', 0.05, '#fffbe8', (0, -0.18, 0.5), t, seg=(5, 4))

def extra_crane(root, hips, t, h): box('Blazer', (0.5, 0.34, 0.5), '#2b3a5c', (0, 0, 0.27), t, bevel=0.07); box('Shirt', (0.16, 0.01, 0.4), '#f4f1e6', (0, -0.17, 0.3), t); box('Lanyard', (0.04, 0.012, 0.4), '#2ea89b', (0.08, -0.175, 0.32), t); box('Badge', (0.12, 0.012, 0.16), '#f4f1e6', (0.08, -0.18, 0.12), t)
def extra_theo(root, hips, t, h): [ring('Lens', 0.06, 0.01, '#22252f', (s * 0.12, -0.3, 0.32), h, rot=(90, 0, 0)) for s in (-1, 1)]; box('Bridge', (0.06, 0.01, 0.01), '#22252f', (0, -0.3, 0.34), h); [sph('Shadow', 0.04, '#8a6a7a', (s * 0.12, -0.27, 0.24), h, scale=(1.3, 0.3, 0.6), seg=(5, 4)) for s in (-1, 1)]; box('Notes', (0.2, 0.05, 0.26), '#f4f1e6', (0.3, -0.1, 0.0), t)
def extra_dani(root, hips, t, h): box('Whistle', (0.06, 0.03, 0.05), '#c8ccd6', (0, -0.17, 0.4), t); box('Cord', (0.02, 0.02, 0.3), '#e0553a', (0, -0.16, 0.5), t); box('Stripe', (0.47, 0.31, 0.05), '#f4f1e6', (0, 0, 0.34), t); box('Towel', (0.3, 0.1, 0.16), '#e0553a', (0, 0, 0.52), t, bevel=0.04)
def extra_hale(root, hips, t, h): box('Smock', (0.52, 0.36, 0.5), '#e8dcc4', (0, 0, 0.27), t, bevel=0.07); [sph('Stain', 0.05, c_, (-0.12 + i * 0.12, -0.19, 0.2 + (i % 2) * 0.14), t, scale=(1, 0.2, 1), seg=(5, 4)) for i, c_ in enumerate(('#2f6fd6', '#e0553a', '#f2c230'))]; cyl('Brush', 0.015, 0.3, '#8a6a3a', (0.12, -0.3, 0.62), h, rot=(0, 20, 0), seg=4)

NPCS = {
    'crane':  lambda: humanoid('crane', '#e9c9a8', '#8a6a3a', hs_short, '#2b3a5c', '#22252f', '#22252f', extra=extra_crane),
    'theo':   lambda: humanoid('theo', '#ecd0b0', '#14110f', hs_short, '#2f7a4a', '#2b2f40', '#f4f1e6', extra=extra_theo),
    'dani':   lambda: humanoid('dani', '#7a4a30', '#1a110c', hs_ponytail, '#1f6f8a', '#14233f', '#f4f1e6', tall=1.05, extra=extra_dani),
    'hale':   lambda: humanoid('hale', '#d9a47a', '#8a8a8a', hs_curls, '#8c5a3a', '#3a2a1c', '#22252f', bulk=1.1, tall=1.05, extra=extra_hale),
    'bea':    lambda: humanoid('bea', '#f0c9a4', '#e0b050', hs_ponytail, '#f4f1e6', '#e0508c', '#f4f1e6', extra=extra_bea),
    'abe':    lambda: humanoid('abe', '#8a5a3a', '#c8c8c8', hs_buzz, '#5f8aa0', '#3d6f8a', '#22252f', bulk=1.1, tall=1.1, extra=extra_abe),
    'ortega': lambda: humanoid('ortega', '#c98e63', '#3a1d14', hs_curls, '#c4553a', '#2b2f40', '#14233f', tall=1.05, extra=extra_ortega),
    'coach':  lambda: humanoid('coach', '#d8a47a', '#5a4430', hs_cap, '#a8482f', '#22252f', '#f4f1e6', bulk=1.25, extra=extra_coach),
    'brock':  lambda: humanoid('brock', '#e6b894', '#b88a40', hs_short, '#6a7a52', '#2b3a5c', '#f4f1e6', bulk=1.25, tall=1.05, extra=extra_brock),
    'vivian': lambda: humanoid('vivian', '#f1d2b8', '#2a0e1c', hs_bob, '#8c2f4a', '#14141c', '#14141c', extra=extra_vivian),
    'dunbar': lambda: humanoid('dunbar', '#e0b28e', '#b8b8b8', hs_bald, '#3a4560', '#22252f', '#22252f', bulk=1.05, tall=1.05, extra=extra_dunbar),
    'mom':    lambda: humanoid('mom', '#e9bf9b', '#6a4430', hs_short, '#c9a77a', '#6a4a3a', '#f4f1e6', extra=extra_mom),
}

if __name__ == '__main__':
    want = args() or list(CHARS)
    for k in want:
        CHARS[k](); export(os.path.join(OUT, k + '.glb'))
