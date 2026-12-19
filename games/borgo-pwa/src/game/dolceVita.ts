import type { Language as Lang } from '../data/types';

/* Il Dolce Vita, the bar on Via Galileo Ferraris, has its regulars. Each one
   keeps their own hours; on Sundays the match is on the TV over the counter
   and the cheers carry into the car park. A paper card earns one stamp per
   day: at the tenth, Gioia tells a story of the quartiere. */

export type RegularId = 'arturo' | 'operai' | 'mamme' | 'tifosi';
export type RegularLook = 'beppe' | 'nino' | 'citizen1' | 'citizen2' | 'citizen3' | 'citizen4' | 'lidia' | 'marta';

export interface Regular {
  id: RegularId;
  /** Hours (decimal) when they sit in the bar. */
  hours: readonly [number, number];
  sundayOnly?: boolean;
  /** Who sits where, relative to the room centre: look, dx, dz, facing. */
  seats: ReadonlyArray<readonly [RegularLook, number, number, number]>;
  line: { it: string; en: string };
}

export const REGULARS: readonly Regular[] = [
  {
    id: 'arturo', hours: [7, 9.25],
    seats: [['beppe', -4.6, 1.2, 1.2]],
    line: { it: 'Arturo legge la Gazzetta di Parma, come ogni mattina dalle sette.', en: 'Arturo reads the Gazzetta di Parma, as he has every morning since seven.' }
  },
  {
    id: 'operai', hours: [12.5, 13.6],
    seats: [['citizen1', 1.8, -2.6, 3.1], ['citizen3', 2.8, -2.6, 3.1], ['nino', 3.8, -2.6, 3.0]],
    line: { it: 'Gli operai della zona artigianale: panino, caffè e via, alle 12:30 in punto.', en: 'Workers from the industrial park: sandwich, coffee and off, at 12:30 sharp.' }
  },
  {
    id: 'mamme', hours: [16, 17.5],
    seats: [['lidia', 3.4, -0.6, -1.2], ['marta', 4.6, -1.4, -1.6]],
    line: { it: 'I genitori dopo la scuola, con la merenda dei bambini.', en: 'Parents after school, with the children’s snacks.' }
  },
  {
    id: 'tifosi', hours: [14.75, 17.4], sundayOnly: true,
    seats: [['citizen2', -3.4, 0.3, 2.9], ['citizen4', -2.1, 0.9, 3.0], ['nino', 2.1, 0.9, -3.0], ['beppe', 3.4, 0.3, -2.9]],
    line: { it: 'Domenica: tutti davanti alla TV per la partita.', en: 'Sunday: everyone in front of the TV for the match.' }
  }
];

/** The game has no weekday names, so the seventh day of each week is Sunday. */
export function isSunday(day: number): boolean {
  return ((day % 7) + 7) % 7 === 6;
}

export function regularsAt(day: number, hour: number): Regular[] {
  return REGULARS.filter(r => hour >= r.hours[0] && hour < r.hours[1] && (!r.sundayOnly || isSunday(day)));
}

export const MATCH: readonly [number, number] = [15, 17];

export function matchOn(day: number, hour: number): boolean {
  return isSunday(day) && hour >= MATCH[0] && hour < MATCH[1];
}

/** Minutes after kick-off when the home side scores: two to four goals, fixed per day. */
export function goalMinutes(day: number): number[] {
  let seed = (day * 2654435761) >>> 0;
  const next = () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 1000) / 1000;
  const count = 2 + Math.floor(next() * 3);
  const minutes = new Set<number>();
  while (minutes.size < count) minutes.add(4 + Math.floor(next() * 112));
  return [...minutes].sort((a, b) => a - b);
}

/** True during the few seconds after a goal on a match day. `minute` is minutes since midnight. */
export function cheering(day: number, minute: number): boolean {
  if (!isSunday(day)) return false;
  const since = minute - MATCH[0] * 60;
  if (since < 0 || since >= (MATCH[1] - MATCH[0]) * 60) return false;
  return goalMinutes(day).some(g => since >= g && since < g + 1);
}

/* The loyalty card. */
export const CARD_SIZE = 10;
export interface CoffeeCard { stamps: number; told: number; lastDay: number }

export function readCard(raw: unknown): CoffeeCard {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<CoffeeCard>;
  const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : 0);
  return {
    stamps: n(d.stamps, CARD_SIZE - 1),
    told: n(d.told, 999),
    lastDay: typeof d.lastDay === 'number' && Number.isFinite(d.lastDay) ? Math.floor(d.lastDay) : -1
  };
}

export const GIOIA_STORIES: ReadonlyArray<{ it: string; en: string }> = [
  {
    it: '«Qui dietro, prima delle case, c’erano solo campi di pomodoro. D’agosto i camion della conserva facevano la fila fino alla Via Emilia.»',
    en: '“Behind here, before the houses, there were only tomato fields. In August the canning lorries queued all the way to the Via Emilia.”'
  },
  {
    it: '«Una mattina di nebbia un camionista è entrato chiedendo la strada per Parma. Era già a Parma, è tornato indietro senza accorgersene. Ha preso due caffè.»',
    en: '“One foggy morning a lorry driver came in asking the way to Parma. He’d already been to Parma and turned back without noticing. He had two coffees.”'
  },
  {
    it: '«La signora Ines aspettava il bus alla fermata di Coduro con il cane. Il cane saliva, lei no. L’autista lo riportava al giro dopo.»',
    en: '“Signora Ines used to wait for the bus at the Coduro stop with her dog. The dog got on, she didn’t. The driver brought it back on the next round.”'
  },
  {
    it: '«La sera della finale la TV si è spenta al novantesimo. Abbiamo ascoltato i rigori dall’autoradio, tutti nel parcheggio con le portiere aperte.»',
    en: '“The night of the final the TV died in the ninetieth minute. We listened to the penalties on a car radio, everyone in the car park with the doors open.”'
  },
  {
    it: '«Le uova delle torte arrivano da Casella. La signora le porta in bicicletta, anche quando piove, e non ne ha mai rotta una.»',
    en: '“The eggs for the cakes come from Casella. The lady brings them by bike, even in the rain, and she has never broken one.”'
  }
];

export interface StampResult { stamped: boolean; stamps: number; story: { it: string; en: string } | null }

/** One stamp per game day. The tenth one is a story; the card starts again. */
export function stampCard(card: CoffeeCard, day: number): StampResult {
  if (card.lastDay === day) return { stamped: false, stamps: card.stamps, story: null };
  card.lastDay = day;
  card.stamps += 1;
  if (card.stamps < CARD_SIZE) return { stamped: true, stamps: card.stamps, story: null };
  const story = GIOIA_STORIES[card.told % GIOIA_STORIES.length];
  card.told += 1;
  card.stamps = 0;
  return { stamped: true, stamps: CARD_SIZE, story };
}

export function cardNote(result: StampResult, lang: Lang): string | null {
  if (!result.stamped) return null;
  const it = lang === 'it';
  if (result.story) return (it ? 'Tessera completa! Gioia ti racconta: ' : 'Card complete! Gioia tells you: ') + result.story[lang];
  return it
    ? `Timbro sulla tessera del caffè: ${result.stamps}/${CARD_SIZE}`
    : `Coffee card stamped: ${result.stamps}/${CARD_SIZE}`;
}
