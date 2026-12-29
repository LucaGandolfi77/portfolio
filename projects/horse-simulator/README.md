# The Royal Derby — Tartan Meeting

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

Simulatore di corse ippiche in stile **British tartan**: scommesse, paddock con ritratti, tre ippodromi, telecronaca bilingue e un **fotofinish 3D** con cavalli e fantini modellati in **Blender**.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/horse-simulator/>

## Cosa fa

- **Identità Tartan & Turf**: tartan tessuto "Royal Derby" su testata, tab attive, banner, certificato e fotofinish; paletta racing green, navy, burgundy, ottone e tweed; tema scuro “Evening Meeting” e tema chiaro “Racecard”.
- **Cavalli Blender**: modello `models/royal-horse.glb` con cavallo anatomico, criniera e coda, sella, sottosella, briglie, fantino in crouch, silks e frustino. Gerarchia articolata (`BodyPivot`, `Neck`, `Head`, `Tail`, zampe con ginocchia, `Jockey`) animata nel replay; materiali nominati per ricolorare mantello e silks.
- **Paddock**: 8 schede con ritratto Blender (4 mantelli: baio, castano, morello, grigio), tag del mantello, silks modificabili, statistiche e carriera.
- **Fotofinish 3D**: scena Three.js con tribuna, palco reale, folla, siepi, aiuole, prato falciato, bunting tartan, striscione d'arrivo e coriandoli. Telecamere Tribuna, Bassa, Bordo pista e Aerea; replay 0.25×/0.5×/1× con scrub.
- **Corsa 2D**: pista a corsie, bunting e tribune tartan, linea del traguardo con bordo tartan, meteo, polvere, leader e puntate evidenziate.
- **Gioco**: Win, Place, Each-way, Forecast; quote dinamiche; meteo e terreno; Ascot, Epsom e Newmarket; stagione, trofei e carriera in `localStorage`.
- **Audio e export**: suoni sintetizzati, certificato del verdetto con ritratto, timbro in ceralacca ed export PNG con cornice tartan.
- **IT/EN**, Project Shell condivisa del portfolio (tema, lingua, preferiti, condivisione), PWA offline con GLB, ritratti, font e Three.js locali.

## Asset e pipeline

```text
projects/horse-simulator/
├─ blender/build_royal_horse.py   # genera GLB + 4 ritratti
├─ models/royal-horse.glb          # ~253 KB, ~15k triangoli, nessuna texture
├─ img/horses/portrait-*.png       # baio, castano, morello, grigio
├─ fonts/                          # Cormorant Garamond + licenza OFL
├─ vendor/                         # Three.js r160 + GLTFLoader locali
├─ js/coats.js                     # palette mantelli e ritratti
├─ js/finish3d.js                  # scena 3D, animazione galoppo, fallback
└─ ...
```

Rigenerare gli asset:

```bash
blender --background --python projects/horse-simulator/blender/build_royal_horse.py
node tools/quality/generate-royal-derby-icons.mjs
```

Se il GLB non è disponibile, il fotofinish usa il cavallo procedurale di riserva.

## Dati e privacy

`royalderby_v1` contiene wallet, nomi, colori, jockey, carriera, classifica e preferenze; `royalderby.lang` la lingua. Nessun dato lascia il dispositivo e non ci sono richieste a CDN: Three.js, GLTFLoader, font e modello sono serviti dal progetto.

## Sviluppo e test

```bash
node --test projects/horse-simulator/tests/*.test.mjs
npx playwright test tools/quality/e2e/horse-simulator.spec.mjs
```

Gli hook `window.__DERBY__` espongono `simulateRace()`, `runFull`, `step`, `modelReady`, `modelKind` e `horseCount` per i test end-to-end.
