# Text Lab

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

OCR locale da fotocamera e immagini in un’interfaccia liquid-glass: testo
editabile, preprocessing avanzato, coda batch, riquadri di confidenza e export,
tutto nel browser. Tesseract.js, i core WASM e le lingue sono serviti
localmente; nessuna immagine viene caricata.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/text-lab/>

## Cosa fa

- **Fotocamera**: avvio su gesture, scatto, cambio fotocamera, torcia dove
  supportata e scatto automatico quando la pagina è stabile; il frame viene
  letto senza uscire dal dispositivo.
- **Immagini**: upload singolo o multiplo, drag & drop e incolla dagli appunti.
- **OCR**: inglese, italiano o entrambi; modulo di segmentazione (auto, blocco
  singolo, riga singola, testo sparso) e progresso per fase con annullamento.
- **Preprocessing**: scala di grigi e contrasto, rotazione, preset Auto /
  Documento / Foto, ritaglio automatico sul contenuto, raddrizzamento (deskew),
  binarizzazione Otsu, nitidezza e inversione; ritaglio manuale trascinando
  sulla preview.
- **Risultato**: textarea modificabile con statistiche estese (parole,
  caratteri, righe, frasi, paragrafi, parole più frequenti, affidabilità,
  tempo di lettura e durata), ricerca/sostituzione anche regex, trasformazioni
  del testo (maiuscolo, minuscolo, iniziali maiuscole, unisci righe, rimuovi
  sillabazione), copia, download `.txt`, export Markdown / JSON / CSV,
  condivisione, sintesi vocale e pulizia del testo.
- **Riquadri parole**: overlay canvas con box colorati per fascia di
  confidenza; un clic su un riquadro evidenzia la parola nel testo.
- **Batch**: più immagini lette in sequenza con stato per file e risultato
  combinato.
- **Cronologia** locale degli ultimi 20 risultati con ricerca, fissaggio in
  cima, esportazione/importazione JSON, ripristino e cancellazione.
- **Scena Blender**: lente OCR in vetro liquido modellata e renderizzata con
  Blender; stati idle / scansione / pronto / errore, turntable a 24 fotogrammi
  su desktop con puntatore fine (trascinamento o frecce) e fallback a immagini
  statiche su mobile, risparmio dati o movimento ridotto.
- **EN/IT**, tema chiaro/scuro, layout mobile-first, PWA installabile.
- **Offline**: shell subito, OCR disponibile dopo il primo uso (core e lingue
  vengono cachati dal service worker).

## Struttura

```text
projects/text-lab/
├─ index.html
├─ manifest.webmanifest
├─ sw.js                    # shell versionata text-lab--<versione>--<build>
├─ icon.svg / icons/        # icone PWA + og-image generati da Blender
├─ assets/blender/
│  ├─ hero.webp / og.webp
│  ├─ state-{idle,scanning,ready,error}.webp
│  └─ turntable/textlens-00..23.webp
├─ models3d/textlens-scanner.glb
├─ blender/build_textlens.py # scena procedurale Blender (render + GLB)
├─ tools/make_icons.py      # icone e OG card dalle immagini Blender
├─ css/app.css              # liquid glass, layout e componenti
├─ js/
│  ├─ app.js                # controller: camera, upload, staging, OCR, UI
│  ├─ text.js               # lingue, pulizia testo, stats, progress (puro)
│  ├─ ocr-tools.js          # Otsu, deskew, crop, ricerca, export (puro)
│  ├─ scene.js              # turntable Blender, stati e fallback
│  ├─ storage.js            # impostazioni, avanzate e cronologia
│  ├─ i18n.js               # EN/IT
│  └─ vendor/tesseract/
│     ├─ tesseract.min.js   # 5.1.1
│     ├─ worker.min.js
│     ├─ core/              # LSTM SIMD + fallback
│     └─ lang/              # eng + ita (tessdata_fast, gzip)
└─ tests/                   # test Node (algoritmi, storage, struttura, i18n)
```

## Dati e privacy

| Chiave | Contenuto |
| --- | --- |
| `pf.text.settings` | lingua OCR, scala di grigi, contrasto, fotocamera |
| `pf.text.advanced` | preset, binarize/sharpen/invert, PSM, riquadri, scatto automatico |
| `pf.text.history` | ultimi 20 testi riconosciuti (con flag `pinned`) |
| `pf.shell.favorites`, `pf.theme`, `pf.lang` | preferenze della shell |

Le immagini vengono disegnate su canvas, preprocessate e passate al Web Worker
di Tesseract: nessun upload. La cronologia contiene solo testo e metadati, non
le immagini.

## Asset Blender

La scena è generata proceduralmente e in modo headless:

```bash
blender -b -P projects/text-lab/blender/build_textlens.py
python3 projects/text-lab/tools/make_icons.py
```

Lo script esporta `models3d/textlens-scanner.glb` e renderizza hero, OG card,
stati e i 24 fotogrammi del turntable in `assets/blender/`. `make_icons.py`
genera `icons/*.png` e `icons/og-image.png` a partire da `state-ready.webp` e
`hero.webp`. La scena 3D live non richiede Three.js: il browser usa gli asset
già renderizzati.

## Tesseract locale

- `tesseract.js@5.1.1` (Apache-2.0) e `tesseract.js-core@5.1.0` (Apache-2.0).
- Core LSTM: `tesseract-core-simd-lstm.wasm.js` e fallback no-SIMD.
- Lingue `eng` e `ita` da `tessdata_fast`, gzip locale.
- `workerBlobURL: false`, `workerPath`/`corePath`/`langPath` locali.
- La prima esecuzione carica core e lingua (circa 6–10 MB); il service worker li
  mette in cache e l’OCR successivo funziona anche offline.

## Test

```bash
node --test projects/text-lab/tests/*.test.mjs
node --check projects/text-lab/js/app.js
```

E2E (Playwright, Chromium desktop + iPhone emulato):

```bash
cd tools/quality
npm ci
npx playwright install --with-deps chromium
npm test
```

I test coprono OCR reale con upload e offline, rotazione, download `.txt`,
cronologia e suoi strumenti (ricerca, pin, export/import), lingua e
persistenza, fotocamera e scatto automatico, redirect legacy, layout mobile,
shell offline, preprocessing avanzato, overlay parole, find/replace ed export,
coda batch, deskew e scena Blender con fallback.

## Deploy

Pagina statica su GitHub Pages. La versione della cache del service worker è
gestita da `version.json` (`npm run versions:set -- --id text-lab --version x.y.z`);
il service worker root del portfolio preserva le cache `pf-text-lab-*`.
