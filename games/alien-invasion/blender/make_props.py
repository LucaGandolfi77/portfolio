"""Builds models/props.glb: BioPod, Crate, Pillar, CryoTube, GatePost, MeatPickup, DnaPickup."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    reset, mat, make_empty, make_mesh,
    bm_sphere, bm_box, bm_cyl, bm_torus, export_glb
)

reset()

m_steel   = mat('Steel',    '#263142', rough=0.38, metal=0.65)
m_dark    = mat('DarkSteel','#141a24', rough=0.45, metal=0.75)
m_crate   = mat('CrateBody','#344156', rough=0.50, metal=0.35)
m_hazard  = mat('Hazard',   '#f59e0b', rough=0.40, metal=0.20)
m_cyan    = mat('NeonCyan', '#00e5ff', rough=0.15, metal=0.0, emit='#00e5ff', emit_strength=2.4)
m_bio     = mat('NeonBio',  '#00ff9d', rough=0.15, metal=0.0, emit='#00ff9d', emit_strength=2.6)
m_glass   = mat('BioGlass', '#00d9ff', rough=0.10, metal=0.0, emit='#00d9ff', emit_strength=0.6, alpha=0.45)
m_meat    = mat('MeatMat',  '#ff3b6b', rough=0.35, metal=0.0, emit='#ff3b6b', emit_strength=1.4)
m_dna     = mat('DnaMat',   '#a855f7', rough=0.20, metal=0.20, emit='#c084fc', emit_strength=2.5)

# 1. BioPod (Home Base Extraction Pad)
pod = make_empty('BioPod', (0, 0, 0))
make_mesh('PodBase', bm_cyl(2.6, 2.9, 0.24, 8), m_dark, loc=(0, 0.12, 0), parent=pod)
make_mesh('PodInner', bm_cyl(2.1, 2.2, 0.28, 8), m_steel, loc=(0, 0.14, 0), parent=pod)
make_mesh('PodRing', bm_torus(2.25, 0.08, 32, 10), m_bio, loc=(0, 0.30, 0), rot=(1.57, 0, 0), parent=pod)
make_mesh('PodSpire', bm_cyl(0.22, 0.48, 1.8, 8), m_steel, loc=(0, 1.0, 0), parent=pod)
make_mesh('PodCore', bm_sphere(0.36, 0.48, 0.36, 14, 10), m_bio, loc=(0, 2.1, 0), parent=pod)

# 2. Sci-Fi Crate
crate = make_empty('Crate', (0, 0, 0))
make_mesh('CrateMain', bm_box(1.6, 1.2, 1.6, bevel=0.08), m_crate, loc=(0, 0.60, 0), parent=crate)
make_mesh('CrateTrim', bm_box(1.66, 0.16, 1.66, bevel=0.03), m_hazard, loc=(0, 1.02, 0), parent=crate)

# 3. Station Pillar
pillar = make_empty('Pillar', (0, 0, 0))
make_mesh('PillarCol', bm_cyl(0.58, 0.72, 3.2, 8), m_steel, loc=(0, 1.6, 0), parent=pillar)
make_mesh('PillarStrip', bm_box(0.14, 2.6, 1.22, bevel=0.02), m_cyan, loc=(0, 1.6, 0), parent=pillar)

# 4. CryoTube
cryo = make_empty('CryoTube', (0, 0, 0))
make_mesh('CryoBot', bm_cyl(0.62, 0.70, 0.35, 14), m_dark, loc=(0, 0.18, 0), parent=cryo)
make_mesh('CryoGlass', bm_cyl(0.52, 0.52, 2.0, 16), m_glass, loc=(0, 1.35, 0), parent=cryo)
make_mesh('CryoCore', bm_cyl(0.18, 0.18, 1.7, 10), m_cyan, loc=(0, 1.35, 0), parent=cryo)
make_mesh('CryoTop', bm_cyl(0.66, 0.56, 0.32, 14), m_dark, loc=(0, 2.48, 0), parent=cryo)

# 5. GatePost (Sector Energy Barrier Pylon)
gate = make_empty('GatePost', (0, 0, 0))
make_mesh('GatePylon', bm_box(0.55, 2.4, 0.55, bevel=0.06), m_dark, loc=(0, 1.2, 0), parent=gate)
make_mesh('GateEmitter', bm_sphere(0.24, 0.24, 0.24, 12, 8), m_hazard, loc=(0, 2.45, 0), parent=gate)

# 6. MeatPickup & DnaPickup
meat = make_empty('MeatPickup', (0, 0, 0))
make_mesh('MeatChunk', bm_sphere(0.26, 0.18, 0.22, 10, 8), m_meat, loc=(0, 0.24, 0), parent=meat)

dna = make_empty('DnaPickup', (0, 0, 0))
make_mesh('DnaCrystal', bm_cyl(0.01, 0.22, 0.42, 6), m_dna, loc=(0, 0.46, 0), parent=dna)
make_mesh('DnaCrystalBot', bm_cyl(0.22, 0.01, 0.42, 6), m_dna, loc=(0, 0.04, 0), parent=dna)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'props.glb')
export_glb(out, animations=False)
