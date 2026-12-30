"""Arena Royale 2 — procedural Blender models exported as GLB.

Usage: blender -b -P games/arena-royale-2/blender/make_models.py
Outputs: models/hero.glb, models/enemies.glb, models/weapons.glb, models/props.glb
"""
import bpy
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C


def humanoid(prefix, main, accent, dark, visor, scale=1.0, torso=(0.92, 0.58, 0.82),
             head_r=0.31, arm_len=0.68, leg_len=0.74, leg_w=0.22, arm_w=0.2, extras=None):
    root = C.pivot(prefix)
    root.scale = (scale, scale, scale)
    root["kind"] = 'character'
    root["prefix"] = prefix

    # pelvis
    C.box(prefix + '_pelvis', (0.64, 0.44, 0.26), dark, (0, 0, 0.84), parent=root, bevel=0.05)
    # torso pivot
    torso_p = C.pivot(prefix + '_torso', (0, 0, 1.16), parent=root)
    tw, td, th = torso
    C.box(prefix + '_chest', (tw, td, th), main, (0, 0, 0), parent=torso_p, bevel=0.09)
    C.box(prefix + '_plate', (tw * 0.72, td * 0.35, th * 0.5), accent, (0, -td * 0.52, th * 0.06),
          parent=torso_p, bevel=0.05)
    C.box(prefix + '_belt', (tw * 0.96, td * 0.9, 0.11), accent, (0, 0, -th * 0.52), parent=torso_p, bevel=0.03)
    # head pivot
    head_p = C.pivot(prefix + '_head', (0, 0, 1.16 + th * 0.5 + head_r * 0.92), parent=root)
    C.sph(prefix + '_skull', head_r, main, (0, -0.02, 0), parent=head_p, seg=(12, 8))
    C.box(prefix + '_visor', (head_r * 1.35, head_r * 0.5, head_r * 0.42), dark, (0, -head_r * 0.82, head_r * 0.08),
          parent=head_p, bevel=0.04)
    C.box(prefix + '_eyes', (head_r * 0.95, head_r * 0.18, head_r * 0.16), visor, (0, -head_r * 1.03, head_r * 0.08),
          parent=head_p, emit=visor, rough=0.3)
    # arms
    arm_l = C.pivot(prefix + '_armL', (-(tw * 0.5 + arm_w * 0.55), 0, 1.16 + th * 0.34), parent=root)
    arm_r = C.pivot(prefix + '_armR', (tw * 0.5 + arm_w * 0.55, 0, 1.16 + th * 0.34), parent=root)
    for tag, p in (('L', arm_l), ('R', arm_r)):
        C.box(prefix + '_arm' + tag, (arm_w, arm_w, arm_len), dark, (0, 0, -arm_len * 0.42), parent=p, bevel=0.05)
        C.box(prefix + '_bracer' + tag, (arm_w * 1.2, arm_w * 1.15, arm_len * 0.28), accent,
              (0, -0.02, -arm_len * 0.2), parent=p, bevel=0.03)
        C.sph(prefix + '_hand' + tag, arm_w * 0.56, accent, (0, -0.03, -arm_len * 0.82), parent=p,
              seg=(10, 7), scale=(1, 1, 0.85))
    # legs
    for tag, x in (('L', -(leg_w * 0.9)), ('R', leg_w * 0.9)):
        p = C.pivot(prefix + '_leg' + tag, (x, 0, 0.82), parent=root)
        C.box(prefix + '_legmesh' + tag, (leg_w, leg_w * 1.05, leg_len), dark, (0, 0, -leg_len * 0.48),
              parent=p, bevel=0.05)
        C.box(prefix + '_boot' + tag, (leg_w * 1.25, leg_w * 1.6, 0.2), accent, (0, -0.08, -leg_len * 0.9),
              parent=p, bevel=0.05)
    anchor = C.pivot(prefix + '_weaponAnchor', (tw * 0.5 + arm_w * 0.75, -0.25, 1.1), parent=root)
    if extras:
        extras(root, torso_p, head_p, arm_l, arm_r)
    return root


def add_spikes(prefix, parent, color, count=5, radius=0.34, z=0.42, emit=None):
    for i in range(count):
        a = i * math.tau / count
        C.cone(prefix + '_spike' + str(i), 0.09, 0.01, 0.32, color,
               (math.cos(a) * radius, math.sin(a) * radius, z), parent=parent, emit=emit, seg=6)


# ------------------------------------------------------------------ characters

def make_hero():
    def extras(root, torso, head, arm_l, arm_r):
        C.box('Hero_backpack', (0.62, 0.3, 0.6), '#1c2740', (0, 0.38, 0.05), parent=torso, bevel=0.06)
        C.box('Hero_packlight', (0.18, 0.08, 0.18), '#7ff4ff', (0, 0.54, 0.12), parent=torso,
              emit='#7ff4ff', rough=0.3)
        C.box('Hero_scarf', (0.6, 0.16, 0.14), '#ffd166', (0, -0.02, 0.34), parent=torso, bevel=0.03)
        C.box('Hero_badge', (0.2, 0.08, 0.2), '#ffd166', (0.24, -0.34, 0.16), parent=torso,
              bevel=0.02, emit='#ffd166', strength=0.6)
        C.box('Hero_band', (0.56, 0.08, 0.09), '#ffd166', (0, -0.3, 0.12), parent=head, bevel=0.03)
        C.sph('Hero_shoulderL', 0.17, '#f2f6ff', (-0.07, 0, 0.04), parent=arm_l, scale=(1.2, 1, 0.8), seg=(10, 7))
        C.sph('Hero_shoulderR', 0.17, '#f2f6ff', (0.07, 0, 0.04), parent=arm_r, scale=(1.2, 1, 0.8), seg=(10, 7))
    return humanoid('Hero', '#3fb8e8', '#f2f6ff', '#1c2740', '#7ff4ff', scale=1.0, extras=extras)


def make_enemies():
    roots = []

    def runner_extras(root, torso, head, arm_l, arm_r):
        C.box('Runner_bandana', (0.56, 0.1, 0.12), '#ffb347', (0, -0.27, 0.08), parent=head, bevel=0.03)
        C.box('Runner_tail', (0.12, 0.5, 0.12), '#ffb347', (0, 0.35, 0.16), parent=torso, rot=(18, 0, 0), bevel=0.03)
    roots.append(humanoid('Enemy_Runner', '#ff6b5e', '#ffb347', '#2a1a20', '#ffe27a', scale=0.94,
                          torso=(0.7, 0.46, 0.68), head_r=0.28, arm_len=0.62, leg_len=0.82,
                          leg_w=0.18, arm_w=0.16, extras=runner_extras))
    roots[-1]["archetype"] = 'runner'

    def bruiser_extras(root, torso, head, arm_l, arm_r):
        for side, p in (('L', arm_l), ('R', arm_r)):
            C.box('Bruiser_pad' + side, (0.34, 0.4, 0.28), '#cfd8b0', (0, 0, 0.08), parent=p, bevel=0.07)
            C.box('Bruiser_fist' + side, (0.32, 0.36, 0.3), '#22281f', (0, -0.02, -0.62), parent=p, bevel=0.06)
        C.box('Bruiser_plate', (0.8, 0.2, 0.34), '#cfd8b0', (0, -0.38, 0.12), parent=torso, bevel=0.06)
        C.box('Bruiser_helm', (0.46, 0.46, 0.16), '#22281f', (0, 0, 0.22), parent=head, bevel=0.05)
    roots.append(humanoid('Enemy_Bruiser', '#7b8b5a', '#cfd8b0', '#22281f', '#ff9f3a', scale=1.12,
                          torso=(1.15, 0.76, 0.95), head_r=0.29, arm_len=0.72, leg_len=0.7,
                          leg_w=0.27, arm_w=0.31, extras=bruiser_extras))
    roots[-1]["archetype"] = 'bruiser'

    def sniper_extras(root, torso, head, arm_l, arm_r):
        C.cone('Sniper_hood', 0.42, 0.06, 0.5, '#9d5cff', (0, 0.06, 0.18), parent=head, seg=10)
        C.box('Sniper_cape', (0.72, 0.16, 0.9), '#1b1730', (0, 0.36, -0.1), parent=torso, bevel=0.04)
        C.box('Sniper_scarf', (0.56, 0.18, 0.15), '#41c8e0', (0, -0.03, 0.32), parent=torso, bevel=0.03)
        C.cyl('Sniper_lens', 0.07, 0.26, '#b6f4ff', (0, -0.34, 0.16), parent=head, rot=(90, 0, 0),
              emit='#b6f4ff', rough=0.25)
        C.cyl('Sniper_antenna', 0.025, 0.6, '#41c8e0', (0.24, 0.05, 0.28), parent=head, emit='#41c8e0')
    roots.append(humanoid('Enemy_Sniper', '#9d5cff', '#41c8e0', '#1b1730', '#b6f4ff', scale=1.0,
                          torso=(0.8, 0.5, 0.82), head_r=0.29, arm_len=0.72, leg_len=0.78,
                          leg_w=0.19, arm_w=0.17, extras=sniper_extras))
    roots[-1]["archetype"] = 'sniper'

    def bomber_extras(root, torso, head, arm_l, arm_r):
        C.sph('Bomber_belly', 0.44, '#ffb13b', (0, -0.04, -0.12), parent=torso, scale=(1.05, 0.85, 0.85), seg=(12, 8))
        C.box('Bomber_pack', (0.62, 0.34, 0.72), '#2a1e16', (0, 0.42, 0.02), parent=torso, bevel=0.05)
        for i, x in enumerate((-0.18, 0, 0.18)):
            C.cyl('Bomber_tank' + str(i), 0.09, 0.62, i == 1 and '#ff5e3b' or '#e9d7a8',
                  (x, 0.58, 0.04), parent=torso, emit=i == 1 and '#ff5e3b' or None, strength=1.4)
        C.box('Bomber_helmet', (0.5, 0.48, 0.16), '#2a1e16', (0, 0, 0.2), parent=head, bevel=0.05)
        C.sph('Bomber_fuse', 0.07, '#ff5e3b', (0, 0, 0.34), parent=head, emit='#ff5e3b', strength=2.0, seg=(8, 6))
    roots.append(humanoid('Enemy_Bomber', '#ffb13b', '#e9d7a8', '#2a1e16', '#ff6a3a', scale=1.04,
                          torso=(0.96, 0.64, 0.8), head_r=0.3, arm_len=0.64, leg_len=0.7,
                          leg_w=0.23, arm_w=0.22, extras=bomber_extras))
    roots[-1]["archetype"] = 'bomber'

    def warden_extras(root, torso, head, arm_l, arm_r):
        C.box('Warden_shield', (0.16, 0.86, 1.0), '#d7efff', (-0.28, -0.42, -0.02), parent=arm_l, bevel=0.08)
        C.box('Warden_shieldglow', (0.08, 0.42, 0.42), '#4f8fd0', (-0.33, -0.5, -0.02), parent=arm_l,
              emit='#4f8fd0', strength=1.6, bevel=0.04)
        C.sph('Warden_halo', 0.44, '#d7efff', (0, 0.1, 0.34), parent=head, scale=(1, 1, 0.18), seg=(12, 6),
              emit='#d7efff', strength=0.8)
        C.box('Warden_crest', (0.16, 0.1, 0.42), '#d7efff', (0, -0.3, 0.26), parent=head, bevel=0.03)
    roots.append(humanoid('Enemy_Warden', '#4f8fd0', '#d7efff', '#162337', '#7fe0ff', scale=1.03,
                          torso=(0.94, 0.58, 0.84), head_r=0.3, arm_len=0.7, leg_len=0.76,
                          leg_w=0.22, arm_w=0.2, extras=warden_extras))
    roots[-1]["archetype"] = 'warden'

    def captain_extras(root, torso, head, arm_l, arm_r):
        C.box('Captain_cape', (0.94, 0.18, 1.2), '#b06ad0', (0, 0.42, -0.12), parent=torso, bevel=0.06)
        C.sph('Captain_brooch', 0.13, '#ffd166', (0, -0.36, 0.18), parent=torso, emit='#ffd166', strength=1.2, seg=(10, 8))
        C.box('Captain_crownbase', (0.46, 0.46, 0.14), '#ffd166', (0, 0, 0.26), parent=head, bevel=0.04,
              emit='#ffd166', strength=0.7)
        add_spikes('Captain', head, '#ffd166', count=5, radius=0.26, z=0.5, emit='#ffd166')
        for side, p in (('L', arm_l), ('R', arm_r)):
            C.box('Captain_pad' + side, (0.36, 0.42, 0.3), '#b06ad0', (0, 0, 0.08), parent=p, bevel=0.08)
            C.cyl('Captain_spike' + side, 0.08, 0.34, '#ffd166', (-0.08 if side == 'L' else 0.08, 0, 0.3), parent=p,
                  emit='#ffd166', strength=0.8, r2=0.01, seg=6)
        for side, p in (('L', arm_l), ('R', arm_r)):
            C.box('Captain_horn' + side, (0.1, 0.16, 0.3), '#ffd166', (0, -0.02, -0.56), parent=p,
                  rot=(0, 0, 25 if side == 'L' else -25), emit='#ffd166', strength=0.6, bevel=0.03)
    roots.append(humanoid('Enemy_Captain', '#ffd166', '#b06ad0', '#2a1730', '#ff6bd6', scale=1.28,
                          torso=(1.0, 0.64, 0.94), head_r=0.32, arm_len=0.76, leg_len=0.76,
                          leg_w=0.24, arm_w=0.23, extras=captain_extras))
    roots[-1]["archetype"] = 'captain'
    return roots


# ------------------------------------------------------------------ weapons

def build_weapon(key, color, accent='#eef3ff', dark='#1b2030', length=1.0, form=None):
    root = C.pivot('Weapon_' + key)
    root["kind"] = 'weapon'
    root["weapon"] = key

    def b(name, size, loc, mat_color=None, rot=(0, 0, 0), bevel=0.03, emit=None, strength=1.0):
        return C.box(f'W_{key}_{name}', size, mat_color or color, loc, parent=root, rot=rot, bevel=bevel,
                     emit=emit, strength=strength)

    def cy(name, r, depth, loc, mat_color=None, rot=(90, 0, 0), emit=None, r2=None, strength=1.0):
        return C.cyl(f'W_{key}_{name}', r, depth, mat_color or color, loc, parent=root, rot=rot,
                     r2=r2, emit=emit, strength=strength)

    if form == 'fists':
        b('gloveL', (0.27, 0.32, 0.3), (-0.23, -0.08, 0), accent, bevel=0.07)
        b('gloveR', (0.27, 0.32, 0.3), (0.23, -0.08, 0), accent, bevel=0.07)
        b('knuckleL', (0.2, 0.08, 0.12), (-0.23, -0.24, 0.05), '#ffd166', bevel=0.03)
        b('knuckleR', (0.2, 0.08, 0.12), (0.23, -0.24, 0.05), '#ffd166', bevel=0.03)
        muzzle = (0, -0.42, 0.02)
    elif form == 'pistol':
        b('grip', (0.16, 0.24, 0.32), (0, 0.08, -0.12), dark, rot=(12, 0, 0), bevel=0.04)
        b('frame', (0.19, 0.6, 0.22), (0, -0.18, 0.06), color, bevel=0.04)
        b('barrel', (0.13, length * 0.75, 0.15), (0, -0.42 - length * 0.37, 0.09), accent, bevel=0.03)
        cy('drum', 0.14, 0.22, (0, -0.14, 0.04), '#9aa5b8', rot=(0, 0, 90))
        muzzle = (0, -0.42 - length * 0.75, 0.09)
    elif form == 'rifle':
        b('stock', (0.2, 0.44, 0.28), (0, 0.28, 0.02), dark, rot=(-8, 0, 0), bevel=0.05)
        b('body', (0.22, 0.64, 0.26), (0, -0.22, 0.08), color, bevel=0.05)
        b('barrel', (0.11, length, 0.12), (0, -0.55 - length / 2, 0.1), accent, bevel=0.03)
        b('mag', (0.15, 0.2, 0.42), (0, -0.14, -0.22), dark, rot=(18, 0, 0), bevel=0.03)
        b('sight', (0.12, 0.28, 0.1), (0, -0.18, 0.28), dark, bevel=0.03)
        muzzle = (0, -0.55 - length, 0.1)
    elif form == 'smg':
        b('body', (0.22, 0.55, 0.28), (0, -0.1, 0.08), color, bevel=0.05)
        b('barrel', (0.1, length * 0.6, 0.1), (0, -0.5 - length * 0.3, 0.1), accent, bevel=0.03)
        b('mag', (0.15, 0.18, 0.46), (0, -0.03, -0.24), dark, bevel=0.03)
        b('grip', (0.14, 0.2, 0.28), (0, 0.2, -0.1), dark, rot=(15, 0, 0), bevel=0.04)
        b('sight', (0.1, 0.2, 0.09), (0, -0.08, 0.29), accent, bevel=0.02)
        muzzle = (0, -0.5 - length * 0.6, 0.1)
    elif form == 'shotgun':
        b('stock', (0.22, 0.42, 0.3), (0, 0.28, 0.04), dark, rot=(-10, 0, 0), bevel=0.05)
        b('body', (0.26, 0.6, 0.3), (0, -0.18, 0.08), color, bevel=0.06)
        cy('tubeA', 0.085, length, (0.07, -0.48 - length / 2, 0.12), accent)
        cy('tubeB', 0.085, length, (-0.07, -0.48 - length / 2, 0.12), accent)
        b('pump', (0.28, 0.3, 0.22), (0, -0.55, -0.05), dark, bevel=0.04)
        muzzle = (0, -0.48 - length, 0.12)
    elif form == 'sniper':
        b('stock', (0.18, 0.5, 0.3), (0, 0.34, 0.02), dark, rot=(-8, 0, 0), bevel=0.05)
        b('body', (0.2, 0.62, 0.24), (0, -0.2, 0.08), color, bevel=0.05)
        cy('barrel', 0.055, length, (0, -0.55 - length / 2, 0.1), accent)
        cy('scope', 0.075, 0.52, (0, -0.16, 0.32), dark)
        cy('scopeGlow', 0.08, 0.08, (0, -0.42, 0.32), accent, emit=accent)
        b('bipod', (0.06, 0.22, 0.06), (0.1, -0.8, -0.08), dark, rot=(0, 0, 20), bevel=0.02)
        muzzle = (0, -0.55 - length, 0.1)
    elif form == 'double':
        b('stock', (0.22, 0.44, 0.3), (0, 0.28, 0.02), dark, bevel=0.05)
        b('body', (0.28, 0.58, 0.3), (0, -0.2, 0.08), color, bevel=0.06)
        cy('barrelL', 0.09, length, (-0.14, -0.5 - length / 2, 0.12), accent)
        cy('barrelR', 0.09, length, (0.14, -0.5 - length / 2, 0.12), accent)
        b('grip', (0.16, 0.24, 0.28), (0, 0.02, -0.2), dark, rot=(15, 0, 0), bevel=0.04)
        muzzle = (0, -0.5 - length, 0.12)
    elif form == 'minigun':
        b('body', (0.36, 0.5, 0.36), (0, -0.1, 0.08), color, bevel=0.06)
        cy('drum', 0.28, 0.32, (0, 0.12, 0.1), dark, rot=(0, 90, 0))
        for i in range(6):
            a = i * math.tau / 6
            cy('barrel' + str(i), 0.055, length, (math.cos(a) * 0.13, -0.5 - length / 2, 0.08 + math.sin(a) * 0.13), accent)
        b('handle', (0.12, 0.26, 0.24), (0.28, 0.18, 0.05), dark, bevel=0.03)
        muzzle = (0, -0.5 - length, 0.08)
    elif form == 'bazooka':
        cy('tube', 0.17, length * 1.5, (0, -0.4, 0.08), color)
        cy('flare', 0.25, 0.34, (0, -0.4 - length * 0.75, 0.08), accent, r2=0.17)
        b('grip', (0.14, 0.22, 0.3), (0, 0.08, -0.16), dark, rot=(14, 0, 0), bevel=0.04)
        b('sight', (0.08, 0.24, 0.14), (0, -0.25, 0.3), accent, bevel=0.03)
        muzzle = (0, -0.4 - length * 0.92, 0.08)
    elif form == 'quadzooka':
        b('drum', (0.46, 0.34, 0.44), (0, -0.08, 0.08), color, bevel=0.08)
        for i, (x, z) in enumerate(((-0.13, 0.18), (0.13, 0.18), (-0.13, -0.03), (0.13, -0.03))):
            cy('tube' + str(i), 0.085, length, (x, -0.38 - length / 2, z), accent)
        b('handle', (0.14, 0.26, 0.28), (0, 0.22, -0.12), dark, rot=(12, 0, 0), bevel=0.04)
        muzzle = (0, -0.38 - length, 0.08)
    elif form == 'burst':
        b('stock', (0.2, 0.44, 0.28), (0, 0.28, 0.03), dark, bevel=0.05)
        b('body', (0.23, 0.68, 0.26), (0, -0.2, 0.08), color, bevel=0.05)
        b('barrel', (0.09, length, 0.1), (0, -0.54 - length / 2, 0.1), accent, bevel=0.03)
        b('mag', (0.17, 0.22, 0.46), (0, -0.08, -0.24), accent, rot=(12, 0, 0), bevel=0.03)
        b('rail', (0.16, 0.36, 0.1), (0, -0.2, 0.27), dark, bevel=0.03)
        muzzle = (0, -0.54 - length, 0.1)
    elif form == 'crossbow':
        b('stock', (0.2, 0.66, 0.24), (0, 0.1, 0.02), color, bevel=0.05)
        b('limb', (1.1, 0.14, 0.12), (0, -0.46, 0.1), accent, bevel=0.04)
        b('prod', (0.08, 0.5, 0.1), (0, -0.62, 0.12), dark, bevel=0.02)
        cy('bolt', 0.035, 0.9, (0, -0.68, 0.16), '#eef3ff')
        b('string', (0.86, 0.03, 0.03), (0, -0.46, 0.18), '#d7e6ff', bevel=0.0)
        muzzle = (0, -0.9, 0.16)
    elif form == 'flame':
        cy('tankA', 0.15, 0.62, (-0.14, 0.02, 0.08), color)
        cy('tankB', 0.15, 0.62, (0.14, 0.02, 0.08), dark)
        b('nozzle', (0.2, length, 0.2), (0, -0.5 - length / 2, 0.08), accent, bevel=0.05)
        cy('tip', 0.12, 0.2, (0, -0.5 - length - 0.08, 0.08), '#ff9a3a', rot=(90, 0, 0), emit='#ff9a3a',
           r2=0.18)
        b('grip', (0.14, 0.22, 0.28), (0, 0.25, -0.16), '#2a1e16', rot=(12, 0, 0), bevel=0.04)
        muzzle = (0, -0.5 - length - 0.18, 0.08)
    elif form == 'launcher':
        cy('tube', 0.21, 0.74, (0, -0.34, 0.1), color)
        cy('drum', 0.2, 0.3, (0, -0.26, -0.02), '#353b2a', rot=(0, 90, 0))
        b('stock', (0.2, 0.44, 0.28), (0, 0.3, 0.02), '#353b2a', bevel=0.05)
        b('grip', (0.14, 0.22, 0.3), (0, 0.02, -0.16), dark, rot=(12, 0, 0), bevel=0.04)
        muzzle = (0, -0.72, 0.1)
    elif form == 'laser':
        b('body', (0.24, 0.74, 0.26), (0, -0.16, 0.08), color, bevel=0.06)
        cy('emitter', 0.11, length, (0, -0.56 - length / 2, 0.08), accent)
        cy('ringA', 0.18, 0.12, (0, -0.44, 0.08), '#5ee0ff', rot=(90, 0, 0), emit='#5ee0ff', strength=2.4)
        cy('ringB', 0.15, 0.1, (0, -0.72, 0.08), '#5ee0ff', rot=(90, 0, 0), emit='#5ee0ff', strength=2.0)
        b('stock', (0.2, 0.42, 0.26), (0, 0.3, 0.02), dark, bevel=0.05)
        muzzle = (0, -0.56 - length, 0.08)
    elif form == 'frost':
        cy('tank', 0.19, 0.68, (0, -0.1, 0.08), color)
        b('body', (0.3, 0.36, 0.34), (0, -0.42, 0.08), accent, bevel=0.06)
        cy('dish', 0.24, 0.14, (0, -0.66, 0.08), '#bff3ff', rot=(90, 0, 0), emit='#bff3ff', strength=1.8, r2=0.12)
        b('grip', (0.14, 0.22, 0.28), (0, 0.24, -0.16), dark, rot=(12, 0, 0), bevel=0.04)
        muzzle = (0, -0.74, 0.08)
    elif form == 'plasma':
        b('body', (0.3, 0.6, 0.32), (0, -0.12, 0.08), color, bevel=0.07)
        cy('chamber', 0.3, 0.3, (0, 0.14, 0.1), '#3a2450', rot=(0, 90, 0))
        C.sph('W_' + key + '_core', 0.2, '#b06ad0', (0, -0.42, 0.08), parent=root, emit='#d9a4ff', strength=3.0)
        for i in range(3):
            a = i * math.tau / 3
            b('prong' + str(i), (0.08, 0.44, 0.1), (math.cos(a) * 0.23, -0.66, 0.08 + math.sin(a) * 0.23),
              accent, bevel=0.03)
        b('stock', (0.2, 0.4, 0.28), (0, 0.32, 0.02), dark, bevel=0.05)
        muzzle = (0, -0.9, 0.08)
    else:
        b('body', (0.2, 0.4, 0.2), (0, 0, 0.08), color)
        muzzle = (0, -0.45, 0.08)

    C.pivot(f'W_{key}_Muzzle', muzzle, parent=root)
    return root


WEAPON_SPECS = [
    ('fists', '#cccccc', '#eef3ff', 'fists', 0),
    ('peacemaker', '#c8a06a', '#f4e3c0', 'pistol', 0.7),
    ('ar', '#5f8fd0', '#d5e6ff', 'rifle', 1.0),
    ('smg', '#b06ad0', '#f0dcff', 'smg', 0.55),
    ('shotgun', '#e0863a', '#ffd9b0', 'shotgun', 0.8),
    ('sniper', '#3fc0b0', '#d0fff6', 'sniper', 1.35),
    ('dbs', '#d85a5a', '#ffd0d0', 'double', 0.95),
    ('scar', '#5fc06a', '#d6ffd9', 'burst', 0.85),
    ('kar99', '#9a7a4a', '#efe0c0', 'sniper', 1.2),
    ('minigun', '#8a92a8', '#e6eaf5', 'minigun', 1.0),
    ('bazooka', '#8aa05a', '#dbe7b0', 'bazooka', 0.9),
    ('quadzooka', '#5ac8c0', '#d4fffb', 'quadzooka', 0.85),
    ('revolver', '#c9a24a', '#fff0c0', 'pistol', 0.85),
    ('burst', '#4ea8ff', '#e2f0ff', 'burst', 0.9),
    ('crossbow', '#7d6a4a', '#e8d7a8', 'crossbow', 0.95),
    ('flame', '#d8652f', '#ffd2b0', 'flame', 0.85),
    ('launcher', '#6f8a4a', '#d7e5b0', 'launcher', 0.8),
    ('laser', '#58b8ff', '#dff6ff', 'laser', 1.0),
    ('frost', '#6fd6ff', '#e4f8ff', 'frost', 0.85),
    ('plasma', '#9b62e8', '#e4d0ff', 'plasma', 0.95),
]


def make_weapons():
    roots = []
    for key, color, accent, form, length in WEAPON_SPECS:
        roots.append(build_weapon(key, color, accent, '#1b2030', length, form))
    return roots


# ------------------------------------------------------------------ props

def make_props():
    roots = []

    # trees (origin at ground, z up)
    for tag, h, r, color in (('A', 3.4, 1.25, '#2e6b3a'), ('B', 4.1, 1.05, '#245c3a'), ('C', 2.9, 1.4, '#3b7a45')):
        root = C.pivot('Tree_Pine_' + tag)
        root["kind"] = 'tree'
        C.cyl('Tree_' + tag + '_trunk', 0.19, 1.5, '#6b4d2e', (0, 0, 0.75), parent=root, seg=8)
        C.cone('Tree_' + tag + '_tier1', r, 0.28, h * 0.46, color, (0, 0, 1.45 + h * 0.2), parent=root, seg=8)
        C.cone('Tree_' + tag + '_tier2', r * 0.78, 0.16, h * 0.4, color, (0, 0, 1.45 + h * 0.44), parent=root, seg=8)
        C.cone('Tree_' + tag + '_tier3', r * 0.55, 0.02, h * 0.32, '#3f8549', (0, 0, 1.45 + h * 0.66), parent=root, seg=8)
        roots.append(root)

    for tag, sx, sz, color in (('A', 1.6, 1.05, '#7a8296'), ('B', 2.1, 0.9, '#6d768c')):
        root = C.pivot('Rock_' + tag)
        root["kind"] = 'rock'
        C.sph('Rock_' + tag + '_main', 0.95, color, (0, 0, 0.52), parent=root, scale=(sx, 1.15, sz), seg=(8, 5))
        C.sph('Rock_' + tag + '_side', 0.5, '#8e96ab', (0.75, 0.25, 0.28), parent=root, scale=(1, 1, 0.75), seg=(7, 4))
        roots.append(root)

    root = C.pivot('Prop_Crate')
    root["kind"] = 'crate'
    C.box('Crate_body', (1.35, 1.35, 1.25), '#9a6a38', (0, 0, 0.62), parent=root, bevel=0.08)
    C.box('Crate_top', (1.45, 1.45, 0.18), '#7a5229', (0, 0, 1.3), parent=root, bevel=0.05)
    for x in (-0.55, 0.55):
        C.box('Crate_band' + str(x), (0.16, 1.46, 1.3), '#d7a24a', (x, 0, 0.62), parent=root, bevel=0.03)
    C.box('Crate_lock', (0.26, 0.14, 0.26), '#ffd166', (0, -0.7, 0.72), parent=root, bevel=0.03, emit='#ffd166', strength=0.5)
    roots.append(root)

    root = C.pivot('Prop_SupplyCrate')
    root["kind"] = 'supply'
    C.box('Supply_body', (1.6, 1.6, 1.5), '#cfd8e6', (0, 0, 0.75), parent=root, bevel=0.09)
    C.box('Supply_strapA', (1.68, 0.24, 1.56), '#ff9a3a', (0, 0, 0.75), parent=root, bevel=0.03)
    C.box('Supply_strapB', (0.24, 1.68, 1.56), '#ff9a3a', (0, 0, 0.75), parent=root, bevel=0.03)
    C.cyl('Supply_beacon', 0.14, 0.5, '#ff9a3a', (0, 0, 1.78), parent=root, emit='#ff9a3a', strength=3.0)
    C.sph('Supply_glow', 0.18, '#ffd166', (0, 0, 2.08), parent=root, emit='#ffd166', strength=3.5, seg=(8, 6))
    roots.append(root)

    root = C.pivot('Prop_Barrel')
    root["kind"] = 'barrel'
    C.cyl('Barrel_body', 0.42, 1.05, '#b8452f', (0, 0, 0.52), parent=root, seg=12)
    C.cyl('Barrel_top', 0.44, 0.08, '#ff9a3a', (0, 0, 1.06), parent=root, emit='#ff9a3a', strength=0.9)
    C.cyl('Barrel_band', 0.45, 0.1, '#2a1e16', (0, 0, 0.5), parent=root)
    C.box('Barrel_mark', (0.16, 0.06, 0.3), '#ffe27a', (0, -0.42, 0.62), parent=root, emit='#ffe27a', strength=0.6)
    roots.append(root)

    root = C.pivot('Prop_AmmoBox')
    root["kind"] = 'ammo'
    C.box('Ammo_body', (0.5, 0.36, 0.3), '#3f6b3f', (0, 0, 0.22), parent=root, bevel=0.05)
    C.box('Ammo_lid', (0.54, 0.4, 0.08), '#d7a24a', (0, 0, 0.4), parent=root, bevel=0.03)
    for x in (-0.14, 0, 0.14):
        C.cyl('Ammo_bullet' + str(x), 0.04, 0.24, '#ffd166', (x, 0, 0.52), parent=root, rot=(0, 0, 0), emit='#ffd166', strength=0.4)
    roots.append(root)

    root = C.pivot('Prop_Medkit')
    root["kind"] = 'medkit'
    C.box('Med_body', (0.46, 0.34, 0.28), '#f2f6ff', (0, 0, 0.24), parent=root, bevel=0.05)
    C.box('Med_crossA', (0.24, 0.05, 0.08), '#ff4d5e', (0, -0.18, 0.26), parent=root, emit='#ff4d5e', strength=0.7)
    C.box('Med_crossB', (0.08, 0.05, 0.24), '#ff4d5e', (0, -0.18, 0.26), parent=root, emit='#ff4d5e', strength=0.7)
    roots.append(root)

    root = C.pivot('Prop_ShieldCell')
    root["kind"] = 'shield'
    C.sph('Shield_core', 0.26, '#5ee0ff', (0, 0, 0.34), parent=root, scale=(1, 1, 1.2), emit='#5ee0ff', strength=1.3, seg=(12, 8))
    C.torus_like('Shield_ring', 0.34, 0.05, '#d7efff', (0, 0, 0.34), parent=root, rot=(90, 0, 0), emit='#d7efff')
    roots.append(root)

    root = C.pivot('Prop_Adrenaline')
    root["kind"] = 'adrenaline'
    C.cyl('Adr_body', 0.13, 0.58, '#ffd166', (0.15, 0, 0.35), parent=root, rot=(0, 0, 28), emit='#ffd166', strength=0.5)
    C.cyl('Adr_tip', 0.05, 0.22, '#eef3ff', (0.01, 0, 0.56), parent=root, rot=(0, 0, 28))
    C.box('Adr_plunger', (0.06, 0.1, 0.28), '#1b2030', (0.29, 0, 0.14), parent=root, rot=(0, 0, 28), bevel=0.02)
    roots.append(root)

    root = C.pivot('Prop_Overclock')
    root["kind"] = 'overclock'
    C.box('Over_core', (0.44, 0.44, 0.44), '#ff7a3a', (0, 0, 0.44), parent=root, rot=(26, 18, 34), bevel=0.07,
          emit='#ff7a3a', strength=1.3)
    C.torus_like('Over_ring', 0.4, 0.045, '#ffd166', (0, 0, 0.44), parent=root, rot=(70, 15, 20), emit='#ffd166')
    roots.append(root)

    root = C.pivot('Prop_Grenade')
    root["kind"] = 'grenade'
    C.sph('Gren_body', 0.22, '#3c5a23', (0, 0, 0.34), parent=root, emit=None)
    C.cyl('Gren_cap', 0.08, 0.16, '#ffd166', (0, 0, 0.6), parent=root, emit='#ffd166', strength=0.6)
    C.torus_like('Gren_band', 0.19, 0.03, '#ff9a3a', (0, 0, 0.34), parent=root, rot=(90, 0, 0), emit='#ff9a3a')
    roots.append(root)

    root = C.pivot('Prop_GoldenDuck')
    root["kind"] = 'duck'
    gold = '#ffd166'
    C.sph('Duck_body', 0.4, gold, (0, 0, 0.48), parent=root, scale=(1.25, 1.0, 0.78), seg=(14, 9), emit=gold, strength=0.35)
    C.sph('Duck_head', 0.28, gold, (0.28, 0, 0.82), parent=root, seg=(12, 8), emit=gold, strength=0.35)
    C.cone('Duck_beak', 0.12, 0.03, 0.28, '#ff8a3a', (0.55, 0, 0.78), parent=root, rot=(0, 90, 0), seg=8)
    C.sph('Duck_eye', 0.045, '#1b2030', (0.41, -0.2, 0.9), parent=root, seg=(8, 6))
    C.sph('Duck_wing', 0.24, '#e8b54a', (-0.08, 0.2, 0.5), parent=root, scale=(1, 0.6, 0.7), seg=(10, 7))
    C.cone('Duck_tail', 0.14, 0.02, 0.26, gold, (-0.5, 0, 0.62), parent=root, rot=(0, -65, 0), seg=6)
    C.sph('Duck_ring', 0.16, '#5ee0ff', (0, 0, 0.08), parent=root, scale=(1, 1, 0.25), seg=(14, 6), emit='#5ee0ff', strength=2.2)
    roots.append(root)

    root = C.pivot('Prop_Monolith42')
    root["kind"] = 'monolith'
    C.box('Mono_body', (1.15, 0.55, 3.1), '#1b2030', (0, 0, 1.55), parent=root, bevel=0.1, rough=0.35, metallic=0.35)
    C.box('Mono_gold', (1.2, 0.6, 0.14), '#ffd166', (0, 0, 3.1), parent=root, emit='#ffd166', strength=1.2, bevel=0.04)
    C.torus_like('Mono_ring', 0.8, 0.05, '#5ee0ff', (0, 0, 3.25), parent=root, emit='#5ee0ff')
    try:
        curve = bpy.data.curves.new('T42', type='FONT')
        curve.body = '42'
        curve.align_x = 'CENTER'
        curve.size = 0.9
        curve.extrude = 0.05
        txt = bpy.data.objects.new('Mono_text42', curve)
        bpy.context.scene.collection.objects.link(txt)
        txt.location = (0, -0.33, 1.75)
        txt.rotation_euler = (math.radians(90), 0, 0)
        bpy.context.view_layer.objects.active = txt
        txt.select_set(True)
        bpy.ops.object.convert(target='MESH')
        txt = bpy.context.view_layer.objects.active
        txt.data.materials.append(C.mat('#ffd166', rough=0.25, emit='#ffd166', strength=2.4))
        txt.parent = root
        txt.name = 'Mono_text42'
    except Exception as exc:
        print('Text 42 skipped:', exc)
    roots.append(root)

    root = C.pivot('Prop_ArenaPillar')
    root["kind"] = 'pillar'
    C.box('Pillar_base', (1.2, 1.2, 0.34), '#4a5570', (0, 0, 0.17), parent=root, bevel=0.08)
    C.cyl('Pillar_shaft', 0.42, 3.2, '#596784', (0, 0, 1.95), parent=root, seg=8)
    C.cyl('Pillar_cap', 0.56, 0.26, '#7b88a8', (0, 0, 3.68), parent=root, seg=8)
    C.sph('Pillar_crystal', 0.28, '#5ee0ff', (0, 0, 4.12), parent=root, emit='#5ee0ff', strength=2.6, seg=(8, 6))
    roots.append(root)
    return roots


def main():
    C.reset()
    hero = [make_hero()]
    enemies = make_enemies()
    weapons = make_weapons()
    props = make_props()
    C.export_glb(hero, os.path.join(C.MODELS, 'hero.glb'))
    C.export_glb(enemies, os.path.join(C.MODELS, 'enemies.glb'))
    C.export_glb(weapons, os.path.join(C.MODELS, 'weapons.glb'))
    C.export_glb(props, os.path.join(C.MODELS, 'props.glb'))
    print('MODELS DONE', len(hero), len(enemies), len(weapons), len(props))


main()
