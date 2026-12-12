/* Who the Tinkers are and what they say. Text lives in strings.js under npc.<id>.name and dlg.<id>.<line>; Dot "translates"
   their glyph speech. linesFor() is pure: it only needs the favour facts, so it is unit-tested. */
export const NPCS = {
  mabel: { favour: 'musicbox' }, rook: { favour: 'jukebox' }, pim: { favour: 'mural' },
  brim: { favour: null, lines: ['1', '2'] }, tuk: { favour: null, lines: ['1', '2'] }, oda: { favour: null, lines: ['1', '2'] },
  bolt: { favour: null, lines: ['1', '2', '3'] }, nix: { favour: null, lines: ['1', '2'] },
  luma: { favour: null, lines: ['1', '2'] }, fig: { favour: null, lines: ['1', '2'] }, pom: { favour: null, lines: ['1', '2'] },
  cosmo: { favour: null, lines: ['1', '2'] }, wren: { favour: null, lines: ['1', '2'] }, dune: { favour: null, lines: ['1', '2'] },
  bun: { favour: null, lines: ['1', '2'] }, crumb: { favour: null, lines: ['1', '2'] }, quill: { favour: null, lines: ['1', '2'] },
  ivy: { favour: null, lines: ['1', '2'] }, skiff: { favour: null, lines: ['1', '2'] }, reed: { favour: null, lines: ['1', '2'] },
};
export const FAVOURS = { musicbox: { npc: 'mabel', collar: 'violet' }, jukebox: { npc: 'rook', collar: 'mint' }, mural: { npc: 'pim', collar: 'gold' } };

/** facts: { stage: 'new'|'active'|'done', ready: boolean } for favour givers, ignored for the others. Returns dlg.* string keys. */
export function linesFor(npc, facts = {}) {
  const n = NPCS[npc]; if (!n) return [];
  if (!n.favour) return n.lines.map((l) => `dlg.${npc}.${l}`);
  const { stage = 'new', ready = false } = facts;
  if (stage === 'done') return [`dlg.${npc}.done`];
  if (ready) return stage === 'new' ? [`dlg.${npc}.hi`, `dlg.${npc}.thanks`] : [`dlg.${npc}.thanks`];
  return stage === 'new' ? [`dlg.${npc}.hi`, `dlg.${npc}.ask`] : [`dlg.${npc}.wait`];
}
/** Every string key the dialogue can use (for the parity test). */
export function allDialogueKeys() {
  const keys = [];
  for (const [id, n] of Object.entries(NPCS)) { keys.push(`npc.${id}.name`); if (n.favour) for (const l of ['hi', 'ask', 'wait', 'thanks', 'done']) keys.push(`dlg.${id}.${l}`); else for (const l of n.lines) keys.push(`dlg.${id}.${l}`); }
  return keys;
}
/** A glyph string for the "alien" speech shown before Dot's translation; stable per NPC and line. */
export function glyphs(npc, line = 0) {
  const set = '⟁⌬⏃⍙⎔⌘⏁⟟⌖⍜'; let h = 0; for (const c of `${npc}:${line}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let out = ''; for (let i = 0; i < 6; i++) { out += set[h % set.length]; h = (h * 1103515245 + 12345) >>> 0; } return out;
}
