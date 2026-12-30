"""Builds stylized low-poly cast GLBs for the five Visual Novels.

Character hiérarchies use stable node names so the Three.js stage can animate
idle / talk / gesture / enter / exit on top of the Blender-built meshes:
  Root > Body, HeadPivot, ArmLPivot, ArmRPivot, Legs
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))

import common as C  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'models', 'cast')

CAST = {
    # --- Fidenza's Roundabout ---
    'matteo': dict(skin='#e6b08c', hair='#2a1c18', top='#2f6f78', bottom='#232b3d', accent='#d8c59e', style='coat', hair_style='short', scarf='#c45a62'),
    'enzo': dict(skin='#d9a07a', hair='#8c8b88', top='#8b5a32', bottom='#3a2b22', accent='#e8d5a8', style='coat', hair_style='short', beard='#a7a49f', hat='cap'),
    'giulia': dict(skin='#f0c2a0', hair='#3a211c', top='#4b6ea8', bottom='#2a3145', accent='#e7a7b0', style='dress', hair_style='long', scarf='#d56b7b'),
    'madre': dict(skin='#e8b696', hair='#5b3c2d', top='#9d8cc4', bottom='#3a3148', accent='#f1e6d0', style='dress', hair_style='bun', apron='#e9e0cc'),
    'padre': dict(skin='#d6a17e', hair='#9a9b9d', top='#3b567a', bottom='#2b2f3b', accent='#c8b58e', style='coat', hair_style='short', hat='cap'),
    'infermiera': dict(skin='#f1c4a5', hair='#2d2523', top='#2f8c8a', bottom='#2f8c8a', accent='#e9f2ef', style='scrubs', hair_style='bun', cap='nurse'),

    # --- Ai Tale ---
    'unit': dict(kind='robot', skin='#d7e3e8', hair='#8ba3b0', top='#9fb6c2', bottom='#5a6a78', accent='#6ee7ff'),
    'vance': dict(skin='#e2b08f', hair='#8f9195', top='#eef1f4', bottom='#3a4452', accent='#2d7f95', style='coat', hair_style='short', glasses=True, beard='#9fa2a5'),

    # --- Proust ---
    'marcel': dict(skin='#edc2a2', hair='#2b1d19', top='#314a3d', bottom='#2a2a34', accent='#e8dcc3', style='coat', hair_style='short', scarf='#d8c59e'),
    'maman': dict(skin='#f1c8aa', hair='#4a2e27', top='#8e5a7a', bottom='#4c3149', accent='#e9d5c0', style='dress', hair_style='bun', shawl='#d9b9a0'),
    'swann': dict(skin='#e6b596', hair='#241b19', top='#1e222a', bottom='#23252c', accent='#c9a86a', style='coat', hair_style='short', mustache='#2a211d'),
    'odette': dict(skin='#f3c9ab', hair='#b86f4e', top='#7b4c8f', bottom='#4f2f61', accent='#edc3d2', style='dress', hair_style='long', flower='#f5c8d8'),
    'leonie': dict(skin='#e3b598', hair='#b9b6b0', top='#6d5747', bottom='#3d3027', accent='#e6d8c2', style='dress', hair_style='bun', shawl='#8d6f5b'),
    'francoise': dict(skin='#e9bb9a', hair='#6b5645', top='#7a5a46', bottom='#4a382c', accent='#f0e6d6', style='dress', hair_style='bun', apron='#f2ece0', cap='scarf'),

    # --- The Brothers Karamazov ---
    'alyosha': dict(skin='#eac0a0', hair='#6a4a35', top='#5b4a3a', bottom='#2d2824', accent='#d8c9b0', style='monk', hair_style='short'),
    'ivan': dict(skin='#e4b99c', hair='#241c1a', top='#3f4d66', bottom='#262d3a', accent='#cfd6e2', style='coat', hair_style='short', glasses=True),
    'dmitri': dict(skin='#dba886', hair='#4a3026', top='#5b3a34', bottom='#2f2a2a', accent='#b94a43', style='coat', hair_style='short', mustache='#3a2a22', sash='#a93b3b'),
    'fdor': dict(skin='#d8a582', hair='#a9a39b', top='#6a2f35', bottom='#322426', accent='#d8c7a6', style='coat', hair_style='bald', beard='#b4aea5'),
    'zosima': dict(skin='#e0b494', hair='#e7e3da', top='#3a3836', bottom='#2a2927', accent='#c9b78d', style='monk', hair_style='bald', beard='#ece8df', tall=True),
    'grushenka': dict(skin='#f0c3a3', hair='#9c4d34', top='#a33f63', bottom='#5e2940', accent='#e8b0c2', style='dress', hair_style='long', shawl='#d6967d'),
    'smerdyakov': dict(skin='#e7c3aa', hair='#2b2523', top='#6e6f72', bottom='#3b3c40', accent='#c9c9c4', style='coat', hair_style='short'),

    # --- Luca: A Study in Ego ---
    'luca': dict(skin='#e8ba99', hair='#1f1a19', top='#23242b', bottom='#1c1d24', accent='#b8bcc8', style='coat', hair_style='short'),
    'riflesso': dict(skin='#b56a6a', hair='#3a1212', top='#5a161b', bottom='#260b0d', accent='#ff5b5b', style='coat', hair_style='short', glow='#ff5b5b'),
}


def build_head(root, cfg, rng):
    skin = C.mat('skin', cfg['skin'], roughness=0.72)
    hair_color = cfg.get('hair', '#2a201c')
    hair_mat = C.mat('hair', hair_color, roughness=0.85)
    dark = C.mat('eye', '#1a1514', roughness=0.5)
    lip = C.mat('lip', '#7a4038', roughness=0.7)

    pivot = C.empty('HeadPivot', (0, 0, 1.22), parent=root)
    C.cylinder('Neck', 0.07, 0.12, (0, 0, 0.02), skin, parent=pivot, vertices=8)
    C.sphere('Head', 0.175, (0, 0, 0.18), skin, parent=pivot, scale=(0.95, 0.92, 1.08), subdivisions=2)
    # ears
    C.sphere('EarL', 0.038, (-0.165, 0, 0.17), skin, parent=pivot, scale=(0.6, 0.8, 1.0), subdivisions=1)
    C.sphere('EarR', 0.038, (0.165, 0, 0.17), skin, parent=pivot, scale=(0.6, 0.8, 1.0), subdivisions=1)
    # nose & mouth
    C.sphere('Nose', 0.032, (0, -0.165, 0.145), skin, parent=pivot, scale=(0.8, 1.0, 0.9), subdivisions=1)
    C.box('Mouth', (0.062, 0.018, 0.012), (0, -0.158, 0.085), lip, parent=pivot)
    # eyes
    C.sphere('EyeL', 0.023, (-0.062, -0.148, 0.195), dark, parent=pivot, scale=(1, 0.7, 1.15), subdivisions=1)
    C.sphere('EyeR', 0.023, (0.062, -0.148, 0.195), dark, parent=pivot, scale=(1, 0.7, 1.15), subdivisions=1)

    style = cfg.get('hair_style', 'short')
    if style == 'short':
        C.sphere('HairTop', 0.178, (0, 0.025, 0.235), hair_mat, parent=pivot, scale=(1.02, 0.95, 0.78), subdivisions=2)
        C.sphere('HairBack', 0.16, (0, 0.08, 0.17), hair_mat, parent=pivot, scale=(0.95, 0.75, 1.0), subdivisions=1)
    elif style == 'long':
        C.sphere('HairTop', 0.18, (0, 0.025, 0.235), hair_mat, parent=pivot, scale=(1.03, 0.98, 0.8), subdivisions=2)
        C.sphere('HairLongL', 0.13, (-0.13, 0.06, 0.04), hair_mat, parent=pivot, scale=(0.55, 0.7, 1.8), subdivisions=1)
        C.sphere('HairLongR', 0.13, (0.13, 0.06, 0.04), hair_mat, parent=pivot, scale=(0.55, 0.7, 1.8), subdivisions=1)
        C.sphere('HairBack', 0.16, (0, 0.1, 0.08), hair_mat, parent=pivot, scale=(1.0, 0.55, 1.55), subdivisions=1)
    elif style == 'bun':
        C.sphere('HairTop', 0.18, (0, 0.025, 0.235), hair_mat, parent=pivot, scale=(1.03, 0.97, 0.78), subdivisions=2)
        C.sphere('HairBun', 0.095, (0, 0.09, 0.36), hair_mat, parent=pivot, scale=(1, 0.9, 0.9), subdivisions=1)
    elif style == 'bald':
        C.sphere('HairSideL', 0.07, (-0.15, 0.03, 0.17), hair_mat, parent=pivot, scale=(0.45, 0.8, 0.9), subdivisions=1)
        C.sphere('HairSideR', 0.07, (0.15, 0.03, 0.17), hair_mat, parent=pivot, scale=(0.45, 0.8, 0.9), subdivisions=1)
    elif style == 'curly':
        for i, (x, y, z) in enumerate([(-0.11, 0.02, 0.28), (0, 0.02, 0.31), (0.11, 0.02, 0.28), (-0.15, 0.07, 0.22), (0.15, 0.07, 0.22)]):
            C.sphere('HairCurl%d' % i, 0.085, (x, y, z), hair_mat, parent=pivot, subdivisions=1)

    if cfg.get('beard'):
        bmat = C.mat('beard', cfg['beard'], roughness=0.9)
        C.sphere('Beard', 0.11, (0, -0.105, 0.045), bmat, parent=pivot, scale=(0.95, 0.7, 1.0), subdivisions=1)
    if cfg.get('mustache'):
        mmat = C.mat('mustache', cfg['mustache'], roughness=0.9)
        C.box('Mustache', (0.13, 0.025, 0.028), (0, -0.165, 0.108), mmat, parent=pivot)
    if cfg.get('glasses'):
        gmat = C.mat('glasses', '#1f252c', roughness=0.35, metallic=0.3)
        for side in (-1, 1):
            C.torus('Glasses%d' % side, 0.042, 0.006, (side * 0.062, -0.165, 0.195), gmat, parent=pivot, rot=(math.pi / 2, 0, 0), major_segments=12, minor_segments=4)
        C.box('GlassesBridge', (0.035, 0.008, 0.008), (0, -0.165, 0.195), gmat, parent=pivot)

    hat = cfg.get('hat')
    if hat == 'cap':
        cloth = C.mat('cap', cfg.get('accent', '#3b4b63'), roughness=0.8)
        C.cylinder('Cap', 0.165, 0.09, (0, 0.01, 0.305), cloth, parent=pivot, vertices=12, radius2=0.12)
        C.box('CapBrim', (0.30, 0.16, 0.025), (0, -0.13, 0.275), cloth, parent=pivot)
    elif cfg.get('cap') == 'nurse':
        cloth = C.mat('cap', '#f2f5f3', roughness=0.85)
        C.box('NurseCap', (0.24, 0.17, 0.085), (0, 0.02, 0.33), cloth, parent=pivot, rot=(0.12, 0, 0))
        C.box('NurseCrossH', (0.075, 0.02, 0.025), (0, -0.075, 0.325), C.mat('crossRed', '#c94b4b', emission='#c94b4b', strength=0.4), parent=pivot)
        C.box('NurseCrossV', (0.025, 0.02, 0.075), (0, -0.075, 0.325), C.mat('crossRed', '#c94b4b', emission='#c94b4b', strength=0.4), parent=pivot)
    elif cfg.get('cap') == 'scarf':
        cloth = C.mat('scarfCap', cfg.get('accent', '#d9c7a3'), roughness=0.9)
        C.sphere('HeadScarf', 0.19, (0, 0.035, 0.22), cloth, parent=pivot, scale=(1.02, 0.95, 0.85), subdivisions=2)
        C.sphere('ScarfKnot', 0.065, (0, 0.12, 0.03), cloth, parent=pivot, scale=(1, 0.7, 1.2), subdivisions=1)
    if hat == 'monk':
        cloth = C.mat('hood', cfg.get('top', '#3a3836'), roughness=0.95)
        C.cone('Hood', 0.25, 0.08, 0.33, (0, 0.03, 0.34), cloth, parent=pivot, vertices=10)
    return pivot


def build_robot(cfg, rng):
    root = C.empty('Root', (0, 0, 0))
    metal = C.mat('unitBody', cfg['top'], roughness=0.35, metallic=0.55)
    dark = C.mat('unitDark', cfg['bottom'], roughness=0.45, metallic=0.4)
    glow = C.mat('unitGlow', cfg['accent'], roughness=0.2, emission=cfg['accent'], strength=2.4)
    skin = C.mat('unitJoint', cfg['skin'], roughness=0.5, metallic=0.3)

    C.box('Legs', (0.34, 0.22, 0.18), (0, 0, 0.10), dark, parent=root)
    C.box('LegL', (0.12, 0.16, 0.56), (-0.10, 0, 0.42), metal, parent=root, bevel=0.02)
    C.box('LegR', (0.12, 0.16, 0.56), (0.10, 0, 0.42), metal, parent=root, bevel=0.02)
    C.box('FootL', (0.16, 0.26, 0.08), (-0.10, -0.04, 0.05), dark, parent=root)
    C.box('FootR', (0.16, 0.26, 0.08), (0.10, -0.04, 0.05), dark, parent=root)

    C.box('Body', (0.46, 0.30, 0.50), (0, 0, 0.94), metal, parent=root, bevel=0.03)
    C.box('ChestPanel', (0.26, 0.03, 0.20), (0, -0.16, 1.0), dark, parent=root)
    C.box('ChestLight', (0.16, 0.02, 0.05), (0, -0.18, 1.02), glow, parent=root)
    C.cylinder('Waist', 0.16, 0.08, (0, 0, 0.7), dark, parent=root, vertices=12)

    head = C.empty('HeadPivot', (0, 0, 1.24), parent=root)
    C.cylinder('Neck', 0.07, 0.10, (0, 0, 0.02), dark, parent=head, vertices=10)
    C.box('Head', (0.34, 0.30, 0.30), (0, 0, 0.22), metal, parent=head, bevel=0.05)
    C.box('Visor', (0.27, 0.035, 0.075), (0, -0.16, 0.24), glow, parent=head)
    C.box('MouthVent', (0.14, 0.025, 0.02), (0, -0.16, 0.13), dark, parent=head)
    for side in (-1, 1):
        C.cylinder('EarDisc%d' % side, 0.055, 0.035, (side * 0.18, 0, 0.22), dark, parent=head, rot=(0, math.pi / 2, 0), vertices=10)
    C.cylinder('Antenna', 0.012, 0.22, (0.10, 0.04, 0.46), dark, parent=head, vertices=6)
    C.sphere('AntennaTip', 0.032, (0.10, 0.04, 0.58), glow, parent=head, subdivisions=1)

    for side, name in ((-1, 'ArmLPivot'), (1, 'ArmRPivot')):
        pivot = C.empty(name, (side * 0.30, 0, 1.14), parent=root)
        C.sphere('Shoulder%d' % side, 0.075, (0, 0, 0), dark, parent=pivot, subdivisions=1)
        C.cylinder('ArmUpper%d' % side, 0.055, 0.26, (0, 0, -0.14), metal, parent=pivot, vertices=8)
        C.sphere('Elbow%d' % side, 0.06, (0, 0, -0.28), skin, parent=pivot, subdivisions=1)
        C.cylinder('ArmLower%d' % side, 0.048, 0.24, (0, 0, -0.41), metal, parent=pivot, vertices=8)
        C.box('Hand%d' % side, (0.10, 0.09, 0.10), (0, 0, -0.56), dark, parent=pivot)
        C.box('HandLight%d' % side, (0.04, 0.02, 0.04), (0, -0.05, -0.55), glow, parent=pivot)
    return root


def build_cast(cid, cfg):
    C.reset_scene()
    rng = random.Random(1000 + sum(ord(ch) for ch in cid))
    if cfg.get('kind') == 'robot':
        build_robot(cfg, rng)
    else:
        build_humanoid(cfg, rng)
    return cid


def build_humanoid(cfg, rng):
    root = C.empty('Root', (0, 0, 0))
    tall = 1.06 if cfg.get('tall') else 1.0
    root.scale = (tall, tall, tall)
    skin = C.mat('skin', cfg['skin'], roughness=0.72)
    top = C.mat('top', cfg['top'], roughness=0.88)
    bottom = C.mat('bottom', cfg['bottom'], roughness=0.9)
    accent = C.mat('accent', cfg['accent'], roughness=0.85)
    shoe = C.mat('shoe', '#1c1717', roughness=0.75)
    dark = C.mat('hair', cfg.get('hair', '#2a201c'), roughness=0.85)

    # Legs and shoes
    for side, name in ((-1, 'L'), (1, 'R')):
        C.cylinder('Leg' + name, 0.075, 0.62, (side * 0.105, 0, 0.39), bottom, parent=root, vertices=8)
        C.box('Shoe' + name, (0.15, 0.24, 0.09), (side * 0.105, -0.035, 0.05), shoe, parent=root)

    style = cfg.get('style', 'coat')
    if style == 'dress':
        C.cone('Skirt', 0.34, 0.22, 0.62, (0, 0, 0.62), top, parent=root, vertices=12)
    elif style == 'monk':
        C.cone('Robe', 0.38, 0.23, 1.05, (0, 0, 0.62), top, parent=root, vertices=12)
        C.box('RobePanel', (0.16, 0.04, 0.85), (0, -0.20, 0.62), C.mat('robePanel', '#242322', roughness=0.95), parent=root)
        cross = C.mat('crossGold', '#d9b76a', roughness=0.4, metallic=0.5, emission='#d9b76a', strength=0.5)
        C.box('CrossV', (0.035, 0.025, 0.15), (0, -0.225, 0.98), cross, parent=root)
        C.box('CrossH', (0.10, 0.025, 0.035), (0, -0.225, 1.01), cross, parent=root)
    elif style == 'coat':
        C.cone('CoatTail', 0.29, 0.21, 0.5, (0, 0, 0.65), top, parent=root, vertices=10)
    elif style == 'scrubs':
        C.cylinder('ScrubHem', 0.25, 0.22, (0, 0, 0.67), top, parent=root, vertices=10)

    # Torso
    C.cylinder('Body', 0.24, 0.56, (0, 0, 0.95), top, parent=root, vertices=10, radius2=0.265)
    # collar / accent
    C.cylinder('Collar', 0.13, 0.08, (0, 0, 1.24), accent, parent=root, vertices=10)
    if cfg.get('style') == 'scrubs':
        C.box('ScrubV', (0.05, 0.03, 0.42), (0, -0.215, 0.96), accent, parent=root, rot=(0.0, 0, 0))
    elif cfg.get('style') == 'coat':
        C.box('LapelL', (0.06, 0.035, 0.36), (-0.10, -0.20, 1.02), accent, parent=root, rot=(0, 0.18, 0))
        C.box('LapelR', (0.06, 0.035, 0.36), (0.10, -0.20, 1.02), accent, parent=root, rot=(0, -0.18, 0))

    if cfg.get('apron'):
        am = C.mat('apron', cfg['apron'], roughness=0.9)
        C.box('Apron', (0.32, 0.035, 0.58), (0, -0.225, 0.66), am, parent=root)
        C.box('ApronTop', (0.24, 0.035, 0.28), (0, -0.23, 1.03), am, parent=root)
    if cfg.get('sash'):
        sm = C.mat('sash', cfg['sash'], roughness=0.8)
        C.box('Sash', (0.07, 0.35, 0.5), (0.17, 0, 0.96), sm, parent=root, rot=(0, 0.25, 0))
    if cfg.get('shawl'):
        shm = C.mat('shawl', cfg['shawl'], roughness=0.92)
        C.cone('Shawl', 0.32, 0.17, 0.42, (0, 0, 1.01), shm, parent=root, vertices=10)
    if cfg.get('scarf'):
        scm = C.mat('scarf', cfg['scarf'], roughness=0.9)
        C.torus('ScarfWrap', 0.145, 0.055, (0, 0, 1.218), scm, parent=root, major_segments=14, minor_segments=5)
        C.box('ScarfTail', (0.115, 0.055, 0.38), (0.10, -0.205, 1.0), scm, parent=root, rot=(0.05, 0.12, 0.04))
        C.box('ScarfTail2', (0.10, 0.05, 0.30), (-0.08, -0.21, 1.04), scm, parent=root, rot=(0.04, -0.12, -0.04))

    # Arms
    arm_mat = top if cfg.get('style') not in ('dress',) else skin
    for side, name in ((-1, 'ArmLPivot'), (1, 'ArmRPivot')):
        pivot = C.empty(name, (side * 0.29, 0, 1.14), parent=root)
        C.sphere('Shoulder' + ('L' if side < 0 else 'R'), 0.095, (0, 0, 0), top, parent=pivot, scale=(0.9, 0.9, 0.85), subdivisions=1)
        C.cylinder('Arm' + ('L' if side < 0 else 'R'), 0.06, 0.42, (0, 0, -0.23), arm_mat, parent=pivot, vertices=8)
        C.sphere('Hand' + ('L' if side < 0 else 'R'), 0.07, (0, 0, -0.46), skin, parent=pivot, subdivisions=1)

    if cfg.get('flower'):
        fm = C.mat('flower', cfg['flower'], roughness=0.7, emission=cfg['flower'], strength=0.25)
        C.sphere('Cattleya', 0.065, (0.17, -0.20, 1.07), fm, parent=root, scale=(1.2, 0.6, 1.0), subdivisions=1)
        C.sphere('Cattleya2', 0.045, (0.23, -0.17, 1.02), fm, parent=root, scale=(1.0, 0.6, 1.2), subdivisions=1)

    head = build_head(root, cfg, rng)
    # beads / necklace for some characters
    glow = cfg.get('glow')
    if glow:
        glow_mat = C.mat('mirrorGlow', glow, roughness=0.3, emission=glow, strength=1.2)
        C.box('MirrorCrack', (0.025, 0.03, 0.28), (0.02, -0.17, 1.14), glow_mat, parent=root, rot=(0.0, 0.35, 0.0))
    return root


def main():
    ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    targets = ids or sorted(CAST.keys())
    total = 0
    for cid in targets:
        build_cast(cid, CAST[cid])
        size = C.export_glb(os.path.join(OUT, cid + '.glb'))
        total += size
        print('cast %-12s %6d bytes' % (cid, size))
    print('cast total: %d files, %.1f KB' % (len(targets), total / 1024.0))


if __name__ == '__main__':
    main()
