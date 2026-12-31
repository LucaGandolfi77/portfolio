# Notre Jardin

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un gioco tranquillo tratto da *Candide, ou l'Optimisme* di Voltaire (1759). Si coltiva il piccolo podere vicino a Costantinopoli dove il romanzo finisce; una scatola ottica accanto al tavolo riapre, uno alla volta, otto ricordi del viaggio. Italiano e inglese, con le citazioni sempre anche in francese. Telefono in verticale o in orizzontale, oppure mouse. Funziona senza rete.

## La regola

I fatti del libro non cambiano mai. Si sceglie che cosa notare, i piccoli gesti che il libro non racconta e che cosa portare a casa. Ogni ricordo si può guardare con gli occhiali di Pangloss, con la lente di Martin o a occhi nudi, e lascia un seme:

- **fiori** (Pangloss): chiamano le api, e le aiuole accanto danno più frutti;
- **erbe amare** (Martin): riparano le aiuole accanto, che non seccano;
- **frutti** (Candido): servono per la tavola e per la barca di Cacambo.

Dopo ogni ricordo si sceglie l'aiuola in cui piantare quel seme: quello che sta accanto conta. Qualche mattina una nuvoletta segna due vicini che parlano: sono quindici piccole scene, scritte da noi, quasi tutte dopo la fine del libro. Non si perde, non c'è fretta, non ci sono punti. Dopo la fine del libro restano ordini, ricette, arredi, stagioni, ricordi da rileggere e il quaderno delle citazioni.

## Che cosa è di Voltaire e che cosa no

Le frasi su carta chiara, con il francese, sono di Voltaire: edizione Garnier (1877-79), pubblico dominio, da Wikisource. `node scripts/check-quotes.mjs` confronta ogni citazione parola per parola con il testo; il risultato è in [docs/quotes-checked.json](docs/quotes-checked.json). Le traduzioni sono nostre. Tutto ciò che appare su legno scuro è scritto per il gioco, compresa la lettera da Roma. Ciò che è stato lasciato fuori, e perché, è in [docs/DESIGN.md](docs/DESIGN.md) e nel quaderno del gioco.

## Dentro

- `src/logic.js` le regole, senza disegno; `src/data` parole, citazioni, letture; `src/app` orto e scatola ottica; `src/scenes` gli otto luoghi e il finale; `src/render` e `src/audio.js` immagini e suoni.
- `blender/run.sh people|garden|sets [nome…]` rifà i modelli in `models/`, senza interfaccia. `node scripts/thumbs.mjs` e `node scripts/icons.mjs` ridisegnano le immagini piccole e le icone.
- `node test/scenes.mjs [chromium|webkit] [390x844] [it|en] [id,…|all]` recita le piccole scene dell'orto e ne affianca le immagini in `tmp/`. Quando possono accadere lo dice `BEATS` in `src/logic.js`; che cosa vi si dice e si fa, `src/data/beats.js`.
- `node test/realtime.mjs chromium|webkit <ricordo>` prova un ricordo alla velocità vera.
- `node scripts/files.mjs` aggiorna l'elenco dei file nel service worker.
- Prove: `node --test test/*.test.mjs`; `node test/play.mjs [chromium|webkit] [390x844] [pangloss|martin|candide|misto] [it|en] [--shots cartella]` gioca tutto il libro; `tools/quality/e2e/candide.spec.mjs` nel repository.
- `vendor/three.js` è three.js (licenza MIT in `vendor/LICENSE-three.txt`). Modelli, musica, suoni e testi non di Voltaire sono fatti per questo gioco.
