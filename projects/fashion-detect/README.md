# 🧵 Fashion Detect — Liquid Glass Atelier

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Analisi di capi **direttamente nel browser** con un modello di visione
zero-shot **CLIP ViT-B/32**: categorie, confidenza, palette colori stimata e
abbinamenti a un catalogo demo locale. Nessun upload, nessun token API, nessun
tracking. L’interfaccia è **Liquid Glass**, con un diorama 3D **Blender**
(“Atelier Prism”) visibile in WebGL o come turntable pre-renderizzato.

## ✨ Novità 0.2.0 — Atelier Prism

- **Visione locale zero-shot**: `js/vision-worker.js` esegue
  `Xenova/clip-vit-base-patch32` (q8, ~153 MB) in un Web Worker con
  Transformers.js 3.3.1 su WASM. Niente più token Hugging Face né chiamate
  dirette del browser all’API: i pesi vengono scaricati al primo uso e restano
  nella cache del browser. Il runtime CDN e i pesi sono gli unici accessi
  esterni; le foto non lasciano mai il dispositivo.
- **Classificazione e prodotti**: etichette candidate libere (default: 15 capi,
  fino a 24) con preset rapidi (tutti i capi, sopra e giacche, parti inferiori,
  calzature, accessori). Un’unica chiamata CLIP valuta etichette utente e
  catalogo demo; `parseAnalysis` separa top-5, margine, confidenza
  alta/media/bassa e ranking prodotti.
- **Palette e cronologia**: estrazione palette locale dai pixel (quantizzazione
  in cluster ispirati a LAB, 6 colori + nomi IT/EN approssimati), cronologia
  degli ultimi 12 scan con miniatura, palette, prodotto migliore e riapertura
  del risultato salvato; `pf.fashionDetect.save.v1` con fallback quota-safe
  (prima scarta le miniature).
- **Input flessibile**: trascinamento file, selettore foto, fotocamera
  (`capture="environment"`), esempio demo ciclico con illustrazioni locali e
  normalizzazione a 1024 px lato massimo (max 8 MB in ingresso).
- **Atelier Prism (Blender 5.3)**: manichino sartoriale in vetro liquido con
  nastro metrico luminoso, lente sul petto, anelli di scansione, rail con 3
  campioni di tessuto, 3 cartellini, 4 gemme focale e 14 moti di polvere.
  Render: `hero.webp` 1600×1000, `og.webp` 1200×630, 5 still di stato
  (`idle`, `scanning`, `analyzing`, `result`, `error`), 3 dettagli (`form`,
  `swatches`, `focus`), **36 frame** turntable e `icon-source.png`; GLB in
  `models3d/fashion-prism.glb`.
- **Stage adattivo**: viewer Three.js locale (`vendor/`) con animazioni
  (anelli, bobina di scansione, swatches, gemme, polvere) e orbite drag/frecce;
  fallback automatico al turntable a 36 frame o agli still di stato su mobile,
  SwiftShader, `prefers-reduced-motion` e `saveData`.
- **Liquid Glass rifatto**: font locali Inter + Cormorant Garamond, sprite di
  icone SVG, tema chiaro/scuro, pannelli con rifrazione SVG solo su Chromium,
  layout responsive, target ≥ 44 px, dialoghi accessibili con focus restituito.
- **PWA v0.2.0**: service worker versionato con shell, moduli, vendor, font,
  GLB, 5 still, 3 dettagli, 36 frame e 6 prodotti demo; manifest con icone
  any/maskable; stato offline visibile e palette/cronologia sempre utilizzabili.

## 🧠 Come funziona (e cosa non fa)

1. La foto viene ridimensionata a lato massimo 1024 px e codificata in JPEG.
2. Il Web Worker carica il modello una sola volta (progresso visibile) e
   calcola similarità testo-immagine per le etichette candidate + catalogo.
3. `parseAnalysis` ordina i risultati, calcola il margine tra primo e secondo
   capo e assegna una fascia di confidenza:
   - **alta**: top ≥ 45% e margine ≥ 10 punti;
   - **media**: top ≥ 22% e margine ≥ 4 punti;
   - **bassa**: altrimenti, con invito a riprovare con più luce o etichette
     più specifiche.
4. La palette è una stima cromatica (non una misura di tessuto).

**Limiti dichiarati**: è una classificazione zero-shot di categoria, non
segmentazione per singolo capo, né parsing di outfit multipli, tessuti, marche,
taglie o virtual try-on. Le etichette personalizzate funzionano meglio in
inglese. Il catalogo prodotti è una demo locale con illustrazioni originali,
non un negozio reale.

## 🔒 Privacy e fonti

- Le immagini restano nel browser: nessun upload, nessun token, nessun
  tracking. Le miniature della cronologia sono salvate solo in `localStorage`
  sul dispositivo.
- Unici host esterni: `cdn.jsdelivr.net` per il runtime `@huggingface/transformers@3.3.1`
  (MIT) e `huggingface.co` per i pesi `Xenova/clip-vit-base-patch32` (MIT).
  Entrambi sono richiesti solo al primo uso del modello e usano la cache del
  browser; il service worker non intercetta richieste cross-origin.
- Nessuna CDN per UI, font, Three.js, suoni o immagini: tutto il resto è locale.

## 🧊 Modello 3D e pipeline Blender

```bash
# rigenera modello, hero, og, 5 still, 3 dettagli, 36 frame e icon-source (Blender 5.3, Cycles CPU)
blender -b -P projects/fashion-detect/blender/build_fashion_prism.py

# anteprima veloce / solo OG / solo frame
blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --quick
blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --og-only
blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --only frames --frames=36

# icone PWA + Open Graph con testo (richiede Pillow)
python3 projects/fashion-detect/tools/make_icons.py

# illustrazioni locali del catalogo demo (richiede Pillow)
python3 projects/fashion-detect/tools/make_art.py
```

Lo script costruisce tutto da zero: podio in vetro con anelli luminosi e nastro
metrico, manichino sartoriale con profilo tornito, nastro in spirale, lente
focale, anelli di scansione, alone verticale, rail in ottone con tre campioni di
tessuto e cartellini, gemme orbitanti e polvere luminosa. Esporta il GLB con
materiali fisici e converte i render PNG in WebP con `cwebp`.

| Output | Uso |
| --- | --- |
| `models3d/fashion-prism.glb` | modello 3D per lo stage Three.js, incluso nella cache offline |
| `assets/fashion/hero.webp` · `og.webp` | hero/Open Graph (anche `icons/og-image.png` 1200×630) |
| `assets/fashion/state-*.webp` | 5 still di stato del palcoscenico e dei pannelli |
| `assets/fashion/detail-{form,swatches,focus}.webp` | dettagli del modello nella hero |
| `assets/fashion/turntable/fashion-00..35.webp` | 36 frame del turntable interattivo |
| `assets/fashion/products/*.webp` | 6 illustrazioni originali del catalogo demo |
| `assets/fashion/icon-source.png` | still trasparente per la generazione icone |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple e favicon |

## 🏗️ Architettura

```text
projects/fashion-detect/
├─ index.html · manifest.webmanifest · icon.svg · sw.js · version.json
├─ css/app.css                  Liquid Glass, font locali, tema chiaro, responsive
├─ js/
│  ├─ config.js                 modello, etichette, preset, prodotti, stringhe IT/EN
│  ├─ i18n.js                   sync lingua col Project Shell
│  ├─ labels.js                 normalizzazione etichette, confidenza, ranking (puro)
│  ├─ palette.js                quantizzazione colori + nomi (puro) + helper canvas
│  ├─ storage.js                profilo v1, cronologia, quota-safe
│  ├─ vision-worker.js          pipeline CLIP zero-shot in Web Worker (Transformers.js)
│  ├─ vision.js                 client worker: load, progress, classify, errori
│  ├─ stage.js                  stage adattivo: Three.js o turntable/still
│  ├─ viewer3d.js               scena Three.js locale (GLB, animazioni, stati)
│  ├─ glass.js                  rifrazione SVG Chromium con feature detection
│  ├─ ui.js                     risultati, palette, prodotti, cronologia, dialoghi
│  └─ main.js                   bootstrap, input foto, analisi, persistenza
├─ vendor/                      Three.js + GLTFLoader/BufferGeometryUtils (MIT)
├─ fonts/                       Inter + Cormorant Garamond (OFL)
├─ blender/build_fashion_prism.py  pipeline Blender headless
├─ models3d/fashion-prism.glb
├─ assets/fashion/              hero, og, still, dettagli, 36 frame, prodotti
├─ icons/                       icone PWA + og-image
├─ tools/make_icons.py          icone + OG da render Blender (Pillow)
├─ tools/make_art.py            illustrazioni prodotti locali (Pillow)
└─ tests/                       logic, storage, structure
```

## 🧪 Test

```bash
node --test projects/fashion-detect/tests/*.test.mjs
cd tools/quality && npx playwright test e2e/fashion-detect.spec.mjs   # desktop + mobile
```

La suite Playwright sostituisce il worker CLIP con uno stub deterministico per
testare UI, persistenza, errori e retry; la struttura del worker reale e i
modelli sono coperti dai test statici e verificati manualmente.

## Note

- Le illustrazioni del catalogo demo sono generate proceduralmente (Pillow) e
  incluse nel repository: nessuna foto stock remota.
- Il primo caricamento del modello richiede rete; dopo il download i pesi sono
  nella cache del browser. Il service worker mette in cache shell, modelli
  Blender e asset locali per l’uso offline.
- I risultati sono una stima: verifica sempre con occhio critico, soprattutto
  con confidenza bassa o illuminazione scarsa.
