/* "Cosy nights": the two gentle chapters after the finale. No chasing, no falling: three small jobs per place (carry a thing to
   where it belongs), then the way on opens. Pure data and helpers; story.js plays them, main.js shows them.
   A task: pick up `item` (a pickup node with the same id), then use the spot `id` (an interact node, what: 'task').
   Visual hooks in the level GLB: nodes with extras.for = on_<id> (shown once done) and off_<id> (hidden once done). */
export const TASKS = {
  garden: [{ id: 'water', item: 'can' }, { id: 'lamp', item: 'lamp' }, { id: 'yarn', item: 'yarn' }],
  cafe: [{ id: 'milk', item: 'milk' }, { id: 'blanket', item: 'blanket' }, { id: 'log', item: 'log' }],
  // v1.6 "Quiet mornings": three more gentle places, played after the cosy nights
  bakery: [{ id: 'dough', item: 'flour' }, { id: 'bake', item: 'tray' }, { id: 'serve', item: 'loaf' }],
  library: [{ id: 'shelve', item: 'book' }, { id: 'glow', item: 'candle' }, { id: 'brew', item: 'cup' }],
  canal: [{ id: 'float', item: 'boat' }, { id: 'span', item: 'plank' }, { id: 'duck', item: 'crumbs' }],
};
export const EPILOGUE = ['garden', 'cafe'];            // the cosy nights, in play order
export const MORNING = ['bakery', 'library', 'canal'];  // the quiet mornings, in play order
export const NEXT = { garden: 'cafe', bakery: 'library', library: 'canal' };
export const COLLAR_OF = { garden: 'daisy', cafe: 'moon', bakery: 'crust', library: 'ink', canal: 'ripple' };
export const ITEMS = ['can', 'lamp', 'yarn', 'milk', 'blanket', 'log', 'flour', 'tray', 'loaf', 'book', 'candle', 'cup', 'boat', 'plank', 'crumbs'];
/** Which series a chapter belongs to: 'night', 'morning' or null. */
export const seriesOf = (chapter) => (EPILOGUE.includes(chapter) ? 'night' : MORNING.includes(chapter) ? 'morning' : null);
/** The flag that says this chapter's door is open (the garden keeps its old name so old saves still work). */
export const openFlag = (chapter) => (chapter === 'garden' ? 'gardenOpen' : `${chapter}Open`);

export const isEpilogue = (chapter) => chapter in TASKS;
export const taskFlag = (id) => 'task_' + id;
export const tasksDone = (chapter, flags = {}) => (TASKS[chapter] || []).every((k) => flags[taskFlag(k.id)]);
export const taskCount = (chapter, flags = {}) => (TASKS[chapter] || []).filter((k) => flags[taskFlag(k.id)]).length;
/** The next undone task (first in order), or null. */
export const nextTask = (chapter, flags = {}) => (TASKS[chapter] || []).find((k) => !flags[taskFlag(k.id)]) || null;
/** The standing hint key: hint.<chapter>.<task>.0 (find the thing) / .1 (bring it), then hint.<chapter>.go (garden) or .dream (cafe). */
export function hintFor(chapter, flags, hasItem) {
  const k = nextTask(chapter, flags);
  if (k) return `hint.${chapter}.${k.id}.${hasItem(k.item) ? 1 : 0}`;
  return NEXT[chapter] ? `hint.${chapter}.go` : `hint.${chapter}.dream`;
}
/** Every string key the epilogue can use (for the parity test). */
export function allEpilogueKeys() {
  const keys = [];
  for (const [ch, list] of Object.entries(TASKS)) {
    keys.push(`ch.${ch}`, `ch.${ch}.sub`);
    for (const k of list) keys.push(`task.${k.id}.label`, `task.${k.id}.need`, `task.${k.id}.ok`, `task.${k.id}.done`, `item.${k.item}.got`, `hint.${ch}.${k.id}.0`, `hint.${ch}.${k.id}.1`);
  }
  return keys;
}
