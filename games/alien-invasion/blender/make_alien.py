"""Builds models/alien.glb: the evolving Venom-Spider Alien & Scavenger Drone."""
import math
import os
import sys
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    reset, mat, make_empty, make_mesh,
    bm_sphere, bm_box, bm_cyl, bm_torus, export_glb
)

reset()

m_carapace = mat('Carapace', '#181028', rough=0.28, metal=0.45)
m_chitin   = mat('Chitin',   '#2c1945', rough=0.35, metal=0.30)
m_bio      = mat('BioGlow',  '#00ff9d', rough=0.20, metal=0.0, emit='#00ff9d', emit_strength=2.4)
m_eye      = mat('EyeGlow',  '#00e5ff', rough=0.10, metal=0.0, emit='#00e5ff', emit_strength=3.2)
m_claw     = mat('Claw',     '#462468', rough=0.25, metal=0.55)
m_mandible = mat('Mandible', '#ff2e63', rough=0.30, metal=0.20, emit='#ff2e63', emit_strength=1.2)

root = make_empty('AlienRoot', (0, 0, 0))

# Main armored thorax
make_mesh('Torso', bm_sphere(0.46, 0.30, 0.56, 18, 12), m_carapace, loc=(0, 0.48, 0.0), parent=root)

# Ribbed carapace plates on back
for i, zoff in enumerate((-0.18, 0.02, 0.22)):
    s = 1.0 - i * 0.1
    make_mesh(f'Plate_{i}', bm_sphere(0.42 * s, 0.16, 0.22, 14, 8), m_chitin,
              loc=(0, 0.65 - i * 0.02, zoff), rot=(-0.15, 0, 0), parent=root)

# Glowing Bio-Sac (abdomen, scales with cargo!)
sac = make_empty('BioSac', (0, 0.50, -0.52), parent=root)
make_mesh('BioSacCore', bm_sphere(0.36, 0.30, 0.44, 16, 12), m_bio, loc=(0, 0, 0), parent=sac)
make_mesh('BioSacArmor', bm_sphere(0.40, 0.18, 0.36, 14, 10), m_carapace, loc=(0, 0.14, 0.04), parent=sac)

# Head & Crest
head = make_empty('Head', (0, 0.56, 0.48), parent=root)
make_mesh('Skull', bm_sphere(0.32, 0.24, 0.40, 16, 10), m_carapace, loc=(0, 0, 0.10), rot=(-0.18, 0, 0), parent=head)
make_mesh('Crest', bm_sphere(0.22, 0.14, 0.46, 12, 8), m_chitin, loc=(0, 0.16, -0.04), rot=(-0.28, 0, 0), parent=head)

# 4 Predatory Eyes
for side, sx in (('L', -1), ('R', 1)):
    make_mesh(f'Eye_{side}1', bm_sphere(0.065, 0.045, 0.08, 10, 6), m_eye,
              loc=(sx * 0.15, 0.06, 0.32), parent=head)
    make_mesh(f'Eye_{side}2', bm_sphere(0.045, 0.035, 0.06, 8, 6), m_eye,
              loc=(sx * 0.23, 0.08, 0.22), parent=head)

# Snapping Mandibles
for side, sx in (('L', -1), ('R', 1)):
    jaw = make_empty(f'Jaw_{side}', (sx * 0.18, -0.06, 0.32), parent=head)
    make_mesh(f'Mandible_{side}', bm_cyl(0.015, 0.065, 0.30, 8), m_mandible,
              loc=(sx * 0.04, -0.02, 0.14), rot=(1.35, sx * -0.45, 0), parent=jaw)

# Evolution Tier Spines (toggled by evolution level in Three.js)
spines_t2 = make_empty('Spines_T2', (0, 0.72, 0), parent=root)
for sx in (-1, 1):
    for i, zoff in enumerate((-0.18, 0.05, 0.26)):
        make_mesh(f'Spine2_{sx}_{i}', bm_cyl(0.01, 0.06, 0.32, 8), m_bio,
                  loc=(sx * 0.22, 0.06, zoff), rot=(-0.45, 0, sx * -0.45), parent=spines_t2)

spines_t3 = make_empty('Spines_T3', (0, 0.78, -0.25), parent=root)
for sx in (-1, 1):
    make_mesh(f'Horn_{sx}', bm_cyl(0.015, 0.09, 0.58, 10), m_mandible,
              loc=(sx * 0.32, 0.18, -0.10), rot=(-0.65, 0, sx * -0.55), parent=spines_t3)

# 6 Articulated Spider Legs (3 Left, 3 Right)
leg_configs = [
    ('0', 0.24,  0.48),
    ('1', 0.00,  0.00),
    ('2', -0.24, -0.48),
]
for side, sx in (('L', -1), ('R', 1)):
    for idx, z_attach, yaw in leg_configs:
        hip = make_empty(f'Leg_{side}{idx}', (sx * 0.36, 0.44, z_attach), parent=root)
        hip.rotation_euler = (0, 0, yaw * sx)
        # Upper femur angling up and out
        make_mesh(f'Femur_{side}{idx}', bm_cyl(0.045, 0.065, 0.56, 8), m_chitin,
                  loc=(sx * 0.24, 0.14, 0), rot=(0, 0, sx * 1.10), parent=hip)
        # Joint glow orb
        make_mesh(f'Joint_{side}{idx}', bm_sphere(0.06, 0.06, 0.06, 8, 6), m_bio,
                  loc=(sx * 0.48, 0.26, 0), parent=hip)
        # Lower tibia angling down to ground
        make_mesh(f'Tibia_{side}{idx}', bm_cyl(0.012, 0.055, 0.70, 8), m_claw,
                  loc=(sx * 0.62, -0.06, 0), rot=(0, 0, sx * -0.42), parent=hip)

# Scavenger Helper Drone (separate root in same GLB)
drone = make_empty('DroneRoot', (3.0, 0, 0))
make_mesh('DroneShell', bm_sphere(0.24, 0.18, 0.24, 14, 10), m_carapace, loc=(0, 0.9, 0), parent=drone)
make_mesh('DroneRing', bm_torus(0.26, 0.035, 20, 8), m_bio, loc=(0, 0.9, 0), rot=(1.57, 0, 0), parent=drone)
make_mesh('DroneEye', bm_sphere(0.09, 0.09, 0.09, 10, 8), m_eye, loc=(0, 0.9, 0.18), parent=drone)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'alien.glb')
export_glb(out, animations=False)
