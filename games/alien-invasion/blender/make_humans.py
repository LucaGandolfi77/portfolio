"""Builds models/humans.glb: Scientist, Guard, Hazmat, EliteSniper, BossMech."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    reset, mat, make_empty, make_mesh,
    bm_sphere, bm_box, bm_cyl, export_glb
)

reset()

m_skin    = mat('Skin',      '#f4c7a1', rough=0.65, metal=0.0)
m_lab     = mat('LabCoat',   '#eef2f7', rough=0.70, metal=0.0)
m_pants   = mat('Pants',     '#232b3b', rough=0.75, metal=0.0)
m_guard   = mat('GuardArmor','#1f4e8c', rough=0.35, metal=0.45)
m_hazmat  = mat('HazmatSuit','#f5c518', rough=0.45, metal=0.10)
m_elite   = mat('EliteSuit', '#1a1b24', rough=0.30, metal=0.55)
m_crimson = mat('Crimson',   '#ff2e63', rough=0.25, metal=0.20, emit='#ff2e63', emit_strength=1.8)
m_cyan    = mat('VisorCyan', '#00e5ff', rough=0.15, metal=0.10, emit='#00e5ff', emit_strength=2.2)
m_amber   = mat('VisorAmber','#ffaa00', rough=0.15, metal=0.10, emit='#ffaa00', emit_strength=2.2)
m_green   = mat('VisorGreen','#00ff88', rough=0.15, metal=0.10, emit='#00ff88', emit_strength=2.0)
m_mech    = mat('MechSteel', '#3a4252', rough=0.35, metal=0.75)
m_mech_hi = mat('MechOrange','#ff6b2b', rough=0.30, metal=0.40, emit='#ff6b2b', emit_strength=1.6)
m_gun     = mat('GunMetal',  '#11151d', rough=0.30, metal=0.80)


def build_humanoid(name, torso_mat, leg_mat, head_mat, visor_mat=None, has_gun=False, has_pack=False, scale=1.0):
    root = make_empty(name, (0, 0, 0))
    s = scale
    # Legs
    for sx in (-1, 1):
        make_mesh(f'{name}_Leg_{sx}', bm_cyl(0.085 * s, 0.075 * s, 0.56 * s, 10), leg_mat,
                  loc=(sx * 0.12 * s, 0.28 * s, 0), parent=root)
    # Torso
    make_mesh(f'{name}_Torso', bm_box(0.42 * s, 0.54 * s, 0.24 * s, bevel=0.04 * s), torso_mat,
              loc=(0, 0.80 * s, 0), parent=root)
    # Arms
    for sx in (-1, 1):
        rot_x = -0.65 if (has_gun and sx == 1) else 0.0
        z_off = 0.14 * s if (has_gun and sx == 1) else 0.0
        make_mesh(f'{name}_Arm_{sx}', bm_cyl(0.065 * s, 0.055 * s, 0.46 * s, 8), torso_mat,
                  loc=(sx * 0.28 * s, 0.80 * s, z_off), rot=(rot_x, 0, 0), parent=root)
    # Head
    make_mesh(f'{name}_Head', bm_sphere(0.16 * s, 0.17 * s, 0.16 * s, 14, 10), head_mat,
              loc=(0, 1.24 * s, 0), parent=root)
    if visor_mat:
        make_mesh(f'{name}_Visor', bm_box(0.24 * s, 0.09 * s, 0.12 * s, bevel=0.02 * s), visor_mat,
                  loc=(0, 1.25 * s, 0.11 * s), parent=root)
    if has_gun:
        make_mesh(f'{name}_Rifle', bm_box(0.07 * s, 0.10 * s, 0.44 * s, bevel=0.01 * s), m_gun,
                  loc=(0.24 * s, 0.84 * s, 0.34 * s), parent=root)
        make_mesh(f'{name}_Muzzle', bm_sphere(0.045 * s, 0.045 * s, 0.045 * s, 8, 6), visor_mat or m_cyan,
                  loc=(0.24 * s, 0.84 * s, 0.56 * s), parent=root)
    if has_pack:
        make_mesh(f'{name}_Pack', bm_box(0.28 * s, 0.36 * s, 0.16 * s, bevel=0.03 * s), m_green,
                  loc=(0, 0.84 * s, -0.18 * s), parent=root)
    return root


build_humanoid('Scientist', m_lab, m_pants, m_skin, visor_mat=m_cyan, has_gun=False, scale=1.0)
build_humanoid('Guard', m_guard, m_pants, m_guard, visor_mat=m_amber, has_gun=True, scale=1.08)
build_humanoid('Hazmat', m_hazmat, m_hazmat, m_hazmat, visor_mat=m_green, has_gun=False, has_pack=True, scale=1.04)
build_humanoid('EliteSniper', m_elite, m_elite, m_elite, visor_mat=m_crimson, has_gun=True, scale=1.15)

# BossMech: Commander Vance's Heavy Exo-Mech
boss = make_empty('BossMech', (0, 0, 0))
for sx in (-1, 1):
    make_mesh(f'Boss_Foot_{sx}', bm_box(0.36, 0.20, 0.52, bevel=0.04), m_mech, loc=(sx * 0.42, 0.10, 0.06), parent=boss)
    make_mesh(f'Boss_Leg_{sx}', bm_cyl(0.18, 0.22, 0.90, 10), m_mech, loc=(sx * 0.42, 0.62, 0), parent=boss)
    make_mesh(f'Boss_Shoulder_{sx}', bm_box(0.46, 0.44, 0.48, bevel=0.06), m_mech, loc=(sx * 0.78, 1.85, 0), parent=boss)
    make_mesh(f'Boss_Cannon_{sx}', bm_cyl(0.10, 0.12, 0.82, 10), m_gun, loc=(sx * 0.78, 1.65, 0.42), rot=(1.57, 0, 0), parent=boss)
    make_mesh(f'Boss_Tip_{sx}', bm_sphere(0.09, 0.09, 0.09, 8, 6), m_mech_hi, loc=(sx * 0.78, 1.65, 0.84), parent=boss)

make_mesh('Boss_Pelvis', bm_box(0.92, 0.34, 0.56, bevel=0.05), m_mech, loc=(0, 1.12, 0), parent=boss)
make_mesh('Boss_Chassis', bm_box(1.16, 0.86, 0.82, bevel=0.08), m_mech, loc=(0, 1.68, 0), parent=boss)
make_mesh('Boss_Reactor', bm_sphere(0.24, 0.24, 0.16, 14, 10), m_mech_hi, loc=(0, 1.68, 0.40), parent=boss)
make_mesh('Boss_Cockpit', bm_box(0.56, 0.32, 0.44, bevel=0.05), m_amber, loc=(0, 2.22, 0.10), parent=boss)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'humans.glb')
export_glb(out, animations=False)
