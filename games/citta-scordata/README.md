# La Città Scordata / The Untuned City

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Avventura d'azione in terza persona, originale, in una Parigi di vapore e ottone. Undici anni fa il grande organo che teneva insieme la città si è spezzato: da allora le macchine lavorano a memoria. Colombe Achard, accordatrice con un orecchio solo, torna per capire chi l'ha rotto. Italiano e inglese, telefono, tastiera e mouse, controller. Funziona senza rete.

## Come si gioca

Ogni pezzo di una macchina ha una voce: grave ●, media ◆, acuta ▲. Tieni premuto il tiro: la nota sale. Lascia quando si accende la forma del pezzo. Le macchine non hanno salute ma una lancetta di pressione: a sinistra restano senza fiato e si smontano, a destra scoppiano. Un pezzo rotto toglie una capacità e lascia una canna aperta che si può ancora colpire. Chi conosce tutte le voci di una macchina può accordarla.

| | Telefono | Tastiera | Controller |
|---|---|---|---|
| Muoversi, guardare | metà sinistra, metà destra | WASD, mouse | levette |
| Mirare e tirare | tieni il pulsante grande | tasto sinistro | RT |
| Scatto, chiave, accucciarsi | pulsanti | Spazio, F, C | B, X, R3 |
| Diapason | pulsante | Q | LB |
| Attrezzo; ruota | tocco; tieni premuto | X, 1-4; Tab | RB; giù |
| Azione | pulsante al centro | E, R | A, Y |
| Tisana, essenza | pulsanti | H, Z | su, destra |
| Taccuino, mappa | in alto a destra | Esc, M | Start, Select |

## Dentro

- `src/data` numeri, testi, città; `src/sim` simulazione senza disegno (passo fisso, seme); `src/render`, `src/audio`, `src/ui` leggono la simulazione.
- `blender/` modelli, scheletri e animazioni da script: `scripts/build-models.sh [nomi]` (Blender, senza finestra) riscrive `models/`.
- `node scripts/files.mjs` aggiorna l'elenco dei file nel service worker. `node scripts/hunts.mjs` misura le cacce con un finto umano.
- Prove: `node --test test/*.test.mjs`, e `tools/quality/e2e/citta-scordata.spec.mjs` nel repository.
- `vendor/three.js` è three.js (licenza MIT in `vendor/LICENSE-three.txt`). Tutto il resto è fatto per questo gioco.
- Design in [docs/DESIGN.md](docs/DESIGN.md), avanzamento in [docs/PROGRESS.md](docs/PROGRESS.md).
