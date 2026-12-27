# Quota Quattro

Quattro in fila, di rifugio in rifugio: tavola di legno in 3D, pedine di quarzo e di smalto, sei statuine intagliate da battere.
La cartella e l'indirizzo restano `games/forza4/` per non rompere i collegamenti. Titolo provvisorio.

- **Il cammino:** sei rifugi, sei avversari con un modo di giocare diverso, tre fiocchi ciascuno.
- **Classica** (regole pure) o **Disgelo**: la riga in basso, quando è piena, si scioglie e tutto scende di un passo.
- **Consiglio** che spiega il perché, **Rivedi** che trova il momento decisivo, **Problema del giorno**, **In due** sullo stesso telefono.
- Italiano e inglese, tastiera e lettore di schermo, uso completo senza rete, tavola piatta se il 3D non c'è (`?view=flat` per provarla).

Documenti: [progetto](./docs/PROGETTO.md) · [avanzamento e misure](./docs/AVANZAMENTO.md).
Prove: `node scripts/run-tests.mjs games/forza4` e `tools/quality/e2e/quota-quattro.spec.mjs`.
Modelli e immagini: `BUILD_TMP=<cartella> games/forza4/blender/build.sh`. Problemi: `node games/forza4/tools/make-puzzles.mjs`. Forza degli avversari: `node games/forza4/tools/ladder.mjs`.

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-27

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->
