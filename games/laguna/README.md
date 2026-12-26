# Mezzacqua

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-26

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un villaggio di laguna, quattro campane al giorno e una ruota. A ogni campana si decide se l'acqua è bassa, mezza o alta: cambia dove si può andare, cosa si trova, chi si incontra. Gioco originale, in italiano e in inglese, pensato per il telefono, anche senza rete. Titolo provvisorio.

Nato dal rifacimento completo di un vecchio esperimento 3D (`games/animal-crossing`, che ora rimanda qui): di quello non è rimasto niente, né nomi, né codice, né grafica.

## Comandi

Trascinare il dito ovunque per camminare, oppure toccare un punto o una persona. Il pulsante grande fa la cosa più vicina. Due dita per lo zoom. Con la tastiera: frecce o WASD, spazio per agire, B borsa, Q quaderno, M mappa, Esc per chiudere.

## Struttura

- `src/sim/`: simulazione pura, con seme, senza schermo. `world.js` è la laguna (altezze, livelli, percorsi), `sim.js` il gioco, `save.js` i salvataggi.
- `src/data/`: abitanti, battute, storia, oggetti, specie.
- `src/render/`: resa con three.js (`vendor/`, licenza MIT).
- `src/app/`: avvio, interfaccia, comandi, suono generato.
- `blender/build.sh`: rigenera tutti i modelli in `models/` (Blender 5 senza finestra, poi `scripts/pack.mjs`).
- `docs/DESIGN.md`: il progetto in una pagina e il confronto con la marea automatica.

Dopo aver aggiunto o tolto un file: `node scripts/sw-list.mjs`.

## Salvataggi

`localStorage`, chiave `laguna.save.v1` con copia di scorta. Chi giocava al vecchio esperimento trova nella borsa un regalo ricavato da ciò che aveva raccolto; il vecchio salvataggio non viene toccato.

## Test

```
node --test games/laguna/test/laguna.test.mjs
node games/laguna/test/e2e.mjs chromium
node games/laguna/test/e2e.mjs webkit
```
