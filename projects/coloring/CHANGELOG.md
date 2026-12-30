# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.3.0] - 2026-12-29

### Added

- **Prism Atelier**: rifacimento completo di `index.html` e `css/app.css` con palette porcellana/notte, carta calda al centro, vetro a tre livelli, font Inter locale, chip di stato e layout a tre colonne rivisto.
- **Color Atelier Mk II** in Blender 5.3: 92 nodi e 44 materiali con 9 pozzetti (`PaintWell_0…8`), 12 sfere cromatiche (`ColorRingBead_0…11`), piastrella istoriata con 7 celle (`TileCell_0…6`), pennelli, matita, barattolo, tessere e gocce; GLB da ~1,4 MB.
- Nuovi render: hero 1200×1500, OG 1200×630, 4 still 720×900, 3 dettagli 640×640 e 36 frame turntable 480×600; icone PWA e OG PNG rigenerate.
- **Viewer Three.js** locale (`js/viewer3d.js` + GLTFLoader/BufferGeometryUtils vendorizzati): GLB dal vivo, orbita con drag/frecce, rotazione automatica, ricolorazione in tempo reale di pozzetti, sfere, celle e punte dei pennelli in base a palette e colore attivo; stati luce `idle`/`active`/`saved`/`error`.
- **Pipetta** come sesto strumento per prelevare un colore dalla tela.
- **Autosalvataggio dell’opera** in IndexedDB (`js/autosave.js`): salva canvas PNG, template o foto sorgente, modalità foto e stato; ripristino al reload con chip “Salvato in locale”.
- Test Node per autosave e asset GLB nominati; test Playwright per pipetta, autosave di disegno e foto, viewer 3D/fallback.

### Changed

- Layout desktop: scena e strumenti a sinistra, cavalletto su carta porcellana al centro, libreria a destra; su mobile canvas per primo, poi strumenti, libreria e scena.
- Strumenti a griglia 3×2, pozzetti colore circolari in vetro, pulsanti hero e azioni ridisegnati; copy EN/IT aggiornato.
- Manifest, theme-color, icona SVG, README, catalogo e versione `0.3.0`.
- Service worker: precache di shell, moduli, font, still e dettagli; Three.js, viewer, GLB e turntable vengono messi in cache al primo uso.

### Fixed

- Il lavoro pittorico non si perde più al reload: viene ripristinato con template/foto e modalità correnti.
- Il GLB non è più un asset statico: gerarchia e materiali sono pilotati dal viewer con nomi stabili.
- Il caricamento 3D è differito e i renderer software usano automaticamente il turntable pre-renderizzato, senza bloccare l’avvio.
- Contrasto, target touch e leggibilità migliorati su tema chiaro e mobile; ridotto il blur su schermi piccoli e rispettato `prefers-reduced-motion`.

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
