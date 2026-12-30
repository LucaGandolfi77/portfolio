# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- **Rifacimento liquid glass**: shell condivisa, pannelli in vetro con blur sul
  canvas, hero con `<h1>`, HUD a pillole, dock laterale desktop e bottom sheet
  mobile, modali e toast in vetro; tema chiaro/scuro sul chrome, canvas sempre
  scuro.
- **Motore di rendering on-demand**: il loop rAF dorme quando è fermo e si
  riattiva solo per input, camera, spin, reveal o chaos; HUD aggiornata max
  4×/s con FPS `—` da fermo.
- **Batching `Path2D`** per triangoli, quadrati e segmenti con palette
  precalcolata e cache world-space della geometria + glow a bassa risoluzione.
- **Quality setting** (`Auto / Alta / Media / Bassa`) persistito: DPR, budget
  glow/ombra, tetto elementi e tetto punti chaos; `chaosBatch` incrementale su
  buffer offscreen, pausa/riprendi caos.
- **Controlli tastiera camera** sul canvas: frecce, `+/-`, `[ ]`, `0`.
- **Reset impostazioni** con modale di conferma, focus trap e ripristino focus;
  preferiti localizzati con ripristino forma+parametri; copia link con fallback.
- **Qualità e supporto**: `maxDepthFor` limita gli slider profondità al tetto di
  60.000 elementi; forma “Punta di freccia” ora usa davvero il gioco del caos.
- Test di struttura e test Playwright E2E desktop/mobile/offline.

### Changed

- Renderer: rimossi i fill/stroke con `shadowBlur` per singolo elemento; glow
  con budget adattivo e layer a bassa risoluzione, palette in cache.
- Chaos Game: `chaosBatch` calcola vertici/pesi una volta per frame e disegna
  solo i nuovi punti; tetto punti per qualità (15k–120k).
- Camera: annullo dell’animazione su input manuale, `update()` restituisce lo
  stato di animazione; resize gestito dal renderer con DPR per qualità.
- Persistenza debounced, URL state sincronizzato con `replaceState`, rimosso
  il `setInterval` di salvataggio e `panX += 0`.
- Export PNG forza un frame nitido; SVG con colori palette e guardia elementi.
- Forme con nomi localizzati EN/IT; i18n legge `pf.lang` con priorità e
  supporta `data-i18n-aria`; corretti i testi IT (“pizzica”).
- Manifest aggiornato (`#070a1f`, descrizione), service worker con asset
  aggiornati e registrazione in `index.html`; versione portata a 0.2.0 Alpha.

### Fixed

- Il loop non ridisegna più il frattale 60 volte al secondo da fermo.
- Il gioco del caos ora viene realmente renderizzato anche nella forma
  “Punta di freccia”.
- L’HUD non aggiorna più `aria-live` a raffica ed è leggibile come stato.
- Bottoni con `type="button"`, tab con ruoli ARIA e navigazione da tastiera,
  label associate ai controlli, modal con focus trap.
- `data-id` allineato a `sierpinski-explorer`; aggiunto `<h1>` e risolto
  l’avviso service worker dell’audit.
- La rotazione in HUD è mostrata in gradi (prima venivano arrotondati i
  radianti).

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
