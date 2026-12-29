"""
Mescola lampade e cielo di bake_light.py e scrive le due immagini del gioco:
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
MIX = {"lanterne": dict(mute=0.3, lamps=2.3, sky=(0.072, 0.118, 0.195))}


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


ground = (lamps(raw["ground_lamps"]) + raw["ground_sky"] * sky) * np.pi
volume = (lamps(raw["volume_lamps"]) + raw["volume_sky"] * sky) * np.pi
# sotto gli oggetti appoggiati non arriva luce: si prende dai bordi, mai nero pieno
lum = raw["ground_sky"].mean(axis=2)
ground = fill(ground, lum < 0.02)
ground = smooth(smooth(ground, 0), 1)
# chiusi: lo dicono i raggi, oppure non arriva niente da nessuna parte
shut = raw["mask"] | ((raw["volume_sky"].sum(axis=(0, 4)) + raw["volume_lamps"].sum(axis=(0, 4))) < 0.02)
# e i punti quasi dentro una fiamma: accecano tutto ciò che sta entro un metro
scene = json.load(open(os.path.join(WORK, f"{NAME}.json")))
grid = scene["volume"]
ys, zs, xs = np.meshgrid(*(grid["min"][a] + np.arange(grid["size"][a]) * grid["step"][a] for a in (1, 2, 0)), indexing="ij")
for lamp in scene["lamps"]:
    shut |= (xs - lamp["x"]) ** 2 + (ys - lamp["y"]) ** 2 + (zs - lamp["z"]) ** 2 < 0.7 ** 2
volume = np.stack([fill(volume[d], shut) for d in range(6)])
gmax = float(np.percentile(ground, 99.8))
vmax = float(np.percentile(volume, 99.8))
save("ground", np.sqrt(np.clip(ground / gmax, 0, 1)))
six, ny, nz, nx = volume.shape[:4]
# riga in alto dell'immagine = v massima: direzione d e z crescono con v
atlas = volume.transpose(0, 2, 1, 3, 4).reshape(six * nz, ny * nx, 3)
save("volume", np.sqrt(np.clip(atlas / vmax, 0, 1)))
json.dump({"ground": round(gmax, 4), "volume": round(vmax, 4)}, open(os.path.join(WORK, f"{NAME}-meta.json"), "w"))
print(f"[light] terreno max {gmax:.3f} media {ground.mean():.3f}, volume max {vmax:.3f} media {volume.mean():.3f}")
