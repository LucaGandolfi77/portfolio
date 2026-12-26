# Lucevetro: progetto

Titolo scelto il 2026-12-26. Il titolo di lavoro era Vitralume: resta solo nel prefisso dei salvataggi (`vitralume.`) e nel nome interno per le prove.

## Regole
1. Pezzi da 2, 3 e 5 celle (mai 4) su una griglia 7×13. Alcuni sono di due colori, uno su dieci è di vetro chiaro.
2. I vetri dello stesso colore che si toccano si fondono in un corpo rigido. Un corpo senza appoggio cade intero.
3. Il pezzo atterra fuso. Con un tocco ogni cella cola nella sua colonna; senza tocco il pezzo si solidifica. La pausa c'è solo se colare cambia qualcosa.
4. Una lastra di un colore che unisce le due pareti si illumina e si libera, con i corpi fino a 3 celle che la toccano. Il vetro chiaro vale per ogni colore.
5. Satinato: ferma la luce; accanto a una lastra illuminata diventa vetro chiaro. Piombo: fisso, mai illuminato.

Punti: 10 per cella, altri 10 per ogni cella oltre la settima, 5 per scheggia; il totale si moltiplica per la catena e per le lastre illuminate insieme.
Livello: sale ogni 4 lastre. Dal livello 3 arrivano pezzi a due colori, dal 7 il quarto colore.

## Scelta della regola
Due regole provate con giocatori automatici su griglie simili (partite limitate a 200-250 pezzi):

| Regola | A caso | Solo il pezzo in mano | Anche il successivo |
|---|---|---|---|
| Luce fra le pareti (7×13, 3 colori, vetro chiaro) | circa 14 pezzi, quasi nessuna lastra | 41-58 pezzi | 200, il limite |
| Lastre che si rompono sotto il peso (8×13) | 17-22 pezzi, 10-17 lastre ogni 100 pezzi | 86-178 pezzi | 250, il limite |

Con il peso le lastre si rompevano anche giocando a caso. Con la luce conta di più la scelta. Sono simulazioni, non una prova di divertimento con persone.

## Grafica
`blender/tiles.py` rende normali, spessore, riflessi e luce sotto il vetro; `pack.sh` li unisce in due atlanti. Lo shader (`js/render/gl.js`) sceglie i quarti di tessera secondo i vicini, colora e rifrange lo sfondo. Anche i pannelli sono disegnati lì: Safari non accetta filtri SVG in `backdrop-filter`.
`blender/scene.py` rende sfondi e cornice. `blender/icons.mjs` disegna le icone con il pittore del gioco.

## Codice
`js/core/` regole pure a passi di 1/60 s, provate in Node · `js/render/` disegno · `js/input.js` · `js/audio.js` · `js/main.js` schermate e ciclo.
Il giorno del Vetro del giorno è la data locale del dispositivo.
