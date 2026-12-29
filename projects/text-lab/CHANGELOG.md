# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-28

### Added

- **Interfaccia liquid glass**: nuova shell ottica con pannelli vetro, luce
  ambientale, tema chiaro/scuro e layout responsive; palette e tipografia
  rinnovate mantenendo la shell del portfolio.
- **Asset Blender**: lente OCR in vetro liquido procedurale
  (`blender/build_textlens.py`) con modello `.glb`, hero/OG, stati
  idle/scanning/ready/error e turntable a 24 fotogrammi; icone PWA e OG card
  rigenerate con `tools/make_icons.py`.
- **Scena 3D**: palcoscenico con turntable trascinabile (frecce incluse) su
  desktop con puntatore fine e fallback a immagini statiche su mobile, risparmio
  dati o movimento ridotto; stati sincronizzati con l’OCR.
- **Preprocessing avanzato**: preset Auto/Documento/Foto, ritaglio automatico
  sul contenuto, raddrizzamento tramite proiezione, binarizzazione Otsu,
  nitidezza, inversione e ritaglio manuale trascinando sulla preview.
- **OCR**: selezione della segmentazione pagina (auto, blocco, riga, sparso),
  estrazione parole con riquadri colorati per confidenza e clic per evidenziare
  la parola nel testo.
- **Workspace testo**: ricerca/sostituzione anche regex con riferimenti `$1` /
  `${1}`, trasformazioni (maiuscolo, minuscolo, iniziali, unisci righe, rimuovi
  sillabazione), statistiche estese (frasi, paragrafi, parole più frequenti) ed
  export Markdown/JSON/CSV.
- **Coda batch**: caricamento di più immagini, lettura sequenziale con stato per
  file e risultato combinato.
- **Fotocamera**: torcia dove supportata e scatto automatico quando la pagina è
  stabile.
- **Cronologia**: ricerca testuale, fissaggio in cima, esportazione e
  importazione JSON mantenendo la compatibilità con `pf.text.history`.
- Nuovo modulo puro `js/ocr-tools.js` con test dedicati e nuovi test storage per
  impostazioni avanzate, pin, export/import.

### Changed

- `js/app.js` integra preprocessing avanzato, overlay parole, workspace,
  batch, scena e nuovi strumenti di cronologia; le impostazioni avanzate sono
  salvate sotto `pf.text.advanced` senza alterare `pf.text.settings`.
- Service worker versionato 0.2.0 con i nuovi moduli e gli asset Blender di
  stato; la cache Tesseract viene popolata al primo OCR.
- E2E estesi a workspace, export, cronologia, batch, deskew, auto crop e scena
  Blender; README e descrizione catalogo aggiornati.

### Fixed

- L’OCR offline è più affidabile: il worker attende che il service worker
  controlli la pagina prima di caricare core e lingue, così vengono messi in
  cache al primo uso.
- Il pannello risultato non copre più la cronologia su desktop.
- Il ridimensionamento della preview applica correttamente ritaglio, rotazione
  e deskew mantenendo il ritaglio attivo.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
