# Sound design e colonna sonora — L'INVENTARIO DELLA LUNA

Tutto l'audio è originale e sintetizzato in tempo reale con Web Audio API (nessun file audio registrato o campionato).

## Architettura

- `src/audio/Synth.ts` — primitive: buffer di rumore, impulso di riverbero, architettura (master, compressore, bus music/ambience/sfx, riverbero), `playTone`, `playNoise`.
- `src/audio/AudioManager.ts` — scheduler a finestra (0,45 s) per musica e SFX, layer di ambienza, volume/muto, integrazione voci.
- `src/audio/Music.ts` — genera `MusicEvent[]` per ogni atto a partire dai tempi dei beat.
- `src/audio/Sfx.ts` — `SfxPlayer`: 40 effetti sonori sintetizzati (toni, rumori filtrati, glissati).
- `src/audio/VoiceSynth.ts` — Web Speech API, voce italiana, preset distinti per speaker; il CORO non parla (è musica e folla).

## Partitura procedurale per atto

| Atto | Idea musicale | Strumentazione sintetica |
|---|---|---|
| I — Valle | bruma minima in re minore, rintocchi lenti, tempesta; giuramento con figura ascendente; fanfara del carro | pad sine, campane, sawtooth per il carro, triangolo |
| II — Cielo | arpeggio celeste continuo in la lidio/maggiore, pad sospesi, tema di Astolfo (motivo che "salta": la- do#- mi- fa#…) | sine/triangle pluck, pad, campanelle |
| III — Archivio | minuetto meccanico da catalogo in re dorico (basso + accordi + melodia errante), interrotto dal monologo di Indice con celesta sospesa | triangle pizzicato, sine |
| IV — Mare | drone abissale, nenia lenta; canto del Dimenticatore (glissati gravi); fioritura maggiore al battesimo; risalita all'intuizione | sine, triangolo, glissati |
| V — Carnevale | valzer-polka in sol maggiore (oom-pah, melodia square, campanelle), più denso durante la canzone di Astolfo, sospeso durante il dono, glissando finale | triangle, square, sine, bell |
| VI — Alba | progressione di accordi maggiori caldi (C–G/B–Am–F), gocce di celesta, motivo di Astolfo in ricapitolazione, accordo finale lungo | sine pad, triangle, celesta |

Il tema di Astolfo (`ASTOLFO_MOTIF`) è il filo conduttore: accennato nel finale dell'Atto I, disteso nel II, taciuto nell'Archivio, ricapitolato nella partenza dal Carnevale e nell'addio all'alba.

## Effetti sonori (40)

`thunder`, `letter_whoosh`, `letter_burst`, `crash`, `impact`, `whoosh`, `footstep`, `comet_ignite`, `chariot_roll`, `wind_gust`, `paper_flutter`, `chime`, `bell`, `bottle_clink`, `quill`, `stamp`, `sea_surf`, `whale_song`, `whale_groan`, `splash`, `row`, `lantern_light`, `sparkle`, `magic_gliss`, `crowd_cheer`, `carnival_horn`, `confetti_pop`, `laugh_small`, `sniff`, `pour`, `heartbeat`, `thud`, `applause`, `swallow_flock`, `gate_rumble`, `glass_ting`, `bottle_open`, `deep_drone`, `tear_drop`, `crackle`.

Ogni cue è piazzato nei beat di `screenplay.json` (`sfx: [{ at, name, gain }]`) e viene compilato in eventi assoluti.

## Ambienze

Layer combinati (vento, rombo, "grilli"/campanelline, acqua, hum, aria):

- `valleyStorm`, `nightSky`, `chariotFire`, `lunarArchive`, `lunarWind`, `oblivionShore`, `oblivionSea`, `carnivalNight`, `dawnCalm`, `silence`.

## Voci sintetiche

| Speaker | Rate | Pitch | Note |
|---|---|---|---|
| ASTOLFO | 1.08 | 1.22 | veloce, squillante |
| GIOVANNI | 0.90 | 0.72 | pacato, secco |
| INDICE | 1.00 | 1.34 | preciso, acuto |
| ORLANDO | 0.86 | 0.58 | pesante, spezzato |
| PASTORE | 0.92 | 0.66 | piano, contadino |
| CORO | — | — | non parla: coro visivo/musicale |
| DIMENTICATORE | 0.70 | 0.30 | lento, abissale |

Valori in `src/data/voices.ts`, condivisi con il compilatore dei sottotitoli (1.4.0): la durata di ogni battuta è stimata a sillabe con pause per punti e virgole, tarata sulla voce italiana di sistema di macOS.

I sottotitoli sono sempre la fonte di verità; le voci si possono disattivare da HUD (V) o impostazioni.

## Mix e comportamento

- Bus music ~0.34, ambience ~0.5, sfx ~0.75, riverbero convolutivo sintetico.
- Pausa/seek annullano voce e sorgenti attive; la ripresa riparte dal tempo esatto.
- Volume, muto, voci e velocità sono persistiti e applicati in tempo reale.

## Mix 1.4.0

- **Ducking sotto le voci**: durante una battuta parlata (non il coro) la musica scende a 0,45 (circa −7 dB), gli ambienti a 0,62 (circa −4 dB), e un filtro a campana toglie 6 dB di presenza alla musica a 2,3 kHz. Attacco 80 ms, rilascio 0,5 s.
- **Stanze**: ritorno del riverbero e mandata degli effetti per luogo (`ROOMS` in `AudioManager.ts`): valle 0,20/0,06, cielo 0,34/0,10, carro 0,26/0,08, archivio 0,42/0,26, vento lunare 0,30/0,12, porto 0,30/0,14, mare 0,40/0,20, carnevale 0,24/0,10, alba 0,18/0,05.
- **Limiter** finale (soglia −3 dB, rapporto 20) dopo il compressore di bus.
- **Foley dei remi**: un colpo ogni volta che la pala entra in acqua, calcolato dalla fase dell'animazione dei remi (`OAR_RATE`). I passi erano già generati dalle camminate.
- Musica: invariata rispetto alla 1.3.0.

