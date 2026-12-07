"""Builds models/props.glb: BioPod, Crate, Pillar, CryoTube, GatePost, MeatPickup, DnaPickup (soft low poly)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    reset, mat, make_empty, make_mesh,
    bm_ico, bm_box, bm_cyl, bm_torus, export_glb
)

reset()

m_pad    = mat('PadLilac',  '#b8a8ec')
m_pad2   = mat('PadDeep',   '#8f7fd0')
m_spire  = mat('SpireCream','#fff0d2')
m_crate  = mat('CrateTan',  '#e8b277')
m_trim   = mat('CrateCoral','#ff7a6b')
m_pillar = mat('PillarRose','#d99bc2')
m_strip  = mat('PillarSun', '#ffd86b')
m_base   = mat('BaseDeep',  '#8d6aa8')
m_glass  = mat('BioGlass',  '#a5e8ff', alpha=0.45)
m_cryo   = mat('CryoCore',  '#7fd8ff', emit='#7fd8ff', emit_strength=0.4)
m_gate   = mat('GateStripe','#6a5fb0')
m_gate2  = mat('GateSun',   '#ffc233', emit='#ffc233', emit_strength=0.4)
m_bio    = mat('BioMint',   '#6fe3bd', emit='#6fe3bd', emit_strength=0.5)
m_meat   = mat('MeatPink',  '#ff6f91', emit='#ff6f91', emit_strength=0.25)
m_bone   = mat('BoneCream', '#fff4dc')
m_dna    = mat('DnaViolet', '#b58cff', emit='#b58cff', emit_strength=0.45)

# 1. BioPod: octagon pad with a gem
pod = make_empty('BioPod', (0, 0, 0))
make_mesh('PodBase', bm_cyl(2.6, 2.9, 0.26, 8), m_pad2, loc=(0, 0.13, 0), parent=pod)
make_mesh('PodInner', bm_cyl(2.1, 2.2, 0.30, 8), m_pad, loc=(0, 0.15, 0), parent=pod)
make_mesh('PodRing', bm_torus(2.25, 0.10, 16, 4), m_bio, loc=(0, 0.32, 0), rot=(1.57, 0, 0), parent=pod)
make_mesh('PodSpire', bm_cyl(0.22, 0.50, 1.8, 6), m_spire, loc=(0, 1.0, 0), parent=pod)
make_mesh('PodCore', bm_ico(0.40, 0.52, 0.40, 1), m_bio, loc=(0, 2.1, 0), parent=pod)

# 2. Crate (footprint 1.8 x 1.8 matches the 0.9 half-extent collision)
crate = make_empty('Crate', (0, 0, 0))
make_mesh('CrateMain', bm_box(1.7, 1.2, 1.7, bevel=0.10), m_crate, loc=(0, 0.60, 0), parent=crate)
make_mesh('CrateTrim', bm_box(1.78, 0.18, 1.78, bevel=0.04), m_trim, loc=(0, 1.04, 0), parent=crate)
make_mesh('CrateLid', bm_box(1.2, 0.08, 1.2), m_spire, loc=(0, 1.24, 0), parent=crate)

# 3. Pillar (footprint r~0.7)
pillar = make_empty('Pillar', (0, 0, 0))
make_mesh('PillarCol', bm_cyl(0.60, 0.74, 3.2, 6), m_pillar, loc=(0, 1.6, 0), parent=pillar)
make_mesh('PillarStrip', bm_box(0.12, 0.5, 1.22, bevel=0.0), m_strip, loc=(0, 2.4, 0), parent=pillar)
make_mesh('PillarCap', bm_cyl(0.70, 0.62, 0.22, 6), m_base, loc=(0, 3.28, 0), parent=pillar)

# 4. CryoTube (footprint r~0.7)
cryo = make_empty('CryoTube', (0, 0, 0))
make_mesh('CryoBot', bm_cyl(0.62, 0.70, 0.36, 8), m_base, loc=(0, 0.18, 0), parent=cryo)
make_mesh('CryoGlass', bm_cyl(0.52, 0.52, 2.0, 8), m_glass, loc=(0, 1.35, 0), parent=cryo)
make_mesh('CryoCore', bm_ico(0.22, 0.60, 0.22, 1), m_cryo, loc=(0, 1.35, 0), parent=cryo)
make_mesh('CryoTop', bm_cyl(0.66, 0.56, 0.32, 8), m_base, loc=(0, 2.48, 0), parent=cryo)

# 5. GatePost: striped pylon with a sunny gem
gate = make_empty('GatePost', (0, 0, 0))
make_mesh('GatePylon', bm_box(0.55, 2.4, 0.55, bevel=0.06), m_gate, loc=(0, 1.2, 0), parent=gate)
make_mesh('GateStripe1', bm_box(0.60, 0.22, 0.60, bevel=0.02), m_gate2, loc=(0, 0.6, 0), parent=gate)
make_mesh('GateStripe2', bm_box(0.60, 0.22, 0.60, bevel=0.02), m_gate2, loc=(0, 1.4, 0), parent=gate)
make_mesh('GateEmitter', bm_ico(0.26, 0.26, 0.26, 1), m_gate2, loc=(0, 2.55, 0), parent=gate)

# 6. Pickups: meat drumstick and DNA crystal
meat = make_empty('MeatPickup', (0, 0, 0))
make_mesh('MeatChunk', bm_ico(0.26, 0.20, 0.22), m_meat, loc=(0, 0.26, 0), parent=meat)
make_mesh('MeatBone', bm_cyl(0.04, 0.05, 0.26, 5), m_bone, loc=(0.24, 0.26, 0), rot=(0, 0, 1.2), parent=meat)
make_mesh('MeatKnob', bm_ico(0.07, 0.07, 0.07, 1), m_bone, loc=(0.38, 0.30, 0), parent=meat)

dna = make_empty('DnaPickup', (0, 0, 0))
make_mesh('DnaCrystal', bm_cyl(0.0, 0.22, 0.42, 5), m_dna, loc=(0, 0.46, 0), parent=dna)
make_mesh('DnaCrystalBot', bm_cyl(0.22, 0.0, 0.42, 5), m_dna, loc=(0, 0.04, 0), parent=dna)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'props.glb')
export_glb(out, animations=False)
