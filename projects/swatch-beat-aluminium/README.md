# Beat Aluminium — Swatch .beat Internet Time

<!-- versioning:start -->
**Versione:** `1.1.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-17

## Stato del progetto

Il progetto è stabile e completo: interfaccia, logica dell'orologio, PWA offline e test sono funzionanti. Nuove rifiniture possono arrivare senza cambiare la struttura.

## Versione corrente

`1.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Omaggio interattivo in forma di **PWA installabile e offline** al leggendario **Swatch Beat Aluminium** di fine anni '90: cassa in alluminio spazzolato, bracciale a maglie, lunetta incisa, display LCD a segmenti con segmenti fantasma, quattro pulsanti laterali e retroilluminazione.

Il quadrante mostra lo **Swatch Internet Time (.beat)**: il giorno è diviso in 1000 `.beat` da 1 minuto e 26,4 secondi, contati dalla mezzanotte di **BMT (UTC+1)**. Non ci sono asset esterni, CDN, font remoti o tracciamenti: tutto è vanilla HTML/CSS/JS/SVG.

## Funzioni

- **Modalità** (pulsante `MODE` o tasto `M`): `INTERNET TIME` (`@000`–`@999`), `LOCAL TIME` (24h o 12h AM/PM), `ALARM`, `CHRONO` (1/100 s), `TIMER`. La modalità attiva viene ricordata tra le sessioni; il cambio modalità anima l'LCD con una breve dissolvenza.
- **Retroilluminazione** (`LIGHT` o `L`): LCD ciano con spegnimento automatico dopo 5,2 secondi.
- **Sveglia**: modifica ora e minuti con `RESET`, `+1` con `START`/`↑`, `−` con `↓`; accensione/spegnimento con `START`. Suona una volta per minuto locale con una suoneria digitale a due toni; durante la suoneria `START` posticipa di **5 minuti** (snooze, con orario mostrato sul display e salvato nella sessione) mentre gli altri pulsanti fermano l'allarme.
- **Cronometro**: avvio/pausa con `START`/`Spazio`, azzeramento con `RESET`/`R` (solo da fermo).
- **Timer**: durata regolabile 1–99 minuti, avvio/pausa con `START`, reimpostazione con `RESET`, suoneria a tre chirp a scadenza.
- **Vibrazione**: feedback aptico opzionale su mobile (`navigator.vibrate`) per pulsanti, avvio/pausa, sveglia e timer.
- **Impostazioni** (ingranaggio o header): formato 24/12 ore, suoni, vibrazione, inclinazione 3D del vetro; preferenze salvate in `localStorage` (`pf.swatchBeatAluminium.v1`).
- **Installazione e offline**: manifest, icone 192/512/maskable a piena tela/apple-touch, immagine Open Graph 1200×630, service worker versionato con cache dell'intera shell.
- **Accessibilità**: controlli tastiera, `aria-label` aggiornati, focus visibile, supporto `prefers-reduced-motion`.

## Comandi

| Azione | Pulsante | Tastiera |
| --- | --- | --- |
| Cambia modalità | `MODE` | `M` |
| Retroilluminazione | `LIGHT` | `L` |
| Avvia / conferma / +1 / snooze | `START` | `Spazio` (o `↑`) |
| Azzera / cambia campo / ferma suoneria | `RESET` | `R` (o `↓` per −1) |
| Suoni on/off | icona altoparlante | `S` |
| Chiudi impostazioni | `×` / sfondo | `Esc` |

## Struttura

- `index.html` — markup semantico dell'orologio, meta Open Graph e pannello di lettura.
- `css/style.css` — alluminio, bracciale, lunetta, LCD, retroilluminazione, transizioni, responsive.
- `js/beat-core.js` — logica pura UMD (`.beat`, BMT, ora locale, chrono, timer, sveglia, snooze, salvataggi).
- `js/app.js` — controller dell'interfaccia, display a 7 segmenti, audio WebAudio, vibrazione, PWA.
- `sw.js` — service worker versionato (network-first per la navigazione, cache-first per gli asset).
- `manifest.webmanifest`, `icon.svg`, `icons/` — asset PWA e immagine `og-image.png` 1200×630.
- `tools/make-assets.mjs` — rigenera icone (inclusa maskable) e immagine Open Graph via Chrome headless.
- `e2e/smoke.mjs` — test end-to-end Playwright dei flussi principali con screenshot.
- `tests/` — test `node:test` su logica e contratto PWA.

## Sviluppo e test

```bash
node --test projects/swatch-beat-aluminium/tests/*.test.mjs
node scripts/run-tests.mjs projects/swatch-beat-aluminium
node projects/swatch-beat-aluminium/e2e/smoke.mjs   # richiede playwright-core + Chrome (CHROME_PATH opzionale)
node projects/swatch-beat-aluminium/tools/make-assets.mjs   # rigenera icone e og-image.png
npm run versions:validate
npm run check
```

Lo smoke E2E avvia un server statico locale, verifica modalità, luce, sveglia con snooze, crono, timer, persistenza modalità, impostazioni e ricarica offline, e salva gli screenshot in una cartella temporanea (o in `--screenshots <dir>`).

> Progetto amatoriale non ufficiale, senza alcun legame con Swatch Group. Swatch e .beat sono marchi dei rispettivi titolari.
