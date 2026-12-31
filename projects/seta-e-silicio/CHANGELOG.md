# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.4.0] - 2026-12-31

Luce calcolata in Blender in tutti e cinque i capitoli.

### Added

- **Luce precalcolata in Blender** (`npm run light`): ombre morbide, rimbalzi e
  angoli scuri su selciato, case, oggetti e persone, calcolati con ray tracing e
  salvati in due immagini per capitolo (`public/light/`, circa 110 kB l'uno). Di
  giorno e sotto la pioggia comprende il cielo, il sole che rimbalza e, dove
  servono, lampade e schermi; sole e luna diretti restano in tempo reale. Se i
  file mancano restano le luci di prima.
- Nella notte delle lanterne: lanterne di carta illuminate da dentro, che
  tremolano una per una, con un alone; riflessi increspati di lanterne e
  finestre nel canale anche sui telefoni.
- Test che avvisa quando la luce non è più aggiornata alla disposizione.

### Changed

- Fili di lanterne e lanterne sull'acqua disegnati a gruppi: circa 45 chiamate
  di disegno in meno sul telefono.
- In qualità Alta l'acqua di notte riflette la luna e non è più lattiginosa.

### Fixed

- A ogni cambio di capitolo restavano in memoria la mappa delle ombre e lo
  specchio dell'acqua.

## [0.3.0] - 2026-12-29

Persone più morbide e nessuno che attraversa i muri.

### Added

- **Undici persone modellate in Blender** (`blender/people.py`,
  `blender/build_people.py`, `npm run people`): Mei, Ah-Xiu, Hao-7, Chen, Feng,
  Shen, Zhou e quattro passanti. Superfici continue al posto dei pezzi
  squadrati, volti, mani, abiti e capelli distinti; sbattono le palpebre,
  guardano chi parla, camminano al ritmo della velocità reale.
- **Ingombri per ogni oggetto** (`src/world/layout.ts`, `collision.ts`,
  `stage.ts`): Mei scivola lungo gli ostacoli, i passanti seguono percorsi
  calcolati, si scansano e non si bloccano fra loro.
- `?colliders=1` mostra gli ingombri; spento di norma.
- Lanterne appese ai pali nella notte della festa, chiazze di luce calda, case
  attorno alla piazza, cortile con muri, tavolo da tè e fotografia di famiglia.
- Test su collisioni, ingombri contro modelli veri, persone e punti
  d'interesse in ogni capitolo.

### Changed

- Dialoghi inquadrati da vicino, con gli interlocutori che si guardano; la
  camera si accorcia davanti ai muri invece di attraversarli.
- Pietra, selciato, salici, bambù, stagno, lanterne e pioggia rifatti; luci
  ammorbidite e notte più leggibile.
- I cinque fondali sono stati renderizzati di nuovo con le nuove persone.
- Anche il ripiego procedurale ha forme tonde.

### Fixed

- Mei e i passanti entravano in case, tavoli, alberi e altre persone.
- Senza rete il gioco non partiva se prima non si era già entrati in un capitolo:
  ora anche i moduli caricati a richiesta finiscono nella cache.
- Decori del tetto sospesi in aria accanto al colmo.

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

## [0.2.0] - 2026-12-18

### Added

- Ottimizzazione mobile/iOS (iPhone, iPad, Android) con profili grafici
  dinamici (`src/world/quality.ts`): **Auto** sceglie dal dispositivo
  (iPhone/iPad/Android → Media, desktop → Alta, ≤2 core/`deviceMemory ≤
  2`/`saveData`/WebGL software → Bassa). Il menu pausa ha la voce
  **Grafica** (Auto → Alta → Media → Bassa) persistita in
  `seta.graphics.v1` e applicata subito ricreando il contesto WebGL sul
  capitolo corrente. Pixel ratio, MSAA, ombre (2048 soft / 512 PCF /
  nessuna), environment map (1024/512/nessuna), GTAO+bloom, acqua
  planare e particelle scalano col profilo; degrado adattivo del pixel
  ratio se gli FPS calano.
- Ciclo di vita iOS: sospensione/ripresa AudioContext su background e
  gesti, clear input su blur, gestione `webglcontextlost`/`restored` con
  overlay di ripristino, reload automatico una tantum e messaggio se
  WebGL 2 manca.
- CSS mobile/iOS: `100dvh`, safe-area insets su HUD/dialoghi/modali/
  joystick/titolo, niente `backdrop-filter` su touch/mobile, target
  touch ≥ 44px, joystick 108px, blocco selezione/callout.
- Service worker: precache bloccante solo shell e asset leggeri; kit GLB
  e fondali scaldati in background dopo il primo idle (`warm-heavy`).
- Kit Blender v4 "realismo next-gen": libreria di texture PBR procedurali
  per famiglia (intonaco, legno, pietra a conci, coppi, carta, tessuto,
  lastre del terreno) con mappa di dettaglio in scala di grigi ×
  `baseColorFactor` (ritintabile), normal map dedicate e UV box in metri.
  Architettura ricostruita: tetti a padiglione curvi con file di coppi,
  colmo e angoli rialzati, case con porta a pannelli e borchie, reticoli
  alle finestre, tea house con doppia gronda e suppellettili, ponte con
  arco portante in conci, sentiero in lastre, banchine con lastre di
  coronamento, skyline con facciate a griglia, attici, giardini pensili e
  impianti. Personaggi v4: volti scolpiti (orbite, palpebre, iridi, naso,
  labbra, orecchie), mani con dita, acconciature a ciocche, vestiti a
  strati con pieghe, scarpe con suola e stringhe, robot Hao-7 e
  esoscheletro di Chen più definiti.
- Terreno del mondo con texture di lastre in pietra generate in Blender
  (`public/art/ground-*.webp`, tinte dal capitolo).
- Regia desktop: GTAO + bloom in `src/world/post.ts` (solo GPU reali) e
  acqua con riflessione planare reale (`three/addons Water`) su desktop;
  ombre 2048 con bias dedicati. Su mobile/low-power/WebGL software resta
  il percorso diretto.
- Parti dei personaggi modellate in Blender (testa/torso/braccia/gambe ai
  pivot dei rig esistenti) e dressing di scena nel kit (ciuffi d'erba,
  ninfee, sentiero rivisto).
- AO baked in Cycles nei colori dei vertici del kit GLB.
- Icone PNG della PWA (192/512/maskable/apple-touch) e `og:image` 1200x630,
  generate con `tools/quality/generate-seta-icons.mjs`.
- `tests/kit.test.ts` anti-drift tra nodi/materiali del GLB e codice.
- Qualità adattiva (pixel ratio/ombre ridotti sui device deboli) e stato
  di caricamento visibile al primo ingresso; modalità kit/fallback fissata
  per la sessione.

- Fondali cinematografici renderizzati in Cycles (`blender/render_backdrops.py`,
  `npm run backdrops`) per titolo e finale, e photo mode (`F` o 📷):
  camera libera con zoom e cartolina PNG con timbro del capitolo.
- Mondo vivo: sampan che risale il canale, due passanti sul sentiero,
  stormi di uccelli, lucciole di notte, pozzanghere con anelli nella
  pioggia e flicker per-istanza delle lanterne.
- Gesti dei personaggi: coda di Mei e visore di Hao-7 come nodi animati
  del kit, Nainai che versa il tè; regia camera con push-in di capitolo,
  micro-handheld e colpo di FOV sul riavvolgimento (spento con
  `prefers-reduced-motion`).
- Suono adattivo: passi sincronizzati col passo e bagnati sotto la
  pioggia, ambienti per capitolo (uccelli, folla, acqua, gocce, grilli),
  motivi musicali per capitolo e micro-blip vocali per personaggio.
- UI da museo e accessibilità: diario come mappa del filo, galleria dei
  finali sbloccati, `aria-live` sui dialoghi, toggle testo grande e
  riduzione del movimento in camera.

- Kit Blender v3 "realismo": normal map procedurale condivisa con UV a
  proiezione box in metri (micro-dettaglio su intonaco, pietra, tegole,
  legno), architettura più ricca (coppi, travetti di gronda, angoli
  rialzati, balaustre, anelli d'ormeggio, gradini verso l'acqua), salici
  piangenti con fronde pendule, personaggi con colletto incrociato,
  cinture, palpebre e labbra. Sei nuovi prop di scena: lanterna di
  pietra, muro da giardino con porta lunare, bambù, loto, stendardo e
  pagoda.
- Environment map per capitolo (`blender/render_env.py`, `npm run env`):
  cielo equirettangolare filtrato con PMREM e assegnato a
  `scene.environment`, così vetri, metalli, acqua e pietra bagnata
  riflettono il cielo del capitolo.
- Acqua con normal map procedurale animata e riflessi d'ambiente.
- Bloom cinematografico desktop (EffectComposer) con soglia alta, solo su
  GPU reali; su mobile, low-power e WebGL software il render resta diretto.
- Fondali per tutti e cinque i capitoli (64 campioni, DOF, cielo Nishita)
  usati anche dietro le card di capitolo.
- **Accessibilità e dialoghi**: i dialoghi (aiuto, diario, menu, finali,
  card capitolo) hanno `aria-labelledby`, ricevono il focus all'apertura,
  intrappolano il Tab al loro interno e si chiudono con Escape; i controlli
  del titolo e dell'HUD hanno `aria-label` (foto, diario, audio, lingua,
  impostazioni) e l'overlay GPU è un `alertdialog` etichettato con focus
  sul pulsante di ricarica.
- **Contratto di localizzazione**: nuovo `tests/i18n.test.ts` che verifica
  placeholder IT/EN allineati e la presenza di testi bilingui in capitoli,
  dialoghi, personaggi, diario e finali.

### Changed

- Case della skyline rivolte verso la città (finestre e porte visibili).
- Chunk 3D lazy: la schermata titolo non scarica più Three.js (bundle
  iniziale da ~736 kB a ~108 kB).
- Qualità adattiva estesa: su rasterizzatori software (CI, VM senza GPU)
  pixel ratio 1, niente ombre, environment o bloom, così l'e2e resta
  eseguibile in tempi ragionevoli.
- Il titolo del documento e `html[lang]` seguono la lingua scelta
  (`applyDocumentLanguage()`), con dataset `data-seta-lang` e
  `data-seta-motion` per la diagnostica.
- E2E Playwright esteso (`npm run test:e2e`): localizzazione titolo e
  dialog accessibile con focus/Tab/Escape, etichette HUD, ciclo profili
  grafici Auto→Alta→Media→Bassa→Auto con persistenza, `prefers-reduced-motion`,
  perdita/ripristino del contesto WebGL con alertdialog e ripresa del
  movimento, fallback kit Blender.

### Fixed

- Rimosso l'ultimo testo fisso italiano nella schermata titolo
  ("Suzhou · 2032 · Cinque episodi"), sostituito dalla chiave `titleEyebrow`
  EN/IT.
- L'overlay di ripristino GPU espone un nome accessibile (`aria-labelledby`)
  e riceve il focus; i pulsanti icona di titolo e HUD hanno un nome leggibile
  da screen reader.
- Corretto l'overlap della schermata titolo su mobile: `.title-top` sta sopra
  `.title-copy` e solo i pulsanti ricevono i pointer events, così lingua,
  audio e aiuto restano cliccabili anche su touch.

## [0.1.0] - 2026-12-17

### Added

- Import del gioco da `LucaGandolfi77/random2` (`seta-e-silicio-pwa`,
  commit `61c998706711c88db73641402021b3c2159fcd5e`) in
  `projects/seta-e-silicio/`, con pubblicazione nel portfolio
  (`portfolio`/`versioning` in `package.json`, voce di catalogo).
- Kit di prop modellati in Blender 5.3 headless (`blender/build_kit.py`,
  16 prop): GLB compresso meshopt in `public/models/kit-suzhou.glb`,
  caricato da `src/world/kit.ts` con ritinta per episodio e fallback
  procedurale completo se il kit manca.
- E2E Playwright `tools/quality/e2e/seta-e-silicio.spec.mjs`: caricamento
  del kit e fallback procedurale con GLB bloccato.

### Changed

- Base Vite relativa in locale e `BASE_PATH` per la GitHub Page del
  portfolio; cache del service worker a `seta-e-silicio-v2` con precache
  del kit GLB.
