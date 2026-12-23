# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.5.0] - 2026-12-21

### Added

- **Il tempo della notte**: orologio di sala e della facciata con lancette
  animate su canvas (`src/world/clockTexture.ts`, base `decal-clock-face.webp`),
  ora per rullo (23:40, 00:20, 01:05, 03:10, 05:50) mostrata nel badge del
  rullo e avanzamento fino alle 06:20 con alba graduale (luci, cielo, nebbia,
  esposizione) nel rullo finale (`src/data/timeline.ts`).
- **Mixaggio audio**: quattro canali indipendenti (Generale, Musica, Ambiente,
  Effetti) nel menu, salvati in `aurora.audio.v1` e applicati in tempo reale
  dall'`AudioEngine`; lo stato disattivato resta rispettato.
- **Didascalie dei suoni** (`aurora.captions.v1`, attivabili dal menu): testo
  a schermo per l'ingresso in ogni rullo, tuoni, campana del paese e
  riavvolgimento, in un elemento `aria-live` dedicato.
- **Avanzamento automatico delle battute** (`aurora.auto.v1`): i nodi senza
  scelta avanzano dopo un tempo proporzionale al testo; si ferma con overlay,
  photo mode, pellicola finale o scheda in background.
- **Supporto gamepad** (`src/game/gamepad.ts`): stick sinistro/d-pad con zona
  morta, A conferma/interagisci, B indietro, X riavvolgi, Start menu; pulsanti
  a fronte di salita, riga dedicata nel pannello Aiuto.
- **Test**: 8 nuovi test unitari (`timeline`, `settings`, `gamepad`) per un
  totale di 60; due nuovi test E2E (mixer/didascalie/avanzamento automatico in
  modalità lettura e ricarica offline dal service worker) per un totale di 16.

### Changed

- **Nucleo condiviso** (`projects/_shared/narrative/`): motore narrativo,
  salvataggi, profili qualità, environment map, post-processing, caricatore del
  kit e libreria Blender (`blender/kitlib.py`) ora vivono una volta sola nella
  libreria condivisa e vengono importati dai wrapper del progetto. Chiavi di
  salvataggio e comportamento invariati; la validazione dello stato è più
  rigorosa (capitolo intero, liste di stringhe, giunte non negative).
- **Helper UI condivisi** (`projects/_shared/narrative/ui.ts`): escape HTML,
  appunti/condivisione con fallback, focus sugli overlay e focus trap `Tab`,
  toast, joystick virtuale touch, overlay di contesto WebGL e lingua/titolo del
  documento ora vivono nella libreria condivisa; markup, CSS e flussi restano
  nel progetto.

- Versione portata a `0.5.0` (package, service worker, README, QA, catalogo).
- Il pannello Impostazioni passa a tre colonne su desktop con mixer audio su
  due colonne; il focus trap condiviso include ora anche gli slider.

## [0.4.0] - 2026-12-21

### Added

- **Pavimenti dedicati per ambiente** (`floor-*.webp`, 512×512): assi di legno
  per la cabina, moquette per la sala (con palco in legno), ciottoli per la
  piazza. Ogni pavimento ha dettaglio, normal e roughness map proprie, tinta
  per rullo e ripetizione calibrata (assi 12×10, moquette 18×13.5, ciottoli
  36×27).
- **Nuove famiglie PBR nel kit**: `metal` (spazzolatura e graffi) per ottone,
  oro, stagno, ferro, cromo, bronzo; `leather` per cuoio e scarpe; `skin` e
  `hair` per i personaggi; `velvet` (pelo fitto) per velluto e sipario. Il GLB
  passa da 1,12 a ~1,56 MB (22 texture 256×256 + geometria).
- **Mappe di rugosità runtime** (`orm-metal`, `orm-wood`, `orm-velvet`,
  `orm-leather`): applicate in `kit.ts` ai materiali del kit (canale G) per
  ottone, metalli, legni, velluto e cuoio.
- **Velluto con sheen**: `MeshPhysicalMaterial` con `sheen` sugli elementi in
  velluto del kit e sui materiali procedurali di poltrone e sipario.
- **Decal e carte stampate** (`npm run decals`, `scripts/generate-decals.py`):
  poster *L'ultimo spettacolo*, *La pellicola che brucia*, *Aurora*; bacheca
  del Comune con l'avviso del deposito; insegna «BIGLIETTI»; etichetta
  «AURORA — NON PROIETTARE» su armadio e bobina segreta; biglietto di fila sei
  sul velluto accanto a Pia; spartito «Ninna nanna» sul pianoforte; quadrante
  dell'orologio; targhetta Impero 35; macchie di umidità su facciata, cabina e
  sala. Tutto applicato come piani testurizzati su kit e fallback.
- **Schermo e spioncino vivi**: `src/world/filmTexture.ts` genera una grana di
  pellicola animata su canvas (192×96, ~12 fps) con tre modalità: calda, in
  fiamme (rullo IV), luminosa (finale). Si ferma con `prefers-reduced-motion`
  o «Riduci lampeggii».
- **Pozzanghere riflettenti** in piazza (quattro specchi d'acqua ellittici a
  bassa rugosità).
- Nuovo test di guardia sugli asset runtime (`floor-*`, `orm-*`, `decal-*`):
  52 test unitari totali; service worker aggiornato con i nuovi asset
  (pavimenti tra i leggeri, ORM e decal tra i pesanti).

### Changed

- Tinta del pavimento per rullo: legno caldo in cabina, moquette cremisi in
  sala, ciottoli grigio-blu in piazza; palette hall leggermente desaturata.
- `kit.ts` carica i materiali fisici e le mappe di rugosità prima di
  dichiarare il kit pronto (fallback silenzioso se un file manca).
- Versione portata a `0.4.0` (package, service worker, README, catalogo).

## [0.3.0] - 2026-12-21

### Added

- **Modalità lettura 2D** (`bookMode`): se WebGL 2 non è disponibile — o per
  scelta dal menu — il gioco entra in un libro illustrato con gli stessi
  fondali, la stessa storia, salvataggi, finali e pellicola rossa. Elenco di
  luoghi/persone cliccabili, dialoghi e scelte, diario, menu, `Rulli`,
  riavvolgimento. Dal menu si può tornare alla Modalità 3D.
- **Luoghi** in HUD (`places`) e overlay dedicato: elenco degli hotspot
  disponibili per rullo, accessibile da tastiera e screen reader, per parlare
  o esaminare senza camminare; il clic apre direttamente la scena.
- **Camera touch**: trascinamento a un dito sul canvas per orbitare la camera
  (`yaw`), due dita per il pinch-zoom in photo mode; reset in `clearInput`.
- **Opzione «Riduci lampeggii»** (`aurora.flicker.v1`): attenua flicker di
  neon, lampade, schermo e lampi nel mondo 3D e rende statica la pellicola
  finale.
- **Primo suggerimento in-game** (`aurora.hint.v1`): banner una tantum con i
  comandi adatti a desktop, touch o modalità lettura, dismissibile.
- **Epiloghi condizionati**: `bonusEpilogue` nei finali e `endingEpilogue()`
  nel motore (righe extra per neon, padre di Nino, ninna nanna, Liliana).
- **Tracker del diario**: `missingJournal()` e pannello «Fotogrammi del diario
  N/18» con l'elenco delle voci ancora da vedere.
- **Accessibilità**: regione `aria-live` per rulli e finali, focus restituito
  al controllo di apertura alla chiusura di modali, journal e luoghi, etichette
  e controlli aggiornati (6 pulsanti HUD).
- Nuove stringhe IT/EN (250 chiavi), test per epiloghi bonus e diario
  mancante, test E2E sulla modalità lettura senza WebGL (12 test E2E totali).

### Changed

- **Pellicola rossa a 24 fps**: il canvas ridisegna la scena alla cadenza del
  cinema invece che a ogni frame del display.
- **Cartolina finale con auto-fit**: cornice interna più alta e riduzione
  progressiva del corpo per i finali con epilogo lungo (Aurora, 6 paragrafi);
  statistiche e crediti restano dentro la cornice.
- Sfondo della modalità lettura più leggibile (backdrop 0.68), suggerimento
  iniziale sollevato rispetto al toast.
- Versione portata a `0.3.0` (package, service worker, README, catalogo).

## [0.2.0] - 2026-12-21

### Added

- **Pellicola rossa**: sequenza finale animata su canvas (`src/ui/finalReel.ts`)
  prima della schermata di finale. Quattro fotogrammi per il finale segreto
  *Aurora* (Pia e Fulvio davanti al Cinema Aurora, il padre di Nino in
  bicicletta, Liliana con Ada in cabina, il paese che porta le sue bobine nel
  1968) e tre per *Il quadro bruciato* (la memoria che brucia e lascia un solo
  fotogramma). Grana, graffi, sfarfallio, polvere, salto di fotogramma,
  didascalie bilingui, controlli Salta/Successivo, navigazione da tastiera,
  versione statica con `prefers-reduced-motion`, cue audio (ninnananna,
  crepitio, motivo di chiusura).
- **Motore reattivo**: `NodeVariant` con `requires` su fotogrammi, flag,
  `minRewinds` e `maxRewinds`; `resolveNode`/`activeNode` scelgono la prima
  variante soddisfatta. Battute alternative in tutti i rulli (Ettore, Nino,
  il condotto, Pia, Mimo, Ettore nel finale, descrizione della sala piena,
  avviso «pellicola integra» / «troppe giunte» prima della scelta finale).
- **Scelte bonus condizionate**: «Tuo padre sarebbe fiero di queste sedie» in
  `d2_nino` (richiede `padreNino`) e «Il condotto è crepato da mesi» in
  `d4_reel` (richiede `lampadaCalda`), nascoste finché il fotogramma manca.
- **Suggerimenti di riavvolgimento** (`rewindHint`) sui cinque bivi duali.
- **Striscia di pellicola in HUD** (`film-hud`): sette fotogrammi chiave e
  giunte con nastro adesivo, stato «troppe giunte», etichetta accessibile
  localizzata.
- **Rulli rigiocabili**: dopo il primo finale, il menu «Rulli» (titolo e
  schermata finale) permette di ricominciare da qualsiasi rullo con stato
  pulito.
- **Pubblico in sala** nel rullo V: sagome low-poly sedute sulle poltrone con
  micro-movimenti della testa; il posto accanto a Pia resta vuoto.
- Nuove stringhe IT/EN (235 chiavi), `tests/reel.test.ts`, test per varianti,
  `minRewinds`, scelte bonus e suggerimenti; nuovo test E2E sul flusso
  pellicola rossa → finale *Aurora* → selezione rullo.

### Changed

- Animazione di riavvolgimento arricchita (`is-rewinding::before`): striscia
  di pellicola che scorre all'indietro; toast con il numero della giunta
  appena aggiunta.
- Etichette del diario: «Alleanze» al posto di «Persone in sala», contatore
  «1 fotogramma» singolare, avviso quando le giunte superano il limite.
- Pulsanti di riavvolgimento con «+1 giunte» sempre visibile.
- Palette dei modali e dei dialoghi allineata al blu notte/ambra di AURORA.
- Versione portata a `0.2.0` (package, service worker, README, catalogo).

## [0.1.0] - 2026-12-21

### Added

- Prima release di **AURORA — L'ultima pellicola**: avventura narrativa
  low-poly in cinque rulli ambientata al Cinema Aurora di Vignale di Sotto la
  notte del 16 giugno 1968.
- Storia originale bilingue IT/EN (`src/data/story.ts`, `src/data/strings.ts`):
  27 scene, 18 fotogrammi, 19 voci di diario, 5 rulli e 4 finali — *L'ultimo
  spettacolo*, *La copia restaurata*, *Il quadro bruciato* e il finale segreto
  *Aurora*.
- Motore narrativo deterministico (`src/game/engine.ts`): fotogrammi
  persistenti attraverso il riavvolgimento, flag e completamenti ripristinati,
  contatore di giunte, requisiti con limite di giunte, risoluzione del finale
  segreto e del quadro bruciato in `endingFor`.
- Interfaccia completa (`src/ui/app.ts`, `src/styles.css`): titolo, prologo,
  tutorial, HUD, dialoghi con scelte e riavvolgimento, diario a pellicola con
  indicatori di fotogrammi/alleanze/giunte, galleria dei finali, menu con
  lingua, audio, testo grande e grafica, photo mode con cartolina PNG,
  condivisione/copia/download del finale, gestione contesto WebGL perso e
  WebGL 2 assente.
- Riavvolgimento anche dalla schermata di fine rullo (`rewind-overlay`): i
  fotogrammi restano, le scelte tornano indietro e si aggiunge una giunta.
- Mondo 3D Three.js (`src/world/world.ts`, `props.ts`, `characters.ts`): tre
  layout diorama (cabina, piazza, sala), 21 prop, 6 lettere neon, 5 personaggi
  animati, hotspot luminosi, particellari di pioggia, polvere e fumo, fascio
  di luce volumetrico, lampi e flicker della lampada, ambiente e post
  processing (GTAO + bloom su GPU reali), profili di qualità adattivi.
- Kit Blender (`blender/build_kit.py` → `public/models/kit-aurora.glb`, ~1,1
  MB): 47 oggetti con texture PBR procedurali per famiglia, UV box, AO baked
  in Cycles e fallback procedurale integrale lato runtime.
- Fondali Cycles (`blender/render_backdrops.py` → `backdrop-*.webp`) per
  cabina, piazza, sala, temporale e finale; environment map equirettangolari
  (`blender/render_env.py` → `env-*.webp`).
- Audio procedurale Web Audio (`src/world/audio.ts`): ticchettio del
  proiettore, fruscio della pellicola, pioggia, tuoni, campana, pioggia,
  carillon della ninnananna, motivi per rullo, voci-blip, passi, campanello
  della bicicletta e riavvolgimento con motore rovesciato.
- PWA offline: manifest, service worker versionato con precache di shell e
  asset leggeri, `warm-heavy` per kit e fondali, icone 192/512/maskable/
  apple-touch e `og:image` generati con `tools/quality/generate-aurora-icons.mjs`.
- Salvataggi locali `aurora.*.v1` con validazione dello stato.
- Test: 40 test Vitest (`content`, `engine`, `i18n`, `save`, `quality`,
  `kit`) e smoke Playwright (`tools/quality/e2e/aurora-ultima-pellicola.spec.mjs`).
- Documentazione: `README.md`, `CHANGELOG.md`, `QA.md`.
