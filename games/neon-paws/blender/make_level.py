"""Builds a Neon Paws chapter as one GLB:  python3 make_level.py --chapter rooftop|alley|market|undercroft|tower
Collision is derived by the game from the bounds of every mesh tagged kind=solid; everything else is data nodes."""
import sys, math
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import reset, opt, export, tri_count, empty, G
CH = opt('--chapter', 'rooftop')
reset()
import kit                       # after reset(): the kit creates its materials on import
from kit import *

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

{'rooftop': rooftop, 'alley': alley, 'market': market, 'undercroft': undercroft, 'tower': tower}[CH]()
export(opt('--out', f'../models/level-{CH}.glb'))
