/* Backstage crises: a 15% roll before a show, three ways out. */

export const CRISIS_CHANCE = 0.15;

export const CRISES = [
  { id: 'zipper', title: 'BROKEN ZIPPER', text: 'The finale look’s zipper has split from neck to waist. Twelve minutes to doors.' },
  { id: 'traffic', title: 'MODEL IN TRAFFIC', text: 'Your opening model is stuck in a taxi on the ring road. The seats are full.' },
  { id: 'power', title: 'POWER FLICKER', text: 'The lighting rig is browning out. The techs want a full restart.' }
];

export const CHOICES = [
  { id: 'pin', label: 'Safety-Pin It', hint: 'Punk cred.' },
  { id: 'delay', label: 'Delay 40 Minutes', hint: 'The classic couture move.' },
  { id: 'early', label: 'Send the Designer Out Early', hint: 'Walk first, explain later.' }
];

export function rollCrisis(random) {
  if (random() >= CRISIS_CHANCE) return null;
  return CRISES[Math.floor(random() * CRISES.length) % CRISES.length];
}

/* Effects of a choice, given the season and who is in the front row. */
export function resolveCrisis(crisis, choice, { season, seating = [] }) {
  const couture = season === 'HC';
  const pop = seating.includes('popstar');
  const fx = { hype: 0, prestige: 0, critic: 0, editor: 0, trait: null, line: '' };
  if (choice === 'pin') {
    fx.hype = 8;
    fx.prestige = couture ? -3 : 1;
    fx.critic = couture ? -0.3 : 0.2;
    fx.trait = 'punk';
    fx.line = crisis.id === 'zipper'
      ? 'a finale held together with eleven visible safety pins, which somehow became the point'
      : 'a show patched together with safety pins and nerve';
  } else if (choice === 'delay') {
    fx.hype = couture ? 0 : -4;
    fx.prestige = couture ? 4 : -1;
    fx.critic = couture ? 0.2 : -0.2;
    fx.editor = -0.5;
    fx.line = 'a forty-minute delay that the couture crowd treated as foreplay and the buyers as theft';
  } else {
    fx.hype = pop ? 10 : 5;
    fx.prestige = -2;
    fx.critic = -0.1;
    fx.line = 'the designer walking out first, unannounced, to a confused and then delighted room';
  }
  return fx;
}
