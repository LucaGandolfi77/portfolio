// The atlas: every article the game knows. Titles and one-line descriptions are
// our own wording. Row: id | category | IT label | IT article (if different) | IT line
//                     | EN label | EN article (if different) | EN line
// Rows before CORE_END also have hand-written clues in clues.js.
// Read counts, Wikidata ids and links come from measured.js (tools/measure.mjs).

export const CATEGORIES = ['nature', 'space', 'places', 'history', 'arts', 'science', 'tech', 'everyday'];

const RAW = `
axolotl|nature|Axolotl|Ambystoma mexicanum|anfibio messicano che resta larva per tutta la vita|Axolotl||Mexican amphibian that keeps its larval form for life
tardigrade|nature|Tardigradi|Tardigrada|animali microscopici capaci di resistere quasi a tutto|Tardigrade||microscopic animals that survive almost anything
ginkgo|nature|Ginkgo|Ginkgo biloba|albero unico superstite del suo gruppo|Ginkgo|Ginkgo biloba|the only surviving tree of its whole group
platypus|nature|Ornitorinco|Ornithorhynchus anatinus|mammifero australiano che depone uova|Platypus||Australian mammal that lays eggs
blue-whale|nature|Balenottera azzurra|Balaenoptera musculus|l’animale più grande del pianeta|Blue whale||the largest animal on the planet
coelacanth|nature|Celacanto|Coelacanthiformes|pesce creduto estinto e ritrovato vivo|Coelacanth||fish thought extinct, then found alive
barrier-reef|nature|Grande barriera corallina||la più estesa costruzione di esseri viventi|Great Barrier Reef||the largest coral system in the world
aurora|nature|Aurora polare||luci del cielo accese dal vento solare|Aurora||lights in the sky lit by the solar wind
amber|nature|Ambra|Ambra (resina)|resina fossile di antichi alberi|Amber||fossil resin of ancient trees
giant-sequoia|nature|Sequoia gigante|Sequoiadendron giganteum|gli alberi più massicci della Terra|Giant sequoia|Sequoiadendron giganteum|the most massive trees on Earth
okapi|nature|Okapi|Okapia johnstoni|parente della giraffa con le zampe a strisce|Okapi||relative of the giraffe with striped legs
venus-flytrap|nature|Dionea|Dionaea muscipula|pianta carnivora che chiude le foglie a scatto|Venus flytrap||carnivorous plant with leaves that snap shut
saturn|space|Saturno|Saturno (astronomia)|gigante gassoso famoso per i suoi anelli|Saturn||gas giant famous for its rings
halley|space|Cometa di Halley||visitatrice con la coda che torna circa ogni 76 anni|Halley's Comet||visitor with a tail, back about every 76 years
voyager-1|space|Voyager 1||l’oggetto umano più lontano dalla Terra|Voyager 1||the human-made object farthest from Earth
apollo-11|space|Apollo 11||la prima missione a portare persone sulla Luna|Apollo 11||the first mission to land people on the Moon
black-hole|space|Buco nero||regione da cui nemmeno la luce può uscire|Black hole||region from which not even light escapes
milky-way|space|Via Lattea||la galassia che contiene il Sistema solare|Milky Way||the galaxy that contains the Solar System
pluto|space|Plutone|Plutone (astronomia)|pianeta nano declassato nel 2006|Pluto||dwarf planet, reclassified in 2006
europa|space|Europa (luna)|Europa (astronomia)|satellite di Giove con un oceano sotto il ghiaccio|Europa (moon)||moon of Jupiter with an ocean under its ice
iss|space|Stazione Spaziale Internazionale|Stazione spaziale internazionale|laboratorio abitato in orbita terrestre|International Space Station||inhabited laboratory in Earth orbit
big-bang|space|Big Bang||modello sull’origine dell’universo in espansione|Big Bang||model for the origin of the expanding universe
hubble|space|Telescopio Hubble|Telescopio spaziale Hubble|osservatorio in orbita dal 1990|Hubble Space Telescope||observatory in orbit since 1990
sputnik|space|Sputnik 1||il primo satellite artificiale|Sputnik 1||the first artificial satellite
venice|places|Venezia||città italiana costruita su una laguna|Venice||Italian city built on a lagoon
machu-picchu|places|Machu Picchu||città inca sulle montagne del Perù|Machu Picchu||Inca town in the mountains of Peru
antarctica|places|Antartide||il continente più freddo e secco|Antarctica||the coldest and driest continent
matera|places|Matera||città dei Sassi, in Basilicata|Matera||city of cave dwellings in southern Italy
timbuktu|places|Timbuctù||città del Mali celebre per i manoscritti|Timbuktu||city in Mali famous for its manuscripts
mariana-trench|places|Fossa delle Marianne||il punto più profondo degli oceani|Mariana Trench||the deepest part of the oceans
iceland|places|Islanda||isola di vulcani e ghiacciai nell’Atlantico|Iceland||Atlantic island of volcanoes and glaciers
petra|places|Petra|Petra (Giordania)|città nabatea scavata nella roccia|Petra||Nabataean city carved into rock
colosseum|places|Colosseo||il più grande anfiteatro romano|Colosseum||the largest Roman amphitheatre
great-wall|places|Grande Muraglia|Grande muraglia cinese|fortificazioni lunghe migliaia di chilometri|Great Wall of China||fortifications thousands of kilometres long
baikal|places|Lago Bajkal||la massa d’acqua dolce più profonda, in Siberia|Lake Baikal||the deepest body of fresh water, in Siberia
stromboli|places|Stromboli|Isola di Stromboli|vulcano nel mare in attività quasi continua|Stromboli||volcanic island in almost constant activity
rosetta-stone|history|Stele di Rosetta||pietra che permise di leggere i geroglifici|Rosetta Stone||slab that made hieroglyphs readable
silk-road|history|Via della seta||rete di commerci tra Asia ed Europa|Silk Road||trade network between Asia and Europe
hammurabi|history|Codice di Hammurabi||raccolta di leggi babilonesi su pietra|Code of Hammurabi||Babylonian collection of laws on stone
magna-carta|history|Magna Carta|Magna Carta|patto del 1215 che limitò il re d’Inghilterra|Magna Carta||1215 charter that limited the English king
library-alexandria|history|Biblioteca di Alessandria||la più celebre raccolta di libri antica|Library of Alexandria||the most famous book collection of antiquity
roman-aqueduct|history|Acquedotti romani|Acquedotto romano|opere che portavano acqua alle città antiche|Roman aqueduct||works that carried water to ancient cities
marco-polo|history|Marco Polo||viaggiatore veneziano alla corte del Kublai Khan|Marco Polo||Venetian traveller at the court of Kublai Khan
cleopatra|history|Cleopatra||ultima regina dell’Egitto tolemaico|Cleopatra||last queen of Ptolemaic Egypt
hanseatic|history|Lega anseatica||alleanza di città mercantili del nord Europa|Hanseatic League||alliance of northern European merchant towns
antikythera|history|Macchina di Anticitera||antico calcolatore a ingranaggi|Antikythera mechanism||ancient geared calculator
berlin-wall|history|Muro di Berlino||barriera che divise una capitale fino al 1989|Berlin Wall||barrier that split a capital until 1989
french-revolution|history|Rivoluzione francese||rivolgimento che abolì l’antico regime dal 1789|French Revolution||upheaval that ended an old order from 1789
mona-lisa|arts|Gioconda||ritratto di Leonardo conservato al Louvre|Mona Lisa||portrait by Leonardo kept in the Louvre
divine-comedy|arts|Divina Commedia||poema di Dante sui tre regni dell’aldilà|Divine Comedy||Dante’s poem on the three realms of the afterlife
starry-night|arts|Notte stellata||cielo a vortici dipinto da van Gogh|The Starry Night||swirling sky painted by van Gogh
beethoven-9|arts|Nona sinfonia|Sinfonia n. 9 (Beethoven)|l’ultima di Beethoven, con l’Inno alla gioia|Ninth Symphony|Symphony No. 9 (Beethoven)|Beethoven’s last, with the Ode to Joy
pinocchio|arts|Pinocchio||burattino di legno creato da Collodi|Pinocchio||wooden puppet created by Collodi
don-quixote|arts|Don Chisciotte|Don Chisciotte della Mancia|romanzo di Cervantes su un cavaliere fuori tempo|Don Quixote||novel by Cervantes about a knight out of his time
great-wave|arts|La grande onda|La grande onda di Kanagawa|stampa giapponese di Hokusai|The Great Wave|The Great Wave off Kanagawa|Japanese print by Hokusai
frida-kahlo|arts|Frida Kahlo||pittrice messicana nota per gli autoritratti|Frida Kahlo||Mexican painter known for self-portraits
little-prince|arts|Il piccolo principe||racconto di Saint-Exupéry su un bambino e una rosa|The Little Prince||Saint-Exupéry’s tale of a boy and a rose
stradivarius|arts|Stradivari|Antonio Stradivari|liutaio di Cremona, autore di violini celebri|Stradivari|Antonio Stradivari|Cremona luthier who made celebrated violins
hamlet|arts|Amleto||tragedia di Shakespeare su un principe danese|Hamlet||Shakespeare’s tragedy about a Danish prince
jazz|arts|Jazz||musica nata a New Orleans, fatta di improvvisazione|Jazz||music born in New Orleans, built on improvisation
periodic-table|science|Tavola periodica|Tavola periodica degli elementi|la griglia ordinata dei mattoni della chimica|Periodic table||the ordering of the chemical elements
dna|science|DNA||molecola a doppia elica dell’eredità biologica|DNA||double-helix molecule of heredity
penicillin|science|Penicillina||antibiotico scoperto grazie a una muffa|Penicillin||antibiotic discovered thanks to a mould
marie-curie|science|Marie Curie||due premi Nobel per gli studi sulla radioattività|Marie Curie||two Nobel Prizes for work on radioactivity
pi|science|Pi greco||rapporto tra circonferenza e diametro|Pi||ratio of a circle’s circumference to its diameter
fibonacci|science|Successione di Fibonacci||numeri in cui ciascuno è la somma dei due precedenti|Fibonacci sequence||numbers where each is the sum of the two before
photosynthesis|science|Fotosintesi|Fotosintesi clorofilliana|come le piante trasformano la luce in zuccheri|Photosynthesis||how plants turn light into sugars
relativity|science|Relatività|Teoria della relatività|la fisica di Einstein su spazio, tempo e gravità|Relativity|Theory of relativity|Einstein’s physics of space, time and gravity
darwin|science|Charles Darwin||naturalista dell’evoluzione per selezione naturale|Charles Darwin||naturalist of evolution by natural selection
plate-tectonics|science|Tettonica delle placche||teoria sui movimenti della crosta terrestre|Plate tectonics||theory of the movements of Earth’s crust
galileo|science|Galileo Galilei||scienziato pisano che puntò il telescopio al cielo|Galileo Galilei||Pisan scientist who turned the telescope to the sky
mobius|science|Nastro di Möbius||superficie con una sola faccia|Möbius strip||surface with only one side
printing-press|tech|Stampa a caratteri mobili||tecnica diffusa in Europa da Gutenberg|Movable type||technique spread in Europe by Gutenberg
telescope|tech|Telescopio||strumento per osservare oggetti lontani|Telescope||instrument for observing distant objects
bicycle|tech|Bicicletta||veicolo a due ruote mosso dai pedali|Bicycle||two-wheeled vehicle driven by pedals
qr-code|tech|Codice QR||quadrato di moduli leggibile dai telefoni|QR code||square of modules that phones can read
ada-lovelace|tech|Ada Lovelace||matematica che scrisse un algoritmo nell’Ottocento|Ada Lovelace||mathematician who published an algorithm in the 1800s
web|tech|World Wide Web||le pagine collegate di Internet, ideate al CERN|World Wide Web||the linked pages of the Internet, devised at CERN
enigma|tech|Macchina Enigma|Enigma (crittografia)|cifratrice a rotori usata dalla Germania|Enigma machine||rotor cipher device used by Germany
typewriter|tech|Macchina per scrivere||tastiera meccanica che stampa su carta|Typewriter||mechanical keyboard that prints on paper
compass|tech|Bussola||strumento con ago che indica il nord|Compass||instrument with a needle that points north
eiffel-tower|tech|Torre Eiffel||il gigante di ferro di Parigi, del 1889|Eiffel Tower||the iron giant of Paris, from 1889
velcro|tech|Velcro|Chiusura a strappo|sistema per allacciare ispirato alle bardane|Velcro||tear-open fastening inspired by burrs
transistor|tech|Transistor||componente alla base dell’elettronica moderna|Transistor||component at the heart of modern electronics
chess|everyday|Scacchi||gioco di strategia su 64 caselle|Chess||strategy game on 64 squares
coffee|everyday|Caffè||bevanda di semi tostati e macinati|Coffee||drink of roasted, ground seeds
pizza|everyday|Pizza||impasto cotto in forno simbolo di Napoli|Pizza||baked dough that is a symbol of Naples
chocolate|everyday|Cioccolato||alimento ricavato dai semi di cacao|Chocolate||food made from cocoa seeds
moka|everyday|Moka||caffettiera da fornello in alluminio|Moka pot||aluminium stovetop coffee maker
marathon|everyday|Maratona|Maratona (atletica leggera)|corsa di 42,195 chilometri|Marathon||running race of 42.195 kilometres
origami|everyday|Origami||arte giapponese di piegare la carta|Origami||Japanese art of folding paper
tea|everyday|Tè||infuso di foglie, tra le bevande più diffuse|Tea||infusion of leaves, among the most common drinks
umbrella|everyday|Ombrello||riparo pieghevole contro la pioggia|Umbrella||folding shelter against rain
sudoku|everyday|Sudoku||rompicapo di numeri in una griglia 9 per 9|Sudoku||number puzzle on a 9 by 9 grid
parmesan|everyday|Parmigiano Reggiano||formaggio stagionato emiliano a pasta dura|Parmesan||hard aged cheese from Emilia
rubik|everyday|Cubo di Rubik||rompicapo a facce colorate inventato in Ungheria|Rubik's Cube||coloured puzzle invented in Hungary
#CORE_END
quokka|nature|Quokka|Setonix brachyurus|piccolo marsupiale che sembra sorridere|Quokka||small marsupial that seems to smile
narwhal|nature|Narvalo|Monodon monoceros|cetaceo artico con un lungo dente a spirale|Narwhal||Arctic whale with a long spiral tooth
kakapo|nature|Kakapo|Strigops habroptila|pappagallo notturno che non vola|Kākāpō||nocturnal parrot that cannot fly
baobab|nature|Baobab|Adansonia|alberi dal tronco enorme che conserva acqua|Baobab|Adansonia|trees with huge trunks that store water
rafflesia|nature|Rafflesia|Rafflesia arnoldii|il fiore singolo più grande, dall’odore sgradevole|Rafflesia|Rafflesia arnoldii|the largest single flower, with a foul smell
pando|nature|Pando|Pando (albero)|bosco dello Utah che è un unico organismo|Pando|Pando (tree)|a Utah grove that is one single organism
ball-lightning|nature|Fulmine globulare||sfere luminose viste durante i temporali|Ball lightning||glowing spheres reported during storms
giants-causeway|nature|Selciato del gigante||colonne di basalto sulla costa nordirlandese|Giant's Causeway||basalt columns on the Northern Irish coast
mimosa-pudica|nature|Mimosa pudica||pianta che chiude le foglie se toccata|Mimosa pudica||plant that folds its leaves when touched
oumuamua|space|ʻOumuamua|1I/ʻOumuamua|il primo oggetto interstellare osservato|ʻOumuamua|1I/ʻOumuamua|the first interstellar object observed
ceres|space|Cerere|Cerere (astronomia)|pianeta nano nella fascia degli asteroidi|Ceres|Ceres (dwarf planet)|dwarf planet in the asteroid belt
olympus-mons|space|Olympus Mons||vulcano marziano alto oltre 20 chilometri|Olympus Mons||Martian volcano more than 20 kilometres high
titan|space|Titano|Titano (astronomia)|luna di Saturno con laghi di metano|Titan|Titan (moon)|moon of Saturn with methane lakes
andromeda|space|Galassia di Andromeda||la grande galassia più vicina alla nostra|Andromeda Galaxy||the nearest large galaxy to ours
wow-signal|space|Segnale Wow!||misterioso segnale radio captato nel 1977|Wow! signal||mysterious radio signal picked up in 1977
pulsar|space|Pulsar||stella di neutroni che lampeggia come un faro|Pulsar||neutron star that blinks like a lighthouse
webb|space|Telescopio James Webb|Telescopio spaziale James Webb|osservatorio a infrarossi lanciato nel 2021|James Webb Telescope|James Webb Space Telescope|infrared observatory launched in 2021
crab-nebula|space|Nebulosa Granchio||resti di una supernova vista nel 1054|Crab Nebula||remains of a supernova seen in 1054
tristan|places|Tristan da Cunha||l’arcipelago abitato più remoto|Tristan da Cunha||the most remote inhabited archipelago
seed-vault|places|Deposito dei semi delle Svalbard|Svalbard Global Seed Vault|riserva di semi scavata nel permafrost|Svalbard Seed Vault|Svalbard Global Seed Vault|seed reserve dug into the permafrost
socotra|places|Socotra||isola dagli alberi a forma di ombrello|Socotra||island of umbrella-shaped trees
easter-island|places|Isola di Pasqua||isola del Pacifico con le statue moai|Easter Island||Pacific island with the moai statues
kyoto|places|Kyoto||antica capitale imperiale giapponese|Kyoto||former imperial capital of Japan
samarkand|places|Samarcanda||città uzbeka dalle cupole azzurre|Samarkand||Uzbek city of blue domes
ushuaia|places|Ushuaia||città argentina nella Terra del Fuoco|Ushuaia||Argentine city in Tierra del Fuego
alberobello|places|Alberobello||paese pugliese dei trulli|Alberobello||town of conical trulli houses in Apulia
titicaca|places|Lago Titicaca|Titicaca|grande lago d’alta quota tra Perù e Bolivia|Lake Titicaca||large high-altitude lake between Peru and Bolivia
voynich|history|Manoscritto Voynich||libro illustrato in una scrittura mai decifrata|Voynich manuscript||illustrated book in an undeciphered script
bayeux|history|Arazzo di Bayeux||ricamo medievale lungo quasi 70 metri|Bayeux Tapestry||medieval embroidery nearly 70 metres long
terracotta-army|history|Esercito di terracotta||migliaia di statue a guardia di un imperatore|Terracotta Army||thousands of statues guarding an emperor
phaistos|history|Disco di Festo||disco cretese con simboli a stampo|Phaistos Disc||Cretan disc with stamped symbols
emu-war|history|Guerra degli emù||spedizione australiana fallita contro grandi uccelli|Emu War||failed Australian campaign against large birds
tulip-mania|history|Bolla dei tulipani||febbre olandese per i bulbi nel Seicento|Tulip mania||Dutch bulb craze of the 1600s
nebra|history|Disco di Nebra||antica raffigurazione del cielo in bronzo|Nebra sky disc|Nebra sky disc|ancient bronze picture of the sky
knossos|history|Cnosso||il grande palazzo minoico di Creta|Knossos||the great Minoan palace of Crete
appian-way|history|Via Appia||strada romana verso Brindisi|Appian Way||Roman road to Brindisi
theremin|arts|Theremin||strumento musicale che si suona senza toccarlo|Theremin||musical instrument played without touch
commedia|arts|Commedia dell’arte|Commedia dell'arte|teatro italiano di maschere e improvvisazione|Commedia dell’arte|Commedia dell'arte|Italian theatre of masks and improvisation
haiku|arts|Haiku||poesia giapponese di diciassette sillabe|Haiku||Japanese poem of seventeen syllables
sagrada-familia|arts|Sagrada Família||basilica di Gaudí a Barcellona|Sagrada Família||Gaudí’s basilica in Barcelona
moby-dick|arts|Moby Dick||romanzo di Melville su una balena bianca|Moby-Dick||Melville’s novel about a white whale
cage-433|arts|4′33″|4'33"|brano di John Cage senza note suonate|4′33″||John Cage piece without played notes
bauhaus|arts|Bauhaus||scuola tedesca di arte e design|Bauhaus||German school of art and design
kintsugi|arts|Kintsugi||arte di riparare la ceramica con l’oro|Kintsugi||art of mending pottery with gold
four-seasons|arts|Le quattro stagioni||quattro concerti per violino di Vivaldi|The Four Seasons|The Four Seasons (Vivaldi)|four violin concertos by Vivaldi
schrodinger-cat|science|Gatto di Schrödinger|Paradosso del gatto di Schrödinger|esperimento mentale sulla meccanica quantistica|Schrödinger's cat||thought experiment on quantum mechanics
pitch-drop|science|Esperimento della goccia di pece||una goccia che cade ogni dieci anni circa|Pitch drop experiment||one drop falls about every ten years
golden-ratio|science|Sezione aurea||proporzione vicina a 1,618|Golden ratio||proportion close to 1.618
absolute-zero|science|Zero assoluto||la temperatura più bassa possibile|Absolute zero||the lowest possible temperature
rosalind-franklin|science|Rosalind Franklin||chimica che fotografò il DNA ai raggi X|Rosalind Franklin||chemist who took X-ray images of DNA
monty-hall|science|Problema di Monty Hall||rompicapo di probabilità con tre porte|Monty Hall problem||probability puzzle with three doors
helium|science|Elio||gas leggero scoperto prima nel Sole|Helium||light gas first detected in the Sun
klein-bottle|science|Bottiglia di Klein||superficie chiusa senza dentro né fuori|Klein bottle||closed surface with no inside or outside
mendeleev|science|Dmitrij Mendeleev|Dmitrij Ivanovič Mendeleev|chimico russo che ordinò gli elementi|Dmitri Mendeleev||Russian chemist who ordered the elements
braille|tech|Braille||scrittura a punti in rilievo|Braille||writing in raised dots
balloon|tech|Mongolfiera||pallone che vola grazie all’aria calda|Hot air balloon||balloon that flies on heated air
morse|tech|Codice Morse||alfabeto di punti e linee|Morse code||alphabet of dots and dashes
abacus|tech|Abaco||antico strumento per fare di conto|Abacus||ancient counting tool
zipper|tech|Cerniera lampo||chiusura a dentini per abiti e borse|Zipper||toothed fastener for clothes and bags
difference-engine|tech|Macchina differenziale||calcolatore meccanico di Babbage|Difference engine||mechanical calculator by Babbage
trabant|tech|Trabant||piccola auto della Germania Est|Trabant||small East German car
ferris-wheel|tech|Ruota panoramica||attrazione presentata a Chicago nel 1893|Ferris wheel||ride unveiled in Chicago in 1893
steam-engine|tech|Macchina a vapore|Motore a vapore|motore che spinse la rivoluzione industriale|Steam engine||engine that drove the Industrial Revolution
sauna|everyday|Sauna||bagno di calore finlandese|Sauna||Finnish heat bath
kimchi|everyday|Kimchi||verdure fermentate coreane|Kimchi||Korean fermented vegetables
yo-yo|everyday|Yo-yo||giocattolo che sale e scende da un filo|Yo-yo||toy that climbs up and down a string
curling|everyday|Curling||sport di pietre fatte scivolare sul ghiaccio|Curling||sport of stones slid over ice
wasabi|everyday|Wasabi|Eutrema japonicum|pasta verde piccante servita col sushi|Wasabi||hot green paste served with sushi
paper-clip|everyday|Graffetta||filo di metallo piegato per tenere i fogli|Paper clip||bent wire that holds sheets together
umami|everyday|Umami||il gusto saporito descritto in Giappone nel 1908|Umami||the savoury taste described in Japan in 1908
rock-paper-scissors|everyday|Morra cinese||gioco di mani con sasso, carta e forbici|Rock paper scissors||hand game of three beating shapes
kite|everyday|Aquilone||oggetto volante trattenuto da un filo|Kite||flying object held by a string
`;

const seenCore = RAW.indexOf('#CORE_END');
export const ATLAS = RAW.split('\n').filter((l) => l && !l.startsWith('#')).map((line) => {
  const [id, cat, itL, itA, itD, enL, enA, enD] = line.split('|');
  return {
    id, cat, core: RAW.indexOf('\n' + line) < seenCore,
    it: { label: itL, article: itA || itL, line: itD },
    en: { label: enL, article: enA || enL, line: enD }
  };
});
export const BY_ID = new Map(ATLAS.map((a) => [a.id, a]));
