"""Original, tileable surfaces shared by every level: python3 make_textures.py  (numpy + cwebp, no Blender needed).
One tall greyscale WebP: a row per layer, three 512 px squares per row = brightness | gloss | height. The game turns the height into a
normal map and packs a layer into one slice of an array texture (js/surface.js), so a whole level is drawn with a single material.
Everything is drawn from formulas and a fixed seed: no photographs, no third-party images."""
import numpy as np, zlib, struct, subprocess, os, sys
N = 512; rng = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / N                                                  # y grows downwards, like the image
LAYERS = ['plaster', 'brick', 'glaze', 'majolica', 'wood', 'metal', 'paving', 'cloth', 'moss', 'parquet', 'copper', 'hex', 'scales', 'grime']

def noise(lo, hi, seed, ax=1.0, ay=1.0):
    """Periodic band-limited noise in 0..1 (random phases in the frequency domain, so it always tiles)."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((N, N))); k = np.fft.fftfreq(N) * N
    kx, ky = np.meshgrid(k * ax, k * ay); d = np.hypot(kx, ky); d[0, 0] = 1
    n = np.fft.ifft2(f * (d >= lo) * (d <= hi) / d).real; n = (n - n.mean()) / n.std(); return np.clip(0.5 + n * 0.2, 0, 1)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cells(ids, seed, lo=0.0, hi=1.0):
    r = np.random.default_rng(seed); t = r.random(int(ids.max()) + 1) * (hi - lo) + lo; return t[ids.astype(int)]
def grid(nx, ny, shift=0.0):
    """Rows of rectangles (a brick bond when shift = .5): id, and distance to the edge in units of the tile size."""
    v = Y * ny; row = np.floor(v); u = (X * nx + shift * (row % 2)) % nx; col = np.floor(u); fu, fv = u - col, v - row
    d = np.minimum(np.minimum(fu, 1 - fu) / nx, np.minimum(fv, 1 - fv) / ny); return row * nx + col, d, fu, fv
fine, mid, big = noise(40, 200, 1), noise(8, 40, 2), noise(1, 7, 3)

def plaster():
    cr = np.abs(noise(2, 12, 11) - 0.5); crack = 1 - ss(0.0, 0.006, cr) * 1.0; crack *= ss(0.55, 0.7, noise(1, 4, 12))
    patch = ss(0.64, 0.72, noise(2, 9, 13))                                       # flaked paint: a step down to rougher render
    h = 0.6 + 0.12 * (mid - .5) + 0.1 * (fine - .5) - 0.12 * patch - 0.4 * crack
    return 0.86 + 0.16 * (big - .5) + 0.1 * (fine - .5) - 0.035 * patch - 0.22 * crack, 0.18 + 0.1 * mid, h
def brick():
    i, d, fu, fv = grid(4, 8, 0.5); m = ss(0.004, 0.013, d + (mid - .5) * 0.008)
    tone = cells(i, 21, 0.62, 1.0); chip = ss(0.74, 0.82, noise(10, 60, 22))
    return (0.42 + 0.08 * fine) * (1 - m) + m * (tone * (0.86 + 0.28 * (mid - .5) + 0.2 * (fine - .5)) - 0.14 * chip), 0.12 + 0.2 * m * tone, 0.25 + m * (0.5 + 0.12 * (fine - .5) + 0.1 * (tone - .8) - 0.2 * chip)
def glaze():
    i, d, fu, fv = grid(8, 8); m = ss(0.003, 0.008, d); t = cells(i, 31, 0.72, 1.0); gone = cells(i, 32) > 0.965
    e = 1 - ss(0.008, 0.02, d); lum = m * (t + 0.07 * (big - .5) + 0.08 * e) + (1 - m) * 0.42; lum = np.where(gone, 0.45 + 0.14 * mid, lum)
    return lum, np.where(gone, 0.1, 0.12 + 0.8 * m), np.where(gone, 0.2 + 0.1 * mid, 0.3 + 0.5 * ss(0.002, 0.016, d) + (cells(i, 33) - .5) * 0.06 * fu)
def majolica():
    """Four-tile rosettes: quarter circles, a petal and a dot, as a mender would lay the few tiles that survived."""
    i, d, fu, fv = grid(4, 4); row, col = np.floor(Y * 4), np.floor(X * 4); u = np.where(col % 2 == 0, 1 - fu, fu); v = np.where(row % 2 == 0, 1 - fv, fv)
    r = np.hypot(u, v); ring = ss(0.03, 0.0, np.abs(r - 0.72) - 0.045); a = np.arctan2(v, u); petal = ss(0.02, -0.02, r - 0.58 * np.abs(np.sin(2 * a)) ** 0.7); dot = ss(0.16, 0.14, r); cor = ss(0.2, 0.17, np.hypot(1 - u, 1 - v))
    ink = np.clip(ring + petal * 0.9 + dot + cor, 0, 1); m = ss(0.002, 0.008, d); t = cells(i, 41, 0.9, 1.0)
    return m * (t * (1.0 - 0.52 * ink) + 0.05 * (mid - .5)) + (1 - m) * 0.4, 0.12 + 0.75 * m, 0.3 + 0.5 * ss(0.002, 0.014, d)
def wood():
    v = Y * 4; r = np.floor(v); fv = v - r; d = np.minimum(fv, 1 - fv) / 4; off = cells(r, 51); x = (X + off) % 1
    grain = noise(6, 160, 52, ax=9.0, ay=0.6); g2 = noise(2, 30, 53, ax=7.0, ay=1.0); joint = np.minimum(x, 1 - x)
    m = ss(0.002, 0.009, np.minimum(d, joint)); nail = ss(0.008, 0.005, np.hypot(np.minimum(np.abs(x - .03), np.abs(x - .97)), (np.abs(fv - .5) - .28) / 4))
    lum = (cells(r, 54, 0.78, 1.0) + 0.4 * (grain - .5) + 0.22 * (g2 - .5)) * (0.4 + 0.6 * m) - 0.4 * nail
    return lum, 0.2 + 0.25 * grain + 0.3 * nail, 0.25 + 0.5 * m + 0.16 * (grain - .5) - 0.1 * nail
def metal():
    d = np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)); seam = ss(0.003, 0.009, d)
    riv = np.zeros((N, N))
    for k in range(8):
        for p, q in ((k / 8 + 1 / 16, 0.032), (k / 8 + 1 / 16, 0.968), (0.032, k / 8 + 1 / 16), (0.968, k / 8 + 1 / 16)): riv = np.maximum(riv, ss(0.011, 0.004, np.hypot(X - p, Y - q)))
    streak = noise(3, 90, 61, ax=1.0, ay=9.0); chip = ss(0.7, 0.75, noise(3, 50, 62)) ; scr = ss(0.8, 0.88, noise(20, 200, 63, ax=0.5, ay=6.0))
    lum = 0.9 + 0.12 * (big - .5) + 0.2 * (streak - .5) - 0.1 * chip + 0.1 * riv + 0.1 * scr * (1 - chip); return lum * (0.45 + 0.55 * seam), 0.55 + 0.25 * scr - 0.4 * chip + 0.1 * (fine - .5), 0.4 + 0.2 * seam + 0.3 * riv - 0.1 * chip
def paving():
    """Worn flagstones: rows of different heights, stones of different widths."""
    r = np.random.default_rng(71); hs = [0, .16, .30, .50, .64, .84, 1.0]; idm = np.zeros((N, N)); d = np.ones((N, N)); n = 0
    for a, b in zip(hs[:-1], hs[1:]):
        k = r.integers(3, 5); w = r.random(k) + 0.8; w = np.cumsum(w / w.sum()); off = r.random(); xs = (X + off) % 1; rows = (Y >= a) & (Y < b); lo = 0
        for hi in w:
            s = rows & (xs >= lo) & (xs < hi + 1e-9); dd = np.minimum(np.minimum(xs - lo, hi - xs), np.minimum(Y - a, b - Y)); d = np.where(s, dd, d); idm = np.where(s, n, idm); n += 1; lo = hi
    e = d + (mid - .5) * 0.012; m = ss(0.003, 0.014, e); t = cells(idm, 72, 0.74, 1.0); pit = ss(0.7, 0.78, noise(20, 90, 73))
    return m * (t + 0.2 * (mid - .5) + 0.16 * (fine - .5) - 0.12 * pit) + (1 - m) * 0.36, 0.22 + 0.25 * m * t, 0.2 + 0.5 * ss(0.0, 0.03, e) + 0.12 * (mid - .5) + (t - .87) * 0.4 - 0.1 * pit
def cloth():
    w = 0.5 + 0.25 * np.sin(X * 2 * np.pi * 64) * np.sign(np.sin(Y * 2 * np.pi * 32)) + 0.25 * np.sin(Y * 2 * np.pi * 64)
    st = ss(0.006, 0.003, np.abs((Y * 2 % 1) - .5) / 2) * (np.sin(X * 2 * np.pi * 24) > -0.2)                  # rows of running stitches
    fold = noise(1, 6, 81, ax=2.0); return 0.86 + 0.12 * (w - .5) + 0.2 * (fold - .5) + 0.16 * st, 0.08 + 0.1 * st, 0.45 + 0.12 * w + 0.25 * (fold - .5) + 0.18 * st
def moss():
    a, b = noise(14, 70, 91), noise(4, 18, 92); t = ss(0.35, 0.7, a); return 0.62 + 0.36 * t + 0.3 * (b - .5) + 0.12 * (fine - .5), 0.12 + 0.12 * t, 0.3 + 0.45 * t + 0.2 * (b - .5)
def parquet():
    """Herringbone."""
    k = 8; u, v = X * k, Y * k; i, j = np.floor(u), np.floor(v); s = (i - j) % 4; hor = s < 2
    # each block is 2 x 1: horizontal blocks start where s == 0, vertical ones where s == 3 (then 2)
    fu, fv = u - i, v - j; du = np.where(hor, np.where(s == 0, fu, 1 - fu), np.minimum(fu, 1 - fu)); dv = np.where(hor, np.minimum(fv, 1 - fv), np.where(s == 3, fv, 1 - fv)); d = np.minimum(du, dv) / k
    ax = np.where(hor, (i - (s == 1)) % k, i % k); ay = np.where(hor, j % k, (j - (s == 2)) % k); idm = ay * k + ax + 64 * hor
    g1, g2 = noise(6, 160, 101, ax=8.0, ay=.7), noise(6, 160, 102, ax=.7, ay=8.0); g = np.where(hor, g1, g2); m = ss(0.0012, 0.005, d)
    return (cells(idm, 103, 0.72, 1.0) + 0.34 * (g - .5)) * (0.45 + 0.55 * m), 0.42 + 0.25 * g * m, 0.3 + 0.45 * m + 0.1 * (g - .5)
def copper():
    """Patched copper: overlapping plates with rivets, and patina where the water runs."""
    i, d, fu, fv = grid(3, 4, 0.5); m = ss(0.002, 0.008, d); t = cells(i, 111, 0.66, 1.0); pat = ss(0.52, 0.66, noise(2, 20, 112, ax=1.6, ay=.6))
    cu, cv = np.minimum(fu, 1 - fu) / 3, np.minimum(fv, 1 - fv) / 4; riv = ss(0.012, 0.006, np.hypot(cu - .025, cv - .025)); return m * (t + 0.14 * (mid - .5) - 0.12 * pat + 0.16 * riv) + (1 - m) * 0.35, 0.72 - 0.5 * pat + 0.1 * (t - .8), 0.35 + 0.15 * t + 0.25 * m + 0.25 * riv
def hexa():
    """Small hexagonal floor tiles; a few darker ones make flowers."""
    ny = 8; nx = 14; best = np.full((N, N), 9.0); sec = best.copy(); idm = np.zeros((N, N)); k = 0
    for r_ in range(-1, ny + 1):
        for c in range(-1, nx + 1):
            cx, cy = (c + .5 * (c % 2 * 0)) / nx, (r_ + (.5 if c % 2 else 0)) / ny; dx = (X - cx) * nx * 0.866; dy = (Y - cy) * ny
            q = np.maximum(np.abs(dy), np.abs(dy) * .5 + np.abs(dx) * .866); s = q < best; sec = np.where(s, best, np.minimum(sec, q)); best = np.where(s, q, best); idm = np.where(s, (r_ % ny) * nx + c % nx, idm)
    m = ss(0.0, 0.06, sec - best); t = cells(idm, 121, 0.8, 1.0); dark = np.isin(idm % nx, (3, 10)) & np.isin(idm // nx, (1, 5)); dark2 = np.isin(idm % nx, (6, 13)) & np.isin(idm // nx, (3, 7))
    return m * (t * np.where(dark | dark2, 0.78, 1.0) + 0.08 * (mid - .5)) + (1 - m) * 0.42, 0.15 + 0.5 * m, 0.3 + 0.45 * m
def scales():
    """Rounded roof tiles, each row overlapping the next."""
    ny, nx = 8, 8; lum = np.zeros((N, N)); h = np.zeros((N, N)); done = np.zeros((N, N), bool)
    for r_ in range(ny + 1, -2, -1)[::-1]:
        v = Y * ny - r_; u = (X * nx + (.5 if r_ % 2 else 0)) % nx; c = np.floor(u); fu = u - c - .5; edge = 1.0 + np.sqrt(np.clip(.25 - fu * fu, 0, 1)) * 1.0
        s = (v >= 0) & (v < edge) & ~done; t = cells((r_ % ny) * nx + c, 131, 0.7, 1.0); k = np.clip(v / 1.5, 0, 1); lum = np.where(s, t * (0.55 + 0.5 * k), lum); h = np.where(s, 0.2 + 0.6 * k, h); done |= s
    return lum + 0.12 * (fine - .5), 0.3 + 0 * X, h
def grime():
    """Not a surface: brightness = puddle map (low = water stands here), gloss = drips, height = soft dirt."""
    return noise(1, 6, 141), noise(3, 60, 142, ax=1.0, ay=7.0), noise(2, 24, 143)

FN = [plaster, brick, glaze, majolica, wood, metal, paving, cloth, moss, parquet, copper, hexa, scales, grime]
def png(path, a):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); h, w = a.shape; raw = b''.join(b'\0' + a[y].tobytes() for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))
if __name__ == '__main__':
    tmp = sys.argv[1] if len(sys.argv) > 1 else '/tmp'; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'textures', 'surfaces.webp'); os.makedirs(os.path.dirname(out), exist_ok=True)
    soft = lambda f: (lambda a: (0.52 + 0.45 * a[0], a[1], a[2]))(f()) if f is moss else f()          # grass stays calm from afar
    rows = [np.hstack(soft(f)) for f in FN]; p = os.path.join(tmp, 'surfaces.png'); png(p, np.vstack(rows))
    subprocess.run(['cwebp', '-quiet', '-q', '62', '-m', '6', p, '-o', out], check=True); print('surfaces.webp', os.path.getsize(out), 'bytes,', len(FN), 'layers')
