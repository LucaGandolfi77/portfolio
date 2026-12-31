"""
Mescola lampade, cielo e rimbalzo del sole di bake_light.py e scrive le due immagini del gioco:
terreno, e volume come mosaico (6 direzioni in riga × quote in colonna).
I valori sono codificati come radice quadrata di luce/massimo. Il volume è
già moltiplicato per π, come l'irradianza di three.js.
"""
import json
import os
import sys

import bpy
import numpy as np

WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "light")
NAME = sys.argv[sys.argv.index("--") + 1]
# quanto pesa il cielo (tinta lineare) e quanto le lampade: si regola a occhio
# `mute` toglie colore alle lampade: gli occhi si abituano, e sete e volti restano leggibili
# di giorno il cielo vale quanto le luci diffuse che sostituisce (World.buildLighting e
# la mappa d'ambiente): il selciato aperto resta com'era, e non c'è stacco ai bordi
MIX = {
    "alba": dict(sky=(0.510, 0.454, 0.397)),
    "piazza": dict(sky=(0.376, 0.486, 0.523)),
    "giardino": dict(mute=0.0, lamps=1.6, sky=(0.435, 0.510, 0.506)),
    # meno il controluce, che sotto la pioggia resta in tempo reale
    "pioggia": dict(mute=0.2, lamps=3.2, sky=(0.275, 0.335, 0.390)),
    "lanterne": dict(mute=0.3, lamps=2.3, sky=(0.072, 0.118, 0.195)),
}


def smooth(a, axis, passes=1):
    for _ in range(passes):
        a = (np.roll(a, 1, axis) + 2 * a + np.roll(a, -1, axis)) / 4
    return a


def fill(a, bad):
    """Riempie i punti chiusi negli oggetti con la media dei vicini validi."""
    good = (~bad).astype(np.float32)
    a = a * good[..., None]
    for _ in range(24):
        if good.all():
            break
        num, den = np.zeros_like(a), np.zeros_like(good)
        for axis in range(good.ndim):
            for step in (1, -1):
                s = np.roll(good, step, axis)
                edge = [slice(None)] * good.ndim
                edge[axis] = 0 if step == 1 else -1
                s[tuple(edge)] = 0
                num += np.roll(a, step, axis) * s[..., None]
                den += s
        new = (good == 0) & (den > 0)
        a[new] = num[new] / den[new][..., None]
        good[new] = 1
    return a


def fill_facing(a, bad, axis, step):
    """Prima dal vicino verso cui guarda la direzione: davanti a un muro o sopra un tetto c'è la luce giusta."""
    a, bad = a.copy(), bad.copy()
    n = a.shape[axis]
    for i in (range(n - 2, -1, -1) if step == 1 else range(1, n)):
        here, there = [slice(None)] * 3, [slice(None)] * 3
        here[axis], there[axis] = i, i + step
        here, there = tuple(here), tuple(there)
        take = bad[here] & ~bad[there]
        a[here] = np.where(take[..., None], a[there], a[here])
        bad[here] &= ~take
    return fill(a, bad)


def save(name, rgb):
    h, w = rgb.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False, is_data=True)
    im.pixels.foreach_set(np.dstack([rgb, np.ones((h, w), np.float32)]).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(WORK, f"{NAME}-{name}.png")
    im.file_format = 'PNG'
    im.save()


raw = np.load(os.path.join(WORK, f"{NAME}.npz"))
mix = MIX[NAME]
sky = np.array(mix["sky"], np.float32)


def lamps(a):
    grey = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    return (a * (1 - mix["mute"]) + grey[..., None] * mix["mute"]) * mix["lamps"]


def srgb(hexv):
    c = np.array([(hexv >> s & 255) / 255 for s in (16, 8, 0)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def total(what):
    out = raw[f"{what}_sky"] * sky
    if f"{what}_lamps" in raw:
        out = out + lamps(raw[f"{what}_lamps"])
    if f"{what}_sun" in raw:
        # stesso colore e stessa forza del sole in tempo reale (sunOf): non si regola a occhio
        sun = scene["sun"]
        tint = (srgb(sun["color"]) * (1 - sun["white"]) + sun["white"]) * sun["power"]
        out = out + raw[f"{what}_sun"] * tint.astype(np.float32)
    return out * np.pi


scene = json.load(open(os.path.join(WORK, f"{NAME}.json")))
ground, volume = total("ground"), total("volume")
# sotto gli oggetti appoggiati non arriva luce: si prende dai bordi, mai nero pieno
lum = raw["ground_sky"].mean(axis=2)
# anche i due texel attorno (8 cm), mezzi coperti: farebbero un orlo nero a denti di sega
under = lum < 0.02
for _ in range(2):
    under = under | np.roll(under, 1, 0) | np.roll(under, -1, 0) | np.roll(under, 1, 1) | np.roll(under, -1, 1)
ground = fill(ground, under)
ground = smooth(smooth(ground, 0), 1)
# chiusi: lo dicono i raggi, oppure non arriva niente da nessuna parte
shut = raw["mask"] | (sum(raw[k].sum(axis=(0, 4)) for k in raw.files if k.startswith("volume") and k != "volume_sun") < 0.02)
# e i punti quasi dentro una fiamma: accecano tutto ciò che sta entro un metro
grid = scene["volume"]
ys, zs, xs = np.meshgrid(*(grid["min"][a] + np.arange(grid["size"][a]) * grid["step"][a] for a in (1, 2, 0)), indexing="ij")
for lamp in scene["lamps"]:
    shut |= (xs - lamp["x"]) ** 2 + (ys - lamp["y"]) ** 2 + (zs - lamp["z"]) ** 2 < 0.7 ** 2
# assi dell'array (y, z, x); direzioni +x −x +y −y +z −z. Chi ha un tetto subito sopra
# prende la luce dall'alto da sopra il tetto: è il tetto che la legge
facing = [(2, 1), (2, -1), (0, 1), (0, -1), (1, 1), (1, -1)]
volume = np.stack([fill_facing(volume[d], shut | raw["lid"] if d == 2 else shut, *facing[d]) for d in range(6)])
gmax = float(np.percentile(ground, 99.8))
vmax = float(np.percentile(volume, 99.8))
save("ground", np.sqrt(np.clip(ground / gmax, 0, 1)))
six, ny, nz, nx = volume.shape[:4]
# riga in alto dell'immagine = v massima: direzione d e z crescono con v
atlas = volume.transpose(0, 2, 1, 3, 4).reshape(six * nz, ny * nx, 3)
save("volume", np.sqrt(np.clip(atlas / vmax, 0, 1)))
json.dump({"ground": round(gmax, 4), "volume": round(vmax, 4)}, open(os.path.join(WORK, f"{NAME}-meta.json"), "w"))
print(f"[light] terreno max {gmax:.3f} media {ground.mean():.3f}, volume max {vmax:.3f} media {volume.mean():.3f}")
