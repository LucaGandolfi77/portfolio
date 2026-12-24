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
    ...(w.units ?? []).map((pair, i) => [`u.${id}.${KINDS[i]}`, pair]),
  ]),
);
