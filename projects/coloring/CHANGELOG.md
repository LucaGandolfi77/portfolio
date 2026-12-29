# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-28

### Added

- **Rifacimento liquid glass**: nuova shell condivisa del portfolio, pannelli in
  vetro, luce ambientale, tema chiaro/scuro, layout desktop a tre colonne e
  mobile-first con controlli ≥44 px e safe-area.
- **Asset Blender**: scena procedurale “Color Studio”
  (`blender/build_coloring.py`) con tavolozza in vetro, colori, pennello, matita,
  barattolo e ruota cromatica; export `.glb`, hero/OG, stati
  idle/active/saved/error e turntable a 24 fotogrammi; icone PWA e OG card
  rigenerate con `tools/make_icons.py`.
- **Scena 3D**: palcoscenico con turntable trascinabile (frecce incluse) su
  desktop con puntatore fine e fallback a immagini statiche su mobile, risparmio
  dati o movimento ridotto; stati sincronizzati con disegno e salvataggio.
- **Editor modulare**: nuovo `js/editor.js` puro con flood fill scanline,
  conversione colori, Sobel per i contorni, validazione file, nomi export,
  filtri template e `HistoryStack`; nuovo `js/templates-builtin.js`.
- **Libreria migliorata**: 72 disegni totali con miniature, ricerca, categorie
  localizzate, preferiti, recenti e disegno casuale; ultimo disegno ripristinato.
- **Strumenti**: colori recenti, cursore pennello, eventi coalesced per tratti
  fluidi, modalità foto Colore/B&N/Contorni con contorni Sobel più puliti.
- **Cronologia corretta**: annulla/ripeti fino a 25 stati con salvataggio dello
  stato successivo all’azione, pulsanti e scorciatoie Ctrl/⌘+Z e
  Ctrl/⌘+Shift+Z / Ctrl+Y.
- **Export PNG** con nome legato al disegno (`coloring-studio-<nome>-<data>.png`).
- **EN/IT** completo per interfaccia, categorie e nomi dei 72 disegni.
- Test Node per editor, storage, struttura/asset/SW/i18n/template e test
  Playwright desktop + mobile per editor, libreria, foto, export, layout,
  scena Blender e offline.

### Changed

- Sostituiti CSS/JS inline e font Google con asset locali e moduli ES serviti
  offline; rimossi `top_buttons.js` e il vecchio monolite.
- Manifest PWA dedicato con icone del progetto, colori e descrizione aggiornati.
- Service worker 0.2.0 con shell, moduli, disegni e still Blender in cache;
  turntable e immagini caricate in cache runtime.
- Preferenze persistite in `pf.coloring.settings` e preferiti in
  `pf.coloring.favorites`.
- Descrizione catalogo e documentazione aggiornate.

### Fixed

- Corretto undo/redo che prima salvava lo stato precedente all’azione e non
  ripristinava correttamente il disegno.
- Rimossi zoom bloccato (`user-scalable=no`) e dipendenze remote, migliorando
  accessibilità e funzionamento offline.
- Il riquadro tela su mobile non lascia più spazio vuoto sotto il canvas e la
  palette passa a 6 colonne per restare compatta.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
