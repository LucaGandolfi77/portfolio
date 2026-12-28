# Peel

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

**Peel** è una PWA in stile *liquid glass* che stacca le persone dallo sfondo
di una foto, in automatico, come la funzione di iPhone. Cani, animali e oggetti
si scontornano con un tocco. Tutto gira sul dispositivo: le foto non vengono
caricate da nessuna parte.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/peel/>

## Cosa fa

- **Scontorno automatico** di una o più persone, capelli compresi, con un
  modello di portrait matting (MODNet) eseguito in un Web Worker.
- **Tocco** (Tap) per cani, animali e oggetti: MobileSAM segmenta il soggetto
  toccato sulla foto; se MODNet non trova persone, la modalità Tocco si apre da
  sola. Le successive iterazioni sulla stessa foto sono istantanee perché le
  embeddings vengono calcolate una volta sola.
- **Rifinitura bordi** con guided filter e decontaminazione dei pixel
  semitrasparenti per evitare aloni del vecchio sfondo.
- **Sfondi** Trasparente, Notte, Avorio, Tramonto, Aurora e bordo **Adesivo**
  bianco. Confronto con la foto originale.
- **Ritocco manuale**: pennello Cancella / Ripristina, dimensione regolabile,
  annulla e azzera.
- **Export**: PNG trasparente (con o senza bordo adesivo), JPEG con sfondo,
  condivisione nativa e download.
- **PWA offline** installabile, interfaccia IT/EN, project shell del portfolio
  con barra in vetro, tema chiaro/scuro.
- Ingresso foto da file, fotocamera su mobile, drag & drop e incolla (⌘V).

## Come funziona

1. La foto viene decodificata con l'orientamento EXIF corretto e ridotta a una
   risoluzione di lavoro (fino a 4096 px lato lungo su desktop, 3072 px su
   mobile).
2. Il modello MODNet (ingresso 512 px lato corto, dimensioni multiple di 32,
   normalizzazione `[-1, 1]`) produce una matte di confidenza in un Web Worker.
3. La matte viene riportata alla risoluzione di lavoro, allineata ai bordi reali
   con un guided filter veloce e usata per pulire i colori dei bordi.
4. I pixel semitrasparenti vengono decontaminati prendendo il colore dai pixel
   opachi vicini; il risultato viene composto su canvas con sfondo e bordo.
5. I tratti del pennello sono salvati in coordinate normalizzate e si applicano
   alla matte di lavoro, quindi export e anteprima restano coerenti.
6. In modalità Tocco la foto viene ridimensionata a lato lungo 1024 px (padding
   in basso a destra, normalizzazione ImageNet) e passa nell'encoder MobileSAM;
   il tocco, in coordinate normalizzate, interroga il decoder che restituisce
   tre maschere con i rispettivi punteggi IoU. `js/sam.js` scarta maschere
   grandi quanto tutta la foto o minuscole, sceglie quella con il punteggio
   migliore, la ricampiona sulla risoluzione di lavoro e la passa allo stesso
   guided filter + decontaminazione usati per le persone.

### Motore e privacy

- Runtime: **ONNX Runtime Web 1.31.1** (build WASM, licenza MIT) in
  `vendor/ort/`.
- Modello persone: **MODNet** — `Xenova/modnet` `onnx/model.onnx` fp32 (25,9 MB,
  licenza Apache-2.0) in `models/modnet.onnx`.
- Modulo Tocco: **MobileSAM** — encoder quantizzato (14,1 MB) + decoder
  quantizzato (4,7 MB, ≈ 18 MB totali, licenza Apache-2.0) in
  `models/mobilesam_*.onnx`.
- Runtime e modelli sono self-hosted: nessuna CDN a runtime. Il pacchetto
  persone (runtime + MODNet, ≈ 41 MB) parte al primo ritaglio; il modulo Tocco
  (≈ 18 MB) parte solo la prima volta che si usa Tocca. Entrambi mostrano
  l'avanzamento e restano in `CacheStorage` (`peel-engine-v1`) per l'uso offline.
- Nessuna immagine, miniatura o cronologia lascia il dispositivo.

Limiti: la modalità Tocco richiede un'interazione (un tocco) e non riconosce da
sola animali o oggetti in scene complesse; il primo tocco su una nuova foto
richiede qualche secondo per calcolare le embeddings MobileSAM su WASM (poi i
tocchi successivi sulla stessa foto sono rapidi). Persone molto piccole o
lontane possono richiedere il pennello di ritocco. Su dispositivi meno recenti
l'inferenza può richiedere più tempo.

## Struttura

```text
projects/peel/
├─ index.html · manifest.webmanifest · sw.js · version.json
├─ icon.svg · icons/
├─ css/app.css              # design system liquid glass (temi chiaro/scuro)
├─ js/
│  ├─ app.js                # macchina a stati, UI, tocco, pennello, export
│  ├─ engine.js             # download/cache modelli, worker RPC
│  ├─ engine-worker.js      # sessioni ONNX Runtime: MODNet + MobileSAM
│  ├─ matte.js              # matematica pura: NCHW, guided filter, bordi, adesivo
│  ├─ sam.js                # preprocessing SAM, scelta maschera, decodifica alpha
│  ├─ refine.js             # tratti del pennello, undo/reset
│  ├─ image.js              # decodifica, sfondi, compositing, condivisione
│  └─ i18n.js               # dizionari IT/EN
├─ vendor/ort/              # ONNX Runtime Web WASM + licenza MIT
├─ models/                  # modnet.onnx + mobilesam_*.onnx + licenze e NOTICE
└─ tests/                   # test Node (logica pura, SAM, struttura PWA) + fixture
```

## Sviluppo e test

```bash
python3 -m http.server 8080
# http://localhost:8080/projects/peel/

node --test projects/peel/tests/*.test.mjs
(cd tools/quality && npx playwright test e2e/peel.spec.mjs)
```

Il modello richiede WebAssembly SIMD (tutti i browser moderni). Non servono
COOP/COEP: l'inferenza gira a thread singolo dentro un Web Worker.
