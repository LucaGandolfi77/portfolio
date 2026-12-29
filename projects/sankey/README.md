# 〰 Sankey Studio

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Generatore interattivo di diagrammi Sankey in stile **liquid glass**: scrivi
relazioni `sorgente,destinazione,valore`, regola layout e palette, isola un nodo
con un tocco ed esporta in PNG, JPEG o SVG. Funziona offline.

## Funzionalità

- **Interfaccia liquid glass**: shell condivisa del portfolio, pannelli in vetro,
  alone ambientale, tema chiaro/scuro, layout mobile-first con safe-area e
  controlli ≥44 px, editor 16 px su mobile.
- **Render live**: parsing tollerante (commenti `#` e `/`, righe vuote, merge dei
  duplicati), errori per riga con numero e motivo, statistiche nodi/flussi/totale.
- **Esempi pronti**: base, energia, budget mensile, flussi di un'app; il testo
  personalizzato viene mantenuto tra i preset.
- **Layout**: spessore nodi, distanza nodi, altezza e allineamento (justify,
  left, right, center) con valori live; palette Arcobaleno, Aurora, Oceano,
  Caramella, Foresta o colori personalizzati; palette casuale.
- **Etichette**: valori su nodi e flussi, focus al tocco sul nodo con
  evidenziazione dei flussi collegati (anche da tastiera: Tab, Enter/Spazio,
  Escape).
- **Persistenza locale** (`pf.sankey.save.v1`): dati, preset, layout, palette,
  toggle; reset workspace con modale di conferma.
- **Export**: PNG, JPEG e SVG con nomi corretti (`sankey.png`, `sankey.jpg`,
  `sankey.svg`), sfondo coerente col tema e SVG ripulito da attributi ARIA.
- **Accessibilità**: nodi focusabili con `aria-label` e `aria-pressed`, tooltip
  leggibili, live region per statistiche e annunci, focus trap nei modal,
  scorciatoia Ctrl/⌘+Enter per aggiornare.
- **Prestazioni**: render on-demand con debounce, `ResizeObserver` solo al
  cambio larghezza, animazione dei flussi in pausa quando la tab è nascosta o
  con `prefers-reduced-motion`.
- **EN/IT** sincronizzato con la shell condivisa, PWA installabile con icone
  dedicate e service worker versionato.
- **Offline reale**: d3 7.9.2 e d3-sankey 0.12.3 sono vendorizzati in locale,
  nessuna CDN.

## Architettura

```
sankey/
├── index.html · css/app.css · manifest.webmanifest · icon.svg · icons/ · sw.js
├── js/
│   ├── config.js     palette, preset, default, stringhe EN/IT
│   ├── i18n.js       lingue e data-i18n
│   ├── storage.js    persistenza versionata con sanitizzazione
│   ├── parse.js      parser puro, formattazione numeri, errori
│   ├── render.js     rendering d3, focus, tooltip, tastiera
│   ├── export.js     clone SVG, raster PNG/JPEG, download
│   ├── ui.js         toast, modale accessibile con focus trap
│   ├── main.js       bootstrap, wiring, resize on-demand, export
│   └── vendor/       d3.min.js · d3-sankey.min.js
└── tests/
    ├── logic-test.mjs     parser, fmt, storage, config, asset
    └── structure.test.mjs HTML/CSS/i18n/asset/SW/accessibilità
```

`config`, `parse` e `storage` sono moduli puri testati in Node. Zero librerie
esterne a runtime oltre ai vendor locali, zero font CDN.

## Test

```bash
node projects/sankey/tests/logic-test.mjs
node --test projects/sankey/tests/structure.test.mjs
```

E2E (Playwright, desktop + iPhone emulato):

```bash
cd tools/quality
npx playwright test e2e/sankey.spec.mjs
```

## Registro portfolio
`assets/js/projects-data.js` — id `sankey-generator`, badge "Visual / Data".
