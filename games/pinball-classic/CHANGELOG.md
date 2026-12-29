# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Quattro tavoli 3D originali modellati in Blender 5.3.1 ed esportati in GLB: **Orbital Cadet**, **Clockwork Alchemist**, **Abyssal Pearl** e **Vinyl Rush**.
- Regole, bonus e mosse distintive per tavolo: Overdrive, Time Dilation, Tide Surge e Scratch Burst, con missioni dedicate e multiball (Satellite Swarm, Kraken, Drop the Bass).
- Motore fisico planare deterministico a passo fisso 120 Hz: flipper con collisione continua, launch lane con gate unidirezionale, drain tra i flipper, nudge con tilt, antic-stuck e multiball fino a 4 palline.
- Renderer Three.js con GLB animati (flipper, bumper, bersagli, spinner, saucer, gate, cannone, centerpiece), tre camere, qualità configurabile, burst particellari e fallback senza WebGL.
- Interfaccia Liquid Glass con Project Shell, anteprima 3D nella selezione tavolo, HUD, dock touch, modali pausa/regole/game over, tema chiaro/scuro, riduzione del movimento e dizionari EN/IT.
- Profilo locale versionato: record per tavolo, classifica top-5, partite, missioni, **Grand Circuit** con punteggio cumulativo e impostazioni persistenti.
- Audio WebAudio procedurale con SFX per ogni evento e tema ritmico per tavolo, sincronizzato con il Beat Sync di Vinyl Rush.
- PWA offline con manifest, icone 192/512/maskable/apple-touch, OG image, preview WebP e service worker versionato che precacha shell, moduli, Three.js, modelli e asset condivisi.
- Test Node per fisica, regole, storage, i18n, tabelle e validità dei GLB; test Playwright desktop/mobile per selezione, input, mosse, record, Grand Circuit, fallback WebGL e offline.

### Changed

- Sostituita la pagina 2D Space Cadet con il cabinet 3D Pinball Classic; nome aggiornato a **Pinball Classic 3D — Glass Cabinet**, stato Alpha.
- Asset grafici rigenerati dai render Blender (preview WebP, hero, OG 1200×630, icone PWA) e script `tools/make_icons.py` aggiunto al progetto.
- Documentazione riscritta con regole dei quattro tavoli, controlli, architettura e procedura di rigenerazione Blender.

### Fixed

- Eliminati i loop di cattura dei saucer con cooldown di rilascio e uscita laterale della palla.
- Corrette le traiettorie di cannone/Kraken e la geometria di drain/flipper per partite complete senza palline bloccate.
- Corretto il conteggio dei lanci e l'aggiornamento delle etichette dinamiche al cambio lingua.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
