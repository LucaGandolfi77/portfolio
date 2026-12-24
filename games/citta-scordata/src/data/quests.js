/** Missions as lists of steps. The engine (src/sim/quests.js) knows what each kind of step means; words are in story.js. */
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

/** Where everybody is. The last line whose condition holds wins: `on` = mission begun, `after` = mission done. */
export const NPCS = {
  zinc: [{ x: -11.3, y: 0, z: -63.5, yaw: N + 0.25, clip: 'stand' }, { after: 'm10', x: -14, y: 0, z: 2, yaw: E, clip: 'stand' }],
  marthe: [{ x: -21.2, y: 16.4, z: 8.6, yaw: E, clip: 'labour' }],
  bastien: [{ x: 117.6, y: 6.6, z: -42, yaw: 0, clip: 'labour' }],
  nour: [{ x: 163.4, y: 0, z: -7, yaw: W, clip: 'stand' }],
  lin: [{ x: 11.4, y: 6.4, z: 157.6, yaw: 0.4, clip: 'stand' }, { on: 'm9', x: 122.4, y: 22.8, z: 83.9, yaw: 0, clip: 'stand' }],
  agathe: [{ on: 'm7', x: 20.2, y: 6.4, z: 151.4, yaw: -2.4, clip: 'stand' }, { after: 'm8', x: 20.2, y: 6.4, z: 151.4, yaw: -2.4, clip: 'stand' }],
  vauquelin: [{ hide: 1 }, { on: 'm3', x: -11, y: 0, z: 4, yaw: E, clip: 'stand' }, { after: 'm3', hide: 1 }, { on: 'm9', x: 153.4, y: 1, z: 203, yaw: N, clip: 'stand' }],
};

export const QUESTS = {
  m1: { main: 1, next: 'm2', xp: 80, coins: 10, steps: [
    { k: 'say', d: 'm1.zinc', who: 'zinc' },
    { k: 'goto', at: { x: -12, y: 0, z: -40 }, r: 4, tip: 'move', bark: 'm1.b1' },
    { k: 'hear', kind: 'lampionaia', tip: 'listen', bark: 'm1.b2' },
    { k: 'lesson', kind: 'lampionaia', bark: 'm1.b3' },
    { k: 'hunt', kind: 'lampionaia', n: 1, again: 'lamp1', tip: 'fight', bark: 'm1.b5' },
    { k: 'goto', at: { x: -21, y: 16.4, z: 5.5 }, r: 5, dy: 2, tip: 'climb', bark: 'm1.b4', trail: { x: -16, y: 0, z: 10 } },
    { k: 'talk', who: 'marthe', d: 'm1.marthe' } ] },
  m2: { main: 1, next: 'm3', xp: 120, coins: 25, steps: [
    { k: 'goto', at: 'square', r: 12, tip: 'zip', bark: 'm2.b1' },
    { k: 'hunt', kind: 'lavandaia', n: 1, tip: 'frost', bark: 'm2.b2' },
    { k: 'craft', n: 1, tip: 'craft', bark: 'm2.b3' },
    { k: 'hunt', kind: 'lavandaia', n: 1, tip: 'dodge' },
    { k: 'talk', who: 'marthe', d: 'm2.marthe', give: { fili: 4 } } ] },
  m3: { main: 1, next: 'm4', xp: 120, coins: 20, steps: [
    { k: 'ear', id: 'canal', tip: 'ear', bark: 'm3.b1' },
    { k: 'say', d: 'm3.ear' },
    { k: 'talk', who: 'vauquelin', d: 'm3.vauq', give: { key: 'chiuse' } } ] },
  m4: { main: 1, next: 'm5', xp: 250, coins: 60, steps: [
    { k: 'door', id: 'chiuse', bark: 'm4.b1' },
    { k: 'use', at: [{ x: -34, y: 0, z: 253 }], r: 2.4, dur: 1.4, label: 'read', d: 'm4.register', tip: 'line' },
    { k: 'boss', kind: 'melma', at: { x: -22, z: 292, yaw: N }, arena: { x0: -47, x1: 3, z0: 260, z1: 314 }, adds: [[['lavandaia', -36, 300], ['lavandaia', -8, 300]], [['spazzacamino', -30, 275], ['spazzacamino', -14, 275]]], bark: 'm4.b2' },
    { k: 'use', at: 'boss', r: 5, dur: 1.6, label: 'take', d: 'm4.key', give: { rank: 'serra', lente: 1, valvola: 2 } },
    { k: 'door', id: 'chiuse_out' },
    { k: 'talk', who: 'marthe', d: 'm4.marthe' } ] },
  m5: { main: 1, next: 'm6', xp: 220, coins: 50, steps: [
    { k: 'talk', who: 'nour', d: 'm5.nour' },
    { k: 'hear', kind: 'serra', bark: 'm5.b1' },
    { k: 'hunt', kind: 'serra', n: 1, how: 'tuned', tip: 'tune', bark: 'm5.b2' },
    { k: 'talk', who: 'nour', d: 'm5.nour2' },
    { k: 'hunt', kind: 'barberia', n: 1, bark: 'm5.b3' },
    { k: 'talk', who: 'nour', d: 'm5.nour3', give: { key: 'campane', salvia: 4 } } ] },
  m6: { main: 1, next: 'm7', xp: 240, coins: 50, steps: [
    { k: 'door', id: 'campane', bark: 'm6.b1' },
    { k: 'use', at: 'valves', r: 2.2, dur: 1.6, label: 'valve', noise: 16, bark: 'm6.b2' },
    { k: 'use', at: [{ x: 62, y: 0, z: 288 }], r: 2.6, dur: 1.6, label: 'read', d: 'm6.names' },
    { k: 'door', id: 'campane_out' },
    { k: 'say', d: 'm6.out' } ] },
  m7: { main: 1, next: 'm8', xp: 180, coins: 30, steps: [
    { k: 'goto', at: { x: 0, y: 6.4, z: 144 }, r: 7, dy: 2, bark: 'm7.b1' },
    { k: 'talk', who: 'agathe', d: 'm7.agathe', give: { outfit: 'tetti' } } ] },
  m8: { main: 1, next: 'm9', xp: 300, coins: 70, steps: [
    { k: 'goto', at: 'belltop', r: 9, dy: 2, tip: 'bell', bark: 'm8.b1' },
    { k: 'boss', kind: 'bordone', at: { x: 0, y: 10, z: 194, yaw: N }, arena: { x0: -25, x1: 25, z0: 170, z1: 220 }, adds: [[['spazzacamino', -14, 184], ['spazzacamino', 14, 184]], [['lampionaia', -16, 200], ['lampionaia', 16, 200]]] },
    { k: 'use', at: 'boss', r: 5, dur: 1.6, label: 'take', d: 'm8.key', give: { rank: 'imperiale', lente: 2, canna: 2 } },
    { k: 'talk', who: 'agathe', d: 'm8.agathe' } ] },
  m9: { main: 1, next: 'm10', xp: 280, coins: 80, steps: [
    { k: 'talk', who: 'lin', d: 'm9.lin' },
    { k: 'hunt', kind: 'imperiale', n: 1, bark: 'm9.b1', tip: 'big' },
    { k: 'talk', who: 'vauquelin', d: 'm9.vauq', give: { key: 'organo' } } ] },
  m10: { main: 1, xp: 500, coins: 150, steps: [
    { k: 'door', id: 'organo', bark: 'm10.b1' },
    { k: 'boss', kind: 'organo', at: { x: 150, z: 309, yaw: N }, arena: { x0: 120, x1: 180, z0: 262, z1: 320 }, adds: [[['strillona', 134, 296], ['spazzacamino', 166, 292]], [['lampionaia', 134, 292], ['lampionaia', 166, 292]]] },
    { k: 'say', d: 'm10.after' },
    { k: 'ending' } ] },

  s1: { giver: 'zinc', after: 'm3', xp: 150, coins: 40, steps: [ { k: 'hunt', kind: 'lampionaia', n: 1, how: 'tuned', tip: 'tune' }, { k: 'talk', who: 'zinc', d: 's1.end', give: { valvola: 2, tisana: 2 } } ] },
  s2: { giver: 'nour', after: 'm5', xp: 130, coins: 35, steps: [ { k: 'gather', item: 'salvia', n: 10, bark: 's2.b' }, { k: 'talk', who: 'marthe', d: 's2.end', give: { vetro: 6, tisana: 3 } } ] },
  s3: { giver: 'bastien', after: 'm4', xp: 220, coins: 60, steps: [ { k: 'ride', tip: 'ride' }, { k: 'goto', at: { x: 100, y: 0, z: 52 }, r: 5, ride: 1, bark: 's3.b1' }, { k: 'goto', at: { x: 0, y: 0, z: 100 }, r: 6, ride: 1, bark: 's3.b2' }, { k: 'goto', at: { x: 150, y: 0, z: 146 }, r: 6, ride: 1, bark: 's3.b3' }, { k: 'talk', who: 'bastien', d: 's3.end', give: { canna: 2, valvola: 1 } } ] },
  s4: { giver: 'lin', after: 'm7', xp: 200, coins: 50, steps: [ { k: 'use', at: [{ x: 50.6, y: 0, z: 31 }, { x: 102, y: 0, z: 41.6 }, { x: 112, y: 0, z: 182.4 }, { x: 196, y: 0, z: 151.6 }], r: 2.6, dur: 1.8, label: 'listenAt', each: ['s4.1', 's4.2', 's4.3', 's4.4'] }, { k: 'talk', who: 'lin', d: 's4.end', give: { lente: 2, carta: 6 } } ] },
  s5: { giver: 'marthe', after: 'm6', xp: 200, coins: 60, steps: [ { k: 'break', kind: 'imperiale', part: 'caldaia', bark: 's5.b' }, { k: 'talk', who: 'marthe', d: 's5.end', give: { outfit: 'fonderia' } } ] },
};
export const MAIN = Object.keys(QUESTS).filter((q) => QUESTS[q].main), SIDE = Object.keys(QUESTS).filter((q) => !QUESTS[q].main);

/** Work pinned on the boards of the camps. how: clean (out of breath), burst, tuned, silent. */
export const CONTRACTS = {
  c1: { camp: 'canal', kind: 'lavandaia', n: 3, how: 'clean', coins: 45, xp: 90 }, c2: { camp: 'canal', kind: 'lampionaia', n: 2, how: 'silent', coins: 50, xp: 100 },
  c3: { camp: 'mercati', kind: 'strillona', n: 2, how: 'clean', coins: 50, xp: 100 }, c4: { camp: 'mercati', kind: 'barberia', n: 1, how: 'burst', coins: 70, xp: 130 },
  c5: { camp: 'butte', kind: 'spazzacamino', n: 3, how: 'any', coins: 60, xp: 110 }, c6: { camp: 'butte', kind: 'staffetta', n: 1, how: 'tuned', coins: 55, xp: 100 },
  c7: { camp: 'opera', kind: 'imperiale', n: 1, how: 'clean', coins: 120, xp: 200 }, c8: { camp: 'opera', kind: 'staffetta', n: 3, how: 'burst', coins: 75, xp: 130 },
};

/** Fifteen skills on three strings; each string is learnt from the bottom up. */
export const SKILLS = {
  ear: [['ear1', { listenT: 1.6, listenR: 1.35 }], ['ear2', { tuneSlack: 1.35 }], ['ear3', { focus: 1.6 }], ['ear4', { tamed: '+1' }], ['ear5', { open: 1.45 }]],
  hand: [['hand1', { loot: 1.35 }], ['hand2', { part: 1.18 }], ['hand3', { spray: 1.35 }], ['hand4', { rope: 1.6 }], ['hand5', { golden: '+1.6' }]],
  step: [['step1', { run: 1.1, climb: 1.45 }], ['step2', { dodges: '+1' }], ['step3', { quiet: 0.55, sneak: 1.35 }], ['step4', { hp: '+35' }], ['step5', { ride: 1.2, fall: '+4' }]],
};
export const UPGRADES = {
  cannetta: [{ cost: { valvola: 2, ottone: 8 }, stat: { part: 1.12 } }, { cost: { canna: 2, lente: 1, ottone: 14 }, stat: { part: 1.14 } }],
  mantice: [{ cost: { bombola: 1, gomma: 5 }, stat: { spray: 1.2 } }, { cost: { bombola: 2, valvola: 2, gomma: 8 }, stat: { spray: 1.25 } }],
  argano: [{ cost: { ferro: 10, legno: 4 }, stat: { rope: 1.4 } }, { cost: { ferro: 16, valvola: 3 }, stat: { rope: 1.4 } }],
  cappotto: [{ cost: { gomma: 6, seta: 2 }, stat: { armor: 0.88 } }, { cost: { seta: 5, setole: 6, gomma: 8 }, stat: { armor: 0.86 } }],
  bisaccia: [{ cost: { gomma: 4, legno: 4 }, stat: { bag: 1.3 } }, { cost: { legno: 8, seta: 3 }, stat: { bag: 1.3 } }],
};
/** pal: multiplies the coat and the scarf of the model. */
export const OUTFITS = {
  lavoro: { stat: {}, pal: [[1, 1, 1], [1, 1, 1]] },
  tetti: { stat: { quiet: 0.7, sneak: 1.15 }, pal: [[1.5, 0.62, 0.95], [0.5, 0.75, 1.6]] },
  fonderia: { stat: { armor: 0.82 }, pal: [[5.2, 0.95, 0.5], [0.45, 0.55, 0.7]] },
  soffieria: { stat: { focus: 1.35, golden: '+0.8' }, pal: [[9, 2.6, 2.1], [1.1, 0.35, 0.3]], price: 220 },
};
export const need = (lvl) => 100 + 60 * (lvl - 1);
export const ACCORD = 5; // kinds of machine tuned before the third ending opens
