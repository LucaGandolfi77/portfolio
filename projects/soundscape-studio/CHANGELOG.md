# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-30

### Added

- **Diorama 3D Blender**: `blender/build_models.py` (Blender 5.3.1) genera proceduralmente `models/soundscape.glb` con isola flottante, sei zone ambientali (`ZoneRain`, `ZoneForest`, `ZoneOcean`, `ZoneFire`, `ZoneNight`, `ZoneStream`), `OrbRig` con sfera sonora e tre anelli orbitali, 102 mesh, 28 materiali emissivi/vetro e nessuna texture esterna; render `hero.png` e `icon.png`.
- **Renderer Three.js locale** (`js/renderer3d.js`, `DioramaScene`): zone accese/spente dai layer, animazioni di gocce, nuvola, onde, barca, pini, fiamme, fumo, lucciole, stelle, luna, schiuma e ruscello, sfera sonora pulsante con anelli guidati dall’energia audio, pan stereo, orbita drag/pinch/rotella/frecce/Home/zoom, click sulle zone per togglare i layer, `prefers-reduced-motion`, dispose.
- **Motore audio procedurale** (`js/mixer.js`): 6 layer sintetizzati con Web Audio API (Pioggia, Foresta, Mare, Fuoco, Notte, Ruscello), catena bus → bassi → acuti → pan → master → AnalyserNode, generazione lazy del contesto, effetti one-shot (gocce, uccelli, crepitii, grilli, bolle), chime di fine timer, fallback sintetico senza audio.
- **Mixer multilivello e preset**: 6 card layer con switch, volume e barre animate; 8 atmosfere curate (Giardino di vetro, Pioggia calma, Foresta al mattino, Onde del mare, Bivacco, Notte stellata, Ruscello nel bosco, Temporale); salvataggio di mix personalizzati con nome, caricamento ed eliminazione con conferma.
- **Timer Pomodoro potenziato**: durate 5/15/25/50 min, countdown basato su timestamp, pausa/riprendi/reset, anello di progresso, stato Done e chime di fine sessione.
- **Interfaccia Liquid Glass completa**: nuovo `index.html` semantico e `css/app.css` con tema chiaro/scuro dal Project Shell, aurora smeraldo/teal/ambra, pannelli vetro, sheen/rifrazione progressiva, stage scuro emerald, sprite SVG locale con icone proprie (6 layer e controlli), nessuna emoji di gioco.
- **Modali accessibili**: Come funziona con scorciatoie, Salva mix con validazione nome, Conferma eliminazione; focus trap, Escape, backdrop e ripristino focus; toast.
- **Internazionalizzazione EN/IT** completa (~111 chiavi allineate) con sync `pf.lang`/`site_lang`, formattazione locale e aggiornamento dinamico di card, preset, timer e modali.
- **Storage** `pf.soundscape.state` normalizzato: layer/volumi, master/EQ/pan, durata timer, mix salvati (max 12, nomi sanitizzati, id univoci) e migrazione tollerante.
- **Asset e social**: `tools/make_icons.py` genera `assets/hero.webp`, icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale.
- **PWA offline versionata**: `manifest.webmanifest` con icone proprie, `sw.js` con blocco versioning, `BASE` relativo, precache di 30 risorse (shell, moduli, Three.js, GLB, WebP, icone, shared), network-first e cleanup circoscritto.
- **Test**: suite Node (modello, timer, storage, i18n, struttura/GLB/PWA) e spec Playwright desktop + mobile con verifica 3D, click zone, mixer, preset, play/stop, mix salvati, timer, lingua/tema, fallback 2D, persistenza e offline.

### Changed

- `index.html` riscritto da 35 righe a shell semantica con Project Shell, importmap Three.js, moduli ES e registrazione service worker inline; risolte le tre voci in `audit-baseline.json` (canonical, pwa-sw, zoom bloccato).
- `js/mixer.js` riscritto da singolo rumore filtrato a mixer procedurale a 6 layer; rimossi i vecchi script globali `app.js`, `presets/*.js`, `styles.css` e `js/canvas-visual.js`.
- Layout a due colonne bilanciate (mixer + atmosfere a sinistra; master/EQ + timer + mix salvati a destra), responsive con pannelli impilati su mobile.
- `js/config.js` diventa sorgente unica di layer, preset, durate e dizionari EN/IT; `js/model.js` e `js/storage.js` separano logica pura e persistenza.
- `vendor/` arricchito con Three.js locale (MIT), GLTFLoader e BufferGeometryUtils.
- Rimossa la cartella duplicata e obsoleta `public/` con le vecchie copie degli asset.

### Fixed

- Eliminati viewport `maximum-scale=1`, canonical mancante, service worker assente, icone condivise remote e controlli senza etichetta/type.
- Corretta la gestione dell’`AudioContext`: creazione lazy al primo gesto, resume su play, stop con rampe e nessun errore se l’audio non è disponibile.
- Timer non più basato su `setInterval` decrementale: usa timestamp ed è robusto a throttling e cambio scheda.
- Eliminati overflow orizzontale, sovrapposizioni su mobile e contrasto insufficiente nello stage.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
