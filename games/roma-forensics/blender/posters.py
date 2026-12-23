"""Key art and case posters: the real sets and cast, lit in colour, then pushed through a painterly filter. ./bl.sh posters.py [ids]"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rushes import *
import gear
def grade(contrast=1.0, size=9):
    sc = bpy.context.scene; ng = bpy.data.node_groups.new('paint', 'CompositorNodeTree'); ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); N, L = ng.nodes, ng.links
    r = N.new('CompositorNodeRLayers'); k = N.new('CompositorNodeKuwahara'); o = N.new('NodeGroupOutput')
    for n, v in (('Type', 'Anisotropic'), ('Size', size), ('Uniformity', 5), ('Sharpness', .8), ('Eccentricity', 1.2)):
        if n in k.inputs:
            try: k.inputs[n].default_value = v
            except Exception as e: print(n, e)
    L.new(r.outputs['Image'], k.inputs[0]); L.new(k.outputs[0], o.inputs[0]); sc.compositing_node_group = ng; sc.render.use_compositing = True
def shoot(name, w=900, h=1200, q=78):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = w, h; p = os.path.join(TMP, 'tmp', 'post', name + '.png'); sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    d = os.path.join(GAME, 'art', 'key.webp') if name == 'key' else os.path.join(GAME, 'art', 'posters', name + '.webp'); os.system(f'cwebp -quiet -q {q} -m 6 "{p}" -o "{d}"')
def glow(loc, power, color, r=.05):
    l = bpy.data.lights.new('g', 'POINT'); l.energy = power; l.color = rgb(color); l.shadow_soft_size = r; o = bpy.data.objects.new('g', l); bpy.context.scene.collection.objects.link(o); o.location = loc; return o
def lum(loc, s=1.25, power=6):
    gear.lumino(loc, s); e = mat('lumglow', '#ff4a2a', kind='flat', emit=5)
    lathe(e, [(0, .01), (.026 * s, .014 * s), (.028 * s, .06 * s), (0, .07 * s)], loc, 12); return glow((loc[0], loc[1] - .12, loc[2] + .1), power, '#ff5a30')

def key():
    sc = stage('foro', amb=('#7f9db4', .7)); s = sun(9, -62); s.data.color = rgb('#ffb060'); s.data.energy = 6
    a = who('alba', (.42, -2.9, .03), (.2, 6, 0), hair=('bob', '#3a261a'), haird='#22150e', glasses=None, top=('coat', '#c9a86a'), shirt='#efe6d4', bottom=('trousers', '#3a3a34'), beads=None, gloves=None, stockings=None, hem=None, scarf='#a3271f', hat=('fedora', '#5a4632')); pose(a, 'idle2', .5)
    q = who('quaranta', (-1.5, .2, .03), (0, -5, 0)); pose(q, 'listen', 1); p = who('primo', (1.5, .8, .03), (0, -5, 0)); pose(p, 'think', 1)
    lum((-.62, -4.2, .47), 1.7, 9); gear.crate((-.62, -4.15, 0), (.7, .45, .47), 8); cam((-.05, -7.2, 1.15), (.0, 1.5, 1.15), 58); sc.view_settings.exposure = .55; grade(); shoot('key', 960, 1500, 74)
def cuma():
    sc = stage('foro', amb=('#8aa6b8', .6)); s = sun(14, -30); s.data.color = rgb('#ffbe78'); s.data.energy = 7
    col = who('colter', (.62, .55, .03), (-1, .2, 0)); pose(col, 'stab', .24, browDown=1, open=.5); g = who('gino', (-.5, .35, .03), (1.0, -.5, 0), top=('tunic', '#e6dcc4'), tunic='#e6dcc4', bottom=('roman', '#e6dcc4'), sleeve='short'); pose(g, 'stop', .5, browUp=1, open=.6)
    held(col[0], 'handR', lambda g: (props.blade(g, -.31, .82, .1, .03, '#e8eef2'), props.hilt(g, '#3a2416')), (-.02, -.05, .165), (90, -90, 0), .36)
    cam((-.35, -1.35, 1.0), (.1, .9, 1.66), 58); sc.view_settings.exposure = .5; grade(); shoot('cuma')
P_ = {'key': key, 'cuma': cuma}
if __name__ == '__main__':
    for i in args() or P_: P_[i]()
