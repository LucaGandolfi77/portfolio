import {yardLabel,type YardTarget} from './courtyardInteractions';
import { transportCatalog } from '../data/transport';
import { jobCatalog, type JobId } from '../jobs/catalog';
import { fauna, type SpeciesId } from '../ecology/catalog';
import type { ResidentView } from '../world/residents';
import {
  INTERIORS,
  INTERIOR_ACTIVITIES,
  type InteriorSpec,
  type InteriorActivitySpec
} from '../data/interiors';
import {
  FESTIVAL_GUEST,
  FESTIVAL_LANTERNS,
  FESTIVAL_BRANCHES,
  FESTIVAL_MUSICIANS,
  FESTIVAL_STAGE,
  FESTIVAL_STARTER
} from '../data/festival';
import { BELVEDERE_SPOTS, type BelvedereSpot } from '../data/belvedere';
import { PHOTO_SPOTS, type PhotoSpot } from '../data/photo';
import { DELIVERIES } from '../data/town';
import { pick, t } from '../data/strings';
import type { Language } from '../data/types';
import { fairRideById, type FairRideId } from '../data/fairground';
import { cabinets, type CabinetId } from '../gameplay/MinigameSystem';
import type { NpcActor } from '../world/npcs';
import type { World, WorldItem } from '../world/world';
import type { VehicleActor } from '../world/vehicles';
import type { GameState } from '../core/GameState';
import { alignment } from './stories';
import { canStartProcession } from './festival';
import { RACE_START } from './race';
import { LOST_BALL } from './townMemory';
import { NEWSSTAND_COUNTER } from '../data/townFixtures';
import { gateDistance, gateRadius } from './epochs';

type InteractionKind =
  | 'courtyard' | 'time-portal' | 'newsstand' | 'lost-ball' | 'bus-stop' | 'cat' | 'wildlife' | 'filippo' | 'job-board'
  | 'npc'
  | 'resident'
  | 'fair-ride'
  | 'fair-candy' | 'fair-cabinet' | 'fair-pusher'
  | 'tile'
  | 'letter'
  | 'flower'
  | 'delivery'
  | 'bell'
  | 'vehicle'
  | 'festival-starter'
  | 'festival-lantern'
  | 'festival-branch'
  | 'festival-musician'
  | 'festival-guest'
  | 'festival-procession'
  | 'enter-interior'
  | 'exit-interior'
  | 'interior-activity'
  | 'race-start'
  | 'photo-spot'
  | 'belvedere';

export interface Interaction {
  kind: InteractionKind;
  yard?:YardTarget;
  busStop?: number;
  npc?: NpcActor;
  resident?: ResidentView;
  wildlife?: SpeciesId;
  job?: JobId;
  fairRide?: FairRideId;
  fairCabinet?: CabinetId;
  item?: WorldItem;
  vehicle?: VehicleActor;
  festivalId?: string;
  interior?: InteriorSpec;
  activity?: InteriorActivitySpec;
  photoSpot?: PhotoSpot;
  belvedere?: BelvedereSpot;
  distance: number;
}

export function findInteraction(
  position: { x: number; z: number },
  state: GameState,
  currentInterior: InteriorSpec | null,
  racing: boolean,
  vehicles: VehicleActor[],
  world: Pick<World, 'items' | 'npcs'> & Partial<Pick<World, 'residents'>>,
  cat: { x: number; z: number } | null = null
): Interaction | null {
  const px = position.x;
  const pz = position.z;
  let best: Interaction | null = null;

  if (currentInterior) {
    let indoorBest: Interaction | null = null;
    const exitDist = Math.hypot(currentInterior.exit.x - px, currentInterior.exit.z - pz);
    if (exitDist <= currentInterior.exit.radius) {
      indoorBest = { kind: 'exit-interior', interior: currentInterior, distance: exitDist };
    }
    for (const act of INTERIOR_ACTIVITIES) {
      if (act.interiorId !== currentInterior.id) continue;
      const dist = Math.hypot(act.x - px, act.z - pz);
      if (dist <= act.radius && (!indoorBest || dist < indoorBest.distance)) {
        indoorBest = { kind: 'interior-activity', activity: act, distance: dist };
      }
    }
    return indoorBest;
  }

  const consider = (candidate: Interaction): void => {
    const score = candidate.distance - (candidate.kind === 'npc' ? 0.12 : 0);
    if (!best || score < best.distance - (best.kind === 'npc' ? 0.12 : 0)) {
      best = candidate;
    }
  };

  if (state.festival.phase === 'procession') return null;
  if (!racing && gateDistance(position) <= gateRadius) {
    // The portal is the primary interaction inside its ring.
    return { kind: 'time-portal', distance: gateDistance(position) };
  }
  if (!racing) {
    const distance = Math.hypot(NEWSSTAND_COUNTER.x - px, NEWSSTAND_COUNTER.z - pz);
    if (distance <= 2) consider({ kind: 'newsstand', distance });
  }
  if (!racing && state.life.townMemory.ball === 'search') {
    const distance = Math.hypot(LOST_BALL.x - px, LOST_BALL.z - pz);
    if (distance <= 2.2) consider({ kind: 'lost-ball', distance });
  }

  for (const spec of INTERIORS) {
    if (spec.indoorOnly) continue;
    const distance = Math.hypot(spec.exterior.x - px, spec.exterior.z - pz);
    if (distance <= 2.8) consider({ kind: 'enter-interior', interior: spec, distance });
  }

  if (!racing) {
    const raceDist = Math.hypot(RACE_START.x - px, RACE_START.z - pz);
    if (raceDist <= RACE_START.radius) consider({ kind: 'race-start', distance: raceDist });
  }

  for (const spot of PHOTO_SPOTS) {
    const distance = Math.hypot(spot.x - px, spot.z - pz);
    if (distance <= spot.radius) consider({ kind: 'photo-spot', photoSpot: spot, distance });
  }

  for (const spot of BELVEDERE_SPOTS) {
    const distance = Math.hypot(spot.x - px, spot.z - pz);
    if (distance <= spot.radius) consider({ kind: 'belvedere', belvedere: spot, distance });
  }

  if (state.festival.phase === 'ready') {
    const distance = Math.hypot(FESTIVAL_STARTER.x - px, FESTIVAL_STARTER.z - pz);
    if (distance <= 2.7) consider({ kind: 'festival-starter', distance });
  }

  if (['active', 'done'].includes(state.festival.phase)) {
    for (const lantern of FESTIVAL_LANTERNS) {
      if (state.festival.lanterns.includes(lantern.id)) continue;
      const distance = Math.hypot(lantern.x - px, lantern.z - pz);
      if (distance <= 2.3) consider({ kind: 'festival-lantern', festivalId: lantern.id, distance });
    }
    for (const branch of FESTIVAL_BRANCHES) {
      if (state.festival.branches.includes(branch.id)) continue;
      const distance = Math.hypot(branch.x - px, branch.z - pz);
      if (distance <= 2.3) consider({ kind: 'festival-branch', festivalId: branch.id, distance });
    }
    for (const musician of FESTIVAL_MUSICIANS) {
      if (state.festival.musicians.includes(musician.id)) continue;
      const distance = Math.hypot(musician.x - px, musician.z - pz);
      if (distance <= 2.8) consider({ kind: 'festival-musician', festivalId: musician.id, distance });
    }
    if (!state.festival.guest) {
      const distance = Math.hypot(FESTIVAL_GUEST.x - px, FESTIVAL_GUEST.z - pz);
      if (distance <= 2.8) consider({ kind: 'festival-guest', distance });
    }
    if (canStartProcession(state.festival)) {
      const distance = Math.hypot(FESTIVAL_STAGE.x - px, FESTIVAL_STAGE.z - 2.8 - pz);
      if (distance <= 2.2) consider({ kind: 'festival-procession', distance });
    }
  }

  for (const vehicle of state.life.epoch === 'eighties' ? [] : vehicles) {
    if (vehicle.occupied) continue;
    const distance = Math.hypot(vehicle.motion.x - px, vehicle.motion.z - pz);
    const reach = vehicle.spec.model ? Math.max(2.8, transportCatalog[vehicle.spec.model].radius + 1.5) : 2.8;
    if (distance <= reach) consider({ kind: 'vehicle', vehicle, distance });
  }

  for (const resident of world.residents ?? []) {
    if (!resident.visible) continue;
    const distance = Math.hypot(resident.x - px, resident.z - pz);
    if (distance <= 2.8) consider({ kind: 'resident', resident, distance });
  }

  for (const npc of world.npcs) {
    const distance = Math.hypot(npc.x - px, npc.z - pz);
    if (distance <= 3) consider({ kind: 'npc', npc, distance });
  }

  for (const item of world.items) {
    const distance = Math.hypot(item.x - px, item.z - pz);
    if (item.kind === 'tile' && item.group?.visible && distance <= 1.9) {
      consider({ kind: 'tile', item, distance });
    }
    if (
      item.kind === 'letter' &&
      item.group?.visible &&
      state.quests.letters === 'active' &&
      distance <= 1.9
    ) {
      consider({ kind: 'letter', item, distance });
    }
    if (
      item.kind === 'flower' &&
      item.group?.visible &&
      state.quests.flowers === 'active' &&
      distance <= 1.9
    ) {
      consider({ kind: 'flower', item, distance });
    }
    if (
      item.kind === 'delivery' &&
      item.quest &&
      state.quests[item.quest] === 'active' &&
      distance <= 2.5
    ) {
      consider({ kind: 'delivery', item, distance });
    }
    if (item.kind === 'bell' && state.quests.bell === 'active' && distance <= 2.2) {
      consider({ kind: 'bell', item, distance });
    }
  }

  if (!racing && cat) {
    const distance = Math.hypot(cat.x - px, cat.z - pz);
    if (distance <= 1.9 && (!state.life.metCat || !best || distance < 0.9)) consider({ kind: 'cat', distance });
  }
  return best;
}

export function actionForTarget(target: Interaction, lang: Language): string {
  if (target.kind === 'time-portal') return lang === 'it' ? 'Viaggia' : 'Travel';
  if (target.kind === 'newsstand') return lang === 'it' ? 'Compra' : 'Buy';
  if (target.kind === 'courtyard') return target.yard ? yardLabel(target.yard.action,lang) : '';
  if (target.kind === 'lost-ball') return lang === 'it' ? 'Raccogli' : 'Collect';
  if (target.kind === 'bus-stop') return lang==='it'?'Consulta':'Read';
  if (target.kind === 'job-board') return lang==='it'?'Lavora':'Work';
  if (target.kind === 'filippo') return lang==='it'?'Parla':'Talk';
  if (target.kind === 'wildlife') return lang==='it'?'Osserva':'Observe';
  if (target.kind === 'fair-candy') return lang==='it'?'Raccogli':'Collect';
  if (target.kind === 'fair-cabinet' || target.kind === 'fair-pusher') return lang==='it'?'Gioca':'Play';
  if (target.kind === 'fair-ride') return lang === 'it' ? 'Sali' : 'Ride';
  if (target.kind === 'enter-interior') return t('actionEnterInterior', lang);
  if (target.kind === 'exit-interior') return t('actionExitInterior', lang);
  if (target.kind === 'interior-activity') {
    return target.activity?.kind === 'tasting' ? t('actionOrder', lang) : t('actionExperience', lang);
  }
  if (target.kind === 'race-start') return t('raceAction', lang);
  if (target.kind === 'vehicle') return t('actionEnter', lang);
  if (target.kind === 'festival-starter' || target.kind === 'festival-lantern') {
    return t('actionLight', lang);
  }
  if (target.kind === 'festival-musician') return t('actionInvite', lang);
  if (target.kind === 'festival-branch') return t('actionPick', lang);
  if (target.kind === 'festival-guest') return t('actionWelcome', lang);
  if (target.kind === 'festival-procession') return t('actionGather', lang);
  if (target.kind === 'photo-spot') return t('actionPhoto', lang);
  if (target.kind === 'belvedere') return t('actionBelvedere', lang);
  return 'OK';
}

export function promptFor(target: Interaction, lang: Language, heading: number): string {
  switch (target.kind) {
    case 'courtyard': return target.yard ? yardLabel(target.yard.action,lang) : '';
    case 'time-portal':
      return lang === 'it' ? 'Apri lo Specchio temporale' : 'Open the time mirror';
    case 'newsstand':
      return lang === 'it' ? 'Parla con Nina all’edicola' : 'Talk to Nina at the newsstand';
    case 'lost-ball':
      return lang === 'it' ? 'Raccogli il pallone di Luca' : 'Pick up Luca’s ball';
    case 'bus-stop':
      return lang==='it'?'Orari autobus':'Bus timetable';
    case 'job-board':
      return (lang==='it'?'Turno · ':'Shift · ')+(target.job?jobCatalog[target.job].name[lang]:'');
    case 'filippo':
      return lang==='it'?'Parla con Filippo Scarlius':'Talk to Filippo Scarlius';
    case 'wildlife':
      return (lang==='it'?'Osserva · ':'Observe · ')+(target.wildlife?fauna[target.wildlife].name[lang]:'');
    case 'cat':
      return lang === 'it' ? 'Accarezza Rame' : 'Pet Copper';
    case 'enter-interior':
      return `${t('enterInterior', lang)} ${pick(target.interior?.name ?? { it: '', en: '' }, lang)}`;
    case 'exit-interior':
      if (target.interior?.id === 'cripta') return lang === 'it' ? 'Torna alla navata' : 'Return to the nave';
      return `${t('exitInterior', lang)} ${pick(target.interior?.name ?? { it: '', en: '' }, lang)}`;
    case 'interior-activity':
      return pick(target.activity?.prompt ?? { it: '', en: '' }, lang);
    case 'race-start':
      return t('raceStartPrompt', lang);
    case 'resident':
      return `${t('promptTalk', lang)} ${target.resident?.name ?? ''}`;
    case 'fair-candy':
      return lang==='it'?'Prendi zucchero filato':'Collect cotton candy';
    case 'fair-pusher':
      return lang==='it'?'Gioca · Spingi gettoni':'Play · Coin pusher';
    case 'fair-cabinet':
      return (lang==='it'?'Gioca · ':'Play · ')+(cabinets.find(c=>c.id===target.fairCabinet)?.name[lang]??'');
    case 'fair-ride':
      return (lang === 'it' ? 'Sali · ' : 'Ride · ') + (target.fairRide ? fairRideById(target.fairRide).name[lang] : '');
    case 'npc':
      return `${t('promptTalk', lang)} ${target.npc?.name ?? ''}`;
    case 'vehicle':
      return `${t('promptEnter', lang)} ${pick(target.vehicle?.spec.name ?? { it: '', en: '' }, lang)}`;
    case 'tile':
      return `${t('promptTake', lang)} · ${t('itemTile', lang)}`;
    case 'letter':
      return `${t('promptTake', lang)} · ${t('itemLetter', lang)}`;
    case 'flower':
      return `${t('promptTake', lang)} · ${t('itemFlower', lang)}`;
    case 'delivery': {
      const delivery = DELIVERIES.find(entry => entry.id === target.item?.id);
      const label = delivery ? pick(delivery.label, lang) : '';
      const itemName =
        target.item?.quest === 'newspaper'
          ? t('itemNewspaper', lang)
          : target.item?.quest === 'book'
            ? t('itemBook', lang)
            : target.item?.quest === 'coffee'
              ? t('itemCoffee', lang)
              : t('itemBread', lang);
      return `${t('promptDeliver', lang)} · ${itemName} → ${label}`;
    }
    case 'bell':
      return `${t('promptBell', lang)} · ${t('bellName', lang)}`;
    case 'festival-starter':
      return t('festivalStarter', lang);
    case 'festival-lantern': {
      const spot = FESTIVAL_LANTERNS.find(item => item.id === target.festivalId);
      return `${t('festivalLantern', lang)}${spot ? ` · ${pick(spot.label, lang)}` : ''}`;
    }
    case 'festival-branch': {
      const spot = FESTIVAL_BRANCHES.find(item => item.id === target.festivalId);
      return `${t('festivalBranch', lang)}${spot ? ` · ${pick(spot.label, lang)}` : ''}`;
    }
    case 'festival-musician': {
      const spot = FESTIVAL_MUSICIANS.find(item => item.id === target.festivalId);
      return `${t('festivalMusician', lang)}${spot ? ` · ${pick(spot.label, lang)}` : ''}`;
    }
    case 'festival-guest':
      return `${t('festivalGuest', lang)} · ${pick(FESTIVAL_GUEST.label, lang)}`;
    case 'festival-procession':
      return t('festivalProcessionPrompt', lang);
    case 'photo-spot': {
      const a = target.photoSpot && alignment(target.photoSpot, heading);
      const mark = a ? (a.aligned ? '◆ ' : a.delta > 0 ? '↻ ' : '↺ ') : '';
      return (
        mark + `${t('photoPrompt', lang)} · ${pick(target.photoSpot?.name ?? { it: '', en: '' }, lang)}`
      );
    }
    case 'belvedere':
      return `${t('belvederePrompt', lang)} · ${pick(target.belvedere?.name ?? { it: '', en: '' }, lang)}`;
  }
}
