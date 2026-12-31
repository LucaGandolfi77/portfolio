# Stato di Mare Asciutto

Aggiornato il 2026-12-29, versione 0.1.0.

**Fatto:** otto capitoli, due finali, Bollettino giornaliero, tre livelli di aiuto, tre livelli di avversari, italiano e inglese, musica e suoni sintetizzati, funzionamento offline.

**Misure** (Apple M1, schermo da telefono a densità 3, GPU obbligata a finire ogni fotogramma; non è un iPhone):

| Qualità | A occhio | Nel cannocchiale | Durante lo scoppio | Chiamate | Triangoli |
|---|---|---|---|---|---|
| Media (telefoni) | 4,9 ms | 4,4 ms | 4,4 ms | 84–120 | 230–286 mila |
| Alta | 5,3 ms | 4,7 ms | 5,5 ms | 90–122 | 322–340 mila |

**Finto giocatore:** con la mira guidata completa ogni capitolo quasi sempre, a occhio nudo almeno metà delle volte; nel Bollettino vince al primo tentativo il 94% dei giorni del 2027, e ogni giorno ha almeno un modo di vincere (a volte cambiando appostamento).

**Da provare a mano:** iPhone vero (fluidità, calore, giroscopio), suoni a orecchio, difficoltà con giocatori veri.

**Regole da ricordare**

- `blender/skin.py` cuoce due immagini per file: `_c` colore, `_n` rilievo (rosso e verde) e ruvidità (blu). La seconda serie di UV è l'atlante; dove vale -1 (diga, cespugli) il modello usa i colori dei vertici.
- `lib.DETAIL` costruisce una seconda volta il modello, molto più fitto, solo per cuocerlo su quello leggero: viti, corde e incisioni (`screw`, `cord`, `relief`, `knurl` in `kit.py`) esistono solo lì.
- Le mani si disegnano nello stesso passaggio della scena (`src/render/hands.js`): un secondo passaggio costa circa 3 ms.
- Il segno della mira guidata è un angolo rispetto alla canna, ridisegnato a ogni fotogramma: non salvarlo come punto sullo schermo.
- Dopo aver aggiunto o tolto file: `node scripts/files.mjs`.
