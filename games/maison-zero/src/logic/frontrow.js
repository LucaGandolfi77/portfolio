/* Front-row politics: six VIPs, six seats in a line (1A–1F). Neighbours interact. */

export const SEATS = ['1A', '1B', '1C', '1D', '1E', '1F'];

/* look: drives the little seated figures (hair, glasses, palette). All archetypes, no real people. */
export const VIPS = [
  { id: 'editor', name: 'The Ice-Queen Editor', short: 'EDITOR', role: 'Her review moves the season.', influencer: false,
    look: { hair: 'bob', glasses: true, colour: '#0d0d0e', accent: '#e4dccb' } },
  { id: 'buyer', name: 'The Avant-Garde Buyer', short: 'BUYER', role: 'Orders for the boutiques that matter, if it is daring.', influencer: false,
    look: { hair: 'shaved', glasses: false, colour: '#3b3b3e', accent: '#c4df2a' } },
  { id: 'rival', name: 'The Rival Creative Director', short: 'RIVAL CD', role: 'Came to take notes. Or to be photographed taking notes.', influencer: false,
    look: { hair: 'slick', glasses: true, colour: '#1b2233', accent: '#c6c8cc' } },
  { id: 'popstar', name: 'The Viral Pop Star', short: 'POP STAR', role: 'Forty million followers and a phone held high.', influencer: true,
    look: { hair: 'long', glasses: true, colour: '#c8102e', accent: '#efe3a0' } },
  { id: 'photographer', name: 'The Street-Style Photographer', short: 'STREET LENS', role: 'Shoots the crowd, not the clothes.', influencer: true,
    look: { hair: 'cap', glasses: false, colour: '#4b4f31', accent: '#e4dccb' } },
  { id: 'investor', name: 'The Heritage Investor', short: 'INVESTOR', role: 'Owns a little of everything. Wants a little more.', influencer: false,
    look: { hair: 'grey', glasses: false, colour: '#b08a5a', accent: '#f4efe3' } }
];
export const VIP = Object.fromEntries(VIPS.map(v => [v.id, v]));

/* Rival pairs seated together: buzz is Hype, drama is the chance of a scene (−Prestige). */
export const RIVALRIES = [
  { a: 'rival', b: 'editor', buzz: 6, drama: 0.35, line: 'the Rival Creative Director leaning over to whisper in the Editor’s ear' },
  { a: 'rival', b: 'investor', buzz: 5, drama: 0.3, line: 'poaching rumours as the Rival CD and the Investor shared a programme' },
  { a: 'rival', b: 'popstar', buzz: 7, drama: 0.4, line: 'the Pop Star and the Rival CD filming each other' },
  { a: 'buyer', b: 'investor', buzz: 3, drama: 0.25, line: 'the Buyer and the Investor arguing margins before Look 1' }
];
/* Friendly pairs: buzz without drama. */
export const ALLIES = [
  { a: 'popstar', b: 'photographer', buzz: 5, line: 'the Pop Star posing for the Street Lens between looks' },
  { a: 'editor', b: 'buyer', buzz: 2, line: 'the Editor and the Buyer nodding in unison' }
];

const pair = (x, y, p) => (p.a === x && p.b === y) || (p.a === y && p.b === x);

/* seating: array of 6 vip ids (or null) indexed by seat. */
export function evaluateSeating(seating) {
  const result = { buzz: 0, dramaRisk: 0, editorPenalty: 0, pairs: [], editorSeat: seating.indexOf('editor'), filled: seating.filter(Boolean).length };
  for (let i = 0; i < seating.length - 1; i++) {
    const x = seating[i], y = seating[i + 1];
    if (!x || !y) continue;
    const r = RIVALRIES.find(p => pair(x, y, p));
    if (r) {
      result.buzz += r.buzz;
      result.dramaRisk = 1 - (1 - result.dramaRisk) * (1 - r.drama);
      result.pairs.push({ kind: 'rivals', seats: [i, i + 1], ...r });
    }
    const a = ALLIES.find(p => pair(x, y, p));
    if (a) {
      result.buzz += a.buzz;
      result.pairs.push({ kind: 'allies', seats: [i, i + 1], ...a });
    }
    if ((x === 'editor' && VIP[y].influencer) || (y === 'editor' && VIP[x].influencer)) {
      result.editorPenalty += 1.2;
      result.pairs.push({ kind: 'editor-influencer', seats: [i, i + 1], line: 'the Editor seated beside an influencer and visibly counting to ten' });
    }
  }
  result.dramaRisk = Math.round(result.dramaRisk * 100) / 100;
  return result;
}

/* Resolve drama once per show with the show's rng. */
export function resolveDrama(evalResult, random) {
  const happened = evalResult.dramaRisk > 0 && random() < evalResult.dramaRisk;
  const worst = evalResult.pairs.filter(p => p.kind === 'rivals').sort((a, b) => b.drama - a.drama)[0];
  return { happened, line: happened && worst ? worst.line : null, prestige: happened ? -6 : 0, hype: happened ? 4 : 0 };
}

export function defaultSeating() {
  return ['editor', 'buyer', 'investor', 'popstar', 'photographer', 'rival'];
}
