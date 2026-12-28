# L'INVENTARIO DELLA LUNA

<!-- versioning:start -->
**Versione:** `1.6.0`<br>
**Stato:** Final cut<br>
**Ultimo aggiornamento:** 2026-12-27

## Stato del progetto

Il film è completo e pubblicabile: sceneggiatura, modelli Blender, effetti speciali, colonna sonora, sottotitoli, test e smoke test sono chiusi. L'edizione **1.1.0** ha portato modelli 3D rifiniti e il pacchetto grafico arricchito (FXAA, ombre morbide, ombre di contatto, cieli con nebulose e dithering). L'edizione **1.2.0** ha aggiunto nuovi elementi Blender in tutti i diorami (orrery, osservatorio, civette guardiane, Guardiano del Porto, ruota panoramica, mulino a vento e altro). L'edizione **1.3.0** è una passata di rifinitura ravvicinata su **personaggi e props**: dita articolate per tutte le mani, dettagli di volti e armature, crinali e costellazioni bioluminescenti sul Dimenticatore, bisacce e staffe per l'Ippogrifo, finimenti per il cavallo-cometa, ornamenti su Carro di Elia, giostra, barca-scaffale, ampolla, barattolo, lanterna e oggetti del coro. L'edizione **1.4.0** è una revisione di **regia**: copione con voci distinte e meno spiegazioni, volti che recitano (palpebre, sguardi, bocca), montaggio dentro le scene con campo e controcampo (150 inquadrature), luce motivata per ogni luogo con luce dedicata ai volti, foley e mix con le voci in primo piano, tempi delle voci tarati sulla voce di sistema. L'edizione **1.5.0** rifà i **modelli** e la loro **resa**: volti, mani, barbe, mantelli e animali scolpiti in superfici continue, barca, carro e giostra ricostruiti, alberi con foglie, materiali con trama e riflessi, ombre di contatto incise nei modelli. Nella stessa data main ha pubblicato un'altra **1.4.0** su un ramo parallelo (offline, inglese, dietro le quinte): l'edizione **1.6.0** unisce le due linee, cioè copione, regia, modelli e fluidità della 1.5.1 con PWA offline, caricamento per atto, interfaccia e sottotitoli inglesi (ritradotti sul copione rivisto), galleria, visualizzatore dei modelli e colonna sonora.

## Versione corrente

`1.6.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Il viaggio di Astolfo sulla Luna in sei atti (e un ritorno).**

Cortometraggio animato 3D originale di **14 minuti e 6 secondi**, con **57 scene e 150 inquadrature**, **218 sottotitoli** in italiano, **32 modelli GLB creati in Blender 5.3**, effetti speciali in tempo reale, colonna sonora procedurale e un finale che sposta il senso di tutta la storia.

> Astolfo, il paladino che ha perso il senno e non è mai andato a cercarlo, sale sulla Luna per recuperare la sanità di Orlando. Ma lassù scopre che il senno di Orlando non è perduto: è stato **speso tutto**. E che l'unico modo per riportarlo a casa è inventarne di nuovo.

---

## Offline, inglese e dietro le quinte (dalla 1.4.0 di main)

- **Modelli GLB compressi e caricati per atto**: i 32 GLB scolpiti della 1.5 passano da 29,7 MB a 15,7 MB con `EXT_meshopt_compression` senza perdite (`npm run compress`, decodifica `MeshoptDecoder` in `ModelLoader`); la 1.4.0 di main li comprimeva con glTF-Transform, da 14,55 a 6,00 MB. Il menu carica solo l'Archivio lunare; ogni atto porta i propri modelli con barra di avanzamento, il successivo viene precaricato in background e gli stage vengono costruiti solo quando servono.
- **PWA installabile e offline**: manifest con icone 192/512/maskable, screenshot reali e shortcut; service worker generato in build (`vite.config.ts`) con precache della shell, navigazione offline e cache runtime per GLB e still. Dopo la prima visione il film si guarda senza rete.
- **Bilingue IT/EN**: 218 sottotitoli inglesi completi (`captions.en.json` + `captions.en.srt`), interfaccia, menu, pannelli, toast e messaggi accessibili tradotti (`src/i18n.ts`), voci sintetiche con lingua coerente, copione bilingue. Switch lingua da menu o impostazioni, persistito.
- **Social e condivisione**: poster Open Graph 1200×630 (`og-poster.jpg`), meta OG/Twitter e JSON-LD `Movie`, pulsante Condividi (Web Share API con fallback appunti), download poster, 8 still WebP in galleria.
- **Dietro le quinte**: pannello con Galleria, viewer 3D interattivo dei 32 modelli (meshopt, drag/zoom, solo quando visibile) e Colonna sonora (estratto di 22 secondi per atto sintetizzato dal vivo).
- **Accessibilità e comfort**: Wake Lock durante la proiezione, impostazione «Riduci effetti visivi», avviso fotosensibilità, suggerimento di rotazione in portrait, doppio tap ±5 secondi, ruoli `dialog`/`aria-modal` su pannelli e end card, ducking di musica e ambiente quando parla la voce sintetica, pannello Atti e end card con crediti e link agli altri film del portfolio.

## Caratteristiche

- **Storia e testi originali** liberamente ispirati al viaggio di Astolfo sulla Luna (*Orlando furioso*, canto XXXIV): la Luna come magazzino di tutto ciò che la Terra perde, il Fiume delle Cose Perse, l'Archivio di Madama Indice, il Mare dell'Oblio, il Carnevale dei Perduti, la bottiglia vuota del senno di Orlando.
- **Solo la base di visualizzazione e sottotitoli** deriva da `games/l-ultimo-bagno`: player, timeline deterministica, camera director, gestione qualità, HUD, impostazioni, modalità cinema, persistenza del progresso, `SubtitleManager`, compilatore sceneggiatura → sottotitoli e export SRT. Trama, personaggi, dialoghi, monologhi, ambienti, modelli, animazioni, effetti, audio, UI skin, icone e documenti sono nuovi.
- **Grafica autorata in Blender 5.3** (`blender/*.py`): 9 personaggi e creature (Astolfo, Messer Giovanni, Madama Indice, Orlando, il Pastore, il Gran Dimenticatore, l'Ippogrifo, il cavallo-cometa, la rondine), 17 props (Carro di Elia, ampolla, barattolo del senno, lanterna, scaffali, giostra, barca, oggetti persi, pesce-luna, falena) e 6 diorami (valle, cielo del carro, archivio lunare, porto dell'Oblio, carnevale, alba). Export in GLB, caricati con `GLTFLoader`.
- **Effetti speciali in Three.js**: post-processing (bloom selettivo, vignettatura, grana, aberrazione cromatica, color grading per atto), tempesta di lettere istanziata, Fiume delle Cose Perse lungo spline, Mare dell'Oblio con shader dedicato (onde, correnti bioluminescenti, foschia), cielo procedurale, pianeta Terra, luce del faro con fasci volumetrici, lucciole, falene-etichetta, coriandoli, rondini che nascono dalle lettere, lacrima del Dimenticatore.
- **Audio originale** interamente sintetizzato con Web Audio API: tema di Astolfo, minuetto meccanico dell'inventario, nenia del mare, canto del Dimenticatore, valzer del carnevale, alba modale; 40 effetti sonori; voci sintetiche italiane con timbri distinti per i sette speaker.
- **Sottotitoli** cinematografici con colore e stile per personaggio, due righe, dimensione regolabile, attivabili/disattivabili, download `.srt`.

---

## Avvio

Requisiti: Node.js 20.19+ (testato con Node 25), npm, browser moderno con WebGL. Per rigenerare la grafica: Blender 5.3 (percorso rilevato automaticamente o `BLENDER_PATH`).

```bash
npm install
npm run dev
```

Aprire l'indirizzo mostrato da Vite (in genere `http://localhost:5173/`).

### Build di produzione

```bash
npm run build
npm run preview
```

La build è statica: `dist/` può essere servita da qualsiasi server HTTP (aprire `index.html` con `file://` non è consigliato perché i moduli ES e i GLB richiedono HTTP). La build genera anche `dist/sw.js` e include `manifest.webmanifest`, icone, still, poster e modelli GLB compressi: la PWA è installabile e, dopo la prima visione, guardabile offline. I modelli sono caricati per atto (Atto I in background dal menu, il successivo precaricato durante la proiezione).

### Test e verifiche

```bash
npm run typecheck   # TypeScript
npm test            # 43 test Vitest (timeline, captions IT/EN, SRT, storage, asset, i18n)
npm run build       # captions + typecheck + bundle Vite + service worker PWA
npm run smoke       # 36 verifiche end-to-end in Chrome headless (richiede build)
npm run shots       # sweep visivo: uno screenshot per inquadratura (richiede build)
npm run blender     # rigenera tutti i GLB con Blender 5.3 e li comprime
npm run compress    # comprime i GLB non ancora compressi (meshopt, senza perdite)
npm run docs        # rigenera docs/screenplay.md e docs/storyboard.md
npm run captions    # rigenera captions.it.json e public/assets/captions.it.srt
```

`npm run smoke` richiede Google Chrome (rilevato automaticamente; impostare `CHROME_PATH` se necessario) e salva gli screenshot in `tests/artifacts/`. `npm run shots` accetta `-- --times=10,300,780` per catturare istanti specifici o `-- --all` per tutte le inquadrature.

---

## Come si guarda

1. Menu → **Guarda il film** (o **Riprendi** se esiste un progresso salvato).
2. Durante la proiezione i controlli sono in basso; in modalità cinema si nascondono dopo 2,6 secondi di inattività.
3. Impostazioni: qualità grafica (automatica/alta/bassa), dimensione sottotitoli, sottotitoli on/off, voci sintetiche on/off, modalità cinema, download `.srt`, ritorno al menu.

### Comandi da tastiera

| Tasto | Azione |
|---|---|
| Spazio | Play / Pausa |
| ← / → | Indietro / avanti di 5 secondi (Shift: 1 secondo) |
| ↑ / ↓ | Volume |
| M | Muto |
| C | Sottotitoli |
| V | Voci sintetiche |
| F | Schermo intero |
| R | Ricomincia |
| Esc | Chiude impostazioni / esce dalla modalità cinema |

---

## Il film

| Atto | Titolo | Ambiente | Durata | Battute |
|---|---|---|---|---|
| I | Il paese dove si perde il senno | La valle di Orlando | 2:40 | 39 |
| II | Il carro di fuoco | Il cielo del carro | 1:45 | 27 |
| III | L'inventario della Luna | L'archivio lunare | 2:43 | 44 |
| IV | Il mare dell'Oblio | Porto e Mare dell'Oblio | 2:25 | 42 |
| V | Il carnevale dei perduti | Il carnevale | 2:26 | 37 |
| VI | Il ritorno e il vaso aperto | L'alba del ritorno | 2:08 | 29 |

**Sinossi.** Nella valle di Orlando, il paladino impazzito d'amore ha scritto il nome di Angelica su ogni cosa e la sua follia è una tempesta di lettere. Astolfo, che il senno l'ha lasciato su un muretto a nove anni e non è mai tornato a prenderlo, decide di andare a riprendere quello dell'amico dove finisce tutto ciò che si perde. Il Carro di Elia, guidato da Messer Giovanni, lo porta sulla Luna: un archivio sterminato di cose perse, catalogate da Madama Indice, sei braccia e una testa a mezzaluna. Il senno di Orlando è allo Scaffale 34, ripiano 7, ampolla 3, nel Reparto Mare, che l'archivio stesso ha perso. Indice gli offre anche il suo, mai aperto: Astolfo lo lascia lì. In barca sul Mare dell'Oblio incontra il Gran Dimenticatore, una balena che ha mangiato tutti i nomi, perfino il proprio, e gliene regala uno: Lume. Poi trova l'ampolla: **vuota**. «Esaurito». Orlando non ha perso il senno: l'ha speso, fino all'ultima goccia. Astolfo decide di inventarne di nuovo: una lacrima di Lume, polvere di Luna, una risata presa al volo, un po' di fiato matto. Al Carnevale dei Perduti paga Madama Indice con una canzone e le lascia il proprio senno intatto. Torna all'alba e non "cura" l'amico con il passato: gli porge qualcosa di nuovo. Orlando annusa: «Pane caldo. E una risata.» — «Sei ancora matto?» — «Sempre.» — «Meno male.»

**Tema.** Il senno non è una bottiglia né un archivio: è il mare in cui ci si butta, è relazione, dono, immaginazione. La civiltà che conserva tutto non capisce nulla finché non sceglie cosa donare. Astolfo è il "pazzo buono": la sua follia è generosità e capacità di vedere possibilità dove gli altri vedono scaffali.

Testi completi: [docs/screenplay.md](./docs/screenplay.md) · shot list: [docs/storyboard.md](./docs/storyboard.md) · revisione del copione 1.4: [docs/script-revision-1.4.md](./docs/script-revision-1.4.md).

---

## Struttura del progetto

```text
l-inventario-della-luna/
  index.html                 # shell del player, menu, HUD, sottotitoli, pannelli
  package.json / vite / tsconfig / vitest
  metadata.json              # metadati portfolio/versioning
  blender/
    common.py                # libreria bmesh/materiali/export GLB
    build_characters.py      # 9 GLB personaggi e creature
    build_props.py           # 17 GLB props
    build_environments.py    # 6 GLB diorami
  public/assets/
    captions.it.srt          # generato
    models/*.glb             # generati da Blender
  scripts/
    export-captions.ts       # screenplay → captions.it.json + SRT
    build-blender.mjs        # rigenera i GLB con Blender
    compress-models.mjs      # compressione meshopt dei GLB
    generate-docs.ts         # docs/screenplay.md + storyboard.md
    smoke.ts                 # QA end-to-end Chrome headless
    shot-sweep.ts            # screenshot per ogni inquadratura
  src/
    main.ts
    data/                    # screenplay.json, camera-cues.json, types, roster, compilatore
    animation/               # Timeline, DialogueController
    audio/                   # AudioManager, Music, Sfx, Synth, VoiceSynth
    characters/              # StageActor, BlenderActor (rig procedurali), CharacterAnimator
    environments/            # BaseEnvironment, Valley, Ascent, Archive, Shore, Sea, Carnival, Dawn, stage helpers
    scene/                   # FilmController, SceneManager, CameraDirector, PostFX, ModelLoader, QualityManager
    subtitles/               # SubtitleManager, srt.ts, captions.it.json (generato)
    ui/                      # MainMenu, PlayerControls, SettingsPanel, EndCard
    utils/                   # math, storage, textures
    vfx/                     # effects, LetterStorm, LostRiver, OblivionSea
    styles/main.css
  tests/                     # Vitest + artifacts degli screenshot
  docs/                      # screenplay, storyboard, art-direction, sound-design, qa
```

### Architettura in breve

- **Data-driven**: `src/data/screenplay.json` definisce atti, beat, dialoghi, azioni, suoni; `camera-cues.json` definisce le inquadrature (posizioni fisse, mark, o relativi a un personaggio). `compileScreenplay.ts` calcola timestamp assoluti, sottotitoli, stage e title card; `Timeline` interroga il film compilato per qualunque istante.
- **Deterministico**: ogni effetto (lettere, fiume, mare, lucciole, coriandoli, rondini) è funzione del tempo; pausa, seek, ripresa e velocità ricostruiscono lo stesso fotogramma.
- **Visualizzazione**: `FilmController` orchestra `SceneManager`, `CameraDirector`, `CharacterAnimator`, `PostFX`, sottotitoli, audio e UI. `SceneManager` costruisce uno stage per ogni coppia atto/ambiente e attiva solo quello corrente.
- **Personaggi**: i GLB di Blender contengono pivot nominati (`*_ArmL`, `*_Head`, `*_Cape`, `*_WingL`, …); `BlenderActor` applica pose e gesti procedurali (camminata, volo, remata, canto, danza, battesimo, ecc.) e `CharacterAnimator` risolve le azioni della sceneggiatura.
- **Camera**: `CameraDirector` interpola posizione/target/FOV con easing, shake e respiro; supporta bersagli relativi a un attore, calcolati dopo l'aggiornamento ambiente per una composizione esatta anche in seek.
- **Post-processing**: `PostFX` usa `EffectComposer` (RenderPass, UnrealBloomPass, ShaderPass di grading, OutputPass) con un mood per atto; la qualità bassa azzera bloom e aberrazione.
- **Audio**: `AudioManager` programma a finestra musiche e SFX sugli eventi della timeline, gestisce ambienze a layer e voci via Web Speech API; `VoiceSynth` salta il coro (affidato a musica e folla).

### Come modificare il film

- **Testi/tempi**: modificare `src/data/screenplay.json`, poi `npm run captions` (o `npm run dev`/`build`). Il compilatore ricalcola durata, sottotitoli e title card. Validazione: durata tra 480 e 900 secondi, sottotitoli non sovrapposti, telecamere esistenti, personaggi presenti nel roster dell'ambiente.
- **Inquadrature**: aggiungere/modificare shot in `src/data/camera-cues.json` (`position`, `positionTo`, `target`, `targetTo`, `fov`, `ease`, `shake`, riferimenti a mark o `{character, offset}`).
- **Personaggi**: modificare `blender/build_characters.py` e rigenerare con `npm run blender`; le azioni disponibili sono in `src/data/types.ts` (`ACTIONS`) e le pose in `characters/BlenderActor.ts`.
- **Ambienti**: ogni classe in `src/environments/` costruisce diorama, luci, cielo, VFX, mark e attori; `update(time)` anima gli elementi. Le coordinate dei mark sono le stesse usate dagli script Blender.
- **Audio**: `Music.ts` genera la partitura per atto; `Sfx.ts` sintetizza i 40 effetti; `VoiceSynth.ts` definisce i timbri.

---

## Qualità, accessibilità, compatibilità

- WebGLRenderer con tone mapping ACES, sRGB, ombre PCF; qualità automatica su dispositivi modesti/touch, forzabile alta/bassa.
- Geometrie e materiali condivisi tra cloni; istancing per lettere, coriandoli, stelle e pavimentazioni; luci puntiformi limitate.
- Sottotitoli in `aria-live`, controlli con etichette e focus visibile, scorciatoie da tastiera, pausa automatica quando la scheda perde il focus.
- Progresso e impostazioni persistiti in `localStorage`; nessuna richiesta di rete oltre agli asset locali.
- Pause, seek, cambio velocità, restart e ripresa sono deterministici.
- Voci sintetiche: disponibilità e timbro dipendono dal sistema; i sottotitoli sono sempre la fonte di verità.

---

## Originalità e licenze

- Soggetto, sceneggiatura, dialoghi, monologhi, personaggi, ambienti, modelli 3D, effetti, musica, suoni, UI e documentazione sono originali. Il viaggio di Astolfo sulla Luna è liberamente ispirato a Ludovico Ariosto (*Orlando furioso*, canto XXXIV), opera di pubblico dominio.
- La base tecnica di visualizzazione e sottotitoli deriva da `games/l-ultimo-bagno` dello stesso portfolio.
- Tre.js (MIT) e Vite/TypeScript/Vitest/Playwright (licenze aperte). Nessun asset audio, texture, font o immagine protetta è incluso.
- Le voci sono fornite dal sistema/browser tramite Web Speech API e non vengono distribuite col progetto.
- Dettagli in [docs/art-direction.md](./docs/art-direction.md), [docs/sound-design.md](./docs/sound-design.md), [docs/qa.md](./docs/qa.md).

