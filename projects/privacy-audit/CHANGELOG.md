# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-30

### Added

- **Osservatorio 3D Blender**: `blender/build_models.py` (Blender 5.3.1) genera proceduralmente `models/privacy.glb` con `PrivacyRoot`, `Lab` (base, deck, underside, rim, `OrbitTrack`, 8 tacche), `Vault` (dome in vetro `PrivacyDome`, `DomeRim`, `VaultGem`, 2 core halo, 3 anelli di scansione `ScanRing_0..2`) e quattro gruppi orbitali (`TokenGroup_Cookies`, `TokenGroup_Storage`, `TokenGroup_Database`, `TokenGroup_Permission`), 50 mesh, 14 materiali emissivi/vetro e nessuna texture esterna; render `hero.png` e `icon.png`.
- **Renderer Three.js locale** (`js/renderer3d.js`, `AuditScene`): token orbitali animati con velocità e colore legati a conteggi/tono, gemma centrale pulsante con il punteggio, anelli di scansione con impulso a ogni riscansione, orbita drag/pinch/rotella/frecce/`Home`/zoom/reset, raycast sui token con priorità rispetto agli anelli, `prefers-reduced-motion`, dispose e API debug `window.__PRIVACY__`.
- **Fallback 2D**: senza WebGL lo stage mostra `assets/hero.webp` e lo scanner Canvas 2D `js/visual2d.js` (anelli, token orbitali, alone) pilotato dallo stesso snapshot.
- **Interfaccia Liquid Glass completa**: nuovo `index.html` semantico e `css/app.css` con tema chiaro/scuro dal Project Shell, aurora indaco/ciano/viola, pannelli vetro, sheen/rifrazione progressiva, stage scuro, sprite SVG locale con icone proprie, nessuna emoji di controllo.
- **Pannello a schede**: Dettagli per voce (cookie, localStorage con dimensioni, IndexedDB con store e record, permessi, stato PWA), Controlli granulari (pulizia app/sito con conferma digitata `OK`/`DELETE ALL` e guida notifiche), Esporta (JSON/TXT, valori oscurati di default), Attività (`pa:log`, max 50 voci, pulizia registro).
- **Modali accessibili**: Come funziona con scorciatoie, Conferma azione con validazione frase, Guida notifiche; focus trap, Escape, backdrop e ripristino focus; toast.
- **Internazionalizzazione EN/IT** completa (117 chiavi allineate) con sync `pf.lang`/`site_lang` e aggiornamento dinamico di dettagli, etichette e modali.
- **Export arricchito**: il report JSON/TXT include `privacyScore`, `privacyTone` e `readableSurface`; redazione dei valori di default e opzione “Includi valori grezzi”.
- **Asset e social**: `tools/make_icons.py` genera `assets/hero.webp`, icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale.
- **PWA offline versionata**: `manifest.webmanifest` con icone proprie, `sw.js` con blocco versioning, `BASE` relativo, precache di 31 risorse (shell, 12 moduli JS, Three.js, GLB, WebP, icone, OG, shared), network-first e cleanup circoscritto (legacy `pa-v2`).
- **Test**: suite Node (modello, audit/actions/exporter, i18n, struttura/GLB/PWA) e spec Playwright desktop + mobile con verifica 3D, token cliccabili, tabs, pulizie app/sito, export, log, lingua/tema, fallback 2D e offline.

### Changed

- `index.html` riscritto da pagina minimale a shell semantica con Project Shell, stage 3D, card punteggio, pannello a schede, importmap Three.js, moduli ES e registrazione service worker inline; risolte le voci in `audit-baseline.json` (canonical e registrazione service worker).
- `js/audit.js`, `js/actions.js`, `js/exporter.js` spostati sotto `js/` e rifattorizzati su moduli ES con costanti condivise in `js/model.js`; mantenuti scope `pa:`/`pa_`/`PrivacyAuditDB`, log `pa:log` e redazione export.
- `audit.js` normalizza lo stato permessi `prompt` in `default`; `actions.js` normalizza il registro e limita a 50 voci.
- Nuova architettura modulare: `js/config.js`, `js/i18n.js`, `js/icons.js`, `js/model.js`, `js/renderer3d.js`, `js/visual2d.js`, `js/glass.js`, `js/ui.js`, `js/main.js`.
- Rimossi i vecchi file globali `app.js`, `ui.js`, `styles.css` e le vecchie icone SVG `icons/icon-*.svg`.
- `vendor/` arricchito con Three.js locale (MIT), GLTFLoader e BufferGeometryUtils.

### Fixed

- Eliminati viewport bloccato, canonical mancante, service worker non registrato e icone condivise remote.
- Il punteggio e le card statistiche restano coerenti dopo ogni pulizia e riscansione; i token 3D riflettono i conteggi reali.
- Evidenziazione delle sezioni di dettaglio corretta (un solo flash attivo, sezione giusta dopo il click su token o card).
- Accessibilità: focus trap nei modali, ripristino focus, etichette ARIA, target touch ≥ 42 px, nessun overflow orizzontale, `prefers-reduced-motion`.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
