import type { ElementType, TarotCardData } from './tarotDeck';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface MoonPhase {
  phase: string;
  emoji: string;
  illumination: number;
  ageDays: number;
  guidance: string;
}

const MOON_PHASES = [
  { name: 'New Moon', emoji: '🌑', guidance: 'Set quiet intentions and plant fresh seeds.' },
  { name: 'Waxing Crescent', emoji: '🌒', guidance: 'Take the first courageous step toward your vision.' },
  { name: 'First Quarter', emoji: '🌓', guidance: 'Face decisions decisively and build momentum.' },
  { name: 'Waxing Gibbous', emoji: '🌔', guidance: 'Refine your craft and trust the unfolding pattern.' },
  { name: 'Full Moon', emoji: '🌕', guidance: 'Illumination peaks — celebrate clarity and release weight.' },
  { name: 'Waning Gibbous', emoji: '🌖', guidance: 'Share gratitude, wisdom, and hard-won insight.' },
  { name: 'Third Quarter', emoji: '🌗', guidance: 'Clear away habits that no longer serve your path.' },
  { name: 'Waning Crescent', emoji: '🌘', guidance: 'Rest, dream, and listen to subtle intuition.' },
];

export function getMoonPhase(date: Date = new Date()): MoonPhase {
  const knownNewMoon = new Date(Date.UTC(2000, 0, 6, 18, 14));
  const synodic = 29.53058867;
  const diff = (date.getTime() - knownNewMoon.getTime()) / (1000 * 60 * 60 * 24);
  const age = ((diff % synodic) + synodic) % synodic;
  const index = Math.floor((age / synodic) * 8) % 8;
  const illumination = Math.min(1, Math.max(0, (1 - Math.cos((2 * Math.PI * age) / synodic)) / 2));

  return {
    phase: MOON_PHASES[index].name,
    emoji: MOON_PHASES[index].emoji,
    illumination: Math.round(illumination * 100),
    ageDays: Number(age.toFixed(1)),
    guidance: MOON_PHASES[index].guidance,
  };
}

export const FORTUNE_COOKIES: string[] = [
  'A mysterious opportunity will present itself soon.',
  'The cards are aligning in your favor. Trust the process.',
  'An old friend will reach out with surprising news.',
  'Your intuition is especially strong today. Listen to it.',
  'A financial blessing is on its way to you.',
  'Travel will bring unexpected joy and learning.',
  'Patience with a difficult situation will soon be rewarded.',
  'Someone is thinking of you right now.',
  'A creative breakthrough is just around the corner.',
  'The universe is guiding you toward a meaningful encounter.',
  'Your kindness to others will return to you tenfold.',
  'A decision you make today will ripple positively through your future.',
  'Look for signs and synchronicities — they are messages for you.',
  'A new chapter of your life is about to begin.',
  'Protect your energy. Not everyone deserves access to your light.',
  'The answer you seek is already within you. Be still and listen.',
  'Unexpected abundance flows toward open hands and grateful hearts.',
  'A conversation you have been avoiding will bring much-needed clarity.',
  'A small act of courage today will lead to great rewards tomorrow.',
  'The stars confirm: you are exactly where you need to be.',
];

export const CRYSTAL_BALL_ANSWERS: string[] = [
  'It is certain.', 'It is decidedly so.', 'Without a doubt.', 'Yes, definitely.',
  'You may rely on it.', 'As I see it, yes.', 'Most likely.', 'Outlook luminous.',
  'Yes.', 'Signs point to yes.', 'Mists swirl — ask again at dusk.', 'Ask again later.',
  'Better not unveil it yet.', 'Concentrate and breathe once more.',
  'Do not count on it.', 'The stars advise caution.', 'Not as expected.', 'Very doubtful.',
];

const LIFE_PATH_MEANINGS: Record<number, string> = {
  1: 'Leadership, independence, and originality define your path. You are a pioneer meant to forge new ways.',
  2: 'Cooperation, balance, and diplomacy are your strengths. You bring harmony to every situation.',
  3: 'Creativity, self-expression, and joy flow through you. You are meant to inspire others with your art.',
  4: 'Stability, craft, and discipline are your foundation. You build lasting structures with dedication.',
  5: 'Freedom, adventure, and versatility define your journey. You thrive on change and discovery.',
  6: 'Love, responsibility, and nurturing are your gifts. You are a caretaker and anchor of harmony.',
  7: 'Wisdom, introspection, and spiritual depth guide you. You seek truth through contemplation.',
  8: 'Power, ambition, and abundance are your domain. You master the material world with vision.',
  9: 'Compassion, wisdom, and universal love define your purpose. You carry a humanitarian lantern.',
  11: 'Master Illuminator: intuition and spiritual insight are heightened in you.',
  22: 'Master Builder: capable of turning bold visions into enduring reality.',
};

export function getLifePathNumber(dateIso: string): { number: number; meaning: string } {
  const digits = dateIso.replace(/\D/g, '');
  if (digits.length < 8) return { number: 7, meaning: LIFE_PATH_MEANINGS[7] };
  let sum = 0;
  for (const ch of digits) sum += Number(ch);
  while (sum > 9 && sum !== 11 && sum !== 22) {
    let next = 0;
    for (const c of String(sum)) next += Number(c);
    sum = next;
  }
  return { number: sum, meaning: LIFE_PATH_MEANINGS[sum] ?? LIFE_PATH_MEANINGS[7] };
}

export const ZODIAC_SIGNS = [
  { id: 'aries', name: 'Aries', symbol: '♈', element: 'fire' },
  { id: 'taurus', name: 'Taurus', symbol: '♉', element: 'earth' },
  { id: 'gemini', name: 'Gemini', symbol: '♊', element: 'air' },
  { id: 'cancer', name: 'Cancer', symbol: '♋', element: 'water' },
  { id: 'leo', name: 'Leo', symbol: '♌', element: 'fire' },
  { id: 'virgo', name: 'Virgo', symbol: '♍', element: 'earth' },
  { id: 'libra', name: 'Libra', symbol: '♎', element: 'air' },
  { id: 'scorpio', name: 'Scorpio', symbol: '♏', element: 'water' },
  { id: 'sagittarius', name: 'Sagittarius', symbol: '♐', element: 'fire' },
  { id: 'capricorn', name: 'Capricorn', symbol: '♑', element: 'earth' },
  { id: 'aquarius', name: 'Aquarius', symbol: '♒', element: 'air' },
  { id: 'pisces', name: 'Pisces', symbol: '♓', element: 'water' },
] as const;

const COMPAT_TEXT: Record<string, { score: number; text: string }> = {
  fire_fire: { score: 86, text: 'A passionate and electric match. You inspire each other boldly—just leave room for both flames to shine.' },
  fire_earth: { score: 74, text: 'Fire meets earth — spark meets stability. Grounding and ambitious when patience leads.' },
  fire_air: { score: 94, text: 'Air fans fire into starlight. Dynamic, playful, and growth-oriented.' },
  fire_water: { score: 71, text: 'Steam and alchemy. Deep intensity that creates magic through honest emotional care.' },
  earth_earth: { score: 91, text: 'A serene, rock-solid sanctuary built on shared values and lasting trust.' },
  earth_air: { score: 77, text: 'Earth gives wings a home. Practical vision meets bright curiosity.' },
  earth_water: { score: 93, text: 'Fertile garden energy — nurturing, loyal, and deeply intuitive.' },
  air_air: { score: 88, text: 'Effortless conversation, shared curiosity, and liberating partnership.' },
  air_water: { score: 79, text: 'Mind meets ocean depth — poetic and fascinating when feelings are spoken aloud.' },
  water_water: { score: 92, text: 'Profound psychic resonance and compassionate soul-level understanding.' },
};

export function getCompatibility(sign1: string, sign2: string): { score: number; text: string } {
  const e1 = ZODIAC_SIGNS.find((z) => z.id === sign1)?.element ?? 'fire';
  const e2 = ZODIAC_SIGNS.find((z) => z.id === sign2)?.element ?? 'fire';
  const key = [e1, e2].sort().join('_');
  return COMPAT_TEXT[key] ?? { score: 82, text: 'A rare celestial pairing rich with discovery.' };
}

const HOROSCOPE_POOLS: Record<'love' | 'career' | 'health', string[]> = {
  love: [
    'Warm magnetic energy surrounds your heart today. Speak honestly and watch intimacy deepen.',
    'Quiet presence speaks louder than grand gestures. Cherish the gentle rhythm of connection.',
    'Curiosity opens a tender doorway—ask the question you have held close.',
    'Your vulnerability is a lantern, not a weakness. Let authentic warmth guide the evening.',
    'Harmony returns where you choose listening over rushing.',
  ],
  career: [
    'Focused craft unlocks a breakthrough. Tackle the single boldest step before dusk.',
    'Your steady discipline is noticed even when the room seems quiet.',
    'Collaboration sparks an unexpected alliance—share your sketch before it feels perfect.',
    'Trust your strategic instinct; cut one distraction and watch velocity double.',
    'A fresh skill or tool learned this week becomes your secret advantage.',
  ],
  health: [
    'Honor your nervous system with slow breath, hydration, and unhurried movement.',
    'Channel restless energy into joyful motion outdoors—your clarity resets immediately.',
    'Gentle rest is productive alchemy today; protect your sleep sanctuary.',
    'Balance intensity with stillness; stretch, unplug, and listen to your body.',
    'Nourish yourself simply and warmly—small daily rituals compound into vitality.',
  ],
};

export function getDailyHoroscope(signId: string, category: 'love' | 'career' | 'health', dateIso: string): string {
  const pool = HOROSCOPE_POOLS[category];
  const rng = mulberry32(hashString(`${dateIso}:${signId}:${category}`));
  return pool[Math.floor(rng() * pool.length)];
}

export interface DrawnCardEntry {
  card: TarotCardData;
  positionKey: string;
  positionLabel: string;
  reversed: boolean;
}

export interface ReadingSynthesis {
  headline: string;
  dominantElement: ElementType;
  majorCount: number;
  reversedCount: number;
  yesNoVerdict?: string;
  narrative: string;
}

export function synthesizeReading(drawn: DrawnCardEntry[], spreadId: string, question?: string): ReadingSynthesis {
  const counts: Record<ElementType, number> = { fire: 0, water: 0, air: 0, earth: 0, aether: 0 };
  let majorCount = 0;
  let reversedCount = 0;

  for (const d of drawn) {
    counts[d.card.element]++;
    if (d.card.arcana === 'major') majorCount++;
    if (d.reversed) reversedCount++;
  }

  const dominantElement = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'air') as ElementType;
  const elemDesc: Record<ElementType, string> = {
    fire: 'Fire dominates — bold willpower, creative sparks, and courageous initiative lead.',
    water: 'Water dominates — intuition, emotional truth, and deep relational currents guide this moment.',
    air: 'Air dominates — clarity, honest dialogue, and sharp perspective unlock the way forward.',
    earth: 'Earth dominates — grounded patience, craft, and tangible real-world progress prevail.',
    aether: 'Aether dominates — rare synchronicity and spiritual alignment illuminate your path.',
  };

  let yesNoVerdict: string | undefined;
  if (spreadId === 'yes-no' && drawn[0]) {
    const base = drawn[0].card.yesNo;
    if (drawn[0].reversed) {
      yesNoVerdict = base === 'yes' ? 'Not Yet — Pause & Realign' : base === 'no' ? 'Leaning Yes — Obstacles Clearing' : 'Uncertain — Look Inward';
    } else {
      yesNoVerdict = base === 'yes' ? 'Yes — Aligned & Favorable' : base === 'no' ? 'No — Redirect Your Energy' : 'Maybe — Timing Is Key';
    }
  }

  const majorNote =
    majorCount >= Math.ceil(drawn.length / 2)
      ? 'Strong Major Arcana presence signals a pivotal life lesson rather than a passing detail.'
      : 'Minor Arcana emphasis reminds you that everyday choices shape this outcome.';
  const revNote =
    reversedCount > drawn.length / 2
      ? 'Multiple reversed cards invite inner reflection before taking outward action.'
      : 'Upright momentum supports clear, confident movement.';

  const lead = drawn[drawn.length - 1];
  const headline = yesNoVerdict ?? `${lead?.card.name ?? 'Arcana'} · ${dominantElement.toUpperCase()} Current`;
  const qLine = question?.trim() ? `Regarding "${question.trim()}": ` : '';

  return {
    headline,
    dominantElement,
    majorCount,
    reversedCount,
    yesNoVerdict,
    narrative: `${qLine}${elemDesc[dominantElement]} ${majorNote} ${revNote}`,
  };
}
