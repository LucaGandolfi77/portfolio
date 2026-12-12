/* The naturalist's notebook. Pure: which animals are in a photograph, and how a sighting is written down.
   Seven things can be found; each page of the notebook has a line from a classic (all public domain). */
export const SPECIES = ['sparrow', 'frog', 'kitten', 'duckling', 'dot', 'firefly', 'rainbow'];
/** The works behind the notebook's lines, with the year of first publication (a test keeps them all well in the public domain). */
export const SOURCES = { sparrow: { who: 'Catullus', year: -54 }, frog: { who: 'Basho', year: 1686 }, kitten: { who: 'Carroll', year: 1871 }, duckling: { who: 'Andersen', year: 1843 }, dot: { who: 'Capek', year: 1920 }, firefly: { who: 'Dante', year: 1320 }, rainbow: { who: 'Wordsworth', year: 1807 } };

/**
 * Which of the subjects are inside the picture.
 * subjects: [{ id, x, y, z }]; project(x, y, z) -> { nx, ny, depth, dist } | null (null when behind the camera).
 * A subject counts when it is inside the middle of the frame, not too close and not too far.
 */
export function inFrame(subjects, project, { margin = 0.85, near = 0.4, far = 11 } = {}) {
  const seen = new Set();
  for (const s of subjects || []) {
    if (!SPECIES.includes(s.id)) continue;
    const p = project(s.x, s.y, s.z); if (!p) continue;
    if (Math.abs(p.nx) <= margin && Math.abs(p.ny) <= margin && p.dist >= near && p.dist <= far) seen.add(s.id);
  }
  return [...seen];
}

/** Writes sightings into a notebook ({ id: { n, first } }); returns the ids that are new. Never mutates its input. */
export function record(book, ids, date = '') {
  const out = { ...(book || {}) }, fresh = [];
  for (const id of ids || []) {
    if (!SPECIES.includes(id)) continue;
    const cur = out[id];
    if (cur) out[id] = { n: cur.n + 1, first: cur.first }; else { out[id] = { n: 1, first: String(date).slice(0, 10) }; fresh.push(id); }
  }
  return { book: out, fresh };
}
/** Keeps only known species with sane numbers (for saves from elsewhere). */
export function cleanBook(book) {
  const out = {};
  for (const id of SPECIES) { const v = book && book[id]; if (v && Number.isFinite(v.n) && v.n >= 1) out[id] = { n: Math.min(9999, Math.floor(v.n)), first: typeof v.first === 'string' ? v.first.slice(0, 10) : '' }; }
  return out;
}
export const foundCount = (book) => Object.keys(cleanBook(book)).length;
