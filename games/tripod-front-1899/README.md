# Tripod Front 1899: Pocket Siege 3D

Portrait 1-thumb 3D tabletop lane-RTS inspired by H.G. Wells' 1898 public-domain novel *The War of the Worlds* and original Victorian steampunk engineering.

<!-- versioning:start -->
**Versione:** `0.2.1`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-31

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.1`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Key Features

- **2 Playable Factions:** *Royal Brass Coalition* vs. *Crimson Mars Expedition* (20 Unit, Structure & Tactical Strike cards + 2 Hero Commanders).
- **Deterministic 20 Hz RTS Simulation (`src/sim/`):** 18×32 arena, 2 destructible Thames bridges (15s rebuild, longer in some sectors; infantry/wheeled reroute while 3-legged Tripods wade across the river and Air units fly over), central Relay Island (`+25%` Steam/Aether regen), Crimson Eclipse `2×` Overdrive at `2:00`, and Sudden Death overtime.
- **3D Brass War-Table & Procedural 3-Leg IK (`src/render/`):** Miniatures merged into single vertex-coloured meshes (`flatten.ts`), procedural Three.js fallback meshes + headless Blender kit (`blender/build_tripod_assets.py` → `public/models/tripod_kit.glb`), real-time 3-leg IK stepping (`tripod-ik.ts`), Heat-Ray/Tesla/Black Smoke VFX, and 1-thumb drag-and-drop 3D deploy reticle.
- **4 Modes + 1899 Gazette PNG:** 12-Sector Southern England Campaign (siege, hold and relay objectives, scripted reinforcements, first-battle tutorial), Custom Skirmish vs. Utility AI, Bridgehead Survival, Daily Telegram Dispatch, and *London Evening Gazette* PNG battle report export.
- **Bilingual EN / IT & Native-Ready:** Full `src/platform/native-bridge.ts` + `capacitor.config.json` (`com.lucagandolfi.tripodfront1899`).

## Commands

```bash
npm install
npm run icons
npm run assets
npm test
npm run build
```

## Catalog Registration Snippet

Add to `assets/js/catalog-data.js` (`games` array):

```js
['tripod-front-1899', 'Tripod Front 1899: Pocket Siege 3D', "Portrait 1-thumb 3D tabletop lane-RTS inspired by H.G. Wells' 1898 War of the Worlds: command Victorian Brass Landships or procedural-IK Martian Tripods across destructible Thames bridges in 3-minute battles. Offline PWA (EN/IT).", 'games/tripod-front-1899/site/index.html', '🛸', 'strategy', ['RTS', '3D', 'Three.js', 'Blender', 'PWA', 'Offline', 'iPhone'], true],
```
