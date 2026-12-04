# Mythos Pocket 3D — Pantheon Pack & Snap

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

PWA mobile-first 3D costruita con TypeScript, Three.js, Blender headless e WebAudio: 60 divinità mitologiche su 4 Pantheon (*Olimpo, Asgard, Duat, Giada Celeste*), buste 3D con strappo tattile, carte olografiche e diorami 3D stencil-portal con giroscopio, e duelli simultanei in 6 turni su 3 Luoghi Mitici con Globo Surge (`1→2→4→8`).

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Catalog Registration Snippet

For `assets/js/catalog-data.js` (`games` array):

```js
['mythos-pocket', 'Mythos Pocket 3D: Pantheon Pack & Snap', "Rip open 3D foil booster packs with your thumb, tilt holographic & stencil-portal 3D diorama cards of 60 ancient gods across 4 mythologies, and clash in 3-minute 3-Location simultaneous duels. Offline PWA (EN/IT).", 'games/mythos-pocket/site/index.html', '⚡', 'strategy', ['Cards', '3D', 'Three.js', 'Blender', 'PWA', 'Offline', 'iPhone'], true],
```

## Development

```bash
npm install
npm run icons
npm run assets
npm test
npm run build
```

The built PWA output is located in `site/`.
