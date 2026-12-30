import { WORK_SPOTS } from './works.js';
import { EVENT_SPOTS } from './events.js';
import { SPOTS } from './quests.js';
/**
 * The calendar after the story: one feast per season, in the square, and what the tide leaves behind.
 * Feasts come back every year and nothing is lost by missing one. Lines are [speaker, it, en], as in story.js.
 */
export const FEASTS = {
  nastri: {
    season: 0, host: 'olmo', gift: 'nastri', it: 'Festa delle Barchette', en: 'Feast of the Little Boats',
    invite: { it: 'Dal vespro si varano barchette di canna dal molo. Olmo ne ha fatte più del necessario.', en: 'From vespers, reed boats are launched from the pier. Olmo has made more than anyone needs.' },
    do: { it: 'Vara le tre barchette dal molo.', en: 'Launch the three little boats from the pier.' }, spot: { it: 'Barchetta di canna', en: 'Reed boat', verb: 'launch' }, at: [[2.3, 8.8], [2.3, 11], [4, 12.2]],
    hint: ['Tre barchette, tre desideri. I desideri non si dicono, ma se vuoi il mio te lo dico.', 'Three boats, three wishes. You must not tell a wish, but I can tell you mine if you like.'],
    scene: [
      ['olmo', 'La mia è la seconda. No, la terza. No, sono tutte mie.', 'Mine is the second one. No, the third. No, they are all mine.'],
      ['olmo', "Vanno dove va l'acqua. Per una sera non la comandi nemmeno tu.", 'They go where the water goes. For one evening not even you are in charge of it.'],
      ['tu', 'Olmo lega un nastro a un palo e te lo mette in mano, serio come un notaio.', 'Olmo ties a ribbon to a pole and hands it to you, solemn as a notary.']
    ],
    lines: { ide: ['Da ragazza ne varai una con dentro una lettera. Non dirò a chi.', 'As a girl I launched one with a letter inside. I will not say to whom.'], ettore: ['Ho provato a consegnarne una. Non aveva indirizzo. La migliore posta della mia vita.', 'I tried to deliver one of them. It had no address. The best mail of my life.'], mirta: ['Ho messo una foglia di salicornia in ogni barchetta. Metti che abbiano fame.', 'I put a samphire leaf in every boat. In case they get hungry.'] }
  },
  lumi: {
    season: 1, host: 'vasco', gift: 'lampioncino', it: 'Notte dei Lampioncini', en: 'Night of the Lanterns',
    invite: { it: 'Dal vespro la piazza si accende di vetro e di carta. Vasco esce prima del tramonto: succede una volta l\'anno.', en: 'From vespers the square lights up in glass and paper. Vasco comes out before sunset: it happens once a year.' },
    do: { it: 'Accendi i tre lampioncini della piazza.', en: 'Light the three paper lanterns in the square.' }, spot: { it: 'Lampioncino', en: 'Paper lantern', verb: 'light' }, at: [[1.6, 1.6], [4.6, -7.4], [-7.4, 1.6]],
    hint: ['Prima la luce, poi le chiacchiere. Ne mancano ancora.', 'Light first, talk later. Some are still dark.'],
    scene: [
      ['vasco', 'Guarda. Il vetro da solo non fa niente. Aspetta qualcuno con un fiammifero.', 'Look. Glass does nothing on its own. It waits for someone with a match.'],
      ['vasco', "D'estate la notte dura poco. Allora la facciamo entrare in piazza e la teniamo occupata.", 'Summer nights are short. So we invite them into the square and keep them busy.'],
      ['tu', 'Ti porge un lampioncino ancora tiepido. Ha la forma storta delle cose fatte per qualcuno.', 'He hands you a lantern, still warm. It is crooked the way things made for somebody are.']
    ],
    lines: { bruna: ['Io ballo solo se nessuno guarda. Girati.', 'I only dance if nobody is looking. Turn round.'], olmo: ['Ho contato le falene. Quarantuno. Una mi ha contato lei.', 'I counted the moths. Forty-one. One of them counted me.'], ide: ['Con questa luce abbiamo tutti trent\'anni. Approfittane.', 'In this light we are all thirty. Make the most of it.'] }
  },
  sale: {
    season: 2, host: 'bruna', gift: 'cestasale', it: 'Sagra del Sale Nuovo', en: 'New Salt Fair',
    invite: { it: "Dal vespro si pesa il sale dell'anno in piazza. Bruna dice che non è una festa. Ha messo il vestito buono.", en: "From vespers the year's salt is weighed in the square. Bruna says it is not a party. She is wearing her good dress." },
    do: { it: 'Porta in piazza le tre ceste di sale.', en: 'Set down the three baskets of salt in the square.' }, spot: { it: 'Posto per la cesta', en: 'Spot for a basket', verb: 'put' }, at: [[1.6, 1.6], [4.6, -7.4], [-1.4, 4.4]],
    hint: ['Tre ceste. Le ho contate due volte, quindi sono tre.', 'Three baskets. I counted them twice, so there are three.'],
    scene: [
      ['bruna', 'Pesa.', 'It weighs.'],
      ['bruna', "Diciannove anni senza una sagra, e adesso c'è chi si lamenta che è salato.", 'Nineteen years without a fair, and now someone complains it is salty.'],
      ['bruna', "Questa cesta avanza. Le ceste non avanzano mai, io conto bene. Quindi è tua.", 'This basket is one too many. I never have one too many, I count well. So it is yours.']
    ],
    lines: { ettore: ['Ho cantato alla pesa. Mia sorella ha detto: ancora. Lo farò stampare.', 'I sang at the weighing. My sister said: again. I am having it printed.'], mirta: ['Zuppa, pane, zuppa. In quest\'ordine, poi si ricomincia.', 'Soup, bread, soup. In that order, then you start over.'], vasco: ['Il sale e il vetro sono parenti. Si incontrano solo alle feste, come i parenti.', 'Salt and glass are relatives. They only meet at parties, like relatives.'] }
  },
  falo: {
    season: 3, host: 'ide', gift: 'braciere', it: 'Falò della Nebbia', en: 'Fog Bonfire',
    invite: { it: "Dal vespro si accende il falò, così chi è in barca trova la strada. Ide porta le sedie. E chi ci si siede.", en: 'From vespers the bonfire burns, so that anyone out in a boat finds the way. Ide brings the chairs. And the people to sit on them.' },
    do: { it: 'Raccogli le tre fascine per il falò.', en: 'Gather the three bundles of wood for the bonfire.' }, spot: { it: 'Fascina', en: 'Bundle of wood', verb: 'take' }, at: [[4.6, -7.4], [-7.4, 1.6], [-1.4, 4.4]],
    hint: ['Il fuoco è come le persone: se smetti di portargli qualcosa, si fa piccolo.', 'A fire is like people: stop bringing it something and it grows small.'],
    scene: [
      ['ide', 'Ecco. Adesso si vede fin dal faro.', 'There. Now it can be seen from the lighthouse.'],
      ['ide', 'Lo accendevamo per Nives, tutti gli inverni. Senza dirlo. Dicevamo che era per la nebbia.', 'We lit it for Nives, every winter. We never said so. We said it was for the fog.'],
      ['ide', "Tieni un po' di brace. Per quando sarai tu ad aspettare qualcuno.", 'Keep a few embers. For when you are the one waiting for somebody.']
    ],
    lines: { bruna: ['Il fumo viene sempre dalla mia parte. Ormai lo prendo come un complimento.', 'The smoke always comes my way. By now I take it as a compliment.'], olmo: ['Se strizzi gli occhi le scintille sono pesci. Se li strizzi troppo sono scintille.', 'If you squint, the sparks are fish. If you squint too hard, they are sparks.'], nives: ['Dall\'isola lo vedevo. Ogni inverno. Pensavo: bella nebbia, stasera.', 'I could see it from the island. Every winter. I used to think: lovely fog tonight.'] }
  }
};
/** What the tide leaves, one thing at a time. It stays until somebody takes it. */
export const TIDES = {
  cassa: { levels: [0], it: 'Cassa arenata', en: 'Stranded chest', verb: 'open', at: [[13.5, 7.5], [-13.5, 16.5], [31.5, 31.5], [13.5, 43.5], [40.5, 4.5], [-22.5, 43.5]] },
  foglio: { levels: [1, 2], it: 'Bottiglia alla deriva', en: 'Drifting bottle', verb: 'take', at: [[-10.5, 19.5], [22.5, 10.5], [-19.5, 28.5], [37.5, 13.5], [31.5, 7.5], [7.5, 43.5]] },
  lucciola: { levels: [1, 2], phases: [3], it: 'Acqua che brilla', en: 'Glowing water', verb: 'look', at: [[-1.5, 10.5], [28.5, 10.5], [-7.5, 46.5]] }
};
/** Notes in drifting bottles: strangers writing from other waters. */
export const NOTES = [
  ['Se trovi questo foglio, il mio compleanno è il nove. Non è urgente.', 'If you find this note, my birthday is on the ninth. No hurry.'],
  ['Cercasi remo sinistro. Astenersi remi destri.', 'Wanted: one left oar. Right oars need not apply.'],
  ['Oggi il mare era così piatto che ho chiesto permesso.', 'Today the sea was so flat that I asked before stepping in.'],
  ['Al terzo scoglio gira a sinistra. Al quarto ti accorgi che era il secondo.', 'Turn left at the third rock. At the fourth you realise it was the second.'],
  ['Ho imparato a fischiare a sessantadue anni. Lo dico a te perché qui dormono.', 'I learnt to whistle at sixty-two. I am telling you because everyone here is asleep.'],
  ['Questa bottiglia conteneva sciroppo di menta. Il messaggio è: era buono.', 'This bottle held mint syrup. The message is: it was good.'],
  ['Mia nonna diceva che le lettere arrivano sempre. Lei però le portava a mano.', 'My grandmother said letters always arrive. Then again, she delivered them herself.'],
  ['Da qui si vede una luce ogni ventidue secondi. Chiunque tu sia, grazie.', 'From here we see a light every twenty-two seconds. Whoever you are, thank you.'],
  ['Il gatto è salito in barca. Ora la barca è sua. Mando saluti dal molo.', 'The cat got into the boat. The boat is now his. Greetings from the pier.'],
  ['Non ho niente da dire, ma avevo la bottiglia.', 'I have nothing to say, but I had the bottle.']
];
const spots = {};
for (const [k, F] of Object.entries(FEASTS)) F.at.forEach(([x, z], i) => { spots[`${k}${i}`] = { x, z, it: F.spot.it, en: F.spot.en, verb: F.spot.verb, phases: [2, 3], show: 'none', do: F.do }; });
for (const [k, T] of Object.entries(TIDES)) T.at.forEach(([x, z], i) => { spots[`${k}${i}`] = { x, z, it: T.it, en: T.en, verb: T.verb, levels: T.levels, phases: T.phases, show: 'none' }; });
/** The same shape as the mission spots, so the button, the marks and the map treat them alike. */
export const CALENDAR_SPOTS = spots;
/** Every place with something to do in it: missions, feasts, tide, happenings, the works of the village. */
export const POINTS = { ...SPOTS, ...CALENDAR_SPOTS, ...EVENT_SPOTS, ...WORK_SPOTS };
