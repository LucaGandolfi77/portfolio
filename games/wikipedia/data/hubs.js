// Junctions: broad articles used only by the Route mode, to connect the atlas.
// id | category | IT label | IT article (if different) | IT line | EN label | EN article | EN line
const RAW = `
sun|space|Sole||la stella attorno a cui giriamo|Sun||the star we travel around
moon|space|Luna||l’unico satellite naturale della Terra|Moon||Earth’s only natural satellite
earth|space|Terra||il terzo pianeta dal Sole|Earth||the third planet from the Sun
mars|space|Marte|Marte (astronomia)|il pianeta rosso|Mars||the red planet
jupiter|space|Giove|Giove (astronomia)|il pianeta più grande del Sistema solare|Jupiter||the largest planet of the Solar System
solar-system|space|Sistema solare||il Sole e tutto ciò che gli gira attorno|Solar System||the Sun and all that orbits it
star|space|Stella||sfera di gas che brilla di luce propria|Star||ball of gas that shines with its own light
galaxy|space|Galassia||insieme di miliardi di stelle|Galaxy||a gathering of billions of stars
universe|space|Universo||tutto ciò che esiste|Universe||everything that exists
planet|space|Pianeta||corpo che orbita attorno a una stella|Planet||body that orbits a star
nasa|space|NASA||agenzia spaziale degli Stati Uniti|NASA||space agency of the United States
astronomy|space|Astronomia||lo studio del cielo|Astronomy||the study of the sky
physics|science|Fisica||la scienza della materia e dell’energia|Physics||the science of matter and energy
chemistry|science|Chimica||la scienza delle sostanze|Chemistry||the science of substances
biology|science|Biologia||la scienza della vita|Biology||the science of life
mathematics|science|Matematica||la scienza di numeri e forme|Mathematics||the science of numbers and shapes
geometry|science|Geometria||la matematica dello spazio|Geometry||the mathematics of space
geology|science|Geologia||lo studio delle rocce e della Terra|Geology||the study of rocks and of the Earth
gravity|science|Gravità|Interazione gravitazionale|la forza che fa cadere le cose|Gravity||the force that makes things fall
light|science|Luce||ciò che l’occhio vede|Light||what the eye sees
water|nature|Acqua||due atomi di idrogeno e uno di ossigeno|Water||two hydrogen atoms and one of oxygen
oxygen|science|Ossigeno||il gas che respiriamo|Oxygen||the gas we breathe
carbon|science|Carbonio||l’elemento della vita|Carbon||the element of life
iron|science|Ferro||il metallo più usato|Iron||the most used metal
gold|science|Oro||metallo prezioso che non arrugginisce|Gold||precious metal that does not rust
evolution|science|Evoluzione||come cambiano le specie nel tempo|Evolution||how species change over time
plant|nature|Pianta|Plantae|organismo che vive di luce|Plant||organism that lives on light
mammal|nature|Mammiferi|Mammalia|animali che allattano i piccoli|Mammal||animals that nurse their young
bird|nature|Uccelli|Aves|animali con le piume|Bird||animals with feathers
fish|nature|Pesci|Pesce|animali acquatici con le branchie|Fish||aquatic animals with gills
dinosaur|nature|Dinosauri|Dinosauria|rettili dominanti del Mesozoico|Dinosaur||dominant reptiles of the Mesozoic
tree|nature|Albero||pianta con un tronco di legno|Tree||plant with a wooden trunk
volcano|nature|Vulcano||apertura da cui esce il magma|Volcano||opening that lets magma out
ocean|nature|Oceano||la grande distesa d’acqua salata|Ocean||the great expanse of salt water
pacific|places|Oceano Pacifico||l’oceano più grande|Pacific Ocean||the largest ocean
atlantic|places|Oceano Atlantico||tra le Americhe, l’Europa e l’Africa|Atlantic Ocean||between the Americas, Europe and Africa
mediterranean|places|Mar Mediterraneo||il mare tra Europa, Africa e Asia|Mediterranean Sea||the sea between Europe, Africa and Asia
europe|places|Europa (continente)|Europa|il continente a ovest dell’Asia|Europe||the continent west of Asia
asia|places|Asia||il continente più grande|Asia||the largest continent
africa|places|Africa||il continente dove è nata la nostra specie|Africa||the continent where our species was born
italy|places|Italia||la penisola a forma di stivale|Italy||the boot-shaped peninsula
rome|places|Roma||la capitale d’Italia|Rome||the capital of Italy
naples|places|Napoli||città ai piedi del Vesuvio|Naples||city at the foot of Vesuvius
florence|places|Firenze||culla del Rinascimento|Florence||cradle of the Renaissance
sicily|places|Sicilia||la più grande isola del Mediterraneo|Sicily||the largest island of the Mediterranean
france|places|Francia||il Paese di Parigi|France||the country of Paris
paris|places|Parigi||la capitale della Francia|Paris||the capital of France
germany|places|Germania||Paese nel cuore dell’Europa|Germany||country in the heart of Europe
berlin|places|Berlino||la capitale della Germania|Berlin||the capital of Germany
london|places|Londra||la capitale del Regno Unito|London||the capital of the United Kingdom
uk|places|Regno Unito||Inghilterra, Scozia, Galles e Irlanda del Nord|United Kingdom||England, Scotland, Wales and Northern Ireland
russia|places|Russia||il Paese più esteso del mondo|Russia||the largest country in the world
usa|places|Stati Uniti d’America|Stati Uniti d'America|cinquanta stati in Nord America|United States||fifty states in North America
new-york|places|New York||la città più popolosa degli Stati Uniti|New York City||the most populous city of the United States
mexico|places|Messico||Paese tra due oceani|Mexico||country between two oceans
peru|places|Perù||Paese andino sul Pacifico|Peru||Andean country on the Pacific
australia|places|Australia||Paese grande come un continente|Australia||country as large as a continent
china|places|Cina||uno dei Paesi più popolosi|China||one of the most populous countries
japan|places|Giappone||arcipelago dell’Asia orientale|Japan||archipelago of East Asia
india|places|India||il Paese più popoloso|India||the most populous country
greece|history|Antica Grecia||le città che inventarono la democrazia|Ancient Greece||the cities that invented democracy
egypt|history|Antico Egitto||la civiltà del Nilo|Ancient Egypt||the civilisation of the Nile
roman-empire|history|Impero romano||lo Stato di Augusto e dei suoi successori|Roman Empire||the state of Augustus and his successors
middle-ages|history|Medioevo||i mille anni tra antichità e età moderna|Middle Ages||the thousand years between antiquity and modern times
renaissance|history|Rinascimento||stagione d’arte e studi nata in Italia|Renaissance||season of art and learning born in Italy
industrial-revolution|history|Rivoluzione industriale||l’arrivo di fabbriche e macchine|Industrial Revolution||the coming of factories and machines
soviet-union|history|Unione Sovietica||Stato esistito dal 1922 al 1991|Soviet Union||state that existed from 1922 to 1991
caesar|history|Giulio Cesare|Gaio Giulio Cesare|generale e politico romano|Julius Caesar||Roman general and statesman
napoleon|history|Napoleone|Napoleone Bonaparte|generale e imperatore dei francesi|Napoleon||general and emperor of the French
columbus|history|Cristoforo Colombo||navigatore genovese|Christopher Columbus||Genoese navigator
leonardo|arts|Leonardo da Vinci||artista e inventore toscano|Leonardo da Vinci||Tuscan artist and inventor
van-gogh|arts|Vincent van Gogh||pittore olandese dei girasoli|Vincent van Gogh||Dutch painter of sunflowers
shakespeare|arts|William Shakespeare||drammaturgo di Stratford|William Shakespeare||playwright from Stratford
dante|arts|Dante Alighieri||poeta fiorentino|Dante Alighieri||Florentine poet
mozart|arts|Mozart|Wolfgang Amadeus Mozart|compositore di Salisburgo|Mozart|Wolfgang Amadeus Mozart|composer from Salzburg
music|arts|Musica||l’arte dei suoni|Music||the art of sounds
painting|arts|Pittura||l’arte di dipingere|Painting||the art of applying colour
literature|arts|Letteratura||l’arte della parola scritta|Literature||the art of the written word
einstein|science|Albert Einstein||fisico, padre della relatività|Albert Einstein||physicist, father of relativity
newton|science|Isaac Newton||fisico e matematico inglese|Isaac Newton||English physicist and mathematician
aristotle|history|Aristotele||filosofo greco|Aristotle||Greek philosopher
nobel|science|Premio Nobel||riconoscimento svedese dal 1901|Nobel Prize||Swedish award since 1901
unesco|places|Patrimonio dell’umanità|Patrimonio dell'umanità|i luoghi protetti dall’UNESCO|World Heritage Site||places protected by UNESCO
computer|tech|Computer||macchina che esegue programmi|Computer||machine that runs programs
internet|tech|Internet||la rete delle reti|Internet||the network of networks
electricity|tech|Elettricità||fenomeni dovuti alle cariche elettriche|Electricity||phenomena caused by electric charge
paper|tech|Carta||foglio di fibre inventato in Cina|Paper||sheet of fibres invented in China
glass|tech|Vetro||materiale trasparente e fragile|Glass||transparent, fragile material
clock|tech|Orologio||strumento che misura il tempo|Clock||instrument that measures time
food|everyday|Cibo|Alimento|ciò che mangiamo|Food||what we eat
buddhism|history|Buddhismo|Buddismo|insegnamento nato in India|Buddhism||teaching born in India
`;
export const HUBS = RAW.split('\n').filter(Boolean).map((line) => {
  const [id, cat, itL, itA, itD, enL, enA, enD] = line.split('|');
  return { id, cat, hub: true, it: { label: itL, article: itA || itL, line: itD }, en: { label: enL, article: enA || enL, line: enD } };
});
