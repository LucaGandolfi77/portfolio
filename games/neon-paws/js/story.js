/* Chapter and quest state machine for chapters 1-2. Pure: act()/trigger() return events for the UI/world to play.
   chapter: 'rooftop' -> 'alley' -> 'market' (arrives in the next milestone, for now a "to be continued" card). */
import { createInventory } from './inventory.js';

export function createStory(saved = {}) {
  const S = { chapter: saved.chapter || 'rooftop', flags: { ...(saved.flags || {}) }, inv: createInventory(saved.items || []), knocked: new Set(saved.knocked || []), picked: new Set(saved.picked || []) };
  const f = S.flags;
  const say = (key) => ({ type: 'say', key });

  /** Is this interaction available now? (The prompt only shows when it is.) */
  S.allowed = (kind, id) => {
    if (kind === 'pick') return S.chapter === 'alley' ? true : false;
    return true;
  };
  /** Perform the interaction; returns a list of events. */
  S.act = (kind, id) => {
    const ev = [];
    if (kind === 'knock') { S.knocked.add(id); f.knocked = (f.knocked || 0) + 1; ev.push({ type: 'knock', id }); ev.push(say(f.knocked === 1 ? 'say.knock1' : 'say.knock2')); }
    else if (kind === 'scratch') { f.scratched = true; ev.push({ type: 'scratch', id }); ev.push(say('say.scratch')); }
    else if (kind === 'nap') { f.napped = true; ev.push({ type: 'nap', id }); ev.push({ type: 'checkpoint', id }); ev.push(say('say.nap')); }
    else if (kind === 'wake') {
      if (f.dotAwake) ev.push(say('dot.again'));
      else { f.dotAwake = true; ev.push({ type: 'wake' }); ev.push(say('dot.hello')); }
    } else if (kind === 'pick') {
      if (!f.dotAwake) ev.push(say('dot.needDot'));
      else if (S.inv.add(id)) { S.picked.add(id); ev.push({ type: 'pick', id }); ev.push(say('dot.gotFuse')); }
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
    return 'hint.market';
  };
  S.snapshot = () => ({ chapter: S.chapter, flags: { ...f }, items: S.inv.items, knocked: [...S.knocked], picked: [...S.picked] });
  return S;
}
