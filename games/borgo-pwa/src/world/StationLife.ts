import * as THREE from 'three';
import { GeoBatch, glowMaterial, staticMaterial } from './batch';
import { animateWalk, createPerson, type PersonRig } from './person';
import { createBike } from './vehicles';
import type { CollisionWorld } from '../data/colliders';
import { TRACKS, onLine, platformSpot, spotBeside, underpassHeads, type ServiceState, type TrackId } from '../game/mainline';
import { TICKET_MACHINE, bikesAtRack, crowdSize, rushLevel } from '../game/station';

const LOOKS = ['citizen1', 'citizen2', 'citizen3', 'citizen4'] as const;
const PLATFORMS: TrackId[] = ['A', 'B'];
const POOL = 16;
/** Where the bicycles are chained, on the forecourt west of the station doors. */
const RACK_FROM = { x: 147, z: -103 }, RACK_STEP = { x: 1.05, z: 0 }, RACKS = 12;

type Waiter = { rig: PersonRig; spot: { x: number; z: number }; heading: number; boarded: boolean };
type Walker = { rig: PersonRig; from: { x: number; z: number }; to: { x: number; z: number }; t: number; length: number };

/** A seeded number in [0,1) for spot `i`, so the same commuters stand in the same places. */
const seeded = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5453) % 1;

/**
 * The station at commuter time: people waiting along platforms 2 and 3 (more around 7:00 and
 * 18:00), who board the trains that stop and are replaced by others; passengers who step off and
 * walk to the underpass; bicycles in the racks during the working day; the ticket machine.
 */
export class StationLife {
  private root = new THREE.Group();
  private waiting = new Map<TrackId, Waiter[]>();
  private walkers: Walker[] = [];
  private bikes: THREE.Group[] = [];
  private dwelling = new Set<string>();
  private refill = 0;

  constructor(scene: THREE.Scene, world: CollisionWorld) {
    scene.add(this.root);
    this.root.add(ticketMachine());
    for (const id of PLATFORMS) {
      const track = TRACKS[id], list: Waiter[] = [];
      for (let i = 0; i < POOL; i++) {
        const along = (seeded(i + (id === 'A' ? 0 : 50)) - 0.5) * track.platform.half * 1.5;
        let spot = platformSpot(track, along, 4.3 + seeded(i + 7) * 1.6);
        if (!world.isFree(spot.x, spot.z, 0.3)) spot = platformSpot(track, along, 3.9);
        const toward = platformSpot(track, along, 0);
        const rig = createPerson(LOOKS[i % 4]);
        rig.group.visible = false;
        this.root.add(rig.group);
        list.push({ rig, spot, heading: Math.atan2(toward.x - spot.x, toward.z - spot.z) + (seeded(i + 3) - 0.5) * 0.9, boarded: false });
      }
      this.waiting.set(id, list);
    }
    for (const [i, { x, z }] of bikeRackSpots(world).entries()) {
      const bike = createBike([0x9d503b, 0x52766d, 0x607a9c, 0x4c4c4c][i % 4]);
      bike.group.position.set(x, 0, z);
      bike.group.rotation.y = Math.PI / 2;
      if (bike.rider) bike.rider.group.visible = false;
      bike.group.visible = false;
      this.root.add(bike.group);
      this.bikes.push(bike.group);
    }
  }

  /** Spots for tests and for keeping the walking paths clear. */
  get bikeCount() { return this.bikes.length; }

  update(dt: number, hour: number, states: ServiceState[], eco: boolean, visible: boolean, reduced: boolean) {
    this.root.visible = visible;
    if (!visible) return;
    const rush = rushLevel(hour), wanted = crowdSize(rush, eco);
    const parked = bikesAtRack(hour, this.bikes.length);
    this.bikes.forEach((b, i) => (b.visible = i < parked));
    // Trains standing at Fidenza: their platform boards, and some passengers step off.
    for (const st of states) {
      const svc = st.service;
      if (svc.track === 'C' || !onLine(st)) continue;
      const here = st.phase === 'dwell' && st.at === TRACKS[svc.track].platform;
      const key = svc.id;
      if (here && !this.dwelling.has(key)) {
        this.dwelling.add(key);
        if (svc.kind === 'regional' || svc.kind === 'highspeed') this.alight(svc.track, st.s, Math.round(rush * (eco ? 3 : 6)));
      }
      if (!here) this.dwelling.delete(key);
      if (here && st.nextIn < 12) {
        // Doors about to close: those waiting by the train have got on.
        for (const w of this.waiting.get(svc.track) ?? []) {
          const half = 60;
          const centre = spotBeside(TRACKS[svc.track], st.s, 4);
          if (Math.hypot(w.spot.x - centre.x, w.spot.z - centre.z) < half) w.boarded = true;
        }
      }
    }
    // New commuters arrive one by one after a train has left.
    this.refill += dt;
    if (this.refill > 4) {
      this.refill = 0;
      for (const list of this.waiting.values()) {
        const back = list.find(w => w.boarded);
        if (back) back.boarded = false;
      }
    }
    for (const list of this.waiting.values()) {
      list.forEach((w, i) => {
        const show = i < wanted && !w.boarded;
        w.rig.group.visible = show;
        if (!show) return;
        w.rig.group.position.set(w.spot.x, 0, w.spot.z);
        w.rig.group.rotation.y = w.heading;
      });
    }
    this.walkers = this.walkers.filter(w => {
      w.t += dt * 1.3;
      const u = Math.min(1, w.t / w.length);
      w.rig.group.position.set(w.from.x + (w.to.x - w.from.x) * u, 0, w.from.z + (w.to.z - w.from.z) * u);
      if (!reduced) animateWalk(w.rig, w.t * 2.6, 0.7, dt);
      if (u < 1) return true;
      w.rig.group.removeFromParent();
      return false;
    });
  }

  private alight(track: TrackId, s: number, count: number) {
    const exit = underpassHeads()[track === 'A' ? 0 : 1];
    for (let i = 0; i < count && this.walkers.length < 12; i++) {
      const from = spotBeside(TRACKS[track], s + (i - count / 2) * 9, 3.2);
      const rig = createPerson(LOOKS[(i + 1) % 4]);
      rig.group.rotation.y = Math.atan2(exit.x - from.x, exit.z - from.z);
      this.root.add(rig.group);
      this.walkers.push({ rig, from, to: exit, t: -i * 0.8, length: Math.hypot(exit.x - from.x, exit.z - from.z) || 1 });
    }
  }
}

/** The rack spots on free ground in front of the station. */
export function bikeRackSpots(world: CollisionWorld): { x: number; z: number }[] {
  const spots = [];
  for (let i = 0; i < RACKS; i++) {
    const x = RACK_FROM.x + RACK_STEP.x * i, z = RACK_FROM.z + RACK_STEP.z * i;
    if (world.isFree(x, z, 0.5)) spots.push({ x, z });
  }
  return spots;
}

/** A red ticket machine with a lit screen and a stamping slot. */
function ticketMachine(): THREE.Group {
  const group = new THREE.Group();
  const body = new GeoBatch();
  body.box(0.62, 1.55, 0.42, 0, 0.78, 0, 0xa8342a);
  body.box(0.66, 0.08, 0.46, 0, 1.59, 0, 0x5b5f63);
  body.box(0.12, 0.2, 0.05, 0.16, 0.92, 0.22, 0x2f3236);
  const shell = body.build(staticMaterial());
  if (shell) { shell.castShadow = true; group.add(shell); }
  const screen = new GeoBatch();
  screen.box(0.4, 0.3, 0.03, -0.05, 1.22, 0.215, 0x8fd0ff);
  screen.box(0.22, 0.04, 0.03, -0.05, 0.98, 0.215, 0xffe08a);
  const glow = screen.build(glowMaterial());
  if (glow) group.add(glow);
  // Face the platform edge.
  const edge = platformSpot(TRACKS.A, -33, 0);
  group.position.set(TICKET_MACHINE.x, 0, TICKET_MACHINE.z);
  group.rotation.y = Math.atan2(edge.x - TICKET_MACHINE.x, edge.z - TICKET_MACHINE.z);
  group.name = 'ticket-machine';
  return group;
}
