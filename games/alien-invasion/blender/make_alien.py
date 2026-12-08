"""Builds models/alien.glb: the cute low poly Symbiote (evolving) & its Scavenger Drone.

Node names are part of the game contract (renderer.js animates them): AlienRoot, BioSac,
Jaw_L/Jaw_R, Spines_T2/T3, Leg_{L,R}{0,1,2}, DroneRoot.
"""
import os
import sys
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    reset, mat, make_empty, make_mesh,
    bm_ico, bm_cyl, bm_torus, export_glb
)

reset()

m_body    = mat('Mint',      '#62d6b0')
m_body_hi = mat('MintLight', '#8fe8c9')
m_belly   = mat('Cream',     '#fff0d2')
m_leg     = mat('MintDeep',  '#3fb592')
m_foot    = mat('Peach',     '#ffb88a')
m_sac     = mat('Butter',    '#ffe27a', emit='#ffd24a', emit_strength=0.35)
m_white   = mat('EyeWhite',  '#ffffff')
m_pupil   = mat('Pupil',     '#2b1f4a')
m_cheek   = mat('Blush',     '#ff9bb0')
m_fang    = mat('Fang',      '#ff7a7a')
m_horn    = mat('Sunny',     '#ffc233')
m_spine   = mat('Coral',     '#ff7a6b')
m_drone   = mat('DroneCream','#ffe9c7')
m_drone2  = mat('DroneSky',  '#7cc8ff')

root = make_empty('AlienRoot', (0, 0, 0))

# Chubby body + cream belly + ridge plates
make_mesh('Torso', bm_ico(0.46, 0.34, 0.54), m_body, loc=(0, 0.50, 0.0), parent=root)
make_mesh('Belly', bm_ico(0.34, 0.20, 0.42), m_belly, loc=(0, 0.34, 0.04), parent=root)
for i, zoff in enumerate((-0.16, 0.04, 0.22)):
    s = 1.0 - i * 0.12
    make_mesh(f'Plate_{i}', bm_ico(0.30 * s, 0.12, 0.13), m_body_hi, loc=(0, 0.78 - i * 0.04, zoff), rot=(-0.15, 0, 0), parent=root)

# Bio-sac: soft butter-yellow bubble that swells with cargo
sac = make_empty('BioSac', (0, 0.50, -0.55), parent=root)
make_mesh('BioSacCore', bm_ico(0.36, 0.32, 0.40), m_sac, parent=sac)
make_mesh('BioSacCap', bm_ico(0.22, 0.10, 0.20), m_belly, loc=(0, 0.20, 0.02), parent=sac)

# Head with big goofy eyes, blush, antennae
head = make_empty('Head', (0, 0.58, 0.46), parent=root)
make_mesh('Skull', bm_ico(0.36, 0.30, 0.34), m_body_hi, loc=(0, 0, 0.08), parent=head)
for side, sx in (('L', -1), ('R', 1)):
    make_mesh(f'Eye_{side}', bm_ico(0.125, 0.14, 0.12), m_white, loc=(sx * 0.15, 0.12, 0.30), parent=head)
    make_mesh(f'Pupil_{side}', bm_ico(0.055, 0.065, 0.04), m_pupil, loc=(sx * 0.14 - sx * 0.01, 0.12, 0.40), parent=head)
    make_mesh(f'Cheek_{side}', bm_ico(0.07, 0.04, 0.03), m_cheek, loc=(sx * 0.27, -0.04, 0.32), parent=head)
    make_mesh(f'Antenna_{side}', bm_cyl(0.015, 0.03, 0.28, 5), m_leg, loc=(sx * 0.14, 0.34, 0.06), rot=(-0.2, 0, sx * -0.35), parent=head)
    make_mesh(f'AntennaTip_{side}', bm_ico(0.06, 0.06, 0.06, 1), m_horn, loc=(sx * 0.19, 0.50, 0.02), parent=head)

# Snapping fangs (animated jaws)
for side, sx in (('L', -1), ('R', 1)):
    jaw = make_empty(f'Jaw_{side}', (sx * 0.14, -0.10, 0.34), parent=head)
    make_mesh(f'Fang_{side}', bm_cyl(0.0, 0.06, 0.20, 5), m_fang, loc=(0, 0, 0.08), rot=(1.45, 0, 0), parent=jaw)

# Evolution tier extras
spines_t2 = make_empty('Spines_T2', (0, 0.80, 0), parent=root)
for sx in (-1, 1):
    for i, zoff in enumerate((-0.18, 0.04, 0.26)):
        make_mesh(f'Spine2_{sx}_{i}', bm_cyl(0.0, 0.06, 0.28, 5), m_spine,
                  loc=(sx * 0.18, 0.04, zoff), rot=(-0.35, 0, sx * -0.50), parent=spines_t2)

spines_t3 = make_empty('Spines_T3', (0, 0.82, -0.20), parent=root)
for sx in (-1, 1):
    make_mesh(f'Horn_{sx}', bm_cyl(0.0, 0.09, 0.52, 5), m_horn,
              loc=(sx * 0.30, 0.22, -0.06), rot=(-0.55, 0, sx * -0.55), parent=spines_t3)

# 6 stubby spider legs (3 L, 3 R) ending in peach boots
for side, sx in (('L', -1), ('R', 1)):
    for idx, z_attach, yaw in (('0', 0.24, 0.48), ('1', 0.0, 0.0), ('2', -0.24, -0.48)):
        hip = make_empty(f'Leg_{side}{idx}', (sx * 0.36, 0.44, z_attach), parent=root)
        hip.rotation_euler = (0, 0, yaw * sx)
        make_mesh(f'Femur_{side}{idx}', bm_cyl(0.05, 0.075, 0.50, 5), m_leg, loc=(sx * 0.22, 0.12, 0), rot=(0, 0, sx * 1.10), parent=hip)
        make_mesh(f'Knee_{side}{idx}', bm_ico(0.075, 0.075, 0.075, 1), m_body, loc=(sx * 0.44, 0.24, 0), parent=hip)
        make_mesh(f'Tibia_{side}{idx}', bm_cyl(0.03, 0.06, 0.64, 5), m_leg, loc=(sx * 0.58, -0.04, 0), rot=(0, 0, sx * -0.42), parent=hip)
        make_mesh(f'Boot_{side}{idx}', bm_ico(0.09, 0.06, 0.12, 1), m_foot, loc=(sx * 0.70, -0.34, 0.02), parent=hip)

# Scavenger drone: floating cream pebble with one big eye and a sky-blue ring
drone = make_empty('DroneRoot', (3.0, 0, 0))
make_mesh('DroneShell', bm_ico(0.24, 0.20, 0.24), m_drone, loc=(0, 0.9, 0), parent=drone)
make_mesh('DroneRing', bm_torus(0.30, 0.04, 8, 4), m_drone2, loc=(0, 0.9, 0), rot=(1.57, 0, 0), parent=drone)
make_mesh('DroneEye', bm_ico(0.10, 0.10, 0.05), m_white, loc=(0, 0.92, 0.19), parent=drone)
make_mesh('DronePupil', bm_ico(0.05, 0.05, 0.03), m_pupil, loc=(0, 0.92, 0.23), parent=drone)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'alien.glb')
export_glb(out, animations=False)
