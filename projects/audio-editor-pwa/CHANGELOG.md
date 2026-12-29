# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-28

### Added

- Interfaccia liquid glass completa con Project Shell, temi Midnight Glass e Opal Glass, sfondo aurora, pannelli in vetro, sheen e rifrazione SVG progressiva su Chromium desktop.
- Modello 3D procedurale e render generati con Blender 5.3 headless: `models3d/audio-prism.glb`, 24 frame di turntable, 4 still di stato (idle, playing, rendering, error), hero, immagine Open Graph e icone PWA rigenerate.
- Scena Audio Prism con turntable interattivo nello stato vuoto (drag, frecce da tastiera, rotazione automatica) e fallback still su mobile/reduced-motion; deck di stato compatto nel transport.
- Nuovo layout responsive: toolbar a menu su mobile, dock Ispettore/Master a tab, empty state con drop zone, timeline sticky con track heads sincronizzati, trasporto ridisegnato.
- Undo/Redo con snapshot (fino a 60), nome progetto editabile, export progetto con nome file derivato dal progetto.
- Normalizzazione e migrazione dei progetti salvati/importati (`Project.normalizeProject`), con clamp dei valori, default e rigenerazione id.
- Export MP3 asincrono annullabile con progress, export WAV/MP3 con stato e nomi file coerenti; modale export con focus trap, `aria-modal`, chiusura con Esc/backdrop e ripristino focus.
- Salvataggio immediato, flush su `pagehide`/tab nascosta, pulizia asset orfani in IndexedDB, import progetti con salvataggio blob mancante.
- Traduzioni EN/IT complete, icone SVG (niente emoji), scorciatoie da tastiera documentate, skip link e testi accessibili.
- Test Node (26 casi) e nuova spec Playwright `tools/quality/e2e/audio-editor-pwa.spec.mjs` per desktop e mobile, inclusi offline e asset Blender.

### Changed

- Riscrittura completa di `index.html`, `style.css`, `app.js` (ora modulo ES con `js/i18n.js`, `js/glass.js`, `js/stage.js`); icone, manifest, `sw.js` (network-first con fallback cache e precache di shell, moduli condivisi, vendor e asset Blender).
- `audio.js`: scheduling dei buffer processati da SoundTouch corretto (offset e durata divisi per il tempo), supporto Map/oggetto per i buffer processati, gestione solo/mute nel grafo live e offline, skip clip senza buffer.
- `project.js`: aggiunti `effectiveMuted` e `normalizeProject`, nome progetto nei default, deserializzazione normalizzata.
- `waveform.js`: barre con spaziatura per waveform più leggibili; cache envelope per asset lunghi.
- `st-global.js` espone `__soundTouchReady`; il controller attende il bootstrap prima del processing tempo/pitch.
- `store.js` aggiunge `deleteAsset` e `pruneAssets`; `mp3.js` aggiunge `encodeMp3Async`.
- Pagina legacy `legacy-audio-editor-pwa.html` riscritta come ingresso vetro locale senza CDN né handler inline (canonical, description e h1 corretti).
- README completo, catalogo/versione aggiornati a `0.2.0`, rimossi da `audit-baseline.json` i problemi risolti del progetto.

### Fixed

- Solo non funzionante: ora silenzia realmente le altre tracce nel playback e nell'export senza alterare il mute scelto dall'utente; il mute non viene più bloccato quando una traccia è in solo.
- Clip con tempo/pitch: offset e durata di `scheduleClips` usano il tempo corretto anche con SoundTouch; i buffer processati vengono effettivamente usati dal grafo live (Map.get).
- Errore `ReferenceError: processed is not defined` in `scheduleClips`.
- Click/drag sulla riga del tempo con timeline scrollata: rimossa la doppia compensazione dello `scrollLeft`.
- Track heads non sincronizzati con lo scroll verticale della timeline; mancava `touch-action: none` su ruler e clip.
- Click sul playhead da ruler ora aggiorna sempre il tempo mostrato; doppio click cancella la regione; regione e pulsante cancella coerenti.
- La modale export non perde più il focus con Tab (selettore focusable escludeva `<use>` SVG).
- "Nuovo progetto" ferma playback e resetta tempo/regione; il restore riallinea snap/zoom e gestisce asset mancanti.
- L'export/import progetto non perde asset e non lascia l'UI in stati intermedi durante la decodifica.
- Service worker cache-first sostituito con network-first per evitare mix di JS/CSS vecchi dopo un deploy; registrazione SW anche in `index.html`.
- Import senza guardia dimensione, con feedback aggregato e restart playback corretto; export senza bloccare il thread su MP3.
- Modale export priva di focus trap/ARIA e stato di avanzamento non annullabile.
- Audit: risolti canonical, description, h1, handler inline e registrazione service worker per pagina principale e legacy.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
