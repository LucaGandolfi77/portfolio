# Stato dei lavori

Aggiornato: 2026-12-23, versione 0.9.0. Ramo `claude/pocket-wild-3d-1c87d1`, basato su `origin/main` (af0a8242). Non pubblicato.

## Fatto

- Regole, grafica, 20 creature, 6 regioni, 6 guardiani, base, costruzione, idee, Notti Bianche, finale con titoli di coda, italiano e inglese.
- App senza rete, icone, catalogo, prove in Node e nel browser.

## Come riprendere

- Server locale: `python3 -m http.server 4391` dalla radice del repo, poi `http://127.0.0.1:4391/projects/pocket-wild/?nosw`.
- Modelli: `GLTFPACK=<percorso di gltfpack/cli.js> blender/build.sh <cartella temporanea>`; poi `scripts/icons.mjs` (serve `PW=<tools/quality/package.json con node_modules>`).
- `window.__pw` espone l'app alle prove (`__pw.sim`, `__pw.view`, `__pw.panels`).
- `sim.spawnT` regola ogni quanto compaiono creature e guardiani: nelle prove va messo a 0 per farli comparire subito.

## Misure (emulazione di iPhone 13 su Mac, non un telefono vero)

58–60 fps in tutte le regioni, 1,1–2,1 ms di CPU per fotogramma, 39–133 chiamate di disegno, fino a 420 mila triangoli.

## Bilanciamento misurato con un giocatore simulato (difficoltà normale)

- Guardiani: 42–230 secondi, quasi sempre vinti al livello previsto. «Inverno» si perde spesso senza schivate precise.
- Notti Bianche: con il giocatore presente si vincono; senza difese e senza giocatore a volte si perdono.

## Non verificato

- iPhone vero: fluidità, calore, audio, bordi sicuri, installazione.
- Musica ascoltata da una persona.
- Una partita intera giocata di seguito da una persona.
