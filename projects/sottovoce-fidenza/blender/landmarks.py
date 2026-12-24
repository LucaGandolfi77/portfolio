"""The five buildings everybody in town knows. Plans and overall heights come from the map data;
proportions of doors, arches and ornament are estimated by eye from openly licensed photographs, used only as reference.
    blender -b --factory-startup -P blender/landmarks.py -- [duomo porta comunale teatro stazione]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from bike import solid
STONE = 0xc0b49c; STONE2 = 0xaea18a; GREYST = 0x9a958a; BRICK = 0xb07a5c; BRICKD = 0x9a674c; TILE = 0xb5714f; DARK = 0x2a2521; WOODD = 0x4b3324; CREAM = 0xdccfae; WHITE = 0xe6e0d2; IRON = 0x24272a

class Part(Mesh):
    """Local frame: x along a front, y into the building, z up. place() puts it on the map (metres, north up)."""
    def place(self, x, y, a): self.xf = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z'); return self
    def front(self, x0, x1, z0, z1, holes, col, lay, y=0.0, depth=.3, reveal=None): self.wall((x0, y), (1, 0), [((lambda o: [(s - x0, z) for s, z in o])(h[0]), *h[1:]) for h in holes], x1 - x0, z0, z1, col, lay, depth, reveal)
    def slab(self, P, col, lay): self.add(P, [tuple(range(len(P)))], col, lay)
    def colonnette(self, x, y, z0, z1, r, col=STONE, lay='trim', seg=10, cap=True):
        self.lathe([(r * 1.5, z0), (r * 1.5, z0 + r * .5), (r * 1.15, z0 + r * 1.1), (r, z0 + r * 1.6), (r * .94, z1 - r * 3), (r * 1.1, z1 - r * 2.8), (r * 1.75, z1 - r * .5)], seg, col, lay, (x, y, 0))
        if cap: self.box(x - r * 1.9, x + r * 1.9, y - r * 1.9, y + r * 1.9, z1 - r * .6, z1, col, lay)
    def gable(self, x0, x1, y0, y1, z0, rise, col, lay='coppi', eave=.4, thick=.12):
        """Two slopes with the ridge along y."""
        c = (x0 + x1) / 2; k = rise / (c - x0)
        for s, e in ((-1, x0 - eave), (1, x1 + eave)):
            ze = z0 - eave * k; A = [(e, y0, ze), (c, y0, z0 + rise), (c, y1, z0 + rise), (e, y1, ze)]; A = A[::-1] if s < 0 else A
            self.slab([(x, y, z + thick) for x, y, z in A][::-1], col, lay); self.slab(A, 0x6a5038, 'planks')
            f = [(e, y0, ze), (c, y0, z0 + rise), (c, y0, z0 + rise + thick), (e, y0, ze + thick)]; self.slab(f if s < 0 else f[::-1], TILE, 'trim'); g = [(e, y0, ze), (e, y1, ze), (e, y1, ze + thick), (e, y0, ze + thick)]; self.slab(g[::-1] if s < 0 else g, TILE, 'trim')
    def slope(self, x0, x1, y0, z0, y1, z1, col=TILE, lay='coppi', thick=.12):
        """One slope rising from y0 to y1."""
        self.slab([(x0, y0, z0 + thick), (x1, y0, z0 + thick), (x1, y1, z1 + thick), (x0, y1, z1 + thick)] if y1 > y0 else [(x1, y0, z0 + thick), (x0, y0, z0 + thick), (x0, y1, z1 + thick), (x1, y1, z1 + thick)], col, lay)
        a = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z0 + thick), (x0, y0, z0 + thick)]; self.slab(a if y1 > y0 else a[::-1], TILE, 'trim')
    def portal(self, c, w, spring, steps, dw, dy, col, y=0.0, door=WOODD, base=.35, cols=True):
        """Splayed round doorway: each step goes deeper and narrower; slender columns stand in the corners."""
        for k in range(steps):
            W1 = w + 2 * dw * (steps - k); W0 = W1 - 2 * dw; yy = y + dy * (k + 1); ring(self, (0, yy), (1, 0), arch(c, W0, 0, spring, n=16), arch(c, W1, 0, spring, n=16), 0, col if k % 2 else mix(rgb(col), rgb(0x8d7f62), .35), 'trim', dy)
            if cols:
                for s in (-1, 1): self.lathe([(dw * .52, base - .1), (dw * .40, base), (dw * .36, spring - .3), (dw * .42, spring - .28), (dw * .60, spring - .04)], 8, col, 'trim', (c + s * (W0 / 2 + dw * .5), yy - dy * .42, 0)); self.box(c + s * (W0 / 2 + dw * .5) - dw * .5, c + s * (W0 / 2 + dw * .5) + dw * .5, yy - dy * .95, yy, 0, base - .1, col, 'trim')
        yy = y + dy * steps; o = arch(c, w, 0, spring, n=16); self.slab([(s, yy + .12, z) for s, z in o], mix(rgb(col), rgb(0x8d7f62), .2), 'trim'); self.box(c - w / 2, c + w / 2, yy, yy + .14, spring - .22, spring, col, 'trim', True)
        for s in (0, 1): self.box(c - w / 2 + s * w / 2 + .02, c + s * w / 2 - .02, yy + .04, yy + .12, .12, spring - .22, door, 'planks'); [self.box(c - w / 2 + s * w / 2 + .12, c + s * w / 2 - .12, yy, yy + .05, z, z + (spring - .5) / 4 - .12, mix(rgb(door), (0, 0, 0), .15), 'planks') for z in [.25 + (spring - .5) / 4 * i for i in range(4)]]
        return yy

def figure(m, x, y, z, h, col=STONE):
    """A worn standing stone figure in a mantle."""
    k = h / 1.7; V, F = solid([((0, 0, .05), (0, 0, .9), .24, .19), ((0, 0, .9), (0, 0, 1.32), .19, .20), ((-.17, 0, 1.30), (.17, 0, 1.30), .09, .09), ((0, -.02, 1.42), (0, -.02, 1.56), .085, .10), ((.2, 0, 1.25), (.18, -.14, .95), .075, .065), ((.18, -.14, .95), (0, -.2, 1.02), .06, .055), ((-.2, 0, 1.25), (-.2, -.12, .92), .075, .06), ((-.2, -.12, .92), (-.05, -.22, .85), .06, .05), ((-.1, -.12, .1), (-.06, -.15, 1.0), .10, .06), ((.12, -.10, .1), (.02, -.17, .8), .10, .05)], .035, 1100, 2)
    m.add([(x + v.x * k, y + v.y * k, z + v.z * k) for v in V], F, col, 'trim', smooth=True)
def lion(m, x, y, z, s=1.0, col=0xa98c7b):
    """Crouching lion carrying a column on its back, worn pink marble. Looks towards -y."""
    legs = [q for k in (-1, 1) for q in (((k * .19, -.50, .34), (k * .20, -.66, .13), .12, .10), ((k * .20, -.66, .10), (k * .20, -1.06, .075), .095, .085), ((k * .24, .42, .30), (k * .29, .20, .16), .19, .13), ((k * .30, .20, .10), (k * .30, -.10, .075), .085, .075))]
    mane = [((.27 * math.sin(t), -.50 + .05 * math.cos(2 * t), .66 + .27 * math.cos(t)), (.25 * math.sin(t), -.62, .66 + .25 * math.cos(t)), .105, .085) for t in [2 * pi * i / 11 for i in range(11)]]
    body = [((0, .58, .34), (0, -.30, .42), .27, .26), ((0, -.42, .55), (0, -.55, .66), .28, .25), ((0, -.62, .70), (0, -.76, .70), .20, .17), ((0, -.80, .64), (0, -.94, .625), .115, .10), ((0, -.82, .55), (0, -.91, .545), .08, .065), ((0, .78, .30), (.33, .60, .10), .05, .045), ((.33, .60, .10), (.38, .25, .08), .045, .07)]
    ears = [((k * .145, -.66, .885), (k * .155, -.68, .925), .055, .04) for k in (-1, 1)]
    V, F = solid(body + legs + mane + ears, .032, 2600, 1); m.add([(x + v.x * s, y + v.y * s, z + v.z * s) for v in V], F, col, 'trim', smooth=True)
    for k in (-1, 1): m.sphere((x + k * .085 * s, y - .905 * s, z + .755 * s), .026 * s, 0x3a2d27, 'trim', 7, 5)
    m.sphere((x, y - 1.035 * s, z + .665 * s), .042 * s, 0x5a453c, 'trim', 7, 5, .7); m.tube([(x - .075 * s, y - .985 * s, z + .575 * s), (x, y - 1.02 * s, z + .583 * s), (x + .075 * s, y - .985 * s, z + .575 * s)], .012 * s, 0x5a453c, 'trim', 4)

def duomo():
    m = Part('duomo').place(-290.3, -2.65, -pi / 2 - .0750)       # local x: 0 at the middle, positive to the south (right); y goes east into the church
    P = lambda c, w, z: rect(c, w, z, z + .16)
    # ---- west front, stone storey
    side = [arch(s * 6.0, 1.7 + 6 * .22, 0, 3.0, n=16) for s in (-1, 1)]; mid = arch(0, 2.5 + 10 * .26, 0, 4.0, n=16)
    m.front(-9.2, 9.2, 0, 8.3, [(side[0], None, .02), (mid, None, .02), (side[1], None, .02)] + [(arch(s * 3.35, .75, 3.3, 5.2), (STONE2, 'trim'), .4) for s in (-1, 1)], STONE, 'ashlar')
    m.portal(0, 2.5, 4.0, 5, .26, .27, STONE); [m.portal(s * 6.0, 1.7, 3.0, 3, .22, .24, STONE) for s in (-1, 1)]
    for s in (-1, 1): figure(m, s * 3.35, .18, 3.32, 1.75); [m.lathe([(.50, 0), (.50, .3), (.42, .45), (.36, .6), (.34, 7.4), (.42, 7.5), (.60, 8.0)], 14, STONE, 'ashlar', (x, .04, 0), a0=pi, a1=2 * pi) for x in (s * 4.45, s * 8.75)]
    m.box(-9.3, 9.3, -.22, 0, 5.95, 6.12, STONE2, 'trim', True)
    for i in range(38): x = -9.0 + i * .486; m.box(x - .1, x + .1, -.16, 0, 7.55, 7.95, STONE2, 'trim', True)
    m.box(-9.4, 9.4, -.30, 0, 7.95, 8.3, STONE, 'trim', True); m.slope(-9.4, 9.4, -.75, 8.32, .6, 8.95)
    # great porch: lions, columns, vault, little tiled roof
    for s in (-1, 1):
        m.box(s * 2.15 - .5, s * 2.15 + .5, -3.75, -1.95, 0, .42, STONE2, 'ashlar'); lion(m, s * 2.15, -2.75, .42); m.colonnette(s * 2.15, -2.72, 1.12, 4.25, .19, 0xb39684); m.box(s * 2.15 - .34, s * 2.15 + .34, -3.05, 0, 4.25, 4.5, STONE, 'trim', True)
    Wp = 2.62; o = arch(0, 3.6, 4.5, 4.52, n=16)[2:]; top = 7.05
    m.front(-Wp, Wp, 4.5, top, [([(-1.8, 4.5), (1.8, 4.5)] + o[1:-1], None, 3.0)], STONE, 'ashlar', y=-3.05, depth=3.0); ring(m, (0, -3.05), (1, 0), arch(0, 3.6, 4.5, 4.52, n=16), arch(0, 4.1, 4.5, 4.52, n=16), .06, STONE2, 'trim')
    for s in (-1, 1): m.wall((s * Wp, -3.05 if s > 0 else 0), (0, s), [], 3.05, 4.5, top, STONE, 'ashlar'); m.box(s * Wp - .12 if s < 0 else s * Wp, s * Wp if s < 0 else s * Wp + .12, -3.15, 0, top - .2, top, STONE2, 'trim', True)
    m.slab([(-Wp, -3.05, top), (Wp, -3.05, top), (0, -3.05, top + 1.3)], STONE, 'ashlar'); m.gable(-Wp, Wp, -3.3, .4, top, 1.3, TILE, eave=.3); figure(m, 0, -2.95, top + .02, 1.0)
    for s in (-1, 1):   # gabled side porches
        c = s * 6.0; [m.colonnette(c + q * 1.62, -.62, 0, 3.25, .13) for q in (-1, 1)]; [m.box(c + q * 1.62 - .2, c + q * 1.62 + .2, -.86, 0, 3.25, 3.5, STONE, 'trim', True) for q in (-1, 1)]
        ring(m, (0, -.72), (1, 0), arch(c, 2.86, 3.5, 3.5, n=16), arch(c, 3.5, 3.5, 3.5, n=16), 0, STONE, 'trim', .7); m.slab([(c - 1.95, -.70, 3.5), (c - 1.45, -.70, 3.5)] + [(x, -.70, z) for x, z in arch(c, 2.86, 3.5, 3.5, n=16)[3:-1]][::-1] + [(c + 1.45, -.70, 3.5), (c + 1.95, -.70, 3.5), (c, -.70, 5.75)], STONE, 'ashlar') if False else None
        m.wall((c - 1.95, -.70), (1, 0), [([(1.95 + (x - c), z) for x, z in arch(c, 2.86, 3.5, 3.52, n=14)], None, .7)], 3.9, 3.5, 5.15, STONE, 'ashlar', .7); m.slab([(c - 1.95, -.70, 5.15), (c + 1.95, -.70, 5.15), (c, -.70, 6.25)], STONE, 'ashlar'); m.gable(c - 1.95, c + 1.95, -.9, 0, 5.15, 1.1, STONE2, 'trim', .12, .16); [m.wall((c + q * 1.95, -.70 if q > 0 else 0), (0, q), [], .7, 3.5, 5.15, STONE, 'ashlar') for q in (-1, 1)]
    # ---- bare brick above
    rose = circle(0, 12.3, 1.35, 28); up = [(rose, (0x2a2d33, 'window', True), .7), (rect(-6.3, .75, 10.4, 11.6), (DARK, 'dark'), .35)]
    m.front(-9.2, 9.2, 8.6, 14.2, up, BRICK, 'brick', y=.45, reveal=(STONE2, 'trim')); ring(m, (0, .45), (1, 0), rose, circle(0, 12.3, 1.75, 28), .07, STONE, 'trim')
    for i in range(12): a = 2 * pi * i / 12; m.tube([(.22 * math.cos(a), .72, 12.3 + .22 * math.sin(a)), (1.3 * math.cos(a), .72, 12.3 + 1.3 * math.sin(a))], .045, STONE, 'trim', 6, caps=False)
    m.tube([(.25 * math.cos(2 * pi * i / 16), .70, 12.3 + .25 * math.sin(2 * pi * i / 16)) for i in range(16)], .06, STONE, 'trim', 6, close=True)
    m.slab([(-9.2, .45, 14.2), (9.2, .45, 14.2), (0, .45, 17.6)], BRICK, 'brick'); m.gable(-9.2, 9.2, .2, 3.1, 14.2, 3.4, TILE, eave=.35)
    for r in range(6):
        for i in range(-6, 7):
            x, z = i * 1.42 + (.3 if r % 2 else 0), 9.4 + r * 1.35
            if abs(x) < 8.8 and math.hypot(x, z - 12.3) > 2.1 and abs(x + 6.3) + abs(z - 11) > 1 and z < 14.2 + 3.4 * (1 - abs(x) / 9.2) - .5: m.slab([(x - .07, .44, z), (x + .07, .44, z), (x + .07, .44, z + .15), (x - .07, .44, z + .15)], DARK, 'dark')
    cross = [(-.18, 17.0), (.18, 17.0), (.18, 17.5), (.6, 17.5), (.6, 17.86), (.18, 17.86), (.18, 18.5), (-.18, 18.5), (-.18, 17.86), (-.6, 17.86), (-.6, 17.5), (-.18, 17.5)]
    m.front(-6.2, 6.2, 12, 17.0, [], BRICKD, 'brick', y=3.0); m.front(-3.0, 3.0, 17.0, 18.55, [([(x, z if z > 17.0 else 17.02) for x, z in cross], (0x9fb4c8, 'dark'), .3)], BRICKD, 'brick', y=3.0); [m.slab([(s * 6.2, 3.0, 17.0), (s * 3.0, 3.0, 17.0), (s * 3.0, 3.0, 18.55)][::-s], BRICKD, 'brick') for s in (-1, 1)]; m.slab([(-3.0, 3.0, 18.55), (3.0, 3.0, 18.55), (0, 3.0, 20.0)], BRICKD, 'brick')
    # ---- towers
    def tower(c, w, y0, y1, h, lan, spire):
        q = w / 2; m.box(c - q - .15, c + q + .15, y0 - .15, y1 + .15, 0, .8, STONE2, 'ashlar'); m.box(c - q, c + q, y0, y1, .8, h, STONE, 'ashlar')
        for z in (h * .30, h * .55, h * .79): m.box(c - q - .12, c + q + .12, y0 - .12, y1 + .12, z, z + .22, STONE2, 'trim', True)
        for x in (c - q, c + q - .55): m.box(x - .001, x + .551, y0 - .1, y0, .8, h, STONE, 'ashlar')
        for z in (h * .42, h * .67): m.slab([(c - .16, y0 - .01, z), (c + .16, y0 - .01, z), (c + .16, y0 - .01, z + 1.1), (c - .16, y0 - .01, z + 1.1)], DARK, 'dark')
        for a, o, u in (((c - q), (c - q, y0), (1, 0)), (0, (c + q, y0), (0, 1)), (0, (c - q, y1), (0, -1))):
            L = w if u[0] else y1 - y0; n = max(3, int(L / .8))
            for i in range(n): s = L * (i + .5) / n; ring(m, o, u, arch(s, L / n * .62, h - 1.3, h - .85, n=8), arch(s, L / n, h - 1.3, h - .85, n=8), .12, STONE, 'trim', .12)
        m.box(c - q - .28, c + q + .28, y0 - .28, y1 + .28, h - .35, h, STONE2, 'trim', True); cy = (y0 + y1) / 2; r = min(w, y1 - y0) * .37; m.box(c - q, c + q, y0, y1, h, h + .25, STONE2, 'trim'); z = h + .25
        m.cyl(c, cy, z, z + .5, r + .18, STONE, 'ashlar', 24); m.cyl(c, cy, z + .5, z + lan, r * .72, DARK, 'dark', 20, cap=False); n = 12
        for i in range(n):
            a = 2 * pi * i / n; m.colonnette(c + r * math.cos(a), cy + r * math.sin(a), z + .5, z + lan - .55, .10, STONE, seg=7); b = 2 * pi * (i + 1) / n
            p, q_ = Vector((c + r * math.cos(a), cy + r * math.sin(a), 0)), Vector((c + r * math.cos(b), cy + r * math.sin(b), 0)); L = (q_ - p).length; u = (q_ - p) / L; o = arch(L / 2, L * .66, z + lan - .55, z + lan - .5, n=8); m.wall((p.x, p.y), (u.x, u.y), [([(s, t + (.01 if t <= z + lan - .55 else 0)) for s, t in o], None, .15)], L, z + lan - .55, z + lan + .15, STONE, 'trim', .15)
        m.lathe([(r + .26, z + lan + .1), (r + .30, z + lan + .32), (r + .05, z + lan + .4)], 24, STONE2, 'trim', (c, cy, 0)); m.lathe([(r + .16, z + lan + .38), (r * .62, z + lan + .38 + spire * .42), (.05, z + lan + .38 + spire)], 24, BRICK, 'brick', (c, cy, 0)); m.sphere((c, cy, z + lan + .45 + spire), .16, STONE2, 'trim', 8, 6); m.tube([(c, cy, z + lan + .5 + spire), (c, cy, z + lan + 1.7 + spire)], .03, IRON, 'dark', 5); m.tube([(c - .3, cy, z + lan + 1.3 + spire), (c + .3, cy, z + lan + 1.3 + spire)], .03, IRON, 'dark', 5)
    tower(-11.75, 5.1, -2.6, 2.6, 15.8, 2.6, 3.0); tower(11.45, 4.7, -2.4, 3.2, 18.6, 3.2, 4.4)
    # ---- body: aisles, nave, flank with buttresses
    n0, n1, yb = -13.9, 13.9, 34.5
    south = [(arch(-0, .9, 5.0, 7.2), None)]; bays = 6; L = yb - 3
    m.wall((n1, 3.0), (0, 1), [(arch((i + .5) * L / bays, 1.0, 4.6, 6.9), (0x4a4844, 'window', True), .45) for i in range(bays)], L, 0, 9.6, STONE, 'ashlar', reveal=(STONE2, 'trim'))
    m.wall((n0, 46.0 - 3.5), (0, -1), [(arch((i + .5) * 39 / 7, 1.0, 4.6, 6.9), (0x4a4844, 'window', True), .45) for i in range(7)], 39.5, 0, 9.6, BRICK, 'brick', reveal=(STONE2, 'trim'))
    for i in range(bays + 1):
        y = 3.0 + L * i / bays; m.box(n1, n1 + .75, y - .45, y + .45, 0, 7.6, STONE, 'ashlar'); m.slab([(n1 + .75, y - .45, 7.6), (n1 + .75, y + .45, 7.6), (n1, y + .45, 8.9), (n1, y - .45, 8.9)], STONE2, 'trim'); m.box(n1 - .3, n1 + .3, y - .3, y + .3, 9.6, 11.2, STONE, 'ashlar'); m.prism([(n1 - .42, y - .42), (n1 + .42, y - .42), (n1 + .42, y + .42), (n1 - .42, y + .42)], 11.2, 12.9, STONE2, 'trim', scale=.05)
        if i < bays:
            for k in range(7): s = y + (k + .5) * L / bays / 7; m.box(n1, n1 + .16, s - .1, s + .1, 8.7, 9.1, STONE2, 'trim', True)
    m.box(n1 - .05, n1 + .28, 3, yb, 9.1, 9.6, STONE2, 'trim', True); m.box(n0 - .28, n0 + .05, 3, 42.5, 9.1, 9.6, BRICKD, 'brick', True)
    for a, b, h0, h1, y0, y1 in ((n1 + .45, 6.2, 9.62, 12.2, 3.0, yb), (n0 - .45, -6.2, 9.62, 12.2, 3.0, 42.5)):
        Q = [(a, y0, h0), (a, y1, h0), (b, y1, h1), (b, y0, h1)]; m.slab(Q if a > 0 else Q[::-1], TILE, 'coppi')
    for s in (-1, 1): m.wall((s * 6.2, 3.0 if s > 0 else 43.0), (0, s), [(arch((i + .5) * 40 / 8, .8, 12.9, 14.6), (0x4a4844, 'window', True), .35) for i in range(8)], 40, 12, 16.4, BRICK, 'brick', reveal=(STONE2, 'trim')); m.box(min(s * 6.2, s * 6.45), max(s * 6.2, s * 6.45), 3, 43, 16.0, 16.4, BRICKD, 'brick', True)
    m.gable(-6.2, 6.2, 3.05, 43.2, 16.4, 3.4, TILE, eave=.5)
    m.wall((n1, yb), (-1, 0), [(arch(3.8, 1.0, 4.2, 6.4), (0x4a4844, 'window', True), .4)], 8.0, 0, 9.6, BRICK, 'brick'); m.slab([(n1, yb, 9.6), (6.0, yb, 9.6), (6.0, yb, 12.2)][::1], BRICK, 'brick'); m.wall((-5.0, 42.5), (-1, 0), [], 8.9, 0, 9.6, BRICK, 'brick'); m.slab([(-6.2, 42.5, 9.6), (n0, 42.5, 9.6), (-6.2, 42.5, 12.2)], BRICK, 'brick'); m.wall((6.2, yb), (0, 1), [], 8.5, 0, 12.2, BRICK, 'brick')
    # ---- east end: brick gable over the great stone apse
    m.front(-6.2, 6.2, 0, 1, [], BRICK, 'brick', y=100) if False else None
    m.wall((6.2, 43.0), (-1, 0), [(circle(6.2, 14.3, .75, 20), (0x3a3c40, 'window', True), .5)], 12.4, 0, 16.4, BRICK, 'brick', reveal=(STONE, 'trim')); m.slab([(6.2, 43.0, 16.4), (-6.2, 43.0, 16.4), (0, 43.0, 19.8)], BRICK, 'brick')
    r, cy, H = 5.3, 43.0, 11.2; seg = 40
    m.lathe([(r + .25, 0), (r + .25, .7), (r + .05, .85), (r, .9), (r, 8.1), (r + .22, 8.2), (r + .22, 8.45), (r - .02, 8.5)], seg, STONE, 'ashlar', (0, cy, 0), a0=0, a1=pi, smooth=False, m=2.4); m.lathe([(r - .55, 8.5), (r - .55, 10.3)], 24, 0x4c4438, 'plaster', (0, cy, 0), a0=0, a1=pi); m.lathe([(r - .55, 8.5), (r, 8.5)][::1], 24, STONE2, 'trim', (0, cy, 0), a0=0, a1=pi)
    n = 9
    for i in range(n + 1):
        a = pi * i / n; ca, sa = math.cos(a), math.sin(a); m.lathe([(.24, .85), (.17, 1.1), (.15, 6.3), (.2, 6.35), (.30, 6.75)], 10, STONE, 'trim', ((r + .06) * ca, cy + (r + .06) * sa, 0))
        if i < n:
            b = pi * (i + 1) / n; p = Vector(((r + .02) * ca, cy + (r + .02) * sa, 0)); q = Vector(((r + .02) * math.cos(b), cy + (r + .02) * math.sin(b), 0)); LL = (q - p).length; u = (q - p) / LL; u2 = (u.x, u.y)
            ring(m, (p.x, p.y), u2, arch(LL / 2, LL - .42, 6.6, 6.75, n=12), arch(LL / 2, LL - .02, 6.6, 6.75, n=12), .20, STONE2, 'trim', .2)
            if i in (2, 4, 6): m.slab([(p.x + u.x * s + u.y * .13, p.y + u.y * s - u.x * .13, z) for s, z in arch(LL / 2, .55, 3.2, 5.0, n=8)], 0x2c2b2b, 'window'); ring(m, (p.x, p.y), u2, arch(LL / 2, .55, 3.2, 5.0, n=8), arch(LL / 2, .85, 3.1, 5.0, n=8), .16, STONE2, 'trim', .05)
    n = 30
    for i in range(n + 1):
        a = pi * i / n; m.colonnette((r - .1) * math.cos(a), cy + (r - .1) * math.sin(a), 8.5, 9.75, .065, 0xc3b79c, seg=6)
        if i < n: b = pi * (i + 1) / n; p = Vector(((r - .06) * math.cos(a), cy + (r - .06) * math.sin(a), 0)); q = Vector(((r - .06) * math.cos(b), cy + (r - .06) * math.sin(b), 0)); LL = (q - p).length; u = (q - p) / LL; m.wall((p.x, p.y), (u.x, u.y), [([(s, t + (.01 if t <= 9.75 else 0)) for s, t in arch(LL / 2, LL * .7, 9.75, 9.8, n=6)], None, .12)], LL, 9.75, 10.35, STONE, 'trim', .12)
    m.lathe([(r - .1, 10.3), (r + .3, 10.45), (r + .34, 10.8), (r + .1, 10.85)], seg, STONE2, 'trim', (0, cy, 0), a0=0, a1=pi); m.lathe([(r + .55, 10.8), (.05, 13.6)], 20, TILE, 'coppi', (0, cy, 0), a0=0, a1=pi, smooth=False)
    # ---- bell tower, by the apse
    c, y0, w, d = 9.4, 34.6, 5.0, 6.2; m.box(c - w / 2, c + w / 2, y0, y0 + d, 0, 19.5, BRICK, 'brick')
    for z in (5.2, 10.2, 15.2, 19.2): m.box(c - w / 2 - .12, c + w / 2 + .12, y0 - .12, y0 + d + .12, z, z + .3, BRICKD, 'brick', True)
    for o, u, L in (((c - w / 2, y0), (1, 0), w), ((c + w / 2, y0), (0, 1), d), ((c + w / 2, y0 + d), (-1, 0), w), ((c - w / 2, y0 + d), (0, -1), d)):
        m.wall(o, u, [(arch(L * k, 1.15, 20.2, 21.9), (DARK, 'dark'), .8) for k in (.3, .7)], L, 19.5, 23.4, BRICK, 'brick', reveal=(BRICKD, 'brick')); [m.slab([(o[0] + u[0] * s + u[1] * .02, o[1] + u[1] * s - u[0] * .02, z) for s, z in arch(L / 2, .5, zz, zz + 1.1, n=6)], DARK, 'dark') for zz in (7.2, 12.2)]
        m.colonnette(o[0] + u[0] * L / 2 - u[1] * .12, o[1] + u[1] * L / 2 + u[0] * .12, 20.2, 21.9, .12)
    m.box(c - w / 2 - .3, c + w / 2 + .3, y0 - .3, y0 + d + .3, 23.4, 23.8, STONE2, 'trim', True); m.prism([(c - w / 2 - .1, y0 - .1), (c + w / 2 + .1, y0 - .1), (c + w / 2 + .1, y0 + d + .1), (c - w / 2 - .1, y0 + d + .1)], 23.8, 27.0, TILE, 'coppi', scale=.03)
    return m, dict(x=-268, z=3, r=34)

def porta():
    m = Part('porta').place(-307.9, 43.4, math.atan2(2.8, 7.6)); W, D, H = 8.1, 6.5, 12.6; b = .28   # battered walls: wider at the foot
    B2, T2 = 0xb58063, 0xa9745a; g = 3.9; o = arch(W / 2, g, 0, 3.1, .28, 12)
    def skin(yb, u, x0, wins, org):
        n = 6
        m.wall(org, u, [(arch(W / 2 + .0, g, 0, 3.1, .28, 12), None, .55)], W, 0, 7.2, B2, 'brick', .55); ring(m, org, u, arch(W / 2, g, 0, 3.1, .28, 12), arch(W / 2, g + .8, 0, 3.1, .28, 12), .05, BRICKD, 'brick', .05)
        m.wall(org, u, [(w, (DARK, 'window', True), .4) for w in wins], W, 7.2, H, B2, 'brick', .4)
    skin(0, (1, 0), 0, [arch(W / 2 + 1.2, .8, 8.4, 9.6)], (0, 0)); skin(D, (-1, 0), W, [rect(2.6, .7, 8.6, 9.8), rect(W - 2.6, .7, 8.6, 9.8)], (W, D))
    m.wall((W, 0), (0, 1), [(arch(D / 2, .6, 8.8, 9.7), (DARK, 'window', True), .3)], D, 0, H, B2, 'brick'); m.wall((0, D), (0, -1), [], D, 0, H, B2, 'brick')
    # sloping foot on the two flanks
    for y, f in ((0, 1), (D, -1)): q = [(-b, y, 0), (0, y, 0), (0, y, 6.6)]; m.slab(q[::f], B2, 'brick'); q = [(W, y, 0), (W + b, y, 0), (W, y, 6.6)]; m.slab(q[::f], B2, 'brick')
    m.slab([(W + b, 0, 0), (W + b, D, 0), (W, D, 6.6), (W, 0, 6.6)], B2, 'brick'); m.slab([(-b, D, 0), (-b, 0, 0), (0, 0, 6.6), (0, D, 6.6)], B2, 'brick')
    # vault through the tower
    ou = [(x, z) for x, z in arch(W / 2, g, 0, 3.1, .28, 12)]; n = len(ou); m.add([(x, .55, z) for x, z in ou] + [(x, D - .55, z) for x, z in ou], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(1, n)], 0x9c6248, 'brick'); ring(m, (0, .55), (1, 0), arch(W / 2, g, 0, 3.1, .28, 12), ou, 0, B2, 'brick') if False else None
    m.slab([(W / 2 - g / 2, .1, .004), (W / 2 + g / 2, .1, .004), (W / 2 + g / 2, D - .1, .004), (W / 2 - g / 2, D - .1, .004)], 0x8b8578, 'trim')
    # belfry of brick pillars and wide openings under a tiled hat
    m.box(-.16, W + .16, -.16, D + .16, H, H + .28, BRICKD, 'brick', True); z = H + .28; t = 2.5
    def pillars(org, u, L, k):
        w = .62; n = k + 1
        for i in range(n): s = (L - w) * i / k; p = (org[0] + u[0] * (s + w / 2), org[1] + u[1] * (s + w / 2)); nx, ny = u[1], -u[0]; c = (p[0] - nx * w / 2, p[1] - ny * w / 2); m.box(c[0] - w / 2, c[0] + w / 2, c[1] - w / 2, c[1] + w / 2, z, z + t, T2, 'brick')
        m.wall(org, u, [], L, z, z + .75, T2, 'brick')
    pillars((0, 0), (1, 0), W, 3); pillars((W, D), (-1, 0), W, 2); pillars((W, 0), (0, 1), D, 2); pillars((0, D), (0, -1), D, 2); m.box(.5, W - .5, .5, D - .5, z - .1, z, 0x5a5048, 'planks'); m.box(0, W, 0, D, z + t, z + t + .35, T2, 'brick'); m.slab([(0, 0, z + t - .01), (0, D, z + t - .01), (W, D, z + t - .01), (W, 0, z + t - .01)], 0x5a4030, 'planks')
    e = .75; zz = z + t + .30; C = [(-e, -e), (W + e, -e), (W + e, D + e), (-e, D + e)]; R = [(D / 2, D / 2), (W - D / 2, D / 2)]; hz = zz + 1.55
    m.slab([(*C[0], zz), (*C[1], zz), (*R[1], hz), (*R[0], hz)], TILE, 'coppi'); m.slab([(*C[2], zz), (*C[3], zz), (*R[0], hz), (*R[1], hz)], TILE, 'coppi'); m.slab([(*C[1], zz), (*C[2], zz), (*R[1], hz)], TILE, 'coppi'); m.slab([(*C[3], zz), (*C[0], zz), (*R[0], hz)], TILE, 'coppi'); m.slab([(x, y, zz - .02) for x, y in C[::-1]], 0x6a5038, 'planks'); m.box(-e, W + e, -e, D + e, zz - .1, zz, 0x5a3c2a, 'planks', True)
    m.box(W / 2 + 1.55 + .75, W / 2 + 1.55 + 1.55, -.10, 0, 5.4, 6.3, WHITE, 'trim', True)
    # footbridge over the Roman remains: rust-red steel, wooden boards
    m.xf = Matrix.Identity(4); pts = [(-306.4, 51.5), (-315.7, 69.1), (-318.6, 79.5)]; hw = 1.3; RUST = 0x7a3b28
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        d = Vector((bx - ax, by - ay)); L = d.length; d /= L; a = math.atan2(d.y, d.x); m.xf = Matrix.Translation((ax, ay, 0)) @ Matrix.Rotation(a, 4, 'Z'); m.box(-.3, L + .3, -hw + .075, hw - .075, -.09, .012, 0x7d6a55, 'planks', True)
        for s in (-1, 1):
            m.box(-.3, L + .3, s * hw - .06, s * hw + .06, -.42, .06, RUST, 'sheet', True); m.box(0, L, s * hw - .035, s * hw + .035, 1.04, 1.09, RUST, 'enamel', True); n = int(L / 1.5)
            for i in range(n + 1): x = L * i / n; m.box(x - .025, x + .025, s * hw - .03, s * hw + .03, .06, 1.04, RUST, 'enamel')
            for z in (.28, .52, .76): m.tube([(0, s * hw, z), (L, s * hw, z)], .009, RUST, 'enamel', 5)
        for i in range(int(L / 5)): x = 3 + i * 5; m.box(x - .25, x + .25, -hw * .8, hw * .8, -2.1, -.4, GREYST, 'trim')
    m.xf = Matrix.Identity(4)
    def ruin(x, y, w, d, h, a, col): m.xf = Matrix.Translation((x, y, -2.1)) @ Matrix.Rotation(a, 4, 'Z'); m.box(-w / 2, w / 2, -d / 2, d / 2, 0, h, col, 'ashlar'); m.xf = Matrix.Identity(4)
    a = math.atan2(17.6, -9.3); ruin(-313.5, 61.0, 1.6, 4.4, 1.5, a, 0xa89c86); ruin(-306.8, 62.5, 1.7, 4.2, 1.2, a, 0xa89c86); ruin(-311.6, 66.5, 1.5, 3.8, .8, a, 0x9d927d)
    V = [(0, k) for k in range(9)]; m.xf = Matrix.Translation((-308.6, 60.0, -2.1)) @ Matrix.Rotation(a, 4, 'Z'); o = arch(0, 3.4, 0, .3, n=12); O = arch(0, 4.6, 0, .3, n=12); m.wall((-2.3, -.9), (1, 0), [([(x + 2.3, z) for x, z in o], None, 1.8)], 4.6, 0, 2.25, 0xb0a48c, 'ashlar', 1.8); m.wall((2.3, .9), (-1, 0), [([(x + 2.3, z) for x, z in o], None, .1)], 4.6, 0, 2.25, 0xb0a48c, 'ashlar', .1); m.box(-2.3, 2.3, -.9, .9, 2.15, 2.26, 0x9d927d, 'ashlar'); m.xf = Matrix.Identity(4)
    return m, dict(x=-306, z=-50, r=22)

def comunale():
    A = (-10.7, -53.4); a = math.atan2(10.0, -24.5); m = Part('comunale').place(*A, a); L, D = 26.46, 40.0; x0, x1 = 3.7, 23.6; cw, c = x1 - x0, (x0 + x1) / 2; BR, TC = 0xb0745a, 0xc98f66
    n = 5; bw = cw / n; H0, H1, H = 6.0, 12.6, 14.6
    m.front(x0, x1, 0, H0, [(arch(x0 + bw * (i + .5), 3.1, 0, 2.7, .35, 10), None, .7) for i in range(n)], BR, 'brick', y=-.6, depth=.7); [ring(m, (0, -.6), (1, 0), arch(x0 + bw * (i + .5), 3.1, 0, 2.7, .35, 10), arch(x0 + bw * (i + .5), 3.8, 0, 2.7, .35, 10), .06, TC, 'trim', .06) for i in range(n)]
    m.front(x0, x1, 0, H0, [(rect(x0 + bw * (i + .5), 2.0, 0, 3.4), (WOODD if i == 2 else 0x8a8676, 'planks' if i == 2 else 'window', i != 2, 210), .3) for i in range(n)], 0xcdbb98, 'plaster', y=3.6); m.slab([(x0, 3.6, H0 - .4), (x1, 3.6, H0 - .4), (x1, .1, H0 - .4), (x0, .1, H0 - .4)][::1], 0xd9ccb0, 'plaster'); m.slab([(x0, -.6, .10), (x1, -.6, .10), (x1, 3.6, .10), (x0, 3.6, .10)], 0x9d988c, 'trim'); m.box(x0, x1, -.95, -.6, 0, .10, GREYST, 'trim')
    for x, d in ((x0, 1), (x1, -1)): m.wall((x, 3.6) if d > 0 else (x, .1), (0, -d), [], 3.5, 0, H0, 0xcdbb98, 'plaster') if False else m.box(x if d > 0 else x - .05, x + .05 if d > 0 else x, .1, 3.6, 0, H0, 0xcdbb98, 'plaster')
    for i in range(n + 1): x = x0 + bw * i; m.colonnette(min(max(x, x0 + .3), x1 - .3), -.68, 0, 2.7, .16, 0xb9b1a0)
    m.box(x0 - .1, x1 + .1, -.85, 0, H0, H0 + .3, TC, 'trim', True)
    m.front(x0, x1, H0 + .3, H1, [(arch(x0 + bw * (i + .5), 2.0, H0 + 1.5, H0 + 3.7, .3, 9), (0x8a857b, 'window', True, 120 + i), .35) for i in range(n)], BR, 'brick', y=-.6)
    for i in range(n):
        x = x0 + bw * (i + .5); ring(m, (0, -.6), (1, 0), arch(x, 2.0, H0 + 1.5, H0 + 3.7, .3, 9), arch(x, 2.7, H0 + 1.2, H0 + 3.7, .3, 9), .1, TC, 'trim', .1); m.colonnette(x, -.55, H0 + 1.5, H0 + 3.75, .07, WHITE); m.box(x - 1.4, x + 1.4, -.8, -.6, H0 + 1.25, H0 + 1.45, TC, 'trim', True)
    # balcony with a gabled door
    m.box(c - 2.3, c + 2.3, -1.9, -.6, H0 + .45, H0 + .7, STONE, 'trim', True); [m.box(c + s - .15, c + s + .15, -1.6, -.6, H0 - .1, H0 + .45, STONE, 'trim', True) for s in (-1.9, -.6, .6, 1.9)]
    for i in range(16): m.colonnette(c - 2.15 + i * 4.3 / 15, -1.8, H0 + .7, H0 + 1.55, .05, STONE, seg=6)
    m.box(c - 2.35, c + 2.35, -1.92, -1.68, H0 + 1.55, H0 + 1.7, STONE, 'trim', True); m.slab([(c - 1.7, -.72, H0 + 5.0), (c + 1.7, -.72, H0 + 5.0), (c, -.72, H0 + 6.4)], TC, 'trim'); m.tube([(c - .9, -1.8, H0 + 1.7), (c - .9, -3.2, H0 + 3.6)], .035, WHITE, 'enamel', 6)
    for k, col in enumerate((0x2f7a45, 0xece8de, 0xb5322c)): m.add([(c - .9, -3.15 + .42 * k - .0, H0 + 3.5 - .57 * k), (c - .9, -2.73 + .42 * k, H0 + 2.93 - .57 * k), (c - .86, -2.73 + .42 * k, H0 + 1.7 - .45 * k), (c - .94, -3.15 + .42 * k, H0 + 2.2 - .45 * k)], [(0, 1, 2, 3), (3, 2, 1, 0)], col, 'leather')
    def merlons(o, u, L_, z, d=.5):
        k = max(2, int(L_ / 1.5)); w = L_ / k; nx, ny = u[1], -u[0]
        for i in range(int(L_ / .55)): s = (i + .5) * L_ / int(L_ / .55); p = (o[0] + u[0] * s, o[1] + u[1] * s); m.box(p[0] - .11 - abs(nx) * .06, p[0] + .11 + abs(nx) * .06, p[1] - .11 - abs(ny) * .06, p[1] + .11 + abs(ny) * .06, z - 1.0, z - .5, TC, 'trim', True)
        for i in range(k):
            s = (i + .5) * w; hw = w * .32; Q = [(s - hw, z), (s + hw, z), (s + hw * 1.15, z + 1.25), (s + hw * .45, z + 1.22), (s, z + .8), (s - hw * .45, z + 1.22), (s - hw * 1.15, z + 1.25)]; P = lambda q, e: (o[0] + u[0] * q[0] - nx * e, o[1] + u[1] * q[0] - ny * e, q[1])
            m.add([P(q, 0) for q in Q] + [P(q, .4) for q in Q], [(0, 1, 2, 3, 4), (0, 4, 5, 6), (11, 10, 9, 8, 7), (13, 12, 11, 7)] + [(j, 7 + j, 7 + (j + 1) % 7, (j + 1) % 7) for j in range(7)], BR, 'brick')
    m.front(x0, x1, H1, H, [], BR, 'brick', y=-.85); m.box(x0, x1, -.85, -.6, H1, H1 + .2, TC, 'trim', True); merlons((x0, -.85), (1, 0), cw, H)
    # clock turret
    t = 3.4; m.box(c - t / 2, c + t / 2, -1.1, 1.6, H1, H + 4.0, BR, 'brick', True); m.box(c - t / 2 - .15, c + t / 2 + .15, -1.25, 1.75, H + 3.4, H + 3.7, TC, 'trim', True); face = circle(c, H + 1.9, 1.05, 28); m.slab([(x, -1.16, z) for x, z in face], WHITE, 'enamel'); ring(m, (0, -1.1), (1, 0), face, circle(c, H + 1.9, 1.25, 28), .12, TC, 'trim'); merlons((c - t / 2, -1.1), (1, 0), t, H + 4.0)
    for i in range(12): a_ = pi * i / 6; m.box(c + .86 * math.sin(a_) - .035, c + .86 * math.sin(a_) + .035, -1.19, -1.165, H + 1.9 + .86 * math.cos(a_) - .07, H + 1.9 + .86 * math.cos(a_) + .07, DARK, 'dark', True)
    for a_, l, w in ((-.95, .5, .05), (.9, .78, .035)): m.tube([(c, -1.2, H + 1.9), (c + l * math.sin(a_), -1.2, H + 1.9 + l * math.cos(a_))], w, DARK, 'dark', 5)
    m.tube([(c - .9, .2, H + 5.2), (c - .9, .2, H + 7.2), (c + .9, .2, H + 7.2), (c + .9, .2, H + 5.2)], .05, IRON, 'dark', 6); m.lathe([(.45, H + 5.7), (.36, H + 5.95), (.24, H + 6.6), (.05, H + 6.85)], 14, 0x6d5a35, 'chrome', (c, .2, 0))
    # corner turrets and plain wings
    for x, w, h in ((x0 - 3.6, 3.6, 17.0), (x1, 2.8, 15.2)):
        m.box(x, x + w, -.6, 3.2, 0, h, BR, 'brick'); merlons((x, -.6), (1, 0), w, h); merlons((x + w, -.6), (0, 1), 3.8, h); merlons((x, 3.2), (0, -1), 3.8, h); [m.slab([(s, -.62, z) for s, z in arch(x + w / 2, .8, zz, zz + 1.4, .3, 8)], 0x4a4844, 'window') for zz in (3, 7.6, 11.4)]; [ring(m, (0, -.6), (1, 0), arch(x + w / 2, .8, zz, zz + 1.4, .3, 8), arch(x + w / 2, 1.2, zz - .15, zz + 1.4, .3, 8), .08, TC, 'trim') for zz in (3, 7.6, 11.4)]
    # the block behind, round its courtyard: plain plastered brick
    def flank(o, u, w): k = int(w / 3.6); m.wall(o, u, [(rect((i + .5) * w / k, 1.15, z, z + 1.8), (0x8a857b, 'window', True, 30 + (i * 53) % 210 if i % 3 == 0 else 0), .22) for i in range(k) for z in (1.4, 6.6)], w, 0, 11.4, 0xc99a72, 'plaster', reveal=(TC, 'trim'))
    flank((L, 3.0), (0, 1), D - 3); flank((0, D), (0, -1), D - 3); flank((L, D), (-1, 0), L)
    for o, w in (((L, 3.0), D - 3),): m.box(L, L + .14, 3, D, 5.5, 5.75, TC, 'trim', True); m.box(-.14, 0, 3, D, 5.5, 5.75, TC, 'trim', True); m.box(L, L + .25, 3, D, 11.05, 11.4, TC, 'trim', True); m.box(-.25, 0, 3, D, 11.05, 11.4, TC, 'trim', True)
    m.gable(0, L, 3.4, D, 11.4, 3.6, TILE, eave=.45); m.slab([(L, D, 11.4), (0, D, 11.4), (L / 2, D, 15.0)], 0xc99a72, 'plaster'); m.front(x0, x1, 11.4, H, [], BR, 'brick', y=3.3); m.wall((x1, 3.4), (-1, 0), [], cw, 11.0, H, BR, 'brick'); m.slab([(x0, -.5, H - .25), (x1, -.5, H - .25), (x1, 3.4, H - .25), (x0, 3.4, H - .25)], TILE, 'sheet')
    # the obelisk in the square
    m.xf = Matrix.Translation((-13.5, -32.7, 0)) @ Matrix.Rotation(a, 4, 'Z'); G = 0xa39f98
    for i, q in enumerate((2.6, 2.1, 1.65)): m.box(-q, q, -q, q, i * .22, (i + 1) * .22, G, 'trim')
    m.box(-1.05, 1.05, -1.05, 1.05, .66, 2.5, G, 'ashlar'); m.box(-1.2, 1.2, -1.2, 1.2, 2.5, 2.75, G, 'trim', True); s = .62; m.prism([(-s, -s), (s, -s), (s, s), (-s, s)], 2.75, 10.2, 0xb0aaa0, 'trim', scale=.62); m.prism([(-s * .62, -s * .62), (s * .62, -s * .62), (s * .62, s * .62), (-s * .62, s * .62)], 10.2, 10.9, 0xb0aaa0, 'trim', scale=.03)
    return m, dict(x=-30, z=62, r=36)

def teatro():
    A, B = (-79.9, -92.7), (-67.9, -77.6); a = math.atan2(B[1] - A[1], B[0] - A[0]); m = Part('teatro').place(*A, a); W = 19.3; c = W / 2; OR, GR = 0xd09a5e, 0xb3aea2; cw = 14.6; H = 13.0
    m.front(0, W, 0, 5.2, [(arch(c + i * 3.3, 2.0, .25, 3.1, n=12), (0x6b4a34, 'window', True, 235), .4) for i in (-1, 0, 1)] + [(rect(c + s * 7.4, 1.1, 1.3, 3.3), (0x8a857b, 'window', True), .25) for s in (-1, 1)], GR, 'ashlar'); [ring(m, (0, 0), (1, 0), arch(c + i * 3.3, 2.0, .25, 3.1, n=12), arch(c + i * 3.3, 2.5, .25, 3.1, n=12), .06, CREAM, 'trim', .06) for i in (-1, 0, 1)]
    for z in (.9, 1.7, 2.5, 3.3, 4.1, 4.75): m.box(0, W, -.02, 0, z, z + .04, 0x8b867b, 'dark', True)
    m.box(c - 5.6, c + 5.6, -1.4, 0, 0, .14, GREYST, 'trim'); m.box(c - 5.2, c + 5.2, -1.0, 0, .14, .28, GREYST, 'trim'); m.box(-.1, W + .1, -.28, 0, 5.2, 5.5, CREAM, 'trim', True)
    X = [c + i * 3.0 for i in (-2, -1, 0, 1, 2)]; m.front(0, W, 5.5, H - 1.0, [(rect(x, 1.35, 6.5, 9.2), (0x9b9589, 'window', True, 90 + int(x * 7) % 60), .3) for x in X], OR, 'plaster')
    for x in X:
        for s in (-1, 1): m.box(x + s * .85 - .14, x + s * .85 + .14, -.1, 0, 6.4, 9.3, CREAM, 'trim', True)
        m.box(x - 1.1, x + 1.1, -.2, 0, 9.3, 9.55, CREAM, 'trim', True); ring(m, (0, 0), (1, 0), arch(x, 1.5, 9.55, 9.56, n=12), arch(x, 2.2, 9.55, 9.56, n=12), .16, CREAM, 'trim', .12); m.slab([(s, -.05, z) for s, z in arch(x, 1.5, 9.55, 9.56, n=12)], 0xcdbb95, 'trim'); m.box(x - 1.0, x + 1.0, -.45, 0, 5.75, 5.9, CREAM, 'trim', True); m.box(x - 1.0, x + 1.0, -.45, -.33, 6.5, 6.6, CREAM, 'trim', True); [m.colonnette(x - .85 + j * .34, -.39, 5.9, 6.5, .055, CREAM, seg=6) for j in range(6)]
    for x in (0, W - .7): m.box(x, x + .7, -.08, 0, 5.5, H - 1, CREAM, 'trim', True)
    m.box(-.05, W + .05, -.15, 0, H - 1.0, H - .5, CREAM, 'trim', True); m.box(-.3, W + .3, -.5, 0, H - .5, H, CREAM, 'trim', True); [m.box(.2 + i * .5, .42 + i * .5, -.4, -.1, H - .68, H - .5, CREAM, 'trim', True) for i in range(38)]
    p0, p1 = c - cw / 2, c + cw / 2; m.slab([(p0, -.12, H), (p1, -.12, H), (c, -.12, H + 3.0)], OR, 'plaster')
    for s in (-1, 1):
        P = [(c + s * cw / 2 + s * .4, -.5, H), (c, -.5, H + 3.25), (c, -.5, H + 3.6), (c + s * cw / 2 + s * .4, -.5, H + .35)]; m.slab(P if s < 0 else P[::-1], CREAM, 'trim'); Q = [(c + s * cw / 2 + s * .4, -.5, H + .35), (c, -.5, H + 3.6), (c, .4, H + 3.6), (c + s * cw / 2 + s * .4, .4, H + .35)]; m.slab(Q if s < 0 else Q[::-1], CREAM, 'trim'); Q = [(c + s * cw / 2 + s * .4, -.5, H), (c, -.5, H + 3.25), (c, -.1, H + 3.25), (c + s * cw / 2 + s * .4, -.1, H)]; m.slab(Q[::-1] if s < 0 else Q, CREAM, 'trim')
    V, F = solid([((0, 0, .9), (0, 0, 1.5), .5, .42), ((-1.2, 0, .5), (-.4, 0, .9), .22, .3), ((1.2, 0, .5), (.4, 0, .9), .22, .3), ((-2.4, 0, .35), (-1.2, 0, .55), .14, .24), ((2.4, 0, .35), (1.2, 0, .55), .14, .24), ((0, 0, 1.7), (0, 0, 2.0), .2, .12)], .07, 900, 2); m.add([(c + v.x * 1.15, -.1 + v.y * .35, H + v.z * .95) for v in V], F, CREAM, 'trim', smooth=True)
    V, F = solid([((-.35, 0, .5), (.35, 0, .5), .3, .3), ((0, 0, .1), (0, 0, .9), .34, .3), ((-.7, 0, .4), (-.3, 0, .8), .14, .16), ((.7, 0, .4), (.3, 0, .8), .14, .16)], .05, 700, 2); m.add([(c + v.x, -.1 + v.y * .4, 10.9 + v.z * .9) for v in V], F, CREAM, 'trim', smooth=True)
    # the rest of the building, back to the far side
    Rw = Matrix(m.xf); loc = lambda x, z: tuple((Rw.inverted() @ Vector((x, -z, 0))).to_2d()); pts = [loc(*q) for q in ((-79.9, 92.7), (-91.8, 84.4), (-116.7, 65.5), (-116, 64.3), (-120.3, 61.8), (-116, 55.5), (-112.1, 58.3), (-106.7, 51.6), (-67.9, 77.6))]
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        d = Vector((p[0] - q[0], p[1] - q[1])); L = d.length; d /= L; h = 9.0 if 2 <= i <= 5 else H; k = int(L / 4.2); m.wall(q, (d.x, d.y), [(rect((j + .5) * L / k, 1.1, z, z + 1.7), (0x8a857b, 'window', True, (j * 37) % 200 if j % 3 == 0 else 0), .2) for j in range(k) for z in ((1.4, 5.2) if h < 10 else (1.4, 5.6, 9.4))] if L > 6 else [], L, 0, h, OR, 'plaster', reveal=(CREAM, 'trim'))
    x0, x1, y1 = -.4, W + .4, 47.5; q = [pts[1], pts[2], pts[7]]; ym = 46.0; r = 3.4; ed = lambda t: None
    m.gable(0, W - .6, 0.4, 31, H, r, TILE, eave=.3); m.gable(1.2, W - 1.2, 31, 46.4, H, r * .86, TILE, eave=.3); [m.slab([(p[0], p[1], 9.0) for p in (pts[2], pts[3], pts[4], pts[5], pts[6], pts[7])][::1], TILE, 'coppi')]
    m.wall((W - 1.2, 46.4), (-1, 0), [], W - 2.4, 8.8, H, OR, 'plaster'); m.slab([(W - 1.2, 46.4, H), (1.2, 46.4, H), (c, 46.4, H + r * .86)], OR, 'plaster')
    return m, dict(x=-92, z=74, r=34)

def stazione():
    A, B = (139.8, 131.6), (206.4, 106.5); a = math.atan2(B[1] - A[1], B[0] - A[0]); m = Part('stazione').place(*A, a); L = 71.2; YE, GR = 0xe0c070, 0xb9b4a8; D = 11.5; c0, c1 = 24.6, 47.2; c = (c0 + c1) / 2
    def block(x0, x1, y, H, central):
        n = 5 if central else int((x1 - x0) / 4.0); bw = (x1 - x0) / n; hol = []; up = []
        for i in range(n):
            x = x0 + bw * (i + .5); big = central and 1 <= i <= 3; hol.append((arch(x, 2.6 if big else 1.6, 0 if big else (0 if i % 2 else .9), 3.0 if big else 2.7, n=12), (0x7d8078, 'window' if big or i % 2 else 'window', True, 200 + i * 9), .35)); up.append((rect(x, 1.3, 6.4, 8.7), (0x8f8a7e, 'window', True, 30 + i * 41 if i % 2 else 0), .22))
        m.front(x0, x1, 0, 5.2, hol, GR, 'ashlar', y=y); m.box(x0, x1, y - .2, y, 5.2, 5.5, GR, 'trim', True); m.front(x0, x1, 5.5, H, up, YE, 'plaster', y=y)
        for i in range(n):
            x = x0 + bw * (i + .5); w = 1.3; ring(m, (0, y), (1, 0), rect(x, w, 6.4, 8.7), rect(x, w + .5, 6.15, 8.95), .07, GR, 'trim'); m.box(x - 1.0, x + 1.0, y - .22, y, 8.95, 9.12, GR, 'trim', True); m.box(x - .9, x + .9, y - .2, y, 6.02, 6.18, GR, 'trim', True); big = central and 1 <= i <= 3; ring(m, (0, y), (1, 0), arch(x, 2.6 if big else 1.6, 0, 3.0 if big else 2.7, n=12), arch(x, 3.1 if big else 2.1, 0, 3.0 if big else 2.7, n=12), .06, WHITE, 'trim', .06)
        for i in range(n + 1): x = min(max(x0 + bw * i, x0 + .3), x1 - .3); m.box(x - .3, x + .3, y - .09, y, 5.5, H - .5, GR, 'trim', True)
        m.box(x0 - .1, x1 + .1, y - .25, y, H - .5, H - .15, GR, 'trim', True); m.box(x0 - .3, x1 + .3, y - .5, y, H - .15, H + .1, WHITE, 'trim', True)
        m.slope(x0 - .3, x1 + .3, y - .5, H + .1, (y + D) / 2, H + 2.0); m.slope(x0 - .3, x1 + .3, D + .5, H + .1, (y + D) / 2, H + 2.0); m.wall((x1, D), (-1, 0), [(arch((i + .5) * (x1 - x0) / n, 1.8, 0, 2.7, n=10), (0x7d8078, 'window', True, 210 + i), .3) for i in range(n)] + [(rect((i + .5) * (x1 - x0) / n, 1.2, 6.4, 8.5), (0x8f8a7e, 'window', True), .2) for i in range(n)], x1 - x0, 0, H, YE, 'plaster')
        for x, u in ((x1, 1), (x0, -1)): m.wall((x, y if u > 0 else D), (0, u), [], D - y, 0, H, YE, 'plaster'); s = [(x, y, H), (x, D, H), (x, (y + D) / 2, H + 1.95)]; m.slab(s if u > 0 else s[::-1], YE, 'plaster')
    block(0, c0, 0, 10.8, False); block(c1, L, 0, 10.8, False); block(c0, c1, -1.4, 12.2, True)
    m.box(c - 2.4, c + 2.4, -1.7, -.9, 12.2, 15.0, YE, 'plaster'); m.box(c - 2.7, c + 2.7, -1.95, -.7, 15.0, 15.3, WHITE, 'trim', True); m.slab([(c - 2.7, -1.75, 15.3), (c + 2.7, -1.75, 15.3), (c, -1.75, 16.4)], YE, 'plaster'); m.gable(c - 2.7, c + 2.7, -1.95, -.7, 15.3, 1.1, WHITE, 'trim', .1); f = circle(c, 13.6, .95, 28); m.slab([(x, -1.76, z) for x, z in f], WHITE, 'enamel'); ring(m, (0, -1.7), (1, 0), f, circle(c, 13.6, 1.15, 28), .12, GR, 'trim')
    for i in range(12): q = pi * i / 6; m.box(c + .78 * math.sin(q) - .03, c + .78 * math.sin(q) + .03, -1.79, -1.765, 13.6 + .78 * math.cos(q) - .06, 13.6 + .78 * math.cos(q) + .06, DARK, 'dark', True)
    for q, l, w in ((-1.9, .45, .045), (.6, .7, .03)): m.tube([(c, -1.8, 13.6), (c + l * math.sin(q), -1.8, 13.6 + l * math.cos(q))], w, DARK, 'dark', 5)
    # iron canopies over the platforms
    for y0, y1 in ((D + .4, D + 5.2), (D + 13.6, D + 18.0)):
        ym = (y0 + y1) / 2; col = 0x4d5a52
        for i in range(12):
            x = 3 + i * 5.9; yy = y1 - .9 if y0 < D + 1 else ym; m.cyl(x, yy, 0, 3.7, .085, col, 'enamel', 8, cap=False); m.lathe([(.16, 0), (.16, .5), (.10, .62)], 8, col, 'enamel', (x, yy, 0)); [m.tube([(x, yy, 2.9), (x, yy + s * .55, 3.5), (x, yy + s * 1.3, 3.72)], .03, col, 'enamel', 5) for s in (-1, 1)]
        m.box(0, L, y0, y1, 3.75, 3.87, 0x7d8580, 'sheet', True); [m.box(0, L, y - .04, y + .04, 3.55, 3.9, col, 'enamel', True) for y in (y0, y1)]; m.box(-14, L + 14, y0 - (.4 if y0 < D + 1 else 0), y1 + .6, 0, .32, 0xa49f94, 'trim')
    return m, dict(x=175, z=-126, r=46)

ALL = dict(duomo=duomo, porta=porta, comunale=comunale, teatro=teatro, stazione=stazione)
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(ALL)
    for k in want or ALL: mesh, ex = ALL[k](); save(k, [finish(mesh, split=3.2 if k != 'stazione' else 4.5, rays=22, reach=5.0, ground=k != 'porta', slip=.42, floor=.34)], ex)
