# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-30

### Added

- Rifacimento completo **Pulse — Liquid Glass Training Club**: hero/onboarding con h1, turntable Blender interattivo a 24 frame e riepilogo sessioni; HUD in vetro sintetico, pannello Circuit, console Timer, tab mobile Timer/Circuito, dialoghi `<dialog>` per guida e dettaglio esercizio, toast, confetti locali su canvas e scorciatoie tastiera.
- Pipeline Blender 5.3 **Pulse Core** (`blender/build_pulse_core.py`): kettlebell in vetro liquido con anello timer, tacche e chip sospese; render Cycles CPU di `hero.webp`, `og.webp` 1200×630, 4 still di stato, 24 frame turntable, 6 icone categoria, `icon-source.png`; export `models/pulse-core.glb`; modalità `--quick` e `--glb-only`.
- Libreria di **30 esercizi bodyweight** dal dataset `hasaneyldrm/exercises-dataset` (commit fissato): GIF e thumbnail originali 180×180, ricerca, filtri per categoria, dettaglio con GIF animata, passi IT/EN, target, muscoli secondari e attrezzatura.
- Strumenti `tools/fetch_exercises.py` (download riproducibile, verifica 180×180 e hash SHA-256, `--check`), `tools/make_icons.py` (icone PWA 192/512/maskable/apple, `og-image.png`, `og.webp`, `icon.svg`) e `tools/check-links.mjs`.
- Attribuzione media **© Gym visual — https://gymvisual.com/** in interfaccia e documentazione, con `assets/exercises/NOTICE.md`, `LICENSE-dataset.txt` e `SOURCES.md`.
- Storage `pf.workout.save.v2` con migrazione da `workout.settings.v1`, sanitizzazione, gestione quota e cronologia sessioni (sessioni, minuti totali, ultima sessione).
- Font locali Space Grotesk e Inter con licenze OFL; rimossi Google Fonts, jsDelivr e `top_buttons.js`.
- Test Node (`timer`, `storage`, `exercises`, `structure`) e suite E2E Playwright desktop + mobile.

### Changed

- Identità da “Bodyweight Timer” a **Pulse — Liquid Glass Training Club**: palette navy/cyan/violet/fuchsia, temi “Midnight Gym” e “Daylight Studio”, Project Shell condivisa con lingua IT/EN e tema sincronizzati.
- Timer riscritto in moduli con helper puri testabili (`formatTime`, `ringOffset`, `estimateSessionSeconds`, `addSessionToHistory`) e resa accessibile (annunci `aria-live`, focus, target touch ≥ 44 px, `prefers-reduced-motion` con GIF statiche e confetti disattivati).
- Service worker 0.2.0 con precache completo di moduli, font, asset Blender, 30 GIF/JPG, metadati esercizi e shell; manifest locale con icone dedicate; meta canonical, OG e Twitter aggiornati.
- Catalogo portfolio, README e CHANGELOG allineati a “Pulse — Liquid Glass Training Club” 0.2.0.

### Fixed

- Rimossi i riferimenti al vecchio `manifest.json`, alle icone condivise e a `top_buttons.js`; la PWA ora è interamente locale.
- Il timer non dipende più da CDN: i coriandoli sono generati su canvas locale.
- Corretta la duplicazione del manifest `mobile-web-app-capable` e l'icona favicon inline.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
