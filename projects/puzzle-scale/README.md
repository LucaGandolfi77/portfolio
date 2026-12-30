# Scale Puzzle — Prisma di Cristallo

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

Scale Puzzle è un puzzle di luce e memoria: all’inizio compare un percorso luminoso, poi devi riprodurlo toccando le celle nell’ordine giusto. La versione 0.2.0, **Prisma di Cristallo**, conserva il gioco originale — 5 modalità, 3 difficoltà, 200 livelli procedurali, combo, stelle, hint e undo — e lo ricostruisce con un diorama Blender vivo, un’interfaccia Liquid Glass, salvataggi migrati e verificati, XP, traguardi e supporto EN/IT completo.

## Cosa c’è di nuovo

- **Diorama Blender “La Scala di Prisma”**: gradoni di vetro, 9 piastrelle con inserti luminosi (`Tile_0…8`, `TileGlow_0…8`), filo di luce `PathThread`, prisma faro `BeaconGlass`/`BeaconCore`, 5 prismi modalità orbitanti, arco di vetro, schegge e particelle. Modello procedurale `models3d/puzzle-scale.glb` (~0,8 MB), 36 frame turntable, 4 stati (`title`, `preview`, `playing`, `victory`), 3 dettagli, hero e OG image.
- **Titolo vivo Three.js con fallback progressivo**: viewer locale (nessuna CDN) che anima piastrelle, percorso, prismi e faro; su GPU software, mobile, `prefers-reduced-motion` o `saveData` passa ai 36 frame e poi allo still. Orbita con drag o frecce.
- **Liquid Glass “Prisma di Cristallo”**: indigo profondo, vetro fumé, rifrazioni ciano/viola/oro, tema chiaro **Opale** via Project Shell, font locali Inter + Cormorant Garamond.
- **Gioco rifinito**:
  - **Classica**: pattern numerato sempre visibile.
  - **Memoria** e **Giornaliera**: preview con durata da difficoltà (4/3/2 s), anello e possibilità di iniziare prima dopo il 45%.
  - **Velocità**: vera run da 60 s con auto-avanzamento dei pattern, bonus e risultato unico.
  - **Zen**: nessuna vita persa e nessun timer, errori morbidi.
  - **Giornaliera**: livello e seed fissati dalla data, record del giorno, streak e countdown.
- **Progressione**: 200 livelli in 10 pagine da 20, stelle 1–3, XP e 5 ranghi, 7 traguardi visibili, statistiche globali e per modalità, record per modalità.
- **Salvataggi sicuri**: schema versionato `pf.puzzle-scale.save.v2` con validazione, clamp, migrazione automatica da `v1` (`pf.puzzle-scale.save.v1`), salvataggio su ogni evento importante e `pagehide`.
- **Accessibilità**: griglia giocabile da tastiera (frecce + Invio/Spazio con cursore visibile), live region per sequenza/risultati, focus trap nei modal, skip link, “Riduci effetti” e “Alto contrasto”.
- **Audio**: sintetizzatore WebAudio in vetro, ambienti procedurali per modalità, volume e mute persistenti, sblocco al primo gesto.
- **PWA**: manifest completo, icone 192/512/maskable/apple, service worker versionato con cache di shell, GLB, still e 36 frame.

## Comandi

| Azione | Tastiera | Touch |
| --- | --- | --- |
| Selezionare una cella | Frecce | Tap sulla cella |
| Confermare / saltare la preview (dopo 45%) | Invio o Spazio | Tap sulla griglia |
| Annulla ultima mossa | Ctrl/Cmd + Z | pulsante Annulla |
| Suggerimento | H | pulsante Suggerimento |
| Chiudere un modal | Esc | tocco fuori / ✕ |
| Tornare al titolo | Esc in gioco | pulsante ← |

## Modalità e difficoltà

- **Classica**: percorso visibile, ricostruzione in ordine.
- **Memoria**: preview e poi ricostruzione a memoria.
- **Velocità**: 60 secondi, un pattern dopo l’altro, punteggio cumulativo.
- **Zen**: nessuna pressione, nessuna vita persa.
- **Giornaliera**: stesso livello e stesso seed per tutti nella giornata.
- Difficoltà **Facile / Normale / Difficile**: cambiano durata preview (4/3/2 s), penalità errori e costo hint.

## Architettura

```text
projects/puzzle-scale/
├─ blender/build_puzzle_scale.py   # scena procedurale Blender 5.3 → GLB, still, 36 frame
├─ models3d/puzzle-scale.glb       # diorama “Scala di Prisma”
├─ assets/blender/                 # hero, og, stati, dettagli, turntable/prism-00..35.webp
├─ fonts/ · vendor/                # Inter, Cormorant Garamond, Three.js + loader (licenze incluse)
├─ css/app.css                     # Liquid Glass, tema Opale, responsive
├─ js/
│   ├─ config.js                   # modalità, difficoltà, palette, ranghi, traguardi, EN/IT
│   ├─ rng.js · generator.js       # seed, pattern procedurali senza duplicati
│   ├─ engine.js                   # motore puro delle 5 modalità
│   ├─ save.js · storage.js        # schema v2, migrazione v1, XP, daily, streak
│   ├─ audio.js · fx.js · render.js
│   ├─ ui.js · main.js             # interfaccia, orchestrazione, input, loop
│   ├─ stage.js · viewer3d.js      # titolo Three.js + fallback
├─ icons/ · icon.svg · manifest · sw.js
└─ tests/                          # logic.test.mjs · structure.test.mjs
```

I moduli `rng`, `generator`, `engine`, `save`, `storage` sono puri e testati in Node. Il rendering 2D della griglia vive in `render.js` (canvas ad alta densità, vetro, scie, cursore tastiera) e non richiede WebGL.

## Rigenerare il diorama

Serve Blender 5.3 e `cwebp`:

```bash
blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py             # tutto
blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --quick  # anteprima veloce
blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --only states
blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --only frames --frames=36
blender -b -P projects/puzzle-scale/blender/build_puzzle_scale.py -- --og-only
```

Nodi e materiali nominati esportati nel GLB: `PrismRoot`, `Plinth`, `PlinthFloor`, `Terrace_0…2`, `Tile_0…8`, `TileGlow_0…8`, `PathThread`, `BeaconGlass`, `BeaconCore`, `HaloRing`, `GlassArch`, `ModePrism_0…4`, `Star_0…2`, `Shard_0…5`, `Mote_0…15`, `Plaque`, `PlaqueText`; materiali `GlassBase`, `GlassTile`, `GlowCyan`, `GlowViolet`, `GlowGold`, `GlowMint`, `GlowCoral`, `PathGlow`, `BeaconGlass`, `HaloGlass`, `Brass`, `LabelInk`, `Mote`.

## Test

```bash
node --test projects/puzzle-scale/tests/*.test.mjs
cd tools/quality && npx playwright test puzzle-scale.spec.mjs
npm run versions:check
```

- **Node**: generatore su 200 livelli × 5 modalità × 4 seed (bounds, unicità, determinismo), motore (classica, memoria, velocità continua, zen, daily, stelle, hint/undo), salvataggi (normalizzazione, migrazione v1→v2, corruzione), storage (stelle, unlock, XP, rango, daily, streak, reset), i18n EN/IT, struttura HTML/CSS/SW/manifest/GLB/WebP/assets, documentazione.
- **Playwright desktop + mobile**: titolo e diorama/fallback, avvio e tap cella giusta/sbagliata, completamento con stelle e sblocco, modalità memoria/velocità/zen/giornaliera, undo/hint, paginazione 200 livelli, lingua, impostazioni, persistenza dopo reload, tastiera, layout mobile e offline.

## Note tecniche

- Le icone e l’immagine Open Graph si rigenerano con `node tools/quality/generate-puzzle-scale-icons.mjs`.
- I progressi restano solo nel browser (`localStorage`), nessun upload e nessun tracciamento.
- Licenze: Three.js MIT (`vendor/LICENSE-three.txt`), Inter e Cormorant Garamond SIL OFL (`fonts/OFL-*.txt`).
