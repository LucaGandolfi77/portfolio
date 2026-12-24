# Scalpel 2

<!-- versioning:start -->
**Versione:** `1.2.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-24

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`1.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Nove operazioni a bordo della nave ospedale *Bonaccia*. Tutto si muove con il respiro del paziente: si lavora nella quiete tra un respiro e l'altro, oppure si chiede "Fermo" e si paga ogni secondo in ossigeno. Pensato per il telefono, gioca anche con mouse, in italiano e in inglese, senza rete.

È un'opera di fantasia: non insegna medicina.

## Avvio

Sito statico, nessuna compilazione. Dalla radice del repository: `node scripts/serve-site.mjs`, oppure qualunque server di file.

## Struttura

- `js/sim/` — simulazione pura a 60 passi al secondo, casualità con seme, nessun accesso al browser. `op.js` è l'operazione, `goals.js` i gesti, `duo.js` i due letti, `bot.js` le mani automatiche usate da test e guida.
- `js/data/ops/` — le operazioni come dati: tessuti, strumenti, fasi, scelte, battute. `js/data/story.js` la storia.
- `js/view/` — resa con three.js (`vendor/`, licenza MIT): fogli deformabili con fessura, sangue, strumenti.
- `js/ui/`, `js/audio/`, `js/session.js`, `js/watch.js`, `js/store.js`, `js/main.js` — interfaccia, suono, partita in corso, guardia di notte, salvataggio, avvio.
- `blender/`, `scripts/art.sh`, `scripts/pack.sh` — tutta l'arte si rigenera da qui.
- `docs/DESIGN.md` — il progetto; `docs/PROGRESS.md` — stato dei lavori.

Dopo aver aggiunto o tolto un file: `node scripts/sw-list.mjs` aggiorna l'elenco per l'uso senza rete.

## Test

```
node scripts/run-tests.mjs games/scalpel-2
cd tools/quality && npx playwright test scalpel2
```

## Salvataggio

`localStorage`, chiave `scalpel2_save`, versione 2. Un salvataggio della 0.1.0 viene copiato in `scalpel2_save_v0` e mai modificato.
