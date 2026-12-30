# Mezzacqua

<!-- versioning:start -->
**Versione:** `0.5.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.5.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un villaggio di laguna, quattro campane al giorno e una ruota. In qualsiasi momento si decide se l'acqua è bassa, mezza o alta: cambia dove si può andare, cosa si trova, chi si incontra. Gioco originale, in italiano e in inglese, pensato per il telefono, anche senza rete. Titolo provvisorio.

Nato dal rifacimento completo di un vecchio esperimento 3D (`games/animal-crossing`, che ora rimanda qui): di quello non è rimasto niente, né nomi, né codice, né grafica.

## Comandi

Trascinare il dito ovunque per camminare, oppure toccare un punto o una persona. Il pulsante grande fa la cosa più vicina. Due dita per lo zoom. Con la tastiera: frecce o WASD, spazio per agire, B borsa, Q quaderno, M mappa, Esc per chiudere.

## Struttura

- `src/sim/`: simulazione pura, con seme, senza schermo. `world.js` è la laguna (altezze, livelli, percorsi), `sim.js` il gioco, `missions.js` le missioni, `calendar.js` feste e marea, `events.js` temporali e altri avvenimenti, `bonds.js` confidenze, regali e visite, `works.js` i lavori del paese, `save.js` i salvataggi, `backup.js` le copie in un file.
- `src/data/`: abitanti, battute, storia, missioni (`quests.js`), luoghi e missioni di fuori (`far.js`, `farfolk.js`), avvenimenti (`events.js`), feste (`feasts.js`), confidenze (`bonds.js`), lavori del paese (`works.js`), oggetti, specie.
- `src/render/`: resa con three.js (`vendor/`, licenza MIT).
- `src/app/`: avvio, interfaccia, comandi, suono generato (`places.js`: un suono per ogni posto), filmato d'apertura (`film.js`).
- `media/`: il filmato, in verticale e in orizzontale. Si scarica solo quando serve e non fa parte della copia senza rete. Per rifarlo servono ffmpeg e Python con numpy: `scripts/film.mjs` gira le scene con il gioco stesso, `scripts/film/music.py` calcola musica e rumori, `scripts/film/cut.sh` monta.
- `blender/`: `kit.py` (attrezzi), `parts.py` (muri, tetti, alberi), `world.py`, `outer.py` e `ring.py` (luoghi), `people.py`, `fauna.py`, `feste.py`. `blender/build.sh` rigenera tutti i modelli in `models/` (Blender 5 senza finestra, poi `scripts/pack.mjs`).
- `docs/DESIGN.md`: il progetto in una pagina e il confronto con la marea automatica.

Dopo aver aggiunto o tolto un file: `node scripts/sw-list.mjs`.

## Salvataggi

`localStorage`, chiave `laguna.save.v1` con copia di scorta. Dal menu si salva una copia in un file e si riprende da lì; la partita sostituita resta in `laguna.save.v1.before`. Le partite della 0.1, della 0.2 e della 0.3 si aprono ancora (`test/fixtures/` lo prova). Chi giocava al vecchio esperimento trova nella borsa un regalo ricavato da ciò che aveva raccolto; il vecchio salvataggio non viene toccato.

## Test

```
node --test games/laguna/test/*.test.mjs
node games/laguna/test/e2e.mjs chromium storia
node games/laguna/test/e2e.mjs chromium missioni
node games/laguna/test/e2e.mjs chromium anno
node games/laguna/test/e2e.mjs chromium eventi
node games/laguna/test/e2e.mjs chromium legami
node games/laguna/test/e2e.mjs chromium notte
node games/laguna/test/e2e.mjs webkit storia
node games/laguna/test/e2e.mjs webkit missioni
node games/laguna/test/e2e.mjs webkit anno
node games/laguna/test/e2e.mjs webkit eventi
node games/laguna/test/e2e.mjs webkit legami
node games/laguna/test/e2e.mjs webkit notte
node games/laguna/scripts/pace.mjs 3
```
