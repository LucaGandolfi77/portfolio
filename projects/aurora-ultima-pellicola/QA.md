# QA log — AURORA — L'ultima pellicola

Registro delle verifiche tecniche, narrative e visive del progetto. Gli asset
intermedi (kit grezzo, texture procedurali, cache Python) restano fuori dal
commit tramite `.gitignore`; nel repository entrano solo GLB compresso, fondali
WebP, environment map, icone e sorgenti.

## Ambiente

- Blender 5.3.1 headless, Cycles CPU (2 vCPU, 8 GB RAM, nessuna GPU), build
  deterministico (`--factory-startup`).
- Node 24, Vite 7, Three.js 0.180, TypeScript 5.9, `gltfpack` 0.25, Vitest 3,
  Playwright 1.65 (Chromium desktop + emulazione iPhone).

## Pipeline asset

| Asset | Comando | Esito |
|---|---|---|
| Kit prop + personaggi | `npm run kit` | 47 oggetti (21 prop, 6 lettere neon, 20 parti di 5 personaggi), ~27k poligoni, AO baked in `COLOR_0`, 11 famiglie PBR (22 immagini 256×256), `public/models/kit-aurora.glb` 1.52 MB (meshopt) + pavimenti 512×512 e ORM in `public/art` |
| Decal e stampati | `npm run decals` | 11 WebP (225 kB): poster, bacheca, insegna, etichetta, biglietto, spartito, orologio, targhetta, macchie |
| Fondali | `npm run backdrops` | 5 still Cycles 1280×720 WebP (Adaptive Sampling + OpenImageDenoise, AgX Medium High Contrast): `backdrop-cabina.webp` 29.8 kB, `backdrop-paese.webp` 64.0 kB, `backdrop-biglietto.webp` 43.3 kB, `backdrop-brucia.webp` 38.3 kB, `backdrop-luce.webp` 48.0 kB |
| Environment map | `npm run env` | 5 equirettangolari 1024×512 WebP (3.4–4.1 kB ciascuna) |
| Terreno | incluso in `npm run kit` | `ground-detail.webp` 2.1 kB, `ground-normal.webp` 4.0 kB |
| Icone PWA | `node tools/quality/generate-aurora-icons.mjs` | 4 PNG (192, 512, maskable 512, apple-touch 180) + `og-1200x630.png` |

## Difetti rilevati e correzioni

| Ambito | Difetto | Correzione |
|---|---|---|
| Insegna AURORA (mondo e fondale) | L'insegna `marqueeSign` era collocata a `y=5.1`, dentro la pensilina della facciata: nel render del paese e nel mondo 3D restava coperta. | Insegna alzata a `y=5.95` sopra la pensilina, con le lettere del kit ricomposte come nodi figli (`letter-0-A` … `letter-5-A`) così il neon rotto funziona sia col kit sia col procedurale. |
| Neon rotto | `breakNeonLetters` oscurava gli indici 1 e 3 di `AURORA` (U e O) invece di U e R. | Corretto su `letter-1-U` e `letter-4-R`. |
| Kit Blender | Il materiale `accent_glow` non veniva esportato perché nessun builder lo usava; `tests/kit.test.ts` lo pretende tra i materiali ritintabili. | Aggiunta una striscia `accent_glow` sotto il marquee; kit ricostruito e test verde. |
| Test motore | Il controllo «dialogo opzionale già concluso» usava `d1_foto`, che è `retryable` per design; mancava una voce di diario per il fotogramma `giuramentoRoma`. | Test aggiornato su `d2_nino`; aggiunta la voce «La luce perfetta» e controllo automatico che ogni fotogramma della storia abbia il suo fotogramma nel diario. |
| Tipi | Chiavi di ritinta (`accent_glow`, `bronze`, `water`) passate a `kitProp` ma non presenti in `KitRetint`; `DustMotes`/`Smoke` con campi inutilizzati; import mancante di `createProjectionScreen`. | Rimossi i campi ridondanti, aggiunto l'import, `tsc --noEmit` pulito. |
| E2E | La sostituzione del titolo nella specifica copiata aveva inserito l'apostrofo italiano dentro stringhe JS con apici singoli e atteso il titolo completo nell'`h1` invece che in `.title-copy h1`. | Specifica corretta (`"AURORA — L'ULTIMA PELLICOLA"`, `h1 = AURORA`, `h2 = The Last Reel`); verificata con `node --check`. Aggiunto `test.describe.configure({ mode: 'serial' })` per ridurre la memoria simultanea in software WebGL. |
| Lettere neon | La `A` di `AURORA` aveva le due gambe inclinate al contrario (si leggeva `∀`); emerso dai fondali Cycles del paese. | Invertiti i segni di rotazione delle gambe in `props.ts` e in `build_kit.py`; kit ricompresso e `backdrop-paese.webp` rirenderizzato. |
| Interfaccia dialogo | Il narratore aveva `name` vuoto in `CHARACTERS`, quindi l'intestazione della battuta restava senza etichetta. | `dialogueHtml` usa `tt("narrator")` ("Voce" / "Voice") per il narratore. |
| Leggibilità sala | I rulli III–IV risultavano troppo scuri in software WebGL. | Alzate esposizione, luce ambiente e key direction (`addHall`/`buildLighting`), senza cambiare le palette; verificato con screenshot di tutti i cinque rulli. |

## Iterazione 0.2.0 — pellicola rossa, reattività, HUD

| Ambito | Intervento | Esito |
|---|---|---|
| Finale segreto | Sequenza canvas `finalReel.ts`: 4 fotogrammi per *Aurora* (Pia e Fulvio, il padre di Nino, Liliana, il paese del 1968) e 3 per *Il quadro bruciato* (bruciatura con fotogramma superstite). Controlli Salta/Successivo, clic per avanzare, tasti Invio/Spazio/←→/Esc, `prefers-reduced-motion` con disegno statico e nessun flicker. | Verificata con screenshot di tutti i fotogrammi e di entrambi i finali; cue audio ninnananna/crepitio; test E2E dedicato |
| Reattività | `NodeVariant` + `resolveNode`: 10 varianti condizionate (armadio, condotto, alleanze, sala piena, stato pellicola integra/troppe giunte); 2 scelte bonus nascoste (`padreNino`, `lampadaCalda`); `rewindHint` sui 5 bivi duali; `minRewinds` nei requisiti | 5 nuovi test motore + controlli su requisiti e localizzazione delle varianti |
| HUD e diario | Striscia di pellicola con 7 fotogrammi e giunte; etichetta «Alleanze»; singolare «1 fotogramma»; avviso «troppe giunte»; toast della giunta appena aggiunta; striscia di riavvolgimento animata | Screenshot HUD e diario; controlli E2E su `aria-label` della striscia |
| Rigiocabilità | Overlay «Rulli» da titolo e schermata finale dopo il primo finale; avvio rullo con stato pulito | Test E2E: finale *Aurora* → Rulli → rullo II |
| Sala piena | circa 50 sagome di pubblico sedute nel rullo V (posto accanto a Pia vuoto), micro-movimento della testa | Screenshot rullo V; nessun conflitto con hotspot o attori |
| Difetti QA | 1) Il primo test della variante partiva da `ette1` invece di `ette2`. 2) Sfondo della sequenza finale troppo trasparente lasciava intravedere l'HUD. 3) Su mobile la striscia in HUD poteva sovrapporsi all'obiettivo. 4) Le catture QA in `reducedMotion` avanzavano da sole durante gli screenshot. | 1) Test corretto su `advanceDialogue`; 2) gradiente portato a 0.975/0.996; 3) striscia in alto a destra e obiettivo spostato a 96px sotto i 720px; 4) timer dilatati solo nello script di cattura, non nel gioco |

## Iterazione 0.3.0 — mobile, modalità lettura, accessibilità

| Ambito | Intervento | Esito |
|---|---|---|
| Mobile | Camera touch a un dito + pinch-zoom in photo mode; hint iniziale mobile; verifica layout diario/HUD/lettura su viewport 390×844 | Test E2E mobile (6 test) e screenshot modalità lettura mobile |
| Modalità lettura | Fallback automatico senza WebGL 2 e voce di menu per passare da 3D a lettura (e ritorno); riuso completo di motore, salvataggi, diario, finale e pellicola rossa | Test E2E con `getContext` WebGL forzato a `null`: elenco luoghi, dialogo `d1_borsa`, tracker 1/18, hint; screenshot |
| Luoghi e focus | Pulsante Luoghi in HUD (6 icon button), overlay con elenco hotspot, `hotspot-go`, focus restituito alla chiusura, `aria-live` per rulli/finali | Test E2E primo test aggiornato a 6 pulsanti; screenshot `places` e dialogo da luoghi |
| Anti-flicker | Voce menu «Riduci lampeggii» persistita (`aurora.flicker.v1`), `World.setCalmLights`, pellicola statica | Verifica salvataggio opzione in script QA (`flicker on`) |
| Contenuti | Epiloghi bonus in tutti i 4 finali (7 righe), tracker diario su 18 voci | Nuovi test motore (25) e controlli su requisiti/localizzazione |
| Rifiniture 0.2.0 | Pellicola a 24 fps; cartolina con auto-fit; cornice interna a 1136 px e statistiche/crediti a 1248/1274 | Postcard *Aurora* con 6 paragrafi verificata via download Playwright |
| Difetti QA | 1) Test E2E pellicola fragile: in `reducedMotion` la prima didascalia poteva già essere avanzata. 2) Prima stesura cartolina: crediti sovrapposti al bordo inferiore. 3) Hint e toast si sovrapponevano nella modalità lettura. 4) Backdrop lettura troppo scuro. | 1) Asserzione su `/Pia e Fulvio\|Pasqua 1941/`; 2) cornice e baseline riviste; 3) hint a 88 px dal basso; 4) opacità backdrop 0.48 → 0.68 |

## Iterazione 0.4.0 — texture e materiali 3D

| Ambito | Intervento | Esito |
|---|---|---|
| Pavimenti | `floor-wood/carpet/cobble` 512×512 in dettaglio + normal + roughness; tinte e ripetizioni per ambiente | Screenshot dei cinque rulli: assi in cabina, moquette in sala, ciottoli in piazza; primo passaggio con ciottoli enormi (repeat 9×6) corretto a 36×27, assi 24×20 troppo fini → 12×10 |
| Kit PBR | Nuove famiglie `metal`, `leather`, `skin`, `hair`, `velvet`; 22 immagini 256×256 nel GLB (1,52 MB compresso, +0,4 MB) | `tests/kit.test.ts` verde; screenshot personaggi/oggetti invariati nella forma, più ricchi in luce |
| Rugosità e sheen | `orm-*.webp` applicati in `kit.ts` a ottone/metalli/legni/velluto/cuoio; velluto `MeshPhysicalMaterial` con sheen (kit e procedurale) | Verifica runtime senza errori; fallback silenzioso se un ORM manca |
| Decal | 11 immagini WebP (225 kB) generate con PIL: 3 poster, bacheca, insegna, etichetta, biglietto, spartito, orologio, targhetta, macchie | Applicate su facciata, biglietteria, bacheca, armadio, proiettore, pianoforte, orologio, parete locandine, poltrona di Pia e bobina segreta; screenshot |
| Schermo vivo | `filmTexture.ts`: canvas 192×96 con grana/graffi/sfarfallio a ~12 fps, modalità `warm`/`flicker`/`final`, statica con riduzione flicker | Screenshot rulli I, III, IV, V; spioncino cabina e schermo sala |
| Rifiniture | Pozzanghere in piazza; tinte pavimento; service worker con nuovi asset; test guardia asset runtime | `npm test` 52/52, build pulita, 12 test E2E verdi |
| Difetti QA | 1) Scala ciottoli/assi/moquette da ricalibrare dopo il primo screenshot. 2) Tinta ciottoli troppo violacea e moquette troppo satura. 3) Etichetta su armadio troppo piccola per leggersi a distanza di gioco (resta leggibile da vicino e nel diario/finale). 4) Il commento «Pozzanghelle» refuso. | 1) Repeat 36×27 / 12×10 / 18×13.5; 2) tinte 0x8f98ac e 0xa44340; 3) accettato: è un dettaglio immersivo; 4) corretto |

## Iterazione 0.5.0 — tempo, audio, accessibilità e offline

| Ambito | Intervento | Esito |
|---|---|---|
| Tempo e luce | `timeline.ts` (ore per rullo, alba 05:50→06:20 in 90 s), `clockTexture.ts` (quadrante decal + lancette canvas, fallback), lancette su orologio sala/piazza, alba graduale nel rullo V, ora nel badge | Screenshot rullo II («Rullo 2 di 5 · 00:20») e rullo V; nessun errore runtime; test `timeline` |
| Mixaggio audio | Quattro slider (Generale, Musica, Ambiente, Effetti) in Impostazioni, persistenza `aurora.audio.v1`, rampe sui bus dell'`AudioEngine` | Test E2E in modalità lettura: slider → `localStorage` `{master:0.5}`; test unitari `settings` |
| Didascalie e auto-avanzamento | Elemento `#caption` `aria-live` con testi IT/EN; toggle menu persistenti (`aurora.captions.v1`, `aurora.auto.v1`); timer proporzionale al testo con pausa su overlay/photo mode/pagina nascosta | Test E2E: riavvolgimento mostra la didascalia; dialogo `d1_borsa` avanza da solo fino alla chiusura |
| Gamepad | `GamepadController` puro (stick/d-pad, zona morta 0.22, fronti di salita A/B/X/Start), integrazione nel loop, help aggiornato | Test unitari `gamepad`; verifica Playwright con pad finto: Start apre il menu |
| Pannello Impostazioni | Nuove voci e mixer; layout desktop a 3 colonne con slider su 2 colonne per restare entro l'altezza del modale | Screenshot 1280×720: mixer visibile senza scroll; il focus trap condiviso include gli `input` |
| Offline PWA | Nuovo test E2E: attende `serviceWorker.ready`, invia `warm-heavy`, verifica in `CacheStorage` kit + `floor-wood-detail` + `decal-clock-face` + `orm-metal`, va offline, ricarica e legge il GLB dalla cache | Test E2E verde, 1.2 s |
| Difetti QA | 1) Il mixer audio finiva sotto il bordo del modale a 720p. 2) Il selettore E2E del pulsante chiudi menu trovava due elementi. | 1) griglia menu a 3 colonne e mixer a 2 colonne; 2) `.first()` nel test |

## Verifiche finali

- **Typecheck + build**: `npm run build` — TypeScript pulito, build Vite in
  `dist/` con chunk separati (Three.js, world, kit, GLTFLoader, meshopt).
- **Unit test**: `npm test` — 10 file, 60 test verdi:
  - `content`: 5 test — 5 rulli, 27 scene, hotspot coerenti, ogni requisito
    del diario, delle varianti, delle scelte e degli epiloghi bonus coperto,
    ogni fotogramma con voce di diario, finali `aurora`/`bruciato`/`copia`/
    `ultimo`, 7 righe bonus, nessun segnaposto anche nelle varianti.
  - `engine`: 25 test — avvio e fatti, blocchi e `retryable`, fotogrammi
    preservati e flag ripristinati al riavvolgimento, alleanza persa/selezionata
    nei bivi duali, completamento rulli, percorso completo al finale segreto
    con 3 giunte, degradazione a «Il quadro bruciato» senza requisiti o con 5
    giunte, finali diretti, hotspot disponibili, varianti condizionate
    (armadio, Liliana, alleanze, sala piena, pellicola integra/troppe giunte),
    `minRewinds`, scelte bonus nascoste, `rewindHint` sui bivi duali,
    `endingEpilogue` con righe bonus e `missingJournal` (18 voci, esclusa
    `j-final`).
  - `i18n`: 2 test — chiavi IT/EN allineate (280 chiavi), segnaposto coerenti,
    ogni campo localizzato di rulli, hotspot, scene, personaggi, diario,
    finali, epiloghi bonus e varianti.
  - `reel`: 3 test — 4 fotogrammi *Aurora* / 3 *bruciato*, didascalie distinte
    e localizzate, tag e controlli presenti in entrambe le lingue.
  - `save`: validazione stretta dello stato (`chapter` 1–5, `rewinds >= 0`,
    `finalChoice` tra `ultimo`/`copia`/`proietta`), round-trip JSON,
    interpolazione stringhe.
  - `quality`: 7 test — rilevamento iPhone/iPadOS/Android, tier alti/medi/bassi,
    override manuale, forzatura low su WebGL software, budget pixel ratio.
  - `save`: 4 test — validazione stretta, round-trip, chiavi e interpolazione.
  - `settings`: 2 test — normalizzazione volumi 0..1, round-trip di volumi,
    didascalie e avanzamento automatico su `localStorage`.
  - `timeline`: 3 test — ore per rullo, formattazione/normalizzazione intorno
    alla mezzanotte, avanzamento dell'alba solo nel rullo finale.
  - `gamepad`: 3 test — stick/d-pad con zona morta, fronti di salita dei
    pulsanti, gamepad disconnessi ignorati.
  - `kit`: 6 test — 47 nodi esatti (21 prop + 20 parti personaggi + 6 lettere),
    materiali ritintabili, `COLOR_0` e `TEXCOORD_0` su ogni primitiva,
    texture PBR (11 famiglie × dettaglio + normal), baseColorFactor +
    baseColorTexture + normalTexture sui materiali ritintabili, presenza dei
    24 file runtime `floor-*`, `orm-*` e `decal-*`.
- **E2E Playwright** (`npm run test:e2e`): 16 test (8 su `chromium` desktop, 8 su `mobile-chromium` con emulazione iPhone 13), eseguiti con `--workers=1`: localizzazione titolo/documento e focus trap, kit Blender caricato, fallback procedurale senza kit, cicli del profilo grafico con persistenza `aurora.graphics.v1`, `prefers-reduced-motion`, recupero del mondo 3D dopo perdita del contesto WebGL, flusso pellicola rossa → finale *Aurora* → Rulli → rullo II, striscia HUD e variante «pellicola integra», modalità lettura senza WebGL (luoghi, dialogo, diario 1/18, hint), mixer audio/didascalie/avanzamento automatico in modalità lettura, ricarica offline dal service worker con kit, pavimenti, decal e ORM in cache.
- **Versioning portfolio**: `node scripts/versioning/validate-versions.js` —
  0 errori; `data/catalog.json` e `assets/js/catalog-data.js` aggiornati con
  la voce `aurora-ultima-pellicola` (alpha, 0.5.0, 2026-12-21).

## Scelte visive e compromessi

- Ambienti come diorami a tre pareti (fondo + lati, lato camera aperto) per
  una camera libera in terza persona senza tagli di muri.
- La pioggia del rullo IV cade fuori dal vano laterale della sala: la scena è
  interna, il temporale resta visibile e il particellare non attraversa il
  soffitto.
- Sul finale il fascio del proiettore è un cono additivo con polvere in
  movimento; su mobile le particelle scalano col profilo qualità.
- Il piano del proiettore e le luci emissive usano materiali clonati dai
  prop: il flicker è per-istanza e non tocca il template GLB condiviso.
- Il volume del kit (`~3.2 MB` grezzo, `1.12 MB` compresso) e i fondali WebP
  (`~210 kB` totali) restano leggeri per l'offline; il service worker li
  scalda dopo il primo idle.
