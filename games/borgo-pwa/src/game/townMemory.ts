import { SQUARE_BARS } from '../data/squareBars';
import type { Localized } from '../data/types';

const l = (it: string, en: string): Localized => ({ it, en });
export { LOST_BALL } from '../data/townFixtures';
export type BallStage = 'unmet' | 'search' | 'carrying' | 'returned';
export interface Encounter { firstDay: number; lastDay: number; hair: string; days: number }
export interface TownMemory {
  people: Record<string, Encounter>;
  orders: Record<string, { drink: string; day: number }[]>;
  bakeryDays: number[];
  breadGifts: number[];
  paperDays: number[];
  ball: BallStage;
}
export const drinks: Record<string, Localized> = {
  espresso: l('Espresso', 'Espresso'), cappuccino: l('Cappuccino', 'Cappuccino'),
  macchiato: l('Macchiato', 'Macchiato'), tea: l('Tè', 'Tea'),
  aperitivo: l('Aperitivo agli agrumi', 'Citrus aperitif'),
  cioccolata: l('Cioccolata calda', 'Hot chocolate'),
  orzo: l('Caffè d’orzo', 'Barley coffee')
};
export const barStaff: Record<string, { name: string; special: string }> = {
  scarlet: { name: 'Clara', special: 'aperitivo' }, incontro: { name: 'Nadia', special: 'macchiato' },
  virgy: { name: 'Viola', special: 'cappuccino' }, diana: { name: 'Diana', special: 'cappuccino' }, palta: { name: 'Elena', special: 'espresso' },
  caffenuovo: { name: 'Dario', special: 'espresso' }, madeleine: { name: 'Madeleine', special: 'cioccolata' },
  barcavour: { name: 'Carlo', special: 'orzo' },
  ...Object.fromEntries(SQUARE_BARS.map(bar => [bar.id, bar.staff])),
  taverna: { name: 'Teresa', special: 'espresso' }, stazione: { name: 'Enzo', special: 'macchiato' },
  centro: { name: 'Mila', special: 'cappuccino' }, bar: { name: 'Clara', special: 'espresso' }
};
const validDay = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n < 10000000;
export function readTownMemory(raw?: unknown): TownMemory {
  const d = raw && typeof raw === 'object' ? raw as Partial<TownMemory> : {};
  const out: TownMemory = { people: {}, orders: {}, bakeryDays: [], breadGifts: [], paperDays: [], ball: 'unmet' };
  const days = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter(validDay))].sort((a,b)=>a-b).slice(-180) : [];
  out.bakeryDays = days(d.bakeryDays);
  out.breadGifts = days(d.breadGifts);
  out.paperDays = days(d.paperDays);
  if (['unmet','search','carrying','returned'].includes(d.ball ?? '')) out.ball = d.ball!;
  if (d.people && typeof d.people === 'object') for (const [id, e] of Object.entries(d.people).slice(0, 100)) {
    if (!/^(resident|npc|staff):[a-z0-9-]+$/.test(id) || !e || !validDay(e.firstDay) || !validDay(e.lastDay) ||
      e.lastDay < e.firstDay || typeof e.hair !== 'string' || e.hair.length > 32 || !validDay(e.days)) continue;
    out.people[id] = { firstDay: e.firstDay, lastDay: e.lastDay, hair: e.hair, days: Math.max(1,e.days) };
  }
  if (d.orders && typeof d.orders === 'object') for (const [id, entries] of Object.entries(d.orders)) {
    if (!Object.hasOwn(barStaff,id) || !Array.isArray(entries)) continue;
    const seen = new Set<number>();
    out.orders[id] = entries.filter(e => e && Object.hasOwn(drinks,e.drink) && validDay(e.day) && !seen.has(e.day) && !!seen.add(e.day)).slice(-180);
  }
  return out;
}
/** Memories update only when the player actually speaks to this person. */
export function observePerson(m: TownMemory, id: string, day: number, hair: string, elderly = false): Localized | null {
  const old = m.people[id];
  let line: Localized | null = null;
  if (old) {
    if (day - old.lastDay >= 14) line = elderly
      ? l('Che piacere rivederti! Sono passate settimane. Come stai?', 'How lovely to see you again! It’s been weeks. How have you been?')
      : l('Da quanto tempo! Mi ricordo di te.', 'It’s been a while! I remember you.');
    else if (old.hair !== hair) line = l('Hai cambiato acconciatura! Ti sta proprio bene.', 'You changed your hairstyle! It suits you.');
    if (day > old.lastDay) old.days++;
    old.lastDay = Math.max(old.lastDay, day);
    old.hair = hair;
  } else m.people[id] = { firstDay: day, lastDay: day, hair, days: 1 };
  return line;
}
export function favoriteOrder(m: TownMemory, bar: string): string | null {
  const counts = new Map<string, number>();
  for (const e of m.orders[bar] ?? []) counts.set(e.drink, (counts.get(e.drink) ?? 0) + 1);
  let best: string | null = null, count = 1;
  for (const [drink, n] of counts) if (n > count) { best = drink; count = n; }
  return best;
}
export function recordOrder(m: TownMemory, bar: string, drink: string, day: number) {
  if (!Object.hasOwn(barStaff,bar) || !Object.hasOwn(drinks,drink)) return;
  const entries = m.orders[bar] ??= [];
  if (entries.some(e => e.day === day)) return;
  entries.push({ drink, day });
  if (entries.length > 180) entries.shift();
}
export function barMenu(bar: string) {
  return [...new Set([barStaff[bar]?.special ?? 'espresso', 'espresso', 'cappuccino', 'tea'])];
}
export function barGreeting(m: TownMemory, bar: string): Localized {
  return favoriteOrder(m,bar)
    ? (bar === 'scarlet' ? l('Il solito, vero? Ti ho tenuto libero il tavolino vicino alla finestra.', 'The usual? I’ve saved your table by the window.') : l('Il solito, vero? Mi ricordo cosa ti piace.', 'The usual? I remember what you like.'))
    : l('Benvenuto! Che cosa ti preparo oggi?', 'Welcome! What can I get you today?');
}
export function paperPrice(m: TownMemory) { return m.paperDays.length >= 3 ? 1 : 2; }
export function paperReserved(m: TownMemory) { return m.paperDays.length >= 2; }
export function buyPaper(m: TownMemory, day: number, balance: number): number | null {
  if (m.paperDays.includes(day)) return null;
  const price = paperPrice(m);
  if (balance < price) return null;
  m.paperDays.push(day);
  return price;
}
export function breadAvailable(m: TownMemory, day: number, hour: number) {
  return hour >= 18 && m.bakeryDays.filter(d=>d < day).length >= 2 && !m.breadGifts.includes(day);
}
export function bakeryVisit(m: TownMemory, day: number, hour: number, accept: boolean): boolean {
  const eligible = breadAvailable(m, day, hour);
  if (!m.bakeryDays.includes(day)) m.bakeryDays.push(day);
  if (!eligible || !accept) return false;
  m.breadGifts.push(day);
  return true;
}
export function childGreeting(m: TownMemory): Localized {
  switch (m.ball) {
    case 'unmet':
      m.ball = 'search';
      return l('Ciao, sono Luca! Il mio pallone è scappato vicino ai portici di Piazza Duomo. Mi aiuti a ritrovarlo?', 'Hi, I’m Luca! My ball rolled away near the arcades of Cathedral Square. Can you find it?');
    case 'search': return l('Hai visto il mio pallone? Cerca vicino ai portici di Piazza Duomo.', 'Have you seen my ball? Look near the arcades of Cathedral Square.');
    case 'carrying':
      m.ball = 'returned';
      return l('Il mio pallone! Grazie, me lo ricorderò. Ora possiamo giocare ancora!', 'My ball! Thank you, I’ll remember this. Now we can play again!');
    case 'returned': return l('Mi ricordo quando mi hai ritrovato il pallone. Grazie ancora!', 'I remember when you found my ball. Thanks again!');
  }
}

const headlines = [
  l('Al mercato arrivano le prime cassette di pere', 'The market welcomes its first crates of pears'),
  l('Il teatro prepara una serata di musica da camera', 'The theatre prepares an evening of chamber music'),
  l('Aironi avvistati lungo i sentieri dello Stirone', 'Herons spotted along the Stirone trails'),
  l('Le botteghe espongono nuovi fiori sotto i portici', 'The shops display fresh flowers under the arcades'),
  l('Una vecchia fotografia torna alla biblioteca', 'An old photograph returns to the library'),
  l('I ciclisti si ritrovano in piazza al mattino', 'Cyclists meet in the square in the morning'),
  l('Il forno riscopre una ricetta di famiglia', 'The bakery rediscovers a family recipe')
];
export function paperHeadline(day: number): Localized { return headlines[day % headlines.length]; }
