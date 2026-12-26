// Clues and curiosities, written for this game in our own words (no copied
// extracts). Core articles: three clues, hardest first, then one curiosity.
// Other articles: a curiosity only. Numbers are checked against the articles by
// tools/check-facts.mjs.
const RAW = `
@axolotl
it|Vive allo stato selvatico solo in ciò che resta di un antico sistema di laghi.|Può far ricrescere zampe, coda e perfino parti del cuore.|Ha branchie piumate ai lati della testa e un’aria sorridente.|Il suo nome viene dal nahuatl, la lingua degli Aztechi, ed è legato al dio Xolotl.
en|In the wild it lives only in what is left of an old lake system.|It can regrow legs, tail and even parts of its heart.|It has feathery gills beside its head and seems to smile.|Its name comes from Nahuatl, the language of the Aztecs, and is linked to the god Xolotl.
@tardigrade
it|Un pastore tedesco li descrisse per primo nel 1773.|Hanno otto zampe e camminano piano, da cui il nome.|Li chiamano anche orsi d’acqua e vivono nel muschio.|Nel 2007 alcuni furono esposti al vuoto dello spazio e sopravvissero.
en|A German pastor first described them in 1773.|They have eight legs and walk slowly, hence the name.|They are also called water bears and live in moss.|In 2007 some were exposed to the vacuum of space and survived.
@ginkgo
it|Le sue foglie a ventaglio diventano giallo oro in autunno.|I semi degli esemplari femminili hanno un odore sgradevole.|Viene dalla Cina e si pianta spesso lungo i viali.|Alcuni esemplari di Hiroshima, vicini al punto dell’esplosione del 1945, sono ancora vivi.
en|Its fan-shaped leaves turn golden yellow in autumn.|The seeds of female trees have an unpleasant smell.|It comes from China and is often planted along avenues.|Some trees in Hiroshima, close to the 1945 explosion, are still alive.
@platypus
it|I primi studiosi europei pensarono a uno scherzo cucito insieme.|Il maschio ha uno sperone velenoso sulle zampe posteriori.|Ha il becco come un’anatra e la coda come un castoro.|Sotto la luce ultravioletta la sua pelliccia emette un bagliore verde-azzurro.
en|The first European scholars suspected a stitched-up hoax.|The male has a venomous spur on its hind legs.|It has a bill like a duck and a tail like a beaver.|Under ultraviolet light its fur gives off a blue-green glow.
@blue-whale
it|Si nutre quasi soltanto di creature lunghe pochi centimetri.|Il suo canto a bassa frequenza viaggia per centinaia di chilometri.|Può raggiungere quasi 30 metri di lunghezza.|Nessun animale conosciuto, dinosauri compresi, è mai stato con certezza più pesante.
en|It feeds almost entirely on creatures a few centimetres long.|Its low-frequency song travels for hundreds of kilometres.|It can reach almost 30 metres in length.|No known animal, dinosaurs included, has certainly been heavier.
@coelacanth
it|Una direttrice di museo sudafricana lo notò tra il pescato nel 1938.|Le sue pinne carnose si muovono in modo alternato, come zampe.|Si credeva sparito insieme ai dinosauri.|Marjorie Courtenay-Latimer lo riconobbe come insolito: il genere Latimeria porta il suo nome.
en|A South African museum curator spotted it in a catch in 1938.|Its fleshy fins move alternately, like legs.|It was thought to have vanished along with the dinosaurs.|Marjorie Courtenay-Latimer saw that it was unusual: the genus Latimeria is named after her.
@barrier-reef
it|È fatta da animali minuscoli che costruiscono scheletri di calcare.|Si allunga per oltre 2.300 chilometri nel mare del Queensland.|È patrimonio dell’umanità dal 1981 e si vede dallo spazio.|Comprende circa 2.900 scogliere distinte e 900 isole.
en|It is built by tiny animals that make limestone skeletons.|It runs for over 2,300 kilometres off Queensland.|It has been a World Heritage Site since 1981 and is visible from space.|It includes over 2,900 individual structures and 900 islands.
@aurora
it|Appare soprattutto in un anello attorno ai poli magnetici.|Il verde viene dall’ossigeno, certe sfumature blu dall’azoto.|Nel nord dell’Europa molti viaggiano d’inverno per vederla.|Anche Giove e Saturno hanno le proprie.
en|It appears mostly in a ring around the magnetic poles.|Green comes from oxygen, some blue tones from nitrogen.|Many people travel north in winter to see it.|Jupiter and Saturn have their own.
@amber
it|Strofinato, attira piume e fili di paglia.|A volte conserva insetti di milioni di anni fa.|Il Baltico ne è la fonte più famosa.|In greco si chiamava elektron: da lì viene la parola elettricità.
en|When rubbed, it attracts feathers and bits of straw.|It sometimes preserves insects millions of years old.|The Baltic is its most famous source.|The Greeks called it elektron, which gave us the word electricity.
@giant-sequoia
it|Per aprire le pigne e liberare i semi spesso serve il fuoco.|La corteccia può superare il mezzo metro di spessore.|Cresce sulla Sierra Nevada, in California.|L’esemplare chiamato General Sherman è l’albero singolo più grande per volume.
en|Its cones often need fire to open and release their seeds.|Its bark can be more than half a metre thick.|It grows on the Sierra Nevada in California.|The one called General Sherman is the largest single tree by volume.
@okapi
it|La scienza occidentale lo descrisse soltanto nel 1901.|La sua lingua è così lunga che può pulirsi occhi e orecchie.|Vive nelle foreste del Congo e sembra in parte una zebra.|È l’unico parente vivente della giraffa nella sua famiglia.
en|Western science described it only in 1901.|Its tongue is long enough to clean its eyes and ears.|It lives in the forests of the Congo and looks partly like a zebra.|It is the giraffe’s only living relative in its family.
@venus-flytrap
it|Per scattare deve sentire due tocchi in circa venti secondi.|In natura cresce solo in una piccola zona delle Caroline.|Le sue foglie sembrano bocche con le ciglia.|Conta i tocchi: ne servono altri per iniziare a digerire la preda.
en|It must feel two touches within about twenty seconds to react.|In the wild it grows only in a small area of the Carolinas.|Its leaves look like mouths with eyelashes.|It counts touches: more are needed before it starts to digest its prey.
@saturn
it|È meno denso dell’acqua.|Al polo nord ha una corrente a forma di esagono.|Galileo lo vide con strane “orecchie” ai lati.|Le sue lune confermate sono più di cento.
en|It is less dense than water.|At its north pole there is a hexagon-shaped jet stream.|Galileo saw it with strange “ears” at its sides.|It has more than a hundred confirmed moons.
@halley
it|Forse Giotto la usò come modello per una natività.|È cucita anche nell’Arazzo di Bayeux.|Un astronomo inglese ne previde il ritorno per il 1758.|L’ultimo passaggio vicino al Sole è del 1986, il prossimo è atteso nel 2061.
en|Giotto may have used it as a model for a nativity scene.|It is also stitched into the Bayeux Tapestry.|An English astronomer predicted its return for 1758.|It last passed near the Sun in 1986 and is expected again in 2061.
@voyager-1
it|Porta un disco d’oro con saluti in 55 lingue.|Scattò la foto della Terra chiamata Pale Blue Dot.|È partita nel 1977 e invia ancora segnali.|Nel 2012 è entrata nello spazio interstellare, prima fra tutti gli oggetti costruiti dall’uomo.
en|It carries a golden record with greetings in 55 languages.|It took the picture of Earth called Pale Blue Dot.|It left in 1977 and still sends signals.|In 2012 it entered interstellar space, the first human-made object to do so.
@apollo-11
it|Uno dei tre membri dell’equipaggio restò da solo in orbita.|La base si chiamava Tranquillità.|Avvenne nel luglio 1969, in diretta televisiva.|Armstrong e Aldrin riportarono circa 21 chilogrammi di rocce e polvere.
en|One of the three crew members stayed alone in orbit.|Its base was called Tranquility.|It took place in July 1969, live on television.|Armstrong and Aldrin brought back about 21 kilograms of rock and dust.
@black-hole
it|Un sacerdote inglese ne immaginò l’esistenza già nel Settecento.|Il suo confine si chiama orizzonte degli eventi.|Nel 2019 ne fu mostrata la prima immagine, un anello arancione.|Al centro della nostra galassia ce n’è uno, Sagittarius A*, di circa 4 milioni di masse solari.
en|An English clergyman imagined it as early as the 1700s.|Its boundary is called the event horizon.|In 2019 the first image of one was shown, an orange ring.|There is one at the centre of our galaxy, Sagittarius A*, of about 4 million solar masses.
@milky-way
it|Il mito greco la lega a una dea che allatta.|Un buon cielo buio la mostra come una striscia chiara.|È una spirale barrata con almeno cento miliardi di stelle.|Il Sole impiega oltre 200 milioni di anni per farne il giro.
en|Greek myth links it to a goddess nursing a baby.|A truly dark sky shows it as a pale band.|It is a barred spiral with at least a hundred billion stars.|The Sun takes more than 200 million years to go around it.
@pluto
it|Il nome fu proposto da una bambina inglese di undici anni.|Ha una grande pianura chiara a forma di cuore.|Una sonda gli passò accanto nel luglio 2015.|Venetia Burney suggerì il nome a colazione, nel 1930, poche settimane dopo la scoperta.
en|Its name was proposed by an eleven-year-old English girl.|It has a large pale plain shaped like a heart.|A probe flew past it in July 2015.|Venetia Burney suggested the name in 1930, soon after the discovery.
@europa
it|La sua superficie è tra le più lisce del Sistema solare.|Galileo la vide nel gennaio 1610 con altre tre compagne.|È segnata da lunghe linee rossastre nel ghiaccio.|Sotto la crosta potrebbe avere più acqua di tutti gli oceani terrestri.
en|Its surface is among the smoothest in the Solar System.|Galileo saw it in January 1610 with three companions.|Long reddish lines cross its ice.|Beneath its crust it may hold more water than all of Earth’s oceans.
@iss
it|Chi ci vive vede circa sedici albe al giorno.|Il primo modulo, Zarja, fu lanciato nel 1998.|Vola a circa 400 chilometri di altezza.|È abitata senza interruzione dal novembre 2000.
en|People living there see about sixteen sunrises a day.|Its first module, Zarya, was launched in 1998.|It flies about 400 kilometres up.|It has been continuously inhabited since November 2000.
@big-bang
it|Un prete e fisico belga parlò di un atomo primordiale.|Il nome fu coniato alla radio da chi non ci credeva.|Descrive un inizio caldissimo e densissimo, 13,8 miliardi di anni fa.|La radiazione cosmica di fondo, scoperta nel 1964, ne è una prova importante.
en|A Belgian priest and physicist spoke of a primeval atom.|Its name was coined on the radio by a man who did not believe in it.|It describes a very hot, dense beginning 13.8 billion years ago.|The cosmic microwave background, discovered in 1964, is strong evidence for it.
@hubble
it|All’inizio vedeva sfocato per un errore nello specchio.|Alcuni astronauti gli montarono una specie di occhiali nel 1993.|Porta il nome di chi capì che le galassie si allontanano.|Lo specchio principale misura 2,4 metri.
en|At first its sight was blurred by a flaw in its mirror.|Astronauts gave it a kind of glasses in 1993.|It is named after the man who saw that galaxies move away.|Its main mirror is 2.4 metres wide.
@sputnik
it|I radioamatori di tutto il mondo ne ascoltarono il bip.|Era una sfera lucida con quattro antenne, larga 58 centimetri.|Partì dall’Unione Sovietica il 4 ottobre 1957.|Trasmise per 21 giorni, finché le batterie si esaurirono.
en|Radio amateurs all over the world listened to its beeps.|It was a shiny sphere with four antennas, 58 centimetres wide.|It left the Soviet Union on 4 October 1957.|It transmitted for about three weeks, until its batteries ran out.
@venice
it|Le sue fondamenta poggiano su pali di legno infissi nel fango.|Per secoli il suo capo si chiamò doge.|Si gira a piedi o in barca, tra più di 400 ponti.|La parola ghetto nasce qui, dal quartiere istituito nel 1516.
en|Its foundations rest on wooden piles driven into mud.|For centuries its ruler was called the doge.|You get around on foot or by boat, over more than 400 bridges.|The word ghetto was born here, from the quarter set up in 1516.
@machu-picchu
it|Fu costruita nel Quattrocento, forse per un sovrano di nome Pachacútec.|Le sue pietre combaciano senza malta.|Hiram Bingham la fece conoscere al mondo nel 1911.|Si trova a circa 2.430 metri di altitudine.
en|It was built in the 1400s, perhaps for a ruler named Pachacuti.|Its stones fit together without mortar.|Hiram Bingham made it known to the world in 1911.|It stands about 2,430 metres above sea level.
@antarctica
it|Un trattato del 1959 la riserva a scopi pacifici.|Conserva circa il 70% dell’acqua dolce del pianeta.|Non ha abitanti stabili, ma basi scientifiche e pinguini.|A Vostok, nel 1983, si misurarono 89,2 gradi sotto zero.
en|A treaty of 1959 keeps it for peaceful purposes.|It holds about 70% of the planet’s fresh water.|It has no permanent residents, but research bases and penguins.|At Vostok, in 1983, the temperature fell to 89.2 degrees below zero.
@matera
it|È stata capitale europea della cultura nel 2019.|Registi l’hanno usata come antica Gerusalemme.|Le sue case antiche sono scavate nel tufo, nei Sassi.|I Sassi sono patrimonio dell’umanità dal 1993.
en|It was a European Capital of Culture in 2019.|Film directors have used it as ancient Jerusalem.|Its old houses, the Sassi, are dug into soft rock.|The Sassi have been a World Heritage Site since 1993.
@timbuktu
it|Nacque come accampamento stagionale di nomadi tuareg.|Il suo nome è usato per dire “un posto lontanissimo”.|Le sue moschee di terra, come Sankoré, furono centri di studio.|Le biblioteche di famiglia vi conservano migliaia di manoscritti.
en|It began as a seasonal camp of Tuareg nomads.|Its name is used to mean a very faraway place.|Its earthen mosques, such as Sankoré, were centres of learning.|Family libraries there keep thousands of old manuscripts.
@mariana-trench
it|Il regista James Cameron vi scese da solo nel 2012.|Il batiscafo Trieste ci arrivò già nel 1960.|Si trova nel Pacifico, vicino a Guam.|Nel suo punto più basso, l’abisso Challenger, l’Everest sparirebbe sott’acqua.
en|Film director James Cameron went down there alone in 2012.|The bathyscaphe Trieste reached it as early as 1960.|It lies in the Pacific, near Guam.|At its lowest point, the Challenger Deep, Mount Everest would vanish under water.
@iceland
it|Il suo parlamento, l’Althing, risale al 930.|Molti abitanti hanno un patronimico al posto del cognome.|Sta a cavallo di due placche e si scalda col calore della terra.|La parola geyser viene da una sua sorgente, Geysir.
en|Its parliament, the Althing, dates back to 930.|Most people there have a patronymic instead of a surname.|It sits across two plates and is heated by the ground itself.|The word geyser comes from one of its springs, Geysir.
@petra
it|Un viaggiatore svizzero la rivelò all’Europa nel 1812.|Vi si entra da una gola stretta chiamata Siq.|Si trova in Giordania ed è detta la città rosa.|La facciata più nota, il Tesoro, era probabilmente una tomba reale.
en|A Swiss traveller revealed it to Europe in 1812.|You enter it through a narrow gorge called the Siq.|It is in Jordan and is known as the rose city.|Its best known façade, the Treasury, was probably a royal tomb.
@colosseum
it|Il suo vero nome ricorda una famiglia di imperatori, i Flavi.|Un enorme telo, il velarium, faceva ombra al pubblico.|Fu inaugurato nell’80 d.C. sotto Tito.|Il nome comune viene forse da una statua gigante di Nerone che gli stava accanto.
en|Its proper name recalls a family of emperors, the Flavians.|A huge awning, the velarium, shaded the audience.|It opened in 80 AD under Titus.|Its common name probably comes from a giant statue of Nero that stood nearby.
@great-wall
it|Nella malta di alcuni tratti si usò farina di riso glutinoso.|Gran parte di ciò che si visita è di epoca Ming.|Contrariamente al mito, dalla Luna non si vede.|Un rilievo del 2012 ne ha contati oltre 21.000 chilometri, sommando ogni epoca.
en|Sticky rice went into the mortar of some stretches.|Most of what people visit dates from the Ming era.|Despite the myth, it cannot be seen from the Moon.|A 2012 survey counted over 21,000 kilometres of it, adding up every era.
@baikal
it|Ci vive l’unica foca esclusivamente d’acqua dolce.|Ha circa 25 milioni di anni.|Contiene circa un quinto dell’acqua dolce liquida di superficie.|D’inverno il ghiaccio è così trasparente che si vede il fondo vicino alla riva.
en|The only exclusively freshwater seal lives there.|It is about 25 million years old.|It holds about a fifth of the world’s liquid surface fresh water.|In winter its ice is so clear that you can see far down through it.
@stromboli
it|Verne vi fa uscire i protagonisti del Viaggio al centro della Terra.|I marinai la chiamavano il faro del Mediterraneo.|È nelle Eolie e lancia lapilli a intervalli regolari.|Le sue brevi esplosioni hanno dato il nome a un tipo di eruzione usato in tutto il mondo.
en|Verne has his heroes come out here in Journey to the Center of the Earth.|Sailors called it the lighthouse of the Mediterranean.|It is in the Aeolian Islands and throws up lava at regular intervals.|Its short bursts gave their name to a type of eruption recognised worldwide.
@rosetta-stone
it|Fu ritrovata nel 1799 da soldati francesi.|Porta lo stesso decreto in tre scritture.|Champollion la studiò per capire una lingua perduta.|È al British Museum dal 1802, quasi senza interruzioni.
en|French soldiers found it in 1799.|It carries the same decree in three scripts.|Champollion studied it to understand a lost language.|It has been in the British Museum since 1802, almost without a break.
@silk-road
it|Il nome fu reso popolare da un geografo tedesco nell’Ottocento.|Vi passarono anche la carta, le spezie e il buddhismo.|Univa Chang’an al Mediterraneo attraverso oasi e deserti.|Non era una sola strada, ma una rete di piste e tappe.
en|Its name was made popular by a German geographer in the 1800s.|Paper, spices and Buddhism also moved along it.|It joined Chang’an to the Mediterranean through oases and deserts.|It was never a single road, but a web of tracks and stops.
@hammurabi
it|Fu ritrovato a Susa, in Iran, nel 1901.|È inciso su una stele nera alta oltre due metri.|Contiene la famosa regola “occhio per occhio”.|Le sue 282 norme parlano anche di affitti, barche e compensi dei medici.
en|It was found at Susa, in Iran, in 1901.|It is carved on a black stele more than two metres high.|It contains the famous rule “an eye for an eye”.|Its 282 laws also deal with rents, boats and doctors’ fees.
@magna-carta
it|Fu accettata a Runnymede, su un prato lungo il Tamigi.|Il papa la annullò dopo poche settimane.|La imposero i baroni a Giovanni Senzaterra.|Quattro copie originali del 1215 esistono ancora.
en|It was agreed at Runnymede, in a meadow by the Thames.|The pope annulled it within weeks.|Barons forced it on King John.|Four original copies from 1215 still exist.
@library-alexandria
it|Era parte di un istituto dedicato alle Muse.|Si dice che i libri trovati sulle navi venissero copiati.|La vollero i Tolomei, in una città fondata da un condottiero macedone.|Eratostene, che la diresse, calcolò la circonferenza della Terra.
en|It was part of an institute dedicated to the Muses.|Books found on ships are said to have been copied for it.|The Ptolemies wanted it, in a city founded by a Macedonian conqueror.|Eratosthenes, who ran it, worked out the circumference of the Earth.
@roman-aqueduct
it|Funzionavano quasi solo grazie alla pendenza.|Frontino ne scrisse un trattato da amministratore.|I tratti ad archi, come il Pont du Gard, sono i più famosi.|Quasi tutto il percorso correva sottoterra: gli archi erano l’eccezione.
en|They worked almost entirely by slope.|Frontinus, who managed them, wrote a treatise about them.|The arched stretches, like the Pont du Gard, are the most famous.|Most of their length ran underground: arches were the exception.
@marco-polo
it|Dettò i suoi ricordi a Rustichello da Pisa, in carcere a Genova.|Partì ragazzo con il padre e lo zio e tornò dopo 24 anni.|Il suo libro si chiama Il Milione.|Cristoforo Colombo ne possedeva una copia piena di appunti.
en|He told his memories to Rustichello of Pisa in a Genoese prison.|He left as a teenager with his father and uncle and came back after 24 years.|His book is known as The Travels, or Il Milione.|Christopher Columbus owned a copy full of handwritten notes.
@cleopatra
it|Apparteneva a una dinastia di origine macedone.|Secondo Plutarco parlava molte lingue, compresa quella del suo popolo.|Fu alleata di Giulio Cesare e poi di Marco Antonio.|Visse più vicina nel tempo allo sbarco sulla Luna che alla Grande Piramide.
en|She belonged to a dynasty of Macedonian origin.|Plutarch says she spoke many languages, including that of her people.|She was the ally of Julius Caesar and then of Mark Antony.|She lived closer in time to the Moon landing than to the Great Pyramid.
@hanseatic
it|Le sue navi tipiche si chiamavano cocche.|Aveva sedi a Londra, Bruges, Bergen e Novgorod.|Lubecca ne era la città guida.|Le targhe di Amburgo iniziano ancora con HH: Hansestadt Hamburg.
en|Its typical ships were called cogs.|It had offices in London, Bruges, Bergen and Novgorod.|Lübeck was its leading city.|Hamburg’s car plates still start with HH: Hansestadt Hamburg.
@antikythera
it|Alcuni pescatori di spugne trovarono il relitto che la conteneva.|Prevedeva eclissi e posizioni degli astri.|I raggi X hanno mostrato almeno 30 ruote dentate.|Ha circa duemila anni: ingranaggi così complessi ricompaiono solo nel Medioevo.
en|Sponge divers found the wreck that held it.|It predicted eclipses and the positions of heavenly bodies.|X-rays have shown at least 30 toothed wheels.|It is about two thousand years old: gears this complex reappear only in the Middle Ages.
@berlin-wall
it|Checkpoint Charlie era uno dei suoi passaggi.|Comparve in una notte, nell’agosto 1961.|Oggi un suo tratto dipinto si chiama East Side Gallery.|Fu aperto la sera del 9 novembre 1989 dopo un annuncio confuso in conferenza stampa.
en|Checkpoint Charlie was one of its crossings.|It appeared overnight in August 1961.|A painted stretch of it is now called the East Side Gallery.|It opened on the evening of 9 November 1989 after a muddled press announcement.
@french-revolution
it|Cambiò perfino i nomi dei mesi e la lunghezza della settimana.|Cominciò con la riunione degli Stati generali.|La presa della Bastiglia ne è il simbolo.|Il sistema metrico decimale nacque in quegli anni.
en|It even changed the names of the months and the length of the week.|It began with a meeting of the Estates General.|The storming of the Bastille is its symbol.|The metric system was born in those years.
@mona-lisa
it|È dipinta su una tavola di pioppo.|Nel 1911 fu rubata da un decoratore italiano.|È famosa per il sorriso e lo sfumato.|Misura soltanto 77 per 53 centimetri.
en|It is painted on a poplar panel.|In 1911 an Italian decorator stole it.|It is famous for a smile and for its soft shading.|It measures only 77 by 53 centimetres.
@divine-comedy
it|L’aggettivo del titolo si deve anche a Boccaccio.|È scritta in terzine e conta cento canti.|Virgilio e Beatrice vi fanno da guida.|Ognuna delle tre cantiche termina con la stessa parola: stelle.
en|The adjective in its title owes much to Boccaccio.|It is written in tercets and has one hundred cantos.|Virgil and Beatrice are its guides.|Each of its three parts ends with the same word: stars.
@starry-night
it|Fu dipinta nel giugno 1889, guardando da una finestra a est.|A sinistra sale un cipresso scuro come una fiamma.|È al MoMA di New York.|Il villaggio è inventato: dalla stanza dell’artista a Saint-Rémy non si vedeva.
en|It was painted in June 1889, from an east-facing window.|On the left a dark cypress rises like a flame.|It is at MoMA in New York.|The village was added: it could not be seen from the artist’s room in Saint-Rémy.
@beethoven-9
it|Alla prima del 1824 l’autore era ormai sordo.|È tra le prime del suo genere a usare un coro.|Il tema del finale è l’inno dell’Unione europea.|Il testo del finale viene da una poesia di Friedrich Schiller.
en|At its premiere in 1824 the composer was already deaf.|It is among the first of its kind to use a choir.|The theme of its finale is the anthem of the European Union.|The words of the finale come from a poem by Friedrich Schiller.
@pinocchio
it|Uscì a puntate su un giornale per bambini dal 1881.|All’inizio la storia doveva finire male, al quindicesimo capitolo.|Il suo naso cresce quando dice bugie.|I piccoli lettori protestarono e Collodi riprese il racconto.
en|His story came out in instalments in a children’s paper from 1881.|At first the tale was meant to end badly, at chapter fifteen.|His nose grows when he tells lies.|Young readers asked for more, and Collodi took up the story again.
@don-quixote
it|Nella seconda parte i personaggi hanno letto la prima.|Il suo cavallo si chiama Ronzinante.|Scambia i mulini a vento per giganti.|Un autore ignoto pubblicò un falso seguito prima di quello vero del 1615.
en|In the second part the characters have read the first.|The hero’s horse is called Rocinante.|He takes windmills for giants.|An unknown author published a false sequel before the real one of 1615.
@great-wave
it|Usa un colore allora nuovo in Giappone, il blu di Prussia.|Sullo sfondo, piccolissimo, c’è il monte Fuji.|È la più nota di una serie di 36 vedute.|Van Gogh la ammirava; Debussy scelse quell’immagine per la copertina de La mer.
en|It uses a colour then new to Japan, Prussian blue.|Tiny in the background stands Mount Fuji.|It is the best known of a series of 36 views.|Van Gogh admired it, and Debussy put the image on the cover of La mer.
@frida-kahlo
it|Cominciò a dipingere a letto, dopo un incidente d’autobus.|Visse nella Casa Azul di Coyoacán.|Sposò due volte il pittore Diego Rivera.|Circa un terzo delle sue opere sono ritratti di sé stessa.
en|She began to paint in bed, after a bus accident.|She lived in the Casa Azul in Coyoacán.|She married the painter Diego Rivera twice.|About a third of her works are portraits of herself.
@little-prince
it|Uscì prima negli Stati Uniti, nel 1943.|Il protagonista vive sull’asteroide B 612.|Una volpe gli chiede di essere addomesticata.|È tra i libri più tradotti al mondo, in centinaia di lingue e dialetti.
en|It was first published in the United States, in 1943.|Its hero lives on asteroid B-612.|A fox asks him to tame it.|It is among the most translated books in the world, in hundreds of languages and dialects.
@stradivarius
it|Fu forse allievo di Nicola Amati.|Uno dei suoi strumenti è chiamato Il Messia.|Lavorò a Cremona fino a oltre novant’anni.|Dei suoi strumenti ne restano circa 650.
en|He may have been a pupil of Nicola Amati.|One of his instruments is called the Messiah.|He worked in Cremona until past ninety.|About 650 of his instruments survive.
@hamlet
it|La vicenda si svolge nel castello di Elsinore.|Una compagnia di attori vi recita una commedia-trappola.|“Essere o non essere” è la sua frase più nota.|È l’opera più lunga del suo autore.
en|The story takes place in the castle of Elsinore.|A troupe of actors performs a play that is a trap.|“To be, or not to be” is its best known line.|It is its author’s longest play.
@jazz
it|Congo Square è uno dei luoghi legati alle sue origini.|Il be-bop e lo swing ne sono stili.|Louis Armstrong e Duke Ellington ne sono figure centrali.|Il primo disco del genere uscì nel 1917.
en|Congo Square is one of the places tied to its origins.|Bebop and swing are styles of it.|Louis Armstrong and Duke Ellington are central figures.|The first record of its kind came out in 1917.
@periodic-table
it|Il suo autore lasciò caselle vuote, sicuro che sarebbero state riempite.|Le sue colonne si chiamano gruppi.|Comincia con l’idrogeno e oggi ha 118 caselle.|Gallio, scandio e germanio furono trovati dopo, con proprietà vicine a quelle previste.
en|Its author left gaps, sure that they would be filled.|Its columns are called groups.|It starts with hydrogen and now has 118 boxes.|Gallium, scandium and germanium were found later, with properties close to those predicted.
@dna
it|Fu isolato per la prima volta nel 1869 da Friedrich Miescher.|Le sue lettere sono quattro: A, C, G, T.|Watson e Crick ne proposero la forma nel 1953.|Srotolato, quello di una sola cellula umana misura circa due metri.
en|Friedrich Miescher first isolated it in 1869.|Its letters are four: A, C, G, T.|Watson and Crick proposed its shape in 1953.|Unrolled, that of a single human cell is about two metres long.
@penicillin
it|Durante la guerra un melone ammuffito aiutò a produrne di più.|Florey e Chain la trasformarono in un farmaco.|Fleming la notò nel 1928 in una piastra dimenticata.|Fleming, Florey e Chain ricevettero insieme il Nobel nel 1945.
en|During the war a mouldy melon helped to produce more of it.|Florey and Chain turned it into a medicine.|Fleming noticed it in 1928 in a forgotten dish.|Fleming, Florey and Chain shared the Nobel Prize in 1945.
@marie-curie
it|Studiò in una università clandestina a Varsavia.|Chiamò un elemento col nome della sua patria, la Polonia.|Durante la guerra portò i raggi X al fronte su furgoni.|È l’unica persona premiata col Nobel in due scienze diverse: fisica e chimica.
en|She studied at a clandestine university in Warsaw.|She named an element after her homeland, Poland.|During the war she took X-rays to the front in vans.|She is the only person with Nobel Prizes in two different sciences: physics and chemistry.
@pi
it|Archimede lo stimò con poligoni di 96 lati.|Ha una sua festa il 14 marzo.|Le sue cifre dopo la virgola non finiscono mai.|È irrazionale: Lambert lo dimostrò nel Settecento.
en|Archimedes estimated it with 96-sided polygons.|It has its own day on 14 March.|Its decimal digits never end.|It is irrational: Lambert proved it in the 1700s.
@fibonacci
it|Studiosi indiani la conoscevano già nella metrica poetica.|Nel Liber abbaci nasce da un problema sui conigli.|Comincia così: 0, 1, 1, 2, 3, 5, 8.|Il rapporto tra due suoi termini vicini tende alla sezione aurea.
en|Indian scholars already knew it from poetic metre.|In the Liber Abaci it comes from a problem about rabbits.|It starts like this: 0, 1, 1, 2, 3, 5, 8.|The ratio of neighbouring terms approaches the golden ratio.
@photosynthesis
it|Avviene in minuscoli organelli chiamati cloroplasti.|Ha una fase luminosa e il ciclo di Calvin.|Consuma anidride carbonica e libera ossigeno.|Anche alghe e certi batteri la compiono, non solo le piante.
en|It happens in tiny organelles called chloroplasts.|It has a light stage and the Calvin cycle.|It uses carbon dioxide and releases oxygen.|Algae and some bacteria do it too, not only plants.
@relativity
it|Un’eclissi del 1919 la rese famosa in tutto il mondo.|I satelliti del GPS devono tenerne conto.|Ha due parti: ristretta e generale.|Prevede che un orologio in alto corra un poco più veloce di uno a terra.
en|An eclipse in 1919 made it famous around the world.|GPS satellites have to take it into account.|It has two parts: special and general.|It predicts that a clock higher up runs slightly faster than one on the ground.
@darwin
it|Dedicò otto anni allo studio dei cirripedi.|Viaggiò per quasi cinque anni sul Beagle.|Pubblicò L’origine delle specie nel 1859.|Il suo ultimo libro parla di lombrichi.
en|He spent eight years studying barnacles.|He travelled for almost five years on the Beagle.|He published On the Origin of Species in 1859.|His last book is about earthworms.
@plate-tectonics
it|Fu accettata solo negli anni Sessanta del Novecento.|Spiega perché certe catene montuose continuano ad alzarsi.|Riprende l’idea della deriva dei continenti di Wegener.|I movimenti sono di pochi centimetri l’anno, come la crescita delle unghie.
en|It was accepted only in the 1960s.|It explains why some mountain ranges keep rising.|It builds on Wegener’s idea of continental drift.|The movements are a few centimetres a year, about as fast as fingernails grow.
@galileo
it|Scrisse che l’universo è un libro in lingua matematica.|Nel 1610 vide quattro lune attorno a Giove.|Fu costretto ad abiurare nel 1633.|Nel 1992 la Chiesa cattolica riconobbe gli errori commessi nel suo caso.
en|He wrote that the universe is a book in mathematical language.|In 1610 he saw four moons around Jupiter.|He was forced to recant in 1633.|In 1992 the Catholic Church acknowledged the errors made in his case.
@mobius
it|Lo descrissero due matematici tedeschi nello stesso anno, il 1858.|Se lo tagli a metà per il lungo, resta un pezzo solo.|Si fa con una striscia di carta e mezzo giro.|Escher vi fece camminare sopra delle formiche in una stampa del 1963.
en|Two German mathematicians described it in the same year, 1858.|Cut it in half lengthwise and it stays in one piece.|You make it from a paper band and half a twist.|Escher made ants walk along it in a 1963 print.
@printing-press
it|Bi Sheng la provò in Cina con pezzi di ceramica.|Usa una lega di piombo, stagno e antimonio.|La Bibbia a 42 linee ne è il primo grande frutto europeo.|Il Jikji, coreano, è il più antico libro rimasto fatto con caratteri di metallo: è del 1377.
en|Bi Sheng tried it in China with ceramic characters.|It uses an alloy of lead, tin and antimony.|The 42-line Bible is its first great European result.|The Korean Jikji is the oldest surviving book made with metal characters: it dates from 1377.
@telescope
it|Nel 1608 un occhialaio olandese ne chiese il brevetto.|Newton ne costruì uno con uno specchio.|I più grandi stanno su montagne alte e asciutte.|Il nome nacque nel 1611, a un banchetto in onore di Galileo.
en|In 1608 a Dutch spectacle maker applied for a patent on it.|Newton built one with a mirror.|The biggest stand on high, dry mountains.|Its name was coined in 1611, at a banquet in honour of Galileo.
@bicycle
it|Un barone tedesco ne presentò un antenato da spingere coi piedi nel 1817.|Un modello dell’Ottocento aveva una ruota davanti enorme.|Il Giro e il Tour si corrono con questa.|Nel mondo ce ne sono più di un miliardo.
en|A German baron showed a foot-pushed ancestor of it in 1817.|One model of the 1800s had a huge front wheel.|The Giro and the Tour are raced on it.|There are more than a billion of them in the world.
@qr-code
it|Nacque nel 1994 per seguire i pezzi delle auto.|Funziona anche se una parte è rovinata.|Ha tre quadrati grandi agli angoli.|Lo creò la giapponese Denso Wave; il nome vuol dire “risposta rapida”.
en|It was born in 1994 to track car parts.|It works even when part of it is damaged.|It has three big squares at its corners.|The Japanese firm Denso Wave created it; the name means “quick response”.
@ada-lovelace
it|Era figlia del poeta Byron, che quasi non conobbe.|Immaginò che una macchina potesse comporre musica.|Lavorò con Charles Babbage sulla macchina analitica.|Un linguaggio di programmazione porta il suo nome di battesimo.
en|She was the daughter of the poet Byron, whom she hardly knew.|She imagined that a machine could compose music.|She worked with Charles Babbage on the Analytical Engine.|A programming language carries her first name.
@web
it|Il capo del suo inventore definì l’idea “vaga ma entusiasmante”.|Il primo sito girava su un computer NeXT.|Lo propose Tim Berners-Lee nel 1989.|Nel 1993 il CERN lo rese libero per tutti.
en|Its inventor’s boss called the idea “vague but exciting”.|The first site ran on a NeXT computer.|Tim Berners-Lee proposed it in 1989.|In 1993 CERN made it free for everyone.
@enigma
it|Alcuni matematici polacchi la violarono già nel 1932.|Non cifrava mai una lettera con sé stessa, e questo era un punto debole.|A Bletchley Park, Turing la attaccò con la “bomba”.|Era nata negli anni Venti anche per uso commerciale.
en|Polish mathematicians broke it as early as 1932.|It never turned a letter into itself, and that was a weakness.|At Bletchley Park, Turing attacked it with the “bombe”.|In the 1920s it was also sold for commercial use.
@typewriter
it|Mark Twain fu tra i primi a consegnare un libro fatto così.|Ha lasciato ai computer la disposizione QWERTY.|La Olivetti Lettera 22 ne è un modello celebre.|Un piccolo campanello avvisava che la riga stava per finire.
en|Mark Twain was among the first to submit a book made this way.|It left computers the QWERTY layout.|The Olivetti Lettera 22 is a famous model of it.|A small bell warned that the line was about to end.
@compass
it|In Cina era usata per la divinazione prima che per navigare.|Vicino al ferro si confonde.|Ha una rosa dei venti e un ago magnetizzato.|Indica il nord magnetico, che si sposta di anno in anno e non coincide con quello geografico.
en|In China it was used for divination before navigation.|Iron nearby confuses it.|It has a rose of directions and a magnetised pointer.|It shows magnetic north, which shifts year by year and is not the same as true north.
@eiffel-tower
it|Doveva restare in piedi soltanto vent’anni.|D’estate si allunga di alcuni centimetri per il caldo.|Fu costruita per l’Esposizione universale.|Fu l’edificio più alto del mondo per circa 40 anni, fino al Chrysler Building.
en|It was meant to stand for only twenty years.|In summer the heat makes it a few centimetres taller.|It was built for a World’s Fair.|It was the tallest structure in the world for about 40 years, until the Chrysler Building.
@velcro
it|L’idea venne a un ingegnere svizzero dopo una passeggiata col cane.|Il nome unisce due parole francesi: velluto e uncinetto.|Ha un lato di asole e uno di ganci e fa rumore quando si apre.|La NASA lo usò nelle missioni Apollo per fissare gli oggetti.
en|A Swiss engineer had the idea after a walk with his dog.|Its name joins two French words: velvet and hook.|It has a side of loops and a side of hooks and is noisy to open.|NASA used it on the Apollo missions to hold objects in place.
@transistor
it|Nacque nei Bell Labs nel dicembre 1947.|Sostituì le valvole nelle radio, che divennero tascabili.|Un chip ne contiene miliardi.|I suoi tre inventori, Bardeen, Brattain e Shockley, ebbero il Nobel nel 1956.
en|It was born at Bell Labs in December 1947.|It replaced valves in radios, which became pocket-sized.|A chip holds billions of them.|Its three inventors, Bardeen, Brattain and Shockley, won the Nobel Prize in 1956.
@chess
it|Un suo antenato indiano si chiamava chaturanga.|Nel 1997 un computer batté il campione del mondo in un incontro.|Finisce con il matto al re.|La regina divenne il pezzo più forte solo alla fine del Quattrocento.
en|An Indian ancestor of it was called chaturanga.|In 1997 a computer beat the world champion in a match.|It ends when the king is mated.|The queen became the strongest piece only at the end of the 1400s.
@coffee
it|Una leggenda etiope parla di capre troppo vivaci.|Arabica e robusta sono le sue specie principali.|In Italia si beve spesso in tazzina, espresso.|Il Brasile ne è il maggiore produttore.
en|An Ethiopian legend tells of overly lively goats.|Arabica and robusta are its main species.|In Italy people often drink it from tiny cups, as espresso.|Brazil is its largest producer.
@pizza
it|L’arte di prepararla è patrimonio immateriale dell’UNESCO dal 2017.|La parola compare già in un documento di Gaeta del 997.|Margherita e marinara sono le versioni classiche.|La storia della regina che diede il nome alla Margherita nel 1889 è messa in dubbio da alcuni storici.
en|The craft of making it has been UNESCO intangible heritage since 2017.|The word already appears in a document from Gaeta of 997.|Margherita and marinara are its classic versions.|The tale of the queen who gave her name to the Margherita in 1889 is doubted by some historians.
@chocolate
it|Maya e Aztechi lo bevevano amaro e speziato.|I suoi semi furono usati anche come moneta.|Può essere fondente, al latte o bianco.|La prima tavoletta moderna uscì nel 1847 in Inghilterra, dalla ditta Fry.
en|The Maya and the Aztecs drank it bitter and spiced.|Its seeds were also used as money.|It can be dark, milk or white.|The first modern bar came out in England in 1847, made by the firm Fry.
@moka
it|Ha otto lati e un manico scuro.|L’acqua sale per la pressione del vapore.|La disegnò Alfonso Bialetti nel 1933.|È esposta in musei di design come il MoMA di New York.
en|It has eight sides and a dark handle.|Steam pressure pushes the water up.|Alfonso Bialetti’s firm launched it in 1933.|It is shown in design museums, MoMA in New York among them.
@marathon
it|La distanza attuale fu fissata nel 1921.|Il nome ricorda una battaglia del 490 a.C.|Si corre ogni anno a New York, Berlino e Boston.|Nel 1908 Dorando Pietri tagliò per primo il traguardo a Londra, ma fu squalificato perché aiutato.
en|Its present distance was fixed in 1921.|Its name recalls a battle of 490 BC.|New York, Berlin and Boston each hold one every year.|In 1908 Dorando Pietri finished first in London but was disqualified because he had been helped.
@origami
it|Akira Yoshizawa inventò i segni usati nei suoi schemi.|Ha ispirato pannelli solari e strumenti medici pieghevoli.|La gru è il suo modello più famoso.|Una tradizione dice che chi piega mille gru vedrà esaudito un desiderio.
en|Akira Yoshizawa devised the symbols used in its diagrams.|It has inspired solar panels and foldable medical tools.|The crane is its most famous model.|Tradition says that whoever folds a thousand cranes will be granted a wish.
@tea
it|Una leggenda ne attribuisce la scoperta all’imperatore Shennong.|Verde, nero e oolong vengono dalla stessa pianta.|Nel 1773 a Boston ne gettarono in mare intere casse.|Dopo l’acqua, è la bevanda più consumata al mondo.
en|Legend credits its discovery to the emperor Shennong.|Green, black and oolong come from the same plant.|In 1773 whole chests of it were thrown into Boston harbour.|After water, it is the most widely consumed drink in the world.
@umbrella
it|Nell’antico Oriente era segno di rango e riparava dal sole.|A Londra Jonas Hanway fu deriso perché lo usava.|Mary Poppins ci vola.|Il nome viene dal latino umbra, cioè ombra: il sole viene prima della pioggia.
en|In the ancient East it was a sign of rank and gave shelter from the sun.|In London Jonas Hanway was mocked for using one.|Mary Poppins flies with one.|Its name comes from the Latin umbra, shade: the sun came before the rain.
@sudoku
it|La versione moderna apparve su una rivista americana nel 1979 con un altro nome.|Non richiede calcoli, solo logica.|Si riempie con le cifre da 1 a 9 senza ripeterle.|Per avere una sola soluzione servono almeno 17 numeri di partenza.
en|Its modern form appeared in an American magazine in 1979 under another name.|It needs no arithmetic, only logic.|You fill it with digits from 1 to 9 without repeating them.|To have a single solution it needs at least 17 starting numbers.
@parmesan
it|Boccaccio ne immagina una montagna intera, grattugiata.|Le forme vengono controllate battendole con un martelletto.|Si produce tra Parma, Reggio Emilia, Modena, Bologna e Mantova.|Per una forma servono circa 550 litri di latte.
en|Boccaccio imagined a whole mountain of it, grated.|Wheels are tested by tapping them with a small hammer.|It is made around Parma, Reggio Emilia, Modena, Bologna and Mantua.|One wheel takes about 550 litres of milk.
@rubik
it|Il suo inventore, professore di architettura, impiegò circa un mese a risolverlo.|Ha oltre 43 miliardi di miliardi di combinazioni.|Fu un enorme successo negli anni Ottanta.|Da qualunque posizione bastano al massimo 20 mosse.
en|Its inventor, who taught architecture, took about a month to solve it.|It has over 43 quintillion combinations.|It was a huge craze in the 1980s.|From any position, 20 moves at most are enough.
#EXTRA
@quokka
it|Sull’isola di Rottnest, in Australia, si lascia avvicinare dai turisti.
en|On Rottnest Island, in Australia, it lets tourists come close.
@narwhal
it|Nel Medioevo il suo dente era venduto come corno di unicorno.
en|In the Middle Ages its tooth was sold as unicorn horn.
@kakapo
it|È il pappagallo più pesante del mondo; ne restano poche centinaia, quasi tutti con un nome.
en|It is the world’s heaviest parrot; only a few hundred are left, nearly all with a name.
@baobab
it|Sei delle sue otto specie vivono solo in Madagascar.
en|Six of its eight species live only in Madagascar.
@rafflesia
it|Non ha foglie, fusto né vere radici: vive da parassita su una vite.
en|It has no leaves, stem or true roots: it lives as a parasite on a vine.
@pando
it|Migliaia di tronchi di pioppo tremulo condividono un’unica radice.
en|Thousands of aspen trunks share a single root system.
@ball-lightning
it|Testimonianze ce ne sono da secoli, una spiegazione condivisa ancora no.
en|There have been reports for centuries, but there is still no agreed explanation.
@giants-causeway
it|La leggenda dice che la costruì il gigante Finn McCool per raggiungere la Scozia.
en|Legend says the giant Finn McCool built it to reach Scotland.
@mimosa-pudica
it|Se la si disturba più volte senza danno, impara a non chiudersi più.
en|Disturbed again and again without harm, it learns to stop folding.
@oumuamua
it|Fu scoperto dalle Hawaii nel 2017: il nome hawaiano ricorda un messaggero da lontano.
en|It was discovered from Hawaii in 2017: its Hawaiian name suggests a messenger from afar.
@ceres
it|Lo scoprì Giuseppe Piazzi da Palermo, la notte di Capodanno del 1801.
en|Giuseppe Piazzi discovered it from Palermo on New Year’s Day 1801.
@olympus-mons
it|È largo circa 600 chilometri: dalla base non se ne vedrebbe la cima.
en|It is about 600 kilometres wide: from its base you could not see the top.
@titan
it|La sonda Huygens vi atterrò nel gennaio 2005, il punto più lontano mai raggiunto con un atterraggio.
en|The Huygens probe landed there in January 2005, the most distant landing ever made.
@andromeda
it|Si vede a occhio nudo: la sua luce è partita circa 2,5 milioni di anni fa.
en|You can see it with the naked eye: its light left about 2.5 million years ago.
@wow-signal
it|Durò 72 secondi; l’astronomo Jerry Ehman scrisse “Wow!” sul tabulato.
en|It lasted 72 seconds; astronomer Jerry Ehman wrote “Wow!” on the printout.
@pulsar
it|Jocelyn Bell scoprì la prima nel 1967; per scherzo la chiamarono LGM, omini verdi.
en|Jocelyn Bell found the first one in 1967; as a joke it was labelled LGM, little green men.
@webb
it|Il suo specchio dorato è composto da 18 esagoni.
en|Its golden mirror is made of 18 hexagons.
@crab-nebula
it|Gli astronomi cinesi annotarono la “stella ospite” del 1054, visibile anche di giorno.
en|Chinese astronomers noted the “guest star” of 1054, visible even by day.
@tristan
it|Il centro abitato si chiama Edinburgh of the Seven Seas.
en|Its settlement is called Edinburgh of the Seven Seas.
@seed-vault
it|Il primo ritiro di semi avvenne nel 2015, per ricostruire una raccolta siriana.
en|The first withdrawal of seeds came in 2015, to rebuild a Syrian collection.
@socotra
it|L’albero del sangue di drago, dalla resina rossa, cresce spontaneo solo qui.
en|The dragon’s blood tree, with its red resin, grows wild only here.
@easter-island
it|Prende il nome dal giorno in cui vi giunse l’olandese Roggeveen, la Pasqua del 1722.
en|It is named after the day the Dutchman Roggeveen arrived, Easter Sunday 1722.
@kyoto
it|Fu capitale del Giappone per oltre mille anni.
en|It was the capital of Japan for more than a thousand years.
@samarkand
it|Ulugh Beg vi costruì nel Quattrocento uno dei maggiori osservatori del suo tempo.
en|Ulugh Beg built one of the great observatories of his age there in the 1400s.
@ushuaia
it|Contende a Puerto Williams, in Cile, il titolo di città più a sud del mondo.
en|It competes with Puerto Williams, in Chile, for the title of southernmost city in the world.
@alberobello
it|I trulli si costruivano a secco: secondo la tradizione, per smontarli in fretta e non pagare tasse.
en|Trulli were built without mortar: tradition says so they could be taken down fast to avoid tax.
@titicaca
it|Gli Uros vi abitano su isole galleggianti fatte di canne.
en|The Uros people live there on floating islands made of reeds.
@voynich
it|La pergamena è stata datata all’inizio del Quattrocento.
en|Its parchment has been dated to the early 1400s.
@bayeux
it|Nonostante il nome non è un arazzo tessuto, ma un ricamo.
en|Despite its name it is not a woven tapestry but an embroidery.
@terracotta-army
it|Lo trovarono nel 1974 alcuni contadini che scavavano un pozzo.
en|Farmers digging a well found it in 1974.
@phaistos
it|I segni furono impressi uno a uno con dei timbri: 45 simboli diversi.
en|Its signs were pressed in one by one with stamps: 45 different symbols.
@emu-war
it|Nel 1932 gli uccelli si dispersero così bene che i militari si ritirarono.
en|In 1932 the birds scattered so well that the soldiers withdrew.
@tulip-mania
it|Nel 1637, al culmine, un bulbo raro poteva valere quanto una casa.
en|At its peak in 1637 a rare bulb could be worth as much as a house.
@nebra
it|Mostra il Sole o la Luna piena, una falce e stelle, forse le Pleiadi.
en|It shows the Sun or full Moon, a crescent and stars, perhaps the Pleiades.
@knossos
it|Il mito vi colloca il labirinto del Minotauro.
en|Myth places the labyrinth of the Minotaur there.
@appian-way
it|I Romani la chiamavano regina viarum, regina delle strade.
en|The Romans called it regina viarum, queen of roads.
@theremin
it|Il suo inventore, il russo Lev Termen, lo presentò anche a Lenin.
en|Its inventor, the Russian Leon Theremin, showed it to Lenin.
@commedia
it|Arlecchino, Pantalone e Colombina nascono qui.
en|Harlequin, Pantalone and Columbina were born here.
@haiku
it|Matsuo Bashō ne è il maestro più celebre; il suo più noto parla di una rana.
en|Matsuo Bashō is its most famous master; his best known one is about a frog.
@sagrada-familia
it|La costruzione cominciò nel 1882.
en|Construction began in 1882.
@moby-dick
it|Il capitano Achab le dà la caccia sulla nave Pequod.
en|Captain Ahab hunts the whale from the ship Pequod.
@cage-433
it|Alla prima del 1952 il pianista David Tudor chiuse e aprì il coperchio per segnare i tre movimenti.
en|At the premiere in 1952 the pianist David Tudor closed and opened the lid to mark its three movements.
@bauhaus
it|Fondata da Walter Gropius nel 1919 a Weimar, durò solo 14 anni.
en|Founded by Walter Gropius in Weimar in 1919, it lasted only 14 years.
@kintsugi
it|La crepa non si nasconde: diventa parte della storia dell’oggetto.
en|The crack is not hidden: it becomes part of the object’s story.
@four-seasons
it|Ogni concerto è accompagnato da un sonetto che ne descrive le scene.
en|Each concerto comes with a sonnet that describes its scenes.
@schrodinger-cat
it|Fu proposto nel 1935 per mostrare quanto fosse strana una certa lettura della teoria.
en|It was proposed in 1935 to show how odd one reading of the theory was.
@pitch-drop
it|Quello dell’Università del Queensland è in corso dal 1927.
en|The one at the University of Queensland has been running since 1927.
@golden-ratio
it|Si trova nel pentagono regolare, tra diagonale e lato.
en|It is found in the regular pentagon, between diagonal and side.
@absolute-zero
it|Corrisponde a −273,15 gradi Celsius e non si può raggiungere del tutto.
en|It equals −273.15 degrees Celsius and can never quite be reached.
@rosalind-franklin
it|La Fotografia 51 del suo gruppo fu decisiva per capire la doppia elica.
en|Her group’s Photo 51 was crucial to understanding the double helix.
@monty-hall
it|Cambiare porta raddoppia le probabilità: da un terzo a due terzi.
en|Switching doors doubles your chances: from one third to two thirds.
@helium
it|Fu notato nella luce solare durante l’eclissi del 1868, prima che sulla Terra.
en|It was noticed in sunlight during the eclipse of 1868, before it was found on Earth.
@klein-bottle
it|Senza che attraversi sé stessa può esistere solo in quattro dimensioni.
en|Without passing through itself it can exist only in four dimensions.
@mendeleev
it|L’elemento 101 porta il suo nome.
en|Element 101 is named after him.
@braille
it|Louis Braille lo ideò da ragazzo, partendo da una scrittura notturna per soldati.
en|Louis Braille devised it as a teenager, starting from a night-writing code for soldiers.
@balloon
it|Nel 1783 i primi passeggeri furono una pecora, un’anatra e un gallo.
en|In 1783 the first passengers were a sheep, a duck and a rooster.
@morse
it|SOS fu scelto perché è facile da riconoscere, non come sigla di una frase.
en|SOS was chosen because it is easy to recognise, not as an abbreviation.
@abacus
it|Il nome della versione giapponese è soroban, e c’è ancora chi ci gareggia.
en|The Japanese version is called a soroban, and people still compete with it.
@zipper
it|Gideon Sundback ne mise a punto la forma moderna negli anni Dieci del Novecento.
en|Gideon Sundback perfected its modern form in the 1910s.
@difference-engine
it|Il Museo della scienza di Londra ne completò una nel 1991, e funziona.
en|The Science Museum in London completed one in 1991, and it works.
@trabant
it|La carrozzeria era in Duroplast, una resina rinforzata con fibre di scarto.
en|Its body was made of Duroplast, a resin reinforced with waste fibres.
@ferris-wheel
it|La prima, di George Ferris, era alta 80 metri e voleva sfidare la torre Eiffel.
en|The first, by George Ferris, stood 80 metres high and was meant to rival the Eiffel Tower.
@steam-engine
it|James Watt la rese molto più efficiente con un condensatore separato.
en|James Watt made it far more efficient with a separate condenser.
@sauna
it|In Finlandia ce ne sono milioni, per poco più di cinque milioni di abitanti.
en|Finland has millions of them for little more than five million people.
@kimchi
it|Prepararlo insieme in autunno è una tradizione, il kimjang, riconosciuta dall’UNESCO.
en|Making it together in autumn is a tradition, kimjang, recognised by UNESCO.
@yo-yo
it|Un vaso greco di circa 2.500 anni fa mostra un ragazzo che ci gioca.
en|A Greek vase about 2,500 years old shows a boy playing with one.
@curling
it|Le pietre olimpiche sono di granito dell’isola scozzese di Ailsa Craig.
en|Olympic stones are made of granite from the Scottish island of Ailsa Craig.
@wasabi
it|Quello servito di solito è rafano colorato: la pianta vera è rara e costosa.
en|What is usually served is coloured horseradish: the real plant is rare and expensive.
@paper-clip
it|La forma più diffusa, detta Gem, non fu mai brevettata.
en|The most common shape, called Gem, was never patented.
@umami
it|Il chimico Kikunae Ikeda lo riconobbe nel brodo di alga kombu.
en|Chemist Kikunae Ikeda identified it in broth made from kombu seaweed.
@rock-paper-scissors
it|Giochi simili esistevano in Cina già molti secoli fa.
en|Similar games existed in China many centuries ago.
@kite
it|Nacque in Asia; i fratelli Wright ne usarono uno per provare le loro ali.
en|It was born in Asia; the Wright brothers used one to test their wings.
`;
export const TEXTS = {};
let id = null;
for (const line of RAW.split('\n')) {
  if (!line || line.startsWith('#')) continue;
  if (line.startsWith('@')) { id = line.slice(1); TEXTS[id] = {}; continue; }
  const [lang, ...parts] = line.split('|');
  TEXTS[id][lang] = { clues: parts.slice(0, -1), fact: parts[parts.length - 1] };
}
