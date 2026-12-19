# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.13.0] - 2026-12-19

### Added

- La nebbia della Bassa: nelle mattine d'autunno e d'inverno la nebbia fitta scende a 60-70 metri di visibilità. I lampioni restano accesi, le auto rallentano con i fendinebbia, i suoni si attutiscono e il tabellone della stazione segna «ritardo 10' per nebbia». Nuova storia di strada: Rita ti chiede di portare una cliente in stazione nel nebbione, seguendo la minimappa.
- La stazione all'ora dei pendolari: alle 7 e alle 18 le banchine si riempiono, la gente sale e scende dai treni e le bici riempiono le rastrelliere. La voce degli annunci legge i treni veri del tabellone («Regionale R 6031 per Salsomaggiore Terme, in partenza dal binario 4»). Biglietto alla macchinetta e un controllore gentile che, se non l'hai, ti dà una multa simbolica.
- Il Dolce Vita come luogo vivo: i clienti abituali hanno le loro ore (Arturo con la Gazzetta alle 7, gli operai alle 12:30, i genitori dopo la scuola); la domenica c'è la partita in TV e le esultanze si sentono dal parcheggio. Tessera del caffè: un timbro al giorno, al decimo Gioia ti racconta una storia del quartiere.
- Fidentia romana sulla stessa strada: lo Specchio temporale si apre anche sulla Via Emilia di oggi (Via Cavour, fra Via Ponte Romano e Piazza Garibaldi) e ti porta nello stesso punto della Via Emilia romana, con il ponte sullo Stirone dove oggi c'è Via Ponte Romano; tornando al presente dalla strada romana ritrovi il punto corrispondente. Nella scena romana, pietre miliari e un piccolo accampamento con vallo, palizzata e tende.
- Storie di strada, capitolo est: i giornali dell'alba da portare al Dolce Vita (5-9), la gara al tramonto lungo Via Coduro fino a Casella Vecchia (18-21) e lo scatto dell'Alta Velocità che Nadia vuole al passaggio a livello della Tangenziale.
- L'app «Borgo» sul telefono: le foto della modalità Cartolina finiscono in una bacheca del quartiere, dove gli abitanti commentano in un dialetto leggero, e ogni settimana di gioco c'è una sfida fotografica («Il Duomo al tramonto», «Un treno nella nebbia»…).
- Coduro e Casella Vecchia sono luoghi con nome: zone, scoperte, scene di quartiere e tessere del mosaico nella zona est e sud (96 scoperte in tutto).

### Changed

- Sugli schermi touch i menu non mostrano più i tasti della tastiera («Prima persona · B», «Officina del borgo · F4»).
- Alberi a celle di 256 metri: chiome complete vicino, chiome leggere lontano, nessun albero oltre la nebbia. Nella prova a misura di telefono (profilo Eco, 375×812) i triangoli disegnati scendono di circa due terzi lontano dal centro; vedi PERFORMANCE.md.

### Fixed

- Tornare al presente con lo Specchio temporale non interrompe più il passaggio con un errore audio.

## [0.12.0] - 2026-12-18

### Changed

- Telefono in verticale: la visuale si allarga (si vede di più della città ai lati) senza cambiare le inquadrature speciali di treni, giostre e foto.
- Telefono in verticale: i pulsanti in alto vanno su due righe e non coprono più il riquadro con il nome; l'etichetta del luogo scende sotto di loro.
- Telefono in orizzontale: la minimappa scende in basso, a sinistra di VOLO, e non copre più CORRI.
- Mappa grande su schermi piccoli: nomi dei luoghi, delle vie e delle linee ferroviarie più grandi e leggibili, senza sovrapporsi; il tabellone delle partenze va su due righe per treno e non viene più tagliato.

### Fixed

- Il pulsante «Personalizza personaggio» nella schermata iniziale era illeggibile (testo chiaro su fondo grigio): il suo stile si caricava solo aprendo l'editor.

## [0.11.1] - 2026-12-18

### Fixed

- Niente più punte e cunei chiari agli incroci e nelle curve delle strade (per esempio alla rotonda di Via Coduro): le strade, i marciapiedi e i corsi d'acqua hanno raccordi arrotondati dove girano e alle estremità.

## [0.11.0] - 2026-12-18

### Added

- La mappa si allarga a est e a sud: Via Emilia Est, la zona commerciale di Via Galileo Ferraris e, verso Coduro, Via Coduro fino a Casella Vecchia e Casella Nuova. Circa 550 edifici in più da OpenStreetMap, con altezze misurate (DBTR), colori dei tetti e alberi dall'ortofoto AGEA 2023 e larghezze reali delle strade.
- Gli script `osm-extract-tiles.mjs` ed `extend-fidenza.mjs`, con l'estratto `data/osm-extension.json`, per rigenerare l'estensione senza rete.
- Sulla mappa, l'etichetta della linea per Fornovo. Dove la Tangenziale incrocia la ferrovia c'è un passaggio a livello con sbarre: nella realtà è un cavalcavia, ma il gioco disegna le strade in piano.

### Changed

- Il Dolce Vita è nella sua posizione reale, il bar tabacchi di Via Galileo Ferraris 14/c, sul fronte del centro commerciale verso il parcheggio, con nuovi testi; non fa più parte del Giro della Piazza. Dario ora prende il caffè all'Obelisco.
- I binari 2 e 3 seguono la ferrovia vera verso Parma fino al nuovo bordo est e solo dopo proseguono fuori vista; il binario 2 lascia il suo binario OSM (che porta a Fornovo) con un lungo scambio. I regionali viaggiano a 90 km/h per restare nell'orario.
- Il terreno copre tutta la mappa più grande.

## [0.10.0] - 2026-12-18

### Added

- Linea per Salsomaggiore: dal binario 4, un binario tronco a ovest della stazione, parte un'automotrice a due casse crema e blu (modello generico) che attraversa Via Marconi, Via Abate Pietro Zani, Via Luigi Illica e Viale Trieste e corre verso Salsomaggiore Terme. Fa avanti e indietro sull'unico binario ogni dieci minuti.
- Fermata «Fidenza Ovest» vicino a Via Luigi Illica, con pensilina, panchina e cartelli: si sale e si scende anche lì. La fermata è sulla mappa e tra le tappe rapide.
- Passaggi a livello con sbarre, luci e campanella anche su Via Abate Pietro Zani, Via Luigi Illica e Viale Trieste; le auto aspettano senza cambiare strada.
- Sottopassaggio tra il binario 2 e la banchina a isola del binario 3: dall'ingresso con le scale e il cartello passi all'altra banchina, senza attraversare i binari.
- Il tabellone «Partenze da Fidenza» mostra cinque treni, sempre compresa la prossima automotrice per Salsomaggiore, e la legenda ha il colore della nuova linea.

### Changed

- I binari proseguono oltre il bordo della città: i treni compaiono e spariscono lontano, nella foschia, e non più dentro la mappa (il binario 3 a est ora continua accanto al binario 2).
- Qualità «eco»: niente pali e fili della linea elettrica, finestrini dei treni spenti di notte e carrozze disegnate solo da vicino.

### Fixed

- Scendendo dal treno durante una sosta ci si ritrova sulla banchina accanto alle porte, anche alla fermata intermedia.

## [0.9.0] - 2026-12-18

### Added

- Treni sulla linea principale: un regionale bianco e verde a quattro carrozze e un treno rosso ad alta velocità a sei carrozze (modelli generici, senza marchi reali) corrono sui due binari di corsa presi da OpenStreetMap, con orario che si ripete ogni cinque minuti, frenata, sosta in stazione e ripartenza.
- Si può salire: sulla banchina accanto alle porte aperte compare «Sali sul Regionale per Parma» (o per Piacenza, Milano Centrale, Bologna · Roma). Durante il viaggio si guarda da fuori o dal finestrino, con la velocità in km/h; si scende finché il treno è fermo, oppure si arriva fino alla fine della linea e si torna a Fidenza.
- Binari veri: massicciata con traversine, due rotaie per binario, pali e fili della linea elettrica, bordi delle banchine con la linea gialla.
- Passaggio a livello in Via Marconi: sbarre che si abbassano, luci rosse e campanella; le auto si fermano finché il treno non è passato.
- Suoni: tromba alla partenza, rombo del treno che passa; chi cammina sui binari davanti a un treno viene spostato di lato con un avviso.
- Mappa dei treni: binari disegnati in stile ferroviario, banchine, nomi delle linee (Piacenza · Milano, Parma · Bologna, Salsomaggiore, Cremona), i treni sulla mappa (e in movimento sulla minimappa), tabellone «Partenze da Fidenza» e la tappa rapida «Binario 2 · treni».

### Changed

- Le pensiline della stazione sono tettoie su pilastri sotto cui si cammina, non più blocchi pieni.
- Vicino alla stazione la riga del treno nell'HUD mostra anche il prossimo treno della linea principale.

## [0.8.0] - 2026-12-18

### Added

- «Storie di strada»: cinque missioni in auto nella Fidenza di oggi, raccontate da tre personaggi ricorrenti (Gigi il meccanico, Rita del centralino taxi, Nadia la fotoreporter). Giro di prova a tempo, corsa in stazione con un cliente, pedinamento di una macchina rossa senza perderla, consegna di un'auto «senza un graffio» (massimo due urti) e il giro finale del borgo in cinque tappe.
- Chi affida la missione aspetta sul marciapiede con un segnale giallo; avvicinandoti parte un breve intermezzo con i dialoghi (saltabile) e ti viene lasciata un'auto vicino. Durante la missione una barra in alto mostra obiettivo, tempo rimasto o urti, e il waypoint della minimappa indica la meta. Se fallisci, la missione riparte subito dalla prima tappa di guida. I progressi vengono salvati.

## [0.7.0] - 2026-12-18

### Added

- Traffico più vivo: le auto, i furgoni e gli autobus accendono le luci dei freni quando rallentano o aspettano al semaforo; se resti fermo nella loro corsia suonano il clacson (al massimo una volta ogni 6 secondi).
- Pedoni che reagiscono: chi cammina davanti alla tua auto in corsa fa un saltello di lato con un «ehi!», si ferma un attimo e poi torna sul suo percorso.
- Guida: la carrozzeria si abbassa in frenata, si alza in accelerazione e si inclina in curva; il campo visivo si allarga con la velocità (fino a +9°); frenate brusche e curve veloci lasciano segni di gomme sull'asfalto, che svaniscono dopo una ventina di secondi, con lo stridio degli pneumatici. Con «movimento ridotto» inclinazioni e allargamento del campo visivo sono disattivati.

## [0.6.0] - 2026-12-18

### Added

- Epoca 1944: due passaggi per raid di caccia alleati di scorta (due aerei monomotore, il primo con i bombardieri e il secondo in senso opposto) con rombo del motore che si affievolisce con la distanza.
- Epoca 1944: dopo ogni esplosione restano un cratere scuro e cumuli di macerie, che rimangono fino alla bomba successiva sullo stesso punto, anche nel raid seguente.

## [0.5.0] - 2026-12-17

### Added

- Epoca 1944: un rifugio antiaereo in cemento che si può visitare (panche, lanterna, porta verso la strada, lampada blu come segnale). Quando suona la sirena i passanti corrono a ripararsi dentro e tornano a passeggiare a fine allarme. Se sei al riparo lo schermo non trema e un avviso conferma che il rifugio regge. Le bombe non cadono mai vicino al rifugio.

## [0.4.0] - 2026-12-17

### Added

- Eventi ricorrenti nelle epoche, con suoni e un avviso a schermo: processione di legionari con stendardo e carro sulla Via Emilia (romana), campane del Duomo con stormo di colombe (medievale), treno a vapore con fumo e fischio lungo la ferrovia (Fine Ottocento), banda di Vespe con clacson (Anni Cinquanta), auto che passano suonando (Anni Settanta e Novanta) e sciame di droni con pacchi (Futuro). Bronzo, Ferro e San Donnino restano quiete. Con «movimento ridotto» il fumo e il volo delle colombe sono più calmi.

## [0.3.0] - 2026-12-17

### Added

- Nuova epoca **Seconda guerra mondiale · 1944** (nello Specchio temporale, fra Fine Ottocento e Anni Cinquanta): il Duomo è ricoperto da migliaia di sacchi di sabbia, con barricate, postazioni contraeree, fari e case in rovina. Tre bombardieri attraversano il cielo a ondate: sirena, bombe che cadono, esplosioni con fumo e detriti, scossa dello schermo (disattivata con «movimento ridotto»). Le bombe cadono sempre lontano da portale, note, punto di arrivo e Duomo.
- Tre nuove note storiche per l’epoca 1944 (il Taccuino delle epoche ora è 33 note).
- Lampioni lungo le strade principali delle epoche moderne, che si estendono fino al bordo del paese.

### Changed

- Ogni epoca è più grande della precedente: raggio e numero di case crescono in modo continuo da Età del Bronzo (42 m, 8 case) al Futuro (165 m, 80 case). Colline e alberi sullo sfondo si allontanano di conseguenza.

## [0.2.0] - 2026-12-17

### Added

- Quattro nuovi bar attorno a Piazza Garibaldi, tutti con ingresso, dehors, interno e timbro: **Dolce Vita** (lato est, cioccolata e dolci), **La Strega** (angolo sud-est, infusi di erbe, aperto dalle 16), **Caffè dell’Obelisco** e **Bar Meridiana** (portici ovest). Nuovo timbro «Giro della Piazza» con Caffè Nuovo.
- I residenti Paolo, Dario e Ines frequentano i nuovi bar; nuovi percorsi pedonali attorno alla piazza.

### Fixed

- I residenti scelgono il percorso tra i 48 nodi più vicini (non più 20), così i sentieri densi attorno alla piazza non allungano le tratte verso i bar.

## [Unreleased]

### Added

- Viaggio panoramico in treno con attesa fino alle 18:42 al binario, vista dal finestrino e sbarco al rientro.

- Sala giochi anni ’80 vicino al Teatro Magnani con tre cabinati giocabili, comandi touch e record nel diario.

- Modalità Cartolina all’aperto con inquadratura senza HUD, zoom, filtro in bianco e nero e download JPEG.

- Calendario nel diario con quattro appuntamenti a rotazione, indicazioni di Radio Borgo FM e commenti degli abitanti sulle azioni del giocatore.

- Orari, meteo, stagioni, passanti e incontri con i sette abitanti.
- Prove facoltative negli interni e durante gli incarichi, viaggiatori, bici rossa, tredicesima tessera e tre scene fotografiche immaginate.
- Diario con obiettivo selezionabile, relazioni, suoni e record con traiettoria per quattro categorie.
- Modalità Passeggiata e Libera, profili grafici, diagnostica F3 ed esportazione del salvataggio.

### Changed

- Minimappa con sfondo riutilizzabile, risoluzione adattiva e sospensione della scena nei menu.
- La build inserisce script, fogli di stile e modelli locali nella cache iniziale della PWA.

### Fixed

- Priorità di HUD e bussola, preparativi dopo la processione, recupero di partite corrotte e ritorno al titolo.
- Controlli di quota nel giro aereo, colori e posizione delle dodici tessere nel diario.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
