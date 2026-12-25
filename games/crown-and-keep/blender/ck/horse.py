"""Horse skeleton, gaits and mounted clips. The same skeleton carries deer and sheep."""
import math
import numpy as np
from . import clips as C_
from .clips import RIDE, LANCE_UP, LANCE_LOW
from .rig import DEFAULTS, HUMAN_BONES, REST as HREST, Track, euler, gait, ik, limb_basis, norm, rx, ry, rz, solve_human, v

HORSE_BONES = ['body', 'fore', 'neck', 'hhead', 'tail1', 'tail2'] + [f'{leg}{i}' for leg in ('LF', 'RF', 'LH', 'RH') for i in (0, 1, 2)]
QB = {n: i for i, n in enumerate(HORSE_BONES)}
LEGS = dict(LF=(.15, .47), RF=(-.15, .47), LH=(.16, -.50), RH=(-.16, -.50))
TOP = dict(F=1.02, H=1.08)
MID = dict(F=.56, H=.60)
FET = .13
QREST = {'body': v(0, 1.15, -.30), 'fore': v(0, 1.15, .28), 'neck': v(0, 1.30, .58), 'hhead': v(0, 1.80, .98), 'tail1': v(0, 1.28, -.74), 'tail2': v(0, .98, -.86)}
for _k, (_x, _z) in LEGS.items():
    QREST[_k + '0'] = v(_x, TOP[_k[1]], _z)
    QREST[_k + '1'] = v(_x, MID[_k[1]], _z + (.02 if _k[1] == 'F' else -.07))
    QREST[_k + '2'] = v(_x, FET, _z)
SADDLE = v(0, 1.50, .02)

HD = dict(bx=0, by=0, bz=0, bp=0, bw=0, br=0, fp=0, np=0, nw=0, hdp=0, tail=8, tails=0, free=0)
for _k in LEGS:
    HD.update({_k + 'z': 0, _k + 'y': 0, _k + 'p': 0, _k + 'x': 0})


def solve_horse(c):
    out = {}
    br = euler(c['bp'], c['bw'], c['br'])
    centre = v(0, 1.15, 0)
    bp = centre + v(c['bx'], c['by'], c['bz'])
    at = lambda p: bp + br @ (p - centre)
    out['body'] = (br, at(QREST['body']), 1)
    fr = br @ rx(c['fp'])
    fp = at(QREST['fore'])
    out['fore'] = (fr, fp, 1)
    af = lambda p: fp + fr @ (p - QREST['fore'])
    nr = fr @ euler(c['np'], c['nw'], 0)
    n_ = af(QREST['neck'])
    out['neck'] = (nr, n_, 1)
    hr = nr @ euler(c['hdp'], c['nw'] * .5, 0)
    out['hhead'] = (hr, n_ + nr @ (QREST['hhead'] - QREST['neck']), 1)
    t1 = br @ euler(c['tail'], c['tails'], 0)
    out['tail1'] = (t1, at(QREST['tail1']), 1)
    out['tail2'] = (t1 @ euler(c['tail'] * .8 - 6, c['tails'] * .8, 0), at(QREST['tail1']) + t1 @ (QREST['tail2'] - QREST['tail1']), 1)
    for k, (x, z) in LEGS.items():
        front = k[1] == 'F'
        hip = af(QREST[k + '0']) if front else at(QREST[k + '0'])
        off = v(c[k + 'x'], c[k + 'y'], c[k + 'z'])
        pitch = c[k + 'p']
        hoof = v(x, 0, z) + off
        if c['free'] > .001:
            hb = at(v(x, 0, z) + off)
            hoof = hoof * (1 - c['free']) + hb * c['free']
        frame = (br if c['free'] > .5 else np.eye(3))
        fr2 = frame @ rx(pitch)
        ankle = hoof + fr2 @ v(0, FET, 0)
        l1 = np.linalg.norm(QREST[k + '1'] - QREST[k + '0'])
        l2 = np.linalg.norm(QREST[k + '2'] - QREST[k + '1'])
        pole = frame @ v(0, 0, 1.0 if front else -1.0)
        knee, ankle = ik(hip, ankle, l1, l2, pole)
        fw = frame @ v(0, 0, 1)
        # keep the rest offset of the joints, so the straight leg matches the modelled one
        r0 = limb_basis(knee - hip, fw) @ limb_basis(QREST[k + '1'] - QREST[k + '0'], v(0, 0, 1)).T
        r1 = limb_basis(ankle - knee, fw) @ limb_basis(QREST[k + '2'] - QREST[k + '1'], v(0, 0, 1)).T
        out[k + '0'], out[k + '1'], out[k + '2'] = (r0, hip, 1), (r1, knee, 1), (fr2, ankle, 1)
    out['_saddle'] = (br, at(SADDLE))
    return out


def horse_gait(stride, duty, lift, phases, bob=0.0, bobph=0.0, beats=2, pitch=0.0, nod=0.0, base=None, toe=30):
    def post(t, c):
        for k, ph in phases.items():
            z, y, p = gait(t + ph, stride, duty, lift, toe, 6)
            c[k + 'z'], c[k + 'y'], c[k + 'p'] = z, y, p * (1.6 if y > .01 else 1)
        c['by'] += bob * math.cos(2 * math.pi * (beats * t + bobph)) - bob - .02
        c['bp'] += pitch * math.sin(2 * math.pi * t + 1.2)
        c['fp'] += -pitch * .5 * math.sin(2 * math.pi * t + 1.2)
        c['np'] += nod * math.sin(2 * math.pi * (beats if beats == 2 else 1) * t + .6)
        c['tails'] += 8 * math.sin(2 * math.pi * t)
        c['br'] += 1.2 * math.sin(2 * math.pi * t)
    return post


WALKQ = dict(LH=0, LF=.75, RH=.5, RF=.25)
TROTQ = dict(LH=0, RF=0, RH=.5, LF=.5)
GALLOPQ = dict(LH=0, RH=-.10, LF=-.42, RF=-.54)

CLIPS_M, CLIPS_Q = {}, {}
SOFT_NECK = dict(np=6, hdp=4)


def mclip(name, dur, horse=(), rider=(), hbase=None, rbase=None, hpost=None, rpost=None, loop=True, hit=None, stride=0.0, animal=False):
    hd = {**HD, **(hbase or {})}
    rd = {**DEFAULTS, **RIDE, **(rbase or {})}
    e = dict(name=name, dur=dur, loop=loop, hit=hit, stride=stride, h=Track(horse, loop, hd), r=Track(rider, loop, rd), hpost=hpost, rpost=rpost)
    CLIPS_M[name] = e


def horse_channels(e, t):
    h = e['h'].at(t)
    if e['hpost']:
        e['hpost'](t, h)
    return h


def solve_mounted(e, t):
    out = solve_horse(horse_channels(e, t))
    r = e['r'].at(t)
    if e['rpost']:
        e['rpost'](t, r)
    br, sad = out.pop('_saddle')
    # the rider absorbs part of the horse's pitch
    seat_r = br @ euler(0, 0, 0)
    st = {}
    for s, sign in (('L', 1), ('R', -1)):
        ankle = sad + br @ v(sign * .36, -.66 + r.get('stup', 0), .10)
        st[s] = (ankle, br @ norm(v(sign * .55, .1, 1)), br @ ry(sign * 14) @ rx(-10))
    if r.get('off', 0) > .001:   # thrown from the saddle: the body falls on its own
        k = min(1.0, r['off'])
        root_p = sad * (1 - k) + v(r['ox'], r['oy'], r['oz']) * k
        root_r = seat_r if k < .3 else euler(r['orx'], r['ory'], r['orz'])
        for s, sign in (('L', 1), ('R', -1)):
            a0, p0, f0 = st[s]
            leg = root_p + root_r @ v(sign * .16, -.62, .22 if s == 'L' else .05)
            st[s] = (a0 * (1 - k) + leg * k, root_r @ v(sign * .3, 0, 1), root_r)
        man = solve_human(r, (root_r, root_p), st)
    else:
        man = solve_human(r, (seat_r, sad), st)
    out.update(man)
    return out


def ride(amount, lag=.1, beats=2, lean=0.0, wind=0.0, lance=1.0):
    def post(t, c):
        w = 2 * math.pi * (beats * t - lag)
        c['py'] += amount * .5 * math.cos(w) + amount * .3
        c['sx'] += -amount * 60 * math.sin(w) + lean * .5 - 2
        c['cx'] += amount * 50 * math.sin(w - .4) + lean * .5
        c['hx'] += -lean * .5
        c['ty'] += amount * .35 * math.cos(w - .5)
        c['te'] += amount * 40 * math.sin(w - .3) * lance
        c['ly'] += amount * .3 * math.cos(w)
        c['wind'] += wind
        c['capes'] += math.sin(w)
    return post


def breathe_h(t, c):
    c['by'] += .006 * math.sin(4 * math.pi * t)
    c['tails'] += 14 * math.sin(2 * math.pi * t) * math.sin(6 * math.pi * t)


STAND = dict(LFz=.03, RHz=-.05)
mclip('idle', 4.0, [(0, dict(np=4, nw=0, hdp=2)), (.2, dict(np=10, nw=8, hdp=8)), (.35, dict(np=2, nw=10, hdp=-6)), (.42, dict(np=8, nw=6, hdp=10)), (.6, dict(np=4, nw=-10, hdp=2)),
                   (.68, dict(LFy=0, LFz=.03, LFp=0)), (.74, dict(LFy=.16, LFz=.08, LFp=50)), (.80, dict(LFy=.02, LFz=.12, LFp=0)), (.86, dict(LFy=0, LFz=-.05)), (.95, dict(LFz=.03))],
      [(0, dict(hy=0)), (.3, dict(hy=20)), (.6, dict(hy=-22)), (.9, dict(hy=-4))], hbase=STAND, rbase=LANCE_UP, hpost=breathe_h, rpost=C_.breathe(.8, .3))
mclip('walk', 1.0, stride=1.75, hbase=SOFT_NECK, rbase=LANCE_UP, hpost=horse_gait(1.75, .62, .12, WALKQ, .014, .1, 2, .8, 4), rpost=ride(.014, lance=.5))
mclip('trot', 1.0, stride=2.9, hbase=dict(np=-2, hdp=6, tail=16), rbase=LANCE_UP, hpost=horse_gait(2.9, .42, .22, TROTQ, .045, .3, 2, .6, 2), rpost=ride(.05, .35, lean=4, wind=10, lance=.4))
G_H = dict(np=14, hdp=-4, tail=42)
mclip('gallop', 1.0, stride=4.9, hbase=G_H, rbase={**LANCE_UP, 'te': 64, 'tw': -2}, hpost=horse_gait(4.9, .27, .30, GALLOPQ, .06, .35, 1, 5.5, 8, toe=50), rpost=ride(.06, .3, 1, lean=20, wind=30, lance=.4))
mclip('charge', 1.0, stride=4.9, hbase=G_H, rbase=LANCE_LOW, hpost=horse_gait(4.9, .27, .30, GALLOPQ, .06, .35, 1, 5.5, 8, toe=50), rpost=ride(.06, .3, 1, lean=30, wind=36, lance=.12))
# Overhand stab from the saddle; the horse gathers itself and surges with the blow.
mclip('strike', 1.6, [
    (0, dict(bz=0, bp=0, np=4, hdp=4)), (.24, dict(bz=-.10, bp=-4, np=-10, hdp=16, RFz=.0, RFy=0)), (.30, dict(RFy=.10, RFz=.06, RFp=30)),
    (.40, dict(bz=.12, bp=2, np=10, hdp=0, RFy=.0, RFz=.22, RFp=0)), (.55, dict(bz=.12, np=8, RFz=.22)), (.72, dict(RFy=.06, RFz=.1)), (.85, dict(bz=0, RFy=0, RFz=0, np=4))],
      [(0, dict(tx=-.30, ty=-.10, tz=.12, te=16, tw=6, cy=-6, cx=2, sx=0)),
       (.20, dict(tx=-.30, ty=.32, tz=-.10, te=-12, tw=8, cy=-30, cx=-6, sx=-4)),
       (.28, dict(tx=-.30, ty=.36, tz=-.16, te=-14, tw=8, cy=-36, cx=-8, sx=-5), 'in'),
       (.40, dict(tx=-.18, ty=.06, tz=.46, te=-22, tw=4, cy=22, cx=18, sx=12, hx=-8)),
       (.48, dict(tz=.47, te=-21, cy=23)),
       (.72, dict(tx=-.29, ty=.02, tz=.14, te=4, tw=6, cy=-4, cx=4, sx=2, hx=0))],
      hbase=STAND, rbase=dict(msp=1), hit=.40)
mclip('cheer', 1.8, [  # rears up
    (0, dict(bp=0, by=0, bz=0, np=6, LFy=0, RFy=0, LFz=0, RFz=0)), (.14, dict(bp=4, by=-.10, np=16, bz=-.04)),
    (.42, dict(bp=-36, by=.30, bz=-.22, np=-6, hdp=22, LFy=.92, LFz=-.02, LFp=70, RFy=.74, RFz=.12, RFp=50, LHz=.12, RHz=.12, tail=20)),
    (.58, dict(bp=-34, by=.28, bz=-.2, LFy=.76, LFz=.12, LFp=50, RFy=.92, RFz=0, RFp=70, LHz=.12, RHz=.12)),
    (.82, dict(bp=2, by=-.06, bz=0, np=12, hdp=0, LFy=0, RFy=0, LFz=0, RFz=0, LFp=0, RFp=0, LHz=0, RHz=0))],
      [(0, dict(te=84, ty=-.24, sx=0, cx=2)), (.42, dict(te=70, ty=.34, tx=-.26, tz=.16, sx=18, cx=10, hx=-6)), (.6, dict(te=78, ty=.36, sx=16, cx=8)), (.85, dict(te=84, ty=-.2, sx=2, cx=6))],
      rbase=LANCE_UP, hit=None)
DR = dict(ox=0, oy=1.5, oz=0, orx=0, ory=0, orz=0, off=0, stup=0)
mclip('death', 1.9, [
    (0, dict(by=0, br=0, bp=0, bz=0, np=4, free=0)),
    (.14, dict(bp=-7, np=-20, hdp=20, by=.02), 'in'),
    (.36, dict(bp=16, by=-.42, bz=.18, np=26, br=10, LFz=-.42, RFz=-.36, LFp=70, RFp=70, free=0), 'in'),
    (.40, dict(free=.2)),
    (.62, dict(bp=4, by=-.80, bx=.30, bz=.22, br=-84, np=16, hdp=8, free=1, LFz=.10, RFz=.26, LHz=-.12, RHz=.10, LFy=.12, RFy=.22, LHy=.06, RHy=.18, LFp=20, RFp=30, tail=10)),
    (.70, dict(by=-.76, br=-80)),
    (.80, dict(by=-.80, br=-86, np=10)),
    (1, dict(bp=3, by=-.80, br=-86, np=14, hdp=6, LFz=.12, RFz=.24, LHz=-.12, RHz=.08, LFp=26, RFp=34))],
      [(0, dict(off=0, ox=0, oy=1.5, oz=0, orx=0, ory=0, orz=0, te=60, tx=-.30, ty=-.1, tz=.2, rik=1, lik=1, hold=1)),
       (.16, dict(off=0, sx=-10, cx=-14, hx=10)),
       (.30, dict(off=.0, oy=1.35, oz=.2, sx=18, cx=16, lik=0, rik=0, las=80, ras=90, lao=40, rao=50)),
       (.32, dict(off=.35, oy=1.45, ox=.1, oz=.45, orx=30, orz=0)),
       (.50, dict(off=1, oy=.75, ox=.50, oz=1.05, orx=70, orz=-30, las=120, ras=130, lae=40, rae=30), 'in'),
       (.64, dict(oy=.18, ox=.70, oz=1.35, orx=88, orz=-20, sx=2, cx=2, hx=-10, las=130, ras=110, lae=70, rae=60)),
       (.72, dict(oy=.24, orx=86)),
       (.82, dict(oy=.17, ox=.72, oz=1.42, orx=90, orz=-16)),
       (1, dict(oy=.17, ox=.72, oz=1.42, orx=90, orz=-16, las=124, ras=100))],
      rbase=DR, loop=False)
mclip('hurt', .5, [(0, dict(bp=0, np=4, bz=0)), (.3, dict(bp=-5, np=-16, hdp=18, bz=-.06), 'out'), (1, dict(bp=0, np=4, hdp=0, bz=0))],
      [(0, dict(sx=0, cx=2)), (.25, dict(sx=-12, cx=-12, hx=12, cy=14), 'out'), (1, dict(sx=0, cx=2, hx=0, cy=0))], hbase=STAND, rbase=LANCE_UP, loop=False)


def animal(name, dur, horse=(), hbase=None, hpost=None, loop=True, stride=0.0):
    CLIPS_Q[name] = dict(name=name, dur=dur, loop=loop, hit=None, stride=stride, h=Track(horse, loop, {**HD, **(hbase or {})}), hpost=hpost)


def solve_animal(e, t):
    out = solve_horse(horse_channels(e, t))
    out.pop('_saddle')
    return out


animal('idle', 4.0, [(0, dict(np=0, nw=0, hdp=0)), (.25, dict(np=-6, nw=22, hdp=4)), (.45, dict(np=-6, nw=20)), (.65, dict(np=2, nw=-18)), (.9, dict(np=0, nw=0))], hbase=STAND, hpost=breathe_h)
animal('graze', 3.6, [(0, dict(np=88, hdp=-28, nw=0)), (.15, dict(np=92, hdp=-22, nw=5)), (.3, dict(np=87, hdp=-30, nw=8)), (.5, dict(np=92, hdp=-22, nw=2)), (.7, dict(np=88, hdp=-30, nw=-7)), (.85, dict(np=92, hdp=-23, nw=-5))],
       hbase={**STAND, 'fp': 5, 'by': -.03, 'LFz': .12, 'RFz': -.10}, hpost=breathe_h)
animal('walk', 1.0, stride=1.75, hbase=SOFT_NECK, hpost=horse_gait(1.75, .62, .12, WALKQ, .014, .1, 2, .8, 4))
animal('run', 1.0, stride=4.4, hbase=dict(np=-4, hdp=8, tail=30), hpost=horse_gait(4.4, .27, .36, GALLOPQ, .10, .35, 1, 8, 6, toe=50))
