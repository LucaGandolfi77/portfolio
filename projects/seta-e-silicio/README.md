# SETA E SILICIO — I fili che il tempo non spezza

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0` — Persone modellate in Blender dalle forme morbide, nessuno che attraversa muri e oggetti, scenari e luci rifatti.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Un'avventura narrativa 3D in cinque episodi. Suzhou, 2032.**

Mei torna a casa dopo tre anni in Occidente. Sua nonna Ah-Xiu, ultima maestra di
ricamo Su a doppio lato, sta perdendo la memoria. Hao-7, un androide pubblico di
cura, ha imparato il dialetto di Suzhou e le storie della nonna. In una città che
mette lanterne e intelligenza artificiale sullo stesso canale, Mei scopre di
poter riavvolgere le conversazioni di pochi minuti: ciò che impara resta, le
scelte possono ricominciare.

- **5 episodi**: alba, piazza, giardino della memoria, pioggia, lanterne.
- **3 finali** determinstici, più un finale comunitario nascosto.
- **Riavvolgimento del dialogo** in stile *Life is Strange*: i fatti restano,
  i flag e le scelte tornano indietro.
- **Esplorazione 3D** in terza persona con WASD/frecce, joystick touch, camera
  cinematografica, hotspot e diario.
- **Persone modellate in Blender**: undici corpi originali dalle forme morbide
  (sette personaggi e quattro passanti), un GLB da 100-170 kB ciascuno, con
  scheletro e pose calcolate a codice; si caricano capitolo per capitolo.
- **Nessuno attraversa i muri**: ogni oggetto ha un ingombro, Mei e i passanti
  scivolano lungo gli ostacoli, i passanti si scansano e la camera non entra
  nelle case.
- **Kit di scena** in Blender (GLB compresso con meshopt e AO baked) con
  ripiego procedurale in Three.js; acqua, pioggia e koi animati a codice.
- **Audio procedurale** Web Audio: pad, guzheng sintetico, pioggia e suono di
  riavvolgimento.
- **PWA offline**, bilingue IT/EN, nessun tracker, nessun dato personale.

**Live:** <https://lucagandolfi77.github.io/random2/seta-e-silicio-pwa/>
nel portfolio: <https://lucagandolfi77.github.io/portfolio/projects/seta-e-silicio/>

---

## Avvio

```bash
cd projects/seta-e-silicio
npm install
npm run kit        # (ri)genera scena e persone con Blender headless
npm run dev        # http://localhost:5176
npm test           # storia, salvataggi, kit, persone, collisioni
npm run test:e2e   # Playwright: kit, qualità, contesto WebGL, reduced motion, accessibilità
npm run build      # typecheck + Vite
npm run preview    # http://localhost:4176
```

Requisiti: Node 20.19+ e un browser con WebGL. La build è statica; `dist/` può
essere servita da qualsiasi server HTTP.

## Comandi

| Comando | Azione |
|---|---|
| `npm run dev` | sviluppo Vite |
| `npm run build` | typecheck + build |
| `npm test` | test Vitest del motore narrativo, del salvataggio, del kit, delle persone, delle collisioni e del contratto i18n |
| `npm run test:e2e` | smoke Playwright sul bundle `dist/` (kit, profili grafici, WebGL, accessibilità) |
| `npm run preview` | anteprima build |
| `npm run typecheck` | solo TypeScript |
| `npm run kit` | rigenera il kit Blender (`public/models/kit-suzhou.glb`), le texture del terreno e le persone |
| `npm run people` | rigenera solo le persone (`public/models/people/*.glb`) |
| `npm run backdrops` | rigenera i 5 fondali Cycles in `public/art/backdrop-*.webp` (dopo `npm run people`); accetta i nomi dopo `--` |
| `npm run light` | ricalcola la luce dei cinque capitoli in `public/light/` (da 5 a 10 minuti l'uno su un M1); da rifare se si spostano oggetti o lampade, lo ricorda `npm test`. Dopo `--`: `alba` per un solo capitolo, `alba --draft` per una bozza, `alba --mix` per ribilanciare lampade e cielo (`blender/mix_light.py`) senza ricalcolare |
| `npm run env` | rigenera le environment map dei capitoli in `public/art/env-*.webp` |

### In gioco

- **WASD / frecce** muovono Mei; **trascina** il mouse per orbitare la camera.
- **E** interagisce con l'hotspot più vicino.
- **R** riavvolge il dialogo (anche dopo una scelta sbagliata).
- **J** apre il diario; **Esc** apre/chiude il menu.
- Su mobile: joystick a sinistra, pulsante **Interagisci**, **Riavvolgi** nel
  dialogo.

### Mobile, iPhone e iPad

La qualità grafica è automatica dall'hardware (`src/world/quality.ts`):
**Alta** su desktop, **Media** su iPhone/iPad/Android (pixel ratio ≤ 1.6,
niente GTAO/bloom né acqua planare, ombre 512 PCF, environment ridotta,
particelle ~60%), **Bassa** su device deboli, `saveData` o WebGL software.
Nel menu pausa la voce **Grafica** permette di forzare Auto / Alta / Media /
Bassa (salvata in `seta.graphics.v1`, applicata subito sul capitolo in corso).
Se gli FPS calano, il pixel ratio scende a gradini fino a 1.0.

Runtime iOS: AudioContext sospeso in background e ripreso al primo gesto,
input azzerato su blur, `webglcontextlost`/`restored` con overlay di
ripristino e reload automatico una tantum, controllo WebGL 2 con messaggio
dedicato. CSS con `100dvh`, safe-area insets (notch/Dynamic Island/home
indicator), nessun `backdrop-filter` su touch/mobile e target touch ≥ 44px.
Il service worker precacha subito solo la shell e gli asset leggeri: kit, persone
e fondali vengono scaldati in background dopo il primo idle (`warm-heavy`).
Per provare su iPhone reale: Safari → Condividi → Aggiungi alla schermata Home.

## Il motore narrativo

`src/game/engine.ts` è puro e deterministico.
Il nucleo (motore, salvataggi, qualità, environment, post, caricatore del kit) e la libreria Blender (`kitlib.py`) sono condivisi in `projects/_shared/narrative/` e compilati dentro ogni build.

Lo stato contiene:

- `facts`: ricordi appresi, **preservati** attraverso il riavvolgimento;
- `flags`: scelte e conseguenze, **ripristinati** al punto precedente al dialogo;
- `completed`: dialoghi conclusi;
- `dialogue` / `lastDialogue`: runtime del dialogo attivo o appena concluso;
- `rewinds`: contatore dei riavvolgimenti;
- `finalChoice`: uno dei tre finali.

Il riavvolgimento usa il `baseFlags`/`baseCompleted` catturato all'inizio del
dialogo. È il cuore del gioco: non si tratta di annullare la conoscenza, ma di
usare ciò che si è imparato per scegliere meglio. I test coprono:

- validità di tutti i link e le scelte della storia;
- ogni dialogo giocabile fino alla fine;
- riavvolgimento con fatti preservati e flag ripristinati;
- sblocco del finale comunitario solo con i ricordi e le alleanze giuste;
- tutti e tre i finali;
- salvataggi validi e localizzazione IT/EN.

## Struttura

```
src/
  data/       personaggi, 5 capitoli, dialoghi, diario, finali, stringhe
  game/       motore narrativo puro, salvataggio localStorage
  world/      scena Three.js, persone e pose, oggetti e ingombri, collisioni, acqua, pioggia, audio
  ui/         titolo, HUD, dialogo, diario, menu, finale, cartolina PNG
public/       manifest, service worker, icona SVG
tests/        engine, contenuti, salvataggio
```

## Ingombri e movimento

`src/world/layout.ts` è l'unica fonte: dice dove sta ogni oggetto, qual è il suo
ingombro e che giro fanno i passanti. Da lì nascono sia la scena
(`setpieces.ts`) sia i collisori (`collision.ts`); `stage.ts` muove i corpi
senza dipendere da Three.js, quindi i test possono simularlo.

- `tests/collision.<capitolo>.test.ts`: sei minuti simulati per capitolo, con
  fotogrammi regolari, irregolari e ritorni dal secondo piano; nessuno entra in
  un ostacolo o in un'altra persona, ogni punto d'interesse si raggiunge a piedi.
- `tests/footprints.test.ts`: confronta gli ingombri con i triangoli dei modelli
  Blender e del ripiego. Se si cambia un modello, il test dice cosa sporge.
- `?colliders=1` nell'indirizzo disegna gli ingombri sopra la scena.

## Contesto culturale e nota di intenti

Suzhou, la seta, il ricamo *Su Xiu*, il tè, i ponti, la calligrafia e la
robotica di cura sono elementi reali. Il gioco li usa in una storia di fantasia:
non è un documentario, non parla a nome di un paese e non pretende di spiegare
"l'Oriente" o "l'Occidente" in un'unica voce. Le differenze sono raccontate dal
punto di vista di Mei, una giovane che ha vissuto entrambi i mondi e sta
imparando a scegliere cosa portare con sé.

Il tema centrale non è "tradizione contro tecnologia", ma **chi decide cosa
merita di essere ricordato**: un archivio pubblico, una voce registrata, le mani
di un bambino, una lanterna sul fiume.

## Salvataggi

- `seta.save.v1` — stato della storia.
- `seta.lang.v1` — lingua.
- `seta.sound.v1` — audio on/off.
- Nessun dato lascia il browser.

## Accessibilità e localizzazione

- `html[lang]` e il titolo del documento seguono la lingua scelta (IT/EN);
  la schermata titolo non contiene più testo fisso in una sola lingua.
- I dialoghi (aiuto, diario, menu, finali, card capitolo) hanno
  `role="dialog"`, `aria-modal="true"` e `aria-labelledby`, ricevono il focus
  all'apertura, intrappolano il Tab e si chiudono con Escape.
- I controlli di titolo e HUD hanno `aria-label` leggibili; l'overlay di
  perdita/ripristino del contesto WebGL è un `alertdialog` etichettato con
  focus sul pulsante di ricarica.
- `prefers-reduced-motion` disattiva animazioni CSS e camera; `data-seta-motion`
  espone lo stato per i test. `tests/i18n.test.ts` verifica placeholder e
  completezza bilingue di capitoli, dialoghi, personaggi, diario e finali.

## Licenze

- Codice e testi: MIT, come il resto del repository.
- Three.js: MIT.
- Arte, personaggi, musica ed effetti: generati a runtime, originali.
- Nessuna API, nessun font remoto. L'unico asset binario è il kit Blender
  (`public/models/kit-suzhou.glb`), generato da `blender/build_kit.py`.

## Import nel portfolio e kit Blender

Importato da `LucaGandolfi77/random2` (cartella `seta-e-silicio-pwa`,
commit `61c998706711c88db73641402021b3c2159fcd5e`) in
`projects/seta-e-silicio/`, con blocco `portfolio`/`versioning` in
`package.json` per la pubblicazione del sito e voce di catalogo.

I prop di `src/world/props.ts` sono modellati di nuovo in
`blender/build_kit.py` (24 prop: case, ponte, salici, lanterne, tea house,
clinica, padiglione lab, telaio, bici, skyline, ciuffi d'erba, ninfee,
lanterna di pietra, muro da giardino con porta lunare, bambù, loto,
stendardo, pagoda…) con la stessa origine e impronta dei procedurali, e le
parti dei personaggi (`char-<id>-torso/-head/-arm/-leg`) ai pivot dei rig
esistenti, così l'animazione resta quella procedurale. Il bake AO in
Cycles scrive l'occlusione nei colori dei vertici; una libreria di texture
PBR procedurali per famiglia (intonaco, legno, pietra a conci, coppi,
carta, tessuto, lastre del terreno) con mappe di dettaglio, normal map e UV
a proiezione box in metri aggiunge il micro-dettaglio, mantenendo il colore
ritintabile (`baseColorFactor` × texture). `scripts/pack-kit.mjs` comprime
il tutto in `public/models/kit-suzhou.glb` (meshopt, ~1.95 MB, ~59k
poligoni). A runtime `src/world/kit.ts` carica il GLB una sola volta (chunk
lazy, con stato di caricamento visibile al primo ingresso) e factory/rig lo
clonano con ritinta per episodio/personaggio; se il kit manca o non si
carica in tempo, la modalità procedurale resta fissata per la sessione.
Acqua, pioggia, koi, lanterne sul fiume e maglev restano animazioni
procedurali. `tests/kit.test.ts` verifica che nodi, materiali, UV e mappe
del GLB coincidano con quelli cercati dal codice.

Icone PNG e `og:image`: `node tools/quality/generate-seta-icons.mjs`
(Playwright rasterizza `public/icon.svg`).

Fondali cinematografici (uno per capitolo, più titolo e finale):
`npm run backdrops` (`blender/render_backdrops.py`, Cycles headless →
`public/art/backdrop-*.webp`, 1440×810, DOF e cielo Nishita). Environment
map per capitolo: `npm run env` (`blender/render_env.py` →
`public/art/env-*.webp`, filtrate con PMREM a runtime). Il terreno usa le
texture di lastre generate insieme al kit (`public/art/ground-*.webp`).
Il gioco include inoltre photo mode (`F`), suono adattivo (passi, ambienti,
voci) e accessibilità (testo grande, `aria-live`, riduzione del movimento
rispettata anche dalla camera). Su GPU reali il desktop aggiunge GTAO +
bloom via EffectComposer, acqua con riflessione planare e ombre 2048; su
mobile, low-power e WebGL software (CI, VM senza GPU) il render resta
diretto e leggero.
