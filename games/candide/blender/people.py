"""blender -b --factory-startup -P people.py -- <out dir> [group]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from puppet import *
out = sys.argv[sys.argv.index('--') + 1]; only = sys.argv[sys.argv.index('--') + 2:]
G = {}
# The seven of the farm, as we see them in the garden and in the boxes.
G['cast'] = lambda: [
    person('candide', hair=('#d8a552', 'mop'), coat=('#8fa36b', '#66804f'), vest='#f0dfb8', legs='#c9a878', nose='button'),
    person('cunegonde', skin='#d79c74', hair=('#9b5a32', 'bun'), dress=('#c4574a', '#a8433c'), coat=('#c4574a', '#a8433c'), apron='#f3e8d2', hat=('kerchief', '#e9c98a', '#d9ab5c'), nose='short', age=1, stout=1.08, brow='#7d4526'),
    person('pangloss', skin='#e3b494', hair=('#ece4d6', 'wig'), coat=('#4d6b86', '#36506a'), vest='#c9824a', legs='#3a4454', nose='long', age=2, brow='#cfc4b2', extra=[spectacles, patch], shoe=INK),
    person('martin', skin='#cfa27e', hair=('#55505a', 'fringe'), coat=('#4a434e', '#322d38'), vest='#7d7468', legs='#3b3640', nose='hook', age=2, cheeks=None, brow='#3e3942', shoe='#2a2024', stock='#8f8a86', collar='#d9d2c4', stout=.92),
    person('cacambo', skin='#a86f49', hair=('#2b2024', 'short'), coat=('#d39a3a', '#b57d2a'), vest='#a63d34', legs='#5b7a78', nose='broad', hat=('tricorne', '#5a3a2c', '#d9b25c'), brow='#241a1c', cheeks='#b85f42', stout=.96),
    person('vieille', skin='#d3a07c', hair=('#d6cfc4', 'bun'), dress=('#5f7f88', '#476570'), coat=('#5f7f88', '#476570'), apron='#efe4cc', hat=('mob', '#f6eedd', '#a8b9ae'), nose='hook', age=2, stout=1.12, brow='#b9b0a4', hs=.94),
    person('paquette', skin='#e8b793', hair=('#5a3324', 'curls'), dress=('#7a8f4e', '#5f743b'), coat=('#e3b04e', '#c9923a'), nose='button', apron='#f3e8d2', brow='#4a2a1e'),
    person('giroflee', skin='#e6ae88', hair=('#a8703c', 'short'), coat=('#a9764a', '#8a5c38'), vest='#efe0c0', legs='#6f7f5a', nose='broad', stout=1.16, brow='#7a4c28', hat=('cap', '#6f8f94', '#54727a')),
]
G['ospiti'] = lambda: [
    person('turco', skin='#c08a62', hair=('#e8e2d6', 'crop'), robe=('#d8c08a', '#b99a5e'), coat=('#3f7a6e', '#2f6258'), vest='#a63d34', nose='hook', age=2, hat=('turban', '#f6efdf', '#3f7a6e'), beard='#efe8da', brow='#d9d2c4', collar=''),
    person('derviscio', skin='#b98560', hair=('#8a8078', 'crop'), robe=('#efe4cc', '#d3c3a0'), coat=('#efe4cc', '#d3c3a0'), vest='#7a5a3c', nose='short', age=2, hat=('dervish', '#b08a5e', '#8c6a44'), beard='#8a8078', brow='#6d645c', cheeks=None, collar=''),
]
G['vestfalia'] = lambda: [
    person('cune', skin='#efbf9c', hair=('#c07a3c', 'curls'), dress=('#e9a9a0', '#d98b84'), coat=('#d98b84', '#c9756f'), nose='button', brow='#9a5c2c', stout=1.06),
    person('maestro', skin='#e6b696', hair=('#f2ebde', 'wig'), coat=('#56789a', '#3c5a78'), vest='#d9914f', legs='#3a4454', nose='long', age=1, brow='#d8cebd', extra=[spectacles], shoe=INK),
    person('barone', skin='#e3a784', hair=('#efe8da', 'wig'), coat=('#a63d34', '#842c28'), vest='#e3c06a', legs='#efe3c8', nose='broad', age=1, stout=1.3, brow='#8a7f72', hat=('tricorne', '#2f2a33', '#e3c06a'), cheeks='#d0604c'),
]
G['olanda'] = lambda: [
    person('jacques', skin='#dfae8a', hair=('#8a6242', 'short'), coat=('#4f5a52', '#3a443d'), vest='#8a7a5c', legs='#4a4a48', nose='short', hat=('wide', '#3a3230', '#6a5a48'), beard='#8a6242', age=1, stout=1.12),
    person('oratore', skin='#dba987', hair=('#3a3034', 'fringe'), robe=('#322c36', '#242028'), coat=('#322c36', '#242028'), vest='#322c36', nose='hook', age=2, cheeks='#c0675a', hat=('wide', '#241f28', '#3a3340')),
    person('gueux', skin='#cfa184', hair=('#b9ae9e', 'crop'), coat=('#7d7060', '#5c5245'), vest='#8f8270', legs='#6a5e50', nose='button', age=2, cheeks=None, extra=[patch], stout=.86, collar='#a89a84', brow='#9a8f80'),
]
G['lisbona'] = lambda: [
    person('nonno', skin='#d6a27c', hair=('#e6dfd2', 'fringe'), coat=('#8a6a4c', '#6a4f38'), vest='#c9b48a', legs='#6b5a48', nose='broad', age=2, brow='#d6cdbd', hs=.96),
    person('bimba', skin='#d39c72', hair=('#3a2622', 'curls'), dress=('#c98a4a', '#a96d36'), coat=('#e6d3a8', '#cdb684'), nose='button', hs=.72, brow='#2f1e1a'),
    person('donna', skin='#c98f68', hair=('#2f2226', 'bun'), dress=('#6f5a7a', '#55445f'), coat=('#8a7496', '#6f5a7a'), nose='short', apron='#e6d9be', hat=('kerchief', '#c4574a', '#a8433c'), brow='#2a1d20'),
]
G['paraguay'] = lambda: [
    person('fratello', skin='#ecb794', hair=('#c98a48', 'short'), robe=('#2f2a33', '#221e26'), coat=('#2f2a33', '#221e26'), vest='#a63d34', nose='short', hat=('biretta', '#2a2530', '#a63d34'), brow='#8a5a2c', cheeks='#dd6f5a'),
    person('guarani1', skin='#a8683f', hair=('#1f181c', 'long'), robe=('#e9dcc0', '#d3c19a'), coat=('#e9dcc0', '#d3c19a'), vest='#b5523c', nose='broad', brow='#1f181c', collar='', cheeks='#b5593a'),
    person('guarani2', skin='#9c5f3a', hair=('#241b1e', 'crop'), coat=('#e3d3b0', '#c9b588'), vest='#c98a4a', legs='#d9c8a4', nose='short', brow='#1f181c', hat=('straw', '#dcb869', '#a8433c'), cheeks='#b0563a', collar=''),
]
G['eldorado'] = lambda: [
    person('re', skin='#a9683f', hair=('#2a1f22', 'long'), robe=('#e3b34a', '#c98f34'), coat=('#c4573f', '#a8432f'), vest='#3f8f86', nose='hook', age=1, hat=('feathers', '#e8c15a', '#3f9a8e'), brow='#1f181c', collar='#f0d58a'),
    person('bimbo1', skin='#b0713f', hair=('#261c1f', 'crop'), coat=('#e8bd55', '#d09a3a'), vest='#3f9a8e', legs='#e8bd55', nose='button', hs=.70, brow='#1f181c'),
    person('bimba2', skin='#a5663b', hair=('#261c1f', 'curls'), dress=('#e8bd55', '#d09a3a'), coat=('#3f9a8e', '#2f7a70'), nose='button', hs=.70, brow='#1f181c'),
]
G['surinam'] = lambda: [
    person('uomo', skin='#6b4230', hair=('#1c1518', 'crop'), coat=('#6b4230', '#6b4230'), vest='#6b4230', legs='#4f7391', stock='#6b4230', shoe='#6b4230', nose='broad', brow='#161013', cheeks=None, lips='#7d4238', eye='#1e1412', collar='', age=1, bare=True, without=('legL', 'handR')),
]
G['parigi'] = lambda: [
    person('marchesa', skin='#f2d2bd', hair=('#efe6da', 'bun'), dress=('#7f6fa0', '#63548a'), coat=('#a08fc0', '#7f6fa0'), nose='short', brow='#5a4a52', cheeks='#e0566a', stout=1.1, age=1),
    person('abate', skin='#ecc0a2', hair=('#e9e0d2', 'wig'), robe=('#3a3340', '#2a2530'), coat=('#3a3340', '#2a2530'), vest='#8f4a6a', nose='long', brow='#6a5a5a', cheeks='#e07a6a'),
    person('punt1', skin='#e6b99c', hair=('#e6ddce', 'wig'), coat=('#b8733f', '#96592e'), vest='#f0e0bc', legs='#7a5a44', nose='hook', age=1, brow='#a89a88'),
    person('punt2', skin='#efc7ac', hair=('#c9b8a0', 'curls'), dress=('#5f9a8a', '#477a6c'), coat=('#5f9a8a', '#477a6c'), nose='button', brow='#8a745a', cheeks='#e0606a'),
]
G['venezia'] = lambda: [
    person('achmet', skin='#c08a62', hair=('#3a2c28', 'crop'), robe=('#a63d34', '#842c28'), coat=('#e3b34a', '#c4903a'), vest='#3f7a6e', nose='hook', age=2, hat=('turban', '#f6efdf', '#a63d34'), beard='#cfc6b6', extra=[mask('#f3ead8')], collar=''),
    person('ivan', skin='#efc4a6', hair=('#d9b26a', 'long'), coat=('#5f8a7a', '#456a5c'), vest='#e9d9b0', legs='#4a5a52', nose='button', hat=('cap', '#7a4a32', '#e9dcc4'), extra=[mask('#c9a24a')]),
    person('carlo', skin='#ecbd9e', hair=('#c9773c', 'wig'), coat=('#3f5f8a', '#2e4768'), vest='#b8433c', legs='#e6dabf', nose='short', hat=('tricorne', '#2a2530', '#f0ead8'), extra=[mask('#2a2530')]),
    person('polacco1', skin='#e3ac88', hair=('#f0e8da', 'wig'), coat=('#7f3f5a', '#622f45'), vest='#e3c06a', legs='#5a3a48', nose='broad', stout=1.24, extra=[mask('#d9c8a8')], cheeks='#d0604c'),
    person('polacco2', skin='#dfa985', hair=('#b9ae9e', 'fringe'), coat=('#c98a3a', '#a86e2a'), vest='#5f7a4e', legs='#6a4a34', nose='broad', age=2, stout=1.14, extra=[mask('#7a9a94')], hat=('cap', '#5f3a2c', '#c9a878')),
    person('teodoro', skin='#d6a27e', hair=('#4a3a34', 'mop'), coat=('#8a8074', '#6d645a'), vest='#a89a86', legs='#7a7064', nose='long', age=1, stout=.88, extra=[mask('#b9b0a0')], collar='#c9bfae'),
    person('monaco', skin='#edb592', hair=('#a8703c', 'fringe'), robe=('#efe6d2', '#d6c9ac'), coat=('#efe6d2', '#d6c9ac'), vest='#6a5240', nose='broad', stout=1.2, brow='#7a4c28', cheeks='#df6a58'),
    person('paq', skin='#ecbd9c', hair=('#5a3324', 'curls'), dress=('#b8597a', '#96455f'), coat=('#e3b04e', '#c9923a'), nose='button', brow='#4a2a1e', cheeks='#e05f62'),
]
for g, f in G.items():
    if only and g not in only: continue
    reset(); N = f(); names = [n[0]['name'] for n in N]
    # each one is shaded alone, so their pieces do not darken each other: far apart while the light is measured
    allN = []
    for j, n in enumerate(N):
        d = Matrix.Translation((j * 4, 0, 0)); 
        for q in n:
            for o in flat(q['parts']): o.matrix_world = d @ o.matrix_world
            q['pivot'] = q['pivot'] + Vector((j * 4, 0, 0))
        n[0]['pivot'] = Vector((0, 0, 0)) + Vector((j * 4, 0, 0))
        allN += n
    export(os.path.join(out, f'g_{g}.bin'), allN, rays=18, reach=.45, strength=.7, zero=True)
    if '--blend' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, '..', 'tmp', g + '.blend'))
