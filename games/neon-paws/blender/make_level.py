"""Builds a Neon Paws chapter as one GLB and its light map:  blender -b --factory-startup -P make_level.py -- [--quick] --chapter rooftop|alley|market|undercroft|tower|garden|cafe|bakery|library|canal
This file is the GAMEPLAY layout: colliders (kind=solid) and data nodes. How things look is in kit.py (props) and dress.py (each place)."""
import sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def opt(name, default=None): a = sys.argv; return a[a.index(name) + 1] if name in a else default
CH = opt('--chapter', 'rooftop')
import kit, dress
from kit import *
kit.SKIP |= set(dress.SKIP.get(CH, ()))          # these names keep their collider, but dress.py draws them

def rooftop():
    floor('Floor', 20, 30, (0, 0, -4), '#d9b3a2', 0.14, 3)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -9.0, 'maxx': 9.0, 'minz': -18.0, 'maxz': 10.0})
    # parapet all round, with a gap at the gutter
    solid('ParapetL', (0.4, 1.0, 29), (-9.2, 0.5, -4), 'brick'); solid('ParapetR', (0.4, 1.0, 29), (9.2, 0.5, -4), 'brick')
    solid('ParapetBack', (20, 1.0, 0.4), (0, 0.5, 10.2), 'brick')
    solid('ParapetFarL', (7.5, 1.0, 0.4), (-5.25, 0.5, -18.2), 'brick'); solid('ParapetFarR', (7.5, 1.0, 0.4), (5.25, 0.5, -18.2), 'brick')
    pipe_v('Gutter', 1.0, (0, 0.5, -18.2), 0.18, 'rust')
    # garden: planters and bushes
    for i, (x, z) in enumerate(((-6.5, 5), (-6.5, 3.4), (-4.2, 6.5), (-3, -1))):
        solid(f'Planter{i}', (1.8, 0.5, 1.2), (x, 0.25, z), 'wood'); bush(f'Bush{i}', (x, 0.7, z)); flowers(f'Flowers{i}', x, z + 0.25, 1.8, 0.8, 0.5, i + 1, 7)
    # the stair of crates on the right, up to the shelf with pots
    solid('CrateA', (1.2, 0.6, 1.2), (5, 0.3, 4), 'wood'); solid('CrateB', (1.2, 1.2, 1.2), (5, 0.6, 2.7), 'wood'); solid('CrateC', (1.2, 1.7, 1.2), (6.4, 0.85, 2.7), 'wood')
    solid('Shelf', (2.6, 0.9, 0.8), (6.2, 0.45, -2), 'wood')
    for i, x in enumerate((5.3, 6.2, 7.1)): pot(f'Pot{i + 1}', (x, 0.9 + 0.18, -2), {'kind': 'knock', 'id': f'pot{i + 1}'})
    # scratch post, cushion, AC unit and signs
    solid('Post', (0.35, 1.0, 0.35), (-3, 0.5, -5), 'rust', {'kind': 'solid'}); point('PostScratch', (-3, 0, -4.4), 'interact', {'id': 'post', 'what': 'scratch'})
    solid('Cushion', (1.4, 0.22, 1.2), (-6.2, 0.11, -9), 'cushion', is_solid=False); point('Nap1', (-6.2, 0, -9), 'checkpoint', {'id': 'nap1', 'what': 'nap'})
    solid('AC', (3.2, 1.4, 1.5), (0, 0.7, -9), 'metal'); solid('ACfan', (0.9, 0.12, 0.9), (0, 1.46, -9), 'dark', is_solid=False)
    neon_bar('Sign', (3.5, 0.25, 0.1), (3.5, 2.6, -13), 'pink'); solid('SignPost', (0.2, 2.6, 0.2), (1.8, 1.3, -13), 'metal', is_solid=False); solid('SignPost2', (0.2, 2.6, 0.2), (5.2, 1.3, -13), 'metal', is_solid=False)
    for i, x in enumerate((-7, -4, -1, 2)): neon_ball(f'Lamp{i}', 0.1, (x, 2.2, 9.9), 'yellow')
    string_lights('StringA', -8.6, 6, -8.6, -12, 2.5, 12, 0.35); string_lights('StringB', 8.6, 7, 8.6, -12, 2.5, 12, 0.35, ('pink', 'yellow', 'cyan'))
    string_lights('StringC', -8.6, 9.8, 8.6, 9.8, 2.7, 14, 0.5)
    point('Spawn', (0, 0, 8), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 7), 'checkpoint', {'id': 'start'})
    point('Fall', (0, 0, -17.2), 'trigger', {'id': 'fall', 'sx': 3.0, 'sz': 1.4})
    light('LightPink', (3.5, 3.0, -12), '#ff3fa4', 14, 16); light('LightCyan', (-6, 3.0, 4), '#34e1ff', 10, 14)
    point('Fog', (0, 0, 0), 'fog', {'color': '#f2c4b0', 'near': 14.0, 'far': 70.0})
    point('Music', (0, 0, 0), 'music', {'mood': 'rooftop'})

def alley():
    floor('Floor', 6, 42, (0, 0, -12), '#c9a3a6', 0.14, 7)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -3.0, 'maxx': 3.0, 'minz': -32.5, 'maxz': 8.0})
    solid('WallL', (0.5, 9, 42), (-3.25, 4.5, -12), 'brick'); solid('WallR', (0.5, 9, 42), (3.25, 4.5, -12), 'brick')
    solid('WallBack', (6.5, 9, 0.5), (0, 4.5, 8.55), 'brick'); solid('WallEnd', (6.5, 9, 0.5), (0, 4.5, -33.25), 'brick')
    for i in range(6): pipe_v(f'DownPipe{i}', 8.5, (2.95 if i % 2 else -2.95, 4.25, 4 - i * 6), 0.1, 'rust')
    for i in range(5): pipe_x(f'CableX{i}', 6.4, (0, 4.2 + (i % 2) * 0.5, 2 - i * 7), 0.04, 'dark')
    # kiosk where the drone sleeps
    solid('Kiosk', (1.2, 1.9, 1.0), (-2.3, 0.95, -4), 'metal'); neon_bar('KioskScreen', (0.8, 0.5, 0.05), (-2.3, 1.4, -3.46), 'cyan')
    point('KioskWake', (-2.3, 0, -3.0), 'interact', {'id': 'kiosk', 'what': 'wake'})
    point('Nap2', (0.2, 0, 1.5), 'checkpoint', {'id': 'nap2', 'what': 'nap'}); solid('Cardboard', (1.5, 0.3, 1.1), (0.2, 0.15, 1.5), 'wood', is_solid=False)
    # dumpster and crate stair up to the pipe ledge holding the fuse
    solid('Dumpster', (1.8, 1.2, 1.1), (2.1, 0.6, -9), 'rust'); solid('CrateA', (1.0, 0.7, 1.0), (2.2, 0.35, -11), 'wood'); solid('CrateB', (1.0, 1.4, 1.0), (2.2, 0.7, -12.2), 'wood')
    solid('Ledge', (1.0, 2.5, 2.2), (2.45, 1.25, -14.3), 'concrete', {'kind': 'solid'}); deco('FuseBody', (0.22, 0.34, 0.22), (2.45, 2.67, -14.3), 'rust', {'for': 'fuse'})
    neon_bar('FuseGlow', (0.14, 0.06, 0.14), (2.45, 2.88, -14.3), 'yellow', {'for': 'fuse'})
    point('FusePickup', (2.45, 2.5, -14.3), 'pickup', {'id': 'fuse'})
    solid('Fusebox', (0.3, 1.2, 0.8), (-2.85, 1.4, -20), 'metal', is_solid=False); neon_bar('FuseLamp', (0.06, 0.12, 0.12), (-2.68, 1.7, -20), 'pink')
    point('FuseboxUse', (-2.0, 0, -20), 'interact', {'id': 'fusebox', 'what': 'use'})
    # the first Tinkers, still and quiet
    robot('Tinker1', -1.6, -24, True, 'cyan'); robot('Tinker2', 1.9, -17, True, 'green')
    # the sealed door
    solid('Gate', (6.0, 3.6, 0.3), (0, 1.8, -28), 'metal', {'kind': 'solid', 'door': 'gate'}); neon_bar('GateBar', (4.0, 0.12, 0.05), (0, 3.0, -27.8), 'pink', {'for': 'gate'})
    point('GateUse', (0, 0, -26.6), 'interact', {'id': 'gate', 'what': 'door'})
    point('Spawn', (0, 0, 6.5), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 5.5), 'checkpoint', {'id': 'start'})
    point('End', (0, 0, -31.2), 'trigger', {'id': 'end', 'sx': 3.0, 'sz': 1.2})
    for i in range(3): neon_bar(f'WallSign{i}', (0.08, 0.5, 1.2), (2.95 if i % 2 else -2.95, 2.4, -2 - i * 9), ('pink', 'cyan', 'yellow')[i])
    for z in (0, -9, -18, -27): string_lights(f'AlleyStr{-z}', -2.9, z, 2.9, z, 3.9, 9, 0.5)
    for i, z in enumerate((3, -6, -15, -24)):
        x = -2.6 if i % 2 else 2.6; pot(f'AlleyPot{i}', (x, 0.18, z), {}); flowers(f'AlleyFl{i}', x, z, 0.3, 0.3, 0.36, i + 3, 4)
    light('LightPink', (2.4, 2.6, -2), '#ff3fa4', 10, 10); light('LightCyan', (-2.4, 2.6, -11), '#34e1ff', 10, 10); light('LightWarm', (0, 3.2, -26), '#ffb060', 14, 9)
    point('Fog', (0, 0, 0), 'fog', {'color': '#dba9b6', 'near': 10.0, 'far': 60.0})
    point('Music', (0, 0, 0), 'music', {'mood': 'alley'})


def face(dx, dz): return round(math.atan2(-dx, -dz), 3)

def market():
    floor('Floor', 30, 36, (0, 0, 0), '#e6c196', 0.14, 11)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -14.8, 'maxx': 14.8, 'minz': -16.8, 'maxz': 16.0})
    solid('WallL', (0.5, 9, 36), (-15.25, 4.5, 0), 'brick'); solid('WallR', (0.5, 9, 36), (15.25, 4.5, 0), 'brick')
    solid('WallBack', (31, 9, 0.5), (0, 4.5, -17.25), 'brick'); solid('WallFront', (31, 9, 0.5), (0, 4.5, 17.25), 'brick')
    # stalls and the shop
    stall('ShopStall', -8, -3, 3, 1.0, 1.1, 'wood', 'pink'); stall('FruitStall', 6, -9, 3, 1.0, 1.0, 'rust', 'cyan')
    solid('Bench', (3, 0.6, 0.8), (-3, 0.3, 6), 'wood')
    # tunnel arch on the right wall: the way on (next chapter)
    neon_bar('ArchTop', (0.2, 0.2, 4.4), (14.9, 3.2, -8), 'yellow'); neon_bar('ArchL', (0.2, 3.2, 0.2), (14.9, 1.6, -10.1), 'yellow'); neon_bar('ArchR', (0.2, 3.2, 0.2), (14.9, 1.6, -5.9), 'yellow')
    point('Tunnel', (14.4, 0, -8), 'trigger', {'id': 'tunnel', 'sx': 0.8, 'sz': 1.9})
    flowers('ShopFl', -8, -3, 3, 1.0, 1.1, 21, 8); flowers('FruitFl', 6, -9, 3, 1.0, 1.0, 22, 8); flowers('BenchFl', -3, 6, 3, 0.8, 0.6, 23, 6)
    # lanterns on cords
    for i, x in enumerate(range(-12, 13, 4)):
        for j, z in enumerate((-12, -4, 4, 12)): lantern(f'Lantern{i}_{j}', x, 3.4 + 0.15 * ((i + j) % 2), z, ('yellow', 'pink', 'cyan')[(i + j) % 3])
    # the Tinkers
    npcs = [('mabel', 'elder', 'sit', -11.5, 9, (1, 0.3), '#f0d8ff'), ('rook', 'barrel', 'idle', 10.5, -1.5, (1, 0), '#ffd6a8'), ('pim', 'slim', 'idle', -5, -14.5, (0, -1), '#c8f0ff'),
            ('brim', 'boxy', 'talk', -10.6, -3.0, (1, 0), '#ffe9a0'), ('tuk', 'slim', 'play_instrument', 5, -4, (-1, 0.3), '#d0ffd8'), ('oda', 'elder', 'sit', 13.2, -9.5, (-1, 0), '#e6e6e6'),
            ('bolt', 'barrel', 'wave', 0, 10, (0, 1), '#ffc8d8'), ('nix', 'boxy', 'idle', -6, 3, (1, 0), '#c8d0ff')]
    for id_, variant, anim, x, z, f, tint in npcs:
        point(f'Npc_{id_}', (x, 0, z), 'npc', {'id': id_, 'variant': variant, 'anim': anim, 'heading': face(*f), 'tint': tint}); npc_blocker(f'Block_{id_}', x, z)
    # favour 1: the music box, up on the balcony (ground -> crate -> crate -> balcony)
    solid('MbCrate1', (1.1, 0.7, 1.1), (8.75, 0.35, 10), 'wood'); solid('MbCrate2', (1.1, 1.5, 1.1), (10.35, 0.75, 10), 'wood'); solid('Balcony', (3.2, 2.4, 3.0), (13.0, 1.2, 10), 'concrete')
    prop_box('MusicBoxProp', 13.0, 2.4, 10, 'musicbox', 'cushion'); point('MusicBox', (13.0, 2.4, 10), 'pickup', {'id': 'musicbox'})
    # favour 2: the cable behind the barrels, and the jukebox
    for i, z in enumerate((-12.4, -13.3, -14.2)): solid(f'Barrel{i}', (0.8, 0.9, 0.8), (13.9, 0.45, z), 'rust')
    prop_box('CableProp', 12.5, 0.0, -13.2, 'cable', 'dark', (0.4, 0.14, 0.4)); point('Cable', (12.5, 0, -13.2), 'pickup', {'id': 'cable'})
    jukebox('Jukebox', 12.6, -3); point('JukeboxUse', (11.3, 0, -3), 'interact', {'id': 'jukebox', 'what': 'use'})
    # favour 3: paint on the high ledge, and the mural wall
    solid('PaintBarrel', (1.0, 0.7, 1.0), (-10.9, 0.35, -12), 'rust'); solid('PaintCrate', (1.1, 1.5, 1.1), (-12.5, 0.75, -12), 'wood'); solid('PaintLedge', (1.5, 2.3, 3.0), (-14.1, 1.15, -12), 'concrete')
    prop_box('PaintProp', -14.2, 2.3, -12, 'paint', 'terracotta', (0.3, 0.3, 0.3)); point('Paint', (-14.2, 2.3, -12), 'pickup', {'id': 'paint'})
    deco('MuralWall', (8, 3.4, 0.1), (0, 1.9, -16.95), 'concrete'); deco('MuralArt', (7.4, 3.0, 0.08), (0, 1.9, -16.88), 'cushion', {'for': 'mural_done'})
    point('MuralUse', (0, 0, -16.0), 'interact', {'id': 'mural', 'what': 'paint'})
    # the shop counter and memory fragments
    point('ShopUse', (-8, 0, -1.9), 'interact', {'id': 'shop', 'what': 'shop'})
    mems = [('mem1', -7.0, 1.1, -3.0), ('mem2', 6.0, 1.0, -9.0), ('mem3', 0.0, 2.4, -15.4), ('mem4', -12.5, 1.5, -12.0)]
    for id_, x, y, z in mems: shard('Shard_' + id_, x, y, z, id_); point('Mem_' + id_, (x, y, z), 'memory', {'id': id_})
    solid('Step1', (1.6, 0.8, 1.0), (0, 0.4, -12.7), 'concrete'); solid('Step2', (1.6, 1.6, 1.2), (0, 0.8, -14.0), 'concrete'); solid('Step3', (1.6, 2.4, 1.2), (0, 1.2, -15.4), 'concrete')
    # rest and scratch
    deco('Cushion', (1.4, 0.22, 1.2), (-12, 0.11, 12.5), 'cushion'); point('Nap3', (-12, 0, 12.5), 'checkpoint', {'id': 'nap3', 'what': 'nap'})
    solid('Post', (0.35, 1.0, 0.35), (3, 0.5, 12), 'rust'); point('PostScratch', (3, 0, 11.4), 'interact', {'id': 'post2', 'what': 'scratch'})
    point('Spawn', (0, 0, 13), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 12.2), 'checkpoint', {'id': 'start'})
    light('LightPink', (-8, 3.4, -2), '#ff3fa4', 20, 18); light('LightCyan', (8, 3.4, -6), '#34e1ff', 20, 18); light('LightWarm', (0, 3.4, 10), '#ffb060', 18, 18)
    point('Fog', (0, 0, 0), 'fog', {'color': '#f0c59c', 'near': 16.0, 'far': 70.0}); point('Music', (0, 0, 0), 'music', {'mood': 'market'})

def undercroft():
    floor('Floor', 18, 50, (0, 0, -9.5), '#8e9aa6', 0.16, 21)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -8.8, 'maxx': 8.8, 'minz': -34.0, 'maxz': 15.0})
    solid('WallL', (0.5, 6, 50.5), (-9.25, 3, -9.5), 'brick'); solid('WallR', (0.5, 6, 50.5), (9.25, 3, -9.5), 'brick')
    solid('WallBack', (19, 6, 0.5), (0, 3, -34.75), 'brick'); solid('WallFront', (19, 6, 0.5), (0, 3, 15.7), 'brick')
    # the pipe run: a 6 m wide corridor between two blocks, from the hall (z 1) to the pit (z -12.5)
    solid('BlockL', (6.0, 5, 13.5), (-6.0, 2.5, -5.75), 'concrete'); solid('BlockR', (6.0, 5, 13.5), (6.0, 2.5, -5.75), 'concrete')
    for i, z in enumerate((-4.0, -8.0, -10.6)): solid(f'PipeLow{i}', (6.0, 0.3, 0.5), (0, 0.15, z), 'metal')
    gate('Floodgate', 0, -12.7, 6.0, 4.0, 0.4, 'gate1')
    valve('Valve1', -2.0, -14.9); point('Valve1Use', (-2.0, 0, -14.2), 'interact', {'id': 'valve1', 'what': 'valve'})
    # drip hall: two memory perches, a UV lamp and a place to nap
    solid('CrateA', (1.4, 0.7, 1.4), (-6.5, 0.35, 9), 'wood'); solid('CrateB1', (1.2, 0.7, 1.2), (6.5, 0.35, 5.2), 'wood'); solid('CrateB2', (1.2, 1.4, 1.2), (6.5, 0.7, 3.9), 'wood')
    uv_lamp('UvHall', 0, 7, 3.5)
    deco('Cushion', (1.4, 0.22, 1.2), (-6, 0.11, 12), 'cushion'); point('Nap4', (-6, 0, 12), 'checkpoint', {'id': 'nap4', 'what': 'nap'})
    solid('ShelfL', (1.2, 1.1, 1.6), (-2.4, 0.55, -3.0 + 0.0), 'wood')
    for i, (mx, mz, ms, mc) in enumerate(((-8, 12.5, 1.3, 'cap'), (-8.3, 8.5, 0.9, 'blue'), (8, 10.5, 1.2, 'gold'), (7.6, 13.5, 0.8, 'cap'), (-2.6, -2.0, 0.9, 'blue'), (2.6, -6.0, 1.1, 'cap'), (-2.6, -9.0, 0.8, 'gold'), (2.6, -10.0, 0.9, 'blue'), (-6, -20, 1.4, 'cap'), (5.5, -18, 1.1, 'gold'), (7, -26, 1.3, 'blue'), (-7, -29, 1.0, 'cap'))):
        mushroom(f'Mush{i}', mx, mz, ms, mc)
    # the rust pit: two UV lamps, crates, the steps up to the exit ladder and the mite nests
    uv_lamp('UvPitA', -5, -23, 3.2); uv_lamp('UvPitB', 5, -27, 3.2)
    solid('CrateP1', (1.4, 0.8, 1.4), (1.5, 0.4, -21), 'wood'); solid('CrateP2', (1.4, 0.8, 1.4), (-1.5, 0.4, -24.5), 'wood'); solid('CrateP3', (1.2, 0.7, 1.2), (3.2, 0.35, -30), 'wood'); solid('CrateQ', (1.2, 1.0, 1.2), (7.5, 0.5, -31), 'wood')
    solid('StepA', (3, 0.7, 1.2), (0, 0.35, -29.4), 'concrete'); solid('StepB', (3, 1.4, 1.2), (0, 0.7, -30.6), 'concrete'); solid('Platform', (5, 2.1, 2.4), (0, 1.05, -32.4), 'concrete')
    deco('Ladder', (0.7, 3.4, 0.12), (0, 3.8, -34.2), 'metal'); neon_bar('LadderGlow', (1.0, 0.12, 0.12), (0, 5.6, -34.1), 'cyan')
    for i, (x, z, fc) in enumerate(((-8.7, -19, 1), (-8.7, -23, 1), (8.7, -21, -1), (8.7, -25, -1))): nest(f'Nest{i}', x, z, fc)
    nest('NestHall0', -8.7, 4, 1); nest('NestHall1', 8.7, 6, -1)
    # data: memories, mites, lane, triggers
    for id_, x, y, z in (('mem5', -6.5, 0.7, 9), ('mem6', 6.5, 1.4, 3.9), ('mem7', -2.4, 1.1, -3.0), ('mem8', 7.5, 1.0, -31)):
        shard('Shard_' + id_, x, y, z, id_); point('Mem_' + id_, (x, y, z), 'memory', {'id': id_})
    for i, (x, z) in enumerate(((-2.5, 1.8), (0, 2.6), (2.5, 1.8))): point(f'Mites1_{i}', (x, 0, z), 'mites', {'group': 'chase1', 'n': 5})
    for i, (x, z) in enumerate(((-7.0, -19.0), (-7.0, -23.0), (7.0, -21.0), (7.0, -25.0))): point(f'Mites2_{i}', (x, 0, z), 'mites', {'group': 'chase2', 'n': 6})
    for i, (x, z) in enumerate(((-7.5, 4.0), (7.5, 6.0))): point(f'MitesHall{i}', (x, 0, z), 'mites', {'group': 'hall', 'n': 3, 'mode': 'idle'})
    for i, z in enumerate((13, 6, 0, -6, -12, -16, -24, -29)): point(f'Lane{i}', (0, 0, z), 'lane', {'i': i})
    point('Chase1', (0, 0, -1.5), 'trigger', {'id': 'chase1', 'sx': 2.9, 'sz': 0.7}); point('Chase2', (0, 0, -18), 'trigger', {'id': 'chase2', 'sx': 8.5, 'sz': 0.6})
    point('Exit', (0, 0, -32.6), 'trigger', {'id': 'exit', 'sx': 1.8, 'sz': 0.8})
    point('Spawn', (0, 0, 12.6), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 12.0), 'checkpoint', {'id': 'start'})
    point('Retry1', (0, 0, 4.2), 'checkpoint', {'id': 'retry_chase1'}); point('Retry2', (0, 0, -15.4), 'checkpoint', {'id': 'retry_chase2'})
    pipe_x('Pipe0', 18, (0, 4.4, 10)); pipe_x('Pipe1', 18, (0, 4.1, 2), 0.14, 'rust'); pipe_x('Pipe2', 18, (0, 4.4, -20)); pipe_x('Pipe3', 18, (0, 3.9, -28), 0.12, 'rust')
    for i, z in enumerate((13, 9, 5, -16, -22, -28)): neon_bar(f'Strip{i}', (0.1, 0.1, 1.4), (-8.9 if i % 2 else 8.9, 2.4, z), ('cyan', 'pink')[i % 2])
    light('LightUv', (0, 2.6, 7), '#a05cff', 14, 12); light('LightHall', (-4, 3.0, 10), '#34e1ff', 8, 10); light('LightPit', (0, 3.2, -24), '#ff7a3a', 14, 14)
    point('Fog', (0, 0, 0), 'fog', {'color': '#6f5f8c', 'near': 5.0, 'far': 34.0}); point('Music', (0, 0, 0), 'music', {'mood': 'undercroft'})

def tower():
    """The Vent Tower: a 16 x 16 shaft with a ring walkway that climbs 4 m per side (stairs of 1 m steps, a flat with a fan gate, a corner),
    four sides = 16 m, then the roof landing under the sky hatch. Rails (taller than a jump) line every open edge."""
    floor('Floor', 17, 17, (0, 0, 0), '#b7aed0', 0.14, 31)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -8.0, 'maxx': 8.0, 'minz': -8.0, 'maxz': 8.0})
    for s, (cx, cz, sx, sz) in enumerate(((-8.65, 0, 0.5, 18), (8.65, 0, 0.5, 18), (0, -8.65, 18, 0.5), (0, 8.65, 18, 0.5))): solid(f'Wall{s}', (sx, 23, sz), (cx, 11.5, cz), 'brick')
    def region(k, u0, u1, c0=5.0, c1=8.0):
        if k == 0: return (-8 + u0, -8 + u1, c0, c1)
        if k == 1: return (c0, c1, 8 - u1, 8 - u0)
        if k == 2: return (8 - u1, 8 - u0, -c1, -c0)
        return (-c1, -c0, -8 + u0, -8 + u1)
    def blk(name, k, u0, u1, top, c0=5.0, c1=8.0, pal='concrete', y0=0.0, extras=None):
        x0, x1, z0, z1 = region(k, u0, u1, c0, c1); h = top - y0
        return solid(name, (x1 - x0, h, z1 - z0), ((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2), pal, extras)
    RAIL = 1.9
    for k in range(4):
        H = 4 * k
        for i in range(1, 5):
            u0, u1 = 3 + 1.2 * (i - 1), 3 + 1.2 * i
            blk(f'S{k}Step{i}', k, u0, u1, H + i)
            if not (k == 0 and i == 1): blk(f'S{k}Rail{i}', k, u0, u1, H + i + RAIL, 5.0, 5.2, 'metal')     # the first step is entered from the lobby side
        blk(f'S{k}Flat', k, 7.8, 13, H + 4); blk(f'S{k}FlatRail', k, 7.8, 13, H + 4 + RAIL, 5.0, 5.2, 'metal')
        if k < 3:
            blk(f'S{k}Corner', k, 13, 16, H + 4, pal='concrete')                                    # corners open onto both neighbouring sides: no rails
    blk('RoofCorner', 3, 13, 16, 16); blk('RoofCornerRail', 3, 13, 16, 16 + RAIL, 5.0, 5.2, 'metal')     # the roof is the last flat and corner of the west side
    # ceiling with the hatch hole above the roof landing
    deco('CeilNear', (17.3, 0.5, 7.35), (0, 22.25, -3.975), 'dark'); deco('CeilFar', (17.3, 0.5, 5.35), (0, 22.25, 5.975), 'dark')
    deco('CeilL', (0.85, 0.5, 2.6), (-8.225, 22.25, 2.0), 'dark'); deco('CeilR', (13.85, 0.5, 2.6), (1.725, 22.25, 2.0), 'dark')
    deco('HatchLeafA', (2.6, 0.3, 1.3), (-6.5, 22.0, 1.35), 'metal', {'for': 'hatch_a'}); deco('HatchLeafB', (2.6, 0.3, 1.3), (-6.5, 22.0, 2.65), 'metal', {'for': 'hatch_b'})
    neon_bar('HatchRim', (2.7, 0.1, 0.1), (-6.5, 21.8, 0.7), 'cyan')
    # fan gates: three across the flats of sides A, B, C (hazard data on a node; the blades are separate meshes the game spins)
    for k, (axis, c) in enumerate((('x', (2.4, 6.5)), ('z', (6.5, -2.4)), ('x', (-2.4, -6.5)))):
        H = 4 * k + 4; ident = f'fan{k + 1}'; x, z = c
        for j, off in enumerate((-1.0, 0.0, 1.0)):
            px, pz = (x, z + off) if axis == 'x' else (x + off, z)
            sz1 = (0.06, 1.3, 0.16) if axis == 'x' else (1.3, 0.16, 0.06); sz2 = (0.06, 0.16, 1.3) if axis == 'x' else (0.16, 1.3, 0.06)
            deco(f'{ident}_b{j}a', sz1, (px, H + 0.7, pz), 'metal', {'for': ident}); deco(f'{ident}_b{j}b', sz2, (px, H + 0.7, pz), 'metal', {'for': ident})
            deco(f'{ident}_hub{j}', (0.14, 0.14, 0.14), (px, H + 0.7, pz), 'rust')
        for s in (-1, 1):
            px, pz = (x, z + s * 1.45) if axis == 'x' else (x + s * 1.45, z)
            deco(f'{ident}_post{s}', (0.2, 1.9, 0.2), (px, H + 0.95, pz), 'metal')
        lx, lz = (x, z) if axis == 'x' else (x, z)
        neon_bar(f'{ident}_on', (0.2, 0.14, 3.0) if axis == 'x' else (3.0, 0.14, 0.2), (lx, H + 1.95, lz), 'pink', {'for': ident + '_on'})
        neon_bar(f'{ident}_off', (0.2, 0.14, 3.0) if axis == 'x' else (3.0, 0.14, 0.2), (lx, H + 1.95, lz), 'green', {'for': ident + '_off'})
        hx, hz = (0.5, 1.5) if axis == 'x' else (1.5, 0.5)
        point(ident, (x, H, z), 'fan', {'id': ident, 'axis': axis, 'period': (5.0, 4.6, 5.6)[k], 'on': (2.6, 2.2, 3.2)[k], 'phase': (0.0, 1.7, 3.1)[k], 'hx': hx, 'hz': hz, 'h': 1.4})
        bx, bz = (x - 1.8, z) if axis == 'x' and k == 0 else ((x, z + 1.8) if axis == 'z' else (x + 1.8, z))
        point(f'Back{k + 1}', (bx, H, bz), 'checkpoint', {'id': f'back_{ident}', 'heading': (-math.pi / 2, 0.0, math.pi / 2)[k]})
    # perches, rests, the breaker and the hatch
    solid('LobbyCrate', (1.2, 0.7, 1.2), (-2.4, 0.35, 0.2), 'wood'); solid('LobbyCrateA', (1.2, 0.7, 1.2), (3, 0.35, -1.4), 'wood'); solid('LobbyCrateB', (1.2, 1.4, 1.2), (3, 0.7, -2.6), 'wood')
    solid('CrateC', (1.2, 12.8, 1.0), (-4, 6.4, -7.3), 'wood'); solid('CrateRoof', (0.9, 16.8, 0.9), (-7.3, 8.4, 5.0), 'wood')
    for id_, x, y, z in (('mem9', -2.4, 0.7, 0.2), ('mem10', 3, 1.4, -2.6), ('mem11', -4, 12.8, -7.3), ('mem12', -7.3, 16.8, 5.0)):
        shard('Shard_' + id_, x, y, z, id_); point('Mem_' + id_, (x, y, z), 'memory', {'id': id_})
    deco('Cushion5', (1.4, 0.22, 1.2), (-3.5, 0.11, -3.5), 'cushion'); point('Nap5', (-3.5, 0, -3.5), 'checkpoint', {'id': 'nap5', 'what': 'nap'})
    deco('Cushion6', (1.4, 0.22, 1.2), (6.5, 8.11, -6.5), 'cushion'); point('Nap6', (6.5, 8, -6.5), 'checkpoint', {'id': 'nap6', 'what': 'nap'})
    deco('BreakerBox', (0.4, 1.4, 0.8), (-8.1, 16.7, 6.8), 'rust'); neon_bar('BreakerLed', (0.05, 0.12, 0.12), (-7.88, 17.2, 6.8), 'yellow')
    point('BreakerUse', (-7.0, 16, 6.8), 'interact', {'id': 'breaker', 'what': 'breaker'}); point('HatchUse', (-6.5, 16, 2.2), 'interact', {'id': 'hatch', 'what': 'hatch'})
    point('Hatch', (-6.5, 22, 2.0), 'focus', {'id': 'hatch'})
    for id_, variant, x, z, f, tint in (('mabel', 'elder', -7.2, 4.0, (0.7, -2), '#f0d8ff'), ('oda', 'elder', -5.8, 4.4, (-0.7, -2.4), '#e6e6e6'), ('bolt', 'barrel', -6.5, 7.4, (0, -5.4), '#ffc8d8'), ('pim', 'slim', -7.2, 6.2, (0.7, -4.2), '#c8f0ff'), ('rook', 'barrel', -5.8, 6.0, (-0.7, -4), '#ffd6a8')):
        point(f'Finale_{id_}', (x, 16, z), 'finale', {'id': id_, 'variant': variant, 'heading': face(*f), 'tint': tint})
    point('Top', (-6.5, 16, 3.5), 'trigger', {'id': 'tower_top', 'sx': 1.6, 'sz': 3.4})
    point('Spawn', (0, 0, 2.5), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 2.0), 'checkpoint', {'id': 'start'})
    light('LightLobby', (0, 3.5, 0), '#34e1ff', 14, 18); light('LightMid', (0, 12, 0), '#ff3fa4', 16, 18); light('LightRoof', (-6.5, 18.5, 3.5), '#ffd9a0', 14, 12)
    for i, y in enumerate((2, 6, 10, 14, 18)): neon_bar(f'Strip{i}', (0.1, 0.1, 6.0), (-8.3, y, 0), ('cyan', 'pink')[i % 2])
    point('Fog', (0, 0, 0), 'fog', {'color': '#bda7d9', 'near': 12.0, 'far': 46.0}); point('Music', (0, 0, 0), 'music', {'mood': 'tower'})


def garden():
    """Firefly Garden: a rooftop greenhouse garden at dusk. Three small jobs (water the beds, hang the lantern, bring the yarn) open the greenhouse door."""
    floor('Floor', 22, 33, (0, 0, -5.25), '#c9dfb6', 0.12, 41)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -10.0, 'maxx': 10.0, 'minz': -21.5, 'maxz': 11.0})
    # hedges all round (solid, soft), with the greenhouse door at the far end
    for i, z in enumerate(range(10, -20, -3)):
        solid(f'HedgeL{i}', (0.9, 1.1, 3.0), (-10.4, 0.55, z - 0.5), 'plant'); solid(f'HedgeR{i}', (0.9, 1.1, 3.0), (10.4, 0.55, z - 0.5), 'plant')
    solid('HedgeBack', (22, 1.1, 0.9), (0, 0.55, 11.5), 'plant')
    for s in (-1, 1): solid(f'GhWall{s}', (6.8, 3.4, 0.5), (s * 6.8, 1.7, -19.4), 'lilac'); solid(f'GhPost{s}', (0.5, 4.2, 0.5), (s * 3.3, 2.1, -19.4), 'wood')
    solid('GhBeam', (7.0, 0.4, 0.5), (0, 4.0, -19.4), 'wood', is_solid=False)
    solid('Gate', (6.0, 3.4, 0.3), (0, 1.7, -19.4), 'wood', {'kind': 'solid', 'door': 'gate'}); neon_bar('GateBar', (4.0, 0.12, 0.05), (0, 2.9, -19.2), 'yellow', {'for': 'gate'})
    point('End', (0, 0, -21.0), 'trigger', {'id': 'end', 'sx': 3.0, 'sz': 0.9})
    # the pond with lily pads
    solid('PondRim', (4.6, 0.3, 3.4), (-6.4, 0.15, 5.0), 'concrete'); neon_bar('Water', (4.0, 0.06, 2.8), (-6.4, 0.31, 5.0), 'cyan')
    for i, (x, z) in enumerate(((-7.2, 4.6), (-5.6, 5.4), (-6.6, 5.9))): neon_ball(f'Pad{i}', 0.2, (x, 0.34, z), 'green', (1, 0.15, 1))
    # planters and flower beds
    for i, (x, z) in enumerate(((6.0, 7.5), (8.4, 4.0), (-2.5, 8.2), (-8.0, -1.0), (8.2, -8.5))):
        solid(f'Planter{i}', (2.2, 0.5, 1.2), (x, 0.25, z), 'wood'); bush(f'Bush{i}', (x, 0.7, z)); flowers(f'Flowers{i}', x, z + 0.2, 2.0, 0.8, 0.5, i + 1, 8)
    # task 1 - water: the watering can on the potting bench, and the dry bed that blooms
    solid('Bench1', (2.6, 0.6, 1.4), (6.6, 0.3, -2.0), 'wood'); drop_prop('CanProp', 6.6, 0.6, -2.0, 'can', 'cloth'); point('Can', (6.6, 0.6, -2.0), 'pickup', {'id': 'can'})
    solid('DryBed', (3.4, 0.5, 1.5), (-5.0, 0.25, -7.0), 'wood')
    for i in range(7): pipe_v(f'Wilt{i}', 0.28 - 0.03 * (i % 3), (-5.0 + (i - 3) * 0.42, 0.64 - 0.015 * (i % 3), -7.0 + ((i * 5) % 3 - 1) * 0.3), 0.014, 'rust', {'for': 'off_water'})
    flowers('Bloom', -5.0, -7.0, 3.0, 1.1, 0.5, 9, 14, extras={'for': 'on_water'})
    point('WaterUse', (-5.0, 0, -5.4), 'interact', {'id': 'water', 'what': 'task'})
    # task 2 - lamp: the paper lantern up on a shelf, the lamp post that lights up
    solid('LampStep', (1.2, 0.6, 1.2), (-6.4, 0.3, -12.6), 'wood'); solid('LampShelf', (2.4, 1.2, 1.8), (-8.4, 0.6, -12.6), 'wood')
    neon_ball('LampProp', 0.2, (-8.4, 1.45, -12.6), 'pink', (1, 1.15, 1), {'for': 'lamp'}); point('Lamp', (-8.4, 1.2, -12.6), 'pickup', {'id': 'lamp'})
    solid('LampPost', (0.28, 2.6, 0.28), (0.0, 1.3, -11.0), 'metal'); deco('LampArm', (0.9, 0.1, 0.1), (0.4, 2.55, -11.0), 'metal')
    deco('LampOff', (0.34, 0.4, 0.34), (0.85, 2.3, -11.0), 'dark', {'for': 'off_lamp'}); neon_ball('LampOn', 0.26, (0.85, 2.3, -11.0), 'yellow', (1, 1.2, 1), {'for': 'on_lamp'})
    point('LampUse', (0.0, 0, -9.7), 'interact', {'id': 'lamp', 'what': 'task'}); light('LightLamp', (0.85, 2.4, -11.0), '#ffd9a0', 12, 9)
    # task 3 - yarn: a ball of yarn under the bench, Luma's knitting corner
    solid('GBench', (2.4, 0.5, 0.8), (3.0, 0.25, -14.0), 'wood'); yarn_ball('YarnProp', 1.0, 0.0, -13.6, 'yarn', 'cushion'); point('Yarn', (1.0, 0, -13.6), 'pickup', {'id': 'yarn'})
    solid('Rocker', (1.3, 0.55, 1.0), (7.4, 0.275, -14.6), 'cloth'); deco('RockerBack', (1.3, 0.8, 0.2), (7.4, 0.9, -15.0), 'cloth')
    solid('Basket', (0.8, 0.4, 0.8), (8.6, 0.2, -13.2), 'wood')
    deco('ScarfA', (2.6, 0.09, 0.5), (7.0, 0.22, -12.3), 'cushion', {'for': 'on_yarn'}); deco('ScarfB', (0.5, 0.09, 2.0), (5.9, 0.22, -13.2), 'lilac', {'for': 'on_yarn'})
    point('YarnUse', (6.0, 0, -12.2), 'interact', {'id': 'yarn', 'what': 'task'})
    # the picnic that appears when everything is done
    deco('Picnic', (3.0, 0.05, 2.4), (0, 0.04, -16.6), 'rose', {'for': 'picnic'}); deco('PicnicCake', (0.5, 0.4, 0.5), (0, 0.27, -16.6), 'lily', {'for': 'picnic'}); neon_ball('PicnicCandle', 0.07, (0, 0.55, -16.6), 'yellow', (1, 1.4, 1), {'for': 'picnic'})
    # Tinkers: Luma knits, Fig waves, Pom watches the pond
    npcs = [('luma', 'elder', 'sit', 7.4, -14.6, (-1, 0.5), '#f0d8ff'), ('fig', 'slim', 'wave', 2.0, 6.0, (-0.3, 1), '#ffe9a0'), ('pom', 'barrel', 'idle', -2.8, 4.2, (-1, 0), '#ffd6a8')]
    for id_, variant, anim, x, z, f, tint in npcs:
        point(f'Npc_{id_}', (x, 0, z), 'npc', {'id': id_, 'variant': variant, 'anim': anim, 'heading': face(*f), 'tint': tint}); npc_blocker(f'Block_{id_}', x, z)
    # rest, scratch, lights
    deco('Cushion', (1.4, 0.22, 1.2), (-8.0, 0.11, 8.6), 'cushion'); point('Nap7', (-8.0, 0, 8.6), 'checkpoint', {'id': 'nap7', 'what': 'nap'})
    solid('Post', (0.35, 1.0, 0.35), (8.4, 0.5, 0.2), 'rust'); point('PostScratch', (8.4, 0, 0.8), 'interact', {'id': 'post3', 'what': 'scratch'})
    for z in (6, -2, -10): string_lights(f'GStr{-z}', -9.8, z, 9.8, z, 3.2, 13, 0.55, ('yellow', 'pink', 'green'))
    for i, (x, z) in enumerate(((-4, 1), (3, 0), (-1, -6), (4, -7), (-3, -15), (3, -17))): lantern(f'GLan{i}', x, 2.6 + 0.2 * (i % 2), z, ('yellow', 'pink', 'green')[i % 3])
    for i, (x, z) in enumerate(((-9, 9.5), (9, 9.5), (9.2, -4), (-9.2, -15))): mushroom(f'GMush{i}', x, z, 1.3, ('cap', 'gold', 'blue', 'cap')[i])
    point('Spawn', (0, 0, 9), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 8.2), 'checkpoint', {'id': 'start'})
    light('LightWarm', (0, 3.2, 4), '#ffc680', 16, 18); light('LightMint', (-6, 3.0, -10), '#9fe8c0', 12, 14); light('LightRose', (6, 3.0, -12), '#ffa0c0', 12, 14)
    point('Fog', (0, 0, 0), 'fog', {'color': '#f4d2b8', 'near': 14.0, 'far': 64.0}); point('Music', (0, 0, 0), 'music', {'mood': 'garden'})

def cafe():
    """The Yarn Cafe: a warm room after hours. Three small jobs (milk for the saucer, a blanket for the dozing Tinker, a log for the hearth), then everyone goes to sleep."""
    floor('Floor', 17, 21, (0, 0, -1.0), '#c48a5c', 0.10, 51)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -7.8, 'maxx': 7.8, 'minz': -11.0, 'maxz': 9.0})
    solid('WallL', (0.5, 5, 21), (-8.25, 2.5, -1), 'cloth'); solid('WallR', (0.5, 5, 21), (8.25, 2.5, -1), 'cloth')
    solid('WallBack', (17, 5, 0.5), (0, 2.5, -11.55), 'lilac'); solid('WallFront', (17, 5, 0.5), (0, 2.5, 9.55), 'cloth')
    for z in (-9.0, -3.0, 3.0): deco(f'Wain{z}', (0.1, 1.1, 5.4), (-7.95, 0.55, z), 'wood'); deco(f'WainR{z}', (0.1, 1.1, 5.4), (7.95, 0.55, z), 'wood')
    # the big round window with the moon, the hearth and its chimney breast
    neon_ball('Moon', 0.9, (-8.0, 2.8, 2.0), 'yellow', (0.1, 1, 1)); neon_bar('WindowFrame', (0.1, 2.4, 2.4), (-7.95, 2.8, 2.0), 'cyan')
    solid('Hearth', (3.2, 1.3, 0.9), (0, 0.65, -10.9), 'brick'); solid('Chimney', (2.0, 3.2, 0.7), (0, 2.9, -11.1), 'brick', is_solid=False)
    deco('HearthMouth', (1.7, 0.8, 0.1), (0, 0.55, -10.42), 'dark')
    neon_ball('Fire', 0.42, (0, 0.5, -10.3), 'yellow', (1.2, 0.9, 0.3), {'for': 'on_log'}); neon_ball('FireTip', 0.26, (0.1, 0.78, -10.28), 'pink', (0.9, 1.4, 0.3), {'for': 'on_log'}); neon_ball('FireSpark', 0.14, (-0.35, 0.42, -10.28), 'yellow', (1, 1.2, 0.4), {'for': 'on_log'})
    deco('Ash', (1.1, 0.14, 0.2), (0, 0.2, -10.38), 'dark', {'for': 'off_log'})
    light('LightHearth', (0, 1.4, -9.2), '#ff9a5a', 16, 14)
    # the counter, a stool and the milk jug on top
    solid('Counter', (4.4, 1.1, 1.3), (4.9, 0.55, -7.0), 'wood'); solid('CounterL', (1.3, 1.1, 3.0), (7.15, 0.55, -4.8), 'wood')
    solid('Stool', (1.0, 0.55, 1.0), (1.9, 0.275, -7.0), 'terracotta')
    drop_prop('MilkProp', 4.0, 1.1, -7.0, 'milk', 'lily'); point('Milk', (4.0, 1.1, -7.0), 'pickup', {'id': 'milk'})
    for i, x in enumerate((5.4, 6.0, 6.6)): deco(f'Cup{i}', (0.22, 0.2, 0.22), (x, 1.2, -7.0), 'rose')
    # task 1 - milk: Wren's saucer by the window
    deco('Saucer', (0.9, 0.06, 0.9), (-5.2, 0.05, -5.4), 'lily'); deco('SaucerMilk', (0.7, 0.05, 0.7), (-5.2, 0.1, -5.4), 'lily', {'for': 'on_milk'})
    point('MilkUse', (-4.2, 0, -5.4), 'interact', {'id': 'milk', 'what': 'task'})
    # task 2 - blanket: the folded blanket on a chair, the dozing Tinker in the armchair
    solid('BlanketChair', (1.2, 0.5, 1.2), (6.2, 0.25, 4.4), 'cloth'); deco('BlanketProp', (0.7, 0.18, 0.5), (6.2, 0.59, 4.4), 'lilac', {'for': 'blanket'}); point('Blanket', (6.2, 0.5, 4.4), 'pickup', {'id': 'blanket'})
    armchair('Armchair', -5.4, 1.6, 1, 'cushion'); deco('Covered', (1.2, 0.2, 0.9), (-5.4, 0.62, 1.7), 'lilac', {'for': 'on_blanket'})
    point('BlanketUse', (-3.9, 0, 1.6), 'interact', {'id': 'blanket', 'what': 'task'})
    # task 3 - log: the log basket by the door, the hearth
    solid('LogBasket', (0.9, 0.45, 0.9), (-6.4, 0.225, 6.6), 'wood'); deco('LogProp', (0.5, 0.2, 0.2), (-6.4, 0.55, 6.6), 'wood', {'for': 'log'}); point('Log', (-6.4, 0.45, 6.6), 'pickup', {'id': 'log'})
    point('LogUse', (0, 0, -9.0), 'interact', {'id': 'log', 'what': 'task'})
    # tables and the rug, the big sleepy cushion pile in the middle
    for i, (x, z) in enumerate(((-2.8, -3.0), (2.8, -2.0), (3.6, 3.0), (-1.2, 4.8))): table_round(f'Table{i}', x, z)
    deco('Rug', (5.2, 0.04, 3.6), (0, 0.03, 0.6), 'rose'); deco('RugMid', (3.4, 0.05, 2.0), (0, 0.04, 0.6), 'lily')
    deco('CushionPile', (1.8, 0.3, 1.5), (0, 0.19, 0.6), 'cushion'); point('Dream', (0, 0, 0.6), 'interact', {'id': 'dream', 'what': 'dream'})
    # Tinkers: Cosmo behind the counter, Wren by the saucer, Dune dozing
    npcs = [('cosmo', 'boxy', 'talk', 4.9, -8.6, (0, 1), '#ffe9a0'), ('wren', 'slim', 'sit', -6.2, -5.4, (1, 0), '#c8f0ff'), ('dune', 'elder', 'sit', -5.4, 1.2, (1, 0.2), '#e6e6e6')]
    for id_, variant, anim, x, z, f, tint in npcs:
        point(f'Npc_{id_}', (x, 0, z), 'npc', {'id': id_, 'variant': variant, 'anim': anim, 'heading': face(*f), 'tint': tint}); npc_blocker(f'Block_{id_}', x, z)
    # lights and bits
    for i, x in enumerate(range(-6, 7, 3)): lantern(f'CLan{i}', x, 3.4 + 0.2 * (i % 2), -1.0 + 5 * (i % 2), ('yellow', 'pink', 'yellow')[i % 3])
    string_lights('CStrA', -7.8, -10.8, 7.8, -10.8, 3.8, 15, 0.5); string_lights('CStrB', -7.8, 8.8, 7.8, 8.8, 3.8, 15, 0.5, ('pink', 'yellow', 'green'))
    for i, (x, z) in enumerate(((-7.2, 8.0), (7.2, 8.0), (7.2, -10.0))): pot(f'CPot{i}', (x, 0.18, z), {}); flowers(f'CFl{i}', x, z, 0.3, 0.3, 0.36, i + 7, 4)
    solid('Shelf', (3.0, 2.2, 0.5), (-4.5, 1.1, -11.2), 'wood', is_solid=False)
    deco('Cushion', (1.4, 0.22, 1.2), (6.4, 0.11, 7.8), 'cushion'); point('Nap8', (6.4, 0, 7.8), 'checkpoint', {'id': 'nap8', 'what': 'nap'})
    solid('Post', (0.35, 1.0, 0.35), (-7.2, 0.5, -9.4), 'rust'); point('PostScratch', (-6.5, 0, -9.0), 'interact', {'id': 'post4', 'what': 'scratch'})
    point('Spawn', (0, 0, 7.6), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 6.8), 'checkpoint', {'id': 'start'})
    light('LightCosy', (0, 3.4, 2), '#ffc680', 14, 18); light('LightPinkC', (5, 3.0, -2), '#ffa0c0', 10, 12)
    point('Fog', (0, 0, 0), 'fog', {'color': '#e8cbc2', 'near': 14.0, 'far': 60.0}); point('Music', (0, 0, 0), 'music', {'mood': 'cafe'})

# ---------------------------------------------------------------- v1.6 additions (Quiet mornings: Dawn Bakery, Lantern Library, Lantern Canal)
def room_shell(floor_col, wall_pal, back_pal, noise_seed, z_back=-11.0, z_front=9.0):
    """A warm indoor room like the cafe: floor, four walls, bounds."""
    floor('Floor', 17, 21, (0, 0, -1.0), floor_col, 0.10, noise_seed)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -7.8, 'maxx': 7.8, 'minz': z_back - 0.8, 'maxz': z_front})
    solid('WallL', (0.5, 5, 21), (-8.25, 2.5, -1), wall_pal); solid('WallR', (0.5, 5, 21), (8.25, 2.5, -1), wall_pal)
    solid('WallFront', (17, 5, 0.5), (0, 2.5, 9.55), wall_pal)

def door_out(color):
    """The door at the back of a room: it opens when the three jobs are done; a trigger just beyond it leads on."""
    solid('WallBackL', (6.5, 5, 0.5), (-5.25, 2.5, -11.55), 'lilac'); solid('WallBackR', (6.5, 5, 0.5), (5.25, 2.5, -11.55), 'lilac'); solid('Lintel', (4.0, 2.0, 0.5), (0, 4.0, -11.55), 'lilac', is_solid=False)
    solid('Gate', (4.0, 3.0, 0.3), (0, 1.5, -11.3), 'wood', {'kind': 'solid', 'door': 'gate'}); neon_bar('GateBar', (3.0, 0.12, 0.05), (0, 2.6, -11.1), color, {'for': 'gate'})
    point('End', (0, 0, -11.9), 'trigger', {'id': 'end', 'sx': 2.2, 'sz': 0.6})

def tinkers(npcs):
    for id_, variant, anim, x, z, f, tint in npcs:
        point(f'Npc_{id_}', (x, 0, z), 'npc', {'id': id_, 'variant': variant, 'anim': anim, 'heading': face(*f), 'tint': tint}); npc_blocker(f'Block_{id_}', x, z)

def bakery():
    """Dawn Bakery: flour, a warm oven and a queue of one. Three jobs (knead the dough, bake the tray, bring the loaf) open the door."""
    room_shell('#e6c79c', 'cloth', 'lilac', 61)
    for z in (-9.0, -3.0, 3.0): deco(f'Wain{z}', (0.1, 1.1, 5.4), (-7.95, 0.55, z), 'wood'); deco(f'WainR{z}', (0.1, 1.1, 5.4), (7.95, 0.55, z), 'wood')
    door_out('yellow')
    neon_ball('Sun', 0.9, (-8.0, 2.8, 2.0), 'yellow', (0.1, 1, 1)); neon_bar('WindowFrame', (0.1, 2.4, 2.4), (-7.95, 2.8, 2.0), 'pink')
    # the big brick oven on the right-hand wall, its mouth and fire
    solid('Oven', (1.6, 1.8, 3.0), (7.0, 0.9, -6.0), 'brick'); solid('OvenHood', (1.2, 1.6, 2.2), (7.2, 2.6, -6.0), 'brick', is_solid=False)
    deco('OvenMouth', (0.1, 0.9, 1.5), (6.18, 0.9, -6.0), 'dark', {'for': 'off_bake'}); neon_ball('OvenFire', 0.38, (6.25, 0.8, -6.0), 'yellow', (0.3, 0.9, 1.2), {'for': 'on_bake'}); neon_ball('OvenGlow', 0.22, (6.22, 0.95, -5.7), 'pink', (0.3, 1.2, 0.9), {'for': 'on_bake'})
    light('LightOven', (5.6, 1.4, -6.0), '#ff9a5a', 14, 12)
    point('BakeUse', (5.0, 0, -6.0), 'interact', {'id': 'bake', 'what': 'task'})
    # task 1 - dough: a sack of flour by the door, the kneading table that fills with dough
    solid('FlourStep', (1.0, 0.45, 1.0), (-6.4, 0.225, 6.8), 'wood'); drop_prop('FlourProp', -6.4, 0.45, 6.8, 'flour', 'lily'); point('Flour', (-6.4, 0.45, 6.8), 'pickup', {'id': 'flour'})
    solid('KneadTable', (3.4, 0.9, 1.5), (-1.0, 0.45, -2.2), 'wood')
    for i, x in enumerate((-2.0, -1.0, 0.0)): deco(f'Dough{i}', (0.7, 0.28, 0.55), (x, 1.04, -2.2), 'lily', {'for': 'on_dough'}); deco(f'Dust{i}', (0.5, 0.02, 0.4), (x + 0.2, 0.92, -1.8), 'lily', {'for': 'off_dough'})
    point('DoughUse', (-1.0, 0, -0.6), 'interact', {'id': 'dough', 'what': 'task'})
    # task 2 - bake: the tray on the shelf (hop on the crate), then into the oven
    solid('TrayCrate', (1.2, 0.55, 1.2), (-5.6, 0.275, -8.4), 'wood'); solid('TrayShelf', (2.4, 1.1, 1.6), (-7.0, 0.55, -8.4), 'wood')
    deco('TrayProp', (0.7, 0.08, 0.5), (-7.0, 1.14, -8.4), 'metal', {'for': 'tray'}); point('Tray', (-7.0, 1.1, -8.4), 'pickup', {'id': 'tray'})
    # task 3 - serve: the warm loaf on the cooling rack, Bun waits at the counter window
    solid('Rack', (2.2, 0.7, 0.9), (3.6, 0.35, 5.6), 'wood'); deco('LoafProp', (0.6, 0.28, 0.36), (3.6, 0.84, 5.6), 'sun', {'for': 'loaf'}); point('Loaf', (3.6, 0.75, 5.6), 'pickup', {'id': 'loaf'})
    solid('Counter', (4.4, 1.1, 1.2), (-3.2, 0.55, -8.8), 'wood'); solid('CounterR', (1.2, 1.1, 3.4), (-5.4, 0.55, -6.6), 'wood')
    for i, x in enumerate((-4.6, -3.6, -2.6)): deco(f'Bun{i}', (0.34, 0.22, 0.34), (x, 1.2, -8.8), 'sun')
    deco('Basket', (0.9, 0.3, 0.9), (-1.2, 1.25, -8.8), 'wood'); deco('BasketLoaf', (0.7, 0.2, 0.3), (-1.2, 1.45, -8.8), 'sun', {'for': 'on_serve'})
    point('ServeUse', (-3.2, 0, -7.4), 'interact', {'id': 'serve', 'what': 'task'})
    # the picnic that appears when everything is done: a tray of warm rolls by the door
    deco('Picnic', (3.0, 0.05, 2.4), (0, 0.04, -9.6), 'rose', {'for': 'picnic'}); deco('PicnicCake', (0.5, 0.4, 0.5), (0, 0.27, -9.6), 'sun', {'for': 'picnic'})
    tinkers([('bun', 'barrel', 'talk', -3.2, -9.9, (0, 1), '#ffe0b0'), ('crumb', 'slim', 'sit', -6.4, -1.6, (1, 0), '#ffd0d8')])
    for i, (x, z) in enumerate(((-2.8, 2.2), (2.6, 1.0), (3.4, -2.4))): table_round(f'Table{i}', x, z)
    solid('SackA', (0.9, 0.7, 0.8), (6.2, 0.35, 3.4), 'lily'); solid('SackB', (0.9, 0.5, 0.8), (6.2, 0.25, 4.5), 'lily')
    deco('Cushion', (1.4, 0.22, 1.2), (6.0, 0.11, 7.6), 'cushion'); point('Nap9', (6.0, 0, 7.6), 'checkpoint', {'id': 'nap9', 'what': 'nap'})
    solid('Post', (0.35, 1.0, 0.35), (-7.2, 0.5, 8.2), 'rust'); point('PostScratch', (-6.5, 0, 8.2), 'interact', {'id': 'post5', 'what': 'scratch'})
    for i, x in enumerate(range(-6, 7, 3)): lantern(f'BLan{i}', x, 3.4 + 0.2 * (i % 2), -1.0 + 5 * (i % 2), ('yellow', 'pink', 'yellow')[i % 3])
    string_lights('BStrA', -7.8, 8.8, 7.8, 8.8, 3.8, 15, 0.5, ('pink', 'yellow', 'green'))
    point('Spawn', (0, 0, 7.6), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 6.8), 'checkpoint', {'id': 'start'})
    light('LightCosyB', (0, 3.4, 2), '#ffc680', 14, 18); light('LightRoseB', (-5, 3.0, -2), '#ffa0c0', 10, 12)
    point('Fog', (0, 0, 0), 'fog', {'color': '#f6d6bc', 'near': 14.0, 'far': 60.0}); point('Music', (0, 0, 0), 'music', {'mood': 'bakery'})

def library():
    """Lantern Library: tall shelves, a ladder and a sleepy reader. Three jobs (shelve the book, light the candle, bring the tea) open the door."""
    room_shell('#cfa070', 'cloth', 'lilac', 71)
    door_out('violet')
    for z in (-9.0, -3.0, 3.0): deco(f'Wain{z}', (0.1, 1.1, 5.4), (-7.95, 0.55, z), 'wood'); deco(f'WainR{z}', (0.1, 1.1, 5.4), (7.95, 0.55, z), 'wood')
    # tall bookcases (solid) in two rows, books in colours along them
    for i, (x, z) in enumerate(((-6.4, -2.0), (-6.4, 2.6), (6.4, -3.0), (6.4, 1.6), (-2.6, -7.6), (2.6, -7.6))):
        w, d = ((1.0, 3.6) if abs(x) > 5 else (3.6, 1.0))
        solid(f'Case{i}', (w, 3.0, d), (x, 1.5, z), 'wood')
        for k in range(6):
            h = 0.5 + (k % 3) * 0.12; col = ('rose', 'sun', 'lilac', 'plant', 'cloth', 'terracotta')[k]; y = 1.2 + (k % 2) * 0.9
            if abs(x) > 5: deco(f'Spine{i}_{k}', (0.1, h, 0.34), (x - (0.55 if x > 0 else -0.55), y, z - 1.4 + k * 0.56), col)
            else: deco(f'Spine{i}_{k}', (0.34, h, 0.1), (x - 1.4 + k * 0.56, y, z + 0.55), col)
    # task 1 - shelve: the book lies on the reading table; the gap in the bookcase gets its spine back
    solid('ReadTable', (2.4, 0.8, 1.4), (0, 0.4, 2.6), 'wood'); deco('BookProp', (0.5, 0.1, 0.38), (0, 0.85, 2.6), 'rose', {'for': 'book'}); point('Book', (0, 0.8, 2.6), 'pickup', {'id': 'book'})
    deco('Gap', (0.12, 0.7, 0.4), (-5.85, 1.6, 2.6), 'dark', {'for': 'off_shelve'}); deco('GapBook', (0.12, 0.7, 0.4), (-5.85, 1.6, 2.6), 'rose', {'for': 'on_shelve'})
    point('ShelveUse', (-4.8, 0, 2.6), 'interact', {'id': 'shelve', 'what': 'task'})
    # task 2 - glow: a candle on the high desk (hop on the step), the reading lamp that lights up
    solid('DeskStep', (1.2, 0.55, 1.2), (4.6, 0.275, 6.6), 'wood'); solid('Desk', (2.6, 1.1, 1.4), (6.4, 0.55, 6.6), 'wood')
    deco('CandleProp', (0.14, 0.3, 0.14), (6.0, 1.25, 6.6), 'lily', {'for': 'candle'}); point('Candle', (6.0, 1.1, 6.6), 'pickup', {'id': 'candle'})
    solid('LampStand', (0.25, 2.0, 0.25), (-1.0, 1.0, -4.4), 'metal'); deco('LampShadeOff', (0.8, 0.5, 0.8), (-1.0, 2.2, -4.4), 'dark', {'for': 'off_glow'}); neon_ball('LampShadeOn', 0.42, (-1.0, 2.2, -4.4), 'yellow', (1, 0.8, 1), {'for': 'on_glow'})
    light('LightReading', (-1.0, 2.0, -4.4), '#ffd9a0', 12, 9); point('GlowUse', (-1.0, 0, -3.0), 'interact', {'id': 'glow', 'what': 'task'})
    # task 3 - brew: the tea cup on the trolley, the reader in the armchair
    solid('Trolley', (1.6, 0.8, 0.9), (-4.6, 0.4, 7.0), 'metal'); deco('CupProp', (0.2, 0.2, 0.2), (-4.6, 0.9, 7.0), 'lily', {'for': 'cup'}); deco('Pot', (0.34, 0.3, 0.34), (-4.0, 0.95, 7.0), 'rose'); point('Cup', (-4.6, 0.8, 7.0), 'pickup', {'id': 'cup'})
    armchair('Armchair', 3.6, -3.4, 1, 'cushion'); deco('Steam', (0.18, 0.5, 0.18), (3.6, 1.1, -3.1), 'lily', {'for': 'on_brew'})
    point('BrewUse', (2.2, 0, -3.4), 'interact', {'id': 'brew', 'what': 'task'})
    deco('Picnic', (3.0, 0.05, 2.4), (0, 0.04, -9.6), 'lilac', {'for': 'picnic'}); deco('PicnicCake', (0.5, 0.4, 0.5), (0, 0.27, -9.6), 'rose', {'for': 'picnic'})
    tinkers([('quill', 'elder', 'sit', 3.6, -3.8, (-1, 0.3), '#d8d0ff'), ('ivy', 'slim', 'wave', -2.2, 5.0, (0.3, -1), '#c8f0c8')])
    deco('Rug', (5.2, 0.04, 3.6), (0, 0.03, 0.4), 'lilac'); deco('RugMid', (3.4, 0.05, 2.0), (0, 0.04, 0.4), 'rose')
    deco('Cushion', (1.4, 0.22, 1.2), (-6.2, 0.11, 7.8), 'cushion'); point('Nap10', (-6.2, 0, 7.8), 'checkpoint', {'id': 'nap10', 'what': 'nap'})
    solid('Post', (0.35, 1.0, 0.35), (7.2, 0.5, -9.4), 'rust'); point('PostScratch', (6.5, 0, -9.0), 'interact', {'id': 'post6', 'what': 'scratch'})
    for i, x in enumerate(range(-6, 7, 3)): lantern(f'LLan{i}', x, 3.4 + 0.2 * (i % 2), -1.0 + 5 * (i % 2), ('violet', 'yellow', 'pink')[i % 3])
    point('Spawn', (0, 0, 7.6), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 6.8), 'checkpoint', {'id': 'start'})
    light('LightLib', (0, 3.4, 2), '#ffd0a0', 14, 18); light('LightViolet', (-5, 3.0, -2), '#c0a8ff', 10, 12)
    point('Fog', (0, 0, 0), 'fog', {'color': '#e8d2c8', 'near': 14.0, 'far': 60.0}); point('Music', (0, 0, 0), 'music', {'mood': 'library'})

def canal():
    """Lantern Canal: a quiet stream at sunrise. Three jobs (float the boat, lay the plank, feed the ducks), then watch the sun come up from the bench."""
    floor('Floor', 22, 30, (0, 0, -3.0), '#c9d3c0', 0.12, 81)
    empty('Bounds', (0, 0, 0), {'kind': 'bounds', 'minx': -10.0, 'maxx': 10.0, 'minz': -17.0, 'maxz': 10.0})
    for i, z in enumerate(range(9, -17, -3)):
        solid(f'HedgeL{i}', (0.9, 1.1, 3.0), (-10.4, 0.55, z - 0.5), 'plant'); solid(f'HedgeR{i}', (0.9, 1.1, 3.0), (10.4, 0.55, z - 0.5), 'plant')
    solid('HedgeBack', (22, 1.1, 0.9), (0, 0.55, 10.5), 'plant'); solid('HedgeFar', (22, 1.1, 0.9), (0, 0.55, -17.5), 'plant')
    # the canal runs left to right across the middle, with low stone rims; a stone bridge crosses at the right
    solid('RimN', (14.0, 0.35, 0.5), (-3.0, 0.175, -3.0), 'concrete'); solid('RimS', (14.0, 0.35, 0.5), (-3.0, 0.175, 1.0), 'concrete')
    neon_bar('Water', (14.0, 0.06, 3.4), (-3.0, 0.2, -1.0), 'cyan')
    deco('BridgeDeck', (3.0, 0.2, 4.6), (7.0, 0.25, -1.0), 'concrete'); deco('BridgeRailA', (3.0, 0.3, 0.18), (7.0, 0.55, -3.1), 'wood'); deco('BridgeRailB', (3.0, 0.3, 0.18), (7.0, 0.55, 1.1), 'wood')
    # task 1 - float: the paper boat on the south jetty, the water it sails on
    solid('Jetty', (2.4, 0.3, 1.4), (-6.0, 0.15, 3.2), 'wood'); deco('BoatProp', (0.5, 0.18, 0.28), (-6.0, 0.4, 3.2), 'lily', {'for': 'boat'}); point('Boat', (-6.0, 0.3, 3.2), 'pickup', {'id': 'boat'})
    deco('BoatOnWater', (0.8, 0.22, 0.4), (-3.0, 0.3, -1.0), 'lily', {'for': 'on_float'}); neon_ball('BoatLight', 0.1, (-3.0, 0.5, -1.0), 'yellow', (1, 1, 1), {'for': 'on_float'})
    point('FloatUse', (-3.0, 0, 2.0), 'interact', {'id': 'float', 'what': 'task'})
    # task 2 - span: a plank behind the lamp post; it spans the narrow side stream on the left
    solid('PlankStack', (1.6, 0.4, 0.8), (6.4, 0.2, 5.4), 'wood'); deco('PlankProp', (1.0, 0.06, 0.3), (6.4, 0.43, 5.4), 'sun', {'for': 'plank'}); point('Plank', (6.4, 0.4, 5.4), 'pickup', {'id': 'plank'})
    neon_bar('Side', (3.0, 0.05, 6.0), (-7.5, 0.18, -10.0), 'cyan'); solid('SideRimA', (0.3, 0.3, 6.0), (-9.1, 0.15, -10.0), 'concrete', is_solid=False); solid('SideRimB', (0.3, 0.3, 6.0), (-5.9, 0.15, -10.0), 'concrete', is_solid=False)
    deco('PlankOn', (3.4, 0.08, 1.0), (-7.5, 0.3, -9.0), 'sun', {'for': 'on_span'}); point('SpanUse', (-4.6, 0, -9.0), 'interact', {'id': 'span', 'what': 'task'})
    # task 3 - duck: a paper bag of crumbs on the bench; ducks come to the north bank
    solid('Bench', (2.2, 0.5, 0.7), (3.0, 0.25, -6.8), 'wood'); deco('CrumbProp', (0.3, 0.25, 0.2), (2.4, 0.62, -6.8), 'sun', {'for': 'crumbs'}); point('Crumbs', (2.4, 0.5, -6.8), 'pickup', {'id': 'crumbs'})
    for i, x in enumerate((-3.6, -2.6, -1.8)): deco(f'Duck{i}', (0.36, 0.26, 0.5), (x, 0.32, -2.1 + 0.2 * i), 'sun', {'for': 'on_duck'}); neon_ball(f'DuckHead{i}', 0.1, (x, 0.52, -2.3 + 0.2 * i), 'yellow', (1, 1, 1), {'for': 'on_duck'})
    point('DuckUse', (-2.6, 0, -4.0), 'interact', {'id': 'duck', 'what': 'task'})
    # the dream (a sunrise from the bench)
    deco('Picnic', (3.0, 0.05, 2.4), (0, 0.04, -13.0), 'rose', {'for': 'picnic'}); solid('SunBench', (2.4, 0.5, 0.8), (0, 0.25, -14.6), 'wood'); deco('BenchCushion', (1.8, 0.2, 0.7), (0, 0.6, -14.6), 'cushion')
    point('Dream', (0, 0, -13.2), 'interact', {'id': 'dream', 'what': 'dream'}); neon_ball('Sunrise', 1.4, (0, 2.4, -17.0), 'yellow', (1, 1, 0.2))
    tinkers([('skiff', 'boxy', 'sit', -6.0, 4.6, (0, -1), '#cfe9ff'), ('reed', 'slim', 'idle', 7.0, -3.6, (-1, 0.5), '#e0ffc8')])
    deco('Cushion', (1.4, 0.22, 1.2), (-8.0, 0.11, 8.4), 'cushion'); point('Nap11', (-8.0, 0, 8.4), 'checkpoint', {'id': 'nap11', 'what': 'nap'})
    solid('Post', (0.35, 1.0, 0.35), (8.4, 0.5, 6.2), 'rust'); point('PostScratch', (8.4, 0, 6.8), 'interact', {'id': 'post7', 'what': 'scratch'})
    for z in (7, -8, -14): string_lights(f'CnStr{-z}', -9.8, z, 9.8, z, 3.0, 13, 0.55, ('yellow', 'pink', 'cyan'))
    for i, (x, z) in enumerate(((-4, 5), (3, 6), (-1, -8), (5, -10), (-6, -13), (6, -14))): lantern(f'CnLan{i}', x, 2.4 + 0.2 * (i % 2), z, ('yellow', 'pink', 'green')[i % 3])
    for i, (x, z) in enumerate(((-9, 9), (9, 9), (-9.2, -16), (9.2, -16))): mushroom(f'CnMush{i}', x, z, 1.3, ('cap', 'gold', 'blue', 'cap')[i])
    point('Spawn', (0, 0, 8.2), 'spawn', {'heading': 0.0}); point('Start', (0, 0, 7.4), 'checkpoint', {'id': 'start'})
    light('LightDawn', (0, 3.4, 2), '#ffcf9a', 16, 20); light('LightMintC', (-6, 3.0, -8), '#a8e8d0', 12, 14); light('LightRoseC', (6, 3.0, -10), '#ffb0c8', 12, 14)
    point('Fog', (0, 0, 0), 'fog', {'color': '#f6d8c4', 'near': 14.0, 'far': 64.0}); point('Music', (0, 0, 0), 'music', {'mood': 'canal'})

{'rooftop': rooftop, 'alley': alley, 'market': market, 'undercroft': undercroft, 'tower': tower, 'garden': garden, 'cafe': cafe, 'bakery': bakery, 'library': library, 'canal': canal}[CH]()
getattr(dress, CH)()
finish(opt('--out', os.path.join(HERE, '..', 'models', f'level-{CH}.glb')), dress.SKY[CH], dress.WET.get(CH, 0), quick='--quick' in sys.argv)
