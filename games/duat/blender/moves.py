"""Clips for the shared human skeleton. Attack clips follow one clock: the blow lands at 1.0 s, the
follow-through ends at 1.4 s, the recovery at 2.4 s; the game scrubs them with the fight's own timing."""
from lib import *

def P(**k): return {n.replace('_', '.') if n[-2:] in ('_L', '_R') else n: v for n, v in k.items()}

READY = P(root=(0, 0, 0), hips=(4, 0, -14), spine=(4, 0, -4), chest=(3, 0, -4), neck=(-2, 0, 8), head=(-4, 0, 12),
          thigh_L=(24, 7, 6), shin_L=(30,), thigh_R=(-14, 9, -14), shin_R=(16,), arm_R=(6, 16, 10), fore_R=(74, 0, 0), hand_R=(0, 0, 0), grip_R=(-14, 0, 0), clav_L=(0, 0, 0), clav_R=(0, 0, 0),
          arm_L=(34, 14, 6), fore_L=(82, 0, -52), hand_L=(0, 0, 0), grip_L=(0, 0, 0))
CALM = P(hips=(1, 0, 0), spine=(1, 0, 0), chest=(1, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), thigh_L=(3, 3, 6), shin_L=(4,), thigh_R=(-2, 3, 6), shin_R=(4,), arm_L=(4, 7, 0), fore_L=(14,), arm_R=(4, 7, 0), fore_R=(14,), grip_R=(-66,), grip_L=(-60,), hand_L=(0,), hand_R=(0,), clav_L=(0,), clav_R=(0,))

def r(b, **k): return merge(b, P(**k))

def make(A):
    C = A.clip
    # ---- standing
    C('ready', [(0, READY), (0.9, r(READY, spine=(7, 0, -4), chest=(4, 0, -4), arm_R=(8, 18, 10), arm_L=(36, 16, 6), shin_L=(33,), thigh_L=(26, 7, 6))), (1.8, READY)])
    C('idle', [(0, CALM), (1.4, r(CALM, chest=(-2, 0, 0), arm_L=(3, 9, 0), arm_R=(3, 9, 0), head=(2, 0, 4))), (2.8, CALM)])
    # ---- moving
    def stride(f, sw, kn, lean, arm, elb, bob=0, tw=8, g=-20):
        a = P(root=(0, 0, 0), hips=(lean, 0, tw), spine=(lean * .5, 0, -tw * .6), chest=(0, 0, -tw), neck=(-lean * .4, 0, tw * .4), head=(-lean * .6, 0, tw * .3), thigh_L=(sw, 2, 3), shin_L=(kn * .25,), foot_L=(-12,), thigh_R=(-sw * .75, 2, 3), shin_R=(kn * .55,), foot_R=(18,),
              arm_L=(-arm, 9, 0), fore_L=(elb, 0, -14), arm_R=(arm * .8, 10, 0), fore_R=(elb,), grip_R=(g,), air=bob * .3)
        b = P(root=(0, 0, 0), hips=(lean, 0, 0), spine=(lean * .5, 0, 0), chest=(0, 0, 0), neck=(-lean * .4,), head=(-lean * .6,), thigh_L=(4, 2, 3), shin_L=(kn * .16,), thigh_R=(sw * .55, 2, 3), shin_R=(kn,), foot_R=(20,), arm_L=(0, 9, 0), fore_L=(elb, 0, -14), arm_R=(0, 10, 0), fore_R=(elb,), grip_R=(g,), air=bob)
        return a, b
    for name, T, args in (('walk', 1.0, (24, 48, 3, 20, 28)), ('run', 0.62, (44, 92, 13, 38, 78, 0.05, 14, -30)), ('stalk', 1.1, (22, 40, 12, 10, 70, 0, 6, -10)), ('shamble', 1.5, (16, 24, 10, -4, 20, 0, 12))):
        a, b = stride(0, *args)
        if name == 'shamble':
            for q in (a, b): q.update(P(arm_L=(62, 10, -6), fore_L=(34,), arm_R=(48, 14, -4), fore_R=(50,), head=(14, 12, 0), neck=(10, 0, 0)))
            am, bm = mirror_pose(a), mirror_pose(b)
            for q in (am, bm): q.update(P(arm_L=(56, 12, -6), fore_L=(38,), arm_R=(54, 12, -4), fore_R=(44,), head=(14, -8, 0), neck=(10, 0, 0)))
        else:
            am, bm = mirror_pose(a), mirror_pose(b)
            for q in (am, bm): q['grip.R'] = a['grip.R']; q.pop('grip.L', None)
        C(name, [(0, a), (T / 4, b), (T / 2, am), (T * 3 / 4, bm), (T, a)])
    g = P(arm_L=(66, 6, -22), fore_L=(86, 0, -46), hips=(10, 0, -22), spine=(8, 0, 0), chest=(6, 0, 0), head=(-10, 0, 14), arm_R=(-12, 22, 0), fore_R=(80,))
    GUARD = merge(READY, g, P(thigh_L=(36, 8, 6), shin_L=(48,), thigh_R=(-6, 12, -12), shin_R=(36,)))
    C('guard', [(0, GUARD), (0.8, r(GUARD, spine=(10, 0, 0))), (1.6, GUARD)])
    a, b = stride(0, 16, 34, 9, 0, 60, 0, 4); am, bm = mirror_pose(a), mirror_pose(b)
    up = {k: v for k, v in GUARD.items() if k.split('.')[0] in ('arm', 'fore', 'spine', 'chest', 'neck', 'head', 'grip')}
    C('guardwalk', [(t, merge(q, up)) for t, q in ((0, a), (.3, b), (.6, am), (.9, bm), (1.2, a))])
    C('parry', [(0, GUARD), (0.10, merge(GUARD, P(arm_L=(84, 24, 12), fore_L=(40, 0, -40), chest=(-4, 0, 26), spine=(0, 0, 14), hips=(4, 0, -4), head=(-4, 0, -22)))), (0.34, GUARD)])
    # ---- the hero's sword: right to left, left to right, overhead
    S1w = merge(READY, P(hips=(6, 0, -34), spine=(4, 0, -20), chest=(0, 0, -26), head=(-4, 0, 52), neck=(0, 0, 18), arm_R=(58, 62, 46), fore_R=(86,), grip_R=(-36,), hand_R=(0,), arm_L=(48, 8, -8), fore_L=(70, 0, -40), thigh_L=(10, 7, 4), shin_L=(22,), thigh_R=(-10, 10, -14), shin_R=(30,)))
    S1h = merge(READY, P(hips=(12, 0, 16), spine=(8, 0, 12), chest=(6, 0, 16), head=(-8, 0, -20), neck=(0, 0, -10), arm_R=(82, 8, 8), fore_R=(16,), grip_R=(-52, 0, 20), hand_R=(0, 0, 0), arm_L=(-14, 28, 0), fore_L=(66, 0, -20), thigh_L=(40, 6, 6), shin_L=(44,), thigh_R=(-28, 8, -8), shin_R=(14,), heel_R=(26)))
    S1h['heel.R'] = 26
    S1f = merge(S1h, P(hips=(12, 0, 30), spine=(10, 0, 20), chest=(8, 0, 30), arm_R=(64, -8, -46), fore_R=(38,), head=(-8, 0, -46), grip_R=(-60, 0, -20)))
    C('light1', [(0, READY), (0.55, S1w), (0.72, S1w), (0.98, S1h), (1.16, S1f), (1.4, S1f), (2.4, READY)])
    S2w = S1f
    S2h = merge(S1h, P(hips=(10, 0, -4), spine=(6, 0, -10), chest=(4, 0, -12), head=(-6, 0, 18), arm_R=(84, 30, 12), fore_R=(14,), grip_R=(-60, 0, 0), hand_R=(0, 0, 0), arm_L=(30, 24, 0), fore_L=(60, 0, -30)))
    S2f = merge(S2h, P(hips=(8, 0, -26), spine=(4, 0, -22), chest=(2, 0, -30), head=(-4, 0, 56), arm_R=(62, 74, 40), fore_R=(24,), grip_R=(-40, 0, 40)))
    C('light2', [(0, S1f), (0.5, merge(S2w, P(chest=(8, 0, 38), arm_R=(70, -14, -56), fore_R=(60,)))), (0.98, S2h), (1.18, S2f), (1.4, S2f), (2.4, READY)])
    S3w = merge(READY, P(hips=(-4, 0, -12), spine=(-10, 0, -6), chest=(-14, 0, -8), head=(6, 0, 16), arm_R=(168, 18, 0), fore_R=(52,), grip_R=(-20,), arm_L=(70, 10, -10), fore_L=(40, 0, -30), thigh_L=(44, 5, 4), shin_L=(58,), thigh_R=(-10, 8, -10), shin_R=(18,)))
    S3h = merge(READY, P(hips=(26, 0, 6), spine=(18, 0, 4), chest=(16, 0, 8), head=(-30, 0, -8), neck=(-10, 0, 0), arm_R=(72, 4, -8), fore_R=(8,), grip_R=(-58,), arm_L=(-24, 30, 0), fore_L=(50,), thigh_L=(62, 6, 6), shin_L=(74,), thigh_R=(-26, 8, -8), shin_R=(24,)))
    S3h['heel.R'] = 30
    S3f = merge(S3h, P(hips=(34, 0, 8), spine=(24, 0, 6), arm_R=(44, 0, -10), grip_R=(-50,)))
    C('light3', [(0, READY), (0.5, S3w), (0.74, S3w), (0.98, S3h), (1.12, S3f), (1.4, S3f), (2.4, READY)])
    HW = merge(S3w, P(hips=(-8, 0, -30), spine=(-14, 0, -14), chest=(-16, 0, -20), head=(8, 0, 40), arm_R=(150, 34, 20), fore_R=(84,), grip_R=(-40,), arm_L=(120, 14, -10), fore_L=(70, 0, -20), thigh_L=(20, 7, 6), shin_L=(40,), thigh_R=(-6, 12, -16), shin_R=(46,)))
    C('heavy', [(0, READY), (0.45, HW), (0.78, merge(HW, P(spine=(-18, 0, -18)))), (0.98, S3h), (1.12, S3f), (1.4, S3f), (2.4, READY)])
    TW = merge(READY, P(hips=(6, 0, -40), spine=(4, 0, -20), chest=(2, 0, -20), head=(-4, 0, 58), arm_R=(-34, 20, 0), fore_R=(98,), grip_R=(-62,), arm_L=(76, 6, -14), fore_L=(26, 0, -20), thigh_L=(16, 7, 6), shin_L=(40,), thigh_R=(-4, 12, -20), shin_R=(44,)))
    TH = merge(READY, P(hips=(20, 0, 18), spine=(12, 0, 12), chest=(8, 0, 16), head=(-22, 0, -36), arm_R=(84, 2, -4), fore_R=(8,), grip_R=(-88,), arm_L=(-30, 24, 0), fore_L=(56,), thigh_L=(58, 5, 6), shin_L=(62,), thigh_R=(-34, 6, -6), shin_R=(10,)))
    TH['heel.R'] = 34
    C('thrust', [(0, READY), (0.5, TW), (0.76, merge(TW, P(arm_R=(-42, 22, 0)))), (0.97, TH), (1.4, TH), (2.4, READY)])
    SW = merge(S1w, P(hips=(8, 0, -48), spine=(6, 0, -30), chest=(4, 0, -34), head=(-4, 0, 80), arm_R=(70, 78, 40), fore_R=(40,), grip_R=(-60, 0, 20)))
    SF = merge(S1f, P(hips=(12, 0, 50), spine=(10, 0, 30), chest=(8, 0, 34), head=(-8, 0, -70), arm_R=(76, 0, -52), fore_R=(20,), grip_R=(-80, 0, -20)))
    C('sweep', [(0, READY), (0.55, SW), (0.76, SW), (1.0, merge(S1h, P(grip_R=(-84,)))), (1.2, SF), (1.4, SF), (2.4, READY)])
    spinp = lambda d, q: merge(q, {'spin': (0, 0, d)})
    WP = merge(READY, P(hips=(10, 0, 0), arm_R=(10, 84, 0), fore_R=(6,), grip_R=(0, 0, 78), arm_L=(10, 84, 0), fore_L=(6,), grip_L=(0, 0, 78), thigh_L=(28, 14, 0), shin_L=(44,), thigh_R=(8, 14, 0), shin_R=(40,)))
    C('whirl', [(0, READY), (0.6, merge(SW, {'spin': (0, 0, -30)})), (0.95, spinp(30, WP)), (1.06, spinp(120, WP)), (1.17, spinp(210, WP)), (1.28, spinp(300, WP)), (1.4, spinp(360, WP)), (2.4, merge(READY, {'spin': (0, 0, 360)}))])
    LP = merge(S3w, P(thigh_L=(70, 8, 0), shin_L=(96,), thigh_R=(20, 8, 0), shin_R=(80,), foot_L=(20,), foot_R=(30,), hips=(-6, 0, -6)), {'air': 0.42})
    C('leap', [(0, merge(READY, P(thigh_L=(50, 8, 0), shin_L=(86,), thigh_R=(30, 8, 0), shin_R=(80,)))), (0.45, LP), (0.72, merge(LP, {'air': 0.36})), (0.98, S3h), (1.12, S3f), (1.4, S3f), (2.4, READY)])
    B0 = merge(READY, P(hips=(2, 0, -62), spine=(0, 0, -10), chest=(-2, 0, -8), head=(-2, 0, 70), neck=(0, 0, 10), arm_L=(88, 26, 40), fore_L=(4, 0, 0), grip_L=(4,), arm_R=(82, 30, 10), fore_R=(110, 0, 0), thigh_L=(20, 16, 20), shin_L=(22,), thigh_R=(-8, 18, -10), shin_R=(22,)))
    C('shoot', [(0, READY), (0.45, B0), (0.9, merge(B0, P(arm_R=(74, 74, 40), fore_R=(132,), chest=(-4, 0, -14)))), (0.98, merge(B0, P(arm_R=(60, 92, 60), fore_R=(112,), chest=(-4, 0, -14)))), (1.4, merge(B0, P(arm_R=(50, 80, 60), fore_R=(90,)))), (2.4, READY)])
    SL0 = merge(READY, P(hips=(-8, 0, 0), spine=(-10,), chest=(-12,), head=(10,), arm_L=(150, 30, 0), fore_L=(50,), arm_R=(150, 30, 0), fore_R=(50,), thigh_R=(78, 10, 0), shin_R=(84,), thigh_L=(2, 8, 0), shin_L=(10,)))
    SL1 = merge(READY, P(hips=(34,), spine=(20,), chest=(16,), head=(-30,), arm_L=(48, 22, 0), fore_L=(14,), arm_R=(48, 22, 0), fore_R=(14,), grip_R=(-40,), thigh_R=(66, 14, 0), shin_R=(80,), thigh_L=(10, 14, 0), shin_L=(50,)))
    C('slam', [(0, READY), (0.6, SL0), (0.8, SL0), (0.98, SL1), (1.4, SL1), (2.4, READY)])
    C('cast', [(0, READY), (0.3, merge(READY, P(arm_L=(60, 20, 0), fore_L=(110,), spine=(-4, 0, 14), chest=(-6, 0, 10)))), (0.45, merge(READY, P(arm_L=(92, 6, 6), fore_L=(6,), hips=(12, 0, -30), spine=(8, 0, -8), head=(-12, 0, 36), thigh_L=(44, 6, 6), shin_L=(44,), thigh_R=(-24, 8, -10), shin_R=(14,)))), (0.7, merge(READY, P(arm_L=(90, 8, 8), fore_L=(10,), hips=(10, 0, -28), head=(-10, 0, 34)))), (1.0, READY)])
    C('chant', [(0, READY), (0.5, merge(CALM, P(arm_L=(120, 34, 20), fore_L=(40,), arm_R=(120, 34, 20), fore_R=(40,), chest=(-12,), head=(-14,)))), (0.8, merge(CALM, P(arm_L=(128, 40, 20), fore_L=(34,), arm_R=(128, 40, 20), fore_R=(34,), chest=(-16,), head=(-18,)))), (1.4, READY)])
    # ---- evading, hurting, falling
    BALL = P(hips=(40,), spine=(38,), chest=(34,), neck=(24,), head=(28,), thigh_L=(118, 4, 0), shin_L=(128,), thigh_R=(104, 4, 0), shin_R=(130,), foot_L=(20,), foot_R=(20,), arm_L=(70, 10, -20), fore_L=(110,), arm_R=(70, 10, -20), fore_R=(110,), grip_R=(-20,))
    rl = lambda d, z, q=BALL: merge(q, {'spin': (d, 0, 0), 'root': (0, 0, z), 'free': True})
    C('roll', [(0, READY), (0.14, rl(70, -0.50)), (0.24, rl(170, -0.62)), (0.36, rl(270, -0.60)), (0.48, rl(345, -0.52)), (0.66, merge(READY, {'spin': (360, 0, 0)}))], ease='LINEAR')
    C('hit', [(0, READY), (0.07, merge(READY, P(hips=(-10, 0, 10), spine=(-16, 0, 14), chest=(-14, 0, 12), head=(20, 0, -10), arm_R=(-20, 40, 0), fore_R=(50,), arm_L=(10, 44, 0), fore_L=(40,), thigh_L=(30, 6, 0), shin_L=(24,), thigh_R=(-24, 8, 0), shin_R=(24,)))), (0.36, READY)])
    ST = merge(READY, P(hips=(28, 0, 12), spine=(26, 6, 0), chest=(18, 6, 0), neck=(14,), head=(22, 10, 0), arm_L=(30, 22, 0), fore_L=(24,), arm_R=(26, 26, 0), fore_R=(20,), grip_R=(20,), thigh_L=(52, 10, 6), shin_L=(74,), thigh_R=(4, 12, 0), shin_R=(66,)))
    C('stagger', [(0, merge(READY, P(spine=(-22,), chest=(-18,), head=(24,), arm_R=(-30, 60, 0), arm_L=(-20, 60, 0)))), (0.25, ST), (0.7, merge(ST, P(spine=(32, -6, 0), head=(26, -10, 0)))), (1.2, ST)])
    KN = merge(ST, P(thigh_L=(70, 8, 0), shin_L=(134,), foot_L=(30,), thigh_R=(20, 8, 0), shin_R=(112,), foot_R=(40,), hips=(20,), arm_L=(20, 20, 0), arm_R=(10, 24, 0)))
    C('death', [(0, READY), (0.12, merge(READY, P(spine=(-22, 0, 10), chest=(-20, 0, 10), head=(20,), arm_R=(-10, 70, 0), arm_L=(0, 60, 0)))), (0.55, KN), (1.0, merge(P(hips=(0,), spine=(6, 0, 10), chest=(8, 0, 14), neck=(0, 0, 20), head=(0, 0, 40), thigh_L=(20, 10, 0), shin_L=(50,), thigh_R=(6, 14, 0), shin_R=(20,), foot_L=(40,), foot_R=(50,), arm_L=(130, 40, 0), fore_L=(50,), arm_R=(60, 60, 0), fore_R=(40,), grip_R=(60,)), {'spin': (88, 0, 0), 'root': (0, 0.25, -0.86), 'free': True})),
                 (1.6, merge(P(hips=(0,), spine=(3, 0, 10), chest=(3, 0, 14), neck=(0, 0, 20), head=(0, 0, 40), thigh_L=(16, 10, 0), shin_L=(40,), thigh_R=(4, 14, 0), shin_R=(12,), foot_L=(40,), foot_R=(50,), arm_L=(136, 44, 0), fore_L=(44,), arm_R=(64, 66, 0), fore_R=(30,), grip_R=(60,)), {'spin': (90, 0, 0), 'root': (0, 0.25, -0.88), 'free': True}))])
    C('drink', [(0, READY), (0.3, merge(CALM, P(arm_L=(70, 20, -20), fore_L=(120, 0, -20), head=(-10,)))), (0.5, merge(CALM, P(arm_L=(88, 24, -26), fore_L=(128, 0, -20), head=(-26,), neck=(-10,), chest=(-8,)))), (0.8, merge(CALM, P(arm_L=(88, 24, -26), fore_L=(128, 0, -20), head=(-28,), neck=(-10,), chest=(-8,)))), (1.05, READY)])
    RO = merge(READY, P(hips=(-10, 0, 0), spine=(-14,), chest=(-20,), neck=(-14,), head=(-24,), arm_L=(-14, 66, 0), fore_L=(56,), arm_R=(-14, 66, 0), fore_R=(56,), thigh_L=(30, 20, 0), shin_L=(44,), thigh_R=(0, 20, 0), shin_R=(36,)))
    C('roar', [(0, READY), (0.35, merge(READY, P(hips=(24,), spine=(24,), chest=(20,), head=(10,), arm_L=(40, 10, -20), fore_L=(100,), arm_R=(40, 10, -20), fore_R=(100,), thigh_L=(50, 12, 0), shin_L=(80,), thigh_R=(20, 12, 0), shin_R=(76,)))), (0.5, RO), (1.1, merge(RO, P(head=(-28, 0, 8), chest=(-22, 0, 4)))), (1.5, READY)])
    # ---- people with something to say
    TALK = merge(CALM, P(arm_R=(28, 14, 0), fore_R=(86, 0, 10), grip_R=(-20,), head=(4, 0, 6)))
    C('talk', [(0, TALK), (0.7, merge(TALK, P(arm_R=(36, 20, 10), fore_R=(70,), head=(-2, 4, -6), chest=(0, 0, 6)))), (1.5, merge(TALK, P(arm_L=(30, 14, 0), fore_L=(80,), head=(6, -4, 4)))), (2.4, TALK)])
    STF = merge(CALM, P(arm_R=(52, 14, 0), fore_R=(48,), grip_R=(-100,), arm_L=(2, 8, 0), fore_L=(10,)))
    C('staff', [(0, STF), (1.6, merge(STF, P(chest=(-2, 0, 3), head=(3, 0, -5)))), (3.2, STF)])
    SIT = P(root=(0, 0, 0), hips=(-2,), spine=(2,), chest=(0,), thigh_L=(86, 7, 4), shin_L=(86,), thigh_R=(86, 7, 4), shin_R=(86,), arm_L=(30, 10, 0), fore_L=(62, 0, -10), arm_R=(30, 10, 0), fore_R=(62, 0, -10), grip_R=(-60,), grip_L=(-60,))
    C('sit', [(0, SIT), (1.8, merge(SIT, P(chest=(-3,), head=(3, 0, 4)))), (3.6, SIT)])
    SC = merge(SIT, P(thigh_L=(72, 46, 40), shin_L=(140,), thigh_R=(72, 46, 40), shin_R=(140,), foot_L=(40,), foot_R=(40,), hips=(6,), spine=(14,), chest=(8,), head=(20,), arm_L=(30, 6, -10), fore_L=(70, 0, -20), arm_R=(36, 6, -10), fore_R=(74, 0, -20)), {'free': True, 'root': (0, 0, -0.86)})
    C('scribe', [(0, SC), (0.8, merge(SC, P(fore_R=(68, 0, -40), head=(22, 0, 6)))), (1.6, SC)])
    MU = merge(SC, P(arm_R=(58, 16, -10), fore_R=(96, 0, -30), arm_L=(70, 14, -10), fore_L=(84, 0, -20), head=(4, 10, 0)))
    C('harp', [(0, MU), (0.4, merge(MU, P(fore_R=(84, 0, -44), head=(2, 6, 4)))), (0.8, merge(MU, P(fore_L=(74, 0, -36), head=(6, 12, 0)))), (1.2, merge(MU, P(fore_R=(100, 0, -20)))), (1.6, MU)])
    HU = merge(SIT, P(thigh_L=(118, 10, 0), shin_L=(140,), thigh_R=(112, 10, 0), shin_R=(140,), foot_L=(10,), foot_R=(10,), hips=(16,), spine=(28,), chest=(20,), neck=(10,), head=(10,), arm_L=(64, 0, -20), fore_L=(112, 0, -30), arm_R=(64, 0, -20), fore_R=(116, 0, -30)))
    C('huddle', [(0, HU), (0.5, merge(HU, P(head=(16,), fore_R=(120, 0, -34)))), (0.9, HU), (1.4, merge(HU, P(head=(8, 0, 10)))), (2.0, HU)])
    RW = merge(SIT, P(arm_L=(70, 8, 0), fore_L=(40,), arm_R=(70, 8, 0), fore_R=(40,), hips=(24,), spine=(10,)))
    C('row', [(0, RW), (0.9, merge(SIT, P(arm_L=(30, 12, 0), fore_L=(96,), arm_R=(30, 12, 0), fore_R=(96,), hips=(-18,), spine=(-6,)))), (1.8, RW)])
    PU = merge(READY, P(hips=(32, 0, 0), spine=(8,), chest=(0,), head=(-24,), arm_L=(76, 6, 0), fore_L=(20,), arm_R=(76, 6, 0), fore_R=(20,), thigh_L=(56, 5, 0), shin_L=(48,), thigh_R=(-14, 6, 0), shin_R=(10,)))
    C('push', [(0, READY), (0.2, PU), (0.55, merge(PU, P(thigh_L=(20, 5, 0), shin_L=(20,), thigh_R=(-34, 6, 0)))), (0.8, READY)])
    C('kneel', [(0, READY), (0.35, merge(CALM, P(thigh_L=(84, 6, 0), shin_L=(96,), thigh_R=(4, 6, 0), shin_R=(96,), foot_R=(46,), arm_R=(50, 8, 0), fore_R=(40,), hips=(12,), spine=(14,), head=(10,)))), (0.8, READY)])
