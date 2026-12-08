"""Builds models/humans.glb: chubby low poly crew (Scientist, Guard, Hazmat, EliteSniper) and BossMech.

Each character has big eyes and a distinct expression so they read at a glance:
Scientist = scared "O" mouth + glasses, Guard = grumpy brows + amber visor,
Hazmat = wide eyes + green visor + tank, EliteSniper = angry brows + pink visor, Boss = grumpy cockpit.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    reset, mat, make_empty, make_mesh,
    bm_ico, bm_box, bm_cyl, bm_torus, export_glb
)

reset()

m_skin   = mat('Skin',      '#ffd2b0')
m_hair   = mat('Hair',      '#9a5b3c')
m_lab    = mat('LabCoat',   '#fffaf0')
m_pants  = mat('Pants',     '#6d6a9c')
m_guard  = mat('GuardBlue', '#4f8cff')
m_guard2 = mat('GuardDark', '#2f5bc4')
m_hazmat = mat('HazmatSun', '#ffd23f')
m_hazor  = mat('HazmatOrg', '#ff9a3c')
m_elite  = mat('ElitePlum', '#7a4fa8')
m_elite2 = mat('EliteDark', '#4a2f6e')
m_white  = mat('EyeWhite',  '#ffffff')
m_pupil  = mat('Pupil',     '#2b1f4a')
m_blush  = mat('Blush',     '#ff9bb0')
m_cyan   = mat('GlassSky',  '#9fe3ff')
m_amber  = mat('VisorAmber','#ffb347')
m_green  = mat('VisorMint', '#8cf2b5')
m_pink   = mat('VisorPink', '#ff7aa8')
m_gun    = mat('GunSlate',  '#3d3d5c')
m_mech   = mat('MechSteel', '#7f8fb8')
m_mech2  = mat('MechDark',  '#4d5a85')
m_mechhi = mat('MechOrange','#ff8a3d', emit='#ff8a3d', emit_strength=0.3)
m_mouth  = mat('Mouth',     '#5a2a4a')


def face(root, s, z, y, spread=0.07, eye_r=0.05, brows=0.0, mouth=None, blush=True):
    """Big white eyes with pupils (+ optional brows tilt, mouth, blush) on the front of a head."""
    for sx in (-1, 1):
        make_mesh(f'{root.name}_Eye_{sx}', bm_ico(eye_r * s, eye_r * 1.15 * s, eye_r * 0.7 * s), m_white,
                  loc=(sx * spread * s, y * s, z * s), parent=root)
        make_mesh(f'{root.name}_Pup_{sx}', bm_ico(eye_r * 0.5 * s, eye_r * 0.6 * s, eye_r * 0.4 * s), m_pupil,
                  loc=(sx * spread * s, y * s, (z + eye_r * 0.5) * s), parent=root)
        if brows:
            make_mesh(f'{root.name}_Brow_{sx}', bm_box(0.09 * s, 0.025 * s, 0.03 * s), m_pupil,
                      loc=(sx * spread * s, (y + eye_r * 1.5) * s, (z + 0.01) * s), rot=(0, 0, sx * brows), parent=root)
        if blush:
            make_mesh(f'{root.name}_Blush_{sx}', bm_ico(0.04 * s, 0.025 * s, 0.015 * s), m_blush,
                      loc=(sx * (spread + 0.07) * s, (y - 0.07) * s, (z - 0.02) * s), parent=root)
    if mouth == 'o':
        make_mesh(f'{root.name}_Mouth', bm_ico(0.032 * s, 0.04 * s, 0.015 * s), m_mouth, loc=(0, (y - 0.10) * s, z * s), parent=root)
    elif mouth == 'flat':
        make_mesh(f'{root.name}_Mouth', bm_box(0.07 * s, 0.015 * s, 0.015 * s), m_mouth, loc=(0, (y - 0.10) * s, z * s), parent=root)


def build_humanoid(name, torso_mat, leg_mat, head_mat, scale=1.0, hand_mat=None, shoe_mat=None):
    root = make_empty(name, (0, 0, 0))
    s = scale
    for sx in (-1, 1):
        make_mesh(f'{name}_Leg_{sx}', bm_cyl(0.085 * s, 0.075 * s, 0.50 * s, 6), leg_mat,
                  loc=(sx * 0.12 * s, 0.27 * s, 0), parent=root)
        make_mesh(f'{name}_Shoe_{sx}', bm_ico(0.10 * s, 0.06 * s, 0.14 * s), shoe_mat or m_gun,
                  loc=(sx * 0.12 * s, 0.05 * s, 0.04 * s), parent=root)
    make_mesh(f'{name}_Torso', bm_ico(0.25 * s, 0.30 * s, 0.19 * s), torso_mat, loc=(0, 0.74 * s, 0), parent=root)
    for sx in (-1, 1):
        make_mesh(f'{name}_Arm_{sx}', bm_cyl(0.055 * s, 0.05 * s, 0.38 * s, 5), torso_mat,
                  loc=(sx * 0.29 * s, 0.74 * s, 0), rot=(0, 0, sx * 0.18), parent=root)
        make_mesh(f'{name}_Hand_{sx}', bm_ico(0.06 * s, 0.06 * s, 0.06 * s, 1), hand_mat or m_skin,
                  loc=(sx * 0.33 * s, 0.53 * s, 0), parent=root)
    make_mesh(f'{name}_Head', bm_ico(0.21 * s, 0.21 * s, 0.20 * s), head_mat, loc=(0, 1.16 * s, 0), parent=root)
    return root


# Scientist: lab coat, hair tuft, round glasses, scared "O"
sci = build_humanoid('Scientist', m_lab, m_pants, m_skin, 1.0, shoe_mat=m_hair)
make_mesh('Sci_Hair', bm_ico(0.17, 0.09, 0.16), m_hair, loc=(0, 1.34, -0.02), parent=sci)
make_mesh('Sci_Tuft', bm_cyl(0.0, 0.05, 0.14, 5), m_hair, loc=(0, 1.46, 0.0), parent=sci)
for sx in (-1, 1):
    make_mesh(f'Sci_Glass_{sx}', bm_torus(0.065, 0.014, 8, 4), m_cyan, loc=(sx * 0.075, 1.18, 0.19), rot=(1.57, 0, 0), parent=sci)
face(sci, 1.0, 0.185, 1.18, spread=0.075, eye_r=0.04, mouth='o')

# Guard: blue armour + helmet, amber visor, grumpy, carries a rifle
gd = build_humanoid('Guard', m_guard, m_guard2, m_guard, 1.08, shoe_mat=m_guard2)
s = 1.08
make_mesh('Guard_Visor', bm_box(0.30 * s, 0.10 * s, 0.07 * s), m_amber, loc=(0, 1.16 * s, 0.17 * s), parent=gd)
make_mesh('Guard_Crest', bm_box(0.05 * s, 0.07 * s, 0.30 * s), m_guard2, loc=(0, 1.38 * s, 0), parent=gd)
face(gd, s, 0.205, 1.16, spread=0.075, eye_r=0.035, brows=0.45, blush=False)
make_mesh('Guard_Rifle', bm_box(0.07 * s, 0.09 * s, 0.42 * s), m_gun, loc=(0.30 * s, 0.62 * s, 0.26 * s), parent=gd)
make_mesh('Guard_Muzzle', bm_ico(0.05 * s, 0.05 * s, 0.05 * s, 1), m_amber, loc=(0.30 * s, 0.62 * s, 0.50 * s), parent=gd)

# Hazmat: sunny suit, mint visor, orange tank, wide eyes
hz = build_humanoid('Hazmat', m_hazmat, m_hazmat, m_hazmat, 1.04, hand_mat=m_hazor, shoe_mat=m_hazor)
s = 1.04
make_mesh('Hazmat_Visor', bm_ico(0.17 * s, 0.12 * s, 0.07 * s), m_green, loc=(0, 1.16 * s, 0.15 * s), parent=hz)
face(hz, s, 0.20, 1.17, spread=0.065, eye_r=0.045, mouth='o', blush=False)
make_mesh('Hazmat_Pack', bm_cyl(0.11 * s, 0.11 * s, 0.40 * s, 6), m_hazor, loc=(0, 0.78 * s, -0.24 * s), parent=hz)
make_mesh('Hazmat_Hose', bm_cyl(0.025 * s, 0.025 * s, 0.30 * s, 4), m_gun, loc=(0, 1.00 * s, -0.12 * s), rot=(0.9, 0, 0), parent=hz)

# EliteSniper: plum suit, pink visor, angry brows, long rifle
el = build_humanoid('EliteSniper', m_elite, m_elite2, m_elite, 1.15, shoe_mat=m_elite2)
s = 1.15
make_mesh('Elite_Visor', bm_box(0.32 * s, 0.09 * s, 0.07 * s), m_pink, loc=(0, 1.16 * s, 0.17 * s), parent=el)
make_mesh('Elite_Hood', bm_ico(0.22 * s, 0.10 * s, 0.22 * s), m_elite2, loc=(0, 1.31 * s, -0.01 * s), parent=el)
make_mesh('Elite_Fin', bm_cyl(0.0, 0.05 * s, 0.20 * s, 4), m_pink, loc=(0, 1.46 * s, -0.04 * s), parent=el)
face(el, s, 0.205, 1.16, spread=0.08, eye_r=0.03, brows=0.6, blush=False)
make_mesh('Elite_Rifle', bm_box(0.06 * s, 0.08 * s, 0.56 * s), m_gun, loc=(0.30 * s, 0.62 * s, 0.34 * s), parent=el)
make_mesh('Elite_Muzzle', bm_ico(0.05 * s, 0.05 * s, 0.05 * s, 1), m_pink, loc=(0.30 * s, 0.62 * s, 0.64 * s), parent=el)

# BossMech: chunky steel-blue walker, orange reactor belly, grumpy cockpit face
boss = make_empty('BossMech', (0, 0, 0))
for sx in (-1, 1):
    make_mesh(f'Boss_Foot_{sx}', bm_box(0.38, 0.20, 0.54, bevel=0.05), m_mech2, loc=(sx * 0.42, 0.10, 0.06), parent=boss)
    make_mesh(f'Boss_Leg_{sx}', bm_cyl(0.18, 0.22, 0.90, 6), m_mech, loc=(sx * 0.42, 0.62, 0), parent=boss)
    make_mesh(f'Boss_Shoulder_{sx}', bm_ico(0.30, 0.28, 0.30), m_mech2, loc=(sx * 0.80, 1.85, 0), parent=boss)
    make_mesh(f'Boss_Cannon_{sx}', bm_cyl(0.10, 0.13, 0.80, 6), m_gun, loc=(sx * 0.80, 1.65, 0.42), rot=(1.57, 0, 0), parent=boss)
    make_mesh(f'Boss_Tip_{sx}', bm_ico(0.10, 0.10, 0.10, 1), m_mechhi, loc=(sx * 0.80, 1.65, 0.86), parent=boss)
make_mesh('Boss_Pelvis', bm_box(0.92, 0.34, 0.56, bevel=0.06), m_mech2, loc=(0, 1.12, 0), parent=boss)
make_mesh('Boss_Chassis', bm_box(1.16, 0.86, 0.82, bevel=0.10), m_mech, loc=(0, 1.68, 0), parent=boss)
make_mesh('Boss_Reactor', bm_ico(0.22, 0.22, 0.12), m_mechhi, loc=(0, 1.55, 0.43), parent=boss)
make_mesh('Boss_Cockpit', bm_ico(0.34, 0.24, 0.28), m_cyan, loc=(0, 2.24, 0.08), parent=boss)
face(boss, 1.0, 0.33, 2.25, spread=0.13, eye_r=0.07, brows=0.5, blush=False)
make_mesh('Boss_Antenna', bm_cyl(0.015, 0.025, 0.30, 4), m_mech2, loc=(0, 2.62, 0.05), parent=boss)
make_mesh('Boss_AntBall', bm_ico(0.07, 0.07, 0.07, 1), m_mechhi, loc=(0, 2.80, 0.05), parent=boss)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'humans.glb')
export_glb(out, animations=False)
