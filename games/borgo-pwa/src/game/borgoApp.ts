import type { Language as Lang } from '../data/types';

/* «Borgo», the neighbourhood app on the in-game phone. Every Cartolina photo is
   posted on a board; residents leave a comment or two in a light Emilian
   dialect, picked from what the photo shows. Each game week has a photo
   challenge. Comments are not stored: they are drawn again, the same each time,
   from the post's id and tags. */

export type Tag = 'sunset' | 'night' | 'fog' | 'rain' | 'snow' | 'train' | 'duomo' | 'station' | 'east' | 'countryside' | 'piazza';

export interface PhotoContext {
  zone: string;
  hour: number;
  mist: number;
  rain: boolean;
  snow: boolean;
  train: boolean;
}

export function photoTags(c: PhotoContext): Tag[] {
  const tags: Tag[] = [];
  if (c.hour >= 17.5 && c.hour < 20.5) tags.push('sunset');
  if (c.hour >= 21 || c.hour < 5) tags.push('night');
  if (c.mist >= 0.45) tags.push('fog');
  if (c.rain) tags.push('rain');
  if (c.snow) tags.push('snow');
  if (c.train) tags.push('train');
  if (c.zone === 'piazza-duomo' || c.zone === 'duomo') tags.push('duomo');
  if (c.zone === 'stazione' || c.zone === 'scalo') tags.push('station');
  if (c.zone === 'fidenza-est' || c.zone === 'coduro') tags.push('east');
  if (c.zone === 'casella' || c.zone === 'istituto-agrario') tags.push('countryside');
  if (c.zone === 'garibaldi' || c.zone === 'via-emilia') tags.push('piazza');
  return tags;
}

export interface Challenge {
  id: string;
  title: { it: string; en: string };
  needs: readonly Tag[];
}

export const CHALLENGES: readonly Challenge[] = [
  { id: 'duomo-tramonto', title: { it: 'Il Duomo al tramonto', en: 'The cathedral at sunset' }, needs: ['duomo', 'sunset'] },
  { id: 'treno-nebbia', title: { it: 'Un treno nella nebbia', en: 'A train in the fog' }, needs: ['train', 'fog'] },
  { id: 'piazza-notte', title: { it: 'Piazza Garibaldi di notte', en: 'Piazza Garibaldi at night' }, needs: ['piazza', 'night'] },
  { id: 'pioggia', title: { it: 'Il borgo sotto la pioggia', en: 'The borgo in the rain' }, needs: ['rain'] },
  { id: 'campagna', title: { it: 'La campagna di Casella', en: 'The Casella countryside' }, needs: ['countryside'] },
  { id: 'est-tramonto', title: { it: 'Coduro al tramonto', en: 'Coduro at sunset' }, needs: ['east', 'sunset'] }
];

export const weekOf = (day: number) => Math.floor(Math.max(0, day) / 7);
export function weeklyChallenge(day: number): Challenge {
  return CHALLENGES[weekOf(day) % CHALLENGES.length];
}
export function meetsChallenge(ch: Challenge, tags: readonly Tag[]): boolean {
  return ch.needs.every(t => tags.includes(t));
}

/* Neighbours who comment. Fictional people of the quartiere. */
const NEIGHBOURS = ['Ivana di Coduro', 'Il Gino di Via Cavour', 'Sabrina della Casella', 'Arturo (quello del giornale)', 'Marisa del terzo piano', 'Il Dante delle bocce'] as const;

type Line = { it: string; en: string };
const LINES: Record<Tag | 'any', readonly Line[]> = {
  sunset: [
    { it: 'Che rosso, ostia! Un tramonto così l’ho visto solo a Salso.', en: 'Look at that red! I have only seen a sunset like that in Salso.' },
    { it: 'L’ora più bella, quando la luce va giù piano piano.', en: 'The best hour, when the light goes down slowly.' }
  ],
  night: [
    { it: 'A st’ora si dorme, mica si fanno le foto!', en: 'At this hour people sleep, they don’t take photos!' },
    { it: 'Con i lampioni accesi sembra un presepe.', en: 'With the lamps on it looks like a nativity scene.' }
  ],
  fog: [
    { it: 'Mo’ guarda che nebbione! Si taglia col coltello.', en: 'Now look at that fog! You could cut it with a knife.' },
    { it: 'Nebbia della Bassa: chi non la conosce non è di qui.', en: 'Fog of the plain: if you don’t know it, you’re not from here.' }
  ],
  rain: [
    { it: 'Fradici per una foto? Che passione, però.', en: 'Soaked for a photo? That’s dedication.' },
    { it: 'L’asfalto lucido fa la sua figura.', en: 'The wet asphalt looks the part.' }
  ],
  snow: [{ it: 'La neve! I bambini saranno già fuori con la slitta.', en: 'Snow! The kids will be out with sledges already.' }],
  train: [
    { it: 'Il treno! Io ci andavo a lavorare a Parma, tutti i giorni per trent’anni.', en: 'The train! I took it to work in Parma, every day for thirty years.' },
    { it: 'E pensa che una volta andava a vapore.', en: 'And to think it used to run on steam.' }
  ],
  duomo: [
    { it: 'Al nòstar Dòm, sempre bello. San Donnino ci guarda.', en: 'Our cathedral, always beautiful. Saint Donnino watches over us.' },
    { it: 'Quei leoni davanti: toccarli porta fortuna, da sempre.', en: 'Those lions at the door: touching them brings luck, always has.' }
  ],
  station: [{ it: 'La stazione: qui si parte e qui si torna sempre.', en: 'The station: this is where you leave and where you always come back.' }],
  east: [
    { it: 'A gh’è anca la me ca’! Si vede il balcone coi gerani.', en: 'My house is in it too! You can see the balcony with geraniums.' },
    { it: 'Coduro sembra un paese a sé, ma è casa nostra.', en: 'Coduro feels like a village of its own, but it is home.' }
  ],
  countryside: [
    { it: 'Che bei campi. D’estate qui c’è il profumo del fieno.', en: 'Lovely fields. In summer it smells of hay here.' },
    { it: 'Le uova di Casella sono le più buone, chiedete a Gioia.', en: 'Casella eggs are the best, ask Gioia.' }
  ],
  piazza: [
    { it: 'La piazza è il salotto del borgo, sempre.', en: 'The square is the borgo’s living room, always.' },
    { it: 'Ci vediamo sotto il municipio per l’aperitivo?', en: 'See you under the town hall for an aperitivo?' }
  ],
  any: [
    { it: 'Bèla! Mettila sul calendario del quartiere.', en: 'Lovely! Put it on the neighbourhood calendar.' },
    { it: 'Ma chi è che fa queste foto? Complimenti davvero.', en: 'Who takes these photos? Really, well done.' },
    { it: 'Mi piace. Anzi, mi piace due volte.', en: 'I like it. Actually, I like it twice.' }
  ]
};

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface Comment { who: string; text: string }

/** One to three comments for a post, the same every time it is read. */
export function commentsFor(id: string, tags: readonly Tag[], lang: Lang): Comment[] {
  const h = hash(id);
  const count = 1 + (h % 3);
  const pool: Line[] = [...tags.flatMap(t => LINES[t]), ...LINES.any];
  const out: Comment[] = [];
  const used = new Set<number>();
  for (let i = 0; i < count && used.size < pool.length; i++) {
    let k = (h >>> (i * 5)) % pool.length;
    while (used.has(k)) k = (k + 1) % pool.length;
    used.add(k);
    out.push({ who: NEIGHBOURS[(h + i * 7) % NEIGHBOURS.length], text: pool[k][lang] });
  }
  return out;
}

/** Likes grow with the tags the photo catches. */
export function likesFor(id: string, tags: readonly Tag[]): number {
  return 3 + (hash(id + 'likes') % 9) + tags.length * 4;
}

/* The board itself lives in local storage: small thumbnails, newest first. */
export interface Post { id: string; image: string; title: string; day: number; tags: Tag[]; challenge: string | null }
export const BOARD_KEY = 'borgo.board.v1';
export const BOARD_SIZE = 12;
type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem?(k: string): void };

const TAGS = new Set<string>(['sunset', 'night', 'fog', 'rain', 'snow', 'train', 'duomo', 'station', 'east', 'countryside', 'piazza']);
function validPost(v: unknown): v is Post {
  const p = v as Partial<Post> | null;
  return !!p && typeof p.id === 'string' && typeof p.image === 'string' && p.image.startsWith('data:image/') &&
    typeof p.title === 'string' && typeof p.day === 'number' && Array.isArray(p.tags) && p.tags.every(t => TAGS.has(t)) &&
    (p.challenge === null || typeof p.challenge === 'string');
}

function store(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function loadBoard(s: Store | null = store()): Post[] {
  try {
    const raw = s?.getItem(BOARD_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(validPost).slice(0, BOARD_SIZE) : [];
  } catch { return []; }
}

export function clearBoard(s: Store | null = store()): void {
  try { s?.removeItem?.(BOARD_KEY); } catch { /* storage unavailable */ }
}

/** Adds a post on top, dropping the oldest past BOARD_SIZE; false if storage is full or missing. */
export function postToBoard(post: Post, s: Store | null = store()): boolean {
  if (!s || !validPost(post)) return false;
  const list = [post, ...loadBoard(s).filter(p => p.id !== post.id)];
  for (let n = Math.min(list.length, BOARD_SIZE); n > 0; n--) {
    try { s.setItem(BOARD_KEY, JSON.stringify(list.slice(0, n))); return true; } catch { /* drop one more and retry */ }
  }
  return false;
}

/** Weeks whose challenge has been met, kept with the save. */
export interface BoardLife { won: number[]; posts: number }
export function readBoardLife(raw: unknown): BoardLife {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<BoardLife>;
  const won = Array.isArray(d.won) ? [...new Set(d.won.filter(w => Number.isInteger(w) && w >= 0))].slice(-60) : [];
  const posts = typeof d.posts === 'number' && Number.isFinite(d.posts) && d.posts >= 0 ? Math.floor(d.posts) : 0;
  return { won, posts };
}

/** Records a post; returns the challenge it wins this week, if any. */
export function recordPost(life: BoardLife, day: number, tags: readonly Tag[]): Challenge | null {
  life.posts += 1;
  const week = weekOf(day), ch = weeklyChallenge(day);
  if (life.won.includes(week) || !meetsChallenge(ch, tags)) return null;
  life.won.push(week);
  return ch;
}
