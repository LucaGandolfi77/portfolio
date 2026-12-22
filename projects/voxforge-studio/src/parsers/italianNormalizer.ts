/**
 * Italian text normalisation before TTS.
 * Piper reads Italian through espeak-ng, which spells out slashes in dates ("21 barra 06"),
 * reads "Capitolo I" as the letter i and keeps abbreviations such as "dott." truncated.
 * These rules are deliberately conservative: they only touch patterns that are unambiguous.
 */

const UNITS = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove',
  'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette',
  'diciotto', 'diciannove'];
const TENS = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
const FIRST_ORDINALS = ['', 'primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo',
  'ottavo', 'nono', 'decimo'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto',
  'settembre', 'ottobre', 'novembre', 'dicembre'];

/** Italian cardinal in words, 0..9999. */
export function italianCardinal(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) return String(n);
  if (n < 20) return UNITS[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    let tens = TENS[t];
    if (u === 1 || u === 8) tens = tens.slice(0, -1); // ventuno, ventotto
    if (u === 0) return tens;
    return tens + (u === 3 ? 'tré' : UNITS[u]);
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rest = n % 100;
    const head = h === 1 ? 'cento' : `${UNITS[h]}cento`;
    if (rest === 0) return head;
    const tail = italianCardinal(rest);
    // centottanta, not centoottanta
    return (rest >= 80 && rest < 90 ? head.slice(0, -1) : head) + tail;
  }
  const k = Math.floor(n / 1000);
  const rest = n % 1000;
  const head = k === 1 ? 'mille' : `${italianCardinal(k)}mila`;
  return rest === 0 ? head : head + italianCardinal(rest);
}

/** Italian masculine ordinal in words: 1 -> primo, 14 -> quattordicesimo, 23 -> ventitreesimo. */
export function italianOrdinal(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 9999) return String(n);
  if (n <= 10) return FIRST_ORDINALS[n];
  const card = italianCardinal(n);
  if (card.endsWith('tré')) return `${card.slice(0, -1)}eesimo`;
  if (card.endsWith('sei')) return `${card}esimo`;
  if (card.endsWith('mille')) return `${card.slice(0, -1)}esimo`;
  return `${card.slice(0, -1)}esimo`;
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Strict Roman numeral parser; returns null for anything that is not a canonical numeral. */
export function romanToInt(s: string): number | null {
  if (!/^[IVXLCDM]+$/.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN[s[i]];
    const next = ROMAN[s[i + 1]] ?? 0;
    total += v < next ? -v : v;
  }
  return intToRoman(total) === s ? total : null;
}

function intToRoman(n: number): string {
  const table: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'],
    [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, r] of table) {
    while (n >= v) {
      out += r;
      n -= v;
    }
  }
  return out;
}

const ABBREVIATIONS: [RegExp, string][] = [
  [/\bdott\.ssa(?=\s)/gi, 'dottoressa'],
  [/\bprof\.ssa(?=\s)/gi, 'professoressa'],
  [/\bsig\.ra(?=\s)/gi, 'signora'],
  [/\bsig\.na(?=\s)/gi, 'signorina'],
  [/\bsigg\.(?=\s)/gi, 'signori'],
  [/\bdott\.(?=\s)/gi, 'dottor'],
  [/\bsig\.(?=\s)/gi, 'signor'],
  [/\bprof\.(?=\s)/gi, 'professor'],
  [/\bavv\.(?=\s)/gi, 'avvocato'],
  [/\bing\.(?=\s)/gi, 'ingegner'],
  [/\bpagg\.(?=\s)/gi, 'pagine'],
  [/\bpag\.(?=\s)/gi, 'pagina'],
  [/\bart\.(?=\s*\d)/gi, 'articolo'],
  [/\bn\.(?=\s*\d)/g, 'numero'],
  [/\bvol\.(?=\s)/gi, 'volume'],
  [/\bfig\.(?=\s)/gi, 'figura'],
  [/\bad es\.(?=\s)/gi, 'ad esempio'],
];

const ROMAN_AFTER = '(capitolo|cap\\.|parte|libro|atto|scena|tomo|volume|vol\\.|canto|sezione|secolo)';

function keepCase(original: string, replacement: string): string {
  return original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()
    ? replacement[0].toUpperCase() + replacement.slice(1)
    : replacement;
}

export function normalizeItalian(text: string): string {
  let t = text;

  // Dates: 21/06/2026 or 3.3.2025 -> "21 giugno 2026", day 1 -> "primo".
  t = t.replace(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g, (m, d, mo, y) => {
    const day = Number(d);
    const month = Number(mo);
    if (day < 1 || day > 31 || month < 1 || month > 12) return m;
    return `${day === 1 ? 'primo' : day} ${MONTHS[month - 1]} ${y}`;
  });

  // Times with a colon: 7:45 -> "7 e 45", 18:00 -> "18".
  t = t.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_m, h, mi) => {
    const minutes = Number(mi);
    return minutes === 0 ? `${Number(h)}` : `${Number(h)} e ${minutes}`;
  });

  // Money: "1,50 €", "€ 1,50", "3,20 euro" -> "1 euro e 50".
  const money = (int: string, cents?: string) => {
    const c = cents ? Number(cents) : 0;
    const digits = int.replace(/\./g, '');
    const whole = digits === '1' ? 'un' : digits;
    return c ? `${whole} euro e ${c}` : `${whole} euro`;
  };
  t = t.replace(/€\s?(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?/g, (_m, i, c) => money(i, c));
  t = t.replace(/\b(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?\s?(?:€|euro\b)/g, (_m, i, c) => money(i, c));

  // Abbreviations.
  for (const [re, rep] of ABBREVIATIONS) t = t.replace(re, (m) => keepCase(m, rep));
  // "ecc." keeps its period only when it ends the sentence.
  t = t.replace(/\becc\.(\s+(?=[A-ZÀ-Ý])|\s*$)?/g, (_m, end) => (end !== undefined ? `eccetera.${end}` : 'eccetera'));

  // Roman numerals after chapter-like words: "Capitolo IV" -> "Capitolo quarto".
  t = t.replace(new RegExp(`\\b${ROMAN_AFTER}\\s+([IVXLCDM]{1,7})\\b`, 'gi'), (m, word: string, num: string) => {
    const n = romanToInt(num);
    if (!n) return m;
    const full = word.toLowerCase() === 'cap.' ? 'capitolo' : word.toLowerCase() === 'vol.' ? 'volume' : word;
    return `${keepCase(word, full)} ${italianOrdinal(n)}`;
  });
  // "XIX secolo" -> "diciannovesimo secolo".
  t = t.replace(/\b([IVXLCDM]{1,7})\s+(secolo|millennio)\b/g, (m, num: string, word: string) => {
    const n = romanToInt(num);
    return n ? `${italianOrdinal(n)} ${word}` : m;
  });
  // Regnal numbers after a capitalised name: "Luigi XIV" -> "Luigi quattordicesimo" (II..XXX only).
  t = t.replace(/\b([A-ZÀ-Ý][a-zà-ÿ]+)\s+([IVX]{2,6})\b/g, (m, name: string, num: string) => {
    const n = romanToInt(num);
    return n && n >= 2 && n <= 30 ? `${name} ${italianOrdinal(n)}` : m;
  });

  return t;
}

const IT_WORDS = new Set(['il', 'la', 'che', 'di', 'e', 'è', 'non', 'per', 'una', 'un', 'sono', 'della', 'del',
  'nel', 'con', 'si', 'le', 'gli', 'ma', 'anche', 'come', 'più', 'questo', 'era', 'perché']);
const EN_WORDS = new Set(['the', 'and', 'of', 'to', 'is', 'that', 'it', 'was', 'for', 'with', 'as',
  'his', 'her', 'you', 'this', 'are', 'be', 'have', 'not']);

/** Rough language guess from function words: enough to pick an Italian voice for an Italian book. */
export function guessLanguage(text: string): 'it' | 'en' | 'unknown' {
  const words = text.toLowerCase().match(/\p{L}+/gu)?.slice(0, 4000) ?? [];
  let it = 0;
  let en = 0;
  for (const w of words) {
    if (IT_WORDS.has(w)) it++;
    if (EN_WORDS.has(w)) en++;
  }
  if (it + en < 5) return 'unknown';
  if (it > en * 1.5) return 'it';
  if (en > it * 1.5) return 'en';
  return 'unknown';
}
