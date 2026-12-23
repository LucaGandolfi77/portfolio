"""Characters of Nebbia e Reperti, built from one parametric body. blender -b --factory-startup -P make_chars.py [-- id ...]
Pivots the game animates: root, spine, neck (head), brow_l, brow_r, mouth, arm_l, arm_r, fore_l, fore_r.
Each person is a row in PEOPLE: skin, hair, clothes and a few signature details so faces read on a phone."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import *

SKIN = {'a': '#f1c9a5', 'b': '#e0ac83', 'c': '#c68a5e', 'd': '#9a6440', 'e': '#6e452c', 'f': '#f6d7bd'}

# id: dict(skin, hair, hc (hair colour), eye, coat, coat_len, shirt, pants, shoes, h (height), w (width), extras...)
PEOPLE = {
    # the Unit
    'brivio':   dict(skin='a', hair='bob_grey', hc='#b9b4ad', eye='#4a5a66', coat='#2f3a44', coat_len='long', shirt='#d9d3c7', pants='#23292f', shoes='#1d1a18', h=1.0, w=1.0, scarf='#8a3b2e', glasses='half', brows='straight', female=True),
    'sangalli': dict(skin='c', hair='curly', hc='#2a1f1a', eye='#3b2a20', coat='#e9eef0', coat_len='lab', shirt='#3f6f8f', pants='#3a3f46', shoes='#5a4b3d', h=1.03, w=0.95, glasses='round', brows='arched', beard='stubble'),
    'colombo':  dict(skin='b', hair='ponytail', hc='#5a3523', eye='#3b5a3a', coat='#4b5a3a', coat_len='short', shirt='#e8e0cf', pants='#2b3440', shoes='#2a2420', h=0.97, w=0.96, brows='straight', female=True, earrings=True),
    # case 1 — Ripa
    'gemma':    dict(skin='a', hair='bun', hc='#8a8580', eye='#5a4a3a', coat='#6b4f3a', coat_len='apron', shirt='#cbbfa9', pants='#3b3530', shoes='#3a2e25', h=0.95, w=1.05, glasses='round', brows='arched', female=True),
    'ilenia':   dict(skin='f', hair='long', hc='#9c4a28', eye='#3a6a5a', coat='#7b6a55', coat_len='apron', shirt='#2f3f4f', pants='#2a2a2a', shoes='#4a4a46', h=0.97, w=0.92, brows='arched', female=True, freckles=True),
    'dario':    dict(skin='b', hair='short', hc='#1e1a17', eye='#3b2a20', coat='#5a6b7b', coat_len='hoodie', shirt='#c9c2b2', pants='#3b4a5a', shoes='#d9d4cb', h=1.02, w=0.95, brows='thick'),
    'ziliani':  dict(skin='a', hair='slick', hc='#c9c4bb', eye='#5a6a7a', coat='#1f2a3a', coat_len='long', shirt='#e9e4da', pants='#1f2a3a', shoes='#4a2a1a', h=1.04, w=1.08, tie='#7a1f2a', brows='thin', moustache=True),
    'bassi':    dict(skin='b', hair='bald', hc='#8a8580', eye='#4a4a4a', coat='#7a6a4a', coat_len='cardigan', shirt='#d9d0bb', pants='#4a4237', shoes='#2a2420', h=0.94, w=1.15, brows='thick', moustache=True, cap='#3a3a3a'),
    'valtorta': dict(skin='a', hair='side', hc='#3a3430', eye='#2a2a2a', coat='#3a3a3e', coat_len='long', shirt='#f0ece4', pants='#2a2a2e', shoes='#151515', h=1.05, w=1.0, tie='#2a4a3a', glasses='square', brows='thin', beard='trim', pocket='#c9a04a'),
    # case 2 — Isola
    'livia':    dict(skin='a', hair='bob', hc='#151312', eye='#2a2a2a', coat='#151515', coat_len='blazer', shirt='#c94a3a', pants='#151515', shoes='#151515', h=1.0, w=0.92, brows='straight', female=True, earrings=True),
    'bruno':    dict(skin='d', hair='buzz', hc='#151312', eye='#2a1f1a', coat='#eae6de', coat_len='waist', shirt='#eae6de', pants='#1a1a1a', shoes='#1a1a1a', h=1.03, w=1.1, brows='thick', beard='full', bowtie='#1a1a1a'),
    'sergio':   dict(skin='b', hair='messy', hc='#4a3426', eye='#4a3a2a', coat='#6a4a3a', coat_len='short', shirt='#d9cfba', pants='#3a3a46', shoes='#3a2a20', h=1.0, w=1.0, brows='thick', beard='stubble'),
    'greta':    dict(skin='e', hair='afro', hc='#151210', eye='#2a1f1a', coat='#c9a04a', coat_len='short', shirt='#2a2a2a', pants='#3a4a6a', shoes='#e9e4da', h=0.96, w=0.92, brows='arched', female=True, camera=True),
    # case 3 — Città Studi
    'elisa':    dict(skin='a', hair='long', hc='#3a2a1a', eye='#4a5a3a', coat='#e9eef0', coat_len='lab', shirt='#6a8a5a', pants='#2a3a4a', shoes='#9aa0a6', h=0.95, w=0.9, brows='arched', female=True, glasses='round'),
    'matteo':   dict(skin='c', hair='side', hc='#1e1a17', eye='#2a1f1a', coat='#e9eef0', coat_len='lab', shirt='#4a4a6a', pants='#2a2a2a', shoes='#3a3a3a', h=1.0, w=0.92, brows='straight'),
    'sormani':  dict(skin='b', hair='bob_grey', hc='#d9d4cb', eye='#3a4a5a', coat='#5a2a3a', coat_len='blazer', shirt='#e9e4da', pants='#2a2a2e', shoes='#151515', h=0.98, w=1.0, brows='arched', female=True, glasses='square', earrings=True),
    'basile':   dict(skin='d', hair='bald', hc='#151312', eye='#2a1f1a', coat='#4a6a7a', coat_len='overall', shirt='#d9d0bb', pants='#4a6a7a', shoes='#2a2a2a', h=1.02, w=1.12, brows='thick', beard='full'),
    # case 4 — Brera
    'ottavio':  dict(skin='a', hair='short_grey', hc='#bdb8af', eye='#4a4a5a', coat='#4a4a3a', coat_len='cardigan', shirt='#cfc7b2', pants='#3a3a32', shoes='#2a2420', h=0.96, w=1.05, glasses='half', brows='thick'),
    'lucia':    dict(skin='e', hair='bun', hc='#151210', eye='#2a1f1a', coat='#2a3a5a', coat_len='long', shirt='#e9e4da', pants='#2a2a3a', shoes='#151515', h=0.98, w=0.95, brows='arched', female=True, scarf='#c9a04a'),
}

def hair(style, hc, head):
    """Hair is a cap (face cut out) plus pieces; the hairline sits above the brows."""
    if style == 'bald':
        cap('fringe_ring', 0.146, hc, loc=(0, 0.01, 0.0), parent=head, brow=0.02, nape=-0.06, back=0.06); return
    C = lambda **k: cap('hair', 0.153, hc, parent=head, **k)
    if style in ('short', 'buzz', 'short_grey'): C(loc=(0, 0.01, 0.025), brow=0.1 if style != 'buzz' else 0.11, nape=-0.04)
    elif style == 'slick': C(loc=(0, 0.015, 0.03), brow=0.105, nape=-0.03); sph('hair_b', 0.08, hc, loc=(0, 0.1, 0.0), parent=head, scale=(1.4, 0.6, 1.0))
    elif style == 'side':
        C(loc=(0, 0.01, 0.03), brow=0.1, nape=-0.04); box('part', (0.13, 0.06, 0.045), hc, loc=(0.035, -0.105, 0.115), parent=head, rot=(25, 0, -14), bevel=0.02)
    elif style == 'messy':
        C(loc=(0, 0.01, 0.035), brow=0.1, nape=-0.04)
        for i, (x, z) in enumerate([(-0.07, 0.14), (0.0, 0.16), (0.07, 0.13), (0.035, 0.15)]): sph(f'tuft{i}', 0.042, hc, loc=(x, -0.07, z), parent=head)
    elif style == 'curly':
        C(loc=(0, 0.02, 0.04), brow=0.1, nape=-0.02)
        for i in range(12):
            a = i / 12 * math.tau; sph(f'curl{i}', 0.05, hc, loc=(math.cos(a) * 0.11, math.sin(a) * 0.09 + 0.03, 0.12 + 0.02 * math.sin(a * 3)), parent=head)
    elif style == 'afro':
        cap('hair', 0.21, hc, parent=head, loc=(0, 0.04, 0.07), brow=0.105, nape=-0.08, back=0.0, scale=(1.0, 0.95, 0.88))
    elif style in ('bob', 'bob_grey'):
        cap('hair', 0.16, hc, parent=head, loc=(0, 0.02, 0.02), brow=0.095, nape=-0.12, back=-0.03, scale=(1.08, 1.06, 1.0))
        box('fringe', (0.21, 0.04, 0.045), hc, loc=(0, -0.12, 0.105), parent=head, bevel=0.02)
        box('bob_l', (0.045, 0.16, 0.17), hc, loc=(-0.15, 0.03, -0.05), parent=head, bevel=0.02); box('bob_r', (0.045, 0.16, 0.17), hc, loc=(0.15, 0.03, -0.05), parent=head, bevel=0.02)
    elif style == 'long':
        cap('hair', 0.158, hc, parent=head, loc=(0, 0.02, 0.025), brow=0.1, nape=-0.1, back=0.0, scale=(1.06, 1.05, 0.95))
        box('long_back', (0.27, 0.07, 0.4), hc, loc=(0, 0.11, -0.17), parent=head, bevel=0.03)
        box('long_l', (0.04, 0.1, 0.3), hc, loc=(-0.15, 0.02, -0.12), parent=head, bevel=0.015); box('long_r', (0.04, 0.1, 0.3), hc, loc=(0.15, 0.02, -0.12), parent=head, bevel=0.015)
    elif style == 'bun':
        cap('hair', 0.158, hc, parent=head, loc=(0, 0.02, 0.025), brow=0.075, nape=-0.05, back=0.0, scale=(1.04, 1.04, 0.97)); sph('bun', 0.07, hc, loc=(0, 0.1, 0.14), parent=head)
    elif style == 'ponytail':
        cap('hair', 0.158, hc, parent=head, loc=(0, 0.02, 0.025), brow=0.075, nape=-0.05, back=0.0, scale=(1.04, 1.04, 0.97)); limb('tail', (0, 0.13, 0.06), (0, 0.2, -0.18), 0.04, hc, parent=head, r2=0.02)

def build(pid):
    P = PEOPLE[pid]; s = SKIN[P['skin']]; H = 1.7 * P['h']; W = P['w']; fem = P.get('female', False)
    skin = mat(s, rough=0.6)
    root = pivot('root', extras={'person': pid})
    leg_h = H * 0.47; hip_z = leg_h
    # legs + shoes
    for side, x in (('l', -0.09 * W), ('r', 0.09 * W)):
        limb(f'leg_{side}', (x, 0, hip_z), (x, 0, 0.07), 0.065 * W, P['pants'], parent=root, r2=0.05)
        box(f'shoe_{side}', (0.1, 0.24, 0.08), P['shoes'], loc=(x, -0.04, 0.04), parent=root, bevel=0.03)
    spine = pivot('spine', loc=(0, 0, hip_z), parent=root)
    torso_h = H * 0.3
    box('hips', (0.32 * W, 0.2, 0.14), P['pants'], loc=(0, 0, 0.02), parent=spine, bevel=0.05)
    # torso as a tapered cylinder (chest wider for men, waist for women)
    cyl('torso', 0.16 * W if fem else 0.175 * W, torso_h, P['shirt'], loc=(0, 0, torso_h / 2 + 0.04), parent=spine, r2=0.19 * W if not fem else 0.175 * W, scale=(1.0, 0.68, 1))
    coat = P['coat']; cl = P['coat_len']
    if cl in ('long', 'lab', 'short', 'blazer', 'cardigan', 'hoodie'):
        down = {'long': H * 0.33, 'lab': H * 0.26, 'short': 0.1, 'blazer': 0.05, 'cardigan': 0.08, 'hoodie': 0.05}[cl]
        top = torso_h + 0.04
        cyl('coat', 0.2 * W, top + down, coat, loc=(0, 0.004, (top - down) / 2 + 0.005), parent=spine, r2=0.195 * W, scale=(1.02, 0.72, 1), m=mat(coat, rough=0.85))
        # open front shows the shirt
        box('front', (0.1 * W, 0.02, torso_h * 0.75), P['shirt'], loc=(0, -0.143, torso_h * 0.6), parent=spine)
        box('lapel_l', (0.05, 0.02, 0.16), coat, loc=(-0.06 * W, -0.15, torso_h - 0.02), parent=spine, rot=(0, 18, 0))
        box('lapel_r', (0.05, 0.02, 0.16), coat, loc=(0.06 * W, -0.15, torso_h - 0.02), parent=spine, rot=(0, -18, 0))
        if cl == 'hoodie': torus('hood', 0.12, 0.045, coat, loc=(0, 0.06, torso_h + 0.07), parent=spine, rot=(70, 0, 0))
    elif cl == 'apron':
        box('apron', (0.28 * W, 0.02, torso_h * 0.75 + 0.22), coat, loc=(0, -0.135, torso_h * 0.375 - 0.11 + torso_h * 0.1), parent=spine, bevel=0.01)
    elif cl == 'overall':
        box('overall', (0.3 * W, 0.02, torso_h * 0.8), coat, loc=(0, -0.13, torso_h * 0.4), parent=spine, bevel=0.01)
    elif cl == 'waist':
        box('vest', (0.33 * W, 0.24, torso_h * 0.75), '#1a1a1a', loc=(0, 0, torso_h * 0.45), parent=spine, bevel=0.05)
    if P.get('tie'): box('tie', (0.04, 0.01, 0.2), P['tie'], loc=(0, -0.155, torso_h - 0.08), parent=spine)
    if P.get('bowtie'): box('bowtie', (0.09, 0.02, 0.035), P['bowtie'], loc=(0, -0.15, torso_h + 0.01), parent=spine, bevel=0.01)
    if P.get('pocket'): box('pocket_sq', (0.05, 0.01, 0.025), P['pocket'], loc=(0.11 * W, -0.15, torso_h - 0.07), parent=spine)
    if P.get('scarf'): torus('scarf', 0.085, 0.035, P['scarf'], loc=(0, -0.01, torso_h + 0.04), parent=spine, rot=(0, 0, 0)); box('scarf_end', (0.06, 0.02, 0.18), P['scarf'], loc=(0.04, -0.13, torso_h - 0.07), parent=spine, rot=(0, -8, 0))
    if P.get('camera'): box('camera', (0.12, 0.06, 0.08), '#1a1a1a', loc=(0.12, -0.15, torso_h * 0.55), parent=spine, bevel=0.01); cyl('lens', 0.03, 0.05, '#2a2a2a', loc=(0.12, -0.19, torso_h * 0.55), parent=spine, rot=(90, 0, 0))
    # arms (shoulder pivots, elbow pivots)
    sh_z = torso_h + 0.0
    for side, sx in (('l', -1), ('r', 1)):
        arm = pivot(f'arm_{side}', loc=(sx * 0.215 * W, 0, sh_z), parent=spine)
        sleeve = coat if cl not in ('apron', 'overall', 'waist') else P['shirt']
        sph(f'shoulder_{side}', 0.06 * W, sleeve, parent=arm)
        limb(f'upper_{side}', (0, 0, 0), (0, 0, -0.27), 0.052 * W, sleeve, parent=arm, r2=0.046 * W)
        fore = pivot(f'fore_{side}', loc=(0, 0, -0.27), parent=arm)
        limb(f'lower_{side}', (0, 0, 0), (0, -0.0, -0.24), 0.045 * W, sleeve, parent=fore, r2=0.04 * W)
        sph(f'hand_{side}', 0.045, s, loc=(0, -0.01, -0.28), parent=fore, scale=(0.8, 0.6, 1.1), m=skin)
        arm.rotation_euler = (0, math.radians(sx * 6), 0)
    # neck + head
    neck = pivot('neck', loc=(0, 0, torso_h + 0.06), parent=spine)
    cyl('neck_m', 0.05, 0.09, s, loc=(0, 0, 0.02), parent=neck, m=skin)
    head = pivot('head', loc=(0, 0, 0.15), parent=neck)
    sph('skull', 0.14, s, loc=(0, 0, 0.015), parent=head, scale=(0.95, 1.0, 1.04), m=skin, seg=(20, 14))
    sph('jaw', 0.098, s, loc=(0, -0.02, -0.06), parent=head, scale=(1.0, 0.95, 0.78), m=skin)
    for sx in (-1, 1):
        sph(f'ear{sx}', 0.03, s, loc=(sx * 0.133, 0.005, 0.0), parent=head, scale=(0.5, 1, 1.3), m=skin)
        # eyes: white, iris, pupil, highlight — big enough to read on a phone
        e = sph(f'eye{sx}', 0.03, '#f6f3ee', loc=(sx * 0.05, -0.115, 0.03), parent=head, scale=(1, 0.6, 1.08), m=mat('#f6f3ee', rough=0.3))
        sph(f'iris{sx}', 0.018, P['eye'], loc=(sx * 0.05, -0.133, 0.028), parent=head, scale=(1, 0.4, 1), m=mat(P['eye'], rough=0.3))
        sph(f'pupil{sx}', 0.009, '#0c0c0c', loc=(sx * 0.05, -0.139, 0.028), parent=head, scale=(1, 0.4, 1), m=mat('#0c0c0c', rough=0.2))
        sph(f'spark{sx}', 0.004, '#ffffff', loc=(sx * 0.05 + 0.006, -0.142, 0.036), parent=head, m=mat('#ffffff', emit='#ffffff', strength=2))
        # eyebrows on pivots (raised, frowned by the game)
        bp = pivot(f'brow_{"l" if sx < 0 else "r"}', loc=(sx * 0.05, -0.122, 0.072), parent=head)
        bw = {'thick': 0.018, 'thin': 0.008, 'arched': 0.011, 'straight': 0.012}[P.get('brows', 'straight')]
        box(f'brow{sx}', (0.055, 0.012, bw), P['hc'] if P['hair'] != 'bald' else '#4a4038', parent=bp, rot=(0, sx * (-10 if P.get('brows') == 'arched' else -4), 0))
        if P.get('earrings'): sph(f'earring{sx}', 0.012, '#d9b24a', loc=(sx * 0.135, -0.005, -0.045), parent=head, m=mat('#d9b24a', rough=0.3, metal=1.0))
    # nose and cheeks
    sph('nose', 0.022, s, loc=(0, -0.14, -0.005), parent=head, scale=(0.9, 1.1, 1.3), m=mat(s, rough=0.55))
    if P.get('freckles'):
        for i, (x, z) in enumerate([(-0.06, -0.02), (-0.075, -0.01), (0.06, -0.02), (0.075, -0.012), (-0.05, -0.03), (0.05, -0.03)]):
            sph(f'freckle{i}', 0.004, '#a0603a', loc=(x, -0.124, z), parent=head, m=mat('#a0603a'))
    # mouth on a pivot (scaled for speech)
    mp = pivot('mouth', loc=(0, -0.128, -0.06), parent=head)
    sph('lips', 0.032, '#7a3a34', parent=mp, scale=(1.1, 0.35, 0.32), m=mat('#7a3a34', rough=0.5))
    sph('mouth_in', 0.026, '#2a1210', loc=(0, -0.003, 0), parent=mp, scale=(1.0, 0.3, 0.18), m=mat('#2a1210', rough=0.9))
    if P.get('moustache'): box('moustache', (0.08, 0.025, 0.018), P['hc'] if P['hair'] != 'bald' else '#6a6058', loc=(0, -0.135, -0.035), parent=head, bevel=0.008)
    b = P.get('beard')
    if b == 'full': sph('beard', 0.105, P['hc'], loc=(0, -0.04, -0.085), parent=head, scale=(1.05, 0.95, 0.85))
    elif b == 'trim': sph('beard', 0.09, P['hc'], loc=(0, -0.05, -0.1), parent=head, scale=(0.8, 0.85, 0.6))
    elif b == 'stubble': sph('beard', 0.101, P['hc'], loc=(0, -0.035, -0.073), parent=head, scale=(1.05, 0.96, 0.81), m=mat(P['hc'], rough=1.0, alpha=0.45))
    hair(P['hair'], P['hc'], head)
    if P.get('cap'): cyl('cap', 0.15, 0.06, P['cap'], loc=(0, 0.0, 0.13), parent=head); box('visor', (0.18, 0.1, 0.012), P['cap'], loc=(0, -0.13, 0.11), parent=head)
    g = P.get('glasses')
    if g:
        frame = mat('#1c1c1c' if g != 'half' else '#7a5a3a', rough=0.3, metal=0.4)
        for sx in (-1, 1):
            if g == 'round': torus(f'lens{sx}', 0.032, 0.005, '#1c1c1c', loc=(sx * 0.05, -0.145, 0.03), parent=head, rot=(90, 0, 0), m=frame)
            elif g == 'square': box(f'lens{sx}', (0.07, 0.006, 0.05), '#1c1c1c', loc=(sx * 0.05, -0.147, 0.03), parent=head, m=frame)
            else: box(f'lens{sx}', (0.065, 0.006, 0.012), '#7a5a3a', loc=(sx * 0.05, -0.147, 0.01), parent=head, m=frame)
            box(f'temple{sx}', (0.006, 0.12, 0.006), '#1c1c1c', loc=(sx * 0.128, -0.07, 0.03), parent=head, m=frame)
        box('bridge', (0.03, 0.006, 0.006), '#1c1c1c', loc=(0, -0.148, 0.035), parent=head, m=frame)
    return root

def portrait(pid, out):
    """Head-and-shoulders portrait (EEVEE), soft key from the left, cool rim from behind."""
    reset(); build(pid)
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = 256; sc.render.resolution_y = 256; sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 82
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    try: sc.eevee.taa_render_samples = 32
    except Exception: pass
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = rgb('#3a4a52'); bg.inputs[1].default_value = 0.8; sc.world = wd
    head_z = bpy.data.objects['head'].matrix_world.translation.z
    bpy.context.view_layer.update(); head_z = bpy.data.objects['head'].matrix_world.translation.z
    for name, typ, energy, loc, col in (('key', 'AREA', 140, (-1.2, -1.6, head_z + 0.6), '#ffe2bd'), ('fill', 'AREA', 40, (1.4, -1.2, head_z), '#bcd4ff'), ('rim', 'AREA', 120, (0.4, 1.4, head_z + 0.5), '#9fc4ff')):
        ld = bpy.data.lights.new(name, typ); ld.energy = energy; ld.color = rgb(col)[:3]; ld.size = 1.2
        lo = bpy.data.objects.new(name, ld); link(lo); lo.location = loc
        tc = lo.constraints.new('TRACK_TO'); t = bpy.data.objects['head']; tc.target = t; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
    cam = bpy.data.cameras.new('c'); cam.lens = 85; co = bpy.data.objects.new('c', cam); link(co)
    co.location = (-0.3, -1.75, head_z + 0.02)
    tgt = pivot('look', loc=(0, 0, head_z - 0.1))
    tc = co.constraints.new('TRACK_TO'); tc.target = tgt; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
    sc.camera = co; os.makedirs(os.path.dirname(out), exist_ok=True); sc.render.filepath = out
    bpy.ops.render.render(write_still=True); print('portrait', pid, os.path.getsize(out), 'bytes')

if __name__ == '__main__':
    a = args()
    only_portraits = '--portraits' in a; only_models = '--models' in a
    want = [x for x in a if not x.startswith('--')] or list(PEOPLE)
    for pid in want:
        if not only_portraits:
            reset(); build(pid); export(os.path.join(OUT, f'c_{pid}.glb'))
        if not only_models:
            portrait(pid, os.path.join(ART, 'portraits', f'c_{pid}.webp'))
