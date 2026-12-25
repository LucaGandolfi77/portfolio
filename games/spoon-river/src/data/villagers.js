/* Three original townspeople who keep Oak Hill company. They are not characters of the Anthology
 * and quote nothing from it: every line here was written for this project, in English and Italian.
 */
export const VILLAGERS = [
  {
    id: 'sexton', model: 'sexton', x: 2.5, z: 39.8, scale: 1.0, icon: '🍂', tip: 'clue',
    name: { en: 'Tobias Crane', it: 'Tobias Crane' },
    role: { en: 'The custodian of Oak Hill', it: 'Il custode di Oak Hill' },
    talks: [
      {
        en: [
          'Evening. Mind the leaves, I only just persuaded them into a pile.',
          'Two hundred and forty-six stones, and I have raked around every one. You learn who had visitors by where the grass wears thin.',
          'Come close and hold your lantern to a stone. They like the light on the letters. After that, all you have to do is listen.',
        ],
        it: [
          'Buonasera. Attento alle foglie, le ho appena convinte a stare in mucchio.',
          'Duecentoquarantasei pietre, e ho rastrellato attorno a ognuna. Da dove l’erba è consumata capisci chi riceveva visite.',
          'Avvicinati e alza la lanterna davanti a una lapide. A loro piace la luce sulle lettere. Poi non ti resta che ascoltare.',
        ],
      },
      {
        need: 5,
        en: [
          'You have been listening, I can tell. People come out of here walking slower than they went in.',
          'I used to think a graveyard was a list. It is not. It is an argument, with everybody finally given the time to finish.',
          'When two of them belong to the same quarrel you may see a thread of light between their stones. I never told the parson.',
        ],
        it: [
          'Hai ascoltato, si vede. La gente esce di qui camminando più piano di com’è entrata.',
          'Una volta credevo che un cimitero fosse un elenco. Non lo è. È una discussione, in cui finalmente ognuno ha il tempo di finire.',
          'Quando due di loro appartengono alla stessa lite, può capitarti di vedere un filo di luce tra le pietre. Al parroco non l’ho mai detto.',
        ],
      },
      {
        need: 40,
        en: [
          'My knees say winter, the almanac says otherwise. I trust the knees.',
          'I have picked my own spot, you know. By the gate, where I can hear who comes in.',
          'No epitaph. Just the rake, if they will let me. Somebody is bound to need it.',
        ],
        it: [
          'Le ginocchia dicono inverno, l’almanacco dice di no. Io do retta alle ginocchia.',
          'Il mio posto l’ho già scelto, sai. Vicino al cancello, dove si sente chi arriva.',
          'Niente epitaffio. Solo il rastrello, se me lo lasciano. A qualcuno servirà di sicuro.',
        ],
      },
    ],
  },
  {
    id: 'widow', model: 'widow', x: 27.5, z: 2.5, scale: 0.97, icon: '💐', tip: 'candles',
    name: { en: 'Mrs. Adela Wren', it: 'La signora Adela Wren' },
    role: { en: 'She brings asters on Thursdays', it: 'Porta gli astri ogni giovedì' },
    talks: [
      {
        en: [
          'Do not get up on my account. Oh, you were standing. Forgive me, I talk to so many who are not.',
          'I bring asters. They last in the cold, and they do not pretend to be roses.',
          'If a voice stays with you, leave it a candle. It is a small thing. Small things are what we have.',
        ],
        it: [
          'Non si alzi per me. Ah, era già in piedi. Mi perdoni, parlo con tanti che non lo sono.',
          'Porto gli astri. Resistono al freddo, e non fingono di essere rose.',
          'Se una voce le resta addosso, le lasci una candela. È una piccola cosa. Le piccole cose sono quello che abbiamo.',
        ],
      },
      {
        need: 8,
        en: [
          'You noticed the other flames? I am not the only one who climbs up here after supper.',
          'Folk in town see a light on the hill, and they remember they owe somebody a visit. That is all it takes. One light.',
          'By and by you will see the whole slope lit, and nobody will be able to say who began.',
        ],
        it: [
          'Ha notato le altre fiammelle? Non sono la sola a salire quassù dopo cena.',
          'In paese vedono una luce sulla collina e si ricordano di dovere una visita a qualcuno. Basta questo. Una luce.',
          'Un po’ alla volta vedrà tutto il pendio acceso, e nessuno saprà più dire chi ha cominciato.',
        ],
      },
      {
        need: 60,
        en: [
          'My husband was not a kind man, and he was not a cruel one. There is no word on the stones for that.',
          'So I come and tell him the news instead. The price of coal. Whose porch has been painted.',
          'I think it is what he would have wanted to hear. I think it is what I wanted to say.',
        ],
        it: [
          'Mio marito non era un uomo buono, e nemmeno crudele. Sulle lapidi per questo non c’è una parola.',
          'Così vengo a raccontargli le novità. Il prezzo del carbone. Chi ha ridipinto la veranda.',
          'Credo che sia quello che avrebbe voluto sentire. Credo che sia quello che volevo dire io.',
        ],
      },
    ],
  },
  {
    id: 'boy', model: 'boy', x: -10.8, z: -44.8, scale: 0.76, icon: '🪁', tip: 'sky',
    name: { en: 'Pip', it: 'Pip' },
    role: { en: 'The ferryman’s boy', it: 'Il figlio del traghettatore' },
    talks: [
      {
        en: [
          'Shh! You will scare the wind. I almost had it.',
          'See down there? That is my pa’s lamp on the barge. If it blinks twice, supper is ready.',
          'Best seat is the stone bench on the crest. You can see the whole river from it, and nobody asks what you are doing.',
        ],
        it: [
          'Shh! Così spaventi il vento. L’avevo quasi preso.',
          'Vedi laggiù? È la lampada di mio papà sulla chiatta. Se lampeggia due volte, è pronta la cena.',
          'Il posto migliore è la panchina di pietra sul ciglio. Si vede tutto il fiume, e nessuno ti chiede cosa stai facendo.',
        ],
      },
      {
        need: 10,
        en: [
          'Do they really talk to you? Mostly they just hum at me.',
          'I am not scared. Well. I was once, but it was an owl.',
          'I counted the town windows going out. The last one is always the baker’s. Or the first one. Depends when you start counting.',
        ],
        it: [
          'Ma ti parlano davvero? A me più che altro canticchiano.',
          'Io non ho paura. Cioè, una volta sì, ma era un gufo.',
          'Ho contato le finestre del paese che si spengono. L’ultima è sempre quella del fornaio. O la prima. Dipende da quando inizi a contare.',
        ],
      },
      {
        need: 80,
        en: [
          'I have decided. When I am old I will be buried with the kite.',
          'Then if there is wind over there, I will be ready, and if there is not, I will show them what it looked like.',
          'Do you think that is silly? You can say. You have heard everybody else.',
        ],
        it: [
          'Ho deciso. Quando sarò vecchio mi farò seppellire con l’aquilone.',
          'Così, se di là c’è vento, sono pronto, e se non c’è, faccio vedere com’era fatto.',
          'Dici che è una sciocchezza? Puoi dirlo. Hai ascoltato tutti gli altri.',
        ],
      },
    ],
  },
];

export const VILLAGER_BY_ID = Object.fromEntries(VILLAGERS.map(v => [v.id, v]));

/** The next conversation: the first one not heard yet that the reading so far has opened, else the last heard. */
export function pickTalk(villager, metCount, readCount) {
  const open = villager.talks.filter(t => readCount >= (t.need || 0));
  const index = Math.min(metCount, open.length - 1);
  return { index, talk: open[index], isNew: metCount < open.length };
}
