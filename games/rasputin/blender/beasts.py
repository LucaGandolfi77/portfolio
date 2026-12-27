"""Things on more or fewer than two legs."""
from folk import *
H = {'root': ((0, .0, .62), (0, -.1, .62), None), 'body': ((0, .30, .62), (0, -.10, .64), 'root'), 'chest': ((0, -.10, .64), (0, -.38, .68), 'body'), 'neck': ((0, -.38, .70), (0, -.52, .84), 'chest'), 'head': ((0, -.52, .84), (0, -.82, .80), 'neck'), 'jaw': ((0, -.56, .78), (0, -.80, .72), 'head'), 'tail': ((0, .32, .66), (0, .62, .82), 'body')}
for s_, n_ in ((1, 'L'), (-1, 'R')):
    for q, y, p_ in (('f', -.32, 'chest'), ('b', .28, 'body')): H[f'{q}up.{n_}'] = (V((s_ * .13, y, .62)), V((s_ * .15, y + .06, .34)), p_); H[f'{q}lo.{n_}'] = (V((s_ * .15, y + .06, .34)), V((s_ * .15, y - .02, .03)), f'{q}up.{n_}')
HK = dict(fup='limb', bup='limb', flo='limb', blo='limb', jaw='jaw', tail='trunk')
HF = [(f'{q}lo.{s}', True, .03) for q in 'fb' for s in 'LR']
def hrig(): return make_rig('mastino', H)
def mastino(p):
    """a boiler that fetches"""
    v, f = tube([(0, .36, .62), (0, .32, .62), (0, -.06, .64), (0, -.36, .68), (0, -.42, .69)], [.07, .15, .165, .185, .10], 18); p.add(v, f, 'iron', STEEL, [{'body': 1.0} if q.y > -.02 else {'chest': 1.0} for q in v])
    for y, r, b in ((.26, .158, 'body'), (.02, .165, 'body'), (-.30, .186, 'chest')): v, f = loft([[V((math.cos(a) * rr, y + dy, .64 + (.03 if y < -.2 else 0) + math.sin(a) * rr)) for a in [2 * math.pi * i / 18 for i in range(18)]] for dy, rr in ((.02, r), (.015, r + .014), (-.015, r + .014), (-.02, r))], True, False, False); f = [tuple(reversed(q)) for q in f]; p.add(v, f, 'brass', BRASS, b)
    v, f = tube([(0, .02, .80), (0, .02, .98)], [.045, .040], 12); p.add(v, f, 'iron', STEEL, 'body'); v, f = tube([(0, .02, .97), (0, .02, 1.01)], .055, 12); p.add(v, f, 'brass', BRASS, 'body'); v, f = tube([(0, .02, 1.005), (0, .02, 1.012)], .040, 10); p.add(v, f, 'amber', HEAT, 'body'); key(p, 'body', (0, .16, .77), (0, .3, 1), .9)
    v, f = tube([(0, -.36, .70), (0, -.46, .78), (0, -.56, .84)], [.10, .080, .085], 10); p.add(v, f, 'copper', COPPER, 'neck')
    for t in (.3, .7): q = V((0, -.36, .70)).lerp(V((0, -.56, .84)), t); d = V((0, -.2, .14)).normalized(); disc(p, q - d * .01, d, .100, .02, 'brassd', BRASS, 'neck', 14)
    v, f = box((0, -.60, .865), (.17, .20, .13), bevel=.035); p.add(v, f, 'iron', STEEL, 'head'); v, f = box((0, -.77, .845), (.105, .20, .075), bevel=.02); p.add(v, f, 'gun', STEEL, 'head'); v, f = box((0, -.725, .775), (.095, .26, .035), bevel=.012); p.add(v, f, 'copper', COPPER, 'jaw')
    for i in range(5):
        for sd in (1, -1): y = -.66 - i * .042; v, f = tube([(sd * .042, y, .812), (sd * .042, y, .778)], [.010, .002], 5); p.add(v, f, 'steel', STEEL, 'head'); v, f = tube([(sd * .036, y + .02, .790), (sd * .036, y + .02, .822)], [.009, .002], 5); p.add(v, f, 'steel', STEEL, 'jaw')
    for sd in (1, -1): v, f = ball((sd * .062, -.695, .895), (.020, .016, .020), 8, 6); p.add(v, f, 'amber', GLOW, 'head'); v, f = plate([(-.52, .90), (-.58, .93), (-.50, 1.05)], .016, .003, 'x'); p.add([q + V((sd * .070, 0, 0)) for q in v], f, 'brass', BRASS, 'head'); v, f = tube([(sd * .085, -.58, .80), (sd * .095, -.60, .80)], .035, 10); p.add(v, f, 'brass', BRASS, 'head')
    for n, sd in (('L', 1), ('R', -1)):
        for q, y in (('f', -.32), ('b', .28)):
            a, b, c = V((sd * .15, y, .62)), V((sd * .165, y + .06, .34)), V((sd * .165, y - .02, .05)); v, f = tube([a, a.lerp(b, .5), b], [.075, .055, .036], 9); p.add(v, f, 'gun', STEEL, f'{q}up.{n}'); disc(p, a - V((sd * -.02, 0, 0)), (sd, 0, 0), .085, .035, 'brass', BRASS, f'{q}up.{n}', 14); cog(p, a + V((sd * .060, 0, 0)), (1, 0, 0), .055, .018, 9, 'copper', COPPER, f'{q}up.{n}')
            v, f = ball(b, .045, 8, 6); p.add(v, f, 'brass', BRASS, f'{q}lo.{n}'); v, f = tube([b, c], [.030, .024], 8); p.add(v, f, 'steel', STEEL, f'{q}lo.{n}'); v, f = box((c.x, c.y - .025, .03), (.075, .12, .055), bevel=.015); p.add(v, f, 'iron', STEEL, f'{q}lo.{n}')
    pts = [V((.028 * math.cos(t * 1.9), .34 + t * .030, .67 + t * .020 + .028 * math.sin(t * 1.9))) for t in range(0, 15)]; v, f = tube(pts, [.010] * 14 + [.004], 5); p.add(v, f, 'brass', BRASS, 'tail')
def hmoves(A):
    C = A.clip; O = dict(body=(0,), chest=(0,), neck=(0,), head=(0,), jaw=(4,), tail=(0,)); 
    def L(fl, fr, bl, br, k=30): return {**{f'fup.{n}': (v,) for n, v in (('L', fl), ('R', fr))}, **{f'flo.{n}': (-abs(v) * .5 - 4,) for n, v in (('L', fl), ('R', fr))}, **{f'bup.{n}': (v,) for n, v in (('L', bl), ('R', br))}, **{f'blo.{n}': (-abs(v) * .5 - 6,) for n, v in (('L', bl), ('R', br))}}
    S = merge(O, L(4, 0, -4, 2)); C('idle', [(0, S), (.7, merge(S, dict(head=(6, 0, 10), jaw=(14,), tail=(0, 0, 24)))), (1.4, S)])
    a = merge(O, L(48, 36, -42, -30), dict(body=(-6,), chest=(-6,), neck=(6,), air=.10)); b = merge(O, L(-40, -30, 44, 34), dict(body=(10,), chest=(10,), neck=(-14,), tail=(20,), air=.02)); C('run', [(0, a), (.19, b), (.38, a)])
    w = merge(O, L(26, 20, 34, 30), dict(body=(-6,), chest=(12,), neck=(-20,), head=(-10,), jaw=(34,), tail=(-30,))); s = merge(O, L(76, 66, -58, -50), dict(body=(-4,), chest=(-4,), neck=(10,), head=(6,), jaw=(42,), air=.30)); C('leap', [(0, S), (.45, w), (.92, merge(w, dict(chest=(18,)))), (1.0, s), (1.22, s), (1.35, merge(S, dict(jaw=(0,)))), (1.7, S)])
    C('hit', [(0, S), (.07, merge(S, dict(chest=(0, 14, 14), head=(20, 0, -20), jaw=(24,)))), (.3, S)]); C('broken', [(0, S), (.2, merge(S, dict(spin=(0, 40, 0), air=.3))), (.5, merge(O, L(60, 40, -30, 40), dict(spin=(0, 96, 0), root=(0, 0, -.44), free=True, jaw=(30,)))), (1.0, merge(O, L(50, 30, -20, 30), dict(spin=(0, 92, 0), root=(0, 0, -.46), free=True, jaw=(36,))))])
from tin import key
