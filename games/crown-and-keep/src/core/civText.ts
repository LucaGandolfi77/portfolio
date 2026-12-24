/** Words about the peoples of the realm: names, gifts, soldiers and monuments, English and Italian side by side. */
import type { CivId } from './civs';
import type { UnitKind } from './types';

type Pair = readonly [en: string, it: string];
interface Words {
  name: Pair;
  short: Pair;
  /** Who they are, in one line. */
  about: Pair;
  gift: Pair;
  flaw: Pair;
  monument: Pair;
  power: Pair;
  /** Villager, militia, spearman, archer, scout, ram. */
  units?: readonly [Pair, Pair, Pair, Pair, Pair, Pair];
}

const WORDS: Record<CivId, Words> = {
  crown: {
    name: ['Azure Crown', 'Corona Azzurra'],
    short: ['Crown', 'Corona'],
    about: ['Humans of the valley. Good at everything, best at nothing.', 'Umani della valle. Bravi in tutto, i migliori in niente.'],
    gift: ['No gifts to learn: the best people to start with.', 'Nessun dono da imparare: il popolo migliore per cominciare.'],
    flaw: ['No weakness either.', 'Nessuna debolezza, però.'],
    monument: ['Founder’s Statue', 'Statua del fondatore'],
    power: ['Soldiers strike harder: +1 attack.', 'I soldati colpiscono più forte: +1 attacco.'],
  },
  elves: {
    name: ['Elves of the Silver Wood', 'Elfi del Bosco d’Argento'],
    short: ['Elves', 'Elfi'],
    about: ['Slender, long-eared and rather pleased with themselves.', 'Slanciati, con le orecchie lunghe e molto fieri di sé.'],
    gift: ['Their archers never miss and shoot further. They walk fast and fell trees well.', 'I loro arcieri non sbagliano mai e tirano più lontano. Camminano svelti e tagliano bene il legno.'],
    flaw: ['Frail soldiers and light buildings.', 'Soldati fragili ed edifici leggeri.'],
    monument: ['Moon Tree', 'Albero della luna'],
    power: ['Gives wood all the time.', 'Dona legno di continuo.'],
    units: [['Woodkeeper', 'Custode del bosco'], ['Leaf Blade', 'Lama di foglia'], ['Thorn Guard', 'Guardia di spine'], ['Moon Archer', 'Arciere lunare'], ['Wind Rider', 'Cavaliere del vento'], ['Walking Trunk', 'Tronco ambulante']],
  },
  dwarves: {
    name: ['Dwarves of Deep Rock', 'Nani di Roccafonda'],
    short: ['Dwarves', 'Nani'],
    about: ['Short, broad and bearded: they argue with stone, and win.', 'Bassi, larghi e barbuti: litigano con la pietra, e vincono.'],
    gift: ['+1 armour for every soldier. They mine 30% faster and build to last.', '+1 armatura a ogni soldato. Scavano il 30% più svelti e costruiscono per durare.'],
    flaw: ['Short legs: they walk slowly.', 'Gambe corte: camminano piano.'],
    monument: ['Great Anvil', 'Grande Incudine'],
    power: ['Soldiers gain another +1 armour.', 'I soldati hanno un altro +1 armatura.'],
    units: [['Digger', 'Scavatore'], ['Hammerbeard', 'Barbamartello'], ['Gallery Guard', 'Guardia di galleria'], ['Lookout', 'Vedetta di vetta'], ['Pony Rider', 'Cavaliere di pony'], ['Rockbreaker', 'Spaccaroccia']],
  },
  orcs: {
    name: ['Orcs of the Red Ravine', 'Orchi del Burrone Rosso'],
    short: ['Orcs', 'Orchi'],
    about: ['Green, tusked and loud. They apologise to nobody.', 'Verdi, zannuti e rumorosi. Non chiedono scusa a nessuno.'],
    gift: ['Rage: the worse they are hurt, the harder they strike, up to +60%.', 'Furia: più sono feriti, più picchiano forte, fino a +60%.'],
    flaw: ['Slow at food, dear research, shaky buildings.', 'Lenti col cibo, ricerche care, edifici traballanti.'],
    monument: ['War Drum', 'Tamburo di guerra'],
    power: ['Soldiers are trained 35% faster.', 'I soldati si addestrano il 35% più in fretta.'],
    units: [['Lugger', 'Sgobbone'], ['Bonecracker', 'Spaccaossa'], ['Skewerer', 'Infilzatore'], ['Bow Brute', 'Bruto con l’arco'], ['Howling Rider', 'Cavaliere urlante'], ['Door Knocker', 'Bussaporte']],
  },
  fungi: {
    name: ['Mushroom Folk', 'Popolo dei Funghi'],
    short: ['Fungi', 'Funghi'],
    about: ['They grow in the shade, in great numbers and with great patience.', 'Crescono all’ombra, in tanti e con molta pazienza.'],
    gift: ['Spores: every soldier that falls gives back 40% of its price. Houses hold 3 more.', 'Spore: ogni soldato caduto rende il 40% del suo prezzo. Le case ospitano 3 in più.'],
    flaw: ['No feet to speak of: they walk slowly.', 'Quasi senza piedi: camminano piano.'],
    monument: ['Great Cap', 'Gran Cappella'],
    power: ['Room for 15 more people.', 'Posto per altre 15 persone.'],
    units: [['Little Cap', 'Cappelletta'], ['Tough Stalk', 'Gambo duro'], ['Spore Spear', 'Lancia di spore'], ['Puffball', 'Vescia arciera'], ['Rider in the Moss', 'Cavaliere del muschio'], ['Rolling Stump', 'Ceppo rotolante']],
  },
  salso: {
    name: ['Salsomaggiore Terme', 'Salsomaggiore Terme'],
    short: ['Salso', 'Salso'],
    about: ['They win wars in a bathrobe, between one mud bath and the next.', 'Vincono le guerre in accappatoio, tra un fango e l’altro.'],
    gift: ['Thermal waters: near home wounds close by themselves. The salt brings in gold.', 'Acque termali: vicino a casa le ferite si chiudono da sole. Il sale frutta oro.'],
    flaw: ['Slippers: they march slowly and strike softly.', 'Le ciabatte: marciano piano e picchiano piano.'],
    monument: ['Palace of the Baths', 'Palazzo delle Terme'],
    power: ['Heals all your people, wherever they are.', 'Cura tutta la tua gente, ovunque sia.'],
    units: [['Bath Attendant', 'Bagnino'], ['Bathrobe Guard', 'Guardia in accappatoio'], ['Salt Spear', 'Lancia salina'], ['Steam Archer', 'Arciere a vapore'], ['Spa Rider', 'Cavaliere termale'], ['Mud Barrow', 'Carro dei fanghi']],
  },
  fidenza: {
    name: ['Fidenza', 'Fidenza'],
    short: ['Fidenza', 'Fidenza'],
    about: ['The old Borgo San Donnino, a stage on the Via Francigena.', 'L’antico Borgo San Donnino, tappa della Via Francigena.'],
    gift: ['Pilgrims’ legs: a little faster on foot. Every house lodges travellers and earns gold.', 'Gambe da pellegrini: a piedi un po’ più veloci. Ogni casa ospita viandanti e frutta oro.'],
    flaw: ['They chat with everyone who passes: training takes longer.', 'Chiacchierano con chiunque passi: l’addestramento è più lungo.'],
    monument: ['Cathedral of the Borgo', 'Duomo del Borgo'],
    power: ['Protects your people: every blow hurts 8% less.', 'Protegge la tua gente: ogni colpo fa l’8% di danno in meno.'],
    units: [['Townsman', 'Borghigiano'], ['Borgo Guard', 'Guardia del Borgo'], ['Pilgrim’s Staff', 'Bordone'], ['Tower Archer', 'Arciere delle torri'], ['Road Rider', 'Cavaliere della via'], ['Francigena Ram', 'Ariete francigeno']],
  },
  cats: {
    name: ['Empire of the Nap', 'Impero del Pisolino'],
    short: ['Cats', 'Gatti'],
    about: ['They rule the world already. They just have not told anyone.', 'Dominano già il mondo. Solo che non l’hanno detto a nessuno.'],
    gift: ['Spare lives: one in three gets up again after a deadly blow. Quick paws.', 'Vite di scorta: uno su tre si rialza dopo un colpo mortale. Zampe svelte.'],
    flaw: ['They nap at work: everything is gathered 8% slower.', 'Dormono sul lavoro: raccolgono tutto l’8% più piano.'],
    monument: ['Supreme Ball of Wool', 'Gomitolo Supremo'],
    power: ['Now more than half of them get up again.', 'Ora se ne rialzano più della metà.'],
    units: [['Dozer', 'Pisolante'], ['Claw Guard', 'Guardia Artiglio'], ['Whisker Spear', 'Lancia Baffuta'], ['Bird Watcher', 'Guardauccelli'], ['Tom on Horseback', 'Micio a cavallo'], ['Curtain Wrecker', 'Sfasciatende']],
  },
  geese: {
    name: ['Republic of the Geese', 'Repubblica delle Oche'],
    short: ['Geese', 'Oche'],
    about: ['Nobody has ever won an argument with a goose.', 'Nessuno ha mai avuto ragione con un’oca.'],
    gift: ['Flock: each comrade nearby makes them stronger, up to +30%. Cheap and quickly trained.', 'Stormo: ogni compagna vicina le rende più forti, fino a +30%. Costano poco e arrivano presto.'],
    flaw: ['Alone, and struck, they do not last.', 'Da sole, e sotto i colpi, durano poco.'],
    monument: ['Golden Egg', 'Uovo d’Oro'],
    power: ['Gives gold all the time.', 'Dona oro di continuo.'],
    units: [['Farmyard Goose', 'Oca da cortile'], ['Furious Goose', 'Oca furiosa'], ['Beak Pike', 'Picca di becco'], ['Quill Archer', 'Arciera di penna'], ['Goose on Horseback', 'Oca a cavallo'], ['Honking Ram', 'Ariete starnazzante']],
  },
  nonne: {
    name: ['Grand Duchy of the Grannies', 'Granducato delle Nonne'],
    short: ['Grannies', 'Nonne'],
    about: ['«You look thin. Sit down. Eat.» And then the charge.', '«Sei sciupato. Siediti. Mangia.» E poi la carica.'],
    gift: ['Village grannies fight like soldiers, slipper in hand. Fields yield 40% more.', 'Le nonne di paese combattono come soldati, ciabatta alla mano. I campi rendono il 40% in più.'],
    flaw: ['Mind the hip: they walk slowly.', 'Occhio all’anca: camminano piano.'],
    monument: ['Sunday Cauldron', 'Pentolone della Domenica'],
    power: ['Gives food all the time. Seconds are not optional.', 'Dona cibo di continuo. Il bis è obbligatorio.'],
    units: [['Granny', 'Nonna'], ['Rolling-Pin Granny', 'Nonna col mattarello'], ['Broom Granny', 'Nonna con la scopa'], ['Window Granny', 'Nonna alla finestra'], ['Granny on Horseback', 'Nonna a cavallo'], ['Shopping Trolley', 'Carrello della spesa']],
  },
  anolini: {
    name: ['County of the Anolini', 'Contea dell’Anolino'],
    short: ['Anolini', 'Anolini'],
    about: ['Stuffed pasta with a sense of honour. Strictly in broth.', 'Pasta ripiena con il senso dell’onore. Rigorosamente in brodo.'],
    gift: ['Nobody asks for gold: soldiers are paid in food, at a discount. Richer fields.', 'Nessuno chiede oro: i soldati si pagano in cibo, con lo sconto. Campi più ricchi.'],
    flaw: ['Soft at heart: they strike a little less and mine gold badly.', 'Teneri dentro: colpiscono un po’ meno e scavano male l’oro.'],
    monument: ['Broth Fountain', 'Fontana di Brodo'],
    power: ['Quickly heals your people close to it.', 'Cura in fretta la tua gente lì intorno.'],
    units: [['Pasta Maker', 'Sfoglino'], ['Fork Guard', 'Guardia Forchetta'], ['Long Fork', 'Forchettone'], ['Parmesan Archer', 'Arciere al formaggio'], ['Knight of the Broth', 'Cavaliere del Brodo'], ['Runaway Pot', 'Pentola in fuga']],
  },
  bureau: {
    name: ['Ministry of the Stamp', 'Ministero del Timbro'],
    short: ['Ministry', 'Ministero'],
    about: ['They do not conquer: they start proceedings.', 'Non conquistano: aprono una pratica.'],
    gift: ['Paperwork: whoever they strike is slowed down, busy with the forms. Research costs 30% less.', 'Scartoffie: chi viene colpito rallenta, alle prese coi moduli. Le ricerche costano il 30% in meno.'],
    flaw: ['Everything needs a permit: training and building take longer.', 'Serve un permesso per tutto: addestrare e costruire richiede di più.'],
    monument: ['One-Stop Desk', 'Sportello Unico'],
    power: ['Enemies nearby queue up: they walk 40% slower.', 'I nemici nei paraggi fanno la coda: camminano il 40% più piano.'],
    units: [['Clerk', 'Impiegato'], ['Stamp Officer', 'Timbratore'], ['Umbrella Guard', 'Guardia Ombrello'], ['Paper-Dart Archer', 'Arciere di protocollo'], ['Express Courier', 'Corriere espresso'], ['Rolling Archive', 'Archivio mobile']],
  },
  rome: {
    name: ['The Lost Legion', 'La Legione Smarrita'],
    short: ['Legion', 'Legione'],
    about: ['They took the wrong road at Placentia and are still too proud to ask the way.', 'Hanno sbagliato strada a Placentia e sono ancora troppo orgogliosi per chiedere.'],
    gift: ['Tortoise: three on foot side by side stop half of every arrow. +1 armour, and they build fast.', 'Testuggine: tre a piedi vicini fermano metà di ogni freccia. +1 armatura, e costruiscono in fretta.'],
    flaw: ['Discipline is dear: soldiers cost 10% more.', 'La disciplina si paga: i soldati costano il 10% in più.'],
    monument: ['Aqueduct', 'Acquedotto'],
    power: ['Water for everybody: all gathering is 10% faster.', 'Acqua per tutti: si raccoglie tutto il 10% più in fretta.'],
    units: [['Camp Servant', 'Servo del campo'], ['Legionary', 'Legionario'], ['Javelin Man', 'Astato'], ['Auxiliary Archer', 'Arciere ausiliario'], ['Messenger', 'Staffetta'], ['Bronze-Headed Ram', 'Ariete di bronzo']],
  },
  vikings: {
    name: ['Vikings of the Wrong Fjord', 'Vichinghi del Fiordo Sbagliato'],
    short: ['Vikings', 'Vichinghi'],
    about: ['Looking for the sea. In the meantime they are looking in your barn.', 'Cercano il mare. Nel frattempo cercano nel tuo granaio.'],
    gift: ['Plunder: they carry home 35% of the price of whoever they fell and whatever they raze. Heavy blows.', 'Saccheggio: portano a casa il 35% del prezzo di chi abbattono e di ciò che demoliscono. Colpi pesanti.'],
    flaw: ['Bored farmers, hasty builders: poorer fields and lighter walls.', 'Contadini annoiati, muratori frettolosi: campi più poveri e mura più leggere.'],
    monument: ['Longship', 'Drakkar'],
    power: ['Soldiers walk and ride 12% faster.', 'I soldati si muovono il 12% più in fretta.'],
    units: [['Souvenir Seller', 'Venditore di souvenir'], ['Axeman', 'Uomo d’ascia'], ['Fjord Spear', 'Lancia del fiordo'], ['Ice Archer', 'Arciere dei ghiacci'], ['Shore Rider', 'Cavaliere di costa'], ['Beached Prow', 'Prua arenata']],
  },
  danse: {
    name: ['The Danse Macabre', 'La Danza Macabra'],
    short: ['Skeletons', 'Scheletri'],
    about: ['Popes, kings and cobblers, all in the same circle. Everyone gets asked to dance.', 'Papi, re e ciabattini, tutti nello stesso girotondo. Prima o poi l’invito arriva a tutti.'],
    gift: ['An invitation: one enemy soldier in five, once fallen, gets up on their side.', 'L’invito: un soldato nemico su cinque, caduto, si rialza dalla loro parte.'],
    flaw: ['Skin and bones, without the skin: they break sooner.', 'Pelle e ossa, senza la pelle: si rompono prima.'],
    monument: ['Midnight Bell', 'Campana di Mezzanotte'],
    power: ['Now two in five accept the invitation.', 'Ora accettano l’invito due su cinque.'],
    units: [['Gravedigger', 'Becchino'], ['Bone Dancer', 'Ballerino d’ossa'], ['Reaper', 'Mietitore'], ['Rib Archer', 'Arciere di costola'], ['Pale Rider', 'Cavaliere pallido'], ['Runaway Hearse', 'Carro funebre in fuga']],
  },
  automata: {
    name: ['Clockwork Court', 'Corte degli Automi'],
    short: ['Automata', 'Automi'],
    about: ['Brass servants from an engineer’s book. Please wind before use.', 'Servitori d’ottone usciti dal libro di un ingegnere. Caricare prima dell’uso.'],
    gift: ['Springs: with every Age after the first they gather, build and train 12% faster.', 'Molle: a ogni Età dopo la prima raccolgono, costruiscono e addestrano il 12% più in fretta.'],
    flaw: ['Cold starters: slower at food and wood, and stiff in the knees.', 'Partono a freddo: più lenti con cibo e legno, e rigidi di ginocchia.'],
    monument: ['Elephant Clock', 'Orologio dell’Elefante'],
    power: ['It strikes every 30 seconds, and all training jumps 5 seconds ahead.', 'Suona ogni 30 secondi, e tutti gli addestramenti fanno un balzo di 5 secondi.'],
    units: [['Brass Servant', 'Servitore d’ottone'], ['Spring Guard', 'Guardia a molla'], ['Piston Spear', 'Lancia a pistone'], ['Cuckoo Archer', 'Arciere a cucù'], ['Wind-Up Rider', 'Cavaliere a carica'], ['Steam Knocker', 'Picchiotto a vapore']],
  },
  parma: {
    name: ['Duchy of Parma', 'Ducato di Parma'],
    short: ['Parma', 'Parma'],
    about: ['Good manners, good opera, good ham. They only raise their voice at the theatre.', 'Buone maniere, buona lirica, buon prosciutto. Alzano la voce solo a teatro.'],
    gift: ['At home nobody beats them: near their buildings they strike 18% harder and are hurt 18% less. Rich fields.', 'In casa non li batte nessuno: vicino ai loro edifici picchiano il 18% più forte e incassano il 18% in meno. Campi ricchi.'],
    flaw: ['Far from the ham they lose heart: they strike a little less.', 'Lontano dal prosciutto si perdono d’animo: colpiscono un po’ meno.'],
    monument: ['Pink Baptistery', 'Battistero Rosa'],
    power: ['The strength of home rises to 30%.', 'La forza di casa sale al 30%.'],
    units: [['Ham Curer', 'Norcino'], ['Ducal Guard', 'Guardia ducale'], ['Court Halberd', 'Alabarda di corte'], ['Gallery Archer', 'Arciere del loggione'], ['Violet Rider', 'Cavaliere della violetta'], ['Rolling Cheese', 'Forma rotolante']],
  },
  umarells: {
    name: ['Confraternity of the Umarells', 'Confraternita degli Umarells'],
    short: ['Umarells', 'Umarells'],
    about: ['Hands behind their backs, eyes on the works. «I would have done it differently.»', 'Mani dietro la schiena, occhi sul cantiere. «Io l’avrei fatto diverso.»'],
    gift: ['Onlookers: every villager standing within four tiles of a building site speeds it up by 15%, up to five. Cheaper buildings.', 'Spettatori: ogni paesano fermo entro quattro caselle da un cantiere lo accelera del 15%, fino a cinque. Edifici più economici.'],
    flaw: ['Slow walkers. And every few steps there is something to look at.', 'Passeggiano piano. E ogni pochi passi c’è qualcosa da guardare.'],
    monument: ['Eternal Building Site', 'Cantiere Eterno'],
    power: ['Buildings cost another 25% less. It will be finished by spring.', 'Gli edifici costano un altro 25% in meno. Per primavera è finito.'],
    units: [['Onlooker', 'Umarell'], ['Rolled Newspaper', 'Giornale arrotolato'], ['Stop Sign', 'Paletta'], ['Bench Archer', 'Arciere da panchina'], ['Former Racer', 'Ex corridore'], ['Digger with Opinions', 'Ruspa con opinioni']],
  },
  snails: {
    name: ['Snail Knights', 'Cavalieri Lumaca'],
    short: ['Snails', 'Lumache'],
    about: ['They crawled out of the margins of a manuscript, and they remember who drew them losing.', 'Sono usciti dai margini di un manoscritto, e ricordano chi li ha disegnati perdenti.'],
    gift: ['Shell: below half strength they pull their heads in and take 45% less harm. Sturdy buildings.', 'Guscio: sotto metà forza ritirano la testa e incassano il 45% in meno. Edifici robusti.'],
    flaw: ['Well. They are snails.', 'Beh. Sono lumache.'],
    monument: ['Illuminated Codex', 'Codice Miniato'],
    power: ['Research and new Ages come 60% faster.', 'Ricerche e nuove Età arrivano il 60% più in fretta.'],
    units: [['Slug Apprentice', 'Garzone chiocciola'], ['Shell Knight', 'Cavaliere del guscio'], ['Margin Lancer', 'Lancia di margine'], ['Ink Archer', 'Arciere d’inchiostro'], ['Galloping Snail', 'Lumaca al galoppo'], ['Great Shell', 'Gran Guscio']],
  },
  emus: {
    name: ['The Undefeated Emus', 'Gli Emù Imbattuti'],
    short: ['Emus', 'Emù'],
    about: ['They once met an army with machine guns. The army went home.', 'Una volta hanno incontrato un esercito con le mitragliatrici. L’esercito è tornato a casa.'],
    gift: ['Zigzag: one blow or arrow in five misses them altogether. Very quick on foot.', 'Zigzag: un colpo o una freccia su cinque li manca del tutto. Molto svelti a piedi.'],
    flaw: ['They eat the plans of their own buildings: thin walls, light bones.', 'Mangiano i progetti dei loro edifici: muri sottili, ossa leggere.'],
    monument: ['Podium of 1932', 'Podio del 1932'],
    power: ['Now almost one in three misses them.', 'Ora li manca quasi uno su tre.'],
    units: [['Pecker', 'Beccatore'], ['Outback Kicker', 'Scalciatore'], ['Long-Neck Spear', 'Lancia collolungo'], ['Dust Archer', 'Arciere di polvere'], ['Emu on Horseback', 'Emù a cavallo'], ['Fence Breaker', 'Sfondarecinti']],
  },
};

/**
 * One thing worth knowing for each people, and how far to trust it. Sources in docs/PROGRESS.md.
 * `fact`: documented; `told`: handed down, historians doubt or cannot check it; `myth`: a common belief that is wrong.
 */
export type Trust = 'fact' | 'told' | 'myth';
export const LORE: Record<CivId, readonly [Trust, Pair]> = {
  crown: ['told', ['Legend says the Iron Crown of Monza holds a nail of the Cross. Analysed in 1993, its inner ring turned out to be silver. Napoleon set it on his own head in Milan in 1805.', 'La leggenda dice che la Corona Ferrea di Monza contenga un chiodo della Croce. Analizzato nel 1993, il cerchio interno è risultato d’argento. Napoleone se la mise in testa da solo, a Milano, nel 1805.']],
  elves: ['fact', ['An Old English charm against sudden stabbing pains blames, among others, the shots of elves. It stood in a collection of medical remedies.', 'Uno scongiuro in antico inglese contro le fitte improvvise dà la colpa, tra gli altri, ai colpi scagliati dagli elfi. Stava in una raccolta di rimedi medici.']],
  dwarves: ['fact', ['Thorin, Fili and Kili are far older than their novel: they stand in a list of dwarves in the Old Norse poem Völuspá. So does Gandalf.', 'Thorin, Fili e Kili sono molto più vecchi del loro romanzo: stanno in un elenco di nani del poema norreno Völuspá. C’è anche Gandalf.']],
  orcs: ['fact', ['The poem Beowulf names the «orcneas» once, among the offspring of Cain. What they were exactly, scholars still cannot say.', 'Il poema Beowulf nomina una volta sola gli «orcneas», nella stirpe di Caino. Che cosa fossero di preciso, gli studiosi non lo sanno ancora.']],
  fungi: ['fact', ['One of the largest living things on Earth is a mushroom: in a forest in Oregon a single honey fungus spreads underground over 965 hectares.', 'Uno degli esseri viventi più grandi della Terra è un fungo: in una foresta dell’Oregon un solo chiodino si estende sottoterra per 965 ettari.']],
  salso: ['fact', ['For centuries these waters were boiled for their salt. In 1839 the physician Lorenzo Berzieri bathed a sick girl in them, and she got better: the baths began there.', 'Per secoli queste acque si bollivano per ricavarne il sale. Nel 1839 il medico Lorenzo Berzieri vi immerse una bambina malata, che migliorò: le terme cominciano da lì.']],
  fidenza: ['fact', ['In 990 Archbishop Sigeric walked home from Rome to Canterbury and noted his stops: one was Sce Domnine, Borgo San Donnino. It has been called Fidenza only since 1927.', 'Nel 990 l’arcivescovo Sigerico tornò da Roma a Canterbury annotando le tappe: una era Sce Domnine, Borgo San Donnino. Si chiama Fidenza solo dal 1927.']],
  cats: ['fact', ['Around 1420, in Deventer, a cat spent the night on an open manuscript and left its mark. The scribe drew the culprit beside the stain and cursed it, with all the others.', 'Verso il 1420, a Deventer, un gatto passò la notte su un manoscritto aperto e lasciò il segno. Il copista disegnò il colpevole accanto alla macchia e lo maledisse, con tutti gli altri.']],
  geese: ['told', ['They say that around 390 BC the geese sacred to Juno woke Rome while the Gauls were climbing the Capitol. The dogs had noticed nothing.', 'Si racconta che verso il 390 a.C. le oche sacre a Giunone svegliarono Roma mentre i Galli scalavano il Campidoglio. I cani non si erano accorti di niente.']],
  nonne: ['fact', ['Caterina Sforza, who in 1488 shut herself in the fortress of Forlì and defied the conspirators, was the grandmother of the first Grand Duke of Tuscany.', 'Caterina Sforza, che nel 1488 si chiuse nella rocca di Forlì e sfidò i congiurati, è la nonna del primo granduca di Toscana.']],
  anolini: ['told', ['In his 13th-century chronicle Friar Salimbene of Parma recalls ravioli «without a crust of dough». Many see the ancestors of anolini there, but he does not name them.', 'Nella sua cronaca del Duecento fra Salimbene da Parma ricorda dei ravioli «senza crosta di pasta». Molti ci vedono gli antenati degli anolini, ma lui non li nomina.']],
  bureau: ['fact', ['The «red tape» of English bureaucracy was real: a newspaper of 1658 already advertises for a lost bundle of papers tied with it.', 'Il «nastro rosso», che in inglese vuol dire burocrazia, esisteva davvero: già nel 1658 un giornale cerca un fascio di carte smarrito, legato proprio così.']],
  rome: ['myth', ['Roman soldiers were not paid in salt. The word «salary» does have salt in it, but nobody knows why, and no ancient source speaks of such wages.', 'I legionari non erano pagati in sale. Nella parola «salario» il sale c’è, ma nessuno sa perché, e nessuna fonte antica parla di paghe così.']],
  vikings: ['myth', ['No horns: the famous helmet comes from the costumes of a Wagner opera, Bayreuth 1876. The souvenir sellers have never been told.', 'Niente corna: il famoso elmo viene dai costumi di un’opera di Wagner, Bayreuth 1876. Ai venditori di souvenir nessuno l’ha mai detto.']],
  danse: ['fact', ['The first known painted Danse Macabre was in Paris, on a wall of the cemetery of the Innocents, in 1424–25. It was pulled down in 1669 to widen a street.', 'La prima Danza macabra dipinta che si conosca era a Parigi, su un muro del cimitero degli Innocenti, nel 1424–25. Fu demolita nel 1669 per allargare una strada.']],
  automata: ['fact', ['In 1206 the engineer al-Jazari described fifty machines and how to build them. One was a boat with four mechanical musicians, to amuse the guests.', 'Nel 1206 l’ingegnere al-Jazari descrisse cinquanta macchine e come costruirle. Una era una barca con quattro musicisti meccanici, per divertire gli invitati.']],
  parma: ['fact', ['The duchy was a father’s gift: in 1545 Pope Paul III handed Parma and Piacenza to his own son, Pier Luigi Farnese.', 'Il ducato fu il regalo di un padre: nel 1545 papa Paolo III diede Parma e Piacenza a suo figlio, Pier Luigi Farnese.']],
  umarells: ['fact', ['«Umarell», little man in Bolognese, was made famous from 2005 by the writer Danilo Masotti. Today Bologna even has a little square named after them.', '«Umarell», ometto in bolognese, è diventato famoso dal 2005 grazie allo scrittore Danilo Masotti. Oggi a Bologna hanno perfino una piazzetta.']],
  snails: ['fact', ['From about 1290 the margins of European manuscripts fill with knights fighting snails, and often losing. More than one explanation has been offered; none is certain.', 'Dal 1290 circa i margini dei manoscritti europei si riempiono di cavalieri che combattono lumache, e spesso perdono. Le spiegazioni sono tante, nessuna è certa.']],
  emus: ['fact', ['In 1932 the Australian army sent Major Meredith, two machine guns and 10,000 rounds against the emus that were eating the wheat. The emus are still there.', 'Nel 1932 l’esercito australiano mandò il maggiore Meredith, due mitragliatrici e 10.000 colpi contro gli emù che mangiavano il grano. Gli emù ci sono ancora.']],
};

const KINDS: readonly UnitKind[] = ['villager', 'militia', 'spearman', 'archer', 'scout', 'ram'];

export const CIV_TEXT: Record<string, Pair> = Object.fromEntries(
  Object.entries(WORDS).flatMap(([id, w]) => [
    [`civ.${id}`, w.name],
    [`civ.${id}.short`, w.short],
    [`civ.${id}.about`, w.about],
    [`civ.${id}.gift`, w.gift],
    [`civ.${id}.flaw`, w.flaw],
    [`mon.${id}`, w.monument],
    [`mond.${id}`, w.power],
    [`lore.${id}`, LORE[id as CivId][1]],
    ...(w.units ?? []).map((pair, i) => [`u.${id}.${KINDS[i]}`, pair]),
  ]),
);
