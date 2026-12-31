# Pulse — Liquid Glass Training Club

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Timer e circuito **bodyweight** in stile **Liquid Glass**: 30 esercizi con **GIF animate 180×180**, istruzioni passo-passo IT/EN, timer lavoro/recupero/giri, coach vocale, statistiche e PWA offline. Hero e icone nascono da un modello **Blender 5.3** (“Pulse Core”).

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/workout/>

## Cosa fa

- **Liquid Glass Training Club**: hero/onboarding con turntable Blender a 24 frame, HUD in vetro sintetico, blur e rifrazione SVG su hero e dialoghi, temi “Midnight Gym” (scuro) e “Daylight Studio” (chiaro) sincronizzati con la Project Shell, italiano e inglese.
- **Libreria esercizi**: 30 esercizi bodyweight in 5 categorie (Petto, Gambe, Core, Schiena, Cardio), ricerca testuale, thumbnail JPG, GIF animata nel pannello timer e nel dialogo di dettaglio con passi IT/EN, muscoli target/secondari e attrezzatura.
- **Timer**: countdown drift-free basato su `performance.now`, fasi lavoro/recupero/completo, giri multipli, pausa/riprendi, salta, azzera, anello di progresso, cue Web Audio, vibrazione, Wake Lock, MediaSession, coach vocale (speechSynthesis) e scorciatoie tastiera.
- **Progressi**: cronologia sessioni (sessioni totali, minuti, ultima sessione) mostrata nell'hero e nella top bar; impostazioni persistite.
- **Blender 5.3 — Pulse Core**: kettlebell in vetro liquido con anello timer, tacche, chip sospese e stato cromatico per fase; render `assets/workout/` (hero, Open Graph, 4 still di stato, 24 frame turntable, 6 icone categoria, icon source) e `models/pulse-core.glb`.
- **PWA offline**: service worker versionato con precache di shell, moduli, font locali, asset Blender, 30 GIF/JPG e metadati esercizi; nessuna richiesta a CDN o font remoti.

## Esercizi e licenze

I dati e le istruzioni degli esercizi provengono da [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (commit `7455efae41b330c265e7cd4b78dfa848e7ce5ebd`), rilasciato sotto licenza **MIT** per codice, struttura e testi.

Le **GIF e le thumbnail** sono **© Gym visual — https://gymvisual.com/**: incluse nel dataset con permesso, devono restare a **180×180** e mantenere l'attribuzione. Il loro uso è regolato dai [Termini e condizioni di Gym visual](https://gymvisual.com/content/3-terms-and-conditions-of-use) e non dalla licenza MIT. Il progetto include una selezione curata di 30 esercizi con file originali non modificati, `assets/exercises/NOTICE.md`, `assets/exercises/LICENSE-dataset.txt`, `assets/exercises/SOURCES.md` e l'attribuzione visibile nell'interfaccia.

## Asset e pipeline

```text
projects/workout/
├─ blender/build_pulse_core.py    # GLB + hero, OG, still, turntable, icone categoria
├─ tools/fetch_exercises.py       # scarica/verifica i 30 esercizi (GIF/JPG 180×180 + JSON)
├─ tools/make_icons.py            # icone PWA, og.webp, icon.svg
├─ tools/check-links.mjs          # verifica asset, precache, README e catalogo
├─ models/pulse-core.glb
├─ assets/workout/                # hero, og, state-*, turntable/, icons/, icon-source.png
├─ assets/exercises/              # exercises.json, gifs/, thumbs/, NOTICE, LICENSE, SOURCES
├─ fonts/                         # Space Grotesk + Inter locali con licenze OFL
├─ css/app.css
├─ js/                            # config, i18n, storage, audio, timer, exercises,
│                                 # exercises-data, glass, turntable, ui, confetti, main
├─ sw.js, manifest.webmanifest
└─ tests/                         # timer, storage, exercises, structure
```

Rigenerare gli asset:

```bash
blender --background --python projects/workout/blender/build_pulse_core.py
python3 projects/workout/tools/make_icons.py
python3 projects/workout/tools/fetch_exercises.py
```

`build_pulse_core.py` supporta `-- --quick` (anteprima) e `-- --glb-only`; `fetch_exercises.py --check` verifica dimensioni 180×180 e hash SHA-256 senza rete. La pipeline Blender usa Cycles CPU (22 campioni, denoise) e converte i render in WebP con `cwebp`.

## Dati e privacy

- `pf.workout.save.v2` (v2): lavoro, recupero, giri, audio, voce e cronologia sessioni; sanitizzazione e gestione quota.
- I vecchi salvataggi `workout.settings.v1` vengono migrati automaticamente e rimossi dopo il primo salvataggio riuscito.
- `workout.lang` resta sincronizzato con `pf.lang` della Project Shell.
- Nessun dato lascia il dispositivo; nessuna richiesta a CDN.

## Sviluppo e test

```bash
node scripts/run-tests.mjs projects/workout
cd tools/quality && npx playwright test e2e/workout.spec.mjs
node projects/workout/tools/check-links.mjs
```

Gli hook `window.__PULSE__` espongono `snapshot()`, `start()`, `pause()`, `skip()`, `reset()`, `complete()`, `hideHero()`, `setCategory()`, `setQuery()`, `selectExercise()`, `openDetail()`, `closeDetail()`, `openHelp()`, `setView()`, `setSettings()`, `step()` per i test end-to-end.

## Riferimenti

- [Blender](https://docs.blender.org/)
- [Web Audio API — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Exercises Dataset](https://github.com/hasaneyldrm/exercises-dataset)
- [Gym visual — Terms & Conditions](https://gymvisual.com/content/3-terms-and-conditions-of-use)
