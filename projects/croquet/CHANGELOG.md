# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- **Modelli 3D Blender**: `blender/build_models.py` (Blender 5.3.1) genera `models/crochet.glb` con uncinetto (`HookRig`/`Hook`/`HookHandle`), gomitolo (`YarnBall` + `YarnBallWrap`), `TargetLoop`, `StitchTile` e i 25 nodi step dei 7 punti; render hero e sette card WebP.
- **Impara in 3D**: `LearnScene` Three.js mostra lo step corrente, anima l’uncinetto lungo i percorsi del catalogo, camera orbitabile con drag/frecce/Home, reset vista e scrub; 7 punti, 25 step, tip e errori comuni, termini US/UK.
- **Pratica ritmica 3D**: `PracticeScene` con pista, anello luminoso, swatch in `InstancedMesh`; tre modalità (Zen, 60 s, Livelli), tre velocità, timing in millisecondi (perfetto ≤ 45 ms, buono ≤ 90 ms), combo fino a ×5, periodi adattivi con pavimenti per difficoltà, 5 livelli da 12 a 28 colpi.
- **Motore puro** `js/game.js` con stato serializzabile, eventi (`hit`, `miss`, `levelup`, `gameover`…), `markerPosition` e helper di punteggio.
- **Storage versionato** `pf.crochet.state` (v2) con migrazione automatica da `crochet_progress_v2`, `crochet_sound_v2` e `crochet_best_v2_*`, normalizzazione e reset separati di progressi e record.
- **Audio procedurale** WebAudio (`js/audio.js`) con mute persistente e wiring agli eventi di gioco.
- **Fallback 2D**: tavolo Canvas equivalente quando WebGL non è disponibile; in Impara resta la preview Blender.
- **Liquid Glass + Project Shell**: nuova UI modulare, tema chiaro/scuro, aurora pastello, sheen e rifrazione SVG, iconografia SVG locale, icone PWA proprie, icona SVG, apple-touch e OG image 1200×630.
- **i18n EN/IT** completa (197 chiavi allineate) con sync Project Shell, formattazione numerica locale e aggiornamento dinamico di titoli, badge e modali.
- **PWA offline** con service worker versionato, precache di shell, moduli, vendor Three.js locale, GLB, WebP, icone e asset condivisi, network-first e cleanup circoscritto all’app.
- **Test**: suite Node (punti, motore, storage, i18n, struttura/GLB/PWA) e spec Playwright desktop + mobile con verifica 3D, flusso Impara/Pratica, fallback WebGL, PWA offline, tema e lingua.

### Changed

- `index.html` riscritto da monolite inline (593 righe) a shell semantica con moduli ES e `css/app.css`; rimossi Google Fonts, `top_buttons.js`, SVG inline del vecchio canvas e chiavi localStorage fuori convenzione.
- Esperienza Impara e Pratica riorganizzate in tab con Project Shell, HUD a sei celle, overlay di start/pausa/fine, modali impostazioni e conferma accessibili.
- Stato di gioco, progressi e record separati in moduli puri e testabili; layout responsive con target touch ≥ 44 px e rispetto di `prefers-reduced-motion`.

### Fixed

- Rimossi font e asset esterni (ora tutto è locale e funziona offline).
- Eliminati overflow orizzontale, bottoni senza `type`, input non etichettati, `window.confirm` e chiavi localStorage legacy non migrate.
- Corretti timing dipendente dalla larghezza canvas, doppi conteggi dei miss e reset incompleti di progressi/record.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
