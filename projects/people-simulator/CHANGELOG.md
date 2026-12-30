# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- **Mappa 3D Blender**: `blender/build_models.py` (Blender 5.3.1) legge il TopoJSON vendoriato, proietta 51 stati in stile Albers USA con inset Alaska/Hawaii ed esporta `models/people.glb` con mesh `State_<ABBR>` estrose (altezza = popolazione), `UsaBoard`/`BoardBase`, `SelectorRing` e materiali per-stato; render `hero.png` e `icon.png`.
- **Renderer Three.js locale** (`js/renderer3d.js`, `MapScene`): mappa coropleta 3D viva con colori per attività dominante, hover con tooltip, selezione via raycast, stato sollevato + anello dorato, orbita drag/pinch/rotella/frecce/Home, zoom e reset, atmosfera reagente agli eventi con luci e particelle, `prefers-reduced-motion`, dispose.
- **Fallback 2D**: mappa SVG D3 + TopoJSON ricostruita e ridisegnata in stile Liquid Glass quando WebGL non è disponibile, con zoom, selezione e stessi dati.
- **UI Liquid Glass completa**: nuovo `index.html` semantico, `css/app.css` con tema chiaro/scuro dal Project Shell, aurora, pannelli vetro, sheen/rifrazione progressiva, sprite SVG locale con 48 simboli (13 attività, 6 eventi, 3 coorti, metriche, controlli), nessuna emoji di gioco.
- **Stage e dashboard**: HUD ora locale/fuso, selettori stato/evento, badge evento, zoom/reset, pannello stato (popolazione, densità, PIL, reddito), toolbar play/pausa, velocità 1×/4×/20×/60×, +1h/+1d, preferiti a chip, card Live pulse con donut, classifica 13 attività, metriche live con sparkline, demografia coorti, timeline 24h cliccabile.
- **Modali accessibili**: Come funziona con scorciatoie, Confronta stati (due selettori con metriche e attività affiancate), Inietta evento (6 card con effetti); focus trap, Escape, click backdrop e ripristino focus.
- **Internazionalizzazione EN/IT** completa (~110 chiavi allineate) con sync `pf.lang`/`site_lang`, migrazione `pf.people.lang`/`lang`, formattazione locale di numeri e orari.
- **Storage normalizzato** `pf.people.save.v1` v2: preferiti validi deduplicati, scenari sanitizzati, impostazioni validate, `lastState` persistente e migrazione da profili legacy.
- **Icone e social**: `tools/make_icons.py` genera `assets/hero.webp`, icone 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale dalla silhouette USA.
- **PWA offline versionata**: `manifest.webmanifest` con icone proprie, `sw.js` con `BASE` relativo, precache di 35 risorse (shell, moduli, Three.js, D3/TopoJSON, GLB, dati, WebP, icone, shared), network-first e cleanup circoscritto.
- **Test**: suite Node modulari (modello, motore, storage, i18n, struttura/GLB/PWA) e spec Playwright desktop + mobile con verifica 3D, raycast, controlli, eventi, timeline, confronto, lingua/tema, fallback 2D, profilo legacy e offline.

### Changed

- `index.html` riscritto da 96 righe a shell semantica con importmap Three.js, moduli ES e registrazione service worker inline (risolve la voce in `audit-baseline.json`).
- `js/config.js` ripulito dalle emoji: attività/eventi/coorti usano id di icone SVG; dizionari EN/IT ampliati in `STR`.
- `js/ui.js`, `js/main.js`, `js/charts.js`, `js/geo.js` riscritti con UI a card, modali generici, tooltip, grafici con icone locali e fallback D3 corretto (fitSize su FeatureCollection).
- `js/engine.js`: orologio iniziale spostato alle 17:00 per mostrare subito la varietà di fusi/attività; aggiunti helper `stateDensity`, `timezoneLabel`, `stateLocalDate`, `topActivities` in `model.js` e timestamp ISO in `hourlySeries`.
- `js/i18n.js` allineato al Project Shell (`pf.lang`, `site_lang`), con `localeFor`, `dictKeys` e supporto `data-i18n-aria/title/placeholder`.
- `css/app.css` riscritto da 106 righe a design system Liquid Glass responsive con variabili chiaro/scuro.
- `vendor/` arricchito con Three.js locale (MIT), GLTFLoader e BufferGeometryUtils; D3/TopoJSON restano vendoriati.

### Fixed

- Corretta la mappa SVG di fallback: `d3.geoAlbersUsa().fitSize` ora riceve la FeatureCollection TopoJSON e non produce più path `NaN`; filtrati i territori non statunitensi (51 stati).
- Rimosse icone emoji dai controlli e dai grafici, `top_buttons` impliciti e chiavi localStorage non convenzionali; label e `type="button"` su tutti i controlli.
- Eliminati overflow orizzontale, layout mobile con pannello stato sovrapposto alla mappa (ora sotto lo stage), contrasto insufficiente di hint/chip e scala mappa in portrait.
- Corretta la selezione stato da tastiera/select e il reset vista; il canvas non propaga più i tasti freccia alla pagina.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
