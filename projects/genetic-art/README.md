# 🧬 Genetic Art — Liquid Glass Biolab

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

> Disegna creature bioluminescenti, selezionale come genitori, premi **EVOLVI** e guarda generazioni di forme organiche nascere, mutare e ramificarsi. Ogni segmento è un **neurone** il cui colore è un **gene**.

Laboratorio di evoluzione artistica interattiva: genoma ibrido da 24 segmenti × 12 geni,
crossover, mutazioni strutturali e parametriche, fitness che impara il tuo gusto,
5 modalità 3D, disegno di semi, export PNG/SVG/JSON, condivisione via URL e PWA
offline. Tutto locale, nessun upload, nessuna CDN.

## ✨ Novità 0.2.0

- **Helix Core (Blender 5.3)**: modello 3D originale in vetro liquido — capsula in
  vetro con doppia elica DNA, 12 sfere-gene luminose, seme centrale, barre dei 6
  tratti, piedistallo e card fluttuanti — esportato in `models3d/helix-core.glb` e
  renderizzato in:
  - `assets/genetic/hero.webp` + `assets/genetic/og.webp` (1200×630, anche immagine
    Open Graph);
  - 4 still di stato (`state-idle`, `state-evolve`, `state-compare`, `state-diorama`);
  - **24 frame** per il turntable interattivo dell’hero (`assets/genetic/turntable/`);
  - **6 icone vetro** dei tipi primitivi (`assets/genetic/types/`) usate nella
    palette “Disegna un seme”;
  - icone PWA 192/512/maskable/apple + favicon rigenerate da
    `assets/genetic/icon-source.png`.
- **Rifacimento Liquid Glass completo**: hero/onboarding con Helix Core e turntable
  (drag mouse/touch, frecce `←`/`→`, auto-rotazione, `prefers-reduced-motion`),
  HUD in vetro sintetico a due layer (tint, bordi speculari, sheen, ombre) sopra il
  canvas WebGL per non perdere frame-rate, vetro con blur/rifrazione reale su hero e
  dialoghi (con scena in pausa), tema chiaro/scuro e lingua EN/IT sincronizzati col
  Project Shell.
- **Nuova UI responsive**: top bar con modalità e azioni, dock genitori con slider
  mutazione/popolazione, inspector con fitness e azioni, spettrogramma genico,
  bottom sheet con tab Evolvi/Dettagli su mobile, dialoghi accessibili (`<dialog>`),
  toast, tooltip sul hover, scorciatoie tastiera (`1–5`, `E`, `D`, `Spazio`, `Esc`).
- **Three.js r170 locale**: `three.module.js` + `OrbitControls`, `EffectComposer`,
  `RenderPass`, `UnrealBloomPass`, `OutputPass`, `ShaderPass`, `Pass`, `MaskPass` e
  shader vendorizzati in `vendor/three/` (niente unpkg/CDN); precache offline
  completo nel service worker.
- **Refactor modulare e robustezza**:
  - logica pura in `js/genome.js` (random, crossover con riparazione parent,
    mutazione, decode, URL codec base64url compatibile col formato storico,
    import/export file v2, features, fitness, nomi latini, `strokesToGenome`);
  - storage v2 (`pf.genetic.save.v2`) con migrazione automatica dai vecchi
    `ga_lineage/ga_taste/ga_favs/ga_diorama/ga_settings`, sanitizzazione, **cap
    lineage** (240, preservando preferiti e diorama) e gestione quota;
  - `stage.js` con DPR adattivo, pausa quando la tab è nascosta o un dialogo è
    aperto, riduzione movimento, dispose completo di geometrie/materiali/**texture**;
  - fix: `id="countLabel"` duplicato, reset con modale glass al posto di `confirm()`,
    autopilota guidato da `settings.speed`, gomma anche al tap, limite 24 forme nel
    disegno, export PNG con ripristino di renderer/camera, link condivisibili
    compatibili con gli hash esistenti.

## 🎮 Modalità

| Modalità | Cosa fa |
| --- | --- |
| 🌊 **Evoluzione** | Griglia 3D della generazione corrente: clicca le creature (max 2 genitori) e premi EVOLVI. Barra sotto ogni piastra = fitness. |
| 🌳 **Genealogia** | Albero genealogico 3D con nodi-neuroni colorati e archi a gradiente: clicca un nodo per espanderne la creatura e ispezionarla. |
| 👨‍👧 **Confronto** | Figlio e genitori affiancati con legami luminosi: i segmenti mutati pulsano in ambra e lo spettrogramma genico (12 geni × neuroni) evidenzia le cellule mutate. |
| 🫧 **Diorama** | Le creature scelte vivono in un acquario bioluminescente, fluttuando e suonando un sottofondo generato dai loro geni. |
| 🔍 **Dettaglio** | Vista ravvicinata di un singolo individuo con export e condivisione. |

## 🎛️ Controlli

- **Clic** su una creatura → la seleziona come genitore e mostra i dettagli
- **Drag** → orbita la camera · **Scroll/pinch** → zoom
- **✏️ Disegna un seme**: cerchi, steli, nastri, anelli, cristalli e amebe su canvas 2D diventano geni reali
- **▶️ Autopilota**: evoluzione automatica (top-2 per fitness + crossover + immigrazione selvatica)
- **Sliders**: tasso di mutazione (5–80%) e popolazione (4–12)
- **Tastiera**: `1–5` modalità · `E` evolvi · `D` disegna · `Spazio` autopilota · `Esc` chiude le finestre

## 🧩 Export e condivisione

- **PNG / SVG**: esporta la creatura selezionata (PNG dal renderer Three.js, SVG vettoriale ricostruito dal genoma)
- **Genoma JSON v2** (`*.ga.json`): esporta/importa la creatura completa
- **Link**: il genoma è codificato nell’hash (`#…` base64url); aprendo il link la creatura viene importata e salvata nei preferiti (retrocompatibile con gli hash della v0.1)
- **Suono**: Web Audio puro — ogni creatura canta una scala pentatonica derivata dalla sua tinta

## 🧊 Modello 3D e pipeline Blender

```bash
# rigenera modello, hero, still, 24 frame e icone dei tipi (Blender 5.3, Cycles CPU)
blender -b -P projects/genetic-art/blender/build_helix_core.py

# solo le icone dei 6 tipi
blender -b -P projects/genetic-art/blender/build_helix_core.py -- --icons-only

# anteprima veloce in una cartella temporanea
blender -b -P projects/genetic-art/blender/build_helix_core.py -- --quick

# icone PWA + Open Graph con testo (richiede Pillow)
python3 projects/genetic-art/tools/make_icons.py
```

Lo script `blender/build_helix_core.py` costruisce tutto da zero, senza asset
esterni: capsula in vetro con bevel, pannello abisso, doppia elica di sfere
collegate, 12 sfere-gene con 6 colori, seme centrale con alone e anello, 6 barre
dei tratti, copertura in vetro, piedistallo con anello luminoso, card e gocce di
vetro. Esporta il GLB con materiali fisici (trasmissione, IOR, coat, emissioni) e
converte i render PNG in WebP con `cwebp`. I file generati sono inclusi nel
progetto.

| Output | Uso |
| --- | --- |
| `models3d/helix-core.glb` | modello 3D riutilizzabile, incluso nella cache offline |
| `assets/genetic/hero.webp` · `og.webp` · `icons/og-image.png` | hero e Open Graph 1200×630 |
| `assets/genetic/state-*.webp` | still di stato del laboratorio |
| `assets/genetic/turntable/helix-00..23.webp` | 24 frame del turntable dell’hero |
| `assets/genetic/types/*.webp` | 6 icone vetro dei tipi primitivi |
| `assets/genetic/icon-source.png` | still trasparente per le icone |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple e favicon |

## 🏗️ Architettura

```
genetic-art/
├── index.html · manifest.webmanifest · icon.svg · sw.js · version.json
├── css/app.css                design system Liquid Glass Biolab + responsive
├── js/
│   ├── config.js              costanti genoma, range, tipi, asset, stringhe EN/IT
│   ├── i18n.js                sync lingua col Project Shell
│   ├── rng.js                 mulberry32, hash, gauss, clamp/wrap
│   ├── genome.js              logica pura: random, crossover, mutazione, fitness, nomi, codec
│   ├── storage.js             profilo v2, migrazione, sanitizzazione, cap lineage
│   ├── export.js              SVG vettoriale + download helper
│   ├── audio.js               WebAudio generativo
│   ├── glass.js               rifrazione SVG Chromium su overlay
│   ├── turntable.js           turntable frame-by-frame vanilla
│   ├── stage.js               renderer, bloom, 5 modalità 3D, raycast, export PNG
│   ├── ui.js                  HUD, pannelli, dialoghi, canvas disegno, spettrogramma
│   └── main.js                stato, evoluzione, selezione, export, wiring
├── vendor/three/              Three.js r170 + addon postprocessing locali
├── blender/build_helix_core.py
├── models3d/helix-core.glb
├── assets/genetic/            hero, og, still, 24 frame, 6 icone tipo
├── icons/                     icone PWA + og-image
├── tools/make_icons.py        icone + OG da render Blender (Pillow)
├── tools/check-links.mjs      verifica link interni + link README
├── tests/                     logic-test, storage.test, structure.test
└── legacy-genetic-art.*       splash storico (stub PWA conforme)
```

## 🔗 Fonti e link

- [Three.js](https://threejs.org/) r170 (vendorizzato localmente, licenza MIT in `vendor/three/LICENSE-three.txt`)
- [Blender](https://docs.blender.org/) 5.3 per modello e render
- [MDN Web Docs — Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)

Verifica automatica di link interni, vendor, precache, catalogo e link README:

```bash
node projects/genetic-art/tools/check-links.mjs          # interno + link README
node projects/genetic-art/tools/check-links.mjs --offline # solo link interni
```

## 🧪 Test

```bash
node projects/genetic-art/tests/logic-test.mjs
node --test projects/genetic-art/tests/structure.test.mjs projects/genetic-art/tests/storage.test.mjs
cd tools/quality && npx playwright test e2e/genetic-art.spec.mjs   # desktop + mobile
```

## 💾 Persistenza (localStorage)

| Chiave | Contenuto |
| --- | --- |
| `pf.genetic.save.v2` | profilo unico: lineage (cap 240), taste, preferiti, diorama, impostazioni |
| `ga_lineage` · `ga_taste` · `ga_favs` · `ga_diorama` · `ga_settings` | vecchie chiavi v0.1, migrate automaticamente e rimosse |

## Note

- La scena WebGL resta bioluminescente in entrambi i temi; i pannelli e gli overlay
  seguono il tema chiaro/scuro del Project Shell.
- Se WebGL non è disponibile, l’app mostra un avviso glass e resta utilizzabile per
  semi casuali, disegno e autopilota.
