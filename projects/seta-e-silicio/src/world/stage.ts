import type { Chapter, Hotspot } from "../data/types";
import {
  WalkGrid,
  insideBounds,
  penetration,
  slide,
  stopsBodies,
  type Bounds,
  type Point,
  type Solid
} from "./collision";
import { ROUTES, crowdBounds, solidsFor, type BodyId, type Route } from "./layout";

/**
 * Chi sta dove: Mei, i personaggi fermi e i passanti, senza grafica.
 * `World` la fa avanzare e disegna; i test la fanno avanzare e controllano.
 */
export const BODY_R = 0.3;
export const PLAYER_SPEED = 3.8;
/** Lo spazio in più che un passante lascia a chi è fermo e a Mei. */
const PERSONAL = 0.3;
const MAX_STEP = 1 / 20;
/** Oltre questo salto (app in secondo piano) il tempo perso non si recupera. */
const MAX_CATCH_UP = 2;

export interface Body extends Point {
  id: BodyId;
  heading: number;
  speed: number;
  r: number;
}

export interface Walker extends Body {
  route: Route;
  stop: number;
  path: Point[];
  waiting: number;
  pace: number;
  /** Secondi prima di poter ricalcolare la strada. */
  rest: number;
}

export class Stage {
  readonly solids: Solid[];
  /** Solo i solidi che fermano i corpi (gli altri riguardano la telecamera). */
  readonly hard: Solid[];
  readonly bounds: Bounds;
  readonly crowdBounds: Bounds;
  readonly player: Body;
  readonly actors: Body[];
  readonly walkers: Walker[];
  private readonly grid: WalkGrid;
  /** Punti che i passanti non devono occupare: chi parla e ciò che si guarda. */
  private readonly reserved: Array<Point & { r: number }>;

  constructor(chapter: Chapter, hotspots: readonly Hotspot[] = chapter.hotspots) {
    this.solids = solidsFor(chapter.id);
    this.hard = this.solids.filter(stopsBodies);
    this.bounds = chapter.bounds;
    this.crowdBounds = crowdBounds(chapter);
    this.player = { id: "mei", x: chapter.spawn[0], z: chapter.spawn[1], heading: Math.PI, speed: 0, r: BODY_R };
    this.actors = chapter.actors
      .filter((actor) => actor.character !== "mei" && actor.character !== "narrator")
      .map((actor) => ({
        id: actor.character as BodyId,
        x: actor.position[0],
        z: actor.position[1],
        heading: actor.rotation ?? 0,
        speed: 0,
        r: BODY_R
      }));
    this.reserved = [
      ...this.actors.map((actor) => ({ x: actor.x, z: actor.z, r: 0.85 })),
      ...hotspots.map((spot) => ({ x: spot.position[0], z: spot.position[2], r: 0.7 }))
    ];
    // con l'ombrello aperto si sta più larghi dai muri
    const room = BODY_R + (chapter.weather === "rain" ? 0.22 : 0.06);
    this.grid = new WalkGrid(this.crowdBounds, this.hard, room, this.reserved);
    this.walkers = ROUTES[chapter.id].map((route) => {
      const start = this.grid.point(this.grid.nearest(route.stops[0].x, route.stops[0].z));
      return {
        id: route.who, ...start, heading: 0, speed: 0, r: BODY_R,
        route, stop: 0, path: [], waiting: 0, pace: 0, rest: 0
      };
    });
  }

  /** Avanza di dt secondi; `move` è la direzione voluta da Mei (lunghezza ≤ 1). */
  update(dt: number, move: Point): void {
    let left = Math.min(Math.max(0, dt), MAX_CATCH_UP);
    if (left === 0) return;
    const fromX = this.player.x;
    const fromZ = this.player.z;
    const total = left;
    while (left > 1e-6) {
      const step = Math.min(MAX_STEP, left);
      left -= step;
      this.movePlayer(step, move);
      for (const walker of this.walkers) this.moveWalker(walker, step);
    }
    this.player.speed = Math.hypot(this.player.x - fromX, this.player.z - fromZ) / total;
  }

  private movePlayer(dt: number, move: Point): void {
    if (!move.x && !move.z) return;
    const next = slide(
      this.player, move.x * PLAYER_SPEED * dt, move.z * PLAYER_SPEED * dt,
      BODY_R, this.hard, this.bounds, [...this.actors, ...this.walkers]
    );
    this.player.x = next.x;
    this.player.z = next.z;
    this.player.heading = Math.atan2(move.x, move.z);
  }

  private moveWalker(walker: Walker, dt: number): void {
    walker.rest -= dt;
    if (!walker.path.length) {
      // se la strada è chiusa si riprova dopo un po', non a ogni fotogramma
      if (walker.rest <= 0) this.plan(walker);
    }
    const target = walker.path[0];
    if (!target) {
      walker.speed = walker.pace = 0;
      return;
    }
    // pazienza diversa per ciascuno: due che s'incontrano non si scansano insieme
    const patience = 0.7 + this.walkers.indexOf(walker) * 0.8;
    const others: Body[] = [this.player, ...this.actors, ...this.walkers.filter((other) => other !== walker)];
    const dx = target.x - walker.x;
    const dz = target.z - walker.z;
    const distance = Math.hypot(dx, dz);
    const ux = distance > 1e-6 ? dx / distance : 0;
    const uz = distance > 1e-6 ? dz / distance : 0;
    // chi ha qualcuno davanti rallenta e si ferma, poi cerca un'altra strada
    let gap = Number.POSITIVE_INFINITY;
    let blocker: Body | null = null;
    for (const other of others) {
      const ox = other.x - walker.x;
      const oz = other.z - walker.z;
      const ahead = ox * ux + oz * uz;
      const aside = Math.abs(ox * uz - oz * ux);
      if (ahead > 0 && aside < walker.r + other.r + 0.08) {
        const free = Math.hypot(ox, oz) - walker.r - other.r - ("route" in other ? 0.04 : PERSONAL);
        if (free < gap) {
          gap = free;
          blocker = other;
        }
      }
    }
    const want = walker.route.speed * Math.max(0, Math.min(1, gap / 0.7));
    walker.pace += (want - walker.pace) * Math.min(1, dt * 6);
    if (gap < 0.05) walker.pace = 0;
    if (walker.pace < 0.12 && blocker) {
      walker.waiting += dt;
      if (walker.waiting > patience) {
        walker.waiting = 0;
        this.plan(walker, others);
        return;
      }
    } else walker.waiting = 0;
    const length = Math.min(distance, walker.pace * dt);
    const x = walker.x + ux * length;
    const z = walker.z + uz * length;
    const free =
      insideBounds(this.crowdBounds, x, z) &&
      penetration(this.hard, x, z, walker.r).depth === 0 &&
      others.every((other) => {
        const now = Math.hypot(walker.x - other.x, walker.z - other.z);
        const then = Math.hypot(x - other.x, z - other.z);
        return then >= walker.r + other.r || then > now;
      });
    if (!free) {
      walker.pace = 0;
      walker.speed = 0;
      walker.waiting += dt;
      if (walker.waiting > patience) {
        walker.waiting = 0;
        this.plan(walker, others);
      }
      return;
    }
    walker.x = x;
    walker.z = z;
    walker.speed = length / dt;
    if (length > 1e-4) {
      const turn = Math.atan2(Math.sin(Math.atan2(ux, uz) - walker.heading), Math.cos(Math.atan2(ux, uz) - walker.heading));
      walker.heading += turn * Math.min(1, dt * 7);
    }
    if (distance - length < 0.02) walker.path.shift();
  }

  /** Percorso verso la prossima tappa; con `around`, girando attorno a chi è fermo lì. */
  private plan(walker: Walker, around: readonly Body[] = []): void {
    walker.rest = 0.8;
    const { stops } = walker.route;
    const near = around
      .filter((other) => Math.hypot(other.x - walker.x, other.z - walker.z) < 3)
      .map((other) => ({ x: other.x, z: other.z, r: other.r + 0.1 }));
    const grid = near.length ? this.grid.around(near, BODY_R + 0.06) : this.grid;
    if (!near.length) walker.stop = (walker.stop + 1) % stops.length;
    walker.path = grid.path(walker, stops[walker.stop]);
    if (!walker.path.length && near.length) {
      // strada chiusa: si torna indietro verso la tappa dopo
      walker.stop = (walker.stop + 1) % stops.length;
      walker.path = grid.path(walker, stops[walker.stop]);
    }
    // si riparte dalla cella libera più vicina, non in diagonale su uno spigolo
    if (walker.path.length) walker.path.unshift(grid.point(grid.nearest(walker.x, walker.z)));
  }
}
