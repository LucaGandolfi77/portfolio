# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [1.10.0] - 2026-12-25

Nuovo aspetto per tutto il gioco: storia, livelli, collisioni, controlli e salvataggi sono quelli di prima (un test confronta i dati di gioco di ogni livello con quelli della 1.9.0).

### Added
- **La città dei rammendatori**: i dieci livelli ridisegnati con portici, piastrelle smaltate, rame rappezzato, tende cucite, insegne in «Filo» (una scrittura inventata), tram-campana sui cavi, biancheria stesa, piante e skyline. Ogni luogo ha un'ora e una luce proprie.
- **Luce precalcolata in Blender** per ogni livello (cielo e lampade separati, così giorno, notte e pioggia restano vivi), pozze e acqua che riflettono la scena, vapore dai tombini, gocce, aloni delle lampade.
- **Pip** con pelo a pennellate, calzini, mascherina, occhi verde mare e righe più decise; **Dot** è un rocchetto di filo con due bottoni per rotori; i **Tinker** hanno teste da bollitore, cassettiera da cucito, lampada e sveglia, con toppe cucite.
- Interfaccia cucita (etichette di stoffa, pulsanti-bottone), titolo con un'immagine del gioco e una stanza più ricca per «Il mio angolo».

### Changed
- La camera parte più bassa, soprattutto col telefono in verticale: si vede il luogo e non solo il pavimento.
- La camera si avvicina quando un muro o una cassa coprono Pip.
- Qualità Bassa, Media e Alta cambiano anche risoluzione delle superfici, riflessi e ombre; un solo livello resta in memoria.
- `Dot` passa da undici a cinque mesh.
- Con la qualità `Auto`, se il browser disegna senza scheda grafica il gioco sceglie da solo un livello essenziale: restano luce e colori, spariscono rilievi, pozze e riflessi.

### Fixed
- L'avviso delle ventole non copre più l'obiettivo appena raggiunto.
- Col telefono in verticale le didascalie non coprono più i pulsanti.
- Un aggiornamento scaricato mentre si gioca aspetta che il gioco venga chiuso, invece di mescolare file vecchi e nuovi.
- Col contrasto alto anche i pulsanti del miagolio e delle fusa diventano neri.
- Cambiando livello si liberano anche le ossa dei Tinker e le forme degli animaletti: la memoria non cresce più giocando a lungo.
- La cupola del cielo del finale non viene più tagliata dal limite di vista.

## [1.9.1] - 2026-12-25

### Fixed
- **Didascalie sonore**: due suoni ravvicinati non si cancellano più a vicenda. Al primo miagolio il rintocco del traguardo copriva «[Pip miagola]» dopo meno di un secondo; ora ogni didascalia resta leggibile e la successiva aspetta il suo turno.

## [1.9.0] - 2026-12-12

### Added
- **Colori della stanza e finestra viva**: sei temi per pareti e pavimento dell'angolo (pesca, menta, lavanda, cielo, burro, crepuscolo); dalla finestra si vede il cielo vero, che segue l'ora, il meteo e la stagione, e di notte Pip dorme. Il tema viaggia anche nel link condiviso.
- **Rito del tè**: i fiori colti sul davanzale si fanno seccare e si mescolano, da soli o in coppia, in sedici ricette da scoprire (più il tè semplice), con un libro delle ricette. L'infusione dura venti secondi (tre con «Riduci movimento»).
- **Gatt-alogo**: dieci gatti famosi del mito e dei libri (Bastet, Pangur Bán, la gatta di Montaigne, il Gatto con gli stivali, Hodge, Murr, il gatto nero di Poe, il Gatto del Cheshire, Dinah, Tobermory), ognuno con un ritratto e una breve scheda, che si trovano giocando. Tutte opere anteriori al 1925.
- **Coppie delle Muse**: un gioco di memoria tranquillo con otto emblemi di storie antiche (il gufo di Atena, la lira di Orfeo, il filo di Arianna…), da 6 o 8 coppie, senza timer né vite; si tiene il record di turni.
- **Sei favole di Esopo** per la lettura della sera (la tartaruga e la lepre, la volpe e l'uva, il leone e il topolino, il corvo e la brocca, il Vento del Nord e il Sole, la formica e la cicala), raccontate con parole nostre e con la morale in chiusura.
- **Il diario di Pip**: una pagina breve per ogni giorno, scritta da quello che hai fatto (tè, partite, biscotti, indovinelli, fiori, lettere, gatti, sogni, cuori), senza registrazioni: confronta alcuni contatori da un giorno all'altro. Si conservano trenta giorni.
- Nuove parole per il frigo delle poesie: tazza e vapore (sei ricette), leggenda e baffo (cinque gatti incontrati), gufo e lira (tre partite a Coppie).

### Changed
- «Il mio angolo» ha quattro nuove stanze (tè, Gatt-alogo, Coppie, diario); la lettura della sera passa da nove a quindici storie.
## [1.8.0] - 2026-12-12

### Added
- **Barattolo dei biscotti**: un piccolo destino al giorno, da ventiquattro classici di pubblico dominio (Orazio, Saffo, Dante, Leopardi, Bashō, Dickinson…), senza serie da mantenere; cinque biscotti sbloccano parole per il frigo.
- **Gli indovinelli di Dot**: dodici vecchie storie come domande a tre risposte (la Sfinge, «Nessuno» di Omero, il filo di Arianna, il sorriso del Gatto del Cheshire…). Non si può sbagliare davvero; risolverli tutti regala una corona d'alloro.
- **Giardino sul davanzale**: quattro vasi e cinque fiori che crescono in tempo reale anche a gioco chiuso (niente appassisce mai); annaffiare accelera un poco. Tre fiori raccolti portano un vaso per l'angolo e due parole per il frigo.
- **Radio accogliente**: quattro stazioni generate mentre suonano (tetti sotto la pioggia, carillon, kalimba da caffè, Radio Fusa), tutte sulla scala pentatonica, con timer del sonno.
- **Lettere ai Tinker**: si sceglie un amico, un argomento e un tono, la lettera si scrive da sola e dopo qualche minuto reale la risposta arriva nella cassetta (con un post scriptum). Al massimo tre lettere in viaggio.
- **Testo più grande** nelle impostazioni e **promemoria di riposo**: dopo 45 minuti di gioco effettivo Pip sbadiglia e suggerisce uno sguardo fuori dalla finestra, senza fermare il gioco.

### Changed
- La cassetta mostra anche le risposte alle lettere; «Il mio angolo» ha cinque nuove stanze.
- Il pulsante selezionato nei gruppi di scelta ora si vede (rosa pieno).

## [1.7.0] - 2026-12-12

### Added
- **Quaderno del naturalista**: con la modalità foto si fotografano uccellini, rane, anatroccoli, il gattino, Dot, le lucciole e l'arcobaleno; ogni specie finisce in un album illustrato con una riga da un classico di pubblico dominio. Obiettivo «Naturalista».
- **Frigo delle poesie**: parole magnetiche (sbloccate da sogni, collari, costellazioni, brano completo e mistero risolto) da comporre sul frigo dell'angolo; la poesia resta appesa e si copia negli appunti.
- **Cartoline dai Tinker**: una cartolina per amico, nella cassetta dell'angolo, che arriva dopo un po' di assenza (al massimo tre per volta, mai una serie da mantenere).
- **Stagioni vere**: petali, polline, foglie e neve (scintille festive a Natale) e una leggera tinta del colore all'aperto, secondo la data; impostazione «Stagione».
- **Ora della favola**: Dot legge una storia di sogno lentamente, lo schermo si abbassa, ninna nanna e pioggia soffice, timer del sonno.
- **Telescopio sul tetto**: sei costellazioni mitiche da unire (Bastet, Orsa, lira di Orfeo, Cigno, filo di Arianna, Argo), ognuna sblocca parole di poesia.
- **Teatrino di carta**: ogni sogno già fatto si può rigiocare con una scelta prima della fine; sedici finali in tutto.
- **Sala di musica**: un sequencer pentatonico a quattro tracce (kalimba, campanelle, carillon di Mabel, jukebox di Rook); un brano completo vale un'ovazione.
- **Il gomitolo scomparso**: un piccolo giallo cozy con sei indizi che arrivano giocando, quattro sospettati, il cappello da investigatore e una citazione di Conan Doyle.
- **Condividi il tuo angolo**: un link con gatto, mobili, visite e poesia (tutto nell'indirizzo, dopo il «#»: nessun server, nessun account); chi lo apre visita la stanza senza toccare la propria partita. I link sono letti con diffidenza: solo mobili, amici e parole noti, nomi ripuliti, dimensione limitata.

### Changed
- La cache del service worker include tutti i nuovi moduli.

## [1.6.0] - 2026-12-12

### Added
- **Mattine tranquille**: tre nuovi capitoli senza pericoli (pulsante sul titolo dopo «Notti tranquille»; `?cozy` per provarli subito): la Panetteria dell'Alba, la Biblioteca delle Lanterne e il Canale dei Lumini. Nove lavoretti, sei nuovi Tinker con le loro confidenze (Cicerone, Keats, Eraclito, Pascal, Proust…), tre collari (Crosta, Inchiostro, Increspatura), musica e particelle per ogni luogo e un'alba finale dalla panchina con la scheda «Buongiorno».
- **Nome del gatto** e **cappellini** (beanie, fiocco, fiore, mago, germoglio, corona, cuffia da notte), che si sbloccano giocando. Il nome compare in gioco, nelle foto e nel diario.
- **Modalità foto**: cornici e adesivi, scatto in PNG con didascalia.
- **Modalità relax**: niente acari nel Sotterraneo e «Salva qui» dal titolo, per ripartire esattamente dove sei.
- **Il mio angolo**: una stanzetta da arredare con gli oggetti trovati; gli amici con almeno tre cuori passano a trovarti. Ci sono otto posti per i mobili.
- **Diario di Dot**: pagine che si sbloccano con sogni e confidenze.
- **Quattro piccoli giochi** (lucciole, pesca, pianola, gomitolo) che sbloccano nuovi mobili.
- **Amici animali**: passerotti, rane nel Giardino e un gattino grigio che ti segue dopo un po' di fusa.

### Changed
- Il titolo mostra «Salva qui» solo con la modalità relax; le schermate «Il mio angolo» e dei giochi usano lo stesso stile delle altre.
- Il gioco ora conosce due serie cozy (notti e mattine): l'apertura della porta e il passaggio al capitolo successivo valgono per entrambe.

### Fixed
- Test di mercato e meteo aggiornati ai nuovi personaggi e ai nuovi luoghi al chiuso.

## [1.5.0] - 2026-12-12

### Added
- **Libro di sogni**: la prima volta che Pip fa un pisolino in un capitolo sogna una piccola scena da libro illustrato (disegnata in SVG, con i colori del tuo gatto), con tre battute raccontate e una carta finale con una citazione tratta da un classico. Un sogno per capitolo, ognuno con il suo luogo: Leopardi (*L'infinito*, tetti), Carroll (*Alice*, vicolo), Perrault (*Il gatto con gli stivali*, mercato), Dante (*Inferno* I e XXXIV, sotterraneo e torre), Baudelaire (*I gatti*, giardino), Sōseki (*Io sono un gatto*, caffè).
- **Prologo** la prima volta che inizi una nuova partita e **«Sogni d'oro»** (da *La tempesta* di Shakespeare) al finale delle Notti tranquille.
- Controlli: Spazio, Invio, `E`, freccia destra o tocco per andare avanti (la prima pressione finisce di scrivere la riga), `Esc` o «Salta» per saltare. Con «Riduci movimento» niente dissolvenze né zoom.
- **Biblioteca** nel diario: i sogni già fatti si possono rileggere, quelli nuovi dicono dove trovarli.
- **Confidenze**: un Tinker con tre cuori racconta un pensiero in più, ispirato a un classico (Omero, Ovidio, La Fontaine, Hoffmann, Keats, Browning, Shelley, Whitman, Shakespeare e altri). Chi chiede un favore lo racconta solo a favore fatto.
- Tre nuovi obiettivi: **Lettore** (3 sogni), **Biblioteca** (tutti i sogni) e **Confidente** (5 confidenze). Sogni e confidenze si salvano con la partita.

### Changed
- Citazioni brevi, solo di opere di pubblico dominio, con traduzioni mie; l'originale compare sotto quando è diverso.

### Fixed
- Nessuno.

## [1.4.0] - 2026-12-12

### Added
- **Fusa e coccole**: tieni premuto il tasto cuore (o `R`, `RB` sul pad) e Pip si siede e fa le fusa, con cuoricini che salgono e un ronzio morbido. Se hai un Tinker vicino (entro 2 metri) si affeziona: un cuore dopo 4 secondi, due dopo 10, tre dopo 20 (migliore amico). Con tre migliori amici arriva il collare **Cuore**.
- Due nuovi obiettivi: **Macchina delle fusa** (30 secondi di fusa) e **Amico di tutti** (tre migliori amici). L'amicizia si salva con la partita.
- **Giorno e notte**: un giorno dura circa sette minuti, con alba, giorno, tramonto e notte (luci, nebbia, colore del cielo e lampade che brillano di più di notte). Ogni capitolo parte da un'ora diversa (il Giardino al tramonto). Il Sotterraneo non cambia: è sottoterra.
- **Meteo**: piogge leggere che vanno e vengono, con strisce di pioggia che restano ferme nel mondo (corri e ti sfrecciano accanto), rumore di pioggia sui tetti, tuoni lontani e lampi morbidi nelle serate temporalesche, e un **arcobaleno** dopo la pioggia quando c'è luce. Nel Caffè la pioggia si sente solo attutita, dietro i vetri.
- La **musica** segue l'ora e il tempo: di notte e con la pioggia è più lenta e più morbida, e di notte ogni tanto brilla una stellina.
- Nelle impostazioni: **Momento del giorno** (Auto, Alba, Giorno, Tramonto, Notte) e **Meteo** (Auto, Sereno, Pioggia). Con «Riduci movimento» niente lampi.
- Didascalie per pioggia e tuono, tasto fusa rimappabile.

### Changed
- La riga dei comandi in basso ora dice anche come fare le fusa.

### Fixed
- Il ronzio delle fusa e la pioggia si fermano quando metti in pausa.

## [1.3.0] - 2026-12-12

### Added
- «Notti tranquille»: due nuovi livelli, senza inseguimenti né cadute, dopo il finale. Il pulsante compare sul titolo quando hai finito il gioco (o con `?cozy` nell'indirizzo).
  - **Il Giardino delle Lucciole**: un giardino sul tetto al crepuscolo, con laghetto, ninfee, lucciole e fiori. Tre lavoretti: annaffiare l'aiuola secca, appendere la lanterna al lampione, portare il gomitolo a Luma. La porta della serra si apre e compare un picnic.
  - **Il Caffè del Gomitolo**: un caffè caldo dopo l'orario di chiusura. Tre lavoretti: versare il latte a Wren, rimboccare la coperta a Dune, dare un ceppo al camino. Poi ci si addormenta sul cuscinone con tutti, fino alla scheda «Sogni d'oro».
- Sei nuovi Tinker (Luma, Fig, Pom, Cosmo, Wren, Dune) con le loro battute, due nuovi collari (Margherita e Luna), sei oggetti nello zaino con icone, due musiche generative nuove (una per luogo) e lucciole / pulviscolo caldo nell'aria.
- Sistema dei lavoretti a dati (`js/epilogue.js`): un oggetto da raccogliere e un posto dove usarlo; i modelli mostrano o nascondono le parti «fatto» / «da fare» (`on_<id>` / `off_<id>`).

### Changed
- Il pulsante d'azione mostra il nome del lavoretto («Annaffia», «Appendi», «Versa»…) con la sua icona.

## [1.2.1] - 2026-12-12

### Added
- Otto tipi di miagolio (miao classico, miao lungo, cinguettio, trillo, squittio, lamento, brontolio, doppio miao), scelti a caso senza mai ripetere lo stesso due volte di fila e con altezza e durata sempre un po' diverse.
- Ogni nuova partita parte da «Il mio gatto»: scegli mantello, corporatura e pelo, poi «Inizia l'avventura» (o «Torna al titolo»).

### Changed
- Ombre dei pulsanti dei menu più leggere e morbide (impostazioni, diario, «Il mio gatto»); righe delle impostazioni più compatte.
- L'anello di focus non si accende più da solo quando si usa il mouse o il touch (solo con la tastiera).

### Fixed
- Impostazioni: il pulsante «Indietro» e «Reimposta tasti» non vengono più tagliati o schiacciati quando la scheda scorre.
- «Il mio gatto» resta raggiungibile dal menu di pausa durante la partita e il gatto cambia subito in gioco (ora coperto da un test e2e).

## [1.2.0] - 2026-12-11

### Added
- **«Il mio gatto»** (nuova schermata dal titolo, `closet.js` + `catview.js` + `look.js`): anteprima 3D che gira piano (si trascina per guardarlo da ogni lato), 8 mantelli più un colore a scelta, **corporatura da magro a paffuto**, **pelo da corto a lungo**, interruttori per le strisce tigrate e le macchie chiare, «Sorprendimi» e «Ripristina». Tutto si salva subito (`settings.look`, riparato se il salvataggio è incompleto) e si vede anche nel gioco.
- Nuovo set di **icone SVG** coerenti (`icons.js`) per tutti i pulsanti e per ogni azione contestuale (parla, prendi, butta giù, pisolino, porta, ricordo, leva, ...).
- Test: `look.test.mjs` (valori normalizzati, colori derivati, morph, stringhe) e controlli sul GLB (un solo corpo continuo, morph Slim/Chonk/Fluff, viso sull'osso della testa).

### Changed
- **Pip rifatta come un'unica superficie continua**: prima era un insieme di sfere e coni incollati, uno per osso, con giunture visibili; ora il corpo è fuso (metaball, poi decimato a circa 6400 triangoli) con pesi automatici dello scheletro, quindi le articolazioni si piegano in modo morbido. Più bassa e paffuta, orecchie rotonde, occhioni lucidi con due riflessi, guance rosa, naso, baffi.
- Il colore del pelo ora è fatto di maschere nei vertici (strisce, macchie chiare) mescolate da un piccolo shader con i colori scelti; il collare e il viso restano a parte.
- **Interfaccia ritoccata**: pulsanti «caramella» con riflesso, schede crema con bordo bianco, interruttori On/Off veri, cursori più grossi, fumetto del dialogo con codina, borsa con piccola animazione, logo a bollino, stelline sullo sfondo del titolo, diario e impostazioni nello stesso stile.
- Su telefono il suggerimento in alto resta sotto ai pulsanti del diario e della pausa.
- `pip.glb` ora ha 3 morph target (circa 600 KB, contro 335 KB).

### Fixed
- Le parti del gatto non sembrano più «separate»: niente più blob rigidi attaccati a un solo osso.

## [1.1.0] - 2026-12-11

### Added
- **Look «cozy»**: palette calda e pastello, forme arrotondate (smussi su tutte le scatole), nebbia color tramonto, luci morbide, aloni luminosi sulle lanterne, ombra morbida sotto Pip e Dot, vignettatura calda e interfaccia rifatta (crema, rosa, prugna, caratteri arrotondati).
- **Personaggi rifatti in Blender**: Pip più tondo e coccoloso (testa grande, occhioni lucidi, guanciotte rosa, coda morbida con punta chiara), Dot con occhi grandi e antenna a cuoricino, Tinker con visi dolci, guance rosa e arti più grossi, Ruggimiti come piccoli batuffoli buffi. I file `pip.glb` e `tinkers.glb` sono più leggeri (animazioni ottimizzate).
- **Dettagli nei livelli**: fiori nelle fioriere, luci a festone sul tetto e nel vicolo, lanterne di carta rotonde, funghi luminosi nel Sotterraneo.
- **Particelle** (nuovo `particles.js` + `fx.js`, 3 draw call): scintille, cuoricini, note musicali, nuvolette di polvere, coriandoli e polviscolo diverso per ogni capitolo (petali, lucciole, bokeh, spore, vento, stelle).
- **Squash & stretch** (`juice.js`) su salti, atterraggi, miagolii, raccolte e regali; oggetti spinti che rimbalzano schiacciandosi.
- **Segnali di interazione**: una stellina sopra ciò che il pulsante usa ora, brillii su ciò che si può ancora usare, icona diversa per ogni azione.
- **Oggetti animati**: gli oggetti raccolti volano nella borsa di Dot, le porte scivolano verso l'alto con polvere e scintille, le paratoie cadono con un tonfo morbido.
- **Musica generativa** (nuovo `score.js`, tutta sintetizzata): una ninna nanna diversa per ogni capitolo (carillon, campanelle, kalimba, pad caldo, basso morbido, shaker nel mercato, gocce luminose nel Sotterraneo) con riverbero, e un cursore **Musica** nelle impostazioni.
- **Effetti sonori rifatti**: miagolio dolce (mai identico), passetti, salto e atterraggio morbidi, campanelle pentatoniche per raccolte e ricompense, «tock» e «clink» per gli oggetti spinti, fusa, ninna nanna del pisolino, graffi, porta che scivola, chiacchiericcio dei Tinker a marimba. Nuove didascalie sonore EN/IT.
- Il pulsante di salto risponde sempre: senza rialzi è un saltello sul posto.
- Pip ogni tanto si guarda intorno quando sta fermo.
- Test: `particles`, `juice`, `score`, `interactions` (raggiungibilità di ogni oggetto in ogni capitolo, cono d'azione, saltello).

### Changed
- Colori dei vertici corretti (venivano convertiti due volte in lineare: tutto usciva scuro e saturo).
- Il Sotterraneo non è più nero: grotta viola morbida con funghi luminosi.
- Raggio e cono d'azione del pulsante più generosi, con memoria dell'ultimo bersaglio (niente sfarfallio tra due oggetti vicini).
- Camminata da tastiera più vivace; miagolio con piccola pausa tra uno e l'altro.
- Il sole delle ombre segue il gatto; la camera riparte sempre dietro al gatto dopo un cambio di capitolo, una raffica o una cattura.
- Il viewport non blocca più lo zoom (`user-scalable=no` rimosso).
- Colori del manifest e di `theme-color` caldi.

### Fixed
- La camera poteva restare dentro un muro all'arrivo in un nuovo capitolo.
- Le ombre in tempo reale esistevano solo vicino all'origine del mondo.

## [1.0.0] - 2026-12-04

### Added
- Qualità adattiva: in `Auto` il gioco scende di livello se non regge i 50 fps (mai in salita); numero di Ruggimiti per livello di qualità.
- Tasti rimappabili (salto, azione, miao, UV, pausa) con scambio automatico dei conflitti e ripristino; la riga dei comandi nell'HUD segue le scelte.
- Accessibilità: didascalie sonore EN/IT, contrasto alto, «tieni per camminare» (touch), avvisi con testo e icona per ventole e ruggine, focus sui pannelli.
- Test: `a11y.test.mjs` (tasti, governatore, riduzione movimento) e `assets.test.mjs` (ogni modulo, modello e icona è nella cache offline; manifest; avviso «non affiliato»).
- Test e2e per impostazioni persistenti, didascalie, tasti rimappati e percorso di tutti i capitoli.
- README completo con l'avviso «ispirato a, non affiliato con Stray».

### Changed
- «Riduci movimento» segue la preferenza di sistema al primo avvio e ora accorcia anche il finale; dissolvenze e animazioni dell'HUD spente.
- Il manifest ora accetta entrambe le orientazioni; la scheda Impostazioni scorre sugli schermi piccoli.
- Stato del progetto: stabile.

### Fixed
- Il finale mostra Pip insieme ai Tinker anche in verticale; i moduli nuovi sono nella cache offline.

## [0.5.0] - 2026-12-04

### Added
- Capitolo 5: la Torre di Ventilazione, con tre cancelli a ventole (finestre di quiete, avviso e raffiche che riportano al pianerottolo).
- Quadro elettrico e portello del cielo; finale con cielo stellato, luna, Tinker e Dot; titoli di coda EN/IT.
- 10 obiettivi con scheda nel diario, memorie 12/12 e nuovi suoni (vento della torre, ventole, crescendo finale).

### Changed
- L'uscita del Sotterraneo ora conduce alla torre.

### Fixed
- Nessuna correzione in questa versione.

## [0.4.0] - 2026-12-04

### Added
- Capitolo 4 «Il Sotterraneo»: sala gocciolante, corridoio dei tubi e fossa di ruggine, con inseguimento dei Ruggimiti (modello Blender istanziato, fino a 40 insetti).
- Lampo UV di Dot (tasto F o pulsante sole, ricarica 6 s), lampade UV sicure, valvola che chiude la paratia e barra «ruggine» con ritentativo automatico.
- Quattro nuove memorie (8 in totale), ambienti sonori per capitolo, ticchettio dei Ruggimiti e suono del lampo.
- La telecamera non entra più nei muri.

### Changed
- Il tunnel del mercato porta ora al Sotterraneo; la scheda finale è dopo la fossa (la torre arriva con 0.5.0).

## [0.3.0] - 2026-12-04

### Added
- Capitolo 3 «Lantern Market»: piazza con 8 Tinker animati (4 varianti, 7 animazioni, generati con Blender).
- Dialoghi tradotti da Dot, tre favori (carillon, jukebox, murale) con collari in premio.
- Collari (5), ricordi (4 nel mercato) e diario; barra inventario.
- Reazione dei Tinker al miao; fine capitolo verso il Sottosuolo.

### Changed
- Il salvataggio include favori, collari e ricordi (i salvataggi 0.2.0 restano compatibili).

### Fixed
- Il tasto di azione che chiude un dialogo non ne avvia più uno nuovo.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-04

### Added
- Pipeline dei livelli: `blender/kit.py` (kit di props modulari con colori di vertice) e `blender/make_level.py` (capitoli `rooftop` e `alley`) con nodi dati come extras glTF (solidi, spawn, checkpoint, interazioni, raccolte, oggetti da buttare, trigger, luci, nebbia, musica, limiti).
- Capitolo 1 «La Caduta» (giardino sul tetto, tutorial: salti contestuali, buttare giù un vaso, grattare, pisolino) e capitolo 2 «Vicolo Gocciolante» (Dot si sveglia, fusibile, scatola dei fusibili, cancello).
- Dot, il drone compagno (`blender/make_dot.py`): segue il gatto, torcia nei luoghi bui, fumetto con i messaggi, borsa fino a 6 oggetti.
- Pulsante contestuale (Butta giù, Prendi, Gratta, Sonnellino, Tocca, Usa, Apri), caduta degli oggetti (`js/knock.js`), storia a stati (`js/story.js`), salvataggio con Continua/Nuova partita (`js/save.js`), schermata di fine capitolo.
- Moduli puri `level-data.js`, `interact.js`, `inventory.js`, `dot.js` con test; test sui GLB dei livelli e di Dot; e2e dell'intero percorso dei capitoli 1–2, di salvataggio/continua e offline.

### Changed
- La stanza di prova è sostituita dai livelli GLB; la geometria statica viene unita per materiale (pochi draw call); la camera resta dentro i limiti del livello.

### Fixed
- Dot e gli oggetti senza colori di vertice non risultano più neri o bianchi.

## [0.1.0] - 2026-12-04

### Added
- Scheletro del gioco: PWA (manifest, service worker versionato, icone), titolo, impostazioni (qualità, sensibilità, inversione camera, volume, movimento ridotto), EN/IT.
- Pip, il gatto, generato con Blender (`blender/make_cat.py`): rig di 22 ossa, 14 animazioni (idle, walk, trot, jump_up, jump_down, land, meow, scratch, sit, sleep, rub, knock, squeeze, idle_look), colori di vertice.
- Stanza di prova con rialzi, movimento del gatto (`js/move.js`), salti contestuali, joystick virtuale, tastiera, mouse e gamepad, camera che segue.
- Test: movimento, salti, stringhe, struttura del GLB.
