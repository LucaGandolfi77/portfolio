/* Miraggio Hotel — motore narrativo. Puro: lavora su un contesto `G` (vedi game.js). */
import { SD } from '../content/story-data.js';
import { CHAPTERS } from '../content/chapters.js';

export function chapterOf(s) { return CHAPTERS[Math.min(CHAPTERS.length, s.story.chapter) - 1]; }

export function formatText(G, str, bot) {
  if (!str) return '';
  const name = bot && G.guestName ? G.guestName(bot) : '';
  return String(str).replace(/\{nick\}/g, G.state.nick || 'Ospite').replace(/\{bot\}/g, name);
}

export function checkConds(G, conds) {
  if (!conds || !conds.length) return true;
  const s = G.state;
  const st = s.story;
  for (const raw of conds) {
    const c = String(raw);
    let ok = true;
    if (c.startsWith('!flag.')) ok = !st.flags[c.slice(6)];
    else if (c.startsWith('flag.')) ok = !!st.flags[c.slice(5)];
    else if (c.startsWith('hearts.') || c.startsWith('lvl.')) {
      const m = c.match(/^(?:hearts|lvl)\.([^>=]+)>=(\d+)$/);
      ok = !m || (s.guests[m[1]] ? s.guests[m[1]].hearts : 0) >= Number(m[2]);
    } else if (c.startsWith('chapter>=')) ok = st.chapter >= Number(c.slice(9)) || !!st.ending;
    else if (c.startsWith('tod=')) ok = c.slice(4).split('|').includes(G.phaseName());
    else if (c.startsWith('room=')) ok = c.slice(5).split('|').includes(s.room);
    else if (c.startsWith('weather=')) ok = c.slice(8).split('|').includes('sun');
    else if (c.startsWith('season=')) ok = c.slice(7).split('|').includes(G.season());
    else if (c === '!ending') ok = !st.ending;
    else if (c.startsWith('ending=')) ok = st.ending === c.slice(7);
    else if (c.startsWith('choice.')) { const [k, v] = c.slice(7).split('='); ok = String(st.choices[k]) === v; }
    else if (c.startsWith('seen.')) ok = !!st.seen[c.slice(5)];
    else if (c.startsWith('n.')) { const m = c.match(/^n\.([^>=]+)>=(\d+)$/); ok = !m || (st.counters[m[1]] || 0) >= Number(m[2]); }
    else if (c.startsWith('wish.')) ok = !!(s.wishes[c.slice(5)] && s.wishes[c.slice(5)].state === 'done');
    else if (c.startsWith('change.')) ok = !!s.changes[c.slice(7)];
    else if (c.startsWith('bot.')) ok = G.roomGuests().includes(c.slice(4));
    if (!ok) return false;
  }
  return true;
}

export function applyFx(G, fx, bot) {
  if (!fx || typeof fx !== 'object') return null;
  const st = G.state.story;
  if (fx.aff && bot) G.addPoints(bot, fx.aff);
  if (fx.coins) G.addCoins(fx.coins, 'storia');
  if (fx.set) st.flags[fx.set] = true;
  if (fx.unset) delete st.flags[fx.unset];
  if (fx.inc) st.counters[fx.inc] = (st.counters[fx.inc] || 0) + 1;
  if (fx.choice && typeof fx.choice === 'object') Object.assign(st.choices, fx.choice);
  if (fx.diary) G.diary(formatText(G, fx.diary, bot));
  if (fx.toast) G.toast(formatText(G, fx.toast, bot));
  if (fx.ending) G.setEnding(fx.ending);
  if (fx.mem && bot) G.remember(bot, fx.mem);
  if (fx.wish) G.activateWish(fx.wish);
  if (fx.change) G.applyChange(fx.change);
  return fx.chain || null;
}

/* Cursore di una scena: il UI chiede current(), poi next() o choose(i). */
export class SceneRunner {
  constructor(G, sceneId, bot, onEnd) {
    this.G = G;
    this.bot = bot;
    this.onEnd = onEnd;
    this.queue = [];
    this.choiceCount = 0;
    this.done = false;
    this.load(sceneId);
  }

  load(sceneId) {
    const sc = SD.scenes[sceneId];
    this.sceneId = sceneId;
    this.choiceCount = 0;
    if (!sc) { this.finish(); return; }
    this.G.state.story.seen[sceneId] = true;
    this.scene = sc;
    this.nodeId = sc.start;
    this.settle();
  }

  /* salta i nodi condizionati falsi e applica i nodi fx */
  settle() {
    let guard = 0;
    while (this.nodeId && guard++ < 500) {
      const nd = this.scene.nodes[this.nodeId];
      if (!nd) { this.nodeId = null; break; }
      if (nd.if && !checkConds(this.G, nd.if)) { this.nodeId = nd.ch ? null : (nd.next || null); if (nd.ch) this.nodeId = this.afterChoice(nd); continue; }
      if (nd.fx && !nd.ch && nd.s === undefined) {
        const chain = applyFx(this.G, nd.fx, this.bot);
        if (chain) { this.load(chain); return; }
        this.nodeId = nd.next || null;
        continue;
      }
      break;
    }
    if (!this.nodeId) this.finish();
  }

  afterChoice(nd) {
    const c = nd.ch && nd.ch.find((x) => x.go);
    return c ? c.go : null;
  }

  current() {
    if (this.done || !this.nodeId) return null;
    const nd = this.scene.nodes[this.nodeId];
    if (nd.ch) {
      const choices = nd.ch.map((c, i) => ({ i, text: formatText(this.G, c.t, this.bot), ok: !c.if || checkConds(this.G, c.if) })).filter((c) => c.ok);
      return { kind: 'choice', choices, bot: this.bot };
    }
    if (nd.s === 'card') return { kind: 'card', text: nd.t, e: nd.e };
    return { kind: 'line', speaker: nd.s === '_' ? null : (nd.s === 'p' ? 'player' : nd.s), text: formatText(this.G, nd.t, nd.s && nd.s !== '_' && nd.s !== 'p' ? nd.s : this.bot), e: nd.e };
  }

  next() {
    if (this.done || !this.nodeId) return;
    const nd = this.scene.nodes[this.nodeId];
    if (nd.ch) return;
    if (nd.fx) {
      const chain = applyFx(this.G, nd.fx, this.bot);
      if (chain) { this.load(chain); return; }
    }
    this.nodeId = nd.end ? null : (nd.next || null);
    this.settle();
  }

  choose(i) {
    if (this.done || !this.nodeId) return;
    const nd = this.scene.nodes[this.nodeId];
    if (!nd.ch || !nd.ch[i]) return;
    const c = nd.ch[i];
    const key = this.sceneId + '.' + this.choiceCount++;
    this.G.state.story.choices[key] = i;
    if (this.bot) this.G.remember(this.bot, 'choice:' + key + ':' + i);
    if (c.fx) {
      const chain = applyFx(this.G, c.fx, this.bot);
      if (chain) { this.load(chain); return; }
    }
    this.nodeId = c.end ? null : (c.go || null);
    this.settle();
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.nodeId = null;
    if (this.onEnd) this.onEnd(this.sceneId);
  }
}

/* ---------- capitoli ---------- */
export function isGoalDone(G, goal) {
  const s = G.state;
  const st = s.story;
  switch (goal.kind) {
    case 'flag': return !!st.flags[goal.flag];
    case 'flags': return Object.keys(st.flags).filter((k) => k.startsWith(goal.prefix) && st.flags[k]).length >= (goal.n || 1);
    case 'rooms': return (goal.list || []).filter((r) => s.visited[r]).length >= (goal.n || 1);
    case 'room': return !!st.flags['_goal_' + goal.id] || (s.room === goal.room && (!goal.tod || goal.tod.includes(G.phaseName())) && (st.flags['_goal_' + goal.id] = true));
    case 'emote': return (st.counters['emote_' + goal.emote + '_' + (goal.near || 'any')] || 0) >= (goal.n || 1);
    case 'swim': return (st.counters['swim_' + (goal.near || 'any')] || 0) >= 1;
    case 'minigame': return (st.counters['game_' + (goal.game || 'any')] || 0) >= (goal.n || 1);
    case 'wish': return !!(s.wishes[goal.wish] && s.wishes[goal.wish].state === 'done');
    case 'ending': return !!st.ending;
    default: return false;
  }
}

export function chapterProgress(G) {
  const ch = chapterOf(G.state);
  const goals = ch.goals.map((g) => ({ ...g, done: isGoalDone(G, g) }));
  return { ch, goals, next: goals.find((g) => !g.done) || null };
}

/* Scena di capitolo pronta per questo ospite: { scene } | { wait } | null */
export function beatFor(G, bot) {
  const s = G.state;
  if (s.story.ending) return null;
  const ch = chapterOf(s);
  let wait = null;
  for (const b of ch.beats) {
    if (b.bot !== bot || s.story.seen[b.scene]) continue;
    const ready = b.needs.every((id) => { const g = ch.goals.find((x) => x.id === id); return g && isGoalDone(G, g); });
    if (ready && checkConds(G, b.cond)) {
      if (b.scene === 'c8_lola') return { scene: b.scene };
      return { scene: b.scene };
    }
    if (b.wait && !wait) wait = b.wait;
  }
  return wait ? { wait } : null;
}
