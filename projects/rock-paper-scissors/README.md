# Rock Paper Scissors

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Sasso Carta Forbici contro un’AI locale: mostra la mano alla fotocamera, il
modello di visione legge il gesto sul dispositivo e gioca contro di te, con HUD
liquid glass, modello in cache e avvio offline.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/rock-paper-scissors/>

## Cosa fa

- **Visione locale**: MediaPipe Tasks Vision `HandLandmarker` vendorizzato in
  `projects/_vision/` (bundle, WASM SIMD/no-SIMD, modello `hand_landmarker.task`):
  nessuna CDN, GPU con fallback CPU, una sola mano, modalità `VIDEO`.
- **Caricamento trasparente**: loader con fasi reali (motore, WASM, modello,
  inizializzazione), percentuale/MB, download in streaming e cache in
  `CacheStorage` (`rps-vision-v1`). Dal secondo avvio il modello parte dalla
  cache, anche offline.
- **Prestazioni**: video mostrato direttamente con `<video>` e canvas overlay
  trasparente solo per i landmark; inferenza separata a ~18–20 fps su input
  ridotto a 384 px, mai due inferenze contemporanee, pausa quando la tab è
  nascosta o il risultato è a schermo.
- **Riconoscimento gesti**: classificazione geometrica 3D (rapporto punta/PIP e
  lunghezza delle falangi), invariante a rotazione e scala, con stabilizzatore
  temporale e isteresi per evitare sfarfallii.
- **Gioco**: countdown 3-2-1, gesto congelato allo `SHOOT!`, mossa AI, punteggio,
  AI adattiva leggera basata solo sui round passati (non legge il gesto live).
- **Interfaccia liquid glass**: shell condivisa del portfolio, pannelli in vetro,
  HUD con scoreboard, sfera AI, stato, chip gesto, controlli e loader glass;
  tema chiaro/scuro, mobile-first, safe-area, pulsanti ≥50 px.
- **EN/IT**, PWA installabile e offline dopo il primo caricamento.

## Struttura

```text
projects/rock-paper-scissors/
├─ index.html
├─ manifest.webmanifest
├─ sw.js                  # shell versionata rock-paper-scissors--<versione>--<build>
├─ css/app.css            # liquid glass + layout responsive
├─ js/
│  ├─ app.js              # camera, loop inferenza, round, UI
│  ├─ model.js            # loader locale con progresso + CacheStorage, GPU→CPU
│  ├─ gesture.js          # classificazione 3D + stabilizzatore temporale
│  ├─ game.js             # regole, emoji, AI adattiva onesta
│  └─ i18n.js             # EN/IT
└─ tests/                 # test Node (gesture, game, struttura/asset/SW/i18n)
```

Il modello e il runtime condiviso vivono in `projects/_vision/` e vengono
riusati da MIRA, Vision Lab, Virtual Puppeteer e dalle altre app di visione.

## Privacy e cache

- I fotogrammi della fotocamera restano nel browser e non vengono mai inviati.
- `sw.js` mette in cache la shell (HTML, CSS, moduli, shell condivisa); il
  bundle, i WASM e il modello vengono gestiti da `js/model.js` in
  `CacheStorage` con chiave `rps-vision-v1` e progresso reale.
- Il service worker ignora `/projects/_vision/` per non duplicare la cache dei
  file di visione.

## Test

```bash
node --test projects/rock-paper-scissors/tests/*.test.mjs
```

E2E (Playwright, desktop + iPhone emulato, camera finta):

```bash
cd tools/quality
npx playwright test e2e/rock-paper-scissors.spec.mjs
```

I test coprono classificazione e stabilizzazione gesti, regole/AI, struttura
HTML/CSS/asset locali, service worker, caricamento locale del modello, round
completo, layout mobile senza overflow e funzionamento offline con modello in
cache.

## Deploy

Pagina statica su GitHub Pages. La versione della cache del service worker è
gestita da `version.json` (`npm run versions:set -- --id rock-paper-scissors --version x.y.z`).
