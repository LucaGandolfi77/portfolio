# Coloring Studio

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Studio di colorazione locale in un’interfaccia liquid glass: 72 disegni originali,
foto trasformabili in contorni, strumenti di pittura, preferiti e export PNG,
tutto nel browser. Nessuna immagine viene caricata.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/coloring/>

## Cosa fa

- **72 disegni originali**: 12 disegni base + 60 pagine line-art della libreria
  in `templates.js` (animali, natura, cibo, veicoli, oceano, fantasia, spazio,
  feste, pattern, edifici) con miniature generate al volo.
- **Libreria**: ricerca, categorie localizzate, disegno casuale, preferiti,
  recenti e ultimo disegno ripristinato.
- **Strumenti**: riempimento con tolleranza, pennello, arcobaleno, spray e
  gomma; dimensioni pennello e tolleranza regolabili; cursore a cerchio.
- **Foto**: caricamento locale di PNG/JPEG/WebP fino a 25 MB con modalità
  Colore, Bianco e nero e Contorni (Sobel) per colorare le proprie immagini.
- **Colori**: palette da 24 tinte, color picker personalizzato e colori recenti.
- **Cronologia**: annulla/ripeti fino a 25 stati (pulsanti e scorciatoie
  Ctrl/⌘+Z, Ctrl/⌘+Shift+Z / Ctrl+Y), svuota tela ripristinando il disegno base.
- **Export**: download PNG con nome legato al disegno (`coloring-studio-*.png`).
- **Scena Blender**: tavolozza in vetro liquido con colori, pennelli, matita,
  barattolo e ruota cromatica, modellata e renderizzata con Blender; stati
  `idle` / `active` / `saved` / `error`, turntable a 24 fotogrammi su desktop con
  puntatore fine (trascinamento o frecce) e fallback a immagini statiche su
  mobile, risparmio dati o movimento ridotto.
- **Interfaccia liquid glass**: shell condivisa del portfolio, tema chiaro/scuro,
  layout desktop a tre colonne e mobile-first, safe-area e controlli ≥44 px.
- **EN/IT**, PWA installabile e funzionamento offline.

## Struttura

```text
projects/coloring/
├─ index.html
├─ manifest.webmanifest
├─ sw.js                    # shell versionata coloring-studio--<versione>--<build>
├─ icon.svg / icons/        # icone PWA + og-image generati da Blender
├─ templates.js             # libreria originale di 60 disegni SVG normalizzati
├─ assets/blender/
│  ├─ hero.webp / og.webp
│  ├─ state-{idle,active,saved,error}.webp
│  └─ turntable/colorstudio-00..23.webp
├─ models3d/coloring-studio.glb
├─ blender/build_coloring.py # scena procedurale Blender (render + GLB)
├─ tools/make_icons.py      # icone e OG card dalle immagini Blender
├─ css/app.css              # liquid glass, layout e componenti
├─ js/
│  ├─ app.js                # controller: canvas, UI, foto, preferiti, PWA
│  ├─ editor.js             # flood fill, Sobel, conversioni, history (puro)
│  ├─ templates-builtin.js  # 12 disegni base con contesto esplicito
│  ├─ storage.js            # impostazioni, preferiti, recenti
│  ├─ scene.js              # turntable Blender, stati e fallback
│  └─ i18n.js               # EN/IT + nomi disegni
└─ tests/                   # test Node (editor, storage, struttura, i18n)
```

## Dati e privacy

| Chiave | Contenuto |
| --- | --- |
| `pf.coloring.settings` | strumento, colore, dimensioni, tolleranza, disegno, categoria, colori e disegni recenti |
| `pf.coloring.favorites` | elenco dei disegni preferiti |
| `pf.shell.favorites`, `pf.theme`, `pf.lang` | preferenze della shell |

Le foto vengono lette in locale su canvas e mai inviate; preferiti, colori e
miniature restano nel browser. La cronologia delle modifiche è in memoria e si
azzera ricaricando la pagina.

## Asset Blender

```bash
blender -b -P projects/coloring/blender/build_coloring.py
python3 projects/coloring/tools/make_icons.py
```

Lo script esporta `models3d/coloring-studio.glb` e renderizza hero, OG card,
stati e i 24 fotogrammi del turntable in `assets/blender/`. `make_icons.py`
genera `icons/*.png` e `icons/og-image.png` a partire da `state-active.webp` e
`hero.webp`. Il browser usa gli asset già renderizzati, senza Three.js.

## Test

```bash
node --test projects/coloring/tests/*.test.mjs
```

E2E (Playwright, Chromium desktop + iPhone emulato):

```bash
cd tools/quality
npm ci
npx playwright install --with-deps chromium
npx playwright test e2e/coloring.spec.mjs
```

I test coprono riempimento, pennello, undo/redo, scorciatoie, slider e
persistenza, ricerca/categorie/preferiti/recenti, cambio lingua, modalità foto
Colore/B&N/Contorni, export PNG, layout mobile senza overflow, scena Blender
con fallback e funzionamento offline di shell, moduli e disegni.

## Deploy

Pagina statica su GitHub Pages. La versione della cache del service worker è
gestita da `version.json` (`npm run versions:set -- --id coloring-studio --version x.y.z`);
il service worker root del portfolio preserva le cache `coloring-studio-*`.
