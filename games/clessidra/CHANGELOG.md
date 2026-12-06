# Changelog — Clessidra

## [0.2.0] - 2026-12-06

### Added

- Atto II "Il Mare che ricorda": Dune dei Diari con l'osservatorio e le statue della Dodicesima, Saline Bianche con la stazione del Consiglio, Bocca della Gola.
- Atto III "L'Archivio delle Voci": Pendici del Monte e Archivio delle Voci, fino ai titoli di coda.
- Ottavio Remi, cartografo per metà di vetro: Inchiostro, Rilievo (mappa il nemico: +25% danno e punti deboli visibili), Tratteggio, Bussola, Punta secca, Cartografia, albero di 7 nodi. Prende il posto di Bruno nel gruppo.
- Tre boss nuovi: La Gola (lanterna da spegnere con la Mira, onde doppie, richiami), il Cantore di Bruno e il Rovescio, boss finale col collo di vetro da incrinare.
- Cinque nemici nuovi: Lucerna, Risucchio, Bilancia, Ingranaggio, Eco.
- La Notte di Bruno, la Campana di Bruno (Vetrino unico), le scelte Speranza/Rancore e due finali: rompere la Clessidra o lasciare che Ninì resti, con epiloghi diversi secondo la Speranza.
- Vetrini Lente d'Osservatorio e Cristallo di sale; scene di legame con Ottavio al bivacco.
- Grafica Blender nuova: Ottavio, Bruno di vetro e di sabbia, cinque nemici, due boss in due stati, dieci tile, porte e barattoli di voci, cinque arene e la mappa allargata.
- Quattro brani originali: Diari, Voci, Il Rovescio, Rispondete.
- Prove automatiche `tests/s15.txt` … `tests/s23.txt`: passaggio all'Atto II, tutto l'Atto II e l'Atto III con entrambi i finali.

### Changed

- Sulla mappa il cursore va da solo sulla meta appena aperta e ignora una direzione ancora premuta all'uscita da una zona.
- Gli attacchi veloci dei nuovi nemici lasciano almeno 14 frame tra un colpo e l'altro, così ogni colpo si può parare.
- Il salvataggio ha un formato nuovo (64 flag): le partite della 0.1.0 non si caricano.
- Fine dell'Atto I: il cartello ora annuncia l'Atto II.
- Boss più corti: La Gola 1100 PV, il Cantore di Bruno 1000, il Rovescio 1600.

### Fixed

- Il controllo del salvataggio includeva sé stesso: ogni salvataggio risultava rovinato e il titolo non mostrava "Continua".
- Un personaggio che compare in scena sopra Tessa non la blocca più sul posto (Bruno di vetro dopo la Notte).
- Dopo l'Atto II il cursore della mappa va sul Monte, che porta alle Pendici.

### Removed

- Fiasco, il quinto personaggio previsto dal piano: con tre posti in squadra non aveva spazio.

## [0.1.0] - 2026-12-06

### Added

- Prima versione per Game Boy Advance (ROM `clessidra.gba`, 571 KB): Atto I "La Traversata" giocabile dal prologo al boss e al finale d'atto.
- Mondo, storia e personaggi originali: Vetraria, il Mare Fermo, la Clessidra che ogni anno abbassa il numero; Tessa, Bruno e Ninì.
- Battaglie a turni reattive: anelli a tempo (Perfetto/Buono/Mancato), Fiato, schivata (A), parata (B) e contrattacco, salto (Su) sulle onde, colpi rossi che non si parano.
- Mira libera con punti deboli e corazze, Crepa e stato Infranto; barre vita e Crepa sui nemici.
- Classi diverse: Calore e Fusione di Tessa, note e accordi di Bruno, Granelli, Riavvolgi e Tempo in prestito di Ninì.
- Vetrini da equipaggiare e condividere, Riflessi imparati dopo 4 vittorie, albero di 7 nodi per eroe, attributi.
- Mappa del mondo, cinque zone esplorabili, nemici visibili, scrigni, lanterne (salvataggio), bivacco con scene di legame.
- Boss "Sagrestano di Sabbia" in due fasi, con campana che si incrina e richiami.
- Grafica resa in Blender senza interfaccia e convertita alla palette GBA; musica e effetti sui canali DMG.
- Modalità "Tempismo facilitato" dal titolo.
- Prova automatica: `tests/run.sh` gioca da solo fino alla fine dell'Atto I in libmgba e salva le schermate.
