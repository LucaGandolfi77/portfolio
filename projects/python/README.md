# Python Lab

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Python Lab** è un laboratorio Python nel browser in stile *Liquid Glass*: editor, console REPL, grafici matplotlib inline, gestore di pacchetti e uno **spazio di memoria** locale per file, ricordi e cronologia. Il runtime è Pyodide (Python compilato in WebAssembly) dentro un Web Worker, così la pagina resta reattiva e i loop lunghi si possono interrompere.

Tutto quello che scrivi resta sul dispositivo: nessun account, nessun upload, nessun tracciamento. Dopo il primo avvio riuscito l'app funziona anche offline.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/python/>

## Cosa fa

- **Editor + console**: editor con numeri di riga, indentazione con Tab, autosalvataggio, `Ctrl/Cmd+Invio` per eseguire e `Ctrl/Cmd+S` per salvare. La console gestisce il REPL multi-riga, la cronologia con ↑↓, `clear`, `help` e l'output live.
- **Spazio di memoria**: tre sezioni in un pannello vetro.
  - **File**: workspace persistente montato in `/workspace`, usabile da Python con `open()`, `pathlib` e import locali. Supporta file di testo/script e file binari generati da Python (scaricabili).
  - **Ricordi**: snippet salvati con titolo e nota, ricerca, apertura nell'editor, esecuzione, duplicazione ed eliminazione.
  - **Cronologia**: ultime 200 esecuzioni, ricerca, riesecuzione e salvataggio come ricordo.
  - Esportazione/importazione completa in JSON, contatore dello spazio usato e cancellazione con conferma.
- **Motore affidabile**: Pyodide 0.27.7 in un Web Worker; **Interrompi** termina il worker e lo riavvia con i file salvati, senza bloccare la scheda.
- **Pacchetti**: `pip install/uninstall/list/freeze/show` con micropip, pannello Pacchetti con installati, pacchetti ricordati e ripristino al riavvio.
- **Grafici**: le figure matplotlib vengono mostrate inline.
- **Helper OpenCode**: riconosce i comandi di installazione nativi e mostra le alternative copiabili per macOS, Linux e Windows.
- **Liquid Glass**: sfondo aurora, pannelli in vetro con fallback opaco, tema chiaro/scuro tramite la shell condivisa, `prefers-reduced-motion` e `prefers-reduced-transparency`.
- **IT/EN**: interfaccia bilingue, preferenza gestita dalla shell del portfolio.
- **PWA offline**: manifest e icone locali, service worker versionato che precarica l'app e mette in cache il runtime Pyodide al primo avvio riuscito.

## Memoria e privacy

I dati sono in IndexedDB nel database `pylab-memory` (store `files`, `snippets`, `kv`). Le vecchie chiavi `py_hist` e `pkgs_user` della pagina precedente vengono migrate una sola volta. Il formato di esportazione è `pylab.memory.v1`; ogni import viene validato (percorsi, dimensioni, tipi) prima di sostituire la memoria. Il service worker non invia nulla a server esterni: dal CDN jsDelivr scarica solo il runtime Pyodide e lo conserva in cache.

## Struttura

```text
projects/python/
  index.html              # shell, pannelli, dialoghi
  css/app.css             # Liquid Glass, responsive, accessibilità
  js/core.js              # helper puri (comandi, pip, OpenCode, percorsi)
  js/memory.js            # schema, validazione, export/import, IndexedDB
  js/worker.js            # Pyodide nel worker, REPL, pip, /workspace
  js/app.js               # UI, stato, memoria, eventi
  manifest.webmanifest, sw.js, icon.svg, icons/
  test/                   # test Node (core, memoria, PWA)
```

## Sviluppo e test

```bash
node --test projects/python/test/*.test.mjs
npx playwright test tools/quality/e2e/python.spec.mjs
npm run check
npm run versions:check
```

I test E2E usano il runtime Pyodide reale (con rete) per esecuzione, persistenza dei file, pacchetti, Stop e riavvio; i test di UI e memoria non dipendono dal runtime.
