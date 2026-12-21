"""The common analysis grid of Ombra di Fidenza.

Every raster is resampled onto one grid in local metres around the same
origin as Borgo and Fidenza 3D (x east, y north; the city JSON uses z = -y).
The projection is an equirectangular one with 111 320 m per degree, the same
approximation the JavaScript city data uses, so the layers line up with the
buildings and streets of projects/fidenza-3d/data/fidenza-city.json.
"""

from rasterio.crs import CRS
from rasterio.transform import from_origin

ORIGIN = {"lat": 44.8665, "lon": 10.0612}
BBOX = {"s": 44.835, "w": 10.018, "n": 44.892, "e": 10.112}

CRS_LOCAL = CRS.from_proj4(
    f"+proj=eqc +lat_ts={ORIGIN['lat']} +lat_0={ORIGIN['lat']} +lon_0={ORIGIN['lon']} "
    "+x_0=0 +y_0=0 +R=6378137 +units=m +no_defs"
)

# Rounded outwards from BBOX (x -3408..4008 m, y -3507..2839 m).
X0, X1 = -3410, 4010
Y0, Y1 = -3510, 2840


def grid(res):
    """(transform, width, height) of the analysis grid at `res` metres."""
    width = int(round((X1 - X0) / res))
    height = int(round((Y1 - Y0) / res))
    return from_origin(X0, Y1, res, res), width, height
