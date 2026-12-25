# Beat Aluminium — Swatch .beat Internet Time

<!-- versioning:start -->
**Versione:** `2.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-17

## Stato del progetto

Il progetto è stabile e completo: interfaccia, 10 modalità (9 pubbliche + una segreta), vista 3D con modelli Blender, easter egg, PWA offline e test sono funzionanti. Nuove rifiniture possono arrivare senza cambiare la struttura.

## Versione corrente

`2.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Omaggio interattivo in forma di **PWA installabile e offline** al leggendario **Swatch Beat Aluminium** di fine anni '90: cassa in alluminio spazzolato, bracciale a maglie, lunetta incisa, display LCD a segmenti con segmenti fantasma, quattro pulsanti laterali e retroilluminazione.

Il quadrante mostra lo **Swatch Internet Time (.beat)**: il giorno è diviso in 1000 `.beat` da 1 minuto e 26,4 secondi, contati dalla mezzanotte di **BMT (UTC+1)**. Non ci sono asset esterni, CDN, font remoti o tracciamenti: tutto è vanilla HTML/CSS/JS/SVG.

## Funzioni

- **Modalità pubbliche** (pulsante `MODE` o tasto `M`): `INTERNET TIME` (`@000`–`@999`), `LOCAL TIME` (24h o 12h AM/PM), `ALARM`, `CHRONO` (1/100 s), `TIMER`, **`WORLD TIME`** (8 città: Roma, Londra, New York, Los Angeles, San Paolo, Dubai, Tokyo, Sydney; `START` o `−/＋` cambiano città, `RESET` torna a Roma), **`CALENDARIO`** (giorno.mese, settimana ISO; `START` mostra giorno dell'anno), **`METRONOMO`** (40–240 BPM, `START` avvia/ferma, `−/＋` cambiano BPM, accento ogni 4 battiti), **`CALCOLATRICE`** (8 cifre, operazioni concatenate, decimali, tasto `=`; tastiera fisica o keypad su schermo) e la modalità segreta **`BEAT RUN`**. La modalità attiva viene ricordata tra le sessioni; il cambio modalità anima l'LCD con una breve dissolvenza.
- **Vista 3D Beat Lab** (icona cubo, pulsante `Vista 3D` o tasto `V`): modello procedurale generato con **Blender 5.3** e renderizzato in 24 frame; trascina o usa `←`/`→` per ruotare, auto-rotazione attivabile. I modelli `.glb` e i frame sono inclusi e precachessati per l'offline.
- **Retroilluminazione** (`LIGHT` o `L`): LCD ciano con spegnimento automatico dopo 5,2 secondi.
- **Sveglia**: modifica ora e minuti con `RESET`, `+1` con `START`/`↑`, `−` con `↓`; accensione/spegnimento con `START`. Suona una volta per minuto locale con una suoneria digitale a due toni; durante la suoneria `START` posticipa di **5 minuti** (snooze, con orario mostrato sul display e salvato nella sessione) mentre gli altri pulsanti fermano l'allarme.
- **Cronometro**: avvio/pausa con `START`/`Spazio`, azzeramento con `RESET`/`R` (solo da fermo).
- **Timer**: durata regolabile 1–99 minuti, avvio/pausa con `START`, reimpostazione con `RESET`, suoneria a tre chirp a scadenza.
- **Vibrazione**: feedback aptico opzionale su mobile (`navigator.vibrate`) per pulsanti, avvio/pausa, metronomo, sveglia, timer e gioco.
- **Impostazioni** (ingranaggio o header): formato 24/12 ore, suoni, vibrazione, inclinazione 3D del vetro; preferenze salvate in `localStorage` (`pf.swatchBeatAluminium.v1`).
- **Installazione e offline**: manifest, icone 192/512/maskable a piena tela/apple-touch, immagine Open Graph 1200×630 con render Blender, service worker versionato con cache di shell, modelli 3D e frame.
- **Accessibilità**: controlli tastiera, `aria-label` aggiornati, focus visibile, supporto `prefers-reduced-motion`.

## Easter egg

- **Codice Konami** (`↑ ↑ ↓ ↓ ← → ← → B A`): sblocca **BEAT RUN**, un runner pixel giocabile direttamente sull'LCD (`START`/`Spazio`/`↑` o tap sull'LCD per saltare, `RESET` per ricominciare). Il record è salvato; reinserendo il codice si attiva la Party Mode.
- **7 tocchi sulla lunetta/cassa**: attiva la **Party Beat** per qualche secondo (LCD arcobaleno, jingle e vibrazione).
- **Sveglia alle 04:20**: toast `NICE · 04:20` e subline dedicata quando la sveglia è attiva a quell'ora.
- **`.beat` @420**: l'annunciatore diventa `NICE TIME` all'istante esatto.
- **Vista 3D**: 5 tocchi sul modello fanno apparire lo **Y2K UFO**, un secondo modello 3D generato con Blender (16 frame); altri 5 tocchi tornano all'orologio.

## Modelli 3D e grafica Blender

```bash
blender -b -P projects/swatch-beat-aluminium/blender/build_watch.py
# anteprima veloce in cartella temporanea:
blender -b -P projects/swatch-beat-aluminium/blender/build_watch.py -- --quick
```

Lo script `blender/build_watch.py` costruisce da zero (procedurale, nessun asset esterno) la cassa in alluminio, la lunetta incisa, il bracciale a maglie, i pulsanti, l'LCD con cifre a 7 segmenti e la vite Y2K; esporta `models3d/beat-aluminium.glb`, `models3d/beat-ufo.glb`, i frame `models3d/frames/beat-*.png` (360×360, 24) e `ufo-*.png` (320×320, 16) e il render `graphics/watch-hero.png` (800×800) usato anche nell'immagine Open Graph.

## Comandi

| Azione | Pulsante | Tastiera |
| --- | --- | --- |
| Cambia modalità | `MODE` | `M` |
| Retroilluminazione | `LIGHT` | `L` |
| Avvia / conferma / +1 / snooze / salta | `START` | `Spazio` (o `↑`) |
| Azzera / cambia campo / ferma suoneria | `RESET` | `R` (o `↓` per −1) |
| Vista 3D | icona cubo / `Vista 3D` | `V` |
| Suoni on/off | icona altoparlante | `S` |
| Calcolatrice (in modalità CALC) | keypad su schermo | cifre, `.`, `+ - * /`, `Invio`, `C` |
| Chiudi impostazioni / vista 3D | `×` / sfondo | `Esc` |

## Struttura

- `index.html` — markup semantico dell'orologio, meta Open Graph, keypad calcolatrice, studio 3D e pannello di lettura.
- `css/style.css` — alluminio, bracciale, lunetta, LCD, retroilluminazione, transizioni, keypad, studio 3D, responsive.
- `js/beat-core.js` — logica pura UMD (`.beat`, BMT, ora locale, crono, timer, sveglia, snooze, fusi orari, calendario, metronomo, calcolatrice, salvataggi).
- `js/app.js` — controller dell'interfaccia, display a 7 segmenti, canvas gioco, audio WebAudio, vibrazione, studio 3D, easter egg, PWA.
- `sw.js` — service worker versionato (network-first per la navigazione, cache-first per gli asset, frame e modelli 3D).
- `manifest.webmanifest`, `icon.svg`, `icons/` — asset PWA e immagine `og-image.png` 1200×630.
- `blender/build_watch.py` — script Blender 5.3 per modelli 3D (watch + UFO), frame turntable e render hero.
- `models3d/` — `.glb` generati e `frames/` PNG dei due modelli; `graphics/watch-hero.png` render 800×800.
- `tools/make-assets.mjs` — rigenera icone (inclusa maskable) e immagine Open Graph via Chrome headless (usando il render Blender).
- `e2e/smoke.mjs` — test end-to-end Playwright dei flussi principali con screenshot.
- `tests/` — test `node:test` su logica e contratto PWA.

## Sviluppo e test

```bash
node --test projects/swatch-beat-aluminium/tests/*.test.mjs
node scripts/run-tests.mjs projects/swatch-beat-aluminium
node projects/swatch-beat-aluminium/e2e/smoke.mjs   # richiede playwright-core + Chrome (CHROME_PATH opzionale)
blender -b -P projects/swatch-beat-aluminium/blender/build_watch.py   # rigenera modelli 3D, frame e hero
node projects/swatch-beat-aluminium/tools/make-assets.mjs   # rigenera icone e og-image.png (dopo il render Blender)
npm run versions:validate
npm run check
```

Lo smoke E2E avvia un server statico locale, verifica modalità (incluse world/date/metronomo/calcolatrice), luce, sveglia con snooze, crono, timer, persistenza, impostazioni, vista 3D con UFO, Easter egg (Konami, party, 04:20), Beat Run, ricarica offline e layout mobile; salva gli screenshot in una cartella temporanea (o in `--screenshots <dir>`).

> Progetto amatoriale non ufficiale, senza alcun legame con Swatch Group. Swatch e .beat sono marchi dei rispettivi titolari.
