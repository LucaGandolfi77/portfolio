"""Voci di Nebbia — personaggi.

Uso: blender -b --factory-startup -P blender/people.py -- <cartella di uscita>

Ogni personaggio è un gruppo di nodi pronto per gesti ed espressioni in three.js:
  ch_<id>
    body            gambe, busto, vestiti (statico)
    head            perno sul collo: testa, capelli, naso, orecchie
      eye_L, eye_R  bianco + pupilla (scala Y per battere le palpebre)
      brow_L, brow_R sopracciglia (rotazione/altezza = espressione)
      mouth         bocca ad arco (scala/rotazione = parlare, sorriso, broncio)
    arm_L, arm_R    perno sulla spalla
      fore_L, fore_R perno sul gomito, con la mano
Il personaggio guarda verso -Y in Blender, cioè verso +Z in glTF.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from lib import reset, mat, hexc, Part, empty, export_glb  # noqa: E402

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(__file__), '..', 'assets', 'models')

# --- il cast. Tutti inventati. -------------------------------------------
CAST = {
    'team': [
        dict(id='agnese', h=1.0, w=0.92, skin='#e2b48f', hair=('bob', '#3b2518'), top=('parka', '#5d6b45'), bottom=('trousers', '#2c3445'), shoes='#3a2a22', scarf='#d9a33a'),
        dict(id='corrado', h=1.03, w=1.18, skin='#d9a27f', hair=('short', '#8d8a86'), mustache='#8d8a86', top=('coat', '#b8a27e'), bottom=('trousers', '#3a3833'), shoes='#2a211c'),
        dict(id='tecla', h=0.93, w=1.0, skin='#efc7a6', hair=('bun', '#e9e5df'), glasses='#5b3b2a', top=('labcoat', '#f2f0ea'), under='#7a2f3a', bottom=('skirt', '#4a3b52'), shoes='#2a211c'),
        dict(id='zelinda', h=0.92, w=1.12, skin='#eec3a3', hair=('curly', '#b9a8b8'), top=('cardigan', '#a3345f'), bottom=('skirt', '#2f2a2e'), apron='#e8e1cf', bib=False, shoes='#3a2a22'),
    ],
    'forma': [
        dict(id='ernesto', h=0.98, w=1.12, skin='#e3a98a', hair=('bald', '#f1efe9'), mustache='#f1efe9', top=('labcoat', '#f4f4f0'), under='#6c7a86', bottom=('trousers', '#3d4046'), shoes='#20201f', hat=('dairy', '#f7f7f4')),
        dict(id='michele', h=1.0, w=0.9, skin='#c98e66', hair=('curly', '#1c1612'), stubble='#2a1d16', top=('jacket', '#2b3a5a'), bottom=('trousers', '#3d4a5e'), shoes='#2f5a35'),
        dict(id='loris', h=1.0, w=1.15, skin='#e7b08b', hair=('quiff', '#3a2a1c'), top=('vest', '#b6362f'), under='#8a8c90', bottom=('trousers', '#2e3d5c'), shoes='#e8e3da'),
        dict(id='gino', h=0.97, w=1.12, skin='#d69c77', hair=('buzz', '#9a958e'), top=('shirt', '#7a5a3a'), apron='#f1efe9', bottom=('trousers', '#3b3a37'), shoes='#20201f', hat=('flatcap', '#4a4238')),
    ],
    'lettere': [
        dict(id='rita', h=0.98, w=0.95, skin='#ecc1a0', hair=('long', '#8e3b1f'), top=('coat', '#2f7f7a'), bottom=('skirt', '#2b2b33'), shoes='#2a211c', scarf='#e9d9b8'),
        dict(id='arturo', h=0.99, w=0.9, skin='#e8b99a', hair=('side', '#b3b0aa'), glasses='#2a2a2a', top=('cardigan', '#6b4a2f'), under='#e8e1d2', tie='#2f3e6b', bottom=('trousers', '#4a4a4a'), shoes='#20201f'),
        dict(id='gemma', h=1.0, w=0.95, skin='#f0c9aa', hair=('bun', '#191513'), top=('coat', '#a3242c'), bottom=('trousers', '#1f1f24'), shoes='#1b1b1b'),
        dict(id='ottavia', h=0.95, w=1.05, skin='#e6b494', hair=('bob', '#cfc3b0'), glasses='#9a7a3a', top=('cardigan', '#3e5c8a'), bottom=('skirt', '#5a5246'), shoes='#2a211c'),
    ],
    'fienile': [
        dict(id='ettore', h=0.93, w=1.0, skin='#c98b62', hair=('bald', '#dedbd4'), stubble='#cfcac2', top=('vest', '#e9e4d8'), under='#e9e4d8', bottom=('trousers', '#5a4a36'), shoes='#2a211c', hat=('straw', '#d8bf7a'), suspenders='#3a2d22'),
        dict(id='lidia', h=0.97, w=1.0, skin='#d9a07c', hair=('pony', '#5a3a24'), top=('tee', '#c9a24a'), bottom=('trousers', '#3e4f6a'), shoes='#e1ddd4'),
        dict(id='fausto', h=1.02, w=1.15, skin='#c47e58', hair=('short', '#2a221c'), stubble='#2a221c', top=('tank', '#5f6f4a'), bottom=('trousers', '#3b3a37'), shoes='#4a3a2a', hat=('cap', '#c45a2a')),
        dict(id='tommaso', h=0.9, w=0.86, skin='#e2ad88', hair=('messy', '#6a4a2a'), top=('tee', '#3a7ab0'), bottom=('shorts', '#5a6a3a'), shoes='#e9e9e9'),
    ],
    'nebbia': [
        dict(id='ivo', h=0.95, w=0.98, skin='#e0a987', hair=('short', '#d8d6d0'), glasses='#5a4a3a', top=('jacket', '#5a6f8a'), bottom=('trousers', '#3a3a3a'), shoes='#20201f', sling='#f2f0ea'),
        dict(id='nestore', h=1.01, w=1.02, skin='#e8b392', hair=('slick', '#c9c7c2'), top=('blazer', '#22314f'), under='#eef0f2', tie='#8a2a36', bottom=('trousers', '#22314f'), shoes='#2a1a14'),
        dict(id='dario', h=1.02, w=0.97, skin='#e5b18c', hair=('quiff', '#5a3a22'), top=('jacket', '#d0d3d6'), bottom=('trousers', '#262a33'), shoes='#f3f3f3'),
    ],
}

SEG = 14


def build(spec):
    i = spec['id']
    H = spec['h']
    W = spec['w']
    skin = mat(f'skin_{i}', hexc(spec['skin']), 0.65)
    top_style, top_hex = spec['top']
    top = mat(f'top_{i}', hexc(top_hex), 0.85)
    under = mat(f'under_{i}', hexc(spec.get('under', top_hex)), 0.85)
    bot_style, bot_hex = spec['bottom']
    bot = mat(f'bottom_{i}', hexc(bot_hex), 0.9)
    shoe = mat(f'shoe_{i}', hexc(spec['shoes']), 0.6)
    hair_style, hair_hex = spec['hair']
    hair = mat(f'hair_{i}', hexc(hair_hex), 0.9)
    white = mat('eye_white', hexc('#f7f4ee'), 0.35)
    iris = mat('eye_iris', hexc('#2a1d16'), 0.2)
    dark = mat('mouth_dark', hexc('#5a2420'), 0.6)

    root = empty(f'ch_{i}')
    z = lambda v: v * H  # noqa: E731

    # ---- corpo (statico) ----
    b = Part()
    hip = z(0.80)
    for sx in (-1, 1):
        x = 0.085 * W * sx
        b.box(shoe, loc=(x, -0.03, 0.045), scale=(0.06, 0.11, 0.045), bevel=0.02, smooth=True)
        if bot_style == 'shorts':
            b.cyl(skin, loc=(x, 0, z(0.27)), r1=0.055, r2=0.06, depth=z(0.42))
            b.cyl(bot, loc=(x, 0, z(0.62)), r1=0.075 * W, r2=0.085 * W, depth=z(0.3))
        elif bot_style == 'skirt':
            b.cyl(skin if spec['id'] != 'tecla' else mat('tights', hexc('#5a4a44')), loc=(x, 0, z(0.3)), r1=0.05, r2=0.06, depth=z(0.5))
        else:
            b.cyl(bot, loc=(x, 0, z(0.44)), r1=0.065, r2=0.08 * W, depth=hip - 0.06)
    if bot_style == 'skirt':
        b.cyl(bot, loc=(0, 0, z(0.66)), r1=0.25 * W, r2=0.17 * W, depth=z(0.36), scale=(1, 0.75, 1))
    b.cyl(bot, loc=(0, 0, hip), r1=0.165 * W, r2=0.165 * W, depth=0.12, scale=(1, 0.7, 1))
    # busto
    shoulder = z(1.30)
    long_coat = top_style in ('coat', 'labcoat', 'parka')
    if long_coat:
        b.cyl(top, loc=(0, 0, z(0.86)), r1=0.215 * W, r2=0.18 * W, depth=z(0.34), scale=(1, 0.72, 1), seg=SEG)
    torso_mat = top if top_style not in ('vest', 'tank') else under
    if top_style == 'tank':
        torso_mat = top
    b.cyl(torso_mat, loc=(0, 0, z(0.98)), r1=0.165 * W, r2=0.19 * W, depth=z(0.34), scale=(1, 0.68, 1), seg=SEG)
    b.sphere(torso_mat, loc=(0, 0, z(1.17)), scale=(0.215 * W, 0.135 * W, 0.15), seg=SEG, rings=8)
    if top_style == 'vest':
        b.cyl(top, loc=(0, 0, z(1.04)), r1=0.18 * W, r2=0.21 * W, depth=z(0.42), scale=(1, 0.7, 1), seg=SEG)
    if top_style in ('labcoat', 'coat', 'blazer', 'parka', 'cardigan', 'jacket'):
        # collo della camicia e bottoni
        b.cyl(under, loc=(0, -0.03, shoulder + 0.0), r1=0.075, r2=0.06, depth=0.05, seg=10)
        b.box(top, loc=(0, -0.132 * W, z(0.98)), scale=(0.006, 0.006, 0.16))
        for k in range(3 if top_style != 'parka' else 0):
            b.sphere(mat('button', hexc('#2a2a2a'), 0.4), loc=(0.018, -0.137 * W, z(1.1) - k * 0.09), scale=(0.011, 0.006, 0.011), seg=8, rings=4)
    if spec.get('tie'):
        b.box(mat(f'tie_{i}', hexc(spec['tie']), 0.6), loc=(0, -0.14 * W, z(1.12)), scale=(0.02, 0.006, 0.12), rot=(0.12, 0, 0))
    if spec.get('apron'):
        am = mat(f'apron_{i}', hexc(spec['apron']), 0.85)
        b.box(am, loc=(0, -0.128 * W, z(0.84)), scale=(0.15 * W, 0.01, 0.2), rot=(0.04, 0, 0), bevel=0.008)
        if spec.get('bib', True):
            b.box(am, loc=(0, -0.14 * W, z(1.1)), scale=(0.085, 0.01, 0.09), rot=(0.12, 0, 0), bevel=0.008)
    if spec.get('suspenders'):
        sm = mat(f'susp_{i}', hexc(spec['suspenders']), 0.7)
        for sx in (-1, 1):
            b.box(sm, loc=(0.08 * sx, -0.125 * W, z(1.08)), scale=(0.012, 0.008, 0.2))
    if spec.get('scarf'):
        b.torus(mat(f'scarf_{i}', hexc(spec['scarf']), 0.95), loc=(0, 0, shoulder + 0.03), R=0.085, r=0.035, seg=14, ring=6)
        b.box(mat(f'scarf_{i}', hexc(spec['scarf'])), loc=(0.05, -0.1, z(1.15)), scale=(0.035, 0.015, 0.12), rot=(0.2, 0, 0.1))
    if top_style == 'parka':
        b.torus(mat(f'fur_{i}', hexc('#cbb89a'), 1.0), loc=(0, 0.04, shoulder + 0.05), R=0.12, r=0.04, seg=14, ring=6, scale=(1, 0.9, 1))
    # collo
    b.cyl(skin, loc=(0, 0, shoulder + 0.06), r1=0.05, r2=0.048, depth=0.1)
    body = b.object(f'body_{i}', parent=root, origin=(0, 0, 0))
    body.name = f'{i}_body'

    # ---- testa ----
    neck = shoulder + 0.09
    hc = neck + 0.15  # centro testa
    h = Part()
    h.sphere(skin, loc=(0, 0, hc), scale=(0.145, 0.14, 0.158), seg=18, rings=12)
    h.sphere(skin, loc=(0, -0.145, hc - 0.02), scale=(0.024, 0.028, 0.03), seg=10, rings=6)  # naso
    for sx in (-1, 1):
        h.sphere(skin, loc=(0.142 * sx, 0.005, hc - 0.005), scale=(0.02, 0.03, 0.04), seg=8, rings=6)
    hair_cap(h, hair_style, hair, hc)
    if spec.get('mustache'):
        h.sphere(mat(f'must_{i}', hexc(spec['mustache']), 0.9), loc=(0, -0.138, hc - 0.058), scale=(0.055, 0.02, 0.016), seg=10, rings=6)
    if spec.get('stubble'):
        h.sphere(mat(f'stub_{i}', hexc(spec['stubble']), 1.0), loc=(0, -0.02, hc - 0.07), scale=(0.135, 0.125, 0.1), seg=14, rings=8)
        h.sphere(skin, loc=(0, -0.03, hc - 0.04), scale=(0.137, 0.127, 0.08), seg=14, rings=8)
    hat = spec.get('hat')
    if hat:
        hat_part(h, hat, hc, i)
    if spec.get('glasses'):
        gm = mat(f'glass_{i}', hexc(spec['glasses']), 0.3, 0.3)
        for sx in (-1, 1):
            h.torus(gm, loc=(0.056 * sx, -0.148, hc + 0.012), R=0.036, r=0.005, rot=(math.pi / 2, 0, 0), seg=14, ring=4)
            h.box(gm, loc=(0.118 * sx, -0.07, hc + 0.015), scale=(0.004, 0.07, 0.004))
        h.box(gm, loc=(0, -0.15, hc + 0.018), scale=(0.02, 0.004, 0.004))
    head = h.object(f'{i}_head', parent=root, origin=(0, 0, neck))

    # occhi, sopracciglia, bocca
    for side, sx in (('L', 1), ('R', -1)):
        e = Part()
        e.sphere(white, loc=(0.056 * sx, -0.122, hc + 0.012), scale=(0.03, 0.016, 0.026), seg=10, rings=6)
        e.sphere(iris, loc=(0.056 * sx, -0.136, hc + 0.01), scale=(0.016, 0.006, 0.018), seg=10, rings=6)
        e.sphere(white, loc=(0.056 * sx + 0.006, -0.142, hc + 0.018), scale=(0.005, 0.002, 0.005), seg=6, rings=4)
        e.object(f'{i}_eye_{side}', parent=head, origin=(0.056 * sx, -0.13, hc + 0.012))
        br = Part()
        br.box(hair if hair_style not in ('bald',) else mat(f'brow_{i}', hexc(hair_hex)), loc=(0.058 * sx, -0.138, hc + 0.06), scale=(0.03, 0.007, 0.0075), bevel=0.003, smooth=True)
        br.object(f'{i}_brow_{side}', parent=head, origin=(0.058 * sx, -0.138, hc + 0.06))
    mo = Part()
    mo.torus(dark, loc=(0, -0.13, hc - 0.075), R=0.032, r=0.008, rot=(math.pi / 2, 0, 0), arc=0.5, seg=10, ring=5, scale=(1, 1, 0.8))
    mouth = mo.object(f'{i}_mouth', parent=head, origin=(0, -0.13, hc - 0.075))
    # l'arco va girato verso il basso per sorridere
    mouth.rotation_euler = (0, math.pi, 0)

    # ---- braccia ----
    sleeve = top if top_style not in ('vest', 'tank', 'tee') else (under if top_style == 'vest' else skin)
    if top_style == 'tee':
        sleeve = skin
    for side, sx in (('L', 1), ('R', -1)):
        sh = (0.2 * W * sx, 0, shoulder - 0.04)
        a = Part()
        if top_style == 'tee':
            a.cyl(top, loc=(sh[0] + 0.01 * sx, 0, sh[2] - 0.06), r1=0.05, r2=0.058, depth=0.13)
        a.cyl(sleeve, loc=(sh[0] + 0.012 * sx, 0, sh[2] - 0.14), r1=0.04, r2=0.05, depth=0.28, rot=(0, 0.08 * sx, 0))
        a.sphere(sleeve, loc=(sh[0] - 0.01 * sx, 0, sh[2] - 0.02), scale=(0.045, 0.05, 0.045), seg=10, rings=6)
        arm = a.object(f'{i}_arm_{side}', parent=root, origin=sh)
        el = (sh[0] + 0.02 * sx, 0, sh[2] - 0.28)
        f = Part()
        fore_m = sleeve if top_style not in ('tank', 'tee') else skin
        f.cyl(fore_m, loc=(el[0], 0, el[2] - 0.12), r1=0.034, r2=0.04, depth=0.25)
        f.sphere(skin, loc=(el[0], -0.005, el[2] - 0.275), scale=(0.04, 0.03, 0.05), seg=10, rings=6)
        if spec.get('sling') and side == 'L':
            f.box(mat(f'sling_{i}', hexc(spec['sling'])), loc=(el[0], -0.03, el[2] - 0.12), scale=(0.06, 0.05, 0.14), bevel=0.01)
        fore = f.object(f'{i}_fore_{side}', parent=arm, origin=el)
    return root


def hair_cap(h, style, m, hc):
    if style == 'bald':
        h.torus(m, loc=(0, 0.02, hc - 0.01), R=0.135, r=0.03, rot=(0.25, 0, math.pi), arc=0.55, seg=12, ring=5, scale=(1.03, 1, 1))
        return
    if style == 'buzz':
        h.sphere(m, loc=(0, 0.01, hc + 0.018), scale=(0.15, 0.145, 0.15), seg=16, rings=10)
        return
    # calotta base
    h.sphere(m, loc=(0, 0.03, hc + 0.035), scale=(0.155, 0.15, 0.148), seg=16, rings=10)
    if style == 'bob':
        h.sphere(m, loc=(0, 0.045, hc - 0.01), scale=(0.168, 0.155, 0.17), seg=16, rings=10)
        h.sphere(m, loc=(0.03, -0.095, hc + 0.1), scale=(0.11, 0.05, 0.045), rot=(0.5, 0, -0.25), seg=12, rings=6)
    elif style == 'bun':
        h.sphere(m, loc=(0, 0.1, hc + 0.13), scale=(0.075, 0.07, 0.07), seg=12, rings=8)
    elif style == 'long':
        h.box(m, loc=(0, 0.09, hc - 0.12), scale=(0.14, 0.05, 0.2), bevel=0.04, smooth=True)
        for sx in (-1, 1):
            h.box(m, loc=(0.13 * sx, 0.01, hc - 0.06), scale=(0.03, 0.09, 0.14), bevel=0.02, smooth=True)
    elif style == 'pony':
        h.sphere(m, loc=(0, 0.15, hc + 0.02), scale=(0.04, 0.05, 0.04))
        h.cyl(m, loc=(0, 0.19, hc - 0.07), r1=0.02, r2=0.045, depth=0.18, rot=(0.3, 0, 0))
    elif style in ('curly', 'messy'):
        import random
        rnd = random.Random(hash(style) & 0xffff)
        n = 16 if style == 'curly' else 10
        for k in range(n):
            a = 2 * math.pi * k / n
            r = 0.13
            h.sphere(m, loc=(r * math.cos(a) * 0.95, 0.02 + r * math.sin(a) * 0.9, hc + 0.07 + rnd.uniform(-0.03, 0.04)), scale=(0.055, 0.055, 0.05), seg=8, rings=6)
        h.sphere(m, loc=(0, 0.0, hc + 0.13), scale=(0.11, 0.11, 0.05), seg=10, rings=6)
    elif style == 'quiff':
        h.sphere(m, loc=(0, -0.06, hc + 0.15), scale=(0.09, 0.07, 0.05), rot=(0.4, 0, 0))
    elif style == 'side':
        h.box(m, loc=(0.03, -0.07, hc + 0.13), scale=(0.11, 0.05, 0.02), rot=(0.4, 0, -0.1), bevel=0.015, smooth=True)
    elif style == 'slick':
        h.sphere(m, loc=(0, 0.03, hc + 0.06), scale=(0.158, 0.16, 0.13))
    elif style == 'short':
        pass


def hat_part(h, hat, hc, i):
    style, hx = hat
    m = mat(f'hat_{i}', hexc(hx), 0.85)
    if style == 'dairy':
        h.cyl(m, loc=(0, 0.01, hc + 0.12), r1=0.15, r2=0.14, depth=0.08)
    elif style == 'flatcap':
        h.sphere(m, loc=(0, 0.01, hc + 0.1), scale=(0.16, 0.16, 0.06))
        h.box(m, loc=(0, -0.15, hc + 0.08), scale=(0.1, 0.05, 0.01), rot=(-0.2, 0, 0), bevel=0.01, smooth=True)
    elif style == 'cap':
        h.sphere(m, loc=(0, 0.01, hc + 0.08), scale=(0.155, 0.155, 0.1))
        h.box(m, loc=(0, -0.17, hc + 0.07), scale=(0.08, 0.07, 0.008), rot=(-0.15, 0, 0), bevel=0.005)
    elif style == 'straw':
        h.cyl(m, loc=(0, 0.01, hc + 0.1), r1=0.28, r2=0.27, depth=0.015)
        h.cyl(m, loc=(0, 0.01, hc + 0.15), r1=0.14, r2=0.12, depth=0.1)
        h.cyl(mat('hatband', hexc('#5a3a2a')), loc=(0, 0.01, hc + 0.115), r1=0.142, r2=0.142, depth=0.025)


def main():
    os.makedirs(OUT, exist_ok=True)
    groups = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv and len(sys.argv) > sys.argv.index('--') + 2 else list(CAST.keys())
    for g in groups:
        reset()
        roots = [build(spec) for spec in CAST[g]]
        # in fila, per l'anteprima
        for k, r in enumerate(roots):
            r.location.x = k * 0.8
        bpy.context.view_layer.update()
        path = os.path.abspath(os.path.join(OUT, f'people_{g}.glb'))
        for r in roots:
            r.location.x = 0
        export_glb(path)
        print('wrote', path, os.path.getsize(path))


main()
