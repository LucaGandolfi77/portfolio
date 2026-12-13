"""Vola! world props -> models/props.glb.   /opt/homebrew/bin/blender -b -P make_props.py
Every prop is ONE mesh (one primitive, vertex colours with baked light and ambient occlusion), origin on the ground, so the game can
instance it. Names are the contract with js/models.js:
  pine tree_round tree_autumn bush rock_a rock_b rock_c cloud_a cloud_b cloud_c ring (Glow material, unlit)
  windmill windmill_blades (pivot on the hub, spins on z)  lighthouse hut balloon sailboat
Budget: see scripts/check-models.mjs."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
BASE = material('Base')
GLOW = material('Glow', glow=True)
TRUNK = '#6b4a32'


def trunk(h=1.6, r=0.32):
    return cone(TRUNK, r * 1.25, r * 0.8, h, seg=6)


# --- trees, bushes, rocks -----------------------------------------------------------------------------------------------------------
build('pine', [trunk(1.5, 0.3),
               cone(('#245c35', '#3a8446'), 2.2, 0.0, 3.2, (0, 0.9, 0), seg=8),
               cone(('#2a6a3b', '#418f4d'), 1.7, 0.0, 2.8, (0, 2.5, 0), seg=8),
               cone(('#2f7440', '#4a9a55'), 1.2, 0.0, 2.4, (0, 4.0, 0), seg=8)], BASE, ao_dist=1.4)


def round_tree(name, low, high, seed):
    c1 = noisy(sphere((low, high), (1.9, 1.6, 1.9), (0, 3.7, 0), seg=(9, 6)), 0.14, seed)
    c2 = noisy(sphere((low, high), (1.2, 1.0, 1.2), (0.9, 4.5, 0.4), seg=(8, 5)), 0.1, seed + 1)
    build(name, [trunk(2.4, 0.34), c1, c2], BASE, ao_dist=1.6)


round_tree('tree_round', '#3a7a34', '#86c453', 3)
round_tree('tree_autumn', '#c4561f', '#f2b04a', 11)

build('bush', [noisy(sphere(('#2f6c30', '#6fb04a'), (1.3, 0.85, 1.3), (0, 0.55, 0), seg=(8, 5)), 0.1, 5),
               noisy(sphere(('#2f6c30', '#78b84f'), (0.8, 0.6, 0.8), (0.9, 0.35, 0.3), seg=(7, 4)), 0.08, 6)], BASE, ao_dist=0.9)

for i, (name, s) in enumerate((('rock_a', (1.5, 1.0, 1.3)), ('rock_b', (1.1, 1.4, 1.0)), ('rock_c', (2.0, 0.8, 1.5)))):
    build(name, [noisy(sphere(('#6d675f', '#a8a094'), s, (0, s[1] * 0.55, 0), seg=(7, 5)), 0.22, 20 + i)], BASE, ao_dist=1.0)


# --- clouds: soft puffs with flat bottoms --------------------------------------------------------------------------------------------
def cloud(name, seed, n):
    rnd = random.Random(seed)
    parts = []
    for k in range(n):
        r = rnd.uniform(6, 10)
        x = (k - (n - 1) / 2) * 8 + rnd.uniform(-2, 2)
        parts.append(noisy(sphere(('#dccfd0', '#ffffff'), (r, r * 0.5, r * 0.75), (x, r * 0.35, rnd.uniform(-3, 3)), seg=(8, 5)), 0.3, seed + k))
    build(name, parts, BASE, ao_dist=7, ao_strength=0.4, seed=seed)


cloud('cloud_a', 1, 4)
cloud('cloud_b', 2, 5)
cloud('cloud_c', 3, 3)

# --- the golden ring: unlit, bright gradient + eight little gems ---------------------------------------------------------------------
gems = [sphere('#fff6c8', (0.2, 0.2, 0.2), (2.2 * math.cos(a), 2.2 * math.sin(a), 0), seg=(6, 4)) for a in [i * math.pi / 4 for i in range(8)]]
ring = torus(('#ffb52e', '#ffe27a'), 2.2, 0.3, major=24, minor=6)
build('ring', [ring] + gems, GLOW, ao=False, smooth=True)

# --- landmarks ----------------------------------------------------------------------------------------------------------------------
build('windmill', [
    cone(('#e8d6b4', '#f7ecd6'), 2.1, 1.3, 5.6, seg=8),
    cone('#bd4b34', 1.7, 0.0, 1.9, (0, 5.6, 0), seg=8),
    box('#6b4a32', (0.9, 1.5, 0.3), (0, 0.75, 2.0)),
    box('#3d4f6b', (0.5, 0.6, 0.2), (0, 3.3, 1.65)),
    sphere('#6b4a32', (0.35, 0.35, 0.5), (0, 5.0, 1.3), seg=(6, 4))], BASE, ao_dist=1.5)

# blades: a spar and a canvas panel per arm, authored around the hub (origin) and then placed on the hub
blades = []
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4
    for p in (box('#7d5a3a', (0.18, 4.6, 0.12), (0, 2.3, 0)), box('#f7ecd6', (0.9, 3.0, 0.06), (0.5, 2.6, 0.0))):
        p.transform((0, 0, 0), (0, 0, a))
        p.transform((0, 5.0, 1.6))
        blades.append(p)
build('windmill_blades', blades, BASE, origin=(0, 5.0, 1.6), ao_dist=1.0)

lh = []
for k, (c, r1, r2) in enumerate((('#f4efe6', 1.9, 1.7), ('#c8402f', 1.7, 1.5), ('#f4efe6', 1.5, 1.35), ('#c8402f', 1.35, 1.2))):
    lh.append(cone(c, r1, r2, 3.2, (0, 3.2 * k, 0), seg=10))
lh += [cone('#3b4252', 1.8, 1.8, 0.35, (0, 12.8, 0), seg=10),
       cone('#ffe9a8', 0.85, 0.85, 1.4, (0, 13.15, 0), seg=10),
       cone('#c8402f', 1.2, 0.0, 1.5, (0, 14.55, 0), seg=10)]
build('lighthouse', lh, BASE, ao_dist=1.6)

build('hut', [
    box('#efdcbc', (3.6, 2.4, 3.0), (0, 1.2, 0)),
    cone('#bd4b34', 3.0, 0.0, 2.0, (0, 2.4, 0), (0, math.pi / 4, 0), seg=4, scale=(1.05, 1, 0.9)),
    box('#6b4a32', (0.8, 1.4, 0.2), (0, 0.7, 1.55)),
    box('#3d4f6b', (0.6, 0.6, 0.2), (1.1, 1.4, 1.55)),
    box('#8d7662', (0.5, 1.2, 0.5), (-1.0, 3.2, -0.4))], BASE, ao_dist=1.5)


def stripes(x, y, z):
    a = math.atan2(z, x)
    k = int(((a + math.pi) / (2 * math.pi)) * 8) % 4
    return ('#d9483b', '#fff1d6', '#3f8fb5', '#fff1d6')[k]


post = lambda x, z: box('#4d3a28', (0.08, 2.6, 0.08), (x, 2.2, z))
build('balloon', [sphere(stripes, (2.4, 2.8, 2.4), (0, 5.8, 0), seg=(16, 8)),
                  box('#7a5a3a', (1.2, 0.9, 1.2), (0, 0.55, 0)), post(0.5, 0.5), post(-0.5, 0.5), post(0.5, -0.5), post(-0.5, -0.5)],
      BASE, ao_dist=1.5)

hull = sphere(('#7a4a2e', '#c98a55'), (0.9, 0.5, 2.3), (0, 0.15, 0), seg=(8, 5))
def cloth(color, pts):
    return [blob(color, [(x + d, y, z) for x, y, z in pts], [f]) for d, f in ((0.015, (0, 1, 2)), (-0.015, (0, 2, 1)))]


sails = cloth('#fff3da', [(0, 0.8, 0.1), (0, 4.8, 0.1), (0, 0.8, 1.9)]) + cloth('#f4d9b0', [(0, 0.8, -0.2), (0, 3.6, -0.2), (0, 0.8, -1.5)])
build('sailboat', [hull, box('#4d3a28', (0.12, 4.4, 0.12), (0, 2.6, 0.1))] + sails, BASE, ao_dist=1.0, ao_strength=0.4)

export(os.path.join(OUT, 'props.glb'))
