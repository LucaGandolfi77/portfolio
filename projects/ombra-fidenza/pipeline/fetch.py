"""Download the satellite layers of Ombra di Fidenza, clipped to the town.

Only the window over Fidenza is read from each cloud-optimised GeoTIFF and
resampled onto the analysis grid (grid.py), so a few MB arrive instead of
whole scenes. No account or key is needed:

* Landsat 8/9 Collection 2 Level-2, surface temperature (USGS, public
  domain), through the Microsoft Planetary Computer STAC (anonymous signing).
* Sentinel-2 L2A (Copernicus, free and open), through the Planetary Computer.
* ESA WorldCover 2021 v200 (CC BY 4.0), on AWS.
* Meta / WRI global canopy height 1 m (CC BY 4.0), on AWS.
* OpenStreetMap trees of the comune (ODbL), through Overpass.

    python pipeline/fetch.py OUT_DIR

Raw clips go to OUT_DIR (keep it outside the repository); build.py turns
them into the small files the page loads.
"""

import json
import math
import sys
from pathlib import Path

import numpy as np
import planetary_computer
import rasterio
from pystac_client import Client
from rasterio.enums import Resampling
from rasterio.warp import reproject, transform_bounds

sys.path.insert(0, str(Path(__file__).resolve().parent))
from grid import BBOX, CRS_LOCAL, grid  # noqa: E402

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "raw")
OUT.mkdir(parents=True, exist_ok=True)
AOI = {
    "type": "Polygon",
    "coordinates": [[[BBOX["w"], BBOX["s"]], [BBOX["e"], BBOX["s"]], [BBOX["e"], BBOX["n"]],
                     [BBOX["w"], BBOX["n"]], [BBOX["w"], BBOX["s"]]]],
}


def clip(href, res, resampling, dtype="float32", nodata=np.nan, src_nodata=None, **env):
    """Read `href` resampled onto the analysis grid at `res` metres."""
    transform, width, height = grid(res)
    dst = np.full((height, width), nodata, dtype=dtype)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="4",
                      GDAL_HTTP_RETRY_DELAY="2", **env):
        with rasterio.open(href) as src:
            # Read only the window that covers the town (plus a margin).
            l, b, r, t = transform_bounds(CRS_LOCAL, src.crs, *_bounds(), densify_pts=21)
            win = rasterio.windows.from_bounds(l, b, r, t, src.transform).round_offsets().round_lengths()
            win = win.intersection(rasterio.windows.Window(0, 0, src.width, src.height))
            data = src.read(1, window=win, boundless=False)
            reproject(
                data, dst,
                src_transform=src.window_transform(win), src_crs=src.crs,
                src_nodata=src_nodata if src_nodata is not None else src.nodata,
                dst_transform=transform, dst_crs=CRS_LOCAL, dst_nodata=nodata,
                resampling=resampling,
            )
    return dst


def _bounds(margin=200):
    from grid import X0, X1, Y0, Y1
    return X0 - margin, Y0 - margin, X1 + margin, Y1 + margin


def save(name, arr, res, meta=None):
    transform, width, height = grid(res)
    path = OUT / f"{name}.tif"
    with rasterio.open(path, "w", driver="GTiff", width=width, height=height, count=1,
                       dtype=arr.dtype, crs=CRS_LOCAL, transform=transform,
                       compress="deflate", nodata=np.nan if arr.dtype.kind == "f" else None) as dst:
        dst.write(arr, 1)
        if meta:
            dst.update_tags(**{k: str(v) for k, v in meta.items()})
    print(f"  {path.name}  {path.stat().st_size / 1e6:.1f} MB")


# --------------------------------------------------------------- Landsat
def landsat():
    """Summer surface temperature (°C), one clip per clear scene, 2023-2025."""
    cat = Client.open("https://planetarycomputer.microsoft.com/api/stac/v1",
                      modifier=planetary_computer.sign_inplace)
    items = []
    for year in (2023, 2024, 2025):
        found = cat.search(collections=["landsat-c2-l2"], intersects=AOI,
                           datetime=f"{year}-06-01/{year}-08-31",
                           query={"eo:cloud_cover": {"lt": 20}, "platform": {"in": ["landsat-8", "landsat-9"]}})
        items += list(found.items())
    items.sort(key=lambda i: i.datetime)
    print(f"Landsat: {len(items)} summer scenes with < 20% clouds")
    log = []
    for it in items:
        st = clip(it.assets["lwir11"].href, 30, Resampling.bilinear, src_nodata=0)
        qa = clip(it.assets["qa_pixel"].href, 30, Resampling.nearest, dtype="float32", src_nodata=1)
        # Collection 2 scale: K = DN * 0.00341802 + 149.0
        c = st * 0.00341802 + 149.0 - 273.15
        q = np.nan_to_num(qa, nan=1).astype(np.uint16)
        bad = (q & (1 << 0)) | (q & (1 << 1)) | (q & (1 << 3)) | (q & (1 << 4)) | (q & (1 << 5))
        c[(bad > 0) | ~np.isfinite(st) | (st == 0)] = np.nan
        clear = float(np.isfinite(c).mean())
        if clear < 0.9:
            print(f"  skip {it.id}: only {clear:.0%} of the town is clear")
            continue
        name = f"lst_{it.datetime:%Y%m%d}_{it.properties['platform'][-1]}"
        save(name, c.astype("float32"), 30, {"scene": it.id, "datetime": it.datetime.isoformat()})
        log.append({"file": f"{name}.tif", "scene": it.id, "date": f"{it.datetime:%Y-%m-%d}",
                    "time_utc": f"{it.datetime:%H:%M}", "platform": it.properties["platform"],
                    "clear": round(clear, 3), "mean_c": round(float(np.nanmean(c)), 2)})
    return log


# ------------------------------------------------------------ Sentinel-2
def sentinel2():
    """NDVI (10 m) from a few clear July scenes of 2025."""
    # Planetary Computer hosts the same ESA products in Europe (Earth Search's
    # bucket in us-west-2 answered at a few KB/s from here).
    cat = Client.open("https://planetarycomputer.microsoft.com/api/stac/v1",
                      modifier=planetary_computer.sign_inplace)
    found = cat.search(collections=["sentinel-2-l2a"], intersects=AOI,
                       datetime="2025-06-15/2025-08-15", query={"eo:cloud_cover": {"lt": 5}},
                       sortby=[{"field": "eo:cloud_cover", "direction": "asc"}], max_items=12)
    items = list(found.items())
    print(f"Sentinel-2: {len(items)} candidate scenes")
    log, seen = [], set()
    for it in items:
        day = f"{it.datetime:%Y-%m-%d}"
        if day in seen:
            continue
        red = clip(it.assets["B04"].href, 10, Resampling.bilinear, src_nodata=0)
        nir = clip(it.assets["B08"].href, 10, Resampling.bilinear, src_nodata=0)
        scl = clip(it.assets["SCL"].href, 10, Resampling.nearest, src_nodata=0)
        # L2A: reflectance = (DN - 1000) / 10000 from processing baseline 04.00.
        off = 1000 if float(it.properties.get("s2:processing_baseline", "4.0")) >= 4.0 else 0
        r, n = (red - off) / 1e4, (nir - off) / 1e4
        ndvi = (n - r) / (n + r)
        ndvi[~np.isin(scl, [4, 5, 6, 7]) | ~np.isfinite(ndvi)] = np.nan  # veg, bare, water, unclassified
        clear = float(np.isfinite(ndvi).mean())
        if clear < 0.95:
            print(f"  skip {it.id}: only {clear:.0%} clear")
            continue
        seen.add(day)
        name = f"ndvi_{it.datetime:%Y%m%d}"
        save(name, ndvi.astype("float32"), 10, {"scene": it.id})
        log.append({"file": f"{name}.tif", "scene": it.id, "date": day, "clear": round(clear, 3)})
        if len(log) == 3:
            break
    return log


# ---------------------------------------------------------- WorldCover
def worldcover():
    href = ("https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
            "ESA_WorldCover_10m_2021_v200_N42E009_Map.tif")
    wc = clip(href, 10, Resampling.nearest, dtype="uint8", nodata=0, src_nodata=0)
    save("worldcover_2021", wc, 10, {"source": href})
    return {"file": "worldcover_2021.tif", "href": href}


# ------------------------------------------------- Meta canopy height
def quadkey(lat, lon, z):
    x = (lon + 180) / 360
    s = math.sin(math.radians(lat))
    y = 0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)
    n = 2 ** z
    tx, ty = int(x * n), int(y * n)
    key = ""
    for i in range(z, 0, -1):
        d, m = 0, 1 << (i - 1)
        if tx & m:
            d += 1
        if ty & m:
            d += 2
        key += str(d)
    return key


def canopy():
    keys = sorted({quadkey(lat, lon, 9) for lat in (BBOX["s"], BBOX["n"]) for lon in (BBOX["w"], BBOX["e"])})
    print(f"Canopy height: quadkey tiles {keys}")
    _, width, height = grid(2)
    out = np.full((height, width), np.nan, dtype="float32")
    for k in keys:
        href = f"https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{k}.tif"
        # A strip TIFF (one row per strip): fetch it in big chunks.
        part = clip(href, 2, Resampling.max, CPL_VSIL_CURL_CHUNK_SIZE="2097152")  # uint8 metres
        out = np.where(np.isfinite(part), part, out)
    save("canopy_height_2m", out, 2, {"tiles": ",".join(keys)})
    return {"file": "canopy_height_2m.tif", "tiles": keys, "resampling": "max of 1 m pixels in 2 m"}


# ------------------------------------------------------------ OSM trees
def osm_trees():
    """Single trees, tree rows and green areas of the comune (© OSM contributors, ODbL)."""
    import time
    import urllib.parse
    import urllib.request
    q = ('[out:json][timeout:180];area["boundary"="administrative"]["admin_level"="8"]["name"="Fidenza"]->.a;'
         '(node["natural"="tree"](area.a);way["natural"="tree_row"](area.a);way["natural"="wood"](area.a);'
         'way["landuse"="forest"](area.a);way["leisure"="park"](area.a););out geom;')
    body = urllib.parse.urlencode({"data": q}).encode()
    for attempt in range(5):
        try:
            req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=body,
                                         headers={"User-Agent": "portfolio-map-builder/0.1"})
            data = urllib.request.urlopen(req, timeout=200).read()
            json.loads(data)
            (OUT / "osm_green.json").write_bytes(data)
            print(f"  osm_green.json  {len(data) / 1e3:.0f} KB")
            return {"file": "osm_green.json"}
        except Exception as e:  # busy server: back off and retry
            print(f"  Overpass: {e}; retrying")
            time.sleep(20 * (attempt + 1))
    raise SystemExit("Overpass did not answer")


if __name__ == "__main__":
    which = set(sys.argv[2:]) or {"osm", "landsat", "s2", "wc", "canopy"}
    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    if "osm" in which:
        manifest["osm"] = osm_trees()
    if "landsat" in which:
        manifest["landsat"] = landsat()
    if "s2" in which:
        manifest["sentinel2"] = sentinel2()
    if "wc" in which:
        manifest["worldcover"] = worldcover()
    if "canopy" in which:
        manifest["canopy"] = canopy()
    manifest_path.write_text(json.dumps(manifest, indent=2))
    print("manifest.json written")
