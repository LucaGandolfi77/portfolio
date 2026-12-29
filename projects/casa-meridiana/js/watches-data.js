/* Casa Meridiana — the original watch collection. All names and designs are fiction. */
export const WATCHES = [
  {
    id: 'abisso-300', number: '01', name: 'Abisso 300', type: 'dive', R: 1.04,
    card: './renders/cards/abisso-300.png', model: './models3d/abisso-300.glb',
    tags: ['dive', 'steel', 'lume', '300m'], overlays: ['date'], lume: true, caseback: true
  },
  {
    id: 'pista-62', number: '02', name: 'Pista 62', type: 'chrono', R: 1.0,
    card: './renders/cards/pista-62.png', model: './models3d/pista-62.glb',
    tags: ['chrono', 'steel', 'tachymeter', 'leather'], overlays: [], lume: true, caseback: true
  },
  {
    id: 'meridiano-24', number: '03', name: 'Meridiano 24', type: 'gmt', R: 1.0,
    card: './renders/cards/meridiano-24.png', model: './models3d/meridiano-24.glb',
    tags: ['gmt', 'steel', 'world', 'bracelet'], overlays: ['date'], lume: true, caseback: true
  },
  {
    id: 'selene', number: '04', name: 'Selene', type: 'moon', R: 0.94,
    card: './renders/cards/selene.png', model: './models3d/selene.glb',
    tags: ['moon', 'gold', 'dress', 'leather'], overlays: ['moon'], lume: false, caseback: true
  },
  {
    id: 'annuario', number: '05', name: 'Annuario', type: 'perpetual', R: 0.98,
    card: './renders/cards/annuario.png', model: './models3d/annuario.glb',
    tags: ['perpetual', 'gold', 'calendar', 'leather'], overlays: ['perpetual'], lume: false, caseback: true
  },
  {
    id: 'regolatore-60', number: '06', name: 'Regolatore 60', type: 'skeleton', R: 1.0,
    card: './renders/cards/regolatore-60.png', model: './models3d/regolatore-60.glb',
    tags: ['skeleton', 'tourbillon', 'regulator', 'rubber'], overlays: [], lume: true, caseback: true
  },
  {
    id: 'rotta-9', number: '07', name: 'Rotta 9', type: 'pilot', R: 1.05,
    card: './renders/cards/rotta-9.png', model: './models3d/rotta-9.glb',
    tags: ['pilot', 'slide-rule', 'utc', 'leather'], overlays: ['date'], lume: true, caseback: true
  },
  {
    id: 'quarzo-84', number: '08', name: 'Quarzo 84', type: 'digital', R: 0.98,
    card: './renders/cards/quarzo-84.png', model: './models3d/quarzo-84.glb',
    tags: ['digital', 'lcd', 'chord', 'resin'], overlays: ['lcd'], lume: false, caseback: false
  },
  {
    id: 'esploratore-43', number: '09', name: 'Esploratore 43', type: 'field', R: 1.0,
    card: './renders/cards/esploratore-43.png', model: './models3d/esploratore-43.glb',
    tags: ['field', 'compass', 'bronze', 'nato'], overlays: ['date'], lume: true, caseback: true
  },
  {
    id: 'solare', number: '10', name: 'Solare', type: 'solar', R: 0.93,
    card: './renders/cards/solare.png', model: './models3d/solare.glb',
    tags: ['solar', 'dress', 'power', 'leather'], overlays: ['date'], lume: false, caseback: true
  },
  {
    id: 'notturno-00', number: '00', name: 'Notturno 00', type: 'astral', R: 1.12,
    card: './renders/cards/notturno-00.png', model: './models3d/notturno-00.glb',
    tags: ['secret', 'pocket', 'astral', 'moon'], overlays: ['sky', 'moon'], lume: true, caseback: true, hidden: true
  }
];

export const WATCH_BY_ID = Object.fromEntries(WATCHES.map((w) => [w.id, w]));

export function visibleWatches(unlockedSecret) {
  return WATCHES.filter((w) => !w.hidden || unlockedSecret);
}
