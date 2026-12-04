/* Memory fragments: small pieces of the city's past. 12 exist in the finished game; the market holds the first four, the undercroft the next four, the tower the last four. Pure. */
export const MEMORIES = { mem1: { chapter: 'market' }, mem2: { chapter: 'market' }, mem3: { chapter: 'market' }, mem4: { chapter: 'market' },
  mem5: { chapter: 'undercroft' }, mem6: { chapter: 'undercroft' }, mem7: { chapter: 'undercroft' }, mem8: { chapter: 'undercroft' },
  mem9: { chapter: 'tower' }, mem10: { chapter: 'tower' }, mem11: { chapter: 'tower' }, mem12: { chapter: 'tower' } };
export function createJournal(saved = []) {
  const got = new Set(saved.filter((m) => MEMORIES[m]));
  return { get found() { return [...got]; }, has: (id) => got.has(id), get count() { return got.size; }, add(id) { if (!MEMORIES[id] || got.has(id)) return false; got.add(id); return true; }, total: () => Object.keys(MEMORIES).length };
}
