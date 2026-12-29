# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- Rifacimento completo di **SHHH — Quiet Glass** in stile Liquid Glass con Project Shell condivisa: vetro sfocato, blob ambientali, dock del silenzio flottante, pannelli e lettore a tutta pagina, tema chiaro/scuro/auto e interfaccia IT/EN.
- **Biblioteca locale IndexedDB** (`pf-shhh-library`): import da file o drag & drop, copertine generate, progresso per libro, riapertura al punto salvato dopo reload, rimozione con conferma.
- **Lettore locale** per PDF (pdf.js 3.11.174), ePub (epub.js 0.3.93 + JSZip 3.10.1), TXT, Markdown e HTML sanitizzato; renderer vendorizzati in `vendor/` con licenze, nessuna CDN a runtime.
- **Silenzio ambientale** RMS → dB con microfono facoltativo: onboarding solo al primo avvio, scelta ricordata, calibrazione della stanza (5 s), modalità **Soglia** con isteresi e tempo di grazia e modalità **Dissolvenza** con limiti regolabili.
- **Velo di rumore** in vetro sulla pagina di lettura: avviso con pulsazione, metro live e dB; dissolvenza progressiva di opacità e sfocatura.
- **Statistiche** di quiete (oggi, totale, obiettivo 300 s, streak e record, pagine lette, minuti di focus, serie ultimi 7 giorni) e **focus timer** 15/25/45 min con suoni sintetici opzionali.
- **Modalità concentrazione**, controllo dimensione testo, navigazione pagine/scorrimento con tastiera e pulsanti, stato di lettura persistente.
- **Sanitizzazione HTML** locale (whitelist di tag, rimozione script/style/iframe/form/immagini, attributi ripuliti, link sicuri) e renderer Markdown senza HTML grezzo.
- **PWA offline**: nuovo service worker versionato (`shhh-reader--<versione>--<build>`) con precache di app, vendor e shell condivisa, pulizia cache limitata al proprio namespace e legacy `shhh-*`; manifest, icone 192/512/maskable, Apple touch icon e immagine Open Graph 1200×630 rigenerate.
- Migrazione una tantum delle vecchie chiavi `shhh_*` verso `pf.shhh.v2` / `pf.shhh.stats.v2`.
- Redirect leggeri per i vecchi URL: `landing.html`, `legacy-shhh-reader.html` (con ritiro del vecchio worker e del relativo scope) e `public/`.

### Changed

- La vecchia interfaccia scura/rossa, il banner UMP/consent, il codice pubblicitario, il widget/condivisione, i duplicati in `public/`, la landing, il service worker di preview e la configurazione TWA/Capacitor sono stati rimossi: l’app vive nella root del progetto.
- La scheda Web resta disponibile per leggere pagine remote in iframe, ma solo come contenuto online: non viene mai messa in cache e non è necessaria per leggere i libri locali.
- Stato locale e statistiche ora sono versionati (`pf.shhh.v2`, `pf.shhh.stats.v2`) e sanitizzati a ogni lettura.

### Fixed

- Rimossi tutti i riferimenti CDN (pdf.js, epub.js, marked) e le richieste remote non necessarie: offline reale per libri, lettore e statistiche.
- Corrette le chiavi cache legacy e il cleanup del service worker, ora confinato al namespace `shhh-reader` e ai prefissi storici dell’app.
- Sostituito l’HTML non sanzionato e l’inserimento di contenuti non fidati con DOM/testo sicuro e whitelist di tag.
- Il progresso viene salvato su cambio vista, pagina nascosta e chiusura; l’apertura di un nuovo libro azzera lo stato del lettore precedente.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica di SHHH: lettore con soglia del rumore, dissolvenza, statistiche di base, focus timer e browser integrato.
