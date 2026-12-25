"""What the people do. Times are fractions of the clip; `stride` = metres covered by one cycle.

Clips for the upper body only (aiming, shooting, listening, drinking) are written on standing legs: the game
layers them over whatever the legs are doing.
"""
import math
import numpy as np
from .rig import Track, DEFAULTS, solve_human, gait, HUMAN_BONES, PARENT, REST, quat

CLIPS = {}
S = lambda x: math.sin(2 * math.pi * x)
C = lambda x: math.cos(2 * math.pi * x)


def clip(name, dur, keys=(), loop=True, base=None, post=None, stride=0.0, upper=False, fps=None):
    d = dict(DEFAULTS)
    d.update(base or {})
    CLIPS[name] = dict(name=name, dur=dur, loop=loop, track=Track(keys, loop, d), post=post, stride=stride, upper=upper, fps=fps)


def solve(name, t):
    c = CLIPS[name]
    ch = c['track'].at(t)
    if c['post']:
        c['post'](t, ch)
    return solve_human(ch)


def locomotion(stride, duty, lift, bob, sway, lean, twist, arm, drop, toe=26, heel=16, flight=0.0, arms='both', wide=-.035, z0=-.10):
    def post(t, c):
        for k, ph in (('l', t), ('r', t + .5)):
            z, y, p = gait(ph, stride, duty, lift, toe, heel)
            c[k + 'fz'], c[k + 'fy'], c[k + 'fp'], c[k + 'fx'], c[k + 'fw'] = z + z0, y, p, wide, 4
        c['py'] += -drop + bob * -C(2 * (t - .04 - flight))
        c['px'] += sway * S(t + .02)
        c['prz'] += -2.6 * S(t) * (1 if flight == 0 else .7)
        c['prx'] += lean * .4
        c['sx'] += lean * .35
        c['cx'] += lean * .35 + 1.5 * C(2 * t)
        c['pry'] += -twist * C(t)
        c['cy'] += twist * 1.7 * C(t)
        c['hx'] += 1.5 * C(2 * t + .1)
        if arms != 'none':
            c['las'] += -arm * C(t)
            c['lae'] += arm * .35 * (1 - C(t))
            c['ras'] += arm * C(t)
            c['rae'] += arm * .35 * (1 + C(t))
        c['ty'] += .014 * C(2 * t + .15)
        c['ly'] += .014 * C(2 * t + .15)
    return post


def breathe(a=1.0, sway=1.0):
    def post(t, c):
        c['py'] += -.012 - .004 * C(2 * t)
        c['cx'] += 1.3 * a * S(2 * t)
        c['sx'] += -.5 * a * S(2 * t)
        c['px'] += .016 * sway * S(t)
        c['prz'] += 1.4 * sway * S(t)
        c['sz'] += -1.2 * sway * S(t)
        c['ty'] += .006 * S(2 * t)
        c['ly'] += .006 * S(2 * t)
        c['las'] += 1.5 * S(2 * t + .1)
        c['ras'] += 1.5 * S(2 * t + .2)
    return post


ALERT = dict(py=-.03, pry=-6, cy=4, lfz=.10, rfz=-.10, lfx=.03, rfx=.04, rfw=20, lao=13, rao=13, lae=30, rae=34, cx=4)
CROUCH = dict(py=-.34, prx=20, sx=14, cx=12, hx=-10, lae=62, rae=62, las=26, ras=20, lao=18, rao=18, lko=.35, rko=.35)

# ── on foot ──
clip('idle', 4.0, [(0, dict(hy=0, hx=0)), (.3, dict(hy=18, hx=2)), (.5, dict(hy=15, hx=0)), (.75, dict(hy=-20, hx=-3)), (.9, dict(hy=-6, hx=0))], base=ALERT, post=breathe())
clip('walk', 1.0, stride=1.50, base=dict(lae=24, rae=24), post=locomotion(1.50, .58, .085, .024, .022, 5, 6, 28, .085))
clip('run', 1.0, stride=2.75, base=dict(lae=66, rae=66, hx=-8, lao=14, rao=14), post=locomotion(2.75, .33, .24, .050, .012, 19, 10, 48, .085, toe=48, heel=6, flight=.21))
clip('cidle', 3.6, [(0, dict(hy=0)), (.3, dict(hy=22)), (.55, dict(hy=18)), (.8, dict(hy=-24))], base={**CROUCH, 'lfz': .20, 'rfz': -.22, 'rfp': 38, 'lfx': .03, 'rfx': .03}, post=breathe(.8, .5))
clip('cwalk', 1.0, stride=1.15, base=CROUCH, post=locomotion(1.15, .62, .075, .018, .030, 3, 7, 16, .02, toe=22, heel=6, wide=.0, z0=-.04))

# ── acrobatics ──
clip('dodge', .42, [
    (0, dict(py=-.10, pz=-.02, prx=10, sx=10, cx=8, lfz=.12, rfz=-.12, las=10, ras=10, lae=50, rae=50)),
    (.22, dict(py=-.36, pz=.10, prx=34, sx=20, cx=14, hx=-24, lfz=.42, lfy=.04, rfz=-.42, rfp=62, rfy=.06, las=-46, ras=62, lao=26, rao=22, lae=30, rae=70, pry=-24, cy=10), 'out'),
    (.60, dict(py=-.38, pz=.08, prx=30, sx=20, cx=12, hx=-20, lfz=.46, lfy=.0, rfz=-.34, rfp=66, rfy=.08, las=-40, ras=50, lao=30, rao=26, lae=36, rae=74, pry=-18, cy=8)),
    (1, dict(py=-.12, pz=0, prx=10, sx=8, cx=6, hx=-4, lfz=.14, rfz=-.12, rfp=10, rfy=0, las=6, ras=10, lao=14, rao=14, lae=44, rae=44, pry=-6, cy=4)),
], loop=False)
clip('jump', .5, [
    (0, dict(py=-.12, prx=12, cx=10, las=-30, ras=-30, lae=30, rae=30, lfz=.10, rfz=-.12, rfp=20)),
    (.30, dict(py=.03, prx=14, cx=0, sx=4, las=80, ras=-24, lao=26, rao=30, lae=46, rae=50, lfz=.38, lfy=.36, lfp=10, rfz=-.40, rfy=.10, rfp=62, hx=-10), 'out'),
    (1, dict(py=.02, prx=10, cx=2, sx=4, las=64, ras=-10, lao=36, rao=40, lae=40, rae=44, lfz=.34, lfy=.30, lfp=4, rfz=-.34, rfy=.16, rfp=54, hx=-6)),
], loop=False)
clip('fall', .8, [
    (0, dict(las=60, ras=40, lao=52, rao=54)), (.5, dict(las=74, ras=30, lao=60, rao=46)),
], base=dict(py=.02, prx=6, sx=4, cx=4, hx=14, lae=34, rae=40, lfz=.16, lfy=.22, lfp=16, rfz=-.18, rfy=.12, rfp=40))
clip('land', .34, [
    (0, dict(py=-.10, prx=8, sx=6, cx=6, las=40, ras=40, lao=40, rao=40, lae=30, rae=30, lfz=.14, rfz=-.10)),
    (.30, dict(py=-.36, prx=28, sx=18, cx=14, hx=-20, las=4, ras=10, lao=30, rao=30, lae=40, rae=44, lfz=.18, rfz=-.16, rfp=30), 'out'),
    (1, dict(py=-.06, prx=6, sx=5, cx=5, hx=0, las=4, ras=4, lao=13, rao=13, lae=30, rae=30, lfz=.10, rfz=-.10, rfp=0)),
], loop=False)


def climbing(t, c):
    # hand over hand on a pipe; the root rises, so the holds slide down exactly as fast
    def hold(ph):
        ph %= 1
        if ph < .62:
            return .5 - ph / .62, 0.0
        u = (ph - .62) / .38
        return -.5 + u * u * (3 - 2 * u), math.sin(math.pi * u)
    a, la = hold(t)
    b, lb = hold(t + .5)
    c['tx'], c['ty'], c['tz'] = -.07 - .05 * la, .42 + a * .52, .30 - .08 * la
    c['lx'], c['ly'], c['lz'] = .07 + .05 * lb, .42 + b * .52, .30 - .08 * lb
    c['rfy'], c['rfz'], c['rfp'] = .42 + b * .52, .02 - .10 * lb, 10
    c['lfy'], c['lfz'], c['lfp'] = .42 + a * .52, .02 - .10 * la, 10
    c['px'] += .03 * S(t)
    c['prz'] += 5 * S(t)
    c['cz'] += -6 * S(t)


clip('climb', 1.0, stride=1.04, base=dict(rik=1, lik=1, hold=0, py=-.02, pz=-.10, prx=6, sx=0, cx=0, hx=-22, lfx=-.03, rfx=-.03, lko=.9, rko=.9, rpo=1, lpo=1, rpu=-.8, lpu=-.8, msp=1), post=climbing)
clip('vault', .5, [
    (0, dict(py=-.08, prx=14, tx=-.20, ty=-.02, tz=.42, lx=.20, ly=-.02, lz=.42, lfz=.14, rfz=-.16)),
    (.35, dict(py=-.05, prx=40, sx=14, cx=10, hx=-26, tx=-.20, ty=-.34, tz=.34, lx=.20, ly=-.34, lz=.34, lfz=.10, lfy=.46, lfp=20, rfz=-.36, rfy=.30, rfp=60, rfx=.10)),
    (.70, dict(py=-.16, prx=26, sx=14, cx=8, hx=-16, tx=-.26, ty=-.38, tz=.10, lx=.26, ly=-.38, lz=.10, lfz=.26, lfy=.06, lfp=0, rfz=-.30, rfy=.26, rfp=50, rfx=.06)),
    (1, dict(py=-.08, prx=8, sx=6, cx=5, hx=0, tx=-.27, ty=-.42, tz=.08, lx=.27, ly=-.42, lz=.08, lfz=.14, lfy=0, rfz=-.12, rfy=0, rfp=10, rfx=.02)),
], loop=False, base=dict(rik=1, lik=1, hold=0, rpo=.9, lpo=.9))
clip('mantle', .8, [   # arms first, chest over the edge, a knee, up
    (0, dict(py=0, prx=4, pz=-.08, tx=-.17, ty=.44, tz=.30, lx=.17, ly=.44, lz=.30, hx=-24, lfy=.10, rfy=.02, lfz=-.04, rfz=-.08, lfp=30, rfp=40)),
    (.30, dict(py=0, prx=16, sx=8, cx=6, pz=-.10, tx=-.19, ty=.02, tz=.36, lx=.19, ly=.02, lz=.36, hx=-16, lfy=.34, rfy=.12, lfz=.02, rfz=-.12, lfp=24)),
    (.55, dict(py=-.10, prx=48, sx=18, cx=8, hx=-34, pz=-.02, tx=-.21, ty=-.34, tz=.30, lx=.21, ly=-.34, lz=.30, lfy=.40, lfz=.22, lfp=6, rfy=.10, rfz=-.34, rfp=56)),
    (.78, dict(py=-.28, prx=30, sx=16, cx=10, hx=-16, pz=0, tx=-.24, ty=-.38, tz=.22, lx=.20, ly=-.30, lz=.32, lfy=0, lfz=.24, lfp=0, rfy=.10, rfz=-.26, rfp=48)),
    (1, dict(py=-.08, prx=8, sx=6, cx=5, hx=0, tx=-.27, ty=-.42, tz=.08, lx=.27, ly=-.42, lz=.08, lfz=.12, rfz=-.12, rfy=0, rfp=8)),
], loop=False, base=dict(rik=1, lik=1, hold=0, rpo=.9, lpo=.9, msp=1))
clip('zip', 1.6, [(0, dict(prz=4, lfz=.20, rfz=-.05, prx=-6)), (.5, dict(prz=-5, lfz=.26, rfz=.04, prx=-10))],
     base=dict(rik=1, lik=1, tx=-.04, ty=.78, tz=.10, lx=.05, ly=.76, lz=.10, te=0, tw=90, hold=1, py=0, lfy=.10, rfy=.03, lfp=34, rfp=44, hx=-8, cx=-4, rpo=.8, lpo=.8, rpu=0, lpu=0, msp=1))

# ── tools (upper body) ──
AIM = dict(lfz=.16, rfz=-.16, rfw=34, lfx=.04, rfx=.06, py=-.05)
RIFLE = dict(rik=1, lik=1, two=1, tx=-.13, ty=.135, tz=.235, te=0, tw=3, tr=0, grip=.30, rpo=.9, rpu=-.35, lpo=.35, lpu=-1, cy=-24, sy=-10, sx=3, cx=4, hy=30, hx=2, hz=-7, msp=1)
clip('aim_cannetta', 2.4, base={**AIM, **RIFLE}, post=breathe(.5, .3), upper=True)
clip('fire_cannetta', .32, [
    (0, dict(tz=.235, te=0, cx=4, hx=2)), (.14, dict(tz=.165, te=9, ty=.150, cx=-3, hx=-3), 'out'), (.5, dict(tz=.21, te=4, ty=.14)), (1, dict(tz=.235, te=0, ty=.135, cx=4, hx=2)),
], loop=False, base={**AIM, **RIFLE}, upper=True, fps=30)
HIP = dict(rik=1, lik=1, two=0, tx=-.13, ty=-.13, tz=.30, te=2, tw=6, tr=0, lx=.03, ly=-.14, lz=.42, rpo=.8, lpo=.8, cy=-10, sy=-4, sx=4, cx=5, hy=12, msp=1)
clip('aim_mantice', .5, [(0, dict(ly=-.12, lz=.42, ty=-.13)), (.5, dict(ly=-.02, lz=.41, ty=-.15))], base={**AIM, **HIP}, upper=True, fps=30)
clip('hold_mantice', 2.4, base={**AIM, **HIP, 'ly': -.04}, post=breathe(.5, .3), upper=True)
WINCH = {**RIFLE, 'grip': .26, 'ty': .10, 'tz': .28}
clip('aim_argano', 2.4, base={**AIM, **WINCH}, post=breathe(.5, .3), upper=True)
clip('fire_argano', .4, [
    (0, dict(tz=.28, te=0)), (.18, dict(tz=.20, te=14, cx=-4), 'out'), (1, dict(tz=.28, te=0, cx=4)),
], loop=False, base={**AIM, **WINCH}, upper=True, fps=30)
clip('aim_carillon', 2.4, base={**AIM, 'rik': 1, 'tx': -.30, 'ty': .26, 'tz': -.04, 'hold': 0, 'rpo': 1, 'rpu': -.2, 'las': 62, 'lao': 14, 'lae': 24, 'cy': -26, 'sy': -10, 'hy': 34, 'cx': -4}, post=breathe(.5, .3), upper=True)
clip('throw', .45, [
    (0, dict(tx=-.30, ty=.26, tz=-.04, cy=-26, sy=-10, hy=34, cx=-4, las=62, lae=24)),
    (.30, dict(tx=-.20, ty=.40, tz=.34, cy=16, sy=6, hy=-14, cx=16, las=10, lae=60), 'in'),
    (.52, dict(tx=.06, ty=-.10, tz=.46, cy=24, sy=8, hy=-20, cx=18, las=-20, lae=50), 'out'),
    (1, dict(tx=-.22, ty=-.30, tz=.20, cy=0, sy=0, hy=0, cx=4, las=4, lae=30)),
], loop=False, base={**AIM, 'rik': 1, 'hold': 0, 'rpo': .9}, upper=True, fps=30)
clip('melee1', .52, [   # right to left, hips first
    (0, dict(pry=-10, cy=-10, tx=-.24, ty=-.05, tz=.26, te=60, tw=-20, tr=60, py=-.06, lfz=.16, rfz=-.16)),
    (.26, dict(pry=-28, sy=-14, cy=-32, hy=50, tx=-.44, ty=.18, tz=.02, te=40, tw=-120, tr=80, py=-.09, pz=-.04), 'out'),
    (.44, dict(pry=14, sy=12, cy=26, hy=-24, tx=.02, ty=-.04, tz=.50, te=2, tw=16, tr=90, py=-.16, pz=.12, lfz=.40, cx=12, sx=8), 'in'),
    (.60, dict(pry=26, sy=16, cy=36, hy=-34, tx=.24, ty=-.12, tz=.30, te=-8, tw=88, tr=90, py=-.15, pz=.12, lfz=.40, cx=12), 'out'),
    (1, dict(pry=-6, sy=0, cy=4, hy=0, tx=-.12, ty=-.20, tz=.32, te=40, tw=10, tr=60, py=-.05, pz=0, lfz=.14, cx=5, sx=4)),
], loop=False, base=dict(rik=1, rpo=.7, rfw=26, lao=26, lae=60, las=16, rko=.35), fps=30)
clip('melee2', .52, [   # overhead, both hands
    (0, dict(cy=4, tx=-.10, ty=-.10, tz=.34, te=50, py=-.06, lfz=.16, rfz=-.16)),
    (.28, dict(cy=-10, tx=-.12, ty=.44, tz=.02, te=128, cx=-12, sx=-8, hx=8, py=-.02, pz=-.05), 'out'),
    (.44, dict(cy=4, tx=-.02, ty=-.10, tz=.48, te=-4, cx=24, sx=18, hx=-18, py=-.20, pz=.14, lfz=.42), 'in'),
    (.58, dict(ty=-.20, te=-22, cx=26, sx=19, py=-.21)),
    (1, dict(cy=0, tx=-.12, ty=-.20, tz=.32, te=40, cx=5, sx=4, hx=0, py=-.05, pz=0, lfz=.14)),
], loop=False, base=dict(rik=1, lik=1, two=1, grip=-.10, rpo=.7, lpo=.7, rfw=26, tr=0, rko=.3), fps=30)
clip('listen', 1.5, [   # strike the fork on the wrench at her belt, bring it to the good ear, eyes shut
    (0, dict(tx=-.26, ty=-.38, tz=.16, te=50, tw=0, hz=0, hy=0, hx=0)),
    (.14, dict(tx=-.22, ty=-.10, tz=.34, te=70, tw=0), 'out'),
    (.22, dict(tx=-.20, ty=-.24, tz=.32, te=20, tw=10), 'in'),
    (.42, dict(tx=-.175, ty=.30, tz=.10, te=80, tw=20, hz=12, hy=14, hx=8, cx=6)),
    (.80, dict(tx=-.175, ty=.305, tz=.10, te=80, tw=20, hz=14, hy=22, hx=9, cx=6)),
    (1, dict(tx=-.26, ty=-.38, tz=.16, te=50, hz=0, hy=0, hx=0, cx=3)),
], loop=False, base=dict(rik=1, rpo=1, rpu=-.4, lao=20, lae=34, las=8, tr=0), upper=True)
clip('heal', 1.1, [
    (0, dict(tx=-.26, ty=-.38, tz=.16, te=80, hx=0, cx=3)),
    (.32, dict(tx=-.07, ty=.33, tz=.24, te=100, hx=-10, cx=-4)),
    (.62, dict(tx=-.05, ty=.37, tz=.23, te=165, hx=-18, cx=-8)),
    (1, dict(tx=-.26, ty=-.38, tz=.16, te=80, hx=0, cx=3)),
], loop=False, base=dict(rik=1, rpo=1, lao=12), upper=True)

# ── busy hands ──
KNEEL = dict(py=-.44, pz=-.05, lfz=.27, lfx=.06, rfz=-.30, rfx=.03, rfp=58, rfw=6, rko=.25, lko=.3, sx=10, cx=9)
clip('dismantle', 1.1, [
    (0, dict(tx=-.18, ty=-.10, tz=.42, te=20, tw=-34, cy=-8)), (.35, dict(tx=-.05, ty=-.20, tz=.46, te=-10, tw=30, cy=10, cx=14), 'in'), (.55, dict(tx=-.04, ty=-.21, tz=.46, te=-12, tw=34, cy=10)), (.8, dict(tx=-.15, ty=-.06, tz=.38, te=26, tw=-20, cy=-4)),
], base={**KNEEL, 'rik': 1, 'lik': 1, 'lx': .16, 'ly': -.28, 'lz': .44, 'tr': 80, 'rpo': .8, 'lpo': .8, 'hx': 6})
clip('pick', .9, [
    (0, dict(tx=-.20, ty=-.24, tz=.30, cy=0, hx=6)), (.40, dict(tx=-.10, ty=-.30, tz=.50, cy=14, cx=18, hx=8)), (.55, dict(tx=-.10, ty=-.27, tz=.48)), (1, dict(tx=-.20, ty=-.24, tz=.26, cy=-4, cx=8, hx=2)),
], loop=False, base={**KNEEL, 'rik': 1, 'hold': 0, 'lao': 20, 'lae': 60, 'las': 20, 'rpo': .8})
clip('tune', 2.6, [   # palm on the iron, fork against the chord, listening
    (0, dict(tx=-.12, ty=.10, tz=.42, te=70, hy=10, hz=8)), (.25, dict(tx=-.10, ty=.12, tz=.44, te=64, hz=13)), (.5, dict(tx=-.13, ty=.08, tz=.43, te=74, hy=16, hz=10)), (.75, dict(tx=-.10, ty=.13, tz=.43, te=66, hz=14)),
], base=dict(rik=1, lik=1, lx=.17, ly=.12, lz=.46, rpo=.9, lpo=.9, lfz=.20, rfz=-.14, py=-.05, sx=6, cx=6, hx=8), post=breathe(.8, .6))
clip('hurt', .4, [
    (0, dict(sx=4, cx=4, cy=0, pz=0, py=-.03, hx=0, lae=30, rae=34, lao=13, rao=13)),
    (.22, dict(sx=-10, cx=-16, cy=20, pz=-.07, py=-.09, hx=14, hy=-10, lae=62, rae=66, lao=36, rao=34, rfz=-.20), 'out'),
    (1, dict(sx=4, cx=4, cy=0, pz=0, py=-.03, hx=0, hy=0, lae=30, rae=34, lao=13, rao=13, rfz=-.10)),
], loop=False, base=dict(lfz=.10), upper=True, fps=30)
clip('down', 1.5, [
    (0, dict(py=-.02, pz=0, prx=0, sx=2, cx=2, hx=0, las=14, ras=14, lao=10, rao=10, lae=40, rae=40, lfz=.05, rfz=-.05, lfp=0, rfp=0)),
    (.14, dict(py=-.10, pz=-.05, prx=8, sx=22, cx=20, hx=12, las=34, ras=34, lao=6, rao=6, lae=100, rae=100), 'out'),
    (.40, dict(py=-.46, pz=-.03, prx=2, sx=20, cx=18, hx=16, las=22, ras=22, lae=88, rae=88, lfz=-.30, rfz=-.34, lfp=62, rfp=66), 'in'),
    (.52, dict(py=-.475, pz=0, prx=6, sx=16, cx=14, hx=18, lfz=-.32, rfz=-.36, lfp=66, rfp=68)),
    (.74, dict(py=-.70, pz=.0, prx=26, sx=30, cx=24, hx=20, las=60, ras=66, lao=26, rao=26, lae=40, rae=40, lfz=-.40, rfz=-.44, lfp=80, rfp=80, prz=0)),
    (1, dict(py=-.66, pz=-.02, prx=22, sx=34, cx=28, hx=24, las=62, ras=68, lao=24, rao=24, lae=34, rae=34, lfz=-.40, rfz=-.44, lfp=80, rfp=80)),
], loop=False)
clip('ride', .9, [(0, dict(py=-.02, cx=10)), (.5, dict(py=.0, cx=13))], base=dict(prx=22, sx=10, cx=10, hx=-24, rik=1, lik=1, tx=-.24, ty=-.12, tz=.46, lx=.24, ly=-.12, lz=.46, hold=0, msp=1, rpo=.8, lpo=.8,
     lfy=.36, rfy=.36, lfz=-.06, rfz=-.06, lfx=.06, rfx=.06, lfp=6, rfp=6, lko=.5, rko=.5, lfw=6, rfw=6))
# ── the others, and conversation ──
clip('talk', 3.2, [
    (0, dict(hy=0, hx=0, tx=-.24, ty=-.26, tz=.24)), (.16, dict(hx=4, tx=-.22, ty=-.02, tz=.36, hy=6)), (.32, dict(hx=-3, tx=-.30, ty=-.04, tz=.34, hz=4)), (.50, dict(hx=2, tx=-.24, ty=-.10, tz=.34, hy=-6)), (.70, dict(hx=5, tx=-.18, ty=.0, tz=.38, hz=-3)), (.86, dict(tx=-.24, ty=-.24, tz=.26, hx=0)),
], base=dict(rik=1, hold=0, rpo=.8, lae=30, lao=12, rfw=20), post=breathe(1, 1))
clip('stand', 4.4, [(0, dict(hy=0)), (.35, dict(hy=14, hx=3)), (.7, dict(hy=-14, hx=0))], base=dict(las=-10, lao=20, lae=66, lat=60, ras=-10, rao=20, rae=66, rat=60, hold=0, cx=0), post=breathe())
clip('sit', 4.8, [(0, dict(hy=0, hx=6)), (.4, dict(hy=16, hx=2)), (.75, dict(hy=-12, hx=10))], base=dict(py=-.46, pz=-.12, sx=8, cx=8, lfz=.30, rfz=.24, lfx=.04, rfx=.04, rik=1, lik=1, tx=-.13, ty=-.36, tz=.36, lx=.13, ly=-.36, lz=.36, hold=0, rpo=.9, lpo=.9), post=breathe(.9, .3))
clip('labour', 1.6, [
    (0, dict(tx=-.20, ty=.02, tz=.40, te=40, cy=-6)), (.30, dict(tx=-.24, ty=.16, tz=.30, te=80, cy=-14)), (.44, dict(tx=-.12, ty=.0, tz=.46, te=6, cy=6, cx=10), 'in'), (.56, dict(tx=-.13, ty=.03, tz=.44, te=20)), (.8, dict(tx=-.18, ty=.02, tz=.41, te=34)),
], base=dict(rik=1, lik=1, lx=.16, ly=-.04, lz=.42, sx=6, cx=6, lfz=.12, rfz=-.12, rfw=24, hx=6, rpo=.8, lpo=.8))

# ── people in the street ──
clip('startle', .55, [(0, dict(py=-.02)), (.35, dict(py=-.10, prx=-8, cx=-10, hx=-8, tx=-.26, ty=.14, tz=.34, lx=.26, ly=.16, lz=.32, rfz=-.20), 'out'), (1, dict(py=-.07, prx=-4, cx=-4, hx=-4, tx=-.24, ty=.08, tz=.32, lx=.24, ly=.10, lz=.30, rfz=-.20))],
     base=dict(rik=1, lik=1, tx=-.24, ty=-.24, tz=.24, lx=.24, ly=-.24, lz=.24, hold=0, rpo=.8, lpo=.8), loop=False)
clip('cower', 1.4, [(0, dict(hz=0)), (.5, dict(hz=3))], base={**CROUCH, 'cx': 26, 'hx': 16, 'rik': 1, 'lik': 1, 'tx': -.12, 'ty': .22, 'tz': .16, 'lx': .12, 'ly': .22, 'lz': .16, 'hold': 0, 'lfz': .14, 'rfz': -.16, 'rfp': 30}, post=breathe(1.6, .2))
clip('peek', 2.6, [(0, dict(hy=0, px=0)), (.25, dict(hy=34, px=.05, cy=8)), (.5, dict(hy=8, px=.02)), (.75, dict(hy=-36, px=-.05, cy=-8))], base=dict(py=-.05, prx=8, cx=9, hx=-8, rik=1, tx=-.10, ty=.02, tz=.24, hold=0, rpo=.7, lae=40), post=breathe(.8, .2))
clip('warm', 3.6, [(0, dict(tx=-.13, lx=.13, ty=-.10, ly=-.08, tz=.40, lz=.40)), (.3, dict(tx=-.05, lx=.05, ty=-.08, ly=-.07, tz=.36, lz=.37, hx=10)), (.45, dict(tx=-.07, lx=.03, ty=-.08, ly=-.07, tz=.36, lz=.37, hx=10)), (.65, dict(tx=-.14, lx=.14, ty=-.10, ly=-.10, tz=.42, lz=.42, hy=10))], base=dict(rik=1, lik=1, hold=0, cx=8, hx=8, py=-.02, rpo=.8, lpo=.8, tx=-.13, lx=.13, tz=.4, lz=.4), post=breathe(.9, .5))
clip('cheer', 1.0, [(0, dict(tx=-.12, lx=.12, ty=.02, ly=.02, tz=.34, lz=.34, py=0)), (.25, dict(tx=-.03, lx=.03, ty=.05, ly=.04, py=-.015, hx=-4)), (.5, dict(tx=-.12, lx=.12, ty=.03, ly=.03, py=0)), (.75, dict(tx=-.03, lx=.03, ty=.06, ly=.05, py=-.015, hx=2))], base=dict(rik=1, lik=1, hold=0, tz=.34, lz=.34, rpo=.8, lpo=.8, cx=-2), post=breathe(.6, .6))
STREET = ('startle', 'cower', 'peek', 'warm', 'cheer')


def bake(name):
    """-> local rotations (frames x bones x 4) and the few local offsets that move: pelvis, tools."""
    c = CLIPS[name]
    n = max(3, int(round(c['dur'] * (c['fps'] or (24 if c['dur'] < 1.2 else 12)))) + 1)
    if name in ('walk', 'run', 'cwalk', 'climb'):
        n = 25
    idx = {b: i for i, b in enumerate(HUMAN_BONES)}
    Q, T = np.zeros((n, len(HUMAN_BONES), 4)), np.zeros((n, 3, 3))
    for f in range(n):
        s = solve(name, f / (n - 1) if not c['loop'] else (f / (n - 1)) % 1.0)
        for b in HUMAN_BONES:
            pa = PARENT[b]
            L = s[b][0] if pa is None else s[pa][0].T @ s[b][0]
            Q[f, idx[b]] = quat(L)
        T[f, 0] = s['pelvis'][1]
        T[f, 1] = s['handR'][0].T @ (s['toolR'][1] - s['handR'][1])
        T[f, 2] = s['handL'][0].T @ (s['toolL'][1] - s['handL'][1])
    return Q, T
