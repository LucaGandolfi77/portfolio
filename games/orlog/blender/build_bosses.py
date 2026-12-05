"""Build ten low-poly, object-animated Orlog bosses and export one GLB each."""

import bpy
import math
import os
import sys
import json

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from common import (reset_scene, material, cube, cylinder, cone, sphere, empty,
                    collection, set_origin, action_for, export_glb)

VARIANTS = [
    {'id': 'b1', 'name': 'Sven the Bold', 'coat': (0.38, 0.17, 0.07), 'trim': (0.62, 0.36, 0.12),
     'hair': (0.55, 0.36, 0.18), 'beard': True, 'helmet': False, 'hood': False, 'weapon': 'axe',
     'shield': False, 'wide': 1.2, 'tall': 1.0},
    {'id': 'b2', 'name': 'Freydis', 'coat': (0.16, 0.27, 0.30), 'trim': (0.55, 0.68, 0.55),
     'hair': (0.52, 0.24, 0.09), 'beard': False, 'helmet': False, 'hood': False, 'weapon': 'spear',
     'shield': True, 'wide': 0.9, 'tall': 0.98},
    {'id': 'b3', 'name': 'Bjorn', 'coat': (0.27, 0.19, 0.12), 'trim': (0.45, 0.32, 0.18),
     'hair': (0.16, 0.10, 0.06), 'beard': True, 'helmet': False, 'hood': True, 'weapon': 'axe',
     'shield': False, 'wide': 1.35, 'tall': 1.04},
    {'id': 'b4', 'name': 'Eirik Bloodaxe', 'coat': (0.34, 0.06, 0.05), 'trim': (0.68, 0.22, 0.12),
     'hair': (0.13, 0.09, 0.07), 'beard': True, 'helmet': True, 'hood': False, 'weapon': 'axe',
     'shield': True, 'wide': 1.1, 'tall': 1.02},
    {'id': 'b5', 'name': 'Sigrid', 'coat': (0.35, 0.10, 0.28), 'trim': (0.72, 0.46, 0.26),
     'hair': (0.72, 0.55, 0.26), 'beard': False, 'helmet': False, 'hood': False, 'weapon': 'sword',
     'shield': False, 'wide': 0.9, 'tall': 1.0},
    {'id': 'b6', 'name': 'Ragnar', 'coat': (0.12, 0.18, 0.32), 'trim': (0.44, 0.52, 0.62),
     'hair': (0.35, 0.25, 0.16), 'beard': True, 'helmet': False, 'hood': False, 'weapon': 'axe',
     'shield': True, 'wide': 1.15, 'tall': 1.03},
    {'id': 'b7', 'name': 'Ivar', 'coat': (0.16, 0.30, 0.15), 'trim': (0.54, 0.62, 0.30),
     'hair': (0.20, 0.14, 0.08), 'beard': False, 'helmet': False, 'hood': True, 'weapon': 'spear',
     'shield': False, 'wide': 0.85, 'tall': 0.98},
    {'id': 'b8', 'name': 'Skadi', 'coat': (0.10, 0.24, 0.36), 'trim': (0.52, 0.75, 0.82),
     'hair': (0.72, 0.76, 0.78), 'beard': False, 'helmet': False, 'hood': True, 'weapon': 'bow',
     'shield': False, 'wide': 0.88, 'tall': 1.02},
    {'id': 'b9', 'name': 'Thor', 'coat': (0.30, 0.13, 0.06), 'trim': (0.67, 0.42, 0.16),
     'hair': (0.58, 0.30, 0.12), 'beard': True, 'helmet': False, 'hood': False, 'weapon': 'hammer',
     'shield': False, 'wide': 1.3, 'tall': 1.08},
    {'id': 'b10', 'name': 'Odin', 'coat': (0.12, 0.12, 0.16), 'trim': (0.54, 0.50, 0.39),
     'hair': (0.58, 0.56, 0.50), 'beard': True, 'helmet': False, 'hood': True, 'weapon': 'spear',
     'shield': False, 'wide': 1.0, 'tall': 1.06}
]


def make_boss(spec, out_dir):
    reset_scene()
    col = collection('Boss')
    coat = material('coat_' + spec['id'], spec['coat'], roughness=0.9)
    trim = material('trim_' + spec['id'], spec['trim'], roughness=0.7)
    hair = material('hair_' + spec['id'], spec['hair'], roughness=0.92)
    skin = material('skin_' + spec['id'], (0.78, 0.55, 0.40), roughness=0.9)
    leather = material('leather_' + spec['id'], (0.18, 0.10, 0.055), roughness=0.92)
    metal = material('metal_' + spec['id'], (0.46, 0.48, 0.52), roughness=0.4, metallic=0.7)
    gold = material('gold_' + spec['id'], (0.72, 0.49, 0.18), roughness=0.35, metallic=0.6)
    cloth = material('cloth_' + spec['id'], (0.30, 0.18, 0.12), roughness=0.96)

    root = empty('Root', (0, 0, 0), collection=col)
    wide = spec['wide']
    tall = spec['tall']

    torso = cube('Torso', (0.64 * wide, 0.34, 0.92 * tall), (0, 0, 1.02 * tall), coat, root, col)
    cube('Belt', (0.66 * wide, 0.36, 0.11), (0, 0, 0.62 * tall), leather, root, col)
    cube('BeltBuckle', (0.10, 0.07, 0.10), (0, -0.20, 0.62 * tall), gold, root, col)
    cube('Collar', (0.46 * wide, 0.26, 0.10), (0, 0, 1.46 * tall), trim, root, col)
    cube('ShoulderL', (0.18, 0.30, 0.20), (-0.38 * wide, 0, 1.36 * tall), trim, root, col)
    cube('ShoulderR', (0.18, 0.30, 0.20), (0.38 * wide, 0, 1.36 * tall), trim, root, col)

    cube('Cape', (0.66 * wide, 0.05, 0.9), (0, 0.22, 0.78 * tall), cloth, root, col)
    cube('CapeTrim', (0.72 * wide, 0.07, 0.08), (0, 0.21, 0.34 * tall), trim, root, col)

    head = sphere('Head', 0.27, (0, 0, 1.73 * tall), skin, root, col, scale=(1, .94, 1.1))
    set_origin(head, (0, 0, 1.47 * tall))
    eye = material('eye_' + spec['id'], (0.07, 0.035, 0.02), roughness=0.6)
    for side, x in ((-1, -0.095), (1, 0.095)):
        sphere('Eye' + ('L' if side < 0 else 'R'), 0.042, (x, -0.225, 1.78 * tall), eye, head, col)
        cube('Brow' + ('L' if side < 0 else 'R'), (0.14, 0.03, 0.035), (x, -0.225, 1.85 * tall), hair, head, col)
    sphere('Nose', 0.05, (0, -0.275, 1.69 * tall), skin, head, col, scale=(.8, 1.2, .9))
    cube('Mouth', (0.14, 0.02, 0.025), (0, -0.245, 1.58 * tall), leather, head, col)
    hair_obj = sphere('Hair', 0.285, (0, 0.035, 1.80 * tall), hair, head, col, scale=(1.02, .92, .9))
    if spec['beard']:
        cone('Beard', 0.20, 0.02, 0.42, (0, -0.16, 1.50 * tall), hair, head, col,
             rotation=(math.pi, 0, 0), vertices=8)
    if spec['hood']:
        cone('Hood', 0.36, 0.02, 0.5, (0, 0.08, 1.90 * tall), coat, head, col, vertices=9)
    if spec['helmet']:
        cylinder('Helmet', 0.29, 0.16, (0, 0, 1.92 * tall), metal, head, col, vertices=9)
        cone('HelmetTop', 0.18, 0.01, 0.22, (0, 0, 2.10 * tall), gold, head, col, vertices=8)
        cone('HornL', 0.09, 0.01, 0.42, (-0.32, 0, 2.05 * tall), gold, head, col,
             rotation=(0, -0.9, 0), vertices=7)
        cone('HornR', 0.09, 0.01, 0.42, (0.32, 0, 2.05 * tall), gold, head, col,
             rotation=(0, 0.9, 0), vertices=7)
    else:
        cylinder('HeadBand', 0.27, 0.05, (0, 0, 1.92 * tall), trim, head, col, vertices=10)

    arm_l = cylinder('ArmL', 0.105, 0.68, (-0.47 * wide, 0, 1.12 * tall), coat, root, col, vertices=8)
    set_origin(arm_l, (-0.40 * wide, 0, 1.43 * tall))
    arm_r = cylinder('ArmR', 0.105, 0.68, (0.47 * wide, 0, 1.12 * tall), coat, root, col, vertices=8)
    set_origin(arm_r, (0.40 * wide, 0, 1.43 * tall))
    sphere('HandL', 0.12, (-0.47 * wide, 0, 0.78 * tall), skin, arm_l, col)
    sphere('HandR', 0.12, (0.47 * wide, 0, 0.78 * tall), skin, arm_r, col)

    # Simple props parented to hands.
    if spec['weapon'] in ('axe', 'hammer'):
        cylinder('Handle', 0.045, 0.78, (0.47 * wide, 0, 0.55 * tall), leather, arm_r, col)
        cube('Head', (0.34, 0.08, 0.22), (0.47 * wide, 0, 0.18 * tall), metal, arm_r, col)
    elif spec['weapon'] == 'spear':
        cylinder('Spear', 0.03, 1.35, (0.47 * wide, 0, 1.1 * tall), leather, arm_r, col)
        cone('SpearTip', 0.10, 0.01, 0.28, (0.47 * wide, 0, 1.90 * tall), metal, arm_r, col, vertices=7)
    elif spec['weapon'] == 'sword':
        cube('Blade', (0.07, 0.03, 0.8), (0.47 * wide, 0, 0.55 * tall), metal, arm_r, col)
        cube('Guard', (0.28, 0.08, 0.06), (0.47 * wide, 0, 0.18 * tall), gold, arm_r, col)
    elif spec['weapon'] == 'bow':
        cylinder('Bow', 0.035, 0.8, (0.47 * wide, 0, 0.9 * tall), leather, arm_r, col,
                 rotation=(0, math.pi / 2, 0), vertices=8)
        cylinder('String', 0.008, 0.75, (0.47 * wide, 0, 0.9 * tall), cloth, arm_r, col,
                 rotation=(0, math.pi / 2, 0), vertices=6)

    if spec['shield']:
        cylinder('Shield', 0.40, 0.07, (-0.47 * wide, 0, 0.92 * tall), trim, arm_l, col,
                 rotation=(math.pi / 2, 0, 0), vertices=10)
        cylinder('ShieldBoss', 0.13, 0.09, (-0.47 * wide, -0.06, 0.92 * tall), metal, arm_l, col,
                 rotation=(math.pi / 2, 0, 0), vertices=9)

    # Actions: one action per part per pose. Runtime plays clips matching the pose prefix.
    def frames_for(pose):
        if pose == 'Idle':
            return 1, 16, 32
        return 1, 7, 14, 24

    a, b, c = frames_for('Idle')
    action_for(root, 'Idle_Root', [(a, {'loc': (0, 0, 0)}), (b, {'loc': (0, 0, 0.018)}), (c, {'loc': (0, 0, 0)})])
    action_for(head, 'Idle_Head', [(a, {'rot': (0.02, 0, 0)}), (b, {'rot': (-0.025, 0, 0.015)}), (c, {'rot': (0.02, 0, 0)})])
    action_for(arm_l, 'Idle_ArmL', [(a, {'rot': (0, 0, -0.10)}), (b, {'rot': (0, 0, -0.16)}), (c, {'rot': (0, 0, -0.10)})])
    action_for(arm_r, 'Idle_ArmR', [(a, {'rot': (0, 0, 0.10)}), (b, {'rot': (0, 0, 0.16)}), (c, {'rot': (0, 0, 0.10)})])

    action_for(root, 'Greet_Root', [(1, {'loc': (0, 0, 0)}), (7, {'loc': (0, 0, 0.04)}), (14, {'loc': (0, 0, 0)})])
    action_for(head, 'Greet_Head', [(1, {'rot': (0, 0, 0)}), (7, {'rot': (0.18, 0, 0)}), (14, {'rot': (0, 0, 0)})])
    action_for(arm_r, 'Greet_ArmR', [(1, {'rot': (0, 0, 0.1)}), (7, {'rot': (-1.25, 0, 0.25)}), (14, {'rot': (0, 0, 0.1)})])
    action_for(head, 'Taunt_Head', [(1, {'rot': (0, 0, 0)}), (7, {'rot': (-0.08, 0, 0.20)}), (14, {'rot': (0.03, 0, -0.12)}), (24, {'rot': (0, 0, 0)})])
    action_for(arm_l, 'Taunt_ArmL', [(1, {'rot': (0, 0, -0.1)}), (7, {'rot': (-0.8, 0, -0.5)}), (14, {'rot': (-0.3, 0, -0.2)}), (24, {'rot': (0, 0, -0.1)})])
    action_for(arm_r, 'Taunt_ArmR', [(1, {'rot': (0, 0, 0.1)}), (7, {'rot': (-0.6, 0, 0.5)}), (14, {'rot': (-0.2, 0, 0.2)}), (24, {'rot': (0, 0, 0.1)})])
    action_for(root, 'Hit_Root', [(1, {'rot': (0, 0, 0), 'loc': (0, 0, 0)}), (5, {'rot': (-0.16, 0, 0.04), 'loc': (0, 0.06, -0.02)}), (14, {'rot': (0.04, 0, -0.01), 'loc': (0, -0.01, 0)}), (24, {'rot': (0, 0, 0), 'loc': (0, 0, 0)})])
    action_for(head, 'Hit_Head', [(1, {'rot': (0, 0, 0)}), (5, {'rot': (0.20, 0, -0.18)}), (14, {'rot': (-0.08, 0, 0.06)}), (24, {'rot': (0, 0, 0)})])
    action_for(root, 'Win_Root', [(1, {'loc': (0, 0, 0)}), (8, {'loc': (0, 0, 0.12)}), (16, {'loc': (0, 0, 0)}), (24, {'loc': (0, 0, 0.06)})])
    action_for(head, 'Win_Head', [(1, {'rot': (0, 0, 0)}), (8, {'rot': (-0.2, 0, 0)}), (24, {'rot': (-0.1, 0, 0)})])
    action_for(arm_l, 'Win_ArmL', [(1, {'rot': (0, 0, -0.1)}), (8, {'rot': (-2.2, 0, -0.2)}), (24, {'rot': (-2.0, 0, -0.2)})])
    action_for(arm_r, 'Win_ArmR', [(1, {'rot': (0, 0, 0.1)}), (8, {'rot': (-2.2, 0, 0.2)}), (24, {'rot': (-2.0, 0, 0.2)})])
    action_for(root, 'Lose_Root', [(1, {'rot': (0, 0, 0), 'loc': (0, 0, 0)}), (12, {'rot': (0.22, 0, 0), 'loc': (0, -0.02, -0.04)}), (24, {'rot': (0.3, 0, 0), 'loc': (0, -0.03, -0.06)})])
    action_for(head, 'Lose_Head', [(1, {'rot': (0, 0, 0)}), (12, {'rot': (0.35, 0, 0)}), (24, {'rot': (0.45, 0, 0)})])
    action_for(arm_l, 'Lose_ArmL', [(1, {'rot': (0, 0, -0.1)}), (24, {'rot': (0.3, 0, -0.05)})])
    action_for(arm_r, 'Lose_ArmR', [(1, {'rot': (0, 0, 0.1)}), (24, {'rot': (0.3, 0, 0.05)})])

    export_glb(os.path.join(out_dir, spec['id'] + '.glb'), animations=True)


def main():
    out_dir = 'games/orlog/models/bosses'
    os.makedirs(out_dir, exist_ok=True)
    for spec in VARIANTS:
        print('building', spec['id'], spec['name'])
        make_boss(spec, out_dir)
    manifest = [{k: spec[k] for k in ('id', 'name')} for spec in VARIANTS]
    with open(os.path.join(out_dir, 'manifest.json'), 'w', encoding='utf-8') as handle:
        json.dump(manifest, handle, ensure_ascii=False, indent=2)
    print('boss manifest written')


if __name__ == '__main__':
    main()
