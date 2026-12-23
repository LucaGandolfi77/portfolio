"""Every action of the people of Crown & Keep, as key poses.

Times are fractions of the clip. `hit` marks the frame where the tool meets its target: the simulation
uses the same number (src/core/actions.ts), so damage, sound and particles land with the gesture.
"""
import math
from .rig import Track, DEFAULTS, solve_human, gait

CLIPS = {}


def clip(name, dur, keys=(), loop=True, base=None, post=None, hit=None, stride=0.0, end=None):
    d = dict(DEFAULTS)
    d.update(base or {})
    CLIPS[name] = dict(name=name, dur=dur, loop=loop, track=Track(keys, loop, d), post=post, hit=hit, stride=stride)


def pose_at(c, t):
    ch = c['track'].at(t)
    if c['post']:
        c['post'](t, ch)
    return ch


S = lambda x: math.sin(2 * math.pi * x)
C = lambda x: math.cos(2 * math.pi * x)

# Shared stances --------------------------------------------------------------------------------------
SOFT = dict(py=-0.018)
GUARD = dict(py=-0.055, pz=0.0, prx=3, pry=-14, sx=5, cx=5, cy=-8, hy=16,
             lfz=0.16, lfx=0.03, rfz=-0.16, rfx=0.05, rfw=28, lko=0.25, rko=0.35)
AXE = dict(rik=1, lik=1, two=1, rpo=0.7, lpo=0.7)
SHIELD = dict(lik=1, lx=0.20, ly=-0.10, lz=0.30, ue=90, uw=22, lpo=0.75, lpu=-0.65)
SWORD = dict(rik=1, tx=-0.27, ty=-0.20, tz=0.22, te=62, tw=6, rpo=0.6)
MILITIA = {**SHIELD, **SWORD}


def locomotion(stride, duty, lift, bob, sway, lean, twist, arm, drop, toe=26, heel=16, wind=6, flight=0.0, arms='both'):
    def post(t, c):
        for k, ph in (('l', t), ('r', t + 0.5)):
            z, y, p = gait(ph, stride, duty, lift, toe, heel)
            c[k + 'fz'] = z - 0.10
            c[k + 'fy'] = y
            c[k + 'fp'] = p
            c[k + 'fx'] = -0.035
            c[k + 'fw'] = 4
        # lowest just after contact, highest at mid-stance; running flips it into a real flight phase
        c['py'] += -drop + bob * -C(2 * (t - 0.04 - flight))
        c['px'] += sway * S(t + 0.02) * 1.0
        c['prz'] += -2.6 * S(t) * (1 if flight == 0 else 0.7)
        c['prx'] += lean * 0.4
        c['sx'] += lean * 0.35
        c['cx'] += lean * 0.35 + 1.5 * C(2 * t)
        c['pry'] += -twist * C(t)
        c['cy'] += twist * 1.7 * C(t)
        c['hx'] += 1.5 * C(2 * t + 0.1)
        if arms in ('both', 'left'):
            c['las'] += -arm * C(t)
            c['lae'] += arm * 0.35 * (1 - C(t))
        if arms in ('both', 'right'):
            c['ras'] += arm * C(t)
            c['rae'] += arm * 0.35 * (1 + C(t))
        c['wind'] += wind
        c['capes'] += S(2 * t)
        c['ty'] += 0.018 * C(2 * t + 0.15)
        c['ly'] += 0.014 * C(2 * t + 0.2)
        c['lody'] += 0.012 * C(2 * t + 0.18)
    return post


WALK = dict(stride=1.55, duty=0.57, lift=0.085, bob=0.024, sway=0.022, lean=5, twist=6, arm=30, drop=0.085)
RUN = dict(stride=2.35, duty=0.36, lift=0.20, bob=0.045, sway=0.012, lean=17, twist=9, arm=46, drop=0.075, toe=44, heel=8,
           wind=30, flight=0.21)

# ───────────────────────────── everyone ─────────────────────────────


def breathe(amount=1.0, sway=1.0):
    def post(t, c):
        c['py'] += -0.012 - 0.004 * C(2 * t)
        c['cx'] += 1.3 * amount * S(2 * t)
        c['sx'] += -0.5 * amount * S(2 * t)
        c['px'] += 0.018 * sway * S(t)
        c['prz'] += 1.6 * sway * S(t)
        c['sz'] += -1.4 * sway * S(t)
        c['ty'] += 0.007 * S(2 * t)
        c['ly'] += 0.007 * S(2 * t)
        c['las'] += 1.5 * S(2 * t + .1)
        c['ras'] += 1.5 * S(2 * t + .2)
        c['capes'] += 0.5 * S(t)
    return post


clip('idle', 3.2, [(0, dict(hy=0, hx=0)), (.3, dict(hy=16, hx=2)), (.5, dict(hy=14, hx=0)), (.75, dict(hy=-18, hx=-2)), (.9, dict(hy=-6, hx=0))],
     post=breathe())
# Wipes the brow with the right forearm, then shakes the hand down.
clip('idle_wipe', 3.4, [
    (0, dict(rik=0, tx=-.26, ty=-.45, tz=.12, hx=0, hy=0, hz=0, cx=2, te=90)),
    (.16, dict(rik=0, hy=-6, cx=5)),
    (.30, dict(rik=1, tx=-.17, ty=.32, tz=.20, hx=10, hz=-7, cx=-3, hy=-8)),
    (.42, dict(rik=1, tx=.02, ty=.34, tz=.20, hx=12, hz=6, hy=4)),
    (.52, dict(rik=1, tx=.05, ty=.24, tz=.27, hx=4, hz=2)),
    (.68, dict(rik=0, tx=-.26, ty=-.45, tz=.12, hx=-6, hy=10, cx=1)),
    (.85, dict(hx=0, hy=14)),
], base=dict(hold=0, rpo=.9, rpu=-.1), post=breathe(1.4))
# Stretches the back, hands on hips, looks at the sky.
clip('idle_stretch', 3.6, [
    (0, dict(las=2, lao=9, lae=16, ras=2, rao=9, rae=16, sx=2, cx=2, hx=0, pz=0)),
    (.22, dict(las=-22, lao=38, lae=88, lat=55, ras=-22, rao=38, rae=88, rat=55, sx=-3, cx=-3, hx=-4)),
    (.45, dict(las=-26, lao=42, lae=92, lat=58, ras=-26, rao=42, rae=92, rat=58, sx=-11, cx=-11, hx=-16, pz=.045)),
    (.62, dict(las=-24, lao=40, lae=90, lat=58, ras=-24, rao=40, rae=90, rat=58, sx=-9, cx=-9, hx=-12, pz=.04)),
    (.82, dict(las=0, lao=14, lae=26, lat=6, ras=0, rao=14, rae=26, rat=6, sx=4, cx=4, hx=6, pz=0)),
], post=breathe(.8, .4))
clip('walk', 1.0, stride=1.55, post=locomotion(**WALK))
clip('run', 1.0, stride=2.35, base=dict(lae=62, rae=62, hx=-7), post=locomotion(**RUN))

# ───────────────────────────── carrying ─────────────────────────────
HEAVY = dict(stride=1.40, duty=0.62, lift=0.06, bob=0.030, sway=0.045, lean=7, twist=3, arm=22, drop=0.085, toe=20, heel=12)
# A bundle of logs on the right shoulder, steadied with the right hand.
clip('carry_logs', 1.0, stride=1.40, base=dict(rik=1, tx=-.23, ty=.21, tz=.25, rpo=.5, rpu=-.9, te=90, hold=0, cz=-7, hz=6, hy=6,
     lodx=-.19, lody=.315, lodz=.02, lode=0, lodw=-7), post=locomotion(**{**HEAVY, 'arms': 'left'}))
# A basket held against the belly with both arms.
clip('carry_basket', 1.0, stride=1.40, base=dict(rik=1, lik=1, tx=-.17, ty=-.235, tz=.30, lx=.17, ly=-.235, lz=.30, hold=0, rpo=.8, lpo=.8, sx=-5, cx=-4, hx=4,
     lodx=0, lody=-.27, lodz=.31), post=locomotion(**{**HEAVY, 'arms': 'none', 'lean': 1}))
# A heavy sack over the back, both fists at the shoulder.
clip('carry_sack', 1.0, stride=1.30, base=dict(rik=1, lik=1, tx=-.15, ty=.15, tz=.17, lx=.05, ly=.12, lz=.20, hold=0, rpo=.7, lpo=.5, rpu=-.9, lpu=-.9, sx=10, cx=9, hx=-12,
     lodx=-.06, lody=-.02, lodz=-.27, lode=90, lodr=0), post=locomotion(**{**HEAVY, 'stride': 1.30, 'arms': 'none', 'lean': 12, 'drop': .11, 'sway': .055}))

# Drop-offs: the load leaves the body on `hit`.
clip('drop_logs', .9, [
    (0, dict(py=-.02, prx=0, sx=2, cx=2, cz=-7, cy=0, tx=-.23, ty=.21, tz=.25, lodx=-.19, lody=.315, lodz=.02, lodw=-7, load=1, rfz=-.05, lfz=.05)),
    (.22, dict(py=-.07, prx=-2, sx=0, cy=-14, cz=-10)),
    (.50, dict(py=-.20, prx=20, sx=18, cx=16, cy=16, cz=6, tx=-.10, ty=-.10, tz=.44, lodx=-.05, lody=.02, lodz=.52, lodw=30, load=1, lfz=.24), 'in'),
    (.56, dict(load=0)),
    (.72, dict(py=-.12, prx=12, sx=12, cx=10, cy=8, cz=2, tx=-.24, ty=-.24, tz=.30)),
    (1, dict(py=-.02, prx=0, sx=2, cx=2, cy=0, cz=0, tx=-.26, ty=-.45, tz=.12, lfz=.05)),
], loop=False, base=dict(rik=1, hold=0, lode=0, rpo=.5, rpu=-.7), hit=.5)
clip('drop_basket', .9, [
    (0, dict(py=-.02, prx=0, sx=-3, cx=-3, tx=-.17, ty=-.235, tz=.30, lx=.17, ly=-.235, lz=.30, lody=-.27, lodz=.31, lode=90, load=1)),
    (.45, dict(py=-.26, prx=26, sx=22, cx=18, hx=-10, ty=-.30, tz=.40, ly=-.30, lz=.40, lody=-.34, lodz=.41, load=1, lfz=.2)),
    (.55, dict(load=0, ty=-.28, tz=.40, ly=-.28, lz=.40)),
    (1, dict(py=-.02, prx=0, sx=2, cx=2, hx=0, tx=-.24, ty=-.42, tz=.12, lx=.24, ly=-.42, lz=.12, lfz=.03)),
], loop=False, base=dict(rik=1, lik=1, hold=0, rpo=.8, lpo=.8), hit=.5)
clip('drop_sack', .95, [
    (0, dict(py=-.04, prx=6, sx=12, cx=10, cy=0, tx=-.15, ty=.15, tz=.17, lx=.05, ly=.12, lz=.20, lodx=-.06, lody=-.02, lodz=-.27, lodw=0, load=1)),
    (.2, dict(py=-.09, sx=6, cx=4, cy=-22)),
    (.5, dict(py=-.22, prx=22, sx=20, cx=16, cy=30, tx=-.05, ty=-.18, tz=.44, lx=.14, ly=-.18, lz=.42, lodx=.03, lody=-.36, lodz=.50, load=1, lfz=.26), 'in'),
    (.58, dict(load=0)),
    (1, dict(py=-.02, prx=0, sx=2, cx=2, cy=0, tx=-.24, ty=-.42, tz=.12, lx=.24, ly=-.42, lz=.12, lfz=.03)),
], loop=False, base=dict(rik=1, lik=1, hold=0), hit=.5)

# ───────────────────────────── villager work ─────────────────────────────
FELL = {**AXE, 'lfz': .20, 'rfz': -.18, 'lfx': .02, 'rfx': .06, 'rfw': 34, 'lko': .2, 'rko': .4, 'hold': 1}
clip('chop', 1.25, [
    (0, dict(py=-.05, pry=-8, sx=8, cx=8, cy=-6, tx=-.10, ty=-.22, tz=.36, te=30, tw=2, tr=18, grip=.34, hx=2, pz=0)),
    (.20, dict(py=-.05, pry=-22, sx=2, cx=0, cy=-24, tx=-.24, ty=-.02, tz=.24, te=80, tw=-22, tr=20, grip=.42, hy=22, hx=-4, pz=-.04)),
    (.40, dict(py=-.02, pry=-32, sx=-5, cx=-8, cy=-38, tx=-.25, ty=.24, tz=.06, te=132, tw=-20, tr=24, grip=.46, hy=40, hx=-6, pz=-.07)),
    (.50, dict(py=-.015, pry=-34, sx=-7, cx=-10, cy=-42, tx=-.24, ty=.29, tz=.03, te=143, tw=-18, tr=24, grip=.44, hy=44, hx=-6, pz=-.08), 'in'),
    (.64, dict(py=-.105, pry=4, sx=16, cx=20, cy=14, tx=.02, ty=-.17, tz=.43, te=27, tw=4, tr=34, grip=.17, hy=-8, hx=-6, pz=.09, sz=2)),
    (.69, dict(py=-.112, sx=17, cx=21, te=29, tz=.42, hx=-3)),
    (.76, dict(py=-.10, sx=15, cx=18, cy=12, te=26, tz=.425)),
    (.88, dict(py=-.07, pry=-2, sx=11, cx=12, cy=2, tx=-.05, ty=-.20, tz=.36, te=32, tr=22, grip=.26, pz=.03)),
], base=FELL, hit=.64)
clip('mine', 1.35, [
    (0, dict(py=-.08, sx=12, cx=12, pry=-4, cy=-4, tx=-.08, ty=-.28, tz=.36, te=28, tw=2, grip=.36, hx=4, pz=0)),
    (.22, dict(py=-.05, sx=2, cx=0, cy=-12, tx=-.17, ty=.05, tz=.28, te=78, tw=-8, grip=.44, pz=-.03, hx=2)),
    (.42, dict(py=-.012, sx=-9, cx=-12, cy=-10, tx=-.14, ty=.36, tz=.08, te=126, tw=-7, grip=.48, pz=-.07, hx=8)),
    (.51, dict(py=-.006, sx=-11, cx=-14, cy=-10, tx=-.13, ty=.40, tz=.04, te=138, tw=-6, grip=.46, pz=-.08, hx=10), 'in'),
    (.65, dict(py=-.20, sx=26, cx=30, cy=2, tx=-.02, ty=-.20, tz=.45, te=20, tw=2, grip=.19, pz=.06, hx=-14)),
    (.70, dict(py=-.205, te=25, sx=25, cx=28)),
    (.77, dict(py=-.195, te=20, sx=24, cx=27, hx=-10)),
    (.90, dict(py=-.13, sx=17, cx=18, ty=-.24, tz=.38, te=24, grip=.28, pz=.02, hx=-4)),
], base={**FELL, 'lfx': .06, 'rfx': .08}, hit=.65)
# Kneels at the bush: left hand steadies the basket, right hand reaches in, plucks, drops.
KNEEL = dict(py=-.44, pz=-.05, lfz=.27, lfx=.06, rfz=-.30, rfx=.03, rfp=58, rfw=6, rko=.25, lko=.3, sx=10, cx=9)
clip('gather', 1.6, [
    (0, dict(tx=-.16, ty=-.20, tz=.36, cy=0, hy=0, hx=6)),
    (.18, dict(tx=-.17, ty=.05, tz=.50, cy=12, cx=15, hy=-6, hx=0)),
    (.30, dict(tx=-.10, ty=.13, tz=.56, cy=18, cx=18, hy=-8, hx=-2)),
    (.38, dict(tx=-.10, ty=.10, tz=.52, cy=16, cx=16)),
    (.62, dict(tx=.09, ty=-.29, tz=.28, cy=-6, cx=9, hy=10, hx=18)),
    (.72, dict(tx=.10, ty=-.32, tz=.28, hx=20)),
    (.90, dict(tx=-.06, ty=-.25, tz=.32, cy=-2, hy=4, hx=10)),
], base={**KNEEL, 'rik': 1, 'lik': 1, 'lx': .19, 'ly': -.37, 'lz': .30, 'hold': 0, 'rpo': .8, 'lpo': .9, 'load': 1, 'lodx': .13, 'lody': -.52, 'lodz': .33}, hit=.34)
# Reaping: a low sickle sweep from right to left while the left hand gathers the stalks.
REAP = dict(py=-.20, pz=-.10, prx=24, sx=24, cx=16, hx=-16, lfz=.22, rfz=-.14, lfx=.08, rfx=.10, lko=.3, rko=.4)
clip('reap', 1.3, [
    (0, dict(tx=-.22, ty=-.30, tz=.40, te=2, tw=8, tr=90, cy=-4, lx=.10, ly=-.36, lz=.44)),
    (.22, dict(tx=-.42, ty=-.26, tz=.26, te=6, tw=-62, tr=90, cy=-26, lx=.05, ly=-.38, lz=.48)),
    (.38, dict(tx=-.45, ty=-.27, tz=.22, te=6, tw=-74, tr=90, cy=-30, lx=.03, ly=-.38, lz=.49), 'in'),
    (.56, dict(tx=-.06, ty=-.37, tz=.47, te=-6, tw=34, tr=90, cy=14, lx=.10, ly=-.37, lz=.50), 'out'),
    (.70, dict(tx=.02, ty=-.34, tz=.42, te=0, tw=58, tr=90, cy=20, lx=.20, ly=-.28, lz=.42)),
    (.86, dict(tx=-.10, ty=-.30, tz=.40, te=4, tw=30, tr=90, cy=8, lx=.24, ly=-.30, lz=.34)),
], base={**REAP, 'rik': 1, 'lik': 1, 'rpo': .9, 'lpo': .8}, hit=.54)
# Sowing: the hand dips into the seed bag at the hip and casts in an arc.
clip('sow', 1.6, [
    (0, dict(tx=.10, ty=-.33, tz=.20, cy=12, hy=-6, hx=16, sx=6, lfz=.10, rfz=-.10)),
    (.16, dict(tx=.12, ty=-.36, tz=.18, cy=14, hx=18)),
    (.34, dict(tx=-.02, ty=-.20, tz=.32, cy=6, hx=6), 'in'),
    (.52, dict(tx=-.42, ty=-.02, tz=.42, cy=-22, hy=12, hx=2, sx=8), 'out'),
    (.66, dict(tx=-.52, ty=-.02, tz=.28, cy=-28, hy=14)),
    (.84, dict(tx=-.16, ty=-.24, tz=.28, cy=-2, hy=0, hx=10)),
], base={'rik': 1, 'lik': 1, 'lx': .20, 'ly': -.38, 'lz': .14, 'hold': 0, 'py': -.03, 'lpo': 1, 'rpo': .7}, hit=.46)
clip('hammer', .95, [
    (0, dict(tx=-.20, ty=-.08, tz=.32, te=52, cy=-4, cx=6, py=-.07)),
    (.26, dict(tx=-.27, ty=.15, tz=.17, te=106, cy=-17, cx=0, py=-.05, hy=6)),
    (.40, dict(tx=-.27, ty=.19, tz=.13, te=120, cy=-20, cx=-2, py=-.045, hy=8), 'in'),
    (.55, dict(tx=-.13, ty=-.10, tz=.46, te=8, cy=8, cx=13, py=-.09, hy=-2)),
    (.63, dict(tx=-.14, ty=-.06, tz=.44, te=26, cy=6, cx=12)),
    (.70, dict(tx=-.14, ty=-.09, tz=.45, te=12, cy=6, cx=12)),
    (.86, dict(tx=-.17, ty=-.08, tz=.38, te=34, cy=0, cx=8, py=-.075)),
], base=dict(rik=1, lik=1, lx=.17, ly=-.10, lz=.40, lfz=.18, rfz=-.14, rfw=26, lko=.25, rko=.35, sx=7, hx=8, rpo=.7, lpo=.8), hit=.55)
# Low work: hammering at the foundations from one knee.
clip('hammer_low', 1.0, [
    (0, dict(tx=-.19, ty=-.20, tz=.38, te=36, cy=-2, cx=12)),
    (.26, dict(tx=-.27, ty=.10, tz=.22, te=98, cy=-14, cx=4)),
    (.40, dict(tx=-.28, ty=.14, tz=.18, te=112, cy=-17, cx=2), 'in'),
    (.55, dict(tx=-.12, ty=-.30, tz=.46, te=-14, cy=8, cx=20)),
    (.64, dict(tx=-.13, ty=-.24, tz=.44, te=6, cy=6, cx=18)),
    (.72, dict(tx=-.13, ty=-.29, tz=.45, te=-10, cy=6, cx=18)),
    (.88, dict(tx=-.17, ty=-.22, tz=.41, te=20, cy=0, cx=14)),
], base={**KNEEL, 'rik': 1, 'lik': 1, 'lx': .16, 'ly': -.34, 'lz': .42, 'hx': 4, 'rpo': .8, 'lpo': .8}, hit=.55)
# A villager defends itself: a clumsy but committed overhead blow with whatever is at hand.
clip('club', 1.5, [
    (0, dict(tx=-.18, ty=-.12, tz=.30, te=62, cy=-6, cx=5, py=-.06, pz=0)),
    (.20, dict(tx=-.22, ty=.26, tz=.08, te=128, cy=-20, cx=-8, py=-.02, pz=-.06, hy=8), 'in'),
    (.333, dict(tx=-.08, ty=-.16, tz=.46, te=4, cy=10, cx=24, py=-.12, pz=.14, hx=-10, lfz=.30)),
    (.42, dict(ty=-.20, te=-14, cx=26, cy=14)),
    (.66, dict(tx=-.16, ty=-.16, tz=.30, te=44, cy=0, cx=8, py=-.07, pz=.02, lfz=.18, hx=0)),
], base={**AXE, 'grip': .3, 'lfz': .18, 'rfz': -.16, 'rfw': 24}, hit=.333)
clip('push', 1.0, stride=1.30, base=dict(rik=1, lik=1, tx=-.24, ty=.02, tz=.44, lx=.24, ly=.02, lz=.44, hold=0, msp=1, rpo=.8, lpo=.8, hx=-14),
     post=locomotion(**{**HEAVY, 'stride': 1.30, 'arms': 'none', 'lean': 30, 'drop': .16, 'sway': .03, 'toe': 34}))
clip('heave', 1.6, [  # leaning the whole body into the ram's ropes; pulls back, then throws the log forward
    (0, dict(pz=-.02, sx=12, cx=10, tz=.36, lz=.36, py=-.12)),
    (.36, dict(pz=-.16, sx=-2, cx=-4, tz=.26, lz=.26, py=-.14)),
    (.44, dict(pz=-.17, sx=-3, cx=-5, tz=.25, lz=.25, py=-.14), 'in'),
    (.625, dict(pz=.12, sx=20, cx=20, tz=.48, lz=.48, py=-.13)),
    (.76, dict(pz=.10, sx=18, cx=17, tz=.46, lz=.46)),
], base=dict(rik=1, lik=1, tx=-.24, ty=.0, lx=.24, ly=.0, hold=0, msp=1, lfz=.24, rfz=-.26, rfw=20, rpo=.8, lpo=.8, hx=-8), hit=.625)

# ───────────────────────────── reactions, for everyone ─────────────────────────────
clip('hurt', .45, [
    (0, dict(sx=2, cx=2, cy=0, pz=0, py=-.02, hx=0, lae=16, rae=16, lao=9, rao=9)),
    (.22, dict(sx=-12, cx=-16, cy=18, pz=-.07, py=-.06, hx=14, hy=-10, lae=58, rae=58, lao=32, rao=32, rfz=-.18), 'out'),
    (1, dict(sx=2, cx=2, cy=0, pz=0, py=-.02, hx=0, hy=0, lae=16, rae=16, lao=9, rao=9, rfz=-.03)),
], loop=False)
# Struck in the chest: arms fly, knees give, lands on the back and settles.
clip('death_back', 1.5, [
    (0, dict(py=-.02, pz=0, prx=0, sx=2, cx=2, hx=0, las=10, ras=10, lao=12, rao=12, lae=30, rae=30, hold=1)),
    (.10, dict(py=-.04, pz=-.05, prx=-8, sx=-12, cx=-18, hx=16, las=44, ras=52, lao=44, rao=50, lae=40, rae=34), 'out'),
    (.30, dict(py=-.30, pz=-.20, prx=-34, sx=-8, cx=-6, hx=14, las=70, ras=82, lao=58, rao=62, lae=22, rae=20, lfz=.10, rfz=.02), 'in'),
    (.46, dict(py=-.80, pz=-.42, prx=-84, sx=-3, cx=-2, hx=12, las=62, ras=74, lao=74, rao=78, lae=14, rae=12, lfz=.30, rfz=.26, lfy=.10, rfy=.02, lfp=-36, rfp=-30)),
    (.54, dict(py=-.775, pz=-.43, prx=-80, sx=-1, cx=2, hx=20, las=40, ras=50, lfy=.16, rfy=.07)),
    (.66, dict(py=-.80, pz=-.44, prx=-86, sx=-1, cx=0, hx=2, las=24, ras=30, lao=72, rao=80, lae=18, rae=10, lfy=.02, rfy=0, lfp=-58, rfp=-62, lfz=.32, rfz=.36, lfw=40, rfw=46)),
    (1, dict(py=-.80, pz=-.44, prx=-86, sx=-1, cx=0, hx=0, hy=22, las=20, ras=26, lao=70, rao=80, lae=20, rae=10, lfy=0, rfy=0, lfp=-60, rfp=-64, lfz=.32, rfz=.36, lfw=44, rfw=50)),
], loop=False)
# Folds over the wound, drops to the knees, then falls on the face.
clip('death_front', 1.7, [
    (0, dict(py=-.02, pz=0, prx=0, sx=2, cx=2, hx=0, las=14, ras=14, lao=10, rao=10, lae=40, rae=40)),
    (.12, dict(py=-.10, pz=-.05, prx=8, sx=22, cx=20, hx=12, las=34, ras=34, lao=4, rao=4, lae=104, rae=104), 'out'),
    (.34, dict(py=-.46, pz=-.03, prx=2, sx=20, cx=18, hx=16, las=22, ras=22, lae=92, rae=92, lfz=-.30, rfz=-.34, lfp=62, rfp=66), 'in'),
    (.44, dict(py=-.475, pz=0, prx=6, sx=16, cx=14, hx=18, lfz=-.32, rfz=-.36, lfp=66, rfp=68)),
    (.52, dict(py=-.48, prx=14, sx=16, cx=14), 'in'),
    (.68, dict(py=-.79, pz=.26, prx=84, sx=4, cx=2, hx=-16, hy=-30, las=120, ras=96, lao=30, rao=44, lae=60, rae=80, lfz=-.52, rfz=-.56, lfp=88, rfp=86)),
    (.74, dict(py=-.775, prx=82, cx=5, hx=-10)),
    (1, dict(py=-.80, pz=.28, prx=88, sx=2, cx=0, hx=-6, hy=-58, las=128, ras=88, lao=36, rao=50, lae=56, rae=74, lfz=-.54, rfz=-.58, lfp=90, rfp=88, lfw=20, rfw=26)),
], loop=False)
clip('cheer', 1.5, [
    (0, dict(py=-.07, tx=-.30, ty=.10, tz=.22, te=80, las=20, lao=30, lae=90, hx=-4, cx=4)),
    (.18, dict(py=-.11, ty=.02, tz=.24, te=72, cx=10, lae=100, hx=2), 'out'),
    (.42, dict(py=.03, tx=-.30, ty=.50, tz=.08, te=88, las=150, lao=28, lae=24, cx=-9, hx=-16, lfp=22, rfp=22)),
    (.58, dict(py=.0, ty=.47, te=94, las=142, lae=36, cx=-8, hx=-14, lfp=8, rfp=8)),
    (.80, dict(py=-.05, ty=.24, te=84, las=70, lao=36, lae=80, cx=0, hx=-6, lfp=0, rfp=0)),
], base=dict(rik=1, lfx=.05, rfx=.05, rpo=.8))
clip('cheer_free', 1.4, [  # both fists, a small hop
    (0, dict(py=-.09, las=40, ras=40, lao=24, rao=24, lae=100, rae=100, cx=8, hx=0)),
    (.20, dict(py=-.13, las=26, ras=26, lae=112, rae=112, cx=12, hx=6), 'out'),
    (.42, dict(py=.06, lfy=.05, rfy=.05, lfp=24, rfp=24, las=164, ras=164, lao=16, rao=16, lae=18, rae=18, cx=-9, hx=-15)),
    (.60, dict(py=-.02, lfy=0, rfy=0, lfp=2, rfp=2, las=156, ras=156, lae=34, rae=34, cx=-6, hx=-12)),
    (.80, dict(py=-.07, las=92, ras=92, lao=26, rao=26, lae=88, rae=88, cx=2, hx=-4)),
], base=dict(lfx=.05, rfx=.05))

# ───────────────────────────── sword and shield ─────────────────────────────
clip('m_idle', 3.0, [(0, dict(hy=14, te=62)), (.35, dict(hy=2, te=58, ly=-.09)), (.6, dict(hy=26, te=66, ly=-.12)), (.85, dict(hy=18))],
     base={**GUARD, **MILITIA}, post=breathe(1.1, .8))
clip('m_walk', 1.0, stride=1.5, base={**MILITIA, 'te': 82, 'tz': .16, 'ty': -.24, 'ly': -.14, 'lz': .22, 'uw': 48},
     post=locomotion(**{**WALK, 'stride': 1.5, 'arms': 'none', 'twist': 4}))
clip('m_run', 1.0, stride=2.3, base={**MILITIA, 'te': 48, 'tz': .18, 'ty': -.20, 'ly': -.04, 'lz': .28, 'uw': 26, 'hx': -7},
     post=locomotion(**{**RUN, 'stride': 2.3, 'arms': 'none', 'twist': 7}))
# Wind up over the right shoulder, step in, cut down across the body, recover behind the shield.
clip('m_slash', 1.5, [
    (0, dict(te=62, tw=6, tx=-.27, ty=-.20, tz=.22, tr=0, cy=-8, sx=5, cx=5, pz=0, py=-.055, lfz=.16, lfy=0, uw=22)),
    (.18, dict(te=118, tw=-24, tx=-.33, ty=.16, tz=.04, tr=10, cy=-34, sx=0, cx=-3, pz=-.06, py=-.04, ly=-.02, lz=.33)),
    (.27, dict(te=132, tw=-26, tx=-.33, ty=.21, tz=-.01, tr=12, cy=-40, sx=-2, cx=-5, pz=-.07, lfz=.17, lfy=.04), 'in'),
    (.38, dict(te=6, tw=18, tx=-.02, ty=-.08, tz=.47, tr=42, cy=16, sx=12, cx=14, pz=.14, py=-.11, lfz=.40, lfy=0, ly=-.14, lz=.22, uw=52)),
    (.46, dict(te=-26, tw=62, tx=.13, ty=-.26, tz=.36, tr=56, cy=32, sx=14, cx=15, pz=.15, uw=62), 'out'),
    (.60, dict(te=-14, tw=54, tx=.08, ty=-.28, tz=.32, tr=40, cy=24, sx=11, cx=10, pz=.11, lfz=.38)),
    (.80, dict(te=46, tw=14, tx=-.20, ty=-.24, tz=.26, tr=8, cy=-2, sx=6, cx=6, pz=.03, lfz=.22, lfy=.03, uw=28)),
], base={**GUARD, **MILITIA}, hit=.38)
# A quick lunge past the rim of the shield.
clip('m_thrust', 1.5, [
    (0, dict(te=62, tw=6, tx=-.27, ty=-.20, tz=.22, cy=-8, sx=5, cx=5, pz=0, py=-.055, lfz=.16, lfy=0)),
    (.20, dict(te=14, tw=4, tx=-.32, ty=-.06, tz=-.02, cy=-36, sx=3, cx=2, pz=-.08, py=-.07, ly=-.02, lz=.36)),
    (.28, dict(te=12, tw=4, tx=-.32, ty=-.05, tz=-.05, cy=-40, pz=-.09, lfz=.17, lfy=.04), 'in'),
    (.38, dict(te=26, tw=2, tx=-.12, ty=.0, tz=.50, cy=26, sx=12, cx=8, pz=.20, py=-.14, lfz=.46, lfy=0, lz=.22, ly=-.10, uw=50)),
    (.46, dict(te=27, tw=2, tz=.49, cy=25, pz=.20)),
    (.68, dict(te=40, tw=6, tx=-.24, ty=-.18, tz=.26, cy=-4, sx=6, cx=6, pz=.06, py=-.07, lfz=.24, lfy=.03, uw=24)),
], base={**GUARD, **MILITIA}, hit=.38)
clip('m_block', .5, [
    (0, dict(ly=-.10, lz=.30, uw=22, pz=0, cy=-8, sx=5, cx=5, py=-.055)),
    (.18, dict(ly=.10, lz=.40, uw=6, lx=.10, pz=-.03, cy=14, sx=10, cx=8, py=-.10, hx=14), 'out'),
    (.34, dict(ly=.08, lz=.30, uw=6, lx=.10, pz=-.10, cy=8, sx=0, cx=2, py=-.11), 'out'),
    (1, dict(ly=-.10, lz=.30, uw=22, lx=.20, pz=0, cy=-8, sx=5, cx=5, py=-.055, hx=0)),
], loop=False, base={**GUARD, **MILITIA})

# ───────────────────────────── spear (tool origin = right hand; the shaft runs 0.9 behind and 1.35 ahead) ─────────────────────────────
SPEAR = dict(msp=1, rik=1, lik=1, two=1, grip=.62, rpo=.7, lpo=.6, tx=-.24, ty=-.24, tz=-.10, te=10, tw=8)
clip('s_idle', 3.4, [(0, dict(hy=0)), (.3, dict(hy=18)), (.55, dict(hy=12, hx=2)), (.8, dict(hy=-16))],
     base=dict(rik=1, tx=-.31, ty=-.10, tz=.19, te=88, tw=0, lfw=16, rfw=18, lfx=.04, rfx=.04, msp=1, las=-4, lao=16, lae=30), post=breathe(1, .7))
clip('s_walk', 1.0, stride=1.5, base=dict(rik=1, tx=-.24, ty=-.02, tz=.24, te=118, tw=-6, rpo=.5),
     post=locomotion(**{**WALK, 'stride': 1.5, 'arms': 'left', 'twist': 4}))
clip('s_run', 1.0, stride=2.3, base={**SPEAR, 'te': 22, 'hx': -7}, post=locomotion(**{**RUN, 'stride': 2.3, 'arms': 'none', 'twist': 5}))
clip('s_guard', 2.6, [(0, dict(te=10, tz=-.10)), (.4, dict(te=7, tz=-.06)), (.7, dict(te=12, tz=-.12))],
     base={**GUARD, **SPEAR, 'pry': -30, 'cy': -12, 'hy': 34, 'lfz': .24, 'rfz': -.24}, post=breathe(1, .6))
clip('s_thrust', 1.6, [
    (0, dict(te=10, tw=8, tx=-.24, ty=-.24, tz=-.10, grip=.62, cy=-12, pry=-30, pz=0, py=-.07, sx=5, cx=5, lfz=.24, lfy=0)),
    (.20, dict(te=9, tw=9, tx=-.25, ty=-.16, tz=-.32, grip=.72, cy=-24, pry=-40, pz=-.12, py=-.08, sx=2, cx=2)),
    (.30, dict(te=8, tw=9, tz=-.36, grip=.74, cy=-27, pz=-.14, lfz=.26, lfy=.05), 'in'),
    (.40, dict(te=3, tw=3, tx=-.12, ty=-.13, tz=.34, grip=.34, cy=18, pry=-14, pz=.22, py=-.16, sx=12, cx=10, lfz=.56, lfy=0)),
    (.47, dict(te=4, tw=3, tz=.35, grip=.34, cy=19, pz=.23)),
    (.62, dict(te=8, tw=7, tx=-.23, ty=-.20, tz=-.08, grip=.60, cy=-6, pry=-26, pz=.10, py=-.10, sx=6, cx=6, lfz=.46)),
    (.82, dict(te=10, tw=8, ty=-.24, cy=-12, pz=.02, lfz=.28, lfy=.03)),
], base={**GUARD, **SPEAR, 'hy': 30}, hit=.40)
clip('s_brace', 2.4, [(0, dict(te=30, py=-.36)), (.5, dict(te=28, py=-.37))],  # butt to the ground, point at the horses
     base={**GUARD, **SPEAR, 'pry': -24, 'hy': 26, 'py': -.36, 'lfz': .34, 'rfz': -.34, 'rfp': 40, 'ty': -.30, 'tz': -.10, 'grip': .62}, post=breathe(1, .3))

# ───────────────────────────── bow ─────────────────────────────
BOW = dict(lik=1, lx=.26, ly=-.36, lz=.16, ue=60, uw=24, lpo=.7)
clip('a_idle', 3.2, [(0, dict(hy=4)), (.3, dict(hy=22)), (.55, dict(hy=10)), (.8, dict(hy=-20))], base={**BOW, 'lfw': 20, 'rfw': 16, 'lfx': .04, 'hold': 0}, post=breathe())
clip('a_walk', 1.0, stride=1.5, base={**BOW, 'hold': 0}, post=locomotion(**{**WALK, 'stride': 1.5, 'arms': 'right'}))
clip('a_run', 1.0, stride=2.35, base={**BOW, 'ly': -.24, 'lz': .22, 'ue': 40, 'rae': 62, 'hx': -7, 'hold': 0}, post=locomotion(**{**RUN, 'arms': 'right'}))
AIM = dict(py=-.045, pry=-48, cy=-22, sy=-6, hy=52, lfz=.17, rfz=-.17, lfw=-6, rfw=62, lfx=.02, rfx=.05, msp=1, lik=1, rik=1, hold=0, lpo=.35, lpu=-.8, rpo=1, rpu=.15)
clip('a_shoot', 2.0, [
    (0, dict(lx=.06, ly=-.20, lz=.42, ue=62, uw=-6, tx=-.24, ty=-.22, tz=.16, nock=0, arrow=0, cz=0, pz=0, hx=4)),
    (.10, dict(tx=-.24, ty=.16, tz=.02, hx=2)),
    (.17, dict(tx=-.17, ty=.30, tz=-.10, arrow=0, nock=0, hx=3)),       # to the quiver, behind the shoulder
    (.18, dict(nock=0)),
    (.31, dict(lx=.03, ly=-.06, lz=.46, ue=72, tx=-.02, ty=-.05, tz=.28, nock=0, hx=8)),
    (.32, dict(nock=1, arrow=1)),
    (.36, dict(lx=.02, ly=.06, lz=.50, ue=80, tx=.0, ty=.05, tz=.32, nock=1, arrow=1, hx=2)),
    (.50, dict(lx=.02, ly=.19, lz=.56, ue=90, uw=0, tx=-.06, ty=.19, tz=.02, hx=-2, pz=-.02, cz=-2)),
    (.555, dict(lx=.02, ly=.19, lz=.56, tx=-.065, ty=.19, tz=.0, nock=1, arrow=1)),
    (.565, dict(nock=0, arrow=0)),
    (.62, dict(tx=-.16, ty=.17, tz=-.12, lx=.03, ly=.17, lz=.55, uw=4, ue=84), 'out'),
    (.76, dict(lx=.05, ly=.06, lz=.50, ue=76, tx=-.24, ty=.02, tz=.02, hx=0, pz=0)),
    (.90, dict(lx=.06, ly=-.14, lz=.44, ue=66, tx=-.25, ty=-.16, tz=.12)),
], base=AIM, hit=.56)

# ───────────────────────────── riders (stirrups and saddle come from the horse) ─────────────────────────────
RIDE = dict(sx=0, cx=2, lik=1, lx=.10, ly=-.24, lz=.34, lpo=.7, rik=1, rpo=.7)
LANCE_UP = dict(tx=-.30, ty=-.24, tz=.18, te=84, tw=-4, msp=.6)
LANCE_LOW = dict(tx=-.27, ty=-.16, tz=.10, te=4, tw=9, msp=1)
