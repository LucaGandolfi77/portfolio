"""The covered ram and the two people who push it."""
import math
import numpy as np
from .clips import CLIPS, pose_at
from .rig import HUMAN_BONES, REST as HREST, rx, v, solve_human

CREW = ['pelvis', 'spine', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
RAM_BONES = ['frame', 'log', 'wheelF', 'wheelB'] + [b + '1' for b in CREW] + [b + '2' for b in CREW]
RB = {n: i for i, n in enumerate(RAM_BONES)}
WR = .34
RREST = {'frame': v(0, 0, 0), 'log': v(0, 1.62, 0), 'wheelF': v(0, WR, .72), 'wheelB': v(0, WR, -.72)}
for _n in ('1', '2'):
    for _b in CREW:
        RREST[_b + _n] = HREST[_b]
SPOT = {'1': (v(.36, 0, -.95), 0.0), '2': (v(-.36, 0, -.80), .5)}

CLIPS_R = dict(
    idle=dict(dur=3.2, loop=True, hit=None, stride=0),
    walk=dict(dur=1.0, loop=True, hit=None, stride=1.30),
    strike=dict(dur=2.4, loop=True, hit=.60, stride=0),
    death=dict(dur=1.6, loop=False, hit=None, stride=0),
)
for _k, _c in CLIPS_R.items():
    _c['name'] = _k


def solve_ram(c, t):
    n = c['name']
    out = {}
    roll, swing, tilt, sink = 0.0, 0.0, 0.0, 0.0
    if n == 'walk':
        roll = c['stride'] * t / WR
        swing = 3 * math.sin(4 * math.pi * t)
        tilt = .5 * math.sin(4 * math.pi * t)
    elif n == 'strike':
        if t < .45:
            swing = -24 * math.sin(t / .45 * math.pi / 2) ** 2
        elif t < .60:
            u = (t - .45) / .15
            swing = -24 + 48 * u * u
        else:
            u = (t - .60) / .40
            swing = 24 * math.cos(u * math.pi * 2.5) * (1 - u) ** 1.6
            tilt = -1.6 * math.sin(u * 22) * math.exp(-u * 6)
    elif n == 'death':
        sink = min(1, t / .5) ** 2
        tilt = 5 * sink
        swing = 30 * math.sin(t * 9) * (1 - t)
    else:
        swing = 1.0 * math.sin(2 * math.pi * t)
    fr = rx(tilt)
    out['frame'] = (fr, v(0, -.22 * sink, 0), 1)
    # the log hangs from ropes: a pendulum keeps it level
    a = math.radians(swing)
    out['log'] = (fr, fr @ v(0, 1.62 - .85 * math.cos(a) + .85, .85 * math.sin(a) * 1.5) + v(0, -.22 * sink, 0), 1)
    for w in ('wheelF', 'wheelB'):
        out[w] = (rx(math.degrees(roll)), RREST[w] + v(0, -.1 * sink, 0), 1)
    for k, (spot, ph) in SPOT.items():
        if n == 'walk':
            ch = pose_at(CLIPS['push'], (t + ph) % 1)
        elif n == 'strike':
            ch = pose_at(CLIPS['heave'], (t + .025 * (1 if k == '1' else 0)) % 1)
        elif n == 'death':
            ch = pose_at(CLIPS['death_back' if k == '1' else 'death_front'], max(0.0, t * 1.1 - (.1 if k == '2' else 0)))
        else:
            ch = pose_at(CLIPS['idle' if k == '1' else 'idle_stretch'], t)
        man = solve_human(ch)
        for b in CREW:
            r, p, s = man[b]
            out[b + k] = (r, p + spot, s)
    return out
