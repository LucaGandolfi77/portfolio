"""Acting clips shared by the whole cast. ./bl.sh anims.py [preview out.png clip ...]
Poses use body language, not bone axes. Angles in degrees:
  arm (forward, outward, inward twist) · fore (bend, inward twist) · hand (flex, side, twist)
  spine/chest/neck/head (forward, tilt to own left, turn to own left) · thigh (forward, outward) · shin (bend) · foot (point)
Every clip is sampled with a small delay down each limb, so hands trail elbows and elbows trail shoulders."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import body

FPS = 15
REST = {'hips': (0, 0, 0), 'loc': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (2, 0, 0), 'neck': (3, 0, 0), 'head': (-2, 0, 0),
        'armL': (2, -4, 12), 'armR': (2, -4, 12), 'foreL': (16, 4), 'foreR': (16, 4), 'handL': (4, 0, 0), 'handR': (4, 0, 0),
        'thighL': (0, 2), 'thighR': (0, 2), 'shinL': (0,), 'shinR': (0,), 'footL': (0,), 'footR': (0,)}
LAG = {'spine': .02, 'chest': .04, 'neck': .07, 'head': .1, 'armL': .05, 'armR': .05, 'foreL': .1, 'foreR': .1, 'handL': .15, 'handR': .15}
P = lambda **k: k
CROSS = P(armL=(24, 2, 42), armR=(26, 4, 46), foreL=(82, 38), foreR=(88, 34), handL=(6, 0, 0), handR=(6, 0, 0))
HIP = P(armR=(-22, 34, 26), foreR=(82, 42), handR=(40, 0, 0))
PINCH = P(armR=(28, 6, 8), foreR=(98, 6), handR=(-28, 0, 60))
OPEN_ = P(armL=(22, 20, -18), armR=(22, 20, -18), foreL=(72, -14), foreR=(72, -14), handL=(-24, 0, -40), handR=(-24, 0, -40))
FACE = P(armR=(62, 4, 34), foreR=(128, 18), handR=(14, 0, 0))
def U(*ds, **k):
    o = {}
    for d in ds: o.update(d)
    o.update(k); return o

# name: (seconds, loop, [(time, pose)...])
CLIPS = {
 'idle': (4, 1, [(0, P(hips=(0, 0, 0), loc=(.006, 0, 0), chest=(1.5, 0, 0), head=(-2, 1, 3))), (1, P(chest=(4, 0, 0), loc=(.008, 0, -.002), head=(-3, 1, 0))), (2, P(loc=(-.004, 0, 0), chest=(1.5, 0, 0), head=(-1, -1, -5))), (3, P(loc=(-.004, 0, -.002), chest=(4, 0, 0), head=(-2, 0, -2)))]),
 'idle2': (6, 1, [(0, U(HIP, loc=(-.022, 0, -.006), hips=(0, 3, 0), spine=(0, -3, 0), head=(-2, 2, 4))), (1.6, U(HIP, loc=(-.024, 0, -.007), hips=(0, 3, 0), spine=(1, -3, 0), chest=(4, 0, 0), head=(0, 3, 14))), (3.2, U(HIP, loc=(-.022, 0, -.006), hips=(0, 3, 0), spine=(0, -3, 0), head=(-3, 1, -9))), (4.6, U(HIP, loc=(-.024, 0, -.007), hips=(0, 3, 0), spine=(1, -3, 0), chest=(4, 0, 0), head=(3, 0, -3)))]),
 'listen': (5, 1, [(0, U(CROSS, head=(2, 4, 0), loc=(.012, 0, 0))), (1.3, U(CROSS, chest=(4, 0, 0), head=(6, 4, 2), loc=(.012, 0, -.002))), (2.2, U(CROSS, head=(0, 3, -2), loc=(.012, 0, 0))), (3.6, U(CROSS, chest=(4, 0, 0), head=(3, 6, -4), loc=(.012, 0, -.002)))]),
 'talk1': (4, 1, [(0, U(OPEN_, head=(-2, 0, 0))), (.6, U(OPEN_, armR=(34, 26, -22), foreR=(84, -20), head=(2, -3, -4), chest=(3, 0, -4))), (1.3, U(OPEN_, armL=(30, 26, -22), foreL=(86, -16), head=(-3, 4, 5), chest=(2, 0, 5))), (2.1, U(OPEN_, armL=(16, 8, 10), armR=(16, 8, 10), foreL=(64, 14), foreR=(64, 14), head=(5, 0, 0), chest=(6, 0, 0))), (3, U(OPEN_, armR=(38, 30, -24), foreR=(70, -26), handR=(-34, 0, -40), head=(-2, -4, -6), chest=(1, 0, -5)))]),
 'talk2': (4, 1, [(0, U(PINCH)), (.35, U(PINCH, foreR=(80, 6), handR=(-8, 0, 60), head=(3, 0, -2))), (.7, U(PINCH, foreR=(104, 6), handR=(-34, 0, 60), head=(-2, 0, -2))), (1.05, U(PINCH, foreR=(80, 6), handR=(-8, 0, 60), head=(3, -2, 0))), (1.4, U(PINCH, foreR=(104, 6), handR=(-34, 0, 60), head=(-3, -3, 3), chest=(0, 0, 3))), (2.2, U(PINCH, armR=(36, 34, -20), foreR=(58, -24), handR=(-30, 0, -30), head=(-4, 6, 6), chest=(-2, 0, 6))), (3.1, U(PINCH, armR=(20, 14, 4), foreR=(66, 4), handR=(0, 0, 20), head=(2, 0, 0)))]),
 'talk3': (4, 1, [(0, U(HIP, armL=(22, 12, 4), foreL=(70, 4), handL=(-10, 0, -20))), (.8, U(HIP, armL=(36, 26, -10), foreL=(74, -10), handL=(-26, 0, -30), head=(-3, 4, 5), chest=(1, 0, 6))), (1.7, U(HIP, armL=(26, 6, 22), foreL=(88, 18), handL=(0, 0, 10), head=(4, -2, -5), chest=(5, 0, -3))), (2.8, U(HIP, armL=(40, 30, -16), foreL=(60, -18), handL=(-30, 0, -30), head=(-2, 5, 8), chest=(1, 0, 6)))]),
 'think': (5, 1, [(0, U(FACE, armL=(20, 2, 44), foreL=(84, 34), head=(8, -4, -4), chest=(5, 0, 0))), (1.6, U(FACE, armL=(20, 2, 44), foreL=(84, 34), head=(5, -6, -12), chest=(6, 0, -2))), (3.2, U(FACE, armL=(20, 2, 44), foreL=(84, 34), head=(9, -2, 6), chest=(5, 0, 2)))]),
 'shrug': (2.2, 0, [(0, P()), (.5, U(OPEN_, armL=(14, 26, -30), armR=(14, 26, -30), foreL=(92, -30), foreR=(92, -30), handL=(-40, 0, -50), handR=(-40, 0, -50), head=(-4, 12, 0), loc=(0, 0, .008), chest=(-3, 0, 0))), (1.2, U(OPEN_, armL=(14, 26, -30), armR=(14, 26, -30), foreL=(90, -30), foreR=(90, -30), handL=(-40, 0, -50), handR=(-40, 0, -50), head=(-2, 14, 3), chest=(-3, 0, 0))), (2.2, P())]),
 'deny': (2.6, 0, [(0, P()), (.35, U(OPEN_, armL=(40, 4, 6), armR=(40, 4, 6), foreL=(70, 6), foreR=(70, 6), handL=(-60, 0, 0), handR=(-60, 0, 0), head=(-4, 0, 16), chest=(-4, 0, 0))), (.7, U(OPEN_, armL=(40, 22, -10), armR=(40, 22, -10), foreL=(60, -8), foreR=(60, -8), handL=(-60, 0, 0), handR=(-60, 0, 0), head=(-4, 0, -16), chest=(-4, 0, 0))), (1.05, U(OPEN_, armL=(40, 4, 6), armR=(40, 4, 6), foreL=(70, 6), foreR=(70, 6), handL=(-60, 0, 0), handR=(-60, 0, 0), head=(-3, 0, 14), chest=(-3, 0, 0))), (1.4, U(OPEN_, armL=(36, 20, -10), armR=(36, 20, -10), head=(-2, 0, -10))), (2.6, P())]),
 'stop': (1.8, 0, [(0, P()), (.22, P(armR=(78, 6, 0), foreR=(26, 0), handR=(-70, 0, 0), chest=(5, 0, 8), head=(0, 0, -6), loc=(0, -.03, 0))), (1.1, P(armR=(80, 6, 0), foreR=(22, 0), handR=(-72, 0, 0), chest=(5, 0, 8), head=(0, 0, -6), loc=(0, -.03, 0))), (1.8, P())]),
 'shock': (2.2, 0, [(0, P()), (.16, P(hips=(-6, 0, 0), spine=(-8, 0, 0), head=(-10, 0, 0), armL=(24, 24, 0), armR=(24, 24, 0), foreL=(88, 0), foreR=(88, 0), handL=(-40, 0, 0), handR=(-40, 0, 0), loc=(0, .05, -.01), shinR=(14,), thighR=(6, 2))), (1.0, P(hips=(-4, 0, 0), spine=(-5, 0, 0), head=(-5, 0, 4), armL=(20, 18, 6), armR=(20, 18, 6), foreL=(70, 6), foreR=(70, 6), handL=(-24, 0, 0), handR=(-24, 0, 0), loc=(0, .045, -.008), shinR=(12,), thighR=(5, 2))), (2.2, P())]),
 'confess': (5, 1, [(0, P(spine=(10, 0, 0), chest=(12, 0, 0), neck=(12, 0, 0), head=(16, 0, 0), armL=(6, -8, 20), armR=(6, -8, 20), foreL=(26, 24), foreR=(26, 24), loc=(0, 0, -.012), shinL=(6,), shinR=(6,), thighL=(3, 2), thighR=(3, 2))), (2, P(spine=(11, 0, 0), chest=(15, 0, 0), neck=(13, 0, 0), head=(18, 3, 4), armL=(6, -8, 20), armR=(6, -8, 20), foreL=(28, 24), foreR=(28, 24), loc=(0, 0, -.014), shinL=(7,), shinR=(7,), thighL=(3.5, 2), thighR=(3.5, 2))), (3.4, P(spine=(9, 0, 0), chest=(12, 0, 0), neck=(8, 0, 0), head=(6, 2, 0), armL=(6, -8, 20), armR=(6, -8, 20), foreL=(26, 24), foreR=(26, 24), loc=(0, 0, -.012), shinL=(6,), shinR=(6,), thighL=(3, 2), thighR=(3, 2)))]),
 'anger': (2.6, 0, [(0, P()), (.3, P(chest=(10, 0, 6), spine=(6, 0, 4), head=(-6, 0, 0), armR=(50, 10, 0), foreR=(96, 0), handR=(0, 0, 0), armL=(-14, 10, 10), foreL=(50, 0), loc=(0, -.04, 0))), (.55, P(chest=(16, 0, -4), spine=(8, 0, -2), head=(-10, 0, 0), armR=(56, 6, 0), foreR=(40, 0), handR=(16, 0, 0), armL=(-20, 12, 10), foreL=(46, 0), loc=(0, -.05, 0))), (.9, P(chest=(10, 0, 6), spine=(6, 0, 4), head=(-6, 0, 4), armR=(50, 10, 0), foreR=(92, 0), armL=(-14, 10, 10), foreL=(50, 0), loc=(0, -.04, 0))), (1.15, P(chest=(16, 0, -4), spine=(8, 0, -2), head=(-10, 0, -4), armR=(56, 6, 0), foreR=(38, 0), handR=(16, 0, 0), armL=(-20, 12, 10), foreL=(46, 0), loc=(0, -.05, 0))), (2.6, P())]),
 'point': (2.4, 0, [(0, P()), (.35, P(armR=(84, 24, -10), foreR=(8, 0), handR=(-4, 0, 60), chest=(3, 0, -16), head=(0, 0, -26))), (1.5, P(armR=(82, 26, -10), foreR=(8, 0), handR=(-4, 0, 60), chest=(3, 0, -14), head=(-2, 0, 8))), (2.4, P())]),
 'nod': (1.6, 0, [(0, P()), (.25, P(head=(12, 0, 0), neck=(6, 0, 0))), (.55, P(head=(-4, 0, 0))), (.85, P(head=(10, 0, 0), neck=(5, 0, 0))), (1.6, P())]),
 'walk': (1.07, 1, [(0, P(thighL=(26, 1), thighR=(-20, 1), shinL=(4,), shinR=(18,), footL=(-12,), footR=(20,), armL=(-20, -2, 6), armR=(24, -2, 6), foreL=(16, 4), foreR=(30, 4), hips=(2, 0, -6), chest=(3, 0, 8), loc=(0, 0, -.02))), (.267, P(thighL=(6, 1), thighR=(4, 1), shinL=(10,), shinR=(56,), footL=(2,), footR=(10,), loc=(.014, 0, .008), hips=(2, -2, 0))), (.535, P(thighL=(-20, 1), thighR=(26, 1), shinL=(18,), shinR=(4,), footL=(20,), footR=(-12,), armL=(24, -2, 6), armR=(-20, -2, 6), foreL=(30, 4), foreR=(16, 4), hips=(2, 0, 6), chest=(3, 0, -8), loc=(0, 0, -.02))), (.8, P(thighL=(4, 1), thighR=(6, 1), shinL=(56,), shinR=(10,), footL=(10,), footR=(2,), loc=(-.014, 0, .008), hips=(2, 2, 0)))]),
 'sneak': (1.6, 1, [(0, P(thighL=(40, 1), thighR=(-6, 1), shinL=(34,), shinR=(38,), footR=(20,), armL=(10, 14, 20), armR=(34, 14, 20), foreL=(80, 10), foreR=(86, 10), spine=(18, 0, 0), chest=(10, 0, 6), head=(-22, 0, 14), loc=(0, 0, -.08))), (.4, P(thighL=(20, 1), thighR=(30, 1), shinL=(36,), shinR=(80,), armL=(20, 14, 20), armR=(20, 14, 20), foreL=(84, 10), foreR=(84, 10), spine=(18, 0, 0), chest=(10, 0, 0), head=(-22, 0, 0), loc=(0, 0, -.06))), (.8, P(thighL=(-6, 1), thighR=(40, 1), shinL=(38,), shinR=(34,), footL=(20,), armL=(34, 14, 20), armR=(10, 14, 20), foreL=(86, 10), foreR=(80, 10), spine=(18, 0, 0), chest=(10, 0, -6), head=(-22, 0, -16), loc=(0, 0, -.08))), (1.2, P(thighL=(30, 1), thighR=(20, 1), shinL=(80,), shinR=(36,), armL=(20, 14, 20), armR=(20, 14, 20), foreL=(84, 10), foreR=(84, 10), spine=(18, 0, 0), chest=(10, 0, 0), head=(-22, 0, 0), loc=(0, 0, -.06)))]),
 'stab': (1.4, 0, [(0, P(armR=(20, 10, 0), foreR=(60, 0))), (.4, P(armR=(150, 24, 0), foreR=(70, 0), chest=(-10, 0, -14), spine=(-6, 0, -6), head=(4, 0, 6), armL=(40, 14, 0), foreL=(40, 0), loc=(0, .03, 0))), (.62, P(armR=(74, 2, 14), foreR=(26, 0), chest=(16, 0, 16), spine=(10, 0, 8), head=(-8, 0, -8), armL=(-10, 16, 0), loc=(0, -.12, -.03), thighL=(26, 1), shinL=(22,), thighR=(-14, 1))), (1.4, P(armR=(66, 2, 14), foreR=(34, 0), chest=(12, 0, 12), spine=(8, 0, 6), head=(-6, 0, -6), armL=(-6, 14, 0), loc=(0, -.12, -.03), thighL=(26, 1), shinL=(22,), thighR=(-14, 1)))]),
 'hit': (1.5, 0, [(0, P()), (.14, P(chest=(-14, 8, 18), spine=(-10, 0, 8), head=(-16, 0, -10), armL=(30, 40, 0), armR=(10, 40, 0), foreL=(50, 0), foreR=(40, 0), loc=(0, .1, -.02), thighR=(-16, 2), shinR=(20,))), (.6, P(chest=(16, 8, 14), spine=(14, 0, 4), head=(14, 6, 0), armR=(52, -4, 60), foreR=(110, 30), armL=(10, 20, 0), foreL=(40, 0), loc=(0, .12, -.07), thighL=(24, 2), thighR=(8, 2), shinL=(40,), shinR=(34,))), (1.5, P(chest=(20, 8, 12), spine=(18, 0, 4), head=(18, 6, 0), armR=(52, -4, 60), foreR=(112, 30), armL=(8, 14, 0), foreL=(34, 0), loc=(0, .12, -.1), thighL=(30, 2), thighR=(14, 2), shinL=(52,), shinR=(46,)))]),
 'fall': (1.7, 0, [(0, P(armL=(50, 40, 0), armR=(60, 40, 0), foreL=(40, 0), foreR=(40, 0), hips=(-10, 0, 0))), (.35, P(armL=(130, 40, 0), armR=(140, 40, 0), hips=(-44, 0, 6), head=(20, 0, 0), thighL=(40, 6), thighR=(20, 6), shinL=(50,), shinR=(30,), loc=(0, .16, -.3))), (.7, P(armL=(90, 60, 0), armR=(100, 66, 0), hips=(-86, 0, 8), head=(16, 0, 10), thighL=(26, 10), thighR=(4, 8), shinL=(50,), shinR=(14,), loc=(0, .3, -.8))), (1.0, P(armL=(60, 66, 0), armR=(80, 74, 0), hips=(-88, 0, 8), head=(2, 0, 24), thighL=(16, 10), thighR=(2, 8), shinL=(34,), shinR=(8,), loc=(0, .32, -.8))), (1.7, P(armL=(58, 68, 0), armR=(80, 76, 0), hips=(-88, 0, 8), head=(0, 0, 28), thighL=(16, 10), thighR=(2, 8), shinL=(34,), shinR=(8,), loc=(0, .32, -.8)))]),
 'place': (2.6, 0, [(0, P(armR=(20, 0, 10), foreR=(60, 0))), (.8, P(spine=(34, 0, 0), chest=(20, 0, 0), head=(-18, 0, 20), armR=(56, 0, 10), foreR=(10, 0), handR=(20, 0, 0), armL=(30, 10, 10), foreL=(60, 0), thighL=(78, 6), thighR=(40, 6), shinL=(104,), shinR=(104,), footR=(24,), loc=(0, .04, -.42))), (1.5, P(spine=(36, 0, 0), chest=(20, 0, 0), head=(-14, 0, -24), armR=(50, 0, 10), foreR=(20, 0), handR=(0, 0, 0), armL=(30, 10, 10), foreL=(60, 0), thighL=(78, 6), thighR=(40, 6), shinL=(104,), shinR=(104,), footR=(24,), loc=(0, .04, -.42))), (2.6, P(head=(0, 0, 10)))]),
 'take': (2.2, 0, [(0, P()), (.6, P(spine=(8, 0, 0), chest=(8, 0, 12), head=(12, 0, 0), armR=(56, 0, 12), foreR=(24, 0), handR=(10, 0, 0))), (1.0, P(spine=(8, 0, 0), chest=(8, 0, 12), head=(12, 0, 0), armR=(56, 0, 12), foreR=(28, 0), handR=(24, 0, 0))), (1.6, P(chest=(6, 0, 0), head=(10, 0, 0), armR=(24, -2, 34), foreR=(96, 24), handR=(10, 0, 0))), (2.2, P(head=(0, 0, 14), armR=(12, -2, 34), foreR=(60, 24)))]),
 'shoot': (1.5, 0, [(0, P(armR=(-6, 6, 0), foreR=(40, 0))), (.25, P(armR=(82, 2, 0), foreR=(6, 0), chest=(2, 0, 12), head=(0, 0, -10), thighL=(8, 6), thighR=(-6, 6))), (.5, P(armR=(82, 2, 0), foreR=(6, 0), chest=(2, 0, 12), head=(0, 0, -10), thighL=(8, 6), thighR=(-6, 6))), (.56, P(armR=(96, 2, 0), foreR=(14, 0), handR=(-20, 0, 0), chest=(-2, 0, 14), head=(-3, 0, -10), thighL=(8, 6), thighR=(-6, 6))), (.8, P(armR=(82, 2, 0), foreR=(6, 0), chest=(2, 0, 12), head=(0, 0, -10), thighL=(8, 6), thighR=(-6, 6))), (1.5, P(armR=(80, 2, 0), foreR=(8, 0), chest=(2, 0, 12), head=(0, 0, -10), thighL=(8, 6), thighR=(-6, 6)))]),
 'hammer': (.8, 1, [(0, P(armR=(100, 10, 0), foreR=(80, 0), chest=(-4, 0, -8), head=(2, 0, 6), armL=(70, 4, 10), foreL=(30, 0))), (.3, P(armR=(72, 4, 6), foreR=(36, 0), chest=(8, 0, 8), head=(-2, 0, -4), armL=(70, 4, 10), foreL=(30, 0)))]),
 'write': (2, 1, [(0, P(armR=(34, 0, 26), foreR=(82, 20), handR=(16, 0, 0), armL=(30, 4, 30), foreL=(84, 26), head=(18, 0, 0), chest=(8, 0, 0))), (.5, P(armR=(34, 2, 20), foreR=(82, 14), handR=(12, 0, 0), armL=(30, 4, 30), foreL=(84, 26), head=(18, 0, -4), chest=(8, 0, 0))), (1, P(armR=(34, 0, 28), foreR=(82, 22), handR=(18, 0, 0), armL=(30, 4, 30), foreL=(84, 26), head=(18, 0, 3), chest=(8, 0, 0))), (1.5, P(armR=(34, 2, 22), foreR=(82, 14), handR=(12, 0, 0), armL=(30, 4, 30), foreL=(84, 26), head=(17, 0, -3), chest=(8, 0, 0)))]),
 'smash': (1.3, 0, [(0, P()), (.4, P(armR=(140, 20, 0), armL=(140, 20, 0), foreR=(60, 0), foreL=(60, 0), chest=(-16, 0, 0), spine=(-8, 0, 0))), (.6, P(armR=(60, 2, 0), armL=(60, 2, 0), foreR=(20, 0), foreL=(20, 0), chest=(26, 0, 0), spine=(16, 0, 0), loc=(0, -.06, -.04), thighL=(16, 2), shinL=(20,))), (1.3, P(head=(0, 0, 10), chest=(6, 0, 0)))]),
}

def sample(keys, t, dur, loop, bone):
    """Smooth interpolation of one bone's angles at time t."""
    K = [(k, tuple(p.get(bone, REST[bone]))) for k, p in keys]
    if loop: K = K + [(dur, K[0][1])]; t %= dur
    t = max(0, min(t, K[-1][0]))
    for i in range(len(K) - 1):
        if t <= K[i + 1][0] + 1e-9:
            a, b = K[i], K[i + 1]; u = (t - a[0]) / max(1e-6, b[0] - a[0]); u = u * u * (3 - 2 * u)
            return [x + (y - x) * u for x, y in zip(a[1], b[1])]
    return list(K[-1][1])

def world_rot(b, v):
    r = math.radians; X, Y, Z = 'X', 'Y', 'Z'; M = lambda a, ax: Matrix.Rotation(r(a), 3, ax)
    s = 1 if b.endswith('L') else -1
    if b.startswith('arm'): return M(-v[0], X) @ M(-s * v[1], Y) @ M(-s * v[2], Z)
    if b.startswith('fore'): return M(-s * v[1], Z) @ M(-v[0], X)
    if b.startswith('hand'): return M(-s * v[2], Z) @ M(-v[0], X) @ M(s * v[1], Y)
    if b.startswith('thigh'): return M(-v[0], X) @ M(-s * v[1], Y)
    if b.startswith('shin'): return M(v[0], X)
    if b.startswith('foot'): return M(v[0], X)
    return M(v[2], Z) @ M(v[0], X) @ M(v[1], Y)

def apply(arm, clip, t):
    dur, loop, keys = CLIPS[clip]
    for pb in arm.pose.bones:
        if pb.name not in REST: continue
        v = sample(keys, t - LAG.get(pb.name, 0) if loop else max(0, t - LAG.get(pb.name, 0)), dur, loop, pb.name)
        R = pb.bone.matrix_local.to_3x3(); q = (R.inverted() @ world_rot(pb.name, v) @ R).to_quaternion()
        pb.rotation_mode = 'QUATERNION'
        if pb.get('_q') and Quaternion(pb['_q']).dot(q) < 0: q.negate()
        pb['_q'] = list(q); pb.rotation_quaternion = q
        if pb.name == 'hips': pb.location = R.inverted() @ Vector(sample(keys, t if loop else max(0, t), dur, loop, 'loc'))

def bake_actions(arm):
    arm.animation_data_create(); names = []
    for c, (dur, loop, _) in CLIPS.items():
        act = bpy.data.actions.new(c); arm.animation_data.action = act; n = round(dur * FPS)
        for f in range(n + 1):
            apply(arm, c, f / n * dur)
            for pb in arm.pose.bones:
                if pb.name in REST:
                    pb.keyframe_insert('rotation_quaternion', frame=f)
                    if pb.name == 'hips': pb.keyframe_insert('location', frame=f)
        act.use_fake_user = True; names.append(c)
    return names

if __name__ == '__main__':
    a = args(); sc = reset(); sc.render.fps = FPS
    if a and a[0] == 'preview':
        import people; clips = a[2:] or [c for c in CLIPS]; people.CAST; pid = os.environ.get('WHO', 'primo')
        arm, b, f = body.person(dict(people.get(pid), ao=8)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
        cam.location = (2.6, -4.6, 1.3); cam.rotation_euler = (Vector(cam.location) - Vector((0, 0, .95))).to_track_quat('Z', 'Y').to_euler()
        for loc, e in (((-3, -5, 5), 3.5), ((5, 3, 3), 2)):
            l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e; sc.collection.objects.link(l); l.rotation_euler = Vector(loc).to_track_quat('Z', 'Y').to_euler()
        sc.world = bpy.data.worlds.new('w'); sc.world.color = (.25, .27, .3); sc.render.resolution_x = 200; sc.render.resolution_y = 260; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'VERTEX'; sc.render.image_settings.file_format = 'PNG'
        n = 0
        for c in clips:
            for k in range(5):
                apply(arm, c, CLIPS[c][0] * (k / 5 + .06)); bpy.context.view_layer.update(); sc.render.filepath = os.path.join(TMP, 'tmp', 'anim', f'{n:03d}.png'); bpy.ops.render.render(write_still=True); n += 1
        print('frames', n)
    else:
        arm = body.armature(); g = Geo(); g.box((0, 0, .1), (.01, .01, .01), '#fff', {'hips': 1}); o = g.mesh('stub'); o.parent = arm; m = o.modifiers.new('a', 'ARMATURE'); m.object = arm
        bake_actions(arm); export(os.path.join(RAW, 'anims.glb'), export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_skins=True, export_optimize_animation_size=True)
