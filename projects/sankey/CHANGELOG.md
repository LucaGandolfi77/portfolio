# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- **Rifacimento liquid glass**: shell condivisa del portfolio, pannelli in vetro,
  alone ambientale, tema chiaro/scuro, hero con statistiche, editor e anteprima
  in card glass, tooltip/toast/modali ridisegnati, layout mobile-first con
  controlli ≥44 px e input 16 px.
- **EN/IT** con rilevamento da shell condivisa e dizionari allineati.
- **Persistenza locale** (`pf.sankey.save.v1`) di dati, preset, layout, palette
  e toggle, con sanitizzazione dei valori; reset workspace con conferma modale.
- **Export più affidabile**: PNG/JPEG/SVG con nomi corretti (`sankey.png`,
  `sankey.jpg`, `sankey.svg`), sfondo raster coerente col tema, SVG pulito da
  attributi interattivi e font espliciti.
- **Accessibilità**: nodi focusabili da tastiera (`Tab`, `Enter`/`Spazio`,
  `Escape`) con `aria-label`/`aria-pressed`, annunci via live region, focus trap
  e ripristino focus nei modal, label esplicite, shortcut Ctrl/⌘+Enter.
- **Offline reale**: d3 7.9.2 e d3-sankey 0.12.3 vendorizzati localmente e
  service worker versionato con cache-first per gli asset.
- **Icone PWA** dedicate (`icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`).
- Test logici, test di struttura e test Playwright E2E desktop/mobile.

### Changed

- CSS e JS separati in `css/app.css` e moduli ES sotto `js/`; rimossi stile,
  script inline e `top_buttons.js`.
- Render on-demand con debounce e `ResizeObserver` solo al cambio larghezza;
  animazione dei flussi in pausa su tab nascosta e con `prefers-reduced-motion`.
- Parser con errori strutturati per riga e messaggi localizzati.
- Manifest aggiornato (colori `#070a1f`, descrizione, icone dedicate) e
  versione portata a 0.2.0 Alpha.

### Fixed

- Corretti i nomi dei file esportati (prima `../sankey.*`).
- Le etichette dei nodi in cima al grafico non si sovrappongono più ai valori.
- Rimossi i blocchi di zoom su mobile (`user-scalable=no`/`maximum-scale=1`) e
  aggiunto il link canonical mancante.
- La barra spaziatrice su un nodo non fa più scorrere la pagina.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
