# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.1.0] - 2026-12-29

### Added

- Nuovo progetto **Python Lab** in `projects/python/`, nato dalla migrazione di `pages/main/python.html`.
- **Spazio di memoria** locale con IndexedDB: file persistenti in `/workspace`, ricordi (snippet con titolo e nota) e cronologia ricercabile.
- Export/import completo della memoria in JSON (`pylab.memory.v1`), con validazione di percorsi, dimensioni e tipi.
- Editor con numeri di riga, Tab/Shift+Tab, autosalvataggio, scorciatoie e apertura dei ricordi nell'editor.
- Runtime Pyodide in Web Worker con pulsante **Interrompi** e riavvio automatico.
- Pannello Pacchetti con installati, pacchetti ricordati, disinstallazione, copia freeze e ripristino.
- Interfaccia Liquid Glass responsive (desktop, tablet, mobile), tema chiaro/scuro e IT/EN.
- PWA offline con manifest, icone locali e service worker versionato; cache del runtime Pyodide dal primo avvio riuscito.
- Migrazione automatica delle chiavi `py_hist` e `pkgs_user` della pagina precedente.
- Test Node per core, memoria e PWA; test Playwright per UI, memoria, runtime reale e offline.

### Changed

- La vecchia pagina `pages/main/python.html` ora reindirizza a `projects/python/`.
- Aggiornati catalogo, progetti, collegamenti e alias (`python-wrapper` → `python`).

### Fixed

- I loop lunghi non congelano più la pagina: si possono interrompere senza perdere file e ricordi salvati.
- I file creati da Python vengono riportati nella memoria e sopravvivono al reload.
- I grafici matplotlib vengono mostrati inline anche eseguendo dall'editor.
