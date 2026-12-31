# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Modelli 3D Blender (`models/hero.glb`, `enemies.glb`, `weapons.glb`, `props.glb`) con pivot animati, skin dell'eroe, 5 nemici + Capitano, 20 armi e props; fallback procedurale automatico.
- Render Blender in `art/` per hero, OG image, icone PWA, ritratti nemici e anteprime delle 20 armi; icone rigenerate da `art/icon-hero.png`.
- 8 nuove armi (Revolver, Burst Rifle, Crossbow perforante, Flamethrower, Grenade Launcher, Laser Rifle, Frost Blaster, Plasma Cannon) con comportamenti dedicati.
- 6 archetipi nemici (Runner, Bruiser, Sniper, Bomber, Warden, Capitano dell'Arena come boss) con AI a line-of-sight, copertura, strafe, ritirata e granate.
- 4 difficoltà selezionabili (Facile, Normale, Difficile, Leggenda) con scaling di nemici, vita, danno, velocità, reazione, tempesta, loot e XP; boss su Difficile/Legenda.
- Due slot armi, scatto con cooldown, granate, kit medici, scudo, adrenalina, overclock, barili esplosivi e casse con drop.
- 10 missioni persistenti, sfida giornaliera deterministica, XP, 14 livelli, 3 skin sbloccabili e tracciamento missione nell'HUD.
- 6 easter egg (KONAMI → Modalità Leggenda, `gg`, `chaos`, Paperella d'Oro, Monolite 42, Cappello del Capitano) con scheda Segreti nel menu.
- Menu a schede (Gioca / Missioni / Segreti), HUD con scudo, barra boss, tracker missioni, buff, slot armi e bottoni azione touch.
- Test unitari Node (config, missioni, profilo/persistenza, segreti, i18n, asset Blender, offline) e suite E2E Playwright desktop + mobile.

### Changed

- Profilo salvato in `ar2.profile.v2` con migrazione automatica da `ar2.stats.v1`; statistiche per difficoltà.
- Service worker aggiornato con tutti i moduli JS, GLB, render WebP, `GLTFLoader.js` e `BufferGeometryUtils.js` per l'offline completo.
- Pulizia GPU consapevole delle risorse condivise dei template GLB (nessun leak o modello rotto tra partite).

### Fixed

- Migliorate le prestazioni dell'AI (line-of-sight throttled e test segmento-ostacolo) e della composizione HUD su WebGL.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
