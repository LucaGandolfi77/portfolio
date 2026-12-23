/* Miraggio Hotel — giocatore automatico (solo test e ?dev). Gioca la storia con le stesse azioni del
   giocatore: parlare, sedersi, nuotare, minigiochi, regali, oggetti. Sceglie sempre la risposta `pick`. */
import { chapterOf, isGoalDone, beatFor } from './story.js';
import { WISHES } from '../content/wishes.js';
import { GUEST_ORDER, GUESTS } from '../content/guests.js';
import { ROOMS } from '../content/rooms.js';
import { GIFTS } from '../content/items.js';

export function runScene(runner, pick = 0, log) {
  let guard = 0;
  while (runner && !runner.done && guard++ < 400) {
    const cur = runner.current();
    if (!cur) break;
    if (cur.kind === 'choice') { const k = typeof pick === 'function' ? pick(cur) : pick; runner.choose(cur.choices[Math.min(k, cur.choices.length - 1)].i); }
    else { if (log && cur.kind === 'line') log.push(cur.text); runner.next(); }
  }
}

function drainPending(G, pick, log) {
  let p;
  let guard = 0;
  while ((p = G.takePending()) && guard++ < 20) {
    if (p.scene) runScene(G.startScene(p.scene, null), pick, log);
    else if (p.wish) runScene(G.finishWish(p.wish), pick, log);
  }
}

function goTo(G, room) {
  if (G.state.room !== room) G.enterRoom(room);
}
function standNear(G, id) {
  const p = G.guestPlace(id);
  goTo(G, p.room);
  G.setPlayerTile(p.c + 1, p.r);
}
function toPhase(G, phases) {
  let guard = 0;
  while (!phases.includes(G.phaseName()) && guard++ < 8) G.advancePhase();
}
function nextDay(G, env) {
  env.day++;
  if (G._nextDay) G._nextDay();
  G.advancePhase(); G.advancePhase(); G.advancePhase(); G.advancePhase();
}

function talkAll(G, pick, log) {
  let any = false;
  for (const id of GUEST_ORDER) {
    const b = beatFor(G, id);
    const ready = G.state.wishes && WISHES.find((w) => w.who === id && G.state.wishes[w.id] && G.state.wishes[w.id].state === 'ready');
    if ((b && b.scene) || ready || G.askableWish(id)) {
      standNear(G, id);
      const r = G.talk(id);
      if (r.runner) { runScene(r.runner, pick, log); any = true; }
      drainPending(G, pick, log);
    }
  }
  return any;
}

function ensureCoins(G, n) {
  // gioca finché non ha abbastanza monete (come farebbe un giocatore)
  let guard = 0;
  while (G.state.coins < n && guard++ < 40) G.gameResult('gabbiani', 30);
}

function doStep(G, w, step, env, pick, log) {
  switch (step.kind) {
    case 'sit': standNear(G, step.near); G.setPlayerTile(...[G.guestPlace(step.near).c, G.guestPlace(step.near).r + 1]); G.sit(); break;
    case 'game': G.gameResult(step.game, step.game === 'memoria' ? 1 : step.score, { stars: step.game === 'memoria' ? Math.max(1, step.score) : 0 }); break;
    case 'emote': if (step.tod) toPhase(G, step.tod); standNear(G, step.near); G.emote(step.emote); break;
    case 'swim': if (step.tod) toPhase(G, step.tod); goTo(G, step.room); G.swim(); break;
    case 'tap': goTo(G, step.room); ROOMS[step.room].props.forEach((p, i) => { if (p.id === step.prop) G.tapProp(step.room, i); }); break;
    case 'collect':
      for (const it of step.items) {
        if (G.state.collected[it.id]) continue;
        if (it.tod) toPhase(G, it.tod);
        goTo(G, it.room);
        G.collect(it.id);
      }
      break;
    case 'gift': {
      const price = GIFTS.find((g) => g.id === step.item).cost;
      ensureCoins(G, price);
      G.buy('gift', step.item);
      standNear(G, step.who);
      const r = G.gift(step.who, step.item);
      if (!r.ok && r.reason === 'today') { nextDay(G, env); G.gift(step.who, step.item); }
      break;
    }
    case 'visit': for (let i = 0; i < step.days; i++) { toPhase(G, step.tod); G.enterRoom(step.room === 'atrio' ? 'bar' : 'atrio'); G.enterRoom(step.room); nextDay(G, env); } break;
    case 'hearts': befriend(G, env, step.n, step.count); break;
    default: break;
  }
  drainPending(G, pick, log);
}

/* più giorni di chiacchiere e regali amati */
function befriend(G, env, n, count) {
  let guard = 0;
  const enough = () => GUEST_ORDER.filter((id) => G.state.guests[id].hearts >= n).length >= count;
  while (!enough() && guard++ < 40) {
    for (const id of GUEST_ORDER) {
      const love = GUESTS[id].likes.love.find((g) => G.canBuy('gift', g).reason !== 'locked');
      standNear(G, id);
      G.talk(id);
      if (love) { ensureCoins(G, 30); if (G.buy('gift', love).ok || G.state.gifts[love]) G.gift(id, love); }
    }
    nextDay(G, env);
  }
}

function doGoal(G, goal, env, pick, log) {
  switch (goal.kind) {
    case 'rooms': for (const r of goal.list) if (G.roomOpen(r)) goTo(G, r); goTo(G, 'atrio'); break;
    case 'room': toPhase(G, goal.tod || [G.phaseName()]); goTo(G, goal.room); G.checkGoalsAndWishes(); break;
    case 'emote': standNear(G, goal.near); G.emote(goal.emote); break;
    case 'swim': {
      toPhase(G, ['mattina']);
      standNear(G, goal.near);
      G.swim();
      break;
    }
    case 'minigame': G.gameResult(goal.game, 20); break;
    case 'wish': {
      const w = WISHES.find((x) => x.id === goal.wish);
      const ws = G.state.wishes[w.id];
      if (!ws) { talkAll(G, pick, log); break; }
      if (ws.state === 'active') {
        const i = ws.steps.findIndex((x) => !x);
        if (i >= 0) doStep(G, w, w.steps[i], env, pick, log);
      }
      break;
    }
    default: break;
  }
}

/* Gioca fino al finale. Ritorna un riassunto. opts.post = true esaudisce anche i desideri del dopo-finale. */
export function playToEnd(G, opts = {}) {
  const ending = opts.ending || 0;
  const base = opts.pick || 0;
  const pick = (cur) => (cur.choices.some((c) => /Finale:/.test(c.text)) ? ending : base);
  const log = opts.log || null;
  const env = { day: 0 };
  const steps = [];
  drainPending(G, pick, log);
  if (!G.state.story.seen.c1_intro) runScene(G.startScene('c1_intro', null), pick, log);
  let guard = 0;
  while (!G.state.story.ending && guard++ < 400) {
    drainPending(G, pick, log);
    const ch = chapterOf(G.state);
    steps.push(ch.id);
    if (talkAll(G, pick, log)) continue;
    const goal = ch.goals.find((g) => !isGoalDone(G, g));
    if (G.state.story.resting) { nextDay(G, env); G.checkGoalsAndWishes(); continue; }
    if (!goal) { G.checkGoalsAndWishes(); continue; }
    if (goal.kind === 'ending') {
      standNear(G, 'lola');
      const r = G.talk('lola');
      if (r.runner) runScene(r.runner, ending, log);
      continue;
    }
    if (goal.kind === 'flag' || goal.kind === 'flags') { talkAll(G, pick, log); if (!talkAll(G, pick, log)) G.advancePhase(); continue; }
    doGoal(G, goal, env, pick, log);
  }
  drainPending(G, pick, log);
  if (opts.post && G.state.story.ending) {
    let g2 = 0;
    while (g2++ < 200) {
      talkAll(G, pick, log);
      const act = WISHES.find((w) => G.state.wishes[w.id] && G.state.wishes[w.id].state === 'active');
      if (!act) {
        const ask = GUEST_ORDER.find((id) => G.askableWish(id));
        if (!ask) break;
        continue;
      }
      const ws = G.state.wishes[act.id];
      const i = ws.steps.findIndex((x) => !x);
      if (i < 0) { G.checkGoalsAndWishes(); talkAll(G, pick, log); continue; }
      doStep(G, act, act.steps[i], env, pick, log);
    }
  }
  return { ending: G.state.story.ending, iterations: guard, chapters: [...new Set(steps)], days: env.day };
}
