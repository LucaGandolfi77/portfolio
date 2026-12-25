"""skeletons, clips and who uses them"""
from lib import *
import people as H, cast, moves, beasts as Q

def human(): return H.rig(), lambda r: (lambda A: (moves.make(A), A)[1])(Animator(r, H.KINDS, {}, H.FEET, fix=H.fix))
def quad(name, h, L, s):
    def go():
        r = Q.quad_rig(name, s=s, h=h, L=L)
        return r, lambda r: (lambda A: (Q.quad_moves(A), A)[1])(Animator(r, Q.QKINDS, {}, [(f'{a}ft.{b}', e, z * s) for a in 'fb' for b in 'LR' for e, z in ((True, .02), (False, .07))], auto_foot=False))
    return go
def serp(name, s, up):
    def go():
        r = make_rig(name, Q.snake_bones(s, up)[0]); return r, lambda r: (lambda A: (Q.snake_moves(A, up), A)[1])(Animator(r, Q.SKINDS, {}, [], floor=False, auto_foot=False))
    return go
def simple(name, bones, kinds, mv):
    def go(): r = make_rig(name, bones()); return r, lambda r: (lambda A: (mv(A), A)[1])(Animator(r, kinds, {}, [], floor=False, auto_foot=False))
    return go

RIGS = dict(human=human, croc=quad('croc', .30, 1.25, 1.0), maga=quad('maga', .30, 1.25, 2.3), herald=quad('herald', .78, 1.25, 1.55), ammit=quad('ammit', .78, 1.25, 1.75), cobra=serp('cobra', 1.0, 5), apep=serp('apep', 2.9, 5),
            scorpion=simple('scorpion', Q.scorp_bones, Q.CKINDS, Q.scorp_moves), ba=simple('ba', Q.ba_bones, Q.BKINDS, Q.ba_moves), cat=simple('cat', Q.cat_bones, Q.TKINDS, Q.cat_moves))
MODELS = {k: ('human', f) for k, f in cast.CAST.items()}
MODELS.update(croc=('croc', lambda p: Q.croc(p)), maga=('maga', lambda p: Q.croc(p, s=2.3, skin=(.07, .10, .09), gold=True)), herald=('herald', lambda p: Q.herald(p, 1.55)), ammit=('ammit', lambda p: Q.herald(p, 1.75, True)),
              cobra=('cobra', lambda p: Q.snake(p)), broodling=('cobra', lambda p: Q.snake(p, hood=False, c1=(.03, .03, .06), c2=(.20, .06, .28), belly=(.30, .10, .12))), serpent_gate=('cobra', lambda p: Q.snake(p, c1='granite', c2='gold', belly='stone', stone=True, crown=True)),
              apep=('apep', lambda p: Q.snake(p, 2.9, hood=False, c1=(.02, .022, .05), c2=(.16, .045, .20), belly=(.34, .12, .06), thick=1.45)), scorpion=('scorpion', Q.scorpion), ba=('ba', Q.ba), behemoth=('cat', Q.cat))
