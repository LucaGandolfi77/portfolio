/* Chapter and quest state machine for chapters 1-2. Pure: act()/trigger() return events for the UI/world to play.
   chapter: 'rooftop' -> 'alley' -> 'market' (arrives in the next milestone, for now a "to be continued" card). */
import { createInventory } from './inventory.js';
import { createWardrobe } from './collars.js';
import { createJournal } from './memories.js';
import { NPCS, FAVOURS, linesFor } from './dialogue.js';
import { STATS, profileOf, evaluate } from './achievements.js';
import { record, cleanBook } from './naturalist.js';
import { TASKS, NEXT, COLLAR_OF, isEpilogue, taskFlag, tasksDone, hintFor, openFlag } from './epilogue.js';
import { heartsOf, bestFriends, BEST_FRIENDS_FOR_COLLAR } from './purr.js';
import { confKey } from './dreams.js';

export function createStory(saved = {}) {
  const S = { chapter: saved.chapter || 'rooftop', flags: { ...(saved.flags || {}) }, inv: createInventory(saved.items || []), knocked: new Set(saved.knocked || []), picked: new Set(saved.picked || []),
    favours: { musicbox: 'new', jukebox: 'new', mural: 'new', ...(saved.favours || {}) }, wardrobe: createWardrobe({ collars: saved.collars, equipped: saved.equipped }), journal: createJournal(saved.memories), stats: { ...STATS, ...(saved.stats || {}) }, unlocks: [...(saved.unlocks || [])] };
  S.dreams = new Set(saved.dreams || []); S.conf = new Set(saved.conf || []); S.confNow = null;   // dreams read, and friends who shared a confidence
  S.nb = cleanBook(saved.nb);                                 // the naturalist's notebook: animals photographed
  S.friends = { ...(saved.friends || {}) };                   // seconds of purring beside each Tinker (hearts follow from it)
  const f = S.flags; S.chase = null;                      // 'chase1' | 'chase2' while the mites hunt (not saved: a reload restarts from the checkpoint)
  const say = (key) => ({ type: 'say', key });
  /** Counts something (meows, naps, caught, ...) for the achievements. */
  S.bump = (stat) => { S.stats[stat] = (S.stats[stat] || 0) + 1; };
  /** Newly earned achievements as events (call it now and then; it is cheap). */
  S.check = () => { const p = profileOf(S.snapshot(), S.unlocks); const fresh = evaluate(p); S.unlocks = p.unlocks; return fresh.map((id) => ({ type: 'achievement', id })); };

  const favOf = (npc) => NPCS[npc]?.favour || null;
  const ready = (fav) => (fav === 'musicbox' ? S.inv.has('musicbox') : fav === 'jukebox' ? !!f.jukeOn : fav === 'mural' ? !!f.muralDone : false);
  /** The lines an NPC says now (string keys). */
  /** A friend with three hearts shares one more thought, once (favour givers only after their favour is done). */
  const confides = (npc) => { const fav = favOf(npc); return heartsOf(S.friends[npc]) >= 3 && !S.conf.has(npc) && (!fav || S.favours[fav] === 'done'); };
  S.talkLines = (npc) => { const fav = favOf(npc), l = linesFor(npc, fav ? { stage: S.favours[fav], ready: ready(fav) } : {}); S.confNow = null; if (l.length && confides(npc)) { l.push(confKey(npc)); S.confNow = npc; } return l; };
  /** Pip has read the dream `id` (true the first time). */
  S.dreamed = (id) => { if (S.dreams.has(id)) return false; S.dreams.add(id); return true; };
  const grant = (id, ev) => { if (S.wardrobe.grant(id)) { ev.push({ type: 'collar', id }); ev.push(say(`collar.${id}.got`)); } };

  /** Pip purred for dt seconds beside `near` (a Tinker id or null). Returns events: a new heart, and the heart collar for three best friends. */
  S.purred = (dt, near) => {
    const ev = []; S.stats.purr = (S.stats.purr || 0) + dt;
    if (!near) return ev;
    const before = heartsOf(S.friends[near]); S.friends[near] = (S.friends[near] || 0) + dt; const now = heartsOf(S.friends[near]);
    if (now > before) { ev.push({ type: 'heart', id: near, n: now }); if (now === 3 && bestFriends(S.friends) >= BEST_FRIENDS_FOR_COLLAR) grant('heart', ev); }
    return ev;
  };
  /** Is this interaction available now? (The prompt only shows when it is.) */
  S.allowed = (kind, id) => {
    if (kind === 'task') return !f[taskFlag(id)];                       // a finished job stops offering itself
    if (kind === 'pick') return S.chapter === 'alley' || S.chapter === 'market' || isEpilogue(S.chapter);
    return true;
  };
  /** Perform the interaction; returns a list of events. */
  S.act = (kind, id) => {
    const ev = [];
    if (kind === 'talk') {
      const fav = favOf(id); ev.push({ type: 'talk', id }); if (id === 'bolt') f.metBolt = true;
      if (S.confNow === id && !S.conf.has(id)) { S.conf.add(id); S.confNow = null; ev.push({ type: 'confided', id }); }
      if (fav && S.favours[fav] !== 'done') {
        if (ready(fav)) { if (fav === 'musicbox') S.inv.remove('musicbox'); S.favours[fav] = 'done'; ev.push({ type: 'favourDone', id: fav }); grant(FAVOURS[fav].collar, ev); }
        else if (S.favours[fav] === 'new') { S.favours[fav] = 'active'; ev.push({ type: 'favourStart', id: fav }); }
      }
    } else if (kind === 'task') {
      const task = (TASKS[S.chapter] || []).find((k) => k.id === id);
      if (!task) return ev;
      if (f[taskFlag(id)]) ev.push(say(`task.${id}.done`));
      else if (!S.inv.has(task.item)) ev.push(say(`task.${id}.need`));
      else {
        S.inv.remove(task.item); f[taskFlag(id)] = true; S.bump('chores'); ev.push({ type: 'taskDone', id }); ev.push(say(`task.${id}.ok`));
        if (tasksDone(S.chapter, f)) {
          ev.push({ type: 'tasksAll', chapter: S.chapter }); grant(COLLAR_OF[S.chapter], ev);
          if (NEXT[S.chapter]) { ev.push({ type: 'openDoor', id: 'gate' }); f[openFlag(S.chapter)] = true; }
          ev.push(say(`${S.chapter}.all`));
        }
      }
    } else if (kind === 'dream') {
      if (!tasksDone(S.chapter, f)) ev.push(say('cafe.notYet')); else { if (S.chapter === 'cafe') f.dreamed = true; else f.morning = true; ev.push({ type: 'epilogueEnd', chapter: S.chapter }); }
    } else if (kind === 'breaker') {
      if (f.breaker) ev.push(say('breaker.done')); else { f.breaker = true; ev.push({ type: 'breaker' }); ev.push(say('breaker.on')); }
    } else if (kind === 'hatch') {
      if (!f.breaker) ev.push(say('hatch.needPower')); else { f.hatchOpen = true; ev.push({ type: 'finale' }); }
    } else if (kind === 'valve') {
      if (f.valve1) ev.push(say('valve.done')); else { f.valve1 = true; S.chase = null; ev.push({ type: 'closeGate', id: 'gate1' }); ev.push({ type: 'chaseEnd', id: 'chase1' }); ev.push(say('valve.closed')); }
    } else if (kind === 'memory') {
      if (S.journal.add(id)) { ev.push({ type: 'memory', id }); ev.push(say('say.memory')); if (S.journal.count >= 4) grant('star', ev); }
    } else if (kind === 'paint') {
      if (f.muralDone) ev.push(say('mural.done')); else if (S.inv.has('paint')) { S.inv.remove('paint'); f.muralDone = true; ev.push({ type: 'muralDone' }); ev.push(say('mural.painted')); } else ev.push(say('mural.needPaint'));
    } else if (kind === 'shop') {
      if (S.wardrobe.has('rose')) ev.push(say('shop.have')); else if (S.journal.count < 3) ev.push(say('shop.need')); else { grant('rose', ev); ev.push(say('shop.bought')); }
    } else if (kind === 'knock') { S.bump('knocks'); S.knocked.add(id); f.knocked = (f.knocked || 0) + 1; ev.push({ type: 'knock', id }); ev.push(say(f.knocked === 1 ? 'say.knock1' : 'say.knock2')); }
    else if (kind === 'scratch') { f.scratched = true; ev.push({ type: 'scratch', id }); ev.push(say('say.scratch')); }
    else if (kind === 'nap') { f.napped = true; S.bump('naps'); ev.push({ type: 'nap', id }); ev.push({ type: 'checkpoint', id }); ev.push(say('say.nap')); }
    else if (kind === 'wake') {
      if (f.dotAwake) ev.push(say('dot.again'));
      else { f.dotAwake = true; ev.push({ type: 'wake' }); ev.push(say('dot.hello')); }
    } else if (kind === 'pick') {
      if (!f.dotAwake && !isEpilogue(S.chapter)) ev.push(say('dot.needDot'));
      else if (S.inv.add(id)) { S.picked.add(id); ev.push({ type: 'pick', id }); ev.push(say(id === 'fuse' ? 'dot.gotFuse' : `item.${id}.got`)); }
    } else if (kind === 'use' && id === 'jukebox') {
      if (f.jukeOn) ev.push(say('jukebox.playing')); else if (S.inv.has('cable')) { S.inv.remove('cable'); f.jukeOn = true; ev.push({ type: 'jukeOn' }); ev.push(say('jukebox.on')); } else ev.push(say('jukebox.needCable'));
    } else if (kind === 'use') {
      if (f.powered) ev.push(say('dot.alreadyPowered'));
      else if (S.inv.has('fuse')) { S.inv.remove('fuse'); f.powered = true; ev.push({ type: 'powered' }); ev.push(say('dot.powered')); }
      else ev.push(say(f.dotAwake ? 'dot.needFuse' : 'dot.needDot'));
    } else if (kind === 'door') {
      if (f.gateOpen) ev.push(say('say.gateOpen'));
      else if (f.powered) { f.gateOpen = true; ev.push({ type: 'openDoor', id }); ev.push(say('dot.gateOpens')); }
      else ev.push(say('door.locked'));
    }
    return ev;
  };
  /** Walked into a trigger volume. */
  S.trigger = (id) => {
    if (id === 'fall' && S.chapter === 'rooftop') {
      if (!f.knocked) return [say('say.needPot')];
      S.chapter = 'alley'; return [{ type: 'chapter', to: 'alley' }];
    }
    if (id === 'end' && S.chapter === 'alley') {
      if (!f.gateOpen) return [];
      S.chapter = 'market'; return [{ type: 'chapter', to: 'market' }];
    }
    if (id === 'end' && NEXT[S.chapter]) { if (!tasksDone(S.chapter, f)) return []; S.chapter = NEXT[S.chapter]; return [{ type: 'chapter', to: S.chapter }]; }
    if (id === 'tunnel' && S.chapter === 'market') { S.chapter = 'undercroft'; return [{ type: 'chapter', to: 'undercroft' }]; }
    if (S.chapter === 'tower' && id === 'tower_top' && !f.roof) { f.roof = true; return [say('dot.top')]; }
    if (S.chapter === 'undercroft') {
      if (id === 'chase1' && !f.valve1 && !S.chase) { S.chase = 'chase1'; f.uvTaught = true; return [{ type: 'chaseStart', id: 'chase1' }, say('dot.uvTip')]; }
      if (id === 'chase2' && f.valve1 && !S.chase) { S.chase = 'chase2'; return [{ type: 'chaseStart', id: 'chase2' }, say('dot.pit')]; }
      if (id === 'exit' && f.valve1) { S.chase = null; S.chapter = 'tower'; return [{ type: 'chaseEnd', id: 'chase2' }, { type: 'chapter', to: 'tower' }]; }
    }
    return [];
  };
  /** The standing hint shown at the top of the screen. */
  S.hint = () => {
    if (S.chapter === 'rooftop') return !f.knocked ? 'hint.rooftop.pot' : 'hint.rooftop.edge';
    if (S.chapter === 'alley') {
      if (!f.dotAwake) return 'hint.alley.kiosk';
      if (!f.powered) return S.inv.has('fuse') ? 'hint.alley.fusebox' : 'hint.alley.fuse';
      return f.gateOpen ? 'hint.alley.go' : 'hint.alley.gate';
    }
    if (S.chapter === 'market') {
      const order = ['musicbox', 'jukebox', 'mural'], act = order.find((k) => S.favours[k] === 'active');
      if (act) {
        const step = ready(act) ? 2 : act === 'musicbox' ? 0 : act === 'jukebox' ? (S.inv.has('cable') ? 1 : 0) : (S.inv.has('paint') ? 1 : 0);
        return `hint.${act}.${step}`;
      }
      return order.some((k) => S.favours[k] === 'new') ? 'hint.market.talk' : 'hint.market.go';
    }
    if (isEpilogue(S.chapter)) return hintFor(S.chapter, f, (it) => S.inv.has(it));
    if (S.chapter === 'tower') return f.breaker ? 'hint.tower.hatch' : f.roof ? 'hint.tower.breaker' : 'hint.tower';
    if (S.chapter === 'undercroft') return S.chase === 'chase1' ? 'hint.undercroft.valve' : S.chase === 'chase2' ? 'hint.undercroft.exit' : f.valve1 ? 'hint.undercroft.pit' : 'hint.undercroft';
    return 'hint.undercroft';
  };
  /** The cat was caught: the chase is called off, and starts again when the cat crosses its trigger. */
  S.retry = () => { S.chase = null; S.bump('caught'); return [say('dot.retry')]; };
  /** A fan blew the cat back. */
  S.gust = () => { S.bump('gusts'); return [say(S.stats.gusts === 1 ? 'dot.gust' : 'dot.gust2')]; };
  /** The finale is over: the game is finished (credits follow). */
  /** Pip photographed these animals. Returns a 'spotted' event for each new page, then any achievement it earns. */
  S.spot = (ids, date) => { const r = record(S.nb, ids, date); S.nb = r.book; return [...r.fresh.map((id) => ({ type: 'spotted', id })), ...S.check()]; };
  S.finish = () => { f.finished = true; S.stats.finished = 1; return S.check(); };
  S.snapshot = () => ({ chapter: S.chapter, flags: { ...f }, items: S.inv.items, knocked: [...S.knocked], picked: [...S.picked], favours: { ...S.favours }, collars: S.wardrobe.owned, equipped: S.wardrobe.equipped, memories: S.journal.found, stats: { ...S.stats }, unlocks: [...S.unlocks], friends: { ...S.friends }, dreams: [...S.dreams], conf: [...S.conf], nb: cleanBook(S.nb) });
  return S;
}
