# L'INVENTARIO DELLA LUNA

<!-- versioning:start -->
**Versione:** `1.4.0`<br>
**Stato:** Final cut<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Il film Ã¨ completo e pubblicabile: sceneggiatura, modelli Blender, effetti speciali, colonna sonora, sottotitoli IT/EN, test e smoke test sono chiusi. L'edizione **1.3.0** ha rifinito personaggi e props in Blender; l'edizione **1.4.0** porta il film **offline come PWA installabile**, modelli GLB compressi meshopt e caricati per atto, interfaccia bilingue IT/EN, galleria e dietro le quinte, condivisione e accessibilitÃ  estesa.

## Versione corrente

`1.4.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Il viaggio di Astolfo sulla Luna in sei atti (e un ritorno).**

Cortometraggio animato 3D originale di **13 minuti e 37 secondi**, con **57 inquadrature**, **218 sottotitoli** in italiano, **32 modelli GLB creati in Blender 5.3**, effetti speciali in tempo reale, colonna sonora procedurale e un finale che sposta il senso di tutta la storia.

> Astolfo, il paladino che ha perso il senno e non Ã¨ mai andato a cercarlo, sale sulla Luna per recuperare la sanitÃ  di Orlando. Ma lassÃ¹ scopre che il senno di Orlando non Ã¨ perduto: Ã¨ stato **speso tutto**. E che l'unico modo per riportarlo a casa Ã¨ inventarne di nuovo.

---

## Vetta 1.4.0 â€” PWA offline, EN e dietro le quinte

- **Modelli GLB compressi e caricati per atto**: i 32 GLB passano da 14,55 MB a 6,00 MB (âˆ’59%) grazie a weld + quantize + `EXT_meshopt_compression` (`npm run optimize:models`, decodifica `MeshoptDecoder` in `ModelLoader`). Il menu carica solo l'Archivio lunare; ogni atto porta i propri modelli con barra di avanzamento, il successivo viene precaricato in background e gli stage vengono costruiti solo quando servono.
- **PWA installabile e offline**: manifest con icone 192/512/maskable, screenshot reali e shortcut; service worker generato in build (`vite.config.ts`) con precache della shell, navigazione offline e cache runtime per GLB e still. Dopo la prima visione il film si guarda senza rete.
- **Bilingue IT/EN**: 218 sottotitoli inglesi completi (`captions.en.json` + `captions.en.srt`), interfaccia, menu, pannelli, toast e messaggi accessibili tradotti (`src/i18n.ts`), voci sintetiche con lingua coerente, copione bilingue. Switch lingua da menu o impostazioni, persistito.
- **Social e condivisione**: poster Open Graph 1200Ã—630 (`og-poster.jpg`), meta OG/Twitter e JSON-LD `Movie`, pulsante Condividi (Web Share API con fallback appunti), download poster, 8 still WebP in galleria.
- **Dietro le quinte**: pannello con Galleria, viewer 3D interattivo dei 32 modelli (meshopt, drag/zoom, solo quando visibile) e Colonna sonora (estratto di 22 secondi per atto sintetizzato dal vivo).
- **AccessibilitÃ  e comfort**: Wake Lock durante la proiezione, impostazione Â«Riduci effetti visiviÂ», avviso fotosensibilitÃ , suggerimento di rotazione in portrait, doppio tap Â±5 secondi, ruoli `dialog`/`aria-modal` su pannelli e end card, ducking di musica e ambiente quando parla la voce sintetica, pannello Atti e end card con crediti e link agli altri film del portfolio.

## Caratteristiche

- **Storia e testi originali** liberamente ispirati al viaggio di Astolfo sulla Luna (*Orlando furioso*, canto XXXIV): la Luna come magazzino di tutto ciÃ² che la Terra perde, il Fiume delle Cose Perse, l'Archivio di Madama Indice, il Mare dell'Oblio, il Carnevale dei Perduti, la bottiglia vuota del senno di Orlando.
- **Solo la base di visualizzazione e sottotitoli** deriva da `games/l-ultimo-bagno`: player, timeline deterministica, camera director, gestione qualitÃ , HUD, impostazioni, modalitÃ  cinema, persistenza del progresso, `SubtitleManager`, compilatore sceneggiatura â†’ sottotitoli e export SRT. Trama, personaggi, dialoghi, monologhi, ambienti, modelli, animazioni, effetti, audio, UI skin, icone e documenti sono nuovi.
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

La build Ã¨ statica: `dist/` puÃ² essere servita da qualsiasi server HTTP (aprire `index.html` con `file://` non Ã¨ consigliato perchÃ© i moduli ES e i GLB richiedono HTTP). La build genera anche `dist/sw.js` e include `manifest.webmanifest`, icone, still, poster e modelli GLB compressi: la PWA Ã¨ installabile e, dopo la prima visione, guardabile offline. I modelli sono caricati per atto (Atto I in background dal menu, il successivo precaricato durante la proiezione).

### Test e verifiche

```bash
npm run typecheck   # TypeScript
npm test            # 36 test Vitest (timeline, captions IT/EN, SRT, storage, asset, i18n)
npm run build       # captions + typecheck + bundle Vite + service worker PWA
npm run optimize:models  # weld + quantize + meshopt sui 32 GLB (dopo il rebuild Blender)
npm run smoke       # 36 verifiche end-to-end in Chrome headless (richiede build)
npm run shots       # sweep visivo: uno screenshot per inquadratura (richiede build)
npm run blender     # rigenera tutti i GLB con Blender 5.3
npm run docs        # rigenera docs/screenplay.md e docs/storyboard.md
npm run captions    # rigenera captions.it.json e public/assets/captions.it.srt
```

`npm run smoke` richiede Google Chrome (rilevato automaticamente; impostare `CHROME_PATH` se necessario) e salva gli screenshot in `tests/artifacts/`. `npm run shots` accetta `-- --times=10,300,780` per catturare istanti specifici o `-- --all` per tutte le inquadrature.

---

## Come si guarda

1. Menu â†’ **Guarda il film** (o **Riprendi** se esiste un progresso salvato).
2. Durante la proiezione i controlli sono in basso; in modalitÃ  cinema si nascondono dopo 2,6 secondi di inattivitÃ .
3. Impostazioni: qualitÃ  grafica (automatica/alta/bassa), dimensione sottotitoli, sottotitoli on/off, voci sintetiche on/off, modalitÃ  cinema, download `.srt`, ritorno al menu.

### Comandi da tastiera

| Tasto | Azione |
|---|---|
| Spazio | Play / Pausa |
| â† / â†’ | Indietro / avanti di 5 secondi (Shift: 1 secondo) |
| â†‘ / â†“ | Volume |
| M | Muto |
| C | Sottotitoli |
| V | Voci sintetiche |
| F | Schermo intero |
| R | Ricomincia |
| Esc | Chiude impostazioni / esce dalla modalitÃ  cinema |

---

## Il film

| Atto | Titolo | Ambiente | Durata | Battute |
|---|---|---|---|---|
| I | Il paese dove si perde il senno | La valle di Orlando | 2:39 | 39 |
| II | Il carro di fuoco | Il cielo del carro | 1:38 | 27 |
| III | L'inventario della Luna | L'archivio lunare | 2:31 | 44 |
| IV | Il mare dell'Oblio | Porto e Mare dell'Oblio | 2:08 | 42 |
| V | Il carnevale dei perduti | Il carnevale | 2:25 | 37 |
| VI | Il ritorno e il vaso aperto | L'alba del ritorno | 2:16 | 29 |

**Sinossi.** Nella valle di Orlando, il paladino impazzito d'amore ha scritto il nome di Angelica su ogni cosa e la sua follia Ã¨ una tempesta di lettere. Astolfo, che il senno l'ha perso bambino e non se n'Ã¨ mai pentito, decide di andare a riprenderlo dove finisce tutto ciÃ² che si perde. Il Carro di Elia, guidato da Messer Giovanni, lo porta sulla Luna: un archivio sterminato di cose perse, catalogate da Madama Indice, sei braccia e una testa a mezzaluna. Il senno di Orlando Ã¨ allo Scaffale 34, Canto XXXIV, bottiglia 7 â€” ma nel Reparto Mare, che sta affondando. Per attraversare il Mare dell'Oblio Astolfo paga con una canzone, incontra il Gran Dimenticatore (una balena-manta che ha ingoiato tutti i nomi, perfino il proprio) e lo battezza Dimenticone, con affetto. Poi trova la bottiglia: **vuota**. Â«EsauritoÂ». Orlando non ha perso il senno: l'ha speso, fino all'ultima goccia. Astolfo decide di inventarne di nuovo: una lacrima del Dimenticatore, polvere di Luna, una risata rubata al carnevale, un po' di fiato pazzo. Torna all'alba, non "cura" l'amico con il passato ma gli porge qualcosa di nuovo. Orlando annusa: Â«Pane caldo. E una risata.Â» â€” Â«Sei ancora matto?Â» â€” Â«Sempre.Â» â€” Â«Meno male.Â»

**Tema.** Il senno non Ã¨ una bottiglia nÃ© un archivio: Ã¨ il mare in cui ci si butta, Ã¨ relazione, dono, immaginazione. La civiltÃ  che conserva tutto non capisce nulla finchÃ© non sceglie cosa donare. Astolfo Ã¨ il "pazzo buono": la sua follia Ã¨ generositÃ  e capacitÃ  di vedere possibilitÃ  dove gli altri vedono scaffali.

Testi completi: [docs/screenplay.md](./docs/screenplay.md) Â· inquadrature: [docs/storyboard.md](./docs/storyboard.md).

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
    export-captions.ts       # screenplay â†’ captions.it.json + SRT
    build-blender.mjs        # rigenera i GLB con Blender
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
- **Deterministico**: ogni effetto (lettere, fiume, mare, lucciole, coriandoli, rondini) Ã¨ funzione del tempo; pausa, seek, ripresa e velocitÃ  ricostruiscono lo stesso fotogramma.
- **Visualizzazione**: `FilmController` orchestra `SceneManager`, `CameraDirector`, `CharacterAnimator`, `PostFX`, sottotitoli, audio e UI. `SceneManager` costruisce uno stage per ogni coppia atto/ambiente e attiva solo quello corrente.
- **Personaggi**: i GLB di Blender contengono pivot nominati (`*_ArmL`, `*_Head`, `*_Cape`, `*_WingL`, â€¦); `BlenderActor` applica pose e gesti procedurali (camminata, volo, remata, canto, danza, battesimo, ecc.) e `CharacterAnimator` risolve le azioni della sceneggiatura.
- **Camera**: `CameraDirector` interpola posizione/target/FOV con easing, shake e respiro; supporta bersagli relativi a un attore, calcolati dopo l'aggiornamento ambiente per una composizione esatta anche in seek.
- **Post-processing**: `PostFX` usa `EffectComposer` (RenderPass, UnrealBloomPass, ShaderPass di grading, OutputPass) con un mood per atto; la qualitÃ  bassa azzera bloom e aberrazione.
- **Audio**: `AudioManager` programma a finestra musiche e SFX sugli eventi della timeline, gestisce ambienze a layer e voci via Web Speech API; `VoiceSynth` salta il coro (affidato a musica e folla).

### Come modificare il film

- **Testi/tempi**: modificare `src/data/screenplay.json`, poi `npm run captions` (o `npm run dev`/`build`). Il compilatore ricalcola durata, sottotitoli e title card. Validazione: durata tra 480 e 900 secondi, sottotitoli non sovrapposti, telecamere esistenti, personaggi presenti nel roster dell'ambiente.
- **Inquadrature**: aggiungere/modificare shot in `src/data/camera-cues.json` (`position`, `positionTo`, `target`, `targetTo`, `fov`, `ease`, `shake`, riferimenti a mark o `{character, offset}`).
- **Personaggi**: modificare `blender/build_characters.py` e rigenerare con `npm run blender`; le azioni disponibili sono in `src/data/types.ts` (`ACTIONS`) e le pose in `characters/BlenderActor.ts`.
- **Ambienti**: ogni classe in `src/environments/` costruisce diorama, luci, cielo, VFX, mark e attori; `update(time)` anima gli elementi. Le coordinate dei mark sono le stesse usate dagli script Blender.
- **Audio**: `Music.ts` genera la partitura per atto; `Sfx.ts` sintetizza i 40 effetti; `VoiceSynth.ts` definisce i timbri.

---

## QualitÃ , accessibilitÃ , compatibilitÃ 

- WebGLRenderer con tone mapping ACES, sRGB, ombre PCF; qualitÃ  automatica su dispositivi modesti/touch, forzabile alta/bassa.
- Geometrie e materiali condivisi tra cloni; istancing per lettere, coriandoli, stelle e pavimentazioni; luci puntiformi limitate.
- Sottotitoli in `aria-live`, controlli con etichette e focus visibile, scorciatoie da tastiera, pausa automatica quando la scheda perde il focus.
- Progresso e impostazioni persistiti in `localStorage`; nessuna richiesta di rete oltre agli asset locali.
- Pause, seek, cambio velocitÃ , restart e ripresa sono deterministici.
- Voci sintetiche: disponibilitÃ  e timbro dipendono dal sistema; i sottotitoli sono sempre la fonte di veritÃ .

---

## OriginalitÃ  e licenze

- Soggetto, sceneggiatura, dialoghi, monologhi, personaggi, ambienti, modelli 3D, effetti, musica, suoni, UI e documentazione sono originali. Il viaggio di Astolfo sulla Luna Ã¨ liberamente ispirato a Ludovico Ariosto (*Orlando furioso*, canto XXXIV), opera di pubblico dominio.
- La base tecnica di visualizzazione e sottotitoli deriva da `games/l-ultimo-bagno` dello stesso portfolio.
- Tre.js (MIT) e Vite/TypeScript/Vitest/Playwright (licenze aperte). Nessun asset audio, texture, font o immagine protetta Ã¨ incluso.
- Le voci sono fornite dal sistema/browser tramite Web Speech API e non vengono distribuite col progetto.
- Dettagli in [docs/art-direction.md](./docs/art-direction.md), [docs/sound-design.md](./docs/sound-design.md), [docs/qa.md](./docs/qa.md).

