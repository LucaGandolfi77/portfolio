"""Turn the raw clips of fetch.py into the small files the page loads.

    python pipeline/build.py RAW_DIR

Writes into projects/ombra-fidenza/data/:

* heat.png     summer surface-temperature anomaly, 30 m, coloured
* canopy.png   tree canopy (>= 3 m) from the 1 m height map, 4 m
* cells.json   250 m cells: heat, canopy, NDVI, built-up share, OSM trees
* streets.json named streets: heat and canopy along the street
* places.json  schools: heat and canopy within 150 m
* base.json    buildings, streets, railways, water and OSM trees to draw
* stats.json   sources, dates, correlations and the numbers quoted on the page

Inputs from the repository: projects/fidenza-3d/data/fidenza-city.json
(OSM + DBTR) and the OSM trees saved by fetch.py (RAW_DIR/osm_green.json).

"""

import json
import sys
from datetime import date
from pathlib import Path

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import reproject

sys.path.insert(0, str(Path(__file__).resolve().parent))
from grid import CRS_LOCAL, ORIGIN, X0, X1, Y0, Y1, grid  # noqa: E402

RAW = Path(sys.argv[1])
HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "data"
OUT.mkdir(exist_ok=True)
CITY = HERE.parent / "fidenza-3d" / "data" / "fidenza-city.json"
GREEN = RAW / "osm_green.json"
manifest = json.loads((RAW / "manifest.json").read_text())

M_LAT = 111320
M_LON = 111320 * np.cos(np.radians(ORIGIN["lat"]))


def read(name):
    with rasterio.open(RAW / name) as src:
        return src.read(1).astype("float32"), src.transform


def to_res(arr, src_res, dst_res, resampling):
    t_src, _, _ = grid(src_res)
    t_dst, w, h = grid(dst_res)
    dst = np.full((h, w), np.nan, dtype="float32")
    reproject(arr, dst, src_transform=t_src, src_crs=CRS_LOCAL, dst_transform=t_dst,
              dst_crs=CRS_LOCAL, src_nodata=np.nan, dst_nodata=np.nan, resampling=resampling)
    return dst


def rc(x, y, res):
    """Row, column of local metres (x east, y north) on the grid at `res`."""
    return ((Y1 - np.asarray(y)) / res).astype(int), ((np.asarray(x) - X0) / res).astype(int)


# ------------------------------------------------------------ heat (30 m)
scenes = manifest["landsat"]
stack = np.stack([read(s["file"])[0] for s in scenes])
# Each pass has its own weather: compare places within the same pass.
anom = stack - np.nanmedian(stack, axis=(1, 2), keepdims=True)
heat = np.nanmedian(anom, axis=0)            # °C above (+) or below (-) the town's median
heat_abs = np.nanmedian(stack, axis=0)       # typical °C of the ground at about 12:00
heat_n = np.isfinite(anom).sum(axis=0)
heat[heat_n < 5] = np.nan

# ---------------------------------------------------------- canopy (2 m)
chm, _ = read("canopy_height_2m.tif")
tree2 = (chm >= 3).astype("float32")         # crown of a tree or tall shrub
canopy10 = to_res(tree2, 2, 10, Resampling.average)
canopy30 = to_res(tree2, 2, 30, Resampling.average)

ndvi = np.nanmedian(np.stack([read(s["file"])[0] for s in manifest["sentinel2"]]), axis=0)
wc, _ = read("worldcover_2021.tif")
built10 = (wc == 50).astype("float32")

# --------------------------------------------------------------- city data
city = json.loads(CITY.read_text())
green = json.loads(GREEN.read_text())["elements"]


def local(lat, lon):
    return round((lon - ORIGIN["lon"]) * M_LON, 1), round((lat - ORIGIN["lat"]) * M_LAT, 1)


inside = lambda x, y: X0 <= x < X1 and Y0 <= y < Y1  # noqa: E731
osm_trees = []
for e in green:
    if e["type"] == "node" and e.get("tags", {}).get("natural") == "tree":
        x, y = local(e["lat"], e["lon"])
        if inside(x, y):
            t = e["tags"]
            osm_trees.append({"id": e["id"], "x": x, "y": y,
                              "species": t.get("species:it") or t.get("species") or t.get("genus") or "",
                              "leaf": t.get("leaf_type", ""), "h": t.get("height", "")})
tree_rows = []
for e in green:
    if e["type"] == "way" and e.get("tags", {}).get("natural") == "tree_row":
        pts = [local(p["lat"], p["lon"]) for p in e["geometry"]]
        if any(inside(*p) for p in pts):
            tree_rows.append([c for p in pts for c in p])

# ------------------------------------------------------------- 250 m cells
CELL = 250
nx, ny = int((X1 - X0) // CELL), int((Y1 - Y0) // CELL)
k10, k30 = CELL // 10, CELL // 30  # 25 and 8 (30 m cells: 240 m, close enough)
cells = []
tr, tc = rc([t["x"] for t in osm_trees], [t["y"] for t in osm_trees], CELL)
for j in range(ny):
    for i in range(nx):
        sl10 = np.s_[j * k10:(j + 1) * k10, i * k10:(i + 1) * k10]
        x_mid, y_mid = X0 + (i + 0.5) * CELL, Y1 - (j + 0.5) * CELL
        r30, c30 = rc(x_mid, y_mid, 30)
        sl30 = np.s_[max(r30 - 4, 0):r30 + 4, max(c30 - 4, 0):c30 + 4]
        h = heat[sl30]
        if not np.isfinite(h).any():
            continue
        cells.append({
            "i": i, "j": j,
            "heat": round(float(np.nanmean(h)), 2),
            "abs": round(float(np.nanmean(heat_abs[sl30])), 1),
            "canopy": round(float(np.nanmean(canopy10[sl10])), 3),
            "ndvi": round(float(np.nanmean(ndvi[sl10])), 3),
            "built": round(float(np.nanmean(built10[sl10])), 3),
            "trees": int(((tr == j) & (tc == i)).sum()),
        })

urban = [c for c in cells if c["built"] >= 0.4]


def pearson(a, b):
    return float(np.corrcoef(a, b)[0, 1])


def spearman(a, b):
    ra = np.argsort(np.argsort(a))
    rb = np.argsort(np.argsort(b))
    return pearson(ra, rb)


cx = np.array([c["canopy"] for c in urban])
cy = np.array([c["heat"] for c in urban])
cb = np.array([c["built"] for c in urban])
slope, intercept = np.polyfit(cx, cy, 1)
# Partial check: does canopy still matter once the share of built-up land is fixed?
A = np.column_stack([cx, cb, np.ones_like(cx)])
coef_cb, *_ = np.linalg.lstsq(A, cy, rcond=None)

# ------------------------------------------------------------------ streets
STREET_KINDS = {"residential", "tertiary", "secondary", "primary", "unclassified",
                "pedestrian", "living_street"}


def sample(pts, step=10):
    xs, ys = [], []
    for a in range(0, len(pts) - 2, 2):
        x0, z0, x1, z1 = pts[a], pts[a + 1], pts[a + 2], pts[a + 3]
        n = max(int(np.hypot(x1 - x0, z1 - z0) // step), 1)
        for s in range(n):
            f = s / n
            xs.append(x0 + (x1 - x0) * f)
            ys.append(-(z0 + (z1 - z0) * f))
    return np.array(xs), np.array(ys)


def length(pts):
    return float(sum(np.hypot(pts[a + 2] - pts[a], pts[a + 3] - pts[a + 1]) for a in range(0, len(pts) - 2, 2)))


streets = {}
for r in city["roads"]:
    if r["kind"] not in STREET_KINDS or not r["name"]:
        continue
    s = streets.setdefault(r["name"], {"name": r["name"], "kind": r["kind"], "len": 0.0, "xs": [], "ys": [], "ways": []})
    xs, ys = sample(r["pts"])
    s["xs"].append(xs)
    s["ys"].append(ys)
    s["len"] += length(r["pts"])
    s["ways"].append([round(v) for v in r["pts"]])

H, W = heat.shape
H2, W2 = tree2.shape
pad = 4  # 2 m pixels: about 8 m either side of the centreline
street_out = []
for s in streets.values():
    xs, ys = np.concatenate(s["xs"]), np.concatenate(s["ys"])
    ok = (xs > X0) & (xs < X1) & (ys > Y0) & (ys < Y1)
    xs, ys = xs[ok], ys[ok]
    if s["len"] < 150 or len(xs) < 10:
        continue
    r30, c30 = rc(xs, ys, 30)
    hv = heat[np.clip(r30, 0, H - 1), np.clip(c30, 0, W - 1)]
    r2, c2 = rc(xs, ys, 2)
    cov = []
    for a, b in zip(r2, c2):
        win = tree2[max(a - pad, 0):min(a + pad + 1, H2), max(b - pad, 0):min(b + pad + 1, W2)]
        cov.append(win.mean())
    street_out.append({
        "name": s["name"], "kind": s["kind"], "len": round(s["len"]),
        "heat": round(float(np.nanmean(hv)), 2), "canopy": round(float(np.mean(cov)), 3),
        "ways": s["ways"],
    })
# Hot and bare: above the town's median heat and almost no shade over the street.
for s in street_out:
    s["score"] = round(s["heat"] - 6 * s["canopy"], 2)
street_out.sort(key=lambda s: -s["score"])

# ------------------------------------------------------------------- schools
schools = {}
for p in city["places"]:
    if p.get("kind") in ("school", "kindergarten") or p.get("category") == "school":
        schools[p["name"] or p["id"]] = (p["x"], -p["z"])
for a in city["areas"]:
    if a["kind"] == "school":
        xs, zs = a["poly"][0::2], a["poly"][1::2]
        schools.setdefault(a["name"] or f"Scuola {a['id']}", (float(np.mean(xs)), -float(np.mean(zs))))
places = []
for name, (x, y) in schools.items():
    if not inside(x, y):
        continue
    r30, c30 = rc(x, y, 30)
    rr = 5  # 150 m in 30 m pixels
    hv = heat[max(r30 - rr, 0):r30 + rr + 1, max(c30 - rr, 0):c30 + rr + 1]
    r2, c2 = rc(x, y, 2)
    win = tree2[max(r2 - 75, 0):r2 + 76, max(c2 - 75, 0):c2 + 76]
    places.append({"name": name, "x": round(x), "y": round(y),
                   "heat": round(float(np.nanmean(hv)), 2), "canopy": round(float(win.mean()), 3)})
places.sort(key=lambda p: -p["heat"])


# ------------------------------------------------------------------- images
def ramp(v, stops):
    """Linear colour ramp; stops = [(value, (r, g, b)), ...]."""
    vals = np.array([s[0] for s in stops])
    out = np.zeros(v.shape + (3,), dtype="float32")
    for ch in range(3):
        out[..., ch] = np.interp(v, vals, [s[1][ch] for s in stops])
    return out


def write_png(path, rgba):
    h, w, _ = rgba.shape
    with rasterio.open(path, "w", driver="PNG", width=w, height=h, count=4, dtype="uint8") as dst:
        for b in range(4):
            dst.write(rgba[..., b], b + 1)
    print(f"  {path.name}  {path.stat().st_size / 1e3:.0f} KB")


# Diverging: cooler than the town's median in teal, hotter in orange-red.
HEAT_STOPS = [(-6, (38, 110, 150)), (-3, (120, 180, 190)), (0, (245, 240, 225)),
              (3, (240, 150, 80)), (6, (200, 50, 40)), (9, (120, 20, 40))]
rgb = ramp(np.nan_to_num(heat, nan=0), HEAT_STOPS)
alpha = np.where(np.isfinite(heat), 255, 0)
write_png(OUT / "heat.png", np.dstack([rgb, alpha]).astype("uint8"))

canopy4 = to_res(tree2, 2, 4, Resampling.average)
a = np.clip(canopy4 * 1.4, 0, 1)
can_rgba = np.zeros(canopy4.shape + (4,), dtype="uint8")
can_rgba[..., 0], can_rgba[..., 1], can_rgba[..., 2] = 34, 120, 60
can_rgba[..., 3] = (a * 230).astype("uint8")
write_png(OUT / "canopy.png", can_rgba)

# --------------------------------------------------------------- base map
base = {
    "buildings": [[round(v) for v in b["poly"]] for b in city["buildings"]],
    "roads": [{"k": r["kind"], "w": r.get("w", 4), "p": [round(v) for v in r["pts"]]}
              for r in city["roads"] if r["kind"] not in ("footway", "path", "track", "cycleway", "service")],
    "rail": [[round(v) for v in r["pts"]] for r in city["railways"]],
    "water": [{"w": w.get("w", 2), "p": [round(v) for v in w["pts"]]} for w in city["waterways"]],
    "trees": osm_trees,
    "treeRows": [[round(v, 1) for v in row] for row in tree_rows],
}


def dump(name, obj):
    path = OUT / name
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    print(f"  {name}  {path.stat().st_size / 1e3:.0f} KB")


dump("base.json", base)
dump("cells.json", {"cell": CELL, "x0": X0, "y1": Y1, "cells": cells})
dump("streets.json", street_out)
dump("places.json", places)

stats = {
    "built": date.today().isoformat(),
    "extent": {"x0": X0, "x1": X1, "y0": Y0, "y1": Y1, "origin": ORIGIN},
    "images": {"heat": {"res": 30, "w": W, "h": H}, "canopy": {"res": 4, "w": canopy4.shape[1], "h": canopy4.shape[0]}},
    "heatStops": HEAT_STOPS,
    "landsat": scenes,
    "sentinel2": manifest["sentinel2"],
    "town": {
        "median_c": round(float(np.nanmedian(heat_abs)), 1),
        "p95_c": round(float(np.nanpercentile(heat_abs, 95)), 1),
        "canopy_share": round(float(tree2.mean()), 3),
        "osm_trees": len(osm_trees), "osm_tree_rows": len(tree_rows),
    },
    "urban": {
        "cells": len(urban), "min_built": 0.4,
        "pearson": round(pearson(cx, cy), 2), "spearman": round(spearman(cx, cy), 2),
        "slope_per_10pct": round(float(slope) * 0.1, 2),
        "slope_per_10pct_given_built": round(float(coef_cb[0]) * 0.1, 2),
        "built_per_10pct_given_canopy": round(float(coef_cb[1]) * 0.1, 2),
        "least_canopy_q": round(float(np.mean(cy[cx <= np.quantile(cx, 0.25)])), 2),
        "most_canopy_q": round(float(np.mean(cy[cx >= np.quantile(cx, 0.75)])), 2),
    },
}
dump("stats.json", stats)
print(json.dumps({k: stats[k] for k in ("town", "urban")}, indent=1))
print("hot & bare:", [(s["name"], s["heat"], s["canopy"]) for s in street_out[:8]])
print("schools:", [(p["name"], p["heat"], p["canopy"]) for p in places[:8]])
