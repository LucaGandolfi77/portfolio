# CARTA E SALE

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-21

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0` — Prima pubblicazione: Isola di Sale, cinque episodi, kit Blender v2, fondali Cycles, profili qualità desktop/mobile, edizione manga 2D a inchiostro, sala della luce, lingua dei lampi, nove barattoli, PWA offline IT/EN.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

*Le parole che il mare riporta* — avventura narrativa in cinque episodi ambientata sull'Isola di Sale, giocabile in **3D low-poly** oppure nella **edizione manga 2D** in bianco e nero (inchiostro e screentone), con la stessa storia e gli stessi salvataggi.

Vittoria, restauratrice di strumenti ottici, torna sull'isola per chiudere il faro di Punta Sale. Sua madre Ada, ultima guardiana, dopo un ictus capisce tutto ma ha perso le parole. Tra i due, nove barattoli di sale — uno per ogni anno di assenza — e una lingua fatta di lampi di luce.

Bilingue IT/EN, PWA offline, senza asset esterni né tracker. Il 3D è generato nel browser (Three.js, Web Audio, kit Blender headless con texture PBR procedurali, fondali Cycles); l'edizione manga è un palcoscenico 2D a tavole d'inchiostro, senza WebGL né Three.js.

## Avvio

```bash
cd projects/carta-e-sale
npm install
npm run kit        # (ri)genera public/models/kit-punta-sale.glb con Blender headless
npm run env        # (ri)genera le environment map dei 5 capitoli
npm run backdrops  # (ri)genera i 5 fondali Cycles in public/art/backdrop-*.webp
npm run manga      # (ri)genera tavole e sprite manga (render Cycles + inchiostro)
npm run manga:ink  # solo post-processing inchiostro/screentone -> public/manga/
npm run dev        # http://localhost:5176
npm test           # 52 test Vitest
npm run build      # typecheck + Vite
```

## Comandi

| Comando | Azione |
|---|---|
| `npm run dev` | sviluppo Vite |
| `npm run build` | typecheck + build |
| `npm test` | test Vitest (storia, motore, salvataggi, kit, qualità, i18n) |
| `npm run preview` | anteprima build |
| `npm run typecheck` | solo TypeScript |
| `npm run kit` | rigenera kit Blender + texture terreno |
| `npm run backdrops` | rigenera i 5 fondali Cycles |
| `npm run env` | rigenera le environment map |
| `npm run manga` | rigenera le 13 tavole e i 12 sprite manga (Blender Cycles + `manga_ink.py`) |
| `npm run manga:ink` | rifà solo inchiostro, screentone e manifest da `blender/manga-raw/` |

### In gioco

- **WASD / frecce** muovono Vittoria; **trascina** il mouse per orbitare la camera.
- **E** interagisce con il punto di luce più vicino; **J** apre il quaderno dei barattoli.
- **R** proietta il **Riflesso**: torna all'inizio della conversazione. Le **Parole** imparate restano, le promesse del momento si annullano.
- **1 / 2 / 3** (o i pulsanti) rispondono alla **lingua dei lampi**: 1 lampo lungo = ti voglio bene, 2 lampi = sono qui, 3 lampi = buonanotte. Un segnale sbagliato lascia il nodo aperto: si riprova.
- **F** (o 📷) attiva la photo mode: camera libera e cartolina con timbro.
- **Esc** apre il menu: lingua, audio, testo grande, **Grafica** (Auto / Alta / Media / Bassa).
- Su mobile: joystick a sinistra, pulsante **Interagisci**, **Riflesso** nel dialogo.
- **Edizione manga**: dal titolo o dal menu pausa si passa a **Leggi in versione manga** (e si torna al 3D). Si toccano i cartigli sulla tavola; dialoghi con balloon e ritratti a inchiostro, scelte come cartigli, **Strappa la tavola** (✂) salva il PNG della tavola corrente. La preferenza è in `carta.mode.v1`; stato, diario e finali restano condivisi col 3D.

### Mobile, iPhone e iPad

Profili qualità automatici (`src/world/quality.ts`): **Alta** su desktop, **Media** su iPhone/iPad/Android, **Bassa** su device deboli, `saveData` o WebGL software. Il menu permette di forzare il profilo; il pixel ratio scende a gradini se gli FPS calano. Runtime iOS: AudioContext sospeso in background, `webglcontextlost/restored` con overlay e reload automatico una tantum, safe-area insets, `100dvh`, target touch ≥ 44px. Backdrop mobile `-sm` 960×540 al posto dei 1280×720 su touch/schermi stretti; tier texture del kit (Media 128², Bassa 128² senza normal map) applicati prima del primo render per non caricare in GPU le mappe originali; service worker: shell e asset leggeri subito, kit e fondali giusti per il device scaldati dopo il primo idle.

## Il motore narrativo

`src/game/engine.ts` è puro e deterministico.
Il nucleo (motore, salvataggi, qualità, environment, post, caricatore del kit) e la libreria Blender (`kitlib.py`) sono condivisi in `projects/_shared/narrative/` e compilati dentro ogni build.

Nello stato, `facts` (Parole) sopravvivono al Riflesso, `flags` (promesse del momento) vengono ripristinati, `completed` traccia i dialoghi. `rewindDialogue` riporta all'inizio della conversazione mantenendo ciò che hai imparato. I tre finali — **Tenere la luce**, **Lasciare andare la luce**, **Riflettere la luce** — dipendono da ciò che hai ascoltato; il finale condiviso richiede la tavola di luce, la lingua dei lampi e la pazienza di ascoltare.

## Contenuti

- **5 episodi**: Bassa marea · Il paese che resta · La notte del temporale · La tavola di luce · L'ultima guardia.
- **6 personaggi + Diario di bordo**: Vittoria, Ada, Rina, Elia, Nino, Lia.
- **23 dialoghi** (20 della storia + 3 facoltativi per i barattoli ritrovati), **14 voci di quaderno**, 3 finali, **9 barattoli di sale** (2017–2025): i cinque mancanti si trovano nei capitoli 2–4 e, a barattoli completi, sbloccano la voce “Nove barattoli, nove anni”, righe extra nei finali e il conteggio barattoli. I finali mostrano anche “Le persone, dopo”: Elia, Lia, Rina e Nino in base a chi hai ascoltato.
- **Sala della luce**: interno 3D procedurale del faro (lente di Fresnel con prismi e cerchiature in ottone, meccanismo a orologeria, giornale di bordo sul leggio, vetrate ad anello, cupola in rame, Ada e Vittoria in scena) per `c3_lanterna` e `c5_finale`; in manga la stessa scena usa la tavola `plate-insert-lente.webp`. La **lingua dei lampi** è giocabile in quattro momenti (cap. 1, 3, 4, 5) con animazione del fascio/lente in 3D e lampi a piena pagina in manga (statici con `prefers-reduced-motion`).
- **Kit Blender v2**: 48 oggetti (22 prop + 24 parti personaggio + 2 accessori), ~58k poligoni (~106k triangoli), GLB meshopt ~2 MB con texture PBR procedurali, AO in Cycles nei colori dei vertici, UV a proiezione box in metri. Tetti in coppi di terracotta, faro con lente di Fresnel e cupola in rame, targhe e insegne in mesh, personaggi con volti e abiti individuali.
- **Fondali**: 5 still Cycles 1280×720 con cielo gradiente, DOF e terreno testurizzato; **env map** per capitolo filtrate con PMREM a runtime; fascio rotante del faro, fiori di campo e lanterne di carta per capitolo; risacca continua e tuoni nel temporale.
- **Edizione manga (2D, inchiostro e screentone)**: 23 hotspot mappati su 5 tavole (inclusi scaffale dei barattoli, giornale di bordo e mensola), 13 tavole 1280×720 (`public/manga/plate-*.webp`): titolo, 5 capitoli, 4 inserti (barattoli, lente di Fresnel, Fortuna, lanterna sul mare) e 3 finali; 12 sprite trasparenti (6 personaggi × 2 umori, `public/manga/sprites/`). Render Cycles dai set Blender del kit (`blender/render_manga.py`) + post-processing numpy (`blender/manga_ink.py`): tre toni carta/inchiostro/retino a 45°, contorni Sobel, fulmine e pioggia nel temporale. ~2,4 MB totali in WebP, caricati solo se si sceglie il manga (service worker `warm-manga`, nessun `kit-punta-sale.glb` né chunk Three.js in modalità manga). Mappa hotspot→tavola in `src/manga/plates.ts`; il palcoscenico 2D (`src/manga/MangaStage.ts`) implementa la stessa interfaccia `GameStage` del mondo 3D.
- **Perché texture bakeate e non shader procedurali**: i materiali PBR del kit sono generati proceduralmente in Blender e cotte in mappe tileabili condivise (pesano poche centinaia di kB nel GLB); a runtime gli shader procedurali costerebbero ALU/banda su ogni pixel e batteria, mentre la memoria si risparmia davvero con i tier texture (Alta/Media/Bassa), i fondali `-sm` e la modalità manga 2D.

## Accessibilità e privacy

Testo grande, `aria-live` sui dialoghi, focus trap nei modali, `prefers-reduced-motion` rispettato da UI e camera e dal Riflesso manga, etichette accessibili sui controlli, hotspot manga come veri `<button>` (tastiera/Invio) con area ≥ 44 px. Nessuna API, nessun font remoto, nessun tracker; salvataggi solo in `localStorage` (`carta.*`).

## Crediti

Codice e testi: MIT, come il resto del repository. Three.js: MIT. Arte, personaggi, musica ed effetti: generati a runtime, originali. L'afasia e la comunicazione non verbale sono raccontate con rispetto: Ada capisce tutto, sono le parole a non arrivare. Ogni somiglianza con persone reali è casuale.
