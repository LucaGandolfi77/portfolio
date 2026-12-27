import hero, tin, beasts, folk, moves
from lib import Animator
CAST = {'hero': hero.hero, 'guardia': tin.guardia, 'fuciliere': tin.fuciliere, 'valletto': tin.valletto, 'corazziere': tin.corazziere, 'contessa': tin.contessa, 'mastino': beasts.mastino}
RIG = {'hero': lambda: folk.rig(skirt=True, beard=True, needle=True), 'mastino': beasts.hrig}
def rig_of(n): return RIG.get(n, folk.rig)()
CLIPS = {'human': (folk.rig, lambda r: moves.make(Animator(r, folk.KINDS, moves.STAND, folk.FEET, fix=folk.fix))), 'mastino': (beasts.hrig, lambda r: beasts.hmoves(Animator(r, beasts.HK, {}, beasts.HF, auto_foot=False)))}
