# Coloring Studio — Prism Atelier

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Atelier di colorazione locale in un’interfaccia **Liquid Glass “Porcellana”**: 72 disegni originali, foto trasformabili in contorni, strumenti di pittura, pipetta, autosalvataggio dell’opera ed export PNG, tutto nel browser. La scena **Color Atelier Mk II** è modellata in **Blender 5.3** e resa viva da Three.js.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/coloring/>

## Cosa fa

- **72 disegni originali**: 12 disegni base + 60 pagine line-art della libreria in `templates.js` (animali, natura, cibo, veicoli, oceano, fantasia, spazio, feste, pattern, edifici), con miniature generate al volo.
- **Libreria**: ricerca, categorie localizzate, disegno casuale, preferiti, recenti e ultimo disegno ripristinato.
- **Strumenti**: riempimento con tolleranza, pennello, arcobaleno, spray, gomma e **pipetta** per prelevare un colore dalla tela; dimensioni pennello e tolleranza regolabili; cursore a cerchio.
- **Foto**: caricamento locale di PNG/JPEG/WebP fino a 25 MB con modalità Colore, Bianco e nero e Contorni (Sobel).
- **Colori**: palette di 24 pozzetti in vetro, color picker personalizzato e colori recenti. Il colore attivo ricolora in tempo reale la scena 3D.
- **Autosalvataggio**: l’opera corrente (disegno o foto + modalità) viene salvata in IndexedDB e ripristinata al reload; chip di stato “Salvato in locale”.
- **Cronologia**: annulla/ripeti fino a 25 stati con pulsanti e scorciatoie Ctrl/⌘+Z, Ctrl/⌘+Shift+Z / Ctrl+Y.
- **Export**: download PNG con nome legato al disegno (`coloring-studio-*.png`).
- **Scena 3D viva**: Color Atelier Mk II con viewer Three.js su desktop, orbita con drag/frecce, rotazione automatica, materiali ricolorati dal vivo e stati `idle` / `active` / `saved` / `error`; fallback progressivo a 36 frame e still.
- **Interfaccia Prism Atelier**: tema notte e tema Porcellana, layout desktop a tre colonne, canvas su carta porcellana, mobile-first con controlli ≥44 px.
- **EN/IT**, PWA installabile e funzionamento offline.

## Struttura

```text
projects/coloring/
├─ index.html · manifest.webmanifest · icon.svg · sw.js
├─ fonts/                    Inter latin + licenza OFL
├─ vendor/                   Three.js r160, GLTFLoader, BufferGeometryUtils, licenza
├─ templates.js              60 disegni SVG normalizzati
├─ assets/blender/
│  ├─ hero.webp / og.webp
│  ├─ state-{idle,active,saved,error}.webp
│  ├─ detail-{wheel,brush,tile}.webp
│  └─ turntable/colorstudio-00..35.webp
├─ models3d/coloring-studio.glb
├─ blender/build_coloring.py  pipeline Blender 5.3 headless
├─ tools/make_icons.py        icone PWA e OG card (Pillow)
├─ css/app.css                Porcelain Liquid Glass, layout e componenti
├─ js/
│  ├─ app.js                  controller: canvas, UI, foto, autosave, PWA
│  ├─ editor.js               flood fill, Sobel, colori, HistoryStack (puro)
│  ├─ templates-builtin.js    12 disegni base
│  ├─ storage.js              impostazioni, preferiti, recenti
│  ├─ autosave.js             IndexedDB dell’opera corrente
│  ├─ scene.js                viewer 3D, turntable 36 frame e fallback
│  ├─ viewer3d.js             scena Three.js, luci e ricolorazione materiali
│  └─ i18n.js                 EN/IT + nomi disegni
└─ tests/                     test Node (editor, storage, autosave, struttura, i18n)
```

## Dati e privacy

| Chiave | Contenuto |
| --- | --- |
| `pf.coloring.settings` | strumento, colore, dimensioni, tolleranza, disegno, categoria, colori e disegni recenti |
| `pf.coloring.favorites` | elenco dei disegni preferiti |
| `pf.shell.favorites`, `pf.theme`, `pf.lang` | preferenze della shell |
| IndexedDB `coloring-studio-art` | opera corrente (PNG) + blob della foto sorgente |

Le foto vengono lette in locale su canvas e mai inviate; preferiti, colori, miniature e opera corrente restano nel browser. La cronologia delle modifiche è in memoria e si azzera ricaricando la pagina.

## Asset Blender — Color Atelier Mk II

```bash
# Blender 5.3.1 con CLI
blender --version

# rigenera GLB, hero, OG, 4 still, 3 dettagli e 36 frame turntable
blender -b -P projects/coloring/blender/build_coloring.py

# anteprima rapida in una cartella temporanea
blender -b -P projects/coloring/blender/build_coloring.py -- --quick

# solo una sezione: hero | og | stills | details | frames | glb
blender -b -P projects/coloring/blender/build_coloring.py -- --only stills
blender -b -P projects/coloring/blender/build_coloring.py -- --only frames --frames=36

# icone PWA e OG PNG dagli asset Blender (richiede Pillow)
python3 projects/coloring/tools/make_icons.py
```

Lo script costruisce da zero una natura morta da atelier: vassoio in vetro spesso con 9 pozzetti (`PaintWell_0…8`), piastrella istoriata in vetro con 7 celle (`TileCell_0…6`) su cavalletto, ruota cromatica con 12 sfere (`ColorRingBead_0…11`), barattolo con pennello, pennello piatto, matita, tessere e gocce sospese. Nodi e materiali sono nominati in modo stabile (`Well_*`, `RingColor_*`, `Tile_*`, `BrushTip`, `LabelInk`) per essere ricolorati dal viewer.

| Output | Uso |
| --- | --- |
| `models3d/coloring-studio.glb` (~1,4 MB) | modello con 92 nodi e 44 materiali, caricato da Three.js e messo in cache dal service worker al primo uso del viewer |
| `assets/blender/turntable/colorstudio-00..35.webp` | 36 frame trasparenti 480×600 per il turntable di fallback |
| `assets/blender/state-{idle,active,saved,error}.webp` | still 720×900 con posa e luce dedicate |
| `assets/blender/detail-{wheel,brush,tile}.webp` | dettagli 640×640 usati nella scena e nella UI |
| `assets/blender/hero.webp` · `og.webp` | hero 1200×1500 e Open Graph 1200×630 |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple, OG PNG e favicon |

## Viewer 3D e fallback

- `js/viewer3d.js` carica il GLB con Three.js r160 e GLTFLoader vendorizzati localmente, genera un environment map PMREM da una panoramica dipinta su canvas e applica luci fisiche.
- Nella card Color Atelier il modello ruota lentamente, si trascina per orbitare (anche con le frecce da tastiera) e riflette il colore attivo: pozzetto centrale, punta dei pennelli, etichetta e stati della scena cambiano in tempo reale; la palette ricolora pozzetti, sfere e celle della piastrella.
- Il caricamento di `viewer3d.js` è differito e avviene solo su desktop con puntatore fine, senza `saveData`, `prefers-reduced-motion` o renderer software (SwiftShader/llvmpipe).
- Fallback progressivo: **WebGL GLB** → **36 frame turntable** → **still**. Su mobile, risparmio dati o errore WebGL la scena resta un’immagine statica senza bloccare l’editor.

## Test

```bash
# test Node (editor, storage, autosave, struttura, i18n, template)
node --test projects/coloring/tests/*.test.mjs

# test browser (desktop + iPhone emulato)
cd tools/quality
npm ci
npx playwright install --with-deps chromium
npx playwright test e2e/coloring.spec.mjs
```

I test Node coprono riempimento, pennello, undo/redo, conversioni, Sobel, validazione file, storage, normalizzazione autosave, struttura HTML/CSS/SW, asset Blender (nodi e materiali GLB, 36 frame, still, dettagli), i18n e 72 disegni. Playwright verifica editor, pipetta, autosave e ripristino di disegno e foto, libreria, lingua, modalità foto, export PNG, layout mobile, scena 3D o fallback e uso offline.

## Deploy

Pagina statica su GitHub Pages. La versione della cache del service worker è gestita da `version.json` (`npm run versions:set -- --id coloring-studio --version x.y.z`); il service worker root del portfolio preserva le cache `coloring-studio-*`.
