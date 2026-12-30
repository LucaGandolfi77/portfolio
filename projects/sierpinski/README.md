# 📐 Fractal Observatory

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

Esplora 11 frattali con parametri creativi, rendering neon ottimizzato ed
export, in un’interfaccia **liquid glass** con tema chiaro/scuro. Tutto offline,
in EN/IT, senza librerie esterne.

## Cosa c’è

- **11 forme**: triangolo di Sierpinski, gioco del caos, tappeto, croce di
  Vicsek, polvere di Cantor, T-Square, fiocco di Koch, H-Tree, albero
  frattale, curva del drago, punta di freccia (caos).
- **Parametri creativi**: profondità, skew X/Y, jitter seedato, rotazione
  per-iterazione, angolo picco, asimmetria, varianza pesi, no-repeat e orbit
  trap; profondità limitata automaticamente per non superare 60.000 elementi.
- **Stile**: 6 palette (Arcobaleno, Ghiaccio, Braci, Monocromo, Caramella,
  Neon), glow con budget adattivo, blend mode, simmetria radiale 1–12, sfondo
  stelle/griglia/piatto, rivelazione animata, auto-spin.
- **Qualità**: `Auto / Alta / Media / Bassa` persistita; controlla DPR, budget
  glow/ombra e tetto punti del caos.
- **Camera**: drag, pinch, twist a due dita, doppio tap reset, rotella zoom e
  **controlli tastiera** sul canvas (frecce = pan, `+/-` = zoom, `[ ]` =
  rotazione, `0` = reset).
- **Chaos Game**: accumulo incrementale su buffer offscreen, pausa/riprendi,
  tetto punti per qualità, vertici evidenziati.
- **Export**: PNG 2× (frame nitido forzato), SVG vettoriale per le forme
  geometriche (guardia elementi), copia link condivisibile con fallback.
- **Preferiti e preset**: preferiti per forma con etichette localizzate,
  preset pronti, preset personalizzati salvati, reset impostazioni con
  conferma modale.
- **Liquid Glass**: shell condivisa, pannelli in vetro con blur sul canvas,
  hero, HUD a pillole, dock laterale desktop / bottom sheet mobile, modali e
  toast in vetro; il canvas resta scuro (osservatorio) mentre il chrome segue
  il tema chiaro/scuro.
- **Accessibilità**: `<h1>`, tab ARIA con frecce, label associate, focus trap e
  ripristino focus nei modal, target ≥44 px, select 16 px, annunci toast,
  `prefers-reduced-motion`.
- **PWA offline**: service worker versionato, precache completo, nessun CDN.

## Performance

Il vecchio loop ridisegnava il canvas 60 volte al secondo anche da fermo e
disegnava ogni triangolo/segmento con `shadowBlur` e stringa `hsl()` separati.
Ora:

- **render on-demand**: `requestAnimationFrame` viene richiesto solo quando
  serve (input, camera, spin, reveal, chaos); HUD aggiornata max 4×/s e ferma
  quando il render dorme;
- **geometria in `Path2D`** raggruppata per bucket di colore/livello: poche
  decine di fill/stroke per frame invece di migliaia;
- **cache world-space** della geometria con glow a bassa risoluzione: durante
  pan/zoom/spin si trasforma solo l’immagine cache, poi re-render nitido;
- **glow budget** adattivo per qualità e conteggio; glow disattivato durante il
  drag dei parametri e oltre le soglie di elementi;
- **chaos incrementale** su buffer offscreen con `chaosBatch` (vertici e pesi
  calcolati una volta per frame, niente allocazioni per punto).

## Architettura

```
sierpinski/
├── index.html · css/app.css · manifest.webmanifest · icon.svg · icons/ · sw.js
├── js/
│   ├── config.js     forme, qualità, palette, preset, EN/IT
│   ├── i18n.js · storage.js · rng.js
│   ├── fractal.js    generatori puri + chaosBatch + maxDepthFor
│   ├── camera.js     pan/zoom/rotate + reset animato
│   ├── render.js     renderer batched/cached, glow budget, chaos buffer
│   ├── ui.js · main.js
└── tests/
    ├── logic-test.mjs      23 test su geometria, caos, storage, i18n
    └── structure.test.mjs  7 test su HTML/CSS/i18n/asset/SW/a11y
```

## Test

```bash
node projects/sierpinski/tests/logic-test.mjs
node --test projects/sierpinski/tests/structure.test.mjs
```

E2E (Playwright, desktop + iPhone emulato):

```bash
cd tools/quality
npx playwright test e2e/sierpinski.spec.mjs
```

## Registro catalogo
`assets/js/projects-data.js` — id `sierpinski-explorer`, badge "Math", icona 📐.
