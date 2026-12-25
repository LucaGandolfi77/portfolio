"""The places of After Dusk, once and for all: rooms, props, colliders, lights, spots.

Pure Python. `python3 blender/layout.py` writes src/zones/<zone>.json for the rules and the renderer;
build.py imports the same Zone objects and models them. Metres, x east, z south, y up.
"""
import json, math, os, random

# footprint of a prop: width (x), depth (z), height; None = no collider
FOOT = {
    'sofa': (2.1, .9, .8), 'armchair': (.9, .9, .9), 'tv': (1.1, .5, 1.1), 'coffee': (1.1, .55, .42), 'rug': None,
    'bookcase': (1.2, .34, 2.1), 'floorlamp': (.36, .36, 1.6), 'sideboard': (1.3, .42, .85), 'landline': None, 'mirror': None,
    'coatrack': (.4, .4, 1.8), 'counter': (.6, .62, .9), 'sinkunit': (1.2, .62, .9), 'stove': (.6, .62, .9), 'fridge': (.66, .66, 1.75),
    'cupboard': None, 'table': (1.3, .85, .76), 'chair': (.44, .46, .9), 'pendant': None, 'bed': (1.5, 2.05, .6), 'nightstand': (.46, .4, .55),
    'wardrobe': (1.4, .6, 2.1), 'bath': (.75, 1.7, .6), 'toilet': (.4, .65, .8), 'basin': (.55, .45, .85), 'radiator': None, 'picture': None,
    'clock': None, 'box': (.5, .4, .4), 'desk': (1.4, .7, .76), 'typewriter': None, 'desklamp': None, 'bedlamp': None, 'curtain': None,
    'window': None, 'frame': None, 'skirting': None, 'vase': None, 'books': None, 'grandclock': (.5, .32, 2.1), 'shelfclocks': (1.4, .3, 1.5),
    'cabinetdisplay': (1.1, .4, 1.9), 'stoolcat': None, 'fusebox': None, 'ceilinglight': None, 'kettle': None, 'plant': (.36, .36, 1.1),
    # street
    'streetlamp': (.22, .22, 5), 'car': (1.8, 4.2, 1.35), 'van': (1.95, 4.9, 2.1), 'hedge': None, 'fence': None, 'facade': None, 'tree': (.5, .5, 5), 'bin': (.6, .7, 1.1),
    'vending': (2.6, 1.0, 2.3), 'bench': (1.6, .5, .5), 'postbox': (.45, .4, 1.3), 'pole': (.26, .26, 7), 'booth': (1.0, 1.0, 2.4), 'wires': None, 'porch': None,
    'gatepost': (.3, .3, 1.3), 'drain': None, 'sign': None, 'lowwall': None,
    # woods
    'trunk': None, 'fern': None, 'rock': (1.0, .8, .7), 'log': (2.6, .5, .5), 'shrine': (.7, .6, 1.9), 'transformer': (2.4, 1.6, 2.2), 'breaker': (.8, .4, 1.7),
    'meshfence': None, 'flood': (.25, .25, 5), 'shed': (3, 2.4, 2.4), 'pylon': (1.4, 1.4, 14), 'marker': None,
    # exchange
    'rack': (2.6, .5, 2.4), 'switchboard': (1.9, .75, 1.7), 'stool': (.4, .4, .7), 'cabinet': (.5, .62, 1.35), 'tube': None, 'cabletray': None, 'reception': (2.6, .7, 1.1),
    'batteries': (1.8, .6, 1.1), 'logdesk': (1.6, .8, .76),
}
TALL = 1.35  # taller than this blocks sight


class Zone:
    def __init__(s, id, **env):
        s.id, s.env = id, env
        s.boxes, s.circles, s.doors, s.lights, s.chunks, s.spots, s.rooms, s.spawns, s.signal, s.windows, s.hides = [], [], [], [], [], {}, [], {}, [], [], []
        s.geo = []          # (chunk, op, args) for Blender
        s.cur = None
        s.R = random.Random(id)

    # -- structure
    def chunk(s, name, *groups):
        s.cur = name
        s.chunks.append({'name': name, 'groups': list(groups)})

    def add(s, op, **a): s.geo.append((s.cur, op, a))

    def solid(s, x0, z0, x1, z1, h=3.0):
        s.boxes.append([round(min(x0, x1), 3), round(min(z0, z1), 3), round(max(x0, x1), 3), round(max(z0, z1), 3), h])

    def room(s, id, x0, z0, x1, z1, wall, floor, ceil='plaster', h=2.75, step='wood', openings=(), wt=(1, 1, 1), ft=(1, 1, 1), ct=(.9, .9, .88), dado=None, verb='room', solid=True):
        """openings: (side, a, b, y0, y1) with side in n s e w; a..b along the wall."""
        s.rooms.append({'id': id, 'b': [x0, z0, x1, z1], 'step': step, 'verb': verb})
        s.add('floor', x0=x0, z0=z0, x1=x1, z1=z1, y=0, mat=floor, tint=ft)
        if ceil: s.add('ceil', x0=x0, z0=z0, x1=x1, z1=z1, y=h, mat=ceil, tint=ct)
        T = .15
        for side in 'nsew':
            ops = sorted([o[1:] for o in openings if o[0] == side])
            a0, a1 = (x0, x1) if side in 'ns' else (z0, z1)
            at = {'n': z0, 's': z1, 'w': x0, 'e': x1}[side]
            s.add('wall', side=side, at=at, a0=a0, a1=a1, h=h, ops=ops, mat=wall, tint=wt, dado=dado)
            if not solid: continue
            cuts, cur = [], a0 - T
            for o in ops:
                if o[2] > .05: continue
                cuts.append((cur, o[0])); cur = o[1]
            cuts.append((cur, a1 + T))
            for (p, q) in cuts:
                if q - p < .02: continue
                if side == 'n': s.solid(p, z0 - T, q, z0, h)
                if side == 's': s.solid(p, z1, q, z1 + T, h)
                if side == 'w': s.solid(x0 - T, p, x0, q, h)
                if side == 'e': s.solid(x1, p, x1 + T, q, h)

    def p(me, kind, x, z, rot=0, y=0.0, col=True, **o):
        me.add('prop', kind=kind, x=x, y=y, z=z, rot=rot, o=o)
        f = FOOT[kind]
        if f and col:
            w, d, h = f
            if o.get('w'): w = o['w']
            if rot % 180 == 90: w, d = d, w
            me.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h)

    def light(s, id, x, y, z, rgb, power, radius, kind, **o):
        s.lights.append({'id': id, 'p': [x, y, z], 'rgb': rgb, 'power': power, 'r': radius, 'kind': kind, **o})

    def door(s, id, x, z, axis, w=.9, model='door', swing=1, room=None, h=2.1):
        """x,z = hinge corner; axis 'x' or 'z' = direction the closed leaf runs."""
        s.doors.append({'id': id, 'p': [x, z], 'axis': axis, 'w': w, 'model': model, 'swing': swing})

    def spot(s, id, x, y, z, r=1.6): s.spots[id] = [round(x, 3), round(y, 3), round(z, 3), r]
    def spawn(s, id, x, z, yaw): s.spawns[id] = [x, z, yaw]
    def hide(s, id, x, z, yaw): s.hides.append({'id': id, 'p': [x, z], 'yaw': yaw})

    def data(s):
        return {'id': s.id, 'env': s.env, 'boxes': s.boxes, 'circles': s.circles, 'doors': s.doors, 'lights': s.lights, 'chunks': s.chunks,
                'spots': s.spots, 'rooms': s.rooms, 'spawns': s.spawns, 'signal': s.signal, 'windows': s.windows, 'hides': s.hides}


WARM, TUNG, COOL, SODIUM, MERC, TVB = [1, .72, .42], [1, .62, .3], [.62, .78, 1], [1, .58, .22], [.72, .95, .88], [.5, .68, 1]


def interior_common(z, frames, windows):
    for (x, zz, rot, w) in frames: z.p('frame', x, zz, rot, w=w)
    for (x, y, zz, rot, w, h) in windows: z.windows.append([x, y, zz, rot, w, h]); z.p('window', x, zz, rot, y=y, w=w, h=h)


def house():
    z = Zone('house', outdoor=False, fog=.018, fogc=[.016, .019, .028], amb=[.10, .14, .22], verb='room', bed='house')
    WP = 'paper1'
    z.chunk('hall', 'hall', 'living', 'door')
    z.room('hall', -1, 0, 1, 12, WP, 'parquet', step='wood', dado='wood', wt=(.86, .92, .80), ft=(.8, .72, .62),
           openings=[('w', 9.0, 9.9, 0, 2.1), ('w', 3.5, 4.4, 0, 2.1), ('e', 9.6, 10.5, 0, 2.1), ('e', 5.7, 6.5, 0, 2.1), ('e', 2.0, 2.9, 0, 2.1), ('s', -.5, .5, 0, 2.15), ('n', -.45, .45, 0, 2.1)])
    z.p('rug', 0, 6.6, 90, w=5.6, d=.9, y=.004, pal=1)
    z.p('sideboard', -.72, 6.9, 90, w=1.3)
    z.p('landline', -.7, 6.75, 90, y=.85)
    pass
    z.p('ceilinglight', 0, 7.6, y=2.75)
    z.p('ceilinglight', 0, 2.2, y=2.75, e=0)
    for (zz, side, i) in [(8.2, 1, 0), (7.6, 1, 1), (4.0, 1, 2), (7.9, -1, 3), (1.4, -1, 4), (11.0, -1, 5)]:
        z.p('picture', .985 * side, zz, -90 * side, y=1.62, i=i)
    z.p('box', .72, 7.4); z.p('box', .74, 7.42, 8, y=.4, col=False)
    z.p('radiator', .93, 4.9, -90, y=.1)
    # the wall that is not always a wall (n opening) is a dynamic panel
    z.chunk('living', 'living', 'tv', 'hall')
    z.room('living', -6.2, 6.5, -1.15, 12, 'paper2', 'parquet', step='wood', wt=(.95, .82, .70), ft=(.78, .66, .54),
           openings=[('e', 9.0, 9.9, 0, 2.1), ('n', -4.6, -3.2, 0, 2.2), ('s', -4.6, -2.8, .8, 2.2), ('w', 8.4, 10.2, .8, 2.2)])
    z.p('sofa', -3.4, 9.1, 180, pal=0); z.p('armchair', -5.3, 9.0, 90); z.p('coffee', -3.4, 10.2)
    z.p('rug', -3.5, 10.1, 0, w=2.8, d=1.9, y=.004, pal=0)
    z.p('tv', -3.5, 11.65, 180); z.p('floorlamp', -1.65, 11.5); z.p('bookcase', -1.36, 7.4, -90); z.p('bookcase', -5.6, 6.72, 0, w=1.0)
    z.p('box', -2.3, 6.9, 12); z.p('box', -2.8, 6.85, -6); z.p('box', -2.5, 6.88, 3, y=.4, col=False)
    z.p('picture', -1.165, 10.9, -90, y=1.6, i=6); z.p('picture', -2.1, 6.515, 0, y=1.6, i=7)
    z.p('ceilinglight', -3.6, 9.3, y=2.75); z.p('radiator', -6.12, 9.3, 90, y=.1); z.p('plant', -5.85, 11.6)
    z.chunk('kitchen', 'kitchen', 'hood', 'living')
    z.room('kitchen', -6.2, 1.5, -1.15, 6.35, 'plaster', 'checker', step='tile', wt=(.78, .84, .74), dado='bathtile',
           openings=[('e', 3.5, 4.4, 0, 2.1), ('s', -4.6, -3.2, 0, 2.2), ('w', 3.2, 4.6, 1.05, 2.2)])
    z.p('sinkunit', -5.88, 3.9, 90); z.p('counter', -5.88, 3.0, 90); z.p('stove', -5.88, 2.4, 90); z.p('counter', -5.88, 1.82, 90); z.p('counter', -5.88, 4.8, 90)
    z.p('fridge', -5.86, 5.95, 90); z.p('cupboard', -6.03, 2.4, 90, y=1.45, w=1.7); z.p('cupboard', -6.03, 5.0, 90, y=1.45, w=.7)
    z.p('table', -3.2, 3.6); z.p('chair', -3.2, 2.9, 0); z.p('chair', -3.6, 4.35, 180); z.p('chair', -2.3, 3.6, -100, col=False)
    z.p('pendant', -3.2, 3.6, y=2.75); z.p('kettle', -5.85, 2.4, 40, y=.91); z.p('clock', -1.165, 5.3, -90, y=2.0); z.p('vase', -3.3, 3.55, y=.76)
    z.p('sideboard', -2.6, 1.76, 0, w=1.3); z.p('box', -2.7, 1.76, 0, y=.85, col=False); z.p('fusebox', -1.17, 2.5, -90, y=1.45)
    z.chunk('bedroom', 'bedroom', 'bedside', 'hall')
    z.room('bedroom', 1.15, 7.5, 6.2, 12, 'paper3', 'parquet', step='wood', wt=(.80, .86, .95), ft=(.8, .7, .6),
           openings=[('w', 9.6, 10.5, 0, 2.1), ('n', 2.2, 3.0, 0, 2.1), ('s', 2.8, 4.6, .8, 2.2), ('e', 9.0, 10.4, .8, 2.2)])
    z.p('bed', 5.35, 8.7, 0, w=1.5, d=2.05); z.p('nightstand', 4.35, 7.78); z.p('bedlamp', 4.35, 7.76, y=.55); z.p('wardrobe', 1.5, 8.3, 90, w=1.4)
    z.p('rug', 3.3, 9.7, 0, w=1.9, d=1.4, y=.004, pal=2); z.p('desk', 5.3, 11.6, 180); z.p('chair', 5.2, 10.95, 10); z.p('ceilinglight', 3.6, 9.8, y=2.75)
    z.p('picture', 1.165, 11.3, 90, y=1.6, i=8); z.p('box', 1.55, 11.7, 4); z.p('radiator', 3.7, 11.92, 180, y=.1)
    z.chunk('bath', 'bath', 'bedroom', 'hall')
    z.room('bath', 1.15, 4.8, 4.2, 7.35, 'bathtile', 'tile', step='tile', verb='tile', wt=(.80, .92, .90), openings=[('w', 5.7, 6.5, 0, 2.1), ('s', 2.2, 3.0, 0, 2.1)])
    z.p('bath', 3.8, 5.75, 0); z.p('toilet', 2.9, 5.15, 0); z.p('basin', 1.9, 5.05, 0); z.p('mirror', 1.9, 4.815, 0, y=1.55, w=.6, h=.8); z.p('ceilinglight', 2.4, 6.0, y=2.75)
    z.p('curtain', 3.42, 5.75, 90, y=0, w=1.6, h=2.0, gather=.6)
    z.chunk('study', 'study', 'desk', 'hall')
    z.room('study', 1.15, 0, 6.2, 4.65, 'paper2', 'parquet', step='wood', wt=(.62, .72, .62), ft=(.6, .5, .42), openings=[('w', 2.0, 2.9, 0, 2.1), ('e', 1.4, 2.8, .8, 2.2)])
    z.p('desk', 5.75, 2.1, 90); z.p('chair', 5.05, 2.1, 90); z.p('desklamp', 5.9, 1.65, 200, y=.76); z.p('typewriter', 5.7, 2.2, -90, y=.76)
    z.p('bookcase', 2.6, .2, 0); z.p('bookcase', 3.9, .2, 0); z.p('bookcase', 5.2, .2, 0); z.p('switchboard', 3.0, 4.2, 180); z.p('stool', 3.0, 3.5)
    z.p('armchair', 1.75, 4.05, 180); z.p('rug', 3.6, 2.2, 0, w=2.4, d=1.7, y=.004, pal=1); z.p('ceilinglight', 3.6, 2.3, y=2.75); z.p('box', 4.9, 4.3, 0); z.p('box', 5.5, 4.32, 9)
    # the corridor behind the wall
    z.chunk('beyond', 'beyond', 'hall', 'far')
    z.room('beyond', -1, -16, 1, -.15, WP, 'parquet', step='wood', dado='wood', wt=(.62, .60, .50), ft=(.55, .46, .4), openings=[('s', -.45, .45, 0, 2.1), ('n', -.45, .45, 0, 2.1)], verb='long')
    for (zz, side, i) in [(-3, 1, 0), (-3.6, 1, 1), (-6.6, 1, 2), (-2.8, -1, 3), (-9.2, -1, 4), (-12, 1, 5), (-13.5, -1, 0)]: z.p('picture', .985 * side, zz, -90 * side, y=1.62, i=i, tilt=(i - 2) * 3)
    z.p('ceilinglight', 0, -6, y=2.75); z.p('ceilinglight', 0, -14, y=2.75, e=3); z.p('rug', 0, -5.6, 90, w=5.6, d=.9, y=.004, pal=1)
    # outside the windows
    z.chunk('yard', 'yardlamp')
    z.add('floor', x0=-14, z0=12.2, x1=14, z1=24, y=-.12, mat='grass', tint=(.7, .8, .7)); z.add('floor', x0=-14, z0=-6, x1=-6.45, z1=12.2, y=-.12, mat='grass', tint=(.7, .8, .7)); z.add('floor', x0=6.45, z0=-6, x1=14, z1=12.2, y=-.12, mat='grass', tint=(.7, .8, .7))
    z.p('hedge', 0, 21, 0, w=26); z.p('hedge', -12.5, 6, 90, w=26); z.p('hedge', 12.5, 6, 90, w=26); z.p('tree', -9.5, 15, 0, col=False, s=1); z.p('tree', 10, 9.2, 0, col=False, s=2)
    interior_common(z, [(-1.075, 9.45, 90, .9), (-1.075, 3.95, 90, .9), (1.075, 10.05, 90, .9), (1.075, 6.1, 90, .8), (1.075, 2.45, 90, .9), (2.6, 7.425, 0, .8), (0, 12.075, 0, 1.0), (0, -.075, 0, .9)],
                    [(-3.7, .8, 12.07, 0, 1.8, 1.4), (-6.27, .8, 9.3, 90, 1.8, 1.4), (-6.27, 1.05, 3.9, 90, 1.4, 1.15), (3.7, .8, 12.07, 0, 1.8, 1.4), (6.27, .8, 9.7, 90, 1.4, 1.4), (6.27, .8, 2.1, 90, 1.4, 1.4)])
    z.solid(-1.2, -16.3, 1.2, -16)
    z.solid(-.5, 12.15, .5, 12.4)
    L = z.light
    L('hall', 0, 2.55, 7.6, WARM, 60, 6.5, 'bulb', switch='sw_hall')
    L('living', -3.6, 2.55, 9.3, WARM, 62, 5.0, 'bulb', switch='sw_living'); L('tv', -3.5, .85, 11.2, TVB, 14, 3.0, 'tv', switch='tv')
    L('kitchen', -3.2, 1.75, 3.6, TUNG, 48, 4.4, 'bulb', switch='sw_kitchen'); L('hood', -5.7, 1.45, 2.4, WARM, 8, 1.8, 'bulb', switch='sw_hood')
    L('bedroom', 3.6, 2.55, 9.8, WARM, 52, 4.8, 'bulb', switch='sw_bedroom'); L('bedside', 4.35, .95, 7.85, TUNG, 14, 2.6, 'bulb', switch='sw_bedside')
    L('bath', 2.4, 2.55, 6.0, COOL, 42, 3.4, 'tube', switch='sw_bath'); L('study', 3.6, 2.55, 2.3, WARM, 40, 4.6, 'bulb', switch='sw_study'); L('desk', 5.7, 1.2, 1.75, TUNG, 14, 2.6, 'bulb', switch='sw_desk')
    L('beyond', 0, 2.55, -6, TUNG, 34, 4.5, 'bulb'); L('far', 0, 2.55, -14, COOL, 26, 3.2, 'bulb'); L('door', 0, 2.3, 13.2, SODIUM, 40, 3, 'bulb'); L('yardlamp', 6, 4.6, 19, SODIUM, 420, 9, 'street')
    z.door('d_living', -1.075, 9.0, 'z', .9, swing=-1); z.door('d_kitchen', -1.075, 3.5, 'z', .9, swing=-1); z.door('d_bedroom', 1.075, 9.6, 'z', .9, swing=1)
    z.door('d_bath', 1.075, 5.7, 'z', .8, swing=1); z.door('d_study', 1.075, 2.0, 'z', .9, swing=1); z.door('d_ensuite', 2.2, 7.425, 'x', .8, swing=1)
    z.door('d_front', -.5, 12.075, 'x', 1.0, model='frontdoor', swing=1); z.door('d_beyond', -.45, -.075, 'x', .9, swing=1); z.door('d_far', -.45, -16.0, 'x', .9, swing=1)
    S = z.spot
    S('exit', 0, 1.1, 11.95, 1.7); S('landline', -.7, 1.0, 6.75, 1.7); S('coat', .72, 1.4, 11.4); S('mirror', 1.9, 1.5, 4.9)
    S('sw_hall', .95, 1.25, 11.0, 1.5); S('sw_living', -1.2, 1.25, 8.75, 1.5); S('sw_kitchen', -1.2, 1.25, 4.65, 1.5); S('sw_bedroom', 1.2, 1.25, 9.35, 1.5); S('sw_bath', 1.2, 1.25, 6.72, 1.4); S('sw_study', 1.2, 1.25, 3.1, 1.5)
    S('sw_bedside', 4.35, .8, 7.8, 1.5); S('sw_desk', 5.85, 1.0, 1.65, 1.5); S('tv', -3.5, .8, 11.45, 1.7); S('sw_hood', -5.8, 1.4, 2.4, 1.6)
    S('cur_living_s', -3.7, 1.4, 11.95, 1.8); S('cur_living_w', -6.1, 1.4, 9.3, 1.8); S('cur_kitchen', -6.0, 1.6, 3.9, 1.8); S('cur_bedroom_s', 3.7, 1.4, 11.95, 1.8); S('cur_bedroom_e', 6.1, 1.4, 9.7, 1.8); S('cur_study', 6.1, 1.4, 2.4, 1.8)
    S('fusebox', -1.22, 1.6, 2.5, 1.6); S('kettle', -5.8, 1.05, 2.4, 1.7); S('fridge', -5.6, 1.4, 5.95, 1.7); S('kitchentable', -3.2, .85, 3.6, 1.8); S('sideboard', -2.6, .95, 1.8, 1.7); S('hallboard', -.7, .95, 7.25, 1.6)
    S('bed', 5.2, .7, 9.0, 2.0); S('desk_b', 5.3, .85, 11.5, 1.7); S('nightstand', 4.35, .62, 7.8, 1.5); S('wardrobe', 1.6, 1.3, 8.3, 1.7); S('basin', 1.9, .95, 5.1, 1.6); S('bathedge', 3.7, .6, 6.3, 1.6)
    S('study_desk', 5.7, .85, 2.3, 1.7); S('board', 3.0, 1.0, 3.9, 1.8); S('study_shelf', 3.9, 1.4, .4, 1.8); S('armchair', -5.3, .7, 9.0, 1.7); S('coffee', -3.4, .5, 10.2, 1.8); S('books', -1.5, 1.2, 7.4, 1.6); S('boxes', -2.5, .7, 6.95, 1.6)
    S('beyond_mid', 0, 1.1, -8, 1.8); S('beyond_end', 0, 1.1, -15.9, 1.7); S('halldoor', 0, 1.1, 0, 1.7)
    z.spawn('start', -3.4, 8.3, 0); z.spawn('door', 0, 11.2, 0); z.spawn('hall', 0, 7.2, 0); z.spawn('bed', 4.0, 9.4, 90); z.spawn('kitchen', -2.1, 4.8, 45); z.spawn('beyond', 0, -1.2, 0); z.spawn('hallend', 0, 1.2, 180)
    z.hide('wardrobe', 1.6, 8.3, 90); z.hide('bathcurtain', 3.85, 6.1, 90)
    z.signal = [[-.7, 6.8, 2.2, .3], [3.8, 11, 3.0, 1.0], [-3.5, 11, 2.6, .8], [-5, 3, 2.4, .55], [2.5, 6, 2, .15], [4, 2, 3, .35], [0, -8, 9, .2]]
    z.env['signal'] = .45
    return z


def street():
    z = Zone('street', outdoor=True, fog=.034, fogc=[.030, .037, .052], amb=[.17, .23, .36], verb='street', bed='street', signal=.4)
    L = z.light
    lamps = [(6, -4.7, 1), (18, 4.7, -1), (30, -4.7, 1), (42, 4.7, -1), (54, -4.7, 1), (66, 4.7, -1), (78, -4.7, 1)]
    for i, (x, zz, s) in enumerate(lamps): L(f'lamp{i}', x, 4.75, zz + s * 1.15, SODIUM if i != 4 else MERC, 620, 5.6, 'street')
    L('kiosk', 80.2, 2.0, -5.4, [.6, 1, .8], 60, 3.4, 'neon'); L('porch0', 2, 2.35, -7.2, WARM, 46, 3.2, 'bulb'); L('porch1', 35, 2.35, -7.2, WARM, 40, 3.0, 'bulb'); L('boothl', 47.6, 2.15, 5.55, COOL, 26, 2.2, 'neon')
    near = lambda x: [f'lamp{i}' for i, _ in sorted(enumerate(lamps), key=lambda q: abs(q[1][0] - x))]
    seg = 12
    for k in range(7):
        x0, x1 = k * seg, (k + 1) * seg
        g = near(x0 + 6)[:2] + [{0: 'porch0', 2: 'porch1', 3: 'boothl', 6: 'kiosk'}.get(k, near(x0 + 6)[2])]
        z.chunk(f's{k}', *g)
        z.add('floor', x0=x0, z0=-3.6, x1=x1, z1=3.6, y=0, mat='asphalt', tint=(.8, .82, .88), wet=1)
        for a, b in ((-6, -3.6), (3.6, 6)):
            z.add('floor', x0=x0, z0=a, x1=x1, z1=b, y=.0, mat='paving', tint=(.82, .82, .84), wet=1)
        z.add('kerb', x0=x0, x1=x1, z=-3.6); z.add('kerb', x0=x0, x1=x1, z=3.6)
        z.add('floor', x0=x0, z0=-9, x1=x1, z1=-6, y=0, mat='grass', tint=(.8, .85, .75)); z.add('floor', x0=x0, z0=6, x1=x1, z1=16, y=0, mat='grass', tint=(.75, .85, .75))
        style = [0, 1, 2, 3, 1, 0, 2][k]
        z.p('facade', x0 + 6, -9, 0, w=11.6, style=style, seed=k, lit=(k in (4,)))
        z.p('lowwall' if k % 2 else 'fence', x0 + (6 if k not in (0, 2) else 7.6), -6.1, 0, w=11.6 if k not in (0, 2) else 8.4)
        if k not in (5,): z.p('hedge', x0 + 6, 7.0, 0, w=12.2, h=1.7 + (k % 3) * .3)
        for i, (x, zz, s) in enumerate(lamps):
            if x0 <= x < x1: z.p('streetlamp', x, zz, 90 if s > 0 else -90)
        if k % 2 == 0: z.p('pole', x0 + 10.5, 6.35, 0); z.p('wires', x0 + 10.5, 6.35, 0, y=6.6, w=24 if k < 6 else 6)
        z.p('drain', x0 + 4, 3.35, 0, y=.006)
        z.R.seed(k)
        if k in (1, 3, 5): z.p('tree', x0 + 3, 10 + z.R.random() * 2, 0, s=k)
        if k in (0, 2, 4, 6): z.p('tree', x0 + 8.5, 11 + z.R.random() * 2, 0, s=k)
    z.cur = 's0'; z.p('porch', 2, -7.6, 0); z.p('gatepost', 1.0, -6.1); z.p('gatepost', 3.0, -6.1); z.p('bin', 4.0, -5.4, 0); z.p('car', 9.5, -2.55, 90, w=1.8, pal=0)
    z.cur = 's1'; z.p('car', 21.2, 2.6, 90, pal=1); z.p('bench', 14, -5.4, 0); z.p('bin', 23.2, -5.4)
    z.cur = 's2'; z.p('porch', 35, -7.6, 0); z.p('gatepost', 34.0, -6.1); z.p('gatepost', 36.0, -6.1); z.p('van', 26.5, -2.45, 90, pal=2); z.p('postbox', 32.2, -5.4)
    z.cur = 's3'; z.p('booth', 47.6, 5.4, 180); z.p('car', 38.5, -2.55, 90, pal=3)
    z.cur = 's4'; z.p('car', 58.8, 2.6, 90, pal=0); z.p('bin', 50.4, -5.4); z.p('bench', 53, 5.4, 180)
    z.cur = 's5'; z.p('sign', 64.6, 5.6, 180, kind2='exchange'); z.p('van', 70.4, -2.45, 90, pal=1); z.p('hedge', 62, 7.0, 0, w=4.2, h=2); z.p('hedge', 70.6, 7.0, 0, w=3, h=2); z.p('gatepost', 64.4, 6.4); z.p('gatepost', 68.8, 6.4)
    z.cur = 's6'; z.p('vending', 80.2, -6.0, 0); z.p('car', 74.2, 2.6, 90, pal=2); z.p('sign', 82.6, 5.6, 180, kind2='woods')
    # edges
    z.solid(0, -9.2, 84, -8.6); z.solid(4.1, -6.4, 33.9, -5.9, 1.2); z.solid(36.1, -6.4, 84, -5.9, 1.2); z.solid(0, -6.4, .9, -5.9, 1.2)
    z.solid(3.1, -9, 3.3, -6); z.solid(.7, -9, .9, -6); z.solid(33.7, -9, 33.9, -6); z.solid(36.1, -9, 36.3, -6)
    z.solid(0, 6.6, 64.3, 7.4); z.solid(68.9, 6.6, 84, 7.4); z.solid(64.2, 9, 69, 9.4); z.solid(64.1, 7, 64.3, 9.2); z.solid(68.9, 7, 69.1, 9.2)
    z.solid(-.6, -9, 0, 9); z.solid(84, -9, 84.6, 9)
    z.rooms.append({'id': 'road', 'b': [0, -3.6, 84, 3.6], 'step': 'wet', 'verb': 'street'}); z.rooms.append({'id': 'walk', 'b': [0, -6, 84, 6], 'step': 'stone', 'verb': 'street'}); z.rooms.append({'id': 'verge', 'b': [0, -9, 84, 16], 'step': 'grass', 'verb': 'street'})
    S = z.spot
    S('home', 2, 1.1, -7.9, 1.9); S('orsi', 35, 1.1, -7.9, 1.9); S('kiosk', 80.2, 1.2, -5.4, 1.9); S('booth', 47.6, 1.3, 4.93, 1.8); S('woods', 82.6, 1.2, 5.4, 2.2); S('exchange', 66.6, 1.1, 8.6, 2.2)
    S('postbox', 32.2, 1.1, -5.3); S('bench1', 14, .5, -5.3); S('bench4', 53, .5, 5.3); S('bin0', 4.0, 1, -5.3); S('car1', 21.2, .9, 1.7, 1.8); S('bin4', 50.4, 1, -5.3); S('drain3', 40, .1, 3.3)
    z.spawn('home', 2, -7.0, 180); z.spawn('orsi', 35, -7.0, 180); z.spawn('woods', 81.6, 4.4, 60); z.spawn('exchange', 66.6, 7.6, 0); z.spawn('kiosk', 79.4, -4.4, 90)
    z.signal = [[14, 0, 7, .3], [24, 0, 6, .95], [36, 0, 6, .4], [48, 3, 5, .9], [60, 0, 7, .2], [72, 0, 6, .75], [80, 0, 5, .35], [4, -4, 5, .7]]
    z.hide('booth', 47.6, 5.35, 0)
    return z


def orsi():
    z = Zone('orsi', outdoor=False, fog=.03, fogc=[.022, .021, .020], amb=[.10, .13, .20], verb='room', bed='clocks', signal=.25)
    z.chunk('ohall', 'o_hall', 'o_clock', 'o_kitchen')
    z.room('ohall', -1, 0, 1, 8, 'paper3', 'parquet', dado='wood', wt=(.80, .70, .52), ft=(.55, .44, .34),
           openings=[('s', -.5, .5, 0, 2.15), ('w', 5.0, 5.9, 0, 2.1), ('w', 1.2, 2.1, 0, 2.1), ('e', 1.6, 2.5, 0, 2.1), ('e', 5.8, 6.7, 0, 2.1)])
    z.p('grandclock', .8, 4.2, -90); z.p('sideboard', -.74, 3.5, 90, w=1.1); z.p('coatrack', -.7, 7.4); z.p('ceilinglight', 0, 4.4, y=2.75)
    for (zz, side, i) in [(3.2, 1, 9), (5.1, 1, 10), (6.7, -1, 11), (.6, -1, 1)]: z.p('picture', .985 * side, zz, -90 * side, y=1.62, i=i)
    z.p('rug', 0, 4.2, 90, w=5, d=.8, y=.004, pal=2)
    z.chunk('oclock', 'o_clock', 'o_lamp', 'o_hall')
    z.room('oclock', -8, 0, -1.15, 8, 'paper1', 'parquet', wt=(.78, .62, .50), ft=(.55, .42, .32), openings=[('e', 5.0, 5.9, 0, 2.1), ('e', 1.2, 2.1, 0, 2.1), ('w', 3.0, 4.8, .8, 2.2), ('s', -5.6, -3.8, .8, 2.2)])
    for (x, zz, r) in [(-7.8, 1.2, 90), (-7.8, 6.2, 90), (-2.2, 7.8, 180), (-6.6, 7.8, 180)]: z.p('grandclock', x, zz, r)
    for (x, zz, r) in [(-6.2, .2, 0), (-4.4, .2, 0), (-2.4, .2, 0), (-1.34, 3.4, -90)]: z.p('shelfclocks', x, zz, r)
    z.p('table', -4.6, 4.0, 0, w=1.3); z.p('table', -4.6, 4.85, 0, w=1.3, bench=1); z.p('chair', -5.6, 4.3, 90); z.p('desklamp', -4.2, 4.0, 30, y=.76); z.p('armchair', -2.4, 6.4, -120, col=False); z.solid(-2.85, 5.95, -1.95, 6.85, .9)
    z.p('cabinetdisplay', -6.2, 2.2, 0); z.p('cabinetdisplay', -3.0, 2.3, 0); z.p('rug', -4.6, 4.3, 0, w=3.4, d=2.4, y=.004, pal=0); z.p('ceilinglight', -4.6, 4.3, y=2.75)
    for i, (x, y) in enumerate([(-7.2, 1.9), (-5.3, 2.1), (-3.4, 2.0), (-1.6, 2.1)]): z.p('clock', x, .015 + 7.97, 180, y=y)
    z.chunk('okitchen', 'o_kitchen', 'o_hood', 'o_hall')
    z.room('okitchen', 1.15, 0, 5.6, 4.5, 'plaster', 'checker', step='tile', wt=(.86, .78, .60), dado='bathtile', openings=[('w', 1.6, 2.5, 0, 2.1), ('e', 1.2, 2.4, 1.05, 2.2)])
    z.p('sinkunit', 3.2, .33, 0); z.p('counter', 2.3, .33, 0); z.p('stove', 4.1, .33, 0); z.p('counter', 4.7, .33, 0); z.p('fridge', 5.2, 4.1, 180); z.p('cupboard', 3.0, .18, 0, y=1.45, w=2.2)
    z.p('table', 3.4, 3.2); z.p('chair', 3.4, 2.5, 0); z.p('chair', 2.5, 3.3, 80); z.p('pendant', 3.4, 3.2, y=2.75); z.p('clock', 1.165, 3.6, 90, y=2.0); z.p('box', 1.5, 4.2, 5)
    z.chunk('obed', 'o_bed', 'o_hall')
    z.room('obed', 1.15, 4.65, 5.6, 8, 'paper2', 'parquet', wt=(.7, .66, .6), ft=(.55, .44, .36), openings=[('w', 5.8, 6.7, 0, 2.1), ('s', 2.6, 4.2, .8, 2.2)])
    z.p('bed', 4.6, 5.8, 0); z.p('nightstand', 3.55, 4.9); z.p('bedlamp', 3.55, 4.9, y=.55); z.p('wardrobe', 1.5, 7.3, 90); z.p('chair', 2.6, 7.4, 200, col=False); z.p('picture', 5.585, 7.2, -90, y=1.6, i=6)
    interior_common(z, [(0, 8.075, 0, 1.0), (-1.075, 5.45, 90, .9), (-1.075, 1.65, 90, .9), (1.075, 2.05, 90, .9), (1.075, 6.25, 90, .9)],
                    [(-8.07, .8, 3.9, 90, 1.8, 1.4), (-4.7, .8, 8.07, 0, 1.8, 1.4), (5.67, 1.05, 1.8, 90, 1.2, 1.15), (3.4, .8, 8.07, 0, 1.6, 1.4)])
    z.solid(-.5, 8.15, .5, 8.4)
    L = z.light
    L('o_hall', 0, 2.55, 4.4, TUNG, 36, 5, 'bulb', switch='osw_hall'); L('o_clock', -4.6, 2.55, 4.3, TUNG, 44, 5, 'bulb', switch='osw_clock'); L('o_lamp', -4.35, 1.2, 4.0, TUNG, 16, 2.6, 'bulb', switch='osw_lamp')
    L('o_kitchen', 3.4, 1.75, 3.2, TUNG, 40, 4, 'bulb', switch='osw_kitchen'); L('o_hood', 4.1, 1.45, .4, WARM, 7, 1.6, 'bulb'); L('o_bed', 3.55, .95, 5.0, TUNG, 12, 2.4, 'bulb', switch='osw_bed')
    z.door('od_front', -.5, 8.075, 'x', 1.0, model='frontdoor'); z.door('od_clock_s', -1.075, 5.0, 'z', .9, swing=-1); z.door('od_clock_n', -1.075, 1.2, 'z', .9, swing=-1); z.door('od_kitchen', 1.075, 1.6, 'z', .9); z.door('od_bed', 1.075, 5.8, 'z', .9)
    S = z.spot
    S('exit', 0, 1.1, 7.95, 1.7); S('osw_hall', .95, 1.25, 7.2, 1.5); S('osw_clock', -1.2, 1.25, 4.75, 1.5); S('osw_kitchen', 1.2, 1.25, 2.75, 1.5); S('osw_lamp', -4.2, 1.0, 4.0, 1.6); S('osw_bed', 3.55, .8, 4.95, 1.5)
    S('bowl', 4.9, .1, 2.4, 1.6); S('catfood', 2.3, 1.0, .4, 1.6); S('master', -7.6, 1.3, 1.2, 1.7); S('masterkey', 3.55, .62, 4.95, 1.5); S('alarm_a', -4.9, .85, 4.85, 1.7); S('alarm_b', 3.4, .85, 3.2, 1.7); S('alarm_c', -.74, .95, 3.5, 1.6)
    S('shelf_n', -4.4, 1.2, .35, 1.7); S('obedside', 4.6, .7, 6.4, 1.8); S('cabinet', -3.0, 1.2, 2.5, 1.6); S('catspot', 2.6, .5, 7.3, 1.7); S('osink', 3.2, 1.0, .4, 1.6)
    z.spawn('door', 0, 7.2, 0); z.hide('owardrobe', 1.6, 7.3, 90); z.hide('oclockcase', -7.55, 6.2, 90)
    z.signal = [[-6, 6.5, 2.5, .8], [4.5, 3.5, 2.2, .6], [0, 4, 3, .1]]
    return z


def woods():
    z = Zone('woods', outdoor=True, fog=.052, fogc=[.026, .034, .046], amb=[.17, .25, .38], verb='woods', bed='woods', signal=.12)
    path = [(4, 60), (6, 52), (12, 46), (20, 43), (26, 37), (24, 29), (16, 25), (9, 20), (10, 12), (18, 8)]
    pts = []
    for i in range(len(path) - 1):
        for t in range(10):
            u = t / 10; a, b = path[i], path[i + 1]; pts.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
    pts.append(path[-1])
    shrines = [(9.4, 49.8, 'sh0'), (27.8, 34.6, 'sh1'), (7.0, 17.0, 'sh2')]
    L = z.light
    for i, (x, zz, n) in enumerate(shrines): L(n, x, 1.25, zz, TUNG, 13, 3.1, 'candle')
    for i, (x, zz) in enumerate([(20.5, 11.2), (29.5, 4.5), (30, 12.5)]): L(f'flood{i}', x, 4.7, zz, MERC, 700, 7, 'street')
    L('streetend', 2, 4.6, 63.5, SODIUM, 420, 6, 'street')
    names = {(0, 3): ['sh0', 'streetend'], (0, 2): ['sh0'], (1, 2): ['sh1'], (0, 1): ['sh2'], (1, 1): ['sh1'], (0, 0): ['sh2', 'flood0'], (1, 0): ['flood0', 'flood1', 'flood2']}
    R = random.Random(77); trees = []
    for cx in range(2):
        for cz in range(4):
            x0, z0 = cx * 18, cz * 16
            z.chunk(f'w{cx}{cz}', *names.get((cx, cz), []))
            z.add('terrain', x0=x0, z0=z0, x1=x0 + 18, z1=z0 + 16, path=[(round(a, 2), round(b, 2)) for a, b in pts])
            for _ in range(400):
                x, zz = x0 + R.random() * 18, z0 + R.random() * 16
                d = min(math.hypot(x - a, zz - b) for a, b in pts)
                clear = 18.5 < x < 32 and 2 < zz < 14.5
                if clear or d < 1.75 or any(math.hypot(x - t[0], zz - t[1]) < (1.9 if d < 5 else 2.3) for t in trees) or any(math.hypot(x - a, zz - b) < 1.6 for a, b, _ in shrines): continue
                if len([t for t in trees if x0 <= t[0] < x0 + 18 and z0 <= t[1] < z0 + 16]) >= 30: break
                r = .16 + R.random() * .2; trees.append((x, zz, r))
                z.add('prop', kind='trunk', x=x, y=0, z=zz, rot=R.random() * 360, o={'r': r, 'seed': R.randrange(999), 'near': d < 6}); z.circles.append([round(x, 2), round(zz, 2), round(r + .06, 2)])
            for _ in range(26):
                x, zz = x0 + R.random() * 18, z0 + R.random() * 16
                d = min(math.hypot(x - a, zz - b) for a, b in pts)
                if d < 1.1 or (18.5 < x < 32 and 2 < zz < 14.5): continue
                z.add('prop', kind='fern', x=x, y=0, z=zz, rot=R.random() * 360, o={'seed': R.randrange(999)})
            for (x, zz, n) in shrines:
                if x0 <= x < x0 + 18 and z0 <= zz < z0 + 16: z.p('shrine', x, zz, {'sh0': -90, 'sh1': -90, 'sh2': 90}[n])
            if (cx, cz) == (1, 0):
                z.p('transformer', 28.0, 7.4, 90); z.p('transformer', 28.0, 11.0, 90); z.p('breaker', 24.0, 4.2, 0); z.p('shed', 22.6, 13, 0); z.p('pylon', 31, 2.8)
                for i, (x, zz) in enumerate([(20.5, 11.6), (29.9, 4.2), (30.4, 12.9)]): z.p('flood', x, zz, [180, 0, 180][i])
                z.p('meshfence', 26, 2.6, 0, w=11.4); z.p('meshfence', 26, 14.4, 0, w=11.4); z.p('meshfence', 31.8, 8.5, 90, w=11.8); z.p('meshfence', 20.2, 4.5, 90, w=3.8); z.p('meshfence', 20.2, 12, 90, w=4.6)
            if (cx, cz) == (0, 2): z.p('log', 14.6, 47.6, 0); z.p('rock', 3.6, 45, 0)
            if (cx, cz) == (1, 1): z.p('rock', 21.4, 27.2, 0); z.p('log', 28.6, 29.5, 90)
            if (cx, cz) == (0, 1): z.p('rock', 12.5, 27.6, 0)
    for i, f in enumerate((.12, .3, .48, .66, .84)):
        q = pts[int(f * len(pts))]; z.spot(f'mark{i}', q[0] + 1.2, 1.0, q[1], 1.5)
    z.solid(20.1, 2.6, 20.3, 6.4); z.solid(20.1, 9.7, 20.3, 14.4); z.solid(20.2, 2.5, 31.8, 2.7); z.solid(20.2, 14.3, 31.8, 14.5); z.solid(31.7, 2.6, 31.9, 14.4)
    z.solid(-.5, 0, 0, 64); z.solid(36, 0, 36.5, 64); z.solid(0, -.5, 36, 0); z.solid(0, 64, 36, 64.5)
    z.rooms.append({'id': 'yard', 'b': [20, 2.6, 32, 14.4], 'step': 'gravel', 'verb': 'woods'}); z.rooms.append({'id': 'wood', 'b': [0, 0, 36, 64], 'step': 'leaves', 'verb': 'woods'})
    S = z.spot
    S('exit', 3.6, 1.1, 62.6, 2.2); S('breaker', 24.0, 1.2, 4.45, 1.7); S('shed', 22.6, 1.1, 11.7, 1.8)
    for (x, zz, n) in shrines: S(n, x, 1.2, zz, 1.9)
    S('log', 14.6, .5, 47.3, 1.8); S('rock1', 21.4, .6, 27.2, 1.8); S('log2', 28.4, .5, 29.5, 1.8)
    z.path = pts; z.env['path'] = [[round(a, 2), round(b, 2)] for a, b in pts[::3]]
    z.spawn('street', 4, 60.4, 0); z.spawn('breaker', 24, 5.6, 0)
    z.signal = [[9.4, 49.8, 3.5, .8], [27.8, 34.6, 3.5, .75], [7, 17, 3.5, .7], [26, 8, 6, .9], [4, 61, 4, .5]]
    return z


def exchange():
    z = Zone('exchange', outdoor=False, fog=.03, fogc=[.018, .024, .026], amb=[.09, .14, .17], verb='hall', bed='exchange', signal=.18)
    H = 3.3
    z.chunk('lobby', 'x_lobby', 'x_corr')
    z.room('lobby', -4, 18, 4, 24, 'plaster', 'lino', h=H, step='tile', verb='hall', wt=(.70, .78, .70), dado='bathtile', openings=[('s', -.6, .6, 0, 2.2), ('n', -.55, .55, 0, 2.2)])
    z.p('reception', 2.2, 20.5, 90); z.p('bench', -3.5, 21.2, 90); z.p('cabinet', 3.6, 23.4, -90); z.p('cabinet', 3.6, 22.8, -90); z.p('clock', 0, 18.015, 0, y=2.6, s=1.5); z.p('tube', 0, 21, 90, y=H, w=1.5); z.p('sign', -2.4, 18.05, 0, kind2='hours', col=False); z.p('plant', -3.6, 18.5)
    z.chunk('corr', 'x_corr', 'x_lobby', 'x_ops')
    z.room('corr', -1.2, 0, 1.2, 17.85, 'plaster', 'lino', h=2.9, step='tile', verb='long', wt=(.62, .72, .64), dado='bathtile',
           openings=[('s', -.55, .55, 0, 2.2), ('w', 14.0, 14.9, 0, 2.1), ('w', 2.0, 2.9, 0, 2.1), ('e', 11.0, 12.2, 0, 2.1), ('n', -.45, .45, 0, 2.1)])
    z.p('tube', 0, 13, 0, y=2.9, w=1.4); z.p('tube', 0, 5, 0, y=2.9, w=1.4); z.p('cabletray', 0, 8.9, 0, y=2.6, w=17.6); z.p('cabinet', .92, 8.6, -90); z.p('cabinet', .92, 8.05, -90); z.p('radiator', 1.12, 14.6, -90, y=.1); z.p('box', -.9, 10.2)
    z.chunk('racks', 'x_rack0', 'x_rack1', 'x_corr')
    z.room('racks', -13, 0, -1.35, 17.85, 'brick', 'lino', h=H, step='tile', verb='hall', wt=(.55, .58, .56), ft=(.7, .72, .7), openings=[('e', 14.0, 14.9, 0, 2.1), ('e', 2.0, 2.9, 0, 2.1)])
    for row, x in enumerate((-10.6, -7.8, -5.0)):
        for i, zz in enumerate((2.6, 5.3, 9.2, 11.9, 14.6)):
            if (row, i) in ((1, 4), (0, 2)): continue
            z.p('rack', x, zz, 90, seed=row * 5 + i)
    z.p('batteries', -12.5, 16.6, 90); z.p('tube', -9.2, 6, 90, y=H, w=1.5); z.p('tube', -6.4, 13, 90, y=H, w=1.5, e=2); z.p('cabletray', -9.2, 8.9, 0, y=2.95, w=17); z.p('cabletray', -3.6, 8.9, 0, y=2.95, w=17); z.p('box', -2.0, 7.6); z.p('box', -2.1, 8.1, 14)
    z.chunk('ops', 'x_ops', 'x_board', 'x_corr')
    z.room('ops', 1.35, 5, 12, 17.85, 'plaster', 'parquet', h=H, step='wood', verb='hall', wt=(.72, .66, .52), ft=(.62, .5, .4), dado='wood', openings=[('w', 11.0, 12.2, 0, 2.1), ('e', 8, 10, 1.3, 2.7), ('e', 12.5, 14.5, 1.3, 2.7)])
    for i in range(4): z.p('switchboard', 3.2 + i * 1.98, 5.45, 0, seed=i); z.p('stool', 3.2 + i * 1.98, 6.35, 0, col=i != 1)
    for i in range(3): z.p('switchboard', 4.2 + i * 1.98, 17.4, 180, seed=5 + i); z.p('stool', 4.2 + i * 1.98, 16.5, 0)
    z.p('logdesk', 7, 11.5, 0); z.p('chair', 7, 12.2, 180); z.p('desklamp', 7.5, 11.4, 150, y=.76, e=0); z.p('tube', 5, 11.4, 0, y=H, w=1.5); z.p('tube', 9, 11.4, 0, y=H, w=1.5); z.p('clock', 6.4, 5.015, 0, y=2.6, s=1.6); z.p('coatrack', 1.8, 16.8); z.p('radiator', 11.92, 9, -90, y=.2)
    z.chunk('archive', 'x_arch', 'x_corr')
    z.room('archive', -5, -7, 5, -.15, 'plaster', 'lino', h=2.9, step='tile', wt=(.6, .62, .52), openings=[('s', -.45, .45, 0, 2.1)])
    for i in range(6): z.p('cabinet', -4.68, -6.4 + i * .52, 90)
    for i in range(4): z.p('bookcase', -2.6 + i * 1.3, -6.8, 0, files=1)
    z.p('bookcase', 1.6, -3.4, 0, files=1); z.p('bookcase', 2.9, -3.4, 0, files=1); z.p('bookcase', -1.6, -3.4, 0, files=1); z.p('table', 3.6, -1.6, 0); z.p('desklamp', 4.0, -1.6, 60, y=.76, e=0); z.p('chair', 3.6, -2.35, 0); z.p('ceilinglight', 0, -2.2, y=2.9); z.p('box', -3.2, -.7, 7)
    interior_common(z, [(0, 24.075, 0, 1.2), (0, 17.925, 0, 1.1), (-1.275, 14.45, 90, .9), (-1.275, 2.45, 90, .9), (1.275, 11.6, 90, 1.2), (0, -.075, 0, .9)], [(12.07, 1.3, 9, 90, 2.0, 1.4), (12.07, 1.3, 13.5, 90, 2.0, 1.4)])
    z.solid(-.6, 24.15, .6, 24.4)
    L = z.light
    G = [.75, 1, .82]
    L('x_lobby', 0, H - .15, 21, G, 90, 5.4, 'tube', switch='xsw_lobby'); L('x_corr', 0, 2.75, 13, G, 60, 4.4, 'tube'); L('x_rack0', -9.2, H - .15, 6, G, 80, 5, 'tube'); L('x_rack1', -6.4, H - .15, 13, G, 80, 5, 'tube')
    L('x_ops', 7, H - .15, 11.4, WARM, 120, 6.4, 'tube'); L('x_board', 5.18, 1.7, 6.3, TUNG, 20, 2.8, 'bulb'); L('x_arch', 0, 2.7, -2.2, TUNG, 40, 4.6, 'bulb', switch='xsw_arch')
    z.door('xd_front', -.6, 24.075, 'x', 1.2, model='frontdoor'); z.door('xd_corr', -.55, 17.925, 'x', 1.1, model='steeldoor'); z.door('xd_rack_s', -1.275, 14.0, 'z', .9, model='steeldoor', swing=-1); z.door('xd_rack_n', -1.275, 2.0, 'z', .9, model='steeldoor', swing=-1); z.door('xd_ops', 1.275, 11.0, 'z', 1.2, model='steeldoor'); z.door('xd_arch', -.45, -.075, 'x', .9, model='steeldoor')
    S = z.spot
    S('exit', 0, 1.1, 23.95, 1.7); S('xsw_lobby', .9, 1.25, 23.85, 1.5); S('xsw_arch', .75, 1.25, -.3, 1.5); S('battery', -12.2, .9, 16.6, 1.8); S('board', 5.18, 1.05, 5.9, 1.8); S('log', 7, .85, 11.6, 1.8); S('reception', 2.2, 1.15, 20.5, 1.7)
    S('register', 3.6, .85, -1.6, 1.8); S('files', -1.6, 1.3, -3.6, 1.7); S('rack_a', -10.3, 1.2, 9.2, 1.8); S('rack_b', -7.8, 1.2, 14.6, 1.8); S('rack_c', -5.0, 1.3, 7.3, 1.7); S('board2', 8.2, 1.05, 17.0, 1.8); S('cab', .8, 1.3, 8.3, 1.6); S('lobbybench', -3.4, .5, 21.2, 1.6)
    z.spawn('door', 0, 22.8, 0); z.spawn('ops', 3, 11.6, 90); z.spawn('archive', 0, -1.2, 0)
    z.hide('xlocker', -12.4, .6, 90); z.hide('xdesk', 7, 12.6, 0)
    z.signal = [[8, 14, 4, .75], [-11, 2, 3, .5], [0, 21, 3.5, .55], [3.5, -5, 2.5, .6]]
    return z


ZONES = {'house': house, 'street': street, 'orsi': orsi, 'woods': woods, 'exchange': exchange}

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'zones')
    os.makedirs(out, exist_ok=True)
    for n, f in ZONES.items():
        z = f(); d = json.dumps(z.data(), separators=(',', ':'))
        open(os.path.join(out, n + '.json'), 'w').write(d + '\n')
        print(n, len(d) // 1024, 'kB', len(z.boxes), 'boxes', len(z.chunks), 'chunks', len(z.geo), 'ops')
