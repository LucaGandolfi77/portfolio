# Proposta: vetrina, doppioni e archivio dei giochi

**Approvata e applicata il 29 novembre 2026.** Gli elenchi sono in `assets/js/catalog-data.js`
(`showcase`, `archive`, `addOns`): per spostare un gioco basta spostare il suo id.

Niente viene cancellato: "archivio" vuol dire che il gioco resta raggiungibile dal suo link e dalla
pagina Arcade, ma in una sezione richiusa in fondo, non tra le schede in evidenza.

Stato attuale: 127 voci nel catalogo giochi, 46 in evidenza e 81 no. La pagina Arcade su telefono
è lunga circa 32.000 px.

## 1. Vetrina (8 opere, in alto nella home e nell'Arcade)

| # | Gioco | Perché |
|---|---|---|
| 1 | Ultimo Colore | RPG a mondo aperto in 3D, Blender, storia: il pezzo più ambizioso |
| 2 | Bar Blu | narrativa, scrittura, atmosfera |
| 3 | Shake Me | 112 cocktail IBA, fisica del telefono, rifinito |
| 4 | Agente Zero | sport immediato, si capisce in 3 secondi |
| 5 | Italy 3D Flight Sim | 3D con dati reali |
| 6 | Piano Fall | musica, 54 canzoni |
| 7 | Esposta | educativo, 12 capitoli |
| 8 | Mani d'Oliva | partita breve, perfetto da telefono |

Riserve: Seba, Morfalia, De Rerum Gatta, BUCIO, Echoes of the Last Dawn.

## 2. Doppioni: una versione resta, le altre in archivio

| Tieni | Archivia | Nota |
|---|---|---|
| `italy-3d-flight-sim` | `italy-flight-sim`, `italy-2d-flight-sim`, `italy-glight-sim` | `glight` è un refuso |
| `rpg-game` | `rpg` | |
| `pinball-game` | `pinball` | |
| `airhockey-classic` | `air-hockey` | |
| `watermelon-merge` | `watermelon-classic`, `watermelon-fall` (×2), `watermelon` | **due voci hanno lo stesso id `watermelon-fall`**: i preferiti si mescolano |
| `scalpel-2` | `scalpel` | |
| `slot-collect` | `slot-machine` | |
| `yatzee` | `yatzee-solo` | oppure unirli in un gioco con due modalità |
| `borgo-pwa` | `borgo-gta-pwa`, `borgo-notte-stagioni` | da decidere: forse sono tre capitoli diversi |
| `csi-milano`, `csi-fidenza` | `csi-fidenza-dlc01`, `csi-fidenza-dlc02` | i DLC dentro la scheda di CSI: Fidenza |

## 3. Nomi di giochi o marchi commerciali: rinominare o archiviare

Questi titoli usano nomi registrati da altri. In un portfolio pubblico è un rischio e
contraddice la regola "giochi originali". Propongo di **archiviarli subito** e, per quelli
che ti piacciono, dare un nome e una grafica nuovi in un secondo momento.

`animal-crossing`, `brawl-stars`, `clash-royale`, `geometry-dash`, `flappy-bird`,
`space-invaders`, `tetris`, `pokemon`, `pokemon-game`, `pokedex`, `pokedex-game`,
`pokopia-clone`, `taboo`, `guess-who`, `uno-online`, `battleship`.

## 4. Classici e piccoli esperimenti: tutti in archivio

Restano giocabili ma escono dalla lista principale: `3d-game`, `cdd`, `mystic-quest`,
`aviator`, `battlelands`, `card-collector`, `drinking-game`, `pixel-runner`, `shotmind`,
`sky-ace`, `warship`, `snake`, `memory`, `math-duel`, `tokyo`, `farkle`, `goose`,
`visual-novels`, `webgl-diagnostics` (è uno strumento: va tra i progetti), `wikipedia`,
`card-games`, `coloring-book`, `friends-tycoon`, `blackhole-orbit`, `space-universe`,
`voidbound`, `arcade-lab`, `neon-kart`, `city-sim`, `tamagotchi`, `precision-skating`.

Restano nella lista principale anche se non in vetrina: carte e tavolo italiani
(`briscola`, `scopa`, `dama`, `chess`, `backgammon`, `forza4`, `poker`, `blackjack`, `shogi`,
`quantum-tictactoe`, `tower-defense`), `orto-magico`, `referendum-game`, `votopoli`, `scalpel-2`.

## Risultato atteso

- Lista principale dell'Arcade: circa **60 giochi** invece di 127, con le 8 opere in testa.
- Archivio: circa **65 voci**, in una sezione richiusa, sempre raggiungibili.
- Su telefono la pagina Arcade passa da circa 32.000 px a circa 14.000 px.

## Com'è andata

- Lista principale: 66 giochi (8 in vetrina). Archivio: 60. WebGL Diagnostics è passato ai progetti.
- Pagina Arcade su telefono: circa 16.000 px.
- Home: la sezione giochi mostra le 8 opere; gli altri in evidenza sono dietro un pulsante.
- I tre Borgo restano tutti nella lista principale: la scelta era "da decidere".
- I due DLC di CSI: Fidenza si aprono dai pulsanti sotto la sua scheda.
