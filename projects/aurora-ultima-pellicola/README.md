# AURORA — L'ultima pellicola

<!-- versioning:start -->
**Versione:** `0.5.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.5.0` — Tempo che scorre e accessibilità: orologio di sala e piazza con lancette animate (ora per rullo, alba nel rullo finale), mixer audio a quattro canali, didascalie dei suoni, avanzamento automatico delle battute, supporto gamepad e test E2E offline del service worker.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Un'avventura narrativa low-poly in cinque rulli. Vignale di Sotto, giugno 1968.**

Sabato 16 giugno 1968 il Cinema Aurora chiude. Lunedì il Comune porta via le
macchine; domenica Ada — diciannove anni, figlia del proiezionista — ha un
treno alle 6:40 per la scuola di cinema di Roma. Suo padre Ettore sta perdendo
la vista e non l'ha detto a nessuno. In fondo all'armadio delle bobine c'è una
pellicola senza numero, nastro rosso e una scritta a matita: **AURORA — NON
PROIETTARE**. Trent'anni di fotogrammi tagliati dalle code dei film: il paese
com'era, e le persone che Ada sta per lasciare.

- **5 rulli**: La cabina, Il paese, L'ultimo biglietto, La pellicola che
  brucia, La luce del proiettore.
- **4 finali** deterministici: *L'ultimo spettacolo*, *La copia restaurata*,
  *Il quadro bruciato* e il finale segreto *Aurora*.
- **La pellicola rossa si vede**: prima del finale, una sequenza cinematografica
  disegnata su canvas proietta i fotogrammi di Vignale (Pia e Fulvio, il padre
  di Nino in bicicletta, Liliana in cabina, il paese del 1968) con grana,
  graffi, sfarfallio e ninnananna; nel finale bruciato la pellicola prende
  fuoco e lascia un solo fotogramma. Saltabile, navigabile da tastiera e
  rispettosa di `prefers-reduced-motion`.
- **Storia reattiva**: battute alternative in base a fotogrammi, alleanze e
  giunte (`variants`), scelte bonus che compaiono solo se Ada ha visto qualcosa
  (il padre di Nino, la lampada calda) e suggerimenti di riavvolgimento sui
  bivi duali. Dopo il primo finale, il menu **Rulli** permette di rigiocare
  qualsiasi rullo da zero. I finali hanno **epiloghi condizionati**: righe
  extra compaiono se Ada ha trovato fotogrammi opzionali (il neon, il padre di
  Nino, la ninna nanna, Liliana).
- **Modalità lettura 2D**: se WebGL 2 manca (o per scelta dal menu) AURORA
  diventa un libro illustrato con gli stessi fondali, la stessa storia, gli
  stessi salvataggi e finali: elenco di luoghi e persone, dialoghi, scelte,
  riavvolgimento, diario e pellicola rossa. Dal menu si può passare da 3D a
  lettura e viceversa.
- **Luoghi e accessibilità**: il pulsante **Luoghi** (o tastiera: si apre con
  un clic) elenca gli hotspot disponibili del rullo e permette di parlarci
  senza camminare; focus restituito alla chiusura dei modali, annunci
  `aria-live` per rulli e finali, suggerimento iniziale una tantum (disattivabile
  con «Capito»), testo grande e `prefers-reduced-motion`.
- **Mobile**: trascina il mondo con un dito per orbitare la camera, due dita
  per il pinch-zoom in photo mode, oltre a joystick, azioni e safe-area.
- **Opzione «Riduci lampeggii»** nel menu (`aurora.flicker.v1`): attenua
  flicker di lampade, neon, schermo e lampi; la pellicola rossa diventa statica.
- **Il tempo della notte**: l'orologio di sala e quello della facciata hanno
  lancette animate su canvas (`src/world/clockTexture.ts`); ogni rullo segna
  la sua ora (23:40, 00:20, 01:05, 03:10, 05:50), mostrata anche nel badge del
  rullo. Nel rullo finale l'alba avanza fino a 06:20 mentre la sala si scalda
  e l'esposizione sale.
- **Audio e accessibilità**: mixer nel menu con quattro canali (Generale,
  Musica, Ambiente, Effetti) salvati in `aurora.audio.v1`; didascalie dei suoni
  (`aurora.captions.v1`) per ingresso nei rulli, tuoni, campana e riavvolgimento;
  avanzamento automatico delle battute senza scelta (`aurora.auto.v1`);
  supporto gamepad (stick sinistro/d-pad per muoversi, A conferma/interagisci,
  B indietro, X riavvolgi, Start menu) con riga dedicata nel pannello Aiuto.
- **Diario completo**: tracker «Fotogrammi del diario N/18» con l'elenco delle
  voci ancora da vedere. La pellicola rossa disegna a 24 fps, la cartolina
  finale adatta automaticamente il corpo del testo ai finali più lunghi.
- **Riavvolgi la pellicola**: i fotogrammi (fatti) restano, le scelte tornano
  al punto di partenza; ogni riavvolgimento aggiunge una **giunta** visibile
  sulla pellicola. Una pellicola regge qualche giunta, se non ne abusi: il
  finale segreto richiede fotogrammi, alleanze e una copia quasi intatta.
- **Esplorazione 3D in terza persona** con WASD/frecce, joystick touch, camera
  cinematografica, hotspot e diario. Ambienti diorama: cabina di proiezione,
  piazza con la facciata del cinema, sala con schermo, sipario e poltrone di
  velluto; nel rullo finale la sala è piena di sagome di pubblico.
- **Striscia di pellicola in HUD**: sette fotogrammi chiave e le giunte sempre
  in vista, con il diario che mostra alleanze, fotogrammi e l'avviso quando la
  pellicola ha troppe giunte.
- **Low-poly ibrida**: 21 prop, 6 lettere del neon e 5 personaggi (20 parti)
  modellati in Blender, kit GLB compresso con meshopt e AO baked in Cycles
  (`npm run kit`); fallback procedurale completo in Three.js se il GLB manca.
  Nessuna texture esterna: le mappe PBR (intonaco, pietra, coppi, legno,
  tessuto, carta, metallo, pelle, pelle umana, capelli, velluto) sono generate
  proceduralmente in Blender e impacchettate nel GLB (~1,56 MB).
- **Pavimenti e materiali dedicati**: assi di legno nella cabina, moquette
  rossa in sala (con palco in legno), ciottoli in piazza, ciascuno con
  dettaglio, normal e roughness map 512×512 (`floor-*.webp`) e tinta per rullo;
  pozzanghere riflettenti in piazza; velluto con `sheen` (MeshPhysicalMaterial
  nel runtime, Sheen in Cycles); mappe di rugosità (`orm-*.webp`) applicate a
  ottone, metalli, legni, velluto e cuoio del kit.
- **Carta stampata e decal**: poster originali (L'ultimo spettacolo, La
  pellicola che brucia, Aurora), bacheca del Comune con avviso, insegna
  «BIGLIETTI», etichetta «AURORA — NON PROIETTARE», biglietto di fila sei,
  spartito della ninna nanna, quadrante dell'orologio, targhetta Impero 35 e
  macchie di umidità, tutti generati con PIL (`npm run decals`) e applicati
  come piani testurizzati su facciata, biglietteria, bacheca, armadio,
  proiettore, pianoforte, orologio, parete locandine e poltrona di Pia.
- **Schermo vivo**: schermo della sala e spioncino della cabina mostrano una
  grana di pellicola animata su canvas (calda, in fiamme nel rullo IV, luminosa
  nel finale) a ~12 fps, ferma con `prefers-reduced-motion` o «Riduci lampeggii».
- **Fondali e environment map Cycles**: cinque still 1280×720 per titolo,
  schede rullo e finali, e cinque mappe equirettangolari per i riflettori
  (`npm run backdrops`, `npm run env`).
- **Audio procedurale Web Audio**: ticchettio del proiettore, fruscio della
  pellicola, pioggia e tuoni, campana di paese, campanello della bicicletta,
  carillon della ninnananna, motivetti per rullo, voci-blip e riavvolgimento
  con motore rovesciato.
- **PWA offline**, bilingue IT/EN, nessun tracker, nessun dato personale,
  salvataggi solo in `localStorage` (`aurora.*.v1`); test E2E dedicato che
  scalda la cache del service worker e ricarica l'app senza rete.
- **Accessibilità**: focus trap nei dialoghi e nei menu, `aria-modal`,
  `aria-live`, navigazione da tastiera (Enter/Spazio/R/J/Esc), testi grandi,
  `prefers-reduced-motion` rispettato, target touch ≥ 44 px, safe-area iOS.

---

## Avvio

```bash
cd projects/aurora-ultima-pellicola
npm install
npm run dev        # http://localhost:5177
npm test           # 60 test Vitest (motore, storia, salvataggi, i18n, kit, qualità, pellicola, tempo, gamepad, impostazioni)
npm run test:e2e   # Playwright: localizzazione, kit, profili grafici, WebGL, reduced motion
npm run build      # typecheck + build statica in dist/
npm run preview    # http://localhost:4177
```

Requisiti: Node 20.19+ e un browser con WebGL 2. La build è statica; `dist/`
può essere servita da qualsiasi server HTTP.

## Comandi

| Comando | Azione |
|---|---|
| `npm run dev` | sviluppo Vite |
| `npm run build` | typecheck + build |
| `npm test` | test Vitest: motore narrativo, contenuti, i18n, salvataggi, qualità, kit |
| `npm run test:e2e` | smoke Playwright sul bundle `dist/` |
| `npm run preview` | anteprima build |
| `npm run typecheck` | solo TypeScript |
| `npm run kit` | rigenera il kit Blender (`public/models/kit-aurora.glb`) e le texture del terreno |
| `npm run backdrops` | rigenera i 5 fondali Cycles in `public/art/backdrop-*.webp` |
| `npm run env` | rigenera le environment map in `public/art/env-*.webp` |
| `npm run decals` | rigenera poster, biglietti, etichette e macchie in `public/art/decal-*.webp` |

### In gioco

- **WASD / frecce** muovono Ada; **trascina** il mouse per orbitare la camera.
- **E** interagisce con l'hotspot più vicino.
- **R** riavvolge la scena attuale (anche dopo una scelta sbagliata, o dalla
  schermata di fine rullo per cambiare le battute conservando i fotogrammi).
- **J** apre il diario; **Esc** apre/chiude il menu; **F** attiva la photo mode
  (camera libera e cartolina PNG).
- **Gamepad**: stick sinistro o d-pad per muoverti, **A** interagisci/continua,
  **B** indietro, **X** riavvolgi, **Start** apre/chiude il menu.
- Su mobile: joystick a sinistra, pulsante **Interagisci**, **Riavvolgi** nel
  dialogo.

## Il motore narrativo

`src/game/engine.ts` è puro e deterministico.
Il nucleo (motore, salvataggi, qualità, environment, post, caricatore del kit) e la libreria Blender (`kitlib.py`) sono condivisi in `projects/_shared/narrative/` e compilati dentro ogni build.

Lo stato contiene:

- `facts` — i **fotogrammi**: ciò che Ada ha visto e ricorda, **preservato**
  attraverso il riavvolgimento;
- `flags` — scelte, alleanze e `chapterComplete:*`, **ripristinati** al punto
  precedente al dialogo;
- `completed` — dialoghi conclusi (i dialoghi ambientali sono `retryable`, le
  scene con scelta no);
- `dialogue` / `lastDialogue` — runtime della scena attiva o appena conclusa;
- `rewinds` — le **giunte** accumulate sulla pellicola;
- `finalChoice` — `ultimo`, `copia` o `proietta`.

Il riavvolgimento usa `baseFlags`/`baseCompleted` catturati all'inizio della
scena: i fotogrammi imparati in un ramo abbandonato restano, le conseguenze no.
Diverse scene chiave sono costruite come bivi duali (un ramo svela un
fotogramma, l'altro stringe un'alleanza): riavvolgere al momento giusto — e
non due volte — permette di ottenere entrambi. Ogni rullo ha una scena
principale che ne segna il completamento; la schermata di fine rullo offre
ancora il riavvolgimento dell'ultima scena.

Il finale `proietta` viene risolto da `endingFor(state)`: se Ada ha visto i
sette fotogrammi chiave, ha stretto le tre alleanze e la pellicola ha al
massimo quattro giunte, la proiezione regge e si apre il finale segreto
**Aurora**; altrimenti la lampada cede e si ottiene **Il quadro bruciato**. I
finali `ultimo` (L'ultimo spettacolo) e `copia` (La copia restaurata) sono
sempre disponibili. `endingEpilogue(state, ending)` aggiunge le righe bonus
sbloccate dai fotogrammi opzionali; `missingJournal(state)` calcola le voci del
diario ancora da vedere per il tracker 1/18. Prima della schermata di finale, `src/ui/finalReel.ts`
proietta la pellicola rossa: quattro fotogrammi per *Aurora*, tre per *Il
quadro bruciato* (con bruciatura e fotogramma superstite).

Le battute possono avere `variants` con `requires` (fotogrammi, flag,
`minRewinds`, `maxRewinds`): `resolveNode` sceglie la prima variante
soddisfatta, così Ettore ricorda se Ada ha frugato nell'armadio, Nino cita il
condotto crepato, Pia/Mimo/Nino cambiano tono se l'alleanza è stata stretta e
il testo della scelta finale avverte se la pellicola è integra o troppo
giuntata. Le scelte possono avere `requires` senza `lockedHint`: diventano
opzioni bonus nascoste finché il fotogramma richiesto non è stato trovato. I
test in `tests/engine.test.ts` coprono il percorso completo verso il finale
segreto con tre giunte, il fallimento per troppe giunte, le varianti
condizionate, le scelte bonus e il ripristino delle alleanze.

### Struttura

```text
projects/aurora-ultima-pellicola/
├── index.html · vite.config.ts · package.json · tsconfig.json
├── src/
│   ├── main.ts
│   ├── styles.css
│   ├── data/      types.ts · story.ts · strings.ts · timeline.ts
│   ├── game/      engine.ts · save.ts · gamepad.ts
│   ├── ui/        app.ts · finalReel.ts
│   └── world/     world.ts · props.ts · characters.ts · kit.ts · audio.ts
│                  environment.ts · post.ts · quality.ts · filmTexture.ts
│                  clockTexture.ts
├── public/
│   ├── icon.svg · manifest.webmanifest · sw.js · icons/
│   ├── models/kit-aurora.glb
│   └── art/backdrop-*.webp · env-*.webp · ground-*.webp
├── blender/       build_kit.py · render_backdrops.py · render_env.py
├── scripts/       pack-kit.mjs · generate-decals.py
├── tests/         content · engine · i18n · save · kit · quality · reel
│                  timeline · settings · gamepad
├── README.md · CHANGELOG.md · QA.md
```

## Grafica, mobile e iOS

La qualità grafica è automatica dall'hardware (`src/world/quality.ts`):
**Alta** su desktop, **Media** su iPhone/iPad/Android (pixel ratio ≤ 1.6,
niente GTAO/bloom, ombre 512 PCF, environment ridotta, particelle ~60%),
**Bassa** su device deboli, `saveData` o WebGL software. Nel menu pausa la voce
**Grafica** permette di forzare Auto / Alta / Media / Bassa (salvata in
`aurora.graphics.v1`, applicata subito ricreando il contesto WebGL sul rullo
corrente). Se gli FPS calano, il pixel ratio scende a gradini fino a 1.0.

Runtime iOS: AudioContext sospeso in background e ripreso al primo gesto,
input azzerato su blur, `webglcontextlost`/`restored` con overlay di
ripristino e reload automatico una tantum, controllo WebGL 2 con messaggio
dedicato. CSS con `100dvh`, safe-area insets su HUD/dialoghi/modali/joystick/
titolo, niente `backdrop-filter` su touch/mobile, target touch ≥ 44 px. Il
service worker precacha subito solo la shell e gli asset leggeri (env map,
texture del terreno); kit GLB e fondali vengono scaldati in background dopo il
primo idle (`warm-heavy`).

## Pipeline Blender

- `blender/build_kit.py` — costruisce 47 oggetti (21 prop + 6 lettere neon +
  20 parti dei 5 personaggi) in coordinate di gioco, applica texture PBR
  procedurali per famiglia (plaster, stone, roof, wood, fabric, paper, metal,
  leather, skin, hair, velvet), esporta i pavimenti 512×512 (`floor-*`) e le
  mappe di rugosità (`orm-*`) in `public/art`, esegue il bake AO in Cycles nei
  colori dei vertici (`COLOR_0`) ed esporta `blender/kit.raw.glb`;
  `scripts/pack-kit.mjs` lo comprime con `gltfpack -cc -kn -kv -vtf` in
  `public/models/kit-aurora.glb` (~1,56 MB).
- `scripts/generate-decals.py` — con PIL e i font DejaVu disegna poster,
  bacheca, biglietti, etichette, orologio, spartito, targhetta e macchie.
- `blender/render_backdrops.py` — cinque still Cycles 1280×720 con Adaptive
  Sampling + OpenImageDenoise: cabina, piazza, sala, temporale, finale con
  fascio di luce volumetrico.
- `blender/render_env.py` — cinque mappe equirettangolari 1024×512 generate
  dal solo world shader.

`tests/kit.test.ts` è una guardia anti-drift: i nomi dei nodi del GLB devono
coincidere con le factory di `props.ts`/`characters.ts`, i materiali
ritintabili e le famiglie di texture devono essere presenti, ogni primitiva
deve avere UV e `COLOR_0`; un test dedicato verifica che pavimenti, mappe di
rugosità e decal runtime siano presenti in `public/art`.

## Qualità e verifiche

- `npm test` — 60 test (vedi `QA.md` per l'esito dell'ultima esecuzione).
- `npm run build` — typecheck TypeScript + build Vite.
- `npm run test:e2e` — 16 test Playwright su Chromium desktop e mobile:
  localizzazione titolo e documento, focus trap, kit Blender caricato, fallback
  procedurale senza kit, profili grafici, ripristino dopo perdita del contesto
  WebGL, `prefers-reduced-motion`, pellicola rossa → finale *Aurora* → rulli
  rigiocabili da salvataggio, modalità lettura senza WebGL (luoghi, dialogo,
  diario, suggerimento iniziale), mixer/didascalie/avanzamento automatico e
  ricarica offline dal service worker.
- `tools/quality/generate-aurora-icons.mjs` rigenera icone PWA e `og:image`.

La storia, i personaggi e Vignale di Sotto sono di fantasia; il 1968, la
provincia emiliana e il mestiere del proiezionista sono reali. Nessun asset
esterno, nessun tracker, nessun dato personale.
