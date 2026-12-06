# SETA E SILICIO — I fili che il tempo non spezza

<!-- versioning:start -->
**Versione:** `1.1.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Versione stabile importata nel portfolio da `random2/seta-e-silicio-pwa` e ampliata con tre nuovi finali, una galleria dei finali e props 3D modellati in Blender.

## Versione corrente

`1.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Un'avventura narrativa low-poly in cinque episodi. Suzhou, 2032.**

Mei torna a casa dopo tre anni in Occidente. Sua nonna Ah-Xiu, ultima maestra di ricamo Su a doppio lato, sta perdendo la memoria. Hao-7, un androide pubblico di cura, ha imparato il dialetto di Suzhou e le storie della nonna. In una città che mette lanterne e intelligenza artificiale sullo stesso canale, Mei scopre di poter riavvolgere le conversazioni di pochi minuti: ciò che impara resta, le scelte possono ricominciare.

**Live:** <https://lucagandolfi77.github.io/portfolio/games/seta-e-silicio-pwa/>

## I sei finali

| Finale | Tema | Come si apre |
| --- | --- | --- |
| **L'archivio vivente** | La voce che resta | La scelta finale, sempre disponibile |
| **L'ultimo filo** | La memoria che brucia | La scelta finale, sempre disponibile |
| **La città che ricorda** | Una memoria condivisa | Volontà di Nainai, Xiao Feng aiutato, Maestro Chen ascoltato |
| **Il ponte di seta** | La distanza che impara | Ponte dei salici, telaio del laboratorio, pioggia attraversata con Hao-7 |
| **Il giardino dei fili** | La memoria che cresce | Carpe ascoltate, tè del martedì, promessa dell'airone |
| **Il silicio che sogna** | La domanda che resta | Volontà di Nainai, consenso di Hao-7, apprendistato e archivio consensuale |

La **galleria dei finali** sul titolo e nel menu tiene traccia dei fili incontrati (`seta.endings.v1`) e mostra gli indizi dei finali ancora chiusi. I finali non cancellano i ricordi: ogni partita può essere riavvolta e rigiocata.

## Cosa c'è di nuovo in 1.1.0

- **Tre nuovi finali** con scelte, epiloghi e indizi dedicati: *Il ponte di seta*, *Il giardino dei fili*, *Il silicio che sogna*.
- **Galleria dei finali** con progressione persistente, card bloccate/sbloccate e contatore `n/6`.
- **Props Blender originali**: `silk_loom.glb`, `lantern_gate.glb` e `memory_tree.glb`, modellati low-poly in Blender e caricati con GLTFLoader.
- **Nuove luci e animazioni**: lanterne che oscillano, bozzoli di seta che respirano, bagliori caldi sul ponte e luce di giada nel giardino.
- **PWA versionata** con cache scoped, precache dei modelli e fallback offline.
- **Test ampliati** per tutti e sei i finali, le scelte bloccate, il salvataggio e la localizzazione IT/EN.

## Grafica Blender

Lo script [`tools/blender/seta_e_silicio_assets.py`](../../tools/blender/seta_e_silicio_assets.py) costruisce tre modelli senza texture esterne:

- **Telaio di seta** — legno, ottone, ordito, spola, pedali, airone a due lati e fili di memoria con bozzoli luminosi.
- **Cancello delle lanterne** — portale Suzhou con tetto curvo, placca, lanterne rosse e stendardi di seta.
- **Gelso della memoria** — albero low-poly con corona a faccette, fili appesi, bozzoli e piccolo santuario in pietra.

I GLB sono in `public/models/` e vengono clonati da `src/world/blender.ts`. Se un modello non è disponibile, il gioco resta giocabile con i props procedurali di `props.ts`.

Per rigenerarli:

```bash
blender -b --factory-startup -P tools/blender/seta_e_silicio_assets.py
```

Oppure, con Blender aperto:

```python
import runpy
runpy.run_path("tools/blender/seta_e_silicio_assets.py", run_name="__main__")
```

## Feature

- **5 episodi**: alba, piazza, giardino della memoria, pioggia, lanterne.
- **6 finali** deterministici, di cui tre nascosti dietro fili di memoria.
- **Riavvolgimento del dialogo** in stile *Life is Strange*: i fatti restano, i flag e le scelte tornano indietro.
- **Esplorazione 3D** in terza persona con WASD/frecce, joystick touch, camera cinematografica, hotspot e diario.
- **Low-poly procedurale** per il mondo e **props Blender** per i momenti chiave.
- **Audio procedurale** Web Audio: pad, guzheng sintetico, pioggia e suono di riavvolgimento.
- **PWA offline**, bilingue IT/EN, nessun tracker, nessun dato personale.

## Comandi

| Comando | Azione |
| --- | --- |
| `npm run dev` | sviluppo Vite |
| `npm run build` | typecheck + build |
| `npm test` | test Vitest del motore narrativo |
| `npm run preview` | anteprima build |
| `npm run typecheck` | solo TypeScript |

### In gioco

- **WASD / frecce** muovono Mei; **trascina** il mouse per orbitare la camera.
- **E** interagisce con l'hotspot più vicino.
- **R** riavvolge il dialogo (anche dopo una scelta sbagliata).
- **J** apre il diario; **Esc** apre/chiude il menu.
- Su mobile: joystick a sinistra, pulsante **Interagisci**, **Riavvolgi** nel dialogo.

## Architettura

```text
games/seta-e-silicio-pwa/
├─ src/
│  ├─ data/       personaggi, 5 capitoli, dialoghi, diario, 6 finali, stringhe
│  ├─ game/       motore narrativo puro, salvataggio, finali sbloccati
│  ├─ world/      scene Three.js, personaggi, props, BlenderAssets, audio
│  └─ ui/         titolo, HUD, dialogo, diario, menu, galleria finali, finale
├─ public/
│  ├─ models/     silk_loom.glb, lantern_gate.glb, memory_tree.glb
│  ├─ manifest.webmanifest, sw.js, icon.svg
├─ tests/         engine, contenuti, salvataggio
└─ package.json   portfolio build + versioning
```

## Salvataggi

- `seta.save.v1` — stato della storia.
- `seta.lang.v1` — lingua.
- `seta.sound.v1` — audio on/off.
- `seta.endings.v1` — finali sbloccati nella galleria.
- Nessun dato lascia il browser.

## Contesto e intenti

Suzhou, la seta, il ricamo *Su Xiu*, il tè, i ponti, la calligrafia e la robotica di cura sono elementi reali. Il gioco li usa in una storia di fantasia: non è un documentario, non parla a nome di un paese e non pretende di spiegare "l'Oriente" o "l'Occidente" in un'unica voce. Le differenze sono raccontate dal punto di vista di Mei, una giovane che ha vissuto entrambi i mondi e sta imparando a scegliere cosa portare con sé.

## Crediti

- Storia, personaggi e codice originali: repository `random2/seta-e-silicio-pwa`, importato nel portfolio.
- Three.js: MIT.
- Props 3D: modellati in Blender per questa versione, script incluso.
- Arte, musica ed effetti procedurali: generati a runtime.
