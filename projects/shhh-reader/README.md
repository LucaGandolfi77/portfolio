# SHHH — Quiet Glass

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

**SHHH** è un lettore **Liquid Glass** che ha bisogno di silenzio: la stanza resta in ascolto solo del suo livello sonoro (RMS → dB), e quando il rumore supera la soglia la pagina di lettura si vela di vetro sfocato finché la quiete non torna.

Tutto il resto è locale: i libri entrano in una biblioteca **IndexedDB** sul dispositivo, si riaprono al punto salvato anche dopo un reload e restano leggibili **offline** grazie alla PWA. Nessun upload, nessun account, nessuna pubblicità, nessuna CDN.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/shhh-reader/>

## Cosa sa fare

- **Lettura locale** di **PDF** (pdf.js 3.11.174), **ePub** (epub.js 0.3.93 + JSZip 3.10.1), **TXT**, **Markdown** e **HTML sanitizzato**, con tutti i renderer vendorizzati in `vendor/`.
- **Biblioteca locale** in IndexedDB (`pf-shhh-library`): aggiunta da file o drag & drop, copertina generata, percentuale di lettura, riapertura al punto salvato (pagina PDF, CFI ePub, scorrimento testi), rimozione con conferma. Limite per file: 30 MB.
- **Silenzio ambientale** facoltativo: il microfono calcola solo l’RMS del segnale e lo converte in dB; nessun audio viene registrato, salvato o inviato. La scelta (attivo / negato / saltato) viene ricordata e l’onboarding compare solo la prima volta.
- **Due modalità**:
  - **Soglia** — sopra la soglia la pagina si copre di vetro sfocato con avviso; sotto, un’isteresi e un tempo di grazia evitano sfarfallii.
  - **Dissolvenza** — l’opacità e la sfocatura della pagina seguono il livello tra due estremi regolabili (`Opaco sotto` / `Trasparente sopra`).
- **Calibrazione nella stanza** (5 s): misura il rumore di fondo e propone una soglia.
- **Statistiche**: secondi di quiete di oggi e totali, obiettivo giornaliero di 300 s, streak con record, pagine lette, minuti di focus, serie degli ultimi 7 giorni.
- **Focus timer** da 15 / 25 / 45 minuti, con suoni d’interfaccia sintetici opzionali (WebAudio).
- **Modalità concentrazione** nel lettore, dimensione testo regolabile, navigazione con frecce o pulsanti, progresso salvato.
- **Scheda Web** con iframe per leggere pagine remote (con apertura esterna se il sito vieta l’incorporamento); è l’unica parte che usa la rete e non entra mai nella cache offline.
- **Project Shell** condivisa: tema chiaro/scuro/auto, interfaccia **IT/EN**, preferiti, condivisione, ritorno al portfolio.
- **PWA offline**: service worker versionato che precarica app, CSS, JS, vendor e shell condivisa; manifest completo con icone 192/512/maskable, Apple touch icon e immagine Open Graph.

## Formati supportati

| Formato | Estensioni | Renderer | Progresso salvato |
|---|---|---|---|
| PDF | `.pdf` | pdf.js (canvas, worker locale) | numero pagina |
| ePub | `.epub` | epub.js + JSZip | CFI + percentuale |
| Testo | `.txt` | testo preformattato | frazione di scorrimento |
| Markdown | `.md`, `.markdown` | renderer locale sicuro (escape HTML) | frazione di scorrimento |
| HTML | `.html`, `.htm` | sanitizzatore DOM: whitelist di tag, niente script/style/iframe/img/form, link solo `http(s)`, `mailto`, `#` | frazione di scorrimento |

## Silenzio e privacy

- Il microfono si attiva solo dopo un gesto esplicito e con `getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })`.
- Il segnale viene letto con un `AnalyserNode` (RMS su finestra temporale → `20·log10`), livellato con un filtro esponenziale e mostrato come dB (`-∞` sotto -60 dB). Nessun dato lascia il dispositivo.
- In modalità **Soglia** la pagina si vela quando il livello supera la soglia; torna chiara dopo `isteresi` dB sotto la soglia per `tempo di grazia` secondi.
- In modalità **Dissolvenza** la pagina diventa trasparente sopra il limite superiore e opaca sotto quello inferiore.
- La calibrazione raccoglie 5 secondi di livelli, prende il 75° percentile e aggiunge 8 dB di margine.
- Preferenze in `localStorage` (`pf.shhh.v2`), statistiche in `pf.shhh.stats.v2`; le vecchie chiavi `shhh_*` vengono migrate una volta e rimosse.
- Le librerie di terze parti sono locali: pdf.js (Apache-2.0), epub.js (BSD-2-Clause), JSZip (MIT/GPLv3) con le rispettive licenze in `vendor/`. A epub.js è applicata una patch locale di due righe (`unload` → `pagehide`) per evitare l’errore in console della Permissions-Policy di Chrome; è annotata in `vendor/epub/EPUBJS-LICENSE.txt`.

## Struttura

```text
projects/shhh-reader/
├─ index.html               # UI Quiet Glass + Project Shell
├─ css/app.css              # vetro, ambiente, lettore, velo, dock, pannelli
├─ js/
│  ├─ silence-logic.js      # macchina a stati soglia/dissolvenza, calibrazione (UMD, testabile in Node)
│  ├─ storage-logic.js      # preferenze, statistiche, streak, migrazione legacy, settimana (UMD)
│  ├─ text-format.js        # Markdown sicuro + sanitizzatore HTML (UMD)
│  ├─ i18n.js               # dizionari IT/EN
│  ├─ library.js            # IndexedDB: libri, metadati, progresso
│  ├─ audio-monitor.js      # RMS → dB dal microfono, senza registrazione
│  ├─ reader.js             # PDF, ePub, testi, toolbar e progresso
│  └─ app.js                # controller: viste, silenzio, statistiche, focus, web, eventi
├─ vendor/pdfjs/            # pdf.min.js, pdf.worker.min.js, LICENSE
├─ vendor/epub/             # epub.min.js, jszip.min.js, licenze
├─ sw.js                    # service worker versionato (precache completo, cache solo locali)
├─ manifest.webmanifest     # PWA standalone
├─ icon.svg + icons/        # 192, 512, maskable, apple-touch-icon, og-image
├─ landing.html             # redirect leggero al nuovo lettore
├─ legacy-shhh-reader.html  # redirect + ritiro del vecchio worker
├─ public/                  # redirect leggeri per i vecchi URL /public/
└─ tests/                   # test Node su logica, storage, formati e contratto PWA
```

## Sviluppo e test

```bash
npm --prefix projects/shhh-reader test
node --test projects/shhh-reader/tests/*.test.mjs
npx playwright test tools/quality/e2e/shhh-reader.spec.mjs
npm run versions:check
```

- Test Node: macchina del silenzio (soglia, isteresi, grazia, dissolvenza, calibrazione), storage (sanitizzazione, migrazione `shhh_*`, streak, settimana, formattazione), Markdown/sanitizzazione, contratto PWA (manifest, icone, service worker versionato, precache locale, niente CDN).
- Test Playwright (desktop e mobile): shell, upload e riapertura dopo reload, lettura TXT/Markdown/HTML/PDF/ePub, sanitizzazione HTML, veil e dissolvenza con livello simulato, statistiche, focus, lingua/tema, offline dopo installazione del service worker, redirect dei vecchi URL.
- Hook di test: `window.__SHHH__` espone `state`, `simulateLevel(db|null)`, `simulateStatus()`, `switchView(name)`, `openBookFromShelf(id)`, `finishCalibrationNow()`, `toggleFocus()`.
- Rigenerare le icone: `node tools/quality/generate-shhh-icons.mjs && node tools/quality/generate-shhh-og.mjs`.
