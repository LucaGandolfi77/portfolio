"""What grows: three families. Flowers for Pangloss, bitter herbs for Martin, fruit for whoever tends them."""
from kit import *
GR = [('#7d9a55', '#5d7a42'), ('#93ab5f', '#6d8a48'), ('#6c8c50', '#4c6a3c')]
green = lambda i=0, v=.1: paint(GR[i][1], GR[i][0], var=v, kind='leaf')
bark = lambda: paint('#6b4a34', '#8d6a4a', var=.18, scale=8)


def bloom_tulip(p, c, k=1):
    x, y, h = p; m = paint(c, var=.08, kind='leaf'); o = [tube([(x, y, 0), (x + .01, y, h * .5), (x, y, h)], .010, green(1), 5)]
    for a in range(0, 360, 60): o.append(leaf(.115 * k, .085 * k, m, (x + .022 * cos(radians(a)), y + .022 * sin(radians(a)), h), (74 if a % 120 else 80, 0, a - 90), .35, -.45))
    return o + [leaf(.26, .055, green(0), (x, y, .01), (62, 0, a), .4, .45) for a in (40, 210)]


def bloom_rose(p, c, k=1):
    x, y, h = p; o = [tube([(x, y, 0), (x - .012, y, h * .5), (x, y, h)], .011, green(2), 5)]
    for j, (r, n, t) in enumerate(((.018, 3, 86), (.034, 5, 70), (.052, 6, 48), (.064, 7, 24))):
        for i in range(n): a = 360 * i / n + j * 31; o.append(leaf(.078 * k, .088 * k, paint(c[min(j // 2, 1)], var=.08, kind='leaf'), (x + r * .55 * cos(radians(a)), y + r * .55 * sin(radians(a)), h + .012 - j * .008), (t, 0, a - 90), .4, -.35, 1))
    return o + [leaf(.10, .06, green(2), (x, y, h * q), (30, 0, a), .2, .3, 1) for q, a in ((.35, 20), (.5, 150), (.65, 270), (.8, 60))]


def bloom_hyacinth(p, c, k=1):
    x, y, h = p; m = [paint(c[0], var=.1, kind='leaf'), paint(c[1], var=.1, kind='leaf')]; o = [tube([(x, y, 0), (x, y, h)], .014, green(1), 5)]
    for j in range(26):
        z = h * .42 + h * .60 * j / 26; a = j * 137.5; r = .062 * (1 - .5 * (j / 26) ** 2) * k
        o.append(ball(.026 * k, m[j % 2], (x + r * cos(radians(a)), y + r * sin(radians(a)), z), scale=(1, 1, .85), n=1))
    return o + [leaf(.28, .05, green(0), (x, y, .01), (64, 0, a), .4, .35) for a in (10, 130, 250)]


def bloom_anemone(p, c, k=1):
    x, y, h = p; m = paint(c, var=.08, kind='leaf'); o = [tube([(x, y, 0), (x + .015, y - .01, h * .6), (x, y, h)], .009, green(1), 5)]
    o += [leaf(.092 * k, .078 * k, m, (x, y, h), (16, 0, a), .18, .05) for a in range(0, 360, 60)] + [ball(.024 * k, paint('#2b2230'), (x, y, h + .012), scale=(1, 1, .6), n=1)]
    return o + [leaf(.13, .05, green(2), (x, y, h * .55), (20, 0, a), .2, .3) for a in (0, 120, 240)] + [leaf(.17, .07, green(0), (x, y, .02), (35, 0, a), .2, .4) for a in (60, 180, 300)]


SPOTS = [(-.27, -.27), (.02, -.31), (.29, -.24), (-.31, .03), (0, .0), (.30, .06), (-.24, .30), (.05, .29), (.31, .32)]


def flowers(kind, cols, h=.5, k=1.15):
    r = random.Random(3); o = []
    for i, (x, y) in enumerate(SPOTS):
        o += kind((x + r.uniform(-.03, .03), y + r.uniform(-.03, .03), h * r.uniform(.82, 1.12)), cols[i % len(cols)], k)
    return o


def herb(leafc, tip=None, h=.42, n=9, thorn=False, seed=4):
    r = random.Random(seed); o = []
    for i, (x, y) in enumerate(SPOTS):
        for q in range(3 if not thorn else 1):
            a = r.uniform(0, 6.3); l = r.uniform(.05, .10); hh = h * r.uniform(.75, 1.15); tip_ = (x + l * cos(a), y + l * sin(a), hh); o.append(tube([(x, y, 0), (x + l * .4 * cos(a), y + l * .4 * sin(a), hh * .5), tip_], .008, paint(leafc[1]), 5))
            for j in range(n): t = .25 + .75 * j / n; o.append(leaf((.13 if not thorn else .2) * (1.1 - t * .5), (.035 if not thorn else .07), paint(leafc[j % len(leafc)], var=.1, kind='leaf'), (x + l * t * cos(a), y + l * t * sin(a), hh * t), (r.uniform(25, 50), 0, j * 137.5 + q * 50), .15, .3, 1))
            if tip: o += [ball(.016 if not thorn else .05, paint(tip, var=.1, kind='leaf'), (tip_[0] + r.uniform(-.02, .02), tip_[1], hh + .01 + .02 * m), n=1) for m in range(3 if not thorn else 1)]
    return o


def tree(fruit, fr=.06, fs=(1, 1, 1), n=9, h=.62, R=.36, leaves=None, pot=False, cnt=230, seed=2, size=.105):
    L = leaves or [green(0), green(1), green(2)]; r = random.Random(seed)
    o = [tube([(0, 0, 0), (.03, .01, h * .4), (-.01, 0, h * .75), (0, 0, h + .05)], .042, bark(), 8, .028)] + [tube([(0, 0, h * .7), (.13 * cos(a), .13 * sin(a), h + .02), (.22 * cos(a), .22 * sin(a), h + .16)], .020, bark(), 6, .010) for a in (.3, 2.3, 4.4)]
    o += [ball(R * .74, paint('#40592f', '#5d7a42', var=.2), (0, 0, h + R * .62), scale=(1, 1, .82), jitter=.12), foliage((0, 0, h + R * .62), R * .9, cnt, L, size, .85, seed)]
    for i in range(n):
        a = i * 137.5 + 20; z = .75 - 1.35 * i / n; s = math.sqrt(max(0, 1 - z * z)); d = Vector((s * cos(radians(a)), s * sin(radians(a)), z * .85)); p = Vector((0, 0, h + R * .62)) + d * R * 1.0
        o.append(ball(fr, fruit, p, (r.uniform(-20, 20), r.uniform(-20, 20), 0), fs))
    return o


def pineapple():
    o = []
    for x, y, k in ((-.2, -.18, 1), (.22, -.05, .95), (-.05, .24, 1.05)):
        for a in range(0, 360, 36): o.append(leaf(.34 * k, .06, green(2 if a % 72 else 0), (x, y, .02), (48, 0, a + x * 90), .5, .35))
        m = paint('#c98a34', '#e0ab4a', var=.2, scale=30); o.append(lathe([(.02, .17), (.085, .20), (.105, .30), (.09, .41), (.03, .45)], m, (x, y, 0), n=10, wave=.06, waves=10, scale=1))
        o += [leaf(.17, .036, green(0), (x, y, .43), (t, 0, a), .4, -.2) for t, a in [(80, 0), (72, 120), (72, 240), (58, 60), (58, 180), (58, 300)]]
    return o


def plants():
    P = {}
    P['tulipe'] = flowers(bloom_tulip, ['#d9503f', '#eeb23f', '#e98a6a'], .46)
    P['hyacinthe'] = flowers(bloom_hyacinth, [('#7a7fc4', '#9a9fdc'), ('#c98ac0', '#e0aed6')], .42)
    P['rose'] = flowers(bloom_rose, [('#c4384a', '#e0637a'), ('#f0c9a8', '#f7e2c8')], .52, 1.25)
    P['anemone'] = flowers(bloom_anemone, ['#5b63b8', '#c43f58', '#efe3e6'], .38, 1.2)
    P['absinthe'] = herb(['#a8b59a', '#8a9a80', '#c2ccb0'], '#d9c65a', .50)
    P['rue'] = herb(['#6f9490', '#567a78', '#8aaca2'], '#d6cf62', .40, 8, seed=9)
    P['sauge'] = herb(['#8f9f86', '#75876f'], '#7f6fb4', .36, 7, seed=12)
    P['chardon'] = herb(['#8fa392', '#6f8576', '#a9b9a4'], '#8a5fae', .56, 10, True, seed=6)
    P['renoncule'] = flowers(bloom_rose, [('#e8892f', '#f3b04a'), ('#f0cf4a', '#f7e08a')], .40, 1.1)
    P['auricule'] = flowers(bloom_anemone, ['#7a3f7a', '#d9a23a', '#8f4a5a'], .30, 1.3)
    P['giroflee_'] = flowers(bloom_hyacinth, [('#c9602f', '#e08a3a'), ('#a63d34', '#d9763a')], .38)
    P['romarin'] = herb(['#5f7a68', '#4a6354', '#7a9480'], '#8f9fd4', .50, 12, seed=15)
    P['ortie'] = herb(['#6f8a4a', '#5a7440', '#86a05a'], None, .48, 9, seed=17)
    P['melisse'] = herb(['#8fb06a', '#a5c27c', '#789a58'], '#f3ecd8', .36, 9, seed=19)
    P['oranger'] = tree(paint('#e8892f', var=.08), .058)
    P['citronnier'] = tree(paint('#f0cf4a', var=.06), .052, (.85, .85, 1.25), seed=5)
    P['limettier'] = tree(paint('#8fae4a', var=.08), .050, (.95, .95, 1.1), 12, seed=14)
    P['figuier'] = tree(paint('#6a4a6f', '#8a6a86', var=.1), .056, (.9, .9, 1.15), 10, .58, .38, seed=16, size=.15, cnt=150)
    P['grenadier'] = tree(paint('#c4433a', '#d9684a', var=.1), .070, (1, 1, .95), 8, .60, .35, seed=18)
    P['chou'] = [q for x, y, k in ((-.26, -.24, 1), (.26, -.26, .92), (0, .02, 1.05), (-.27, .27, .95), (.27, .25, 1)) for q in [ball(.115 * k, paint('#a9c07a', '#c9d89a', var=.12), (x, y, .10), scale=(1, 1, .9), jitter=.06)] + [leaf(.22 * k, .17 * k, paint(['#7f9f62', '#93b274', '#6f8f5a'][j % 3], var=.1, kind='leaf'), (x, y, .02), (38 + 14 * (j % 2), 0, j * 51), .5, .35) for j in range(7)]]
    P['cedratier'] = tree(paint('#d9c04a', '#c2b545', var=.14, scale=22), .088, (.85, .85, 1.25), 7, .60, .38, seed=8)
    P['pistachier'] = tree(paint('#d9a08a', '#a9b46a', var=.1), .034, (.8, .8, 1.3), 22, .66, .37, [paint('#88995a', kind='leaf'), paint('#a3ad6a', kind='leaf'), paint('#6f8350', kind='leaf')], seed=11, size=.12)
    P['ananas'] = pineapple()
    P['mais'] = [q for x, y in SPOTS[::2] for q in [tube([(x, y, 0), (x + .02, y, .4), (x, y, .82)], .018, green(1), 6)] + [leaf(.36, .06, green(j % 3), (x, y, .12 + j * .12), (52, 0, j * 170 + x * 200), .4, .7) for j in range(5)] + [lathe([(.012, 0), (.036, .04), (.032, .13), (.006, .17)], paint('#e9b93f', var=.2, scale=40), (x + .035, y, .42), (18, 0, 0), n=8), tube([(x, y, .82), (x + .03, y, .95)], .012, paint('#d9bb7a'), 5)]]
    P['pousse'] = [q for x, y in SPOTS for q in [tube([(x, y, 0), (x, y, .08)], .007, green(1), 5), leaf(.085, .05, green(1), (x, y, .07), (28, 0, 60 + x * 200), .2, .1), leaf(.085, .05, green(0), (x, y, .07), (28, 0, 240 + x * 200), .2, .1)]]
    return P
