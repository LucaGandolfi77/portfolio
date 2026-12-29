# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.2.0] - 2026-12-28

### Added

- Interfaccia **liquid glass** completa per GBA Arcade: sfondo liquido animato,
  pannelli in vetro con blur/saturazione, bordi speculari, sheen che segue il
  puntatore e rifrazione SVG progressiva su Chromium.
- Tema chiaro **Opal Glass** oltre a Midnight Glass, con toggle nell'header e
  controllo in Impostazioni → Graphics; nuova impostazione **Liquid motion**.
  Entrambe sono salvate in `gba-arcade.settings.v1` con default retrocompatibili.
- Nuova illustrazione CSS del handheld nell'hero, card della libreria in vetro
  con artwork a gradiente, topbar/turbo/FPS/loading/sheet/dialog/toast in vetro.
- Icone PWA dedicate in `icons/` (SVG, 192, 512, maskable, apple-touch) in stile
  Liquid Glass, collegate a `index.html` e al manifest.
- Touch gamepad EJS e popup nativi ristilizzati in vetro.
- Test unitari `test/pwa.test.mjs` (HTML, manifest, service worker, CSS) e spec
  Playwright `tools/quality/e2e/gba-emulator.spec.mjs` estesa a home, libreria,
  temi, impostazioni, dialog, stato di caricamento, offline e touch target.

### Changed

- CSS e JavaScript estratti da `index.html` in `css/app.css`, `js/glass.js` e
  `js/app.js`; rimossi Google Fonts e dipendenze esterne di font.
- Aumentata l'accessibilità: canonical, zoom mobile riabilitato, tab con
  `aria-selected`, focus visibile, target touch portati a 44px su controlli
  principali, topbar e pannelli.
- Service worker aggiornato: precache di shell, CSS/JS e icone locali; fallback
  offline per la navigazione; cleanup cache in un unico handler; rimossa la voce
  obsoleta `top_buttons.js`; richieste cross-origin (CDN EmulatorJS) escluse
  dall'intercettazione.
- Manifest con descrizione, `lang`, `categories` e nuove icone; versione 0.2.0 (Alpha).

### Fixed

- Corretto il conteggio dell'hero (3 giochi inclusi, coerente con la libreria).
- Aggiunto `<link rel="canonical">` e rimosso il blocco dello zoom viewport.
- Rimossa dalla baseline audit la voce gba-emulator ormai risolta.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
