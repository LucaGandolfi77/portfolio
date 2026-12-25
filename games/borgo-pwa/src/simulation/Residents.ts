import data from '../content/residents.json';
import { annualEvents, annualEventAtMinute, type AnnualEvent } from './AnnualCalendar';
import { WORLD } from '../data/town';

export type ResidentAction = 'buyNewspaper' | 'drinkCoffee' | 'walkDog' | 'meetFriends' | 'work' | 'shop' | 'rest';
export type ResidentLook = 'citizen1' | 'citizen2' | 'citizen3' | 'citizen4';
export type Point = { x: number; z: number };
export interface ResidentPlace extends Point { opens?: number; closes?: number; shelter?: boolean; cafe?: boolean }
export interface ResidentProfile {
  id: string;
  name: string;
  age: number;
  occupation: string;
  personality: string[];
  home: string;
  favoriteCafe: string;
  interests: string[];
  look: ResidentLook;
  dog: boolean;
  friends: string[];
  routine: { time: string; action: ResidentAction; place?: string }[];
}
export const places: Record<string, ResidentPlace> = data.places;
export const profiles = data.residents as ResidentProfile[];
const actions: ResidentAction[] = ['buyNewspaper','drinkCoffee','walkDog','meetFriends','work','shop','rest'];
const ids = new Set(profiles.map(p => p.id));
// Catch content mistakes at startup with the ID of the profile that needs editing.
for (const p of profiles) {
  const validPlace = (id: string) => Object.hasOwn(places, id);
  if (!p.id || !p.name || ids.size !== profiles.length || !validPlace(p.home) || !validPlace(p.favoriteCafe) ||
    !['citizen1','citizen2','citizen3','citizen4'].includes(p.look) || !p.routine.length) {
    throw new Error('Invalid resident profile: ' + p.id);
  }
  let previous = -1;
  for (const entry of p.routine) {
    const match = /^(\d{2}):(\d{2})$/.exec(entry.time);
    const hour = match ? Number(match[1]) : 24, minute = match ? Number(match[2]) : 60;
    const at = hour * 60 + minute;
    if (hour > 23 || minute > 59 || at <= previous || !actions.includes(entry.action) ||
      (entry.place !== undefined && !validPlace(entry.place))) throw new Error('Invalid routine: ' + p.id + ' ' + entry.time);
    previous = at;
  }
}
const knownFriends = new Set([...ids, 'ada','elio','marta','nino','beppe','lidia','sara']);
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const numeric = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

export interface ResidentMemory {
  minute: number;
  kind: 'friend' | 'player' | 'weather' | 'cafe';
  subject: string;
}
export interface ResidentState extends Point {
  id: string;
  previous: Point;
  heading: number;
  action: ResidentAction;
  destination: string;
  sheltering: boolean;
  needs: { energy: number; company: number; coffee: number };
  need: 'energy' | 'company' | 'coffee' | null;
  relationships: Record<string, number>;
  memories: ResidentMemory[];
  pauseUntil: number;
  lastStep: number | null;
  lastEncounter: Record<string, number>;
}
export interface TownLife { minute: number | null; people: ResidentState[] }

function initial(p: ResidentProfile): ResidentState {
  const home = places[p.home];
  return {
    id: p.id, x: home.x, z: home.z, previous: { x: home.x, z: home.z }, heading: 0,
    action: 'rest', destination: p.home, sheltering:false,
    needs: { energy: 85, company: 35, coffee: 30 },
    need: null,
    relationships: Object.fromEntries(p.friends.map(id => [id, 55])),
    memories: [], pauseUntil: 0, lastStep: null, lastEncounter: {}
  };
}

// Older saves have no resident state. Unknown IDs and malformed values are discarded.
export function readTownLife(raw?: unknown): TownLife {
  const value = raw && typeof raw === 'object' ? raw as Partial<TownLife> : {};
  const records = Array.isArray(value.people) ? value.people : [];
  return {
    minute: typeof value.minute === 'number' && Number.isSafeInteger(value.minute) && value.minute >= 0
      ? value.minute : null,
    people: profiles.map(p => {
      const base = initial(p);
      const old = records.find(r => r && r.id === p.id);
      if (!old) return base;
      const x = numeric(old.x, base.x, WORLD.minX - 60, WORLD.maxX + 60);
      const z = numeric(old.z, base.z, WORLD.minZ - 60, WORLD.maxZ + 60);
      const relationships: Record<string, number> = { ...base.relationships };
      for (const id of [...knownFriends, 'player']) {
        const score = old.relationships?.[id];
        if (typeof score === 'number' && Number.isFinite(score)) relationships[id] = clamp(score);
      }
      const lastEncounter: Record<string, number> = {};
      for (const id of [...knownFriends, 'player']) {
        const m = old.lastEncounter?.[id];
        if (typeof m === 'number' && Number.isSafeInteger(m) && m >= 0) lastEncounter[id] = m;
      }
      const memories: ResidentMemory[] = Array.isArray(old.memories)
        ? old.memories.filter(m => m && Number.isSafeInteger(m.minute) && m.minute >= 0 &&
          ['friend','player','weather','cafe'].includes(m.kind) &&
          (knownFriends.has(m.subject) || ['player','rain','closed'].includes(m.subject))).slice(-12)
        : [];
      return {
        ...base, x, z, previous: { x, z },
        sheltering: old.sheltering === true && places[old.destination]?.shelter === true,
        heading: numeric(old.heading, 0, -Math.PI * 2, Math.PI * 2),
        action: actions.includes(old.action) ? old.action : 'rest',
        destination: Object.hasOwn(places, old.destination) || annualEvents.some(e => 'event:' + e.id === old.destination) ? old.destination : p.home,
        needs: { energy: numeric(old.needs?.energy, 85, 0, 100),
          company: numeric(old.needs?.company, 35, 0, 100),
          coffee: numeric(old.needs?.coffee, 30, 0, 100) },
        need: old.need === 'energy' || old.need === 'company' || old.need === 'coffee' ? old.need : null,
        relationships, memories, lastEncounter,
        lastStep: typeof old.lastStep === 'number' && Number.isSafeInteger(old.lastStep) && old.lastStep >= 0 ? old.lastStep : null,
        pauseUntil: numeric(old.pauseUntil, 0, 0, 1e9)
      };
    })
  };
}

function remember(s: ResidentState, event: ResidentMemory) {
  s.memories.push(event);
  if (s.memories.length > 12) s.memories.shift();
}

function scheduled(p: ResidentProfile, minute: number) {
  const day = minute % 1440;
  let entry = p.routine[p.routine.length - 1];
  for (const item of p.routine) {
    const [h,m] = item.time.split(':').map(Number);
    if (h*60+m <= day) entry = item;
  }
  return entry;
}

function open(place: ResidentPlace, minute: number) {
  if (place.opens === undefined || place.closes === undefined) return true;
  const hour = (minute % 1440) / 60;
  return hour >= place.opens && hour < place.closes;
}

export type ResidentEvent = { event: AnnualEvent; x: number; z: number };
function plan(p: ResidentProfile, s: ResidentState, minute: number, rain: boolean, event: ResidentEvent | null) {
  const item = scheduled(p, minute);
  // A scheduled break takes precedence over cravings, especially overnight.
  if (item.action === 'rest' && !event) {
    s.need = null;
    return {action:item.action,destination:item.place ?? p.home,reason:undefined};
  }
  let action = item.action;
  let destination = item.place ?? (action === 'drinkCoffee' ? p.favoriteCafe : p.home);
  let reason: ResidentMemory | undefined;
  if ((s.need === 'energy' && s.needs.energy >= 60) ||
    (s.need === 'coffee' && s.needs.coffee <= 25) ||
    (s.need === 'company' && s.needs.company <= 35)) s.need = null;
  if (s.needs.energy < 18) s.need = 'energy';
  else if (p.age >= 18 && !s.need && s.needs.coffee > 88 && item.action === 'work') s.need = 'coffee';
  else if (!s.need && s.needs.company > 85 && action === 'work' && p.personality.includes('socievole')) s.need = 'company';
  if (s.need !== 'energy' && item.action !== 'work') s.need = null;
  if (s.need === 'energy') {
    action = 'rest'; destination = p.home;
  } else if (s.need === 'coffee') {
    action = 'drinkCoffee'; destination = p.favoriteCafe;
  } else if (s.need === 'company') {
    action = 'meetFriends'; destination = 'piazza';
  }
  // Some residents make time for a festival, depending on their interests and personality.
  const attends = event && (p.personality.includes('socievole') ||
    (p.personality.includes('curioso') && ['cinema','antique','flowers','saint'].includes(event.event.theme)));
  if (attends && (p.age >= 16 || item.action !== 'rest') && s.need !== 'energy' && s.need !== 'coffee' && !rain) {
    return { action: 'meetFriends' as const, destination: 'event:' + event.event.id, reason };
  }
  if (action === 'shop' && !open(places[destination],minute)) {
    action='rest'; destination=p.home;
  }
  if (action === 'drinkCoffee' && (!places[destination] || !open(places[destination], minute))) {
    const alternative = Object.keys(places).filter(id => places[id].cafe && open(places[id], minute))
      .sort((a,b) => Math.hypot(places[a].x-s.x, places[a].z-s.z) - Math.hypot(places[b].x-s.x, places[b].z-s.z))[0];
    destination = alternative ?? p.home;
    if (!alternative) action = 'rest';
    reason = { minute, kind: 'cafe', subject: 'closed' };
  }
  if (!places[destination]) destination = p.home;
  if (rain && ['walkDog','meetFriends','buyNewspaper'].includes(action) && !places[destination].shelter) {
    destination = Object.keys(places).filter(id => places[id].shelter)
      .sort((a,b) => Math.hypot(places[a].x-s.x, places[a].z-s.z) - Math.hypot(places[b].x-s.x, places[b].z-s.z))[0] ?? p.home;
    reason = { minute, kind: 'weather', subject: 'rain' };
  }
  return { action, destination, reason };
}

export interface ResidentRouter {
  move(id: string, from: Point, destination: string, distance: number, target?: Point): Point;
}
export interface SeenCitizen extends Point { id: string }

// Fixed game-minute steps keep distant residents and saved games on the same clock.
export function advanceTownLife(life: TownLife, absoluteMinute: number, rain: boolean,
  router: ResidentRouter, storyCitizens: SeenCitizen[], observer: Point, event: ResidentEvent | null): void {
  if (!Number.isFinite(absoluteMinute) || absoluteMinute < 0) return;
  const now = Math.floor(absoluteMinute);
  if (life.minute === null || now < life.minute) {
    // Populate a new afternoon game before the first frame, bounded to three hours.
    life.minute = life.minute === null ? Math.max(0, now - 180) : now;
    for (const s of life.people) { s.lastStep = life.minute; s.previous = { x: s.x, z: s.z }; }
  }
  const start = Math.max(life.minute, now - 1440);
  for (let minute = start + 1; minute <= now; minute++) {
    for (const s of life.people) {
      const p = profiles.find(profile => profile.id === s.id)!;
      // Distant citizens advance in five minute batches; nearby ones update each minute.
      const near = Math.hypot(s.x-observer.x, s.z-observer.z) < 85;
      if (!near && minute % 5 !== 0) continue;
      const step = Math.max(1, Math.min(5, minute - (s.lastStep ?? minute - 1)));
      s.lastStep = minute;
      s.previous = { x: s.x, z: s.z };
      const activeEvent = event && annualEventAtMinute(minute)?.id === event.event.id ? event : null;
      const next = plan(p, s, minute, rain, activeEvent);
      s.sheltering = next.reason?.kind === 'weather';
      if (s.action !== next.action || s.destination !== next.destination) {
        s.action = next.action; s.destination = next.destination;
        if (next.reason) remember(s, next.reason);
      }
      const eventTarget = activeEvent && s.destination === 'event:' + activeEvent.event.id ? activeEvent : undefined;
      const target = eventTarget ?? places[s.destination] ?? places[p.home];
      const arrived = Math.hypot(target.x-s.x, target.z-s.z) < .15;
      if (minute >= s.pauseUntil && !arrived) {
        const nextPos = router.move(s.id, s, s.destination, (p.age >= 65 ? 1.35 : 1.7) * step, eventTarget);
        const dx = nextPos.x-s.x, dz = nextPos.z-s.z;
        if (Math.hypot(dx,dz) > 0.001) s.heading = Math.atan2(dx,dz);
        s.x = nextPos.x; s.z = nextPos.z;
      }
      const there = Math.hypot(target.x-s.x, target.z-s.z) < 1;
      s.needs.energy = clamp(s.needs.energy + step * (there && s.action === 'rest' ? 1.1 : -0.07));
      // Overnight rest should not accumulate a full day's cravings.
      if (there && s.action === 'rest') continue;
      s.needs.company = clamp(s.needs.company + step * (there && s.action === 'meetFriends' ? -0.8 : p.personality.includes('socievole') ? 0.13 : 0.06));
      s.needs.coffee = clamp(s.needs.coffee + step * (there && s.action === 'drinkCoffee' ? -2 : 0.08));
    }
    // During catch-up only simulated residents have known historical positions.
    const all: SeenCitizen[] = minute === now ? [...life.people, ...storyCitizens] : life.people;
    for (const s of life.people) {
      const p = profiles.find(profile => profile.id === s.id)!;
      if (s.lastStep !== minute || s.pauseUntil > minute || s.action === 'rest') continue;
      for (const other of all) {
        if (other.id === s.id || Math.hypot(other.x-s.x, other.z-s.z) > 2.4) continue;
        const peer = life.people.find(a => a.id === other.id);
        if (peer && (peer.pauseUntil > minute || peer.action === 'rest')) continue;
        if ((s.relationships[other.id] ?? 0) < 35 && !p.friends.includes(other.id)) continue;
        // Leave three game hours between chats with the same person.
        if (minute - (s.lastEncounter[other.id] ?? -1000) < 180) continue;
        talk(s,other,minute);
        if (peer) talk(peer,s,minute);
        break;
      }
    }
  }
  life.minute = now;
}

function talk(person:ResidentState, other:SeenCitizen, minute:number) {
  person.relationships[other.id] = clamp((person.relationships[other.id] ?? 35) + 2);
  person.lastEncounter[other.id] = minute;
  person.pauseUntil = minute + 6;
  person.heading = Math.atan2(other.x-person.x, other.z-person.z);
  person.needs.company = clamp(person.needs.company - 8);
  remember(person, { minute, kind: 'friend', subject: other.id });
}

export function residentActivity(s: ResidentState) {
  const goal=places[s.destination];
  const there=!!goal && Math.hypot(s.x-goal.x,s.z-goal.z)<1;
  if (s.sheltering) return there
    ? {it:'Aspetto che spiova sotto i portici.',en:'I’m waiting for the rain to stop under the arcades.'}
    : {it:'Corro a ripararmi sotto i portici.',en:'I’m heading for shelter under the arcades.'};
  const cafe = ({scarlet:'Scarlet',incontro:'Bar Incontro',caffenuovo:'Caffè Nuovo',barcavour:'Bar Cavour',virgy:'Virgy Bar',dolcevita:'Dolce Vita',lastrega:'La Strega',obelisco:'Caffè dell’Obelisco',meridiana:'Bar Meridiana'} as Record<string,string>)[s.destination];
  const pair = {
    buyNewspaper: there ? ['Sto leggendo il giornale.','I’m reading the paper.'] : ['Vado in edicola.','I’m off to the newsstand.'],
    drinkCoffee: there ? ['Mi fermo per un caffè.','I’m having a coffee.'] : ['Vado al '+(cafe??'bar')+'.','I’m going to '+(cafe??'the café')+'.'],
    work: there ? ['Sono al lavoro.','I’m at work.'] : ['Sto andando al lavoro.','I’m heading to work.'],
    shop: there ? ['Prendo il pane fresco da Giacomazzi.','I’m buying fresh bread at Giacomazzi.'] : ['Vado a prendere il pane.','I’m going to get bread.'],
    meetFriends: there ? ['Sono qui per incontrare gli amici.','I’m here to meet friends.'] : ['Ho appuntamento con gli amici.','I’m on my way to meet friends.'],
    walkDog: ['Porto a spasso il cane.','I’m walking the dog.'],
    rest: there ? ['Sono a casa.','I’m home.'] : ['Torno a casa.','I’m heading home.']
  }[s.action];
  return {it:pair[0],en:pair[1]};
}

export function greetResident(life: TownLife, id: string, minute: number) {
  const s = life.people.find(p => p.id === id);
  const p = profiles.find(p => p.id === id);
  if (!s || !p) return [];
  const last = s.memories.at(-1);
  const recent = last && last.minute <= minute && minute-last.minute < 120 ? last : undefined;
  const english: Record<string, string> = {
    calcio: 'football', fotografia: 'photography', fiori: 'flowers', musica: 'music', cinema: 'cinema'
  };
  const lines = [{
    it: 'Sono ' + p.name + ', ' + p.occupation + '. Mi piacciono ' + p.interests.join(' e ') + '.',
    en: 'I’m ' + p.name + '. My interests include ' + p.interests.map(i => english[i] ?? i).join(' and ') + '.'
  }];
  lines.push(residentActivity(s));
  if (recent?.kind === 'weather' && !s.sheltering) lines.push({
    it: 'Con la pioggia preferisco passare sotto i portici.',
    en: 'In the rain I prefer the covered paths.'
  });
  else if (recent?.kind === 'cafe') lines.push({
    it: 'Il mio bar era chiuso, così ho cambiato strada.',
    en: 'My usual café was closed, so I took another route.'
  });
  else if (recent?.kind === 'friend') {
    const name = profiles.find(other => other.id === recent.subject)?.name ?? recent.subject;
    const label = name[0].toUpperCase() + name.slice(1);
    lines.push({ it: 'Ho incontrato ' + label + ' poco fa. Ci siamo fermati a parlare.',
      en: 'I met ' + label + ' a little while ago. We stopped to chat.' });
  } else if (recent?.kind === 'player') lines.push({
    it: 'Mi ricordo della nostra ultima chiacchierata.', en: 'I remember our last chat.'
  });
  if (minute - (s.lastEncounter.player ?? -1000) >= 30) {
    s.relationships.player = clamp((s.relationships.player ?? 10) + 3);
    s.lastEncounter.player = minute;
    s.pauseUntil = Math.max(s.pauseUntil, minute + 4);
    remember(s, { minute, kind: 'player', subject: 'player' });
  }
  return lines;
}
