# Stato di Mare Asciutto

Aggiornato il 2026-12-29, versione 0.1.0.

**Fatto:** otto capitoli, due finali, Bollettino giornaliero, tre livelli di aiuto, tre livelli di avversari, italiano e inglese, musica e suoni sintetizzati, funzionamento offline.

**Misure** (Apple M1, schermo da telefono a densità 3, GPU obbligata a finire ogni fotogramma; non è un iPhone):

| Qualità | A occhio | Nel cannocchiale | Durante lo scoppio | Chiamate | Triangoli |
|---|---|---|---|---|---|
| Media (telefoni) | 4,4 ms | 3,7 ms | 4,2 ms | 84–120 | 197–238 mila |
| Alta | 6,6 ms | 4,8 ms | 6,0 ms | 90–122 | 282–300 mila |

**Finto giocatore:** con la mira guidata completa ogni capitolo quasi sempre, a occhio nudo almeno metà delle volte; nel Bollettino vince al primo tentativo il 94% dei giorni del 2027, e ogni giorno ha almeno un modo di vincere (a volte cambiando appostamento).

**Da provare a mano:** iPhone vero (fluidità, calore, giroscopio), suoni a orecchio, difficoltà con giocatori veri.

**Regole da ricordare**

- Le mani si disegnano nello stesso passaggio della scena (`src/render/hands.js`): un secondo passaggio costa circa 3 ms.
- Il segno della mira guidata è un angolo rispetto alla canna, ridisegnato a ogni fotogramma: non salvarlo come punto sullo schermo.
- Dopo aver aggiunto o tolto file: `node scripts/files.mjs`.
