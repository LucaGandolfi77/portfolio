# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.4.0] - 2026-12-13

### Added
- Coda intera: un unico tubo morbido che segue una curva fino alla punta, con sei ossa e un'onda che scende lungo la coda quando scodinzola (prima erano tre palline staccate). Vale anche per il modello di riserva senza Blender.
- Corpo fuso in Blender: testa, collo, zampe e coda non sono più sfere sovrapposte ma un'unica superficie morbida (metaball), scheletrata dai campi delle singole forme.
- Occlusione ambientale cotta nei vertici: ombre morbide sotto il mento, tra le zampe e alla radice della coda, e un leggero alone caldo sul bordo del pelo (rim light).
- Le icone dell'app sono state ricalcolate con i nuovi modelli.

### Changed
- I modelli degli animali pesano circa 1 MB e 8–10 mila triangoli ciascuno (budget alzato a 1,4 MB / 11 mila triangoli).
- Le deformazioni (Alto/Basso, Ciccione/Snello, Muso, Coda arricciata, Pelo) sono ora continue tra le parti e non più a gradini.

## [0.3.0] - 2026-12-13

### Added
- Concerto con tre brani (ninna nanna, polka, galoppo) che si sbloccano giocando; punteggio normalizzato tra i brani.
- Opzioni di accessibilità: tempi rilassati per il concerto, correzione dei tempi (latenza) da -100 a +150 ms, testo più grande e più scuro.
- Feste: settimana dei brividi (Halloween), feste d'inverno e settimana delle uova (Pasqua, calcolata ogni anno) con ghirlanda, bonus ai giochi e cappelli in vendita solo in quei giorni.
- Suggerimenti al primo avvio: il pulsante ✨ pulsa finché non si apre il menu e le voci mai aperte portano il cartellino «nuovo».
- Alberi, cespugli, panchina, fiori, cucce, tiragraffi e felce modellati in Blender (`models/items.glb`).
- `test/e2e-soak.mjs`: prova di durata che controlla le risorse GPU dopo molte partite.

### Fixed
- Perdita di risorse GPU nelle passeggiate (e con ospiti e cuccioli appena nati): le texture delle ossa degli animali rimossi non venivano liberate.
- Caccia al tesoro: la visuale mostrava solo una parte del campo e il titolo andava a capo.
- Diario fotografico: limite per foto e dimensione totale, messaggio se la memoria è piena.

## [0.2.0] - 2026-12-13

### Added
- Tratti di carattere (due per animale), album di 29 figurine e profilo «Chi sono».
- Cucina con cinque ingredienti e sei piatti con bonus a tempo; ingredienti in premio dai mini-giochi.
- Famiglia: uovo, cova e schiusa con mantello e tratti ereditati dai genitori.
- Visite con codici amico (nessun server), con premio una volta al giorno per ospite.
- Diario fotografico con cornici (salvataggio e condivisione), sarto per il mantello, accessori per il viso, ninna nanna con timer.
- Tre nuovi mini-giochi: pesca allo stagno, concerto, caccia al tesoro.
- Stagioni visive (erba, alberi, foglie, neve, ghirlande), eventi per ogni giorno della settimana, articoli stagionali e sconto della domenica.
- Vibrazione tattile (disattivabile), mix audio migliorato (compressore, riverbero della musica, voci in primo piano).
- Cappelli, cesto dell'uovo, forziere, paperella e ninfee modellati in Blender (`models/items.glb`).

### Changed
- Il salvataggio passa alla versione 2 (migrazione automatica; gli occhiali passano allo spazio «viso»).
- Un widget per la schermata Home non è possibile in una PWA: resta la scena di bentornato al rientro.

## [0.1.0] - 2026-12-12

### Added
- Prima versione giocabile (beta): adozione di cuccioli e gattini (otto razze originali per specie, colori e nome), fino a quattro animali insieme.
- Cura nel tempo reale: coccole, spazzola, bagnetto con schiuma e risciacquo, cibo, acqua, nanna; i bisogni cambiano piano piano anche a gioco chiuso, gli animali si offendono ma non muoiono mai; ricompensa giornaliera e scena di bentornato.
- Addestramento con gesti (su, destra, cerchio, giù, zig-zag) e premi: sit, zampa, giro, rotolo, finto morto per i cani; salto, dai il cinque e altri per i gatti.
- Cinque mini-giochi: lancio del frisbee, caccia al puntino, percorso agility, nascondino, passeggiata al parco.
- Negozio, decorazione della stanza, cappelli e collari; giorno/notte e meteo reale dalla finestra.
- Modelli 3D di cane e gatto creati con Blender (scheletro, 24 animazioni, espressioni), con ripiego procedurale se i file non si caricano.
- PWA per iPhone in verticale: area sicura, niente scroll né zoom accidentale, offline completo, inglese e italiano.
