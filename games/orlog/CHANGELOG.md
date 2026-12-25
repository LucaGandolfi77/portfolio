# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.3.0] - 2026-12-18 — La Saga del Gelo

### Added

- **La Saga del Gelo — 5 nuovi ospiti**: Hakon il Glaciale (L’Orso di Ghiaccio, 30 HP), Ylva (La Cacciatrice di Neve, 32 HP), Fenrir (Il Lupo Incatenato, 34 HP), Aegir (Il Birraio del Mare, 36 HP) e Surtr (L’Ultima Fiamma, 40 HP), con nome, titolo, lore e battute intro/taunt/hit/win/lose in italiano e inglese. La campagna passa da 10 a 15 ospiti; `BOSS_ART` / `bossArtId()` riusano modelli e ritratti di b3, b8, b6, b2, b10 in attesa di render dedicati.
- **Nuovi favori**: **Bragi** (cura 1 HP e guadagna 3 gettoni) e **Forseti** (nuovo tipo `blockAll`: blocca corpo a corpo e distanza per il round), portando il registro a 13 favori.
- **Nuova reliquia Draupnir** (+1 gettone con Furto) e **nuovo talento Scaldi** (cura 1 HP quando invochi un favore), con effetti implementati in `engine.js`.
- **Localizzazione completa**: nomi localizzati per tutti i 15 ospiti (`STRINGS.*.bosses[].name`), nomi usati in battaglia, ritratti, lore e risultati; aggiornati `campaign` e `lore.intro` a 15 ospiti; etichette `aria-label` IT/EN per menu, lingua, audio, condivisione, chiusura e pannelli.
- **Accessibilità**: viewport zoomabile; overlay (`tutorial`, `lore`, `talent`) con `role="dialog"`, `aria-modal`, `aria-labelledby`, focus automatico all’apertura e ritorno del focus alla chiusura (anche con Escape); elenco talenti/reliquie con `role="button"` e attivazione da tastiera; `role="log"` sul registro, `role="status"` sul dialogo dei boss, `aria-live` sul risultato; target touch da 44px; focus visibile; `prefers-contrast: more`.
- **Test**: aggiornati `tests/engine.test.mjs` e `tests/i18n.test.mjs`, nuovo `tests/a11y.test.mjs` (15 test totali), e `scripts/smoke-e2e.mjs` (Chrome headless/CDP, `?scene=off`, 390×844) con screenshot `screenshots/qa-*.png`.

### Changed

- `js/main.js`, `js/ui.js` e `js/scene.js` usano `bossName()` e `bossArtId()`; il cambio lingua aggiorna anche il nome del nemico e i metadati.
- `models/bosses/manifest.json` elenca i 15 ospiti; versione 0.3.0 in `version.json`, `manifest.webmanifest`, `sw.js`, README e CHANGELOG.

## [0.2.0] - 2026-12-05

### Added

- Cozy Longhouse Edition: warm wood/parchment UI, firelight palette and a 3D longhouse diorama.
- Blender pipeline with `build_longhouse.py`, `build_bosses.py`, `render_portraits.py` and shared helpers.
- `longhouse.glb`, 10 animated boss GLBs and 10 transparent Blender portraits.
- Three.js scene with warm lighting, fireplace flicker, embers, snow, camera moves and per-boss pose animations.
- Boss dialogue bubbles with intro, taunt, hit, victory and defeat lines.
- Two new favors: Frigg's Hearth (heal + tokens) and Njord's Tide (block ranged).
- Complete English/Italian localization with in-game language toggle and synced site language.
- Cozy UI copy, mode descriptions, favor/relic/talent text, tutorial, lore, result card and share text.
- Campaign `lastBoss` progression for advancing through the ten guests.
- Portrait avatars in the fighter panel and lore overlay.
- New i18n key-parity and dialogue tests.

### Changed

- The interface is now warm longhouse styling instead of cold liquid glass.
- Bosses are chosen for Classic/Chaos and every boss uses its configured HP/tokens.
- Log entries are localized, grammatically correct and use the right CSS colors for damage/tokens/blocks.
- Share card and text correctly report victory or defeat.
- README, manifest and PWA cache now describe the cozy 3D edition.

### Fixed

- 9 vs 11 favors mismatch (registry now contains 11 real favors).
- Boss tokens are passed into the match.
- Log `entry.dmg`/`entry.token` class mismatch.
- `RElicIndex` naming and relic unlock threshold logic.
- Tutorial no longer mixes English and Italian in one paragraph.
- Three.js asset loading has a static fallback when WebGL is unavailable.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
