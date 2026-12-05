import type { AiPersonaId } from './campaign.ts';

export interface LocalizedLine {
  en: string;
  it: string;
}

export type KeeperMoment =
  | 'firstVisit'
  | 'firstPack'
  | 'mythicPull'
  | 'noPacks'
  | 'emptyBinder'
  | 'deckInvalid'
  | 'firstDuel'
  | 'playerSurge'
  | 'rivalSurge'
  | 'victory'
  | 'defeat'
  | 'dailyDuel'
  | 'idlePacks'
  | 'idleBinder'
  | 'idleDecks'
  | 'idleBattle'
  | 'idlePantheon';

export const KEEPER_LINES: Record<KeeperMoment, LocalizedLine[]> = {
  firstVisit: [
    {
      en: 'Ah — there you are. The cabinet has been waiting. These are not statues; they are stories with a little thunder left in them.',
      it: 'Ah — eccoti. Il gabinetto aspettava. Queste non sono statue: sono storie con un po’ di tuono ancora dentro.',
    },
  ],
  firstPack: [
    {
      en: 'The foil remembers every hand that opens it. Go on — the wax seal is softer than it looks.',
      it: 'La pellicola ricorda ogni mano che l’ha aperta. Coraggio: il sigillo di ceralacca è più morbido di quanto sembri.',
    },
  ],
  mythicPull: [
    {
      en: 'The cabinet trembles. A myth remembers its name.',
      it: 'Il gabinetto trema. Un mito ricorda il suo nome.',
    },
    {
      en: 'Put the kettle on. That one will want to be looked at properly.',
      it: 'Metti su il bollitore. Quella carta vorrà essere guardata come si deve.',
    },
  ],
  noPacks: [
    {
      en: 'No packs? Patience. Even the gods needed a first morning.',
      it: 'Nessuna busta? Pazienza. Anche gli dèi hanno avuto un primo mattino.',
    },
    {
      en: 'The hourglass is not empty. It is only taking its time, like everything else in this room.',
      it: 'La clessidra non è vuota. Si sta solo prendendo il suo tempo, come tutto il resto in questa stanza.',
    },
  ],
  emptyBinder: [
    {
      en: 'An empty album is not a failure. It is a very polite invitation.',
      it: 'Un album vuoto non è un fallimento. È un invito molto educato.',
    },
  ],
  deckInvalid: [
    {
      en: 'Twelve cards, no duplicates. The cabinet is old-fashioned about arithmetic.',
      it: 'Dodici carte, nessun doppione. Il gabinetto è all’antica con l’aritmetica.',
    },
  ],
  firstDuel: [
    {
      en: 'Three places, six turns, one breath. Win two places; the third is the tiebreaker. Do not hurry the gods.',
      it: 'Tre luoghi, sei turni, un respiro. Vincine due; il terzo è lo spareggio. Non affrettare gli dèi.',
    },
  ],
  playerSurge: [
    {
      en: 'The brass orb hums. You may double the stakes — or step back before the trap springs.',
      it: 'L’ottone vibra. Puoi raddoppiare la posta — o fare un passo indietro prima che scatti la trappola.',
    },
  ],
  rivalSurge: [
    {
      en: 'They turned the orb. Now the question is whether you are brave or merely curious.',
      it: 'Ha girato il globo. Ora la domanda è se sei coraggioso o solo curioso.',
    },
  ],
  victory: [
    {
      en: 'Well played. The cabinet will keep the kettle warm for the next one.',
      it: 'Ben giocato. Il gabinetto terrà il bollitore caldo per la prossima.',
    },
  ],
  defeat: [
    {
      en: 'A lost duel is still a story. Sit down; the fire is not going anywhere.',
      it: 'Un duello perso è comunque una storia. Siediti; il fuoco non va da nessuna parte.',
    },
  ],
  dailyDuel: [
    {
      en: 'The Oracle has dealt today’s hand already. The same cards will be there tomorrow, but not the same you.',
      it: 'L’Oracolo ha già distribuito la mano di oggi. Le stesse carte ci saranno domani, ma non lo stesso tu.',
    },
  ],
  idlePacks: [
    {
      en: 'The foil remembers every hand that opens it.',
      it: 'La pellicola ricorda ogni mano che l’ha aperta.',
    },
  ],
  idleBinder: [
    {
      en: 'Every myth has a shelf; every shelf has a story.',
      it: 'Ogni mito ha uno scaffale; ogni scaffale ha una storia.',
    },
  ],
  idleDecks: [
    {
      en: 'Twelve cards. Three places. One breath.',
      it: 'Dodici carte. Tre luoghi. Un respiro.',
    },
  ],
  idleBattle: [
    {
      en: 'The gods do not hurry. Neither should you.',
      it: 'Gli dèi non hanno fretta. Nemmeno tu dovresti.',
    },
  ],
  idlePantheon: [
    {
      en: 'The Road remembers every trial you survive.',
      it: 'Il Sentiero ricorda ogni prova che sopravvivi.',
    },
  ],
};

export interface RivalVoice {
  intro: LocalizedLine[];
  playerWin: LocalizedLine[];
  playerLoss: LocalizedLine[];
}

export const RIVAL_LINES: Record<AiPersonaId, RivalVoice> = {
  acolyte: {
    intro: [
      {
        en: 'I swept the temple steps this morning. The dust put up a good fight — I expect better from you.',
        it: 'Ho spazzato i gradini del tempio stamattina. La polvere ha combattuto bene — da te mi aspetto di più.',
      },
      {
        en: 'The Keeper says every duel is a lesson. I have brought a very small notebook.',
        it: 'Il Custode dice che ogni duello è una lezione. Ho portato un quaderno molto piccolo.',
      },
    ],
    playerWin: [
      {
        en: 'I wrote down everything you did. Next time I will bring a bigger notebook.',
        it: 'Ho annotato tutto quello che hai fatto. La prossima volta porterò un quaderno più grande.',
      },
    ],
    playerLoss: [
      {
        en: 'You fought well. I will light a candle for your next deck.',
        it: 'Hai combattuto bene. Accenderò una candela per il tuo prossimo mazzo.',
      },
    ],
  },
  strategos: {
    intro: [
      {
        en: 'Three lanes, six turns. I have already moved my pieces. You are welcome to catch up.',
        it: 'Tre luoghi, sei turni. Ho già mosso i miei pezzi. Accomodati, se riesci a raggiungermi.',
      },
      {
        en: 'The Surge Orb is a question, not an answer. I hope you know which one you are asking.',
        it: 'Il Globo Surge è una domanda, non una risposta. Spero tu sappia quale stai ponendo.',
      },
    ],
    playerWin: [
      {
        en: 'A sound plan, well executed. I will be studying the third lane for some time.',
        it: 'Un piano solido, ben eseguito. Studierò il terzo luogo per un po’.',
      },
    ],
    playerLoss: [
      {
        en: 'You left the left lane open on purpose. I respect the confidence, if not the outcome.',
        it: 'Hai lasciato aperto il luogo sinistro di proposito. Rispetto la fiducia, se non il risultato.',
      },
    ],
  },
  oracle: {
    intro: [
      {
        en: 'I have seen this duel before. You were wearing a different face, but the same lovely stubbornness.',
        it: 'Ho già visto questo duello. Avevi un volto diverso, ma la stessa adorabile testardaggine.',
      },
      {
        en: 'The cards are already falling. I am only here to watch you notice.',
        it: 'Le carte stanno già cadendo. Sono qui solo per guardarti mentre te ne accorgi.',
      },
    ],
    playerWin: [
      {
        en: 'Ah. So that is the version of you the cards were waiting for.',
        it: 'Ah. Ecco la versione di te che le carte aspettavano.',
      },
    ],
    playerLoss: [
      {
        en: 'Do not look so grim. The future is long, and the kettle is still warm.',
        it: 'Non fare quella faccia. Il futuro è lungo, e il bollitore è ancora caldo.',
      },
    ],
  },
};

export function pickLine<T>(lines: T[], seed = 0): T {
  return lines[Math.abs(Math.floor(seed)) % lines.length];
}

export function keeperLine(moment: KeeperMoment, seed = 0): LocalizedLine {
  return pickLine(KEEPER_LINES[moment], seed);
}
