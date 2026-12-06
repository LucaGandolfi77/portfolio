# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.3.0] - 2026-12-06

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

### Changed

### Fixed

## [Unreleased]

### Added

- Fine satellite layer at 60 m per pixel (EOX Sentinel-2, zoom 11, about 57 m native) over Italian land and its shores: 619 tiles of 512 px, 14.8 MB, lightly blurred before JPEG to keep the detail size down. It streams into its own window next to the 240 m one and is not precached: the service worker keeps the tiles that were flown over.
- `data/fine-tiles.mjs` chooses the tiles; `build-imagery.mjs` now builds both layers.

- True-scale map: Lambert conformal conic projection (`js/projection.js`), 1 world unit = 30 m on the ground, so distances match reality (Milano–Roma ≈ 477 km) in every direction. Geography tests check ten city pairs against great-circle distances within 1%.
- Elevation rebuilt from SRTM (Mapzen Terrarium, zoom 9) on a 825 m grid in the game's projection, stored as a compressed `italy-height.dem` (1.1 MB); `RELIEF_EXAGGERATION` (1.2) in `js/config.js` is the one constant that raises the mountains.
- Satellite imagery (EOX Sentinel-2, CC BY 4.0) reprojected into a streamed pyramid: a 1024 px overview that tints the ground in every look, and 512 px detail tiles painted into a window that follows the aircraft (1024² on LOW, 2048² on HIGH).
- Italian town list with ranks (national, regional and provincial capitals) from GeoNames, Italian names, Natural Earth 10m coast and the borders of Vatican City and San Marino, shown on the minimap.
- Lakes Garda, Maggiore and Bolsena (Natural Earth 10m); Como, Iseo and Trasimeno are not in that dataset.
- Credits screen in the menu, with every data source and licence.
- Data scripts: `build-terrain.mjs`, `build-imagery.mjs`, `build-cities.mjs`, `build-vectors.mjs`, sharing a download cache (`GEO_CACHE`).

### Changed

- The map is now 36 300 × 44 550 units (1089 × 1337 km), cropped to Italy and its seas instead of a lon/lat box; the minimap is portrait.
- Relief is 1/30 unit per metre × 1.2 (previously 1/60, which flattened the mountains to half their true proportion).
- Offline package is about 10.5 MB (was 15.5 MB): the 624 imagery tiles were replaced by 100 tiles in the new projection. The fine tiles add 14.8 MB to the site but are downloaded only when flown over.

### Fixed

- Mount Vesuvius was placed about 8 km south-west of the real summit.
- Districts of Rome and Naples (Acilia, Ostia, Fuorigrotta, Pianura) were listed as towns; Mestre is merged into Venice.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
