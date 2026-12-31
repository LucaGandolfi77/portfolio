import hero, tin, court, beasts, folk, moves, guests, foes
from lib import Animator
CAST = {'hero': hero.hero, 'guardia': tin.guardia, 'fuciliere': tin.fuciliere, 'valletto': tin.valletto, 'corazziere': tin.corazziere, 'contessa': tin.contessa, 'mastino': beasts.mastino,
        'velata': court.velata, 'palombaro': court.palombaro, 'ministro': court.ministro, 'maesta': court.maesta, 'corvo': beasts.corvo, 'ammiraglio': beasts.ammiraglio, 'generale': beasts.generale, 'matrioska': foes.matrioska, 'ambulante': foes.ambulante, 'campanaro': foes.campanaro, 'lampionaio': foes.lampionaio, 'anastasia': guests.anastasia, 'teffi': guests.teffi, 'achmatova': guests.achmatova, 'majakovskij': guests.majakovskij, 'prokofev': guests.prokofev, 'malevic': guests.malevic}
FACES = {'dunja': court.dunja, 'comitato': court.comitato, 'fuochista': court.fuochista}   # only ever seen as portraits
RIG = {'hero': lambda: folk.rig(skirt=True, beard=True, needle=True), 'mastino': beasts.hrig, 'corvo': beasts.crig, 'ammiraglio': beasts.arig, 'generale': beasts.grig, 'matrioska': foes.drig, 'ambulante': foes.qrig}
def rig_of(n): return RIG.get(n, folk.rig)()
CLIPS = {'matrioska': (foes.drig, lambda r: foes.dmoves(Animator(r, {}, {}, [], floor=False, auto_foot=False))), 'ambulante': (foes.qrig, lambda r: foes.qmoves(Animator(r, foes.QK, {}, foes.QF, auto_foot=False))),
         'human': (folk.rig, lambda r: moves.make(Animator(r, folk.KINDS, moves.STAND, folk.FEET, fix=folk.fix))), 'mastino': (beasts.hrig, lambda r: beasts.hmoves(Animator(r, beasts.HK, {}, beasts.HF, auto_foot=False))),
         'corvo': (beasts.crig, lambda r: beasts.cmoves(Animator(r, beasts.CK, {}, [], floor=False, auto_foot=False))), 'ammiraglio': (beasts.arig, lambda r: beasts.amoves(Animator(r, beasts.AK, {}, beasts.AF, auto_foot=False))), 'generale': (beasts.grig, lambda r: beasts.gmoves(Animator(r, {}, {}, [], floor=False, auto_foot=False)))}
