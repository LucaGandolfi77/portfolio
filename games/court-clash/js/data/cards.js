/* All cards are original, invented characters. Data-driven: the sim reads only these fields.
 * Skills are 0..1, spd in court-metres per second, shift in seconds on court. */

export const ROLES = {
  regista: { icon: '🧭', color: '#2bb3a3' },  // playmaker
  cecchino: { icon: '🎯', color: '#f08a24' }, // shooter
  pivot: { icon: '🗼', color: '#7d5bd6' },    // big
  mastino: { icon: '🛡️', color: '#d64545' },  // stopper
  fulmine: { icon: '⚡', color: '#f2c230' },  // slasher
  jolly: { icon: '🃏', color: '#3a86d6' }      // all-rounder
};

export const TIERS = ['base', 'speciale', 'stella'];

const P = (id, name, role, cost, tier, s, look) => ({ id, kind: 'player', name, role, cost, tier, ...s, look });

export const CARDS = [
  P('ricky', 'Ricky Riserva', 'jolly', 1, 'base', { spd: 4.6, sho: .34, thr: .18, ins: .38, pas: .35, def: .35, stl: .25, reb: .35, shift: 10 }, { skin: '#f1c7a0', hair: '#3b2a1e', shirt: '#9aa3ad', num: 0 }),
  P('zeno', 'Zeno Scatto', 'fulmine', 2, 'base', { spd: 6.4, sho: .40, thr: .25, ins: .62, pas: .35, def: .30, stl: .35, reb: .25, shift: 12 }, { skin: '#c98c5a', hair: '#141414', shirt: '#f2c230', num: 7 }),
  P('teo', 'Teo Tappo', 'mastino', 2, 'base', { spd: 5.6, sho: .28, thr: .15, ins: .35, pas: .35, def: .70, stl: .62, reb: .30, shift: 12 }, { skin: '#e8b48a', hair: '#a0522d', shirt: '#d64545', num: 3 }),
  P('lia', 'Lia Bussola', 'regista', 3, 'base', { spd: 5.2, sho: .48, thr: .40, ins: .40, pas: .85, def: .42, stl: .45, reb: .30, shift: 15 }, { skin: '#8d5a3b', hair: '#1d1d1d', shirt: '#2bb3a3', num: 10 }),
  P('nina', 'Nina Mirino', 'cecchino', 3, 'base', { spd: 5.0, sho: .58, thr: .56, ins: .32, pas: .45, def: .35, stl: .30, reb: .28, shift: 14 }, { skin: '#f5d0b0', hair: '#e2a93b', shirt: '#f08a24', num: 33 }),
  P('dado', 'Dado Graffio', 'mastino', 3, 'base', { spd: 5.5, sho: .35, thr: .22, ins: .42, pas: .38, def: .78, stl: .72, reb: .40, shift: 15 }, { skin: '#6e4630', hair: '#2a1a10', shirt: '#b33939', num: 21 }),
  P('gigi', 'Gigi Gru', 'pivot', 4, 'base', { spd: 4.4, sho: .36, thr: .08, ins: .78, pas: .40, def: .70, stl: .25, reb: .85, shift: 16 }, { skin: '#d9a07a', hair: '#5a3a22', shirt: '#7d5bd6', num: 44, tall: 1 }),
  P('rita', 'Rita Tuttofare', 'jolly', 3, 'base', { spd: 5.3, sho: .48, thr: .38, ins: .52, pas: .55, def: .52, stl: .45, reb: .48, shift: 15 }, { skin: '#f0bf98', hair: '#7a1f1f', shirt: '#3a86d6', num: 8 }),
  P('pia', 'Pia Saetta', 'fulmine', 3, 'speciale', { spd: 6.8, sho: .45, thr: .30, ins: .70, pas: .48, def: .35, stl: .48, reb: .25, shift: 13 }, { skin: '#b97a50', hair: '#f4f4f4', shirt: '#ffd84a', num: 1 }),
  P('otto', 'Otto Parabola', 'cecchino', 4, 'speciale', { spd: 4.9, sho: .62, thr: .66, ins: .30, pas: .50, def: .38, stl: .30, reb: .30, shift: 16 }, { skin: '#e9c2a0', hair: '#444', shirt: '#ff9f43', num: 30 }),
  P('vera', 'Vera Tenaglia', 'mastino', 4, 'speciale', { spd: 5.8, sho: .40, thr: .30, ins: .45, pas: .45, def: .86, stl: .82, reb: .45, shift: 16 }, { skin: '#5c3a26', hair: '#0f0f0f', shirt: '#e84a5f', num: 4 }),
  P('tano', 'Tano Metronomo', 'regista', 4, 'speciale', { spd: 5.3, sho: .55, thr: .48, ins: .45, pas: .95, def: .48, stl: .52, reb: .35, shift: 17 }, { skin: '#c69070', hair: '#c0c0c0', shirt: '#1f9e8f', num: 11 }),
  P('ugo', 'Ugo Elastico', 'jolly', 4, 'speciale', { spd: 5.6, sho: .55, thr: .45, ins: .62, pas: .60, def: .60, stl: .50, reb: .60, shift: 16 }, { skin: '#f3cfae', hair: '#2b5d9e', shirt: '#4a9df0', num: 23 }),
  P('bruno', 'Bruno Torre', 'pivot', 5, 'speciale', { spd: 4.2, sho: .40, thr: .10, ins: .88, pas: .45, def: .82, stl: .28, reb: .95, shift: 18 }, { skin: '#7a4e34', hair: '#111', shirt: '#6a3fc9', num: 50, tall: 1 }),
  P('lupo', 'Lupo Lampo', 'fulmine', 4, 'stella', { spd: 7.2, sho: .52, thr: .40, ins: .80, pas: .55, def: .40, stl: .55, reb: .32, shift: 15 }, { skin: '#d8a27c', hair: '#6b6b6b', shirt: '#ffe066', num: 9 }),
  P('ada', 'Ada Lontano', 'cecchino', 5, 'stella', { spd: 5.0, sho: .68, thr: .76, ins: .35, pas: .55, def: .40, stl: .35, reb: .32, shift: 18 }, { skin: '#9b6646', hair: '#d94f8a', shirt: '#ff7b00', num: 24 }),
  P('roccia', 'Mamma Roccia', 'pivot', 6, 'stella', { spd: 4.1, sho: .45, thr: .12, ins: .95, pas: .55, def: .92, stl: .30, reb: .98, shift: 20 }, { skin: '#e0ac86', hair: '#8a8a8a', shirt: '#5b2bb3', num: 99, tall: 1 }),
  P('sole', 'Sole Mezzaluna', 'jolly', 5, 'stella', { spd: 5.8, sho: .64, thr: .58, ins: .68, pas: .72, def: .62, stl: .55, reb: .58, shift: 18 }, { skin: '#c4875e', hair: '#ffb703', shirt: '#2f6fd1', num: 12 }),
  // Tactic cards ("giocate")
  { id: 'contropiede', kind: 'tactic', name: 'Contropiede', cost: 2, tier: 'base', effect: 'speed', dur: 6, power: .35 },
  { id: 'blocco', kind: 'tactic', name: 'Blocco', cost: 2, tier: 'base', effect: 'screen', dur: 8, power: .25 },
  { id: 'pressing', kind: 'tactic', name: 'Pressing', cost: 3, tier: 'speciale', effect: 'press', dur: 5, radius: 3.6, power: .45 },
  { id: 'timeout', kind: 'tactic', name: 'Time-out', cost: 2, tier: 'speciale', effect: 'timeout', power: 5 },
  { id: 'alzata', kind: 'tactic', name: 'Alzata', cost: 4, tier: 'stella', effect: 'lob', power: .9 }
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));

export const CAPTAIN = {
  id: 'captain', kind: 'player', name: 'Capitano', role: 'jolly', cost: 0, tier: 'base',
  spd: 4.8, sho: .4, thr: .26, ins: .42, pas: .45, def: .42, stl: .32, reb: .42, shift: Infinity,
  look: { skin: '#e7b892', hair: '#222', shirt: '#ffffff', num: 'C' }
};

export const STARTER_DECK = ['ricky', 'zeno', 'teo', 'lia', 'nina', 'gigi', 'rita', 'contropiede'];
export const STARTER_OWNED = [...STARTER_DECK];

export const MAX_LEVEL = 9;
/* Stat multiplier for a card level: +4.5% skills per level (speed +1.2%). */
export function levelScale(level = 1) { return 1 + 0.06 * (Math.max(1, level) - 1); }
