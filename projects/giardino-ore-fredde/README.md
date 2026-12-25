# IL GIARDINO DELLE ORE FREDDE

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0` — Prima pubblicazione: Colle delle Ore Fredde, cinque episodi, cinque semi, kit Blender, fondali Cycles, edizione manga a inchiostro, PWA offline IT/EN.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

*Dove finisce il calore, comincia la cura* — avventura narrativa sul **Colle delle Ore Fredde**, giocabile in **3D low-poly** oppure nella **edizione manga 2D** in bianco e nero (inchiostro e screentone), con la stessa storia e gli stessi salvataggi.

Nella torna sul colle per una stagione, con un quaderno e troppi semi da ricordare, per riaprire la serra. Attorno a lei: Sami, apicoltore a cui non sono tornate le api; Rosa, che apparecchia sempre per due; Mira, che annota l'ora esatta in cui la luce diventa blu; Teo, che guida l'unica funicolare del colle e ha una lettera di lavoro in città. Cinque episodi tra fine agosto e il disgelo, cinque semi, tre finali.

Bilingue IT/EN, PWA offline, senza asset esterni né tracker. Il 3D è generato nel browser (Three.js, Web Audio, kit Blender headless con texture PBR procedurali, fondali Cycles); l'edizione manga è un palcoscenico 2D a tavole d'inchiostro, senza WebGL né Three.js.

## Avvio

```bash
cd projects/giardino-ore-fredde
npm install
npm run kit        # (ri)genera public/models/kit-giardino-ore-fredde.glb con Blender headless
npm run env        # (ri)genera le environment map dei 5 capitoli
npm run backdrops  # (ri)genera i 5 fondali Cycles in public/art/backdrop-*.webp
npm run manga      # (ri)genera tavole e sprite manga (render Cycles + inchiostro)
npm run manga:ink  # solo post-processing inchiostro/screentone -> public/manga/
npm run dev        # http://localhost:5177
npm test           # test Vitest (storia, motore, salvataggi, kit, qualità, i18n, manga)
npm run build      # typecheck + Vite
```

## Comandi

| Comando | Azione |
|---|---|
| `npm run dev` | sviluppo Vite |
| `npm run build` | typecheck + build |
| `npm test` | test Vitest (storia, motore, salvataggi, kit, qualità, i18n, asset manga) |
| `npm run preview` | anteprima build |
| `npm run typecheck` | solo TypeScript |
| `npm run kit` | rigenera kit Blender + texture |
| `npm run backdrops` | rigenera i 5 fondali Cycles |
| `npm run env` | rigenera le environment map |
| `npm run manga` | rigenera le 13 tavole e i 10 sprite manga (Blender Cycles + `manga_ink.py`) |
| `npm run manga:ink` | rifà solo inchiostro, screentone e manifest da `blender/manga-raw/` |

### In gioco

- **WASD / frecce** muovono Nella; **trascina** il mouse per orbitare la camera.
- **E** interagisce con il punto di luce più vicino; **J** apre il **Taccuino delle ore fredde**.
- **R** fa **Ripiantare** il seme: torna all'inizio della conversazione. I **Semi** imparati restano, le promesse del momento si annullano.
- **F** (o 📷) attiva la photo mode: camera libera e cartolina con timbro.
- **Esc** apre il menu: lingua, audio, testo grande, **Grafica** (Auto / Alta / Media / Bassa).
- Su mobile: joystick a sinistra, pulsante **Interagisci**, **Ripiantare** nel dialogo.
- **Edizione manga**: dal titolo o dal menu pausa si passa a **Leggi in versione manga** (e si torna al 3D). Si toccano i cartigli sulla tavola; dialoghi con balloon e ritratti a inchiostro, **Strappa la tavola** (✂) salva il PNG della tavola corrente. La preferenza è in `giardino.mode.v1`; stato, taccuino e finali restano condivisi col 3D.

### Mobile, iPhone e iPad

Profili qualità automatici (`src/world/quality.ts`): **Alta** su desktop, **Media** su iPhone/iPad/Android, **Bassa** su device deboli, `saveData` o WebGL software. Il menu permette di forzare il profilo; il pixel ratio scende a gradini se gli FPS calano. Runtime iOS: AudioContext sospeso in background, `webglcontextlost/restored` con overlay e reload automatico una tantum, safe-area insets, `100dvh`, target touch ≥ 44px. Backdrop mobile `-sm` 960×540 al posto dei 1280×720 su touch/schermi stretti; tier texture del kit (Media 128², Bassa 128² senza normal map) applicati prima del primo render per non caricare in GPU le mappe originali; service worker: shell e asset leggeri subito, kit e fondali giusti per il device scaldati dopo il primo idle, asset manga solo su richiesta in modalità manga.

## Il motore narrativo

`src/game/engine.ts` è puro e deterministico: `facts` (Semi) sopravvivono a Ripiantare, `flags` (promesse del momento) vengono ripristinati, `completed` traccia i dialoghi. `rewindDialogue` riporta all'inizio della conversazione mantenendo ciò che hai imparato. I tre finali — **Il giardino aperto**, **Il giardino a riposo**, **Il giardino seminato** — dipendono da ciò che hai ascoltato; il finale seminato richiede i cinque semi e il tempo di ascoltare. I finali mostrano anche “Le persone, dopo” (Sami, Rosa, Mira, Teo) in base ai semi che porti con te.

## Contenuti

- **5 episodi**: L'ultima estate · La vendemmia delle api · L'ora fredda · La prima gelata · Il disgelo.
- **5 personaggi + Quaderno del giardino**: Nella, Sami, Rosa, Mira, Teo.
- **21 dialoghi**, **13 voci del taccuino**, 3 finali (Il giardino aperto, Il giardino a riposo, Il giardino seminato), **5 semi** speciali.
- **Kit Blender v1**: 50 oggetti (27 prop + 20 parti personaggio + 3 accessori: borsa di Nella, quaderno di Mira, lanterna di Teo), ~38k poligoni (~66k triangoli), GLB meshopt ~1,5 MB con texture PBR procedurali, AO in Cycles nei colori dei vertici, UV a proiezione box in metri. Serra vetrata con bancone e vasi, pero antico con casetta per uccelli, aiuole, arnie, bee hotel, compost, carriola, banco e cassetta dei semi, panca con due tazze, lanterna e lampione, muro a secco, arco con edera, funicolare e stazione, bacheca, cartello, casse, annaffiatoio, rocce, ciuffi d'erba, felci, edera, casetta per uccelli, botte per l'acqua, staccionata.
- **Fondali**: 5 still Cycles 1280×720 con cielo gradiente, nebbia in valle, collina e luci del paese; **env map** per capitolo filtrate con PMREM a runtime.
- **Edizione manga (2D, inchiostro e screentone)**: 13 tavole 1280×720 (`public/manga/plate-*.webp`): titolo, 5 capitoli, 4 inserti (due tazze, cassetta dei semi, arnie, pero nel gelo) e 3 finali; 10 sprite trasparenti (5 personaggi × 2 umori, `public/manga/sprites/`). Render Cycles dai set Blender (`blender/render_manga.py`) + post-processing numpy (`blender/manga_ink.py`): tre toni carta/inchiostro/retino a 45°, contorni Sobel, cornice. ~2 MB totali in WebP, caricati solo se si sceglie il manga (service worker `warm-manga`, nessun `kit-giardino-ore-fredde.glb` né chunk Three.js in modalità manga). Mappa hotspot→tavola in `src/manga/plates.ts`; il palcoscenico 2D (`src/manga/MangaStage.ts`) implementa la stessa interfaccia `GameStage` del mondo 3D.
- **Perché texture bakeate e non shader procedurali**: i materiali PBR del kit sono generati proceduralmente in Blender e cotti in mappe tileabili condivise (pesano poche centinaia di kB nel GLB); a runtime gli shader procedurali costerebbero ALU/banda su ogni pixel e batteria, mentre la memoria si risparmia davvero con i tier texture (Alta/Media/Bassa), i fondali `-sm` e la modalità manga 2D.

## Accessibilità e privacy

Testo grande, `aria-live` sui dialoghi, focus trap nei modali, `prefers-reduced-motion` rispettato da UI e camera e dal Riflesso manga, etichette accessibili sui controlli, hotspot manga come veri `<button>` (tastiera/Invio) con area ≥ 44 px. Nessuna API, nessun font remoto, nessun tracker; salvataggi solo in `localStorage` (`giardino.*`).

## Crediti

Codice e testi: MIT, come il resto del repository. Three.js: MIT. Arte, personaggi, musica ed effetti: generati a runtime, originali. La malinconia e la cura sono raccontate con rispetto: il giardino non chiede di salvarlo tutto. Ogni somiglianza con persone reali è casuale.
