# QR Studio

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

Lettore e designer di codici QR in **liquid glass** che gira interamente nel browser. Nessun upload, nessun account, nessun tracciamento: immagini e contenuti restano sul dispositivo.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/qr-studio/>

## Cosa fa

- **Crea** QR per link, testo, Wi-Fi, contatti vCard, email, SMS, telefono, luoghi e eventi calendario, con validazione dei campi (niente QR fantasma per luoghi vuoti o numeri non validi).
- **Controllo contrasto**: avvisa se primo piano/sfondo sono troppo simili o se un primo piano chiaro rischia di sparire su sfondo trasparente.
- **Scansiona** con la fotocamera (torcia e zoom dove supportati) oppure caricando o trascinando un'immagine. La decodifica avviene in locale con jsQR, caricato **solo quando apri Scan** o avvii una decodifica.
- **Personalizza** correzione errori, motivo (quadrato, morbido, punti), colori, sfondo trasparente e dimensione di export.
- **Esporta** in PNG o SVG, copia negli appunti o condividi tramite il foglio di condivisione del sistema.
- **Cronologia** locale con riuso, download, copia ed eliminazione; avvisa se lo storage non è disponibile.
- **Liquid glass** con temi **Midnight Glass** e **Opal Glass** coerenti con la Project Shell, sfondo liquido animato, pannelli in vetro, sheen che segue il puntatore e rifrazione SVG progressiva solo su Chromium desktop.
- **Mobile-first**: ordine Contenuto → **Anteprima** → Stile → Note, tab sticky, target da 44 px, input da 16 px, blur ridotto sui dispositivi piccoli.
- Interfaccia **EN/IT**, tema chiaro/scuro/auto, safe area e `prefers-reduced-motion`.

## Struttura

```text
projects/qr-studio/
├─ index.html               # shell, tre pannelli (Crea / Scansiona / Cronologia)
├─ manifest.webmanifest     # PWA installabile
├─ sw.js                    # cache versionata, network-first con fallback offline
├─ icon.svg                 # icona vettoriale
├─ icons/                   # PNG 192/512, maskable, apple-touch
├─ css/app.css              # liquid glass, layout desktop/mobile
├─ js/
│  ├─ app.js                # controller UI, cache preview, validazione contrasto
│  ├─ forms.js              # tipi di contenuto e mapping (dati puri)
│  ├─ glass.js              # sheen + rifrazione Chromium opzionale
│  ├─ i18n.js               # dizionari EN/IT
│  ├─ qr-logic.js           # costruzione e parsing dei payload
│  ├─ qr-render.js          # matrice, forme, canvas batched, SVG, contrasto
│  ├─ scanner.js            # fotocamera, torcia, zoom, immagini, lazy jsQR
│  ├─ storage.js            # cronologia e impostazioni
│  └─ vendor/               # qrcode-generator, jsQR (versioni fissate)
└─ tests/                   # test Node (logica, raster, DOM, struttura)
```

I moduli `js/*.js` (escluso `app.js`) sono puri o ricevono il DOM dall'esterno, così possono essere testati in Node senza browser.

## Ottimizzazioni

- `jsQR` (≈257 KB) non viene scaricato né eseguito sul tab Crea: parte in background aprendo Scan, oppure on demand per upload/camera. Resta nel precache del service worker per l'offline.
- **Renderer QR**:
  - cache dell'ultima matrice `(payload, EC)` e della geometria `(matrice, stile)`;
  - canvas di anteprima dimensionato in base a larghezza reale × DPR (max 800 px) invece di un fisso 720;
  - disegno in **due passate batched** (forme piene + anelli even-odd) invece di una `fill()` per modulo;
  - aggiornamenti con debounce + `requestAnimationFrame`, sospesi quando non serve; export canvas solo su richiesta.
- **Scanner**: contesto 2D riutilizzato, `requestVideoFrameCallback` quando disponibile (fallback rAF), decodifica a 720 px, `dontInvert` a ogni passaggio e `attemptBoth` solo ogni quattro, pausa con pagina nascosta, stop e reset dei controlli extra.
- **Interazioni**: sheen e tilt dell'emblema hero con `requestAnimationFrame`, solo su desktop con puntatore preciso; chip tipo e azioni cronologia con event delegation; su mobile i blob di sfondo restano statici per non animare blur a pieno schermo.
- **Upload**: decodifica progressiva 1400 → 2200 px solo se il primo passaggio fallisce, con rilascio immediato di bitmap e canvas.
- **Storage**: scrittura impostazioni con debounce e flush su `pagehide`/`visibilitychange`; cronologia con date validate e fallimento di scrittura segnalato.
- **CSS/GPU**: blur solo sui pannelli principali, animazioni con `transform`/`opacity`, riduzione blur su mobile e `prefers-reduced-motion`, pannelli nascosti non dipinti.
- **Service worker**: network-first per gli asset same-origin con fallback cache, così HTML/JS/CSS restano sincronizzati dopo un deploy; reload controllato quando un nuovo worker prende il controllo.

## Dati locali

| Chiave              | Contenuto                                      |
| ------------------- | ---------------------------------------------- |
| `pf.qr.history`     | ultimi 50 QR creati o scansionati (dedupe per contenuto) |
| `pf.qr.settings`    | correzione errori, stile, colori, dimensione   |
| `pf.shell.favorites`| preferiti della Project Shell                   |
| `pf.theme`, `pf.lang` | tema e lingua condivisi con il sito           |

La cronologia non lascia mai il dispositivo. Il pulsante *Svuota* elimina solo `pf.qr.history`.

## Sviluppo e test

Non ci sono dipendenze di build. Servi la cartella con un qualsiasi server statico (la fotocamera richiede HTTPS o `localhost`):

```bash
python3 -m http.server 8080
# http://localhost:8080/projects/qr-studio/
```

Test locali:

```bash
node --check projects/qr-studio/js/app.js
node --test projects/qr-studio/tests/*.test.mjs
node tools/quality/generate-qr-icons.mjs   # rigenera le icone PNG
```

I test raster costruiscono le forme QR, le disegnano in un buffer RGBA e le decodificano con jsQR: verificano quindi che gli stili restino scansionabili senza bisogno di un browser. I test DOM coprono validazione payload, contrasto e reset scanner; la spec E2E verifica anche focus da tastiera, lazy load di jsQR e ordine mobile.

La verifica end-to-end (camera finta, upload, offline, mobile) gira in CI con Playwright:

```bash
cd tools/quality
npm ci
npx playwright install --with-deps chromium
npm test -- qr-studio.spec.mjs
```

## Privacy e accessibilità

- Tutte le immagini sono elaborate con Canvas/`createImageBitmap` in locale.
- Nessuna richiesta di rete dopo il caricamento degli asset.
- Nessun font o script da CDN: le librerie QR sono vendored e fissate.
- Focus visibile, ruoli ARIA per tab e dialoghi, navigazione tab con frecce/Home/End, testi ridimensionabili, `prefers-reduced-motion` rispettato.
- La lingua segue `pf.lang` e l'evento `project:langchange`.

## Deploy

La pagina è statica e viene servita da GitHub Pages. Il service worker usa una cache versionata (`qr-studio--<versione>--<build>`): la versione viene aggiornata dal tool di versioning e il worker applica network-first con fallback offline. La root del sito mantiene il proprio service worker; questo scope è limitato a `projects/qr-studio/`.
