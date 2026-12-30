# Casa Meridiana — Gabinetto degli orologi

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Casa Meridiana** è un gabinetto digitale di orologi: undici segnatempo **originali** modellati in **Blender** e resi vivi in Three.js, ognuno con le proprie complicazioni interattive, un pezzo segreto e una PWA offline.

> Casa Meridiana è una maison di fantasia. Nomi, modelli, quadranti e loghi sono inventati; non c’è alcun legame con marchi orologieri reali e non vengono copiati nomi, reference o segni distintivi di terze parti. Le complicazioni (subacqueo, cronografo, GMT, calendario, tourbillon, regolo, digitale…) sono funzioni generiche dell’orologeria.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/casa-meridiana/>

## La collezione

| N° | Orologio | Complicazione | Cosa si può fare |
|---|---|---|---|
| 01 | **Abisso 300** | Subacqueo | Lunetta girevole a 60 scatti, tempo sull’anello, data, Lume |
| 02 | **Pista 62** | Cronografo | Start/stop/reset, contatori 30 min e 12 h, tachimetro, flyback segreto tenendo premuti entrambi i pulsanti |
| 03 | **Meridiano 24** | GMT | Lancetta 24 h, 12 città, ora locale e della città scelta, data |
| 04 | **Selene** | Fase lunare | Fase lunare reale, prossima luna piena/nuova, luna blu, giorno ±1 |
| 05 | **Annuario** | Calendario perpetuo | Giorno, data, mese, anno bisestile; corregge il 2100 non bisestile |
| 06 | **Regolatore 60** | Scheletrato / tourbillon | Ore e minuti su assi separati, bilanciere, gabbia da 60 s, carica, vetrina accelerata |
| 07 | **Rotta 9** | Pilota | Regolo circolare per moltiplicare/dividere, ora UTC, ghiera girevole |
| 08 | **Quarzo 84** | Digitale LCD | 4 pulsanti, ora/data/sveglia/crono/timer, retroilluminazione, chord multi-pulsante |
| 09 | **Esploratore 43** | Field | Bussola col sole, secondi hacking con corona estratta, data, Lume |
| 10 | **Solare** | Quarzo solare | Esposizione alla luce, riserva di carica, risparmio al buio, piccoli secondi |
| 00 | **Notturno 00** | Segreto | Da taschino, cielo sidereo rotante, tempo siderale e fase lunare; si sblocca con il chord dei quattro pulsanti |

## Easter egg

- **Quarzo 84 — chord multi-pulsante** (pulsanti o tasti `M L S R`, finestra 240 ms per i chord doppi e 700 ms per quello quadruplo):
  - `LIGHT + START` → **Onda arcobaleno** sull’LCD
  - `MODE + RESET` → **Pioggia di pixel**
  - `START + RESET` → **Glitch countdown**
  - tutti e 4 → **Wormhole** e sblocco permanente di **Notturno 00**
- **Pista 62**: tenere premuti entrambi i pulsanti crono → **flyback show**.
- **Regolatore 60**: tre tocchi sul bilanciere nel modello 3D → **vetrina accelerata**.
- **Annuario**: 28 febbraio 2100 + 1 giorno → 1 marzo 2100 con avviso gregoriano.
- **Selene**: seconda luna piena nello stesso mese → badge **luna blu**.

## Visualizzatore 3D

- Modelli GLB procedurali generati con **Blender 5.3** (`blender/build_collection.py` + `blender/lib_watch.py`).
- Nodi animabili nominati (`HourHand`, `MinuteHand`, `SecondHand`, `GMT`, `ChronoSecond`, `ChronoMinute`, `ChronoHour`, `Bezel`, `Crown`, `PusherA/B`, `Balance`, `Tourbillon`, `Caseback`, `Crystal`, `BtnMode/Light/Start/Reset`, `LCDPanel`).
- Materiali nominati (`CaseMetal`, `Dial`, `Hands`, `Lume`, `Glass`, `LCD`, `Gold`…): il Lume si accende, il vetro è trasparente, lancette e gabbie ruotano in tempo reale.
- Finestre dinamiche su canvas: data, fase lunare, quatro contatori del calendario perpetuo, cielo sidereo e display LCD a 7 segmenti con effetti easter egg.
- Viste **Fronte / Dorso / Esploso / Lume / Centra**, trascinamento con inerzia, zoom con rotella o pinch, tocchi sul modello (lunetta, corona, pulsanti, bilanciere).
- **Time Machine**: data/ora simulata condivisa da tutte le complicazioni, con badge `SIM`.

## Struttura

```text
projects/casa-meridiana/
├─ blender/
│  ├─ lib_watch.py            # cassa a rivoluzione, lancette, maglie, movimenti
│  └─ build_collection.py     # 11 configurazioni → GLB + card 3/4
├─ models3d/*.glb             # 11 modelli, ~3.7 MB totali
├─ renders/cards/*.png        # 11 render Blender trasparenti 512×512
├─ js/
│  ├─ time-core.js            # lune, bisestili, fusi, regolo, tachimetro, siderale
│  ├─ chords.js               # chord multi-pulsante
│  ├─ watches-data.js         # metadati dei modelli
│  ├─ state.js                # persistenza locale pf.casaMeridiana.v1
│  ├─ audio.js                # suoni sintetici WebAudio
│  ├─ viewer3d.js             # Three.js, GLTF, materiali, lancette, overlay
│  ├─ i18n.js                 # IT/EN
│  └─ app.js                  # cabina di regia, funzioni, easter egg
├─ css/app.css
├─ vendor/                    # Three.js r160 + GLTFLoader locali
├─ fonts/                     # Cormorant Garamond + Inter (OFL)
├─ icons/ + icon.svg + manifest.webmanifest + sw.js
└─ tests/                     # logica, chord, contratto asset, divieto marchi
```

## Rigenerare gli asset

```bash
blender --background --python projects/casa-meridiana/blender/build_collection.py
# solo un modello:
blender --background --python projects/casa-meridiana/blender/build_collection.py -- --only selene
node tools/quality/generate-casa-meridiana-icons.mjs
node tools/quality/generate-casa-meridiana-og.mjs
```

Budget: ogni GLB sotto 650 KB, card sotto 240 KB, nessuna texture esterna nei modelli; il service worker precarica modelli, card, font, Three.js e shell condivisa per l’uso offline.

## Dati e privacy

Preferenze e stato locale in `localStorage` (`pf.casaMeridiana.v1`): orologio selezionato, preferiti, Lume, audio, sblocco di Notturno 00, riserva solare/carica, città GMT, modalità digitale e Time Machine. Nessun dato lascia il dispositivo; nessuna CDN, nessun font remoto, nessun tracciamento.

## Sviluppo e test

```bash
node --test projects/casa-meridiana/tests/*.test.mjs
npx playwright test tools/quality/e2e/casa-meridiana.spec.mjs
npm run versions:check
```

Hook di test: `window.__MERIDIANA__` espone `state`, `select(id)`, `setTime(iso)`, `realTime()` e `viewer` (incluse `pose` e `loadedId`).
