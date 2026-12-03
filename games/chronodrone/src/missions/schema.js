/* The shape of a mission. validate() returns a list of problems (empty when fine). */
export const OBJECTIVES = {
  reach: ['at', 'radius'],          // be inside the sphere (optionally for `hold` seconds)
  land: ['at', 'radius'],           // rest on the floor, upright and nearly still
  gates: ['list'],                  // fly through these gates in this order
  collect: ['items'],               // touch every point, any order
  trick: ['kind', 'count'],         // full rotations: 'roll' or 'flip'
  follow: ['actor', 'radius', 'hold'], // stay near a moving actor for `hold` seconds in total
  race: ['course', 'laps'],
  echo: ['course', 'laps'],         // race against your own earlier laps without touching them
  score: ['target'],                // freestyle points
  frame: ['actor', 'seconds'],      // keep an actor framed
  deliver: ['from', 'to', 'mass'],
  canopy: ['actor', 'radius'],      // be near a jumper when the canopy is open
  ball: ['ball', 'hoop', 'goals'],
  paradox: ['hoops']                // hoops that exist in the past or the future
};
export const MODES_ALLOWED = ['assist', 'angle', 'horizon', 'acro'];

const text = t => t && typeof t.en === 'string' && typeof t.it === 'string';

export function validate(m) {
  const out = [];
  const need = (ok, what) => { if (!ok) out.push(`${m.id}: ${what}`); };
  need(/^[a-z]+-\d\d$/.test(m.id), 'id');
  need(text(m.title) && text(m.brief), 'title and brief in en and it');
  need(MODES_ALLOWED.includes(m.mode), 'mode');
  need(m.timeLimit > 0, 'timeLimit');
  need(m.par > 0 && m.par < m.timeLimit, 'par below the time limit');
  need(m.fp > 0, 'fp');
  need(Array.isArray(m.requires), 'requires');
  need(m.objectives?.length > 0, 'objectives');
  for (const o of m.objectives ?? []) {
    const fields = OBJECTIVES[o.type];
    need(fields, `unknown objective ${o.type}`);
    for (const f of fields ?? []) need(o[f] !== undefined, `${o.type}.${f}`);
  }
  return out;
}
