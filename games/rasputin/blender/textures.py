"""blender -b -P textures.py -- <outdir>: sixteen tiling surfaces, drawn with numpy. color.png (4x4) and height.png (4x4)."""
import sys, numpy as np, bpy
out = sys.argv[sys.argv.index('--') + 1]; N = 512; rng = np.random.default_rng(5); Y, X = np.mgrid[0:N, 0:N] / N
def noise(cells, seed=0, oct=4):
    r = np.random.default_rng(seed + cells * 31); o = np.zeros((N, N)); amp = 1; tot = 0
    for k in range(oct):
        c = cells * 2 ** k
        if c > N: break
        g = r.random((c, c)); u, v = X * c, Y * c; i, j = u.astype(int) % c, v.astype(int) % c; a, b = u % 1, v % 1; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        o += amp * ((g[j, i] * (1 - a) + g[j, (i + 1) % c] * a) * (1 - b) + (g[(j + 1) % c, i] * (1 - a) + g[(j + 1) % c, (i + 1) % c] * a) * b); tot += amp; amp *= .5
    return o / tot
def S(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return np.asarray(a, float) * (1 - t[..., None]) + np.asarray(b, float) * t[..., None]
def flat(c): return np.ones((N, N, 1)) * np.asarray(c, float)
def vein(seed, f=3): n = noise(f, seed, 6); m = noise(f * 2, seed + 9, 5); return np.clip(1 - np.abs(n - .5) * 16, 0, 1) * (.3 + .7 * m) + .5 * np.clip(1 - np.abs(m - .5) * 26, 0, 1)
L = []
def add(c, h): L.append((np.clip(c, 0, 1), np.clip(h, 0, 1)))
# 0 pale marble slabs  1 dark marble
def slabs(c, h, n=2, j=.004): u, v = X * n % 1, Y * n % 1; e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); k = S(0, j * n, e); return c * (.45 + .55 * k[..., None]), h * k
v = vein(1); add(*slabs(mix((.80, .77, .72), (.46, .43, .42), v * .7) * (.92 + .12 * noise(6, 3))[..., None], .8 - v * .05)); v = vein(2, 4); add(*slabs(mix((.075, .070, .085), (.52, .42, .30), v * .55), .8 - v * .05))
# 2 parquet: squares of eight strips, turned
u, w = X * 4 % 1, Y * 4 % 1; ch = ((X * 4).astype(int) + (Y * 4).astype(int)) % 2; s = np.where(ch, u, w); t = np.where(ch, w, u); st = (s * 5).astype(int); g = noise(8, 7, 5); grain = np.sin((t * 3 + noise(4, 8) * 2 + st * 1.7) * 9 + noise(64, 9, 2) * 6) * .5 + .5; ton = np.take(rng.random(97), (st + (X * 4).astype(int) * 7 + (Y * 4).astype(int) * 13) % 97); e = np.minimum(s * 5 % 1, 1 - s * 5 % 1); k = S(0, .07, e) * S(0, .012, np.minimum(np.minimum(u, 1 - u), np.minimum(w, 1 - w))); add(mix((.20, .085, .034), (.42, .20, .085), .55 * ton + .3 * grain + .15 * g) * (.35 + .65 * k)[..., None], .75 * k + .05 * grain)
# 3 damask
def damask(x, y): x = np.abs(x % 1 - .5) * 2; y = y % 1; a = np.exp(-((x / .55) ** 2 + ((y - .5) / .36) ** 2) * 1.6); b = np.sin(x * 9 + np.sin(y * 12.566) * 2.2) * np.sin(y * 18.85 + x * 5); c = np.exp(-(((x - .62) / .16) ** 2 + ((np.abs(y - .5) - .28) / .10) ** 2)); return S(.32, .40, a * (.62 + .38 * b) + c * .8)
d = np.maximum(damask(X * 2, Y * 1), damask(X * 2 + .5, Y * 1 + .5)); sh = .9 + .1 * np.sin(X * N * .8); add(mix((.155, .010, .024), (.36, .060, .060), d) * sh[..., None], .5 + .2 * d)
# 4 gilding  5 painted panel plaster  6 window: night and frost  7 carpet
n = noise(10, 12, 5); add(mix((.62, .36, .10), (1.0, .70, .28), n), .5 + .3 * n); n = noise(5, 13, 5); add(mix((.30, .42, .46), (.44, .56, .58), n), .5 + .08 * n)
u, w = X * 2 % 1, Y * 3 % 1; e = np.minimum(np.minimum(u, 1 - u), np.minimum(w, 1 - w)); fr = S(.10, .0, e - .10 * noise(24, 14, 4)); bar = S(.030, .022, e); add(mix(mix((.045, .085, .20), (.42, .58, .80), np.clip(fr * .9 + .25 * noise(3, 15), 0, 1)), (.05, .045, .05), bar), .3 + .6 * bar)
b = np.abs(X - .5) * 2; bd = S(.74, .76, b) * S(.96, .94, b); r1 = np.hypot((X - .5) * 2, (Y * 2 % 1 - .5) * 1.0); med = S(.03, .0, np.abs((r1 * 5) % 1 - .5) - .22) * (r1 < .42); wv = .88 + .12 * np.sin(X * N * 1.6) * np.sin(Y * N * 1.6); c = mix((.30, .012, .026), (.74, .47, .16), np.clip(bd * (np.sin(Y * 50.26) > -.3) + med * .55, 0, 1)); add(c * wv[..., None], .5 + .15 * wv)
# 8 brick  9 riveted iron  10 cobbles  11 ice
def bricks(nx, ny, j): r = (Y * ny).astype(int); u = (X * nx + .5 * (r % 2)) % nx; w = Y * ny % 1; i = u.astype(int); e = np.minimum(np.minimum(u % 1, 1 - u % 1) * ny / nx * 1.0, np.minimum(w, 1 - w)); return S(j * .3, j, e), np.take(rng.random(211), (i * 17 + r * 29) % 211)
k, t = bricks(6, 14, .10); n = noise(24, 20); add(mix((.10, .085, .08), mix((.20, .075, .050), (.36, .15, .10), t * .7 + n * .3).reshape(N, N, 3), k) if False else (np.asarray((.10, .085, .08)) * (1 - k)[..., None] + mix((.20, .075, .050), (.36, .15, .10), t * .7 + n * .3) * k[..., None]), k * (.7 + .2 * n))
u, w = X * 2 % 1, Y * 2 % 1; e = np.minimum(np.minimum(u, 1 - u), np.minimum(w, 1 - w)); seam = S(.0, .016, e); riv = np.zeros((N, N))
for q in range(8): riv = np.maximum(riv, np.maximum(S(.020, .010, np.hypot(np.minimum(np.abs(u - .055), np.abs(u - .945)), np.abs((w * 8 % 1) - .5) / 8)), S(.020, .010, np.hypot(np.abs((u * 8 % 1) - .5) / 8, np.minimum(np.abs(w - .055), np.abs(w - .945))))))
n = noise(7, 21, 6); ru = S(.55, .75, n); add(mix(flat((.15, .155, .17)) * (.75 + .4 * noise(40, 22))[..., None], (.24, .105, .05), ru * .7) * (.4 + .6 * seam)[..., None] * (1 + .35 * riv)[..., None], .45 * seam + .5 * riv)
px = rng.random((64, 2)); gx, gy = np.mgrid[0:8, 0:8]; cx = (gx.ravel() + .5 + (gy.ravel() % 2) * .5 + (px[:, 0] - .5) * .35) / 8; cy = (gy.ravel() + .5 + (px[:, 1] - .5) * .35) / 8; D = np.full((N, N), 9.); D2 = D.copy(); I = np.zeros((N, N), int)
for i in range(64): dx = np.abs(X - cx[i] % 1); dx = np.minimum(dx, 1 - dx); dy = np.abs(Y - cy[i]); dy = np.minimum(dy, 1 - dy); q = np.hypot(dx, dy); m = q < D; D2 = np.where(m, D, np.minimum(D2, q)); I = np.where(m, i, I); D = np.where(m, q, D)
k = S(.004, .028, D2 - D); ton = np.take(rng.random(64), I); n = noise(30, 23); add(np.asarray((.045, .05, .065)) * (1 - k)[..., None] + mix((.13, .14, .165), (.27, .28, .32), ton * .7 + n * .3) * k[..., None], k * (.75 + .2 * n))
v = vein(30, 3); n = noise(4, 31, 6); add(mix(mix((.16, .30, .42), (.45, .64, .76), n), (.86, .94, 1.0), np.clip(v, 0, 1) * .75), .6 + .1 * n - .15 * v)
# 12 planks  13 brass plate  14 ashlar  15 snow
c = (X * 6).astype(int); of = np.take(rng.random(6), c); e = np.minimum(X * 6 % 1, 1 - X * 6 % 1); ye = (Y * 1 + of) % 1; e2 = np.minimum(ye, 1 - ye); k = S(0, .05, e) * S(0, .004, e2); grain = np.sin((X * 6 % 1 * 6 + noise(3, 33 + 0) * 5) * 5 + noise(48, 34, 2) * 4) * .5 + .5; add(mix((.115, .060, .030), (.28, .155, .075), .5 * grain + .5 * np.take(rng.random(6), c)) * (.3 + .7 * k)[..., None], k * (.7 + .1 * grain))
u, w = X % 1, Y * 2 % 1; e = np.minimum(np.minimum(u, 1 - u), np.minimum(w, 1 - w)); n = noise(9, 36, 6); sc = noise(3, 37, 6); add(mix((.50, .29, .095), (.86, .56, .20), n) * (.35 + .65 * S(0, .008, e))[..., None] * (.8 + .3 * sc)[..., None], .6 * S(0, .010, e) + .15 * n)
k, t = bricks(3, 4, .05); n = noise(12, 38, 6); add(mix((.24, .235, .25), (.46, .43, .40), t * .45 + n * .55) * (.42 + .58 * k)[..., None], k * (.65 + .3 * n)); n = noise(5, 39, 7); f = noise(60, 40, 2); add(mix((.60, .70, .86), (.95, .97, 1.0), n * .7 + f * .3), n * .7 + f * .2)
def save(name, arr, ch):
    big = np.zeros((N * 4, N * 4, 4), np.float32); big[..., 3] = 1
    for i, l in enumerate(arr): y, x = divmod(i, 4); big[y * N:(y + 1) * N, x * N:(x + 1) * N, :3] = l if ch == 3 else l[..., None]
    im = bpy.data.images.new(name, N * 4, N * 4); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(big[::-1].ravel()); im.filepath_raw = f'{out}/{name}.png'; im.file_format = 'PNG'; im.save()
lin = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
save('color', [lin(c) for c, h in L], 3); save('height', [h for c, h in L], 1); print('AVG', [tuple(round(float(x), 3) for x in c.reshape(-1, 3).mean(0)) for c, h in L])
