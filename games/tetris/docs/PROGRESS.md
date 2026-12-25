# Avanzamento

## Stato (2026-12-25): 0.2.0 completa, da pubblicare
Tutte le modalità sono giocabili, in italiano e inglese.

## Misure
Mac M1 molto occupato da altri lavori (carico 24-61), schermo 390×664 a densità 3, disegno a 2,5.

| | Chromium | WebKit |
|---|---|---|
| Disegno di un fotogramma, nostro metodo | 2,7 ms | 3 ms |
| Stessa griglia in three.js con vetro in tempo reale | 9,7 ms | 8 ms |
| Fotogrammi al secondo in gioco | 58 | 59 |
| Con CPU rallentata 4 e 6 volte | 60 | non disponibile |
| Dall'evento alla fine del disegno, mediana / 95% | 8,8 / 14,8 ms | 9 / 15 ms |

Primo caricamento: circa 340 KB (limite scelto: 3 MB). Senza rete provato con il server spento, nei due motori.
Contrasto del testo: almeno 5,4:1; titolo grande 3,8:1.
Vetro sul campo vuoto: almeno 3,3:1 nelle due tavolozze. Segni dentro il vetro: con "segni forti" almeno 4:1 nei quattro colori; con i segni normali circa 2-3:1. Con la tavolozza chiara i quattro colori restano distinti nelle tre forme simulate di daltonismo; con quella normale mare e corallo si somigliano per chi non vede il rosso, e li distingue il segno.

## Non verificato
iPhone vero e simulatore iOS, gamepad fisico, ascolto dei suoni, partite di persone, durata della batteria.

## Riprendere
File pesanti e script di prova: `/Volumes/PortableSSD/portfolio-glass-blocks-tmp`.
Vetrate nuove: vanno in `js/puzzles.js` con una soluzione; `test/puzzles.test.mjs` la gioca davvero.
