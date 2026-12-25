"""Tileable surfaces for After Dusk, made from noise. python3 blender/textures.py <outdir>
Writes <name>.rgb (albedo) and <name>.h (height) raw 512x512 files; scripts/pack.mjs turns them into webp."""
import sys, os
import numpy as np
N = 512
LAYERS = ['plaster', 'paper1', 'paper2', 'paper3', 'parquet', 'wood', 'checker', 'tile', 'bathtile', 'fabric', 'rug', 'metal', 'asphalt', 'paving', 'brick', 'stucco',
          'grass', 'bark', 'leaf', 'paper', 'lino', 'rackface', 'books', 'rust']
Y, X = np.mgrid[0:N, 0:N] / N


def noise(freq, seed, oct=5, gain=.5, ax=1, ay=1):
    """periodic fractal value noise in 0..1"""
    r = np.random.default_rng(seed); out = np.zeros((N, N)); amp, tot = 1, 0
    for o in range(oct):
        fx, fy = max(1, int(freq * ax * 2 ** o)), max(1, int(freq * ay * 2 ** o))
        if fx > N or fy > N: break
        g = r.random((fy, fx)); u, v = X * fx, Y * fy
        i, j = u.astype(int) % fx, v.astype(int) % fy; a, b = u % 1, v % 1; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        i1, j1 = (i + 1) % fx, (j + 1) % fy
        out += amp * ((g[j, i] * (1 - a) + g[j, i1] * a) * (1 - b) + (g[j1, i] * (1 - a) + g[j1, i1] * a) * b); tot += amp; amp *= gain
    out /= tot
    return (out - out.min()) / (out.max() - out.min())


def cells(n, seed):
    """periodic worley: distance to nearest and second nearest"""
    r = np.random.default_rng(seed); p = r.random((n, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy(); idx = np.zeros((N, N), int)
    for k, (px, py) in enumerate(p):
        dx = np.abs(X - px); dy = np.abs(Y - py); dx = np.minimum(dx, 1 - dx); dy = np.minimum(dy, 1 - dy); d = np.hypot(dx, dy)
        m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); idx = np.where(m, k, idx); d1 = np.where(m, d, d1)
    return d1, d2, idx


def mix(a, b, t): t = t[..., None] if np.ndim(t) == 2 else t; return np.array(a) * (1 - t) + np.array(b) * t
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def grid(nx, ny, w):
    u, v = (X * nx) % 1, (Y * ny) % 1; e = np.minimum(np.minimum(u, 1 - u) / nx, np.minimum(v, 1 - v) / ny); return step(0, w, e), (X * nx).astype(int), (Y * ny).astype(int)


def make(name):
    s = LAYERS.index(name) * 100 + 7
    n1, n2, n3 = noise(4, s), noise(24, s + 1), noise(96, s + 2, 3)
    stain = step(.55, .9, noise(3, s + 3, 6, .55))
    if name in ('plaster', 'stucco'):
        c = mix([.80, .78, .73], [.62, .59, .53], n1 * .6 + n2 * .2); c = c * (1 - .28 * stain[..., None])
        d1, d2, _ = cells(9, s); crack = (1 - step(0, .0035, d2 - d1)) * step(.5, .7, noise(3, s + 9))
        c = c * (1 - .5 * crack[..., None]); h = .5 + .25 * n2 + .2 * n3 - .5 * crack
        if name == 'stucco': h = .3 * n2 + .7 * noise(60, s + 5, 2); c = c * (.8 + .25 * h[..., None])
    elif name.startswith('paper') and name != 'paper':
        k = int(name[-1]); base, ink = {1: ([.60, .62, .50], [.40, .44, .33]), 2: ([.66, .50, .40], [.47, .31, .25]), 3: ([.52, .57, .62], [.36, .42, .50])}[k]
        if k == 1:   # sprigs in offset rows
            m = np.zeros((N, N))
            for ox, oy in ((0, 0), (.5, .5)):
                u, v = ((X * 6 + ox) % 1 - .5), ((Y * 6 + oy) % 1 - .5); r, t = np.hypot(u, v), np.arctan2(v, u)
                m = np.maximum(m, 1 - step(.0, .03, r - (.11 + .07 * np.cos(5 * t)))); m = np.maximum(m, (1 - step(.0, .015, np.abs(u - .08 * np.sin(v * 9)))) * (v > .1) * (v < .45))
        elif k == 2:  # damask-like ogee
            u, v = X * 4, Y * 4; a = np.cos(2 * np.pi * u) + np.cos(2 * np.pi * v) ; b = np.cos(4 * np.pi * u) * np.cos(4 * np.pi * v); m = step(.1, .25, a * .5 + b * .5) - step(.8, .9, a * .5) + (1 - step(0, .06, np.abs(a)))
            m = np.clip(m, 0, 1)
        else:         # stripes with a thin line
            u = (X * 10) % 1; m = step(.44, .46, u) - step(.94, .96, u); m = np.clip(m * .6 + (1 - step(0, .02, np.abs(u - .2))) * .8, 0, 1)
        c = mix(base, ink, m * (.65 + .3 * n2)); fade = step(.45, .8, noise(2, s + 4, 5)); c = c * (1 - .25 * fade[..., None]) + np.array([.10, .08, .04]) * fade[..., None] * .35
        c = c * (.9 + .14 * n3[..., None]); drip = step(.72, .95, noise(5, s + 6, 4, .5, 4, .5)); c = c * (1 - .22 * drip[..., None]); h = .5 + .12 * m + .12 * n3
    elif name in ('parquet', 'wood'):
        g = noise(3, s, 6, .6, 14, 1) if name == 'wood' else noise(3, s, 6, .6, 1, 14)
        ring = (np.sin((g * 9 + n1 * 2) * np.pi * 2) * .5 + .5)
        if name == 'parquet':
            rows = 8; v = (Y * rows).astype(int); off = np.array([.0, .37, .71, .22, .55, .9, .13, .63])[v]; u = (X * 2 + off); id_ = (u.astype(int) % 2) * 17 + v * 5; tone = np.random.default_rng(s).random(200)[id_ % 200]
            fv, fu = (Y * rows) % 1, u % 1; gap = step(0, .035, np.minimum(fv, 1 - fv)) * step(0, .006, np.minimum(fu, 1 - fu))
            c = mix([.50, .33, .19], [.32, .19, .10], ring * .45 + tone * .5) * (.45 + .55 * gap[..., None]) * (1 - .3 * stain[..., None]); h = gap * .7 + .15 * ring + tone * .1
        else: c = mix([.44, .28, .16], [.24, .14, .075], ring * .6 + n2 * .3) * (.92 + .12 * n3[..., None]); h = .5 + .2 * ring + .1 * n3
    elif name in ('checker', 'tile', 'bathtile', 'lino'):
        k = {'checker': 4, 'tile': 6, 'bathtile': 6, 'lino': 4}[name]; g, i, j = grid(k, k, .004 if name != 'lino' else .002)
        t = np.random.default_rng(s).random((k, k))[j, i]
        if name == 'checker': c = np.where(((i + j) % 2)[..., None] == 1, [.70, .67, .58], [.20, .17, .15]) * (.9 + .15 * t[..., None])
        elif name == 'lino': c = mix([.42, .46, .41], [.34, .38, .34], t * .6 + n2 * .5); fl = step(.62, .7, noise(90, s + 8, 2)); c = mix(c, np.full((N, N, 3), .6), fl * .25)
        else: c = mix([.80, .82, .78], [.70, .74, .71], t)
        dirt = (1 - g) * .6 + stain * .3; c = c * (1 - dirt[..., None] * .8) * (.94 + .08 * n2[..., None]); h = g * .8 + .06 * n2 + t * .05
    elif name == 'fabric':
        w = (np.sin(X * np.pi * 2 * 96) * .5 + .5) * (np.sin(Y * np.pi * 2 * 48) * .5 + .5) + (np.cos(X * np.pi * 2 * 48) * .5 + .5) * (np.cos(Y * np.pi * 2 * 96) * .5 + .5)
        c = mix([.52, .52, .52], [.80, .79, .77], w * .5 + n1 * .4) * (1 - .15 * stain[..., None]); h = w * .5 + .2 * n1
    elif name == 'rug':
        a = np.abs(X - .5) * 2; b = np.abs(Y - .5) * 2; m = np.maximum(a, b); band = (np.sin(m * 26) > .2) * (m > .55); u, v = (X * 8) % 1 - .5, (Y * 8) % 1 - .5; dia = (np.abs(u) + np.abs(v) < .34) * (m < .55); core = (np.abs(u) + np.abs(v) < .15) * (m < .55)
        c = np.where(band[..., None], [.62, .52, .36], [.42, .15, .13]); c = np.where(dia[..., None], [.16, .20, .27], c); c = np.where(core[..., None], [.66, .56, .40], c); f = noise(120, s, 2)
        c = c * (.65 + .5 * f[..., None]) * (1 - .3 * n1[..., None]); h = .4 + .5 * f
    elif name == 'metal': c = mix([.62, .63, .62], [.50, .50, .48], n1 * .6 + n2 * .3); sc = step(.72, .8, noise(3, s + 5, 6, .65)); c = mix(c, np.full((N, N, 3), [.24, .15, .09]), sc * .8); h = .5 + .1 * n2 - .25 * sc
    elif name == 'rust': c = mix([.26, .24, .23], [.33, .17, .09], step(.35, .7, n1 * .6 + n2 * .4)); c = c * (.75 + .4 * n3[..., None]); h = n2 * .6 + n3 * .3
    elif name == 'asphalt':
        d1, _, _ = cells(1400, s); st = 1 - step(0, .016, d1); pud = step(.52, .60, noise(3, s + 3, 4, .45)); c = mix([.115, .118, .125], [.24, .24, .245], st * .7 * n3 + n2 * .2); d1, d2, _ = cells(6, s + 4); cr = 1 - step(0, .004, d2 - d1)
        c = c * (1 - .6 * cr[..., None]) * (1 - .35 * pud[..., None]); h = (st * .5 + n3 * .35) * (1 - pud) * .9 + .05 - .3 * cr
    elif name == 'paving': g, i, j = grid(4, 4, .006); t = np.random.default_rng(s).random((4, 4))[j, i]; c = mix([.40, .40, .39], [.28, .28, .28], n1 * .5 + t * .5) * (.4 + .6 * g[..., None]) * (.85 + .25 * n3[..., None]); h = g * .6 + .25 * n3 + t * .1
    elif name == 'brick':
        v = Y * 16; row = v.astype(int); u = X * 6 + (row % 2) * .5; fu, fv = u % 1, v % 1; g = step(0, .03, np.minimum(fu, 1 - fu)) * step(0, .09, np.minimum(fv, 1 - fv)); t = np.random.default_rng(s).random((16, 7))[row, u.astype(int) % 6]
        c = mix([.42, .20, .14], [.28, .14, .11], t) * (.8 + .3 * n3[..., None]); c = mix(np.full((N, N, 3), [.42, .40, .37]) * (.7 + .3 * n3[..., None]), c, g) * (1 - .3 * stain[..., None]); h = g * .7 + .25 * n3
    elif name == 'grass':
        b = noise(40, s, 4, .6, 1.6, .5); c = mix([.10, .13, .055], [.22, .21, .10], b * .7 + n1 * .4); leaf = step(.70, .76, noise(22, s + 7, 2)); c = mix(c, np.full((N, N, 3), [.27, .15, .065]) * (.6 + .6 * n3[..., None]), leaf); h = b * .7 + leaf * .3
    elif name == 'bark': b = noise(8, s, 6, .6, 2, .4); c = mix([.10, .085, .07], [.30, .26, .22], step(.3, .75, b)) * (.8 + .3 * n3[..., None]); moss = step(.55, .8, n1); c = mix(c, np.full((N, N, 3), [.14, .18, .08]), moss * .5); h = b
    elif name == 'leaf': d1, d2, idx = cells(260, s); t = np.random.default_rng(s).random(260)[idx]; c = mix([.09, .13, .06], [.18, .22, .09], t) * (.55 + .7 * step(0, .03, d2 - d1)[..., None]); h = step(0, .04, d2 - d1) * .6 + t * .4
    elif name == 'paper': c = mix([.72, .62, .46], [.58, .47, .32], n1 * .6 + n2 * .2); fold = 1 - step(0, .006, np.minimum(np.abs(X - .5), np.abs(Y - .5))); c = c * (1 - .25 * fold[..., None]) * (.94 + .1 * n3[..., None]); h = .5 + .1 * n2 - .2 * fold
    elif name == 'rackface':   # rows of relays with their covers and labels
        c = np.full((N, N, 3), [.20, .215, .20]); h = np.full((N, N), .3); r = np.random.default_rng(s)
        for j in range(8):
            for i in range(16):
                x0, y0 = i * 32 + 3, j * 64 + 6; k = r.random(); w, hh = 26, 44; col = [.36, .33, .24] if k < .55 else ([.12, .12, .12] if k < .8 else [.44, .42, .36]); c[y0:y0 + hh, x0:x0 + w] = np.array(col) * (.8 + .4 * r.random()); h[y0:y0 + hh, x0:x0 + w] = .8
                c[y0 + 4:y0 + 9, x0 + 4:x0 + 22] = [.62, .58, .46]; c[y0 + hh + 4:y0 + hh + 8, x0 + 8:x0 + 18] = [.50, .30, .12]; h[y0 + hh + 4:y0 + hh + 8, x0 + 8:x0 + 18] = .7
        c = c * (.75 + .35 * n1[..., None])
    elif name == 'books':
        c = np.zeros((N, N, 3)); h = np.zeros((N, N)); r = np.random.default_rng(s); pal = np.array([[.35, .12, .10], [.14, .20, .16], [.16, .18, .28], [.42, .32, .18], [.50, .44, .34], [.22, .14, .10], [.10, .10, .11]])
        for j in range(4):
            x = 0
            while x < N:
                w = int(r.integers(10, 30)); top = int(r.integers(0, 28)); col = pal[r.integers(len(pal))] * (.7 + .5 * r.random()); y0 = j * 128
                e = 1 - np.abs(np.linspace(-1, 1, min(w, N - x))) ** 3; c[y0:y0 + 128, x:x + w] = 0.02; c[y0 + top:y0 + 124, x:x + w] = col * (.45 + .55 * e[None, :, None]); h[y0 + top:y0 + 124, x:x + w] = e
                if r.random() < .7 and w > 13: c[y0 + top + 14:y0 + top + 20, x + 2:x + w - 2] = [.55, .44, .22]; c[y0 + 100:y0 + 103, x + 2:x + w - 2] = [.55, .44, .22]
                x += w
        c = c * (.8 + .3 * n2[..., None])
    return np.clip(c, 0, 1), np.clip(h, 0, 1)


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in LAYERS:
        c, h = make(n); (c * 255 + .5).astype('uint8').tofile(f'{out}/{n}.rgb'); (h * 255 + .5).astype('uint8').tofile(f'{out}/{n}.h')
    print(len(LAYERS), 'layers')
