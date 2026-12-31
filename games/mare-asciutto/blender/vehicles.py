"""Six vehicles made of boats. Each returns {node: (Part, origin)} and hit boxes for the simulation.
Nodes the game can break or turn: w0.. wheels, motor, tank, mast, lamp, horn, gun, coupling."""
from kit import *

class Rig:
    def __init__(s): s.n, s.hits = {}, []
    def node(s, name, at=(0, 0, 0)):
        if name not in s.n: s.n[name] = (Part(), V(at))
        return s.n[name][0]
    def put(s, name, part, at): s.n[name] = (part, V(at))
    def hit(s, kind, c, size): s.hits.append(dict(k=kind, c=[round(x, 3) for x in c], s=[round(x, 3) for x in size]))
    def wheels(s, xs, ys, r, w, **k):
        i = 0
        for y in ys:
            for x in xs:
                s.put(f'w{i}', wheel(r, w, **k), (x, y, r)); s.hit(f'w{i}', (x, y, r), (w, r * 1.9, r * 1.9)); i += 1

def chassis(p, xs, ys, r, z, c='rustd'):
    a = max(ys) + .5; b = min(ys) - .5
    for x in (-.45, .45): slab(p, (x, (a + b) / 2, z), (.14, a - b, .22), c, PAINT, .03)
    for y in ys:
        rod(p, (min(xs) * .86, y, r), (max(xs) * .86, y, r), .075, 'iron')
        for x in xs:
            s = 1 if x > 0 else -1; path(p, [(s * .45, y + .55, z), (x * .72, y + .2, r + .14), (x * .72, y - .2, r + .14), (s * .45, y - .55, z)], .045, 'iron')

def motor(p, c, s=1.0):
    """an air engine: bottles, a flywheel and pipes"""
    c = V(c); slab(p, c, (.62 * s, .80 * s, .5 * s), 'gun', STEEL, .05)
    for x in (-.17, .17):
        for y in (-.2, .12): drum(p, c + V((x * s, y * s, .38 * s)), .105 * s, .34 * s, 'copper', COPPER, 'z', 12, 1)
    v, f = loft([ring(c + V((0, -.5 * s, 0)) + V((0, d, 0)), r * s, r * s, 18, 'y') for d, r in ((.05, .24), (.04, .30), (-.04, .30), (-.05, .24))]); p.add(v, f, 'brassd', BRASS, 'b')
    path(p, [c + V((.3 * s, .1, .1)), c + V((.52 * s, .15, .3)), c + V((.5 * s, .5, .62)), c + V((.34 * s, .7, .5))], .045 * s, 'copper', COPPER); path(p, [c + V((-.3 * s, .1, .1)), c + V((-.5 * s, 0, .35)), c + V((-.46 * s, .4, .7))], .035 * s, 'brassd', BRASS)

def cabin(p, c, s, co='bone', roof='hullred', lit=False, wins=2):
    x, y, z = c; w, l, h = s
    slab(p, (x, y, z + h * .27), (w, l, h * .54), co, PAINT, .05); slab(p, (x, y, z + h * .80), (w * .93, l * .93, h * .52), co, PAINT, .05)
    slab(p, (x, y - .06, z + h * 1.09), (w * 1.14, l * 1.16, .09), roof, PAINT, .04); slab(p, (x, y - .06, z + h * 1.14), (w * .8, l * .8, .07), roof, PAINT, .03)
    for i in range(wins):
        a = (i - (wins - 1) / 2) * w * .9 / wins; window(p, (x + a, y - l * .47, z + h * .78), (w * .82 / wins, .03, h * .34), lit=lit)
    for sd in (1, -1): window(p, (x + sd * w * .47, y - l * .10, z + h * .78), (.03, l * .56, h * .34), lit=lit); path(p, [(x + sd * w * .52, y - l * .46, z + h * .52), (x + sd * w * .56, y - l * .40, z + h * .52), (x + sd * w * .56, y + l * .40, z + h * .52), (x + sd * w * .52, y + l * .46, z + h * .52)], .016, 'brassd', BRASS, 6)
    door(p, (x, y + l * .505, z + h * .46), (min(.62, w * .4), .04, h * .84), 1, roof if roof != 'ink' else 'rust'); drum(p, (x + w * .22, y + l * .18, z + h * 1.22), .09, .16, 'brassd', BRASS, 'z', 12, 0); v, f = ball((x + w * .22, y + l * .18, z + h * 1.28), (.14, .14, .07), 12, 6); p.add(v, f, 'brassd', BRASS, 'b')
    path(p, [(x + sx * w * .55, y - .06 + sy * l * .56, z + h * 1.055) for sx, sy in ((1, 1), (1, -1), (-1, -1), (-1, 1), (1, 1))], .028, 'rustd', PAINT, 6); slab(p, (x, y - l * .56, z + h * 1.005), (w * .98, l * .16, .03), roof, PAINT, .008)

def lamp(r, at, s=1.0):
    p = r.node('lamp', at); drum(p, (0, -.02, 0), .15 * s, .20 * s, 'brassd', BRASS, 'y', 14, 1); v, f = ball((0, -.12 * s, 0), (.125 * s, .05 * s, .125 * s), 12, 6); p.add(v, f, 'lamp', GLOW, 'b'); path(p, [(0, .05, -.05), (0, .05, -.28 * s)], .03, 'iron')

def zanzara():
    """a light three-wheeled dinghy pushed by a fan: the raiders' scout"""
    r = Rig(); p = r.node('body'); hull(p, 3.7, 1.25, .46, .50, 'ochre', 'rustd', rail=.20, sheer=.30, stripe='bone', n=16)
    v = wheel(.40, .26, hub='bone', spokes=5, lug=10); r.put('w0', v, (0, -1.62, .40)); r.hit('w0', (0, -1.62, .40), (.26, .78, .78))
    for i, s in ((1, 1), (2, -1)): r.put(f'w{i}', wheel(.52, .34, hub='bone', spokes=5, lug=12), (s * 1.12, .95, .52)); r.hit(f'w{i}', (s * 1.12, .95, .52), (.34, 1.0, 1.0)); path(p, [(s * .5, .45, .85), (s * .85, .8, .98), (s * 1.0, .95, .60)], .05, 'iron'); path(p, [(s * .5, 1.35, .80), (s * .9, 1.1, .62)], .04, 'iron')
    for s in (1, -1): path(p, [(s * .12, -1.45, .95), (s * .17, -1.62, .80), (s * .17, -1.62, .40)], .035, 'iron')
    m = r.node('motor', (0, 1.45, 1.35)); drum(m, (0, .02, 0), .19, .62, 'gun', STEEL, 'y', 14, 3); 
    for i in range(6): a = i * math.pi / 3; v, f = box((0, 0, .27), (.05, .10, .30), bevel=.01); R_ = Matrix.Rotation(a, 3, 'Y'); m.add([R_ @ q for q in v], f, 'copper', COPPER, 'b')
    for x in (-.32, .32): path(p, [(x, 1.1, .95), (x * .6, 1.4, 1.25)], .035, 'iron')
    fan = r.node('fan', (0, 1.86, 1.35))
    for i in range(4):
        a = i * math.pi / 2; v, f = box((0, 0, .32), (.14, .025, .58), rot=Matrix.Rotation(.35, 3, 'Z'), bevel=.008); R_ = Matrix.Rotation(a, 3, 'Y'); fan.add([R_ @ q for q in v], f, 'plank', WOOD, 'b')
    ringp = [V((math.cos(2 * math.pi * i / 24) * .72, 1.86, 1.35 + math.sin(2 * math.pi * i / 24) * .72)) for i in range(25)]; path(p, ringp, .025, 'bone', PAINT, 6)
    for a in (.5, 2.6, 4.2, 5.2): rod(p, (math.cos(a) * .72, 1.86, 1.35 + math.sin(a) * .72), (math.cos(a) * .18, 1.5, 1.35 + math.sin(a) * .18), .018, 'iron', STEEL, 5)
    slab(p, (0, .45, 1.06), (.6, .5, .12), 'leather', LEATHER, .04); slab(p, (0, .74, 1.30), (.6, .10, .46), 'leather', LEATHER, .04); path(p, [(0, -.35, 1.0), (0, -.10, 1.32)], .025); path(p, [(-.24, -.08, 1.33), (.24, -.08, 1.33)], .022, 'leatherd', LEATHER)
    rod(p, (.42, 1.2, 1.1), (.42, 1.2, 2.5), .02, 'plank', WOOD); sail(p, [(.42, 1.2, 2.45), (.42, 1.95, 2.33), (.42, 1.85, 2.12), (.42, 1.2, 2.05)], .10, 'orange', 6, 4)
    lamp(r, (0, -1.35, 1.32), .8); drum(p, (.28, .02, 1.02), .13, .42, 'hullblue', PAINT, 'y', 14, 2); coil(p, (-.26, -.35, .98), .15, .02, 3); slab(p, (-.28, .02, 1.06), (.26, .30, .16), 'canvas', CLOTH, .05); path(p, [(-.12, -1.0, 1.02), (0, -1.08, 1.30), (.12, -1.0, 1.02)], .016, 'brassd', BRASS, 6)
    for i in range(5): a = .3 + i * .22; rod(p, (math.cos(a + 1.2) * .70, 1.90, 1.35 + math.sin(a + 1.2) * .70), (-math.cos(a) * .70, 1.90, 1.35 - math.sin(a) * .70), .006, 'iron', STEEL, 4)
    r.hit('body', (0, -.05, .92), (1.2, 3.4, .62)); r.hit('motor', (0, 1.45, 1.35), (.55, .7, .55)); r.hit('driver', (0, .42, 1.55), (.5, .4, .8)); return r

def chiatta():
    """the barge: open hold with crates, six wheels, a boom"""
    r = Rig(); p = r.node('body'); hull(p, 9.2, 2.7, 1.05, 1.02, 'hullblue', 'rust', rail=.42, sheer=.55, stripe='bone'); ys = (3.1, 1.2, -2.7); xs = (1.42, -1.42); chassis(p, xs, ys, .74, 1.02); r.wheels(xs, ys, .74, .50, hub='ochre')
    cabin(p, (0, 3.05, 2.12), (1.75, 1.55, 1.45), 'bone', 'hullred')
    m = r.node('motor', (0, -3.05, 2.45)); motor(m, (0, 0, .05), 1.05); slab(p, (0, -3.0, 2.22), (1.1, 1.3, .10), 'rustd', PAINT)
    c = r.node('cargo', (0, 0, 2.15)); R_ = random.Random(5)
    for (x, y, z, a, b, h, co) in ((-.55, .95, 0, .95, 1.0, .8, 'plank'), (.55, .9, 0, .9, 1.1, .7, 'wood'), (-.5, -.35, 0, 1.0, 1.1, .65, 'plank'), (.55, -.4, 0, .9, 1.0, .95, 'plank'), (0, .3, .82, 1.1, .9, .7, 'wood')):
        slab(c, (x, y, z + h / 2), (a, b, h), co, WOOD, .025)
        for e in (-1, 1): slab(c, (x + e * a * .36, y, z + h / 2), (.09, b + .03, h + .03), 'woodd', WOOD, .01); [screw(c, (x + e * a * .36, y - b / 2 - .015, z + h * q), (0, -1, 0), .018, 'iron') for q in (.12, .88)]
        slab(c, (x, y, z + h * .5), (a + .02, b * .16, h + .035), 'woodd', WOOD, .01)
    for y in (-.9, .2, 1.3): cord(c, [(-1.2, y, .05), (-.8, y, 1.0), (0, y, 1.62 if y == .2 else 1.02), (.8, y, 1.02), (1.2, y, .05)], .022, n=5)
    rod(p, (0, 2.1, 2.0), (0, 2.1, 5.3), .075, 'plank', WOOD); path(p, [(0, 2.05, 3.7), (0, .3, 4.35), (0, -1.5, 4.75)], .055, 'plank', WOOD); path(p, [(0, 2.1, 5.25), (0, -1.45, 4.78)], .014, 'rope', ROPE, 4); path(p, [(0, -1.42, 4.72), (0, -1.42, 3.9)], .014, 'rope', ROPE, 4)
    sail(p, [(0, 2.15, 5.25), (0, 3.05, 5.12), (0, 2.95, 4.75), (0, 2.15, 4.75)], .08, 'ochre', 6, 4); lamp(r, (0, -4.02, 2.95)); 
    for s in (1, -1): rails(p, [(s * 1.18, y, 2.45) for y in (-2.0, -1.0, 0, 1.0, 2.0)], .4)
    coil(p, (.75, 1.75, 2.13), .24, .03); coil(p, (-.55, -1.75, 2.13), .26, .032, 3, 'sea'); ladder(p, (1.42, 1.95, 1.0), (1.42, 1.95, 2.5), (0, 1, 0))
    for s in (1, -1):
        for y in (2.1, -.4): v, f = tube([V((0, math.cos(2 * math.pi * i / 14) * .26, math.sin(2 * math.pi * i / 14) * .26)) for i in range(15)], .08, 7); p.add([q + V((s * 1.45, y, 1.86)) for q in v], f, 'rubber', RUBBER, 'b'); cord(p, [(s * 1.42, y, 2.10), (s * 1.42, y, 2.45)], .016)
    drum(p, (.95, 2.0, 2.55), .22, .7, 'rust', PAINT); drum(p, (-.95, 1.95, 2.55), .22, .7, 'hullgreen', PAINT)
    for x in (.9, -.9):
        for y in (3.9, 2.0): porthole(p, (1.33 * (1 if x > 0 else -1), y, 1.66), .13, 'x', 1 if x > 0 else -1)
    r.hit('body', (0, .3, 1.75), (2.6, 8.0, 1.5)); r.hit('cabin', (0, 3.05, 2.95), (1.7, 1.5, 1.5)); r.hit('motor', (0, -3.05, 2.6), (.95, 1.3, .95)); r.hit('cargo', (0, .2, 2.7), (2.0, 2.4, 1.2)); r.hit('driver', (.3, 2.75, 3.05), (.5, .4, .6)); return r

def cisterna():
    """a water carrier: a great riveted bottle on a flat hull. The water is what everybody wants whole"""
    r = Rig(); p = r.node('body'); hull(p, 8.6, 2.5, .62, 1.02, 'hullgreen', 'rust', rail=.22, sheer=.45, stripe='bone'); ys = (3.0, 1.35, -2.7); xs = (1.36, -1.36); chassis(p, xs, ys, .72, 1.0); r.wheels(xs, ys, .72, .48, hub='bone')
    t = r.node('tank', (0, 1.0, 2.75)); prof = [(-2.75, .10), (-2.70, .34), (-2.45, .70), (-2.05, .93), (-1.6, 1.0), (1.35, 1.0), (1.75, .92), (2.05, .66), (2.25, .34), (2.55, .30), (2.62, .36), (2.70, .36), (2.72, .1)]
    v, f = loft([ring((0, -y, 0), 1.05 * k_, 1.05 * k_, 26, 'y') for y, k_ in reversed(prof)]); t.add(v, f, 'copper', COPPER, 'b')
    for y in (-1.5, -.45, .6, 1.45):
        v, f = loft([ring((0, y + d, 0), q, q, 26, 'y') for d, q in ((.07, 1.05), (.06, 1.085), (-.06, 1.085), (-.07, 1.05))]); t.add(v, f, 'brassd', BRASS, 'b'); bolts(t, [(math.cos(a * math.pi / 8) * 1.09, y, math.sin(a * math.pi / 8) * 1.09) for a in range(16)], 0, .028, 'brass')
    slab(t, (0, -.1, 1.07), (.55, .7, .16), 'brassd', BRASS, .04); drum(t, (0, -.1, 1.2), .22, .14, 'rust', PAINT); path(t, [(.35, 1.2, 1.0), (.5, 1.6, 1.25), (.5, 2.1, .9)], .05, 'brassd', BRASS)
    for y in (2.4, .9, -.5): slab(p, (0, y, 1.86), (1.7, .22, .34), 'woodd', WOOD, .03)
    ladder(t, (1.02, .1, -.75), (.42, .1, 1.05), (0, 1, 0), .18, .24, .018, 'brassd'); slab(t, (0, .55, 1.10), (.42, 2.6, .035), 'woodd', WOOD, .008); path(t, [(-.30, 1.5, .98), (-.62, 1.2, .95), (-.90, .2, .72), (-.95, -1.0, .60), (-.6, -2.0, .55)], .035, 'brassd', BRASS, 7); drum(t, (.62, 1.15, .98), .10, .05, 'brass', BRASS, 'y', 16, 0); coil(p, (-.85, 3.4, 1.68), .20, .028, 3)
    for y in (-1.0, .1, 1.05): relief(t, [(math.cos(2 * math.pi * i / 60) * 1.052, y, math.sin(2 * math.pi * i / 60) * 1.052) for i in range(61)], .010, 'copper', COPPER)
    for a in range(4): q = math.pi / 4 + a * math.pi / 2; relief(t, [(math.cos(q) * 1.052, y, math.sin(q) * 1.052) for y in (1.5, .5, -.5, -1.5)], .010, 'copper', COPPER)
    val = r.node('valve', (0, 3.92, 2.55)); v, f = tube([V((math.cos(2 * math.pi * i / 16) * .24, 0, math.sin(2 * math.pi * i / 16) * .24)) for i in range(17)], .035, 6); val.add(v, f, 'red', PAINT, 'b'); rod(val, (-.22, 0, 0), (.22, 0, 0), .022, 'red', PAINT); rod(val, (0, 0, -.22), (0, 0, .22), .022, 'red', PAINT); rod(val, (0, -.35, 0), (0, .02, 0), .05, 'brassd', BRASS)
    cabin(p, (0, -2.55, 1.74), (1.7, 1.25, 1.45), 'bone', 'hullgreen'); m = r.node('motor', (0, -3.55, 2.0)); motor(m, (0, .05, .05), .85); lamp(r, (0, -3.25, 3.42), .9)
    for s in (1, -1): rails(p, [(s * 1.10, y, 1.86) for y in (-1.6, -.4, .8, 2.0, 3.2)], .38)
    r.hit('body', (0, .2, 1.45), (2.4, 7.8, .9)); r.hit('tank', (0, 1.0, 2.75), (1.9, 4.9, 1.9)); r.hit('cabin', (0, -2.55, 2.5), (1.65, 1.2, 1.4)); r.hit('motor', (0, -3.55, 2.2), (.8, 1.1, .85)); r.hit('driver', (.3, -2.7, 2.65), (.5, .4, .6)); r.hit('valve', (0, 3.95, 2.55), (.5, .3, .5)); return r

def rimorchiatore():
    """the tug: the escort. High wheelhouse, a siren that calls help, a foam cannon"""
    r = Rig(); p = r.node('body'); hull(p, 6.6, 2.9, 1.15, .98, 'hullred', 'rustd', rail=.40, sheer=.75, stripe='bone', stern=.92); ys = (1.95, .15, -1.75); xs = (1.52, -1.52); chassis(p, xs, ys, .80, 1.0); r.wheels(xs, ys, .80, .56, hub='bone')
    cabin(p, (0, -.35, 2.2), (1.7, 1.7, 1.35), 'bone', 'hullred', wins=3); slab(p, (0, 1.05, 2.5), (1.35, 1.2, .7), 'bone', PAINT, .05)
    v, f = loft([ring((0, 1.15 + .1 * h, 2.8 + h), .30, .36, 16) for h in (0, .5)] + [ring((0, 1.21 + .1 * h, 2.8 + h), q, q * 1.2, 16) for h, q in ((.55, .33), (1.0, .32), (1.05, .30), (1.5, .28), (1.52, .23), (1.4, .2))], True, True, True); p.add(v, f, [col('hullred') if i // 16 in (2, 3) else col('ink') for i in range(len(v))], PAINT, 'b')
    m = r.node('motor', (0, 2.35, 2.35)); motor(m, (0, 0, .1), 1.0)
    h = r.node('horn', (.45, -.55, 4.02)); v, f = loft([ring((0, -y, 0), q, q, 14, 'y') for y, q in ((-.3, .035), (.1, .05), (.32, .10), (.45, .19), (.46, .17), (.3, .05))][::-1], True, True, True); h.add(v, f, 'brass', BRASS, 'b'); rod(h, (0, .1, 0), (0, .1, -.3), .02)
    rod(p, (-.45, .1, 3.8), (-.45, .1, 5.4), .035, 'plank', WOOD); sail(p, [(-.45, .12, 5.35), (-.45, 1.0, 5.25), (-.45, .9, 4.85), (-.45, .12, 4.85)], .1, 'red', 6, 4)
    g = r.node('gun', (0, -2.05, 3.05)); drum(g, (0, .1, 0), .17, .6, 'gun', STEEL, 'y', 14, 2); v, f = loft([ring((0, -y, 0), q, q, 12, 'y') for y, q in ((.2, .09), (.9, .075), (.95, .11), (1.1, .12), (1.1, .07))][::-1]); g.add(v, f, 'brassd', BRASS, 'b'); path(p, [(0, -2.05, 2.3), (0, -2.05, 2.95)], .08, 'iron')
    lamp(r, (0, -.95, 4.0), 1.1); coil(p, (.8, -1.75, 2.16), .24, .032); ladder(p, (.90, .30, 2.2), (.90, .30, 3.6), (0, 1, 0), .16); slab(p, (0, 1.05, 2.88), (.7, .55, .06), 'rustd', PAINT, .015); path(p, [(-.20, .1, 4.9), (-.45, .1, 5.0), (-.70, .1, 4.9)], .014, 'iron', STEEL, 5)
    for s in (1, -1): cord(p, [(s * 1.44, 2.2, 2.42), (s * 1.50, 1.2, 2.34), (s * 1.50, .2, 2.42), (s * 1.48, -.9, 2.36)], .026); v, f = tube([V((s * .90, -.35 + math.cos(2 * math.pi * i / 16) * .19, 2.72 + math.sin(2 * math.pi * i / 16) * .19)) for i in range(17)], .045, 7); p.add(v, f, [col('orange') if (i // 7) % 4 < 2 else col('white') for i in range(len(v))], PAINT, 'b')
    for x, y in ((1.5, .9), (1.52, -.6), (-1.5, .9), (-1.52, -.6)): 
        v, f = tube([V((0, math.cos(2 * math.pi * i / 14) * .26, math.sin(2 * math.pi * i / 14) * .26)) for i in range(15)], .085, 7); p.add([q + V((x, y, 2.05)) for q in v], f, 'rubber', RUBBER, 'b')
    for s in (1, -1): porthole(p, (s * .86, 1.0, 2.6), .12, 'x', s)
    r.hit('body', (0, 0, 1.75), (2.8, 6.0, 1.55)); r.hit('cabin', (0, -.3, 3.0), (1.65, 1.65, 1.5)); r.hit('motor', (0, 2.35, 2.55), (.9, 1.2, .9)); r.hit('horn', (.45, -.6, 4.02), (.4, .8, .4)); r.hit('gun', (0, -2.4, 3.05), (.35, 1.3, .35)); r.hit('driver', (.3, -.6, 3.25), (.5, .4, .6)); return r

def vela():
    """the caravan's wind sledge: two slim hulls, a deck, a great patched sail"""
    r = Rig(); p = r.node('body')
    for s in (1, -1):
        q = Part(); hull(q, 6.4, .62, .52, .62, 'teal' if s > 0 else 'bone', 'woodd', rail=.10, sheer=.35, n=14); p.add([a + V((s * 1.55, 0, 0)) for a in q.v], q.f, q.c, q.k, 'b')
    for i in range(9): slab(p, (0, 2.3 - i * .46, 1.36), (3.5, .40, .07), 'plank', WOOD, .012)
    for y in (1.9, -1.2): rod(p, (-1.6, y, 1.28), (1.6, y, 1.28), .08, 'woodd', WOOD)
    r.wheels((1.55, -1.55), (1.7, -1.7), .46, .22, hub='wood', tyre='woodd', spokes=8, lug=0)
    m = r.node('mast', (0, -.6, 1.4)); rod(m, (0, 0, 0), (0, .1, 6.6), .085, 'plank', WOOD); path(m, [(-2.1, -.05, 1.0), (0, -.12, 1.05), (2.1, -.05, 1.0)], .05, 'plank', WOOD); path(m, [(-1.5, 0, 6.2), (0, -.05, 6.35), (1.5, 0, 6.2)], .045, 'plank', WOOD)
    sail(m, [(-2.05, -.08, 1.05), (2.05, -.08, 1.05), (1.45, -.05, 6.2), (-1.45, -.05, 6.2)], .85, 'sail', 12, 12)
    for x, y in ((1.6, 2.2), (-1.6, 2.2), (1.6, -2.6), (-1.6, -2.6)): cord(p, [(0, -.52, 7.8), (x, y, 1.3)], .014, n=4) if False else rod(p, (0, -.52, 7.8), (x, y, 1.3), .012, 'rope', ROPE, 4)
    c = r.node('cargo', (0, 1.0, 1.4))
    for (x, y, a, b, h, co, k) in ((-.7, .3, .9, .8, .55, 'canvas', CLOTH), (.6, .45, .8, .9, .7, 'plank', WOOD), (.1, -.5, .7, .6, .45, 'ochre', CLOTH)): slab(c, (x, y, h / 2), (a, b, h), co, k, .12 if k == CLOTH else .02)
    for x, y, a in ((-.7, .3, .46), (.1, -.5, .36)):
        for d in (-.16, .16): cord(c, [(x + d - .01, y - a * 1.02, .02), (x + d, y - a * .9, .5 if a < .4 else .57), (x + d, y + a * .9, .5 if a < .4 else .57), (x + d, y + a * 1.02, .02)], .016, n=5)
    coil(p, (1.0, -1.9, 1.40), .22, .028); coil(p, (-1.1, 1.2, 1.40), .2, .026, 3)
    for x in (-1.1, -.75, 1.15): drum(c, (x, -.55, .28), .16, .55, 'copper', COPPER, 'z', 12, 1)
    lamp(r, (1.55, -2.7, 1.75), .6); r.hit('body', (0, 0, 1.1), (3.6, 6.0, .7)); r.hit('mast', (0, -.55, 4.8), (.25, .3, 6.4)); r.hit('cargo', (0, 1.0, 1.7), (2.2, 1.8, .7)); return r

def lunga_testa():
    """La Lunga, the head: a ship's prow twelve metres long on ten wheels, no crew, one cyclopean lamp"""
    r = Rig(); p = r.node('body'); hull(p, 13.0, 3.7, 1.9, 1.35, 'ink', 'rustd', rail=.35, sheer=1.1, stripe='hullred', deck='rustd', n=26); ys = (5.2, 3.2, 1.2, -1.2, -3.4); xs = (1.95, -1.95); chassis(p, xs, ys, 1.0, 1.4); r.wheels(xs, ys, 1.0, .62, hub='hullred', spokes=9)
    slab(p, (0, 3.6, 4.1), (2.7, 4.2, 1.6), 'rustd', PAINT, .08); slab(p, (0, 3.6, 4.98), (2.4, 3.8, .2), 'ink', PAINT, .06)
    for i in range(3):
        v, f = loft([ring((0, 2.3 + i * 1.25, 5.0 + h), q, q * 1.15, 14) for h, q in ((0, .34), (.2, .30), (1.25, .27), (1.3, .31), (1.42, .31), (1.42, .22))]); p.add(v, f, 'ink' if i % 2 else 'hullred', PAINT, 'b')
    m = r.node('motor', (0, .2, 3.9)); motor(m, (0, 0, .1), 1.9); 
    for s in (1, -1):
        b = r.node('boiler' + ('L' if s > 0 else 'R'), (s * 1.0, -1.7, 4.0)); drum(b, (0, 0, 0), .52, 2.2, 'copper', COPPER, 'y', 20, 3); slab(p, (s * 1.0, -1.7, 3.5), (.5, 1.8, .2), 'iron', STEEL)
    e = r.node('lamp', (0, -4.4, 4.75)); drum(e, (0, 0, 0), .55, .7, 'brassd', BRASS, 'y', 24, 2); v, f = ball((0, -.36, 0), (.47, .16, .47), 18, 8); e.add(v, f, 'lamp', GLOW, 'b'); path(p, [(0, -4.35, 3.6), (0, -4.35, 4.3)], .16, 'iron')
    door(p, (0, 5.72, 4.0), (.8, .05, 1.25), 1, 'hullred'); ladder(p, (1.40, 1.75, 3.3), (1.40, 1.75, 5.0), (0, 1, 0), .2, .28, .022)
    for s in (1, -1):
        rails(p, [(s * 1.62, y, 3.3) for y in (-2.9, -1.4, .1, 1.4)], .62, .024, 'rustd'); path(p, [(s * 1.0, -.6, 4.45), (s * 1.0, .1, 4.95), (s * .7, 1.2, 4.95), (s * .5, 1.7, 4.75)], .09, 'copper', COPPER, 9); path(p, [(s * 1.38, 1.8, 3.65), (s * 1.38, 5.5, 3.65)], .045, 'brassd', BRASS, 7); path(p, [(s * 1.38, 1.8, 3.80), (s * 1.38, 5.5, 3.80)], .030, 'copper', COPPER, 7)
        for y in (2.6, 4.6): slab(p, (s * 1.0, y, 5.0), (.5, .7, .16), 'rustd', PAINT, .02)
    for i in range(7): t = i / 6; slab(p, (0, -5.6 - .06 * i, 1.5 + t * 2.0), (1.5 - t * 1.0, .28, .10), 'iron', STEEL, .02)
    for s in (1, -1):
        for y in (4.6, 3.6, 2.6): porthole(p, (s * 1.36, y, 4.2), .2, 'x', s)
    k = r.node('coupling', (0, 6.75, 1.95)); slab(k, (0, 0, 0), (.35, .7, .30), 'red', PAINT, .04); v, f = tube([V((0, math.cos(2 * math.pi * i / 14) * .22 + .4, math.sin(2 * math.pi * i / 14) * .22)) for i in range(15)], .06, 6); k.add(v, f, 'iron', STEEL, 'b')
    r.hit('body', (0, .6, 2.4), (3.6, 11.4, 2.2)); r.hit('cabin', (0, 3.6, 4.4), (2.7, 4.2, 1.5)); r.hit('motor', (0, .2, 4.2), (1.5, 2.0, 1.4)); r.hit('boilerL', (1.0, -1.7, 4.0), (1, 2.2, 1)); r.hit('boilerR', (-1.0, -1.7, 4.0), (1, 2.2, 1)); r.hit('lamp', (0, -4.5, 4.75), (1.05, .8, 1.05)); r.hit('coupling', (0, 6.85, 1.95), (.55, .9, .6)); return r

def lunga_vagone():
    """La Lunga, a wagon: pump tanks between iron ribs"""
    r = Rig(); p = r.node('body'); ys = (3.0, -3.0); xs = (1.8, -1.8); chassis(p, xs, ys, .92, 1.45); r.wheels(xs, ys, .92, .55, hub='hullred', spokes=9)
    slab(p, (0, 0, 1.75), (3.0, 9.0, .36), 'rustd', PAINT, .06); slab(p, (0, 0, 1.98), (2.8, 8.8, .10), 'plank', WOOD, .02)
    t = r.node('tank', (0, 0, 3.2)); v, f = loft([ring((0, y, 0), 1.2 * q, 1.2 * q, 32, 'y') for y, q in ((4.05, .30), (4.0, .5), (3.92, .75), (3.80, .91), (3.6, 1), (-3.6, 1), (-3.80, .91), (-3.92, .75), (-4.0, .5), (-4.05, .30))]); t.add(v, f, 'hullblue', PAINT, 'b')
    for y in (-3, -1.5, 0, 1.5, 3):
        v, f = loft([ring((0, y + d, 0), q, q, 24, 'y') for d, q in ((.10, 1.2), (.08, 1.27), (-.08, 1.27), (-.10, 1.2))]); t.add(v, f, 'rustd', PAINT, 'b')
        for s in (1, -1): path(p, [(s * 1.4, y, 1.9), (s * 1.42, y, 3.0), (s * 1.2, y, 3.9)], .06, 'iron')
    for s in (1, -1): drum(t, (0, s * 4.05, 0), .34, .10, 'iron', STEEL, 'y', 18, 0); [screw(t, (math.cos(a * math.pi / 5) * .28, s * 4.10, math.sin(a * math.pi / 5) * .28), (0, s, 0), .03, 'steel') for a in range(10)]
    ladder(p, (1.52, -2.2, 1.9), (1.30, -2.2, 4.1), (0, 1, 0), .2, .28, .022); path(p, [(-1.38, -3.6, 2.3), (-1.40, 3.6, 2.3)], .06, 'copper', COPPER, 8); drum(t, (0, 1.6, 1.36), .30, .22, 'rustd', PAINT, 'z', 18, 0); drum(t, (0, -1.6, 1.36), .30, .22, 'rustd', PAINT, 'z', 18, 0)
    slab(t, (0, 0, 1.28), (.5, 5.6, .06), 'plank', WOOD, .01); rails(t, [(.3, y, 1.28) for y in (-2.6, -1.3, 0, 1.3, 2.6)], .5)
    k = r.node('coupling', (0, 4.85, 1.95)); slab(k, (0, 0, 0), (.35, .7, .30), 'red', PAINT, .04); v, f = tube([V((0, math.cos(2 * math.pi * i / 14) * .22 + .4, math.sin(2 * math.pi * i / 14) * .22)) for i in range(15)], .06, 6); k.add(v, f, 'iron', STEEL, 'b')
    w = r.node('valve', (1.32, 1.0, 2.7)); v, f = tube([V((0, math.cos(2 * math.pi * i / 16) * .3, math.sin(2 * math.pi * i / 16) * .3)) for i in range(17)], .04, 6); w.add(v, f, 'red', PAINT, 'b'); rod(w, (0, -.28, 0), (0, .28, 0), .025, 'red', PAINT)
    r.hit('body', (0, 0, 1.75), (3, 9, .6)); r.hit('tank', (0, 0, 3.2), (2.2, 7.8, 2.2)); r.hit('coupling', (0, 4.95, 1.95), (.55, .9, .6)); r.hit('valve', (1.35, 1.0, 2.7), (.25, .6, .6)); return r

FLEET = dict(zanzara=zanzara, chiatta=chiatta, cisterna=cisterna, rimorchiatore=rimorchiatore, vela=vela, testa=lunga_testa, vagone=lunga_vagone)
