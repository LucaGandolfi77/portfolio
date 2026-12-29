# Rasputin

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Gioco d'azione steampunk in terza persona. Pietroburgo, 1916, in una storia alternativa del tutto inventata: la corte va a vapore, lo zar è una macchina e il Comitato della Buonanotte cerca da mesi di uccidere Rasputin, senza risultati. Tu sei Rasputin. Italiano e inglese; telefono in verticale o in orizzontale, tastiera e mouse, gamepad. Funziona senza rete.

La storia è di fantasia. Oltre a Rasputin compaiono alcune persone vissute davvero: la granduchessa Anastasia, Teffi, Anna Achmatova, Majakovskij, Prokof'ev e Malevič. Parlano soltanto, non combattono mai, e le loro battute sono inventate. Lo zar Vsevolod, la corte e i congiurati non sono mai esistiti.

L'**Album** raccoglie tredici fatti veri che si trovano giocando e dice sempre che cosa è vero e che cosa è inventato. Le fonti sono in [docs/FONTI.md](./docs/FONTI.md).

## La regola

Armi e magie usano la stessa pressione. Sparare la alza, lanciare una magia la scarica. Più è alta, più la magia è forte; in zona rossa diventa un **Prodigio**. Dopo una magia i colpi sono benedetti per qualche secondo. Se la lancetta arriva in fondo, l'arma si inceppa.

I segni di fuoco a terra mostrano gli attacchi in arrivo: schivando all'ultimo istante il tempo rallenta. A vita zero si può dire «No.» e rialzarsi, ma costa vita massima e rende più forte l'ultimo avversario.

In ogni luogo una stanza chiede qualcosa di diverso: carillon da distruggere, ghiaccio che cede, portali da schivare sul treno, leve da tirare in ordine, valvole da chiudere con la magia.

| | Telefono | Tastiera | Gamepad |
|---|---|---|---|
| Muoversi | pollice sinistro, ovunque | WASD o frecce | levetta sinistra |
| Sparare | tieni il manometro, trascina per scegliere il bersaglio | mouse, oppure J | RT |
| Schivare | pulsante | Spazio | A |
| Cambiare arma | pulsante | Q | LT |
| Magie | tre pulsanti | 1, 2, 3 | X, Y, B |
| Rialzarsi | «No.» | Invio | A |

## Dentro

- `src/data` numeri, luoghi, testi e storia; `src/sim` simulazione senza disegno (passo fisso, seme); `src/render`, `src/audio`, `src/ui` la leggono.
- `blender/` tutti i modelli, le animazioni e i luoghi, da script, senza interfaccia: `scripts/build-models.sh`, `scripts/build-place.sh <luogo>` (con la luce calcolata), `scripts/build-faces.sh`.
- `node scripts/dump-places.mjs` passa a Blender le misure dei luoghi: collisioni e scenografia nascono dagli stessi numeri.
- `node scripts/files.mjs` aggiorna l'elenco dei file nel service worker. `node scripts/balance.mjs [luogo] [partite] [difficoltà]` misura gli scontri con un finto umano; `node scripts/goals.mjs` le stanze con un compito.
- Prove: `node --test test/*.test.mjs` e `tools/quality/e2e/rasputin.spec.mjs` nel repository.
- `vendor/three.js` è three.js (licenza MIT in `vendor/LICENSE-three.txt`). Modelli, texture, musica, suoni e testi sono fatti per questo gioco.
- Progetto in [docs/DESIGN.md](docs/DESIGN.md), avanzamento in [docs/PROGRESS.md](docs/PROGRESS.md).
