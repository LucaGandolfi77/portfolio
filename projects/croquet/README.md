# Crochet Studio 3D — Visual Guide & Practice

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

Guida interattiva all’uncinetto in **3D** e rhythm game rilassante: 7 punti base, 25 step animati, modelli **Blender 5.3.1** esportati in GLB e renderizzati con **Three.js** locale, interfaccia **Liquid Glass** con Project Shell, tema chiaro/scuro, **IT/EN** e **PWA offline**. Tutto resta sul dispositivo: nessun account, nessun tracciamento, nessun font esterno.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/croquet/
```

1. **Impara**: scegli uno dei 7 punti (Slip Knot, Chain, Slip Stitch, Single Crochet, Half-Double, Double Crochet, Magic Ring), ruota la scena 3D con drag o frecce e avanza tra gli step con i controlli, lo scrub, i pallini, la lista step o la tastiera (`←`/`→`, `Spazio`).
2. **Pratica**: scegli modalità (**Zen**, **60 s**, **Livelli**) e velocità (**Facile**, **Normale**, **Difficile**), poi premi **Inizia a lavorare** e tocca il canvas (o `Spazio`) quando l’uncinetto entra nell’anello luminoso. `P` mette in pausa.
3. I progressi, i record per modalità/velocità e il mute sono salvati in locale; le impostazioni permettono di azzerare progressi e record con conferma modale.

## Guida 3D (Blender)

- `blender/build_models.py` (Blender 5.3.1) costruisce proceduralmente:
  - `models/crochet.glb`: `CrochetRoot` con `HookRig` (`Hook`, `HookHandle`), `YarnBall`, `YarnBallWrap_0..2`, `TargetLoop`, `StitchTile` e i 25 nodi step (`{knot,chain,slst,sc,hdc,dc,magic}_s0..N`) con materiali `Yarn_*`, `HookWood`, `HookSteel`, `YarnBallMat`, `TileMat`, `LoopGlowMat`;
  - render `blender/renders/hero.png` e sette card `blender/renders/stitches/*.png` (una mini-scena pulita per ogni punto).
- `tools/make_icons.py` converte i render in `assets/hero.webp` e `assets/stitches/*.webp` e genera icona SVG, icone PWA 192/512/maskable, apple-touch 180 e OG image 1200×630.
- `js/renderer3d.js` carica il GLB con Three.js locale (`vendor/`):
  - **LearnScene**: mostra un nodo step alla volta, muove l’uncinetto lungo i percorsi definiti in `js/stitches.js`, camera orbitabile con drag/frecce/Home, reset vista, auto-sway disattivato con `prefers-reduced-motion`;
  - **PracticeScene**: fa scorrere `HookRig` sulla pista, pulsa `TargetLoop`, costruisce la swatch con `InstancedMesh` da `StitchTile` (perfetto corallo `#ff6b8a`, buono menta `#5fd6b5`), flash sul colpo e camera orbitabile.
- Fallback senza WebGL: in **Impara** appare la preview Blender del punto, in **Pratica** un tavolo Canvas 2D equivalente (`js/fallback2d.js`).

## Regole della pratica

La logica pura è in `js/game.js`, deterministica e testabile senza DOM:

- **Timing**: fase normalizzata `0..1`, target `0.82`; finestre in millisecondi indipendenti dalla larghezza del canvas: **Perfetto** ≤ 45 ms, **Buono** ≤ 90 ms.
- **Punteggio**: 150 × moltiplicatore (perfetto), 80 × moltiplicatore (buono); il moltiplicatore sale fino a ×5 ogni 5 colpi consecutivi; il colpo buono/perfetto accelera leggermente il ritmo, il miss lo rallenta.
- **Modalità**: **Zen** infinita; **60 s** a tempo; **Livelli** con 5 obiettivi da 12 → 16 → 20 → 24 → 28 punti (100 colpi totali) e speed-up progressivo.
- **Velocità**: periodo base 1800 ms (Facile), 1500 ms (Normale), 1250 ms (Difficile), con pavimenti adattivi 950/820/720 ms.
- **Fabric**: la swatch 3D conserva fino a 180 tile, con gli ultimi colpi evidenziati.
- **Audio**: effetti procedurali WebAudio (`js/audio.js`), mute persistente.

## Dati locali e migrazione

- Chiave unica `pf.crochet.state` (versione 2): `{ version, progress: { stitchId: stepDone }, best: { mode: { diff: score } }, prefs: { sound } }`.
- Migrazione automatica dalle vecchie chiavi `crochet_progress_v2`, `crochet_sound_v2` e `crochet_best_v2_<mode>_<diff>`; i dati vengono normalizzati e limitati (step 0..N, punteggi 0..99999999).
- Nessun dato esce dal dispositivo; il debug API `window.__CROQUET__` è disponibile per test e diagnostica.

## Usabilità e accessibilità

- **Project Shell** con titolo, back/home, condivisione, lingua EN/IT (`data-languages="en,it"`, inglese predefinito) e tema chiaro/scuro sincronizzati.
- **Liquid Glass**: pannelli vetro con bordo prismatico, sheen al puntatore, rifrazione SVG progressiva su Chromium desktop, aurora pastello, target touch ≥ 44 px.
- Iconografia SVG locale (nessuna emoji come controllo), skip link, focus visibile, focus trap nelle modali, chiusura con Escape, `aria-live` per i toast, etichette per tutti i controlli.
- `prefers-reduced-motion` rispetta l’utente in CSS e nelle scene 3D.
- Layout responsive da 320 px a desktop, HUD a griglia, nessun overflow orizzontale.

## PWA offline

- `manifest.webmanifest` con icone proprie, `display: standalone`, tema `#f7e9df`.
- `sw.js` con blocco versionato (`crochet-simulator`, `0.2.0`), `BASE` relativo, precache di shell, CSS, moduli JS, vendor Three.js, GLB, WebP, icone e asset condivisi, strategia network-first con fallback cache, cleanup limitato al prefisso dell’app e alle cache legacy `croquet-pwa-*`.

## Test

```bash
# unit test Node (logica, storage, i18n, struttura, GLB, PWA)
node --test projects/croquet/tests/*.test.mjs
node scripts/run-tests.mjs projects/croquet

# E2E Playwright (desktop + mobile)
cd tools/quality
npx playwright test e2e/crochet-simulator.spec.mjs --reporter=line --trace=off
```

## Struttura

```text
projects/croquet/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css
├── js/
│   ├── stitches.js     catalogo 7 punti, 25 step, nodi GLB e percorsi uncinetto
│   ├── game.js         motore ritmico puro: timing, punteggi, modalità, livelli
│   ├── storage.js      pf.crochet.state, migrazione legacy, normalizzazione
│   ├── i18n.js         dizionari EN/IT e sync Project Shell
│   ├── audio.js        effetti WebAudio procedurali
│   ├── renderer3d.js   LearnScene + PracticeScene Three.js
│   ├── fallback2d.js   tavolo pratica Canvas 2D senza WebGL
│   ├── glass.js        sheen e rifrazione SVG
│   └── app.js          controller UI, HUD, modali, 3D, eventi
├── blender/
│   ├── build_models.py generatore GLB + render
│   └── renders/        hero.png e stitches/*.png
├── models/crochet.glb
├── assets/             hero.webp, stitches/*.webp
├── icons/              icone PWA, apple-touch, og-image.png
├── tools/make_icons.py
├── vendor/             Three.js locale + GLTFLoader + licenza
└── tests/              stitch, game, storage, i18n, struttura
```

## Licenza e crediti

- Modelli 3D e render generati proceduralmente con Blender 5.3.1.
- Three.js incluso localmente in `vendor/` (licenza MIT in `vendor/LICENSE-three.txt`).
- Nessun font o asset remoto; il progetto è pronto per l’hosting statico su GitHub Pages.
