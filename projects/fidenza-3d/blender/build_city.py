"""
Fidenza 3D — the city rebuilt in Blender as a clean architectural model.

Interactive (Blender open, e.g. through the MCP add-on):
    exec(open(path).read(), {'__file__': path})
Headless:
    blender -b --factory-startup --python projects/fidenza-3d/blender/build_city.py

Reads data/fidenza-city.json (scripts/build-data.mjs: OpenStreetMap ©
OpenStreetMap contributors, ODbL; in the centre building heights and street
widths from the DBTR © Regione Emilia-Romagna, CC BY 4.0) and writes:
    blender/fidenza.blend              the scene (not tracked)
    blender/fidenza.raw.glb            the centre, with every place of interest
    blender/fidenza-periferia.raw.glb  the outskirts, loaded after the centre
Both are packed by scripts/pack.mjs.

Data units are metres; x grows east, z grows south. Blender: X east, Y north,
Z up. Every surface carries its colour in a colour attribute, so the whole
city uses one material and a handful of draw calls.
"""
import bpy, bmesh, json, math, os
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
DATA = os.path.join(HERE, '..', 'data', 'fidenza-city.json')
with open(DATA, encoding='utf-8') as f:
    D = json.load(f)

TILE = 500.0          # buildings are grouped in tiles so the viewer can cull them
HAND_MADE = {'duomo', 'porta', 'teatro'}   # modelled by hand below
CORE = D['meta']['core']                   # Borgo's area: the first file the viewer loads


def zone(x, z):
    """'' for the centre, '_periferia' for the outskirts (a separate file)."""
    inside = CORE['minX'] <= x <= CORE['maxX'] and CORE['minZ'] <= z <= CORE['maxZ']
    return '' if inside else '_periferia'


def first(flat):
    return flat[0], flat[1]


# ------------------------------------------------------------------ colours
def lin(hexstr):
    """A colour as written into the byte colour layer. bmesh takes those
    values as sRGB (Blender linearises them itself), so no conversion here."""
    h = hexstr.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def mix(a, b, t):
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(3)) + (1.0,)


def int_rgb(n):
    return lin('#%06x' % n)


WALLS = [lin(c) for c in ('#e6cf9f', '#dcae86', '#ecdcbc', '#c97c5d', '#e8c886', '#e4ddd0', '#d9b48f', '#efe3c8')]
BASE = lin('#8c8173')
INDUSTRIAL_WALL, INDUSTRIAL_ROOF = lin('#c9c6be'), lin('#a4a9ad')
COPPO = lin('#c0714c')
BRICK, BRICK_DARK, STONE, STONE_WARM = lin('#c78a6c'), lin('#a8684f'), lin('#ebe0cf'), lin('#dcc7a8')
DARK, CREAM, CREAM_DEEP = lin('#2b2420'), lin('#f1e6cc'), lin('#e2cfa6')
GROUND = lin('#c4cf9e')
ROAD = {  # heights 4 cm apart so overlapping kinds never fight for the same depth
    'service': ('#a3a49f', .30), 'residential': ('#94969a', .34), 'unclassified': ('#909296', .38),
    'tertiary': ('#888a8f', .42), 'secondary': ('#7f8288', .46), 'primary_link': ('#787b82', .50),
    'primary': ('#787b82', .50), 'living_street': ('#d3c4a9', .54), 'pedestrian': ('#dccdb0', .58),
    'footway': ('#cbbda3', .62), 'cycleway': ('#b98370', .66), 'path': ('#c9b892', .62), 'track': ('#bda77f', .28),
    'trunk': ('#72757c', .50), 'motorway': ('#6a6d75', .70), 'motorway_link': ('#6f727a', .68),
    'trunk_link': ('#787b82', .50), 'secondary_link': ('#7f8288', .46), 'tertiary_link': ('#888a8f', .42),
}
AREA = {
    'urban': ('#cfc8b6', .04), 'industrial': ('#c4bfb2', .07), 'farmland': ('#cdc583', .10),
    'forest': ('#6f9852', .12), 'park': ('#93c06d', .15), 'grass': ('#a2c97b', .18),
    'cemetery': ('#a5b48c', .21), 'school': ('#d9cfb6', .21), 'sport': ('#7fb466', .24),
    'parking': ('#a9a9a4', .27), 'platform': ('#b8b0a2', .95), 'scrub': ('#8fae66', .12),
    'water': ('#6aa7c7', .26), 'farmyard': ('#cdbf98', .09), 'commercial': ('#d4cbbb', .07),
}
AWNINGS = [lin(c) for c in ('#2f6f5e', '#a63d40', '#2c5d8a', '#d08c2d', '#6b4b8a', '#3e7d3a', '#b8573a')]
LEAVES = [lin(c) for c in ('#5f9446', '#6fa34f', '#4f8540', '#7aa957', '#5a8c3c')]
TRUNK = lin('#6b4f3a')
WATER = lin('#5c9cc0')
BALLAST = lin('#8a7e72')


def h32(s):
    v = 2166136261
    for ch in str(s):
        v = ((v ^ ord(ch)) * 16777619) & 0xffffffff
    return v


# ------------------------------------------------------------------ batches
class Batch:
    """A bmesh plus one colour per face."""

    def __init__(self, name):
        self.name, self.bm, self.cols = name, bmesh.new(), {}

    def face(self, pts, col, want=None):
        bm = self.bm
        vs = [bm.verts.new(p) for p in pts]
        try:
            f = bm.faces.new(vs)
        except ValueError:
            return None
        if want is not None:
            f.normal_update()
            if f.normal.dot(Vector(want)) < 0:
                f.normal_flip()
        self.cols[f] = col
        return f


BATCHES = {}


def batch(name):
    if name not in BATCHES:
        BATCHES[name] = Batch(name)
    return BATCHES[name]


def P(x, z, y=0.0):
    """Data (x east, z south) and height y to Blender coordinates."""
    return (x, -z, y)


def ring(flat):
    pts = [(flat[i], -flat[i + 1]) for i in range(0, len(flat), 2)]
    out = []
    for p in pts:
        if not out or (abs(p[0] - out[-1][0]) > 0.05 or abs(p[1] - out[-1][1]) > 0.05):
            out.append(p)
    if len(out) > 2 and abs(out[0][0] - out[-1][0]) < 0.05 and abs(out[0][1] - out[-1][1]) < 0.05:
        out.pop()
    area = sum(out[i][0] * out[(i + 1) % len(out)][1] - out[(i + 1) % len(out)][0] * out[i][1] for i in range(len(out))) / 2
    if area < 0:
        out.reverse()
    return out, abs(area)


def offset(pts, e):
    """Moves a counter-clockwise ring outward by e (mitred, clamped)."""
    n = len(pts)
    out = []
    for i in range(n):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
        n1 = Vector((b[1] - a[1], -(b[0] - a[0]))).normalized()
        n2 = Vector((c[1] - b[1], -(c[0] - b[0]))).normalized()
        m = n1 + n2
        if m.length < 1e-6:
            m = n1
        m.normalize()
        k = e / max(m.dot(n1), 0.45)
        out.append((b[0] + m.x * k, b[1] + m.y * k))
    return out


def walls(B, pts, z0, z1, col):
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        out = (b[1] - a[1], -(b[0] - a[0]), 0)
        B.face([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], col, out)


# ------------------------------------------------------------------ buildings
HIPPED = {'yes', 'house', 'apartments', 'terrace', 'residential', 'detached', 'semidetached_house',
          'school', 'kindergarten', 'church', 'fire_station', 'train_station'}


def building(b):
    pts, area = ring(b['poly'])
    if len(pts) < 3 or area < 6:
        return
    where = zone(b['x'], b['z'])
    size = TILE if not where else TILE * 2      # fewer, larger tiles in the outskirts: fewer draw calls
    tx, tz = math.floor(b['x'] / size), math.floor(b['z'] / size)
    B = batch('edifici_%d_%d%s' % (tx, tz, where))
    h = max(3.0, float(b['h']))
    kind = b['kind']
    industrial = kind in ('industrial', 'retail', 'roof', 'grandstand', 'garages', 'garage', 'shed', 'construction') \
        or (area > 2500 and kind == 'yes')
    church = kind == 'church' or b.get('landmark') in ('sanpietro', 'granmadre', 'santamaria', 'oratorio', 'santantonio')
    if industrial:
        wall, roof = INDUSTRIAL_WALL, INDUSTRIAL_ROOF
    elif church:
        wall, roof = BRICK, mix(COPPO, BRICK_DARK, .25)
    else:
        wall = WALLS[h32(b['id']) % len(WALLS)]
        roof = mix(COPPO, int_rgb(b.get('roof') or 0xc0714c), .3)
    if b.get('landmark') in ('comunale', 'stazione'):
        wall = CREAM_DEEP if b['landmark'] == 'stazione' else lin('#d99a6c')
    if kind == 'roof':          # canopies: a thin slab on stilts reads better than a block
        walls(B, pts, h - 0.6, h, wall)
        B.face([(x, y, h) for x, y in pts], roof, (0, 0, 1))
        return
    base = 0.9 if not industrial and h > 4 else 0
    if base:
        walls(B, pts, 0, base, BASE)
    walls(B, pts, base, h, wall)
    if industrial or kind not in HIPPED or area > 3000:
        B.face([(x, y, h) for x, y in pts], roof, (0, 0, 1))
        return
    # eaves: a soffit and a fascia, then a hipped roof raised from the top face
    e = 0.45
    eave = offset(pts, e)
    n = len(pts)
    for i in range(n):
        a, b2, c, d = pts[i], pts[(i + 1) % n], eave[(i + 1) % n], eave[i]
        B.face([(a[0], a[1], h), (d[0], d[1], h), (c[0], c[1], h), (b2[0], b2[1], h)], wall, (0, 0, -1))
    walls(B, eave, h, h + 0.22, mix(wall, BASE, .25))
    hipped_roof(B, eave, h + 0.22, area + perim_of(pts) * e, roof)


def perim_of(pts):
    return sum(math.dist(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts)))


def hipped_roof(B, pts, z, area, col):
    """Raises a hipped roof from a ring. Concave footprints can fold the inset
    over itself, so it is tried on a scratch mesh first and made gentler
    (or flat) until no face turns upside down."""
    perim = perim_of(pts)
    t0 = min(max(1.25 * area / perim, 0.6), 7.0)
    for t in (t0, t0 * 0.55, t0 * 0.3):
        tmp = bmesh.new()
        f = tmp.faces.new([tmp.verts.new((x, y, z)) for x, y in pts])
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
        res = bmesh.ops.inset_region(tmp, faces=[f], thickness=t, depth=t * 0.5, use_even_offset=True, use_boundary=True)
        faces = [f] + list(res['faces'])
        for g in faces:
            g.normal_update()
        ok = all(g.normal.z > 0.05 for g in faces) and f.calc_area() > 0.5
        if ok:
            for g in faces:
                B.face([tuple(v.co) for v in g.verts], col, tuple(g.normal))
            tmp.free()
            return
        tmp.free()
    B.face([(x, y, z) for x, y in pts], col, (0, 0, 1))


# ------------------------------------------------------------------ ribbons
def ribbon(B, flat, width, y, col):
    pts = [(flat[i], -flat[i + 1]) for i in range(0, len(flat), 2)]
    clean = []
    for p in pts:
        if not clean or math.dist(p, clean[-1]) > 0.2:
            clean.append(p)
    if len(clean) < 2:
        return
    hw = width / 2
    left, right = [], []
    for i, p in enumerate(clean):
        a = clean[max(i - 1, 0)]
        c = clean[min(i + 1, len(clean) - 1)]
        d = Vector((c[0] - a[0], c[1] - a[1]))
        if d.length < 1e-6:
            continue
        d.normalize()
        nrm = Vector((-d.y, d.x))
        k = hw
        if 0 < i < len(clean) - 1:
            d1 = Vector((p[0] - a[0], p[1] - a[1])).normalized()
            k = hw / max(Vector((-d1.y, d1.x)).dot(nrm), 0.5)
        left.append((p[0] + nrm.x * k, p[1] + nrm.y * k))
        right.append((p[0] - nrm.x * k, p[1] - nrm.y * k))
    for i in range(len(left) - 1):
        B.face([(right[i][0], right[i][1], y), (right[i + 1][0], right[i + 1][1], y),
                (left[i + 1][0], left[i + 1][1], y), (left[i][0], left[i][1], y)], col, (0, 0, 1))
    # round-ish caps hide the seams where streets meet
    for (p, q) in ((clean[0], clean[1]), (clean[-1], clean[-2])):
        ang = math.atan2(p[1] - q[1], p[0] - q[0])
        fan = [(p[0] + math.cos(ang + math.pi / 2 - math.pi * s / 6) * hw,
                p[1] + math.sin(ang + math.pi / 2 - math.pi * s / 6) * hw, y) for s in range(7)]
        B.face([(p[0], p[1], y)] + fan, col, (0, 0, 1))


def polygon(B, flat, y, col):
    pts, area = ring(flat)
    if len(pts) < 3 or area < 1:
        return
    tris = tessellate_polygon([[Vector((x, yy, y)) for x, yy in pts]])
    for t in tris:
        B.face([(pts[i][0], pts[i][1], y) for i in t], col, (0, 0, 1))


# ------------------------------------------------------------------ trees
def tree(B, t):
    x, y = t['x'], -t['z']
    h = max(4.0, min(float(t.get('h') or 8), 18.0))
    r = h * 0.32
    cy = h * 0.62
    leaf = LEAVES[h32('%.1f%.1f' % (x, y)) % len(LEAVES)]
    k = 0.35
    for i in range(4):  # trunk
        a0, a1 = i * math.pi / 2 + math.pi / 4, (i + 1) * math.pi / 2 + math.pi / 4
        p0, p1 = (x + math.cos(a0) * k, y + math.sin(a0) * k), (x + math.cos(a1) * k, y + math.sin(a1) * k)
        B.face([(p0[0], p0[1], 0), (p1[0], p1[1], 0), (p1[0], p1[1], cy), (p0[0], p0[1], cy)], TRUNK,
               (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 0))
    rot = (h32(x * 7 + y) % 100) / 100 * math.pi
    up, lo = [], []
    for i in range(5):
        a = rot + i * 2 * math.pi / 5
        up.append((x + math.cos(a) * r * .8, y + math.sin(a) * r * .8, cy + r * .45))
        a2 = a + math.pi / 5
        lo.append((x + math.cos(a2) * r, y + math.sin(a2) * r, cy - r * .35))
    top, bot = (x, y, cy + r * 1.05), (x, y, cy - r * .95)
    for i in range(5):
        j = (i + 1) % 5
        c = Vector((x, y, cy))
        for tri in ((up[i], up[j], top), (lo[i], lo[j], bot), (up[i], lo[i], up[j]), (lo[i], lo[j], up[j])):
            m = sum((Vector(p) for p in tri), Vector()) / 3
            B.face(list(tri), mix(leaf, lin('#2f5a2a'), .25) if tri[2] is bot else leaf, m - c)


# ------------------------------------------------------------------ hand-made landmarks
def box(B, x0, x1, y0, y1, z0, z1, col, top=True):
    for pts, n in (
        ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0)),
        ([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], (0, 1, 0)),
        ([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], (-1, 0, 0)),
        ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0)),
    ):
        B.face(pts, col, n)
    if top:
        B.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], col, (0, 0, 1))


def gable_x(B, x0, x1, y0, y1, z0, z1, col, end=None, over=0.4):
    """A pitched roof with the ridge along X; `end` colours the two gables."""
    ym = (y0 + y1) / 2
    a0, a1 = x0 - over, x1 + over
    B.face([(a0, y0 - over, z0), (a1, y0 - over, z0), (a1, ym, z1), (a0, ym, z1)], col, (0, -1, 1))
    B.face([(a1, y1 + over, z0), (a0, y1 + over, z0), (a0, ym, z1), (a1, ym, z1)], col, (0, 1, 1))
    g = end or col
    B.face([(x0, y0, z0), (x0, y1, z0), (x0, ym, z1)], g, (-1, 0, 0))
    B.face([(x1, y1, z0), (x1, y0, z0), (x1, ym, z1)], g, (1, 0, 0))


def lean_to(B, x0, x1, y_out, y_in, z_out, z_in, col):
    B.face([(x0, y_out, z_out), (x1, y_out, z_out), (x1, y_in, z_in), (x0, y_in, z_in)], col,
           (0, (y_out - y_in), 1))


def pyramid(B, x0, x1, y0, y1, z0, z1, col):
    c = ((x0 + x1) / 2, (y0 + y1) / 2, z1)
    for a, b, n in (((x0, y0), (x1, y0), (0, -1, 1)), ((x1, y0), (x1, y1), (1, 0, 1)),
                    ((x1, y1), (x0, y1), (0, 1, 1)), ((x0, y1), (x0, y0), (-1, 0, 1))):
        B.face([(a[0], a[1], z0), (b[0], b[1], z0), c], col, n)


def arch_on_x(B, x, yc, w, zb, zt, col, facing=-1):
    """A round-headed opening drawn on a wall that faces -X (or +X)."""
    r = w / 2
    pts = [(x, yc + r, zb), (x, yc + r, zt - r)]
    for i in range(1, 8):
        a = math.pi * i / 8
        pts.append((x, yc + math.cos(a) * r, zt - r + math.sin(a) * r))
    pts += [(x, yc - r, zt - r), (x, yc - r, zb)]
    B.face(pts, col, (facing, 0, 0))


def apse(B, cx, cy, r, z1, wall, roof, seg=10):
    pts = [(cx + math.cos(-math.pi / 2 + math.pi * i / seg) * r, cy + math.sin(-math.pi / 2 + math.pi * i / seg) * r)
           for i in range(seg + 1)]
    for i in range(seg):
        a, b = pts[i], pts[i + 1]
        m = ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0)
        B.face([(a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], z1), (a[0], a[1], z1)], wall, m)
        B.face([(a[0], a[1], z1), (b[0], b[1], z1), (cx, cy, z1 + r * .55)], roof, (m[0], m[1], 1))


def duomo(B):
    """Cattedrale di San Donnino: Romanesque, façade to the west on Piazza Duomo."""
    y = lambda z: -z  # noqa: E731
    roof = mix(COPPO, BRICK_DARK, .3)
    # nave, aisles and presbytery
    box(B, -289.6, -258.0, y(9.3), y(-6.4), 0, 14.0, BRICK, top=False)
    gable_x(B, -289.6, -258.0, y(9.3), y(-6.4), 14.0, 19.0, roof, BRICK)
    for z_out, z_in in ((-9.6, -6.4), (12.6, 9.3)):
        lo, hi = min(y(z_out), y(z_in)), max(y(z_out), y(z_in))
        box(B, -289.6, -258.0, lo, hi, 0, 8.5, BRICK, top=False)
        lean_to(B, -289.8, -257.8, y(z_out) + (0.3 if z_out > 0 else -0.3), y(z_in), 8.3, 10.6, roof)
    box(B, -258.0, -246.0, y(10.0), y(-9.0), 0, 15.0, BRICK, top=False)
    gable_x(B, -258.0, -246.0, y(10.0), y(-9.0), 15.0, 19.0, roof, BRICK)
    apse(B, -246.0, y(0.5), 7.5, 11.0, BRICK, roof)
    # façade: stone below, brick above, a gable crowning the nave
    fx0, fx1 = -292.2, -289.6
    yl, yr = y(11.7), y(-6.5)
    box(B, fx0, fx1, yl, yr, 0, 10.0, STONE, top=False)
    box(B, fx0 + 0.3, fx1, yl, yr, 10.0, 18.5, BRICK, top=False)
    ym = (yl + yr) / 2
    B.face([(fx0 + 0.3, yl, 18.5), (fx0 + 0.3, yr, 18.5), (fx0 + 0.3, ym, 23.0)], BRICK, (-1, 0, 0))
    B.face([(fx0 + 0.3, yl, 18.5), (fx0 + 0.3, ym, 23.0), (fx1, ym, 23.0), (fx1, yl, 18.5)], roof, (0, 1, 1))
    B.face([(fx0 + 0.3, ym, 23.0), (fx0 + 0.3, yr, 18.5), (fx1, yr, 18.5), (fx1, ym, 23.0)], roof, (0, -1, 1))
    box(B, fx0 - 0.15, fx1, yl, yr, 9.7, 10.2, STONE_WARM)  # cornice between stone and brick
    # three portals; the central one has a porch on two columns
    for yc, w, ht in ((ym, 4.2, 7.0), (ym + 5.6, 2.6, 5.0), (ym - 5.6, 2.6, 5.0)):
        arch_on_x(B, fx0 - 0.04, yc, w, 0.0, ht, DARK)
        arch_on_x(B, fx0 - 0.02, yc, w + 1.0, 0.0, ht + 0.6, STONE_WARM)
    px0 = fx0 - 3.4
    for yc in (ym - 2.6, ym + 2.6):
        box(B, px0, px0 + 0.7, yc - 0.35, yc + 0.35, 0, 6.0, STONE)
        box(B, px0 - 0.25, px0 + 0.95, yc - 0.6, yc + 0.6, 0, 1.1, lin('#c9a98a'))  # the lions' plinths
    box(B, px0 - 0.2, fx0, ym - 3.2, ym + 3.2, 6.0, 7.0, STONE)
    B.face([(px0 - 0.2, ym - 3.2, 7.0), (px0 - 0.2, ym + 3.2, 7.0), (px0 - 0.2, ym, 9.2)], STONE, (-1, 0, 0))
    B.face([(px0 - 0.2, ym + 3.2, 7.0), (fx0, ym + 3.2, 7.0), (fx0, ym, 9.2), (px0 - 0.2, ym, 9.2)], roof, (0, 1, 1))
    B.face([(fx0, ym - 3.2, 7.0), (px0 - 0.2, ym - 3.2, 7.0), (px0 - 0.2, ym, 9.2), (fx0, ym, 9.2)], roof, (0, -1, 1))
    # rose window and a row of small arches in the brick upper façade
    cxr, czr, rr = ym, 15.0, 1.8
    rose = [(fx0 + 0.25, cxr + math.cos(i * math.pi / 8) * rr, czr + math.sin(i * math.pi / 8) * rr) for i in range(16)]
    B.face(rose, DARK, (-1, 0, 0))
    for i in range(-3, 4):
        arch_on_x(B, fx0 + 0.27, ym + i * 1.9, 1.1, 11.2, 13.0, BRICK_DARK)
    # the two façade towers, stone base and brick shaft
    for (z0, z1, top) in ((-11.6, -6.4, 31.0), (11.7, 16.1, 27.0)):
        ty0, ty1 = min(y(z0), y(z1)), max(y(z0), y(z1))
        box(B, -293.4, -285.8, ty0, ty1, 0, 10.5, STONE, top=False)
        box(B, -293.1, -286.1, ty0 + 0.3, ty1 - 0.3, 10.5, top, BRICK, top=False)
        # belfry opening towards the square
        arch_on_x(B, -293.14, (ty0 + ty1) / 2, 1.6, top - 5.0, top - 1.8, DARK)
        box(B, -293.4, -285.8, ty0, ty1, top, top + 0.5, STONE_WARM)
        pyramid(B, -293.4, -285.8, ty0, ty1, top + 0.5, top + 3.5, roof)


def rotated(corners_xz):
    pts, _ = ring([c for p in corners_xz for c in p])
    return pts


def porta(B):
    """Porta di San Donnino: the brick gate tower, a passage from south to north, merlons on top."""
    pts = rotated([(-307.9, -43.3), (-300.3, -46.1), (-302.5, -52.2), (-310.2, -49.4)])
    walls(B, pts, 0, 15.5, BRICK)
    B.face([(x, y, 15.5) for x, y in pts], BRICK_DARK, (0, 0, 1))
    walls(B, pts, 0, 1.2, lin('#a99a86'))
    n = len(pts)
    for i in range(n):
        a, b = Vector(pts[i]), Vector(pts[(i + 1) % n])
        u = (b - a)
        L = u.length
        u.normalize()
        out = Vector((u.y, -u.x))
        # merlons
        cnt = max(3, int(L / 1.6))
        for k in range(cnt):
            s0, s1 = (k + 0.15) * L / cnt, (k + 0.75) * L / cnt
            p0, p1 = a + u * s0, a + u * s1
            q0, q1 = p0 - out * 0.6, p1 - out * 0.6
            quad = [p0, p1, q1, q0]
            walls(B, [(p.x, p.y) for p in quad], 15.5, 17.0, BRICK)
            B.face([(p.x, p.y, 17.0) for p in quad], BRICK, (0, 0, 1))
        if L > 7.5:  # the two long faces carry the arch of the passage
            m = a + u * (L / 2) + out * 0.04
            r = 2.0
            pts3 = [((m - u * r).x, (m - u * r).y, 0), ((m - u * r).x, (m - u * r).y, 5.2)]
            for j in range(1, 8):
                ang = math.pi * j / 8
                p = m - u * (math.cos(ang) * r)
                pts3.append((p.x, p.y, 5.2 + math.sin(ang) * r))
            pts3 += [((m + u * r).x, (m + u * r).y, 5.2), ((m + u * r).x, (m + u * r).y, 0)]
            B.face(pts3, DARK, (out.x, out.y, 0))
            w = m + out * 0.02
            B.face([((w - u * (r + .6)).x, (w - u * (r + .6)).y, 0), ((w + u * (r + .6)).x, (w + u * (r + .6)).y, 0),
                    ((w + u * (r + .6)).x, (w + u * (r + .6)).y, 7.9), ((w - u * (r + .6)).x, (w - u * (r + .6)).y, 7.9)],
                   lin('#a85d42'), (out.x, out.y, 0))


def teatro(B):
    """Teatro Magnani: a cream neoclassical block, the front with pilasters and a pediment."""
    t = next((b for b in D['buildings'] if b.get('landmark') == 'teatro'), None)
    if t is None:
        return
    pts, _ = ring(t['poly'])
    walls(B, pts, 0, 1.4, lin('#cdb68e'))
    walls(B, pts, 1.4, 16.0, CREAM)
    walls(B, pts, 16.0, 16.8, CREAM_DEEP)
    _, area = ring(t['poly'])
    hipped_roof(B, pts, 16.8, area, COPPO)
    a, b = Vector((-79.9, -92.5)), Vector((-67.9, -77.5))   # the east front, towards Piazza Verdi
    u = (b - a)
    L = u.length
    u.normalize()
    out = Vector((u.y, -u.x))
    if out.dot(Vector((1, 0))) < 0:
        out = -out
    f0 = a + out * 0.05
    for k in range(5):  # pilasters
        s = 1.2 + k * (L - 2.4) / 4
        p = f0 + u * s
        q0, q1 = p - u * .45, p + u * .45
        quad = [q0, q1, q1 + out * .5, q0 + out * .5]
        walls(B, [(v.x, v.y) for v in quad], 1.4, 15.0, CREAM_DEEP)
    for k in range(3):  # doors
        s = 1.2 + (k + 0.5) * (L - 2.4) / 4 + (L - 2.4) / 8
        p = f0 + u * s + out * 0.02
        B.face([((p - u * .9).x, (p - u * .9).y, 0), ((p + u * .9).x, (p + u * .9).y, 0),
                ((p + u * .9).x, (p + u * .9).y, 4.2), ((p - u * .9).x, (p - u * .9).y, 4.2)], DARK, (out.x, out.y, 0))
        for zz in (7.0, 11.0):  # windows above
            B.face([((p - u * .7).x, (p - u * .7).y, zz), ((p + u * .7).x, (p + u * .7).y, zz),
                    ((p + u * .7).x, (p + u * .7).y, zz + 2.4), ((p - u * .7).x, (p - u * .7).y, zz + 2.4)], DARK, (out.x, out.y, 0))
    p0, p1 = f0 + out * 0.5, f0 + u * L + out * 0.5
    mid = (p0 + p1) / 2
    B.face([(p0.x, p0.y, 16.8), (p1.x, p1.y, 16.8), (mid.x, mid.y, 20.5)], CREAM_DEEP, (out.x, out.y, 0))
    B.face([(p0.x, p0.y, 16.0), (p1.x, p1.y, 16.0), (p1.x, p1.y, 16.8), (p0.x, p0.y, 16.8)], CREAM_DEEP, (out.x, out.y, 0))


# ------------------------------------------------------------------ shop awnings
def awnings():
    """A coloured awning on the wall nearest to each shop, bar and restaurant,
    so the commercial streets read from above."""
    cell = 40.0
    grid = {}
    for b in D['buildings']:
        if b.get('landmark') in HAND_MADE or b['h'] < 4.5:
            continue
        pts, _ = ring(b['poly'])
        for i in range(len(pts)):
            a, c = pts[i], pts[(i + 1) % len(pts)]
            if math.dist(a, c) < 3.0:
                continue
            m = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
            grid.setdefault((int(m[0] // cell), int(m[1] // cell)), []).append((a, c))
    done = 0
    for p in D['places']:
        if p['category'] not in ('shop', 'food'):
            continue
        q = Vector((p['x'], -p['z']))
        best, bd = None, 14.0
        gx, gy = int(q.x // cell), int(q.y // cell)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for a, c in grid.get((gx + dx, gy + dy), ()):
                    A, C = Vector(a), Vector(c)
                    u = C - A
                    t = max(0.15, min(0.85, (q - A).dot(u) / u.length_squared))
                    d = (A + u * t - q).length
                    if d < bd:
                        best, bd = (A, C, t), d
        if not best:
            continue
        A, C, t = best
        u = (C - A)
        L = u.length
        u.normalize()
        out = Vector((u.y, -u.x))          # rings are counter-clockwise: this points out
        w = min(4.0, L * 0.7) / 2
        m = A + (C - A) * t
        p0, p1 = m - u * w, m + u * w
        q0, q1 = p0 + out * 1.3, p1 + out * 1.3
        col = AWNINGS[h32(p['id']) % len(AWNINGS)]
        B = batch('insegne' + zone(p['x'], p['z']))
        B.face([(p0.x, p0.y, 3.4), (p1.x, p1.y, 3.4), (q1.x, q1.y, 2.9), (q0.x, q0.y, 2.9)], col, (out.x, out.y, 2))
        B.face([(q0.x, q0.y, 2.9), (q1.x, q1.y, 2.9), (q1.x, q1.y, 2.55), (q0.x, q0.y, 2.55)], mix(col, lin('#ffffff'), .25), (out.x, out.y, 0))
        B.face([(p0.x, p0.y, 2.9), (p1.x, p1.y, 2.9), (q1.x, q1.y, 2.9), (q0.x, q0.y, 2.9)], mix(col, BASE, .5), (0, 0, -1))
        done += 1
    return done


# ------------------------------------------------------------------ build
def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for d in list(coll):
            coll.remove(d)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def material():
    m = bpy.data.materials.new('plastico')
    if hasattr(m, 'use_nodes') and not m.use_nodes:
        m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.9
    m.use_backface_culling = True   # every face is built facing out: exported single-sided
    return m


def finish(B, mat, coll):
    bm = B.bm
    col = bm.loops.layers.color.new('Col')
    for f, c in B.cols.items():
        if f.is_valid:
            for l in f.loops:
                l[col] = c
    me = bpy.data.meshes.new(B.name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(B.name, me)
    coll.objects.link(ob)
    return ob


def build():
    reset()
    BATCHES.clear()
    scene = bpy.context.scene
    city = bpy.data.collections.new('Fidenza')
    scene.collection.children.link(city)
    mat = material()
    v = D['meta']['bounds']
    G = batch('terreno')
    G.face([P(v['minX'] - 300, v['maxZ'] + 300), P(v['maxX'] + 300, v['maxZ'] + 300),
            P(v['maxX'] + 300, v['minZ'] - 300), P(v['minX'] - 300, v['minZ'] - 300)], GROUND, (0, 0, 1))
    for a in sorted(D['areas'], key=lambda a: AREA.get(a['kind'], ('', .05))[1]):
        A = batch('aree' + zone(*first(a['poly'])))
        c, yv = AREA.get(a['kind'], ('#c8c3b4', .05))
        if a['kind'] == 'platform':
            pts, _ = ring(a['poly'])
            if len(pts) > 2:
                walls(A, pts, 0, yv, lin('#9f978a'))
        polygon(A, a['poly'], yv, lin(c))
    for r in D['roads']:
        S = batch('strade' + zone(*first(r['pts'])))
        c, yv = ROAD.get(r['kind'], ('#76787c', .32))
        ribbon(S, r['pts'], max(1.4, float(r.get('w') or 4)), yv, lin(c))
    for w in D['waterways']:
        W = batch('acqua' + zone(*first(w['pts'])))
        ribbon(W, w['pts'], float(w.get('w') or 3), 0.29, WATER)
    for r in D['railways']:
        R = batch('ferrovia' + zone(*first(r['pts'])))
        ribbon(R, r['pts'], 3.4, 0.72, BALLAST)
    for t in D['trees']:
        tree(batch('alberi' + zone(t['x'], t['z'])), t)
    for b in D['buildings']:
        if b.get('landmark') not in HAND_MADE:
            building(b)
    L = batch('monumenti')
    duomo(L)
    porta(L)
    teatro(L)
    awnings()
    for B in list(BATCHES.values()):
        finish(B, mat, city)
    # places of interest: empties carried to the viewer with their names
    pois = bpy.data.collections.new('Luoghi')
    scene.collection.children.link(pois)
    for p in D['places']:
        e = bpy.data.objects.new('poi_' + p['id'], None)
        e.location = P(p['x'], p['z'], 0)
        for k in ('name', 'category', 'kind', 'address', 'hours', 'phone', 'website'):
            if p.get(k):
                e[k] = p[k]
        if p.get('curated'):
            e['curated'] = 1
        e.empty_display_size = 4 if p.get('curated') else 2
        pois.objects.link(e)
    # light and camera so the .blend opens on a useful view
    sun = bpy.data.lights.new('sole', 'SUN')
    sun.energy = 3.5
    so = bpy.data.objects.new('sole', sun)
    so.rotation_euler = (math.radians(50), 0, math.radians(35))
    scene.collection.objects.link(so)
    cam = bpy.data.cameras.new('vista')
    cam.lens = 35
    cam.clip_end = 12000
    co = bpy.data.objects.new('vista', cam)
    co.location = (-540, -420, 330)
    scene.collection.objects.link(co)
    look = Vector((-180, 20, 0)) - co.location
    co.rotation_euler = look.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    world = scene.world or bpy.data.worlds.new('World')
    scene.world = world
    world.color = (0.62, 0.74, 0.86)
    return {o.name: len(o.data.polygons) for o in city.objects}


def export_part(path, objects):
    for o in bpy.context.scene.objects:
        o.select_set(o in objects)
    opts = dict(filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=True,
                export_cameras=False, export_lights=False, export_materials='EXPORT', use_selection=True)
    for extra in ({'export_vertex_color': 'MATERIAL', 'export_all_vertex_colors': False}, {'export_colors': True}, {}):
        try:
            bpy.ops.export_scene.gltf(**opts, **extra)
            break
        except TypeError:
            continue
    return os.path.getsize(path)


def export():
    objs = [o for o in bpy.context.scene.objects if o.type in ('MESH', 'EMPTY')]
    outer = [o for o in objs if o.name.endswith('_periferia')]
    sizes = {
        'fidenza.raw.glb': export_part(os.path.join(HERE, 'fidenza.raw.glb'), [o for o in objs if o not in outer]),
        'fidenza-periferia.raw.glb': export_part(os.path.join(HERE, 'fidenza-periferia.raw.glb'), outer),
    }
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'fidenza.blend'))
    return sizes


STATS = build()
OUT = export()
result = {'faces': sum(STATS.values()), 'objects': len(STATS), 'glb': OUT, 'places': len(D['places'])}
print(result)
