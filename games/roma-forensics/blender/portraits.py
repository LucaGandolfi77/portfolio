"""Round portraits of the cast for lists and for the 2D fallback. ./bl.sh portraits.py [ids]"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import body, anims, people
MOOD = {'quaranta': dict(browUp=.3, smile=.1), 'primo': dict(smile=.7), 'fiore': dict(smile=.4, browUp=.5), 'malvisi': dict(browDown=.7, sad=.3), 'rovere': dict(smile=.6), 'colter': dict(smile=.8), 'banti': dict(browUp=.2), 'dino': dict(smile=.6, browDown=.3), 'vera': dict(smile=.4, blink=.25), 'santoro': dict(smile=.3, blink=.2)}
BG = ['#0f5a5e', '#a5402c', '#c98a24', '#4a5a3a', '#6a3a4c']
for n, i in enumerate(args() or people.IDS):
    sc = reset(); P = people.get(i); arm, b, f = body.person(dict(P, ao=18)); anims.apply(arm, 'idle', .5)
    for k in f.data.shape_keys.key_blocks[1:]: k.value = MOOD.get(i, {}).get(k.name, 0)
    arm.rotation_euler = (0, 0, math.radians(18 if n % 2 else -18)); hat = .05 if P.get('hat') else 0
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 92; c.location = (0, -1.28 - hat * 3, 1.635 + hat * .6); c.rotation_euler = (math.pi / 2 - .01, 0, 0)
    for loc, e, col in (((-3, -4, 4), 3.4, '#ffe2b8'), ((4, 2, 3), 3.0, '#8fc4d4'), ((2, -4, 1), .8, '#ffffff')):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e; l.data.color = rgb(col); l.data.angle = .3; sc.collection.objects.link(l); l.rotation_euler = Vector(loc).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = rgb(BG[n % 5]) + (1,); w.node_tree.nodes['Background'].inputs[1].default_value = .9; sc.world = w
    sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .3; sc.render.resolution_x = sc.render.resolution_y = 224
    p = os.path.join(TMP, 'tmp', 'por', i + '.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); os.makedirs(os.path.join(GAME, 'art', 'portraits'), exist_ok=True); os.system(f'cwebp -quiet -q 80 "{p}" -o "{os.path.join(GAME, "art", "portraits", i)}.webp"')
