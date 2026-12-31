"""Tiling surfaces, computed: blender -b -P textures.py -- outdir. sabbia (RG normal of wind ripples, B height), sale (RG normal of salt plates, B cracks), logorio (R rust, G streaks, B grain), rumore (soft noise for dust and clouds)."""
import bpy, numpy as np, sys
out = sys.argv[-1]; N = 512; rng = np.random.default_rng(5); X, Y = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
def noise(f, seed, oct=5, gain=.5, ay=1):
    """tiling noise from random phases"""
    r = np.random.default_rng(seed); o = np.zeros((N, N)); a = 1; t = 0
    for k in range(oct):
        g = r.random((f * ay, f)); u, v = X * f, Y * f * ay; i, j = u.astype(int), v.astype(int); a0, b0 = u - i, v - j; a0 = a0 * a0 * (3 - 2 * a0); b0 = b0 * b0 * (3 - 2 * b0); G = lambda p, q: g[p % (f * ay), q % f]; o += a * ((G(j, i) * (1 - a0) + G(j, i + 1) * a0) * (1 - b0) + (G(j + 1, i) * (1 - a0) + G(j + 1, i + 1) * a0) * b0); t += a; a *= gain; f *= 2
    return o / t
def normal(h, k): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); return -dx / l * .5 + .5, -dy / l * .5 + .5
def save(n, r, g, b): im = bpy.data.images.new(n, N, N, alpha=False); im.colorspace_settings.name = 'Non-Color'; p = np.ones((N, N, 4), np.float32); p[..., 0], p[..., 1], p[..., 2] = r, g, b; im.pixels.foreach_set(np.clip(p, 0, 1).ravel()); im.filepath_raw = f'{out}/{n}.png'; im.file_format = 'PNG'; im.save()
w = noise(3, 1, 4) * 1.5 + noise(12, 2, 3) * .16; ph = (Y * 26 + w * 3.4) % 1; rip = np.where(ph < .7, ph / .7, (1 - ph) / .3); rip = rip * rip * (3 - 2 * rip) * (.45 + .8 * noise(4, 3, 3)); h = rip * .9 + noise(64, 4, 3) * .25; r, g = normal(h, 2.4); save('sabbia', r, g, h / 1.3)
P = rng.random((44, 2)); D1 = np.full((N, N), 9.); D2 = np.full((N, N), 9.); jx = X + (noise(8, 7, 4) - .5) * .05; jy = Y + (noise(8, 8, 4) - .5) * .05
for px, py in P:
    dx = np.abs(jx - px) % 1; dx = np.minimum(dx, 1 - dx); dy = np.abs(jy - py) % 1; dy = np.minimum(dy, 1 - dy); d = np.sqrt(dx * dx + dy * dy); m = d < D1; D2 = np.where(m, D1, np.minimum(D2, d)); D1 = np.where(m, d, D1)
e = D2 - D1; crack = np.clip(1 - e / .012, 0, 1); lip = np.exp(-((e - .016) / .010) ** 2); h = lip * .8 - crack * .7 + noise(32, 9, 4) * .5; r, g = normal(h, 2.2); save('sale', r, g, 1 - crack * .8 - (1 - noise(6, 10, 4)) * .25)
ru = noise(5, 11, 6, .58); st = noise(40, 12, 4, .6, 1); st = noise(48, 13, 2, .5) * 0 + np.repeat(noise(32, 14, 4)[:1], N, 0) * .5 + noise(24, 15, 4, .5) * .5; save('logorio', np.clip((ru - .34) * 2.4, 0, 1), np.clip((st - .3) * 2.2, 0, 1), noise(90, 16, 3))
save('rumore', noise(4, 17, 6, .55), noise(3, 18, 5, .5), noise(16, 19, 4)); print('TEX')
