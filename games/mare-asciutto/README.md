# Mare Asciutto

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Gioco di tiro da lontano, originale. Il mare se n'è andato quarant'anni fa; il faro è rimasto. Nives, l'ultima guardiana, ha messo la lente del faro su un fucile ad aria e difende l'acqua di tutti da una Compagnia che la porta via con navi a ruote. Nessuno muore: i dardi sono di sale. Luoghi, storia, gente e macchine sono inventati.

## Come si gioca

Guarda, aspetta, trattieni il fiato, lascia andare. Il vento sposta il dardo, la distanza lo abbassa, chi corre va anticipato.

| | Telefono (orizzontale) | Mouse e tastiera | Gamepad |
|---|---|---|---|
| Mirare | trascina ovunque | mouse, oppure frecce | levette |
| Cannocchiale | pulsante | tasto destro, Spazio o E | LT o B |
| Fiato e fuoco | tieni Fuoco, lascia per sparare; scivola sulla × per annullare | tieni Maiusc, poi tasto sinistro o F (il primo clic cattura il mouse) | LB, poi RT o A |
| Ingrandire | pizzica, o + e − | rotella, X e Z | croce su e giù |
| Cambiare colpo | tre pulsanti | 1, 2, 3 | RB |
| Binocolo | pulsante | B | Y |
| Cambiare appostamento | Spostati | Q | croce di lato |

- **Sale** incrosta le persone per un po'. **Punta** buca gomme, motori e barili. **Fischio** attira l'attenzione altrove.
- **Mira guidata**: un segno mostra dove arriverà il dardo, corsa e vento compresi. **Assistita**: tacche e vento, senza segno. **Occhio nudo**: si regola anche l'alzo.
- **Il Bollettino** dà ogni giorno una missione uguale per tutti.

## Dentro

- `src/sim` simulazione senza disegno (passo fisso, seme); `src/data` capitoli, luci, testi; `src/render`, `src/audio`, `src/ui` la leggono soltanto.
- `blender/` tutti i modelli, le animazioni e le luci, da script e senza interfaccia: `scripts/build-models.sh [nome]` (`MARE_DRAFT=1` per una prova veloce), `scripts/bake-light.sh [luce]`, `blender/flipbook.py` per lo scoppio.
- `node scripts/files.mjs` aggiorna l'elenco dei file nel service worker. `node scripts/balance.mjs [capitolo] [partite] [guidata|assistita|occhio] [nuovo|medio|esperto]` misura la difficoltà con un finto umano.
- Prove: `node --test test/*.test.mjs` e `tools/quality/e2e/mare-asciutto.spec.mjs` nel repository (`MARE_BROWSER=webkit` per WebKit).
- `vendor/three.js` è three.js (licenza MIT in `vendor/LICENSE-three.txt`). Modelli, texture, musica, suoni e testi sono fatti per questo gioco.
- Progetto in [docs/DESIGN.md](docs/DESIGN.md).
