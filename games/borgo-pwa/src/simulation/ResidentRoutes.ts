import paths from '../data/walks.json';
import { laneRoute, mobilityGraph } from './MobilityGraph';
import { places, type Point, type ResidentRouter } from './Residents';

type Node = Point & { edges: { to: number; length: number }[] };
type Route = { destination: string; points: Point[]; index: number; expected: Point };
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.z-b.z);

// Connect the existing pedestrian paths to destinations using the game's collision map.
export class ResidentRoutes implements ResidentRouter {
  private nodes: Node[] = [];
  private routes = new Map<string, Route>();

  constructor(private free: (x: number, z: number, radius: number) => boolean) {
    const indices = new Map<string, number>();
    const node = (p: Point) => {
      const key = p.x + ',' + p.z;
      const old = indices.get(key);
      if (old !== undefined) return old;
      if (!free(p.x, p.z, 0.34)) return -1;
      const i = this.nodes.length;
      this.nodes.push({ ...p, edges: [] });
      indices.set(key, i);
      return i;
    };
    const connect = (a: number, b: number) => {
      if (a < 0 || b < 0 || a === b || !this.clear(this.nodes[a], this.nodes[b])) return;
      const length = distance(this.nodes[a], this.nodes[b]);
      this.nodes[a].edges.push({ to: b, length });
      this.nodes[b].edges.push({ to: a, length });
    };
    for (const path of Object.values(paths)) {
      let last = -1;
      for (const [x,z] of path) {
        const next = node({ x,z });
        connect(last, next);
        last = next;
      }
    }
    for (let a=0; a<this.nodes.length; a++) for (let b=a+1; b<this.nodes.length; b++) {
      if (distance(this.nodes[a], this.nodes[b]) < 30) connect(a,b);
    }
  }

  private clear(a: Point, b: Point): boolean {
    const steps = Math.max(1, Math.ceil(distance(a,b) / 0.65));
    for (let i=0; i<=steps; i++) {
      const t = i/steps;
      if (!this.free(a.x+(b.x-a.x)*t, a.z+(b.z-a.z)*t, 0.34)) return false;
    }
    return true;
  }

  private path(from: Point, target: Point): Point[] {
    if (this.clear(from, target)) return [target];
    // Reuse the same street network as vehicles when the sidewalk route is clear.
    const street=mobilityGraph().route(from,target,'foot');
    if(street.length) {
      const points=[from,...laneRoute(street,'foot'),target];
      if(points.every((p,i)=>i===0 || this.clear(points[i-1],p)))return points.slice(1);
    }
    const n = this.nodes.length;
    const cost = Array<number>(n).fill(Infinity);
    const previous = Array<number>(n).fill(-1);
    const visited = new Uint8Array(n);
    const ends = new Set<number>();
    const near = (p: Point) => this.nodes.map((node,i) => ({ i, d: distance(p,node) }))
      .sort((a,b) => a.d-b.d).slice(0,20);
    for (const { i, d } of near(from)) if (this.clear(from, this.nodes[i])) cost[i] = d;
    for (const { i } of near(target)) if (this.clear(this.nodes[i], target)) ends.add(i);
    let best = -1, bestCost = Infinity;
    for (let step=0; step<n; step++) {
      let u = -1;
      for (let i=0; i<n; i++) if (!visited[i] && (u < 0 || cost[i] < cost[u])) u = i;
      if (u < 0 || !Number.isFinite(cost[u]) || cost[u] >= bestCost) break;
      visited[u] = 1;
      if (ends.has(u)) {
        const total = cost[u] + distance(this.nodes[u], target);
        if (total < bestCost) { best = u; bestCost = total; }
      }
      for (const edge of this.nodes[u].edges) {
        const next = cost[u] + edge.length;
        if (next < cost[edge.to]) { cost[edge.to] = next; previous[edge.to] = u; }
      }
    }
    if (best < 0) return [];
    const result: Point[] = [target];
    for (let i=best; i>=0; i=previous[i]) result.unshift(this.nodes[i]);
    return result;
  }

  move(id: string, from: Point, destination: string, amount: number, point?: Point): Point {
    const target = point ?? places[destination];
    if (!target) return from;
    let route = this.routes.get(id);
    if (!route || route.destination !== destination || distance(from,route.expected) > 0.1) {
      route = { destination, points: this.path(from, target), index: 0, expected: { ...from } };
      this.routes.set(id, route);
    }
    let p = { x: from.x, z: from.z };
    let remaining = amount;
    while (remaining > 0 && route.index < route.points.length) {
      const next = route.points[route.index];
      const d = distance(p,next);
      if (d <= remaining) {
        p = { x: next.x, z: next.z };
        remaining -= d;
        route.index++;
      } else {
        p.x += (next.x-p.x) * remaining/d;
        p.z += (next.z-p.z) * remaining/d;
        remaining = 0;
      }
    }
    route.expected = { ...p };
    return p;
  }
}
