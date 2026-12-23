# File Manager & Reader

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

File manager offline per iPhone, iPad e desktop, con interfaccia in stile
"liquid glass": barre e controlli di vetro che fluttuano sopra il contenuto,
contenuto dei file su superfici calme e leggibili. Nessun account, nessun
server: i file restano nel browser del dispositivo.

## Cosa fa

- **Importa** file e cartelle (selettore o trascinamento): ogni file viene
  copiato nell'archivio dell'app, uno alla volta, quindi resta leggibile anche
  se l'originale viene spostato o cancellato. Provato fino a 150 MB per file
  (Chromium e WebKit su computer); su telefono file di centinaia di MB
  potrebbero non entrare in memoria, e questo non è ancora stato provato.
- **Organizza**: cartelle, percorso cliccabile, rinomina, sposta, copia,
  duplica, preferiti, recenti, cestino con ripristino, selezione multipla,
  ordinamento (nome, data, dimensione, tipo), vista elenco o griglia con
  miniature.
- **Cerca** per nome e dentro i file di testo (con estratto evidenziato).
- **Leggi**: codice con evidenziazione, Markdown, tabelle CSV/TSV, immagini con
  zoom (pizzico, rotella, doppio tocco), audio, video, PDF (pdf.js incluso, con
  ricerca nel testo e memoria dell'ultima pagina), archivi ZIP (elenco ed
  estrazione), anteprima HTML protetta.
- **Modifica** i file di testo con annulla/ripeti e avviso sulle modifiche non
  salvate.
- **Esporta**: condividi (Web Share su iPhone) o scarica file singoli, cartelle e
  selezioni come ZIP; backup completo ZIP con preferiti e date, e ripristino.
- **Desktop**: barra laterale, trascinamento per spostare, scorciatoie da
  tastiera (premi `?`).
- Italiano e inglese, tema chiaro/scuro, interruttore "meno vetro", rispetto di
  riduzione trasparenza, riduzione movimento e contrasto elevato.

## Limiti onesti

- Una web app **non può vedere i file dell'iPhone** o del computer: lavora su
  copie dei file che l'utente sceglie. Per riportarli fuori: Condividi,
  Scarica o backup ZIP.
- Il browser può cancellare i dati dei siti quando manca spazio. L'app chiede
  l'archiviazione persistente e ricorda di fare un backup ogni 14 giorni.
- ZIP: lettura di archivi normali (store/deflate); niente ZIP cifrati né ZIP64
  (oltre 4 GB). Gli ZIP creati dall'app non sono compressi.
- PDF protetti da password non supportati.

## Architettura

Moduli ES statici, nessun passo di build.

| File | Ruolo |
| --- | --- |
| `index.html`, `css/app.css` | guscio e stile (vetro solo su navigazione e controlli) |
| `js/db.js` | IndexedDB `pf-file-manager`: `nodes` (metadati), `blobs` (contenuti per id), `meta` |
| `js/fs.js` | file system virtuale: ogni scrittura metadati+contenuto è una sola transazione |
| `js/migrate.js` | migrazione dalla 0.1.0 (vedi sotto) |
| `js/app.js`, `js/ui.js` | interfaccia: elenco, menu che si trasformano dai pulsanti, fogli, selezione, import/export |
| `js/viewer.js` | visualizzatori ed editor |
| `js/lens.js` | rifrazione reale (filtri SVG in `backdrop-filter`) solo dove il browser la supporta (Chromium) |
| `js/zip.js`, `js/markdown.js`, `js/csv.js`, `js/highlight.js`, `js/names.js` | logica pura, testata con `node --test` |
| `vendor/pdfjs/` | pdf.js 4.10.38 (Apache-2.0), caricato solo all'apertura di un PDF |

### Sicurezza dei contenuti importati

- Markdown: tutto il testo viene sottoposto a escape prima di aggiungere il
  markup; l'HTML grezzo appare come testo; link solo `http(s)`, `mailto` e
  ancore; le immagini remote non vengono mai caricate.
- SVG mostrati solo tramite `<img>` (gli script non girano).
- HTML solo in un `iframe` `sandbox` senza `allow-scripts`, con CSP propria.
- La pagina ha una Content Security Policy che vieta script inline e remoti.

### Dati della versione 0.1.0

La 0.1.0 salvava l'albero in `localStorage` (`fm_tree_v3`) e i contenuti
nella radice dell'Origin Private File System (condivisa con le altre app del
portfolio sullo stesso dominio) o, in ripiego, in IndexedDB `fm_store`. Al
primo avvio la nuova versione copia tutto nel nuovo archivio, verifica le
dimensioni, salva l'avanzamento file per file (riprende se interrotta) e **non
cancella nulla**. La vecchia copia si rimuove solo da Impostazioni, dopo
conferma, toccando esclusivamente i percorsi elencati nel vecchio albero.

## Test

```bash
node --test projects/file-manager/tests/
```

Test end-to-end (telefono e desktop, IT/EN, migrazione, offline):
`tools/quality/e2e/file-manager.spec.mjs`.

Icone: `node tools/quality/generate-file-manager-icons.mjs` (da `icons/icon.svg`).
