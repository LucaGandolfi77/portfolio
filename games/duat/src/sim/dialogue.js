/* Dialogue trees from data/duat_world.json. A node has `text` (a string, or one per heart tier:
   { light, clouded, heavy }), an optional `speaker`, and `choices`. Choices and node entries can be
   gated with `if` conditions; their effects are returned for the game to apply. Pure logic. */
import { tier } from './heart.js';

/* cond: { flag, notFlag, item, notItem, tier, notTier, minAltars, boss, notBoss, secret, notSecret, amulet, equipped, at, ng, notNg } */
export function check(cond, ctx) {
  if (!cond) return true;
  const { state, secrets = {} } = ctx;
  if (cond.flag && !state.flags[cond.flag]) return false;
  if (cond.notFlag && state.flags[cond.notFlag]) return false;
  if (cond.item && !state.items.includes(cond.item)) return false;
  if (cond.notItem && state.items.includes(cond.notItem)) return false;
  if (cond.tier && tier(state.heart) !== cond.tier) return false;
  if (cond.notTier && tier(state.heart) === cond.notTier) return false;
  if (cond.minAltars && state.altars.length < cond.minAltars) return false;
  if (cond.boss && !state.bosses.includes(cond.boss)) return false;
  if (cond.notBoss && state.bosses.includes(cond.notBoss)) return false;
  if (cond.secret && !secrets[cond.secret]) return false;
  if (cond.notSecret && secrets[cond.notSecret]) return false;
  if (cond.amulet && !state.amulets.includes(cond.amulet)) return false;
  if (cond.equipped && !state.equipped.includes(cond.equipped)) return false;
  if (cond.at && ctx.at !== cond.at) return false;
  if (cond.ng && !(state.ng > 0)) return false;
  if (cond.notNg && state.ng > 0) return false;
  return true;
}

export function entryNode(npc, ctx) {
  for (const e of npc.entry || []) if (check(e.if, ctx)) return e.node;
  return Object.keys(npc.nodes)[0];
}

export function textOf(node, ctx) {
  if (typeof node.text === 'string') return node.text;
  const t = tier(ctx.state.heart);
  return node.text[t] ?? node.text.clouded ?? Object.values(node.text)[0];
}

export function choicesOf(node, ctx) {
  return (node.choices || []).filter(c => check(c.if, ctx));
}

/* Every node referenced by an entry or a choice must exist (used by the tests). */
export function brokenLinks(npcs) {
  const out = [];
  for (const [id, npc] of Object.entries(npcs)) {
    for (const e of npc.entry || []) if (!npc.nodes[e.node]) out.push(`${id}: entry -> ${e.node}`);
    for (const [nid, node] of Object.entries(npc.nodes)) {
      for (const c of node.choices || []) if (c.next && !npc.nodes[c.next]) out.push(`${id}.${nid} -> ${c.next}`);
      if (node.next && !npc.nodes[node.next]) out.push(`${id}.${nid} -> ${node.next}`);
    }
  }
  return out;
}
